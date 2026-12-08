/**
 * AI soát hình: chụp các khung hình chính bằng đúng bộ dựng của bản xuất (@napi-rs/canvas),
 * gửi cho AI nhìn ảnh theo từng lượt FRAMES_PER_CALL khung, gộp kết quả.
 */
import { createCanvas } from '@napi-rs/canvas';
import type { MovieProject, VisualReviewReport } from '../../shared/types.js';
import { renderMovieFrame } from '../../shared/engine/renderFrame.js';
import {
  buildVisualReviewPrompt,
  FRAMES_PER_CALL,
  mergeReviewReports,
  parseVisualReview,
  pickReviewFrames,
  type ReviewFramePick,
} from '../../shared/review/visualReview.js';
import { ensureCanvasFonts, preloadProjectImages } from './exportService.js';
import { callLlmVision, type LlmImage } from './aiService.js';

function frameSize(project: MovieProject, long = 768): { w: number; h: number } {
  return project.aspectRatio === '9:16' ? { w: Math.round((long * 9) / 16), h: long } : { w: long, h: Math.round((long * 9) / 16) };
}

/** Chụp các khung (JPEG). Giữ phụ đề & chữ vì đó cũng là thứ cần soát. */
export async function renderReviewFrames(project: MovieProject, picks: ReviewFramePick[]): Promise<LlmImage[]> {
  ensureCanvasFonts();
  const { imageCache } = await preloadProjectImages(project);
  const { w, h } = frameSize(project);
  const out: LlmImage[] = [];
  for (const p of picks) {
    const c = createCanvas(w, h);
    renderMovieFrame(c.getContext('2d') as any, project, p.globalT, { width: w, height: h, interactive: false, imageCache });
    out.push({ mime: 'image/jpeg', base64: c.toBuffer('image/jpeg', 82).toString('base64') });
  }
  return out;
}

/**
 * Ảnh ghép (chế độ dán miễn phí): mỗi ảnh tối đa 6 khung (3×2), có nhãn F1, F2… ở góc.
 * Trả về data URL PNG để người dùng tải về và dán vào ChatGPT/Gemini/Claude cùng prompt.
 */
export async function renderContactSheets(project: MovieProject, picks: ReviewFramePick[]): Promise<string[]> {
  ensureCanvasFonts();
  const { imageCache } = await preloadProjectImages(project);
  const vertical = project.aspectRatio === '9:16';
  const { w, h } = frameSize(project, vertical ? 560 : 520);
  const cols = vertical ? 3 : 2;
  const rows = vertical ? 2 : 3;
  const per = cols * rows;
  const sheets: string[] = [];
  for (let i = 0; i < picks.length; i += per) {
    const group = picks.slice(i, i + per);
    const gap = 8;
    const sheet = createCanvas(cols * w + (cols + 1) * gap, Math.ceil(group.length / cols) * (h + gap) + gap);
    const sctx = sheet.getContext('2d');
    sctx.fillStyle = '#0b0f17';
    sctx.fillRect(0, 0, sheet.width, sheet.height);
    group.forEach((p, k) => {
      const c = createCanvas(w, h);
      renderMovieFrame(c.getContext('2d') as any, project, p.globalT, { width: w, height: h, interactive: false, imageCache });
      const x = gap + (k % cols) * (w + gap);
      const y = gap + Math.floor(k / cols) * (h + gap);
      sctx.drawImage(c, x, y);
      sctx.fillStyle = 'rgba(0,0,0,0.75)';
      sctx.fillRect(x, y, 64, 34);
      sctx.fillStyle = '#facc15';
      sctx.font = 'bold 24px sans-serif';
      sctx.fillText(p.ref, x + 10, y + 26);
    });
    sheets.push(`data:image/png;base64,${sheet.toBuffer('image/png').toString('base64')}`);
  }
  return sheets;
}

export async function reviewProjectVisualsWithAi(
  project: MovieProject,
  onProgress?: (done: number, total: number) => void
): Promise<VisualReviewReport> {
  const picks = pickReviewFrames(project);
  if (picks.length === 0) throw new Error('Phim chưa có cảnh nào để soát hình.');
  const reports: VisualReviewReport[] = [];
  const errors: string[] = [];
  for (let i = 0; i < picks.length; i += FRAMES_PER_CALL) {
    const batch = picks.slice(i, i + FRAMES_PER_CALL);
    onProgress?.(i, picks.length);
    try {
      const images = await renderReviewFrames(project, batch);
      const text = await callLlmVision(buildVisualReviewPrompt(project, batch, 'separate'), images);
      reports.push(parseVisualReview(text, project, batch));
    } catch (err) {
      errors.push((err as Error).message);
      // Lỗi cấu hình/không nhìn được ảnh: dừng luôn, khỏi tốn thêm lượt
      if (/API Key|không nhìn được ảnh/.test((err as Error).message)) break;
    }
  }
  onProgress?.(picks.length, picks.length);
  if (reports.length === 0) throw new Error(errors[0] || 'AI soát hình thất bại.');
  const merged = mergeReviewReports(reports);
  if (errors.length) merged.summary = `${merged.summary} (Có ${errors.length} lượt soát lỗi: ${errors[0]})`.trim();
  return merged;
}
