/**
 * Dàn cảnh tự động (Đạo diễn): đọc lời kể của trường đoạn để
 *  - thêm QUẦN CHÚNG khi kể về đoàn quân / dân làng (kéo pháo, hành quân, reo hò, cày cấy…),
 *  - thêm NGUỒN SÁNG khi có đèn dầu, nến, đống lửa, đuốc (hoặc cảnh đêm trong nhà).
 * Mọi mục có id tiền tố dir_ để lần dựng sau thay thế; mục người dùng tự thêm được giữ nguyên.
 */
import type {
  AnimationId,
  AspectRatio,
  CrowdGroup,
  EmotionId,
  HeldItemId,
  MovieProject,
  Scene,
  SceneActor,
  SceneLight,
  SceneLightKind,
} from '../types.js';
import { CHARACTER_PRESETS } from '../engine/characters.js';

const DIR = 'dir_';

const GROUP_RE =
  /(đoàn quân|đại quân|quân lính|binh lính|binh sĩ|nghĩa quân|nghĩa binh|quân sĩ|tướng sĩ|quân ta|quân giặc|quân địch|vạn quân|nghìn quân|ngàn quân|đội quân|toán quân|dân làng|dân chúng|bà con|đoàn người|đám đông|muôn dân|dân phu|người dân|trăm họ|thủy binh|kỵ binh|quân thanh|quân minh|quân nguyên|quân mông)/i;
const ENEMY_RE = /(quân thanh|giặc thanh|nhà thanh|quân minh|giặc minh|quân nguyên|giặc nguyên|mông cổ|nguyên mông|quân giặc|quân địch|giặc)/i;
const CIVIL_RE = /(dân làng|dân chúng|bà con|người dân|muôn dân|trăm họ|dân phu|đoàn người|đám đông)/i;

interface ActionRule {
  re: RegExp;
  animation: AnimationId;
  holding?: HeldItemId;
  emotions: EmotionId[];
  rope?: boolean;
}
const ACTION_RULES: ActionRule[] = [
  { re: /(kéo pháo|kéo thuyền|kéo gỗ|kéo dây|kéo đá|kéo xe|ra sức kéo|cùng kéo|kéo lên)/i, animation: 'pull', emotions: ['determined', 'determined', 'angry', 'worried'], rope: true },
  { re: /(đẩy xe|đẩy thuyền|đẩy pháo|ra sức đẩy|cùng đẩy)/i, animation: 'push', emotions: ['determined', 'determined', 'worried'] },
  { re: /(đuốc|đêm hành quân|thắp lửa)/i, animation: 'raise', holding: 'torch', emotions: ['determined', 'neutral'] },
  { re: /(reo hò|hò reo|ăn mừng|mừng chiến thắng|vui mừng|hân hoan|tung hô|đại thắng)/i, animation: 'celebrate', emotions: ['happy', 'happy', 'surprised'] },
  { re: /(hành quân|tiến quân|rầm rập|xuất quân|tiến về|thần tốc|lên đường)/i, animation: 'walk', holding: 'spear', emotions: ['determined', 'neutral'] },
  { re: /(cày|cấy|gặt|ruộng|đồng áng)/i, animation: 'hold', holding: 'hoe', emotions: ['neutral', 'happy', 'thinking'] },
  { re: /(xung trận|giao chiến|xông lên|tấn công|đánh tan|phá vây|công thành)/i, animation: 'raise', holding: 'sword', emotions: ['angry', 'determined'] },
  { re: /(lo sợ|hoảng loạn|khiếp sợ|kinh hãi|tháo chạy|bỏ chạy)/i, animation: 'shock', emotions: ['worried', 'surprised', 'sad'] },
  { re: /(đói|khổ cực|lầm than|đau khổ|tang tóc)/i, animation: 'idle', emotions: ['sad', 'worried', 'sad'] },
];

const LIGHT_RULES: { re: RegExp; kind: SceneLightKind }[] = [
  { re: /(đống lửa|lửa trại|bếp lửa|ánh lửa)/i, kind: 'fire' },
  { re: /(ngọn nến|cây nến|ánh nến|\bnến\b)/i, kind: 'candle' },
  { re: /(ngọn đuốc|bó đuốc)/i, kind: 'torch' },
  { re: /(đèn dầu|ngọn đèn|ánh đèn|đèn leo lét|đèn chong)/i, kind: 'lamp' },
  { re: /(ánh trăng|trăng sáng|vầng trăng)/i, kind: 'moon' },
];

const INDOOR_BG = /^(nha_dan|thu_vien_co|phong_|trieu_dinh)/;

function sceneText(scene: Scene): string {
  return `${scene.title ?? ''} ${scene.location ?? ''} ${scene.dialogues.map((d) => d.text).join(' ')}`.toLowerCase();
}

function isSoldier(id: string, role = '', outfit = '', headwear = ''): boolean {
  return /linh|binh|quân|tuong/.test(`${id} ${role}`.toLowerCase()) || outfit === 'ao_giap' || headwear === 'mu_linh';
}

/** Nhân vật gốc cho đám đông: ưu tiên nhân vật có sẵn trong phim, không trùng người dẫn */
function pickCrowdBase(project: MovieProject, text: string, presenter: SceneActor, anim: AnimationId): string {
  // Ăn mừng / hành quân / xung trận là quân ta; phe địch chỉ khi đứng đó hoặc hoảng loạn
  const enemy = ENEMY_RE.test(text) && (anim === 'idle' || anim === 'shock');
  const civil = CIVIL_RE.test(text) && !/(quân|binh|lính)/.test(text.replace(CIVIL_RE, ''));
  const pool = [
    ...project.characters.filter((c) => c.id !== presenter.characterId),
    ...CHARACTER_PRESETS.filter((c) => !project.characters.some((p) => p.id === c.id)),
  ];
  const find = (pred: (c: (typeof pool)[number]) => boolean) => pool.find(pred)?.id;
  if (civil) return find((c) => /dan_lang|nong_dan|ba_ban_rau/.test(c.id)) ?? 'dan_lang';
  if (enemy && /thanh/.test(text)) return find((c) => /nha_thanh/.test(c.id) && !/tuong/.test(c.id)) ?? 'linh_nha_thanh';
  if (enemy) return find((c) => c.id === 'linh_co') ?? 'linh_co';
  if (/(tây sơn|quang trung|nguyễn huệ|áo vải)/.test(text)) return 'linh_tay_son';
  // Lính phe ta có sẵn trong phim (không lấy tướng, không lấy lính giặc)
  const own = project.characters.find(
    (c) =>
      c.id !== presenter.characterId &&
      isSoldier(c.id, c.role, c.outfit, c.headwear) &&
      !/tuong|tướng|thanh|giặc|xâm lược/.test(`${c.id} ${c.role}`.toLowerCase())
  );
  return own?.id ?? 'linh_co';
}

export interface StagingResult {
  crowd: number;
  lights: number;
}

export function stageSceneExtras(project: MovieProject, scene: Scene, presenter: SceneActor, aspect: AspectRatio): StagingResult {
  scene.crowd = (scene.crowd ?? []).filter((g) => !g.id.startsWith(DIR));
  scene.lights = (scene.lights ?? []).filter((l) => !l.id.startsWith(DIR));
  const result: StagingResult = { crowd: 0, lights: 0 };
  if (scene.id === 'brand_outro' || scene.id === 'short_cta') return result;
  const text = sceneText(scene);
  const vertical = aspect === '9:16';
  const otherSide = presenter.x < 0.5;

  // ---------- Quần chúng ----------
  // Quần chúng cổ trang chỉ hợp với kênh lịch sử
  if (project.niche === 'history' && scene.crowd.length === 0 && GROUP_RE.test(text)) {
    const rule = ACTION_RULES.find((r) => r.re.test(text));
    const base = pickCrowdBase(project, text, presenter, rule?.animation ?? 'idle');
    const count = vertical ? 4 : 5;
    // Khổ dọc chật: đứng lùi xa hẳn và nhỏ để người dẫn vẫn nổi bật
    const g: CrowdGroup = {
      id: `${DIR}crowd_${scene.id}`,
      characterId: base,
      count,
      x0: vertical ? 0.14 : otherSide ? 0.46 : 0.08,
      x1: vertical ? 0.86 : otherSide ? 0.93 : 0.54,
      // Đứng lùi sau người dẫn, nhỏ hơn
      y: Math.max(0.6, presenter.y - (vertical ? 0.15 : 0.07)),
      rows: 1,
      scale: vertical ? 0.5 : 0.72,
      animation: rule?.animation ?? 'idle',
      emotions: rule?.emotions ?? ['neutral', 'thinking', 'neutral'],
      holding: rule?.holding ?? (isSoldier(base) && !rule ? 'spear' : undefined),
      facing: 'mixed',
    };
    if (rule?.rope) {
      // Kéo vật ở phía ngoài khung, bên xa người dẫn
      g.ropeToX = otherSide ? 1.04 : -0.04;
      delete g.facing;
    } else if (rule?.animation === 'walk') {
      g.facing = otherSide ? 'left' : 'right';
    }
    scene.crowd.push(g);
    result.crowd = 1;
  }

  // ---------- Ánh sáng ----------
  if (scene.lights.length === 0) {
    const hit = LIGHT_RULES.find((r) => r.re.test(text));
    const nightIndoor = scene.timeOfDay === 'night' && INDOOR_BG.test(scene.backgroundId);
    const kind: SceneLightKind | undefined = hit?.kind ?? (nightIndoor ? 'lamp' : undefined);
    if (kind) {
      const x = vertical ? (otherSide ? 0.78 : 0.22) : otherSide ? 0.8 : 0.2;
      const light: SceneLight = {
        id: `${DIR}light_${scene.id}`,
        kind,
        x: kind === 'moon' ? 0.78 : kind === 'window' ? 0.75 : x,
        y: kind === 'moon' ? 0.16 : kind === 'fire' ? 0.9 : kind === 'torch' ? 0.86 : 0.84,
      };
      scene.lights.push(light);
      result.lights = 1;
    }
  }
  if (scene.crowd.length === 0) delete scene.crowd;
  if (scene.lights.length === 0) delete scene.lights;
  return result;
}
