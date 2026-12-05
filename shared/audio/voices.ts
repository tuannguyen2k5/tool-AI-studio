/**
 * Danh mục giọng Edge Neural TTS (miễn phí). Tiếng Việt chỉ có 2 giọng gốc;
 * các giọng "Đa ngôn ngữ" (Multilingual) đọc được cả tiếng Việt nhưng có chút âm sắc nước ngoài —
 * hợp nhân vật người nước ngoài, robot, AI, hoặc kênh song ngữ.
 */
export interface VoiceOption {
  id: string;
  name: string;
  /** vi / en: ngôn ngữ chính; multi: đọc được nhiều ngôn ngữ (gồm tiếng Việt) */
  lang: 'vi' | 'en' | 'multi';
  gender: 'male' | 'female';
  group: string;
}

export const VOICE_CATALOG: VoiceOption[] = [
  { id: 'vi-VN-NamMinhNeural', name: 'Nam Minh — nam, ấm', lang: 'vi', gender: 'male', group: 'Tiếng Việt' },
  { id: 'vi-VN-HoaiMyNeural', name: 'Hoài My — nữ, trong', lang: 'vi', gender: 'female', group: 'Tiếng Việt' },

  { id: 'en-US-AndrewMultilingualNeural', name: 'Andrew — nam, kể chuyện', lang: 'multi', gender: 'male', group: 'Đa ngôn ngữ (đọc được tiếng Việt)' },
  { id: 'en-US-BrianMultilingualNeural', name: 'Brian — nam, trẻ trung', lang: 'multi', gender: 'male', group: 'Đa ngôn ngữ (đọc được tiếng Việt)' },
  { id: 'en-US-AvaMultilingualNeural', name: 'Ava — nữ, tươi sáng', lang: 'multi', gender: 'female', group: 'Đa ngôn ngữ (đọc được tiếng Việt)' },
  { id: 'en-US-EmmaMultilingualNeural', name: 'Emma — nữ, dịu', lang: 'multi', gender: 'female', group: 'Đa ngôn ngữ (đọc được tiếng Việt)' },
  { id: 'en-AU-WilliamMultilingualNeural', name: 'William — nam, giọng Úc', lang: 'multi', gender: 'male', group: 'Đa ngôn ngữ (đọc được tiếng Việt)' },

  { id: 'en-US-AndrewNeural', name: 'Andrew — warm narrator', lang: 'en', gender: 'male', group: 'English' },
  { id: 'en-US-GuyNeural', name: 'Guy — male', lang: 'en', gender: 'male', group: 'English' },
  { id: 'en-US-BrianNeural', name: 'Brian — casual male', lang: 'en', gender: 'male', group: 'English' },
  { id: 'en-US-AriaNeural', name: 'Aria — female', lang: 'en', gender: 'female', group: 'English' },
  { id: 'en-US-JennyNeural', name: 'Jenny — friendly female', lang: 'en', gender: 'female', group: 'English' },
  { id: 'en-US-EmmaNeural', name: 'Emma — cheerful female', lang: 'en', gender: 'female', group: 'English' },
  { id: 'en-GB-RyanNeural', name: 'Ryan — British male', lang: 'en', gender: 'male', group: 'English' },
  { id: 'en-GB-SoniaNeural', name: 'Sonia — British female', lang: 'en', gender: 'female', group: 'English' },
];

export function getVoice(id: string): VoiceOption | undefined {
  return VOICE_CATALOG.find((v) => v.id === id);
}

export function voiceLabel(id: string): string {
  const v = getVoice(id);
  return v ? `${v.name} (${v.group})` : id;
}

export function groupVoices(): { group: string; voices: VoiceOption[] }[] {
  const groups: { group: string; voices: VoiceOption[] }[] = [];
  for (const v of VOICE_CATALOG) {
    let g = groups.find((x) => x.group === v.group);
    if (!g) groups.push((g = { group: v.group, voices: [] }));
    g.voices.push(v);
  }
  return groups;
}
