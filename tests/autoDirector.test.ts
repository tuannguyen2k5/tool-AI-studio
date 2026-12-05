import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { clearDirection, directProject } from '../shared/director/autoDirector';
import { analyzeScene } from '../shared/director/scriptAnalyzer';
import { computeShotCamera } from '../shared/engine/renderFrame';
import type { MovieProject } from '../shared/types';
import { buildAspectVariant } from '../shared/utils/formatVariants';

const demo: MovieProject = DEMO_PROJECTS[0];

describe('scriptAnalyzer', () => {
  it('nhận ra câu hỏi, con số và năm', () => {
    const scene = JSON.parse(JSON.stringify(demo.scenes[0]));
    scene.dialogues = [
      {
        id: 'd1',
        characterId: scene.dialogues[0]?.characterId ?? 'narrator',
        text: 'Bạn có biết vì sao điều này xảy ra không? Năm 1969 con người đặt chân lên Mặt Trăng. Có tới 70% người không biết điều đó.',
        startTime: 0,
        duration: 9,
      },
    ];
    const a = analyzeScene(scene, 2);
    const types = a.beats.map((b) => b.type);
    expect(types).toContain('question');
    expect(a.years).toContain(1969);
    expect(a.beats.some((b) => b.percent === 70)).toBe(true);
  });
});

describe('autoDirector', () => {
  it('dựng góc máy phủ kín mỗi cảnh và không sửa bản gốc', () => {
    const original = JSON.stringify(demo);
    const { project, report } = directProject(demo, { intensity: 'energetic' });
    expect(JSON.stringify(demo)).toBe(original);
    for (const s of project.scenes) {
      expect(s.shots && s.shots.length).toBeGreaterThan(0);
      expect(s.shots![0].startTime).toBe(0);
      const last = s.shots![s.shots!.length - 1];
      expect(last.startTime + last.duration).toBeGreaterThan(s.duration - 0.3);
      expect(s.actors.length).toBeGreaterThan(0);
    }
    expect(report.totalShots).toBeGreaterThanOrEqual(project.scenes.length);
    expect(project.director?.enabled).toBe(true);
  });

  it('sôi động cắt nhanh hơn nhẹ nhàng', () => {
    const calm = directProject(demo, { intensity: 'calm' }).report;
    const hot = directProject(demo, { intensity: 'energetic' }).report;
    expect(hot.totalShots).toBeGreaterThanOrEqual(calm.totalShots);
  });

  it('chạy lại không nhân đôi, và gỡ được phần dàn dựng', () => {
    const once = directProject(demo).project;
    const twice = directProject(once).project;
    const count = (p: MovieProject) => p.scenes.reduce((a, s) => a + s.texts.length + s.props.length + s.actions.length, 0);
    expect(count(twice)).toBe(count(once));
    const cleared = clearDirection(twice);
    expect(cleared.scenes.every((s) => !s.shots && s.texts.every((t) => !t.id.startsWith('dir_')))).toBe(true);
  });

  it('computeShotCamera chọn đúng shot theo thời gian', () => {
    const shots = [
      { startTime: 0, duration: 2, zoomFrom: 1, zoomTo: 1, focusX: 0.5, focusY: 0.5 },
      { startTime: 2, duration: 2, zoomFrom: 1.5, zoomTo: 1.5, focusX: 0.3, focusY: 0.4 },
    ];
    expect(computeShotCamera(shots, 1).zoom).toBeCloseTo(1);
    expect(computeShotCamera(shots, 3).zoom).toBeCloseTo(1.5);
  });
});

describe('giữ phần người dùng sửa tay', () => {
  it('mục đã sửa được giữ, mục đã xóa không bị tạo lại', () => {
    const bare: MovieProject = JSON.parse(JSON.stringify(demo));
    for (const s of bare.scenes) s.texts = [];
    const once = directProject(bare, { intensity: 'energetic' }).project;
    const edited: MovieProject = JSON.parse(JSON.stringify(once));
    const sc = edited.scenes.find((s) => s.texts.some((t) => t.id.startsWith('dir_')))!;
    const text = sc.texts.find((t) => t.id.startsWith('dir_'))!;
    const textId = text.id;
    text.text = 'CHỮ TÔI TỰ SỬA';
    const sa = edited.scenes.find((s) => s.actions.some((a) => a.id.startsWith('dir_act_')))!;
    const removedId = sa.actions.find((a) => a.id.startsWith('dir_act_'))!.id;
    sa.actions = sa.actions.filter((a) => a.id !== removedId);

    const again = directProject(edited).project;
    const sc2 = again.scenes.find((s) => s.id === sc.id)!;
    const kept = sc2.texts.find((t) => t.text === 'CHỮ TÔI TỰ SỬA');
    expect(kept?.id).toBe(textId.replace('dir_', 'usr_'));
    expect(sc2.texts.some((t) => t.id === textId)).toBe(false);
    expect(again.scenes.find((s) => s.id === sa.id)!.actions.some((a) => a.id === removedId)).toBe(false);
    // chạy thêm lần nữa vẫn giữ nguyên
    const thirdP = directProject(again).project;
    const third = thirdP.scenes.find((s) => s.id === sc.id)!;
    expect(third.texts.filter((t) => t.text === 'CHỮ TÔI TỰ SỬA')).toHaveLength(1);
    expect(thirdP.scenes.find((s) => s.id === sa.id)!.actions.some((a) => a.id === removedId)).toBe(false);
  });

  it('đổi khổ hình không bị coi là người dùng sửa', () => {
    const once = directProject(demo).project;
    const v = buildAspectVariant(once, once.aspectRatio === '9:16' ? '16:9' : '9:16');
    const adopted = v.scenes.flatMap((s) => [...s.texts, ...s.props, ...s.actions, ...s.actors]).filter((x) => x.id.startsWith('usr_'));
    expect(adopted).toHaveLength(0);
  });
});

describe('bộ hình lịch sử', () => {
  it('cảnh nhắc nhiều năm dùng dải mốc thời gian, trận đánh có bản đồ', () => {
    const p: MovieProject = JSON.parse(JSON.stringify(demo));
    p.niche = 'history';
    const scene = p.scenes[1] ?? p.scenes[0];
    scene.title = 'Đại phá quân Thanh';
    scene.duration = 20;
    scene.props = [];
    scene.texts = [];
    scene.dialogues = [
      {
        id: 'd1',
        characterId: scene.dialogues[0]?.characterId ?? 'narrator',
        speakerName: 'Người kể',
        text: 'Năm 1771, ba anh em Tây Sơn dựng cờ khởi nghĩa. Mười lăm năm sau, nghĩa quân đã làm chủ cả miền Nam. Đến năm 1789, Quang Trung hành quân thần tốc ra Bắc và đại phá quân Thanh ở Đống Đa.',
        startTime: 0,
        duration: 19,
      },
    ];
    const out = directProject(p, { intensity: 'energetic' }).project;
    const sc = out.scenes.find((s) => s.id === scene.id)!;
    const ids = sc.props.map((x) => x.propId);
    expect(ids).toContain('moc_thoi_gian');
    expect(ids).not.toContain('moc_nam');
    const tl = sc.props.find((x) => x.propId === 'moc_thoi_gian')!;
    expect(tl.label).toBe('1771 | 1789');
    expect(ids.filter((x) => x === 'moc_thoi_gian').length).toBe(1);
    expect(sc.props.find((x) => x.propId === 'ban_do_tran')?.label).toBe('ĐẠI PHÁ QUÂN THANH');
  });
});

