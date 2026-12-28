import { describe, expect, it } from 'vitest';
import {
  commitRunToMeta,
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  gameEngine,
  getEditGridSize,
  getMetaUpgradeCost,
  getRecommendedNiches,
  getUnlockedNiches,
  purchaseMetaUpgrade,
} from '../../index';

describe('Roguelite Legacy System, Niche Unlocks & Core Facade (GAMEPLAY-05)', () => {
  it('awards at least 5 Legacy Points on early failure and awards completion bonuses on Year 5 / Year 8 endings', () => {
    const meta = createInitialMetaState();
    const earlyFailRun = createNewRun(meta, {
      creatorName: 'Thua Sớm',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 1,
    });

    // Force immediate bankruptcy at Month 1
    const endedEarly = dispatchAction(
      {
        ...earlyFailRun,
        creator: {
          ...earlyFailRun.creator,
          finances: { ...earlyFailRun.creator.finances, cash: -450, debtLimit: 500 },
        },
      },
      { type: 'END_MONTH' },
    );
    expect(endedEarly.ok).toBe(true);
    if (!endedEarly.ok) return;
    expect(endedEarly.state.summary?.legacyBreakdown.totalAwarded).toBeGreaterThanOrEqual(5);

    // Year 8 completion awards higher completion bonus than Year 5 early retirement
    const year5Retire = dispatchAction(
      { ...earlyFailRun, currentMonth: 60 },
      { type: 'RETIRE_RUN' },
    );
    const year8Complete = dispatchAction(
      {
        ...earlyFailRun,
        currentMonth: 96,
        creator: {
          ...earlyFailRun.creator,
          finances: { ...earlyFailRun.creator.finances, cash: 5_000 },
        },
      },
      { type: 'END_MONTH' },
    );
    expect(year5Retire.ok && year8Complete.ok).toBe(true);
    if (!year5Retire.ok || !year8Complete.ok) return;
    expect(year5Retire.state.summary!.legacyBreakdown.completionBonus).toBe(15);
    expect(year8Complete.state.summary!.legacyBreakdown.completionBonus).toBe(30);
    expect(year8Complete.state.summary!.legacyBreakdown.totalAwarded).toBeGreaterThan(
      year5Retire.state.summary!.legacyBreakdown.totalAwarded,
    );

    // commitRunToMeta is idempotent
    const committedOnce = commitRunToMeta(meta, endedEarly.state);
    const committedTwice = commitRunToMeta(committedOnce, endedEarly.state);
    expect(committedOnce.totalRunsCompleted).toBe(1);
    expect(committedOnce.legacyPointsBalance).toBeGreaterThanOrEqual(5);
    expect(committedTwice).toEqual(committedOnce);
  });

  it('purchases Legacy Tree upgrades, enforces max levels, unlocks new niches, and carries bonuses into Run 2', () => {
    let meta = {
      ...createInitialMetaState(),
      legacyPointsBalance: 60,
      totalLegacyPointsEarned: 60,
      totalRunsCompleted: 1,
    };

    // Insufficient points check
    const brokePurchase = purchaseMetaUpgrade(
      { ...meta, legacyPointsBalance: 1 },
      'unlock_cooking',
    );
    expect(brokePurchase.ok).toBe(false);
    expect(brokePurchase.errorCode).toBe('INSUFFICIENT_LEGACY_POINTS');

    // Unlock Cooking (maxLevel 1)
    const cookingCost = getMetaUpgradeCost(meta, 'unlock_cooking');
    const unlockRes = purchaseMetaUpgrade(meta, 'unlock_cooking');
    expect(unlockRes.ok).toBe(true);
    meta = unlockRes.metaState;
    expect(meta.legacyPointsBalance).toBe(60 - cookingCost);
    expect(getUnlockedNiches(meta)).toContain('cooking');

    // Buying Cooking again hits MAX_LEVEL_REACHED
    const duplicateUnlock = purchaseMetaUpgrade(meta, 'unlock_cooking');
    expect(duplicateUnlock.ok).toBe(false);
    expect(duplicateUnlock.errorCode).toBe('MAX_LEVEL_REACHED');

    // Buy starter bonuses: starting_cash, innate_editing, starter_gear (level 2 -> camera + computer Tier 1!), debt_cushion
    for (const id of [
      'starting_cash',
      'innate_editing',
      'starter_gear',
      'starter_gear',
      'debt_cushion',
    ] as const) {
      const res = purchaseMetaUpgrade(meta, id);
      expect(res.ok).toBe(true);
      meta = res.metaState;
    }

    const run2 = createNewRun(meta, {
      creatorName: 'Kiếp 2 Đầu Bếp',
      background: 'freelancer',
      startingNiche: 'cooking',
      startingTalent: 'cozy_chill',
      seed: 202,
    });

    expect(run2.runNumber).toBe(2);
    expect(run2.creator.startingNiche).toBe('cooking');
    expect(run2.creator.nicheMastery.cooking).toBe(10);
    expect(run2.creator.finances.cash).toBe(800 + 300);
    expect(run2.creator.finances.debtLimit).toBe(500 + 250);
    expect(run2.creator.skills.editing).toBe(10);
    expect(run2.creator.equipment.camera).toBe(1);
    expect(run2.creator.equipment.computer).toBe(1);
    // Computer tier 1 immediately expands Block-Edit grid to 5x5 in Sprint 2A!
    expect(getEditGridSize(run2.creator.equipment.computer, run2.creator.skills.editing)).toBe(5);
    expect(getRecommendedNiches(run2)).toContain('cooking');
    expect(typeof gameEngine.dispatchAction).toBe('function');
  });
});
