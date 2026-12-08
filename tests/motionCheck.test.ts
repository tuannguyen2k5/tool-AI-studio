import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { directProject } from '../shared/director/autoDirector';
import { applyMotionFixes, findMotionIssues, motionQaIssues } from '../shared/review/motionCheck';
import {
  buildMotionReviewPrompt,
  FRAMES_PER_STRIP,
  MAX_MOTION_STRIPS,
  parseMotionReview,
  pickMotionStrips,
} from '../shared/review/motionReview';
import { applyVisualFixes, isFrameCurrent, visualReviewQaIssues } from '../shared/review/visualReview';
import { autoFixProjectQa, runProjectQa } from '../shared/utils/qaChecker';
import type { MovieProject } from '../shared/types';

function directed(niche = 'history'): MovieProject {
  const base: MovieProject = JSON.parse(JSON.stringify(DEMO_PROJECTS.find((p) => p.niche === niche) ?? DEMO_PROJECTS[0]));
  return directProject(base, { intensity: 'balanced' }).project;
}

describe('soát chuyển động bằng luật', () => {
  it('sửa hết lỗi trên mọi phim mẫu đã dựng, không đụng đầu vào', () => {
    for (const demo of DEMO_PROJECTS) {
      const p = directProject(JSON.parse(JSON.stringify(demo)), { intensity: 'balanced' }).project;
      const before = JSON.stringify(p);
      const { project } = applyMotionFixes(p);
      expect(JSON.stringify(p)).toBe(before);
      expect(findMotionIssues(project).filter((i) => i.severity === 'warning')).toEqual([]);
    }
  });

  it('bắt chữ chớp nhoáng, zoom gắt, lướt không bước', () => {
    const p = directed();
    const sc = p.scenes[0];
    sc.texts.push({ id: 't_fast', text: 'Một dòng chữ khá dài để đọc kịp', x: 0.5, y: 0.2, startTime: 1, duration: 0.4 } as any);
    sc.shots = [{ startTime: 0, duration: 1, zoomFrom: 1, zoomTo: 1.8, focusX: 0.5, focusY: 0.5, ease: 'inOut' } as any, ...(sc.shots ?? []).map((s) => ({ ...s, startTime: s.startTime + 1 }))];
    const actor = sc.actors[0];
    sc.actions.push({ id: 'a_slide', actorId: actor.id, animation: 'idle', startTime: 0.5, duration: 0.5, fromX: 0.05 } as any);
    const kinds = new Set(findMotionIssues(p).filter((i) => i.sceneId === sc.id).map((i) => i.kind));
    expect(kinds.has('text_flash')).toBe(true);
    expect(kinds.has('harsh_zoom')).toBe(true);
    expect(kinds.has('slide_walk')).toBe(true);
    const fixed = applyMotionFixes(p).project;
    const left = findMotionIssues(fixed).filter((i) => i.sceneId === sc.id && ['text_flash', 'harsh_zoom', 'slide_walk'].includes(i.kind));
    expect(left).toEqual([]);
  });

  it('đưa vào QA và “Sửa nhanh” xử lý được', () => {
    const p = directed();
    p.scenes[0].texts.push({ id: 't_qa', text: 'Chữ hiện quá nhanh trên màn hình', x: 0.5, y: 0.3, startTime: 1, duration: 0.3 } as any);
    const qa = motionQaIssues(p);
    expect(qa.some((q) => q.code === 'MOTION_ISSUE' && q.id.includes('t_qa'))).toBe(true);
    expect(runProjectQa(p).some((q) => q.code === 'MOTION_ISSUE')).toBe(true);
    const id = qa.find((q) => q.id.includes('t_qa'))!.id;
    const res = autoFixProjectQa(p, id);
    expect(findMotionIssues(res).some((i) => i.target === 't_qa')).toBe(false);
  });
});

describe('AI soát dải khung chuyển động', () => {
  it('chọn dải 4 khung, đánh số M1…, prompt có mô tả', () => {
    const p = directed();
    const picks = pickMotionStrips(p);
    expect(picks.length).toBeGreaterThan(0);
    expect(picks.length).toBeLessThanOrEqual(MAX_MOTION_STRIPS);
    expect(picks.map((x) => x.ref)).toEqual(picks.map((_, i) => `M${i + 1}`));
    for (const x of picks) {
      expect(x.times).toHaveLength(FRAMES_PER_STRIP);
      expect(x.globalTimes).toHaveLength(FRAMES_PER_STRIP);
    }
    const prompt = buildMotionReviewPrompt(p, picks);
    expect(prompt).toContain('M1');
    expect(prompt).toContain('smooth_motion');
  });

  it('đọc trả lời AI, áp “làm mượt”, khung thành cũ khi cảnh đổi', () => {
    const p = directed();
    const picks = pickMotionStrips(p);
    const raw = JSON.stringify({
      summary: 'ok',
      frames: [
        { ref: 'M1', score: 5, comment: 'giật', issues: [{ type: 'motion_glitch', severity: 'high', detail: 'zoom giật', fix: { action: 'smooth_motion' } }] },
        { ref: 'M99', score: 1, issues: [] },
      ],
    });
    const report = parseMotionReview(raw, p, picks);
    expect(report.frames).toHaveLength(1);
    expect(report.frames[0].kind).toBe('motion');
    p.motionReview = report;
    expect(isFrameCurrent(p, report.frames[0])).toBe(true);
    expect(visualReviewQaIssues(p).some((q) => q.message.includes('M1'))).toBe(true);

    const res = applyVisualFixes(p, undefined, 'motion');
    expect(res.applied).toBe(1);
    expect(res.project.motionReview!.frames[0].issues[0].applied).toBe(true);
    expect(p.motionReview!.frames[0].issues[0].applied).toBeFalsy();
    // Sửa xong vẫn còn hiệu lực
    expect(isFrameCurrent(res.project, res.project.motionReview!.frames[0])).toBe(true);
    // Đổi cảnh → khung cũ
    const sc = res.project.scenes.find((s) => s.id === report.frames[0].sceneId)!;
    sc.duration += 2;
    expect(isFrameCurrent(res.project, res.project.motionReview!.frames[0])).toBe(false);
  });
});
