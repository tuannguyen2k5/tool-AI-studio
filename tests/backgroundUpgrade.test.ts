import { describe, expect, it } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { planLocations, setLocationBackground } from '../shared/director/locationBible';
import { applyLocationVariants, detectSceneMood } from '../shared/director/locationVariant';
import { assessCustomBackground, BG_QUALITY_PASS } from '../shared/director/backgroundQuality';
import { parseVisualDesignReply } from '../shared/director/aiVisualDesigner';
import { drawCustomBackground } from '../shared/engine/customVisuals';
import { renderMovieFrame } from '../shared/engine/renderFrame';
import type { CustomBackgroundSpec, MovieProject, Scene } from '../shared/types';

function historyProject(): MovieProject {
  const base = DEMO_PROJECTS.find((p) => p.niche === 'history')!;
  const p: MovieProject = JSON.parse(JSON.stringify(base));
  const tpl = p.scenes[0];
  const mk = (i: number, location: string, backgroundId: string, text: string): Scene => ({
    ...JSON.parse(JSON.stringify(tpl)),
    id: `sc${i}`,
    title: `Trường đoạn ${i}`,
    location,
    backgroundId,
    timeOfDay: 'day',
    atmosphere: 'sunbeams',
    dialogues: [{ id: `d${i}`, characterId: 'narrator', speakerName: 'Người kể', text, startTime: 0.2, duration: 6 }],
  });
  p.scenes = [
    mk(1, 'Sông Gián Khẩu', 'chien_truong', 'Đêm mùng ba Tết, quân Tây Sơn vượt sông trong bóng tối. Thuyền nối nhau lặng lẽ.'),
    mk(2, 'Gò Đống Đa', 'chien_truong', 'Sáng mùng năm, đồn Ngọc Hồi chìm trong biển lửa. Quân Thanh tan vỡ.'),
    mk(3, 'Sông Gián Khẩu', 'chien_truong', 'Trên bờ sông, những chiếc thuyền cuối cùng cập bến.'),
  ];
  delete p.locations;
  return p;
}

describe('biến thể bối cảnh theo địa điểm', () => {
  it('đọc thời điểm & không khí từ lời kể', () => {
    const p = historyProject();
    expect(detectSceneMood(p.scenes[0]).timeOfDay).toBe('night');
    expect(detectSceneMood(p.scenes[1]).atmosphere).toBe('embers');
  });

  it('2 nơi khác nhau cùng bối cảnh vẽ sẵn: nơi sau có vật mốc & sắc màu riêng, nơi đầu giữ nguyên', () => {
    const r = planLocations(historyProject()).project;
    const [a, b, c] = r.scenes;
    expect(a.backgroundId).toBe(b.backgroundId);
    expect(a.backgroundVariant).toBeUndefined();
    expect(b.backgroundVariant?.landmarks?.length).toBeGreaterThan(0);
    expect(b.backgroundVariant?.landmarks?.some((l) => l.motif === 'fort')).toBe(true);
    expect(b.backgroundVariant?.tint).toBe('ember');
    expect(c.backgroundVariant).toBeUndefined(); // cùng địa điểm với cảnh 1
    expect(a.timeOfDay).toBe('night');
    expect(b.atmosphere).toBe('embers');
  });

  it('gọi lại không cộng dồn; tắt biến thể thì bỏ vật mốc', () => {
    const r = planLocations(historyProject()).project;
    const once = JSON.stringify(r.scenes);
    applyLocationVariants(r);
    expect(JSON.stringify(r.scenes)).toBe(once);
    r.locations!.find((l) => l.name === 'Gò Đống Đa')!.variantOff = true;
    applyLocationVariants(r);
    expect(r.scenes[1].backgroundVariant).toBeUndefined();
  });

  it('"Về bối cảnh gốc": sổ nhớ lựa chọn ban đầu', () => {
    const r = planLocations(historyProject()).project;
    const key = r.locations![0].key;
    setLocationBackground(r, key, 'lang_que');
    expect(r.locations![0].originalBackgroundId).toBe('chien_truong');
  });
});

describe('chấm chất lượng bối cảnh AI vẽ', () => {
  const weak: CustomBackgroundSpec = {
    id: 'ai_bg_x',
    name: 'Yếu',
    skyTop: '#450a0a',
    skyBottom: '#ea580c',
    horizonY: 0.65,
    groundTop: '#78350f',
    groundBottom: '#292524',
    celestial: { kind: 'sun', x: 0.5, y: 0.3, radius: 0.08 },
    layers: [
      { op: 'motif', motif: 'mountain_range', x: 0.5, y: 0.52, w: 1.2, h: 0.35 },
      { op: 'motif', motif: 'pagoda', x: 0.2, y: 0.65, w: 0.25, h: 0.35 },
      { op: 'motif', motif: 'fire_torch', x: 0.35, y: 0.62, w: 0.12, h: 0.25 },
    ],
  };

  it('bản sơ sài bị chấm trượt kèm lỗi cụ thể', () => {
    const q = assessCustomBackground(weak);
    expect(q.score).toBeLessThan(BG_QUALITY_PASS);
    expect(q.issues.join(' ')).toMatch(/ít chi tiết/);
    expect(q.issues.join(' ')).toMatch(/mặt trời/);
  });

  it('bản mẫu trong prompt đạt chuẩn', async () => {
    const mod = await import('../shared/director/aiVisualDesigner');
    const prompt = mod.buildBackgroundRevisionPrompt(DEMO_PROJECTS[0], [{ spec: weak, issues: ['x'] }]);
    const exampleJson = prompt.slice(prompt.lastIndexOf('{\n      "id": "ai_bg_go_dong_da"'));
    const parsed = parseVisualDesignReply(`{"backgrounds":[${exampleJson}]}`, DEMO_PROJECTS[0]);
    expect(parsed.backgrounds).toHaveLength(1);
    const q = assessCustomBackground(parsed.backgrounds[0]);
    expect(q.issues).toEqual([]);
    expect(q.score).toBeGreaterThanOrEqual(90);
  });

  it('đọc depth/groundDetail và dời mặt trời khỏi sau đầu nhân vật', () => {
    const parsed = parseVisualDesignReply(
      JSON.stringify({
        backgrounds: [{ ...weak, groundDetail: 'dirt', haze: 0.3, layers: [{ op: 'motif', motif: 'fort', depth: 'mid', x: 0.2, y: 0.7 }] }],
      }),
      DEMO_PROJECTS[0]
    );
    const bg = parsed.backgrounds[0];
    expect(bg.groundDetail).toBe('dirt');
    expect(bg.layers[0].depth).toBe('mid');
    expect(bg.celestial!.x < 0.33 || bg.celestial!.x > 0.67).toBe(true);
  });
});

describe('vẽ', () => {
  it('motif mới, chất liệu mặt đất & biến thể vẽ được trên @napi-rs/canvas', () => {
    const c = createCanvas(320, 180);
    const ctx = c.getContext('2d') as any;
    const motifs = ['fort', 'war_flag', 'tent', 'city_gate', 'smoke_column', 'bamboo', 'bridge'] as const;
    for (const g of ['grass', 'dirt', 'stone', 'water', 'sand', 'wood_floor', 'tile_floor', 'snow'] as const) {
      drawCustomBackground(
        ctx,
        {
          id: 'x',
          name: 'x',
          skyTop: '#1e3a5f',
          skyBottom: '#93c5fd',
          horizonY: 0.62,
          groundTop: '#65a30d',
          groundBottom: '#365314',
          groundDetail: g,
          haze: 0.3,
          layers: motifs.map((m, i) => ({ op: 'motif', motif: m, depth: i % 2 ? 'far' : 'near', x: 0.1 + i * 0.12, y: 0.7, w: 0.15, h: 0.2 })),
        },
        320,
        180,
        1.2,
        'day',
        'handdrawn'
      );
    }
    const r = planLocations(historyProject()).project;
    renderMovieFrame(ctx, r, 9, { width: 320, height: 180, layers: 'background' });
    renderMovieFrame(ctx, r, 9, { width: 320, height: 180, layers: 'stage' });
    expect(c.toBuffer('image/png').length).toBeGreaterThan(1000);
  });
});

describe('lịch sử phiên bản', () => {
  it('lưu bản trước thao tác AI, bỏ bản trùng, giữ tối đa 10 bản', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xhh-snap-'));
    process.env.XHH_DATA_DIR = dir;
    const { saveSnapshot, listSnapshots, getSnapshot, MAX_SNAPSHOTS } = await import('../server/services/snapshotService');
    const p: MovieProject = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    p.id = 'proj-snap-test';
    expect(await saveSnapshot(p, 'Lần 1')).not.toBeNull();
    expect(await saveSnapshot({ ...p, updatedAt: 'khác' }, 'Trùng nội dung')).toBeNull();
    for (let i = 0; i < 12; i++) {
      p.title = `Bản ${i}`;
      await saveSnapshot(p, `Lần ${i + 2}`);
    }
    const list = await listSnapshots(p.id);
    expect(list.length).toBe(MAX_SNAPSHOTS);
    expect(list[0].label).toBe('Lần 13');
    const restored = await getSnapshot(p.id, list[0].id);
    expect(restored?.title).toBe('Bản 11');
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
