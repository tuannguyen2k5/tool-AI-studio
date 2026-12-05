/**
 * Cắt Shorts từ video dài: chấm điểm từng đoạn cảnh liền nhau theo nhịp kịch bản (câu hỏi, tiết lộ,
 * con số, bước ngoặt…), chọn 1–3 đoạn 25–60 giây không trùng nhau có câu mở mạnh, rồi dựng mỗi đoạn
 * thành 1 phim dọc 9:16: tiêu đề móc ở đầu, phụ đề nảy chữ, màn kết "Xem bản đầy đủ trên kênh".
 * Cắt theo ranh giới cảnh nên giọng đọc, nhạc và hình luôn liền mạch.
 */
import type { MovieProject, Scene, TextClip } from '../types.js';
import { analyzeScene, type BeatType } from '../director/scriptAnalyzer.js';
import { BRAND_OUTRO_ID } from '../brand/brandKit.js';
import { buildAspectVariant } from '../utils/formatVariants.js';

export const SHORT_CTA_ID = 'short_cta';
export const SHORT_HOOK_ID = 'short_hook';
/** Shorts tối đa 3 phút; chừa chỗ cho màn kết */
const SHORTS_HARD_MAX = 170;

export interface ShortClip {
  id: string;
  sceneIds: string[];
  startSec: number;
  endSec: number;
  duration: number;
  score: number;
  /** Câu mở đầu đoạn — câu "móc" người xem */
  hookLine: string;
  /** Tiêu đề ngắn in lên đầu Shorts */
  headline: string;
  reasons: string[];
}

export interface ShortsOptions {
  maxClips?: number;
  minSec?: number;
  maxSec?: number;
}

const BEAT_WEIGHT: Record<BeatType, number> = {
  hook: 3,
  question: 3,
  reveal: 4,
  number: 2.5,
  contrast: 2.5,
  warning: 2,
  positive: 1,
  negative: 1,
  list: 1,
  cta: -2,
  explain: 0.3,
};
const STRONG_OPENERS: BeatType[] = ['hook', 'question', 'reveal', 'number', 'warning'];
const REASON_LABEL: Partial<Record<BeatType, string>> = {
  hook: 'mở đầu gây tò mò',
  question: 'câu hỏi',
  reveal: 'tiết lộ bất ngờ',
  number: 'con số đắt giá',
  contrast: 'bước ngoặt',
  warning: 'cảnh báo',
};

interface SceneInfo {
  scene: Scene;
  start: number;
  score: number;
  firstType?: BeatType;
  firstText: string;
  keyPhrase: string;
  types: BeatType[];
}

function sceneInfos(project: MovieProject): SceneInfo[] {
  const out: SceneInfo[] = [];
  let t = 0;
  project.scenes.forEach((scene, idx) => {
    const start = t;
    t += scene.duration;
    if (scene.id === BRAND_OUTRO_ID || scene.id === SHORT_CTA_ID) return;
    const beats = analyzeScene(scene, idx).beats;
    out.push({
      scene,
      start,
      score: beats.reduce((a, b) => a + BEAT_WEIGHT[b.type], 0),
      firstType: beats[0]?.type,
      firstText: beats[0]?.text ?? '',
      keyPhrase: beats.find((b) => STRONG_OPENERS.includes(b.type))?.keyPhrase ?? beats[0]?.keyPhrase ?? '',
      types: beats.map((b) => b.type),
    });
  });
  return out;
}

/** Tiêu đề móc ≤ 7 chữ: ưu tiên câu hỏi ngắn, rồi cụm nhấn đủ nghĩa, cuối cùng là đầu câu mở. */
export function makeHeadline(hookLine: string, keyPhrase: string): string {
  const clean = (t: string) => t.replace(/[,;:…\.]+$/u, '').replace(/…/g, '').trim();
  const words = hookLine.split(/\s+/).filter(Boolean);
  if (/\?\s*$/.test(hookLine) && words.length <= 9) return hookLine.toUpperCase();
  const kp = clean(keyPhrase);
  if (kp.split(/\s+/).length >= 3 && !/…/.test(keyPhrase)) return kp.toUpperCase();
  const firstClause = clean(hookLine.split(/[,.;:!?]/)[0] ?? '');
  const base = firstClause.split(/\s+/).length >= 3 ? firstClause : clean(hookLine);
  return base.split(/\s+/).slice(0, 7).join(' ').toUpperCase();
}

function stripSpeaker(text: string): string {
  return text.replace(/^[^:]{1,30}:\s*/, '').trim();
}

/** Gợi ý các đoạn nên cắt thành Shorts, xếp theo điểm giảm dần, không chồng lấn. */
export function suggestShortClips(project: MovieProject, opts: ShortsOptions = {}): ShortClip[] {
  const maxClips = opts.maxClips ?? 3;
  const minSec = opts.minSec ?? 25;
  const maxSec = Math.min(opts.maxSec ?? 60, SHORTS_HARD_MAX);
  const infos = sceneInfos(project);
  if (infos.length === 0) return [];

  const candidates: ShortClip[] = [];
  for (let i = 0; i < infos.length; i++) {
    let dur = 0;
    let raw = 0;
    const types: BeatType[] = [];
    for (let j = i; j < infos.length; j++) {
      dur += infos[j].scene.duration;
      raw += infos[j].score;
      types.push(...infos[j].types);
      // Một cảnh đơn dài hơn maxSec vẫn được (tới giới hạn Shorts) nhưng bị trừ điểm
      if (dur > maxSec && !(j === i && dur <= SHORTS_HARD_MAX)) break;
      if (dur < minSec && j < infos.length - 1) continue;
      const first = infos[i];
      const strongOpen = first.firstType && STRONG_OPENERS.includes(first.firstType);
      const density = raw / Math.max(1, dur / 30);
      const endsOnCta = infos[j].types.at(-1) === 'cta';
      let score = density + (strongOpen ? 4 : 0) + (i === 0 ? 1.5 : 0) - (dur > maxSec ? 3 : 0) - (endsOnCta ? 1 : 0);
      if (dur < minSec) score -= 2;
      const reasons = [...new Set(types.map((t) => REASON_LABEL[t]).filter(Boolean) as string[])];
      if (strongOpen) reasons.unshift('câu mở mạnh');
      candidates.push({
        id: `clip_${infos[i].scene.id}_${infos[j].scene.id}`,
        sceneIds: infos.slice(i, j + 1).map((x) => x.scene.id),
        startSec: Number(first.start.toFixed(2)),
        endSec: Number((first.start + dur).toFixed(2)),
        duration: Number(dur.toFixed(2)),
        score: Number(score.toFixed(2)),
        hookLine: stripSpeaker(first.firstText),
        headline: makeHeadline(stripSpeaker(first.firstText), first.keyPhrase),
        reasons: reasons.slice(0, 4),
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const picked: ShortClip[] = [];
  for (const c of candidates) {
    if (picked.length >= maxClips) break;
    if (picked.some((p) => p.sceneIds.some((id) => c.sceneIds.includes(id)))) continue;
    picked.push(c);
  }
  return picked.sort((a, b) => a.startSec - b.startSec);
}

function ctaScene(base: Scene, fullTitle: string, text: string): Scene {
  const dur = 2.8;
  const actor = base.actors[0];
  const texts: TextClip[] = [
    {
      id: `${SHORT_CTA_ID}_main`,
      text,
      startTime: 0.15,
      duration: dur - 0.2,
      x: 0.5,
      y: 0.14,
      fontSize: 46,
      color: '#0f172a',
      bgColor: '#facc15',
      style: 'banner',
      effect: 'pop',
      sfx: 'whoosh',
    },
    {
      id: `${SHORT_CTA_ID}_title`,
      text: fullTitle.length > 60 ? `${fullTitle.slice(0, 57)}…` : fullTitle,
      startTime: 0.5,
      duration: dur - 0.6,
      x: 0.5,
      y: 0.33,
      fontSize: 36,
      color: '#ffffff',
      bgColor: '#0f172a',
      style: 'callout',
      effect: 'slide-up',
      sfx: 'ding',
    },
  ];
  return {
    id: SHORT_CTA_ID,
    chapterId: base.chapterId,
    title: 'Mời xem bản đầy đủ',
    duration: dur,
    backgroundId: base.backgroundId,
    timeOfDay: base.timeOfDay,
    atmosphere: 'sparkles',
    camera: { startZoom: 1.0, endZoom: 1.06, panX: 0, panY: 0 },
    transition: 'fade',
    transitionDuration: 0.4,
    actors: actor ? [{ ...actor, id: `${SHORT_CTA_ID}_actor`, x: 0.5, y: 0.88, emotion: 'happy', animation: 'point' }] : [],
    texts,
    dialogues: [],
    actions: [],
    props: [],
  };
}

/** Dựng 1 đoạn thành phim Shorts 9:16 hoàn chỉnh (có thể xuất ngay hoặc lưu thành dự án riêng). */
export function buildShortProject(
  project: MovieProject,
  clip: ShortClip,
  index = 1,
  opts: { ctaText?: string } = {}
): MovieProject {
  let p: MovieProject = JSON.parse(JSON.stringify(project));
  p.scenes = p.scenes.filter((s) => clip.sceneIds.includes(s.id));
  p.id = `${project.id}-short${index}`;
  p.title = `${clip.headline || project.title} #Shorts`;
  p.chapters = p.chapters.filter((c) => p.scenes.some((s) => s.chapterId === c.id));
  // Shorts không cần màn kết thương hiệu dài: giữ logo chìm, thay màn kết bằng lời mời xem bản đầy đủ
  if (p.brand) p.brand = { ...p.brand, outro: false };
  p.scenes[0].transition = 'cut';
  if (p.aspectRatio !== '9:16') {
    p = buildAspectVariant(p, '9:16');
  } else {
    p.showSubtitles = true;
    if (!p.captionStyle || p.captionStyle === 'classic') p.captionStyle = 'bounce';
  }
  const first = p.scenes[0];
  first.texts = first.texts.filter((t) => t.startTime > 3.2 || t.y > 0.3);
  first.texts.unshift({
    id: SHORT_HOOK_ID,
    text: clip.headline,
    startTime: 0,
    duration: Math.min(3.2, first.duration),
    x: 0.5,
    y: 0.13,
    fontSize: 60,
    color: '#ffffff',
    bgColor: '#dc2626',
    style: 'title',
    effect: 'pop',
    sfx: 'whoosh',
  });
  p.scenes.push(ctaScene(p.scenes[p.scenes.length - 1], project.title, opts.ctaText || 'Xem bản đầy đủ trên kênh!'));
  p.updatedAt = new Date().toISOString();
  return p;
}

/** Đoạn tự chọn: từ cảnh thứ `from` tới cảnh thứ `to` (chỉ số trong project.scenes, tính cả hai đầu). */
export function makeClipFromScenes(project: MovieProject, from: number, to: number): ShortClip | null {
  const infos = sceneInfos(project);
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const range = infos.filter((x) => {
    const idx = project.scenes.indexOf(x.scene);
    return idx >= lo && idx <= hi;
  });
  if (range.length === 0) return null;
  const dur = range.reduce((a, x) => a + x.scene.duration, 0);
  const first = range[0];
  return {
    id: `clip_${first.scene.id}_${range[range.length - 1].scene.id}`,
    sceneIds: range.map((x) => x.scene.id),
    startSec: Number(first.start.toFixed(2)),
    endSec: Number((first.start + dur).toFixed(2)),
    duration: Number(dur.toFixed(2)),
    score: 0,
    hookLine: stripSpeaker(first.firstText),
    headline: makeHeadline(stripSpeaker(first.firstText), first.keyPhrase),
    reasons: ['tự chọn'],
  };
}
