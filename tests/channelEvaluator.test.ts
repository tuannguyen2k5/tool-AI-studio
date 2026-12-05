import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import {
  applyAllPlatformImprovements,
  applyChannelImprovement,
  autoReframeProjectForAspect,
  createShortCutFromProject,
  evaluateProjectForChannels,
} from '../shared/utils/channelEvaluator.js';

describe('Channel Evaluator & 9:16 Short Cut', () => {
  it('scores YouTube, YouTube Shorts, and TikTok across 5 dimensions and builds SEO packaging', () => {
    const ev = evaluateProjectForChannels(DEMO_PROJECTS[0]);
    expect(ev.youtube.overallScore).toBeGreaterThan(50);
    expect(ev.youtube.dimensions).toHaveLength(5);
    expect(ev.youtubeShorts.dimensions).toHaveLength(5);
    expect(ev.tiktok.dimensions).toHaveLength(5);
    expect(ev.packaging.titleIdeas.length).toBeGreaterThanOrEqual(3);
    expect(ev.packaging.shortsPackaging.title).toContain('#shorts');
    expect(ev.packaging.chaptersText).toContain('00:00');
  });

  it('penalizes weak greeting hooks compared to strong curiosity hooks', () => {
    const weak = JSON.parse(JSON.stringify(DEMO_PROJECTS[1]));
    weak.scenes[0].dialogues[0].text = 'Xin chào các bạn hôm nay mình sẽ nói về giá cả';
    weak.scenes[0].duration = 7;

    const strongEval = evaluateProjectForChannels(DEMO_PROJECTS[1]);
    const weakEval = evaluateProjectForChannels(weak);
    expect(strongEval.tiktok.overallScore).toBeGreaterThan(weakEval.tiktok.overallScore);
    expect(strongEval.youtubeShorts.overallScore).toBeGreaterThan(weakEval.youtubeShorts.overallScore);
  });

  it('auto-applies single and batch optimization improvements including YouTube Shorts', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[1]));
    proj.scenes[0].dialogues[0].text = 'Xin chào các bạn hôm nay mình sẽ nói về ly nước';
    proj.scenes[0].texts = [];
    proj.scenes[1].duration = 7.1; // triggers split
    proj.scenes[2].duration = 5.4; // triggers speedup

    const before = evaluateProjectForChannels(proj);
    const paceImp = before.tiktok.improvements.find(
      (i) => i.action === 'SPLIT_OR_SPEEDUP_TIKTOK' && i.sceneId === proj.scenes[1].id
    );
    expect(paceImp).toBeDefined();

    const afterSingle = applyChannelImprovement(proj, paceImp!);
    expect(afterSingle.project.scenes.length).toBe(proj.scenes.length + 1);

    const afterAll = applyAllPlatformImprovements(proj, 'youtube_shorts');
    const evalAfter = evaluateProjectForChannels(afterAll.project);
    expect(afterAll.appliedCount).toBeGreaterThan(0);
    expect(evalAfter.youtubeShorts.overallScore).toBeGreaterThan(before.youtubeShorts.overallScore);
  });

  it('scores Facebook Reels, rewards subtitles and share CTAs, and auto-fixes them', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[1]));
    proj.showSubtitles = false;
    const before = evaluateProjectForChannels(proj);
    expect(before.facebookReels.platform).toBe('facebook_reels');
    expect(before.facebookReels.dimensions).toHaveLength(5);
    expect(before.packaging.facebookPackaging.hashtags).toContain('#reels');
    const actions = before.facebookReels.improvements.map((i) => i.action);
    expect(actions).toContain('ENABLE_SUBTITLES');

    const after = applyAllPlatformImprovements(proj, 'facebook_reels');
    expect(after.project.showSubtitles).toBe(true);
    const evalAfter = evaluateProjectForChannels(after.project);
    expect(evalAfter.facebookReels.overallScore).toBeGreaterThan(before.facebookReels.overallScore);
    const lastScene = after.project.scenes[after.project.scenes.length - 1];
    expect(lastScene.dialogues.map((d: { text: string }) => d.text).join(' ')).toMatch(/chia sẻ/i);
  });

  it('reframes actors and text banners cleanly when switching 16:9 to 9:16', () => {
    const reframed = autoReframeProjectForAspect(DEMO_PROJECTS[0], '9:16');
    expect(reframed.aspectRatio).toBe('9:16');
    for (const sc of reframed.scenes) {
      for (const tc of sc.texts) {
        expect(tc.x).toBe(0.5);
      }
    }
  });

  it('creates a valid 9:16 short cut from a 16:9 project', () => {
    const shortProj = createShortCutFromProject(DEMO_PROJECTS[0]);
    expect(shortProj.aspectRatio).toBe('9:16');
    expect(shortProj.scenes.length).toBeGreaterThan(0);
    // Không cắt ngang giọng đọc: mỗi câu thoại nằm trọn trong cảnh
    for (const sc of shortProj.scenes) {
      for (const d of sc.dialogues) expect(d.startTime + d.duration).toBeLessThanOrEqual(sc.duration + 0.01);
    }
    expect(shortProj.scenes.at(-1)?.id).toBe('short_cta');
  });
});
