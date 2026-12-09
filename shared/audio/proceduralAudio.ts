import type { AmbienceKind, BgmPreset, SfxId } from '../types.js';

export const AUDIO_SAMPLE_RATE = 44100;

export const BGM_CATALOG: { id: BgmPreset; name: string; mood: string }[] = [
  { id: 'none', name: 'Không nhạc nền', mood: 'Yên tĩnh' },
  { id: 'gentle_folk', name: 'Nhẹ (Ngũ cung dân gian)', mood: 'Hợp lịch sử & kể chuyện' },
  { id: 'epic_history', name: 'Hào hùng sử thi', mood: 'Chiến trận & cao trào' },
  { id: 'lofi_study', name: 'Lo-fi Kiến thức', mood: 'Khoa học, Tài chính, Tâm lý' },
  { id: 'playful', name: 'Vui tươi năng động', mood: 'Giải thích, TikTok, Tech' },
  { id: 'mystery', name: 'Bí ẩn kịch tính', mood: 'Phá án, Plot twist' },
  { id: 'upbeat_pop', name: 'Sôi động bắt tai', mood: 'TikTok / Reels nhịp nhanh, top-list' },
  { id: 'emotional_piano', name: 'Piano cảm xúc', mood: 'Chuyện cảm động, tâm lý, kết truyện' },
  { id: 'tech_pulse', name: 'Nhịp công nghệ', mood: 'AI, công nghệ, tài chính hiện đại' },
];

export const SFX_CATALOG: { id: SfxId; name: string }[] = [
  { id: 'none', name: 'Không tiếng động' },
  { id: 'pop', name: 'Pop (Hiện đồ vật)' },
  { id: 'whoosh', name: 'Whoosh (Lướt nhanh)' },
  { id: 'coin', name: 'Keng tiền xu' },
  { id: 'stamp', name: 'Đóng dấu / Mốc năm' },
  { id: 'drum', name: 'Trống hào hùng' },
  { id: 'ding', name: 'Ding (Ý tưởng sáng)' },
  { id: 'alert', name: 'Cảnh báo (!)' },
  { id: 'paper', name: 'Giấy sột soạt' },
  { id: 'footsteps', name: 'Bước chân' },
  { id: 'sword', name: 'Gươm chạm (keng)' },
  { id: 'cheer', name: 'Đám đông reo hò' },
  { id: 'boom', name: 'Tiếng nện trầm (bi tráng)' },
  { id: 'sting', name: 'Hợp âm dồn (kịch tính)' },
  { id: 'march', name: 'Trống hành quân' },
  { id: 'gasp', name: 'Hít vào kinh ngạc' },
];

/** Nhiễu trắng xác định (cùng i → cùng giá trị) để bản xem thử và bản xuất giống hệt nhau */
function noiseAt(i: number, seed = 0): number {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export const VALID_BGM_PRESETS: BgmPreset[] = [
  'none',
  'gentle_folk',
  'epic_history',
  'lofi_study',
  'playful',
  'mystery',
  'upbeat_pop',
  'emotional_piano',
  'tech_pulse',
];

export function normalizeBgmPreset(
  raw: unknown,
  fallback: BgmPreset = 'gentle_folk'
): BgmPreset {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if ((VALID_BGM_PRESETS as string[]).includes(clean)) {
      return clean as BgmPreset;
    }
    if (/none|silent|off|khong/.test(clean)) return 'none';
    if (/piano|emotional|sad|touching|cam_dong|buon/.test(clean)) return 'emotional_piano';
    if (/tech|synth|electronic|futur|cyber|cong_nghe/.test(clean)) return 'tech_pulse';
    if (/pop|energetic|trend|dance|edm|soi_dong/.test(clean)) return 'upbeat_pop';
    if (/epic|orchestral|heroic|war|battle|dramatic|cinematic|hao_hung/.test(clean)) {
      return 'epic_history';
    }
    if (/mystery|dark|suspense|horror|bi_an|thriller/.test(clean)) {
      return 'mystery';
    }
    if (/lofi|calm|study|chill|soft|ambient|relax/.test(clean)) {
      return 'lofi_study';
    }
    if (/playful|fun|upbeat|tech|happy|vui/.test(clean)) {
      return 'playful';
    }
    if (/folk|dan_gian|nha_nhac|co_truyen/.test(clean)) {
      return 'gentle_folk';
    }
  }
  return (VALID_BGM_PRESETS as string[]).includes(fallback) ? fallback : 'gentle_folk';
}

/**
 * Generates copyright-free loopable procedural BGM mono samples at sampleRate.
 */
export function synthesizeBgmSamples(
  preset: BgmPreset,
  durationSec: number,
  sampleRate = AUDIO_SAMPLE_RATE
): Float32Array {
  const totalSamples = Math.max(1, Math.ceil(durationSec * sampleRate));
  const out = new Float32Array(totalSamples);
  const safePreset = normalizeBgmPreset(preset);
  if (safePreset === 'none') return out;

  // Pentatonic & scale frequencies
  const scales: Record<
    Exclude<BgmPreset, 'none'>,
    { notes: number[]; bpm: number; wave: 'pluck' | 'pad' | 'bass' | 'piano' | 'arp'; beat?: boolean }
  > = {
    gentle_folk: { notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], bpm: 84, wave: 'pluck' },
    epic_history: { notes: [146.83, 174.61, 220.0, 261.63, 293.66, 349.23], bpm: 108, wave: 'bass' },
    lofi_study: { notes: [220.0, 261.63, 329.63, 392.0, 493.88], bpm: 76, wave: 'pad' },
    playful: { notes: [329.63, 392.0, 440.0, 523.25, 659.25], bpm: 118, wave: 'pluck' },
    mystery: { notes: [196.0, 207.65, 246.94, 293.66, 311.13], bpm: 72, wave: 'pad' },
    upbeat_pop: { notes: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33], bpm: 124, wave: 'pluck', beat: true },
    emotional_piano: { notes: [220.0, 261.63, 329.63, 349.23, 392.0, 440.0], bpm: 66, wave: 'piano' },
    tech_pulse: { notes: [196.0, 233.08, 293.66, 349.23, 392.0, 466.16], bpm: 112, wave: 'arp', beat: true },
  };

  const cfg = scales[safePreset] ?? scales.gentle_folk;
  const beatDur = 60 / cfg.bpm;
  const pattern = [0, 2, 3, 4, 2, 1, 3, 0, 4, 5 % cfg.notes.length, 3, 2];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const stepIdx = Math.floor(t / beatDur);
    const localT = t - stepIdx * beatDur;
    const note = cfg.notes[pattern[stepIdx % pattern.length]];

    let sample = 0;
    if (cfg.wave === 'pluck') {
      const env = Math.exp(-localT * 5.2);
      sample =
        (Math.sin(2 * Math.PI * note * t) * 0.65 +
          Math.sin(2 * Math.PI * note * 2 * t) * 0.25) *
        env *
        0.22;
      // Soft bass root on beat 0 & 4
      if (stepIdx % 4 === 0) {
        sample += Math.sin(2 * Math.PI * (note * 0.5) * t) * Math.exp(-localT * 3) * 0.12;
      }
    } else if (cfg.wave === 'pad') {
      const env = Math.sin((localT / beatDur) * Math.PI);
      sample =
        (Math.sin(2 * Math.PI * note * t) * 0.5 +
          Math.sin(2 * Math.PI * (note * 1.5) * t) * 0.25) *
        (0.4 + 0.6 * env) *
        0.16;
    } else if (cfg.wave === 'piano') {
      // Piano: tấn công nhanh, tắt dần, thêm bội âm & nốt trầm mỗi ô nhịp
      const env = Math.exp(-localT * 2.6);
      sample =
        (Math.sin(2 * Math.PI * note * t) * 0.6 +
          Math.sin(2 * Math.PI * note * 2 * t) * 0.18 * Math.exp(-localT * 6) +
          Math.sin(2 * Math.PI * note * 3 * t) * 0.07 * Math.exp(-localT * 9)) *
        env *
        0.2;
      if (stepIdx % 4 === 0) {
        sample += Math.sin(2 * Math.PI * (note * 0.5) * t) * Math.exp(-localT * 1.6) * 0.1;
      }
    } else if (cfg.wave === 'arp') {
      // Arpeggio synth 1/2 phách: sóng vuông mềm
      const half = beatDur / 2;
      const sub = Math.floor(localT / half);
      const subT = localT - sub * half;
      const n = cfg.notes[(pattern[stepIdx % pattern.length] + sub * 2) % cfg.notes.length];
      const sq = Math.tanh(Math.sin(2 * Math.PI * n * t) * 3);
      sample = sq * Math.exp(-subT * 7) * 0.1;
      sample += Math.sin(2 * Math.PI * (cfg.notes[0] * 0.5) * t) * 0.05;
    } else {
      // Epic history: deep string pulse + soft drum on beat 0/2
      const env = Math.exp(-localT * 3.5);
      sample =
        (Math.sin(2 * Math.PI * note * t) * 0.5 +
          Math.sin(2 * Math.PI * (note * 0.5) * t) * 0.4) *
        env *
        0.22;
      if (stepIdx % 2 === 0 && localT < 0.16) {
        const drumFreq = 110 * Math.exp(-localT * 18);
        sample += Math.sin(2 * Math.PI * drumFreq * localT) * Math.exp(-localT * 20) * 0.25;
      }
    }

    if (cfg.beat) {
      // Trống kick mỗi phách + hi-hat (nhiễu giả ngẫu nhiên xác định) ở nửa phách
      if (localT < 0.18) {
        const f = 120 * Math.exp(-localT * 22) + 45;
        sample += Math.sin(2 * Math.PI * f * localT) * Math.exp(-localT * 16) * 0.22;
      }
      const hatT = localT - beatDur / 2;
      if (hatT >= 0 && hatT < 0.05) {
        const noise = Math.sin(i * 12.9898) * 43758.5453;
        sample += (noise - Math.floor(noise) - 0.5) * Math.exp(-hatT * 90) * 0.12;
      }
    }

    out[i] = Math.max(-0.9, Math.min(0.9, sample));
  }
  return out;
}

/**
 * Generates short procedural SFX mono PCM samples.
 */
export function synthesizeSfxSamples(
  sfx: SfxId,
  sampleRate = AUDIO_SAMPLE_RATE
): Float32Array {
  if (sfx === 'none') return new Float32Array(0);
  const durations: Record<Exclude<SfxId, 'none'>, number> = {
    pop: 0.14,
    whoosh: 0.28,
    coin: 0.35,
    stamp: 0.22,
    drum: 0.36,
    ding: 0.45,
    alert: 0.3,
    paper: 0.24,
    footsteps: 0.95,
    sword: 0.7,
    cheer: 1.8,
    boom: 1.4,
    sting: 1.1,
    march: 1.0,
    gasp: 0.55,
  };
  const len = Math.ceil(durations[sfx] * sampleRate);
  const out = new Float32Array(len);

  // Bộ lọc thông thấp 1 cực cho các tiếng dùng nhiễu
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const p = i / len;
    let v = 0;
    if (sfx === 'footsteps') {
      // 3 bước: tiếng thịch trầm + sột soạt đất
      const step = 0.3;
      const k = Math.floor(t / step);
      const lt = t - k * step;
      lp += (noiseAt(i, 3) - lp) * 0.18;
      const thump = Math.sin(2 * Math.PI * (70 + 40 * Math.exp(-lt * 40)) * lt) * Math.exp(-lt * 30);
      v = k < 3 ? (thump * 0.55 + lp * Math.exp(-lt * 22) * 0.9) * (k === 1 ? 0.8 : 1) : 0;
    } else if (sfx === 'sword') {
      // Kim loại: các bội âm không hài hòa tắt dần + tiếng chạm ngắn
      const partials = [1180, 1795, 2630, 3410, 4720];
      for (let k = 0; k < partials.length; k++) v += Math.sin(2 * Math.PI * partials[k] * t) * Math.exp(-t * (5 + k * 2.5)) * (0.22 - k * 0.03);
      v += noiseAt(i, 5) * Math.exp(-t * 90) * 0.5;
    } else if (sfx === 'cheer') {
      // Đám đông: nhiễu lọc dày + nhiều "giọng" hò dao động chậm
      lp += (noiseAt(i, 7) - lp) * 0.08;
      const env = Math.min(1, t / 0.25) * Math.min(1, (1.8 - t) / 0.7);
      let voices = 0;
      for (let k = 0; k < 6; k++) {
        const f = 260 + k * 47 + 30 * Math.sin(t * (2.3 + k));
        voices += Math.sin(2 * Math.PI * f * t + k) * (0.5 + 0.5 * Math.sin(t * (3.1 + k * 0.7) + k));
      }
      v = (lp * 1.6 + voices * 0.05) * env * 0.5;
    } else if (sfx === 'boom') {
      lp += (noiseAt(i, 9) - lp) * 0.02;
      const f = 38 + 30 * Math.exp(-t * 6);
      v = (Math.sin(2 * Math.PI * f * t) * 0.8 + lp * 2.2) * Math.exp(-t * 2.6) * 0.75;
    } else if (sfx === 'sting') {
      // Hợp âm thứ dồn mạnh (dàn dây) + nện trầm
      const chord = [146.83, 174.61, 220.0, 293.66];
      const env = Math.min(1, t / 0.02) * Math.exp(-t * 2.2);
      for (const f of chord) v += Math.tanh(Math.sin(2 * Math.PI * f * t) * 2.2) * 0.12;
      v = v * env + Math.sin(2 * Math.PI * (55 + 40 * Math.exp(-t * 9)) * t) * Math.exp(-t * 4) * 0.4;
    } else if (sfx === 'march') {
      // Trống trầm phách 1, trống con phách 2 & 2.5
      const hit = (at: number, freq: number, dec: number) => {
        const lt = t - at;
        return lt >= 0 ? Math.sin(2 * Math.PI * freq * Math.exp(-lt * 8) * lt) * Math.exp(-lt * dec) : 0;
      };
      lp += (noiseAt(i, 11) - lp) * 0.5;
      const snare = (at: number) => (t >= at ? lp * Math.exp(-(t - at) * 28) : 0);
      v = hit(0, 95, 12) * 0.7 + snare(0.5) * 0.5 + snare(0.75) * 0.35 + hit(0.5, 180, 30) * 0.15;
    } else if (sfx === 'gasp') {
      lp += (noiseAt(i, 13) - lp) * 0.35;
      lp2 += (lp - lp2) * 0.12;
      v = (lp - lp2) * Math.sin(Math.min(1, p * 1.4) * Math.PI) * 0.9;
    } else if (sfx === 'pop') {
      const freq = 260 + p * 520;
      v = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 28) * 0.55;
    } else if (sfx === 'coin') {
      const f = t < 0.08 ? 987.77 : 1318.51;
      v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 9) * 0.42;
    } else if (sfx === 'ding') {
      v =
        (Math.sin(2 * Math.PI * 1046.5 * t) * 0.6 +
          Math.sin(2 * Math.PI * 1567.98 * t) * 0.3) *
        Math.exp(-t * 7.5) *
        0.45;
    } else if (sfx === 'stamp' || sfx === 'drum') {
      const f = (sfx === 'stamp' ? 140 : 110) * Math.exp(-t * 14);
      v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 12) * 0.65;
    } else if (sfx === 'alert') {
      const f = t < 0.14 ? 780 : 960;
      v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 8) * 0.42;
    } else {
      // Filtered noise for whoosh / paper
      const noise = Math.sin(i * 12.9898) * 43758.5453;
      const white = (noise - Math.floor(noise)) * 2 - 1;
      const env = Math.sin(p * Math.PI);
      v = white * env * 0.25;
    }
    out[i] = Math.max(-0.95, Math.min(0.95, v));
  }
  return out;
}

export const AMBIENCE_CATALOG: { id: AmbienceKind; name: string }[] = [
  { id: 'fire', name: 'Lửa tí tách' },
  { id: 'crowd', name: 'Đám đông xì xào' },
  { id: 'battle', name: 'Chiến trận xa' },
  { id: 'water', name: 'Sông nước' },
  { id: 'night', name: 'Đêm (côn trùng)' },
  { id: 'wind', name: 'Gió' },
  { id: 'rain', name: 'Mưa' },
];

/** Tiếng nền lặp cho 1 đoạn: dùng chỉ số mẫu tuyệt đối để xem thử & xuất ra giống nhau */
export function synthesizeAmbience(
  kind: AmbienceKind,
  durationSec: number,
  sampleRate = AUDIO_SAMPLE_RATE,
  offsetSec = 0
): Float32Array {
  const n = Math.max(1, Math.ceil(durationSec * sampleRate));
  const out = new Float32Array(n);
  const base = Math.floor(offsetSec * sampleRate);
  let lp = 0;
  let lp2 = 0;
  for (let j = 0; j < n; j++) {
    const i = base + j;
    const t = i / sampleRate;
    const w = noiseAt(i, 21);
    let v = 0;
    if (kind === 'fire') {
      lp += (w - lp) * 0.03;
      v = lp * 0.9;
      // tiếng tí tách thưa
      const slot = Math.floor(t * 9);
      if (noiseAt(slot, 4) > 0.55) {
        const lt = t - slot / 9;
        v += noiseAt(i, 6) * Math.exp(-lt * 260) * 0.5;
      }
    } else if (kind === 'crowd' || kind === 'battle') {
      lp += (w - lp) * 0.06;
      lp2 += (lp - lp2) * 0.2;
      const swell = 0.65 + 0.35 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
      v = lp2 * 2.2 * swell;
      if (kind === 'battle') {
        // gươm khua & trống xa
        const slot = Math.floor(t * 2.2);
        const lt = t - slot / 2.2;
        if (noiseAt(slot, 8) > 0.2) v += Math.sin(2 * Math.PI * (1400 + 600 * noiseAt(slot, 9)) * lt) * Math.exp(-lt * 14) * 0.12;
        const beat = t % 0.9;
        v += Math.sin(2 * Math.PI * 70 * beat) * Math.exp(-beat * 10) * 0.22;
      }
    } else if (kind === 'water') {
      lp += (w - lp) * 0.05;
      v = lp * (0.55 + 0.45 * Math.sin(t * 2 * Math.PI * 0.16)) * 1.3;
    } else if (kind === 'wind') {
      lp += (w - lp) * 0.015;
      v = lp * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.37) * Math.sin(t * 0.11 + 2))) * 2.6;
    } else if (kind === 'rain') {
      lp += (w - lp) * 0.55;
      lp2 += (lp - lp2) * 0.05;
      v = (lp - lp2) * 0.35;
      const slot = Math.floor(t * 30);
      if (noiseAt(slot, 12) > 0.75) v += Math.sin(2 * Math.PI * 2600 * (t - slot / 30)) * Math.exp(-(t - slot / 30) * 120) * 0.08;
    } else {
      // night: dế kêu theo cụm + nền rất nhỏ
      lp += (w - lp) * 0.02;
      const cyc = t % 1.3;
      const chirp = cyc < 0.42 && Math.floor(cyc / 0.06) % 2 === 0 ? 1 : 0;
      v = lp * 0.35 + Math.sin(2 * Math.PI * 4400 * t) * chirp * 0.05 * (0.6 + 0.4 * Math.sin(t * 0.5));
    }
    out[j] = Math.max(-0.8, Math.min(0.8, v * 0.5));
  }
  return out;
}

/** Một đoạn nhạc nền trong dòng thời gian (nhạc đổi theo tâm trạng trường đoạn) */
export interface BgmSegment {
  startSec: number;
  endSec: number;
  preset: BgmPreset;
  /** Hệ số âm lượng của đoạn (cao trào to hơn, buồn nhỏ hơn) */
  gain: number;
}

export interface AmbienceSpan {
  startSec: number;
  endSec: number;
  kind: AmbienceKind;
  gain: number;
}

export const BGM_CROSSFADE_SEC = 1.6;

/** Ghép nhạc nền nhiều đoạn, chuyển đoạn bằng crossfade (mỗi đoạn có nhịp riêng của nó) */
export function synthesizeBgmTimeline(
  segments: BgmSegment[],
  totalDurationSec: number,
  sampleRate = AUDIO_SAMPLE_RATE
): Float32Array {
  const total = Math.max(1, Math.ceil(totalDurationSec * sampleRate));
  const out = new Float32Array(total);
  const fade = BGM_CROSSFADE_SEC;
  segments.forEach((seg, k) => {
    if (seg.preset === 'none' || seg.gain <= 0) return;
    const hasPrev = k > 0;
    const hasNext = k < segments.length - 1;
    const a = Math.max(0, seg.startSec - (hasPrev ? fade / 2 : 0));
    const b = Math.min(totalDurationSec, seg.endSec + (hasNext ? fade / 2 : 0));
    if (b - a <= 0.05) return;
    const buf = synthesizeBgmSamples(seg.preset, b - a, sampleRate);
    const s0 = Math.floor(a * sampleRate);
    const fadeN = Math.max(1, Math.floor(fade * sampleRate));
    for (let j = 0; j < buf.length && s0 + j < total; j++) {
      let g = seg.gain;
      if (hasPrev && j < fadeN) g *= Math.sin(((j / fadeN) * Math.PI) / 2);
      const fromEnd = buf.length - 1 - j;
      if (hasNext && fromEnd < fadeN) g *= Math.sin(((fromEnd / fadeN) * Math.PI) / 2);
      out[s0 + j] += buf[j] * g;
    }
  });
  return out;
}

export interface DialogueMixTrack {
  startSec: number;
  samples: Float32Array;
}

export interface SfxMixEvent {
  startSec: number;
  sfx: SfxId;
  /** Âm lượng riêng (mặc định 1) */
  gain?: number;
  /** -1 (trái) … 1 (phải); không đặt = xen kẽ nhẹ */
  pan?: number;
}

/** Phần thiết kế âm thanh theo cảm xúc truyền vào bộ trộn */
export interface SoundDesignMix {
  bgmSegments?: BgmSegment[];
  ambience?: AmbienceSpan[];
}

/**
 * Mixes BGM (with smooth auto-ducking whenever dialogue is active), Dialogue tracks, and SFX into a single mono Float32Array.
 */
/** Khoảng nghỉ giữa 2 câu ngắn hơn mức này thì nhạc nền vẫn giữ nén (tránh nhạc "phồng" lên rồi tụt). */
export const DUCK_BRIDGE_GAP_SEC = 1.4;
const DUCK_LEVEL = 0.22;

/**
 * Hệ số âm lượng nhạc nền theo thời gian: nén xuống khi có lời (vào nhanh ~70ms, nhả chậm ~550ms),
 * nối liền qua các khoảng nghỉ ngắn giữa câu / giữa cảnh.
 */
export function buildDuckingEnvelope(
  totalSamples: number,
  dialogues: { startSec: number; samples: { length: number } }[],
  sampleRate = AUDIO_SAMPLE_RATE
): Float32Array {
  const spans = dialogues
    .map((d) => [d.startSec, d.startSec + d.samples.length / sampleRate] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const sp of spans) {
    const last = merged[merged.length - 1];
    if (last && sp[0] - last[1] <= DUCK_BRIDGE_GAP_SEC) last[1] = Math.max(last[1], sp[1]);
    else merged.push([sp[0], sp[1]]);
  }
  const active = new Uint8Array(totalSamples);
  const lead = Math.round(0.12 * sampleRate);
  const tail = Math.round(0.2 * sampleRate);
  for (const [a, b] of merged) {
    const s0 = Math.max(0, Math.floor(a * sampleRate) - lead);
    const s1 = Math.min(totalSamples - 1, Math.floor(b * sampleRate) + tail);
    for (let i = s0; i <= s1; i++) active[i] = 1;
  }
  const attack = 1 - Math.exp(-1 / (0.07 * sampleRate));
  const release = 1 - Math.exp(-1 / (0.55 * sampleRate));
  const out = new Float32Array(totalSamples);
  let g = active[0] ? DUCK_LEVEL : 1;
  for (let i = 0; i < totalSamples; i++) {
    const target = active[i] ? DUCK_LEVEL : 1;
    g += (target - g) * (target < g ? attack : release);
    out[i] = g;
  }
  return out;
}

export function mixMasterAudio(
  totalDurationSec: number,
  bgmPreset: BgmPreset,
  bgmVolume: number,
  dialogues: DialogueMixTrack[],
  sfxEvents: SfxMixEvent[],
  sampleRate = AUDIO_SAMPLE_RATE
): Float32Array {
  const totalSamples = Math.max(1, Math.ceil(totalDurationSec * sampleRate));
  const mix = synthesizeBgmSamples(bgmPreset, totalDurationSec, sampleRate);

  // Nhạc nền nén dịu dưới giọng nói (giữ nén qua các khoảng nghỉ ngắn — không "phồng" giữa câu)
  const duck = buildDuckingEnvelope(totalSamples, dialogues, sampleRate);
  const vol = Math.max(0, Math.min(1, bgmVolume));
  for (let i = 0; i < totalSamples; i++) {
    mix[i] = mix[i] * vol * duck[i];
  }

  // Add dialogues
  for (const dlg of dialogues) {
    const startIdx = Math.max(0, Math.floor(dlg.startSec * sampleRate));
    const maxCopy = Math.min(dlg.samples.length, totalSamples - startIdx);
    for (let i = 0; i < maxCopy; i++) {
      mix[startIdx + i] += dlg.samples[i];
    }
  }

  // Add SFX
  const sfxCache = new Map<SfxId, Float32Array>();
  for (const ev of sfxEvents) {
    if (ev.sfx === 'none') continue;
    let sfxBuf = sfxCache.get(ev.sfx);
    if (!sfxBuf) {
      sfxBuf = synthesizeSfxSamples(ev.sfx, sampleRate);
      sfxCache.set(ev.sfx, sfxBuf);
    }
    const startIdx = Math.max(0, Math.floor(ev.startSec * sampleRate));
    const maxCopy = Math.min(sfxBuf.length, totalSamples - startIdx);
    for (let i = 0; i < maxCopy; i++) {
      mix[startIdx + i] += sfxBuf[i] * 0.65;
    }
  }

  // Soft limiter to prevent clipping
  for (let i = 0; i < totalSamples; i++) {
    if (mix[i] > 0.96) mix[i] = 0.96 + (mix[i] - 0.96) * 0.1;
    if (mix[i] < -0.96) mix[i] = -0.96 + (mix[i] + 0.96) * 0.1;
    mix[i] = Math.max(-1, Math.min(1, mix[i]));
  }
  return mix;
}

export function encodeWav(samples: Float32Array, sampleRate = AUDIO_SAMPLE_RATE): Uint8Array {
  const byteLength = 44 + samples.length * 2;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

/**
 * Lặp mẫu nhạc nền tùy chỉnh (MP3/WAV đã giải mã) với crossfade mượt 0.5s cho đủ thời lượng.
 */
function buildLoopedCustomBgm(
  source: Float32Array,
  totalSamples: number,
  sampleRate: number
): Float32Array {
  const out = new Float32Array(totalSamples);
  if (source.length === 0) return out;
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.5), Math.floor(source.length / 4));
  const step = Math.max(1, source.length - fadeSamples);
  let pos = 0;
  while (pos < totalSamples) {
    const remaining = totalSamples - pos;
    const copyLen = Math.min(source.length, remaining);
    for (let i = 0; i < copyLen; i++) {
      let gain = 1;
      if (pos > 0 && i < fadeSamples) gain = i / Math.max(1, fadeSamples);
      else if (fadeSamples > 0 && i >= source.length - fadeSamples) {
        gain = (source.length - i) / Math.max(1, fadeSamples);
      }
      out[pos + i] += source[i] * gain;
    }
    pos += step;
  }
  return out;
}

/**
 * Mix âm thanh Stereo (2 kênh L/R): nhạc nền (mã sinh hoặc file tùy chỉnh lặp mượt) có độ rộng Stereo dịu
 * kèm auto-ducking theo lời thoại, lời thoại căn giữa rõ nét, và SFX phân nhẹ hai bên.
 */
export function mixMasterAudioStereo(
  totalDurationSec: number,
  bgmPreset: BgmPreset,
  bgmVolume: number,
  dialogues: DialogueMixTrack[],
  sfxEvents: SfxMixEvent[],
  sampleRate = AUDIO_SAMPLE_RATE,
  customBgmSamples?: Float32Array,
  design?: SoundDesignMix
): { left: Float32Array; right: Float32Array } {
  const totalSamples = Math.max(1, Math.ceil(totalDurationSec * sampleRate));
  const bgmMono =
    customBgmSamples && customBgmSamples.length > 0
      ? buildLoopedCustomBgm(customBgmSamples, totalSamples, sampleRate)
      : design?.bgmSegments?.length && bgmPreset !== 'none'
        ? synthesizeBgmTimeline(design.bgmSegments, totalDurationSec, sampleRate)
        : synthesizeBgmSamples(bgmPreset, totalDurationSec, sampleRate);

  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const duck = buildDuckingEnvelope(totalSamples, dialogues, sampleRate);

  // Độ lệch Haas rất dịu (~8ms) tạo cảm giác âm trường Stereo cho nhạc nền mà không gây chói
  const haasDelay = Math.round(0.008 * sampleRate);
  const vol = Math.max(0, Math.min(1, bgmVolume));
  for (let i = 0; i < totalSamples; i++) {
    const gain = vol * duck[i];
    const delayedIdx = i >= haasDelay ? i - haasDelay : 0;
    left[i] = bgmMono[i] * gain;
    right[i] = (bgmMono[i] * 0.65 + bgmMono[delayedIdx] * 0.35) * gain;
  }

  // Tiếng nền theo cảnh: nén nhẹ dưới giọng (không tắt hẳn để giữ không khí), mở/tắt dần 0.6s
  for (const amb of design?.ambience ?? []) {
    const dur = amb.endSec - amb.startSec;
    if (dur <= 0.1 || amb.gain <= 0) continue;
    const buf = synthesizeAmbience(amb.kind, dur, sampleRate, amb.startSec);
    const s0 = Math.floor(amb.startSec * sampleRate);
    const fadeN = Math.floor(0.6 * sampleRate);
    for (let j = 0; j < buf.length && s0 + j < totalSamples; j++) {
      const idx = s0 + j;
      const edge = Math.min(1, j / fadeN, (buf.length - 1 - j) / fadeN);
      const g = amb.gain * edge * (0.3 + 0.7 * duck[idx]);
      const v = buf[j] * g;
      left[idx] += v;
      right[idx] += buf[Math.max(0, j - haasDelay)] * g;
    }
  }

  // Lời thoại căn giữa 100% (rõ nét trên cả điện thoại và loa)
  for (const dlg of dialogues) {
    const startIdx = Math.max(0, Math.floor(dlg.startSec * sampleRate));
    const maxCopy = Math.min(dlg.samples.length, totalSamples - startIdx);
    for (let i = 0; i < maxCopy; i++) {
      const s = dlg.samples[i];
      left[startIdx + i] += s;
      right[startIdx + i] += s;
    }
  }

  // SFX xen kẽ pan nhẹ (-0.18 / +0.18)
  const sfxCache = new Map<SfxId, Float32Array>();
  for (let evIdx = 0; evIdx < sfxEvents.length; evIdx++) {
    const ev = sfxEvents[evIdx];
    if (ev.sfx === 'none') continue;
    let sfxBuf = sfxCache.get(ev.sfx);
    if (!sfxBuf) {
      sfxBuf = synthesizeSfxSamples(ev.sfx, sampleRate);
      sfxCache.set(ev.sfx, sfxBuf);
    }
    const pan = ev.pan ?? (evIdx % 2 === 0 ? -0.18 : 0.18);
    const g = 0.62 * (ev.gain ?? 1);
    const lGain = g * (1 - Math.max(0, pan));
    const rGain = g * (1 - Math.max(0, -pan));
    const startIdx = Math.max(0, Math.floor(ev.startSec * sampleRate));
    const maxCopy = Math.min(sfxBuf.length, totalSamples - startIdx);
    for (let i = 0; i < maxCopy; i++) {
      left[startIdx + i] += sfxBuf[i] * lGain;
      right[startIdx + i] += sfxBuf[i] * rGain;
    }
  }

  // Soft limiter chống vỡ tiếng cho cả 2 kênh
  for (let i = 0; i < totalSamples; i++) {
    let l = left[i];
    if (l > 0.96) l = 0.96 + (l - 0.96) * 0.1;
    if (l < -0.96) l = -0.96 + (l + 0.96) * 0.1;
    left[i] = Math.max(-1, Math.min(1, l));

    let r = right[i];
    if (r > 0.96) r = 0.96 + (r - 0.96) * 0.1;
    if (r < -0.96) r = -0.96 + (r + 0.96) * 0.1;
    right[i] = Math.max(-1, Math.min(1, r));
  }

  return { left, right };
}

/** Mã hóa WAV Stereo 16-bit PCM (2 kênh xen kẽ L/R). */
export function encodeWavStereo(
  left: Float32Array,
  right: Float32Array,
  sampleRate = AUDIO_SAMPLE_RATE
): Uint8Array {
  const frames = Math.min(left.length, right.length);
  const dataBytes = frames * 4;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < frames; i++) {
    const cl = Math.max(-1, Math.min(1, left[i]));
    const cr = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, cl < 0 ? cl * 0x8000 : cl * 0x7fff, true);
    view.setInt16(offset + 2, cr < 0 ? cr * 0x8000 : cr * 0x7fff, true);
    offset += 4;
  }
  return new Uint8Array(buffer);
}
