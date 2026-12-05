import React, { useEffect, useState } from 'react';
import { Check, Loader2, Settings, X } from 'lucide-react';
import type { AiProviderId, AiSettings } from '@shared/types';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';

export const SettingsModal: React.FC = () => {
  const { settingsModalOpen, setSettingsModalOpen, aiSettings, updateAiSettings, showToast } =
    useStudioStore();
  const [form, setForm] = useState<AiSettings | null>(aiSettings);
  const [testing, setTesting] = useState(false);
  const [testingTts, setTestingTts] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.5-pro',
  ]);

  useEffect(() => {
    if (aiSettings) setForm(aiSettings);
  }, [aiSettings, settingsModalOpen]);

  if (!settingsModalOpen || !form) return null;

  const handleSave = async () => {
    await updateAiSettings(form);
    setSettingsModalOpen(false);
    showToast('Đã lưu cấu hình API AI!');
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

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Settings className="w-4 h-4 text-amber-400" /> Cài Đặt Nguồn AI Viết Kịch Bản
          </div>
          <button
            onClick={() => setSettingsModalOpen(false)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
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
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {availableModels.slice(0, 10).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setForm({ ...form, geminiModel: m })}
                      className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                        form.geminiModel === m
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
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
                  ['edge', 'Edge TTS (miễn phí)', 'Không chính thức — chưa rõ được dùng thương mại'],
                  ['azure', 'Azure Speech', 'Cùng bộ giọng, có giấy phép thương mại ở gói trả phí'],
                ] as const
              ).map(([id, title, note]) => (
                <button
                  key={id}
                  onClick={() => setForm({ ...form, ttsProvider: id })}
                  className={`text-left rounded-lg border p-2.5 cursor-pointer ${
                    (form.ttsProvider ?? 'edge') === id ? 'border-amber-400 bg-amber-500/10' : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="font-semibold text-slate-100">{title}</div>
                  <div className="text-slate-400 mt-0.5 leading-snug">{note}</div>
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
                <p className="col-span-2 text-slate-500 leading-snug">
                  Tạo tài nguyên Speech trên portal.azure.com (gói Standard S0 để có quyền dùng thương mại), chép Key và Location vào đây.
                  Giọng đã tạo bằng Edge giữ nguyên; bấm "Tạo giọng" lại để đổi sang Azure.
                </p>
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
      </div>
    </div>
  );
};
