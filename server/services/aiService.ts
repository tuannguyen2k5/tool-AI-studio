import { attachPov, resolveStagingMode } from '../../shared/director/storyCast.js';
import { applyDramatize, buildDramatizePrompt, type DramatizeResult } from '../../shared/director/dramatize.js';
import path from 'node:path';
import type { AiSettings, AiShotPlan, CharacterDef, FactCheckReport, MovieProject, SourceCitation } from '../../shared/types.js';
import { buildFactCheckPrompt, listFactSentences, parseFactCheck } from '../../shared/factcheck/factCheck.js';
import {
  buildCharacterAiPrompt,
  parseCharacterFromPrompt,
} from '../../shared/utils/characterPrompt.js';
import {
  buildChannelEvalPrompt,
  buildChapterScenesPrompt,
  buildOutlinePrompt,
  buildSingleShotScriptPrompt,
  extractJsonBlock,
  repairAndValidateProjectJson,
  sequencesPerChapter,
  type ScriptPromptOptions,
} from '../../shared/utils/promptBuilder.js';
import { DRAFTS_DIR, getSettings, writeJsonAtomic } from '../utils/storage.js';
import { applyScriptEdits, buildScriptEditorPrompt, type ScriptEditResult } from '../../shared/utils/scriptEditor.js';
import {
  adoptCustomBackgroundsForLocations,
  groupScenesByLocation,
  planLocations,
  setLocationBackground,
  weakLocations,
} from '../../shared/director/locationBible.js';
import { directProject } from '../../shared/director/autoDirector.js';
import { buildShotPlanPrompt, chunkScenesForPlan, parseShotPlan } from '../../shared/director/aiShotPlan.js';
import {
  applyVisualDesignToProject,
  buildBackgroundRevisionPrompt,
  buildVisualDesignPrompt,
  parseVisualDesignReply,
  type VisualDesignOptions,
  type VisualDesignPayload,
} from '../../shared/director/aiVisualDesigner.js';
import { assessCustomBackground, BG_QUALITY_PASS } from '../../shared/director/backgroundQuality.js';
import { BRAND_OUTRO_ID } from '../../shared/brand/brandKit.js';
import {
  classifyGeminiError,
  geminiModelChain,
  isOverloadedError,
  markModelLimited,
  markModelOk,
  parseRetryDelaySec,
  shouldRotate,
} from './geminiRotation.js';
import {
  buildPlatformCaptionsPrompt,
  parsePlatformCaptions,
  type PlatformCaptions,
} from '../../shared/utils/platformCaptions.js';

const RETRY_DELAYS_MS = [1500, 4000, 8000];

export { GEMINI_FALLBACK_MODELS, geminiModelChain, isOverloadedError } from './geminiRotation.js';

/** Lỗi AI dễ hiểu bằng tiếng Việt */
export function friendlyAiError(provider: string, status: number, message: string | undefined, triedModels?: string[]): Error {
  if (isOverloadedError(status, message)) {
    const tried =
      triedModels && triedModels.length > 1
        ? ` (đã thử lại và đổi qua ${triedModels.length} model: ${triedModels.join(', ')})`
        : ' (đã tự thử lại vài lần)';
    return new Error(
      `Máy chủ ${provider} đang quá tải${tried}. Đây là lỗi tạm thời phía nhà cung cấp, không phải lỗi app hay khóa API: chờ vài phút rồi bấm lại, đổi nhà cung cấp trong Cài đặt AI, hoặc dùng chế độ 0đ (dán vào AI bản web).`
    );
  }
  if (triedModels && triedModels.length > 1 && (status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(message || ''))) {
    return new Error(
      `${provider}: cả ${triedModels.length} model trong danh sách xoay vòng đều đang hết hạn mức (${triedModels.join(', ')}). Chờ vài phút (hạn mức theo phút) hoặc đến ngày mai (hạn mức theo ngày), thêm model khác vào danh sách xoay vòng trong Cài đặt AI, hoặc dùng chế độ 0đ (dán vào AI bản web).`
    );
  }
  return new Error(message || `${provider} API lỗi ${status}`);
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  opts: { timeoutMs?: number; retries?: number; retryOn429?: boolean } = {}
): Promise<{ resp: Response; data: any }> {
  const timeoutMs = opts.timeoutMs ?? 90_000;
  const retries = opts.retries ?? 2;
  let lastErr: unknown = null;
  let lastResp: Response | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      lastResp = resp;
      const data = await resp.json().catch(() => ({}));
      if (resp.ok) return { resp, data };

      // Hết hạn mức thật (không phải quá tải) mà còn model khác để đổi → khỏi chờ thử lại
      const quotaOnly = resp.status === 429 && opts.retryOn429 === false && !isOverloadedError(429, data?.error?.message);
      const retryable = !quotaOnly && (resp.status === 429 || resp.status >= 500);
      if (!retryable || attempt >= retries) {
        return { resp, data };
      }
    } catch (err) {
      lastErr = err;
      if (attempt >= retries) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Lỗi kết nối AI (hết thời gian hoặc mất mạng): ${msg}`);
      }
    }
    let waitMs = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
    // Máy chủ báo chờ bao lâu thì theo (tối đa 20 giây)
    const ra = Number(lastResp?.headers.get('retry-after'));
    if (Number.isFinite(ra) && ra > 0) waitMs = Math.min(20_000, Math.max(waitMs, ra * 1000));
    await new Promise((r) => setTimeout(r, waitMs));
  }

  throw lastErr instanceof Error ? lastErr : new Error('Không thể kết nối máy chủ AI.');
}

function parseLenientJson<T = any>(rawText: string): T {
  let block = extractJsonBlock(rawText);
  // Xóa dấu phẩy dư trước } hoặc ] và ký tự điều khiển lỗi ngoài \n\r\t
  block = block
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ');
  return JSON.parse(block) as T;
}

async function applyDirector(
  project: MovieProject,
  opts: ScriptPromptOptions,
  onProgress?: (step: string, percent: number) => void
): Promise<MovieProject> {
  if (opts.director === 'off') return project;
  let base = project;
  if (opts.directorAi !== false) {
    try {
      onProgress?.('AI đang đọc kịch bản & lập kế hoạch góc máy từng câu...', 92);
      const plan = await generateShotPlanWithAi(project);
      base = { ...project, director: { enabled: true, intensity: 'balanced', ...(project.director ?? {}), aiPlan: plan } };
    } catch (err: any) {
      // Không chặn cả quy trình: thiếu kế hoạch AI thì Đạo diễn dùng quy tắc
      console.warn('Kế hoạch góc máy AI lỗi, dùng quy tắc:', err?.message);
    }
  }
  return directProject(base, { intensity: opts.director ?? (opts.aspectRatio === '9:16' ? 'energetic' : 'balanced') }).project;
}

/** AI đọc kịch bản và đề xuất góc máy / đạo cụ / chữ / diễn xuất cho từng câu (chia nhóm cảnh nếu dài). */
export async function generateShotPlanWithAi(
  project: MovieProject,
  onProgress?: (done: number, total: number) => void
): Promise<AiShotPlan> {
  const chunks = chunkScenesForPlan(project);
  if (chunks.length === 0) throw new Error('Phim chưa có lời thoại để lập kế hoạch.');
  let plan: AiShotPlan | undefined;
  for (let i = 0; i < chunks.length; i++) {
    onProgress?.(i, chunks.length);
    const res = await callLlm(buildShotPlanPrompt(project, chunks[i]));
    plan = parseShotPlan(res.text, project, plan);
  }
  onProgress?.(chunks.length, chunks.length);
  return plan!;
}

/**
 * Gọi Gemini, tự xoay vòng qua danh sách model khi model đang dùng hết hạn mức / quá tải /
 * không tồn tại. Model lỗi được cho "nghỉ" để lần gọi sau bỏ qua luôn.
 */
async function callGeminiRotating(
  settings: AiSettings,
  send: (url: string, model: string, isLast: boolean) => Promise<{ resp: Response; data: any }>
): Promise<{ resp: Response; data: any; tried: string[] }> {
  const tried: string[] = [];
  let resp!: Response;
  let data: any;
  const chain = geminiModelChain(settings.geminiModel || 'gemini-3.5-flash-lite', settings.geminiModelPool ?? []);
  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    tried.push(model);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
    ({ resp, data } = await send(url, model, i === chain.length - 1));
    if (resp.ok) {
      markModelOk(model);
      break;
    }
    const kind = classifyGeminiError(resp.status, data?.error?.message);
    if (!shouldRotate(kind)) break;
    markModelLimited(model, kind, parseRetryDelaySec(data));
    if (i < chain.length - 1) console.warn(`Gemini ${model}: ${kind}, chuyển sang ${chain[i + 1]}...`);
  }
  if (resp.ok && tried.length > 1) console.warn(`Gemini: đã dùng model ${tried[tried.length - 1]}`);
  return { resp, data, tried };
}

interface LlmCallResult {
  text: string;
  sources: SourceCitation[];
}

/**
 * Gọi AI cho việc VẼ (thiết kế nhân vật, bối cảnh vector, vẽ lại bối cảnh yếu): dùng model vẽ riêng
 * trong Cài đặt (model mạnh hơn vẽ bố cục đẹp hơn), hết lượt thì vẫn xoay vòng như thường.
 */
export async function callArtLlm(prompt: string): Promise<LlmCallResult> {
  const settings = await getSettings();
  const art = settings.geminiArtModel?.trim();
  if (settings.activeProvider !== 'gemini' || !art) return callLlm(prompt);
  return callLlm(prompt, { geminiModel: art, geminiUseSearch: false });
}

export async function callLlm(prompt: string, override?: Partial<AiSettings>): Promise<LlmCallResult> {
  const settings = { ...(await getSettings()), ...override };
  const provider = settings.activeProvider;

  if (provider === 'gemini') {
    if (!settings.geminiApiKey) throw new Error('Chưa nhập Gemini API Key trong Cài đặt AI.');
    const canSearchBase = Boolean(settings.geminiUseSearch);
    const { resp, data, tried } = await callGeminiRotating(settings, async (url, model, isLast) => {
      const isGemma = model.toLowerCase().startsWith('gemma');
      const canUseSearch = canSearchBase && !isGemma;
      const sendGemini = async (withSearch: boolean) => {
        const body: Record<string, unknown> = {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7 },
        };
        if (withSearch) {
          body.tools = [{ google_search: {} }];
        }
        return fetchWithRetry(
          url,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
          { retryOn429: isLast }
        );
      };
      let r = await sendGemini(canUseSearch);
      // Hết lượt Google Search (429) hoặc model không hỗ trợ công cụ (400) → thử lại không kèm Search
      if (!r.resp.ok && canUseSearch && (r.resp.status === 429 || r.resp.status === 400)) {
        r = await sendGemini(false);
      }
      return r;
    });

    if (!resp.ok) {
      throw friendlyAiError('Gemini', resp.status, data?.error?.message, tried);
    }
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: any) => p.text || '')
        .join('') ?? '';

    const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources: SourceCitation[] = chunks
      .filter((c: any) => c.web?.uri)
      .map((c: any) => ({
        title: c.web.title || c.web.uri,
        url: c.web.uri,
      }));
    return { text, sources };
  }

  if (provider === 'claude') {
    if (!settings.claudeApiKey) throw new Error('Chưa nhập Claude API Key trong Cài đặt AI.');
    const { resp, data } = await fetchWithRetry('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.claudeApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: settings.claudeModel || 'claude-sonnet-4-20250514',
        max_tokens: 8192,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!resp.ok) {
      throw friendlyAiError('Claude', resp.status, data?.error?.message);
    }
    const text = data?.content?.map((c: any) => c.text || '').join('') ?? '';
    return { text, sources: [] };
  }

  // OpenAI-compatible (OpenAI, DeepSeek, Groq, Ollama)
  const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (!settings.openaiApiKey && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1')) {
    throw new Error('Chưa nhập OpenAI API Key trong Cài đặt AI.');
  }
  const { resp, data } = await fetchWithRetry(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(settings.openaiApiKey ? { Authorization: `Bearer ${settings.openaiApiKey}` } : {}),
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
    }),
  });
  if (!resp.ok) {
    throw friendlyAiError('OpenAI', resp.status, data?.error?.message);
  }
  const text = data?.choices?.[0]?.message?.content ?? '';
  return { text, sources: [] };
}

export interface LlmImage {
  mime: 'image/jpeg' | 'image/png';
  /** base64, không kèm tiền tố data: */
  base64: string;
}

/**
 * Gọi AI kèm ảnh (soát hình). Gemini / Claude / OpenAI-compatible đều nhận ảnh base64.
 * Nhà cung cấp/model không nhìn được ảnh sẽ báo lỗi rõ ràng.
 */
export async function callLlmVision(prompt: string, images: LlmImage[], override?: Partial<AiSettings>): Promise<string> {
  const settings = { ...(await getSettings()), ...override };
  const provider = settings.activeProvider;
  const noVision = (msg: string) =>
    new Error(`Model AI đang chọn có thể không nhìn được ảnh (${msg}). Hãy chọn model có hỗ trợ ảnh (vd Gemini Flash, Claude, GPT-4o) hoặc dùng chế độ dán miễn phí.`);

  if (provider === 'gemini') {
    if (!settings.geminiApiKey) throw new Error('Chưa nhập Gemini API Key trong Cài đặt AI.');
    const { resp, data, tried } = await callGeminiRotating(settings, (url, _model, isLast) =>
      fetchWithRetry(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: prompt }, ...images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.base64 } }))],
              },
            ],
            generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
          }),
        },
        { retryOn429: isLast }
      )
    );
    if (!resp.ok) {
      const msg = data?.error?.message || `Gemini API lỗi ${resp.status}`;
      if (resp.status === 400 && /image|inline|modal/i.test(msg)) throw noVision(msg);
      throw friendlyAiError('Gemini', resp.status, msg, tried);
    }
    return data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') ?? '';
  }

  if (provider === 'claude') {
    if (!settings.claudeApiKey) throw new Error('Chưa nhập Claude API Key trong Cài đặt AI.');
    const { resp, data } = await fetchWithRetry('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.claudeApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: settings.claudeModel || 'claude-sonnet-4-20250514',
        max_tokens: 8192,
        messages: [
          {
            role: 'user',
            content: [
              ...images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.base64 } })),
              { type: 'text', text: prompt },
            ],
          },
        ],
      }),
    });
    if (!resp.ok) throw friendlyAiError('Claude', resp.status, data?.error?.message);
    return data?.content?.map((c: any) => c.text || '').join('') ?? '';
  }

  const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (!settings.openaiApiKey && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1')) {
    throw new Error('Chưa nhập OpenAI API Key trong Cài đặt AI.');
  }
  const { resp, data } = await fetchWithRetry(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(settings.openaiApiKey ? { Authorization: `Bearer ${settings.openaiApiKey}` } : {}),
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            ...images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.base64}` } })),
          ],
        },
      ],
      temperature: 0.3,
    }),
  });
  if (!resp.ok) {
    const msg = data?.error?.message || `OpenAI API lỗi ${resp.status}`;
    if (resp.status === 400 && /image|vision|content/i.test(msg)) throw noVision(msg);
    throw new Error(msg);
  }
  return data?.choices?.[0]?.message?.content ?? '';
}

export async function generateFullMovieWithAi(
  opts: ScriptPromptOptions,
  onProgress?: (step: string, percent: number) => void
): Promise<MovieProject> {
  if (opts.targetMinutes <= 6) {
    onProgress?.('Đang nghiên cứu chủ đề & viết kịch bản JSON...', 25);
    const prompt = buildSingleShotScriptPrompt(opts);
    const res = await callLlm(prompt);
    const parsed = repairAndValidateProjectJson(res.text, {
      niche: opts.niche,
      aspectRatio: opts.aspectRatio,
      artStyle: opts.artStyle,
      language: opts.language,
    });
    if (!parsed.ok) {
      throw new Error(`AI trả về JSON chưa hợp lệ: ${parsed.error}`);
    }
    if (res.sources.length > 0) {
      parsed.project.sources = [...parsed.project.sources, ...res.sources];
    }
    const base = opts.pov?.name ? attachPov(parsed.project, opts.pov) : parsed.project;
    const polished = await maybePolish(base, opts, onProgress);
    onProgress?.('Đạo diễn tự động đang chia góc máy, dàn dựng diễn xuất & đạo cụ...', 90);
    let directed = await applyDirector(polished, opts, onProgress);
    directed = await designVisualsForGeneration(directed, opts, onProgress);
    onProgress?.('Hoàn tất kịch bản!', 100);
    return directed;
  }

  // Multi-chapter workflow for 10 - 25+ minute videos
  onProgress?.('Bước 1: Đang tra nguồn & lập dàn ý chia chương...', 10);
  const outlinePrompt = buildOutlinePrompt(opts);
  let outlineRes = await callLlm(outlinePrompt);
  let outlineJson: any;
  try {
    outlineJson = parseLenientJson(outlineRes.text);
  } catch {
    onProgress?.('Dàn ý JSON chưa chuẩn, đang yêu cầu AI viết lại...', 12);
    outlineRes = await callLlm(`${outlinePrompt}\n\nCHÚ Ý: Chỉ trả về 1 object JSON hợp lệ, không thêm chữ bên ngoài.`);
    try {
      outlineJson = parseLenientJson(outlineRes.text);
    } catch (err: any) {
      throw new Error(`AI trả về dàn ý JSON không hợp lệ: ${err?.message || 'Lỗi cú pháp JSON'}`);
    }
  }

  const chapters: { id: string; title: string; summary: string; targetScenes: number }[] =
    Array.isArray(outlineJson.chapters) && outlineJson.chapters.length > 0
      ? outlineJson.chapters
      : [{ id: 'ch1', title: 'Phần 1', summary: opts.topic, targetScenes: 12 }];

  const charIds: string[] = Array.isArray(outlineJson.characters)
    ? outlineJson.characters.map((c: any) => String(c.id || 'mc_dan_chuyen'))
    : ['mc_dan_chuyen'];

  const allRawScenes: any[] = [];
  let prevSummary = '';
  const draftPath = path.join(DRAFTS_DIR, `draft-${Date.now().toString(36)}.json`);

  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    const pct = 15 + Math.round(((i + 1) / chapters.length) * 80);
    onProgress?.(`Bước 2 (${i + 1}/${chapters.length}): Đang viết "${ch.title}"...`, pct);

    const chPrompt = buildChapterScenesPrompt({
      topic: opts.topic,
      niche: opts.niche,
      aspectRatio: opts.aspectRatio,
      language: opts.language,
      chapterId: ch.id,
      chapterTitle: ch.title,
      chapterSummary: ch.summary || ch.title,
      targetScenes: sequencesPerChapter(opts, chapters.length),
      characterIds: charIds,
      dialogueDensity: opts.dialogueDensity,
      previousSummary: prevSummary,
      pov: opts.pov,
      firstChapter: i === 0,
    });

    let chParsed: any = null;
    let lastChErr = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const promptToUse =
          attempt === 0
            ? chPrompt
            : `${chPrompt}\n\nCHÚ Ý: Lần trước JSON bị lỗi cú pháp (${lastChErr}). Hãy trả về duy nhất JSON thuần hợp lệ.`;
        const chRes = await callLlm(promptToUse);
        chParsed = parseLenientJson(chRes.text);
        if (Array.isArray(chParsed?.scenes) && chParsed.scenes.length > 0) break;
        lastChErr = 'Thiếu danh sách cảnh (scenes)';
        chParsed = null;
      } catch (err: any) {
        lastChErr = err?.message || 'JSON không hợp lệ';
      }
    }

    if (!chParsed || !Array.isArray(chParsed.scenes)) {
      throw new Error(`Không thể đọc kịch bản chương ${i + 1} ("${ch.title}"): ${lastChErr}`);
    }

    allRawScenes.push(...chParsed.scenes);
    prevSummary = `${ch.title}: ${ch.summary || ''}`;
    await writeJsonAtomic(draftPath, {
      topic: opts.topic,
      completedChapters: i + 1,
      totalChapters: chapters.length,
      scenesCount: allRawScenes.length,
    }).catch(() => {});
  }

  const combined = {
    title: outlineJson.title || opts.topic,
    niche: opts.niche,
    aspectRatio: opts.aspectRatio,
    artStyle: opts.artStyle,
    bgm: outlineJson.bgm,
    language: opts.language,
    sources: [...(outlineJson.sources || []), ...outlineRes.sources],
    characters: outlineJson.characters || [],
    chapters: chapters.map((c) => ({ id: c.id, title: c.title, summary: c.summary })),
    scenes: allRawScenes,
  };

  const validated = repairAndValidateProjectJson(JSON.stringify(combined), {
    niche: opts.niche,
    aspectRatio: opts.aspectRatio,
    artStyle: opts.artStyle,
    language: opts.language,
  });
  if (!validated.ok) throw new Error(validated.error);

  const polished = await maybePolish(opts.pov?.name ? attachPov(validated.project, opts.pov) : validated.project, opts, onProgress);
  onProgress?.('Đạo diễn tự động đang dàn dựng toàn bộ các chương...', 97);
  let directed = await applyDirector(polished, opts, onProgress);
  directed = await designVisualsForGeneration(directed, opts, onProgress);
  onProgress?.('Hoàn tất toàn bộ các chương!', 100);
  return directed;
}

export async function generatePlatformCaptionsWithAi(project: MovieProject): Promise<PlatformCaptions> {
  const res = await callLlm(buildPlatformCaptionsPrompt(project));
  return parsePlatformCaptions(res.text);
}

/**
 * Biên tập viên AI: đọc lại cả kịch bản, viết lại câu chữ cho liền mạch (giữ nguyên dữ kiện).
 * Video dài được chia nhóm trường đoạn; mỗi nhóm được biên tập trên kết quả của nhóm trước.
 */
export async function polishScriptWithAi(project: MovieProject): Promise<ScriptEditResult> {
  const chunks = chunkScenesForPlan(project, 90);
  let current = project;
  let changed = 0;
  let rejected = 0;
  const notes: string[] = [];
  const scores: number[] = [];
  for (const ids of chunks) {
    const res = await callLlm(buildScriptEditorPrompt(current, ids));
    const r = applyScriptEdits(current, res.text);
    current = r.project;
    changed += r.changed;
    rejected += r.rejected;
    notes.push(...r.notes);
    if (typeof r.score === 'number') scores.push(r.score);
  }
  const score = scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)) : undefined;
  return { project: current, changed, rejected, score, notes: notes.slice(0, 8) };
}

/**
 * Địa điểm khớp kém với kho bối cảnh vẽ sẵn → nhờ AI vẽ riêng một bối cảnh cho mỗi địa điểm đó
 * (vẽ theo trường đoạn đầu tiên, rồi dùng chung cho mọi trường đoạn cùng địa điểm).
 */
export async function drawWeakLocationsWithAi(
  project: MovieProject,
  keys?: string[]
): Promise<{ project: MovieProject; drawn: number }> {
  // Dự án cũ chưa có sổ địa điểm: lập sổ trước để các địa điểm khác cũng được ghi nhận
  if (!project.locations?.length && project.scenes.some((s) => s.location)) project = planLocations(project).project;
  const targetKeys = keys && keys.length > 0 ? keys : weakLocations(project).map((w) => w.key);
  if (targetKeys.length === 0) return { project, drawn: 0 };
  const groups = groupScenesByLocation(project).filter((g) => targetKeys.includes(g.key));
  if (groups.length === 0) return { project, drawn: 0 };
  const sceneIds = groups.map((g) => g.scenes[0].id);
  const designed = await designProjectVisualsWithAi(project, { scope: 'backgrounds', sceneIds });
  const next = designed.project;
  const drawn = adoptCustomBackgroundsForLocations(next, sceneIds);
  return { project: next, drawn };
}

/** Sau khi AI vẽ bối cảnh cho cả phim: ép mọi trường đoạn cùng địa điểm dùng chung một bối cảnh. */
export function unifyLocationBackgrounds(project: MovieProject): MovieProject {
  if (!project.scenes.some((s) => s.location)) return project;
  const next: MovieProject = JSON.parse(JSON.stringify(project));
  for (const g of groupScenesByLocation(next)) {
    const votes = new Map<string, number>();
    for (const sc of g.scenes) votes.set(sc.backgroundId, (votes.get(sc.backgroundId) ?? 0) + 1);
    const top = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (top) setLocationBackground(next, g.key, top, next.customBackgrounds?.[top] ? 'custom' : 'ai');
  }
  return next;
}

/** Hình ảnh khi tạo phim: AI vẽ cả phim (nếu bật) hoặc chỉ vẽ các địa điểm khớp kém. Lỗi không chặn quy trình. */
async function designVisualsForGeneration(
  project: MovieProject,
  opts: ScriptPromptOptions,
  onProgress?: (step: string, percent: number) => void
): Promise<MovieProject> {
  try {
    if (opts.autoDesignVisuals) {
      onProgress?.('Họa sĩ AI đang thiết kế nhân vật & vẽ bối cảnh riêng cho từng địa điểm...', 96);
      const designed = await designProjectVisualsWithAi(project, { scope: 'both' });
      return unifyLocationBackgrounds(designed.project);
    }
    if (weakLocations(project).length > 0 && opts.drawWeakLocations !== false) {
      onProgress?.('Họa sĩ AI đang vẽ bối cảnh riêng cho các địa điểm chưa có sẵn trong kho...', 96);
      return (await drawWeakLocationsWithAi(project)).project;
    }
  } catch (err: any) {
    console.warn('AI vẽ bối cảnh lỗi, giữ bối cảnh có sẵn:', err?.message);
  }
  return project;
}

/** Bước biên tập khi tạo phim: lỗi thì giữ bản nháp, không chặn quy trình. */
async function maybePolish(
  project: MovieProject,
  opts: ScriptPromptOptions,
  onProgress?: (step: string, percent: number) => void
): Promise<MovieProject> {
  let out = project;
  if (opts.editorPass !== false) {
    try {
      onProgress?.('Biên tập viên AI đang đọc lại & chuốt lời kể cho liền mạch...', 86);
      out = (await polishScriptWithAi(out)).project;
    } catch (err: any) {
      console.warn('Biên tập kịch bản lỗi, giữ bản nháp:', err?.message);
    }
  }
  // Phim kể chuyện: cho nhân vật đối đáp với nhau ở các khoảnh khắc cao trào
  if (opts.dramatize !== false && resolveStagingMode(out) === 'story') {
    try {
      onProgress?.('Biên kịch AI đang kịch hóa: cho các nhân vật đối đáp với nhau...', 88);
      out = (await dramatizeWithAi(out)).project;
    } catch (err: any) {
      console.warn('Kịch hóa lỗi, giữ lời kể:', err?.message);
    }
  }
  return out;
}

/** Kịch hóa: AI viết các lượt đối đáp ngắn giữa nhân vật, chèn vào sau câu kể dẫn tới khoảnh khắc đó */
export async function dramatizeWithAi(project: MovieProject): Promise<DramatizeResult> {
  const res = await callLlm(buildDramatizePrompt(project));
  return applyDramatize(project, res.text);
}

/** Kiểm chứng sự kiện; video dài được chia nhóm cảnh để mỗi lần gọi không quá dài. */
export async function factCheckWithAi(project: MovieProject): Promise<FactCheckReport> {
  const chunks = chunkScenesForPlan(project, 60);
  const items: FactCheckReport['items'] = [];
  for (const ids of chunks) {
    const part = { ...project, scenes: project.scenes.filter((s) => ids.includes(s.id)) };
    if (listFactSentences(part).every((x) => !x.checkable)) continue;
    const res = await callLlm(buildFactCheckPrompt(part));
    items.push(...parseFactCheck(res.text, part).items);
  }
  if (items.length === 0) throw new Error('Kịch bản không có câu chứa năm/tên/con số cần kiểm chứng.');
  return { checkedAt: new Date().toISOString(), items };
}

export async function evaluateWithAi(project: MovieProject): Promise<string> {
  const prompt = buildChannelEvalPrompt(project);
  const res = await callLlm(prompt);
  return res.text;
}

export async function expandSceneDialogueWithAi(params: {
  projectTitle: string;
  sceneTitle: string;
  currentText: string;
  language: 'vi' | 'en';
}): Promise<{ text: string; estimatedDuration: number }> {
  const prompt = `Hãy viết lại đoạn lời thoại sau cho cảnh "${params.sceneTitle}" trong video "${params.projectTitle}" để câu chữ đầy đặn, giàu chi tiết và tự nhiên hơn (khoảng 35–55 từ, 2–3 câu hoàn chỉnh, ngôn ngữ ${params.language === 'vi' ? 'Tiếng Việt' : 'English'}).
Lời thoại gốc: "${params.currentText}"
Chỉ trả về đúng đoạn lời thoại mới (không giải thích, không dấu ngoặc kép thừa).`;

  const res = await callLlm(prompt);
  const clean = res.text.trim().replace(/^["'“]+|["'”]+$/g, '');
  const words = clean.split(/\s+/).filter(Boolean).length;
  const estimatedDuration = Math.max(2.5, Number((words / 2.4).toFixed(1)));
  return { text: clean, estimatedDuration };
}

export async function generateCharacterWithAi(description: string): Promise<CharacterDef> {
  const prompt = buildCharacterAiPrompt(description);
  const res = await callArtLlm(prompt);
  const parsed = parseCharacterFromPrompt(res.text);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.character;
}

/**
 * AI phân tích kịch bản để tự thiết kế nhân vật và tự vẽ bối cảnh vector riêng cho từng cảnh.
 */
async function designProjectVisualsOnce(
  project: MovieProject,
  opts: VisualDesignOptions
): Promise<{
  project: MovieProject;
  design: VisualDesignPayload;
  summary: { charactersCount: number; backgroundsCount: number; scenesUpdated: number };
}> {
  const allTargets = project.scenes
    .filter((s) => s.id !== BRAND_OUTRO_ID && (!opts.sceneIds || opts.sceneIds.includes(s.id)))
    .map((s) => s.id);

  // Chia nhóm tối đa 8 cảnh/lượt nếu là phim dài để AI vẽ chi tiết từng bối cảnh
  const chunkSize = 8;
  if (opts.scope === 'characters' || allTargets.length <= chunkSize) {
    const prompt = buildVisualDesignPrompt(project, opts);
    const res = await callArtLlm(prompt);
    const design = parseVisualDesignReply(res.text, project);
    const applied = applyVisualDesignToProject(project, design, opts);
    return { ...applied, design };
  }

  let curProject = project;
  const mergedDesign: VisualDesignPayload = { characters: [], backgrounds: [], sceneAssignments: [] };
  let totalChars = 0;
  let totalBgs = 0;
  let totalScenes = 0;

  for (let i = 0; i < allTargets.length; i += chunkSize) {
    const slice = allTargets.slice(i, i + chunkSize);
    const chunkScope: VisualDesignOptions['scope'] = i === 0 ? opts.scope : 'backgrounds';
    const chunkOpts: VisualDesignOptions = {
      scope: chunkScope,
      styleHint: opts.styleHint,
      sceneIds: slice,
    };
    const res = await callArtLlm(buildVisualDesignPrompt(curProject, chunkOpts));
    const parsed = parseVisualDesignReply(res.text, curProject);
    const applied = applyVisualDesignToProject(curProject, parsed, chunkOpts);
    curProject = applied.project;
    mergedDesign.characters.push(...parsed.characters);
    mergedDesign.backgrounds.push(...parsed.backgrounds);
    mergedDesign.sceneAssignments.push(...parsed.sceneAssignments);
    totalChars += applied.summary.charactersCount;
    totalBgs += applied.summary.backgroundsCount;
    totalScenes += applied.summary.scenesUpdated;
  }

  return {
    project: curProject,
    design: mergedDesign,
    summary: {
      charactersCount: totalChars,
      backgroundsCount: totalBgs,
      scenesUpdated: totalScenes,
    },
  };
}

/**
 * AI vẽ hình + tự chấm bối cảnh: bối cảnh mới dưới BG_QUALITY_PASS điểm được vẽ lại 1 lần kèm lỗi cụ thể,
 * giữ bản có điểm cao hơn. Lỗi ở bước vẽ lại không làm hỏng kết quả đã có.
 */
export async function designProjectVisualsWithAi(
  project: MovieProject,
  opts: VisualDesignOptions
): Promise<{
  project: MovieProject;
  design: VisualDesignPayload;
  summary: { charactersCount: number; backgroundsCount: number; scenesUpdated: number };
  quality?: { id: string; score: number; revised: boolean }[];
}> {
  const result = await designProjectVisualsOnce(project, opts);
  if (opts.scope === 'characters') return result;
  // Bối cảnh mới hoặc vừa được vẽ lại (cùng id nhưng nội dung khác)
  const before = project.customBackgrounds ?? {};
  const fresh = Object.values(result.project.customBackgrounds ?? {}).filter(
    (b) => !before[b.id] || JSON.stringify(before[b.id]) !== JSON.stringify(b)
  );
  if (fresh.length === 0) return result;

  const graded = fresh.map((spec) => ({ spec, ...assessCustomBackground(spec) }));
  const weak = graded.filter((g) => g.score < BG_QUALITY_PASS).slice(0, 6);
  const revisedIds = new Set<string>();
  if (weak.length > 0) {
    try {
      const locOf = (id: string) => result.project.scenes.find((s) => s.backgroundId === id)?.location;
      const prompt = buildBackgroundRevisionPrompt(
        result.project,
        weak.map((g) => ({ spec: g.spec, issues: g.issues, location: locOf(g.spec.id) }))
      );
      const res = await callArtLlm(prompt);
      const parsed = parseVisualDesignReply(res.text, result.project);
      for (const nb of parsed.backgrounds) {
        const old = weak.find((g) => g.spec.id === nb.id);
        if (!old) continue;
        const q = assessCustomBackground(nb);
        if (q.score > old.score) {
          result.project.customBackgrounds![nb.id] = nb;
          old.score = q.score;
          revisedIds.add(nb.id);
        }
      }
    } catch (err) {
      console.warn('[ai] vẽ lại bối cảnh điểm thấp thất bại:', (err as Error).message);
    }
  }
  return {
    ...result,
    quality: graded.map((g) => ({ id: g.spec.id, score: g.score, revised: revisedIds.has(g.spec.id) })),
  };
}
