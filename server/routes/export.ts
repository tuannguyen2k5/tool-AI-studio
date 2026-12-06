import { Router } from 'express';
import type { MovieProject } from '../../shared/types.js';
import { exportManager } from '../services/exportService.js';
import { createPublishKitZip } from '../services/publishKitService.js';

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

  const existing = exportManager.getJob(req.params.jobId);
  if (
    existing &&
    (existing.status === 'done' || existing.status === 'error' || existing.status === 'cancelled')
  ) {
    res.write(`data: ${JSON.stringify(existing)}\n\n`);
    res.end();
    return;
  }

  let closed = false;
  let unsub: () => void = () => {};
  unsub = exportManager.subscribe(req.params.jobId, (state) => {
    if (closed) return;
    res.write(`data: ${JSON.stringify(state)}\n\n`);
    if (state.status === 'done' || state.status === 'error' || state.status === 'cancelled') {
      closed = true;
      queueMicrotask(() => unsub());
      res.end();
    }
  });

  req.on('close', () => {
    closed = true;
    unsub();
  });
});

exportRouter.post('/cancel/:jobId', (req, res) => {
  const ok = exportManager.cancel(req.params.jobId);
  res.json({ ok });
});

/** Đóng gói 1 chạm: MP4 (nếu đã xuất) + .SRT + thumbnail.png + metadata.txt thành file .zip */
exportRouter.post('/publish-kit', async (req, res) => {
  try {
    const { project, jobIds } = req.body as { project?: MovieProject; jobIds?: string[] };
    if (!project || !Array.isArray(project.scenes)) {
      return res.status(400).json({ error: 'Thiếu dữ liệu phim để đóng gói.' });
    }

    const kit = await createPublishKitZip(project, jobIds);
    res.json({
      zipUrl: kit.zipUrl,
      filename: kit.filename,
      includedFiles: kit.includedFiles,
      sizeBytes: kit.sizeBytes,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
