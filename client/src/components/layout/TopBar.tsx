import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Camera,
  Check,
  ChevronDown,
  FolderOpen,
  History,
  LayoutGrid,
  Clapperboard,
  Eye,
  Menu,
  Palette,
  Plus,
  Scissors,
  Video,
} from 'lucide-react';
import { getProjectDuration } from '@shared/engine/timeline';
import { NICHE_PACKS } from '@shared/niches/nichePacks';
import { runProjectQa } from '@shared/utils/qaChecker';
import { useStudioStore, type MainTab } from '../../store/useStudioStore';
import { getNavItem, PROJECT_TABS } from './navConfig';

export function formatMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const ProjectSwitcher: React.FC = () => {
  const { project, projectsList, openProjectById, saveStatus, lastSavedText, setActiveTab, setHistoryModalOpen } = useStudioStore(
    useShallow((s) => ({
      project: s.project,
      projectsList: s.projectsList,
      openProjectById: s.openProjectById,
      saveStatus: s.saveStatus,
      lastSavedText: s.lastSavedText,
      setActiveTab: s.setActiveTab,
      setHistoryModalOpen: s.setHistoryModalOpen,
    }))
  );
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const totalDuration = useMemo(() => getProjectDuration(project), [project]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const niche = NICHE_PACKS[project.niche];

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 min-w-0 max-w-[340px] px-2.5 py-1.5 rounded-lg transition-colors hover:bg-slate-800/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Đổi dự án đang mở"
      >
        <span className="text-lg leading-none shrink-0" aria-hidden="true">{niche?.icon ?? '🎬'}</span>
        <span className="min-w-0 text-left">
          <span className="block text-sm font-semibold text-white truncate">{project.title}</span>
          <span className="block text-[11px] text-slate-400 truncate tabular-nums">
            {project.aspectRatio} · {project.scenes.length} cảnh · {formatMMSS(totalDuration)} ·{' '}
            <span className={saveStatus === 'unsaved' ? 'text-rose-400' : 'text-emerald-400/90'}>
              {saveStatus === 'saving' ? 'đang lưu…' : saveStatus === 'unsaved' ? 'chưa lưu được' : `đã lưu ${lastSavedText}`}
            </span>
          </span>
        </span>
        <ChevronDown aria-hidden="true" className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-[min(380px,calc(100vw-2rem))] z-50 ui-card shadow-2xl p-1.5 ui-fade-up">
          <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Dự án gần đây
          </div>
          <ul className="max-h-80 overflow-y-auto" role="listbox">
            {projectsList.map((p) => {
              const active = p.id === project.id;
              return (
                <li key={p.id}>
                  <button
                    role="option"
                    aria-selected={active}
                    onClick={async () => {
                      setOpen(false);
                      if (!active) await openProjectById(p.id);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left cursor-pointer ${
                      active ? 'bg-amber-500/10' : 'hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="text-base shrink-0">{NICHE_PACKS[p.niche as keyof typeof NICHE_PACKS]?.icon ?? '🎬'}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-slate-100 truncate">{p.title}</span>
                      <span className="block text-[11px] text-slate-500">
                        {p.aspectRatio} · {p.sceneCount} cảnh · {formatMMSS(p.durationSec)}
                      </span>
                    </span>
                    {active && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-slate-800 mt-1 pt-1 flex gap-1">
            <button
              onClick={() => {
                setOpen(false);
                setActiveTab('home');
              }}
              className="ui-btn ui-btn-ghost flex-1 text-xs"
            >
              <FolderOpen className="w-3.5 h-3.5" /> Tất cả dự án
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setActiveTab('create');
              }}
              className="ui-btn ui-btn-ghost flex-1 text-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Video mới
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setHistoryModalOpen(true);
              }}
              className="ui-btn ui-btn-ghost flex-1 text-xs"
              title="Lịch sử phiên bản: các bản tự lưu trước mỗi thao tác AI — khôi phục khi cần"
            >
              <History className="w-3.5 h-3.5" /> Phiên bản
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const WorkflowSteps: React.FC = () => {
  const { project, activeTab, setActiveTab, setExportModalOpen } = useStudioStore(
    useShallow((s) => ({
      project: s.project,
      activeTab: s.activeTab,
      setActiveTab: s.setActiveTab,
      setExportModalOpen: s.setExportModalOpen,
    }))
  );

  const status = useMemo(() => {
    const lines = project.scenes.flatMap((s) => s.dialogues).filter((d) => d.text.trim().length > 0);
    const voiced = lines.filter((d) => Boolean(d.audioUrl)).length;
    const qaErrors = runProjectQa(project).filter((i) => i.severity === 'error').length;
    return {
      script: lines.length > 0,
      voice: lines.length > 0 && voiced === lines.length,
      voiceText: lines.length > 0 ? `${voiced}/${lines.length}` : '',
      qa: qaErrors === 0,
    };
  }, [project]);

  const steps: { key: string; label: string; done: boolean; hint?: string; tab?: MainTab; onClick: () => void }[] = [
    { key: 'script', label: 'Kịch bản', done: status.script, tab: 'script', onClick: () => setActiveTab('script') },
    {
      key: 'voice',
      label: 'Giọng đọc',
      done: status.voice,
      hint: status.voiceText,
      onClick: () => setActiveTab('script'),
    },
    { key: 'studio', label: 'Dựng & soát', done: status.qa, tab: 'studio', onClick: () => setActiveTab('studio') },
    { key: 'export', label: 'Xuất & đăng', done: false, onClick: () => setExportModalOpen(true) },
  ];

  return (
    <ol className="hidden xl:flex items-center gap-1" aria-label="Quy trình làm video">
      {steps.map((st, i) => {
        const current = st.tab === activeTab;
        return (
          <li key={st.key} className="flex items-center gap-1">
            <button
              onClick={st.onClick}
              title={st.hint ? `${st.label}: ${st.hint} câu đã có giọng` : st.label}
              className={`flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                current
                  ? 'border-amber-400/60 bg-amber-500/10 text-amber-200'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  st.done ? 'bg-emerald-500 text-slate-950' : current ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {st.done ? <Check className="w-3 h-3" /> : i + 1}
              </span>
              {st.label}
            </button>
            {i < steps.length - 1 && <span className="w-3 h-px bg-slate-700" />}
          </li>
        );
      })}
    </ol>
  );
};

export const TopBar: React.FC = () => {
  const { activeTab, setActiveTab, setExportModalOpen, setThumbnailModalOpen, setMobileNavOpen, setDirectorModalOpen, setShortsModalOpen, setAiArtModalOpen, setStoryboardModalOpen, setVisualReviewModalOpen } =
    useStudioStore(
      useShallow((s) => ({
        activeTab: s.activeTab,
        setActiveTab: s.setActiveTab,
        setExportModalOpen: s.setExportModalOpen,
        setThumbnailModalOpen: s.setThumbnailModalOpen,
        setMobileNavOpen: s.setMobileNavOpen,
        setDirectorModalOpen: s.setDirectorModalOpen,
        setShortsModalOpen: s.setShortsModalOpen,
        setAiArtModalOpen: s.setAiArtModalOpen,
        setStoryboardModalOpen: s.setStoryboardModalOpen,
        setVisualReviewModalOpen: s.setVisualReviewModalOpen,
      }))
    );
  const isProjectTab = PROJECT_TABS.includes(activeTab);
  const nav = getNavItem(activeTab);

  return (
    <header className="h-14 shrink-0 bg-[#12161f] border-b border-slate-800/90 px-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="md:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
          aria-label="Mở menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        {isProjectTab ? (
          <ProjectSwitcher />
        ) : (
          <div className="min-w-0 px-1">
            <h1 className="text-sm font-bold text-white truncate">{nav.label}</h1>
            <p className="text-[11px] text-slate-400 truncate hidden sm:block">{nav.description}</p>
          </div>
        )}
      </div>

      {isProjectTab && <WorkflowSteps />}

      <div className="flex items-center gap-2 shrink-0">
        {isProjectTab ? (
          <>
            <button
              onClick={() => setDirectorModalOpen(true)}
              title="Đạo diễn tự động: chia góc máy, diễn xuất, chữ nhấn, đạo cụ theo lời thoại"
              aria-label="Đạo diễn AI"
              className="ui-btn ui-btn-secondary text-xs px-3"
            >
              <Clapperboard aria-hidden="true" className="w-4 h-4 text-violet-400" />
              <span className="hidden lg:inline">Đạo diễn AI</span>
            </button>
            <button
              onClick={() => setStoryboardModalOpen(true)}
              title="Bảng phân cảnh: xem & sửa bối cảnh cho từng địa điểm trong truyện"
              aria-label="Phân cảnh"
              className="ui-btn ui-btn-secondary text-xs px-3"
            >
              <LayoutGrid aria-hidden="true" className="w-4 h-4 text-rose-400" />
              <span className="hidden lg:inline">Phân cảnh</span>
            </button>
            <button
              onClick={() => setAiArtModalOpen(true)}
              title="AI phân tích kịch bản → tự thiết kế nhân vật & tự vẽ bối cảnh riêng"
              aria-label="AI Vẽ Hình"
              className="ui-btn ui-btn-secondary text-xs px-3"
            >
              <Palette aria-hidden="true" className="w-4 h-4 text-sky-400" />
              <span className="hidden lg:inline">AI Vẽ Hình</span>
            </button>
            <button
              onClick={() => setVisualReviewModalOpen(true)}
              title="AI soát hình: AI xem các khung hình chính, chỉ lỗi (bối cảnh lệch, chữ che mặt, đạo cụ sai…) và tự sửa"
              aria-label="Soát hình"
              className="ui-btn ui-btn-secondary text-xs px-3"
            >
              <Eye aria-hidden="true" className="w-4 h-4 text-teal-400" />
              <span className="hidden lg:inline">Soát hình</span>
            </button>
            <button
              onClick={() => setShortsModalOpen(true)}
              title="Cắt 1–3 Shorts 30–60 giây từ đoạn hay nhất của video dài"
              aria-label="Cắt Shorts"
              className="ui-btn ui-btn-secondary text-xs px-3"
            >
              <Scissors aria-hidden="true" className="w-4 h-4 text-emerald-400" />
              <span className="hidden lg:inline">Cắt Shorts</span>
            </button>
            <button
              onClick={() => setThumbnailModalOpen(true)}
              title="Tạo ảnh bìa 1080p có chữ hoặc tải ảnh khung gốc"
              aria-label="Ảnh bìa"
              className="ui-btn ui-btn-secondary text-xs px-3"
            >
              <Camera aria-hidden="true" className="w-4 h-4 text-amber-400" />
              <span className="hidden lg:inline">Ảnh bìa</span>
            </button>
            <button
              onClick={() => setExportModalOpen(true)}
              aria-label="Xuất video"
              className="ui-btn text-xs px-3 bg-rose-600 hover:bg-rose-500 text-white"
            >
              <Video aria-hidden="true" className="w-4 h-4" />
              <span className="hidden sm:inline">Xuất video</span>
            </button>
          </>
        ) : (
          activeTab !== 'create' && (
            <button onClick={() => setActiveTab('create')} className="ui-btn ui-btn-primary text-xs px-3">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Tạo video mới</span>
            </button>
          )
        )}
      </div>
    </header>
  );
};
