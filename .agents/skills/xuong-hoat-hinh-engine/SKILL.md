---
name: xuong-hoat-hinh-engine
description: >-
  Guides extending and maintaining Xưởng Hoạt Hình Code's isomorphic 2D Canvas animation engine
  (characters, backgrounds, props, 8 subtitle styles, transitions, and AI custom visuals). Use when
  adding or modifying rendering code under shared/engine/, shared/director/, client/src/components/studio/,
  or server/services/exportService.ts so browser preview and MP4 export stay visually identical.
---

# Xưởng Hoạt Hình Engine Skill

The rendering engine in `shared/engine/` is **isomorphic**: the exact same draw functions drive live preview on the browser HTML5 Canvas and server-side MP4 frame rendering on `@napi-rs/canvas`.

## Non-Negotiable Architecture Rules

1. **Zero DOM or Browser Globals in `shared/engine/`**:
   - Never call `document`, `window`, `HTMLImageElement`, `Image`, or `requestAnimationFrame` inside `shared/engine/`.
   - Always accept `CanvasCtx2D` from `shared/engine/styleUtils.ts`.
   - Pass external raster assets (logo PNGs, custom prop images) through `RenderFrameOptions.imageCache` (populated by `client/src/utils/imageCache.ts` on client and `preloadProjectImages` in `server/services/exportService.ts` on server).

2. **Import Path Conventions**:
   - Inside `shared/` and `server/`: always use relative imports with `.js` extensions (`import ... from './styleUtils.js'`).
   - Inside `client/`: use the `@shared/*` path alias (`import ... from '@shared/engine/renderFrame'`).

3. **Vietnamese Typography & Lip Sync**:
   - System/exported fonts for server rendering are registered by `ensureCanvasFonts()` in `server/services/exportService.ts` (reads `assets/fonts/` and OS font directories). Test Vietnamese diacritics on server canvas after typography changes.
   - Talking mouth shapes are mapped deterministically via `getVietnameseViseme()` in `shared/engine/renderFrame.ts`.

## Extension Playbook

### Adding Backgrounds
1. Implement procedural drawing in `shared/engine/backgrounds.ts` or `shared/engine/backgroundsExtra.ts` using deterministic coordinates relative to `(w, h)`.
2. Register metadata and smart scene-matching keywords in `shared/utils/backgroundDiversifier.ts`.
3. Update scene diversity expectations and verify all backgrounds render on `@napi-rs/canvas` via `tests/backgrounds.test.ts`.

### Adding Character Presets or Custom Visuals
1. Add parameterized `CharacterDef` presets in `shared/engine/characters.ts`.
2. **Important**: Append every newly released character preset ID to `LATER_PRESET_IDS` in `server/utils/storage.ts` so existing users' `data/characters.json` automatically receives new presets once (tracked in `data/characters-seen-presets.json`).
3. For AI-generated characters and backgrounds (`customLayers` on `back`/`body`/`head`, or `project.customBackgrounds` using safe primitives + 14 `ScenicMotif` presets), keep `shared/engine/customVisuals.ts` and `shared/director/aiVisualDesigner.ts` synchronized and schema-validated.

### Adding Subtitle Styles (`shared/engine/captions.ts`)
- All 8 subtitle styles (`classic`, `karaoke`, `bounce`, `highlight_box`, `cinema_bar`, `comic_bubble`, `neon_glow`, `typewriter`) live in `CAPTION_STYLE_CATALOG` and respect safe-zone bounds (`16:9` vs `9:16`), global `project.captionConfig`, and per-dialogue `DialogueClip.captionStyle` overrides.
- Check both aspect ratios on `@napi-rs/canvas` (especially safe margins in `9:16`) whenever editing `captions.ts`.

### Adding Props or Transitions
- Add props in `shared/engine/props.ts` / `propsExtra.ts` and transitions in `shared/engine/transitions.ts`.
- Keep all UI strings, tooltips, and labels in Vietnamese.

## Verification Steps
1. Run targeted engine & rendering tests:
   `npx vitest run tests/backgrounds.test.ts tests/transitions.test.ts tests/aiVisualDesigner.test.ts tests/upgrades.test.ts`
2. Verify full type-checking and Vite client bundle:
   `npm run build`
