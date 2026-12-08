import type { ArtStyle, AtmosphereEffect, BackgroundVariant, CustomBackgroundSpec, NicheId } from '../types.js';
import {
  ART_STYLE_CONFIGS,
  type CanvasCtx2D,
  drawStyledCircle,
  drawStyledEllipse,
  drawStyledRect,
  getFontString,
} from './styleUtils.js';
import { drawExtraBackground } from './backgroundsExtra.js';
import { drawBackgroundVariant, drawCustomBackground } from './customVisuals.js';

export interface AtmosphereMeta {
  id: AtmosphereEffect;
  name: string;
}

export const ATMOSPHERE_CATALOG: AtmosphereMeta[] = [
  { id: 'none', name: 'Không có' },
  { id: 'sunbeams', name: 'Tia nắng chiếu' },
  { id: 'rain', name: 'Mưa rơi' },
  { id: 'snow', name: 'Tuyết rơi' },
  { id: 'fog', name: 'Sương mù trôi' },
  { id: 'sparkles', name: 'Hạt sáng lấp lánh' },
  { id: 'bokeh', name: 'Ánh đèn bokeh' },
  { id: 'data_rain', name: 'Hạt dữ liệu số' },
  { id: 'smoke', name: 'Khói bay (trận mạc, cháy)' },
  { id: 'embers', name: 'Tàn lửa & khói đỏ (khói lửa chiến trận)' },
];

export interface BackgroundMeta {
  id: string;
  name: string;
  niche: NicheId;
  category: string;
}

export const BACKGROUND_CATALOG: BackgroundMeta[] = [
  { id: 'cho_que', name: 'Chợ quê cổ', niche: 'history', category: 'Lịch sử' },
  { id: 'trieu_dinh', name: 'Triều đình', niche: 'history', category: 'Lịch sử' },
  { id: 'thanh_co', name: 'Thành đá cổ', niche: 'history', category: 'Lịch sử' },
  { id: 'chua_co', name: 'Chùa cổ / Đình làng', niche: 'history', category: 'Lịch sử' },
  { id: 'lang_que', name: 'Làng quê đồng lúa', niche: 'history', category: 'Lịch sử' },
  { id: 'chien_truong', name: 'Sông / Chiến địa cổ', niche: 'history', category: 'Lịch sử' },
  { id: 'ban_do_co', name: 'Bản đồ hành trình', niche: 'history', category: 'Lịch sử' },
  { id: 'thu_vien_co', name: 'Thư phòng cổ', niche: 'history', category: 'Lịch sử' },
  { id: 'nha_dan', name: 'Trong nhà gỗ xưa', niche: 'history', category: 'Lịch sử' },
  { id: 'bo_bien_cang', name: 'Thương cảng cổ', niche: 'history', category: 'Lịch sử' },
  { id: 'sa_mac_kim_tu_thap', name: 'Sa mạc & Kim tự tháp', niche: 'history', category: 'Lịch sử' },
  { id: 'san_khau_giai_thich', name: 'Nền Explainer sạch', niche: 'science', category: 'Giải thích' },
  { id: 'bang_phan_toi', name: 'Bảng phấn & Sơ đồ', niche: 'science', category: 'Giải thích' },
  { id: 'phong_hoc', name: 'Lớp học bảng xanh', niche: 'science', category: 'Khoa học' },
  { id: 'phong_thi_nghiem', name: 'Phòng thí nghiệm', niche: 'science', category: 'Khoa học' },
  { id: 'vu_tru', name: 'Không gian vũ trụ', niche: 'science', category: 'Khoa học' },
  { id: 'dai_duong_sau', name: 'Đáy đại dương sâu', niche: 'science', category: 'Khoa học' },
  { id: 'ben_trong_co_the', name: 'Bên trong cơ thể / Mạch máu', niche: 'science', category: 'Khoa học' },
  { id: 'san_chung_khoan', name: 'Sàn tài chính', niche: 'finance', category: 'Tài chính' },
  { id: 'ngan_hang_kho_bac', name: 'Ngân hàng / Kho bạc vàng', niche: 'finance', category: 'Tài chính' },
  { id: 'van_phong', name: 'Văn phòng hiện đại', niche: 'finance', category: 'Tài chính' },
  { id: 'nha_may_cong_nghiep', name: 'Nhà máy & Dây chuyền', niche: 'finance', category: 'Tài chính' },
  { id: 'cua_hang', name: 'Cửa hàng / Siêu thị', niche: 'finance', category: 'Tài chính' },
  { id: 'rap_chieu_phim', name: 'Rạp chiếu phim / Quầy nước', niche: 'finance', category: 'Tài chính' },
  { id: 'quan_ca_phe', name: 'Quán cà phê', niche: 'psychology', category: 'Tâm lý' },
  { id: 'cong_vien_hoang_hon', name: 'Công viên & Ghế đá', niche: 'psychology', category: 'Tâm lý' },
  { id: 'phong_khach', name: 'Phòng khách ấm cúng', niche: 'psychology', category: 'Tâm lý' },
  { id: 'phong_ngu_dem', name: 'Phòng ngủ & Bàn học', niche: 'psychology', category: 'Tâm lý' },
  { id: 'san_khau_dien_thuyet', name: 'Sân khấu Diễn thuyết', niche: 'psychology', category: 'Giải thích' },
  { id: 'hem_bi_an', name: 'Phố đêm bí ẩn', niche: 'story', category: 'Kể chuyện' },
  { id: 'rung_suong_mu', name: 'Rừng sâu sương mù', niche: 'story', category: 'Kể chuyện' },
  { id: 'ga_tau_co', name: 'Nhà ga / Toa tàu', niche: 'story', category: 'Kể chuyện' },
  { id: 'thien_nhien_nui_rung', name: 'Núi non thiên nhiên', niche: 'story', category: 'Thiên nhiên' },
  { id: 'mang_luoi_ai', name: 'Mạng nơ-ron AI', niche: 'tech', category: 'Công nghệ' },
  { id: 'phong_may_chu', name: 'Studio Công nghệ / AI', niche: 'tech', category: 'Công nghệ' },
  { id: 'thanh_pho_hien_dai', name: 'Thành phố tương lai', niche: 'tech', category: 'Công nghệ' },
  { id: 'studio_podcast', name: 'Studio Podcast / YouTube', niche: 'tech', category: 'Giải thích' },
  { id: 'bao_tang', name: 'Bảo tàng & Tranh cổ', niche: 'history', category: 'Lịch sử' },
  { id: 'trai_quan', name: 'Doanh trại / Trại quân', niche: 'history', category: 'Lịch sử' },
  { id: 'benh_vien', name: 'Bệnh viện / Phòng khám', niche: 'science', category: 'Khoa học' },
  { id: 'toa_an', name: 'Phòng xử án', niche: 'story', category: 'Kể chuyện' },
  { id: 'bai_bien', name: 'Bãi biển nhiệt đới', niche: 'psychology', category: 'Thiên nhiên' },
  { id: 'nha_bep', name: 'Nhà bếp gia đình', niche: 'psychology', category: 'Đời sống' },
  { id: 'san_van_dong', name: 'Sân vận động', niche: 'story', category: 'Đời sống' },
];

export function drawBackground(
  ctx: CanvasCtx2D,
  bgId: string,
  width: number,
  height: number,
  timeSec: number,
  timeOfDay: 'day' | 'sunset' | 'night',
  artStyle: ArtStyle,
  atmosphere: AtmosphereEffect = 'none',
  customBackgrounds?: Record<string, CustomBackgroundSpec>,
  variant?: BackgroundVariant
): void {
  const skyColors = getSkyPalette(timeOfDay);
  const customSpec = customBackgrounds?.[bgId];

  if (customSpec) {
    drawCustomBackground(ctx, customSpec, width, height, timeSec, timeOfDay, artStyle);
  } else switch (bgId) {
    case 'cho_que':
      drawChoQue(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'trieu_dinh':
      drawTrieuDinh(ctx, width, height, timeSec, artStyle);
      break;
    case 'thanh_co':
      drawThanhCo(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'chua_co':
      drawChuaCo(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'lang_que':
      drawLangQue(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'chien_truong':
      drawChienTruong(ctx, width, height, timeSec, artStyle);
      break;
    case 'ban_do_co':
      drawBanDoCo(ctx, width, height, timeSec, artStyle);
      break;
    case 'thu_vien_co':
    case 'nha_dan':
      drawNhaCo(ctx, width, height, bgId === 'thu_vien_co', artStyle);
      break;
    case 'bo_bien_cang':
      drawThuongCang(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'sa_mac_kim_tu_thap':
      drawSaMacKimTuThap(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'phong_hoc':
      drawPhongHoc(ctx, width, height, artStyle);
      break;
    case 'bang_phan_toi':
      drawBangPhanToi(ctx, width, height, timeSec, artStyle);
      break;
    case 'phong_thi_nghiem':
      drawPhongThiNghiem(ctx, width, height, timeSec, artStyle);
      break;
    case 'vu_tru':
      drawVuTru(ctx, width, height, timeSec, artStyle);
      break;
    case 'dai_duong_sau':
      drawDaiDuongSau(ctx, width, height, timeSec, artStyle);
      break;
    case 'ben_trong_co_the':
      drawBenTrongCoThe(ctx, width, height, timeSec, artStyle);
      break;
    case 'san_chung_khoan':
      drawSanChungKhoan(ctx, width, height, timeSec, artStyle);
      break;
    case 'ngan_hang_kho_bac':
      drawNganHangKhoBac(ctx, width, height, timeSec, artStyle);
      break;
    case 'van_phong':
      drawVanPhong(ctx, width, height, skyColors, artStyle);
      break;
    case 'nha_may_cong_nghiep':
      drawNhaMayCongNghiep(ctx, width, height, timeSec, artStyle);
      break;
    case 'cua_hang':
      drawCuaHang(ctx, width, height, artStyle);
      break;
    case 'rap_chieu_phim':
      drawRapChieuPhim(ctx, width, height, timeSec, artStyle);
      break;
    case 'quan_ca_phe':
      drawQuanCaPhe(ctx, width, height, timeSec, artStyle);
      break;
    case 'cong_vien_hoang_hon':
      drawCongVien(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'phong_khach':
      drawPhongKhach(ctx, width, height, artStyle);
      break;
    case 'phong_ngu_dem':
      drawPhongNguDem(ctx, width, height, timeSec, timeOfDay, artStyle);
      break;
    case 'san_khau_dien_thuyet':
      drawSanKhauDienThuyet(ctx, width, height, timeSec, artStyle);
      break;
    case 'hem_bi_an':
      drawHemBiAn(ctx, width, height, timeSec, artStyle);
      break;
    case 'rung_suong_mu':
      drawRungSuongMu(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'ga_tau_co':
      drawGaTauCo(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'mang_luoi_ai':
      drawMangLuoiAi(ctx, width, height, timeSec, artStyle);
      break;
    case 'phong_may_chu':
      drawPhongMayChu(ctx, width, height, timeSec, artStyle);
      break;
    case 'thanh_pho_hien_dai':
      drawThanhPho(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'studio_podcast':
      drawStudioPodcast(ctx, width, height, timeSec, artStyle);
      break;
    case 'thien_nhien_nui_rung':
      drawNuiRung(ctx, width, height, timeSec, skyColors, artStyle);
      break;
    case 'san_khau_giai_thich':
    default:
      if (drawExtraBackground(ctx, bgId, width, height, timeSec, skyColors, artStyle)) break;
      drawExplainerStage(ctx, width, height, timeSec, artStyle);
      break;
  }

  // Biến thể theo địa điểm (vật mốc + sắc màu), chỉ cho bối cảnh vẽ sẵn
  if (variant && !customSpec) drawBackgroundVariant(ctx, variant, width, height, timeSec, artStyle);

  // Universal ambient lighting tint for sunset/night across ALL scenes
  if (timeOfDay === 'night') {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (timeOfDay === 'sunset') {
    ctx.save();
    const sunsetGrad = ctx.createLinearGradient(0, 0, 0, height);
    sunsetGrad.addColorStop(0, 'rgba(251, 146, 60, 0.16)');
    sunsetGrad.addColorStop(1, 'rgba(244, 63, 94, 0.10)');
    ctx.fillStyle = sunsetGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  if (atmosphere && atmosphere !== 'none') {
    drawAtmosphereOverlay(ctx, width, height, timeSec, atmosphere);
  }
}

function getSkyPalette(timeOfDay: 'day' | 'sunset' | 'night') {
  if (timeOfDay === 'night') {
    return { top: '#0f172a', bottom: '#1e3a5f', cloud: '#64748b' };
  }
  if (timeOfDay === 'sunset') {
    return { top: '#fb7185', bottom: '#fde68a', cloud: '#fed7aa' };
  }
  return { top: '#8cc9ec', bottom: '#d9effa', cloud: '#ffffff' };
}

function drawSkyAndClouds(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  horizonY: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, horizonY);

  // Fluffy cartoon clouds matching reference screenshot (stroke outer silhouette, then fill inside)
  const drawCloud = (baseX: number, cy: number, s: number, speed: number) => {
    const cx = ((baseX + t * speed) % (w + 300)) - 150;
    const r = w * 0.03 * s;
    const lw = Math.max(2, w * 0.0022) * ART_STYLE_CONFIGS[artStyle].strokeWidthFactor;
    const parts: [number, number, number][] = [
      [cx - r * 0.9, cy + r * 0.2, r * 0.72],
      [cx, cy - r * 0.12, r * 0.98],
      [cx + r * 0.95, cy + r * 0.18, r * 0.75],
    ];
    ctx.save();
    if (lw > 0.2) {
      ctx.fillStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
      for (const [px, py, pr] of parts) {
        ctx.beginPath();
        ctx.arc(px, py, pr + lw, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(cx - r * 1.1 - lw, cy + r * 0.15 - lw, r * 2.2 + lw * 2, r * 0.72 + lw * 2);
    }
    ctx.fillStyle = sky.cloud;
    for (const [px, py, pr] of parts) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(cx - r * 1.1, cy + r * 0.15, r * 2.2, r * 0.72);
    ctx.restore();
  };

  drawCloud(w * 0.24, h * 0.16, 1.0, 8);
  drawCloud(w * 0.56, h * 0.12, 1.2, 6);
  drawCloud(w * 0.85, h * 0.2, 0.85, 10);
}

function drawTree(ctx: CanvasCtx2D, x: number, y: number, scale: number, w: number, artStyle: ArtStyle) {
  const u = w * 0.06 * scale;
  drawStyledRect(ctx, x - u * 0.22, y - u * 1.8, u * 0.44, u * 1.9, '#7c5234', artStyle, 2.5, 4);
  drawStyledCircle(ctx, x - u * 0.55, y - u * 2.1, u * 0.72, '#5c9142', artStyle, 2.5);
  drawStyledCircle(ctx, x + u * 0.55, y - u * 2.05, u * 0.68, '#6ca34f', artStyle, 2.5);
  drawStyledCircle(ctx, x, y - u * 2.55, u * 0.86, '#7cb35b', artStyle, 2.5);
}

function drawChoQue(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  const horizonY = h * 0.56;
  drawSkyAndClouds(ctx, w, h, horizonY, t, sky, artStyle);

  // Dirt ground
  const gGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  gGrad.addColorStop(0, '#c8a97e');
  gGrad.addColorStop(1, '#a9895e');
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Distant village houses
  const houses = [0.22, 0.36, 0.49, 0.63, 0.78];
  for (let i = 0; i < houses.length; i++) {
    const hx = w * houses[i];
    const hw = w * 0.095;
    const hh = h * 0.11;
    drawStyledRect(ctx, hx - hw / 2, horizonY - hh * 0.75, hw, hh * 0.8, '#efe2cf', artStyle, 2, 2);
    ctx.beginPath();
    ctx.moveTo(hx - hw * 0.65, horizonY - hh * 0.72);
    ctx.lineTo(hx, horizonY - hh * 1.32);
    ctx.lineTo(hx + hw * 0.65, horizonY - hh * 0.72);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#a14635' : '#9c6e44';
    ctx.fill();
    ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Side trees
  drawTree(ctx, w * 0.08, horizonY + h * 0.02, 1.35, w, artStyle);
  drawTree(ctx, w * 0.92, horizonY + h * 0.02, 1.35, w, artStyle);

  // Two thatched market stalls (left & right, just like the reference image)
  const drawStall = (sx: number, isFish: boolean) => {
    const sw = w * 0.28;
    const sh = h * 0.32;
    const topY = h * 0.25;
    // Wooden poles
    drawStyledRect(ctx, sx - sw * 0.44, topY + sh * 0.25, w * 0.012, sh * 0.85, '#7c5234', artStyle, 2, 2);
    drawStyledRect(ctx, sx + sw * 0.42, topY + sh * 0.25, w * 0.012, sh * 0.85, '#7c5234', artStyle, 2, 2);

    // Table counter
    drawStyledRect(ctx, sx - sw * 0.48, topY + sh * 0.72, sw * 0.96, h * 0.14, '#9a6b41', artStyle, 2.5, 4);

    // Goods on table
    if (isFish) {
      drawStyledEllipse(ctx, sx - sw * 0.18, topY + sh * 0.72, w * 0.032, h * 0.02, '#94a3b8', artStyle, 2);
      drawStyledEllipse(ctx, sx + sw * 0.15, topY + sh * 0.72, w * 0.034, h * 0.02, '#cbd5e1', artStyle, 2);
      drawStyledEllipse(ctx, sx + sw * 0.34, topY + sh * 0.72, w * 0.024, h * 0.018, '#ef4444', artStyle, 2);
    } else {
      drawStyledEllipse(ctx, sx - sw * 0.25, topY + sh * 0.72, w * 0.032, h * 0.022, '#4ade80', artStyle, 2);
      drawStyledEllipse(ctx, sx, topY + sh * 0.72, w * 0.03, h * 0.02, '#fb923c', artStyle, 2);
      drawStyledEllipse(ctx, sx + sw * 0.25, topY + sh * 0.72, w * 0.028, h * 0.02, '#ef4444', artStyle, 2);
    }

    // Thatched roof
    ctx.beginPath();
    ctx.moveTo(sx - sw * 0.54, topY + sh * 0.3);
    ctx.lineTo(sx - sw * 0.36, topY);
    ctx.lineTo(sx + sw * 0.36, topY);
    ctx.lineTo(sx + sw * 0.54, topY + sh * 0.3);
    ctx.closePath();
    ctx.fillStyle = '#dcb967';
    ctx.fill();
    ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Straw ribs
    for (let r = -3; r <= 3; r++) {
      ctx.beginPath();
      ctx.moveTo(sx + r * sw * 0.1, topY);
      ctx.lineTo(sx + r * sw * 0.14, topY + sh * 0.3);
      ctx.strokeStyle = 'rgba(130, 95, 35, 0.45)';
      ctx.stroke();
    }
  };
  drawStall(w * 0.21, false);
  drawStall(w * 0.79, true);

  // Colorful triangular bunting flags connecting the stalls
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.24, h * 0.33);
  ctx.quadraticCurveTo(w * 0.5, h * 0.41, w * 0.76, h * 0.33);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();
  const flagColors = ['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#f97316'];
  for (let i = 1; i <= 11; i++) {
    const u = i / 12;
    const fx = w * (0.24 + u * 0.52);
    const fy = h * 0.33 + Math.sin(u * Math.PI) * h * 0.04;
    const sway = Math.sin(t * 3 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy);
    ctx.lineTo(fx + 7, fy);
    ctx.lineTo(fx + sway, fy + h * 0.025);
    ctx.closePath();
    ctx.fillStyle = flagColors[i % flagColors.length];
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Foreground produce baskets
  drawStyledRect(ctx, w * 0.03, h * 0.85, w * 0.06, h * 0.07, '#b47842', artStyle, 2, 6);
  drawStyledEllipse(ctx, w * 0.06, h * 0.85, w * 0.03, h * 0.018, '#ef4444', artStyle, 2);
  drawStyledRect(ctx, w * 0.91, h * 0.85, w * 0.06, h * 0.07, '#b47842', artStyle, 2, 6);
  drawStyledEllipse(ctx, w * 0.94, h * 0.85, w * 0.03, h * 0.018, '#22c55e', artStyle, 2);
}

function drawTrieuDinh(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  // Palace hall interior
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#5a1818');
  bg.addColorStop(0.68, '#882424');
  bg.addColorStop(1, '#b8864a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Red pillars
  for (const px of [0.1, 0.25, 0.75, 0.9]) {
    drawStyledRect(ctx, w * px - w * 0.025, 0, w * 0.05, h * 0.72, '#991b1b', artStyle, 3, 2);
    drawStyledRect(ctx, w * px - w * 0.032, h * 0.67, w * 0.064, h * 0.05, '#eab308', artStyle, 2, 4);
  }

  // Golden throne & dragon screen in center
  drawStyledRect(ctx, w * 0.34, h * 0.14, w * 0.32, h * 0.45, '#ca8a04', artStyle, 3, 12);
  drawStyledRect(ctx, w * 0.37, h * 0.18, w * 0.26, h * 0.37, '#7f1d1d', artStyle, 2, 8);
  // Sun motif on screen
  drawStyledCircle(ctx, w * 0.5, h * 0.34, w * 0.05, '#facc15', artStyle, 2);

  // Carpet & steps
  drawStyledRect(ctx, w * 0.38, h * 0.58, w * 0.24, h * 0.1, '#d97706', artStyle, 2.5, 4);
  ctx.beginPath();
  ctx.moveTo(w * 0.42, h * 0.68);
  ctx.lineTo(w * 0.58, h * 0.68);
  ctx.lineTo(w * 0.72, h);
  ctx.lineTo(w * 0.28, h);
  ctx.closePath();
  ctx.fillStyle = '#b91c1c';
  ctx.fill();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Gentle hanging lanterns
  for (const lx of [0.18, 0.82]) {
    const sway = Math.sin(t * 2 + lx * 5) * 4;
    drawStyledCircle(ctx, w * lx + sway, h * 0.18, w * 0.028, '#ef4444', artStyle, 2);
  }
}

function drawThanhCo(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.6, t, sky, artStyle);
  ctx.fillStyle = '#84a955';
  ctx.fillRect(0, h * 0.6, w, h * 0.4);

  // Ancient stone citadel (Thành Nhà Hồ style!)
  drawStyledRect(ctx, w * 0.12, h * 0.36, w * 0.76, h * 0.32, '#94a3b8', artStyle, 3, 2);
  // Battlements
  for (let i = 0; i < 12; i++) {
    drawStyledRect(ctx, w * (0.12 + i * 0.064), h * 0.31, w * 0.04, h * 0.05, '#cbd5e1', artStyle, 2, 2);
  }
  // Arched stone gate
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.55, w * 0.075, Math.PI, 0);
  ctx.lineTo(w * 0.575, h * 0.68);
  ctx.lineTo(w * 0.425, h * 0.68);
  ctx.closePath();
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.stroke();

  // Flag fluttering
  const wave = Math.sin(t * 5) * 8;
  drawStyledRect(ctx, w * 0.496, h * 0.14, w * 0.008, h * 0.18, '#475569', artStyle, 1.5, 1);
  ctx.beginPath();
  ctx.moveTo(w * 0.504, h * 0.15);
  ctx.quadraticCurveTo(w * 0.56, h * 0.14 + wave, w * 0.61, h * 0.17 + wave * 0.6);
  ctx.lineTo(w * 0.504, h * 0.22);
  ctx.closePath();
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.stroke();
}

function drawLangQue(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.52, t, sky, artStyle);
  // Distant hills
  ctx.beginPath();
  ctx.moveTo(0, h * 0.52);
  ctx.quadraticCurveTo(w * 0.25, h * 0.4, w * 0.52, h * 0.52);
  ctx.quadraticCurveTo(w * 0.78, h * 0.42, w, h * 0.52);
  ctx.lineTo(w, h * 0.6);
  ctx.lineTo(0, h * 0.6);
  ctx.closePath();
  ctx.fillStyle = '#73a352';
  ctx.fill();

  // Golden rice paddy field
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, h * 0.55, w, h * 0.25);
  // Dirt path
  ctx.fillStyle = '#c8a97e';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  drawTree(ctx, w * 0.15, h * 0.62, 1.3, w, artStyle);
  drawTree(ctx, w * 0.88, h * 0.62, 1.1, w, artStyle);
}

function drawChienTruong(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.6);
  grad.addColorStop(0, '#7c2d12');
  grad.addColorStop(1, '#fdba74');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h * 0.6);

  // River / waves
  ctx.fillStyle = '#1e40af';
  ctx.fillRect(0, h * 0.55, w, h * 0.25);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const wx = ((w * 0.18 * i + t * 25) % w);
    ctx.beginPath();
    ctx.moveTo(wx, h * (0.62 + (i % 3) * 0.05));
    ctx.lineTo(wx + w * 0.08, h * (0.62 + (i % 3) * 0.05));
    ctx.stroke();
  }
  // Shore
  ctx.fillStyle = '#92400e';
  ctx.fillRect(0, h * 0.76, w, h * 0.24);
}

function drawBanDoCo(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#ebd5a7';
  ctx.fillRect(0, 0, w, h);
  // Parchment border
  drawStyledRect(ctx, w * 0.03, h * 0.05, w * 0.94, h * 0.9, 'rgba(235, 213, 167, 0.3)', artStyle, 4, 16, '#78350f');
  // Grid lines
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.15)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo((w * i) / 8, h * 0.05);
    ctx.lineTo((w * i) / 8, h * 0.95);
    ctx.stroke();
  }
  // Map landmass silhouette
  ctx.beginPath();
  ctx.ellipse(w * 0.45, h * 0.48, w * 0.28, h * 0.26, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#d4b475';
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Animated dashed journey trail
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -t * 30;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.65);
  ctx.quadraticCurveTo(w * 0.45, h * 0.25, w * 0.74, h * 0.45);
  ctx.stroke();
  ctx.restore();
  drawStyledCircle(ctx, w * 0.22, h * 0.65, w * 0.012, '#dc2626', artStyle, 2);
  drawStyledCircle(ctx, w * 0.74, h * 0.45, w * 0.015, '#eab308', artStyle, 2);
}

function drawNhaCo(ctx: CanvasCtx2D, w: number, h: number, isLibrary: boolean, artStyle: ArtStyle) {
  ctx.fillStyle = '#d6b68a';
  ctx.fillRect(0, 0, w, h * 0.72);
  ctx.fillStyle = '#8b5e34';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  // Wooden beams
  drawStyledRect(ctx, 0, 0, w, h * 0.08, '#5c3a21', artStyle, 2, 0);
  drawStyledRect(ctx, w * 0.06, h * 0.08, w * 0.04, h * 0.64, '#5c3a21', artStyle, 2, 0);
  drawStyledRect(ctx, w * 0.9, h * 0.08, w * 0.04, h * 0.64, '#5c3a21', artStyle, 2, 0);

  if (isLibrary) {
    // Bookshelf
    drawStyledRect(ctx, w * 0.18, h * 0.16, w * 0.28, h * 0.56, '#6b4226', artStyle, 3, 4);
    for (let row = 0; row < 3; row++) {
      const sy = h * (0.28 + row * 0.14);
      ctx.fillStyle = '#472a17';
      ctx.fillRect(w * 0.19, sy, w * 0.26, h * 0.02);
      for (let b = 0; b < 7; b++) {
        drawStyledRect(
          ctx,
          w * (0.2 + b * 0.034),
          sy - h * 0.09,
          w * 0.026,
          h * 0.09,
          ['#b91c1c', '#1d4ed8', '#eab308', '#15803d'][b % 4],
          artStyle,
          1.5,
          2
        );
      }
    }
  } else {
    // Window
    drawStyledRect(ctx, w * 0.36, h * 0.18, w * 0.28, h * 0.28, '#bae6fd', artStyle, 3, 4);
  }
}

function drawThuongCang(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.48, t, sky, artStyle);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, h * 0.48, w, h * 0.32);
  // Wooden pier
  drawStyledRect(ctx, 0, h * 0.72, w, h * 0.28, '#92400e', artStyle, 3, 0);
  // Distant ship
  const shipX = w * 0.68 + Math.sin(t * 1.2) * 12;
  ctx.beginPath();
  ctx.moveTo(shipX - w * 0.1, h * 0.56);
  ctx.lineTo(shipX + w * 0.1, h * 0.56);
  ctx.lineTo(shipX + w * 0.07, h * 0.62);
  ctx.lineTo(shipX - w * 0.07, h * 0.62);
  ctx.closePath();
  ctx.fillStyle = '#78350f';
  ctx.fill();
  ctx.stroke();
  // Sail
  drawStyledRect(ctx, shipX - w * 0.04, h * 0.36, w * 0.08, h * 0.18, '#fef3c7', artStyle, 2, 4);
}

function drawExplainerStage(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, artStyle === 'paper' ? '#f6ebd4' : '#f8fafc');
  grad.addColorStop(1, artStyle === 'paper' ? '#ebd8b0' : '#e2e8f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle geometric grid
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.12)';
  ctx.lineWidth = 1;
  const step = Math.round(w * 0.04);
  for (let x = 0; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // Floor horizon line
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);
  // Floating subtle circle
  ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
  ctx.beginPath();
  ctx.arc(w * 0.85, h * 0.18 + Math.sin(t) * 6, w * 0.08, 0, Math.PI * 2);
  ctx.fill();
}

function drawPhongHoc(ctx: CanvasCtx2D, w: number, h: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, w, h * 0.72);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  // Chalkboard
  drawStyledRect(ctx, w * 0.18, h * 0.1, w * 0.64, h * 0.44, '#14532d', artStyle, 4, 8, '#78350f');
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = getFontString(w * 0.022, 'bold', artStyle);
  ctx.fillText('E = mc²   ·   1 + 1 = 2', w * 0.23, h * 0.22);
}

function drawPhongThiNghiem(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, w, h * 0.72);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  // Lab counter
  drawStyledRect(ctx, w * 0.08, h * 0.6, w * 0.84, h * 0.15, '#cbd5e1', artStyle, 2.5, 4);
  // Flasks with bubbling liquid
  drawStyledRect(ctx, w * 0.76, h * 0.48, w * 0.04, h * 0.12, '#38bdf8', artStyle, 2, 10);
  drawStyledCircle(ctx, w * 0.78, h * 0.45 - ((t * 20) % 25), w * 0.006, '#bae6fd', artStyle, 1);
  drawStyledRect(ctx, w * 0.83, h * 0.46, w * 0.045, h * 0.14, '#a855f7', artStyle, 2, 12);
}

function drawVuTru(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#020617');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Twinkling stars
  for (let i = 0; i < 45; i++) {
    const sx = ((i * 197) % 100) * 0.01 * w;
    const sy = ((i * 113) % 85) * 0.01 * h;
    const alpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, 3, 3);
  }
  // Planet with ring
  drawStyledCircle(ctx, w * 0.8, h * 0.24, w * 0.065, '#f97316', artStyle, 2);
  ctx.beginPath();
  ctx.ellipse(w * 0.8, h * 0.24, w * 0.11, w * 0.025, -0.25, 0, Math.PI * 2);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawSanChungKhoan(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h * 0.75);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, h * 0.75, w, h * 0.25);

  // Giant stock chart monitor
  drawStyledRect(ctx, w * 0.15, h * 0.1, w * 0.7, h * 0.48, '#020617', artStyle, 3, 12, '#334155');
  ctx.beginPath();
  ctx.moveTo(w * 0.18, h * 0.46);
  for (let i = 0; i <= 10; i++) {
    const px = w * (0.18 + i * 0.064);
    const py = h * (0.44 - i * 0.022 + Math.sin(t * 2 + i) * 0.025);
    ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 5;
  ctx.stroke();
}

function drawVanPhong(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, w, h * 0.74);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);
  // Big window showing sky
  drawStyledRect(ctx, w * 0.16, h * 0.1, w * 0.68, h * 0.44, sky.top, artStyle, 3, 6);
  // Desk
  drawStyledRect(ctx, w * 0.18, h * 0.62, w * 0.64, h * 0.14, '#78350f', artStyle, 2.5, 4);
}

function drawCuaHang(ctx: CanvasCtx2D, w: number, h: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#fef2f2';
  ctx.fillRect(0, 0, w, h * 0.72);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  // Striped awning
  for (let i = 0; i < 8; i++) {
    drawStyledRect(
      ctx,
      (w * i) / 8,
      0,
      w / 8,
      h * 0.12,
      i % 2 === 0 ? '#ef4444' : '#ffffff',
      artStyle,
      2,
      0
    );
  }
  // Shelves
  drawStyledRect(ctx, w * 0.12, h * 0.25, w * 0.25, h * 0.45, '#e2e8f0', artStyle, 2, 4);
  drawStyledRect(ctx, w * 0.63, h * 0.25, w * 0.25, h * 0.45, '#e2e8f0', artStyle, 2, 4);
}

function drawQuanCaPhe(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#f5e1c8';
  ctx.fillRect(0, 0, w, h * 0.74);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);
  // Warm pendant lights
  for (const lx of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(w * lx, 0);
    ctx.lineTo(w * lx, h * 0.15);
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawStyledCircle(ctx, w * lx, h * 0.17, w * 0.02, '#fde047', artStyle, 2);
  }
  // Menu board
  drawStyledRect(ctx, w * 0.35, h * 0.22, w * 0.3, h * 0.24, '#1e293b', artStyle, 3, 6);
  // Table
  drawStyledRect(ctx, w * 0.36, h * 0.64, w * 0.28, h * 0.04, '#78350f', artStyle, 2, 4);
  void t;
}

function drawPhongKhach(ctx: CanvasCtx2D, w: number, h: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, w, h * 0.72);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  // Sofa
  drawStyledRect(ctx, w * 0.25, h * 0.52, w * 0.5, h * 0.22, '#0ea5e9', artStyle, 3, 14);
  // Framed picture
  drawStyledRect(ctx, w * 0.42, h * 0.16, w * 0.16, h * 0.18, '#fde68a', artStyle, 3, 4);
}

function drawHemBiAn(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#090d16');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Moon & fog
  drawStyledCircle(ctx, w * 0.78, h * 0.18, w * 0.055, '#fef9c3', artStyle, 1.5);
  // Street lamp glow
  const glow = 0.22 + Math.sin(t * 3) * 0.04;
  ctx.fillStyle = `rgba(250, 204, 21, ${glow.toFixed(2)})`;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.25);
  ctx.lineTo(w * 0.38, h * 0.78);
  ctx.lineTo(w * 0.06, h * 0.78);
  ctx.closePath();
  ctx.fill();
  drawStyledRect(ctx, w * 0.21, h * 0.24, w * 0.015, h * 0.54, '#334155', artStyle, 2, 2);
}

function drawPhongMayChu(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);
  // Neon floor grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + (i - 5) * w * 0.1, h * 0.72);
    ctx.lineTo(w * 0.5 + (i - 5) * w * 0.2, h);
    ctx.stroke();
  }
  // Server racks with blinking LEDs
  for (const rx of [0.12, 0.76]) {
    drawStyledRect(ctx, w * rx, h * 0.16, w * 0.12, h * 0.56, '#1e293b', artStyle, 2.5, 6, '#38bdf8');
    for (let r = 0; r < 6; r++) {
      const on = Math.sin(t * 5 + r + rx * 10) > 0;
      drawStyledCircle(ctx, w * (rx + 0.03), h * (0.22 + r * 0.08), 4, on ? '#22d3ee' : '#334155', artStyle, 0);
    }
  }
}

function drawThanhPho(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.65, t, sky, artStyle);
  const bHeights = [0.35, 0.48, 0.3, 0.52, 0.42, 0.36, 0.46];
  for (let i = 0; i < bHeights.length; i++) {
    const bw = w / bHeights.length;
    const bh = h * bHeights[i];
    drawStyledRect(ctx, i * bw, h * 0.72 - bh, bw * 0.92, bh, '#475569', artStyle, 2, 2);
  }
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
}

function drawNuiRung(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.62, t, sky, artStyle);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.65);
  ctx.lineTo(w * 0.25, h * 0.32);
  ctx.lineTo(w * 0.5, h * 0.65);
  ctx.lineTo(w * 0.75, h * 0.28);
  ctx.lineTo(w, h * 0.65);
  ctx.closePath();
  ctx.fillStyle = '#4d7c0f';
  ctx.fill();
  ctx.fillStyle = '#84cc16';
  ctx.fillRect(0, h * 0.65, w, h * 0.35);
}

/* ==================== 15 NEW DIVERSE BACKGROUNDS ==================== */

function drawChuaCo(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.64, t, sky, artStyle);
  // Courtyard stone floor
  ctx.fillStyle = '#a8a29e';
  ctx.fillRect(0, h * 0.64, w, h * 0.36);
  // Ancient banyan tree on the left
  drawTree(ctx, w * 0.14, h * 0.66, 1.5, w, artStyle);

  // Curved pagoda / communal house roof
  const cx = w * 0.56;
  drawStyledRect(ctx, cx - w * 0.2, h * 0.38, w * 0.4, h * 0.27, '#efe2cf', artStyle, 2.5, 4);
  // Red wooden pillars
  for (const px of [-0.15, -0.05, 0.05, 0.15]) {
    drawStyledRect(ctx, cx + w * px - w * 0.014, h * 0.38, w * 0.028, h * 0.27, '#991b1b', artStyle, 2, 2);
  }
  // Curved tile roof tiers
  const drawTier = (ry: number, rw: number, rh: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - rw * 0.56, ry);
    ctx.quadraticCurveTo(cx - rw * 0.48, ry - rh * 0.25, cx, ry - rh);
    ctx.quadraticCurveTo(cx + rw * 0.48, ry - rh * 0.25, cx + rw * 0.56, ry);
    ctx.closePath();
    ctx.fillStyle = '#7c2d12';
    ctx.fill();
    ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };
  drawTier(h * 0.4, w * 0.48, h * 0.14);
  drawTier(h * 0.3, w * 0.32, h * 0.12);

  // Swaying red lanterns & incense smoke
  for (const lx of [cx - w * 0.16, cx + w * 0.16]) {
    const sway = Math.sin(t * 2 + lx) * w * 0.005;
    drawStyledCircle(ctx, lx + sway, h * 0.44, w * 0.016, '#ef4444', artStyle, 2);
  }
  // Stone incense burner + rising curl
  drawStyledRect(ctx, cx - w * 0.025, h * 0.58, w * 0.05, h * 0.08, '#78716c', artStyle, 2, 4);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.57);
  ctx.bezierCurveTo(
    cx + Math.sin(t * 2) * 14,
    h * 0.5,
    cx - Math.cos(t * 2) * 14,
    h * 0.45,
    cx + Math.sin(t * 1.5) * 10,
    h * 0.38
  );
  ctx.stroke();
  ctx.restore();
}

function drawSaMacKimTuThap(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  skyGrad.addColorStop(0, sky.top === '#8cc9ec' ? '#f59e0b' : sky.top);
  skyGrad.addColorStop(1, '#fde68a');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.65);

  // Large desert sun
  drawStyledCircle(ctx, w * 0.78, h * 0.22, w * 0.06, '#fef08a', artStyle, 1.5);

  // 3 Pyramids
  const pyramids = [
    { x: 0.24, y: 0.64, bw: 0.24, ph: 0.26, lit: '#d97706', dark: '#92400e' },
    { x: 0.5, y: 0.64, bw: 0.32, ph: 0.36, lit: '#f59e0b', dark: '#b45309' },
    { x: 0.76, y: 0.65, bw: 0.18, ph: 0.2, lit: '#fbbf24', dark: '#b45309' },
  ];
  for (const p of pyramids) {
    const px = w * p.x;
    const py = h * p.y;
    const hw = w * p.bw * 0.5;
    const ph = h * p.ph;
    ctx.beginPath();
    ctx.moveTo(px - hw, py);
    ctx.lineTo(px, py - ph);
    ctx.lineTo(px + hw * 0.25, py);
    ctx.closePath();
    ctx.fillStyle = p.lit;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(px + hw * 0.25, py);
    ctx.lineTo(px, py - ph);
    ctx.lineTo(px + hw, py);
    ctx.closePath();
    ctx.fillStyle = p.dark;
    ctx.fill();

    ctx.strokeStyle = ART_STYLE_CONFIGS[artStyle].strokeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - hw, py);
    ctx.lineTo(px, py - ph);
    ctx.lineTo(px + hw, py);
    ctx.stroke();
  }

  // Rolling sand dunes
  ctx.beginPath();
  ctx.moveTo(0, h * 0.66);
  ctx.quadraticCurveTo(w * 0.28, h * 0.58, w * 0.56, h * 0.67);
  ctx.quadraticCurveTo(w * 0.8, h * 0.74, w, h * 0.64);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = '#eab308';
  ctx.fill();

  // Subtle drifting sand streaks
  ctx.save();
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const sx = ((w * 0.2 * i + t * (45 + i * 7)) % (w + 160)) - 80;
    const sy = h * (0.72 + (i % 3) * 0.08);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + w * 0.08, sy - 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDaiDuongSau(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.55, '#0c4a6e');
  grad.addColorStop(1, '#082f49');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Underwater light shafts
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const shift = Math.sin(t * 0.8 + i) * w * 0.02;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.12)';
    ctx.beginPath();
    ctx.moveTo(w * (0.15 + i * 0.22) + shift, 0);
    ctx.lineTo(w * (0.23 + i * 0.22) + shift, 0);
    ctx.lineTo(w * (0.34 + i * 0.2) + shift, h * 0.85);
    ctx.lineTo(w * (0.12 + i * 0.2) + shift, h * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Seabed & colorful coral silhouettes
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, h * 0.82, w, h * 0.18);
  const corals = [
    { x: 0.1, c: '#fb7185', r: 0.05 },
    { x: 0.2, c: '#f59e0b', r: 0.04 },
    { x: 0.8, c: '#c084fc', r: 0.055 },
    { x: 0.9, c: '#34d399', r: 0.045 },
  ];
  for (const co of corals) {
    drawStyledCircle(ctx, w * co.x, h * 0.84, w * co.r, co.c, artStyle, 2);
  }

  // Rising bubbles
  for (let i = 0; i < 14; i++) {
    const bx = w * (((i * 0.17 + 0.07) % 0.9) + 0.05) + Math.sin(t * 2 + i) * 6;
    const by = h - ((t * (28 + (i % 4) * 9) + i * 75) % (h * 0.92));
    drawStyledCircle(ctx, bx, by, 3 + (i % 4) * 2.5, 'rgba(224, 242, 254, 0.45)', artStyle, 1);
  }

  // Small swimming fish school
  for (let i = 0; i < 5; i++) {
    const fx = ((w * 0.2 * i + t * 36) % (w + 100)) - 50;
    const fy = h * (0.28 + (i % 3) * 0.12) + Math.sin(t * 3 + i) * 6;
    drawStyledEllipse(ctx, fx, fy, w * 0.018, h * 0.014, '#fde047', artStyle, 1.5);
  }
}

function drawBenTrongCoThe(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#450a0a');
  grad.addColorStop(0.5, '#7f1d1d');
  grad.addColorStop(1, '#450a0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Curved organic vessel walls top & bottom
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h * 0.16);
  ctx.quadraticCurveTo(w * 0.5, h * 0.22 + Math.sin(t * 2) * 8, 0, h * 0.14);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w, h);
  ctx.lineTo(w, h * 0.84);
  ctx.quadraticCurveTo(w * 0.5, h * 0.78 - Math.sin(t * 2) * 8, 0, h * 0.86);
  ctx.closePath();
  ctx.fill();

  // Flowing red blood cells & bright neural/energy pulses
  for (let i = 0; i < 12; i++) {
    const cx = ((i * w * 0.11 + t * (45 + (i % 3) * 14)) % (w + 90)) - 45;
    const cy = h * (0.26 + ((i * 37) % 50) / 100) + Math.sin(t * 2 + i) * 10;
    const rx = w * (0.022 + (i % 3) * 0.005);
    drawStyledEllipse(ctx, cx, cy, rx, rx * 0.62, '#dc2626', artStyle, 2);
    drawStyledEllipse(ctx, cx, cy, rx * 0.45, rx * 0.25, '#991b1b', artStyle, 0);
  }
  for (let i = 0; i < 5; i++) {
    const sx = ((i * w * 0.23 + t * 70) % (w + 60)) - 30;
    const sy = h * (0.3 + i * 0.1);
    drawStyledCircle(ctx, sx, sy, w * 0.009, '#fde047', artStyle, 0);
  }
}

function drawBangPhanToi(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#0f2922';
  ctx.fillRect(0, 0, w, h);
  // Subtle chalk grid
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
  ctx.lineWidth = 1;
  const step = Math.max(36, Math.round(w * 0.045));
  for (let x = 0; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // Wooden chalkboard ledge
  drawStyledRect(ctx, 0, h * 0.9, w, h * 0.1, '#78350f', artStyle, 2, 0);
  // Decorative chalk formula & animated circle diagram on sides
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.26)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.16, h * 0.25, w * 0.055, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.78, h * 0.34);
  ctx.lineTo(w * 0.84, h * 0.24 + Math.sin(t) * 4);
  ctx.lineTo(w * 0.91, h * 0.19);
  ctx.stroke();
  ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
  ctx.font = getFontString(w * 0.022, 'bold');
  ctx.fillText('E = mc²', w * 0.11, h * 0.42);
  ctx.fillText('A → B → C', w * 0.78, h * 0.42);
  ctx.restore();
}

function drawNganHangKhoBac(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, h * 0.75);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, h * 0.75, w, h * 0.25);

  // Marble pillars
  for (const px of [0.06, 0.86]) {
    drawStyledRect(ctx, w * px, h * 0.06, w * 0.08, h * 0.69, '#cbd5e1', artStyle, 2.5, 4);
  }
  // Giant circular bank vault door in center
  const vx = w * 0.5;
  const vy = h * 0.44;
  const vr = Math.min(w, h) * 0.24;
  drawStyledCircle(ctx, vx, vy, vr, '#64748b', artStyle, 3);
  drawStyledCircle(ctx, vx, vy, vr * 0.76, '#94a3b8', artStyle, 2.5);
  ctx.save();
  ctx.translate(vx, vy);
  ctx.rotate(t * 0.35);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = Math.max(3, w * 0.005);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * vr * 0.55, Math.sin(a) * vr * 0.55);
    ctx.stroke();
  }
  ctx.restore();
  drawStyledCircle(ctx, vx, vy, vr * 0.2, '#eab308', artStyle, 2);

  // Gold bar stacks
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3 - row; col++) {
      drawStyledRect(
        ctx,
        w * (0.2 + col * 0.055 + row * 0.025),
        h * (0.68 - row * 0.045),
        w * 0.05,
        h * 0.04,
        '#facc15',
        artStyle,
        2,
        4
      );
    }
  }
}

function drawNhaMayCongNghiep(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, h * 0.74);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);

  // Industrial windows
  for (const wx of [0.14, 0.42, 0.7]) {
    drawStyledRect(ctx, w * wx, h * 0.12, w * 0.16, h * 0.22, '#7dd3fc', artStyle, 2.5, 4);
  }

  // Rotating gears
  const drawGear = (gx: number, gy: number, r: number, dir: number, color: string) => {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(t * 0.9 * dir);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = color;
      ctx.fillRect(-r * 0.18, -r * 1.2, r * 0.36, r * 0.35);
    }
    drawStyledCircle(ctx, 0, 0, r, color, artStyle, 2);
    drawStyledCircle(ctx, 0, 0, r * 0.35, '#334155', artStyle, 2);
    ctx.restore();
  };
  drawGear(w * 0.22, h * 0.52, w * 0.045, 1, '#f59e0b');
  drawGear(w * 0.31, h * 0.57, w * 0.032, -1.3, '#94a3b8');

  // Conveyor belt & moving boxes
  drawStyledRect(ctx, w * 0.1, h * 0.68, w * 0.8, h * 0.06, '#475569', artStyle, 2.5, 8);
  for (let i = 0; i < 4; i++) {
    const bx = w * 0.12 + ((i * w * 0.2 + t * 55) % (w * 0.7));
    drawStyledRect(ctx, bx, h * 0.60, w * 0.06, h * 0.08, '#d97706', artStyle, 2, 4);
  }
}

function drawRapChieuPhim(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, w, h);

  // Glowing cinema screen
  const glow = 0.88 + Math.sin(t * 2.5) * 0.12;
  drawStyledRect(
    ctx,
    w * 0.16,
    h * 0.1,
    w * 0.68,
    h * 0.44,
    `rgba(224, 242, 254, ${glow.toFixed(2)})`,
    artStyle,
    3,
    8
  );
  // Red velvet curtains left & right
  drawStyledRect(ctx, 0, 0, w * 0.14, h * 0.78, '#991b1b', artStyle, 2.5, 0);
  drawStyledRect(ctx, w * 0.86, 0, w * 0.14, h * 0.78, '#991b1b', artStyle, 2.5, 0);

  // Cinema seat rows silhouette
  ctx.fillStyle = '#7f1d1d';
  for (let i = 0; i < 8; i++) {
    drawStyledRect(ctx, w * (0.12 + i * 0.098), h * 0.66, w * 0.075, h * 0.16, '#7f1d1d', artStyle, 1.5, 10);
  }
  // Concession counter in front with S / M / L drink cups silhouette
  drawStyledRect(ctx, w * 0.34, h * 0.76, w * 0.32, h * 0.24, '#27272a', artStyle, 2, 6);
  drawStyledRect(ctx, w * 0.40, h * 0.69, w * 0.032, h * 0.07, '#38bdf8', artStyle, 1.5, 3);
  drawStyledRect(ctx, w * 0.48, h * 0.66, w * 0.038, h * 0.10, '#f59e0b', artStyle, 1.5, 3);
  drawStyledRect(ctx, w * 0.56, h * 0.64, w * 0.044, h * 0.12, '#ef4444', artStyle, 1.5, 3);
}

function drawCongVien(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.62, t, sky, artStyle);
  // Green lawn & stone pathway
  ctx.fillStyle = '#65a30d';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.fillStyle = '#d6d3d1';
  ctx.beginPath();
  ctx.moveTo(w * 0.4, h * 0.62);
  ctx.lineTo(w * 0.6, h * 0.62);
  ctx.lineTo(w * 0.82, h);
  ctx.lineTo(w * 0.18, h);
  ctx.closePath();
  ctx.fill();

  drawTree(ctx, w * 0.16, h * 0.66, 1.4, w, artStyle);
  drawTree(ctx, w * 0.84, h * 0.66, 1.4, w, artStyle);

  // Wooden park bench
  drawStyledRect(ctx, w * 0.38, h * 0.58, w * 0.24, h * 0.08, '#92400e', artStyle, 2, 4);
  drawStyledRect(ctx, w * 0.37, h * 0.66, w * 0.26, h * 0.03, '#b45309', artStyle, 2, 3);

  // Drifting autumn leaves
  for (let i = 0; i < 8; i++) {
    const lx = w * ((0.12 * i + 0.05) % 0.92) + Math.sin(t * 1.8 + i) * 18;
    const ly = ((t * (22 + i * 3) + i * 80) % (h * 0.85));
    drawStyledEllipse(ctx, lx, ly, 5, 3, i % 2 === 0 ? '#f97316' : '#eab308', artStyle, 0);
  }
}

function drawPhongNguDem(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  timeOfDay: 'day' | 'sunset' | 'night',
  artStyle: ArtStyle
) {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, h * 0.74);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);

  // Window showing sky/moon
  drawStyledRect(
    ctx,
    w * 0.36,
    h * 0.12,
    w * 0.28,
    h * 0.3,
    timeOfDay === 'day' ? '#7dd3fc' : '#0f172a',
    artStyle,
    3,
    6
  );
  if (timeOfDay !== 'day') {
    drawStyledCircle(ctx, w * 0.56, h * 0.2, w * 0.024, '#fef08a', artStyle, 0);
  }
  // Desk & warm desk lamp glow
  drawStyledRect(ctx, w * 0.62, h * 0.58, w * 0.28, h * 0.16, '#78350f', artStyle, 2.5, 4);
  const lampPulse = 0.25 + Math.sin(t * 2) * 0.04;
  ctx.fillStyle = `rgba(253, 224, 71, ${lampPulse.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.48, w * 0.12, 0, Math.PI * 2);
  ctx.fill();
  drawStyledRect(ctx, w * 0.77, h * 0.48, w * 0.015, h * 0.1, '#94a3b8', artStyle, 1.5, 2);
  drawStyledCircle(ctx, w * 0.78, h * 0.46, w * 0.03, '#facc15', artStyle, 2);

  // Bed / bookshelf silhouette on left
  drawStyledRect(ctx, w * 0.08, h * 0.56, w * 0.32, h * 0.18, '#475569', artStyle, 2.5, 8);
  drawStyledRect(ctx, w * 0.09, h * 0.52, w * 0.1, h * 0.06, '#e2e8f0', artStyle, 2, 6);
}

function drawSanKhauDienThuyet(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h * 0.75);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, h * 0.75, w, h * 0.25);

  // Three soft spotlights from ceiling
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const sx = w * (0.25 + i * 0.25) + Math.sin(t * 0.9 + i) * w * 0.03;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.09)';
    ctx.beginPath();
    ctx.moveTo(w * (0.25 + i * 0.25), 0);
    ctx.lineTo(sx - w * 0.12, h * 0.85);
    ctx.lineTo(sx + w * 0.12, h * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Iconic red circular stage rug
  drawStyledEllipse(ctx, w * 0.5, h * 0.83, w * 0.28, h * 0.065, '#dc2626', artStyle, 2.5);
  // Subtle backdrop screen ring
  ctx.save();
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.38, Math.min(w, h) * 0.19, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawRungSuongMu(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, sky.top === '#8cc9ec' ? '#334155' : sky.top);
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft moon/sun disk
  drawStyledCircle(ctx, w * 0.72, h * 0.2, w * 0.055, '#fef9c3', artStyle, 0);

  // Layered pine trees
  const layers = [
    { color: '#1e3a2f', y: 0.7, step: 0.09, th: 0.34 },
    { color: '#142921', y: 0.76, step: 0.12, th: 0.42 },
  ];
  for (const lay of layers) {
    for (let x = 0.04; x < 1.0; x += lay.step) {
      const px = w * x;
      const py = h * lay.y;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.05, py);
      ctx.lineTo(px, py - h * lay.th);
      ctx.lineTo(px + w * 0.05, py);
      ctx.closePath();
      ctx.fillStyle = lay.color;
      ctx.fill();
    }
  }
  ctx.fillStyle = '#0f1f19';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);

  // Drifting mist & fireflies
  ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.fillRect(0, h * 0.58 + Math.sin(t) * 6, w, h * 0.14);
  for (let i = 0; i < 10; i++) {
    const fx = w * (0.08 + ((i * 0.19) % 0.85)) + Math.sin(t * 1.6 + i) * 14;
    const fy = h * (0.45 + ((i * 0.11) % 0.38)) + Math.cos(t * 1.4 + i) * 10;
    const alpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillStyle = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGaTauCo(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  sky: { top: string; bottom: string; cloud: string },
  artStyle: ArtStyle
) {
  drawSkyAndClouds(ctx, w, h, h * 0.56, t, sky, artStyle);
  // Platform & tracks
  ctx.fillStyle = '#78716c';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  // Steel arch roof canopy
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(4, w * 0.005);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.62, w * 0.42, Math.PI, 0);
  ctx.stroke();

  // Perspective railway tracks
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.45, h * 0.62);
  ctx.lineTo(w * 0.2, h);
  ctx.moveTo(w * 0.55, h * 0.62);
  ctx.lineTo(w * 0.8, h);
  ctx.stroke();

  // Vintage station clock
  drawStyledCircle(ctx, w * 0.5, h * 0.24, w * 0.04, '#fef3c7', artStyle, 3);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.24);
  ctx.lineTo(w * 0.5, h * 0.21);
  ctx.moveTo(w * 0.5, h * 0.24);
  ctx.lineTo(w * 0.525, h * 0.24);
  ctx.stroke();
}

function drawMangLuoiAi(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#090d16');
  grad.addColorStop(0.5, '#17153b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const nodes: [number, number][] = [
    [0.14, 0.22],
    [0.32, 0.16],
    [0.24, 0.46],
    [0.5, 0.28],
    [0.48, 0.62],
    [0.72, 0.18],
    [0.82, 0.44],
    [0.68, 0.72],
    [0.16, 0.74],
    [0.88, 0.76],
  ];
  const edges: [number, number][] = [
    [0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [2, 8],
    [3, 5], [3, 6], [4, 7], [5, 6], [6, 9], [7, 9], [4, 6],
  ];

  ctx.save();
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    const [ax, ay] = nodes[a];
    const [bx, by] = nodes[b];
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * ax, h * ay);
    ctx.lineTo(w * bx, h * by);
    ctx.stroke();

    // Moving signal pulse along edge
    const p = (t * 0.45 + i * 0.19) % 1;
    const px = w * (ax + (bx - ax) * p);
    const py = h * (ay + (by - ay) * p);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (let i = 0; i < nodes.length; i++) {
    const [nx, ny] = nodes[i];
    drawStyledCircle(
      ctx,
      w * nx,
      h * ny,
      w * 0.012,
      i % 2 === 0 ? '#818cf8' : '#22d3ee',
      artStyle,
      2
    );
  }
}

function drawStudioPodcast(ctx: CanvasCtx2D, w: number, h: number, t: number, artStyle: ArtStyle) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Acoustic foam panels
  for (let col = 0; col < 5; col++) {
    drawStyledRect(ctx, w * (0.1 + col * 0.17), h * 0.12, w * 0.13, h * 0.44, '#312e81', artStyle, 1.5, 6);
  }
  // Neon LED strip glow
  const glow = 0.75 + Math.sin(t * 2) * 0.2;
  ctx.save();
  ctx.strokeStyle = `rgba(244, 114, 182, ${glow.toFixed(2)})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(w * 0.08, h * 0.1, w * 0.84, h * 0.48);
  ctx.restore();

  // Podcast desk & mic boom arm
  drawStyledRect(ctx, w * 0.15, h * 0.72, w * 0.7, h * 0.28, '#1e293b', artStyle, 2.5, 8);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.24, h * 0.72);
  ctx.lineTo(w * 0.3, h * 0.56);
  ctx.lineTo(w * 0.38, h * 0.58);
  ctx.stroke();
  drawStyledRect(ctx, w * 0.37, h * 0.55, w * 0.035, h * 0.055, '#475569', artStyle, 2, 8);
}

function drawAtmosphereOverlay(
  ctx: CanvasCtx2D,
  w: number,
  h: number,
  t: number,
  atmosphere: AtmosphereEffect
) {
  ctx.save();
  if (atmosphere === 'sunbeams') {
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(t * 0.7 + i) * w * 0.025;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.11)';
      ctx.beginPath();
      ctx.moveTo(w * (0.04 + i * 0.18), 0);
      ctx.lineTo(w * (0.14 + i * 0.18), 0);
      ctx.lineTo(w * (0.38 + i * 0.18) + sway, h);
      ctx.lineTo(w * (0.20 + i * 0.18) + sway, h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (atmosphere === 'rain') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 36; i++) {
      const rx = ((i * 97 + Math.floor(t * 140) * 0.25) % (w + 60)) - 30;
      const ry = ((i * 53 + t * (480 + (i % 5) * 45)) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 20);
      ctx.stroke();
    }
  } else if (atmosphere === 'snow') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 89) % w) + Math.sin(t * 1.4 + i) * 18;
      const sy = ((i * 61 + t * (42 + (i % 4) * 10)) % (h + 20)) - 10;
      const r = 2 + (i % 3) * 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (atmosphere === 'fog') {
    for (let i = 0; i < 3; i++) {
      const fx = Math.sin(t * 0.35 + i * 2) * w * 0.08;
      const fy = h * (0.58 + i * 0.13);
      const grad = ctx.createLinearGradient(0, fy, 0, fy + h * 0.18);
      grad.addColorStop(0, 'rgba(226, 232, 240, 0.02)');
      grad.addColorStop(0.5, 'rgba(226, 232, 240, 0.20)');
      grad.addColorStop(1, 'rgba(226, 232, 240, 0.02)');
      ctx.fillStyle = grad;
      ctx.fillRect(fx - w * 0.1, fy, w * 1.2, h * 0.18);
    }
  } else if (atmosphere === 'sparkles') {
    for (let i = 0; i < 20; i++) {
      const x = w * (0.05 + ((i * 0.17) % 0.9));
      const y = h * (0.08 + ((i * 0.23) % 0.78)) + Math.sin(t * 1.5 + i) * 6;
      const alpha = 0.25 + 0.65 * Math.abs(Math.sin(t * 2.4 + i * 1.3));
      const r = 2.2 + (i % 3) * 1.3;
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (atmosphere === 'bokeh') {
    const palette = ['rgba(253, 224, 71, 0.14)', 'rgba(56, 189, 248, 0.13)', 'rgba(244, 114, 182, 0.13)'];
    for (let i = 0; i < 12; i++) {
      const bx = w * (0.06 + ((i * 0.19) % 0.88)) + Math.sin(t * 0.6 + i) * 16;
      const by = h * (0.12 + ((i * 0.29) % 0.74)) + Math.cos(t * 0.5 + i) * 12;
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(bx, by, w * (0.025 + (i % 3) * 0.012), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (atmosphere === 'smoke' || atmosphere === 'embers') {
    // Các dải khói trôi chậm sát chân trời, bên trên mờ dần
    const tint = atmosphere === 'embers' ? '120, 53, 15' : '71, 85, 105';
    for (let i = 0; i < 4; i++) {
      const sx = ((i * 0.31 + t * 0.012 * (1 + i * 0.3)) % 1.3) * w - w * 0.15;
      const sy = h * (0.3 + (i % 2) * 0.12) + Math.sin(t * 0.4 + i) * h * 0.02;
      const r = w * (0.22 + (i % 3) * 0.06);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `rgba(${tint}, 0.22)`);
      g.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    if (atmosphere === 'embers') {
      // Ánh lửa hắt từ dưới lên + tàn lửa bay lên
      const glow = ctx.createLinearGradient(0, h, 0, h * 0.45);
      glow.addColorStop(0, 'rgba(249, 115, 22, 0.20)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, h * 0.45, w, h * 0.55);
      for (let i = 0; i < 26; i++) {
        const life = (t * (0.18 + (i % 5) * 0.04) + i * 0.137) % 1;
        const ex = w * ((i * 0.173) % 1) + Math.sin(t * 2 + i) * w * 0.02;
        const ey = h * (1 - life * 0.85);
        const a = (1 - life) * 0.85;
        ctx.fillStyle = `rgba(${i % 3 === 0 ? '254, 215, 170' : '251, 146, 60'}, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.6 + (i % 3) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (atmosphere === 'data_rain') {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.32)';
    for (let i = 0; i < 22; i++) {
      const dx = w * (0.04 + ((i * 0.13) % 0.92));
      const dy = ((i * 71 + t * (95 + (i % 4) * 20)) % (h + 30)) - 15;
      ctx.fillRect(dx, dy, 2.5, 14 + (i % 3) * 8);
    }
  }
  ctx.restore();
}
