/**
 * GĐ6 — Thiết kế âm thanh theo cảm xúc.
 *  - Nhạc nền đổi theo tâm trạng từng trường đoạn (chiến trận → hào hùng, bi thương → piano, bí ẩn → mystery…),
 *    gộp các đoạn ngắn để nhạc không nhảy liên tục, chuyển đoạn bằng crossfade.
 *  - Tiếng nền theo cảnh (lửa, đám đông, chiến trận, sông nước, đêm, gió, mưa) suy từ ánh sáng, quần chúng, bối cảnh, lời kể.
 *  - Tiếng động theo hành động: bước chân khi đi vào, gươm khi xung trận, reo hò khi quần chúng ăn mừng,
 *    trống hành quân, tiếng nện khi nhân vật ngã xuống, giấy khi cầm thư…
 *  - Nhịp/cao độ giọng kể theo cảm xúc cảnh.
 * Thuần dữ liệu, dùng chung cho bản xem thử (audioPlayer) và bản xuất (exportService) nên nghe giống nhau.
 */
import type {
  AmbienceKind,
  BgmPreset,
  DialogueClip,
  MovieProject,
  MusicMood,
  Scene,
  SfxId,
  SoundDesignSettings,
} from '../types.js';
import { getSceneBounds } from '../engine/timeline.js';
import { analyzeScene } from '../director/scriptAnalyzer.js';
import type { AmbienceSpan, BgmSegment, SfxMixEvent } from './proceduralAudio.js';

export const MUSIC_MOOD_LABELS: Record<MusicMood, string> = {
  calm: 'Êm (nhạc chính của phim)',
  tense: 'Căng thẳng',
  epic: 'Hào hùng / chiến trận',
  sad: 'Bi thương',
  mystery: 'Bí ẩn',
  joyful: 'Vui tươi',
  silence: 'Lặng (không nhạc)',
};

export function resolveSoundDesign(project: MovieProject): Required<SoundDesignSettings> {
  const s = project.soundDesign ?? {};
  return {
    adaptiveMusic: s.adaptiveMusic !== false,
    actionSfx: s.actionSfx !== false,
    ambience: s.ambience !== false,
    expressiveVoice: s.expressiveVoice !== false,
  };
}

const fold = (s: string) => s.toLowerCase().normalize('NFC');
const sceneText = (sc: Scene) => fold(`${sc.title ?? ''} ${sc.location ?? ''} ${sc.dialogues.map((d) => d.text).join(' ')}`);
const count = (re: RegExp, t: string) => (t.match(re) ?? []).length;

const EPIC_RE =
  /(giao chiến|xung trận|tấn công|đại phá|đánh tan|tiến quân|hành quân|công thành|chiến dịch|trận đánh|trận chiến|khải hoàn|chiến thắng|đại thắng|thần tốc|sấm sét|quét sạch|xông lên|phá tan|reo hò)/g;
const SAD_RE = /(hy sinh|hi sinh|ngã xuống|qua đời|tang tóc|đau thương|mất mát|lầm than|tử trận|tự vẫn|chết|đau khổ|nước mắt|bi thương|ly biệt|khóc)/g;
const MYSTERY_RE = /(bí ẩn|bí mật|ít ai biết|sự thật|hóa ra|giải mã|kỳ lạ|bí hiểm|chưa có lời giải|ẩn chứa|thực ra)/g;
const TENSE_RE = /(nguy cơ|đe dọa|ngàn cân treo sợi tóc|hiểm nguy|vây|tra tấn|cực hình|uy hiếp|ào ạt|giày xéo|xâm lược|diệt vong|khốc liệt)/g;
const JOY_RE = /(vui mừng|hân hoan|rộn ràng|ngày tết|lễ hội|tưng bừng|mừng|phấn khởi)/g;
const AUDIENCE_RE = /(đăng ký|theo dõi kênh|bình luận|nhấn like|bấm theo dõi|xem tiếp)/;

/** Tâm trạng nhạc của trường đoạn (người dùng chọn thì giữ nguyên) */
export function detectSceneMusicMood(scene: Scene, index: number): MusicMood {
  if (scene.musicMood) return scene.musicMood;
  if (scene.id === 'brand_outro' || scene.id === 'short_cta') return 'calm';
  const t = sceneText(scene);
  const words = Math.max(1, t.split(/\s+/).length);
  const score: Record<'epic' | 'sad' | 'mystery' | 'tense' | 'joyful', number> = {
    epic: count(EPIC_RE, t) * 1.2,
    sad: count(SAD_RE, t) * 1.5,
    mystery: count(MYSTERY_RE, t),
    tense: count(TENSE_RE, t),
    joyful: count(JOY_RE, t),
  };
  const mood = analyzeScene(scene, index).mood;
  if (mood === 'tense') score.tense += 1;
  if (mood === 'sad') score.sad += 1;
  if (mood === 'upbeat') score.joyful += 0.8;
  if (mood === 'curious') score.mystery += 0.6;
  // Đoạn kết kêu gọi khán giả: êm lại
  if (AUDIENCE_RE.test(t) && score.epic + score.sad < 2) return 'calm';
  const best = (Object.entries(score) as [MusicMood, number][]).sort((a, b) => b[1] - a[1])[0];
  // Cần đủ "dày" so với độ dài lời kể mới đổi nhạc
  return best[1] >= Math.max(1, words / 120) ? best[0] : 'calm';
}

/** Chọn bản nhạc cho tâm trạng, giữ "chất" của nhạc chính */
export function moodToPreset(project: MovieProject, mood: MusicMood): BgmPreset {
  const base = project.bgm;
  if (base === 'none' || mood === 'silence') return 'none';
  const history = project.niche === 'history';
  const modern = base === 'lofi_study' || base === 'tech_pulse';
  switch (mood) {
    case 'epic':
      return history ? 'epic_history' : modern ? 'tech_pulse' : 'upbeat_pop';
    case 'tense':
      return 'mystery';
    case 'sad':
      return 'emotional_piano';
    case 'mystery':
      return 'mystery';
    case 'joyful':
      return history ? 'gentle_folk' : ['playful', 'upbeat_pop', 'gentle_folk'].includes(base) ? base : 'playful';
    default:
      return base;
  }
}

const MOOD_GAIN: Record<MusicMood, number> = { calm: 1, tense: 1, epic: 1.15, sad: 0.85, mystery: 0.95, joyful: 1, silence: 0 };
/** Đoạn nhạc ngắn hơn mức này được gộp vào đoạn bên cạnh (nhạc không nhảy liên tục) */
export const MIN_MUSIC_SEGMENT_SEC = 9;

const INDOOR_BG = /^(nha_dan|thu_vien|phong_|trieu_dinh|lop_hoc|van_phong|phong_thi_nghiem)/;

/** Tiếng nền của cảnh (người dùng chọn thì giữ nguyên, [] = tắt) */
export function detectSceneAmbience(scene: Scene): AmbienceKind[] {
  if (scene.ambience) return scene.ambience;
  if (scene.id === 'brand_outro' || scene.id === 'short_cta') return [];
  const t = sceneText(scene);
  const place = fold(`${scene.location ?? ''} ${scene.backgroundId}`);
  const out: AmbienceKind[] = [];
  const add = (k: AmbienceKind) => !out.includes(k) && out.length < 2 && out.push(k);
  const battle = /(giao chiến|xung trận|tấn công|trận đánh|trận chiến|công thành|chém giết|khói lửa|biển lửa|súng)/.test(t);
  if (battle) add('battle');
  if (scene.lights?.some((l) => l.kind === 'fire' || l.kind === 'torch') || scene.atmosphere === 'embers' || /(đống lửa|lửa trại|bếp lửa|cháy rực|biển lửa|bó đuốc)/.test(t))
    add('fire');
  if (!battle && ((scene.crowd?.length ?? 0) > 0 || /(đám đông|dân chúng|reo hò|chợ|phiên chợ|lễ hội)/.test(t))) add('crowd');
  if (scene.atmosphere === 'rain' || /(cơn mưa|mưa (rơi|lớn|phùn|tầm tã))/.test(t)) add('rain');
  if (/(sông|biển|bến|thuyền|thác|ven hồ|cửa biển|bach_dang|song_|bien_|ben_)/.test(place)) add('water');
  if (scene.timeOfDay === 'night' && !INDOOR_BG.test(scene.backgroundId)) add('night');
  if (scene.atmosphere === 'snow' || /(đèo|núi cao|đỉnh núi|sa mạc|thảo nguyên|deo_|nui_)/.test(place)) add('wind');
  return out;
}

/** Mức tiếng nền: luôn nhỏ hơn nhạc nền, nhỏ hẳn dưới giọng */
const AMBIENCE_GAIN: Record<AmbienceKind, number> = { fire: 0.2, crowd: 0.17, battle: 0.2, water: 0.21, night: 0.17, wind: 0.16, rain: 0.17 };

export interface PlannedSfx extends SfxMixEvent {
  /** Khóa duy nhất (để bản xem thử chỉ phát 1 lần) */
  key: string;
}

export interface SoundPlan {
  sceneMoods: MusicMood[];
  bgmSegments: BgmSegment[];
  ambience: AmbienceSpan[];
  sfx: PlannedSfx[];
}

const panOf = (x: number) => Math.max(-0.6, Math.min(0.6, (x - 0.5) * 1.2));

/** Tiếng động theo hành động trong 1 cảnh (giây tương đối trong cảnh) */
export type SceneSfx = Omit<PlannedSfx, 'startSec'> & { local: number };

export function sceneActionSfx(scene: Scene): SceneSfx[] {
  const out: SceneSfx[] = [];
  const t = sceneText(scene);
  const swordy = /(xông|chém|giao chiến|xung trận|tấn công|gươm|kiếm)/.test(t);
  const push = (local: number, sfx: SfxId, gain: number, pan: number, key: string) => {
    if (local < 0 || local > scene.duration) return;
    // Không dồn 2 tiếng động sát nhau
    if (out.some((e) => Math.abs(e.local - local) < 0.6)) return;
    out.push({ local, sfx, gain, pan, key: `act_${scene.id}_${key}` });
  };
  for (const a of scene.actions) {
    // Phần nối tiếp của cùng một động tác (vd cúi gục kéo dài) không phát lại tiếng
    const cont = scene.actions.some(
      (o) => o !== a && o.actorId === a.actorId && o.animation === a.animation && Math.abs(o.startTime + o.duration - a.startTime) < 0.05
    );
    if (cont) continue;
    const actor = scene.actors.find((x) => x.id === a.actorId || x.characterId === a.actorId);
    const pan = panOf(actor?.x ?? 0.5);
    if (a.animation === 'walk' && a.fromX !== undefined) push(a.startTime + 0.15, 'footsteps', 0.55, a.fromX < 0.5 ? -0.5 : 0.5, a.id);
    else if (a.animation === 'walk' && a.moveTo !== undefined) push(a.startTime + 0.1, 'footsteps', 0.45, panOf(a.moveTo), a.id);
    else if (a.animation === 'strike') push(a.startTime + 0.45, 'sword', 0.75, pan, a.id);
    else if (a.animation === 'give' && a.holding === 'scroll') push(a.startTime + 0.3, 'paper', 0.6, pan, a.id);
    else if (a.animation === 'kneel') push(a.startTime + 0.15, 'footsteps', 0.35, pan, a.id);
    else if (a.animation === 'run') push(a.startTime + 0.1, 'footsteps', 0.75, pan, a.id);
    else if (a.animation === 'raise' && (a.holding === 'sword' || a.holding === 'spear' || (swordy && !a.holding))) push(a.startTime + 0.25, 'sword', 0.6, pan, a.id);
    else if (a.animation === 'bow' && a.emotion === 'sad') push(a.startTime + 0.2, 'boom', 0.7, 0, a.id);
    else if (a.animation === 'shock') push(a.startTime + 0.05, 'gasp', 0.5, pan, a.id);
    else if (a.animation === 'hold' && a.holding === 'scroll') push(a.startTime + 0.2, 'paper', 0.7, pan, a.id);
    if (out.length >= 8) break;
  }
  for (const g of scene.crowd ?? []) {
    const start = g.startTime ?? 0;
    const end = Math.min(scene.duration, g.duration !== undefined ? start + g.duration : scene.duration);
    const pan = panOf((g.x0 + g.x1) / 2);
    if (g.animation === 'celebrate') push(start + 0.3, 'cheer', 0.7, pan, `${g.id}_cheer`);
    else if (g.animation === 'shock') push(start + 0.3, 'gasp', 0.6, pan, `${g.id}_gasp`);
    else if (g.animation === 'walk' || g.animation === 'pull') {
      // Trống hành quân / nhịp kéo: mỗi ~2 giây, tối đa 6 lần
      for (let k = 0, at = start + 0.4; at < end - 0.5 && k < 6; k++, at += 2) {
        out.push({ local: at, sfx: 'march', gain: 0.45, pan: 0, key: `act_${scene.id}_${g.id}_m${k}` });
      }
    }
  }
  return out.sort((a, b) => a.local - b.local);
}

/** Lập kế hoạch âm thanh cho cả phim */
export function buildSoundPlan(project: MovieProject): SoundPlan {
  const cfg = resolveSoundDesign(project);
  const bounds = getSceneBounds(project);
  const sceneMoods = project.scenes.map((s, i) => detectSceneMusicMood(s, i));

  // ---- Nhạc theo đoạn ----
  let bgmSegments: BgmSegment[] = [];
  const total = bounds.length ? bounds[bounds.length - 1].endSec : 0;
  if (project.bgm !== 'none' && total > 0) {
    if (!cfg.adaptiveMusic) {
      bgmSegments = [{ startSec: 0, endSec: total, preset: project.bgm, gain: 1 }];
    } else {
      type Seg = { start: number; end: number; mood: MusicMood };
      let segs: Seg[] = [];
      project.scenes.forEach((_, i) => {
        const b = bounds[i];
        if (!b) return;
        const last = segs[segs.length - 1];
        if (last && last.mood === sceneMoods[i]) last.end = b.endSec;
        else segs.push({ start: b.startSec, end: b.endSec, mood: sceneMoods[i] });
      });
      // Gộp đoạn quá ngắn vào đoạn trước (đoạn đầu thì vào đoạn sau); người dùng chọn "lặng" thì giữ
      for (let guard = 0; guard < 50; guard++) {
        const k = segs.findIndex((s) => s.end - s.start < MIN_MUSIC_SEGMENT_SEC && s.mood !== 'silence');
        if (k < 0 || segs.length <= 1) break;
        const into = k > 0 ? k - 1 : 1;
        segs[into] = { start: Math.min(segs[into].start, segs[k].start), end: Math.max(segs[into].end, segs[k].end), mood: segs[into].mood };
        segs.splice(k, 1);
        const merged: Seg[] = [];
        for (const s of segs) {
          const l = merged[merged.length - 1];
          if (l && l.mood === s.mood) l.end = s.end;
          else merged.push({ ...s });
        }
        segs = merged;
      }
      bgmSegments = segs.map((s) => ({ startSec: s.start, endSec: s.end, preset: moodToPreset(project, s.mood), gain: MOOD_GAIN[s.mood] }));
    }
  }

  // ---- Tiếng nền ----
  const ambience: AmbienceSpan[] = [];
  if (cfg.ambience) {
    project.scenes.forEach((s, i) => {
      const b = bounds[i];
      if (!b) return;
      for (const kind of detectSceneAmbience(s)) {
        const last = ambience.find((a) => a.kind === kind && Math.abs(a.endSec - b.startSec) < 0.05);
        if (last) last.endSec = b.endSec;
        else ambience.push({ startSec: b.startSec, endSec: b.endSec, kind, gain: AMBIENCE_GAIN[kind] });
      }
    });
  }

  // ---- Tiếng động theo hành động ----
  const sfx: PlannedSfx[] = [];
  if (cfg.actionSfx) {
    project.scenes.forEach((s, i) => {
      const b = bounds[i];
      if (!b) return;
      for (const e of sceneActionSfx(s)) sfx.push({ startSec: b.startSec + e.local, sfx: e.sfx, gain: e.gain, pan: e.pan, key: e.key });
    });
  }
  return { sceneMoods, bgmSegments, ambience, sfx };
}

/** Phần nhạc / tiếng nền đang phát tại 1 thời điểm (cho bản xem thử) */
export function soundAt(plan: SoundPlan, t: number): { segment?: BgmSegment; ambience: AmbienceSpan[] } {
  return {
    segment: plan.bgmSegments.find((s) => t >= s.startSec && t < s.endSec) ?? plan.bgmSegments[plan.bgmSegments.length - 1],
    ambience: plan.ambience.filter((a) => t >= a.startSec && t < a.endSec),
  };
}

const PROSODY: Record<MusicMood, { rate: number; pitch: number }> = {
  calm: { rate: 1, pitch: 0 },
  epic: { rate: 1.05, pitch: 1 },
  tense: { rate: 1.04, pitch: 0 },
  sad: { rate: 0.92, pitch: -2 },
  mystery: { rate: 0.95, pitch: -1 },
  joyful: { rate: 1.04, pitch: 2 },
  silence: { rate: 0.95, pitch: -1 },
};

/**
 * Giọng diễn cảm: hệ số nhịp & độ lệch cao độ (Hz) cho 1 lời thoại theo tâm trạng cảnh.
 * Câu nói trực tiếp có dấu "!" thì chậm, chắc lại một chút. Câu mở đầu phim nhanh hơn chút để móc người xem.
 */
export function expressiveProsody(
  project: MovieProject,
  sceneIndex: number,
  dlg: DialogueClip,
  narratorId?: string
): { rateMul: number; pitchAdd: number } {
  if (!resolveSoundDesign(project).expressiveVoice) return { rateMul: 1, pitchAdd: 0 };
  const scene = project.scenes[sceneIndex];
  if (!scene || scene.id === 'brand_outro') return { rateMul: 1, pitchAdd: 0 };
  const isNarrator = dlg.characterId === 'narrator' || dlg.characterId === narratorId;
  if (!isNarrator) return /!\s*["”»]?\s*$/.test(dlg.text.trim()) ? { rateMul: 0.94, pitchAdd: 0 } : { rateMul: 1, pitchAdd: 0 };
  const p = PROSODY[detectSceneMusicMood(scene, sceneIndex)];
  const hook = sceneIndex === 0 ? 0.03 : 0;
  return { rateMul: Number((p.rate + hook).toFixed(3)), pitchAdd: p.pitch };
}
