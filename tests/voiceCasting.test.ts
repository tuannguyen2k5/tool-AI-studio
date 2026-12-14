import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { CHARACTER_PRESETS } from '../shared/engine/characters';
import { castProjectVoices, dialogueVoiceOverride, PITCH_GAP, resolveDialogueVoice } from '../shared/audio/voiceCasting';
import type { CharacterDef, DialogueClip, MovieProject } from '../shared/types';

const male = CHARACTER_PRESETS.find((c) => c.gender === 'male' && c.voiceId === 'vi-VN-NamMinhNeural')!;
const female = CHARACTER_PRESETS.find((c) => c.gender === 'female')!;

function line(characterId: string, text = 'Câu nói.'): DialogueClip {
  return { id: `d_${characterId}_${Math.random()}`, characterId, speakerName: characterId, text, startTime: 0, duration: 2 };
}

function project(chars: CharacterDef[], speakers: string[]): MovieProject {
  const base = structuredClone(DEMO_PROJECTS[0]);
  base.characters = chars;
  base.narratorVoice = 'vi-VN-NamMinhNeural';
  base.narratorRate = 1;
  base.scenes = [{ ...base.scenes[0], dialogues: [line('narrator', 'Ngày xưa…'), ...speakers.map((s) => line(s))] }];
  return base;
}

describe('Phân vai giọng', () => {
  it('người dẫn và 6 nhân vật nam cùng giọng gốc đều nghe khác nhau', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const chars = ids.map((id) => ({ ...male, id, name: id, voicePitch: 0 }));
    const cast = castProjectVoices(project(chars, ids));
    const profs = ['narrator', ...ids].map((k) => cast[k]);
    for (let i = 0; i < profs.length; i++)
      for (let j = i + 1; j < profs.length; j++) {
        const same = profs[i].voiceId === profs[j].voiceId;
        if (same) expect(Math.abs(profs[i].pitch - profs[j].pitch)).toBeGreaterThanOrEqual(PITCH_GAP);
      }
  });

  it('nhân vật nữ được giọng nữ, giọng đã khác hẳn thì giữ nguyên', () => {
    const f = { ...female, id: 'f', name: 'Cô', voiceId: 'vi-VN-NamMinhNeural', voicePitch: 2, age: 'adult' as const };
    const cast = castProjectVoices(project([f], ['f']));
    expect(cast.f.voiceId).toBe('vi-VN-HoaiMyNeural');
    expect(cast.f.pitch).toBe(2);
  });

  it('OpenAI: mỗi nhân vật một giọng thật, không trùng người dẫn', () => {
    const chars = ['a', 'b'].map((id) => ({ ...male, id, name: id }));
    const cast = castProjectVoices(project(chars, ['a', 'b']), { provider: 'openai', openaiNarratorVoice: 'onyx' });
    expect(cast.narrator.voiceId).toBe('onyx');
    expect(new Set([cast.narrator.voiceId, cast.a.voiceId, cast.b.voiceId]).size).toBe(3);
  });

  it('nhiều nhân vật cùng giới + bật đa ngôn ngữ → mượn giọng đa ngôn ngữ khi hết chỗ', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const chars = ids.map((id) => ({ ...male, id, name: id, voicePitch: 0 }));
    const p = project(chars, ids);
    p.voiceCast = { multilingual: true };
    const cast = castProjectVoices(p);
    expect(ids.some((id) => /Multilingual/.test(cast[id].voiceId))).toBe(true);
  });

  it('giọng app tự ghi sau khi tạo giọng không bị coi là người dùng đặt', () => {
    const auto: DialogueClip = { ...line('a'), voiceId: 'vi-VN-NamMinhNeural', pitch: -4, rate: 1, audioHash: 'h', voiceAuto: true };
    expect(dialogueVoiceOverride(auto)).toEqual({});
    const legacy: DialogueClip = { ...auto, voiceAuto: undefined };
    expect(dialogueVoiceOverride(legacy)).toEqual({});
    const mine: DialogueClip = { ...line('a'), voiceId: 'en-US-AvaMultilingualNeural' };
    const p = project([{ ...male, id: 'a', name: 'a' }], ['a']);
    expect(resolveDialogueVoice(p, mine).voiceId).toBe('en-US-AvaMultilingualNeural');
  });
});
