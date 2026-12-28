import { describe, expect, it } from 'vitest';
import type { CreatorState, RunState } from '@game-types/index';
import {
  createInitialMetaState,
  createNewRun,
  dispatchAction,
} from '@core/index';

function assertCreatorInvariants(state: RunState): void {
  const { creator } = state;
  const finiteFields: ReadonlyArray<[string, number]> = [
    ['currentMonth', state.currentMonth],
    ['actionPointsRemaining', state.actionPointsRemaining],
    ['energy', creator.vitals.energy],
    ['health', creator.vitals.health],
    ['stress', creator.vitals.stress],
    ['cash', creator.finances.cash],
    ['monthlySalary', creator.finances.monthlySalary],
    ['monthlyUpkeep', creator.finances.monthlyUpkeep],
    ['debtLimit', creator.finances.debtLimit],
    ['totalRevenue', creator.finances.totalRevenue],
    ['familyLoansUsed', creator.finances.familyLoansUsed],
    ['family', creator.relationships.family],
    ['friends', creator.relationships.friends],
    ['partner_collab', creator.relationships.partner_collab],
    ['editing', creator.skills.editing],
    ['charisma', creator.skills.charisma],
    ['algorithmSeo', creator.skills.algorithmSeo],
    ['resilience', creator.skills.resilience],
    ['tiktokSubs', creator.channel.subscribersByPlatform.tiktok],
    ['youtubeSubs', creator.channel.subscribersByPlatform.youtube],
    ['totalSubscribers', creator.channel.totalSubscribers],
    ['peakSubscribers', creator.channel.peakSubscribers],
    ['coreFans', creator.channel.coreFans],
    ['totalViews', creator.channel.totalViews],
    ['algorithmTrust', creator.channel.algorithmTrust],
    ['brandReputation', creator.channel.brandReputation],
    ['evergreenBacklogPower', creator.channel.evergreenBacklogPower],
  ];

  for (const [label, value] of finiteFields) {
    expect(Number.isFinite(value), `${label} must be finite`).toBe(true);
    expect(Number.isNaN(value), `${label} must not be NaN`).toBe(false);
  }

  // Non-negative bounds
  expect(state.actionPointsRemaining).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.energy).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.energy).toBeLessThanOrEqual(100);
  expect(creator.vitals.health).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.health).toBeLessThanOrEqual(100);
  expect(creator.vitals.stress).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.stress).toBeLessThanOrEqual(100);

  expect(creator.finances.monthlySalary).toBeGreaterThanOrEqual(0);
  expect(creator.finances.monthlyUpkeep).toBeGreaterThanOrEqual(0);
  expect(creator.finances.totalRevenue).toBeGreaterThanOrEqual(0);
  expect(creator.finances.familyLoansUsed).toBeGreaterThanOrEqual(0);

  expect(creator.channel.subscribersByPlatform.tiktok).toBeGreaterThanOrEqual(0);
  expect(creator.channel.subscribersByPlatform.youtube).toBeGreaterThanOrEqual(0);
  expect(creator.channel.totalSubscribers).toBe(
    creator.channel.subscribersByPlatform.tiktok + creator.channel.subscribersByPlatform.youtube,
  );
  expect(creator.channel.coreFans).toBeGreaterThanOrEqual(0);
  expect(creator.channel.coreFans).toBeLessThanOrEqual(creator.channel.totalSubscribers);
  expect(creator.channel.totalViews).toBeGreaterThanOrEqual(0);
  expect(creator.channel.evergreenBacklogPower).toBeGreaterThanOrEqual(0);

  for (const [niche, mastery] of Object.entries(creator.nicheMastery)) {
    expect(Number.isFinite(mastery), `mastery.${niche} finite`).toBe(true);
    expect(mastery, `mastery.${niche} >= 0`).toBeGreaterThanOrEqual(0);
    expect(mastery, `mastery.${niche} <= 100`).toBeLessThanOrEqual(100);
  }
}

function patchCreator(state: RunState, patch: Partial<CreatorState>): RunState {
  return {
    ...state,
    creator: {
      ...state.creator,
      ...patch,
    },
  };
}

describe('QA Edge-Cases: Bankruptcy, Zero Energy, Burnout, Save/Load RNG & Stat Invariants', () => {
  it('triggers bankruptcy cleanly when cash drops below -debtLimit and blocks further actions', () => {
    const meta = createInitialMetaState();
    const base = createNewRun(meta, {
      creatorName: 'Broke Creator',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 101,
    });

    // Place cash right near debtLimit so END_MONTH upkeep pushes it past -debtLimit
    const nearBankrupt = patchCreator(base, {
      finances: {
        ...base.creator.finances,
        cash: -base.creator.finances.debtLimit + 10,
      },
    });

    // Cannot buy supplies when cash < supplyCost
    const brokeProd = dispatchAction(nearBankrupt, {
      type: 'PRODUCE_CONTENT_AUTO',
      payload: {
        platform: 'tiktok',
        primaryNiche: 'gaming',
        talentId: 'comedy',
        supplyTier: 'budget',
        scope: 'standard',
      },
    });
    expect(brokeProd.ok).toBe(false);
    if (!brokeProd.ok) {
      expect(brokeProd.errorCode).toBe('INSUFFICIENT_FUNDS');
    }

    // End month deducts upkeep -> bankruptcy
    const endRes = dispatchAction(nearBankrupt, { type: 'END_MONTH' });
    expect(endRes.ok).toBe(true);
    if (!endRes.ok) return;

    expect(endRes.state.isEnded).toBe(true);
    expect(endRes.state.summary?.endReason).toBe('bankruptcy');
    expect(endRes.state.summary?.legacyBreakdown.totalAwarded).toBeGreaterThanOrEqual(5);
    assertCreatorInvariants(endRes.state);

    // Subsequent actions must be rejected cleanly without crashing
    const afterEnd = dispatchAction(endRes.state, { type: 'END_MONTH' });
    expect(afterEnd.ok).toBe(false);
    if (!afterEnd.ok) {
      expect(afterEnd.errorCode).toBe('RUN_ALREADY_ENDED');
    }
  });

  it('handles Energy = 0 without negative vitals or NaN, and applies exhaustion health penalty', () => {
    const meta = createInitialMetaState();
    const base = createNewRun(meta, {
      creatorName: 'Exhausted Creator',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 202,
    });

    const zeroEnergy = patchCreator(base, {
      vitals: { energy: 0, health: 50, stress: 20 },
    });

    const prodRes = dispatchAction(zeroEnergy, {
      type: 'PRODUCE_CONTENT_AUTO',
      payload: {
        platform: 'tiktok',
        primaryNiche: 'gaming',
        talentId: 'comedy',
        supplyTier: 'budget',
        scope: 'standard',
      },
    });
    expect(prodRes.ok).toBe(true);
    if (!prodRes.ok) return;

    expect(prodRes.state.creator.vitals.energy).toBe(0);
    expect(prodRes.state.creator.vitals.health).toBeLessThan(50);
    assertCreatorInvariants(prodRes.state);

    // End month while energy == 0 should apply exhausted health damage before recovery
    const endRes = dispatchAction(prodRes.state, { type: 'END_MONTH' });
    expect(endRes.ok).toBe(true);
    if (!endRes.ok) return;
    expect(endRes.state.creator.vitals.energy).toBeGreaterThan(0);
    assertCreatorInvariants(endRes.state);
  });

  it('triggers burnout when Stress hits 100 on production or END_MONTH, and health_collapse when Health hits 0', () => {
    const meta = createInitialMetaState();
    const base = createNewRun(meta, {
      creatorName: 'Stressed Creator',
      background: 'office_worker',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 303,
    });

    // 1. Burnout via production
    const highStress = patchCreator(base, {
      vitals: { energy: 60, health: 80, stress: 98 },
    });
    const prodBurnout = dispatchAction(highStress, {
      type: 'PRODUCE_CONTENT_AUTO',
      payload: {
        platform: 'tiktok',
        primaryNiche: 'gaming',
        talentId: 'comedy',
        supplyTier: 'budget',
        scope: 'ambitious',
      },
    });
    expect(prodBurnout.ok).toBe(true);
    if (prodBurnout.ok) {
      expect(prodBurnout.state.isEnded).toBe(true);
      expect(prodBurnout.state.summary?.endReason).toBe('burnout');
      expect(prodBurnout.state.creator.vitals.stress).toBe(100);
      assertCreatorInvariants(prodBurnout.state);
    }

    // 2. Health collapse via END_MONTH when exhausted at Health = 1
    const dyingState = patchCreator(base, {
      vitals: { energy: 0, health: 1, stress: 10 },
    });
    const collapseRes = dispatchAction(dyingState, { type: 'END_MONTH' });
    expect(collapseRes.ok).toBe(true);
    if (collapseRes.ok) {
      expect(collapseRes.state.isEnded).toBe(true);
      expect(collapseRes.state.summary?.endReason).toBe('health_collapse');
      expect(collapseRes.state.creator.vitals.health).toBe(0);
      assertCreatorInvariants(collapseRes.state);
    }
  });

  it('preserves exact RNG determinism across JSON Save/Load serialization (mid-run and mid-production)', () => {
    const meta = createInitialMetaState();
    let liveState = createNewRun(meta, {
      creatorName: 'SaveLoad Tester',
      background: 'student',
      startingNiche: 'review',
      startingTalent: 'deep_dive',
      seed: 987654,
    });

    // Start a manual production session and serialize mid-filming
    const startRes = dispatchAction(liveState, {
      type: 'START_PRODUCTION',
      payload: {
        platform: 'youtube',
        primaryNiche: 'review',
        talentId: 'deep_dive',
        supplyTier: 'standard',
        scope: 'standard',
      },
    });
    expect(startRes.ok).toBe(true);
    if (!startRes.ok) return;
    liveState = startRes.state;

    // Simulate Save/Load via JSON.stringify -> JSON.parse (same as localStorage)
    let loadedState = JSON.parse(JSON.stringify(liveState)) as RunState;
    expect(loadedState.rngState).toBe(liveState.rngState);
    expect(loadedState.activeProduction).toEqual(liveState.activeProduction);

    // Finish filming & editing identically on both branches
    const challenge = liveState.activeProduction!.filmingChallenge;
    const filmAction =
      challenge.kind === 'timing_bar'
        ? ({
            type: 'SUBMIT_FILMING',
            payload: { kind: 'timing_bar', hitPosition: challenge.goldSpotStart },
          } as const)
        : ({
            type: 'SUBMIT_FILMING',
            payload: { kind: 'studio_incident', optionId: challenge.options[0]!.id },
          } as const);

    const f1 = dispatchAction(liveState, filmAction);
    const f2 = dispatchAction(loadedState, filmAction);
    expect(f1.ok && f2.ok).toBe(true);
    if (!f1.ok || !f2.ok) return;
    liveState = f1.state;
    loadedState = JSON.parse(JSON.stringify(f2.state)) as RunState;

    const p1 = dispatchAction(liveState, { type: 'AUTO_PACK_EDIT_GRID' });
    const p2 = dispatchAction(loadedState, { type: 'AUTO_PACK_EDIT_GRID' });
    expect(p1.ok && p2.ok).toBe(true);
    if (!p1.ok || !p2.ok) return;
    liveState = p1.state;
    loadedState = p2.state;

    const fin1 = dispatchAction(liveState, { type: 'FINISH_PRODUCTION' });
    const fin2 = dispatchAction(loadedState, { type: 'FINISH_PRODUCTION' });
    expect(fin1.ok && fin2.ok).toBe(true);
    if (!fin1.ok || !fin2.ok) return;
    liveState = fin1.state;
    loadedState = fin2.state;

    expect(loadedState).toEqual(liveState);

    // Advance 12 more months, serializing loadedState at every month boundary
    for (let m = 0; m < 12 && !liveState.isEnded; m += 1) {
      loadedState = JSON.parse(JSON.stringify(loadedState)) as RunState;

      // Resolve any pending modals identically
      while (liveState.pendingDevelopmentDraft) {
        const cardId = liveState.pendingDevelopmentDraft.choices[0]!.id;
        const r1 = dispatchAction(liveState, {
          type: 'PICK_DEVELOPMENT_CARD',
          payload: { cardId },
        });
        const r2 = dispatchAction(loadedState, {
          type: 'PICK_DEVELOPMENT_CARD',
          payload: { cardId },
        });
        expect(r1.ok && r2.ok).toBe(true);
        if (r1.ok && r2.ok) {
          liveState = r1.state;
          loadedState = r2.state;
        }
      }
      while (liveState.pendingEvent) {
        const choiceId = liveState.pendingEvent.choices[0]!.id;
        const r1 = dispatchAction(liveState, { type: 'RESOLVE_EVENT', payload: { choiceId } });
        const r2 = dispatchAction(loadedState, { type: 'RESOLVE_EVENT', payload: { choiceId } });
        expect(r1.ok && r2.ok).toBe(true);
        if (r1.ok && r2.ok) {
          liveState = r1.state;
          loadedState = r2.state;
        }
      }
      if (liveState.pendingBookingOffer) {
        const r1 = dispatchAction(liveState, {
          type: 'RESPOND_BOOKING',
          payload: { accept: true },
        });
        const r2 = dispatchAction(loadedState, {
          type: 'RESPOND_BOOKING',
          payload: { accept: true },
        });
        expect(r1.ok && r2.ok).toBe(true);
        if (r1.ok && r2.ok) {
          liveState = r1.state;
          loadedState = r2.state;
        }
      }

      if (liveState.isEnded) break;

      const e1 = dispatchAction(liveState, { type: 'END_MONTH' });
      const e2 = dispatchAction(loadedState, { type: 'END_MONTH' });
      expect(e1.ok && e2.ok).toBe(true);
      if (e1.ok && e2.ok) {
        liveState = e1.state;
        loadedState = e2.state;
      }

      expect(loadedState).toEqual(liveState);
      assertCreatorInvariants(loadedState);
    }
  });

  it('maintains finite, non-negative stat invariants across all 3 backgrounds over a 24-month stress sweep', () => {
    const meta = createInitialMetaState();
    const backgrounds = ['student', 'office_worker', 'freelancer'] as const;

    for (const [idx, background] of backgrounds.entries()) {
      let state = createNewRun(meta, {
        creatorName: `Sweep-${background}`,
        background,
        startingNiche: 'travel',
        startingTalent: 'storytelling',
        seed: 5000 + idx,
      });

      for (let month = 0; month < 24 && !state.isEnded; month += 1) {
        if (state.pendingDevelopmentDraft) {
          const res = dispatchAction(state, {
            type: 'PICK_DEVELOPMENT_CARD',
            payload: { cardId: state.pendingDevelopmentDraft.choices[0]!.id },
          });
          if (res.ok) state = res.state;
        }
        if (state.pendingEvent) {
          const res = dispatchAction(state, {
            type: 'RESOLVE_EVENT',
            payload: { choiceId: state.pendingEvent.choices[0]!.id },
          });
          if (res.ok) state = res.state;
        }
        if (state.pendingBookingOffer) {
          const res = dispatchAction(state, {
            type: 'RESPOND_BOOKING',
            payload: { accept: false },
          });
          if (res.ok) state = res.state;
        }
        if (state.isEnded) break;

        if (state.actionPointsRemaining >= 1 && state.creator.finances.cash >= 100) {
          const prod = dispatchAction(state, {
            type: 'PRODUCE_CONTENT_AUTO',
            payload: {
              platform: month % 2 === 0 ? 'tiktok' : 'youtube',
              primaryNiche: 'travel',
              talentId: 'storytelling',
              supplyTier: 'budget',
              scope: 'standard',
            },
          });
          if (prod.ok) state = prod.state;
        }

        if (!state.isEnded && state.actionPointsRemaining >= 1) {
          const rest = dispatchAction(state, {
            type: 'REST',
            payload: { option: 'basic_rest' },
          });
          if (rest.ok) state = rest.state;
        }

        if (!state.isEnded) {
          const end = dispatchAction(state, { type: 'END_MONTH' });
          expect(end.ok).toBe(true);
          if (end.ok) state = end.state;
        }

        assertCreatorInvariants(state);
      }
    }
  });
});
