import { z } from 'zod';
import type { ArtStyle, AspectRatio, AtmosphereEffect, DirectorIntensity, MovieProject, NicheId } from '../types.js';
import { CHARACTER_PRESETS } from '../engine/characters.js';
import { ATMOSPHERE_CATALOG, BACKGROUND_CATALOG } from '../engine/backgrounds.js';
import { normalizeBgmPreset, VALID_BGM_PRESETS } from '../audio/proceduralAudio.js';
import { PROP_CATALOG } from '../engine/props.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';
import { diversifyProjectBackgrounds } from './backgroundDiversifier.js';
import { unjustifiedRepeatRatio } from './location.js';
import { planLocations } from '../director/locationBible.js';
import {
  ANIMATIONS,
  cleanAge,
  cleanAnimation,
  cleanCrowd,
  cleanEmotion,
  cleanFaceDetails,
  cleanHeldItem,
  cleanLights,
  EMOTIONS,
  HELD_ITEMS,
} from './stagingSchema.js';

export type DialogueDensity = 'short' | 'medium' | 'deep';

export interface ScriptPromptOptions {
  topic: string;
  niche: NicheId;
  aspectRatio: AspectRatio;
  artStyle: ArtStyle;
  language: 'vi' | 'en';
  targetMinutes: number;
  dialogueDensity?: DialogueDensity;
  notes?: string;
  /** Đạo diễn tự động sau khi AI viết xong ('off' = tắt) */
  director?: DirectorIntensity | 'off';
  /** Cho AI đọc kịch bản & lập kế hoạch góc máy trước khi dựng (tốn thêm 1–vài lượt gọi AI). Mặc định bật. */
  directorAi?: boolean;
  /** Địa điểm không có bối cảnh vẽ sẵn phù hợp → AI vẽ riêng (chỉ các địa điểm đó). Mặc định bật. */
  drawWeakLocations?: boolean;
  /** Sau bản nháp, cho biên tập viên AI đọc lại & chuốt lời kể (thêm 1 lượt gọi AI). Mặc định bật. */
  editorPass?: boolean;
  /** Phim kể chuyện: AI kịch hóa vài khoảnh khắc thành đối đáp giữa nhân vật (thêm 1 lượt gọi AI). Mặc định bật. */
  dramatize?: boolean;
  /** Sau khi viết kịch bản xong, để AI tự thiết kế nhân vật & vẽ bối cảnh vector riêng cho phim */
  autoDesignVisuals?: boolean;
  /** Kể kiểu POV nhập vai: người xem "là" một nhân vật */
  pov?: PovPromptOptions;
}

export interface PovPromptOptions {
  /** Tên nhân vật người xem nhập vai (vd "Thoát Hoan") */
  name: string;
  person?: 'second' | 'first';
  /** Mở bằng khoảnh khắc cao trào rồi tua lại về đầu câu chuyện */
  coldOpen?: boolean;
}

/** Quy tắc viết kịch bản POV nhập vai */
export function povRules(pov: PovPromptOptions | undefined): string {
  if (!pov?.name?.trim()) return '';
  const name = pov.name.trim();
  const first = pov.person === 'first';
  return `
CHẾ ĐỘ POV NHẬP VAI (BẮT BUỘC):
- Người xem NHẬP VAI "${name}". Lời kể ở ${first ? `ngôi thứ nhất: "Ta là ${name}. Ta…"` : `ngôi thứ hai: "Bạn là ${name}. Bạn…"`} — mọi câu xoay quanh những gì nhân vật này thấy, nghe, nghĩ và quyết định. Nếu đây là phe địch/phản diện vẫn kể khách quan, đúng sử, không tô vẽ.
- Gọi nhân vật bằng "${first ? 'ta' : 'bạn'}" xuyên suốt; chỉ câu kêu gọi cuối phim mới nói với khán giả ("các bạn").
- "${name}" phải có trong "characters" (id riêng, "presetId", "side", "aliases" gồm tên gọi khác) và có trong "actors" của MỌI trường đoạn.
- Không khí như trò chơi nhập vai: thỉnh thoảng nêu con số trạng thái bằng câu ngắn ("Quân số: tám vạn.", "Nhiệm vụ: chiếm Thăng Long.").
- Ở khoảnh khắc quan trọng hãy nhắc đồ vật trên tay nhân vật (ấn vàng, bức thư, bản đồ, thanh kiếm, cuốn sách) — máy quay sẽ chuyển sang góc nhìn thứ nhất.${
    pov.coldOpen !== false
      ? `
- MỞ BẰNG CAO TRÀO: trường đoạn ĐẦU TIÊN là khoảnh khắc căng thẳng nhất (gần cuối câu chuyện), dừng ở một câu treo lơ lửng. Trường đoạn THỨ HAI quay về khởi đầu: thêm trường "rewindLabel" (vd "3 năm trước") và câu đầu mở bằng mốc đó ("Ba năm trước…"). Sau đó kể theo thời gian cho tới khi gặp lại khoảnh khắc mở đầu rồi kể tiếp kết cục.`
      : ''
  }`;
}

/**
 * Mỗi "scene" là một TRƯỜNG ĐOẠN: cùng địa điểm & thời điểm, lời kể là một đoạn văn liền mạch
 * (Đạo diễn tự chia thành nhiều góc máy theo từng câu). Ít mảnh hơn = ít đổi cảnh vô lý, kể chuyện liền hơn.
 */
const DENSITY_SPEC: Record<
  DialogueDensity,
  { wordsRange: string; sentences: string; avgSceneSec: number; exampleVi: string }
> = {
  short: {
    wordsRange: '35–60 từ',
    sentences: '3–4 câu dồn dập, có 1 câu cực ngắn để nhấn',
    avgSceneSec: 16,
    exampleVi:
      'Năm 1396, cả kinh thành xôn xao. Hồ Quý Ly ra lệnh: mọi đồng tiền đồng phải nộp vào kho, đổi lấy những tờ giấy in hoa văn. Ai làm giả? Chém. Ai giấu tiền đồng? Cũng chém. Lần đầu tiên, người Việt cầm tiền giấy trên tay.',
  },
  medium: {
    wordsRange: '70–120 từ',
    sentences: '5–8 câu thành một đoạn kể liền mạch, câu dài câu ngắn xen kẽ',
    avgSceneSec: 32,
    exampleVi:
      'Mùa xuân năm 1396, kho bạc nhà Trần gần như cạn sạch. Đồng để đúc tiền thì thiếu, trong khi phương Bắc đang lăm le. Giữa lúc ấy, Hồ Quý Ly đưa ra một quyết định khiến cả triều đình sững sờ: thu hết tiền đồng trong dân, đổi sang tiền giấy Thông bảo hội sao. Bảy mệnh giá, mỗi tờ in một hình riêng — rong, sóng, mây, rùa, lân, phượng, rồng. Người dân ngơ ngác. Cả đời họ quen với những đồng xu nặng trĩu trong túi, giờ lại phải tin vào một mảnh giấy mỏng. Và triều đình biết rõ điều đó.',
  },
  deep: {
    wordsRange: '120–170 từ',
    sentences: '8–11 câu: kể diễn biến, chi tiết giác quan, phân tích ngắn, kết bằng câu móc sang đoạn sau',
    avgSceneSec: 50,
    exampleVi:
      'Mùa xuân năm 1396, kho bạc nhà Trần gần như cạn sạch. Đồng để đúc tiền thì thiếu, binh lính cần lương, còn phương Bắc thì đang lăm le. Giữa lúc ấy, Hồ Quý Ly — người nắm thực quyền trong triều — đưa ra một quyết định khiến các đại thần sững sờ: thu hết tiền đồng trong dân, đổi sang tiền giấy Thông bảo hội sao. Bảy mệnh giá, mỗi tờ in một hình riêng: rong, sóng, mây, rùa, lân, phượng, rồng. Luật đi kèm vô cùng nghiêm khắc. Ai làm giả, xử tử, tịch thu tài sản. Ai cố giữ tiền đồng, cũng bị trị tội. Nhìn từ hôm nay, đây là một trong những cuộc cải cách tiền tệ táo bạo nhất châu Á thời bấy giờ. Nhưng với người nông dân ngoài chợ, cầm một tờ giấy mỏng thay cho nắm tiền đồng nặng tay là chuyện chẳng dễ tin chút nào.',
  },
};

/** Số trường đoạn mỗi chương cho video dài (chia đều thời lượng mục tiêu). */
export function sequencesPerChapter(opts: Pick<ScriptPromptOptions, 'targetMinutes' | 'aspectRatio' | 'dialogueDensity'>, chapters: number): number {
  const density: DialogueDensity = opts.dialogueDensity ?? (opts.aspectRatio === '9:16' ? 'short' : 'medium');
  const total = (opts.targetMinutes * 60) / DENSITY_SPEC[density].avgSceneSec;
  return Math.max(2, Math.min(10, Math.round(total / Math.max(1, chapters))));
}

/** Quy tắc kể chuyện chung cho mọi lời gọi viết kịch bản */
function storytellingRules(spec: (typeof DENSITY_SPEC)[DialogueDensity], vertical: boolean): string {
  return `QUY TẮC KỂ CHUYỆN (QUAN TRỌNG NHẤT):
- Mỗi phần tử trong "scenes" là một TRƯỜNG ĐOẠN: diễn ra ở MỘT địa điểm, MỘT thời điểm, dài khoảng ${spec.avgSceneSec} giây. Ghi địa điểm cụ thể vào trường "location" (vd "Điện Thái Hòa, Phú Xuân", "Đèo Tam Điệp", "Chợ quê ven sông").
- Lời kể của trường đoạn là MỘT ĐOẠN VĂN LIỀN MẠCH ${spec.wordsRange} (${spec.sentences}) đặt trong MỘT dialogue của người kể. Hệ thống tự chia đoạn văn thành nhiều góc máy theo từng câu — KHÔNG được tách mỗi câu thành một cảnh riêng.
- Đoạn kể luôn do NGƯỜI KỂ đọc: characterId "narrator" (speakerName "Người kể") hoặc nhân vật MC dẫn chuyện của kênh — KHÔNG gán đoạn kể cho nhân vật lịch sử (vua, tướng…).
- Được chèn thêm tối đa 1 dialogue ngắn (≤ 25 từ) là LỜI NHÂN VẬT nói trực tiếp (characterId của nhân vật đó, ở ngôi thứ nhất) khi có câu nói nổi tiếng hoặc khoảnh khắc kịch tính.
- Câu đầu của mỗi trường đoạn PHẢI nối với trường đoạn trước: nối thời gian ("Ba năm sau…", "Đêm ấy…"), nhân quả ("Chính vì thế…"), hoặc đối lập ("Nhưng…"). Người xem phải thấy một câu chuyện chảy liền, không phải các mẩu tin rời.
- Nhịp câu: xen câu dài kể chi tiết với câu rất ngắn 2–6 từ để nhấn ("Và rồi, ông thua."). Không mở đầu nhiều câu giống nhau, không lạm dụng "Bạn có biết".
- Kể bằng chi tiết cụ thể: tên người, địa danh, năm, con số, âm thanh, màu sắc, thời tiết, cảm xúc nhân vật. Tránh câu chung chung sáo rỗng.
- Cung truyện cả phim: ${vertical ? 'hook gắt 3 giây → tình huống → leo thang → cú twist/hé lộ → kết + kêu gọi' : 'hook gây tò mò → bối cảnh → mâu thuẫn → leo thang → cao trào → hệ quả → ý nghĩa hôm nay → kêu gọi'}. Mỗi trường đoạn kết bằng một ý móc sang trường đoạn sau.
- BỐI CẢNH: chọn backgroundId khớp đúng địa điểm & thời đại của trường đoạn. Hai trường đoạn liền nhau cùng địa điểm thì GIỮ NGUYÊN backgroundId và "location" (đổi timeOfDay/atmosphere nếu thời gian đổi). Chỉ đổi bối cảnh khi câu chuyện thật sự chuyển địa điểm.`;
}

const VALID_BG_IDS = BACKGROUND_CATALOG.map((b) => b.id);
const VALID_ATMOSPHERE_IDS = ATMOSPHERE_CATALOG.map((a) => a.id);
const VALID_PROP_IDS = PROP_CATALOG.map((p) => p.id);
const VALID_CHAR_IDS = CHARACTER_PRESETS.map((c) => c.id);

function formatBgLabels(ids: string[]): string {
  return ids
    .map((id) => {
      const meta = BACKGROUND_CATALOG.find((b) => b.id === id);
      return meta ? `${id} (${meta.name})` : id;
    })
    .join(', ');
}

export function buildSingleShotScriptPrompt(opts: ScriptPromptOptions): string {
  const niche = NICHE_PACKS[opts.niche] ?? NICHE_PACKS.history;
  const density: DialogueDensity =
    opts.dialogueDensity ?? (opts.aspectRatio === '9:16' ? 'short' : 'medium');
  const spec = DENSITY_SPEC[density];
  const sceneCount = Math.max(
    3,
    Math.min(24, Math.round((opts.targetMinutes * 60) / spec.avgSceneSec))
  );

  return `Bạn là đạo diễn & biên kịch chuyên xây kênh YouTube/TikTok triệu view cho chủ đề "${niche.name}".
Hãy viết kịch bản phim hoạt hình 2D hoàn chỉnh dưới dạng JSON thuần (KHÔNG giải thích ngoài JSON) cho chủ đề:
"${opts.topic}"

THÔNG SỐ YÊU CẦU:
- Ngôn ngữ: ${opts.language === 'vi' ? 'Tiếng Việt tự nhiên, giàu thông tin, cuốn hút' : 'English, rich storytelling'}
- Khổ hình: ${opts.aspectRatio} (${opts.aspectRatio === '9:16' ? 'TikTok/Shorts/Facebook Reels: mở đầu Hook cực gắt trong 3 giây đầu, hiểu được cả khi tắt tiếng' : 'YouTube ngang: kể chuyện mạch lạc, có chiều sâu'})
- Số trường đoạn mục tiêu: khoảng ${sceneCount} (~${opts.targetMinutes} phút).

${storytellingRules(spec, opts.aspectRatio === '9:16')}
${povRules(opts.pov)}

- Tra cứu thông tin chính xác và ghi nguồn vào mảng "sources".
- Mỗi trường đoạn thêm trường "notes": 1–2 câu mô tả HÌNH ẢNH chính muốn thấy (vật thể, con số, hành động nhân vật) để Đạo diễn tự động dàn dựng.
${opts.notes ? `- Ghi chú thêm: ${opts.notes}` : ''}

DANH SÁCH ID HỢP LỆ (CHỈ DÙNG CÁC ID SAU):
- characterId preset có thể dùng: ${VALID_CHAR_IDS.join(', ')} (hoặc tự đặt id mới kèm định nghĩa trong "characters")
- backgroundId ưu tiên cho ngách này: ${formatBgLabels(niche.recommendedBackgrounds)}
- Tất cả backgroundId hỗ trợ (${VALID_BG_IDS.length} bối cảnh): ${VALID_BG_IDS.join(', ')}
- CHỈ chọn backgroundId hợp thời đại & nội dung của câu chuyện "${opts.topic}" (ví dụ phim lịch sử cổ chỉ dùng bối cảnh cổ trang/lịch sử, không dùng văn phòng hiện đại/rạp phim/mạng AI/đáy biển trừ khi nội dung thật sự nói tới).
- bgm hợp lệ: ${VALID_BGM_PRESETS.join(', ')}
- atmosphere hợp lệ: ${VALID_ATMOSPHERE_IDS.join(', ')}
- propId: ${VALID_PROP_IDS.join(', ')}
- emotion: ${EMOTIONS.join(', ')}
- animation: ${ANIMATIONS.join(', ')} (hold/raise/pull/push = cầm, giơ cao, kéo, đẩy đồ vật)
- holding (đồ cầm tay của actor): ${HELD_ITEMS.join(', ')}
- sfx: none, pop, whoosh, coin, stamp, drum, ding, alert, paper
${DRESSING_HINT}

CẤU TRÚC JSON BẮT BUỘC:
{
  "title": "Tên phim thu hút",
  "niche": "${opts.niche}",
  "aspectRatio": "${opts.aspectRatio}",
  "artStyle": "${opts.artStyle}",
  "bgm": "${niche.recommendedBgm}",
  "language": "${opts.language}",
  "sources": [{"title": "Tên nguồn / tài liệu", "url": "https://..."}],
  "characters": [
    {"id": "nong_dan", "name": "Bác nông dân", "role": "Người dân", "gender": "male"}
  ],
  "chapters": [{"id": "ch1", "title": "Chương 1: Mở đầu"}],
  "scenes": [
    {
      "id": "sc1",
      "chapterId": "ch1",
      "title": "Tên ngắn của trường đoạn",
      "location": "Triều đình nhà Trần, kinh thành Thăng Long",
      "notes": "Cận cảnh cuộn giấy chiếu chỉ, nhân vật chỉ tay vào năm 1396",
      "duration": ${spec.avgSceneSec},
      "backgroundId": "${niche.recommendedBackgrounds[0]}",
      "timeOfDay": "day",
      "atmosphere": "sunbeams",
      "actors": [
        {"id": "a1", "characterId": "${niche.recommendedCharacters[0]}", "x": 0.35, "y": 0.85, "scale": 1, "flipX": false, "emotion": "surprised", "animation": "talk"}
      ],
      "texts": [
        {"id": "t1", "text": "CÂU HOOK NGẮN", "startTime": 0.2, "duration": 3.5, "x": 0.5, "y": 0.16, "fontSize": 46, "color": "#fef08a", "bgColor": "#1e293b", "style": "banner", "effect": "pop"}
      ],
      "dialogues": [
        {"id": "d1", "characterId": "${niche.recommendedCharacters[0]}", "speakerName": "Người dẫn", "text": "${spec.exampleVi}", "startTime": 0.2, "duration": ${spec.avgSceneSec - 0.5}}
      ],
      "actions": [],
      "props": [
        {"id": "p1", "propId": "${niche.recommendedProps[0]}", "label": "1396", "x": 0.65, "y": 0.45, "scale": 1, "startTime": 0.8, "duration": 3.0, "sfx": "pop", "entrance": "pop"}
      ]
    }
  ]
}
Chỉ trả về JSON hợp lệ.`;
}

export function buildOutlinePrompt(opts: ScriptPromptOptions): string {
  const niche = NICHE_PACKS[opts.niche] ?? NICHE_PACKS.history;
  const chapterCount = opts.targetMinutes >= 20 ? 8 : opts.targetMinutes >= 10 ? 5 : 3;

  return `Bạn là tổng đạo diễn xây kênh YouTube dài (${opts.targetMinutes} phút) cho chủ đề "${niche.name}".
Hãy lập DÀN Ý CHIA CHƯƠNG & BẢNG NHÂN VẬT CỐ ĐỊNH (đảm bảo nhân vật không đổi mặt giữa các chương) cho chủ đề:
"${opts.topic}"

Trả về JSON thuần theo mẫu:
{
  "title": "Tên phim chuẩn SEO CTR cao",
  "niche": "${opts.niche}",
  "bgm": "${niche.recommendedBgm}",
  "sources": [{"title": "Nguồn tham khảo uy tín", "url": "https://..."}],
  "characters": [
    {"id": "mc_dan_chuyen", "name": "MC Dẫn chuyện", "role": "Người dẫn", "presetId": "${niche.recommendedCharacters[0]}"}
  ],
  "chapters": [
    {"id": "ch1", "title": "Chương 1: Hook & Đặt vấn đề", "summary": "Tóm tắt nội dung chương 1 và các sự kiện chính", "targetScenes": ${sequencesPerChapter(opts, chapterCount)}}
  ]
}
Yêu cầu đúng ${chapterCount} chương logic, hấp dẫn, có cao trào giữ chân mỗi 2–3 phút. Chỉ trả về JSON.`;
}

export function buildChapterScenesPrompt(params: {
  topic: string;
  niche: NicheId;
  aspectRatio: AspectRatio;
  language: 'vi' | 'en';
  chapterId: string;
  chapterTitle: string;
  chapterSummary: string;
  targetScenes: number;
  characterIds: string[];
  dialogueDensity?: DialogueDensity;
  previousSummary?: string;
  pov?: PovPromptOptions;
  /** Chương đầu tiên (mở bằng cao trào khi POV) */
  firstChapter?: boolean;
}): string {
  const nichePack = NICHE_PACKS[params.niche] ?? NICHE_PACKS.history;
  const density: DialogueDensity =
    params.dialogueDensity ?? (params.aspectRatio === '9:16' ? 'short' : 'medium');
  const spec = DENSITY_SPEC[density];

  return `Hãy viết chi tiết ${params.targetScenes} trường đoạn hoạt hình cho:
- Phim: "${params.topic}"
- Chương hiện tại: "${params.chapterTitle}" (${params.chapterSummary})
${params.previousSummary ? `- Mạch trước đó: ${params.previousSummary}` : ''}
- CHỈ DÙNG characterId trong danh sách: ${params.characterIds.join(', ')} (hoặc "narrator" cho lời thoại thuyết minh).
- timeOfDay: day/sunset/night; atmosphere: ${VALID_ATMOSPHERE_IDS.join('/')}
- CHỈ chọn backgroundId cùng thời đại/ngách và sát nghĩa nhất với địa điểm của trường đoạn.

${storytellingRules(spec, params.aspectRatio === '9:16')}
${povRules(params.pov && { ...params.pov, coldOpen: params.firstChapter ? params.pov.coldOpen : false })}

- backgroundId ưu tiên cho ngách: ${formatBgLabels(nichePack.recommendedBackgrounds)}
- Toàn bộ backgroundId hợp lệ: ${VALID_BG_IDS.join(', ')}
- propId hợp lệ: ${VALID_PROP_IDS.join(', ')}
- emotion: ${EMOTIONS.join(', ')}
- animation: ${ANIMATIONS.join(', ')}
- holding: ${HELD_ITEMS.join(', ')}
${DRESSING_HINT}
- Ngôn ngữ: ${params.language === 'vi' ? 'Tiếng Việt' : 'English'}

Trả về JSON thuần dạng:
{
  "scenes": [
    {
      "id": "${params.chapterId}_sc1",
      "chapterId": "${params.chapterId}",
      "title": "Tên trường đoạn",
      "location": "Địa điểm cụ thể của trường đoạn",
      "notes": "1–2 câu mô tả hình ảnh muốn thấy (vật thể, con số, hành động)",
      "duration": ${spec.avgSceneSec},
      "backgroundId": "${nichePack.recommendedBackgrounds[0]}",
      "timeOfDay": "day",
      "atmosphere": "sunbeams",
      "actors": [{"id": "a1", "characterId": "${params.characterIds[0] || 'mc_dan_chuyen'}", "x": 0.35, "y": 0.85, "scale": 1, "flipX": false, "emotion": "neutral", "animation": "talk"}],
      "texts": [],
      "dialogues": [{"id": "d1", "characterId": "narrator", "speakerName": "Người kể", "text": "${spec.exampleVi}", "startTime": 0.2, "duration": ${spec.avgSceneSec - 0.5}}],
      "actions": [],
      "props": []
    }
  ]
}`;
}

export function buildExpandScriptPrompt(project: MovieProject, targetWordsPerScene = 45): string {
  const scenesList = project.scenes
    .map((s, i) => {
      const text = s.dialogues.map((d) => d.text).join(' ');
      return `Cảnh ${i + 1} (${s.id} - "${s.title}"): ${text}`;
    })
    .join('\n');

  return `Hãy viết mở rộng và làm giàu nội dung lời thoại cho bộ phim "${project.title}" để mỗi cảnh dài khoảng ${targetWordsPerScene} từ (2–3 câu tự nhiên, cuốn hút, thêm chi tiết/ví dụ thú vị nhưng giữ đúng mạch truyện).

Kịch bản hiện tại:
${scenesList}

Trả về JSON thuần theo đúng ID cảnh:
{
  "expandedScenes": [
    { "sceneId": "sc1", "text": "Lời thoại mới 2-3 câu đầy đặn hơn..." }
  ]
}`;
}

export function buildChannelEvalPrompt(project: MovieProject): string {
  const scriptLines = project.scenes
    .map((s, i) => {
      const dlg = s.dialogues.map((d) => `${d.speakerName}: ${d.text}`).join(' | ');
      return `Cảnh ${i + 1} (${s.duration}s) [${s.title}]: ${dlg}`;
    })
    .join('\n');

  return `Bạn là chuyên gia chiến lược YouTube, TikTok & Facebook Reels (Retention & Packaging Expert).
Hãy đánh giá kịch bản sau cho kênh "${NICHE_PACKS[project.niche]?.name ?? project.niche}":

Tiêu đề: ${project.title}
Khổ hình: ${project.aspectRatio}
Kịch bản:
${scriptLines}

Hãy trả lời rõ bằng tiếng Việt theo 4 phần:
1. Chấm điểm 0–100 cho YouTube, TikTok và Facebook Reels (giải thích lý do; lưu ý Reels tự phát không tiếng và được đẩy mạnh nhờ lượt chia sẻ).
2. Nhận xét Hook 3–10 giây đầu và đề xuất 3 câu Hook thay thế mạnh hơn.
3. Chỉ rõ những cảnh bị dài dòng/nhàm chán và cách cắt nhịp giữ chân.
4. Gợi ý 5 Tiêu đề CTR cao + Ý tưởng Thumbnail 3 yếu tố + 1 caption Facebook Reels kèm lời mời chia sẻ.`;
}

/** Hướng dẫn dàn cảnh (quần chúng, ánh sáng, ảnh tư liệu) — tùy chọn, dùng khi lời kể cần */
/** Nhân vật tự diễn: nhân vật trong truyện lên hình, người dẫn lồng tiếng */
const STORY_CAST_HINT = `- NHÂN VẬT TỰ DIỄN (phim kể chuyện/lịch sử): người dẫn chủ yếu LỒNG TIẾNG; nhân vật trong truyện mới là người đứng trên sân khấu.
  • "characters" phải có MỌI nhân vật chính đang hành động trong truyện (cả phe địch), mỗi người: "presetId" (nhân vật mẫu gần nhất: ${CHARACTER_PRESETS.map((p) => p.id).join(', ')}), "side": "ally|enemy|neutral", "aliases": ["danh xưng + tên", "tên gọi khác"] để nhận ra họ trong lời kể.
  • "actors" của mỗi scene là nhân vật trong truyện có mặt ở trường đoạn đó (không đặt người dẫn, trừ cảnh mở đầu gây tò mò và cảnh kêu gọi cuối).
  • Câu NÓI TRỰC TIẾP của nhân vật (lời thề, câu nói nổi tiếng, đối đáp) tách thành dialogue riêng với "characterId" của chính nhân vật đó và "to": id người nghe — họ sẽ tự nói bằng giọng riêng, người nghe quay sang phản ứng.
  • Đừng để cả phim chỉ một người kể: ở các khoảnh khắc đối mặt / ra lệnh / dụ hàng / bàn kế, cho nhân vật đối đáp 2–4 lượt ngắn (≤ 18 từ/lượt, xưng hô đúng thời đại/quan hệ — lịch sử: ta/ngươi; đời thường: mẹ/con, anh/em…, không thêm năm/con số mới). Truyện đời thường: nhân vật là người trong truyện (mẹ, con, bạn…), cho họ ôm, an ủi, cãi nhau, bắt tay khi lời kể có những việc đó.`;

const DRESSING_HINT = `- Tùy chọn dàn cảnh trong mỗi scene (chỉ thêm khi lời kể thật sự nói tới):
  • "crowd": [{"characterId": "linh_tay_son", "count": 5, "x0": 0.45, "x1": 0.92, "y": 0.8, "animation": "pull", "emotions": ["determined","angry"], "holding": "spear", "ropeToX": 1.05}] — đoàn quân/dân làng cùng làm một việc (ropeToX: kéo dây tới vật ở điểm x).
  • "lights": [{"kind": "lamp|candle|fire|torch|window|moon", "x": 0.25, "y": 0.84}] — cảnh có đèn dầu, nến, đống lửa… (phần còn lại tối dần).
  • prop ảnh tư liệu: thêm "frame": "photo", "caption": "chú thích ngắn", "source": "nguồn" vào prop.
  • actor: "holding" để nhân vật cầm đồ vật (vd tướng cầm kiếm, lính cầm giáo).
${STORY_CAST_HINT}`;

const RawProjectSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).default('Phim AI Mới'),
  niche: z.string().optional(),
  aspectRatio: z.enum(['16:9', '9:16']).optional(),
  artStyle: z.enum(['handdrawn', 'flat', 'paper', 'comic']).optional(),
  bgm: z.string().optional(),
  language: z.enum(['vi', 'en']).optional(),
  notes: z.string().optional(),
  sources: z.array(z.object({ title: z.string(), url: z.string().optional(), snippet: z.string().optional() })).optional(),
  characters: z.array(z.record(z.any())).optional(),
  chapters: z.array(z.object({ id: z.string(), title: z.string(), summary: z.string().optional() })).optional(),
  scenes: z.array(z.record(z.any())).min(1),
});

export function extractJsonBlock(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function repairAndValidateProjectJson(
  rawText: string,
  defaults: Partial<{ niche: NicheId; aspectRatio: AspectRatio; artStyle: ArtStyle; language: 'vi' | 'en' }> = {}
): { ok: true; project: MovieProject } | { ok: false; error: string } {
  try {
    let jsonStr = extractJsonBlock(rawText);
    // Remove trailing commas before } or ]
    jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');
    const parsed = JSON.parse(jsonStr);
    const validated = RawProjectSchema.parse(parsed);

    const niche = (['history', 'science', 'finance', 'psychology', 'story', 'tech'].includes(
      validated.niche || ''
    )
      ? validated.niche
      : defaults.niche ?? 'history') as NicheId;

    const aspectRatio = validated.aspectRatio ?? defaults.aspectRatio ?? '16:9';
    const artStyle = validated.artStyle ?? defaults.artStyle ?? 'handdrawn';
    const language = validated.language ?? defaults.language ?? 'vi';

    // Normalize characters against CHARACTER_PRESETS
    const characters = (validated.characters ?? []).map((c: any, idx: number) => {
      const preset =
        CHARACTER_PRESETS.find((p) => p.id === (c.presetId || c.id)) ??
        CHARACTER_PRESETS[idx % CHARACTER_PRESETS.length];
      return {
        ...preset,
        id: String(c.id || preset.id),
        name: String(c.name || preset.name),
        role: String(c.role || preset.role),
        gender: c.gender === 'female' || c.gender === 'robot' ? c.gender : preset.gender,
        ...(cleanAge(c.age) ? { age: cleanAge(c.age) } : {}),
        ...(cleanFaceDetails(c.faceDetails) ? { faceDetails: cleanFaceDetails(c.faceDetails) } : {}),
        ...(typeof c.pantsColor === 'string' && /^#[0-9a-f]{6}$/i.test(c.pantsColor) ? { pantsColor: c.pantsColor } : {}),
        ...(c.side === 'ally' || c.side === 'enemy' || c.side === 'neutral' ? { side: c.side } : {}),
        ...(Array.isArray(c.aliases) && c.aliases.length
          ? { aliases: c.aliases.map((a: unknown) => String(a).trim()).filter((a: string) => a.length >= 2).slice(0, 5) }
          : {}),
      };
    });

    // Ensure every character referenced in scenes exists
    const ensureChar = (cid: string) => {
      if (cid === 'narrator') return;
      if (!characters.some((c) => c.id === cid)) {
        const preset = CHARACTER_PRESETS.find((p) => p.id === cid) ?? CHARACTER_PRESETS[0];
        characters.push({ ...preset, id: cid });
      }
    };

    const scenes = validated.scenes.map((sc: any, sIdx: number) => {
      const recommended = NICHE_PACKS[niche].recommendedBackgrounds;
      const bgId = VALID_BG_IDS.includes(sc.backgroundId)
        ? sc.backgroundId
        : recommended[sIdx % recommended.length] || 'cho_que';
      const atmosphere: AtmosphereEffect = VALID_ATMOSPHERE_IDS.includes(sc.atmosphere)
        ? sc.atmosphere
        : 'none';

      const actors = Array.isArray(sc.actors)
        ? sc.actors.map((a: any, aIdx: number) => {
            const cid = String(a.characterId || CHARACTER_PRESETS[0].id);
            ensureChar(cid);
            return {
              id: String(a.id || `act_${sIdx}_${aIdx}`),
              characterId: cid,
              x: typeof a.x === 'number' ? Math.max(0.1, Math.min(0.9, a.x)) : 0.3 + aIdx * 0.35,
              y: typeof a.y === 'number' ? Math.max(0.55, Math.min(0.96, a.y)) : 0.85,
              scale: typeof a.scale === 'number' ? a.scale : 1,
              flipX: Boolean(a.flipX),
              emotion: cleanEmotion(a.emotion),
              animation: cleanAnimation(a.animation),
              ...(cleanHeldItem(a.holding) ? { holding: cleanHeldItem(a.holding) } : {}),
            };
          })
        : [];

      let dlgCursor = 0.2;
      const dialogues = Array.isArray(sc.dialogues)
        ? sc.dialogues.map((d: any, dIdx: number) => {
            const text = String(d.text || '').trim();
            const estDur = Math.max(1.8, Number((text.split(/\s+/).filter(Boolean).length / 2.4).toFixed(1)));
            const dur =
              typeof d.duration === 'number' ? Math.max(estDur * 0.85, d.duration) : estDur;
            const startTime =
              typeof d.startTime === 'number' && d.startTime >= dlgCursor ? d.startTime : dlgCursor;
            dlgCursor = Number((startTime + dur + 0.25).toFixed(2));
            return {
              id: String(d.id || `dlg_${sIdx}_${dIdx}`),
              characterId: String(d.characterId || 'narrator'),
              speakerName: String(d.speakerName || 'Người kể'),
              text,
              startTime,
              duration: Number(dur.toFixed(1)),
              // Câu nói trực tiếp hướng tới ai (để người nghe quay sang, dựng đối đáp)
              ...(typeof (d.to ?? d.toCharacterId) === 'string' && (d.to ?? d.toCharacterId).trim()
                ? { toCharacterId: String(d.to ?? d.toCharacterId).trim() }
                : {}),
              ...(d.dramatized === true ? { dramatized: true } : {}),
            };
          })
        : [];

      const texts = Array.isArray(sc.texts)
        ? sc.texts.map((t: any, tIdx: number) => ({
            id: String(t.id || `txt_${sIdx}_${tIdx}`),
            text: String(t.text || ''),
            startTime: typeof t.startTime === 'number' ? t.startTime : 0.2,
            duration: typeof t.duration === 'number' ? t.duration : 2.8,
            x: typeof t.x === 'number' ? t.x : 0.5,
            y: typeof t.y === 'number' ? t.y : 0.16,
            fontSize: typeof t.fontSize === 'number' ? t.fontSize : 42,
            color: String(t.color || '#fef08a'),
            bgColor: String(t.bgColor || '#1e293b'),
            style: t.style || 'banner',
            effect: t.effect || 'pop',
            ...(t.sfx ? { sfx: t.sfx } : {}),
          }))
        : [];

      const props = Array.isArray(sc.props)
        ? sc.props.map((p: any, pIdx: number) => ({
            id: String(p.id || `prp_${sIdx}_${pIdx}`),
            propId: VALID_PROP_IDS.includes(p.propId) ? p.propId : PROP_CATALOG[0].id,
            label: p.label ? String(p.label) : undefined,
            chartData: Array.isArray(p.chartData) ? p.chartData.map(Number) : undefined,
            x: typeof p.x === 'number' ? p.x : 0.5,
            y: typeof p.y === 'number' ? p.y : 0.45,
            scale: typeof p.scale === 'number' ? p.scale : 1,
            startTime: typeof p.startTime === 'number' ? p.startTime : 0.5,
            duration: typeof p.duration === 'number' ? p.duration : 2.5,
            sfx: p.sfx || 'pop',
            entrance: p.entrance || 'pop',
            ...(p.frame === 'photo' ? { frame: 'photo' as const } : {}),
            ...(typeof p.caption === 'string' && p.caption.trim() ? { caption: p.caption.trim().slice(0, 80) } : {}),
            ...(typeof p.source === 'string' && p.source.trim() ? { source: p.source.trim().slice(0, 80) } : {}),
          }))
        : [];

      const actions = Array.isArray(sc.actions) ? sc.actions : [];

      const maxDlgEnd = dialogues.reduce((m: number, d: any) => Math.max(m, d.startTime + d.duration), 0);
      const duration = Math.max(
        2.5,
        typeof sc.duration === 'number' ? sc.duration : 4.5,
        maxDlgEnd + 0.3
      );

      return {
        id: String(sc.id || `sc_${sIdx + 1}`),
        chapterId: sc.chapterId ? String(sc.chapterId) : 'ch1',
        title: String(sc.title || `Cảnh ${sIdx + 1}`),
        duration: Number(duration.toFixed(1)),
        backgroundId: bgId,
        timeOfDay: sc.timeOfDay === 'sunset' || sc.timeOfDay === 'night' ? sc.timeOfDay : 'day',
        atmosphere,
        camera: sc.camera ?? { startZoom: 1, endZoom: 1.03, panX: 0, panY: 0 },
        transition: sc.transition,
        ...(typeof sc.notes === 'string' && sc.notes.trim() ? { notes: sc.notes.trim() } : {}),
        ...(typeof sc.location === 'string' && sc.location.trim() ? { location: sc.location.trim().slice(0, 80) } : {}),
        ...(typeof sc.rewindLabel === 'string' && sc.rewindLabel.trim() ? { rewindLabel: sc.rewindLabel.trim().slice(0, 30) } : {}),
        ...(Array.isArray(sc.shots) && sc.shots.length > 0 ? { shots: sc.shots } : {}),
        actors,
        texts,
        dialogues,
        actions,
        props,
        ...(() => {
          const key = String(sc.id || sIdx + 1);
          const crowd = cleanCrowd(sc.crowd, key, (cid) => {
            const ok = characters.some((c: any) => c.id === cid) || CHARACTER_PRESETS.some((p) => p.id === cid);
            if (ok) ensureChar(cid);
            return ok;
          });
          const lights = cleanLights(sc.lights, key);
          return {
            ...(crowd ? { crowd } : {}),
            ...(lights ? { lights } : {}),
            ...(typeof sc.darkness === 'number' ? { darkness: Math.max(0, Math.min(0.9, sc.darkness)) } : {}),
          };
        })(),
      };
    });

    if (characters.length === 0) {
      characters.push({ ...CHARACTER_PRESETS[0] });
    }

    let project: MovieProject = {
      id: validated.id || `proj-${Date.now().toString(36)}`,
      title: validated.title,
      niche,
      aspectRatio,
      artStyle,
      bgm: normalizeBgmPreset(validated.bgm, NICHE_PACKS[niche].recommendedBgm),
      bgmVolume: 0.35,
      defaultTransition: 'fade',
      language,
      narratorVoice: language === 'vi' ? 'vi-VN-NamMinhNeural' : 'en-US-GuyNeural',
      narratorRate: 1.0,
      showSubtitles: true,
      updatedAt: new Date().toISOString(),
      notes: validated.notes || '',
      sources: validated.sources ?? [],
      characters,
      chapters:
        validated.chapters && validated.chapters.length > 0
          ? validated.chapters
          : [{ id: 'ch1', title: 'Phần 1' }],
      scenes,
    };

    // If AI output repeated the same background across >50% consecutive scenes, auto-diversify
    // (cảnh liền nhau cùng "location" là liền mạch hợp lệ, không tính là lặp)
    if (project.scenes.length >= 4 && unjustifiedRepeatRatio(project) > 0.5) {
      project = diversifyProjectBackgrounds(project);
    }
    // Sổ địa điểm: mỗi địa điểm một bối cảnh, sửa chỗ AI chọn lệch rõ với tên địa điểm
    if (project.scenes.some((s) => s.location)) project = planLocations(project).project;

    return { ok: true, project };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'JSON không đúng cấu trúc phim. Hãy kiểm tra lại dấu ngoặc và các trường bắt buộc.',
    };
  }
}
