import type { MainTab } from '../store/useStudioStore';

export const tabLoaders = {
  onboarding: () =>
    import('../components/onboarding/ChannelStarterView').then((m) => ({
      default: m.ChannelStarterView,
    })),
  create: () =>
    import('../components/wizard/CreateMovieView').then((m) => ({
      default: m.CreateMovieView,
    })),
  script: () =>
    import('../components/script/ScriptAndEvalView').then((m) => ({
      default: m.ScriptAndEvalView,
    })),
  studio: () =>
    import('../components/studio/StudioView').then((m) => ({
      default: m.StudioView,
    })),
  characters: () =>
    import('../components/characters/CharacterStudioView').then((m) => ({
      default: m.CharacterStudioView,
    })),
  playbook: () =>
    import('../components/playbook/ChannelPlaybookView').then((m) => ({
      default: m.ChannelPlaybookView,
    })),
  batch: () =>
    import('../components/batch/BatchProductionView').then((m) => ({
      default: m.BatchProductionView,
    })),
  autopilot: () =>
    import('../components/autopilot/AutopilotView').then((m) => ({
      default: m.AutopilotView,
    })),
  calendar: () =>
    import('../components/calendar/ContentCalendarView').then((m) => ({
      default: m.ContentCalendarView,
    })),
  analytics: () =>
    import('../components/analytics/AnalyticsView').then((m) => ({
      default: m.AnalyticsView,
    })),
} as const;

const preloadedTabs = new Set<string>();

/** Tải trước JS chunk khi người dùng di chuột hoặc focus vào mục điều hướng */
export function preloadTab(tab: MainTab): void {
  if (tab === 'home' || preloadedTabs.has(tab)) return;
  const loader = tabLoaders[tab as keyof typeof tabLoaders];
  if (!loader) return;
  preloadedTabs.add(tab);
  void loader().catch(() => {
    preloadedTabs.delete(tab);
  });
}
