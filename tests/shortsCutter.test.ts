import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { buildShortProject, makeClipFromScenes, makeHeadline, suggestShortClips, SHORT_CTA_ID, SHORT_HOOK_ID } from '../shared/shorts/shortsCutter';
import type { MovieProject } from '../shared/types';

// Phim dài giả: nhân bản cảnh demo cho đủ ~3 phút
const base = DEMO_PROJECTS[0];
const long: MovieProject = JSON.parse(JSON.stringify(base));
long.scenes = Array.from({ length: 5 }, (_, k) =>
  base.scenes.map((s) => ({ ...JSON.parse(JSON.stringify(s)), id: `${s.id}_${k}`, duration: 7 }))
).flat();

describe('cắt Shorts', () => {
  it('chọn đoạn không chồng lấn, đúng độ dài', () => {
    const clips = suggestShortClips(long, { maxClips: 3, minSec: 20, maxSec: 45 });
    expect(clips.length).toBeGreaterThan(0);
    expect(clips.length).toBeLessThanOrEqual(3);
    const ids = clips.flatMap((c) => c.sceneIds);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of clips) {
      expect(c.duration).toBeGreaterThanOrEqual(20);
      expect(c.duration).toBeLessThanOrEqual(45);
    }
  });

  it('dựng Shorts 9:16 có tiêu đề móc và màn kết', () => {
    const clip = suggestShortClips(long, { maxClips: 1 })[0];
    const s = buildShortProject(long, clip, 1, { ctaText: 'Xem tiếp nhé!' });
    expect(s.aspectRatio).toBe('9:16');
    expect(s.showSubtitles).toBe(true);
    expect(s.scenes[0].texts[0].id).toBe(SHORT_HOOK_ID);
    expect(s.scenes.at(-1)?.id).toBe(SHORT_CTA_ID);
    expect(s.scenes.at(-1)?.texts[0].text).toBe('Xem tiếp nhé!');
    expect(s.scenes.length).toBe(clip.sceneIds.length + 1);
  });

  it('đoạn tự chọn & tiêu đề', () => {
    const c = makeClipFromScenes(long, 3, 1)!;
    expect(c.sceneIds).toEqual(long.scenes.slice(1, 4).map((s) => s.id));
    expect(makeHeadline('Vì sao mèo luôn tiếp đất?', '')).toBe('VÌ SAO MÈO LUÔN TIẾP ĐẤT?');
    expect(makeHeadline('Vào cuối thế kỷ XVIII, nước Đại Việt chìm trong khói lửa', 'VÀO CUỐI…')).toBe('VÀO CUỐI THẾ KỶ XVIII');
  });
});
