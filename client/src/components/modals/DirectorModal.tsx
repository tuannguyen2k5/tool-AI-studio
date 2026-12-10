import React, { useEffect, useMemo, useState } from 'react';
import { Bot, Clapperboard, Copy, Eraser, Loader2, MessagesSquare, Sparkles, X } from 'lucide-react';
import { buildDramatizePrompt, dramatizedCount, removeDramatization } from '@shared/director/dramatize';
import type { AiShotPlan, CaptionStyle, DirectorIntensity, MovieProject, StagingMode } from '@shared/types';
import { findNarratorId, resolveStagingMode, STAGING_LABELS } from '@shared/director/storyCast';
import { isHostCharacter } from '@shared/engine/renderFrame';
import {
  clearDirection,
  directProject,
  INTENSITY_LABELS,
  type DirectorReport,
} from '@shared/director/autoDirector';
import { analyzeProject, BEAT_LABELS } from '@shared/director/scriptAnalyzer';
import { applyShotPlanToAnalysis, buildShotPlanPrompt } from '@shared/director/aiShotPlan';
import { CAPTION_STYLE_CATALOG, getCaptionStyleMeta } from '@shared/engine/captions';
import { api } from '../../api/client';
import { useStudioStore } from '../../store/useStudioStore';

const CAMERA_LABELS: Record<string, string> = {
  wide: 'toàn',
  medium: 'trung',
  close: 'cận',
  push: 'đẩy máy',
  prop: 'đạo cụ',
  two: '2 người',
};

const BEAT_COLORS: Record<string, string> = {
  hook: 'bg-amber-500/20 text-amber-200',
  question: 'bg-sky-500/20 text-sky-200',
  number: 'bg-yellow-500/20 text-yellow-200',
  list: 'bg-emerald-500/20 text-emerald-200',
  contrast: 'bg-violet-500/20 text-violet-200',
  reveal: 'bg-pink-500/20 text-pink-200',
  warning: 'bg-rose-500/20 text-rose-200',
  positive: 'bg-lime-500/20 text-lime-200',
  negative: 'bg-slate-500/30 text-slate-200',
  cta: 'bg-orange-500/20 text-orange-200',
  explain: 'bg-slate-700/40 text-slate-300',
};

export const DirectorModal: React.FC = () => {
  const { directorModalOpen, setDirectorModalOpen, project, setProject, showToast } = useStudioStore();
  const defaultIntensity: DirectorIntensity =
    project.director?.intensity ?? (project.aspectRatio === '9:16' ? 'energetic' : 'balanced');
  const [intensity, setIntensity] = useState<DirectorIntensity | null>(null);
  const [report, setReport] = useState<DirectorReport | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [freeMode, setFreeMode] = useState(false);
  const [pasted, setPasted] = useState('');
  const chosen = intensity ?? defaultIntensity;
  const [staging, setStaging] = useState<StagingMode | null>(null);
  const [dramaBusy, setDramaBusy] = useState(false);
  const [dramaFree, setDramaFree] = useState(false);
  const [dramaPasted, setDramaPasted] = useState('');
  const chosenStaging = staging ?? resolveStagingMode(project);
  /** Ghi cách dàn dựng đã chọn vào dự án trước khi dựng */
  const withStaging = (p: MovieProject): MovieProject => ({
    ...p,
    director: { ...(p.director ?? { enabled: true, intensity: chosen }), staging: chosenStaging },
  });
  const aiPlan = project.director?.aiPlan;
  const caption: CaptionStyle = project.captionStyle ?? 'classic';

  const analysis = useMemo(
    () => {
      if (!directorModalOpen) return [];
      const list = analyzeProject(project);
      for (const a of list) applyShotPlanToAnalysis(a, project.director?.aiPlan);
      return list;
    },
    [directorModalOpen, project]
  );

  useEffect(() => {
    if (!directorModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDirectorModalOpen(false);
        setReport(null);
        setIntensity(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [directorModalOpen, setDirectorModalOpen]);

  if (!directorModalOpen) return null;

  const hasTts = project.scenes.some((s) => s.dialogues.some((d) => d.wordTimings && d.wordTimings.length > 0));
  const directedAt = project.director?.enabled && project.director.lastRunAt;

  const handleRun = () => {
    const res = directProject(withStaging(project), { intensity: chosen });
    setProject(res.project, true);
    setReport(res.report);
    showToast(`Đạo diễn đã dựng ${res.report.totalShots} góc máy cho ${res.project.scenes.length} cảnh!`);
  };

  const runWithPlan = (plan: AiShotPlan, beats: number) => {
    const withPlan: MovieProject = withStaging({
      ...project,
      director: { ...(project.director ?? { enabled: true, intensity: chosen }), aiPlan: plan },
    });
    const res = directProject(withPlan, { intensity: chosen });
    setProject(res.project, true);
    setReport(res.report);
    showToast(`AI đã lập phân cảnh cho ${beats} câu · dựng ${res.report.totalShots} góc máy.`);
  };

  const handleAiPlan = async () => {
    if (freeMode && !pasted.trim()) {
      showToast('Hãy dán JSON AI trả về vào ô bên dưới.');
      return;
    }
    setAiBusy(true);
    try {
      const { plan, beats } = await api.generateShotPlan(withStaging(project), freeMode ? pasted : undefined);
      runWithPlan(plan, beats);
      setPasted('');
    } catch (err: any) {
      showToast(err?.message || 'AI lập phân cảnh thất bại.');
    } finally {
      setAiBusy(false);
    }
  };

  /** Kịch hóa xong thì dựng lại ngay để nhân vật diễn theo lời đối đáp mới */
  const applyDrama = (next: MovieProject, msg: string) => {
    const res = directProject(withStaging(next), { intensity: chosen });
    setProject(res.project, true);
    setReport(res.report);
    showToast(msg);
  };

  const handleDramatize = async () => {
    if (dramaFree && !dramaPasted.trim()) {
      showToast('Hãy dán JSON AI trả về vào ô bên dưới.');
      return;
    }
    setDramaBusy(true);
    try {
      const r = await api.dramatize(withStaging(project), dramaFree ? dramaPasted : undefined);
      if (r.lines === 0) {
        showToast(`AI chưa đưa được đối đáp nào hợp lệ${r.rejected ? ` (loại ${r.rejected} câu có dữ kiện lạ / sai nhân vật)` : ''}.`);
        return;
      }
      applyDrama(
        r.project,
        `Đã chèn ${r.lines} lượt đối đáp ở ${r.exchanges} chỗ${r.rejected ? ` (loại ${r.rejected} câu)` : ''} — hãy tạo lại giọng đọc để nghe.`
      );
      setDramaPasted('');
    } catch (err: any) {
      showToast(err?.message || 'Kịch hóa thất bại.');
    } finally {
      setDramaBusy(false);
    }
  };

  const copyDramaPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildDramatizePrompt(withStaging(project)));
      showToast('Đã chép lệnh kịch hóa — dán vào ChatGPT/Gemini/Claude rồi dán JSON trả về vào ô bên dưới.');
    } catch {
      showToast('Không chép được vào bộ nhớ tạm.');
    }
  };

  const copyPlanPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildShotPlanPrompt(withStaging(project)));
      showToast('Đã chép lệnh — dán vào ChatGPT/Gemini/Claude rồi dán JSON trả về vào ô bên dưới.');
    } catch {
      showToast('Không chép được vào bộ nhớ tạm.');
    }
  };

  const dropAiPlan = () => {
    if (!project.director) return;
    const { aiPlan: _drop, ...rest } = project.director;
    const res = directProject({ ...project, director: rest }, { intensity: chosen });
    setProject(res.project, true);
    setReport(res.report);
    showToast('Đã bỏ phân cảnh AI, dựng lại theo quy tắc.');
  };

  const handleClear = () => {
    setProject(clearDirection(project), true);
    setReport(null);
    showToast('Đã gỡ phần dàn dựng tự động (giữ nguyên nội dung bạn tự thêm).');
  };

  const close = () => {
    setDirectorModalOpen(false);
    setReport(null);
    setIntensity(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#12161f] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-violet-400" /> Đạo diễn tự động
          </div>
          <button onClick={close} aria-label="Đóng" className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <p className="text-slate-400 leading-relaxed">
            Đạo diễn đọc từng câu thoại, nhận ra <b className="text-slate-200">câu hỏi, con số, năm, ý liệt kê, cú lật,
            cảnh báo, lời kêu gọi</b>… rồi tự chia góc máy (toàn – trung – cận – đẩy máy – giật máy), cho nhân vật đi vào
            và diễn theo nội dung, bật đạo cụ & chữ nhấn kèm tiếng động đúng lúc, chọn chuyển cảnh theo mạch truyện.
            Những gì bạn tự thêm, sửa hay xóa đều được giữ nguyên khi dựng lại.
            {!hasTts && (
              <span className="block mt-1.5 text-amber-300">
                Mẹo: tạo giọng đọc trước (hoặc cứ dựng bây giờ) — sau khi có giọng, đạo diễn tự dựng lại khớp từng chữ.
              </span>
            )}
          </p>

          <div>
            <div className="font-semibold text-slate-200 mb-2">Cách dàn dựng</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(STAGING_LABELS) as StagingMode[]).map((id) => (
                <button
                  key={id}
                  onClick={() => setStaging(id)}
                  className={`text-left rounded-xl border p-3 cursor-pointer transition ${
                    chosenStaging === id
                      ? 'border-violet-400 bg-violet-500/10'
                      : 'border-slate-700 bg-[#0b0e14] hover:border-slate-500'
                  }`}
                >
                  <div className="font-bold text-slate-100">{STAGING_LABELS[id].title}</div>
                  <div className="text-slate-400 mt-0.5 leading-snug">{STAGING_LABELS[id].text}</div>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={project.depthMode !== 'flat'}
              onChange={(e) => setProject({ ...project, depthMode: e.target.checked ? '2.5d' : 'flat' }, true)}
            />
            <span>
              <span className="font-semibold text-slate-200">Hình 2.5D</span>
              <span className="block text-slate-400">
                Nhân vật xoay 3/4, quay đầu nhìn người đang nói; khi máy đẩy vào, nền trôi chậm hơn nhân vật nên có chiều sâu.
              </span>
            </span>
          </label>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-1.5">
            <div className="font-semibold text-slate-100">🎮 POV nhập vai</div>
            <div className="text-slate-400 leading-snug">
              Người xem "là" nhân vật này: họ luôn có mặt; máy quay có góc nhìn thứ nhất (đôi tay cầm đồ vật được nhắc), góc sau lưng khi họ đối
              mặt người khác, cận cực mặt lúc căng thẳng; con số hiện thành bảng thông số. Cảnh có "Nhãn tua lại" sẽ chuyển bằng ◀◀ TUA LẠI.
            </div>
            <select
              value={project.pov?.characterId ?? ''}
              onChange={(e) =>
                setProject(
                  {
                    ...project,
                    pov: e.target.value
                      ? { characterId: e.target.value, person: project.pov?.person ?? 'second', coldOpen: project.pov?.coldOpen ?? true }
                      : undefined,
                  },
                  true
                )
              }
              className="w-full bg-[#0b0e14] border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200"
            >
              <option value="">Tắt (kể bình thường)</option>
              {project.characters
                .filter((c) => c.id !== findNarratorId(project) && !isHostCharacter(c.id, c))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            {project.pov && <div className="text-amber-200/80">Bấm nút dựng phim bên dưới để áp dụng.</div>}
          </div>

          {chosenStaging === 'story' && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                  <MessagesSquare className="w-4 h-4 text-rose-300" /> Kịch hóa đối đáp
                </div>
                <label className="flex items-center gap-1.5 text-slate-400 cursor-pointer">
                  <input type="checkbox" checked={dramaFree} onChange={(e) => setDramaFree(e.target.checked)} />
                  Chế độ miễn phí (chép lệnh → dán JSON)
                </label>
              </div>
              <p className="text-slate-400 leading-relaxed">
                AI chọn vài khoảnh khắc cao trào (đối mặt, ra lệnh, cãi nhau, xin lỗi, an ủi…) và cho các nhân vật nói với nhau 2–4 lượt
                ngay sau câu kể dẫn tới đó. Đạo diễn sẽ dựng cảnh đối đáp: người nghe quay sang, góc máy qua vai. Lời kể giữ nguyên;
                câu có năm/con số không có trong lời kể bị loại. Lời kịch hóa không đưa vào kiểm chứng sự kiện.
                {dramatizedCount(project) > 0 && (
                  <span className="block mt-1 text-rose-200">Phim đang có {dramatizedCount(project)} lượt lời kịch hóa.</span>
                )}
              </p>
              {dramaFree && (
                <div className="space-y-2">
                  <button onClick={copyDramaPrompt} className="ui-btn ui-btn-secondary text-xs px-3">
                    <Copy className="w-4 h-4" /> Chép lệnh kịch hóa
                  </button>
                  <textarea
                    value={dramaPasted}
                    onChange={(e) => setDramaPasted(e.target.value)}
                    placeholder='Dán JSON AI trả về: {"exchanges":[...]}'
                    className="ui-input w-full h-24 font-mono text-[11px]"
                  />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button onClick={handleDramatize} disabled={dramaBusy} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
                  {dramaBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessagesSquare className="w-4 h-4" />}
                  {dramaBusy ? 'AI đang viết đối đáp…' : dramaFree ? 'Chèn theo JSON đã dán' : dramatizedCount(project) > 0 ? 'AI kịch hóa lại' : 'AI kịch hóa & dựng'}
                </button>
                {dramatizedCount(project) > 0 && (
                  <button
                    onClick={() => applyDrama(removeDramatization(project), 'Đã gỡ lời kịch hóa, giữ nguyên lời kể.')}
                    className="ui-btn ui-btn-secondary text-xs px-3"
                  >
                    Gỡ lời kịch hóa
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <div className="font-semibold text-slate-200 mb-2">Nhịp dựng</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(Object.keys(INTENSITY_LABELS) as DirectorIntensity[]).map((id) => (
                <button
                  key={id}
                  onClick={() => setIntensity(id)}
                  className={`text-left rounded-xl border p-3 cursor-pointer transition ${
                    chosen === id
                      ? 'border-violet-400 bg-violet-500/10'
                      : 'border-slate-700 bg-[#0b0e14] hover:border-slate-500'
                  }`}
                >
                  <div className="font-bold text-slate-100">{INTENSITY_LABELS[id].title}</div>
                  <div className="text-slate-400 mt-0.5 leading-snug">{INTENSITY_LABELS[id].text}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-semibold text-slate-200 mb-2">Kiểu phụ đề ({CAPTION_STYLE_CATALOG.length} kiểu)</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CAPTION_STYLE_CATALOG.map((st) => (
                <button
                  key={st.id}
                  onClick={() => setProject({ ...project, captionStyle: st.id, showSubtitles: true }, true)}
                  className={`text-left rounded-xl border p-2.5 cursor-pointer transition ${
                    caption === st.id
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-700 bg-[#0b0e14] hover:border-slate-500'
                  }`}
                >
                  <div className="font-bold text-slate-100">{st.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{st.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-sky-300" /> AI lập phân cảnh
              </div>
              <label className="flex items-center gap-1.5 text-slate-400 cursor-pointer">
                <input type="checkbox" checked={freeMode} onChange={(e) => setFreeMode(e.target.checked)} />
                Chế độ miễn phí (chép lệnh → dán JSON)
              </label>
            </div>
            <p className="text-slate-400 leading-relaxed">
              AI đọc từng câu và hiểu Ý câu (không chỉ từ khóa) để gợi ý góc máy, đạo cụ, chữ nhấn, cảm xúc, động tác và
              hình ảnh. Đạo diễn dùng gợi ý đó làm kịch bản phân cảnh; câu nào bạn sửa sau này sẽ tự quay về quy tắc.
              {aiPlan && (
                <span className="block mt-1 text-sky-200">
                  Đang dùng phân cảnh AI lập lúc {new Date(aiPlan.generatedAt).toLocaleString('vi-VN')} (
                  {Object.values(aiPlan.scenes).reduce((n, h) => n + h.length, 0)} câu).
                </span>
              )}
            </p>
            {freeMode && (
              <div className="space-y-2">
                <button onClick={copyPlanPrompt} className="ui-btn ui-btn-secondary text-xs px-3">
                  <Copy className="w-4 h-4" /> Chép lệnh phân cảnh
                </button>
                <textarea
                  value={pasted}
                  onChange={(e) => setPasted(e.target.value)}
                  placeholder='Dán JSON AI trả về: {"scenes":[...]}'
                  className="ui-input w-full h-24 font-mono text-[11px]"
                />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button onClick={handleAiPlan} disabled={aiBusy} className="ui-btn ui-btn-primary text-xs px-3 disabled:opacity-60">
                {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                {aiBusy ? 'AI đang đọc kịch bản…' : freeMode ? 'Dựng theo JSON đã dán' : aiPlan ? 'AI lập lại phân cảnh' : 'AI lập phân cảnh & dựng'}
              </button>
              {aiPlan && (
                <button onClick={dropAiPlan} className="ui-btn ui-btn-secondary text-xs px-3">
                  Bỏ phân cảnh AI
                </button>
              )}
            </div>
          </div>

          {report && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                ['Góc máy', String(report.totalShots)],
                ['Trung bình / góc', `${report.avgShotSec}s`],
                ['Điểm nhấn / phút', `${report.interruptsPerMinBefore} → ${report.interruptsPerMinAfter}`],
                ['Phụ đề', getCaptionStyleMeta(report.captionStyle).title],
                ...(report.aiBeats ? [['Câu theo AI', String(report.aiBeats)]] : []),
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3">
                  <div className="text-slate-500">{k}</div>
                  <div className="text-base font-bold text-white mt-0.5">{v}</div>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="font-semibold text-slate-200 mb-2">
              Phân tích kịch bản ({analysis.reduce((a, s) => a + s.beats.length, 0)} nhịp ở {analysis.length} cảnh)
            </div>
            <div className="space-y-1.5">
              {project.scenes.map((sc, i) => {
                const a = analysis[i];
                const r = report?.scenes.find((x) => x.sceneId === sc.id);
                const shots = sc.shots?.length ?? 0;
                return (
                  <div key={sc.id} className="rounded-lg bg-[#0b0e14] border border-slate-800 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-200 truncate">
                        {i + 1}. {sc.title}
                      </div>
                      <div className="text-slate-500 shrink-0">
                        {shots > 0 ? `${shots} góc máy` : 'chưa dựng'}
                        {r ? ` · ${r.texts} chữ · ${r.props} đạo cụ · ${r.transition ?? ''}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {a?.beats.map((b) => (
                        <span
                          key={b.index}
                          title={[b.text, b.aiVisual && `🎬 ${b.aiVisual}`].filter(Boolean).join('\n')}
                          className={`px-1.5 py-0.5 rounded ${BEAT_COLORS[b.type] ?? BEAT_COLORS.explain} ${
                            b.fromAi ? 'ring-1 ring-sky-400/60' : ''
                          }`}
                        >
                          {b.fromAi && <Bot className="w-3 h-3 inline -mt-0.5 mr-0.5" />}
                          {BEAT_LABELS[b.type]}
                          {b.numberToken ? ` ${b.numberToken}` : ''}
                          {b.cameraHint ? ` · ${CAMERA_LABELS[b.cameraHint]}` : ''}
                          {b.aiText && b.keyPhrase ? ` · “${b.keyPhrase}”` : ''}
                        </span>
                      ))}
                      {a && a.beats.length === 0 && <span className="text-slate-500">Không có lời thoại</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-slate-500">
            {directedAt
              ? `Đã dựng lúc ${new Date(directedAt).toLocaleString('vi-VN')} · nhịp ${INTENSITY_LABELS[project.director!.intensity].title}`
              : 'Chưa dựng tự động'}
          </div>
          <div className="flex gap-2">
            {directedAt && (
              <button onClick={handleClear} className="ui-btn ui-btn-secondary text-xs px-3">
                <Eraser className="w-4 h-4" /> Gỡ dàn dựng
              </button>
            )}
            <button onClick={handleRun} className="ui-btn ui-btn-primary text-xs px-4">
              <Sparkles className="w-4 h-4" /> {directedAt ? 'Dựng lại' : 'Dựng phim tự động'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
