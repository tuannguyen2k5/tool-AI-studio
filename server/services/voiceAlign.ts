/**
 * Căn thời gian từng chữ cho giọng không có mốc chữ sẵn (giọng tự thu, Azure REST):
 * dùng ffmpeg silencedetect tìm các đoạn có tiếng nói, rồi rải chữ vào các đoạn đó theo độ dài âm tiết.
 * Không chính xác như nhận dạng giọng nói nhưng đủ để nhân vật mấp máy môi và phụ đề karaoke đi đúng nhịp.
 */
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import type { WordTiming } from '../../shared/types.js';

export interface SpeechSegment {
  start: number;
  end: number;
}

function runFfmpeg(args: string[]): Promise<{ code: number; stderr: string }> {
  const bin = ffmpegPath as unknown as string | null;
  if (!bin) return Promise.reject(new Error('Không tìm thấy ffmpeg-static.'));
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('close', (code) => resolve({ code: code ?? 1, stderr }));
    proc.on('error', reject);
  });
}

/** Chuyển file bất kỳ (webm/ogg/m4a/wav/mp3) → mp3 mono 44.1kHz, cắt lặng đầu/cuối, chuẩn hoá âm lượng. */
export async function normalizeVoiceFile(input: string, output: string): Promise<void> {
  const trim = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.08';
  const filter = `${trim},areverse,${trim},areverse,loudnorm=I=-16:TP=-1.5:LRA=11`;
  const { code, stderr } = await runFfmpeg(['-y', '-i', input, '-af', filter, '-ac', '1', '-ar', '44100', '-b:a', '128k', output]);
  if (code !== 0) throw new Error(`Không đọc được file giọng: ${stderr.split('\n').slice(-3).join(' ').trim()}`);
}

export function parseSilenceLog(stderr: string, duration: number): SpeechSegment[] {
  const silences: SpeechSegment[] = [];
  let pendingStart: number | null = null;
  for (const line of stderr.split('\n')) {
    const s = line.match(/silence_start:\s*(-?[\d.]+)/);
    if (s) pendingStart = Math.max(0, Number(s[1]));
    const e = line.match(/silence_end:\s*([\d.]+)/);
    if (e && pendingStart !== null) {
      silences.push({ start: pendingStart, end: Number(e[1]) });
      pendingStart = null;
    }
  }
  if (pendingStart !== null) silences.push({ start: pendingStart, end: duration });
  const speech: SpeechSegment[] = [];
  let cursor = 0;
  for (const sil of silences) {
    if (sil.start - cursor > 0.05) speech.push({ start: cursor, end: sil.start });
    cursor = Math.max(cursor, sil.end);
  }
  if (duration - cursor > 0.05) speech.push({ start: cursor, end: duration });
  return speech.length > 0 ? speech : [{ start: 0, end: duration }];
}

export async function detectSpeechSegments(file: string, duration: number): Promise<SpeechSegment[]> {
  const { stderr } = await runFfmpeg(['-i', file, '-af', 'silencedetect=noise=-34dB:d=0.16', '-f', 'null', '-']);
  return parseSilenceLog(stderr, duration);
}

/** Trọng số đọc của 1 chữ: số nguyên âm (≈ âm tiết tiếng Việt) + phần nhỏ theo độ dài; dấu câu kéo dài thêm. */
function wordWeight(w: string): number {
  const vowels = (w.normalize('NFD').match(/[aeiouyAEIOUY]/g) ?? []).length;
  const pause = /[,;:]$/.test(w) ? 0.6 : /[.!?…]$/.test(w) ? 0.9 : 0;
  return Math.max(1, vowels * 0.6 + w.length * 0.08) + pause;
}

/** Rải các chữ vào các đoạn có tiếng, theo trọng số; ranh giới chữ không vắt qua khoảng lặng. */
export function alignWordsToSegments(text: string, segments: SpeechSegment[]): WordTiming[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const segs = segments.filter((s) => s.end - s.start > 0.04);
  if (words.length === 0 || segs.length === 0) return [];
  const weights = words.map(wordWeight);
  const totalW = weights.reduce((a, b) => a + b, 0);
  const totalT = segs.reduce((a, s) => a + (s.end - s.start), 0);
  // Gán từng chữ vào đoạn theo vị trí lũy kế trên trục "thời gian nói"
  const out: WordTiming[] = [];
  let acc = 0;
  const toReal = (speechT: number): number => {
    let rest = speechT;
    for (const s of segs) {
      const len = s.end - s.start;
      if (rest <= len + 1e-9) return s.start + rest;
      rest -= len;
    }
    return segs[segs.length - 1].end;
  };
  words.forEach((word, i) => {
    const a = (acc / totalW) * totalT;
    acc += weights[i];
    const b = (acc / totalW) * totalT;
    let start = toReal(a + 1e-6); // điểm đầu chữ thuộc đoạn kế tiếp nếu nằm đúng ranh giới
    let end = toReal(b);
    // Không cho chữ vắt qua khoảng lặng: cắt về cuối đoạn chứa điểm bắt đầu
    const seg = segs.find((s) => start >= s.start - 1e-6 && start <= s.end + 1e-6);
    if (seg && end > seg.end) end = seg.end;
    if (end - start < 0.06) end = start + 0.06;
    out.push({ word, startSec: Number(start.toFixed(3)), endSec: Number(end.toFixed(3)) });
  });
  return out;
}
