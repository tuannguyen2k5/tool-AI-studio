import React, { useState } from 'react';
import { Layers, Loader2 } from 'lucide-react';
import type { VarietyReport } from '@shared/playbook/channelVariety';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';

const PART_LABELS: Record<keyof VarietyReport['mostSimilar'][number]['parts'], string> = {
  backgrounds: 'Bối cảnh',
  structure: 'Cấu trúc',
  characters: 'Nhân vật',
  title: 'Tiêu đề',
  hook: 'Mở đầu',
};

const scoreCls = (s: number) => (s >= 75 ? 'text-emerald-300' : s >= 50 ? 'text-amber-300' : 'text-rose-300');
const simCls = (s: number) => (s >= 70 ? 'bg-rose-500' : s >= 45 ? 'bg-amber-500' : 'bg-emerald-500');

export const ChannelVarietyPanel: React.FC = () => {
  const { project, showToast } = useStudioStore();
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<VarietyReport | null>(null);
  const [checkedFor, setCheckedFor] = useState('');

  const run = async () => {
    setLoading(true);
    try {
      const res = await api.checkVariety(project);
      setReport(res.report);
      setCheckedFor(project.id);
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  };

  const r = report && checkedFor === project.id ? report : null;

  return (
    <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-violet-400" /> Độ đa dạng so với cả kênh
        </h3>
        {r && (
          <span className={`text-lg font-black ${scoreCls(r.score)}`}>
            {r.score}
            <span className="text-xs text-slate-500 font-normal">/100</span>
          </span>
        )}
      </div>
      <p className="text-slate-400 leading-relaxed">
        So video này với các video cùng ngách đã làm: bối cảnh, trình tự cảnh, kiểu mở đầu, dàn nhân vật, khuôn tiêu đề. Kênh có
        nhiều video na ná nhau dễ bị YouTube xếp vào “nội dung lặp lại”.
      </p>
      <button onClick={run} disabled={loading} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
        {loading ? 'Đang so sánh…' : r ? 'So sánh lại' : 'Kiểm tra độ đa dạng'}
      </button>

      {r && r.compared === 0 && <div className="text-slate-400">Chưa có video nào khác cùng ngách để so sánh.</div>}

      {r && r.compared > 0 && (
        <>
          <div className="text-slate-500">Đã so với {r.compared} video gần nhất.</div>
          {r.issues.length === 0 ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 p-2.5">
              Video này đủ khác biệt so với các video trước. 👍
            </div>
          ) : (
            <div className="space-y-2">
              {r.issues.map((i) => (
                <div
                  key={i.code}
                  className={`rounded-lg border p-2.5 space-y-1 ${
                    i.severity === 'warning' ? 'border-amber-500/40 bg-amber-500/10 text-amber-100' : 'border-slate-700 bg-slate-800/40 text-slate-200'
                  }`}
                >
                  <div>{i.message}</div>
                  <div className="opacity-80">→ {i.suggestion}</div>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-300">Video giống nhất</div>
            {r.mostSimilar.slice(0, 3).map((s) => (
              <div key={s.id} className="rounded-lg border border-slate-800 p-2 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-slate-200 flex-1">{s.title}</span>
                  <span className="font-bold text-slate-100">{s.similarity}%</span>
                </div>
                <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div className={`h-full ${simCls(s.similarity)}`} style={{ width: `${s.similarity}%` }} />
                </div>
                <div className="flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                  {(Object.keys(PART_LABELS) as (keyof typeof PART_LABELS)[]).map((k) => (
                    <span key={k}>
                      {PART_LABELS[k]} {s.parts[k]}%
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
