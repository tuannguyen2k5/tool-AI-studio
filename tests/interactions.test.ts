import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { directProject } from '../shared/director/autoDirector';
import { detectInteraction, listenerReaction, stageInteraction } from '../shared/director/interactions';
import { applyDramatize, buildDramatizePrompt, dramatizedCount, removeDramatization } from '../shared/director/dramatize';
import { actorFacing, parallaxBackgroundTransform, stageX } from '../shared/engine/staging25d';
import { CHARACTER_PRESETS } from '../shared/engine/characters';
import type { CharacterDef, MovieProject, Scene, SceneActor } from '../shared/types';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const preset = (id: string) => CHARACTER_PRESETS.find((p) => p.id === id)!;

function storyProject(lines: { who?: string; text: string; to?: string }[][]): MovieProject {
  const p: MovieProject = clone(DEMO_PROJECTS.find((x) => x.niche === 'history')!);
  const mc: CharacterDef = { ...preset('mc_dan_chuyen') };
  const tbt: CharacterDef = { ...preset('tuong_quan'), name: 'Trần Bình Trọng', role: 'Danh tướng nhà Trần', side: 'ally' };
  const th: CharacterDef = { ...preset('tuong_nha_thanh'), id: 'thoat_hoan', name: 'Thoát Hoan', role: 'thái tử Nguyên', side: 'enemy' };
  p.characters = [mc, tbt, th];
  p.director = undefined;
  const tpl = p.scenes[0];
  p.scenes = lines.map((ls, i) => {
    let t = 0.2;
    const sc: Scene = clone(tpl);
    sc.id = `s${i}`;
    sc.location = 'Lều chỉ huy quân Nguyên';
    sc.actors = [];
    sc.actions = [];
    sc.texts = [];
    sc.props = [];
    sc.crowd = undefined;
    sc.lights = undefined;
    sc.dialogues = ls.map((l, k) => {
      const dur = Math.max(2, l.text.split(/\s+/).length / 2.5);
      const d = { id: `d${i}_${k}`, characterId: l.who ?? 'mc_dan_chuyen', speakerName: '', text: l.text, startTime: t, duration: dur, ...(l.to ? { toCharacterId: l.to } : {}) };
      t += dur + 0.3;
      return d;
    });
    sc.duration = t + 0.5;
    return sc;
  });
  return p;
}

const actor = (id: string, x: number, flipX = false): SceneActor => ({ id, characterId: id, x, y: 0.86, scale: 1, flipX, emotion: 'neutral', animation: 'idle' });

describe('2.5D: vị trí & hướng nhìn', () => {
  it('bước tới (moveTo) rồi đứng luôn ở chỗ mới', () => {
    const a = actor('a', 0.3);
    const acts = [{ id: 'm', actorId: 'a', animation: 'walk' as const, startTime: 1, duration: 1, moveTo: 0.5 }];
    expect(stageX(a, acts, 0.5)).toBeCloseTo(0.3);
    const mid = stageX(a, acts, 1.5);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.5);
    expect(stageX(a, acts, 5)).toBeCloseTo(0.5);
  });

  it('người nghe quay sang người đang nói, lúc quay đi qua góc nhìn thẳng', () => {
    const p = storyProject([[{ text: 'x' }]]);
    const sc = p.scenes[0];
    sc.actors = [actor('tuong_quan', 0.7, false), actor('thoat_hoan', 0.3, false)];
    sc.dialogues = [{ id: 'q', characterId: 'thoat_hoan', speakerName: '', text: 'Hàng đi!', startTime: 2, duration: 2 }];
    // trước câu nói: nhìn theo hướng gốc (phải); trong câu: quay sang trái nhìn người nói
    expect(actorFacing(p, sc, sc.actors[0], 1).flipX).toBe(false);
    const during = actorFacing(p, sc, sc.actors[0], 3);
    expect(during.flipX).toBe(true);
    expect(during.yaw).toBeGreaterThan(0.5);
    // giữa lúc quay: gần như nhìn thẳng
    expect(actorFacing(p, sc, sc.actors[0], 2.18).yaw).toBeLessThan(0.2);
    // người nói hướng về người nghe
    expect(actorFacing(p, sc, sc.actors[1], 3).flipX).toBe(false);
    p.depthMode = 'flat';
    expect(actorFacing(p, sc, sc.actors[0], 3)).toEqual({ flipX: false, yaw: 0 });
  });

  it('thị sai: nền phóng ít hơn, điểm sàn dưới chân đứng yên so với nhân vật, vẫn phủ kín khung', () => {
    const w = 1920;
    const h = 1080;
    const z = 1.5;
    const fx = 0.4;
    const fy = 0.6;
    const bg = parallaxBackgroundTransform(w, h, z, fx, fy, 0, 0, 0.86);
    expect(bg.scale).toBeLessThan(z);
    expect(bg.scale).toBeGreaterThan(1);
    // điểm neo (fx, sàn) trên màn hình giống nhau ở 2 lớp
    const stage = { x: (fx - fx) * z * w + w / 2, y: (0.86 - fy) * z * h + h / 2 };
    expect(fx * w * bg.scale + bg.tx).toBeCloseTo(stage.x, 3);
    expect(0.86 * h * bg.scale + bg.ty).toBeCloseTo(stage.y, 3);
    expect(bg.tx).toBeLessThanOrEqual(0.5);
    expect(bg.tx + w * bg.scale).toBeGreaterThanOrEqual(w - 0.5);
    expect(bg.ty).toBeLessThanOrEqual(0.5);
    expect(bg.ty + h * bg.scale).toBeGreaterThanOrEqual(h - 0.5);
  });
});

describe('tương tác hai người', () => {
  it('nhận hành động thật, bỏ qua câu ép buộc / phủ định', () => {
    expect(detectInteraction('Sứ giả trao bức thư cho Trần Bình Trọng.')).toMatchObject({ kind: 'give', item: 'scroll' });
    expect(detectInteraction('Hai tướng giao đấu quyết liệt bên bờ sông.')).toMatchObject({ kind: 'strike', mutual: true });
    expect(detectInteraction('Tôn Sĩ Nghị quỳ xuống xin tha.')?.kind).toBe('kneel');
    expect(detectInteraction('Ông chỉ tay quát mắng tướng giặc.')?.kind).toBe('confront');
    expect(detectInteraction('Hắn viết thư dụ ông đầu hàng.')).toBeUndefined();
    expect(detectInteraction('hứa hẹn vinh hoa để đổi lấy một câu đầu hàng.')).toBeUndefined();
    expect(detectInteraction('Ông nhất quyết không chịu quỳ.')).toBeUndefined();
  });

  it('trao đồ: bước tới, đưa đồ, người nhận cầm lấy', () => {
    const r = stageInteraction(
      { kind: 'give', at: 0, item: 'scroll' },
      { sceneId: 's', beatIndex: 0, start: 1, end: 5, doer: actor('a', 0.2), target: actor('b', 0.8), doerX: 0.2, targetX: 0.8, doerSide: 'ally', targetSide: 'ally' }
    );
    const mv = r.clips.find((c) => c.moveTo !== undefined)!;
    expect(mv.moveTo).toBeCloseTo(0.6);
    expect(r.doerX).toBeCloseTo(0.6);
    expect(r.clips.find((c) => c.animation === 'give' && c.actorId === 'a')?.holding).toBe('scroll');
    expect(r.clips.find((c) => c.actorId === 'b' && c.animation === 'hold')?.holding).toBe('scroll');
    expect(r.clips.every((c) => c.lookAt)).toBe(true);
  });

  it('người nghe phản ứng theo phe & giọng điệu', () => {
    expect(listenerReaction('Ngươi có hàng không?', false).animation).toBe('think');
    expect(listenerReaction('Ta thà chết chứ không hàng!', false).emotion).toBe('angry');
    expect(listenerReaction('Tuân lệnh!', true).animation).toBe('nod');
  });

  it('Đạo diễn dựng đối đáp: người nghe được đưa lên, quay sang, góc máy qua vai', () => {
    const p = storyProject([
      [
        { text: 'Thoát Hoan cho gọi Trần Bình Trọng tới lều.' },
        { who: 'thoat_hoan', to: 'tuong_quan', text: 'Ngươi hàng ta, ta phong làm vương đất Bắc.' },
        { who: 'tuong_quan', to: 'thoat_hoan', text: 'Ta thà làm quỷ nước Nam, chứ không thèm làm vương đất Bắc!' },
      ],
    ]);
    const sc = directProject(p).project.scenes[0];
    expect(sc.actors.map((a) => a.characterId).sort()).toEqual(['thoat_hoan', 'tuong_quan']);
    const listen = sc.actions.filter((a) => a.id.startsWith('dir_listen_'));
    expect(listen.length).toBe(2);
    expect(listen.every((a) => a.lookAt)).toBe(true);
    // câu "!" của Trần Bình Trọng mở bằng chỉ tay về phía Thoát Hoan
    const point = sc.actions.find((a) => a.animation === 'point' && a.actorId.endsWith('tuong_quan'));
    expect(point?.lookAt).toContain('thoat_hoan');
    expect(sc.shots?.some((s) => s.label?.startsWith('Qua vai'))).toBe(true);
  });

  it('câu nói trực tiếp không có ai nghe: đối thủ vừa có mặt ở cảnh trước được giữ lại', () => {
    const p = storyProject([
      [{ text: 'Thoát Hoan viết thư dụ Trần Bình Trọng.' }],
      [{ text: 'Ông đáp lại.' }, { who: 'tuong_quan', text: 'Ta thà làm quỷ nước Nam!' }],
    ]);
    p.scenes[1].location = 'Pháp trường';
    const sc = directProject(p).project.scenes[1];
    expect(sc.actors.some((a) => a.characterId === 'thoat_hoan')).toBe(true);
    expect(sc.actions.some((a) => a.id.startsWith('dir_listen_') && a.actorId.endsWith('thoat_hoan'))).toBe(true);
  });
});

describe('kịch hóa đối đáp', () => {
  const base = () =>
    storyProject([
      [
        { text: 'Thoát Hoan cho gọi Trần Bình Trọng tới lều. Hắn hứa phong vương nếu ông chịu hàng. Năm 1285, ông vẫn không khuất phục.' },
      ],
    ]);

  it('lệnh gửi AI có mã câu & danh sách nhân vật', () => {
    const prompt = buildDramatizePrompt(base());
    expect(prompt).toContain('[s0#0]');
    expect(prompt).toContain('thoat_hoan');
    expect(prompt).not.toContain('mc_dan_chuyen:');
  });

  it('chèn sau đúng câu, tách lời kể, loại câu có con số mới / sai nhân vật; chạy lại thì thay', () => {
    const reply = JSON.stringify({
      exchanges: [
        {
          after: 's0#1',
          lines: [
            { characterId: 'thoat_hoan', to: 'tuong_quan', text: 'Hàng ta, ngươi sẽ làm vương đất Bắc.' },
            { characterId: 'tuong_quan', text: 'Đừng hòng!' },
            { characterId: 'thoat_hoan', text: 'Ta cho ngươi 500 lạng vàng.' },
            { characterId: 'ai_do', text: 'Xin tha mạng.' },
          ],
        },
      ],
    });
    const r = applyDramatize(base(), reply);
    expect(r.lines).toBe(2);
    expect(r.rejected).toBe(2);
    const ds = r.project.scenes[0].dialogues;
    expect(ds.map((d) => d.characterId)).toEqual(['mc_dan_chuyen', 'thoat_hoan', 'tuong_quan', 'mc_dan_chuyen']);
    expect(ds[0].text).toMatch(/chịu hàng\.$/);
    expect(ds[3].text).toContain('1285');
    expect(ds[2].toCharacterId).toBe('thoat_hoan');
    expect(ds.every((d, i) => i === 0 || d.startTime > ds[i - 1].startTime)).toBe(true);
    expect(dramatizedCount(r.project)).toBe(2);
    // chạy lại: lời kịch hóa cũ được thay chứ không chồng thêm
    const again = applyDramatize(r.project, reply);
    expect(dramatizedCount(again.project)).toBe(2);
    expect(dramatizedCount(removeDramatization(again.project))).toBe(0);
  });
});

describe('kịch hóa — chặn câu lặp & chữ chồng', () => {
  it('câu đối đáp gần như lặp lại câu đã có thì bị loại', async () => {
    const { echoesExisting } = await import('../shared/director/dramatize');
    const ex = ['Ta thà làm quỷ nước Nam, chứ không thèm làm vương đất Bắc!'];
    expect(echoesExisting('Ta thà làm quỷ nước Nam, không thèm làm vương!', ex)).toBe(true);
    expect(echoesExisting('Bắt được hổ dữ, giữ lại làm gì?', ex)).toBe(false);
  });

  it('lời kịch hóa không sinh chữ nhấn / đạo cụ chồng lên phụ đề', () => {
    const p = storyProject([
      [
        { text: 'Thoát Hoan cho gọi Trần Bình Trọng tới lều.' },
        { who: 'thoat_hoan', to: 'tuong_quan', text: 'Tướng quân sa cơ rồi, sao không quy thuận?' },
      ],
    ]);
    p.scenes[0].dialogues[1].dramatized = true;
    const sc = directProject(p).project.scenes[0];
    expect(sc.texts.some((t) => t.id === 'dir_text_s0_1')).toBe(false);
    expect(sc.props.some((x) => x.id === 'dir_prop_s0_1')).toBe(false);
  });
});

describe('kênh Truyện / Tâm lý: nhân vật đời thường', () => {
  const familyProject = () => {
    const p = storyProject([
      [{ text: 'Tối hôm ấy, cậu bé Nam về nhà rất muộn. Người mẹ đã ngồi chờ bên mâm cơm nguội.' }, { text: 'Mẹ quát lớn, hai mẹ con cãi nhau to tiếng.' }],
      [{ text: 'Nam đưa cho mẹ tấm thiệp tự vẽ.' }, { text: 'Người mẹ bật khóc, rồi ôm chầm lấy con trong nước mắt.' }],
      [{ text: 'Sáng hôm sau, cô giáo Lan bắt tay Nam. Thấy bạn Minh buồn bã, Nam vỗ vai an ủi bạn.' }],
    ]);
    p.niche = 'story';
    p.characters = p.characters.filter((c) => c.id === 'mc_dan_chuyen');
    p.scenes[2].location = 'Cổng trường';
    return p;
  };

  it('kênh Truyện & Tâm lý mặc định Nhân vật tự diễn', async () => {
    const { resolveStagingMode } = await import('../shared/director/storyCast');
    const p = familyProject();
    expect(resolveStagingMode(p)).toBe('story');
    expect(resolveStagingMode({ ...p, niche: 'psychology' })).toBe('story');
    expect(resolveStagingMode({ ...p, niche: 'finance' })).toBe('presenter');
  });

  it('nhận danh xưng + tên và vai không tên, đoán giới tính / tuổi', () => {
    const out = directProject(familyProject()).project;
    const by = (id: string) => out.characters.find((c) => c.id === id);
    expect(by('fig_nam')).toMatchObject({ gender: 'male', age: 'child' });
    expect(by('fig_lan')).toMatchObject({ gender: 'female', age: 'adult' });
    expect(by('fig_minh')?.age).toBe('child');
    expect(by('fig_nguoi_me')).toMatchObject({ gender: 'female', aliases: expect.arrayContaining(['mẹ']) });
  });

  it('dựng cãi nhau, trao thiệp, ôm, bắt tay, an ủi đúng người', () => {
    const out = directProject(familyProject()).project;
    const acts = out.scenes.flatMap((s) => s.actions).filter((a) => a.id.includes('_int_'));
    const of = (anim: string) => acts.filter((a) => a.animation === anim).map((a) => a.actorId.replace(/^dir_cast_s\d_/, ''));
    expect(of('point')).toEqual(expect.arrayContaining(['fig_nguoi_me', 'fig_nam']));
    expect(of('give')).toContain('fig_nam');
    expect(of('hug').sort()).toEqual(['fig_nam', 'fig_nguoi_me']);
    expect(of('handshake')[0]).toBe('fig_lan');
    expect(of('comfort')).toEqual(['fig_nam']);
    expect(acts.find((a) => a.animation === 'comfort')?.lookAt).toContain('fig_minh');
    expect(acts.find((a) => a.animation === 'hug')?.emotion).toBe('sad');
  });

  it('không nhầm "ôm mặt", "tôm" thành ôm nhau', () => {
    expect(detectInteraction('Cô ôm mặt khóc.')).toBeUndefined();
    expect(detectInteraction('Mẹ nấu canh tôm cho con.')).toBeUndefined();
    expect(detectInteraction('Hai chị em ôm nhau.')?.kind).toBe('hug');
  });

  it('người nghe cùng phe bị trách thì buồn, được khen thì vui', () => {
    expect(listenerReaction('Sao con về muộn thế hả?', true).emotion).toBe('sad');
    expect(listenerReaction('Mẹ thương con lắm.', true)).toEqual({ animation: 'nod', emotion: 'happy' });
  });
});
