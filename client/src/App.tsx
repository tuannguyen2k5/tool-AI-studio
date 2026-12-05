import React, { useEffect } from 'react';
import { useStudioStore } from './store/useStudioStore';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { HomeView } from './components/home/HomeView';
import { ChannelStarterView } from './components/onboarding/ChannelStarterView';
import { StudioView } from './components/studio/StudioView';
import { CreateMovieView } from './components/wizard/CreateMovieView';
import { ScriptAndEvalView } from './components/script/ScriptAndEvalView';
import { CharacterStudioView } from './components/characters/CharacterStudioView';
import { ChannelPlaybookView } from './components/playbook/ChannelPlaybookView';
import { BatchProductionView } from './components/batch/BatchProductionView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { ContentCalendarView } from './components/calendar/ContentCalendarView';
import { ExportModal } from './components/modals/ExportModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { QaModal } from './components/modals/QaModal';
import { ThumbnailModal } from './components/modals/ThumbnailModal';
import { HelpModal } from './components/modals/HelpModal';
import { DirectorModal } from './components/modals/DirectorModal';
import { ShortsModal } from './components/modals/ShortsModal';

export const App: React.FC = () => {
  const { activeTab, initLoad, toastMessage, sidebarCollapsed, mobileNavOpen, setMobileNavOpen } =
    useStudioStore();

  useEffect(() => {
    initLoad();
  }, [initLoad]);

  // Studio cần nhiều chỗ: tự thu gọn thanh bên ở đó trừ khi người dùng đã tự chọn.
  const collapsed = sidebarCollapsed ?? activeTab === 'studio';

  return (
    <div className="h-screen w-screen flex bg-[#0b0e14] text-slate-100 overflow-hidden">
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
        <main className="flex-1 min-h-0 flex flex-col">
          {activeTab === 'home' && <HomeView />}
          {activeTab === 'onboarding' && <ChannelStarterView />}
          {activeTab === 'create' && <CreateMovieView />}
          {activeTab === 'script' && <ScriptAndEvalView />}
          {activeTab === 'studio' && <StudioView />}
          {activeTab === 'characters' && <CharacterStudioView />}
          {activeTab === 'playbook' && <ChannelPlaybookView />}
          {activeTab === 'batch' && <BatchProductionView />}
          {activeTab === 'calendar' && <ContentCalendarView />}
          {activeTab === 'analytics' && <AnalyticsView />}
        </main>
      </div>

      <ExportModal />
      <SettingsModal />
      <QaModal />
      <ThumbnailModal />
      <HelpModal />
      <DirectorModal />
      <ShortsModal />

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
