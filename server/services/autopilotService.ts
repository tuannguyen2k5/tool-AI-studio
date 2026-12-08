/**
 * Dịch vụ Tự động hóa Khép kín (Closed-Loop Autopilot):
 * Học từ Analytics -> Tự lên ý tưởng & lịch đăng -> Viết kịch bản -> AI vẽ nhân vật/bối cảnh ->
 * Giọng đọc TTS -> AI soát hình & tự sửa -> Kiểm chứng Fact-check & Quality Gate -> Xuất MP4 (+ bản đối ứng + Shorts) ->
 * Đóng gói Publish Kit (.zip) -> Gửi Webhook (Discord / n8n / Make / Zapier) -> Tự dọn dẹp file cũ.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AutopilotConfig,
  AutopilotRunRecord,
  AutopilotStage,
  ChannelLearningBrief,
  ContentFormat,
  ContentPlanItem,
  ExportJobState,
  MovieProject,
} from '../../shared/types.js';
import {
  DEFAULT_AUTOPILOT_CONFIG,
  buildAutoIdeationPrompt,
  buildChannelLearningBrief,
  parseAutoIdeasReply,
  runClosedLoopQualityGate,
} from '../../shared/autopilot/closedLoop.js';
import { applyBrandKit } from '../../shared/brand/brandKit.js';
import { autoSchedule, toIsoDate } from '../../shared/playbook/calendar.js';
import { buildShortProject, suggestShortClips } from '../../shared/shorts/shortsCutter.js';
import { diversifyProjectBackgrounds } from '../../shared/utils/backgroundDiversifier.js';
import { applyAllPlatformImprovements } from '../../shared/utils/channelEvaluator.js';
import { buildAspectVariant, otherAspect } from '../../shared/utils/formatVariants.js';
import { autoFixProjectQa } from '../../shared/utils/qaChecker.js';
import {
  DATA_DIR,
  EXPORTS_DIR,
  getChannelProfile,
  getProject,
  isMaskedSecret,
  listProjects,
  maskSecret,
  saveChannelProfile,
  saveProject,
  writeJsonAtomic,
} from '../utils/storage.js';
import {
  callLlm,
  designProjectVisualsWithAi,
  drawWeakLocationsWithAi,
  factCheckWithAi,
  generateFullMovieWithAi,
  generatePlatformCaptionsWithAi,
} from './aiService.js';
import { exportManager } from './exportService.js';
import { reviewProjectVisualsWithAi } from './visualReviewService.js';
import { applyVisualFixes } from '../../shared/review/visualReview.js';
import { reviewProjectMotionWithAi } from './motionReviewService.js';
import { applyMotionFixes } from '../../shared/review/motionCheck.js';
import { createPublishKitZip } from './publishKitService.js';
import { synthesizeProjectTts } from './ttsService.js';

interface PersistedAutopilotState {
  config: AutopilotConfig;
  runs: AutopilotRunRecord[];
  learningBrief?: ChannelLearningBrief;
  lastScheduledRunAt?: string;
  nextRunAt?: string;
}

export interface AutopilotPublicStatus {
  config: AutopilotConfig;
  isRunning: boolean;
  currentRunId: string | null;
  nextRunAt?: string;
  lastScheduledRunAt?: string;
  learningBrief?: ChannelLearningBrief;
  runs: AutopilotRunRecord[];
  hasWebhook: boolean;
}

export interface WebhookDeliveryResult {
  ok: boolean;
  statusCode?: number;
  error?: string;
}

function getAutopilotFilePath(): string {
  return path.join(DATA_DIR, 'autopilot.json');
}

function waitForExport(jobId: string): Promise<ExportJobState> {
  return new Promise((resolve) => {
    const unsub = exportManager.subscribe(jobId, (st) => {
      if (st.status === 'done' || st.status === 'error' || st.status === 'cancelled') {
        setTimeout(() => unsub(), 0);
        resolve(st);
      }
    });
  });
}

function isDiscordWebhook(url: string): boolean {
  return /discord\.com\/api\/webhooks|discordapp\.com\/api\/webhooks/i.test(url);
}

function validateWebhookUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) {
    throw new Error('Chưa cấu hình URL Webhook.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('URL Webhook không hợp lệ.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL Webhook chỉ hỗ trợ giao thức http:// hoặc https://.');
  }
  return trimmed;
}

class AutopilotManager {
  private state: PersistedAutopilotState = {
    config: { ...DEFAULT_AUTOPILOT_CONFIG },
    runs: [],
  };
  private loadedPath: string | null = null;
  private isRunning = false;
  private currentRunId: string | null = null;
  private cancelRequested = false;
  private activeExportJobId: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  private async ensureLoaded(): Promise<void> {
    const targetPath = getAutopilotFilePath();
    if (this.loadedPath === targetPath) return;

    this.state = {
      config: { ...DEFAULT_AUTOPILOT_CONFIG },
      runs: [],
    };

    try {
      const raw = await fs.readFile(targetPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedAutopilotState>;
      this.state.config = { ...DEFAULT_AUTOPILOT_CONFIG, ...(parsed.config || {}) };
      this.state.learningBrief = parsed.learningBrief;
      this.state.lastScheduledRunAt = parsed.lastScheduledRunAt;
      this.state.nextRunAt = parsed.nextRunAt;
      this.state.runs = Array.isArray(parsed.runs)
        ? parsed.runs.slice(0, 50).map((r) =>
            r.status === 'running'
              ? {
                  ...r,
                  status: 'error',
                  stage: 'error',
                  finishedAt: r.finishedAt || new Date().toISOString(),
                  error: 'Tiến trình bị ngắt do máy chủ khởi động lại.',
                }
              : r
          )
        : [];
    } catch {
      // Lần đầu chưa có file -> giữ cấu hình mặc định
    }
    this.loadedPath = targetPath;
  }

  private async saveState(): Promise<void> {
    this.state.runs = this.state.runs.slice(0, 50);
    await writeJsonAtomic(getAutopilotFilePath(), this.state);
  }

  /** Chỉ gọi khi khởi động HTTP server chính (tránh giữ event loop trong Vitest) */
  async boot(): Promise<void> {
    await this.ensureLoaded();
    if (this.state.config.enabled) {
      if (!this.state.nextRunAt) {
        const ms = Math.max(1, this.state.config.intervalHours) * 3_600_000;
        this.state.nextRunAt = new Date(Date.now() + ms).toISOString();
        await this.saveState();
      }
      this.startTimer();
    }
  }

  private startTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (!this.state.config.enabled) return;

    const tickMs = 60_000;
    this.timer = setInterval(() => {
      if (!this.state.config.enabled || this.isRunning) return;
      const due = this.state.nextRunAt ? Date.parse(this.state.nextRunAt) : 0;
      if (!due || Date.now() >= due) {
        const intervalMs = Math.max(1, this.state.config.intervalHours) * 3_600_000;
        this.state.lastScheduledRunAt = new Date().toISOString();
        this.state.nextRunAt = new Date(Date.now() + intervalMs).toISOString();
        void this.saveState();
        void this.runCycle({ trigger: 'schedule' }).catch((err) => {
          console.error('[Autopilot] Lỗi chạy tự động theo lịch:', err);
        });
      }
    }, tickMs);
    this.timer.unref();
  }

  async getStatus(): Promise<AutopilotPublicStatus> {
    await this.ensureLoaded();
    if (!this.state.learningBrief) {
      await this.refreshLearningBrief();
    }
    return {
      config: {
        ...this.state.config,
        webhookSecret: this.state.config.webhookSecret
          ? maskSecret(this.state.config.webhookSecret)
          : '',
      },
      isRunning: this.isRunning,
      currentRunId: this.currentRunId,
      nextRunAt: this.state.nextRunAt,
      lastScheduledRunAt: this.state.lastScheduledRunAt,
      learningBrief: this.state.learningBrief,
      runs: this.state.runs,
      hasWebhook: Boolean(this.state.config.webhookUrl?.trim()),
    };
  }

  async updateConfig(patch: Partial<AutopilotConfig>): Promise<AutopilotPublicStatus> {
    await this.ensureLoaded();
    const cleaned: Partial<AutopilotConfig> = { ...patch };
    if (isMaskedSecret(cleaned.webhookSecret)) {
      delete cleaned.webhookSecret;
    }
    if (typeof cleaned.webhookUrl === 'string' && cleaned.webhookUrl.trim()) {
      cleaned.webhookUrl = validateWebhookUrl(cleaned.webhookUrl);
    }

    const next: AutopilotConfig = {
      ...this.state.config,
      ...cleaned,
      intervalHours: Math.max(1, Math.min(168, Number(cleaned.intervalHours ?? this.state.config.intervalHours) || 24)),
      minQueueSize: Math.max(1, Math.min(20, Number(cleaned.minQueueSize ?? this.state.config.minQueueSize) || 3)),
      durationSec: Math.max(20, Math.min(1800, Number(cleaned.durationSec ?? this.state.config.durationSec) || 60)),
      minQualityScore: Math.max(0, Math.min(100, Number(cleaned.minQualityScore ?? this.state.config.minQualityScore) || 65)),
      maxShortClips: Math.max(1, Math.min(5, Number(cleaned.maxShortClips ?? this.state.config.maxShortClips) || 2)),
      cleanupOldExportsDays: Math.max(0, Math.min(365, Number(cleaned.cleanupOldExportsDays ?? this.state.config.cleanupOldExportsDays) || 0)),
    };

    this.state.config = next;
    if (next.enabled) {
      const intervalMs = next.intervalHours * 3_600_000;
      this.state.nextRunAt = new Date(Date.now() + intervalMs).toISOString();
      this.startTimer();
    } else {
      this.state.nextRunAt = undefined;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    await this.saveState();
    return this.getStatus();
  }

  async refreshLearningBrief(): Promise<ChannelLearningBrief> {
    await this.ensureLoaded();
    const [profile, projects] = await Promise.all([getChannelProfile(), listProjects()]);
    const brief = buildChannelLearningBrief(
      profile.analytics || [],
      projects.map((p) => ({ id: p.id, title: p.title })),
      profile.contentQueue || []
    );
    this.state.learningBrief = brief;
    await this.saveState();
    return brief;
  }

  async replenishIdeasNow(customCount?: number): Promise<{
    added: ContentPlanItem[];
    brief: ChannelLearningBrief;
    contentQueue: ContentPlanItem[];
  }> {
    await this.ensureLoaded();
    const [profile, projects] = await Promise.all([getChannelProfile(), listProjects()]);
    const brief = buildChannelLearningBrief(
      profile.analytics || [],
      projects.map((p) => ({ id: p.id, title: p.title })),
      profile.contentQueue || []
    );
    this.state.learningBrief = brief;

    const currentQueue = profile.contentQueue || [];
    const pendingIdeas = currentQueue.filter((q) => q.status === 'idea');
    const need =
      typeof customCount === 'number' && customCount > 0
        ? Math.min(10, Math.round(customCount))
        : Math.max(1, this.state.config.minQueueSize - pendingIdeas.length + 1);

    const prompt = buildAutoIdeationPrompt(profile, brief, need);
    const llmRes = await callLlm(prompt);
    const defaultFormat: ContentFormat =
      this.state.config.aspectRatio === '9:16' ? 'tiktok' : 'yt_long';
    const added = parseAutoIdeasReply(
      llmRes.text,
      profile.primaryNiche,
      defaultFormat,
      brief.existingTitles
    );

    if (added.length === 0) {
      throw new Error('AI không trả về được ý tưởng hợp lệ nào mới. Hãy kiểm tra lại cài đặt AI.');
    }

    const mergedQueue = autoSchedule(
      [...currentQueue, ...added],
      toIsoDate(new Date()),
      profile.weeklyGoalVideos || 3
    );

    await saveChannelProfile({ contentQueue: mergedQueue });
    await this.saveState();

    return { added, brief, contentQueue: mergedQueue };
  }

  private buildWebhookPayload(
    eventName: 'autopilot.published' | 'autopilot.test',
    run: AutopilotRunRecord,
    project?: MovieProject | null
  ): Record<string, unknown> {
    const url = this.state.config.webhookUrl || '';
    if (isDiscordWebhook(url)) {
      const lines = [
        eventName === 'autopilot.test'
          ? 'Thử nghiệm kết nối **Xưởng Hoạt Hình Code Autopilot** thành công!'
          : `Tập phim mới đã hoàn tất qua **Hệ thống Tự động hóa Khép kín**: **${run.projectTitle || run.topic}**`,
        run.qualityScore !== undefined ? `• Điểm chất lượng tổng hợp: **${run.qualityScore}/100** (Đa dạng: ${run.varietyScore ?? '-'}/100)` : '',
        run.mp4Url ? `• MP4 chính: \`${run.mp4Url}\`` : '',
        run.altMp4Url ? `• MP4 bản đối ứng: \`${run.altMp4Url}\`` : '',
        run.shortMp4Urls?.length ? `• Shorts 9:16 (${run.shortMp4Urls.length} clip): ${run.shortMp4Urls.map((u) => `\`${u}\``).join(', ')}` : '',
        run.publishKitUrl ? `• Gói Publish Kit (.zip): \`${run.publishKitUrl}\`` : '',
        project?.platformCaptions?.tiktok?.caption
          ? `• Caption TikTok gợi ý: ${project.platformCaptions.tiktok.caption.slice(0, 180)}`
          : '',
      ].filter(Boolean);

      return {
        username: 'Xưởng Hoạt Hình Autopilot',
        content: lines.join('\n'),
      };
    }

    return {
      event: eventName,
      sentAt: new Date().toISOString(),
      runId: run.id,
      trigger: run.trigger,
      topic: run.topic,
      project: project
        ? {
            id: project.id,
            title: project.title,
            aspectRatio: project.aspectRatio,
            niche: project.niche,
            platformCaptions: project.platformCaptions,
          }
        : {
            id: run.projectId,
            title: run.projectTitle || run.topic,
          },
      quality: {
        score: run.qualityScore,
        varietyScore: run.varietyScore,
        qaErrorCount: run.qaErrorCount,
        qaWarningCount: run.qaWarningCount,
        factCheckSummary: run.factCheckSummary,
        visualScore: run.visualScore,
        visualReviewSummary: run.visualReviewSummary,
      },
      assets: {
        mp4Url: run.mp4Url,
        altMp4Url: run.altMp4Url,
        srtUrl: run.srtUrl,
        shortMp4Urls: run.shortMp4Urls || [],
        publishKitUrl: run.publishKitUrl,
      },
    };
  }

  async deliverWebhook(
    run: AutopilotRunRecord,
    project?: MovieProject | null,
    eventName: 'autopilot.published' | 'autopilot.test' = 'autopilot.published'
  ): Promise<WebhookDeliveryResult> {
    await this.ensureLoaded();
    let targetUrl: string;
    try {
      targetUrl = validateWebhookUrl(this.state.config.webhookUrl || '');
    } catch (err: any) {
      return { ok: false, error: err?.message || 'URL Webhook không hợp lệ.' };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'XuongHoatHinh-Autopilot/1.0',
    };
    const secret = (this.state.config.webhookSecret || '').trim();
    if (secret) {
      headers['X-Autopilot-Secret'] = secret;
    }

    const payload = this.buildWebhookPayload(eventName, run, project);
    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return {
          ok: false,
          statusCode: res.status,
          error: `Webhook trả về mã HTTP ${res.status}${text ? `: ${text.slice(0, 120)}` : ''}`,
        };
      }
      return { ok: true, statusCode: res.status };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Không kết nối được tới máy chủ Webhook.',
      };
    }
  }

  async testWebhook(): Promise<WebhookDeliveryResult> {
    await this.ensureLoaded();
    const dummyRun: AutopilotRunRecord = {
      id: `test-${Date.now().toString(36)}`,
      trigger: 'manual',
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      stage: 'done',
      status: 'done',
      topic: 'Kiểm tra kết nối Webhook Tự động hóa Khép kín',
      projectTitle: 'Tập thử nghiệm kết nối Webhook',
      qualityScore: 92,
      varietyScore: 88,
      qaErrorCount: 0,
      qaWarningCount: 0,
      mp4Url: '/media/exports/sample.mp4',
      publishKitUrl: '/media/exports/sample_publish_kit.zip',
      logs: [],
    };
    return this.deliverWebhook(dummyRun, null, 'autopilot.test');
  }

  async approveAndDeliver(runId: string): Promise<AutopilotRunRecord> {
    await this.ensureLoaded();
    const idx = this.state.runs.findIndex((r) => r.id === runId);
    if (idx === -1) throw new Error('Không tìm thấy phiên chạy Autopilot này.');

    const run = { ...this.state.runs[idx] };
    const project = run.projectId ? await getProject(run.projectId) : null;

    if (run.planItemId) {
      const profile = await getChannelProfile();
      if (profile.contentQueue?.some((q) => q.id === run.planItemId)) {
        await saveChannelProfile({
          contentQueue: profile.contentQueue.map((q) =>
            q.id === run.planItemId ? { ...q, status: 'published', projectId: run.projectId } : q
          ),
        });
      }
    }

    if (this.state.config.webhookUrl?.trim()) {
      const delivery = await this.deliverWebhook(run, project, 'autopilot.published');
      run.webhookSent = delivery.ok;
      run.webhookStatusCode = delivery.statusCode;
      run.webhookError = delivery.error;
      run.logs = [
        ...run.logs,
        {
          stage: 'delivering',
          at: new Date().toISOString(),
          message: delivery.ok
            ? `Đã duyệt thủ công & gửi Webhook thành công (HTTP ${delivery.statusCode}).`
            : `Đã duyệt thủ công nhưng gửi Webhook thất bại: ${delivery.error}`,
        },
      ];
    } else {
      run.logs = [
        ...run.logs,
        {
          stage: 'done',
          at: new Date().toISOString(),
          message: 'Đã duyệt thủ công hoàn tất xuất bản (chưa gắn Webhook).',
        },
      ];
    }

    run.status = 'done';
    run.stage = 'done';
    run.finishedAt = run.finishedAt || new Date().toISOString();
    this.state.runs[idx] = run;
    await this.saveState();
    return run;
  }

  async deleteRun(runId: string): Promise<boolean> {
    await this.ensureLoaded();
    if (this.isRunning && this.currentRunId === runId) {
      throw new Error('Không thể xóa phiên đang chạy.');
    }
    const before = this.state.runs.length;
    this.state.runs = this.state.runs.filter((r) => r.id !== runId);
    if (this.state.runs.length !== before) {
      await this.saveState();
      return true;
    }
    return false;
  }

  stop(): { ok: boolean } {
    if (!this.isRunning) return { ok: false };
    this.cancelRequested = true;
    if (this.activeExportJobId) {
      exportManager.cancel(this.activeExportJobId);
    }
    return { ok: true };
  }

  private async cleanupOldExports(days: number): Promise<number> {
    if (!days || days <= 0) return 0;
    const cutoff = Date.now() - days * 86_400_000;
    let removed = 0;
    try {
      const entries = await fs.readdir(EXPORTS_DIR, { withFileTypes: true });
      for (const ent of entries) {
        if (!ent.isFile()) continue;
        if (!/\.(mp4|srt|zip)$/i.test(ent.name)) continue;
        const full = path.join(EXPORTS_DIR, ent.name);
        try {
          const stat = await fs.stat(full);
          if (stat.mtimeMs < cutoff) {
            await fs.unlink(full);
            removed++;
          }
        } catch {
          // bỏ qua file đang bận
        }
      }
    } catch {
      // bỏ qua nếu thư mục exports chưa tồn tại
    }
    return removed;
  }

  async runCycle(opts: { trigger?: 'manual' | 'schedule'; overrideTopic?: string } = {}): Promise<AutopilotRunRecord> {
    await this.ensureLoaded();
    if (this.isRunning) {
      throw new Error('Autopilot đang chạy một tập khác. Vui lòng đợi hoàn tất hoặc bấm Dừng.');
    }

    const trigger = opts.trigger || 'manual';
    const runId = `auto-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const run: AutopilotRunRecord = {
      id: runId,
      trigger,
      startedAt: new Date().toISOString(),
      stage: 'learning',
      status: 'running',
      topic: opts.overrideTopic?.trim() || 'Đang tự chọn chủ đề...',
      logs: [],
    };

    this.isRunning = true;
    this.currentRunId = runId;
    this.cancelRequested = false;
    this.activeExportJobId = null;
    this.state.runs.unshift(run);
    await this.saveState();

    const pushLog = async (stage: AutopilotStage, message: string) => {
      run.stage = stage;
      run.logs.push({ stage, message, at: new Date().toISOString() });
      await this.saveState();
    };

    const assertNotCancelled = () => {
      if (this.cancelRequested) {
        throw new Error('__AUTOPILOT_CANCELLED__');
      }
    };

    try {
      const cfg = { ...this.state.config };
      let profile = await getChannelProfile();
      const projectMetas = await listProjects();

      // 1. Tự học từ Analytics
      await pushLog('learning', 'Đang phân tích số liệu Analytics & danh sách tập cũ của kênh...');
      const brief = buildChannelLearningBrief(
        profile.analytics || [],
        projectMetas.map((p) => ({ id: p.id, title: p.title })),
        profile.contentQueue || []
      );
      this.state.learningBrief = brief;
      await this.saveState();

      assertNotCancelled();

      // 2. Chọn chủ đề hoặc tự bổ sung hàng đợi ý tưởng
      await pushLog('ideating', 'Đang chọn ý tưởng tối ưu từ Lịch đăng & AI...');
      let planItem: ContentPlanItem | undefined;
      let topic = opts.overrideTopic?.trim() || '';

      if (!topic) {
        let queue = profile.contentQueue || [];
        let pendingIdeas = queue.filter((q) => q.status === 'idea');

        if (pendingIdeas.length < cfg.minQueueSize) {
          const need = Math.max(1, cfg.minQueueSize - pendingIdeas.length + 1);
          await pushLog(
            'ideating',
            `Hàng đợi chỉ còn ${pendingIdeas.length} ý tưởng (< ${cfg.minQueueSize}), AI đang tự bổ sung ${need} ý tưởng mới...`
          );
          try {
            const prompt = buildAutoIdeationPrompt(profile, brief, need);
            const llmRes = await callLlm(prompt);
            const defaultFormat: ContentFormat = cfg.aspectRatio === '9:16' ? 'tiktok' : 'yt_long';
            const added = parseAutoIdeasReply(
              llmRes.text,
              profile.primaryNiche,
              defaultFormat,
              brief.existingTitles
            );
            if (added.length > 0) {
              queue = autoSchedule(
                [...queue, ...added],
                toIsoDate(new Date()),
                profile.weeklyGoalVideos || 3
              );
              profile = await saveChannelProfile({ contentQueue: queue });
              pendingIdeas = queue.filter((q) => q.status === 'idea');
              await pushLog('ideating', `AI đã bổ sung ${added.length} ý tưởng mới và tự xếp lịch đăng.`);
            }
          } catch (err: any) {
            if (pendingIdeas.length === 0) throw err;
            await pushLog('ideating', `Không thể gọi AI sinh thêm ý tưởng (${err?.message}), dùng ý tưởng có sẵn.`);
          }
        }

        if (pendingIdeas.length === 0) {
          throw new Error('Hàng đợi ý tưởng đang trống và không thể tự sinh ý tưởng mới.');
        }

        pendingIdeas.sort((a, b) => (a.scheduledDate || '9999-99-99').localeCompare(b.scheduledDate || '9999-99-99'));
        planItem = pendingIdeas[0];
        topic = planItem.title;
        run.planItemId = planItem.id;
        run.topic = topic;

        await saveChannelProfile({
          contentQueue: (profile.contentQueue || []).map((q) =>
            q.id === planItem!.id ? { ...q, status: 'scripting' } : q
          ),
        });
      } else {
        run.topic = topic;
      }

      await pushLog('scripting', `Đã chọn chủ đề: "${topic}". AI đang viết kịch bản & dựng cảnh...`);
      assertNotCancelled();

      // 3. Viết kịch bản & tối ưu đa nền tảng
      let project = await generateFullMovieWithAi({
        topic,
        niche: planItem?.niche || profile.primaryNiche,
        aspectRatio: cfg.aspectRatio,
        artStyle: profile.defaultArtStyle,
        language: 'vi',
        targetMinutes: Math.max(0.5, cfg.durationSec / 60),
        notes: planItem?.notes || brief.summaryPromptText,
        director: cfg.intensity,
        directorAi: true,
        autoDesignVisuals: false,
      });

      project = diversifyProjectBackgrounds(project);
      project = autoFixProjectQa(project);
      const targetPlatform = cfg.aspectRatio === '9:16' ? 'tiktok' : 'youtube';
      project = applyAllPlatformImprovements(project, targetPlatform).project;
      if (profile.brandKit) {
        project = applyBrandKit(project, profile.brandKit);
      }

      run.projectId = project.id;
      run.projectTitle = project.title;

      try {
        project.platformCaptions = await generatePlatformCaptionsWithAi(project);
      } catch {
        // Không chặn quy trình nếu bước gợi ý caption phụ trợ lỗi
      }
      await saveProject(project);
      assertNotCancelled();

      // 4. AI tự thiết kế nhân vật & vẽ bối cảnh theo kịch bản
      if (cfg.enableAiVisuals) {
        await pushLog('visuals', 'AI đang tự thiết kế nhân vật & vẽ bối cảnh riêng phù hợp với kịch bản...');
        try {
          const vis = await designProjectVisualsWithAi(project, { scope: 'both' });
          project = vis.project;
          await saveProject(project);
          await pushLog(
            'visuals',
            `Đã vẽ ${vis.summary.charactersCount} tạo hình nhân vật & ${vis.summary.backgroundsCount} bối cảnh mới (cập nhật ${vis.summary.scenesUpdated} cảnh).`
          );
        } catch (err: any) {
          await pushLog('visuals', `Bỏ qua AI vẽ riêng do lỗi tạm thời (${err?.message}), giữ tạo hình mặc định.`);
        }
      }
      assertNotCancelled();

      // 5. Tạo giọng đọc TTS & căn thời lượng
      if (cfg.enableTts) {
        await pushLog('tts', 'Đang tổng hợp giọng đọc AI (TTS) và khớp khẩu hình từng cảnh...');
        project = await synthesizeProjectTts(project, cfg.autoFitTtsDuration);
        project = autoFixProjectQa(project);
        await saveProject(project);
      }
      assertNotCancelled();

      // 6a. AI soát hình: xem khung hình chính, tự sửa lỗi, vẽ lại bối cảnh sai nơi
      if (cfg.enableVisualReview) {
        await pushLog('visual_review', 'AI đang xem các khung hình chính để tìm lỗi hình...');
        try {
          const report = await reviewProjectVisualsWithAi(project);
          project.visualReview = report;
          const fixed = applyVisualFixes(project);
          project = fixed.project;
          let redrawn = 0;
          if (fixed.redrawLocationKeys.length > 0 && cfg.enableAiVisuals) {
            try {
              const r = await drawWeakLocationsWithAi(project, fixed.redrawLocationKeys);
              project = r.project;
              redrawn = r.drawn;
            } catch {
              // Vẽ lại lỗi thì giữ bối cảnh cũ
            }
          }
          const totalIssues = report.frames.reduce((a, f) => a + f.issues.length, 0);
          run.visualScore = report.overall;
          run.visualReviewSummary =
            `Soát ${report.frames.length} khung: ${report.overall}/10, ${totalIssues} lỗi, tự sửa ${fixed.applied}` +
            (redrawn ? `, vẽ lại ${redrawn} bối cảnh` : '') +
            '.';
          await saveProject(project);
          await pushLog('visual_review', run.visualReviewSummary);
        } catch (err: any) {
          run.visualReviewSummary = `Soát hình không khả dụng (${err?.message}).`;
          await pushLog('visual_review', run.visualReviewSummary);
        }

        // 6b. Soát chuyển động: luật miễn phí trước, rồi AI xem dải khung liên tiếp
        await pushLog('visual_review', 'Đang soát chuyển động (luật + AI xem dải khung liên tiếp)...');
        const ruled = applyMotionFixes(project);
        project = ruled.project;
        let motionNote = `làm mượt ${ruled.fixed} chỗ bằng luật`;
        try {
          const mr = await reviewProjectMotionWithAi(project);
          project.motionReview = mr;
          const mf = applyVisualFixes(project, undefined, 'motion');
          project = mf.project;
          const mIssues = mr.frames.reduce((a, f) => a + f.issues.length, 0);
          motionNote += `; AI soát ${mr.frames.length} dải: ${mr.overall}/10, ${mIssues} lỗi, tự sửa ${mf.applied}`;
        } catch (err: any) {
          motionNote += `; AI soát chuyển động không khả dụng (${err?.message})`;
        }
        run.visualReviewSummary = `${run.visualReviewSummary ?? ''} Chuyển động: ${motionNote}.`.trim();
        await saveProject(project);
        await pushLog('visual_review', `Chuyển động: ${motionNote}.`);
      }
      assertNotCancelled();

      // 6. Fact-check & Cổng kiểm duyệt chất lượng (Quality Gate)
      await pushLog('qa_gate', 'Đang kiểm chứng thông tin (Fact-check) & chấm điểm Cổng kiểm duyệt chất lượng...');
      if (cfg.enableFactCheck) {
        try {
          const fc = await factCheckWithAi(project);
          project.factCheck = fc;
          const totalFc = fc.items.length;
          const disputedCount = fc.items.filter(
            (i) => i.verdict === 'wrong' || i.verdict === 'doubtful'
          ).length;
          run.factCheckSummary =
            totalFc === 0
              ? 'Không có chi tiết số liệu cần kiểm chứng.'
              : `Kiểm chứng ${totalFc} nhận định (${disputedCount} cần xem lại).`;
          await saveProject(project);
        } catch (err: any) {
          run.factCheckSummary = `Fact-check không khả dụng (${err?.message}).`;
        }
      }

      const recentIds = projectMetas
        .filter((m) => m.id !== project.id)
        .slice(0, 12)
        .map((m) => m.id);
      const otherProjects = (await Promise.all(recentIds.map((id) => getProject(id)))).filter(
        (p): p is MovieProject => Boolean(p)
      );

      const gate = runClosedLoopQualityGate(project, otherProjects, cfg, project.factCheck);
      run.qualityScore = gate.qualityScore;
      run.varietyScore = gate.varietyScore;
      run.qaErrorCount = gate.qaErrorCount;
      run.qaWarningCount = gate.qaWarningCount;
      run.qualityReasons = gate.reasons;

      await pushLog(
        'qa_gate',
        `Quality Gate: ${gate.qualityScore}/100 (Nền tảng ${gate.platformScore}/100, Đa dạng ${gate.varietyScore}/100, Lỗi QA: ${gate.qaErrorCount}).`
      );
      assertNotCancelled();

      // 7. Xuất video MP4 chính (+ bản đối ứng nếu bật dualFormat)
      await pushLog('exporting', `Đang xuất video MP4 (${project.aspectRatio})...`);
      const mainJob = await exportManager.startExport(project, {
        resolution: '1080p',
        fps: 30,
        burnSubtitles: true,
        includeAudio: true,
        normalizeLoudness: true,
        transitionSfx: true,
      });
      this.activeExportJobId = mainJob.id;
      const mainFinal = await waitForExport(mainJob.id);
      this.activeExportJobId = null;

      if (mainFinal.status === 'cancelled') throw new Error('__AUTOPILOT_CANCELLED__');
      if (mainFinal.status !== 'done' || !mainFinal.mp4Url) {
        throw new Error(mainFinal.error || 'Xuất video MP4 chính thất bại.');
      }

      run.mp4Url = mainFinal.mp4Url;
      run.srtUrl = mainFinal.srtUrl;
      const exportedJobIds: string[] = [mainJob.id];
      const exportedMp4Paths: string[] = mainFinal.mp4Path ? [mainFinal.mp4Path] : [];

      if (cfg.dualFormat) {
        const altAspect = otherAspect(project.aspectRatio);
        await pushLog('exporting', `Đang xuất thêm bản khổ hình đối ứng (${altAspect})...`);
        const altProject = buildAspectVariant(project, altAspect);
        const altJob = await exportManager.startExport(altProject, {
          resolution: '1080p',
          fps: 30,
          burnSubtitles: true,
          includeAudio: true,
          normalizeLoudness: true,
          transitionSfx: true,
        });
        this.activeExportJobId = altJob.id;
        const altFinal = await waitForExport(altJob.id);
        this.activeExportJobId = null;
        if (altFinal.status === 'cancelled') throw new Error('__AUTOPILOT_CANCELLED__');
        if (altFinal.status === 'done' && altFinal.mp4Url) {
          run.altMp4Url = altFinal.mp4Url;
          exportedJobIds.push(altJob.id);
          if (altFinal.mp4Path) exportedMp4Paths.push(altFinal.mp4Path);
        }
      }
      assertNotCancelled();

      // 8. Tự cắt & xuất Shorts 9:16
      if (cfg.enableAutoShorts) {
        const clips = suggestShortClips(project, { maxClips: cfg.maxShortClips });
        if (clips.length > 0) {
          await pushLog('shorts', `Đang cắt và xuất ${clips.length} trích đoạn Shorts 9:16...`);
          run.shortMp4Urls = [];
          for (let i = 0; i < clips.length; i++) {
            assertNotCancelled();
            const shortProj = buildShortProject(project, clips[i], i + 1);
            const sJob = await exportManager.startExport(shortProj, {
              resolution: '1080p',
              fps: 30,
              burnSubtitles: true,
              includeAudio: true,
              normalizeLoudness: true,
              transitionSfx: true,
            });
            this.activeExportJobId = sJob.id;
            const sFinal = await waitForExport(sJob.id);
            this.activeExportJobId = null;
            if (sFinal.status === 'cancelled') throw new Error('__AUTOPILOT_CANCELLED__');
            if (sFinal.status === 'done' && sFinal.mp4Url) {
              run.shortMp4Urls.push(sFinal.mp4Url);
              exportedJobIds.push(sJob.id);
              if (sFinal.mp4Path) exportedMp4Paths.push(sFinal.mp4Path);
            }
          }
        }
      }
      assertNotCancelled();

      // 9. Đóng gói Publish Kit (.zip)
      if (cfg.enablePublishKit) {
        await pushLog('packaging', 'Đang đóng gói Publish Kit (.zip gồm MP4, SRT, Thumbnail, Metadata)...');
        const kit = await createPublishKitZip(project, exportedJobIds, exportedMp4Paths);
        run.publishKitUrl = kit.zipUrl;
      }
      assertNotCancelled();

      // 10. Quyết định Cổng kiểm duyệt -> Gửi Webhook hoặc giữ chờ duyệt
      if (!gate.passed) {
        run.status = 'needs_review';
        run.stage = 'needs_review';
        run.finishedAt = new Date().toISOString();
        await pushLog(
          'needs_review',
          `Tạm giữ chờ người duyệt (${gate.reasons.join(' ')}) — Webhook chưa được gửi tự động.`
        );
      } else {
        if (run.planItemId) {
          const latestProfile = await getChannelProfile();
          if (latestProfile.contentQueue?.some((q) => q.id === run.planItemId)) {
            await saveChannelProfile({
              contentQueue: latestProfile.contentQueue.map((q) =>
                q.id === run.planItemId ? { ...q, status: 'published', projectId: project.id } : q
              ),
            });
          }
        }

        if (cfg.webhookUrl?.trim()) {
          await pushLog('delivering', 'Đạt chuẩn Quality Gate! Đang gửi gói xuất bản qua Webhook...');
          const delivery = await this.deliverWebhook(run, project, 'autopilot.published');
          run.webhookSent = delivery.ok;
          run.webhookStatusCode = delivery.statusCode;
          run.webhookError = delivery.error;
          await pushLog(
            'delivering',
            delivery.ok
              ? `Đã gửi Webhook thành công (HTTP ${delivery.statusCode}).`
              : `Video đã hoàn tất nhưng gửi Webhook thất bại: ${delivery.error}`
          );
        }

        run.status = 'done';
        run.stage = 'done';
        run.finishedAt = new Date().toISOString();
        await pushLog('done', 'Chu trình tự động hóa khép kín đã hoàn tất!');
      }

      return run;
    } catch (err: any) {
      const msg = err?.message || 'Lỗi không xác định trong quá trình chạy Autopilot.';
      if (msg === '__AUTOPILOT_CANCELLED__') {
        run.status = 'cancelled';
        run.stage = 'cancelled';
        run.finishedAt = new Date().toISOString();
        run.logs.push({
          stage: 'cancelled',
          message: 'Đã dừng chu trình theo yêu cầu người dùng.',
          at: new Date().toISOString(),
        });
      } else {
        run.status = 'error';
        run.stage = 'error';
        run.error = msg;
        run.finishedAt = new Date().toISOString();
        run.logs.push({
          stage: 'error',
          message: `Thất bại: ${msg}`,
          at: new Date().toISOString(),
        });
      }
      await this.saveState();
      return run;
    } finally {
      this.isRunning = false;
      this.currentRunId = null;
      this.activeExportJobId = null;
      await this.cleanupOldExports(this.state.config.cleanupOldExportsDays);
      await this.saveState();
    }
  }
}

export const autopilotService = new AutopilotManager();
