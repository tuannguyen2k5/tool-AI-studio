import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type { CustomBackgroundSpec } from '@shared/types';
import { BACKGROUND_CATALOG, drawBackground } from '@shared/engine/backgrounds';
import { CHARACTER_PRESETS } from '@shared/engine/characters';
import { PROP_CATALOG } from '@shared/engine/props';
import { DEMO_PROJECTS } from '@shared/demos/sampleProjects';
import { getSceneBounds } from '@shared/engine/timeline';
import { diversifyProjectBackgrounds } from '@shared/utils/backgroundDiversifier';
import { useShallow } from 'zustand/react/shallow';
import { useStudioStore } from '../../store/useStudioStore';
import { resizeImageFileToDataUrl } from '../../utils/imageCache';
import { api } from '../../api/client';

type LeftTab = 'projects' | 'actors' | 'backgrounds' | 'props' | 'text';

const BgThumb = React.memo<{
  bgId: string;
  active: boolean;
  customBackgrounds?: Record<string, CustomBackgroundSpec>;
}>(({ bgId, active, customBackgrounds }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cvs = ref.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    drawBackground(ctx as any, bgId, cvs.width, cvs.height, 1.2, 'day', 'handdrawn', 'none', customBackgrounds);
  }, [bgId, customBackgrounds]);
  return (
    <canvas
      ref={ref}
      width={128}
      height={72}
      className={`w-full h-14 rounded object-cover border ${active ? 'border-amber-400' : 'border-slate-700'}`}
    />
  );
});

export const LeftAssetPanel: React.FC = () => {
  const [tab, setTab] = useState<LeftTab>('projects');
  const [bgCategory, setBgCategory] = useState<string>('Tất cả');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const propImgInputRef = useRef<HTMLInputElement | null>(null);
  const {
    projectsList,
    project,
    charactersLibrary,
    selectedSceneIndex,
    currentTimeSec,
    openProjectById,
    deleteProjectById,
    setProject,
    mutateProject,
    setActiveTab,
    setAiArtModalOpen,
    showToast,
  } = useStudioStore(
    useShallow((s) => ({
      projectsList: s.projectsList,
      project: s.project,
      charactersLibrary: s.charactersLibrary,
      selectedSceneIndex: s.selectedSceneIndex,
      currentTimeSec: s.currentTimeSec,
      openProjectById: s.openProjectById,
      deleteProjectById: s.deleteProjectById,
      setProject: s.setProject,
      mutateProject: s.mutateProject,
      setActiveTab: s.setActiveTab,
      setAiArtModalOpen: s.setAiArtModalOpen,
      showToast: s.showToast,
    }))
  );

  const currentScene = project.scenes[selectedSceneIndex];
  const bounds = getSceneBounds(project);
  const localT = Math.max(
    0,
    currentTimeSec - (bounds[selectedSceneIndex]?.startSec ?? 0)
  );

  const handleNewEmptyProject = async () => {
    const newProj = {
      ...DEMO_PROJECTS[0],
      id: `proj-${Date.now().toString(36)}`,
      title: 'Phim mới chưa đặt tên',
      notes: '',
      sources: [],
      chapters: [{ id: 'ch1', title: 'Chương 1' }],
      scenes: [
        {
          id: 'sc1',
          chapterId: 'ch1',
          title: '1 · Cảnh mở đầu',
          duration: 4.5,
          backgroundId: 'san_khau_giai_thich',
          timeOfDay: 'day' as const,
          camera: { startZoom: 1, endZoom: 1.03, panX: 0, panY: 0 },
          actors: [
            {
              id: 'a1',
              characterId: 'mc_dan_chuyen',
              x: 0.5,
              y: 0.85,
              scale: 1,
              flipX: false,
              emotion: 'happy' as const,
              animation: 'wave' as const,
            },
          ],
          texts: [],
          dialogues: [
            {
              id: 'd1',
              characterId: 'mc_dan_chuyen',
              speakerName: 'MC Dẫn chuyện',
              text: 'Hãy viết câu Hook gây tò mò cho video mới của bạn tại đây!',
              startTime: 0.2,
              duration: 3.8,
            },
          ],
          actions: [],
          props: [],
        },
      ],
      characters: [CHARACTER_PRESETS.find((c) => c.id === 'mc_dan_chuyen') || CHARACTER_PRESETS[0]],
    };
    const res = await api.createProject(newProj);
    await openProjectById(res.project.id);
    showToast('Đã tạo phim trống mới!');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải tệp JSON của phim!');
  };

  const handleUploadJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await api.importJsonScript(text, {});
      await openProjectById(res.project.id);
      showToast(`Đã mở phim "${res.project.title}" từ tệp JSON!`);
    } catch (err: any) {
      showToast(`Lỗi đọc JSON: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadDemo = async (demoIdx: number) => {
    const demo = DEMO_PROJECTS[demoIdx];
    if (!demo) return;
    const saved = await api.createProject({ ...demo, updatedAt: new Date().toISOString() });
    await openProjectById(saved.project.id);
    showToast(`Đã mở phim mẫu: ${demo.title}`);
  };

  const addActorToScene = (charId: string) => {
    if (!currentScene) return;
    mutateProject((draft) => {
      const sc = draft.scenes[selectedSceneIndex];
      const charDef =
        charactersLibrary.find((c) => c.id === charId) ||
        CHARACTER_PRESETS.find((c) => c.id === charId);
      if (charDef && !draft.characters.some((c) => c.id === charDef.id)) {
        draft.characters.push({ ...charDef });
      }
      sc.actors.push({
        id: `act_${Date.now().toString(36)}`,
        characterId: charId,
        x: Math.min(0.8, 0.3 + sc.actors.length * 0.25),
        y: 0.85,
        scale: 1,
        flipX: sc.actors.length % 2 === 1,
        emotion: 'neutral',
        animation: 'idle',
      });
    });
    showToast('Đã thêm nhân vật vào cảnh!');
  };

  const addPropToScene = (propId: string, defaultSfx: any) => {
    if (!currentScene) return;
    mutateProject((draft) => {
      const sc = draft.scenes[selectedSceneIndex];
      sc.props.push({
        id: `prp_${Date.now().toString(36)}`,
        propId,
        x: 0.5,
        y: 0.45,
        scale: 1,
        startTime: Number(Math.min(Math.max(0, sc.duration - 1.5), localT).toFixed(2)),
        duration: Math.min(2.8, sc.duration),
        sfx: defaultSfx || 'pop',
        entrance: 'pop',
      });
    });
  };

  const addTextToScene = (style: 'banner' | 'callout' | 'stamp') => {
    if (!currentScene) return;
    mutateProject((draft) => {
      const sc = draft.scenes[selectedSceneIndex];
      sc.texts.push({
        id: `txt_${Date.now().toString(36)}`,
        text: style === 'stamp' ? 'ĐIỂM NHẤN' : 'TIÊU ĐỀ MỚI',
        startTime: Number(Math.min(Math.max(0, sc.duration - 1.5), localT).toFixed(2)),
        duration: Math.min(2.8, sc.duration),
        x: 0.5,
        y: 0.2,
        fontSize: 44,
        color: '#fef08a',
        bgColor: style === 'stamp' ? '#dc2626' : '#1e293b',
        style,
        effect: 'pop',
      });
    });
  };

  const addDialogueToScene = () => {
    if (!currentScene) return;
    mutateProject((draft) => {
      const sc = draft.scenes[selectedSceneIndex];
      const lastEnd = sc.dialogues.reduce(
        (m, d) => Math.max(m, d.startTime + (d.audioDuration || d.duration)),
        0
      );
      sc.dialogues.push({
        id: `dlg_${Date.now().toString(36)}`,
        characterId: 'narrator',
        speakerName: 'Người kể',
        text: 'Lời thoại mới...',
        startTime: Number(Math.min(sc.duration - 0.5, lastEnd + 0.1).toFixed(2)),
        duration: 2.5,
      });
    });
  };

  const allCharacters =
    charactersLibrary.length > 0 ? charactersLibrary : CHARACTER_PRESETS;

  const navBtns: { id: LeftTab; label: string; icon: React.ReactNode }[] = [
    { id: 'projects', label: 'Dự án', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'actors', label: 'Nhân vật', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'backgrounds', label: 'Bối cảnh', icon: <ImageIcon className="w-3.5 h-3.5" /> },
    { id: 'props', label: 'Đồ vật', icon: <Box className="w-3.5 h-3.5" /> },
    { id: 'text', label: 'Chữ & lời', icon: <MessageSquare className="w-3.5 h-3.5" /> },
  ];

  return (
    <aside className="w-60 bg-[#12161f] border-r border-slate-800 flex flex-col shrink-0 overflow-hidden">
      {/* Top 5 icon tabs */}
      <div className="grid grid-cols-5 border-b border-slate-800 bg-[#0d1017]">
        {navBtns.map((b) => (
          <button
            key={b.id}
            onClick={() => setTab(b.id)}
            className={`py-2 px-1 flex flex-col items-center gap-1 text-[10px] font-medium border-b-2 transition cursor-pointer ${
              tab === b.id
                ? 'border-amber-400 text-amber-400 bg-slate-900/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {b.icon}
            <span className="truncate max-w-full">{b.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 text-xs">
        {tab === 'projects' && (
          <>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Tên phim
              </label>
              <input
                value={project.title}
                onChange={(e) =>
                  setProject({ ...project, title: e.target.value }, false)
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1.5">
              <button
                onClick={handleNewEmptyProject}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/80 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" /> Phim trống
              </button>
              <button
                onClick={() => setActiveTab('create')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> AI viết kịch bản
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={handleDownloadJson}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/80 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Tải JSON
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/80 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Mở JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleUploadJson}
                  className="hidden"
                />
              </div>
            </div>

            <div className="pt-1 border-t border-slate-800">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
                Phim mẫu sẵn (3 ngách)
              </div>
              <div className="space-y-1">
                {DEMO_PROJECTS.map((d, i) => (
                  <button
                    key={d.id}
                    onClick={() => handleLoadDemo(i)}
                    className="w-full text-left px-2 py-1.5 rounded bg-[#0b0e14] hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 truncate cursor-pointer"
                  >
                    ❖ {d.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1 border-t border-slate-800">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5 flex items-center justify-between">
                <span>Phim đã lưu ({projectsList.length})</span>
                <FolderOpen className="w-3 h-3" />
              </div>
              <div className="space-y-1.5">
                {projectsList.map((p) => {
                  const isCurrent = p.id === project.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => openProjectById(p.id)}
                      className={`group p-2 rounded-lg border cursor-pointer transition ${
                        isCurrent
                          ? 'bg-amber-500/10 border-amber-500/60'
                          : 'bg-[#0b0e14] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-medium text-slate-100 text-[11px] line-clamp-2">
                          {p.title}
                        </span>
                        {projectsList.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteProjectById(p.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer"
                            title="Xóa phim"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1 text-[10px] text-slate-400">
                        {p.sceneCount} cảnh · {Math.round(p.durationSec)}s · {p.aspectRatio}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === 'actors' && (
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400 mb-1">
              Bấm để thêm nhân vật vào cảnh hiện tại:
            </div>
            {allCharacters.map((c) => (
              <button
                key={c.id}
                onClick={() => addActorToScene(c.id)}
                className="w-full flex items-center justify-between p-2 rounded-lg bg-[#0b0e14] hover:bg-slate-800 border border-slate-800 text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-100 truncate">{c.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{c.role}</div>
                </div>
                <Plus className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              </button>
            ))}
          </div>
        )}

        {tab === 'backgrounds' && (
          <div className="space-y-2">
            <button
              onClick={() => setAiArtModalOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> AI vẽ nền & nhân vật theo kịch bản
            </button>
            <button
              onClick={() => {
                const diversified = diversifyProjectBackgrounds(project);
                setProject(diversified, true);
                const uniqueCnt = new Set(diversified.scenes.map((s) => s.backgroundId)).size;
                showToast(`Đã phối ${uniqueCnt} bối cảnh & ánh sáng đa dạng cho ${diversified.scenes.length} cảnh!`);
              }}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> Tự đa dạng bối cảnh ({BACKGROUND_CATALOG.length} nền)
            </button>

            {Object.values(project.customBackgrounds ?? {}).length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-slate-800">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                  ✨ Bối cảnh AI đã vẽ ({Object.values(project.customBackgrounds ?? {}).length})
                </div>
                {Object.values(project.customBackgrounds ?? {}).map((bg) => {
                  const active = currentScene?.backgroundId === bg.id;
                  return (
                    <button
                      key={bg.id}
                      onClick={() =>
                        mutateProject((draft) => {
                          if (draft.scenes[selectedSceneIndex]) {
                            draft.scenes[selectedSceneIndex].backgroundId = bg.id;
                          }
                        })
                      }
                      className={`w-full p-1.5 rounded-lg border text-left transition cursor-pointer ${
                        active
                          ? 'bg-sky-500/15 border-sky-400'
                          : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <BgThumb bgId={bg.id} active={active} customBackgrounds={project.customBackgrounds} />
                      <div className="mt-1 flex items-center justify-between">
                        <span className="font-medium text-[11px] text-slate-200 truncate">
                          ✨ {bg.name}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">AI vẽ</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-1">
              {['Tất cả', ...Array.from(new Set(BACKGROUND_CATALOG.map((b) => b.category)))].map(
                (cat) => (
                  <button
                    key={cat}
                    onClick={() => setBgCategory(cat)}
                    className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                      bgCategory === cat
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-semibold'
                        : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {BACKGROUND_CATALOG.filter(
                (bg) => bgCategory === 'Tất cả' || bg.category === bgCategory
              ).map((bg) => {
                const active = currentScene?.backgroundId === bg.id;
                return (
                  <button
                    key={bg.id}
                    onClick={() =>
                      mutateProject((draft) => {
                        if (draft.scenes[selectedSceneIndex]) {
                          draft.scenes[selectedSceneIndex].backgroundId = bg.id;
                        }
                      })
                    }
                    className={`p-1.5 rounded-lg border text-left transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400'
                        : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <BgThumb bgId={bg.id} active={active} />
                    <div className="mt-1 flex items-center justify-between">
                      <span className="font-medium text-[11px] text-slate-200 truncate">
                        {bg.name}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        {bg.category}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'props' && (
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400 mb-1">
              Thêm đồ vật / biểu đồ vào cảnh tại kim chạy:
            </div>
            <button
              onClick={() => propImgInputRef.current?.click()}
              disabled={!currentScene}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 font-semibold cursor-pointer disabled:opacity-40"
            >
              <Upload className="w-3.5 h-3.5" /> Chèn ảnh tư liệu (PNG/JPG)
            </button>
            <input
              ref={propImgInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file || !currentScene) return;
                try {
                  const dataUrl = await resizeImageFileToDataUrl(file, 640);
                  const label = file.name.replace(/\.[^.]+$/, '').slice(0, 28);
                  mutateProject((draft) => {
                    const sc = draft.scenes[selectedSceneIndex];
                    sc.props.push({
                      id: `prp_img_${Date.now().toString(36)}`,
                      propId: 'anh_tu_lieu',
                      label,
                      imageDataUrl: dataUrl,
                      x: 0.5,
                      y: 0.45,
                      scale: 1.15,
                      startTime: Number(Math.min(Math.max(0, sc.duration - 1.5), localT).toFixed(2)),
                      duration: Math.min(3.5, sc.duration),
                      sfx: 'pop',
                      entrance: 'pop',
                    });
                  });
                  showToast('Đã chèn ảnh tư liệu vào cảnh!');
                } catch (err: any) {
                  showToast(err.message);
                }
              }}
            />
            {PROP_CATALOG.map((p) => (
              <button
                key={p.id}
                onClick={() => addPropToScene(p.id, p.defaultSfx)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0b0e14] hover:bg-slate-800 border border-slate-800 text-slate-200 cursor-pointer"
              >
                <span className="truncate">{p.name}</span>
                <Plus className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              </button>
            ))}
          </div>
        )}

        {tab === 'text' && (
          <div className="space-y-2">
            <div className="text-[11px] text-slate-400">Thêm lớp Chữ & Lời thoại:</div>
            <button
              onClick={() => addTextToScene('banner')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> + Thẻ Tiêu đề / Banner
            </button>
            <button
              onClick={() => addTextToScene('stamp')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> + Dấu đóng nhấn mạnh
            </button>
            <button
              onClick={addDialogueToScene}
              className="w-full flex items-center gap-2 px-3 py-2 rounded bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> + Câu thoại / Thuyết minh
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
