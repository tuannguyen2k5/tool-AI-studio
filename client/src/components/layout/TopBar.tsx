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
  ShieldCheck,
  Wand2,
  Video,
} from 'lucide-react';
import { getProjectDuration } from '@shared/engine/timeline';
import { NICHE_PACKS } from '@shared/niches/nichePacks';
import { runProjectQa } from '@shared/utils/qaChecker';
import { useStudioStore, type MainTab } from '../../store/useStudioStore';
import { getNavItem, PROJECT_TABS } from './navConfig';
import { getProjectProgress, openProgressStep, type ProgressStepKey } from '../../utils/projectProgress';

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
        className="flex items-center gap-2 min-w-0 max-w-[220px] xl:max-w-[320px] px-2.5 py-1.5 rounded-lg transition-colors hover:bg-slate-800/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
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
  const project = useStudioStore((s) => s.project);
  const activeTab = useStudioStore((s) => s.activeTab);
  const progress = useMemo(() => getProjectProgress(project), [project]);

  const tabOf = (key: ProgressStepKey): MainTab | undefined =>
    key === 'script' || key === 'voice' ? 'script' : key === 'direct' ? 'studio' : undefined;

  return (
    <ol className="hidden lg:flex items-center gap-0.5 min-w-0" aria-label="Quy trình làm video">
      {progress.steps.map((st, i) => {
        const current = st.key === progress.next.key && !st.done;
        const here = tabOf(st.key) === activeTab && (st.key !== 'voice' || current);
        return (
          <li key={st.key} className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => openProgressStep(st)}
              title={`${st.label}: ${st.hint}`}
              aria-current={here ? 'step' : undefined}
              className={`flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full text-xs whitespace-nowrap cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                current
                  ? 'border-amber-400/60 bg-amber-500/10 text-amber-200'
                  : here
                    ? 'border-slate-600 text-slate-100'
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  st.done ? 'bg-emerald-500 text-slate-950' : current ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {st.done ? <Check className="w-3 h-3" /> : i + 1}
              </span>
              <span className={current ? '' : 'hidden xl:inline'}>{st.label}</span>
            </button>
            {i < progress.steps.length - 1 && <span aria-hidden="true" className="w-2 h-px bg-slate-700" />}
          </li>
        );
      })}
    </ol>
  );
};

interface ToolItem {
  key: string;
  label: string;
  desc: string;
  icon: React.ReactNode;
  badge?: string;
  onClick: () => void;
}

/** Gom các công cụ AI theo thứ tự quy trình vào một menu, để thanh trên gọn. */
const ToolsMenu: React.FC = () => {
  const s = useStudioStore(
    useShallow((st) => ({
      project: st.project,
      setDirectorModalOpen: st.setDirectorModalOpen,
      setStoryboardModalOpen: st.setStoryboardModalOpen,
      setAiArtModalOpen: st.setAiArtModalOpen,
      setVisualReviewModalOpen: st.setVisualReviewModalOpen,
      setQaModalOpen: st.setQaModalOpen,
      setShortsModalOpen: st.setShortsModalOpen,
      setThumbnailModalOpen: st.setThumbnailModalOpen,
      setHistoryModalOpen: st.setHistoryModalOpen,
    }))
  );
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qaCount = useMemo(() => runProjectQa(s.project).length, [s.project]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const groups: { title: string; items: ToolItem[] }[] = [
    {
      title: 'Hình ảnh & dựng',
      items: [
        {
          key: 'storyboard',
          label: 'Phân cảnh',
          desc: 'Bối cảnh cho từng địa điểm trong truyện',
          icon: <LayoutGrid className="w-4 h-4 text-rose-400" />,
          onClick: () => s.setStoryboardModalOpen(true),
        },
        {
          key: 'art',
          label: 'AI vẽ hình',
          desc: 'Thiết kế nhân vật & vẽ bối cảnh riêng',
          icon: <Palette className="w-4 h-4 text-sky-400" />,
          onClick: () => s.setAiArtModalOpen(true),
        },
        {
          key: 'director',
          label: 'Đạo diễn AI',
          desc: 'Góc máy, diễn xuất, chữ nhấn, đạo cụ',
          icon: <Clapperboard className="w-4 h-4 text-violet-400" />,
          onClick: () => s.setDirectorModalOpen(true),
        },
      ],
    },
    {
      title: 'Soát lỗi',
      items: [
        {
          key: 'review',
          label: 'Soát hình',
          desc: 'AI xem khung hình, chỉ lỗi & tự sửa',
          icon: <Eye className="w-4 h-4 text-teal-400" />,
          badge: s.project.visualReview ? `${s.project.visualReview.overall}/10` : undefined,
          onClick: () => s.setVisualReviewModalOpen(true),
        },
        {
          key: 'qa',
          label: 'Soát phim (QA)',
          desc: 'Lỗi kỹ thuật: giọng, chữ, sự kiện…',
          icon: <ShieldCheck className="w-4 h-4 text-amber-400" />,
          badge: qaCount > 0 ? String(qaCount) : undefined,
          onClick: () => s.setQaModalOpen(true),
        },
      ],
    },
    {
      title: 'Xuất bản',
      items: [
        {
          key: 'shorts',
          label: 'Cắt Shorts',
          desc: '1–3 đoạn hay nhất thành video dọc',
          icon: <Scissors className="w-4 h-4 text-emerald-400" />,
          onClick: () => s.setShortsModalOpen(true),
        },
        {
          key: 'thumb',
          label: 'Ảnh bìa',
          desc: 'Ảnh 1080p có chữ lớn',
          icon: <Camera className="w-4 h-4 text-amber-300" />,
          onClick: () => s.setThumbnailModalOpen(true),
        },
        {
          key: 'history',
          label: 'Phiên bản',
          desc: 'Khôi phục bản tự lưu trước thao tác AI',
          icon: <History className="w-4 h-4 text-slate-300" />,
          onClick: () => s.setHistoryModalOpen(true),
        },
      ],
    },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="ui-btn ui-btn-secondary text-xs px-3"
        title="Công cụ AI: phân cảnh, vẽ hình, đạo diễn, soát lỗi, Shorts, ảnh bìa"
      >
        <Wand2 aria-hidden="true" className="w-4 h-4 text-violet-300" />
        <span className="hidden sm:inline">Công cụ</span>
        <ChevronDown aria-hidden="true" className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1.5 w-[min(340px,calc(100vw-1.5rem))] z-50 ui-card shadow-2xl p-1.5 ui-fade-up">
          {groups.map((g, gi) => (
            <div key={g.title} className={gi > 0 ? 'border-t border-slate-800 mt-1 pt-1' : ''}>
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">{g.title}</div>
              {g.items.map((it) => (
                <button
                  key={it.key}
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    it.onClick();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-800/70 focus-visible:bg-slate-800/70 focus-visible:outline-none cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0" aria-hidden="true">
                    {it.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-slate-100">{it.label}</span>
                    <span className="block text-[11px] text-slate-500 truncate">{it.desc}</span>
                  </span>
                  {it.badge && (
                    <span className="ui-chip bg-slate-800 border-slate-700 text-slate-300 tabular-nums shrink-0">{it.badge}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const TopBar: React.FC = () => {
  const { activeTab, setActiveTab, setExportModalOpen, setMobileNavOpen } = useStudioStore(
    useShallow((s) => ({
      activeTab: s.activeTab,
      setActiveTab: s.setActiveTab,
      setExportModalOpen: s.setExportModalOpen,
      setMobileNavOpen: s.setMobileNavOpen,
    }))
  );
  const isProjectTab = PROJECT_TABS.includes(activeTab);
  const nav = getNavItem(activeTab);

  return (
    <header className="h-14 shrink-0 bg-[#12161f] border-b border-slate-800/90 px-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-1.5 min-w-0 shrink">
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
            <ToolsMenu />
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
