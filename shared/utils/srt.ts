import type { MovieProject } from '../types.js';
import { getSceneBounds } from '../engine/timeline.js';

function formatSrtTime(sec: number): string {
  const totalMs = Math.round(Math.max(0, sec) * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(hours)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

function wrapSubtitleLine(text: string, maxChars: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`;
    if (candidate.length <= maxChars) {
      line = candidate;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines.join('\n');
}

export function generateSrt(project: MovieProject): string {
  const bounds = getSceneBounds(project);
  const maxChars = project.aspectRatio === '9:16' ? 24 : 42;
  const entries: string[] = [];
  let index = 1;

  for (let i = 0; i < project.scenes.length; i++) {
    const scene = project.scenes[i];
    const sb = bounds[i];
    if (!sb) continue;

    const sortedDialogues = [...scene.dialogues].sort((a, b) => a.startTime - b.startTime);
    for (const dlg of sortedDialogues) {
      const start = sb.startSec + Math.max(0, dlg.startTime);
      const dur = Math.max(0.5, dlg.audioDuration || dlg.duration || 2.5);
      const end = Math.min(sb.endSec, start + dur);
      if (end <= start) continue;

      const label =
        dlg.speakerName && dlg.characterId !== 'narrator'
          ? `${dlg.speakerName}: ${dlg.text}`
          : dlg.text;
      const wrapped = wrapSubtitleLine(label, maxChars);
      if (!wrapped) continue;

      entries.push(`${index}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${wrapped}`);
      index++;
    }
  }

  return entries.join('\n\n') + (entries.length ? '\n' : '');
}
