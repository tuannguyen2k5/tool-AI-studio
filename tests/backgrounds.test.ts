import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import {
  ATMOSPHERE_CATALOG,
  BACKGROUND_CATALOG,
  drawBackground,
} from '../shared/engine/backgrounds.js';
import {
  diversifyProjectBackgrounds,
  getAllowedBackgroundPool,
  hasWholePhrase,
  pickNextDiverseBackground,
} from '../shared/utils/backgroundDiversifier.js';
import {
  applyChannelImprovement,
  evaluateProjectForChannels,
} from '../shared/utils/channelEvaluator.js';
import { autoFixProjectQa, runProjectQa } from '../shared/utils/qaChecker.js';

describe('Background Catalog, Atmosphere & Smart Diversification', () => {
  it('provides 37 unique backgrounds and 10 atmosphere effects', () => {
    expect(BACKGROUND_CATALOG.length).toBeGreaterThanOrEqual(37);
    const uniqueIds = new Set(BACKGROUND_CATALOG.map((b) => b.id));
    expect(uniqueIds.size).toBe(BACKGROUND_CATALOG.length);
    expect(ATMOSPHERE_CATALOG).toHaveLength(10);
  });

  it('picks context-matched backgrounds while avoiding excluded adjacent IDs', () => {
    expect(pickNextDiverseBackground('finance', [], 'Tại sao rạp chiếu phim bán ly nước')).toBe(
      'rap_chieu_phim'
    );
    expect(pickNextDiverseBackground('finance', ['rap_chieu_phim'], 'Ngân hàng giữ vàng')).toBe(
      'ngan_hang_kho_bac'
    );
    expect(pickNextDiverseBackground('science', [], 'Mạng nơ-ron AI xử lý dữ liệu')).toBe(
      'mang_luoi_ai'
    );
  });

  it('diversifies an 8-scene repetitive project with zero consecutive duplicate backgrounds', () => {
    const base = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    const first = base.scenes[0];
    base.scenes = Array.from({ length: 8 }, (_, idx) => ({
      ...JSON.parse(JSON.stringify(first)),
      id: `rep_${idx}`,
      title:
        idx === 1
          ? 'Triều đình ban chiếu'
          : idx === 2
            ? 'Ra chợ đổi tiền'
            : idx === 5
              ? 'Bản đồ hành trình'
              : `Cảnh ${idx + 1}`,
      backgroundId: 'cho_que',
      timeOfDay: 'day',
    }));

    const diversified = diversifyProjectBackgrounds(base);
    expect(diversified.scenes).toHaveLength(8);

    for (let i = 1; i < diversified.scenes.length; i++) {
      expect(diversified.scenes[i].backgroundId).not.toBe(
        diversified.scenes[i - 1].backgroundId
      );
    }

    const uniqueBgs = new Set(diversified.scenes.map((s) => s.backgroundId));
    expect(uniqueBgs.size).toBeGreaterThanOrEqual(5);
  });

  it('flags repetitive backgrounds in QA & channel evaluator and auto-fixes them', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[1]));
    proj.scenes.forEach((s: any) => {
      s.backgroundId = 'cua_hang';
    });

    const qaIssues = runProjectQa(proj);
    expect(qaIssues.some((i) => i.code === 'REPETITIVE_BACKGROUND')).toBe(true);

    const fixedQa = autoFixProjectQa(proj);
    const qaAfter = runProjectQa(fixedQa);
    expect(qaAfter.some((i) => i.code === 'REPETITIVE_BACKGROUND')).toBe(false);

    const ev = evaluateProjectForChannels(proj);
    const divImp = ev.tiktok.improvements.find((i) => i.action === 'DIVERSIFY_BACKGROUNDS');
    expect(divImp).toBeDefined();

    const applied = applyChannelImprovement(proj, divImp!);
    for (let i = 1; i < applied.project.scenes.length; i++) {
      expect(applied.project.scenes[i].backgroundId).not.toBe(
        applied.project.scenes[i - 1].backgroundId
      );
    }
  });

  it('renders all 37 backgrounds and all 10 atmosphere overlays cleanly via @napi-rs/canvas', () => {
    const canvas = createCanvas(640, 360);
    const ctx = canvas.getContext('2d');
    for (const bg of BACKGROUND_CATALOG) {
      for (const tod of ['day', 'sunset', 'night'] as const) {
        drawBackground(ctx as any, bg.id, 640, 360, 1.5, tod, 'handdrawn', 'none');
      }
    }
    for (const at of ATMOSPHERE_CATALOG) {
      drawBackground(ctx as any, 'chua_co', 640, 360, 1.5, 'sunset', 'handdrawn', at.id);
    }
    const buf = canvas.toBuffer('image/png');
    expect(buf.byteLength).toBeGreaterThan(2000);
  });

  it('keeps history scenes strictly era-appropriate without substring false positives like "các"/"ngắn ngủi"', () => {
    // Regression check for substring traps ("cá" in "các", "ngủ" in "ngắn ngủi")
    expect(hasWholePhrase('Tên tuổi sống mãi trong tâm tưởng các thế hệ mai sau', 'cá')).toBe(false);
    expect(hasWholePhrase('Dù cuộc đời ngắn ngủi, vua Quang Trung vẫn là tượng đài', 'ngủ')).toBe(false);

    const qtProject = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    qtProject.title = 'Vua Quang Trung: Thiên Tài Quân Sự Và Khát Vọng Đại Việt';
    qtProject.niche = 'history';
    const baseScene = JSON.parse(JSON.stringify(qtProject.scenes[0]));
    const scriptScenes = [
      { title: 'Bối cảnh thế kỷ 18', text: 'Nội chiến phân tranh Đàng Ngoài và Đàng Trong kéo dài.' },
      { title: 'Phong trào Tây Sơn nổi dậy', text: 'Ba anh em Nguyễn Nhạc, Nguyễn Huệ quy tụ nông dân nghèo khổ khởi nghĩa.' },
      { title: 'Tiến quân ra Bắc diệt Trịnh', text: 'Nguyễn Huệ dẫn quân tiến ra Bắc Hà, lật đổ phủ chúa Trịnh.' },
      { title: '20 vạn quân Thanh xâm lược', text: 'Quân Thanh xâm lược khiến đất nước đứng trước thử thách sinh tử hiểm nghèo đen tối.' },
      { title: 'Lên ngôi hoàng đế', text: 'Nguyễn Huệ chính thức lên ngôi hoàng đế lấy niên hiệu Quang Trung năm 1788.' },
      { title: 'Cuộc hành quân thần tốc', text: 'Đại quân Tây Sơn hành quân thần tốc từ Phú Xuân ra đến Tam Điệp.' },
      { title: 'Di sản trường tồn (1)', text: 'Dù cuộc đời ngắn ngủi, vua Quang Trung vẫn mãi là tượng đài vĩ đại trong lịch sử Việt Nam.' },
      { title: 'Di sản trường tồn (2)', text: 'Tên tuổi ngài sống mãi trong tâm tưởng các thế hệ mai sau.' },
    ];
    qtProject.scenes = scriptScenes.map((item, idx) => ({
      ...JSON.parse(JSON.stringify(baseScene)),
      id: `qt_${idx}`,
      title: item.title,
      backgroundId: 'cho_que',
      dialogues: [
        {
          id: `d_${idx}`,
          characterId: 'hoang_de',
          speakerName: 'Người dẫn',
          text: item.text,
          startTime: 0.2,
          duration: 4.0,
        },
      ],
    }));

    const diversified = diversifyProjectBackgrounds(qtProject);
    const allowedHistory = new Set(getAllowedBackgroundPool('history', qtProject.title));

    for (let i = 0; i < diversified.scenes.length; i++) {
      const bg = diversified.scenes[i].backgroundId;
      expect(allowedHistory.has(bg)).toBe(true);
      expect([
        'dai_duong_sau',
        'ben_trong_co_the',
        'sa_mac_kim_tu_thap',
        'rap_chieu_phim',
        'studio_podcast',
        'mang_luoi_ai',
      ]).not.toContain(bg);
      if (i > 0) {
        expect(bg).not.toBe(diversified.scenes[i - 1].backgroundId);
      }
    }

    // "Lên ngôi hoàng đế" should strongly prefer trieu_dinh
    expect(diversified.scenes[4].backgroundId).toBe('trieu_dinh');
  });
});
