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
import { actorFacing, isHostCharacter, parallaxBackgroundTransform, stageX } from './staging25d.js';
import { drawBackground } from './backgrounds.js';
import { drawCharacter, getCharacterPreset } from './characters.js';
import { drawProp } from './props.js';
import { buildCrowdMembers, crowdVisible } from './crowd.js';
import { drawLightSources, drawSceneLighting } from './lighting.js';
import { drawBehindHero, drawPovHands } from './povShots.js';
import { drawBrandWatermark } from '../brand/brandKit.js';
import { drawProjectSubtitle } from './captions.js';
import {
  type SceneTimeBound,
  type SelectionState,
  getDialogueWordTimings,
  getProjectDuration,
  getSceneBounds,
  locateSceneAtTime,
} from './timeline.js';
import {
  type CanvasCtx2D,
  drawPaperTextureOverlay,
  drawStyledRect,
  getFontString,
  getResolution,
  projectActorCoords,
  wrapVietnameseText,
} from './styleUtils.js';

export type { SceneTimeBound, SelectionState };
export { getDialogueWordTimings, getProjectDuration, getSceneBounds, locateSceneAtTime };

export interface RenderFrameOptions {
  width?: number;
  height?: number;
  selection?: SelectionState | null;
  interactive?: boolean;
  imageCache?: Map<string, unknown>;
  /**
   * Lớp cần vẽ: 'all' (mặc định), 'stage' = bối cảnh + nhân vật + đạo cụ (không chữ/phụ đề/logo),
   * 'background' = chỉ bối cảnh (ảnh xem trước bảng phân cảnh).
   */
  layers?: 'all' | 'stage' | 'background';
}

export { isHostCharacter };

/**
 * Ánh xạ âm tiết tiếng Việt sang 6 khẩu hình (viseme 0..5):
 * 0 = mở rộng (A/Ă/Â), 1 = tròn lớn (O/Ô/Ơ), 2 = tròn nhỏ (U/Ư),
 * 3 = ngang cười (E/Ê/I/Y), 4 = khép môi (M/B/P), 5 = trung tính.
 */
export function getVietnameseViseme(word: string, progress = 0.5): number {
  const clean = (word || '').toLowerCase().replace(/[^a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/g, '');
  if (!clean) return 5;
  const clamped = Math.max(0, Math.min(0.999, progress));
  const idx = Math.min(clean.length - 1, Math.floor(clamped * clean.length));
  const charAt = clean[idx];

  const classify = (ch: string): number | null => {
    if ('aăâáàảãạắằẳẵặấầẩẫậ'.includes(ch)) return 0;
    if ('oôơóòỏõọốồổỗộớờởỡợ'.includes(ch)) return 1;
    if ('uưúùủũụứừửữự'.includes(ch)) return 2;
    if ('eêiyéèẻẽẹếềểễệíìỉĩịýỳỷỹỵ'.includes(ch)) return 3;
    if ('mbp'.includes(ch)) return 4;
    return null;
  };

  if (clamped < 0.22 && (clean[0] === 'm' || clean[0] === 'b' || clean[0] === 'p')) return 4;
  if (clamped > 0.78 && (clean.endsWith('m') || clean.endsWith('p'))) return 4;

  const direct = classify(charAt);
  if (direct !== null) return direct;
  // Tìm nguyên âm gần nhất trong âm tiết
  for (const ch of clean) {
    const v = classify(ch);
    if (v !== null && v !== 4) return v;
  }
  return 5;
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
  // Quá cuối cảnh (đang trong lúc chuyển sang cảnh sau): máy quay trôi tiếp rất nhẹ thay vì khựng lại
  const overrun = Math.max(0, localT - scene.duration);
  const drift = 1 + overrun * 0.05;
  const shotCam = scene.shots && scene.shots.length > 0 ? computeShotCamera(scene.shots, localT) : null;
  /** 2.5D: lớp nền được vẽ với phép biến đổi riêng (thị sai) rồi mới áp máy quay cho nhân vật */
  let backgroundCam: { tx: number; ty: number; scale: number } | null = null;
  let applyStageCam = () => {};
  if (shotCam) {
    // Đưa điểm focus vào giữa khung, kẹp lại để không lộ mép nền
    const z = Math.max(1, shotCam.zoom) * drift;
    const half = 0.5 / z;
    const fx = Math.min(1 - half, Math.max(half, shotCam.focusX));
    const fy = Math.min(1 - half, Math.max(half, shotCam.focusY));
    applyStageCam = () => {
      ctx.translate(w / 2 + shotCam.shakeX * w, h / 2 + shotCam.shakeY * h);
      ctx.scale(z, z);
      ctx.translate(-fx * w, -fy * h);
    };
    if (project.depthMode !== 'flat' && z > 1.02) {
      const floorY = scene.actors.length ? Math.max(...scene.actors.map((a) => a.y)) : 0.85;
      backgroundCam = parallaxBackgroundTransform(w, h, z, fx, fy, shotCam.shakeX, shotCam.shakeY, floorY);
    }
    if (!backgroundCam) applyStageCam();
  } else {
    const progress = Math.min(1, Math.max(0, localT) / Math.max(0.5, scene.duration));
    const ease = progress * (2 - progress);
    const zoom =
      (scene.camera?.startZoom ?? 1) +
      ((scene.camera?.endZoom ?? 1) - (scene.camera?.startZoom ?? 1)) * ease;
    const panX = (scene.camera?.panX ?? 0) * ease * w;
    const panY = (scene.camera?.panY ?? 0) * ease * h;

    ctx.translate(w / 2 + panX, h / 2 + panY);
    ctx.scale(zoom * drift, zoom * drift);
    ctx.translate(-w / 2, -h / 2);
  }

  // 1. Background (hỗ trợ cả bối cảnh AI tự vẽ trong project.customBackgrounds)
  if (backgroundCam) {
    ctx.save();
    ctx.translate(backgroundCam.tx, backgroundCam.ty);
    ctx.scale(backgroundCam.scale, backgroundCam.scale);
  }
  drawBackground(
    ctx,
    scene.backgroundId,
    w,
    h,
    globalTimeSec,
    scene.timeOfDay ?? 'day',
    project.artStyle,
    scene.atmosphere ?? 'none',
    project.customBackgrounds,
    scene.backgroundVariant
  );
  if (backgroundCam) {
    ctx.restore();
    applyStageCam();
  }

  // 2. Active dialogue for lip-sync
  const activeDialogue = findActiveDialogue(scene, localT);
  const layers = options.layers ?? 'all';
  if (layers === 'background') {
    ctx.restore();
    return activeDialogue;
  }

  // Góc máy nhập vai đang chạy: nhân vật chính được thay bằng đôi tay / tấm lưng ở tiền cảnh
  const pov = scene.shots?.length ? activePovShot(scene, localT) : undefined;
  const hero = pov ? scene.actors.find((a) => a.id === pov.heroActorId) : undefined;

  // 3. Actors sorted by Y (depth)
  const actorsSorted = [...scene.actors].filter((a) => a !== hero).sort((a, b) => a.y - b.y);
  // Lời người kể (narrator) do người dẫn chuyện trên hình nói: chỉ nhép môi 1 người dẫn đầu tiên
  const narratorHostId =
    activeDialogue?.characterId === 'narrator' && !scene.actors.some((a) => a.characterId === 'narrator' || a.id === 'narrator')
      ? scene.actors.find((a) =>
          isHostCharacter(a.characterId, project.characters.find((c) => c.id === a.characterId) ?? getCharacterPreset(a.characterId))
        )?.id
      : undefined;
  const drawActor = (actor: SceneActor) => {
    const charDef =
      project.characters.find((c) => c.id === actor.characterId) ??
      getCharacterPreset(actor.characterId);

    const activeAction = findActiveAction(scene.actions, actor, localT);
    const anim = activeAction?.animation ?? actor.animation ?? 'idle';
    const emotion = activeAction?.emotion ?? actor.emotion ?? 'neutral';
    const holding = activeAction?.holding ?? actor.holding;

    let nx = stageX(actor, scene.actions, localT);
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
      (activeDialogue.characterId === actor.characterId ||
        activeDialogue.characterId === actor.id ||
        actor.id === narratorHostId)
    ) {
      const rel = localT - activeDialogue.startTime;
      const timings = activeDialogue.wordTimings;
      if (timings && timings.length > 0) {
        const hit = timings.find((wt) => rel >= wt.startSec && rel <= wt.endSec);
        if (hit) {
          mouthOpen = 0.55 + 0.4 * Math.abs(Math.sin(rel * 22));
          const span = Math.max(0.05, hit.endSec - hit.startSec);
          mouthShape = getVietnameseViseme(hit.word, (rel - hit.startSec) / span);
        }
      } else {
        mouthOpen = 0.35 + 0.45 * Math.abs(Math.sin(rel * 15));
        mouthShape = Math.floor(rel * 8) % 6;
      }
    }

    const facing = actorFacing(project, scene, actor, localT);
    drawCharacter(ctx, charDef, {
      px: pos.px,
      py: pos.py,
      unit: pos.unit,
      scale: actor.scale,
      flipX: facing.flipX,
      yaw: facing.yaw,
      emotion,
      animation: anim,
      timeSec: globalTimeSec,
      mouthOpen,
      mouthShape,
      artStyle: project.artStyle,
      holding,
      isSelected:
        options.interactive &&
        options.selection?.kind === 'actor' &&
        options.selection.id === actor.id,
    });
  };

  // Vật phát sáng (đèn, nến, lửa) đứng sau nhân vật
  if (scene.lights?.length) drawLightSources(ctx, scene, w, h, globalTimeSec, project.artStyle);

  // Diễn viên + quần chúng, xếp theo chiều sâu (y nhỏ = xa hơn, vẽ trước)
  type Drawable = { y: number; order: number; draw: () => void };
  const drawables: Drawable[] = actorsSorted.map((a, i) => ({ y: a.y, order: i, draw: () => drawActor(a) }));
  for (const g of scene.crowd ?? []) {
    if (!crowdVisible(g, localT)) continue;
    const members = buildCrowdMembers(project, g);
    const hands: { x: number; y: number }[] = [];
    let drawn = 0;
    members.forEach((m, k) => {
      drawables.push({
        y: m.y - 0.0001 * k,
        order: 1000 + k,
        draw: () => {
          const pos = projectActorCoords(m.x, m.y, w, h, project.aspectRatio);
          const r = drawCharacter(ctx, m.char, {
            px: pos.px,
            py: pos.py,
            unit: pos.unit,
            scale: m.scale,
            flipX: m.flipX,
            emotion: m.emotion,
            animation: m.animation,
            timeSec: globalTimeSec,
            phase: m.phase,
            artStyle: project.artStyle,
            holding: g.holding,
          });
          if (m.row === 0) hands.push(r.hands.front);
          drawn++;
          // Dây kéo: nối tay hàng đầu tới vật được kéo, vẽ ngay sau người cuối cùng của nhóm
          if (drawn === members.length && g.ropeToX !== undefined && hands.length > 0) {
            const pts = [...hands].sort((p1, p2) => p1.x - p2.x);
            const end = { x: g.ropeToX * w, y: pts.reduce((a2, p) => a2 + p.y, 0) / pts.length + h * 0.01 };
            const seq = end.x < pts[0].x ? [end, ...pts] : [...pts, end];
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (const [col, lwK] of [['#3b2a1a', 0.012], ['#c8a165', 0.007]] as const) {
              ctx.strokeStyle = col;
              ctx.lineWidth = Math.max(2, h * lwK);
              ctx.beginPath();
              ctx.moveTo(seq[0].x, seq[0].y);
              for (let q = 1; q < seq.length; q++) ctx.lineTo(seq[q].x, seq[q].y);
              ctx.stroke();
            }
            ctx.restore();
          }
        },
      });
    });
  }
  drawables.sort((a, b) => a.y - b.y || a.order - b.order);
  for (const d of drawables) d.draw();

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
      imageCache: options.imageCache,
    });
  }

  // Ánh sáng: quầng sáng ấm + tối dần (sau nhân vật & đạo cụ, trước chữ)
  if (scene.lights?.length) drawSceneLighting(ctx, scene, w, h, globalTimeSec);

  ctx.restore();

  // Tiền cảnh nhập vai (tọa độ màn hình, không theo máy quay)
  if (pov && hero) {
    const heroDef = project.characters.find((c) => c.id === hero.characterId) ?? getCharacterPreset(hero.characterId);
    if (pov.pov === 'hands') drawPovHands(ctx, heroDef, pov.heroItem, w, h, globalTimeSec, project.artStyle);
    else {
      const hx = stageX(hero, scene.actions, localT);
      const side: -1 | 1 = hx <= pov.focusX ? -1 : 1;
      const speaking = !!activeDialogue && (activeDialogue.characterId === hero.characterId || activeDialogue.characterId === hero.id);
      drawBehindHero(ctx, heroDef, side, w, h, globalTimeSec, project.artStyle, speaking);
    }
  }

  // 5. Text / Callout overlays (screen space)
  for (const tc of layers === 'all' ? scene.texts : []) {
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
    // Cảnh trước TIẾP TỤC chuyển động (nhân vật, mây, máy quay) trong lúc chuyển — không đứng hình
    const prevLocalT = prevScene.duration + localT;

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
      // Cảnh cũ lao về phía máy (hoặc lùi xa) trong lúc cảnh mới hiện ra — cảm giác "xuyên qua"
      ctx.save();
      const ps = transition === 'zoom' ? 1 + tp * 0.45 : transition === 'zoom-out' ? 1 - tp * 0.2 : 1 + tp * 0.25;
      ctx.translate(w / 2, h / 2);
      ctx.scale(ps, ps);
      ctx.translate(-w / 2, -h / 2);
      drawSingleSceneContent(ctx, project, prevScene, prevLocalT, globalTimeSec, w, h, {
        ...options,
        interactive: false,
      });
      ctx.restore();
      ctx.save();
      const s =
        transition === 'zoom'
          ? 1.08 - tp * 0.08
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
    } else if (transition === 'rewind') {
      // Tua lại: cảnh trước chạy NGƯỢC nhanh, mất màu, sọc nhiễu + nhãn "◀◀ TUA LẠI"; cuối cùng lóe trắng sang cảnh mới
      if (rawP < 0.8) {
        const back = Math.max(0, prevScene.duration - (localT / transDur) * Math.min(prevScene.duration, 8));
        const tear = Math.sin(localT * 53) * w * 0.012;
        ctx.save();
        ctx.translate(tear, 0);
        drawSingleSceneContent(ctx, project, prevScene, back, globalTimeSec, w, h, { ...options, interactive: false });
        ctx.restore();
        drawRewindOverlay(ctx, w, h, localT, rawP / 0.8);
        activeDialogue = findActiveDialogue(scene, localT);
      } else {
        activeDialogue = drawSingleSceneContent(ctx, project, scene, localT, globalTimeSec, w, h, options);
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - (rawP - 0.8) / 0.2).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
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

  // 7. Phụ đề đa kiểu (kiểu riêng từng câu thoại hoặc kiểu chung của phim)
  const overlays = (options.layers ?? 'all') === 'all';
  if (overlays && project.showSubtitles && activeDialogue) {
    drawProjectSubtitle(
      ctx,
      activeDialogue,
      localT - activeDialogue.startTime,
      w,
      h,
      project,
      getDialogueWordTimings
    );
  }

  // 8. Logo chìm của kênh (brand kit)
  if (overlays && project.brand?.watermark) {
    drawBrandWatermark(
      ctx,
      project.brand,
      w,
      h,
      project.aspectRatio === '9:16',
      options.imageCache
    );
  }
}

/**
 * Bảng thông số kiểu game (POV nhập vai): nhãn nhỏ phía trên, giá trị to phía dưới.
 * Chữ dạng "NHÃN|GIÁ TRỊ"; giá trị mở đầu bằng số thì đếm dần từ 0 lên trong ~0,7 giây.
 */
function drawHudText(
  ctx: CanvasCtx2D,
  tc: TextClip,
  elapsed: number,
  px: number,
  py: number,
  fontSize: number,
  artStyle: MovieProject['artStyle'],
  isSelected: boolean
) {
  const [rawLabel, rawValue] = tc.text.includes('|') ? tc.text.split('|', 2) : ['', tc.text];
  const label = rawLabel.trim();
  let value = rawValue.trim();
  const m = /^(\d{1,3}(?:[.,]\d{3})+|\d+)(.*)$/.exec(value);
  // Năm (4 chữ số đứng riêng) không đếm, giữ nguyên
  if (m && !/^\d{4}$/.test(m[1]) && elapsed < 0.7) {
    const target = Number(m[1].replace(/[.,]/g, ''));
    const p = Math.min(1, elapsed / 0.7);
    const n = Math.round(target * (1 - Math.pow(1 - p, 3)));
    const sep = m[1].includes('.') ? '.' : m[1].includes(',') ? ',' : '';
    value = (sep ? n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(n)) + m[2];
  }
  const pop = Math.min(1, elapsed * 6);
  const scale = pop < 0.7 ? 0.6 + (pop / 0.7) * 0.5 : 1.1 - ((pop - 0.7) / 0.3) * 0.1;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(scale, scale);
  ctx.font = getFontString(fontSize, '800', artStyle);
  const vw = ctx.measureText(value).width;
  const lf = Math.round(fontSize * 0.42);
  ctx.font = getFontString(lf, 'bold', artStyle);
  const lw = label ? ctx.measureText(label).width : 0;
  const boxW = Math.max(vw, lw) + fontSize * 0.9;
  const boxH = fontSize * 1.25 + (label ? lf * 1.3 : 0);
  const x0 = -boxW / 2;
  const y0 = -boxH / 2;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(x0, y0, boxW, boxH);
  ctx.strokeStyle = tc.bgColor && tc.bgColor !== 'transparent' ? tc.bgColor : '#fbbf24';
  ctx.lineWidth = Math.max(2, fontSize * 0.06);
  ctx.strokeRect(x0, y0, boxW, boxH);
  // Góc nhấn kiểu giao diện game
  ctx.fillStyle = ctx.strokeStyle;
  const c = fontSize * 0.22;
  ctx.fillRect(x0 - ctx.lineWidth, y0 - ctx.lineWidth, c, ctx.lineWidth * 2);
  ctx.fillRect(x0 + boxW - c + ctx.lineWidth, y0 + boxH - ctx.lineWidth, c, ctx.lineWidth * 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (label) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(label, 0, y0 + lf * 0.95);
  }
  ctx.font = getFontString(fontSize, '800', artStyle);
  ctx.fillStyle = tc.color || '#fde047';
  ctx.fillText(value, 0, y0 + (label ? lf * 1.3 : 0) + fontSize * 0.66);
  if (isSelected) {
    ctx.strokeStyle = '#facc15';
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x0 - 6, y0 - 6, boxW + 12, boxH + 12);
  }
  ctx.restore();
}

/** Góc máy nhập vai đang chạy tại localT (nếu có) */
export function activePovShot(scene: Scene, localT: number): CameraShot | undefined {
  let shot: CameraShot | undefined;
  for (const s of scene.shots ?? []) if (localT >= s.startTime) shot = s;
  return shot?.pov && shot.heroActorId ? shot : undefined;
}

/** Lớp phủ băng hình tua ngược: mất màu, sọc quét, dải nhiễu chạy dọc, nhãn ◀◀ TUA LẠI */
function drawRewindOverlay(ctx: CanvasCtx2D, w: number, h: number, t: number, p: number) {
  ctx.save();
  // Mất màu + ám xanh lạnh
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = `rgba(128,128,128,${(0.55 + 0.35 * p).toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(30, 50, 90, 0.18)';
  ctx.fillRect(0, 0, w, h);
  // Sọc quét ngang
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  const step = Math.max(3, Math.round(h / 180));
  for (let y = 0; y < h; y += step * 2) ctx.fillRect(0, y, w, step);
  // Dải nhiễu trắng trôi từ dưới lên
  const bandY = h - ((t * 1.7) % 1) * h * 1.2;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, bandY, w, h * 0.045);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(0, bandY + h * 0.06, w, h * 0.012);
  // Nhãn ◀◀ TUA LẠI (nhấp nháy nhẹ)
  const fs = Math.round(h * 0.055);
  ctx.font = getFontString(fs, '800');
  ctx.textBaseline = 'middle';
  // Ký hiệu ◀◀ vẽ bằng hình (phông chữ máy chủ có thể thiếu glyph)
  const label = 'TUA LẠI';
  const icon = fs * 1.25;
  const tw = ctx.measureText(label).width + icon;
  const bx = w * 0.05;
  const by = h * 0.08;
  if (Math.sin(t * 9) > -0.6) {
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(bx - fs * 0.35, by - fs * 0.7, tw + fs * 0.7, fs * 1.4);
    ctx.fillStyle = '#ffffff';
    for (const ox of [0, fs * 0.5]) {
      ctx.beginPath();
      ctx.moveTo(bx + ox, by);
      ctx.lineTo(bx + ox + fs * 0.5, by - fs * 0.36);
      ctx.lineTo(bx + ox + fs * 0.5, by + fs * 0.36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillText(label, bx + icon, by);
  }
  ctx.restore();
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
  if (tc.style === 'hud') {
    drawHudText(ctx, tc, elapsed, px, py, fontSize, artStyle, isSelected);
    return;
  }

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
