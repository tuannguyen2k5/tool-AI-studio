import type {
  AiSettings,
  AiShotPlan,
  AutopilotConfig,
  AutopilotRunRecord,
  BatchItem,
  ChannelLearningBrief,
  ChannelProfile,
  CharacterDef,
  ContentPlanItem,
  ExportJobState,
  FactCheckReport,
  VisualReviewReport,
  MovieProject,
  WordTiming,
} from '@shared/types';
import type { PlatformCaptions } from '@shared/utils/platformCaptions';
import type { VarietyReport } from '@shared/playbook/channelVariety';

export interface AutopilotStatusResponse {
  config: AutopilotConfig;
  isRunning: boolean;
  currentRunId: string | null;
  nextRunAt?: string;
  lastScheduledRunAt?: string;
  learningBrief?: ChannelLearningBrief;
  runs: AutopilotRunRecord[];
  hasWebhook: boolean;
}

export interface ProjectSummary {
  id: string;
  title: string;
  niche: string;
  aspectRatio: string;
  sceneCount: number;
  durationSec: number;
  updatedAt: string;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data as T;
}

export interface StorageDirStat {
  files: number;
  bytes: number;
}

export interface BgmFileItem {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
}

export interface StorageStats {
  projects: StorageDirStat;
  exports: StorageDirStat;
  ttsCache: StorageDirStat;
  ttsOrphan: StorageDirStat;
  bgm: StorageDirStat;
  bgmFiles: BgmFileItem[];
}

export interface SnapshotMeta {
  id: string;
  projectId: string;
  label: string;
  createdAt: string;
  sceneCount: number;
  durationSec: number;
}

export interface BatchState {
  items: BatchItem[];
  running: boolean;
}

export const api = {
  listSnapshots: (projectId: string) =>
    reqJson<{ snapshots: SnapshotMeta[] }>(`/api/projects/${encodeURIComponent(projectId)}/snapshots`),
  getSnapshot: (projectId: string, snapshotId: string) =>
    reqJson<{ project: MovieProject }>(
      `/api/projects/${encodeURIComponent(projectId)}/snapshots/${encodeURIComponent(snapshotId)}`
    ),
  saveSnapshot: (project: MovieProject, label: string) =>
    reqJson<{ snapshot: SnapshotMeta | null }>(`/api/projects/${encodeURIComponent(project.id)}/snapshots`, {
      method: 'POST',
      body: JSON.stringify({ project, label }),
    }),
  generateCaptions: (project: MovieProject, rawText?: string) =>
    reqJson<{ captions: PlatformCaptions }>('/api/ai/captions', {
      method: 'POST',
      body: JSON.stringify(rawText ? { rawText } : { project }),
    }),
  factCheck: (project: MovieProject, rawText?: string) =>
    reqJson<{ report: FactCheckReport }>('/api/ai/fact-check', {
      method: 'POST',
      body: JSON.stringify({ project, rawText }),
    }),
  polishScript: (project: MovieProject, rawText?: string) =>
    reqJson<{ project: MovieProject; changed: number; rejected: number; score?: number; notes: string[] }>('/api/ai/polish-script', {
      method: 'POST',
      body: JSON.stringify({ project, rawText }),
    }),
  dramatize: (project: MovieProject, rawText?: string) =>
    reqJson<{ project: MovieProject; lines: number; exchanges: number; rejected: number; notes: string[] }>('/api/ai/dramatize', {
      method: 'POST',
      body: JSON.stringify({ project, rawText }),
    }),
  generateShotPlan: (project: MovieProject, rawText?: string) =>
    reqJson<{ plan: AiShotPlan; beats: number }>('/api/ai/shot-plan', {
      method: 'POST',
      body: JSON.stringify({ project, rawText }),
    }),
  visualReview: (project: MovieProject, rawText?: string) =>
    reqJson<{ report: VisualReviewReport }>('/api/ai/visual-review', {
      method: 'POST',
      body: JSON.stringify({ project, rawText }),
    }),
  visualReviewSheets: (project: MovieProject) =>
    reqJson<{ prompt: string; sheets: string[]; frames: number }>('/api/ai/visual-review/sheets', {
      method: 'POST',
      body: JSON.stringify({ project }),
    }),
  motionReview: (project: MovieProject, rawText?: string) =>
    reqJson<{ report: VisualReviewReport }>('/api/ai/motion-review', {
      method: 'POST',
      body: JSON.stringify({ project, rawText }),
    }),
  motionReviewSheets: (project: MovieProject) =>
    reqJson<{ prompt: string; sheets: string[]; strips: number }>('/api/ai/motion-review/sheets', {
      method: 'POST',
      body: JSON.stringify({ project }),
    }),
  drawLocations: (project: MovieProject, keys: string[]) =>
    reqJson<{ project: MovieProject; drawn: number }>('/api/ai/draw-locations', {
      method: 'POST',
      body: JSON.stringify({ project, keys }),
    }),
  designVisuals: (payload: {
    project: MovieProject;
    scope?: 'both' | 'characters' | 'backgrounds';
    styleHint?: string;
    sceneIds?: string[];
    rawText?: string;
  }) =>
    reqJson<{
      project: MovieProject;
      summary: { charactersCount: number; backgroundsCount: number; scenesUpdated: number };
    }>('/api/ai/design-visuals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listBatch: () => reqJson<BatchState>('/api/batch'),
  addBatch: (items: Partial<BatchItem>[], autoStart: boolean) =>
    reqJson<BatchState>('/api/batch', { method: 'POST', body: JSON.stringify({ items, autoStart }) }),
  batchAction: (action: 'start' | 'stop' | 'clear-done') =>
    reqJson<BatchState>(`/api/batch/${action}`, { method: 'POST' }),
  retryBatch: (id: string) => reqJson<BatchState>(`/api/batch/${id}/retry`, { method: 'POST' }),
  removeBatch: (id: string) => reqJson<BatchState>(`/api/batch/${id}`, { method: 'DELETE' }),
  listProjects: () => reqJson<{ projects: ProjectSummary[] }>('/api/projects'),
  getProject: (id: string) => reqJson<{ project: MovieProject }>(`/api/projects/${id}`),
  saveProject: (project: MovieProject) =>
    reqJson<{ project: MovieProject }>(`/api/projects/${project.id}`, {
      method: 'PUT',
      body: JSON.stringify(project),
    }),
  createProject: (project: MovieProject) =>
    reqJson<{ project: MovieProject }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(project),
    }),
  deleteProject: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/projects/${id}`, { method: 'DELETE' }),
  checkVariety: (project: MovieProject) =>
    reqJson<{ report: VarietyReport }>('/api/projects/variety', { method: 'POST', body: JSON.stringify({ project }) }),
  createShortCut: (id: string) =>
    reqJson<{ project: MovieProject }>(`/api/projects/${id}/short-cut`, { method: 'POST' }),

  listCharacters: () => reqJson<{ characters: CharacterDef[] }>('/api/characters'),
  saveCharacter: (char: CharacterDef) =>
    reqJson<{ character: CharacterDef; characters: CharacterDef[] }>('/api/characters', {
      method: 'POST',
      body: JSON.stringify(char),
    }),
  deleteCharacter: (id: string) =>
    reqJson<{ characters: CharacterDef[] }>(`/api/characters/${id}`, { method: 'DELETE' }),

  getSettings: () => reqJson<{ settings: AiSettings }>('/api/settings'),
  saveSettings: (settings: Partial<AiSettings>) =>
    reqJson<{ settings: AiSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  testAi: (settings: Partial<AiSettings>) =>
    reqJson<{ ok: boolean; reply?: string; error?: string }>('/api/settings/test-ai', {
      method: 'POST',
      body: JSON.stringify(settings),
    }),
  listGeminiModels: (geminiApiKey: string) =>
    reqJson<{
      models: string[];
      labels?: Record<string, string>;
      cooldowns?: Record<string, { untilMs: number; kind: string }>;
    }>('/api/settings/gemini-models', {
      method: 'POST',
      body: JSON.stringify({ geminiApiKey }),
    }),
  probeGeminiModels: (geminiApiKey: string, models: string[]) =>
    reqJson<{ results: Record<string, { status: 'ok' | 'quota' | 'no_quota' | 'error'; message?: string }> }>(
      '/api/settings/gemini-models/probe',
      { method: 'POST', body: JSON.stringify({ geminiApiKey, models }) }
    ),

  getChannelProfile: () => reqJson<{ profile: ChannelProfile }>('/api/channel-profile'),
  saveChannelProfile: (profile: Partial<ChannelProfile>) =>
    reqJson<{ profile: ChannelProfile }>('/api/channel-profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),

  getVoices: () =>
    reqJson<{ voices: { id: string; name: string; lang: string }[] }>('/api/tts/voices'),
  synthesizeText: (payload: { text: string; voiceId?: string; rate?: number; pitch?: number }) =>
    reqJson<{ audioUrl: string; duration: number; hash: string; wordTimings: WordTiming[] }>('/api/tts/synthesize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  synthesizeProject: (project: MovieProject, autoFitDuration = true) =>
    reqJson<{ project: MovieProject; totalCount?: number; failedCount?: number }>(
      '/api/tts/synthesize-project',
      {
        method: 'POST',
        body: JSON.stringify({ project, autoFitDuration, persist: true }),
      }
    ),
  synthesizeProjectStream: async (
    project: MovieProject,
    autoFitDuration: boolean,
    onProgress: (done: number, total: number, text: string) => void
  ): Promise<{ project: MovieProject; totalCount?: number; failedCount?: number }> => {
    const res = await fetch('/api/tts/synthesize-project', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ project, autoFitDuration, persist: true }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `HTTP ${res.status}`);
    }
    const reader = res.body?.getReader();
    if (!reader) {
      return api.synthesizeProject(project, autoFitDuration);
    }
    const decoder = new TextDecoder();
    let buf = '';
    let result: { project: MovieProject; totalCount?: number; failedCount?: number } | null = null;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const blocks = buf.split('\n\n');
      buf = blocks.pop() || '';
      for (const block of blocks) {
        const lines = block.split('\n');
        let ev = 'message';
        let dataStr = '';
        for (const ln of lines) {
          if (ln.startsWith('event:')) ev = ln.slice(6).trim();
          else if (ln.startsWith('data:')) dataStr += ln.slice(5).trim();
        }
        if (!dataStr) continue;
        const parsed = JSON.parse(dataStr);
        if (ev === 'progress') onProgress(parsed.done || 0, parsed.total || 0, parsed.text || '');
        else if (ev === 'done') result = parsed;
        else if (ev === 'error') throw new Error(parsed.error || 'Lỗi tạo giọng đọc.');
      }
    }
    if (!result) throw new Error('Kết nối tạo giọng đọc bị ngắt giữa chừng.');
    return result;
  },

  importJsonScript: (rawText: string, defaults: Record<string, unknown>, director?: string, pov?: { name: string; coldOpen?: boolean }) =>
    reqJson<{ project: MovieProject }>('/api/ai/import-json', {
      method: 'POST',
      body: JSON.stringify({ rawText, defaults, save: true, director, pov }),
    }),
  evaluateProjectAi: (project: MovieProject) =>
    reqJson<{ feedback: string }>('/api/ai/evaluate', {
      method: 'POST',
      body: JSON.stringify({ project }),
    }),
  expandSceneDialogue: (payload: {
    projectTitle: string;
    sceneTitle: string;
    currentText: string;
    language: 'vi' | 'en';
  }) =>
    reqJson<{ text: string; estimatedDuration: number }>('/api/ai/expand-scene', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateCharacterFromAi: (prompt: string) =>
    reqJson<{ character: CharacterDef }>('/api/ai/generate-character', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),

  testTts: (payload: { azureSpeechKey?: string; azureSpeechRegion?: string }) =>
    reqJson<{ ok: boolean; bytes?: number; error?: string }>('/api/settings/test-tts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  recordVoice: (audioBase64: string, ext: string, text: string) =>
    reqJson<{ hash: string; audioUrl: string; duration: number; wordTimings: { word: string; startSec: number; endSec: number }[] }>(
      '/api/tts/record',
      { method: 'POST', body: JSON.stringify({ audioBase64, ext, text }) }
    ),
  startExport: (
    project: MovieProject,
    options: {
      resolution: '1080p' | '720p';
      fps: 30 | 24;
      burnSubtitles: boolean;
      normalizeLoudness?: boolean;
      encoder?: 'cpu' | 'auto';
    }
  ) =>
    reqJson<{ job: ExportJobState }>('/api/export/start', {
      method: 'POST',
      body: JSON.stringify({ project, options }),
    }),
  cancelExport: (jobId: string) =>
    reqJson<{ ok: boolean }>(`/api/export/cancel/${jobId}`, { method: 'POST' }),
  createPublishKit: (project: MovieProject, jobIds: string[] = []) =>
    reqJson<{ zipUrl: string; filename: string; includedFiles: string[]; sizeBytes: number }>(
      '/api/export/publish-kit',
      { method: 'POST', body: JSON.stringify({ project, jobIds }) }
    ),

  getStorageStats: () => reqJson<{ stats: StorageStats }>('/api/storage/stats'),
  cleanStorage: (payload: {
    cleanExports?: boolean;
    keepLatestExports?: number;
    cleanOrphanTts?: boolean;
  }) =>
    reqJson<{ deletedCount: number; freedBytes: number; stats: StorageStats }>(
      '/api/storage/clean',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  listBgm: () => reqJson<{ files: BgmFileItem[] }>('/api/storage/bgm'),
  uploadBgm: (payload: { name: string; audioBase64: string; ext: string }) =>
    reqJson<{ file: BgmFileItem }>('/api/storage/bgm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteBgm: (filename: string) =>
    reqJson<{ ok: boolean; files: BgmFileItem[] }>(
      `/api/storage/bgm/${encodeURIComponent(filename)}`,
      { method: 'DELETE' }
    ),
  getAutopilot: () => reqJson<AutopilotStatusResponse>('/api/autopilot'),
  updateAutopilotConfig: (patch: Partial<AutopilotConfig>) =>
    reqJson<AutopilotStatusResponse>('/api/autopilot/config', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  runAutopilotNow: (topic?: string) =>
    reqJson<{ ok: boolean; message: string }>('/api/autopilot/run-now', {
      method: 'POST',
      body: JSON.stringify({ topic }),
    }),
  stopAutopilot: () =>
    reqJson<{ ok: boolean }>('/api/autopilot/stop', { method: 'POST' }),
  ideateAutopilot: (count?: number) =>
    reqJson<{
      added: ContentPlanItem[];
      brief: ChannelLearningBrief;
      contentQueue: ContentPlanItem[];
    }>('/api/autopilot/ideate', {
      method: 'POST',
      body: JSON.stringify({ count }),
    }),
  approveAutopilotRun: (runId: string) =>
    reqJson<{ run: AutopilotRunRecord }>(
      `/api/autopilot/runs/${encodeURIComponent(runId)}/approve`,
      { method: 'POST' }
    ),
  testAutopilotWebhook: () =>
    reqJson<{ ok: boolean; statusCode?: number; error?: string }>(
      '/api/autopilot/test-webhook',
      { method: 'POST' }
    ),
  deleteAutopilotRun: (runId: string) =>
    reqJson<{ ok: boolean }>(
      `/api/autopilot/runs/${encodeURIComponent(runId)}`,
      { method: 'DELETE' }
    ),
};
