import { useEffect, useRef, useState } from 'react';
import type { MovieProject } from '@shared/types';

/**
 * Nạp trước logo kênh và các ảnh tư liệu (data URL) trong dự án thành HTMLImageElement
 * để StageCanvas và ThumbnailModal vẽ đồng nhất với server.
 */
export function useProjectImages(project: MovieProject): Map<string, HTMLImageElement> {
  const cacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [, setVersion] = useState(0);

  const urls: string[] = [];
  if (project.brand?.logoImageDataUrl) urls.push(project.brand.logoImageDataUrl);
  for (const sc of project.scenes) {
    for (const p of sc.props) {
      if (p.imageDataUrl) urls.push(p.imageDataUrl);
    }
  }
  const key = urls.join('|');

  useEffect(() => {
    let active = true;
    for (const u of urls) {
      if (cacheRef.current.has(u)) continue;
      const img = new Image();
      img.onload = () => {
        cacheRef.current.set(u, img);
        if (active) setVersion((v) => v + 1);
      };
      img.src = u;
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return cacheRef.current;
}

/** Thu nhỏ ảnh tải lên về tối đa maxSize px để giữ file JSON dự án gọn nhẹ. */
export async function resizeImageFileToDataUrl(
  file: File,
  maxSize = 512,
  preferPng = false
): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được file ảnh.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File ảnh không hợp lệ.'));
    el.src = rawUrl;
  });

  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const cvs = document.createElement('canvas');
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, w, h);
  if (preferPng || file.type === 'image/png') {
    return cvs.toDataURL('image/png');
  }
  return cvs.toDataURL('image/webp', 0.86);
}
