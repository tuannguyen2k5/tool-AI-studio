import { Router } from 'express';
import {
  synthesizeProjectTts,
  synthesizeTts,
  VOICE_OPTIONS,
} from '../services/ttsService.js';
import { saveProject } from '../utils/storage.js';

export const ttsRouter = Router();

ttsRouter.get('/voices', (_req, res) => {
  res.json({ voices: VOICE_OPTIONS });
});

ttsRouter.post('/synthesize', async (req, res) => {
  try {
    const { text, voiceId, rate, pitch } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Thiếu nội dung lời thoại.' });
    }
    const result = await synthesizeTts({ text, voiceId, rate, pitch });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

ttsRouter.post('/synthesize-project', async (req, res) => {
  try {
    const { project, autoFitDuration = true, persist = true } = req.body;
    if (!project) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });

    const updated = await synthesizeProjectTts(project, autoFitDuration);
    const meta = updated.__ttsMeta;
    delete updated.__ttsMeta;
    if (persist) {
      await saveProject(updated);
    }
    res.json({
      project: updated,
      totalCount: meta?.totalCount ?? 0,
      failedCount: meta?.failedCount ?? 0,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
