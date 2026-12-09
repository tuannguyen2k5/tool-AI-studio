/**
 * Đạo diễn có AI hỗ trợ: AI đọc kịch bản (đã tách nhịp bằng scriptAnalyzer) và đề xuất cho TỪNG câu
 * loại nhịp, góc máy, đạo cụ, chữ nhấn, cảm xúc & động tác — hiểu theo Ý câu thay vì chỉ theo từ khóa.
 * Kết quả lưu ở project.director.aiPlan và được Đạo diễn quy tắc (autoDirector) dùng làm "kịch bản phân cảnh".
 * Câu nào đã bị sửa sau khi AI lập kế hoạch thì gợi ý tương ứng tự bị bỏ qua (so khớp bằng khóa đầu câu).
 */
import type { AiBeatHint, AiExtraCharacter, AiShotPlan, AnimationId, CharacterSide, EmotionId, MovieProject, ShotHint } from '../types.js';
import { castableBases, characterSide, findNarratorId, resolveStagingMode } from './storyCast.js';
import { PROP_CATALOG } from '../engine/props.js';
import { extractJsonBlock } from '../utils/promptBuilder.js';
import { analyzeScene, type BeatType, type SceneAnalysis } from './scriptAnalyzer.js';

export const BEAT_TYPES: BeatType[] = [
  'hook', 'question', 'number', 'list', 'contrast', 'reveal', 'warning', 'positive', 'negative', 'cta', 'explain',
];
export const SHOT_HINTS: ShotHint[] = ['wide', 'medium', 'close', 'push', 'prop', 'two'];
const EMOTIONS: EmotionId[] = ['neutral', 'happy', 'surprised', 'angry', 'sad', 'thinking', 'worried', 'smug', 'determined'];
const ANIMATIONS: AnimationId[] = [
  'idle', 'talk', 'walk', 'wave', 'point', 'think', 'shock', 'celebrate', 'bow', 'run',
  'jump', 'clap', 'shrug', 'dance', 'nod', 'facepalm', 'hold', 'raise', 'pull', 'push', 'kneel', 'strike', 'give', 'hug', 'handshake', 'comfort',
];

/** Khóa đầu câu: chữ thường, bỏ dấu câu & khoảng trắng, 28 ký tự đầu. */
export function beatKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 28);
}

/** Chia cảnh thành các nhóm để mỗi lần gọi AI không quá dài (video 20+ phút có hàng trăm câu). */
export function chunkScenesForPlan(project: MovieProject, maxBeats = 70): string[][] {
  const chunks: string[][] = [];
  let cur: string[] = [];
  let count = 0;
  project.scenes.forEach((s, i) => {
    const n = analyzeScene(s, i).beats.length;
    if (n === 0) return;
    if (count + n > maxBeats && cur.length > 0) {
      chunks.push(cur);
      cur = [];
      count = 0;
    }
    cur.push(s.id);
    count += n;
  });
  if (cur.length > 0) chunks.push(cur);
  return chunks;
}

export function buildShotPlanPrompt(project: MovieProject, sceneIds?: string[]): string {
  const vertical = project.aspectRatio === '9:16';
  const lines: string[] = [];
  project.scenes.forEach((s, idx) => {
    if (sceneIds && !sceneIds.includes(s.id)) return;
    const a = analyzeScene(s, idx);
    if (a.beats.length === 0) return;
    lines.push(`\n## sceneId "${s.id}" — ${s.title}${s.notes ? ` (ý hình ảnh: ${s.notes})` : ''}`);
    lines.push(`Nhân vật trong cảnh: ${s.actors.length} · ${s.actors.length >= 2 ? 'có thể dùng "two"' : 'chỉ 1 người dẫn'}`);
    for (const b of a.beats) lines.push(`[${b.index}] ${b.text}`);
  });
  const props = PROP_CATALOG.map((p) => `${p.id} (${p.name})`).join(', ');
  const story = resolveStagingMode(project) === 'story';
  const narratorId = findNarratorId(project);
  const castList = project.characters
    .filter((c) => c.id !== narratorId)
    .map((c) => `${c.id} (${c.name}, ${c.role}, phe ${characterSide(c) === 'enemy' ? 'địch' : 'ta'})`)
    .join('; ');
  const storyRules = story
    ? `
CHẾ ĐỘ NHÂN VẬT TỰ DIỄN: người dẫn chỉ lồng tiếng ngoài khung; nhân vật trong truyện lên sân khấu diễn đúng việc câu đang kể.
- "cast": mảng id nhân vật CÓ MẶT trên sân khấu ở câu đó, người ĐANG HÀNH ĐỘNG đứng đầu (vd câu "Thoát Hoan viết thư dụ ông" → ["thoat_hoan","tran_binh_trong"]). [] nếu câu nói với khán giả (kêu gọi, hỏi ý kiến) — khi đó người dẫn ra mặt.
- "animation"/"emotion" là của người đứng đầu "cast" (không phải người dẫn). Không dùng "talk" trừ khi chính nhân vật nói câu đó.
- Nhân vật có thể dùng: ${castList || '(chưa có)'}
- Người có tên đang HÀNH ĐỘNG trong truyện mà chưa có trong danh sách → thêm vào "newCharacters": {"id":"chu_thuong_khong_dau","name":"Tên","role":"Vai","side":"ally|enemy|neutral","aliases":["danh xưng + tên"],"baseId":"id nhân vật mẫu gần nhất"} rồi dùng id đó trong "cast". Nhân vật mẫu: ${castableBases().map((b) => `${b.id} (${b.name})`).join(', ')}.
- Người chỉ được nhắc tên (tổ tiên, "thời vua…") thì KHÔNG đưa lên sân khấu.`
    : '';
  return `Bạn là đạo diễn phân cảnh phim hoạt hình giải thích ${vertical ? 'dọc 9:16 cho TikTok/Shorts/Reels (cắt nhanh, nhiều cận)' : 'ngang 16:9 cho YouTube (mạch lạc, có toàn cảnh)'}.
Video: "${project.title}". Dưới đây là lời thoại đã tách thành từng câu, đánh số [i] trong từng cảnh.
Với MỖI câu hãy quyết định cách dàn dựng sao cho người xem tắt tiếng vẫn hiểu và không thấy nhàm.

Trường cần trả cho mỗi câu:
- "i": số thứ tự câu (giữ nguyên)
- "type": ${BEAT_TYPES.join(' | ')} (hook=mở đầu gây tò mò, number=con số/năm đáng nhấn, list=ý liệt kê, contrast=bước ngoặt/đối lập, reveal=tiết lộ bất ngờ, warning=cảnh báo, positive/negative=cảm xúc tốt/xấu, cta=kêu gọi theo dõi, explain=giải thích bình thường)
- "camera": wide (toàn cảnh, mở bối cảnh) | medium (trung cảnh) | close (cận mặt) | push (đẩy máy dần vào mặt — cho câu hỏi/tiết lộ) | prop (giật máy vào đạo cụ) | two (khung 2 nhân vật)
- "propId": một id đạo cụ phù hợp Ý câu hoặc null nếu không cần. Chỉ dùng id trong danh sách: ${props}
- "text": cụm chữ nhấn ≤ 5 từ in lên màn hình (VIẾT HOA, đúng chính tả, không emoji), hoặc "" nếu câu không cần chữ
- "emotion": ${EMOTIONS.join(' | ')}
- "animation": ${ANIMATIONS.join(' | ')}
- "visual": 1 câu ngắn mô tả hình ảnh bạn hình dung
${story ? '- "cast": danh sách id nhân vật trên sân khấu (xem bên dưới)\n' : ''}
${storyRules}
Nguyên tắc: không lặp cùng góc máy quá 2 câu liền; câu đầu mỗi cảnh mới nên "wide" hoặc "push"; không phải câu nào cũng cần chữ hay đạo cụ (khoảng 1/2 số câu là đủ); đạo cụ phải liên quan nội dung thật của câu.
${lines.join('\n')}

Chỉ trả về JSON thuần, không giải thích:
{${story ? '"newCharacters":[],' : ''}"scenes":[{"sceneId":"...","beats":[{"i":0,"type":"hook","camera":"push","propId":null,"text":"","emotion":"surprised","animation":"point","visual":"..."${story ? ',"cast":[]' : ''}}]}]}`;
}

const pick = <T extends string>(v: unknown, list: readonly T[]): T | undefined =>
  typeof v === 'string' && (list as readonly string[]).includes(v.trim()) ? (v.trim() as T) : undefined;

/** Đọc JSON AI trả về (lỏng), kiểm tra id hợp lệ và gắn khóa đầu câu để khớp sau này. */
export function parseShotPlan(raw: string, project: MovieProject, base?: AiShotPlan): AiShotPlan {
  const json = JSON.parse(extractJsonBlock(raw).replace(/,\s*([}\]])/g, '$1'));
  const list: any[] = Array.isArray(json?.scenes) ? json.scenes : Array.isArray(json) ? json : [];
  const validProps = new Set(PROP_CATALOG.map((p) => p.id));
  const plan: AiShotPlan = { generatedAt: new Date().toISOString(), scenes: { ...(base?.scenes ?? {}) } };
  const extras = parseExtraCharacters(json?.newCharacters, project, base?.extraCharacters);
  if (extras.length) plan.extraCharacters = extras;
  const castIds = new Set([...project.characters.map((c) => c.id), ...extras.map((e) => e.id)]);
  let total = 0;
  for (const entry of list) {
    const sceneIdx = project.scenes.findIndex((s) => s.id === String(entry?.sceneId ?? ''));
    if (sceneIdx < 0 || !Array.isArray(entry.beats)) continue;
    const beats = analyzeScene(project.scenes[sceneIdx], sceneIdx).beats;
    const hints: AiBeatHint[] = [];
    for (const h of entry.beats) {
      const i = Number(h?.i);
      const beat = beats.find((b) => b.index === i);
      if (!beat) continue;
      const propRaw = h.propId;
      hints.push({
        i,
        key: beatKey(beat.text),
        type: pick(h.type, BEAT_TYPES),
        camera: pick(h.camera, SHOT_HINTS),
        propId: propRaw === null || propRaw === 'none' || propRaw === '' ? null : validProps.has(String(propRaw)) ? String(propRaw) : undefined,
        text: typeof h.text === 'string' ? h.text.trim().slice(0, 40) : undefined,
        emotion: pick(h.emotion, EMOTIONS),
        animation: pick(h.animation, ANIMATIONS),
        visual: typeof h.visual === 'string' ? h.visual.trim().slice(0, 160) : undefined,
        ...(Array.isArray(h.cast) ? { cast: h.cast.map(String).filter((id: string) => castIds.has(id)).slice(0, 3) } : {}),
      });
    }
    if (hints.length > 0) {
      plan.scenes[project.scenes[sceneIdx].id] = hints;
      total += hints.length;
    }
  }
  if (total === 0 && !base) throw new Error('AI không trả về gợi ý phân cảnh hợp lệ — hãy thử lại.');
  return plan;
}

const SIDES: CharacterSide[] = ['ally', 'enemy', 'neutral'];

/** Nhân vật AI đề xuất thêm: id gọn, dựng từ nhân vật mẫu có thật */
export function parseExtraCharacters(raw: unknown, project: MovieProject, prev?: AiExtraCharacter[]): AiExtraCharacter[] {
  const out: AiExtraCharacter[] = [...(prev ?? [])];
  if (!Array.isArray(raw)) return out;
  const bases = new Set([...castableBases().map((b) => b.id), ...project.characters.map((c) => c.id)]);
  for (const r of raw.slice(0, 6)) {
    const id = String(r?.id ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 40);
    const name = String(r?.name ?? '').trim().slice(0, 40);
    const baseId = String(r?.baseId ?? '');
    if (!id || !name || !bases.has(baseId) || out.some((e) => e.id === id) || project.characters.some((c) => c.id === id)) continue;
    out.push({
      id,
      name,
      role: String(r?.role ?? '').trim().slice(0, 60),
      baseId,
      ...(pick(r?.side, SIDES) ? { side: pick(r?.side, SIDES) } : {}),
      ...(Array.isArray(r?.aliases) ? { aliases: r.aliases.map((a: unknown) => String(a).trim()).filter(Boolean).slice(0, 4) } : {}),
    });
  }
  return out;
}

/** Áp gợi ý AI lên kết quả phân tích của 1 cảnh. Trả về số câu đã áp dụng. */
export function applyShotPlanToAnalysis(analysis: SceneAnalysis, plan: AiShotPlan | undefined): number {
  const hints = plan?.scenes[analysis.sceneId];
  if (!hints || hints.length === 0) return 0;
  let applied = 0;
  for (const b of analysis.beats) {
    const h = hints.find((x) => x.i === b.index && x.key === beatKey(b.text));
    if (!h) continue;
    applied++;
    b.fromAi = true;
    if (h.type) b.type = h.type as BeatType;
    if (h.camera) b.cameraHint = h.camera;
    if (h.propId === null) b.propId = undefined;
    else if (h.propId) b.propId = h.propId;
    if (h.text) {
      b.keyPhrase = h.text.toUpperCase();
      b.aiText = true;
    } else if (h.text === '') {
      b.noText = true;
    }
    if (h.emotion) b.emotion = h.emotion;
    if (h.animation) b.animation = h.animation;
    if (h.visual) b.aiVisual = h.visual;
    if (h.cast?.length) b.aiCast = h.cast;
  }
  return applied;
}
