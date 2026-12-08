/**
 * Lõi logic thuần (isomorphic) cho Hệ thống Tự động hóa Khép kín (Closed-Loop Autopilot):
 * 1. Học từ số liệu Analytics (Analyze -> Learning Brief)
 * 2. Sinh prompt & phân tích ý tưởng mới tránh trùng lặp
 * 3. Cổng kiểm duyệt chất lượng (Quality Gate): QA + Đa dạng kênh + Điểm nền tảng + Fact-check
 */
import type {
  AnalyticsEntry,
  AutopilotConfig,
  ChannelLearningBrief,
  ChannelProfile,
  ContentFormat,
  ContentPlanItem,
  FactCheckReport,
  MovieProject,
  NicheId,
  PlatformId,
  QaIssue,
} from '../types.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';
import { analyzeAnalytics, PLATFORM_NAMES } from '../playbook/analyticsInsights.js';
import { analyzeChannelVariety, type VarietyIssue } from '../playbook/channelVariety.js';
import { evaluateProjectForChannels, getPlatformEvaluation } from '../utils/channelEvaluator.js';
import { runProjectQa } from '../utils/qaChecker.js';

export const DEFAULT_AUTOPILOT_CONFIG: AutopilotConfig = {
  enabled: false,
  intervalHours: 24,
  minQueueSize: 3,
  durationSec: 60,
  aspectRatio: '9:16',
  intensity: 'balanced',
  enableAiVisuals: true,
  enableTts: true,
  autoFitTtsDuration: true,
  dualFormat: false,
  enableAutoShorts: false,
  maxShortClips: 2,
  enablePublishKit: true,
  cleanupOldExportsDays: 7,
  minQualityScore: 65,
  requireZeroQaErrors: true,
  enableFactCheck: true,
  enableVisualReview: true,
  minVisualScore: 6,
  webhookUrl: '',
  webhookSecret: '',
  maxVideosPerCycle: 1,
};

function normalizeTitleKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tổng hợp báo cáo học máy từ Analytics + danh sách phim/hàng đợi hiện có
 * để AI tự điều chỉnh hướng nội dung cho các tập kế tiếp.
 */
export function buildChannelLearningBrief(
  entries: AnalyticsEntry[],
  existingProjects: Array<Pick<MovieProject, 'id' | 'title'>>,
  contentQueue: ContentPlanItem[] = []
): ChannelLearningBrief {
  const report = analyzeAnalytics(entries);

  const retentionVals = entries
    .map((e) => e.retentionPct)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const avgRetentionPercent =
    retentionVals.length > 0
      ? Number((retentionVals.reduce((a, b) => a + b, 0) / retentionVals.length).toFixed(1))
      : 0;

  let bestPlatform: PlatformId | undefined;
  let bestPlatformViews = -1;
  for (const p of report.platforms) {
    if (p.videos > 0 && p.avgViews > bestPlatformViews) {
      bestPlatformViews = p.avgViews;
      bestPlatform = p.platform;
    }
  }

  const scored = [...entries].map((e) => ({
    title: e.title,
    views: e.views || 0,
    retentionPercent: typeof e.retentionPct === 'number' ? e.retentionPct : 0,
    score: (e.views || 0) * (0.5 + (e.retentionPct ?? 35) / 100),
  }));
  scored.sort((a, b) => b.score - a.score);

  const topTopics = scored.slice(0, 5).map(({ title, views, retentionPercent }) => ({
    title,
    views,
    retentionPercent,
  }));

  const weakTopics =
    scored.length >= 4
      ? scored
          .slice(-3)
          .reverse()
          .map(({ title, views, retentionPercent }) => ({
            title,
            views,
            retentionPercent,
          }))
      : [];

  const titleSet = new Set<string>();
  const existingTitles: string[] = [];
  const pushTitle = (t: string | undefined) => {
    const clean = (t || '').trim();
    if (!clean) return;
    const key = normalizeTitleKey(clean);
    if (!key || titleSet.has(key)) return;
    titleSet.add(key);
    existingTitles.push(clean);
  };

  for (const q of contentQueue) pushTitle(q.title);
  for (const p of existingProjects) pushTitle(p.title);
  for (const e of entries) pushTitle(e.title);

  const insights: string[] = report.insights.map((i) => i.text);
  if (entries.length === 0) {
    insights.push('Kênh chưa có dữ liệu Analytics: AI sẽ ưu tiên các chủ đề mở đầu tò mò, nhịp nhanh.');
  } else if (bestPlatform) {
    insights.push(
      `Nền tảng hiệu quả nhất hiện tại là ${PLATFORM_NAMES[bestPlatform]} (trung bình ${Math.round(bestPlatformViews)} lượt xem/video).`
    );
  }

  const lines: string[] = [];
  lines.push(
    `Tổng số liệu kênh: ${entries.length} video đã đo, ${report.totals.views} lượt xem, giữ chân TB ${avgRetentionPercent}%.`
  );
  if (topTopics.length > 0) {
    lines.push(
      `Chủ đề thắng lớn (nên nhân rộng góc nhìn): ${topTopics
        .map((t) => `"${t.title}" (${t.views} views, ${t.retentionPercent}% giữ chân)`)
        .join('; ')}.`
    );
  }
  if (weakTopics.length > 0) {
    lines.push(
      `Chủ đề hiệu quả thấp (nên tránh lặp lại motif cũ): ${weakTopics
        .map((t) => `"${t.title}" (${t.views} views, ${t.retentionPercent}% giữ chân)`)
        .join('; ')}.`
    );
  }
  if (insights.length > 0) {
    lines.push(`Nhận xét hệ thống: ${insights.slice(0, 4).join(' | ')}`);
  }

  return {
    generatedAt: new Date().toISOString(),
    totalEntries: entries.length,
    totalViews: report.totals.views,
    avgRetentionPercent,
    bestPlatform,
    topTopics,
    weakTopics,
    existingTitles: existingTitles.slice(0, 40),
    insights,
    summaryPromptText: lines.join('\n'),
  };
}

/**
 * Tạo prompt để AI tự đề xuất ý tưởng mới dựa trên hồ sơ kênh + kết quả tự học Analytics.
 */
export function buildAutoIdeationPrompt(
  profile: ChannelProfile,
  brief: ChannelLearningBrief,
  count = 4
): string {
  const nicheName = NICHE_PACKS[profile.primaryNiche]?.name ?? profile.primaryNiche;
  const avoidBlock =
    brief.existingTitles.length > 0
      ? brief.existingTitles
          .slice(0, 30)
          .map((t) => `- ${t}`)
          .join('\n')
      : '- (Chưa có video nào)';

  const defaultFormat: ContentFormat =
    profile.targetPlatform === 'youtube' ? 'yt_long' : 'tiktok';

  return `Bạn là Giám đốc Nội dung cho kênh hoạt hình "${profile.channelName || 'Kênh của bạn'}" (ngách chính: ${nicheName}).
Dựa trên báo cáo tự học từ số liệu kênh dưới đây, hãy đề xuất đúng ${count} ý tưởng tập phim mới có tỷ lệ giữ chân cao, hook mạnh trong 3 giây đầu và KHÔNG trùng với các tiêu đề đã có.

BÁO CÁO SỐ LIỆU KÊNH:
${brief.summaryPromptText}

DANH SÁCH CHỦ ĐỀ ĐÃ CÓ (TUYỆT ĐỐI KHÔNG TRÙNG LẶP):
${avoidBlock}

YÊU CẦU ĐẦU RA:
Chỉ trả về một mảng JSON hợp lệ (không thêm lời giải thích ngoài JSON) theo cấu trúc:
[
  {
    "title": "Tiêu đề hấp dẫn, gợi tò mò (8–14 từ, tiếng Việt)",
    "format": "${defaultFormat}",
    "notes": "Gợi ý hook 3 giây đầu và 1-2 chi tiết đắt giá cho kịch bản"
  }
]`;
}

const VALID_FORMATS = new Set<ContentFormat>(['yt_long', 'yt_short', 'tiktok', 'fb_reel']);

/**
 * Bóc tách mảng JSON ý tưởng từ câu trả lời LLM thành các ContentPlanItem chuẩn.
 */
export function parseAutoIdeasReply(
  rawText: string,
  defaultNiche: NicheId,
  defaultFormat: ContentFormat = 'tiktok',
  existingTitles: string[] = []
): ContentPlanItem[] {
  let cleaned = (rawText || '').trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();

  const arrStart = cleaned.indexOf('[');
  const arrEnd = cleaned.lastIndexOf(']');
  if (arrStart === -1 || arrEnd <= arrStart) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned.slice(arrStart, arrEnd + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const seen = new Set<string>(existingTitles.map((t) => normalizeTitleKey(t)).filter(Boolean));
  const out: ContentPlanItem[] = [];

  for (let i = 0; i < parsed.length; i++) {
    const raw = parsed[i] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') continue;
    const title = String(raw.title ?? '').trim();
    const key = normalizeTitleKey(title);
    if (!title || !key || seen.has(key)) continue;
    seen.add(key);

    const fmtRaw = String(raw.format ?? '').trim() as ContentFormat;
    const format = VALID_FORMATS.has(fmtRaw) ? fmtRaw : defaultFormat;
    const notes = typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : undefined;

    out.push({
      id: `auto_idea_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 5)}`,
      title,
      niche: defaultNiche,
      format,
      status: 'idea',
      notes,
    });
  }

  return out;
}

export interface ClosedLoopQualityResult {
  passed: boolean;
  qualityScore: number;
  platformScore: number;
  varietyScore: number;
  qaErrorCount: number;
  qaWarningCount: number;
  reasons: string[];
  qaIssues: QaIssue[];
  varietyIssues: VarietyIssue[];
}

/**
 * Cổng kiểm duyệt tự động trước khi xuất bản / gửi Webhook.
 * Kết hợp: Điểm tối ưu nền tảng + Độ đa dạng kênh + Số lỗi QA + Kiểm chứng Fact-check.
 */
export function runClosedLoopQualityGate(
  project: MovieProject,
  otherProjects: MovieProject[],
  config: Pick<AutopilotConfig, 'minQualityScore' | 'requireZeroQaErrors'> & Partial<Pick<AutopilotConfig, 'minVisualScore'>>,
  factCheckReport?: FactCheckReport
): ClosedLoopQualityResult {
  const effectiveProject: MovieProject = factCheckReport
    ? { ...project, factCheck: factCheckReport }
    : project;

  const qaIssues = runProjectQa(effectiveProject);
  const qaErrorCount = qaIssues.filter((i) => i.severity === 'error').length;
  const qaWarningCount = qaIssues.filter((i) => i.severity === 'warning').length;

  const evalRes = evaluateProjectForChannels(effectiveProject);
  const platformId: PlatformId = effectiveProject.aspectRatio === '9:16' ? 'tiktok' : 'youtube';
  const platformScore = getPlatformEvaluation(evalRes, platformId).overallScore;

  const varietyReport = analyzeChannelVariety(effectiveProject, otherProjects);
  const varietyScore = varietyReport.score;

  const rawScore = Math.round(
    platformScore * 0.6 + varietyScore * 0.4 - qaErrorCount * 15 - qaWarningCount * 3
  );
  const qualityScore = Math.max(0, Math.min(100, rawScore));

  const reasons: string[] = [];
  if (qualityScore < config.minQualityScore) {
    reasons.push(
      `Điểm tổng hợp (${qualityScore}/100) thấp hơn ngưỡng yêu cầu (${config.minQualityScore}/100).`
    );
  }
  if (config.requireZeroQaErrors && qaErrorCount > 0) {
    reasons.push(`Còn ${qaErrorCount} lỗi QA mức nghiêm trọng cần kiểm tra lại.`);
  }
  const disputed = qaIssues.filter((i) => i.code === 'FACT_DISPUTED');
  if (disputed.length > 0) {
    reasons.push(`Phát hiện ${disputed.length} chi tiết bị cảnh báo sai lệch trong Fact-check.`);
  }
  if (varietyScore < 45) {
    reasons.push(`Độ đa dạng so với các tập cũ thấp (${varietyScore}/100), dễ trùng motif kênh.`);
  }

  // Điểm hình của AI soát hình (sau khi đã tự sửa): quá thấp thì giữ lại cho người duyệt
  const visualScore = effectiveProject.visualReview?.overall;
  const minVisual = config.minVisualScore ?? 0;
  const visualFail = visualScore !== undefined && minVisual > 0 && visualScore < minVisual;
  if (visualFail) {
    reasons.push(`AI soát hình chấm ${visualScore}/10, thấp hơn ngưỡng ${minVisual}/10.`);
  }

  const passed =
    !visualFail &&
    qualityScore >= config.minQualityScore &&
    (!config.requireZeroQaErrors || qaErrorCount === 0) &&
    disputed.length === 0;

  return {
    passed,
    qualityScore,
    platformScore,
    varietyScore,
    qaErrorCount,
    qaWarningCount,
    reasons,
    qaIssues,
    varietyIssues: varietyReport.issues,
  };
}
