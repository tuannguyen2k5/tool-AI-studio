import { afterEach, describe, expect, it, vi } from 'vitest';
import { callLlm, friendlyAiError, geminiModelChain, isOverloadedError } from '../server/services/aiService';
import { classifyGeminiError, markModelLimited, parseRetryDelaySec, resetModelCooldowns } from '../server/services/geminiRotation';

const HIGH_DEMAND = 'This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('AI quá tải', () => {
  it('nhận ra lỗi quá tải, không nhầm với lỗi khóa', () => {
    expect(isOverloadedError(503)).toBe(true);
    expect(isOverloadedError(429, HIGH_DEMAND)).toBe(true);
    expect(isOverloadedError(529)).toBe(true);
    expect(isOverloadedError(400, 'API key not valid')).toBe(false);
  });

  it('chuỗi model dự phòng bắt đầu bằng model đang chọn, không lặp; Gemma không đổi', () => {
    expect(geminiModelChain('gemini-3.5-pro')[0]).toBe('gemini-3.5-pro');
    expect(new Set(geminiModelChain('gemini-3.5-flash-lite')).size).toBe(geminiModelChain('gemini-3.5-flash-lite').length);
    expect(geminiModelChain('gemma-3-27b-it')).toEqual(['gemma-3-27b-it']);
  });

  it('báo lỗi tiếng Việt, nói rõ đã thử những model nào', () => {
    const e = friendlyAiError('Gemini', 503, HIGH_DEMAND, ['gemini-3.5-flash', 'gemini-3.5-flash-lite']);
    expect(e.message).toContain('quá tải');
    expect(e.message).toContain('gemini-3.5-flash-lite');
    expect(friendlyAiError('Gemini', 400, 'API key not valid').message).toBe('API key not valid');
  });

  it('model đang chọn quá tải → tự chuyển sang model dự phòng và trả kết quả', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(url);
        if (url.includes('/gemini-3.5-flash:'))
          return new Response(JSON.stringify({ error: { code: 503, message: HIGH_DEMAND, status: 'UNAVAILABLE' } }), { status: 503 });
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'xin chào' }] } }] }), { status: 200 });
      })
    );
    const p = callLlm('thử', { activeProvider: 'gemini', geminiApiKey: 'test-key', geminiModel: 'gemini-3.5-flash', geminiUseSearch: false });
    const res = await p;
    expect(res.text).toBe('xin chào');
    expect(urls.filter((u) => u.includes('/gemini-3.5-flash:')).length).toBe(3); // 1 lần + 2 lần thử lại
    expect(urls[urls.length - 1]).toContain('/gemini-3.5-flash-lite:');
  }, 20_000);
});

describe('Xoay vòng model Gemini khi hết hạn mức', () => {
  const QUOTA = (msg: string) =>
    new Response(JSON.stringify({ error: { code: 429, message: msg, status: 'RESOURCE_EXHAUSTED', details: [{ retryDelay: '40s' }] } }), {
      status: 429,
    });
  const OK = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });

  afterEach(() => resetModelCooldowns());

  it('phân loại lỗi hạn mức phút / ngày / không có lượt free', () => {
    expect(classifyGeminiError(429, 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 5')).toBe('quota');
    expect(classifyGeminiError(429, 'Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier')).toBe('quota_day');
    expect(classifyGeminiError(429, 'Quota exceeded ... limit: 0, model: gemini-3.5-pro')).toBe('no_quota');
    expect(classifyGeminiError(404, 'models/x is not found')).toBe('not_found');
    expect(classifyGeminiError(400, 'API key not valid')).toBe('other');
    expect(parseRetryDelaySec({ error: { details: [{ retryDelay: '37s' }] } })).toBe(37);
  });

  it('chuỗi model dùng danh sách xoay vòng; model đang nghỉ xuống cuối', () => {
    const pool = ['gemma-4-31b-it', 'gemini-3.1-flash-lite'];
    expect(geminiModelChain('gemini-3.8-flash', pool)).toEqual(['gemini-3.8-flash', 'gemma-4-31b-it', 'gemini-3.1-flash-lite']);
    markModelLimited('gemini-3.8-flash', 'quota_day');
    expect(geminiModelChain('gemini-3.8-flash', pool)).toEqual(['gemma-4-31b-it', 'gemini-3.1-flash-lite', 'gemini-3.8-flash']);
  });

  it('hết lượt → đổi ngay sang model kế tiếp (không chờ thử lại), lần sau bỏ qua model đã hết', async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(url);
        if (url.includes('/gemini-3.8-flash:')) return QUOTA('Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier');
        return OK('ok');
      })
    );
    const settings = {
      activeProvider: 'gemini' as const,
      geminiApiKey: 'test-key',
      geminiModel: 'gemini-3.8-flash',
      geminiModelPool: ['gemini-3.1-flash-lite'],
      geminiUseSearch: false,
    };
    expect((await callLlm('thử', settings)).text).toBe('ok');
    expect(urls.filter((u) => u.includes('/gemini-3.8-flash:')).length).toBe(1);
    urls.length = 0;
    await callLlm('thử lần 2', settings);
    expect(urls.length).toBe(1);
    expect(urls[0]).toContain('/gemini-3.1-flash-lite:');
  });
});
