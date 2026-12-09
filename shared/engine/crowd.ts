/**
 * Quần chúng: sinh N người từ MỘT nhân vật gốc (cùng trang phục — lính, dân làng…),
 * mỗi người khác nhau về nước da, vóc dáng, nét mặt, râu, chi tiết mặt và nhịp cử động.
 * Kết quả cố định theo id nhóm (khung nào cũng ra cùng một đám người).
 */
import type {
  AnimationId,
  CharacterDef,
  CrowdGroup,
  EmotionId,
  FaceDetailId,
  HairStyleId,
  MovieProject,
} from '../types.js';
import { getCharacterPreset } from './characters.js';
import { mulberry32 } from './styleUtils.js';
import { shadeHex } from './characterDetails.js';

export interface CrowdMember {
  key: string;
  char: CharacterDef;
  x: number;
  y: number;
  scale: number;
  flipX: boolean;
  emotion: EmotionId;
  animation: AnimationId;
  phase: number;
  row: number;
}

const SKINS = ['#f3c9a0', '#eab98f', '#e0a97c', '#d59a6c', '#f6d2b0', '#c98d5f'];
const HAIRS: HairStyleId[] = ['short', 'side_part', 'spiky', 'short', 'bald'];
const HAIR_COLORS = ['#1f1a17', '#2b2420', '#3a2f28', '#1a1a1a'];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function crowdVisible(g: CrowdGroup, localT: number): boolean {
  const start = g.startTime ?? 0;
  return localT >= start && (g.duration === undefined || localT <= start + g.duration);
}

export function buildCrowdMembers(project: MovieProject, g: CrowdGroup): CrowdMember[] {
  const base = project.characters.find((c) => c.id === g.characterId) ?? getCharacterPreset(g.characterId);
  const count = Math.max(1, Math.min(14, Math.round(g.count || 1)));
  const rows = Math.max(1, Math.min(3, Math.round(g.rows ?? (count > 7 ? 2 : 1))));
  const rng = mulberry32(hashStr(g.id));
  const emotions: EmotionId[] = g.emotions?.length ? g.emotions : ['neutral'];
  const out: CrowdMember[] = [];
  const perRow = Math.ceil(count / rows);
  const x0 = Math.min(g.x0, g.x1);
  const x1 = Math.max(g.x0, g.x1);
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = i % perRow;
    const nInRow = Math.min(perRow, count - row * perRow);
    const span = x1 - x0;
    // Hàng sau lệch nửa khoảng để không đứng sau gáy hàng trước
    const offset = row % 2 === 1 ? 0.5 : 0;
    const tPos = nInRow <= 1 ? 0.5 : (inRow + offset) / (nInRow - 1 + offset * 2);
    const x = x0 + span * tPos;
    const jitter = (rng() - 0.5) * (span / Math.max(2, nInRow)) * 0.25;
    const rowScale = 1 - row * 0.12;
    const male = base.gender === 'female' ? rng() < 0.25 : base.gender === 'male' ? rng() < 0.9 : true;
    const details: FaceDetailId[] = [];
    if (rng() < 0.35) details.push('stubble');
    if (rng() < 0.12) details.push('scar');
    if (rng() < 0.15) details.push('eye_bags');
    if (rng() < 0.1) details.push('freckles');
    const old = rng() < 0.12;
    const hair = HAIRS[Math.floor(rng() * HAIRS.length)];
    const char: CharacterDef = {
      ...base,
      id: `${base.id}~${g.id}~${i}`,
      name: `${base.name} ${i + 1}`,
      gender: base.gender === 'robot' ? 'robot' : male ? 'male' : 'female',
      skinColor: base.gender === 'robot' ? base.skinColor : SKINS[Math.floor(rng() * SKINS.length)],
      hairStyle: base.headwear !== 'none' ? base.hairStyle : male ? hair : 'bun_old',
      hairColor: old ? '#9ca3af' : HAIR_COLORS[Math.floor(rng() * HAIR_COLORS.length)],
      beard: male && rng() < 0.22 ? (rng() < 0.5 ? 'mustache' : 'goatee') : 'none',
      cheekBlush: rng() < 0.7,
      age: old ? 'elder' : base.age,
      faceDetails: [...(base.faceDetails ?? []), ...details],
      outfitColor: shadeHex(base.outfitColor, (rng() - 0.5) * 0.12),
      customLayers: base.customLayers,
    };
    const facing = g.facing ?? 'right';
    out.push({
      key: char.id,
      char,
      x: Math.max(0.02, Math.min(0.98, x + jitter)),
      y: g.y - row * 0.045,
      scale: (g.scale ?? 0.85) * rowScale * (0.93 + rng() * 0.14),
      // Kéo dây: luôn quay về phía vật được kéo (tay vươn tới, người ngả ra xa)
      flipX:
        g.ropeToX !== undefined
          ? g.ropeToX < x + jitter
          : facing === 'mixed'
            ? rng() < 0.5
            : facing === 'left',
      emotion: emotions[Math.floor(rng() * emotions.length)],
      animation: g.animation ?? 'idle',
      phase: rng() * 3,
      row,
    });
  }
  return out;
}
