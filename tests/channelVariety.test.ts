import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects';
import { analyzeChannelVariety, compareFingerprints, fingerprintProject } from '../shared/playbook/channelVariety';
import type { MovieProject } from '../shared/types';

const clone = (p: MovieProject, id: string, at: string): MovieProject => ({ ...JSON.parse(JSON.stringify(p)), id, updatedAt: at });

describe('channelVariety', () => {
  const base = DEMO_PROJECTS[0];

  it('video giống hệt bị cảnh báo gần trùng, điểm thấp', () => {
    const others = [clone(base, 'a', '2026-01-03'), clone(base, 'b', '2026-01-02'), clone(base, 'c', '2026-01-01')];
    const r = analyzeChannelVariety(clone(base, 'me', '2026-02-01'), others);
    expect(r.compared).toBe(3);
    expect(r.mostSimilar[0].similarity).toBeGreaterThanOrEqual(90);
    expect(r.issues.map((i) => i.code)).toContain('NEAR_DUPLICATE');
    expect(r.score).toBeLessThan(50);
  });

  it('bỏ qua bản Shorts của chính video và video khác ngách', () => {
    const short = clone(base, 'me-short1', '2026-01-03');
    const other = { ...clone(base, 'x', '2026-01-02'), niche: 'finance' as const };
    const r = analyzeChannelVariety(clone(base, 'me', '2026-02-01'), [short, other as MovieProject]);
    expect(r.compared).toBe(0);
    expect(r.score).toBe(100);
  });

  it('video khác hẳn ít giống hơn bản sao', () => {
    const me = fingerprintProject(base);
    const diff = DEMO_PROJECTS.find((p) => p.id !== base.id)!;
    expect(compareFingerprints(me, fingerprintProject(diff)).similarity).toBeLessThan(
      compareFingerprints(me, fingerprintProject(clone(base, 'z', ''))).similarity
    );
  });
});
