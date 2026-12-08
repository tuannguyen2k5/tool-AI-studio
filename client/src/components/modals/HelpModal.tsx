import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Keyboard, X } from 'lucide-react';
import guideMd from '../../../../docs/HUONG_DAN_VAN_HANH.md?raw';
import { useStudioStore } from '../../store/useStudioStore';
import { listHeadings, MiniMarkdown } from '../../utils/miniMarkdown';

const SHORTCUTS: { keys: string[]; text: string }[] = [
  { keys: ['Space'], text: 'Phát / tạm dừng' },
  { keys: ['S'], text: 'Tách cảnh tại vị trí kim chạy' },
  { keys: ['Ctrl', 'D'], text: 'Nhân bản cảnh đang chọn' },
  { keys: ['Delete'], text: 'Xóa đối tượng / cảnh đang chọn' },
  { keys: ['Ctrl', 'Z'], text: 'Hoàn tác' },
  { keys: ['Ctrl', 'Y'], text: 'Làm lại' },
  { keys: [','], text: 'Sang cảnh trước' },
  { keys: ['.'], text: 'Sang cảnh sau' },
];

const TIPS = [
  'Chưa có khóa API? Ở "Tạo video mới" chọn chế độ 0 đồng: copy prompt sang ChatGPT/Gemini/Claude bản web rồi dán JSON về. AI vẽ hình, Đạo diễn AI, Soát hình và Kiểm chứng sự kiện cũng có chế độ dán tương tự.',
  'Các bước trên thanh trên cùng (Kịch bản → Giọng đọc → Dựng → Soát lỗi → Xuất) tự đánh dấu khi xong; bấm vào bước màu vàng để làm tiếp.',
  'Mọi công cụ AI (Phân cảnh, AI vẽ hình, Đạo diễn, Soát hình, Soát phim, Shorts, Ảnh bìa, Phiên bản) nằm trong menu "Công cụ".',
  'Lỡ tay? Trước mỗi thao tác AI app tự lưu một phiên bản — mở Công cụ → Phiên bản để khôi phục.',
  'Một file MP4 9:16 đăng được cùng lúc lên YouTube Shorts, TikTok và Facebook Reels.',
  'Facebook Reels tự phát không tiếng: luôn bật phụ đề và đặt chữ to ở cảnh đầu.',
];

type HelpTab = 'guide' | 'keys';

export const HelpModal: React.FC = () => {
  const { helpModalOpen, setHelpModalOpen } = useStudioStore();
  const [tab, setTab] = useState<HelpTab>('guide');
  const bodyRef = useRef<HTMLDivElement>(null);
  const headings = useMemo(() => listHeadings(guideMd, 2), []);

  useEffect(() => {
    if (!helpModalOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setHelpModalOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpModalOpen, setHelpModalOpen]);

  if (!helpModalOpen) return null;

  const jump = (id: string) => {
    const el = bodyRef.current?.querySelector(`#${CSS.escape(id)}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => e.target === e.currentTarget && setHelpModalOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-title"
    >
      <div className="ui-card w-full max-w-4xl h-[88vh] flex flex-col shadow-2xl ui-fade-up overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <h2 id="help-title" className="text-base font-bold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-sky-300" /> Hướng dẫn
          </h2>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-slate-700 p-0.5 text-xs" role="tablist">
              {(
                [
                  ['guide', 'Vận hành hệ thống'],
                  ['keys', 'Phím tắt & mẹo'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 rounded-md cursor-pointer ${tab === id ? 'bg-amber-500/15 text-amber-200 font-semibold' : 'text-slate-400 hover:text-white'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setHelpModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {tab === 'guide' ? (
          <div className="flex-1 min-h-0 flex">
            <nav className="hidden md:block w-56 shrink-0 border-r border-slate-800 overflow-y-auto p-3 space-y-0.5" aria-label="Mục lục">
              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">Mục lục</div>
              {headings.map((h) => (
                <button
                  key={h.id}
                  onClick={() => jump(h.id)}
                  className="w-full text-left px-2 py-1.5 rounded-md text-xs text-slate-300 hover:text-white hover:bg-slate-800/70 cursor-pointer"
                >
                  {h.text}
                </button>
              ))}
            </nav>
            <div ref={bodyRef} className="flex-1 min-w-0 overflow-y-auto px-5 py-4">
              <MiniMarkdown source={guideMd} />
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-amber-400" /> Phím tắt trong Studio
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SHORTCUTS.map((s) => (
                  <li key={s.text} className="ui-card-inner px-3 py-2 flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-300">{s.text}</span>
                    <span className="flex gap-1">
                      {s.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-1.5 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-100"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-200">Mẹo dùng hiệu quả</h3>
              <ul className="space-y-2">
                {TIPS.map((t) => (
                  <li key={t} className="text-sm text-slate-400 leading-relaxed">
                    • {t}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
