/**
 * Xếp nhịp giọng kể sau khi đã có giọng đọc thật: dồn các câu sát nhau theo nhịp nói tự nhiên,
 * bỏ khoảng chết giữa câu và giữa cảnh. Tính cả khoảng lặng có sẵn trong file giọng
 * (lấy từ thời điểm từ đầu / từ cuối), nên khoảng nghỉ nghe được đúng bằng mức đặt ra.
 *
 * Giữa 2 cảnh: cảnh trước dừng SCENE_TAIL sau từ cuối, cảnh sau bắt đầu nói SCENE_LEAD sau khi vào —
 * lúc đó hiệu ứng chuyển cảnh vẫn đang chạy, nên giọng vào trước khi hình đổi hẳn (kiểu J-cut của phim).
 */
import type { DialogueClip, MovieProject, Scene } from '../types.js';

export const PACING = {
  /** Nghỉ giữa 2 câu cùng người nói */
  sameSpeakerGap: 0.3,
  /** Nghỉ khi đổi người nói */
  speakerChangeGap: 0.5,
  /** Lặng trước câu nói trực tiếp đanh thép (kết thúc bằng "!") của nhân vật khác */
  dramaticGap: 0.8,
  /** Từ khi vào cảnh tới lúc bắt đầu nói */
  sceneLead: 0.22,
  /** Sau từ cuối tới hết cảnh */
  sceneTail: 0.38,
  /** Cảnh mở bằng tối dần (nhảy thời gian / sang chương): cho người xem một nhịp thở */
  fadeBlackLead: 0.55,
  minScene: 2.5,
};

const BRAND_OUTRO_ID = 'brand_outro';

function speechBounds(d: DialogueClip): { lead: number; tail: number; len: number } {
  const len = d.audioDuration || d.duration;
  const wt = d.wordTimings;
  if (!wt || wt.length === 0) return { lead: 0, tail: 0, len };
  const lead = Math.max(0, Math.min(len * 0.5, wt[0].startSec));
  const tail = Math.max(0, Math.min(len * 0.5, len - wt[wt.length - 1].endSec));
  return { lead, tail, len };
}

const r2 = (n: number) => Number(n.toFixed(2));

/** Xếp nhịp 1 cảnh. Trả về true nếu cảnh được xếp lại (mọi câu đã có giọng). */
export function paceScene(scene: Scene): boolean {
  if (scene.id === BRAND_OUTRO_ID) return false;
  const spoken = scene.dialogues.filter((d) => d.text.trim());
  if (spoken.length === 0 || spoken.some((d) => !d.audioDuration)) return false;
  const ordered = [...spoken].sort((a, b) => a.startTime - b.startTime);

  let cursor = scene.transition === 'fade-black' ? PACING.fadeBlackLead : PACING.sceneLead; // lúc bắt đầu nghe thấy tiếng
  let prev: DialogueClip | undefined;
  let lastSpeechEnd = 0;
  for (const d of ordered) {
    const b = speechBounds(d);
    if (prev) {
      const gap =
        prev.characterId === d.characterId
          ? PACING.sameSpeakerGap
          : /!\s*["”»]?\s*$/.test(d.text.trim())
            ? PACING.dramaticGap
            : PACING.speakerChangeGap;
      cursor = lastSpeechEnd + gap;
    }
    d.startTime = r2(Math.max(0, cursor - b.lead));
    d.duration = r2(b.len);
    lastSpeechEnd = d.startTime + b.len - b.tail;
    prev = d;
  }

  // Không cắt vào chữ / động tác / đạo cụ người dùng tự đặt (id không bắt đầu bằng dir_)
  const manual = [...scene.texts, ...scene.actions, ...scene.props].filter((x) => !x.id.startsWith('dir_'));
  const manualEnd = manual.length ? Math.max(...manual.map((x) => x.startTime + x.duration)) : 0;
  const voiceEnd = Math.max(...ordered.map((d) => d.startTime + d.duration));
  const target = r2(Math.max(PACING.minScene, lastSpeechEnd + PACING.sceneTail, manualEnd, voiceEnd - 0.05));
  scene.duration = target;
  // KHÔNG dời mục của Đạo diễn (id dir_): Đạo diễn sẽ dựng lại theo nhịp mới. Dời chúng làm Đạo diễn
  // tưởng người dùng tự sửa và giữ lại bản cũ → chữ chồng chữ. Mục vượt cuối cảnh đơn giản là không hiện.
  return true;
}

/** Xếp nhịp cả phim. Trả về số cảnh được xếp lại. */
export function paceProject(project: MovieProject): number {
  let n = 0;
  for (const sc of project.scenes) if (paceScene(sc)) n++;
  return n;
}
