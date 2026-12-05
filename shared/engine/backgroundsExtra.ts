/**
 * Bối cảnh bổ sung: bãi biển, nhà bếp, bệnh viện, phòng xử án, sân vận động, bảo tàng.
 * Vẽ theo tỉ lệ khung (w, h) nên dùng được cho cả 16:9 lẫn 9:16; nhân vật đứng ở ~85–88% chiều cao.
 */
import type { ArtStyle } from '../types.js';
import { type CanvasCtx2D, drawStyledCircle, drawStyledEllipse, drawStyledRect, getFontString } from './styleUtils.js';

type Sky = { top: string; bottom: string; cloud: string };

function vGrad(ctx: CanvasCtx2D, y0: number, y1: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function sky(ctx: CanvasCtx2D, w: number, horizon: number, t: number, s: Sky) {
  ctx.fillStyle = vGrad(ctx, 0, horizon, [[0, s.top], [1, s.bottom]]);
  ctx.fillRect(0, 0, w, horizon);
  ctx.fillStyle = s.cloud;
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < 3; i++) {
    const x = ((i * 0.37 + t * 0.006) % 1.2) * w - w * 0.1;
    const y = horizon * (0.18 + i * 0.16);
    const r = Math.min(w, horizon) * 0.06;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 1.1, y - r * 0.35, r * 1.2, 0, Math.PI * 2);
    ctx.arc(x + r * 2.2, y, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBaiBien(ctx: CanvasCtx2D, w: number, h: number, t: number, s: Sky, art: ArtStyle) {
  const horizon = h * 0.5;
  sky(ctx, w, horizon, t, s);
  const unit = Math.min(w, h);
  // mặt trời
  ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
  ctx.beginPath();
  ctx.arc(w * 0.78, horizon * 0.42, unit * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // biển
  ctx.fillStyle = vGrad(ctx, horizon, h * 0.7, [[0, '#0ea5e9'], [1, '#38bdf8']]);
  ctx.fillRect(0, horizon, w, h * 0.22);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1.5, unit * 0.004);
  for (let row = 0; row < 4; row++) {
    const y = horizon + h * (0.03 + row * 0.045);
    ctx.beginPath();
    for (let x = -w * 0.1; x < w * 1.1; x += w * 0.12) {
      const xx = x + ((t * 18 * (row % 2 ? 1 : -1)) % (w * 0.12));
      ctx.moveTo(xx, y);
      ctx.quadraticCurveTo(xx + w * 0.03, y - h * 0.008, xx + w * 0.06, y);
    }
    ctx.stroke();
  }
  // sóng vỗ bờ + cát
  const foam = Math.sin(t * 1.4) * h * 0.008;
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.7 + foam);
  for (let x = 0; x <= w; x += w / 12) ctx.lineTo(x, h * 0.7 + foam + Math.sin(x / w * 12 + t) * h * 0.006);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, unit * 0.006);
  ctx.stroke();
  // cây dừa
  const palm = (x: number, base: number, k: number) => {
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = unit * 0.022 * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + unit * 0.06 * k, base - unit * 0.22 * k, x + unit * 0.02 * k, base - unit * 0.4 * k);
    ctx.stroke();
    const tx = x + unit * 0.02 * k;
    const ty = base - unit * 0.4 * k;
    const sway = Math.sin(t * 1.2) * 0.08;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI + (i / 5) * Math.PI + sway;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(a);
      drawStyledEllipse(ctx, unit * 0.1 * k, 0, unit * 0.11 * k, unit * 0.025 * k, i % 2 ? '#16a34a' : '#22c55e', art, 2);
      ctx.restore();
    }
  };
  palm(w * 0.08, h * 0.8, 1.1);
  palm(w * 0.94, h * 0.78, 0.9);
  // ô dù
  ctx.save();
  ctx.translate(w * 0.7, h * 0.8);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(2, unit * 0.006);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-unit * 0.02, -unit * 0.2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-unit * 0.02, -unit * 0.2);
    ctx.arc(-unit * 0.02, -unit * 0.2, unit * 0.12, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#ffffff' : '#ef4444';
    ctx.fill();
  }
  ctx.restore();
}

function drawNhaBep(ctx: CanvasCtx2D, w: number, h: number, t: number, art: ArtStyle) {
  const unit = Math.min(w, h);
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(0, 0, w, h);
  // gạch ốp tường
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  const tile = unit * 0.06;
  for (let y = h * 0.34; y < h * 0.62; y += tile) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 0; x < w; x += tile) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.34);
    ctx.lineTo(x, h * 0.62);
    ctx.stroke();
  }
  // tủ trên
  for (let i = 0; i < 4; i++) {
    drawStyledRect(ctx, w * (0.06 + i * 0.12), h * 0.06, w * 0.11, h * 0.24, '#a7f3d0', art, 2.5, 6);
    drawStyledCircle(ctx, w * (0.06 + i * 0.12) + w * (i % 2 ? 0.015 : 0.095), h * 0.2, unit * 0.008, '#475569', art, 1);
  }
  // cửa sổ
  drawStyledRect(ctx, w * 0.6, h * 0.08, w * 0.3, h * 0.26, '#bae6fd', art, 4, 6, '#ffffff');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(w * 0.745, h * 0.08, w * 0.01, h * 0.26);
  // kệ bếp
  drawStyledRect(ctx, 0, h * 0.62, w, h * 0.06, '#e2e8f0', art, 2.5, 2);
  drawStyledRect(ctx, 0, h * 0.68, w, h * 0.32, '#6ee7b7', art, 2.5, 0);
  for (let i = 0; i < 6; i++) drawStyledRect(ctx, w * (0.02 + i * 0.165), h * 0.71, w * 0.15, h * 0.26, '#a7f3d0', art, 2, 6);
  // nồi bốc khói
  const px = w * 0.24;
  drawStyledRect(ctx, px - unit * 0.07, h * 0.62 - unit * 0.09, unit * 0.14, unit * 0.09, '#94a3b8', art, 2.5, 6);
  drawStyledRect(ctx, px - unit * 0.08, h * 0.62 - unit * 0.1, unit * 0.16, unit * 0.02, '#64748b', art, 2, 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = Math.max(2, unit * 0.006);
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.6 + i / 3) % 1;
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    const x = px + (i - 1) * unit * 0.035;
    const y = h * 0.62 - unit * 0.11 - k * unit * 0.12;
    ctx.moveTo(x, y + unit * 0.04);
    ctx.quadraticCurveTo(x + unit * 0.02, y + unit * 0.02, x, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // bình hoa quả
  drawStyledEllipse(ctx, w * 0.82, h * 0.6, unit * 0.08, unit * 0.025, '#fcd34d', art, 2);
  drawStyledCircle(ctx, w * 0.8, h * 0.585, unit * 0.025, '#ef4444', art, 1.5);
  drawStyledCircle(ctx, w * 0.84, h * 0.585, unit * 0.025, '#f97316', art, 1.5);
}

function drawBenhVien(ctx: CanvasCtx2D, w: number, h: number, t: number, art: ArtStyle) {
  const unit = Math.min(w, h);
  ctx.fillStyle = vGrad(ctx, 0, h * 0.72, [[0, '#ecfeff'], [1, '#cffafe']]);
  ctx.fillRect(0, 0, w, h * 0.72);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(0, h * 0.5, w, h * 0.02);
  // dấu chữ thập
  const cx = w * 0.18;
  const cy = h * 0.2;
  const c = unit * 0.05;
  drawStyledRect(ctx, cx - c * 1.6, cy - c * 1.6, c * 3.2, c * 3.2, '#ffffff', art, 2.5, 10);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(cx - c * 0.35, cy - c * 1.1, c * 0.7, c * 2.2);
  ctx.fillRect(cx - c * 1.1, cy - c * 0.35, c * 2.2, c * 0.7);
  // màn hình nhịp tim
  const mx = w * 0.62;
  const my = h * 0.12;
  const mw = w * 0.28;
  const mh = h * 0.22;
  drawStyledRect(ctx, mx, my, mw, mh, '#0f172a', art, 3, 8);
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = Math.max(2, unit * 0.005);
  ctx.beginPath();
  const off = (t * 0.35) % 1;
  for (let i = 0; i <= 40; i++) {
    const k = i / 40;
    const x = mx + mw * 0.05 + k * mw * 0.9;
    const ph = (k + off) % 0.5;
    let y = my + mh * 0.55;
    if (ph > 0.2 && ph < 0.24) y -= mh * 0.32;
    else if (ph >= 0.24 && ph < 0.27) y += mh * 0.18;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // giường bệnh + rèm
  drawStyledRect(ctx, w * 0.6, h * 0.6, w * 0.34, h * 0.1, '#ffffff', art, 2.5, 8);
  drawStyledRect(ctx, w * 0.58, h * 0.52, w * 0.04, h * 0.24, '#94a3b8', art, 2, 4);
  drawStyledEllipse(ctx, w * 0.65, h * 0.585, unit * 0.06, unit * 0.025, '#bfdbfe', art, 2);
  ctx.fillStyle = 'rgba(94, 234, 212, 0.55)';
  for (let i = 0; i < 4; i++) ctx.fillRect(w * (0.36 + i * 0.045), h * 0.08, w * 0.035, h * 0.5);
}

function drawToaAn(ctx: CanvasCtx2D, w: number, h: number, _t: number, art: ArtStyle) {
  const unit = Math.min(w, h);
  ctx.fillStyle = vGrad(ctx, 0, h, [[0, '#78350f'], [1, '#451a03']]);
  ctx.fillRect(0, 0, w, h);
  // ốp gỗ dọc
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect((w / 9) * i, 0, w / 9, h * 0.72);
  }
  // quốc huy / biểu tượng cân
  const cx = w * 0.5;
  const cy = h * 0.16;
  drawStyledCircle(ctx, cx, cy, unit * 0.075, '#facc15', art, 3);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = Math.max(2, unit * 0.006);
  ctx.beginPath();
  ctx.moveTo(cx, cy - unit * 0.045);
  ctx.lineTo(cx, cy + unit * 0.045);
  ctx.moveTo(cx - unit * 0.045, cy - unit * 0.02);
  ctx.lineTo(cx + unit * 0.045, cy - unit * 0.02);
  ctx.stroke();
  // bục thẩm phán
  drawStyledRect(ctx, w * 0.28, h * 0.32, w * 0.44, h * 0.2, '#92400e', art, 3, 6);
  drawStyledRect(ctx, w * 0.26, h * 0.3, w * 0.48, h * 0.035, '#b45309', art, 2.5, 4);
  // búa
  drawStyledRect(ctx, w * 0.62, h * 0.285, unit * 0.06, unit * 0.025, '#451a03', art, 2, 3);
  // cờ hai bên
  for (const x of [0.12, 0.88]) {
    drawStyledRect(ctx, w * x - unit * 0.005, h * 0.1, unit * 0.01, h * 0.5, '#d4d4d8', art, 1.5, 2);
    drawStyledRect(ctx, w * x, h * 0.12, w * 0.06 * (x < 0.5 ? 1 : -1), h * 0.12, '#dc2626', art, 2, 2);
  }
  // sàn & lan can
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  drawStyledRect(ctx, 0, h * 0.62, w, h * 0.025, '#b45309', art, 2, 2);
  for (let x = w * 0.03; x < w; x += w * 0.06) drawStyledRect(ctx, x, h * 0.645, unit * 0.012, h * 0.075, '#a16207', art, 1.5, 2);
}

function drawSanVanDong(ctx: CanvasCtx2D, w: number, h: number, t: number, s: Sky, art: ArtStyle) {
  const unit = Math.min(w, h);
  sky(ctx, w, h * 0.3, t, s);
  // khán đài
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, h * 0.22, w, h * 0.34);
  const colors = ['#f43f5e', '#facc15', '#38bdf8', '#a3e635', '#f97316', '#e879f9'];
  const r = Math.max(2, unit * 0.012);
  let n = 0;
  for (let row = 0; row < 7; row++) {
    const y = h * (0.25 + row * 0.042);
    for (let x = r * 2; x < w; x += r * 3.2) {
      n++;
      const jump = Math.sin(t * 6 + n * 0.7) > 0.85 ? -r * 1.2 : 0;
      ctx.fillStyle = colors[(n * 7 + row) % colors.length];
      ctx.beginPath();
      ctx.arc(x + (row % 2) * r * 1.5, y + jump, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // đèn sân
  for (const x of [0.06, 0.94]) {
    drawStyledRect(ctx, w * x - unit * 0.006, h * 0.02, unit * 0.012, h * 0.22, '#94a3b8', art, 1.5, 2);
    drawStyledRect(ctx, w * x - unit * 0.04, h * 0.01, unit * 0.08, unit * 0.04, '#f8fafc', art, 2, 4);
  }
  // biển quảng cáo
  drawStyledRect(ctx, 0, h * 0.54, w, h * 0.05, '#1d4ed8', art, 2, 0);
  ctx.fillStyle = '#ffffff';
  ctx.font = getFontString(h * 0.03, '800', art);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let x = w * 0.15; x < w; x += w * 0.35) ctx.fillText('CỐ LÊN!', x, h * 0.565);
  // mặt cỏ sọc
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#22c55e' : '#16a34a';
    ctx.fillRect(0, h * (0.59 + i * 0.0513), w, h * 0.0513 + 1);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, unit * 0.005);
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.8, w * 0.16, h * 0.08, 0, 0, Math.PI * 2);
  ctx.moveTo(w * 0.5, h * 0.59);
  ctx.lineTo(w * 0.5, h);
  ctx.stroke();
}

function drawBaoTang(ctx: CanvasCtx2D, w: number, h: number, t: number, art: ArtStyle) {
  const unit = Math.min(w, h);
  ctx.fillStyle = '#f5f5f4';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e7e5e4';
  ctx.fillRect(0, 0, w, h * 0.06);
  // sàn đá hoa cương bóng
  ctx.fillStyle = vGrad(ctx, h * 0.72, h, [[0, '#d6d3d1'], [1, '#a8a29e']]);
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.strokeStyle = 'rgba(120,113,108,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += unit * 0.12) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.72);
    ctx.lineTo(x - w * 0.05, h);
    ctx.stroke();
  }
  // tranh treo tường có đèn rọi
  const frames: [number, string][] = [[0.08, '#0ea5e9'], [0.4, '#f59e0b'], [0.72, '#10b981']];
  for (const [fx, col] of frames) {
    const x = w * fx;
    const fw = w * 0.2;
    const fh = h * 0.22;
    const y = h * 0.16;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
    ctx.beginPath();
    ctx.moveTo(x + fw * 0.5 - unit * 0.01, h * 0.06);
    ctx.lineTo(x - fw * 0.05, y + fh);
    ctx.lineTo(x + fw * 1.05, y + fh);
    ctx.closePath();
    ctx.fill();
    drawStyledRect(ctx, x, y, fw, fh, '#ca8a04', art, 3, 3);
    drawStyledRect(ctx, x + fw * 0.08, y + fh * 0.1, fw * 0.84, fh * 0.8, col, art, 1.5, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x + fw * 0.5, y + fh * 0.45, Math.min(fw, fh) * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // bục trưng bày + bình cổ trong tủ kính
  const bx = w * 0.5;
  drawStyledRect(ctx, bx - unit * 0.09, h * 0.56, unit * 0.18, h * 0.16, '#e7e5e4', art, 2.5, 4);
  drawStyledEllipse(ctx, bx, h * 0.56 - unit * 0.06, unit * 0.045, unit * 0.06, '#0d9488', art, 2);
  drawStyledRect(ctx, bx - unit * 0.02, h * 0.56 - unit * 0.14, unit * 0.04, unit * 0.04, '#0d9488', art, 2, 2);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx - unit * 0.08, h * 0.56 - unit * 0.17, unit * 0.16, unit * 0.17);
  const glint = (t * 0.4) % 1;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(bx - unit * 0.08 + glint * unit * 0.14, h * 0.56 - unit * 0.17, unit * 0.012, unit * 0.17);
  // dây ngăn khách
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = Math.max(2, unit * 0.006);
  ctx.beginPath();
  ctx.moveTo(w * 0.04, h * 0.66);
  ctx.quadraticCurveTo(w * 0.16, h * 0.7, w * 0.28, h * 0.66);
  ctx.moveTo(w * 0.72, h * 0.66);
  ctx.quadraticCurveTo(w * 0.84, h * 0.7, w * 0.96, h * 0.66);
  ctx.stroke();
  for (const x of [0.04, 0.28, 0.72, 0.96]) drawStyledRect(ctx, w * x - unit * 0.006, h * 0.64, unit * 0.012, h * 0.08, '#ca8a04', art, 1.5, 2);
}

function drawTraiQuan(ctx: CanvasCtx2D, w: number, h: number, t: number, s: Sky, art: ArtStyle) {
  const unit = Math.min(w, h);
  const horizon = h * 0.58;
  sky(ctx, w, horizon, t, s);
  // dãy núi xa
  ctx.fillStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let i = 0; i <= 8; i++) ctx.lineTo((w * i) / 8, horizon - h * (0.08 + 0.07 * ((i * 37) % 5) / 4));
  ctx.lineTo(w, horizon);
  ctx.closePath();
  ctx.fill();
  // bãi đất
  ctx.fillStyle = vGrad(ctx, horizon, h, [[0, '#a16207'], [1, '#78350f']]);
  ctx.fillRect(0, horizon, w, h - horizon);
  // hàng rào cọc nhọn phía xa
  for (let x = 0; x < w; x += unit * 0.03) {
    ctx.fillStyle = '#713f12';
    ctx.beginPath();
    ctx.moveTo(x, horizon + h * 0.02);
    ctx.lineTo(x + unit * 0.012, horizon - h * 0.04);
    ctx.lineTo(x + unit * 0.024, horizon + h * 0.02);
    ctx.fill();
  }
  // lều
  const tent = (cx: number, base: number, k: number, color: string) => {
    const tw = unit * 0.26 * k;
    const th = unit * 0.2 * k;
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2, base);
    ctx.lineTo(cx, base - th);
    ctx.lineTo(cx + tw / 2, base);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = Math.max(2, unit * 0.004);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, base - th);
    ctx.lineTo(cx - tw * 0.12, base);
    ctx.lineTo(cx + tw * 0.12, base);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    // cờ trên đỉnh
    ctx.beginPath();
    ctx.moveTo(cx, base - th);
    ctx.lineTo(cx, base - th - unit * 0.07 * k);
    ctx.stroke();
    const wave = Math.sin(t * 3 + cx) * unit * 0.006;
    ctx.beginPath();
    ctx.moveTo(cx, base - th - unit * 0.07 * k);
    ctx.lineTo(cx + unit * 0.06 * k, base - th - unit * 0.055 * k + wave);
    ctx.lineTo(cx, base - th - unit * 0.04 * k);
    ctx.closePath();
    ctx.fillStyle = '#dc2626';
    ctx.fill();
  };
  tent(w * 0.14, h * 0.72, 1, '#e7e5e4');
  tent(w * 0.86, h * 0.7, 0.9, '#d6d3d1');
  tent(w * 0.5, h * 0.64, 0.6, '#e7e5e4');
  tent(w * 0.32, h * 0.62, 0.45, '#d6d3d1');
  tent(w * 0.7, h * 0.62, 0.45, '#d6d3d1');
  // đuốc
  for (const x of [0.3, 0.7]) {
    const bx = w * x;
    drawStyledRect(ctx, bx - unit * 0.006, h * 0.66, unit * 0.012, h * 0.12, '#451a03', art, 1.5, 2);
    const f = 1 + Math.sin(t * 12 + x * 9) * 0.15;
    ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.beginPath();
    ctx.arc(bx, h * 0.65, unit * 0.05 * f, 0, Math.PI * 2);
    ctx.fill();
    drawStyledEllipse(ctx, bx, h * 0.65, unit * 0.014 * f, unit * 0.026 * f, '#f97316', art, 0);
    drawStyledEllipse(ctx, bx, h * 0.655, unit * 0.007, unit * 0.014, '#fde047', art, 0);
  }
  // giá binh khí
  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = Math.max(2, unit * 0.005);
  for (let i = 0; i < 4; i++) {
    const x = w * 0.6 + i * unit * 0.025;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.76);
    ctx.lineTo(x + unit * 0.01, h * 0.6);
    ctx.stroke();
    fillTip(ctx, x + unit * 0.01, h * 0.6, unit * 0.012);
  }
}

function fillTip(ctx: CanvasCtx2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 2);
  ctx.lineTo(x + r * 0.6, y);
  ctx.lineTo(x - r * 0.6, y);
  ctx.closePath();
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
}

export const EXTRA_BACKGROUND_IDS = ['bai_bien', 'nha_bep', 'benh_vien', 'toa_an', 'san_van_dong', 'bao_tang', 'trai_quan'] as const;

/** Vẽ bối cảnh bổ sung; trả về false nếu id không thuộc nhóm này. */
export function drawExtraBackground(
  ctx: CanvasCtx2D,
  id: string,
  w: number,
  h: number,
  t: number,
  skyColors: Sky,
  art: ArtStyle
): boolean {
  switch (id) {
    case 'bai_bien':
      drawBaiBien(ctx, w, h, t, skyColors, art);
      return true;
    case 'nha_bep':
      drawNhaBep(ctx, w, h, t, art);
      return true;
    case 'benh_vien':
      drawBenhVien(ctx, w, h, t, art);
      return true;
    case 'toa_an':
      drawToaAn(ctx, w, h, t, art);
      return true;
    case 'san_van_dong':
      drawSanVanDong(ctx, w, h, t, skyColors, art);
      return true;
    case 'bao_tang':
      drawBaoTang(ctx, w, h, t, art);
      return true;
    case 'trai_quan':
      drawTraiQuan(ctx, w, h, t, skyColors, art);
      return true;
    default:
      return false;
  }
}
