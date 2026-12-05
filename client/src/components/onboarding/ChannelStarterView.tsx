import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Flag,
  ListOrdered,
  Palette,
  RefreshCw,
  Rocket,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  BeginnerAnswers,
  BeginnerAudience,
  BeginnerFormatPref,
  BeginnerGoal,
  BeginnerPlatform,
  NicheId,
} from '@shared/types';
import { NICHE_LIST, NICHE_PACKS } from '@shared/niches/nichePacks';
import { BGM_CATALOG } from '@shared/audio/proceduralAudio';
import {
  BEGINNER_PLATFORM_OPTIONS,
  buildProfilePatchFromPlan,
  DEFAULT_BEGINNER_ANSWERS,
  recommendChannelPlan,
  type FirstVideoIdea,
} from '@shared/playbook/beginnerAdvisor';
import { useStudioStore } from '../../store/useStudioStore';
import { voiceLabel } from '@shared/audio/voices';
import { FORMAT_META } from '../home/HomeView';

const GOALS: { id: BeginnerGoal; title: string; text: string; icon: string }[] = [
  { id: 'fast_growth', title: 'Lên view nhanh', text: 'Muốn có người xem và người theo dõi sớm nhất.', icon: '🚀' },
  { id: 'income', title: 'Kiếm thu nhập', text: 'Muốn bật kiếm tiền và có doanh thu bền.', icon: '💰' },
  { id: 'brand', title: 'Xây thương hiệu', text: 'Muốn được biết đến như người am hiểu một lĩnh vực.', icon: '🏷️' },
  { id: 'hobby', title: 'Làm cho vui', text: 'Thích sáng tạo, không áp lực số liệu.', icon: '🎨' },
];

const AUDIENCES: { id: BeginnerAudience; title: string; text: string; icon: string }[] = [
  { id: 'teen', title: 'Học sinh, sinh viên', text: '13–22 tuổi, lướt TikTok/Shorts nhiều.', icon: '🎒' },
  { id: 'young_adult', title: 'Người trẻ đi làm', text: '22–35 tuổi, quan tâm tiền bạc, kỹ năng, công nghệ.', icon: '💼' },
  { id: 'adult', title: 'Người trưởng thành', text: '35–50 tuổi, thích nội dung có chiều sâu.', icon: '🏠' },
  { id: 'senior', title: 'Người lớn tuổi', text: '50+ tuổi, xem Facebook và YouTube nhiều.', icon: '🍵' },
];

const FORMATS: { id: BeginnerFormatPref; title: string; text: string }[] = [
  { id: 'short', title: 'Video ngắn', text: '30–90 giây, dọc 9:16' },
  { id: 'long', title: 'Video dài', text: '8–25 phút, ngang 16:9' },
  { id: 'both', title: 'Cả hai', text: 'Ngắn kéo người xem, dài giữ chân' },
  { id: 'unsure', title: 'Chưa biết', text: 'Để hệ thống gợi ý' },
];

const STEPS = ['Chủ đề', 'Mục tiêu', 'Khán giả', 'Thời gian', 'Nền tảng'];

const ART_STYLE_LABELS: Record<string, string> = {
  handdrawn: 'Vẽ tay viền đậm',
  flat: 'Phẳng hiện đại',
  paper: 'Giấy cổ sử ký',
  comic: 'Truyện tranh',
};

function ChoiceCard(props: {
  selected: boolean;
  onClick: () => void;
  title: string;
  text?: string;
  icon?: React.ReactNode;
  multi?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-pressed={props.selected}
      className={`relative w-full text-left p-4 rounded-xl border transition cursor-pointer ${
        props.selected
          ? 'border-amber-400 bg-amber-500/10'
          : 'border-slate-800 bg-[#0b0e14] hover:border-slate-600'
      }`}
    >
      <span
        className={`absolute top-3 right-3 w-5 h-5 flex items-center justify-center border ${
          props.multi ? 'rounded-md' : 'rounded-full'
        } ${props.selected ? 'bg-amber-400 border-amber-400 text-slate-950' : 'border-slate-600'}`}
      >
        {props.selected && <Check className="w-3.5 h-3.5" />}
      </span>
      {props.icon && <div className="text-2xl mb-2">{props.icon}</div>}
      <div className="text-sm font-semibold text-white pr-6">{props.title}</div>
      {props.text && <div className="text-xs text-slate-400 mt-1 leading-relaxed">{props.text}</div>}
    </button>
  );
}

export const ChannelStarterView: React.FC = () => {
  const {
    channelProfile,
    charactersLibrary,
    updateChannelProfile,
    setActiveTab,
    setPendingCreateTopic,
    showToast,
  } = useStudioStore();

  const saved = channelProfile?.beginnerAnswers;
  const [answers, setAnswers] = useState<BeginnerAnswers>(saved ?? DEFAULT_BEGINNER_ANSWERS);
  const [step, setStep] = useState<number>(saved ? STEPS.length : 0);
  const [nameChoice, setNameChoice] = useState<string>('__keep');
  const [customName, setCustomName] = useState('');
  const [mascotChoice, setMascotChoice] = useState<string>('__keep');
  const [applying, setApplying] = useState(false);
  const [justApplied, setJustApplied] = useState(false);

  // Hồ sơ tải xong sau khi trang đã mở → nạp lại câu trả lời đã lưu.
  useEffect(() => {
    if (saved && step === 0 && answers === DEFAULT_BEGINNER_ANSWERS) {
      setAnswers(saved);
      setStep(STEPS.length);
    }
  }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps

  const rec = useMemo(() => recommendChannelPlan(answers), [answers]);
  const libIds = new Set(charactersLibrary.map((c) => c.id));
  const mascotOptions = rec.mascotCandidates.filter((id) => libIds.has(id));

  const patch = (p: Partial<BeginnerAnswers>) => {
    setAnswers((a) => ({ ...a, ...p }));
    setJustApplied(false);
  };

  const toggleInterest = (n: NicheId) =>
    patch({
      interests: answers.interests.includes(n)
        ? answers.interests.filter((x) => x !== n)
        : [...answers.interests, n],
    });

  const togglePlatform = (p: BeginnerPlatform) =>
    patch({
      platforms: answers.platforms.includes(p)
        ? answers.platforms.filter((x) => x !== p)
        : [...answers.platforms, p],
    });

  const startVideo = (v: FirstVideoIdea) => {
    setPendingCreateTopic({ topic: v.title, niche: v.niche, aspectRatio: v.aspectRatio });
    setActiveTab('create');
  };

  const handleApply = async () => {
    if (!channelProfile) return;
    setApplying(true);
    try {
      const channelName =
        nameChoice === '__custom' ? customName : nameChoice === '__keep' ? undefined : nameChoice;
      const mascotCharacterId = mascotChoice === '__keep' ? undefined : mascotChoice;
      const p = buildProfilePatchFromPlan(channelProfile, rec, answers, { channelName, mascotCharacterId });
      await updateChannelProfile(p);
      setJustApplied(true);
      showToast('Đã áp dụng kế hoạch: hồ sơ kênh và 10 ý tưởng đã vào Lịch sản xuất!');
    } catch (err: any) {
      showToast(`Không lưu được kế hoạch: ${err.message}`);
    } finally {
      setApplying(false);
    }
  };

  const scrollToApply = () =>
    document.getElementById('apply-plan')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const showResults = step >= STEPS.length;
  const canNext = step !== 0 || answers.interests.length > 0;

  // ---------------- BẢNG HỎI ----------------
  if (!showResults) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <Rocket className="w-4 h-4" /> Khởi đầu kênh cho người mới
            </div>
            <h2 className="text-2xl font-black text-white">5 câu hỏi để có kế hoạch xây kênh riêng cho bạn</h2>
            <p className="text-sm text-slate-400">
              Mất khoảng 1 phút. Kết quả gồm ngách nên làm, nền tảng & tần suất đăng, lịch tuần và 10 video đầu tiên.
            </p>
          </div>

          {/* Stepper */}
          <ol className="flex items-center gap-2" aria-label="Tiến độ bảng hỏi">
            {STEPS.map((label, i) => (
              <li key={label} className="flex-1">
                <button
                  onClick={() => (i < step || (i === step + 1 && canNext) ? setStep(i) : undefined)}
                  className="w-full text-left cursor-pointer"
                  aria-current={i === step ? 'step' : undefined}
                >
                  <div className={`h-1.5 rounded-full ${i <= step ? 'bg-amber-400' : 'bg-slate-800'}`} />
                  <div className={`mt-1.5 text-[11px] ${i === step ? 'text-amber-300 font-semibold' : 'text-slate-500'}`}>
                    {i + 1}. {label}
                  </div>
                </button>
              </li>
            ))}
          </ol>

          <div key={step} className="ui-card p-5 sm:p-6 space-y-4 ui-fade-up">
            {step === 0 && (
              <>
                <div>
                  <h3 className="text-base font-bold text-white">Bạn thích nói về chủ đề nào?</h3>
                  <p className="text-xs text-slate-400 mt-1">Chọn 1–3 chủ đề. Làm điều mình thích giúp bạn đăng đều được lâu.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {NICHE_LIST.map((n) => (
                    <ChoiceCard
                      key={n.id}
                      multi
                      selected={answers.interests.includes(n.id)}
                      onClick={() => toggleInterest(n.id)}
                      icon={n.icon}
                      title={n.name}
                      text={n.tagline}
                    />
                  ))}
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <h3 className="text-base font-bold text-white">Mục tiêu chính của bạn là gì?</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {GOALS.map((g) => (
                    <ChoiceCard
                      key={g.id}
                      selected={answers.goal === g.id}
                      onClick={() => patch({ goal: g.id })}
                      icon={g.icon}
                      title={g.title}
                      text={g.text}
                    />
                  ))}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h3 className="text-base font-bold text-white">Bạn muốn ai xem video của mình?</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {AUDIENCES.map((a) => (
                    <ChoiceCard
                      key={a.id}
                      selected={answers.audience === a.id}
                      onClick={() => patch({ audience: a.id })}
                      icon={a.icon}
                      title={a.title}
                      text={a.text}
                    />
                  ))}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div>
                  <h3 className="text-base font-bold text-white">Mỗi tuần bạn dành được bao nhiêu giờ?</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Với tool này, 1 video ngắn mất khoảng 1 giờ, 1 video dài 8–10 phút khoảng 4 giờ (cả soát và đăng).
                  </p>
                </div>
                <div className="ui-card-inner p-4 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-black text-amber-300">{answers.hoursPerWeek}</span>
                    <span className="text-xs text-slate-400">
                      giờ/tuần · khoảng {Math.round((answers.hoursPerWeek / 7) * 60)} phút mỗi ngày
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={answers.hoursPerWeek}
                    onChange={(e) => patch({ hoursPerWeek: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                    aria-label="Số giờ mỗi tuần"
                  />
                  <div className="flex flex-wrap gap-2">
                    {[2, 4, 6, 10, 15].map((h) => (
                      <button
                        key={h}
                        onClick={() => patch({ hoursPerWeek: h })}
                        className={`ui-chip cursor-pointer ${
                          answers.hoursPerWeek === h
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {h} giờ
                      </button>
                    ))}
                  </div>
                </div>
                <h3 className="text-base font-bold text-white pt-2">Bạn thích làm dạng video nào?</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {FORMATS.map((f) => (
                    <ChoiceCard
                      key={f.id}
                      selected={answers.formatPref === f.id}
                      onClick={() => patch({ formatPref: f.id })}
                      title={f.title}
                      text={f.text}
                    />
                  ))}
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <div>
                  <h3 className="text-base font-bold text-white">Bạn muốn đăng ở đâu?</h3>
                  <p className="text-xs text-slate-400 mt-1">Bỏ trống nếu chưa biết — hệ thống sẽ chọn giúp bạn.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {BEGINNER_PLATFORM_OPTIONS.map((p) => (
                    <ChoiceCard
                      key={p.id}
                      multi
                      selected={answers.platforms.includes(p.id)}
                      onClick={() => togglePlatform(p.id)}
                      icon={p.id === 'youtube' ? '▶️' : p.id === 'tiktok' ? '🎵' : '📘'}
                      title={p.label}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <span className="ui-label">Ngôn ngữ video</span>
                    <div className="flex gap-2">
                      {(['vi', 'en'] as const).map((l) => (
                        <button
                          key={l}
                          onClick={() => patch({ language: l })}
                          className={`ui-btn flex-1 text-xs border ${
                            answers.language === l
                              ? 'border-amber-400 bg-amber-500/10 text-amber-200'
                              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {l === 'vi' ? 'Tiếng Việt' : 'English'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="ui-label">Bạn đã từng làm kênh chưa?</span>
                    <div className="flex gap-2">
                      {[
                        { v: false, l: 'Chưa, mới hoàn toàn' },
                        { v: true, l: 'Đã thử rồi' },
                      ].map((o) => (
                        <button
                          key={String(o.v)}
                          onClick={() => patch({ hasExperience: o.v })}
                          className={`ui-btn flex-1 text-xs border ${
                            answers.hasExperience === o.v
                              ? 'border-amber-400 bg-amber-500/10 text-amber-200'
                              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {o.l}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="ui-btn ui-btn-ghost"
            >
              <ArrowLeft className="w-4 h-4" /> Quay lại
            </button>
            <div className="flex items-center gap-3">
              {step === 0 && answers.interests.length === 0 && (
                <span className="text-xs text-slate-500 hidden sm:inline">Chọn ít nhất 1 chủ đề</span>
              )}
              <button onClick={() => setStep((s) => s + 1)} disabled={!canNext} className="ui-btn ui-btn-primary px-5">
                {step === STEPS.length - 1 ? (
                  <>
                    <Sparkles className="w-4 h-4" /> Xem kế hoạch của tôi
                  </>
                ) : (
                  <>
                    Tiếp tục <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- KẾT QUẢ ----------------
  const primaryPack = NICHE_PACKS[rec.primaryNiche];
  const bgmName = BGM_CATALOG.find((b) => b.id === rec.bgm)?.name ?? rec.bgm;
  const appliedBefore = Boolean(channelProfile?.beginnerPlanAppliedAt);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Summary banner */}
        <section className="ui-card relative overflow-hidden p-6 ui-fade-up">
          <div className="absolute -right-10 -top-20 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-3xl">
              <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <Rocket className="w-4 h-4" /> Kế hoạch xây kênh của bạn
              </div>
              <h2 className="text-2xl font-black text-white leading-snug">{rec.summary}</h2>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="ui-chip bg-slate-900 border-slate-700 text-slate-300">
                  {rec.weeklyGoalVideos} video/tuần
                </span>
                <span className="ui-chip bg-slate-900 border-slate-700 text-slate-300">
                  ~{rec.estimatedHoursPerWeek} giờ làm/tuần (quỹ của bạn: {answers.hoursPerWeek} giờ)
                </span>
                {appliedBefore && (
                  <span className="ui-chip bg-emerald-500/15 border-emerald-500/40 text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" /> Đã áp dụng{' '}
                    {new Date(channelProfile!.beginnerPlanAppliedAt!).toLocaleDateString('vi-VN')}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setStep(0)} className="ui-btn ui-btn-secondary">
                <RefreshCw className="w-4 h-4" /> Trả lời lại
              </button>
              <button onClick={scrollToApply} className="ui-btn ui-btn-primary">
                <Check className="w-4 h-4" /> Áp dụng kế hoạch
              </button>
            </div>
          </div>
        </section>

        {rec.warnings.length > 0 && (
          <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-1.5">
            {rec.warnings.map((w) => (
              <p key={w} className="text-xs text-amber-200 flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" /> {w}
              </p>
            ))}
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Niches */}
          <section className="ui-card p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-amber-400" /> Ngách phù hợp nhất
            </h3>
            <ol className="space-y-3">
              {rec.niches.map((n, i) => (
                <li key={n.niche} className="ui-card-inner p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-white">
                      {n.icon} {n.name}
                      {i === 0 && (
                        <span className="ml-2 ui-chip bg-amber-500/15 border-amber-500/40 text-amber-300">Ngách chính</span>
                      )}
                      {n.niche === rec.secondaryNiche && (
                        <span className="ml-2 ui-chip bg-slate-800 border-slate-700 text-slate-300">Ngách phụ</span>
                      )}
                    </div>
                    <span className="text-sm font-black text-amber-300">{n.score}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${n.score}%` }} />
                  </div>
                  <ul className="text-xs text-slate-400 space-y-0.5">
                    {n.reasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>

          {/* Platforms */}
          <section className="ui-card p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-blue-400" /> Nền tảng & tần suất đăng
            </h3>
            <ul className="space-y-3">
              {rec.platforms.map((p) => (
                <li key={p.platform} className="ui-card-inner p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{p.label}</span>
                    <span
                      className={`ui-chip ${
                        p.role === 'Kênh chính'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {p.role}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {p.perWeek === 0.5 ? '1 video mỗi 2 tuần' : `${p.perWeek} video/tuần`} · Giờ đăng gợi ý: {p.bestTimes}
                  </div>
                  <p className="text-xs text-slate-400">{p.reason}</p>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-500">
              Giờ đăng là gợi ý ban đầu — sau 2–3 tuần hãy xem số liệu kênh để chọn giờ phù hợp nhất với người xem của bạn.
            </p>
          </section>
        </div>

        {/* Weekly schedule */}
        <section className="ui-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-400" /> Lịch một tuần mẫu
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
            {rec.schedule.map((d) => (
              <div key={d.day} className={`ui-card-inner p-3 min-h-28 ${d.tasks.length === 0 ? 'opacity-60' : ''}`}>
                <div className="text-xs font-bold text-amber-300">{d.day}</div>
                {d.tasks.length === 0 ? (
                  <div className="text-[11px] text-slate-500 mt-1.5">Nghỉ</div>
                ) : (
                  <ul className="mt-1.5 space-y-1.5">
                    {d.tasks.map((t) => (
                      <li key={t} className="text-[11px] text-slate-300 leading-snug">
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* First 10 videos */}
        <section className="ui-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-amber-400" /> 10 video đầu tiên nên làm
            </h3>
            <span className="text-[11px] text-slate-500">Bấm "Làm ngay" để mở thẳng trong Tạo video mới</span>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {rec.firstVideos.map((v, i) => (
              <li key={v.title} className="ui-card-inner p-3 flex gap-3">
                <span className="w-7 h-7 shrink-0 rounded-lg bg-slate-800 text-xs font-bold text-slate-300 flex items-center justify-center">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm text-white font-medium leading-snug">{v.title}</div>
                  <div className="text-[11px] text-slate-400 italic leading-snug">Hook: "{v.hook}"</div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className={`ui-chip ${FORMAT_META[v.format].cls}`}>{FORMAT_META[v.format].short}</span>
                      <span className="text-[11px] text-slate-500">{NICHE_PACKS[v.niche].shortName}</span>
                    </div>
                    <button onClick={() => startVideo(v)} className="ui-btn ui-btn-secondary text-xs px-2.5 py-1">
                      Làm ngay
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Milestones */}
          <section className="ui-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-emerald-400" /> Các mốc cần đạt
            </h3>
            <ol className="relative border-l border-slate-800 ml-2 space-y-4">
              {rec.milestones.map((m) => (
                <li key={m.when} className="pl-4 relative">
                  <span className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <div className="text-xs font-bold text-emerald-300">{m.when}</div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{m.goal}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Next steps */}
          <section className="ui-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-amber-400" /> Việc cần làm ngay
            </h3>
            <ol className="space-y-2">
              {rec.nextSteps.map((s, i) => (
                <li key={s.title} className="ui-card-inner p-3 flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-amber-500/15 text-amber-300 text-xs font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-white">{s.title}</div>
                    <div className="text-[11px] text-slate-400">{s.detail}</div>
                  </div>
                  {s.targetTab ? (
                    <button onClick={() => setActiveTab(s.targetTab!)} className="ui-btn ui-btn-ghost text-xs px-2 py-1 shrink-0">
                      Mở <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button onClick={scrollToApply} className="ui-btn ui-btn-ghost text-xs px-2 py-1 shrink-0">
                      Làm <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Apply */}
        <section id="apply-plan" className="ui-card p-5 sm:p-6 space-y-5 scroll-mt-4 border-emerald-500/30">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Palette className="w-4 h-4 text-emerald-400" /> Áp dụng kế hoạch vào kênh
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Lưu ngách, nền tảng, kiểu vẽ, giọng đọc, mục tiêu {rec.weeklyGoalVideos} video/tuần vào hồ sơ kênh, và thêm 10 ý tưởng vào
              Lịch sản xuất (ý tưởng trùng tên sẽ được bỏ qua).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="ui-card-inner p-3">
              <div className="text-slate-500">Kiểu vẽ</div>
              <div className="text-slate-100 font-semibold mt-0.5">{ART_STYLE_LABELS[rec.artStyle] ?? rec.artStyle}</div>
            </div>
            <div className="ui-card-inner p-3">
              <div className="text-slate-500">Giọng đọc</div>
              <div className="text-slate-100 font-semibold mt-0.5">{voiceLabel(rec.voiceId)}</div>
            </div>
            <div className="ui-card-inner p-3">
              <div className="text-slate-500">Nhạc nền hợp ngách</div>
              <div className="text-slate-100 font-semibold mt-0.5">{bgmName}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <fieldset className="space-y-2">
              <legend className="ui-label mb-2">Tên kênh</legend>
              <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                <input type="radio" name="cname" checked={nameChoice === '__keep'} onChange={() => setNameChoice('__keep')} className="accent-amber-400" />
                Giữ tên hiện tại: <b className="text-white">{channelProfile?.channelName}</b>
              </label>
              {rec.channelNameIdeas.map((n) => (
                <label key={n} className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                  <input type="radio" name="cname" checked={nameChoice === n} onChange={() => setNameChoice(n)} className="accent-amber-400" />
                  {n}
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                <input type="radio" name="cname" checked={nameChoice === '__custom'} onChange={() => setNameChoice('__custom')} className="accent-amber-400" />
                Tên khác:
                <input
                  value={customName}
                  onChange={(e) => {
                    setCustomName(e.target.value);
                    setNameChoice('__custom');
                  }}
                  placeholder="Nhập tên kênh…"
                  className="ui-input py-1.5"
                />
              </label>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="ui-label mb-2">Nhân vật MC đại diện</legend>
              <select value={mascotChoice} onChange={(e) => setMascotChoice(e.target.value)} className="ui-input">
                <option value="__keep">Giữ MC hiện tại</option>
                {mascotOptions.map((id) => {
                  const c = charactersLibrary.find((x) => x.id === id);
                  return (
                    <option key={id} value={id}>
                      {c?.name ?? id} {c?.role ? `(${c.role})` : ''}
                    </option>
                  );
                })}
              </select>
              <p className="text-[11px] text-slate-500">
                Gợi ý theo ngách {primaryPack.name}. Bạn có thể tự dựng MC riêng trong Xưởng nhân vật.
              </p>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button onClick={handleApply} disabled={applying || !channelProfile} className="ui-btn px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950">
              <Check className="w-4 h-4" /> {applying ? 'Đang lưu…' : appliedBefore ? 'Áp dụng lại kế hoạch' : 'Áp dụng kế hoạch'}
            </button>
            {(justApplied || appliedBefore) && rec.firstVideos[0] && (
              <button onClick={() => startVideo(rec.firstVideos[0])} className="ui-btn ui-btn-primary px-5 py-2.5">
                <Sparkles className="w-4 h-4" /> Làm video đầu tiên
              </button>
            )}
            {justApplied && (
              <span className="text-xs text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Đã lưu vào hồ sơ kênh & Lịch sản xuất
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
