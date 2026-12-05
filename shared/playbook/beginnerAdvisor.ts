/**
 * Hệ thống đề xuất xây kênh cho người mới bắt đầu.
 *
 * Nhận câu trả lời bảng hỏi (sở thích, mục tiêu, thời gian rảnh, khán giả, nền tảng…)
 * và trả về một kế hoạch cụ thể: ngách nên chọn, nền tảng & tần suất đăng, lịch tuần,
 * 10 video đầu tiên, phong cách/giọng đọc, mốc cần đạt và cảnh báo.
 * Toàn bộ là logic thuần (không gọi AI) nên dùng được cả ở client lẫn server.
 */
import type {
  ArtStyle,
  BeginnerAnswers,
  BeginnerAudience,
  BeginnerPlatform,
  BgmPreset,
  ChannelProfile,
  ContentFormat,
  ContentPlanItem,
  NicheId,
} from '../types.js';
import { NICHE_LIST, NICHE_PACKS } from '../niches/nichePacks.js';
import type { PlaybookTargetTab } from './channelPlaybook.js';

export type PlanPlatformId = 'youtube_long' | 'youtube_shorts' | 'tiktok' | 'facebook_reels';

export interface NicheRecommendation {
  niche: NicheId;
  name: string;
  icon: string;
  score: number; // 0..100
  reasons: string[];
}

export interface PlatformPlanItem {
  platform: PlanPlatformId;
  label: string;
  role: 'Kênh chính' | 'Kênh phụ' | 'Đăng lại cùng file';
  /** Số video mới mỗi tuần (0.5 = 2 tuần 1 video) */
  perWeek: number;
  bestTimes: string;
  reason: string;
}

export interface ScheduleDay {
  day: string;
  tasks: string[];
}

export interface FirstVideoIdea {
  title: string;
  hook: string;
  niche: NicheId;
  format: ContentFormat;
  aspectRatio: '16:9' | '9:16';
}

export interface Milestone {
  when: string;
  goal: string;
}

export interface NextStep {
  title: string;
  detail: string;
  targetTab?: PlaybookTargetTab;
}

export interface ChannelRecommendation {
  niches: NicheRecommendation[];
  primaryNiche: NicheId;
  secondaryNiche?: NicheId;
  platforms: PlatformPlanItem[];
  shortsPerWeek: number;
  longPerWeek: number;
  weeklyGoalVideos: number;
  estimatedHoursPerWeek: number;
  schedule: ScheduleDay[];
  artStyle: ArtStyle;
  bgm: BgmPreset;
  voiceId: string;
  mascotCandidates: string[];
  channelNameIdeas: string[];
  firstVideos: FirstVideoIdea[];
  milestones: Milestone[];
  warnings: string[];
  nextSteps: NextStep[];
  summary: string;
}

export const DEFAULT_BEGINNER_ANSWERS: BeginnerAnswers = {
  interests: [],
  goal: 'fast_growth',
  hoursPerWeek: 6,
  audience: 'young_adult',
  formatPref: 'unsure',
  platforms: [],
  language: 'vi',
  hasExperience: false,
};

interface NicheTraits {
  rpm: number; // 1..5 doanh thu quảng cáo YouTube
  shortViral: number; // 1..5 khả năng lan truyền video ngắn
  facebookFit: number; // 1..5 hợp tệp người xem Facebook
  researchLoad: number; // 1..5 công tra cứu mỗi video
  audiences: BeginnerAudience[];
}

const NICHE_TRAITS: Record<NicheId, NicheTraits> = {
  history: { rpm: 3, shortViral: 4, facebookFit: 5, researchLoad: 4, audiences: ['adult', 'senior', 'teen'] },
  science: { rpm: 4, shortViral: 4, facebookFit: 3, researchLoad: 4, audiences: ['teen', 'young_adult'] },
  finance: { rpm: 5, shortViral: 4, facebookFit: 4, researchLoad: 3, audiences: ['young_adult', 'adult'] },
  psychology: { rpm: 4, shortViral: 5, facebookFit: 4, researchLoad: 2, audiences: ['young_adult', 'adult'] },
  story: { rpm: 2, shortViral: 5, facebookFit: 5, researchLoad: 1, audiences: ['teen', 'young_adult', 'adult', 'senior'] },
  tech: { rpm: 5, shortViral: 3, facebookFit: 2, researchLoad: 3, audiences: ['teen', 'young_adult'] },
};

const AUDIENCE_LABELS: Record<BeginnerAudience, string> = {
  teen: 'học sinh, sinh viên',
  young_adult: 'người trẻ đi làm',
  adult: 'người trưởng thành',
  senior: 'người lớn tuổi',
};

const NAME_IDEAS: Record<NicheId, string[]> = {
  history: ['Sử Việt Hoạt Hình', 'Chuyện Xưa Kể Lại', 'Góc Sử 1 Phút'],
  science: ['Khoa Học Bỏ Túi', 'Hỏi Vì Sao', 'Phòng Thí Nghiệm Vui'],
  finance: ['Tiền Nói Gì', 'Ví Tiền Thông Minh', 'Kinh Tế Dễ Hiểu'],
  psychology: ['Hiểu Mình Hơn', 'Tâm Lý Mỗi Ngày', 'Góc Não Bộ'],
  story: ['Chuyện Lạ Kể Đêm', 'Hộp Bí Ẩn', 'Ngụ Ngôn Hoạt Hình'],
  tech: ['Công Nghệ Dễ Hiểu', 'AI Bỏ Túi', 'Máy Móc Kể Chuyện'],
};

const NAME_IDEAS_EN: Record<NicheId, string[]> = {
  history: ['History in Motion', 'Tiny Tales of Time'],
  science: ['Why It Works', 'Pocket Science'],
  finance: ['Money Made Simple', 'The Wallet Lab'],
  psychology: ['Mind Explained', 'Brain Bites'],
  story: ['Midnight Mysteries', 'Fable Factory'],
  tech: ['Tech Unboxed Simply', 'AI in a Minute'],
};

/** Ý tưởng bổ sung ngoài starterIdeas của từng lĩnh vực (hook kiểu 9:16). */
const EXTRA_IDEAS: Record<NicheId, { title: string; hook: string }[]> = {
  history: [
    { title: 'Vì sao người xưa ăn trầu và nhuộm răng đen?', hook: 'Răng đen từng là chuẩn đẹp — và còn là một bí quyết bảo vệ răng!' },
    { title: 'Một ngày làm lính thời Lý trông như thế nào?', hook: 'Không lương, tự mang gạo — vậy mà quân Lý vẫn đánh bại nhà Tống.' },
    { title: 'Chợ phiên thời xưa mua bán bằng gì khi chưa có tiền?', hook: 'Một con gà đổi được bao nhiêu thúng gạo? Câu trả lời sẽ khiến bạn bất ngờ.' },
  ],
  science: [
    { title: 'Vì sao bạn hay giật mình khi sắp ngủ?', hook: 'Cú giật mình trước khi ngủ là não bạn tưởng bạn đang… rơi xuống!' },
    { title: 'Nếu Trái Đất ngừng quay 1 giây thì sao?', hook: 'Chỉ 1 giây dừng quay, mọi thứ trên mặt đất sẽ bay đi với tốc độ hơn 1.600 km/h.' },
    { title: 'Tại sao muỗi thích đốt người này hơn người khác?', hook: 'Muỗi chọn bạn không phải do xui — mà do mùi cơ thể của bạn.' },
  ],
  finance: [
    { title: 'Vì sao siêu thị luôn để sữa ở cuối cửa hàng?', hook: 'Đi mua mỗi hộp sữa mà về với cả túi đồ? Đó là thiết kế có chủ đích.' },
    { title: 'Lãi kép: 100 nghìn mỗi ngày sau 10 năm thành bao nhiêu?', hook: 'Một ly trà sữa mỗi ngày có thể là cả một khoản tiết kiệm lớn sau 10 năm.' },
    { title: 'Giá "99.000đ" đánh lừa não bạn thế nào?', hook: 'Chỉ thiếu 1.000 đồng, nhưng não bạn thấy rẻ hơn hẳn — vì sao?' },
  ],
  psychology: [
    { title: 'Vì sao bạn nhớ lời chê lâu hơn lời khen?', hook: 'Một lời chê có sức nặng bằng năm lời khen — não bạn được thiết kế như vậy.' },
    { title: 'Hiệu ứng Zeigarnik: vì sao việc dang dở cứ ám ảnh bạn?', hook: 'Phim bỏ lửng làm bạn mất ngủ? Đó là một hiệu ứng tâm lý có tên hẳn hoi.' },
    { title: '3 câu nói khiến người khác tin bạn ngay lần đầu gặp', hook: 'Người ta quyết định có tin bạn hay không chỉ trong vài giây đầu.' },
  ],
  story: [
    { title: 'Ngụ ngôn: Người thợ xây và ngôi nhà cuối cùng', hook: 'Ông thợ xây cẩu thả ngôi nhà cuối cùng — để rồi nhận ra nó là của chính mình.' },
    { title: 'Bí ẩn con tàu ma Mary Celeste', hook: 'Bữa ăn còn ấm, hàng hóa còn nguyên — nhưng cả thủy thủ đoàn đã biến mất.' },
    { title: 'Chuyện người bán dù trong ngày nắng', hook: 'Ai cũng cười anh bán dù giữa trời nắng — cho đến khi cơn mưa ập tới.' },
  ],
  tech: [
    { title: 'AI "nhìn" một bức ảnh như thế nào?', hook: 'Với AI, con mèo của bạn chỉ là hàng triệu con số.' },
    { title: 'Vì sao điện thoại chậm dần sau 2 năm?', hook: 'Điện thoại của bạn không già đi — nhưng có thứ khác đang làm nó chậm lại.' },
    { title: 'Mật khẩu 8 ký tự bị bẻ trong bao lâu?', hook: 'Mật khẩu bạn nghĩ là an toàn có thể bị đoán ra nhanh hơn bạn tưởng.' },
  ],
};

const PLATFORM_LABELS: Record<PlanPlatformId, string> = {
  youtube_long: 'YouTube (video dài 16:9)',
  youtube_shorts: 'YouTube Shorts (9:16)',
  tiktok: 'TikTok (9:16)',
  facebook_reels: 'Facebook Reels (9:16)',
};

/** Khung giờ đăng gợi ý ban đầu (cần kiểm chứng lại bằng số liệu kênh). */
const BEST_TIMES: Record<PlanPlatformId, string> = {
  youtube_long: '17:00 – 20:00',
  youtube_shorts: '11:00 – 13:00 hoặc 18:00 – 21:00',
  tiktok: '11:00 – 13:00 hoặc 19:00 – 22:00',
  facebook_reels: '12:00 – 13:00 hoặc 20:00 – 22:00',
};

/** Giờ làm 1 video với tool (kịch bản AI + giọng đọc + soát + xuất + đăng). */
const HOURS_PER_SHORT = 1;
const HOURS_PER_LONG = 4;

const WEEK_DAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
/** Thứ tự ưu tiên ngày đăng video ngắn (chỉ số trong WEEK_DAYS) để rải đều trong tuần. */
const SHORT_DAY_ORDER = [0, 2, 4, 1, 3, 5, 6];

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function scoreNiches(a: BeginnerAnswers): NicheRecommendation[] {
  const hours = clamp(a.hoursPerWeek, 1, 40);
  return NICHE_LIST.map((pack) => {
    const t = NICHE_TRAITS[pack.id];
    const reasons: string[] = [];
    let score = 30;

    if (a.interests.includes(pack.id)) {
      score += 30;
      reasons.push('Bạn thích chủ đề này — dễ duy trì lâu dài.');
    }

    if (a.goal === 'income') {
      score += (t.rpm - 3) * 7;
      if (t.rpm >= 4) reasons.push('Doanh thu quảng cáo YouTube (RPM) thuộc nhóm cao.');
    } else if (a.goal === 'fast_growth') {
      score += (t.shortViral - 3) * 7;
      if (t.shortViral >= 5) reasons.push('Rất dễ lan truyền trên video ngắn.');
    } else if (a.goal === 'brand') {
      score += (t.rpm + t.shortViral - 6) * 4;
      reasons.push('Cân bằng giữa lan truyền và giá trị chuyên môn.');
    } else {
      score += (3 - t.researchLoad) * 5;
      if (t.researchLoad <= 2) reasons.push('Ít phải tra cứu, làm cho vui vẫn nhẹ nhàng.');
    }

    if (t.audiences.includes(a.audience)) {
      score += 10;
      reasons.push(`Hợp với khán giả ${AUDIENCE_LABELS[a.audience]}.`);
    }

    if (a.platforms.includes('facebook') && t.facebookFit >= 4) {
      score += 6;
      reasons.push('Hay được chia sẻ trên Facebook.');
    }

    if (hours < 5 && t.researchLoad >= 4) {
      score -= 8;
      reasons.push('Cần tra cứu nhiều — hơi nặng với quỹ thời gian ít.');
    }
    if (!a.hasExperience && t.researchLoad <= 2) score += 4;

    return {
      niche: pack.id,
      name: pack.name,
      icon: pack.icon,
      score: Math.round(clamp(score, 5, 99)),
      reasons: reasons.length > 0 ? reasons : [pack.tagline],
    };
  }).sort((x, y) => y.score - x.score);
}

function scorePlatforms(a: BeginnerAnswers, primary: NicheId): Record<PlanPlatformId, number> {
  const t = NICHE_TRAITS[primary];
  const young = a.audience === 'teen' || a.audience === 'young_adult';
  const older = a.audience === 'adult' || a.audience === 'senior';
  const s: Record<PlanPlatformId, number> = {
    youtube_long: 0,
    youtube_shorts: 2,
    tiktok: 0,
    facebook_reels: 0,
  };

  if (a.goal === 'income') s.youtube_long += 3;
  if (a.goal === 'brand') s.youtube_long += 2;
  if (a.goal === 'fast_growth') {
    s.tiktok += 3;
    s.youtube_shorts += 2;
    s.facebook_reels += 2;
  }
  if (t.rpm >= 4) s.youtube_long += 1;
  if (a.formatPref === 'long') s.youtube_long += 4;
  if (a.formatPref === 'both') s.youtube_long += 2;
  if (a.formatPref === 'short') {
    s.youtube_long -= 4;
    s.tiktok += 2;
    s.facebook_reels += 1;
  }
  if (young) s.tiktok += 3;
  if (a.audience === 'senior') s.tiktok -= 3;
  if (older) {
    s.facebook_reels += 3;
    s.youtube_long += 1;
  }
  if (t.facebookFit >= 4) s.facebook_reels += 2;
  if (a.language === 'vi') s.facebook_reels += 1;
  if (a.hoursPerWeek < 4) s.youtube_long -= 5;

  if (a.platforms.length > 0) {
    const wants = new Set(a.platforms);
    if (wants.has('youtube')) {
      s.youtube_long += 3;
      s.youtube_shorts += 3;
    } else {
      s.youtube_long -= 20;
      s.youtube_shorts -= 20;
    }
    if (wants.has('tiktok')) s.tiktok += 5;
    else s.tiktok -= 20;
    if (wants.has('facebook')) s.facebook_reels += 5;
    else s.facebook_reels -= 20;
  }
  return s;
}

function buildPlatformPlan(a: BeginnerAnswers, primary: NicheId) {
  const scores = scorePlatforms(a, primary);
  const hours = clamp(a.hoursPerWeek, 1, 40);

  const shortPlatforms = (['tiktok', 'youtube_shorts', 'facebook_reels'] as PlanPlatformId[])
    .filter((p) => scores[p] > -10)
    .sort((x, y) => scores[y] - scores[x]);
  // Người rất ít thời gian: tối đa 2 nơi đăng video ngắn để còn sức trả lời bình luận.
  const maxShortPlatforms = hours < 3 ? 2 : 3;
  const chosenShort = shortPlatforms.slice(0, maxShortPlatforms);

  const wantsLong = scores.youtube_long >= 2 && hours >= 4;
  let longPerWeek = 0;
  if (wantsLong) longPerWeek = hours >= 14 ? 2 : hours >= 6 ? 1 : 0.5;

  const hoursForShorts = Math.max(0, hours - longPerWeek * HOURS_PER_LONG);
  let shortsPerWeek = chosenShort.length > 0 ? clamp(Math.floor(hoursForShorts / HOURS_PER_SHORT), 2, 7) : 0;
  if (hoursForShorts < 2 && chosenShort.length > 0) shortsPerWeek = Math.max(1, Math.floor(hoursForShorts) || 1);

  const all: { id: PlanPlatformId; score: number }[] = [
    ...(wantsLong ? [{ id: 'youtube_long' as PlanPlatformId, score: scores.youtube_long }] : []),
    ...chosenShort.map((id) => ({ id, score: scores[id] })),
  ].sort((x, y) => y.score - x.score);

  const items: PlatformPlanItem[] = all.map((p, idx) => {
    const isLong = p.id === 'youtube_long';
    const role: PlatformPlanItem['role'] =
      idx === 0 ? 'Kênh chính' : isLong ? 'Kênh phụ' : 'Đăng lại cùng file';
    let reason = '';
    if (p.id === 'youtube_long')
      reason = 'Video dài 8+ phút giúp tích lũy giờ xem và có doanh thu quảng cáo bền nhất.';
    if (p.id === 'youtube_shorts')
      reason = 'Kéo người đăng ký nhanh và dẫn người xem sang video dài cùng kênh.';
    if (p.id === 'tiktok') reason = 'Phân phối mạnh cho kênh mới, hợp để thử Hook và chủ đề nhanh.';
    if (p.id === 'facebook_reels')
      reason = 'Tệp người xem lớn tuổi hơn, nội dung dễ được chia sẻ cho người thân và vào các Nhóm.';
    return {
      platform: p.id,
      label: PLATFORM_LABELS[p.id],
      role,
      perWeek: isLong ? longPerWeek : shortsPerWeek,
      bestTimes: BEST_TIMES[p.id],
      reason,
    };
  });

  return { items, shortsPerWeek, longPerWeek };
}

function buildSchedule(shortsPerWeek: number, longPerWeek: number, shortPlatformCount: number): ScheduleDay[] {
  const days: ScheduleDay[] = WEEK_DAYS.map((day) => ({ day, tasks: [] }));
  const shortDays = SHORT_DAY_ORDER.slice(0, clamp(shortsPerWeek, 0, 7)).sort((x, y) => x - y);
  const crossPost = shortPlatformCount > 1 ? ` → đăng ${shortPlatformCount} nền tảng` : '';
  for (const d of shortDays) days[d].tasks.push(`Đăng 1 video ngắn 9:16${crossPost}`);

  if (longPerWeek >= 1) {
    days[5].tasks.push('Đăng video YouTube dài 16:9');
    if (longPerWeek >= 2) days[2].tasks.push('Đăng video YouTube dài 16:9 (tập 2)');
  } else if (longPerWeek > 0) {
    days[5].tasks.push('Tuần chẵn: đăng video YouTube dài 16:9');
  }

  days[6].tasks.unshift('Lên ý tưởng & viết kịch bản AI cho cả tuần (làm hàng loạt)');
  if (shortsPerWeek + longPerWeek >= 3) days[3].tasks.push('Xem số liệu 3 video gần nhất, ghi lại Hook nào giữ chân tốt');
  days[0].tasks.push('Trả lời bình luận trong 1 giờ đầu sau khi đăng');
  return days;
}

function pickVoice(a: BeginnerAnswers, niche: NicheId): string {
  if (a.language === 'en') return niche === 'story' || niche === 'history' ? 'en-US-AndrewNeural' : 'en-US-AriaNeural';
  if (niche === 'psychology' || niche === 'finance') return 'vi-VN-HoaiMyNeural';
  return 'vi-VN-NamMinhNeural';
}

function buildFirstVideos(
  primary: NicheId,
  secondary: NicheId | undefined,
  platforms: PlatformPlanItem[],
  shortsPerWeek: number,
  longPerWeek: number,
  fillerNiches: NicheId[] = []
): FirstVideoIdea[] {
  const firstShort = platforms.find((p) => p.platform !== 'youtube_long');
  const shortFormat: ContentFormat =
    firstShort?.platform === 'tiktok'
      ? 'tiktok'
      : firstShort?.platform === 'facebook_reels'
        ? 'fb_reel'
        : 'yt_short';
  const hasLong = longPerWeek > 0;
  const longShare = hasLong ? longPerWeek / (longPerWeek + Math.max(1, shortsPerWeek)) : 0;
  const longSlots = hasLong ? clamp(Math.round(10 * longShare), 1, 4) : 0;

  const pool: { title: string; hook: string; niche: NicheId; prefers?: '16:9' | '9:16' }[] = [];
  for (const idea of NICHE_PACKS[primary].starterIdeas)
    pool.push({ title: idea.title, hook: idea.hook, niche: primary, prefers: idea.aspectRatio });
  for (const idea of EXTRA_IDEAS[primary]) pool.push({ ...idea, niche: primary, prefers: '9:16' });
  if (secondary) {
    for (const idea of NICHE_PACKS[secondary].starterIdeas.slice(0, 2))
      pool.push({ title: idea.title, hook: idea.hook, niche: secondary, prefers: idea.aspectRatio });
    for (const idea of EXTRA_IDEAS[secondary].slice(0, 2)) pool.push({ ...idea, niche: secondary, prefers: '9:16' });
  }
  // Chỉ có 1 ngách thì mượn thêm ý tưởng của ngách xếp hạng kế tiếp cho đủ 10 video.
  for (const n of fillerNiches) {
    if (pool.length >= 10) break;
    if (n === primary || n === secondary) continue;
    for (const idea of [...EXTRA_IDEAS[n], ...NICHE_PACKS[n].starterIdeas.map((x) => ({ title: x.title, hook: x.hook }))]) {
      if (pool.length >= 10) break;
      pool.push({ ...idea, niche: n, prefers: '9:16' });
    }
  }

  // Ưu tiên ý tưởng 16:9 cho suất video dài, phần còn lại làm video ngắn.
  const longIdeas = pool.filter((p) => p.prefers === '16:9').slice(0, longSlots);
  const rest = pool.filter((p) => !longIdeas.includes(p));
  const out: FirstVideoIdea[] = [];
  for (const p of longIdeas)
    out.push({ title: p.title, hook: p.hook, niche: p.niche, format: 'yt_long', aspectRatio: '16:9' });
  for (const p of rest) {
    if (out.length >= 10) break;
    out.push({ title: p.title, hook: p.hook, niche: p.niche, format: shortFormat, aspectRatio: '9:16' });
  }
  // Xen kẽ: đặt video dài sau vài video ngắn để kênh có đà trước.
  const shorts = out.filter((v) => v.format !== 'yt_long');
  const longs = out.filter((v) => v.format === 'yt_long');
  const ordered: FirstVideoIdea[] = [];
  let li = 0;
  shorts.forEach((v, i) => {
    ordered.push(v);
    if ((i + 1) % 3 === 0 && li < longs.length) ordered.push(longs[li++]);
  });
  while (li < longs.length) ordered.push(longs[li++]);
  return ordered.slice(0, 10);
}

function buildMilestones(platforms: PlatformPlanItem[], weekly: number): Milestone[] {
  const ids = new Set(platforms.map((p) => p.platform));
  const m: Milestone[] = [
    { when: 'Tuần 1–2', goal: 'Hoàn thành và đăng 5 video đầu tiên; ghi lại Hook nào giữ chân 3 giây đầu tốt nhất.' },
    {
      when: 'Tháng 1',
      goal: `Đăng đều ${weekly} video/tuần (khoảng ${Math.round(weekly * 4)} video); không xóa video ít view, dùng số liệu để sửa video sau.`,
    },
    { when: 'Tháng 2–3', goal: 'Làm phần 2 / góc nhìn mới cho 2–3 chủ đề có lượt xem tốt nhất (Double Down).' },
  ];
  if (ids.has('youtube_long') || ids.has('youtube_shorts')) {
    m.push({
      when: 'Mốc YouTube',
      goal: 'Bật kiếm tiền YouTube (YPP): 1.000 người đăng ký + 4.000 giờ xem video dài/12 tháng hoặc 10 triệu lượt xem Shorts/90 ngày. Mốc 500 đăng ký mở các tính năng hội viên.',
    });
  }
  if (ids.has('tiktok')) {
    m.push({
      when: 'Mốc TikTok',
      goal: 'Điều kiện chương trình kiếm tiền của TikTok khác nhau theo quốc gia — kiểm tra trong TikTok Studio. Trước đó, tập trung đạt tỷ lệ xem hết ≥ 30%.',
    });
  }
  if (ids.has('facebook_reels')) {
    m.push({
      when: 'Mốc Facebook',
      goal: 'Theo dõi mục Kiếm tiền trong Bảng điều khiển chuyên nghiệp của Trang (điều kiện thay đổi theo thời gian). Mục tiêu sớm: lượt chia sẻ trên mỗi Reels tăng đều.',
    });
  }
  return m;
}

export function recommendChannelPlan(input: Partial<BeginnerAnswers>): ChannelRecommendation {
  const a: BeginnerAnswers = { ...DEFAULT_BEGINNER_ANSWERS, ...input };
  a.hoursPerWeek = clamp(Number(a.hoursPerWeek) || DEFAULT_BEGINNER_ANSWERS.hoursPerWeek, 1, 40);

  const niches = scoreNiches(a);
  const primaryNiche = niches[0].niche;
  const secondaryCandidate = niches.find(
    (n) => n.niche !== primaryNiche && (a.interests.length === 0 || a.interests.includes(n.niche))
  );
  // Ngách phụ chỉ nên có khi đủ thời gian; người mới ít giờ nên tập trung 1 ngách.
  const secondaryNiche = a.hoursPerWeek >= 5 ? secondaryCandidate?.niche : undefined;

  const { items: platforms, shortsPerWeek, longPerWeek } = buildPlatformPlan(a, primaryNiche);
  const shortPlatformCount = platforms.filter((p) => p.platform !== 'youtube_long').length;
  const weeklyGoalVideos = Math.max(1, Math.round(shortsPerWeek + longPerWeek));
  const estimatedHoursPerWeek = Math.round(shortsPerWeek * HOURS_PER_SHORT + longPerWeek * HOURS_PER_LONG);

  const pack = NICHE_PACKS[primaryNiche];
  const channelNameIdeas = [
    ...(a.language === 'en' ? NAME_IDEAS_EN[primaryNiche] : NAME_IDEAS[primaryNiche]),
    ...(secondaryNiche ? (a.language === 'en' ? NAME_IDEAS_EN : NAME_IDEAS)[secondaryNiche].slice(0, 1) : []),
  ];

  const warnings: string[] = [];
  if (a.interests.length === 0)
    warnings.push('Bạn chưa chọn chủ đề yêu thích — hệ thống đang chọn theo mục tiêu. Chọn thêm sở thích để kết quả sát hơn.');
  if (a.hoursPerWeek < 3)
    warnings.push('Quỹ thời gian dưới 3 giờ/tuần: chỉ nên làm video ngắn 9:16 và đăng 1 file lên nhiều nơi.');
  if (a.goal === 'income' && longPerWeek === 0)
    warnings.push('Video ngắn có doanh thu quảng cáo thấp. Nếu mục tiêu là thu nhập, hãy dành dần thời gian cho video YouTube dài 8+ phút.');
  if (NICHE_TRAITS[primaryNiche].researchLoad >= 4)
    warnings.push('Lĩnh vực này cần dữ kiện chính xác: bật Gemini tra nguồn và luôn ghi nguồn tham khảo trong mô tả.');
  if (primaryNiche === 'finance' || secondaryNiche === 'finance')
    warnings.push('Nội dung tài chính: chỉ chia sẻ kiến thức chung, tránh khuyên mua/bán cụ thể và ghi rõ "mang tính tham khảo".');
  if (estimatedHoursPerWeek > a.hoursPerWeek + 1)
    warnings.push(`Kế hoạch cần khoảng ${estimatedHoursPerWeek} giờ/tuần, nhiều hơn quỹ ${a.hoursPerWeek} giờ của bạn — có thể giảm số video ngắn.`);

  const primaryPlatform = platforms[0];
  const nextSteps: NextStep[] = [
    { title: 'Áp dụng hồ sơ kênh', detail: 'Lưu ngách, nền tảng, kiểu vẽ, giọng đọc và 10 ý tưởng vào Lịch sản xuất.' },
    { title: 'Chọn hoặc dựng nhân vật MC', detail: 'Một nhân vật cố định giúp khán giả nhận ra kênh ngay.', targetTab: 'characters' },
    { title: 'Làm video đầu tiên', detail: 'Mở ý tưởng số 1 trong Tạo phim (dùng API hoặc chế độ 0 đồng).', targetTab: 'create' },
    { title: 'Chấm điểm ≥ 80 trước khi xuất', detail: `Sửa Hook và nhịp theo gợi ý cho ${primaryPlatform?.label ?? 'nền tảng chính'}.`, targetTab: 'script' },
    { title: 'Theo dõi lộ trình 30 ngày', detail: 'Đánh dấu việc đã làm trong Cẩm nang kênh.', targetTab: 'playbook' },
  ];

  const platformNames = platforms.map((p) => p.label.split(' (')[0]).join(', ');
  const summary = `Bắt đầu với ${pack.icon} ${pack.name}${
    secondaryNiche ? ` (phụ: ${NICHE_PACKS[secondaryNiche].shortName})` : ''
  } trên ${platformNames || 'video ngắn'}: ${shortsPerWeek} video ngắn${
    longPerWeek > 0 ? ` + ${longPerWeek === 0.5 ? '1 video dài mỗi 2 tuần' : `${longPerWeek} video dài`}` : ''
  } mỗi tuần, khoảng ${estimatedHoursPerWeek} giờ làm.`;

  return {
    niches: niches.slice(0, 3),
    primaryNiche,
    secondaryNiche,
    platforms,
    shortsPerWeek,
    longPerWeek,
    weeklyGoalVideos,
    estimatedHoursPerWeek,
    schedule: buildSchedule(shortsPerWeek, longPerWeek, shortPlatformCount),
    artStyle: pack.recommendedArtStyle,
    bgm: pack.recommendedBgm,
    voiceId: pickVoice(a, primaryNiche),
    mascotCandidates: pack.recommendedCharacters,
    channelNameIdeas,
    firstVideos: buildFirstVideos(
      primaryNiche,
      secondaryNiche,
      platforms,
      shortsPerWeek,
      longPerWeek,
      niches.map((n) => n.niche)
    ),
    milestones: buildMilestones(platforms, weeklyGoalVideos),
    warnings,
    nextSteps,
    summary,
  };
}

/** Quy đổi danh sách nền tảng trong kế hoạch sang trường targetPlatform của hồ sơ kênh. */
export function toTargetPlatform(platforms: PlatformPlanItem[]): ChannelProfile['targetPlatform'] {
  const ids = new Set(platforms.map((p) => p.platform));
  const yt = ids.has('youtube_long') || ids.has('youtube_shorts');
  const tt = ids.has('tiktok');
  const fb = ids.has('facebook_reels');
  if (fb && (yt || tt)) return 'all';
  if (fb) return 'facebook';
  if (yt && tt) return 'both';
  if (tt) return 'tiktok';
  if (ids.has('youtube_long')) return 'youtube';
  return 'tiktok';
}

/**
 * Tạo bản vá hồ sơ kênh từ kế hoạch đề xuất. Không ghi đè tên kênh hay MC
 * trừ khi người dùng chọn; ý tưởng trùng tiêu đề trong Lịch sản xuất được bỏ qua.
 */
export function buildProfilePatchFromPlan(
  profile: ChannelProfile,
  rec: ChannelRecommendation,
  answers: BeginnerAnswers,
  opts: { channelName?: string; mascotCharacterId?: string } = {}
): Partial<ChannelProfile> {
  const existing = profile.contentQueue || [];
  const seen = new Set(existing.map((q) => q.title.trim().toLowerCase()));
  const stamp = Date.now().toString(36);
  const newItems: ContentPlanItem[] = rec.firstVideos
    .filter((v) => !seen.has(v.title.trim().toLowerCase()))
    .map((v, i) => ({
      id: `q_plan_${stamp}_${i}`,
      title: v.title,
      niche: v.niche,
      format: v.format,
      status: 'idea',
      notes: `Hook gợi ý: ${v.hook}`,
    }));

  const patch: Partial<ChannelProfile> = {
    primaryNiche: rec.primaryNiche,
    secondaryNiche: rec.secondaryNiche,
    targetPlatform: toTargetPlatform(rec.platforms),
    defaultArtStyle: rec.artStyle,
    defaultVoice: rec.voiceId,
    weeklyGoalVideos: rec.weeklyGoalVideos,
    contentQueue: [...existing, ...newItems],
    beginnerAnswers: answers,
    beginnerPlanAppliedAt: new Date().toISOString(),
  };
  if (opts.channelName && opts.channelName.trim()) patch.channelName = opts.channelName.trim();
  if (opts.mascotCharacterId) patch.mascotCharacterId = opts.mascotCharacterId;
  return patch;
}

export const BEGINNER_PLATFORM_OPTIONS: { id: BeginnerPlatform; label: string }[] = [
  { id: 'youtube', label: 'YouTube & Shorts' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'facebook', label: 'Facebook Reels' },
];
