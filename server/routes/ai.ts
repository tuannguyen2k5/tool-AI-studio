import { applyDramatize, removeDramatization } from '../../shared/director/dramatize.js';
import { Router } from 'express';
import {
  designProjectVisualsWithAi,
  evaluateWithAi,
  expandSceneDialogueWithAi,
  generateCharacterWithAi,
  generateFullMovieWithAi,
  generatePlatformCaptionsWithAi,
  generateShotPlanWithAi,
  factCheckWithAi,
  polishScriptWithAi,
  dramatizeWithAi,
  drawWeakLocationsWithAi,
  unifyLocationBackgrounds,
} from '../services/aiService.js';
import {
  applyVisualDesignToProject,
  parseVisualDesignReply,
  type VisualDesignOptions,
} from '../../shared/director/aiVisualDesigner.js';
import { parseShotPlan } from '../../shared/director/aiShotPlan.js';
import { parseFactCheck } from '../../shared/factcheck/factCheck.js';
import { applyScriptEdits } from '../../shared/utils/scriptEditor.js';
import { parsePlatformCaptions } from '../../shared/utils/platformCaptions.js';
import { repairAndValidateProjectJson } from '../../shared/utils/promptBuilder.js';
import { saveProject } from '../utils/storage.js';
import { directProject } from '../../shared/director/autoDirector.js';
import { attachPov } from '../../shared/director/storyCast.js';
import { snapshotBeforeAi } from '../services/snapshotService.js';
import { renderContactSheets, reviewProjectVisualsWithAi } from '../services/visualReviewService.js';
import { buildVisualReviewPrompt, parseVisualReview, pickReviewFrames } from '../../shared/review/visualReview.js';
import { renderMotionSheets, reviewProjectMotionWithAi } from '../services/motionReviewService.js';
import { parseMotionReview, pickMotionStrips } from '../../shared/review/motionReview.js';

export const aiRouter = Router();

aiRouter.post('/generate-movie', async (req, res) => {
  // Stream progress via SSE or return JSON directly
  const useSse = req.headers.accept?.includes('text/event-stream');
  if (useSse) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    const send = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const project = await generateFullMovieWithAi(req.body, (step, percent) => {
        send('progress', { step, percent });
      });
      const saved = await saveProject(project);
      send('done', { project: saved });
      res.end();
    } catch (err: any) {
      send('error', { error: err.message });
      res.end();
    }
    return;
  }

  try {
    const project = await generateFullMovieWithAi(req.body);
    const saved = await saveProject(project);
    res.json({ project: saved });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/import-json', async (req, res) => {
  const { rawText, defaults, save = true, director, pov } = req.body;
  if (!rawText || typeof rawText !== 'string') {
    return res.status(400).json({ error: 'Chưa dán nội dung JSON.' });
  }
  const result = repairAndValidateProjectJson(rawText, defaults);
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  const intensity = ['calm', 'balanced', 'energetic'].includes(director) ? director : undefined;
  const withPov = pov?.name ? attachPov(result.project, pov) : result.project;
  const base = intensity ? directProject(withPov, { intensity }).project : withPov;
  const project = save ? await saveProject(base) : base;
  res.json({ project });
});

aiRouter.post('/evaluate', async (req, res) => {
  try {
    const { project } = req.body;
    if (!project) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const feedback = await evaluateWithAi(project);
    res.json({ feedback });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/expand-scene', async (req, res) => {
  try {
    const { projectTitle, sceneTitle, currentText, language = 'vi' } = req.body;
    if (!currentText) return res.status(400).json({ error: 'Thiếu nội dung lời thoại.' });
    const result = await expandSceneDialogueWithAi({
      projectTitle: projectTitle || 'Phim hoạt hình',
      sceneTitle: sceneTitle || 'Cảnh',
      currentText,
      language,
    });
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/generate-character', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Vui lòng nhập mô tả nhân vật.' });
    }
    const character = await generateCharacterWithAi(prompt);
    res.json({ character });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/direct', (req, res) => {
  const { project, intensity } = req.body ?? {};
  if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
  res.json(directProject(project, { intensity }));
});

aiRouter.post('/captions', async (req, res) => {
  try {
    const { project, rawText } = req.body ?? {};
    // rawText: chế độ miễn phí — người dùng dán kết quả từ ChatGPT/Gemini/Claude
    if (typeof rawText === 'string' && rawText.trim()) {
      return res.json({ captions: parsePlatformCaptions(rawText) });
    }
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    res.json({ captions: await generatePlatformCaptionsWithAi(project) });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/fact-check', async (req, res) => {
  try {
    const { project, rawText } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const report =
      typeof rawText === 'string' && rawText.trim() ? parseFactCheck(rawText, project) : await factCheckWithAi(project);
    res.json({ report });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/polish-script', async (req, res) => {
  try {
    const { project, rawText } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    await snapshotBeforeAi(project, 'Trước khi AI biên tập lời kể');
    // rawText: chế độ miễn phí — dán JSON biên tập từ ChatGPT/Gemini/Claude
    const result =
      typeof rawText === 'string' && rawText.trim() ? applyScriptEdits(project, rawText) : await polishScriptWithAi(project);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** Kịch hóa: chèn đối đáp giữa nhân vật (rawText = chế độ dán miễn phí; remove = gỡ lời kịch hóa) */
aiRouter.post('/dramatize', async (req, res) => {
  try {
    const { project, rawText, remove } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    if (remove) return res.json({ project: removeDramatization(project), lines: 0, exchanges: 0, rejected: 0, notes: [] });
    await snapshotBeforeAi(project, 'Trước khi AI kịch hóa đối đáp');
    const result =
      typeof rawText === 'string' && rawText.trim() ? applyDramatize(project, rawText) : await dramatizeWithAi(project);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/shot-plan', async (req, res) => {
  try {
    const { project, rawText } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    await snapshotBeforeAi(project, 'Trước khi AI lên kế hoạch góc máy');
    // rawText: chế độ miễn phí — dán JSON từ ChatGPT/Gemini/Claude
    const plan =
      typeof rawText === 'string' && rawText.trim()
        ? parseShotPlan(rawText, project)
        : await generateShotPlanWithAi(project);
    const beats = Object.values(plan.scenes).reduce((a, h) => a + h.length, 0);
    res.json({ plan, beats });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** AI soát hình: AI nhìn các khung hình chính và chỉ lỗi (rawText = chế độ dán miễn phí) */
aiRouter.post('/visual-review', async (req, res) => {
  try {
    const { project, rawText } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const report =
      typeof rawText === 'string' && rawText.trim()
        ? parseVisualReview(rawText, project, pickReviewFrames(project))
        : await reviewProjectVisualsWithAi(project);
    res.json({ report });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** Chế độ miễn phí: ảnh ghép các khung (có nhãn F1…) + prompt để dán vào ChatGPT/Gemini/Claude */
aiRouter.post('/visual-review/sheets', async (req, res) => {
  try {
    const { project } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const picks = pickReviewFrames(project);
    if (picks.length === 0) return res.status(400).json({ error: 'Phim chưa có cảnh nào để soát hình.' });
    res.json({ prompt: buildVisualReviewPrompt(project, picks, 'sheet'), sheets: await renderContactSheets(project, picks), frames: picks.length });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** AI soát chuyển động: dải 4 khung liên tiếp ở các đoạn có chuyển động (rawText = chế độ dán miễn phí) */
aiRouter.post('/motion-review', async (req, res) => {
  try {
    const { project, rawText } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const report =
      typeof rawText === 'string' && rawText.trim()
        ? parseMotionReview(rawText, project, pickMotionStrips(project))
        : await reviewProjectMotionWithAi(project);
    res.json({ report });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** Chế độ miễn phí: ảnh dải chuyển động (nhãn M1…) + prompt để dán vào chat AI */
aiRouter.post('/motion-review/sheets', async (req, res) => {
  try {
    const { project } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const r = await renderMotionSheets(project);
    res.json({ prompt: r.prompt, sheets: r.sheets, strips: r.strips.length });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/draw-locations', async (req, res) => {
  try {
    const { project, keys } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    await snapshotBeforeAi(project, 'Trước khi AI vẽ bối cảnh địa điểm');
    const result = await drawWeakLocationsWithAi(project, Array.isArray(keys) ? keys.map(String) : undefined);
    if (result.drawn === 0) return res.status(400).json({ error: 'AI chưa vẽ được bối cảnh cho địa điểm này — hãy thử lại.' });
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

aiRouter.post('/design-visuals', async (req, res) => {
  try {
    const { project, scope = 'both', styleHint, sceneIds, rawText } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const opts: VisualDesignOptions = {
      scope: ['both', 'characters', 'backgrounds'].includes(scope) ? scope : 'both',
      styleHint: typeof styleHint === 'string' ? styleHint.trim() : undefined,
      sceneIds: Array.isArray(sceneIds) ? sceneIds.map(String) : undefined,
    };
    await snapshotBeforeAi(project, 'Trước khi AI vẽ hình (nhân vật/bối cảnh)');

    if (typeof rawText === 'string' && rawText.trim()) {
      const design = parseVisualDesignReply(rawText, project);
      const applied = applyVisualDesignToProject(project, design, opts);
      return res.json({ ...applied, project: unifyLocationBackgrounds(applied.project), design });
    }

    const result = await designProjectVisualsWithAi(project, opts);
    res.json({ ...result, project: unifyLocationBackgrounds(result.project) });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
