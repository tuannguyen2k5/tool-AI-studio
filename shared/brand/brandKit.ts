/**
 * Bộ nhận diện kênh (brand kit): logo chìm ở góc + màn kết thương hiệu cuối phim.
 * Lưu một lần trong hồ sơ kênh, gắn vào từng phim bằng applyBrandKit (preview & xuất MP4 giống nhau).
 */
import type { BrandKit, ChannelProfile, MovieProject, Scene, WatermarkPosition } from '../types.js';
import type { CanvasCtx2D } from '../engine/styleUtils.js';
import { drawRoundedRectPath, getFontString } from '../engine/styleUtils.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';

export const BRAND_OUTRO_ID = 'brand_outro';

export function makeLogoText(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'TV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function makeHandle(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  return `@${slug || 'kenhcuaban'}`;
}

export function defaultBrandKit(profile?: Partial<ChannelProfile>): BrandKit {
  const name = profile?.channelName?.trim() || 'Kênh của bạn';
  return {
    channelName: name,
    handle: makeHandle(name),
    logoText: makeLogoText(name),
    primaryColor: profile?.brandColor || '#f59e0b',
    accentColor: '#0f172a',
    watermark: true,
    watermarkPosition: 'top-right',
    outro: true,
    outroText: 'Theo dõi kênh để xem tập tiếp theo!',
    outroSeconds: 4,
  };
}

function buildOutroScene(project: MovieProject, kit: BrandKit): Scene {
  const vertical = project.aspectRatio === '9:16';
  const niche = NICHE_PACKS[project.niche];
  const last = project.scenes.filter((s) => s.id !== BRAND_OUTRO_ID).slice(-1)[0];
  const charId = last?.actors[0]?.characterId ?? project.characters[0]?.id;
  const dur = Math.max(2.5, Math.min(8, kit.outroSeconds));
  return {
    id: BRAND_OUTRO_ID,
    chapterId: last?.chapterId,
    title: 'Màn kết thương hiệu',
    duration: dur,
    backgroundId: last?.backgroundId ?? niche?.recommendedBackgrounds[0] ?? 'studio',
    timeOfDay: last?.timeOfDay ?? 'day',
    atmosphere: 'sparkles',
    camera: { startZoom: 1.02, endZoom: 1.08, panX: 0, panY: 0 },
    transition: 'fade',
    transitionDuration: 0.5,
    actors: charId
      ? [
          {
            id: `${BRAND_OUTRO_ID}_actor`,
            characterId: charId,
            x: vertical ? 0.5 : 0.25,
            y: 0.88,
            scale: 1,
            flipX: false,
            emotion: 'happy',
            animation: 'wave',
          },
        ]
      : [],
    texts: [
      {
        id: `${BRAND_OUTRO_ID}_name`,
        text: kit.channelName.toUpperCase(),
        startTime: 0.2,
        duration: dur - 0.3,
        x: vertical ? 0.5 : 0.62,
        y: vertical ? 0.16 : 0.3,
        fontSize: vertical ? 64 : 60,
        color: '#ffffff',
        bgColor: kit.primaryColor,
        style: 'title',
        effect: 'pop',
        sfx: 'whoosh',
      },
      {
        id: `${BRAND_OUTRO_ID}_cta`,
        text: kit.outroText,
        startTime: 0.7,
        duration: dur - 0.8,
        x: vertical ? 0.5 : 0.62,
        y: vertical ? 0.27 : 0.48,
        fontSize: vertical ? 40 : 38,
        color: kit.accentColor,
        bgColor: '#ffffff',
        style: 'banner',
        effect: 'slide-up',
        sfx: 'ding',
      },
      {
        id: `${BRAND_OUTRO_ID}_handle`,
        text: kit.handle,
        startTime: 1.1,
        duration: dur - 1.2,
        x: vertical ? 0.5 : 0.62,
        y: vertical ? 0.35 : 0.62,
        fontSize: vertical ? 36 : 34,
        color: kit.primaryColor,
        bgColor: 'transparent',
        style: 'callout',
        effect: 'pop',
      },
    ],
    dialogues: [],
    actions: [],
    props: [],
  };
}

/** Gắn brand kit vào phim: logo chìm + (tuỳ chọn) màn kết cuối. Gọi lại để cập nhật. */
export function applyBrandKit(input: MovieProject, kit: BrandKit): MovieProject {
  const project: MovieProject = JSON.parse(JSON.stringify(input));
  project.brand = { ...kit };
  project.scenes = project.scenes.filter((s) => s.id !== BRAND_OUTRO_ID);
  if (kit.outro) project.scenes.push(buildOutroScene(project, kit));
  project.updatedAt = new Date().toISOString();
  return project;
}

export function removeBrandKit(input: MovieProject): MovieProject {
  const project: MovieProject = JSON.parse(JSON.stringify(input));
  delete project.brand;
  project.scenes = project.scenes.filter((s) => s.id !== BRAND_OUTRO_ID);
  project.updatedAt = new Date().toISOString();
  return project;
}

/** Logo chìm: ảnh PNG thật (nếu có) hoặc vòng tròn chữ tắt + @handle, mờ nhẹ, tránh vùng nút của Shorts/TikTok. */
export function drawBrandWatermark(
  ctx: CanvasCtx2D,
  kit: BrandKit,
  w: number,
  h: number,
  vertical: boolean,
  imageCache?: Map<string, unknown>
): void {
  if (!kit.watermark) return;
  const unit = Math.min(w, h);
  const r = unit * (vertical ? 0.036 : 0.032);
  const fontPx = r * 0.62;
  ctx.save();
  ctx.font = getFontString(fontPx, '800');
  const handleW = ctx.measureText(kit.handle).width;
  const boxW = r * 2 + handleW + r * 0.9;
  const boxH = r * 2;
  const margin = unit * 0.03;
  // 9:16: nằm sát góc trên (chữ nhấn của phim bắt đầu từ ~9% chiều cao) và tránh cột nút bên phải ở nửa dưới
  const topY = vertical ? h * 0.035 : margin;
  const pos: WatermarkPosition = kit.watermarkPosition;
  const x = pos.endsWith('left') ? margin : w - margin - boxW;
  const y = pos.startsWith('top') ? topY : h - (vertical ? h * 0.18 : margin) - boxH;

  ctx.globalAlpha = vertical ? 0.72 : 0.82;
  ctx.fillStyle = 'rgba(15,23,42,0.55)';
  drawRoundedRectPath(ctx, x, y, boxW, boxH, r);
  ctx.fill();

  const logoImg = kit.logoImageDataUrl ? imageCache?.get(kit.logoImageDataUrl) : undefined;
  if (logoImg && ctx.drawImage) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + r, y + r, r * 0.86, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, x + r * 0.14, y + r * 0.14, r * 1.72, r * 1.72);
    ctx.restore();
  } else {
    ctx.fillStyle = kit.primaryColor;
    ctx.beginPath();
    ctx.arc(x + r, y + r, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = getFontString(r * (kit.logoText.length > 2 ? 0.62 : 0.8), '800');
    ctx.fillText(kit.logoText.slice(0, 3), x + r, y + r + 1);
  }
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = getFontString(fontPx, '800');
  ctx.fillText(kit.handle, x + r * 2 + r * 0.35, y + r + 1);
  ctx.restore();
}
