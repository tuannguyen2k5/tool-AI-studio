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
    const excluded = ['tts', 'embedding', 'imagen', 'veo', 'audio', 'aqa', 'robotics', 'computer-use', 'deep-research'];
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
    res.json({ models });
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
