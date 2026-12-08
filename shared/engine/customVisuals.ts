import type {
  ArtStyle,
  BackgroundVariant,
  CharacterCustomLayer,
  CustomBackgroundSpec,
  VectorDrawOp,
} from '../types.js';
import {
  ART_STYLE_CONFIGS,
  type CanvasCtx2D,
  drawRoundedRectPath,
  drawStyledCircle,
  drawStyledEllipse,
  drawStyledRect,
  getFontString,
  mulberry32,
} from './styleUtils.js';

/** Làm sáng/tối một màu #rrggbb theo phần trăm (âm = tối hơn) */
function shade(hex: string, pct: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (pct / 100) * (pct > 0 ? 255 - c : c))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function animOffsets(
  op: VectorDrawOp,
  t: number,
  w: number,
  h: number
): { dx: number; dy: number; scale: number; alphaMul: number } {
  const a = op.anim || 'none';
  if (a === 'float') return { dx: 0, dy: Math.sin(t * 2.1 + (op.x ?? 0) * 8) * h * 0.014, scale: 1, alphaMul: 1 };
  if (a === 'sway') return { dx: Math.sin(t * 1.8 + (op.y ?? 0) * 6) * w * 0.01, dy: 0, scale: 1, alphaMul: 1 };
  if (a === 'pulse') return { dx: 0, dy: 0, scale: 1 + Math.sin(t * 3.2) * 0.06, alphaMul: 0.85 + 0.15 * Math.sin(t * 3.2) };
  if (a === 'drift') {
    const span = w * 0.12;
    return { dx: ((t * w * 0.015) % (span * 2)) - span, dy: 0, scale: 1, alphaMul: 1 };
  }
  if (a === 'flicker') return { dx: 0, dy: 0, scale: 1 + Math.sin(t * 14) * 0.04, alphaMul: 0.72 + 0.28 * Math.abs(Math.sin(t * 11)) };
  return { dx: 0, dy: 0, scale: 1, alphaMul: 1 };
}

function drawMotif(
  ctx: CanvasCtx2D,
  op: VectorDrawOp,
  w: number,
  h: number,
  t: number,
  artStyle: ArtStyle
) {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  const x = (op.x ?? 0.5) * w;
  const y = (op.y ?? 0.6) * h;
  const mw = (op.w ?? 0.25) * w;
  const mh = (op.h ?? 0.25) * h;
  const color = op.color || op.fill || '#334155';
  const accent = op.accent || '#f59e0b';
  const count = Math.max(1, Math.min(8, Math.round(op.count ?? 3)));
  const lw = Math.max(1.5, Math.min(w, h) * 0.0025) * cfg.strokeWidthFactor;

  switch (op.motif) {
    case 'mountain_range': {
      ctx.beginPath();
      ctx.moveTo(x - mw * 0.5, y + mh * 0.5);
      const peaks = count + 1;
      for (let i = 0; i <= peaks; i++) {
        const px = x - mw * 0.5 + (i / peaks) * mw;
        const py = i === 0 || i === peaks ? y + mh * 0.5 : y - mh * (0.25 + ((i * 37) % 5) * 0.12);
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (lw > 0.2) {
        ctx.strokeStyle = op.stroke || cfg.strokeColor;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }
    case 'cloud': {
      const puffR = Math.max(8, mh * 0.35);
      const offsets = [
        [-mw * 0.24, 0, puffR * 0.8],
        [0, -puffR * 0.28, puffR * 1.05],
        [mw * 0.24, 0, puffR * 0.8],
      ];
      for (const [ox, oy, r] of offsets) {
        drawStyledCircle(ctx, x + ox, y + oy, r, color, artStyle, 1.5, op.stroke || 'rgba(148,163,184,0.4)');
      }
      break;
    }
    case 'tree': {
      const trunkW = Math.max(6, mw * 0.18);
      const trunkH = mh * 0.45;
      drawStyledRect(ctx, x - trunkW / 2, y - trunkH * 0.2, trunkW, trunkH, '#78350f', artStyle, 2, 3);
      if (op.variant === 'pine') {
        for (let k = 0; k < 3; k++) {
          const ty = y - trunkH * 0.25 - k * mh * 0.22;
          const tw = mw * (0.55 - k * 0.12);
          ctx.beginPath();
          ctx.moveTo(x - tw, ty);
          ctx.lineTo(x, ty - mh * 0.32);
          ctx.lineTo(x + tw, ty);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
          ctx.strokeStyle = cfg.strokeColor;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
      } else {
        drawStyledCircle(ctx, x, y - trunkH * 0.55, mw * 0.36, color, artStyle, 2.2);
        drawStyledCircle(ctx, x - mw * 0.2, y - trunkH * 0.42, mw * 0.24, accent, artStyle, 1.8);
      }
      break;
    }
    case 'building': {
      drawStyledRect(ctx, x - mw / 2, y - mh, mw, mh, color, artStyle, 2.5, 4);
      const cols = Math.max(2, Math.min(4, count));
      const rows = Math.max(2, Math.min(5, Math.round(mh / Math.max(24, mw * 0.35))));
      const winW = (mw * 0.64) / cols;
      const winH = (mh * 0.58) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = x - mw * 0.38 + c * (winW * 1.18);
          const wy = y - mh * 0.88 + r * (winH * 1.25);
          drawStyledRect(ctx, wx, wy, winW * 0.85, winH * 0.72, accent, artStyle, 1.2, 2);
        }
      }
      break;
    }
    case 'pagoda': {
      const tiers = Math.max(2, Math.min(4, count));
      for (let i = 0; i < tiers; i++) {
        const ty = y - i * (mh / tiers) * 0.82;
        const tw = mw * (1 - i * 0.18);
        const th = (mh / tiers) * 0.55;
        drawStyledRect(ctx, x - tw * 0.34, ty - th, tw * 0.68, th, color, artStyle, 2, 2);
        // Mái cong cổ điển
        ctx.beginPath();
        ctx.moveTo(x - tw * 0.54, ty - th * 0.95);
        ctx.quadraticCurveTo(x, ty - th * 1.55, x + tw * 0.54, ty - th * 0.95);
        ctx.lineTo(x + tw * 0.4, ty - th * 0.78);
        ctx.lineTo(x - tw * 0.4, ty - th * 0.78);
        ctx.closePath();
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.strokeStyle = cfg.strokeColor;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }
    case 'lantern': {
      ctx.beginPath();
      ctx.moveTo(x, y - mh * 0.6);
      ctx.lineTo(x, y - mh * 0.25);
      ctx.strokeStyle = cfg.strokeColor;
      ctx.lineWidth = lw;
      ctx.stroke();
      drawStyledEllipse(ctx, x, y, mw * 0.36, mh * 0.36, color, artStyle, 2.2);
      drawStyledEllipse(ctx, x, y, mw * 0.18, mh * 0.22, accent, artStyle, 0);
      drawStyledRect(ctx, x - mw * 0.18, y - mh * 0.42, mw * 0.36, mh * 0.1, '#1e293b', artStyle, 1.5, 2);
      drawStyledRect(ctx, x - mw * 0.16, y + mh * 0.32, mw * 0.32, mh * 0.08, '#1e293b', artStyle, 1.5, 2);
      break;
    }
    case 'water': {
      drawStyledRect(ctx, x - mw / 2, y - mh / 2, mw, mh, color, artStyle, 0, 0);
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, h * 0.004);
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < count + 2; i++) {
        const wy = y - mh * 0.35 + (i / (count + 2)) * mh * 0.75;
        const wx = x - mw * 0.35 + ((i * 53) % 4) * mw * 0.15 + Math.sin(t * 2 + i) * 10;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + mw * 0.12, wy - 4, wx + mw * 0.24, wy);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'archway': {
      const pillarW = mw * 0.16;
      drawStyledRect(ctx, x - mw * 0.48, y - mh, pillarW, mh, color, artStyle, 2.5, 3);
      drawStyledRect(ctx, x + mw * 0.32, y - mh, pillarW, mh, color, artStyle, 2.5, 3);
      drawStyledRect(ctx, x - mw * 0.54, y - mh, mw * 1.08, mh * 0.2, accent, artStyle, 2.5, 6);
      break;
    }
    case 'window': {
      drawStyledRect(ctx, x - mw / 2, y - mh / 2, mw, mh, color, artStyle, 3, 8, accent);
      ctx.beginPath();
      ctx.moveTo(x, y - mh / 2);
      ctx.lineTo(x, y + mh / 2);
      ctx.moveTo(x - mw / 2, y);
      ctx.lineTo(x + mw / 2, y);
      ctx.strokeStyle = accent;
      ctx.lineWidth = lw;
      ctx.stroke();
      break;
    }
    case 'bookshelf': {
      drawStyledRect(ctx, x - mw / 2, y - mh, mw, mh, color, artStyle, 2.5, 4);
      const shelves = Math.max(2, Math.min(4, count));
      const bookColors = ['#ef4444', '#f59e0b', '#38bdf8', '#22c55e', '#a855f7'];
      for (let s = 0; s < shelves; s++) {
        const sy = y - mh + ((s + 1) / (shelves + 0.2)) * mh;
        drawStyledRect(ctx, x - mw * 0.46, sy, mw * 0.92, 4, accent, artStyle, 1, 1);
        for (let b = 0; b < 5; b++) {
          const bw = mw * 0.13;
          const bh = (mh / (shelves + 1)) * (0.55 + ((s + b) % 3) * 0.12);
          drawStyledRect(
            ctx,
            x - mw * 0.42 + b * bw * 1.25,
            sy - bh,
            bw,
            bh,
            bookColors[(s + b) % bookColors.length],
            artStyle,
            1.2,
            2
          );
        }
      }
      break;
    }
    case 'spotlight': {
      ctx.save();
      const grad = ctx.createLinearGradient(x, y - mh, x, y + mh * 0.4);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - mw * 0.1, y - mh);
      ctx.lineTo(x + mw * 0.1, y - mh);
      ctx.lineTo(x + mw * 0.55, y + mh * 0.4);
      ctx.lineTo(x - mw * 0.55, y + mh * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'grid_floor': {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, h * 0.002);
      const topY = y - mh * 0.5;
      const botY = y + mh * 0.5;
      for (let i = 0; i <= 6; i++) {
        const ly = topY + (i / 6) * mh;
        ctx.beginPath();
        ctx.moveTo(x - mw * 0.5, ly);
        ctx.lineTo(x + mw * 0.5, ly);
        ctx.stroke();
      }
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + (i / 4) * mw * 0.25, topY);
        ctx.lineTo(x + (i / 4) * mw * 0.55, botY);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'fire_torch': {
      drawStyledRect(ctx, x - mw * 0.14, y - mh * 0.2, mw * 0.28, mh * 0.6, '#78350f', artStyle, 2, 3);
      const flick = Math.sin(t * 14 + x) * mw * 0.06;
      ctx.beginPath();
      ctx.moveTo(x - mw * 0.26, y - mh * 0.18);
      ctx.quadraticCurveTo(x + flick, y - mh * 0.72, x + mw * 0.26, y - mh * 0.18);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - mw * 0.13, y - mh * 0.18);
      ctx.quadraticCurveTo(x + flick * 0.5, y - mh * 0.5, x + mw * 0.13, y - mh * 0.18);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      break;
    }
    case 'fort': {
      // Đồn lũy: hàng rào cọc nhọn + chòi canh ở giữa (y = chân đồn)
      const stakes = Math.max(6, Math.min(16, count * 4));
      const sw = mw / stakes;
      for (let i = 0; i < stakes; i++) {
        const sx = x - mw / 2 + i * sw;
        const sh = mh * (0.42 + ((i * 37) % 7) * 0.012);
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx, y - sh);
        ctx.lineTo(sx + sw / 2, y - sh - sw * 0.7);
        ctx.lineTo(sx + sw, y - sh);
        ctx.lineTo(sx + sw, y);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? color : shade(color, -14);
        ctx.fill();
        ctx.strokeStyle = cfg.strokeColor;
        ctx.lineWidth = lw * 0.8;
        ctx.stroke();
      }
      // Chòi canh
      const tw = mw * 0.18;
      drawStyledRect(ctx, x - tw * 0.08, y - mh * 0.98, tw * 0.16, mh * 0.98, '#57351a', artStyle, 1.5, 1);
      drawStyledRect(ctx, x - tw * 0.5, y - mh * 0.98, tw, mh * 0.2, color, artStyle, 2, 2);
      ctx.beginPath();
      ctx.moveTo(x - tw * 0.65, y - mh * 0.98);
      ctx.lineTo(x, y - mh * 1.18);
      ctx.lineTo(x + tw * 0.65, y - mh * 0.98);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'war_flag': {
      // Cờ trận phấp phới trên cán dài (y = chân cán)
      const n = Math.max(1, Math.min(5, count));
      for (let k = 0; k < n; k++) {
        const fx = x + (k - (n - 1) / 2) * mw * 0.9;
        const poleH = mh * (1 - (k % 2) * 0.12);
        ctx.beginPath();
        ctx.moveTo(fx, y);
        ctx.lineTo(fx, y - poleH);
        ctx.strokeStyle = '#3f2a14';
        ctx.lineWidth = Math.max(2, lw * 1.2);
        ctx.stroke();
        const fw = mw * 0.75;
        const fh = poleH * 0.32;
        const top = y - poleH;
        ctx.beginPath();
        ctx.moveTo(fx, top);
        for (let i = 0; i <= 8; i++) {
          const px = fx + (i / 8) * fw;
          ctx.lineTo(px, top + Math.sin(t * 5 + i * 0.9 + k) * fh * 0.1 * (i / 8));
        }
        for (let i = 8; i >= 0; i--) {
          const px = fx + (i / 8) * fw;
          ctx.lineTo(px, top + fh + Math.sin(t * 5 + i * 0.9 + k) * fh * 0.1 * (i / 8));
        }
        ctx.closePath();
        ctx.fillStyle = k % 2 ? accent : color;
        ctx.fill();
        ctx.strokeStyle = cfg.strokeColor;
        ctx.lineWidth = lw * 0.8;
        ctx.stroke();
      }
      break;
    }
    case 'tent': {
      // Lều trại quân (y = chân lều), count = số lều
      const n = Math.max(1, Math.min(5, count));
      for (let k = 0; k < n; k++) {
        const s = 1 - k * 0.14;
        const tx = x + (k - (n - 1) / 2) * mw * 0.7;
        const tw = mw * 0.62 * s;
        const th = mh * s;
        ctx.beginPath();
        ctx.moveTo(tx - tw / 2, y);
        ctx.lineTo(tx, y - th);
        ctx.lineTo(tx + tw / 2, y);
        ctx.closePath();
        ctx.fillStyle = k % 2 ? shade(color, -12) : color;
        ctx.fill();
        ctx.strokeStyle = cfg.strokeColor;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx - tw * 0.12, y);
        ctx.lineTo(tx, y - th * 0.55);
        ctx.lineTo(tx + tw * 0.12, y);
        ctx.closePath();
        ctx.fillStyle = '#1c1917';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(tx, y - th);
        ctx.lineTo(tx, y - th * 1.22);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx, y - th * 1.22);
        ctx.lineTo(tx + tw * 0.2, y - th * 1.16 + Math.sin(t * 5 + k) * 2);
        ctx.lineTo(tx, y - th * 1.1);
        ctx.fillStyle = accent;
        ctx.fill();
      }
      break;
    }
    case 'city_gate': {
      // Cổng thành: tường + cửa vòm + lầu mái cong (y = chân cổng)
      drawStyledRect(ctx, x - mw / 2, y - mh * 0.62, mw, mh * 0.62, color, artStyle, 2.5, 2);
      // Lỗ châu mai
      const merlons = 7;
      for (let i = 0; i < merlons; i++) {
        const mx = x - mw / 2 + (i + 0.15) * (mw / merlons);
        drawStyledRect(ctx, mx, y - mh * 0.7, (mw / merlons) * 0.6, mh * 0.08, color, artStyle, 1.6, 1);
      }
      // Cửa vòm
      ctx.beginPath();
      ctx.moveTo(x - mw * 0.13, y);
      ctx.lineTo(x - mw * 0.13, y - mh * 0.3);
      ctx.arc(x, y - mh * 0.3, mw * 0.13, Math.PI, 0);
      ctx.lineTo(x + mw * 0.13, y);
      ctx.closePath();
      ctx.fillStyle = '#1c1917';
      ctx.fill();
      // Lầu
      drawStyledRect(ctx, x - mw * 0.26, y - mh * 0.86, mw * 0.52, mh * 0.16, shade(color, 10), artStyle, 2, 2);
      ctx.beginPath();
      ctx.moveTo(x - mw * 0.36, y - mh * 0.86);
      ctx.quadraticCurveTo(x, y - mh * 1.08, x + mw * 0.36, y - mh * 0.86);
      ctx.lineTo(x + mw * 0.3, y - mh * 0.8);
      ctx.lineTo(x - mw * 0.3, y - mh * 0.8);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = cfg.strokeColor;
      ctx.lineWidth = lw;
      ctx.stroke();
      break;
    }
    case 'smoke_column': {
      // Cột khói bốc cao, uốn theo gió (y = chân khói)
      const puffs = 9;
      ctx.save();
      for (let i = 0; i < puffs; i++) {
        const k = i / (puffs - 1);
        const rise = (k + t * 0.05) % 1;
        const px = x + Math.sin(rise * 3 + t * 0.6) * mw * 0.18 + rise * mw * 0.35;
        const py = y - rise * mh;
        const r = mw * (0.12 + rise * 0.3);
        ctx.globalAlpha = 0.5 * (1 - rise * 0.75);
        ctx.fillStyle = i % 2 ? color : shade(color, 18);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'bamboo': {
      // Bụi tre: nhiều thân có đốt, lá ngả theo gió (y = gốc)
      const stems = Math.max(3, Math.min(9, count * 2));
      const rng = mulberry32(Math.round(x * 13 + y * 7));
      for (let i = 0; i < stems; i++) {
        const bx = x - mw / 2 + (i + 0.5) * (mw / stems) + (rng() - 0.5) * mw * 0.05;
        const bh = mh * (0.7 + rng() * 0.3);
        const lean = (rng() - 0.5) * mw * 0.25 + Math.sin(t * 1.3 + i) * mw * 0.015;
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.quadraticCurveTo(bx + lean * 0.3, y - bh * 0.5, bx + lean, y - bh);
        ctx.strokeStyle = i % 2 ? color : shade(color, -15);
        ctx.lineWidth = Math.max(2, mw * 0.025);
        ctx.stroke();
        // Đốt tre
        for (let j = 1; j < 5; j++) {
          const jy = y - (bh * j) / 5;
          const jx = bx + lean * Math.pow(j / 5, 2);
          ctx.beginPath();
          ctx.moveTo(jx - mw * 0.016, jy);
          ctx.lineTo(jx + mw * 0.016, jy);
          ctx.strokeStyle = shade(color, -30);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        // Chùm lá
        ctx.fillStyle = accent;
        for (let l = 0; l < 4; l++) {
          const lx = bx + lean + (l - 1.5) * mw * 0.03;
          const ly = y - bh + l * mh * 0.03;
          ctx.beginPath();
          ctx.ellipse(lx, ly, mw * 0.05, mh * 0.012, -0.5 + l * 0.35 + Math.sin(t * 2 + i) * 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'bridge': {
      // Cầu vòm gỗ/đá bắc qua (y = mặt nước)
      ctx.beginPath();
      ctx.moveTo(x - mw / 2, y);
      ctx.quadraticCurveTo(x, y - mh * 1.4, x + mw / 2, y);
      ctx.lineTo(x + mw / 2, y - mh * 0.12);
      ctx.quadraticCurveTo(x, y - mh * 1.55, x - mw / 2, y - mh * 0.12);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = cfg.strokeColor;
      ctx.lineWidth = lw;
      ctx.stroke();
      // Lan can
      const posts = 7;
      for (let i = 0; i <= posts; i++) {
        const k = i / posts;
        const px = x - mw / 2 + k * mw;
        const py = y - mh * 0.12 - Math.sin(k * Math.PI) * mh * 0.72;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py - mh * 0.22);
        ctx.strokeStyle = accent;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
      break;
    }
    case 'ship': {
      const bob = Math.sin(t * 2 + x) * h * 0.008;
      ctx.save();
      ctx.translate(0, bob);
      ctx.beginPath();
      ctx.moveTo(x - mw * 0.45, y);
      ctx.lineTo(x + mw * 0.45, y);
      ctx.lineTo(x + mw * 0.3, y + mh * 0.32);
      ctx.lineTo(x - mw * 0.3, y + mh * 0.32);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = cfg.strokeColor;
      ctx.lineWidth = lw;
      ctx.stroke();
      // Cột buồm & cánh buồm
      drawStyledRect(ctx, x - 3, y - mh * 0.65, 6, mh * 0.65, '#78350f', artStyle, 1.5, 1);
      ctx.beginPath();
      ctx.moveTo(x + 3, y - mh * 0.62);
      ctx.quadraticCurveTo(x + mw * 0.38, y - mh * 0.35, x + 3, y - mh * 0.08);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
  }
}

function drawVectorOp(
  ctx: CanvasCtx2D,
  op: VectorDrawOp,
  w: number,
  h: number,
  t: number,
  artStyle: ArtStyle
) {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  const { dx, dy, scale, alphaMul } = animOffsets(op, t, w, h);
  ctx.save();
  if (op.alpha !== undefined || alphaMul !== 1) {
    ctx.globalAlpha = Math.max(0.02, Math.min(1, (op.alpha ?? 1) * alphaMul));
  }

  const cx = (op.x ?? 0.5) * w;
  const cy = (op.y ?? 0.5) * h;
  if (dx !== 0 || dy !== 0) ctx.translate(dx, dy);
  if (op.rotateDeg || scale !== 1) {
    ctx.translate(cx, cy);
    if (op.rotateDeg) ctx.rotate((op.rotateDeg * Math.PI) / 180);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }

  if (op.op === 'motif') {
    drawMotif(ctx, op, w, h, t, artStyle);
    ctx.restore();
    return;
  }

  const fill = op.fill;
  const stroke = op.stroke ?? cfg.strokeColor;
  const lw = (op.lineWidth ?? 2) * cfg.strokeWidthFactor;
  if (op.dashed) ctx.setLineDash([8, 6]);

  if (op.op === 'rect') {
    const rw = (op.w ?? 0.15) * w;
    const rh = (op.h ?? 0.15) * h;
    drawRoundedRectPath(ctx, cx, cy, rw, rh, op.radius ?? 6);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (op.stroke || (!fill && lw > 0)) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  } else if (op.op === 'circle') {
    const r = (op.r ?? 0.08) * Math.min(w, h);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, r), 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (op.stroke) {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  } else if (op.op === 'ellipse') {
    const rx = (op.rx ?? 0.12) * w;
    const ry = (op.ry ?? 0.08) * h;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (op.stroke) {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  } else if (op.op === 'polygon' && Array.isArray(op.points) && op.points.length >= 3) {
    ctx.beginPath();
    ctx.moveTo(op.points[0][0] * w, op.points[0][1] * h);
    for (let i = 1; i < op.points.length; i++) {
      ctx.lineTo(op.points[i][0] * w, op.points[i][1] * h);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (op.stroke) {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  } else if (op.op === 'line') {
    ctx.beginPath();
    ctx.moveTo((op.x1 ?? 0) * w, (op.y1 ?? 0) * h);
    ctx.lineTo((op.x2 ?? 1) * w, (op.y2 ?? 1) * h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.stroke();
  } else if (op.op === 'arc') {
    const r = (op.r ?? 0.1) * Math.min(w, h);
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      Math.max(1, r),
      ((op.startDeg ?? 0) * Math.PI) / 180,
      ((op.endDeg ?? 180) * Math.PI) / 180
    );
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  } else if (op.op === 'text' && op.text) {
    const fs = Math.max(12, Math.round((op.size ?? 28) * (h / 1080)));
    ctx.font = getFontString(fs, '800', artStyle);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (op.bg) {
      const tw = ctx.measureText(op.text).width + fs;
      drawStyledRect(ctx, cx - tw / 2, cy - fs * 0.8, tw, fs * 1.6, op.bg, artStyle, 2, 8);
    }
    ctx.fillStyle = fill || '#ffffff';
    ctx.fillText(op.text, cx, cy);
  }

  ctx.restore();
}

function hexToRgb(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '148, 163, 184';
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/** Chất liệu mặt đất: nét lặp có hạt giống cố định (không nhấp nháy giữa các khung hình) */
function drawGroundDetail(
  ctx: CanvasCtx2D,
  kind: NonNullable<CustomBackgroundSpec['groundDetail']>,
  groundTop: string,
  hy: number,
  w: number,
  h: number,
  t: number
): void {
  if (kind === 'none') return;
  const rng = mulberry32(4242);
  const gh = h - hy;
  ctx.save();
  if (kind === 'grass' || kind === 'dirt' || kind === 'sand' || kind === 'snow') {
    const col = kind === 'grass' ? shade(groundTop, 18) : kind === 'snow' ? '#ffffff' : shade(groundTop, -18);
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = Math.max(1, h * 0.002);
    const n = kind === 'grass' ? 90 : 60;
    for (let i = 0; i < n; i++) {
      const depth = Math.pow(rng(), 1.6); // dày hơn ở gần
      const y = hy + depth * gh;
      const x = rng() * w;
      const s = (0.4 + depth) * h * 0.012;
      ctx.globalAlpha = 0.25 + depth * 0.35;
      if (kind === 'grass') {
        const sway = Math.sin(t * 1.5 + x * 0.01) * s * 0.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - s * 0.3 + sway, y - s);
        ctx.moveTo(x, y);
        ctx.lineTo(x + s * 0.35 + sway, y - s * 0.85);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(x, y, s * 0.6, s * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'stone' || kind === 'tile_floor' || kind === 'wood_floor') {
    // Đường lát phối cảnh: các hàng ngang dày dần về phía gần + đường hội tụ về giữa
    ctx.strokeStyle = shade(groundTop, -28);
    ctx.lineWidth = Math.max(1, h * 0.0018);
    ctx.globalAlpha = 0.45;
    const rows = kind === 'wood_floor' ? 9 : 7;
    for (let r = 1; r <= rows; r++) {
      const y = hy + Math.pow(r / rows, 1.7) * gh;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    if (kind !== 'wood_floor') {
      const cols = 10;
      for (let c = -cols; c <= cols; c++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + c * w * 0.06, hy);
        ctx.lineTo(w / 2 + c * w * 0.22, h);
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < 26; i++) {
        const y = hy + Math.pow(rng(), 1.3) * gh;
        const x = rng() * w;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + gh * 0.08);
        ctx.stroke();
      }
    }
  } else if (kind === 'water') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = Math.max(1, h * 0.002);
    for (let i = 0; i < 34; i++) {
      const depth = rng();
      const y = hy + depth * gh;
      const len = (0.02 + depth * 0.05) * w;
      const x = ((rng() * w + t * (10 + depth * 30)) % (w + len)) - len;
      ctx.globalAlpha = 0.2 + depth * 0.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Biến thể bối cảnh theo địa điểm: vật mốc ở xa (motif) rồi phủ sắc màu.
 * Vẽ sau bối cảnh gốc, trước lớp ngày/đêm & hiệu ứng không khí.
 */
export function drawBackgroundVariant(
  ctx: CanvasCtx2D,
  variant: BackgroundVariant | undefined,
  w: number,
  h: number,
  t: number,
  artStyle: ArtStyle
): void {
  if (!variant) return;
  for (const op of (variant.landmarks ?? []).slice(0, 4)) {
    if (op.op !== 'motif') continue;
    drawVectorOp(ctx, op, w, h, t, artStyle);
  }
  const tint = variant.tint ?? 'none';
  if (tint === 'none') return;
  ctx.save();
  const fillAll = (style: string | ReturnType<CanvasCtx2D['createLinearGradient']>) => {
    ctx.fillStyle = style as any;
    ctx.fillRect(0, 0, w, h);
  };
  if (tint === 'warm') fillAll('rgba(251, 146, 60, 0.11)');
  else if (tint === 'cool') fillAll('rgba(56, 189, 248, 0.11)');
  else if (tint === 'gold') fillAll('rgba(234, 179, 8, 0.11)');
  else if (tint === 'mist') fillAll('rgba(226, 232, 240, 0.16)');
  else if (tint === 'dusk') fillAll('rgba(76, 29, 149, 0.16)');
  else if (tint === 'dawn') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(244, 114, 182, 0.16)');
    g.addColorStop(0.6, 'rgba(253, 224, 71, 0.08)');
    g.addColorStop(1, 'rgba(253, 224, 71, 0)');
    fillAll(g);
  } else if (tint === 'ember') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(69, 10, 10, 0.20)');
    g.addColorStop(0.55, 'rgba(234, 88, 12, 0.10)');
    g.addColorStop(1, 'rgba(234, 88, 12, 0.18)');
    fillAll(g);
  }
  ctx.restore();
}

/**
 * Vẽ bối cảnh tùy chỉnh do AI thiết kế từ kịch bản (hoàn toàn bằng Canvas 2D vector, isomorphic).
 */
export function drawCustomBackground(
  ctx: CanvasCtx2D,
  spec: CustomBackgroundSpec,
  width: number,
  height: number,
  timeSec: number,
  timeOfDay: 'day' | 'sunset' | 'night',
  artStyle: ArtStyle
): void {
  const hy = Math.max(0.25, Math.min(0.88, spec.horizonY || 0.68)) * height;

  // 1. Nền trời / tường trên
  const skyGrad = ctx.createLinearGradient(0, 0, 0, hy);
  skyGrad.addColorStop(0, spec.skyTop || '#1e3a5f');
  if (spec.skyMid) skyGrad.addColorStop(0.55, spec.skyMid);
  skyGrad.addColorStop(1, spec.skyBottom || '#93c5fd');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, hy + 2);

  // 2. Thiên thể (mặt trời, trăng, hành tinh, sao)
  if (spec.celestial && spec.celestial.kind !== 'none') {
    const cx = Math.max(0.05, Math.min(0.95, spec.celestial.x)) * width;
    const cy = Math.max(0.05, Math.min(0.8, spec.celestial.y)) * height;
    const r = Math.max(12, spec.celestial.radius * Math.min(width, height));
    const col = spec.celestial.color || (spec.celestial.kind === 'moon' ? '#fef9c3' : '#fde047');

    if (spec.celestial.kind === 'stars' || timeOfDay === 'night') {
      const rng = mulberry32(9911);
      ctx.save();
      for (let i = 0; i < 42; i++) {
        const sx = rng() * width;
        const sy = rng() * hy * 0.88;
        const sr = 1 + rng() * 2.2;
        ctx.globalAlpha = 0.4 + 0.55 * Math.abs(Math.sin(timeSec * 2 + i));
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (spec.celestial.kind === 'sun' || spec.celestial.kind === 'moon') {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawStyledCircle(ctx, cx, cy, r, col, artStyle, 2, 'rgba(255,255,255,0.4)');
    } else if (spec.celestial.kind === 'planet') {
      drawStyledCircle(ctx, cx, cy, r, col, artStyle, 2.5);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.7, r * 0.38, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Lớp XA (núi, mây, thành xa…) vẽ trước mặt đất, rồi phủ sương chân trời → cảm giác chiều sâu
  const ops = (spec.layers || []).slice(0, 40);
  const depthOf = (op: VectorDrawOp) => op.depth ?? (op.motif === 'mountain_range' || op.motif === 'cloud' ? 'far' : 'mid');
  for (const op of ops) if (depthOf(op) === 'far') drawVectorOp(ctx, op, width, height, timeSec, artStyle);
  const haze = Math.max(0, Math.min(0.6, spec.haze ?? 0.22));
  if (haze > 0) {
    const hz = ctx.createLinearGradient(0, hy - height * 0.22, 0, hy + height * 0.04);
    const base = hexToRgb(spec.skyBottom || '#93c5fd');
    hz.addColorStop(0, `rgba(${base}, 0)`);
    hz.addColorStop(0.75, `rgba(${base}, ${haze.toFixed(2)})`);
    hz.addColorStop(1, `rgba(${base}, ${(haze * 0.6).toFixed(2)})`);
    ctx.fillStyle = hz;
    ctx.fillRect(0, hy - height * 0.22, width, height * 0.26);
  }

  // 4. Mặt đất / sàn nhà + chất liệu
  const gGrad = ctx.createLinearGradient(0, hy, 0, height);
  gGrad.addColorStop(0, spec.groundTop || '#334155');
  gGrad.addColorStop(1, spec.groundBottom || '#0f172a');
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, hy, width, height - hy);
  drawGroundDetail(ctx, spec.groundDetail ?? 'none', spec.groundTop || '#334155', hy, width, height, timeSec);

  // 5. Lớp GIỮA rồi lớp GẦN (tiền cảnh)
  for (const op of ops) if (depthOf(op) === 'mid') drawVectorOp(ctx, op, width, height, timeSec, artStyle);
  for (const op of ops) if (depthOf(op) === 'near') drawVectorOp(ctx, op, width, height, timeSec, artStyle);

  // 6. Lớp sắc ánh sáng tổng thể
  if (spec.lighting === 'warm') {
    ctx.save();
    ctx.fillStyle = 'rgba(251, 146, 60, 0.08)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (spec.lighting === 'cool') {
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (spec.lighting === 'dramatic') {
    ctx.save();
    const vg = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.25,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (spec.lighting === 'vintage') {
    ctx.save();
    ctx.fillStyle = 'rgba(180, 130, 70, 0.12)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

/**
 * Vẽ các lớp chi tiết vector tùy chỉnh gắn trên nhân vật ('back' | 'body' | 'head').
 * Hệ tọa độ tính theo đơn vị u (gốc chân nhân vật = (0, 0), đầu khoảng y = -0.78).
 */
export function drawCharacterCustomLayers(
  ctx: CanvasCtx2D,
  layers: CharacterCustomLayer[] | undefined,
  anchor: 'back' | 'body' | 'head',
  u: number,
  _t: number,
  artStyle: ArtStyle
): void {
  if (!layers || layers.length === 0) return;
  const cfg = ART_STYLE_CONFIGS[artStyle];
  const filtered = layers.filter((l) => l.anchor === anchor).slice(0, 12);
  for (const layer of filtered) {
    ctx.save();
    if (layer.alpha !== undefined) {
      ctx.globalAlpha = Math.max(0.05, Math.min(1, layer.alpha));
    }
    const lw = (layer.lineWidth ?? 2) * cfg.strokeWidthFactor;
    const stroke = layer.stroke || cfg.strokeColor;
    const cx = (layer.x ?? 0) * u;
    const cy = (layer.y ?? -0.5) * u;

    if (layer.op === 'rect') {
      const rw = (layer.w ?? 0.2) * u;
      const rh = (layer.h ?? 0.2) * u;
      drawRoundedRectPath(ctx, cx, cy, rw, rh, layer.radius ?? 4);
      if (layer.fill) {
        ctx.fillStyle = layer.fill;
        ctx.fill();
      }
      if (layer.stroke || !layer.fill) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    } else if (layer.op === 'circle') {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, (layer.r ?? 0.08) * u), 0, Math.PI * 2);
      if (layer.fill) {
        ctx.fillStyle = layer.fill;
        ctx.fill();
      }
      if (layer.stroke || !layer.fill) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    } else if (layer.op === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy,
        Math.max(1, (layer.rx ?? 0.1) * u),
        Math.max(1, (layer.ry ?? 0.06) * u),
        0,
        0,
        Math.PI * 2
      );
      if (layer.fill) {
        ctx.fillStyle = layer.fill;
        ctx.fill();
      }
      if (layer.stroke || !layer.fill) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    } else if (layer.op === 'polygon' && Array.isArray(layer.points) && layer.points.length >= 3) {
      ctx.beginPath();
      ctx.moveTo(layer.points[0][0] * u, layer.points[0][1] * u);
      for (let i = 1; i < layer.points.length; i++) {
        ctx.lineTo(layer.points[i][0] * u, layer.points[i][1] * u);
      }
      ctx.closePath();
      if (layer.fill) {
        ctx.fillStyle = layer.fill;
        ctx.fill();
      }
      if (layer.stroke || !layer.fill) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    } else if (layer.op === 'line') {
      ctx.beginPath();
      ctx.moveTo((layer.x1 ?? 0) * u, (layer.y1 ?? -0.5) * u);
      ctx.lineTo((layer.x2 ?? 0.1) * u, (layer.y2 ?? -0.4) * u);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (layer.op === 'arc') {
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        Math.max(1, (layer.r ?? 0.1) * u),
        ((layer.startDeg ?? 0) * Math.PI) / 180,
        ((layer.endDeg ?? 180) * Math.PI) / 180
      );
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    ctx.restore();
  }
}
