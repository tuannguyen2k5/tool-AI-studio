import type { ChannelProfile } from '../types.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';

export interface PlaybookStage {
  id: string;
  stepNumber: number;
  title: string;
  subtitle: string;
  keyPoints: string[];
  proTips: string[];
}

export interface HookFormula {
  id: string;
  name: string;
  template: string;
  example: string;
  bestFor: string;
}

export type PlaybookTargetTab =
  | 'home'
  | 'onboarding'
  | 'create'
  | 'script'
  | 'studio'
  | 'characters'
  | 'playbook';

export interface ThirtyDayTask {
  id: string;
  week: 1 | 2 | 3 | 4;
  title: string;
  detail: string;
  targetTab?: PlaybookTargetTab;
}

export const PLAYBOOK_STAGES: PlaybookStage[] = [
  {
    id: 'stage-1',
    stepNumber: 1,
    title: 'Chọn Ngách & Định Vị Kênh Rõ Ràng',
    subtitle: 'Tránh kênh "tạp nham" — Thuật toán cần biết ai là khán giả của bạn',
    keyPoints: [
      'Chọn 1 ngách chính (ví dụ Lịch sử hoặc Tài chính) và tối đa 1 ngách phụ bổ trợ để thuật toán phân phối đúng tệp.',
      'Lập danh sách 20 ý tưởng đầu tiên theo 3 nhóm: Chủ đề tò mò phổ biến (kéo view mới), Chủ đề chuyên sâu 10–25 phút (cày giờ xem), và Bản cắt ngắn 9:16 (kéo sub từ TikTok/Shorts).',
      'Kiểm tra đối thủ trong ngách: xem 5 video triệu view của họ để học cách đặt câu hỏi mở đầu, không sao chép nguyên văn.',
    ],
    proTips: [
      'Với YouTube muốn kiếm tiền nhanh từ AdSense: Tài chính, Công nghệ AI và Khoa học có RPM cao gấp 2–4 lần giải trí.',
      'Với TikTok muốn lên kênh nhanh trong 14 ngày đầu: Lịch sử bí ẩn, Tâm lý hành vi và Mẹo tài chính rất dễ đạt tỷ lệ Save/Share cao.',
      'Với Facebook Reels: người xem thường lớn tuổi hơn TikTok — chủ đề sức khỏe, gia đình, tiền bạc, lịch sử và bài học cuộc sống dễ được chia sẻ cho người thân.',
    ],
  },
  {
    id: 'stage-2',
    stepNumber: 2,
    title: 'Xây Nhận Diện Thương Hiệu Đồng Nhất (Brand Kit)',
    subtitle: 'Khán giả nhận ra video của bạn trong 0.5 giây đầu tiên',
    keyPoints: [
      'Tạo 1–2 nhân vật Linh vật (MC) cố định trong tab Xưởng Nhân Vật và lưu vào Thư viện chung. Nhân vật vẽ bằng code giúp không bao giờ bị lệch mặt giữa 100 tập phim.',
      'Cố định 1 Kiểu vẽ (ví dụ Vẽ tay viền đậm cho Lịch sử, Phẳng hiện đại cho Tài chính/Tech) và 1 giọng đọc thương hiệu.',
      'Thống nhất phong cách Thumbnail: 1 nhân vật biểu cảm mạnh + 1 đạo cụ nổi bật + tối đa 3–4 chữ to tương phản cao.',
    ],
    proTips: [
      'Dùng luôn nút "Lưu ảnh khung" ngay trên Studio tại cảnh cao trào để lấy ảnh nền 1080p siêu nét làm Thumbnail!',
    ],
  },
  {
    id: 'stage-3',
    stepNumber: 3,
    title: 'Quy Trình Sản Xuất 1 Tập Video Chuẩn 80+ Điểm',
    subtitle: 'Kết hợp AI viết kịch bản có nguồn + Đánh giá độ phù hợp + Timeline CapCut',
    keyPoints: [
      'Bước 1: Nhập chủ đề ở tab "Tạo phim" (dùng API hoặc chế độ Copy Prompt / Paste JSON 0 đồng) để AI chia chương/cảnh kèm nguồn tham khảo.',
      'Bước 2: Mở tab "Kịch bản & Đánh giá" — đặt mục tiêu điểm YouTube và TikTok tối thiểu ≥ 80/100. Sửa ngay câu mở đầu nếu Hook dưới 75 điểm.',
      'Bước 3: Bấm tạo toàn bộ giọng đọc TTS, mở Studio kiểm tra lip-sync, thêm đạo cụ/biểu đồ ở các cảnh dài > 6s, chạy "Soát phim (QA)" trước khi bấm Xuất MP4.',
      'Bước 4: Dùng nút "Tạo bản cắt ngắn 9:16" để biến 1 video YouTube thành 1–2 clip TikTok/Reels kéo traffic chéo.',
    ],
    proTips: [
      'Mỗi 4–6 giây phải có một "Pattern Interrupt" (đổi cảnh, zoom nhẹ camera, hiện đạo cụ có SFX pop/ding hoặc hiện thẻ chữ nhấn mạnh).',
    ],
  },
  {
    id: 'stage-4',
    stepNumber: 4,
    title: 'Tối Ưu Thuật Toán: Chỉ Số Vàng Cần Theo Dõi',
    subtitle: 'Đọc số liệu YouTube Studio & TikTok Analytics để sửa video sau',
    keyPoints: [
      'YouTube CTR (Tỷ lệ nhấp): Mục tiêu ≥ 6% – 10%. Nếu dưới 4%, đổi ngay Tiêu đề & Thumbnail (dùng 4 gợi ý tiêu đề ở tab Đánh giá).',
      'YouTube Giữ chân 30 giây đầu: Mục tiêu ≥ 68% – 75%. Nếu tụt dốc ở giây 0–15, tức là phần mở bài chào hỏi quá dài hoặc chưa vào câu hỏi chính.',
      'TikTok 3 giây đầu (Stopped Swiping): Mục tiêu ≥ 65% và Tỷ lệ xem hết (Full Watch) ≥ 30% cho video 45–60s.',
    ],
    proTips: [
      'Đừng xóa video ít view trên YouTube/TikTok; hãy xem biểu đồ tụt view để rút kinh nghiệm cho tập sau.',
    ],
  },
  {
    id: 'stage-5',
    stepNumber: 5,
    title: 'Bật Kiếm Tiền & Phòng Tránh Lỗi Nội Dung Lặp Lại',
    subtitle: 'Bảo vệ kênh an toàn 100% trước chính sách Reused Content / AI Slop',
    keyPoints: [
      'Ưu thế cực lớn của tool này: Toàn bộ hình ảnh là hoạt hình vector vẽ bằng code có chuyển động nhân vật, lip-sync, camera, đạo cụ — hoàn toàn KHÔNG phải ảnh tĩnh slide hay video reup.',
      'Luôn lưu danh sách nguồn tham khảo (sách, báo, tài liệu) trong tab Ghi chú để minh bạch nội dung nguyên bản.',
      'Tạo phần thoại tự nhiên, có góc nhìn phân tích riêng và câu hỏi tương tác khán giả ở cuối mỗi tập.',
    ],
    proTips: [
      'Với YouTube, video dài ≥ 8 phút (hoặc 25+ phút) được đặt quảng cáo giữa video (Mid-roll), tăng doanh thu gấp 2–3 lần so với video 3 phút.',
    ],
  },
];

export const HOOK_FORMULAS: HookFormula[] = [
  {
    id: 'hook-contradiction',
    name: '1. Nghịch lý / Phá vỡ niềm tin',
    template: '[Điều ai cũng nghĩ là đúng]... nhưng sự thật thì [Điều ngược lại gây sốc]!',
    example: 'Ai cũng nghĩ tiền giấy xuất hiện đầu tiên ở châu Âu, nhưng Đại Việt đã dùng nó từ năm 1396!',
    bestFor: 'Lịch sử, Khoa học, Tâm lý',
  },
  {
    id: 'hook-loss',
    name: '2. Đánh vào nỗi sợ mất mát / Sai lầm',
    template: 'Nếu bạn vẫn đang [Thói quen phổ biến], bạn đang tự làm mất [Lợi ích/Tiền bạc] mỗi ngày.',
    example: 'Nếu bạn chia lương theo 50/30/20 mà vẫn hết tiền giữa tháng, hãy coi chừng 2 cái bẫy này!',
    bestFor: 'Tài chính, Công nghệ, Kỹ năng',
  },
  {
    id: 'hook-number',
    name: '3. Con số cụ thể + Kết cục kịch tính',
    template: 'Chỉ trong [Con số cực ngắn/lạ], [Nhân vật/Sự kiện] đã thay đổi hoàn toàn nhờ...',
    example: 'Sau 72 giờ không ngủ liên tục, não bộ của bạn sẽ bắt đầu phản ứng giống hệt người say rượu.',
    bestFor: 'TikTok/Shorts 9:16, Khoa học',
  },
  {
    id: 'hook-mystery',
    name: '4. Mở nút thắt bỏ lửng (Open Loop)',
    template: 'Mỗi ngày ông lão đều [Hành động kỳ lạ]... cho tới ngày sự thật bị phanh phui.',
    example: 'Bữa ăn trên bàn vẫn còn ấm, thuyền cứu sinh biến mất — nhưng toàn bộ hàng hóa vẫn còn nguyên vẹn!',
    bestFor: 'Kể chuyện, Bí ẩn, Phim dài 25+ phút',
  },
  {
    id: 'hook-direct-q',
    name: '5. Câu hỏi "Tại sao" đánh trúng trải nghiệm',
    template: 'Bạn có bao giờ tự hỏi vì sao [Hiện tượng quen thuộc ai cũng gặp]?',
    example: 'Tại sao rạp phim luôn bán bắp nước cỡ vừa với giá gần bằng cỡ lớn?',
    bestFor: 'Giải thích, Tâm lý tiêu dùng',
  },
];

export const THIRTY_DAY_PLAN: ThirtyDayTask[] = [
  // Tuần 1
  {
    id: 'w1-1',
    week: 1,
    title: 'Chốt ngách chính & nền tảng mục tiêu',
    detail: 'Điền Hồ sơ định vị kênh ở tab Cẩm nang (chọn 1 trong 6 lĩnh vực + phong cách vẽ).',
    targetTab: 'playbook',
  },
  {
    id: 'w1-2',
    week: 1,
    title: 'Tạo Linh vật (MC) cố định cho kênh',
    detail: 'Vào Xưởng Nhân Vật thiết kế 1 nhân vật đại diện + thử giọng đọc chuẩn thương hiệu.',
    targetTab: 'characters',
  },
  {
    id: 'w1-3',
    week: 1,
    title: 'Lên danh sách 15 chủ đề video đầu tiên',
    detail: 'Gồm 10 chủ đề ngắn 9:16 (TikTok/Shorts) và 5 chủ đề chuyên sâu 16:9 (YouTube).',
    targetTab: 'create',
  },
  {
    id: 'w1-4',
    week: 1,
    title: 'Sản xuất & xuất thử video mẫu đầu tay',
    detail: 'Chạy quy trình đầy đủ từ Tạo phim → Đánh giá ≥ 80đ → Xuất MP4 + SRT.',
    targetTab: 'studio',
  },
  // Tuần 2
  {
    id: 'w2-1',
    week: 2,
    title: 'Lập kênh YouTube, TikTok & Trang Facebook đồng bộ tên/avatar',
    detail: 'Dùng ảnh xuất 1080p từ nhân vật MC làm avatar; viết mô tả kênh nêu rõ giá trị mang lại.',
  },
  {
    id: 'w2-2',
    week: 2,
    title: 'Đăng 3 video ngắn 9:16 đầu tiên (cách 1–2 ngày/tập)',
    detail: 'Đăng cùng file lên TikTok, YouTube Shorts và Facebook Reels. Test 3 công thức Hook khác nhau để xem kiểu nào giữ chân 3s đầu cao nhất.',
    targetTab: 'script',
  },
  {
    id: 'w2-3',
    week: 2,
    title: 'Đăng video YouTube dài đầu tiên (5–10 phút)',
    detail: 'Dùng đầy đủ Mốc thời gian (Chapters) và Nguồn tham khảo từ tab Kịch bản & Đánh giá.',
    targetTab: 'script',
  },
  {
    id: 'w2-4',
    week: 2,
    title: 'Gắn bình luận ghim khơi gợi thảo luận',
    detail: 'Đặt câu hỏi mở ở phần bình luận ngay sau khi đăng để kéo tương tác thuật toán.',
  },
  // Tuần 3
  {
    id: 'w3-1',
    week: 3,
    title: 'Phân tích số liệu 7 ngày đầu',
    detail: 'Kiểm tra tỷ lệ giữ chân 3s đầu (TikTok) và CTR + 30s đầu (YouTube) để tinh chỉnh kịch bản.',
  },
  {
    id: 'w3-2',
    week: 3,
    title: 'Xuất bản 1 video chuyên sâu 15–25+ phút',
    detail: 'Dùng chế độ Tạo phim chia nhiều chương để tăng mạnh Tổng giờ xem cho YouTube.',
    targetTab: 'create',
  },
  {
    id: 'w3-3',
    week: 3,
    title: 'Tái chế 2 clip ngắn 9:16 từ video dài',
    detail: 'Dùng nút "Tạo bản cắt ngắn 9:16" ở tab Kịch bản để kéo người xem sang kênh YouTube.',
    targetTab: 'script',
  },
  {
    id: 'w3-4',
    week: 3,
    title: 'Chuẩn hóa bộ Template Thumbnail riêng',
    detail: 'Lưu 2–3 kiểu bố cục khung hình dễ nhận diện bằng nút Lưu ảnh khung trên Studio.',
    targetTab: 'studio',
  },
  // Tuần 4
  {
    id: 'w4-1',
    week: 4,
    title: 'Duy trì nhịp đăng ổn định (3–4 Short + 1–2 Video dài/tuần)',
    detail: 'Sản xuất hàng loạt bằng cách viết 3 kịch bản cùng lúc rồi render dần.',
    targetTab: 'create',
  },
  {
    id: 'w4-2',
    week: 4,
    title: 'Nhân bản chủ đề đang thắng (Double Down)',
    detail: 'Video nào có view/giữ chân cao nhất tháng, hãy làm ngay Phần 2 hoặc góc nhìn mở rộng.',
  },
  {
    id: 'w4-3',
    week: 4,
    title: 'Rà soát checklist An toàn Bật Kiếm Tiền',
    detail: 'Đảm bảo tất cả video đều có giọng đọc riêng, nguồn tham khảo và đồ họa đa dạng.',
    targetTab: 'playbook',
  },
  {
    id: 'w4-4',
    week: 4,
    title: 'Đặt mục tiêu tháng thứ 2 & mở rộng kiếm tiền',
    detail: 'Chuẩn bị link Affiliate / sản phẩm số phù hợp ngách khi kênh bắt đầu có tệp fan đều đặn.',
  },
];

export interface ChannelSetupCard {
  id: string;
  title: string;
  badge: string;
  bullets: string[];
}

export const CHANNEL_SETUP_GUIDE: ChannelSetupCard[] = [
  {
    id: 'setup-email',
    title: '1. Có nên dùng Email mới để lập kênh YouTube?',
    badge: 'NÊN DÙNG EMAIL RIÊNG + BRAND ACCOUNT',
    bullets: [
      'NÊN tạo 1 Gmail mới sạch dành riêng cho công việc làm kênh (bật bảo mật 2 lớp 2FA) — tách biệt hoàn toàn với email cá nhân/ngân hàng để bảo mật và dễ quản lý AdSense sau này.',
      'TRONG 1 Gmail đó, hãy tạo **Brand Account (Tài khoản thương hiệu)** cho mỗi ngách nội dung khác nhau (VD: Kênh A chuyên Lịch sử, Kênh B chuyên Tài chính), không cần tạo chục Gmail khác nhau dễ bị Google khóa xác minh.',
      'KHÔNG tự tạo nhiều email spam hoặc dùng chung thông tin với kênh từng bị vi phạm nguyên tắc cộng đồng.',
    ],
  },
  {
    id: 'setup-warmup',
    title: '2. Quy trình Warm-up & Xác minh kênh mới trong 3 ngày đầu',
    badge: 'TRÁNH BÓP TƯƠNG TÁC / 0 VIEW',
    bullets: [
      'Ngày 1–2: Tạo kênh, đặt ảnh đại diện, ảnh bìa, mô tả rõ ngách, xác minh số điện thoại trong YouTube Studio để mở khóa đăng video > 15 phút và gắn Thumbnail tùy chỉnh.',
      'Đi xem, like và bình luận tự nhiên 5–10 video cùng ngách mỗi ngày (giống người dùng thật) trước khi bấm đăng video đầu tiên.',
      'Nhất quán ngôn ngữ & từ khóa ngay từ 3–5 video đầu để YouTube hiểu đúng tệp người xem.',
    ],
  },
  {
    id: 'setup-shorts',
    title: '3. Chiến lược ghép YouTube Shorts + Video Dài (Cùng 1 Kênh)',
    badge: 'KÉO SUB NHANH + TĂNG GIỜ XEM',
    bullets: [
      'Nếu Shorts và Video dài CÙNG 1 NGÁCH: nên đăng chung 1 kênh! Shorts giúp kéo 1.000 sub cực nhanh, còn Video dài giúp cày 4.000 giờ xem và kiếm tiền RPM cao.',
      'BẮT BUỘC gắn tính năng **Video liên quan (Related Video)** ở mỗi video Shorts để dẫn thẳng người xem bấm sang Video dài 16:9 tương ứng.',
      'Mỗi tuần đăng đều 3–5 Shorts (tái chế từ nút "Tạo bản cắt ngắn 9:16") + 1–2 Video dài (8–25+ phút).',
    ],
  },
  {
    id: 'setup-monetize',
    title: '4. Điều kiện Bật Kiếm Tiền YouTube (YPP)',
    badge: 'MỤC TIÊU CẦN ĐẠT',
    bullets: [
      'Mốc 1 (Mở hội viên / Super Thanks): 500 sub + 3 video công khai trong 90 ngày + (3.000 giờ xem HOẶC 3 triệu view Shorts).',
      'Mốc 2 (Bật quảng cáo AdSense chính thức): 1.000 sub + (4.000 giờ xem video dài trong 12 tháng HOẶC 10 triệu view Shorts trong 90 ngày).',
      'Mẹo: Video dài 16:9 đạt 4.000 giờ xem thường dễ và bền hơn nhiều so với chạy 10 triệu view Shorts.',
    ],
  },
  {
    id: 'setup-facebook',
    title: '5. Phát triển Facebook Reels song song',
    badge: 'TẬN DỤNG LẠI FILE 9:16',
    bullets: [
      'Tạo một Trang (Fanpage) riêng cho kênh, hoặc bật Chế độ chuyên nghiệp cho trang cá nhân. Trang dễ quản lý qua Meta Business Suite và cho phép nhiều người cùng quản trị.',
      'Đăng lại đúng file MP4 9:16 đã xuất (bản cắt ngắn). Không tải lại video có logo/watermark của nền tảng khác — Facebook thường giảm phân phối những video như vậy.',
      'Reels tự phát không tiếng trên bảng tin: luôn bật phụ đề và đặt thẻ chữ to ở 3 giây đầu. Dòng đầu caption chính là Hook, cuối caption mời "Chia sẻ cho người cần biết".',
      'Chia sẻ Reels vào các Nhóm cùng chủ đề (đúng nội quy nhóm) để có lượt xem ban đầu, và trả lời bình luận trong 1 giờ đầu.',
      'Điều kiện kiếm tiền trên Facebook (quảng cáo trong Reels/video, Stars, gói đăng ký…) thay đổi theo thời gian và quốc gia — kiểm tra mục Kiếm tiền trong Bảng điều khiển chuyên nghiệp của Trang.',
    ],
  },
];

export const PLATFORM_TARGET_LABELS: Record<ChannelProfile['targetPlatform'], string> = {
  both: 'Song song YouTube (16:9) & TikTok/Shorts (9:16)',
  all: 'Đa nền tảng: YouTube + TikTok + Facebook Reels',
  youtube: 'Ưu tiên YouTube (Video dài 8–25+ phút)',
  tiktok: 'Ưu tiên TikTok / Shorts (45–60s)',
  facebook: 'Ưu tiên Facebook Reels (30–90s)',
};

export function exportPlaybookMarkdown(profile: ChannelProfile): string {
  const niche = NICHE_PACKS[profile.primaryNiche] ?? NICHE_PACKS.history;
  const doneSet = new Set(profile.completedChecklistIds);

  const lines: string[] = [
    `# CẨM NANG XÂY KÊNH YOUTUBE, TIKTOK & FACEBOOK — ${profile.channelName || 'KÊNH MỚI'}`,
    '',
    `## 1. Hồ Sơ Định Vị Kênh`,
    `- **Ngách chính**: ${niche.icon} ${niche.name}`,
    `- **Nền tảng mục tiêu**: ${PLATFORM_TARGET_LABELS[profile.targetPlatform] ?? profile.targetPlatform}`,
    `- **Phong cách đồ họa mặc định**: ${profile.defaultArtStyle}`,
    `- **Giọng đọc thương hiệu**: ${profile.defaultVoice}`,
    `- **Mục tiêu tần suất**: ${profile.weeklyGoalVideos} video/tuần`,
    '',
    `## 2. Thiết Lập Email, Brand Account, YouTube Shorts & Facebook Reels`,
    ...CHANNEL_SETUP_GUIDE.flatMap((c) => [
      `### ${c.title} (${c.badge})`,
      ...c.bullets.map((b) => `- ${b}`),
      '',
    ]),
    `## 3. 5 Giai Đoạn Xây Kênh Thực Chiến`,
    ...PLAYBOOK_STAGES.flatMap((st) => [
      `### Bước ${st.stepNumber}: ${st.title}`,
      `> ${st.subtitle}`,
      ...st.keyPoints.map((kp) => `- ${kp}`),
      ...st.proTips.map((tip) => `- *Mẹo thực chiến*: ${tip}`),
      '',
    ]),
    `## 4. 5 Công Thức Hook Giữ Chân 3–10 Giây Đầu`,
    ...HOOK_FORMULAS.map(
      (h) => `- **${h.name}** (${h.bestFor}): \`${h.template}\`\n  - Ví dụ: *${h.example}*`
    ),
    '',
    `## 5. Lộ Trình Hành Động 30 Ngày (${profile.completedChecklistIds.length}/${THIRTY_DAY_PLAN.length} đã xong)`,
    ...THIRTY_DAY_PLAN.map(
      (t) => `- [${doneSet.has(t.id) ? 'x' : ' '}] **Tuần ${t.week} — ${t.title}**: ${t.detail}`
    ),
  ];

  return lines.join('\n');
}
