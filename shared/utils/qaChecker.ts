import type { AtmosphereEffect, MovieProject, QaIssue } from '../types.js';
import { pickNextDiverseBackground } from './backgroundDiversifier.js';
import { factCheckQaIssues } from '../factcheck/factCheck.js';
import { isSameLocation } from './location.js';
import { groupScenesByLocation, weakLocations } from '../director/locationBible.js';
import { visualReviewQaIssues } from '../review/visualReview.js';
import { applyMotionFixes, motionQaIssues } from '../review/motionCheck.js';

export function runProjectQa(project: MovieProject): QaIssue[] {
  const issues: QaIssue[] = [];

  if (!project.sources || project.sources.length === 0) {
    issues.push({
      id: 'qa-missing-sources',
      severity: 'info',
      code: 'MISSING_SOURCES',
      message: 'Phim chưa có nguồn tham khảo trong mục Ghi chú / Nguồn.',
      suggestion: 'Nên lưu ít nhất 1 nguồn tra cứu để tăng độ tin cậy và tránh lỗi Reused Content.',
      autoFixable: false,
    });
  }

  issues.push(...factCheckQaIssues(project));
  issues.push(...visualReviewQaIssues(project));
  issues.push(...motionQaIssues(project));

  // Ký tự Hán/Nhật/Hàn lẫn vào lời Việt (AI đôi khi viết "bất滅" thay vì "bất diệt") — hiện ô vuông & giọng đọc sai
  if ((project.language ?? 'vi') === 'vi') {
    const FOREIGN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
    for (const sc of project.scenes) {
      const bad = [...sc.dialogues.map((d) => d.text), ...sc.texts.map((t) => t.text)].filter((t) => FOREIGN.test(t));
      if (bad.length === 0) continue;
      issues.push({
        id: `qa-foreign-${sc.id}`,
        severity: 'warning',
        sceneId: sc.id,
        sceneTitle: sc.title,
        code: 'FOREIGN_CHARS',
        message: `Có ký tự lạ (chữ Hán/Nhật/Hàn) trong lời hoặc chữ trên hình: “${bad[0].slice(0, 60)}${bad[0].length > 60 ? '…' : ''}”`,
        suggestion: 'Sửa lại bằng chữ Việt — ký tự lạ hiện thành ô vuông và giọng đọc đọc sai.',
        autoFixable: false,
      });
    }
  }

  // Bối cảnh theo địa điểm: địa điểm chưa có bối cảnh hợp, hoặc 1 địa điểm mà mỗi trường đoạn một kiểu
  const locGroups = groupScenesByLocation(project);
  for (const loc of weakLocations(project)) {
    const first = locGroups.find((g) => g.key === loc.key)?.scenes[0];
    issues.push({
      id: `qa-locweak-${loc.key}`,
      severity: 'warning',
      sceneId: first?.id,
      sceneTitle: first?.title,
      code: 'LOCATION_WEAK_MATCH',
      message: `Địa điểm “${loc.name}” chưa có bối cảnh vẽ sẵn nào khớp — đang tạm dùng bối cảnh gần nhất.`,
      suggestion: 'Mở “Phân cảnh” → bấm “AI vẽ riêng” cho địa điểm này, hoặc tự chọn bối cảnh khác.',
      autoFixable: false,
    });
  }
  for (const g of locGroups) {
    if (new Set(g.scenes.map((s) => s.backgroundId)).size > 1) {
      issues.push({
        id: `qa-locmix-${g.key}`,
        severity: 'warning',
        sceneId: g.scenes[0].id,
        sceneTitle: g.scenes[0].title,
        code: 'LOCATION_INCONSISTENT',
        message: `Cùng địa điểm “${g.name}” nhưng ${g.scenes.length} trường đoạn đang dùng bối cảnh khác nhau.`,
        suggestion: 'Mở “Phân cảnh” và chọn một bối cảnh cho cả địa điểm để người xem không bị lạc.',
        autoFixable: false,
      });
    }
  }

  for (let sIdx = 0; sIdx < project.scenes.length; sIdx++) {
    const scene = project.scenes[sIdx];
    for (const d of scene.dialogues) {
      if (d.voiceSource === 'recorded' && d.recordedText !== undefined && d.recordedText.trim() !== d.text.trim()) {
        issues.push({
          id: `qa-voicestale-${scene.id}-${d.id}`,
          severity: 'warning',
          sceneId: scene.id,
          sceneTitle: scene.title,
          code: 'VOICE_STALE',
          message: `Câu thoại đã sửa sau khi bạn thu giọng: “${d.text.slice(0, 60)}…”`,
          suggestion: 'Thu lại giọng cho câu này (Studio → chọn khối lời thoại → Thu lại).',
          autoFixable: false,
        });
      }
    }
    const prevScene = sIdx > 0 ? project.scenes[sIdx - 1] : null;
    if (prevScene && prevScene.backgroundId === scene.backgroundId && !(prevScene.location && scene.location && isSameLocation(prevScene, scene))) {
      // Hai địa điểm khác nhau nhưng cùng khớp một bối cảnh vẽ sẵn (vd 2 trận địa): đổi bừa sẽ sai địa điểm → gợi ý AI vẽ riêng
      const located = Boolean(prevScene.location && scene.location);
      issues.push({
        id: `qa-repeatbg-${scene.id}`,
        severity: located ? 'info' : 'warning',
        sceneId: scene.id,
        sceneTitle: scene.title,
        code: 'REPETITIVE_BACKGROUND',
        message: located
          ? `“${scene.location}” và “${prevScene.location}” là hai nơi khác nhau nhưng đang dùng chung một bối cảnh vẽ sẵn.`
          : `Cảnh "${scene.title}" dùng trùng bối cảnh với cảnh liền trước ("${prevScene.title}").`,
        suggestion: located
          ? 'Mở “Phân cảnh” → “AI vẽ riêng” cho một trong hai địa điểm để người xem thấy đã đổi nơi.'
          : 'Đổi sang bối cảnh phù hợp khác để mỗi timeframe có sự mới mẻ.',
        autoFixable: !located,
      });
    }

    // 1. Empty scene
    if (scene.dialogues.length === 0 && scene.texts.length === 0 && scene.props.length === 0) {
      issues.push({
        id: `qa-empty-${scene.id}`,
        severity: 'warning',
        sceneId: scene.id,
        sceneTitle: scene.title,
        code: 'EMPTY_SCENE',
        message: `Cảnh "${scene.title}" chưa có lời thoại, chữ hoặc đồ vật minh họa.`,
        suggestion: 'Thêm câu thuyết minh hoặc đạo cụ để tránh khung hình trống.',
        autoFixable: false,
      });
    }

    // 2. Dialogue overflow
    for (const dlg of scene.dialogues) {
      const actualDur = dlg.audioDuration || dlg.duration || 2.5;
      if (dlg.startTime + actualDur > scene.duration + 0.15) {
        issues.push({
          id: `qa-overflow-${scene.id}-${dlg.id}`,
          severity: 'error',
          sceneId: scene.id,
          sceneTitle: scene.title,
          code: 'DIALOGUE_OVERFLOW',
          message: `Thoại "${dlg.text.slice(0, 35)}..." kết thúc ở ${(dlg.startTime + actualDur).toFixed(1)}s, vượt quá độ dài cảnh (${scene.duration.toFixed(1)}s).`,
          suggestion: 'Kéo giãn thời lượng cảnh khớp với giọng đọc TTS.',
          autoFixable: true,
        });
      }

      if (!dlg.audioUrl && dlg.text.trim().length > 0) {
        issues.push({
          id: `qa-noaudio-${scene.id}-${dlg.id}`,
          severity: 'warning',
          sceneId: scene.id,
          sceneTitle: scene.title,
          code: 'MISSING_AUDIO',
          message: `Cảnh "${scene.title}" có lời thoại chưa tạo audio giọng đọc.`,
          suggestion: 'Bấm "Giọng & nhịp" để tạo toàn bộ giọng đọc TTS.',
          autoFixable: false,
        });
      }
    }

    // 3. Overlapping actors
    for (let i = 0; i < scene.actors.length; i++) {
      for (let j = i + 1; j < scene.actors.length; j++) {
        const a = scene.actors[i];
        const b = scene.actors[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < 0.14) {
          issues.push({
            id: `qa-overlap-${scene.id}-${a.id}-${b.id}`,
            severity: 'warning',
            sceneId: scene.id,
            sceneTitle: scene.title,
            code: 'ACTOR_OVERLAP',
            message: `2 nhân vật trong cảnh "${scene.title}" đứng quá sát nhau (dễ che khuất).`,
            suggestion: 'Tự động giãn khoảng cách 2 nhân vật sang trái/phải.',
            autoFixable: true,
          });
        }
      }
    }

    // 4. Text clipping in 9:16
    if (project.aspectRatio === '9:16') {
      for (const tc of scene.texts) {
        if (tc.x < 0.18 || tc.x > 0.82) {
          issues.push({
            id: `qa-clip916-${scene.id}-${tc.id}`,
            severity: 'warning',
            sceneId: scene.id,
            sceneTitle: scene.title,
            code: 'TEXT_CLIPPING_9_16',
            message: `Thẻ chữ "${tc.text.slice(0, 20)}" đặt sát mép ngang trong khung dọc 9:16.`,
            suggestion: 'Đưa thẻ chữ về giữa (x = 0.5) để không bị cắt trên TikTok/Shorts.',
            autoFixable: true,
          });
        }
      }
    }

    // 5. Long static scene (> 9s without prop/text/action changes)
    if (
      scene.duration > 9 &&
      scene.props.length === 0 &&
      scene.texts.length === 0 &&
      scene.actions.length <= 1
    ) {
      issues.push({
        id: `qa-static-${scene.id}`,
        severity: 'info',
        sceneId: scene.id,
        sceneTitle: scene.title,
        code: 'STATIC_LONG_SCENE',
        message: `Cảnh "${scene.title}" dài ${scene.duration.toFixed(1)}s nhưng ít điểm nhấn hình ảnh.`,
        suggestion: 'Thêm hiệu ứng zoom camera nhẹ hoặc chèn đạo cụ/chữ nhấn mạnh để giữ chân người xem.',
        autoFixable: true,
      });
    }
  }

  return issues;
}

export function autoFixProjectQa(project: MovieProject, onlyIssueId?: string): MovieProject {
  const cloned: MovieProject = JSON.parse(JSON.stringify(project));
  const issues = runProjectQa(cloned).filter((i) => i.autoFixable && (!onlyIssueId || i.id === onlyIssueId));
  const motionIds: string[] = [];

  for (const issue of issues) {
    const scene = cloned.scenes.find((s) => s.id === issue.sceneId);
    if (!scene) continue;

    if (issue.code === 'MOTION_ISSUE') {
      motionIds.push(issue.id.replace(/^qa-motion-/, ''));
    } else if (issue.code === 'DIALOGUE_OVERFLOW') {
      let maxEnd = scene.duration;
      for (const d of scene.dialogues) {
        const end = d.startTime + (d.audioDuration || d.duration || 2.5) + 0.35;
        if (end > maxEnd) maxEnd = end;
      }
      scene.duration = Number(maxEnd.toFixed(2));
    } else if (issue.code === 'ACTOR_OVERLAP' && scene.actors.length >= 2) {
      const count = scene.actors.length;
      scene.actors.forEach((act, idx) => {
        act.x = Number((0.25 + (idx / Math.max(1, count - 1)) * 0.5).toFixed(2));
      });
    } else if (issue.code === 'TEXT_CLIPPING_9_16') {
      for (const tc of scene.texts) {
        if (tc.x < 0.18 || tc.x > 0.82) tc.x = 0.5;
      }
    } else if (issue.code === 'STATIC_LONG_SCENE') {
      scene.camera = {
        startZoom: 1.0,
        endZoom: 1.08,
        panX: 0,
        panY: -0.02,
      };
    } else if (issue.code === 'REPETITIVE_BACKGROUND') {
      const sIdx = cloned.scenes.findIndex((s) => s.id === scene.id);
      const prevBg = sIdx > 0 ? cloned.scenes[sIdx - 1].backgroundId : '';
      const nextBg = sIdx >= 0 && sIdx + 1 < cloned.scenes.length ? cloned.scenes[sIdx + 1].backgroundId : '';
      const hint = `${scene.title} ${scene.dialogues.map((d) => d.text).join(' ')}`;
      scene.backgroundId = pickNextDiverseBackground(cloned.niche, [prevBg, nextBg], hint, sIdx);
      if (!scene.atmosphere || scene.atmosphere === 'none') {
        const atmoPool: AtmosphereEffect[] = ['sunbeams', 'bokeh', 'sparkles', 'none'];
        scene.atmosphere = atmoPool[Math.max(0, sIdx) % atmoPool.length];
      }
    }
  }

  // Lỗi chuyển động: sửa sau cùng (sau khi thời lượng cảnh đã chốt)
  const result = motionIds.length > 0 ? applyMotionFixes(cloned, motionIds).project : cloned;
  result.updatedAt = new Date().toISOString();
  return result;
}
