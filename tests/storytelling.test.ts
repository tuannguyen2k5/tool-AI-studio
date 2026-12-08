import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { directProject } from '../shared/director/autoDirector';
import { diversifyProjectBackgrounds } from '../shared/utils/backgroundDiversifier';
import { unjustifiedRepeatRatio } from '../shared/utils/location';
import { applyScriptEdits, isSafeRewrite } from '../shared/utils/scriptEditor';
import { buildDuckingEnvelope, DUCK_BRIDGE_GAP_SEC } from '../shared/audio/proceduralAudio';
import type { MovieProject } from '../shared/types';

const clone = (): MovieProject => JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));

function setText(p: MovieProject, i: number, text: string) {
  const sc = p.scenes[i];
  sc.dialogues = [{ id: `d${i}`, characterId: 'narrator', speakerName: 'Người kể', text, startTime: 0.2, duration: 6 }];
  sc.duration = 7;
}

describe('chuyển cảnh theo ý nghĩa', () => {
  it('cùng địa điểm cắt thẳng, nhảy thời gian tối dần, đổi địa điểm không dùng wipe/iris', () => {
    const p = clone();
    p.scenes = p.scenes.slice(0, 4);
    setText(p, 0, 'Kinh thành Thăng Long xôn xao từ sáng sớm vì tin dữ.');
    setText(p, 1, 'Trong điện, các quan im lặng nhìn nhau đầy lo lắng.');
    setText(p, 2, 'Ba năm sau, mọi chuyện đã hoàn toàn khác hẳn trước kia.');
    setText(p, 3, 'Ngoài chợ quê, người dân bàn tán rôm rả về chuyện tiền giấy.');
    p.scenes[0].location = 'Điện Kính Thiên';
    p.scenes[1].location = 'điện kính thiên';
    p.scenes[2].location = 'Điện Kính Thiên';
    p.scenes[3].location = 'Chợ quê';
    p.scenes[1].backgroundId = p.scenes[0].backgroundId;
    const out = directProject(p, { intensity: 'balanced' }).project;
    expect(out.scenes[1].transition).toBe('cut');
    expect(out.scenes[2].transition).toBe('fade-black');
    expect(['wipe-left', 'iris-in', 'curtain', 'glitch']).not.toContain(out.scenes[3].transition);
    expect(out.scenes[3].transition).not.toBe('cut');
  });
});

describe('bối cảnh theo địa điểm', () => {
  it('cảnh liền nhau cùng địa điểm giữ nguyên bối cảnh, không bị ép đổi', () => {
    const p = clone();
    p.scenes.forEach((s, i) => (s.location = i < 3 ? 'Triều đình nhà Hồ' : `Nơi ${i}`));
    const out = diversifyProjectBackgrounds(p);
    expect(out.scenes[1].backgroundId).toBe(out.scenes[0].backgroundId);
    expect(out.scenes[2].backgroundId).toBe(out.scenes[0].backgroundId);
    expect(unjustifiedRepeatRatio(out)).toBe(0);
  });
});

describe('biên tập viên AI', () => {
  it('giữ dữ kiện: loại bản sửa mất năm hoặc ngắn đi', () => {
    expect(isSafeRewrite('Năm 1396 Hồ Quý Ly phát hành tiền giấy.', 'Mùa xuân năm 1396, Hồ Quý Ly cho phát hành tiền giấy lần đầu.')).toBe(true);
    expect(isSafeRewrite('Năm 1396 Hồ Quý Ly phát hành tiền giấy.', 'Mùa xuân năm ấy, Hồ Quý Ly cho phát hành tiền giấy lần đầu.')).toBe(false);
    expect(isSafeRewrite('Một câu khá dài có nhiều chữ để kể chuyện cho người xem.', 'Ngắn quá.')).toBe(false);
  });

  it('áp bản sửa, xóa giọng cũ, bỏ qua câu tự thu âm', () => {
    const p = clone();
    const d0 = p.scenes[0].dialogues[0];
    d0.audioHash = 'x';
    d0.audioDuration = 3;
    const d1 = p.scenes[1].dialogues[0];
    d1.voiceSource = 'recorded';
    const raw = JSON.stringify({
      score: 6,
      notes: ['Đoạn mở còn rời'],
      edits: [
        { id: d0.id, text: `${d0.text} Và đó mới chỉ là khởi đầu của một câu chuyện dài.` },
        { id: d1.id, text: `${d1.text} Thêm chữ.` },
      ],
    });
    const r = applyScriptEdits(p, raw);
    expect(r.changed).toBe(1);
    expect(r.score).toBe(6);
    const n0 = r.project.scenes[0].dialogues[0];
    expect(n0.text).toContain('khởi đầu');
    expect(n0.audioHash).toBeUndefined();
    expect(r.project.scenes[1].dialogues[0].text).toBe(d1.text);
    expect(p.scenes[0].dialogues[0].audioHash).toBe('x'); // bản gốc không bị đổi
  });
});

describe('nhạc nền nén mượt', () => {
  it('giữ nén qua khoảng nghỉ ngắn, nhả ra khi nghỉ dài', () => {
    const sr = 1000;
    const sec = (n: number) => ({ length: Math.round(n * sr) });
    const env = buildDuckingEnvelope(12 * sr, [
      { startSec: 1, samples: sec(2) },
      { startSec: 3 + DUCK_BRIDGE_GAP_SEC - 0.4, samples: sec(2) },
      { startSec: 10, samples: sec(1) },
    ], sr);
    const at = (t: number) => env[Math.round(t * sr)];
    expect(at(2)).toBeLessThan(0.3);
    expect(at(3 + (DUCK_BRIDGE_GAP_SEC - 0.4) / 2)).toBeLessThan(0.3); // khoảng nghỉ ngắn: vẫn nén
    expect(at(8.5)).toBeGreaterThan(0.85); // nghỉ dài: nhạc lên lại
  });
});

describe('phụ đề đoạn kể dài', () => {
  it('lật trang 2 dòng theo từ đang đọc', async () => {
    const { pickCaptionPage } = await import('../shared/engine/captions');
    const lines = ['một hai ba', 'bốn năm sáu', 'bảy tám chín', 'mười mười một'];
    const text = lines.join(' ');
    const timings = text.split(' ').map((w, i) => ({ word: w, startSec: i, endSec: i + 1 }));
    expect(pickCaptionPage(lines, text, text, 0.5, timings)).toEqual(lines.slice(0, 2));
    expect(pickCaptionPage(lines, text, text, 7.5, timings)).toEqual(lines.slice(2, 4));
    expect(pickCaptionPage(lines.slice(0, 3), text, text, 7.5, timings)).toEqual(lines.slice(0, 3));
  });
});
