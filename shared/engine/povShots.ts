/**
 * Góc máy nhập vai (POV):
 *  - 'hands': góc nhìn thứ nhất — hai cánh tay nhân vật chính vươn từ đáy khung, cầm đồ vật trước mặt
 *  - 'behind': máy đặt sau lưng nhân vật chính — gáy, vai, mũ của họ chiếm mép khung (tiền cảnh), nhìn về người đối diện
 * Vẽ trong tọa độ màn hình (sau máy quay), thuần Canvas 2D để preview = xuất video.
 */
import type { ArtStyle, CharacterDef, HeldItemId } from '../types.js';
import { drawCharacter } from './characters.js';
import { drawHeldItem, drawMapItem, drawSealItem, shadeHex } from './characterDetails.js';
import { ART_STYLE_CONFIGS, type CanvasCtx2D, drawStyledCircle, drawStyledRect } from './styleUtils.js';

/** Vật cầm trước mặt trong góc nhìn thứ nhất. Gốc = điểm giữa hai bàn tay; `s` = cỡ tham chiếu */
function drawPovItem(ctx: CanvasCtx2D, item: HeldItemId | undefined, s: number, t: number, artStyle: ArtStyle, accent: string) {
  const lw = 3;
  switch (item) {
    case 'seal':
      drawSealItem(ctx, s * 0.62, artStyle);
      return;
    case 'map':
      ctx.save();
      ctx.translate(0, -s * 0.2);
      drawMapItem(ctx, s * 1.25, s * 0.78, artStyle);
      ctx.restore();
      return;
    case 'scroll': {
      // Cuộn thư mở ra trước mặt, có dòng chữ
      ctx.save();
      ctx.translate(0, -s * 0.2);
      drawStyledRect(ctx, -s * 0.55, -s * 0.32, s * 1.1, s * 0.64, '#fdf3d0', artStyle, lw, 6);
      ctx.fillStyle = 'rgba(60,40,20,0.55)';
      for (let i = 0; i < 6; i++) ctx.fillRect(-s * 0.42, -s * 0.22 + i * s * 0.08, s * (0.84 - (i % 3) * 0.12), s * 0.018);
      drawStyledRect(ctx, -s * 0.62, -s * 0.36, s * 0.1, s * 0.72, '#a16207', artStyle, lw, 5);
      drawStyledRect(ctx, s * 0.52, -s * 0.36, s * 0.1, s * 0.72, '#a16207', artStyle, lw, 5);
      ctx.restore();
      return;
    }
    case 'book': {
      ctx.save();
      ctx.translate(0, -s * 0.18);
      drawStyledRect(ctx, -s * 0.56, -s * 0.3, s * 1.12, s * 0.6, accent || '#7c2d12', artStyle, lw, 6);
      drawStyledRect(ctx, -s * 0.52, -s * 0.27, s * 0.5, s * 0.54, '#fdf6e3', artStyle, 2, 4);
      drawStyledRect(ctx, s * 0.02, -s * 0.27, s * 0.5, s * 0.54, '#fdf6e3', artStyle, 2, 4);
      ctx.fillStyle = 'rgba(60,40,20,0.45)';
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(-s * 0.46, -s * 0.18 + i * s * 0.08, s * 0.38, s * 0.016);
        ctx.fillRect(s * 0.08, -s * 0.18 + i * s * 0.08, s * 0.38, s * 0.016);
      }
      ctx.restore();
      return;
    }
    case 'sword': {
      // Kiếm giơ chéo trước mặt
      ctx.save();
      ctx.rotate(-0.5);
      drawStyledRect(ctx, -s * 0.035, -s * 1.15, s * 0.07, s * 1.0, '#e2e8f0', artStyle, lw, s * 0.03);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(-s * 0.012, -s * 1.1, s * 0.014, s * 0.9);
      drawStyledRect(ctx, -s * 0.16, -s * 0.16, s * 0.32, s * 0.06, '#b45309', artStyle, lw, 4);
      drawStyledRect(ctx, -s * 0.03, -s * 0.12, s * 0.06, s * 0.2, '#78350f', artStyle, lw, 4);
      ctx.restore();
      return;
    }
    default:
      if (item) drawHeldItem(ctx, item, s * 2.4, t, artStyle, accent);
  }
}

/**
 * Góc nhìn thứ nhất: hai tay áo của nhân vật chính từ đáy khung vươn lên, bàn tay đỡ đồ vật ở giữa.
 * Hơi đung đưa theo nhịp thở để không đứng hình.
 */
export function drawPovHands(
  ctx: CanvasCtx2D,
  char: CharacterDef,
  item: HeldItemId | undefined,
  w: number,
  h: number,
  t: number,
  artStyle: ArtStyle
): void {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  const s = Math.min(w, h) * 0.5;
  const sway = Math.sin(t * 1.6) * s * 0.012;
  const breathe = Math.sin(t * 2.1) * s * 0.008;
  const cx = w / 2 + sway;
  // Tay & đồ vật nằm trên vùng phụ đề
  const cy = h * (h > w ? 0.62 : 0.6) + breathe;
  const sleeve = char.gender === 'robot' ? char.outfitAccentColor : char.outfitColor;
  const cuff = char.outfitAccentColor || shadeHex(sleeve, -0.3);
  const armW = s * 0.28;

  ctx.save();
  // Bóng tối nhẹ ở đáy khung cho tay nổi lên
  const g = ctx.createLinearGradient(0, h * 0.6, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.6, w, h * 0.4);

  const handL = { x: cx - s * 0.36, y: cy };
  const handR = { x: cx + s * 0.36, y: cy };
  // Cánh tay: ống tay áo từ góc dưới vào giữa
  const drawArm = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = cfg.strokeColor;
    ctx.lineWidth = armW + 6;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y + s * 0.08);
    ctx.stroke();
    ctx.strokeStyle = sleeve;
    ctx.lineWidth = armW;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = armW * 0.3;
    ctx.beginPath();
    ctx.moveTo(from.x + armW * 0.2, from.y);
    ctx.lineTo(to.x + armW * 0.2, to.y + s * 0.1);
    ctx.stroke();
    // Cổ tay áo (viền phẳng, không tròn)
    ctx.lineCap = 'butt';
    ctx.strokeStyle = cfg.strokeColor;
    ctx.lineWidth = armW + 4;
    const dx = to.x - from.x;
    const dy = to.y + s * 0.08 - from.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    ctx.beginPath();
    ctx.moveTo(to.x + s * 0.08 * ux - ux * s * 0.12, to.y + s * 0.08 - uy * s * 0.12);
    ctx.lineTo(to.x + s * 0.08 * ux - ux * s * 0.04, to.y + s * 0.08 - uy * s * 0.04);
    ctx.stroke();
    ctx.strokeStyle = cuff;
    ctx.lineWidth = armW - 2;
    ctx.stroke();
    ctx.lineCap = 'round';
  };
  drawArm({ x: cx - Math.min(w * 0.3, s * 1.3), y: h * 1.12 }, handL);
  drawArm({ x: cx + Math.min(w * 0.3, s * 1.3), y: h * 1.12 }, handR);

  // Đồ vật giữa hai tay (vẽ sau tay áo, trước bàn tay)
  ctx.save();
  ctx.translate(cx, cy - s * 0.02);
  drawPovItem(ctx, item, s, t, artStyle, char.outfitAccentColor);
  ctx.restore();

  // Bàn tay: lòng bàn tay + ngón cái ôm lấy vật
  for (const [hd, dir] of [
    [handL, 1],
    [handR, -1],
  ] as const) {
    drawStyledCircle(ctx, hd.x, hd.y, s * 0.13, char.skinColor, artStyle, 3);
    drawStyledRect(ctx, hd.x + dir * s * 0.03 - s * 0.035, hd.y - s * 0.19, s * 0.07, s * 0.14, char.skinColor, artStyle, 2.5, s * 0.035);
  }
  ctx.restore();
}

/**
 * Máy đặt sau lưng nhân vật chính: vẽ họ thật to ở mép dưới khung, quay lưng về phía người xem.
 * `side` = -1 (mép trái) / 1 (mép phải); nhân vật hơi xoay về phía giữa khung.
 */
export function drawBehindHero(
  ctx: CanvasCtx2D,
  char: CharacterDef,
  side: -1 | 1,
  w: number,
  h: number,
  t: number,
  artStyle: ArtStyle,
  speaking: boolean
): void {
  const vertical = h > w;
  // Đầu ở khoảng 1/3 trên khung, thấy vai & lưng; lệch hẳn sang một mép
  const unit = vertical ? w * 1.0 : h * 0.95;
  drawCharacter(ctx, char, {
    px: w / 2 + side * w * (vertical ? 0.26 : 0.36) + Math.sin(t * 0.9) * w * 0.004,
    py: vertical ? h * 0.55 + unit : h * 1.25,
    unit,
    scale: 1,
    // Quay lưng: hướng "nhìn" về giữa khung
    flipX: side > 0,
    back: true,
    animation: speaking ? 'talk' : 'idle',
    emotion: 'neutral',
    timeSec: t,
    artStyle,
  });
}
