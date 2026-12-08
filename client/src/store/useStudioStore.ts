import { create } from 'zustand';
import type {
  AiSettings,
  AspectRatio,
  ChannelProfile,
  CharacterDef,
  MovieProject,
  NicheId,
  Scene,
} from '@shared/types';
import { getProjectDuration, getSceneBounds, type SelectionState } from '@shared/engine/timeline';
import { DEMO_PROJECTS } from '@shared/demos/sampleProjects';
import { pickNextDiverseBackground } from '@shared/utils/backgroundDiversifier';
import { api, type ProjectSummary } from '../api/client';
import { studioAudio } from '../utils/audioPlayer';

export type MainTab =
  | 'home'
  | 'onboarding'
  | 'create'
  | 'script'
  | 'studio'
  | 'characters'
  | 'playbook'
  | 'batch'
  | 'autopilot'
  | 'calendar'
  | 'analytics';

const SIDEBAR_KEY = 'xhh.sidebarCollapsed';

function readSidebarPref(): boolean | null {
  try {
    const v = localStorage.getItem(SIDEBAR_KEY);
    return v === null ? null : v === '1';
  } catch {
    return null;
  }
}

interface StudioState {
  activeTab: MainTab;
  projectsList: ProjectSummary[];
  project: MovieProject;
  charactersLibrary: CharacterDef[];
  channelProfile: ChannelProfile | null;
  aiSettings: AiSettings | null;

  // Undo/redo stacks
  past: MovieProject[];
  future: MovieProject[];

  // Playback & Studio UI state
  currentTimeSec: number;
  isPlaying: boolean;
  playbackSpeed: number;
  muted: boolean;
  loopScene: boolean;
  timelineZoom: number; // px per second (20..120)
  snapEnabled: boolean;
  showSafeZone: boolean;
  selection: SelectionState | null;
  selectedSceneIndex: number;

  // Save indicator
  saveStatus: 'saved' | 'saving' | 'unsaved';
  lastSavedText: string;

  // Modals & Cross-tab draft
  exportModalOpen: boolean;
  settingsModalOpen: boolean;
  qaModalOpen: boolean;
  thumbnailModalOpen: boolean;
  helpModalOpen: boolean;
  directorModalOpen: boolean;
  shortsModalOpen: boolean;
  storyboardModalOpen: boolean;
  historyModalOpen: boolean;
  visualReviewModalOpen: boolean;
  aiArtModalOpen: boolean;
  /** null = tự động (thu gọn khi ở Studio), true/false = người dùng đã chọn */
  sidebarCollapsed: boolean | null;
  mobileNavOpen: boolean;
  pendingCreateTopic: { topic: string; niche: NicheId; aspectRatio: AspectRatio } | null;
  toastMessage: string | null;

  // Actions
  initLoad: () => Promise<void>;
  setActiveTab: (tab: MainTab) => void;
  setProject: (proj: MovieProject, pushHistory?: boolean) => void;
  mutateProject: (fn: (draft: MovieProject) => void, pushHistory?: boolean) => void;
  openProjectById: (id: string) => Promise<void>;
  deleteProjectById: (id: string) => Promise<void>;
  refreshProjectsList: () => Promise<void>;

  undo: () => void;
  redo: () => void;
  commitHistorySnapshot: (snapshot: MovieProject) => void;
  reorderScene: (fromIdx: number, toIdx: number) => void;

  setCurrentTime: (t: number) => void;
  setSelectedSceneIndex: (idx: number) => void;
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  toggleMuted: () => void;
  toggleLoopScene: () => void;
  setTimelineZoom: (z: number) => void;
  toggleSnap: () => void;
  toggleSafeZone: () => void;
  setSelection: (sel: SelectionState | null) => void;

  // Timeline editing shortcuts
  splitAtPlayhead: () => void;
  duplicateSelectedOrScene: () => void;
  deleteSelected: () => void;
  addEmptyScene: () => void;

  setExportModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  setQaModalOpen: (open: boolean) => void;
  setThumbnailModalOpen: (open: boolean) => void;
  setHelpModalOpen: (open: boolean) => void;
  setDirectorModalOpen: (open: boolean) => void;
  setShortsModalOpen: (open: boolean) => void;
  setStoryboardModalOpen: (open: boolean) => void;
  setHistoryModalOpen: (open: boolean) => void;
  setVisualReviewModalOpen: (open: boolean) => void;
  setAiArtModalOpen: (open: boolean) => void;
  toggleSidebar: (currentlyCollapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setPendingCreateTopic: (
    draft: { topic: string; niche: NicheId; aspectRatio: AspectRatio } | null
  ) => void;
  showToast: (msg: string) => void;
  saveCharacterToLib: (c: CharacterDef) => Promise<void>;
  updateChannelProfile: (patch: Partial<ChannelProfile>) => Promise<void>;
  updateAiSettings: (patch: Partial<AiSettings>) => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSave(
  set: (partial: Partial<StudioState>) => void,
  get: () => StudioState
) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      const saved = await api.saveProject(get().project);
      set({
        saveStatus: 'saved',
        lastSavedText: formatHHMM(saved.project.updatedAt),
      });
      get().refreshProjectsList().catch(() => {});
    } catch {
      set({ saveStatus: 'unsaved' });
    }
  }, 900);
}

function formatHHMM(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  activeTab: 'home',
  projectsList: [],
  project: DEMO_PROJECTS[0],
  charactersLibrary: [],
  channelProfile: null,
  aiSettings: null,

  past: [],
  future: [],

  currentTimeSec: 0,
  isPlaying: false,
  playbackSpeed: 1,
  muted: false,
  loopScene: false,
  timelineZoom: 54,
  snapEnabled: true,
  showSafeZone: true,
  selection: null,
  selectedSceneIndex: 0,

  saveStatus: 'saved',
  lastSavedText: formatHHMM(),

  exportModalOpen: false,
  settingsModalOpen: false,
  qaModalOpen: false,
  thumbnailModalOpen: false,
  helpModalOpen: false,
  directorModalOpen: false,
  shortsModalOpen: false,
  storyboardModalOpen: false,
  historyModalOpen: false,
  visualReviewModalOpen: false,
  aiArtModalOpen: false,
  sidebarCollapsed: readSidebarPref(),
  mobileNavOpen: false,
  pendingCreateTopic: null,
  toastMessage: null,

  initLoad: async () => {
    try {
      const [pRes, cRes, profRes, setRes] = await Promise.all([
        api.listProjects(),
        api.listCharacters(),
        api.getChannelProfile(),
        api.getSettings(),
      ]);
      set({
        projectsList: pRes.projects,
        charactersLibrary: cRes.characters,
        channelProfile: profRes.profile,
        aiSettings: setRes.settings,
      });
      if (pRes.projects.length > 0) {
        const first = await api.getProject(pRes.projects[0].id);
        set({ project: first.project, selectedSceneIndex: 0, currentTimeSec: 0 });
      }
    } catch {
      // Fallback gracefully if server offline
    }
  },

  setActiveTab: (tab) => {
    if (get().isPlaying) {
      studioAudio.stopAll();
      set({ isPlaying: false });
    }
    set({ activeTab: tab, mobileNavOpen: false });
  },

  refreshProjectsList: async () => {
    const res = await api.listProjects();
    set({ projectsList: res.projects });
  },

  openProjectById: async (id) => {
    studioAudio.stopAll();
    const res = await api.getProject(id);
    set({
      project: res.project,
      past: [],
      future: [],
      currentTimeSec: 0,
      selectedSceneIndex: 0,
      selection: null,
      isPlaying: false,
      saveStatus: 'saved',
      lastSavedText: formatHHMM(res.project.updatedAt),
    });
    get().refreshProjectsList().catch(() => {});
  },

  deleteProjectById: async (id) => {
    await api.deleteProject(id);
    const listRes = await api.listProjects();
    set({ projectsList: listRes.projects });
    if (get().project.id === id && listRes.projects.length > 0) {
      await get().openProjectById(listRes.projects[0].id);
    }
  },

  setProject: (proj, pushHistory = false) => {
    const state = get();
    const past = pushHistory ? [...state.past.slice(-49), state.project] : state.past;
    set({
      project: proj,
      past,
      future: pushHistory ? [] : state.future,
      saveStatus: 'saving',
    });
    scheduleSave(set, get);
  },

  mutateProject: (fn, pushHistory = true) => {
    const next: MovieProject = JSON.parse(JSON.stringify(get().project));
    fn(next);
    next.updatedAt = new Date().toISOString();
    get().setProject(next, pushHistory);
  },

  commitHistorySnapshot: (snapshot) => {
    set((state) => ({
      past: [...state.past.slice(-49), snapshot],
      future: [],
    }));
  },

  reorderScene: (fromIdx, toIdx) => {
    const total = get().project.scenes.length;
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= total || toIdx >= total) return;
    get().mutateProject((draft) => {
      const [moved] = draft.scenes.splice(fromIdx, 1);
      if (moved) draft.scenes.splice(toIdx, 0, moved);
    }, true);
    set({ selectedSceneIndex: toIdx });
  },

  undo: () => {
    const { past, future, project } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    set({
      project: prev,
      past: past.slice(0, -1),
      future: [project, ...future.slice(0, 49)],
      saveStatus: 'saving',
    });
    scheduleSave(set, get);
  },

  redo: () => {
    const { past, future, project } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      project: next,
      past: [...past.slice(-49), project],
      future: future.slice(1),
      saveStatus: 'saving',
    });
    scheduleSave(set, get);
  },

  setCurrentTime: (t) => {
    const total = Math.max(0.5, getProjectDuration(get().project));
    const clamped = Math.max(0, Math.min(total, t));
    const bounds = getSceneBounds(get().project);
    let idx = 0;
    for (const b of bounds) {
      if (clamped >= b.startSec) idx = b.sceneIndex;
    }
    set({ currentTimeSec: clamped, selectedSceneIndex: idx });
  },

  setSelectedSceneIndex: (idx) => {
    const bounds = getSceneBounds(get().project);
    const clamped = Math.max(0, Math.min(bounds.length - 1, idx));
    const b = bounds[clamped];
    set({
      selectedSceneIndex: clamped,
      currentTimeSec: b ? b.startSec + 0.05 : 0,
      selection: b ? { kind: 'scene', id: b.sceneId } : null,
    });
  },

  togglePlay: () => {
    const { isPlaying, project, muted, playbackSpeed, currentTimeSec } = get();
    if (isPlaying) {
      studioAudio.stopAll();
      set({ isPlaying: false });
    } else {
      const total = getProjectDuration(project);
      if (currentTimeSec >= total - 0.1) {
        set({ currentTimeSec: 0 });
      }
      set({ isPlaying: true });
      try {
        studioAudio.startPlayback(project, muted, playbackSpeed);
      } catch {
        // Keep visual playback running even if Web Audio fails
      }
      const hasAnyDialogue = project.scenes.some((s) => s.dialogues.some((d) => d.text.trim().length > 0));
      const hasAnyAudio = project.scenes.some((s) => s.dialogues.some((d) => Boolean(d.audioUrl)));
      if (hasAnyDialogue && !hasAnyAudio) {
        get().showToast('Đang phát hình (bấm "Giọng & nhịp" để tạo giọng đọc TTS miễn phí!)');
      }
    }
  },

  setPlaying: (playing) => {
    set({ isPlaying: playing });
    if (!playing) {
      studioAudio.stopAll();
    } else {
      try {
        studioAudio.startPlayback(get().project, get().muted, get().playbackSpeed);
      } catch {
        // ignore
      }
    }
  },

  setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),
  toggleMuted: () => {
    const next = !get().muted;
    if (next) studioAudio.stopAll();
    else if (get().isPlaying) studioAudio.startPlayback(get().project, next, get().playbackSpeed);
    set({ muted: next });
  },
  toggleLoopScene: () => set({ loopScene: !get().loopScene }),
  setTimelineZoom: (z) => set({ timelineZoom: Math.max(20, Math.min(130, z)) }),
  toggleSnap: () => set({ snapEnabled: !get().snapEnabled }),
  toggleSafeZone: () => set({ showSafeZone: !get().showSafeZone }),
  setSelection: (sel) => set({ selection: sel }),

  splitAtPlayhead: () => {
    const { currentTimeSec, project } = get();
    const bounds = getSceneBounds(project);
    const sb = bounds.find((b) => currentTimeSec >= b.startSec && currentTimeSec < b.endSec);
    if (!sb) return;
    const localT = currentTimeSec - sb.startSec;
    if (localT < 0.6 || sb.durationSec - localT < 0.6) {
      get().showToast('Đặt kim chạy cách mép cảnh ít nhất 0.6s để tách!');
      return;
    }

    get().mutateProject((draft) => {
      const orig = draft.scenes[sb.sceneIndex];
      const partB: Scene = JSON.parse(JSON.stringify(orig));
      orig.duration = Number(localT.toFixed(2));
      partB.id = `${orig.id}_split_${Date.now().toString(36)}`;
      partB.title = `${orig.title} (2)`;
      partB.duration = Number((sb.durationSec - localT).toFixed(2));
      const afterBg = draft.scenes[sb.sceneIndex + 1]?.backgroundId || '';
      partB.backgroundId = pickNextDiverseBackground(
        draft.niche,
        [orig.backgroundId, afterBg],
        `${partB.title} ${partB.dialogues.map((d) => d.text).join(' ')}`,
        sb.sceneIndex + 1
      );

      // Filter/shift sub-clips cleanly
      orig.texts = orig.texts.filter((c) => c.startTime < localT);
      orig.dialogues = orig.dialogues.filter((c) => c.startTime < localT);
      orig.props = orig.props.filter((c) => c.startTime < localT);
      orig.actions = orig.actions.filter((c) => c.startTime < localT);

      partB.texts = partB.texts
        .filter((c) => c.startTime + c.duration > localT)
        .map((c) => ({ ...c, id: `${c.id}_b`, startTime: Math.max(0, c.startTime - localT) }));
      partB.dialogues = partB.dialogues
        .filter((c) => c.startTime + c.duration > localT)
        .map((c) => ({ ...c, id: `${c.id}_b`, startTime: Math.max(0, c.startTime - localT) }));
      partB.props = partB.props
        .filter((c) => c.startTime + c.duration > localT)
        .map((c) => ({ ...c, id: `${c.id}_b`, startTime: Math.max(0, c.startTime - localT) }));
      partB.actions = partB.actions
        .filter((c) => c.startTime + c.duration > localT)
        .map((c) => ({ ...c, id: `${c.id}_b`, startTime: Math.max(0, c.startTime - localT) }));

      draft.scenes.splice(sb.sceneIndex + 1, 0, partB);
    });
    get().showToast('Đã tách cảnh & tự động đổi bối cảnh khác cho phần sau!');
  },

  duplicateSelectedOrScene: () => {
    const { selectedSceneIndex } = get();
    get().mutateProject((draft) => {
      const target = draft.scenes[selectedSceneIndex];
      if (!target) return;
      const copy: Scene = JSON.parse(JSON.stringify(target));
      copy.id = `${target.id}_copy_${Date.now().toString(36)}`;
      copy.title = `${target.title} (Bản sao)`;
      draft.scenes.splice(selectedSceneIndex + 1, 0, copy);
    });
    get().showToast('Đã nhân bản cảnh!');
  },

  deleteSelected: () => {
    const { selection, selectedSceneIndex, project } = get();
    if (!selection || selection.kind === 'scene') {
      if (project.scenes.length <= 1) {
        get().showToast('Phim cần tối thiểu 1 cảnh!');
        return;
      }
      get().mutateProject((draft) => {
        draft.scenes.splice(selectedSceneIndex, 1);
      });
      set({ selectedSceneIndex: Math.max(0, selectedSceneIndex - 1), selection: null });
      return;
    }

    get().mutateProject((draft) => {
      const sc = draft.scenes[selectedSceneIndex];
      if (!sc) return;
      if (selection.kind === 'actor') sc.actors = sc.actors.filter((x) => x.id !== selection.id);
      if (selection.kind === 'prop') sc.props = sc.props.filter((x) => x.id !== selection.id);
      if (selection.kind === 'text') sc.texts = sc.texts.filter((x) => x.id !== selection.id);
      if (selection.kind === 'dialogue') sc.dialogues = sc.dialogues.filter((x) => x.id !== selection.id);
      if (selection.kind === 'action') sc.actions = sc.actions.filter((x) => x.id !== selection.id);
    });
    set({ selection: null });
  },

  addEmptyScene: () => {
    const idx = get().selectedSceneIndex;
    get().mutateProject((draft) => {
      const cur = draft.scenes[idx];
      const afterBg = draft.scenes[idx + 1]?.backgroundId || '';
      const newScene: Scene = {
        id: `sc_${Date.now().toString(36)}`,
        chapterId: cur?.chapterId || draft.chapters[0]?.id,
        title: `Cảnh ${draft.scenes.length + 1}`,
        duration: 4.0,
        backgroundId: pickNextDiverseBackground(
          draft.niche,
          [cur?.backgroundId || '', afterBg],
          '',
          idx + 1
        ),
        timeOfDay: 'day',
        atmosphere: 'none',
        camera: { startZoom: 1, endZoom: 1.03, panX: 0, panY: 0 },
        actors: cur?.actors ? JSON.parse(JSON.stringify(cur.actors)) : [],
        texts: [],
        dialogues: [],
        actions: [],
        props: [],
      };
      draft.scenes.splice(idx + 1, 0, newScene);
    });
    set({ selectedSceneIndex: idx + 1 });
  },

  setExportModalOpen: (open) => set({ exportModalOpen: open }),
  setSettingsModalOpen: (open) => set({ settingsModalOpen: open }),
  setQaModalOpen: (open) => set({ qaModalOpen: open }),
  setThumbnailModalOpen: (open) => set({ thumbnailModalOpen: open }),
  setHelpModalOpen: (open) => set({ helpModalOpen: open }),
  setDirectorModalOpen: (open) => set({ directorModalOpen: open }),
  setShortsModalOpen: (open) => set({ shortsModalOpen: open }),
  setStoryboardModalOpen: (open) => set({ storyboardModalOpen: open }),
  setHistoryModalOpen: (open) => set({ historyModalOpen: open }),
  setVisualReviewModalOpen: (open) => set({ visualReviewModalOpen: open }),
  setAiArtModalOpen: (open) => set({ aiArtModalOpen: open }),
  toggleSidebar: (currentlyCollapsed) => {
    const next = !currentlyCollapsed;
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    set({ sidebarCollapsed: next });
  },
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setPendingCreateTopic: (draft) => set({ pendingCreateTopic: draft }),

  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      if (get().toastMessage === msg) set({ toastMessage: null });
    }, 3200);
  },

  saveCharacterToLib: async (c) => {
    const res = await api.saveCharacter(c);
    set({ charactersLibrary: res.characters });
    get().showToast(`Đã lưu nhân vật "${c.name}" vào thư viện!`);
  },

  updateChannelProfile: async (patch) => {
    const res = await api.saveChannelProfile(patch);
    set({ channelProfile: res.profile });
  },

  updateAiSettings: async (patch) => {
    const res = await api.saveSettings(patch);
    set({ aiSettings: res.settings });
  },
}));
