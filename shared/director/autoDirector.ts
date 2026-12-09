/**
 * Đạo diễn tự động: đọc kết quả phân tích kịch bản rồi dàn dựng từng cảnh như một người dựng phim —
 * chia góc máy (toàn/trung/cận/đẩy máy/giật máy), cho nhân vật đi vào khung & diễn theo nội dung câu,
 * đặt đạo cụ & chữ nhấn mạnh đúng lúc kèm tiếng động, chọn chuyển cảnh theo mạch truyện,
 * và đặt nhịp cắt theo nền tảng (video ngắn cắt nhanh hơn).
 *
 * Mọi thứ do Đạo diễn tạo có id bắt đầu bằng "dir_" nên chạy lại chỉ thay phần của nó,
 * giữ nguyên đạo cụ / chữ / động tác người dùng tự thêm.
 */
import { stageSceneExtras } from './staging.js';
import { isSameLocation, unjustifiedRepeatRatio } from '../utils/location.js';
import type {
  ActionClip,
  AspectRatio,
  CameraShot,
  CaptionStyle,
  DirectorIntensity,
  DirectorSettings,
  MovieProject,
  PropClip,
  Scene,
  SceneActor,
  SfxId,
  TextClip,
  TransitionType,
} from '../types.js';
import { PROP_CATALOG } from '../engine/props.js';
import { CHARACTER_PRESETS } from '../engine/characters.js';
import { NICHE_PACKS } from '../niches/nichePacks.js';
import { diversifyProjectBackgrounds } from '../utils/backgroundDiversifier.js';
import { BRAND_OUTRO_ID } from '../brand/brandKit.js';
import { applyShotPlanToAnalysis } from './aiShotPlan.js';
import { analyzeScene, eraSafeProp, findPropForText, type Beat, type BeatType, type SceneAnalysis } from './scriptAnalyzer.js';

export const DIRECTOR_PREFIX = 'dir_';

export interface DirectorOptions {
  intensity?: DirectorIntensity;
  /** Ghi đè chuyển cảnh đã có (mặc định có) */
  overrideTransitions?: boolean;
  /** Tự chọn kiểu phụ đề nếu dự án chưa chọn */
  autoCaptionStyle?: boolean;
}

export interface DirectorSceneReport {
  sceneId: string;
  title: string;
  beats: { type: BeatType; text: string }[];
  shots: number;
  texts: number;
  props: number;
  actions: number;
  transition?: TransitionType;
  mood: SceneAnalysis['mood'];
}

export interface DirectorReport {
  scenes: DirectorSceneReport[];
  totalShots: number;
  avgShotSec: number;
  interruptsPerMinBefore: number;
  interruptsPerMinAfter: number;
  captionStyle: CaptionStyle;
  /** Số câu được dựng theo gợi ý AI */
  aiBeats: number;
}

interface IntensityProfile {
  maxShotSec: number;
  closeZoom: number;
  mediumZoom: number;
  maxTextsPerScene: number;
  propEveryBeat: boolean;
  shake: number;
  /** Kiểu chuyển khi ĐỔI ĐỊA ĐIỂM (cùng địa điểm luôn cắt thẳng, nhảy thời gian luôn tối dần) */
  transitionPool: TransitionType[];
}

function getProfile(intensity: DirectorIntensity, aspect: AspectRatio): IntensityProfile {
  const vertical = aspect === '9:16';
  const base: Record<DirectorIntensity, IntensityProfile> = {
    calm: {
      maxShotSec: vertical ? 3.6 : 6.5,
      closeZoom: 1.28,
      mediumZoom: 1.12,
      maxTextsPerScene: 1,
      propEveryBeat: false,
      shake: 0,
      transitionPool: ['fade'],
    },
    balanced: {
      maxShotSec: vertical ? 2.7 : 4.8,
      closeZoom: 1.42,
      mediumZoom: 1.18,
      maxTextsPerScene: 2,
      propEveryBeat: true,
      shake: 0.35,
      transitionPool: vertical ? ['zoom', 'cut'] : ['fade', 'fade', 'zoom'],
    },
    energetic: {
      maxShotSec: vertical ? 1.9 : 3.4,
      closeZoom: 1.55,
      mediumZoom: 1.22,
      maxTextsPerScene: 3,
      propEveryBeat: true,
      shake: 0.7,
      transitionPool: vertical ? ['cut', 'zoom', 'cut', 'slide-up'] : ['zoom', 'fade', 'cut', 'slide-left'],
    },
  };
  return base[intensity];
}

/** Điểm trên khung hình (0..1) của đầu / ngực diễn viên — dùng để căn góc máy. */
function actorFocus(actor: SceneActor, aspect: AspectRatio, part: 'head' | 'chest'): { x: number; y: number } {
  const k = part === 'head' ? 1 : 0.6;
  if (aspect === '9:16') {
    const px = 0.5 + (actor.x - 0.5) * 0.78;
    const py = 0.48 + (actor.y - 0.5) * 0.76;
    return { x: px, y: py - 0.175 * actor.scale * k };
  }
  return { x: actor.x, y: actor.y - 0.333 * actor.scale * k };
}

function round(n: number): number {
  return Number(n.toFixed(2));
}

function stripDirector<T extends { id: string }>(items: T[]): T[] {
  return items.filter((i) => !i.id.startsWith(DIRECTOR_PREFIX));
}

/** Mục người dùng "nhận" từ Đạo diễn (đã sửa tay) đổi tiền tố để Đạo diễn không đụng tới nữa. */
export const ADOPTED_PREFIX = 'usr_';

type DirectedItem = { id: string };

function signatureOf(item: DirectedItem): string {
  const { id: _id, ...rest } = item as Record<string, unknown> & DirectedItem;
  return JSON.stringify(rest);
}

function sceneLists(scene: Scene): DirectedItem[][] {
  return [scene.texts, scene.props, scene.actions, scene.actors, scene.crowd ?? [], scene.lights ?? []];
}

/**
 * Trước khi dựng lại: mục Đạo diễn mà người dùng đã sửa → đổi thành mục của người dùng (giữ nguyên);
 * mục đã bị xóa → ghi vào danh sách không tạo lại.
 */
function adoptUserEdits(project: MovieProject, prev: DirectorSettings | undefined): Set<string> {
  const sigs = prev?.signatures ?? {};
  const suppressed = new Set(prev?.suppressed ?? []);
  const present = new Set<string>();
  for (const scene of project.scenes) {
    const renamedActors = new Map<string, string>();
    for (const list of sceneLists(scene)) {
      for (const item of list) {
        if (!item.id.startsWith(DIRECTOR_PREFIX)) continue;
        present.add(item.id);
        const sig = sigs[item.id];
        if (sig !== undefined && sig !== signatureOf(item)) {
          const oldId = item.id;
          item.id = ADOPTED_PREFIX + oldId.slice(DIRECTOR_PREFIX.length);
          suppressed.add(oldId);
          if (list === (scene.actors as DirectedItem[])) renamedActors.set(oldId, item.id);
        }
      }
    }
    if (renamedActors.size > 0) {
      for (const a of scene.actions) {
        const to = renamedActors.get(a.actorId);
        if (to) a.actorId = to;
      }
    }
  }
  for (const id of Object.keys(sigs)) if (!present.has(id)) suppressed.add(id);
  return suppressed;
}

function removeSuppressed(scene: Scene, suppressed: Set<string>): void {
  if (suppressed.size === 0) return;
  const goneActors = new Set(scene.actors.filter((a) => suppressed.has(a.id)).map((a) => a.id));
  scene.actors = scene.actors.filter((a) => !suppressed.has(a.id));
  scene.texts = scene.texts.filter((t) => !suppressed.has(t.id));
  scene.props = scene.props.filter((p) => !suppressed.has(p.id));
  scene.actions = scene.actions.filter((a) => !suppressed.has(a.id) && !goneActors.has(a.actorId));
  if (scene.crowd) scene.crowd = scene.crowd.filter((g) => !suppressed.has(g.id));
  if (scene.lights) scene.lights = scene.lights.filter((l) => !suppressed.has(l.id));
}

function collectSignatures(project: MovieProject): Record<string, string> {
  const out: Record<string, string> = {};
  for (const scene of project.scenes) {
    for (const list of sceneLists(scene)) {
      for (const item of list) if (item.id.startsWith(DIRECTOR_PREFIX)) out[item.id] = signatureOf(item);
    }
  }
  return out;
}

/**
 * Bỏ phần Đạo diễn khỏi phim nhưng giữ "trí nhớ" mục người dùng đã xóa/sửa
 * (dùng trước khi căn lại khổ hình, để vị trí bị đổi không bị coi là người dùng sửa).
 */
export function stripDirectionKeepPrefs(input: MovieProject): MovieProject {
  const project: MovieProject = JSON.parse(JSON.stringify(input));
  const suppressed = adoptUserEdits(project, project.director);
  for (const s of project.scenes) {
    s.texts = stripDirector(s.texts);
    s.props = stripDirector(s.props);
    s.actions = stripDirector(s.actions);
    s.actors = stripDirector(s.actors);
  }
  if (project.director) {
    project.director = { ...project.director, signatures: {}, suppressed: [...suppressed] };
  }
  return project;
}

function countInterrupts(project: MovieProject): number {
  let n = 0;
  let dur = 0;
  for (const s of project.scenes) {
    dur += s.duration;
    n += s.props.length + s.texts.length + Math.max(0, s.actions.length - 1) + Math.max(0, (s.shots?.length ?? 1) - 1);
  }
  return Number((n / Math.max(0.25, dur / 60)).toFixed(1));
}

/** Bảo đảm cảnh có ít nhất 1 diễn viên; trả về diễn viên chính (người dẫn). */
function ensurePresenter(project: MovieProject, scene: Scene, aspect: AspectRatio): SceneActor {
  if (scene.actors.length > 0) {
    const speakerIds = scene.dialogues.map((d) => d.characterId);
    return scene.actors.find((a) => speakerIds.includes(a.characterId)) ?? scene.actors[0];
  }
  const speaker = scene.dialogues.find((d) => d.characterId !== 'narrator')?.characterId;
  const niche = NICHE_PACKS[project.niche];
  const charId =
    speaker ??
    project.characters[0]?.id ??
    niche?.recommendedCharacters.find((c) => CHARACTER_PRESETS.some((p) => p.id === c)) ??
    CHARACTER_PRESETS[0].id;
  if (!project.characters.some((c) => c.id === charId)) {
    const preset = CHARACTER_PRESETS.find((p) => p.id === charId) ?? CHARACTER_PRESETS[0];
    project.characters.push({ ...preset, id: charId });
  }
  const actor: SceneActor = {
    id: `${DIRECTOR_PREFIX}actor_${scene.id}`,
    characterId: charId,
    x: aspect === '9:16' ? 0.5 : 0.3,
    y: 0.86,
    scale: 1,
    flipX: false,
    emotion: 'neutral',
    animation: 'talk',
  };
  scene.actors.push(actor);
  return actor;
}

function pickTransition(
  idx: number,
  scene: Scene,
  prev: Scene | undefined,
  analysis: SceneAnalysis,
  prevAnalysis: SceneAnalysis | undefined,
  profile: IntensityProfile,
  lastFancy: TransitionType | undefined
): TransitionType {
  if (!prev) return 'fade';
  if (scene.chapterId && prev.chapterId && scene.chapterId !== prev.chapterId) return 'fade-black';
  // Nhảy thời gian: năm khác cảnh trước, hoặc câu đầu mở bằng mốc thời gian ("Ba năm sau…", "Đêm ấy…")
  const prevYears = prevAnalysis?.years ?? [];
  const firstText = (analysis.beats[0]?.text ?? '').replace(/^[^:]{1,30}:\s*/, '');
  if (
    (analysis.years.length > 0 && prevYears.length > 0 && analysis.years[0] !== prevYears[prevYears.length - 1]) ||
    TIME_JUMP_RE.test(firstText)
  ) {
    return 'fade-black';
  }
  if (analysis.beats[0]?.type === 'reveal') return 'flash-white';
  // Cùng địa điểm: cắt thẳng sang góc máy mới (như phim thật), không hiệu ứng
  if (isSameLocation(scene, prev)) return 'cut';
  const pool = profile.transitionPool;
  let t = pool[idx % pool.length];
  if (t !== 'cut' && t !== 'fade' && t === lastFancy) t = pool.find((x) => x !== lastFancy) ?? 'cut';
  return t;
}

/** Câu mở đầu báo nhảy thời gian */
const TIME_JUMP_RE =
  /^(?:(?:và\s+)?(?:rồi\s+)?(?:chỉ\s+)?(?:ít|vài|mấy|hai|ba|bốn|năm|mười|nhiều|hơn\s+\d+|\d+)\s+(?:ngày|tháng|năm|thế kỷ|thập kỷ)\s+(?:sau|trôi qua)|(?:đến|tới|sang|bước sang|mãi đến|mùa\s+\S+)\s+năm\s+\d{3,4}|(?:đêm|sáng|chiều)\s+(?:ấy|hôm sau|hôm đó)|hôm sau|ít lâu sau|thời gian trôi)/i;

/** Độ dài hiệu ứng chuyển theo kiểu (giây) */
export function transitionDurationFor(t: TransitionType, vertical: boolean): number {
  switch (t) {
    case 'cut':
      return 0.2;
    case 'fade':
      return vertical ? 0.45 : 0.75;
    case 'fade-black':
      return vertical ? 0.6 : 1.0;
    case 'flash-white':
      return 0.4;
    case 'zoom':
      return vertical ? 0.4 : 0.55;
    default:
      return vertical ? 0.32 : 0.5;
  }
}

interface PlacedVisual {
  start: number;
  end: number;
}

function overlaps(a: PlacedVisual, list: PlacedVisual[]): boolean {
  return list.some((b) => a.start < b.end - 0.05 && b.start < a.end - 0.05);
}

const TEXT_STYLE_BY_TYPE: Partial<
  Record<BeatType, { style: TextClip['style']; color: string; bg: string; sfx: SfxId; effect: TextClip['effect'] }>
> = {
  hook: { style: 'title', color: '#fef08a', bg: '#1e293b', sfx: 'whoosh', effect: 'pop' },
  number: { style: 'stamp', color: '#fde047', bg: 'transparent', sfx: 'stamp', effect: 'pop' },
  question: { style: 'callout', color: '#ffffff', bg: '#1d4ed8', sfx: 'pop', effect: 'pop' },
  reveal: { style: 'banner', color: '#0f172a', bg: '#facc15', sfx: 'ding', effect: 'pop' },
  warning: { style: 'banner', color: '#ffffff', bg: '#b91c1c', sfx: 'alert', effect: 'pop' },
  list: { style: 'callout', color: '#0f172a', bg: '#34d399', sfx: 'pop', effect: 'slide-up' },
  cta: { style: 'banner', color: '#0f172a', bg: '#f59e0b', sfx: 'ding', effect: 'slide-up' },
  contrast: { style: 'callout', color: '#ffffff', bg: '#7c3aed', sfx: 'whoosh', effect: 'pop' },
};

/** Kiểu chữ cho câu AI đề xuất in chữ nhưng loại nhịp không có kiểu riêng */
const AI_TEXT_STYLE = { style: 'callout' as TextClip['style'], color: '#0f172a', bg: '#fde68a', sfx: 'pop' as SfxId, effect: 'pop' as TextClip['effect'] };

/** Thứ tự ưu tiên in chữ lên màn hình khi phải chọn bớt. */
const TEXT_PRIORITY: BeatType[] = ['hook', 'number', 'reveal', 'warning', 'cta', 'question', 'list', 'contrast'];

function directScene(
  project: MovieProject,
  scene: Scene,
  idx: number,
  analysis: SceneAnalysis,
  prevScene: Scene | undefined,
  profile: IntensityProfile,
  aspect: AspectRatio
): Omit<DirectorSceneReport, 'transition' | 'mood' | 'beats' | 'title' | 'sceneId'> {
  scene.texts = stripDirector(scene.texts);
  scene.props = stripDirector(scene.props);
  scene.actions = stripDirector(scene.actions);
  scene.actors = stripDirector(scene.actors);

  const presenter = ensurePresenter(project, scene, aspect);
  // Dàn cảnh: quần chúng & nguồn sáng theo lời kể
  stageSceneExtras(project, scene, presenter, aspect);
  const vertical = aspect === '9:16';
  const others = scene.actors.filter((a) => a.id !== presenter.id);
  // Hai người: đứng đối diện nhau
  if (others.length > 0 && !vertical) {
    presenter.flipX = presenter.x > others[0].x;
    others[0].flipX = others[0].x > presenter.x;
  }

  const userProps: PlacedVisual[] = scene.props.map((p) => ({ start: p.startTime, end: p.startTime + p.duration }));
  const userTexts: PlacedVisual[] = scene.texts.map((t) => ({ start: t.startTime, end: t.startTime + t.duration }));
  const beats = analysis.beats;
  const dur = scene.duration;

  // Phía trống của khung để đặt đạo cụ
  const propSideX = vertical ? 0.5 : presenter.x < 0.5 ? 0.7 : 0.3;
  const propY = vertical ? 0.3 : 0.42;

  // ---------- Diễn xuất ----------
  const actions: ActionClip[] = [];
  const newLocation = !prevScene || prevScene.backgroundId !== scene.backgroundId;
  const wasOnScreen = prevScene?.actors.some((a) => a.characterId === presenter.characterId) ?? false;
  if (newLocation && !wasOnScreen && beats.length > 0) {
    actions.push({
      id: `${DIRECTOR_PREFIX}enter_${scene.id}`,
      actorId: presenter.id,
      animation: 'walk',
      emotion: 'happy',
      startTime: 0,
      // Bước vào đủ chậm để thấy bước chân (≤ ~0.45 khung/giây), không lướt
      duration: Number(Math.min(1.8, Math.max(1, Math.abs(presenter.x - (presenter.x < 0.5 ? -0.15 : 1.15)) / 0.45)).toFixed(2)),
      fromX: presenter.x < 0.5 ? -0.15 : 1.15,
    });
  }
  const actStart = actions.length > 0 ? actions[0].duration : 0;
  beats.forEach((b, i) => {
    const start = Math.max(b.start, actStart);
    const len = b.end - start;
    if (len < 0.3) return;
    const strong = ['shock', 'celebrate', 'wave', 'jump', 'clap', 'shrug', 'dance', 'facepalm'].includes(b.animation);
    const first = strong ? Math.min(len, 1.6) : len;
    actions.push({
      id: `${DIRECTOR_PREFIX}act_${scene.id}_${i}`,
      actorId: presenter.id,
      animation: b.animation,
      emotion: b.emotion,
      startTime: round(start),
      duration: round(first),
    });
    if (strong && len - first > 0.3) {
      actions.push({
        id: `${DIRECTOR_PREFIX}act_${scene.id}_${i}b`,
        actorId: presenter.id,
        animation: 'talk',
        emotion: b.emotion,
        startTime: round(start + first),
        duration: round(len - first),
      });
    }
    // Người nghe phản ứng ở khoảnh khắc mạnh
    if (others[0] && (b.type === 'reveal' || b.type === 'number' || b.type === 'warning')) {
      actions.push({
        id: `${DIRECTOR_PREFIX}react_${scene.id}_${i}`,
        actorId: others[0].id,
        animation: b.type === 'warning' ? 'think' : 'shock',
        emotion: b.type === 'warning' ? 'worried' : 'surprised',
        startTime: round(start + 0.25),
        duration: round(Math.min(1.4, len)),
      });
    }
  });
  scene.actions.push(...actions);

  // ---------- Đạo cụ ----------
  const props: PropClip[] = [];
  const placedProps: PlacedVisual[] = [...userProps];
  let lastPropId = '';
  // Cảnh nhắc từ 2 năm trở lên → dùng dải mốc thời gian thay cho thẻ năm đơn
  const sceneYears = [...new Set(beats.map((b) => b.year).filter((y): y is number => typeof y === 'number'))].sort((a, b) => a - b);
  let timelineUsed = false;
  beats.forEach((b, i) => {
    if (!b.propId) return;
    if (b.propId === 'moc_nam' && sceneYears.length >= 2) {
      if (timelineUsed) return;
      b.propId = 'moc_thoi_gian';
    }
    if (!profile.propEveryBeat && b.type === 'explain') return;
    if (b.propId === lastPropId) return;
    const meta = PROP_CATALOG.find((p) => p.id === b.propId);
    if (!meta) return;
    const start = Math.max(0.2, b.start + 0.15);
    const end = Math.min(dur - 0.1, b.end + 0.2);
    if (end - start < 0.8) return;
    const slot = { start, end };
    if (overlaps(slot, placedProps)) return;
    let label: string | undefined;
    if (b.propId === 'moc_nam' && b.year) label = String(b.year);
    else if (b.propId === 'moc_thoi_gian') {
      label = sceneYears.slice(0, 5).join(' | ');
      timelineUsed = true;
    } else if (b.propId === 'ban_do_tran') label = scene.title.toUpperCase().slice(0, 32);
    else if (b.propId === 'bong_thoai') label = b.keyPhrase;
    let chartData: number[] | undefined;
    if (b.propId === 'bieu_do_cot' && b.percent !== undefined) {
      chartData = [Math.max(5, 100 - b.percent), b.percent].map((v) => Math.round(v));
    } else if (b.propId === 'bieu_do_duong') {
      chartData = [12, 18, 15, 28, 36, 52];
    }
    props.push({
      id: `${DIRECTOR_PREFIX}prop_${scene.id}_${i}`,
      propId: b.propId,
      label,
      chartData,
      x: propSideX,
      y: propY,
      // bản đồ / dải mốc rộng & nhiều chi tiết → to hơn chút
      scale: (vertical ? 0.95 : 1.05) * (b.propId === 'moc_thoi_gian' || b.propId === 'ban_do_tran' ? 1.25 : 1),
      startTime: round(start),
      duration: round(end - start),
      sfx: meta.defaultSfx,
      entrance: b.type === 'number' || b.type === 'reveal' ? 'pop' : 'slide-up',
    });
    placedProps.push(slot);
    lastPropId = b.propId;
  });
  scene.props.push(...props);

  // ---------- Chữ nhấn mạnh ----------
  const texts: TextClip[] = [];
  const placedTexts: PlacedVisual[] = [...userTexts];
  // Có kế hoạch AI: tin theo AI (câu AI bảo in chữ thì in, câu AI bảo không thì thôi)
  const rank = (b: Beat) => (b.aiText ? -1 : TEXT_PRIORITY.indexOf(b.type));
  const candidates = beats
    .filter((b) => !b.noText && (b.aiText || TEXT_STYLE_BY_TYPE[b.type]))
    .sort((a, b) => rank(a) - rank(b))
    // Trường đoạn dài: thêm 1 chữ nhấn mỗi ~20 giây — đủ nhấn ý chính mà không chen ngang mạch kể
    .slice(0, profile.maxTextsPerScene + Math.floor(dur / 20) + (beats.some((b) => b.fromAi) && dur < 20 ? 1 : 0));
  let listCount = 0;
  for (const b of candidates.sort((a, c) => a.start - c.start)) {
    const st = TEXT_STYLE_BY_TYPE[b.type] ?? AI_TEXT_STYLE;
    const start = Math.max(0.1, b.start);
    const length = Math.min(b.type === 'hook' ? 3.2 : 2.6, Math.max(1.2, b.end - b.start));
    const slot = { start, end: start + length };
    if (overlaps(slot, placedTexts)) continue;
    let text = b.keyPhrase;
    if (b.type === 'list') text = `#${b.listOrdinal ?? ++listCount}  ${b.keyPhrase}`;
    if (b.type === 'warning') text = `CẢNH BÁO: ${b.keyPhrase}`;
    if (b.type === 'cta') {
      text = project.language === 'en' ? (vertical ? 'FOLLOW FOR MORE' : 'SUBSCRIBE FOR MORE') : vertical ? 'THEO DÕI ĐỂ XEM TIẾP' : 'ĐĂNG KÝ KÊNH ĐỂ XEM TIẾP';
    }
    const isStamp = st.style === 'stamp';
    texts.push({
      id: `${DIRECTOR_PREFIX}text_${scene.id}_${b.index}`,
      text,
      startTime: round(start),
      duration: round(length),
      x: isStamp ? (vertical ? 0.5 : propSideX) : 0.5,
      y: isStamp ? (vertical ? 0.17 : 0.2) : b.type === 'cta' ? (vertical ? 0.6 : 0.72) : vertical ? 0.13 : 0.14,
      fontSize: isStamp ? (vertical ? 84 : 92) : b.type === 'hook' ? (vertical ? 58 : 54) : vertical ? 46 : 42,
      color: st.color,
      bgColor: st.bg,
      style: st.style,
      effect: st.effect,
      sfx: st.sfx,
    });
    placedTexts.push(slot);
  }
  scene.texts.push(...texts);

  // ---------- Góc máy ----------
  const shots = buildShots(scene, beats, presenter, others, scene.props, profile, aspect, newLocation);
  scene.shots = shots;

  return { shots: shots.length, texts: texts.length, props: props.length, actions: actions.length };
}

type Framing = 'wide' | 'medium' | 'close' | 'two' | 'prop';

function buildShots(
  scene: Scene,
  beats: Beat[],
  presenter: SceneActor,
  others: SceneActor[],
  props: PropClip[],
  profile: IntensityProfile,
  aspect: AspectRatio,
  establish: boolean
): CameraShot[] {
  const dur = scene.duration;
  const head = actorFocus(presenter, aspect, 'head');
  const chest = actorFocus(presenter, aspect, 'chest');
  const two = others[0]
    ? (() => {
        const o = actorFocus(others[0], aspect, 'chest');
        return { x: (chest.x + o.x) / 2, y: (chest.y + o.y) / 2 };
      })()
    : null;

  const shots: CameraShot[] = [];
  let last: Framing | null = null;

  const frameFor = (f: Framing, b?: Beat, t0?: number): Omit<CameraShot, 'startTime' | 'duration'> => {
    switch (f) {
      case 'wide':
        return { zoomFrom: 1, zoomTo: 1.05, focusX: 0.5, focusY: 0.5, ease: 'smooth', label: 'Toàn cảnh' };
      case 'two':
        return { zoomFrom: 1.08, zoomTo: 1.14, focusX: two!.x, focusY: two!.y, ease: 'smooth', label: 'Hai nhân vật' };
      case 'prop': {
        const p = props.find((pp) => t0 !== undefined && t0 >= pp.startTime - 0.2 && t0 < pp.startTime + pp.duration);
        const px = p ? (aspect === '9:16' ? 0.5 + (p.x - 0.5) * 0.78 : p.x) : 0.5;
        const py = p ? (aspect === '9:16' ? 0.48 + (p.y - 0.5) * 0.76 : p.y) : 0.45;
        return {
          zoomFrom: 1.0,
          zoomTo: profile.mediumZoom + 0.1,
          focusX: (px + chest.x) / 2,
          focusY: (py + chest.y) / 2,
          focusFromX: 0.5,
          focusFromY: 0.5,
          ease: 'punch',
          label: 'Giật máy vào chi tiết',
        };
      }
      case 'close': {
        const push = b && (b.cameraHint === 'push' || b.type === 'reveal' || b.type === 'question' || b.type === 'hook');
        const shake = b && (b.type === 'reveal' || b.type === 'warning') ? profile.shake : 0;
        return {
          zoomFrom: push ? profile.mediumZoom : profile.closeZoom,
          zoomTo: push ? profile.closeZoom + 0.06 : profile.closeZoom + 0.03,
          focusX: head.x,
          focusY: head.y + 0.04,
          ease: push ? 'smooth' : 'linear',
          shake,
          label: push ? 'Đẩy máy cận mặt' : 'Cận cảnh',
        };
      }
      default:
        return {
          zoomFrom: profile.mediumZoom,
          zoomTo: profile.mediumZoom + 0.05,
          focusX: chest.x,
          focusY: chest.y,
          focusFromX: chest.x + (presenter.x < 0.5 ? 0.02 : -0.02),
          ease: 'linear',
          label: 'Trung cảnh',
        };
    }
  };

  // Đạo cụ đang hiện trong khung giờ của góc máy thì phải lọt khung: dời tâm & giảm zoom vừa đủ
  const toScreen = (x: number, y: number) =>
    aspect === '9:16' ? { x: 0.5 + (x - 0.5) * 0.78, y: 0.48 + (y - 0.5) * 0.76 } : { x, y };
  const fitPropsInFrame = (frame: Omit<CameraShot, 'startTime' | 'duration'>, start: number, end: number) => {
    const active = props.filter((p) => p.startTime < end - 0.2 && p.startTime + p.duration > start + 0.2);
    if (active.length === 0) return;
    const pts = active.map((p) => ({ ...toScreen(p.x, p.y), r: 0.13 * p.scale }));
    const minX = Math.min(frame.focusX - 0.12, ...pts.map((p) => p.x - p.r));
    const maxX = Math.max(frame.focusX + 0.12, ...pts.map((p) => p.x + p.r));
    const minY = Math.min(frame.focusY - 0.15, ...pts.map((p) => p.y - p.r));
    const maxY = Math.max(frame.focusY + 0.1, ...pts.map((p) => p.y + p.r));
    const maxZoom = Math.max(1, Math.min(1 / (maxX - minX), 1 / (maxY - minY)));
    frame.focusX = (minX + maxX) / 2;
    frame.focusY = (minY + maxY) / 2;
    delete frame.focusFromX;
    delete frame.focusFromY;
    frame.zoomFrom = Math.min(frame.zoomFrom, maxZoom);
    frame.zoomTo = Math.min(frame.zoomTo, maxZoom + 0.03);
    if (frame.label && maxZoom < profile.mediumZoom) frame.label = `${frame.label} + đạo cụ`;
  };

  const choose = (b: Beat | undefined, t0: number, part: number): Framing => {
    if (!b) return last === 'wide' ? 'medium' : 'wide';
    const propNow = props.some((p) => t0 >= p.startTime - 0.2 && t0 < p.startTime + 0.6);
    // Góc máy AI đề xuất được dùng cho đoạn đầu của câu; các đoạn sau xen kẽ theo quy tắc
    if (part === 0 && b.cameraHint) {
      const hint = b.cameraHint;
      if (hint === 'wide') return 'wide';
      if (hint === 'two') return two ? 'two' : 'medium';
      if (hint === 'prop') return props.some((p) => t0 < p.startTime + p.duration && t0 >= p.startTime - 0.4) ? 'prop' : 'medium';
      if (hint === 'close' || hint === 'push') return 'close';
      return 'medium';
    }
    let f: Framing;
    if (part === 0 && propNow && (b.type === 'number' || b.type === 'list' || b.type === 'contrast')) f = 'prop';
    else if (b.type === 'reveal' || b.type === 'warning' || b.type === 'hook') f = part === 0 ? 'close' : 'medium';
    else if (b.type === 'question') f = 'close';
    else if (b.type === 'cta') f = 'medium';
    else if (two && part % 2 === 0) f = 'two';
    else f = part % 2 === 0 ? 'medium' : 'close';
    // Không lặp cùng một khung liên tiếp (trừ khi chỉ còn lựa chọn đó)
    if (f === last) f = f === 'medium' ? 'close' : f === 'close' ? (two ? 'two' : 'medium') : 'medium';
    return f;
  };

  const push = (start: number, end: number, f: Framing, b?: Beat) => {
    if (end - start < 0.25) {
      if (shots.length > 0) shots[shots.length - 1].duration = round(end - shots[shots.length - 1].startTime);
      return;
    }
    const frame = frameFor(f, b, start);
    if (f !== 'wide' && f !== 'prop') fitPropsInFrame(frame, start, end);
    shots.push({ startTime: round(start), duration: round(end - start), ...frame });
    last = f;
  };

  let cursor = 0;
  const firstStart = beats[0]?.start ?? dur;
  if (establish || firstStart > 0.6) {
    const end = Math.min(dur, Math.max(firstStart, establish ? Math.min(1.4, dur * 0.3) : firstStart));
    push(0, end, 'wide');
    cursor = end;
  }

  for (const b of beats) {
    const bStart = Math.max(cursor, b.start);
    const bEnd = Math.min(dur, Math.max(bStart, b.end));
    if (bEnd - bStart < 0.25) continue;
    const parts = Math.max(1, Math.ceil((bEnd - bStart) / profile.maxShotSec));
    const step = (bEnd - bStart) / parts;
    for (let k = 0; k < parts; k++) {
      const s0 = bStart + k * step;
      push(s0, s0 + step, choose(b, s0, k), b);
    }
    cursor = bEnd;
  }
  if (dur - cursor > 0.25) push(cursor, dur, shots.length === 0 ? 'wide' : 'medium');
  if (shots.length === 0) push(0, dur, 'wide');
  // Phủ kín từ 0 tới hết cảnh
  shots[0].duration = round(shots[0].duration + shots[0].startTime);
  shots[0].startTime = 0;
  return shots;
}

/**
 * Chạy Đạo diễn tự động trên toàn bộ dự án. Trả về dự án mới (không sửa bản gốc) và báo cáo.
 */
export function directProject(
  input: MovieProject,
  opts: DirectorOptions = {}
): { project: MovieProject; report: DirectorReport } {
  const intensity = opts.intensity ?? input.director?.intensity ?? 'balanced';
  const before = countInterrupts(input);
  let project: MovieProject = JSON.parse(JSON.stringify(input));
  const suppressed = adoptUserEdits(project, input.director);

  // Nền trùng lặp quá nhiều thì phối lại trước khi dựng
  // (chỉ lần dựng đầu — lần chạy lại tôn trọng bối cảnh người dùng đã chọn)
  if (project.scenes.length >= 3 && !input.director?.lastRunAt && unjustifiedRepeatRatio(project) > 0.34) {
    project = diversifyProjectBackgrounds(project);
  }

  const aspect = project.aspectRatio;
  const profile = getProfile(intensity, aspect);
  let aiBeats = 0;
  const analyses = project.scenes.map((s, i) => {
    const a = analyzeScene(s, i);
    aiBeats += applyShotPlanToAnalysis(a, input.director?.aiPlan);
    // Ghi chú hình ảnh của AI ("notes") gợi ý đạo cụ khi lời thoại không nhắc tới vật nào
    if (s.notes && a.beats.length > 0 && !a.beats.some((b) => b.propId || b.fromAi)) {
      const hinted = findPropForText(s.notes);
      if (hinted) {
        const longest = a.beats.reduce((m, b) => (b.end - b.start > m.end - m.start ? b : m), a.beats[0]);
        longest.propId = hinted;
      }
    }
    // Đạo cụ hợp thời đại (phim lịch sử không có tên lửa, cúp, điện thoại…)
    for (const b of a.beats) b.propId = eraSafeProp(b.propId, project.niche, b.text);
    return a;
  });
  const reports: DirectorSceneReport[] = [];
  let lastFancy: TransitionType | undefined;

  project.scenes.forEach((scene, i) => {
    if (scene.id === BRAND_OUTRO_ID) return; // màn kết thương hiệu giữ nguyên
    const prev = i > 0 ? project.scenes[i - 1] : undefined;
    const r = directScene(project, scene, i, analyses[i], prev, profile, aspect);
    removeSuppressed(scene, suppressed);
    const own = (list: DirectedItem[]) => list.filter((x) => x.id.startsWith(DIRECTOR_PREFIX)).length;
    r.texts = own(scene.texts);
    r.props = own(scene.props);
    r.actions = own(scene.actions);
    let transition = scene.transition;
    if (opts.overrideTransitions !== false || !scene.transition) {
      transition = pickTransition(i, scene, prev, analyses[i], analyses[i - 1], profile, lastFancy);
      scene.transition = transition;
      scene.transitionDuration = transitionDurationFor(transition, aspect === '9:16');
      if (transition !== 'cut') lastFancy = transition;
    }
    reports.push({
      sceneId: scene.id,
      title: scene.title,
      beats: analyses[i].beats.map((b) => ({ type: b.type, text: b.text })),
      transition,
      mood: analyses[i].mood,
      ...r,
    });
  });

  if (opts.autoCaptionStyle !== false && !project.captionStyle) {
    project.captionStyle = aspect === '9:16' ? (intensity === 'calm' ? 'karaoke' : 'bounce') : intensity === 'energetic' ? 'karaoke' : 'classic';
  }

  project.director = {
    enabled: true,
    intensity,
    lastRunAt: new Date().toISOString(),
    signatures: collectSignatures(project),
    suppressed: [...suppressed],
    ...(input.director?.aiPlan ? { aiPlan: input.director.aiPlan } : {}),
  };
  project.updatedAt = new Date().toISOString();

  const totalShots = reports.reduce((a, r) => a + r.shots, 0);
  const totalDur = project.scenes.reduce((a, s) => a + s.duration, 0);
  return {
    project,
    report: {
      scenes: reports,
      totalShots,
      avgShotSec: Number((totalDur / Math.max(1, totalShots)).toFixed(1)),
      interruptsPerMinBefore: before,
      interruptsPerMinAfter: countInterrupts(project),
      captionStyle: project.captionStyle ?? 'classic',
      aiBeats,
    },
  };
}

/** Xóa toàn bộ phần dàn dựng tự động (giữ nội dung người dùng tự thêm). */
export function clearDirection(input: MovieProject): MovieProject {
  const project: MovieProject = JSON.parse(JSON.stringify(input));
  for (const s of project.scenes) {
    s.texts = stripDirector(s.texts);
    s.props = stripDirector(s.props);
    s.actions = stripDirector(s.actions);
    s.actors = stripDirector(s.actors);
    if (s.crowd) s.crowd = stripDirector(s.crowd);
    if (s.lights) s.lights = stripDirector(s.lights);
    delete s.shots;
  }
  if (project.director) {
    project.director.enabled = false;
    delete project.director.signatures;
    delete project.director.suppressed;
  }
  return project;
}

export const INTENSITY_LABELS: Record<DirectorIntensity, { title: string; text: string }> = {
  calm: { title: 'Nhẹ nhàng', text: 'Góc máy dài, ít chữ — hợp kể chuyện, video dài' },
  balanced: { title: 'Cân bằng', text: 'Đổi góc 3–5 giây, đạo cụ theo nội dung' },
  energetic: { title: 'Sôi động', text: 'Cắt nhanh, giật máy, chữ nảy — hợp TikTok/Reels' },
};
