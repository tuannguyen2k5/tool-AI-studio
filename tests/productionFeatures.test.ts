import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { applyBrandKit, BRAND_OUTRO_ID, defaultBrandKit, makeHandle, removeBrandKit } from '../shared/brand/brandKit';
import { buildAspectVariant } from '../shared/utils/formatVariants';
import { directProject } from '../shared/director/autoDirector';
import { autoSchedule, buildMonthGrid } from '../shared/playbook/calendar';
import { analyzeAnalytics } from '../shared/playbook/analyticsInsights';
import { parsePlatformCaptions } from '../shared/utils/platformCaptions';
import { normalizeBgmPreset, synthesizeBgmSamples } from '../shared/audio/proceduralAudio';
import type { AnalyticsEntry, ContentPlanItem } from '../shared/types';

const demo = DEMO_PROJECTS[0];

describe('brand kit', () => {
  it('tạo handle không dấu và gắn/gỡ màn kết', () => {
    expect(makeHandle('Sử Việt Kể Chuyện')).toBe('@suvietkechuyen');
    const kit = defaultBrandKit({ channelName: 'Sử Việt' });
    const branded = applyBrandKit(demo, kit);
    expect(branded.scenes.at(-1)?.id).toBe(BRAND_OUTRO_ID);
    // gắn lại không nhân đôi màn kết
    expect(applyBrandKit(branded, kit).scenes.filter((s) => s.id === BRAND_OUTRO_ID)).toHaveLength(1);
    const removed = removeBrandKit(branded);
    expect(removed.brand).toBeUndefined();
    expect(removed.scenes).toHaveLength(demo.scenes.length);
  });

  it('Đạo diễn không dàn dựng màn kết thương hiệu', () => {
    const branded = applyBrandKit(demo, defaultBrandKit());
    const { project } = directProject(branded);
    expect(project.scenes.at(-1)?.shots).toBeUndefined();
  });
});

describe('xuất 2 khổ', () => {
  it('tạo bản 9:16 có phụ đề và dựng lại góc máy', () => {
    const directed = directProject({ ...demo, aspectRatio: '16:9' }).project;
    const vertical = buildAspectVariant(directed, '9:16');
    expect(vertical.aspectRatio).toBe('9:16');
    expect(vertical.showSubtitles).toBe(true);
    expect(vertical.captionStyle).not.toBe('classic');
    expect(vertical.scenes[0].shots?.length).toBeGreaterThan(0);
  });
});

describe('lịch tháng', () => {
  it('lưới 42 ô bắt đầu từ Thứ Hai', () => {
    const grid = buildMonthGrid(2026, 11); // tháng 12/2026, ngày 1 là Thứ Ba
    expect(grid).toHaveLength(42);
    expect(grid[0].date).toBe('2026-11-30');
    expect(grid[1]).toEqual({ date: '2026-12-01', inMonth: true });
  });

  it('tự xếp lịch không trùng ngày đã có', () => {
    const q: ContentPlanItem[] = [
      { id: 'a', title: 'A', niche: 'history', format: 'tiktok', status: 'idea', scheduledDate: '2026-12-06' },
      { id: 'b', title: 'B', niche: 'history', format: 'tiktok', status: 'idea' },
      { id: 'c', title: 'C', niche: 'history', format: 'tiktok', status: 'idea' },
      { id: 'd', title: 'D', niche: 'history', format: 'tiktok', status: 'published' },
    ];
    const out = autoSchedule(q, '2026-12-06', 3);
    const dates = out.map((x) => x.scheduledDate);
    expect(dates[0]).toBe('2026-12-06');
    expect(dates[1]).toBeDefined();
    expect(dates[1]).not.toBe('2026-12-06');
    expect(dates[2]).not.toBe(dates[1]);
    expect(dates[3]).toBeUndefined();
  });
});

describe('số liệu sau đăng', () => {
  const base = { likes: 10, comments: 2, shares: 0, publishedAt: '2026-12-01', updatedAt: '' };
  it('cảnh báo tỷ lệ xem hết thấp ở video ngắn', () => {
    const entries: AnalyticsEntry[] = [
      { ...base, id: '1', title: 'X', platform: 'tiktok', views: 1000, retentionPct: 30 },
      { ...base, id: '2', title: 'Y', platform: 'youtube', views: 400, retentionPct: 50, ctrPct: 2.5 },
    ];
    const r = analyzeAnalytics(entries);
    expect(r.totals.views).toBe(1400);
    expect(r.platforms).toHaveLength(2);
    expect(r.insights.some((i) => i.level === 'warn' && i.text.includes('TikTok'))).toBe(true);
    expect(r.insights.some((i) => i.text.includes('CTR'))).toBe(true);
  });
});

describe('caption từng nền tảng', () => {
  it('đọc JSON lỏng và chuẩn hoá hashtag', () => {
    const c = parsePlatformCaptions(
      '```json\n{"youtube":{"title":"T","description":"D","tags":["#lich su","a"]},"tiktok":{"caption":"C","hashtags":"fyp lichsu"},"facebook_reels":{"caption":"F","hashtags":["#x"],"shareHook":"S"},}\n```'
    );
    expect(c.youtube.tags).toEqual(['lich su', 'a']);
    expect(c.tiktok.hashtags).toEqual(['#fyp', '#lichsu']);
    expect(c.facebook_reels.shareHook).toBe('S');
  });
});

describe('nhạc nền mới', () => {
  it('nhận diện & tổng hợp được', () => {
    expect(normalizeBgmPreset('sad piano')).toBe('emotional_piano');
    expect(normalizeBgmPreset('tech_pulse')).toBe('tech_pulse');
    for (const id of ['upbeat_pop', 'emotional_piano', 'tech_pulse'] as const) {
      const s = synthesizeBgmSamples(id, 1, 8000);
      expect(s.some((v) => Math.abs(v) > 0.01)).toBe(true);
    }
  });
});

describe('phân cảnh AI', () => {
  it('đọc JSON AI, bỏ id sai và áp vào Đạo diễn', async () => {
    const { parseShotPlan, applyShotPlanToAnalysis, buildShotPlanPrompt } = await import('../shared/director/aiShotPlan');
    const { analyzeScene } = await import('../shared/director/scriptAnalyzer');
    const scene = demo.scenes.find((s) => analyzeScene(s, 0).beats.length >= 2)!;
    const idx = demo.scenes.indexOf(scene);
    expect(buildShotPlanPrompt(demo)).toContain(scene.id);
    const raw = `\`\`\`json
{"scenes":[{"sceneId":"${scene.id}","beats":[
 {"i":0,"type":"reveal","camera":"push","propId":"khong_co_that","text":"Bí mật lộ diện","emotion":"surprised","animation":"jump","visual":"máy đẩy vào mặt"},
 {"i":1,"type":"xyz","camera":"wide","propId":null,"text":"","emotion":"happy","animation":"clap"},
 {"i":99,"type":"hook"}
]},{"sceneId":"khong_ton_tai","beats":[{"i":0}]}],}
\`\`\``;
    const plan = parseShotPlan(raw, demo);
    const hints = plan.scenes[scene.id];
    expect(hints).toHaveLength(2);
    expect(hints[0].propId).toBeUndefined();
    expect(hints[1].type).toBeUndefined();
    expect(hints[1].propId).toBeNull();

    const a = analyzeScene(scene, idx);
    expect(applyShotPlanToAnalysis(a, plan)).toBe(2);
    expect(a.beats[0]).toMatchObject({ type: 'reveal', cameraHint: 'push', keyPhrase: 'BÍ MẬT LỘ DIỆN', aiText: true, animation: 'jump' });
    expect(a.beats[1]).toMatchObject({ cameraHint: 'wide', noText: true, propId: undefined, animation: 'clap' });

    // Câu bị sửa sau khi AI lập kế hoạch → gợi ý bị bỏ qua
    const edited = JSON.parse(JSON.stringify(scene));
    edited.dialogues[0].text = 'Một câu hoàn toàn khác. ' + edited.dialogues[0].text;
    expect(applyShotPlanToAnalysis(analyzeScene(edited, idx), plan)).toBeLessThan(2);

    const { project, report } = directProject({ ...demo, director: { enabled: true, intensity: 'balanced', aiPlan: plan } });
    expect(report.aiBeats).toBe(2);
    expect(project.director?.aiPlan).toBeDefined();
  });

  it('báo lỗi khi AI trả rỗng', async () => {
    const { parseShotPlan } = await import('../shared/director/aiShotPlan');
    expect(() => parseShotPlan('{"scenes":[]}', demo)).toThrow();
  });
});

describe('cắt khoảng lặng sau giọng đọc', () => {
  it('rút cảnh về cuối giọng nhưng giữ mục người dùng tự đặt', async () => {
    const { trimSilentTails } = await import('../server/services/ttsService');
    const p = JSON.parse(JSON.stringify(demo));
    const sc = p.scenes.find((s: any) => s.dialogues.length === 1)!;
    sc.duration = 12;
    sc.dialogues[0].startTime = 0.2;
    sc.dialogues[0].audioDuration = 5;
    sc.texts = [{ ...(sc.texts[0] ?? {}), id: 'dir_t', startTime: 9, duration: 2, text: 'X' }];
    sc.actions = [];
    sc.props = [];
    trimSilentTails(p);
    expect(sc.duration).toBeCloseTo(5.8, 1);
    expect(sc.texts[0].startTime + sc.texts[0].duration).toBeLessThanOrEqual(sc.duration + 1e-6);

    sc.duration = 12;
    sc.actions = [{ id: 'a_user', actorId: 'x', animation: 'wave', emotion: 'happy', startTime: 7, duration: 2 }];
    trimSilentTails(p);
    expect(sc.duration).toBe(9);
  });
});
