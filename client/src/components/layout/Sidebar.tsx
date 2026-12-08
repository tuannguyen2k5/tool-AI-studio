import React from 'react';
import { Film, Keyboard, PanelLeftClose, PanelLeftOpen, Settings, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useStudioStore } from '../../store/useStudioStore';
import { preloadTab } from '../../utils/tabPreload';
import { NAV_GROUPS } from './navConfig';

interface SidebarProps {
  collapsed: boolean;
  /** Bản ngăn kéo trên màn hình nhỏ */
  mobile?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, mobile = false }) => {
  const {
    activeTab,
    setActiveTab,
    channelProfile,
    toggleSidebar,
    setSettingsModalOpen,
    setHelpModalOpen,
    setMobileNavOpen,
    aiSettings,
  } = useStudioStore(
    useShallow((s) => ({
      activeTab: s.activeTab,
      setActiveTab: s.setActiveTab,
      channelProfile: s.channelProfile,
      toggleSidebar: s.toggleSidebar,
      setSettingsModalOpen: s.setSettingsModalOpen,
      setHelpModalOpen: s.setHelpModalOpen,
      setMobileNavOpen: s.setMobileNavOpen,
      aiSettings: s.aiSettings,
    }))
  );

  const planApplied = Boolean(channelProfile?.beginnerPlanAppliedAt);
  const hasAiKey = Boolean(
    aiSettings &&
      ((aiSettings.activeProvider === 'gemini' && aiSettings.geminiApiKey) ||
        (aiSettings.activeProvider === 'claude' && aiSettings.claudeApiKey) ||
        (aiSettings.activeProvider === 'openai' && (aiSettings.openaiApiKey || aiSettings.openaiBaseUrl.includes('localhost'))))
  );

  const narrow = collapsed && !mobile;

  return (
    <aside
      className={`h-full flex flex-col bg-[#0f131b] border-r border-slate-800/90 select-none overflow-hidden whitespace-nowrap transition-[width] duration-200 ${
        mobile ? 'w-72' : narrow ? 'w-[68px]' : 'w-60'
      }`}
      aria-label="Điều hướng chính"
    >
      {/* Brand */}
      <div className={`h-14 shrink-0 flex items-center gap-2.5 border-b border-slate-800/90 ${narrow ? 'justify-center px-2' : 'px-4'}`}>
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-slate-950 shadow shrink-0" aria-hidden="true">
          <Film className="w-4 h-4" />
        </div>
        {!narrow && (
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm text-white leading-tight truncate">Xưởng Hoạt Hình</div>
            <div className="text-[11px] text-slate-500 truncate">
              {channelProfile?.channelName || 'Studio video đa nền tảng'}
            </div>
          </div>
        )}
        {mobile && (
          <button
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng menu"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto py-3 space-y-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className={narrow ? 'px-2' : 'px-3'}>
            {!narrow ? (
              <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {group.title}
              </div>
            ) : (
              <div className="mx-auto mb-1.5 w-6 border-t border-slate-800" />
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = activeTab === item.id;
                const showNew = item.id === 'onboarding' && !planApplied;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => setActiveTab(item.id)}
                      onMouseEnter={() => preloadTab(item.id)}
                      onFocus={() => preloadTab(item.id)}
                      title={narrow ? `${item.label} — ${item.description}` : item.description}
                      aria-label={narrow ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={`relative w-full flex items-center gap-2.5 rounded-lg text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                        narrow ? 'justify-center h-10' : 'px-2.5 py-2'
                      } ${
                        active
                          ? 'bg-amber-500/15 text-amber-200 font-semibold'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      {active && (
                        <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-amber-400" />
                      )}
                      <span aria-hidden="true" className={active ? 'text-amber-300' : 'text-slate-400'}>{item.icon}</span>
                      {!narrow && <span className="flex-1 text-left truncate">{item.label}</span>}
                      {showNew &&
                        (narrow ? (
                          <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-emerald-400" />
                        ) : (
                          <span className="ui-chip bg-emerald-500/15 border-emerald-500/40 text-emerald-300">Mới</span>
                        ))}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className={`shrink-0 border-t border-slate-800/90 py-2 space-y-0.5 ${narrow ? 'px-2' : 'px-3'}`}>
        <button
          onClick={() => setSettingsModalOpen(true)}
          title="Cài đặt AI (Gemini / Claude / OpenAI)"
          aria-label={narrow ? 'Cài đặt AI' : undefined}
          className={`w-full flex items-center gap-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
            narrow ? 'justify-center h-10' : 'px-2.5 py-2'
          }`}
        >
          <span className="relative text-slate-400" aria-hidden="true">
            <Settings className="w-[18px] h-[18px]" />
            <span
              className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${hasAiKey ? 'bg-emerald-400' : 'bg-amber-400'}`}
            />
          </span>
          {!narrow && (
            <span className="flex-1 text-left">
              Cài đặt AI
              <span className="block text-[10px] text-slate-500">
                {hasAiKey ? 'Đã kết nối API' : 'Chưa có khóa API — vẫn dùng được chế độ 0đ'}
              </span>
            </span>
          )}
        </button>
        <button
          onClick={() => setHelpModalOpen(true)}
          title="Hướng dẫn vận hành & phím tắt"
          aria-label={narrow ? 'Hướng dẫn vận hành' : undefined}
          className={`w-full flex items-center gap-2.5 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
            narrow ? 'justify-center h-10' : 'px-2.5 py-2'
          }`}
        >
          <Keyboard aria-hidden="true" className="w-[18px] h-[18px] text-slate-400" />
          {!narrow && <span className="flex-1 text-left">Hướng dẫn vận hành</span>}
        </button>
        {!mobile && (
          <button
            onClick={() => toggleSidebar(collapsed)}
            title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            className={`w-full flex items-center gap-2.5 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              narrow ? 'justify-center h-10' : 'px-2.5 py-2'
            }`}
          >
            <span aria-hidden="true">
              {collapsed ? <PanelLeftOpen className="w-[18px] h-[18px]" /> : <PanelLeftClose className="w-[18px] h-[18px]" />}
            </span>
            {!narrow && <span className="flex-1 text-left">Thu gọn</span>}
          </button>
        )}
      </div>
    </aside>
  );
};
