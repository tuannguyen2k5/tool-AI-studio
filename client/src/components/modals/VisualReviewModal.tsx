import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Check, ClipboardCopy, Download, Eye, Loader2, Palette, Wand2, X } from 'lucide-react';
import type { MovieProject, VisualReviewFrame, VisualReviewIssue, VisualReviewReport } from '@shared/types';
import { getSceneBounds, renderMovieFrame } from '@shared/engine/renderFrame';
import {
  applyVisualFixes,
  AUTO_FIXABLE,
  describeFix,
  isFrameCurrent,
  ISSUE_LABELS,
  pickReviewFrames,
  type ReviewKind,
} from '@shared/review/visualReview';
import { pickMotionStrips } from '@shared/review/motionReview';
import { applyMotionFixes, findMotionIssues, MOTION_LABELS } from '@shared/review/motionCheck';
import { useStudioStore } from '../../store/useStudioStore';
import { useProjectImages } from '../../utils/imageCache';
import { api } from '../../api/client';

const SEVERITY: Record<VisualReviewIssue['severity'], { label: string; cls: string }> = {
  high: { label: 'Nặng', cls: 'bg-rose-500/15 text-rose-200 border-rose-500/40' },
  medium: { label: 'Vừa', cls: 'bg-amber-500/15 text-amber-200 border-amber-500/40' },
  low: { label: 'Nhẹ', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/40' },
};

const scoreCls = (s: number) => (s >= 8 ? 'text-emerald-300' : s >= 6 ? 'text-amber-300' : 'text-rose-300');

const Thumb: React.FC<{ project: MovieProject; sceneId: string; localT: number; small?: boolean }> = ({ project, sceneId, localT, small }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const imageCache = useProjectImages(project);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    const idx = project.scenes.findIndex((s) => s.id === sceneId);
    const b = getSceneBounds(project)[idx];
    if (!c || !ctx || !b) return;
    renderMovieFrame(ctx as any, project, b.startSec + localT, { width: c.width, height: c.height, interactive: false, imageCache });
  }, [project, sceneId, localT, imageCache]);
  const vertical = project.aspectRatio === '9:16';
  const cls = small
    ? vertical
      ? 'w-[54px] h-[96px]'
      : 'w-[112px] h-[63px]'
    : vertical
      ? 'w-[108px] h-[192px]'
      : 'w-[224px] h-[126px]';
  return (
    <canvas
      ref={ref}
      width={vertical ? 216 : 384}
      height={vertical ? 384 : 216}
      className={`rounded-md border border-slate-700 ${cls}`}
    />
  );
};

/** Ảnh khung (soát hình) hoặc dải 4 khung (soát chuyển động) */
const FrameVisual: React.FC<{ project: MovieProject; frame: VisualReviewFrame; onClick: () => void }> = ({ project, frame, onClick }) => (
  <button onClick={onClick} title="Mở đúng chỗ này trong Studio" className="shrink-0 cursor-pointer hover:opacity-90">
    {frame.kind === 'motion' && frame.times?.length ? (
      <span className={`grid gap-1 ${project.aspectRatio === '9:16' ? 'grid-cols-4' : 'grid-cols-2'}`}>
        {frame.times.map((t, i) => (
          <span key={i} className="relative">
            <Thumb project={project} sceneId={frame.sceneId} localT={t} small />
            <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/70 text-[9px] text-white">{i + 1}</span>
          </span>
        ))}
      </span>
    ) : (
      <Thumb project={project} sceneId={frame.sceneId} localT={frame.localT} />
    )}
  </button>
);

type Tab = ReviewKind;

export const VisualReviewModal: React.FC = () => {
  const { project, mutateProject, setProject, showToast, setVisualReviewModalOpen, setCurrentTime, setActiveTab } = useStudioStore();
  const [tab, setTab] = useState<Tab>('frame');
  const [mode, setMode] = useState<'api' | 'paste'>('api');
  const [busy, setBusy] = useState<string>('');
  const [sheets, setSheets] = useState<{ prompt: string; sheets: string[]; tab: Tab } | null>(null);
  const [raw, setRaw] = useState('');
  const [copied, setCopied] = useState(false);

  const report = tab === 'motion' ? project.motionReview : project.visualReview;
  const frameCount = useMemo(() => pickReviewFrames(project).length, [project]);
  const stripCount = useMemo(() => pickMotionStrips(project).length, [project]);
  const ruleIssues = useMemo(() => findMotionIssues(project), [project]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && setVisualReviewModalOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, setVisualReviewModalOpen]);

  const saveReport = (r: VisualReviewReport) =>
    mutateProject((d) => {
      if (tab === 'motion') d.motionReview = r;
      else d.visualReview = r;
    });

  const unit = tab === 'motion' ? 'đoạn chuyển động' : 'khung';

  const runApi = async () => {
    setBusy('review');
    try {
      const r = tab === 'motion' ? await api.motionReview(project) : await api.visualReview(project);
      saveReport(r.report);
      showToast(`AI đã soát ${r.report.frames.length} ${unit} — điểm ${r.report.overall}/10.`);
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setBusy('');
    }
  };

  const getSheets = async () => {
    setBusy('sheets');
    try {
      const r = tab === 'motion' ? await api.motionReviewSheets(project) : await api.visualReviewSheets(project);
      setSheets({ prompt: r.prompt, sheets: r.sheets, tab });
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setBusy('');
    }
  };

  const parsePaste = async () => {
    setBusy('parse');
    try {
      const r = tab === 'motion' ? await api.motionReview(project, raw) : await api.visualReview(project, raw);
      saveReport(r.report);
      setRaw('');
      showToast(`Đã đọc nhận xét ${r.report.frames.length} ${unit}.`);
    } catch (err: any) {
      showToast(`Chưa đọc được kết quả: ${err.message}`);
    } finally {
      setBusy('');
    }
  };

  const fix = async (issueIds?: string[]) => {
    setBusy(issueIds?.[0] ?? 'fix');
    try {
      await api.saveSnapshot(project, tab === 'motion' ? 'Trước khi làm mượt chuyển động' : 'Trước khi áp bản sửa của AI soát hình').catch(() => null);
      const res = applyVisualFixes(project, issueIds, tab);
      let next = res.project;
      let drawn = 0;
      for (const key of res.redrawLocationKeys) {
        try {
          const r = await api.drawLocations(next, [key]);
          next = { ...next, scenes: r.project.scenes, customBackgrounds: r.project.customBackgrounds, locations: r.project.locations };
          drawn++;
          next.visualReview?.frames.forEach((f) =>
            f.issues.forEach((it) => {
              if (it.fix?.action === 'redraw_background' && (!issueIds || issueIds.includes(it.id))) it.applied = true;
            })
          );
        } catch (err: any) {
          showToast(`AI chưa vẽ lại được bối cảnh: ${err.message}`);
        }
      }
      setProject({ ...next, updatedAt: new Date().toISOString() }, true);
      const n = res.applied + drawn;
      showToast(n > 0 ? `Đã sửa ${n} lỗi. Bấm "Soát lại" để AI xem lại.` : 'Không có lỗi nào áp được (cảnh đã đổi sau lần soát?).');
    } finally {
      setBusy('');
    }
  };

  const fixRules = async (ids?: string[]) => {
    setBusy(ids?.[0] ?? 'rules');
    try {
      await api.saveSnapshot(project, 'Trước khi làm mượt chuyển động').catch(() => null);
      const res = applyMotionFixes(project, ids);
      setProject({ ...res.project, updatedAt: new Date().toISOString() }, true);
      showToast(res.fixed > 0 ? `Đã làm mượt ${res.fixed} chỗ.` : 'Không còn gì để sửa.');
    } finally {
      setBusy('');
    }
  };

  const dismiss = (id: string) =>
    mutateProject((d) => {
      const r = tab === 'motion' ? d.motionReview : d.visualReview;
      r?.frames.forEach((f) => f.issues.forEach((it) => it.id === id && (it.dismissed = true)));
    });

  const jumpTo = (sceneId: string, localT: number) => {
    const idx = project.scenes.findIndex((s) => s.id === sceneId);
    const b = getSceneBounds(project)[idx];
    if (!b) return;
    setActiveTab('studio');
    setCurrentTime(b.startSec + localT);
    setVisualReviewModalOpen(false);
  };

  const pending = (report?.frames ?? []).flatMap((f) =>
    isFrameCurrent(project, f) ? f.issues.filter((i) => !i.applied && !i.dismissed && (AUTO_FIXABLE(i.fix) || i.fix?.action === 'redraw_background')) : []
  );
  const stale = (report?.frames ?? []).filter((f) => !isFrameCurrent(project, f)).length;
  const sorted = [...(report?.frames ?? [])].sort((a, b) => a.score - b.score || a.ref.localeCompare(b.ref, undefined, { numeric: true }));
  const count = tab === 'motion' ? stripCount : frameCount;
  const shownSheets = sheets && sheets.tab === tab ? sheets : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-white flex items-center gap-2">
              <Eye className="w-4 h-4 text-teal-400" /> AI soát hình
            </h2>
            <p className="text-slate-400 mt-0.5">
              {tab === 'motion'
                ? `Lỗi chỉ lộ ra khi phim chạy: chữ/đạo cụ chớp nhoáng, máy zoom/lia gắt, nhân vật trượt hoặc lướt quá nhanh. Máy tự bắt bằng luật (miễn phí), AI xem thêm ${stripCount} dải 4 khung liên tiếp.`
                : `AI xem ${frameCount} khung hình chính (mỗi góc máy một khung) và chỉ ra lỗi: bối cảnh lệch lời kể, chữ che mặt, đạo cụ sai thời đại, góc máy cắt mất người… kèm cách sửa.`}
            </p>
          </div>
          <button onClick={() => setVisualReviewModalOpen(false)} disabled={Boolean(busy)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer" aria-label="Đóng">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 flex gap-1 border-b border-slate-800" role="tablist">
          {(
            [
              ['frame', 'Khung hình', <Eye key="i" className="w-3.5 h-3.5" />, project.visualReview?.overall],
              ['motion', 'Chuyển động', <Activity key="i" className="w-3.5 h-3.5" />, ruleIssues.length || undefined],
            ] as const
          ).map(([id, label, icon, badge]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3 py-2 -mb-px border-b-2 cursor-pointer ${
                tab === id ? 'border-teal-400 text-teal-200 font-semibold' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {icon} {label}
              {badge !== undefined && (
                <span className={`ui-chip ${id === 'motion' ? 'bg-amber-500/15 border-amber-500/40 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300'}`}>
                  {id === 'motion' ? `${badge} lỗi` : `${badge}/10`}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {tab === 'motion' && (
            <div className="rounded-xl border border-slate-800 bg-[#0d1117] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-slate-200 font-semibold">Kiểm tra nhanh bằng luật · miễn phí, không cần AI</div>
                {ruleIssues.length > 0 ? (
                  <button onClick={() => fixRules()} disabled={Boolean(busy)} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
                    {busy === 'rules' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} Làm mượt {ruleIssues.length} chỗ
                  </button>
                ) : (
                  <span className="text-emerald-300">✓ Không thấy lỗi chuyển động nào</span>
                )}
              </div>
              {ruleIssues.length > 0 && (
                <ul className="space-y-1 max-h-56 overflow-y-auto">
                  {ruleIssues.map((m) => (
                    <li key={m.id} className="flex items-center gap-2 rounded-lg border border-slate-800 px-2 py-1.5">
                      <span className={`px-1.5 py-0.5 rounded border shrink-0 ${m.severity === 'warning' ? SEVERITY.medium.cls : SEVERITY.low.cls}`}>
                        {MOTION_LABELS[m.kind]}
                      </span>
                      <button onClick={() => jumpTo(m.sceneId, m.at)} className="flex-1 min-w-0 text-left text-slate-300 hover:text-white truncate cursor-pointer" title={m.message}>
                        Cảnh {m.sceneIndex + 1} · {m.message}
                      </button>
                      <button onClick={() => fixRules([m.id])} disabled={Boolean(busy)} className="ui-btn ui-btn-ghost text-xs px-2 shrink-0 disabled:opacity-60">
                        {busy === m.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-teal-400" />} Sửa
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-700 overflow-hidden" role="group" aria-label="Cách soát">
              {(
                [
                  ['api', 'Dùng AI đã cài'],
                  ['paste', 'Dán miễn phí'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`px-3 py-1.5 cursor-pointer ${mode === m ? 'bg-teal-500/20 text-teal-200' : 'text-slate-400 hover:bg-slate-800'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {mode === 'api' ? (
              <button onClick={runApi} disabled={Boolean(busy) || count === 0} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
                {busy === 'review' ? <Loader2 className="w-4 h-4 animate-spin" /> : tab === 'motion' ? <Activity className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {busy === 'review'
                  ? `AI đang xem ${count} ${unit}… (30–90 giây)`
                  : report
                    ? 'Soát lại'
                    : tab === 'motion'
                      ? 'AI soát chuyển động'
                      : 'Soát hình'}
              </button>
            ) : (
              <button onClick={getSheets} disabled={Boolean(busy) || count === 0} className="ui-btn ui-btn-secondary text-xs px-3 disabled:opacity-60">
                {busy === 'sheets' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Lấy ảnh & prompt
              </button>
            )}
            <span className="text-slate-500">
              {count === 0 ? `Chưa có ${unit} nào để soát.` : 'Cần model nhìn được ảnh (Gemini Flash, Claude, GPT-4o…).'}
            </span>
          </div>

          {mode === 'paste' && shownSheets && (
            <div className="rounded-xl border border-slate-800 p-3 space-y-2">
              <div className="text-slate-300">
                1. Tải {shownSheets.sheets.length} ảnh · 2. Chép prompt · 3. Dán cả ảnh lẫn prompt vào ChatGPT/Gemini/Claude · 4. Dán JSON trả về xuống dưới.
              </div>
              <div className="flex flex-wrap gap-2">
                {shownSheets.sheets.map((src, i) => (
                  <a key={i} href={src} download={`${tab === 'motion' ? 'soat-chuyen-dong' : 'soat-hinh'}-${i + 1}.${src.startsWith('data:image/png') ? 'png' : 'jpg'}`} className="ui-btn ui-btn-ghost text-xs px-2.5">
                    <Download className="w-3.5 h-3.5" /> Ảnh {i + 1}
                  </a>
                ))}
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(shownSheets.prompt).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    });
                  }}
                  className="ui-btn ui-btn-ghost text-xs px-2.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />} {copied ? 'Đã chép' : 'Chép prompt'}
                </button>
              </div>
              <textarea
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder='Dán JSON AI trả về: {"summary": …, "frames": [ … ]}'
                className="ui-input w-full h-24 font-mono text-[11px]"
              />
              <button onClick={parsePaste} disabled={!raw.trim() || Boolean(busy)} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
                {busy === 'parse' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Đọc kết quả
              </button>
            </div>
          )}

          {report && (
            <>
              <div className="rounded-xl border border-slate-800 bg-[#0d1117] p-3 flex flex-wrap items-center gap-4">
                <div className="text-center">
                  <div className={`text-2xl font-bold tabular-nums ${scoreCls(report.overall)}`}>{report.overall}</div>
                  <div className="text-slate-500">{tab === 'motion' ? 'điểm chuyển động' : 'điểm hình'} /10</div>
                </div>
                <div className="flex-1 min-w-[240px] text-slate-300">
                  {report.summary}
                  {stale > 0 && <div className="text-amber-300 mt-1">{stale} {unit} đã sửa sau lần soát — bấm “Soát lại” để AI xem lại.</div>}
                </div>
                {pending.length > 0 && (
                  <button onClick={() => fix()} disabled={Boolean(busy)} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
                    {busy === 'fix' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} Sửa tự động {pending.length} lỗi
                  </button>
                )}
              </div>

              {sorted.map((f) => {
                const current = isFrameCurrent(project, f);
                return (
                  <div key={f.ref} className={`rounded-xl border p-3 flex flex-col sm:flex-row gap-3 ${current ? 'border-slate-800 bg-[#0d1117]' : 'border-slate-800/60 opacity-60'}`}>
                    <FrameVisual project={project} frame={f} onClick={() => jumpTo(f.sceneId, f.localT)} />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-bold text-sm tabular-nums ${scoreCls(f.score)}`}>{f.score}/10</span>
                        <span className="text-slate-200 font-semibold truncate">
                          {f.ref} · {f.label}
                        </span>
                        {!current && <span className="px-2 py-0.5 rounded border border-slate-600 text-slate-400">đã sửa cảnh</span>}
                      </div>
                      {f.comment && <div className="text-slate-400">{f.comment}</div>}
                      {f.issues.map((it) => (
                        <div key={it.id} className={`rounded-lg border border-slate-800 p-2 ${it.applied || it.dismissed ? 'opacity-50' : ''}`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded border ${SEVERITY[it.severity].cls}`}>{SEVERITY[it.severity].label}</span>
                            <span className="text-slate-300 font-semibold">{ISSUE_LABELS[it.type]}</span>
                            {it.applied && <span className="text-emerald-300">✓ đã sửa</span>}
                            {it.dismissed && <span className="text-slate-400">đã bỏ qua</span>}
                          </div>
                          <div className="text-slate-300 mt-1">{it.detail}</div>
                          {!it.applied && !it.dismissed && current && (
                            <div className="flex flex-wrap items-center gap-2 mt-1.5">
                              {it.fix && (
                                <button onClick={() => fix([it.id])} disabled={Boolean(busy)} className="ui-btn ui-btn-secondary text-xs px-2.5 disabled:opacity-60">
                                  {busy === it.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : it.fix.action === 'redraw_background' ? (
                                    <Palette className="w-3.5 h-3.5 text-sky-400" />
                                  ) : (
                                    <Wand2 className="w-3.5 h-3.5 text-teal-400" />
                                  )}
                                  {describeFix(it.fix, project)}
                                </button>
                              )}
                              <button onClick={() => dismiss(it.id)} className="ui-btn ui-btn-ghost text-xs px-2.5">
                                Bỏ qua
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                      {f.issues.length === 0 && <div className="text-emerald-300/80">Không thấy lỗi.</div>}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
