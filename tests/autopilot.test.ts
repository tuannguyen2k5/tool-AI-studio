import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_AUTOPILOT_CONFIG,
  buildAutoIdeationPrompt,
  buildChannelLearningBrief,
  parseAutoIdeasReply,
  runClosedLoopQualityGate,
} from '../shared/autopilot/closedLoop.js';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import type { AnalyticsEntry, ChannelProfile, MovieProject } from '../shared/types.js';

describe('Hệ thống Tự động hóa Khép kín (shared/autopilot/closedLoop)', () => {
  const sampleProfile: ChannelProfile = {
    channelName: 'Khám Phá Thú Vị',
    primaryNiche: 'science',
    targetPlatform: 'all',
    mascotCharacterId: 'narrator',
    brandColor: '#10b981',
    defaultArtStyle: 'flat',
    defaultVoice: 'vi-VN-HoaiMyNeural',
    weeklyGoalVideos: 4,
    completedChecklistIds: [],
    notes: '',
    updatedAt: new Date().toISOString(),
  };

  const sampleAnalytics: AnalyticsEntry[] = [
    {
      id: 'a1',
      title: 'Tại sao bầu trời màu xanh?',
      platform: 'tiktok',
      publishedAt: '2026-01-01',
      updatedAt: '2026-01-01T00:00:00Z',
      views: 42000,
      likes: 2500,
      comments: 140,
      shares: 320,
      retentionPct: 72,
    },
    {
      id: 'a2',
      title: 'Bí ẩn hố đen vũ trụ',
      platform: 'youtube_shorts',
      publishedAt: '2026-01-03',
      updatedAt: '2026-01-03T00:00:00Z',
      views: 15000,
      likes: 700,
      comments: 30,
      shares: 45,
      retentionPct: 58,
    },
    {
      id: 'a3',
      title: 'Vì sao cá voi ngủ đứng?',
      platform: 'tiktok',
      publishedAt: '2026-01-05',
      updatedAt: '2026-01-05T00:00:00Z',
      views: 28000,
      likes: 1100,
      comments: 55,
      shares: 90,
      retentionPct: 65,
    },
    {
      id: 'a4',
      title: 'Lịch sử chiếc thìa',
      platform: 'youtube',
      publishedAt: '2026-01-07',
      updatedAt: '2026-01-07T00:00:00Z',
      views: 900,
      likes: 15,
      comments: 2,
      shares: 0,
      retentionPct: 24,
    },
  ];

  it('buildChannelLearningBrief tổng hợp đúng số liệu, chủ đề mạnh/yếu và chống trùng tiêu đề', () => {
    const brief = buildChannelLearningBrief(
      sampleAnalytics,
      [{ id: 'p1', title: 'Tại sao bầu trời màu xanh?' }, { id: 'p2', title: 'Cách máy bay cất cánh' }],
      [
        {
          id: 'q1',
          title: 'Cách máy bay cất cánh',
          niche: 'science',
          format: 'tiktok',
          status: 'idea',
        },
      ]
    );

    expect(brief.totalEntries).toBe(4);
    expect(brief.totalViews).toBe(85900);
    expect(brief.avgRetentionPercent).toBe(54.8);
    expect(brief.bestPlatform).toBe('tiktok');
    expect(brief.topTopics[0].title).toBe('Tại sao bầu trời màu xanh?');
    expect(brief.weakTopics[0].title).toBe('Lịch sử chiếc thìa');
    // 'Cách máy bay cất cánh' chỉ xuất hiện 1 lần dù có cả trong project và queue
    const planeMatches = brief.existingTitles.filter((t) => t === 'Cách máy bay cất cánh');
    expect(planeMatches.length).toBe(1);
  });

  it('buildAutoIdeationPrompt và parseAutoIdeasReply phân tích JSON ý tưởng mới, loại bỏ tiêu đề trùng', () => {
    const brief = buildChannelLearningBrief(sampleAnalytics, []);
    const prompt = buildAutoIdeationPrompt(sampleProfile, brief, 3);
    expect(prompt).toContain('Khám Phá Thú Vị');
    expect(prompt).toContain('Tại sao bầu trời màu xanh?');

    const llmReply = `Dưới đây là 3 gợi ý cho kênh:\n\`\`\`json\n[
      { "title": "Tại sao bầu trời màu xanh?", "format": "tiktok", "notes": "Trùng nên phải lọc bỏ" },
      { "title": "Tại sao mèo luôn tiếp đất bằng bốn chân?", "format": "tiktok", "notes": "Mở đầu bằng cảnh mèo rơi chậm" },
      { "title": "Điều gì xảy ra nếu Trái Đất ngừng quay 1 giây?", "format": "yt_short", "notes": "Hook con số 1670 km/h" },
      { "title": "   ", "format": "tiktok" }
    ]\n\`\`\``;

    const items = parseAutoIdeasReply(llmReply, 'science', 'tiktok', brief.existingTitles);
    expect(items.length).toBe(2);
    expect(items[0].title).toBe('Tại sao mèo luôn tiếp đất bằng bốn chân?');
    expect(items[0].status).toBe('idea');
    expect(items[0].format).toBe('tiktok');
    expect(items[1].format).toBe('yt_short');
  });

  it('runClosedLoopQualityGate đánh giá điểm chất lượng và chặn nếu có lỗi QA hoặc điểm dưới ngưỡng', () => {
    const proj: MovieProject = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    const okGate = runClosedLoopQualityGate(proj, [], {
      minQualityScore: 30,
      requireZeroQaErrors: false,
    });
    expect(okGate.qualityScore).toBeGreaterThanOrEqual(0);
    expect(okGate.qualityScore).toBeLessThanOrEqual(100);
    expect(okGate.passed).toBe(true);

    const strictGate = runClosedLoopQualityGate(proj, [], {
      minQualityScore: 99,
      requireZeroQaErrors: true,
    });
    expect(strictGate.passed).toBe(false);
    expect(strictGate.reasons.length).toBeGreaterThan(0);
    expect(DEFAULT_AUTOPILOT_CONFIG.intervalHours).toBe(24);
  });
  it('Quality Gate giữ lại tập có điểm AI soát hình dưới ngưỡng', () => {
    const proj: MovieProject = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    proj.visualReview = { reviewedAt: new Date().toISOString(), overall: 4, summary: 'Hình rối', frames: [] };
    const cfg = { minQualityScore: 0, requireZeroQaErrors: false };
    const held = runClosedLoopQualityGate(proj, [], { ...cfg, minVisualScore: 6 });
    expect(held.passed).toBe(false);
    expect(held.reasons.some((r) => r.includes('soát hình'))).toBe(true);
    expect(runClosedLoopQualityGate(proj, [], { ...cfg, minVisualScore: 0 }).passed).toBe(true);
    proj.visualReview.overall = 8;
    expect(runClosedLoopQualityGate(proj, [], { ...cfg, minVisualScore: 6 }).passed).toBe(true);
    expect(DEFAULT_AUTOPILOT_CONFIG.enableVisualReview).toBe(true);
  });
});

describe('Kiểm thử tích hợp Autopilot API & Webhook (/api/autopilot)', () => {
  let tmpDataDir = '';
  let baseUrl = '';
  let server: http.Server;

  beforeAll(async () => {
    tmpDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'xhh-autopilot-'));
    process.env.XHH_DATA_DIR = tmpDataDir;
    const storageMod = await import('../server/utils/storage.js');
    await storageMod.ensureDataDirs();
    const { createApp } = await import('../server/index.js');
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await fetch(`${baseUrl}/api/autopilot/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    }).catch(() => {});
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    delete process.env.XHH_DATA_DIR;
    if (tmpDataDir) {
      await fs.rm(tmpDataDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  it('GET /api/autopilot trả về cấu hình mặc định và learningBrief', async () => {
    const res = await fetch(`${baseUrl}/api/autopilot`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.config.intervalHours).toBe(24);
    expect(body.isRunning).toBe(false);
    expect(body.learningBrief).toBeDefined();
    expect(Array.isArray(body.runs)).toBe(true);
  });

  it('PUT /api/autopilot/config che webhookSecret và giữ secret thật khi lưu các trường khác', async () => {
    const put1 = await fetch(`${baseUrl}/api/autopilot/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        intervalHours: 12,
        webhookUrl: 'http://127.0.0.1:9999/hook',
        webhookSecret: 'super_secret_token_4321',
      }),
    });
    expect(put1.status).toBe(200);
    const d1 = (await put1.json()) as any;
    expect(d1.config.intervalHours).toBe(12);
    expect(d1.config.webhookSecret).toBe('••••••••4321');
    expect(d1.hasWebhook).toBe(true);

    // Gửi lại chuỗi che kèm thay đổi durationSec -> không làm hỏng secret gốc
    const put2 = await fetch(`${baseUrl}/api/autopilot/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookSecret: d1.config.webhookSecret,
        durationSec: 90,
      }),
    });
    expect(put2.status).toBe(200);
    const d2 = (await put2.json()) as any;
    expect(d2.config.durationSec).toBe(90);
    expect(d2.config.webhookSecret).toBe('••••••••4321');
  });

  it('POST /api/autopilot/test-webhook gửi đúng payload JSON & header X-Autopilot-Secret', async () => {
    let receivedHeader = '';
    let receivedBody: any = null;
    const mockHook = http.createServer((req, res) => {
      receivedHeader = String(req.headers['x-autopilot-secret'] || '');
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        receivedBody = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ received: true }));
      });
    });

    await new Promise<void>((resolve) => {
      mockHook.listen(0, '127.0.0.1', () => resolve());
    });

    try {
      const hookPort = (mockHook.address() as AddressInfo).port;
      await fetch(`${baseUrl}/api/autopilot/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: `http://127.0.0.1:${hookPort}/webhook`,
        }),
      });

      const testRes = await fetch(`${baseUrl}/api/autopilot/test-webhook`, {
        method: 'POST',
      });
      expect(testRes.status).toBe(200);
      const testJson = (await testRes.json()) as any;
      expect(testJson.ok).toBe(true);
      expect(testJson.statusCode).toBe(200);
      expect(receivedHeader).toBe('super_secret_token_4321');
      expect(receivedBody?.event).toBe('autopilot.test');
      expect(receivedBody?.assets?.publishKitUrl).toContain('publish_kit');
    } finally {
      await new Promise<void>((resolve) => mockHook.close(() => resolve()));
    }
  });
});
