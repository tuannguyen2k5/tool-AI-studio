import React, { useEffect, useRef, useState } from 'react';
import { Camera, Download, Sparkles, X } from 'lucide-react';
import { renderMovieFrame } from '@shared/engine/renderFrame';
import { getFontString, getResolution, wrapVietnameseText } from '@shared/engine/styleUtils';
import { useStudioStore } from '../../store/useStudioStore';
import { useProjectImages } from '../../utils/imageCache';

export const ThumbnailModal: React.FC = () => {
  const { thumbnailModalOpen, setThumbnailModalOpen, project, currentTimeSec, showToast } =
    useStudioStore();

  const [line1, setLine1] = useState('SỰ THẬT ÍT AI BIẾT!');
  const [line2, setLine2] = useState('');
  const [badgeText, setBadgeText] = useState('MỚI NHẤT');
  const [textColor, setTextColor] = useState('#fde047');
  const [position, setPosition] = useState<'top' | 'left' | 'center'>('top');
  const [showArrow, setShowArrow] = useState(false);
  const [darkScrim, setDarkScrim] = useState(0.3);

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const imageCache = useProjectImages(project);

  useEffect(() => {
    if (!thumbnailModalOpen) return;
    const words = project.title.trim().split(/\s+/);
    setLine1(words.slice(0, 4).join(' ').toUpperCase() || 'BÍ MẬT LỊCH SỬ');
    setLine2(words.slice(4, 8).join(' ').toUpperCase());
  }, [thumbnailModalOpen, project.id, project.title]);

  const drawThumbnailToCanvas = (canvas: HTMLCanvasElement, scale: number) => {
    const res = getResolution(project.aspectRatio, scale);
    canvas.width = res.width;
    canvas.height = res.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Render base scene frame WITHOUT subtitles so thumbnail is clean
    const cleanProject = { ...project, showSubtitles: false };
    renderMovieFrame(ctx as any, cleanProject, currentTimeSec, {
      width: res.width,
      height: res.height,
      interactive: false,
      imageCache,
    });

    const w = res.width;
    const h = res.height;

    // Dramatic gradient scrim so big thumbnail text pops
    if (darkScrim > 0) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, `rgba(0,0,0,${(darkScrim * 0.95).toFixed(2)})`);
      grad.addColorStop(0.5, `rgba(0,0,0,${(darkScrim * 0.25).toFixed(2)})`);
      grad.addColorStop(1, `rgba(0,0,0,${(darkScrim * 0.7).toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Corner Badge
    if (badgeText.trim()) {
      const bf = Math.round(w * (project.aspectRatio === '9:16' ? 0.042 : 0.026));
      ctx.font = getFontString(bf, '800', project.artStyle);
      const bw = ctx.measureText(badgeText.trim()).width + bf * 1.4;
      const bh = bf * 1.8;
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, bf * 0.14);
      ctx.beginPath();
      ctx.roundRect(w * 0.04, h * 0.05, bw, bh, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText.trim(), w * 0.04 + bw / 2, h * 0.05 + bh / 2);
      ctx.restore();
    }

    // Optional bright red arrow pointing right-down toward subject
    if (showArrow) {
      ctx.save();
      ctx.translate(w * 0.56, h * 0.44);
      ctx.rotate(0.45);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(4, w * 0.005);
      ctx.beginPath();
      ctx.moveTo(-w * 0.08, -h * 0.025);
      ctx.lineTo(w * 0.02, -h * 0.025);
      ctx.lineTo(w * 0.02, -h * 0.06);
      ctx.lineTo(w * 0.09, 0);
      ctx.lineTo(w * 0.02, h * 0.06);
      ctx.lineTo(w * 0.02, h * 0.025);
      ctx.lineTo(-w * 0.08, h * 0.025);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Big Viral Thumbnail Text
    const fullText = [line1.trim(), line2.trim()].filter(Boolean).join(' ');
    if (fullText) {
      const fontSize =
        project.aspectRatio === '9:16' ? Math.round(w * 0.085) : Math.round(h * 0.105);
      ctx.save();
      ctx.font = getFontString(fontSize, '800', project.artStyle);
      const maxW = position === 'left' ? w * 0.52 : w * 0.86;
      const lines = [
        ...(line1.trim() ? wrapVietnameseText(ctx as any, line1.trim(), maxW) : []),
        ...(line2.trim() ? wrapVietnameseText(ctx as any, line2.trim(), maxW) : []),
      ].slice(0, 4);

      const lineH = fontSize * 1.15;
      const tx = position === 'left' ? w * 0.05 : w * 0.5;
      let startY =
        position === 'top'
          ? h * 0.22
          : position === 'left'
            ? h * 0.36
            : h * 0.46 - ((lines.length - 1) * lineH) / 2;

      ctx.textAlign = position === 'left' ? 'left' : 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;

      for (let i = 0; i < lines.length; i++) {
        const ly = startY + i * lineH;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(8, fontSize * 0.22);
        ctx.strokeText(lines[i], tx, ly);
        ctx.fillStyle = i === 0 ? textColor : '#ffffff';
        ctx.fillText(lines[i], tx, ly);
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!thumbnailModalOpen || !previewRef.current) return;
    drawThumbnailToCanvas(previewRef.current, 0.5);
  });

  if (!thumbnailModalOpen) return null;

  const downloadPng = (withText: boolean) => {
    const canvas = document.createElement('canvas');
    if (withText) {
      drawThumbnailToCanvas(canvas, 1);
    } else {
      const res = getResolution(project.aspectRatio, 1);
      canvas.width = res.width;
      canvas.height = res.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderMovieFrame(ctx as any, project, currentTimeSec, {
          width: res.width,
          height: res.height,
          interactive: false,
        });
      }
    }
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${project.id}_${withText ? 'thumbnail' : 'khung'}_${Math.round(currentTimeSec)}s.png`;
    a.click();
    showToast(withText ? 'Đã tải Thumbnail 1080p siêu nét!' : 'Đã tải ảnh khung gốc 1080p!');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Camera className="w-4 h-4 text-amber-400" /> Xưởng Tạo Thumbnail 1080p (YouTube & Shorts)
          </div>
          <button
            onClick={() => setThumbnailModalOpen(false)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Preview */}
          <div className="md:col-span-7 flex items-center justify-center bg-[#080b10] rounded-xl border border-slate-800 p-3 max-h-[62vh]">
            <canvas
              ref={previewRef}
              className="max-w-full max-h-[56vh] object-contain rounded-lg shadow-xl border border-slate-700"
            />
          </div>

          {/* Controls */}
          <div className="md:col-span-5 space-y-3">
            <div>
              <label className="text-slate-400">Chữ lớn dòng 1 (Màu nhấn)</label>
              <input
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold"
              />
            </div>
            <div>
              <label className="text-slate-400">Chữ dòng 2 (Màu trắng)</label>
              <input
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                placeholder="VD: GÂY SỐC NĂM 1396..."
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-400">Nhãn góc (Badge)</label>
                <input
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder="SỰ THẬT / MỚI..."
                  className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-400">Vị trí chữ</label>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value as any)}
                  className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2 py-1.5"
                >
                  <option value="top">Phía trên</option>
                  <option value="left">Góc trái (16:9)</option>
                  <option value="center">Chính giữa</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 items-center">
              <div>
                <label className="text-slate-400">Màu chữ chính</label>
                <div className="mt-1 flex gap-1.5">
                  {['#fde047', '#ffffff', '#ef4444', '#38bdf8'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTextColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        textColor === c ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer pt-4">
                <input
                  type="checkbox"
                  checked={showArrow}
                  onChange={(e) => setShowArrow(e.target.checked)}
                />
                <span>Mũi tên đỏ chỉ điểm</span>
              </label>
            </div>

            <div>
              <label className="text-slate-400">
                Độ tối nền làm nổi chữ: {Math.round(darkScrim * 100)}%
              </label>
              <input
                type="range"
                min={0}
                max={0.7}
                step={0.05}
                value={darkScrim}
                onChange={(e) => setDarkScrim(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>

            <div className="pt-2 space-y-2">
              <button
                onClick={() => downloadPng(true)}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Tải Thumbnail 1080p Có Chữ
              </button>
              <button
                onClick={() => downloadPng(false)}
                className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Tải ảnh khung gốc (Không chữ)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
