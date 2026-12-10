import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  FileCode2,
  Lightbulb,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { ArtStyle, AspectRatio, DirectorIntensity, NicheId } from '@shared/types';
import { INTENSITY_LABELS } from '@shared/director/autoDirector';
import { NICHE_LIST, NICHE_PACKS } from '@shared/niches/nichePacks';
import {
  buildOutlinePrompt,
  buildSingleShotScriptPrompt,
  type DialogueDensity,
} from '@shared/utils/promptBuilder';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';

const DURATION_PRESETS = [
  { id: 'short', label: 'TikTok / Shorts / Reels (45–60s)', minutes: 1, aspect: '9:16' as AspectRatio },
  { id: 'med', label: 'YouTube Vừa (3–5 phút)', minutes: 4, aspect: '16:9' as AspectRatio },
  { id: 'long', label: 'YouTube Chuyên sâu (10–15 phút)', minutes: 12, aspect: '16:9' as AspectRatio },
  { id: 'doc', label: 'Phim dài 25+ phút (Chia chương)', minutes: 25, aspect: '16:9' as AspectRatio },
];

export const CreateMovieView: React.FC = () => {
  const {
    openProjectById,
    setActiveTab,
    setSettingsModalOpen,
    pendingCreateTopic,
    setPendingCreateTopic,
    showToast,
  } = useStudioStore();

  const [niche, setNiche] = useState<NicheId>('history');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [durationPreset, setDurationPreset] = useState(DURATION_PRESETS[1]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [artStyle, setArtStyle] = useState<ArtStyle>('handdrawn');
  const [language, setLanguage] = useState<'vi' | 'en'>('vi');
  const [dialogueDensity, setDialogueDensity] = useState<DialogueDensity>('medium');
  const [mode, setMode] = useState<'api' | 'free'>('api');
  const [director, setDirector] = useState<DirectorIntensity | 'off' | 'auto'>('auto');
  const [autoDesignVisuals, setAutoDesignVisuals] = useState(true);
  const [editorPass, setEditorPass] = useState(true);
  const [dramatize, setDramatize] = useState(true);
  const [povOn, setPovOn] = useState(false);
  const [povName, setPovName] = useState('');
  const [povColdOpen, setPovColdOpen] = useState(true);
  const povOpt = povOn && povName.trim() ? { name: povName.trim(), person: 'second' as const, coldOpen: povColdOpen } : undefined;
  const directorValue: DirectorIntensity | 'off' =
    director === 'auto' ? (aspectRatio === '9:16' ? 'energetic' : 'balanced') : director;

  // API progress state
  const [generating, setGenerating] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [progressPct, setProgressPct] = useState(0);

  // Free 0-dong Copy Prompt / Paste JSON
  const [pastedJson, setPastedJson] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const selectedNichePack = NICHE_PACKS[niche];

  useEffect(() => {
    if (!pendingCreateTopic) return;
    setTopic(pendingCreateTopic.topic);
    setNiche(pendingCreateTopic.niche);
    setAspectRatio(pendingCreateTopic.aspectRatio);
    setArtStyle(NICHE_PACKS[pendingCreateTopic.niche].recommendedArtStyle);
    setDurationPreset(
      pendingCreateTopic.aspectRatio === '9:16' ? DURATION_PRESETS[0] : DURATION_PRESETS[2]
    );
    setDialogueDensity(pendingCreateTopic.aspectRatio === '9:16' ? 'short' : 'medium');
    setPendingCreateTopic(null);
  }, [pendingCreateTopic, setPendingCreateTopic]);

  const generatedPrompt = useMemo(() => {
    const opts = {
      topic: topic || selectedNichePack.starterIdeas[0].title,
      niche,
      aspectRatio,
      artStyle,
      language,
      targetMinutes: durationPreset.minutes,
      dialogueDensity,
      notes,
      pov: povOpt,
    };
    return durationPreset.minutes > 6
      ? buildOutlinePrompt(opts)
      : buildSingleShotScriptPrompt(opts);
  }, [
    topic,
    niche,
    aspectRatio,
    artStyle,
    language,
    durationPreset,
    dialogueDensity,
    notes,
    selectedNichePack,
    povOn,
    povName,
    povColdOpen,
  ]);

  const handleSelectNiche = (n: NicheId) => {
    setNiche(n);
    setArtStyle(NICHE_PACKS[n].recommendedArtStyle);
  };

  const handleGenerateApi = async () => {
    if (!topic.trim()) {
      showToast('Hãy nhập chủ đề hoặc chọn 1 ý tưởng gợi ý bên dưới!');
      return;
    }
    setGenerating(true);
    setProgressMsg('Đang kết nối AI...');
    setProgressPct(8);

    try {
      const resp = await fetch('/api/ai/generate-movie', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          topic,
          niche,
          aspectRatio,
          artStyle,
          language,
          targetMinutes: durationPreset.minutes,
          dialogueDensity,
          notes,
          director: directorValue,
          autoDesignVisuals,
          editorPass,
          dramatize,
          pov: povOpt,
        }),
      });

      const reader = resp.body?.getReader();
      if (!reader) throw new Error('Không đọc được luồng SSE.');
      const decoder = new TextDecoder();
      let buf = '';
      let createdId = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const events = buf.split('\n\n');
        buf = events.pop() || '';
        for (const ev of events) {
          const lines = ev.split('\n');
          const eventName = lines.find((l) => l.startsWith('event:'))?.slice(6).trim();
          const dataStr = lines.find((l) => l.startsWith('data:'))?.slice(5).trim();
          if (!dataStr) continue;
          const payload = JSON.parse(dataStr);
          if (eventName === 'progress') {
            setProgressMsg(payload.step);
            setProgressPct(payload.percent);
          } else if (eventName === 'done') {
            createdId = payload.project.id;
          } else if (eventName === 'error') {
            throw new Error(payload.error);
          }
        }
      }

      if (createdId) {
        await openProjectById(createdId);
        setActiveTab('script');
        showToast('AI đã tạo xong kịch bản! Hãy kiểm tra điểm 4 nền tảng.');
      }
    } catch (err: any) {
      showToast(`Lỗi AI: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(generatedPrompt);
    setCopiedPrompt(true);
    showToast('Đã copy Prompt! Dán sang Claude / Gemini / ChatGPT rồi copy JSON dán lại đây.');
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const handleImportJson = async () => {
    try {
      const res = await api.importJsonScript(pastedJson, {
        niche,
        aspectRatio,
        artStyle,
        language,
      }, directorValue === 'off' ? undefined : directorValue, povOpt);
      await openProjectById(res.project.id);
      setActiveTab('script');
      showToast(`Đã nhập thành công "${res.project.title}"!`);
    } catch (err: any) {
      showToast(`JSON lỗi: ${err.message}`);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0e14] p-5">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Hero */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#12161f] border border-slate-800 rounded-xl p-5">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Tạo Phim Hoạt Hình Mới Bằng AI (Đa Lĩnh Vực)
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Chọn ngách nội dung → AI tự tra nguồn, chia chương/cảnh, giữ đồng nhất 100% nhân vật vẽ bằng code.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-[#0b0e14] p-1 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setMode('api')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                mode === 'api' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              ✦ AI Tự Động (API)
            </button>
            <button
              onClick={() => setMode('free')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                mode === 'free' ? 'bg-emerald-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              ⚡ 0 Đồng API (Copy Prompt / Dán JSON)
            </button>
          </div>
        </div>

        {/* Step 1: Choose Niche */}
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
            1. Chọn lĩnh vực xây kênh (6 ngách tối ưu RPM & Viral)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {NICHE_LIST.map((pack) => {
              const active = niche === pack.id;
              return (
                <button
                  key={pack.id}
                  onClick={() => handleSelectNiche(pack.id)}
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/10 border-amber-400 ring-1 ring-amber-400/30'
                      : 'bg-[#12161f] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">
                      {pack.icon} {pack.name}
                    </span>
                    {active && <Check className="w-4 h-4 text-amber-400" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{pack.tagline}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                      YT: {pack.youtubeRpmRating.split(' ')[0]}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300">
                      TT: {pack.tiktokViralRating.split('(')[0]}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Topic + Config */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300">
                2. Nhập chủ đề / câu chuyện video
              </label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={`VD: ${selectedNichePack.starterIdeas[0].title}`}
                className="mt-1.5 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-slate-400">Gói thời lượng</label>
                <select
                  value={durationPreset.id}
                  onChange={(e) => {
                    const found =
                      DURATION_PRESETS.find((d) => d.id === e.target.value) || DURATION_PRESETS[1];
                    setDurationPreset(found);
                    setAspectRatio(found.aspect);
                    setDialogueDensity(found.aspect === '9:16' ? 'short' : found.minutes >= 20 ? 'deep' : 'medium');
                  }}
                  className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200"
                >
                  {DURATION_PRESETS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-400">Khổ hình</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200"
                >
                  <option value="16:9">Ngang 16:9 (YouTube)</option>
                  <option value="9:16">Dọc 9:16 (TikTok / Shorts / Reels)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400">Kiểu vẽ & Ngôn ngữ</label>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  <select
                    value={artStyle}
                    onChange={(e) => setArtStyle(e.target.value as ArtStyle)}
                    className="bg-[#0b0e14] border border-slate-700 rounded-lg px-2 py-2 text-slate-200"
                  >
                    <option value="handdrawn">Vẽ tay</option>
                    <option value="flat">Phẳng</option>
                    <option value="paper">Giấy cổ</option>
                    <option value="comic">Truyện tranh</option>
                  </select>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'vi' | 'en')}
                    className="bg-[#0b0e14] border border-slate-700 rounded-lg px-2 py-2 text-slate-200"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-slate-400">Độ dài mỗi trường đoạn (một địa điểm, nhiều góc máy)</label>
                <select
                  value={dialogueDensity}
                  onChange={(e) => setDialogueDensity(e.target.value as DialogueDensity)}
                  className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200"
                >
                  <option value="short">Dồn dập (~15 giây · 35–60 từ · hợp Shorts/TikTok/Reels)</option>
                  <option value="medium">Kể chuyện liền mạch (~30 giây · 70–120 từ mỗi đoạn)</option>
                  <option value="deep">Kể sâu chi tiết (~50 giây · 120–170 từ mỗi đoạn)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-400">
                  Đạo diễn tự động (chia góc máy, diễn xuất, chữ nhấn, đạo cụ, chuyển cảnh theo nội dung lời thoại)
                </label>
                <div className="mt-1 grid grid-cols-2 lg:grid-cols-5 gap-1.5">
                  {(
                    [
                      ['auto', 'Tự chọn', aspectRatio === '9:16' ? 'Sôi động cho video dọc' : 'Cân bằng cho video ngang'],
                      ['calm', INTENSITY_LABELS.calm.title, INTENSITY_LABELS.calm.text],
                      ['balanced', INTENSITY_LABELS.balanced.title, INTENSITY_LABELS.balanced.text],
                      ['energetic', INTENSITY_LABELS.energetic.title, INTENSITY_LABELS.energetic.text],
                      ['off', 'Tắt', 'Chỉ dùng đúng những gì AI viết'],
                    ] as const
                  ).map(([id, title, text]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDirector(id)}
                      className={`text-left rounded-lg border px-2.5 py-2 cursor-pointer transition ${
                        director === id
                          ? 'border-amber-400 bg-amber-500/10 text-amber-200'
                          : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="font-semibold">{title}</div>
                      <div className="text-[10px] text-slate-500 leading-snug mt-0.5">{text}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-slate-400">
                  Yêu cầu thêm cho AI (giọng điệu, đối tượng khán giả)
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="VD: Kể lôi cuốn, nhiều ví dụ cụ thể..."
                  className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200"
                />
              </div>
              <div className="sm:col-span-2 p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/30 space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={povOn} onChange={(e) => setPovOn(e.target.checked)} className="mt-0.5" />
                  <span>
                    <span className="font-semibold text-amber-200 block">🎮 POV nhập vai: người xem "là" một nhân vật</span>
                    <span className="text-[11px] text-slate-400">
                      Lời kể ngôi thứ hai ("Bạn là…"), nhân vật đó luôn có mặt, máy quay có góc nhìn thứ nhất (đôi tay cầm ấn, thư, bản đồ),
                      góc sau lưng, cận cực mặt, bảng thông số kiểu game. Có thể nhập vai cả nhân vật phe địch.
                    </span>
                  </span>
                </label>
                {povOn && (
                  <div className="pl-6 space-y-2">
                    <input
                      value={povName}
                      onChange={(e) => setPovName(e.target.value)}
                      placeholder="Bạn nhập vai ai? VD: Thoát Hoan, Trần Hưng Đạo, cô bé bán diêm…"
                      className="w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200"
                    />
                    <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
                      <input type="checkbox" checked={povColdOpen} onChange={(e) => setPovColdOpen(e.target.checked)} />
                      Mở bằng khoảnh khắc cao trào rồi "◀◀ tua lại" về đầu câu chuyện
                    </label>
                  </div>
                )}
              </div>
              <label className="sm:col-span-2 flex items-start gap-2.5 p-2.5 rounded-lg bg-violet-500/5 border border-violet-500/30 cursor-pointer">
                <input type="checkbox" checked={editorPass} onChange={(e) => setEditorPass(e.target.checked)} className="mt-0.5" />
                <span>
                  <span className="font-semibold text-violet-200 block">✍️ Biên tập viên AI đọc lại & chuốt lời kể</span>
                  <span className="text-[11px] text-slate-400">
                    Sau bản nháp, AI đọc cả kịch bản như một câu chuyện: nối các đoạn cho liền, xen câu dài/ngắn, bỏ câu cụt và ý lặp —
                    giữ nguyên năm, tên, con số. Tốn thêm 1 lượt gọi AI.
                  </span>
                </span>
              </label>
              <label className="sm:col-span-2 flex items-start gap-2.5 p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/30 cursor-pointer">
                <input type="checkbox" checked={dramatize} onChange={(e) => setDramatize(e.target.checked)} className="mt-0.5" />
                <span>
                  <span className="font-semibold text-rose-200 block">🎭 Kịch hóa: cho nhân vật đối đáp với nhau</span>
                  <span className="text-[11px] text-slate-400">
                    Phim lịch sử, kể chuyện, tâm lý: AI chọn vài khoảnh khắc cao trào và viết 2–4 lượt lời ngắn giữa các nhân vật, để phim
                    không chỉ có một người kể. Không thêm năm/con số mới. Tốn thêm 1 lượt gọi AI.
                  </span>
                </span>
              </label>
              <label className="sm:col-span-2 flex items-start gap-2.5 p-2.5 rounded-lg bg-sky-500/5 border border-sky-500/30 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoDesignVisuals}
                  onChange={(e) => setAutoDesignVisuals(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-semibold text-sky-200 block">
                    ✨ AI tự phân tích kịch bản để thiết kế nhân vật & tự vẽ bối cảnh riêng
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Sau khi viết kịch bản xong, họa sĩ AI sẽ vẽ các bối cảnh vector & tùy biến trang phục/phụ kiện nhân vật khớp với nội dung phim.
                  </span>
                </span>
              </label>
            </div>

            {mode === 'api' ? (
              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleGenerateApi}
                    disabled={generating}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow cursor-pointer disabled:opacity-50"
                  >
                    <Wand2 className="w-4 h-4" />
                    {generating ? 'AI đang viết kịch bản...' : 'Bắt đầu tạo kịch bản & tra nguồn'}
                  </button>
                  <button
                    onClick={() => setSettingsModalOpen(true)}
                    className="text-xs text-sky-400 hover:underline cursor-pointer"
                  >
                    Cấu hình API Key (Gemini / Claude / OpenAI)
                  </button>
                </div>

                {generating && (
                  <div className="p-3 rounded-lg bg-[#0b0e14] border border-slate-800 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-amber-300">{progressMsg}</span>
                      <span className="text-slate-400">{progressPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Free 0-dong mode */
              <div className="pt-2 space-y-3 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-400">
                    Bước 1: Copy Prompt → Dán vào Claude / Gemini / ChatGPT web miễn phí
                  </span>
                  <button
                    onClick={handleCopyPrompt}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    {copiedPrompt ? 'Đã Copy!' : 'Copy Prompt'}
                  </button>
                </div>

                <div>
                  <label className="text-xs font-semibold text-sky-400">
                    Bước 2: Dán đoạn mã JSON mà AI trả về vào đây
                  </label>
                  <textarea
                    rows={5}
                    value={pastedJson}
                    onChange={(e) => setPastedJson(e.target.value)}
                    placeholder='Dán JSON vào đây (hỗ trợ tự sửa lỗi dấu phẩy hoặc bọc ```json ... ```)...'
                    className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg p-2.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <button
                  onClick={handleImportJson}
                  disabled={!pastedJson.trim()}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-40"
                >
                  <FileCode2 className="w-4 h-4" /> Nhập JSON & Mở Studio
                </button>
              </div>
            )}
          </div>

          {/* Right: Ý tưởng 3 xưởng */}
          <div className="bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-amber-300">
              <Lightbulb className="w-4 h-4" /> Ý Tưởng Gợi Ý ({selectedNichePack.shortName})
            </div>
            <p className="text-[11px] text-slate-400">
              Bấm 1 chạm để điền nhanh ý tưởng đã tối ưu câu Hook cho ngách này:
            </p>
            <div className="space-y-2">
              {selectedNichePack.starterIdeas.map((idea, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setTopic(idea.title);
                    setAspectRatio(idea.aspectRatio);
                    const matched =
                      DURATION_PRESETS.find((d) =>
                        idea.targetMinutes >= 20
                          ? d.id === 'doc'
                          : idea.targetMinutes >= 10
                            ? d.id === 'long'
                            : idea.targetMinutes >= 3
                              ? d.id === 'med'
                              : d.id === 'short'
                      ) || DURATION_PRESETS[1];
                    setDurationPreset(matched);
                  }}
                  className="w-full text-left p-3 rounded-lg bg-[#0b0e14] hover:bg-slate-800/90 border border-slate-800 hover:border-amber-500/40 transition cursor-pointer space-y-1"
                >
                  <div className="text-xs font-semibold text-slate-100">{idea.title}</div>
                  <div className="text-[11px] text-amber-300/85 italic">Hook: "{idea.hook}"</div>
                  <div className="text-[10px] text-slate-500">
                    {idea.aspectRatio} · ~{idea.targetMinutes} phút
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
