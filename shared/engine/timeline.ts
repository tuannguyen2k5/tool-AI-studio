import type { DialogueClip, MovieProject, Scene, WordTiming } from '../types.js';

export interface SceneTimeBound {
  sceneIndex: number;
  sceneId: string;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export function getSceneBounds(project: MovieProject): SceneTimeBound[] {
  const bounds: SceneTimeBound[] = [];
  let cursor = 0;
  for (let i = 0; i < project.scenes.length; i++) {
    const s = project.scenes[i];
    const dur = Math.max(0.5, s.duration || 4);
    bounds.push({
      sceneIndex: i,
      sceneId: s.id,
      startSec: cursor,
      endSec: cursor + dur,
      durationSec: dur,
    });
    cursor += dur;
  }
  return bounds;
}

export function getProjectDuration(project: MovieProject): number {
  return project.scenes.reduce((acc, s) => acc + Math.max(0.5, s.duration || 4), 0);
}

export function locateSceneAtTime(
  project: MovieProject,
  globalTimeSec: number
): { sceneIndex: number; localTimeSec: number; scene: Scene | null } {
  const bounds = getSceneBounds(project);
  if (bounds.length === 0) return { sceneIndex: 0, localTimeSec: 0, scene: null };
  const t = Math.max(0, globalTimeSec);
  for (const b of bounds) {
    if (t < b.endSec) {
      return {
        sceneIndex: b.sceneIndex,
        localTimeSec: t - b.startSec,
        scene: project.scenes[b.sceneIndex],
      };
    }
  }
  const last = bounds[bounds.length - 1];
  return {
    sceneIndex: last.sceneIndex,
    localTimeSec: last.durationSec,
    scene: project.scenes[last.sceneIndex],
  };
}

export interface SelectionState {
  kind: 'actor' | 'prop' | 'text' | 'dialogue' | 'action' | 'scene';
  id: string;
}

export function getDialogueWordTimings(dlg: DialogueClip): WordTiming[] {
  if (dlg.wordTimings && dlg.wordTimings.length > 0) return dlg.wordTimings;
  const words = dlg.text.split(/\s+/).filter(Boolean);
  const total = Math.max(0.4, dlg.audioDuration || dlg.duration || words.length / 2.4);
  const weights = words.map((wd) => 1 + wd.length * 0.12);
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let cur = 0;
  return words.map((word, i) => {
    const d = (weights[i] / sum) * total;
    const wt = { word, startSec: cur, endSec: cur + d };
    cur += d;
    return wt;
  });
}
