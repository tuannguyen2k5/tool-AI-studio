import type {
  AnimationId,
  ArtStyle,
  CharacterDef,
  EmotionId,
  HairStyleId,
  HeadwearId,
  HeldItemId,
  OutfitId,
} from '../types.js';
import { drawFaceDetails, drawHeldItem, shadeCircle, shadeHex } from './characterDetails.js';
import {
  ART_STYLE_CONFIGS,
  type CanvasCtx2D,
  drawRoundedRectPath,
  drawStyledCircle,
  drawStyledEllipse,
  drawStyledRect,
  getFontString,
  withInkScale,
} from './styleUtils.js';
import { drawCharacterCustomLayers } from './customVisuals.js';

export const CHARACTER_PRESETS: CharacterDef[] = [
  {
    id: 'nong_dan',
    name: 'Bác nông dân',
    role: 'Người dân lao động',
    niche: 'history',
    gender: 'male',
    skinColor: '#f3c6a5',
    hairStyle: 'short',
    hairColor: '#2a1f1d',
    outfit: 'ao_ba_ba',
    outfitColor: '#8d6b4f',
    outfitAccentColor: '#5c4330',
    headwear: 'non_la',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.0,
    voicePitch: -4,
    scaleDefault: 1.0,
  },
  {
    id: 'ba_ban_rau',
    name: 'Bà bán rau',
    role: 'Tiểu thương chợ quê',
    niche: 'history',
    gender: 'female',
    skinColor: '#f5ccb0',
    hairStyle: 'bun_old',
    hairColor: '#9aa0a6',
    outfit: 'ao_ba_ba',
    outfitColor: '#6d5e87',
    outfitAccentColor: '#4e4263',
    headwear: 'none',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 0.98,
    voicePitch: -2,
    scaleDefault: 0.96,
  },
  {
    id: 'hoang_de',
    name: 'Vua / Hoàng đế',
    role: 'Quân vương triều đình',
    niche: 'history',
    gender: 'male',
    skinColor: '#f3c6a5',
    hairStyle: 'bun_old',
    hairColor: '#1f1a18',
    outfit: 'long_bao',
    outfitColor: '#eab308',
    outfitAccentColor: '#b91c1c',
    headwear: 'mu_vua',
    glasses: false,
    beard: 'full',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.92,
    voicePitch: -10,
    scaleDefault: 1.05,
  },
  {
    id: 'quan_dai_than',
    name: 'Quan đại thần',
    role: 'Triều thần / Sử quan',
    niche: 'history',
    gender: 'male',
    skinColor: '#f1c2a0',
    hairStyle: 'short',
    hairColor: '#2c2623',
    outfit: 'ao_quan',
    outfitColor: '#1d4ed8',
    outfitAccentColor: '#f59e0b',
    headwear: 'mu_quan',
    glasses: false,
    beard: 'goatee',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.96,
    voicePitch: -6,
    scaleDefault: 1.0,
  },
  {
    id: 'linh_co',
    name: 'Lính canh cổ',
    role: 'Binh lính triều đình',
    niche: 'history',
    gender: 'male',
    skinColor: '#e7b590',
    hairStyle: 'short',
    hairColor: '#1e1b18',
    outfit: 'ao_giap',
    outfitColor: '#991b1b',
    outfitAccentColor: '#94a3b8',
    headwear: 'mu_linh',
    glasses: false,
    beard: 'none',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.05,
    voicePitch: -8,
    scaleDefault: 1.04,
  },
  {
    id: 'thay_do',
    name: 'Thầy đồ / Sử gia',
    role: 'Học giả tri thức',
    niche: 'history',
    gender: 'male',
    skinColor: '#f4cbb0',
    hairStyle: 'bun_old',
    hairColor: '#d1d5db',
    outfit: 'ao_dai_the',
    outfitColor: '#1e293b',
    outfitAccentColor: '#e2e8f0',
    headwear: 'khan_xep',
    glasses: true,
    beard: 'full',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.95,
    voicePitch: -4,
    scaleDefault: 1.0,
  },
  {
    id: 'thuong_nhan',
    name: 'Thương nhân cổ',
    role: 'Lái buôn sành sỏi',
    niche: 'history',
    gender: 'male',
    skinColor: '#efc09b',
    hairStyle: 'side_part',
    hairColor: '#2b211c',
    outfit: 'ao_dai_the',
    outfitColor: '#0f766e',
    outfitAccentColor: '#f59e0b',
    headwear: 'khan_xep',
    glasses: false,
    beard: 'mustache',
    cheekBlush: true,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.04,
    voicePitch: 2,
    scaleDefault: 1.0,
  },
  {
    id: 'tuong_quan',
    name: 'Tướng quân Đại Việt',
    role: 'Võ tướng chỉ huy',
    niche: 'history',
    gender: 'male',
    skinColor: '#e9b48f',
    hairStyle: 'short',
    hairColor: '#1c1917',
    outfit: 'ao_giap',
    outfitColor: '#b91c1c',
    outfitAccentColor: '#facc15',
    headwear: 'mu_tuong',
    glasses: false,
    beard: 'full',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.95,
    voicePitch: -12,
    scaleDefault: 1.08,
  },
  {
    id: 'nu_tuong',
    name: 'Nữ tướng',
    role: 'Nữ tướng cầm quân',
    niche: 'history',
    gender: 'female',
    skinColor: '#f3c6a5',
    hairStyle: 'long',
    hairColor: '#1c1917',
    outfit: 'ao_giap',
    outfitColor: '#7c2d12',
    outfitAccentColor: '#facc15',
    headwear: 'mu_tuong',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 1.0,
    voicePitch: -2,
    scaleDefault: 1.0,
  },
  {
    id: 'linh_tay_son',
    name: 'Lính Tây Sơn',
    role: 'Nghĩa binh áo vải',
    niche: 'history',
    gender: 'male',
    skinColor: '#e2ad86',
    hairStyle: 'short',
    hairColor: '#1c1917',
    outfit: 'ao_ba_ba',
    outfitColor: '#7f1d1d',
    outfitAccentColor: '#dc2626',
    headwear: 'khan_xep',
    glasses: false,
    beard: 'none',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.05,
    voicePitch: -6,
    scaleDefault: 1.0,
  },
  {
    id: 'linh_nha_thanh',
    name: 'Lính nhà Thanh',
    role: 'Quân xâm lược phương Bắc',
    niche: 'history',
    gender: 'male',
    skinColor: '#f0c8a8',
    hairStyle: 'bald',
    hairColor: '#1c1917',
    outfit: 'ao_giap',
    outfitColor: '#1d4ed8',
    outfitAccentColor: '#e2e8f0',
    headwear: 'mu_thanh',
    glasses: false,
    beard: 'mustache',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.05,
    voicePitch: -10,
    scaleDefault: 1.0,
  },
  {
    id: 'tuong_nha_thanh',
    name: 'Tướng nhà Thanh',
    role: 'Chỉ huy quân Thanh',
    niche: 'history',
    gender: 'male',
    skinColor: '#f0c8a8',
    hairStyle: 'bald',
    hairColor: '#1c1917',
    outfit: 'long_bao',
    outfitColor: '#1e3a8a',
    outfitAccentColor: '#fbbf24',
    headwear: 'mu_thanh',
    glasses: false,
    beard: 'goatee',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.92,
    voicePitch: -14,
    scaleDefault: 1.06,
  },
  {
    id: 'su_than',
    name: 'Sứ thần',
    role: 'Sứ giả bang giao',
    niche: 'history',
    gender: 'male',
    skinColor: '#f1c2a0',
    hairStyle: 'short',
    hairColor: '#292524',
    outfit: 'ao_quan',
    outfitColor: '#15803d',
    outfitAccentColor: '#fbbf24',
    headwear: 'mu_su_than',
    glasses: false,
    beard: 'goatee',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.94,
    voicePitch: -6,
    scaleDefault: 1.0,
  },
  {
    id: 'hoang_hau',
    name: 'Hoàng hậu / Công chúa',
    role: 'Hoàng tộc nữ',
    niche: 'history',
    gender: 'female',
    skinColor: '#f6d0b4',
    hairStyle: 'bun_old',
    hairColor: '#1c1917',
    outfit: 'ao_dai_the',
    outfitColor: '#be123c',
    outfitAccentColor: '#facc15',
    headwear: 'khan_vanh',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 0.96,
    voicePitch: 2,
    scaleDefault: 0.98,
  },
  {
    id: 'dan_lang',
    name: 'Chị dân làng',
    role: 'Người dân thời xưa',
    niche: 'history',
    gender: 'female',
    skinColor: '#ecb994',
    hairStyle: 'long',
    hairColor: '#1c1917',
    outfit: 'ao_ba_ba',
    outfitColor: '#57534e',
    outfitAccentColor: '#44403c',
    headwear: 'khan_vanh',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 1.02,
    voicePitch: 0,
    scaleDefault: 0.96,
  },
  {
    id: 'mc_dan_chuyen',
    name: 'MC Dẫn chuyện',
    role: 'Host chính của kênh',
    niche: 'science',
    gender: 'male',
    skinColor: '#f5cbb0',
    hairStyle: 'side_part',
    hairColor: '#27201c',
    outfit: 'vest',
    outfitColor: '#2563eb',
    outfitAccentColor: '#f59e0b',
    headwear: 'none',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.05,
    voicePitch: 0,
    scaleDefault: 1.0,
  },
  {
    id: 'nha_khoa_hoc',
    name: 'Nhà khoa học',
    role: 'Giáo sư nghiên cứu',
    niche: 'science',
    gender: 'male',
    skinColor: '#f4ccb4',
    hairStyle: 'spiky',
    hairColor: '#e5e7eb',
    outfit: 'blouse',
    outfitColor: '#f8fafc',
    outfitAccentColor: '#0ea5e9',
    headwear: 'none',
    glasses: true,
    beard: 'mustache',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.0,
    voicePitch: 2,
    scaleDefault: 1.0,
  },
  {
    id: 'phi_hanh_gia',
    name: 'Phi hành gia',
    role: 'Nhà thám hiểm vũ trụ',
    niche: 'science',
    gender: 'female',
    skinColor: '#f5ccb0',
    hairStyle: 'ponytail',
    hairColor: '#451a03',
    outfit: 'blouse',
    outfitColor: '#e2e8f0',
    outfitAccentColor: '#f97316',
    headwear: 'mu_phi_hanh_gia',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 1.04,
    voicePitch: 2,
    scaleDefault: 1.0,
  },
  {
    id: 'bac_si',
    name: 'Bác sĩ / Chuyên gia y tế',
    role: 'Chuyên gia sức khỏe',
    niche: 'science',
    gender: 'female',
    skinColor: '#f6d0b8',
    hairStyle: 'bob',
    hairColor: '#1f2937',
    outfit: 'blouse',
    outfitColor: '#ffffff',
    outfitAccentColor: '#10b981',
    headwear: 'none',
    glasses: true,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 1.0,
    voicePitch: 0,
    scaleDefault: 0.98,
  },
  {
    id: 'ceo_tai_chinh',
    name: 'Chuyên gia Tài chính / CEO',
    role: 'Cố vấn kinh doanh',
    niche: 'finance',
    gender: 'male',
    skinColor: '#f2c6a6',
    hairStyle: 'side_part',
    hairColor: '#1e1b18',
    outfit: 'vest',
    outfitColor: '#0f172a',
    outfitAccentColor: '#10b981',
    headwear: 'none',
    glasses: true,
    beard: 'none',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.06,
    voicePitch: -2,
    scaleDefault: 1.02,
  },
  {
    id: 'khach_hang',
    name: 'Khách hàng / Người trẻ',
    role: 'Nhân vật trải nghiệm',
    niche: 'finance',
    gender: 'female',
    skinColor: '#f6d1b8',
    hairStyle: 'long',
    hairColor: '#3f2718',
    outfit: 'casual',
    outfitColor: '#f43f5e',
    outfitAccentColor: '#fef08a',
    headwear: 'none',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 1.05,
    voicePitch: 4,
    scaleDefault: 0.96,
  },
  {
    id: 'nha_tam_ly',
    name: 'Nhà tâm lý học',
    role: 'Chuyên gia đồng hành',
    niche: 'psychology',
    gender: 'female',
    skinColor: '#f5ccb0',
    hairStyle: 'bun_old',
    hairColor: '#3b2416',
    outfit: 'vest',
    outfitColor: '#7c3aed',
    outfitAccentColor: '#e9d5ff',
    headwear: 'none',
    glasses: true,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 0.96,
    voicePitch: -2,
    scaleDefault: 0.98,
  },
  {
    id: 'nhan_vien_vp',
    name: 'Nhân viên văn phòng',
    role: 'Nhân vật đời thường',
    niche: 'psychology',
    gender: 'male',
    skinColor: '#f2c7a8',
    hairStyle: 'short',
    hairColor: '#262626',
    outfit: 'casual',
    outfitColor: '#38bdf8',
    outfitAccentColor: '#1e3a8a',
    headwear: 'none',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.02,
    voicePitch: 2,
    scaleDefault: 1.0,
  },
  {
    id: 'tham_tu',
    name: 'Thám tử bí ẩn',
    role: 'Người điều tra câu chuyện',
    niche: 'story',
    gender: 'male',
    skinColor: '#ecc0a1',
    hairStyle: 'short',
    hairColor: '#292524',
    outfit: 'vest',
    outfitColor: '#78350f',
    outfitAccentColor: '#d97706',
    headwear: 'mu_tham_tu',
    glasses: false,
    beard: 'mustache',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.95,
    voicePitch: -8,
    scaleDefault: 1.02,
  },
  {
    id: 'co_dai_hy_lap',
    name: 'Triết gia cổ đại',
    role: 'Nhân vật ngụ ngôn / Hy Lạp',
    niche: 'story',
    gender: 'male',
    skinColor: '#f0c4a3',
    hairStyle: 'spiky',
    hairColor: '#cbd5e1',
    outfit: 'toga',
    outfitColor: '#f8fafc',
    outfitAccentColor: '#d97706',
    headwear: 'vong_nguyet_que',
    glasses: false,
    beard: 'full',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 0.94,
    voicePitch: -6,
    scaleDefault: 1.02,
  },
  {
    id: 'lap_trinh_vien',
    name: 'Kỹ sư / Dev Tech',
    role: 'Chuyên gia công nghệ',
    niche: 'tech',
    gender: 'male',
    skinColor: '#f3c9ac',
    hairStyle: 'spiky',
    hairColor: '#18181b',
    outfit: 'hoodie',
    outfitColor: '#1e293b',
    outfitAccentColor: '#22d3ee',
    headwear: 'tai_nghe',
    glasses: true,
    beard: 'none',
    cheekBlush: false,
    voiceId: 'vi-VN-NamMinhNeural',
    voiceRate: 1.06,
    voicePitch: 2,
    scaleDefault: 1.0,
  },
  {
    id: 'robot_ai',
    name: 'Trợ lý Robot AI',
    role: 'Linh vật công nghệ',
    niche: 'tech',
    gender: 'robot',
    skinColor: '#cbd5e1',
    hairStyle: 'bald',
    hairColor: '#38bdf8',
    outfit: 'robot_body',
    outfitColor: '#475569',
    outfitAccentColor: '#38bdf8',
    headwear: 'none',
    glasses: false,
    beard: 'none',
    cheekBlush: false,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 1.08,
    voicePitch: 8,
    scaleDefault: 0.95,
  },
  {
    id: 'hoc_sinh',
    name: 'Học sinh ham học',
    role: 'Nhân vật đặt câu hỏi',
    niche: 'science',
    gender: 'female',
    skinColor: '#f6d2ba',
    hairStyle: 'bob',
    hairColor: '#1e1b18',
    outfit: 'casual',
    outfitColor: '#f8fafc',
    outfitAccentColor: '#ef4444',
    headwear: 'none',
    glasses: false,
    beard: 'none',
    cheekBlush: true,
    voiceId: 'vi-VN-HoaiMyNeural',
    voiceRate: 1.06,
    voicePitch: 6,
    scaleDefault: 0.9,
  },
];

export interface DrawCharacterOptions {
  px: number;
  py: number; // Foot anchor
  unit: number; // Base reference size (~height * 0.45)
  scale?: number;
  flipX?: boolean;
  emotion?: EmotionId;
  animation?: AnimationId;
  timeSec?: number;
  mouthOpen?: number; // 0..1 driven by TTS lip-sync
  mouthShape?: number; // 0..5 viseme index
  artStyle?: ArtStyle;
  isSelected?: boolean;
  /** Đồ vật trên tay trước */
  holding?: HeldItemId;
  /** Lệch pha chuyển động (quần chúng không cử động đồng loạt) */
  phase?: number;
  /** 2.5D: góc xoay 3/4 về phía mặt quay (0 = nhìn thẳng … 1 = nghiêng hẳn) */
  yaw?: number;
  /** Nhìn từ sau lưng (góc máy POV sau lưng nhân vật chính): thấy gáy, tóc, mũ — không thấy mặt */
  back?: boolean;
}

export interface CharacterHands {
  front: { x: number; y: number };
  back: { x: number; y: number };
}

export function getCharacterPreset(id: string): CharacterDef {
  return CHARACTER_PRESETS.find((c) => c.id === id) ?? CHARACTER_PRESETS[0];
}

export function drawCharacter(
  ctx: CanvasCtx2D,
  char: CharacterDef,
  opts: DrawCharacterOptions
): { bounds: { x: number; y: number; w: number; h: number }; hands: CharacterHands } {
  const artStyle = opts.artStyle ?? 'handdrawn';
  const cfg = ART_STYLE_CONFIGS[artStyle];
  const scale = opts.scale ?? char.scaleDefault ?? 1;
  const isChild = char.age === 'child';
  const u = opts.unit * scale * (isChild ? 0.8 : 1);
  const t = (opts.timeSec ?? 0) + (opts.phase ?? 0);
  // Nét viền dày theo cỡ nhân vật (video 1080p không còn viền mảnh)
  return withInkScale(Math.min(2.8, Math.max(0.75, u / 210)), () => drawCharacterInner(ctx, char, opts, artStyle, cfg, u, t, isChild));
}

function drawCharacterInner(
  ctx: CanvasCtx2D,
  char: CharacterDef,
  opts: DrawCharacterOptions,
  artStyle: ArtStyle,
  cfg: (typeof ART_STYLE_CONFIGS)[ArtStyle],
  u: number,
  t: number,
  isChild: boolean
): { bounds: { x: number; y: number; w: number; h: number }; hands: CharacterHands } {
  const anim = opts.animation ?? 'idle';
  const emotion = opts.emotion ?? 'neutral';

  // Animation kinematics
  let bobY = Math.sin(t * 2.5) * u * 0.012;
  let leanAngle = 0;
  let leftLegAngle = 0;
  let rightLegAngle = 0;
  let leftArmAngle = 0.25;
  let rightArmAngle = -0.25;
  let headTilt = 0; // xoay đầu quanh cổ (rad)
  let headDrop = 0; // hạ đầu (tỉ lệ theo u)
  let frontArmOverHead = false; // vẽ tay trước đè lên mặt (úp mặt)
  let backArmInFront = false; // vẽ cả tay sau trước thân (vỗ tay)
  let frontLegLen = 1; // chân trước co lại (quỳ)

  if (anim === 'walk' || anim === 'run') {
    const speed = anim === 'run' ? 11 : 6.5;
    bobY = Math.abs(Math.sin(t * speed)) * -u * 0.045;
    leftLegAngle = Math.sin(t * speed) * 0.48;
    rightLegAngle = -Math.sin(t * speed) * 0.48;
    leftArmAngle = -Math.sin(t * speed) * 0.45 + 0.15;
    rightArmAngle = Math.sin(t * speed) * 0.45 - 0.15;
    leanAngle = anim === 'run' ? 0.08 : 0.02;
  } else if (anim === 'talk') {
    bobY = Math.sin(t * 5) * u * 0.015;
    rightArmAngle = -0.55 + Math.sin(t * 7) * 0.25;
    leftArmAngle = 0.35 + Math.cos(t * 5.5) * 0.12;
  } else if (anim === 'wave') {
    rightArmAngle = -2.2 + Math.sin(t * 9) * 0.45;
    leftArmAngle = 0.25;
  } else if (anim === 'point') {
    rightArmAngle = -1.45 + Math.sin(t * 4) * 0.06;
    leanAngle = 0.04;
  } else if (anim === 'think') {
    rightArmAngle = -1.85;
    leanAngle = -0.04;
  } else if (anim === 'shock') {
    bobY = -Math.abs(Math.sin(t * 8)) * u * 0.03;
    leftArmAngle = 2.1;
    rightArmAngle = -2.1;
  } else if (anim === 'celebrate') {
    bobY = -Math.abs(Math.sin(t * 7)) * u * 0.07;
    leftArmAngle = 2.45 + Math.sin(t * 9) * 0.2;
    rightArmAngle = -2.45 - Math.sin(t * 9) * 0.2;
  } else if (anim === 'bow') {
    leanAngle = 0.28 + Math.sin(t * 2.5) * 0.04;
    leftArmAngle = 0.5;
    rightArmAngle = -0.5;
  } else if (anim === 'jump') {
    // Nhún – bật – tiếp đất, chu kỳ ~0.8s
    const ph = (t * 1.25) % 1;
    if (ph < 0.2) {
      const k = Math.sin((ph / 0.2) * Math.PI);
      bobY = k * u * 0.035;
      leftLegAngle = 0.18 * k;
      rightLegAngle = -0.18 * k;
      leftArmAngle = 0.6;
      rightArmAngle = -0.6;
    } else {
      const k = Math.sin(((ph - 0.2) / 0.8) * Math.PI);
      bobY = -k * u * 0.24;
      leftLegAngle = 0.32 * k;
      rightLegAngle = -0.32 * k;
      leftArmAngle = 0.4 + 2.0 * k;
      rightArmAngle = -0.4 - 2.0 * k;
    }
  } else if (anim === 'clap') {
    const k = (Math.sin(t * 13) + 1) / 2; // 0 = chạm tay, 1 = mở
    bobY = Math.sin(t * 6.5) * u * 0.012;
    leftArmAngle = -1.12 + k * 0.42;
    rightArmAngle = 1.12 - k * 0.42;
    backArmInFront = true;
  } else if (anim === 'shrug') {
    const k = 0.75 + 0.25 * Math.sin(t * 3);
    bobY = -u * 0.012 * k;
    leftArmAngle = 1.05 * k;
    rightArmAngle = -1.05 * k;
    headTilt = 0.12 * Math.sin(t * 1.6);
  } else if (anim === 'dance') {
    const b = t * 5.2;
    bobY = -Math.abs(Math.sin(b)) * u * 0.05;
    leanAngle = Math.sin(b) * 0.11;
    leftLegAngle = Math.max(0, Math.sin(b)) * 0.42;
    rightLegAngle = -Math.max(0, -Math.sin(b)) * 0.42;
    leftArmAngle = 1.4 + Math.sin(b) * 1.0;
    rightArmAngle = -1.4 + Math.sin(b) * 1.0;
    headTilt = -Math.sin(b) * 0.1;
  } else if (anim === 'nod') {
    const k = Math.max(0, Math.sin(t * 6.5));
    headDrop = k * 0.022;
    headTilt = k * 0.06;
    bobY = k * u * 0.006;
    rightArmAngle = -0.35;
  } else if (anim === 'hold') {
    rightArmAngle = -0.95 + Math.sin(t * 2.2) * 0.04;
    leftArmAngle = 0.3;
  } else if (anim === 'raise') {
    rightArmAngle = -2.75 + Math.sin(t * 3) * 0.08;
    leftArmAngle = 0.35;
    bobY = -Math.abs(Math.sin(t * 3)) * u * 0.01;
  } else if (anim === 'pull') {
    // Ngả người ra sau, hai tay đưa ra trước nắm dây, giật theo nhịp
    const tug = (Math.sin(t * 3.2) + 1) / 2;
    leanAngle = -0.16 - tug * 0.07;
    rightArmAngle = -1.4 + tug * 0.12;
    leftArmAngle = -1.2 + tug * 0.12;
    leftLegAngle = -0.32;
    rightLegAngle = 0.12 + tug * 0.06;
    bobY = tug * u * 0.01;
  } else if (anim === 'push') {
    const tug = (Math.sin(t * 3) + 1) / 2;
    leanAngle = 0.24 + tug * 0.04;
    rightArmAngle = -1.45 + tug * 0.08;
    leftArmAngle = -1.3 + tug * 0.08;
    leftLegAngle = 0.38;
    rightLegAngle = -0.1 - tug * 0.05;
  } else if (anim === 'kneel') {
    // Hạ thấp người, một gối chạm đất, cúi về trước
    bobY = u * 0.1;
    leftLegAngle = 1.0; // ống chân sau chéo xuống, gối chạm đất
    rightLegAngle = -0.12; // đùi trước chĩa ra trước (co ngắn theo phối cảnh)
    frontLegLen = 0.55;
    leanAngle = 0.1 + Math.sin(t * 2) * 0.015;
    rightArmAngle = -0.45;
    leftArmAngle = 0.1;
    headDrop = 0.012;
  } else if (anim === 'strike') {
    // Vung lên – chém xuống, chu kỳ ~0.75s
    const ph = (t * 1.35) % 1;
    const slash = ph < 0.55 ? 0 : Math.sin(((ph - 0.55) / 0.45) * Math.PI);
    // giơ cao lấy đà rồi chém mạnh xuống trước mặt
    rightArmAngle = ph < 0.55 ? -2.6 - Math.sin((ph / 0.55) * Math.PI) * 0.15 : -2.6 + 1.75 * Math.min(1, (ph - 0.55) / 0.12);
    leanAngle = -0.05 + slash * 0.22;
    rightLegAngle = -0.35;
    leftLegAngle = 0.3;
    leftArmAngle = 0.55;
    bobY = -slash * u * 0.015;
  } else if (anim === 'give') {
    // Hai tay đưa đồ vật ra trước
    rightArmAngle = -1.3 + Math.sin(t * 2.4) * 0.04;
    leftArmAngle = -1.0;
    leanAngle = 0.09;
    headDrop = 0.006;
  } else if (anim === 'hug') {
    // Hai tay vòng ra trước ôm lấy người đối diện, đung đưa nhẹ
    const sway = Math.sin(t * 2.2);
    rightArmAngle = -1.62 + sway * 0.05;
    leftArmAngle = -1.42 + sway * 0.05;
    backArmInFront = true;
    leanAngle = 0.13 + sway * 0.02;
    headTilt = 0.08;
    headDrop = 0.008;
  } else if (anim === 'handshake') {
    // Tay phải đưa ra trước, lắc lên xuống
    rightArmAngle = -1.22 + Math.sin(t * 10) * 0.13;
    leftArmAngle = 0.22;
    leanAngle = 0.05;
    bobY = Math.sin(t * 10) * u * 0.004;
  } else if (anim === 'comfort') {
    // Tay đặt lên vai người bên cạnh, nghiêng đầu dịu dàng
    rightArmAngle = -1.78 + Math.sin(t * 2.6) * 0.05;
    leftArmAngle = 0.18;
    leanAngle = 0.07;
    headTilt = 0.1;
  } else if (anim === 'facepalm') {
    rightArmAngle = 2.92 + Math.sin(t * 3) * 0.04;
    leftArmAngle = 0.12;
    headTilt = 0.1;
    headDrop = 0.012 + Math.sin(t * 2) * 0.004;
    leanAngle = -0.02;
    frontArmOverHead = true;
  }

  // 2.5D: xoay 3/4 (mặt, tay sau, chân sau thu vào trong)
  const back = !!opts.back;
  const yaw = back ? 0 : Math.max(0, Math.min(1, opts.yaw ?? 0));

  // Người già hơi khom
  if (char.age === 'elder' && (anim === 'idle' || anim === 'talk' || anim === 'nod' || anim === 'think')) leanAngle += 0.05;

  ctx.save();
  ctx.translate(opts.px, opts.py);

  // Bóng đổ dưới chân: mềm, đậm ở giữa
  ctx.save();
  const gs = ctx.createRadialGradient(0, 0, 0, 0, 0, u * 0.27);
  gs.addColorStop(0, 'rgba(0, 0, 0, 0.32)');
  gs.addColorStop(0.7, 'rgba(0, 0, 0, 0.14)');
  gs.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gs;
  ctx.beginPath();
  ctx.ellipse(0, 0, u * 0.27, u * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (opts.flipX) {
    ctx.scale(-1, 1);
  }

  ctx.translate(0, bobY);
  ctx.rotate(leanAngle);

  const strokeColor = cfg.strokeColor;
  const lw = Math.max(1.5, u * 0.015) * cfg.strokeWidthFactor;

  // Dimensions relative to u (character total height ~ 1.05 * u)
  const legLen = u * 0.22;
  const hipY = -legLen;
  const torsoH = u * 0.34;
  const torsoW = u * 0.28;
  const shoulderY = hipY - torsoH;
  const headR = u * 0.195 * (isChild ? 1.15 : 1);
  const headCY = shoulderY - headR * 0.92 + headDrop * u;
  // Xoay đầu quanh điểm cổ (gật, nhún vai, nhảy, úp mặt)
  const withHead = (fn: () => void) => {
    if (headTilt === 0) return fn();
    ctx.save();
    ctx.translate(0, shoulderY);
    ctx.rotate(headTilt);
    ctx.translate(0, -shoulderY);
    fn();
    ctx.restore();
  };

  // 1. Back hair (for long hair) & AI back accessories (cape, wings, backpack...)
  withHead(() => {
    ctx.save();
    ctx.translate(-yaw * headR * 0.12, 0);
    if (!back) drawBackHair(ctx, char.hairStyle, char.hairColor, headCY, headR, artStyle);
    ctx.restore();
  });
  drawCharacterCustomLayers(ctx, char.customLayers, 'back', u, t, artStyle);

  // 2. Legs & Shoes (thin cartoon legs like reference screenshot)
  const pantsColor =
    char.pantsColor ||
    (char.outfit === 'ao_ba_ba' ? '#1f2937' : char.outfit === 'robot_body' ? char.outfitColor : shadeHex(char.outfitColor, -0.38));
  const drawLeg = (hipX: number, angle: number, lenMul = 1) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(angle);
    if (lenMul !== 1) ctx.scale(1, lenMul);
    // Ống quần có khối + viền, tối hơn một chút ở mép phải
    const legW = u * 0.068;
    drawStyledRect(ctx, -legW / 2, -u * 0.01, legW, legLen * 0.9, pantsColor, artStyle, 2.2, legW * 0.45);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.fillRect(legW * 0.1, legLen * 0.05, legW * 0.3, legLen * 0.75);

    // Shoe
    drawStyledEllipse(
      ctx,
      u * 0.025,
      legLen * 0.92,
      u * 0.06,
      u * 0.032,
      '#2c221e',
      artStyle,
      2
    );
    ctx.restore();
  };
  drawLeg(-u * 0.075 * (1 - 0.4 * yaw), leftLegAngle);
  drawLeg(u * 0.075 * (1 - 0.15 * yaw), rightLegAngle, frontLegLen);
  const backShoulderX = -torsoW * 0.45 * (1 - 0.3 * yaw);

  // 3. Back Arm
  if (!backArmInFront) drawArm(ctx, backShoulderX, shoulderY + u * 0.05, leftArmAngle, u, char, artStyle, true, undefined, 0, t);

  // 4. Torso / Outfit & AI body accessories (emblem, sash, armor plates...)
  ctx.save();
  if (yaw > 0) ctx.scale(1 - 0.1 * yaw, 1);
  drawOutfit(ctx, char, torsoW, torsoH, shoulderY, hipY, u, artStyle);
  shadeTorso(ctx, char, torsoW, torsoH, shoulderY, hipY, u);
  drawCharacterCustomLayers(ctx, char.customLayers, 'body', u, t, artStyle);
  ctx.restore();

  if (backArmInFront) drawArm(ctx, backShoulderX, shoulderY + u * 0.05, leftArmAngle, u, char, artStyle, true, undefined, 0, t);

  // 5. Front Arm
  if (!frontArmOverHead)
    drawArm(ctx, torsoW * 0.45, shoulderY + u * 0.05, rightArmAngle, u, char, artStyle, false, opts.holding, leanAngle, t);

  withHead(() => {
    // 6. Head & Face (sau lưng: gáy + tóc phủ đầu)
    if (back) {
      drawBackOfHead(ctx, char, headCY, headR, artStyle);
      drawBackHair(ctx, char.hairStyle, char.hairColor, headCY, headR, artStyle);
      drawHeadwear(ctx, char.headwear, char.outfitAccentColor, headCY, headR, u, artStyle);
      drawCharacterCustomLayers(ctx, char.customLayers, 'head', u, t, artStyle);
      return;
    }
    drawHeadAndFace(
      ctx,
      char,
      headCY,
      headR,
      u,
      t,
      emotion,
      opts.mouthOpen ?? 0,
      opts.mouthShape ?? 0,
      artStyle,
      lw,
      yaw
    );

    // 7. Front Hair & Headwear & AI head accessories
    ctx.save();
    ctx.translate(yaw * headR * 0.1, 0);
    drawFrontHair(ctx, char.hairStyle, char.hairColor, headCY, headR, artStyle);
    ctx.translate(-yaw * headR * 0.05, 0);
    drawHeadwear(ctx, char.headwear, char.outfitAccentColor, headCY, headR, u, artStyle);
    ctx.restore();
    drawCharacterCustomLayers(ctx, char.customLayers, 'head', u, t, artStyle);

    // 8. Emotion FX badges (?, !, sweat, sparkle)
    drawEmotionFx(ctx, emotion, headCY, headR, u, t, artStyle);
  });

  if (frontArmOverHead) drawArm(ctx, torsoW * 0.45, shoulderY + u * 0.05, rightArmAngle, u, char, artStyle, false, undefined, 0, t);

  ctx.restore();

  // Bounding box in pixel space for interactive selection
  const bw = u * 0.56;
  const bh = u * 1.18;
  const bx = opts.px - bw / 2;
  const by = opts.py - bh;

  if (opts.isSelected) {
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.setLineDash([]);
    // Corner handles
    const hs = 8;
    ctx.fillStyle = '#f59e0b';
    for (const [cx, cy] of [
      [bx, by],
      [bx + bw, by],
      [bx, by + bh],
      [bx + bw, by + bh],
    ]) {
      ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
    }
    ctx.restore();
  }

  // Vị trí bàn tay trên khung hình (để nối dây, đặt đồ vật…)
  const armLen = u * 0.23;
  const handAt = (sx: number, angle: number, isLeft: boolean) => {
    const hx = isLeft ? -armLen * 0.25 : armLen * 0.25;
    const hy = armLen;
    const ax = sx + hx * Math.cos(angle) - hy * Math.sin(angle);
    const ay = shoulderY + u * 0.05 + hx * Math.sin(angle) + hy * Math.cos(angle);
    const bx2 = ax * Math.cos(leanAngle) - ay * Math.sin(leanAngle);
    const by2 = ax * Math.sin(leanAngle) + ay * Math.cos(leanAngle) + bobY;
    return { x: opts.px + (opts.flipX ? -bx2 : bx2), y: opts.py + by2 };
  };
  const hands: CharacterHands = {
    front: handAt(torsoW * 0.45, rightArmAngle, false),
    back: handAt(-torsoW * 0.45, leftArmAngle, true),
  };

  return { bounds: { x: bx, y: by, w: bw, h: bh }, hands };
}

function drawArm(
  ctx: CanvasCtx2D,
  sx: number,
  sy: number,
  angle: number,
  u: number,
  char: CharacterDef,
  artStyle: ArtStyle,
  isLeft: boolean,
  holding?: HeldItemId,
  bodyLean = 0,
  t = 0
) {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  const armLen = u * 0.23;
  const hx = isLeft ? -armLen * 0.25 : armLen * 0.25;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);

  // Tay áo có khối: ống viền đậm, lõi màu áo, cổ tay hơi thon
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(hx * 0.92, armLen * 0.9);
  ctx.strokeStyle = cfg.strokeColor;
  ctx.lineWidth = u * 0.074;
  ctx.stroke();
  ctx.strokeStyle = char.gender === 'robot' ? char.outfitAccentColor : char.outfitColor;
  ctx.lineWidth = Math.max(1, u * 0.074 - Math.max(2.4, u * 0.014) * cfg.strokeWidthFactor * 1.4);
  ctx.stroke();
  // Mặt dưới tay áo tối hơn
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.lineWidth = u * 0.022;
  ctx.beginPath();
  ctx.moveTo(u * 0.016, armLen * 0.12);
  ctx.lineTo(hx * 0.92 + u * 0.016, armLen * 0.86);
  ctx.stroke();

  // Hand
  // Đồ vật nằm sau bàn tay (tay nắm lấy), dựng thẳng theo khung hình
  if (holding && holding !== 'rope') {
    ctx.save();
    ctx.translate(hx, armLen);
    ctx.rotate(-(angle + bodyLean) + 0.08);
    drawHeldItem(ctx, holding, u, t, artStyle, char.outfitAccentColor);
    ctx.restore();
  }
  drawStyledCircle(ctx, hx, armLen, u * 0.043, char.skinColor, artStyle, 2.5);
  ctx.restore();
}

/** Bóng trên thân: dưới cằm và nửa phải */
function shadeTorso(ctx: CanvasCtx2D, char: CharacterDef, torsoW: number, torsoH: number, shoulderY: number, hipY: number, u: number) {
  if (char.outfit === 'robot_body') return;
  const x = -torsoW / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + torsoW * 0.12, shoulderY);
  ctx.lineTo(-x - torsoW * 0.12, shoulderY);
  ctx.lineTo(-x + torsoW * 0.08, hipY);
  ctx.lineTo(x - torsoW * 0.08, hipY);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(20, 10, 30, 0.13)';
  ctx.beginPath();
  ctx.moveTo(torsoW * 0.16, shoulderY - 2);
  ctx.quadraticCurveTo(torsoW * 0.08, (shoulderY + hipY) / 2, torsoW * 0.22, hipY + 2);
  ctx.lineTo(torsoW, hipY + 2);
  ctx.lineTo(torsoW, shoulderY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 10, 30, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, shoulderY, torsoW * 0.32, u * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOutfit(
  ctx: CanvasCtx2D,
  char: CharacterDef,
  torsoW: number,
  torsoH: number,
  shoulderY: number,
  hipY: number,
  u: number,
  artStyle: ArtStyle
) {
  const x = -torsoW / 2;
  const outfit: OutfitId = char.outfit;

  if (outfit === 'robot_body') {
    drawStyledRect(ctx, x, shoulderY, torsoW, torsoH, char.outfitColor, artStyle, 3, u * 0.05);
    // Glowing core screen
    drawStyledRect(
      ctx,
      -torsoW * 0.3,
      shoulderY + torsoH * 0.22,
      torsoW * 0.6,
      torsoH * 0.42,
      '#0f172a',
      artStyle,
      2,
      u * 0.03
    );
    drawStyledCircle(ctx, 0, shoulderY + torsoH * 0.43, u * 0.04, char.outfitAccentColor, artStyle, 1.5);
    return;
  }

  // Main tunic/shirt body (trapezoid rounded)
  const cfg = ART_STYLE_CONFIGS[artStyle];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + torsoW * 0.12, shoulderY);
  ctx.lineTo(-x - torsoW * 0.12, shoulderY);
  ctx.lineTo(-x + torsoW * 0.08, hipY);
  ctx.lineTo(x - torsoW * 0.08, hipY);
  ctx.closePath();
  ctx.fillStyle = char.outfitColor;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, u * 0.015) * cfg.strokeWidthFactor;
  ctx.strokeStyle = cfg.strokeColor;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (outfit === 'ao_ba_ba') {
    // Center button placket & pocket
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + u * 0.03);
    ctx.lineTo(0, hipY - u * 0.03);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      drawStyledCircle(
        ctx,
        u * 0.02,
        shoulderY + torsoH * (0.26 + i * 0.2),
        u * 0.012,
        char.outfitAccentColor,
        artStyle,
        1
      );
    }
    drawStyledRect(
      ctx,
      torsoW * 0.1,
      shoulderY + torsoH * 0.5,
      torsoW * 0.26,
      torsoH * 0.26,
      char.outfitAccentColor,
      artStyle,
      1.8,
      3
    );
  } else if (outfit === 'long_bao' || outfit === 'ao_quan') {
    // Diagonal royal/mandarin collar + jade belt + chest emblem
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.18, shoulderY);
    ctx.lineTo(0, shoulderY + torsoH * 0.32);
    ctx.lineTo(torsoW * 0.18, shoulderY);
    ctx.strokeStyle = char.outfitAccentColor;
    ctx.lineWidth = Math.max(2, u * 0.02);
    ctx.stroke();

    // Belt
    drawStyledRect(
      ctx,
      x,
      hipY - torsoH * 0.35,
      torsoW,
      torsoH * 0.14,
      char.outfitAccentColor,
      artStyle,
      2,
      3
    );
    // Chest square (bổ tử)
    drawStyledRect(
      ctx,
      -torsoW * 0.2,
      shoulderY + torsoH * 0.28,
      torsoW * 0.4,
      torsoH * 0.26,
      char.outfitAccentColor,
      artStyle,
      1.8,
      4
    );
  } else if (outfit === 'ao_giap') {
    // Armor plates
    for (let r = 0; r < 3; r++) {
      drawStyledRect(
        ctx,
        -torsoW * 0.38,
        shoulderY + torsoH * (0.12 + r * 0.22),
        torsoW * 0.76,
        torsoH * 0.18,
        char.outfitAccentColor,
        artStyle,
        2,
        4
      );
    }
  } else if (outfit === 'vest' || outfit === 'blouse') {
    // White inner shirt V + Tie or Stethoscope
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.18, shoulderY);
    ctx.lineTo(0, shoulderY + torsoH * 0.48);
    ctx.lineTo(torsoW * 0.18, shoulderY);
    ctx.closePath();
    ctx.fillStyle = outfit === 'blouse' ? '#38bdf8' : '#f8fafc';
    ctx.fill();
    ctx.stroke();

    if (outfit === 'vest') {
      // Tie
      ctx.beginPath();
      ctx.moveTo(-u * 0.015, shoulderY + u * 0.02);
      ctx.lineTo(u * 0.015, shoulderY + u * 0.02);
      ctx.lineTo(u * 0.025, shoulderY + torsoH * 0.44);
      ctx.lineTo(0, shoulderY + torsoH * 0.52);
      ctx.lineTo(-u * 0.025, shoulderY + torsoH * 0.44);
      ctx.closePath();
      ctx.fillStyle = char.outfitAccentColor;
      ctx.fill();
      ctx.stroke();
    }
  } else if (outfit === 'toga') {
    // Diagonal sash
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.35, shoulderY);
    ctx.lineTo(torsoW * 0.45, hipY);
    ctx.lineTo(torsoW * 0.18, hipY);
    ctx.lineTo(-torsoW * 0.45, shoulderY + torsoH * 0.2);
    ctx.closePath();
    ctx.fillStyle = char.outfitAccentColor;
    ctx.fill();
    ctx.stroke();
  } else if (outfit === 'hoodie') {
    drawRoundedRectPath(ctx, -torsoW * 0.25, shoulderY + torsoH * 0.58, torsoW * 0.5, torsoH * 0.28, 6);
    ctx.fillStyle = char.outfitAccentColor;
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/** Đầu nhìn từ phía sau: hai tai, da gáy, tóc phủ kín phần trên (trừ người hói) */
function drawBackOfHead(ctx: CanvasCtx2D, char: CharacterDef, headCY: number, headR: number, artStyle: ArtStyle) {
  if (char.gender !== 'robot') {
    drawStyledCircle(ctx, -headR * 0.96, headCY + headR * 0.08, headR * 0.18, char.skinColor, artStyle, 2.5);
    drawStyledCircle(ctx, headR * 0.96, headCY + headR * 0.08, headR * 0.18, char.skinColor, artStyle, 2.5);
  }
  drawStyledCircle(ctx, 0, headCY, headR, char.gender === 'robot' ? char.outfitAccentColor : char.skinColor, artStyle, 3);
  // Hói thật (không đội gì) thì chỉ đánh bóng gáy; có mũ thì vẫn thấy tóc dưới vành mũ
  if ((char.hairStyle === 'bald' && (!char.headwear || char.headwear === 'none')) || char.gender === 'robot') {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.ellipse(0, headCY + headR * 0.55, headR * 0.7, headR * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Tóc phủ từ đỉnh xuống gần gáy, mép dưới hơi cong
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, headCY, headR * 0.97, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = char.hairColor;
  ctx.beginPath();
  ctx.moveTo(-headR * 1.1, headCY + headR * 0.42);
  ctx.quadraticCurveTo(0, headCY + headR * 0.7, headR * 1.1, headCY + headR * 0.42);
  ctx.lineTo(headR * 1.1, headCY - headR * 1.2);
  ctx.lineTo(-headR * 1.1, headCY - headR * 1.2);
  ctx.closePath();
  ctx.fill();
  // Vệt sáng trên tóc
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(-headR * 0.3, headCY - headR * 0.5, headR * 0.35, headR * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeadAndFace(
  ctx: CanvasCtx2D,
  char: CharacterDef,
  headCY: number,
  headR: number,
  u: number,
  t: number,
  emotion: EmotionId,
  mouthOpen: number,
  mouthShape: number,
  artStyle: ArtStyle,
  lw: number,
  yaw = 0
) {
  const cfg = ART_STYLE_CONFIGS[artStyle];

  // Ears (xoay 3/4: tai phía sau dịch vào trong, tai phía trước khuất sau má)
  if (char.gender !== 'robot') {
    drawStyledCircle(ctx, -headR * (0.96 - 0.22 * yaw), headCY + headR * 0.08, headR * 0.18, char.skinColor, artStyle, 2.5);
    if (yaw < 0.3) drawStyledCircle(ctx, headR * 0.96, headCY + headR * 0.08, headR * 0.18, char.skinColor, artStyle, 2.5);
  } else {
    // Robot antennas/ears
    drawStyledRect(ctx, -headR * 1.1, headCY - headR * 0.12, headR * 0.18, headR * 0.3, char.outfitAccentColor, artStyle, 2, 4);
    drawStyledRect(ctx, headR * 0.92, headCY - headR * 0.12, headR * 0.18, headR * 0.3, char.outfitAccentColor, artStyle, 2, 4);
  }

  // Head circle / rounded square for robot
  if (char.gender === 'robot') {
    drawStyledRect(
      ctx,
      -headR * 0.98,
      headCY - headR * 0.9,
      headR * 1.96,
      headR * 1.75,
      char.skinColor,
      artStyle,
      3,
      headR * 0.35
    );
    // Visor
    drawStyledRect(
      ctx,
      -headR * 0.78,
      headCY - headR * 0.42,
      headR * 1.56,
      headR * 0.65,
      '#0f172a',
      artStyle,
      2,
      headR * 0.22
    );
  } else {
    drawStyledCircle(ctx, 0, headCY, headR, char.skinColor, artStyle, 3);
    shadeCircle(ctx, 0, headCY, headR, 0.12);
    // Bóng dưới vành mũ / nón đổ xuống trán
    if (char.headwear !== 'none' && char.headwear !== 'tai_nghe' && char.headwear !== 'vong_nguyet_que') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, headCY, headR * 0.97, 0, Math.PI * 2);
      ctx.clip();
      const bg = ctx.createLinearGradient(0, headCY - headR, 0, headCY - headR * 0.25);
      bg.addColorStop(0, 'rgba(40, 20, 30, 0.3)');
      bg.addColorStop(1, 'rgba(40, 20, 30, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(-headR, headCY - headR, headR * 2, headR * 0.8);
      ctx.restore();
    }
  }

  // 2.5D: má phía xa tối hơn, cả khuôn mặt dịch về phía quay và hẹp lại
  if (yaw > 0.02 && char.gender !== 'robot') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, headCY, headR * 0.99, 0, Math.PI * 2);
    ctx.clip();
    const sg = ctx.createLinearGradient(-headR, 0, headR * 0.1, 0);
    sg.addColorStop(0, `rgba(60, 30, 40, ${(0.26 * yaw).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(60, 30, 40, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(-headR, headCY - headR, headR * 1.1, headR * 2);
    // vệt sáng mép má phía trước
    const hg = ctx.createLinearGradient(headR * 0.55, 0, headR, 0);
    hg.addColorStop(0, 'rgba(255, 245, 230, 0)');
    hg.addColorStop(1, `rgba(255, 245, 230, ${(0.22 * yaw).toFixed(3)})`);
    ctx.fillStyle = hg;
    ctx.fillRect(headR * 0.55, headCY - headR, headR * 0.45, headR * 2);
    ctx.restore();
  }
  ctx.save();
  if (yaw > 0) {
    ctx.translate(yaw * headR * 0.36, 0);
    ctx.scale(1 - 0.24 * yaw, 1);
  }

  // Cheek blush
  if (char.cheekBlush && char.gender !== 'robot') {
    ctx.save();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.5, headCY + headR * 0.22, headR * 0.16, headR * 0.09, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.5, headCY + headR * 0.22, headR * 0.16, headR * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Natural blinking every ~3.4s
  const blinkPhase = (t + (char.name.length * 0.7)) % 3.4;
  const isBlinking = blinkPhase > 3.22;

  const eyeY = headCY - headR * 0.08;
  const eyeX = headR * 0.35;
  const eyeR = headR * (emotion === 'surprised' ? 0.14 : 0.11);

  for (const dir of [-1, 1]) {
    const ex = dir * eyeX;
    if (char.gender === 'robot') {
      ctx.save();
      ctx.fillStyle = emotion === 'angry' ? '#ef4444' : '#38bdf8';
      if (isBlinking) {
        ctx.fillRect(ex - eyeR, eyeY, eyeR * 2, 3);
      } else {
        ctx.beginPath();
        ctx.arc(ex, eyeY, eyeR * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
    ctx.save();
    if (dir < 0 && yaw > 0) {
      // Mắt phía xa hẹp lại theo phối cảnh
      ctx.translate(ex, eyeY);
      ctx.scale(1 - 0.35 * yaw, 1);
      ctx.translate(-ex, -eyeY);
    }

    if (isBlinking || emotion === 'happy') {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = cfg.strokeColor;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      if (emotion === 'happy' && !isBlinking) {
        ctx.arc(ex, eyeY + eyeR * 0.2, eyeR * 1.1, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.moveTo(ex - eyeR, eyeY);
        ctx.lineTo(ex + eyeR, eyeY);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      // White sclera + dark pupil + tiny shine
      drawStyledCircle(ctx, ex, eyeY, eyeR * 1.2, '#ffffff', artStyle, 1.5);
      drawStyledCircle(ctx, ex + headR * 0.02, eyeY, eyeR * 0.65, '#1e1b18', artStyle, 0);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - eyeR * 0.15, eyeY - eyeR * 0.2, eyeR * 0.22, 0, Math.PI * 2);
      ctx.fill();
      if (emotion === 'determined' || emotion === 'angry') {
        // Mí trên hạ xuống: ánh mắt gồng / gắt
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ex - eyeR * 1.35, eyeY - eyeR * 1.4);
        ctx.lineTo(ex + eyeR * 1.35, eyeY - eyeR * 1.4);
        ctx.lineTo(ex + eyeR * 1.35, eyeY - eyeR * (dir > 0 ? 0.75 : 0.05));
        ctx.lineTo(ex - eyeR * 1.35, eyeY - eyeR * (dir > 0 ? 0.05 : 0.75));
        ctx.closePath();
        ctx.fillStyle = char.skinColor;
        ctx.fill();
        ctx.strokeStyle = cfg.strokeColor;
        ctx.lineWidth = lw * 0.9;
        ctx.beginPath();
        ctx.moveTo(ex - eyeR * 1.2, eyeY - eyeR * (dir > 0 ? 0.05 : 0.75));
        ctx.lineTo(ex + eyeR * 1.2, eyeY - eyeR * (dir > 0 ? 0.75 : 0.05));
        ctx.stroke();
        ctx.restore();
      }
    }

    // Eyebrows based on emotion
    ctx.save();
    ctx.strokeStyle = cfg.strokeColor;
    ctx.lineWidth = lw * 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const browY = eyeY - headR * 0.22;
    if (emotion === 'angry' || emotion === 'determined') {
      ctx.moveTo(ex - eyeR, browY - dir * headR * 0.06);
      ctx.lineTo(ex + eyeR, browY + dir * headR * 0.09);
    } else if (emotion === 'sad' || emotion === 'worried') {
      ctx.moveTo(ex - eyeR, browY + dir * headR * 0.08);
      ctx.lineTo(ex + eyeR, browY - dir * headR * 0.05);
    } else if (emotion === 'surprised' || emotion === 'thinking') {
      ctx.moveTo(ex - eyeR, browY - headR * 0.05);
      ctx.quadraticCurveTo(ex, browY - headR * 0.14, ex + eyeR, browY - headR * 0.05);
    } else {
      ctx.moveTo(ex - eyeR * 0.9, browY);
      ctx.lineTo(ex + eyeR * 0.9, browY);
    }
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // Glasses
  if (char.glasses) {
    ctx.save();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(2, u * 0.012);
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, headR * 0.23, 0, Math.PI * 2);
    ctx.moveTo(-eyeX + headR * 0.23, eyeY);
    ctx.lineTo(eyeX - headR * 0.23, eyeY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, headR * 0.23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Nose
  if (char.gender !== 'robot') {
    ctx.save();
    ctx.strokeStyle = cfg.strokeColor;
    ctx.lineWidth = lw * 0.75;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(yaw * headR * 0.05, headCY + headR * 0.02);
    ctx.lineTo(headR * (0.06 + 0.13 * yaw), headCY + headR * 0.16);
    if (yaw > 0.25) ctx.lineTo(headR * 0.02, headCY + headR * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  // Beard / Mustache
  if (char.beard !== 'none' && char.gender !== 'robot') {
    ctx.save();
    ctx.fillStyle = char.hairColor;
    ctx.strokeStyle = cfg.strokeColor;
    ctx.lineWidth = lw * 0.8;
    if (char.beard === 'mustache' || char.beard === 'full') {
      ctx.beginPath();
      ctx.ellipse(-headR * 0.14, headCY + headR * 0.32, headR * 0.16, headR * 0.06, -0.2, 0, Math.PI * 2);
      ctx.ellipse(headR * 0.14, headCY + headR * 0.32, headR * 0.16, headR * 0.06, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (char.beard === 'goatee') {
      ctx.beginPath();
      ctx.moveTo(-headR * 0.15, headCY + headR * 0.68);
      ctx.lineTo(headR * 0.15, headCY + headR * 0.68);
      ctx.lineTo(0, headCY + headR * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (char.beard === 'full') {
      ctx.beginPath();
      ctx.arc(0, headCY + headR * 0.42, headR * 0.68, 0.15, Math.PI - 0.15);
      ctx.lineTo(0, headCY + headR * 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Mouth (6-viseme lip-sync + emotion fallback)
  const mouthY = headCY + headR * 0.45;
  let seed = 0;
  for (let i = 0; i < char.id.length; i++) seed = (seed * 31 + char.id.charCodeAt(i)) | 0;
  drawFaceDetails(ctx, char, { headCY, headR, eyeX, eyeY, eyeR, mouthY }, lw, artStyle, seed);
  ctx.save();
  ctx.strokeStyle = cfg.strokeColor;
  ctx.lineWidth = lw * 0.85;
  ctx.lineCap = 'round';
  if (mouthOpen > 0.08) {
    // 6 khẩu hình (viseme) tiếng Việt:
    // 0: A/Ă/Â (mở rộng), 1: O/Ô/Ơ (tròn lớn), 2: U/Ư (tròn nhỏ chu môi),
    // 3: E/Ê/I/Y (ngang rộng), 4: M/B/P (khép môi hẹp), 5: trung tính
    const viseme = ((mouthShape % 6) + 6) % 6;
    if (viseme === 4) {
      ctx.beginPath();
      ctx.moveTo(-headR * 0.19, mouthY);
      ctx.quadraticCurveTo(0, mouthY + headR * 0.03, headR * 0.19, mouthY);
      ctx.stroke();
    } else {
      let mw = headR * 0.2;
      let mh = headR * (0.08 + mouthOpen * 0.16);
      if (viseme === 0) {
        mw = headR * 0.24;
        mh = headR * (0.12 + mouthOpen * 0.2);
      } else if (viseme === 1) {
        mw = headR * 0.16;
        mh = headR * (0.13 + mouthOpen * 0.17);
      } else if (viseme === 2) {
        mw = headR * 0.11;
        mh = headR * (0.09 + mouthOpen * 0.11);
      } else if (viseme === 3) {
        mw = headR * 0.26;
        mh = headR * (0.06 + mouthOpen * 0.1);
      }
      ctx.beginPath();
      ctx.ellipse(0, mouthY, mw, mh, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7f1d1d';
      ctx.fill();
      ctx.stroke();
      if ((viseme === 0 || viseme === 3) && mh > headR * 0.11) {
        ctx.beginPath();
        ctx.rect(-mw * 0.65, mouthY - mh * 0.82, mw * 1.3, mh * 0.34);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      if (mouthOpen > 0.35 && viseme !== 2) {
        ctx.beginPath();
        ctx.ellipse(0, mouthY + mh * 0.45, mw * 0.55, mh * 0.35, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#fb7185';
        ctx.fill();
      }
    }
  } else {
    ctx.beginPath();
    if (emotion === 'happy' || emotion === 'smug') {
      ctx.arc(0, mouthY - headR * 0.06, headR * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
    } else if (emotion === 'determined') {
      // Nghiến răng
      drawStyledRect(ctx, -headR * 0.2, mouthY - headR * 0.07, headR * 0.4, headR * 0.15, '#ffffff', artStyle, 2, headR * 0.05);
      ctx.moveTo(-headR * 0.18, mouthY + headR * 0.005);
      ctx.lineTo(headR * 0.18, mouthY + headR * 0.005);
      for (const k of [-0.09, 0, 0.09]) {
        ctx.moveTo(headR * k, mouthY - headR * 0.06);
        ctx.lineTo(headR * k, mouthY + headR * 0.07);
      }
    } else if (emotion === 'surprised') {
      ctx.ellipse(0, mouthY, headR * 0.11, headR * 0.15, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7f1d1d';
      ctx.fill();
    } else if (emotion === 'sad' || emotion === 'worried' || emotion === 'angry') {
      ctx.arc(0, mouthY + headR * 0.18, headR * 0.2, 1.15 * Math.PI, 1.85 * Math.PI);
    } else {
      ctx.moveTo(-headR * 0.16, mouthY);
      ctx.quadraticCurveTo(0, mouthY + headR * 0.05, headR * 0.16, mouthY);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawBackHair(
  ctx: CanvasCtx2D,
  style: HairStyleId,
  color: string,
  headCY: number,
  headR: number,
  artStyle: ArtStyle
) {
  if (style === 'long') {
    drawStyledRect(
      ctx,
      -headR * 1.05,
      headCY - headR * 0.2,
      headR * 2.1,
      headR * 1.9,
      color,
      artStyle,
      3,
      headR * 0.6
    );
  } else if (style === 'bob') {
    drawStyledCircle(ctx, 0, headCY + headR * 0.15, headR * 1.12, color, artStyle, 3);
  } else if (style === 'bun_old') {
    drawStyledCircle(ctx, 0, headCY - headR * 1.08, headR * 0.42, color, artStyle, 3);
  } else if (style === 'ponytail') {
    drawStyledEllipse(ctx, -headR * 0.9, headCY + headR * 0.2, headR * 0.32, headR * 0.75, color, artStyle, 3);
  }
}

function drawFrontHair(
  ctx: CanvasCtx2D,
  style: HairStyleId,
  color: string,
  headCY: number,
  headR: number,
  artStyle: ArtStyle
) {
  if (style === 'bald') return;
  const cfg = ART_STYLE_CONFIGS[artStyle];
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = cfg.strokeColor;
  ctx.lineWidth = Math.max(1.5, headR * 0.07) * cfg.strokeWidthFactor;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  if (style === 'spiky') {
    ctx.arc(0, headCY, headR * 1.02, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(headR * 0.6, headCY - headR * 0.55);
    ctx.lineTo(headR * 0.25, headCY - headR * 0.9);
    ctx.lineTo(0, headCY - headR * 0.45);
    ctx.lineTo(-headR * 0.35, headCY - headR * 0.85);
    ctx.lineTo(-headR * 0.7, headCY - headR * 0.5);
    ctx.closePath();
  } else if (style === 'side_part') {
    ctx.arc(0, headCY - headR * 0.05, headR * 1.04, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(headR * 0.3, headCY - headR * 0.35, -headR * 0.95, headCY - headR * 0.2);
    ctx.closePath();
  } else {
    // Classic neat bangs (matches reference screenshot)
    ctx.arc(0, headCY - headR * 0.06, headR * 1.03, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(headR * 0.45, headCY - headR * 0.45, 0, headCY - headR * 0.45);
    ctx.quadraticCurveTo(-headR * 0.45, headCY - headR * 0.45, -headR * 0.98, headCY - headR * 0.25);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHeadwear(
  ctx: CanvasCtx2D,
  headwear: HeadwearId,
  accent: string,
  headCY: number,
  headR: number,
  u: number,
  artStyle: ArtStyle
) {
  if (headwear === 'none') return;
  const cfg = ART_STYLE_CONFIGS[artStyle];
  ctx.save();
  ctx.strokeStyle = cfg.strokeColor;
  ctx.lineWidth = Math.max(2, u * 0.015) * cfg.strokeWidthFactor;
  ctx.lineJoin = 'round';

  if (headwear === 'non_la') {
    // Vietnamese conical hat (Nón lá) like reference screenshot
    ctx.beginPath();
    ctx.moveTo(0, headCY - headR * 1.85);
    ctx.lineTo(headR * 1.75, headCY - headR * 0.42);
    ctx.quadraticCurveTo(0, headCY - headR * 0.25, -headR * 1.75, headCY - headR * 0.42);
    ctx.closePath();
    ctx.fillStyle = '#e7c98f';
    ctx.fill();
    ctx.stroke();

    // Rib lines on conical hat
    ctx.beginPath();
    ctx.moveTo(-headR * 1.15, headCY - headR * 0.85);
    ctx.quadraticCurveTo(0, headCY - headR * 0.72, headR * 1.15, headCY - headR * 0.85);
    ctx.moveTo(-headR * 0.65, headCY - headR * 1.25);
    ctx.quadraticCurveTo(0, headCY - headR * 1.16, headR * 0.65, headCY - headR * 1.25);
    ctx.strokeStyle = 'rgba(120, 82, 42, 0.45)';
    ctx.stroke();
  } else if (headwear === 'mu_vua') {
    // Royal crown / Mũ bình thiên
    drawStyledRect(ctx, -headR * 0.9, headCY - headR * 1.35, headR * 1.8, headR * 0.55, '#1e293b', artStyle, 3, 6);
    drawStyledRect(ctx, -headR * 1.35, headCY - headR * 1.5, headR * 2.7, headR * 0.2, '#eab308', artStyle, 2.5, 4);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * headR * 0.48, headCY - headR * 1.3);
      ctx.lineTo(i * headR * 0.48, headCY - headR * 0.85);
      ctx.stroke();
      drawStyledCircle(ctx, i * headR * 0.48, headCY - headR * 0.85, headR * 0.07, '#ef4444', artStyle, 1.2);
    }
  } else if (headwear === 'mu_quan') {
    // Mandarin hat with wings
    drawStyledRect(ctx, -headR * 0.85, headCY - headR * 1.35, headR * 1.7, headR * 0.6, '#1e293b', artStyle, 3, 8);
    drawStyledEllipse(ctx, -headR * 1.28, headCY - headR * 1.0, headR * 0.55, headR * 0.14, '#334155', artStyle, 2);
    drawStyledEllipse(ctx, headR * 1.28, headCY - headR * 1.0, headR * 0.55, headR * 0.14, '#334155', artStyle, 2);
  } else if (headwear === 'khan_xep') {
    drawStyledRect(ctx, -headR * 0.96, headCY - headR * 1.18, headR * 1.92, headR * 0.48, '#1e293b', artStyle, 3, 10);
    ctx.beginPath();
    ctx.moveTo(-headR * 0.85, headCY - headR * 0.94);
    ctx.lineTo(headR * 0.85, headCY - headR * 0.94);
    ctx.strokeStyle = '#64748b';
    ctx.stroke();
  } else if (headwear === 'mu_linh') {
    ctx.beginPath();
    ctx.arc(0, headCY - headR * 0.65, headR * 1.05, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
    ctx.stroke();
    drawStyledCircle(ctx, 0, headCY - headR * 1.78, headR * 0.18, '#dc2626', artStyle, 2);
  } else if (headwear === 'mu_tham_tu') {
    drawStyledRect(ctx, -headR * 1.3, headCY - headR * 0.8, headR * 2.6, headR * 0.22, '#78350f', artStyle, 2.5, 6);
    drawStyledRect(ctx, -headR * 0.82, headCY - headR * 1.38, headR * 1.64, headR * 0.6, '#92400e', artStyle, 3, 10);
  } else if (headwear === 'mu_phi_hanh_gia') {
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(4, u * 0.025);
    ctx.beginPath();
    ctx.arc(0, headCY, headR * 1.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.2)';
    ctx.fill();
    ctx.restore();
  } else if (headwear === 'tai_nghe') {
    ctx.beginPath();
    ctx.arc(0, headCY, headR * 1.1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(4, u * 0.025);
    ctx.stroke();
    drawStyledRect(ctx, -headR * 1.15, headCY - headR * 0.25, headR * 0.22, headR * 0.55, accent, artStyle, 2, 6);
    drawStyledRect(ctx, headR * 0.93, headCY - headR * 0.25, headR * 0.22, headR * 0.55, accent, artStyle, 2, 6);
  } else if (headwear === 'mu_tuong') {
    // Mũ trụ tướng quân: chóp nhọn, vành che tai, chỏm lông đỏ
    ctx.beginPath();
    ctx.moveTo(-headR * 1.08, headCY - headR * 0.55);
    ctx.quadraticCurveTo(-headR * 1.05, headCY - headR * 1.45, 0, headCY - headR * 1.62);
    ctx.quadraticCurveTo(headR * 1.05, headCY - headR * 1.45, headR * 1.08, headCY - headR * 0.55);
    ctx.closePath();
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.stroke();
    drawStyledRect(ctx, -headR * 1.18, headCY - headR * 0.72, headR * 2.36, headR * 0.2, '#facc15', artStyle, 2, 4);
    drawStyledRect(ctx, -headR * 0.05, headCY - headR * 1.95, headR * 0.1, headR * 0.36, '#facc15', artStyle, 1.5, 2);
    ctx.beginPath();
    ctx.moveTo(0, headCY - headR * 1.9);
    ctx.quadraticCurveTo(headR * 0.55, headCY - headR * 2.35, headR * 0.35, headCY - headR * 1.6);
    ctx.quadraticCurveTo(headR * 0.25, headCY - headR * 1.95, 0, headCY - headR * 1.9);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.stroke();
  } else if (headwear === 'mu_thanh') {
    // Mũ nhà Thanh: vành tròn hất lên, chóp tua đỏ, nút trên đỉnh
    ctx.beginPath();
    ctx.ellipse(0, headCY - headR * 0.82, headR * 1.25, headR * 0.3, 0, Math.PI, 0);
    ctx.lineTo(headR * 1.25, headCY - headR * 0.72);
    ctx.ellipse(0, headCY - headR * 0.72, headR * 1.25, headR * 0.16, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-headR * 0.78, headCY - headR * 0.95);
    ctx.quadraticCurveTo(0, headCY - headR * 1.75, headR * 0.78, headCY - headR * 0.95);
    ctx.closePath();
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.stroke();
    drawStyledCircle(ctx, 0, headCY - headR * 1.45, headR * 0.13, accent, artStyle, 1.5);
  } else if (headwear === 'khan_vanh') {
    // Khăn vấn tròn quanh đầu (phụ nữ / dân làng)
    ctx.beginPath();
    ctx.ellipse(0, headCY - headR * 0.78, headR * 1.08, headR * 0.42, 0, Math.PI, 0);
    ctx.ellipse(0, headCY - headR * 0.78, headR * 1.08, headR * 0.2, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(i * headR * 0.38 - headR * 0.15, headCY - headR * 1.08);
      ctx.lineTo(i * headR * 0.38 + headR * 0.12, headCY - headR * 0.62);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.stroke();
  } else if (headwear === 'mu_su_than') {
    // Mũ sứ thần: mũ cao có dải buông hai bên
    drawStyledRect(ctx, -headR * 0.7, headCY - headR * 1.75, headR * 1.4, headR * 1.0, '#0f172a', artStyle, 3, 6);
    drawStyledRect(ctx, -headR * 0.95, headCY - headR * 0.88, headR * 1.9, headR * 0.2, accent, artStyle, 2, 4);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * headR * 0.9, headCY - headR * 0.8);
      ctx.quadraticCurveTo(side * headR * 1.35, headCY - headR * 0.2, side * headR * 1.2, headCY + headR * 0.45);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(3, u * 0.018);
      ctx.stroke();
    }
  } else if (headwear === 'vong_nguyet_que') {
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = Math.max(3, u * 0.02);
    ctx.beginPath();
    ctx.arc(0, headCY - headR * 0.2, headR * 1.02, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEmotionFx(
  ctx: CanvasCtx2D,
  emotion: EmotionId,
  headCY: number,
  headR: number,
  u: number,
  t: number,
  artStyle: ArtStyle
) {
  if (emotion === 'thinking') {
    ctx.save();
    ctx.font = getFontString(u * 0.16, '800', artStyle);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 3;
    const fy = headCY - headR * 1.35 + Math.sin(t * 4) * u * 0.02;
    ctx.strokeText('?', headR * 0.95, fy);
    ctx.fillText('?', headR * 0.95, fy);
    ctx.restore();
  } else if (emotion === 'surprised') {
    ctx.save();
    ctx.font = getFontString(u * 0.18, '800', artStyle);
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 3;
    const fy = headCY - headR * 1.35;
    ctx.strokeText('!', headR * 0.95, fy);
    ctx.fillText('!', headR * 0.95, fy);
    ctx.restore();
  } else if (emotion === 'worried') {
    // Sweat drop
    drawStyledCircle(ctx, headR * 0.82, headCY - headR * 0.35 + (t % 1) * u * 0.03, u * 0.028, '#38bdf8', artStyle, 1.5);
  } else if (emotion === 'angry') {
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(2, u * 0.012);
    const vx = headR * 0.62;
    const vy = headCY - headR * 0.58;
    ctx.beginPath();
    ctx.moveTo(vx - 6, vy - 2);
    ctx.lineTo(vx - 2, vy - 6);
    ctx.moveTo(vx + 6, vy - 2);
    ctx.lineTo(vx + 2, vy - 6);
    ctx.stroke();
    ctx.restore();
  }
}
