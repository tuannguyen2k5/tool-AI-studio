import { Router } from 'express';
import {
  deleteProject,
  getProject,
  listProjects,
  saveProject,
} from '../utils/storage.js';
import { createShortCutFromProject } from '../../shared/utils/channelEvaluator.js';
import { analyzeChannelVariety } from '../../shared/playbook/channelVariety.js';
import { deleteSnapshots, getSnapshot, listSnapshots, saveSnapshot } from '../services/snapshotService.js';

export const projectsRouter = Router();

projectsRouter.get('/', async (_req, res) => {
  try {
    const items = await listProjects();
    res.json({ projects: items });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** So video đang làm (gửi lên, có thể chưa lưu) với các video khác của kênh. */
projectsRouter.post('/variety', async (req, res) => {
  try {
    const project = req.body?.project;
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dự án để so sánh.' });
    const summaries = await listProjects();
    const others = [];
    for (const s of summaries) {
      if (s.id === project.id) continue;
      const p = await getProject(s.id);
      if (p) others.push(p);
    }
    res.json({ report: analyzeChannelVariety(project, others) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

projectsRouter.get('/:id', async (req, res) => {
  const proj = await getProject(req.params.id);
  if (!proj) return res.status(404).json({ error: 'Không tìm thấy phim.' });
  res.json({ project: proj });
});

projectsRouter.post('/', async (req, res) => {
  try {
    const saved = await saveProject(req.body);
    res.json({ project: saved });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

projectsRouter.put('/:id', async (req, res) => {
  try {
    const saved = await saveProject({ ...req.body, id: req.params.id });
    res.json({ project: saved });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** Lịch sử phiên bản (bản tự lưu trước mỗi thao tác AI) */
projectsRouter.get('/:id/snapshots', async (req, res) => {
  try {
    res.json({ snapshots: await listSnapshots(req.params.id) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

projectsRouter.get('/:id/snapshots/:snapId', async (req, res) => {
  const project = await getSnapshot(req.params.id, req.params.snapId);
  if (!project) return res.status(404).json({ error: 'Không tìm thấy bản lưu này.' });
  res.json({ project });
});

projectsRouter.post('/:id/snapshots', async (req, res) => {
  try {
    const { project, label } = req.body ?? {};
    if (!project?.scenes) return res.status(400).json({ error: 'Thiếu dữ liệu phim.' });
    const meta = await saveSnapshot({ ...project, id: req.params.id }, String(label || 'Bản lưu tay'));
    res.json({ snapshot: meta });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

projectsRouter.post('/:id/short-cut', async (req, res) => {
  const proj = await getProject(req.params.id);
  if (!proj) return res.status(404).json({ error: 'Không tìm thấy phim.' });
  const shortProj = createShortCutFromProject(proj);
  const saved = await saveProject(shortProj);
  res.json({ project: saved });
});

projectsRouter.delete('/:id', async (req, res) => {
  const ok = await deleteProject(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Không tìm thấy phim.' });
  await deleteSnapshots(req.params.id);
  res.json({ ok: true });
});
