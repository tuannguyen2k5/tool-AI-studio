import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import { autoFixProjectQa, runProjectQa } from '../shared/utils/qaChecker.js';

describe('QA Checker & Auto-Fix', () => {
  it('detects dialogue overflow and overlapping actors and fixes them automatically', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    proj.scenes[0].duration = 1.5; // smaller than dialogue (4.1s)
    proj.scenes[0].actors.push({
      id: 'overlap_actor',
      characterId: 'nong_dan',
      x: proj.scenes[0].actors[0].x + 0.02,
      y: proj.scenes[0].actors[0].y,
      scale: 1,
      flipX: false,
      emotion: 'neutral',
      animation: 'idle',
    });

    const issues = runProjectQa(proj);
    expect(issues.some((i) => i.code === 'DIALOGUE_OVERFLOW')).toBe(true);
    expect(issues.some((i) => i.code === 'ACTOR_OVERLAP')).toBe(true);

    const fixed = autoFixProjectQa(proj);
    const after = runProjectQa(fixed);
    expect(after.some((i) => i.code === 'DIALOGUE_OVERFLOW')).toBe(false);
    expect(after.some((i) => i.code === 'ACTOR_OVERLAP')).toBe(false);
  });
});
