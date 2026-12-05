import { Router } from 'express';
import {
  saveRecordedVoice,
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

// Giọng tự thu / tải lên cho 1 câu thoại: { audioBase64, ext, text }
ttsRouter.post('/record', async (req, res) => {
  try {
    const { audioBase64, ext, text } = req.body ?? {};
    if (typeof audioBase64 !== 'string' || !audioBase64) return res.status(400).json({ error: 'Thiếu file giọng.' });
    if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Thiếu lời thoại của câu.' });
    const data = Buffer.from(audioBase64.replace(/^data:[^,]+,/, ''), 'base64');
    if (data.length > 20 * 1024 * 1024) return res.status(400).json({ error: 'File giọng quá lớn (tối đa 20MB/câu).' });
    const { mp3Path: _p, ...result } = await saveRecordedVoice(data, String(ext || 'webm'), text);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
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
