import type {
  CharacterDef,
  HairStyleId,
  HeadwearId,
  OutfitId,
} from '../types.js';
import { CHARACTER_PRESETS } from '../engine/characters.js';
import { extractJsonBlock } from './promptBuilder.js';

export const DEFAULT_CHARACTER_PROMPT_TEMPLATE = `Tên: Minh Anh
Vai trò: MC kể chuyện lịch sử & kiến thức
Giới tính: Nữ
Trang phục: Áo dài the
Màu áo: Xanh navy
Điểm nhấn: Vàng đồng
Mũ / Nón: Không đội mũ
Kiểu tóc: Tóc dài
Màu tóc: Nâu hạt dẻ
Màu da: Sáng tự nhiên
Phụ kiện: Đeo kính, má hồng, không râu
Giọng đọc: Nữ tiếng Việt, tốc độ 1.05x, cao độ 0Hz`;

export const CHARACTER_PROMPT_EXAMPLES: { label: string; prompt: string }[] = [
  {
    label: 'MC Nữ Kiến Thức',
    prompt: DEFAULT_CHARACTER_PROMPT_TEMPLATE,
  },
  {
    label: 'Ông Giáo Sử Học',
    prompt: `Tên: Cụ Đồ Nam
Vai trò: Học giả & người kể chuyện sử Việt
Giới tính: Nam
Trang phục: Áo dài the
Màu áo: Nâu đất
Điểm nhấn: Vàng đồng
Mũ / Nón: Khăn xếp
Kiểu tóc: Búi tóc sau
Màu tóc: Bạc
Màu da: Tự nhiên
Phụ kiện: Đeo kính, râu dài, không má hồng
Giọng đọc: Nam tiếng Việt, tốc độ 0.95x, cao độ -6Hz`,
  },
  {
    label: 'CEO Tài Chính',
    prompt: `Tên: Alex Trần
Vai trò: Chuyên gia Tài chính & Chiến lược
Giới tính: Nam
Trang phục: Áo Vest
Màu áo: Xanh đậm
Điểm nhấn: Vàng gold
Mũ / Nón: Không đội mũ
Kiểu tóc: Rẽ ngôi lịch lãm
Màu tóc: Đen
Màu da: Sáng tự nhiên
Phụ kiện: Đeo kính, ria mép, không má hồng
Giọng đọc: Nam tiếng Việt, tốc độ 1.05x, cao độ -3Hz`,
  },
  {
    label: 'Trợ Lý Robot AI',
    prompt: `Tên: Nova AI
Vai trò: Trợ lý công nghệ tương lai
Giới tính: Robot
Trang phục: Thân Robot AI
Màu áo: Xanh cyan
Điểm nhấn: Tím neon
Mũ / Nón: Tai nghe Tech
Kiểu tóc: Đầu trọc
Màu tóc: Bạc
Màu da: Kim loại
Phụ kiện: Không kính, không râu, má hồng
Giọng đọc: Nữ tiếng Việt, tốc độ 1.1x, cao độ +4Hz`,
  },
];

const VALID_OUTFITS: OutfitId[] = [
  'ao_ba_ba',
  'long_bao',
  'ao_quan',
  'ao_giap',
  'ao_dai_the',
  'vest',
  'blouse',
  'hoodie',
  'toga',
  'robot_body',
  'casual',
];

const VALID_HEADWEAR: HeadwearId[] = [
  'none',
  'non_la',
  'mu_vua',
  'mu_quan',
  'khan_xep',
  'mu_linh',
  'vong_nguyet_que',
  'mu_phi_hanh_gia',
  'mu_tham_tu',
  'tai_nghe',
  'mu_tuong',
  'mu_thanh',
  'khan_vanh',
  'mu_su_than',
];

const VALID_HAIRSTYLES: HairStyleId[] = [
  'short',
  'side_part',
  'bun_old',
  'long',
  'bob',
  'spiky',
  'bald',
  'ponytail',
];

const VALID_BEARDS: CharacterDef['beard'][] = ['none', 'mustache', 'goatee', 'full'];

const OUTFIT_LABELS: Record<OutfitId, string> = {
  ao_ba_ba: 'Áo bà ba',
  long_bao: 'Long bào',
  ao_quan: 'Áo quan triều đình',
  ao_giap: 'Áo giáp chiến binh',
  ao_dai_the: 'Áo dài the',
  vest: 'Áo Vest',
  blouse: 'Áo Blouse',
  hoodie: 'Áo Hoodie',
  toga: 'Áo Toga cổ đại',
  robot_body: 'Thân Robot AI',
  casual: 'Đồ thường ngày',
};

const HEADWEAR_LABELS: Record<HeadwearId, string> = {
  none: 'Không đội mũ',
  non_la: 'Nón lá',
  mu_vua: 'Mũ bình thiên (Vua)',
  mu_quan: 'Mũ cánh chuồn (Quan)',
  khan_xep: 'Khăn xếp',
  mu_linh: 'Mũ lính cổ',
  vong_nguyet_que: 'Vòng nguyệt quế',
  mu_phi_hanh_gia: 'Mũ phi hành gia',
  mu_tham_tu: 'Mũ thám tử',
  tai_nghe: 'Tai nghe Tech',
  mu_tuong: 'Mũ trụ tướng quân (có chỏm lông)',
  mu_thanh: 'Mũ quan/lính nhà Thanh (chỏm đỏ)',
  khan_vanh: 'Khăn vấn / khăn vành phụ nữ',
  mu_su_than: 'Mũ sứ thần',
};

const HAIRSTYLE_LABELS: Record<HairStyleId, string> = {
  short: 'Tóc ngắn gọn',
  side_part: 'Rẽ ngôi lịch lãm',
  bun_old: 'Búi tóc sau',
  long: 'Tóc dài',
  bob: 'Tóc ngắn ngang vai',
  spiky: 'Tóc dựng năng động',
  bald: 'Đầu trọc',
  ponytail: 'Tóc đuôi ngựa',
};

const COLOR_MAP: { keywords: string[]; hex: string }[] = [
  { keywords: ['xanh navy', 'navy', 'xanh đậm', 'xanh than'], hex: '#1e3a8a' },
  { keywords: ['xanh cyan', 'cyan', 'xanh ngọc', 'ngọc lam'], hex: '#06b6d4' },
  { keywords: ['xanh lá', 'xanh rêu', 'rêu', 'lục', 'green'], hex: '#15803d' },
  { keywords: ['xanh dương', 'xanh da trời', 'xanh lam', 'blue', 'xanh'], hex: '#2563eb' },
  { keywords: ['đỏ đô', 'đỏ thẫm', 'rượu vang', 'crimson'], hex: '#991b1b' },
  { keywords: ['đỏ', 'red'], hex: '#dc2626' },
  { keywords: ['vàng đồng', 'vàng gold', 'đồng', 'gold'], hex: '#d97706' },
  { keywords: ['vàng', 'yellow'], hex: '#eab308' },
  { keywords: ['cam', 'orange'], hex: '#ea580c' },
  { keywords: ['tím neon', 'tím sáng'], hex: '#a855f7' },
  { keywords: ['tím', 'purple', 'violet'], hex: '#7c3aed' },
  { keywords: ['hồng', 'pink'], hex: '#ec4899' },
  { keywords: ['nâu hạt dẻ', 'hạt dẻ'], hex: '#5c3a21' },
  { keywords: ['nâu đất', 'nâu sẫm', 'nâu', 'brown'], hex: '#78350f' },
  { keywords: ['bạc', 'silver', 'trắng bạc'], hex: '#cbd5e1' },
  { keywords: ['kem', 'be', 'beige'], hex: '#f5e6c8' },
  { keywords: ['trắng', 'white'], hex: '#f8fafc' },
  { keywords: ['xám', 'ghi', 'gray', 'grey'], hex: '#475569' },
  { keywords: ['đen', 'black'], hex: '#1e1b18' },
];

function slugifyId(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  return `char_${normalized || 'custom'}_${Date.now().toString(36).slice(-4)}`;
}

function isValidHex(c: unknown): c is string {
  return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c.trim());
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function mapColorName(text: string, fallback: string): string {
  const hexMatch = text.match(/#[0-9a-f]{6}\b/i);
  if (hexMatch) return hexMatch[0].toLowerCase();
  const lower = text.toLowerCase();
  for (const entry of COLOR_MAP) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.hex;
    }
  }
  return fallback;
}

function mapSkinColor(text: string, gender: CharacterDef['gender'], fallback: string): string {
  const hexMatch = text.match(/#[0-9a-f]{6}\b/i);
  if (hexMatch) return hexMatch[0].toLowerCase();
  const lower = text.toLowerCase();
  if (gender === 'robot' || /kim loại|robot|bạc|xám|xanh cyan/.test(lower)) return '#cbd5e1';
  if (/ngăm|bánh mật|nâu|rám nắng/.test(lower)) return '#c68658';
  if (/sáng|trắng|hồng hào/.test(lower)) return '#f6d0b1';
  if (/tự nhiên|trung bình|vàng/.test(lower)) return '#f1c2a0';
  return fallback;
}

export function normalizeCharacterDef(
  raw: Partial<CharacterDef>,
  fallbackBase: CharacterDef = CHARACTER_PRESETS.find((c) => c.id === 'mc_dan_chuyen') ??
    CHARACTER_PRESETS[0]
): CharacterDef {
  const gender: CharacterDef['gender'] =
    raw.gender === 'female' || raw.gender === 'robot' || raw.gender === 'male'
      ? raw.gender
      : fallbackBase.gender;

  const outfit: OutfitId = VALID_OUTFITS.includes(raw.outfit as OutfitId)
    ? (raw.outfit as OutfitId)
    : fallbackBase.outfit;

  const headwear: HeadwearId = VALID_HEADWEAR.includes(raw.headwear as HeadwearId)
    ? (raw.headwear as HeadwearId)
    : fallbackBase.headwear;

  const hairStyle: HairStyleId = VALID_HAIRSTYLES.includes(raw.hairStyle as HairStyleId)
    ? (raw.hairStyle as HairStyleId)
    : fallbackBase.hairStyle;

  const beard: CharacterDef['beard'] = VALID_BEARDS.includes(raw.beard as any)
    ? (raw.beard as CharacterDef['beard'])
    : fallbackBase.beard;

  const name = String(raw.name || 'Nhân vật mới').trim() || 'Nhân vật mới';
  const id =
    typeof raw.id === 'string' && /^[a-z0-9_-]{3,48}$/i.test(raw.id.trim())
      ? raw.id.trim()
      : slugifyId(name);

  return {
    id,
    name,
    role: String(raw.role || 'Nhân vật kênh').trim() || 'Nhân vật kênh',
    niche: raw.niche ?? fallbackBase.niche,
    gender,
    skinColor: isValidHex(raw.skinColor) ? raw.skinColor.trim() : fallbackBase.skinColor,
    hairStyle,
    hairColor: isValidHex(raw.hairColor) ? raw.hairColor.trim() : fallbackBase.hairColor,
    outfit,
    outfitColor: isValidHex(raw.outfitColor) ? raw.outfitColor.trim() : fallbackBase.outfitColor,
    outfitAccentColor: isValidHex(raw.outfitAccentColor)
      ? raw.outfitAccentColor.trim()
      : fallbackBase.outfitAccentColor,
    headwear,
    glasses: typeof raw.glasses === 'boolean' ? raw.glasses : fallbackBase.glasses,
    beard,
    cheekBlush: typeof raw.cheekBlush === 'boolean' ? raw.cheekBlush : fallbackBase.cheekBlush,
    voiceId:
      typeof raw.voiceId === 'string' && raw.voiceId.trim().length > 4
        ? raw.voiceId.trim()
        : gender === 'female'
          ? 'vi-VN-HoaiMyNeural'
          : 'vi-VN-NamMinhNeural',
    voiceRate:
      typeof raw.voiceRate === 'number' && Number.isFinite(raw.voiceRate)
        ? Number(clamp(raw.voiceRate, 0.8, 1.35).toFixed(2))
        : fallbackBase.voiceRate,
    voicePitch:
      typeof raw.voicePitch === 'number' && Number.isFinite(raw.voicePitch)
        ? Math.round(clamp(raw.voicePitch, -15, 15))
        : fallbackBase.voicePitch,
    scaleDefault:
      typeof raw.scaleDefault === 'number' && Number.isFinite(raw.scaleDefault)
        ? Number(clamp(raw.scaleDefault, 0.7, 1.4).toFixed(2))
        : fallbackBase.scaleDefault,
  };
}

function detectOutfit(text: string): OutfitId | undefined {
  const l = text.toLowerCase();
  if (/ao_ba_ba|bà ba/.test(l)) return 'ao_ba_ba';
  if (/long_bao|long bào|áo bào|áo vua|hoàng bào/.test(l)) return 'long_bao';
  if (/ao_quan|áo quan|triều phục|quan phục/.test(l)) return 'ao_quan';
  if (/ao_giap|áo giáp|giáp|chiến binh|lính/.test(l)) return 'ao_giap';
  if (/ao_dai_the|áo dài|thầy đồ/.test(l)) return 'ao_dai_the';
  if (/robot_body|thân robot|người máy|robot/.test(l)) return 'robot_body';
  if (/\bvest\b|comple|công sở|ceo|doanh nhân|mc/.test(l)) return 'vest';
  if (/blouse|bác sĩ|khoa học|phòng thí nghiệm/.test(l)) return 'blouse';
  if (/hoodie|lập trình|tech|áo trùm/.test(l)) return 'hoodie';
  if (/toga|hy lạp|la mã/.test(l)) return 'toga';
  if (/casual|thường ngày|áo thun|sơ mi|phông/.test(l)) return 'casual';
  return undefined;
}

function detectHeadwear(text: string): HeadwearId | undefined {
  const l = text.toLowerCase();
  if (/không đội mũ|không mũ|đầu trần|headwear\s*:\s*none/.test(l)) return 'none';
  if (/non_la|nón lá/.test(l)) return 'non_la';
  if (/mu_vua|bình thiên|vương miện|mũ vua/.test(l)) return 'mu_vua';
  if (/mu_quan|cánh chuồn|mũ quan/.test(l)) return 'mu_quan';
  if (/khan_xep|khăn xếp|khăn đóng/.test(l)) return 'khan_xep';
  if (/mu_tuong|mũ trụ|tướng quân|mũ tướng/.test(l)) return 'mu_tuong';
  if (/mu_thanh|nhà thanh|mãn thanh|quân thanh/.test(l)) return 'mu_thanh';
  if (/khan_vanh|khăn vành|khăn vấn|khăn mỏ quạ/.test(l)) return 'khan_vanh';
  if (/mu_su_than|sứ thần|sứ giả/.test(l)) return 'mu_su_than';
  if (/mu_linh|mũ lính|mũ sắt/.test(l)) return 'mu_linh';
  if (/vong_nguyet_que|nguyệt quế/.test(l)) return 'vong_nguyet_que';
  if (/mu_phi_hanh_gia|phi hành gia|mũ bảo hộ vũ trụ/.test(l)) return 'mu_phi_hanh_gia';
  if (/mu_tham_tu|thám tử|mũ phớt/.test(l)) return 'mu_tham_tu';
  if (/tai_nghe|tai nghe|headphone|headset/.test(l)) return 'tai_nghe';
  return undefined;
}

function detectHairStyle(text: string): HairStyleId | undefined {
  const l = text.toLowerCase();
  if (/side_part|rẽ ngôi|lịch lãm/.test(l)) return 'side_part';
  if (/bun_old|búi tóc|búi/.test(l)) return 'bun_old';
  if (/ponytail|đuôi ngựa|buộc cao/.test(l)) return 'ponytail';
  if (/spiky|tóc dựng|nhọn/.test(l)) return 'spiky';
  if (/\bbob\b|ngang vai|tóc tém/.test(l)) return 'bob';
  if (/bald|đầu trọc|trọc|không tóc/.test(l)) return 'bald';
  if (/tóc dài|\blong\b/.test(l)) return 'long';
  if (/tóc ngắn|\bshort\b|gọn/.test(l)) return 'short';
  return undefined;
}

function detectBeard(text: string): CharacterDef['beard'] | undefined {
  const l = text.toLowerCase();
  if (/không râu|không có râu|cạo sạch/.test(l)) return 'none';
  if (/râu dài|full beard|\bfull\b|râu bạc/.test(l)) return 'full';
  if (/râu chòm|goatee/.test(l)) return 'goatee';
  if (/ria mép|mustache/.test(l)) return 'mustache';
  return undefined;
}

function stripKeyAccent(rawKey: string): string {
  return rawKey
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

/**
 * Parses either JSON (direct or fenced) OR the standard Vietnamese/English Character Prompt
 * into a validated, ready-to-render CharacterDef without requiring an API key.
 */
export function parseCharacterFromPrompt(
  input: string
): { ok: true; character: CharacterDef; detectedSummary: string } | { ok: false; error: string } {
  const trimmed = (input || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Vui lòng nhập mô tả hoặc dán Prompt nhân vật trước!' };
  }

  // Branch 1: JSON input (direct or fenced from ChatGPT/Gemini)
  if (trimmed.includes('{') && trimmed.includes('}')) {
    try {
      const cleaned = extractJsonBlock(trimmed).replace(/,\s*([}\]])/g, '$1');
      const parsed = JSON.parse(cleaned);
      const rawObj =
        parsed && typeof parsed === 'object' && parsed.character
          ? parsed.character
          : Array.isArray(parsed?.characters) && parsed.characters[0]
            ? parsed.characters[0]
            : parsed;

      if (!rawObj || typeof rawObj !== 'object') {
        return { ok: false, error: 'JSON không chứa dữ liệu nhân vật hợp lệ.' };
      }
      const character = normalizeCharacterDef(rawObj);
      return {
        ok: true,
        character,
        detectedSummary: `${character.name} (${OUTFIT_LABELS[character.outfit]})`,
      };
    } catch {
      // Fall through to structured/freeform text parser if braces were incidental
      if (trimmed.startsWith('{') || trimmed.includes('```')) {
        return {
          ok: false,
          error: 'JSON nhân vật bị lỗi cú pháp dấu ngoặc/dấu phẩy. Hãy kiểm tra lại.',
        };
      }
    }
  }

  // Branch 2: Line-based Key: Value template + free-text fallback
  const fields: Record<string, string> = {};
  for (const line of trimmed.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx > 0) {
      const k = stripKeyAccent(line.slice(0, idx));
      const v = line.slice(idx + 1).trim();
      if (k && v) fields[k] = v;
    }
  }

  const getField = (...keys: string[]) => {
    for (const k of keys) {
      for (const [fk, fv] of Object.entries(fields)) {
        if (fk === k || fk.includes(k)) return fv;
      }
    }
    return '';
  };

  const fullLower = trimmed.toLowerCase();

  // Gender detection (avoid matching "ai" inside Vietnamese words like "tai", "gái", "dài")
  const genderField = getField('gioi tinh', 'gender');
  const genderSrc = (genderField || trimmed).toLowerCase();
  let gender: CharacterDef['gender'] = 'male';
  if (/robot|người máy|(?:^|[\s,:(])ai(?:$|[\s,:.)])/.test(genderSrc)) gender = 'robot';
  else if (/nữ|female|cô gái|bà |chị |mc nữ/.test(genderSrc)) gender = 'female';

  // Name & Role
  let name = getField('ten nhan vat', 'ten', 'name');
  if (!name) {
    const firstSentence = trimmed.split(/[,.\n]/)[0].trim();
    name = firstSentence.split(/\s+/).slice(0, 4).join(' ') || 'Nhân vật mới';
  }
  const role = getField('vai tro', 'role', 'mo ta') || 'Nhân vật tự tạo';

  // Visual attributes
  const outfitSrc = getField('trang phuc', 'outfit', 'ao') || trimmed;
  const outfit =
    detectOutfit(outfitSrc) ??
    (gender === 'robot' ? 'robot_body' : gender === 'female' ? 'ao_dai_the' : 'vest');

  const headwearSrc = getField('mu / non', 'mu', 'non', 'headwear') || trimmed;
  const headwear = detectHeadwear(headwearSrc) ?? 'none';

  const hairSrc = getField('kieu toc', 'toc', 'hairstyle', 'hair') || trimmed;
  const hairStyle =
    detectHairStyle(hairSrc) ??
    (gender === 'robot' ? 'bald' : gender === 'female' ? 'long' : 'side_part');

  const outfitColorSrc = getField('mau ao', 'outfitcolor', 'mau trang phuc') || '';
  const accentColorSrc = getField('diem nhan', 'accent', 'chi tiet') || '';
  const hairColorSrc = getField('mau toc', 'haircolor') || '';
  const skinColorSrc = getField('mau da', 'skincolor', 'da') || '';

  const outfitColor = mapColorName(
    outfitColorSrc || trimmed,
    gender === 'robot' ? '#06b6d4' : '#2563eb'
  );
  const outfitAccentColor = mapColorName(accentColorSrc, '#d97706');
  const hairColor = mapColorName(hairColorSrc, '#2a1f1d');
  const skinColor = mapSkinColor(skinColorSrc || trimmed, gender, '#f3c6a5');

  const accSrc = `${getField('phu kien', 'accessories')} ${getField('rau', 'beard')} ${trimmed}`.toLowerCase();
  const beard = detectBeard(getField('rau', 'beard') || accSrc) ?? 'none';

  let glasses = false;
  if (!/không đeo kính|không kính|bỏ kính/.test(accSrc) && /đeo kính|kính cận|mắt kính/.test(accSrc)) {
    glasses = true;
  }

  let cheekBlush = gender === 'female';
  if (/không má hồng/.test(accSrc)) cheekBlush = false;
  else if (/má hồng/.test(accSrc)) cheekBlush = true;

  // Voice
  const voiceSrc = (getField('giong doc', 'giong', 'voice') || fullLower).toLowerCase();
  const isEn = /english|tiếng anh|\ben\b/.test(voiceSrc);
  const voiceIsFemale =
    /nữ|female|hoài my|aria/.test(voiceSrc) ||
    (!/nam|male|nam minh|guy/.test(voiceSrc) && gender === 'female');
  const voiceId = isEn
    ? voiceIsFemale
      ? 'en-US-AriaNeural'
      : 'en-US-GuyNeural'
    : voiceIsFemale
      ? 'vi-VN-HoaiMyNeural'
      : 'vi-VN-NamMinhNeural';

  let voiceRate = 1.0;
  const rateMatch = voiceSrc.match(/(\d+(?:\.\d+)?)\s*x/);
  if (rateMatch) {
    voiceRate = Number(rateMatch[1]);
  } else if (/nhanh/.test(voiceSrc)) {
    voiceRate = 1.15;
  } else if (/chậm|trầm tĩnh/.test(voiceSrc)) {
    voiceRate = 0.92;
  }

  let voicePitch = gender === 'female' ? 0 : -4;
  const pitchMatch = voiceSrc.match(/([+-]?\d+)\s*hz/i);
  if (pitchMatch) {
    voicePitch = Number(pitchMatch[1]);
  } else if (/trầm|ấm/.test(voiceSrc)) {
    voicePitch = -6;
  } else if (/cao|trẻ/.test(voiceSrc)) {
    voicePitch = 4;
  }

  const character = normalizeCharacterDef({
    name,
    role,
    gender,
    skinColor,
    hairStyle,
    hairColor,
    outfit,
    outfitColor,
    outfitAccentColor,
    headwear,
    glasses,
    beard,
    cheekBlush,
    voiceId,
    voiceRate,
    voicePitch,
  });

  return {
    ok: true,
    character,
    detectedSummary: `${character.name} · ${OUTFIT_LABELS[character.outfit]} · ${HEADWEAR_LABELS[character.headwear]}`,
  };
}

/**
 * Builds a complete system prompt to send to Gemini / ChatGPT / Claude so AI returns
 * a valid CharacterDef JSON object.
 */
export function buildCharacterAiPrompt(userDescription: string): string {
  return `Bạn là chuyên gia thiết kế nhân vật hoạt hình 2D cho Xưởng Hoạt Hình Code.
Hãy chuyển mô tả nhân vật sau thành ĐÚNG 1 đối tượng JSON thuần (KHÔNG thêm chữ giải thích ngoài JSON):

Mô tả của người dùng:
"""
${userDescription.trim() || DEFAULT_CHARACTER_PROMPT_TEMPLATE}
"""

QUY TẮC GIÁ TRỊ BẮT BUỘC:
- gender: "male" | "female" | "robot"
- outfit: ${VALID_OUTFITS.join(' | ')}
- headwear: ${VALID_HEADWEAR.join(' | ')}
- hairStyle: ${VALID_HAIRSTYLES.join(' | ')}
- beard: "none" | "mustache" | "goatee" | "full"
- skinColor, hairColor, outfitColor, outfitAccentColor: mã màu hex 6 ký tự (ví dụ "#1e3a8a")
- glasses, cheekBlush: true | false
- voiceId: "vi-VN-NamMinhNeural" | "vi-VN-HoaiMyNeural" | "en-US-GuyNeural" | "en-US-AriaNeural"
- voiceRate: số từ 0.85 đến 1.25
- voicePitch: số nguyên từ -12 đến 12

MẪU JSON TRẢ VỀ:
{
  "name": "Minh Anh",
  "role": "MC kể chuyện kiến thức",
  "gender": "female",
  "skinColor": "#f6d0b1",
  "hairStyle": "long",
  "hairColor": "#5c3a21",
  "outfit": "ao_dai_the",
  "outfitColor": "#1e3a8a",
  "outfitAccentColor": "#d97706",
  "headwear": "none",
  "glasses": true,
  "beard": "none",
  "cheekBlush": true,
  "voiceId": "vi-VN-HoaiMyNeural",
  "voiceRate": 1.05,
  "voicePitch": 0
}`;
}

/**
 * Converts an existing CharacterDef back into the human-readable standard Prompt template.
 */
export function exportCharacterToPrompt(char: CharacterDef): string {
  const genderLabel = char.gender === 'female' ? 'Nữ' : char.gender === 'robot' ? 'Robot' : 'Nam';
  const beardLabel =
    char.beard === 'full'
      ? 'râu dài'
      : char.beard === 'goatee'
        ? 'râu chòm'
        : char.beard === 'mustache'
          ? 'ria mép'
          : 'không râu';
  const accs = [
    char.glasses ? 'đeo kính' : 'không kính',
    char.cheekBlush ? 'má hồng' : 'không má hồng',
    beardLabel,
  ].join(', ');
  const voiceLabel = char.voiceId.startsWith('en')
    ? char.voiceId.includes('Aria')
      ? 'Nữ English'
      : 'Nam English'
    : char.voiceId.includes('HoaiMy')
      ? 'Nữ tiếng Việt'
      : 'Nam tiếng Việt';

  return `Tên: ${char.name}
Vai trò: ${char.role}
Giới tính: ${genderLabel}
Trang phục: ${OUTFIT_LABELS[char.outfit]}
Màu áo: ${char.outfitColor}
Điểm nhấn: ${char.outfitAccentColor}
Mũ / Nón: ${HEADWEAR_LABELS[char.headwear]}
Kiểu tóc: ${HAIRSTYLE_LABELS[char.hairStyle]}
Màu tóc: ${char.hairColor}
Màu da: ${char.skinColor}
Phụ kiện: ${accs}
Giọng đọc: ${voiceLabel}, tốc độ ${char.voiceRate.toFixed(2)}x, cao độ ${char.voicePitch >= 0 ? '+' : ''}${char.voicePitch}Hz`;
}
