import type { ArtStyle, NicheId, PropClip } from '../types.js';
import {
  ART_STYLE_CONFIGS,
  type CanvasCtx2D,
  drawRoundedRectPath,
  drawStyledCircle,
  drawStyledEllipse,
  drawStyledRect,
  getFontString,
} from './styleUtils.js';
import { drawExtraProp } from './propsExtra.js';

export interface PropMeta {
  id: string;
  name: string;
  niche: NicheId | 'all';
  defaultSfx: PropClip['sfx'];
}

export const PROP_CATALOG: PropMeta[] = [
  { id: 'tien_giay_co', name: 'Tờ tiền giấy cổ', niche: 'history', defaultSfx: 'paper' },
  { id: 'tien_dong', name: 'Xâu tiền đồng', niche: 'history', defaultSfx: 'coin' },
  { id: 'chieu_chi', name: 'Cuộn chiếu chỉ', niche: 'history', defaultSfx: 'paper' },
  { id: 'an_trien', name: 'Ấn triện vàng', niche: 'history', defaultSfx: 'stamp' },
  { id: 'luat_phap', name: 'Sách luật / Sử ký', niche: 'history', defaultSfx: 'paper' },
  { id: 'gio_rau', name: 'Mẹt rau / Cá', niche: 'history', defaultSfx: 'pop' },
  { id: 'guom_giao', name: 'Kiếm cổ', niche: 'history', defaultSfx: 'whoosh' },
  { id: 'la_ban', name: 'La bàn cổ', niche: 'story', defaultSfx: 'ding' },
  { id: 'thuyen_go', name: 'Thuyền buồm cổ', niche: 'history', defaultSfx: 'whoosh' },
  { id: 'moc_nam', name: 'Thẻ mốc năm (1396)', niche: 'history', defaultSfx: 'stamp' },
  { id: 'kinh_lup', name: 'Kính lúp điều tra', niche: 'story', defaultSfx: 'pop' },
  { id: 'can_cong_ly', name: 'Cân công lý / So sánh', niche: 'finance', defaultSfx: 'ding' },
  { id: 'dong_ho_cat', name: 'Đồng hồ cát', niche: 'psychology', defaultSfx: 'ding' },
  { id: 'bong_den', name: 'Bóng đèn ý tưởng', niche: 'science', defaultSfx: 'ding' },
  { id: 'dau_hoi', name: 'Dấu hỏi (?)', niche: 'all', defaultSfx: 'pop' },
  { id: 'dau_cham_than', name: 'Dấu chấm than (!)', niche: 'all', defaultSfx: 'alert' },
  { id: 'mui_ten', name: 'Mũi tên chỉ dẫn', niche: 'all', defaultSfx: 'whoosh' },
  { id: 'bieu_do_cot', name: 'Biểu đồ cột động', niche: 'finance', defaultSfx: 'pop' },
  { id: 'bieu_do_duong', name: 'Biểu đồ đường tăng trưởng', niche: 'finance', defaultSfx: 'ding' },
  { id: 'tui_tien', name: 'Túi tiền / Lợi nhuận', niche: 'finance', defaultSfx: 'coin' },
  { id: 'nao_bo', name: 'Não bộ / Tâm lý', niche: 'psychology', defaultSfx: 'pop' },
  { id: 'laptop', name: 'Laptop làm việc', niche: 'tech', defaultSfx: 'pop' },
  { id: 'dien_thoai', name: 'Điện thoại / TikTok', niche: 'tech', defaultSfx: 'pop' },
  { id: 'chip_ai', name: 'Vi xử lý AI', niche: 'tech', defaultSfx: 'ding' },
  { id: 'dong_ho', name: 'Đồng hồ thời gian', niche: 'psychology', defaultSfx: 'ding' },
  { id: 'chia_khoa', name: 'Chìa khóa bí mật', niche: 'story', defaultSfx: 'ding' },
  { id: 'cup_vo_dich', name: 'Cúp thành công', niche: 'finance', defaultSfx: 'ding' },
  { id: 'bong_thoai', name: 'Khung chữ nhấn mạnh', niche: 'all', defaultSfx: 'pop' },
  { id: 'dau_tich', name: 'Dấu tích Đúng (✔)', niche: 'all', defaultSfx: 'ding' },
  { id: 'dau_x', name: 'Dấu X Sai', niche: 'all', defaultSfx: 'alert' },
  { id: 'ngoi_sao', name: 'Ngôi sao nổi bật', niche: 'all', defaultSfx: 'ding' },
  { id: 'trai_tim', name: 'Trái tim cảm xúc', niche: 'psychology', defaultSfx: 'pop' },
  { id: 'canh_bao', name: 'Biển cảnh báo', niche: 'all', defaultSfx: 'alert' },
  { id: 'dia_cau', name: 'Quả địa cầu', niche: 'all', defaultSfx: 'whoosh' },
  { id: 'sach_mo', name: 'Cuốn sách mở', niche: 'all', defaultSfx: 'paper' },
  { id: 'ten_lua', name: 'Tên lửa bứt phá', niche: 'all', defaultSfx: 'whoosh' },
  { id: 'kim_cuong', name: 'Kim cương / Giá trị', niche: 'finance', defaultSfx: 'ding' },
  { id: 'ngoi_nha', name: 'Ngôi nhà', niche: 'all', defaultSfx: 'pop' },
  { id: 'loa', name: 'Loa thông báo', niche: 'all', defaultSfx: 'alert' },
  { id: 'lich', name: 'Tờ lịch / Hạn chót', niche: 'all', defaultSfx: 'paper' },
  { id: 'muc_tieu', name: 'Bia mục tiêu', niche: 'all', defaultSfx: 'stamp' },
  { id: 'ban_do_tran', name: 'Bản đồ trận đánh (nhãn = tên trận)', niche: 'history', defaultSfx: 'whoosh' },
  { id: 'moc_thoi_gian', name: 'Dải mốc thời gian (nhãn: 1771 | 1789: Sự kiện)', niche: 'history', defaultSfx: 'ding' },
];

export interface DrawPropOptions {
  px: number;
  py: number;
  unit: number;
  progress: number; // 0..1 within clip lifetime
  artStyle: ArtStyle;
  isSelected?: boolean;
  imageCache?: Map<string, unknown>;
}

/** Vẽ chữ nhãn đạo cụ: tự thu nhỏ cỡ chữ (không bóp méo) cho vừa bề rộng khung. */
function fillFittedText(
  ctx: CanvasCtx2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontPx: number,
  weight: 'normal' | 'bold' | '800',
  art: ArtStyle
): void {
  let size = fontPx;
  ctx.font = getFontString(size, weight, art);
  const w = ctx.measureText(text).width;
  if (w > maxWidth && w > 0) {
    size = Math.max(fontPx * 0.45, (fontPx * maxWidth) / w);
    ctx.font = getFontString(size, weight, art);
  }
  ctx.fillText(text, x, y, maxWidth);
}

/**
 * Khung "ảnh tư liệu": viền trắng kiểu ảnh in, 2 miếng băng dính, chú thích & nguồn bên dưới.
 * Trong khung là ảnh tải lên (cắt vừa khung) hoặc chính hình vẽ của đạo cụ, phủ chút màu ảnh cũ.
 */
function drawPhotoFrame(ctx: CanvasCtx2D, prop: PropClip, s: number, opts: DrawPropOptions, img: unknown): void {
  const art = opts.artStyle;
  const fw = s * 1.08;
  const pw = fw - s * 0.08;
  const ph = s * 0.74;
  const bottom = prop.caption || prop.source ? s * 0.24 : s * 0.08;
  const fh = s * 0.04 + ph + bottom;
  const top = -fh / 2;
  ctx.save();
  if (!prop.rotation) ctx.rotate(-0.045);
  // Bóng đổ của tấm ảnh
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  drawRoundedRectPath(ctx, -fw / 2 + s * 0.025, top + s * 0.03, fw, fh, 4);
  ctx.fill();
  drawStyledRect(ctx, -fw / 2, top, fw, fh, '#fbfaf5', art, 2, 4);
  const px = -pw / 2;
  const py = top + s * 0.04;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  ctx.fillStyle = '#e7dcc4';
  ctx.fillRect(px, py, pw, ph);
  const im = img as { width?: number; height?: number } | undefined;
  if (im && ctx.drawImage && im.width && im.height) {
    const k = Math.max(pw / im.width, ph / im.height);
    const dw = im.width * k;
    const dh = im.height * k;
    ctx.drawImage(im, -dw / 2, py + ph / 2 - dh / 2, dw, dh);
  } else {
    drawProp(
      ctx,
      { ...prop, frame: undefined, caption: undefined, source: undefined, imageDataUrl: undefined, entrance: 'none', rotation: 0, scale: 1 },
      { px: 0, py: py + ph * 0.55, unit: s * 0.82, progress: 1, artStyle: art, imageCache: opts.imageCache }
    );
  }
  // Tông ảnh cũ
  ctx.fillStyle = 'rgba(140, 105, 60, 0.16)';
  ctx.fillRect(px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px, py, pw, ph);
  // Băng dính hai góc trên
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * fw * 0.42, top + s * 0.01);
    ctx.rotate(dir * 0.6);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.78)';
    ctx.fillRect(-s * 0.11, -s * 0.035, s * 0.22, s * 0.07);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const capY = py + ph + bottom * 0.38;
  if (prop.caption) {
    ctx.fillStyle = '#1f2937';
    fillFittedText(ctx, prop.caption, 0, capY, pw * 0.96, s * 0.075, 'bold', art);
  }
  if (prop.source) {
    ctx.fillStyle = '#6b7280';
    fillFittedText(ctx, `Nguồn: ${prop.source}`, 0, prop.caption ? capY + s * 0.08 : capY, pw * 0.96, s * 0.05, 'normal', art);
  }
  ctx.restore();
}

export function drawProp(
  ctx: CanvasCtx2D,
  prop: PropClip,
  opts: DrawPropOptions
): { bounds: { x: number; y: number; w: number; h: number } } {
  const s = opts.unit * (prop.scale || 1);
  let animScale = 1;
  let animAlpha = 1;
  let offsetY = 0;

  if (prop.entrance === 'pop') {
    const p = Math.min(1, opts.progress * 4.5);
    animScale = p < 0.7 ? (p / 0.7) * 1.15 : 1.15 - ((p - 0.7) / 0.3) * 0.15;
  } else if (prop.entrance === 'fade') {
    animAlpha = Math.min(1, opts.progress * 3.5);
  } else if (prop.entrance === 'slide-up') {
    const p = Math.min(1, opts.progress * 4);
    offsetY = (1 - p) * s * 0.4;
    animAlpha = p;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0.01, animAlpha);
  ctx.translate(opts.px, opts.py + offsetY);
  if (prop.rotation) ctx.rotate((prop.rotation * Math.PI) / 180);
  ctx.scale(animScale, animScale);

  const art = opts.artStyle;
  const stroke = ART_STYLE_CONFIGS[art].strokeColor;
  const customImg = prop.imageDataUrl ? opts.imageCache?.get(prop.imageDataUrl) : undefined;

  if (prop.frame === 'photo') {
    drawPhotoFrame(ctx, prop, s, opts, customImg);
  } else if (customImg && ctx.drawImage) {
    const iw = s * 0.96;
    const ih = s * 0.72;
    drawStyledRect(ctx, -iw / 2 - 4, -ih / 2 - 4, iw + 8, ih + 8, '#ffffff', art, 3, 10);
    ctx.save();
    drawRoundedRectPath(ctx, -iw / 2, -ih / 2, iw, ih, 8);
    ctx.clip();
    ctx.drawImage(customImg, -iw / 2, -ih / 2, iw, ih);
    ctx.restore();
    if (prop.label) {
      drawStyledRect(ctx, -iw * 0.42, ih / 2 - s * 0.04, iw * 0.84, s * 0.18, '#0f172a', art, 1.5, 6);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fillFittedText(ctx, prop.label, 0, ih / 2 + s * 0.05, iw * 0.78, s * 0.1, 'bold', art);
    }
  } else switch (prop.propId) {
    case 'tien_giay_co': {
      drawStyledRect(ctx, -s * 0.42, -s * 0.24, s * 0.84, s * 0.48, '#fef08a', art, 3, 6);
      drawStyledRect(ctx, -s * 0.34, -s * 0.17, s * 0.68, s * 0.34, '#fde047', art, 1.5, 4);
      drawStyledCircle(ctx, -s * 0.2, 0, s * 0.09, '#f59e0b', art, 1.5);
      ctx.fillStyle = '#78350f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fillFittedText(ctx, prop.label || 'TIỀN GIẤY', s * 0.115, 0, s * 0.4, s * 0.13, '800', art);
      break;
    }
    case 'tien_dong': {
      for (let i = -1; i <= 1; i++) {
        drawStyledCircle(ctx, i * s * 0.14, (i % 2) * s * 0.05, s * 0.16, '#d97706', art, 2.5);
        drawStyledRect(ctx, i * s * 0.14 - s * 0.04, (i % 2) * s * 0.05 - s * 0.04, s * 0.08, s * 0.08, '#451a03', art, 1, 1);
      }
      break;
    }
    case 'chieu_chi': {
      drawStyledRect(ctx, -s * 0.4, -s * 0.2, s * 0.8, s * 0.4, '#fef3c7', art, 3, 6);
      drawStyledRect(ctx, -s * 0.46, -s * 0.25, s * 0.1, s * 0.5, '#b45309', art, 2, 5);
      drawStyledRect(ctx, s * 0.36, -s * 0.25, s * 0.1, s * 0.5, '#b45309', art, 2, 5);
      ctx.fillStyle = '#991b1b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fillFittedText(ctx, prop.label || 'CHIẾU CHỈ', 0, 0, s * 0.66, s * 0.13, 'bold', art);
      break;
    }
    case 'an_trien': {
      drawStyledRect(ctx, -s * 0.28, -s * 0.08, s * 0.56, s * 0.28, '#eab308', art, 3, 6);
      drawStyledRect(ctx, -s * 0.12, -s * 0.34, s * 0.24, s * 0.26, '#ca8a04', art, 2.5, 6);
      break;
    }
    case 'luat_phap': {
      drawStyledRect(ctx, -s * 0.3, -s * 0.36, s * 0.6, s * 0.72, '#991b1b', art, 3, 8);
      drawStyledRect(ctx, -s * 0.2, -s * 0.24, s * 0.4, s * 0.2, '#fef08a', art, 1.5, 4);
      ctx.fillStyle = '#7f1d1d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fillFittedText(ctx, prop.label || 'LUẬT', 0, -s * 0.14, s * 0.36, s * 0.11, 'bold', art);
      break;
    }
    case 'kinh_lup': {
      ctx.beginPath();
      ctx.moveTo(s * 0.12, s * 0.12);
      ctx.lineTo(s * 0.4, s * 0.4);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(6, s * 0.1);
      ctx.lineCap = 'round';
      ctx.stroke();
      drawStyledCircle(ctx, -s * 0.08, -s * 0.08, s * 0.26, 'rgba(186, 230, 253, 0.75)', art, 3.5);
      break;
    }
    case 'moc_nam': {
      drawStyledRect(ctx, -s * 0.44, -s * 0.2, s * 0.88, s * 0.4, '#f59e0b', art, 3, 12);
      ctx.fillStyle = '#1e1b18';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      fillFittedText(ctx, prop.label || '1396', 0, 0, s * 0.78, s * 0.2, '800', art);
      break;
    }
    case 'bong_den': {
      drawStyledCircle(ctx, 0, -s * 0.1, s * 0.24, '#fde047', art, 3);
      drawStyledRect(ctx, -s * 0.1, s * 0.12, s * 0.2, s * 0.16, '#94a3b8', art, 2.5, 4);
      break;
    }
    case 'dau_hoi':
    case 'dau_cham_than': {
      drawStyledCircle(ctx, 0, 0, s * 0.3, prop.propId === 'dau_hoi' ? '#38bdf8' : '#ef4444', art, 3);
      ctx.fillStyle = '#ffffff';
      ctx.font = getFontString(s * 0.42, '800', art);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prop.propId === 'dau_hoi' ? '?' : '!', 0, s * 0.02);
      break;
    }
    case 'mui_ten': {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.12);
      ctx.lineTo(s * 0.1, -s * 0.12);
      ctx.lineTo(s * 0.1, -s * 0.28);
      ctx.lineTo(s * 0.42, 0);
      ctx.lineTo(s * 0.1, s * 0.28);
      ctx.lineTo(s * 0.1, s * 0.12);
      ctx.lineTo(-s * 0.4, s * 0.12);
      ctx.closePath();
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    }
    case 'bieu_do_cot': {
      const vals = prop.chartData && prop.chartData.length > 0 ? prop.chartData : [30, 55, 85, 100];
      const maxVal = Math.max(...vals, 1);
      const bw = s * 1.15;
      const bh = s * 0.86;
      drawStyledRect(ctx, -bw / 2, -bh / 2, bw, bh, '#0f172a', art, 3, 12, '#38bdf8');
      const grow = Math.min(1, opts.progress * 2.2);
      const barW = (bw * 0.74) / vals.length;
      const palette = ['#38bdf8', '#818cf8', '#f59e0b', '#10b981'];
      for (let i = 0; i < vals.length; i++) {
        const hRatio = (vals[i] / maxVal) * grow;
        const barH = bh * 0.62 * hRatio;
        const bx = -bw * 0.37 + i * barW * 1.05;
        const by = bh * 0.36 - barH;
        drawStyledRect(ctx, bx, by, barW * 0.8, Math.max(4, barH), palette[i % palette.length], art, 1.5, 4);
      }
      if (prop.label) {
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        fillFittedText(ctx, prop.label, 0, -bh * 0.34, bw * 0.9, s * 0.12, '800', art);
      }
      break;
    }
    case 'bieu_do_duong': {
      const vals = prop.chartData && prop.chartData.length > 1 ? prop.chartData : [18, 32, 28, 65, 92];
      const maxVal = Math.max(...vals, 1);
      const bw = s * 0.96;
      const bh = s * 0.7;
      drawStyledRect(ctx, -bw / 2, -bh / 2, bw, bh, '#0f172a', art, 3, 10);
      ctx.beginPath();
      const progressIdx = Math.max(1, Math.min(vals.length - 1, opts.progress * 2 * (vals.length - 1)));
      for (let i = 0; i < vals.length; i++) {
        const x = -bw * 0.38 + (i / (vals.length - 1)) * bw * 0.76;
        const y = bh * 0.32 - (vals[i] / maxVal) * bh * 0.56;
        if (i === 0) ctx.moveTo(x, y);
        else if (i <= Math.ceil(progressIdx)) ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.stroke();
      break;
    }
    case 'tui_tien': {
      drawStyledCircle(ctx, 0, s * 0.08, s * 0.28, '#eab308', art, 3);
      drawStyledRect(ctx, -s * 0.14, -s * 0.24, s * 0.28, s * 0.16, '#ca8a04', art, 2.5, 4);
      ctx.fillStyle = '#1e1b18';
      ctx.font = getFontString(s * 0.24, '800', art);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, s * 0.1);
      break;
    }
    case 'nao_bo': {
      drawStyledEllipse(ctx, -s * 0.12, 0, s * 0.2, s * 0.24, '#f472b6', art, 3);
      drawStyledEllipse(ctx, s * 0.12, 0, s * 0.2, s * 0.24, '#ec4899', art, 3);
      break;
    }
    case 'laptop': {
      drawStyledRect(ctx, -s * 0.34, -s * 0.28, s * 0.68, s * 0.42, '#1e293b', art, 3, 6);
      drawStyledRect(ctx, -s * 0.28, -s * 0.22, s * 0.56, s * 0.3, '#38bdf8', art, 1.5, 3);
      drawStyledRect(ctx, -s * 0.42, s * 0.14, s * 0.84, s * 0.1, '#94a3b8', art, 2.5, 4);
      break;
    }
    case 'dien_thoai': {
      drawStyledRect(ctx, -s * 0.2, -s * 0.36, s * 0.4, s * 0.72, '#0f172a', art, 3, 10);
      drawStyledRect(ctx, -s * 0.16, -s * 0.28, s * 0.32, s * 0.54, '#f43f5e', art, 1.5, 4);
      break;
    }
    case 'chip_ai': {
      drawStyledRect(ctx, -s * 0.28, -s * 0.28, s * 0.56, s * 0.56, '#0f172a', art, 3, 8, '#22d3ee');
      ctx.fillStyle = '#22d3ee';
      ctx.font = getFontString(s * 0.2, '800', art);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AI', 0, 0);
      break;
    }
    case 'dau_tich': {
      drawStyledCircle(ctx, 0, 0, s * 0.3, '#10b981', art, 3);
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, 0);
      ctx.lineTo(-s * 0.03, s * 0.12);
      ctx.lineTo(s * 0.16, -s * 0.12);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(4, s * 0.07);
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    }
    case 'dau_x': {
      drawStyledCircle(ctx, 0, 0, s * 0.3, '#ef4444', art, 3);
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, -s * 0.12);
      ctx.lineTo(s * 0.12, s * 0.12);
      ctx.moveTo(s * 0.12, -s * 0.12);
      ctx.lineTo(-s * 0.12, s * 0.12);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(4, s * 0.07);
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    }
    case 'canh_bao': {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.34);
      ctx.lineTo(s * 0.34, s * 0.28);
      ctx.lineTo(-s * 0.34, s * 0.28);
      ctx.closePath();
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#1e1b18';
      ctx.font = getFontString(s * 0.28, '800', art);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, s * 0.08);
      break;
    }
    case 'trai_tim': {
      drawStyledCircle(ctx, -s * 0.12, -s * 0.08, s * 0.16, '#f43f5e', art, 0);
      drawStyledCircle(ctx, s * 0.12, -s * 0.08, s * 0.16, '#f43f5e', art, 0);
      ctx.beginPath();
      ctx.moveTo(-s * 0.27, -s * 0.02);
      ctx.lineTo(0, s * 0.28);
      ctx.lineTo(s * 0.27, -s * 0.02);
      ctx.closePath();
      ctx.fillStyle = '#f43f5e';
      ctx.fill();
      break;
    }
    default: {
      if (drawExtraProp(ctx, prop.propId, s, art, stroke, opts.progress, prop.label)) break;
      // Đạo cụ lạ (id không có hình vẽ): nhãn chữ gọn
      drawStyledRect(ctx, -s * 0.42, -s * 0.24, s * 0.84, s * 0.48, '#fde68a', art, 3, 12);
      ctx.fillStyle = '#1e1b18';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const meta = PROP_CATALOG.find((p) => p.id === prop.propId);
      fillFittedText(ctx, prop.label || meta?.name || prop.propId, 0, 0, s * 0.76, s * 0.13, 'bold', art);
      break;
    }
  }

  ctx.restore();

  const bw = s * 0.92;
  const bh = s * 0.72;
  const bx = opts.px - bw / 2;
  const by = opts.py - bh / 2;
  if (opts.isSelected) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.restore();
  }
  return { bounds: { x: bx, y: by, w: bw, h: bh } };
}
