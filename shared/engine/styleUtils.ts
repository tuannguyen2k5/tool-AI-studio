import type { ArtStyle, AspectRatio } from '../types.js';

/**
 * Minimal cross-platform 2D Canvas Context type (satisfied by both DOM CanvasRenderingContext2D
 * and @napi-rs/canvas SKRSContext2D).
 */
export interface CanvasCtx2D {
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number
  ): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean
  ): void;
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean
  ): void;
  rect(x: number, y: number, w: number, h: number): void;
  roundRect?(x: number, y: number, w: number, h: number, radii?: number | number[]): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  setLineDash(segments: number[]): void;
  lineDashOffset: number;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradientLike;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number
  ): CanvasGradientLike;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  strokeText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  drawImage?(image: any, dx: number, dy: number, dw?: number, dh?: number): void;
  fillStyle: string | CanvasGradientLike;
  strokeStyle: string | CanvasGradientLike;
  lineWidth: number;
  lineCap: 'butt' | 'round' | 'square';
  lineJoin: 'bevel' | 'round' | 'miter';
  font: string;
  textAlign: 'left' | 'right' | 'center' | 'start' | 'end';
  textBaseline: 'top' | 'hanging' | 'middle' | 'alphabetic' | 'ideographic' | 'bottom';
  globalAlpha: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  globalCompositeOperation?: string;
}

export interface CanvasGradientLike {
  addColorStop(offset: number, color: string): void;
}

export interface StyleConfig {
  strokeColor: string;
  strokeWidthFactor: number;
  wobbleAmp: number;
  paperOverlay: boolean;
  halftoneShadow: boolean;
  paletteWarmth: number;
}

export const ART_STYLE_CONFIGS: Record<ArtStyle, StyleConfig> = {
  handdrawn: {
    strokeColor: '#231b15',
    strokeWidthFactor: 1.0,
    wobbleAmp: 1.4,
    paperOverlay: false,
    halftoneShadow: false,
    paletteWarmth: 1,
  },
  flat: {
    strokeColor: '#1e293b',
    strokeWidthFactor: 0.45,
    wobbleAmp: 0,
    paperOverlay: false,
    halftoneShadow: false,
    paletteWarmth: 0,
  },
  paper: {
    strokeColor: '#2c1e16',
    strokeWidthFactor: 0.9,
    wobbleAmp: 1.1,
    paperOverlay: true,
    halftoneShadow: false,
    paletteWarmth: 1.4,
  },
  comic: {
    strokeColor: '#0f172a',
    strokeWidthFactor: 1.25,
    wobbleAmp: 0.6,
    paperOverlay: false,
    halftoneShadow: true,
    paletteWarmth: 0.2,
  },
};

/**
 * Hệ số độ dày nét theo cỡ vật đang vẽ (nhân vật to ở video 1080p thì viền dày tương ứng).
 * Bộ vẽ nhân vật đặt tạm qua withInkScale; mặc định 1.
 */
let INK_SCALE = 1;
export function withInkScale<T>(k: number, fn: () => T): T {
  const prev = INK_SCALE;
  INK_SCALE = k;
  try {
    return fn();
  } finally {
    INK_SCALE = prev;
  }
}
export function inkScale(): number {
  return INK_SCALE;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getResolution(
  aspectRatio: AspectRatio,
  scale = 1
): { width: number; height: number } {
  if (aspectRatio === '9:16') {
    return {
      width: Math.round(1080 * scale),
      height: Math.round(1920 * scale),
    };
  }
  return {
    width: Math.round(1920 * scale),
    height: Math.round(1080 * scale),
  };
}

export function getFontString(
  sizePx: number,
  weight: 'normal' | 'bold' | '800' = 'bold',
  artStyle: ArtStyle = 'handdrawn'
): string {
  const family =
    artStyle === 'paper'
      ? '"Segoe UI", "Times New Roman", Arial, sans-serif'
      : '"Segoe UI", Arial, Tahoma, sans-serif';
  return `${weight} ${Math.round(sizePx)}px ${family}`;
}

export function drawRoundedRectPath(
  ctx: CanvasCtx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawWobblyLine(
  ctx: CanvasCtx2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  artStyle: ArtStyle,
  seed = 1
): void {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  if (cfg.wobbleAmp <= 0.05) {
    ctx.lineTo(x2, y2);
    return;
  }
  const rng = mulberry32(seed);
  const mx = (x1 + x2) / 2 + (rng() - 0.5) * cfg.wobbleAmp * 2;
  const my = (y1 + y2) / 2 + (rng() - 0.5) * cfg.wobbleAmp * 2;
  ctx.quadraticCurveTo(mx, my, x2, y2);
}

export function drawStyledRect(
  ctx: CanvasCtx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradientLike,
  artStyle: ArtStyle,
  lineWidth = 3,
  radius = 6,
  strokeColorOverride?: string
): void {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  const lw = lineWidth * cfg.strokeWidthFactor * INK_SCALE;
  if (lw > 0.2) {
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeColorOverride ?? cfg.strokeColor;
    ctx.stroke();
  }
}

export function drawStyledCircle(
  ctx: CanvasCtx2D,
  cx: number,
  cy: number,
  r: number,
  fill: string | CanvasGradientLike,
  artStyle: ArtStyle,
  lineWidth = 3,
  strokeColorOverride?: string
): void {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0.5, r), 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  const lw = lineWidth * cfg.strokeWidthFactor * INK_SCALE;
  if (lw > 0.2) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = strokeColorOverride ?? cfg.strokeColor;
    ctx.stroke();
  }
}

export function drawStyledEllipse(
  ctx: CanvasCtx2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradientLike,
  artStyle: ArtStyle,
  lineWidth = 3,
  strokeColorOverride?: string
): void {
  const cfg = ART_STYLE_CONFIGS[artStyle];
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  const lw = lineWidth * cfg.strokeWidthFactor * INK_SCALE;
  if (lw > 0.2) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = strokeColorOverride ?? cfg.strokeColor;
    ctx.stroke();
  }
}

export function drawPaperTextureOverlay(
  ctx: CanvasCtx2D,
  width: number,
  height: number,
  artStyle: ArtStyle
): void {
  if (artStyle === 'paper') {
    ctx.save();
    ctx.fillStyle = 'rgba(215, 185, 130, 0.14)';
    ctx.fillRect(0, 0, width, height);
    const rng = mulberry32(4242);
    ctx.fillStyle = 'rgba(90, 62, 34, 0.045)';
    for (let i = 0; i < 160; i++) {
      const px = rng() * width;
      const py = rng() * height;
      const s = 1 + rng() * 3;
      ctx.fillRect(px, py, s, s);
    }
    ctx.restore();
  } else if (artStyle === 'comic') {
    // Subtle corner vignette / speed frame
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = Math.max(6, width * 0.006);
    ctx.strokeRect(4, 4, width - 8, height - 8);
    ctx.restore();
  }
}

/**
 * Projects normalized (0..1) stage coordinates into pixel coordinates,
 * adapting gracefully between 16:9 and 9:16 so characters remain centered and well-framed.
 */
export function projectActorCoords(
  normX: number,
  normY: number,
  width: number,
  height: number,
  aspectRatio: AspectRatio
): { px: number; py: number; unit: number } {
  if (aspectRatio === '9:16') {
    // Focus horizontal band around center slightly tighter so side actors don't clip
    const compressedX = 0.5 + (normX - 0.5) * 0.78;
    return {
      px: compressedX * width,
      py: (0.48 + (normY - 0.5) * 0.76) * height,
      unit: width * 0.42,
    };
  }
  return {
    px: normX * width,
    py: normY * height,
    unit: height * 0.45,
  };
}

export function wrapVietnameseText(
  ctx: CanvasCtx2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}
