import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCopy, Loader2, SearchCheck, Wand2 } from 'lucide-react';
import type { FactVerdict } from '@shared/types';
import {
  applyFactCorrection,
  buildFactCheckPrompt,
  isFactItemCurrent,
  listFactSentences,
  VERDICT_LABELS,
} from '@shared/factcheck/factCheck';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';

const VERDICT_CLS: Record<FactVerdict, string> = {
  ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  doubtful: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
  wrong: 'bg-rose-500/15 text-rose-200 border-rose-500/40',
  unverifiable: 'bg-slate-700/40 text-slate-300 border-slate-600',
};
const ORDER: FactVerdict[] = ['wrong', 'doubtful', 'unverifiable', 'ok'];

export const FactCheckPanel: React.FC = () => {
  const { project, mutateProject, showToast } = useStudioStore();
  const [loading, setLoading] = useState(false);
  const [freeMode, setFreeMode] = useState(false);
  const [pasted, setPasted] = useState('');
  const [showOk, setShowOk] = useState(false);
  const report = project.factCheck;
  const checkable = useMemo(() => listFactSentences(project).filter((s) => s.checkable).length, [project]);

  const items = useMemo(
    () =>
      (report?.items ?? [])
        .map((it, idx) => ({ it, idx, current: isFactItemCurrent(project, it) }))
        .sort((a, b) => ORDER.indexOf(a.it.verdict) - ORDER.indexOf(b.it.verdict)),
    [report, project]
  );
  const counts = ORDER.reduce(
    (m, v) => ({ ...m, [v]: report?.items.filter((i) => i.verdict === v).length ?? 0 }),
    {} as Record<FactVerdict, number>
  );
  const pending = items.filter((x) => x.current && !x.it.resolved && (x.it.verdict === 'wrong' || x.it.verdict === 'doubtful')).length;

  const run = async () => {
    if (freeMode && !pasted.trim()) return showToast('Hãy dán JSON AI trả về vào ô bên dưới.');
    setLoading(true);
    try {
      const res = await api.factCheck(project, freeMode ? pasted : undefined);
      mutateProject((d) => {
        d.factCheck = res.report;
      });
      const bad = res.report.items.filter((i) => i.verdict === 'wrong' || i.verdict === 'doubtful').length;
      showToast(bad > 0 ? `Đã kiểm ${res.report.items.length} câu — ${bad} câu cần xem lại.` : `Đã kiểm ${res.report.items.length} câu — không thấy lỗi.`);
      setPasted('');
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(buildFactCheckPrompt(project));
    showToast('Đã chép lệnh — dán vào ChatGPT/Gemini/Claude (nên bật tìm kiếm web) rồi dán JSON trả về.');
  };

  const applyFix = (idx: number) => {
    let ok = false;
    mutateProject((d) => {
      const it = d.factCheck?.items[idx];
      if (it) ok = applyFactCorrection(d, it);
    });
    showToast(ok ? 'Đã sửa câu — nhớ tạo lại giọng đọc cho câu này.' : 'Không tìm thấy câu gốc (có thể bạn đã sửa tay).');
  };

  const markResolved = (idx: number) =>
    mutateProject((d) => {
      const it = d.factCheck?.items[idx];
      if (it) it.resolved = true;
    });

  return (
    <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-white flex items-center gap-2">
          <SearchCheck className="w-4 h-4 text-sky-400" /> Kiểm chứng sự kiện
        </h3>
        <label className="flex items-center gap-1.5 text-slate-400 cursor-pointer">
          <input type="checkbox" checked={freeMode} onChange={(e) => setFreeMode(e.target.checked)} /> Chế độ miễn phí
        </label>
      </div>
      <p className="text-slate-400 leading-relaxed">
        AI rà {checkable} câu có năm, tên, con số, sự kiện — chấm đúng / đáng ngờ / sai và gợi ý câu sửa kèm nguồn đối chiếu.
        Kết quả của AI vẫn có thể nhầm: câu quan trọng hãy tự đối chiếu sách/nguồn trước khi đăng.
      </p>
      {freeMode && (
        <div className="space-y-2">
          <button onClick={copyPrompt} className="ui-btn ui-btn-secondary text-xs px-3">
            <ClipboardCopy className="w-4 h-4" /> Chép lệnh kiểm chứng
          </button>
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder='Dán JSON AI trả về: {"claims":[...]}'
            className="ui-input w-full h-24 font-mono text-[11px]"
          />
        </div>
      )}
      <button onClick={run} disabled={loading || checkable === 0} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <SearchCheck className="w-4 h-4" />}
        {loading ? 'AI đang kiểm chứng…' : report ? 'Kiểm chứng lại' : 'Kiểm chứng kịch bản'}
      </button>

      {report && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {ORDER.map((v) => (
              <span key={v} className={`px-2 py-0.5 rounded border ${VERDICT_CLS[v]}`}>
                {VERDICT_LABELS[v]}: {counts[v]}
              </span>
            ))}
            <span className="text-slate-500 ml-auto">
              Kiểm lúc {new Date(report.checkedAt).toLocaleString('vi-VN')}
              {pending > 0 ? ` · còn ${pending} câu cần xử lý` : ' · đã xử lý hết'}
            </span>
          </div>
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {items
              .filter((x) => showOk || x.it.verdict !== 'ok')
              .map(({ it, idx, current }) => {
                const scene = project.scenes.find((s) => s.id === it.sceneId);
                const done = it.resolved || !current;
                return (
                  <div key={it.ref} className={`rounded-lg border p-2.5 space-y-1 ${VERDICT_CLS[it.verdict]} ${done ? 'opacity-55' : ''}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{VERDICT_LABELS[it.verdict]}</span>
                      <span className="text-[11px] opacity-80 truncate">{scene?.title}</span>
                    </div>
                    <div className="text-slate-100">“{it.text}”</div>
                    {it.note && <div className="opacity-90">{it.note}</div>}
                    {it.correction && (
                      <div className="text-slate-200">
                        <b>Đề xuất:</b> {it.correction}
                      </div>
                    )}
                    {it.source && <div className="opacity-75">Nguồn đối chiếu: {it.source}</div>}
                    {!done && it.verdict !== 'ok' && (
                      <div className="flex gap-1.5 pt-1">
                        {it.correction && (
                          <button onClick={() => applyFix(idx)} className="ui-btn ui-btn-secondary text-[11px] px-2 py-1">
                            <Wand2 className="w-3.5 h-3.5" /> Áp dụng sửa
                          </button>
                        )}
                        <button onClick={() => markResolved(idx)} className="ui-btn ui-btn-secondary text-[11px] px-2 py-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Tôi đã kiểm, giữ nguyên
                        </button>
                      </div>
                    )}
                    {!current && !it.resolved && <div className="text-[11px] opacity-80">Câu này đã được sửa sau lần kiểm.</div>}
                  </div>
                );
              })}
          </div>
          {counts.ok > 0 && (
            <button onClick={() => setShowOk((x) => !x)} className="text-slate-400 hover:text-white cursor-pointer">
              {showOk ? 'Ẩn' : 'Hiện'} {counts.ok} câu đúng
            </button>
          )}
        </>
      )}
    </div>
  );
};
