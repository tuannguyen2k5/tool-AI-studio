/**
 * Kiểm chứng sự kiện: AI rà từng câu có thông tin kiểm chứng được (năm, tên, con số, sự kiện),
 * chấm đúng / đáng ngờ / sai / chưa kiểm chứng được, gợi ý câu sửa & nguồn.
 * Kết quả lưu ở project.factCheck; QA cảnh báo câu sai/đáng ngờ chưa xử lý và câu đã sửa sau lần kiểm.
 */
import type { FactCheckItem, FactCheckReport, FactVerdict, MovieProject, QaIssue } from '../types.js';
import { extractJsonBlock } from '../utils/promptBuilder.js';
import { analyzeScene } from '../director/scriptAnalyzer.js';
import { beatKey } from '../director/aiShotPlan.js';

export const VERDICT_LABELS: Record<FactVerdict, string> = {
  ok: 'Đúng',
  doubtful: 'Đáng ngờ',
  wrong: 'Sai',
  unverifiable: 'Chưa kiểm chứng được',
};

export interface FactSentence {
  ref: string;
  sceneId: string;
  sceneTitle: string;
  dialogueId: string;
  text: string;
  /** Có năm / con số / tên riêng — đáng kiểm hơn */
  checkable: boolean;
}

const HAS_FACT = /\d|(năm|thế kỷ|triều|vua|tướng|trận|nhà\s+[A-ZĐ]|quân|vạn|nghìn|triệu|tỷ|phần trăm)/i;
const PROPER = /(?:^|\s)[A-ZĐÀ-Ỹ][\p{Ll}]+(?:\s+[A-ZĐÀ-Ỹ][\p{Ll}]+)+/u;

/** Tách kịch bản thành câu, đánh dấu câu có dữ kiện cần kiểm. */
export function listFactSentences(project: MovieProject): FactSentence[] {
  const out: FactSentence[] = [];
  project.scenes.forEach((scene, idx) => {
    const dramatized = new Set(scene.dialogues.filter((d) => d.dramatized).map((d) => d.id));
    for (const b of analyzeScene(scene, idx).beats) {
      // Lời đối đáp kịch hóa không phải dữ kiện để kiểm chứng
      if (dramatized.has(b.dialogueId)) continue;
      const text = b.text.replace(/^[^:]{1,30}:\s*/, '').trim();
      if (text.length < 12) continue;
      out.push({
        ref: `${scene.id}#${b.index}`,
        sceneId: scene.id,
        sceneTitle: scene.title,
        dialogueId: b.dialogueId,
        text,
        checkable: HAS_FACT.test(text) || PROPER.test(text.slice(1)),
      });
    }
  });
  return out;
}

export function buildFactCheckPrompt(project: MovieProject): string {
  const sentences = listFactSentences(project).filter((s) => s.checkable);
  const sources = (project.sources ?? [])
    .map((s) => `- ${s.title}${s.url ? ` (${s.url})` : ''}${s.snippet ? `: ${s.snippet}` : ''}`)
    .join('\n');
  return `Bạn là biên tập viên kiểm chứng sự kiện cho kênh YouTube ${project.niche === 'history' ? 'lịch sử Việt Nam' : 'kiến thức'}.
Video: "${project.title}". Hãy kiểm tra TỪNG câu dưới đây: năm tháng, tên người/địa danh, con số, quan hệ nhân quả, trích dẫn.
Dựa trên sử liệu/tài liệu đáng tin cậy (Đại Việt sử ký toàn thư, Khâm định Việt sử, sách giáo khoa, nghiên cứu học thuật…).
Không bịa nguồn. Nếu không chắc chắn, dùng "unverifiable" thay vì đoán.
${sources ? `\nNguồn tác giả đã dùng:\n${sources}\n` : ''}
Các câu cần kiểm (mã [ref]):
${sentences.map((s) => `[${s.ref}] ${s.text}`).join('\n')}

Với mỗi câu trả về:
- "ref": giữ nguyên mã
- "verdict": "ok" (đúng) | "doubtful" (đáng ngờ / nói quá / thiếu ngữ cảnh) | "wrong" (sai) | "unverifiable" (không đủ căn cứ)
- "note": giải thích ngắn ≤ 2 câu, nêu dữ kiện đúng nếu sai
- "correction": câu viết lại đúng sự thật, giữ giọng văn kể chuyện (để "" nếu verdict là ok)
- "source": tên tài liệu/nguồn để đối chiếu (để "" nếu không có)

Chỉ trả JSON thuần:
{"claims":[{"ref":"...","verdict":"ok","note":"","correction":"","source":""}]}`;
}

const VERDICTS: FactVerdict[] = ['ok', 'doubtful', 'wrong', 'unverifiable'];

export function parseFactCheck(raw: string, project: MovieProject): FactCheckReport {
  const json = JSON.parse(extractJsonBlock(raw).replace(/,\s*([}\]])/g, '$1'));
  const list: any[] = Array.isArray(json?.claims) ? json.claims : Array.isArray(json) ? json : [];
  const byRef = new Map(listFactSentences(project).map((s) => [s.ref, s]));
  const items: FactCheckItem[] = [];
  for (const c of list) {
    const s = byRef.get(String(c?.ref ?? '').trim());
    if (!s) continue;
    const verdict = VERDICTS.includes(c.verdict) ? (c.verdict as FactVerdict) : 'unverifiable';
    items.push({
      ref: s.ref,
      sceneId: s.sceneId,
      dialogueId: s.dialogueId,
      key: beatKey(s.text),
      text: s.text,
      verdict,
      note: typeof c.note === 'string' ? c.note.trim().slice(0, 400) : '',
      correction: typeof c.correction === 'string' && verdict !== 'ok' ? c.correction.trim().slice(0, 500) : '',
      source: typeof c.source === 'string' ? c.source.trim().slice(0, 200) : '',
    });
  }
  if (items.length === 0) throw new Error('AI không trả về kết quả kiểm chứng hợp lệ — hãy thử lại.');
  return { checkedAt: new Date().toISOString(), items };
}

/** Câu trong kết quả kiểm còn khớp kịch bản hiện tại không (người dùng có thể đã sửa). */
export function isFactItemCurrent(project: MovieProject, item: FactCheckItem): boolean {
  const scene = project.scenes.find((s) => s.id === item.sceneId);
  const dlg = scene?.dialogues.find((d) => d.id === item.dialogueId);
  if (!dlg) return false;
  const k = item.key;
  return dlg.text
    .split(/(?<=[.!?…;])\s+/)
    .some((part) => beatKey(part.replace(/^[^:]{1,30}:\s*/, '')) === k);
}

/** Thay câu bị sai bằng câu AI đề xuất (trong đúng câu thoại chứa nó). Trả về true nếu thay được. */
export function applyFactCorrection(project: MovieProject, item: FactCheckItem): boolean {
  if (!item.correction) return false;
  const scene = project.scenes.find((s) => s.id === item.sceneId);
  const dlg = scene?.dialogues.find((d) => d.id === item.dialogueId);
  if (!dlg || !dlg.text.includes(item.text)) return false;
  dlg.text = dlg.text.replace(item.text, item.correction);
  // Giọng cũ không còn khớp lời mới
  delete dlg.audioUrl;
  delete dlg.audioHash;
  delete dlg.audioDuration;
  delete dlg.wordTimings;
  item.resolved = true;
  return true;
}

export function factCheckQaIssues(project: MovieProject): QaIssue[] {
  const issues: QaIssue[] = [];
  const report = project.factCheck;
  const checkable = listFactSentences(project).filter((s) => s.checkable).length;
  if (!report) {
    if (checkable > 0) {
      issues.push({
        id: 'qa-factcheck-missing',
        severity: project.niche === 'history' ? 'warning' : 'info',
        code: 'FACT_UNCHECKED',
        message: `Kịch bản có ${checkable} câu chứa năm/tên/con số chưa được kiểm chứng.`,
        suggestion: 'Chạy "Kiểm chứng sự kiện" ở trang Kịch bản & Chấm điểm trước khi xuất.',
        autoFixable: false,
      });
    }
    return issues;
  }
  for (const it of report.items) {
    if (it.resolved || it.verdict === 'ok' || it.verdict === 'unverifiable') continue;
    if (!isFactItemCurrent(project, it)) continue;
    const scene = project.scenes.find((s) => s.id === it.sceneId);
    issues.push({
      id: `qa-fact-${it.ref}`,
      severity: it.verdict === 'wrong' ? 'error' : 'warning',
      sceneId: it.sceneId,
      sceneTitle: scene?.title,
      code: 'FACT_DISPUTED',
      message: `${VERDICT_LABELS[it.verdict]}: “${it.text.slice(0, 90)}${it.text.length > 90 ? '…' : ''}” — ${it.note}`,
      suggestion: it.correction ? `Sửa thành: “${it.correction}”` : 'Đối chiếu lại nguồn và sửa câu này.',
      autoFixable: false,
    });
  }
  // Câu mới / đã sửa sau lần kiểm cuối
  const checkedKeys = new Set(report.items.map((i) => i.key));
  const fresh = listFactSentences(project).filter((s) => s.checkable && !checkedKeys.has(beatKey(s.text))).length;
  if (fresh > 0) {
    issues.push({
      id: 'qa-factcheck-stale',
      severity: 'info',
      code: 'FACT_UNCHECKED',
      message: `${fresh} câu có dữ kiện được thêm/sửa sau lần kiểm chứng gần nhất.`,
      suggestion: 'Chạy lại "Kiểm chứng sự kiện" để rà các câu mới.',
      autoFixable: false,
    });
  }
  return issues;
}
