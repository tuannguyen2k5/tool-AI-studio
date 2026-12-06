import React, { useEffect, useRef, useState } from 'react';
import {
  Captions,
  ChevronUp,
  EarOff,
  Frame,
  Mic,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CaptionPosition, CaptionSize, CaptionStyle } from '@shared/types';
import {
  CAPTION_ACCENT_PRESETS,
  CAPTION_STYLE_CATALOG,
  getCaptionStyleMeta,
} from '@shared/engine/captions';
import {
  getProjectDuration,
  getSceneBounds,
  hitTestStage,
  locateSceneAtTime,
  renderMovieFrame,
} from '@shared/engine/renderFrame';
import { useShallow } from 'zustand/react/shallow';
import { getResolution } from '@shared/engine/styleUtils';
import { useStudioStore } from '../../store/useStudioStore';
import { studioAudio } from '../../utils/audioPlayer';
import { useProjectImages } from '../../utils/imageCache';
import { api } from '../../api/client';

function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

/** Vẽ khung vùng an toàn Shorts / TikTok / Reels khi xem trước (không xuất vào MP4). */
function drawSafeZoneOverlay(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
  ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  // Cột nút Like / Bình luận / Chia sẻ bên phải
  ctx.fillRect(w * 0.83, h * 0.42, w * 0.17, h * 0.42);
  ctx.strokeRect(w * 0.83, h * 0.42, w * 0.17, h * 0.42);
  // Thanh tên kênh & caption dưới đáy
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  ctx.strokeRect(0, h * 0.84, w, h * 0.16);
  // Thanh trên cùng
  ctx.fillRect(0, 0, w, h * 0.08);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Vùng nút Like/Sub (tránh đặt chữ)', w * 0.44, h * 0.405);
  ctx.fillText('Vùng tiêu đề Shorts/TikTok', w * 0.04, h * 0.875);
  ctx.restore();
}

export const StageCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{
    kind: 'actor' | 'prop' | 'text';
    id: string;
    startNormX: number;
    startNormY: number;
    origX: number;
    origY: number;
    preDragProject: typeof project;
    moved: boolean;
  } | null>(null);
  const [syncingTts, setSyncingTts] = useState(false);
  const [ttsProgressText, setTtsProgressText] = useState('');
  const [captionPickerPos, setCaptionPickerPos] = useState<{ left: number; top: number } | null>(null);
  // Xem thử như người lướt Reels/TikTok: tự phát không tiếng
  const [silentPreview, setSilentPreview] = useState(false);
  const mutedBeforeSilent = useRef(false);
  const playTimeRef = useRef(0);
  const lastSyncMsRef = useRef(0);

  const {
    project,
    currentTimeSec,
    isPlaying,
    playbackSpeed,
    muted,
    loopScene,
    showSafeZone,
    selection,
    selectedSceneIndex,
    setCurrentTime,
    setSelectedSceneIndex,
    togglePlay,
    setPlaying,
    setPlaybackSpeed,
    toggleMuted,
    toggleLoopScene,
    toggleSafeZone,
    setSelection,
    mutateProject,
    setProject,
    commitHistorySnapshot,
    showToast,
  } = useStudioStore(
    useShallow((s) => ({
      project: s.project,
      currentTimeSec: s.currentTimeSec,
      isPlaying: s.isPlaying,
      playbackSpeed: s.playbackSpeed,
      muted: s.muted,
      loopScene: s.loopScene,
      showSafeZone: s.showSafeZone,
      selection: s.selection,
      selectedSceneIndex: s.selectedSceneIndex,
      setCurrentTime: s.setCurrentTime,
      setSelectedSceneIndex: s.setSelectedSceneIndex,
      togglePlay: s.togglePlay,
      setPlaying: s.setPlaying,
      setPlaybackSpeed: s.setPlaybackSpeed,
      toggleMuted: s.toggleMuted,
      toggleLoopScene: s.toggleLoopScene,
      toggleSafeZone: s.toggleSafeZone,
      setSelection: s.setSelection,
      mutateProject: s.mutateProject,
      setProject: s.setProject,
      commitHistorySnapshot: s.commitHistorySnapshot,
      showToast: s.showToast,
    }))
  );

  const imageCache = useProjectImages(project);
  const totalDuration = Math.max(0.5, getProjectDuration(project));
  const res = getResolution(project.aspectRatio, 0.75); // crisp 1440x810 or 810x1440 preview

  // Vẽ 60fps trực tiếp lên Canvas khi đang phát, chỉ sync Zustand ~80ms/lần để tránh re-render React 60fps
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    playTimeRef.current = useStudioStore.getState().currentTimeSec;
    lastSyncMsRef.current = lastTs;

    const drawFrame = (t: number, st: ReturnType<typeof useStudioStore.getState>) => {
      const cvs = canvasRef.current;
      const ctx = cvs?.getContext('2d');
      if (!ctx) return;
      renderMovieFrame(ctx as any, st.project, t, {
        width: res.width,
        height: res.height,
        selection: st.selection,
        interactive: true,
        imageCache,
      });
      if (st.showSafeZone && st.project.aspectRatio === '9:16') {
        drawSafeZoneOverlay(ctx, res.width, res.height);
      }
    };

    const step = (now: number) => {
      const dt = ((now - lastTs) / 1000) * playbackSpeed;
      lastTs = now;
      const state = useStudioStore.getState();
      const total = Math.max(0.5, getProjectDuration(state.project));
      let nextT = playTimeRef.current + dt;

      if (state.loopScene) {
        const bounds = getSceneBounds(state.project);
        const curB = bounds[state.selectedSceneIndex];
        if (curB && nextT >= curB.endSec) {
          nextT = curB.startSec;
          studioAudio.startPlayback(state.project, state.muted, state.playbackSpeed);
        }
      } else if (nextT >= total) {
        playTimeRef.current = total;
        state.setCurrentTime(total);
        state.setPlaying(false);
        return;
      }

      playTimeRef.current = nextT;
      drawFrame(nextT, state);
      studioAudio.tick(state.project, nextT, state.muted, state.playbackSpeed);
      if (now - lastSyncMsRef.current >= 80) {
        lastSyncMsRef.current = now;
        state.setCurrentTime(nextT);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      useStudioStore.getState().setCurrentTime(playTimeRef.current);
    };
  }, [isPlaying, playbackSpeed, res.width, res.height, imageCache]);

  // Render canvas whenever state updates (paused or scrubbing)
  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    renderMovieFrame(ctx as any, project, isPlaying ? playTimeRef.current : currentTimeSec, {
      width: res.width,
      height: res.height,
      selection,
      interactive: true,
      imageCache,
    });

    // Draw non-destructive Shorts / TikTok 9:16 Safe-Zone guides in preview only
    if (showSafeZone && project.aspectRatio === '9:16') {
      drawSafeZoneOverlay(ctx, res.width, res.height);
    }
  }, [project, currentTimeSec, isPlaying, selection, showSafeZone, res.width, res.height, imageCache]);

  const toNormCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      nx: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      ny: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { nx, ny } = toNormCoords(e);
    const loc = locateSceneAtTime(project, currentTimeSec);
    if (!loc.scene) return;
    const hit = hitTestStage(project, loc.sceneIndex, loc.localTimeSec, nx, ny);
    setSelection(hit);

    if (hit && (hit.kind === 'actor' || hit.kind === 'prop' || hit.kind === 'text')) {
      const sc = loc.scene;
      let origX = 0.5;
      let origY = 0.5;
      if (hit.kind === 'actor') {
        const a = sc.actors.find((x) => x.id === hit.id);
        if (a) {
          origX = a.x;
          origY = a.y;
        }
      } else if (hit.kind === 'prop') {
        const p = sc.props.find((x) => x.id === hit.id);
        if (p) {
          origX = p.x;
          origY = p.y;
        }
      } else if (hit.kind === 'text') {
        const t = sc.texts.find((x) => x.id === hit.id);
        if (t) {
          origX = t.x;
          origY = t.y;
        }
      }
      dragRef.current = {
        kind: hit.kind,
        id: hit.id,
        startNormX: nx,
        startNormY: ny,
        origX,
        origY,
        preDragProject: JSON.parse(JSON.stringify(project)),
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { nx, ny } = toNormCoords(e);
    const dx = nx - drag.startNormX;
    const dy = ny - drag.startNormY;
    if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) drag.moved = true;
    let targetX = Math.max(0.05, Math.min(0.95, drag.origX + dx));
    let targetY = Math.max(0.08, Math.min(0.97, drag.origY + dy));
    // Soft center snap
    if (Math.abs(targetX - 0.5) < 0.015) targetX = 0.5;

    mutateProject((draft) => {
      const sc = draft.scenes[selectedSceneIndex];
      if (!sc) return;
      if (drag.kind === 'actor') {
        const a = sc.actors.find((x) => x.id === drag.id);
        if (a) {
          a.x = Number(targetX.toFixed(3));
          a.y = Number(targetY.toFixed(3));
        }
      } else if (drag.kind === 'prop') {
        const p = sc.props.find((x) => x.id === drag.id);
        if (p) {
          p.x = Number(targetX.toFixed(3));
          p.y = Number(targetY.toFixed(3));
        }
      } else if (drag.kind === 'text') {
        const t = sc.texts.find((x) => x.id === drag.id);
        if (t) {
          t.x = Number(targetX.toFixed(3));
          t.y = Number(targetY.toFixed(3));
        }
      }
    }, false);
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.moved) {
      commitHistorySnapshot(drag.preDragProject);
    }
  };

  const handleSyncVoiceAll = async () => {
    setSyncingTts(true);
    setTtsProgressText('Đang đọc...');
    try {
      const res = await api.synthesizeProjectStream(project, true, (done, total) => {
        setTtsProgressText(`${done}/${total}`);
      });
      setProject(res.project, true);
      if (res.failedCount && res.failedCount > 0) {
        showToast(
          `Đã tạo ${(res.totalCount ?? 0) - res.failedCount}/${res.totalCount ?? 0} câu (${res.failedCount} câu lỗi mạng — bấm lại để tạo nốt!).`
        );
      } else {
        showToast('Đã tạo xong toàn bộ giọng đọc TTS & đồng bộ nhịp cảnh!');
      }
    } catch (err: any) {
      showToast(`Lỗi tạo giọng đọc: ${err.message}`);
    } finally {
      setSyncingTts(false);
      setTtsProgressText('');
    }
  };

  const curScene = project.scenes[selectedSceneIndex];

  const toggleSilentPreview = () => {
    const next = !silentPreview;
    if (next) {
      mutedBeforeSilent.current = muted;
      if (!muted) toggleMuted();
    } else if (!mutedBeforeSilent.current && muted) {
      toggleMuted();
    }
    setSilentPreview(next);
  };

  // Lúc này người xem tắt tiếng có "đọc" được gì không? (phụ đề hoặc chữ trên màn hình)
  const silentHint = (() => {
    if (!silentPreview) return null;
    const loc = locateSceneAtTime(project, currentTimeSec);
    const sc = loc.scene;
    if (!sc) return null;
    const t = loc.localTimeSec;
    const speaking = sc.dialogues.some((d) => t >= d.startTime && t < d.startTime + d.duration);
    const hasText = sc.texts.some((x) => t >= x.startTime && t < x.startTime + x.duration);
    if (speaking && !project.showSubtitles && !hasText) return 'Nhân vật đang nói nhưng người xem tắt tiếng không đọc được gì';
    return null;
  })();

  return (
    <div className="flex-1 flex flex-col bg-[#080b10] min-w-0 min-h-0">
      {/* Canvas Stage */}
      <div className="flex-1 studio-grid-bg flex items-center justify-center p-3 min-h-0 overflow-hidden">
        <div
          className="relative shadow-2xl rounded-lg overflow-hidden border border-slate-800 bg-black flex items-center justify-center"
          style={{
            aspectRatio: project.aspectRatio === '9:16' ? '9 / 16' : '16 / 9',
            height: project.aspectRatio === '9:16' ? '100%' : 'auto',
            width: project.aspectRatio === '16:9' ? '100%' : 'auto',
            maxHeight: '100%',
            maxWidth: '100%',
          }}
        >
          <canvas
            ref={canvasRef}
            width={res.width}
            height={res.height}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="w-full h-full object-contain cursor-crosshair block"
          />
          {silentPreview && (
            <div className="absolute top-2 left-2 right-2 flex flex-col items-start gap-1.5 pointer-events-none">
              <span className="flex items-center gap-1 px-2 py-1 rounded-md bg-black/70 text-[11px] font-semibold text-white">
                <VolumeX className="w-3.5 h-3.5" /> Đang xem như khi lướt không tiếng
              </span>
              {!project.showSubtitles && (
                <span className="px-2 py-1 rounded-md bg-rose-600/90 text-[11px] text-white">
                  Phụ đề đang TẮT — người lướt để tắt tiếng sẽ không hiểu video
                </span>
              )}
              {silentHint && project.showSubtitles === false && (
                <span className="px-2 py-1 rounded-md bg-amber-500/90 text-[11px] text-slate-950">{silentHint}</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Transport Bar (matches reference screenshot) */}
      <div className="h-11 bg-[#12161f] border-t border-slate-800 px-3 flex items-center justify-between gap-2 shrink-0 select-none min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setCurrentTime(0)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Về đầu phim"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setSelectedSceneIndex(selectedSceneIndex - 1)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Cảnh trước (,)"
          >
            <StepBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={togglePlay}
            className="w-8 h-8 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow cursor-pointer"
            title="Phát / Tạm dừng (Space)"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            onClick={() => setSelectedSceneIndex(selectedSceneIndex + 1)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Cảnh kế tiếp (.)"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCurrentTime(totalDuration)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Về cuối phim"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <span className="ml-2 font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
            {formatTimecode(currentTimeSec)} <span className="text-slate-500">/ {formatTimecode(totalDuration)}</span>
          </span>

          {curScene && (
            <span className="hidden xl:inline ml-2 px-2 py-0.5 rounded bg-slate-800/80 text-[11px] text-slate-300 truncate max-w-[200px]">
              {curScene.title}
            </span>
          )}
        </div>

        {/* Nhóm nút bên phải: cuộn ngang khi khung hẹp thay vì tràn xuống dưới bảng thuộc tính */}
        <div className="flex items-center gap-1.5 text-xs min-w-0 overflow-x-auto ui-scroll-x [&>*]:shrink-0 py-1">
          <select
            value={playbackSpeed}
            onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
            className="bg-slate-800 border border-slate-700 rounded px-1.5 py-1 text-xs text-slate-200 cursor-pointer"
          >
            <option value={0.75}>0.75x</option>
            <option value={1}>1x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>

          <button
            onClick={toggleMuted}
            className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
              !muted
                ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Tiếng</span>
          </button>

          <button
            onClick={toggleSilentPreview}
            title="Xem thử như người lướt Reels/TikTok: tự phát không tiếng — kiểm tra video có hiểu được chỉ bằng hình & chữ không"
            className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
              silentPreview
                ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <EarOff className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Xem không tiếng</span>
          </button>

          <button
            onClick={handleSyncVoiceAll}
            disabled={syncingTts}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer disabled:opacity-50"
            title="Tạo giọng đọc TTS miễn phí cho toàn bộ phim"
          >
            <Mic className="w-3.5 h-3.5 text-amber-400" />
            <span>{syncingTts ? ttsProgressText || 'Đang đọc...' : 'Giọng & nhịp'}</span>
          </button>

          <button
            onClick={toggleLoopScene}
            className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
              loopScene
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Lặp cảnh</span>
          </button>

          <button
            onClick={() =>
              mutateProject((d) => {
                d.showSubtitles = !d.showSubtitles;
              })
            }
            className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
              project.showSubtitles
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
            title="Bật hoặc tắt hiển thị phụ đề"
          >
            <Captions className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Phụ đề</span>
          </button>

          <button
            onClick={(e) => {
              if (captionPickerPos) {
                setCaptionPickerPos(null);
                return;
              }
              const rect = e.currentTarget.getBoundingClientRect();
              setCaptionPickerPos({
                left: Math.max(12, Math.min(window.innerWidth - 360, rect.right - 340)),
                top: Math.max(60, rect.top - 360),
              });
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
              captionPickerPos
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
            }`}
            title="Đổi kiểu phụ đề (8 kiểu), cỡ chữ, vị trí & màu nhấn"
          >
            <span className="max-w-[90px] truncate">{getCaptionStyleMeta(project.captionStyle).short}</span>
            <ChevronUp className="w-3 h-3" />
          </button>

          {project.aspectRatio === '9:16' && (
            <button
              onClick={toggleSafeZone}
              title="Bật/tắt khung vùng an toàn YouTube Shorts & TikTok (không xuất vào video)"
              className={`flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                showSafeZone
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              <Frame className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Vùng an toàn</span>
            </button>
          )}
        </div>
      </div>

      {captionPickerPos && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setCaptionPickerPos(null)} />
          <div
            style={{ left: `${captionPickerPos.left}px`, top: `${captionPickerPos.top}px` }}
            className="fixed z-50 w-[340px] bg-[#141923] border border-slate-700 rounded-xl shadow-2xl p-3 text-xs space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="font-bold text-amber-300">Kiểu phụ đề ({CAPTION_STYLE_CATALOG.length} kiểu)</span>
              <button onClick={() => setCaptionPickerPos(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {CAPTION_STYLE_CATALOG.map((st) => {
                const active = (project.captionStyle ?? 'classic') === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() =>
                      mutateProject((d) => {
                        d.captionStyle = st.id as CaptionStyle;
                        d.showSubtitles = true;
                      })
                    }
                    title={st.description}
                    className={`text-left px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b0e14] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-semibold truncate">{st.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">{st.description}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
              <div>
                <div className="text-[10px] text-slate-400 mb-1">Vị trí</div>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    ['bottom', 'Dưới'],
                    ['middle', 'Giữa'],
                    ['top', 'Trên'],
                  ] as [CaptionPosition, string][]).map(([val, lbl]) => {
                    const active = (project.captionConfig?.position ?? 'bottom') === val;
                    return (
                      <button
                        key={val}
                        onClick={() =>
                          mutateProject((d) => {
                            d.captionConfig = { ...(d.captionConfig ?? {}), position: val };
                          })
                        }
                        className={`py-1 rounded border text-[10px] cursor-pointer ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-300 font-semibold'
                            : 'bg-[#0b0e14] border-slate-800 text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 mb-1">Cỡ chữ</div>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    ['sm', 'Nhỏ'],
                    ['md', 'Vừa'],
                    ['lg', 'Lớn'],
                  ] as [CaptionSize, string][]).map(([val, lbl]) => {
                    const active = (project.captionConfig?.size ?? 'md') === val;
                    return (
                      <button
                        key={val}
                        onClick={() =>
                          mutateProject((d) => {
                            d.captionConfig = { ...(d.captionConfig ?? {}), size: val };
                          })
                        }
                        className={`py-1 rounded border text-[10px] cursor-pointer ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-300 font-semibold'
                            : 'bg-[#0b0e14] border-slate-800 text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
              <span className="text-[10px] text-slate-400">Màu nhấn:</span>
              <div className="flex items-center gap-1.5">
                {CAPTION_ACCENT_PRESETS.map((p) => {
                  const active =
                    (project.captionConfig?.accentColor ||
                      getCaptionStyleMeta(project.captionStyle).defaultAccent) === p.color;
                  return (
                    <button
                      key={p.color}
                      onClick={() =>
                        mutateProject((d) => {
                          d.captionConfig = { ...(d.captionConfig ?? {}), accentColor: p.color };
                        })
                      }
                      title={p.label}
                      style={{ backgroundColor: p.color }}
                      className={`w-4 h-4 rounded-full cursor-pointer ${
                        active ? 'ring-2 ring-white ring-offset-1 ring-offset-[#141923]' : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
