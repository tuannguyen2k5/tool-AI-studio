import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import { generateSrt } from '../shared/utils/srt.js';

describe('SRT Subtitle Generator', () => {
  it('generates valid SRT timestamps and Vietnamese subtitles for 16:9 demo', () => {
    const srt = generateSrt(DEMO_PROJECTS[0]);
    expect(srt).toContain('00:00:00,200 -->');
    expect(srt).toContain('Bác nông dân: Bán tôi mớ rau');
  });

  it('wraps lines tighter for 9:16 TikTok aspect ratio', () => {
    const srt = generateSrt(DEMO_PROJECTS[1]);
    const lines = srt
      .split('\n')
      .filter((l) => l && !l.includes('-->') && !/^\d+$/.test(l));
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(28);
    }
  });
});
