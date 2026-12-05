import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import { autoFixProjectQa, runProjectQa } from '@shared/utils/qaChecker';
import { useStudioStore } from '../../store/useStudioStore';

export const QaModal: React.FC = () => {
  const {
    qaModalOpen,
    setQaModalOpen,
    project,
    setProject,
    setSelectedSceneIndex,
    showToast,
  } = useStudioStore();

  if (!qaModalOpen) return null;

  const issues = runProjectQa(project);
  const fixableCount = issues.filter((i) => i.autoFixable).length;

  const handleAutoFixAll = () => {
    const fixed = autoFixProjectQa(project);
    setProject(fixed, true);
    showToast('Đã tự động sửa các lỗi kỹ thuật có thể xử lý!');
  };

  const handleFixOne = (id: string) => {
    const fixed = autoFixProjectQa(project, id);
    setProject(fixed, true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" /> Soát Phim Tự Động (QA Check)
          </div>
          <button
            onClick={() => setQaModalOpen(false)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
          {issues.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <div className="font-bold text-sm text-white">Phim hoàn toàn đạt chuẩn!</div>
              <p className="text-slate-400">
                Không phát hiện thoại tràn cảnh, đè nhân vật hay lỗi bố cục 9:16.
              </p>
            </div>
          ) : (
            issues.map((issue) => (
              <div
                key={issue.id}
                className="p-3 rounded-xl bg-[#0b0e14] border border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  {issue.severity === 'error' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  ) : issue.severity === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-100">{issue.message}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{issue.suggestion}</div>
                    {issue.sceneId && (
                      <button
                        onClick={() => {
                          const idx = project.scenes.findIndex((s) => s.id === issue.sceneId);
                          if (idx >= 0) setSelectedSceneIndex(idx);
                          setQaModalOpen(false);
                        }}
                        className="mt-1 text-[11px] text-sky-400 hover:underline cursor-pointer"
                      >
                        Nhảy tới cảnh "{issue.sceneTitle}" →
                      </button>
                    )}
                  </div>
                </div>
                {issue.autoFixable && (
                  <button
                    onClick={() => handleFixOne(issue.id)}
                    className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold shrink-0 cursor-pointer"
                  >
                    Sửa nhanh
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex justify-between items-center">
          <div>
            {fixableCount > 0 && (
              <button
                onClick={handleAutoFixAll}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Tự động sửa tất cả ({fixableCount})
              </button>
            )}
          </div>
          <button
            onClick={() => setQaModalOpen(false)}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
