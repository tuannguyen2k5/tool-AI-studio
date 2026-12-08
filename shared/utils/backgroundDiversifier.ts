import type { AtmosphereEffect, MovieProject, NicheId } from '../types.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';
import { isSameLocation, normalizeLocation } from './location.js';

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PHRASE_REGEX_CACHE = new Map<string, RegExp>();

/**
 * Matches a whole word or multi-word phrase using Unicode-aware boundaries
 * so "cá" never falsely matches "các", and "ngủ" never matches "ngắn ngủi".
 */
export function hasWholePhrase(text: string, phrase: string): boolean {
  if (!text || !phrase) return false;
  const trimmed = phrase.trim();
  if (!trimmed) return false;
  const cacheKey = trimmed.toLowerCase();
  let re = PHRASE_REGEX_CACHE.get(cacheKey);
  if (!re) {
    re = new RegExp(
      `(^|[^\\p{L}\\p{N}_])${escapeRegex(trimmed)}($|[^\\p{L}\\p{N}_])`,
      'iu'
    );
    PHRASE_REGEX_CACHE.set(cacheKey, re);
  }
  return re.test(text);
}

/**
 * Semantic phrase signals per background ID for scoring context relevance.
 */
export const BG_SEMANTIC_SIGNALS: Record<string, string[]> = {
  trieu_dinh: [
    'triều đình',
    'hoàng đế',
    'nhà vua',
    'vua',
    'lên ngôi',
    'niên hiệu',
    'chiếu chỉ',
    'bệ hạ',
    'đế vương',
    'đại thần',
    'nguyễn huệ',
    'quang trung',
    'hồ quý ly',
    'quyền bính',
    'phong kiến',
  ],
  thanh_co: [
    'thành cổ',
    'kinh thành',
    'cung thành',
    'thăng long',
    'phú xuân',
    'phủ chúa',
    'bắc tiến',
    'bắc hà',
    'tượng đài',
    'lịch sử việt nam',
    'di sản',
    'ngàn năm',
    'trường tồn',
    'công cuộc thống nhất',
  ],
  chien_truong: [
    'chiến tranh',
    'chiến trận',
    'chiến dịch',
    'xâm lược',
    'quân sự',
    'khởi nghĩa',
    'nội chiến',
    'phân tranh',
    'biển lửa',
    'quân thanh',
    'tây sơn',
    'binh sĩ',
    'đại quân',
    'phản công',
    'hiểm nghèo',
    'sinh tử',
    'lật đổ',
    'bách chiến',
    'vũ khí',
    'nỏ thần',
    'gươm',
  ],
  ban_do_co: [
    'bản đồ',
    'hành quân',
    'thần tốc',
    'hành trình',
    'chia cắt',
    'đàng ngoài',
    'đàng trong',
    'bờ cõi',
    'lấn chiếm',
    'từ phú xuân',
    'tam điệp',
    'vùng đất',
    'tiến ra',
    'địa lý',
    'con đường tơ lụa',
  ],
  cho_que: [
    'chợ quê',
    'chợ',
    'mua bán',
    'tiểu thương',
    'tiền giấy',
    'đổi tiền',
    'đồng xu',
    'bán rau',
    'buôn bán',
  ],
  lang_que: [
    'làng quê',
    'nông dân',
    'nhân dân',
    'lầm than',
    'đói khổ',
    'nghèo khổ',
    'đồng lúa',
    'ruộng',
    'thôn quê',
  ],
  bo_bien_cang: [
    'thương cảng',
    'cảng biển',
    'tàu buôn',
    'thuyền buồm',
    'hải cảng',
    'đại dương',
    'tàu ma',
  ],
  thu_vien_co: [
    'sử ký',
    'sách cổ',
    'chiếu thư',
    'tài liệu',
    'học giả',
    'thầy đồ',
    'thế hệ mai sau',
    'tâm tưởng',
    'diễn biến',
    'nghiên cứu lịch sử',
  ],
  nha_dan: [
    'trong nhà',
    'gia đình',
    'nhà gỗ',
    'người dân',
    'hộp gỗ',
  ],
  chua_co: [
    'chùa cổ',
    'đình làng',
    'tâm linh',
    'lễ hội',
    'cầu nguyện',
    'truyền thống',
    'văn hóa',
    'tôn nghiêm',
    'tôn kính',
  ],
  thien_nhien_nui_rung: [
    'núi rừng',
    'thiên nhiên',
    'bầu trời',
    'ánh sáng',
    'vùng núi',
    'đèo',
    'tam điệp',
    'hoàng hôn',
    'rừng núi',
  ],
  sa_mac_kim_tu_thap: ['sa mạc', 'kim tự tháp', 'ai cập', 'pharaoh'],
  rap_chieu_phim: ['rạp chiếu phim', 'chiếu phim', 'ly nước', 'cỡ lớn', 'bắp rang', 'mồi nhử'],
  ngan_hang_kho_bac: ['ngân hàng', 'kho bạc', 'vàng', 'tiết kiệm', 'két sắt', 'lãi suất'],
  nha_may_cong_nghiep: ['nhà máy', 'dây chuyền', 'sản xuất', 'máy in', 'hộp mực', 'công nghiệp'],
  san_chung_khoan: ['chứng khoán', 'đầu tư', 'cổ phiếu', 'tài chính', 'biểu đồ', 'kinh doanh'],
  van_phong: ['văn phòng', 'công ty', 'nhân viên', 'họp', 'làm việc', 'quản lý'],
  cua_hang: ['cửa hàng', 'siêu thị', 'quầy hàng', 'khách hàng', 'mua sắm'],
  ben_trong_co_the: ['não bộ', 'cơ thể', 'mạch máu', 'trái tim', 'giấc ngủ', 'không ngủ', 'hormone', 'tế bào'],
  dai_duong_sau: ['đáy biển', 'đại dương sâu', 'san hô', 'sinh vật biển', 'cá voi'],
  vu_tru: ['vũ trụ', 'hành tinh', 'lỗ đen', 'ngôi sao', 'thiên hà', 'einstein', 'trái đất'],
  phong_thi_nghiem: ['phòng thí nghiệm', 'thí nghiệm', 'phản ứng', 'hóa học', 'kính hiển vi'],
  phong_hoc: ['lớp học', 'học sinh', 'giáo viên', 'bài giảng', 'trường học'],
  bang_phan_toi: ['công thức', 'so sánh', 'nguyên lý', 'phân tích', 'quy tắc'],
  san_khau_giai_thich: ['giải thích', 'tóm tắt', 'khái niệm', 'định nghĩa'],
  quan_ca_phe: ['cà phê', 'trò chuyện', 'tâm sự', 'giao tiếp', 'lần đầu gặp'],
  cong_vien_hoang_hon: ['công viên', 'ghế đá', 'đi dạo', 'thư giãn', 'cảm xúc'],
  phong_khach: ['phòng khách', 'gia đình', 'ghế sofa', 'ấm cúng'],
  phong_ngu_dem: ['phòng ngủ', 'ban đêm', 'mất ngủ', 'đêm khuya', 'trằn trọc'],
  san_khau_dien_thuyet: ['diễn thuyết', 'bài học', 'tổng kết', 'thông điệp', 'chia sẻ'],
  hem_bi_an: ['bí ẩn', 'đêm tối', 'hẻm', 'thám tử', 'vụ án', 'điều tra'],
  rung_suong_mu: ['rừng sâu', 'sương mù', 'ma quái', 'rùng rợn', 'mất tích'],
  ga_tau_co: ['nhà ga', 'ga tàu', 'toa tàu', 'chuyến tàu', 'đường ray'],
  mang_luoi_ai: ['trí tuệ nhân tạo', 'mạng nơ-ron', 'neural', 'thuật toán', 'dữ liệu', 'machine learning'],
  phong_may_chu: ['máy chủ', 'server', 'lập trình', 'phần mềm', 'hệ thống mạng'],
  thanh_pho_hien_dai: ['thành phố', 'tương lai', 'đô thị', 'công nghệ cao'],
  studio_podcast: ['podcast', 'đăng ký kênh', 'theo dõi kênh', 'kết luận video', 'bình luận bên dưới'],
  trai_quan: ['doanh trại', 'trại quân', 'đóng quân', 'hạ trại', 'nghĩa quân', 'luyện quân', 'tướng sĩ', 'quân sĩ'],
  bao_tang: ['bảo tàng', 'cổ vật', 'hiện vật', 'di vật', 'triển lãm', 'museum'],
  benh_vien: ['bệnh viện', 'bác sĩ', 'phòng khám', 'bệnh nhân', 'sức khỏe', 'y tế', 'thuốc', 'hospital'],
  toa_an: ['tòa án', 'phiên tòa', 'thẩm phán', 'xét xử', 'bị cáo', 'luật sư', 'kiện', 'court'],
  bai_bien: ['bãi biển', 'bờ biển', 'kỳ nghỉ', 'du lịch', 'nghỉ dưỡng', 'beach'],
  nha_bep: ['nhà bếp', 'nấu ăn', 'bữa ăn', 'món ăn', 'ăn uống', 'đồ ăn', 'kitchen', 'cooking'],
  san_van_dong: ['sân vận động', 'bóng đá', 'thể thao', 'trận đấu', 'cầu thủ', 'khán giả', 'stadium'],
};

const STRICT_NICHE_POOLS: Record<NicheId, string[]> = {
  history: [
    'trieu_dinh',
    'thanh_co',
    'chien_truong',
    'ban_do_co',
    'cho_que',
    'lang_que',
    'bo_bien_cang',
    'thu_vien_co',
    'nha_dan',
    'chua_co',
    'thien_nhien_nui_rung',
    'bao_tang',
    'trai_quan',
  ],
  science: [
    'san_khau_giai_thich',
    'phong_thi_nghiem',
    'bang_phan_toi',
    'phong_hoc',
    'vu_tru',
    'dai_duong_sau',
    'ben_trong_co_the',
    'thien_nhien_nui_rung',
    'san_khau_dien_thuyet',
    'studio_podcast',
    'benh_vien',
  ],
  finance: [
    'san_chung_khoan',
    'ngan_hang_kho_bac',
    'van_phong',
    'cua_hang',
    'rap_chieu_phim',
    'nha_may_cong_nghiep',
    'quan_ca_phe',
    'bang_phan_toi',
    'san_khau_dien_thuyet',
    'studio_podcast',
    'san_khau_giai_thich',
  ],
  psychology: [
    'quan_ca_phe',
    'cong_vien_hoang_hon',
    'phong_khach',
    'phong_ngu_dem',
    'van_phong',
    'san_khau_dien_thuyet',
    'bang_phan_toi',
    'studio_podcast',
    'san_khau_giai_thich',
    'nha_bep',
    'bai_bien',
  ],
  story: [
    'hem_bi_an',
    'rung_suong_mu',
    'ga_tau_co',
    'nha_dan',
    'thu_vien_co',
    'bo_bien_cang',
    'thien_nhien_nui_rung',
    'chua_co',
    'lang_que',
    'quan_ca_phe',
    'phong_ngu_dem',
    'toa_an',
    'san_van_dong',
    'bai_bien',
  ],
  tech: [
    'mang_luoi_ai',
    'phong_may_chu',
    'thanh_pho_hien_dai',
    'van_phong',
    'studio_podcast',
    'bang_phan_toi',
    'nha_may_cong_nghiep',
    'san_khau_dien_thuyet',
    'san_khau_giai_thich',
  ],
};

/**
 * Returns only backgrounds that fit the niche, historical era, and story universe.
 */
export function getAllowedBackgroundPool(niche: NicheId, contextText = ''): string[] {
  const base = [...(STRICT_NICHE_POOLS[niche] ?? NICHE_PACKS[niche].recommendedBackgrounds)];

  if (
    niche === 'history' &&
    (hasWholePhrase(contextText, 'ai cập') ||
      hasWholePhrase(contextText, 'kim tự tháp') ||
      hasWholePhrase(contextText, 'sa mạc') ||
      hasWholePhrase(contextText, 'pharaoh'))
  ) {
    base.push('sa_mac_kim_tu_thap');
  }

  if (
    niche === 'science' &&
    (hasWholePhrase(contextText, 'mạng nơ-ron') ||
      hasWholePhrase(contextText, 'trí tuệ nhân tạo') ||
      hasWholePhrase(contextText, 'ai'))
  ) {
    base.push('mang_luoi_ai');
  }

  if (
    niche === 'psychology' &&
    (hasWholePhrase(contextText, 'não bộ') ||
      hasWholePhrase(contextText, 'thần kinh') ||
      hasWholePhrase(contextText, 'hormone') ||
      hasWholePhrase(contextText, 'giấc ngủ'))
  ) {
    base.push('ben_trong_co_the');
  }

  if (niche === 'story') {
    if (hasWholePhrase(contextText, 'sa mạc') || hasWholePhrase(contextText, 'kim tự tháp')) {
      base.push('sa_mac_kim_tu_thap');
    }
    if (hasWholePhrase(contextText, 'đáy biển') || hasWholePhrase(contextText, 'đại dương')) {
      base.push('dai_duong_sau');
    }
  }

  return Array.from(new Set(base));
}

function scoreBackgroundForScene(
  bgId: string,
  titleText: string,
  bodyText: string
): number {
  const phrases = BG_SEMANTIC_SIGNALS[bgId];
  if (!phrases) return 0;
  let score = 0;
  for (const phrase of phrases) {
    if (hasWholePhrase(titleText, phrase)) score += 6;
    else if (hasWholePhrase(bodyText, phrase)) score += 3;
  }
  return score;
}

/**
 * Picks a background ID suited to the scene's era, niche, and story context
 * while avoiding repeating any ID in `excludeIds` (such as adjacent scenes).
 */
export function pickNextDiverseBackground(
  niche: NicheId,
  excludeIds: string[] = [],
  hintText = '',
  cursorIndex = 0,
  projectContextText = '',
  titleHint = '',
  softExcludeIds: string[] = []
): string {
  const hardExcluded = new Set(excludeIds.filter(Boolean));
  const softExcluded = new Set(softExcludeIds.filter(Boolean));
  const pool = getAllowedBackgroundPool(niche, projectContextText || hintText);
  const titleText = titleHint || hintText;

  let bestBg = '';
  let bestScore = -Infinity;

  for (let idx = 0; idx < pool.length; idx++) {
    const bgId = pool[(cursorIndex + idx) % pool.length];
    let score = scoreBackgroundForScene(bgId, titleText, hintText);

    if (hardExcluded.has(bgId)) {
      // Never repeat immediate adjacent background when alternatives exist
      score -= 1000;
    } else if (softExcluded.has(bgId)) {
      // Mild penalty so strong semantic matches still win over unrelated backgrounds
      score -= 5;
    }

    // Small deterministic tie-breaker favoring variety order
    score += (pool.length - idx) * 0.01;

    if (score > bestScore) {
      bestScore = score;
      bestBg = bgId;
    }
  }

  return bestBg || pool[cursorIndex % pool.length] || 'san_khau_giai_thich';
}

function pickTimeOfDayForScene(
  bgId: string,
  hintText: string,
  sceneIndex: number,
  total: number
): 'day' | 'sunset' | 'night' {
  if (
    hasWholePhrase(hintText, 'ban đêm') ||
    hasWholePhrase(hintText, 'đêm khuya') ||
    hasWholePhrase(hintText, 'mất ngủ') ||
    hasWholePhrase(hintText, 'hiểm nghèo') ||
    hasWholePhrase(hintText, 'đen tối') ||
    hasWholePhrase(hintText, 'xâm lược') ||
    hasWholePhrase(hintText, 'bí ẩn') ||
    bgId === 'hem_bi_an' ||
    bgId === 'phong_ngu_dem' ||
    bgId === 'vu_tru'
  ) {
    return 'night';
  }

  if (
    hasWholePhrase(hintText, 'hoàng hôn') ||
    hasWholePhrase(hintText, 'lên ngôi') ||
    hasWholePhrase(hintText, 'chiến thắng') ||
    hasWholePhrase(hintText, 'di sản') ||
    hasWholePhrase(hintText, 'bất tử') ||
    hasWholePhrase(hintText, 'thần tốc') ||
    (total >= 5 && sceneIndex === Math.floor(total * 0.65)) ||
    (total >= 4 && sceneIndex === total - 1)
  ) {
    return 'sunset';
  }

  return 'day';
}

function pickAtmosphereForScene(
  bgId: string,
  timeOfDay: 'day' | 'sunset' | 'night',
  hintText: string,
  sceneIndex: number
): AtmosphereEffect {
  // Keep several scenes clean so visual atmosphere feels dramatic rather than noisy
  if (bgId === 'mang_luoi_ai' || bgId === 'phong_may_chu') return 'data_rain';
  if (
    bgId === 'rung_suong_mu' ||
    bgId === 'hem_bi_an' ||
    (bgId === 'chien_truong' &&
      (timeOfDay === 'night' ||
        hasWholePhrase(hintText, 'xâm lược') ||
        hasWholePhrase(hintText, 'biển lửa') ||
        hasWholePhrase(hintText, 'hiểm nghèo')))
  ) {
    return 'fog';
  }
  if (
    bgId === 'vu_tru' ||
    bgId === 'ngan_hang_kho_bac' ||
    (bgId === 'trieu_dinh' && hasWholePhrase(hintText, 'lên ngôi'))
  ) {
    return 'sparkles';
  }
  if (
    bgId === 'quan_ca_phe' ||
    bgId === 'rap_chieu_phim' ||
    bgId === 'studio_podcast' ||
    bgId === 'thanh_pho_hien_dai'
  ) {
    return 'bokeh';
  }
  if (
    sceneIndex % 3 === 0 &&
    (bgId === 'cho_que' ||
      bgId === 'lang_que' ||
      bgId === 'chua_co' ||
      bgId === 'cong_vien_hoang_hon' ||
      bgId === 'thien_nhien_nui_rung' ||
      bgId === 'thanh_co')
  ) {
    return timeOfDay === 'night' ? 'none' : 'sunbeams';
  }
  return 'none';
}

/**
 * Diversifies backgrounds, lighting (`timeOfDay`), atmosphere effects, and subtle camera motion
 * strictly within the story's era & semantic context so consecutive timeframes never share the same background.
 */
export function diversifyProjectBackgrounds(project: MovieProject): MovieProject {
  const next: MovieProject = JSON.parse(JSON.stringify(project));
  next.updatedAt = new Date().toISOString();

  const projectContextText = `${next.title} ${next.scenes
    .map((s) => `${s.title} ${s.dialogues.map((d) => d.text).join(' ')}`)
    .join(' ')}`;

  const recentWindow: string[] = [];
  const total = next.scenes.length;

  for (let i = 0; i < total; i++) {
    const sc = next.scenes[i];
    const bodyText = sc.dialogues.map((d) => d.text).join(' ');
    const hintText = `${sc.title} ${bodyText}`;

    const prevBg = i > 0 ? next.scenes[i - 1].backgroundId : '';
    const softRecent = recentWindow.slice(-3);

    // Địa điểm đã có trong sổ địa điểm: dùng đúng bối cảnh của địa điểm đó
    const planned = sc.location ? next.locations?.find((l) => l.key === normalizeLocation(sc.location!)) : undefined;
    if (planned) {
      sc.backgroundId = planned.backgroundId;
      recentWindow.push(sc.backgroundId);
      continue;
    }

    // Cùng địa điểm với cảnh trước (AI ghi "location" giống nhau): giữ nguyên bối cảnh cho liền mạch
    const prevScene = i > 0 ? next.scenes[i - 1] : undefined;
    if (prevScene && sc.location && prevScene.location && isSameLocation(sc, prevScene)) {
      sc.backgroundId = prevScene.backgroundId;
      sc.timeOfDay = prevScene.timeOfDay;
      sc.atmosphere = prevScene.atmosphere;
      recentWindow.push(sc.backgroundId);
      continue;
    }

    let chosen = pickNextDiverseBackground(
      next.niche,
      [prevBg],
      bodyText,
      i,
      projectContextText,
      sc.title,
      softRecent
    );

    // Guarantee strictly no back-to-back duplicate
    if (chosen === prevBg) {
      chosen = pickNextDiverseBackground(
        next.niche,
        [prevBg],
        bodyText,
        i + 1,
        projectContextText,
        sc.title
      );
    }

    sc.backgroundId = chosen;
    recentWindow.push(chosen);

    sc.timeOfDay = pickTimeOfDayForScene(chosen, hintText, i, total);
    sc.atmosphere = pickAtmosphereForScene(chosen, sc.timeOfDay, hintText, i);

    const sameZoom = Math.abs((sc.camera?.endZoom ?? 1) - (sc.camera?.startZoom ?? 1)) < 0.01;
    if (sameZoom && (sc.camera?.panX ?? 0) === 0) {
      sc.camera =
        i % 2 === 0
          ? { startZoom: 1.0, endZoom: 1.06, panX: 0, panY: 0 }
          : { startZoom: 1.06, endZoom: 1.0, panX: 0, panY: 0 };
    }
  }

  return next;
}
