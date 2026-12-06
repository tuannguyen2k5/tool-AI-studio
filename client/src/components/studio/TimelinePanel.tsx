import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Magnet,
  Plus,
  Redo2,
  Scissors,
  Shuffle,
  Trash2,
  Undo2,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { AtmosphereEffect, CustomBackgroundSpec, DialogueClip, TransitionType } from '@shared/types';
import { getProjectDuration, getSceneBounds } from '@shared/engine/timeline';
import { drawBackground } from '@shared/engine/backgrounds';
import {
  AUTO_MIX_TRANSITIONS,
  getTransitionMeta,
  TRANSITION_CATALOG,
} from '@shared/engine/transitions';
import { useShallow } from 'zustand/react/shallow';
import { useStudioStore } from '../../store/useStudioStore';

const SceneThumb = React.memo<{
  bgId: string;
  timeOfDay?: 'day' | 'sunset' | 'night';
  atmosphere?: AtmosphereEffect;
  customBackgrounds?: Record<string, CustomBackgroundSpec>;
}>(({ bgId, timeOfDay = 'day', atmosphere = 'none', customBackgrounds }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    drawBackground(
      ctx as any,
      bgId,
      c.width,
      c.height,
      0.5,
      timeOfDay,
      'handdrawn',
      atmosphere,
      customBackgrounds
    );
  }, [bgId, timeOfDay, atmosphere, customBackgrounds]);
  return (
    <canvas
      ref={ref}
      width={64}
      height={36}
      className="w-10 h-6 rounded object-cover border border-black/40 shrink-0"
    />
  );
});

function buildWaveformBars(dlg: DialogueClip): number[] {
  const timings = dlg.wordTimings;
  const bars = 24;
  if (!timings || timings.length === 0) {
    return Array.from({ length: bars }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 1.15 + dlg.text.length)));
  }
  const dur = Math.max(0.4, dlg.audioDuration || dlg.duration || 2);
  const out: number[] = [];
  for (let i = 0; i < bars; i++) {
    const t = ((i + 0.5) / bars) * dur;
    const hit = timings.find((w) => t >= w.startSec && t <= w.endSec);
    out.push(hit ? 0.45 + 0.5 * Math.abs(Math.sin(i * 1.7 + hit.word.length)) : 0.14);
  }
  return out;
}

export const TimelinePanel: React.FC = () => {
  const trackContainerRef = useRef<HTMLDivElement | null>(null);
  const [dragSceneIdx, setDragSceneIdx] = useState<number | null>(null);
  const [transitionPicker, setTransitionPicker] = useState<{
    sceneIdx: number;
    leftPx: number;
    topPx: number;
  } | null>(null);
  const {
    project,
    currentTimeSec,
    isPlaying,
    timelineZoom,
    snapEnabled,
    selection,
    selectedSceneIndex,
    past,
    future,
    setCurrentTime,
    setSelectedSceneIndex,
    setTimelineZoom,
    toggleSnap,
    setSelection,
    splitAtPlayhead,
    duplicateSelectedOrScene,
    deleteSelected,
    addEmptyScene,
    undo,
    redo,
    mutateProject,
    commitHistorySnapshot,
    reorderScene,
    showToast,
  } = useStudioStore(
    useShallow((s) => ({
      project: s.project,
      currentTimeSec: s.currentTimeSec,
      isPlaying: s.isPlaying,
      timelineZoom: s.timelineZoom,
      snapEnabled: s.snapEnabled,
      selection: s.selection,
      selectedSceneIndex: s.selectedSceneIndex,
      past: s.past,
      future: s.future,
      setCurrentTime: s.setCurrentTime,
      setSelectedSceneIndex: s.setSelectedSceneIndex,
      setTimelineZoom: s.setTimelineZoom,
      toggleSnap: s.toggleSnap,
      setSelection: s.setSelection,
      splitAtPlayhead: s.splitAtPlayhead,
      duplicateSelectedOrScene: s.duplicateSelectedOrScene,
      deleteSelected: s.deleteSelected,
      addEmptyScene: s.addEmptyScene,
      undo: s.undo,
      redo: s.redo,
      mutateProject: s.mutateProject,
      commitHistorySnapshot: s.commitHistorySnapshot,
      reorderScene: s.reorderScene,
      showToast: s.showToast,
    }))
  );

  // Tự cuộn ngang theo kim chạy khi đang phát
  useEffect(() => {
    if (!isPlaying || !trackContainerRef.current) return;
    const el = trackContainerRef.current;
    const headPx = currentTimeSec * timelineZoom;
    const leftEdge = el.scrollLeft;
    const rightEdge = leftEdge + el.clientWidth;
    if (headPx > rightEdge - 80 || headPx < leftEdge + 20) {
      el.scrollLeft = Math.max(0, headPx - el.clientWidth * 0.25);
    }
  }, [currentTimeSec, isPlaying, timelineZoom]);

  const bounds = getSceneBounds(project);
  const totalDur = Math.max(4, getProjectDuration(project));
  const pxPerSec = timelineZoom;
  const totalWidth = Math.max(900, Math.ceil(totalDur * pxPerSec) + 120);

  const handleRulerSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left + (trackContainerRef.current?.scrollLeft ?? 0);
    // Wait: rect already reflects scrolled inner div!
    const exactX = e.clientX - rect.left;
    setCurrentTime(Math.max(0, exactX / pxPerSec));
  };

  // Drag edge of scene to adjust duration (có lưu snapshot undo)
  const startTrimScene = (
    e: React.PointerEvent,
    sceneIdx: number,
    origDuration: number
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    const snapshot = JSON.parse(JSON.stringify(project));
    let changed = false;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 2) changed = true;
      let nextDur = Math.max(1.2, Number((origDuration + dx / pxPerSec).toFixed(2)));
      if (snapEnabled) nextDur = Math.round(nextDur * 2) / 2;
      mutateProject((d) => {
        if (d.scenes[sceneIdx]) d.scenes[sceneIdx].duration = nextDur;
      }, false);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (changed) commitHistorySnapshot(snapshot);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Kéo di chuyển hoặc co giãn clip con trong track (Chữ / Thoại / Động tác / Đồ vật)
  const startDragClip = (
    e: React.PointerEvent,
    track: 'texts' | 'dialogues' | 'actions' | 'props',
    sceneIdx: number,
    clipId: string,
    origStart: number,
    origDur: number,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    const snapshot = JSON.parse(JSON.stringify(project));
    let changed = false;
    const sceneDur = project.scenes[sceneIdx]?.duration ?? 4;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 2) changed = true;
      const dt = dx / pxPerSec;
      mutateProject((d) => {
        const sc = d.scenes[sceneIdx];
        if (!sc) return;
        const list = sc[track] as { id: string; startTime: number; duration: number }[];
        const item = list.find((x) => x.id === clipId);
        if (!item) return;
        if (mode === 'move') {
          let nextStart = Math.max(0, Math.min(Math.max(0, sceneDur - 0.3), origStart + dt));
          if (snapEnabled) nextStart = Math.round(nextStart * 4) / 4;
          item.startTime = Number(nextStart.toFixed(2));
        } else {
          let nextDur = Math.max(0.3, Math.min(sceneDur - item.startTime + 2, origDur + dt));
          if (snapEnabled) nextDur = Math.round(nextDur * 4) / 4;
          item.duration = Number(nextDur.toFixed(2));
        }
      }, false);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (changed) commitHistorySnapshot(snapshot);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Generate ruler ticks every 2s or 5s depending on zoom
  const tickStep = pxPerSec < 36 ? 5 : 2;
  const ticks: number[] = [];
  for (let s = 0; s <= Math.ceil(totalDur) + 4; s += tickStep) ticks.push(s);

  return (
    <section className="h-60 bg-[#10141c] border-t border-slate-800 flex flex-col shrink-0 select-none">
      {/* Toolbar */}
      <div className="h-9 bg-[#141923] border-b border-slate-800 px-3 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            onClick={undo}
            disabled={past.length === 0}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
            title="Làm lại (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-slate-700 mx-1" />
          <button
            onClick={splitAtPlayhead}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title="Tách cảnh tại kim chạy (S)"
          >
            <Scissors className="w-3.5 h-3.5" /> Tách
          </button>
          <button
            onClick={duplicateSelectedOrScene}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title="Nhân bản cảnh (Ctrl+D)"
          >
            <Copy className="w-3.5 h-3.5" /> Nhân bản
          </button>
          <button
            onClick={deleteSelected}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-200 cursor-pointer"
            title="Xóa mục đang chọn (Delete)"
          >
            <Trash2 className="w-3.5 h-3.5" /> Xóa
          </button>
          <button
            onClick={addEmptyScene}
            className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Cảnh
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleSnap}
            className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
              snapEnabled
                ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" /> Hút mép
          </button>
          <div className="flex items-center gap-1.5">
            <ZoomIn className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="range"
              min={24}
              max={120}
              value={timelineZoom}
              onChange={(e) => setTimelineZoom(Number(e.target.value))}
              className="w-24 accent-amber-400"
            />
          </div>
        </div>
      </div>

      {/* Tracks + Left Labels */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Labels */}
        <div className="w-24 bg-[#12161f] border-r border-slate-800 flex flex-col shrink-0 text-[11px] font-medium text-slate-400">
          <div className="h-6 border-b border-slate-800 px-2 flex items-center text-[10px] text-slate-500">
            Thời gian
          </div>
          <div className="h-12 border-b border-slate-800/70 px-2 flex items-center">Cảnh</div>
          <div className="h-7 border-b border-slate-800/70 px-2 flex items-center text-amber-300/90">
            T · Chữ
          </div>
          <div className="h-7 border-b border-slate-800/70 px-2 flex items-center text-purple-300/90">
            Lời thoại
          </div>
          <div className="h-7 border-b border-slate-800/70 px-2 flex items-center text-sky-300/90">
            ✦ Động tác
          </div>
          <div className="h-7 px-2 flex items-center text-orange-300/90">Đồ vật</div>
        </div>

        {/* Scrollable Multi-Track Canvas */}
        <div
          ref={trackContainerRef}
          className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#0b0e14]"
        >
          <div className="relative h-full" style={{ width: `${totalWidth}px` }}>
            {/* Ruler */}
            <div
              onClick={handleRulerSeek}
              className="h-6 border-b border-slate-800 relative cursor-pointer bg-[#10141c]"
            >
              {ticks.map((s) => (
                <div
                  key={s}
                  style={{ left: `${s * pxPerSec}px` }}
                  className="absolute top-0 bottom-0 border-l border-slate-700/80 pl-1 text-[10px] text-slate-400 flex items-center"
                >
                  {String(Math.floor(s / 60)).padStart(2, '0')}:
                  {String(s % 60).padStart(2, '0')}
                </div>
              ))}
            </div>

            {/* Track 1: Scenes */}
            <div className="h-12 border-b border-slate-800/60 relative flex items-center">
              {bounds.map((b) => {
                const sc = project.scenes[b.sceneIndex];
                const active = selectedSceneIndex === b.sceneIndex;
                return (
                  <div
                    key={sc.id}
                    draggable
                    onDragStart={() => setDragSceneIdx(b.sceneIndex)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragSceneIdx !== null && dragSceneIdx !== b.sceneIndex) {
                        reorderScene(dragSceneIdx, b.sceneIndex);
                        showToast('Đã đổi thứ tự cảnh (Ctrl+Z để hoàn tác)!');
                      }
                      setDragSceneIdx(null);
                    }}
                    onDragEnd={() => setDragSceneIdx(null)}
                    onClick={() => {
                      setSelectedSceneIndex(b.sceneIndex);
                      setSelection({ kind: 'scene', id: sc.id });
                    }}
                    title="Kéo để đổi thứ tự cảnh"
                    style={{
                      left: `${b.startSec * pxPerSec}px`,
                      width: `${Math.max(32, b.durationSec * pxPerSec - 2)}px`,
                    }}
                    className={`absolute top-1 bottom-1 rounded-md px-1.5 flex items-center gap-1.5 overflow-hidden border cursor-grab active:cursor-grabbing ${
                      active
                        ? 'bg-slate-800 border-amber-400 ring-1 ring-amber-400/40'
                        : 'bg-slate-900 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <SceneThumb
                      bgId={sc.backgroundId}
                      timeOfDay={sc.timeOfDay}
                      atmosphere={sc.atmosphere}
                      customBackgrounds={project.customBackgrounds}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-semibold text-slate-100 truncate">
                        {sc.title}
                      </div>
                      <div className="text-[9px] text-slate-400">{sc.duration.toFixed(1)}s</div>
                    </div>
                    {/* Right trim handle */}
                    <div
                      onPointerDown={(e) => startTrimScene(e, b.sceneIndex, sc.duration)}
                      title="Kéo để chỉnh độ dài cảnh"
                      className="w-1.5 h-full bg-amber-400/0 hover:bg-amber-400 cursor-ew-resize shrink-0"
                    />
                  </div>
                );
              })}

              {/* CapCut-style clickable transition badges on every seam between scenes */}
              {bounds.slice(1).map((b) => {
                const sc = project.scenes[b.sceneIndex];
                const effectiveTrans = sc.transition ?? project.defaultTransition;
                const meta = getTransitionMeta(effectiveTrans);
                const isCustom = Boolean(sc.transition);
                return (
                  <button
                    key={`tr_${sc.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTransitionPicker({
                        sceneIdx: b.sceneIndex,
                        leftPx: Math.max(12, Math.min(window.innerWidth - 360, rect.left - 150)),
                        topPx: Math.max(60, rect.top - 330),
                      });
                      setSelectedSceneIndex(b.sceneIndex);
                      setCurrentTime(b.startSec + Math.min(0.25, (sc.transitionDuration ?? 0.55) * 0.45));
                    }}
                    style={{ left: `${b.startSec * pxPerSec - 10}px` }}
                    title={`Chuyển cảnh: ${meta.name} (bấm để đổi hiệu ứng)`}
                    className={`absolute top-1/2 -translate-y-1/2 z-10 w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold border shadow transition cursor-pointer ${
                      isCustom
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-amber-500 hover:text-slate-950 hover:border-amber-300'
                    }`}
                  >
                    {meta.shortIcon}
                  </button>
                );
              })}
            </div>

            {/* Track 2: Text Clips */}
            <div className="h-7 border-b border-slate-800/50 relative">
              {bounds.map((b) =>
                project.scenes[b.sceneIndex].texts.map((tc) => (
                  <div
                    key={tc.id}
                    onPointerDown={(e) =>
                      startDragClip(e, 'texts', b.sceneIndex, tc.id, tc.startTime, tc.duration, 'move')
                    }
                    onClick={() => {
                      setSelectedSceneIndex(b.sceneIndex);
                      setCurrentTime(b.startSec + tc.startTime + 0.05);
                      setSelection({ kind: 'text', id: tc.id });
                    }}
                    style={{
                      left: `${(b.startSec + tc.startTime) * pxPerSec}px`,
                      width: `${Math.max(24, tc.duration * pxPerSec - 2)}px`,
                    }}
                    className={`group absolute top-0.5 bottom-0.5 rounded px-1.5 text-[10px] font-medium truncate flex items-center cursor-grab active:cursor-grabbing ${
                      selection?.kind === 'text' && selection.id === tc.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-amber-500/80 text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    <span className="truncate flex-1">{tc.text}</span>
                    <div
                      onPointerDown={(e) =>
                        startDragClip(e, 'texts', b.sceneIndex, tc.id, tc.startTime, tc.duration, 'resize')
                      }
                      className="w-1.5 h-full cursor-ew-resize shrink-0 opacity-0 group-hover:opacity-100 bg-slate-950/30 rounded-r"
                      title="Kéo chỉnh thời lượng"
                    />
                  </div>
                ))
              )}
            </div>

            {/* Track 3: Dialogues (kèm dạng sóng âm giả lập từ wordTimings) */}
            <div className="h-7 border-b border-slate-800/50 relative">
              {bounds.map((b) =>
                project.scenes[b.sceneIndex].dialogues.map((dlg) => {
                  const dur = dlg.audioDuration || dlg.duration || 2;
                  const bars = dlg.audioUrl ? buildWaveformBars(dlg) : null;
                  return (
                    <div
                      key={dlg.id}
                      onPointerDown={(e) =>
                        startDragClip(e, 'dialogues', b.sceneIndex, dlg.id, dlg.startTime, dur, 'move')
                      }
                      onClick={() => {
                        setSelectedSceneIndex(b.sceneIndex);
                        setCurrentTime(b.startSec + dlg.startTime + 0.05);
                        setSelection({ kind: 'dialogue', id: dlg.id });
                      }}
                      style={{
                        left: `${(b.startSec + dlg.startTime) * pxPerSec}px`,
                        width: `${Math.max(28, dur * pxPerSec - 2)}px`,
                      }}
                      className={`absolute top-0.5 bottom-0.5 rounded px-1.5 text-[10px] truncate flex items-center gap-1 overflow-hidden cursor-grab active:cursor-grabbing ${
                        selection?.kind === 'dialogue' && selection.id === dlg.id
                          ? 'bg-purple-400 text-slate-950 font-semibold'
                          : 'bg-purple-600/85 text-white hover:bg-purple-500'
                      }`}
                    >
                      {bars && (
                        <div className="absolute inset-0 flex items-end gap-px px-0.5 pointer-events-none opacity-30">
                          {bars.map((amp, bi) => (
                            <span
                              key={bi}
                              className="flex-1 bg-white rounded-t-xs"
                              style={{ height: `${Math.round(amp * 90)}%` }}
                            />
                          ))}
                        </div>
                      )}
                      {dlg.audioUrl && <Volume2 className="w-2.5 h-2.5 shrink-0 text-emerald-300 relative z-10" />}
                      <span className="truncate relative z-10">{dlg.text}</span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Track 4: Actions */}
            <div className="h-7 border-b border-slate-800/50 relative">
              {bounds.map((b) =>
                project.scenes[b.sceneIndex].actions.map((act) => (
                  <div
                    key={act.id}
                    onPointerDown={(e) =>
                      startDragClip(e, 'actions', b.sceneIndex, act.id, act.startTime, act.duration, 'move')
                    }
                    onClick={() => {
                      setSelectedSceneIndex(b.sceneIndex);
                      setSelection({ kind: 'action', id: act.id });
                    }}
                    style={{
                      left: `${(b.startSec + act.startTime) * pxPerSec}px`,
                      width: `${Math.max(24, act.duration * pxPerSec - 2)}px`,
                    }}
                    className="group absolute top-0.5 bottom-0.5 rounded px-1.5 bg-sky-600/80 hover:bg-sky-500 text-white text-[10px] truncate flex items-center cursor-grab active:cursor-grabbing"
                  >
                    <span className="truncate flex-1">{act.animation}</span>
                    <div
                      onPointerDown={(e) =>
                        startDragClip(e, 'actions', b.sceneIndex, act.id, act.startTime, act.duration, 'resize')
                      }
                      className="w-1.5 h-full cursor-ew-resize shrink-0 opacity-0 group-hover:opacity-100 bg-white/30 rounded-r"
                    />
                  </div>
                ))
              )}
            </div>

            {/* Track 5: Props */}
            <div className="h-7 relative">
              {bounds.map((b) =>
                project.scenes[b.sceneIndex].props.map((prp) => (
                  <div
                    key={prp.id}
                    onPointerDown={(e) =>
                      startDragClip(e, 'props', b.sceneIndex, prp.id, prp.startTime, prp.duration, 'move')
                    }
                    onClick={() => {
                      setSelectedSceneIndex(b.sceneIndex);
                      setCurrentTime(b.startSec + prp.startTime + 0.05);
                      setSelection({ kind: 'prop', id: prp.id });
                    }}
                    style={{
                      left: `${(b.startSec + prp.startTime) * pxPerSec}px`,
                      width: `${Math.max(24, prp.duration * pxPerSec - 2)}px`,
                    }}
                    className={`group absolute top-0.5 bottom-0.5 rounded px-1.5 text-[10px] truncate flex items-center cursor-grab active:cursor-grabbing ${
                      selection?.kind === 'prop' && selection.id === prp.id
                        ? 'bg-orange-400 text-slate-950 font-semibold'
                        : 'bg-orange-500/85 text-slate-950 hover:bg-orange-400'
                    }`}
                  >
                    <span className="truncate flex-1">{prp.label || prp.propId}</span>
                    <div
                      onPointerDown={(e) =>
                        startDragClip(e, 'props', b.sceneIndex, prp.id, prp.startTime, prp.duration, 'resize')
                      }
                      className="w-1.5 h-full cursor-ew-resize shrink-0 opacity-0 group-hover:opacity-100 bg-slate-950/30 rounded-r"
                    />
                  </div>
                ))
              )}
            </div>

            {/* Red Playhead Needle */}
            <div
              style={{ left: `${currentTimeSec * pxPerSec}px` }}
              className="absolute top-0 bottom-0 w-0.5 bg-rose-500 pointer-events-none z-20"
            >
              <div className="w-2.5 h-2.5 -ml-1 bg-rose-500 rotate-45 rounded-xs" />
            </div>
          </div>
        </div>
      </div>

      {/* Transition Picker Popover */}
      {transitionPicker && project.scenes[transitionPicker.sceneIdx] && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setTransitionPicker(null)}
          />
          <div
            style={{ left: `${transitionPicker.leftPx}px`, top: `${transitionPicker.topPx}px` }}
            className="fixed z-50 w-[348px] bg-[#141923] border border-slate-700 rounded-xl shadow-2xl p-3 text-xs space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="font-bold text-amber-300 truncate">
                Chuyển cảnh → {project.scenes[transitionPicker.sceneIdx].title}
              </span>
              <button
                onClick={() => setTransitionPicker(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto pr-0.5">
              {TRANSITION_CATALOG.map((tr) => {
                const sc = project.scenes[transitionPicker.sceneIdx];
                const cur = sc.transition ?? project.defaultTransition;
                const active = cur === tr.id;
                return (
                  <button
                    key={tr.id}
                    onClick={() => {
                      const sb = bounds[transitionPicker.sceneIdx];
                      const dur = sc.transitionDuration ?? 0.55;
                      mutateProject((d) => {
                        d.scenes[transitionPicker.sceneIdx].transition = tr.id;
                      });
                      if (sb) setCurrentTime(sb.startSec + dur * 0.45);
                    }}
                    title={tr.description}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left text-[11px] cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                        : 'bg-[#0b0e14] text-slate-200 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <span className="w-4 text-center shrink-0">{tr.shortIcon}</span>
                    <span className="truncate">{tr.name.split(' (')[0]}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
              <span className="text-[11px] text-slate-400">Thời gian chuyển:</span>
              <div className="flex gap-1">
                {[0.3, 0.55, 0.85].map((dur) => {
                  const sc = project.scenes[transitionPicker.sceneIdx];
                  const active = Math.abs((sc.transitionDuration ?? 0.55) - dur) < 0.05;
                  return (
                    <button
                      key={dur}
                      onClick={() => {
                        const sb = bounds[transitionPicker.sceneIdx];
                        mutateProject((d) => {
                          d.scenes[transitionPicker.sceneIdx].transitionDuration = dur;
                        });
                        if (sb) setCurrentTime(sb.startSec + dur * 0.45);
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {dur}s
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                onClick={() => {
                  const sc = project.scenes[transitionPicker.sceneIdx];
                  const tr = (sc.transition ?? project.defaultTransition) as TransitionType;
                  mutateProject((d) => {
                    d.defaultTransition = tr;
                    d.scenes.forEach((s) => {
                      s.transition = tr;
                      s.transitionDuration = sc.transitionDuration ?? 0.55;
                    });
                  });
                  showToast(`Đã áp dụng "${getTransitionMeta(tr).name}" cho tất cả cảnh!`);
                  setTransitionPicker(null);
                }}
                className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium cursor-pointer"
              >
                Áp dụng toàn phim
              </button>
              <button
                onClick={() => {
                  mutateProject((d) => {
                    d.scenes.forEach((s, idx) => {
                      if (idx > 0) {
                        s.transition =
                          AUTO_MIX_TRANSITIONS[idx % AUTO_MIX_TRANSITIONS.length];
                      }
                    });
                  });
                  showToast('Đã trộn 8 kiểu chuyển cảnh đa dạng cho toàn phim!');
                  setTransitionPicker(null);
                }}
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold cursor-pointer"
              >
                <Shuffle className="w-3 h-3" /> Trộn đa dạng
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
