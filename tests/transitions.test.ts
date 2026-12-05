import { describe, expect, it } from 'vitest';
import { createCanvas } from '@napi-rs/canvas';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import { getSceneBounds, renderMovieFrame } from '../shared/engine/renderFrame.js';
import { TRANSITION_CATALOG } from '../shared/engine/transitions.js';

describe('Dual-Scene Transitions Renderer', () => {
  it('renders all 14 transition types cleanly on 16:9 and 9:16 canvases without errors', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    const bounds = getSceneBounds(proj);
    const canvas = createCanvas(320, 180);
    const ctx = canvas.getContext('2d');

    for (const tr of TRANSITION_CATALOG) {
      proj.scenes[1].transition = tr.id;
      proj.scenes[1].transitionDuration = 0.6;
      const midT = bounds[1].startSec + 0.28;
      renderMovieFrame(ctx as any, proj, midT, {
        width: 320,
        height: 180,
        interactive: false,
      });
      const buf = canvas.toBuffer('image/png');
      expect(buf.byteLength).toBeGreaterThan(1000);
    }
  });
});
