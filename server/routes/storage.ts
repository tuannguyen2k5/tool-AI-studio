import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import {
  BGM_DIR,
  EXPORTS_DIR,
  PROJECTS_DIR,
  TTS_CACHE_DIR,
  ensureDataDirs,
  getProject,
  listProjects,
} from '../utils/storage.js';

export const storageRouter = Router();

interface DirStat {
  files: number;
  bytes: number;
}

async function statDir(dir: string): Promise<DirStat> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    let files = 0;
    let bytes = 0;
    for (const ent of entries) {
      if (!ent.isFile()) continue;
      files++;
      const st = await fs.stat(path.join(dir, ent.name)).catch(() => null);
      if (st) bytes += st.size;
    }
    return { files, bytes };
  } catch {
    return { files: 0, bytes: 0 };
  }
}

async function collectReferencedTtsHashes(): Promise<Set<string>> {
  const used = new Set<string>();
  const summaries = await listProjects();
  for (const s of summaries) {
    const p = await getProject(s.id);
    if (!p) continue;
    for (const sc of p.scenes || []) {
      for (const dlg of sc.dialogues || []) {
        if (dlg.audioHash) used.add(dlg.audioHash);
      }
    }
  }
  return used;
}

async function listBgmFiles() {
  await ensureDataDirs();
  const entries = await fs.readdir(BGM_DIR, { withFileTypes: true }).catch(() => []);
  const items: { id: string; name: string; url: string; sizeBytes: number }[] = [];
  for (const ent of entries) {
    if (!ent.isFile()) continue;
    const st = await fs.stat(path.join(BGM_DIR, ent.name)).catch(() => null);
    items.push({
      id: ent.name,
      name: ent.name.replace(/^[a-z0-9]+_/, ''),
      url: `/media/bgm/${encodeURIComponent(ent.name)}`,
      sizeBytes: st?.size ?? 0,
    });
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

async function computeStats() {
  await ensureDataDirs();
  const [projects, exportsStat, ttsStat, bgmStat, usedHashes, bgmFiles] = await Promise.all([
    statDir(PROJECTS_DIR),
    statDir(EXPORTS_DIR),
    statDir(TTS_CACHE_DIR),
    statDir(BGM_DIR),
    collectReferencedTtsHashes(),
    listBgmFiles(),
  ]);

  let orphanFiles = 0;
  let orphanBytes = 0;
  try {
    const entries = await fs.readdir(TTS_CACHE_DIR, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isFile()) continue;
      const hash = ent.name.replace(/\.(mp3|json)$/i, '');
      if (!usedHashes.has(hash)) {
        orphanFiles++;
        const st = await fs.stat(path.join(TTS_CACHE_DIR, ent.name)).catch(() => null);
        if (st) orphanBytes += st.size;
      }
    }
  } catch {
    // ignore
  }

  return {
    projects,
    exports: exportsStat,
    ttsCache: ttsStat,
    ttsOrphan: { files: orphanFiles, bytes: orphanBytes },
    bgm: bgmStat,
    bgmFiles,
  };
}

storageRouter.get('/stats', async (_req, res) => {
  try {
    res.json({ stats: await computeStats() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

storageRouter.post('/clean', async (req, res) => {
  try {
    const {
      cleanExports = false,
      keepLatestExports = 5,
      cleanOrphanTts = false,
    } = req.body ?? {};
    await ensureDataDirs();
    let deletedCount = 0;
    let freedBytes = 0;

    if (cleanExports) {
      const entries = await fs.readdir(EXPORTS_DIR, { withFileTypes: true }).catch(() => []);
      const withTime: { path: string; mtimeMs: number; size: number }[] = [];
      for (const ent of entries) {
        if (!ent.isFile()) continue;
        const full = path.join(EXPORTS_DIR, ent.name);
        const st = await fs.stat(full).catch(() => null);
        if (st) withTime.push({ path: full, mtimeMs: st.mtimeMs, size: st.size });
      }
      withTime.sort((a, b) => b.mtimeMs - a.mtimeMs);
      const keep = Math.max(0, Number(keepLatestExports) || 0);
      for (const item of withTime.slice(keep)) {
        await fs.unlink(item.path).catch(() => {});
        deletedCount++;
        freedBytes += item.size;
      }
    }

    if (cleanOrphanTts) {
      const used = await collectReferencedTtsHashes();
      const entries = await fs.readdir(TTS_CACHE_DIR, { withFileTypes: true }).catch(() => []);
      for (const ent of entries) {
        if (!ent.isFile()) continue;
        const hash = ent.name.replace(/\.(mp3|json)$/i, '');
        if (!used.has(hash)) {
          const full = path.join(TTS_CACHE_DIR, ent.name);
          const st = await fs.stat(full).catch(() => null);
          await fs.unlink(full).catch(() => {});
          deletedCount++;
          freedBytes += st?.size ?? 0;
        }
      }
    }

    res.json({
      deletedCount,
      freedBytes,
      stats: await computeStats(),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

storageRouter.get('/bgm', async (_req, res) => {
  try {
    res.json({ files: await listBgmFiles() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

storageRouter.post('/bgm', async (req, res) => {
  try {
    await ensureDataDirs();
    const { name, audioBase64, ext } = req.body ?? {};
    if (typeof audioBase64 !== 'string' || !audioBase64) {
      return res.status(400).json({ error: 'Thiếu dữ liệu file nhạc nền.' });
    }
    const cleanExt = String(ext || 'mp3')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (!['mp3', 'wav', 'ogg', 'm4a', 'aac'].includes(cleanExt)) {
      return res.status(400).json({ error: 'Chỉ hỗ trợ nhạc nền định dạng MP3, WAV, OGG hoặc M4A.' });
    }
    const data = Buffer.from(audioBase64.replace(/^data:[^,]+,/, ''), 'base64');
    if (data.length < 512) {
      return res.status(400).json({ error: 'File nhạc nền quá nhỏ hoặc bị hỏng.' });
    }
    if (data.length > 20 * 1024 * 1024) {
      return res.status(400).json({ error: 'File nhạc nền tối đa 20MB.' });
    }
    const safeBase =
      String(name || 'nhac-nen')
        .replace(/\.[^.]+$/, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 48) || 'nhac_nen';
    const filename = `${Date.now().toString(36)}_${safeBase}.${cleanExt}`;
    await fs.writeFile(path.join(BGM_DIR, filename), data);
    res.json({
      file: {
        id: filename,
        name: `${safeBase}.${cleanExt}`,
        url: `/media/bgm/${encodeURIComponent(filename)}`,
        sizeBytes: data.length,
      },
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

storageRouter.delete('/bgm/:filename', async (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName) return res.status(400).json({ error: 'Tên file không hợp lệ.' });
  try {
    await fs.unlink(path.join(BGM_DIR, safeName));
    res.json({ ok: true, files: await listBgmFiles() });
  } catch {
    res.status(404).json({ error: 'Không tìm thấy file nhạc nền.' });
  }
});
