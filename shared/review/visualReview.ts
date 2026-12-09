/**
 * AI soát hình (GĐ4): chọn các khung hình chính (mỗi góc máy một khung), gửi kèm ngữ cảnh
 * (câu đang đọc, địa điểm, nhân vật/chữ/đạo cụ đang hiện) cho AI nhìn ảnh, đọc lại nhận xét
 * và các bản sửa cụ thể, rồi áp những bản sửa máy làm được (dời chữ, bỏ đạo cụ, nới góc máy…).
 *
 * Mã thuần, không đụng DOM: dùng được ở server (chụp khung bằng @napi-rs/canvas) và client (xem/áp sửa).
 */
import type {
  AtmosphereEffect,
  EmotionId,
  MovieProject,
  QaIssue,
  Scene,
  VisualFixAction,
  VisualIssueType,
  VisualReviewFrame,
  VisualReviewIssue,
  VisualReviewReport,
} from '../types.js';
import { BACKGROUND_CATALOG, ATMOSPHERE_CATALOG } from '../engine/backgrounds.js';
import { getCharacterPreset } from '../engine/characters.js';
import { getSceneBounds } from '../engine/renderFrame.js';
import { extractJsonBlock } from '../utils/promptBuilder.js';
import { setLocationBackground } from '../director/locationBible.js';
import { normalizeLocation } from '../utils/location.js';
import { applyMotionFixes, MOTION_LIMITS, sceneMotionSignature } from './motionCheck.js';

/** frame: soát khung tĩnh (project.visualReview); motion: soát dải chuyển động (project.motionReview) */
export type ReviewKind = 'frame' | 'motion';

const BRAND_OUTRO_ID = 'brand_outro';
export const MAX_REVIEW_FRAMES = 24;
export const FRAMES_PER_CALL = 8;

const ISSUE_TYPES: VisualIssueType[] = [
  'background_mismatch',
  'character_mismatch',
  'text_overlap',
  'prop_mismatch',
  'prop_overlap',
  'cropped',
  'empty_frame',
  'cluttered',
  'low_contrast',
  'other',
];
const EMOTIONS: EmotionId[] = ['neutral', 'happy', 'surprised', 'angry', 'sad', 'thinking', 'worried', 'smug', 'determined'];

export const ISSUE_LABELS: Record<VisualIssueType, string> = {
  background_mismatch: 'Bối cảnh không khớp lời kể',
  character_mismatch: 'Nhân vật sai/không hợp',
  text_overlap: 'Chữ che mặt/che nhau',
  prop_mismatch: 'Đạo cụ không hợp',
  prop_overlap: 'Đạo cụ che nhân vật',
  cropped: 'Bị cắt mất khung',
  empty_frame: 'Khung trống trải',
  cluttered: 'Khung rối mắt',
  low_contrast: 'Khó nhìn / chìm màu',
  motion_glitch: 'Chuyển động giật/lỗi',
  other: 'Khác',
};

export interface ReviewFramePick {
  ref: string;
  sceneId: string;
  sceneIndex: number;
  localT: number;
  globalT: number;
  label: string;
}

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** Dấu vân tay phần HÌNH của cảnh (không tính lời thoại/giọng) */
export function sceneVisualSignature(project: MovieProject, sc: Scene): string {
  return hash(
    JSON.stringify([
      sc.backgroundId,
      project.customBackgrounds?.[sc.backgroundId] ?? null,
      sc.backgroundVariant ?? null,
      sc.timeOfDay,
      sc.atmosphere ?? 'none',
      sc.actors,
      sc.texts.map((t) => [t.id, t.text, t.x, t.y, t.startTime, t.duration]),
      sc.props.map((p) => [p.id, p.propId, p.x, p.y, p.scale, p.startTime, p.duration, p.frame ?? null]),
      sc.shots ?? sc.camera,
      sc.crowd ?? null,
      sc.lights ?? null,
    ])
  );
}

/** Chọn khung hình để soát: mỗi góc máy 1 khung (giữa góc máy), tối đa 3/cảnh và MAX_REVIEW_FRAMES cả phim */
export function pickReviewFrames(project: MovieProject, maxFrames = MAX_REVIEW_FRAMES): ReviewFramePick[] {
  const bounds = getSceneBounds(project);
  const perScene: { sc: Scene; idx: number; times: number[] }[] = [];
  project.scenes.forEach((sc, idx) => {
    if (sc.id === BRAND_OUTRO_ID) return;
    const lead = Math.min(sc.duration * 0.4, (sc.transitionDuration ?? 0.6) + 0.4);
    let times: number[];
    if (sc.shots && sc.shots.length > 0) {
      times = sc.shots.map((s) => s.startTime + s.duration / 2).filter((t) => t >= lead && t <= sc.duration - 0.2);
    } else {
      times = [];
    }
    if (times.length === 0) times = [Math.max(lead, sc.duration * 0.35), sc.duration * 0.75].filter((t) => t < sc.duration);
    perScene.push({ sc, idx, times });
  });
  let cap = 3;
  const count = () => perScene.reduce((a, p) => a + Math.min(cap, p.times.length), 0);
  while (cap > 1 && count() > maxFrames) cap--;
  const picks: ReviewFramePick[] = [];
  for (const { sc, idx, times } of perScene) {
    const n = Math.min(cap, times.length);
    const chosen = n === times.length ? times : Array.from({ length: n }, (_, k) => times[Math.round((k * (times.length - 1)) / Math.max(1, n - 1))]);
    for (const t of chosen) {
      if (picks.length >= maxFrames) break;
      const localT = Number(t.toFixed(2));
      picks.push({
        ref: `F${picks.length + 1}`,
        sceneId: sc.id,
        sceneIndex: idx,
        localT,
        globalT: Number((bounds[idx].startSec + localT).toFixed(2)),
        label: `Cảnh ${idx + 1} · ${sc.title} · giây ${localT.toFixed(1)}`,
      });
    }
  }
  return picks;
}

/** Câu đang được đọc ở thời điểm localT (ước lượng theo vị trí chữ trong câu thoại) */
export function sentenceAt(sc: Scene, localT: number): string {
  const d = [...sc.dialogues]
    .filter((x) => x.text.trim())
    .sort((a, b) => a.startTime - b.startTime)
    .find((x) => localT >= x.startTime && localT <= x.startTime + (x.audioDuration || x.duration));
  if (!d) return '(không có lời đọc)';
  const rel = localT - d.startTime;
  let ratio = rel / Math.max(0.5, d.audioDuration || d.duration);
  const wt = d.wordTimings;
  if (wt && wt.length > 0) {
    const idx = wt.findIndex((w) => w.endSec >= rel);
    ratio = (idx < 0 ? wt.length : idx) / wt.length;
  }
  const sentences = d.text.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const total = d.text.length;
  let acc = 0;
  for (const s of sentences) {
    acc += s.length + 1;
    if (acc / total >= ratio) return s;
  }
  return sentences[sentences.length - 1] ?? d.text;
}

const bgName = (project: MovieProject, id: string) =>
  project.customBackgrounds?.[id]?.name ?? BACKGROUND_CATALOG.find((b) => b.id === id)?.name ?? id;

/** Mô tả những gì ĐANG có trên khung (để AI nói lỗi theo đúng id) */
export function describeFrame(project: MovieProject, pick: ReviewFramePick): string {
  const sc = project.scenes[pick.sceneIndex];
  const t = pick.localT;
  const actors = sc.actors.map((a) => {
    const c = project.characters.find((x) => x.id === a.characterId) ?? getCharacterPreset(a.characterId);
    return `${a.id}="${c?.name ?? a.characterId}" (x=${a.x.toFixed(2)}, ${a.emotion})`;
  });
  const texts = sc.texts
    .filter((x) => t >= x.startTime && t <= x.startTime + x.duration)
    .map((x) => `${x.id}="${x.text.slice(0, 40)}" (y=${x.y.toFixed(2)})`);
  const props = sc.props
    .filter((x) => t >= x.startTime && t <= x.startTime + x.duration)
    .map((x) => `${x.id}=${x.label || x.propId} (x=${x.x.toFixed(2)}, y=${x.y.toFixed(2)})`);
  return [
    `${pick.ref} — ${pick.label}`,
    `  Địa điểm: ${sc.location || '(không ghi)'} | Bối cảnh: ${bgName(project, sc.backgroundId)} | ${sc.timeOfDay}${sc.atmosphere && sc.atmosphere !== 'none' ? `, ${sc.atmosphere}` : ''}`,
    `  Câu đang đọc: "${sentenceAt(sc, t)}"`,
    `  Nhân vật: ${actors.join('; ') || '(không)'}`,
    `  Chữ trên hình: ${texts.join('; ') || '(không)'}`,
    `  Đạo cụ: ${props.join('; ') || '(không)'}`,
    ...(sc.crowd?.length
      ? [
          `  Quần chúng (cố ý, không phải lỗi): ${sc.crowd
            .map((g) => `${g.count} ${(project.characters.find((c) => c.id === g.characterId) ?? getCharacterPreset(g.characterId)).name} đang ${g.animation ?? 'idle'}`)
            .join('; ')}`,
        ]
      : []),
    ...(sc.lights?.length ? [`  Ánh sáng: ${sc.lights.map((l) => l.kind).join(', ')} — phần ngoài quầng sáng tối là chủ ý`] : []),
  ].join('\n');
}

export function buildVisualReviewPrompt(project: MovieProject, picks: ReviewFramePick[], mode: 'separate' | 'sheet' = 'separate'): string {
  const bgIds = BACKGROUND_CATALOG.filter((b) => b.niche === project.niche || b.niche === 'story')
    .map((b) => b.id)
    .slice(0, 30);
  return `Bạn là Giám sát Hình ảnh của phim hoạt hình 2D "${project.title}" (ngách ${project.niche}, khổ ${project.aspectRatio}). Hình vẽ cố ý đơn giản, phẳng, kiểu hoạt hình — KHÔNG chê độ chi tiết hay phong cách. Chỉ bắt LỖI làm người xem khó hiểu hoặc khó chịu.
${mode === 'separate' ? `Bạn nhận ${picks.length} ảnh theo đúng thứ tự ${picks[0]?.ref}…${picks[picks.length - 1]?.ref}.` : 'Bạn nhận ảnh ghép, mỗi ô có nhãn F1, F2… ở góc trên trái.'} Mỗi khung kèm mô tả dưới đây (id nhân vật/chữ/đạo cụ dùng để chỉ định cách sửa).

${picks.map((p) => describeFrame(project, p)).join('\n\n')}

KIỂM TRA TỪNG KHUNG:
1. Bối cảnh có khớp ĐỊA ĐIỂM và câu đang đọc không (trong nhà/ngoài trời, thời đại, ngày/đêm, cháy/khói…)?
2. Nhân vật có hợp câu đang đọc (đúng người, cảm xúc hợp: tin vui mà mặt buồn là lỗi)?
3. Chữ trên hình có che mặt nhân vật, che nhau, tràn mép, chìm màu không? (Phụ đề ở đáy là bình thường.)
4. Đạo cụ có hợp lời kể không, có che mặt/người không?
5. Nhân vật/vật bị cắt mép vì góc máy quá sát? Khung trống trải hoặc rối mắt?

CÁCH SỬA (chọn 1 cho mỗi lỗi, chỉ dùng id có trong mô tả):
- {"action":"move_text","textId":"…","y":0.15}  (y 0.08..0.92)        - {"action":"remove_text","textId":"…"}
- {"action":"edit_text","textId":"…","text":"chữ đã sửa"}  (chữ sai chính tả, lỗi ký tự, quá dài)
- {"action":"move_prop","propId":"…","x":0.8,"y":0.5}                   - {"action":"remove_prop","propId":"…"}
- {"action":"move_actor","actorId":"…","x":0.3}                          - {"action":"set_emotion","actorId":"…","emotion":"${EMOTIONS.join('|')}"}
- {"action":"widen_shot"}  (góc máy quá sát, cắt mất người/chữ)
- {"action":"change_background","backgroundId":"${bgIds.join('|')}"}
- {"action":"redraw_background"}  (không bối cảnh nào hợp — cần AI vẽ riêng)
- {"action":"set_time_of_day","timeOfDay":"day|sunset|night"}          - {"action":"set_atmosphere","atmosphere":"${ATMOSPHERE_CATALOG.map((a) => a.id).join('|')}"}

TRẢ VỀ DUY NHẤT 1 OBJECT JSON (không giải thích), nhận xét tiếng Việt ngắn gọn:
{"summary":"1–2 câu nhận xét chung","frames":[{"ref":"F1","score":8,"comment":"…","issues":[{"type":"${ISSUE_TYPES.join('|')}","severity":"high|medium|low","detail":"lỗi cụ thể thấy trên hình","fix":{"action":"…"}}]}]}
- score 1–10 (10 = rõ ràng, khớp lời kể, không lỗi). Khung không lỗi thì "issues": [].
- Chỉ báo lỗi THẤY ĐƯỢC trên ảnh, không đoán. "high" = sai nội dung/che mặt; "medium" = khó nhìn; "low" = góp ý nhỏ.`;
}

const clamp = (v: unknown, lo: number, hi: number, fb: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
};

function sanitizeFix(raw: any, sc: Scene): VisualFixAction | undefined {
  const a = raw?.action;
  const hasText = (id: unknown) => sc.texts.some((t) => t.id === id);
  const hasProp = (id: unknown) => sc.props.some((p) => p.id === id);
  const hasActor = (id: unknown) => sc.actors.some((p) => p.id === id);
  switch (a) {
    case 'move_text':
      return hasText(raw.textId) ? { action: a, textId: raw.textId, y: clamp(raw.y, 0.08, 0.92, 0.15) } : undefined;
    case 'remove_text':
      return hasText(raw.textId) ? { action: a, textId: raw.textId } : undefined;
    case 'edit_text':
      return hasText(raw.textId) && typeof raw.text === 'string' && raw.text.trim()
        ? { action: a, textId: raw.textId, text: raw.text.trim().slice(0, 80) }
        : undefined;
    case 'move_prop':
      return hasProp(raw.propId)
        ? { action: a, propId: raw.propId, x: clamp(raw.x, 0.08, 0.92, 0.8), ...(raw.y !== undefined ? { y: clamp(raw.y, 0.1, 0.9, 0.5) } : {}) }
        : undefined;
    case 'remove_prop':
      return hasProp(raw.propId) ? { action: a, propId: raw.propId } : undefined;
    case 'move_actor':
      return hasActor(raw.actorId) ? { action: a, actorId: raw.actorId, x: clamp(raw.x, 0.1, 0.9, 0.5) } : undefined;
    case 'set_emotion':
      return hasActor(raw.actorId) && EMOTIONS.includes(raw.emotion) ? { action: a, actorId: raw.actorId, emotion: raw.emotion } : undefined;
    case 'widen_shot':
    case 'redraw_background':
      return { action: a };
    case 'change_background':
      return BACKGROUND_CATALOG.some((b) => b.id === raw.backgroundId) && raw.backgroundId !== 'none'
        ? { action: a, backgroundId: raw.backgroundId }
        : undefined;
    case 'set_time_of_day':
      return ['day', 'sunset', 'night'].includes(raw.timeOfDay) ? { action: a, timeOfDay: raw.timeOfDay } : undefined;
    case 'set_atmosphere':
      return ATMOSPHERE_CATALOG.some((x) => x.id === raw.atmosphere) ? { action: a, atmosphere: raw.atmosphere as AtmosphereEffect } : undefined;
    default:
      return undefined;
  }
}

/** Đọc trả lời của AI (lenient). Chỉ giữ khung có trong picks; bản sửa dùng id không tồn tại bị bỏ. */
export function parseVisualReview(raw: string, project: MovieProject, picks: ReviewFramePick[]): VisualReviewReport {
  const parsed = JSON.parse(
    extractJsonBlock(raw)
      .replace(/,\s*([}\]])/g, '$1')
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ')
  );
  const list: any[] = Array.isArray(parsed?.frames) ? parsed.frames : [];
  const frames: VisualReviewFrame[] = [];
  for (const pick of picks) {
    const f = list.find((x) => String(x?.ref ?? '').toUpperCase() === pick.ref);
    if (!f) continue;
    const sc = project.scenes[pick.sceneIndex];
    const issues: VisualReviewIssue[] = (Array.isArray(f.issues) ? f.issues : []).slice(0, 6).map((it: any, i: number) => ({
      id: `${pick.ref}-${i + 1}`,
      type: ISSUE_TYPES.includes(it?.type) ? it.type : 'other',
      severity: ['high', 'medium', 'low'].includes(it?.severity) ? it.severity : 'medium',
      detail: String(it?.detail ?? '').slice(0, 240) || 'Lỗi hình',
      fix: sanitizeFix(it?.fix, sc),
    }));
    frames.push({
      ref: pick.ref,
      sceneId: pick.sceneId,
      localT: pick.localT,
      label: pick.label,
      signature: sceneVisualSignature(project, sc),
      score: Math.round(clamp(f.score, 1, 10, 7)),
      comment: String(f.comment ?? '').slice(0, 240),
      issues,
    });
  }
  if (frames.length === 0) throw new Error('AI không trả về nhận xét cho khung hình nào — hãy thử lại.');
  return {
    reviewedAt: new Date().toISOString(),
    overall: Number((frames.reduce((a, f) => a + f.score, 0) / frames.length).toFixed(1)),
    summary: String(parsed?.summary ?? '').slice(0, 400),
    frames,
  };
}

/** Gộp kết quả nhiều lượt gọi (mỗi lượt FRAMES_PER_CALL khung) */
export function mergeReviewReports(reports: VisualReviewReport[]): VisualReviewReport {
  const frames = reports.flatMap((r) => r.frames);
  return {
    reviewedAt: new Date().toISOString(),
    overall: frames.length ? Number((frames.reduce((a, f) => a + f.score, 0) / frames.length).toFixed(1)) : 0,
    summary: reports.map((r) => r.summary).filter(Boolean).join(' '),
    frames,
  };
}

/** Khung có còn đúng với cảnh hiện tại (chưa bị sửa hình sau lần soát)? */
export function isFrameCurrent(project: MovieProject, f: VisualReviewFrame): boolean {
  const sc = project.scenes.find((s) => s.id === f.sceneId);
  if (!sc) return false;
  return (f.kind === 'motion' ? sceneMotionSignature(sc) : sceneVisualSignature(project, sc)) === f.signature;
}

/**
 * Làm mượt mọi chuyển động chạm vào khoảng [t0, t1] của cảnh: góc máy bớt nửa độ zoom/lia,
 * nhân vật di chuyển chậm lại (×1.5, có bước chân), chữ/đạo cụ bật ra hiện đủ lâu để kịp nhìn.
 */
export function smoothMotionWindow(sc: Scene, t0: number, t1: number): void {
  const hits = (start: number, dur: number) => start < t1 && start + dur > t0;
  for (const shot of sc.shots ?? []) {
    if (!hits(shot.startTime, shot.duration)) continue;
    const mid = (shot.zoomFrom + shot.zoomTo) / 2;
    shot.zoomFrom = Number((mid + (shot.zoomFrom - mid) * 0.5).toFixed(3));
    shot.zoomTo = Number((mid + (shot.zoomTo - mid) * 0.5).toFixed(3));
    if (shot.ease === 'punch') shot.ease = 'smooth';
    if (shot.focusFromX !== undefined) shot.focusFromX = Number((shot.focusX + (shot.focusFromX - shot.focusX) * 0.5).toFixed(3));
    if (shot.focusFromY !== undefined) shot.focusFromY = Number((shot.focusY + (shot.focusFromY - shot.focusY) * 0.5).toFixed(3));
  }
  if (!sc.shots?.length && hits(0, sc.duration)) {
    const mid = (sc.camera.startZoom + sc.camera.endZoom) / 2;
    sc.camera = { ...sc.camera, startZoom: mid + (sc.camera.startZoom - mid) * 0.5, endZoom: mid + (sc.camera.endZoom - mid) * 0.5, panX: sc.camera.panX * 0.5, panY: sc.camera.panY * 0.5 };
  }
  for (const a of sc.actions) {
    if (a.fromX === undefined || !hits(a.startTime, a.duration)) continue;
    a.duration = Number(Math.min(Math.max(a.duration * 1.5, a.duration), Math.max(a.duration, sc.duration - a.startTime)).toFixed(2));
    if (a.animation !== 'walk' && a.animation !== 'run') a.animation = 'walk';
  }
  const minSec = 1.2;
  for (const item of [...sc.texts, ...sc.props]) {
    if (item.startTime < t0 || item.startTime > t1 || item.duration >= minSec) continue;
    const need = Math.min(minSec, Math.max(MOTION_LIMITS.MIN_TEXT_SEC, sc.duration - item.startTime));
    item.duration = Number(Math.max(item.duration, need).toFixed(2));
  }
}

export const AUTO_FIXABLE = (fix?: VisualFixAction) => Boolean(fix && fix.action !== 'redraw_background');

export interface ApplyVisualFixesResult {
  project: MovieProject;
  applied: number;
  /** Địa điểm cần AI vẽ lại bối cảnh (client gọi drawLocations) */
  redrawLocationKeys: string[];
}

/**
 * Áp các bản sửa (mặc định: mọi lỗi chưa xử lý có bản sửa tự động; hoặc chỉ issueIds).
 * Không sửa đầu vào. Lỗi của khung đã cũ (cảnh bị sửa sau lần soát) bị bỏ qua.
 */
export function applyVisualFixes(input: MovieProject, issueIds?: string[], kind: ReviewKind = 'frame'): ApplyVisualFixesResult {
  let project: MovieProject = JSON.parse(JSON.stringify(input));
  const report = kind === 'motion' ? project.motionReview : project.visualReview;
  const redraw = new Set<string>();
  let applied = 0;
  if (!report) return { project, applied, redrawLocationKeys: [] };

  // Kiểm tra "còn hiệu lực" theo ảnh chụp đầu vào, trước khi sửa (sửa xong thì chữ ký đổi)
  const current = new Set(report.frames.filter((f) => isFrameCurrent(input, f)).map((f) => f.ref));
  const widened = new Set<string>();
  const smoothed = new Set<string>();
  const motionScenes = new Set<string>();
  for (const f of report.frames) {
    if (!current.has(f.ref)) continue;
    const sc = project.scenes.find((s) => s.id === f.sceneId);
    if (!sc) continue;
    for (const it of f.issues) {
      if (it.applied || it.dismissed || !it.fix) continue;
      if (issueIds && !issueIds.includes(it.id)) continue;
      const fix = it.fix;
      let ok = true;
      switch (fix.action) {
        case 'move_text': {
          const t = sc.texts.find((x) => x.id === fix.textId);
          if (t) t.y = fix.y;
          else ok = false;
          break;
        }
        case 'remove_text':
          sc.texts = sc.texts.filter((x) => x.id !== fix.textId);
          break;
        case 'edit_text': {
          const t = sc.texts.find((x) => x.id === fix.textId);
          if (t) t.text = fix.text;
          else ok = false;
          break;
        }
        case 'move_prop': {
          const p = sc.props.find((x) => x.id === fix.propId);
          if (p) {
            p.x = fix.x;
            if (fix.y !== undefined) p.y = fix.y;
          } else ok = false;
          break;
        }
        case 'remove_prop':
          sc.props = sc.props.filter((x) => x.id !== fix.propId);
          break;
        case 'move_actor': {
          const a = sc.actors.find((x) => x.id === fix.actorId);
          if (a) a.x = fix.x;
          else ok = false;
          break;
        }
        case 'set_emotion': {
          // Cảm xúc của góc máy đang xem: sửa trên động tác đang chạy nếu có, không thì trên diễn viên
          const actor = sc.actors.find((x) => x.id === fix.actorId);
          const act = sc.actions.find(
            (x) =>
              (x.actorId === fix.actorId || (actor && x.actorId === actor.characterId)) &&
              f.localT >= x.startTime &&
              f.localT <= x.startTime + x.duration
          );
          if (act) act.emotion = fix.emotion;
          else {
            const a = sc.actors.find((x) => x.id === fix.actorId);
            if (a) a.emotion = fix.emotion;
            else ok = false;
          }
          break;
        }
        case 'widen_shot': {
          const key = `${sc.id}@${f.localT}`;
          if (widened.has(key)) break;
          widened.add(key);
          const shot = sc.shots?.find((s) => f.localT >= s.startTime && f.localT <= s.startTime + s.duration);
          if (shot) {
            shot.zoomFrom = Math.min(shot.zoomFrom, 1.08);
            shot.zoomTo = Math.min(shot.zoomTo, 1.1);
            shot.focusX = 0.5 + (shot.focusX - 0.5) * 0.4;
            shot.focusY = 0.5 + (shot.focusY - 0.5) * 0.4;
            if (shot.focusFromX !== undefined) shot.focusFromX = 0.5 + (shot.focusFromX - 0.5) * 0.4;
            if (shot.focusFromY !== undefined) shot.focusFromY = 0.5 + (shot.focusFromY - 0.5) * 0.4;
          } else {
            sc.camera = { ...sc.camera, startZoom: Math.min(sc.camera.startZoom, 1.05), endZoom: Math.min(sc.camera.endZoom, 1.08) };
          }
          break;
        }
        case 'smooth_motion': {
          const times = f.times?.length ? f.times : [f.localT];
          const key = `${sc.id}@${times.join(',')}`;
          if (smoothed.has(key)) break;
          smoothed.add(key);
          smoothMotionWindow(sc, Math.min(...times) - 0.3, Math.max(...times) + 0.3);
          motionScenes.add(sc.id);
          break;
        }
        case 'change_background':
          if (sc.location?.trim()) setLocationBackground(project, normalizeLocation(sc.location), fix.backgroundId, 'user');
          else sc.backgroundId = fix.backgroundId;
          break;
        case 'redraw_background':
          if (sc.location?.trim()) redraw.add(normalizeLocation(sc.location));
          ok = false; // AI vẽ ở bước sau
          break;
        case 'set_time_of_day':
          sc.timeOfDay = fix.timeOfDay;
          break;
        case 'set_atmosphere':
          sc.atmosphere = fix.atmosphere;
          break;
      }
      if (ok) {
        it.applied = true;
        applied++;
      }
    }
  }
  // Làm mượt xong: chạy thêm luật chuyển động cho các cảnh đó (giữ báo cáo đang sửa)
  if (motionScenes.size > 0) {
    const sceneOf = new Map(project.scenes.map((s) => [s.id, s]));
    const ruled = applyMotionFixes(project).project;
    project.scenes = ruled.scenes.map((s) => (motionScenes.has(s.id) ? s : sceneOf.get(s.id)!));
  }
  // Sửa xong: cập nhật chữ ký các khung để lỗi đã sửa không bị coi là "cũ"
  for (const f of report.frames) {
    if (!current.has(f.ref)) continue;
    const sc = project.scenes.find((s) => s.id === f.sceneId);
    if (sc) f.signature = f.kind === 'motion' ? sceneMotionSignature(sc) : sceneVisualSignature(project, sc);
  }
  return { project, applied, redrawLocationKeys: [...redraw] };
}

/** Cảnh báo QA từ lần soát hình gần nhất (chỉ khung còn hiệu lực, lỗi chưa xử lý mức high/medium) */
export function visualReviewQaIssues(project: MovieProject): QaIssue[] {
  const out: QaIssue[] = [];
  const frames = [...(project.visualReview?.frames ?? []), ...(project.motionReview?.frames ?? [])];
  for (const f of frames) {
    if (!isFrameCurrent(project, f)) continue;
    const sc = project.scenes.find((s) => s.id === f.sceneId);
    for (const it of f.issues) {
      if (it.applied || it.dismissed || it.severity === 'low') continue;
      out.push({
        id: `qa-visual-${it.id}`,
        severity: it.severity === 'high' ? 'warning' : 'info',
        sceneId: f.sceneId,
        sceneTitle: sc?.title,
        code: 'VISUAL_ISSUE',
        message: `${ISSUE_LABELS[it.type]} (${f.ref}, giây ${f.localT.toFixed(1)}): ${it.detail}`,
        suggestion: it.fix ? 'Mở “AI soát hình” để áp bản sửa đề xuất.' : 'Sửa tay trong Studio rồi soát lại.',
        autoFixable: false,
      });
    }
  }
  return out;
}

/** Mô tả bản sửa cho giao diện */
export function describeFix(fix: VisualFixAction | undefined, project: MovieProject): string {
  if (!fix) return '';
  switch (fix.action) {
    case 'move_text':
      return `Dời chữ lên vị trí ${Math.round(fix.y * 100)}% chiều cao`;
    case 'remove_text':
      return 'Bỏ dòng chữ này';
    case 'edit_text':
      return `Sửa chữ thành “${fix.text}”`;
    case 'move_prop':
      return 'Dời đạo cụ sang chỗ trống';
    case 'remove_prop':
      return 'Bỏ đạo cụ';
    case 'move_actor':
      return 'Dời nhân vật';
    case 'set_emotion':
      return `Đổi nét mặt: ${fix.emotion}`;
    case 'widen_shot':
      return 'Nới góc máy (bớt zoom)';
    case 'smooth_motion':
      return 'Làm mượt: bớt zoom/lia, đi chậm lại, chữ hiện lâu hơn';
    case 'change_background':
      return `Đổi bối cảnh: ${bgName(project, fix.backgroundId)}`;
    case 'redraw_background':
      return 'AI vẽ riêng bối cảnh cho địa điểm';
    case 'set_time_of_day':
      return `Đổi thời điểm: ${fix.timeOfDay === 'night' ? 'đêm' : fix.timeOfDay === 'sunset' ? 'hoàng hôn' : 'ngày'}`;
    case 'set_atmosphere':
      return `Đổi không khí: ${ATMOSPHERE_CATALOG.find((a) => a.id === fix.atmosphere)?.name ?? fix.atmosphere}`;
  }
}
