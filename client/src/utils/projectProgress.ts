import type { MovieProject } from '@shared/types';
import { runProjectQa } from '@shared/utils/qaChecker';
import { isFrameCurrent } from '@shared/review/visualReview';
import { useStudioStore } from '../store/useStudioStore';

export type ProgressStepKey = 'script' | 'voice' | 'direct' | 'review' | 'export';

export interface ProgressStep {
  key: ProgressStepKey;
  label: string;
  done: boolean;
  /** Mô tả ngắn trạng thái, hiện trong tooltip & thẻ "Tiếp tục làm" */
  hint: string;
}

export interface ProjectProgress {
  steps: ProgressStep[];
  /** Bước chưa xong đầu tiên (hoặc "export" khi mọi bước đã xong) */
  next: ProgressStep;
  doneCount: number;
}

/** Tình trạng một dự án theo quy trình 5 bước: kịch bản → giọng → dựng → soát → xuất. */
export function getProjectProgress(project: MovieProject): ProjectProgress {
  const lines = project.scenes.flatMap((s) => s.dialogues).filter((d) => d.text.trim().length > 0);
  const voiced = lines.filter((d) => Boolean(d.audioUrl)).length;
  const directed = project.scenes.some((s) => (s.shots?.length ?? 0) > 0);
  const qa = runProjectQa(project);
  const qaErrors = qa.filter((i) => i.severity === 'error').length;

  const report = project.visualReview;
  const currentFrames = report ? report.frames.filter((f) => isFrameCurrent(project, f)) : [];
  const openHigh = currentFrames.reduce(
    (a, f) => a + f.issues.filter((i) => i.severity === 'high' && !i.applied && !i.dismissed).length,
    0
  );
  const reviewed = Boolean(report) && currentFrames.length > 0;

  let reviewHint: string;
  if (qaErrors > 0) reviewHint = `Còn ${qaErrors} lỗi QA cần sửa`;
  else if (!reviewed) reviewHint = report ? 'Phim đã sửa sau lần soát — nên soát hình lại' : 'Chưa soát hình';
  else if (openHigh > 0) reviewHint = `Còn ${openHigh} lỗi hình nặng`;
  else reviewHint = `Soát hình ${report!.overall}/10, không còn lỗi nặng`;

  const steps: ProgressStep[] = [
    {
      key: 'script',
      label: 'Kịch bản',
      done: lines.length > 0,
      hint: lines.length > 0 ? `${project.scenes.length} cảnh, ${lines.length} câu` : 'Chưa có lời kể',
    },
    {
      key: 'voice',
      label: 'Giọng đọc',
      done: lines.length > 0 && voiced === lines.length,
      hint: lines.length > 0 ? `${voiced}/${lines.length} câu có giọng` : 'Cần kịch bản trước',
    },
    {
      key: 'direct',
      label: 'Dựng',
      done: directed,
      hint: directed ? 'Đã chia góc máy' : 'Chưa chạy Đạo diễn AI',
    },
    {
      key: 'review',
      label: 'Soát lỗi',
      done: qaErrors === 0 && reviewed && openHigh === 0,
      hint: reviewHint,
    },
    { key: 'export', label: 'Xuất', done: false, hint: 'Xuất MP4, ảnh bìa, gói đăng bài' },
  ];
  const next = steps.find((s) => !s.done) ?? steps[steps.length - 1];
  return { steps, next, doneCount: steps.filter((s) => s.done).length };
}

/** Mở đúng chỗ để làm tiếp một bước của quy trình (dùng chung cho thanh trên & Trang chủ). */
export function openProgressStep(step: ProgressStep): void {
  const s = useStudioStore.getState();
  switch (step.key) {
    case 'script':
    case 'voice':
      s.setActiveTab('script');
      break;
    case 'direct':
      s.setActiveTab('studio');
      s.setDirectorModalOpen(true);
      break;
    case 'review':
      s.setActiveTab('studio');
      if (step.hint.includes('lỗi QA')) s.setQaModalOpen(true);
      else s.setVisualReviewModalOpen(true);
      break;
    case 'export':
      s.setExportModalOpen(true);
      break;
  }
}
