import React, { useEffect, useState } from 'react';
import { Check, HardDrive, Loader2, Settings, Trash2, X } from 'lucide-react';
import type { AiProviderId, AiSettings } from '@shared/types';
import { useStudioStore } from '../../store/useStudioStore';
import { api, type StorageStats } from '../../api/client';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Ước lượng model vẽ giỏi hơn: đời mới hơn, Pro > Flash > Flash-Lite; Gemma đứng sau */
function artModelRank(id: string): number {
  const low = id.toLowerCase();
  if (!low.startsWith('gemini')) return 0;
  const v = Number(low.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? (low.includes('latest') ? 3 : 2));
  let score = v * 10;
  if (low.includes('pro')) score += 6;
  else if (low.includes('flash-lite')) score -= 4;
  if (low.includes('preview')) score -= 0.5;
  return score;
}

export const SettingsModal: React.FC = () => {
  const { settingsModalOpen, setSettingsModalOpen, aiSettings, updateAiSettings, showToast } =
    useStudioStore();
  const [tab, setTab] = useState<'ai' | 'storage'>('ai');
  const [form, setForm] = useState<AiSettings | null>(aiSettings);
  const [testing, setTesting] = useState(false);
  const [testingTts, setTestingTts] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3.5-flash',
    'gemini-3.5-pro',
  ]);
  const [modelLabels, setModelLabels] = useState<Record<string, string>>({});
  const [probing, setProbing] = useState(false);
  const [probeResults, setProbeResults] = useState<
    Record<string, { status: 'ok' | 'quota' | 'no_quota' | 'error'; message?: string }>
  >({});
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [cleaning, setCleaning] = useState(false);

  useEffect(() => {
    if (aiSettings) setForm(aiSettings);
    if (settingsModalOpen) {
      api.getStorageStats().then((r) => setStorageStats(r.stats)).catch(() => {});
    }
  }, [aiSettings, settingsModalOpen]);

  // Mở Cài đặt mà đã có key Gemini → tự lấy danh sách model của key (không báo gì nếu lỗi)
  const hasGeminiKey = Boolean(aiSettings?.geminiApiKey);
  useEffect(() => {
    if (!settingsModalOpen || !hasGeminiKey) return;
    api
      .listGeminiModels(aiSettings!.geminiApiKey)
      .then((res) => {
        if (res.models.length > 0) {
          setAvailableModels(res.models);
          setModelLabels(res.labels ?? {});
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsModalOpen, hasGeminiKey]);

  if (!settingsModalOpen || !form) return null;

  const handleSave = async () => {
    await updateAiSettings(form);
    setSettingsModalOpen(false);
    showToast('Đã lưu cấu hình AI & Giọng đọc!');
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await api.testAi(form);
      if (res.ok) showToast(`Kết nối thành công! AI phản hồi: ${res.reply}`);
    } catch (err: any) {
      showToast(`Kết nối thất bại: ${err.message}`);
    } finally {
      setTesting(false);
    }
  };

  const handleLoadModels = async () => {
    if (!form) return;
    setLoadingModels(true);
    try {
      const res = await api.listGeminiModels(form.geminiApiKey);
      if (res.models.length > 0) {
        setAvailableModels(res.models);
        setModelLabels(res.labels ?? {});
        if (!res.models.includes(form.geminiModel)) {
          const preferred =
            res.models.find((m) => m.includes('flash-lite')) ||
            res.models.find((m) => m.includes('flash')) ||
            res.models[0];
          setForm({ ...form, geminiModel: preferred });
        }
        showToast(`Tìm thấy ${res.models.length} model khả dụng cho API Key của bạn!`);
      } else {
        showToast('Không tìm thấy model generateContent nào cho key này.');
      }
    } catch (err: any) {
      showToast(`Lỗi tải model: ${err.message}`);
    } finally {
      setLoadingModels(false);
    }
  };

  const pool = form.geminiModelPool ?? [];
  // Model đã chọn xoay vòng luôn hiện, kể cả khi chưa tải danh sách
  const shownModels = [...new Set([...availableModels, ...pool])];
  const togglePool = (m: string) => {
    const next = pool.includes(m) ? pool.filter((x) => x !== m) : [...pool, m];
    setForm({ ...form, geminiModelPool: next });
  };

  const handleProbeModels = async () => {
    if (!form) return;
    setProbing(true);
    try {
      const res = await api.probeGeminiModels(form.geminiApiKey, shownModels);
      setProbeResults(res.results);
      // Model gọi được (ok) hoặc chỉ tạm hết lượt (quota) → đưa vào danh sách xoay vòng
      const usable = shownModels.filter((m) => {
        const st = res.results[m]?.status;
        return st === 'ok' || st === 'quota';
      });
      const okCount = usable.filter((m) => res.results[m]?.status === 'ok').length;
      // Chưa chọn model vẽ → gợi ý model gọi được có khả năng vẽ tốt nhất
      const okModels = shownModels.filter((m) => res.results[m]?.status === 'ok');
      const bestArt = [...okModels].sort((a, b) => artModelRank(b) - artModelRank(a))[0];
      const artStillOk = form.geminiArtModel && res.results[form.geminiArtModel]?.status !== 'no_quota';
      setForm({ ...form, geminiModelPool: usable, geminiArtModel: artStillOk ? form.geminiArtModel : bestArt || '' });
      showToast(
        `Gọi được ${okCount}/${shownModels.length} model (${usable.length - okCount} model đang tạm hết lượt). Đã đưa ${usable.length} model vào danh sách xoay vòng — nhớ bấm Lưu.`
      );
    } catch (err: any) {
      showToast(`Lỗi kiểm tra model: ${err.message}`);
    } finally {
      setProbing(false);
    }
  };

  const probeBadge = (m: string) => {
    const r = probeResults[m];
    if (!r) return null;
    const map = {
      ok: ['Gọi được', 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40'],
      quota: ['Tạm hết lượt', 'text-amber-300 bg-amber-500/10 border-amber-500/40'],
      no_quota: ['Không có lượt free', 'text-rose-300 bg-rose-500/10 border-rose-500/40'],
      error: ['Lỗi', 'text-rose-300 bg-rose-500/10 border-rose-500/40'],
    } as const;
    const [text, cls] = map[r.status];
    return (
      <span title={r.message} className={`px-1.5 rounded border text-[9px] shrink-0 ${cls}`}>
        {text}
      </span>
    );
  };

  const handleClean = async (opts: { cleanExports?: boolean; cleanOrphanTts?: boolean }) => {
    setCleaning(true);
    try {
      const res = await api.cleanStorage({ ...opts, keepLatestExports: 5 });
      setStorageStats(res.stats);
      showToast(`Đã dọn ${res.deletedCount} tệp (${formatBytes(res.freedBytes)})!`);
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setCleaning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Settings className="w-4 h-4 text-amber-400" /> Cài Đặt Hệ Thống
          </div>
          <button
            onClick={() => setSettingsModalOpen(false)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-slate-800 bg-[#0b0e14]">
          <button
            onClick={() => setTab('ai')}
            className={`py-2.5 font-semibold border-b-2 cursor-pointer ${
              tab === 'ai' ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            AI & Giọng đọc
          </button>
          <button
            onClick={() => setTab('storage')}
            className={`py-2.5 font-semibold border-b-2 flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'storage' ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" /> Bộ nhớ & Dọn dẹp
          </button>
        </div>

        {tab === 'storage' ? (
          <div className="p-5 space-y-3 overflow-y-auto">
            {storageStats ? (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
                    <div className="text-slate-400">Dự án phim</div>
                    <div className="text-base font-bold text-white mt-0.5">{storageStats.projects.files} tệp</div>
                    <div className="text-[11px] text-slate-500">{formatBytes(storageStats.projects.bytes)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
                    <div className="text-slate-400">Video đã xuất (exports)</div>
                    <div className="text-base font-bold text-white mt-0.5">{storageStats.exports.files} tệp</div>
                    <div className="text-[11px] text-slate-500">{formatBytes(storageStats.exports.bytes)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
                    <div className="text-slate-400">Cache giọng đọc</div>
                    <div className="text-base font-bold text-white mt-0.5">{storageStats.ttsCache.files} tệp</div>
                    <div className="text-[11px] text-slate-500">
                      {formatBytes(storageStats.ttsCache.bytes)} ({storageStats.ttsOrphan.files} tệp thừa ·{' '}
                      {formatBytes(storageStats.ttsOrphan.bytes)})
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
                    <div className="text-slate-400">Nhạc nền riêng</div>
                    <div className="text-base font-bold text-white mt-0.5">{storageStats.bgm.files} tệp</div>
                    <div className="text-[11px] text-slate-500">{formatBytes(storageStats.bgm.bytes)}</div>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    disabled={cleaning || storageStats.exports.files <= 5}
                    onClick={() => handleClean({ cleanExports: true })}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    Dọn file xuất cũ (giữ lại 5 bản mới nhất)
                  </button>
                  <button
                    disabled={cleaning || storageStats.ttsOrphan.files === 0}
                    onClick={() => handleClean({ cleanOrphanTts: true })}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-amber-400" />
                    Dọn {storageStats.ttsOrphan.files} tệp giọng đọc không còn dùng ({formatBytes(storageStats.ttsOrphan.bytes)})
                  </button>
                </div>
              </>
            ) : (
              <div className="py-8 text-center text-slate-400">Đang thống kê dung lượng...</div>
            )}
          </div>
        ) : (
          <div className="p-5 space-y-4 overflow-y-auto">
            <div>
              <label className="text-slate-400">Nhà cung cấp AI đang dùng</label>
              <select
                value={form.activeProvider}
                onChange={(e) =>
                  setForm({ ...form, activeProvider: e.target.value as AiProviderId })
                }
                className="mt-1 w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              >
                <option value="gemini">Google Gemini (Hỗ trợ Google Search tra nguồn miễn phí)</option>
                <option value="claude">Anthropic Claude</option>
                <option value="openai">OpenAI / DeepSeek / Groq / Ollama Local</option>
              </select>
            </div>

            {form.activeProvider === 'gemini' && (
              <div className="space-y-3 p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
                <div>
                  <label className="text-slate-400">Gemini API Key</label>
                  <input
                    type="password"
                    value={form.geminiApiKey}
                    onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
                    placeholder="AIza..."
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-slate-400">Model</label>
                    <button
                      type="button"
                      onClick={handleLoadModels}
                      disabled={loadingModels}
                      className="text-[11px] text-sky-400 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {loadingModels ? 'Đang tải...' : '↻ Tải model từ API Key'}
                    </button>
                  </div>
                  <input
                    value={form.geminiModel}
                    onChange={(e) => setForm({ ...form, geminiModel: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    Model chính được thử trước. Khi nó hết hạn mức / quá tải, app tự chuyển lần lượt sang các model
                    được tích “Xoay vòng” bên dưới (model vừa hết lượt sẽ được bỏ qua một lúc).
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-400">
                      Danh sách xoay vòng ({pool.length} model{pool.length === 0 ? ' — đang dùng dự phòng mặc định' : ''})
                    </label>
                    <button
                      type="button"
                      onClick={handleProbeModels}
                      disabled={probing || loadingModels}
                      title="Gọi thử mỗi model 1 lần (tốn 1 lượt/model) để biết model nào key của bạn dùng được"
                      className="text-[11px] text-emerald-400 hover:underline cursor-pointer disabled:opacity-50 flex items-center gap-1"
                    >
                      {probing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                      {probing ? 'Đang gọi thử...' : 'Kiểm tra model gọi được'}
                    </button>
                  </div>
                  <div className="mt-1 max-h-52 overflow-y-auto rounded border border-slate-800 divide-y divide-slate-800/70">
                    {shownModels.map((m) => (
                      <div key={m} className="flex items-center gap-2 px-2 py-1 hover:bg-slate-900/60">
                        <input
                          type="checkbox"
                          checked={pool.includes(m)}
                          onChange={() => togglePool(m)}
                          title="Xoay vòng"
                          className="cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, geminiModel: m })}
                          title="Đặt làm model chính"
                          className={`flex-1 min-w-0 text-left truncate cursor-pointer ${
                            form.geminiModel === m ? 'text-amber-300 font-semibold' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {m}
                          {modelLabels[m] && <span className="text-slate-500 font-normal"> · {modelLabels[m]}</span>}
                          {form.geminiModel === m && <span className="text-[9px] text-amber-400"> (chính)</span>}
                        </button>
                        {probeBadge(m)}
                      </div>
                    ))}
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    Bấm “Tải model từ API Key” để lấy đủ model của key, rồi “Kiểm tra model gọi được” để tự tích các
                    model dùng được. Bấm vào tên để đặt làm model chính.
                  </p>
                </div>
                <div>
                  <label className="text-slate-400">Model vẽ nhân vật & bối cảnh</label>
                  <select
                    value={form.geminiArtModel ?? ''}
                    onChange={(e) => setForm({ ...form, geminiArtModel: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  >
                    <option value="">(Dùng model chính: {form.geminiModel})</option>
                    {[...shownModels]
                      .sort((a, b) => artModelRank(b) - artModelRank(a))
                      .map((m) => (
                        <option key={m} value={m}>
                          {modelLabels[m] ? `${modelLabels[m]} — ${m}` : m}
                          {probeResults[m]?.status === 'ok' ? ' ✓' : ''}
                        </option>
                      ))}
                  </select>
                  <p className="mt-1 text-[10px] text-slate-500">
                    Vẽ nhân vật/bối cảnh chỉ tốn vài lượt mỗi phim nên dùng model mạnh nhất còn lượt (đời mới, Pro hoặc
                    Flash; tránh Flash-Lite). Lời kể, góc máy… vẫn dùng model chính để tiết kiệm lượt.
                  </p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.geminiUseSearch}
                    onChange={(e) => setForm({ ...form, geminiUseSearch: e.target.checked })}
                  />
                  <span>Bật Google Search Grounding (tự tra cứu & lưu link nguồn thật)</span>
                </label>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Mẹo Free Tier: Nếu Google báo hết quota ở model mới, hãy bấm chọn{' '}
                  <b className="text-slate-200">gemini-flash-lite-latest</b> hoặc{' '}
                  <b className="text-slate-200">gemma-4-31b-it</b> (hoặc dùng chế độ{' '}
                  <b className="text-emerald-300">Copy Prompt / Dán JSON 0đ</b> trong tab Tạo phim).
                </p>
              </div>
            )}

            {form.activeProvider === 'claude' && (
              <div className="space-y-3 p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
                <div>
                  <label className="text-slate-400">Claude API Key</label>
                  <input
                    type="password"
                    value={form.claudeApiKey}
                    onChange={(e) => setForm({ ...form, claudeApiKey: e.target.value })}
                    placeholder="sk-ant-..."
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-slate-400">Model</label>
                  <input
                    value={form.claudeModel}
                    onChange={(e) => setForm({ ...form, claudeModel: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                </div>
              </div>
            )}

            {form.activeProvider === 'openai' && (
              <div className="space-y-3 p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
                <div>
                  <label className="text-slate-400">API Key (để trống nếu dùng Ollama local)</label>
                  <input
                    type="password"
                    value={form.openaiApiKey}
                    onChange={(e) => setForm({ ...form, openaiApiKey: e.target.value })}
                    placeholder="sk-..."
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-slate-400">Base URL</label>
                  <input
                    value={form.openaiBaseUrl}
                    onChange={(e) => setForm({ ...form, openaiBaseUrl: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-slate-400">Model</label>
                  <input
                    value={form.openaiModel}
                    onChange={(e) => setForm({ ...form, openaiModel: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                </div>
              </div>
            )}

            <div className="space-y-3 p-3 rounded-xl bg-[#0b0e14] border border-slate-800">
              <div className="font-semibold text-slate-200">Giọng đọc máy</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['edge', 'Edge TTS (miễn phí)', 'Song song 4 luồng, nhanh & không tốn phí'],
                    ['azure', 'Azure Speech', 'Giấy phép thương mại (Standard S0)'],
                    ['openai', 'OpenAI TTS', 'Dùng khóa OpenAI để đọc mượt'],
                    ['elevenlabs', 'ElevenLabs', 'Giọng biểu cảm tự nhiên cao cấp'],
                  ] as const
                ).map(([id, title, note]) => (
                  <button
                    key={id}
                    onClick={() => setForm({ ...form, ttsProvider: id })}
                    className={`text-left rounded-lg border p-2 cursor-pointer ${
                      (form.ttsProvider ?? 'edge') === id ? 'border-amber-400 bg-amber-500/10' : 'border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <div className="font-semibold text-slate-100">{title}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{note}</div>
                  </button>
                ))}
              </div>

              {form.ttsProvider === 'azure' && (
                <div className="grid grid-cols-[1fr_140px] gap-2">
                  <div>
                    <label className="text-slate-400">Azure Speech Key</label>
                    <input
                      type="password"
                      value={form.azureSpeechKey ?? ''}
                      onChange={(e) => setForm({ ...form, azureSpeechKey: e.target.value })}
                      className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">Vùng (region)</label>
                    <input
                      value={form.azureSpeechRegion ?? 'southeastasia'}
                      onChange={(e) => setForm({ ...form, azureSpeechRegion: e.target.value })}
                      className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                    />
                  </div>
                  <button
                    onClick={async () => {
                      setTestingTts(true);
                      try {
                        await api.testTts({ azureSpeechKey: form.azureSpeechKey, azureSpeechRegion: form.azureSpeechRegion });
                        showToast('Azure Speech hoạt động — nhớ bấm Lưu cài đặt.');
                      } catch (err: any) {
                        showToast(err.message);
                      } finally {
                        setTestingTts(false);
                      }
                    }}
                    disabled={testingTts}
                    className="col-span-2 flex items-center justify-center gap-1.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    {testingTts && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Thử giọng Azure
                  </button>
                </div>
              )}

              {form.ttsProvider === 'openai' && (
                <div>
                  <label className="text-slate-400">Giọng OpenAI (alloy, echo, fable, onyx, nova, shimmer)</label>
                  <input
                    value={form.openaiTtsVoice ?? 'alloy'}
                    onChange={(e) => setForm({ ...form, openaiTtsVoice: e.target.value })}
                    className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                  />
                </div>
              )}

              {form.ttsProvider === 'elevenlabs' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400">ElevenLabs API Key</label>
                    <input
                      type="password"
                      value={form.elevenlabsApiKey ?? ''}
                      onChange={(e) => setForm({ ...form, elevenlabsApiKey: e.target.value })}
                      className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">Voice ID</label>
                    <input
                      value={form.elevenlabsVoiceId ?? 'EXAVITQu4vr4xnSDxMaL'}
                      onChange={(e) => setForm({ ...form, elevenlabsVoiceId: e.target.value })}
                      className="mt-1 w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={handleTest}
                disabled={testing}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Kiểm tra kết nối
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setSettingsModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  onClick={handleSave}
                  className="flex items-center gap-1 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Lưu cài đặt
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
