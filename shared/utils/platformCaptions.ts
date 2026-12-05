/**
 * AI viết caption riêng cho từng nền tảng (mỗi nơi một "văn hóa" khác nhau):
 * YouTube cần tiêu đề + mô tả có từ khóa & chương; Shorts cần tiêu đề ngắn; TikTok cần caption bắt trend ngắn;
 * Facebook Reels cần caption kể chuyện + lời mời chia sẻ.
 */
import type { MovieProject } from '../types.js';
import { extractJsonBlock } from './promptBuilder.js';
import { getSceneBounds } from '../engine/renderFrame.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';

export interface PlatformCaptions {
  youtube: { title: string; description: string; tags: string[] };
  youtube_shorts: { title: string; description: string; hashtags: string[] };
  tiktok: { caption: string; hashtags: string[] };
  facebook_reels: { caption: string; hashtags: string[]; shareHook: string };
  generatedAt?: string;
}

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function buildPlatformCaptionsPrompt(project: MovieProject): string {
  const niche = NICHE_PACKS[project.niche]?.name ?? project.niche;
  const bounds = getSceneBounds(project);
  const script = project.scenes
    .map((s, i) => `[${fmt(bounds[i]?.startSec ?? 0)}] ${s.title}: ${s.dialogues.map((d) => d.text).join(' ')}`)
    .join('\n');
  const vi = project.language !== 'en';
  return `Bạn là chuyên gia tăng trưởng mạng xã hội. Viết bộ caption RIÊNG cho từng nền tảng cho video hoạt hình sau (kênh chủ đề "${niche}", khổ ${project.aspectRatio}).
Ngôn ngữ: ${vi ? 'Tiếng Việt tự nhiên, có dấu' : 'English'}. Không bịa thông tin ngoài kịch bản.

Tiêu đề hiện tại: ${project.title}
Kịch bản (có mốc thời gian):
${script}

YÊU CẦU TỪNG NỀN TẢNG:
- youtube: title ≤ 70 ký tự có từ khóa chính + yếu tố tò mò/con số; description 3 đoạn (tóm tắt hấp dẫn 2 câu đầu, nội dung chính, lời kêu gọi đăng ký) + danh sách mốc thời gian dạng "0:00 Tên chương" lấy từ kịch bản; tags 10–15 từ khóa.
- youtube_shorts: title ≤ 50 ký tự kết thúc bằng #shorts; description 1–2 câu; hashtags 3–5.
- tiktok: caption ≤ 150 ký tự, giọng trò chuyện, mở bằng câu gây tò mò, kết bằng câu hỏi để bình luận; hashtags 4–6 (trộn tag rộng + tag ngách).
- facebook_reels: caption 2–4 câu kể chuyện + 1 câu mời chia sẻ cho bạn bè/gia đình; hashtags 3–5; shareHook là 1 câu ngắn in lên cuối video để kêu gọi chia sẻ.

Chỉ trả về JSON thuần:
{
  "youtube": {"title": "", "description": "", "tags": [""]},
  "youtube_shorts": {"title": "", "description": "", "hashtags": ["#"]},
  "tiktok": {"caption": "", "hashtags": ["#"]},
  "facebook_reels": {"caption": "", "hashtags": ["#"], "shareHook": ""}
}`;
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v.trim() : fallback);
const tags = (v: unknown, hash: boolean): string[] => {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[\s,]+/) : [];
  return arr
    .map((t) => String(t).trim())
    .filter(Boolean)
    .map((t) => (hash ? (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`) : t.replace(/^#/, '')))
    .slice(0, 20);
};

export function parsePlatformCaptions(raw: string): PlatformCaptions {
  const json = JSON.parse(extractJsonBlock(raw).replace(/,\s*([}\]])/g, '$1'));
  const yt = json.youtube ?? {};
  const ys = json.youtube_shorts ?? json.shorts ?? {};
  const tt = json.tiktok ?? {};
  const fb = json.facebook_reels ?? json.facebook ?? {};
  const out: PlatformCaptions = {
    youtube: { title: str(yt.title), description: str(yt.description), tags: tags(yt.tags, false) },
    youtube_shorts: { title: str(ys.title), description: str(ys.description), hashtags: tags(ys.hashtags, true) },
    tiktok: { caption: str(tt.caption), hashtags: tags(tt.hashtags, true) },
    facebook_reels: { caption: str(fb.caption), hashtags: tags(fb.hashtags, true), shareHook: str(fb.shareHook) },
    generatedAt: new Date().toISOString(),
  };
  if (!out.youtube.title && !out.tiktok.caption && !out.facebook_reels.caption) {
    throw new Error('Kết quả AI không có caption nào — hãy thử lại.');
  }
  return out;
}

/** Văn bản sẵn để dán lên từng nền tảng */
export function captionToClipboard(c: PlatformCaptions, platform: keyof Omit<PlatformCaptions, 'generatedAt'>): string {
  switch (platform) {
    case 'youtube':
      return `${c.youtube.title}\n\n${c.youtube.description}\n\nTags: ${c.youtube.tags.join(', ')}`;
    case 'youtube_shorts':
      return `${c.youtube_shorts.title}\n\n${c.youtube_shorts.description}\n${c.youtube_shorts.hashtags.join(' ')}`;
    case 'tiktok':
      return `${c.tiktok.caption}\n${c.tiktok.hashtags.join(' ')}`;
    case 'facebook_reels':
      return `${c.facebook_reels.caption}\n\n${c.facebook_reels.hashtags.join(' ')}`;
  }
}
