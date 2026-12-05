import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, FolderOpen, Layers, ListPlus, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import type { AspectRatio, BatchItem, NicheId } from '@shared/types';
import { NICHE_LIST, NICHE_PACKS } from '@shared/niches/nichePacks';
import { useStudioStore } from '../../store/useStudioStore';
import { api, type BatchState } from '../../api/client';

const STATUS_LABEL: Record<BatchItem['status'], { text: string; cls: string }> = {
  waiting: { text: 'Chờ', cls: 'bg-slate-700/60 text-slate-300' },
  writing: { text: 'Đang viết & dựng', cls: 'bg-violet-500/20 text-violet-200' },
  voicing: { text: 'Đang đọc', cls: 'bg-sky-500/20 text-sky-200' },
  rendering: { text: 'Đang xuất', cls: 'bg-amber-500/20 text-amber-200' },
  done: { text: 'Xong', cls: 'bg-emerald-500/20 text-emerald-200' },
  error: { text: 'Lỗi', cls: 'bg-rose-500/20 text-rose-200' },
};

const MINUTES = [
  { v: 0.75, label: '45 giây' },
  { v: 1, label: '1 phút' },
  { v: 3, label: '3 phút' },
  { v: 5, label: '5 phút' },
  { v: 8, label: '8 phút' },
];

function hasAiKey(s: ReturnType<typeof useStudioStore.getState>['aiSettings']): boolean {
  if (!s) return false;
  if (s.activeProvider === 'gemini') return Boolean(s.geminiApiKey);
  if (s.activeProvider === 'claude') return Boolean(s.claudeApiKey);
  return Boolean(s.openaiApiKey || s.openaiBaseUrl);
}

export const BatchProductionView: React.FC = () => {
  const { channelProfile, aiSettings, setSettingsModalOpen, openProjectById, setActiveTab, showToast } =
    useStudioStore();
  const [state, setState] = useState<BatchState>({ items: [], running: false });
  const [topics, setTopics] = useState('');
  const [niche, setNiche] = useState<NicheId>(channelProfile?.primaryNiche ?? 'history');
  const [aspect, setAspect] = useState<AspectRatio>('9:16');
  const [minutes, setMinutes] = useState(1);
  const [dual, setDual] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setState(await api.listBatch());
    } catch {
      /* máy chủ đang bận */
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const busy = state.running || state.items.some((i) => ['writing', 'voicing', 'rendering'].includes(i.status));
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
  }, [busy, refresh]);

  const lines = topics
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const handleAdd = async (autoStart: boolean) => {
    if (lines.length === 0) {
      showToast('Nhập mỗi dòng 1 chủ đề, hoặc lấy từ kế hoạch nội dung.');
      return;
    }
    try {
      const res = await api.addBatch(
        lines.map((topic) => ({ topic, niche, aspectRatio: aspect, targetMinutes: minutes, dualFormat: dual })),
        autoStart
      );
      setState(res);
      setTopics('');
      showToast(`Đã thêm ${lines.length} video vào hàng đợi${autoStart ? ' và bắt đầu chạy' : ''}.`);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const pullFromPlan = () => {
    const ideas = (channelProfile?.contentQueue ?? []).filter((q) => q.status === 'idea');
    if (ideas.length === 0) {
      showToast('Kế hoạch nội dung chưa có ý tưởng nào đang chờ.');
      return;
    }
    setTopics(ideas.map((i) => i.title).join('\n'));
    setNiche(ideas[0].niche);
    setAspect(ideas[0].format === 'yt_long' ? '16:9' : '9:16');
  };

  const doneCount = state.items.filter((i) => i.status === 'done').length;
  const keyOk = hasAiKey(aiSettings);

  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="ui-card p-5">
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400" /> Sản xuất hàng loạt
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
            Xếp nhiều chủ đề một lần. Máy tự chạy trọn quy trình cho từng video: AI viết kịch bản → Đạo diễn tự động dàn
            dựng → tạo giọng đọc (dựng lại khớp giọng) → gắn bộ nhận diện kênh → xuất MP4 + .srt. Video chạy lần lượt;
            tắt app giữa chừng thì lần sau bấm “Chạy” sẽ làm tiếp.
          </p>
          {!keyOk && (
            <div className="mt-3 flex flex-wrap items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs">
              <AlertTriangle className="w-4 h-4" /> Sản xuất hàng loạt cần khóa API AI (Gemini có gói miễn phí).
              <button onClick={() => setSettingsModalOpen(true)} className="underline cursor-pointer">
                Mở Cài đặt AI
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-5">
          <div className="ui-card p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-100">Thêm chủ đề (mỗi dòng 1 video)</div>
              <button onClick={pullFromPlan} className="text-sky-400 hover:underline cursor-pointer flex items-center gap-1">
                <ListPlus className="w-3.5 h-3.5" /> Lấy từ kế hoạch
              </button>
            </div>
            <textarea
              value={topics}
              onChange={(e) => setTopics(e.target.value)}
              rows={7}
              placeholder={'Vì sao nhà Trần 3 lần thắng quân Nguyên?\n5 sự thật về bạch tuộc ít ai biết\n...'}
              className="ui-input w-full font-mono leading-relaxed"
            />
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="text-slate-400">Chủ đề kênh</span>
                <select className="ui-input mt-1 w-full" value={niche} onChange={(e) => setNiche(e.target.value as NicheId)}>
                  {NICHE_LIST.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-slate-400">Khổ hình</span>
                <select
                  className="ui-input mt-1 w-full"
                  value={aspect}
                  onChange={(e) => {
                    const a = e.target.value as AspectRatio;
                    setAspect(a);
                    setMinutes(a === '9:16' ? 1 : 5);
                  }}
                >
                  <option value="9:16">Dọc 9:16 (Shorts/TikTok/Reels)</option>
                  <option value="16:9">Ngang 16:9 (YouTube)</option>
                </select>
              </label>
              <label>
                <span className="text-slate-400">Độ dài</span>
                <select className="ui-input mt-1 w-full" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                  {MINUTES.map((m) => (
                    <option key={m.v} value={m.v}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-end gap-2 pb-2 cursor-pointer">
                <input type="checkbox" checked={dual} onChange={(e) => setDual(e.target.checked)} />
                <span className="text-slate-200">Xuất thêm khổ {aspect === '9:16' ? '16:9' : '9:16'}</span>
              </label>
            </div>
            <div className="text-slate-500">
              {lines.length} chủ đề · ngách {NICHE_PACKS[niche]?.name} ·{' '}
              {channelProfile?.brandKit ? 'tự gắn logo & màn kết của kênh' : 'chưa có bộ nhận diện (tạo ở hộp Xuất video)'}
            </div>
            <div className="flex gap-2">
              <button onClick={() => handleAdd(false)} className="ui-btn ui-btn-secondary text-xs px-3">
                Thêm vào hàng đợi
              </button>
              <button onClick={() => handleAdd(true)} disabled={!keyOk} className="ui-btn ui-btn-primary text-xs px-4">
                <Play className="w-4 h-4" /> Thêm & chạy
              </button>
            </div>
          </div>

          <div className="ui-card p-4 text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-slate-100">
                Hàng đợi · {doneCount}/{state.items.length} xong
              </div>
              <div className="flex gap-2">
                {doneCount > 0 && (
                  <button onClick={async () => setState(await api.batchAction('clear-done'))} className="ui-btn ui-btn-secondary text-xs px-3">
                    Dọn mục đã xong
                  </button>
                )}
                {state.running ? (
                  <button onClick={async () => setState(await api.batchAction('stop'))} className="ui-btn ui-btn-secondary text-xs px-3">
                    <Pause className="w-4 h-4" /> Dừng sau video này
                  </button>
                ) : (
                  <button
                    onClick={async () => setState(await api.batchAction('start'))}
                    disabled={!keyOk || !state.items.some((i) => i.status === 'waiting')}
                    className="ui-btn ui-btn-primary text-xs px-3"
                  >
                    <Play className="w-4 h-4" /> Chạy
                  </button>
                )}
              </div>
            </div>

            {state.items.length === 0 ? (
              <div className="py-10 text-center text-slate-500">Chưa có video nào trong hàng đợi.</div>
            ) : (
              <ul className="space-y-2">
                {state.items.map((it) => (
                  <li key={it.id} className="p-3 rounded-lg bg-[#0b0e14] border border-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100 truncate">{it.topic}</div>
                        <div className="text-slate-500 mt-0.5">
                          {NICHE_PACKS[it.niche]?.name} · {it.aspectRatio}
                          {it.dualFormat ? ' + khổ còn lại' : ''} · {it.targetMinutes} phút
                        </div>
                      </div>
                      <span className={`ui-chip shrink-0 ${STATUS_LABEL[it.status].cls}`}>{STATUS_LABEL[it.status].text}</span>
                    </div>
                    {it.status !== 'waiting' && it.status !== 'error' && (
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${it.status === 'done' ? 'bg-emerald-400' : 'bg-amber-400'} transition-all`}
                          style={{ width: `${it.progress}%` }}
                        />
                      </div>
                    )}
                    {it.message && it.status !== 'done' && <div className="text-slate-400">{it.message}</div>}
                    {it.error && <div className="text-rose-300">{it.error}</div>}
                    <div className="flex flex-wrap gap-2">
                      {it.outputs?.map((o) => (
                        <a
                          key={o.mp4Url}
                          href={o.mp4Url}
                          download
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                        >
                          <Download className="w-3.5 h-3.5" /> MP4 {o.aspectRatio}
                        </a>
                      ))}
                      {it.projectId && (
                        <button
                          onClick={async () => {
                            await openProjectById(it.projectId!);
                            setActiveTab('studio');
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" /> Mở trong Studio
                        </button>
                      )}
                      {it.status === 'error' && (
                        <button
                          onClick={async () => setState(await api.retryBatch(it.id))}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Thử lại
                        </button>
                      )}
                      {(it.status === 'waiting' || it.status === 'error' || it.status === 'done') && (
                        <button
                          onClick={async () => setState(await api.removeBatch(it.id))}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-rose-300 cursor-pointer"
                          aria-label="Xóa khỏi hàng đợi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
