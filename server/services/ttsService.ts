import { findNarratorId } from '../../shared/director/storyCast.js';
import { castProjectVoices, dialogueVoiceOverride, isOpenAiVoice, resolveDialogueVoice } from '../../shared/audio/voiceCasting.js';
import { expressiveProsody } from '../../shared/audio/soundDesign.js';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import type { MovieProject, WordTiming } from '../../shared/types.js';
import os from 'node:os';
import { getSettings, TTS_CACHE_DIR } from '../utils/storage.js';
import { alignWordsToSegments, detectSpeechSegments, normalizeVoiceFile } from './voiceAlign.js';
import { directProject } from '../../shared/director/autoDirector.js';
import { paceProject } from '../../shared/utils/pacing.js';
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

/** OpenAI: voiceId là tên giọng OpenAI (do phân vai) thì dùng, không thì giọng trong Cài đặt */
function openAiVoiceFor(voiceId: string, settings: { openaiTtsVoice?: string } | null): string {
  return isOpenAiVoice(voiceId) ? voiceId : settings?.openaiTtsVoice || 'alloy';
}

/** ElevenLabs: nhân vật được dán sẵn Voice ID của ElevenLabs (không phải giọng Edge "...Neural") thì dùng */
function elevenVoiceFor(voiceId: string, settings: { elevenlabsVoiceId?: string } | null): string {
  const own = voiceId && !/Neural$/.test(voiceId) && !isOpenAiVoice(voiceId) && /^[A-Za-z0-9]{16,32}$/.test(voiceId);
  return own ? voiceId : settings?.elevenlabsVoiceId || 'EXAVITQu4vr4xnSDxMaL';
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
  const settings = await getSettings().catch(() => null);
  const provider = settings?.ttsProvider || 'edge';
  if (provider === 'azure' && !settings?.azureSpeechKey?.trim()) {
    throw new Error('Đã chọn giọng Azure nhưng chưa nhập Azure Speech Key (Cài đặt AI → Giọng đọc).');
  }
  if (provider === 'openai' && !settings?.openaiApiKey?.trim() && !(settings?.openaiBaseUrl || '').includes('localhost')) {
    throw new Error('Đã chọn OpenAI TTS nhưng chưa nhập OpenAI API Key (Cài đặt AI).');
  }
  if (provider === 'elevenlabs' && !settings?.elevenlabsApiKey?.trim()) {
    throw new Error('Đã chọn ElevenLabs nhưng chưa nhập ElevenLabs API Key (Cài đặt AI → Giọng đọc).');
  }

  const hashPrefix =
    provider === 'edge'
      ? voiceId
      : provider === 'azure'
        ? `azure:${voiceId}`
        : provider === 'openai'
          ? `openai:${settings?.openaiTtsVoice || 'alloy'}`
          : `11labs:${settings?.elevenlabsVoiceId || 'EXAVITQu4vr4xnSDxMaL'}`;
  const hash = computeTtsHash(text, hashPrefix, rate, pitch);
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

  if (provider === 'azure') {
    return synthesizeAzure({
      text, voiceId, rate, pitch, hash, mp3Path, metaPath, audioUrl,
      key: settings!.azureSpeechKey!.trim(),
      region: (settings!.azureSpeechRegion || 'southeastasia').trim(),
    });
  }
  if (provider === 'openai') {
    return synthesizeOpenAiTts({
      text,
      voice: openAiVoiceFor(voiceId, settings),
      rate,
      hash,
      mp3Path,
      metaPath,
      audioUrl,
      apiKey: settings?.openaiApiKey || '',
      baseUrl: settings?.openaiBaseUrl || 'https://api.openai.com/v1',
    });
  }
  if (provider === 'elevenlabs') {
    return synthesizeElevenLabsTts({
      text,
      voiceId: elevenVoiceFor(voiceId, settings),
      hash,
      mp3Path,
      metaPath,
      audioUrl,
      apiKey: settings!.elevenlabsApiKey!.trim(),
    });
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
  onProgress?: (done: number, total: number, text: string) => void,
  /** Cắt khoảng lặng cuối cảnh (khi tạo giọng). Bước xuất video truyền false để video khớp đúng bản xem trước. */
  trimSilence = true
): Promise<MovieProject & { __ttsMeta?: { totalCount: number; failedCount: number } }> {
  const cloned: MovieProject = JSON.parse(JSON.stringify(project));
  const jobs: { sceneIdx: number; dlgIdx: number }[] = [];

  cloned.scenes.forEach((sc, si) => {
    sc.dialogues.forEach((dlg, di) => {
      // Giọng tự thu giữ nguyên, không tạo lại bằng giọng máy
      if (dlg.text.trim() && !(dlg.voiceSource === 'recorded' && dlg.audioHash)) jobs.push({ sceneIdx: si, dlgIdx: di });
    });
  });

  let succeededCount = 0;
  let failedCount = 0;
  let lastErrorMsg = '';

  const settings = await getSettings().catch(() => null);
  const provider = settings?.ttsProvider || 'edge';

  interface PreparedJob {
    idx: number;
    sceneIdx: number;
    dlgIdx: number;
    text: string;
    voiceId: string;
    rate: number;
    pitch: number;
    /** Người dùng tự đặt giọng/nhịp/cao độ cho câu này */
    userSet: boolean;
    hash: string;
    mp3Path: string;
    metaPath: string;
    audioUrl: string;
    cached?: TtsResult;
  }

  const prepared: PreparedJob[] = [];
  const narratorId = findNarratorId(cloned);
  // Phân giọng: người dẫn một giọng, mỗi nhân vật có lời thoại một giọng riêng
  const cast = castProjectVoices(cloned, { provider, openaiNarratorVoice: settings?.openaiTtsVoice });
  for (let i = 0; i < jobs.length; i++) {
    const { sceneIdx, dlgIdx } = jobs[i];
    const dlg = cloned.scenes[sceneIdx].dialogues[dlgIdx];
    const tuned = resolveDialogueVoice(cloned, dlg, cast);
    const own = dialogueVoiceOverride(dlg);
    // Giọng diễn cảm theo tâm trạng cảnh (chỉ khi người dùng không tự đặt nhịp/cao độ cho câu)
    const expr =
      own.rate !== undefined || own.pitch !== undefined
        ? { rateMul: 1, pitchAdd: 0 }
        : expressiveProsody(cloned, sceneIdx, dlg, narratorId);
    const voiceId = tuned.voiceId;
    const rate = Number(Math.max(0.75, Math.min(1.4, tuned.rate * expr.rateMul)).toFixed(3));
    const pitch = tuned.pitch + expr.pitchAdd;

    const hashPrefix =
      provider === 'edge'
        ? voiceId
        : provider === 'azure'
          ? `azure:${voiceId}`
          : provider === 'openai'
            ? `openai:${openAiVoiceFor(voiceId, settings)}`
            : `11labs:${elevenVoiceFor(voiceId, settings)}`;
    const hash = computeTtsHash(dlg.text.trim(), hashPrefix, rate, pitch);
    const mp3Path = path.join(TTS_CACHE_DIR, `${hash}.mp3`);
    const metaPath = path.join(TTS_CACHE_DIR, `${hash}.json`);
    const audioUrl = `/media/tts/${hash}.mp3`;

    let cached: TtsResult | undefined;
    try {
      const st = await fs.stat(mp3Path);
      if (st.size > 256) {
        const meta = JSON.parse(await fs.readFile(metaPath, 'utf8')) as {
          duration: number;
          wordTimings: WordTiming[];
        };
        cached = { hash, audioUrl, mp3Path, duration: meta.duration, wordTimings: meta.wordTimings };
      }
    } catch {
      // Cache miss
    }

    prepared.push({
      idx: i,
      sceneIdx,
      dlgIdx,
      text: dlg.text.trim(),
      voiceId,
      rate,
      pitch,
      userSet: Object.keys(own).length > 0,
      hash,
      mp3Path,
      metaPath,
      audioUrl,
      cached,
    });
  }

  const results = new Array<TtsResult | null>(prepared.length).fill(null);
  let completed = 0;

  // 1. Gán ngay các câu đã có trong cache
  const misses: PreparedJob[] = [];
  for (const job of prepared) {
    if (job.cached) {
      results[job.idx] = job.cached;
      completed++;
      succeededCount++;
      onProgress?.(completed, jobs.length, job.text);
    } else {
      misses.push(job);
    }
  }

  // 2. Xử lý song song các câu chưa có cache
  if (misses.length >= 2 && provider === 'edge') {
    await fs.mkdir(TTS_CACHE_DIR, { recursive: true });
    const pyScript = path.resolve(process.cwd(), 'server', 'scripts', 'edge_tts_gen.py');
    const batchItems = misses.map((m) => ({
      id: m.idx,
      text: m.text,
      voice: m.voiceId,
      rate: formatRate(m.rate),
      pitch: formatPitch(m.pitch),
      mp3: m.mp3Path,
      meta: m.metaPath,
    }));

    const batchStatus = new Map<number, { ok: boolean; error?: string }>();
    await new Promise<void>((resolve, reject) => {
      const proc = spawn('python', [pyScript], {
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      });
      let stdoutBuf = '';
      let errLog = '';
      proc.stdout.on('data', (chunk: Buffer) => {
        stdoutBuf += chunk.toString('utf8');
        let nl = stdoutBuf.indexOf('\n');
        while (nl >= 0) {
          const line = stdoutBuf.slice(0, nl).trim();
          stdoutBuf = stdoutBuf.slice(nl + 1);
          if (line) {
            try {
              const ev = JSON.parse(line) as { id: number; ok: boolean; error?: string };
              batchStatus.set(ev.id, ev);
              completed++;
              const match = prepared[ev.id];
              onProgress?.(completed, jobs.length, match?.text || '');
            } catch {
              // ignore non-json stdout
            }
          }
          nl = stdoutBuf.indexOf('\n');
        }
      });
      proc.stderr.on('data', (d) => (errLog += d.toString()));
      proc.on('close', (code) => {
        if (code === 0 || batchStatus.size > 0) resolve();
        else reject(new Error(`Edge TTS batch lỗi ${code}: ${errLog}`));
      });
      proc.on('error', reject);
      proc.stdin.write(JSON.stringify({ batch: batchItems, concurrency: 4 }), 'utf8');
      proc.stdin.end();
    }).catch((err) => {
      lastErrorMsg = err?.message || 'Edge TTS batch error';
    });

    // Đọc file mp3 + meta vừa sinh từ batch
    for (const m of misses) {
      const st = batchStatus.get(m.idx);
      if (st?.ok) {
        try {
          const outStat = await fs.stat(m.mp3Path);
          if (outStat.size > 256) {
            const probedDur = await probeAudioDuration(m.mp3Path);
            let meta = { duration: probedDur, wordTimings: [] as WordTiming[] };
            try {
              meta = JSON.parse(await fs.readFile(m.metaPath, 'utf8'));
            } catch {
              // ignore
            }
            const finalDuration = Math.max(
              0.4,
              probedDur || meta.duration || m.text.split(/\s+/).length / 2.6
            );
            const finalTimings =
              meta.wordTimings && meta.wordTimings.length > 0
                ? meta.wordTimings
                : buildFallbackWordTimings(m.text, finalDuration);
            await fs.writeFile(
              m.metaPath,
              JSON.stringify({ duration: finalDuration, wordTimings: finalTimings }),
              'utf8'
            );
            results[m.idx] = {
              hash: m.hash,
              audioUrl: m.audioUrl,
              mp3Path: m.mp3Path,
              duration: finalDuration,
              wordTimings: finalTimings,
            };
            succeededCount++;
            continue;
          }
        } catch {
          // fall through as failure
        }
      }
      // Lỗi trong lô song song (thường do mạng chập chờn / máy chủ Edge từ chối khi gửi dồn):
      // thử lại riêng từng câu một, tuần tự, trước khi tính là lỗi
      try {
        results[m.idx] = await synthesizeTts({ text: m.text, voiceId: m.voiceId, rate: m.rate, pitch: m.pitch });
        succeededCount++;
        continue;
      } catch (err: any) {
        lastErrorMsg = err?.message || st?.error || lastErrorMsg;
      }
      failedCount++;
      if (st?.error) lastErrorMsg = st.error;
    }
  } else if (misses.length > 0) {
    const concurrency = provider === 'edge' ? 1 : 3;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, misses.length) }, async () => {
      while (cursor < misses.length) {
        const m = misses[cursor++];
        try {
          const res = await synthesizeTts({
            text: m.text,
            voiceId: m.voiceId,
            rate: m.rate,
            pitch: m.pitch,
          });
          results[m.idx] = res;
          succeededCount++;
        } catch (err: any) {
          failedCount++;
          lastErrorMsg = err?.message || 'TTS error';
        } finally {
          completed++;
          onProgress?.(completed, jobs.length, m.text);
        }
      }
    });
    await Promise.all(workers);
  }

  // 3. Áp dụng kết quả & reflow tuần tự theo từng cảnh
  for (const job of prepared) {
    const res = results[job.idx];
    if (!res) continue;
    const scene = cloned.scenes[job.sceneIdx];
    const dlg = scene.dialogues[job.dlgIdx];
    dlg.audioHash = res.hash;
    dlg.audioUrl = res.audioUrl;
    dlg.audioDuration = res.duration;
    dlg.duration = res.duration;
    dlg.wordTimings = res.wordTimings;
    // Ghi lại giọng đã dùng; người dùng không tự đặt thì đánh dấu do app ghi (lần sau phân vai lại)
    dlg.voiceId = job.voiceId;
    dlg.rate = job.rate;
    dlg.pitch = job.pitch;
    dlg.voiceAuto = !job.userSet;

    if (job.dlgIdx > 0) {
      const prev = scene.dialogues[job.dlgIdx - 1];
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
  }

  if (jobs.length > 0 && succeededCount === 0 && failedCount > 0) {
    throw new Error(
      `Không kết nối được giọng đọc Edge TTS (${lastErrorMsg}). Kiểm tra mạng Internet hoặc thử lại.`
    );
  }

  // Xếp nhịp: dồn câu sát nhau theo nhịp kể, bỏ khoảng chết giữa câu & giữa cảnh
  if (autoFitDuration && trimSilence) paceProject(cloned);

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

const escapeXml = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** SSML cho Azure Speech (cùng bộ giọng Neural với Edge TTS). */
export function buildAzureSsml(text: string, voiceId: string, rate = 1, pitch = 0): string {
  const lang = voiceId.split('-').slice(0, 2).join('-') || 'vi-VN';
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}"><voice name="${escapeXml(
    voiceId
  )}"><prosody rate="${formatRate(rate)}" pitch="${formatPitch(pitch)}">${escapeXml(text)}</prosody></voice></speak>`;
}

async function synthesizeAzure(p: {
  text: string; voiceId: string; rate: number; pitch: number; hash: string;
  mp3Path: string; metaPath: string; audioUrl: string; key: string; region: string;
}): Promise<TtsResult> {
  const resp = await fetch(`https://${encodeURIComponent(p.region)}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': p.key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3',
      'User-Agent': 'xuong-hoat-hinh',
    },
    body: buildAzureSsml(p.text, p.voiceId, p.rate, p.pitch),
  });
  if (!resp.ok) {
    const detail = resp.status === 401 ? 'sai khóa hoặc sai vùng (region)' : resp.status === 429 ? 'vượt hạn mức' : await resp.text().catch(() => '');
    throw new Error(`Azure Speech lỗi ${resp.status}: ${detail}`.trim());
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length <= 256) throw new Error('Azure Speech trả về file rỗng.');
  await fs.writeFile(p.mp3Path, buf);
  const duration = Math.max(0.4, await probeAudioDuration(p.mp3Path));
  const segments = await detectSpeechSegments(p.mp3Path, duration).catch(() => [{ start: 0, end: duration }]);
  const wordTimings = alignWordsToSegments(p.text, segments);
  await fs.writeFile(p.metaPath, JSON.stringify({ duration, wordTimings }), 'utf8');
  return { hash: p.hash, audioUrl: p.audioUrl, mp3Path: p.mp3Path, duration, wordTimings };
}

/**
 * Lưu giọng người dùng tự thu / tải lên cho 1 câu thoại: chuẩn hoá (mp3, cắt lặng, cân âm lượng),
 * căn thời gian từng chữ theo khoảng nói. Lưu chung thư mục cache để bước xuất video đọc như giọng TTS.
 */
export async function saveRecordedVoice(data: Buffer, ext: string, text: string): Promise<TtsResult> {
  if (data.length < 1000) throw new Error('File giọng quá ngắn hoặc rỗng.');
  await fs.mkdir(TTS_CACHE_DIR, { recursive: true });
  const digest = crypto.createHash('sha256').update(data).update(text.trim()).digest('hex').slice(0, 24);
  const hash = `rec_${digest}`;
  const mp3Path = path.join(TTS_CACHE_DIR, `${hash}.mp3`);
  const metaPath = path.join(TTS_CACHE_DIR, `${hash}.json`);
  const safeExt = /^[a-z0-9]{2,5}$/i.test(ext) ? ext : 'bin';
  const tmp = path.join(os.tmpdir(), `xhh-voice-${digest}.${safeExt}`);
  await fs.writeFile(tmp, data);
  try {
    await normalizeVoiceFile(tmp, mp3Path);
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
  const duration = await probeAudioDuration(mp3Path);
  if (duration < 0.3) throw new Error('Không nghe thấy tiếng nói trong file — hãy thu lại gần micro hơn.');
  const segments = await detectSpeechSegments(mp3Path, duration).catch(() => [{ start: 0, end: duration }]);
  const wordTimings = alignWordsToSegments(text, segments);
  await fs.writeFile(metaPath, JSON.stringify({ duration, wordTimings }), 'utf8');
  return { hash, audioUrl: `/media/tts/${hash}.mp3`, mp3Path, duration, wordTimings };
}

/** Kiểm tra khóa Azure Speech bằng 1 câu ngắn (không lưu cache). */
export async function testAzureSpeech(key: string, region: string, voiceId = 'vi-VN-HoaiMyNeural'): Promise<number> {
  const resp = await fetch(`https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3',
      'User-Agent': 'xuong-hoat-hinh',
    },
    body: buildAzureSsml('Xin chào.', voiceId),
  });
  if (!resp.ok) throw new Error(resp.status === 401 ? 'Sai khóa hoặc sai vùng (region).' : `Azure Speech lỗi ${resp.status}.`);
  return (await resp.arrayBuffer()).byteLength;
}

async function synthesizeOpenAiTts(p: {
  text: string;
  voice: string;
  rate: number;
  hash: string;
  mp3Path: string;
  metaPath: string;
  audioUrl: string;
  apiKey: string;
  baseUrl: string;
}): Promise<TtsResult> {
  const cleanBase = p.baseUrl.replace(/\/+$/, '');
  const resp = await fetch(`${cleanBase}/audio/speech`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(p.apiKey ? { Authorization: `Bearer ${p.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: 'tts-1',
      input: p.text,
      voice: p.voice || 'alloy',
      speed: Math.max(0.5, Math.min(2, p.rate || 1)),
      response_format: 'mp3',
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`OpenAI TTS lỗi ${resp.status}: ${errText.slice(0, 200)}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length <= 256) throw new Error('OpenAI TTS trả về file rỗng.');
  await fs.writeFile(p.mp3Path, buf);
  const duration = Math.max(0.4, await probeAudioDuration(p.mp3Path));
  const segments = await detectSpeechSegments(p.mp3Path, duration).catch(() => [{ start: 0, end: duration }]);
  const wordTimings = alignWordsToSegments(p.text, segments);
  await fs.writeFile(p.metaPath, JSON.stringify({ duration, wordTimings }), 'utf8');
  return { hash: p.hash, audioUrl: p.audioUrl, mp3Path: p.mp3Path, duration, wordTimings };
}

async function synthesizeElevenLabsTts(p: {
  text: string;
  voiceId: string;
  hash: string;
  mp3Path: string;
  metaPath: string;
  audioUrl: string;
  apiKey: string;
}): Promise<TtsResult> {
  const resp = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(p.voiceId)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': p.apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: p.text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    }
  );
  if (!resp.ok) {
    const detail = resp.status === 401 ? 'sai API key ElevenLabs' : await resp.text().catch(() => '');
    throw new Error(`ElevenLabs TTS lỗi ${resp.status}: ${detail.slice(0, 200)}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length <= 256) throw new Error('ElevenLabs trả về file rỗng.');
  await fs.writeFile(p.mp3Path, buf);
  const duration = Math.max(0.4, await probeAudioDuration(p.mp3Path));
  const segments = await detectSpeechSegments(p.mp3Path, duration).catch(() => [{ start: 0, end: duration }]);
  const wordTimings = alignWordsToSegments(p.text, segments);
  await fs.writeFile(p.metaPath, JSON.stringify({ duration, wordTimings }), 'utf8');
  return { hash: p.hash, audioUrl: p.audioUrl, mp3Path: p.mp3Path, duration, wordTimings };
}
