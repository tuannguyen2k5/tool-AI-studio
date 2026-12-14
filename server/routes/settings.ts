import { Router } from 'express';
import {
  getChannelProfile,
  getSettings,
  isMaskedSecret,
  maskSettingsForClient,
  saveChannelProfile,
  saveSettings,
} from '../utils/storage.js';
import { callLlm } from '../services/aiService.js';
import { testAzureSpeech } from '../services/ttsService.js';
import { classifyGeminiError, markModelLimited, markModelOk, modelCooldowns, parseRetryDelaySec } from '../services/geminiRotation.js';
import type { AiSettings } from '../../shared/types.js';

export const settingsRouter = Router();

function unmaskOverride(body: Partial<AiSettings>, current: AiSettings): Partial<AiSettings> {
  const out: Partial<AiSettings> = { ...body };
  const keys: (keyof AiSettings)[] = [
    'geminiApiKey',
    'claudeApiKey',
    'openaiApiKey',
    'azureSpeechKey',
    'elevenlabsApiKey',
  ];
  for (const k of keys) {
    if (isMaskedSecret(out[k])) {
      (out as any)[k] = current[k];
    }
  }
  return out;
}

settingsRouter.get('/', async (_req, res) => {
  const settings = await getSettings();
  res.json({ settings: maskSettingsForClient(settings) });
});

settingsRouter.put('/', async (req, res) => {
  const settings = await saveSettings(req.body);
  res.json({ settings: maskSettingsForClient(settings) });
});

settingsRouter.post('/test-ai', async (req, res) => {
  try {
    const current = await getSettings();
    const override = unmaskOverride(req.body || {}, current);
    const reply = await callLlm('Trả lời đúng 1 từ: OK', {
      ...override,
      geminiUseSearch: false,
    });
    res.json({ ok: true, reply: reply.text.trim() });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

settingsRouter.post('/test-tts', async (req, res) => {
  try {
    const current = await getSettings();
    const rawKey = req.body?.azureSpeechKey;
    const key = String(
      (!rawKey || isMaskedSecret(rawKey) ? current.azureSpeechKey : rawKey) || ''
    ).trim();
    const region = String(req.body?.azureSpeechRegion || current.azureSpeechRegion || 'southeastasia').trim();
    if (!key) return res.status(400).json({ ok: false, error: 'Chưa nhập Azure Speech Key.' });
    const bytes = await testAzureSpeech(key, region);
    res.json({ ok: true, bytes });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

settingsRouter.post('/gemini-models', async (req, res) => {
  try {
    const current = await getSettings();
    const rawKey = req.body?.geminiApiKey;
    const apiKey = String(
      (!rawKey || isMaskedSecret(rawKey) ? current.geminiApiKey : rawKey) || ''
    ).trim();
    if (!apiKey) {
      return res.status(400).json({ error: 'Chưa có Gemini API Key để lấy danh sách model.' });
    }
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    const data = (await resp.json()) as any;
    if (!resp.ok) {
      return res.status(400).json({ error: data?.error?.message || `Gemini API lỗi ${resp.status}` });
    }
    // Bỏ model không dùng để viết chữ: ảnh (Nano Banana), nhạc (Lyria), giọng nói, agent…
    const excluded = ['tts', 'embedding', 'imagen', 'veo', 'audio', 'aqa', 'robotics', 'computer-use', 'deep-research', 'image', 'banana', 'lyria', 'transcribe', 'antigravity', 'customtools', 'live'];
    const labels: Record<string, string> = {};
    for (const m of data?.models || []) {
      const id = String(m?.name || '').replace(/^models\//, '');
      if (id && m?.displayName) labels[id] = String(m.displayName);
    }
    const models: string[] = (data?.models || [])
      .filter(
        (m: any) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m: any) => String(m.name || '').replace(/^models\//, ''))
      .filter((name: string) => {
        if (!name) return false;
        const low = name.toLowerCase();
        return !excluded.some((ex) => low.includes(ex));
      })
      .sort((a: string, b: string) => {
        const rank = (id: string) => {
          if (id.includes('flash-lite')) return 0;
          if (id === 'gemini-flash-latest') return 1;
          if (id.includes('flash')) return 2;
          if (id.startsWith('gemma-4')) return 3;
          if (id.includes('pro')) return 4;
          return 5;
        };
        return rank(a) - rank(b);
      });
    res.json({ models, labels, cooldowns: modelCooldowns() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Gọi thử từng model (1 lượt/model, câu rất ngắn) để biết model nào key này gọi được thật.
 * ok = dùng được; quota = có quyền nhưng đang hết lượt; no_quota = không có lượt miễn phí; error = lỗi khác.
 */
settingsRouter.post('/gemini-models/probe', async (req, res) => {
  try {
    const current = await getSettings();
    const rawKey = req.body?.geminiApiKey;
    const apiKey = String((!rawKey || isMaskedSecret(rawKey) ? current.geminiApiKey : rawKey) || '').trim();
    const models: string[] = Array.isArray(req.body?.models)
      ? req.body.models.map(String).filter(Boolean).slice(0, 40)
      : [];
    if (!apiKey) return res.status(400).json({ error: 'Chưa có Gemini API Key.' });
    if (models.length === 0) return res.status(400).json({ error: 'Chưa có model nào để kiểm tra.' });

    type ProbeStatus = 'ok' | 'quota' | 'no_quota' | 'error';
    const results: Record<string, { status: ProbeStatus; message?: string }> = {};
    const probeOne = async (model: string) => {
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'Trả lời đúng 1 từ: OK' }] }],
              generationConfig: { maxOutputTokens: 16 },
            }),
            signal: AbortSignal.timeout(30_000),
          }
        );
        const data = (await resp.json().catch(() => ({}))) as any;
        if (resp.ok) {
          markModelOk(model);
          results[model] = { status: 'ok' };
          return;
        }
        const msg = String(data?.error?.message || `Lỗi ${resp.status}`);
        const kind = classifyGeminiError(resp.status, msg);
        if (kind !== 'other') markModelLimited(model, kind, parseRetryDelaySec(data));
        if (kind === 'no_quota') results[model] = { status: 'no_quota', message: 'Không có lượt miễn phí cho key này' };
        else if (kind === 'quota' || kind === 'quota_day' || kind === 'overloaded')
          results[model] = { status: 'quota', message: kind === 'overloaded' ? 'Đang quá tải' : 'Đang hết lượt' };
        else results[model] = { status: 'error', message: msg.slice(0, 160) };
      } catch (err: any) {
        results[model] = { status: 'error', message: String(err?.message || err).slice(0, 160) };
      }
    };
    // 4 model cùng lúc cho nhanh
    const queue = [...models];
    await Promise.all(
      Array.from({ length: Math.min(4, queue.length) }, async () => {
        while (queue.length) await probeOne(queue.shift()!);
      })
    );
    res.json({ results });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export const channelProfileRouter = Router();

channelProfileRouter.get('/', async (_req, res) => {
  const profile = await getChannelProfile();
  res.json({ profile });
});

channelProfileRouter.put('/', async (req, res) => {
  const profile = await saveChannelProfile(req.body);
  res.json({ profile });
});
