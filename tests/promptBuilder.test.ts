import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import {
  buildExpandScriptPrompt,
  buildSingleShotScriptPrompt,
  repairAndValidateProjectJson,
} from '../shared/utils/promptBuilder.js';

describe('AI Prompt Builder & JSON Repair/Validator', () => {
  it('includes target word density instructions for medium and deep scripts', () => {
    const medPrompt = buildSingleShotScriptPrompt({
      topic: 'Lịch sử tiền giấy',
      niche: 'history',
      aspectRatio: '16:9',
      artStyle: 'handdrawn',
      language: 'vi',
      targetMinutes: 4,
      dialogueDensity: 'medium',
    });
    expect(medPrompt).toContain('70–120 từ');
    expect(medPrompt).toContain('TRƯỜNG ĐOẠN');
    expect(medPrompt).toContain('"location"');

    const deepPrompt = buildSingleShotScriptPrompt({
      topic: 'Lịch sử tiền giấy',
      niche: 'history',
      aspectRatio: '16:9',
      artStyle: 'handdrawn',
      language: 'vi',
      targetMinutes: 10,
      dialogueDensity: 'deep',
    });
    expect(deepPrompt).toContain('120–170 từ');

    const expandPrompt = buildExpandScriptPrompt(DEMO_PROJECTS[0], 45);
    expect(expandPrompt).toContain('45 từ');
  });

  it('extracts JSON wrapped in markdown fences and repairs trailing commas', () => {
    const raw = `Đây là kịch bản của bạn:
\`\`\`json
{
  "title": "Bí mật Kim Tự Tháp",
  "niche": "history",
  "scenes": [
    {
      "title": "Mở đầu",
      "backgroundId": "unknown_bg_fallback",
      "dialogues": [
        { "text": "Ai đã thực sự xây dựng Kim Tự Tháp?" },
      ],
    },
  ],
}
\`\`\``;
    const res = repairAndValidateProjectJson(raw, { aspectRatio: '9:16' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.project.title).toBe('Bí mật Kim Tự Tháp');
      expect(res.project.aspectRatio).toBe('9:16');
      expect(res.project.scenes[0].backgroundId).toBe('cho_que');
      expect(res.project.scenes[0].dialogues[0].text).toContain('Kim Tự Tháp');
    }
  });
});
