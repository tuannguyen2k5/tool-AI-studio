# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

"Xưởng Hoạt Hình Code" — a local web app for producing 2D animated YouTube/TikTok videos drawn entirely with procedural Canvas 2D code (no image assets). AI writes scripts as JSON, Edge Neural TTS voices them, and the server renders MP4 (16:9 and 9:16) + `.srt`. UI text, error messages and comments are in Vietnamese; keep new user-facing strings in Vietnamese.

## Commands

- `npm run dev` — runs the Express API (`tsx watch server/index.ts`, port 3001) and the Vite client (port 5173, proxies `/api` and `/media` to 3001) together.
- `npm run build` — `tsc --noEmit` type check over everything, then Vite build to `client/dist`.
- `npm start` — production server on 3001; serves `client/dist` if it exists.
- `npm test` — Vitest (`tests/**/*.test.ts`, node environment).
- Single test file: `npx vitest run tests/srt.test.ts`; single test by name: `npx vitest run -t "<name>"`.
- End-to-end check (real TTS + full export through ffmpeg): `npx tsx scripts/verify-e2e.ts`. It writes scratch output to `$SCRATCH_DIR` (default: OS temp dir `xuong-hoat-hinh-e2e`).

Runtime requirements: Node 20+, Python 3.10+ with `pip install edge-tts` on PATH as `python`. FFmpeg comes from `ffmpeg-static`.

## Architecture

Three TypeScript trees share one `tsconfig.json`: `shared/`, `server/`, `client/src/`. The client imports shared code via the `@shared/*` alias (configured in tsconfig, `client/vite.config.ts` and `vitest.config.ts`); the server imports it with relative paths and `.js` extensions (ESM, `"type": "module"`).

**The rendering engine is shared and isomorphic.** `shared/engine/renderFrame.ts` (`renderMovieFrame`) draws a whole frame at a given time onto any 2D context (`CanvasCtx2D` in `styleUtils.ts`). The same function drives:
- the live studio preview (`client/src/components/studio/StageCanvas.tsx`) and thumbnails (`ThumbnailModal.tsx`) on a browser canvas, and
- the MP4 export (`server/services/exportService.ts`) on `@napi-rs/canvas`, which pipes raw RGBA frames to ffmpeg's stdin.

So engine code (`backgrounds.ts` + `backgroundsExtra.ts`, `characters.ts`, `props.ts` + `propsExtra.ts`, `transitions.ts`) must not touch DOM/browser-only APIs, and a visual change shows up identically in preview and export. Server-side fonts are registered from `C:/Windows/Fonts` in `ensureCanvasFonts()`.

Audio works the same way: `shared/audio/proceduralAudio.ts` synthesizes BGM/SFX in code and mixes them (with ducking under dialogue) — used by `client/src/utils/audioPlayer.ts` for playback and by the export service to build a master WAV.

**Data model** lives in `shared/types.ts`: `MovieProject` → `scenes[]` (each with duration, background, actors, and dialogue/text/action/prop clips, camera keyframes) plus optional `chapters` and `sources`. Scene timing is cumulative (`getSceneBounds`, `locateSceneAtTime`). Characters are parameterized `CharacterDef`s (presets in `shared/engine/characters.ts`), which keeps faces consistent across scenes. Presets added after the first release must be listed in `LATER_PRESET_IDS` in `server/utils/storage.ts` so existing libraries get them once (tracked in `data/characters-seen-presets.json`). History props `ban_do_tran` (animated battle map) and `moc_thoi_gian` (timeline from a `"1771 | 1789: …"` label) are placed by the director: a `moc_nam` beat in a scene mentioning ≥2 years becomes a timeline.

**AI script pipeline:** `shared/utils/promptBuilder.ts` builds the prompt and contains `repairAndValidateProjectJson` (lenient JSON repair + zod schema → normalized `MovieProject`). This is used both for API calls (`server/services/aiService.ts`, providers `gemini` | `claude` | `openai` — the OpenAI-compatible path also covers DeepSeek/Groq/Ollama via `openaiBaseUrl`) and for the "copy prompt → paste JSON" free mode in the client. Long videos are generated as an outline then per-chapter calls, merged and re-validated.

**Auto Director** (`shared/director/`): `scriptAnalyzer.ts` splits each scene's dialogue into beats (hook / question / number / list / contrast / reveal / warning / cta / explain…) timed from TTS word timings (or estimates) and maps keywords → props. `autoDirector.ts` (`directProject`) turns beats into `scene.shots` (camera shot list; supersedes the single `scene.camera` when present — rendered by `computeShotCamera` in `renderFrame.ts`), actor actions (walk-in via `ActionClip.fromX`), text callouts with SFX, props, transitions and a default `captionStyle`. Everything it creates has ids prefixed `dir_`, so re-running replaces only its own output; `project.director` records the intensity. It runs automatically after AI generation / JSON import (wizard option) and again inside `synthesizeProjectTts` when `project.director.enabled` (real word timings → re-timed shots). It skips the brand outro scene. **AI-assisted planning**: `shared/director/aiShotPlan.ts` builds a per-sentence prompt (`buildShotPlanPrompt`, chunked by `chunkScenesForPlan`), parses the reply (`parseShotPlan`) into `project.director.aiPlan` (camera/type/prop/text/emotion/animation/visual per beat, matched by index + `beatKey` of the sentence so edited sentences fall back to rules), and `applyShotPlanToAnalysis` feeds it into `directProject`. Server: `generateShotPlanWithAi` (called by `applyDirector` after AI generation unless `directorAi === false`) and `POST /api/ai/shot-plan` (`rawText` = free paste mode).

**Brand kit & formats**: `shared/brand/brandKit.ts` (`applyBrandKit` adds `project.brand` watermark drawn in `renderMovieFrame` + an outro scene with id `brand_outro`; the kit itself lives in `ChannelProfile.brandKit`). `shared/utils/formatVariants.ts` (`buildAspectVariant`) makes the other aspect ratio (reframe + re-direct + captions) for one-click dual export. The export manager runs jobs one at a time (promise chain). `server/services/batchService.ts` is the batch queue (AI → director → TTS → brand → export, persisted to `data/batch-queue.json`, routes under `/api/batch`).

**Shorts cutter** (`shared/shorts/shortsCutter.ts`): `suggestShortClips` scores windows of whole consecutive scenes (beat weights, strong-opener bonus) and picks the best non-overlapping 1–3 clips; `buildShortProject` slices them into a 9:16 project (`${id}-short${n}`, via `buildAspectVariant`) with a hook title and a "xem bản đầy đủ" CTA scene (`short_cta`). UI: `ShortsModal` (TopBar "Cắt Shorts"); `createShortCutFromProject` uses the same code.

**Fact check** (`shared/factcheck/factCheck.ts`): sentences with years/names/numbers (`listFactSentences`, ref `${sceneId}#${beatIndex}`) → AI prompt → `project.factCheck` report (verdict ok/doubtful/wrong/unverifiable, correction, source). Items match the script by `beatKey`, so edited sentences go stale; `factCheckQaIssues` feeds QA. Server `factCheckWithAi`, route `POST /api/ai/fact-check` (`rawText` = free paste mode). UI: `FactCheckPanel` on the Script page.

**Channel variety** (`shared/playbook/channelVariety.ts`): fingerprints a project (backgrounds, per-scene dominant beat sequence, hook style, opening words, cast, title pattern) and compares it with other same-niche projects (skipping its own `-shortN` family). Route `POST /api/projects/variety` loads all saved projects; UI `ChannelVarietyPanel`.

Other shared logic (pure, unit-tested): `shared/playbook/analyticsInsights.ts` (post-publish log stored in `ChannelProfile.analytics`), `shared/playbook/calendar.ts` (month grid, `autoSchedule` for `ContentPlanItem.scheduledDate`), `shared/utils/platformCaptions.ts` (per-platform caption prompt + lenient parser, `/api/ai/captions`), `shared/audio/voices.ts` (single Edge TTS voice catalog used by server and UI), `channelEvaluator.ts` (0–100 scoring for 4 platforms — YouTube, Shorts, TikTok, Facebook Reels — plus auto-applicable improvements; adding a platform means touching `PlatformId`/`ChannelEvaluation` in `types.ts`, `getPlatformEvaluation`, and the platform tabs in `ScriptAndEvalView`), `shared/playbook/beginnerAdvisor.ts` (beginner questionnaire → niche/platform/schedule/first-10-videos plan, `buildProfilePatchFromPlan` writes it into `ChannelProfile`), `qaChecker.ts`, `srt.ts`, `backgroundDiversifier.ts`, `characterPrompt.ts`, `nichePacks.ts` (6 niches), `channelPlaybook.ts`.

**Server** (`server/index.ts`, Express 5): routers under `/api/{projects,characters,settings,channel-profile,tts,ai,export}`; `/media/tts` and `/media/exports` serve files from `data/`. Export runs as an in-memory job (`exportManager`) with progress streamed over SSE at `/api/export/events/:jobId`.

**TTS:** `server/services/ttsService.ts` spawns `server/scripts/edge_tts_gen.py` (JSON on stdin) which writes an MP3 + JSON of word timings; results are cached in `data/tts-cache/` keyed by a hash of text/voice/rate/pitch. Word timings drive lip-sync. `settings.ttsProvider === 'azure'` switches to Azure Speech REST (key/region in settings; no word boundaries, so timings come from the aligner). Recorded/uploaded voices (`POST /api/tts/record`, `VoiceRecorder` in the inspector) are normalized by ffmpeg and get approximate word timings from `server/services/voiceAlign.ts` (silencedetect segments + syllable-weighted words); such dialogues have `voiceSource: 'recorded'` and are skipped by `synthesizeProjectTts`. Export calls `synthesizeProjectTts(..., trimSilence=false)` so it matches the preview.

**Persistence** is plain JSON files under `data/` (`server/utils/storage.ts`): `projects/*.json`, `characters.json`, `settings.json` (includes API keys), `channel-profile.json`. On startup, demo projects from `shared/demos/sampleProjects.ts` are seeded when `data/projects` is empty.

**Client** (React 19 + Zustand + Tailwind v4): single store `client/src/store/useStudioStore.ts` holds the open project, selection, playback time, undo/redo history and the active page (`MainTab`). There is no router: `App.tsx` switches views on `activeTab`. The shell is `components/layout/` (`Sidebar` with groups from `navConfig.tsx`, `TopBar` with project switcher + workflow steps on project pages); pages are home dashboard, onboarding (“Khởi đầu kênh”), create wizard, script & scoring, studio, character studio, batch production, playbook, monthly calendar, analytics. Shared UI classes (`ui-card`, `ui-btn ui-btn-primary`, `ui-chip`, `ui-input`) live in `client/src/index.css`.

To preview with the in-app browser, `.claude/launch.json` forces `PORT=3001` because the preview tool otherwise injects `PORT=5173` and the API server collides with Vite.
