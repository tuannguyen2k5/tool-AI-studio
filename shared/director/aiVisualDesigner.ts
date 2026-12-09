import { cleanAge, cleanFaceDetails } from '../utils/stagingSchema.js';
import type {
  AtmosphereEffect,
  CharacterCustomLayer,
  CharacterDef,
  CustomBackgroundSpec,
  HairStyleId,
  HeadwearId,
  MovieProject,
  OutfitId,
  ScenicMotif,
  VectorAnim,
  VectorDrawOp,
} from '../types.js';
import { VOICE_CATALOG } from '../audio/voices.js';
import { BRAND_OUTRO_ID } from '../brand/brandKit.js';
import { ATMOSPHERE_CATALOG } from '../engine/backgrounds.js';
import { extractJsonBlock } from '../utils/promptBuilder.js';

export interface VisualDesignOptions {
  scope: 'both' | 'characters' | 'backgrounds';
  styleHint?: string;
  sceneIds?: string[];
}

export interface DesignedCharacter extends CharacterDef {
  replacesId?: string;
}

export interface SceneVisualAssignment {
  sceneId: string;
  backgroundId?: string;
  timeOfDay?: 'day' | 'sunset' | 'night';
  atmosphere?: AtmosphereEffect;
  actorCharacterIds?: string[];
}

export interface VisualDesignPayload {
  characters: DesignedCharacter[];
  backgrounds: CustomBackgroundSpec[];
  sceneAssignments: SceneVisualAssignment[];
}

const VALID_OUTFITS: OutfitId[] = [
  'ao_ba_ba', 'long_bao', 'ao_quan', 'ao_giap', 'ao_dai_the',
  'vest', 'blouse', 'hoodie', 'toga', 'robot_body', 'casual',
];
const VALID_HEADWEAR: HeadwearId[] = [
  'none', 'non_la', 'mu_vua', 'mu_quan', 'khan_xep', 'mu_linh',
  'vong_nguyet_que', 'mu_phi_hanh_gia', 'mu_tham_tu', 'tai_nghe',
  'mu_tuong', 'mu_thanh', 'khan_vanh', 'mu_su_than',
];
const VALID_HAIRSTYLES: HairStyleId[] = [
  'short', 'side_part', 'bun_old', 'long', 'bob', 'spiky', 'bald', 'ponytail',
];
const VALID_MOTIFS: ScenicMotif[] = [
  'mountain_range', 'cloud', 'tree', 'building', 'pagoda', 'lantern', 'water',
  'archway', 'window', 'bookshelf', 'spotlight', 'grid_floor', 'fire_torch', 'ship',
  'fort', 'war_flag', 'tent', 'city_gate', 'smoke_column', 'bamboo', 'bridge',
];
const VALID_ANIMS: VectorAnim[] = ['none', 'float', 'sway', 'pulse', 'drift', 'flicker'];
const VALID_ATMOSPHERES: AtmosphereEffect[] = ATMOSPHERE_CATALOG.map((a) => a.id);
const VALID_VOICES = new Set(VOICE_CATALOG.map((v) => v.id));

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const s = val.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s) || /^rgba?\([^)]+\)$/.test(s)) return s;
  return fallback;
}

function sanitizeCharLayer(raw: any): CharacterCustomLayer | null {
  const op = raw?.op;
  if (!['rect', 'circle', 'ellipse', 'polygon', 'line', 'arc'].includes(op)) return null;
  const anchor = ['back', 'body', 'head'].includes(raw?.anchor) ? raw.anchor : 'body';
  const pts: [number, number][] | undefined = Array.isArray(raw?.points)
    ? raw.points
        .filter((p: any) => Array.isArray(p) && p.length >= 2)
        .slice(0, 12)
        .map((p: any) => [clampNum(p[0], -0.9, 0.9, 0), clampNum(p[1], -1.6, 0.2, -0.5)])
    : undefined;
  return {
    anchor,
    op,
    x: raw?.x !== undefined ? clampNum(raw.x, -0.8, 0.8, 0) : undefined,
    y: raw?.y !== undefined ? clampNum(raw.y, -1.6, 0.1, -0.5) : undefined,
    w: raw?.w !== undefined ? clampNum(raw.w, 0.02, 1.2, 0.2) : undefined,
    h: raw?.h !== undefined ? clampNum(raw.h, 0.02, 1.2, 0.2) : undefined,
    r: raw?.r !== undefined ? clampNum(raw.r, 0.01, 0.6, 0.08) : undefined,
    rx: raw?.rx !== undefined ? clampNum(raw.rx, 0.01, 0.6, 0.1) : undefined,
    ry: raw?.ry !== undefined ? clampNum(raw.ry, 0.01, 0.6, 0.06) : undefined,
    x1: raw?.x1 !== undefined ? clampNum(raw.x1, -0.8, 0.8, 0) : undefined,
    y1: raw?.y1 !== undefined ? clampNum(raw.y1, -1.6, 0.1, -0.5) : undefined,
    x2: raw?.x2 !== undefined ? clampNum(raw.x2, -0.8, 0.8, 0.1) : undefined,
    y2: raw?.y2 !== undefined ? clampNum(raw.y2, -1.6, 0.1, -0.4) : undefined,
    points: pts,
    startDeg: raw?.startDeg !== undefined ? clampNum(raw.startDeg, -360, 360, 0) : undefined,
    endDeg: raw?.endDeg !== undefined ? clampNum(raw.endDeg, -360, 360, 180) : undefined,
    fill: raw?.fill ? safeColor(raw.fill, '#f59e0b') : undefined,
    stroke: raw?.stroke ? safeColor(raw.stroke, '#1e293b') : undefined,
    lineWidth: raw?.lineWidth !== undefined ? clampNum(raw.lineWidth, 0.5, 8, 2) : undefined,
    radius: raw?.radius !== undefined ? clampNum(raw.radius, 0, 24, 4) : undefined,
    alpha: raw?.alpha !== undefined ? clampNum(raw.alpha, 0.05, 1, 1) : undefined,
  };
}

function sanitizeVectorOp(raw: any): VectorDrawOp | null {
  const op = raw?.op;
  if (!['rect', 'circle', 'ellipse', 'polygon', 'line', 'arc', 'text', 'motif'].includes(op)) {
    return null;
  }
  const pts: [number, number][] | undefined = Array.isArray(raw?.points)
    ? raw.points
        .filter((p: any) => Array.isArray(p) && p.length >= 2)
        .slice(0, 16)
        .map((p: any) => [clampNum(p[0], -0.2, 1.2, 0.5), clampNum(p[1], -0.2, 1.2, 0.5)])
    : undefined;

  return {
    op,
    x: raw?.x !== undefined ? clampNum(raw.x, -0.2, 1.2, 0.5) : undefined,
    y: raw?.y !== undefined ? clampNum(raw.y, -0.2, 1.2, 0.5) : undefined,
    w: raw?.w !== undefined ? clampNum(raw.w, 0.01, 1.4, 0.2) : undefined,
    h: raw?.h !== undefined ? clampNum(raw.h, 0.01, 1.4, 0.2) : undefined,
    r: raw?.r !== undefined ? clampNum(raw.r, 0.005, 0.8, 0.06) : undefined,
    rx: raw?.rx !== undefined ? clampNum(raw.rx, 0.005, 0.8, 0.1) : undefined,
    ry: raw?.ry !== undefined ? clampNum(raw.ry, 0.005, 0.8, 0.06) : undefined,
    x1: raw?.x1 !== undefined ? clampNum(raw.x1, -0.2, 1.2, 0) : undefined,
    y1: raw?.y1 !== undefined ? clampNum(raw.y1, -0.2, 1.2, 0) : undefined,
    x2: raw?.x2 !== undefined ? clampNum(raw.x2, -0.2, 1.2, 1) : undefined,
    y2: raw?.y2 !== undefined ? clampNum(raw.y2, -0.2, 1.2, 1) : undefined,
    points: pts,
    startDeg: raw?.startDeg !== undefined ? clampNum(raw.startDeg, -360, 360, 0) : undefined,
    endDeg: raw?.endDeg !== undefined ? clampNum(raw.endDeg, -360, 360, 180) : undefined,
    fill: raw?.fill ? safeColor(raw.fill, '#334155') : undefined,
    stroke: raw?.stroke ? safeColor(raw.stroke, '#1e293b') : undefined,
    lineWidth: raw?.lineWidth !== undefined ? clampNum(raw.lineWidth, 0.5, 12, 2) : undefined,
    radius: raw?.radius !== undefined ? clampNum(raw.radius, 0, 48, 6) : undefined,
    dashed: Boolean(raw?.dashed),
    alpha: raw?.alpha !== undefined ? clampNum(raw.alpha, 0.05, 1, 1) : undefined,
    text: typeof raw?.text === 'string' ? raw.text.trim().slice(0, 60) : undefined,
    size: raw?.size !== undefined ? clampNum(raw.size, 12, 96, 28) : undefined,
    bg: raw?.bg ? safeColor(raw.bg, '#0f172a') : undefined,
    rotateDeg: raw?.rotateDeg !== undefined ? clampNum(raw.rotateDeg, -180, 180, 0) : undefined,
    motif: VALID_MOTIFS.includes(raw?.motif) ? raw.motif : op === 'motif' ? 'building' : undefined,
    variant: typeof raw?.variant === 'string' ? raw.variant.trim().slice(0, 24) : undefined,
    color: raw?.color ? safeColor(raw.color, '#334155') : undefined,
    accent: raw?.accent ? safeColor(raw.accent, '#f59e0b') : undefined,
    count: raw?.count !== undefined ? clampNum(raw.count, 1, 8, 3) : undefined,
    anim: VALID_ANIMS.includes(raw?.anim) ? raw.anim : 'none',
    depth: ['far', 'mid', 'near'].includes(raw?.depth) ? raw.depth : undefined,
  };
}

const VALID_GROUND_DETAILS = ['grass', 'dirt', 'stone', 'water', 'sand', 'wood_floor', 'tile_floor', 'snow', 'none'] as const;

/** Quy tắc vẽ bối cảnh: lớp chiều sâu, vùng diễn, khung bố cục mẫu */
const BACKGROUND_ART_RULES = `QUY TẮC TỰ VẼ BỐI CẢNH (Canvas 2D vector, tọa độ chuẩn hóa 0..1, gốc trên-trái):
- Mỗi bối cảnh là 1 object trong "backgrounds": "id" dạng "ai_bg_<slug>", "name" tiếng Việt ngắn, trời ("skyTop","skyMid","skyBottom"), "horizonY" (0.5..0.75), mặt đất ("groundTop","groundBottom"), "groundDetail": grass|dirt|stone|water|sand|wood_floor|tile_floor|snow, "haze" 0.15..0.4 (sương chân trời), "lighting": warm|cool|dramatic|neon|vintage|natural, "celestial" {"kind":"sun"|"moon"|"stars"|"none","x","y","radius","color"}.
- "layers": 10–18 lớp. MỖI lớp có "depth": "far" (xa: núi, mây, thành/rừng xa — vẽ sau lớp sương nên tự mờ) | "mid" (vật mốc chính của địa điểm) | "near" (tiền cảnh: đá, cỏ, cột, rèm, cờ sát mép khung). Cần ≥3 far, ≥3 mid, ≥2 near.
- Motif dựng sẵn (y = chân vật thể, w/h = kích thước): ${VALID_MOTIFS.join(', ')}. Nhận x, y, w, h, color, accent, count, anim (none|float|sway|pulse|drift|flicker). Ghép thêm "polygon"/"rect"/"ellipse" cho địa hình, cột, mái, đá.
- VÙNG DIỄN x 0.3–0.7, y 0.45–0.95 là chỗ nhân vật đứng: để TRỐNG. Lớp near chỉ ở hai mép (x<0.22 hoặc x>0.78). Vật mốc mid đặt lệch một bên (x 0.08–0.3 hoặc 0.7–0.92) hoặc nằm thấp phía sau (đỉnh y<0.62).
- PHỐI CẢNH MÀU: lớp xa nhạt, ngả theo màu trời gần chân trời; lớp gần đậm và bão hòa hơn. Màu đúng chất liệu thật (đất nâu, gỗ nâu đỏ, đá xám, lá xanh). Không tô núi tím/hồng trừ khi hoàng hôn. Trời gần chân trời và mặt đất phải khác độ sáng rõ.
- Mặt trời/trăng đặt lệch (x<0.3 hoặc x>0.7), KHÔNG đặt sau đầu nhân vật. Không viết chữ lên bối cảnh (trừ biển hiệu thật của địa điểm).
- KHUNG BỐ CỤC — chọn 1 khung hợp địa điểm:
  (A) Ngoài trời rộng (gò, đồng, trận địa, đèo): horizonY 0.6–0.68; far = 2 dãy núi/đồi tông nhạt dần + mây; mid = công trình/đồn/lều ở một bên + cờ/cây bên kia; near = đá/cỏ/cờ ở 2 góc dưới.
  (B) Bờ sông, bến, biển: horizonY 0.55–0.62; far = bờ bên kia/núi; mid = dải nước "water" sát chân trời + thuyền "ship" một bên; mặt đất là bờ (dirt/sand); near = lau sậy/cọc bến ở mép.
  (C) Thành quách, phố, cổng: horizonY 0.62–0.7; far = mái nhà/tháp xa; mid = "city_gate" hoặc tường thành lệch một bên, "building"/"pagoda" bên kia; groundDetail "stone"; near = cột đèn/cờ ở mép.
  (D) Nội thất (điện, phòng, lều, thư phòng): horizonY 0.55–0.62 là chân tường (trời = màu tường); far = hoa văn/tranh/cửa sổ trên tường; mid = cột "rect" hai bên, ngai/bàn/kệ phía sau thấp; groundDetail wood_floor/tile_floor; near = rèm hoặc cột sát mép.
  (E) Rừng núi: far = 2–3 lớp "mountain_range" nhạt dần; mid = cây/tre "bamboo" hai bên, đường mòn "polygon"; near = lá/tre sát mép.
- Vẽ ĐÚNG ĐỊA ĐIỂM ghi trong cảnh (địa hình, công trình, thời đại). Các cảnh cùng ĐỊA ĐIỂM dùng CHUNG một bối cảnh (cùng backgroundId), chỉ đổi timeOfDay/atmosphere khi thời gian đổi.`;

/** Một bối cảnh mẫu đạt chuẩn (khung A) — AI bắt chước độ chi tiết, không chép nội dung */
const BACKGROUND_EXAMPLE = `    {
      "id": "ai_bg_go_dong_da",
      "name": "Gò Đống Đa rạng sáng sau trận",
      "skyTop": "#7c2d12", "skyMid": "#ea580c", "skyBottom": "#fdba74",
      "horizonY": 0.66, "groundTop": "#8b5a2b", "groundBottom": "#3f2a14",
      "groundDetail": "dirt", "haze": 0.3, "lighting": "dramatic",
      "celestial": {"kind":"sun","x":0.76,"y":0.3,"radius":0.05,"color":"#fdba74"},
      "layers": [
        {"op":"motif","motif":"mountain_range","depth":"far","x":0.5,"y":0.6,"w":1.3,"h":0.22,"color":"#b07a5e","count":5},
        {"op":"motif","motif":"mountain_range","depth":"far","x":0.3,"y":0.64,"w":0.9,"h":0.15,"color":"#8a5541","count":4},
        {"op":"motif","motif":"cloud","depth":"far","x":0.22,"y":0.18,"w":0.22,"h":0.07,"color":"#fed7aa","anim":"drift"},
        {"op":"motif","motif":"smoke_column","depth":"far","x":0.84,"y":0.63,"w":0.14,"h":0.45,"color":"#78716c","accent":"#a8a29e"},
        {"op":"motif","motif":"fort","depth":"mid","x":0.17,"y":0.7,"w":0.3,"h":0.2,"color":"#78350f","accent":"#b45309","count":3},
        {"op":"motif","motif":"tent","depth":"mid","x":0.76,"y":0.69,"w":0.16,"h":0.09,"color":"#a16207","accent":"#dc2626","count":2},
        {"op":"motif","motif":"war_flag","depth":"mid","x":0.88,"y":0.72,"w":0.05,"h":0.26,"color":"#b91c1c","accent":"#facc15","count":2,"anim":"sway"},
        {"op":"motif","motif":"fire_torch","depth":"mid","x":0.31,"y":0.7,"w":0.05,"h":0.1,"color":"#f97316","accent":"#fde047","anim":"flicker"},
        {"op":"polygon","depth":"mid","points":[[0.32,0.7],[0.68,0.7],[0.62,0.74],[0.38,0.74]],"fill":"#7a4a26","alpha":0.6},
        {"op":"polygon","depth":"near","points":[[0,1],[0,0.86],[0.07,0.83],[0.15,0.9],[0.2,1]],"fill":"#44261a"},
        {"op":"polygon","depth":"near","points":[[1,1],[1,0.84],[0.92,0.82],[0.84,0.9],[0.8,1]],"fill":"#3b2416"},
        {"op":"motif","motif":"war_flag","depth":"near","x":0.06,"y":0.98,"w":0.06,"h":0.42,"color":"#991b1b","accent":"#facc15","count":1,"anim":"sway"}
      ]
    }`;

/**
 * Prompt yêu cầu AI vẽ lại các bối cảnh bị chấm thấp: gửi kèm bản cũ + lỗi cụ thể, giữ nguyên id.
 */
export function buildBackgroundRevisionPrompt(
  project: MovieProject,
  items: { spec: CustomBackgroundSpec; issues: string[]; location?: string }[]
): string {
  const list = items
    .map(
      (it, i) =>
        `### Bối cảnh ${i + 1}: id="${it.spec.id}" — "${it.spec.name}"${it.location ? ` (ĐỊA ĐIỂM: ${it.location})` : ''}
LỖI CẦN SỬA:
${it.issues.map((x) => `- ${x}`).join('\n')}
BẢN CŨ:
${JSON.stringify({ ...it.spec, layers: it.spec.layers })}`
    )
    .join('\n\n');
  return `Bạn là Họa sĩ Vector 2D của phim hoạt hình "${project.title}" (kiểu vẽ ${project.artStyle}, khổ ${project.aspectRatio}). Các bối cảnh dưới đây bị chấm thấp. Hãy VẼ LẠI từng cái cho đẹp và đúng địa điểm hơn, sửa hết lỗi được liệt kê, GIỮ NGUYÊN "id".

${BACKGROUND_ART_RULES}

${list}

TRẢ VỀ DUY NHẤT 1 OBJECT JSON THUẦN (không giải thích): {"backgrounds":[ ...các bối cảnh đã vẽ lại, cùng cấu trúc như ví dụ... ]}
Ví dụ một bối cảnh đạt chuẩn:
${BACKGROUND_EXAMPLE}`;
}

/**
 * Tạo prompt để AI phân tích kịch bản và trả về bản vẽ JSON cho nhân vật + bối cảnh.
 */
export function buildVisualDesignPrompt(
  project: MovieProject,
  opts: VisualDesignOptions
): string {
  const targetScenes = project.scenes.filter(
    (s) => s.id !== BRAND_OUTRO_ID && (!opts.sceneIds || opts.sceneIds.includes(s.id))
  );
  const charsSummary = project.characters
    .map(
      (c) =>
        `- id="${c.id}" | tên="${c.name}" | vai="${c.role}" | giới tính=${c.gender} | áo=${c.outfit} | mũ=${c.headwear}`
    )
    .join('\n');

  const scenesSummary = targetScenes
    .map((s, idx) => {
      const text = s.dialogues.map((d) => `${d.speakerName}: ${d.text}`).join(' ');
      return `- Cảnh ${idx + 1} (sceneId="${s.id}", tiêu đề="${s.title}"${s.location ? `, ĐỊA ĐIỂM="${s.location}"` : ''}, hiện tại="${s.backgroundId}", timeOfDay="${s.timeOfDay}"): ${text}${s.notes ? ` [Ghi chú hình: ${s.notes}]` : ''}`;
    })
    .join('\n');

  return `Bạn là Giám đốc Mỹ thuật & Họa sĩ Vector 2D cho bộ phim hoạt hình "${project.title}" (ngách: ${project.niche}, kiểu vẽ: ${project.artStyle}, khổ: ${project.aspectRatio}).
${opts.styleHint ? `Yêu cầu thẩm mỹ từ đạo diễn: "${opts.styleHint}".\n` : ''}
PHẠM VI NHIỆM VỤ: ${
    opts.scope === 'characters'
      ? 'CHỈ thiết kế & tùy biến NHÂN VẬT phù hợp kịch bản.'
      : opts.scope === 'backgrounds'
        ? 'CHỈ tự vẽ BỐI CẢNH (background) cho từng cảnh và gán vào sceneAssignments.'
        : 'Thiết kế cả NHÂN VẬT lẫn tự vẽ BỐI CẢNH hợp lý cho từng cảnh theo kịch bản.'
  }

NHÂN VẬT HIỆN TẠI TRONG PHIM:
${charsSummary || '(Chưa có nhân vật — hãy tạo mới 1–3 nhân vật chính)'}

NỘI DUNG KỊCH BẢN CẦN MINH HỌA:
${scenesSummary}

QUY TẮC THIẾT KẾ NHÂN VẬT (nếu tạo/sửa nhân vật):
- "id": giữ nguyên id cũ nếu nâng cấp nhân vật hiện có (hoặc đặt "replacesId" = id cũ), tạo id slug mới không dấu nếu thêm nhân vật mới.
- "gender": "male" | "female" | "robot"
- "outfit": ${VALID_OUTFITS.join(' | ')}
- "headwear": ${VALID_HEADWEAR.join(' | ')}
- "hairStyle": ${VALID_HAIRSTYLES.join(' | ')}
- "beard": "none" | "mustache" | "goatee" | "full"
- "age": "child" | "young" | "adult" | "elder" (người già tự có nếp nhăn, quầng mắt, hơi khom)
- "faceDetails": mảng chọn trong wrinkles | eye_bags | stubble | scar | freckles | mole — nét riêng giúp các nhân vật khác hẳn nhau (vd lão tướng: ["scar","stubble"])
- "pantsColor": màu quần hex (tùy chọn)
- "voiceId": chọn trong vi-VN-NamMinhNeural (nam) | vi-VN-HoaiMyNeural (nữ) | en-US-AndrewNeural | en-US-AriaNeural
- "customLayers": mảng tối đa 6 chi tiết vector phụ kiện đặc trưng (áo choàng, huy hiệu, vương miện phụ, túi, vũ khí, vầng sáng...) với anchor "back" | "body" | "head", tọa độ theo đơn vị chiều cao nhân vật u (gốc (0,0) ở chân, đầu quanh y=-0.78, vai y=-0.56).

${BACKGROUND_ART_RULES}

TRẢ VỀ DUY NHẤT 1 OBJECT JSON THUẦN (không giải thích):
{
  "characters": [
    {
      "id": "mc_dan_chuyen",
      "replacesId": "mc_dan_chuyen",
      "name": "Tên nhân vật",
      "role": "Vai trò",
      "gender": "male",
      "skinColor": "#f3c6a5",
      "hairStyle": "side_part",
      "hairColor": "#1e293b",
      "outfit": "ao_dai_the",
      "outfitColor": "#1e3a8a",
      "outfitAccentColor": "#f59e0b",
      "headwear": "khan_xep",
      "glasses": false,
      "beard": "none",
      "cheekBlush": false,
      "age": "adult",
      "faceDetails": ["stubble"],
      "voiceId": "vi-VN-NamMinhNeural",
      "voiceRate": 1.0,
      "voicePitch": 0,
      "scaleDefault": 1.0,
      "customLayers": [
        {"anchor":"body","op":"circle","x":0,"y":-0.45,"r":0.04,"fill":"#facc15","stroke":"#78350f"}
      ]
    }
  ],
  "backgrounds": [
${BACKGROUND_EXAMPLE}
  ],
  "sceneAssignments": [
    {"sceneId":"sc1","backgroundId":"ai_bg_1","timeOfDay":"night","atmosphere":"sparkles"}
  ]
}`;
}

export function parseVisualDesignReply(
  rawText: string,
  project: MovieProject
): VisualDesignPayload {
  const cleaned = extractJsonBlock(rawText)
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ');
  const parsed = JSON.parse(cleaned);

  const characters: DesignedCharacter[] = Array.isArray(parsed?.characters)
    ? parsed.characters.slice(0, 12).map((c: any, idx: number) => {
        const gender: CharacterDef['gender'] =
          c?.gender === 'female' || c?.gender === 'robot' ? c.gender : 'male';
        const baseId =
          String(c?.id || `ai_char_${idx + 1}`)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 40) || `ai_char_${idx + 1}`;
        const existing = project.characters.find(
          (x) => x.id === c?.replacesId || x.id === baseId
        );
        const voiceFallback =
          gender === 'female' ? 'vi-VN-HoaiMyNeural' : 'vi-VN-NamMinhNeural';
        const customLayers = Array.isArray(c?.customLayers)
          ? c.customLayers.map(sanitizeCharLayer).filter(Boolean).slice(0, 12)
          : existing?.customLayers;

        return {
          id: existing ? existing.id : baseId,
          replacesId: typeof c?.replacesId === 'string' ? c.replacesId : existing?.id,
          name: String(c?.name || existing?.name || `Nhân vật ${idx + 1}`).slice(0, 50),
          role: String(c?.role || existing?.role || 'Nhân vật kịch bản').slice(0, 80),
          niche: project.niche,
          gender,
          skinColor: safeColor(c?.skinColor, existing?.skinColor || '#f3c6a5'),
          hairStyle: VALID_HAIRSTYLES.includes(c?.hairStyle)
            ? c.hairStyle
            : existing?.hairStyle || 'short',
          hairColor: safeColor(c?.hairColor, existing?.hairColor || '#1e1b18'),
          outfit: VALID_OUTFITS.includes(c?.outfit)
            ? c.outfit
            : existing?.outfit || 'casual',
          outfitColor: safeColor(c?.outfitColor, existing?.outfitColor || '#2563eb'),
          outfitAccentColor: safeColor(
            c?.outfitAccentColor,
            existing?.outfitAccentColor || '#f59e0b'
          ),
          headwear: VALID_HEADWEAR.includes(c?.headwear)
            ? c.headwear
            : existing?.headwear || 'none',
          glasses: typeof c?.glasses === 'boolean' ? c.glasses : Boolean(existing?.glasses),
          beard: ['none', 'mustache', 'goatee', 'full'].includes(c?.beard)
            ? c.beard
            : existing?.beard || 'none',
          cheekBlush:
            typeof c?.cheekBlush === 'boolean' ? c.cheekBlush : Boolean(existing?.cheekBlush),
          ...((cleanAge(c?.age) ?? existing?.age) ? { age: cleanAge(c?.age) ?? existing?.age } : {}),
          ...((cleanFaceDetails(c?.faceDetails) ?? existing?.faceDetails)
            ? { faceDetails: cleanFaceDetails(c?.faceDetails) ?? existing?.faceDetails }
            : {}),
          ...(typeof c?.pantsColor === 'string' && /^#[0-9a-f]{6}$/i.test(c.pantsColor)
            ? { pantsColor: c.pantsColor }
            : existing?.pantsColor
              ? { pantsColor: existing.pantsColor }
              : {}),
          voiceId: VALID_VOICES.has(String(c?.voiceId))
            ? String(c.voiceId)
            : existing?.voiceId || voiceFallback,
          voiceRate: clampNum(c?.voiceRate, 0.75, 1.4, existing?.voiceRate ?? 1.0),
          voicePitch: clampNum(c?.voicePitch, -20, 20, existing?.voicePitch ?? 0),
          scaleDefault: clampNum(c?.scaleDefault, 0.7, 1.4, existing?.scaleDefault ?? 1.0),
          ...(customLayers && customLayers.length > 0 ? { customLayers } : {}),
        };
      })
    : [];

  const backgrounds: CustomBackgroundSpec[] = Array.isArray(parsed?.backgrounds)
    ? parsed.backgrounds.slice(0, 30).map((b: any, idx: number) => {
        const safeId =
          String(b?.id || `ai_bg_${idx + 1}`)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 48) || `ai_bg_${idx + 1}`;
        const celKind = ['sun', 'moon', 'planet', 'stars', 'none'].includes(b?.celestial?.kind)
          ? b.celestial.kind
          : 'none';
        const layers = Array.isArray(b?.layers)
          ? b.layers.map(sanitizeVectorOp).filter(Boolean).slice(0, 40)
          : [];
        return {
          id: safeId,
          name: String(b?.name || `Bối cảnh AI ${idx + 1}`).slice(0, 60),
          description: typeof b?.description === 'string' ? b.description.slice(0, 140) : undefined,
          skyTop: safeColor(b?.skyTop, '#0f172a'),
          skyMid: b?.skyMid ? safeColor(b.skyMid, '#1e3a5f') : undefined,
          skyBottom: safeColor(b?.skyBottom, '#38bdf8'),
          horizonY: clampNum(b?.horizonY, 0.25, 0.88, 0.68),
          groundTop: safeColor(b?.groundTop, '#334155'),
          groundBottom: safeColor(b?.groundBottom, '#0f172a'),
          lighting: ['warm', 'cool', 'dramatic', 'neon', 'vintage', 'natural'].includes(b?.lighting)
            ? b.lighting
            : 'natural',
          groundDetail: VALID_GROUND_DETAILS.includes(b?.groundDetail) ? b.groundDetail : undefined,
          haze: b?.haze !== undefined ? clampNum(b.haze, 0, 0.6, 0.22) : undefined,
          celestial:
            celKind === 'none'
              ? { kind: 'none', x: 0.8, y: 0.2, radius: 0.05 }
              : {
                  kind: celKind,
                  // Không để mặt trời/trăng ngay sau đầu nhân vật
                  x: ((cx) => (cx > 0.33 && cx < 0.67 ? (cx < 0.5 ? 0.24 : 0.78) : cx))(clampNum(b?.celestial?.x, 0.05, 0.95, 0.8)),
                  y: clampNum(b?.celestial?.y, 0.05, 0.75, 0.2),
                  radius: clampNum(b?.celestial?.radius, 0.02, 0.22, 0.06),
                  color: safeColor(b?.celestial?.color, '#fde047'),
                },
          layers,
        };
      })
    : [];

  const sceneAssignments: SceneVisualAssignment[] = Array.isArray(parsed?.sceneAssignments)
    ? parsed.sceneAssignments
        .filter((a: any) => typeof a?.sceneId === 'string')
        .map((a: any) => ({
          sceneId: String(a.sceneId),
          backgroundId: typeof a.backgroundId === 'string' ? a.backgroundId.trim() : undefined,
          timeOfDay: ['day', 'sunset', 'night'].includes(a.timeOfDay) ? a.timeOfDay : undefined,
          atmosphere: VALID_ATMOSPHERES.includes(a.atmosphere) ? a.atmosphere : undefined,
          actorCharacterIds: Array.isArray(a.actorCharacterIds)
            ? a.actorCharacterIds.map(String).slice(0, 4)
            : undefined,
        }))
    : [];

  return { characters, backgrounds, sceneAssignments };
}

/**
 * Áp dụng kết quả thiết kế nhân vật & bối cảnh AI vào bản sao MovieProject.
 */
export function applyVisualDesignToProject(
  input: MovieProject,
  design: VisualDesignPayload,
  opts: VisualDesignOptions
): {
  project: MovieProject;
  summary: { charactersCount: number; backgroundsCount: number; scenesUpdated: number };
} {
  const project: MovieProject = JSON.parse(JSON.stringify(input));
  let charactersCount = 0;
  let backgroundsCount = 0;
  let scenesUpdated = 0;

  if (opts.scope !== 'backgrounds' && design.characters.length > 0) {
    const idRemap = new Map<string, string>();
    for (const rawChar of design.characters) {
      const { replacesId, ...charDef } = rawChar;
      const targetId = replacesId || charDef.id;
      const existingIdx = project.characters.findIndex((c) => c.id === targetId);
      if (existingIdx >= 0) {
        project.characters[existingIdx] = { ...charDef, id: targetId };
        if (replacesId && replacesId !== charDef.id) {
          idRemap.set(replacesId, targetId);
        }
      } else {
        project.characters.push(charDef);
      }
      charactersCount++;
    }

    if (idRemap.size > 0) {
      for (const sc of project.scenes) {
        if (sc.id === BRAND_OUTRO_ID) continue;
        for (const act of sc.actors) {
          const mapped = idRemap.get(act.characterId);
          if (mapped) act.characterId = mapped;
        }
        for (const dlg of sc.dialogues) {
          const mapped = idRemap.get(dlg.characterId);
          if (mapped) dlg.characterId = mapped;
        }
      }
    }
  }

  if (opts.scope !== 'characters' && design.backgrounds.length > 0) {
    project.customBackgrounds = { ...(project.customBackgrounds ?? {}) };
    for (const bg of design.backgrounds) {
      project.customBackgrounds[bg.id] = bg;
      backgroundsCount++;
    }

    const validBgIds = new Set(Object.keys(project.customBackgrounds));
    const assignMap = new Map(design.sceneAssignments.map((a) => [a.sceneId, a]));

    project.scenes.forEach((sc, idx) => {
      if (sc.id === BRAND_OUTRO_ID) return;
      if (opts.sceneIds && !opts.sceneIds.includes(sc.id)) return;
      const assign = assignMap.get(sc.id);
      if (assign) {
        if (assign.backgroundId && validBgIds.has(assign.backgroundId)) {
          sc.backgroundId = assign.backgroundId;
        } else if (design.backgrounds.length > 0) {
          sc.backgroundId = design.backgrounds[idx % design.backgrounds.length].id;
        }
        if (assign.timeOfDay) sc.timeOfDay = assign.timeOfDay;
        if (assign.atmosphere) sc.atmosphere = assign.atmosphere;
        scenesUpdated++;
      } else if (design.backgrounds.length > 0 && (!opts.sceneIds || opts.sceneIds.includes(sc.id))) {
        sc.backgroundId = design.backgrounds[idx % design.backgrounds.length].id;
        scenesUpdated++;
      }
    });
  }

  project.updatedAt = new Date().toISOString();
  return {
    project,
    summary: { charactersCount, backgroundsCount, scenesUpdated },
  };
}
