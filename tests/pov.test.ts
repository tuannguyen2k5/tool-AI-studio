import { describe, expect, it } from 'vitest';
import { createCanvas } from '@napi-rs/canvas';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { directProject, povItemFor } from '../shared/director/autoDirector';
import { attachPov, planSceneCast, findNarratorId } from '../shared/director/storyCast';
import { analyzeScene } from '../shared/director/scriptAnalyzer';
import { CHARACTER_PRESETS } from '../shared/engine/characters';
import { renderMovieFrame, activePovShot } from '../shared/engine/renderFrame';
import { getSceneBounds } from '../shared/engine/timeline';
import { povRules, repairAndValidateProjectJson } from '../shared/utils/promptBuilder';
import type { CharacterDef, MovieProject, Scene } from '../shared/types';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const preset = (id: string) => CHARACTER_PRESETS.find((p) => p.id === id)!;

function povProject(scenes: { text: string; rewind?: string }[]): MovieProject {
  const p: MovieProject = clone(DEMO_PROJECTS.find((x) => x.niche === 'history')!);
  const mc: CharacterDef = { ...preset('mc_dan_chuyen') };
  const tbt: CharacterDef = { ...preset('tuong_quan'), name: 'Trần Hưng Đạo', role: 'Quốc công tiết chế', side: 'ally' };
  const th: CharacterDef = { ...preset('tuong_nha_thanh'), id: 'thoat_hoan', name: 'Thoát Hoan', role: 'thái tử Nguyên', side: 'enemy' };
  p.characters = [mc, tbt, th];
  p.director = undefined;
  const tpl = p.scenes[0];
  p.scenes = scenes.map((s, i) => {
    const sc: Scene = clone(tpl);
    sc.id = `s${i}`;
    sc.location = i === 0 ? 'Sông Bạch Đằng' : 'Lều chỉ huy quân Nguyên';
    sc.actors = [];
    sc.actions = [];
    sc.texts = [];
    sc.props = [];
    sc.crowd = undefined;
    sc.lights = undefined;
    const dur = Math.max(4, s.text.split(/\s+/).length / 2.5);
    sc.dialogues = [{ id: `d${i}`, characterId: 'mc_dan_chuyen', speakerName: 'Người kể', text: s.text, startTime: 0.2, duration: dur }];
    sc.duration = dur + 0.6;
    if (s.rewind) sc.rewindLabel = s.rewind;
    return sc;
  });
  return p;
}

describe('POV nhập vai', () => {
  it('attachPov tìm nhân vật theo tên, chưa có thì tạo nhân vật mới', () => {
    const p = povProject([{ text: 'Bạn là Thoát Hoan.' }]);
    expect(attachPov(p, { name: 'Thoát Hoan' }).pov?.characterId).toBe('thoat_hoan');
    const q = attachPov(p, { name: 'Ô Mã Nhi' });
    const hero = q.characters.find((c) => c.id === q.pov?.characterId)!;
    expect(hero.name).toBe('Ô Mã Nhi');
    expect(hero.side).toBe('enemy');
    expect(attachPov(q, { name: '' }).pov).toBeUndefined();
  });

  it('nhân vật nhập vai luôn có mặt, "bạn" trong lời kể là họ chứ không phải khán giả', () => {
    const p = attachPov(povProject([{ text: 'Bạn có tám vạn quân trong tay. Bạn nhìn ra bờ sông và thấy lạnh gáy.' }]), { name: 'Thoát Hoan' });
    const sc = p.scenes[0];
    const plan = planSceneCast(p, sc, analyzeScene(sc, 0).beats, findNarratorId(p), []);
    expect(plan.members[0]).toBe('thoat_hoan');
    expect(plan.beats.every((b) => b.cast.includes('thoat_hoan'))).toBe(true);
  });

  it('Đạo diễn dựng góc tay cầm, sau lưng, bảng thông số và tua lại', () => {
    const p = attachPov(
      povProject([
        { text: 'Bạn là Thoát Hoan, đang trốn trong ống đồng. Bên ngoài, quân Đại Việt reo hò.' },
        {
          text: 'Bạn cầm chiếc ấn vàng của Hốt Tất Liệt trao cho. Trong tay bạn có tám vạn quân. Trần Hưng Đạo đứng đối diện bạn và cười lạnh.',
          rewind: '3 năm trước',
        },
      ]),
      { name: 'Thoát Hoan' }
    );
    const { project } = directProject(p);
    const s1 = project.scenes[1];
    expect(s1.transition).toBe('rewind');
    expect(s1.texts.some((t) => t.text === '3 NĂM TRƯỚC')).toBe(true);
    const hands = s1.shots!.find((s) => s.pov === 'hands');
    expect(hands?.heroItem).toBe('seal');
    expect(hands?.heroActorId).toContain('thoat_hoan');
    expect(s1.texts.some((t) => t.style === 'hud' && t.text.includes('|'))).toBe(true);
  });

  it('nhận đồ vật trong câu để chuyển sang góc nhìn thứ nhất', () => {
    expect(povItemFor('Bạn mở tấm bản đồ ra')).toBe('map');
    expect(povItemFor('Bạn đọc bức thư của vua')).toBe('scroll');
    expect(povItemFor('Bạn rút kiếm')).toBe('sword');
    expect(povItemFor('Ấn tượng đầu tiên')).toBeUndefined();
  });

  it('khung hình POV vẽ được (tay cầm, sau lưng, tua lại, bảng thông số)', () => {
    const p = attachPov(
      povProject([
        { text: 'Bạn là Thoát Hoan. Trần Hưng Đạo đứng trước mặt bạn.' },
        { text: 'Bạn cầm chiếc ấn vàng. Trong tay bạn có tám vạn quân.', rewind: '3 năm trước' },
      ]),
      { name: 'Thoát Hoan' }
    );
    const { project } = directProject(p);
    const canvas = createCanvas(480, 270);
    const ctx = canvas.getContext('2d') as any;
    const s1 = project.scenes[1];
    const start = getSceneBounds(project)[1].startSec;
    // Giữa chuyển cảnh tua lại
    expect(() => renderMovieFrame(ctx, project, start + 0.4, { width: 480, height: 270 })).not.toThrow();
    for (const shot of s1.shots ?? []) {
      expect(() => renderMovieFrame(ctx, project, start + shot.startTime + shot.duration / 2, { width: 480, height: 270 })).not.toThrow();
      if (shot.pov) expect(activePovShot(s1, shot.startTime + 0.1)?.pov).toBe(shot.pov);
    }
  });

  it('lời nhắc POV + giữ nhãn tua lại khi đọc JSON', () => {
    expect(povRules({ name: 'Thoát Hoan', coldOpen: true })).toContain('rewindLabel');
    expect(povRules(undefined)).toBe('');
    const json = JSON.stringify({
      title: 'x',
      scenes: [{ id: 'a', dialogues: [{ characterId: 'narrator', text: 'Bạn là ai?' }], rewindLabel: '3 năm trước' }],
    });
    const r = repairAndValidateProjectJson(json);
    expect(r.ok && r.project.scenes[0].rewindLabel).toBe('3 năm trước');
  });
});
