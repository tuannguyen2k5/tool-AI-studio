import fs from 'node:fs/promises';
import path from 'node:path';
import type { AiSettings, ChannelProfile, CharacterDef, MovieProject } from '../../shared/types.js';
import { normalizeBgmPreset } from '../../shared/audio/proceduralAudio.js';
import { CHARACTER_PRESETS } from '../../shared/engine/characters.js';
import { DEMO_PROJECTS } from '../../shared/demos/sampleProjects.js';
import { NICHE_PACKS } from '../../shared/niches/nichePacks.js';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const PROJECTS_DIR = path.join(DATA_DIR, 'projects');
export const TTS_CACHE_DIR = path.join(DATA_DIR, 'tts-cache');
export const EXPORTS_DIR = path.join(DATA_DIR, 'exports');
export const CHARACTERS_FILE = path.join(DATA_DIR, 'characters.json');
/** Danh sách id nhân vật mẫu đã từng đưa vào thư viện (để thêm nhân vật mẫu mới mà không hồi sinh nhân vật bạn đã xóa) */
const SEEN_PRESETS_FILE = path.join(DATA_DIR, 'characters-seen-presets.json');
/** Nhân vật mẫu thêm sau bản đầu tiên — thư viện cũ chưa có */
const LATER_PRESET_IDS = ['tuong_quan', 'nu_tuong', 'linh_tay_son', 'linh_nha_thanh', 'tuong_nha_thanh', 'su_than', 'hoang_hau', 'dan_lang'];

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
    if (add.length > 0) await fs.writeFile(CHARACTERS_FILE, JSON.stringify([...current, ...add], null, 2), 'utf8');
  }
  await fs.writeFile(SEEN_PRESETS_FILE, JSON.stringify(CHARACTER_PRESETS.map((c) => c.id)), 'utf8');
}
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
export const CHANNEL_PROFILE_FILE = path.join(DATA_DIR, 'channel-profile.json');

export const DEFAULT_SETTINGS: AiSettings = {
  activeProvider: 'gemini',
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  geminiUseSearch: true,
  claudeApiKey: '',
  claudeModel: 'claude-sonnet-4-20250514',
  openaiApiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o-mini',
  ttsProvider: 'edge',
  azureSpeechKey: '',
  azureSpeechRegion: 'southeastasia',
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

export async function ensureDataDirs(): Promise<void> {
  await fs.mkdir(PROJECTS_DIR, { recursive: true });
  await fs.mkdir(TTS_CACHE_DIR, { recursive: true });
  await fs.mkdir(EXPORTS_DIR, { recursive: true });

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
    await fs.writeFile(CHARACTERS_FILE, JSON.stringify(CHARACTER_PRESETS, null, 2), 'utf8');
  }
  await mergeNewCharacterPresets();

  // Seed settings
  try {
    await fs.access(SETTINGS_FILE);
  } catch {
    await fs.writeFile(SETTINGS_FILE, JSON.stringify(DEFAULT_SETTINGS, null, 2), 'utf8');
  }

  // Seed channel profile
  try {
    await fs.access(CHANNEL_PROFILE_FILE);
  } catch {
    await fs.writeFile(
      CHANNEL_PROFILE_FILE,
      JSON.stringify(DEFAULT_CHANNEL_PROFILE, null, 2),
      'utf8'
    );
  }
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
  await fs.writeFile(
    path.join(PROJECTS_DIR, `${safeId}.json`),
    JSON.stringify(updated, null, 2),
    'utf8'
  );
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
  await fs.writeFile(CHARACTERS_FILE, JSON.stringify(chars, null, 2), 'utf8');
  return chars;
}

export async function getSettings(): Promise<AiSettings> {
  await ensureDataDirs();
  const raw = await fs.readFile(SETTINGS_FILE, 'utf8');
  const merged: AiSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  if (merged.geminiModel === 'gemini-2.5-flash') {
    merged.geminiModel = 'gemini-3.5-flash-lite';
    await fs.writeFile(SETTINGS_FILE, JSON.stringify(merged, null, 2), 'utf8');
  }
  return merged;
}

export async function saveSettings(settings: Partial<AiSettings>): Promise<AiSettings> {
  const current = await getSettings();
  const next = { ...current, ...settings };
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(next, null, 2), 'utf8');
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
  await fs.writeFile(CHANNEL_PROFILE_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}
