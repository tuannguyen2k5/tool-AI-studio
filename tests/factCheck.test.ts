import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import {
  applyFactCorrection,
  buildFactCheckPrompt,
  factCheckQaIssues,
  isFactItemCurrent,
  listFactSentences,
  parseFactCheck,
} from '../shared/factcheck/factCheck';
import type { MovieProject } from '../shared/types';

const demo: MovieProject = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));

describe('kiểm chứng sự kiện', () => {
  const sentences = listFactSentences(demo).filter((s) => s.checkable);
  it('lấy câu có năm/tên/con số và đưa vào lệnh', () => {
    expect(sentences.length).toBeGreaterThan(0);
    expect(buildFactCheckPrompt(demo)).toContain(`[${sentences[0].ref}]`);
  });

  it('đọc JSON, bỏ ref lạ, áp câu sửa và cảnh báo QA', () => {
    const p: MovieProject = JSON.parse(JSON.stringify(demo));
    const s = sentences[0];
    const raw = `\`\`\`json\n{"claims":[{"ref":"${s.ref}","verdict":"wrong","note":"Sai năm","correction":"Câu đã sửa đúng.","source":"Toàn thư"},{"ref":"xx#9","verdict":"ok"},{"ref":"${sentences[1]?.ref ?? s.ref}","verdict":"lạ"}],}\n\`\`\``;
    p.factCheck = parseFactCheck(raw, p);
    expect(p.factCheck.items[0]).toMatchObject({ verdict: 'wrong', correction: 'Câu đã sửa đúng.' });
    expect(p.factCheck.items.some((i) => i.ref === 'xx#9')).toBe(false);
    expect(p.factCheck.items.at(-1)?.verdict).toBe('unverifiable');

    const qa = factCheckQaIssues(p);
    expect(qa.some((q) => q.code === 'FACT_DISPUTED' && q.severity === 'error')).toBe(true);

    expect(applyFactCorrection(p, p.factCheck.items[0])).toBe(true);
    const dlg = p.scenes.find((x) => x.id === s.sceneId)!.dialogues.find((d) => d.id === s.dialogueId)!;
    expect(dlg.text).toContain('Câu đã sửa đúng.');
    expect(dlg.audioUrl).toBeUndefined();
    expect(isFactItemCurrent(p, p.factCheck.items[0])).toBe(false);
    expect(factCheckQaIssues(p).some((q) => q.code === 'FACT_DISPUTED')).toBe(false);
    // câu mới sau lần kiểm → nhắc kiểm lại
    expect(factCheckQaIssues(p).some((q) => q.id === 'qa-factcheck-stale')).toBe(true);
  });

  it('chưa kiểm thì nhắc (kênh lịch sử là cảnh báo)', () => {
    const qa = factCheckQaIssues({ ...demo, niche: 'history' });
    expect(qa[0]).toMatchObject({ code: 'FACT_UNCHECKED', severity: 'warning' });
  });
});
