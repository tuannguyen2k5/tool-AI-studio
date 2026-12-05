import type {
  AiSettings,
  AiShotPlan,
  BatchItem,
  ChannelProfile,
  CharacterDef,
  ExportJobState,
  FactCheckReport,
  MovieProject,
  WordTiming,
} from '@shared/types';
import type { PlatformCaptions } from '@shared/utils/platformCaptions';
import type { VarietyReport } from '@shared/playbook/channelVariety';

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

export interface BatchState {
  items: BatchItem[];
  running: boolean;
}

export const api = {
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
  generateShotPlan: (project: MovieProject, rawText?: string) =>
    reqJson<{ plan: AiShotPlan; beats: number }>('/api/ai/shot-plan', {
      method: 'POST',
      body: JSON.stringify({ project, rawText }),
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
    reqJson<{ models: string[] }>('/api/settings/gemini-models', {
      method: 'POST',
      body: JSON.stringify({ geminiApiKey }),
    }),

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

  importJsonScript: (rawText: string, defaults: Record<string, unknown>, director?: string) =>
    reqJson<{ project: MovieProject }>('/api/ai/import-json', {
      method: 'POST',
      body: JSON.stringify({ rawText, defaults, save: true, director }),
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
    options: { resolution: '1080p' | '720p'; fps: 30 | 24; burnSubtitles: boolean }
  ) =>
    reqJson<{ job: ExportJobState }>('/api/export/start', {
      method: 'POST',
      body: JSON.stringify({ project, options }),
    }),
  cancelExport: (jobId: string) =>
    reqJson<{ ok: boolean }>(`/api/export/cancel/${jobId}`, { method: 'POST' }),
};
