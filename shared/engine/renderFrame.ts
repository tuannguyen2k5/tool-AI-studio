import type {
  ActionClip,
  CameraShot,
  DialogueClip,
  MovieProject,
  Scene,
  SceneActor,
  TextClip,
  WordTiming,
} from '../types.js';
import { drawBackground } from './backgrounds.js';
import { drawCharacter, getCharacterPreset } from './characters.js';
import { drawProp } from './props.js';
import { drawBrandWatermark } from '../brand/brandKit.js';
import {
  type CanvasCtx2D,
  drawPaperTextureOverlay,
  drawStyledRect,
  getFontString,
  getResolution,
  projectActorCoords,
  wrapVietnameseText,
} from './styleUtils.js';

export interface SceneTimeBound {
  sceneIndex: number;
  sceneId: string;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export function getSceneBounds(project: MovieProject): SceneTimeBound[] {
  const bounds: SceneTimeBound[] = [];
  let cursor = 0;
  for (let i = 0; i < project.scenes.length; i++) {
    const s = project.scenes[i];
    const dur = Math.max(0.5, s.duration || 4);
    bounds.push({
      sceneIndex: i,
      sceneId: s.id,
      startSec: cursor,
      endSec: cursor + dur,
      durationSec: dur,
    });
    cursor += dur;
  }
  return bounds;
}

export function getProjectDuration(project: MovieProject): number {
  return project.scenes.reduce((acc, s) => acc + Math.max(0.5, s.duration || 4), 0);
}

export function locateSceneAtTime(
  project: MovieProject,
  globalTimeSec: number
): { sceneIndex: number; localTimeSec: number; scene: Scene | null } {
  const bounds = getSceneBounds(project);
  if (bounds.length === 0) return { sceneIndex: 0, localTimeSec: 0, scene: null };
  const t = Math.max(0, globalTimeSec);
  for (const b of bounds) {
    if (t < b.endSec) {
      return {
        sceneIndex: b.sceneIndex,
        localTimeSec: t - b.startSec,
        scene: project.scenes[b.sceneIndex],
      };
    }
  }
  const last = bounds[bounds.length - 1];
  return {
    sceneIndex: last.sceneIndex,
    localTimeSec: last.durationSec,
    scene: project.scenes[last.sceneIndex],
  };
}

export interface SelectionState {
  kind: 'actor' | 'prop' | 'text' | 'dialogue' | 'action' | 'scene';
  id: string;
}

export interface RenderFrameOptions {
  width?: number;
  height?: number;
  selection?: SelectionState | null;
  interactive?: boolean;
}

function drawSingleSceneContent(
  ctx: CanvasCtx2D,
  project: MovieProject,
  scene: Scene,
  localT: number,
  globalTimeSec: number,
  w: number,
  h: number,
  options: RenderFrameOptions
): DialogueClip | undefined {
  ctx.save();
  const shotCam = scene.shots && scene.shots.length > 0 ? computeShotCamera(scene.shots, localT) : null;
  if (shotCam) {
    // Đưa điểm focus vào giữa khung, kẹp lại để không lộ mép nền
    const z = Math.max(1, shotCam.zoom);
    const half = 0.5 / z;
    const fx = Math.min(1 - half, Math.max(half, shotCam.focusX));
    const fy = Math.min(1 - half, Math.max(half, shotCam.focusY));
    ctx.translate(w / 2 + shotCam.shakeX * w, h / 2 + shotCam.shakeY * h);
    ctx.scale(z, z);
    ctx.translate(-fx * w, -fy * h);
  } else {
    const progress = Math.min(1, Math.max(0, localT) / Math.max(0.5, scene.duration));
    const ease = progress * (2 - progress);
    const zoom =
      (scene.camera?.startZoom ?? 1) +
      ((scene.camera?.endZoom ?? 1) - (scene.camera?.startZoom ?? 1)) * ease;
    const panX = (scene.camera?.panX ?? 0) * ease * w;
    const panY = (scene.camera?.panY ?? 0) * ease * h;

    ctx.translate(w / 2 + panX, h / 2 + panY);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);
  }

  // 1. Background
  drawBackground(
    ctx,
    scene.backgroundId,
    w,
    h,
    globalTimeSec,
    scene.timeOfDay ?? 'day',
    project.artStyle,
    scene.atmosphere ?? 'none'
  );

  // 2. Active dialogue for lip-sync
  const activeDialogue = findActiveDialogue(scene, localT);

  // 3. Actors sorted by Y (depth)
  const actorsSorted = [...scene.actors].sort((a, b) => a.y - b.y);
  for (const actor of actorsSorted) {
    const charDef =
      project.characters.find((c) => c.id === actor.characterId) ??
      getCharacterPreset(actor.characterId);

    const activeAction = findActiveAction(scene.actions, actor, localT);
    const anim = activeAction?.animation ?? actor.animation ?? 'idle';
    const emotion = activeAction?.emotion ?? actor.emotion ?? 'neutral';

    let nx = actor.x;
    let ny = actor.y;
    if (activeAction && (activeAction.targetX !== undefined || activeAction.targetY !== undefined)) {
      const ap = Math.min(1, (localT - activeAction.startTime) / Math.max(0.2, activeAction.duration));
      if (activeAction.targetX !== undefined) nx = actor.x + (activeAction.targetX - actor.x) * ap;
      if (activeAction.targetY !== undefined) ny = actor.y + (activeAction.targetY - actor.y) * ap;
    }
    // Đi vào khung: trước khi bắt đầu đứng ở fromX, trong lúc diễn thì di chuyển về vị trí gốc
    const entrance = findEntranceAction(scene.actions, actor);
    if (entrance) {
      const ep = Math.min(1, Math.max(0, (localT - entrance.startTime) / Math.max(0.2, entrance.duration)));
      const eased = ep * (2 - ep);
      if (entrance.fromX !== undefined) nx = entrance.fromX + (nx - entrance.fromX) * eased;
      if (entrance.fromY !== undefined) ny = entrance.fromY + (ny - entrance.fromY) * eased;
    }

    const pos = projectActorCoords(nx, ny, w, h, project.aspectRatio);

    let mouthOpen = 0;
    let mouthShape = 0;
    if (
      activeDialogue &&
      (activeDialogue.characterId === actor.characterId || activeDialogue.characterId === actor.id)
    ) {
      const rel = localT - activeDialogue.startTime;
      const timings = activeDialogue.wordTimings;
      if (timings && timings.length > 0) {
        const hit = timings.find((wt) => rel >= wt.startSec && rel <= wt.endSec);
        if (hit) {
          mouthOpen = 0.55 + 0.4 * Math.abs(Math.sin(rel * 22));
          mouthShape = hit.word.length % 6;
        }
      } else {
        mouthOpen = 0.35 + 0.45 * Math.abs(Math.sin(rel * 15));
        mouthShape = Math.floor(rel * 8) % 6;
      }
    }

    drawCharacter(ctx, charDef, {
      px: pos.px,
      py: pos.py,
      unit: pos.unit,
      scale: actor.scale,
      flipX: actor.flipX,
      emotion,
      animation: anim,
      timeSec: globalTimeSec,
      mouthOpen,
      mouthShape,
      artStyle: project.artStyle,
      isSelected:
        options.interactive &&
        options.selection?.kind === 'actor' &&
        options.selection.id === actor.id,
    });
  }

  // 4. Props active at localT
  for (const prop of scene.props) {
    if (localT < prop.startTime || localT > prop.startTime + prop.duration) continue;
    const pProgress = (localT - prop.startTime) / Math.max(0.2, prop.duration);
    const pos = projectActorCoords(prop.x, prop.y, w, h, project.aspectRatio);
    drawProp(ctx, prop, {
      px: pos.px,
      py: pos.py,
      unit: pos.unit * 0.48,
      progress: pProgress,
      artStyle: project.artStyle,
      isSelected:
        options.interactive &&
        options.selection?.kind === 'prop' &&
        options.selection.id === prop.id,
    });
  }

  ctx.restore();

  // 5. Text / Callout overlays (screen space)
  for (const tc of scene.texts) {
    if (localT < tc.startTime || localT > tc.startTime + tc.duration) continue;
    drawTextClipOverlay(
      ctx,
      tc,
      localT - tc.startTime,
      w,
      h,
      project.artStyle,
      Boolean(
        options.interactive &&
          options.selection?.kind === 'text' &&
          options.selection.id === tc.id
      )
    );
  }

  return activeDialogue;
}

export function renderMovieFrame(
  ctx: CanvasCtx2D,
  project: MovieProject,
  globalTimeSec: number,
  options: RenderFrameOptions = {}
): void {
  const defaultRes = getResolution(project.aspectRatio, 1);
  const w = options.width ?? defaultRes.width;
  const h = options.height ?? defaultRes.height;

  ctx.clearRect(0, 0, w, h);

  const loc = locateSceneAtTime(project, globalTimeSec);
  if (!loc.scene) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const scene = loc.scene;
  const localT = loc.localTimeSec;
  const prevScene = loc.sceneIndex > 0 ? project.scenes[loc.sceneIndex - 1] : null;
  const transition = scene.transition ?? project.defaultTransition ?? 'fade';
  const transDur = Math.min(scene.duration * 0.48, Math.max(0.2, scene.transitionDuration ?? 0.55));

  let activeDialogue: DialogueClip | undefined;

  if (prevScene && localT < transDur && transition !== 'cut') {
    const rawP = Math.max(0, Math.min(1, localT / transDur));
    // Smooth cubic ease in-out
    const tp = rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;
    const prevLocalT = prevScene.duration;

    if (transition === 'fade') {
      drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
        ...options,
        interactive: false,
      });
      ctx.save();
      ctx.globalAlpha = tp;
      activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
      ctx.restore();
    } else if (transition === 'fade-black') {
      if (rawP < 0.5) {
        drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
          ...options,
          interactive: false,
        });
        ctx.fillStyle = `rgba(0, 0, 0, ${(rawP * 2).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
        activeDialogue = findActiveDialogue(scene, localT);
      } else {
        activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
        ctx.fillStyle = `rgba(0, 0, 0, ${((1 - rawP) * 2).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
    } else if (transition === 'flash-white') {
      if (rawP < 0.45) {
        drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
          ...options,
          interactive: false,
        });
        activeDialogue = findActiveDialogue(scene, localT);
      } else {
        activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
      }
      const flashAlpha = rawP < 0.45 ? rawP / 0.45 : (1 - rawP) / 0.55;
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, Math.max(0, flashAlpha)).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (transition === 'slide-left' || transition === 'slide-right' || transition === 'slide-up') {
      const dxPrev =
        transition === 'slide-left' ? -tp * w : transition === 'slide-right' ? tp * w : 0;
      const dyPrev = transition === 'slide-up' ? -tp * h : 0;
      const dxIn =
        transition === 'slide-left' ? (1 - tp) * w : transition === 'slide-right' ? -(1 - tp) * w : 0;
      const dyIn = transition === 'slide-up' ? (1 - tp) * h : 0;

      ctx.save();
      ctx.translate(dxPrev, dyPrev);
      drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
        ...options,
        interactive: false,
      });
      ctx.restore();

      ctx.save();
      ctx.translate(dxIn, dyIn);
      activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
      ctx.restore();
    } else if (transition === 'wipe-left') {
      drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
        ...options,
        interactive: false,
      });
      const wipeX = tp * w;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, wipeX, h);
      ctx.clip();
      activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
      ctx.restore();
      // Subtle crisp divider highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(wipeX - 2, 0, 4, h);
    } else if (transition === 'iris-in') {
      drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
        ...options,
        interactive: false,
      });
      const maxR = Math.hypot(w / 2, h / 2) * 1.05;
      const curR = Math.max(2, tp * maxR);
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, curR, 0, Math.PI * 2);
      ctx.clip();
      activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, curR, 0, Math.PI * 2);
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    } else if (transition === 'curtain') {
      activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
      const halfW = (w / 2) * (1 - tp);
      if (halfW > 1) {
        // Left shutter
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, halfW, h);
        ctx.clip();
        ctx.translate(-tp * (w / 2), 0);
        drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
          ...options,
          interactive: false,
        });
        ctx.restore();
        // Right shutter
        ctx.save();
        ctx.beginPath();
        ctx.rect(w - halfW, 0, halfW, h);
        ctx.clip();
        ctx.translate(tp * (w / 2), 0);
        drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
          ...options,
          interactive: false,
        });
        ctx.restore();
      }
    } else if (transition === 'zoom' || transition === 'zoom-out' || transition === 'spin-zoom') {
      drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
        ...options,
        interactive: false,
      });
      ctx.save();
      const s =
        transition === 'zoom'
          ? 1.35 - tp * 0.35
          : transition === 'zoom-out'
            ? 0.65 + tp * 0.35
            : 0.4 + tp * 0.6;
      const angle = transition === 'spin-zoom' ? (1 - tp) * 0.35 : 0;
      ctx.globalAlpha = Math.min(1, rawP * 1.6);
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angle);
      ctx.scale(s, s);
      ctx.translate(-w / 2, -h / 2);
      activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
      ctx.restore();
    } else if (transition === 'glitch') {
      if (rawP < 0.45) {
        drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
          ...options,
          interactive: false,
        });
      }
      const slices = 7;
      const sliceH = h / slices;
      for (let i = 0; i < slices; i++) {
        const jitter =
          Math.sin(rawP * 40 + i * 2.7) * (1 - rawP) * w * 0.08 * (i % 2 === 0 ? 1 : -1);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, i * sliceH, w, sliceH + 1);
        ctx.clip();
        ctx.translate(jitter, 0);
        if (rawP >= 0.35 || i % 2 === 0) {
          activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
        }
        ctx.restore();
      }
      if (!activeDialogue) activeDialogue = findActiveDialogue(scene, localT);
    } else {
      activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
    }
  } else {
    activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
  }

  // 6. Paper / Comic style overlay
  drawPaperTextureOverlay(ctx, w, h, project.artStyle);

  // 7. Subtitles at bottom (bold outline matching reference screenshot!)
  if (project.showSubtitles && activeDialogue) {
    const style = project.captionStyle ?? 'classic';
    if (style === 'classic') {
      drawSubtitleBar(ctx, activeDialogue, w, h, project.aspectRatio, project.artStyle);
    } else {
      drawKineticCaption(ctx, activeDialogue, localT - activeDialogue.startTime, w, h, project, style);
    }
  }

  // 8. Logo chìm của kênh (brand kit)
  if (project.brand?.watermark) {
    drawBrandWatermark(ctx, project.brand, w, h, project.aspectRatio === '9:16');
  }
}

function findActiveDialogue(scene: Scene, localT: number): DialogueClip | undefined {
  return scene.dialogues.find(
    (d) => localT >= d.startTime && localT <= d.startTime + Math.max(0.4, d.duration)
  );
}

function findEntranceAction(actions: ActionClip[], actor: SceneActor): ActionClip | undefined {
  return actions.find(
    (a) =>
      (a.actorId === actor.id || a.actorId === actor.characterId) &&
      (a.fromX !== undefined || a.fromY !== undefined)
  );
}

export interface ShotCameraState {
  zoom: number;
  focusX: number;
  focusY: number;
  shakeX: number;
  shakeY: number;
}

/** Tính trạng thái camera tại localT từ danh sách góc máy (giữ góc cuối nếu vượt quá). */
export function computeShotCamera(shots: CameraShot[], localT: number): ShotCameraState {
  let shot = shots[0];
  for (const s of shots) {
    if (localT >= s.startTime) shot = s;
  }
  const p = Math.min(1, Math.max(0, (localT - shot.startTime) / Math.max(0.1, shot.duration)));
  let e = p;
  if (shot.ease === 'smooth') e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  else if (shot.ease === 'punch') e = 1 - Math.pow(1 - Math.min(1, p * 3.2), 3);
  const zoom = shot.zoomFrom + (shot.zoomTo - shot.zoomFrom) * e;
  const fx0 = shot.focusFromX ?? shot.focusX;
  const fy0 = shot.focusFromY ?? shot.focusY;
  const focusX = fx0 + (shot.focusX - fx0) * e;
  const focusY = fy0 + (shot.focusY - fy0) * e;
  const shakeAmt = (shot.shake ?? 0) * Math.max(0, 1 - p * 1.6) * 0.012;
  const t = localT * 38;
  return {
    zoom,
    focusX,
    focusY,
    shakeX: shakeAmt * Math.sin(t),
    shakeY: shakeAmt * Math.cos(t * 1.3),
  };
}

function findActiveAction(
  actions: ActionClip[],
  actor: SceneActor,
  localT: number
): ActionClip | undefined {
  return actions.find(
    (a) =>
      (a.actorId === actor.id || a.actorId === actor.characterId) &&
      localT >= a.startTime &&
      localT <= a.startTime + Math.max(0.2, a.duration)
  );
}

function drawTextClipOverlay(
  ctx: CanvasCtx2D,
  tc: TextClip,
  elapsed: number,
  w: number,
  h: number,
  artStyle: MovieProject['artStyle'],
  isSelected: boolean
) {
  const px = tc.x * w;
  const py = tc.y * h;
  const scaleFactor = h / 1080;
  const fontSize = Math.max(16, Math.round((tc.fontSize || 42) * scaleFactor));

  let displayText = tc.text;
  if (tc.effect === 'typewriter') {
    const chars = Math.max(1, Math.floor(elapsed * 22));
    displayText = tc.text.slice(0, chars);
  }

  let alpha = 1;
  let scale = 1;
  if (tc.effect === 'fade') alpha = Math.min(1, elapsed * 3.5);
  if (tc.effect === 'pop') {
    const p = Math.min(1, elapsed * 5);
    scale = p < 0.7 ? (p / 0.7) * 1.12 : 1.12 - ((p - 0.7) / 0.3) * 0.12;
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px, py);
  ctx.scale(scale, scale);
  ctx.font = getFontString(fontSize, '800', artStyle);
  const lines = wrapVietnameseText(ctx, displayText, w * 0.75);
  const lineH = fontSize * 1.28;
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize * 2);
  const boxW = maxLineW + fontSize * 1.1;
  const boxH = lines.length * lineH + fontSize * 0.6;

  if (tc.bgColor && tc.bgColor !== 'transparent') {
    drawStyledRect(
      ctx,
      -boxW / 2,
      -boxH / 2,
      boxW,
      boxH,
      tc.bgColor,
      artStyle,
      tc.style === 'stamp' ? 4 : 2.5,
      12
    );
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = -((lines.length - 1) * lineH) / 2;
  for (let i = 0; i < lines.length; i++) {
    const ly = startY + i * lineH;
    if (!tc.bgColor || tc.bgColor === 'transparent') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(4, fontSize * 0.18);
      ctx.lineJoin = 'round';
      ctx.strokeText(lines[i], 0, ly);
    }
    ctx.fillStyle = tc.color || '#ffffff';
    ctx.fillText(lines[i], 0, ly);
  }

  if (isSelected) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-boxW / 2 - 6, -boxH / 2 - 6, boxW + 12, boxH + 12);
  }
  ctx.restore();
}

/** Mốc thời gian từng chữ: dùng wordTimings thật nếu có, nếu không ước lượng đều theo độ dài chữ. */
export function getDialogueWordTimings(dlg: DialogueClip): WordTiming[] {
  if (dlg.wordTimings && dlg.wordTimings.length > 0) return dlg.wordTimings;
  const words = dlg.text.split(/\s+/).filter(Boolean);
  const total = Math.max(0.4, dlg.audioDuration || dlg.duration || words.length / 2.4);
  const weights = words.map((wd) => 1 + wd.length * 0.12);
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let cur = 0;
  return words.map((word, i) => {
    const d = (weights[i] / sum) * total;
    const wt = { word, startSec: cur, endSec: cur + d };
    cur += d;
    return wt;
  });
}

function drawKineticCaption(
  ctx: CanvasCtx2D,
  dlg: DialogueClip,
  rel: number,
  w: number,
  h: number,
  project: MovieProject,
  style: 'karaoke' | 'bounce'
) {
  const timings = getDialogueWordTimings(dlg);
  if (timings.length === 0) return;
  let idx = timings.findIndex((t) => rel >= t.startSec && rel < t.endSec);
  if (idx < 0) idx = rel < timings[0].startSec ? 0 : timings.length - 1;

  const vertical = project.aspectRatio === '9:16';
  const chunkSize = style === 'bounce' ? (vertical ? 3 : 5) : vertical ? 6 : 10;
  const chunkStart = Math.floor(idx / chunkSize) * chunkSize;
  const chunk = timings.slice(chunkStart, chunkStart + chunkSize);
  const base = vertical ? w * (style === 'bounce' ? 0.075 : 0.05) : h * (style === 'bounce' ? 0.07 : 0.048);
  const fontSize = Math.round(base);
  const baseY = h * (vertical ? (style === 'bounce' ? 0.7 : 0.82) : 0.88);

  ctx.save();
  ctx.font = getFontString(fontSize, '800', project.artStyle);
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const space = fontSize * 0.32;
  const shown = chunk.map((t) => (style === 'bounce' ? t.word.toUpperCase() : t.word));
  const widths = shown.map((t) => ctx.measureText(t).width);
  const maxW = w * 0.88;
  // Ngắt dòng trong cụm
  const lines: number[][] = [[]];
  let lineW = 0;
  widths.forEach((wd, i) => {
    if (lineW > 0 && lineW + space + wd > maxW) {
      lines.push([]);
      lineW = 0;
    }
    lines[lines.length - 1].push(i);
    lineW += (lineW > 0 ? space : 0) + wd;
  });
  const lineH = fontSize * 1.22;
  lines.forEach((line, li) => {
    const totalW = line.reduce((a, i) => a + widths[i], 0) + space * (line.length - 1);
    let x = (w - totalW) / 2;
    const y = baseY - (lines.length - 1 - li) * lineH;
    for (const i of line) {
      const globalIdx = chunkStart + i;
      const isCur = globalIdx === idx;
      const spoken = globalIdx <= idx;
      let scale = 1;
      if (style === 'bounce' && isCur) {
        const p = Math.min(1, (rel - timings[globalIdx].startSec) / 0.12);
        scale = 1 + 0.18 * Math.sin(p * Math.PI);
      }
      ctx.save();
      ctx.translate(x + widths[i] / 2, y);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(10, 10, 12, 0.95)';
      ctx.lineWidth = Math.max(6, fontSize * 0.26);
      ctx.strokeText(shown[i], 0, 0);
      ctx.fillStyle = isCur ? '#facc15' : style === 'karaoke' && !spoken ? 'rgba(255,251,235,0.7)' : '#fffbeb';
      ctx.fillText(shown[i], 0, 0);
      ctx.restore();
      x += widths[i] + space;
    }
  });
  ctx.restore();
}

function drawSubtitleBar(
  ctx: CanvasCtx2D,
  dlg: DialogueClip,
  w: number,
  h: number,
  aspectRatio: MovieProject['aspectRatio'],
  artStyle: MovieProject['artStyle']
) {
  const fullText =
    dlg.speakerName && dlg.characterId !== 'narrator'
      ? `${dlg.speakerName}: ${dlg.text}`
      : dlg.text;

  const fontSize = aspectRatio === '9:16' ? Math.round(w * 0.044) : Math.round(h * 0.044);
  ctx.save();
  ctx.font = getFontString(fontSize, '800', artStyle);
  const maxWidth = w * (aspectRatio === '9:16' ? 0.86 : 0.8);
  const lines = wrapVietnameseText(ctx, fullText, maxWidth).slice(0, 3);
  const lineH = fontSize * 1.25;
  const baseY = h * (aspectRatio === '9:16' ? 0.84 : 0.91);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let i = 0; i < lines.length; i++) {
    const ly = baseY - (lines.length - 1 - i) * lineH;
    ctx.strokeStyle = 'rgba(15, 12, 10, 0.92)';
    ctx.lineWidth = Math.max(5, fontSize * 0.24);
    ctx.strokeText(lines[i], w / 2, ly);
    ctx.fillStyle = '#fffbeb';
    ctx.fillText(lines[i], w / 2, ly);
  }
  ctx.restore();
}

export function hitTestStage(
  project: MovieProject,
  sceneIndex: number,
  localTimeSec: number,
  normX: number,
  normY: number
): SelectionState | null {
  const scene = project.scenes[sceneIndex];
  if (!scene) return null;
  const res = getResolution(project.aspectRatio, 1);
  const px = normX * res.width;
  const py = normY * res.height;

  // 1. Check TextClips top-down
  for (let i = scene.texts.length - 1; i >= 0; i--) {
    const tc = scene.texts[i];
    if (localTimeSec < tc.startTime || localTimeSec > tc.startTime + tc.duration) continue;
    const cx = tc.x * res.width;
    const cy = tc.y * res.height;
    if (Math.abs(px - cx) < res.width * 0.24 && Math.abs(py - cy) < res.height * 0.08) {
      return { kind: 'text', id: tc.id };
    }
  }

  // 2. Check Props
  for (let i = scene.props.length - 1; i >= 0; i--) {
    const prop = scene.props[i];
    if (localTimeSec < prop.startTime || localTimeSec > prop.startTime + prop.duration) continue;
    const pos = projectActorCoords(prop.x, prop.y, res.width, res.height, project.aspectRatio);
    const half = pos.unit * 0.24 * (prop.scale || 1);
    if (Math.abs(px - pos.px) <= half && Math.abs(py - pos.py) <= half) {
      return { kind: 'prop', id: prop.id };
    }
  }

  // 3. Check Actors (front to back = highest y first)
  const actors = [...scene.actors].sort((a, b) => b.y - a.y);
  for (const actor of actors) {
    const pos = projectActorCoords(actor.x, actor.y, res.width, res.height, project.aspectRatio);
    const bw = pos.unit * actor.scale * 0.56;
    const bh = pos.unit * actor.scale * 1.18;
    if (px >= pos.px - bw / 2 && px <= pos.px + bw / 2 && py >= pos.py - bh && py <= pos.py) {
      return { kind: 'actor', id: actor.id };
    }
  }

  return null;
}
