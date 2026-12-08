import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { directProject } from '../shared/director/autoDirector';
import { eraSafeProp } from '../shared/director/scriptAnalyzer';
import {
  applyVisualFixes,
  buildVisualReviewPrompt,
  isFrameCurrent,
  MAX_REVIEW_FRAMES,
  parseVisualReview,
  pickReviewFrames,
  visualReviewQaIssues,
} from '../shared/review/visualReview';
import { runProjectQa } from '../shared/utils/qaChecker';
import type { MovieProject } from '../shared/types';

function directed(): MovieProject {
  const base: MovieProject = JSON.parse(JSON.stringify(DEMO_PROJECTS.find((p) => p.niche === 'history')!));
  return directProject(base, { intensity: 'balanced' }).project;
}

describe('chọn khung soát', () => {
  it('mỗi góc máy một khung, không quá giới hạn, bỏ đoạn chuyển cảnh', () => {
    const p = directed();
    const picks = pickReviewFrames(p);
    expect(picks.length).toBeGreaterThan(p.scenes.length - 1);
    expect(picks.length).toBeLessThanOrEqual(MAX_REVIEW_FRAMES);
    expect(picks.map((x) => x.ref)).toEqual(picks.map((_, i) => `F${i + 1}`));
    for (const x of picks) {
      const sc = p.scenes[x.sceneIndex];
      expect(x.localT).toBeGreaterThan(0);
      expect(x.localT).toBeLessThanOrEqual(sc.duration);
    }
    expect(pickReviewFrames(p, 4)).toHaveLength(4);
    const prompt = buildVisualReviewPrompt(p, picks);
    expect(prompt).toContain('Câu đang đọc');
    expect(prompt).toContain(picks[0].ref);
  });
});

describe('đọc nhận xét & tự sửa', () => {
  function withReport() {
    const p = directed();
    const picks = pickReviewFrames(p);
    const f1 = picks[0];
    const sc = p.scenes[f1.sceneIndex];
    sc.texts.push({ id: 'tx1', text: 'Bất滅', startTime: 0, duration: sc.duration, x: 0.5, y: 0.5, fontSize: 60, color: '#fff', bgColor: 'transparent', style: 'banner', effect: 'pop' });
    sc.props.push({ id: 'pr1', propId: 'ten_lua', x: 0.5, y: 0.5, scale: 1, startTime: 0, duration: sc.duration, sfx: 'none' as any, entrance: 'pop' });
    sc.location = 'Gò Đống Đa';
    const raw = JSON.stringify({
      summary: 'Ổn',
      frames: [
        {
          ref: 'F1',
          score: 5,
          comment: 'Có lỗi',
          issues: [
            { type: 'text_overlap', severity: 'high', detail: 'Chữ che mặt', fix: { action: 'move_text', textId: 'tx1', y: 0.12 } },
            { type: 'prop_mismatch', severity: 'high', detail: 'Tên lửa sai thời đại', fix: { action: 'remove_prop', propId: 'pr1' } },
            { type: 'other', severity: 'medium', detail: 'Lỗi ký tự', fix: { action: 'edit_text', textId: 'tx1', text: 'Bất diệt' } },
            { type: 'cropped', severity: 'medium', detail: 'Quá sát', fix: { action: 'widen_shot' } },
            { type: 'background_mismatch', severity: 'high', detail: 'Sai nơi', fix: { action: 'change_background', backgroundId: 'chien_truong' } },
            { type: 'other', severity: 'low', detail: 'id không có', fix: { action: 'remove_prop', propId: 'khong_co' } },
          ],
        },
        { ref: 'F2', score: 9, comment: 'Tốt', issues: [] },
        { ref: 'F99', score: 1, issues: [] },
      ],
    });
    p.visualReview = parseVisualReview(raw, p, picks);
    return { p, sc: p.scenes[f1.sceneIndex] };
  }

  it('chỉ nhận khung có thật, bỏ bản sửa trỏ tới id không tồn tại', () => {
    const { p } = withReport();
    const r = p.visualReview!;
    expect(r.frames.map((f) => f.ref)).toEqual(['F1', 'F2']);
    expect(r.overall).toBe(7);
    expect(r.frames[0].issues[5].fix).toBeUndefined();
    expect(visualReviewQaIssues(p).length).toBe(5);
  });

  it('áp bản sửa: dời/sửa chữ, bỏ đạo cụ, nới góc máy, đổi bối cảnh cả địa điểm; không sửa đầu vào', () => {
    const { p, sc } = withReport();
    const res = applyVisualFixes(p);
    const nsc = res.project.scenes.find((s) => s.id === sc.id)!;
    expect(res.applied).toBe(5);
    expect(nsc.texts.find((t) => t.id === 'tx1')).toMatchObject({ y: 0.12, text: 'Bất diệt' });
    expect(nsc.props.some((x) => x.id === 'pr1')).toBe(false);
    expect(nsc.backgroundId).toBe('chien_truong');
    expect(res.project.locations?.some((l) => l.source === 'user' && l.backgroundId === 'chien_truong')).toBe(true);
    if (nsc.shots?.length) expect(Math.max(...nsc.shots.map((s) => s.zoomTo))).toBeLessThanOrEqual(Math.max(1.1, ...sc.shots!.map((s) => s.zoomTo)));
    // Lỗi đã sửa không còn trong QA, khung vẫn "còn hiệu lực"
    expect(visualReviewQaIssues(res.project)).toHaveLength(0);
    expect(isFrameCurrent(res.project, res.project.visualReview!.frames[0])).toBe(true);
    expect(sc.texts.find((t) => t.id === 'tx1')!.y).toBe(0.5);
  });

  it('cảnh bị sửa tay sau lần soát → kết quả cũ, không áp, không báo QA', () => {
    const { p, sc } = withReport();
    sc.actors[0].x = 0.123;
    expect(isFrameCurrent(p, p.visualReview!.frames[0])).toBe(false);
    expect(applyVisualFixes(p).applied).toBe(0);
    expect(visualReviewQaIssues(p)).toHaveLength(0);
  });
});

describe('sửa tận gốc', () => {
  it('phim lịch sử không dùng đạo cụ hiện đại theo nghĩa ẩn dụ', () => {
    expect(eraSafeProp('cup_vo_dich', 'history', 'Quân ta chiến thắng vang dội.')).toBe('ngoi_sao');
    expect(eraSafeProp('ten_lua', 'history', 'Đại quân tăng tốc tiến ra Bắc.')).toBe('mui_ten');
    expect(eraSafeProp('dien_thoai', 'history', 'Ứng dụng phép dùng binh mới.')).toBeUndefined();
    expect(eraSafeProp('cup_vo_dich', 'finance', 'Chiến thắng thị trường.')).toBe('cup_vo_dich');
    expect(eraSafeProp('chia_khoa', 'history', 'Chiếc chìa khóa thành được dâng lên.')).toBe('chia_khoa');
  });

  it('QA bắt ký tự Hán lẫn trong lời Việt', () => {
    const p: MovieProject = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    p.scenes[0].dialogues[0].text = 'Hào khí muôn đời bất滅!';
    expect(runProjectQa(p).some((i) => i.code === 'FOREIGN_CHARS')).toBe(true);
  });
});
