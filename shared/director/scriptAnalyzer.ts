/**
 * Phân tích kịch bản: tách lời thoại thành các "nhịp" (beat) theo câu, gắn mốc thời gian,
 * nhận diện loại nhịp (hook, câu hỏi, con số, bước ngoặt, cảnh báo…) và gợi ý đạo cụ
 * theo từ khóa. Kết quả là đầu vào cho Đạo diễn tự động (autoDirector.ts).
 */
import type { DialogueClip, EmotionId, AnimationId, MovieProject, Scene, ShotHint } from '../types.js';
import { getDialogueWordTimings } from '../engine/timeline.js';
import { hasWholePhrase } from '../utils/backgroundDiversifier.js';

export type BeatType =
  | 'hook'
  | 'question'
  | 'number'
  | 'list'
  | 'contrast'
  | 'reveal'
  | 'warning'
  | 'positive'
  | 'negative'
  | 'cta'
  | 'explain';

export interface Beat {
  index: number;
  type: BeatType;
  text: string;
  dialogueId: string;
  speakerCharacterId: string;
  /** Thời gian tương đối trong cảnh (giây) */
  start: number;
  end: number;
  /** Cụm chữ nhấn mạnh ngắn (≤ 6 từ) để in lên màn hình */
  keyPhrase: string;
  /** Con số/năm/phần trăm tìm thấy, ví dụ "1396", "72 giờ", "50%" */
  numberToken?: string;
  year?: number;
  percent?: number;
  listOrdinal?: number;
  propId?: string;
  emotion: EmotionId;
  animation: AnimationId;
  /** Các trường dưới đây do AI hỗ trợ đặt (aiShotPlan.ts) */
  fromAi?: boolean;
  cameraHint?: ShotHint;
  aiVisual?: string;
  /** AI chủ động đề xuất in chữ cho câu này */
  aiText?: boolean;
  /** AI cho rằng câu này không cần chữ trên màn hình */
  noText?: boolean;
  /** Nhân vật AI muốn có mặt ở câu này (chế độ tự diễn) */
  aiCast?: string[];
}

export interface SceneAnalysis {
  sceneId: string;
  beats: Beat[];
  /** Nhịp chiếm ưu thế của cả cảnh */
  mood: 'tense' | 'curious' | 'upbeat' | 'sad' | 'neutral';
  years: number[];
}

const RE = {
  question: /\?\s*$|^(tại sao|vì sao|liệu|có bao giờ|bạn có biết|điều gì|làm sao|why|what if|how|did you know)/i,
  contrast: /(^|\s)(nhưng|tuy nhiên|ngược lại|thế nhưng|trái lại|mặt khác|but|however|instead)(\s|,)/i,
  reveal: /(sự thật|bí mật|hóa ra|thực ra|bất ngờ|không ai ngờ|ít ai biết|điều thú vị|the truth|secret|turns out|surprisingly)/i,
  warning: /(cảnh báo|nguy hiểm|sai lầm|đừng bao giờ|coi chừng|cẩn thận|rủi ro|tử hình|xử tử|mất mạng|warning|danger|mistake|never)/i,
  positive: /(thành công|chiến thắng|tuyệt vời|hạnh phúc|vui mừng|giàu|lợi nhuận|tăng trưởng|vĩ đại|kỳ tích|success|win|amazing|great)/i,
  negative: /(thất bại|đau khổ|nghèo|đói|sụp đổ|mất trắng|buồn|lo âu|căng thẳng|trì hoãn|khổ|failure|collapse|sad|stress)/i,
  cta: /(đăng ký|theo dõi|follow|bình luận|chia sẻ|subscribe|comment|share|bấm vào|xem tiếp)/i,
  list: /^(thứ nhất|thứ hai|thứ ba|thứ tư|đầu tiên|tiếp theo|cuối cùng|bước \d|first|second|third|finally|next)/i,
  number: /(\d+([.,]\d+)?\s*(%|phần trăm|năm|tuổi|giờ|phút|giây|ngày|tháng|triệu|tỷ|nghìn|ngàn|km|lần|người|đồng|usd|\$)?)/i,
};

const ORDINALS: Record<string, number> = {
  'thứ nhất': 1,
  'đầu tiên': 1,
  first: 1,
  'thứ hai': 2,
  second: 2,
  'thứ ba': 3,
  third: 3,
  'thứ tư': 4,
};

/** Từ khóa → đạo cụ minh họa. Ưu tiên theo thứ tự (đạo cụ cụ thể đứng trước). */
const PROP_KEYWORDS: { propId: string; phrases: string[] }[] = [
  { propId: 'tien_giay_co', phrases: ['tiền giấy', 'giấy bạc', 'hội sao', 'paper money'] },
  { propId: 'tien_dong', phrases: ['tiền đồng', 'đồng xu', 'coin'] },
  { propId: 'chieu_chi', phrases: ['chiếu chỉ', 'sắc lệnh', 'ban hành', 'decree'] },
  { propId: 'an_trien', phrases: ['ấn triện', 'con dấu', 'ngọc tỷ', 'seal'] },
  { propId: 'ban_do_tran', phrases: ['trận đánh', 'trận chiến', 'hành quân', 'tiến quân', 'đánh úp', 'bao vây', 'đại phá', 'tập kích', 'chiến dịch'] },
  { propId: 'luat_phap', phrases: ['luật', 'sử sách', 'sử ký', 'law'] },
  { propId: 'sach_mo', phrases: ['cuốn sách', 'đọc sách', 'ghi chép', 'bài học', 'kiến thức', 'sách', 'book'] },
  { propId: 'muc_tieu', phrases: ['mục tiêu', 'đích đến', 'nhắm tới', 'trúng đích', 'target', 'goal'] },
  { propId: 'ten_lua', phrases: ['tên lửa', 'bứt phá', 'cất cánh', 'tăng tốc', 'khởi nghiệp', 'rocket', 'startup'] },
  { propId: 'dia_cau', phrases: ['thế giới', 'toàn cầu', 'trái đất', 'quốc tế', 'world', 'global'] },
  { propId: 'kim_cuong', phrases: ['kim cương', 'đá quý', 'quý giá', 'vô giá', 'diamond'] },
  { propId: 'ngoi_nha', phrases: ['ngôi nhà', 'căn nhà', 'mua nhà', 'bất động sản', 'tổ ấm', 'house', 'home'] },
  { propId: 'loa', phrases: ['thông báo', 'tuyên bố', 'lan truyền', 'quảng cáo', 'marketing', 'announce'] },
  { propId: 'lich', phrases: ['lịch trình', 'tờ lịch', 'hạn chót', 'kế hoạch', 'deadline', 'calendar'] },
  { propId: 'guom_giao', phrases: ['thanh kiếm', 'gươm', 'binh khí', 'nỏ thần', 'chiến đấu', 'sword'] },
  { propId: 'thuyen_go', phrases: ['thuyền', 'tàu buôn', 'thương cảng', 'hải trình', 'ship', 'boat'] },
  { propId: 'la_ban', phrases: ['la bàn', 'phương hướng', 'hải đồ', 'compass'] },
  { propId: 'gio_rau', phrases: ['rau', 'con cá', 'chợ', 'nông sản', 'mẹt'] },
  { propId: 'kinh_lup', phrases: ['điều tra', 'manh mối', 'thám tử', 'phá án', 'quan sát', 'investigate', 'clue'] },
  { propId: 'chia_khoa', phrases: ['chìa khóa', 'bí quyết', 'giải pháp', 'mở khóa', 'key'] },
  { propId: 'can_cong_ly', phrases: ['so sánh', 'công bằng', 'cân nhắc', 'đánh đổi', 'compare', 'versus'] },
  { propId: 'bieu_do_duong', phrases: ['tăng trưởng', 'tăng vọt', 'lãi kép', 'đi lên', 'phát triển', 'growth'] },
  { propId: 'bieu_do_cot', phrases: ['thống kê', 'số liệu', 'tỷ lệ', 'khảo sát', 'nghiên cứu cho thấy', 'statistics', 'data'] },
  { propId: 'tui_tien', phrases: ['tiền', 'lợi nhuận', 'thu nhập', 'tiết kiệm', 'đầu tư', 'giá cả', 'money', 'profit'] },
  { propId: 'nao_bo', phrases: ['não', 'bộ não', 'tâm lý', 'suy nghĩ', 'trí nhớ', 'ký ức', 'cảm xúc', 'brain', 'mind'] },
  { propId: 'dong_ho_cat', phrases: ['trì hoãn', 'chờ đợi', 'kiên nhẫn', 'hết thời gian', 'procrastinat'] },
  { propId: 'dong_ho', phrases: ['thời gian', 'đồng hồ', 'mỗi ngày', 'mỗi giờ', 'time'] },
  { propId: 'bong_den', phrases: ['ý tưởng', 'phát minh', 'sáng tạo', 'khám phá', 'phát hiện', 'idea', 'invent'] },
  { propId: 'chip_ai', phrases: ['trí tuệ nhân tạo', 'thuật toán', 'chip', 'máy học', 'algorithm'] },
  { propId: 'laptop', phrases: ['máy tính', 'laptop', 'lập trình', 'phần mềm', 'internet', 'computer'] },
  { propId: 'dien_thoai', phrases: ['điện thoại', 'mạng xã hội', 'ứng dụng', 'tiktok', 'facebook', 'phone', 'app'] },
  { propId: 'trai_tim', phrases: ['yêu', 'tình cảm', 'gia đình', 'trái tim', 'love', 'heart'] },
  { propId: 'cup_vo_dich', phrases: ['chiến thắng', 'vô địch', 'thành công', 'giải thưởng', 'win', 'champion'] },
];

const TYPE_TO_PROP: Partial<Record<BeatType, string>> = {
  question: 'dau_hoi',
  reveal: 'dau_cham_than',
  warning: 'canh_bao',
  contrast: 'can_cong_ly',
  positive: 'ngoi_sao',
  negative: 'dau_x',
  list: 'dau_tich',
};

const TYPE_ACTING: Record<BeatType, { emotion: EmotionId; animation: AnimationId }> = {
  hook: { emotion: 'surprised', animation: 'point' },
  question: { emotion: 'thinking', animation: 'think' },
  number: { emotion: 'surprised', animation: 'point' },
  list: { emotion: 'happy', animation: 'point' },
  contrast: { emotion: 'thinking', animation: 'shrug' },
  reveal: { emotion: 'surprised', animation: 'shock' },
  warning: { emotion: 'worried', animation: 'point' },
  positive: { emotion: 'happy', animation: 'celebrate' },
  negative: { emotion: 'sad', animation: 'facepalm' },
  cta: { emotion: 'happy', animation: 'wave' },
  explain: { emotion: 'neutral', animation: 'talk' },
};

export function splitSentences(text: string): string[] {
  const parts = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…;])\s+|(?<=:)\s+(?=[A-ZĐÀ-Ỹ])/u)
    .map((s) => s.trim())
    .filter(Boolean);
  // Gộp câu quá ngắn (< 4 từ) vào câu trước để nhịp không bị vụn
  const out: string[] = [];
  for (const p of parts) {
    const words = p.split(/\s+/).length;
    if (out.length > 0 && words < 4) out[out.length - 1] += ` ${p}`;
    else out.push(p);
  }
  // Câu quá dài (> 28 từ) tách thêm ở dấu phẩy gần giữa nhất
  return out.flatMap((s) => {
    const words = s.split(/\s+/);
    if (words.length <= 28) return [s];
    const mid = Math.floor(s.length / 2);
    let best = -1;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === ',' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    }
    return best > 0 ? [s.slice(0, best + 1).trim(), s.slice(best + 1).trim()] : [s];
  });
}

function classify(sentence: string, isFirstOfVideo: boolean): BeatType {
  const s = sentence.trim();
  if (RE.cta.test(s)) return 'cta';
  if (isFirstOfVideo) return 'hook';
  if (RE.list.test(s)) return 'list';
  if (RE.question.test(s)) return 'question';
  if (RE.warning.test(s)) return 'warning';
  if (RE.reveal.test(s)) return 'reveal';
  if (RE.contrast.test(s)) return 'contrast';
  if (/\d/.test(s) && RE.number.test(s)) return 'number';
  if (RE.positive.test(s)) return 'positive';
  if (RE.negative.test(s)) return 'negative';
  return 'explain';
}

/** Lấy cụm nhấn mạnh: ưu tiên con số, sau đó là phần sau dấu ":" / "—", cuối cùng là 5 từ đầu. */
function extractKeyPhrase(sentence: string, type: BeatType, numberToken?: string): string {
  const clean = sentence.replace(/["“”]/g, '').trim();
  if (type === 'number' && numberToken) return numberToken.toUpperCase();
  const afterColon = clean.split(/[:—–]/)[1];
  const base = afterColon && afterColon.trim().split(/\s+/).length >= 2 ? afterColon.trim() : clean;
  const stripped = base
    .replace(/^(và|nhưng|tuy nhiên|thực ra|hóa ra|bạn có biết|thế nhưng|vậy|so|but|and)\s+/i, '')
    .replace(/[,.!?;…]+$/g, '');
  const words = stripped.split(/\s+/).filter(Boolean);
  const take = type === 'question' ? 7 : 5;
  let phrase = words.slice(0, take).join(' ');
  if (words.length > take) phrase += '…';
  if (type === 'question' && !phrase.endsWith('?')) phrase = `${phrase.replace(/[…,;:.\s]+$/, '')}?`;
  return phrase.toUpperCase();
}

/**
 * Phim lịch sử: đạo cụ hiện đại / ẩn dụ đời nay (tên lửa "bứt phá", cúp "chiến thắng", chìa khóa "giải pháp"…)
 * chỉ dùng khi câu nhắc ĐÚNG đồ vật đó; nếu không thì thay bằng đồ hợp thời đại hoặc bỏ.
 * (AI soát hình phát hiện lỗi này trên phim Quang Trung.)
 */
const MODERN_PROP_LITERALS: Record<string, string[]> = {
  ten_lua: ['tên lửa'],
  dien_thoai: ['điện thoại'],
  laptop: ['máy tính', 'laptop'],
  chip_ai: [],
  cup_vo_dich: ['chiếc cúp', 'cúp vàng', 'cúp vô địch'],
  bong_den: ['bóng đèn'],
  loa: ['cái loa', 'chiếc loa'],
  lich: ['tờ lịch', 'cuốn lịch'],
  dong_ho: ['đồng hồ'],
  nao_bo: ['bộ não'],
  chia_khoa: ['chìa khóa'],
  can_cong_ly: ['cái cân', 'cán cân', 'quả cân'],
  muc_tieu: ['tấm bia', 'bia bắn'],
  bieu_do_duong: [],
  kim_cuong: ['kim cương'],
  ngoi_nha: [],
};
const HISTORY_SUBSTITUTE: Record<string, string | undefined> = {
  cup_vo_dich: 'ngoi_sao',
  ten_lua: 'mui_ten',
  muc_tieu: 'mui_ten',
  bong_den: 'dau_cham_than',
  loa: 'chieu_chi',
  dong_ho: 'dong_ho_cat',
  laptop: 'sach_mo',
  bieu_do_duong: 'mui_ten',
};

export function eraSafeProp(propId: string | undefined, niche: string, sentence: string): string | undefined {
  if (!propId || niche !== 'history' || !(propId in MODERN_PROP_LITERALS)) return propId;
  if (MODERN_PROP_LITERALS[propId].some((w) => hasWholePhrase(sentence, w))) return propId;
  return HISTORY_SUBSTITUTE[propId];
}

export function findPropForText(text: string): string | undefined {
  // "AI" viết hoa mới là trí tuệ nhân tạo; "ai" thường trong tiếng Việt nghĩa là "người nào".
  if (/(^|[^\p{L}])AI([^\p{L}]|$)/u.test(text)) return 'chip_ai';
  for (const entry of PROP_KEYWORDS) {
    if (entry.phrases.some((p) => hasWholePhrase(text, p))) return entry.propId;
  }
  return undefined;
}

function analyzeDialogue(
  dlg: DialogueClip,
  sceneIdx: number,
  isFirstDialogueOfVideo: boolean,
  startIndex: number
): Beat[] {
  const sentences = splitSentences(dlg.text);
  if (sentences.length === 0) return [];
  const timings = getDialogueWordTimings(dlg);
  const totalWords = sentences.reduce((a, s) => a + s.split(/\s+/).length, 0) || 1;
  const lastEnd = timings.length > 0 ? timings[timings.length - 1].endSec : dlg.duration;

  // Ánh xạ vị trí từ trong văn bản → thời gian theo tỉ lệ (wordTimings của TTS có thể tách từ khác văn bản)
  const timeAtWord = (wordIdx: number): number => {
    if (timings.length === 0) return (wordIdx / totalWords) * dlg.duration;
    const f = Math.min(timings.length - 1, Math.floor((wordIdx / totalWords) * timings.length));
    return wordIdx >= totalWords ? lastEnd : timings[f].startSec;
  };

  const beats: Beat[] = [];
  let cursor = 0;
  sentences.forEach((sentence, i) => {
    const wc = sentence.split(/\s+/).length;
    const type = classify(sentence, isFirstDialogueOfVideo && i === 0);
    const numMatch = /\d/.test(sentence) ? sentence.match(RE.number) : null;
    const numberToken = numMatch ? numMatch[0].trim() : undefined;
    const yearMatch = sentence.match(/(?:năm\s+)?\b(1\d{3}|20\d{2})\b/i);
    const pctMatch = sentence.match(/(\d+(?:[.,]\d+)?)\s*(%|phần trăm)/i);
    const ordKey = Object.keys(ORDINALS).find((k) => sentence.toLowerCase().startsWith(k));

    const acting = TYPE_ACTING[type];
    const propByKeyword = findPropForText(sentence);
    let propId = propByKeyword;
    if (!propId && type === 'number' && yearMatch) propId = 'moc_nam';
    if (!propId && type === 'number' && pctMatch) propId = 'bieu_do_cot';
    if (!propId) propId = TYPE_TO_PROP[type];

    beats.push({
      index: startIndex + i,
      type,
      text: sentence,
      dialogueId: dlg.id,
      speakerCharacterId: dlg.characterId,
      start: Number((dlg.startTime + timeAtWord(cursor)).toFixed(2)),
      end: Number((dlg.startTime + timeAtWord(cursor + wc)).toFixed(2)),
      keyPhrase: extractKeyPhrase(sentence, type, numberToken),
      numberToken,
      year: yearMatch ? Number(yearMatch[1]) : undefined,
      percent: pctMatch ? Number(pctMatch[1].replace(',', '.')) : undefined,
      listOrdinal: ordKey ? ORDINALS[ordKey] : undefined,
      propId,
      emotion: acting.emotion,
      animation: acting.animation,
    });
    cursor += wc;
  });
  // Đảm bảo nhịp cuối kết thúc đúng lúc thoại hết
  const last = beats[beats.length - 1];
  last.end = Number((dlg.startTime + (dlg.audioDuration || dlg.duration)).toFixed(2));
  void sceneIdx;
  return beats;
}

export function analyzeScene(scene: Scene, sceneIdx: number): SceneAnalysis {
  const beats: Beat[] = [];
  const dialogues = [...scene.dialogues].filter((d) => d.text.trim()).sort((a, b) => a.startTime - b.startTime);
  dialogues.forEach((d, di) => {
    beats.push(...analyzeDialogue(d, sceneIdx, sceneIdx === 0 && di === 0, beats.length));
  });

  const counts: Partial<Record<BeatType, number>> = {};
  for (const b of beats) counts[b.type] = (counts[b.type] ?? 0) + 1;
  let mood: SceneAnalysis['mood'] = 'neutral';
  if ((counts.warning ?? 0) + (counts.negative ?? 0) >= 2) mood = 'tense';
  else if ((counts.question ?? 0) + (counts.reveal ?? 0) >= 1) mood = 'curious';
  else if ((counts.positive ?? 0) >= 1) mood = 'upbeat';
  else if ((counts.negative ?? 0) >= 1) mood = 'sad';

  const years = beats.map((b) => b.year).filter((y): y is number => typeof y === 'number');
  return { sceneId: scene.id, beats, mood, years };
}

export function analyzeProject(project: MovieProject): SceneAnalysis[] {
  return project.scenes.map((sc, i) => analyzeScene(sc, i));
}

export const BEAT_LABELS: Record<BeatType, string> = {
  hook: 'Mở đầu gây tò mò',
  question: 'Câu hỏi',
  number: 'Con số / mốc năm',
  list: 'Ý liệt kê',
  contrast: 'Bước ngoặt',
  reveal: 'Tiết lộ',
  warning: 'Cảnh báo',
  positive: 'Tích cực',
  negative: 'Tiêu cực',
  cta: 'Kêu gọi hành động',
  explain: 'Giải thích',
};
