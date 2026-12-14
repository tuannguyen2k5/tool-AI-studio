/**
 * Phân vai giọng: người dẫn chuyện một giọng, mỗi nhân vật có lời thoại một giọng riêng,
 * không ai trùng ai. Edge TTS tiếng Việt chỉ có 2 giọng gốc (nam/nữ) nên các nhân vật cùng
 * giới được tách bằng cao độ (cách nhau ≥ PITCH_GAP Hz) + nhịp; hết chỗ thì (nếu bật) mượn
 * giọng đa ngôn ngữ. OpenAI TTS có nhiều giọng thật → mỗi nhân vật một giọng.
 */
import type { CharacterDef, DialogueClip, MovieProject } from '../types.js';
import { findNarratorId } from '../director/storyCast.js';

export interface VoiceProfile {
  voiceId: string;
  rate: number;
  pitch: number;
}

export type TtsProviderId = 'edge' | 'azure' | 'openai' | 'elevenlabs';

/** Hai giọng cùng voiceId phải lệch nhau ít nhất chừng này Hz mới nghe ra người khác */
export const PITCH_GAP = 8;
const PITCH_MIN = -24;
const PITCH_MAX = 24;

const VI_MALE = 'vi-VN-NamMinhNeural';
const VI_FEMALE = 'vi-VN-HoaiMyNeural';
const MULTI_MALE = ['en-US-AndrewMultilingualNeural', 'en-US-BrianMultilingualNeural', 'en-AU-WilliamMultilingualNeural'];
const MULTI_FEMALE = ['en-US-AvaMultilingualNeural', 'en-US-EmmaMultilingualNeural'];

/** Giọng OpenAI TTS theo giới (đều đọc được tiếng Việt) */
export const OPENAI_VOICES = {
  male: ['onyx', 'echo', 'ash', 'fable', 'verse'],
  female: ['nova', 'shimmer', 'coral', 'sage', 'ballad'],
  neutral: ['alloy'],
};
const ALL_OPENAI = new Set([...OPENAI_VOICES.male, ...OPENAI_VOICES.female, ...OPENAI_VOICES.neutral]);

export function isOpenAiVoice(id: string | undefined): boolean {
  return Boolean(id && ALL_OPENAI.has(id));
}

const clampPitch = (p: number) => Math.max(PITCH_MIN, Math.min(PITCH_MAX, Math.round(p)));
const clampRate = (r: number) => Number(Math.max(0.75, Math.min(1.4, r)).toFixed(2));

/**
 * Giá trị giọng do người dùng tự đặt riêng cho câu này (khác với giá trị app tự ghi lại sau khi
 * tạo giọng). `voiceAuto` = app ghi; dự án cũ chưa có cờ mà đã có audio → coi là app ghi.
 */
export function dialogueVoiceOverride(dlg: DialogueClip): Partial<VoiceProfile> {
  const auto = dlg.voiceAuto ?? Boolean(dlg.audioHash && dlg.voiceSource !== 'recorded');
  if (auto) return {};
  const out: Partial<VoiceProfile> = {};
  if (dlg.voiceId) out.voiceId = dlg.voiceId;
  if (dlg.rate !== undefined) out.rate = dlg.rate;
  if (dlg.pitch !== undefined) out.pitch = dlg.pitch;
  return out;
}

/** Nhân vật có lời thoại, theo thứ tự lên tiếng lần đầu (không gồm người dẫn) */
export function speakingCharacters(project: MovieProject, narratorId = findNarratorId(project)): CharacterDef[] {
  const order: string[] = [];
  for (const sc of project.scenes)
    for (const d of sc.dialogues)
      if (d.text.trim() && d.characterId !== 'narrator' && d.characterId !== narratorId && !order.includes(d.characterId))
        order.push(d.characterId);
  return order.map((id) => project.characters.find((c) => c.id === id)).filter((c): c is CharacterDef => Boolean(c));
}

function narratorProfile(project: MovieProject, narratorId: string): VoiceProfile {
  const def = project.characters.find((c) => c.id === narratorId);
  if (narratorId === 'narrator' || !def) {
    return { voiceId: project.narratorVoice || VI_MALE, rate: project.narratorRate ?? 1, pitch: 0 };
  }
  return { voiceId: def.voiceId || project.narratorVoice, rate: project.narratorRate ?? def.voiceRate ?? 1, pitch: def.voicePitch ?? 0 };
}

/** Giọng gốc của nhân vật: sửa giọng Việt sai giới, thêm màu theo tuổi */
function baseProfile(def: CharacterDef): VoiceProfile {
  let voiceId = def.voiceId && !isOpenAiVoice(def.voiceId) ? def.voiceId : def.gender === 'female' ? VI_FEMALE : VI_MALE;
  if (def.gender === 'female' && voiceId === VI_MALE) voiceId = VI_FEMALE;
  if (def.gender === 'male' && voiceId === VI_FEMALE) voiceId = VI_MALE;
  let pitch = def.voicePitch ?? 0;
  let rate = def.voiceRate ?? 1;
  if (def.age === 'child') {
    pitch += 12;
    rate *= 1.06;
  } else if (def.age === 'elder') {
    pitch -= 6;
    rate *= 0.92;
  }
  return { voiceId, rate: clampRate(rate), pitch: clampPitch(pitch) };
}

function tooClose(a: VoiceProfile, b: VoiceProfile): boolean {
  return a.voiceId === b.voiceId && Math.abs(a.pitch - b.pitch) < PITCH_GAP;
}

/** Cao độ gần `want` nhất mà không trùng giọng nào đã có (cùng voiceId) */
function freePitch(voiceId: string, want: number, taken: VoiceProfile[]): number | undefined {
  const cands: number[] = [];
  for (let p = PITCH_MIN; p <= PITCH_MAX; p += 2) cands.push(p);
  cands.sort((a, b) => Math.abs(a - want) - Math.abs(b - want));
  return cands.find((p) => !taken.some((t) => tooClose({ voiceId, rate: 1, pitch: p }, t)));
}

export interface CastOptions {
  provider?: TtsProviderId;
  /** Giọng OpenAI người dẫn đang dùng (Cài đặt) */
  openaiNarratorVoice?: string;
}

/**
 * Phân giọng cho cả phim. Trả về giọng của người dẫn (`narrator` + id nhân vật dẫn) và của
 * từng nhân vật có lời thoại. Giọng người dùng đã chọn khác hẳn nhau thì giữ nguyên.
 */
export function castProjectVoices(project: MovieProject, opts: CastOptions = {}): Record<string, VoiceProfile> {
  const narratorId = findNarratorId(project);
  const narrator = narratorProfile(project, narratorId);
  const out: Record<string, VoiceProfile> = { narrator };
  if (narratorId !== 'narrator') out[narratorId] = narrator;
  const speakers = speakingCharacters(project, narratorId);

  if (opts.provider === 'openai') {
    const nVoice = isOpenAiVoice(opts.openaiNarratorVoice) ? opts.openaiNarratorVoice! : 'alloy';
    const used = new Set([nVoice]);
    out.narrator = out[narratorId] = { ...narrator, voiceId: nVoice };
    for (const def of speakers) {
      const own = isOpenAiVoice(def.voiceId) && !used.has(def.voiceId) ? def.voiceId : undefined;
      const list = def.gender === 'female' ? OPENAI_VOICES.female : OPENAI_VOICES.male;
      const pick = own ?? list.find((v) => !used.has(v)) ?? [...ALL_OPENAI].find((v) => !used.has(v)) ?? list[0];
      used.add(pick);
      out[def.id] = { voiceId: pick, rate: baseProfile(def).rate, pitch: 0 };
    }
    return out;
  }

  const allowMulti = project.voiceCast?.multilingual === true && (opts.provider ?? 'edge') === 'edge';
  const taken: VoiceProfile[] = [narrator];
  for (const def of speakers) {
    const base = baseProfile(def);
    let prof: VoiceProfile | undefined;
    const p = freePitch(base.voiceId, base.pitch, taken);
    if (p !== undefined) prof = { ...base, pitch: p };
    if (!prof && allowMulti) {
      const lane = def.gender === 'female' ? MULTI_FEMALE : MULTI_MALE;
      for (const v of lane) {
        const mp = freePitch(v, 0, taken);
        if (mp !== undefined) {
          prof = { voiceId: v, rate: base.rate, pitch: mp };
          break;
        }
      }
    }
    if (!prof) {
      // Hết chỗ: chọn cao độ xa các giọng cùng loại nhất
      let best = base.pitch;
      let bestGap = -1;
      for (let q = PITCH_MIN; q <= PITCH_MAX; q += 2) {
        const gap = Math.min(...taken.filter((t) => t.voiceId === base.voiceId).map((t) => Math.abs(t.pitch - q)), 99);
        if (gap > bestGap) [best, bestGap] = [q, gap];
      }
      prof = { ...base, pitch: best };
    }
    // Lệch nhịp nhẹ theo thứ tự để hai giọng cùng gốc càng khác nhau
    if (prof.voiceId === narrator.voiceId && Math.abs(prof.rate - narrator.rate) < 0.04) {
      prof = { ...prof, rate: clampRate(prof.rate * (prof.pitch < narrator.pitch ? 0.94 : 1.05)) };
    }
    taken.push(prof);
    out[def.id] = prof;
  }
  return out;
}

/** Giọng cho một câu thoại (trước khi cộng giọng diễn cảm theo cảnh) */
export function resolveDialogueVoice(
  project: MovieProject,
  dlg: DialogueClip,
  cast: Record<string, VoiceProfile> = castProjectVoices(project)
): VoiceProfile {
  const base = cast[dlg.characterId] ?? cast.narrator;
  const def = project.characters.find((c) => c.id === dlg.characterId);
  const fallback: VoiceProfile = base ?? {
    voiceId: def?.voiceId || project.narratorVoice,
    rate: def?.voiceRate ?? 1,
    pitch: def?.voicePitch ?? 0,
  };
  return { ...fallback, ...dialogueVoiceOverride(dlg) };
}
