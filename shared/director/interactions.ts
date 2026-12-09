/**
 * Tương tác giữa các nhân vật (chế độ "Nhân vật tự diễn"):
 *  - Câu kể có hành động hai người: trao đồ, giao đấu, quỳ lạy / xin hàng, đối mặt quát mắng
 *    → người làm bước tới người kia rồi diễn, người kia phản ứng (nhận đồ, đỡ đòn, nhìn xuống…).
 *  - Đối đáp: người nói hướng về người nghe (câu "!" thì chỉ tay, phe đối địch thì bước lên một bước),
 *    người nghe phản ứng theo phe và giọng điệu câu nói.
 * Thuần dữ liệu, trả về ActionClip để autoDirector gộp vào cảnh.
 */
import type { ActionClip, CharacterSide, EmotionId, HeldItemId, SceneActor } from '../types.js';

export type InteractionKind = 'give' | 'strike' | 'kneel' | 'confront';

export interface Interaction {
  kind: InteractionKind;
  /** Vị trí khớp trong câu (để chọn người làm/đối tượng) */
  at: number;
  item?: HeldItemId;
  /** Hai bên cùng đánh (giao đấu, đọ kiếm) */
  mutual?: boolean;
}

const fold = (s: string) => s.toLowerCase().normalize('NFC');

const ITEM_WORDS: { re: RegExp; item: HeldItemId }[] = [
  { re: /(thư|chiếu|sớ|biểu|hịch|văn tự|mật lệnh|lệnh bài|sắc phong)/, item: 'scroll' },
  { re: /(kiếm|gươm|bảo kiếm|đao)/, item: 'sword' },
  { re: /(cờ|soái kỳ)/, item: 'flag' },
  { re: /(sách|binh thư)/, item: 'book' },
  { re: /(giáo|thương)/, item: 'spear' },
];

const RULES: { kind: InteractionKind; re: RegExp }[] = [
  { kind: 'kneel', re: /(quỳ|phủ phục|khấu đầu|rập đầu|xin hàng|đầu hàng|ra hàng|tạ tội|xin tha|bái kiến|lạy)/ },
  { kind: 'strike', re: /(chém|đâm|đấu kiếm|đọ kiếm|giao đấu|so gươm|vung (gươm|kiếm|đao)|đánh nhau|quyết đấu)/ },
  { kind: 'give', re: /(trao|dâng|đưa|nộp|trả lại|gửi|ban)\s+(\p{L}+\s+){0,5}?(cho|tới|lên)\s/u },
  { kind: 'give', re: /(trao|dâng|nộp)\s+(lại\s+)?(ấn|kiếm|gươm|thư|chiếu|sớ|biểu|cờ|lệnh bài|bảo kiếm)/ },
  { kind: 'confront', re: /(quát|mắng|chất vấn|thách|đối mặt|trách|vạch tội|kể tội|hỏi tội|lăng mạ|khinh bỉ)/ },
];

/** Trước động từ có ý ép buộc / phủ định / giả định → hành động chưa thật sự xảy ra ("dụ ông đầu hàng", "không chịu quỳ") */
const NOT_REAL = /(không|chẳng|chưa|chịu|thà|dụ|ép|bắt|đòi|buộc|đổi lấy|hòng|mong|muốn|nếu|câu|lời)\s+(\p{L}+\s+){0,3}$/u;

/** Hành động hai người trong câu kể */
export function detectInteraction(text: string): Interaction | undefined {
  const t = fold(text);
  for (const r of RULES) {
    const m = r.re.exec(t);
    if (!m) continue;
    if (NOT_REAL.test(t.slice(Math.max(0, m.index - 40), m.index))) continue;
    let item: HeldItemId | undefined;
    if (r.kind === 'give') {
      const tail = t.slice(m.index, m.index + 60);
      item = ITEM_WORDS.find((w) => w.re.test(tail))?.item ?? 'scroll';
    }
    if (r.kind === 'strike') item = /(giáo|thương)/.test(t) ? 'spear' : 'sword';
    const mutual = r.kind === 'strike' && /(giao đấu|đấu kiếm|đọ kiếm|so gươm|đánh nhau|quyết đấu)/.test(t);
    return { kind: r.kind, at: m.index, item, ...(mutual ? { mutual } : {}) };
  }
  return undefined;
}

export interface InteractionCtx {
  sceneId: string;
  beatIndex: number;
  start: number;
  end: number;
  doer: SceneActor;
  target: SceneActor;
  /** Vị trí hiện tại của 2 người (sau các lần bước trước) */
  doerX: number;
  targetX: number;
  doerSide: CharacterSide;
  targetSide: CharacterSide;
}

const r2 = (n: number) => Number(n.toFixed(2));

/** Khoảng cách đứng khi tương tác (theo bề ngang khung) */
const GAP: Record<InteractionKind, number> = { give: 0.2, strike: 0.17, kneel: 0.2, confront: 0.24 };

/** Bước tới gần người kia (nếu đang đứng xa). Trả về clip bước + vị trí mới */
function approach(c: InteractionCtx, kind: InteractionKind, id: string): { clip?: ActionClip; x: number; arrive: number } {
  const dir = c.targetX > c.doerX ? 1 : -1;
  const want = Math.min(0.9, Math.max(0.1, c.targetX - dir * GAP[kind]));
  const dist = Math.abs(want - c.doerX);
  if (dist < 0.05 || Math.sign(want - c.doerX) !== dir) return { x: c.doerX, arrive: c.start };
  const duration = r2(Math.min(1.3, Math.max(0.6, dist / 0.35)));
  return {
    clip: {
      id,
      actorId: c.doer.id,
      animation: 'walk',
      emotion: kind === 'kneel' ? 'worried' : kind === 'give' ? 'neutral' : 'determined',
      startTime: r2(c.start),
      duration,
      moveTo: r2(want),
      lookAt: c.target.id,
    },
    x: want,
    arrive: c.start + duration,
  };
}

/** Dựng chuỗi động tác hai người cho một câu kể có tương tác */
export function stageInteraction(
  inter: Interaction,
  c: InteractionCtx
): { clips: ActionClip[]; doerX: number } {
  const id = (k: string) => `dir_int_${c.sceneId}_${c.beatIndex}_${k}`;
  const clips: ActionClip[] = [];
  const len = c.end - c.start;
  if (len < 0.8) return { clips, doerX: c.doerX };
  const mv = approach(c, inter.kind, id('mv'));
  if (mv.clip) clips.push(mv.clip);
  const t0 = Math.min(mv.arrive, c.end - 0.5);
  const rest = c.end - t0;
  const enemyTarget = c.targetSide !== c.doerSide;

  if (inter.kind === 'give') {
    const hand = Math.min(1.4, rest * 0.55);
    clips.push({ id: id('give'), actorId: c.doer.id, animation: 'give', emotion: 'neutral', holding: inter.item, startTime: r2(t0), duration: r2(hand), lookAt: c.target.id });
    // Người nhận đưa tay đón rồi cầm lấy (đồ "chuyển" sang tay người nhận)
    clips.push({ id: id('take'), actorId: c.target.id, animation: 'give', emotion: 'thinking', startTime: r2(t0 + hand * 0.55), duration: r2(hand * 0.45), lookAt: c.doer.id });
    if (rest - hand > 0.3)
      clips.push({ id: id('hold'), actorId: c.target.id, animation: 'hold', emotion: 'thinking', holding: inter.item, startTime: r2(t0 + hand), duration: r2(rest - hand), lookAt: c.doer.id });
    if (rest - hand > 0.3)
      clips.push({ id: id('after'), actorId: c.doer.id, animation: 'idle', emotion: 'neutral', startTime: r2(t0 + hand), duration: r2(rest - hand), lookAt: c.target.id });
  } else if (inter.kind === 'strike') {
    const blow = Math.min(1.6, rest);
    clips.push({ id: id('strike'), actorId: c.doer.id, animation: 'strike', emotion: 'angry', holding: inter.item, startTime: r2(t0), duration: r2(blow), lookAt: c.target.id });
    // Đối thủ: giao đấu hai chiều thì cùng vung kiếm, không thì lùi lại hoảng hốt
    const mutual = !!inter.mutual;
    clips.push({
      id: id('react'),
      actorId: c.target.id,
      animation: mutual ? 'strike' : 'shock',
      emotion: mutual ? 'angry' : 'worried',
      ...(mutual ? { holding: inter.item } : {}),
      startTime: r2(t0 + 0.2),
      duration: r2(Math.max(0.4, blow - 0.2)),
      lookAt: c.doer.id,
    });
    if (rest - blow > 0.3)
      clips.push({ id: id('after'), actorId: c.doer.id, animation: 'idle', emotion: 'determined', holding: inter.item, startTime: r2(t0 + blow), duration: r2(rest - blow), lookAt: c.target.id });
  } else if (inter.kind === 'kneel') {
    clips.push({ id: id('kneel'), actorId: c.doer.id, animation: 'kneel', emotion: enemyTarget ? 'worried' : 'neutral', startTime: r2(t0), duration: r2(rest), lookAt: c.target.id });
    clips.push({ id: id('react'), actorId: c.target.id, animation: 'idle', emotion: enemyTarget ? 'smug' : 'happy', startTime: r2(t0 + 0.3), duration: r2(Math.max(0.4, rest - 0.3)), lookAt: c.doer.id });
  } else {
    const yell = Math.min(1.8, rest);
    clips.push({ id: id('point'), actorId: c.doer.id, animation: 'point', emotion: 'angry', startTime: r2(t0), duration: r2(yell), lookAt: c.target.id });
    clips.push({ id: id('react'), actorId: c.target.id, animation: enemyTarget ? 'idle' : 'shock', emotion: enemyTarget ? 'angry' : 'worried', startTime: r2(t0 + 0.25), duration: r2(Math.max(0.4, rest - 0.25)), lookAt: c.doer.id });
    if (rest - yell > 0.3)
      clips.push({ id: id('after'), actorId: c.doer.id, animation: 'idle', emotion: 'angry', startTime: r2(t0 + yell), duration: r2(rest - yell), lookAt: c.target.id });
  }
  return { clips, doerX: mv.x };
}

/** Cảm xúc người nghe theo câu nói trực tiếp */
export function listenerReaction(line: string, sameSide: boolean): { animation: ActionClip['animation']; emotion: EmotionId } {
  const t = fold(line.trim());
  const shout = /!\s*["”»]?\s*$/.test(t);
  const question = /\?\s*["”»]?\s*$/.test(t);
  if (question) return { animation: 'think', emotion: 'thinking' };
  if (sameSide) return shout ? { animation: 'nod', emotion: 'determined' } : { animation: 'nod', emotion: 'neutral' };
  if (shout) return { animation: 'idle', emotion: /(hàng|chết|giết|tha)/.test(t) ? 'angry' : 'worried' };
  return { animation: 'idle', emotion: 'smug' };
}

/** Động tác người nói: câu "!" mở bằng chỉ tay, còn lại nói bình thường */
export function speakerGesture(line: string): ActionClip['animation'] {
  return /!\s*["”»]?\s*$/.test(line.trim()) ? 'point' : 'talk';
}
