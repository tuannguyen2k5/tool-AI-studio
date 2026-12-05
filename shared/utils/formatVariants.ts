/**
 * Tạo bản khổ hình còn lại (16:9 ⇄ 9:16) của cùng một phim để xuất 1 lần ra 2 video:
 * căn lại vị trí, dựng lại góc máy bằng Đạo diễn (góc máy phụ thuộc khổ hình),
 * chọn phụ đề hợp khổ dọc và gắn lại brand kit (màn kết bố cục theo khổ).
 */
import type { AspectRatio, MovieProject } from '../types.js';
import { autoReframeProjectForAspect } from './channelEvaluator.js';
import { directProject, stripDirectionKeepPrefs } from '../director/autoDirector.js';
import { applyBrandKit } from '../brand/brandKit.js';

export function otherAspect(a: AspectRatio): AspectRatio {
  return a === '9:16' ? '16:9' : '9:16';
}

export function buildAspectVariant(project: MovieProject, target: AspectRatio): MovieProject {
  if (project.aspectRatio === target) return project;
  // Bỏ phần Đạo diễn trước khi căn lại (giữ nhớ mục người dùng đã sửa/xóa) rồi dựng lại theo khổ mới
  const base = project.director?.enabled ? stripDirectionKeepPrefs(project) : project;
  let next = autoReframeProjectForAspect(base, target);
  if (target === '9:16') {
    next.showSubtitles = true;
    if (!next.captionStyle || next.captionStyle === 'classic') next.captionStyle = 'bounce';
  } else if (next.captionStyle === 'bounce') {
    next.captionStyle = 'karaoke';
  }
  if (project.director?.enabled) {
    next = directProject(next, { intensity: project.director.intensity, autoCaptionStyle: false }).project;
  } else {
    for (const s of next.scenes) delete s.shots;
  }
  if (next.brand) next = applyBrandKit(next, next.brand);
  return next;
}
