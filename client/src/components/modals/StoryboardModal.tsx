import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, Loader2, MapPin, Palette, RefreshCw, Undo2, X } from 'lucide-react';
import type { LocationEntry, MovieProject } from '@shared/types';
import { BACKGROUND_CATALOG } from '@shared/engine/backgrounds';
import { getSceneBounds, renderMovieFrame } from '@shared/engine/renderFrame';
import {
  groupScenesByLocation,
  locationContext,
  planLocations,
  scoreBackgroundsForLocation,
  setLocationBackground,
} from '@shared/director/locationBible';
import { applyLocationVariants, describeVariant } from '@shared/director/locationVariant';
import { useStudioStore } from '../../store/useStudioStore';
import { useProjectImages } from '../../utils/imageCache';
import { api } from '../../api/client';

const CONF: Record<LocationEntry['confidence'], { label: string; cls: string }> = {
  high: { label: 'Khớp tốt', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  medium: { label: 'Tạm khớp', cls: 'bg-amber-500/15 text-amber-200 border-amber-500/40' },
  low: { label: 'Chưa khớp', cls: 'bg-rose-500/15 text-rose-200 border-rose-500/40' },
};
const SOURCE: Record<LocationEntry['source'], string> = {
  match: 'máy khớp theo tên địa điểm',
  ai: 'AI viết kịch bản chọn',
  custom: 'AI vẽ riêng',
  user: 'bạn chọn',
};

type ThumbMode = 'background' | 'stage';

const Thumb: React.FC<{ project: MovieProject; sceneId: string; version: string; mode: ThumbMode }> = ({ project, sceneId, version, mode }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const imageCache = useProjectImages(project);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const idx = project.scenes.findIndex((s) => s.id === sceneId);
    const b = getSceneBounds(project)[idx];
    if (!b) return;
    // Qua hẳn hiệu ứng chuyển cảnh để không lẫn cảnh trước
    const sc = project.scenes[idx];
    const t = b.startSec + Math.min((sc.transitionDuration ?? 0.8) + 1.2, (b.endSec - b.startSec) * 0.5);
    ctx.clearRect(0, 0, c.width, c.height);
    renderMovieFrame(ctx as any, project, t, { width: c.width, height: c.height, interactive: false, imageCache, layers: mode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, sceneId, imageCache, mode]);
  const vertical = project.aspectRatio === '9:16';
  return (
    <canvas
      ref={ref}
      width={vertical ? 180 : 320}
      height={vertical ? 320 : 180}
      className={`rounded-lg border border-slate-700 shrink-0 ${vertical ? 'w-[90px] h-[160px]' : 'w-[192px] h-[108px]'}`}
    />
  );
};

export const StoryboardModal: React.FC = () => {
  const { project, mutateProject, showToast, setStoryboardModalOpen } = useStudioStore();
  const [busyKey, setBusyKey] = useState('');
  const [mode, setMode] = useState<ThumbMode>('background');
  const groups = useMemo(() => groupScenesByLocation(project), [project]);
  const unlocated = project.scenes.filter((s) => s.id !== 'brand_outro' && !s.location?.trim());
  const version = `${project.updatedAt}-${project.scenes.map((s) => s.backgroundId).join(',')}`;
  const projectText = `${project.title} ${project.scenes.map((s) => s.title).join(' ')}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busyKey && setStoryboardModalOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busyKey, setStoryboardModalOpen]);

  const entryFor = (key: string) => project.locations?.find((l) => l.key === key);

  const choose = (key: string, bgId: string) =>
    mutateProject((d) => {
      setLocationBackground(d, key, bgId);
    });

  const replan = () => {
    api.saveSnapshot(project, 'Trước khi tự khớp lại bối cảnh').catch(() => null);
    const res = planLocations(project);
    mutateProject((d) => {
      d.scenes = res.project.scenes;
      d.locations = res.locations;
    });
    showToast(res.changedScenes > 0 ? `Đã khớp lại bối cảnh — đổi ${res.changedScenes} trường đoạn.` : 'Bối cảnh đã khớp với các địa điểm.');
  };

  const draw = async (key: string) => {
    setBusyKey(key);
    try {
      const res = await api.drawLocations(project, [key]);
      mutateProject((d) => {
        d.scenes = res.project.scenes;
        d.customBackgrounds = res.project.customBackgrounds;
        d.locations = res.project.locations;
      });
      showToast('AI đã vẽ bối cảnh riêng cho địa điểm này.');
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setBusyKey('');
    }
  };

  const setSceneLocation = (sceneId: string, value: string) =>
    mutateProject((d) => {
      const sc = d.scenes.find((s) => s.id === sceneId);
      if (sc) sc.location = value.trim() || undefined;
    });

  const customBgs = Object.values(project.customBackgrounds ?? {});
  const bgName = (id: string) =>
    BACKGROUND_CATALOG.find((b) => b.id === id)?.name ?? project.customBackgrounds?.[id]?.name ?? id;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-sm text-white flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-sky-400" /> Bảng phân cảnh theo địa điểm
            </h2>
            <p className="text-slate-400 mt-0.5">
              Mỗi địa điểm trong truyện dùng một bối cảnh cho mọi trường đoạn ở đó. Đổi bối cảnh ở đây là đổi cho cả địa điểm.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex rounded-lg border border-slate-700 overflow-hidden" role="group" aria-label="Kiểu ảnh xem trước">
              {(
                [
                  ['background', 'Bối cảnh'],
                  ['stage', 'Khung hình'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`px-2.5 py-1.5 cursor-pointer ${mode === m ? 'bg-sky-500/20 text-sky-200' : 'text-slate-400 hover:bg-slate-800'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button onClick={replan} className="ui-btn ui-btn-secondary text-xs px-3" title="Khớp lại theo tên địa điểm (giữ các lựa chọn của bạn)">
              <RefreshCw className="w-4 h-4" /> Tự khớp lại
            </button>
            <button onClick={() => setStoryboardModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer" aria-label="Đóng">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-3">
          {groups.length === 0 && (
            <div className="rounded-lg border border-slate-700 p-3 text-slate-300">
              Kịch bản này chưa ghi địa điểm cho các cảnh (dự án tạo trước bản nâng cấp). Hãy ghi địa điểm cho từng cảnh ở dưới rồi bấm “Tự
              khớp lại”.
            </div>
          )}

          {groups.map((g) => {
            const entry = entryFor(g.key);
            const current = g.scenes[0].backgroundId;
            const ranked = scoreBackgroundsForLocation(project.niche, g.name, locationContext(g), projectText);
            const top = ranked.filter((r) => r.score > 0).slice(0, 6);
            const rest = ranked.filter((r) => !top.includes(r));
            const others = BACKGROUND_CATALOG.filter((b) => b.id !== 'none' && !ranked.some((r) => r.id === b.id));
            const mixed = new Set(g.scenes.map((s) => s.backgroundId)).size > 1;
            return (
              <div key={g.key} className="rounded-xl border border-slate-800 bg-[#0d1117] p-3 flex gap-3">
                <Thumb project={project} sceneId={g.scenes[0].id} version={version} mode={mode} />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-white flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-rose-400" /> {g.name}
                    </span>
                    {entry && (
                      <span className={`px-2 py-0.5 rounded border ${CONF[entry.confidence].cls}`}>
                        {CONF[entry.confidence].label} · {SOURCE[entry.source]}
                      </span>
                    )}
                    {mixed && <span className="px-2 py-0.5 rounded border border-amber-500/40 text-amber-200">Các trường đoạn đang dùng bối cảnh khác nhau</span>}
                  </div>
                  <div className="text-slate-400 truncate">
                    {g.scenes.length} trường đoạn: {g.scenes.map((s) => s.title).join(' · ')}
                  </div>
                  {entry?.variant && (
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer w-fit" title="Nơi này dùng chung bối cảnh vẽ sẵn với một địa điểm trước đó — máy thêm vật mốc & sắc màu để người xem thấy đã đổi nơi">
                      <input
                        type="checkbox"
                        checked={!entry.variantOff}
                        onChange={(e) =>
                          mutateProject((d) => {
                            const l = d.locations?.find((x) => x.key === g.key);
                            if (l) l.variantOff = !e.target.checked;
                            applyLocationVariants(d);
                          })
                        }
                      />
                      Biến thể để phân biệt nơi: <span className="text-sky-300">{describeVariant(entry.variant)}</span>
                    </label>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select value={current} onChange={(e) => choose(g.key, e.target.value)} className="ui-input text-xs py-1.5 max-w-[280px]">
                      {customBgs.length > 0 && (
                        <optgroup label="AI vẽ riêng">
                          {customBgs.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name || b.id}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {top.length > 0 && (
                        <optgroup label="Gợi ý theo địa điểm">
                          {top.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Hợp ngách">
                        {rest.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Khác">
                        {others.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    {entry?.originalBackgroundId && entry.originalBackgroundId !== current && (
                      <button
                        onClick={() => mutateProject((d) => setLocationBackground(d, g.key, entry.originalBackgroundId!, 'ai'))}
                        className="ui-btn ui-btn-ghost text-xs px-2.5"
                        title={`Về bối cảnh AI viết kịch bản chọn lúc đầu: ${bgName(entry.originalBackgroundId)}`}
                      >
                        <Undo2 className="w-4 h-4" /> Về bối cảnh gốc
                      </button>
                    )}
                    <button
                      onClick={() => draw(g.key)}
                      disabled={Boolean(busyKey)}
                      className="ui-btn ui-btn-secondary text-xs px-3 disabled:opacity-60"
                      title="AI vẽ một bối cảnh vector riêng đúng địa điểm này"
                    >
                      {busyKey === g.key ? <Loader2 className="w-4 h-4 animate-spin" /> : <Palette className="w-4 h-4 text-sky-400" />}
                      {busyKey === g.key ? 'AI đang vẽ…' : 'AI vẽ riêng'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {unlocated.length > 0 && (
            <div className="rounded-xl border border-slate-800 p-3 space-y-2">
              <div className="font-semibold text-slate-200">Cảnh chưa ghi địa điểm ({unlocated.length})</div>
              {unlocated.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <span className="text-slate-400 w-48 truncate">{s.title}</span>
                  <input
                    defaultValue=""
                    placeholder="VD: Điện Thái Hòa, Phú Xuân"
                    onBlur={(e) => e.target.value.trim() && setSceneLocation(s.id, e.target.value)}
                    className="ui-input text-xs py-1 flex-1"
                  />
                  <span className="text-slate-500 w-40 truncate">
                    {bgName(s.backgroundId)}
                  </span>
                </div>
              ))}
              <div className="text-slate-500">Các cảnh ghi cùng tên địa điểm sẽ được gom lại và dùng chung bối cảnh khi bấm “Tự khớp lại”.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

