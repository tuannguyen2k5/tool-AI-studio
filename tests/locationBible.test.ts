import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import {
  adoptCustomBackgroundsForLocations,
  planLocations,
  scoreBackgroundsForLocation,
  setLocationBackground,
  weakLocations,
} from '../shared/director/locationBible';
import { diversifyProjectBackgrounds } from '../shared/utils/backgroundDiversifier';
import { runProjectQa } from '../shared/utils/qaChecker';
import type { MovieProject } from '../shared/types';

function historyProject(): MovieProject {
  const base = DEMO_PROJECTS.find((p) => p.niche === 'history')!;
  const p: MovieProject = JSON.parse(JSON.stringify(base));
  const tpl = p.scenes[0];
  const mk = (i: number, location: string, backgroundId: string, text: string) => ({
    ...JSON.parse(JSON.stringify(tpl)),
    id: `sc${i}`,
    title: `Trường đoạn ${i}`,
    location,
    backgroundId,
    dialogues: [{ id: `d${i}`, characterId: 'narrator', speakerName: 'Người kể', text, startTime: 0.2, duration: 6 }],
  });
  p.scenes = [
    mk(1, 'Gò Đống Đa, Thăng Long', 'thanh_co', 'Quân Tây Sơn ào lên gò, khói lửa mù mịt khắp trận địa.'),
    mk(2, 'Núi Bân, Phú Xuân', 'trieu_dinh', 'Nguyễn Huệ lên ngôi hoàng đế, đặt niên hiệu Quang Trung.'),
    mk(3, 'Gò Đống Đa, Thăng Long', 'chien_truong', 'Trận đánh kết thúc khi mặt trời vừa lên.'),
    mk(4, 'Đèo Tam Điệp', 'chien_truong', 'Đại quân hội tụ nơi núi non hiểm trở.'),
  ];
  delete p.locations;
  return p;
}

describe('sổ địa điểm', () => {
  it('chấm điểm theo tên địa điểm: gò → chiến trường, đèo → núi rừng', () => {
    expect(scoreBackgroundsForLocation('history', 'Gò Đống Đa, Thăng Long', '', '')[0].id).toBe('chien_truong');
    expect(scoreBackgroundsForLocation('history', 'Đèo Tam Điệp', '', '')[0].id).toBe('thien_nhien_nui_rung');
  });

  it('một địa điểm một bối cảnh; sửa lựa chọn lệch rõ, giữ lựa chọn hợp lý của AI', () => {
    const p = historyProject();
    const r = planLocations(p);
    const sc = r.project.scenes;
    expect(sc[0].backgroundId).toBe('chien_truong');
    expect(sc[2].backgroundId).toBe(sc[0].backgroundId);
    expect(sc[1].backgroundId).toBe('trieu_dinh');
    expect(sc[3].backgroundId).toBe('thien_nhien_nui_rung');
    expect(r.locations).toHaveLength(3);
    expect(r.changedScenes).toBeGreaterThan(0);
    expect(p.scenes[0].backgroundId).toBe('thanh_co'); // không sửa đầu vào
  });

  it('lựa chọn của người dùng không bị ghi đè khi khớp lại', () => {
    const p = planLocations(historyProject()).project;
    const key = p.locations![0].key;
    setLocationBackground(p, key, 'lang_que');
    expect(p.locations![0].source).toBe('user');
    const again = planLocations(p).project;
    expect(again.scenes[0].backgroundId).toBe('lang_que');
    expect(again.scenes[2].backgroundId).toBe('lang_que');
  });

  it('địa điểm khớp kém được liệt kê, bối cảnh AI vẽ được dùng chung cho cả địa điểm', () => {
    const p = historyProject();
    p.scenes[1].location = 'Xứ sở kỳ lạ';
    p.scenes[1].title = 'Một nơi xa';
    p.scenes[1].dialogues[0].text = 'Chuyện kể rằng ở đó có nhiều điều lạ.';
    const planned = planLocations(p).project;
    const weak = weakLocations(planned);
    expect(weak.map((w) => w.name)).toContain('Xứ sở kỳ lạ');

    // AI vẽ riêng cho trường đoạn 1 (Gò Đống Đa) → trường đoạn 3 cùng địa điểm dùng theo
    planned.customBackgrounds = { ai_bg_go: { id: 'ai_bg_go', name: 'Gò Đống Đa', layers: [] } as any };
    planned.scenes[0].backgroundId = 'ai_bg_go';
    expect(adoptCustomBackgroundsForLocations(planned, ['sc1'])).toBe(1);
    expect(planned.scenes[2].backgroundId).toBe('ai_bg_go');
    expect(planned.locations!.find((l) => l.backgroundId === 'ai_bg_go')?.source).toBe('custom');
  });

  it('bộ đa dạng hóa tôn trọng bối cảnh đã lập theo địa điểm', () => {
    const planned = planLocations(historyProject()).project;
    const out = diversifyProjectBackgrounds(planned);
    expect(out.scenes.map((s) => s.backgroundId)).toEqual(planned.scenes.map((s) => s.backgroundId));
  });

  it('QA cảnh báo địa điểm lệch bối cảnh và địa điểm khớp kém', () => {
    const p = historyProject();
    const codes = runProjectQa(p).map((i) => i.code);
    expect(codes).toContain('LOCATION_INCONSISTENT');
    const planned = planLocations(p).project;
    expect(runProjectQa(planned).map((i) => i.code)).not.toContain('LOCATION_INCONSISTENT');
    planned.scenes[1].location = 'Xứ sở kỳ lạ';
    planned.scenes[1].title = 'Một nơi xa';
    planned.scenes[1].dialogues[0].text = 'Chuyện kể rằng ở đó có nhiều điều lạ.';
    const re = planLocations(planned).project;
    expect(runProjectQa(re).map((i) => i.code)).toContain('LOCATION_WEAK_MATCH');
  });
});
