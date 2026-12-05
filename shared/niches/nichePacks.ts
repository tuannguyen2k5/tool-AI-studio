import type { ArtStyle, BgmPreset, NicheId } from '../types.js';

export interface NicheIdea {
  title: string;
  hook: string;
  aspectRatio: '16:9' | '9:16';
  targetMinutes: number;
}

export interface NichePack {
  id: NicheId;
  name: string;
  shortName: string;
  icon: string;
  tagline: string;
  description: string;
  youtubeRpmRating: string;
  tiktokViralRating: string;
  monetizationPaths: string[];
  recommendedArtStyle: ArtStyle;
  recommendedBgm: BgmPreset;
  idealSceneSecYouTube: string;
  idealSceneSecTikTok: string;
  recommendedCharacters: string[];
  recommendedBackgrounds: string[];
  recommendedProps: string[];
  starterIdeas: NicheIdea[];
}

export const NICHE_PACKS: Record<NicheId, NichePack> = {
  history: {
    id: 'history',
    name: 'Lịch sử & Văn hóa',
    shortName: 'Lịch sử',
    icon: '📜',
    tagline: 'Kể chuyện sử Việt & thế giới hấp dẫn, giữ chân cực cao',
    description:
      'Phù hợp làm video kể chuyện lịch sử, cổ vật, nhân vật anh hùng, sự kiện bí ẩn theo kiểu "Xưởng Hoạt Hình Code". RPM ổn định và khán giả trung thành cao.',
    youtubeRpmRating: 'Khá – Cao (khán giả lớn tuổi & học sinh)',
    tiktokViralRating: 'Rất cao (nhờ câu hỏi tò mò & plot twist)',
    monetizationPaths: ['YouTube AdSense', 'Sách / Khóa học lịch sử', 'Affiliate đồ thủ công & sách'],
    recommendedArtStyle: 'handdrawn',
    recommendedBgm: 'gentle_folk',
    idealSceneSecYouTube: '4 – 8 giây/cảnh',
    idealSceneSecTikTok: '2.5 – 4 giây/cảnh',
    recommendedCharacters: [
      'nong_dan',
      'ba_ban_rau',
      'hoang_de',
      'quan_dai_than',
      'linh_co',
      'thay_do',
      'tuong_quan',
      'nu_tuong',
      'linh_tay_son',
      'linh_nha_thanh',
      'tuong_nha_thanh',
      'su_than',
      'hoang_hau',
      'dan_lang',
    ],
    recommendedBackgrounds: [
      'cho_que',
      'trieu_dinh',
      'thanh_co',
      'chua_co',
      'ban_do_co',
      'lang_que',
      'bo_bien_cang',
      'chien_truong',
      'thu_vien_co',
      'nha_dan',
      'thien_nhien_nui_rung',
    ],
    recommendedProps: ['tien_giay_co', 'tien_dong', 'chieu_chi', 'an_trien', 'moc_nam', 'guom_giao'],
    starterIdeas: [
      {
        title: 'Tại sao Hồ Quý Ly phát hành tiền giấy từ năm 1396 và cái kết bất ngờ?',
        hook: 'Trước cả châu Âu hàng trăm năm, Đại Việt đã dùng tiền giấy — nhưng ai dám làm giả sẽ mất mạng!',
        aspectRatio: '16:9',
        targetMinutes: 10,
      },
      {
        title: 'Chiếc nỏ thần An Dương Vương dưới góc nhìn cơ khí cổ đại',
        hook: 'Một phát bắn hạ hàng trăm quân địch: huyền thoại hay phát minh quân sự có thật?',
        aspectRatio: '9:16',
        targetMinutes: 1,
      },
      {
        title: 'Con đường tơ lụa trên biển đi qua thương cảng Việt Nam thời xưa như thế nào?',
        hook: 'Ít ai biết một thương cảng nhỏ từng là điểm hẹn của tàu buôn khắp châu Á.',
        aspectRatio: '16:9',
        targetMinutes: 25,
      },
    ],
  },
  science: {
    id: 'science',
    name: 'Khoa học & Giải thích',
    shortName: 'Khoa học',
    icon: '🔬',
    tagline: 'Biến kiến thức phức tạp thành hoạt hình trực quan ai cũng hiểu',
    description:
      'Giải thích hiện tượng tự nhiên, vũ trụ, cơ thể người, vật lý đời sống. Rất dễ mở rộng thành video dài 10–25 phút lẫn clip ngắn 60s.',
    youtubeRpmRating: 'Cao (giáo dục, quốc tế hóa sang tiếng Anh dễ)',
    tiktokViralRating: 'Cao (hiệu ứng "Ồ, giờ mới biết!")',
    monetizationPaths: ['YouTube AdSense', 'Tài trợ thương hiệu giáo dục/EdTech', 'Bản tiếng Anh RPM x5'],
    recommendedArtStyle: 'handdrawn',
    recommendedBgm: 'lofi_study',
    idealSceneSecYouTube: '4 – 7 giây/cảnh',
    idealSceneSecTikTok: '2 – 3.5 giây/cảnh',
    recommendedCharacters: ['nha_khoa_hoc', 'mc_dan_chuyen', 'phi_hanh_gia', 'bac_si', 'hoc_sinh'],
    recommendedBackgrounds: [
      'san_khau_giai_thich',
      'phong_thi_nghiem',
      'vu_tru',
      'dai_duong_sau',
      'ben_trong_co_the',
      'bang_phan_toi',
      'phong_hoc',
      'thien_nhien_nui_rung',
      'studio_podcast',
    ],
    recommendedProps: ['bong_den', 'kinh_lup', 'dau_hoi', 'mui_ten', 'bieu_do_duong', 'dong_ho_cat'],
    starterIdeas: [
      {
        title: 'Vì sao bầu trời màu xanh chứ không phải màu tím dù bước sóng tím ngắn hơn?',
        hook: 'Ánh sáng tím tán xạ mạnh hơn xanh dương, vậy tại sao mắt bạn không thấy bầu trời tím?',
        aspectRatio: '16:9',
        targetMinutes: 5,
      },
      {
        title: 'Điều gì xảy ra với cơ thể nếu bạn không ngủ trong 72 giờ?',
        hook: 'Sau 24 giờ không ngủ, não bạn xử lý chậm tương đương người say rượu!',
        aspectRatio: '9:16',
        targetMinutes: 1,
      },
      {
        title: 'Hành trình 100 năm tìm ra bí mật lỗ đen vũ trụ',
        hook: 'Ngay cả Einstein từng không tin lỗ đen có thể tồn tại ngoài đời thực.',
        aspectRatio: '16:9',
        targetMinutes: 25,
      },
    ],
  },
  finance: {
    id: 'finance',
    name: 'Tài chính & Kinh doanh',
    shortName: 'Tài chính',
    icon: '💰',
    tagline: 'RPM cao nhất YouTube — Kể chuyện tiền bạc, bẫy tâm lý & chiến lược',
    description:
      'Phân tích mô hình kinh doanh, tâm lý tiêu dùng, quản lý tài chính cá nhân, bài học thương trường bằng biểu đồ và hoạt hình sinh động.',
    youtubeRpmRating: 'Rất cao (Top 1 nhóm chủ đề kiếm tiền AdSense)',
    tiktokViralRating: 'Cao (đánh trúng nỗi đau ví tiền)',
    monetizationPaths: ['YouTube AdSense RPM cao', 'Affiliate sách/app tài chính', 'Khóa học & Sản phẩm số'],
    recommendedArtStyle: 'flat',
    recommendedBgm: 'lofi_study',
    idealSceneSecYouTube: '3.5 – 6 giây/cảnh',
    idealSceneSecTikTok: '2 – 3.5 giây/cảnh',
    recommendedCharacters: ['ceo_tai_chinh', 'khach_hang', 'mc_dan_chuyen', 'nhan_vien_vp'],
    recommendedBackgrounds: [
      'san_chung_khoan',
      'ngan_hang_kho_bac',
      'van_phong',
      'rap_chieu_phim',
      'cua_hang',
      'nha_may_cong_nghiep',
      'san_khau_dien_thuyet',
      'studio_podcast',
      'san_khau_giai_thich',
    ],
    recommendedProps: ['bieu_do_cot', 'bieu_do_duong', 'tui_tien', 'can_cong_ly', 'dau_tich', 'dau_x'],
    starterIdeas: [
      {
        title: 'Hiệu ứng Mồi Nhử khiến bạn luôn tự nguyện mua ly nước cỡ lớn',
        hook: 'Tại sao rạp phim luôn bán cỡ vừa với giá gần bằng cỡ lớn? Đó là cái bẫy tâm lý!',
        aspectRatio: '9:16',
        targetMinutes: 1,
      },
      {
        title: 'Quy tắc 50/30/20 có còn đúng cho người trẻ thu nhập trung bình?',
        hook: 'Chia lương theo công thức sách giáo khoa đôi khi khiến bạn kẹt tiền ngay giữa tháng.',
        aspectRatio: '16:9',
        targetMinutes: 8,
      },
      {
        title: 'Vì sao các hãng máy in bán máy cực rẻ nhưng kiếm bộn nhờ hộp mực?',
        hook: 'Chiến lược "Lưỡi dao & Bàn cạo" đang xuất hiện trong mọi ứng dụng bạn dùng hằng ngày.',
        aspectRatio: '16:9',
        targetMinutes: 12,
      },
    ],
  },
  psychology: {
    id: 'psychology',
    name: 'Tâm lý & Kỹ năng sống',
    shortName: 'Tâm lý',
    icon: '🧠',
    tagline: 'Tỷ lệ chia sẻ & lưu video cực cao nhờ chạm đúng cảm xúc',
    description:
      'Giải mã tâm lý học hành vi, giao tiếp, vượt qua trì hoãn, thói quen tốt, mối quan hệ. Rất dễ xây cộng đồng bình luận sôi nổi.',
    youtubeRpmRating: 'Khá (xem lại nhiều, thời gian xem dài)',
    tiktokViralRating: 'Rất cao (tỷ lệ Save & Share mạnh)',
    monetizationPaths: ['AdSense', 'Ebook/Template Notion', 'Affiliate sách tâm lý'],
    recommendedArtStyle: 'handdrawn',
    recommendedBgm: 'lofi_study',
    idealSceneSecYouTube: '4 – 7 giây/cảnh',
    idealSceneSecTikTok: '2.5 – 4 giây/cảnh',
    recommendedCharacters: ['nha_tam_ly', 'nhan_vien_vp', 'mc_dan_chuyen', 'khach_hang'],
    recommendedBackgrounds: [
      'quan_ca_phe',
      'cong_vien_hoang_hon',
      'phong_khach',
      'phong_ngu_dem',
      'san_khau_dien_thuyet',
      'ben_trong_co_the',
      'van_phong',
      'studio_podcast',
      'san_khau_giai_thich',
    ],
    recommendedProps: ['nao_bo', 'dong_ho_cat', 'bong_den', 'trai_tim', 'chia_khoa', 'dau_hoi'],
    starterIdeas: [
      {
        title: 'Hiệu ứng Spotlight: Thực ra chẳng ai chú ý tới lỗi nhỏ của bạn nhiều như bạn nghĩ',
        hook: 'Bạn từng mất ngủ vì một câu nói hớ từ 3 năm trước? Não bạn đang lừa bạn đấy!',
        aspectRatio: '9:16',
        targetMinutes: 1,
      },
      {
        title: '3 bẫy giao tiếp khiến người khác ngầm đề phòng bạn ngay lần đầu gặp',
        hook: 'Không phải nội dung bạn nói, mà 3 thói quen vô thức này quyết định thiện cảm.',
        aspectRatio: '16:9',
        targetMinutes: 8,
      },
      {
        title: 'Tại sao càng cố gắng ép mình chăm chỉ lại càng trì hoãn nặng hơn?',
        hook: 'Trì hoãn không phải do lười — đó là cơ chế tự vệ cảm xúc của não bộ.',
        aspectRatio: '16:9',
        targetMinutes: 15,
      },
    ],
  },
  story: {
    id: 'story',
    name: 'Kể chuyện, Ngụ ngôn & Bí ẩn',
    shortName: 'Kể chuyện',
    icon: '🕵️',
    tagline: 'Giữ chân người xem đến giây cuối bằng kịch tính & nút thắt',
    description:
      'Truyện ngụ ngôn triết lý, vụ án bí ẩn chưa lời giải, chuyện lạ có thật, kể chuyện truyền cảm hứng. Cực hợp phim dài 25+ phút để cày giờ xem.',
    youtubeRpmRating: 'Trung bình – Khá (giờ xem rất cao)',
    tiktokViralRating: 'Cực cao (Part 1 / Part 2 kéo follow)',
    monetizationPaths: ['AdSense video dài nhiều mid-roll', 'Podcast / Audio story', 'Merchandise'],
    recommendedArtStyle: 'paper',
    recommendedBgm: 'mystery',
    idealSceneSecYouTube: '4.5 – 8 giây/cảnh',
    idealSceneSecTikTok: '2 – 3.5 giây/cảnh',
    recommendedCharacters: ['tham_tu', 'mc_dan_chuyen', 'thuong_nhan', 'nong_dan', 'co_dai_hy_lap'],
    recommendedBackgrounds: [
      'hem_bi_an',
      'rung_suong_mu',
      'ga_tau_co',
      'nha_dan',
      'bo_bien_cang',
      'thien_nhien_nui_rung',
      'thu_vien_co',
      'chua_co',
      'sa_mac_kim_tu_thap',
    ],
    recommendedProps: ['kinh_lup', 'la_ban', 'chia_khoa', 'dong_ho_cat', 'canh_bao', 'dau_cham_than'],
    starterIdeas: [
      {
        title: 'Câu chuyện người thợ cắt tóc và chiếc hộp gỗ khóa kín suốt 40 năm',
        hook: 'Mỗi ngày ông lão đều đặt một đồng bạc vào chiếc hộp gỗ, cho tới ngày mở ra...',
        aspectRatio: '16:9',
        targetMinutes: 10,
      },
      {
        title: 'Bí ẩn con tàu ma Mary Celeste trôi dạt giữa đại dương không một bóng người',
        hook: 'Bữa ăn trên bàn vẫn còn ấm, thuyền cứu sinh biến mất — nhưng hàng hóa còn nguyên!',
        aspectRatio: '9:16',
        targetMinutes: 1,
      },
      {
        title: '5 câu chuyện ngụ ngôn cổ giúp bạn đổi góc nhìn về nghịch cảnh',
        hook: 'Cùng một nồi nước sôi, củ cà rốt mềm nhũn còn quả trứng lại cứng rắn hơn.',
        aspectRatio: '16:9',
        targetMinutes: 25,
      },
    ],
  },
  tech: {
    id: 'tech',
    name: 'Công nghệ & AI',
    shortName: 'Công nghệ',
    icon: '🤖',
    tagline: 'Giải thích AI, phần mềm, xu hướng tương lai bằng hình ảnh dễ hiểu',
    description:
      'Giải thích cách hoạt động của AI, blockchain, thuật toán mạng xã hội, thủ thuật công nghệ. Thu hút nhà tài trợ SaaS/Tech và khán giả trẻ.',
    youtubeRpmRating: 'Cao (nhà tài trợ Tech & SaaS)',
    tiktokViralRating: 'Cao (tính thời sự & mẹo thực chiến)',
    monetizationPaths: ['AdSense', 'Affiliate công cụ AI/SaaS', 'Tài trợ sản phẩm công nghệ'],
    recommendedArtStyle: 'flat',
    recommendedBgm: 'playful',
    idealSceneSecYouTube: '3.5 – 6 giây/cảnh',
    idealSceneSecTikTok: '2 – 3.5 giây/cảnh',
    recommendedCharacters: ['lap_trinh_vien', 'robot_ai', 'mc_dan_chuyen', 'ceo_tai_chinh'],
    recommendedBackgrounds: [
      'mang_luoi_ai',
      'phong_may_chu',
      'thanh_pho_hien_dai',
      'studio_podcast',
      'bang_phan_toi',
      'van_phong',
      'nha_may_cong_nghiep',
      'san_khau_dien_thuyet',
      'san_khau_giai_thich',
    ],
    recommendedProps: ['chip_ai', 'laptop', 'dien_thoai', 'bieu_do_duong', 'bong_den', 'canh_bao'],
    starterIdeas: [
      {
        title: 'Thuật toán TikTok thực sự quyết định video nào lên xu hướng như thế nào?',
        hook: 'Không phải may rủi: 300 người xem đầu tiên là bài kiểm tra sống còn của mọi video.',
        aspectRatio: '9:16',
        targetMinutes: 1,
      },
      {
        title: 'Cách các mô hình AI hiểu ngôn ngữ con người chỉ qua những con số',
        hook: 'AI không đọc chữ như bạn — nó biến mọi câu nói thành tọa độ trong không gian hàng nghìn chiều!',
        aspectRatio: '16:9',
        targetMinutes: 10,
      },
      {
        title: 'Lịch sử 70 năm trí tuệ nhân tạo: Từ phép thử Turing tới kỷ nguyên Agent',
        hook: 'Có hai giai đoạn AI từng "đóng băng" suốt hàng chục năm trước khi bùng nổ.',
        aspectRatio: '16:9',
        targetMinutes: 25,
      },
    ],
  },
};

export const NICHE_LIST: NichePack[] = Object.values(NICHE_PACKS);
