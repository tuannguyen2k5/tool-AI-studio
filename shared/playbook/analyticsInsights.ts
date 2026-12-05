/**
 * Phân tích nhật ký số liệu sau khi đăng (người dùng nhập tay từ YouTube Studio / TikTok / Meta Business Suite).
 * Thuần, không gọi mạng — trả về tổng hợp theo nền tảng và các nhận xét hành động bằng tiếng Việt.
 */
import type { AnalyticsEntry, PlatformId } from '../types.js';

export interface PlatformSummary {
  platform: PlatformId;
  videos: number;
  totalViews: number;
  avgViews: number;
  /** (thích + bình luận + chia sẻ) / lượt xem, % */
  engagementPct: number;
  /** chia sẻ / lượt xem, % */
  sharePct: number;
  avgRetentionPct?: number;
  avgCtrPct?: number;
  subscribersGained: number;
}

export interface AnalyticsInsight {
  level: 'good' | 'warn' | 'info';
  text: string;
}

export interface AnalyticsReport {
  totals: { videos: number; views: number; subscribers: number };
  platforms: PlatformSummary[];
  best?: AnalyticsEntry;
  insights: AnalyticsInsight[];
}

const SHORT_FORM: PlatformId[] = ['youtube_shorts', 'tiktok', 'facebook_reels'];

export const PLATFORM_NAMES: Record<PlatformId, string> = {
  youtube: 'YouTube',
  youtube_shorts: 'YouTube Shorts',
  tiktok: 'TikTok',
  facebook_reels: 'Facebook Reels',
};

function avg(nums: number[]): number | undefined {
  if (nums.length === 0) return undefined;
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1));
}

export function engagementOf(e: AnalyticsEntry): number {
  if (e.views <= 0) return 0;
  return ((e.likes + e.comments + e.shares) / e.views) * 100;
}

export function summarizePlatform(platform: PlatformId, entries: AnalyticsEntry[]): PlatformSummary {
  const list = entries.filter((e) => e.platform === platform);
  const totalViews = list.reduce((a, e) => a + e.views, 0);
  const inter = list.reduce((a, e) => a + e.likes + e.comments + e.shares, 0);
  const shares = list.reduce((a, e) => a + e.shares, 0);
  return {
    platform,
    videos: list.length,
    totalViews,
    avgViews: list.length ? Math.round(totalViews / list.length) : 0,
    engagementPct: totalViews ? Number(((inter / totalViews) * 100).toFixed(1)) : 0,
    sharePct: totalViews ? Number(((shares / totalViews) * 100).toFixed(2)) : 0,
    avgRetentionPct: avg(list.filter((e) => typeof e.retentionPct === 'number').map((e) => e.retentionPct!)),
    avgCtrPct: avg(list.filter((e) => typeof e.ctrPct === 'number').map((e) => e.ctrPct!)),
    subscribersGained: list.reduce((a, e) => a + (e.subscribersGained ?? 0), 0),
  };
}

export function analyzeAnalytics(entries: AnalyticsEntry[]): AnalyticsReport {
  const platforms = (Object.keys(PLATFORM_NAMES) as PlatformId[])
    .map((p) => summarizePlatform(p, entries))
    .filter((s) => s.videos > 0);
  const insights: AnalyticsInsight[] = [];
  const best = [...entries].sort((a, b) => b.views - a.views)[0];

  if (entries.length === 0) {
    insights.push({ level: 'info', text: 'Chưa có số liệu. Sau 48 giờ đăng, hãy nhập lượt xem & tỷ lệ xem hết của từng video.' });
    return { totals: { videos: 0, views: 0, subscribers: 0 }, platforms, insights };
  }

  for (const s of platforms) {
    const name = PLATFORM_NAMES[s.platform];
    const short = SHORT_FORM.includes(s.platform);
    if (s.avgRetentionPct !== undefined) {
      if (short && s.avgRetentionPct < 50) {
        insights.push({
          level: 'warn',
          text: `${name}: tỷ lệ xem hết trung bình ${s.avgRetentionPct}% (< 50%). Rút video còn 30–45 giây, mở bằng câu hỏi/con số trong 2 giây đầu, chọn nhịp Đạo diễn "Sôi động".`,
        });
      } else if (!short && s.avgRetentionPct < 35) {
        insights.push({
          level: 'warn',
          text: `${name}: thời gian xem trung bình ${s.avgRetentionPct}% (< 35%). Cắt phần mở đầu dài dòng, hứa hẹn rõ “cuối video bạn sẽ biết…”, đổi góc máy mỗi 4–5 giây.`,
        });
      } else {
        insights.push({ level: 'good', text: `${name}: giữ chân tốt (${s.avgRetentionPct}%). Giữ công thức Hook hiện tại.` });
      }
    }
    if (s.platform === 'youtube' && s.avgCtrPct !== undefined) {
      insights.push(
        s.avgCtrPct < 4
          ? {
              level: 'warn',
              text: `YouTube: CTR ảnh bìa ${s.avgCtrPct}% (< 4%). Thử ảnh bìa mặt nhân vật cảm xúc mạnh + tối đa 4 chữ, tiêu đề có con số.`,
            }
          : { level: 'good', text: `YouTube: CTR ảnh bìa ${s.avgCtrPct}% — tốt, nhân bản phong cách ảnh bìa này.` }
      );
    }
    if (s.platform === 'facebook_reels' && s.videos >= 2 && s.sharePct < 0.3) {
      insights.push({
        level: 'warn',
        text: `Facebook Reels: tỷ lệ chia sẻ ${s.sharePct}% thấp — Reels được đẩy nhờ chia sẻ. Thêm câu “gửi cho người bạn cần biết điều này” ở cuối.`,
      });
    }
    if (s.videos >= 2 && s.engagementPct < 2) {
      insights.push({
        level: 'info',
        text: `${name}: tương tác ${s.engagementPct}% còn thấp. Kết video bằng một câu hỏi để khán giả bình luận.`,
      });
    }
  }

  if (platforms.length >= 2) {
    const top = [...platforms].sort((a, b) => b.avgViews - a.avgViews)[0];
    insights.push({
      level: 'info',
      text: `${PLATFORM_NAMES[top.platform]} đang cho lượt xem trung bình cao nhất (${top.avgViews.toLocaleString('vi-VN')}/video) — ưu tiên đăng ở đó trước, rồi xuất khổ còn lại cho nền tảng khác.`,
    });
  }

  if (best && entries.length >= 3) {
    const median = [...entries].map((e) => e.views).sort((a, b) => a - b)[Math.floor(entries.length / 2)];
    if (median > 0 && best.views >= median * 3) {
      insights.push({
        level: 'good',
        text: `“${best.title}” vượt ${Math.round(best.views / median)}× mức trung vị — làm phần 2 hoặc 3 biến thể cùng góc nhìn ngay tuần này.`,
      });
    }
  }

  return {
    totals: {
      videos: entries.length,
      views: entries.reduce((a, e) => a + e.views, 0),
      subscribers: entries.reduce((a, e) => a + (e.subscribersGained ?? 0), 0),
    },
    platforms,
    best,
    insights,
  };
}
