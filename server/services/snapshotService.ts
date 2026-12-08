/**
 * Lịch sử phiên bản: tự lưu 1 bản của dự án ngay TRƯỚC mỗi thao tác AI lớn (biên tập lời, vẽ bối cảnh, đạo diễn…)
 * để người dùng khôi phục được kể cả khi đã đóng trang. Mỗi dự án giữ tối đa MAX_SNAPSHOTS bản gần nhất.
 * Lưu ở data/snapshots/<projectId>/<thời điểm>.json.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { MovieProject } from '../../shared/types.js';
import { DATA_DIR, writeJsonAtomic } from '../utils/storage.js';

export const SNAPSHOTS_DIR = path.join(DATA_DIR, 'snapshots');
export const MAX_SNAPSHOTS = 10;

export interface SnapshotMeta {
  id: string;
  projectId: string;
  label: string;
  createdAt: string;
  sceneCount: number;
  durationSec: number;
}

interface SnapshotFile extends SnapshotMeta {
  hash: string;
  project: MovieProject;
}

const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '');
const dirOf = (projectId: string) => path.join(SNAPSHOTS_DIR, safe(projectId));

/** Băm nội dung (bỏ updatedAt) để không lưu 2 bản giống hệt nhau liên tiếp */
function contentHash(p: MovieProject): string {
  const { updatedAt: _u, ...rest } = p as MovieProject & { updatedAt?: string };
  return crypto.createHash('sha1').update(JSON.stringify(rest)).digest('hex');
}

async function readAll(projectId: string): Promise<SnapshotFile[]> {
  const dir = dirOf(projectId);
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json'));
  } catch {
    return [];
  }
  const out: SnapshotFile[] = [];
  for (const f of files) {
    try {
      out.push(JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')));
    } catch {
      // bỏ qua file hỏng
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveSnapshot(project: MovieProject, label: string): Promise<SnapshotMeta | null> {
  if (!project?.id || !Array.isArray(project.scenes)) return null;
  const projectId = safe(project.id);
  if (!projectId) return null;
  const hash = contentHash(project);
  const existing = await readAll(projectId);
  if (existing[0]?.hash === hash) return null;

  // Thời điểm tăng ngặt để thứ tự luôn đúng kể cả khi lưu 2 bản trong cùng 1 mili giây
  const latest = existing[0] ? Date.parse(existing[0].createdAt) : 0;
  const createdAt = new Date(Math.max(Date.now(), latest + 1)).toISOString();
  const id = `${createdAt.replace(/[-:.TZ]/g, '')}-${Math.random().toString(36).slice(2, 6)}`;
  const meta: SnapshotMeta = {
    id,
    projectId,
    label: label.slice(0, 80),
    createdAt,
    sceneCount: project.scenes.length,
    durationSec: Number(project.scenes.reduce((a, s) => a + (s.duration || 0), 0).toFixed(1)),
  };
  await writeJsonAtomic(path.join(dirOf(projectId), `${id}.json`), { ...meta, hash, project } satisfies SnapshotFile);

  // Giữ MAX_SNAPSHOTS bản mới nhất
  for (const old of existing.slice(MAX_SNAPSHOTS - 1)) {
    await fs.unlink(path.join(dirOf(projectId), `${safe(old.id)}.json`)).catch(() => {});
  }
  return meta;
}

/** Lưu bản trước thao tác AI — lỗi ghi không được chặn thao tác chính */
export async function snapshotBeforeAi(project: MovieProject, label: string): Promise<void> {
  try {
    await saveSnapshot(project, label);
  } catch (err) {
    console.warn('[snapshot] không lưu được bản trước thao tác AI:', (err as Error).message);
  }
}

export async function listSnapshots(projectId: string): Promise<SnapshotMeta[]> {
  return (await readAll(projectId)).map(({ hash: _h, project: _p, ...meta }) => meta);
}

export async function getSnapshot(projectId: string, snapshotId: string): Promise<MovieProject | null> {
  try {
    const raw = await fs.readFile(path.join(dirOf(projectId), `${safe(snapshotId)}.json`), 'utf8');
    return (JSON.parse(raw) as SnapshotFile).project;
  } catch {
    return null;
  }
}

export async function deleteSnapshots(projectId: string): Promise<void> {
  await fs.rm(dirOf(projectId), { recursive: true, force: true }).catch(() => {});
}
