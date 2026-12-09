/**
 * Ánh sáng theo cảnh: vật phát sáng (đèn dầu, nến, đống lửa, đuốc), quầng sáng ấm
 * và phần còn lại tối dần — tạo không khí như căn phòng đêm chỉ có ngọn đèn.
 * Tọa độ đèn tính theo khung hình (0..1), vẽ trong không gian máy quay nên zoom/lia theo cảnh.
 */
import type { ArtStyle, Scene, SceneLight, SceneLightKind } from '../types.js';
import { type CanvasCtx2D, drawStyledCircle, drawStyledRect } from './styleUtils.js';
import { drawFlame } from './characterDetails.js';

const DEFAULTS: Record<SceneLightKind, { radius: number; color: string; intensity: number }> = {
  lamp: { radius: 0.32, color: '#ffb54d', intensity: 0.85 },
  candle: { radius: 0.22, color: '#ffc46b', intensity: 0.75 },
  fire: { radius: 0.45, color: '#ff8a3d', intensity: 0.95 },
  torch: { radius: 0.3, color: '#ff9f43', intensity: 0.85 },
  window: { radius: 0.55, color: '#fff2c4', intensity: 0.7 },
  moon: { radius: 0.6, color: '#bcd4ff', intensity: 0.55 },
};

export const LIGHT_KIND_LABELS: Record<SceneLightKind, string> = {
  lamp: 'Đèn dầu',
  candle: 'Nến',
  fire: 'Đống lửa',
  torch: 'Đuốc',
  window: 'Ánh cửa sổ',
  moon: 'Ánh trăng',
};

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [255, 190, 110];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function resolve(l: SceneLight) {
  const d = DEFAULTS[l.kind] ?? DEFAULTS.lamp;
  return {
    radius: Math.max(0.05, Math.min(1.2, l.radius ?? d.radius)),
    color: l.color || d.color,
    intensity: Math.max(0, Math.min(1, l.intensity ?? d.intensity)),
  };
}

function flicker(l: SceneLight, t: number): number {
  if (l.kind === 'window' || l.kind === 'moon') return 1;
  const k = l.kind === 'fire' ? 0.09 : 0.05;
  return 1 + Math.sin(t * 9.1 + l.x * 7) * k + Math.sin(t * 15.7) * k * 0.5;
}

/** Vật phát sáng (vẽ cùng lớp sân khấu, trước nhân vật) */
export function drawLightSources(ctx: CanvasCtx2D, scene: Scene, w: number, h: number, t: number, art: ArtStyle): void {
  for (const l of scene.lights ?? []) {
    const show = l.showSource ?? (l.kind !== 'window' && l.kind !== 'moon');
    if (!show) continue;
    const x = l.x * w;
    const y = l.y * h;
    const s = h * 0.14;
    ctx.save();
    if (l.kind === 'lamp') {
      // Đèn dầu: đế, bầu dầu, bóng thủy tinh, ngọn lửa
      drawStyledRect(ctx, x - s * 0.32, y - s * 0.08, s * 0.64, s * 0.1, '#7c4a1e', art, 2, 4);
      drawStyledCircle(ctx, x, y - s * 0.28, s * 0.24, '#b7791f', art, 2);
      drawStyledRect(ctx, x - s * 0.08, y - s * 0.54, s * 0.16, s * 0.12, '#8b5a2b', art, 2, 3);
      ctx.fillStyle = 'rgba(255, 246, 214, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.8, s * 0.16, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      drawFlame(ctx, x, y - s * 0.68, s * 0.08, t);
    } else if (l.kind === 'candle') {
      drawStyledRect(ctx, x - s * 0.08, y - s * 0.42, s * 0.16, s * 0.42, '#fef3c7', art, 2, 3);
      drawFlame(ctx, x, y - s * 0.47, s * 0.07, t);
    } else if (l.kind === 'fire') {
      // Đống lửa trại: củi bắt chéo + lửa lớn
      for (const a of [-0.35, 0.35]) {
        ctx.save();
        ctx.translate(x, y - s * 0.06);
        ctx.rotate(a);
        drawStyledRect(ctx, -s * 0.55, -s * 0.07, s * 1.1, s * 0.14, '#6b3f1d', art, 2, s * 0.06);
        ctx.restore();
      }
      drawFlame(ctx, x - s * 0.16, y - s * 0.2, s * 0.2, t + 0.4);
      drawFlame(ctx, x + s * 0.15, y - s * 0.22, s * 0.2, t + 1.1);
      drawFlame(ctx, x, y - s * 0.3, s * 0.3, t);
    } else if (l.kind === 'torch') {
      drawStyledRect(ctx, x - s * 0.05, y - s * 0.6, s * 0.1, s * 0.6, '#5b3a1a', art, 2, 4);
      drawFlame(ctx, x, y - s * 0.66, s * 0.15, t);
    }
    ctx.restore();
  }
}

/** Phủ sáng – tối (sau nhân vật & đạo cụ, trước chữ/phụ đề) */
export function drawSceneLighting(ctx: CanvasCtx2D, scene: Scene, w: number, h: number, t: number): void {
  const lights = scene.lights ?? [];
  if (lights.length === 0) return;
  const darkness = Math.max(
    0,
    Math.min(0.9, scene.darkness ?? (scene.timeOfDay === 'night' ? 0.72 : scene.timeOfDay === 'sunset' ? 0.5 : 0.42))
  );
  const main = [...lights].sort((a, b) => resolve(b).intensity * resolve(b).radius - resolve(a).intensity * resolve(a).radius)[0];
  const M = resolve(main);
  const mx = main.x * w;
  const my = (main.kind === 'window' ? main.y + 0.12 : main.y - 0.05) * h;
  const R = M.radius * Math.max(w, h) * flicker(main, t);

  // 1. Tối dần ra xa nguồn sáng chính
  ctx.save();
  const dark = ctx.createRadialGradient(mx, my, R * 0.12, mx, my, R * 1.7);
  dark.addColorStop(0, 'rgba(8, 6, 18, 0)');
  dark.addColorStop(0.5, `rgba(8, 6, 18, ${(darkness * 0.72).toFixed(3)})`);
  dark.addColorStop(1, `rgba(8, 6, 18, ${darkness.toFixed(3)})`);
  ctx.fillStyle = dark;
  ctx.fillRect(-w, -h, w * 3, h * 3);
  ctx.restore();

  // 2. Quầng sáng cộng màu cho từng nguồn
  for (const l of lights) {
    const L = resolve(l);
    const [r, g, b] = hexToRgb(L.color);
    const x = l.x * w;
    const y = (l.kind === 'window' ? l.y : l.y - 0.06) * h;
    const rad = L.radius * Math.max(w, h) * flicker(l, t);
    ctx.save();
    if (ctx.globalCompositeOperation !== undefined) ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(x, y, 0, x, y, rad);
    glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.55 * L.intensity).toFixed(3)})`);
    glow.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${(0.22 * L.intensity).toFixed(3)})`);
    glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    if (l.kind === 'window') {
      // Vệt nắng chéo từ cửa sổ xuống sàn
      for (let k = 0; k < 3; k++) {
        const off = (k - 1) * w * 0.05;
        const ray = ctx.createLinearGradient(x, y, x + w * 0.25, y + h * 0.7);
        ray.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(0.16 * L.intensity).toFixed(3)})`);
        ray.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.03 + off, y - h * 0.05);
        ctx.lineTo(x + w * 0.03 + off, y - h * 0.05);
        ctx.lineTo(x + w * 0.3 + off, y + h * 0.75);
        ctx.lineTo(x + w * 0.16 + off, y + h * 0.75);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
