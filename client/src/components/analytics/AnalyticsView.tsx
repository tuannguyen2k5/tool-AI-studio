import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Info, Plus, Trash2, TriangleAlert } from 'lucide-react';
import type { AnalyticsEntry, PlatformId } from '@shared/types';
import { analyzeAnalytics, engagementOf, PLATFORM_NAMES } from '@shared/playbook/analyticsInsights';
import { useStudioStore } from '../../store/useStudioStore';

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY = {
  title: '',
  projectId: '',
  platform: 'tiktok' as PlatformId,
  publishedAt: todayIso(),
  url: '',
  views: '',
  likes: '',
  comments: '',
  shares: '',
  retentionPct: '',
  ctrPct: '',
  subscribersGained: '',
};

const num = (v: string) => (v.trim() === '' ? 0 : Math.max(0, Number(v.replace(/[^\d.]/g, '')) || 0));
const optNum = (v: string) => (v.trim() === '' ? undefined : num(v));

export const AnalyticsView: React.FC = () => {
  const { channelProfile, updateChannelProfile, projectsList, showToast } = useStudioStore();
  const entries = channelProfile?.analytics ?? [];
  const report = useMemo(() => analyzeAnalytics(entries), [entries]);
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState<string | null>(null);

  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    const title = form.title.trim() || projectsList.find((p) => p.id === form.projectId)?.title || '';
    if (!title) {
      showToast('Chọn video đã làm hoặc nhập tên video.');
      return;
    }
    const entry: AnalyticsEntry = {
      id: editingId ?? `an-${Date.now().toString(36)}`,
      projectId: form.projectId || undefined,
      title,
      platform: form.platform,
      publishedAt: form.publishedAt || todayIso(),
      url: form.url.trim() || undefined,
      views: num(form.views),
      likes: num(form.likes),
      comments: num(form.comments),
      shares: num(form.shares),
      retentionPct: optNum(form.retentionPct),
      ctrPct: form.platform === 'youtube' ? optNum(form.ctrPct) : undefined,
      subscribersGained: optNum(form.subscribersGained),
      updatedAt: new Date().toISOString(),
    };
    const next = editingId ? entries.map((e) => (e.id === editingId ? entry : e)) : [entry, ...entries];
    await updateChannelProfile({ analytics: next });
    setForm({ ...EMPTY, platform: form.platform });
    setEditingId(null);
    showToast(editingId ? 'Đã cập nhật số liệu.' : 'Đã lưu số liệu video.');
  };

  const handleEdit = (e: AnalyticsEntry) => {
    setEditingId(e.id);
    setForm({
      title: e.title,
      projectId: e.projectId ?? '',
      platform: e.platform,
      publishedAt: e.publishedAt.slice(0, 10),
      url: e.url ?? '',
      views: String(e.views),
      likes: String(e.likes),
      comments: String(e.comments),
      shares: String(e.shares),
      retentionPct: e.retentionPct?.toString() ?? '',
      ctrPct: e.ctrPct?.toString() ?? '',
      subscribersGained: e.subscribersGained?.toString() ?? '',
    });
  };

  const handleDelete = async (id: string) => {
    await updateChannelProfile({ analytics: entries.filter((e) => e.id !== id) });
  };

  const short = form.platform !== 'youtube';

  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="ui-card p-5">
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-amber-400" /> Số liệu sau đăng
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl">
            Sau 48 giờ đăng, chép số liệu từ YouTube Studio / TikTok Studio / Meta Business Suite vào đây. Hệ thống so sánh
            các nền tảng và chỉ ra nên sửa gì ở video sau (Hook, độ dài, ảnh bìa, lời kêu gọi chia sẻ).
          </p>
          <div className="grid grid-cols-3 gap-3 mt-4">
            {[
              ['Video đã ghi', report.totals.videos.toLocaleString('vi-VN')],
              ['Tổng lượt xem', report.totals.views.toLocaleString('vi-VN')],
              ['Người theo dõi mới', report.totals.subscribers.toLocaleString('vi-VN')],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3">
                <div className="text-[11px] text-slate-500">{k}</div>
                <div className="text-xl font-bold text-white mt-0.5 tabular-nums">{v}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-5">
          <div className="ui-card p-4 text-xs space-y-3">
            <div className="font-semibold text-slate-100">{editingId ? 'Sửa số liệu' : 'Ghi số liệu video'}</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="col-span-2">
                <span className="text-slate-400">Video đã làm trong app</span>
                <select
                  className="ui-input mt-1 w-full"
                  value={form.projectId}
                  onChange={(e) => {
                    const p = projectsList.find((x) => x.id === e.target.value);
                    setForm((f) => ({
                      ...f,
                      projectId: e.target.value,
                      title: p?.title ?? f.title,
                      platform: p ? (p.aspectRatio === '9:16' ? (f.platform === 'youtube' ? 'tiktok' : f.platform) : 'youtube') : f.platform,
                    }));
                  }}
                >
                  <option value="">— Không gắn / nhập tên bên dưới —</option>
                  {projectsList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.aspectRatio})
                    </option>
                  ))}
                </select>
              </label>
              <label className="col-span-2">
                <span className="text-slate-400">Tên video</span>
                <input className="ui-input mt-1 w-full" value={form.title} onChange={(e) => set('title', e.target.value)} />
              </label>
              <label>
                <span className="text-slate-400">Nền tảng</span>
                <select className="ui-input mt-1 w-full" value={form.platform} onChange={(e) => set('platform', e.target.value)}>
                  {(Object.keys(PLATFORM_NAMES) as PlatformId[]).map((p) => (
                    <option key={p} value={p}>
                      {PLATFORM_NAMES[p]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-slate-400">Ngày đăng</span>
                <input type="date" className="ui-input mt-1 w-full" value={form.publishedAt} onChange={(e) => set('publishedAt', e.target.value)} />
              </label>
              {(
                [
                  ['views', 'Lượt xem'],
                  ['likes', 'Lượt thích'],
                  ['comments', 'Bình luận'],
                  ['shares', 'Chia sẻ'],
                  ['retentionPct', short ? 'Tỷ lệ xem hết (%)' : 'Thời lượng xem TB (%)'],
                  ['subscribersGained', 'Người theo dõi mới'],
                ] as const
              ).map(([k, label]) => (
                <label key={k}>
                  <span className="text-slate-400">{label}</span>
                  <input inputMode="decimal" className="ui-input mt-1 w-full tabular-nums" value={form[k]} onChange={(e) => set(k, e.target.value)} />
                </label>
              ))}
              {form.platform === 'youtube' && (
                <label>
                  <span className="text-slate-400">CTR ảnh bìa (%)</span>
                  <input inputMode="decimal" className="ui-input mt-1 w-full" value={form.ctrPct} onChange={(e) => set('ctrPct', e.target.value)} />
                </label>
              )}
              <label className="col-span-2">
                <span className="text-slate-400">Link video (tùy chọn)</span>
                <input className="ui-input mt-1 w-full" value={form.url} onChange={(e) => set('url', e.target.value)} />
              </label>
            </div>
            <div className="flex gap-2">
              <button onClick={handleSave} className="ui-btn ui-btn-primary text-xs px-4">
                <Plus className="w-4 h-4" /> {editingId ? 'Lưu thay đổi' : 'Lưu số liệu'}
              </button>
              {editingId && (
                <button
                  onClick={() => {
                    setEditingId(null);
                    setForm({ ...EMPTY });
                  }}
                  className="ui-btn ui-btn-secondary text-xs px-3"
                >
                  Hủy
                </button>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div className="ui-card p-4 text-xs space-y-2">
              <div className="font-semibold text-slate-100">Nhận xét & việc nên làm</div>
              {report.insights.map((ins, i) => (
                <div
                  key={i}
                  className={`flex gap-2 p-2.5 rounded-lg border ${
                    ins.level === 'warn'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                      : ins.level === 'good'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                        : 'bg-[#0b0e14] border-slate-800 text-slate-300'
                  }`}
                >
                  {ins.level === 'warn' ? (
                    <TriangleAlert className="w-4 h-4 shrink-0" />
                  ) : ins.level === 'good' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Info className="w-4 h-4 shrink-0" />
                  )}
                  <span className="leading-relaxed">{ins.text}</span>
                </div>
              ))}
            </div>

            {report.platforms.length > 0 && (
              <div className="ui-card p-4 text-xs overflow-x-auto">
                <div className="font-semibold text-slate-100 mb-2">So sánh nền tảng</div>
                <table className="w-full text-left tabular-nums">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-1.5 font-medium">Nền tảng</th>
                      <th className="font-medium text-right">Video</th>
                      <th className="font-medium text-right">Xem TB</th>
                      <th className="font-medium text-right">Tương tác</th>
                      <th className="font-medium text-right">Chia sẻ</th>
                      <th className="font-medium text-right">Xem hết</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-200">
                    {report.platforms.map((p) => (
                      <tr key={p.platform} className="border-t border-slate-800">
                        <td className="py-1.5">{PLATFORM_NAMES[p.platform]}</td>
                        <td className="text-right">{p.videos}</td>
                        <td className="text-right">{p.avgViews.toLocaleString('vi-VN')}</td>
                        <td className="text-right">{p.engagementPct}%</td>
                        <td className="text-right">{p.sharePct}%</td>
                        <td className="text-right">{p.avgRetentionPct !== undefined ? `${p.avgRetentionPct}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {entries.length > 0 && (
          <div className="ui-card p-4 text-xs overflow-x-auto">
            <div className="font-semibold text-slate-100 mb-2">Nhật ký ({entries.length})</div>
            <table className="w-full text-left tabular-nums">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-1.5 font-medium">Video</th>
                  <th className="font-medium">Nền tảng</th>
                  <th className="font-medium">Ngày</th>
                  <th className="font-medium text-right">Xem</th>
                  <th className="font-medium text-right">Tương tác</th>
                  <th className="font-medium text-right">Xem hết</th>
                  <th />
                </tr>
              </thead>
              <tbody className="text-slate-200">
                {[...entries]
                  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
                  .map((e) => (
                    <tr key={e.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                      <td className="py-1.5 pr-2 max-w-[260px] truncate">
                        <button onClick={() => handleEdit(e)} className="hover:underline cursor-pointer text-left truncate max-w-full">
                          {e.title}
                        </button>
                      </td>
                      <td>{PLATFORM_NAMES[e.platform]}</td>
                      <td>{new Date(e.publishedAt).toLocaleDateString('vi-VN')}</td>
                      <td className="text-right">{e.views.toLocaleString('vi-VN')}</td>
                      <td className="text-right">{engagementOf(e).toFixed(1)}%</td>
                      <td className="text-right">{e.retentionPct !== undefined ? `${e.retentionPct}%` : '—'}</td>
                      <td className="text-right">
                        <button onClick={() => handleDelete(e.id)} aria-label="Xóa" className="p-1 text-slate-500 hover:text-rose-300 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
