import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FolderPlus, Loader2, Plus, Scissors, Video, X } from 'lucide-react';
import type { ExportJobState, MovieProject } from '@shared/types';
import { renderMovieFrame } from '@shared/engine/renderFrame';
import {
  buildShortProject,
  makeClipFromScenes,
  suggestShortClips,
  type ShortClip,
} from '@shared/shorts/shortsCutter';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';
import { isRunningJob, JobCard } from './ExportModal';

const LENGTHS = {
  short: { label: 'Ngắn 20–45 giây', minSec: 20, maxSec: 45 },
  standard: { label: 'Chuẩn 30–60 giây', minSec: 30, maxSec: 60 },
  long: { label: 'Dài 45–90 giây', minSec: 45, maxSec: 90 },
} as const;
type LengthKey = keyof typeof LENGTHS;

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

const ClipThumb: React.FC<{ short: MovieProject }> = ({ short }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    // Khung lúc tiêu đề móc đã hiện rõ
    renderMovieFrame(ctx as any, short, 1.2, { width: c.width, height: c.height, interactive: false });
  }, [short]);
  return <canvas ref={ref} width={135} height={240} className="rounded-lg border border-slate-700 shrink-0 w-[90px] h-[160px]" />;
};

export const ShortsModal: React.FC = () => {
  const { shortsModalOpen, setShortsModalOpen, project, showToast, refreshProjectsList, openProjectById, setActiveTab } =
    useStudioStore();
  const [length, setLength] = useState<LengthKey>('standard');
  const [custom, setCustom] = useState<ShortClip[]>([]);
  const [headlines, setHeadlines] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [jobs, setJobs] = useState<ExportJobState[]>([]);
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(0);
  const [cta, setCta] = useState('Xem bản đầy đủ trên kênh!');

  const suggestions = useMemo(
    () => (shortsModalOpen ? suggestShortClips(project, { maxClips: 3, ...LENGTHS[length] }) : []),
    [shortsModalOpen, project, length]
  );
  const clips = [...suggestions, ...custom];

  useEffect(() => {
    if (!shortsModalOpen) return;
    setSelected(Object.fromEntries(suggestions.map((c) => [c.id, true])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestions]);

  useEffect(() => {
    if (!shortsModalOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !jobs.some(isRunningJob) && setShortsModalOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortsModalOpen, jobs, setShortsModalOpen]);

  const shorts = useMemo(() => {
    const map: Record<string, MovieProject> = {};
    clips.forEach((c, i) => {
      map[c.id] = buildShortProject(project, { ...c, headline: headlines[c.id] ?? c.headline }, i + 1, { ctaText: cta });
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, suggestions, custom, headlines, cta]);

  if (!shortsModalOpen) return null;

  const totalSec = project.scenes.reduce((a, s) => a + s.duration, 0);
  const missingVoice = project.scenes.some((s) => s.dialogues.some((d) => d.text.trim() && !d.audioUrl));
  const anyRunning = jobs.some(isRunningJob);
  const chosen = clips.filter((c) => selected[c.id]);

  const watchJob = (initial: ExportJobState) => {
    setJobs((prev) => [...prev, initial]);
    const es = new EventSource(`/api/export/events/${initial.id}`);
    es.onmessage = (ev) => {
      const next: ExportJobState = JSON.parse(ev.data);
      setJobs((prev) => prev.map((j) => (j.id === next.id ? next : j)));
      if (['done', 'error', 'cancelled'].includes(next.status)) es.close();
    };
    es.onerror = () => es.close();
  };

  const exportChosen = async () => {
    if (chosen.length === 0) return showToast('Hãy chọn ít nhất 1 đoạn.');
    setJobs([]);
    try {
      for (const c of chosen) {
        const res = await api.startExport(shorts[c.id], { resolution: '1080p', fps: 30, burnSubtitles: true });
        watchJob({ ...res.job, currentSceneTitle: shorts[c.id].title });
      }
      showToast(`Đang xuất ${chosen.length} Shorts — lần lượt từng video.`);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const saveAsProject = async (c: ShortClip) => {
    try {
      const short = { ...shorts[c.id], id: `${shorts[c.id].id}-${Date.now().toString(36)}` };
      const res = await api.createProject(short);
      await refreshProjectsList();
      showToast(`Đã lưu "${res.project.title}" thành dự án riêng — mở để chỉnh trên Studio.`);
      return res.project.id;
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const openAsProject = async (c: ShortClip) => {
    const id = await saveAsProject(c);
    if (!id) return;
    await openProjectById(id);
    setActiveTab('studio');
    setShortsModalOpen(false);
  };

  const addCustom = () => {
    const clip = makeClipFromScenes(project, from, to);
    if (!clip) return;
    if (clip.duration > 175) return showToast('Đoạn này dài quá 3 phút — Shorts tối đa 3 phút.');
    const id = `${clip.id}_${Date.now().toString(36)}`;
    setCustom((prev) => [...prev, { ...clip, id }]);
    setSelected((prev) => ({ ...prev, [id]: true }));
  };

  const close = () => {
    if (anyRunning) return;
    setShortsModalOpen(false);
    setJobs([]);
    setCustom([]);
    setHeadlines({});
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Scissors className="w-4 h-4 text-emerald-400" /> Cắt Shorts từ video dài
          </div>
          <button onClick={close} aria-label="Đóng" className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <p className="text-slate-400 leading-relaxed">
            Máy đọc kịch bản và chọn các đoạn có <b className="text-slate-200">câu mở mạnh, tiết lộ, con số, bước ngoặt</b>.
            Mỗi đoạn thành 1 Shorts dọc 9:16 có tiêu đề móc ở đầu, phụ đề nảy chữ và màn kết mời xem bản đầy đủ. Cắt theo
            ranh giới cảnh nên giọng đọc không bị cụt.
          </p>
          {missingVoice && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 px-3 py-2">
              Phim chưa có giọng đọc cho mọi câu — Shorts sẽ bị câm ở các câu đó. Hãy tạo giọng (Kịch bản & Chấm điểm) trước khi xuất.
            </div>
          )}
          {totalSec < 75 && (
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-200 px-3 py-2">
              Video này chỉ dài {Math.round(totalSec)} giây — có thể xuất thẳng bản 9:16 trong "Xuất video" thay vì cắt.
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-slate-400">Độ dài mỗi Shorts</span>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value as LengthKey)}
                className="ui-input mt-1 w-full"
              >
                {(Object.keys(LENGTHS) as LengthKey[]).map((k) => (
                  <option key={k} value={k}>
                    {LENGTHS[k].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-slate-400">Câu mời ở màn kết</span>
              <input value={cta} onChange={(e) => setCta(e.target.value)} className="ui-input mt-1 w-full" />
            </label>
          </div>

          <div className="space-y-2">
            {clips.length === 0 && <div className="text-slate-500">Chưa tìm được đoạn phù hợp — thử độ dài khác hoặc tự chọn bên dưới.</div>}
            {clips.map((c, i) => (
              <div
                key={c.id}
                className={`rounded-xl border p-3 flex gap-3 ${
                  selected[c.id] ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-slate-800 bg-[#0b0e14]'
                }`}
              >
                {shorts[c.id] && <ClipThumb short={shorts[c.id]} />}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 font-semibold text-slate-100 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selected[c.id])}
                        onChange={(e) => setSelected((p) => ({ ...p, [c.id]: e.target.checked }))}
                      />
                      Shorts {i + 1} · {fmt(c.startSec)}–{fmt(c.endSec)} · {Math.round(c.duration)} giây
                    </label>
                    <span className="text-slate-500 shrink-0">{c.sceneIds.length} cảnh</span>
                  </div>
                  <input
                    value={headlines[c.id] ?? c.headline}
                    onChange={(e) => setHeadlines((p) => ({ ...p, [c.id]: e.target.value.toUpperCase() }))}
                    className="ui-input w-full font-bold"
                    aria-label="Tiêu đề móc"
                  />
                  <div className="text-slate-400 italic truncate" title={c.hookLine}>
                    “{c.hookLine}”
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {c.reasons.map((r) => (
                      <span key={r} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {r}
                      </span>
                    ))}
                    <span className="flex-1" />
                    <button onClick={() => saveAsProject(c)} className="ui-btn ui-btn-secondary text-[11px] px-2 py-1">
                      <FolderPlus className="w-3.5 h-3.5" /> Lưu dự án
                    </button>
                    <button onClick={() => openAsProject(c)} className="ui-btn ui-btn-secondary text-[11px] px-2 py-1">
                      Mở để chỉnh
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0e14] p-3 flex flex-wrap items-end gap-2">
            <div className="text-slate-300 font-semibold w-full">Tự chọn đoạn</div>
            {[
              ['Từ cảnh', from, setFrom] as const,
              ['Đến cảnh', to, setTo] as const,
            ].map(([label, val, set]) => (
              <label key={label} className="flex-1 min-w-[160px]">
                <span className="text-slate-400">{label}</span>
                <select value={val} onChange={(e) => set(Number(e.target.value))} className="ui-input mt-1 w-full">
                  {project.scenes.map((s, idx) => (
                    <option key={s.id} value={idx}>
                      {idx + 1}. {s.title} ({Math.round(s.duration)}s)
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button onClick={addCustom} className="ui-btn ui-btn-secondary text-xs px-3">
              <Plus className="w-4 h-4" /> Thêm đoạn
            </button>
          </div>

          {jobs.length > 0 && (
            <div className="space-y-2">
              {jobs.map((j) => (
                <JobCard key={j.id} job={j} />
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between gap-2">
          <div className="text-slate-500">
            Đã chọn {chosen.length} đoạn · 1080×1920 · phụ đề nảy chữ
          </div>
          <button onClick={exportChosen} disabled={anyRunning || chosen.length === 0} className="ui-btn ui-btn-primary text-xs px-4 disabled:opacity-60">
            {anyRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
            {anyRunning ? 'Đang xuất…' : `Xuất ${chosen.length} Shorts`}
          </button>
        </div>
      </div>
    </div>
  );
};
