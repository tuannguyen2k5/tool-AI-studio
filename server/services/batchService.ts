/**
 * Hàng đợi sản xuất hàng loạt: mỗi chủ đề chạy trọn quy trình
 * AI viết kịch bản → Đạo diễn dựng → tạo giọng (dựng lại khớp giọng) → gắn brand kit → xuất MP4 (+ khổ còn lại).
 * Chạy lần lượt từng video; hàng đợi lưu ở data/batch-queue.json nên tắt máy không mất danh sách.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AspectRatio, BatchItem, ExportJobState, MovieProject, NicheId } from '../../shared/types.js';
import { NICHE_PACKS } from '../../shared/niches/nichePacks.js';
import { applyBrandKit } from '../../shared/brand/brandKit.js';
import { buildAspectVariant, otherAspect } from '../../shared/utils/formatVariants.js';
import { DATA_DIR, getChannelProfile, saveChannelProfile, saveProject, writeJsonAtomic } from '../utils/storage.js';
import { generateFullMovieWithAi } from './aiService.js';
import { synthesizeProjectTts } from './ttsService.js';
import { exportManager } from './exportService.js';

const QUEUE_FILE = path.join(DATA_DIR, 'batch-queue.json');

export interface BatchAddInput {
  topic: string;
  niche: NicheId;
  aspectRatio: AspectRatio;
  targetMinutes?: number;
  dualFormat?: boolean;
}

function waitForExport(jobId: string): Promise<ExportJobState> {
  return new Promise((resolve) => {
    const unsub = exportManager.subscribe(jobId, (st) => {
      if (st.status === 'done' || st.status === 'error' || st.status === 'cancelled') {
        // subscribe có thể gọi đồng bộ trước khi unsub được gán
        setTimeout(() => unsub(), 0);
        resolve(st);
      }
    });
  });
}

class BatchQueue {
  private items: BatchItem[] = [];
  private loaded = false;
  private running = false;
  private stopRequested = false;
  private persistChain: Promise<void> = Promise.resolve();
  private persistScheduled = false;

  private async load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8')) as BatchItem[];
      this.items = raw.map((it) =>
        ['writing', 'voicing', 'rendering'].includes(it.status)
          ? { ...it, status: 'waiting', progress: 0, message: 'Bị gián đoạn — sẽ chạy lại' }
          : it
      );
    } catch {
      this.items = [];
    }
  }

  private persist(): Promise<void> {
    if (this.persistScheduled) return this.persistChain;
    this.persistScheduled = true;
    this.persistChain = this.persistChain
      .then(async () => {
        this.persistScheduled = false;
        const snapshot = JSON.parse(JSON.stringify(this.items)) as BatchItem[];
        await writeJsonAtomic(QUEUE_FILE, snapshot);
      })
      .catch(() => {
        this.persistScheduled = false;
      });
    return this.persistChain;
  }

  private patch(id: string, p: Partial<BatchItem>) {
    this.items = this.items.map((it) => (it.id === id ? { ...it, ...p } : it));
    void this.persist();
  }

  async list(): Promise<{ items: BatchItem[]; running: boolean }> {
    await this.load();
    return { items: this.items, running: this.running };
  }

  async add(inputs: BatchAddInput[]): Promise<BatchItem[]> {
    await this.load();
    const now = new Date().toISOString();
    const created = inputs
      .filter((i) => i.topic && i.topic.trim())
      .map<BatchItem>((i, k) => ({
        id: `batch-${Date.now().toString(36)}-${k}`,
        topic: i.topic.trim(),
        niche: NICHE_PACKS[i.niche] ? i.niche : 'history',
        aspectRatio: i.aspectRatio === '9:16' ? '9:16' : '16:9',
        targetMinutes: Math.max(0.5, Math.min(30, i.targetMinutes ?? (i.aspectRatio === '9:16' ? 1 : 5))),
        dualFormat: Boolean(i.dualFormat),
        status: 'waiting',
        progress: 0,
        createdAt: now,
      }));
    this.items.push(...created);
    await this.persist();
    return created;
  }

  async remove(id: string): Promise<boolean> {
    await this.load();
    const it = this.items.find((x) => x.id === id);
    if (!it || ['writing', 'voicing', 'rendering'].includes(it.status)) return false;
    this.items = this.items.filter((x) => x.id !== id);
    await this.persist();
    return true;
  }

  async retry(id: string): Promise<void> {
    await this.load();
    this.patch(id, { status: 'waiting', progress: 0, error: undefined, message: undefined });
  }

  async clearDone(): Promise<void> {
    await this.load();
    this.items = this.items.filter((x) => x.status !== 'done');
    await this.persist();
  }

  stop() {
    this.stopRequested = true;
  }

  async start(): Promise<void> {
    await this.load();
    if (this.running) return;
    this.running = true;
    this.stopRequested = false;
    void this.loop().finally(() => {
      this.running = false;
    });
  }

  private async loop() {
    while (!this.stopRequested) {
      const next = this.items.find((x) => x.status === 'waiting');
      if (!next) break;
      await this.runItem(next);
    }
  }

  private async runItem(item: BatchItem) {
    const id = item.id;
    try {
      const profile = await getChannelProfile();
      const niche = NICHE_PACKS[item.niche];
      this.patch(id, { status: 'writing', progress: 5, message: 'AI đang viết kịch bản & Đạo diễn dàn dựng...' });
      let project: MovieProject = await generateFullMovieWithAi(
        {
          topic: item.topic,
          niche: item.niche,
          aspectRatio: item.aspectRatio,
          artStyle: profile.defaultArtStyle ?? niche.recommendedArtStyle,
          language: 'vi',
          targetMinutes: item.targetMinutes,
          dialogueDensity: item.aspectRatio === '9:16' ? 'short' : 'medium',
          director: item.aspectRatio === '9:16' ? 'energetic' : 'balanced',
        },
        (step, pct) => this.patch(id, { message: step, progress: Math.round(5 + pct * 0.25) })
      );
      project = await saveProject(project);
      this.patch(id, { projectId: project.id, status: 'voicing', progress: 32, message: 'Đang tạo giọng đọc...' });

      project = await synthesizeProjectTts(project, true, (done, total) =>
        this.patch(id, { progress: 32 + Math.round((done / Math.max(1, total)) * 18), message: `Giọng đọc ${done}/${total}` })
      );
      delete (project as MovieProject & { __ttsMeta?: unknown }).__ttsMeta;
      if (profile.brandKit) project = applyBrandKit(project, profile.brandKit);
      project = await saveProject(project);

      const variants: MovieProject[] = [project];
      if (item.dualFormat) variants.push(buildAspectVariant(project, otherAspect(project.aspectRatio)));

      const outputs: NonNullable<BatchItem['outputs']> = [];
      for (let v = 0; v < variants.length; v++) {
        const variant = variants[v];
        this.patch(id, { status: 'rendering', message: `Đang xuất ${variant.aspectRatio}...` });
        const job = await exportManager.startExport(variant, { resolution: '1080p', fps: 30 });
        const unsub = exportManager.subscribe(job.id, (st) => {
          const base = 50 + (v / variants.length) * 50;
          this.patch(id, { progress: Math.round(base + (st.percent / 100) * (50 / variants.length)) });
        });
        const final = await waitForExport(job.id);
        unsub();
        if (final.status !== 'done' || !final.mp4Url) throw new Error(final.error || 'Xuất video thất bại');
        outputs.push({ aspectRatio: variant.aspectRatio, mp4Url: final.mp4Url, srtUrl: final.srtUrl });
      }

      // Đánh dấu ý tưởng tương ứng trong kế hoạch là "đang làm"
      if (profile.contentQueue?.some((q) => q.title === item.topic)) {
        await saveChannelProfile({
          contentQueue: profile.contentQueue.map((q) =>
            q.title === item.topic ? { ...q, status: 'scripting', projectId: project.id } : q
          ),
        });
      }

      this.patch(id, { status: 'done', progress: 100, outputs, message: 'Xong! Sẵn sàng đăng' });
    } catch (err: any) {
      this.patch(id, { status: 'error', error: err?.message || String(err), message: undefined });
    }
  }
}

export const batchQueue = new BatchQueue();
