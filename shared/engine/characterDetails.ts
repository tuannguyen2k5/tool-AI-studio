/**
 * Chi tiết làm nhân vật "có hồn" hơn: đổ bóng kiểu tô màu hoạt hình (cel shading),
 * nếp nhăn / râu lún phún / quầng mắt / sẹo…, và đồ vật cầm trên tay.
 * Mã thuần Canvas 2D, dùng chung cho xem trước và bản xuất.
 */
import type { ArtStyle, CharacterDef, FaceDetailId, HeldItemId } from '../types.js';
import { ART_STYLE_CONFIGS, type CanvasCtx2D, drawStyledCircle, drawStyledRect, mulberry32 } from './styleUtils.js';

/** Làm tối / sáng một màu hex (k âm = tối) */
export function shadeHex(hex: string, k: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)
  );
  return `#${ch.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`;
}

/** Bóng phía phải-dưới của một khối tròn (ánh sáng chiếu từ trên-trái) */
export function shadeCircle(ctx: CanvasCtx2D, cx: number, cy: number, r: number, alpha = 0.14): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = `rgba(70, 25, 35, ${alpha})`;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
  // Khoét phần được chiếu sáng (vòng tròn lệch lên trên-trái) bằng chiều ngược
  ctx.arc(cx - r * 0.22, cy - r * 0.2, r * 0.98, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.restore();
}

/** Danh sách chi tiết mặt thực tế (tuổi già tự có nếp nhăn & quầng mắt) */
export function resolveFaceDetails(char: CharacterDef): FaceDetailId[] {
  const set = new Set<FaceDetailId>(char.faceDetails ?? []);
  if (char.age === 'elder') {
    set.add('wrinkles');
    set.add('eye_bags');
  }
  return [...set];
}

export interface FaceGeom {
  headCY: number;
  headR: number;
  eyeX: number;
  eyeY: number;
  eyeR: number;
  mouthY: number;
}

/** Vẽ chi tiết khuôn mặt — gọi sau khi vẽ mắt/mũi, trước miệng */
export function drawFaceDetails(
  ctx: CanvasCtx2D,
  char: CharacterDef,
  g: FaceGeom,
  lw: number,
  artStyle: ArtStyle,
  seed: number
): void {
  const details = resolveFaceDetails(char);
  if (details.length === 0 || char.gender === 'robot') return;
  const stroke = ART_STYLE_CONFIGS[artStyle].strokeColor;
  const { headCY, headR, eyeX, eyeY, eyeR, mouthY } = g;
  ctx.save();
  ctx.lineCap = 'round';
  for (const d of details) {
    if (d === 'stubble') {
      // Vùng râu lún phún quanh cằm: lớp mờ + chấm nhỏ
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, headCY, headR * 0.97, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(40, 35, 40, 0.07)';
      ctx.beginPath();
      ctx.ellipse(0, headCY + headR * 0.62, headR * 0.72, headR * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const rng = mulberry32(seed + 17);
      ctx.fillStyle = 'rgba(40, 35, 40, 0.3)';
      for (let i = 0; i < 18; i++) {
        const a = Math.PI * (0.12 + rng() * 0.76);
        const rr = headR * (0.55 + rng() * 0.38);
        const x = Math.cos(a) * rr;
        const y = headCY + Math.sin(a) * rr * 0.95;
        if (Math.abs(y - mouthY) < headR * 0.07 && Math.abs(x) < headR * 0.24) continue;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, headR * 0.012), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (d === 'wrinkles') {
      ctx.strokeStyle = 'rgba(60, 35, 30, 0.55)';
      ctx.lineWidth = Math.max(1, lw * 0.55);
      // Trán
      for (let i = 0; i < 2; i++) {
        const y = headCY - headR * (0.52 - i * 0.11);
        ctx.beginPath();
        ctx.moveTo(-headR * 0.28, y);
        ctx.quadraticCurveTo(0, y - headR * 0.05, headR * 0.28, y);
        ctx.stroke();
      }
      // Vết chân chim cạnh mắt
      for (const dir of [-1, 1]) {
        const x = dir * (eyeX + eyeR * 1.55);
        for (const dy of [-0.4, 0.4]) {
          ctx.beginPath();
          ctx.moveTo(x, eyeY + dy * eyeR * 0.6);
          ctx.lineTo(x + dir * eyeR * 0.7, eyeY + dy * eyeR * 1.4);
          ctx.stroke();
        }
        // Rãnh mũi – má
        ctx.beginPath();
        ctx.moveTo(dir * headR * 0.2, headCY + headR * 0.18);
        ctx.quadraticCurveTo(dir * headR * 0.32, headCY + headR * 0.36, dir * headR * 0.27, headCY + headR * 0.52);
        ctx.stroke();
      }
    } else if (d === 'eye_bags') {
      ctx.strokeStyle = 'rgba(80, 45, 60, 0.5)';
      ctx.lineWidth = Math.max(1, lw * 0.55);
      for (const dir of [-1, 1]) {
        const x = dir * eyeX;
        ctx.fillStyle = 'rgba(110, 60, 80, 0.16)';
        ctx.beginPath();
        ctx.ellipse(x, eyeY + eyeR * 1.35, eyeR * 1.05, eyeR * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, eyeY + eyeR * 0.75, eyeR * 1.0, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();
      }
    } else if (d === 'scar') {
      ctx.strokeStyle = 'rgba(150, 60, 60, 0.75)';
      ctx.lineWidth = Math.max(1.2, lw * 0.7);
      const x0 = -eyeX - eyeR * 0.6;
      const y0 = eyeY - eyeR * 1.9;
      const x1 = -eyeX + eyeR * 0.5;
      const y1 = eyeY + eyeR * 2.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      for (let k = 1; k <= 3; k++) {
        const px = x0 + ((x1 - x0) * k) / 4;
        const py = y0 + ((y1 - y0) * k) / 4;
        ctx.beginPath();
        ctx.moveTo(px - eyeR * 0.3, py);
        ctx.lineTo(px + eyeR * 0.3, py);
        ctx.stroke();
      }
    } else if (d === 'freckles') {
      const rng = mulberry32(seed + 5);
      ctx.fillStyle = 'rgba(150, 85, 50, 0.55)';
      for (const dir of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(dir * (headR * 0.42 + rng() * headR * 0.18), headCY + headR * (0.1 + rng() * 0.14), Math.max(0.7, headR * 0.022), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (d === 'mole') {
      ctx.fillStyle = 'rgba(60, 35, 30, 0.85)';
      ctx.beginPath();
      ctx.arc(headR * 0.3, mouthY - headR * 0.02, Math.max(1, headR * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  void stroke;
}

/**
 * Đồ vật trên tay. Gốc tọa độ = bàn tay; vật được dựng THẲNG theo khung hình
 * (người gọi đã xoay ngược góc tay). `s` ~ chiều cao nhân vật.
 */
export function drawHeldItem(ctx: CanvasCtx2D, item: HeldItemId, s: number, t: number, artStyle: ArtStyle, accent: string): void {
  const lw = 2.2;
  ctx.save();
  switch (item) {
    case 'spear': {
      drawStyledRect(ctx, -s * 0.012, -s * 0.62, s * 0.024, s * 0.82, '#8b5a2b', artStyle, lw, s * 0.01);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.78);
      ctx.lineTo(s * 0.045, -s * 0.6);
      ctx.lineTo(0, -s * 0.56);
      ctx.lineTo(-s * 0.045, -s * 0.6);
      ctx.closePath();
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-s * 0.012, -s * 0.56);
      ctx.lineTo(s * 0.06, -s * 0.5 + Math.sin(t * 6) * s * 0.01);
      ctx.lineTo(-s * 0.012, -s * 0.48);
      ctx.fill();
      break;
    }
    case 'sword': {
      drawStyledRect(ctx, -s * 0.016, -s * 0.46, s * 0.032, s * 0.4, '#e2e8f0', artStyle, lw, s * 0.012);
      drawStyledRect(ctx, -s * 0.06, -s * 0.07, s * 0.12, s * 0.022, '#a16207', artStyle, lw, 3);
      drawStyledRect(ctx, -s * 0.013, -s * 0.05, s * 0.026, s * 0.08, '#78350f', artStyle, lw, 3);
      break;
    }
    case 'flag': {
      drawStyledRect(ctx, -s * 0.011, -s * 0.7, s * 0.022, s * 0.86, '#6b4423', artStyle, lw, s * 0.01);
      ctx.beginPath();
      const wave = Math.sin(t * 5) * s * 0.02;
      ctx.moveTo(s * 0.011, -s * 0.69);
      ctx.quadraticCurveTo(s * 0.14, -s * 0.73 + wave, s * 0.27, -s * 0.66);
      ctx.lineTo(s * 0.27, -s * 0.48);
      ctx.quadraticCurveTo(s * 0.14, -s * 0.54 - wave, s * 0.011, -s * 0.5);
      ctx.closePath();
      ctx.fillStyle = accent || '#dc2626';
      ctx.fill();
      ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
      ctx.lineWidth = lw;
      ctx.stroke();
      break;
    }
    case 'torch': {
      drawStyledRect(ctx, -s * 0.016, -s * 0.24, s * 0.032, s * 0.3, '#7c4a21', artStyle, lw, 4);
      drawFlame(ctx, 0, -s * 0.25, s * 0.07, t);
      break;
    }
    case 'lantern': {
      ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, s * 0.06);
      ctx.stroke();
      drawStyledRect(ctx, -s * 0.05, s * 0.06, s * 0.1, s * 0.13, '#fde68a', artStyle, lw, s * 0.03);
      drawStyledRect(ctx, -s * 0.055, s * 0.05, s * 0.11, s * 0.025, '#7f1d1d', artStyle, lw, 3);
      drawStyledRect(ctx, -s * 0.055, s * 0.18, s * 0.11, s * 0.025, '#7f1d1d', artStyle, lw, 3);
      drawFlame(ctx, 0, s * 0.15, s * 0.025, t);
      break;
    }
    case 'scroll': {
      drawStyledRect(ctx, -s * 0.09, -s * 0.05, s * 0.18, s * 0.1, '#fef3c7', artStyle, lw, 4);
      drawStyledRect(ctx, -s * 0.11, -s * 0.06, s * 0.03, s * 0.12, '#a16207', artStyle, lw, 3);
      drawStyledRect(ctx, s * 0.08, -s * 0.06, s * 0.03, s * 0.12, '#a16207', artStyle, lw, 3);
      break;
    }
    case 'book': {
      drawStyledRect(ctx, -s * 0.075, -s * 0.06, s * 0.15, s * 0.11, accent || '#1d4ed8', artStyle, lw, 4);
      drawStyledRect(ctx, -s * 0.06, -s * 0.05, s * 0.12, s * 0.015, '#f8fafc', artStyle, 0, 2);
      break;
    }
    case 'hoe': {
      drawStyledRect(ctx, -s * 0.012, -s * 0.5, s * 0.024, s * 0.62, '#8b5a2b', artStyle, lw, s * 0.01);
      drawStyledRect(ctx, -s * 0.012, -s * 0.52, s * 0.11, s * 0.05, '#94a3b8', artStyle, lw, 3);
      break;
    }
    case 'brush': {
      drawStyledRect(ctx, -s * 0.008, -s * 0.16, s * 0.016, s * 0.16, '#a16207', artStyle, lw, 3);
      drawStyledCircle(ctx, 0, -s * 0.17, s * 0.014, '#1f2937', artStyle, 1);
      break;
    }
    case 'seal':
      drawSealItem(ctx, s * 0.11, artStyle);
      break;
    case 'map':
      drawMapItem(ctx, s * 0.2, s * 0.14, artStyle);
      break;
    case 'rope':
      // Dây được vẽ ở lớp đám đông (nối tay nhiều người); cầm lẻ thì là cuộn dây
      drawStyledCircle(ctx, 0, s * 0.02, s * 0.04, '#c8a165', artStyle, lw);
      drawStyledCircle(ctx, 0, s * 0.02, s * 0.022, '#a7804a', artStyle, 1);
      break;
  }
  ctx.restore();
}

/** Ngọn lửa lập lòe (đuốc, nến, đèn, lửa trại) */
export function drawFlame(ctx: CanvasCtx2D, x: number, y: number, r: number, t: number): void {
  const fl = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, fl);
  const g = ctx.createRadialGradient(0, -r * 0.3, 0, 0, -r * 0.3, r * 3.2);
  g.addColorStop(0, 'rgba(255, 200, 90, 0.45)');
  g.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -r * 0.3, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  for (const [k, col] of [
    [1, '#f97316'],
    [0.62, '#facc15'],
    [0.3, '#fff7ed'],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.9 * k);
    ctx.quadraticCurveTo(r * 0.95 * k, -r * 0.4 * k, 0, r * 0.55 * k);
    ctx.quadraticCurveTo(-r * 0.95 * k, -r * 0.4 * k, 0, -r * 1.9 * k);
    ctx.fillStyle = col;
    ctx.fill();
  }
  ctx.restore();
}

/** Ấn vàng (hộp vuông có núm hình thú). Gốc = giữa đáy ấn; `a` = cạnh ấn */
export function drawSealItem(ctx: CanvasCtx2D, a: number, artStyle: ArtStyle): void {
  const lw = 2.2;
  // Thân ấn
  drawStyledRect(ctx, -a / 2, -a * 0.62, a, a * 0.62, '#f5b70a', artStyle, lw, a * 0.08);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-a * 0.4, -a * 0.56, a * 0.12, a * 0.48);
  ctx.fillStyle = 'rgba(120,60,0,0.25)';
  ctx.fillRect(a * 0.22, -a * 0.56, a * 0.22, a * 0.5);
  // Núm (đầu thú tròn)
  drawStyledCircle(ctx, 0, -a * 0.8, a * 0.22, '#fbbf24', artStyle, lw);
  drawStyledCircle(ctx, -a * 0.09, -a * 0.84, a * 0.035, '#1f2937', artStyle, 0);
  drawStyledCircle(ctx, a * 0.09, -a * 0.84, a * 0.035, '#1f2937', artStyle, 0);
  // Dải lụa đỏ
  drawStyledRect(ctx, -a * 0.5, -a * 0.36, a, a * 0.1, '#dc2626', artStyle, 1.2, 2);
}

/** Tấm bản đồ mở: giấy cũ, sông, núi, mũi tên đỏ. Gốc = giữa tấm; w × h */
export function drawMapItem(ctx: CanvasCtx2D, w: number, h: number, artStyle: ArtStyle): void {
  const lw = 2.2;
  drawStyledRect(ctx, -w / 2, -h / 2, w, h, '#f3e3b5', artStyle, lw, Math.min(w, h) * 0.06);
  ctx.save();
  // Đất liền xanh nhạt + biển
  ctx.fillStyle = '#93c5a8';
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.4);
  ctx.quadraticCurveTo(-w * 0.05, -h * 0.3, -w * 0.1, h * 0.05);
  ctx.quadraticCurveTo(-w * 0.2, h * 0.3, -w * 0.05, h * 0.42);
  ctx.lineTo(-w * 0.42, h * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7dd3fc';
  ctx.globalAlpha = 0.55;
  ctx.fillRect(w * 0.05, -h * 0.4, w * 0.37, h * 0.82);
  ctx.globalAlpha = 1;
  // Sông
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = Math.max(1, h * 0.02);
  ctx.beginPath();
  ctx.moveTo(-w * 0.38, -h * 0.1);
  ctx.quadraticCurveTo(-w * 0.2, h * 0.05, -w * 0.12, -h * 0.02);
  ctx.stroke();
  // Mũi tên hành quân
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(1.5, h * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, -h * 0.34);
  ctx.quadraticCurveTo(-w * 0.12, -h * 0.25, -w * 0.18, h * 0.12);
  ctx.stroke();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(-w * 0.18, h * 0.2);
  ctx.lineTo(-w * 0.24, h * 0.08);
  ctx.lineTo(-w * 0.11, h * 0.09);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
  ctx.lineWidth = lw;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
}
