import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStudioStore, type MainTab } from './store/useStudioStore';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { HomeView } from './components/home/HomeView';
import { tabLoaders } from './utils/tabPreload';

const ChannelStarterView = lazy(tabLoaders.onboarding);
const StudioView = lazy(tabLoaders.studio);
const CreateMovieView = lazy(tabLoaders.create);
const ScriptAndEvalView = lazy(tabLoaders.script);
const CharacterStudioView = lazy(tabLoaders.characters);
const ChannelPlaybookView = lazy(tabLoaders.playbook);
const BatchProductionView = lazy(tabLoaders.batch);
const AutopilotView = lazy(tabLoaders.autopilot);
const AnalyticsView = lazy(tabLoaders.analytics);
const ContentCalendarView = lazy(tabLoaders.calendar);

const ExportModal = lazy(() =>
  import('./components/modals/ExportModal').then((m) => ({ default: m.ExportModal }))
);
const SettingsModal = lazy(() =>
  import('./components/modals/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const QaModal = lazy(() =>
  import('./components/modals/QaModal').then((m) => ({ default: m.QaModal }))
);
const ThumbnailModal = lazy(() =>
  import('./components/modals/ThumbnailModal').then((m) => ({ default: m.ThumbnailModal }))
);
const HelpModal = lazy(() =>
  import('./components/modals/HelpModal').then((m) => ({ default: m.HelpModal }))
);
const DirectorModal = lazy(() =>
  import('./components/modals/DirectorModal').then((m) => ({ default: m.DirectorModal }))
);
const VisualReviewModal = lazy(() =>
  import('./components/modals/VisualReviewModal').then((m) => ({ default: m.VisualReviewModal }))
);
const VersionHistoryModal = lazy(() =>
  import('./components/modals/VersionHistoryModal').then((m) => ({ default: m.VersionHistoryModal }))
);
const StoryboardModal = lazy(() =>
  import('./components/modals/StoryboardModal').then((m) => ({ default: m.StoryboardModal }))
);
const ShortsModal = lazy(() =>
  import('./components/modals/ShortsModal').then((m) => ({ default: m.ShortsModal }))
);
const AiArtModal = lazy(() =>
  import('./components/modals/AiArtModal').then((m) => ({ default: m.AiArtModal }))
);

const VALID_TABS: MainTab[] = [
  'home',
  'onboarding',
  'create',
  'script',
  'studio',
  'characters',
  'playbook',
  'batch',
  'autopilot',
  'calendar',
  'analytics',
];

function parseHashState(): { tab?: MainTab; projectId?: string } {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return {};
  const params = new URLSearchParams(raw);
  const t = params.get('tab') as MainTab | null;
  const p = params.get('project') || undefined;
  return {
    tab: t && VALID_TABS.includes(t) ? t : undefined,
    projectId: p,
  };
}

/** Đọc hash một lần lúc tải trang (trước khi app kịp ghi đè), để F5 / mở link giữ đúng trang & dự án. */
const INITIAL_HASH = parseHashState();

export const App: React.FC = () => {
  const {
    activeTab,
    projectId,
    saveStatus,
    initLoad,
    setActiveTab,
    openProjectById,
    toastMessage,
    sidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    exportModalOpen,
    settingsModalOpen,
    qaModalOpen,
    thumbnailModalOpen,
    helpModalOpen,
    directorModalOpen,
    shortsModalOpen,
    storyboardModalOpen,
    historyModalOpen,
    visualReviewModalOpen,
    aiArtModalOpen,
  } = useStudioStore(
    useShallow((s) => ({
      activeTab: s.activeTab,
      projectId: s.project?.id,
      saveStatus: s.saveStatus,
      initLoad: s.initLoad,
      setActiveTab: s.setActiveTab,
      openProjectById: s.openProjectById,
      toastMessage: s.toastMessage,
      sidebarCollapsed: s.sidebarCollapsed,
      mobileNavOpen: s.mobileNavOpen,
      setMobileNavOpen: s.setMobileNavOpen,
      exportModalOpen: s.exportModalOpen,
      settingsModalOpen: s.settingsModalOpen,
      qaModalOpen: s.qaModalOpen,
      thumbnailModalOpen: s.thumbnailModalOpen,
      helpModalOpen: s.helpModalOpen,
      directorModalOpen: s.directorModalOpen,
      shortsModalOpen: s.shortsModalOpen,
      storyboardModalOpen: s.storyboardModalOpen,
      historyModalOpen: s.historyModalOpen,
      visualReviewModalOpen: s.visualReviewModalOpen,
      aiArtModalOpen: s.aiArtModalOpen,
    }))
  );

  const [ready, setReady] = useState(false);
  useEffect(() => {
    const initial = INITIAL_HASH;
    initLoad().then(async () => {
      if (initial.tab) setActiveTab(initial.tab);
      if (initial.projectId && initial.projectId !== useStudioStore.getState().project.id) {
        await openProjectById(initial.projectId).catch(() => {});
      }
    }).finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initLoad]);

  // Đồng bộ tab & id dự án lên URL hash để F5 giữ nguyên màn hình
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams();
    params.set('tab', activeTab);
    if (projectId) params.set('project', projectId);
    const nextHash = `#${params.toString()}`;
    if (window.location.hash !== nextHash) {
      // Đổi trang → thêm vào lịch sử để nút Back/Forward của trình duyệt dùng được;
      // chỉ đổi id dự án (cùng trang) thì thay thế, tránh lịch sử rác.
      const prevTab = parseHashState().tab;
      if (prevTab && prevTab !== activeTab) window.history.pushState(null, '', nextHash);
      else window.history.replaceState(null, '', nextHash);
    }
  }, [activeTab, projectId, ready]);

  // Back/Forward của trình duyệt: quay về trang & dự án tương ứng
  useEffect(() => {
    const onPop = () => {
      const st = parseHashState();
      if (st.tab && st.tab !== useStudioStore.getState().activeTab) setActiveTab(st.tab);
      if (st.projectId && st.projectId !== useStudioStore.getState().project.id) {
        openProjectById(st.projectId).catch(() => {});
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [setActiveTab, openProjectById]);

  // Cảnh báo nếu đóng tab khi thay đổi chưa lưu xong
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveStatus === 'saving' || saveStatus === 'unsaved') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveStatus]);

  // Studio cần nhiều chỗ: tự thu gọn thanh bên ở đó trừ khi người dùng đã tự chọn.
  const collapsed = sidebarCollapsed ?? activeTab === 'studio';

  return (
    <div className="h-screen w-screen flex bg-[#0b0e14] text-slate-100 overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-amber-400 focus:text-slate-950 focus:font-bold focus:text-xs"
      >
        Chuyển tới nội dung chính
      </a>
      <div className="hidden md:flex shrink-0">
        <Sidebar collapsed={collapsed} />
      </div>

      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="shadow-2xl">
            <Sidebar collapsed={false} mobile />
          </div>
          <button
            className="flex-1 bg-black/60"
            aria-label="Đóng menu"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar />
        <main id="main-content" tabIndex={-1} className="flex-1 min-h-0 flex flex-col focus:outline-none">
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                Đang tải giao diện…
              </div>
            }
          >
            {activeTab === 'home' && <HomeView />}
            {activeTab === 'onboarding' && <ChannelStarterView />}
            {activeTab === 'create' && <CreateMovieView />}
            {activeTab === 'script' && <ScriptAndEvalView />}
            {activeTab === 'studio' && <StudioView />}
            {activeTab === 'characters' && <CharacterStudioView />}
            {activeTab === 'playbook' && <ChannelPlaybookView />}
            {activeTab === 'batch' && <BatchProductionView />}
            {activeTab === 'autopilot' && <AutopilotView />}
            {activeTab === 'calendar' && <ContentCalendarView />}
            {activeTab === 'analytics' && <AnalyticsView />}
          </Suspense>
        </main>
      </div>

      <Suspense fallback={null}>
        {exportModalOpen ? <ExportModal /> : null}
        {settingsModalOpen ? <SettingsModal /> : null}
        {qaModalOpen ? <QaModal /> : null}
        {thumbnailModalOpen ? <ThumbnailModal /> : null}
        {helpModalOpen ? <HelpModal /> : null}
        {directorModalOpen ? <DirectorModal /> : null}
        {shortsModalOpen ? <ShortsModal /> : null}
        {storyboardModalOpen ? <StoryboardModal /> : null}
        {historyModalOpen ? <VersionHistoryModal /> : null}
        {visualReviewModalOpen ? <VisualReviewModal /> : null}
        {aiArtModalOpen ? <AiArtModal /> : null}
      </Suspense>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-xl bg-slate-900 border border-amber-400/60 text-amber-200 text-sm font-medium shadow-2xl ui-fade-up"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default App;
