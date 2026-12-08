import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FolderArchive,
  Play,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Webhook,
} from 'lucide-react';
import type {
  AutopilotConfig,
  AutopilotRunRecord,
  AutopilotStage,
  DirectorIntensity,
} from '@shared/types';
import { useShallow } from 'zustand/react/shallow';
import { api, type AutopilotStatusResponse } from '../../api/client';
import { useStudioStore } from '../../store/useStudioStore';

const LOOP_STAGES: Array<{ id: string; label: string; desc: string; matchStages: AutopilotStage[] }> = [
  {
    id: 'learn',
    label: '1. Tự học số liệu',
    desc: 'Quét Analytics & tránh trùng tập cũ',
    matchStages: ['learning'],
  },
  {
    id: 'ideate',
    label: '2. Sinh ý tưởng & lịch',
    desc: 'Bổ sung hàng đợi, tự xếp ngày đăng',
    matchStages: ['ideating'],
  },
  {
    id: 'produce',
    label: '3. Kịch bản, Vẽ AI & TTS',
    desc: 'Dựng cảnh, tạo hình nhân vật & đọc thoại',
    matchStages: ['scripting', 'visuals', 'tts'],
  },
  {
    id: 'gate',
    label: '4. Quality Gate',
    desc: 'Soát hình, Fact-check, QA & độ đa dạng',
    matchStages: ['visual_review', 'qa_gate', 'needs_review'],
  },
  {
    id: 'deliver',
    label: '5. Xuất, Đóng gói & Webhook',
    desc: 'MP4 + Shorts + ZIP gửi Discord / n8n',
    matchStages: ['exporting', 'shorts', 'packaging', 'delivering', 'done'],
  },
];

const STATUS_BADGE: Record<
  AutopilotRunRecord['status'],
  { label: string; className: string }
> = {
  running: { label: 'Đang chạy', className: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  done: { label: 'Hoàn tất', className: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  needs_review: { label: 'Chờ người duyệt', className: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  cancelled: { label: 'Đã dừng', className: 'bg-slate-600/30 text-slate-300 border-slate-600' },
  error: { label: 'Lỗi', className: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AutopilotView: React.FC = () => {
  const { aiSettings, openProjectById, setActiveTab, setSettingsModalOpen } = useStudioStore(
    useShallow((s) => ({
      aiSettings: s.aiSettings,
      openProjectById: s.openProjectById,
      setActiveTab: s.setActiveTab,
      setSettingsModalOpen: s.setSettingsModalOpen,
    }))
  );
  const [data, setData] = useState<AutopilotStatusResponse | null>(null);
  const [draft, setDraft] = useState<AutopilotConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [overrideTopic, setOverrideTopic] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const hasAiKey = Boolean(
    aiSettings &&
      ((aiSettings.activeProvider === 'gemini' && aiSettings.geminiApiKey) ||
        (aiSettings.activeProvider === 'claude' && aiSettings.claudeApiKey) ||
        (aiSettings.activeProvider === 'openai' &&
          (aiSettings.openaiApiKey || aiSettings.openaiBaseUrl)))
  );

  const fetchStatus = useCallback(async (syncDraft = false) => {
    try {
      const res = await api.getAutopilot();
      setData(res);
      if (syncDraft) {
        setDraft(res.config);
        setDirty(false);
      } else {
        setDraft((prev) => prev || res.config);
      }
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không tải được trạng thái Autopilot.' });
    }
  }, []);

  useEffect(() => {
    void fetchStatus(true);
  }, [fetchStatus]);

  useEffect(() => {
    if (!data?.isRunning) return;
    const t = setInterval(() => {
      void fetchStatus(false);
    }, 2500);
    return () => clearInterval(t);
  }, [data?.isRunning, fetchStatus]);

  const patchDraft = <K extends keyof AutopilotConfig>(key: K, val: AutopilotConfig[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: val } : prev));
    setDirty(true);
  };

  const handleSaveConfig = async () => {
    if (!draft) return;
    setBusyAction('save');
    setNotice(null);
    try {
      const updated = await api.updateAutopilotConfig(draft);
      setData(updated);
      setDraft(updated.config);
      setDirty(false);
      setNotice({ type: 'ok', text: 'Đã lưu cấu hình Hệ thống Tự động hóa Khép kín.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Lưu cấu hình thất bại.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleEnabled = async (nextEnabled: boolean) => {
    if (!draft) return;
    const merged = { ...draft, enabled: nextEnabled };
    setDraft(merged);
    setBusyAction('toggle');
    setNotice(null);
    try {
      const updated = await api.updateAutopilotConfig(merged);
      setData(updated);
      setDraft(updated.config);
      setDirty(false);
      setNotice({
        type: 'ok',
        text: nextEnabled
          ? 'Đã BẬT lịch tự động hóa khép kín!'
          : 'Đã TẮT lịch chạy tự động định kỳ.',
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không đổi được trạng thái lịch.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunNow = async () => {
    setBusyAction('run');
    setNotice(null);
    try {
      if (dirty && draft) {
        await api.updateAutopilotConfig(draft);
        setDirty(false);
      }
      await api.runAutopilotNow(overrideTopic.trim() || undefined);
      setOverrideTopic('');
      await fetchStatus(false);
      setNotice({ type: 'ok', text: 'Đã kích hoạt 1 chu trình khép kín! Theo dõi nhật ký bên dưới.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không thể chạy Autopilot.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleStop = async () => {
    setBusyAction('stop');
    try {
      await api.stopAutopilot();
      setNotice({ type: 'ok', text: 'Đã gửi lệnh dừng chu trình hiện tại.' });
      await fetchStatus(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleIdeateNow = async () => {
    setBusyAction('ideate');
    setNotice(null);
    try {
      const res = await api.ideateAutopilot();
      setNotice({
        type: 'ok',
        text: `AI đã tự học số liệu và bổ sung ${res.added.length} ý tưởng mới vào Lịch đăng!`,
      });
      await fetchStatus(false);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không thể tự sinh ý tưởng.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestWebhook = async () => {
    if (!draft) return;
    setBusyAction('webhook');
    setNotice(null);
    try {
      if (dirty) {
        const saved = await api.updateAutopilotConfig(draft);
        setData(saved);
        setDraft(saved.config);
        setDirty(false);
      }
      const res = await api.testAutopilotWebhook();
      setNotice({
        type: res.ok ? 'ok' : 'err',
        text: res.ok
          ? `Gửi thử Webhook thành công (HTTP ${res.statusCode})!`
          : res.error || 'Gửi thử Webhook thất bại.',
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Lỗi thử kết nối Webhook.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveRun = async (runId: string) => {
    setBusyAction(`approve-${runId}`);
    setNotice(null);
    try {
      const res = await api.approveAutopilotRun(runId);
      setNotice({
        type: 'ok',
        text: res.run.webhookSent
          ? 'Đã duyệt tập phim và gửi gói xuất bản qua Webhook!'
          : res.run.webhookError
            ? `Đã duyệt tập phim, nhưng Webhook báo lỗi: ${res.run.webhookError}`
            : 'Đã duyệt tập phim hoàn tất!',
      });
      await fetchStatus(false);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không duyệt được tập phim này.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteRun = async (runId: string) => {
    try {
      setConfirmDeleteId(null);
      await api.deleteAutopilotRun(runId);
      await fetchStatus(false);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Không xóa được lịch sử.' });
    }
  };

  const handleOpenProject = async (projectId: string) => {
    await openProjectById(projectId);
    setActiveTab('studio');
  };

  const activeRun = data?.runs.find((r) => r.id === data.currentRunId) || null;
  const activeStage = activeRun?.stage || 'idle';

  return (
    <div className="h-full overflow-y-auto bg-slate-950 text-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950" aria-hidden="true">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">
                  Hệ thống Tự động hóa Khép kín (Autopilot)
                </h1>
                <p className="text-xs text-slate-400">
                  Tự học Analytics → Sinh ý tưởng & xếp lịch → Dựng phim & vẽ AI → Quality Gate → Xuất MP4 + ZIP & đẩy Webhook
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => void fetchStatus(false)}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 border border-slate-700 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              <RefreshCw aria-hidden="true" className={`w-3.5 h-3.5 ${data?.isRunning ? 'animate-spin text-sky-400' : ''}`} />
              Làm mới
            </button>
            {draft && (
              <button
                onClick={() => void handleToggleEnabled(!draft.enabled)}
                disabled={busyAction === 'toggle'}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                  draft.enabled
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {draft.enabled ? '● Lịch tự động: ĐANG BẬT' : '○ Lịch tự động: ĐANG TẮT'}
              </button>
            )}
          </div>
        </div>

        {/* AI Key warning */}
        {!hasAiKey && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Bạn chưa nhập API Key AI (Gemini / Claude / OpenAI). Hệ thống cần API Key để tự nghĩ ý tưởng, viết kịch bản, vẽ nhân vật và kiểm chứng.
              </span>
            </div>
            <button
              onClick={() => setSettingsModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs shrink-0 hover:bg-amber-400"
            >
              Mở Cài đặt AI
            </button>
          </div>
        )}

        {/* Notice banner */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-3 text-xs flex items-center justify-between ${
              notice.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              onClick={() => setNotice(null)}
              aria-label="Đóng thông báo"
              className="text-slate-400 hover:text-white ml-4 px-1 rounded cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              ✕
            </button>
          </div>
        )}

        {/* 5-Stage Loop Pipeline Diagram */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          {LOOP_STAGES.map((st) => {
            const isActive = data?.isRunning && st.matchStages.includes(activeStage);
            return (
              <div
                key={st.id}
                className={`rounded-xl border p-3 transition-colors ${
                  isActive
                    ? 'bg-sky-500/15 border-sky-400 shadow-lg shadow-sky-500/10'
                    : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-xs font-bold ${isActive ? 'text-sky-300' : 'text-slate-200'}`}>
                    {st.label}
                  </span>
                  {isActive && <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{st.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Control Deck & Channel Learning Brief */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Control Trigger */}
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Play className="w-4 h-4 text-emerald-400" />
                Điều khiển Chu trình Khép kín
              </h2>
              <div className="text-[11px] text-slate-400 flex items-center gap-3 tabular-nums">
                <span className="flex items-center gap-1">
                  <Clock aria-hidden="true" className="w-3.5 h-3.5" />
                  Kế tiếp: {draft?.enabled ? fmtTime(data?.nextRunAt) : 'Đang tắt'}
                </span>
                {data?.lastScheduledRunAt && (
                  <span>Gần nhất: {fmtTime(data.lastScheduledRunAt)}</span>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="autopilot-override-topic" className="block text-xs text-slate-400">
                Chủ đề chạy thử ngay (tùy chọn — nếu để trống, hệ thống tự lấy từ Lịch đăng hoặc nhờ AI tự nghĩ từ Analytics)
              </label>
              <input
                id="autopilot-override-topic"
                name="overrideTopic"
                type="text"
                autoComplete="off"
                value={overrideTopic}
                onChange={(e) => setOverrideTopic(e.target.value)}
                placeholder="VD: Vì sao chim cánh cụt không biết bay nhưng bơi siêu nhanh?"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:outline-none focus-visible:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/35"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!data?.isRunning ? (
                <button
                  onClick={() => void handleRunNow()}
                  disabled={busyAction !== null || !hasAiKey}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-2 transition-opacity hover:brightness-110 disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
                >
                  <Play aria-hidden="true" className="w-4 h-4" />
                  Chạy ngay 1 tập khép kín
                </button>
              ) : (
                <button
                  onClick={() => void handleStop()}
                  disabled={busyAction === 'stop'}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                >
                  <Square aria-hidden="true" className="w-4 h-4" />
                  Dừng chu trình đang chạy
                </button>
              )}

              <button
                onClick={() => void handleIdeateNow()}
                disabled={busyAction !== null || !hasAiKey}
                className="px-3.5 py-2.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-200 font-semibold text-xs flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
              >
                <Sparkles aria-hidden="true" className="w-4 h-4" />
                {busyAction === 'ideate' ? 'AI đang nghĩ ý tưởng…' : 'AI tự học & nạp thêm ý tưởng'}
              </button>

              {dirty && (
                <button
                  onClick={() => void handleSaveConfig()}
                  disabled={busyAction === 'save'}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 ml-auto"
                >
                  <Save className="w-4 h-4" />
                  Lưu thay đổi
                </button>
              )}
            </div>
          </div>

          {/* Learning Brief Card */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                Trí nhớ Tự học Kênh
              </h2>
              <span className="text-[11px] text-slate-400">
                {data?.learningBrief?.totalEntries ?? 0} video đã đo
              </span>
            </div>

            {data?.learningBrief ? (
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2 tabular-nums">
                  <div className="rounded-lg bg-slate-950/80 p-2 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Tổng lượt xem</div>
                    <div className="text-sm font-bold text-emerald-300">
                      {data.learningBrief.totalViews.toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/80 p-2 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Giữ chân TB</div>
                    <div className="text-sm font-bold text-cyan-300">
                      {data.learningBrief.avgRetentionPercent}%
                    </div>
                  </div>
                </div>

                {data.learningBrief.topTopics.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold text-slate-300 mb-1">
                      Chủ đề hiệu quả cao:
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-400">
                      {data.learningBrief.topTopics.slice(0, 3).map((t, idx) => (
                        <li key={idx} className="truncate">
                          • {t.title} ({t.views.toLocaleString('vi-VN')} views)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {data.learningBrief.insights.length > 0 && (
                  <div className="text-[11px] text-slate-400 bg-slate-950/70 rounded-lg p-2 border border-slate-800/80">
                    {data.learningBrief.insights[0]}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Đang tổng hợp dữ liệu kênh…</p>
            )}
          </div>
        </div>

        {/* Configuration Form */}
        {draft && (
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Cấu hình Dây chuyền Sản xuất, Quality Gate & Webhook
              </h2>
              <button
                onClick={() => void handleSaveConfig()}
                disabled={busyAction === 'save'}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <Save aria-hidden="true" className="w-3.5 h-3.5 text-emerald-400" />
                {busyAction === 'save' ? 'Đang lưu…' : 'Lưu cấu hình'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {/* Cột 1: Lịch & Định dạng */}
              <div className="space-y-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <div className="font-semibold text-slate-200">Lịch chạy & Định dạng</div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Chu kỳ (giờ)</span>
                    <input
                      type="number"
                      min={1}
                      max={168}
                      value={draft.intervalHours}
                      onChange={(e) => patchDraft('intervalHours', Number(e.target.value) || 24)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Tồn kho ý tưởng</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={draft.minQueueSize}
                      onChange={(e) => patchDraft('minQueueSize', Number(e.target.value) || 3)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Thời lượng (giây)</span>
                    <select
                      value={draft.durationSec}
                      onChange={(e) => patchDraft('durationSec', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700"
                    >
                      <option value={45}>45 giây (Shorts)</option>
                      <option value={60}>60 giây</option>
                      <option value={90}>90 giây</option>
                      <option value={180}>3 phút</option>
                      <option value={300}>5 phút</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Khổ hình chính</span>
                    <select
                      value={draft.aspectRatio}
                      onChange={(e) => patchDraft('aspectRatio', e.target.value as '16:9' | '9:16')}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700"
                    >
                      <option value="9:16">Dọc 9:16 (TikTok/Shorts)</option>
                      <option value="16:9">Ngang 16:9 (YouTube)</option>
                    </select>
                  </label>
                </div>
                <label className="space-y-1 block">
                  <span className="text-slate-400 block">Cường độ Đạo diễn AI</span>
                  <select
                    value={draft.intensity}
                    onChange={(e) => patchDraft('intensity', e.target.value as DirectorIntensity)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700"
                  >
                    <option value="calm">Nhẹ nhàng (Ít cắt cảnh)</option>
                    <option value="balanced">Vừa (Cân bằng nhịp)</option>
                    <option value="energetic">Mạnh (Giữ chân cao)</option>
                  </select>
                </label>
              </div>

              {/* Cột 2: Tự động hóa sản xuất */}
              <div className="space-y-2.5 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <div className="font-semibold text-slate-200">Bước sản xuất tự động</div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.enableAiVisuals}
                    onChange={(e) => patchDraft('enableAiVisuals', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>AI tự vẽ nhân vật & bối cảnh theo kịch bản</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.enableTts}
                    onChange={(e) => patchDraft('enableTts', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Tự tạo giọng đọc AI (TTS)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.autoFitTtsDuration}
                    onChange={(e) => patchDraft('autoFitTtsDuration', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Tự co giãn thời lượng cảnh theo TTS</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.dualFormat}
                    onChange={(e) => patchDraft('dualFormat', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Xuất kèm bản khổ hình đối ứng (16:9 ⇄ 9:16)</span>
                </label>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.enableAutoShorts}
                      onChange={(e) => patchDraft('enableAutoShorts', e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>Tự cắt clip Shorts 9:16</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={draft.maxShortClips}
                    onChange={(e) => patchDraft('maxShortClips', Number(e.target.value) || 2)}
                    className="w-14 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-center"
                    title="Số clip Shorts tối đa"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.enablePublishKit}
                    onChange={(e) => patchDraft('enablePublishKit', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Đóng gói Publish Kit (.zip: MP4+SRT+Thumb+Meta)</span>
                </label>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-slate-400">Tự xóa file xuất cũ quá (ngày, 0=tắt)</span>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={draft.cleanupOldExportsDays}
                    onChange={(e) => patchDraft('cleanupOldExportsDays', Number(e.target.value) || 0)}
                    className="w-16 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-center"
                  />
                </div>
              </div>

              {/* Cột 3: Quality Gate & Webhook */}
              <div className="space-y-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Webhook className="w-3.5 h-3.5 text-cyan-400" />
                  Cổng kiểm duyệt & Webhook
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Điểm chất lượng tối thiểu (0–100)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.minQualityScore}
                    onChange={(e) => patchDraft('minQualityScore', Number(e.target.value) || 65)}
                    className="w-16 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-center font-semibold"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.requireZeroQaErrors}
                    onChange={(e) => patchDraft('requireZeroQaErrors', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Chặn Webhook nếu còn lỗi QA nghiêm trọng</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.enableFactCheck}
                    onChange={(e) => patchDraft('enableFactCheck', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Chạy AI Fact-check kiểm chứng số liệu</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.enableVisualReview}
                    onChange={(e) => patchDraft('enableVisualReview', e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>AI soát hình & tự sửa trước khi xuất (cần model xem được ảnh)</span>
                </label>
                {draft.enableVisualReview && (
                  <div className="flex items-center justify-between gap-2 pl-6">
                    <span className="text-slate-400">Điểm hình tối thiểu (0 = không chặn)</span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step={0.5}
                      value={draft.minVisualScore}
                      onChange={(e) => patchDraft('minVisualScore', Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
                      className="w-16 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-center font-semibold"
                    />
                  </div>
                )}

                <label className="space-y-1 block pt-1">
                  <span className="text-slate-400 block">
                    Webhook URL (Discord / n8n / Make / Zapier)
                  </span>
                  <input
                    name="webhookUrl"
                    type="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={draft.webhookUrl || ''}
                    onChange={(e) => patchDraft('webhookUrl', e.target.value)}
                    placeholder="https://discord.com/api/webhooks/… hoặc n8n"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:outline-none focus-visible:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/35"
                  />
                </label>
                <div className="flex items-end gap-2">
                  <label className="space-y-1 flex-1">
                    <span className="text-slate-400 block">Header Secret (X-Autopilot-Secret)</span>
                    <input
                      name="webhookSecret"
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      value={draft.webhookSecret || ''}
                      onChange={(e) => patchDraft('webhookSecret', e.target.value)}
                      placeholder="Tùy chọn bảo mật"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:outline-none focus-visible:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/35"
                    />
                  </label>
                  <button
                    onClick={() => void handleTestWebhook()}
                    disabled={!draft.webhookUrl?.trim() || busyAction === 'webhook'}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-200 font-semibold shrink-0 disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                  >
                    {busyAction === 'webhook' ? 'Đang gửi…' : 'Thử Webhook'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Run History & Live Logs */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Lịch sử & Nhật ký các chu trình khép kín</h2>
            <span className="text-xs text-slate-400">{data?.runs.length ?? 0} phiên gần nhất</span>
          </div>

          {!data?.runs.length ? (
            <div className="text-center py-10 text-xs text-slate-400">
              Chưa có phiên chạy Autopilot nào. Nhấn <strong>“Chạy ngay 1 tập khép kín”</strong> ở trên để trải nghiệm toàn bộ vòng lặp tự động!
            </div>
          ) : (
            <div className="space-y-3">
              {data.runs.map((run) => {
                const badge = STATUS_BADGE[run.status];
                const isExpanded = expandedRunId === run.id || run.status === 'running';
                return (
                  <div
                    key={run.id}
                    className="rounded-xl bg-slate-950/75 border border-slate-800 p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {run.trigger === 'schedule' ? 'Tự động theo lịch' : 'Thủ công'}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            Bắt đầu: {fmtTime(run.startedAt)}
                          </span>
                          {run.qualityScore !== undefined && (
                            <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                              Điểm QA Gate: {run.qualityScore}/100 (Đa dạng: {run.varietyScore ?? '-'}/100)
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-slate-100 truncate">
                          {run.projectTitle || run.topic}
                        </div>
                        {run.factCheckSummary && (
                          <div className="text-[11px] text-slate-400">{run.factCheckSummary}</div>
                        )}
                        {run.visualReviewSummary && (
                          <div className="text-[11px] text-slate-400">{run.visualReviewSummary}</div>
                        )}
                        {run.qualityReasons && run.qualityReasons.length > 0 && (
                          <div className="text-[11px] text-amber-300">
                            Lý do cần duyệt: {run.qualityReasons.join(' | ')}
                          </div>
                        )}
                        {run.error && <div className="text-xs text-rose-400">Lỗi: {run.error}</div>}
                        {run.webhookSent && (
                          <div className="text-[11px] text-cyan-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã đẩy Webhook tự động (HTTP {run.webhookStatusCode})
                          </div>
                        )}
                        {run.webhookError && (
                          <div className="text-[11px] text-amber-300">
                            Cảnh báo Webhook: {run.webhookError}
                          </div>
                        )}
                      </div>

                      {/* Actions & Downloads */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {run.projectId && (
                          <button
                            onClick={() => void handleOpenProject(run.projectId!)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs flex items-center gap-1 border border-slate-700"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Mở Studio
                          </button>
                        )}
                        {run.mp4Url && (
                          <a
                            href={run.mp4Url}
                            download
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            MP4
                          </a>
                        )}
                        {run.altMp4Url && (
                          <a
                            href={run.altMp4Url}
                            download
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Bản đối ứng
                          </a>
                        )}
                        {run.publishKitUrl && (
                          <a
                            href={run.publishKitUrl}
                            download
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-200 text-xs flex items-center gap-1"
                          >
                            <FolderArchive className="w-3.5 h-3.5" />
                            Publish Kit (.zip)
                          </a>
                        )}
                        {(run.status === 'needs_review' ||
                          (run.status === 'done' && !run.webhookSent && data.hasWebhook)) && (
                          <button
                            onClick={() => void handleApproveRun(run.id)}
                            disabled={busyAction === `approve-${run.id}`}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Duyệt & Gửi Webhook
                          </button>
                        )}
                        <button
                          onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300"
                        >
                          {isExpanded ? 'Ẩn log' : `Xem log (${run.logs.length})`}
                        </button>
                        {run.status !== 'running' &&
                          (confirmDeleteId === run.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => void handleDeleteRun(run.id)}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                              >
                                Xác nhận xóa
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteId(run.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                              title="Xóa bản ghi này"
                              aria-label="Xóa bản ghi này"
                            >
                              <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </div>

                    {run.shortMp4Urls && run.shortMp4Urls.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-slate-400">Shorts 9:16 đã cắt:</span>
                        {run.shortMp4Urls.map((u, idx) => (
                          <a
                            key={u}
                            href={u}
                            download
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700"
                          >
                            Short #{idx + 1}
                          </a>
                        ))}
                      </div>
                    )}

                    {isExpanded && run.logs.length > 0 && (
                      <div className="rounded-lg bg-slate-900/90 border border-slate-800/80 p-2.5 max-h-48 overflow-y-auto space-y-1 font-mono text-[11px]">
                        {run.logs.map((l, i) => (
                          <div key={i} className="text-slate-300 flex gap-2">
                            <span className="text-slate-500 shrink-0">
                              {new Date(l.at).toLocaleTimeString('vi-VN')}
                            </span>
                            <span className="text-cyan-400 shrink-0">[{l.stage}]</span>
                            <span>{l.message}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
