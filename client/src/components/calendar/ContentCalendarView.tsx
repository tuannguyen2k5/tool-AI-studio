import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Sparkles, Wand2, X } from 'lucide-react';
import type { ContentFormat, ContentPlanItem } from '@shared/types';
import { NICHE_PACKS } from '@shared/niches/nichePacks';
import { autoSchedule, buildMonthGrid, parseIsoDate, toIsoDate } from '@shared/playbook/calendar';
import { useStudioStore } from '../../store/useStudioStore';
import { FORMAT_META } from '../home/HomeView';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const DRAG_TYPE = 'text/x-plan-item';

export const ContentCalendarView: React.FC = () => {
  const { channelProfile, updateChannelProfile, setPendingCreateTopic, setActiveTab, showToast } = useStudioStore();
  const queue = channelProfile?.contentQueue ?? [];
  const analytics = channelProfile?.analytics ?? [];
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [addingOn, setAddingOn] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newFormat, setNewFormat] = useState<ContentFormat>('tiktok');
  const today = toIsoDate(now);

  const cells = useMemo(() => buildMonthGrid(ym.y, ym.m), [ym]);
  const unscheduled = queue.filter((q) => !q.scheduledDate && q.status !== 'published');
  const byDate = useMemo(() => {
    const map = new Map<string, ContentPlanItem[]>();
    for (const q of queue) {
      if (!q.scheduledDate) continue;
      map.set(q.scheduledDate, [...(map.get(q.scheduledDate) ?? []), q]);
    }
    return map;
  }, [queue]);
  const publishedByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of analytics) {
      const d = a.publishedAt.slice(0, 10);
      map.set(d, (map.get(d) ?? 0) + 1);
    }
    return map;
  }, [analytics]);

  const saveQueue = (next: ContentPlanItem[]) => updateChannelProfile({ contentQueue: next });

  const moveItem = (id: string, date: string | undefined) => {
    void saveQueue(queue.map((q) => (q.id === id ? { ...q, scheduledDate: date } : q)));
  };

  const onDrop = (e: React.DragEvent, date: string | undefined) => {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData(DRAG_TYPE);
    if (id) moveItem(id, date);
  };

  const allowDrop = (e: React.DragEvent, key: string) => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOver !== key) setDragOver(key);
  };

  const startDrag = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData(DRAG_TYPE, id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleAutoSchedule = () => {
    if (unscheduled.length === 0) {
      showToast('Không còn ý tưởng nào chưa xếp lịch.');
      return;
    }
    const from = toIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    void saveQueue(autoSchedule(queue, from, channelProfile?.weeklyGoalVideos ?? 3));
    showToast(`Đã rải ${unscheduled.length} ý tưởng theo mục tiêu ${channelProfile?.weeklyGoalVideos ?? 3} video/tuần.`);
  };

  const handleAddOnDay = () => {
    if (!addingOn || !newTitle.trim()) return;
    const item: ContentPlanItem = {
      id: `plan-${Date.now().toString(36)}`,
      title: newTitle.trim(),
      niche: channelProfile?.primaryNiche ?? 'history',
      format: newFormat,
      status: 'idea',
      scheduledDate: addingOn,
    };
    void saveQueue([...queue, item]);
    setNewTitle('');
    setAddingOn(null);
  };

  const makeVideo = (q: ContentPlanItem) => {
    setPendingCreateTopic({ topic: q.title, niche: q.niche, aspectRatio: q.format === 'yt_long' ? '16:9' : '9:16' });
    setActiveTab('create');
  };

  const monthLabel = new Date(ym.y, ym.m, 1).toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' });
  const monthCount = queue.filter((q) => q.scheduledDate?.startsWith(`${ym.y}-${String(ym.m + 1).padStart(2, '0')}`)).length;

  const Chip: React.FC<{ q: ContentPlanItem; compact?: boolean }> = ({ q, compact }) => (
    <div
      draggable
      onDragStart={(e) => startDrag(e, q.id)}
      title={`${q.title} — kéo để đổi ngày`}
      className={`group rounded-md border px-1.5 py-1 cursor-grab active:cursor-grabbing select-none ${
        FORMAT_META[q.format]?.cls ?? 'border-slate-700'
      } ${q.status === 'published' ? 'opacity-50 line-through' : ''}`}
    >
      <div className={`${compact ? 'text-[10px] line-clamp-2' : 'text-[11px]'} leading-snug text-slate-100`}>{q.title}</div>
      {!compact && (
        <div className="flex items-center justify-between mt-1 text-[10px]">
          <span>
            {FORMAT_META[q.format]?.short} · {NICHE_PACKS[q.niche]?.name}
          </span>
          <button onClick={() => makeVideo(q)} className="text-amber-300 hover:underline cursor-pointer">
            Làm video
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-5">
        <aside
          onDragOver={(e) => allowDrop(e, 'pool')}
          onDragLeave={() => setDragOver(null)}
          onDrop={(e) => onDrop(e, undefined)}
          className={`ui-card p-4 text-xs space-y-3 h-fit ${dragOver === 'pool' ? 'ring-2 ring-amber-400' : ''}`}
        >
          <div className="font-semibold text-slate-100 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400" /> Ý tưởng chưa xếp ({unscheduled.length})
          </div>
          <p className="text-slate-500">Kéo thẻ vào một ngày trên lịch. Kéo ngược về đây để bỏ lịch.</p>
          <button onClick={handleAutoSchedule} className="ui-btn ui-btn-primary text-xs w-full justify-center">
            <Wand2 className="w-4 h-4" /> Tự xếp theo {channelProfile?.weeklyGoalVideos ?? 3} video/tuần
          </button>
          <div className="space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
            {unscheduled.map((q) => (
              <Chip key={q.id} q={q} />
            ))}
            {unscheduled.length === 0 && (
              <div className="text-slate-500 py-4 text-center">
                Trống. Thêm ý tưởng ở “Khởi đầu kênh”, “Cẩm nang” hoặc bấm + trên một ngày.
              </div>
            )}
          </div>
        </aside>

        <section className="ui-card p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-amber-400" />
              <h1 className="text-base font-bold text-white capitalize">{monthLabel}</h1>
              <span className="text-slate-500">· {monthCount} video đã lên lịch</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setYm(({ y, m }) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
                aria-label="Tháng trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setYm({ y: now.getFullYear(), m: now.getMonth() })}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                Hôm nay
              </button>
              <button
                onClick={() => setYm(({ y, m }) => (m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
                aria-label="Tháng sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-slate-500 font-semibold mb-1">
            {WEEKDAYS.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map(({ date, inMonth }) => {
              const items = byDate.get(date) ?? [];
              const published = publishedByDate.get(date) ?? 0;
              const isToday = date === today;
              return (
                <div
                  key={date}
                  onDragOver={(e) => allowDrop(e, date)}
                  onDragLeave={() => setDragOver((d) => (d === date ? null : d))}
                  onDrop={(e) => onDrop(e, date)}
                  className={`group min-h-[96px] rounded-lg border p-1 flex flex-col gap-1 transition ${
                    dragOver === date
                      ? 'border-amber-400 bg-amber-500/10'
                      : isToday
                        ? 'border-amber-500/60 bg-[#0b0e14]'
                        : 'border-slate-800 bg-[#0b0e14]'
                  } ${inMonth ? '' : 'opacity-40'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-semibold ${isToday ? 'text-amber-300' : 'text-slate-400'}`}>
                      {Number(date.slice(8))}
                    </span>
                    <div className="flex items-center gap-1">
                      {published > 0 && (
                        <span className="text-[9px] px-1 rounded bg-emerald-500/20 text-emerald-300" title="Video đã đăng (theo nhật ký số liệu)">
                          {published} đã đăng
                        </span>
                      )}
                      <button
                        onClick={() => setAddingOn(date)}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-amber-300 cursor-pointer"
                        aria-label={`Thêm ý tưởng ngày ${date}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {items.map((q) => (
                    <Chip key={q.id} q={q} compact />
                  ))}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 mt-3 text-[11px] text-slate-400">
            {(Object.keys(FORMAT_META) as ContentFormat[]).map((f) => (
              <span key={f} className={`ui-chip ${FORMAT_META[f].cls}`}>
                {FORMAT_META[f].label}
              </span>
            ))}
            <span className="ml-auto">Nhãn “đã đăng” lấy từ trang Số liệu sau đăng</span>
          </div>
        </section>
      </div>

      {addingOn && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setAddingOn(null)}>
          <div className="w-full max-w-sm ui-card p-4 text-xs space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="font-semibold text-slate-100">
                Ý tưởng cho ngày {parseIsoDate(addingOn).toLocaleDateString('vi-VN')}
              </div>
              <button onClick={() => setAddingOn(null)} aria-label="Đóng" className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              autoFocus
              className="ui-input w-full"
              placeholder="Tên video / chủ đề"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddOnDay()}
            />
            <select className="ui-input w-full" value={newFormat} onChange={(e) => setNewFormat(e.target.value as ContentFormat)}>
              {(Object.keys(FORMAT_META) as ContentFormat[]).map((f) => (
                <option key={f} value={f}>
                  {FORMAT_META[f].label}
                </option>
              ))}
            </select>
            <button onClick={handleAddOnDay} className="ui-btn ui-btn-primary text-xs w-full justify-center">
              <Plus className="w-4 h-4" /> Thêm vào lịch
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
