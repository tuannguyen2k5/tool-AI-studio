import type {
  ChannelEvaluation,
  ChannelImprovement,
  EvaluationDimension,
  MovieProject,
  PlatformEvaluation,
  PlatformId,
  Scene,
} from '../types.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';
import { getProjectDuration, getSceneBounds } from '../engine/renderFrame.js';
import { diversifyProjectBackgrounds, pickNextDiverseBackground } from './backgroundDiversifier.js';

const WEAK_HOOK_PATTERNS = [
  /^(xin chào|chào mừng|hello|hi mọi người|hôm nay mình sẽ|trong video này)/i,
];

const HOOK_TRIGGER_PATTERNS = [
  /\?/,
  /tại sao|vì sao|bí mật|ít ai biết|sự thật|cảnh báo|sai lầm|bất ngờ|đừng bao giờ|\d+%|\d{3,4}/i,
];

const FB_SHARE_CTA_RE = /chia sẻ|share|gửi cho|tag (ngay )?(một )?người|gắn thẻ/i;

const RISKY_MONETIZATION_WORDS = ['tự tử', 'ma túy', 'đánh bạc', 'cá độ', 'giết hại dã man'];

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function getVerdict(score: number): PlatformEvaluation['verdict'] {
  if (score >= 82) return 'Xuất sắc';
  if (score >= 65) return 'Khá tốt';
  if (score >= 45) return 'Cần cải thiện';
  return 'Chưa đạt';
}

export function evaluateProjectForChannels(project: MovieProject): ChannelEvaluation {
  const totalDurationSec = getProjectDuration(project);
  const sceneCount = Math.max(1, project.scenes.length);
  const avgSceneDurationSec = totalDurationSec / sceneCount;

  let totalWords = 0;
  let patternInterrupts = 0;
  const bgSet = new Set<string>();

  for (const s of project.scenes) {
    bgSet.add(s.backgroundId);
    for (const d of s.dialogues) totalWords += countWords(d.text);
    patternInterrupts += s.props.length + s.texts.length + Math.max(0, s.actions.length - 1);
    if (s.camera && Math.abs((s.camera.endZoom ?? 1) - (s.camera.startZoom ?? 1)) > 0.02) {
      patternInterrupts += 1;
    }
  }

  const mins = Math.max(0.25, totalDurationSec / 60);
  const wpm = Math.round(totalWords / mins);
  const patternInterruptPerMin = Number((patternInterrupts / mins).toFixed(1));
  const uniqueBackgrounds = bgSet.size;

  // Hook text from first scene
  const firstScene = project.scenes[0];
  const firstHookText = firstScene?.dialogues[0]?.text ?? firstScene?.texts[0]?.text ?? '';

  // Base Hook scoring
  let hookScoreBase = 55;
  if (firstHookText.length > 0) {
    if (WEAK_HOOK_PATTERNS.some((re) => re.test(firstHookText))) {
      hookScoreBase -= 25;
    }
    if (HOOK_TRIGGER_PATTERNS.some((re) => re.test(firstHookText))) {
      hookScoreBase += 28;
    }
    if (firstScene && firstScene.texts.length > 0) hookScoreBase += 8;
    if (firstScene && firstScene.props.length > 0) hookScoreBase += 7;
  } else {
    hookScoreBase = 25;
  }
  hookScoreBase = Math.max(10, Math.min(98, hookScoreBase));

  // Monetization & Reused Content safety
  const fullScript = project.scenes
    .flatMap((s) => s.dialogues.map((d) => d.text))
    .join(' ')
    .toLowerCase();
  const hasRiskyWord = RISKY_MONETIZATION_WORDS.some((w) => fullScript.includes(w));
  let safetyScore = 72;
  if (uniqueBackgrounds >= 3) safetyScore += 10;
  if (project.sources.length > 0) safetyScore += 10;
  if (project.characters.length >= 2) safetyScore += 6;
  if (hasRiskyWord) safetyScore -= 35;
  safetyScore = Math.max(15, Math.min(99, safetyScore));

  // Structure / CTA
  const lastScene = project.scenes[project.scenes.length - 1];
  const lastText = lastScene?.dialogues.map((d) => d.text).join(' ') ?? '';
  const hasCta = /đăng ký|theo dõi|follow|bình luận|comment|ý kiến|bạn nghĩ sao|subscribe/i.test(
    lastText
  );
  let structureScore = 62;
  if (project.scenes.length >= 5) structureScore += 14;
  if (project.chapters.length >= 2 || totalDurationSec < 90) structureScore += 10;
  if (hasCta) structureScore += 10;
  structureScore = Math.min(98, structureScore);

  // ---------------- YOUTUBE EVALUATION ----------------
  const ytPacing =
    avgSceneDurationSec >= 4.0 && avgSceneDurationSec <= 15.0
      ? 90
      : avgSceneDurationSec < 4.0
        ? 76
        : Math.max(42, 90 - (avgSceneDurationSec - 15.0) * 4);
  const ytInterruptBonus = Math.min(12, patternInterruptPerMin * 1.5);
  const ytPacingFinal = Math.min(98, Math.round(ytPacing * 0.88 + ytInterruptBonus));

  let ytDurationScore = 70;
  if (totalDurationSec >= 480) ytDurationScore = 96; // 8+ min mid-roll sweet spot
  else if (totalDurationSec >= 180) ytDurationScore = 84;
  else if (totalDurationSec >= 45 && project.aspectRatio === '9:16') ytDurationScore = 82; // Shorts
  else if (totalDurationSec < 60) ytDurationScore = 60;

  const ytDims: EvaluationDimension[] = [
    {
      key: 'hook',
      label: 'Sức hút 10s đầu (Hook)',
      score: hookScoreBase,
      feedback:
        hookScoreBase >= 75
          ? 'Câu mở đầu tạo tò mò rõ ràng, giữ chân tốt.'
          : 'Mở đầu chưa đủ tò mò hoặc còn chào hỏi dài dòng. Hãy vào thẳng câu hỏi/sự thật gây sốc.',
    },
    {
      key: 'pacing',
      label: 'Nhịp dựng & Pattern Interrupt',
      score: ytPacingFinal,
      feedback: `Trung bình ${avgSceneDurationSec.toFixed(1)}s/cảnh · ${patternInterruptPerMin} điểm nhấn/phút.`,
    },
    {
      key: 'duration',
      label: 'Thời lượng & Nhịp đọc (WPM)',
      score: ytDurationScore,
      feedback: `Tổng ${Math.round(totalDurationSec)}s (${wpm} từ/phút). ${totalDurationSec >= 480 ? 'Đạt chuẩn 8+ phút bật quảng cáo giữa video.' : 'Có thể mở rộng thêm cảnh để tăng giờ xem.'}`,
    },
    {
      key: 'structure',
      label: 'Cấu trúc kể chuyện & CTA',
      score: structureScore,
      feedback: hasCta
        ? 'Có câu kêu gọi thảo luận/đăng ký ở cuối video.'
        : 'Nên thêm câu hỏi mở ở cảnh cuối để kích thích bình luận.',
    },
    {
      key: 'monetization',
      label: 'An toàn Bật Kiếm Tiền (BKT)',
      score: safetyScore,
      feedback:
        project.sources.length > 0
          ? 'Đã kèm nguồn tham khảo, hình ảnh đa dạng — rất an toàn trước lỗi Reused Content.'
          : 'Nên thêm nguồn tham khảo trong tab Ghi chú để tăng độ uy tín cho kênh.',
    },
  ];
  const ytOverall = Math.round(ytDims.reduce((a, d) => a + d.score, 0) / ytDims.length);

  // ---------------- TIKTOK EVALUATION ----------------
  const ttHook = Math.min(
    99,
    hookScoreBase + (firstScene && firstScene.duration <= 3.5 ? 6 : -8)
  );
  const ttPacing =
    avgSceneDurationSec <= 4.2
      ? 92
      : Math.max(32, Math.round(92 - (avgSceneDurationSec - 4.2) * 10));
  let ttDurationScore = 65;
  if (totalDurationSec >= 25 && totalDurationSec <= 95) ttDurationScore = 95;
  else if (totalDurationSec <= 180) ttDurationScore = 76;
  else ttDurationScore = 40; // Quá dài cho TikTok nếu chưa cắt ngắn

  const ttAspectBonus = project.aspectRatio === '9:16' ? 8 : -10;
  const ttDims: EvaluationDimension[] = [
    {
      key: 'hook',
      label: 'Hook 3 giây đầu',
      score: Math.max(15, ttHook),
      feedback:
        firstScene && firstScene.duration <= 3.5
          ? 'Cảnh 1 gọn dưới 3.5s — đúng nhịp lướt TikTok.'
          : 'Cảnh 1 dài hơn 3.5s, người xem dễ vuốt qua trước khi vào ý chính.',
    },
    {
      key: 'pacing',
      label: 'Nhịp cắt nhanh (2–4s/cảnh)',
      score: Math.max(20, Math.min(98, ttPacing + ttAspectBonus)),
      feedback: `Hiện tại ${avgSceneDurationSec.toFixed(1)}s/cảnh (${project.aspectRatio}). TikTok ưu tiên khung dọc 9:16 cắt cảnh nhanh.`,
    },
    {
      key: 'duration',
      label: 'Độ dài tối ưu TikTok (30–90s)',
      score: ttDurationScore,
      feedback:
        totalDurationSec > 120
          ? 'Video đang khá dài cho TikTok — hãy dùng nút "Tạo bản cắt ngắn 9:16" ở dưới.'
          : 'Thời lượng phù hợp để đạt tỷ lệ xem hết (Completion Rate) cao.',
    },
    {
      key: 'structure',
      label: 'Tỷ lệ Save / Comment',
      score: structureScore,
      feedback: hasCta ? 'Có lời kêu gọi tương tác cuối clip.' : 'Thêm câu hỏi gây tranh luận nhẹ ở cuối clip.',
    },
    {
      key: 'monetization',
      label: 'An toàn thuật toán & Originality',
      score: safetyScore,
      feedback: 'Nhân vật hoạt hình vẽ bằng code độc quyền 100%, không lo đánh gậy reup.',
    },
  ];
  const ttOverall = Math.round(ttDims.reduce((a, d) => a + d.score, 0) / ttDims.length);

  // ---------------- YOUTUBE SHORTS EVALUATION ----------------
  const hasRelatedCta = /video liên quan|bên dưới|xem đầy đủ|tập đầy đủ|phần tiếp|đăng ký/i.test(
    lastText
  );
  const ytsHook = Math.min(
    99,
    hookScoreBase + (firstScene && firstScene.duration <= 3.2 ? 8 : -7)
  );
  let ytsDurationScore = 62;
  if (totalDurationSec >= 20 && totalDurationSec <= 58) ytsDurationScore = 96;
  else if (totalDurationSec <= 90) ytsDurationScore = 72;
  else ytsDurationScore = 36;

  const ytsDims: EvaluationDimension[] = [
    {
      key: 'hook',
      label: 'Tỷ lệ Xem vs Lướt (3s đầu)',
      score: Math.max(15, ytsHook),
      feedback:
        firstScene && firstScene.duration <= 3.2
          ? 'Cảnh mở đầu ≤ 3.2s — giữ tỷ lệ Viewed vs Swiped Away rất tốt.'
          : 'Cảnh 1 nên rút dưới 3.2s và có chữ nổi bật để khán giả không lướt qua.',
    },
    {
      key: 'pacing',
      label: 'Nhịp dọc 9:16 & Điểm nhấn',
      score: Math.max(20, Math.min(98, ttPacing + ttAspectBonus)),
      feedback: `${avgSceneDurationSec.toFixed(1)}s/cảnh (${project.aspectRatio}). YouTube Shorts chuộng khung dọc 9:16 cắt cảnh nhanh.`,
    },
    {
      key: 'duration',
      label: 'Độ dài chuẩn Shorts (20–58s)',
      score: ytsDurationScore,
      feedback:
        totalDurationSec > 60
          ? 'Shorts tối ưu nhất dưới 58s (hoặc cắt bản 9:16 riêng từ video dài).'
          : 'Nằm đúng vùng vàng Shorts để đạt tỷ lệ xem lại (Loop/Retention > 95%).',
    },
    {
      key: 'structure',
      label: 'Cầu nối Video Liên Quan (Related Video)',
      score: hasRelatedCta ? 94 : 64,
      feedback: hasRelatedCta
        ? 'Có câu dẫn tự nhiên kéo người xem bấm vào Video dài liên quan.'
        : 'Nên thêm câu dẫn bấm xem "Video liên quan bên dưới" ở giây cuối.',
    },
    {
      key: 'monetization',
      label: 'An toàn Kiếm tiền Quỹ Shorts',
      score: safetyScore,
      feedback: 'Hoạt hình vẽ bằng code nguyên bản 100%, đủ điều kiện chia sẻ doanh thu Shorts.',
    },
  ];
  const ytsOverall = Math.round(ytsDims.reduce((a, d) => a + d.score, 0) / ytsDims.length);

  // ---------------- FACEBOOK REELS EVALUATION ----------------
  // Reels tự phát không tiếng trên News Feed → chữ/phụ đề trong 3s đầu quan trọng hơn.
  // Người xem Facebook VN lớn tuổi hơn TikTok, chuộng nội dung "đáng chia sẻ" cho người thân.
  const hasShareCta = FB_SHARE_CTA_RE.test(lastText);
  const firstSceneHasText = Boolean(firstScene && firstScene.texts.length > 0);
  const fbHook = Math.min(
    99,
    hookScoreBase +
      (firstScene && firstScene.duration <= 3.5 ? 5 : -6) +
      (firstSceneHasText ? 6 : -4) +
      (project.showSubtitles ? 4 : -10)
  );
  const fbPacing =
    avgSceneDurationSec <= 5
      ? 90
      : Math.max(35, Math.round(90 - (avgSceneDurationSec - 5) * 9));
  let fbDurationScore = 60;
  if (totalDurationSec >= 30 && totalDurationSec <= 90) fbDurationScore = 95;
  else if (totalDurationSec >= 15 && totalDurationSec < 30) fbDurationScore = 80;
  else if (totalDurationSec <= 180) fbDurationScore = 70;
  else fbDurationScore = 38;

  const fbDims: EvaluationDimension[] = [
    {
      key: 'hook',
      label: 'Hook 3s khi tự phát không tiếng',
      score: Math.max(15, fbHook),
      feedback: !project.showSubtitles
        ? 'Reels tự phát KHÔNG tiếng trên bảng tin — hãy bật phụ đề để người xem hiểu ngay.'
        : firstSceneHasText
          ? 'Có thẻ chữ ở cảnh 1 + phụ đề — người xem hiểu nội dung kể cả khi tắt tiếng.'
          : 'Thêm thẻ chữ to ở cảnh 1 để níu người xem đang lướt không bật tiếng.',
    },
    {
      key: 'pacing',
      label: 'Nhịp dọc 9:16 (3–5s/cảnh)',
      score: Math.max(20, Math.min(98, fbPacing + ttAspectBonus)),
      feedback: `${avgSceneDurationSec.toFixed(1)}s/cảnh (${project.aspectRatio}). Facebook Reels ưu tiên khung dọc 9:16, nhịp chậm hơn TikTok một chút.`,
    },
    {
      key: 'duration',
      label: 'Độ dài tối ưu Reels (30–90s)',
      score: fbDurationScore,
      feedback:
        totalDurationSec > 90
          ? 'Dài hơn vùng vàng của Reels — hãy tạo bản cắt ngắn 9:16 để đăng Facebook.'
          : 'Thời lượng phù hợp để người xem xem hết và chia sẻ lại.',
    },
    {
      key: 'structure',
      label: 'Tỷ lệ Chia sẻ (Share) & Bình luận',
      score: hasShareCta ? 94 : hasCta ? 74 : 58,
      feedback: hasShareCta
        ? 'Có lời mời chia sẻ — đúng động lực lan truyền mạnh nhất trên Facebook.'
        : 'Facebook đẩy mạnh nội dung được chia sẻ. Thêm câu "Chia sẻ cho người cần biết điều này" ở cuối.',
    },
    {
      key: 'monetization',
      label: 'Nội dung nguyên bản & Kiếm tiền Facebook',
      score: safetyScore,
      feedback:
        'Hoạt hình vẽ bằng code là nội dung gốc — tránh lỗi "nội dung không nguyên bản" khi tham gia kiếm tiền trên Facebook.',
    },
  ];
  const fbOverall = Math.round(fbDims.reduce((a, d) => a + d.score, 0) / fbDims.length);

  // Improvements per scene
  const ytImprovements: ChannelImprovement[] = [];
  const ytsImprovements: ChannelImprovement[] = [];
  const ttImprovements: ChannelImprovement[] = [];
  const fbImprovements: ChannelImprovement[] = [];

  let consecutiveSameBg = 0;
  for (let i = 1; i < project.scenes.length; i++) {
    if (project.scenes[i].backgroundId === project.scenes[i - 1].backgroundId) {
      consecutiveSameBg++;
    }
  }
  const minVariety = Math.min(4, Math.ceil(project.scenes.length * 0.6));
  if (project.scenes.length >= 3 && (consecutiveSameBg > 0 || uniqueBackgrounds < minVariety)) {
    const bgImp = (plat: 'yt' | 'yts' | 'tt' | 'fb'): ChannelImprovement => ({
      id: `imp-${plat}-divbg`,
      text:
        consecutiveSameBg > 0
          ? `Có ${consecutiveSameBg} cặp cảnh liên tiếp dùng trùng bối cảnh — nên đổi nền đa dạng cho từng timeframe.`
          : `Mới dùng ${uniqueBackgrounds} bối cảnh cho ${project.scenes.length} cảnh — nên tăng đa dạng bối cảnh & ánh sáng.`,
      action: 'DIVERSIFY_BACKGROUNDS',
      actionLabel: '🎨 Đa dạng bối cảnh',
    });
    ytImprovements.push(bgImp('yt'));
    ytsImprovements.push(bgImp('yts'));
    ttImprovements.push(bgImp('tt'));
    fbImprovements.push(bgImp('fb'));
  }

  if (hookScoreBase < 75 && firstScene) {
    ytImprovements.push({
      id: `imp-yt-hook-${firstScene.id}`,
      sceneId: firstScene.id,
      sceneTitle: firstScene.title,
      text: 'Viết lại câu mở đầu cảnh 1 theo công thức gây tò mò (số liệu lạ, câu hỏi ngược hoặc cảnh báo).',
      action: 'STRENGTHEN_HOOK_YT',
      actionLabel: '⚡ Tự sửa Hook',
    });
    const shortHookImp = (plat: 'tt' | 'yts' | 'fb'): ChannelImprovement => ({
      id: `imp-${plat}-hook-${firstScene.id}`,
      sceneId: firstScene.id,
      sceneTitle: firstScene.title,
      text: 'Rút gọn cảnh 1 xuống ≤ 3 giây và thêm thẻ chữ to màu vàng ở giữa màn hình.',
      action: 'TIGHTEN_HOOK_TIKTOK',
      actionLabel: '⚡ Rút gọn 3s + Chữ',
    });
    ttImprovements.push(shortHookImp('tt'));
    ytsImprovements.push(shortHookImp('yts'));
    fbImprovements.push(shortHookImp('fb'));
  }

  if (!project.showSubtitles) {
    fbImprovements.unshift({
      id: 'imp-fb-subtitles',
      text: 'Reels trên Facebook tự phát không tiếng — bật phụ đề để người xem đọc được lời thoại.',
      action: 'ENABLE_SUBTITLES',
      actionLabel: '⚡ Bật phụ đề',
    });
  }

  for (const s of project.scenes) {
    if (s.duration > 8 && s.props.length === 0) {
      ytImprovements.push({
        id: `imp-yt-prop-${s.id}`,
        sceneId: s.id,
        sceneTitle: s.title,
        text: `Cảnh "${s.title}" dài ${s.duration.toFixed(1)}s chưa có đạo cụ/thẻ chữ minh họa.`,
        action: 'ADD_VISUAL_PROP',
        actionLabel: '⚡ Thêm đạo cụ & Zoom',
      });
    }
    if (s.duration > 5) {
      const paceImp = (plat: 'tt' | 'yts' | 'fb'): ChannelImprovement => ({
        id: `imp-${plat}-pace-${s.id}`,
        sceneId: s.id,
        sceneTitle: s.title,
        text: `Cảnh "${s.title}" (${s.duration.toFixed(1)}s) hơi chậm cho video ngắn — nên tách đôi hoặc tăng tốc độ đọc 1.15x.`,
        action: 'SPLIT_OR_SPEEDUP_TIKTOK',
        actionLabel: s.duration >= 6.2 ? '⚡ Tự tách đôi cảnh' : '⚡ Tăng nhịp ≤4.5s',
      });
      ttImprovements.push(paceImp('tt'));
      ytsImprovements.push(paceImp('yts'));
      if (s.duration > 6) fbImprovements.push(paceImp('fb'));
    }
  }

  if (!hasCta && lastScene) {
    const ctaImp = (plat: 'yt' | 'tt'): ChannelImprovement => ({
      id: `imp-${plat}-cta-${lastScene.id}`,
      sceneId: lastScene.id,
      sceneTitle: lastScene.title,
      text: 'Thêm câu hỏi mở / lời kêu gọi theo dõi ở cảnh cuối để kéo bình luận.',
      action: 'ADD_CTA_ENDING',
      actionLabel: '⚡ Thêm CTA cuối',
    });
    ytImprovements.push(ctaImp('yt'));
    ttImprovements.push(ctaImp('tt'));
  }

  if (!hasShareCta && lastScene) {
    fbImprovements.push({
      id: `imp-fb-share-${lastScene.id}`,
      sceneId: lastScene.id,
      sceneTitle: lastScene.title,
      text: 'Thêm lời mời "Chia sẻ cho người cần biết điều này" ở cảnh cuối — lượt chia sẻ là tín hiệu mạnh nhất để Facebook đẩy Reels.',
      action: 'ADD_SHARE_CTA_FACEBOOK',
      actionLabel: '⚡ Thêm lời mời chia sẻ',
    });
  }

  if (!hasRelatedCta && lastScene) {
    ytsImprovements.push({
      id: `imp-yts-related-${lastScene.id}`,
      sceneId: lastScene.id,
      sceneTitle: lastScene.title,
      text: 'Thêm câu dẫn "Bấm video liên quan bên dưới" để kéo view từ Shorts sang video dài.',
      action: 'ADD_RELATED_VIDEO_CTA',
      actionLabel: '⚡ Thêm cầu nối Video dài',
    });
  }

  if (totalDurationSec > 120) {
    ttImprovements.unshift({
      id: 'imp-tt-shortcut',
      text: 'Video này phù hợp làm tập chính trên YouTube. Hãy bấm "Tạo bản cắt ngắn 9:16" để xuất riêng clip 45–60s đăng TikTok kéo view về kênh!',
      action: 'CREATE_SHORT_CUT_9_16',
      actionLabel: '✂ Tạo bản 9:16',
    });
    ytsImprovements.unshift({
      id: 'imp-yts-shortcut',
      text: 'Video đang dài hơn chuẩn YouTube Shorts. Hãy tạo bản cắt ngắn 9:16 (~45s) rồi gắn làm Video Liên Quan!',
      action: 'CREATE_SHORT_CUT_9_16',
      actionLabel: '✂ Tạo bản Shorts 9:16',
    });
    fbImprovements.unshift({
      id: 'imp-fb-shortcut',
      text: 'Video dài hơn chuẩn Reels. Hãy tạo bản cắt ngắn 9:16 (~45–60s) để đăng Facebook Reels và dẫn người xem về video đầy đủ.',
      action: 'CREATE_SHORT_CUT_9_16',
      actionLabel: '✂ Tạo bản Reels 9:16',
    });
  }

  // Packaging SEO
  const nicheInfo = NICHE_PACKS[project.niche] ?? NICHE_PACKS.history;
  const bounds = getSceneBounds(project);
  const chaptersText =
    project.chapters.length > 0
      ? project.chapters
          .map((ch) => {
            const idx = project.scenes.findIndex((s) => s.chapterId === ch.id);
            const t = idx >= 0 && bounds[idx] ? bounds[idx].startSec : 0;
            const mm = String(Math.floor(t / 60)).padStart(2, '0');
            const ss = String(Math.floor(t % 60)).padStart(2, '0');
            return `${mm}:${ss} ${ch.title}`;
          })
          .join('\n')
      : bounds
          .slice(0, 8)
          .map((b, i) => {
            const mm = String(Math.floor(b.startSec / 60)).padStart(2, '0');
            const ss = String(Math.floor(b.startSec % 60)).padStart(2, '0');
            return `${mm}:${ss} ${project.scenes[i]?.title ?? ''}`;
          })
          .join('\n');

  const cleanTitle = project.title.trim();
  const titleIdeas = [
    `${cleanTitle} — Sự thật ít ai ngờ tới!`,
    `Giải mã: ${cleanTitle} (Hoạt hình dễ hiểu)`,
    `Vì sao ${cleanTitle.charAt(0).toLowerCase() + cleanTitle.slice(1)}?`,
    `Đừng bỏ qua điều này về ${cleanTitle}`,
  ];

  const hashtags = [
    `#${nicheInfo.shortName.replace(/\s+/g, '')}`,
    '#hoathinhkienthuc',
    '#kienthucthuvi',
    '#xuonghoathinhcode',
    '#learnontiktok',
  ];
  const nicheTag = `#${nicheInfo.shortName.replace(/\s+/g, '')}`;
  const firstLine = (firstHookText || cleanTitle).trim();

  return {
    youtube: {
      platform: 'youtube',
      overallScore: ytOverall,
      verdict: getVerdict(ytOverall),
      dimensions: ytDims,
      strengths: [
        uniqueBackgrounds >= 3 ? `Đa dạng ${uniqueBackgrounds} bối cảnh giúp giữ mắt người xem.` : 'Nhân vật đồng nhất 100% xuyên suốt.',
        patternInterruptPerMin >= 4 ? `Mật độ điểm nhấn cao (${patternInterruptPerMin}/phút).` : 'Cấu trúc lời thoại rõ ràng.',
      ],
      improvements: ytImprovements.slice(0, 6),
    },
    youtubeShorts: {
      platform: 'youtube_shorts',
      overallScore: ytsOverall,
      verdict: getVerdict(ytsOverall),
      dimensions: ytsDims,
      strengths: [
        'Định dạng hoạt hình vẽ bằng code giữ tỷ lệ giữ chân cao trên kệ Shorts.',
        project.aspectRatio === '9:16' ? 'Đã đúng khung dọc 9:16.' : 'Có thể chuyển sang 9:16 chỉ 1 chạm.',
      ],
      improvements: ytsImprovements.slice(0, 6),
    },
    tiktok: {
      platform: 'tiktok',
      overallScore: ttOverall,
      verdict: getVerdict(ttOverall),
      dimensions: ttDims,
      strengths: [
        'Phong cách hoạt hình vẽ tay dễ nhận diện ngay trên feed lướt nhanh.',
        project.showSubtitles ? 'Có sẵn phụ đề đậm dễ đọc khi người xem tắt tiếng.' : 'Lời thoại tự nhiên.',
      ],
      improvements: ttImprovements.slice(0, 6),
    },
    facebookReels: {
      platform: 'facebook_reels',
      overallScore: fbOverall,
      verdict: getVerdict(fbOverall),
      dimensions: fbDims,
      strengths: [
        'Hoạt hình nguyên bản dễ nổi bật giữa bảng tin toàn ảnh chụp & video quay lại.',
        project.showSubtitles
          ? 'Có phụ đề — xem tốt kể cả khi tự phát không tiếng.'
          : 'Bật phụ đề chỉ 1 chạm trong gợi ý bên dưới.',
      ],
      improvements: fbImprovements.slice(0, 6),
    },
    stats: {
      totalDurationSec,
      sceneCount: project.scenes.length,
      avgSceneDurationSec: Number(avgSceneDurationSec.toFixed(1)),
      totalWords,
      wpm,
      patternInterruptPerMin,
      uniqueBackgrounds,
    },
    packaging: {
      titleIdeas,
      thumbnailConcept: `Dùng nút "Ảnh bìa / Thumbnail" tại cảnh cao trào có nhân vật chính biểu cảm ngạc nhiên/suy tư, thêm chữ 3–4 từ màu vàng viền đen.`,
      descriptionTemplate: `${cleanTitle}\n\nTrong video hôm nay, chúng ta cùng khám phá chi tiết câu chuyện thú vị này qua hoạt hình trực quan.\n\n⏱️ Mốc thời gian:\n${chaptersText}\n\n📚 Nguồn tham khảo:\n${project.sources.map((s) => `- ${s.title}${s.url ? ` (${s.url})` : ''}`).join('\n') || '- Tổng hợp tư liệu nghiên cứu'}\n\n${hashtags.join(' ')}`,
      hashtags,
      chaptersText,
      shortsPackaging: {
        title: `${cleanTitle.slice(0, 44)} #shorts`,
        hashtags: ['#shorts', `#${nicheInfo.shortName.replace(/\s+/g, '')}`, '#kienthucthuvi'],
        relatedVideoHook: `Bấm vào video liên quan bên dưới để xem bản đầy đủ chi tiết hơn nhé!`,
      },
      facebookPackaging: {
        caption: `${firstLine}\n\n👉 ${cleanTitle} — xem hết để biết câu trả lời!\n💬 Bạn đã biết điều này chưa? Bình luận cho mình biết nhé.\n🔁 Chia sẻ cho người cần biết điều này!`,
        hashtags: ['#reels', nicheTag, '#kienthucthuvi', '#hoathinh'],
        shareHook: 'Chia sẻ video này cho người bạn nghĩ sẽ thấy thú vị nhé!',
      },
    },
  };
}

/**
 * Generates a punchy 9:16 TikTok/Shorts cut from a longer 16:9 YouTube project.
 */
export function createShortCutFromProject(project: MovieProject): MovieProject {
  const cloned: MovieProject = JSON.parse(JSON.stringify(project));
  cloned.id = `${project.id}-short-${Date.now().toString(36)}`;
  cloned.title = `${project.title} (Bản Short 9:16)`;
  cloned.aspectRatio = '9:16';
  cloned.updatedAt = new Date().toISOString();

  // Keep hook (scene 0) + up to 5 highest-density scenes + final cliffhanger/CTA
  const sourceScenes = project.scenes;
  let selected: Scene[] = [];
  if (sourceScenes.length <= 7) {
    selected = sourceScenes.map((s) => JSON.parse(JSON.stringify(s)));
  } else {
    const middle = sourceScenes.slice(1, -1);
    const scoredMiddle = middle
      .map((s, idx) => ({
        s,
        idx,
        score: s.props.length * 2 + s.texts.length * 2 + s.dialogues.length,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .sort((a, b) => a.idx - b.idx)
      .map((x) => x.s);

    selected = [
      JSON.parse(JSON.stringify(sourceScenes[0])),
      ...scoredMiddle.map((s) => JSON.parse(JSON.stringify(s))),
      JSON.parse(JSON.stringify(sourceScenes[sourceScenes.length - 1])),
    ];
  }

  // Tighten pacing for 9:16 Shorts/TikTok
  for (const sc of selected) {
    sc.duration = Math.max(2.5, Math.min(5.5, sc.duration));
    for (const tc of sc.texts) {
      tc.x = 0.5;
      if (tc.y > 0.72) tc.y = 0.22;
    }
    if (sc.actors.length > 2) {
      sc.actors = sc.actors.slice(0, 2);
    }
    if (sc.actors.length === 2) {
      sc.actors[0].x = 0.3;
      sc.actors[1].x = 0.7;
    } else if (sc.actors.length === 1) {
      sc.actors[0].x = 0.5;
    }
  }

  cloned.scenes = selected;
  cloned.chapters = [{ id: 'ch-short', title: 'Bản cắt ngắn TikTok / Shorts' }];
  cloned.scenes.forEach((s) => (s.chapterId = 'ch-short'));
  return cloned;
}

function splitTextInHalf(text: string): [string, string] {
  const clean = text.trim();
  if (!clean) return ['', ''];
  // Prefer splitting near a punctuation break closest to the middle
  const mid = Math.floor(clean.length / 2);
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 4; i < clean.length - 4; i++) {
    if ('.!?;,'.includes(clean[i])) {
      const dist = Math.abs(i - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i + 1;
      }
    }
  }
  if (bestIdx > 0 && bestDist < clean.length * 0.32) {
    return [clean.slice(0, bestIdx).trim(), clean.slice(bestIdx).trim()];
  }
  const words = clean.split(/\s+/);
  if (words.length < 2) return [clean, clean];
  const halfW = Math.ceil(words.length / 2);
  return [words.slice(0, halfW).join(' '), words.slice(halfW).join(' ')];
}

function stripWeakGreeting(text: string): string {
  return text
    .replace(
      /^(xin chào( các bạn| mọi người)?|chào mừng( các bạn)?|hello( mọi người)?|hi mọi người|hôm nay mình sẽ|trong video này( chúng ta sẽ)?)[,!.:;\s-]*/i,
      ''
    )
    .trim();
}

function ensureHookBanner(scene: Scene, titleText: string) {
  if (scene.texts.length > 0) return;
  const shortBanner =
    titleText.split(/\s+/).slice(0, 6).join(' ').toUpperCase() || 'SỰ THẬT ÍT AI BIẾT!';
  scene.texts.push({
    id: `txt_hook_${Date.now().toString(36)}`,
    text: shortBanner,
    startTime: 0.1,
    duration: Math.min(2.8, scene.duration),
    x: 0.5,
    y: 0.2,
    fontSize: 48,
    color: '#fef08a',
    bgColor: '#dc2626',
    style: 'banner',
    effect: 'pop',
  });
}

/**
 * Applies a single channel-optimization suggestion directly to a cloned MovieProject.
 */
export const PLATFORM_LABELS: Record<PlatformId, string> = {
  youtube: 'YouTube',
  youtube_shorts: 'YouTube Shorts',
  tiktok: 'TikTok',
  facebook_reels: 'Facebook Reels',
};

export function getPlatformEvaluation(
  ev: ChannelEvaluation,
  platform: PlatformId
): PlatformEvaluation {
  if (platform === 'youtube') return ev.youtube;
  if (platform === 'youtube_shorts') return ev.youtubeShorts;
  if (platform === 'tiktok') return ev.tiktok;
  return ev.facebookReels;
}

export function applyChannelImprovement(
  project: MovieProject,
  imp: ChannelImprovement
): { project: MovieProject; summary: string } {
  const next: MovieProject = JSON.parse(JSON.stringify(project));
  next.updatedAt = new Date().toISOString();

  if (imp.action === 'CREATE_SHORT_CUT_9_16') {
    return {
      project: createShortCutFromProject(next),
      summary: 'Đã tạo bản cắt ngắn 9:16 cho TikTok / Shorts!',
    };
  }

  if (imp.action === 'ENABLE_SUBTITLES') {
    next.showSubtitles = true;
    return { project: next, summary: 'Đã bật phụ đề cho toàn bộ video (hợp Reels tự phát không tiếng)!' };
  }

  if (imp.action === 'DIVERSIFY_BACKGROUNDS') {
    const diversified = diversifyProjectBackgrounds(next);
    const uniqueCount = new Set(diversified.scenes.map((s) => s.backgroundId)).size;
    return {
      project: diversified,
      summary: `Đã phối lại ${uniqueCount} bối cảnh khác nhau + ánh sáng & hiệu ứng không khí cho ${diversified.scenes.length} cảnh!`,
    };
  }

  if (imp.action === 'STRENGTHEN_HOOK_YT') {
    const sc = next.scenes[0];
    if (sc) {
      if (sc.dialogues.length === 0) {
        sc.dialogues.push({
          id: `dlg_hook_${Date.now().toString(36)}`,
          characterId: 'narrator',
          speakerName: 'Người kể',
          text: `Sự thật bất ngờ về ${next.title} — tại sao ít ai nhận ra điều này?`,
          startTime: 0.15,
          duration: 3.5,
        });
      } else {
        const d0 = sc.dialogues[0];
        let cleaned = stripWeakGreeting(d0.text);
        if (!cleaned) {
          cleaned = `Sự thật ít ai biết về ${next.title} sẽ khiến bạn bất ngờ!`;
        } else if (!HOOK_TRIGGER_PATTERNS.some((re) => re.test(cleaned))) {
          cleaned = `Sự thật ít ai ngờ tới: ${cleaned.charAt(0).toLowerCase() + cleaned.slice(1)}`;
        }
        d0.text = cleaned;
        delete d0.audioUrl;
        delete d0.audioHash;
        delete d0.audioDuration;
        delete d0.wordTimings;
      }
      ensureHookBanner(sc, next.title);
      sc.camera = { startZoom: 1.0, endZoom: 1.08, panX: 0, panY: 0 };
    }
    return {
      project: next,
      summary: 'Đã sửa lại Hook cảnh 1 theo công thức gây tò mò + thêm chữ nhấn mạnh!',
    };
  }

  if (imp.action === 'TIGHTEN_HOOK_TIKTOK') {
    const sc = next.scenes[0];
    if (sc) {
      sc.duration = Math.min(3.2, Math.max(2.4, sc.duration));
      if (sc.dialogues[0]) {
        const d0 = sc.dialogues[0];
        const cleaned = stripWeakGreeting(d0.text);
        if (cleaned && cleaned !== d0.text) {
          d0.text = cleaned;
        }
        if (!HOOK_TRIGGER_PATTERNS.some((re) => re.test(d0.text))) {
          d0.text = `Bí mật ít ai biết: ${d0.text}`;
        }
        d0.rate = Math.max(1.12, d0.rate ?? next.narratorRate ?? 1);
        d0.startTime = 0.1;
        d0.duration = Math.max(1.8, Number((sc.duration - 0.25).toFixed(1)));
        delete d0.audioUrl;
        delete d0.audioHash;
        delete d0.audioDuration;
        delete d0.wordTimings;
      }
      ensureHookBanner(sc, next.title);
      sc.camera = { startZoom: 1.0, endZoom: 1.1, panX: 0, panY: 0 };
    }
    return {
      project: next,
      summary: 'Đã rút gọn cảnh 1 xuống ≤ 3.2s, tăng nhịp đọc & thêm chữ vàng Hook!',
    };
  }

  if (imp.action === 'ADD_VISUAL_PROP') {
    const sIdx = next.scenes.findIndex((s) => s.id === imp.sceneId);
    if (sIdx >= 0) {
      const sc = next.scenes[sIdx];
      const nichePack = NICHE_PACKS[next.niche] ?? NICHE_PACKS.history;
      const propId = nichePack.recommendedProps[sIdx % nichePack.recommendedProps.length] || 'bong_den';
      sc.props.push({
        id: `prp_opt_${Date.now().toString(36)}_${sIdx}`,
        propId,
        x: 0.68,
        y: 0.44,
        scale: 1.05,
        startTime: 0.4,
        duration: Math.max(2.0, Number((sc.duration - 0.6).toFixed(1))),
        sfx: 'pop',
        entrance: 'pop',
      });
      sc.camera = { startZoom: 1.0, endZoom: 1.07, panX: 0, panY: -0.01 };
      return {
        project: next,
        summary: `Đã thêm đạo cụ minh họa & zoom nhẹ cho cảnh "${sc.title}"!`,
      };
    }
  }

  if (imp.action === 'SPLIT_OR_SPEEDUP_TIKTOK') {
    const sIdx = next.scenes.findIndex((s) => s.id === imp.sceneId);
    if (sIdx >= 0) {
      const sc = next.scenes[sIdx];
      if (sc.duration >= 6.2) {
        // Split into 2 brisk scenes (<= 4.5s each)
        const partB: Scene = JSON.parse(JSON.stringify(sc));
        const halfDur = Math.min(4.5, Math.max(2.8, Number((sc.duration / 2).toFixed(1))));
        sc.duration = halfDur;
        sc.title = `${sc.title} (1)`;
        sc.camera = { startZoom: 1.0, endZoom: 1.07, panX: 0, panY: 0 };

        partB.id = `${sc.id}_p2_${Date.now().toString(36)}`;
        partB.title = `${partB.title} (2)`;
        partB.duration = halfDur;
        partB.camera = { startZoom: 1.06, endZoom: 1.0, panX: 0, panY: 0 };
        const afterBg = sIdx + 1 < next.scenes.length ? next.scenes[sIdx + 1].backgroundId : '';
        partB.backgroundId = pickNextDiverseBackground(
          next.niche,
          [sc.backgroundId, afterBg],
          `${partB.title} ${partB.dialogues.map((d) => d.text).join(' ')}`,
          sIdx + 1
        );

        if (sc.dialogues.length === 1) {
          const [t1, t2] = splitTextInHalf(sc.dialogues[0].text);
          const origRate = Math.max(1.1, sc.dialogues[0].rate ?? next.narratorRate ?? 1);
          sc.dialogues[0].text = t1;
          sc.dialogues[0].rate = origRate;
          sc.dialogues[0].startTime = 0.1;
          sc.dialogues[0].duration = Math.max(1.5, Number((halfDur - 0.25).toFixed(1)));
          delete sc.dialogues[0].audioUrl;
          delete sc.dialogues[0].audioHash;
          delete sc.dialogues[0].audioDuration;
          delete sc.dialogues[0].wordTimings;

          partB.dialogues[0].id = `${partB.dialogues[0].id}_p2`;
          partB.dialogues[0].text = t2;
          partB.dialogues[0].rate = origRate;
          partB.dialogues[0].startTime = 0.1;
          partB.dialogues[0].duration = Math.max(1.5, Number((halfDur - 0.25).toFixed(1)));
          delete partB.dialogues[0].audioUrl;
          delete partB.dialogues[0].audioHash;
          delete partB.dialogues[0].audioDuration;
          delete partB.dialogues[0].wordTimings;
        } else if (sc.dialogues.length >= 2) {
          const midD = Math.ceil(sc.dialogues.length / 2);
          sc.dialogues = sc.dialogues.slice(0, midD);
          partB.dialogues = partB.dialogues.slice(midD).map((d, i) => ({
            ...d,
            id: `${d.id}_p2`,
            startTime: i === 0 ? 0.1 : Math.max(0.1, d.startTime - halfDur),
          }));
        }

        // Keep props/texts inside bounds
        sc.props = sc.props.map((p) => ({ ...p, duration: Math.min(p.duration, halfDur) }));
        sc.texts = sc.texts.map((t) => ({ ...t, duration: Math.min(t.duration, halfDur) }));
        partB.props = partB.props.map((p) => ({
          ...p,
          id: `${p.id}_p2`,
          startTime: 0.2,
          duration: Math.min(p.duration, halfDur - 0.2),
        }));
        partB.texts = partB.texts.map((t) => ({
          ...t,
          id: `${t.id}_p2`,
          startTime: 0.1,
          duration: Math.min(t.duration, halfDur - 0.1),
        }));

        next.scenes.splice(sIdx + 1, 0, partB);
        return {
          project: next,
          summary: `Đã tách đôi cảnh "${sc.title.replace(' (1)', '')}" thành 2 cảnh nhịp nhanh (${halfDur}s/cảnh)!`,
        };
      }

      // 5.0 < duration < 6.2: boost speech rate to 1.15x and tighten duration <= 4.5s
      const targetDur = Math.min(4.5, Math.max(3.2, Number((sc.duration / 1.25).toFixed(1))));
      const ratio = targetDur / Math.max(1, sc.duration);
      sc.duration = targetDur;
      sc.camera = { startZoom: 1.0, endZoom: 1.07, panX: 0, panY: 0 };
      for (const d of sc.dialogues) {
        d.rate = Math.max(1.15, Number(((d.rate ?? next.narratorRate ?? 1) * 1.12).toFixed(2)));
        d.startTime = Number((d.startTime * ratio).toFixed(2));
        d.duration = Math.max(1.2, Number((d.duration * ratio).toFixed(2)));
        delete d.audioUrl;
        delete d.audioHash;
        delete d.audioDuration;
        delete d.wordTimings;
      }
      for (const t of sc.texts) {
        t.startTime = Math.min(targetDur - 0.5, Number((t.startTime * ratio).toFixed(2)));
        t.duration = Math.min(targetDur - t.startTime, Number((t.duration * ratio).toFixed(2)));
      }
      for (const p of sc.props) {
        p.startTime = Math.min(targetDur - 0.5, Number((p.startTime * ratio).toFixed(2)));
        p.duration = Math.min(targetDur - p.startTime, Number((p.duration * ratio).toFixed(2)));
      }
      return {
        project: next,
        summary: `Đã tăng tốc độ đọc 1.15x & rút cảnh "${sc.title}" xuống ${targetDur}s cho TikTok!`,
      };
    }
  }

  if (
    imp.action === 'ADD_CTA_ENDING' ||
    imp.action === 'ADD_RELATED_VIDEO_CTA' ||
    imp.action === 'ADD_SHARE_CTA_FACEBOOK'
  ) {
    const last = next.scenes[next.scenes.length - 1];
    if (last) {
      const ctaSentence =
        imp.action === 'ADD_RELATED_VIDEO_CTA'
          ? 'Xem ngay video đầy đủ ở mục liên quan bên dưới và đăng ký kênh nhé!'
          : imp.action === 'ADD_SHARE_CTA_FACEBOOK'
            ? 'Chia sẻ video này cho người cần biết điều này và theo dõi trang để xem tập tiếp nhé!'
            : next.aspectRatio === '9:16'
            ? 'Bạn nghĩ sao về điều này? Follow và bình luận ý kiến bên dưới nhé!'
            : 'Bạn nghĩ sao về câu chuyện này? Hãy bình luận ý kiến và đăng ký kênh để đón xem tập tiếp theo nhé!';
      if (last.dialogues.length > 0) {
        const dLast = last.dialogues[last.dialogues.length - 1];
        const alreadyHas =
          imp.action === 'ADD_SHARE_CTA_FACEBOOK'
            ? FB_SHARE_CTA_RE.test(dLast.text)
            : /video liên quan|đăng ký|theo dõi|follow|bình luận|comment|bạn nghĩ sao/i.test(dLast.text);
        if (!alreadyHas) {
          dLast.text = `${dLast.text.trim().replace(/[.!?]+$/, '')}. ${ctaSentence}`;
          dLast.duration = Number((dLast.duration + 2.2).toFixed(1));
          last.duration = Math.max(last.duration, Number((dLast.startTime + dLast.duration + 0.3).toFixed(1)));
          delete dLast.audioUrl;
          delete dLast.audioHash;
          delete dLast.audioDuration;
          delete dLast.wordTimings;
        }
      } else {
        last.dialogues.push({
          id: `dlg_cta_${Date.now().toString(36)}`,
          characterId: 'narrator',
          speakerName: 'Người kể',
          text: ctaSentence,
          startTime: 0.2,
          duration: 3.5,
        });
      }
      return {
        project: next,
        summary:
          imp.action === 'ADD_RELATED_VIDEO_CTA'
            ? 'Đã thêm câu dẫn bấm Video liên quan bên dưới cho YouTube Shorts!'
            : imp.action === 'ADD_SHARE_CTA_FACEBOOK'
              ? 'Đã thêm lời mời chia sẻ ở cảnh cuối cho Facebook Reels!'
              : 'Đã thêm lời kêu gọi bình luận & theo dõi ở cảnh cuối!',
      };
    }
  }

  return { project: next, summary: 'Đã cập nhật kịch bản.' };
}

/**
 * Applies all auto-fixable suggestions for a given platform in one click.
 */
export function applyAllPlatformImprovements(
  project: MovieProject,
  platform: PlatformId
): { project: MovieProject; appliedCount: number; summary: string } {
  const evalBefore = evaluateProjectForChannels(project);
  const imps = getPlatformEvaluation(evalBefore, platform).improvements.filter((i) => i.action !== 'CREATE_SHORT_CUT_9_16');

  let cur = project;
  let count = 0;
  for (const imp of imps) {
    const res = applyChannelImprovement(cur, imp);
    cur = res.project;
    count++;
  }

  const label = PLATFORM_LABELS[platform];

  return {
    project: cur,
    appliedCount: count,
    summary:
      count > 0
        ? `Đã tự động tối ưu ${count} mục cho ${label}! (Bấm "Tạo toàn bộ giọng đọc TTS" để cập nhật âm thanh mới)`
        : 'Kịch bản đã đạt tối ưu cho nền tảng này!',
  };
}

/**
 * Automatically repositions actors and text banners cleanly when switching 16:9 <-> 9:16.
 */
export function autoReframeProjectForAspect(
  project: MovieProject,
  targetAspect: '16:9' | '9:16'
): MovieProject {
  const next: MovieProject = JSON.parse(JSON.stringify(project));
  next.aspectRatio = targetAspect;
  next.updatedAt = new Date().toISOString();
  for (const sc of next.scenes) {
    if (targetAspect === '9:16') {
      for (const tc of sc.texts) {
        tc.x = 0.5;
        if (tc.y > 0.72) tc.y = 0.2;
      }
      if (sc.actors.length === 1) sc.actors[0].x = 0.5;
      else if (sc.actors.length >= 2) {
        sc.actors[0].x = 0.32;
        sc.actors[1].x = 0.68;
      }
    } else {
      if (sc.actors.length === 2) {
        sc.actors[0].x = 0.35;
        sc.actors[1].x = 0.65;
      }
    }
  }
  return next;
}
