---
name: xuong-hoat-hinh-autopilot
description: >-
  Guides maintaining, testing, and extending Xưởng Hoạt Hình Code's Closed-Loop Automation
  System (Autopilot), Publish Kit ZIP bundler, Quality Gate, and Webhook delivery. Use when
  modifying shared/autopilot/closedLoop.ts, server/services/autopilotService.ts,
  server/services/publishKitService.ts, server/routes/autopilot.ts, or AutopilotView.tsx.
---

# Xưởng Hoạt Hình Autopilot Skill

The Closed-Loop Autopilot automates the full channel cycle: **Analytics Learning → AI Ideation & Calendar Scheduling → Scripting, AI Visuals & TTS → Fact-check & Quality Gate → MP4 / Dual-Format / Shorts Export & Publish Kit `.zip` → Webhook Delivery & Old-Export Cleanup**.

## Architecture & Key Files

- **Pure Logic (`shared/autopilot/closedLoop.ts`)**:
  - `DEFAULT_AUTOPILOT_CONFIG`: Default schedule (`intervalHours: 24`, `minQueueSize: 3`, `durationSec: 60`, `aspectRatio: '9:16'`, `intensity: 'balanced'`, `minQualityScore: 65`, `cleanupOldExportsDays: 7`).
  - `buildChannelLearningBrief`: Aggregates `ChannelProfile.analytics`, projects, and `contentQueue` into `topTopics`, `weakTopics`, `existingTitles` (deduplicated), and `summaryPromptText`.
  - `buildAutoIdeationPrompt` & `parseAutoIdeasReply`: Prompts LLM for fresh JSON ideas and deduplicates against `existingTitles`.
  - `runClosedLoopQualityGate`: Combines `evaluateProjectForChannels` (`overallScore`), `analyzeChannelVariety` (`score`), `runProjectQa` (`error`/`warning` counts), and `FACT_DISPUTED` checks to return `{ passed, qualityScore, reasons }`.
- **Publish Kit Bundler (`server/services/publishKitService.ts`)**:
  - `createPublishKitZip(project, jobIds?, extraMp4Paths?)` creates a `.zip` in `EXPORTS_DIR` containing `metadata.txt`, `subtitles.srt`, `thumbnail.png`, and any completed MP4s. Reused by both `/api/export/publish-kit` and `autopilotService`.
- **Orchestrator & Scheduler (`server/services/autopilotService.ts`)**:
  - Persists state + last 50 run records to `data/autopilot.json`.
  - Exposes `/api/autopilot` via `server/routes/autopilot.ts` (`GET /`, `PUT /config`, `POST /run-now`, `POST /stop`, `POST /ideate`, `POST /runs/:id/approve`, `POST /test-webhook`, `DELETE /runs/:id`).
- **Control UI (`client/src/components/autopilot/AutopilotView.tsx`)**:
  - Polls `/api/autopilot` every 2.5s while running, renders the 5-stage progress diagram, Learning Brief, full config form, run logs, downloads, and 1-click **"Duyệt & Gửi Webhook"** for `needs_review` runs.

## Mandatory Safety & Reliability Rules

1. **Prevent Vitest / Process Hang**:
   - The periodic scheduler (`setInterval`) in `autopilotService.ts` MUST call `.unref()`.
   - `autopilotService.boot()` MUST ONLY be called inside `if (isMain)` in `server/index.ts`, never inside `createApp()` or at module import scope.
2. **Atomic Persistence & Secret Protection**:
   - Always persist `data/autopilot.json` and `ChannelProfile` changes using `writeJsonAtomic` from `server/utils/storage.ts`.
   - Always mask `webhookSecret` with `maskSecret()` on read and ignore masked values with `isMaskedSecret()` on `PUT /api/autopilot/config` so saving other fields never overwrites the real secret.
   - Only permit `http://` or `https://` URLs in `validateWebhookUrl`.
3. **Test Isolation (`XHH_DATA_DIR`)**:
   - Server/API tests must isolate state by creating a temp directory via `fs.mkdtemp`, setting `process.env.XHH_DATA_DIR`, and dynamically importing `storage.ts` and `createApp()`.
   - Resolve `DATA_DIR` lazily inside `getAutopilotFilePath()` rather than caching paths at module load.
4. **Language & UX**:
   - Keep all run log messages, Quality Gate rejection reasons, API error strings, and UI labels in clear Vietnamese.
   - Note valid enum values in `shared/types.ts`: `DirectorIntensity` is `'calm' | 'balanced' | 'energetic'`, and `FactVerdict` is `'ok' | 'doubtful' | 'wrong' | 'unverifiable'`.

## Webhook Payload Contract

- **Discord Webhooks** (`discord.com/api/webhooks/...`): Formatted automatically as `{ username, content }` Markdown summary with links and TikTok caption preview.
- **Automation Engines (n8n / Make / Zapier)**: Receives `POST` JSON with header `X-Autopilot-Secret` (if set):
  - `event`: `'autopilot.published'` or `'autopilot.test'`
  - `project`: `{ id, title, aspectRatio, niche, platformCaptions }`
  - `quality`: `{ score, varietyScore, qaErrorCount, qaWarningCount, factCheckSummary }`
  - `assets`: `{ mp4Url, altMp4Url, srtUrl, shortMp4Urls, publishKitUrl }`

## Verification Steps

1. Run Autopilot unit & Webhook integration tests:
   `npx vitest run tests/autopilot.test.ts`
2. Run full test suite & build:
   `npm test` and `npm run build`
3. Optional full media + TTS end-to-end check:
   `npx tsx scripts/verify-e2e.ts`
