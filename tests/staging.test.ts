import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { clearDirection, directProject } from '../shared/director/autoDirector';
import { stageSceneExtras } from '../shared/director/staging';
import { resolveFaceDetails } from '../shared/engine/characterDetails';
import { buildCrowdMembers, crowdVisible } from '../shared/engine/crowd';
import { renderMovieFrame } from '../shared/engine/renderFrame';
import type { MovieProject, Scene, SceneActor } from '../shared/types';
import { cleanAge, cleanCrowd, cleanFaceDetails, cleanHeldItem, cleanLights } from '../shared/utils/stagingSchema';
import { sceneVisualSignature } from '../shared/review/visualReview';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const history = (): MovieProject => clone(DEMO_PROJECTS.find((p) => p.niche === 'history') ?? DEMO_PROJECTS[0]);

function withText(p: MovieProject, text: string): Scene {
  const sc = p.scenes[0];
  sc.dialogues = [{ id: 'd1', characterId: sc.dialogues[0]?.characterId ?? 'narrator', text, speakerName: 'Người dẫn', startTime: 0, duration: 6 } as any];
  return sc;
}
const presenter: SceneActor = { id: 'a1', characterId: 'narrator', x: 0.22, y: 0.82, scale: 1, flipX: false, emotion: 'neutral', animation: 'talk' };

describe('dàn cảnh tự động', () => {
  it('kéo pháo → quần chúng kéo dây, quay về phía dây', () => {
    const p = history();
    const sc = withText(p, 'Đoàn quân Tây Sơn ra sức kéo pháo qua đèo trong đêm.');
    const r = stageSceneExtras(p, sc, presenter, '16:9');
    expect(r.crowd).toBe(1);
    const g = sc.crowd![0];
    expect(g.id.startsWith('dir_')).toBe(true);
    expect(g.animation).toBe('pull');
    expect(g.characterId).toBe('linh_tay_son');
    expect(g.ropeToX).toBeGreaterThan(1);
    const members = buildCrowdMembers(p, g);
    expect(members.length).toBe(g.count);
  });

  it('quân giặc chỉ xuất hiện khi đứng/hoảng loạn, không ăn mừng', () => {
    const p = history();
    const sc = withText(p, 'Quân Thanh hoảng loạn tháo chạy khỏi đồn.');
    stageSceneExtras(p, sc, presenter, '16:9');
    expect(sc.crowd![0].characterId).toMatch(/nha_thanh/);
    const sc2 = withText(p, 'Quân ta reo hò mừng chiến thắng quân Thanh.');
    stageSceneExtras(p, sc2, presenter, '16:9');
    expect(sc2.crowd![0].animation).toBe('celebrate');
    expect(sc2.crowd![0].characterId).not.toMatch(/nha_thanh/);
  });

  it('chỉ kênh lịch sử mới có quần chúng; ánh sáng theo lời kể', () => {
    const p = history();
    p.niche = 'finance';
    const sc = withText(p, 'Đám đông người dân ngồi quanh đống lửa.');
    const r = stageSceneExtras(p, sc, presenter, '16:9');
    expect(r.crowd).toBe(0);
    expect(sc.lights?.[0].kind).toBe('fire');
  });

  it('giữ mục người dùng, chạy lại không nhân đôi, gỡ được', () => {
    const p = history();
    const sc = withText(p, 'Dân làng thắp đèn dầu ngồi bàn chuyện.');
    sc.lights = [{ id: 'usr_l', kind: 'candle', x: 0.5, y: 0.8 }];
    stageSceneExtras(p, sc, presenter, '16:9');
    stageSceneExtras(p, sc, presenter, '16:9');
    expect(sc.lights!.map((l) => l.id)).toEqual(['usr_l']);
    expect(sc.crowd!.length).toBe(1);
    const directed = directProject(p).project;
    const cleared = clearDirection(directed);
    for (const s of cleared.scenes) {
      expect((s.crowd ?? []).every((g) => !g.id.startsWith('dir_'))).toBe(true);
      expect((s.lights ?? []).every((l) => !l.id.startsWith('dir_'))).toBe(true);
    }
  });
});

describe('lọc dữ liệu AI', () => {
  it('bỏ giá trị lạ, kẹp số', () => {
    const crowd = cleanCrowd(
      [{ characterId: 'linh_co', count: 99, x0: 0.9, x1: 0.1, y: 2, animation: 'fly', holding: 'gun', emotions: ['xx', 'happy'] }, { characterId: 'ghost' }],
      's1',
      (id) => id === 'linh_co'
    )!;
    expect(crowd.length).toBe(1);
    expect(crowd[0]).toMatchObject({ count: 14, x0: 0.1, x1: 0.9, y: 0.98, animation: 'idle', emotions: ['neutral', 'happy'] });
    expect(crowd[0].holding).toBeUndefined();
    expect(cleanLights([{ kind: 'laser' }, { kind: 'fire', x: 5, color: 'red' }], 's1')).toEqual([{ id: 'light_s1_1', kind: 'fire', x: 1, y: 0.8 }]);
    expect(cleanFaceDetails(['scar', 'scar', 'tattoo'])).toEqual(['scar']);
    expect(cleanAge('baby')).toBeUndefined();
    expect(cleanHeldItem('torch')).toBe('torch');
  });

  it('người già tự có nếp nhăn; quần chúng ẩn ngoài khung giờ', () => {
    const p = history();
    expect(resolveFaceDetails({ ...p.characters[0], age: 'elder', faceDetails: [] })).toContain('wrinkles');
    expect(crowdVisible({ id: 'g', characterId: 'x', count: 2, x0: 0, x1: 1, y: 0.8, startTime: 2, duration: 1 }, 1)).toBe(false);
    expect(crowdVisible({ id: 'g', characterId: 'x', count: 2, x0: 0, x1: 1, y: 0.8, startTime: 2, duration: 1 }, 2.5)).toBe(true);
  });
});

describe('vẽ', () => {
  it('vẽ sạch quần chúng, ánh sáng, đồ cầm tay, chi tiết mặt, khung ảnh trên 2 khổ', () => {
    const p = history();
    const sc = p.scenes[0];
    p.characters[0] = { ...p.characters[0], age: 'elder', faceDetails: ['scar', 'stubble', 'mole', 'freckles'], pantsColor: '#334155' };
    sc.actors = sc.actors.map((a, i) => ({ ...a, holding: (['torch', 'sword', 'flag', 'scroll'] as const)[i % 4], animation: 'raise', emotion: 'determined' }));
    sc.crowd = [
      { id: 'c1', characterId: 'linh_co', count: 6, x0: 0.4, x1: 0.95, y: 0.75, rows: 2, animation: 'pull', ropeToX: 1.05 },
      { id: 'c2', characterId: 'dan_lang', count: 3, x0: 0.05, x1: 0.3, y: 0.78, animation: 'hold', holding: 'hoe' },
    ];
    sc.lights = (['lamp', 'candle', 'fire', 'torch', 'window', 'moon'] as const).map((kind, i) => ({ id: `l${i}`, kind, x: 0.1 + i * 0.15, y: 0.8 }));
    sc.darkness = 0.6;
    sc.timeOfDay = 'night';
    sc.props.push({ id: 'ph', propId: 'sach', x: 0.5, y: 0.4, scale: 1, startTime: 0, duration: 5, frame: 'photo', caption: 'Ảnh tư liệu', source: 'Bảo tàng' } as any);
    for (const aspectRatio of ['16:9', '9:16'] as const) {
      p.aspectRatio = aspectRatio;
      const w = aspectRatio === '16:9' ? 640 : 360;
      const h = aspectRatio === '16:9' ? 360 : 640;
      const ctx = createCanvas(w, h).getContext('2d');
      for (const t of [0.5, 2.2]) {
        expect(() => renderMovieFrame(ctx as any, p, t, { width: w, height: h, interactive: false })).not.toThrow();
      }
    }
  });

  it('đổi quần chúng/ánh sáng làm cũ kết quả soát hình', () => {
    const p = history();
    const sc = p.scenes[0];
    const before = sceneVisualSignature(p, sc);
    sc.lights = [{ id: 'l', kind: 'lamp', x: 0.2, y: 0.8 }];
    expect(sceneVisualSignature(p, sc)).not.toBe(before);
  });
});
