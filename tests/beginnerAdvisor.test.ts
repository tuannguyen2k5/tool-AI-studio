import { describe, expect, it } from 'vitest';
import type { ChannelProfile } from '../shared/types.js';
import {
  buildProfilePatchFromPlan,
  DEFAULT_BEGINNER_ANSWERS,
  recommendChannelPlan,
  toTargetPlatform,
} from '../shared/playbook/beginnerAdvisor.js';

const baseProfile: ChannelProfile = {
  channelName: 'Kênh thử',
  primaryNiche: 'history',
  targetPlatform: 'both',
  mascotCharacterId: 'mc_dan_chuyen',
  brandColor: '#f59e0b',
  defaultArtStyle: 'handdrawn',
  defaultVoice: 'vi-VN-NamMinhNeural',
  weeklyGoalVideos: 4,
  completedChecklistIds: [],
  contentQueue: [],
  notes: '',
  updatedAt: new Date().toISOString(),
};

describe('Beginner channel advisor', () => {
  it('ranks the niche the user is interested in first and explains why', () => {
    const rec = recommendChannelPlan({ interests: ['psychology'], goal: 'fast_growth' });
    expect(rec.primaryNiche).toBe('psychology');
    expect(rec.niches[0].reasons.length).toBeGreaterThan(0);
    expect(rec.niches).toHaveLength(3);
  });

  it('keeps very busy beginners on short videos only, cross-posted to at most 2 places', () => {
    const rec = recommendChannelPlan({ interests: ['story'], hoursPerWeek: 2, goal: 'income' });
    expect(rec.longPerWeek).toBe(0);
    expect(rec.platforms.every((p) => p.platform !== 'youtube_long')).toBe(true);
    expect(rec.platforms.length).toBeLessThanOrEqual(2);
    expect(rec.warnings.some((w) => w.includes('3 giờ'))).toBe(true);
  });

  it('adds a YouTube long video when goal is income and there is enough time', () => {
    const rec = recommendChannelPlan({ interests: ['finance'], goal: 'income', hoursPerWeek: 10, formatPref: 'both', audience: 'adult' });
    expect(rec.longPerWeek).toBeGreaterThanOrEqual(1);
    expect(rec.platforms.some((p) => p.platform === 'youtube_long')).toBe(true);
    expect(rec.firstVideos.some((v) => v.format === 'yt_long')).toBe(true);
  });

  it('only uses the platforms the user explicitly chose', () => {
    const rec = recommendChannelPlan({ interests: ['history'], platforms: ['facebook'], audience: 'senior' });
    expect(rec.platforms.map((p) => p.platform)).toEqual(['facebook_reels']);
    expect(rec.firstVideos.every((v) => v.format === 'fb_reel')).toBe(true);
    expect(toTargetPlatform(rec.platforms)).toBe('facebook');
  });

  it('builds a 7-day schedule, 10 first videos and milestones', () => {
    const rec = recommendChannelPlan(DEFAULT_BEGINNER_ANSWERS);
    expect(rec.schedule).toHaveLength(7);
    expect(rec.firstVideos.length).toBe(10);
    expect(new Set(rec.firstVideos.map((v) => v.title)).size).toBe(10);
    expect(rec.milestones.length).toBeGreaterThanOrEqual(3);
    const postedShorts = rec.schedule.flatMap((d) => d.tasks).filter((t) => t.includes('video ngắn')).length;
    expect(postedShorts).toBe(rec.shortsPerWeek);
  });

  it('creates a profile patch without duplicating queued ideas', () => {
    const answers = { ...DEFAULT_BEGINNER_ANSWERS, interests: ['science' as const] };
    const rec = recommendChannelPlan(answers);
    const first = buildProfilePatchFromPlan(baseProfile, rec, answers, { channelName: '  Khoa Học Bỏ Túi ' });
    expect(first.channelName).toBe('Khoa Học Bỏ Túi');
    expect(first.primaryNiche).toBe(rec.primaryNiche);
    expect(first.contentQueue).toHaveLength(10);
    expect(first.beginnerAnswers).toEqual(answers);

    const again = buildProfilePatchFromPlan({ ...baseProfile, ...first } as ChannelProfile, rec, answers);
    expect(again.contentQueue).toHaveLength(10);
    expect(again.channelName).toBeUndefined();
  });
});
