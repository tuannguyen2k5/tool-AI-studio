/**
 * Xoay vòng model Gemini khi gặp hạn mức (429) / quá tải (503).
 * Nhớ trong bộ nhớ model nào đang "nghỉ" để lần gọi sau bỏ qua nó luôn,
 * không tốn thêm lượt gọi vào model đã hết lượt.
 */

/** Model Gemini dự phòng mặc định khi người dùng chưa chọn danh sách xoay vòng */
export const GEMINI_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash'];

export type GeminiFailKind = 'overloaded' | 'quota' | 'quota_day' | 'no_quota' | 'not_found' | 'other';

const OVERLOADED_RE = /high demand|overloaded|UNAVAILABLE|try again later/i;

/** Máy chủ AI quá tải tạm thời (khác hết hạn mức / sai khóa) */
export function isOverloadedError(status: number, message = ''): boolean {
  return status === 503 || status === 529 || OVERLOADED_RE.test(message);
}

/** Phân loại lỗi Gemini để biết có nên đổi model và cho model đó nghỉ bao lâu */
export function classifyGeminiError(status: number, message = ''): GeminiFailKind {
  if (isOverloadedError(status, message)) return 'overloaded';
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(message)) {
    // "limit: 0" = model này không có lượt miễn phí với key của bạn
    if (/limit:\s*0\b/i.test(message)) return 'no_quota';
    if (/per\s*day|PerDay|daily/i.test(message)) return 'quota_day';
    return 'quota';
  }
  if (status === 404 || /not found|is not supported|no longer available/i.test(message)) return 'not_found';
  return 'other';
}

/** Lỗi này có nên chuyển sang model kế tiếp không */
export function shouldRotate(kind: GeminiFailKind): boolean {
  return kind !== 'other';
}

/** Lấy thời gian chờ Google gợi ý (RetryInfo.retryDelay "37s") */
export function parseRetryDelaySec(errorBody: any): number | undefined {
  const details = errorBody?.error?.details;
  if (Array.isArray(details)) {
    for (const d of details) {
      const m = typeof d?.retryDelay === 'string' ? d.retryDelay.match(/^([\d.]+)s$/) : null;
      if (m) return Number(m[1]);
    }
  }
  const msg = String(errorBody?.error?.message || '');
  const m = msg.match(/retry in ([\d.]+)\s*s/i);
  return m ? Number(m[1]) : undefined;
}

/** Thời gian model phải nghỉ (giây) theo loại lỗi */
export function cooldownSecFor(kind: GeminiFailKind, retryDelaySec?: number): number {
  switch (kind) {
    case 'overloaded':
      return 30;
    case 'quota':
      return Math.max(20, Math.min(120, retryDelaySec ?? 60));
    case 'quota_day':
      return 60 * 60; // thử lại sau 1 giờ (hạn mức ngày reset lúc nửa đêm giờ Mỹ)
    case 'no_quota':
    case 'not_found':
      return 24 * 60 * 60;
    default:
      return 0;
  }
}

const cooldownUntil = new Map<string, { until: number; kind: GeminiFailKind }>();

export function markModelLimited(model: string, kind: GeminiFailKind, retryDelaySec?: number, now = Date.now()): void {
  const sec = cooldownSecFor(kind, retryDelaySec);
  if (sec > 0) cooldownUntil.set(model, { until: now + sec * 1000, kind });
}

export function markModelOk(model: string): void {
  cooldownUntil.delete(model);
}

export function isCoolingDown(model: string, now = Date.now()): boolean {
  const c = cooldownUntil.get(model);
  return Boolean(c && c.until > now);
}

/** Trạng thái nghỉ của các model (cho màn Cài đặt) */
export function modelCooldowns(now = Date.now()): Record<string, { untilMs: number; kind: GeminiFailKind }> {
  const out: Record<string, { untilMs: number; kind: GeminiFailKind }> = {};
  for (const [m, c] of cooldownUntil) if (c.until > now) out[m] = { untilMs: c.until, kind: c.kind };
  return out;
}

export function resetModelCooldowns(): void {
  cooldownUntil.clear();
}

/**
 * Thứ tự thử model: model đang chọn trước, rồi danh sách xoay vòng của bạn
 * (rỗng → danh sách dự phòng mặc định). Model đang nghỉ được đẩy xuống cuối
 * (vẫn thử nếu mọi model khác cũng lỗi).
 */
export function geminiModelChain(model: string, pool: string[] = [], now = Date.now()): string[] {
  const cleanPool = pool.map((m) => m.trim()).filter(Boolean);
  let chain: string[];
  if (cleanPool.length > 0) chain = [model, ...cleanPool];
  else if (!/^gemini-/i.test(model)) chain = [model]; // Gemma / họ khác: không tự đổi khi chưa chọn danh sách
  else chain = [model, ...GEMINI_FALLBACK_MODELS];
  chain = [...new Set(chain.filter(Boolean))];
  const ready = chain.filter((m) => !isCoolingDown(m, now));
  const resting = chain.filter((m) => isCoolingDown(m, now));
  return [...ready, ...resting];
}
