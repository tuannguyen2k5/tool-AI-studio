import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Clapperboard,
  BookOpen,
  Check,
  Download,
  Eye,
  LayoutGrid,
  FileText,
  Mic,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Wand2,
} from 'lucide-react';
import type { ContentPlanItem } from '@shared/types';
import { NICHE_PACKS } from '@shared/niches/nichePacks';
import { PLATFORM_TARGET_LABELS, THIRTY_DAY_PLAN } from '@shared/playbook/channelPlaybook';
import { useShallow } from 'zustand/react/shallow';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';
import { formatMMSS } from '../layout/TopBar';
import { getProjectProgress, openProgressStep } from '../../utils/projectProgress';

export const FORMAT_META: Record<ContentPlanItem['format'], { label: string; short: string; cls: string }> = {
  yt_long: { label: 'YouTube dài 16:9', short: 'YouTube', cls: 'bg-rose-500/15 border-rose-500/40 text-rose-300' },
  yt_short: { label: 'YouTube Shorts 9:16', short: 'Shorts', cls: 'bg-amber-500/15 border-amber-500/40 text-amber-300' },
  tiktok: { label: 'TikTok 9:16', short: 'TikTok', cls: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300' },
  fb_reel: { label: 'Facebook Reels 9:16', short: 'Reels', cls: 'bg-blue-500/15 border-blue-500/40 text-blue-300' },
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return '';
  const min = Math.round(diff / 60000);
  if (min < 1) return 'vừa xong';
  if (min < 60) return `${min} phút trước`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} ngày trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

type WorkflowAction = 'create' | 'script' | 'storyboard' | 'studio' | 'review' | 'export';

const WORKFLOW: { icon: React.ReactNode; title: string; text: string; action: WorkflowAction }[] = [
  { icon: <Wand2 className="w-5 h-5" />, title: 'Ý tưởng & kịch bản', text: 'Chọn chủ đề, AI viết kịch bản chia trường đoạn, có nguồn.', action: 'create' },
  { icon: <Mic className="w-5 h-5" />, title: 'Sửa lời & giọng đọc', text: 'Biên tập, kiểm chứng sự kiện, chấm điểm, tạo giọng.', action: 'script' },
  { icon: <LayoutGrid className="w-5 h-5" />, title: 'Bối cảnh & hình', text: 'Phân cảnh theo địa điểm, AI vẽ nơi còn khớp kém.', action: 'storyboard' },
  { icon: <Clapperboard className="w-5 h-5" />, title: 'Đạo diễn & Studio', text: 'Đạo diễn AI chia góc máy, chỉnh tay trên Studio.', action: 'studio' },
  { icon: <Eye className="w-5 h-5" />, title: 'Soát hình & lỗi', text: 'AI xem khung hình, tự sửa; Soát phim (QA).', action: 'review' },
  { icon: <Video className="w-5 h-5" />, title: 'Xuất & đăng', text: 'MP4 + phụ đề + ảnh bìa, cắt Shorts, gói đăng bài.', action: 'export' },
];

export const HomeView: React.FC = () => {
  const {
    projectsList,
    project,
    channelProfile,
    openProjectById,
    deleteProjectById,
    setActiveTab,
    setExportModalOpen,
    setPendingCreateTopic,
    showToast,
    setStoryboardModalOpen,
    setVisualReviewModalOpen,
    setHelpModalOpen,
  } = useStudioStore(
    useShallow((s) => ({
      projectsList: s.projectsList,
      project: s.project,
      channelProfile: s.channelProfile,
      openProjectById: s.openProjectById,
      deleteProjectById: s.deleteProjectById,
      setActiveTab: s.setActiveTab,
      setExportModalOpen: s.setExportModalOpen,
      setPendingCreateTopic: s.setPendingCreateTopic,
      showToast: s.showToast,
      setStoryboardModalOpen: s.setStoryboardModalOpen,
      setVisualReviewModalOpen: s.setVisualReviewModalOpen,
      setHelpModalOpen: s.setHelpModalOpen,
    }))
  );
  const [query, setQuery] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const planApplied = Boolean(channelProfile?.beginnerPlanAppliedAt);
  const queue = channelProfile?.contentQueue ?? [];
  const pending = queue.filter((q) => q.status !== 'published');
  const upcoming = pending.slice(0, 5);
  const published = queue.filter((q) => q.status === 'published').length;
  const doneTasks = channelProfile?.completedChecklistIds.length ?? 0;
  const roadmapPct = Math.round((doneTasks / THIRTY_DAY_PLAN.length) * 100);
  const totalMinutes = Math.round(projectsList.reduce((a, p) => a + p.durationSec, 0) / 60);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projectsList;
    return projectsList.filter((p) => p.title.toLowerCase().includes(q));
  }, [projectsList, query]);

  const openProject = async (id: string, tab: 'studio' | 'script') => {
    if (id !== project.id) await openProjectById(id);
    setActiveTab(tab);
  };

  const startFromQueue = (item: ContentPlanItem) => {
    setPendingCreateTopic({
      topic: item.title,
      niche: item.niche,
      aspectRatio: item.format === 'yt_long' ? '16:9' : '9:16',
    });
    setActiveTab('create');
  };

  const niche = channelProfile ? NICHE_PACKS[channelProfile.primaryNiche] : null;
  const hasCurrent = projectsList.some((p) => p.id === project.id);
  const progress = useMemo(() => getProjectProgress(project), [project]);

  const runWorkflow = (a: WorkflowAction) => {
    if (a === 'create' || a === 'script' || a === 'studio') return setActiveTab(a);
    if (a === 'export') return setExportModalOpen(true);
    setActiveTab('studio');
    if (a === 'storyboard') setStoryboardModalOpen(true);
    else setVisualReviewModalOpen(true);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Hero */}
        <section className="ui-card relative overflow-hidden p-5 sm:p-6 ui-fade-up">
          <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
          <div className="absolute right-24 -bottom-24 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-amber-300">
                {niche ? `${niche.icon} ${channelProfile?.channelName}` : 'Xưởng Hoạt Hình Code'}
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">
                Làm video hoạt hình từ ý tưởng tới file MP4
              </h2>
              <p className="text-sm text-slate-400">
                {channelProfile
                  ? `Nền tảng: ${PLATFORM_TARGET_LABELS[channelProfile.targetPlatform]} · Mục tiêu ${channelProfile.weeklyGoalVideos} video/tuần.`
                  : 'Đồ họa vẽ bằng code, giọng đọc miễn phí, AI viết kịch bản có nguồn.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button onClick={() => setActiveTab('create')} className="ui-btn ui-btn-primary px-5 py-2.5">
                <Sparkles className="w-4 h-4" /> Tạo video mới
              </button>
              {planApplied ? (
                <button onClick={() => setActiveTab('onboarding')} className="ui-btn ui-btn-secondary px-5 py-2.5">
                  <Rocket className="w-4 h-4 text-emerald-400" /> Xem kế hoạch kênh
                </button>
              ) : (
                <button onClick={() => setActiveTab('onboarding')} className="ui-btn px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950">
                  <Rocket className="w-4 h-4" /> Mới bắt đầu? Nhận kế hoạch kênh
                </button>
              )}
              <button onClick={() => setHelpModalOpen(true)} className="ui-btn ui-btn-ghost px-4 py-2.5">
                <BookOpen className="w-4 h-4 text-sky-300" /> Hướng dẫn vận hành
              </button>
            </div>
          </div>
        </section>

        {/* Tiếp tục dự án đang mở */}
        {hasCurrent && (
          <section className="ui-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4 ui-fade-up" aria-label="Tiếp tục làm">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">Tiếp tục làm</div>
              <div className="text-base font-bold text-white truncate">{project.title}</div>
              <ol className="flex flex-wrap items-center gap-1.5" aria-label="Tiến độ">
                {progress.steps.map((st, i) => (
                  <li key={st.key}>
                    <button
                      onClick={() => openProgressStep(st)}
                      title={st.hint}
                      className={`flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                        st.done
                          ? 'border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/10'
                          : st.key === progress.next.key
                            ? 'border-amber-400/60 bg-amber-500/10 text-amber-200'
                            : 'border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          st.done ? 'bg-emerald-500 text-slate-950' : st.key === progress.next.key ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {st.done ? <Check className="w-3 h-3" /> : i + 1}
                      </span>
                      {st.label}
                    </button>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-slate-400">
                Bước tiếp theo: <span className="text-slate-200 font-semibold">{progress.next.label}</span> — {progress.next.hint}.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button onClick={() => openProgressStep(progress.next)} className="ui-btn ui-btn-primary px-4 py-2">
                Làm tiếp: {progress.next.label} <ArrowRight className="w-4 h-4" />
              </button>
              <button onClick={() => setActiveTab('studio')} className="ui-btn ui-btn-secondary px-4 py-2">
                <Clapperboard className="w-4 h-4" /> Mở Studio
              </button>
            </div>
          </section>
        )}

        {/* Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Dự án video', value: projectsList.length, sub: `${totalMinutes} phút nội dung` },
            { label: 'Ý tưởng chờ làm', value: pending.length, sub: `${queue.length} trong lịch sản xuất` },
            { label: 'Đã đăng', value: published, sub: 'đánh dấu trong lịch' },
            { label: 'Lộ trình 30 ngày', value: `${roadmapPct}%`, sub: `${doneTasks}/${THIRTY_DAY_PLAN.length} việc` },
          ].map((s) => (
            <div key={s.label} className="ui-card p-4">
              <div className="text-xs text-slate-400">{s.label}</div>
              <div className="text-2xl font-black text-white mt-1">{s.value}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{s.sub}</div>
            </div>
          ))}
        </section>

        {/* Workflow */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-white">Quy trình làm 1 video</h3>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
            {WORKFLOW.map((w, i) => (
              <li key={w.title}>
                <button
                  onClick={() => runWorkflow(w.action)}
                  className="group w-full h-full text-left ui-card p-4 hover:border-amber-500/50 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-300 flex items-center justify-center">
                      {w.icon}
                    </span>
                    <span className="text-xs font-bold text-slate-600">0{i + 1}</span>
                  </div>
                  <div className="mt-3 text-sm font-semibold text-white">{w.title}</div>
                  <div className="mt-1 text-xs text-slate-400 leading-relaxed">{w.text}</div>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Projects */}
          <section className="xl:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-white">Dự án của bạn</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => importInputRef.current?.click()}
                  className="ui-btn ui-btn-secondary text-xs px-3 py-1.5"
                  title="Nhập file .json dự án đã sao lưu"
                >
                  <Upload className="w-3.5 h-3.5" /> Nhập dự án (.json)
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const raw = await file.text();
                      const res = await api.importJsonScript(raw, {});
                      await openProjectById(res.project.id);
                      setActiveTab('studio');
                      showToast(`Đã nhập dự án "${res.project.title}"!`);
                    } catch (err: any) {
                      showToast(`Lỗi nhập dự án: ${err.message}`);
                    }
                  }}
                />
                <label className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm dự án…"
                    className="ui-input pl-8 py-1.5 w-48 sm:w-56"
                    aria-label="Tìm dự án"
                  />
                </label>
              </div>
            </div>
            {filtered.length === 0 ? (
              <div className="ui-card p-8 text-center space-y-3">
                <p className="text-sm text-slate-400">
                  {projectsList.length === 0 ? 'Chưa có dự án nào.' : 'Không tìm thấy dự án phù hợp.'}
                </p>
                <button onClick={() => setActiveTab('create')} className="ui-btn ui-btn-primary">
                  <Sparkles className="w-4 h-4" /> Tạo video đầu tiên
                </button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filtered.map((p) => {
                  const pack = NICHE_PACKS[p.niche as keyof typeof NICHE_PACKS];
                  const isCurrent = p.id === project.id;
                  return (
                    <li key={p.id} className={`ui-card p-4 flex flex-col gap-3 ${isCurrent ? 'border-amber-500/40' : ''}`}>
                      <div className="flex items-start gap-3">
                        <div
                          className={`shrink-0 rounded-lg bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 flex items-center justify-center text-xl ${
                            p.aspectRatio === '9:16' ? 'w-9 h-14' : 'w-16 h-9'
                          }`}
                          aria-hidden
                        >
                          {pack?.icon ?? '🎬'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <button
                            onClick={() => openProject(p.id, 'studio')}
                            className="text-left text-sm font-semibold text-white hover:text-amber-300 line-clamp-2 cursor-pointer"
                          >
                            {p.title}
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <span className="ui-chip bg-slate-800 border-slate-700 text-slate-300">{p.aspectRatio}</span>
                            <span>{pack?.shortName ?? p.niche}</span>
                            <span>·</span>
                            <span>{p.sceneCount} cảnh</span>
                            <span>·</span>
                            <span>{formatMMSS(p.durationSec)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-auto">
                        <span className="text-[11px] text-slate-500">
                          {isCurrent ? <span className="text-amber-300">Đang mở · </span> : null}
                          {timeAgo(p.updatedAt)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button onClick={() => openProject(p.id, 'script')} className="ui-btn ui-btn-ghost text-xs px-2 py-1">
                            Kịch bản
                          </button>
                          <button onClick={() => openProject(p.id, 'studio')} className="ui-btn ui-btn-secondary text-xs px-2.5 py-1">
                            Mở Studio <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async () => {
                              try {
                                const res = await api.getProject(p.id);
                                const blob = new Blob([JSON.stringify(res.project, null, 2)], {
                                  type: 'application/json',
                                });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `${p.id}.json`;
                                a.click();
                                URL.revokeObjectURL(url);
                                showToast('Đã tải bản sao lưu .json!');
                              } catch (err: any) {
                                showToast(err.message);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-sky-400 hover:bg-slate-800 cursor-pointer"
                            title="Sao lưu dự án (.json)"
                            aria-label={`Sao lưu dự án ${p.title}`}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={async () => {
                              if (!window.confirm(`Xóa dự án "${p.title}"? Thao tác này không hoàn tác được.`)) return;
                              await deleteProjectById(p.id);
                              showToast('Đã xóa dự án.');
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                            title="Xóa dự án"
                            aria-label={`Xóa dự án ${p.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Upcoming queue */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-emerald-400" /> Sắp làm
              </h3>
              <button onClick={() => setActiveTab('playbook')} className="text-xs text-amber-300 hover:underline cursor-pointer">
                Mở lịch sản xuất
              </button>
            </div>
            <div className="ui-card p-2">
              {upcoming.length === 0 ? (
                <div className="p-5 text-center space-y-3">
                  <p className="text-xs text-slate-400">
                    Chưa có ý tưởng nào. Hệ thống đề xuất có thể tạo sẵn 10 video đầu tiên cho bạn.
                  </p>
                  <button onClick={() => setActiveTab('onboarding')} className="ui-btn ui-btn-secondary text-xs">
                    <Rocket className="w-4 h-4 text-emerald-400" /> Nhận 10 ý tưởng
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-800/80">
                  {upcoming.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 p-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-slate-100 line-clamp-2">{item.title}</div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className={`ui-chip ${FORMAT_META[item.format]?.cls ?? ''}`}>
                            {FORMAT_META[item.format]?.short ?? item.format}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {item.status === 'scripting' ? 'Đang làm' : 'Ý tưởng'}
                          </span>
                        </div>
                      </div>
                      <button onClick={() => startFromQueue(item)} className="ui-btn ui-btn-secondary text-xs px-2.5 py-1 shrink-0">
                        Làm ngay
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
