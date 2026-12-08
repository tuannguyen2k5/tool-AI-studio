import React, { useEffect, useState } from 'react';
import { History, Loader2, RotateCcw, X } from 'lucide-react';
import type { MovieProject } from '@shared/types';
import { useStudioStore } from '../../store/useStudioStore';
import { api, type SnapshotMeta } from '../../api/client';

function formatWhen(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** So bản lưu với dự án đang mở: bao nhiêu câu, bối cảnh, cảnh khác nhau */
function diffSummary(current: MovieProject, snap: MovieProject): string[] {
  const out: string[] = [];
  if (current.scenes.length !== snap.scenes.length) out.push(`${snap.scenes.length} cảnh (hiện tại ${current.scenes.length})`);
  const curLines = new Map(current.scenes.flatMap((s) => s.dialogues.map((d) => [d.id, d.text] as const)));
  let lines = 0;
  for (const s of snap.scenes) for (const d of s.dialogues) if (curLines.has(d.id) && curLines.get(d.id) !== d.text) lines++;
  if (lines) out.push(`${lines} câu lời kể khác`);
  const curBg = new Map(current.scenes.map((s) => [s.id, s.backgroundId]));
  const bgs = snap.scenes.filter((s) => curBg.has(s.id) && curBg.get(s.id) !== s.backgroundId).length;
  if (bgs) out.push(`${bgs} cảnh khác bối cảnh`);
  const curCustom = current.customBackgrounds ?? {};
  const snapCustom = snap.customBackgrounds ?? {};
  const drawn = new Set([...Object.keys(curCustom), ...Object.keys(snapCustom)]);
  const drawnDiff = [...drawn].filter((id) => JSON.stringify(curCustom[id]) !== JSON.stringify(snapCustom[id])).length;
  if (drawnDiff) out.push(`${drawnDiff} bối cảnh AI vẽ khác hình`);
  const curScene = new Map(current.scenes.map((s) => [s.id, s]));
  const look = snap.scenes.filter((s) => {
    const c = curScene.get(s.id);
    return (
      c &&
      (c.timeOfDay !== s.timeOfDay ||
        (c.atmosphere ?? 'none') !== (s.atmosphere ?? 'none') ||
        JSON.stringify(c.backgroundVariant ?? null) !== JSON.stringify(s.backgroundVariant ?? null))
    );
  }).length;
  if (look) out.push(`${look} cảnh khác thời điểm/không khí/biến thể`);
  const curDur = current.scenes.reduce((a, s) => a + s.duration, 0);
  const snapDur = snap.scenes.reduce((a, s) => a + s.duration, 0);
  if (Math.abs(curDur - snapDur) > 0.5) out.push(`dài ${snapDur.toFixed(0)}s (hiện tại ${curDur.toFixed(0)}s)`);
  const voiced = (p: MovieProject) => p.scenes.reduce((a, s) => a + s.dialogues.filter((d) => d.audioHash).length, 0);
  if (voiced(current) !== voiced(snap)) out.push(`${voiced(snap)} câu có giọng (hiện tại ${voiced(current)})`);
  return out.length ? out : ['Giống bản hiện tại'];
}

export const VersionHistoryModal: React.FC = () => {
  const { project, setProject, showToast, setHistoryModalOpen } = useStudioStore();
  const [list, setList] = useState<SnapshotMeta[] | null>(null);
  const [selected, setSelected] = useState<{ meta: SnapshotMeta; project: MovieProject } | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api
      .listSnapshots(project.id)
      .then((r) => setList(r.snapshots))
      .catch((err) => {
        setList([]);
        showToast(err.message);
      });
  }, [project.id, showToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setHistoryModalOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setHistoryModalOpen]);

  const pick = async (meta: SnapshotMeta) => {
    setBusy(meta.id);
    try {
      const r = await api.getSnapshot(project.id, meta.id);
      setSelected({ meta, project: r.project });
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setBusy('');
    }
  };

  const restore = async () => {
    if (!selected) return;
    setBusy('restore');
    try {
      // Lưu bản hiện tại trước, để khôi phục cũng hoàn tác được
      await api.saveSnapshot(project, 'Trước khi khôi phục phiên bản cũ').catch(() => null);
      setProject({ ...selected.project, id: project.id, updatedAt: new Date().toISOString() }, true);
      showToast(`Đã khôi phục bản lúc ${formatWhen(selected.meta.createdAt)}.`);
      setHistoryModalOpen(false);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-sm text-white flex items-center gap-2">
              <History className="w-4 h-4 text-amber-400" /> Lịch sử phiên bản
            </h2>
            <p className="text-slate-400 mt-0.5">
              App tự lưu một bản ngay trước mỗi thao tác AI (biên tập lời, vẽ hình, góc máy, tạo giọng). Giữ 10 bản gần nhất.
            </p>
          </div>
          <button onClick={() => setHistoryModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer" aria-label="Đóng">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-2">
          {list === null && (
            <div className="flex items-center gap-2 text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Đang tải…
            </div>
          )}
          {list?.length === 0 && (
            <div className="rounded-lg border border-slate-700 p-3 text-slate-300">
              Chưa có bản lưu nào. Bản đầu tiên sẽ được tạo khi bạn dùng một thao tác AI cho dự án này.
            </div>
          )}
          {list?.map((m) => {
            const active = selected?.meta.id === m.id;
            return (
              <div key={m.id} className={`rounded-xl border p-3 ${active ? 'border-amber-500/60 bg-amber-500/5' : 'border-slate-800 bg-[#0d1117]'}`}>
                <button onClick={() => pick(m)} className="w-full text-left cursor-pointer flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold text-slate-100 truncate">{m.label}</span>
                    <span className="block text-slate-500 tabular-nums">
                      {formatWhen(m.createdAt)} · {m.sceneCount} cảnh · {Math.round(m.durationSec)}s
                    </span>
                  </span>
                  {busy === m.id ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" /> : <span className="text-sky-300 shrink-0">Xem khác gì</span>}
                </button>
                {active && selected && (
                  <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-3">
                    <ul className="text-slate-300 list-disc pl-4">
                      {diffSummary(project, selected.project).map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                    <button onClick={restore} disabled={busy === 'restore'} className="ui-btn ui-btn-primary text-xs px-3 shrink-0 disabled:opacity-60">
                      <RotateCcw className="w-4 h-4" /> Khôi phục bản này
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
