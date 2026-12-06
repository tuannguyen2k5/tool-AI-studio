import React, { useEffect, useRef, useState } from 'react';
import { Archive, BadgeCheck, CheckCircle2, Download, FileText, Loader2, Upload, Video, X, XCircle } from 'lucide-react';
import type { BrandKit, ExportJobState, WatermarkPosition } from '@shared/types';
import { applyBrandKit, defaultBrandKit, removeBrandKit } from '@shared/brand/brandKit';
import { buildAspectVariant, otherAspect } from '@shared/utils/formatVariants';
import { useStudioStore } from '../../store/useStudioStore';
import { resizeImageFileToDataUrl } from '../../utils/imageCache';
import { api } from '../../api/client';

const POSITION_LABELS: Record<WatermarkPosition, string> = {
  'top-left': 'Trên trái',
  'top-right': 'Trên phải',
  'bottom-left': 'Dưới trái',
  'bottom-right': 'Dưới phải',
};

const ASPECT_LABEL: Record<string, string> = {
  '16:9': 'Ngang 16:9 · YouTube',
  '9:16': 'Dọc 9:16 · Shorts / TikTok / Reels',
};

export function isRunningJob(job: ExportJobState): boolean {
  return ['queued', 'preparing_audio', 'rendering', 'encoding'].includes(job.status);
}

export const JobCard: React.FC<{ job: ExportJobState }> = ({ job }) => {
  const running = isRunningJob(job);
  return (
    <div className="p-3.5 rounded-xl bg-[#0b0e14] border border-slate-800 space-y-2">
      {job.aspectRatio && <div className="text-[11px] font-bold text-amber-300">{ASPECT_LABEL[job.aspectRatio]}</div>}
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-200 flex items-center gap-1.5 min-w-0 truncate">
          {running && <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" />}
          {job.status === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {job.status === 'error' && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
          {job.status === 'queued' ? 'Đang chờ tới lượt...' : job.currentSceneTitle || job.status}
        </span>
        <span className="font-mono text-amber-300">{job.percent}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full transition-all ${
            job.status === 'error' ? 'bg-rose-500' : job.status === 'done' ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
          style={{ width: `${job.percent}%` }}
        />
      </div>
      {running && job.status !== 'queued' && (
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>
            Cảnh {job.currentSceneIndex + 1}/{job.totalScenes}
          </span>
          <span>
            Tốc độ: {job.fps} fps · Còn lại ~{job.etaSec}s
          </span>
        </div>
      )}
      {job.status === 'error' && <div className="text-rose-400 text-[11px]">{job.error}</div>}
      {job.status === 'done' && job.mp4Url && (
        <div className="pt-1 flex flex-wrap gap-2">
          <a
            href={job.mp4Url}
            download
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
          >
            <Download className="w-4 h-4" /> Tải Video MP4
          </a>
          {job.srtUrl && (
            <a
              href={job.srtUrl}
              download
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold border border-slate-700"
            >
              <FileText className="w-4 h-4" /> .SRT
            </a>
          )}
        </div>
      )}
    </div>
  );
};

export const ExportModal: React.FC = () => {
  const { exportModalOpen, setExportModalOpen, project, setProject, channelProfile, updateChannelProfile, showToast } =
    useStudioStore();
  const [resolution, setResolution] = useState<'1080p' | '720p'>('1080p');
  const [fps, setFps] = useState<30 | 24>(30);
  const [burnSubtitles, setBurnSubtitles] = useState(project.showSubtitles);
  const [dualFormat, setDualFormat] = useState(false);
  const [normalizeLoudness, setNormalizeLoudness] = useState(true);
  const [encoder, setEncoder] = useState<'cpu' | 'auto'>('cpu');
  const [zipping, setZipping] = useState(false);
  const [jobs, setJobs] = useState<ExportJobState[]>([]);
  const [kit, setKit] = useState<BrandKit>(() => channelProfile?.brandKit ?? defaultBrandKit(channelProfile ?? undefined));
  const [brandOpen, setBrandOpen] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setBurnSubtitles(project.showSubtitles);
  }, [project.showSubtitles]);

  useEffect(() => {
    if (exportModalOpen) {
      setKit(project.brand ?? channelProfile?.brandKit ?? defaultBrandKit(channelProfile ?? undefined));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportModalOpen]);

  if (!exportModalOpen) return null;

  const anyRunning = jobs.some(isRunningJob);
  const brandOn = Boolean(project.brand);

  const watchJob = (initial: ExportJobState) => {
    setJobs((prev) => [...prev.filter((j) => j.id !== initial.id), initial]);
    const es = new EventSource(`/api/export/events/${initial.id}`);
    es.onmessage = (ev) => {
      const next: ExportJobState = JSON.parse(ev.data);
      setJobs((prev) => prev.map((j) => (j.id === next.id ? next : j)));
      if (next.status === 'done' || next.status === 'error' || next.status === 'cancelled') es.close();
    };
    es.onerror = () => es.close();
  };

  const handleStart = async () => {
    try {
      setJobs([]);
      const opts = { resolution, fps, burnSubtitles, normalizeLoudness, encoder };
      const first = await api.startExport(project, opts);
      watchJob(first.job);
      if (dualFormat) {
        const variant = buildAspectVariant(project, otherAspect(project.aspectRatio));
        const second = await api.startExport(variant, { ...opts, burnSubtitles: variant.showSubtitles || burnSubtitles });
        watchJob(second.job);
      }
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handlePublishKit = async () => {
    setZipping(true);
    try {
      const doneJobIds = jobs.filter((j) => j.status === 'done').map((j) => j.id);
      const res = await api.createPublishKit(project, doneJobIds);
      const a = document.createElement('a');
      a.href = res.zipUrl;
      a.download = res.filename;
      a.click();
      showToast(`Đã tạo gói đăng bài (${res.includedFiles.join(', ')})!`);
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setZipping(false);
    }
  };

  const handleCancel = async () => {
    for (const j of jobs) if (isRunningJob(j)) await api.cancelExport(j.id);
  };

  const saveKit = async (next: BrandKit, applyToProject: boolean) => {
    setKit(next);
    if (applyToProject) setProject(applyBrandKit(project, next), true);
    await updateChannelProfile({ brandKit: next });
  };

  const toggleBrand = async () => {
    if (brandOn) {
      setProject(removeBrandKit(project), true);
      showToast('Đã gỡ logo & màn kết khỏi phim này.');
    } else {
      await saveKit(kit, true);
      showToast('Đã gắn bộ nhận diện kênh — xem thử ở Studio.');
    }
  };

  const patchKit = (patch: Partial<BrandKit>) => {
    const next = { ...kit, ...patch };
    void saveKit(next, brandOn);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Video className="w-4 h-4 text-rose-500" /> Xuất Video MP4 & Phụ Đề .SRT
          </div>
          <button
            onClick={() => !anyRunning && setExportModalOpen(false)}
            aria-label="Đóng"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="p-3 rounded-lg bg-[#0b0e14] border border-slate-800">
            <div className="font-semibold text-slate-100">{project.title}</div>
            <div className="text-slate-400 mt-0.5">
              Khổ hình: <b className="text-amber-300">{project.aspectRatio}</b> · {project.scenes.length} cảnh
              {project.director?.enabled ? ' · đã dựng bởi Đạo diễn tự động' : ''}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400">Độ phân giải</label>
              <select
                value={resolution}
                disabled={anyRunning}
                onChange={(e) => setResolution(e.target.value as '1080p' | '720p')}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200"
              >
                <option value="1080p">Full HD 1080p (Chuẩn YouTube/TikTok/Reels)</option>
                <option value="720p">HD 720p (Xuất nhanh hơn 2x)</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400">Tốc độ khung hình (FPS)</label>
              <select
                value={fps}
                disabled={anyRunning}
                onChange={(e) => setFps(Number(e.target.value) as 30 | 24)}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200"
              >
                <option value={30}>30 FPS (Mượt chuẩn)</option>
                <option value={24}>24 FPS (Nhanh, nhẹ cho phim 25+ phút)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={burnSubtitles}
                disabled={anyRunning}
                onChange={(e) => setBurnSubtitles(e.target.checked)}
              />
              <span className="text-slate-200">In thẳng phụ đề lên video (luôn xuất kèm file .srt riêng)</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normalizeLoudness}
                  disabled={anyRunning}
                  onChange={(e) => setNormalizeLoudness(e.target.checked)}
                />
                <span className="text-slate-200">Chuẩn âm lượng -14 LUFS</span>
              </label>
              <select
                value={encoder}
                disabled={anyRunning}
                onChange={(e) => setEncoder(e.target.value as 'cpu' | 'auto')}
                className="bg-[#0b0e14] border border-slate-700 rounded px-2 py-1 text-slate-200"
              >
                <option value="cpu">Mã hóa CPU (libx264 ổn định)</option>
                <option value="auto">Tự nhận GPU (NVENC/QSV nếu có)</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2 cursor-pointer p-3 rounded-lg border border-slate-800 bg-[#0b0e14]">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={dualFormat}
              disabled={anyRunning}
              onChange={(e) => setDualFormat(e.target.checked)}
            />
            <span>
              <span className="text-slate-100 font-semibold">
                Xuất cả 2 khổ: {project.aspectRatio} + {otherAspect(project.aspectRatio)}
              </span>
              <span className="block text-slate-400 mt-0.5">
                Tự căn lại nhân vật, dựng lại góc máy & phụ đề hợp khổ {otherAspect(project.aspectRatio)} — một lần bấm có
                video cho YouTube và cho Shorts/TikTok/Reels. Hai video xuất lần lượt.
              </span>
            </span>
          </label>

          {/* Brand kit */}
          <div className="rounded-lg border border-slate-800 bg-[#0b0e14]">
            <div className="flex items-center justify-between gap-2 p-3">
              <div>
                <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                  <BadgeCheck className="w-4 h-4 text-amber-400" /> Bộ nhận diện kênh
                </div>
                <div className="text-slate-400 mt-0.5">Logo chìm ở góc + màn kết “theo dõi kênh” cuối phim</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={() => setBrandOpen((o) => !o)} className="text-sky-400 hover:underline cursor-pointer">
                  {brandOpen ? 'Thu gọn' : 'Tùy chỉnh'}
                </button>
                <button
                  onClick={toggleBrand}
                  disabled={anyRunning}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    brandOn ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200 border border-slate-700'
                  }`}
                >
                  {brandOn ? 'Đang gắn' : 'Gắn vào phim'}
                </button>
              </div>
            </div>
            {brandOpen && (
              <div className="border-t border-slate-800 p-3 grid grid-cols-2 gap-2.5">
                <label className="col-span-2 sm:col-span-1">
                  <span className="text-slate-400">Tên kênh</span>
                  <input
                    className="ui-input mt-1 w-full"
                    value={kit.channelName}
                    onChange={(e) => setKit({ ...kit, channelName: e.target.value })}
                    onBlur={() => patchKit({})}
                  />
                </label>
                <label className="col-span-2 sm:col-span-1">
                  <span className="text-slate-400">@handle</span>
                  <input
                    className="ui-input mt-1 w-full"
                    value={kit.handle}
                    onChange={(e) => setKit({ ...kit, handle: e.target.value })}
                    onBlur={() => patchKit({})}
                  />
                </label>
                <label>
                  <span className="text-slate-400">Chữ trong logo</span>
                  <input
                    className="ui-input mt-1 w-full"
                    maxLength={3}
                    value={kit.logoText}
                    onChange={(e) => setKit({ ...kit, logoText: e.target.value.toUpperCase() })}
                    onBlur={() => patchKit({})}
                  />
                </label>
                <label>
                  <span className="text-slate-400">Màu chủ đạo</span>
                  <input
                    type="color"
                    className="mt-1 w-full h-8 rounded bg-transparent cursor-pointer"
                    value={kit.primaryColor}
                    onChange={(e) => patchKit({ primaryColor: e.target.value })}
                  />
                </label>
                <label>
                  <span className="text-slate-400">Vị trí logo</span>
                  <select
                    className="ui-input mt-1 w-full"
                    value={kit.watermarkPosition}
                    onChange={(e) => patchKit({ watermarkPosition: e.target.value as WatermarkPosition })}
                  >
                    {(Object.keys(POSITION_LABELS) as WatermarkPosition[]).map((p) => (
                      <option key={p} value={p}>
                        {POSITION_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="text-slate-400">Màn kết (giây)</span>
                  <input
                    type="number"
                    min={2.5}
                    max={8}
                    step={0.5}
                    className="ui-input mt-1 w-full"
                    value={kit.outroSeconds}
                    onChange={(e) => patchKit({ outroSeconds: Number(e.target.value) || 4 })}
                  />
                </label>
                <label className="col-span-2">
                  <span className="text-slate-400">Lời mời ở màn kết</span>
                  <input
                    className="ui-input mt-1 w-full"
                    value={kit.outroText}
                    onChange={(e) => setKit({ ...kit, outroText: e.target.value })}
                    onBlur={() => patchKit({})}
                  />
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={kit.watermark} onChange={(e) => patchKit({ watermark: e.target.checked })} />
                  <span className="text-slate-200">Logo chìm</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={kit.outro} onChange={(e) => patchKit({ outro: e.target.checked })} />
                  <span className="text-slate-200">Màn kết cuối phim</span>
                </label>
                <div className="col-span-2 flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> {kit.logoImageDataUrl ? 'Đổi ảnh logo PNG' : 'Tải ảnh logo PNG'}
                    </button>
                    {kit.logoImageDataUrl && (
                      <button
                        type="button"
                        onClick={() => patchKit({ logoImageDataUrl: undefined })}
                        className="text-rose-400 hover:underline cursor-pointer"
                      >
                        Gỡ ảnh
                      </button>
                    )}
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const dataUrl = await resizeImageFileToDataUrl(file, 256, true);
                          patchKit({ logoImageDataUrl: dataUrl });
                          showToast('Đã cập nhật logo kênh PNG!');
                        } catch (err: any) {
                          showToast(err.message);
                        }
                      }}
                    />
                  </div>
                  {kit.logoImageDataUrl && (
                    <img src={kit.logoImageDataUrl} alt="Logo" className="w-7 h-7 rounded-full object-cover border border-slate-700" />
                  )}
                </div>
                <p className="col-span-2 text-[11px] text-slate-500">
                  Lưu vào hồ sơ kênh, dùng lại cho mọi phim sau. Thay đổi áp dụng ngay vào phim đang mở nếu đang gắn.
                </p>
              </div>
            )}
          </div>

          {jobs.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              onClick={handlePublishKit}
              disabled={zipping || anyRunning}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold cursor-pointer disabled:opacity-40"
              title="Đóng gói Thumbnail + SRT + Metadata (+ MP4 nếu vừa xuất) thành 1 file .zip"
            >
              {zipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Archive className="w-3.5 h-3.5" />}
              Tải gói đăng bài (.ZIP)
            </button>
            <div className="flex gap-2">
              {anyRunning ? (
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 font-semibold cursor-pointer"
                >
                  Hủy xuất
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setExportModalOpen(false)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    onClick={handleStart}
                    className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  >
                    {dualFormat ? 'Xuất 2 video MP4' : 'Bắt đầu xuất MP4'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
