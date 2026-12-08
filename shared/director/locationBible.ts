/**
 * Sổ địa điểm: gom các trường đoạn theo `scene.location`, chấm điểm từng bối cảnh theo TÊN ĐỊA ĐIỂM
 * (phần đầu tên — vd "Gò Đống Đa" trong "Gò Đống Đa, Thăng Long" — nặng ký nhất), rồi tới tiêu đề/ghi chú
 * và lời kể. Mỗi địa điểm dùng MỘT bối cảnh cho mọi trường đoạn ở đó.
 *
 * Lựa chọn của AI viết kịch bản được giữ nếu vẫn hợp với địa điểm; máy chỉ sửa khi lệch rõ
 * (vd địa điểm là "gò/trận" mà AI chọn "thành đá"). Người dùng chọn tay (source 'user') không bao giờ bị ghi đè.
 */
import type { LocationEntry, LocationMatchConfidence, MovieProject, NicheId, Scene } from '../types.js';
import { BACKGROUND_CATALOG } from '../engine/backgrounds.js';
import { BG_SEMANTIC_SIGNALS, getAllowedBackgroundPool, hasWholePhrase } from '../utils/backgroundDiversifier.js';
import { normalizeLocation } from '../utils/location.js';
import { applyLocationVariants } from './locationVariant.js';

const BRAND_OUTRO_ID = 'brand_outro';

/** Từ chỉ LOẠI nơi chốn trong tên địa điểm → bối cảnh vẽ sẵn tương ứng */
const PLACE_KIND: Record<string, string[]> = {
  trieu_dinh: ['điện', 'cung', 'hoàng cung', 'cung điện', 'triều đình', 'triều', 'ngai vàng', 'chính điện', 'phủ chúa', 'vương phủ', 'nội cung'],
  thanh_co: ['thành', 'kinh thành', 'hoàng thành', 'thành lũy', 'cổng thành', 'thành trì', 'đồn', 'pháo đài', 'kinh đô', 'tường thành'],
  chien_truong: ['gò', 'chiến trường', 'trận', 'trận địa', 'chiến địa', 'sông', 'bờ sông', 'bến', 'cửa sông', 'bãi', 'đầm', 'mặt trận', 'chiến tuyến'],
  thien_nhien_nui_rung: ['núi', 'đèo', 'rừng', 'hang', 'thung lũng', 'ải', 'đỉnh', 'vách đá', 'cao nguyên'],
  trai_quan: ['doanh trại', 'trại', 'đại bản doanh', 'bản doanh', 'quân doanh', 'hành dinh', 'lều', 'nơi đóng quân'],
  cho_que: ['chợ', 'phiên chợ', 'phố chợ', 'phố'],
  lang_que: ['làng', 'thôn', 'xóm', 'đồng', 'cánh đồng', 'ruộng', 'quê', 'nông thôn'],
  nha_dan: ['nhà', 'túp lều', 'mái tranh', 'gian nhà', 'căn nhà', 'nhà tranh'],
  chua_co: ['chùa', 'đình', 'đền', 'miếu', 'văn miếu', 'lăng', 'tháp', 'đàn tế', 'tế đàn'],
  thu_vien_co: ['thư phòng', 'thư viện', 'quốc tử giám', 'trường thi', 'phòng sách', 'học đường'],
  bo_bien_cang: ['cảng', 'thương cảng', 'hải cảng', 'cửa biển', 'biển', 'bến thuyền', 'vịnh', 'đảo'],
  ban_do_co: ['bản đồ', 'toàn cảnh', 'biên giới', 'lãnh thổ', 'cả nước', 'khắp nơi', 'toàn quốc', 'hành trình'],
  bao_tang: ['bảo tàng', 'ngày nay', 'hiện nay', 'hôm nay', 'thời hiện đại', 'di tích'],
  sa_mac_kim_tu_thap: ['sa mạc', 'kim tự tháp', 'ai cập'],
  // ngách khác
  van_phong: ['văn phòng', 'công ty', 'phòng họp'],
  phong_thi_nghiem: ['phòng thí nghiệm', 'phòng lab'],
  phong_hoc: ['lớp học', 'trường học', 'phòng học'],
  vu_tru: ['vũ trụ', 'không gian', 'quỹ đạo', 'hành tinh'],
  dai_duong_sau: ['đáy biển', 'đại dương', 'dưới nước'],
  benh_vien: ['bệnh viện', 'phòng khám'],
  quan_ca_phe: ['quán cà phê', 'quán cafe', 'quán'],
  phong_khach: ['phòng khách'],
  phong_ngu_dem: ['phòng ngủ'],
  nha_bep: ['nhà bếp', 'bếp'],
  bai_bien: ['bãi biển', 'bờ biển'],
  san_chung_khoan: ['sàn chứng khoán', 'sàn giao dịch'],
  ngan_hang_kho_bac: ['ngân hàng', 'kho bạc', 'kho vàng'],
  nha_may_cong_nghiep: ['nhà máy', 'xưởng', 'công xưởng'],
  cua_hang: ['cửa hàng', 'siêu thị'],
  ga_tau_co: ['nhà ga', 'ga tàu', 'toa tàu'],
  hem_bi_an: ['hẻm', 'con hẻm', 'phố đêm'],
  rung_suong_mu: ['rừng sâu', 'rừng già'],
  toa_an: ['tòa án', 'phiên tòa', 'pháp đình'],
  san_van_dong: ['sân vận động', 'sân bóng'],
  thanh_pho_hien_dai: ['thành phố', 'đô thị'],
};

export interface BackgroundCandidate {
  id: string;
  name: string;
  score: number;
}

function countHits(text: string, phrases: string[]): number {
  let n = 0;
  for (const p of phrases) if (hasWholePhrase(text, p)) n++;
  return n;
}

/** Chấm điểm mọi bối cảnh hợp ngách cho một địa điểm. */
export function scoreBackgroundsForLocation(
  niche: NicheId,
  locationName: string,
  contextText: string,
  projectText = ''
): BackgroundCandidate[] {
  const parts = locationName.split(/[,;–—-]/).map((x) => x.trim()).filter(Boolean);
  const head = parts[0] ?? '';
  const tail = parts.slice(1).join(' ');
  const pool = getAllowedBackgroundPool(niche, `${projectText} ${locationName} ${contextText}`);
  return pool
    .map((id) => {
      const kind = PLACE_KIND[id] ?? [];
      const sem = BG_SEMANTIC_SIGNALS[id] ?? [];
      let score = 0;
      score += countHits(head, kind) * 10 + countHits(head, sem) * 6;
      score += countHits(tail, kind) * 3 + countHits(tail, sem) * 3;
      score += Math.min(6, countHits(contextText, kind) * 1.5 + countHits(contextText, sem));
      return { id, name: BACKGROUND_CATALOG.find((b) => b.id === id)?.name ?? id, score };
    })
    .sort((a, b) => b.score - a.score);
}

const confidenceOf = (score: number): LocationMatchConfidence => (score >= 10 ? 'high' : score >= 4 ? 'medium' : 'low');

export interface LocationGroup {
  key: string;
  name: string;
  scenes: Scene[];
}

/** Gom trường đoạn theo địa điểm (theo thứ tự xuất hiện). Cảnh không ghi địa điểm thì bỏ qua. */
export function groupScenesByLocation(project: MovieProject): LocationGroup[] {
  const map = new Map<string, LocationGroup>();
  for (const sc of project.scenes) {
    if (sc.id === BRAND_OUTRO_ID || !sc.location?.trim()) continue;
    const key = normalizeLocation(sc.location);
    if (!key) continue;
    const g = map.get(key) ?? { key, name: sc.location.trim(), scenes: [] };
    g.scenes.push(sc);
    map.set(key, g);
  }
  return [...map.values()];
}

const sceneText = (sc: Scene) => `${sc.title} ${sc.notes ?? ''} ${sc.dialogues.map((d) => d.text).join(' ')}`;

export function locationContext(group: LocationGroup): string {
  return group.scenes.map(sceneText).join(' ');
}

export interface LocationPlanResult {
  project: MovieProject;
  locations: LocationEntry[];
  /** Số trường đoạn bị đổi bối cảnh */
  changedScenes: number;
}

/**
 * Lập sổ địa điểm & gán bối cảnh. Không sửa đầu vào.
 * - user/custom trong sổ cũ: giữ nguyên.
 * - AI chọn bối cảnh vẽ riêng (ai_bg_*) cho địa điểm: giữ.
 * - AI chọn bối cảnh vẽ sẵn: giữ nếu điểm ≥ 50% điểm tốt nhất, ngược lại đổi sang bối cảnh tốt nhất.
 */
export function planLocations(input: MovieProject): LocationPlanResult {
  const project: MovieProject = JSON.parse(JSON.stringify(input));
  const prev = new Map((input.locations ?? []).map((l) => [l.key, l]));
  const projectText = `${project.title} ${project.scenes.map((s) => s.title).join(' ')}`;
  const locations: LocationEntry[] = [];
  let changedScenes = 0;

  for (const g of groupScenesByLocation(project)) {
    const old = prev.get(g.key);
    let entry: LocationEntry;
    const isCustom = (id: string) => Boolean(project.customBackgrounds?.[id]);
    if (old && (old.source === 'user' || old.source === 'custom') && (BACKGROUND_CATALOG.some((b) => b.id === old.backgroundId) || isCustom(old.backgroundId))) {
      entry = { ...old, name: g.name };
    } else {
      const ranked = scoreBackgroundsForLocation(project.niche, g.name, locationContext(g), projectText);
      const best = ranked[0];
      // Lựa chọn của AI: bối cảnh xuất hiện nhiều nhất trong các trường đoạn của địa điểm
      const votes = new Map<string, number>();
      for (const sc of g.scenes) votes.set(sc.backgroundId, (votes.get(sc.backgroundId) ?? 0) + 1);
      const aiPick = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (aiPick && isCustom(aiPick)) {
        entry = { key: g.key, name: g.name, backgroundId: aiPick, confidence: 'high', source: 'custom' };
      } else {
        const aiScore = ranked.find((r) => r.id === aiPick)?.score ?? -1;
        const keepAi = aiPick !== undefined && aiScore >= 0 && (aiScore >= best.score * 0.5 || best.score < 4);
        const chosen = keepAi ? aiPick! : best.id;
        const score = keepAi ? Math.max(aiScore, 0) : best.score;
        entry = {
          key: g.key,
          name: g.name,
          backgroundId: chosen,
          confidence: confidenceOf(keepAi && aiScore < 4 && best.score < 4 ? aiScore : score),
          source: keepAi ? 'ai' : 'match',
        };
      }
    }
    // Nhớ lựa chọn ban đầu của AI viết kịch bản (lần lập sổ đầu tiên), để có thể quay về
    const firstPick = (() => {
      const votes = new Map<string, number>();
      for (const sc of g.scenes) votes.set(sc.backgroundId, (votes.get(sc.backgroundId) ?? 0) + 1);
      return [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    })();
    entry.originalBackgroundId = old?.originalBackgroundId ?? firstPick;
    for (const sc of g.scenes) {
      if (sc.backgroundId !== entry.backgroundId) {
        sc.backgroundId = entry.backgroundId;
        changedScenes++;
      }
    }
    locations.push(entry);
  }

  project.locations = locations;
  applyLocationVariants(project);
  return { project, locations, changedScenes };
}

/** Người dùng chọn bối cảnh cho một địa điểm: áp cho mọi trường đoạn ở đó và khóa lại. */
export function setLocationBackground(
  project: MovieProject,
  key: string,
  backgroundId: string,
  source?: LocationEntry['source']
): void {
  const groups = groupScenesByLocation(project);
  const g = groups.find((x) => x.key === key);
  if (!g) return;
  const before = g.scenes[0].backgroundId;
  for (const sc of g.scenes) sc.backgroundId = backgroundId;
  const custom = Boolean(project.customBackgrounds?.[backgroundId]);
  const list = project.locations ?? (project.locations = []);
  const existing = list.find((l) => l.key === key);
  const entry: LocationEntry = {
    key,
    name: g.name,
    backgroundId,
    confidence: 'high',
    source: source ?? (custom ? 'custom' : 'user'),
    originalBackgroundId: existing?.originalBackgroundId ?? before,
  };
  if (existing) Object.assign(existing, entry);
  else list.push(entry);
  applyLocationVariants(project);
}

/** Địa điểm khớp kém (nên để AI vẽ riêng hoặc người dùng chọn tay). */
export function weakLocations(project: MovieProject): LocationEntry[] {
  return (project.locations ?? []).filter((l) => l.confidence === 'low' && (l.source === 'match' || l.source === 'ai'));
}

/** Sau khi AI vẽ bối cảnh riêng cho vài trường đoạn: mọi trường đoạn cùng địa điểm dùng chung bối cảnh vừa vẽ. */
export function adoptCustomBackgroundsForLocations(project: MovieProject, sceneIds: string[]): number {
  let n = 0;
  for (const g of groupScenesByLocation(project)) {
    const drawn = g.scenes.find((s) => sceneIds.includes(s.id) && project.customBackgrounds?.[s.backgroundId]);
    if (!drawn) continue;
    setLocationBackground(project, g.key, drawn.backgroundId);
    n++;
  }
  return n;
}
