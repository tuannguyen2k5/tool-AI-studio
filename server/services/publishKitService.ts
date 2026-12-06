/**
 * Đóng gói 1 chạm bộ tài liệu xuất bản (Publish Kit .zip):
 * metadata.txt + subtitles.srt + thumbnail.png + các file MP4 đã xuất.
 * Được dùng chung cho route `/api/export/publish-kit` và Autopilot Service.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import type { MovieProject } from '../../shared/types.js';
import { evaluateProjectForChannels } from '../../shared/utils/channelEvaluator.js';
import { generateSrt } from '../../shared/utils/srt.js';
import { EXPORTS_DIR } from '../utils/storage.js';
import { buildZipBuffer, type ZipEntryInput } from '../utils/zipBuilder.js';
import { exportManager, renderPublishThumbnailPng } from './exportService.js';

export interface PublishKitResult {
  zipUrl: string;
  filename: string;
  zipPath: string;
  includedFiles: string[];
  sizeBytes: number;
}

export async function createPublishKitZip(
  project: MovieProject,
  jobIds?: string[],
  extraMp4Paths?: string[]
): Promise<PublishKitResult> {
  await fs.mkdir(EXPORTS_DIR, { recursive: true });
  const evalRes = evaluateProjectForChannels(project);
  const pkg = evalRes.packaging;
  const cap = project.platformCaptions;

  const metadataLines = [
    `TIÊU ĐỀ PHIM: ${project.title}`,
    `KHỔ HÌNH: ${project.aspectRatio} | SỐ CẢNH: ${project.scenes.length} | THỜI LƯỢNG: ${evalRes.stats.totalDurationSec.toFixed(1)}s`,
    '',
    '=== 5 GỢI Ý TIÊU ĐỀ CTR CAO ===',
    ...pkg.titleIdeas.map((t, i) => `${i + 1}. ${t}`),
    '',
    '=== Ý TƯỞNG THUMBNAIL ===',
    pkg.thumbnailConcept,
    '',
    '=== MÔ TẢ YOUTUBE ===',
    cap?.youtube?.description || pkg.descriptionTemplate,
    '',
    '=== TIMESTAMPS / CHƯƠNG YOUTUBE ===',
    pkg.chaptersText || '(Chưa có)',
    '',
    '=== HASHTAGS ===',
    pkg.hashtags.join(' '),
    '',
    '=== CAPTION SHORTS ===',
    cap?.youtube_shorts?.title
      ? `${cap.youtube_shorts.title}\n${cap.youtube_shorts.hashtags.join(' ')}`
      : `${pkg.shortsPackaging.title}\n${pkg.shortsPackaging.hashtags.join(' ')}`,
    '',
    '=== CAPTION TIKTOK ===',
    cap?.tiktok
      ? `${cap.tiktok.caption}\n${cap.tiktok.hashtags.join(' ')}`
      : `${pkg.shortsPackaging.title}\n${pkg.shortsPackaging.hashtags.join(' ')}`,
    '',
    '=== CAPTION FACEBOOK REELS ===',
    cap?.facebook_reels
      ? `${cap.facebook_reels.caption}\n${cap.facebook_reels.hashtags.join(' ')}`
      : `${pkg.facebookPackaging.caption}\n${pkg.facebookPackaging.hashtags.join(' ')}`,
  ];

  const entries: ZipEntryInput[] = [
    { name: 'metadata.txt', data: metadataLines.join('\n') },
    { name: 'subtitles.srt', data: generateSrt(project) },
    { name: 'thumbnail.png', data: await renderPublishThumbnailPng(project), compress: false },
  ];

  const addedNames = new Set<string>(entries.map((e) => e.name));
  const appendMp4 = async (mp4Path: string) => {
    const base = path.basename(mp4Path);
    if (addedNames.has(base)) return;
    try {
      const mp4Buf = await fs.readFile(mp4Path);
      addedNames.add(base);
      entries.push({
        name: base,
        data: mp4Buf,
        compress: false,
      });
    } catch {
      // bỏ qua file MP4 bị thiếu
    }
  };

  if (Array.isArray(jobIds)) {
    for (const id of jobIds) {
      const job = exportManager.getJob(String(id));
      if (job?.status === 'done' && job.mp4Path) {
        await appendMp4(job.mp4Path);
      }
    }
  }

  if (Array.isArray(extraMp4Paths)) {
    for (const p of extraMp4Paths) {
      if (p) await appendMp4(p);
    }
  }

  const zipBuf = buildZipBuffer(entries);
  const safeSlug = project.id.replace(/[^a-zA-Z0-9_-]/g, '') || 'video';
  const filename = `${safeSlug}_publish_kit_${Date.now().toString(36)}.zip`;
  const zipPath = path.join(EXPORTS_DIR, filename);
  await fs.writeFile(zipPath, zipBuf);

  return {
    zipUrl: `/media/exports/${filename}`,
    filename,
    zipPath,
    includedFiles: entries.map((e) => e.name),
    sizeBytes: zipBuf.length,
  };
}
