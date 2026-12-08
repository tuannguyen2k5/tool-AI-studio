import React, { useState } from 'react';
import { ClipboardCopy, Loader2, PenLine } from 'lucide-react';
import { buildScriptEditorPrompt } from '@shared/utils/scriptEditor';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';

/** Biên tập viên AI: đọc lại cả kịch bản và chuốt lời kể cho liền mạch (giữ nguyên dữ kiện). */
export const ScriptEditorPanel: React.FC = () => {
  const { project, mutateProject, showToast } = useStudioStore();
  const [loading, setLoading] = useState(false);
  const [freeMode, setFreeMode] = useState(false);
  const [pasted, setPasted] = useState('');
  const [result, setResult] = useState<{ changed: number; rejected: number; score?: number; notes: string[] } | null>(null);

  const run = async () => {
    if (freeMode && !pasted.trim()) return showToast('Hãy dán JSON AI trả về vào ô bên dưới.');
    setLoading(true);
    try {
      const res = await api.polishScript(project, freeMode ? pasted : undefined);
      if (res.changed > 0) {
        mutateProject((d) => {
          d.scenes = res.project.scenes;
        });
      }
      setResult({ changed: res.changed, rejected: res.rejected, score: res.score, notes: res.notes });
      setPasted('');
      showToast(
        res.changed > 0
          ? `Đã chuốt lại ${res.changed} đoạn lời kể — bấm "Tạo toàn bộ giọng đọc" để đọc lại các đoạn đã đổi.`
          : 'Biên tập viên thấy kịch bản đã ổn, không cần sửa.'
      );
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(buildScriptEditorPrompt(project));
    showToast('Đã chép lệnh — dán vào ChatGPT/Gemini/Claude rồi dán JSON trả về vào ô bên dưới.');
  };

  return (
    <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-white flex items-center gap-2">
          <PenLine className="w-4 h-4 text-violet-400" /> Biên tập viên AI
        </h3>
        <label className="flex items-center gap-1.5 text-slate-400 cursor-pointer">
          <input type="checkbox" checked={freeMode} onChange={(e) => setFreeMode(e.target.checked)} /> Chế độ miễn phí
        </label>
      </div>
      <p className="text-slate-400 leading-relaxed">
        AI đọc cả kịch bản như một câu chuyện rồi chuốt lại câu chữ: nối các đoạn cho liền, xen câu dài với câu ngắn để nhấn, bỏ câu cụt
        và ý lặp. Năm, tên, con số được giữ nguyên — bản sửa nào làm mất dữ kiện sẽ tự bị loại. Câu bạn tự thu âm không bị đổi.
      </p>
      {freeMode && (
        <div className="space-y-2">
          <button onClick={copyPrompt} className="ui-btn ui-btn-secondary text-xs px-3">
            <ClipboardCopy className="w-4 h-4" /> Chép lệnh biên tập
          </button>
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder='Dán JSON AI trả về: {"score":..,"edits":[...]}'
            className="ui-input w-full h-24 font-mono text-[11px]"
          />
        </div>
      )}
      <button onClick={run} disabled={loading} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenLine className="w-4 h-4" />}
        {loading ? 'Đang biên tập…' : 'Chuốt lại lời kể'}
      </button>
      {result && (
        <div className="rounded-lg border border-slate-800 p-2.5 space-y-1 text-slate-300">
          <div>
            {typeof result.score === 'number' && <b>Bản trước: {result.score}/10 · </b>}
            Đã sửa {result.changed} đoạn{result.rejected > 0 ? ` · loại ${result.rejected} bản sửa làm mất dữ kiện` : ''}
          </div>
          {result.notes.map((n, i) => (
            <div key={i} className="text-slate-400">
              • {n}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
