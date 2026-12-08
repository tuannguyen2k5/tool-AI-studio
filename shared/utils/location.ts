import type { MovieProject, Scene } from '../types.js';

export const normalizeLocation = (s: string) =>
  s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Hai cảnh cùng địa điểm: có tên địa điểm thì so tên, không có thì so bối cảnh + giờ trong ngày. */
export function isSameLocation(a: Scene, b: Scene): boolean {
  if (a.location && b.location) return normalizeLocation(a.location) === normalizeLocation(b.location);
  return a.backgroundId === b.backgroundId && (a.timeOfDay ?? 'day') === (b.timeOfDay ?? 'day');
}

/**
 * Tỷ lệ cặp cảnh liền nhau trùng bối cảnh mà KHÔNG phải cùng địa điểm (lặp vô lý).
 * Cặp cùng địa điểm (AI ghi "location" giống nhau) là liền mạch hợp lệ, không tính.
 */
export function unjustifiedRepeatRatio(project: MovieProject): number {
  const n = project.scenes.length;
  if (n < 2) return 0;
  let dup = 0;
  for (let i = 1; i < n; i++) {
    const a = project.scenes[i];
    const b = project.scenes[i - 1];
    if (a.backgroundId !== b.backgroundId) continue;
    if (a.location && b.location && isSameLocation(a, b)) continue;
    dup++;
  }
  return dup / (n - 1);
}
