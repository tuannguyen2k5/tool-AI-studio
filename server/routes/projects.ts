import { Router } from 'express';
import {
  deleteProject,
  getProject,
  listProjects,
  saveProject,
} from '../utils/storage.js';
import { createShortCutFromProject } from '../../shared/utils/channelEvaluator.js';

export const projectsRouter = Router();

projectsRouter.get('/', async (_req, res) => {
  try {
    const items = await listProjects();
    res.json({ projects: items });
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
  res.json({ ok: true });
});
