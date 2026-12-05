import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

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
  'Chưa có khóa API? Ở "Tạo video mới" chọn chế độ 0 đồng: copy prompt sang ChatGPT/Gemini/Claude bản web rồi dán JSON về.',
  'Một file MP4 9:16 có thể đăng cùng lúc lên YouTube Shorts, TikTok và Facebook Reels — dùng nút "Tạo bản cắt ngắn 9:16" để lấy từ video dài.',
  'Trước khi xuất, hãy để điểm cả 4 nền tảng ≥ 80 ở trang Kịch bản & Chấm điểm và chạy Soát phim (QA) trong Studio.',
  'Facebook Reels tự phát không tiếng: luôn bật phụ đề và đặt thẻ chữ to ở cảnh đầu.',
];

export const HelpModal: React.FC = () => {
  const { helpModalOpen, setHelpModalOpen } = useStudioStore();

  useEffect(() => {
    if (!helpModalOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setHelpModalOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpModalOpen, setHelpModalOpen]);

  if (!helpModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => e.target === e.currentTarget && setHelpModalOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-title"
    >
      <div className="ui-card w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl ui-fade-up">
        <div className="flex items-center justify-between">
          <h2 id="help-title" className="text-lg font-bold text-white flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-amber-400" /> Hướng dẫn nhanh & phím tắt
          </h2>
          <button
            onClick={() => setHelpModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">Phím tắt trong Studio</h3>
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
    </div>
  );
};
