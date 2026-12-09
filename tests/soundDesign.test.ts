import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import {
  AMBIENCE_CATALOG,
  mixMasterAudioStereo,
  SFX_CATALOG,
  synthesizeAmbience,
  synthesizeBgmTimeline,
  synthesizeSfxSamples,
} from '../shared/audio/proceduralAudio';
import {
  buildSoundPlan,
  detectSceneAmbience,
  detectSceneMusicMood,
  expressiveProsody,
  MIN_MUSIC_SEGMENT_SEC,
  moodToPreset,
  sceneActionSfx,
} from '../shared/audio/soundDesign';
import { paceScene, PACING } from '../shared/utils/pacing';
import type { MovieProject, Scene } from '../shared/types';

const SR = 8000;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const finiteAndAudible = (x: Float32Array) => {
  let peak = 0;
  for (const v of x) {
    if (!Number.isFinite(v)) return false;
    peak = Math.max(peak, Math.abs(v));
  }
  return peak > 0.01 && peak <= 1;
};

function project(texts: string[], durs?: number[]): MovieProject {
  const p: MovieProject = clone(DEMO_PROJECTS.find((x) => x.niche === 'history')!);
  const tpl = p.scenes[0];
  p.bgm = 'gentle_folk';
  p.scenes = texts.map((text, i) => {
    const s: Scene = clone(tpl);
    s.id = `s${i}`;
    s.location = `Nơi ${i}`;
    s.duration = durs?.[i] ?? 20;
    s.dialogues = [{ id: `d${i}`, characterId: 'narrator', speakerName: '', text, startTime: 0.2, duration: s.duration - 1 }];
    s.actions = [];
    s.crowd = undefined;
    s.lights = undefined;
    s.timeOfDay = 'day';
    s.atmosphere = 'none';
    return s;
  });
  return p;
}

describe('âm thanh tổng hợp', () => {
  it('mọi tiếng động & tiếng nền đều có tiếng, không vỡ', () => {
    for (const s of SFX_CATALOG) {
      if (s.id === 'none') continue;
      expect(finiteAndAudible(synthesizeSfxSamples(s.id, SR)), s.id).toBe(true);
    }
    for (const a of AMBIENCE_CATALOG) expect(finiteAndAudible(synthesizeAmbience(a.id, 3, SR)), a.id).toBe(true);
  });

  it('tiếng nền theo chỉ số mẫu tuyệt đối (xem thử & xuất ra giống nhau)', () => {
    const whole = synthesizeAmbience('water', 2, SR, 0);
    const tail = synthesizeAmbience('water', 1, SR, 1);
    // Bộ lọc khởi động lại nên chỉ so phần sau vài mẫu đầu: cùng nguồn nhiễu → tương quan cao
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 400; i < tail.length; i++) {
      dot += whole[SR + i] * tail[i];
      na += whole[SR + i] ** 2;
      nb += tail[i] ** 2;
    }
    expect(dot / Math.sqrt(na * nb)).toBeGreaterThan(0.9);
  });

  it('nhạc nhiều đoạn chuyển mượt, không có khoảng câm ở chỗ nối', () => {
    const buf = synthesizeBgmTimeline(
      [
        { startSec: 0, endSec: 4, preset: 'gentle_folk', gain: 1 },
        { startSec: 4, endSec: 8, preset: 'emotional_piano', gain: 1 },
      ],
      8,
      SR
    );
    const rms = (a: number, b: number) => {
      let s = 0;
      for (let i = Math.floor(a * SR); i < Math.floor(b * SR); i++) s += buf[i] ** 2;
      return Math.sqrt(s / ((b - a) * SR));
    };
    expect(rms(3.5, 4.5)).toBeGreaterThan(0.01);
    expect(rms(6, 7)).toBeGreaterThan(0.01);
  });

  it('bộ trộn nhận nhạc theo đoạn + tiếng nền, không vượt ngưỡng', () => {
    const speech = new Float32Array(SR * 2).map((_, i) => Math.sin(i / 3) * 0.4);
    const out = mixMasterAudioStereo(
      6,
      'epic_history',
      0.5,
      [{ startSec: 1, samples: speech }],
      [{ startSec: 0.5, sfx: 'sword', gain: 1, pan: -0.5 }],
      SR,
      undefined,
      {
        bgmSegments: [
          { startSec: 0, endSec: 3, preset: 'epic_history', gain: 1.15 },
          { startSec: 3, endSec: 6, preset: 'mystery', gain: 1 },
        ],
        ambience: [{ startSec: 0, endSec: 6, kind: 'fire', gain: 0.2 }],
      }
    );
    expect(out.left.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true);
    // pan trái: kênh trái to hơn ở chỗ tiếng gươm
    let l = 0;
    let r = 0;
    for (let i = Math.floor(0.5 * SR); i < Math.floor(0.7 * SR); i++) {
      l += Math.abs(out.left[i]);
      r += Math.abs(out.right[i]);
    }
    expect(l).toBeGreaterThan(r);
  });
});

describe('thiết kế âm thanh theo cảm xúc', () => {
  it('nhận tâm trạng theo lời kể; người dùng chọn thì giữ', () => {
    const p = project([
      'Quân ta xung trận, tấn công thần tốc, đại phá quân giặc, chiến thắng vang dội.',
      'Ông đã hy sinh, ngã xuống trong đau thương, để lại nỗi mất mát lớn.',
      'Bí mật ít ai biết: hóa ra sự thật lại khác.',
      'Hôm nay trời đẹp.',
    ]);
    const moods = p.scenes.map((s, i) => detectSceneMusicMood(s, i));
    expect(moods).toEqual(['epic', 'sad', 'mystery', 'calm']);
    p.scenes[3].musicMood = 'silence';
    expect(detectSceneMusicMood(p.scenes[3], 3)).toBe('silence');
    expect(moodToPreset(p, 'epic')).toBe('epic_history');
    expect(moodToPreset(p, 'sad')).toBe('emotional_piano');
    expect(moodToPreset(p, 'calm')).toBe('gentle_folk');
    expect(moodToPreset({ ...p, bgm: 'none' }, 'epic')).toBe('none');
  });

  it('đoạn nhạc ngắn được gộp, nhạc không nhảy liên tục', () => {
    const p = project(['Bí mật ít ai biết, hóa ra sự thật.', 'Ông hy sinh trong đau thương, mất mát.', 'Bí mật ít ai biết, hóa ra sự thật.'], [20, 4, 20]);
    const plan = buildSoundPlan(p);
    expect(plan.bgmSegments).toHaveLength(1);
    expect(plan.bgmSegments.every((s) => s.endSec - s.startSec >= MIN_MUSIC_SEGMENT_SEC)).toBe(true);
    p.soundDesign = { adaptiveMusic: false };
    expect(buildSoundPlan(p).bgmSegments.map((s) => s.preset)).toEqual(['gentle_folk']);
  });

  it('tiếng nền suy từ ánh sáng, quần chúng, bối cảnh, giờ', () => {
    const [s] = project(['Họ ngồi bên bờ sông.']).scenes;
    s.location = 'Bến sông Gián Khẩu';
    s.timeOfDay = 'night';
    s.backgroundId = 'cho_que';
    s.lights = [{ id: 'l', kind: 'fire', x: 0.3, y: 0.8 }];
    expect(detectSceneAmbience(s)).toEqual(['fire', 'water']);
    s.ambience = [];
    expect(detectSceneAmbience(s)).toEqual([]);
  });

  it('tiếng động theo hành động, không lặp ở phần nối tiếp', () => {
    const [s] = project(['x']).scenes;
    s.actors = [{ id: 'a', characterId: 'c', x: 0.2, y: 0.85, scale: 1, flipX: false, emotion: 'neutral', animation: 'idle' }];
    s.actions = [
      { id: 'w', actorId: 'a', animation: 'walk', emotion: 'neutral', startTime: 0, duration: 1.2, fromX: -0.15 },
      { id: 'r', actorId: 'a', animation: 'raise', emotion: 'angry', holding: 'sword', startTime: 3, duration: 1.5 },
      { id: 'b1', actorId: 'a', animation: 'bow', emotion: 'sad', startTime: 6, duration: 2 },
      { id: 'b2', actorId: 'a', animation: 'bow', emotion: 'sad', startTime: 8, duration: 2 },
    ];
    s.crowd = [{ id: 'g', characterId: 'linh_co', count: 4, x0: 0.5, x1: 0.9, y: 0.8, animation: 'celebrate', startTime: 1.5 }];
    const ev = sceneActionSfx(s).map((e) => e.sfx);
    expect(ev).toEqual(['footsteps', 'cheer', 'sword', 'boom']);
    const p = project(['x']);
    p.scenes[0] = s;
    p.soundDesign = { actionSfx: false, ambience: false };
    const plan = buildSoundPlan(p);
    expect(plan.sfx).toHaveLength(0);
    expect(plan.ambience).toHaveLength(0);
  });

  it('giọng diễn cảm theo tâm trạng; câu tự đặt nhịp thì không đổi', () => {
    const p = project(['Ông hy sinh trong đau thương, mất mát.', 'Quân ta xung trận, tấn công, đại phá, chiến thắng.']);
    const sad = expressiveProsody(p, 0, p.scenes[0].dialogues[0]);
    expect(sad.rateMul).toBeLessThan(1);
    expect(sad.pitchAdd).toBeLessThan(0);
    expect(expressiveProsody(p, 1, p.scenes[1].dialogues[0]).rateMul).toBeGreaterThan(1);
    const quote = { ...p.scenes[0].dialogues[0], characterId: 'tuong', text: 'Ta thà làm quỷ nước Nam!' };
    expect(expressiveProsody(p, 0, quote).rateMul).toBeLessThan(1);
    p.soundDesign = { expressiveVoice: false };
    expect(expressiveProsody(p, 0, p.scenes[0].dialogues[0])).toEqual({ rateMul: 1, pitchAdd: 0 });
  });

  it('lặng lâu hơn trước câu nói đanh thép của nhân vật', () => {
    const [s] = project(['x']).scenes;
    s.dialogues = [
      { id: 'a', characterId: 'narrator', speakerName: '', text: 'Ông đáp.', startTime: 0, duration: 1, audioDuration: 1 },
      { id: 'b', characterId: 'tuong', speakerName: '', text: 'Ta thà làm quỷ nước Nam!', startTime: 5, duration: 2, audioDuration: 2 },
    ];
    paceScene(s);
    expect(s.dialogues[1].startTime - (s.dialogues[0].startTime + 1)).toBeCloseTo(PACING.dramaticGap, 2);
  });
});
