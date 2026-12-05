import React, { useEffect, useRef, useState } from 'react';
import { Circle, Loader2, Square, Upload, UserRound } from 'lucide-react';
import type { DialogueClip } from '@shared/types';
import { api } from '../../api/client';

type RecordResult = Awaited<ReturnType<typeof api.recordVoice>>;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]+,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Thu âm ngay trong trình duyệt hoặc tải file giọng lên cho 1 câu thoại. */
export const VoiceRecorder: React.FC<{
  dialogue: DialogueClip;
  onSaved: (res: RecordResult) => void;
  onError: (msg: string) => void;
}> = ({ dialogue, onSaved, onError }) => {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
      recRef.current?.stream.getTracks().forEach((t) => t.stop());
    },
    []
  );

  const upload = async (blob: Blob, ext: string) => {
    setBusy(true);
    try {
      const res = await api.recordVoice(await blobToBase64(blob), ext, dialogue.text);
      onSaved(res);
    } catch (err: any) {
      onError(err?.message || 'Không lưu được giọng.');
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return onError('Trình duyệt không hỗ trợ thu âm — hãy tải file giọng lên.');
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        void upload(blob, rec.mimeType.includes('ogg') ? 'ogg' : rec.mimeType.includes('mp4') ? 'm4a' : 'webm');
      };
      rec.start();
      recRef.current = rec;
      setElapsed(0);
      timer.current = window.setInterval(() => setElapsed((x) => x + 0.1), 100);
      setRecording(true);
    } catch {
      onError('Không mở được micro — hãy cho phép quyền micro trong trình duyệt.');
    }
  };

  const stop = () => {
    if (timer.current) window.clearInterval(timer.current);
    recRef.current?.stop();
    setRecording(false);
  };

  const recorded = dialogue.voiceSource === 'recorded' && dialogue.audioUrl;
  const stale = recorded && dialogue.recordedText !== undefined && dialogue.recordedText.trim() !== dialogue.text.trim();

  return (
    <div className="rounded-lg border border-slate-700 bg-[#0b0e14] p-2 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1">
          <UserRound className="w-3.5 h-3.5 text-emerald-400" /> Giọng của bạn
        </span>
        {recorded && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">đang dùng</span>}
      </div>
      {stale && (
        <div className="text-[11px] text-amber-300">Lời thoại đã sửa sau khi thu — hãy thu lại cho khớp.</div>
      )}
      <div className="flex gap-1.5">
        {recording ? (
          <button onClick={stop} className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer">
            <Square className="w-3 h-3" /> Dừng · {elapsed.toFixed(1)}s
          </button>
        ) : (
          <button
            onClick={start}
            disabled={busy}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Circle className="w-3 h-3 fill-current" />}
            {busy ? 'Đang xử lý…' : recorded ? 'Thu lại' : 'Thu âm'}
          </button>
        )}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy || recording}
          title="Tải file giọng (mp3, wav, m4a, ogg, webm)"
          className="px-2 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void upload(f, (f.name.split('.').pop() || 'mp3').toLowerCase());
          }}
        />
      </div>
      {recorded && <audio src={dialogue.audioUrl} controls className="w-full h-8" />}
      <p className="text-[10px] text-slate-500 leading-snug">
        Đọc đúng lời thoại phía trên. Máy tự cắt khoảng lặng, cân âm lượng và căn nhịp chữ để nhân vật mấp máy môi.
      </p>
    </div>
  );
};
