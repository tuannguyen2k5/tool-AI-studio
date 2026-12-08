import type {
  ArtStyle,
  AspectRatio,
  CaptionPosition,
  CaptionSize,
  CaptionStyle,
  DialogueClip,
  MovieProject,
  WordTiming,
} from '../types.js';
import {
  type CanvasCtx2D,
  drawRoundedRectPath,
  getFontString,
  wrapVietnameseText,
} from './styleUtils.js';

export interface CaptionStyleMeta {
  id: CaptionStyle;
  title: string;
  short: string;
  description: string;
  defaultAccent: string;
}

export const CAPTION_STYLE_CATALOG: CaptionStyleMeta[] = [
  {
    id: 'classic',
    title: 'Cổ điển',
    short: 'Cổ điển',
    description: 'Cả câu chữ trắng viền đen đậm ở cuối khung',
    defaultAccent: '#facc15',
  },
  {
    id: 'karaoke',
    title: 'Karaoke',
    short: 'Karaoke',
    description: 'Từng chữ đang đọc sáng lên theo nhịp giọng',
    defaultAccent: '#facc15',
  },
  {
    id: 'bounce',
    title: 'Nảy chữ TikTok',
    short: 'Nảy chữ',
    description: 'Cụm 3–5 chữ IN HOA to, phóng nảy theo nhịp',
    defaultAccent: '#facc15',
  },
  {
    id: 'highlight_box',
    title: 'Ô sáng từ',
    short: 'Ô sáng',
    description: 'Khung màu nổi bật bọc quanh từ đang đọc (kiểu CapCut)',
    defaultAccent: '#facc15',
  },
  {
    id: 'cinema_bar',
    title: 'Hộp nền tối',
    short: 'Hộp tối',
    description: 'Thanh nền đen bán trong suốt, dễ đọc trên mọi nền sáng',
    defaultAccent: '#38bdf8',
  },
  {
    id: 'comic_bubble',
    title: 'Khung truyện tranh',
    short: 'Truyện tranh',
    description: 'Bảng kem sáng viền mực đậm + bóng đổ kiểu comic',
    defaultAccent: '#f59e0b',
  },
  {
    id: 'neon_glow',
    title: 'Neon phát sáng',
    short: 'Neon',
    description: 'Chữ sáng viền hào quang rực rỡ, nổi bật trên nền tối',
    defaultAccent: '#22d3ee',
  },
  {
    id: 'typewriter',
    title: 'Gõ máy chữ',
    short: 'Máy chữ',
    description: 'Chữ hiện dần theo từng từ kèm con trỏ, hợp kể chuyện/lịch sử',
    defaultAccent: '#4ade80',
  },
];

export const CAPTION_ACCENT_PRESETS: { label: string; color: string }[] = [
  { label: 'Vàng nổi bật', color: '#facc15' },
  { label: 'Xanh ngọc', color: '#22d3ee' },
  { label: 'Xanh lá', color: '#4ade80' },
  { label: 'Đỏ rực', color: '#ef4444' },
  { label: 'Cam ấm', color: '#fb923c' },
  { label: 'Tím neon', color: '#c084fc' },
];

export function getCaptionStyleMeta(id?: CaptionStyle): CaptionStyleMeta {
  return CAPTION_STYLE_CATALOG.find((c) => c.id === id) ?? CAPTION_STYLE_CATALOG[0];
}

function getSizeFactor(size?: CaptionSize): number {
  if (size === 'sm') return 0.85;
  if (size === 'lg') return 1.2;
  return 1;
}

function getBaseY(
  h: number,
  vertical: boolean,
  style: CaptionStyle,
  pos?: CaptionPosition
): number {
  if (pos === 'top') return h * (vertical ? 0.14 : 0.12);
  if (pos === 'middle') return h * 0.5;
  // bottom: ở khung dọc 9:16 tự né vùng tiêu đề/caption 16% dưới đáy
  if (vertical) {
    return h * (style === 'bounce' || style === 'highlight_box' ? 0.72 : 0.79);
  }
  return h * 0.89;
}

function resolveContrastText(hex: string): string {
  const m = hex.replace('#', '');
  if (m.length !== 6) return '#0f172a';
  const r = parseInt(m.slice(0, 2), 16);
  const g = parseInt(m.slice(2, 4), 16);
  const b = parseInt(m.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#0f172a' : '#ffffff';
}

/**
 * Chọn trang phụ đề (tối đa `perPage` dòng) chứa từ đang đọc. Câu ngắn (≤ perPage+1 dòng) hiện trọn như cũ.
 * Dòng được tách theo từ nên đếm từ để biết dòng nào chứa từ thứ i.
 */
export function pickCaptionPage(
  allLines: string[],
  fullText: string,
  spokenText: string,
  relSec: number,
  timings: WordTiming[],
  perPage = 2
): string[] {
  if (allLines.length <= perPage + 1) return allLines;
  const countWords = (t: string) => t.split(/\s+/).filter(Boolean).length;
  // Phần "Tên: " đứng trước lời thoại không có trong thời điểm đọc
  const prefixWords = countWords(fullText) - countWords(spokenText);
  let wordIdx = 0;
  if (timings.length > 0) {
    let i = timings.findIndex((t) => relSec < t.endSec);
    if (i < 0) i = timings.length - 1;
    // Số từ trong timings có thể lệch chút so với cách tách chữ: quy đổi theo tỷ lệ
    const spokenCount = Math.max(1, countWords(spokenText));
    wordIdx = prefixWords + Math.round((i / Math.max(1, timings.length)) * spokenCount);
  }
  let acc = 0;
  let lineIdx = allLines.length - 1;
  for (let l = 0; l < allLines.length; l++) {
    acc += countWords(allLines[l]);
    if (wordIdx < acc) {
      lineIdx = l;
      break;
    }
  }
  const page = Math.floor(lineIdx / perPage);
  return allLines.slice(page * perPage, page * perPage + perPage);
}

function drawStaticLines(
  ctx: CanvasCtx2D,
  dlg: DialogueClip,
  w: number,
  h: number,
  aspectRatio: AspectRatio,
  artStyle: ArtStyle,
  style: 'classic' | 'cinema_bar' | 'comic_bubble' | 'neon_glow',
  sizeFactor: number,
  pos: CaptionPosition | undefined,
  accent: string,
  relSec = 0,
  timings: WordTiming[] = []
) {
  const vertical = aspectRatio === '9:16';
  const fullText =
    dlg.speakerName && dlg.characterId !== 'narrator'
      ? `${dlg.speakerName}: ${dlg.text}`
      : dlg.text;

  const fontSize = Math.round(
    (vertical ? w * 0.043 : h * 0.043) * sizeFactor
  );
  ctx.save();
  ctx.font = getFontString(fontSize, '800', artStyle);
  const maxWidth = w * (vertical ? 0.84 : 0.78);
  // Đoạn kể dài: chia thành "trang" 2 dòng và lật trang theo từ đang được đọc (không nhồi cả đoạn rồi cắt cụt)
  const allLines = wrapVietnameseText(ctx, fullText, maxWidth);
  const lines = pickCaptionPage(allLines, fullText, dlg.text, relSec, timings, 2);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }
  const lineH = fontSize * 1.26;
  const anchorY = getBaseY(h, vertical, style, pos);
  const totalH = lines.length * lineH;
  const topY =
    pos === 'top'
      ? anchorY
      : pos === 'middle'
        ? anchorY - totalH / 2
        : anchorY - totalH + lineH * 0.5;

  if (style === 'cinema_bar' || style === 'comic_bubble') {
    const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize * 3);
    const padX = fontSize * 0.75;
    const padY = fontSize * 0.42;
    const boxW = Math.min(w * 0.92, maxLineW + padX * 2);
    const boxH = totalH + padY * 2;
    const boxX = (w - boxW) / 2;
    const boxY = topY - lineH / 2 - padY;

    if (style === 'cinema_bar') {
      ctx.fillStyle = 'rgba(10, 14, 23, 0.82)';
      drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      // Comic bubble: bóng cứng + nền kem + viền đen đậm
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, boxX + 5, boxY + 5, boxW, boxH, 14);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 14);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(3, fontSize * 0.1);
      ctx.stroke();
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let i = 0; i < lines.length; i++) {
    const ly = topY + i * lineH;
    if (style === 'classic') {
      ctx.strokeStyle = 'rgba(15, 12, 10, 0.94)';
      ctx.lineWidth = Math.max(5, fontSize * 0.24);
      ctx.strokeText(lines[i], w / 2, ly);
      ctx.fillStyle = '#fffbeb';
      ctx.fillText(lines[i], w / 2, ly);
    } else if (style === 'cinema_bar') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(lines[i], w / 2, ly);
    } else if (style === 'comic_bubble') {
      ctx.fillStyle = '#0f172a';
      ctx.fillText(lines[i], w / 2, ly);
    } else if (style === 'neon_glow') {
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = Math.max(10, fontSize * 0.45);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = Math.max(5, fontSize * 0.22);
      ctx.strokeText(lines[i], w / 2, ly);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(lines[i], w / 2, ly);
      ctx.restore();
    }
  }
  ctx.restore();
}

// ---------- Chia trang phụ đề chữ chạy theo cụm nghĩa ----------
const STRIP = /^[\s"“”'‘’()[\]«»…-]+|[\s"“”'‘’()[\]«»-]+$/g;
const bare = (w: string) => w.replace(STRIP, '');
const isCap = (w: string) => /^\p{Lu}/u.test(bare(w));
const isNum = (w: string) => /^\d/.test(bare(w));
/** Từ không nên đứng cuối trang (đứng một mình thì câu bị treo) */
const DANGLING = new Set(
  'của và với cho là thì mà những các một nhiều đã đang sẽ bị được không chưa rất quá như để từ tại trong ngoài trên dưới về theo khi nếu vì do bởi nhưng hay hoặc ông bà anh chị vị người ngài tướng vua quân năm tháng ngày thế kỷ lúc này ấy đó'.split(' ')
);
/** Từ mở một cụm mới: ngắt NGAY TRƯỚC chúng là tự nhiên */
const PHRASE_START = new Set(
  'và để đã đang sẽ khi nhưng mà rồi thì tại trong từ cho với của vì do nếu hay hoặc lại cũng còn chỉ vẫn bèn liền'.split(' ')
);
/** Đơn vị đi sau số: không tách khỏi số đứng trước */
const UNITS = /^(tuổi|năm|tháng|ngày|giờ|phút|giây|người|quân|vạn|nghìn|ngàn|triệu|tỷ|lần|km|mét|m|kg|%|đồng|chiếc|con|cây)$/i;

/** Điểm (âm = xấu) cho việc ngắt trang NGAY SAU từ thứ i */
function breakScore(words: string[], i: number): number {
  const a = words[i];
  const b = words[i + 1];
  if (b === undefined) return 6;
  let sc = 0;
  if (/[.!?…]["”’)]?$/.test(a)) sc += 5;
  else if (/[,;:—–]["”’)]?$/.test(a)) sc += 3;
  const ab = bare(a).toLowerCase();
  // Tên riêng nhiều tiếng: "Trần Bình Trọng", "Mông Cổ" — không cắt giữa
  if (isCap(a) && isCap(b) && !/[.!?,;:…]$/.test(a)) sc -= 6;
  if (isNum(a) && UNITS.test(bare(b))) sc -= 5;
  if (isNum(b) && /^(năm|tháng|ngày|thế|kỷ|số|lúc)$/i.test(ab)) sc -= 5;
  if (DANGLING.has(ab) && !/[.!?,;:…]$/.test(a)) sc -= 2.5;
  else if (PHRASE_START.has(bare(b).toLowerCase())) sc += 2;
  return sc;
}

const chunkCache = new WeakMap<WordTiming[], Map<number, number[]>>();

/**
 * Chia các từ thành trang ≤ maxWords (+1 khi cần giữ trọn tên riêng / số + đơn vị),
 * ưu tiên ngắt sau dấu câu, không cắt giữa tên riêng, không để từ nối treo cuối trang.
 * Trả về chỉ số từ bắt đầu mỗi trang.
 */
export function planCaptionChunks(words: string[], maxWords: number): number[] {
  const n = words.length;
  if (n === 0) return [];
  const minWords = Math.max(1, Math.ceil(maxWords / 2));
  // Quy hoạch động: tổng điểm tốt nhất để phủ từ i..n-1
  const best = new Array<number>(n + 1).fill(-Infinity);
  const next = new Array<number>(n + 1).fill(n);
  best[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    for (let len = 1; len <= maxWords + 1 && i + len <= n; len++) {
      const end = i + len; // trang [i, end)
      let sc = breakScore(words, end - 1) + best[end];
      if (len > maxWords) sc -= 2.5; // vượt cỡ chỉ khi đáng
      if (len < minWords && end < n) sc -= (minWords - len) * 1.5; // trang quá ngắn
      sc -= 1; // mỗi trang tốn một lần đổi chữ: ưu tiên ít trang
      if (sc > best[i]) {
        best[i] = sc;
        next[i] = end;
      }
    }
  }
  const starts: number[] = [];
  for (let i = 0; i < n; i = next[i]) starts.push(i);
  return starts;
}

function chunkBounds(timings: WordTiming[], idx: number, maxWords: number): [number, number] {
  let byMax = chunkCache.get(timings);
  if (!byMax) chunkCache.set(timings, (byMax = new Map()));
  let starts = byMax.get(maxWords);
  if (!starts) {
    starts = planCaptionChunks(timings.map((t) => t.word), maxWords);
    byMax.set(maxWords, starts);
  }
  let k = 0;
  while (k + 1 < starts.length && starts[k + 1] <= idx) k++;
  return [starts[k], k + 1 < starts.length ? starts[k + 1] : timings.length];
}

function drawKineticWords(
  ctx: CanvasCtx2D,
  dlg: DialogueClip,
  rel: number,
  w: number,
  h: number,
  project: MovieProject,
  style: 'karaoke' | 'bounce' | 'highlight_box' | 'typewriter',
  sizeFactor: number,
  pos: CaptionPosition | undefined,
  accent: string,
  getWordTimings: (d: DialogueClip) => WordTiming[]
) {
  const timings = getWordTimings(dlg);
  if (timings.length === 0) return;

  let idx = timings.findIndex((t) => rel >= t.startSec && rel < t.endSec);
  if (idx < 0) idx = rel < timings[0].startSec ? 0 : timings.length - 1;

  const vertical = project.aspectRatio === '9:16';
  const chunkSize =
    style === 'bounce'
      ? vertical
        ? 3
        : 5
      : style === 'highlight_box'
        ? vertical
          ? 4
          : 7
        : vertical
          ? 6
          : 10;
  const [chunkStart, chunkEnd] = chunkBounds(timings, idx, chunkSize);
  const rawChunk = timings.slice(chunkStart, chunkEnd);
  const chunk =
    style === 'typewriter'
      ? rawChunk.slice(0, Math.max(1, idx - chunkStart + 1))
      : rawChunk;

  const base = vertical
    ? w * (style === 'bounce' ? 0.072 : style === 'highlight_box' ? 0.056 : 0.048)
    : h * (style === 'bounce' ? 0.068 : style === 'highlight_box' ? 0.054 : 0.046);
  const fontSize = Math.round(base * sizeFactor);
  const anchorY = getBaseY(h, vertical, style, pos);

  ctx.save();
  ctx.font = getFontString(fontSize, '800', project.artStyle);
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const space = fontSize * 0.34;
  const shown = chunk.map((t, k) => {
    const baseWord = style === 'bounce' ? t.word.toUpperCase() : t.word;
    if (style === 'typewriter' && k === chunk.length - 1 && Math.floor(rel * 4) % 2 === 0) {
      return `${baseWord}▌`;
    }
    return baseWord;
  });
  const widths = shown.map((t) => ctx.measureText(t).width);
  const maxW = w * 0.88;

  const lines: number[][] = [[]];
  let lineW = 0;
  widths.forEach((wd, i) => {
    if (lineW > 0 && lineW + space + wd > maxW) {
      lines.push([]);
      lineW = 0;
    }
    lines[lines.length - 1].push(i);
    lineW += (lineW > 0 ? space : 0) + wd;
  });

  const lineH = fontSize * 1.28;
  const topY =
    pos === 'top'
      ? anchorY
      : pos === 'middle'
        ? anchorY - ((lines.length - 1) * lineH) / 2
        : anchorY - (lines.length - 1) * lineH;

  lines.forEach((line, li) => {
    const totalW = line.reduce((a, i) => a + widths[i], 0) + space * (line.length - 1);
    let x = (w - totalW) / 2;
    const y = topY + li * lineH;
    for (const i of line) {
      const globalIdx = chunkStart + i;
      const isCur = globalIdx === idx;
      const spoken = globalIdx <= idx;
      let scale = 1;
      if (style === 'bounce' && isCur) {
        const p = Math.min(1, Math.max(0, (rel - timings[globalIdx].startSec) / 0.12));
        scale = 1 + 0.18 * Math.sin(p * Math.PI);
      }

      ctx.save();
      ctx.translate(x + widths[i] / 2, y);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';

      if (style === 'highlight_box' && isCur) {
        const padX = fontSize * 0.24;
        const padY = fontSize * 0.18;
        ctx.fillStyle = accent;
        drawRoundedRectPath(
          ctx,
          -widths[i] / 2 - padX,
          -fontSize * 0.55 - padY * 0.4,
          widths[i] + padX * 2,
          fontSize * 1.1 + padY * 0.8,
          10
        );
        ctx.fill();
        ctx.fillStyle = resolveContrastText(accent);
        ctx.fillText(shown[i], 0, 0);
      } else {
        ctx.strokeStyle = 'rgba(10, 10, 12, 0.95)';
        ctx.lineWidth = Math.max(6, fontSize * 0.25);
        ctx.strokeText(shown[i], 0, 0);
        if (style === 'typewriter') {
          ctx.fillStyle = isCur ? accent : '#f8fafc';
        } else {
          ctx.fillStyle = isCur
            ? accent
            : style === 'karaoke' && !spoken
              ? 'rgba(255,251,235,0.68)'
              : '#fffbeb';
        }
        ctx.fillText(shown[i], 0, 0);
      }

      ctx.restore();
      x += widths[i] + space;
    }
  });
  ctx.restore();
}

/**
 * Vẽ phụ đề lên khung hình theo kiểu riêng của câu thoại (nếu có) hoặc kiểu chung của phim,
 * đồng thời áp dụng cỡ chữ, vị trí và màu nhấn từ `project.captionConfig`.
 */
export function drawProjectSubtitle(
  ctx: CanvasCtx2D,
  dlg: DialogueClip,
  relSec: number,
  w: number,
  h: number,
  project: MovieProject,
  getWordTimings: (d: DialogueClip) => WordTiming[]
): void {
  const style: CaptionStyle = dlg.captionStyle ?? project.captionStyle ?? 'classic';
  const cfg = project.captionConfig;
  const sizeFactor = getSizeFactor(cfg?.size);
  const pos = cfg?.position;
  const accent = cfg?.accentColor || getCaptionStyleMeta(style).defaultAccent;

  if (
    style === 'classic' ||
    style === 'cinema_bar' ||
    style === 'comic_bubble' ||
    style === 'neon_glow'
  ) {
    drawStaticLines(
      ctx,
      dlg,
      w,
      h,
      project.aspectRatio,
      project.artStyle,
      style,
      sizeFactor,
      pos,
      accent,
      relSec,
      getWordTimings(dlg)
    );
    return;
  }

  drawKineticWords(
    ctx,
    dlg,
    relSec,
    w,
    h,
    project,
    style,
    sizeFactor,
    pos,
    accent,
    getWordTimings
  );
}
