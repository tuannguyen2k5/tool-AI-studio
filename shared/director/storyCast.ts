/**
 * "Nhân vật tự diễn": thay vì người dẫn đứng kể suốt phim, nhân vật được nhắc tới trong lời kể
 * bước lên sân khấu và diễn đúng việc đang được kể; người dẫn lồng tiếng ngoài khung.
 *
 *  - nhận ra nhân vật trong câu (tên, tên gọi khác, phần tên riêng), câu không nhắc ai thì giữ người vừa nhắc (ông, vị tướng…),
 *  - câu nói trực tiếp (lời thoại mang id nhân vật) → nhân vật đó nói, nhép môi,
 *  - ta đứng trái, địch đứng phải, quay mặt vào nhau,
 *  - động tác/cảm xúc theo động từ trong câu (viết thư, dụ dỗ, khước từ, ngã xuống, tháo chạy…).
 */
import type {
  AiExtraCharacter,
  AnimationId,
  AspectRatio,
  CharacterAge,
  CharacterDef,
  CharacterSide,
  EmotionId,
  HeldItemId,
  MovieProject,
  Scene,
  StagingMode,
} from '../types.js';
import { CHARACTER_PRESETS, getCharacterPreset } from '../engine/characters.js';
import { isHostCharacter } from '../engine/renderFrame.js';
import type { Beat } from './scriptAnalyzer.js';

/** Kênh mặc định "Nhân vật tự diễn": lịch sử, truyện (cổ tích, ngụ ngôn, đời thường), tâm lý (tình huống giữa người với người) */
export const STORY_NICHES: string[] = ['history', 'story', 'psychology'];

export const STAGING_LABELS: Record<StagingMode, { title: string; text: string }> = {
  story: { title: 'Nhân vật tự diễn', text: 'Nhân vật trong truyện lên sân khấu diễn theo lời kể, người dẫn lồng tiếng ngoài khung' },
  presenter: { title: 'Người dẫn đứng kể', text: 'Người dẫn đứng trên hình kể chuyện, minh họa bằng đạo cụ' },
};

export function resolveStagingMode(project: MovieProject): StagingMode {
  if (project.pov?.characterId) return 'story'; // POV nhập vai luôn để nhân vật tự diễn
  return project.director?.staging ?? (STORY_NICHES.includes(project.niche) ? 'story' : 'presenter');
}

/** Id người dẫn (lồng tiếng): 'narrator' hoặc nhân vật dẫn chuyện nói nhiều nhất */
export function findNarratorId(project: MovieProject): string {
  const counts = new Map<string, number>();
  for (const s of project.scenes) for (const d of s.dialogues) counts.set(d.characterId, (counts.get(d.characterId) ?? 0) + d.text.length);
  const hosts = [...counts.keys()].filter(
    (id) => id === 'narrator' || isHostCharacter(id, project.characters.find((c) => c.id === id) ?? getCharacterPreset(id))
  );
  if (hosts.length) return hosts.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))[0];
  return 'narrator';
}

const ENEMY_WORDS = /(giặc|xâm lược|quân nguyên|nhà nguyên|mông cổ|nhà thanh|quân thanh|nhà minh|quân minh|nhà tống|quân tống|thực dân|phát xít|kẻ thù|phản tặc|thái tử thoát hoan|hốt tất liệt|tôn sĩ nghị|sầm nghi đống)/i;

export function characterSide(c: CharacterDef): CharacterSide {
  if (c.side) return c.side;
  return ENEMY_WORDS.test(`${c.id.replace(/_/g, ' ')} ${c.name} ${c.role}`) ? 'enemy' : 'ally';
}

const fold = (s: string) => s.toLowerCase().normalize('NFC');
const GENERIC_NAME = /^(người|nhân vật|lính|quân|chị|anh|bác|bà|ông|cô|chú|vua|tướng|mc|người dẫn)\b/i;

/** Các cụm dùng để nhận ra nhân vật trong lời kể */
export function mentionTerms(c: CharacterDef): string[] {
  const terms = new Set<string>();
  for (const name of c.name.replace(/\(.*?\)/g, '').split(/\s[-–]\s|\//).map((x) => x.trim())) {
    if (!name || GENERIC_NAME.test(name)) continue;
    terms.add(fold(name));
    const words = name.split(/\s+/);
    // "Trần Bình Trọng" → cũng nhận "Bình Trọng"; "Nguyễn Huệ" giữ nguyên
    if (words.length >= 3) terms.add(fold(words.slice(-2).join(' ')));
  }
  // Bí danh có thể ngắn ("mẹ", "bố") — nhân vật vai trò đời thường được nhận bằng chính từ đó
  const aliases = (c.aliases ?? []).map((a) => fold(a.trim())).filter((a) => a.length >= 2);
  return [...[...terms].filter((t) => t.length >= 3), ...aliases.filter((a) => !terms.has(a))];
}

const isLetter = (ch: string | undefined) => !!ch && /\p{L}/u.test(ch);

function findTerm(text: string, term: string): number {
  let from = 0;
  for (;;) {
    const i = text.indexOf(term, from);
    if (i < 0) return -1;
    if (!isLetter(text[i - 1]) && !isLetter(text[i + term.length])) return i;
    from = i + 1;
  }
}

/** Nhân vật được nhắc trong câu, theo thứ tự xuất hiện */
export function mentionsIn(text: string, characters: CharacterDef[], exclude: string[] = []): string[] {
  return mentionHits(text, characters, exclude).map((h) => h.id);
}

/** Như mentionsIn nhưng kèm vị trí (trong chuỗi chữ thường) */
export function mentionHits(text: string, characters: CharacterDef[], exclude: string[] = []): { id: string; at: number }[] {
  const t = fold(text);
  const hits: { id: string; at: number }[] = [];
  for (const c of characters) {
    if (exclude.includes(c.id)) continue;
    let best = -1;
    for (const term of mentionTerms(c)) {
      const at = findTerm(t, term);
      if (at >= 0 && (best < 0 || at < best)) best = at;
    }
    if (best >= 0) hits.push({ id: c.id, at: best });
  }
  return hits.sort((a, b) => a.at - b.at);
}

export interface Performance {
  animation: AnimationId;
  emotion: EmotionId;
  holding?: HeldItemId;
  /** Cảm xúc của người đối diện */
  other?: EmotionId;
}

const ACT_RULES: { re: RegExp; p: Performance }[] = [
  { re: /(ngã xuống|hy sinh|hi sinh|tử trận|qua đời|băng hà|tạ thế|từ trần|gục ngã|tự vẫn|tự sát|tuẫn tiết)/, p: { animation: 'bow', emotion: 'sad', other: 'smug' } },
  { re: /(viết thư|viết chiếu|thảo chiếu|soạn|ban chiếu|hạ chiếu|viết hịch|thảo hịch|đề thơ)/, p: { animation: 'hold', emotion: 'thinking', holding: 'scroll' } },
  { re: /(đọc thư|nhận thư|đọc chiếu|xem thư|đọc hịch)/, p: { animation: 'hold', emotion: 'thinking', holding: 'scroll' } },
  { re: /(dụ dỗ|chiêu dụ|mua chuộc|hứa hẹn|dụ ông|dụ hàng|dụ)/, p: { animation: 'point', emotion: 'smug', other: 'determined' } },
  { re: /(khước từ|từ chối|cự tuyệt|không thèm|thà làm|thà chết|không hàng|khảng khái|chối từ)/, p: { animation: 'raise', emotion: 'determined', other: 'angry' } },
  { re: /(nổi giận|tức giận|giận dữ|căm phẫn|phẫn nộ|thịnh nộ)/, p: { animation: 'point', emotion: 'angry', other: 'worried' } },
  { re: /(tra tấn|cực hình|bị đánh|đòn roi)/, p: { animation: 'idle', emotion: 'determined', other: 'angry' } },
  { re: /(sa cơ|bị bắt|bị bắt sống|lọt vào vòng vây|bị vây|bị trói|bị giam)/, p: { animation: 'idle', emotion: 'worried', other: 'smug' } },
  { re: /(hiên ngang|đứng thẳng|bất khuất|kiên cường|ngẩng cao đầu|quả cảm)/, p: { animation: 'idle', emotion: 'determined' } },
  { re: /(ra lệnh|hạ lệnh|truyền lệnh|chỉ huy|điều binh|thúc quân|chỉ tay)/, p: { animation: 'point', emotion: 'determined', other: 'determined' } },
  { re: /(xông lên|xung trận|tấn công|chém|giao chiến|đánh tan|phá tan|công thành|tiêu diệt)/, p: { animation: 'raise', emotion: 'angry', holding: 'sword', other: 'worried' } },
  { re: /(tháo chạy|bỏ chạy|chạy trốn|rút chạy|tẩu thoát|chạy dài)/, p: { animation: 'run', emotion: 'worried', other: 'determined' } },
  { re: /(khiếp sợ|hoảng sợ|kinh hãi|hoảng loạn|run sợ)/, p: { animation: 'shock', emotion: 'worried' } },
  { re: /(chiến thắng|đại thắng|đại phá|ăn mừng|khải hoàn|vui mừng)/, p: { animation: 'celebrate', emotion: 'happy', other: 'sad' } },
  { re: /(cúi đầu|kính nể|bái phục|quỳ|tạ ơn|bái lạy|khâm phục)/, p: { animation: 'bow', emotion: 'neutral' } },
  { re: /(suy nghĩ|trăn trở|băn khoăn|lo lắng|day dứt|tính kế|bàn mưu)/, p: { animation: 'think', emotion: 'thinking' } },
  { re: /(hành quân|tiến quân|xuất quân|cưỡi ngựa|lên đường|tiến về)/, p: { animation: 'walk', emotion: 'determined', holding: 'flag' } },
  { re: /(lên ngôi|đăng quang|xưng đế|xưng vương)/, p: { animation: 'raise', emotion: 'happy' } },
  { re: /(tuyên bố|hô lớn|thét|quát|tuyên chiến|khẳng định|dõng dạc)/, p: { animation: 'point', emotion: 'determined' } },
  // Đời thường (truyện, tâm lý)
  { re: /(bật khóc|òa khóc|khóc nức nở|nức nở|rơi nước mắt|khóc)/, p: { animation: 'bow', emotion: 'sad', other: 'worried' } },
  { re: /(ôm mặt|xấu hổ|ngượng ngùng|hối hận|ân hận)/, p: { animation: 'facepalm', emotion: 'sad', other: 'worried' } },
  { re: /(thở dài|buồn bã|thất vọng|chán nản|cô đơn|tủi thân|mệt mỏi|kiệt sức)/, p: { animation: 'think', emotion: 'sad', other: 'worried' } },
  { re: /(ngạc nhiên|sững sờ|bất ngờ|giật mình|choáng váng|không tin nổi)/, p: { animation: 'shock', emotion: 'surprised' } },
  { re: /(mỉm cười|cười tươi|bật cười|hạnh phúc|rạng rỡ|hớn hở|reo lên|nhảy cẫng)/, p: { animation: 'celebrate', emotion: 'happy', other: 'happy' } },
  { re: /(vẫy tay|chào|gọi lớn)/, p: { animation: 'wave', emotion: 'happy' } },
  { re: /(đọc sách|học bài|ôn bài|làm bài|chăm chỉ học)/, p: { animation: 'hold', emotion: 'thinking', holding: 'book' } },
  { re: /(nhún vai|mặc kệ|thờ ơ|không quan tâm)/, p: { animation: 'shrug', emotion: 'neutral', other: 'sad' } },
  { re: /(đi làm|đi học|về nhà|bước vào|bước ra|rời đi|bỏ đi)/, p: { animation: 'walk', emotion: 'neutral' } },
];

const GROUP_SUBJECT = /(quân giặc|giặc|quân địch|kẻ thù|quân \p{L}+|lính \p{L}+|tướng giặc|tàn quân|chúng|bọn \p{L}+|dân chúng|muôn dân|người dân|cả nước)\s+(\p{L}+\s+){0,3}$/u;

/** Diễn theo câu (khi không có câu nói trực tiếp). groupSubject = hành động là của đám đông ("quân giặc tức giận") */
export function storyPerformance(text: string): (Performance & { groupSubject?: boolean; at: number }) | undefined {
  const t = fold(text);
  for (const r of ACT_RULES) {
    const m = r.re.exec(t);
    if (!m) continue;
    const before = t.slice(Math.max(0, m.index - 40), m.index);
    return GROUP_SUBJECT.test(before) ? { ...r.p, groupSubject: true, at: m.index } : { ...r.p, at: m.index };
  }
  return undefined;
}

/** Thêm nhân vật AI đề xuất (dựng từ nhân vật mẫu, đổi tên) vào dự án nếu chưa có */
export function adoptExtraCharacters(project: MovieProject, extras: AiExtraCharacter[] | undefined): number {
  let n = 0;
  for (const e of extras ?? []) {
    if (project.characters.some((c) => c.id === e.id)) continue;
    const base = CHARACTER_PRESETS.find((p) => p.id === e.baseId) ?? project.characters.find((c) => c.id === e.baseId);
    if (!base) continue;
    project.characters.push({
      ...base,
      id: e.id,
      name: e.name,
      role: e.role || base.role,
      ...(e.side ? { side: e.side } : {}),
      ...(e.aliases?.length ? { aliases: e.aliases } : {}),
    });
    n++;
  }
  return n;
}

export interface BeatCast {
  /** Nhân vật đang hành động / được nói tới (người cần lấy nét) */
  focus?: string;
  /** Nhân vật đang nói trực tiếp */
  speaker?: string;
  /** Người lấy nét được gọi tên / nói trong câu (không phải suy ra từ câu trước) */
  named?: boolean;
  /** Có mặt trên sân khấu */
  cast: string[];
}

export interface SceneCastPlan {
  /** Toàn bộ nhân vật lên sân khấu trong cảnh, theo thứ tự xuất hiện (tối đa 3) */
  members: string[];
  /** Thời điểm (giây trong cảnh) mỗi người bước vào; 0 = có mặt từ đầu */
  enterAt: Record<string, number>;
  beats: BeatCast[];
  /** Người được nói tới cuối cùng (để cảnh sau tiếp tục "ông…", "vị tướng…") */
  lastFocus?: string;
}

export const MAX_CAST = 3;

/** Nhân vật nhập vai (POV) nếu dự án bật và nhân vật có thật trong dự án */
export function povHeroId(project: MovieProject): string | undefined {
  const id = project.pov?.characterId;
  return id && project.characters.some((c) => c.id === id) ? id : undefined;
}

/** Từ chỉ lại người vừa nhắc */
const REF_RE = /(^|[^\p{L}])(ông|ngài|chàng|nàng|ông ấy|bà ấy|vị (?:tướng|vua|danh tướng|anh hùng|chủ tướng|tướng trẻ)|người anh hùng|vị ấy|anh ấy|chị ấy|cô ấy|cậu ấy|em ấy|cô bé|cậu bé|hắn|thằng bé|con bé)([^\p{L}]|$)/u;
/** Câu nói với người xem (kêu gọi, hỏi khán giả) → người dẫn ra mặt */
/** POV: chỉ lời kêu gọi thật mới là nói với khán giả ("bạn" trong POV là nhân vật nhập vai) */
const POV_AUDIENCE_RE = /(hãy để lại|bình luận|đăng ký|theo dõi kênh|nhấn like|bấm theo dõi|xem tiếp|tập sau)/u;
/** Ngôi thứ hai / thứ nhất trong lời kể POV */
const HERO_REF_RE = /(?<!các\s|chúng\s)(?<![\p{L}])(bạn|ngươi|ta|tôi)(?![\p{L}])/u;
const AUDIENCE_RE = /(các bạn|bạn có|bạn nghĩ|bạn ấn tượng|theo bạn|hãy để lại|bình luận|đăng ký|theo dõi kênh|nhấn like|bấm theo dõi|xem tiếp|tập sau)/u;

/**
 * Lập danh sách diễn cho 1 cảnh.
 * @param carry nhân vật đang trên sân khấu ở cảnh trước (cùng địa điểm thì ở lại, không cần bước vào)
 * @param recent người được nói tới cuối cùng ở cảnh trước (dùng khi câu chỉ nói "ông", "vị tướng ấy")
 */
export function planSceneCast(
  project: MovieProject,
  scene: Scene,
  beats: Beat[],
  narratorId: string,
  carry: string[],
  recent?: string,
  /** Người có mặt ở cảnh liền trước (khác địa điểm vẫn tính) — để tìm người nghe cho câu nói trực tiếp */
  prevMembers: string[] = []
): SceneCastPlan {
  const known = (id: string) => id !== narratorId && project.characters.some((c) => c.id === id);
  const sideOf = (id: string): CharacterSide => {
    const c = project.characters.find((x) => x.id === id);
    return c ? characterSide(c) : 'ally';
  };
  const busy = new Set(scene.actors.filter((a) => !a.id.startsWith('dir_')).map((a) => a.characterId)); // người dùng đã tự đặt
  const pool = project.characters.filter((c) => c.id !== narratorId && !isHostCharacter(c.id, c));
  const hero = povHeroId(project);
  const heroOn = !!hero && known(hero);
  const audienceRe = heroOn ? POV_AUDIENCE_RE : AUDIENCE_RE;
  const base = (scene.cast ?? []).filter(known);
  // POV: nhân vật nhập vai luôn có mặt, đứng đầu danh sách
  if (heroOn && !base.includes(hero!)) base.unshift(hero!);
  const members: string[] = [];
  const enterAt: Record<string, number> = {};
  const empty: SceneCastPlan = { members, enterAt, beats: beats.map(() => ({ cast: [] })), lastFocus: recent };
  // Cảnh chủ yếu nói với người xem (kêu gọi đăng ký, hỏi ý kiến) → người dẫn đứng kể
  const total = beats.reduce((a, b) => a + (b.end - b.start), 0);
  const audience = beats.filter((b) => b.type === 'cta' || audienceRe.test(fold(b.text))).reduce((a, b) => a + (b.end - b.start), 0);
  if (base.length === 0 && total > 0 && audience / total > 0.5) return { ...empty, lastFocus: undefined };

  const add = (id: string, t: number) => {
    if (!known(id) || busy.has(id) || members.includes(id) || members.length >= MAX_CAST) return;
    members.push(id);
    // Người đã đứng ở cùng địa điểm cảnh trước thì vẫn ở đó, không bước vào lại
    enterAt[id] = t < 0.6 || carry.includes(id) ? 0 : t;
  };
  for (const id of base) add(id, 0);

  // Người đang trên sân khấu từ cảnh trước (cùng địa điểm) chỉ ở lại nếu được dùng tới
  let last: string[] = base.length ? base.slice(0, 1) : carry.filter(known).slice(0, 1);
  const out: BeatCast[] = [];
  let lastFocus = recent;
  for (const b of beats) {
    const speaker = b.speakerCharacterId !== narratorId && known(b.speakerCharacterId) ? b.speakerCharacterId : undefined;
    const t = fold(b.text);
    let cast = b.aiCast?.filter(known);
    let named = !!cast?.length;
    if (!cast || cast.length === 0) {
      const hits = mentionHits(b.text, pool, [narratorId]);
      let ment = hits.map((h) => h.id);
      // Nhiều người trong câu: người đứng ngay trước động từ chính là người làm ("… khiến Sầm Nghi Đống tự vẫn")
      const verbAt = hits.length >= 2 ? storyPerformance(b.text)?.at : undefined;
      if (verbAt !== undefined) {
        const subj = hits.filter((h) => h.at < verbAt).pop();
        if (subj) ment = [subj.id, ...ment.filter((x) => x !== subj.id)];
      }
      cast = speaker ? [speaker, ...ment.filter((x) => x !== speaker)] : ment;
      named = cast.length > 0;
    }
    // POV: "bạn"/"ta" trong lời kể chính là nhân vật nhập vai
    if (heroOn && !cast.includes(hero!) && HERO_REF_RE.test(t) && !b.aiCast?.length) {
      // Có người khác được gọi tên: họ là người diễn chính, nhân vật nhập vai đứng đối diện
      cast = cast.length === 0 ? [hero!] : [...cast, hero!];
      named = true;
    }
    if (cast.length === 0 && !audienceRe.test(t)) {
      if (last.length) cast = last;
      else if (recent && known(recent) && REF_RE.test(t)) cast = [recent];
      // Câu không gọi tên ai: tin vui về phe ta, tin dữ về giặc → người hợp phe đứng ra diễn
      const p = cast.length ? storyPerformance(b.text) : undefined;
      const want: CharacterSide | undefined = !p
        ? undefined
        : p.emotion === 'happy'
          ? 'ally'
          : (p.emotion === 'worried' || p.emotion === 'sad') && ENEMY_WORDS.test(t)
            ? 'enemy'
            : undefined;
      if (want) {
        const alt = [...cast, ...members].find((id) => sideOf(id) === want);
        if (alt) cast = [alt, ...cast.filter((x) => x !== alt)];
      }
    }
    // Câu nói trực tiếp phải có người nghe: người được nói tới, hoặc đối thủ vừa có mặt
    if (speaker && cast.length === 1) {
      const to = scene.dialogues.find((d) => d.id === b.dialogueId)?.toCharacterId;
      const listener =
        (to && known(to) ? to : undefined) ??
        [...members, ...carry, ...prevMembers].find((id) => id !== speaker && known(id) && sideOf(id) !== sideOf(speaker)) ??
        [...members, ...carry].find((id) => id !== speaker && known(id));
      if (listener) cast = [speaker, listener];
    }
    for (const id of cast) add(id, b.start);
    cast = cast.filter((id) => members.includes(id) || busy.has(id));
    out.push({ focus: cast[0], speaker, named, cast });
    if (cast.length) {
      last = cast;
      lastFocus = cast[0];
    }
  }
  return { members, enterAt, beats: out, lastFocus };
}

/** Câu có người lấy nét là ĐỐI TƯỢNG của hành động ("dụ ông", "bắt ông") */
const OBJECT_RE = /(dụ|mời|bắt|tra tấn|giết|ép|khuyên|phong|ban cho|hứa|dụ dỗ|mua chuộc|chiêu dụ|vây|trói|giam|lừa)\s+(ông|ngài|chàng|nàng|bà|ông ta|vị tướng|anh ấy|chị ấy|cô ấy|cậu ấy|em ấy|cô bé|cậu bé)([^\p{L}]|$)/u;
export function focusIsObject(text: string): boolean {
  return OBJECT_RE.test(fold(text));
}

const TITLE_FIGURE_RE =
  /(thái tử|hoàng tử|hoàng đế|vua|chúa|đại tướng|tướng giặc|tướng|nguyên soái|thái sư|tể tướng|sứ thần|công chúa|hoàng hậu|thái hậu|quận công|tổng đốc|đô đốc|thừa tướng|khả hãn)\s+(\p{Lu}\p{Ll}*(?:\s+\p{Lu}\p{Ll}*){0,2})/gu;
const POSSESSIVE_BEFORE = /(của|dòng dõi|dòng máu|hậu duệ|con cháu|thời|đời|nhà|triều|như|giống)\s*$/u;
/** Động từ hành động chung (ngoài ACT_RULES) — người đứng trước là chủ thể đang làm gì đó */
const ACTION_VERB = /^(\s*\p{L}+){0,4}?\s*(chỉ huy|đem|dẫn|kéo|quét|tự vẫn|tự sát|tuẫn tiết|vứt|bỏ chạy|tiến|đánh|chiếm|giết|bắt|cầm|mang|phá|vượt|đốc|thống lĩnh|cầm quân|ra lệnh|lên ngôi|viết|dụ|tháo chạy|cầu cứu|rước|sang|xin|ký)/u;

/** Nhân vật lịch sử hay gặp: nhận ra cả khi không có danh xưng */
const KNOWN_FIGURES: { name: string; side: CharacterSide; baseId: string; role: string; aliases?: string[] }[] = [
  { name: 'Tôn Sĩ Nghị', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tổng đốc Lưỡng Quảng, tướng nhà Thanh' },
  { name: 'Sầm Nghi Đống', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tướng nhà Thanh' },
  { name: 'Hứa Thế Hanh', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tướng nhà Thanh' },
  { name: 'Lê Chiêu Thống', side: 'enemy', baseId: 'hoang_de', role: 'Vua cuối nhà Lê, cầu viện nhà Thanh' },
  { name: 'Thoát Hoan', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Thái tử nhà Nguyên', aliases: ['Thoát Hoản'] },
  { name: 'Ô Mã Nhi', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tướng nhà Nguyên' },
  { name: 'Toa Đô', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tướng nhà Nguyên' },
  { name: 'Hốt Tất Liệt', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Hoàng đế nhà Nguyên' },
  { name: 'Liễu Thăng', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tướng nhà Minh' },
  { name: 'Vương Thông', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tướng nhà Minh' },
  { name: 'Lưu Hoằng Tháo', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Thái tử Nam Hán' },
  { name: 'Quách Quỳ', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Tướng nhà Tống' },
  { name: 'Tô Định', side: 'enemy', baseId: 'tuong_nha_thanh', role: 'Thái thú nhà Hán' },
  { name: 'Trần Hưng Đạo', side: 'ally', baseId: 'tuong_quan', role: 'Quốc công tiết chế nhà Trần', aliases: ['Hưng Đạo Vương', 'Trần Quốc Tuấn'] },
  { name: 'Trần Bình Trọng', side: 'ally', baseId: 'tuong_quan', role: 'Danh tướng nhà Trần' },
  { name: 'Trần Quốc Toản', side: 'ally', baseId: 'tuong_quan', role: 'Thiếu niên anh hùng nhà Trần' },
  { name: 'Lý Thường Kiệt', side: 'ally', baseId: 'tuong_quan', role: 'Danh tướng nhà Lý' },
  { name: 'Ngô Quyền', side: 'ally', baseId: 'tuong_quan', role: 'Người thắng trận Bạch Đằng 938' },
  { name: 'Lê Lợi', side: 'ally', baseId: 'hoang_de', role: 'Lãnh tụ khởi nghĩa Lam Sơn', aliases: ['Lê Thái Tổ'] },
  { name: 'Nguyễn Trãi', side: 'ally', baseId: 'quan_dai_than', role: 'Quân sư nghĩa quân Lam Sơn' },
  { name: 'Quang Trung', side: 'ally', baseId: 'hoang_de', role: 'Hoàng đế Tây Sơn', aliases: ['Nguyễn Huệ', 'Bắc Bình Vương'] },
  { name: 'Đô đốc Long', side: 'ally', baseId: 'tuong_quan', role: 'Tướng Tây Sơn', aliases: ['Đặng Tiến Đông'] },
  { name: 'Ngô Thì Nhậm', side: 'ally', baseId: 'quan_dai_than', role: 'Quân sư Tây Sơn' },
  { name: 'Hai Bà Trưng', side: 'ally', baseId: 'nu_tuong', role: 'Nữ anh hùng khởi nghĩa năm 40', aliases: ['Trưng Trắc', 'Trưng Nhị'] },
  { name: 'Bà Triệu', side: 'ally', baseId: 'nu_tuong', role: 'Nữ anh hùng khởi nghĩa năm 248', aliases: ['Triệu Thị Trinh'] },
  { name: 'Lý Công Uẩn', side: 'ally', baseId: 'hoang_de', role: 'Vua Lý Thái Tổ', aliases: ['Lý Thái Tổ'] },
  { name: 'Đinh Bộ Lĩnh', side: 'ally', baseId: 'hoang_de', role: 'Vua Đinh Tiên Hoàng', aliases: ['Đinh Tiên Hoàng'] },
];

function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

const FIGURE_OUTFITS = ['#7c2d12', '#1e3a8a', '#14532d', '#581c87', '#831843', '#334155'];

// ---------- Nhân vật đời thường (kênh Truyện, Tâm lý) ----------
type Sex = 'male' | 'female';
interface EverydayLook {
  gender: Sex;
  age: CharacterAge;
  side?: CharacterSide;
}

/** Danh xưng đứng trước tên riêng: "anh Minh", "cô bé Lan", "bà Tư" */
const KIN_TITLES: { re: string; look: (name: string) => EverydayLook; role: string }[] = [
  { re: 'cô bé|bé gái|con bé', look: () => ({ gender: 'female', age: 'child' }), role: 'Cô bé' },
  { re: 'cậu bé|bé trai|thằng bé|cu', look: () => ({ gender: 'male', age: 'child' }), role: 'Cậu bé' },
  { re: 'bé', look: (n) => ({ gender: guessSex(n), age: 'child' }), role: 'Em bé' },
  { re: 'cô giáo', look: () => ({ gender: 'female', age: 'adult' }), role: 'Cô giáo' },
  { re: 'thầy giáo|thầy', look: () => ({ gender: 'male', age: 'adult' }), role: 'Thầy giáo' },
  { re: 'chị', look: () => ({ gender: 'female', age: 'young' }), role: 'Người chị' },
  { re: 'anh', look: () => ({ gender: 'male', age: 'young' }), role: 'Người anh' },
  { re: 'em', look: (n) => ({ gender: guessSex(n), age: 'young' }), role: 'Người em' },
  { re: 'bạn', look: (n) => ({ gender: guessSex(n), age: 'young' }), role: 'Người bạn' },
  { re: 'cô', look: () => ({ gender: 'female', age: 'adult' }), role: 'Cô' },
  { re: 'chú', look: () => ({ gender: 'male', age: 'adult' }), role: 'Chú' },
  { re: 'bác', look: (n) => ({ gender: guessSex(n), age: 'elder' }), role: 'Bác' },
  { re: 'cụ|ông lão|ông cụ|ông', look: () => ({ gender: 'male', age: 'elder' }), role: 'Ông' },
  { re: 'bà lão|bà cụ|bà', look: () => ({ gender: 'female', age: 'elder' }), role: 'Bà' },
  { re: 'mụ|dì ghẻ', look: () => ({ gender: 'female', age: 'adult', side: 'enemy' }), role: 'Kẻ xấu' },
  { re: 'tên', look: () => ({ gender: 'male', age: 'adult', side: 'enemy' }), role: 'Kẻ xấu' },
  { re: 'lão', look: () => ({ gender: 'male', age: 'elder' }), role: 'Ông lão' },
];

/** Vai không tên hay gặp trong truyện đời thường: "người mẹ", "cậu con trai", "dì ghẻ" */
const ROLE_FIGURES: { name: string; aliases: string[]; look: EverydayLook }[] = [
  { name: 'Người mẹ', aliases: ['người mẹ', 'bà mẹ', 'mẹ', 'má'], look: { gender: 'female', age: 'adult' } },
  { name: 'Người bố', aliases: ['người bố', 'ông bố', 'người cha', 'bố', 'cha'], look: { gender: 'male', age: 'adult' } },
  { name: 'Cậu con trai', aliases: ['cậu con trai', 'con trai', 'thằng bé', 'cậu bé'], look: { gender: 'male', age: 'child' } },
  { name: 'Cô con gái', aliases: ['cô con gái', 'con gái', 'con bé', 'cô bé'], look: { gender: 'female', age: 'child' } },
  { name: 'Đứa trẻ', aliases: ['đứa trẻ', 'đứa con', 'đứa bé'], look: { gender: 'male', age: 'child' } },
  { name: 'Người vợ', aliases: ['người vợ', 'cô vợ', 'vợ'], look: { gender: 'female', age: 'adult' } },
  { name: 'Người chồng', aliases: ['người chồng', 'anh chồng', 'chồng'], look: { gender: 'male', age: 'adult' } },
  { name: 'Ông lão', aliases: ['ông lão', 'ông cụ', 'người ông'], look: { gender: 'male', age: 'elder' } },
  { name: 'Bà lão', aliases: ['bà lão', 'bà cụ', 'người bà'], look: { gender: 'female', age: 'elder' } },
  { name: 'Chàng trai', aliases: ['chàng trai', 'chàng thanh niên'], look: { gender: 'male', age: 'young' } },
  { name: 'Cô gái', aliases: ['cô gái', 'thiếu nữ'], look: { gender: 'female', age: 'young' } },
  { name: 'Cô giáo', aliases: ['cô giáo'], look: { gender: 'female', age: 'adult' } },
  { name: 'Thầy giáo', aliases: ['thầy giáo'], look: { gender: 'male', age: 'adult' } },
  { name: 'Người sếp', aliases: ['người sếp', 'ông sếp', 'bà sếp', 'sếp', 'ông chủ'], look: { gender: 'male', age: 'adult' } },
  { name: 'Người bạn', aliases: ['người bạn thân', 'người bạn', 'bạn thân'], look: { gender: 'male', age: 'young' } },
  { name: 'Dì ghẻ', aliases: ['dì ghẻ', 'mẹ kế', 'mụ dì ghẻ'], look: { gender: 'female', age: 'adult', side: 'enemy' } },
  { name: 'Tên trộm', aliases: ['tên trộm', 'kẻ trộm', 'tên cướp'], look: { gender: 'male', age: 'adult', side: 'enemy' } },
  { name: 'Lão địa chủ', aliases: ['lão địa chủ', 'tên địa chủ', 'lão nhà giàu'], look: { gender: 'male', age: 'elder', side: 'enemy' } },
];

const FEMALE_NAMES =
  /^(lan|hoa|mai|linh|hương|ngọc|thảo|trang|hà|vy|nhi|hằng|thu|yến|nga|hạnh|ly|my|thư|hân|ngân|vân|trinh|phương|quỳnh|châu|nhung|tâm|tấm|cám|loan|diệp|giang|hồng|liên|oanh|xuân|cúc|đào|na|chi|uyên|thy|thùy|thủy|dung|duyên|huyền|nhàn|tuyết|hiền)$/;
function guessSex(name: string): Sex {
  const last = fold(name.trim().split(/\s+/).pop() ?? '');
  return FEMALE_NAMES.test(last) ? 'female' : 'male';
}

/** Dựng ngoại hình nhân vật đời thường từ nhân vật mẫu hiện đại theo giới tính / tuổi */
function everydayDef(id: string, name: string, role: string, look: EverydayLook, aliases: string[], idx: number): CharacterDef {
  const female = look.gender === 'female';
  const baseId =
    look.age === 'child'
      ? female
        ? 'hoc_sinh'
        : 'nhan_vien_vp'
      : look.age === 'elder'
        ? female
          ? 'ba_ban_rau'
          : 'nong_dan'
        : female
          ? 'khach_hang'
          : 'nhan_vien_vp';
  const base = getCharacterPreset(baseId);
  const palette = female ? ['#f43f5e', '#a855f7', '#0ea5e9', '#f59e0b', '#10b981'] : ['#38bdf8', '#64748b', '#16a34a', '#ea580c', '#7c3aed'];
  const enemy = look.side === 'enemy';
  return {
    ...base,
    id,
    name,
    role,
    side: look.side ?? 'ally',
    aliases,
    gender: look.gender,
    age: look.age,
    headwear: 'none',
    outfitColor: enemy ? '#3f3f46' : palette[idx % palette.length],
    ...(look.age === 'elder' ? { hairColor: '#b8bcc2', hairStyle: female ? 'bun_old' : 'short', beard: female ? 'none' : enemy ? 'goatee' : 'none' } : {}),
    ...(look.age === 'child' ? { scaleDefault: 0.82, voicePitch: (female ? 10 : 8) } : {}),
    ...(look.age === 'young' && !female ? { hairStyle: 'short' } : {}),
    ...(enemy && !female && look.age !== 'elder' ? { beard: 'mustache' } : {}),
    voiceId: female ? 'vi-VN-HoaiMyNeural' : 'vi-VN-NamMinhNeural',
  } as CharacterDef;
}

const CAP_NAME = '(\\p{Lu}\\p{Ll}*(?:\\s+\\p{Lu}\\p{Ll}*)?)';
const KIN_NAME_RE = new RegExp(`(?<!\\p{L})(${KIN_TITLES.map((k) => k.re).join('|')})\\s+${CAP_NAME}`, 'gu');
/** Từ viết hoa sau danh xưng nhưng không phải tên */
const NOT_A_NAME = /^(và|nhưng|rồi|thì|là|cũng|đã|đang|sẽ|vẫn|lại|không|chưa|ơi|à|nhé|này|ấy|kia|trời|phật|chúa)$/i;

/** Tìm nhân vật đời thường trong lời kể (chỉ dùng cho kênh không phải lịch sử) */
function discoverEveryday(project: MovieProject, narratorId: string, create: (def: CharacterDef) => void, count: () => number) {
  const pool = () => project.characters.filter((c) => c.id !== narratorId);
  const sentences = project.scenes.flatMap((sc) => sc.dialogues.filter((d) => d.characterId === narratorId || d.characterId === 'narrator').flatMap((d) => d.text.split(/(?<=[.!?…])\s+/)));
  // 1) Danh xưng + tên riêng
  for (const raw of sentences) {
    const sentence = raw.replace(/^(\s*["“«]?)(\p{Lu})/u, (_m, a: string, b: string) => a + b.toLowerCase());
    for (const m of sentence.matchAll(KIN_NAME_RE)) {
      const title = m[1];
      const name = m[2].trim();
      if (NOT_A_NAME.test(name.split(/\s+/)[0])) continue;
      if (POSSESSIVE_BEFORE.test(sentence.slice(0, m.index ?? 0).toLowerCase())) continue;
      const full = `${title} ${name}`;
      if (mentionsIn(`${name} · ${full}`, pool()).length > 0) continue;
      const kin = KIN_TITLES.find((k) => new RegExp(`^(${k.re})$`, 'u').test(title))!;
      const display = full[0].toUpperCase() + full.slice(1);
      let look = kin.look(name);
      // Bạn / em của một đứa trẻ trong truyện cũng là trẻ con
      if ((title === 'bạn' || title === 'em') && project.characters.some((c) => c.id.startsWith('fig_') && c.age === 'child')) look = { ...look, age: 'child' };
      create(everydayDef(`fig_${slug(name)}`, display, kin.role, look, [name, full], count()));
    }
  }
  // 2) Vai không tên, nhắc từ 2 câu trở lên
  const folded = sentences.map(fold);
  for (const r of ROLE_FIGURES) {
    const hits = folded.filter((s, i) =>
      r.aliases.some((a) => {
        const at = findTerm(s, a);
        // "cô bé Lan" là người có tên → đã xử lý ở bước 1
        return at >= 0 && !/^\s+\p{Lu}/u.test(sentences[i].slice(at + a.length));
      })
    ).length;
    if (hits < 2) continue;
    if (mentionsIn(r.aliases.join(' · '), pool()).length > 0) continue;
    create(everydayDef(`fig_${slug(r.name)}`, r.name, r.name, r.look, r.aliases, count()));
  }
}

/** Người được nhắc ở vị trí đang làm gì đó (không phải "dòng dõi của…", "thời vua…") */
function actsInSentence(sentence: string, at: number, len: number): boolean {
  const before = sentence.slice(0, at).toLowerCase();
  if (POSSESSIVE_BEFORE.test(before)) return false;
  const after = fold(sentence.slice(at + len));
  // "do X chỉ huy", "X vứt bỏ…", "X viết thư…"
  return ACTION_VERB.test(after) || ACT_RULES.some((r) => r.re.test(after.slice(0, 60)));
}

/**
 * Tìm nhân vật đang HÀNH ĐỘNG trong lời kể ("thái tử Thoát Hoan viết thư…", "Tôn Sĩ Nghị vứt bỏ ấn tín…")
 * mà dự án chưa có, và dựng họ từ nhân vật mẫu (phe địch nếu lời kể nói là giặc/xâm lược).
 * Người chỉ được nhắc tới (dòng dõi của vua…, thời vua…) không được thêm.
 */
export function discoverFigures(project: MovieProject, narratorId: string): CharacterDef[] {
  const added: CharacterDef[] = [];
  const pool = () => project.characters.filter((c) => c.id !== narratorId);
  const create = (name: string, side: CharacterSide, baseId: string, role: string, aliases: string[]) => {
    if (mentionsIn([name, ...aliases].join(' · '), pool()).length > 0) return;
    const id = `fig_${slug(name)}`;
    if (project.characters.some((c) => c.id === id)) return;
    const base = getCharacterPreset(baseId);
    const def: CharacterDef = {
      ...base,
      id,
      name,
      role,
      side,
      aliases,
      outfitColor: FIGURE_OUTFITS[added.length % FIGURE_OUTFITS.length],
    };
    project.characters.push(def);
    added.push(def);
  };
  if (project.niche !== 'history') {
    discoverEveryday(
      project,
      narratorId,
      (def) => {
        if (project.characters.some((c) => c.id === def.id)) return;
        project.characters.push(def);
        added.push(def);
      },
      () => added.length
    );
  }
  for (const sc of project.scenes) {
    for (const d of sc.dialogues) {
      for (const sentence of d.text.split(/(?<=[.!?…])\s+/)) {
        const lower = fold(sentence);
        for (const k of KNOWN_FIGURES) {
          for (const term of [k.name, ...(k.aliases ?? [])]) {
            const at = findTerm(lower, fold(term));
            if (at >= 0 && actsInSentence(sentence, at, term.length)) {
              create(k.name, k.side, k.baseId, k.role, k.aliases ?? []);
              break;
            }
          }
        }
        for (const m of sentence.matchAll(TITLE_FIGURE_RE)) {
          const title = m[1].toLowerCase();
          const name = m[2].trim();
          if (!actsInSentence(sentence, m.index ?? 0, m[0].length)) continue;
          const enemy =
            /giặc/.test(title) ||
            ENEMY_WORDS.test(lower) ||
            (ENEMY_WORDS.test(fold(sc.location ?? '')) && !/(ta|đại việt|nhà trần|tây sơn)/.test(lower));
          const royal = /(thái tử|hoàng tử|hoàng đế|vua|chúa|khả hãn)/.test(title);
          const female = /(công chúa|hoàng hậu|thái hậu)/.test(title);
          const baseId = female
            ? 'hoang_hau'
            : /sứ thần/.test(title)
              ? 'su_than'
              : /(thái sư|tể tướng|quận công|tổng đốc|thừa tướng)/.test(title)
                ? 'quan_dai_than'
                : enemy
                  ? 'tuong_nha_thanh'
                  : royal
                    ? 'hoang_de'
                    : 'tuong_quan';
          const cleanTitle = title.replace(' giặc', '');
          create(name, enemy ? 'enemy' : 'ally', baseId, `${cleanTitle[0].toUpperCase()}${cleanTitle.slice(1)}${enemy ? ' (phe địch)' : ''}`, [
            `${cleanTitle} ${name}`,
          ]);
        }
      }
    }
  }
  return added;
}

/** Vị trí đứng: ta bên trái, địch bên phải, quay mặt vào nhau */
export function layoutCast(
  project: MovieProject,
  members: string[],
  aspect: AspectRatio
): { characterId: string; x: number; y: number; scale: number; flipX: boolean }[] {
  const vertical = aspect === '9:16';
  const side = (id: string) => {
    const c = project.characters.find((x) => x.id === id);
    return c ? characterSide(c) : 'ally';
  };
  const order = [...members].sort((a, b) => {
    const r = (s: CharacterSide) => (s === 'ally' ? 0 : s === 'neutral' ? 1 : 2);
    return r(side(a)) - r(side(b));
  });
  const n = order.length;
  const xs = n === 1 ? [vertical ? 0.5 : 0.36] : n === 2 ? [vertical ? 0.28 : 0.3, vertical ? 0.72 : 0.7] : [0.18, 0.5, 0.82];
  const scale = vertical ? (n === 1 ? 1 : n === 2 ? 0.9 : 0.78) : n === 3 ? 0.9 : 1;
  const out = order.map((id, i) => ({ characterId: id, x: xs[i], y: 0.86 - (n === 3 && i === 1 ? 0.03 : 0), scale, flipX: false }));
  for (const a of out) {
    if (n === 1) continue;
    const others = out.filter((o) => o !== a);
    const mid = others.reduce((s, o) => s + o.x, 0) / others.length;
    a.flipX = mid < a.x;
  }
  return out;
}

/** Nhân vật mẫu gợi ý để AI chọn khi cần thêm người diễn */
export function castableBases(): { id: string; name: string }[] {
  return CHARACTER_PRESETS.filter((p) => !isHostCharacter(p.id, p)).map((p) => ({ id: p.id, name: p.name }));
}


/**
 * Giọng nhân vật khi nói trực tiếp: nếu trùng giọng & cao độ với người dẫn thì tự đổi cao độ/nhịp
 * (nam trầm hơn, nữ cao hơn) để người nghe phân biệt được ai đang nói.
 */
export function distinctVoice(
  project: MovieProject,
  characterId: string,
  v: { voiceId: string; rate: number; pitch: number }
): { voiceId: string; rate: number; pitch: number } {
  const narratorId = findNarratorId(project);
  if (characterId === narratorId || characterId === 'narrator') return v;
  const nDef = project.characters.find((c) => c.id === narratorId);
  const nVoice = narratorId === 'narrator' || !nDef ? project.narratorVoice : nDef.voiceId;
  const nPitch = narratorId === 'narrator' || !nDef ? 0 : nDef.voicePitch ?? 0;
  if (v.voiceId !== nVoice || Math.abs(v.pitch - nPitch) >= 6) return v;
  const def = project.characters.find((c) => c.id === characterId);
  const female = def?.gender === 'female';
  const elder = def?.age === 'elder';
  return {
    voiceId: v.voiceId,
    pitch: nPitch + (female ? 8 : elder ? -12 : -9),
    rate: Number(Math.max(0.75, Math.min(1.4, v.rate * (elder ? 0.9 : 0.94))).toFixed(2)),
  };
}

/**
 * Gắn chế độ POV nhập vai vào dự án: tìm nhân vật theo tên (hoặc bí danh); chưa có thì tạo
 * (nhân vật lịch sử quen thuộc lấy phe & dáng từ danh sách sẵn, còn lại dựa vào nhân vật mẫu).
 * Trả về dự án mới; tên rỗng thì gỡ POV.
 */
export function attachPov(
  input: MovieProject,
  pov: { name: string; person?: 'second' | 'first'; coldOpen?: boolean } | undefined
): MovieProject {
  const project: MovieProject = { ...input, characters: [...input.characters] };
  const name = pov?.name?.trim();
  if (!name) {
    delete project.pov;
    return project;
  }
  const narratorId = findNarratorId(project);
  const pool = project.characters.filter((c) => c.id !== narratorId && !isHostCharacter(c.id, c));
  let id = pool.find((c) => fold(c.name) === fold(name))?.id ?? mentionsIn(name, pool)[0];
  if (!id) {
    const known = KNOWN_FIGURES.find((k) => [k.name, ...(k.aliases ?? [])].some((n) => fold(n) === fold(name)));
    const base = getCharacterPreset(known?.baseId ?? (project.niche === 'history' ? 'tuong_quan' : 'nhan_vien_vp'));
    id = `pov_${slug(name) || 'hero'}`;
    project.characters.push({
      ...base,
      id,
      name,
      role: known?.role ?? 'Nhân vật nhập vai',
      side: known?.side ?? 'ally',
      aliases: known?.aliases ?? [],
      outfitColor: known?.side === 'enemy' ? base.outfitColor : FIGURE_OUTFITS[1],
    });
  }
  project.pov = { characterId: id, person: pov?.person ?? 'second', coldOpen: pov?.coldOpen !== false };
  return project;
}
