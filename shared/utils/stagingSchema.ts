/**
 * Làm sạch các trường dàn cảnh mới (quần chúng, ánh sáng, đồ cầm tay, khung ảnh tư liệu,
 * chi tiết khuôn mặt) khi đọc JSON do AI viết hoặc người dùng nhập: bỏ giá trị lạ, kẹp số về khoảng hợp lệ.
 */
import type {
  AnimationId,
  CharacterAge,
  CrowdGroup,
  EmotionId,
  FaceDetailId,
  HeldItemId,
  SceneLight,
  SceneLightKind,
} from '../types.js';

export const HELD_ITEMS: HeldItemId[] = ['spear', 'sword', 'flag', 'torch', 'lantern', 'scroll', 'book', 'hoe', 'brush', 'rope', 'seal', 'map'];
export const HELD_ITEM_LABELS: Record<HeldItemId, string> = {
  spear: 'Giáo',
  sword: 'Kiếm',
  flag: 'Cờ',
  torch: 'Đuốc',
  lantern: 'Đèn lồng',
  scroll: 'Cuộn thư',
  book: 'Sách',
  hoe: 'Cuốc',
  brush: 'Bút lông',
  rope: 'Cuộn dây',
  seal: 'Ấn vàng',
  map: 'Bản đồ',
};
export const FACE_DETAILS: FaceDetailId[] = ['wrinkles', 'eye_bags', 'stubble', 'scar', 'freckles', 'mole'];
export const FACE_DETAIL_LABELS: Record<FaceDetailId, string> = {
  wrinkles: 'Nếp nhăn',
  eye_bags: 'Quầng mắt',
  stubble: 'Râu lún phún',
  scar: 'Vết sẹo',
  freckles: 'Tàn nhang',
  mole: 'Nốt ruồi',
};
export const AGES: CharacterAge[] = ['child', 'young', 'adult', 'elder'];
export const AGE_LABELS: Record<CharacterAge, string> = { child: 'Trẻ em', young: 'Thanh niên', adult: 'Trung niên', elder: 'Người già' };
export const LIGHT_KINDS: SceneLightKind[] = ['lamp', 'candle', 'fire', 'torch', 'window', 'moon'];
export const ANIMATIONS: AnimationId[] = [
  'idle', 'talk', 'walk', 'wave', 'point', 'think', 'shock', 'celebrate', 'bow', 'run', 'jump', 'clap', 'shrug', 'dance', 'nod', 'facepalm',
  'hold', 'raise', 'pull', 'push', 'kneel', 'strike', 'give', 'hug', 'handshake', 'comfort',
];
export const EMOTIONS: EmotionId[] = ['neutral', 'happy', 'surprised', 'angry', 'sad', 'thinking', 'worried', 'smug', 'determined'];

const num = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;

export function cleanHeldItem(v: unknown): HeldItemId | undefined {
  return HELD_ITEMS.includes(v as HeldItemId) ? (v as HeldItemId) : undefined;
}

export function cleanAnimation(v: unknown, d: AnimationId = 'idle'): AnimationId {
  return ANIMATIONS.includes(v as AnimationId) ? (v as AnimationId) : d;
}

export function cleanEmotion(v: unknown, d: EmotionId = 'neutral'): EmotionId {
  return EMOTIONS.includes(v as EmotionId) ? (v as EmotionId) : d;
}

export function cleanCrowd(raw: unknown, sceneKey: string, validCharacter: (id: string) => boolean): CrowdGroup[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: CrowdGroup[] = [];
  raw.slice(0, 3).forEach((g: any, i: number) => {
    const characterId = String(g?.characterId ?? '');
    if (!characterId || !validCharacter(characterId)) return;
    const x0 = num(g.x0, 0, 1, 0.2);
    const x1 = num(g.x1, 0, 1, 0.8);
    const item: CrowdGroup = {
      id: String(g.id || `crowd_${sceneKey}_${i}`),
      characterId,
      count: Math.round(num(g.count, 2, 14, 5)),
      x0: Math.min(x0, x1),
      x1: Math.max(x0, x1),
      y: num(g.y, 0.5, 0.98, 0.8),
      rows: Math.round(num(g.rows, 1, 3, 1)),
      scale: num(g.scale, 0.4, 1.3, 0.75),
      animation: cleanAnimation(g.animation),
    };
    if (Array.isArray(g.emotions)) {
      const em = g.emotions.map((e: unknown) => cleanEmotion(e, 'neutral'));
      if (em.length) item.emotions = em.slice(0, 6);
    }
    const held = cleanHeldItem(g.holding);
    if (held) item.holding = held;
    if (g.facing === 'left' || g.facing === 'right' || g.facing === 'mixed') item.facing = g.facing;
    if (typeof g.ropeToX === 'number') item.ropeToX = num(g.ropeToX, -0.2, 1.2, 0);
    if (typeof g.startTime === 'number') item.startTime = Math.max(0, g.startTime);
    if (typeof g.duration === 'number') item.duration = Math.max(0.5, g.duration);
    out.push(item);
  });
  return out.length ? out : undefined;
}

export function cleanLights(raw: unknown, sceneKey: string): SceneLight[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: SceneLight[] = [];
  raw.slice(0, 4).forEach((l: any, i: number) => {
    if (!LIGHT_KINDS.includes(l?.kind)) return;
    const item: SceneLight = { id: String(l.id || `light_${sceneKey}_${i}`), kind: l.kind, x: num(l.x, 0, 1, 0.3), y: num(l.y, 0, 1, 0.8) };
    if (typeof l.radius === 'number') item.radius = num(l.radius, 0.05, 1.2, 0.3);
    if (typeof l.intensity === 'number') item.intensity = num(l.intensity, 0, 1, 0.8);
    if (typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color)) item.color = l.color;
    if (typeof l.showSource === 'boolean') item.showSource = l.showSource;
    out.push(item);
  });
  return out.length ? out : undefined;
}

export function cleanFaceDetails(raw: unknown): FaceDetailId[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = [...new Set(raw.filter((d) => FACE_DETAILS.includes(d as FaceDetailId)))] as FaceDetailId[];
  return out.length ? out : undefined;
}

export function cleanAge(v: unknown): CharacterAge | undefined {
  return AGES.includes(v as CharacterAge) ? (v as CharacterAge) : undefined;
}
