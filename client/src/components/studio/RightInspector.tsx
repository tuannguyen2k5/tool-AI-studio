import React, { useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  ExternalLink,
  Film,
  Mic,
  Sliders,
  Trash2,
} from 'lucide-react';
import type {
  AnimationId,
  ArtStyle,
  AspectRatio,
  AtmosphereEffect,
  BgmPreset,
  EmotionId,
  SfxId,
  TransitionType,
} from '@shared/types';
import { BGM_CATALOG, SFX_CATALOG } from '@shared/audio/proceduralAudio';
import { ATMOSPHERE_CATALOG, BACKGROUND_CATALOG } from '@shared/engine/backgrounds';
import { AUTO_MIX_TRANSITIONS, TRANSITION_CATALOG } from '@shared/engine/transitions';
import { runProjectQa } from '@shared/utils/qaChecker';
import { diversifyProjectBackgrounds } from '@shared/utils/backgroundDiversifier';
import { buildAspectVariant } from '@shared/utils/formatVariants';
import { generateSrt } from '@shared/utils/srt';
import { useStudioStore } from '../../store/useStudioStore';
import { VoiceOptions } from '../common/VoiceOptions';
import { getVoice } from '@shared/audio/voices';
import { api } from '../../api/client';
import { VoiceRecorder } from './VoiceRecorder';

const EMOTIONS: { id: EmotionId; label: string }[] = [
  { id: 'neutral', label: 'Bình thường' },
  { id: 'happy', label: 'Vui vẻ' },
  { id: 'surprised', label: 'Ngạc nhiên (!)' },
  { id: 'angry', label: 'Tức giận' },
  { id: 'sad', label: 'Buồn' },
  { id: 'thinking', label: 'Suy nghĩ (?)' },
  { id: 'worried', label: 'Lo lắng' },
  { id: 'smug', label: 'Tự tin' },
];

const ANIMATIONS: { id: AnimationId; label: string }[] = [
  { id: 'idle', label: 'Đứng yên' },
  { id: 'talk', label: 'Nói chuyện' },
  { id: 'walk', label: 'Đi bộ' },
  { id: 'run', label: 'Chạy' },
  { id: 'wave', label: 'Vẫy tay' },
  { id: 'point', label: 'Chỉ tay' },
  { id: 'think', label: 'Suy tư' },
  { id: 'shock', label: 'Giật mình' },
  { id: 'celebrate', label: 'Ăn mừng' },
  { id: 'bow', label: 'Cúi chào' },
  { id: 'jump', label: 'Nhảy cẫng' },
  { id: 'clap', label: 'Vỗ tay' },
  { id: 'shrug', label: 'Nhún vai' },
  { id: 'dance', label: 'Nhảy múa' },
  { id: 'nod', label: 'Gật đầu' },
  { id: 'facepalm', label: 'Úp mặt' },
];

export const RightInspector: React.FC = () => {
  const [tab, setTab] = useState<'props' | 'notes'>('props');
  const [ttsBusy, setTtsBusy] = useState(false);
  const {
    project,
    selection,
    selectedSceneIndex,
    setSelection,
    setProject,
    mutateProject,
    setExportModalOpen,
    setQaModalOpen,
    showToast,
  } = useStudioStore();

  const qaCount = runProjectQa(project).length;
  const scene = project.scenes[selectedSceneIndex];

  const selectedActor =
    selection?.kind === 'actor'
      ? scene?.actors.find((a) => a.id === selection.id)
      : undefined;
  const selectedProp =
    selection?.kind === 'prop'
      ? scene?.props.find((p) => p.id === selection.id)
      : undefined;
  const selectedText =
    selection?.kind === 'text'
      ? scene?.texts.find((t) => t.id === selection.id)
      : undefined;
  const selectedDialogue =
    selection?.kind === 'dialogue'
      ? scene?.dialogues.find((d) => d.id === selection.id)
      : undefined;

  const synthOneDialogue = async (dlgId: string) => {
    const dlg = scene?.dialogues.find((d) => d.id === dlgId);
    if (!dlg) return;
    setTtsBusy(true);
    try {
      const char = project.characters.find((c) => c.id === dlg.characterId);
      const res = await api.synthesizeText({
        text: dlg.text,
        voiceId: dlg.voiceId || char?.voiceId || project.narratorVoice,
        rate: dlg.rate ?? char?.voiceRate ?? project.narratorRate,
        pitch: dlg.pitch ?? char?.voicePitch ?? 0,
      });
      mutateProject((d) => {
        const sc = d.scenes[selectedSceneIndex];
        const target = sc?.dialogues.find((x) => x.id === dlgId);
        if (target && sc) {
          target.audioUrl = res.audioUrl;
          target.audioHash = res.hash;
          target.audioDuration = res.duration;
          target.duration = res.duration;
          target.wordTimings = res.wordTimings;
          target.voiceSource = 'tts';
          delete target.recordedText;
          if (target.startTime + res.duration + 0.3 > sc.duration) {
            sc.duration = Number((target.startTime + res.duration + 0.35).toFixed(2));
          }
        }
      });
      showToast(`Đã tạo giọng đọc (${res.duration.toFixed(1)}s)!`);
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setTtsBusy(false);
    }
  };

  return (
    <aside className="w-72 bg-[#12161f] border-l border-slate-800 flex flex-col shrink-0 overflow-hidden">
      {/* Top 2 tabs */}
      <div className="grid grid-cols-2 border-b border-slate-800 bg-[#0d1017]">
        <button
          onClick={() => setTab('props')}
          className={`py-2 text-xs font-medium flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
            tab === 'props'
              ? 'border-amber-400 text-amber-400 bg-slate-900/60'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" /> Thuộc tính
        </button>
        <button
          onClick={() => setTab('notes')}
          className={`py-2 text-xs font-medium flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
            tab === 'notes'
              ? 'border-amber-400 text-amber-400 bg-slate-900/60'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookMarked className="w-3.5 h-3.5" /> Ghi chú ({project.sources.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {tab === 'notes' ? (
          <div className="space-y-3">
            <div>
              <label className="text-[11px] text-slate-400 font-semibold">
                Ghi chú chung của phim
              </label>
              <textarea
                rows={4}
                value={project.notes}
                onChange={(e) =>
                  mutateProject((d) => {
                    d.notes = e.target.value;
                  }, false)
                }
                placeholder="Ghi chú ý tưởng, CTA, lưu ý dựng..."
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded p-2 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] text-slate-400 font-semibold">
                  Nguồn tham khảo đã tra
                </span>
                <button
                  onClick={() =>
                    mutateProject((d) => {
                      d.sources.push({ title: 'Nguồn tham khảo mới', url: '' });
                    })
                  }
                  className="text-[11px] text-amber-400 hover:underline cursor-pointer"
                >
                  + Thêm nguồn
                </button>
              </div>
              <div className="space-y-2">
                {project.sources.map((src, i) => (
                  <div
                    key={i}
                    className="p-2 rounded bg-[#0b0e14] border border-slate-800 space-y-1"
                  >
                    <input
                      value={src.title}
                      onChange={(e) =>
                        mutateProject((d) => {
                          d.sources[i].title = e.target.value;
                        }, false)
                      }
                      className="w-full bg-transparent text-slate-200 font-medium focus:outline-none"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        value={src.url || ''}
                        placeholder="https://..."
                        onChange={(e) =>
                          mutateProject((d) => {
                            d.sources[i].url = e.target.value;
                          }, false)
                        }
                        className="flex-1 bg-slate-900 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-sky-400"
                      />
                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-400 hover:text-white p-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        onClick={() =>
                          mutateProject((d) => {
                            d.sources.splice(i, 1);
                          })
                        }
                        className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                {project.sources.length === 0 && (
                  <div className="text-[11px] text-slate-500 italic">
                    Chưa có nguồn nào. Khi tạo phim bằng Gemini Search, nguồn sẽ tự động lưu ở đây.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : selectedActor ? (
          /* ---------------- ACTOR INSPECTOR ---------------- */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <span className="font-semibold text-amber-400">Nhân vật trên sân khấu</span>
              <button
                onClick={() => setSelection(null)}
                className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
              >
                ← Phim
              </button>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Biểu cảm</label>
              <select
                value={selectedActor.emotion}
                onChange={(e) =>
                  mutateProject((d) => {
                    const a = d.scenes[selectedSceneIndex]?.actors.find(
                      (x) => x.id === selectedActor.id
                    );
                    if (a) a.emotion = e.target.value as EmotionId;
                  })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                {EMOTIONS.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Động tác mặc định</label>
              <select
                value={selectedActor.animation}
                onChange={(e) =>
                  mutateProject((d) => {
                    const a = d.scenes[selectedSceneIndex]?.actors.find(
                      (x) => x.id === selectedActor.id
                    );
                    if (a) a.animation = e.target.value as AnimationId;
                  })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                {ANIMATIONS.map((an) => (
                  <option key={an.id} value={an.id}>
                    {an.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">
                Kích thước: {selectedActor.scale.toFixed(2)}x
              </label>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.05}
                value={selectedActor.scale}
                onChange={(e) =>
                  mutateProject((d) => {
                    const a = d.scenes[selectedSceneIndex]?.actors.find(
                      (x) => x.id === selectedActor.id
                    );
                    if (a) a.scale = Number(e.target.value);
                  }, false)
                }
                className="w-full accent-amber-400"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedActor.flipX}
                onChange={(e) =>
                  mutateProject((d) => {
                    const a = d.scenes[selectedSceneIndex]?.actors.find(
                      (x) => x.id === selectedActor.id
                    );
                    if (a) a.flipX = e.target.checked;
                  })
                }
              />
              <span>Lật hướng nhìn (Trái ↔ Phải)</span>
            </label>
          </div>
        ) : selectedProp ? (
          /* ---------------- PROP INSPECTOR ---------------- */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <span className="font-semibold text-orange-400">Đồ vật minh họa</span>
              <button
                onClick={() => setSelection(null)}
                className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
              >
                ← Phim
              </button>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Nhãn chữ trên đồ vật</label>
              <input
                value={selectedProp.label || ''}
                onChange={(e) =>
                  mutateProject((d) => {
                    const p = d.scenes[selectedSceneIndex]?.props.find(
                      (x) => x.id === selectedProp.id
                    );
                    if (p) p.label = e.target.value;
                  }, false)
                }
                placeholder="VD: 1396, 10 ĐỒNG..."
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Tiếng động (SFX)</label>
              <select
                value={selectedProp.sfx}
                onChange={(e) =>
                  mutateProject((d) => {
                    const p = d.scenes[selectedSceneIndex]?.props.find(
                      (x) => x.id === selectedProp.id
                    );
                    if (p) p.sfx = e.target.value as SfxId;
                  })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                {SFX_CATALOG.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">
                Kích thước: {selectedProp.scale.toFixed(2)}x
              </label>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.05}
                value={selectedProp.scale}
                onChange={(e) =>
                  mutateProject((d) => {
                    const p = d.scenes[selectedSceneIndex]?.props.find(
                      (x) => x.id === selectedProp.id
                    );
                    if (p) p.scale = Number(e.target.value);
                  }, false)
                }
                className="w-full accent-orange-400"
              />
            </div>
          </div>
        ) : selectedText ? (
          /* ---------------- TEXT CLIP INSPECTOR ---------------- */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <span className="font-semibold text-amber-300">Thẻ Chữ (Text)</span>
              <button
                onClick={() => setSelection(null)}
                className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
              >
                ← Phim
              </button>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Nội dung</label>
              <input
                value={selectedText.text}
                onChange={(e) =>
                  mutateProject((d) => {
                    const t = d.scenes[selectedSceneIndex]?.texts.find(
                      (x) => x.id === selectedText.id
                    );
                    if (t) t.text = e.target.value;
                  }, false)
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400">Màu chữ</label>
                <input
                  type="color"
                  value={selectedText.color}
                  onChange={(e) =>
                    mutateProject((d) => {
                      const t = d.scenes[selectedSceneIndex]?.texts.find(
                        (x) => x.id === selectedText.id
                      );
                      if (t) t.color = e.target.value;
                    }, false)
                  }
                  className="mt-1 w-full h-8 bg-[#0b0e14] border border-slate-700 rounded cursor-pointer"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Màu nền</label>
                <input
                  type="color"
                  value={selectedText.bgColor === 'transparent' ? '#0f172a' : selectedText.bgColor}
                  onChange={(e) =>
                    mutateProject((d) => {
                      const t = d.scenes[selectedSceneIndex]?.texts.find(
                        (x) => x.id === selectedText.id
                      );
                      if (t) t.bgColor = e.target.value;
                    }, false)
                  }
                  className="mt-1 w-full h-8 bg-[#0b0e14] border border-slate-700 rounded cursor-pointer"
                />
              </div>
            </div>
          </div>
        ) : selectedDialogue ? (
          /* ---------------- DIALOGUE INSPECTOR ---------------- */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <span className="font-semibold text-purple-300">Khối Lời Thoại</span>
              <button
                onClick={() => setSelection(null)}
                className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
              >
                ← Phim
              </button>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Người nói</label>
              <input
                value={selectedDialogue.speakerName}
                onChange={(e) =>
                  mutateProject((d) => {
                    const x = d.scenes[selectedSceneIndex]?.dialogues.find(
                      (i) => i.id === selectedDialogue.id
                    );
                    if (x) x.speakerName = e.target.value;
                  }, false)
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Lời thoại</label>
              <textarea
                rows={4}
                value={selectedDialogue.text}
                onChange={(e) =>
                  mutateProject((d) => {
                    const x = d.scenes[selectedSceneIndex]?.dialogues.find(
                      (i) => i.id === selectedDialogue.id
                    );
                    if (x) x.text = e.target.value;
                  }, false)
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded p-2"
              />
            </div>
            <button
              onClick={() => synthOneDialogue(selectedDialogue.id)}
              disabled={ttsBusy}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded bg-purple-600 hover:bg-purple-500 text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              <Mic className="w-3.5 h-3.5" />
              {ttsBusy ? 'Đang tạo giọng...' : selectedDialogue.voiceSource === 'recorded' ? 'Dùng giọng máy thay giọng thu' : 'Tạo giọng đọc cho câu này'}
            </button>
            <VoiceRecorder
              dialogue={selectedDialogue}
              onError={showToast}
              onSaved={(res) => {
                mutateProject((d) => {
                  const sc = d.scenes[selectedSceneIndex];
                  const x = sc?.dialogues.find((i) => i.id === selectedDialogue.id);
                  if (!x || !sc) return;
                  x.audioUrl = res.audioUrl;
                  x.audioHash = res.hash;
                  x.audioDuration = res.duration;
                  x.duration = res.duration;
                  x.wordTimings = res.wordTimings;
                  x.voiceSource = 'recorded';
                  x.recordedText = x.text;
                  if (x.startTime + res.duration + 0.3 > sc.duration) {
                    sc.duration = Number((x.startTime + res.duration + 0.35).toFixed(2));
                  }
                });
                showToast(`Đã lưu giọng của bạn (${res.duration.toFixed(1)}s) cho câu này.`);
              }}
            />
          </div>
        ) : (
          /* ---------------- DEFAULT: PROJECT & SCENE PROPERTIES (matches screenshot!) ---------------- */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-amber-400" /> Phim
              </span>
              <span className="text-[11px] text-slate-400">{project.scenes.length} cảnh</span>
            </div>

            <div>
              <label className="text-[11px] text-slate-400">Khổ hình (tự căn khung)</label>
              <select
                value={project.aspectRatio}
                onChange={(e) => {
                  const target = e.target.value as AspectRatio;
                  setProject(buildAspectVariant(project, target), true);
                  showToast(`Đã chuyển sang ${target} & tự động căn lại vị trí nhân vật!`);
                }}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="16:9">Ngang 16:9 (YouTube)</option>
                <option value="9:16">Dọc 9:16 (Shorts / TikTok / Reels)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400">Kiểu vẽ</label>
              <select
                value={project.artStyle}
                onChange={(e) =>
                  mutateProject((d) => {
                    d.artStyle = e.target.value as ArtStyle;
                  })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="handdrawn">Vẽ tay viền đậm</option>
                <option value="flat">Phẳng hiện đại</option>
                <option value="paper">Giấy cổ sử ký</option>
                <option value="comic">Truyện tranh nét mực</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400">Nhạc nền</label>
              <select
                value={project.bgm}
                onChange={(e) =>
                  mutateProject((d) => {
                    d.bgm = e.target.value as BgmPreset;
                  })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                {BGM_CATALOG.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-slate-400">Chuyển cảnh mặc định</label>
                <button
                  type="button"
                  onClick={() => {
                    mutateProject((d) => {
                      d.scenes.forEach((s, idx) => {
                        if (idx > 0) {
                          s.transition =
                            AUTO_MIX_TRANSITIONS[idx % AUTO_MIX_TRANSITIONS.length];
                        }
                      });
                    });
                    showToast('Đã trộn chuyển cảnh đa dạng cho từng cảnh!');
                  }}
                  className="text-[10px] text-emerald-400 hover:underline cursor-pointer"
                >
                  🎲 Trộn đa dạng
                </button>
              </div>
              <select
                value={project.defaultTransition}
                onChange={(e) =>
                  mutateProject((d) => {
                    d.defaultTransition = e.target.value as TransitionType;
                  })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                {TRANSITION_CATALOG.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.shortIcon} {tr.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400">Giọng người kể</label>
              <select
                value={project.narratorVoice}
                onChange={(e) =>
                  mutateProject((d) => {
                    d.narratorVoice = e.target.value;
                    const lang = getVoice(e.target.value)?.lang;
                    if (lang === 'vi' || lang === 'en') d.language = lang;
                  })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <VoiceOptions current={project.narratorVoice} />
              </select>
            </div>

            {scene && (
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <div className="text-[11px] font-semibold text-slate-300 truncate">
                    Cảnh hiện tại: {scene.title}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const div = diversifyProjectBackgrounds(project);
                      setProject(div, true);
                      const uniq = new Set(div.scenes.map((s) => s.backgroundId)).size;
                      showToast(`Đã đa dạng ${uniq} bối cảnh + ánh sáng cho ${div.scenes.length} cảnh!`);
                    }}
                    className="text-[10px] text-emerald-400 hover:underline shrink-0 cursor-pointer"
                  >
                    🎲 Đa dạng nền
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={scene.backgroundId}
                    onChange={(e) =>
                      mutateProject((d) => {
                        d.scenes[selectedSceneIndex].backgroundId = e.target.value;
                      })
                    }
                    className="bg-[#0b0e14] border border-slate-700 rounded px-1.5 py-1 text-[11px]"
                  >
                    {BACKGROUND_CATALOG.map((bg) => (
                      <option key={bg.id} value={bg.id}>
                        {bg.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={scene.timeOfDay}
                    onChange={(e) =>
                      mutateProject((d) => {
                        d.scenes[selectedSceneIndex].timeOfDay = e.target.value as any;
                      })
                    }
                    className="bg-[#0b0e14] border border-slate-700 rounded px-1.5 py-1 text-[11px]"
                  >
                    <option value="day">Ban ngày</option>
                    <option value="sunset">Hoàng hôn</option>
                    <option value="night">Ban đêm</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Hiệu ứng không khí / Thời tiết</label>
                  <select
                    value={scene.atmosphere ?? 'none'}
                    onChange={(e) =>
                      mutateProject((d) => {
                        d.scenes[selectedSceneIndex].atmosphere = e.target.value as AtmosphereEffect;
                      })
                    }
                    className="mt-0.5 w-full bg-[#0b0e14] border border-slate-700 rounded px-1.5 py-1 text-[11px]"
                  >
                    {ATMOSPHERE_CATALOG.map((at) => (
                      <option key={at.id} value={at.id}>
                        {at.name}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedSceneIndex > 0 && (
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400">
                      Hiệu ứng chuyển vào cảnh này ({(scene.transitionDuration ?? 0.55).toFixed(2)}s)
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      <select
                        value={scene.transition ?? ''}
                        onChange={(e) =>
                          mutateProject((d) => {
                            const val = e.target.value as TransitionType | '';
                            d.scenes[selectedSceneIndex].transition = val || undefined;
                          })
                        }
                        className="col-span-2 bg-[#0b0e14] border border-slate-700 rounded px-1.5 py-1 text-[11px]"
                      >
                        <option value="">Theo mặc định phim</option>
                        {TRANSITION_CATALOG.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.shortIcon} {tr.name.split(' (')[0]}
                          </option>
                        ))}
                      </select>
                      <select
                        value={scene.transitionDuration ?? 0.55}
                        onChange={(e) =>
                          mutateProject((d) => {
                            d.scenes[selectedSceneIndex].transitionDuration = Number(e.target.value);
                          })
                        }
                        className="bg-[#0b0e14] border border-slate-700 rounded px-1 py-1 text-[11px]"
                      >
                        <option value={0.3}>0.3s</option>
                        <option value={0.55}>0.55s</option>
                        <option value={0.85}>0.85s</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 space-y-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setExportModalOpen(true)}
                  className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium cursor-pointer"
                >
                  Xuất MP4
                </button>
                <button
                  onClick={() => {
                    const srt = generateSrt(project);
                    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${project.id}.srt`;
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast('Đã tải nhanh file phụ đề .SRT!');
                  }}
                  className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 font-medium cursor-pointer"
                >
                  Tải nhanh .SRT
                </button>
              </div>
              <button
                onClick={() => setQaModalOpen(true)}
                className="w-full py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-1.5 shadow cursor-pointer"
              >
                {qaCount > 0 ? (
                  <>
                    <AlertTriangle className="w-4 h-4" /> Soát phim ({qaCount} lưu ý)
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Soát phim (Chuẩn)
                  </>
                )}
              </button>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0b0e14] border border-slate-800/80 text-[10px] text-slate-400 leading-relaxed">
              Bấm vào nhân vật, đồ vật hoặc chữ trực tiếp trên khung hình để di chuyển.
              <br />
              Phím tắt: <b className="text-slate-200">Space</b> phát ·{' '}
              <b className="text-slate-200">S</b> tách ·{' '}
              <b className="text-slate-200">Delete</b> xóa ·{' '}
              <b className="text-slate-200">Ctrl+Z</b> hoàn tác ·{' '}
              <b className="text-slate-200">Ctrl+D</b> nhân bản.
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
