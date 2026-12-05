import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import type { MovieProject, WordTiming } from '../../shared/types.js';
import { TTS_CACHE_DIR } from '../utils/storage.js';
import { directProject } from '../../shared/director/autoDirector.js';
import { VOICE_CATALOG } from '../../shared/audio/voices.js';

export const VOICE_OPTIONS = VOICE_CATALOG;

export interface TtsResult {
  hash: string;
  audioUrl: string;
  mp3Path: string;
  duration: number;
  wordTimings: WordTiming[];
}

function formatRate(rate = 1): string {
  const pct = Math.round((rate - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

function formatPitch(pitch = 0): string {
  const hz = Math.round(pitch);
  return hz >= 0 ? `+${hz}Hz` : `${hz}Hz`;
}

export function computeTtsHash(text: string, voiceId: string, rate = 1, pitch = 0): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ text: text.trim(), voiceId, rate, pitch }))
    .digest('hex')
    .slice(0, 24);
}

async function probeAudioDuration(filePath: string): Promise<number> {
  const ffBin = ffmpegPath as unknown as string | null;
  if (!ffBin) return 0;
  return new Promise((resolve) => {
    const proc = spawn(ffBin, ['-i', filePath], { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('close', () => {
      const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (!m) return resolve(0);
      const sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      resolve(Number.isFinite(sec) ? Number(sec.toFixed(3)) : 0);
    });
    proc.on('error', () => resolve(0));
  });
}

function buildFallbackWordTimings(text: string, duration: number): WordTiming[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || duration <= 0) return [];
  const step = duration / words.length;
  return words.map((word, idx) => ({
    word,
    startSec: Number((idx * step).toFixed(3)),
    endSec: Number(((idx + 1) * step).toFixed(3)),
  }));
}

export async function synthesizeTts(params: {
  text: string;
  voiceId?: string;
  rate?: number;
  pitch?: number;
}): Promise<TtsResult> {
  const text = params.text.trim();
  const voiceId = params.voiceId || 'vi-VN-NamMinhNeural';
  const rate = params.rate ?? 1.0;
  const pitch = params.pitch ?? 0;

  await fs.mkdir(TTS_CACHE_DIR, { recursive: true });
  const hash = computeTtsHash(text, voiceId, rate, pitch);
  const mp3Path = path.join(TTS_CACHE_DIR, `${hash}.mp3`);
  const metaPath = path.join(TTS_CACHE_DIR, `${hash}.json`);
  const audioUrl = `/media/tts/${hash}.mp3`;

  // Return cached audio immediately if present and non-empty; clean up corrupted 0-byte files
  try {
    const mp3Stat = await fs.stat(mp3Path);
    if (mp3Stat.size <= 256) {
      await fs.unlink(mp3Path).catch(() => {});
    } else {
      const metaRaw = await fs.readFile(metaPath, 'utf8');
      const meta = JSON.parse(metaRaw) as { duration: number; wordTimings: WordTiming[] };
      return {
        hash,
        audioUrl,
        mp3Path,
        duration: meta.duration,
        wordTimings: meta.wordTimings,
      };
    }
  } catch {
    // Cache miss -> generate
  }

  const pyScript = path.resolve(process.cwd(), 'server', 'scripts', 'edge_tts_gen.py');
  await new Promise<void>((resolve, reject) => {
    const proc = spawn('python', [pyScript], {
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    });
    let errLog = '';
    proc.stderr.on('data', (d) => (errLog += d.toString()));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Edge TTS exited with ${code}: ${errLog}`));
    });
    proc.on('error', reject);
    proc.stdin.write(
      JSON.stringify({
        text,
        voice: voiceId,
        rate: formatRate(rate),
        pitch: formatPitch(pitch),
        mp3: mp3Path,
        meta: metaPath,
      }),
      'utf8'
    );
    proc.stdin.end();
  });

  // Verify non-empty output file
  try {
    const outStat = await fs.stat(mp3Path);
    if (outStat.size <= 256) {
      await fs.unlink(mp3Path).catch(() => {});
      throw new Error('File giọng đọc bị rỗng (0 byte) — thử bấm lại.');
    }
  } catch (err: any) {
    throw new Error(err?.message || 'Không tạo được file giọng đọc TTS.');
  }

  const probedDur = await probeAudioDuration(mp3Path);
  let meta = { duration: probedDur, wordTimings: [] as WordTiming[] };
  try {
    const raw = await fs.readFile(metaPath, 'utf8');
    meta = JSON.parse(raw);
  } catch {
    // ignore
  }

  const finalDuration = Math.max(0.4, probedDur || meta.duration || text.split(/\s+/).length / 2.6);
  const finalTimings =
    meta.wordTimings && meta.wordTimings.length > 0
      ? meta.wordTimings
      : buildFallbackWordTimings(text, finalDuration);

  await fs.writeFile(
    metaPath,
    JSON.stringify({ duration: finalDuration, wordTimings: finalTimings }),
    'utf8'
  );

  return {
    hash,
    audioUrl,
    mp3Path,
    duration: finalDuration,
    wordTimings: finalTimings,
  };
}

export async function synthesizeProjectTts(
  project: MovieProject,
  autoFitDuration = true,
  onProgress?: (done: number, total: number, text: string) => void
): Promise<MovieProject & { __ttsMeta?: { totalCount: number; failedCount: number } }> {
  const cloned: MovieProject = JSON.parse(JSON.stringify(project));
  const jobs: { sceneIdx: number; dlgIdx: number }[] = [];

  cloned.scenes.forEach((sc, si) => {
    sc.dialogues.forEach((dlg, di) => {
      if (dlg.text.trim()) jobs.push({ sceneIdx: si, dlgIdx: di });
    });
  });

  let succeededCount = 0;
  let failedCount = 0;
  let lastErrorMsg = '';

  for (let i = 0; i < jobs.length; i++) {
    const { sceneIdx, dlgIdx } = jobs[i];
    const scene = cloned.scenes[sceneIdx];
    const dlg = scene.dialogues[dlgIdx];
    const charDef = cloned.characters.find((c) => c.id === dlg.characterId);

    const voiceId =
      dlg.voiceId ||
      (dlg.characterId === 'narrator' ? cloned.narratorVoice : charDef?.voiceId) ||
      cloned.narratorVoice;
    const rate =
      dlg.rate ??
      (dlg.characterId === 'narrator' ? cloned.narratorRate : charDef?.voiceRate) ??
      1.0;
    const pitch = dlg.pitch ?? charDef?.voicePitch ?? 0;

    onProgress?.(i, jobs.length, dlg.text);

    try {
      const res = await synthesizeTts({ text: dlg.text, voiceId, rate, pitch });
      dlg.audioHash = res.hash;
      dlg.audioUrl = res.audioUrl;
      dlg.audioDuration = res.duration;
      dlg.duration = res.duration;
      dlg.wordTimings = res.wordTimings;
      dlg.voiceId = voiceId;
      dlg.rate = rate;
      dlg.pitch = pitch;
      succeededCount++;

      // Reflow subsequent dialogues in the same scene so they don't overlap
      if (dlgIdx > 0) {
        const prev = scene.dialogues[dlgIdx - 1];
        const prevEnd = prev.startTime + (prev.audioDuration || prev.duration) + 0.25;
        if (dlg.startTime < prevEnd) {
          dlg.startTime = Number(prevEnd.toFixed(2));
        }
      }

      if (autoFitDuration) {
        const end = dlg.startTime + res.duration + 0.35;
        if (end > scene.duration) {
          scene.duration = Number(end.toFixed(2));
        }
      }
    } catch (err: any) {
      failedCount++;
      lastErrorMsg = err?.message || 'TTS error';
      console.warn(`TTS failed at scene ${scene.id} dialogue ${dlg.id}:`, lastErrorMsg);
    }
  }

  if (jobs.length > 0 && succeededCount === 0 && failedCount > 0) {
    throw new Error(
      `Không kết nối được giọng đọc Edge TTS (${lastErrorMsg}). Kiểm tra mạng Internet hoặc thử lại.`
    );
  }

  if (autoFitDuration) trimSilentTails(cloned);

  onProgress?.(jobs.length, jobs.length, 'Hoàn tất');
  // Có giọng thật → thời điểm từng chữ đã chính xác: dựng lại góc máy/chữ/đạo cụ khớp nhịp đọc
  const finalProject = cloned.director?.enabled
    ? directProject(cloned, { intensity: cloned.director.intensity, autoCaptionStyle: false, overrideTransitions: false }).project
    : cloned;
  finalProject.updatedAt = new Date().toISOString();
  return Object.assign(finalProject, {
    __ttsMeta: { totalCount: jobs.length, failedCount },
  });
}

export async function decodeMp3ToMonoFloat32(
  mp3Path: string,
  sampleRate = 44100
): Promise<Float32Array> {
  const ffBin = ffmpegPath as unknown as string | null;
  if (!ffBin) throw new Error('ffmpeg-static not available');
  return new Promise((resolve, reject) => {
    const proc = spawn(
      ffBin,
      [
        '-v',
        'error',
        '-i',
        mp3Path,
        '-f',
        'f32le',
        '-acodec',
        'pcm_f32le',
        '-ac',
        '1',
        '-ar',
        String(sampleRate),
        'pipe:1',
      ],
      { windowsHide: true }
    );

    const chunks: Buffer[] = [];
    let errText = '';
    proc.stdout.on('data', (d: Buffer) => chunks.push(d));
    proc.stderr.on('data', (d: Buffer) => (errText += d.toString()));
    proc.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`ffmpeg decode error ${code}: ${errText}`));
      }
      const buf = Buffer.concat(chunks);
      const aligned = buf.byteLength - (buf.byteLength % 4);
      const floatView = new Float32Array(
        buf.buffer,
        buf.byteOffset,
        aligned / 4
      );
      resolve(new Float32Array(floatView));
    });
    proc.on('error', reject);
  });
}

/**
 * Cắt khoảng lặng cuối cảnh: kịch bản AI thường ước lượng thời lượng dài hơn giọng đọc thật,
 * để lại 2–4 giây im lặng mỗi cảnh (giết tỷ lệ xem hết ở video ngắn). Chỉ cắt khi mọi câu thoại
 * của cảnh đã có giọng, và không cắt vào chữ/động tác/đạo cụ người dùng tự đặt (id không phải dir_).
 */
export function trimSilentTails(project: MovieProject, pad = 0.6): void {
  for (const sc of project.scenes) {
    const spoken = sc.dialogues.filter((d) => d.text.trim());
    if (spoken.length === 0 || spoken.some((d) => !d.audioDuration)) continue;
    const voiceEnd = Math.max(...spoken.map((d) => d.startTime + (d.audioDuration || d.duration)));
    const manual = [...sc.texts, ...sc.actions, ...sc.props].filter((x) => !x.id.startsWith('dir_'));
    const manualEnd = manual.length ? Math.max(...manual.map((x) => x.startTime + x.duration)) : 0;
    const target = Number(Math.max(2.5, voiceEnd + pad, manualEnd).toFixed(2));
    if (sc.duration - target < 0.4) continue;
    sc.duration = target;
    // Mục do Đạo diễn tạo sẽ được dựng lại; vẫn kẹp lại để không vượt cảnh nếu Đạo diễn đang tắt
    for (const x of [...sc.texts, ...sc.actions, ...sc.props]) {
      if (x.startTime >= target) x.startTime = Math.max(0, target - 0.5);
      x.duration = Math.min(x.duration, Number((target - x.startTime).toFixed(2)));
    }
  }
}
