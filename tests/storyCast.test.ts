import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { directProject } from '../shared/director/autoDirector';
import { parseShotPlan } from '../shared/director/aiShotPlan';
import {
  discoverFigures,
  distinctVoice,
  findNarratorId,
  focusIsObject,
  layoutCast,
  mentionsIn,
  resolveStagingMode,
  storyPerformance,
} from '../shared/director/storyCast';
import { CHARACTER_PRESETS } from '../shared/engine/characters';
import type { CharacterDef, MovieProject, Scene } from '../shared/types';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const preset = (id: string) => CHARACTER_PRESETS.find((p) => p.id === id)!;

function storyProject(lines: { who?: string; text: string }[][]): MovieProject {
  const p: MovieProject = clone(DEMO_PROJECTS.find((x) => x.niche === 'history')!);
  const mc: CharacterDef = { ...preset('mc_dan_chuyen') };
  const tbt: CharacterDef = { ...preset('tuong_quan'), name: 'Trần Bình Trọng', role: 'Danh tướng nhà Trần' };
  p.characters = [mc, tbt];
  p.director = undefined;
  const tpl = p.scenes[0];
  p.scenes = lines.map((ls, i) => {
    let t = 0.2;
    const sc: Scene = clone(tpl);
    sc.id = `s${i}`;
    sc.location = i < 2 ? 'Lều chỉ huy quân Nguyên' : `Nơi ${i}`;
    sc.actors = [{ id: `a${i}`, characterId: 'mc_dan_chuyen', x: 0.5, y: 0.85, scale: 1, flipX: false, emotion: 'neutral', animation: 'talk' }];
    sc.actions = [];
    sc.texts = [];
    sc.props = [];
    sc.dialogues = ls.map((l, k) => {
      const dur = Math.max(2, l.text.split(/\s+/).length / 2.5);
      const d = { id: `d${i}_${k}`, characterId: l.who ?? 'mc_dan_chuyen', speakerName: '', text: l.text, startTime: t, duration: dur };
      t += dur + 0.3;
      return d;
    });
    sc.duration = t + 0.5;
    return sc;
  });
  return p;
}

describe('nhân vật tự diễn — nhận diện', () => {
  it('kênh lịch sử mặc định tự diễn; tìm người dẫn', () => {
    const p = storyProject([[{ text: 'Xin chào.' }]]);
    expect(resolveStagingMode(p)).toBe('story');
    expect(findNarratorId(p)).toBe('mc_dan_chuyen');
    p.director = { enabled: true, intensity: 'balanced', staging: 'presenter' };
    expect(resolveStagingMode(p)).toBe('presenter');
  });

  it('nhận tên đầy đủ, phần tên riêng và tên gọi khác, không nhận chữ nằm trong từ khác', () => {
    const qt: CharacterDef = { ...preset('hoang_de'), id: 'qt', name: 'Quang Trung - Nguyễn Huệ', aliases: ['Bắc Bình Vương'] };
    const tbt: CharacterDef = { ...preset('tuong_quan'), id: 'tbt', name: 'Trần Bình Trọng' };
    expect(mentionsIn('Bắc Bình Vương lên ngôi, rồi Bình Trọng tới.', [qt, tbt])).toEqual(['qt', 'tbt']);
    expect(mentionsIn('Nguyễn Huệ hạ chiếu.', [qt, tbt])).toEqual(['qt']);
    expect(mentionsIn('Quang Trungg', [qt])).toEqual([]);
  });

  it('tìm người đang hành động, bỏ qua người chỉ được nhắc', () => {
    const p = storyProject([
      [{ text: 'Thái tử Thoát Hoan đã tự tay viết thư dụ ông. Ông mang dòng máu của vua Lê Đại Hành.' }],
      [{ text: 'Tôn Sĩ Nghị vứt bỏ ấn tín tháo chạy.' }],
    ]);
    const added = discoverFigures(p, 'mc_dan_chuyen');
    const names = added.map((c) => c.name);
    expect(names).toContain('Thoát Hoan');
    expect(names).toContain('Tôn Sĩ Nghị');
    expect(names).not.toContain('Lê Đại Hành');
    expect(added.every((c) => c.side === 'enemy')).toBe(true);
    // Chạy lại không thêm trùng
    expect(discoverFigures(p, 'mc_dan_chuyen')).toHaveLength(0);
  });

  it('động từ → động tác; người bị tác động không làm hành động', () => {
    expect(storyPerformance('Ông viết thư gửi triều đình')?.holding).toBe('scroll');
    expect(storyPerformance('vị tướng ngã xuống')?.animation).toBe('bow');
    expect(storyPerformance('khiến quân giặc tức giận')?.groupSubject).toBe(true);
    expect(focusIsObject('Thoát Hoan viết thư dụ ông sang hàng')).toBe(true);
    expect(focusIsObject('Ông khước từ')).toBe(false);
  });

  it('ta đứng trái, địch đứng phải, quay mặt vào nhau', () => {
    const p = storyProject([[{ text: 'x' }]]);
    p.characters.push({ ...preset('tuong_nha_thanh'), id: 'th', name: 'Thoát Hoan', side: 'enemy' });
    const slots = layoutCast(p, ['th', 'tuong_quan'], '16:9');
    const ally = slots.find((s) => s.characterId === 'tuong_quan')!;
    const enemy = slots.find((s) => s.characterId === 'th')!;
    expect(ally.x).toBeLessThan(enemy.x);
    expect(ally.flipX).toBe(false);
    expect(enemy.flipX).toBe(true);
  });

  it('nhân vật trùng giọng người dẫn được đổi cao độ', () => {
    const p = storyProject([[{ text: 'x' }]]);
    const mc = p.characters[0];
    const v = distinctVoice(p, 'tuong_quan', { voiceId: mc.voiceId, rate: 1, pitch: mc.voicePitch ?? 0 });
    expect(Math.abs(v.pitch - (mc.voicePitch ?? 0))).toBeGreaterThanOrEqual(6);
    expect(distinctVoice(p, 'mc_dan_chuyen', { voiceId: mc.voiceId, rate: 1, pitch: 0 }).pitch).toBe(0);
  });
});

describe('nhân vật tự diễn — Đạo diễn', () => {
  const p = storyProject([
    [{ text: 'Tướng Trần Bình Trọng không may sa cơ lọt vào vòng vây của giặc.' }],
    [
      { text: 'Thái tử Thoát Hoan tự tay viết thư dụ ông sang hàng.' },
      { who: 'tuong_quan', text: 'Ta thà làm quỷ nước Nam, chứ không thèm làm vương đất Bắc!' },
    ],
    [{ text: 'Giữa ngàn năm lịch sử, bạn ấn tượng nhất với câu nói nào? Hãy để lại bình luận và đăng ký kênh nhé!' }],
  ]);
  const out = directProject(p).project;
  const [s0, s1, s2] = out.scenes;

  it('người dẫn rời sân khấu, nhân vật được nhắc lên diễn', () => {
    expect(s0.actors.map((a) => a.characterId)).toEqual(['tuong_quan']);
    expect(s0.actors[0].id.startsWith('dir_cast_')).toBe(true);
    expect(s0.cast).toBeUndefined(); // diễn viên kịch bản là người dẫn → không thành danh sách diễn
  });

  it('đối đầu hai phe, câu nói trực tiếp thì nhân vật tự nói', () => {
    const ids = s1.actors.map((a) => a.characterId);
    expect(ids).toContain('tuong_quan');
    expect(ids.some((id) => id.startsWith('fig_'))).toBe(true);
    const enemy = s1.actors.find((a) => a.characterId.startsWith('fig_'))!;
    const ally = s1.actors.find((a) => a.characterId === 'tuong_quan')!;
    expect(ally.x).toBeLessThan(enemy.x);
    const quote = s1.dialogues.find((d) => d.characterId === 'tuong_quan')!;
    const talk = s1.actions.find((a) => a.actorId === ally.id && a.animation === 'talk');
    expect(talk).toBeDefined();
    expect(talk!.startTime).toBeLessThanOrEqual(quote.startTime + quote.duration);
    // Thoát Hoan viết thư: cầm cuộn thư
    expect(s1.actions.some((a) => a.actorId === enemy.id && a.holding === 'scroll')).toBe(true);
    // Có góc máy lấy nét vào từng người
    expect(new Set(s1.shots!.map((s) => s.focusX.toFixed(2))).size).toBeGreaterThan(1);
  });

  it('cảnh nói với khán giả thì người dẫn ra mặt', () => {
    expect(s2.actors.map((a) => a.characterId)).toEqual(['mc_dan_chuyen']);
  });

  it('chạy lại cho cùng kết quả, chế độ người dẫn giữ cách cũ', () => {
    const again = directProject(out).project;
    expect(again.scenes.map((s) => s.actors.map((a) => a.id))).toEqual(out.scenes.map((s) => s.actors.map((a) => a.id)));
    expect(again.scenes.map((s) => s.actions.length)).toEqual(out.scenes.map((s) => s.actions.length));
    const pres = directProject({ ...p, director: { enabled: true, intensity: 'balanced', staging: 'presenter' } }).project;
    expect(pres.scenes[0].actors.map((a) => a.characterId)).toEqual(['mc_dan_chuyen']);
  });

  it('AI lập phân cảnh: đọc "cast" và nhân vật mới', () => {
    const plan = parseShotPlan(
      JSON.stringify({
        newCharacters: [{ id: 'o_ma_nhi', name: 'Ô Mã Nhi', role: 'Tướng Nguyên', side: 'enemy', baseId: 'tuong_nha_thanh' }, { id: 'x', name: 'X', baseId: 'khong_co' }],
        scenes: [{ sceneId: 's0', beats: [{ i: 0, camera: 'two', cast: ['o_ma_nhi', 'tuong_quan', 'ghost'] }] }],
      }),
      p
    );
    expect(plan.extraCharacters?.map((e) => e.id)).toEqual(['o_ma_nhi']);
    expect(plan.scenes.s0[0].cast).toEqual(['o_ma_nhi', 'tuong_quan']);
    const res = directProject({ ...p, director: { enabled: true, intensity: 'balanced', aiPlan: plan } }).project;
    expect(res.characters.some((c) => c.id === 'o_ma_nhi')).toBe(true);
    expect(res.scenes[0].actors.map((a) => a.characterId)).toContain('o_ma_nhi');
  });
});
