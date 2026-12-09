/**
 * 2.5D trên sân khấu: vị trí đứng theo thời gian (bước tới rồi đứng luôn ở đó) và hướng nhìn của diễn viên.
 * Hướng nhìn là số có dấu s ∈ [-1, 1]: dấu = quay phải (+) / trái (-), độ lớn = góc xoay 3/4.
 * Khi đổi hướng, s đi qua 0 (nhìn thẳng) nên trông như nhân vật xoay người, không lật hình.
 * Hàm thuần theo thời gian (không giữ trạng thái) để bản xuất nhiều luồng ra giống hệt bản xem thử.
 */
import type { ActionClip, DialogueClip, MovieProject, Scene, SceneActor } from '../types.js';

const HOST_RE = /dẫn chuyện|dẫn truyện|kể chuyện|người dẫn|\bhost\b|\bMC\b/i;

/** Nhân vật là người dẫn chuyện (đứng kể thay narrator, nói với khán giả) */
export function isHostCharacter(id: string, def?: { name?: string; role?: string } | null): boolean {
  return id.startsWith('mc_') || HOST_RE.test(`${def?.name ?? ''} ${def?.role ?? ''}`);
}

const isHost = (project: MovieProject, a: SceneActor) =>
  a.characterId === 'narrator' || isHostCharacter(a.characterId, project.characters.find((x) => x.id === a.characterId));

const ownsAction = (a: ActionClip, actor: SceneActor) => a.actorId === actor.id || a.actorId === actor.characterId;

/** Vị trí x trên sân khấu lúc t (tính các lần bước tới moveTo đã/đang diễn ra) */
export function stageX(actor: SceneActor, actions: ActionClip[], t: number): number {
  let x = actor.x;
  const moves = actions.filter((a) => a.moveTo !== undefined && ownsAction(a, actor)).sort((a, b) => a.startTime - b.startTime);
  for (const m of moves) {
    if (t <= m.startTime) break;
    const p = Math.min(1, (t - m.startTime) / Math.max(0.2, m.duration));
    const e = p * p * (3 - 2 * p);
    x = x + (m.moveTo! - x) * e;
    if (p < 1) break;
  }
  return x;
}

function dialogueAt(scene: Scene, t: number): DialogueClip | undefined {
  return scene.dialogues.find((d) => t >= d.startTime && t <= d.startTime + Math.max(0.4, d.duration));
}

const actorFor = (scene: Scene, id?: string) =>
  id ? scene.actors.find((a) => a.id === id || a.characterId === id) : undefined;

/** Góc xoay mặc định khi không có ai để nhìn */
export function baseYaw(project: MovieProject, scene: Scene, actor: SceneActor): number {
  if (actor.yaw !== undefined) return Math.max(0, Math.min(1, actor.yaw));
  if (isHost(project, actor)) return scene.actors.length > 1 ? 0.25 : 0.12;
  return scene.actors.length > 1 ? 0.5 : 0.22;
}

const LOOK_YAW = 0.62;

/** Hướng nhìn mong muốn (chưa làm mượt) lúc t */
function targetFacing(project: MovieProject, scene: Scene, actor: SceneActor, t: number): number {
  const base = (actor.flipX ? -1 : 1) * baseYaw(project, scene, actor);
  const x = stageX(actor, scene.actions, t);
  const toward = (other?: SceneActor) => {
    if (!other || other.id === actor.id) return undefined;
    const ox = stageX(other, scene.actions, t);
    if (Math.abs(ox - x) < 0.02) return undefined;
    return (ox > x ? 1 : -1) * LOOK_YAW;
  };
  const act = scene.actions.find((a) => ownsAction(a, actor) && t >= a.startTime && t <= a.startTime + Math.max(0.2, a.duration));
  // Đang bước tới: nhìn theo hướng đi
  if (act?.moveTo !== undefined && Math.abs(act.moveTo - x) > 0.01) return (act.moveTo > x ? 1 : -1) * LOOK_YAW;
  if (act?.lookAt) {
    const f = toward(actorFor(scene, act.lookAt));
    if (f !== undefined) return f;
  }
  // Người dẫn trên sân khấu nói với khán giả
  if (isHost(project, actor)) return base;
  const d = dialogueAt(scene, t);
  if (d && d.characterId !== 'narrator') {
    const speaker = actorFor(scene, d.characterId);
    if (speaker && speaker.id === actor.id) {
      // Người nói hướng về người nghe (được chỉ định, hoặc người gần nhất trong truyện)
      const listener =
        actorFor(scene, d.toCharacterId) ??
        scene.actors
          .filter((o) => o.id !== actor.id && !isHost(project, o))
          .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      return toward(listener) ?? base;
    }
    if (speaker && !isHost(project, speaker)) return toward(speaker) ?? base;
  }
  return base;
}

/** Hướng nhìn đã làm mượt (lọc hộp 0.36s): trả về flipX + yaw để vẽ */
export function actorFacing(
  project: MovieProject,
  scene: Scene,
  actor: SceneActor,
  t: number
): { flipX: boolean; yaw: number } {
  if (project.depthMode === 'flat') return { flipX: actor.flipX, yaw: 0 };
  const N = 7;
  let s = 0;
  for (let k = 0; k < N; k++) s += targetFacing(project, scene, actor, t - k * 0.06);
  s /= N;
  if (Math.abs(s) < 1e-3) return { flipX: actor.flipX, yaw: 0 };
  return { flipX: s < 0, yaw: Math.min(1, Math.abs(s)) };
}

/** Thị sai: nền phóng to ít hơn nhân vật, neo ở mặt sàn nơi diễn viên đứng (chân không trượt trên nền) */
export function parallaxBackgroundTransform(
  w: number,
  h: number,
  zoom: number,
  focusX: number,
  focusY: number,
  shakeX: number,
  shakeY: number,
  floorY: number
): { tx: number; ty: number; scale: number } {
  const cx = w / 2 + shakeX * w;
  const cy = h / 2 + shakeY * h;
  const ax = focusX;
  const ay = floorY;
  // Vị trí điểm neo trên màn hình theo phép biến đổi của lớp nhân vật
  const sx = (ax - focusX) * zoom * w + cx;
  const sy = (ay - focusY) * zoom * h + cy;
  for (const k of [0.6, 0.75, 0.9, 1]) {
    const zb = 1 + (zoom - 1) * k;
    const covers =
      sx - ax * w * zb <= 0.5 && sx + (1 - ax) * w * zb >= w - 0.5 && sy - ay * h * zb <= 0.5 && sy + (1 - ay) * h * zb >= h - 0.5;
    if (covers || k === 1) {
      if (k === 1) return { tx: cx - focusX * w * zoom, ty: cy - focusY * h * zoom, scale: zoom };
      return { tx: sx - ax * w * zb, ty: sy - ay * h * zb, scale: zb };
    }
  }
  return { tx: cx - focusX * w * zoom, ty: cy - focusY * h * zoom, scale: zoom };
}
