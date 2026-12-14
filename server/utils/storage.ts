import fs from 'node:fs/promises';
import path from 'node:path';
import type { AiSettings, ChannelProfile, CharacterDef, MovieProject } from '../../shared/types.js';
import { normalizeBgmPreset } from '../../shared/audio/proceduralAudio.js';
import { CHARACTER_PRESETS } from '../../shared/engine/characters.js';
import { DEMO_PROJECTS } from '../../shared/demos/sampleProjects.js';
import { NICHE_PACKS } from '../../shared/niches/nichePacks.js';

export const DATA_DIR = process.env.XHH_DATA_DIR
  ? path.resolve(process.env.XHH_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
export const PROJECTS_DIR = path.join(DATA_DIR, 'projects');
export const TTS_CACHE_DIR = path.join(DATA_DIR, 'tts-cache');
export const EXPORTS_DIR = path.join(DATA_DIR, 'exports');
export const BGM_DIR = path.join(DATA_DIR, 'bgm');
export const DRAFTS_DIR = path.join(DATA_DIR, 'drafts');
export const CHARACTERS_FILE = path.join(DATA_DIR, 'characters.json');
/** Danh sách id nhân vật mẫu đã từng đưa vào thư viện (để thêm nhân vật mẫu mới mà không hồi sinh nhân vật bạn đã xóa) */
const SEEN_PRESETS_FILE = path.join(DATA_DIR, 'characters-seen-presets.json');
/** Nhân vật mẫu thêm sau bản đầu tiên — thư viện cũ chưa có */
const LATER_PRESET_IDS = ['tuong_quan', 'nu_tuong', 'linh_tay_son', 'linh_nha_thanh', 'tuong_nha_thanh', 'su_than', 'hoang_hau', 'dan_lang'];

/** Ghi JSON an toàn qua file tạm + rename để tránh hỏng file khi ghi chồng hoặc tắt ngang */
export async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const content = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  try {
    await fs.writeFile(tmpPath, content, 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => {});
    throw err;
  }
}

export const MASKED_SECRET_PREFIX = '••••••••';
const SECRET_SETTING_KEYS: (keyof AiSettings)[] = [
  'geminiApiKey',
  'claudeApiKey',
  'openaiApiKey',
  'azureSpeechKey',
  'elevenlabsApiKey',
];

export function isMaskedSecret(val: unknown): boolean {
  return typeof val === 'string' && val.startsWith(MASKED_SECRET_PREFIX);
}

export function maskSecret(val?: string): string {
  const s = (val || '').trim();
  if (!s) return '';
  const tail = s.length > 4 ? s.slice(-4) : '';
  return `${MASKED_SECRET_PREFIX}${tail}`;
}

export function maskSettingsForClient(settings: AiSettings): AiSettings {
  const copy: AiSettings = { ...settings };
  for (const k of SECRET_SETTING_KEYS) {
    const raw = copy[k];
    if (typeof raw === 'string' && raw.trim()) {
      (copy as any)[k] = maskSecret(raw);
    }
  }
  return copy;
}

async function mergeNewCharacterPresets(): Promise<void> {
  let seen: string[];
  try {
    seen = JSON.parse(await fs.readFile(SEEN_PRESETS_FILE, 'utf8'));
  } catch {
    seen = CHARACTER_PRESETS.map((c) => c.id).filter((id) => !LATER_PRESET_IDS.includes(id));
  }
  const fresh = CHARACTER_PRESETS.filter((c) => !seen.includes(c.id));
  if (fresh.length > 0) {
    const current: CharacterDef[] = JSON.parse(await fs.readFile(CHARACTERS_FILE, 'utf8'));
    const add = fresh.filter((c) => !current.some((x) => x.id === c.id));
    if (add.length > 0) await writeJsonAtomic(CHARACTERS_FILE, [...current, ...add]);
  }
  await writeJsonAtomic(SEEN_PRESETS_FILE, CHARACTER_PRESETS.map((c) => c.id));
}
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
export const CHANNEL_PROFILE_FILE = path.join(DATA_DIR, 'channel-profile.json');

export const DEFAULT_SETTINGS: AiSettings = {
  activeProvider: 'gemini',
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  geminiUseSearch: true,
  geminiModelPool: [],
  claudeApiKey: '',
  claudeModel: 'claude-sonnet-4-20250514',
  openaiApiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o-mini',
  ttsProvider: 'edge',
  azureSpeechKey: '',
  azureSpeechRegion: 'southeastasia',
  openaiTtsVoice: 'alloy',
  elevenlabsApiKey: '',
  elevenlabsVoiceId: 'EXAVITQu4vr4xnSDxMaL',
};

export const DEFAULT_CHANNEL_PROFILE: ChannelProfile = {
  channelName: 'Xưởng Kiến Thức & Lịch Sử',
  primaryNiche: 'history',
  secondaryNiche: 'science',
  targetPlatform: 'both',
  mascotCharacterId: 'mc_dan_chuyen',
  brandColor: '#f59e0b',
  defaultArtStyle: 'handdrawn',
  defaultVoice: 'vi-VN-NamMinhNeural',
  weeklyGoalVideos: 4,
  completedChecklistIds: [],
  contentQueue: [],
  notes: '',
  updatedAt: new Date().toISOString(),
};

let initPromise: Promise<void> | null = null;

export function ensureDataDirs(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await fs.mkdir(PROJECTS_DIR, { recursive: true });
      await fs.mkdir(TTS_CACHE_DIR, { recursive: true });
      await fs.mkdir(EXPORTS_DIR, { recursive: true });
      await fs.mkdir(BGM_DIR, { recursive: true });

      // Seed demo projects if projects folder is empty
      const existing = await fs.readdir(PROJECTS_DIR);
      if (existing.filter((f) => f.endsWith('.json')).length === 0) {
        for (const proj of DEMO_PROJECTS) {
          await saveProject(proj);
        }
      }

      // Seed characters library
      try {
        await fs.access(CHARACTERS_FILE);
      } catch {
        await writeJsonAtomic(CHARACTERS_FILE, CHARACTER_PRESETS);
      }
      await mergeNewCharacterPresets();

      // Seed settings
      try {
        await fs.access(SETTINGS_FILE);
      } catch {
        await writeJsonAtomic(SETTINGS_FILE, DEFAULT_SETTINGS);
      }

      // Seed channel profile
      try {
        await fs.access(CHANNEL_PROFILE_FILE);
      } catch {
        await writeJsonAtomic(CHANNEL_PROFILE_FILE, DEFAULT_CHANNEL_PROFILE);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function listProjects(): Promise<
  {
    id: string;
    title: string;
    niche: string;
    aspectRatio: string;
    sceneCount: number;
    durationSec: number;
    updatedAt: string;
  }[]
> {
  await ensureDataDirs();
  const files = (await fs.readdir(PROJECTS_DIR)).filter((f) => f.endsWith('.json'));
  const summaries = [];
  for (const file of files) {
    try {
      const raw = await fs.readFile(path.join(PROJECTS_DIR, file), 'utf8');
      const p = JSON.parse(raw) as MovieProject;
      const durationSec = (p.scenes || []).reduce((acc, s) => acc + (s.duration || 4), 0);
      summaries.push({
        id: p.id,
        title: p.title,
        niche: p.niche || 'history',
        aspectRatio: p.aspectRatio || '16:9',
        sceneCount: (p.scenes || []).length,
        durationSec: Number(durationSec.toFixed(1)),
        updatedAt: p.updatedAt || new Date().toISOString(),
      });
    } catch {
      // Ignore corrupt file
    }
  }
  return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProject(id: string): Promise<MovieProject | null> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  const pPath = path.join(PROJECTS_DIR, `${safeId}.json`);
  try {
    const raw = await fs.readFile(pPath, 'utf8');
    const parsed = JSON.parse(raw) as MovieProject;
    const nicheFallback = NICHE_PACKS[parsed.niche]?.recommendedBgm ?? 'gentle_folk';
    parsed.bgm = normalizeBgmPreset(parsed.bgm, nicheFallback);
    return parsed;
  } catch {
    return null;
  }
}

export async function saveProject(project: MovieProject): Promise<MovieProject> {
  await fs.mkdir(PROJECTS_DIR, { recursive: true });
  const safeId = project.id.replace(/[^a-zA-Z0-9_-]/g, '') || `proj-${Date.now()}`;
  const updated: MovieProject = {
    ...project,
    id: safeId,
    updatedAt: new Date().toISOString(),
  };
  await writeJsonAtomic(path.join(PROJECTS_DIR, `${safeId}.json`), updated);
  return updated;
}

export async function deleteProject(id: string): Promise<boolean> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  try {
    await fs.unlink(path.join(PROJECTS_DIR, `${safeId}.json`));
    return true;
  } catch {
    return false;
  }
}

export async function listCharacters(): Promise<CharacterDef[]> {
  await ensureDataDirs();
  const raw = await fs.readFile(CHARACTERS_FILE, 'utf8');
  return JSON.parse(raw) as CharacterDef[];
}

export async function saveCharacters(chars: CharacterDef[]): Promise<CharacterDef[]> {
  await writeJsonAtomic(CHARACTERS_FILE, chars);
  return chars;
}

export async function getSettings(): Promise<AiSettings> {
  await ensureDataDirs();
  const raw = await fs.readFile(SETTINGS_FILE, 'utf8');
  const merged: AiSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  if (merged.geminiModel === 'gemini-2.5-flash') {
    merged.geminiModel = 'gemini-3.5-flash-lite';
    await writeJsonAtomic(SETTINGS_FILE, merged);
  }
  if (!merged.geminiApiKey && process.env.GEMINI_API_KEY) merged.geminiApiKey = process.env.GEMINI_API_KEY;
  if (!merged.claudeApiKey && process.env.CLAUDE_API_KEY) merged.claudeApiKey = process.env.CLAUDE_API_KEY;
  if (!merged.openaiApiKey && process.env.OPENAI_API_KEY) merged.openaiApiKey = process.env.OPENAI_API_KEY;
  if (!merged.azureSpeechKey && process.env.AZURE_SPEECH_KEY) merged.azureSpeechKey = process.env.AZURE_SPEECH_KEY;
  if (!merged.elevenlabsApiKey && process.env.ELEVENLABS_API_KEY) merged.elevenlabsApiKey = process.env.ELEVENLABS_API_KEY;
  return merged;
}

export async function saveSettings(settings: Partial<AiSettings>): Promise<AiSettings> {
  const current = await getSettings();
  const cleaned: Partial<AiSettings> = { ...settings };
  for (const k of SECRET_SETTING_KEYS) {
    if (isMaskedSecret(cleaned[k])) {
      delete cleaned[k];
    }
  }
  const next = { ...current, ...cleaned };
  await writeJsonAtomic(SETTINGS_FILE, next);
  return next;
}

export async function getChannelProfile(): Promise<ChannelProfile> {
  await ensureDataDirs();
  const raw = await fs.readFile(CHANNEL_PROFILE_FILE, 'utf8');
  return { ...DEFAULT_CHANNEL_PROFILE, ...JSON.parse(raw) };
}

export async function saveChannelProfile(
  patch: Partial<ChannelProfile>
): Promise<ChannelProfile> {
  const cur = await getChannelProfile();
  const next: ChannelProfile = {
    ...cur,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await writeJsonAtomic(CHANNEL_PROFILE_FILE, next);
  return next;
}
