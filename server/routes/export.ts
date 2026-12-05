import { Router } from 'express';
import { exportManager } from '../services/exportService.js';

export const exportRouter = Router();

exportRouter.post('/start', async (req, res) => {
  try {
    const { project, options } = req.body;
    if (!project) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const job = await exportManager.startExport(project, options || {});
    res.json({ job });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

exportRouter.get('/status/:jobId', (req, res) => {
  const job = exportManager.getJob(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Không tìm thấy job xuất.' });
  res.json({ job });
});

exportRouter.get('/events/:jobId', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const unsub = exportManager.subscribe(req.params.jobId, (state) => {
    res.write(`data: ${JSON.stringify(state)}\n\n`);
    if (state.status === 'done' || state.status === 'error' || state.status === 'cancelled') {
      unsub();
      res.end();
    }
  });

  req.on('close', unsub);
});

exportRouter.post('/cancel/:jobId', (req, res) => {
  const ok = exportManager.cancel(req.params.jobId);
  res.json({ ok });
});
