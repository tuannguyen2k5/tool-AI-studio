import { Router } from 'express';
import { batchQueue } from '../services/batchService.js';

export const batchRouter = Router();

batchRouter.get('/', async (_req, res) => {
  res.json(await batchQueue.list());
});

batchRouter.post('/', async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (items.length === 0) return res.status(400).json({ error: 'Chưa có chủ đề nào.' });
  const created = await batchQueue.add(items);
  if (req.body?.autoStart) await batchQueue.start();
  res.json({ created, ...(await batchQueue.list()) });
});

batchRouter.post('/start', async (_req, res) => {
  await batchQueue.start();
  res.json(await batchQueue.list());
});

batchRouter.post('/stop', async (_req, res) => {
  batchQueue.stop();
  res.json(await batchQueue.list());
});

batchRouter.post('/clear-done', async (_req, res) => {
  await batchQueue.clearDone();
  res.json(await batchQueue.list());
});

batchRouter.post('/:id/retry', async (req, res) => {
  await batchQueue.retry(req.params.id);
  res.json(await batchQueue.list());
});

batchRouter.delete('/:id', async (req, res) => {
  const ok = await batchQueue.remove(req.params.id);
  if (!ok) return res.status(400).json({ error: 'Không xóa được mục đang chạy.' });
  res.json(await batchQueue.list());
});
