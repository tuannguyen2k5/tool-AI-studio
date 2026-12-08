/**
 * Biên tập viên AI: đọc lại toàn bộ lời kể như một biên tập viên phim tài liệu, chấm điểm theo tiêu chí
 * kể chuyện rồi viết lại câu chữ cho liền mạch — KHÔNG đổi sự kiện, tên, năm, con số.
 * Bảo vệ: bản viết lại bị loại nếu làm mất con số/năm của bản gốc hoặc ngắn đi quá nhiều.
 */
import type { DialogueClip, MovieProject } from '../types.js';
import { extractJsonBlock } from './promptBuilder.js';

export interface ScriptEditResult {
  project: MovieProject;
  /** Số câu thoại được viết lại */
  changed: number;
  /** Số bản viết lại bị loại vì mất dữ kiện / quá ngắn */
  rejected: number;
  /** Điểm AI chấm bản gốc (0–10), nếu có */
  score?: number;
  notes: string[];
}

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;
const numbersIn = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ''));

/** Câu thoại có thể sửa: có chữ, không phải giọng người dùng tự thu */
const editable = (d: DialogueClip) => d.text.trim().length > 0 && d.voiceSource !== 'recorded';

export function buildScriptEditorPrompt(project: MovieProject, sceneIds?: string[]): string {
  const scenes = project.scenes.filter((s) => s.id !== 'brand_outro' && (!sceneIds || sceneIds.includes(s.id)));
  const body = scenes
    .map((s, i) => {
      const lines = s.dialogues
        .filter(editable)
        .map((d) => `  [${d.id}] ${d.speakerName || d.characterId}: ${d.text}`)
        .join('\n');
      return `TRƯỜNG ĐOẠN ${i + 1} [${s.id}] "${s.title}"${s.location ? ` — địa điểm: ${s.location}` : ''}\n${lines}`;
    })
    .join('\n\n');
  const vertical = project.aspectRatio === '9:16';
  return `Bạn là biên tập viên kịch bản phim tài liệu hoạt hình cho kênh ${vertical ? 'TikTok/Shorts' : 'YouTube'} "${project.title}".
Đọc toàn bộ lời kể dưới đây như MỘT câu chuyện liền mạch, rồi biên tập lại câu chữ theo tiêu chí:
1. Liền mạch: câu đầu mỗi trường đoạn nối với trường đoạn trước (thời gian / nhân quả / đối lập). Không có chỗ nhảy ý đột ngột.
2. Nhịp câu: xen câu dài giàu chi tiết với câu rất ngắn để nhấn. Bỏ câu cụt ngủn rời rạc kiểu gạch đầu dòng; gộp các câu vụn thành đoạn kể.
3. Cụ thể & sống động: thay câu chung chung bằng chi tiết (hành động, âm thanh, cảm xúc nhân vật) — nhưng KHÔNG bịa thêm sự kiện, tên, năm, con số mới.
4. Không lặp: bỏ ý nhắc lại, từ sáo rỗng, các câu mở đầu giống nhau, "Bạn có biết" dùng quá 1 lần.
5. Giọng kể tự nhiên để đọc thành tiếng (máy đọc TTS): câu không quá 35 từ, tránh ký hiệu lạ, viết số năm bằng chữ số.
6. ${vertical ? 'Câu đầu tiên của phim phải là hook gắt trong 3 giây.' : 'Đoạn đầu phải gây tò mò ngay câu thứ nhất.'} Đoạn cuối có ý nghĩa đọng lại và lời kêu gọi ngắn.

RÀNG BUỘC CỨNG:
- GIỮ NGUYÊN mọi sự kiện, tên người, địa danh, năm, con số. Không thêm dữ kiện mới.
- GIỮ NGUYÊN id của từng câu thoại; không thêm/bớt câu thoại; mỗi câu thoại viết lại phải dài ít nhất bằng bản gốc (có thể dài hơn tới 40% nếu đoạn đang quá mỏng).
- Lời nhân vật nói trực tiếp vẫn là lời của nhân vật đó.
- Câu nào đã tốt thì để nguyên (không cần trả về).

KỊCH BẢN:
${body}

Trả về JSON thuần:
{"score": 0-10 (chấm bản gốc), "notes": ["nhận xét ngắn 1", "..."], "edits": [{"id": "id câu thoại", "text": "lời mới"}]}`;
}

export function parseScriptEdits(raw: string): { score?: number; notes: string[]; edits: { id: string; text: string }[] } {
  const json = JSON.parse(extractJsonBlock(raw).replace(/,\s*([}\]])/g, '$1'));
  const list: any[] = Array.isArray(json?.edits) ? json.edits : Array.isArray(json?.dialogues) ? json.dialogues : [];
  const edits = list
    .filter((e) => e && typeof e.id === 'string' && typeof e.text === 'string' && e.text.trim())
    .map((e) => ({ id: e.id.trim(), text: e.text.trim().replace(/\s+/g, ' ') }));
  const score = typeof json?.score === 'number' ? Math.max(0, Math.min(10, json.score)) : undefined;
  const notes = Array.isArray(json?.notes) ? json.notes.filter((n: any) => typeof n === 'string').slice(0, 8) : [];
  return { score, notes, edits };
}

/** Bản viết lại có giữ đủ dữ kiện và độ dài không. */
export function isSafeRewrite(original: string, rewritten: string): boolean {
  if (wordCount(rewritten) < wordCount(original) * 0.85) return false;
  const after = numbersIn(rewritten);
  return numbersIn(original).every((n) => after.includes(n));
}

/** Áp các bản viết lại vào bản sao của dự án; câu đổi lời thì bỏ giọng cũ và xếp lại thời lượng ước tính. */
export function applyScriptEdits(project: MovieProject, raw: string): ScriptEditResult {
  const parsed = parseScriptEdits(raw);
  const next: MovieProject = JSON.parse(JSON.stringify(project));
  let changed = 0;
  let rejected = 0;
  const byId = new Map(parsed.edits.map((e) => [e.id, e.text]));
  for (const sc of next.scenes) {
    let touched = false;
    for (const d of sc.dialogues) {
      const text = byId.get(d.id);
      if (!text || !editable(d) || text === d.text.trim()) continue;
      if (!isSafeRewrite(d.text, text)) {
        rejected++;
        continue;
      }
      d.text = text;
      delete d.audioUrl;
      delete d.audioHash;
      delete d.audioDuration;
      delete d.wordTimings;
      d.duration = Math.max(1.8, Number((wordCount(text) / 2.6).toFixed(1)));
      changed++;
      touched = true;
    }
    if (!touched) continue;
    // Xếp lại thời điểm câu theo độ dài ước tính (giọng thật sẽ xếp nhịp chính xác sau)
    let cursor = 0.2;
    for (const d of [...sc.dialogues].sort((a, b) => a.startTime - b.startTime)) {
      if (d.startTime < cursor) d.startTime = Number(cursor.toFixed(2));
      cursor = d.startTime + (d.audioDuration || d.duration) + 0.3;
    }
    sc.duration = Number(Math.max(sc.duration, cursor + 0.2).toFixed(1));
  }
  if (changed > 0) next.updatedAt = new Date().toISOString();
  return { project: next, changed, rejected, score: parsed.score, notes: parsed.notes };
}
