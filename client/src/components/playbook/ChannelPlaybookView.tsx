import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Compass,
  Download,
  Flame,
  ListChecks,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ArtStyle, ContentPlanItem, NicheId } from '@shared/types';
import { NICHE_LIST } from '@shared/niches/nichePacks';
import {
  CHANNEL_SETUP_GUIDE,
  exportPlaybookMarkdown,
  HOOK_FORMULAS,
  PLATFORM_TARGET_LABELS,
  PLAYBOOK_STAGES,
  THIRTY_DAY_PLAN,
} from '@shared/playbook/channelPlaybook';
import { FORMAT_META } from '../home/HomeView';
import { useStudioStore } from '../../store/useStudioStore';

export const ChannelPlaybookView: React.FC = () => {
  const {
    channelProfile,
    updateChannelProfile,
    setActiveTab,
    setPendingCreateTopic,
    charactersLibrary,
    showToast,
  } = useStudioStore();
  const [subTab, setSubTab] = useState<'guide' | 'blueprint' | 'roadmap' | 'planner'>('planner');
  const [newIdeaTitle, setNewIdeaTitle] = useState('');
  const [newIdeaFormat, setNewIdeaFormat] = useState<ContentPlanItem['format']>('yt_short');
  const [newIdeaNiche, setNewIdeaNiche] = useState<NicheId>('history');

  if (!channelProfile) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">
        Đang tải cẩm nang xây kênh...
      </div>
    );
  }

  const completedSet = new Set(channelProfile.completedChecklistIds || []);
  const pctDone = Math.round((completedSet.size / THIRTY_DAY_PLAN.length) * 100);

  const toggleTask = (taskId: string) => {
    const next = new Set(completedSet);
    if (next.has(taskId)) next.delete(taskId);
    else next.add(taskId);
    updateChannelProfile({ completedChecklistIds: Array.from(next) });
  };

  const handleExportMd = () => {
    const md = exportPlaybookMarkdown(channelProfile);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cam-nang-xay-kenh-${channelProfile.primaryNiche}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất Cẩm nang xây kênh ra file .MD!');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0e14] p-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Banner */}
        <div className="bg-[#12161f] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-400" />
              Cẩm Nang Xây Kênh YouTube, TikTok & Facebook
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Lộ trình từ con số 0 tới khi bật kiếm tiền: chọn ngách, công thức Hook, tối ưu thuật toán & checklist 30 ngày.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportMd}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" /> Xuất Cẩm nang (.md)
            </button>
          </div>
        </div>

        {!channelProfile.beginnerPlanAppliedAt && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              <b className="text-emerald-300">Mới bắt đầu?</b> Trả lời 5 câu hỏi để hệ thống chọn ngách, nền tảng, lịch đăng và
              10 video đầu tiên cho bạn.
            </div>
            <button
              onClick={() => setActiveTab('onboarding')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <Rocket className="w-4 h-4" /> Nhận kế hoạch kênh
            </button>
          </div>
        )}

        {/* Sub-navigation */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSubTab('guide')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'guide'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#12161f] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            <Compass className="w-4 h-4" /> Cẩm Nang 5 Bước & Công Thức Hook
          </button>
          <button
            onClick={() => setSubTab('blueprint')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'blueprint'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#12161f] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            <ShieldCheck className="w-4 h-4" /> Hồ Sơ Định Vị Kênh & So Sánh 6 Ngách
          </button>
          <button
            onClick={() => setSubTab('planner')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'planner'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#12161f] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            <Calendar className="w-4 h-4" /> Lập Kênh (Email/Shorts) & Lịch Tập
          </button>
          <button
            onClick={() => setSubTab('roadmap')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'roadmap'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#12161f] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            <ListChecks className="w-4 h-4" /> Lộ Trình 30 Ngày ({pctDone}%)
          </button>
        </div>

        {/* SUB-TAB 1: 5 STAGES + HOOK FORMULAS */}
        {subTab === 'guide' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4">
              {PLAYBOOK_STAGES.map((st) => (
                <div
                  key={st.id}
                  className="bg-[#12161f] border border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black flex items-center justify-center shrink-0">
                      {st.stepNumber}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-white">{st.title}</h2>
                      <p className="text-xs text-amber-300/90 mt-0.5">{st.subtitle}</p>
                    </div>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 pl-11">
                    {st.keyPoints.map((kp, i) => (
                      <li key={i} className="leading-relaxed">
                        • {kp}
                      </li>
                    ))}
                  </ul>
                  <div className="ml-11 p-3 rounded-lg bg-[#0b0e14] border border-slate-800 space-y-1">
                    {st.proTips.map((tip, i) => (
                      <div key={i} className="text-[11px] text-emerald-300">
                        💡 <b>Mẹo thực chiến:</b> {tip}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* 5 Hook Formulas */}
            <div className="bg-[#12161f] border border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-400" /> 5 Công Thức Hook Giữ Chân 3–10 Giây Đầu
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {HOOK_FORMULAS.map((h) => (
                  <div
                    key={h.id}
                    className="p-3.5 rounded-lg bg-[#0b0e14] border border-slate-800 space-y-1.5 text-xs"
                  >
                    <div className="font-bold text-amber-300">{h.name}</div>
                    <div className="text-slate-200 font-mono text-[11px] bg-slate-900 p-2 rounded">
                      {h.template}
                    </div>
                    <div className="text-slate-400 italic">Ví dụ: "{h.example}"</div>
                    <div className="text-[10px] text-emerald-400">Hợp nhất: {h.bestFor}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 2: CHANNEL BLUEPRINT + 6 NICHE COMPARISON */}
        {subTab === 'blueprint' && (
          <div className="space-y-5">
            <div className="bg-[#12161f] border border-slate-800 rounded-xl p-5 space-y-4 text-xs">
              <h2 className="text-base font-bold text-white">Hồ Sơ Định Vị Kênh Của Bạn</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="text-slate-400">Tên kênh dự kiến</label>
                  <input
                    value={channelProfile.channelName}
                    onChange={(e) => updateChannelProfile({ channelName: e.target.value })}
                    className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-slate-400">Ngách chính</label>
                  <select
                    value={channelProfile.primaryNiche}
                    onChange={(e) =>
                      updateChannelProfile({ primaryNiche: e.target.value as NicheId })
                    }
                    className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  >
                    {NICHE_LIST.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.icon} {n.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400">Nền tảng trọng tâm</label>
                  <select
                    value={channelProfile.targetPlatform}
                    onChange={(e) =>
                      updateChannelProfile({ targetPlatform: e.target.value as any })
                    }
                    className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  >
                    {(Object.keys(PLATFORM_TARGET_LABELS) as (keyof typeof PLATFORM_TARGET_LABELS)[]).map((k) => (
                      <option key={k} value={k}>
                        {PLATFORM_TARGET_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400">Nhân vật MC đại diện kênh</label>
                  <select
                    value={channelProfile.mascotCharacterId}
                    onChange={(e) =>
                      updateChannelProfile({ mascotCharacterId: e.target.value })
                    }
                    className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  >
                    {charactersLibrary.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400">Phong cách đồ họa kênh</label>
                  <select
                    value={channelProfile.defaultArtStyle}
                    onChange={(e) =>
                      updateChannelProfile({ defaultArtStyle: e.target.value as ArtStyle })
                    }
                    className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  >
                    <option value="handdrawn">Vẽ tay viền đậm</option>
                    <option value="flat">Phẳng hiện đại</option>
                    <option value="paper">Giấy cổ sử ký</option>
                    <option value="comic">Truyện tranh</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400">Mục tiêu video / tuần</label>
                  <input
                    type="number"
                    min={1}
                    max={21}
                    value={channelProfile.weeklyGoalVideos}
                    onChange={(e) =>
                      updateChannelProfile({ weeklyGoalVideos: Number(e.target.value) })
                    }
                    className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* 6-Niche Matrix */}
            <div className="bg-[#12161f] border border-slate-800 rounded-xl p-5 overflow-x-auto">
              <h3 className="text-sm font-bold text-white mb-3">
                Bảng So Sánh Tiềm Năng 6 Lĩnh Vực
              </h3>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Lĩnh vực</th>
                    <th className="py-2 pr-3">RPM YouTube</th>
                    <th className="py-2 pr-3">Độ dễ Viral TikTok</th>
                    <th className="py-2 pr-3">Nhịp cắt chuẩn</th>
                    <th className="py-2">Hướng kiếm tiền mở rộng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {NICHE_LIST.map((n) => (
                    <tr key={n.id} className="hover:bg-slate-900/50">
                      <td className="py-2.5 pr-3 font-semibold text-white whitespace-nowrap">
                        {n.icon} {n.name}
                      </td>
                      <td className="py-2.5 pr-3 text-emerald-300">{n.youtubeRpmRating}</td>
                      <td className="py-2.5 pr-3 text-cyan-300">{n.tiktokViralRating}</td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        YT: {n.idealSceneSecYouTube}
                        <br />
                        TT: {n.idealSceneSecTikTok}
                      </td>
                      <td className="py-2.5 text-slate-400">{n.monetizationPaths.join(' · ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: 30-DAY INTERACTIVE ROADMAP */}
        {subTab === 'roadmap' && (
          <div className="space-y-4">
            <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-white">
                  Tiến độ Lộ trình 30 ngày ({completedSet.size}/{THIRTY_DAY_PLAN.length} nhiệm vụ)
                </span>
                <span className="text-emerald-400">{pctDone}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${pctDone}%` }}
                />
              </div>
            </div>

            {[1, 2, 3, 4].map((week) => (
              <div
                key={week}
                className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-2.5"
              >
                <h3 className="text-sm font-bold text-amber-300">
                  Tuần {week}:{' '}
                  {week === 1
                    ? 'Định vị & Thiết lập Xưởng sản xuất'
                    : week === 2
                      ? 'Ra mắt kênh & Thử nghiệm Hook'
                      : week === 3
                        ? 'Đọc số liệu & Đẩy video dài + Short tái chế'
                        : 'Tăng tốc đều đặn & Chuẩn hóa kiếm tiền'}
                </h3>
                <div className="space-y-2">
                  {THIRTY_DAY_PLAN.filter((t) => t.week === week).map((task) => {
                    const done = completedSet.has(task.id);
                    return (
                      <div
                        key={task.id}
                        className={`p-3 rounded-lg border flex items-start justify-between gap-3 transition ${
                          done
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : 'bg-[#0b0e14] border-slate-800'
                        }`}
                      >
                        <button
                          onClick={() => toggleTask(task.id)}
                          className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div
                              className={`text-xs font-semibold ${
                                done ? 'line-through text-slate-400' : 'text-slate-100'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{task.detail}</div>
                          </div>
                        </button>
                        {task.targetTab && (
                          <button
                            onClick={() => setActiveTab(task.targetTab!)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300 shrink-0 cursor-pointer"
                          >
                            Thực hiện <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        {/* SUB-TAB 4: EMAIL/BRAND ACCOUNT/SHORTS SETUP & CONTENT PLANNER */}
        {subTab === 'planner' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CHANNEL_SETUP_GUIDE.map((card) => (
                <div
                  key={card.id}
                  className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-white">{card.title}</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
                      {card.badge}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                    {card.bullets.map((b, i) => (
                      <li key={i}>• {b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Interactive Content Queue */}
            <div className="bg-[#12161f] border border-slate-800 rounded-xl p-5 space-y-4 text-xs">
              <div>
                <h2 className="text-base font-bold text-white">
                  Kho Ý Tưởng & Lịch Sản Xuất Kênh (Content Queue)
                </h2>
                <p className="text-slate-400 mt-0.5">
                  Lưu danh sách các tập YouTube dài, Shorts, TikTok & Facebook Reels sắp làm. Bấm "Tạo phim ngay" để mở thẳng vào trình viết AI!
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  value={newIdeaTitle}
                  onChange={(e) => setNewIdeaTitle(e.target.value)}
                  placeholder="Nhập chủ đề tập tiếp theo..."
                  className="flex-1 min-w-[220px] bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                />
                <select
                  value={newIdeaNiche}
                  onChange={(e) => setNewIdeaNiche(e.target.value as NicheId)}
                  className="bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200"
                >
                  {NICHE_LIST.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.icon} {n.shortName}
                    </option>
                  ))}
                </select>
                <select
                  value={newIdeaFormat}
                  onChange={(e) => setNewIdeaFormat(e.target.value as any)}
                  className="bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200"
                >
                  <option value="yt_short">YouTube Shorts (9:16)</option>
                  <option value="yt_long">YouTube Dài (16:9)</option>
                  <option value="tiktok">TikTok (9:16)</option>
                  <option value="fb_reel">Facebook Reels (9:16)</option>
                </select>
                <button
                  onClick={() => {
                    if (!newIdeaTitle.trim()) return;
                    const item: ContentPlanItem = {
                      id: `q_${Date.now().toString(36)}`,
                      title: newIdeaTitle.trim(),
                      niche: newIdeaNiche,
                      format: newIdeaFormat,
                      status: 'idea',
                    };
                    updateChannelProfile({
                      contentQueue: [item, ...(channelProfile.contentQueue || [])],
                    });
                    setNewIdeaTitle('');
                    showToast('Đã thêm tập mới vào Lịch Sản Xuất!');
                  }}
                  className="flex items-center gap-1 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Thêm tập
                </button>
              </div>

              <div className="space-y-2">
                {(channelProfile.contentQueue || []).length === 0 ? (
                  <div className="p-4 rounded-lg bg-[#0b0e14] border border-slate-800 text-slate-500 text-center">
                    Chưa có tập nào trong lịch. Hãy thêm vài ý tưởng YouTube Shorts & Video dài ở trên!
                  </div>
                ) : (
                  (channelProfile.contentQueue || []).map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-[#0b0e14] border border-slate-800 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-100 truncate">{item.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {FORMAT_META[item.format]?.label ?? item.format} · {NICHE_LIST.find((n) => n.id === item.niche)?.shortName ?? item.niche}
                          {item.notes ? <span className="block text-slate-500 mt-0.5">{item.notes}</span> : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={item.status}
                          onChange={(e) => {
                            const nextQ = (channelProfile.contentQueue || []).map((q) =>
                              q.id === item.id ? { ...q, status: e.target.value as any } : q
                            );
                            updateChannelProfile({ contentQueue: nextQ });
                          }}
                          className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px]"
                        >
                          <option value="idea">💡 Ý tưởng</option>
                          <option value="scripting">🎬 Đang làm</option>
                          <option value="published">✅ Đã đăng</option>
                        </select>
                        <button
                          onClick={() => {
                            setPendingCreateTopic({
                              topic: item.title,
                              niche: item.niche,
                              aspectRatio: item.format === 'yt_long' ? '16:9' : '9:16',
                            });
                            setActiveTab('create');
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> Tạo phim ngay
                        </button>
                        <button
                          onClick={() => {
                            const nextQ = (channelProfile.contentQueue || []).filter(
                              (q) => q.id !== item.id
                            );
                            updateChannelProfile({ contentQueue: nextQ });
                          }}
                          className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
