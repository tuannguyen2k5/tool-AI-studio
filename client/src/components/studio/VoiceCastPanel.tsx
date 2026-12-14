import React, { useMemo, useState } from 'react';
import { Loader2, Volume2 } from 'lucide-react';
import { castProjectVoices, OPENAI_VOICES, speakingCharacters, type VoiceProfile } from '@shared/audio/voiceCasting';
import { findNarratorId } from '@shared/director/storyCast';
import { voiceLabel } from '@shared/audio/voices';
import { useStudioStore } from '../../store/useStudioStore';
import { VoiceOptions } from '../common/VoiceOptions';
import { api } from '../../api/client';

/**
 * Phân vai giọng: người dẫn chuyện một giọng, mỗi nhân vật có lời thoại một giọng riêng.
 * App tự tách giọng các nhân vật trùng nhau; ở đây xem, nghe thử và chỉnh giọng gốc từng người.
 */
export const VoiceCastPanel: React.FC = () => {
  const project = useStudioStore((s) => s.project);
  const mutateProject = useStudioStore((s) => s.mutateProject);
  const aiSettings = useStudioStore((s) => s.aiSettings);
  const showToast = useStudioStore((s) => s.showToast);
  const [playing, setPlaying] = useState<string | null>(null);

  const provider = aiSettings?.ttsProvider ?? 'edge';
  const cast = useMemo(
    () => (project ? castProjectVoices(project, { provider, openaiNarratorVoice: aiSettings?.openaiTtsVoice }) : {}),
    [project, provider, aiSettings?.openaiTtsVoice]
  );
  if (!project) return null;
  const narratorId = findNarratorId(project);
  const speakers = speakingCharacters(project, narratorId);

  const sampleLine = (charId: string) => {
    for (const sc of project.scenes)
      for (const d of sc.dialogues) if (d.characterId === charId && d.text.trim()) return d.text.trim().slice(0, 140);
    return 'Xin chào, đây là giọng của tôi.';
  };

  const play = async (key: string, prof: VoiceProfile, charId: string) => {
    setPlaying(key);
    try {
      const res = await api.synthesizeText({ text: sampleLine(charId), voiceId: prof.voiceId, rate: prof.rate, pitch: prof.pitch });
      await new Audio(res.audioUrl).play();
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setPlaying(null);
    }
  };

  const describe = (p: VoiceProfile) =>
    provider === 'openai'
      ? `OpenAI: ${p.voiceId}`
      : `${voiceLabel(p.voiceId).split(' (')[0]} · cao độ ${p.pitch > 0 ? '+' : ''}${p.pitch} · nhịp ${p.rate.toFixed(2)}`;

  const row = (key: string, name: string, prof: VoiceProfile | undefined, charId: string, editable: boolean) => {
    if (!prof) return null;
    const def = project.characters.find((c) => c.id === charId);
    return (
      <div key={key} className="p-2 rounded-lg bg-[#0b0e14] border border-slate-800 space-y-1">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold text-slate-200 truncate">{name}</div>
            <div className="text-[10px] text-slate-500 truncate">{describe(prof)}</div>
          </div>
          <button
            type="button"
            onClick={() => play(key, prof, charId)}
            disabled={playing !== null}
            title="Nghe thử bằng câu thoại đầu tiên"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer disabled:opacity-40"
          >
            {playing === key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
        {editable && def && provider !== 'openai' && (
          <div className="grid grid-cols-[1fr_auto] gap-1.5 items-center">
            <select
              value={def.voiceId}
              onChange={(e) =>
                mutateProject((d) => {
                  const c = d.characters.find((x) => x.id === charId);
                  if (c) c.voiceId = e.target.value;
                })
              }
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px]"
            >
              <VoiceOptions current={def.voiceId} />
            </select>
            <input
              type="number"
              min={-20}
              max={20}
              step={2}
              value={def.voicePitch ?? 0}
              title="Cao độ gốc (Hz). App sẽ tự xê dịch nếu trùng giọng người khác."
              onChange={(e) =>
                mutateProject((d) => {
                  const c = d.characters.find((x) => x.id === charId);
                  if (c) c.voicePitch = Math.max(-20, Math.min(20, Number(e.target.value) || 0));
                })
              }
              className="w-14 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px]"
            />
          </div>
        )}
        {editable && def && provider === 'openai' && (
          <select
            value={prof.voiceId}
            onChange={(e) =>
              mutateProject((d) => {
                const c = d.characters.find((x) => x.id === charId);
                if (c) c.voiceId = e.target.value;
              })
            }
            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px]"
          >
            <optgroup label="Nam">
              {OPENAI_VOICES.male.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </optgroup>
            <optgroup label="Nữ">
              {OPENAI_VOICES.female.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </optgroup>
          </select>
        )}
      </div>
    );
  };

  const narratorName =
    narratorId === 'narrator' ? 'Người dẫn chuyện' : `Người dẫn: ${project.characters.find((c) => c.id === narratorId)?.name ?? ''}`;

  return (
    <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
      <label className="text-[11px] text-slate-400">Phân vai giọng ({speakers.length} nhân vật có lời thoại)</label>
      {row('narrator', narratorName, cast.narrator, narratorId, false)}
      {speakers.map((c) => row(c.id, c.name, cast[c.id], c.id, true))}
      {speakers.length === 0 && (
        <p className="text-[10px] text-slate-500">
          Chưa có nhân vật nào nói trực tiếp. Lời thoại gán cho nhân vật (không phải người dẫn) sẽ tự có giọng riêng.
        </p>
      )}
      {provider === 'edge' && (
        <label className="flex items-start gap-1.5 text-[10px] text-slate-400 cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={project.voiceCast?.multilingual === true}
            onChange={(e) =>
              mutateProject((d) => {
                d.voiceCast = { ...(d.voiceCast ?? {}), multilingual: e.target.checked };
              })
            }
          />
          <span>
            Nhiều nhân vật cùng giới: mượn thêm giọng đa ngôn ngữ (khác hẳn nhau nhưng đọc tiếng Việt hơi lơ lớ). Edge chỉ
            có 2 giọng Việt nên app tách bằng cao độ và nhịp.
          </span>
        </label>
      )}
      <p className="text-[10px] text-slate-500">Đổi giọng xong bấm “Tạo giọng đọc” lại cho cả phim để áp dụng.</p>
    </div>
  );
};
