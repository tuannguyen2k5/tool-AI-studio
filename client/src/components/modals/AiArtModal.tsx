import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, Copy, Loader2, Palette, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import type { CharacterDef, CustomBackgroundSpec } from '@shared/types';
import { buildVisualDesignPrompt, type VisualDesignOptions } from '@shared/director/aiVisualDesigner';
import { drawBackground } from '@shared/engine/backgrounds';
import { drawCharacter } from '@shared/engine/characters';
import { api } from '../../api/client';
import { useStudioStore } from '../../store/useStudioStore';

const STYLE_HINTS = [
  'Cổ trang sử Việt ấm, nét vẽ tay chi tiết',
  'Khoa học viễn tưởng neon rực rỡ',
  'Hoạt hình hiện đại tươi sáng, độ tương phản cao',
  'Điện ảnh bí ẩn tối, ánh sáng kịch tính',
];

const CharMiniCanvas: React.FC<{ char: CharacterDef; artStyle: any }> = ({ char, artStyle }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cvs = ref.current;
    const ctx = cvs?.getContext('2d');
    if (!cvs || !ctx) return;
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    drawCharacter(ctx as any, char, {
      px: cvs.width / 2,
      py: cvs.height * 0.92,
      unit: cvs.height * 0.65,
      scale: 1,
      flipX: false,
      emotion: 'happy',
      animation: 'idle',
      timeSec: 0.4,
      artStyle,
    });
  }, [char, artStyle]);
  return <canvas ref={ref} width={96} height={112} className="w-16 h-20 rounded bg-slate-900/90 border border-slate-800 shrink-0" />;
};

const CustomBgMiniCanvas: React.FC<{
  spec: CustomBackgroundSpec;
  customMap: Record<string, CustomBackgroundSpec>;
  artStyle: any;
}> = ({ spec, customMap, artStyle }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cvs = ref.current;
    const ctx = cvs?.getContext('2d');
    if (!cvs || !ctx) return;
    drawBackground(ctx as any, spec.id, cvs.width, cvs.height, 1.0, 'day', artStyle, 'none', customMap);
  }, [spec, customMap, artStyle]);
  return <canvas ref={ref} width={160} height={90} className="w-full h-20 rounded border border-slate-700 object-cover" />;
};

export const AiArtModal: React.FC = () => {
  const {
    aiArtModalOpen,
    setAiArtModalOpen,
    project,
    setProject,
    mutateProject,
    saveCharacterToLib,
    showToast,
  } = useStudioStore();

  const [scope, setScope] = useState<VisualDesignOptions['scope']>('both');
  const [styleHint, setStyleHint] = useState('');
  const [freeMode, setFreeMode] = useState(false);
  const [rawJson, setRawJson] = useState('');
  const [busy, setBusy] = useState(false);

  const promptText = useMemo(
    () => buildVisualDesignPrompt(project, { scope, styleHint: styleHint.trim() || undefined }),
    [project, scope, styleHint]
  );

  if (!aiArtModalOpen) return null;

  const customBgs = project.customBackgrounds ?? {};
  const customBgList = Object.values(customBgs);

  const handleRun = async () => {
    if (freeMode && !rawJson.trim()) {
      showToast('Hãy dán JSON từ AI vào ô bên dưới trước!');
      return;
    }
    setBusy(true);
    try {
      const res = await api.designVisuals({
        project,
        scope,
        styleHint: styleHint.trim() || undefined,
        rawText: freeMode ? rawJson : undefined,
      });
      setProject(res.project, true);
      showToast(
        `AI đã thiết kế ${res.summary.charactersCount} nhân vật & vẽ ${res.summary.backgroundsCount} bối cảnh cho ${res.summary.scenesUpdated} cảnh!`
      );
      if (freeMode) setRawJson('');
    } catch (err: any) {
      showToast(`Lỗi AI vẽ hình: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(promptText);
    showToast('Đã copy lệnh vẽ hình! Dán sang Gemini / ChatGPT / Claude rồi dán JSON kết quả vào đây.');
  };

  const removeCustomBg = (bgId: string) => {
    mutateProject((d) => {
      if (d.customBackgrounds) {
        delete d.customBackgrounds[bgId];
      }
      for (const sc of d.scenes) {
        if (sc.backgroundId === bgId) sc.backgroundId = 'san_khau_giai_thich';
      }
    });
    showToast('Đã xóa bối cảnh AI khỏi phim.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Palette className="w-4 h-4 text-sky-400" /> AI Phân Tích Kịch Bản → Tự Vẽ Nhân Vật & Bối Cảnh
          </div>
          <button
            onClick={() => setAiArtModalOpen(false)}
            className="text-slate-400 hover:text-white cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <p className="text-slate-400 leading-relaxed">
            AI sẽ đọc toàn bộ lời thoại & ghi chú từng cảnh trong <b className="text-slate-200">{project.title}</b>,
            sau đó tự thiết kế trang phục/phụ kiện nhân vật và vẽ các bối cảnh vector riêng khớp diễn biến kịch bản
            (vẽ đồng nhất 100% ở Studio và khi xuất MP4).
          </p>

          <div>
            <div className="font-semibold text-slate-200 mb-1.5">Phạm vi thiết kế</div>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['both', 'Cả nhân vật & bối cảnh', 'Thiết kế lại dàn nhân vật + tự vẽ nền cho mọi cảnh'],
                ['characters', 'Chỉ vẽ nhân vật', 'Tạo/nâng cấp trang phục, mũ, phụ kiện theo kịch bản'],
                ['backgrounds', 'Chỉ vẽ bối cảnh', 'Giữ nguyên nhân vật, vẽ bối cảnh mới cho từng cảnh'],
              ] as const).map(([id, title, desc]) => (
                <button
                  key={id}
                  onClick={() => setScope(id)}
                  className={`text-left rounded-xl border p-2.5 cursor-pointer transition ${
                    scope === id
                      ? 'border-sky-400 bg-sky-500/10 text-sky-200'
                      : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="font-bold">{title}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-slate-200 block">Gợi ý phong cách / tông màu (tùy chọn)</label>
            <input
              value={styleHint}
              onChange={(e) => setStyleHint(e.target.value)}
              placeholder="VD: Cổ trang Việt Nam thế kỷ 18, nhiều đèn lồng đỏ, ánh sáng hoàng hôn ấm..."
              className="ui-input w-full"
            />
            <div className="flex flex-wrap gap-1.5">
              {STYLE_HINTS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setStyleHint(h)}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 cursor-pointer"
                >
                  + {h}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-sky-400" /> Thực hiện vẽ tự động
              </span>
              <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                <input type="checkbox" checked={freeMode} onChange={(e) => setFreeMode(e.target.checked)} />
                Chế độ 0đ (Copy Prompt → Dán JSON)
              </label>
            </div>

            {freeMode && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button onClick={handleCopyPrompt} className="ui-btn ui-btn-secondary text-xs px-3 py-1.5">
                    <Copy className="w-3.5 h-3.5" /> Copy lệnh phân tích & vẽ hình
                  </button>
                  <span className="text-[11px] text-slate-400">
                    ({project.scenes.length} cảnh · {promptText.length} ký tự)
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  placeholder='Dán JSON kết quả từ Gemini / ChatGPT / Claude vào đây ({"characters":[...],"backgrounds":[...],"sceneAssignments":[...]})'
                  className="w-full bg-[#0b0e14] border border-slate-700 rounded-lg p-2 font-mono text-[11px] text-slate-200"
                />
              </div>
            )}

            <button
              onClick={handleRun}
              disabled={busy}
              className="ui-btn px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              {busy
                ? 'AI đang phân tích kịch bản & vẽ...'
                : freeMode
                  ? 'Áp dụng bản vẽ JSON đã dán'
                  : 'Để AI tự thiết kế & vẽ ngay'}
            </button>
          </div>

          {/* Preview dàn nhân vật hiện tại */}
          <div className="space-y-2">
            <div className="font-semibold text-slate-200">
              Nhân vật trong phim ({project.characters.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {project.characters.map((c) => (
                <div key={c.id} className="flex items-center gap-2.5 p-2 rounded-xl bg-[#0b0e14] border border-slate-800">
                  <CharMiniCanvas char={c} artStyle={project.artStyle} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-bold text-slate-100 truncate">{c.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">{c.role}</div>
                    {c.customLayers && c.customLayers.length > 0 && (
                      <div className="text-[10px] text-sky-300">✨ +{c.customLayers.length} chi tiết vector AI</div>
                    )}
                    <button
                      onClick={() => saveCharacterToLib(c)}
                      className="inline-flex items-center gap-1 text-[10px] text-amber-300 hover:underline cursor-pointer"
                    >
                      <BookmarkPlus className="w-3 h-3" /> Lưu vào thư viện
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Preview các bối cảnh AI đã vẽ */}
          {customBgList.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-slate-200">
                Bối cảnh AI đã tự vẽ cho phim này ({customBgList.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {customBgList.map((bg) => (
                  <div key={bg.id} className="p-2 rounded-xl bg-[#0b0e14] border border-slate-800 space-y-1.5">
                    <CustomBgMiniCanvas spec={bg} customMap={customBgs} artStyle={project.artStyle} />
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-200 truncate">{bg.name}</span>
                      <button
                        onClick={() => removeCustomBg(bg.id)}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Xóa bối cảnh AI này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
