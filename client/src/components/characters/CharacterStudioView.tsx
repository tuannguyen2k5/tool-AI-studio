import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ClipboardCopy,
  FileText,
  Plus,
  Save,
  Sparkles,
  Star,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  AnimationId,
  CharacterDef,
  EmotionId,
  HairStyleId,
  HeadwearId,
  OutfitId,
} from '@shared/types';
import { CHARACTER_PRESETS, drawCharacter } from '@shared/engine/characters';
import {
  buildCharacterAiPrompt,
  CHARACTER_PROMPT_EXAMPLES,
  DEFAULT_CHARACTER_PROMPT_TEMPLATE,
  exportCharacterToPrompt,
  parseCharacterFromPrompt,
} from '@shared/utils/characterPrompt';
import { useStudioStore } from '../../store/useStudioStore';
import type { CharacterAge, CharacterSide } from '@shared/types';
import { AGES, AGE_LABELS, FACE_DETAILS, FACE_DETAIL_LABELS } from '@shared/utils/stagingSchema';
import { VoiceOptions } from '../common/VoiceOptions';
import { api } from '../../api/client';
import { studioAudio } from '../../utils/audioPlayer';

export const CharacterStudioView: React.FC = () => {
  const {
    charactersLibrary,
    saveCharacterToLib,
    updateChannelProfile,
    channelProfile,
    showToast,
  } = useStudioStore();

  const allChars = charactersLibrary.length > 0 ? charactersLibrary : CHARACTER_PRESETS;
  const [editing, setEditing] = useState<CharacterDef>(() => ({ ...allChars[0] }));
  const [previewEmotion, setPreviewEmotion] = useState<EmotionId>('happy');
  const [previewAnim, setPreviewAnim] = useState<AnimationId>('talk');
  const [testingVoice, setTestingVoice] = useState(false);
  const [promptText, setPromptText] = useState<string>(DEFAULT_CHARACTER_PROMPT_TEMPLATE);
  const [aiCharBusy, setAiCharBusy] = useState(false);
  const [promptPanelOpen, setPromptPanelOpen] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const renderLoop = (now: number) => {
      const cvs = canvasRef.current;
      if (cvs) {
        const ctx = cvs.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, cvs.width, cvs.height);
          const grad = ctx.createLinearGradient(0, 0, 0, cvs.height);
          grad.addColorStop(0, '#1e293b');
          grad.addColorStop(1, '#0f172a');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, cvs.width, cvs.height);

          drawCharacter(ctx as any, editing, {
            px: cvs.width / 2,
            py: cvs.height * 0.86,
            unit: cvs.height * 0.56,
            emotion: previewEmotion,
            animation: previewAnim,
            timeSec: now / 1000,
            mouthOpen: previewAnim === 'talk' ? Math.abs(Math.sin((now / 1000) * 12)) * 0.8 : 0,
            artStyle: 'handdrawn',
          });
        }
      }
      raf = requestAnimationFrame(renderLoop);
    };
    raf = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(raf);
  }, [editing, previewEmotion, previewAnim]);

  const handleTestVoice = async () => {
    setTestingVoice(true);
    try {
      const res = await api.synthesizeText({
        text: `Xin chào! Tôi là ${editing.name}, nhân vật đồng hành cùng kênh của bạn.`,
        voiceId: editing.voiceId,
        rate: editing.voiceRate,
        pitch: editing.voicePitch,
      });
      studioAudio.playTtsUrl(res.audioUrl, 1);
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setTestingVoice(false);
    }
  };

  const handleNewVariant = () => {
    setEditing({
      ...editing,
      id: `char_${Date.now().toString(36)}`,
      name: `${editing.name} (Mới)`,
    });
  };

  const handleApplyPromptInstant = () => {
    const res = parseCharacterFromPrompt(promptText);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    setEditing(res.character);
    showToast(`Đã dựng "${res.detectedSummary}"! Kiểm tra rồi bấm "Lưu vào thư viện".`);
  };

  const handleApplyPromptAndSave = async () => {
    const res = parseCharacterFromPrompt(promptText);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    setEditing(res.character);
    await saveCharacterToLib(res.character);
  };

  const handleGenerateWithAi = async () => {
    if (!promptText.trim()) {
      showToast('Hãy nhập mô tả nhân vật trước khi gọi AI!');
      return;
    }
    setAiCharBusy(true);
    try {
      const res = await api.generateCharacterFromAi(promptText);
      setEditing(res.character);
      showToast(`AI đã thiết kế "${res.character.name}"! Bấm "Lưu vào thư viện" nếu ưng ý.`);
    } catch (err: any) {
      showToast(`AI lỗi: ${err.message} (Bạn vẫn có thể bấm "Tạo ngay 0đ" theo mẫu!)`);
    } finally {
      setAiCharBusy(false);
    }
  };

  const handleCopyAiPrompt = async () => {
    await navigator.clipboard.writeText(buildCharacterAiPrompt(promptText));
    showToast('Đã copy Prompt tạo nhân vật! Dán sang Gemini/ChatGPT rồi dán JSON về ô này.');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0b0e14] p-5">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Library list (3 cols) */}
        <div className="lg:col-span-3 bg-[#12161f] border border-slate-800 rounded-xl p-3 space-y-2 max-h-[82vh] overflow-y-auto">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="font-bold text-xs text-white">
              Thư viện Nhân vật ({allChars.length})
            </span>
            <button
              onClick={handleNewVariant}
              className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500 text-slate-950 font-bold text-[11px] cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Tạo mới
            </button>
          </div>
          {allChars.map((c) => {
            const active = editing.id === c.id;
            const isMascot = channelProfile?.mascotCharacterId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setEditing({ ...c })}
                className={`w-full text-left p-2 rounded-lg border text-xs cursor-pointer transition ${
                  active
                    ? 'bg-amber-500/15 border-amber-400'
                    : 'bg-[#0b0e14] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100 truncate">{c.name}</span>
                  {isMascot && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />}
                </div>
                <div className="text-[10px] text-slate-400 truncate">{c.role}</div>
              </button>
            );
          })}
        </div>

        {/* Center: Live Preview Stage (4 cols) */}
        <div className="lg:col-span-4 bg-[#12161f] border border-slate-800 rounded-xl p-4 flex flex-col items-center justify-between gap-3">
          <canvas
            ref={canvasRef}
            width={420}
            height={460}
            className="w-full max-w-[360px] rounded-xl border border-slate-700"
          />

          <div className="w-full grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="text-[10px] text-slate-400">Thử biểu cảm</label>
              <select
                value={previewEmotion}
                onChange={(e) => setPreviewEmotion(e.target.value as EmotionId)}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="neutral">Bình thường</option>
                <option value="happy">Vui vẻ</option>
                <option value="surprised">Ngạc nhiên (!)</option>
                <option value="thinking">Suy nghĩ (?)</option>
                <option value="angry">Tức giận</option>
                <option value="sad">Buồn</option>
                <option value="worried">Lo lắng</option>
                <option value="smug">Tự tin</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Thử động tác</label>
              <select
                value={previewAnim}
                onChange={(e) => setPreviewAnim(e.target.value as AnimationId)}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="talk">Nói chuyện (Lip-sync)</option>
                <option value="idle">Đứng yên</option>
                <option value="walk">Đi bộ</option>
                <option value="wave">Vẫy tay</option>
                <option value="point">Chỉ tay</option>
                <option value="celebrate">Ăn mừng</option>
                <option value="shock">Giật mình</option>
              </select>
            </div>
          </div>

          <div className="w-full flex gap-2">
            <button
              onClick={handleTestVoice}
              disabled={testingVoice}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              {testingVoice ? 'Đang tạo...' : 'Nghe thử giọng'}
            </button>
            <button
              onClick={() => {
                updateChannelProfile({ mascotCharacterId: editing.id });
                showToast(`Đã chọn "${editing.name}" làm Linh vật đại diện kênh!`);
              }}
              className="flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-semibold cursor-pointer"
            >
              <Star className="w-3.5 h-3.5" /> Đặt làm MC kênh
            </button>
          </div>
        </div>

        {/* Right: Prompt Builder + Parametric Rig Customizer (5 cols) */}
        <div className="lg:col-span-5 bg-[#12161f] border border-slate-800 rounded-xl p-4 space-y-3 text-xs max-h-[82vh] overflow-y-auto">
          {/* Standard Prompt Character Builder */}
          <div className="rounded-xl bg-[#0b0e14] border border-amber-500/30 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-amber-300 text-xs">
                <Sparkles className="w-4 h-4" />
                Tạo Nhân Vật Từ Prompt Chuẩn
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPromptText(exportCharacterToPrompt(editing))}
                  className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  title="Chuyển nhân vật đang chọn thành Prompt mẫu để chỉnh sửa"
                >
                  <FileText className="w-3 h-3 inline mr-0.5" /> Lấy từ mẫu đang mở
                </button>
                <button
                  type="button"
                  onClick={() => setPromptPanelOpen((v) => !v)}
                  className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                >
                  {promptPanelOpen ? 'Thu gọn' : 'Mở rộng'}
                </button>
              </div>
            </div>

            {promptPanelOpen && (
              <>
                <div className="flex flex-wrap gap-1">
                  {CHARACTER_PROMPT_EXAMPLES.map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => setPromptText(ex.prompt)}
                      className="px-2 py-0.5 rounded bg-slate-800/90 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400/50 text-[10px] text-slate-200 cursor-pointer"
                    >
                      Mẫu: {ex.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={6}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder={DEFAULT_CHARACTER_PROMPT_TEMPLATE}
                  className="w-full bg-[#12161f] border border-slate-700 focus:border-amber-400 rounded-lg p-2 text-[11px] text-slate-100 leading-relaxed focus:outline-none font-mono"
                />

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleApplyPromptInstant}
                    className="flex-1 min-w-[140px] flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                    title="Đọc Prompt chuẩn / JSON và dựng nhân vật ngay lập tức không tốn API"
                  >
                    <Wand2 className="w-3.5 h-3.5" /> Dựng nhân vật (0đ)
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyPromptAndSave}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 font-semibold text-[11px] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Dựng & Lưu
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateWithAi}
                    disabled={aiCharBusy}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-purple-200 font-semibold text-[11px] cursor-pointer disabled:opacity-50"
                    title="Gửi mô tả tự do lên Gemini/Claude/OpenAI (theo API Key đã cài)"
                  >
                    <Bot className="w-3.5 h-3.5" /> {aiCharBusy ? 'Đang tạo...' : 'Dùng AI'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyAiPrompt}
                    className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] cursor-pointer"
                    title="Copy prompt chuẩn gửi ChatGPT/Gemini miễn phí rồi dán JSON vào ô trên"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5 text-amber-400" /> Copy Prompt AI
                  </button>
                </div>
                <p className="text-[10px] text-slate-400">
                  Mẹo: Sửa trực tiếp các dòng trong mẫu trên rồi bấm <b>Dựng nhân vật (0đ)</b>, hoặc gõ mô tả tự do rồi bấm <b>Dùng AI</b> / <b>Copy Prompt AI</b>.
                </p>
              </>
            )}
          </div>

          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h2 className="font-bold text-sm text-white">Tùy Biến Nhân Vật Vẽ Bằng Code</h2>
            <button
              onClick={() => saveCharacterToLib(editing)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Lưu vào thư viện
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400">Tên nhân vật</label>
              <input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="text-slate-400">Vai trò</label>
              <input
                value={editing.role}
                onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400">Trang phục</label>
              <select
                value={editing.outfit}
                onChange={(e) => setEditing({ ...editing, outfit: e.target.value as OutfitId })}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="ao_ba_ba">Áo bà ba</option>
                <option value="long_bao">Long bào (Vua)</option>
                <option value="ao_quan">Áo quan triều đình</option>
                <option value="ao_giap">Áo giáp chiến binh</option>
                <option value="ao_dai_the">Áo dài the / Thầy đồ</option>
                <option value="vest">Áo Vest (MC / Tài chính)</option>
                <option value="blouse">Áo Blouse (Khoa học / Bác sĩ)</option>
                <option value="hoodie">Áo Hoodie (Tech)</option>
                <option value="toga">Áo Toga cổ đại</option>
                <option value="casual">Đồ thường ngày</option>
                <option value="robot_body">Thân Robot AI</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400">Mũ / Nón</label>
              <select
                value={editing.headwear}
                onChange={(e) =>
                  setEditing({ ...editing, headwear: e.target.value as HeadwearId })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="none">Không đội mũ</option>
                <option value="non_la">Nón lá</option>
                <option value="mu_vua">Mũ bình thiên (Vua)</option>
                <option value="mu_quan">Mũ cánh chuồn (Quan)</option>
                <option value="khan_xep">Khăn xếp</option>
                <option value="mu_linh">Mũ lính cổ</option>
                <option value="mu_tham_tu">Mũ thám tử</option>
                <option value="tai_nghe">Tai nghe Tech</option>
                <option value="vong_nguyet_que">Vòng nguyệt quế</option>
                <option value="mu_phi_hanh_gia">Mũ phi hành gia</option>
                <option value="mu_tuong">Mũ trụ tướng quân</option>
                <option value="mu_thanh">Mũ nhà Thanh</option>
                <option value="khan_vanh">Khăn vấn / khăn vành</option>
                <option value="mu_su_than">Mũ sứ thần</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400">Kiểu tóc</label>
              <select
                value={editing.hairStyle}
                onChange={(e) =>
                  setEditing({ ...editing, hairStyle: e.target.value as HairStyleId })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="short">Tóc ngắn gọn</option>
                <option value="side_part">Rẽ ngôi lịch lãm</option>
                <option value="bun_old">Búi tóc sau</option>
                <option value="long">Tóc dài</option>
                <option value="bob">Tóc ngắn ngang vai</option>
                <option value="spiky">Tóc dựng năng động</option>
                <option value="ponytail">Tóc đuôi ngựa</option>
                <option value="bald">Đầu trọc</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400">Râu & Phụ kiện</label>
              <select
                value={editing.beard}
                onChange={(e) => setEditing({ ...editing, beard: e.target.value as any })}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="none">Không râu</option>
                <option value="mustache">Ria mép</option>
                <option value="goatee">Râu chòm</option>
                <option value="full">Râu dài</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="text-[10px] text-slate-400">Màu da</label>
              <input
                type="color"
                value={editing.skinColor}
                onChange={(e) => setEditing({ ...editing, skinColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-[#0b0e14] border border-slate-700 cursor-pointer"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Màu tóc</label>
              <input
                type="color"
                value={editing.hairColor}
                onChange={(e) => setEditing({ ...editing, hairColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-[#0b0e14] border border-slate-700 cursor-pointer"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Màu áo</label>
              <input
                type="color"
                value={editing.outfitColor}
                onChange={(e) => setEditing({ ...editing, outfitColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-[#0b0e14] border border-slate-700 cursor-pointer"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Điểm nhấn</label>
              <input
                type="color"
                value={editing.outfitAccentColor}
                onChange={(e) => setEditing({ ...editing, outfitAccentColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-[#0b0e14] border border-slate-700 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.glasses}
                onChange={(e) => setEditing({ ...editing, glasses: e.target.checked })}
              />
              <span>Đeo kính</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.cheekBlush}
                onChange={(e) => setEditing({ ...editing, cheekBlush: e.target.checked })}
              />
              <span>Má hồng</span>
            </label>
          </div>

          {/* Vai trong truyện: phe & tên gọi khác (để Đạo diễn nhận ra trong lời kể) */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-400">Phe trong truyện</label>
              <select
                value={editing.side ?? ''}
                onChange={(e) => {
                  const v = e.target.value as CharacterSide | '';
                  const next = { ...editing };
                  if (v) next.side = v;
                  else delete next.side;
                  setEditing(next);
                }}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                <option value="">Tự nhận</option>
                <option value="ally">Phe ta (đứng trái)</option>
                <option value="enemy">Phe địch (đứng phải)</option>
                <option value="neutral">Trung lập</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Tên gọi khác (cách nhau dấu phẩy)</label>
              <input
                value={(editing.aliases ?? []).join(', ')}
                placeholder="vd: vua Quang Trung, Nguyễn Huệ"
                onChange={(e) => {
                  const list = e.target.value.split(',').map((x) => x.trimStart());
                  setEditing({ ...editing, aliases: list.some((x) => x.trim()) ? list : undefined });
                }}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              />
            </div>
          </div>

          {/* Tuổi & nét riêng trên mặt */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-400">Độ tuổi</label>
              <select
                value={editing.age ?? 'adult'}
                onChange={(e) => setEditing({ ...editing, age: e.target.value as CharacterAge })}
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
              >
                {AGES.map((a) => (
                  <option key={a} value={a}>
                    {AGE_LABELS[a]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Màu quần</label>
              <input
                type="color"
                value={editing.pantsColor ?? '#1f2937'}
                onChange={(e) => setEditing({ ...editing, pantsColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-[#0b0e14] border border-slate-700 cursor-pointer"
              />
            </div>
          </div>
          <div>
            <label className="text-[10px] text-slate-400">Nét riêng trên mặt (người già tự có nếp nhăn & quầng mắt)</label>
            <div className="mt-1 flex flex-wrap gap-1">
              {FACE_DETAILS.map((d) => {
                const on = editing.faceDetails?.includes(d) ?? false;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        faceDetails: on ? (editing.faceDetails ?? []).filter((x) => x !== d) : [...(editing.faceDetails ?? []), d],
                      })
                    }
                    className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${on ? 'border-amber-400 text-amber-300 bg-amber-400/10' : 'border-slate-700 text-slate-400'}`}
                  >
                    {FACE_DETAIL_LABELS[d]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Voice config */}
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="font-semibold text-purple-300">Giọng đọc cố định của nhân vật</div>
            <select
              value={editing.voiceId}
              onChange={(e) => setEditing({ ...editing, voiceId: e.target.value })}
              className="w-full bg-[#0b0e14] border border-slate-700 rounded px-2 py-1.5"
            >
              <VoiceOptions current={editing.voiceId} />
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-slate-400">
                  Tốc độ đọc: {editing.voiceRate.toFixed(2)}x
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={1.35}
                  step={0.05}
                  value={editing.voiceRate}
                  onChange={(e) => setEditing({ ...editing, voiceRate: Number(e.target.value) })}
                  className="w-full accent-purple-400"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400">
                  Cao độ (Pitch): {editing.voicePitch} Hz
                </label>
                <input
                  type="range"
                  min={-15}
                  max={15}
                  step={1}
                  value={editing.voicePitch}
                  onChange={(e) => setEditing({ ...editing, voicePitch: Number(e.target.value) })}
                  className="w-full accent-purple-400"
                />
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            Nhân vật vẽ bằng code đảm bảo giống nhau 100% ở mọi cảnh quay và mọi tập phim!
          </div>
        </div>
      </div>
    </div>
  );
};
