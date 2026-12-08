/**
 * AI soát chuyển động: dựng mỗi đoạn có chuyển động thành một dải 4 khung liên tiếp
 * (bằng đúng bộ dựng của bản xuất), gửi AI nhìn ảnh theo lượt, gộp kết quả.
 */
import { createCanvas } from '@napi-rs/canvas';
import type { MovieProject, VisualReviewReport } from '../../shared/types.js';
import { renderMovieFrame } from '../../shared/engine/renderFrame.js';
import { mergeReviewReports } from '../../shared/review/visualReview.js';
import {
  buildMotionReviewPrompt,
  FRAMES_PER_STRIP,
  parseMotionReview,
  pickMotionStrips,
  type MotionStripPick,
} from '../../shared/review/motionReview.js';
import { ensureCanvasFonts, preloadProjectImages } from './exportService.js';
import { callLlmVision, type LlmImage } from './aiService.js';

const STRIPS_PER_CALL = 6;

/** Dải 4 khung: video dọc xếp 4 ô ngang, video ngang xếp lưới 2×2. Mỗi ô có số thứ tự. */
async function renderStrip(project: MovieProject, pick: MotionStripPick, imageCache: any, withRef: boolean): Promise<Buffer> {
  const vertical = project.aspectRatio === '9:16';
  const w = vertical ? 216 : 400;
  const h = vertical ? 384 : 225;
  const cols = vertical ? FRAMES_PER_STRIP : 2;
  const rows = Math.ceil(FRAMES_PER_STRIP / cols);
  const gap = 6;
  const top = withRef ? 30 : 0;
  const sheet = createCanvas(cols * w + (cols + 1) * gap, top + rows * (h + gap) + gap);
  const sctx = sheet.getContext('2d');
  sctx.fillStyle = '#0b0f17';
  sctx.fillRect(0, 0, sheet.width, sheet.height);
  if (withRef) {
    sctx.fillStyle = '#facc15';
    sctx.font = 'bold 22px sans-serif';
    sctx.fillText(`${pick.ref}  ${pick.label}`.slice(0, 70), gap + 4, 23);
  }
  pick.globalTimes.forEach((gt, k) => {
    const c = createCanvas(w, h);
    renderMovieFrame(c.getContext('2d') as any, project, gt, { width: w, height: h, interactive: false, imageCache });
    const x = gap + (k % cols) * (w + gap);
    const y = top + gap + Math.floor(k / cols) * (h + gap);
    sctx.drawImage(c, x, y);
    sctx.fillStyle = 'rgba(0,0,0,0.75)';
    sctx.fillRect(x, y, 30, 28);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 20px sans-serif';
    sctx.fillText(String(k + 1), x + 9, y + 21);
  });
  return sheet.toBuffer('image/jpeg', 84);
}

export async function renderMotionStrips(project: MovieProject, picks: MotionStripPick[], withRef = false): Promise<Buffer[]> {
  ensureCanvasFonts();
  const { imageCache } = await preloadProjectImages(project);
  const out: Buffer[] = [];
  for (const p of picks) out.push(await renderStrip(project, p, imageCache, withRef));
  return out;
}

/** Chế độ dán miễn phí: ảnh dải có nhãn M1… + prompt */
export async function renderMotionSheets(project: MovieProject): Promise<{ prompt: string; sheets: string[]; strips: MotionStripPick[] }> {
  const picks = pickMotionStrips(project);
  if (picks.length === 0) throw new Error('Phim chưa có đoạn chuyển động nào đáng soát.');
  const bufs = await renderMotionStrips(project, picks, true);
  return {
    prompt: buildMotionReviewPrompt(project, picks, 'sheet'),
    sheets: bufs.map((b) => `data:image/jpeg;base64,${b.toString('base64')}`),
    strips: picks,
  };
}

export async function reviewProjectMotionWithAi(project: MovieProject): Promise<VisualReviewReport> {
  const picks = pickMotionStrips(project);
  if (picks.length === 0) throw new Error('Phim chưa có đoạn chuyển động nào đáng soát.');
  const reports: VisualReviewReport[] = [];
  const errors: string[] = [];
  for (let i = 0; i < picks.length; i += STRIPS_PER_CALL) {
    const batch = picks.slice(i, i + STRIPS_PER_CALL);
    try {
      const bufs = await renderMotionStrips(project, batch);
      const images: LlmImage[] = bufs.map((b) => ({ mime: 'image/jpeg', base64: b.toString('base64') }));
      const text = await callLlmVision(buildMotionReviewPrompt(project, batch, 'separate'), images);
      reports.push(parseMotionReview(text, project, batch));
    } catch (err) {
      errors.push((err as Error).message);
      if (/API Key|không nhìn được ảnh/.test((err as Error).message)) break;
    }
  }
  if (reports.length === 0) throw new Error(errors[0] || 'AI soát chuyển động thất bại.');
  const merged = mergeReviewReports(reports);
  merged.frames.forEach((f) => (f.kind = 'motion'));
  if (errors.length) merged.summary = `${merged.summary} (Có ${errors.length} lượt soát lỗi: ${errors[0]})`.trim();
  return merged;
}
