/**
 * Biến thể bối cảnh theo địa điểm — không tốn AI.
 *
 * 1. Thời điểm & không khí theo lời kể từng trường đoạn: "đêm giao thừa" → đêm, "khói lửa" → tàn lửa,
 *    "bình minh" → sắc hồng sớm, "mưa" → mưa…  (chỉ đọc 2 câu đầu + tiêu đề để không bắt nhầm hồi tưởng)
 * 2. Hai địa điểm KHÁC nhau dùng chung một bối cảnh vẽ sẵn (vd 2 trận địa cùng "chiến trường"):
 *    nơi xuất hiện sau được thêm vật mốc ở xa đúng loại nơi (đồn lũy, lều trại, cổng thành, thuyền…)
 *    và một sắc màu khác, để người xem thấy rõ đã đổi nơi. Nơi xuất hiện đầu tiên giữ nguyên bối cảnh gốc.
 * Cùng một địa điểm luôn có cùng vật mốc & sắc màu.
 */
import type {
  AtmosphereEffect,
  BackgroundTint,
  BackgroundVariant,
  MovieProject,
  Scene,
  VectorDrawOp,
} from '../types.js';
import { normalizeLocation } from '../utils/location.js';

const BRAND_OUTRO_ID = 'brand_outro';

const has = (text: string, re: RegExp) => re.test(text.toLowerCase());

const NIGHT_RE = /(^|[^\p{L}])(đêm|nửa đêm|khuya|giao thừa|ánh trăng|dưới trăng|trời tối|tối mịt|canh (hai|ba|tư|năm))(?=$|[^\p{L}])/u;
const SUNSET_RE = /(^|[^\p{L}])(hoàng hôn|chiều tà|chạng vạng|xế chiều|chiều muộn|nắng tắt|ráng chiều)(?=$|[^\p{L}])/u;
const DAWN_RE = /(^|[^\p{L}])(bình minh|rạng sáng|rạng đông|sáng sớm|tờ mờ sáng|mờ sáng|tinh mơ)(?=$|[^\p{L}])/u;
const FIRE_RE = /(^|[^\p{L}])(khói lửa|biển lửa|bốc cháy|cháy rụi|lửa cháy|thiêu rụi|phóng hỏa|hỏa công|rực lửa|đốt (đồn|trại|thành|thuyền))(?=$|[^\p{L}])/u;
const SMOKE_RE = /(^|[^\p{L}])(khói|bụi mù|khói súng)(?=$|[^\p{L}])/u;
const RAIN_RE = /(^|[^\p{L}])(mưa|giông|bão)(?=$|[^\p{L}])/u;
const FOG_RE = /(^|[^\p{L}])(sương mù|sương|mù mịt|mây mù)(?=$|[^\p{L}])/u;
const SNOW_RE = /(^|[^\p{L}])(tuyết)(?=$|[^\p{L}])/u;
const WAR_RE = /(^|[^\p{L}])(trận|quân|giặc|đánh|tấn công|chiến|binh|tướng|vây|đồn)(?=$|[^\p{L}])/u;

/** Không khí AI hay để mặc định — được phép thay khi lời kể nói rõ */
const GENERIC_ATMOSPHERE: AtmosphereEffect[] = ['none', 'sunbeams', 'sparkles', 'bokeh'];

/** 2 câu đầu + tiêu đề: đủ để biết lúc nào, ở đâu, không bắt nhầm câu hồi tưởng cuối đoạn */
function openingText(sc: Scene): string {
  const narration = [...sc.dialogues]
    .sort((a, b) => a.startTime - b.startTime)
    .map((d) => d.text)
    .join(' ');
  const firstTwo = narration.split(/(?<=[.!?…])\s+/).slice(0, 2).join(' ');
  return `${sc.title} ${firstTwo}`;
}

export interface SceneMood {
  timeOfDay?: 'night' | 'sunset';
  dawn?: boolean;
  atmosphere?: AtmosphereEffect;
}

export function detectSceneMood(sc: Scene): SceneMood {
  const text = openingText(sc);
  const mood: SceneMood = {};
  if (has(text, NIGHT_RE)) mood.timeOfDay = 'night';
  else if (has(text, SUNSET_RE)) mood.timeOfDay = 'sunset';
  else if (has(text, DAWN_RE)) mood.dawn = true;
  if (has(text, FIRE_RE)) mood.atmosphere = 'embers';
  else if (has(text, RAIN_RE)) mood.atmosphere = 'rain';
  else if (has(text, SNOW_RE)) mood.atmosphere = 'snow';
  else if (has(text, FOG_RE)) mood.atmosphere = 'fog';
  else if (has(text, SMOKE_RE) && has(text, WAR_RE)) mood.atmosphere = 'smoke';
  return mood;
}

const m = (motif: VectorDrawOp['motif'], x: number, y: number, w: number, h: number, color: string, accent: string, count?: number, anim?: VectorDrawOp['anim']): VectorDrawOp => ({
  op: 'motif',
  motif,
  x,
  y,
  w,
  h,
  color,
  accent,
  ...(count ? { count } : {}),
  ...(anim ? { anim } : {}),
  alpha: 0.92,
});

/** Vật mốc theo loại nơi chốn trong tên địa điểm (đặt 2 bên khung, sát chân trời) */
function landmarksFor(name: string, context: string, side: 'left' | 'right'): VectorDrawOp[] {
  const n = name.toLowerCase();
  const war = has(`${name} ${context}`, WAR_RE);
  const fire = has(context, FIRE_RE);
  const a = side === 'left' ? 0.14 : 0.86;
  const b = side === 'left' ? 0.86 : 0.14;
  const out: VectorDrawOp[] = [];
  if (/(sông|bến|đò|cửa biển|bờ|đầm|hồ)/u.test(n)) {
    out.push(m('ship', a, 0.7, 0.16, 0.16, '#7c2d12', '#fbbf24'));
    if (war) out.push(m('war_flag', b, 0.72, 0.05, 0.24, '#b91c1c', '#facc15', 2));
  } else if (/(gò|trận|đồn|chiến|lũy|ải)/u.test(n)) {
    out.push(m('fort', a, 0.72, 0.34, 0.21, '#78350f', '#b45309', 3));
    out.push(fire ? m('smoke_column', b, 0.68, 0.12, 0.42, '#57534e', '#a8a29e') : m('war_flag', b, 0.72, 0.05, 0.24, '#b91c1c', '#facc15', 2));
  } else if (/(trại|doanh|đóng quân|hành dinh)/u.test(n)) {
    out.push(m('tent', a, 0.73, 0.22, 0.13, '#a16207', '#dc2626', 3));
    out.push(m('war_flag', b, 0.72, 0.05, 0.24, '#b91c1c', '#facc15', 2));
  } else if (/(thành|kinh đô|kinh thành|cổng|hoàng thành)/u.test(n)) {
    out.push(m('city_gate', a, 0.72, 0.28, 0.24, '#78716c', '#b91c1c'));
    if (war) out.push(m('war_flag', b, 0.72, 0.05, 0.22, '#b91c1c', '#facc15', 2));
  } else if (/(làng|quê|xóm|thôn|ruộng|đồng)/u.test(n)) {
    out.push(m('bamboo', a, 0.76, 0.18, 0.34, '#4d7c0f', '#65a30d', 2, 'sway'));
  } else if (/(cầu)/u.test(n)) {
    out.push(m('bridge', a, 0.74, 0.3, 0.12, '#92400e', '#78350f'));
  } else if (/(chùa|đình|đền|miếu|tháp)/u.test(n)) {
    out.push(m('pagoda', a, 0.72, 0.16, 0.3, '#7f1d1d', '#f59e0b', 3));
  } else if (/(núi|đèo|rừng|hang)/u.test(n)) {
    out.push(war ? m('war_flag', a, 0.72, 0.05, 0.24, '#b91c1c', '#facc15', 3) : m('bamboo', a, 0.76, 0.16, 0.3, '#3f6212', '#4d7c0f', 2, 'sway'));
  } else {
    out.push(war ? m('war_flag', a, 0.72, 0.05, 0.24, '#b91c1c', '#facc15', 2) : m('lantern', a, 0.3, 0.06, 0.1, '#dc2626', '#fde047', undefined, 'sway'));
  }
  if (fire && !out.some((o) => o.motif === 'smoke_column')) out.push(m('smoke_column', b, 0.68, 0.12, 0.42, '#57534e', '#a8a29e'));
  return out.slice(0, 3);
}

const TINT_CYCLE: BackgroundTint[] = ['cool', 'warm', 'dusk', 'gold', 'mist'];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Áp biến thể cho cả phim (sửa trực tiếp). Gọi lại an toàn: kết quả giống nhau với cùng đầu vào.
 * - Thời điểm/không khí: chỉ đổi khi cảnh đang để mặc định (ban ngày / không khí chung chung).
 * - Vật mốc & sắc màu: chỉ cho địa điểm "đụng hàng" bối cảnh vẽ sẵn với địa điểm khác xuất hiện trước.
 */
export function applyLocationVariants(project: MovieProject): void {
  const isCustom = (id: string) => Boolean(project.customBackgrounds?.[id]);
  const firstOwner = new Map<string, string>(); // backgroundId → key địa điểm đầu tiên dùng nó
  const sharers = new Map<string, number>(); // backgroundId → số địa điểm đã dùng
  const entries = new Map((project.locations ?? []).map((l) => [l.key, l]));
  const variantByKey = new Map<string, BackgroundVariant | undefined>();

  // Gom ngữ cảnh mỗi địa điểm
  const context = new Map<string, string>();
  for (const sc of project.scenes) {
    if (!sc.location?.trim()) continue;
    const k = normalizeLocation(sc.location);
    context.set(k, `${context.get(k) ?? ''} ${sc.title} ${sc.dialogues.map((d) => d.text).join(' ')}`);
  }

  for (const sc of project.scenes) {
    if (sc.id === BRAND_OUTRO_ID) continue;

    // 1. Thời điểm & không khí theo lời kể
    const mood = detectSceneMood(sc);
    if (mood.timeOfDay && (sc.timeOfDay ?? 'day') === 'day') sc.timeOfDay = mood.timeOfDay;
    if (mood.atmosphere && GENERIC_ATMOSPHERE.includes(sc.atmosphere ?? 'none')) sc.atmosphere = mood.atmosphere;

    // 2. Biến thể theo địa điểm
    if (!sc.location?.trim() || isCustom(sc.backgroundId)) {
      delete sc.backgroundVariant;
      if (mood.dawn && !isCustom(sc.backgroundId)) sc.backgroundVariant = { tint: 'dawn' };
      continue;
    }
    const key = normalizeLocation(sc.location);
    if (!variantByKey.has(key)) {
      const owner = firstOwner.get(sc.backgroundId);
      let variant: BackgroundVariant | undefined;
      if (owner === undefined) {
        firstOwner.set(sc.backgroundId, key);
        sharers.set(sc.backgroundId, 1);
      } else if (owner !== key) {
        const nth = sharers.get(sc.backgroundId) ?? 1;
        sharers.set(sc.backgroundId, nth + 1);
        const ctx = context.get(key) ?? '';
        const fire = has(ctx, FIRE_RE);
        variant = {
          tint: fire ? 'ember' : TINT_CYCLE[(hash(key) + nth - 1) % TINT_CYCLE.length],
          landmarks: landmarksFor(sc.location, ctx, nth % 2 === 1 ? 'left' : 'right'),
        };
      }
      variantByKey.set(key, variant);
      const entry = entries.get(key);
      if (entry) {
        if (variant) entry.variant = variant;
        else delete entry.variant;
      }
    }
    const entry = entries.get(key);
    const v = entry?.variantOff ? undefined : variantByKey.get(key);
    const tint = mood.dawn && (!v?.tint || v.tint === 'none') ? 'dawn' : v?.tint;
    if (v || tint) sc.backgroundVariant = { ...(v ?? {}), ...(tint ? { tint } : {}) };
    else delete sc.backgroundVariant;
  }
}

/** Mô tả ngắn cho giao diện */
export function describeVariant(v: BackgroundVariant | undefined): string {
  if (!v) return '';
  const TINT: Record<BackgroundTint, string> = {
    none: '',
    warm: 'sắc ấm',
    cool: 'sắc lạnh',
    ember: 'ánh lửa',
    mist: 'mờ sương',
    dawn: 'bình minh',
    gold: 'nắng vàng',
    dusk: 'tím chiều',
  };
  const MOTIF: Record<string, string> = {
    fort: 'đồn lũy',
    war_flag: 'cờ trận',
    tent: 'lều trại',
    city_gate: 'cổng thành',
    smoke_column: 'cột khói',
    bamboo: 'bụi tre',
    bridge: 'cầu',
    ship: 'thuyền',
    pagoda: 'chùa tháp',
    lantern: 'đèn lồng',
  };
  const parts = [TINT[v.tint ?? 'none'], ...(v.landmarks ?? []).map((l) => MOTIF[l.motif ?? ''] ?? l.motif ?? '')].filter(Boolean);
  return parts.join(' · ');
}
