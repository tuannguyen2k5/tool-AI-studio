/**
 * Chấm bối cảnh AI vẽ trước khi nhận: đủ chi tiết, có chiều sâu, chừa chỗ cho nhân vật, màu không bệt.
 * Điểm thấp → AI được yêu cầu vẽ lại 1 lần kèm danh sách lỗi cụ thể (server: aiService).
 */
import type { CustomBackgroundSpec, VectorDrawOp } from '../types.js';

export const BG_QUALITY_PASS = 65;

/** Vùng diễn của nhân vật (tọa độ chuẩn hóa) */
const STAGE = { x0: 0.3, x1: 0.7, y0: 0.45, y1: 0.95 };

export function layerDepth(op: VectorDrawOp): 'far' | 'mid' | 'near' {
  return op.depth ?? (op.motif === 'mountain_range' || op.motif === 'cloud' ? 'far' : 'mid');
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return 0.4;
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** Khung bao gần đúng của một lớp (chuẩn hóa 0..1) */
function bbox(op: VectorDrawOp): { x0: number; y0: number; x1: number; y1: number } | null {
  const x = op.x ?? 0.5;
  const y = op.y ?? 0.5;
  switch (op.op) {
    case 'motif': {
      const w = op.w ?? 0.25;
      const h = op.h ?? 0.25;
      return { x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y + h * 0.1 };
    }
    case 'rect':
      return { x0: x, x1: x + (op.w ?? 0.15), y0: y, y1: y + (op.h ?? 0.15) };
    case 'circle': {
      const r = op.r ?? 0.08;
      return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
    }
    case 'ellipse':
      return { x0: x - (op.rx ?? 0.12), x1: x + (op.rx ?? 0.12), y0: y - (op.ry ?? 0.08), y1: y + (op.ry ?? 0.08) };
    case 'polygon': {
      if (!op.points?.length) return null;
      const xs = op.points.map((p) => p[0]);
      const ys = op.points.map((p) => p[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    }
    default:
      return null;
  }
}

function stageOverlap(b: { x0: number; y0: number; x1: number; y1: number }): number {
  const w = Math.max(0, Math.min(b.x1, STAGE.x1) - Math.max(b.x0, STAGE.x0));
  const h = Math.max(0, Math.min(b.y1, STAGE.y1) - Math.max(b.y0, STAGE.y0));
  return (w * h) / ((STAGE.x1 - STAGE.x0) * (STAGE.y1 - STAGE.y0));
}

export interface BackgroundQuality {
  score: number;
  issues: string[];
}

export function assessCustomBackground(spec: CustomBackgroundSpec): BackgroundQuality {
  const issues: string[] = [];
  let score = 100;
  const layers = spec.layers ?? [];
  const n = layers.length;

  if (n < 6) {
    score -= 30;
    issues.push(`quá ít chi tiết (${n} lớp) — cần 10–18 lớp`);
  } else if (n < 10) {
    score -= 12;
    issues.push(`hơi ít chi tiết (${n} lớp) — nên 10–18 lớp`);
  }

  const by = { far: 0, mid: 0, near: 0 };
  for (const op of layers) by[layerDepth(op)]++;
  if (by.far < 2) {
    score -= 10;
    issues.push(`thiếu lớp xa (có ${by.far}) — cần ≥3 lớp "depth":"far" (núi, mây, công trình xa)`);
  }
  if (by.mid < 2) {
    score -= 10;
    issues.push(`thiếu lớp giữa (có ${by.mid}) — cần ≥3 lớp "depth":"mid" (công trình, cây, vật mốc chính)`);
  }
  if (by.near < 1) {
    score -= 8;
    issues.push('thiếu tiền cảnh — cần ≥2 lớp "depth":"near" ở hai mép dưới khung (x<0.22 hoặc x>0.78)');
  }

  const motifs = new Set(layers.filter((l) => l.op === 'motif').map((l) => l.motif));
  if (motifs.size < 3) {
    score -= 8;
    issues.push(`ít loại vật thể (${motifs.size} loại motif) — dùng ≥3 loại khác nhau đúng địa điểm`);
  }

  // Che vùng diễn của nhân vật
  let block = 0;
  for (const op of layers) {
    const d = layerDepth(op);
    if (d === 'far') continue;
    const b = bbox(op);
    if (!b) continue;
    const ov = stageOverlap(b);
    if (d === 'near' && ov > 0.04) block += ov * 2;
    else if (d === 'mid' && b.y1 > 0.75 && ov > 0.1) block += ov;
  }
  if (block > 0.25) {
    score -= Math.min(25, Math.round(block * 40));
    issues.push('vật thể che vùng nhân vật đứng (x 0.3–0.7, y 0.45–0.95) — dời ra hai bên hoặc lùi ra sau');
  }

  // Mặt trời/trăng sau đầu nhân vật
  const cel = spec.celestial;
  if (cel && (cel.kind === 'sun' || cel.kind === 'moon') && cel.x > 0.33 && cel.x < 0.67) {
    score -= 8;
    issues.push('mặt trời/trăng nằm giữa khung, ngay sau đầu nhân vật — đặt x<0.3 hoặc x>0.7');
  }

  // Màu: trời & đất bệt một tông, hoặc tối om
  const sky = luminance(spec.skyBottom);
  const ground = luminance(spec.groundTop);
  if (Math.abs(sky - ground) < 0.04) {
    score -= 10;
    issues.push('trời và mặt đất cùng một tông — tách sáng tối rõ hơn ở đường chân trời');
  }
  if (Math.max(luminance(spec.skyTop), sky, ground) < 0.03) {
    score -= 12;
    issues.push('toàn cảnh quá tối, nhân vật sẽ chìm — tăng sáng trời gần chân trời hoặc mặt đất');
  }

  if (!spec.groundDetail || spec.groundDetail === 'none') {
    score -= 5;
    issues.push('mặt đất trơn — thêm "groundDetail" (grass/dirt/stone/water/sand/wood_floor/tile_floor/snow)');
  }

  return { score: Math.max(0, score), issues };
}
