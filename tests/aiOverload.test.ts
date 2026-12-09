import { afterEach, describe, expect, it, vi } from 'vitest';
import { callLlm, friendlyAiError, geminiModelChain, isOverloadedError } from '../server/services/aiService';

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
