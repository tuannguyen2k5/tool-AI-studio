/** Tiện ích lịch nội dung theo tháng (thuần, dùng ngày dạng YYYY-MM-DD theo giờ địa phương). */
import type { ContentPlanItem } from '../types.js';

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** 6 tuần × 7 ngày, bắt đầu từ Thứ Hai, phủ trọn tháng (year, month0). */
export function buildMonthGrid(year: number, month0: number): { date: string; inMonth: boolean }[] {
  const first = new Date(year, month0, 1);
  const offset = (first.getDay() + 6) % 7; // Thứ Hai = 0
  const start = new Date(year, month0, 1 - offset);
  const cells: { date: string; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push({ date: toIsoDate(d), inMonth: d.getMonth() === month0 });
  }
  return cells;
}

/**
 * Tự xếp các ý tưởng chưa có ngày vào những ngày trống sắp tới, rải đều theo mục tiêu video/tuần.
 * Không đụng tới ý tưởng đã có ngày hoặc đã đăng.
 */
export function autoSchedule(queue: ContentPlanItem[], fromDate: string, perWeek: number): ContentPlanItem[] {
  const per = Math.max(1, Math.min(14, Math.round(perWeek)));
  const gap = 7 / per;
  const taken = new Set(queue.filter((q) => q.scheduledDate).map((q) => q.scheduledDate));
  const start = parseIsoDate(fromDate);
  let cursor = 0;
  return queue.map((q) => {
    if (q.scheduledDate || q.status === 'published') return q;
    let date: string;
    let guard = 0;
    do {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + Math.round(cursor));
      date = toIsoDate(d);
      cursor += taken.has(date) ? 1 : gap;
      guard++;
    } while (taken.has(date) && guard < 400);
    taken.add(date);
    return { ...q, scheduledDate: date };
  });
}
