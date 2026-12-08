import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Merge,
  Mic,
  Palette,
  Scissors,
  Sparkles,
  TrendingUp,
  Youtube,
  Zap,
} from 'lucide-react';
import type { AtmosphereEffect, ChannelImprovement, PlatformId } from '@shared/types';
import { ATMOSPHERE_CATALOG, BACKGROUND_CATALOG } from '@shared/engine/backgrounds';
import { diversifyProjectBackgrounds } from '@shared/utils/backgroundDiversifier';
import {
  applyAllPlatformImprovements,
  applyChannelImprovement,
  evaluateProjectForChannels,
  getPlatformEvaluation,
} from '@shared/utils/channelEvaluator';
import { buildChannelEvalPrompt, buildExpandScriptPrompt } from '@shared/utils/promptBuilder';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';
import { PlatformCaptionsPanel } from './PlatformCaptionsPanel';
import { FactCheckPanel } from './FactCheckPanel';
import { ScriptEditorPanel } from './ScriptEditorPanel';
import { ChannelVarietyPanel } from './ChannelVarietyPanel';

const PLATFORM_TABS: {
  id: PlatformId;
  short: string;
  title: string;
  icon: React.ReactNode;
  accent: string;
}[] = [
  { id: 'youtube', short: 'YouTube', title: 'YouTube (16:9 / Video dài)', icon: <Youtube className="w-4 h-4 text-rose-500" />, accent: 'text-rose-400' },
  { id: 'youtube_shorts', short: 'Shorts', title: 'YouTube Shorts (9:16 dọc)', icon: <Youtube className="w-4 h-4 text-amber-400" />, accent: 'text-amber-400' },
  { id: 'tiktok', short: 'TikTok', title: 'TikTok (9:16 dọc)', icon: <span className="text-sm">🎵</span>, accent: 'text-cyan-400' },
  { id: 'facebook_reels', short: 'Reels', title: 'Facebook Reels (9:16 dọc)', icon: <span className="text-sm">📘</span>, accent: 'text-blue-400' },
];

export const ScriptAndEvalView: React.FC = () => {
  const {
    project,
    setProject,
    mutateProject,
    setSelectedSceneIndex,
    setActiveTab,
    showToast,
    setShortsModalOpen,
  } = useStudioStore();

  const [ttsBusy, setTtsBusy] = useState(false);
  const [ttsProgress, setTtsProgress] = useState('');
  const [aiEvalBusy, setAiEvalBusy] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string>('');
  const [expandingSceneId, setExpandingSceneId] = useState<string | null>(null);

  const evaluation = useMemo(() => evaluateProjectForChannels(project), [project]);
  const [platformTab, setPlatformTab] = useState<PlatformId>(
    project.aspectRatio === '9:16' ? 'tiktok' : 'youtube'
  );

  const handleSynthAll = async () => {
    setTtsBusy(true);
    setTtsProgress('Đang tạo giọng...');
    try {
      const res = await api.synthesizeProjectStream(project, true, (done, total) => {
        setTtsProgress(`Đang tạo giọng ${done}/${total}...`);
      });
      setProject(res.project, true);
      if (res.failedCount && res.failedCount > 0) {
        showToast(
          `Đã tạo ${(res.totalCount ?? 0) - res.failedCount}/${res.totalCount ?? 0} câu (${res.failedCount} câu lỗi mạng — bấm lại để tạo nốt!).`
        );
      } else {
        showToast('Đã tạo xong giọng đọc TTS & khớp thời lượng toàn bộ cảnh!');
      }
    } catch (err: any) {
      showToast(`Lỗi TTS: ${err.message}`);
    } finally {
      setTtsBusy(false);
      setTtsProgress('');
    }
  };

  const handleCreateShortCut = async () => {
    // Mở bộ cắt Shorts: chọn đoạn hay nhất, xem trước, xuất hoặc lưu thành dự án riêng
    setShortsModalOpen(true);
  };

  const handleAiDeepEval = async () => {
    setAiEvalBusy(true);
    try {
      const res = await api.evaluateProjectAi(project);
      setAiFeedback(res.feedback);
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setAiEvalBusy(false);
    }
  };

  const handleCopyEvalPrompt = async () => {
    await navigator.clipboard.writeText(buildChannelEvalPrompt(project));
    showToast('Đã copy Prompt đánh giá kịch bản! Dán sang Claude/Gemini miễn phí.');
  };

  const handleCopyExpandPrompt = async () => {
    await navigator.clipboard.writeText(buildExpandScriptPrompt(project, 45));
    showToast('Đã copy Prompt viết dài & sâu hơn cho toàn bộ kịch bản (0đ)!');
  };

  const handleExpandScene = async (sIdx: number) => {
    const sc = project.scenes[sIdx];
    const dlg = sc?.dialogues[0];
    if (!sc || !dlg) {
      showToast('Cảnh này chưa có lời thoại để viết dài thêm!');
      return;
    }
    setExpandingSceneId(sc.id);
    try {
      const res = await api.expandSceneDialogue({
        projectTitle: project.title,
        sceneTitle: sc.title,
        currentText: sc.dialogues.map((d) => d.text).join(' '),
        language: project.language,
      });
      mutateProject((d) => {
        const targetSc = d.scenes[sIdx];
        if (!targetSc || !targetSc.dialogues[0]) return;
        targetSc.dialogues[0].text = res.text;
        targetSc.dialogues[0].duration = res.estimatedDuration;
        delete targetSc.dialogues[0].audioUrl;
        delete targetSc.dialogues[0].audioHash;
        delete targetSc.dialogues[0].audioDuration;
        delete targetSc.dialogues[0].wordTimings;
        if (targetSc.dialogues.length > 1) {
          targetSc.dialogues = [targetSc.dialogues[0]];
        }
        targetSc.duration = Math.max(
          targetSc.duration,
          Number((targetSc.dialogues[0].startTime + res.estimatedDuration + 0.4).toFixed(1))
        );
      });
      showToast(`Đã viết dài & giàu chi tiết hơn cho "${sc.title}"!`);
    } catch (err: any) {
      showToast(`Lỗi AI: ${err.message}`);
    } finally {
      setExpandingSceneId(null);
    }
  };

  const handleMergeWithNextScene = (sIdx: number) => {
    if (sIdx >= project.scenes.length - 1) return;
    mutateProject((d) => {
      const cur = d.scenes[sIdx];
      const next = d.scenes[sIdx + 1];
      if (!cur || !next) return;
      const offset = cur.duration;

      for (const dlg of next.dialogues) {
        cur.dialogues.push({ ...dlg, startTime: Number((dlg.startTime + offset).toFixed(2)) });
      }
      for (const tc of next.texts) {
        cur.texts.push({ ...tc, startTime: Number((tc.startTime + offset).toFixed(2)) });
      }
      for (const prp of next.props) {
        cur.props.push({ ...prp, startTime: Number((prp.startTime + offset).toFixed(2)) });
      }
      for (const act of next.actions) {
        cur.actions.push({ ...act, startTime: Number((act.startTime + offset).toFixed(2)) });
      }
      cur.duration = Number((cur.duration + next.duration).toFixed(1));
      d.scenes.splice(sIdx + 1, 1);
    });
    showToast('Đã gộp 2 cảnh liên tiếp thành 1 khung cảnh dài hơn (Ctrl+Z để hoàn tác)!');
  };

  const handleApplyImprovement = async (imp: ChannelImprovement) => {
    if (imp.action === 'CREATE_SHORT_CUT_9_16') {
      await handleCreateShortCut();
      return;
    }
    const res = applyChannelImprovement(project, imp);
    setProject(res.project, true);
    showToast(res.summary);
  };

  const handleApplyAll = (platform: PlatformId) => {
    const res = applyAllPlatformImprovements(project, platform);
    if (res.appliedCount > 0) {
      setProject(res.project, true);
    }
    showToast(res.summary);
  };

  const renderScoreCard = (
    title: string,
    icon: React.ReactNode,
    data: typeof evaluation.youtube,
    accent: string
  ) => (
    <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm text-white">
          {icon} {title}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-2xl font-black ${accent}`}>{data.overallScore}</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-200">
            {data.verdict}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        {data.dimensions.map((d) => (
          <div key={d.key} className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">{d.label}</span>
              <span className="font-semibold text-slate-100">{d.score}/100</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  d.score >= 80
                    ? 'bg-emerald-400'
                    : d.score >= 60
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${d.score}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400">{d.feedback}</p>
          </div>
        ))}
      </div>

      {data.improvements.length > 0 && (
        <div className="pt-2 border-t border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-amber-300">
              Gợi ý tối ưu (bấm để tự sửa ngay):
            </span>
            {data.improvements.some((i) => i.action !== 'CREATE_SHORT_CUT_9_16') && (
              <button
                onClick={() => handleApplyAll(data.platform)}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[10px] font-semibold cursor-pointer"
              >
                <Zap className="w-3 h-3" /> Tối ưu tất cả
              </button>
            )}
          </div>
          {data.improvements.map((imp) => (
            <div
              key={imp.id}
              className="flex items-stretch gap-1.5 rounded-lg bg-[#0b0e14] border border-slate-800 hover:border-amber-500/50 transition overflow-hidden"
            >
              <button
                onClick={() => handleApplyImprovement(imp)}
                className="flex-1 text-left text-[11px] p-2 hover:bg-slate-800/70 text-slate-300 cursor-pointer flex items-center justify-between gap-2"
                title="Bấm để tự động áp dụng vào kịch bản (Ctrl+Z để hoàn tác)"
              >
                <span>• {imp.text}</span>
                <span className="shrink-0 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold whitespace-nowrap">
                  {imp.actionLabel}
                </span>
              </button>
              {imp.sceneId && (
                <button
                  onClick={() => {
                    const sIdx = project.scenes.findIndex((s) => s.id === imp.sceneId);
                    if (sIdx >= 0) {
                      setSelectedSceneIndex(sIdx);
                      setActiveTab('studio');
                    }
                  }}
                  title="Mở cảnh này trong Studio"
                  className="px-2 bg-slate-900/80 hover:bg-slate-800 border-l border-slate-800 text-slate-400 hover:text-white flex items-center cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0e14] p-5">
      <div className="max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Script Editor (7 cols) */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Kịch Bản & Lời Thoại Từng Cảnh</h2>
              <p className="text-xs text-slate-400">
                Chỉnh sửa nhanh lời bình cho video {project.scenes.length} cảnh (
                {Math.round(evaluation.stats.totalDurationSec)}s · {evaluation.stats.wpm} từ/phút)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleSynthAll}
                disabled={ttsBusy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Mic className="w-3.5 h-3.5" />
                {ttsBusy ? ttsProgress || 'Đang tạo giọng...' : 'Tạo toàn bộ giọng đọc TTS'}
              </button>
              <button
                onClick={handleCreateShortCut}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Scissors className="w-3.5 h-3.5" />
                Cắt Shorts 9:16 từ đoạn hay nhất
              </button>
              <button
                onClick={handleCopyExpandPrompt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs cursor-pointer"
                title="Copy prompt gửi AI viết dài & sâu hơn cho toàn bộ các cảnh"
              >
                <ClipboardCopy className="w-3.5 h-3.5 text-amber-400" /> Prompt viết dài hơn
              </button>
              <button
                onClick={() => {
                  const div = diversifyProjectBackgrounds(project);
                  setProject(div, true);
                  const uniq = new Set(div.scenes.map((s) => s.backgroundId)).size;
                  showToast(`Đã phối ${uniq} bối cảnh + ánh sáng & không khí khác nhau cho ${div.scenes.length} cảnh!`);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs font-semibold cursor-pointer"
                title="Tự động đổi bối cảnh & ánh sáng khớp nội dung để các cảnh không bị trùng nền"
              >
                <Palette className="w-3.5 h-3.5" /> Đa dạng bối cảnh
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {project.scenes.map((sc, sIdx) => (
              <div
                key={sc.id}
                className="bg-[#12161f] border border-slate-800 rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-bold text-amber-300">
                      Cảnh {sIdx + 1}
                    </span>
                    <input
                      value={sc.title}
                      onChange={(e) =>
                        mutateProject((d) => {
                          d.scenes[sIdx].title = e.target.value;
                        }, false)
                      }
                      className="bg-transparent font-semibold text-sm text-white focus:outline-none border-b border-transparent focus:border-amber-400"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                    <span>{sc.duration.toFixed(1)}s</span>
                    <button
                      onClick={() => handleExpandScene(sIdx)}
                      disabled={expandingSceneId === sc.id}
                      title="Dùng AI viết câu thoại cảnh này dài và chi tiết hơn (35–55 từ)"
                      className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      {expandingSceneId === sc.id ? 'Đang viết...' : 'Viết dài thêm'}
                    </button>
                    {sIdx < project.scenes.length - 1 && (
                      <button
                        onClick={() => handleMergeWithNextScene(sIdx)}
                        title="Gộp cảnh này với cảnh kế tiếp để khung thời gian dài hơn"
                        className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      >
                        <Merge className="w-3 h-3" /> Gộp cảnh sau
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setSelectedSceneIndex(sIdx);
                        setActiveTab('studio');
                      }}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    >
                      Mở Studio →
                    </button>
                  </div>
                </div>

                {/* Per-timeframe background / lighting / atmosphere bar */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] bg-[#0b0e14]/60 border border-slate-800/80 rounded-lg px-2.5 py-1.5">
                  <span className="text-slate-400 font-medium">Bối cảnh cảnh {sIdx + 1}:</span>
                  <select
                    value={sc.backgroundId}
                    onChange={(e) =>
                      mutateProject((d) => {
                        d.scenes[sIdx].backgroundId = e.target.value;
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
                  >
                    {BACKGROUND_CATALOG.map((bg) => (
                      <option key={bg.id} value={bg.id}>
                        {bg.name} ({bg.category})
                      </option>
                    ))}
                  </select>
                  <select
                    value={sc.timeOfDay}
                    onChange={(e) =>
                      mutateProject((d) => {
                        d.scenes[sIdx].timeOfDay = e.target.value as any;
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
                  >
                    <option value="day">☀️ Ban ngày</option>
                    <option value="sunset">🌇 Hoàng hôn</option>
                    <option value="night">🌙 Ban đêm</option>
                  </select>
                  <select
                    value={sc.atmosphere ?? 'none'}
                    onChange={(e) =>
                      mutateProject((d) => {
                        d.scenes[sIdx].atmosphere = e.target.value as AtmosphereEffect;
                      })
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
                  >
                    {ATMOSPHERE_CATALOG.map((at) => (
                      <option key={at.id} value={at.id}>
                        ✨ {at.name}
                      </option>
                    ))}
                  </select>
                </div>

                {sc.dialogues.map((dlg, dIdx) => (
                  <div
                    key={dlg.id}
                    className="flex flex-col sm:flex-row gap-2 bg-[#0b0e14] border border-slate-800 rounded-lg p-2.5"
                  >
                    <div className="sm:w-36 shrink-0 space-y-1">
                      <input
                        value={dlg.speakerName}
                        onChange={(e) =>
                          mutateProject((d) => {
                            d.scenes[sIdx].dialogues[dIdx].speakerName = e.target.value;
                          }, false)
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-medium text-purple-300"
                      />
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        {dlg.audioUrl ? (
                          <span className="text-emerald-400 flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" /> Đã có audio ({dlg.audioDuration?.toFixed(1)}s)
                          </span>
                        ) : (
                          <span>Chưa tạo TTS</span>
                        )}
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={dlg.text}
                      onChange={(e) =>
                        mutateProject((d) => {
                          d.scenes[sIdx].dialogues[dIdx].text = e.target.value;
                        }, false)
                      }
                      className="flex-1 bg-transparent text-xs text-slate-200 focus:outline-none resize-y"
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Channel-Fit Evaluator & SEO Packaging (5 cols) */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                Chấm điểm 4 nền tảng
              </h2>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={handleAiDeepEval}
                disabled={aiEvalBusy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiEvalBusy ? 'AI đang chấm...' : 'Phân tích sâu bằng AI'}
              </button>
              <button
                onClick={handleCopyEvalPrompt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" /> Copy Prompt Đánh Giá (0đ)
              </button>
            </div>
            {aiFeedback && (
              <div className="mt-2 p-3 rounded-lg bg-[#0b0e14] border border-amber-500/30 text-xs text-slate-200 whitespace-pre-wrap max-h-64 overflow-y-auto">
                {aiFeedback}
              </div>
            )}
          </div>

          {/* Platform switcher: 4 scores at a glance, details for the selected one */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="Chọn nền tảng">
            {PLATFORM_TABS.map((pt) => {
              const ev = getPlatformEvaluation(evaluation, pt.id);
              const active = platformTab === pt.id;
              return (
                <button
                  key={pt.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlatformTab(pt.id)}
                  className={`text-left rounded-xl border p-2.5 transition cursor-pointer ${
                    active ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-[#12161f] hover:border-slate-600'
                  }`}
                >
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    {pt.icon} {pt.short}
                  </div>
                  <div
                    className={`text-xl font-black ${
                      ev.overallScore >= 80 ? 'text-emerald-400' : ev.overallScore >= 60 ? 'text-amber-400' : 'text-rose-400'
                    }`}
                  >
                    {ev.overallScore}
                  </div>
                </button>
              );
            })}
          </div>

          {(() => {
            const pt = PLATFORM_TABS.find((x) => x.id === platformTab) ?? PLATFORM_TABS[0];
            return renderScoreCard(pt.title, pt.icon, getPlatformEvaluation(evaluation, pt.id), pt.accent);
          })()}

          <ScriptEditorPanel />
          <FactCheckPanel />
          <ChannelVarietyPanel />

          <PlatformCaptionsPanel />

          {/* SEO Packaging */}
          <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-white">Đóng Gói SEO & Thumbnail</h3>
            <div>
              <div className="text-slate-400 font-semibold mb-1">4 Gợi ý Tiêu đề CTR cao:</div>
              <div className="space-y-1">
                {evaluation.packaging.titleIdeas.map((t, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      navigator.clipboard.writeText(t);
                      showToast('Đã copy tiêu đề!');
                    }}
                    className="p-2 rounded bg-[#0b0e14] hover:bg-slate-800 border border-slate-800 text-slate-200 cursor-pointer flex justify-between items-center gap-2"
                  >
                    <span>{t}</span>
                    <ClipboardCopy className="w-3 h-3 text-slate-500 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="text-slate-400 font-semibold mb-1">
                Gói SEO YouTube Shorts (Tiêu đề ngắn + Video Liên Quan):
              </div>
              <div className="p-2 rounded bg-[#0b0e14] border border-slate-800 space-y-1">
                <div className="text-amber-300 font-semibold">
                  {evaluation.packaging.shortsPackaging.title}
                </div>
                <div className="text-[11px] text-sky-300">
                  {evaluation.packaging.shortsPackaging.hashtags.join(' ')}
                </div>
                <div className="text-[11px] text-slate-400">
                  Câu dẫn Video dài: "{evaluation.packaging.shortsPackaging.relatedVideoHook}"
                </div>
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-slate-400 font-semibold">Caption Facebook Reels:</span>
                <button
                  onClick={() => {
                    const fb = evaluation.packaging.facebookPackaging;
                    navigator.clipboard.writeText(`${fb.caption}

${fb.hashtags.join(' ')}`);
                    showToast('Đã copy caption Facebook Reels!');
                  }}
                  className="text-amber-400 hover:underline cursor-pointer"
                >
                  Copy caption
                </button>
              </div>
              <div className="p-2 rounded bg-[#0b0e14] border border-slate-800 space-y-1">
                <pre className="text-[11px] text-slate-200 whitespace-pre-wrap font-sans">
                  {evaluation.packaging.facebookPackaging.caption}
                </pre>
                <div className="text-[11px] text-blue-300">
                  {evaluation.packaging.facebookPackaging.hashtags.join(' ')}
                </div>
              </div>
            </div>
            <div>
              <div className="text-slate-400 font-semibold mb-1">Ý tưởng Thumbnail:</div>
              <p className="p-2 rounded bg-[#0b0e14] border border-slate-800 text-slate-300">
                {evaluation.packaging.thumbnailConcept}
              </p>
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-slate-400 font-semibold">Mô tả & Chapters YouTube:</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(evaluation.packaging.descriptionTemplate);
                    showToast('Đã copy mô tả + mốc thời gian!');
                  }}
                  className="text-amber-400 hover:underline cursor-pointer"
                >
                  Copy tất cả
                </button>
              </div>
              <pre className="p-2 rounded bg-[#0b0e14] border border-slate-800 text-[11px] text-slate-300 whitespace-pre-wrap font-sans max-h-40 overflow-y-auto">
                {evaluation.packaging.descriptionTemplate}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
