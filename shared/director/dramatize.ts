/**
 * Kịch hóa: biến lời kể một chiều thành những lượt đối đáp ngắn giữa các nhân vật trong truyện.
 * AI chọn vài khoảnh khắc có xung đột/cảm xúc, viết 2–4 lượt lời (đúng xưng hô thời đại) và chỉ chỗ chèn
 * (sau câu kể nào). Lời kể giữ nguyên; câu đối đáp có `dramatized: true`, `toCharacterId` để Đạo diễn
 * dựng cảnh hai người nói với nhau (người nghe quay sang, góc qua vai…).
 * Bảo vệ: không nhận câu có con số/năm không có trong lời kể của cảnh; chạy lại thì thay lượt kịch hóa cũ.
 */
import type { CharacterDef, DialogueClip, MovieProject } from '../types.js';
import { extractJsonBlock } from '../utils/promptBuilder.js';
import { splitSentences } from './scriptAnalyzer.js';
import { adoptExtraCharacters, castableBases, characterSide, discoverFigures, findNarratorId } from './storyCast.js';
import { parseExtraCharacters } from './aiShotPlan.js';

export const DRAMA_PREFIX = 'drm_';
const MAX_LINES = 4;
const MAX_WORDS = 22;

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;
const numbersIn = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ''));
const wordsOf = (t: string) => t.toLowerCase().normalize('NFC').match(/[\p{L}\d]+/gu) ?? [];

/** Lời đối đáp gần như lặp lại một câu đã có trong phim (vd nói trước câu nói nổi tiếng của cảnh sau) */
export function echoesExisting(line: string, existing: string[]): boolean {
  const w = wordsOf(line);
  if (w.length === 0) return false;
  return existing.some((e) => {
    const set = new Set(wordsOf(e));
    return w.length >= 5 ? w.filter((x) => set.has(x)).length / w.length >= 0.7 : w.every((x) => set.has(x));
  });
}

export interface DramaLine {
  characterId: string;
  to?: string;
  text: string;
}
export interface DramaExchange {
  /** Mã câu kể: `${sceneId}#${chỉ số câu}` — lời đối đáp chèn ngay sau câu này */
  after: string;
  lines: DramaLine[];
}
export interface DramaPlan {
  exchanges: DramaExchange[];
  newCharacters: ReturnType<typeof parseExtraCharacters>;
  notes: string[];
}
export interface DramatizeResult {
  project: MovieProject;
  /** Số lượt lời đã chèn */
  lines: number;
  /** Số chỗ đối đáp */
  exchanges: number;
  rejected: number;
  notes: string[];
}

/** Câu kể của 1 cảnh (bỏ lời đã kịch hóa), kèm mã tham chiếu */
function sceneSentences(project: MovieProject, sceneId: string): { ref: string; text: string; dialogueId: string; speaker: string }[] {
  const sc = project.scenes.find((s) => s.id === sceneId);
  if (!sc) return [];
  const out: { ref: string; text: string; dialogueId: string; speaker: string }[] = [];
  for (const d of [...sc.dialogues].sort((a, b) => a.startTime - b.startTime)) {
    if (d.dramatized || !d.text.trim()) continue;
    for (const t of splitSentences(d.text)) out.push({ ref: `${sc.id}#${out.length}`, text: t, dialogueId: d.id, speaker: d.characterId });
  }
  return out;
}

/** Bản sao có đủ nhân vật trong truyện (kể cả nhân vật Đạo diễn tự nhận ra trong lời kể) */
function withFigures(project: MovieProject): { p: MovieProject; narratorId: string } {
  const p: MovieProject = JSON.parse(JSON.stringify(project));
  const narratorId = findNarratorId(p);
  discoverFigures(p, narratorId);
  return { p, narratorId };
}

const castOf = (p: MovieProject, narratorId: string): CharacterDef[] => p.characters.filter((c) => c.id !== narratorId);

export function buildDramatizePrompt(project: MovieProject): string {
  const { p, narratorId } = withFigures(project);
  const chars = castOf(p, narratorId)
    .map((c) => `  - ${c.id}: ${c.name}${c.role ? ` (${c.role})` : ''} — phe ${characterSide(c) === 'enemy' ? 'địch' : characterSide(c) === 'neutral' ? 'trung lập' : 'ta'}`)
    .join('\n');
  const body = p.scenes
    .filter((s) => s.id !== 'brand_outro' && s.id !== 'short_cta')
    .map((s, i) => {
      const lines = sceneSentences(p, s.id)
        .map((x) => {
          const who =
            x.speaker === narratorId || x.speaker === 'narrator'
              ? ''
              : `(${p.characters.find((c) => c.id === x.speaker)?.name ?? x.speaker} nói) `;
          return `  [${x.ref}] ${who}${x.text}`;
        })
        .join('\n');
      return `TRƯỜNG ĐOẠN ${i + 1} [${s.id}]${s.location ? ` — ${s.location}` : ''}\n${lines}`;
    })
    .join('\n\n');
  const bases = castableBases()
    .map((b) => b.id)
    .join(', ');
  const history = p.niche === 'history';
  const moments = history
    ? 'đối mặt, dụ hàng, ra lệnh, bàn kế, trước giờ xuất trận, lúc chiến thắng…'
    : 'cãi nhau, hiểu lầm, xin lỗi, an ủi, thú nhận, chia tay, đoàn tụ, lúc quyết định…';
  const address = history
    ? 'đúng xưng hô thời đại (ta/ngươi, trẫm/khanh, bẩm…)'
    : 'xưng hô đời thường đúng quan hệ (mẹ/con, anh/em, tớ/cậu, cháu/bà…), nói như người thật, có cảm xúc';
  return `Bạn là biên kịch phim hoạt hình ${history ? 'lịch sử' : 'kể chuyện'} "${p.title}". Hiện phim chủ yếu là người dẫn kể một chiều — người xem dễ chán.
Hãy KỊCH HÓA: chọn 3–6 khoảnh khắc có xung đột hoặc cảm xúc mạnh nhất (${moments})
và viết một cuộc đối đáp NGẮN giữa các nhân vật, chèn ngay sau câu kể dẫn tới khoảnh khắc đó.

NHÂN VẬT CÓ THỂ NÓI:
${chars || '  (chưa có — hãy đề xuất trong "newCharacters")'}

LUẬT:
- Mỗi cuộc đối đáp 2–${MAX_LINES} lượt, xen kẽ người nói; mỗi lượt ≤ ${MAX_WORDS - 4} từ, đọc lên tự nhiên, ${address}.
- "to" là người được nói tới (phải là nhân vật khác trong danh sách).
- KHÔNG thêm sự kiện, tên, năm, con số, địa danh mới; không mâu thuẫn lời kể. Câu nói nổi tiếng có thật thì dùng đúng nguyên văn,
  nhưng KHÔNG lặp lại câu đã có sẵn trong kịch bản.
- Lời đối đáp là kịch hóa: giữ đúng tinh thần sự kiện, không gán cho nhân vật lời nói xúc phạm dân tộc/tôn giáo.
- Không chèn vào câu kêu gọi đăng ký/bình luận cuối phim.
- Cần thêm người (vd sứ giả, quân lính) thì thêm vào "newCharacters" (baseId là một trong: ${bases}).

KỊCH BẢN (mỗi câu có mã trong ngoặc vuông; câu ghi "(… nói)" là lời nhân vật đã có — có thể chèn lời đáp ngay sau):
${body}

Trả về JSON thuần:
{"notes": ["vì sao chọn các khoảnh khắc này"], "newCharacters": [{"id": "su_gia_nguyen", "name": "Sứ giả nhà Nguyên", "role": "sứ giả", "baseId": "su_than", "side": "enemy"}],
 "exchanges": [{"after": "mã câu kể", "lines": [{"characterId": "id", "to": "id", "text": "lời nói"}]}]}`;
}

export function parseDramatize(raw: string, project: MovieProject): DramaPlan {
  const json = JSON.parse(extractJsonBlock(raw).replace(/,\s*([}\]])/g, '$1'));
  const { p } = withFigures(project);
  const newCharacters = parseExtraCharacters(json?.newCharacters, p);
  const list: any[] = Array.isArray(json?.exchanges) ? json.exchanges : Array.isArray(json) ? json : [];
  const exchanges: DramaExchange[] = [];
  for (const e of list) {
    const after = typeof e?.after === 'string' ? e.after.trim().replace(/^\[|\]$/g, '') : '';
    if (!after.includes('#') || !Array.isArray(e?.lines)) continue;
    const lines: DramaLine[] = e.lines
      .filter((l: any) => l && typeof l.characterId === 'string' && typeof l.text === 'string' && l.text.trim())
      .slice(0, MAX_LINES)
      .map((l: any) => ({
        characterId: l.characterId.trim(),
        ...(typeof l.to === 'string' && l.to.trim() ? { to: l.to.trim() } : {}),
        text: l.text.trim().replace(/\s+/g, ' '),
      }));
    if (lines.length) exchanges.push({ after, lines });
  }
  const notes = Array.isArray(json?.notes) ? json.notes.filter((n: any) => typeof n === 'string').slice(0, 6) : [];
  if (exchanges.length === 0) throw new Error('AI không trả về đoạn đối đáp hợp lệ — hãy thử lại.');
  return { exchanges, newCharacters, notes };
}

const r2 = (n: number) => Number(n.toFixed(2));
const estimate = (t: string) => Math.max(1.4, Number((wordCount(t) / 2.6).toFixed(1)));
const clearVoice = (d: DialogueClip) => {
  delete d.audioUrl;
  delete d.audioHash;
  delete d.audioDuration;
  delete d.wordTimings;
};

/** Gỡ các lượt kịch hóa cũ (chạy lại kịch hóa / người dùng muốn bỏ) */
export function removeDramatization(project: MovieProject): MovieProject {
  const next: MovieProject = JSON.parse(JSON.stringify(project));
  for (const sc of next.scenes) sc.dialogues = sc.dialogues.filter((d) => !d.dramatized);
  return next;
}

/** Chèn các lượt đối đáp vào bản sao dự án */
export function applyDramatize(project: MovieProject, raw: string | DramaPlan): DramatizeResult {
  const plan = typeof raw === 'string' ? parseDramatize(raw, project) : raw;
  const base = removeDramatization(project);
  const narratorId = findNarratorId(base);
  discoverFigures(base, narratorId);
  adoptExtraCharacters(base, plan.newCharacters);
  const known = new Map(base.characters.filter((c) => c.id !== narratorId).map((c) => [c.id, c]));
  let lines = 0;
  let exchanges = 0;
  let rejected = 0;
  // Mỗi câu kể chỉ nhận 1 cuộc đối đáp; chèn từ cuối cảnh lên
  const seen = new Set<string>();
  const bySceneOrder = plan.exchanges
    .filter((e) => !seen.has(e.after) && seen.add(e.after))
    .sort((a, b) => {
      const [sa, ia] = a.after.split('#');
      const [sb, ib] = b.after.split('#');
      return sa === sb ? Number(ib) - Number(ia) : sa < sb ? -1 : 1;
    });
  const touched = new Set<string>();
  for (const ex of bySceneOrder) {
    const [sceneId, idxStr] = ex.after.split('#');
    const sc = base.scenes.find((s) => s.id === sceneId);
    if (!sc || sc.id === 'brand_outro') {
      rejected += ex.lines.length;
      continue;
    }
    const sentences = sceneSentences(base, sc.id);
    const at = sentences[Number(idxStr)];
    if (!at) {
      rejected += ex.lines.length;
      continue;
    }
    const sceneNumbers = new Set(sentences.flatMap((s) => numbersIn(s.text)));
    const existing = base.scenes.flatMap((s2) => s2.dialogues.filter((d) => !d.dramatized).flatMap((d) => splitSentences(d.text)));
    const good = ex.lines.filter((l) => {
      const ok =
        known.has(l.characterId) &&
        wordCount(l.text) <= MAX_WORDS &&
        numbersIn(l.text).every((n) => sceneNumbers.has(n)) &&
        !echoesExisting(l.text, existing);
      if (!ok) rejected++;
      return ok;
    });
    if (good.length === 0) continue;
    const host = sc.dialogues.find((d) => d.id === at.dialogueId);
    if (!host || host.voiceSource === 'recorded') {
      rejected += good.length;
      continue;
    }
    // Tách câu kể chứa câu dẫn: phần sau câu dẫn thành một lời kể mới, đặt sau cuộc đối đáp
    const pos = host.text.indexOf(at.text);
    const cut = pos >= 0 ? pos + at.text.length : host.text.length;
    const head = host.text.slice(0, cut).trim();
    const tail = host.text.slice(cut).trim();
    const order = [...sc.dialogues].sort((a, b) => a.startTime - b.startTime);
    const hostIdx = order.indexOf(host);
    const inserted: DialogueClip[] = good.map((l, k) => {
      const c = known.get(l.characterId)!;
      const to = l.to && l.to !== l.characterId && known.has(l.to) ? l.to : good.find((g) => g.characterId !== l.characterId)?.characterId;
      return {
        id: `${DRAMA_PREFIX}${sc.id}_${idxStr}_${k}`,
        characterId: c.id,
        speakerName: c.name,
        text: l.text,
        startTime: 0,
        duration: estimate(l.text),
        dramatized: true,
        ...(to ? { toCharacterId: to } : {}),
      };
    });
    const rest: DialogueClip[] = [];
    if (tail) {
      if (head !== host.text.trim()) {
        host.text = head;
        clearVoice(host);
        host.duration = estimate(head);
      }
      const next: DialogueClip = { ...host, id: `${host.id}_k${idxStr}`, text: tail, startTime: 0, duration: estimate(tail) };
      clearVoice(next);
      rest.push(next);
    }
    order.splice(hostIdx + 1, 0, ...inserted, ...rest);
    sc.dialogues = order;
    touched.add(sc.id);
    lines += inserted.length;
    exchanges++;
  }
  // Xếp lại thời điểm theo thứ tự mới (giọng thật sẽ xếp nhịp chính xác sau khi tạo giọng)
  for (const sc of base.scenes) {
    if (!touched.has(sc.id)) continue;
    let cursor = 0.2;
    for (const d of sc.dialogues) {
      d.startTime = r2(cursor);
      cursor = d.startTime + (d.audioDuration || d.duration) + (d.dramatized ? 0.45 : 0.3);
    }
    sc.duration = r2(Math.max(sc.duration, cursor + 0.3));
  }
  if (lines > 0) base.updatedAt = new Date().toISOString();
  return { project: base, lines, exchanges, rejected, notes: plan.notes };
}

/** Câu thoại do AI kịch hóa có trong dự án */
export function dramatizedCount(project: MovieProject): number {
  return project.scenes.reduce((a, s) => a + s.dialogues.filter((d) => d.dramatized).length, 0);
}
