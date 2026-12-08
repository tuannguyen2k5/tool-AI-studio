/**
 * AI soát chuyển động (GĐ5): ảnh tĩnh không thấy được lỗi khi phim chạy, nên với các góc máy
 * "có chuyển động" (nhân vật đi vào, máy zoom/lia, chữ/đạo cụ bật ra) ta chụp 4 khung liên tiếp
 * thành một dải, mô tả điều LẼ RA phải xảy ra, rồi để AI nhìn ảnh bắt lỗi liền mạch.
 * Kết quả lưu ở project.motionReview (cùng dạng VisualReviewReport, frame.kind = 'motion').
 */
import type { MovieProject, Scene, VisualReviewFrame, VisualReviewIssue, VisualReviewReport } from '../types.js';
import { getCharacterPreset } from '../engine/characters.js';
import { getSceneBounds } from '../engine/renderFrame.js';
import { extractJsonBlock } from '../utils/promptBuilder.js';
import { findMotionIssues, sceneMotionSignature } from './motionCheck.js';
export { sceneMotionSignature };
import { sentenceAt } from './visualReview.js';

export const MAX_MOTION_STRIPS = 6;
export const FRAMES_PER_STRIP = 4;
const BRAND_OUTRO_ID = 'brand_outro';

export interface MotionStripPick {
  ref: string;
  sceneId: string;
  sceneIndex: number;
  /** Thời điểm (trong cảnh) của từng khung trong dải */
  times: number[];
  /** Thời điểm toàn phim tương ứng */
  globalTimes: number[];
  label: string;
}

interface Window {
  sc: Scene;
  idx: number;
  start: number;
  end: number;
  score: number;
}

/** Chọn các đoạn có nhiều chuyển động nhất (mỗi góc máy là một ứng viên), tối đa 2 đoạn/cảnh */
export function pickMotionStrips(project: MovieProject, max = MAX_MOTION_STRIPS): MotionStripPick[] {
  const bounds = getSceneBounds(project);
  const ruleHits = findMotionIssues(project);
  const cands: Window[] = [];
  project.scenes.forEach((sc, idx) => {
    if (sc.id === BRAND_OUTRO_ID || sc.duration < 1.2) return;
    const lead = Math.min(sc.duration * 0.3, (sc.transitionDuration ?? 0.6) * 0.5);
    const shots = sc.shots && sc.shots.length > 0 ? sc.shots : [{ startTime: 0, duration: sc.duration, zoomFrom: sc.camera.startZoom, zoomTo: sc.camera.endZoom, focusX: 0.5, focusY: 0.5 }];
    for (const s of shots as any[]) {
      const start = Math.max(lead, s.startTime);
      const end = Math.min(sc.duration - 0.05, s.startTime + s.duration, start + 2.4);
      if (end - start < 0.8) continue;
      const inWin = (t: number) => t >= start - 0.05 && t <= end;
      let score = 0;
      if (Math.abs((s.zoomTo ?? 1) - (s.zoomFrom ?? 1)) > 0.05) score += 2;
      if (s.focusFromX !== undefined && Math.hypot(s.focusX - s.focusFromX, s.focusY - (s.focusFromY ?? s.focusY)) > 0.05) score += 1.5;
      for (const a of sc.actions) {
        if (!inWin(a.startTime) && !(a.startTime < start && a.startTime + a.duration > start)) continue;
        if (a.fromX !== undefined || a.fromY !== undefined || a.targetX !== undefined) score += 3;
        else if (a.animation !== 'idle' && a.animation !== 'talk') score += 0.5;
      }
      score += sc.texts.filter((t) => inWin(t.startTime)).length * 1.2;
      score += sc.props.filter((p) => inWin(p.startTime)).length * 1;
      score += ruleHits.filter((h) => h.sceneId === sc.id && inWin(h.at)).length * 3;
      if (score >= 1) cands.push({ sc, idx, start, end, score });
    }
  });
  const chosen: Window[] = [];
  for (const c of [...cands].sort((a, b) => b.score - a.score)) {
    if (chosen.length >= max) break;
    if (chosen.filter((x) => x.idx === c.idx).length >= 2) continue;
    chosen.push(c);
  }
  chosen.sort((a, b) => a.idx - b.idx || a.start - b.start);
  return chosen.map((c, i) => {
    const times = Array.from({ length: FRAMES_PER_STRIP }, (_, k) =>
      Number((c.start + ((c.end - c.start) * (k + 0.15)) / (FRAMES_PER_STRIP - 0.7)).toFixed(2))
    ).map((t) => Math.min(t, c.end));
    return {
      ref: `M${i + 1}`,
      sceneId: c.sc.id,
      sceneIndex: c.idx,
      times,
      globalTimes: times.map((t) => Number((bounds[c.idx].startSec + t).toFixed(2))),
      label: `Cảnh ${c.idx + 1} · ${c.sc.title} · giây ${times[0].toFixed(1)}–${times[times.length - 1].toFixed(1)}`,
    };
  });
}

/** Mô tả điều LẼ RA phải thấy trong dải (để AI so với ảnh) */
export function describeStrip(project: MovieProject, pick: MotionStripPick): string {
  const sc = project.scenes[pick.sceneIndex];
  const t0 = pick.times[0];
  const t1 = pick.times[pick.times.length - 1];
  const within = (s: number, d: number) => s < t1 && s + d > t0;
  const lines: string[] = [];
  const shot = (sc.shots ?? []).find((s) => t0 >= s.startTime - 0.01 && t0 < s.startTime + s.duration);
  if (shot) {
    const pan = shot.focusFromX !== undefined ? `, lia từ (${shot.focusFromX.toFixed(2)},${(shot.focusFromY ?? shot.focusY).toFixed(2)}) tới (${shot.focusX.toFixed(2)},${shot.focusY.toFixed(2)})` : '';
    lines.push(`Máy quay: zoom ${shot.zoomFrom.toFixed(2)}→${shot.zoomTo.toFixed(2)} (${shot.ease ?? 'linear'})${pan}${shot.shake ? ', có rung' : ''}`);
  }
  for (const a of sc.actions.filter((x) => within(x.startTime, x.duration))) {
    const actor = sc.actors.find((x) => x.id === a.actorId || x.characterId === a.actorId);
    const name = actor ? (project.characters.find((c) => c.id === actor.characterId) ?? getCharacterPreset(actor.characterId))?.name : a.actorId;
    const move =
      a.fromX !== undefined
        ? `đi vào từ x=${a.fromX.toFixed(2)} tới x=${actor?.x.toFixed(2)}`
        : a.targetX !== undefined
          ? `di chuyển tới x=${a.targetX.toFixed(2)}`
          : '';
    lines.push(`Nhân vật ${name}: ${a.animation}${move ? `, ${move}` : ''} (giây ${a.startTime.toFixed(1)}–${(a.startTime + a.duration).toFixed(1)})`);
  }
  for (const t of sc.texts.filter((x) => within(x.startTime, x.duration))) {
    lines.push(`Chữ "${t.text.slice(0, 40)}" hiện giây ${t.startTime.toFixed(1)}–${(t.startTime + t.duration).toFixed(1)} (${t.effect})`);
  }
  for (const p of sc.props.filter((x) => within(x.startTime, x.duration))) {
    lines.push(`Đạo cụ ${p.label || p.propId} hiện giây ${p.startTime.toFixed(1)}–${(p.startTime + p.duration).toFixed(1)} (${p.entrance})`);
  }
  return [
    `${pick.ref} — ${pick.label} — 4 khung tại giây ${pick.times.map((x) => x.toFixed(2)).join(', ')} (đánh số 1→4)`,
    `  Câu đang đọc: "${sentenceAt(sc, (t0 + t1) / 2)}"`,
    ...lines.map((l) => `  ${l}`),
  ].join('\n');
}

export function buildMotionReviewPrompt(project: MovieProject, picks: MotionStripPick[], mode: 'separate' | 'sheet' = 'separate'): string {
  return `Bạn là Giám sát Chuyển động của phim hoạt hình 2D "${project.title}" (khổ ${project.aspectRatio}). Hình cố ý đơn giản, phẳng — KHÔNG chê phong cách. Chỉ bắt lỗi CHUYỂN ĐỘNG làm người xem khó chịu.
${mode === 'separate' ? `Bạn nhận ${picks.length} ảnh, mỗi ảnh là một DẢI 4 khung liên tiếp (đánh số 1→4 theo thời gian), theo thứ tự ${picks.map((p) => p.ref).join(', ')}.` : 'Mỗi ảnh là một dải 4 khung liên tiếp, có nhãn M1, M2… ở góc.'}
Dưới mỗi dải là mô tả điều LẼ RA phải xảy ra:

${picks.map((p) => describeStrip(project, p)).join('\n\n')}

SO SÁNH các khung 1→4 và bắt lỗi:
- Nhân vật "dịch chuyển tức thời" (nhảy chỗ giữa 2 khung), trượt ngang mà chân không bước, đi quá nhanh.
- Chữ/đạo cụ hiện rồi biến mất quá nhanh, bật ra giật cục, đè lên nhau hoặc lên mặt nhân vật trong lúc chuyển động.
- Máy quay zoom/lia quá gắt (khung đổi cỡ đột ngột), cắt mất đầu/chữ khi zoom.
- Khung nào đó trống/đen/vỡ bất thường.

CÁCH SỬA (chọn 1 cho mỗi lỗi):
- {"action":"smooth_motion"} — làm mượt đoạn này: chậm zoom/lia, kéo dài bước đi, giữ chữ/đạo cụ lâu hơn.
- {"action":"widen_shot"} — góc máy quá sát làm mất người/chữ khi chuyển động.
- Không sửa được bằng máy thì bỏ trống "fix".

TRẢ VỀ DUY NHẤT 1 OBJECT JSON, tiếng Việt ngắn gọn:
{"summary":"1–2 câu","frames":[{"ref":"M1","score":8,"comment":"…","issues":[{"type":"motion_glitch|text_overlap|cropped|other","severity":"high|medium|low","detail":"lỗi cụ thể, ở khung số mấy","fix":{"action":"smooth_motion"}}]}]}
- score 1–10 (10 = chuyển động liền mạch, dễ chịu). Dải không lỗi thì "issues": [].
- Chỉ báo lỗi THẤY ĐƯỢC khi so các khung, không đoán.`;
}

const clamp = (v: unknown, lo: number, hi: number, fb: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
};

const MOTION_ISSUE_TYPES = ['motion_glitch', 'text_overlap', 'cropped', 'other'] as const;

export function parseMotionReview(raw: string, project: MovieProject, picks: MotionStripPick[]): VisualReviewReport {
  const parsed = JSON.parse(
    extractJsonBlock(raw)
      .replace(/,\s*([}\]])/g, '$1')
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ')
  );
  const list: any[] = Array.isArray(parsed?.frames) ? parsed.frames : [];
  const frames: VisualReviewFrame[] = [];
  for (const pick of picks) {
    const f = list.find((x) => String(x?.ref ?? '').toUpperCase() === pick.ref);
    if (!f) continue;
    const sc = project.scenes[pick.sceneIndex];
    const issues: VisualReviewIssue[] = (Array.isArray(f.issues) ? f.issues : []).slice(0, 5).map((it: any, i: number) => {
      const act = it?.fix?.action;
      return {
        id: `${pick.ref}-${i + 1}`,
        type: (MOTION_ISSUE_TYPES as readonly string[]).includes(it?.type) ? it.type : 'motion_glitch',
        severity: ['high', 'medium', 'low'].includes(it?.severity) ? it.severity : 'medium',
        detail: String(it?.detail ?? '').slice(0, 240) || 'Lỗi chuyển động',
        fix: act === 'smooth_motion' || act === 'widen_shot' ? { action: act } : undefined,
      } as VisualReviewIssue;
    });
    frames.push({
      ref: pick.ref,
      kind: 'motion',
      sceneId: pick.sceneId,
      localT: pick.times[0],
      times: pick.times,
      label: pick.label,
      signature: sceneMotionSignature(sc),
      score: Math.round(clamp(f.score, 1, 10, 7)),
      comment: String(f.comment ?? '').slice(0, 240),
      issues,
    });
  }
  if (frames.length === 0) throw new Error('AI không trả về nhận xét cho dải chuyển động nào — hãy thử lại.');
  return {
    reviewedAt: new Date().toISOString(),
    overall: Number((frames.reduce((a, f) => a + f.score, 0) / frames.length).toFixed(1)),
    summary: String(parsed?.summary ?? '').slice(0, 400),
    frames,
  };
}
