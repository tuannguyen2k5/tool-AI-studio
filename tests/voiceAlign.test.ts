import { describe, expect, it } from 'vitest';
import { alignWordsToSegments, parseSilenceLog } from '../server/services/voiceAlign';
import { buildAzureSsml } from '../server/services/ttsService';

describe('căn nhịp chữ cho giọng tự thu', () => {
  it('đọc log silencedetect thành các đoạn có tiếng', () => {
    const log = `[silencedetect] silence_start: 1.2\n[silencedetect] silence_end: 1.8 | silence_duration: 0.6\n[silencedetect] silence_start: 3.5`;
    expect(parseSilenceLog(log, 4)).toEqual([
      { start: 0, end: 1.2 },
      { start: 1.8, end: 3.5 },
    ]);
  });

  it('rải chữ vào đoạn nói, không vắt qua khoảng lặng', () => {
    const t = alignWordsToSegments('Xin chào các bạn, hôm nay ta học sử.', [
      { start: 0, end: 1.2 },
      { start: 1.8, end: 3.5 },
    ]);
    expect(t).toHaveLength(9);
    expect(t[0].startSec).toBe(0);
    expect(t.at(-1)!.endSec).toBeLessThanOrEqual(3.5);
    for (const w of t) {
      expect(w.endSec).toBeGreaterThan(w.startSec);
      // không chữ nào nằm trọn trong khoảng lặng 1.2–1.8
      expect(w.startSec >= 1.2 - 1e-6 && w.startSec < 1.8 - 1e-6).toBe(false);
    }
    // tăng dần
    for (let i = 1; i < t.length; i++) expect(t[i].startSec).toBeGreaterThanOrEqual(t[i - 1].startSec);
  });
});

describe('Azure Speech', () => {
  it('SSML đúng giọng, nhịp và thoát ký tự', () => {
    const x = buildAzureSsml('A & <B>', 'vi-VN-HoaiMyNeural', 1.1, -2);
    expect(x).toContain('xml:lang="vi-VN"');
    expect(x).toContain('name="vi-VN-HoaiMyNeural"');
    expect(x).toContain('rate="+10%"');
    expect(x).toContain('pitch="-2Hz"');
    expect(x).toContain('A &amp; &lt;B&gt;');
  });
});
