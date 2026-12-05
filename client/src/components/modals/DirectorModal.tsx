import React, { useEffect, useMemo, useState } from 'react';
import { Clapperboard, Eraser, Sparkles, X } from 'lucide-react';
import type { CaptionStyle, DirectorIntensity } from '@shared/types';
import {
  clearDirection,
  directProject,
  INTENSITY_LABELS,
  type DirectorReport,
} from '@shared/director/autoDirector';
import { analyzeProject, BEAT_LABELS } from '@shared/director/scriptAnalyzer';
import { useStudioStore } from '../../store/useStudioStore';

const CAPTION_LABELS: Record<CaptionStyle, { title: string; text: string }> = {
  classic: { title: 'Cổ điển', text: 'Cả câu ở đáy khung' },
  karaoke: { title: 'Karaoke', text: 'Chữ đang đọc sáng vàng' },
  bounce: { title: 'Nảy chữ', text: '3–5 chữ to, nảy theo nhịp — kiểu TikTok' },
};

const BEAT_COLORS: Record<string, string> = {
  hook: 'bg-amber-500/20 text-amber-200',
  question: 'bg-sky-500/20 text-sky-200',
  number: 'bg-yellow-500/20 text-yellow-200',
  list: 'bg-emerald-500/20 text-emerald-200',
  contrast: 'bg-violet-500/20 text-violet-200',
  reveal: 'bg-pink-500/20 text-pink-200',
  warning: 'bg-rose-500/20 text-rose-200',
  positive: 'bg-lime-500/20 text-lime-200',
  negative: 'bg-slate-500/30 text-slate-200',
  cta: 'bg-orange-500/20 text-orange-200',
  explain: 'bg-slate-700/40 text-slate-300',
};

export const DirectorModal: React.FC = () => {
  const { directorModalOpen, setDirectorModalOpen, project, setProject, showToast } = useStudioStore();
  const defaultIntensity: DirectorIntensity =
    project.director?.intensity ?? (project.aspectRatio === '9:16' ? 'energetic' : 'balanced');
  const [intensity, setIntensity] = useState<DirectorIntensity | null>(null);
  const [report, setReport] = useState<DirectorReport | null>(null);
  const chosen = intensity ?? defaultIntensity;
  const caption: CaptionStyle = project.captionStyle ?? 'classic';

  const analysis = useMemo(
    () => (directorModalOpen ? analyzeProject(project) : []),
    [directorModalOpen, project]
  );

  useEffect(() => {
    if (!directorModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDirectorModalOpen(false);
        setReport(null);
        setIntensity(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [directorModalOpen, setDirectorModalOpen]);

  if (!directorModalOpen) return null;

  const hasTts = project.scenes.some((s) => s.dialogues.some((d) => d.wordTimings && d.wordTimings.length > 0));
  const directedAt = project.director?.enabled && project.director.lastRunAt;

  const handleRun = () => {
    const res = directProject(project, { intensity: chosen });
    setProject(res.project, true);
    setReport(res.report);
    showToast(`Đạo diễn đã dựng ${res.report.totalShots} góc máy cho ${res.project.scenes.length} cảnh!`);
  };

  const handleClear = () => {
    setProject(clearDirection(project), true);
    setReport(null);
    showToast('Đã gỡ phần dàn dựng tự động (giữ nguyên nội dung bạn tự thêm).');
  };

  const close = () => {
    setDirectorModalOpen(false);
    setReport(null);
    setIntensity(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-violet-400" /> Đạo diễn tự động
          </div>
          <button onClick={close} aria-label="Đóng" className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <p className="text-slate-400 leading-relaxed">
            Đạo diễn đọc từng câu thoại, nhận ra <b className="text-slate-200">câu hỏi, con số, năm, ý liệt kê, cú lật,
            cảnh báo, lời kêu gọi</b>… rồi tự chia góc máy (toàn – trung – cận – đẩy máy – giật máy), cho nhân vật đi vào
            và diễn theo nội dung, bật đạo cụ & chữ nhấn kèm tiếng động đúng lúc, chọn chuyển cảnh theo mạch truyện.
            Những gì bạn tự thêm, sửa hay xóa đều được giữ nguyên khi dựng lại.
            {!hasTts && (
              <span className="block mt-1.5 text-amber-300">
                Mẹo: tạo giọng đọc trước (hoặc cứ dựng bây giờ) — sau khi có giọng, đạo diễn tự dựng lại khớp từng chữ.
              </span>
            )}
          </p>

          <div>
            <div className="font-semibold text-slate-200 mb-2">Nhịp dựng</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(Object.keys(INTENSITY_LABELS) as DirectorIntensity[]).map((id) => (
                <button
                  key={id}
                  onClick={() => setIntensity(id)}
                  className={`text-left rounded-xl border p-3 cursor-pointer transition ${
                    chosen === id
                      ? 'border-violet-400 bg-violet-500/10'
                      : 'border-slate-700 bg-[#0b0e14] hover:border-slate-500'
                  }`}
                >
                  <div className="font-bold text-slate-100">{INTENSITY_LABELS[id].title}</div>
                  <div className="text-slate-400 mt-0.5 leading-snug">{INTENSITY_LABELS[id].text}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-semibold text-slate-200 mb-2">Kiểu phụ đề</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(Object.keys(CAPTION_LABELS) as CaptionStyle[]).map((id) => (
                <button
                  key={id}
                  onClick={() => setProject({ ...project, captionStyle: id, showSubtitles: true }, true)}
                  className={`text-left rounded-xl border p-3 cursor-pointer transition ${
                    caption === id
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-700 bg-[#0b0e14] hover:border-slate-500'
                  }`}
                >
                  <div className="font-bold text-slate-100">{CAPTION_LABELS[id].title}</div>
                  <div className="text-slate-400 mt-0.5 leading-snug">{CAPTION_LABELS[id].text}</div>
                </button>
              ))}
            </div>
          </div>

          {report && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                ['Góc máy', String(report.totalShots)],
                ['Trung bình / góc', `${report.avgShotSec}s`],
                ['Điểm nhấn / phút', `${report.interruptsPerMinBefore} → ${report.interruptsPerMinAfter}`],
                ['Phụ đề', CAPTION_LABELS[report.captionStyle].title],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3">
                  <div className="text-slate-500">{k}</div>
                  <div className="text-base font-bold text-white mt-0.5">{v}</div>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="font-semibold text-slate-200 mb-2">
              Phân tích kịch bản ({analysis.reduce((a, s) => a + s.beats.length, 0)} nhịp ở {analysis.length} cảnh)
            </div>
            <div className="space-y-1.5">
              {project.scenes.map((sc, i) => {
                const a = analysis[i];
                const r = report?.scenes.find((x) => x.sceneId === sc.id);
                const shots = sc.shots?.length ?? 0;
                return (
                  <div key={sc.id} className="rounded-lg bg-[#0b0e14] border border-slate-800 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-200 truncate">
                        {i + 1}. {sc.title}
                      </div>
                      <div className="text-slate-500 shrink-0">
                        {shots > 0 ? `${shots} góc máy` : 'chưa dựng'}
                        {r ? ` · ${r.texts} chữ · ${r.props} đạo cụ · ${r.transition ?? ''}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {a?.beats.map((b) => (
                        <span
                          key={b.index}
                          title={b.text}
                          className={`px-1.5 py-0.5 rounded ${BEAT_COLORS[b.type] ?? BEAT_COLORS.explain}`}
                        >
                          {BEAT_LABELS[b.type]}
                          {b.numberToken ? ` ${b.numberToken}` : ''}
                        </span>
                      ))}
                      {a && a.beats.length === 0 && <span className="text-slate-500">Không có lời thoại</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-slate-500">
            {directedAt
              ? `Đã dựng lúc ${new Date(directedAt).toLocaleString('vi-VN')} · nhịp ${INTENSITY_LABELS[project.director!.intensity].title}`
              : 'Chưa dựng tự động'}
          </div>
          <div className="flex gap-2">
            {directedAt && (
              <button onClick={handleClear} className="ui-btn ui-btn-secondary text-xs px-3">
                <Eraser className="w-4 h-4" /> Gỡ dàn dựng
              </button>
            )}
            <button onClick={handleRun} className="ui-btn ui-btn-primary text-xs px-4">
              <Sparkles className="w-4 h-4" /> {directedAt ? 'Dựng lại' : 'Dựng phim tự động'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
