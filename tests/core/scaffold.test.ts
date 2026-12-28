import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GAME_CONFIG,
  createInitialMetaState,
  createNewRun,
  formatCareerDate,
  getEditGridSize,
  getUnlockedNiches,
} from '@core/index';

describe('Sprint 2A Architecture Scaffold', () => {
  it('defines a 5-year career horizon (60 months x 28 days)', () => {
    expect(DEFAULT_GAME_CONFIG.careerMilestoneMonths).toBe(36);
    expect(DEFAULT_GAME_CONFIG.maxCareerMonths).toBe(60);
    expect(DEFAULT_GAME_CONFIG.maxYears).toBe(5);
    expect(DEFAULT_GAME_CONFIG.daysPerMonth).toBe(28);
    expect(DEFAULT_GAME_CONFIG.minRetireMonth).toBe(12);
  });

  it('creates an initial meta state with 4 base niches and unlocks extra niches via legacy upgrades', () => {
    const meta = createInitialMetaState();
    expect(getUnlockedNiches(meta)).toEqual(['gaming', 'mukbang', 'travel', 'review']);

    const upgradedMeta = {
      ...meta,
      upgrades: {
        ...meta.upgrades,
        unlock_cooking: 1,
        unlock_podcast: 1,
      },
    };
    expect(getUnlockedNiches(upgradedMeta)).toContain('cooking');
    expect(getUnlockedNiches(upgradedMeta)).toContain('podcast');
  });

  it('scales the Block-Edit grid from 4x4 up to 7x7 based on computer tier and editing skill', () => {
    expect(getEditGridSize(0, 5)).toBe(4);
    expect(getEditGridSize(1, 5)).toBe(5);
    expect(getEditGridSize(0, 20)).toBe(5);
    expect(getEditGridSize(2, 10)).toBe(6);
    expect(getEditGridSize(3, 10)).toBe(7);
    expect(getEditGridSize(0, 75)).toBe(7);
  });

  it('initializes a Life Sim run with background, relationships, talent, and monetized=false', () => {
    const meta = createInitialMetaState();
    const run = createNewRun(meta, {
      creatorName: 'Minh Vlog',
      background: 'office_worker',
      startingNiche: 'travel',
      startingTalent: 'storytelling',
      seed: 42,
    });

    expect(run.runNumber).toBe(1);
    expect(run.currentMonth).toBe(1);
    expect(run.creator.employmentStatus).toBe('office_worker');
    expect(run.creator.finances.monthlySalary).toBeGreaterThan(0);
    expect(run.actionPointsRemaining).toBe(2);
    expect(run.creator.channel.monetizedPlatforms).toEqual({ tiktok: false, youtube: false });
    expect(run.creator.relationships.family).toBeGreaterThan(0);
    expect(run.isEnded).toBe(false);
  });

  it('formats career months across the 8-year timeline accurately', () => {
    expect(formatCareerDate(1)).toEqual({ year: 1, monthOfYear: 1, label: 'Năm 1 · Tháng 1' });
    expect(formatCareerDate(60)).toEqual({ year: 5, monthOfYear: 12, label: 'Năm 5 · Tháng 12' });
    expect(formatCareerDate(96)).toEqual({ year: 8, monthOfYear: 12, label: 'Năm 8 · Tháng 12' });
  });
});
