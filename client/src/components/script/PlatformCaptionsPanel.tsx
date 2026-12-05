import React, { useState } from 'react';
import { ClipboardCopy, Loader2, MessageSquareText, Wand2 } from 'lucide-react';
import {
  buildPlatformCaptionsPrompt,
  captionToClipboard,
  type PlatformCaptions,
} from '@shared/utils/platformCaptions';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';

type Key = keyof Omit<PlatformCaptions, 'generatedAt'>;

const TABS: { id: Key; label: string; cls: string }[] = [
  { id: 'youtube', label: 'YouTube', cls: 'text-rose-300' },
  { id: 'youtube_shorts', label: 'Shorts', cls: 'text-amber-300' },
  { id: 'tiktok', label: 'TikTok', cls: 'text-cyan-300' },
  { id: 'facebook_reels', label: 'Reels', cls: 'text-blue-300' },
];

export const PlatformCaptionsPanel: React.FC = () => {
  const { project, mutateProject, showToast } = useStudioStore();
  const [tab, setTab] = useState<Key>(project.aspectRatio === '9:16' ? 'tiktok' : 'youtube');
  const [loading, setLoading] = useState(false);
  const [freeMode, setFreeMode] = useState(false);
  const [pasted, setPasted] = useState('');
  const captions = project.platformCaptions;

  const save = (c: PlatformCaptions) => {
    mutateProject((d) => {
      d.platformCaptions = c;
    });
  };

  const runAi = async () => {
    setLoading(true);
    try {
      const res = await api.generateCaptions(project);
      save(res.captions);
      showToast('AI đã viết caption cho 4 nền tảng!');
    } catch (err: any) {
      showToast(`Lỗi AI: ${err.message} — thử chế độ miễn phí (copy prompt).`);
      setFreeMode(true);
    } finally {
      setLoading(false);
    }
  };

  const importPasted = async () => {
    try {
      const res = await api.generateCaptions(project, pasted);
      save(res.captions);
      setPasted('');
      setFreeMode(false);
      showToast('Đã nhập caption!');
    } catch (err: any) {
      showToast(`Không đọc được JSON: ${err.message}`);
    }
  };

  const copy = (text: string, what: string) => {
    void navigator.clipboard.writeText(text);
    showToast(`Đã copy ${what}!`);
  };

  return (
    <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-white flex items-center gap-1.5">
          <MessageSquareText className="w-4 h-4 text-amber-400" /> Caption riêng từng nền tảng (AI)
        </h3>
        <div className="flex gap-2">
          <button onClick={() => setFreeMode((f) => !f)} className="text-sky-400 hover:underline cursor-pointer">
            {freeMode ? 'Dùng API' : 'Miễn phí: copy prompt'}
          </button>
          <button onClick={runAi} disabled={loading} className="ui-btn ui-btn-primary text-xs px-3">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            {captions ? 'Viết lại' : 'AI viết caption'}
          </button>
        </div>
      </div>

      {freeMode && (
        <div className="space-y-2 p-3 rounded-lg bg-[#0b0e14] border border-slate-800">
          <div className="text-slate-400">
            1) Copy prompt → dán vào ChatGPT / Gemini / Claude. 2) Copy JSON trả về và dán vào ô dưới.
          </div>
          <button
            onClick={() => copy(buildPlatformCaptionsPrompt(project), 'prompt caption')}
            className="ui-btn ui-btn-secondary text-xs px-3"
          >
            <ClipboardCopy className="w-4 h-4" /> Copy prompt
          </button>
          <textarea
            rows={4}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder='{"youtube": {...}, "tiktok": {...}, ...}'
            className="ui-input w-full font-mono"
          />
          <button onClick={importPasted} disabled={!pasted.trim()} className="ui-btn ui-btn-primary text-xs px-3">
            Nhập kết quả
          </button>
        </div>
      )}

      {!captions ? (
        <p className="text-slate-500">
          Mỗi nền tảng có “văn hóa” riêng: YouTube cần từ khóa & mốc thời gian, TikTok cần câu ngắn gây tò mò + câu hỏi,
          Reels cần câu chuyện + lời mời chia sẻ. Bấm để AI viết đủ 4 bản từ kịch bản này.
        </p>
      ) : (
        <>
          <div className="flex gap-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  tab === t.id ? `bg-slate-800 ${t.cls}` : 'text-slate-400 hover:bg-slate-800/60'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-[#0b0e14] border border-slate-800 space-y-2">
            {tab === 'youtube' && (
              <>
                <div className="font-semibold text-amber-200">{captions.youtube.title}</div>
                <pre className="whitespace-pre-wrap font-sans text-slate-300 text-[11px] leading-relaxed">
                  {captions.youtube.description}
                </pre>
                <div className="text-[11px] text-slate-500">Tags: {captions.youtube.tags.join(', ')}</div>
              </>
            )}
            {tab === 'youtube_shorts' && (
              <>
                <div className="font-semibold text-amber-200">{captions.youtube_shorts.title}</div>
                <div className="text-slate-300">{captions.youtube_shorts.description}</div>
                <div className="text-[11px] text-sky-300">{captions.youtube_shorts.hashtags.join(' ')}</div>
              </>
            )}
            {tab === 'tiktok' && (
              <>
                <div className="text-slate-200">{captions.tiktok.caption}</div>
                <div className="text-[11px] text-cyan-300">{captions.tiktok.hashtags.join(' ')}</div>
                <div className="text-[10px] text-slate-500">{captions.tiktok.caption.length}/150 ký tự</div>
              </>
            )}
            {tab === 'facebook_reels' && (
              <>
                <pre className="whitespace-pre-wrap font-sans text-slate-200">{captions.facebook_reels.caption}</pre>
                <div className="text-[11px] text-blue-300">{captions.facebook_reels.hashtags.join(' ')}</div>
                {captions.facebook_reels.shareHook && (
                  <div className="text-[11px] text-slate-400">
                    Câu kêu gọi chia sẻ (in cuối video): “{captions.facebook_reels.shareHook}”
                  </div>
                )}
              </>
            )}
            <button
              onClick={() => copy(captionToClipboard(captions, tab), `caption ${TABS.find((t) => t.id === tab)?.label}`)}
              className="ui-btn ui-btn-secondary text-xs px-3"
            >
              <ClipboardCopy className="w-4 h-4" /> Copy để đăng
            </button>
          </div>
        </>
      )}
    </div>
  );
};
