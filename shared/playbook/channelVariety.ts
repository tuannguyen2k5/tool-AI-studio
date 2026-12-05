/**
 * Kiểm tra độ đa dạng cả kênh: so video đang làm với các video cũ (cùng kênh) về
 * bối cảnh, cấu trúc cảnh, kiểu mở đầu (hook), dàn nhân vật và mẫu tiêu đề.
 * Video quá giống nhau dễ bị YouTube coi là "nội dung lặp lại / sản xuất hàng loạt".
 * Thuần logic, không đụng file — server nạp danh sách dự án rồi gọi analyzeChannelVariety.
 */
import type { MovieProject } from '../types.js';
import { analyzeScene, type BeatType } from '../director/scriptAnalyzer.js';
import { BRAND_OUTRO_ID } from '../brand/brandKit.js';
import { SHORT_CTA_ID } from '../shorts/shortsCutter.js';

export type HookStyle = 'question' | 'number' | 'contrast' | 'warning' | 'reveal' | 'statement';

export const HOOK_STYLE_LABELS: Record<HookStyle, string> = {
  question: 'Câu hỏi',
  number: 'Con số / năm',
  contrast: 'Đối lập / bất ngờ',
  warning: 'Cảnh báo',
  reveal: 'Hé lộ bí mật',
  statement: 'Kể thẳng',
};

export interface VideoFingerprint {
  id: string;
  title: string;
  updatedAt: string;
  backgrounds: string[];
  characters: string[];
  props: string[];
  /** Kiểu beat chủ đạo của từng cảnh, theo thứ tự */
  structure: BeatType[];
  hookStyle: HookStyle;
  /** 3 từ đầu tiên của câu mở đầu (đã chuẩn hoá) */
  openingWords: string;
  /** Mẫu tiêu đề: số → #, giữ dấu ? ! : và 2 từ đầu */
  titlePattern: string;
  titleWords: string[];
}

export interface SimilarVideo {
  id: string;
  title: string;
  /** 0..100 — càng cao càng giống */
  similarity: number;
  parts: { backgrounds: number; structure: number; characters: number; title: number; hook: number };
}

export interface VarietyIssue {
  code: 'BG_REPEAT' | 'STRUCTURE_REPEAT' | 'HOOK_REPEAT' | 'OPENING_REPEAT' | 'CAST_REPEAT' | 'TITLE_REPEAT' | 'PROP_REPEAT' | 'NEAR_DUPLICATE';
  severity: 'warning' | 'info';
  message: string;
  suggestion: string;
}

export interface VarietyReport {
  /** 0..100 — càng cao càng đa dạng */
  score: number;
  compared: number;
  mostSimilar: SimilarVideo[];
  issues: VarietyIssue[];
  fingerprint: VideoFingerprint;
}

const STOP = new Set(['và', 'là', 'của', 'có', 'những', 'các', 'một', 'the', 'a', 'of', 'to', 'in', 'đã', 'được', 'cho', 'với', 'trong']);

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function contentScenes(p: MovieProject) {
  return p.scenes.filter((s) => s.id !== BRAND_OUTRO_ID && !s.id.startsWith(SHORT_CTA_ID));
}

function hookStyleOf(types: BeatType[], text: string): HookStyle {
  const t = text.trim();
  if (/\?\s*$/.test(t) || types[0] === 'question') return 'question';
  if (types[0] === 'warning') return 'warning';
  if (types[0] === 'reveal') return 'reveal';
  if (types[0] === 'contrast') return 'contrast';
  if (types[0] === 'number' || /^\D{0,12}\d/.test(t)) return 'number';
  return 'statement';
}

export function fingerprintProject(p: MovieProject): VideoFingerprint {
  const scenes = contentScenes(p);
  const analyses = scenes.map((s, i) => analyzeScene(s, i));
  const structure = analyses.map((a) => {
    const counts = new Map<BeatType, number>();
    for (const b of a.beats) if (b.type !== 'explain') counts.set(b.type, (counts.get(b.type) ?? 0) + 1);
    let best: BeatType = 'explain';
    let n = 0;
    for (const [k, v] of counts) if (v > n) [best, n] = [k, v];
    return best;
  });
  const firstBeat = analyses[0]?.beats[0];
  const firstText = (firstBeat?.text ?? '').replace(/^[^:]{1,30}:\s*/, '');
  const openingWords = norm(firstText).split(' ').slice(0, 3).join(' ');
  const titleNorm = norm(p.title.replace(/#\w+/g, ''));
  const titlePattern = [
    titleNorm.split(' ').slice(0, 2).join(' ').replace(/\d+/g, '#'),
    /\?/.test(p.title) ? '?' : '',
    /!/.test(p.title) ? '!' : '',
    /:|\|/.test(p.title) ? ':' : '',
    /\d/.test(p.title) ? '#' : '',
  ].join('');
  return {
    id: p.id,
    title: p.title,
    updatedAt: p.updatedAt ?? '',
    backgrounds: [...new Set(scenes.map((s) => s.backgroundId))],
    characters: [...new Set(scenes.flatMap((s) => s.actors.map((a) => a.characterId)))],
    props: [...new Set(scenes.flatMap((s) => s.props.map((x) => x.propId)))],
    structure,
    hookStyle: hookStyleOf(analyses[0]?.beats.slice(0, 2).map((b) => b.type) ?? [], firstText),
    openingWords,
    titlePattern,
    titleWords: titleNorm.split(' ').filter((w) => w.length > 1 && !STOP.has(w)),
  };
}

function jaccard(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 0;
  const A = new Set(a);
  const B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Độ giống của 2 chuỗi cấu trúc: LCS / độ dài dài hơn. */
function sequenceSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length] / Math.max(a.length, b.length);
}

/** Cùng "họ" video: bản Shorts cắt ra, bản đổi khổ — giống nhau là đương nhiên, không so. */
const familyId = (id: string) => id.replace(/-short\d+$/, '').replace(/-(916|169|v|vertical)$/, '');

export function compareFingerprints(a: VideoFingerprint, b: VideoFingerprint): SimilarVideo {
  const parts = {
    backgrounds: jaccard(a.backgrounds, b.backgrounds),
    structure: sequenceSimilarity(a.structure, b.structure),
    characters: jaccard(a.characters, b.characters),
    title: Math.max(jaccard(a.titleWords, b.titleWords), a.titlePattern === b.titlePattern ? 0.6 : 0),
    hook: (a.hookStyle === b.hookStyle ? 0.6 : 0) + (a.openingWords && a.openingWords === b.openingWords ? 0.4 : 0),
  };
  const sim = parts.backgrounds * 0.3 + parts.structure * 0.25 + parts.characters * 0.15 + parts.title * 0.15 + parts.hook * 0.15;
  const pct = (x: number) => Math.round(x * 100);
  return {
    id: b.id,
    title: b.title,
    similarity: pct(sim),
    parts: {
      backgrounds: pct(parts.backgrounds),
      structure: pct(parts.structure),
      characters: pct(parts.characters),
      title: pct(parts.title),
      hook: pct(parts.hook),
    },
  };
}

/**
 * So `project` với các video khác của kênh (ưu tiên mới nhất, tối đa `maxCompare`).
 * Chỉ so cùng ngách; bỏ qua bản Shorts / đổi khổ của cùng một video.
 */
export function analyzeChannelVariety(project: MovieProject, others: MovieProject[], maxCompare = 12): VarietyReport {
  const me = fingerprintProject(project);
  const fam = familyId(project.id);
  const pool = others
    .filter((o) => o.id !== project.id && familyId(o.id) !== fam && (o.niche ?? 'history') === (project.niche ?? 'history'))
    .filter((o) => contentScenes(o).length > 0)
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
    .slice(0, maxCompare)
    .map(fingerprintProject);

  const issues: VarietyIssue[] = [];
  if (pool.length === 0) {
    return { score: 100, compared: 0, mostSimilar: [], issues, fingerprint: me };
  }
  const sims = pool.map((o) => compareFingerprints(me, o)).sort((a, b) => b.similarity - a.similarity);
  const recent = pool.slice(0, 5);

  // Gần như trùng một video cũ
  const top = sims[0];
  if (top.similarity >= 70) {
    issues.push({
      code: 'NEAR_DUPLICATE',
      severity: 'warning',
      message: `Video này giống "${top.title}" tới ${top.similarity}% (bối cảnh, cấu trúc, mở đầu…).`,
      suggestion: 'Đổi góc kể (kể qua nhân vật khác, kể ngược từ kết cục), đổi bối cảnh và kiểu mở đầu.',
    });
  }

  // Bối cảnh dùng lại nhiều
  const bgUse = new Map<string, number>();
  for (const f of recent) for (const bg of f.backgrounds) bgUse.set(bg, (bgUse.get(bg) ?? 0) + 1);
  const overused = me.backgrounds.filter((bg) => (bgUse.get(bg) ?? 0) >= Math.max(2, Math.ceil(recent.length * 0.6)));
  if (overused.length > 0 && overused.length >= Math.ceil(me.backgrounds.length / 2)) {
    issues.push({
      code: 'BG_REPEAT',
      severity: 'warning',
      message: `${overused.length}/${me.backgrounds.length} bối cảnh đã xuất hiện ở hầu hết ${recent.length} video gần đây (${overused.join(', ')}).`,
      suggestion: 'Dùng "Đa dạng hóa bối cảnh" hoặc đổi tay vài cảnh sang bối cảnh kênh chưa dùng gần đây.',
    });
  }

  // Cùng kiểu hook liên tiếp
  const sameHook = recent.slice(0, 3).filter((f) => f.hookStyle === me.hookStyle).length;
  if (sameHook >= 2) {
    const alt = (Object.keys(HOOK_STYLE_LABELS) as HookStyle[]).find((h) => h !== me.hookStyle && !recent.slice(0, 3).some((f) => f.hookStyle === h));
    issues.push({
      code: 'HOOK_REPEAT',
      severity: 'warning',
      message: `Mở đầu kiểu "${HOOK_STYLE_LABELS[me.hookStyle]}" — ${sameHook}/3 video gần nhất cũng mở như vậy.`,
      suggestion: alt ? `Thử mở đầu kiểu "${HOOK_STYLE_LABELS[alt]}" cho video này.` : 'Đổi cách mở đầu để khán giả quen kênh không thấy nhàm.',
    });
  }
  const sameOpening = pool.filter((f) => me.openingWords.split(' ').length >= 3 && f.openingWords === me.openingWords);
  if (sameOpening.length > 0) {
    issues.push({
      code: 'OPENING_REPEAT',
      severity: 'info',
      message: `Câu mở đầu bắt đầu bằng "${me.openingWords}…" giống ${sameOpening.length} video khác.`,
      suggestion: 'Viết lại câu đầu tiên bằng từ ngữ khác.',
    });
  }

  // Cấu trúc cảnh giống hệt
  const sameStruct = sims.filter((s) => s.parts.structure >= 80 && me.structure.length >= 4);
  if (sameStruct.length >= 2) {
    issues.push({
      code: 'STRUCTURE_REPEAT',
      severity: 'warning',
      message: `Trình tự cảnh gần như giống ${sameStruct.length} video khác (cùng nhịp: ${me.structure.slice(0, 5).join(' → ')}…).`,
      suggestion: 'Đổi thứ tự kể: mở bằng cao trào rồi quay lại, chèn một cảnh hỏi đáp hoặc so sánh, đổi độ dài cảnh.',
    });
  }

  // Dàn nhân vật lặp lại
  const sameCast = recent.filter((f) => jaccard(me.characters, f.characters) >= 0.8).length;
  if (me.characters.length > 0 && sameCast >= 3) {
    issues.push({
      code: 'CAST_REPEAT',
      severity: 'info',
      message: `Dàn nhân vật giống ${sameCast} video gần đây.`,
      suggestion: 'Giữ người dẫn chuyện quen thuộc nhưng thêm nhân vật lịch sử mới cho từng video (tướng, sứ thần, dân làng…).',
    });
  }

  // Mẫu tiêu đề
  const sameTitle = recent.filter((f) => f.titlePattern === me.titlePattern || jaccard(me.titleWords, f.titleWords) >= 0.5).length;
  if (sameTitle >= 2) {
    issues.push({
      code: 'TITLE_REPEAT',
      severity: 'info',
      message: `Tiêu đề cùng khuôn với ${sameTitle} video gần đây.`,
      suggestion: 'Đổi khuôn tiêu đề: câu hỏi ↔ con số ↔ tuyên bố gây tò mò.',
    });
  }

  // Đạo cụ lặp lại
  const propUse = new Map<string, number>();
  for (const f of recent) for (const pr of f.props) propUse.set(pr, (propUse.get(pr) ?? 0) + 1);
  const samePropSet = me.props.length >= 3 && me.props.every((pr) => (propUse.get(pr) ?? 0) >= Math.max(2, recent.length - 1));
  if (samePropSet) {
    issues.push({
      code: 'PROP_REPEAT',
      severity: 'info',
      message: 'Bộ đạo cụ minh họa giống hệt các video gần đây.',
      suggestion: 'Thêm đạo cụ khác (bản đồ trận, dải mốc thời gian, chiếu chỉ…) cho các ý chính.',
    });
  }

  const avgTop3 = sims.slice(0, 3).reduce((a, s) => a + s.similarity, 0) / Math.min(3, sims.length);
  const penalty = issues.reduce((a, i) => a + (i.severity === 'warning' ? 8 : 3), 0);
  const score = Math.max(0, Math.min(100, Math.round(100 - avgTop3 * 0.6 - penalty)));
  return { score, compared: pool.length, mostSimilar: sims.slice(0, 5), issues, fingerprint: me };
}
