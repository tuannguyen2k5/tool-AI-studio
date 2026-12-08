/**
 * Soát chuyển động bằng luật (không tốn AI): những lỗi chỉ lộ ra khi phim chạy —
 * chữ/đạo cụ hiện quá nhanh, máy zoom/lia gắt, góc máy chớp nhoáng, nhân vật trượt
 * không bước chân, đi vào khung quá nhanh, làm động tác nói khi không có lời, chữ chồng nhau.
 * Mọi lỗi đều có bản sửa tự động (applyMotionFixes, không sửa đầu vào).
 */
import type { ActionClip, CameraShot, MovieProject, QaIssue, Scene } from '../types.js';

export type MotionIssueKind =
  | 'text_flash'
  | 'prop_flash'
  | 'harsh_zoom'
  | 'whip_pan'
  | 'short_shot'
  | 'slide_walk'
  | 'fast_walk'
  | 'silent_talk'
  | 'text_stack';

export interface MotionIssue {
  /** Ổn định giữa các lần chạy: `${kind}:${sceneId}:${target}` */
  id: string;
  kind: MotionIssueKind;
  sceneId: string;
  sceneIndex: number;
  /** Thời điểm trong cảnh (giây) để nhảy tới */
  at: number;
  severity: 'warning' | 'info';
  message: string;
  target: string;
}

function hashStr(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** Dấu vân tay phần CHUYỂN ĐỘNG của cảnh: đổi diễn xuất/góc máy/thời điểm chữ-đạo cụ thì kết quả cũ hết hiệu lực */
export function sceneMotionSignature(sc: Scene): string {
  return hashStr(
    JSON.stringify([
      sc.duration,
      sc.actors.map((a) => [a.id, a.x, a.y, a.animation]),
      sc.actions,
      sc.texts.map((t) => [t.id, t.startTime, t.duration, t.y, t.effect]),
      sc.props.map((p) => [p.id, p.startTime, p.duration, p.entrance]),
      sc.shots ?? sc.camera,
    ])
  );
}

export const MOTION_LABELS: Record<MotionIssueKind, string> = {
  text_flash: 'Chữ hiện quá nhanh',
  prop_flash: 'Đạo cụ chớp nhoáng',
  harsh_zoom: 'Máy zoom gắt',
  whip_pan: 'Máy lia giật',
  short_shot: 'Góc máy quá ngắn',
  slide_walk: 'Nhân vật trượt',
  fast_walk: 'Đi vào khung quá nhanh',
  silent_talk: 'Nhầm người nói',
  text_stack: 'Chữ chồng lên nhau',
};

/** Ngưỡng — chỉnh ở đây nếu thấy bắt quá nhạy / quá lỏng */
export const MOTION_LIMITS = {
  /** giây cần để đọc: 0.6 + số ký tự / CHARS_PER_SEC */
  CHARS_PER_SEC: 14,
  MIN_TEXT_SEC: 1.0,
  MIN_PROP_SEC: 0.9,
  PROP_TARGET_SEC: 1.4,
  /** tốc độ zoom tối đa (lần/giây) cho chuyển động mượt; 'punch' được phép nhanh hơn */
  MAX_ZOOM_RATE: 0.3,
  MAX_PUNCH_RATE: 1.6,
  /** tốc độ lia tối đa (bề ngang khung/giây) */
  MAX_PAN_RATE: 0.35,
  MIN_SHOT_SEC: 0.7,
  /** tốc độ đi bộ tối đa (bề ngang khung/giây) & tốc độ dùng khi sửa */
  MAX_WALK_RATE: 0.55,
  FIX_WALK_RATE: 0.38,
  /** động tác "nói" cần trùng lời của chính nhân vật ít nhất tỉ lệ này */
  MIN_TALK_OVERLAP: 0.3,
} as const;

const MOVING_ANIMS = new Set(['walk', 'run']);

function readSec(text: string): number {
  return Math.max(MOTION_LIMITS.MIN_TEXT_SEC, 0.6 + text.trim().length / MOTION_LIMITS.CHARS_PER_SEC);
}

function visibleSec(scene: Scene, start: number, dur: number): number {
  return Math.max(0, Math.min(start + dur, scene.duration) - Math.max(0, start));
}

/** Tốc độ thay đổi hiệu dụng của một góc máy (punch đạt đích sau ~1/3.2 thời lượng) */
function effectiveSec(shot: CameraShot): number {
  const d = Math.max(0.1, shot.duration);
  return shot.ease === 'punch' ? d / 3.2 : d;
}

function panDistance(shot: CameraShot): number {
  const fx = shot.focusFromX ?? shot.focusX;
  const fy = shot.focusFromY ?? shot.focusY;
  return Math.hypot(shot.focusX - fx, shot.focusY - fy);
}

function actorMatches(a: ActionClip, actorId: string, characterId: string): boolean {
  return a.actorId === actorId || a.actorId === characterId;
}

function moveDistance(scene: Scene, a: ActionClip): number {
  const actor = scene.actors.find((x) => actorMatches(a, x.id, x.characterId));
  if (!actor) return 0;
  let d = 0;
  if (a.fromX !== undefined) d = Math.max(d, Math.abs(actor.x - a.fromX));
  if (a.fromY !== undefined) d = Math.max(d, Math.abs(actor.y - a.fromY));
  if (a.targetX !== undefined) d = Math.max(d, Math.abs(a.targetX - actor.x));
  if (a.targetY !== undefined) d = Math.max(d, Math.abs(a.targetY - actor.y));
  return d;
}

function overlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

export function findMotionIssues(project: MovieProject): MotionIssue[] {
  const out: MotionIssue[] = [];
  project.scenes.forEach((scene, sceneIndex) => {
    const push = (kind: MotionIssueKind, target: string, at: number, severity: MotionIssue['severity'], message: string) =>
      out.push({ id: `${kind}:${scene.id}:${target}`, kind, sceneId: scene.id, sceneIndex, at: Math.max(0, at), severity, message, target });

    // Chữ hiện quá nhanh để đọc
    for (const t of scene.texts) {
      if (!t.text.trim()) continue;
      const vis = visibleSec(scene, t.startTime, t.duration);
      const need = readSec(t.text);
      if (vis < need * 0.7 && vis < 1.6) {
        push('text_flash', t.id, t.startTime, 'warning', `Chữ “${t.text.slice(0, 40)}” chỉ hiện ${vis.toFixed(1)}s, cần ~${need.toFixed(1)}s để đọc.`);
      }
    }
    // Đạo cụ chớp nhoáng
    for (const p of scene.props) {
      const vis = visibleSec(scene, p.startTime, p.duration);
      if (vis < MOTION_LIMITS.MIN_PROP_SEC) {
        push('prop_flash', p.id, p.startTime, 'warning', `Đạo cụ ${p.label || p.propId} chỉ hiện ${vis.toFixed(1)}s.`);
      }
    }
    // Chữ chồng nhau (cùng lúc, cùng chỗ)
    for (let i = 0; i < scene.texts.length; i++) {
      for (let j = i + 1; j < scene.texts.length; j++) {
        const a = scene.texts[i];
        const b = scene.texts[j];
        const ov = overlap(a.startTime, a.startTime + a.duration, b.startTime, b.startTime + b.duration);
        if (ov > 0.3 && Math.abs(a.y - b.y) < 0.08 && Math.abs(a.x - b.x) < 0.35) {
          const later = a.startTime > b.startTime ? a : b;
          push('text_stack', later.id, later.startTime, 'warning', `Hai dòng chữ đè lên nhau ${ov.toFixed(1)}s.`);
        }
      }
    }
    // Góc máy
    const shots = scene.shots ?? [];
    shots.forEach((s, k) => {
      const sec = effectiveSec(s);
      const zoomRate = Math.abs(s.zoomTo - s.zoomFrom) / sec;
      const limit = s.ease === 'punch' ? MOTION_LIMITS.MAX_PUNCH_RATE : MOTION_LIMITS.MAX_ZOOM_RATE;
      if (zoomRate > limit) {
        push('harsh_zoom', `shot${k}`, s.startTime, 'warning', `Góc máy ${k + 1}${s.label ? ` (${s.label})` : ''} zoom ${s.zoomFrom.toFixed(2)}→${s.zoomTo.toFixed(2)} trong ${sec.toFixed(1)}s — quá gắt.`);
      }
      const panRate = panDistance(s) / sec;
      if (panRate > MOTION_LIMITS.MAX_PAN_RATE) {
        push('whip_pan', `shot${k}`, s.startTime, 'warning', `Góc máy ${k + 1} lia ${(panDistance(s) * 100).toFixed(0)}% khung trong ${sec.toFixed(1)}s — giật.`);
      }
      const isLast = k === shots.length - 1;
      if (!isLast && s.duration < MOTION_LIMITS.MIN_SHOT_SEC && k > 0) {
        push('short_shot', `shot${k}`, s.startTime, 'info', `Góc máy ${k + 1} chỉ dài ${s.duration.toFixed(2)}s — mắt chưa kịp nhìn đã cắt.`);
      }
    });
    // Di chuyển nhân vật
    scene.actions.forEach((a, k) => {
      const dist = moveDistance(scene, a);
      if (dist < 0.04) return;
      if (!MOVING_ANIMS.has(a.animation)) {
        push('slide_walk', a.id || `act${k}`, a.startTime, 'warning', `Nhân vật di chuyển ${(dist * 100).toFixed(0)}% khung nhưng không bước chân (động tác “${a.animation}”).`);
      }
      const rate = dist / Math.max(0.2, a.duration);
      if (rate > MOTION_LIMITS.MAX_WALK_RATE) {
        push('fast_walk', a.id || `act${k}`, a.startTime, 'warning', `Nhân vật đi ${(dist * 100).toFixed(0)}% khung trong ${a.duration.toFixed(1)}s — nhanh như lướt.`);
      }
    });
    // Động tác "nói" trong lúc một nhân vật KHÁC trên hình đang nói (nhầm người nói).
    // Diễn theo lời người kể (narrator) là chủ ý của đạo diễn nên không tính.
    for (const a of scene.actions) {
      if (a.animation !== 'talk' || a.duration < 0.8) continue;
      const actor = scene.actors.find((x) => actorMatches(a, x.id, x.characterId));
      if (!actor) continue;
      const span = (ids: (d: Scene['dialogues'][number]) => boolean) =>
        scene.dialogues
          .filter(ids)
          .reduce((acc, d) => acc + overlap(a.startTime, a.startTime + a.duration, d.startTime, d.startTime + Math.max(0.4, d.duration)), 0);
      const own = span((d) => d.characterId === actor.characterId || d.characterId === actor.id);
      const others = span(
        (d) =>
          d.characterId !== 'narrator' &&
          d.characterId !== actor.characterId &&
          d.characterId !== actor.id &&
          scene.actors.some((x) => x.characterId === d.characterId || x.id === d.characterId)
      );
      if (own / a.duration < MOTION_LIMITS.MIN_TALK_OVERLAP && others / a.duration >= MOTION_LIMITS.MIN_TALK_OVERLAP) {
        push('silent_talk', a.id, a.startTime, 'warning', `Nhân vật làm động tác nói ${a.duration.toFixed(1)}s trong lúc người khác đang nói.`);
      }
    }
  });
  return out;
}

export interface ApplyMotionFixesResult {
  project: MovieProject;
  fixed: number;
}

/** Sửa các lỗi chuyển động (tất cả, hoặc chỉ các id cho trước). Không sửa đầu vào. */
export function applyMotionFixes(input: MovieProject, ids?: string[]): ApplyMotionFixesResult {
  const project: MovieProject = JSON.parse(JSON.stringify(input));
  const wanted = findMotionIssues(project).filter((i) => !ids || ids.includes(i.id));
  let fixed = 0;
  const L = MOTION_LIMITS;
  for (const issue of wanted) {
    const scene = project.scenes.find((s) => s.id === issue.sceneId);
    if (!scene) continue;
    const shotIdx = issue.target.startsWith('shot') ? Number(issue.target.slice(4)) : -1;
    const shot = shotIdx >= 0 ? scene.shots?.[shotIdx] : undefined;
    switch (issue.kind) {
      case 'text_flash': {
        const t = scene.texts.find((x) => x.id === issue.target);
        if (!t) break;
        const need = Math.min(readSec(t.text), Math.max(1, scene.duration - 0.2));
        if (t.startTime + need > scene.duration) t.startTime = Math.max(0, scene.duration - need);
        t.duration = Number(need.toFixed(2));
        fixed++;
        break;
      }
      case 'prop_flash': {
        const p = scene.props.find((x) => x.id === issue.target);
        if (!p) break;
        const need = Math.min(L.PROP_TARGET_SEC, Math.max(1, scene.duration - 0.2));
        if (p.startTime + need > scene.duration) p.startTime = Math.max(0, scene.duration - need);
        p.duration = Number(need.toFixed(2));
        fixed++;
        break;
      }
      case 'text_stack': {
        const t = scene.texts.find((x) => x.id === issue.target);
        if (!t) break;
        t.y = Number((t.y > 0.7 ? t.y - 0.14 : t.y + 0.14).toFixed(3));
        fixed++;
        break;
      }
      case 'harsh_zoom': {
        if (!shot) break;
        const limit = shot.ease === 'punch' ? L.MAX_PUNCH_RATE : L.MAX_ZOOM_RATE;
        const maxDz = limit * effectiveSec(shot) * 0.95;
        const dz = shot.zoomTo - shot.zoomFrom;
        shot.zoomTo = Number((shot.zoomFrom + Math.sign(dz) * Math.min(Math.abs(dz), maxDz)).toFixed(3));
        fixed++;
        break;
      }
      case 'whip_pan': {
        if (!shot) break;
        const dist = panDistance(shot);
        const k = Math.min(1, (L.MAX_PAN_RATE * effectiveSec(shot) * 0.95) / Math.max(1e-6, dist));
        const fx = shot.focusFromX ?? shot.focusX;
        const fy = shot.focusFromY ?? shot.focusY;
        shot.focusFromX = Number((shot.focusX - (shot.focusX - fx) * k).toFixed(3));
        shot.focusFromY = Number((shot.focusY - (shot.focusY - fy) * k).toFixed(3));
        fixed++;
        break;
      }
      case 'short_shot': {
        const shots = scene.shots;
        if (!shots || !shot || shotIdx <= 0) break;
        // Gộp vào góc máy trước: góc trước kéo dài thêm, giữ nguyên điểm kết của nó
        shots[shotIdx - 1].duration = Number((shots[shotIdx - 1].duration + shot.duration).toFixed(3));
        shots.splice(shotIdx, 1);
        fixed++;
        break;
      }
      case 'slide_walk': {
        const a = scene.actions.find((x) => x.id === issue.target);
        if (!a) break;
        a.animation = 'walk';
        fixed++;
        break;
      }
      case 'fast_walk': {
        const a = scene.actions.find((x) => x.id === issue.target);
        if (!a) break;
        const dist = moveDistance(scene, a);
        const want = dist / L.FIX_WALK_RATE;
        a.duration = Number(Math.min(Math.max(a.duration, want), Math.max(a.duration, scene.duration - a.startTime)).toFixed(2));
        if (!MOVING_ANIMS.has(a.animation)) a.animation = 'walk';
        fixed++;
        break;
      }
      case 'silent_talk': {
        const a = scene.actions.find((x) => x.id === issue.target);
        if (!a) break;
        a.animation = 'idle';
        fixed++;
        break;
      }
    }
  }
  return { project, fixed };
}

/** Đưa lỗi chuyển động vào bảng Soát phim (QA) */
export function motionQaIssues(project: MovieProject): QaIssue[] {
  return findMotionIssues(project).map((m) => {
    const sc = project.scenes[m.sceneIndex];
    return {
      id: `qa-motion-${m.id}`,
      severity: m.severity,
      sceneId: m.sceneId,
      sceneTitle: sc?.title,
      code: 'MOTION_ISSUE',
      message: `${MOTION_LABELS[m.kind]} (giây ${m.at.toFixed(1)}): ${m.message}`,
      suggestion: 'Bấm “Sửa nhanh” để app tự chỉnh thời lượng / tốc độ cho mượt.',
      autoFixable: true,
    } as QaIssue;
  });
}
