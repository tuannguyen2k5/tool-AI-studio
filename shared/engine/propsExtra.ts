/**
 * Hình vẽ cho các đạo cụ trước đây chỉ hiện nhãn chữ + đạo cụ mới.
 * Mọi hình vẽ quanh gốc (0,0), nằm trong khoảng ±0.42·s để khung chọn & camera Đạo diễn vẫn đúng.
 */
import type { ArtStyle } from '../types.js';
import { type CanvasCtx2D, drawStyledCircle, drawStyledEllipse, drawStyledRect, getFontString } from './styleUtils.js';

function strokePath(ctx: CanvasCtx2D, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function fillPoly(ctx: CanvasCtx2D, pts: [number, number][], fill: string, stroke: string, lw: number) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  strokePath(ctx, stroke, lw);
}

function star(ctx: CanvasCtx2D, r: number, inner: number, fill: string, stroke: string, lw: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  fillPoly(ctx, pts, fill, stroke, lw);
}

function centeredText(ctx: CanvasCtx2D, text: string, x: number, y: number, px: number, color: string, art: ArtStyle, maxW?: number) {
  ctx.fillStyle = color;
  ctx.font = getFontString(px, '800', art);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y, maxW);
}

export const EXTRA_PROP_IDS = [
  'can_cong_ly', 'dong_ho_cat', 'gio_rau', 'guom_giao', 'la_ban', 'thuyen_go', 'chia_khoa', 'cup_vo_dich',
  'ngoi_sao', 'bong_thoai', 'dong_ho',
  'dia_cau', 'sach_mo', 'ten_lua', 'kim_cuong', 'ngoi_nha', 'loa', 'lich', 'muc_tieu',
  'ban_do_tran', 'moc_thoi_gian',
] as const;

const easeOut = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

function quadPoint(p0: [number, number], c: [number, number], p1: [number, number], t: number): [number, number] {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
}

/** Mũi tên hành quân mọc dần theo k (0..1) dọc đường cong. */
function armyArrow(ctx: CanvasCtx2D, p0: [number, number], c: [number, number], p1: [number, number], k: number, color: string, w: number) {
  if (k <= 0.01) return;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) pts.push(quadPoint(p0, c, p1, (i / 24) * k));
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  const [tx, ty] = pts[pts.length - 1];
  const [bx, by] = pts[pts.length - 2];
  const a = Math.atan2(ty - by, tx - bx);
  const L = w * 2.2;
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.6);
  ctx.lineTo(tx + Math.cos(a + 2.4) * L, ty + Math.sin(a + 2.4) * L);
  ctx.lineTo(tx + Math.cos(a - 2.4) * L, ty + Math.sin(a - 2.4) * L);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Vẽ đạo cụ; trả về false nếu id không thuộc nhóm này. */
export function drawExtraProp(
  ctx: CanvasCtx2D,
  id: string,
  s: number,
  art: ArtStyle,
  stroke: string,
  progress: number,
  label?: string
): boolean {
  const lw = Math.max(2.5, s * 0.022);
  switch (id) {
    case 'can_cong_ly': {
      const tilt = Math.sin(progress * Math.PI * 4) * 0.12 * (1 - progress);
      drawStyledRect(ctx, -s * 0.03, -s * 0.3, s * 0.06, s * 0.6, '#a16207', art, 2, 3);
      drawStyledRect(ctx, -s * 0.2, s * 0.26, s * 0.4, s * 0.08, '#854d0e', art, 2, 4);
      ctx.save();
      ctx.translate(0, -s * 0.26);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, 0);
      ctx.lineTo(s * 0.36, 0);
      strokePath(ctx, stroke, lw * 1.4);
      for (const side of [-1, 1]) {
        const x = side * s * 0.32;
        ctx.save();
        ctx.translate(x, 0);
        ctx.rotate(-tilt);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-s * 0.09, s * 0.2);
        ctx.moveTo(0, 0);
        ctx.lineTo(s * 0.09, s * 0.2);
        strokePath(ctx, stroke, lw * 0.6);
        ctx.beginPath();
        ctx.ellipse(0, s * 0.2, s * 0.12, s * 0.045, 0, 0, Math.PI);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        strokePath(ctx, stroke, lw);
        ctx.restore();
      }
      ctx.restore();
      drawStyledCircle(ctx, 0, -s * 0.3, s * 0.04, '#facc15', art, 2);
      return true;
    }
    case 'dong_ho_cat': {
      const sand = Math.min(1, progress * 1.6);
      drawStyledRect(ctx, -s * 0.24, -s * 0.38, s * 0.48, s * 0.07, '#92400e', art, 2, 3);
      drawStyledRect(ctx, -s * 0.24, s * 0.31, s * 0.48, s * 0.07, '#92400e', art, 2, 3);
      fillPoly(ctx, [[-s * 0.18, -s * 0.31], [s * 0.18, -s * 0.31], [s * 0.03, 0], [s * 0.18, s * 0.31], [-s * 0.18, s * 0.31], [-s * 0.03, 0]], 'rgba(224,242,254,0.75)', stroke, lw);
      // cát trên vơi dần, cát dưới đầy dần
      const top = 0.26 * (1 - sand);
      if (top > 0.01) fillPoly(ctx, [[-s * (0.03 + top * 0.55), -s * top], [s * (0.03 + top * 0.55), -s * top], [0, -s * 0.01]], '#f59e0b', '#f59e0b', 1);
      const bot = 0.04 + 0.22 * sand;
      fillPoly(ctx, [[-s * 0.17, s * 0.3], [s * 0.17, s * 0.3], [0, s * (0.3 - bot)]], '#f59e0b', '#d97706', 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, s * 0.28);
      strokePath(ctx, '#f59e0b', Math.max(1.5, s * 0.01));
      return true;
    }
    case 'gio_rau': {
      drawStyledEllipse(ctx, 0, s * 0.12, s * 0.4, s * 0.17, '#b45309', art, lw);
      drawStyledEllipse(ctx, 0, s * 0.06, s * 0.34, s * 0.1, '#d97706', art, 1.5);
      // rau & cá
      drawStyledEllipse(ctx, -s * 0.16, -s * 0.02, s * 0.12, s * 0.07, '#16a34a', art, 2);
      drawStyledEllipse(ctx, -s * 0.04, -s * 0.06, s * 0.1, s * 0.07, '#22c55e', art, 2);
      drawStyledEllipse(ctx, s * 0.14, -s * 0.03, s * 0.16, s * 0.06, '#94a3b8', art, 2);
      fillPoly(ctx, [[s * 0.29, -s * 0.03], [s * 0.38, -s * 0.09], [s * 0.38, s * 0.03]], '#94a3b8', stroke, 1.5);
      drawStyledCircle(ctx, s * 0.05, -s * 0.04, s * 0.015, '#0f172a', art, 0);
      return true;
    }
    case 'guom_giao': {
      ctx.save();
      ctx.rotate(-0.6);
      fillPoly(ctx, [[-s * 0.035, -s * 0.12], [s * 0.035, -s * 0.12], [s * 0.035, s * 0.34], [0, s * 0.42], [-s * 0.035, s * 0.34]], '#e2e8f0', stroke, lw);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.08);
      ctx.lineTo(0, s * 0.36);
      strokePath(ctx, '#94a3b8', 1.5);
      drawStyledRect(ctx, -s * 0.15, -s * 0.16, s * 0.3, s * 0.05, '#ca8a04', art, 2, 3);
      drawStyledRect(ctx, -s * 0.03, -s * 0.36, s * 0.06, s * 0.2, '#7c2d12', art, 2, 2);
      drawStyledCircle(ctx, 0, -s * 0.38, s * 0.04, '#ca8a04', art, 2);
      ctx.restore();
      return true;
    }
    case 'la_ban': {
      drawStyledCircle(ctx, 0, 0, s * 0.34, '#a16207', art, lw);
      drawStyledCircle(ctx, 0, 0, s * 0.28, '#fef3c7', art, 1.5);
      centeredText(ctx, 'B', 0, -s * 0.2, s * 0.09, '#7c2d12', art);
      centeredText(ctx, 'N', 0, s * 0.2, s * 0.09, '#7c2d12', art);
      const a = Math.sin(progress * Math.PI * 6) * 0.6 * (1 - progress) + 0.2;
      ctx.save();
      ctx.rotate(a);
      fillPoly(ctx, [[0, -s * 0.22], [s * 0.05, 0], [-s * 0.05, 0]], '#dc2626', stroke, 1.5);
      fillPoly(ctx, [[0, s * 0.22], [s * 0.05, 0], [-s * 0.05, 0]], '#475569', stroke, 1.5);
      ctx.restore();
      drawStyledCircle(ctx, 0, 0, s * 0.03, '#ca8a04', art, 1.5);
      return true;
    }
    case 'thuyen_go': {
      const bob = Math.sin(progress * Math.PI * 4) * s * 0.02;
      ctx.save();
      ctx.translate(0, bob);
      fillPoly(ctx, [[-s * 0.4, s * 0.1], [s * 0.4, s * 0.1], [s * 0.28, s * 0.26], [-s * 0.28, s * 0.26]], '#92400e', stroke, lw);
      drawStyledRect(ctx, -s * 0.015, -s * 0.36, s * 0.03, s * 0.46, '#78350f', art, 1.5, 1);
      fillPoly(ctx, [[s * 0.02, -s * 0.34], [s * 0.28, s * 0.04], [s * 0.02, s * 0.04]], '#fef3c7', stroke, lw * 0.8);
      fillPoly(ctx, [[-s * 0.02, -s * 0.26], [-s * 0.22, s * 0.04], [-s * 0.02, s * 0.04]], '#fde68a', stroke, lw * 0.8);
      ctx.restore();
      ctx.beginPath();
      for (let x = -0.42; x <= 0.42; x += 0.14) {
        ctx.moveTo(s * x, s * 0.32);
        ctx.quadraticCurveTo(s * (x + 0.035), s * 0.28, s * (x + 0.07), s * 0.32);
      }
      strokePath(ctx, '#38bdf8', lw * 0.8);
      return true;
    }
    case 'chia_khoa': {
      ctx.save();
      ctx.rotate(-0.5);
      drawStyledCircle(ctx, -s * 0.22, 0, s * 0.14, '#facc15', art, lw);
      drawStyledCircle(ctx, -s * 0.22, 0, s * 0.055, '#fef9c3', art, 1.5);
      drawStyledRect(ctx, -s * 0.09, -s * 0.035, s * 0.46, s * 0.07, '#facc15', art, lw * 0.8, 2);
      drawStyledRect(ctx, s * 0.24, s * 0.03, s * 0.05, s * 0.1, '#facc15', art, lw * 0.8, 1);
      drawStyledRect(ctx, s * 0.32, s * 0.03, s * 0.05, s * 0.07, '#facc15', art, lw * 0.8, 1);
      ctx.restore();
      // ánh lấp lánh
      const k = Math.abs(Math.sin(progress * Math.PI * 3));
      ctx.save();
      ctx.translate(s * 0.26, -s * 0.24);
      ctx.scale(0.4 + k * 0.6, 0.4 + k * 0.6);
      star(ctx, s * 0.08, 0.35, '#fffbeb', '#fde047', 1);
      ctx.restore();
      return true;
    }
    case 'cup_vo_dich': {
      ctx.beginPath();
      ctx.arc(-s * 0.2, -s * 0.16, s * 0.1, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(s * 0.2, -s * 0.16, s * 0.1, Math.PI * 1.5, Math.PI * 0.5);
      strokePath(ctx, '#ca8a04', lw * 1.6);
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, -s * 0.3);
      ctx.lineTo(s * 0.22, -s * 0.3);
      ctx.quadraticCurveTo(s * 0.22, s * 0.04, 0, s * 0.06);
      ctx.quadraticCurveTo(-s * 0.22, s * 0.04, -s * 0.22, -s * 0.3);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      strokePath(ctx, stroke, lw);
      drawStyledRect(ctx, -s * 0.04, s * 0.05, s * 0.08, s * 0.14, '#eab308', art, 2, 1);
      drawStyledRect(ctx, -s * 0.18, s * 0.18, s * 0.36, s * 0.1, '#78350f', art, 2, 3);
      ctx.save();
      ctx.translate(0, -s * 0.15);
      star(ctx, s * 0.07, 0.45, '#fff7ed', '#ca8a04', 1);
      ctx.restore();
      return true;
    }
    case 'ngoi_sao': {
      const spin = Math.sin(progress * Math.PI * 2) * 0.12;
      ctx.save();
      ctx.rotate(spin);
      star(ctx, s * 0.36, 0.46, '#facc15', stroke, lw);
      star(ctx, s * 0.2, 0.46, '#fde68a', '#fde68a', 0.5);
      ctx.restore();
      return true;
    }
    case 'bong_thoai': {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.24);
      ctx.lineTo(s * 0.4, -s * 0.24);
      ctx.quadraticCurveTo(s * 0.44, -s * 0.24, s * 0.44, -s * 0.2);
      ctx.lineTo(s * 0.44, s * 0.1);
      ctx.quadraticCurveTo(s * 0.44, s * 0.14, s * 0.4, s * 0.14);
      ctx.lineTo(-s * 0.08, s * 0.14);
      ctx.lineTo(-s * 0.22, s * 0.3);
      ctx.lineTo(-s * 0.2, s * 0.14);
      ctx.lineTo(-s * 0.4, s * 0.14);
      ctx.quadraticCurveTo(-s * 0.44, s * 0.14, -s * 0.44, s * 0.1);
      ctx.lineTo(-s * 0.44, -s * 0.2);
      ctx.quadraticCurveTo(-s * 0.44, -s * 0.24, -s * 0.4, -s * 0.24);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      strokePath(ctx, stroke, lw);
      const text = label || '!!!';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let px = s * 0.14;
      ctx.font = getFontString(px, '800', art);
      const w = ctx.measureText(text).width;
      if (w > s * 0.76) {
        px = Math.max(s * 0.06, (px * s * 0.76) / w);
        ctx.font = getFontString(px, '800', art);
      }
      ctx.fillText(text, 0, -s * 0.05, s * 0.8);
      return true;
    }
    case 'dong_ho': {
      drawStyledCircle(ctx, 0, 0, s * 0.34, '#f8fafc', art, lw * 1.3);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.27, Math.sin(a) * s * 0.27);
        ctx.lineTo(Math.cos(a) * s * (i % 3 === 0 ? 0.21 : 0.24), Math.sin(a) * s * (i % 3 === 0 ? 0.21 : 0.24));
        strokePath(ctx, stroke, i % 3 === 0 ? lw : lw * 0.5);
      }
      const m = -Math.PI / 2 + progress * Math.PI * 2;
      const h = -Math.PI / 2 + 0.9 + progress * Math.PI * 0.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(h) * s * 0.14, Math.sin(h) * s * 0.14);
      strokePath(ctx, stroke, lw * 1.3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(m) * s * 0.22, Math.sin(m) * s * 0.22);
      strokePath(ctx, '#dc2626', lw * 0.8);
      drawStyledCircle(ctx, 0, 0, s * 0.025, '#0f172a', art, 0);
      return true;
    }
    case 'dia_cau': {
      drawStyledCircle(ctx, 0, 0, s * 0.33, '#38bdf8', art, lw);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2);
      ctx.clip();
      const off = ((progress * 0.5) % 1) * s * 0.6;
      ctx.fillStyle = '#22c55e';
      for (const dx of [-0.6, 0, 0.6]) {
        const x = dx * s + off - s * 0.3;
        ctx.beginPath();
        ctx.ellipse(x - s * 0.08, -s * 0.1, s * 0.13, s * 0.09, 0.4, 0, Math.PI * 2);
        ctx.ellipse(x + s * 0.12, s * 0.1, s * 0.1, s * 0.13, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.33, s * 0.11, 0, 0, Math.PI * 2);
      ctx.moveTo(0, -s * 0.33);
      ctx.ellipse(0, 0, s * 0.13, s * 0.33, 0, -Math.PI / 2, Math.PI * 1.5);
      strokePath(ctx, 'rgba(255,255,255,0.55)', Math.max(1, s * 0.008));
      return true;
    }
    case 'sach_mo': {
      fillPoly(ctx, [[0, -s * 0.2], [-s * 0.4, -s * 0.26], [-s * 0.4, s * 0.22], [0, s * 0.28]], '#fffbeb', stroke, lw);
      fillPoly(ctx, [[0, -s * 0.2], [s * 0.4, -s * 0.26], [s * 0.4, s * 0.22], [0, s * 0.28]], '#fef3c7', stroke, lw);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const y = -s * 0.12 + i * s * 0.09;
        ctx.moveTo(-s * 0.32, y - s * 0.01);
        ctx.lineTo(-s * 0.06, y + s * 0.02);
        ctx.moveTo(s * 0.06, y + s * 0.02);
        ctx.lineTo(s * 0.32, y - s * 0.01);
      }
      strokePath(ctx, '#a8a29e', Math.max(1, s * 0.012));
      // trang lật
      const k = Math.min(1, progress * 3);
      if (k < 1) {
        const x = s * 0.38 * (1 - 2 * k);
        fillPoly(ctx, [[0, -s * 0.2], [x, -s * 0.28], [x, s * 0.2], [0, s * 0.28]], '#ffffff', stroke, lw * 0.6);
      }
      return true;
    }
    case 'ten_lua': {
      const lift = -Math.min(1, progress * 1.5) * s * 0.06;
      const flame = 0.7 + 0.3 * Math.abs(Math.sin(progress * Math.PI * 14));
      ctx.save();
      ctx.translate(0, lift);
      ctx.rotate(0.5);
      fillPoly(ctx, [[0, s * 0.24], [-s * 0.07, s * 0.24 + s * 0.16 * flame], [0, s * 0.24 + s * 0.08], [s * 0.07, s * 0.24 + s * 0.16 * flame]], '#f97316', '#fb923c', 1);
      fillPoly(ctx, [[-s * 0.1, s * 0.12], [-s * 0.2, s * 0.26], [-s * 0.08, s * 0.24]], '#dc2626', stroke, lw * 0.8);
      fillPoly(ctx, [[s * 0.1, s * 0.12], [s * 0.2, s * 0.26], [s * 0.08, s * 0.24]], '#dc2626', stroke, lw * 0.8);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.38);
      ctx.quadraticCurveTo(s * 0.14, -s * 0.2, s * 0.1, s * 0.25);
      ctx.lineTo(-s * 0.1, s * 0.25);
      ctx.quadraticCurveTo(-s * 0.14, -s * 0.2, 0, -s * 0.38);
      ctx.fillStyle = '#f1f5f9';
      ctx.fill();
      strokePath(ctx, stroke, lw);
      drawStyledCircle(ctx, 0, -s * 0.08, s * 0.055, '#38bdf8', art, lw * 0.8);
      ctx.restore();
      return true;
    }
    case 'kim_cuong': {
      const pts: [number, number][] = [[-s * 0.34, -s * 0.1], [-s * 0.2, -s * 0.28], [s * 0.2, -s * 0.28], [s * 0.34, -s * 0.1], [0, s * 0.34]];
      fillPoly(ctx, pts, '#67e8f9', stroke, lw);
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, -s * 0.1);
      ctx.lineTo(s * 0.34, -s * 0.1);
      ctx.moveTo(-s * 0.2, -s * 0.28);
      ctx.lineTo(-s * 0.1, -s * 0.1);
      ctx.lineTo(0, s * 0.34);
      ctx.lineTo(s * 0.1, -s * 0.1);
      ctx.lineTo(s * 0.2, -s * 0.28);
      ctx.moveTo(0, -s * 0.28);
      ctx.lineTo(-s * 0.1, -s * 0.1);
      ctx.moveTo(0, -s * 0.28);
      ctx.lineTo(s * 0.1, -s * 0.1);
      strokePath(ctx, '#0e7490', Math.max(1, s * 0.012));
      const k = Math.abs(Math.sin(progress * Math.PI * 3));
      ctx.save();
      ctx.translate(-s * 0.18, -s * 0.2);
      ctx.scale(0.3 + 0.7 * k, 0.3 + 0.7 * k);
      star(ctx, s * 0.08, 0.3, '#ffffff', '#ffffff', 0.5);
      ctx.restore();
      return true;
    }
    case 'ngoi_nha': {
      drawStyledRect(ctx, -s * 0.28, -s * 0.06, s * 0.56, s * 0.38, '#fde68a', art, lw, 3);
      fillPoly(ctx, [[-s * 0.38, -s * 0.04], [0, -s * 0.36], [s * 0.38, -s * 0.04]], '#dc2626', stroke, lw);
      drawStyledRect(ctx, -s * 0.07, s * 0.12, s * 0.14, s * 0.2, '#92400e', art, 2, 2);
      drawStyledRect(ctx, s * 0.12, s * 0.02, s * 0.1, s * 0.1, '#7dd3fc', art, 2, 1);
      drawStyledRect(ctx, -s * 0.22, s * 0.02, s * 0.1, s * 0.1, '#7dd3fc', art, 2, 1);
      drawStyledRect(ctx, s * 0.14, -s * 0.3, s * 0.07, s * 0.14, '#78716c', art, 2, 1);
      return true;
    }
    case 'loa': {
      ctx.save();
      ctx.rotate(-0.2);
      fillPoly(ctx, [[-s * 0.22, -s * 0.07], [s * 0.16, -s * 0.24], [s * 0.16, s * 0.24], [-s * 0.22, s * 0.07]], '#f97316', stroke, lw);
      drawStyledEllipse(ctx, s * 0.17, 0, s * 0.05, s * 0.24, '#fdba74', art, lw);
      drawStyledRect(ctx, -s * 0.32, -s * 0.07, s * 0.11, s * 0.14, '#334155', art, lw, 3);
      drawStyledRect(ctx, -s * 0.14, s * 0.06, s * 0.06, s * 0.16, '#334155', art, lw * 0.8, 2);
      ctx.restore();
      const k = (progress * 3) % 1;
      for (let i = 0; i < 3; i++) {
        const r = s * (0.08 + ((i * 0.33 + k) % 1) * 0.16);
        ctx.beginPath();
        ctx.arc(s * 0.24, -s * 0.05, r, -0.6, 0.6);
        ctx.globalAlpha *= 1;
        strokePath(ctx, '#f97316', lw * 0.8);
      }
      return true;
    }
    case 'lich': {
      drawStyledRect(ctx, -s * 0.3, -s * 0.28, s * 0.6, s * 0.58, '#ffffff', art, lw, 8);
      drawStyledRect(ctx, -s * 0.3, -s * 0.28, s * 0.6, s * 0.16, '#ef4444', art, lw, 8);
      drawStyledRect(ctx, -s * 0.18, -s * 0.36, s * 0.05, s * 0.13, '#475569', art, 1.5, 2);
      drawStyledRect(ctx, s * 0.13, -s * 0.36, s * 0.05, s * 0.13, '#475569', art, 1.5, 2);
      const text = (label || '').slice(0, 5) || String(1 + Math.floor(progress * 0.999 * 9) + 20);
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let px = s * 0.24;
      ctx.font = getFontString(px, '800', art);
      const w = ctx.measureText(text).width;
      if (w > s * 0.5) {
        px = (px * s * 0.5) / w;
        ctx.font = getFontString(px, '800', art);
      }
      ctx.fillText(text, 0, s * 0.1);
      return true;
    }
    case 'muc_tieu': {
      drawStyledCircle(ctx, 0, 0, s * 0.34, '#ef4444', art, lw);
      drawStyledCircle(ctx, 0, 0, s * 0.25, '#ffffff', art, 1.5);
      drawStyledCircle(ctx, 0, 0, s * 0.16, '#ef4444', art, 1.5);
      drawStyledCircle(ctx, 0, 0, s * 0.07, '#ffffff', art, 1.5);
      // mũi tên cắm vào hồng tâm
      const k = Math.min(1, progress * 4);
      const ax = s * 0.42 * (1 - k);
      const ay = -s * 0.42 * (1 - k);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + s * 0.26, ay - s * 0.26);
      strokePath(ctx, '#78350f', lw * 1.1);
      fillPoly(ctx, [[ax + s * 0.26, ay - s * 0.26], [ax + s * 0.33, ay - s * 0.22], [ax + s * 0.3, ay - s * 0.3], [ax + s * 0.22, ay - s * 0.33]], '#22c55e', stroke, 1.5);
      return true;
    }
    case 'ban_do_tran': {
      // Bản đồ trận đánh: quân ta (đỏ) tiến theo mũi tên, quân địch (xanh) ở đồn rồi tan vỡ
      const k = easeOut(progress * 1.35);
      drawStyledRect(ctx, -s * 0.46, -s * 0.33, s * 0.92, s * 0.66, '#f3e2bd', art, lw, 6);
      // sông
      ctx.beginPath();
      ctx.moveTo(-s * 0.46, -s * 0.05);
      ctx.bezierCurveTo(-s * 0.2, -s * 0.2, -s * 0.05, s * 0.25, s * 0.12, s * 0.33);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = Math.max(3, s * 0.03);
      ctx.stroke();
      // núi
      for (const [mx, my, ms] of [[0.3, -0.17, 1], [0.38, -0.14, 0.8], [-0.36, 0.25, 0.9]] as const) {
        fillPoly(ctx, [[s * (mx - 0.06 * ms), s * my], [s * mx, s * (my - 0.1 * ms)], [s * (mx + 0.06 * ms), s * my]], '#a8a29e', stroke, lw * 0.6);
      }
      // đồn địch
      const fx = s * 0.24;
      const fy = s * 0.02;
      drawStyledRect(ctx, fx - s * 0.07, fy - s * 0.06, s * 0.14, s * 0.12, '#cbd5e1', art, lw * 0.8, 2);
      ctx.beginPath();
      ctx.moveTo(fx, fy - s * 0.06);
      ctx.lineTo(fx, fy - s * 0.16);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(1.5, s * 0.01);
      ctx.stroke();
      fillPoly(ctx, [[fx, fy - s * 0.16], [fx + s * 0.07, fy - s * 0.135], [fx, fy - s * 0.11]], '#2563eb', stroke, 1);
      // quân địch: tan & lùi về phải khi quân ta tới
      const rout = Math.max(0, (k - 0.75) / 0.25);
      ctx.save();
      ctx.globalAlpha *= 1 - rout * 0.75;
      for (let i = 0; i < 4; i++) {
        const ux = fx + s * (-0.01 + (i % 2) * 0.065) + rout * s * 0.07;
        const uy = fy + s * (0.1 + Math.floor(i / 2) * 0.06) - (i % 2) * s * 0.02;
        drawStyledRect(ctx, ux - s * 0.025, uy - s * 0.016, s * 0.05, s * 0.032, '#2563eb', art, 1.2, 2);
      }
      ctx.restore();
      // mũi tên quân ta
      const aw = Math.max(3, s * 0.028);
      armyArrow(ctx, [-s * 0.4, -s * 0.24], [-s * 0.05, -s * 0.3], [fx - s * 0.08, fy - s * 0.04], k, '#dc2626', aw);
      armyArrow(ctx, [-s * 0.4, s * 0.12], [-s * 0.1, s * 0.3], [fx - s * 0.06, fy + s * 0.07], Math.max(0, k - 0.08), '#dc2626', aw);
      armyArrow(ctx, [-s * 0.1, s * 0.3], [s * 0.15, s * 0.32], [fx, fy + s * 0.1], Math.max(0, k - 0.18), '#b91c1c', aw * 0.8);
      // giao tranh
      if (k > 0.9) {
        ctx.save();
        ctx.translate(fx - s * 0.02, fy);
        const pop = Math.min(1, (k - 0.9) / 0.1);
        ctx.scale(pop, pop);
        star(ctx, s * 0.08, 0.45, '#fde047', '#f97316', 1.5);
        ctx.restore();
      }
      if (label) {
        drawStyledRect(ctx, -s * 0.3, -s * 0.42, s * 0.6, s * 0.1, '#7f1d1d', art, lw * 0.7, 4);
        let px = s * 0.055;
        ctx.font = getFontString(px, '800', art);
        const tw = ctx.measureText(label).width;
        if (tw > s * 0.56) px = (px * s * 0.56) / tw;
        centeredText(ctx, label, 0, -s * 0.37, px, '#fef3c7', art);
      }
      return true;
    }
    case 'moc_thoi_gian': {
      // Dải mốc thời gian: nhãn "1771: Khởi nghĩa | 1786 | 1789: Đại phá quân Thanh"
      const raw = (label || '1771 | 1786 | 1788 | 1789').split(/[|;\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 6);
      const marks = raw.map((r) => {
        const m = r.match(/^([^:]+?)\s*:\s*(.+)$/);
        return m ? { year: m[1].trim(), desc: m[2].trim() } : { year: r, desc: '' };
      });
      const n = marks.length;
      const x0 = -s * 0.38;
      const x1 = s * 0.38;
      const xs = marks.map((_, i) => (n === 1 ? 0 : x0 + ((x1 - x0) * i) / (n - 1)));
      const k = easeOut(progress * 1.1);
      drawStyledRect(ctx, -s * 0.5, -s * 0.18, s * 1, s * 0.36, '#f8fafc', art, lw * 0.7, 10);
      const head = x0 + (x1 - x0) * k;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x1, 0);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(3, s * 0.02);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(head, 0);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(4, s * 0.026);
      ctx.stroke();
      const slot = n > 1 ? (x1 - x0) / (n - 1) : s * 0.8;
      marks.forEach((m, i) => {
        const on = head >= xs[i] - 1;
        drawStyledCircle(ctx, xs[i], 0, s * (on ? 0.035 : 0.025), on ? '#f59e0b' : '#e2e8f0', art, lw * 0.6);
        let px = s * (on ? 0.07 : 0.06);
        ctx.font = getFontString(px, '800', art);
        const tw = ctx.measureText(m.year).width;
        const maxW = Math.min(slot * 0.92, s * 0.2);
        if (tw > maxW) px = (px * maxW) / tw;
        centeredText(ctx, m.year, xs[i], -s * 0.09, px, on ? '#b45309' : '#64748b', art);
        if (m.desc && on) {
          let dp = s * 0.042;
          ctx.font = getFontString(dp, 'bold', art);
          const dw = ctx.measureText(m.desc).width;
          if (dw > slot * 0.95) dp = Math.max(s * 0.026, (dp * slot * 0.95) / dw);
          centeredText(ctx, m.desc, xs[i], s * 0.09, dp, '#0f172a', art, slot * 1.05);
        }
      });
      drawStyledCircle(ctx, head, 0, s * 0.045, '#dc2626', art, lw * 0.7);
      return true;
    }
    default:
      return false;
  }
}
