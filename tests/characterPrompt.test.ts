import { describe, expect, it } from 'vitest';
import {
  buildCharacterAiPrompt,
  CHARACTER_PROMPT_EXAMPLES,
  DEFAULT_CHARACTER_PROMPT_TEMPLATE,
  exportCharacterToPrompt,
  parseCharacterFromPrompt,
} from '../shared/utils/characterPrompt.js';

describe('Character Prompt Parser & Generator', () => {
  it('parses DEFAULT_CHARACTER_PROMPT_TEMPLATE accurately', () => {
    const res = parseCharacterFromPrompt(DEFAULT_CHARACTER_PROMPT_TEMPLATE);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.character.name).toBe('Minh Anh');
      expect(res.character.gender).toBe('female');
      expect(res.character.outfit).toBe('ao_dai_the');
      expect(res.character.outfitColor).toBe('#1e3a8a');
      expect(res.character.outfitAccentColor).toBe('#d97706');
      expect(res.character.headwear).toBe('none');
      expect(res.character.hairStyle).toBe('long');
      expect(res.character.glasses).toBe(true);
      expect(res.character.cheekBlush).toBe(true);
      expect(res.character.beard).toBe('none');
      expect(res.character.voiceId).toBe('vi-VN-HoaiMyNeural');
      expect(res.character.voiceRate).toBe(1.05);
    }
  });

  it('parses all built-in character prompt examples cleanly', () => {
    for (const ex of CHARACTER_PROMPT_EXAMPLES) {
      const res = parseCharacterFromPrompt(ex.prompt);
      expect(res.ok).toBe(true);
    }
  });

  it('parses freeform Vietnamese descriptions and negated accessories properly', () => {
    const res = parseCharacterFromPrompt(
      'Cô gái trẻ mặc áo hoodie đỏ đô, đội tai nghe tech, tóc đuôi ngựa, không đeo kính, không râu, giọng nữ nhanh 1.15x'
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.character.gender).toBe('female');
      expect(res.character.outfit).toBe('hoodie');
      expect(res.character.outfitColor).toBe('#991b1b');
      expect(res.character.headwear).toBe('tai_nghe');
      expect(res.character.hairStyle).toBe('ponytail');
      expect(res.character.glasses).toBe(false);
      expect(res.character.beard).toBe('none');
      expect(res.character.voiceRate).toBe(1.15);
    }
  });

  it('parses JSON wrapped in markdown fences and supports round-trip prompt export', () => {
    const rawJson = `\`\`\`json
    {
      "name": "Thám Tử Hùng",
      "role": "Điều tra bí ẩn",
      "gender": "male",
      "outfit": "vest",
      "headwear": "mu_tham_tu",
      "glasses": false,
      "beard": "mustache",
    }
    \`\`\``;
    const res = parseCharacterFromPrompt(rawJson);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.character.name).toBe('Thám Tử Hùng');
      expect(res.character.headwear).toBe('mu_tham_tu');
      expect(res.character.beard).toBe('mustache');

      const exported = exportCharacterToPrompt(res.character);
      const reparsed = parseCharacterFromPrompt(exported);
      expect(reparsed.ok).toBe(true);
      if (reparsed.ok) {
        expect(reparsed.character.name).toBe('Thám Tử Hùng');
        expect(reparsed.character.outfit).toBe('vest');
        expect(reparsed.character.headwear).toBe('mu_tham_tu');
        expect(reparsed.character.glasses).toBe(false);
      }
    }

    const aiPrompt = buildCharacterAiPrompt('Cụ đồ đeo kính');
    expect(aiPrompt).toContain('ao_dai_the');
    expect(aiPrompt).toContain('Cụ đồ đeo kính');
  });
});
