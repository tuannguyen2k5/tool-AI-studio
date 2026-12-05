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
  type ScriptPromptOptions,
} from '../../shared/utils/promptBuilder.js';
import { getSettings } from '../utils/storage.js';
import { directProject } from '../../shared/director/autoDirector.js';
import { buildShotPlanPrompt, chunkScenesForPlan, parseShotPlan } from '../../shared/director/aiShotPlan.js';
import {
  buildPlatformCaptionsPrompt,
  parsePlatformCaptions,
  type PlatformCaptions,
} from '../../shared/utils/platformCaptions.js';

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

interface LlmCallResult {
  text: string;
  sources: SourceCitation[];
}

export async function callLlm(prompt: string, override?: Partial<AiSettings>): Promise<LlmCallResult> {
  const settings = { ...(await getSettings()), ...override };
  const provider = settings.activeProvider;

  if (provider === 'gemini') {
    if (!settings.geminiApiKey) throw new Error('Chưa nhập Gemini API Key trong Cài đặt AI.');
    const model = settings.geminiModel || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
    const isGemma = model.toLowerCase().startsWith('gemma');
    const canUseSearch = Boolean(settings.geminiUseSearch) && !isGemma;

    const sendGemini = async (withSearch: boolean) => {
      const body: Record<string, unknown> = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7 },
      };
      if (withSearch) {
        body.tools = [{ google_search: {} }];
      }
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await resp.json()) as any;
      return { resp, data };
    };

    let { resp, data } = await sendGemini(canUseSearch);
    // Fallback without google_search if search grounding hits Free Tier quota (429) or unsupported tool (400)
    if (!resp.ok && canUseSearch && (resp.status === 429 || resp.status === 400)) {
      ({ resp, data } = await sendGemini(false));
    }

    if (!resp.ok) {
      throw new Error(data?.error?.message || `Gemini API lỗi ${resp.status}`);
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
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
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
    const data = (await resp.json()) as any;
    if (!resp.ok) {
      throw new Error(data?.error?.message || `Claude API lỗi ${resp.status}`);
    }
    const text = data?.content?.map((c: any) => c.text || '').join('') ?? '';
    return { text, sources: [] };
  }

  // OpenAI-compatible (OpenAI, DeepSeek, Groq, Ollama)
  const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (!settings.openaiApiKey && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1')) {
    throw new Error('Chưa nhập OpenAI API Key trong Cài đặt AI.');
  }
  const resp = await fetch(`${baseUrl}/chat/completions`, {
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
  const data = (await resp.json()) as any;
  if (!resp.ok) {
    throw new Error(data?.error?.message || `OpenAI API lỗi ${resp.status}`);
  }
  const text = data?.choices?.[0]?.message?.content ?? '';
  return { text, sources: [] };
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
    onProgress?.('Đạo diễn tự động đang chia góc máy, dàn dựng diễn xuất & đạo cụ...', 90);
    const directed = await applyDirector(parsed.project, opts, onProgress);
    onProgress?.('Hoàn tất kịch bản!', 100);
    return directed;
  }

  // Multi-chapter workflow for 10 - 25+ minute videos
  onProgress?.('Bước 1: Đang tra nguồn & lập dàn ý chia chương...', 10);
  const outlinePrompt = buildOutlinePrompt(opts);
  const outlineRes = await callLlm(outlinePrompt);
  const outlineJson = JSON.parse(
    extractJsonBlock(outlineRes.text).replace(/,\s*([}\]])/g, '$1')
  );

  const chapters: { id: string; title: string; summary: string; targetScenes: number }[] =
    Array.isArray(outlineJson.chapters) && outlineJson.chapters.length > 0
      ? outlineJson.chapters
      : [{ id: 'ch1', title: 'Phần 1', summary: opts.topic, targetScenes: 12 }];

  const charIds: string[] = Array.isArray(outlineJson.characters)
    ? outlineJson.characters.map((c: any) => String(c.id || 'mc_dan_chuyen'))
    : ['mc_dan_chuyen'];

  const allRawScenes: any[] = [];
  let prevSummary = '';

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
      targetScenes: Math.max(8, Math.min(25, ch.targetScenes || 12)),
      characterIds: charIds,
      dialogueDensity: opts.dialogueDensity,
      previousSummary: prevSummary,
    });
    const chRes = await callLlm(chPrompt);
    const chParsed = JSON.parse(extractJsonBlock(chRes.text).replace(/,\s*([}\]])/g, '$1'));
    if (Array.isArray(chParsed.scenes)) {
      allRawScenes.push(...chParsed.scenes);
    }
    prevSummary = `${ch.title}: ${ch.summary || ''}`;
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

  onProgress?.('Đạo diễn tự động đang dàn dựng toàn bộ các chương...', 97);
  const directed = await applyDirector(validated.project, opts, onProgress);
  onProgress?.('Hoàn tất toàn bộ các chương!', 100);
  return directed;
}

export async function generatePlatformCaptionsWithAi(project: MovieProject): Promise<PlatformCaptions> {
  const res = await callLlm(buildPlatformCaptionsPrompt(project));
  return parsePlatformCaptions(res.text);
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
  const res = await callLlm(prompt);
  const parsed = parseCharacterFromPrompt(res.text);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return parsed.character;
}
