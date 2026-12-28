import { describe, expect, it } from 'vitest';
import type { CreatorState, NicheId, RunState } from '@game-types/index';
import {
  commitRunToMeta,
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  purchaseMetaUpgrade,
} from '../index';

type Playstyle = 'office_safe' | 'extreme_grind' | 'student_hybrid';

function assertNoInvalidNumbers(creator: CreatorState): void {
  const nums = [
    creator.vitals.energy,
    creator.vitals.health,
    creator.vitals.stress,
    creator.finances.cash,
    creator.finances.monthlyUpkeep,
    creator.finances.totalRevenue,
    creator.channel.totalSubscribers,
    creator.channel.peakSubscribers,
    creator.channel.coreFans,
    creator.channel.totalViews,
    creator.channel.algorithmTrust,
    creator.channel.brandReputation,
  ];
  for (const n of nums) {
    expect(Number.isFinite(n)).toBe(true);
    expect(Number.isNaN(n)).toBe(false);
  }
}

function simulateHeadlessRun(initial: RunState, style: Playstyle): RunState {
  let state = initial;
  let safetyCounter = 0;

  while (!state.isEnded && safetyCounter < 1_500) {
    safetyCounter += 1;

    if (state.pendingDevelopmentDraft) {
      const card = state.pendingDevelopmentDraft.choices[0]!;
      const res = dispatchAction(state, {
        type: 'PICK_DEVELOPMENT_CARD',
        payload: { cardId: card.id },
      });
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
      continue;
    }

    if (state.pendingEvent) {
      const choice = state.pendingEvent.choices[0]!;
      const res = dispatchAction(state, {
        type: 'RESOLVE_EVENT',
        payload: { choiceId: choice.id },
      });
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
      continue;
    }

    if (state.pendingBookingOffer) {
      const accept =
        style === 'extreme_grind' || state.pendingBookingOffer.riskTier === 'clean';
      const res = dispatchAction(state, {
        type: 'RESPOND_BOOKING',
        payload: { accept },
      });
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
      continue;
    }

    // 0-AP upgrades when affordable
    if (style !== 'extreme_grind') {
      const nextCompTier = (state.creator.equipment.computer + 1) as 1 | 2 | 3;
      if (nextCompTier <= 3 && state.creator.finances.cash > 2_500) {
        const up = dispatchAction(state, {
          type: 'BUY_EQUIPMENT',
          payload: { slot: 'computer', targetTier: nextCompTier },
        });
        if (up.ok) state = up.state;
      }
      if (
        style === 'office_safe' &&
        state.creator.employmentStatus === 'office_worker' &&
        state.creator.channel.monetizedPlatforms.youtube &&
        state.creator.finances.cash > 3_000
      ) {
        const quit = dispatchAction(state, { type: 'QUIT_DAY_JOB' });
        if (quit.ok) state = quit.state;
      }
    }

    if (state.actionPointsRemaining <= 0) {
      const end = dispatchAction(state, { type: 'END_MONTH' });
      expect(end.ok).toBe(true);
      if (end.ok) state = end.state;
      assertNoInvalidNumbers(state.creator);
      continue;
    }

    // Spend AP according to playstyle
    if (style === 'extreme_grind') {
      // Never rests, spams ambitious Mukbang / risky bookings -> should burn out or collapse early
      const scope =
        state.actionPointsRemaining >= 2 && state.creator.finances.cash >= 150
          ? 'ambitious'
          : 'standard';
      const booking = state.acceptedBookingOffers[0];
      const prod = dispatchAction(state, {
        type: 'PRODUCE_CONTENT_AUTO',
        payload: {
          platform: 'tiktok',
          primaryNiche: 'mukbang',
          talentId: state.creator.talents[0]!,
          supplyTier: 'budget',
          scope,
          ...(booking ? { bookingOfferId: booking.id } : {}),
        },
      });
      if (prod.ok) {
        state = prod.state;
      } else {
        const gig = dispatchAction(state, { type: 'SIDE_GIG' });
        if (gig.ok) state = gig.state;
        else {
          const end = dispatchAction(state, { type: 'END_MONTH' });
          if (end.ok) state = end.state;
        }
      }
    } else {
      // Balanced playstyles rest when stressed/tired and socialize occasionally
      if (state.creator.vitals.stress >= 72 || state.creator.vitals.health <= 40 || state.creator.vitals.energy <= 25) {
        const rest = dispatchAction(state, {
          type: 'REST',
          payload: { option: state.creator.finances.cash >= 600 ? 'wellness_day' : 'basic_rest' },
        });
        if (rest.ok) {
          state = rest.state;
          continue;
        }
      }

      if (state.currentMonth % 4 === 0 && state.actionPointsRemaining === 1 && state.creator.finances.cash >= 100) {
        const soc = dispatchAction(state, {
          type: 'SOCIALIZE',
          payload: { relationship: 'family' },
        });
        if (soc.ok) {
          state = soc.state;
          continue;
        }
      }

      const secondaryNiche: NicheId | undefined =
        style === 'student_hybrid' && state.currentMonth >= 8 ? 'review' : undefined;
      const booking = state.acceptedBookingOffers[0];
      const prod = dispatchAction(state, {
        type: 'PRODUCE_CONTENT_AUTO',
        payload: {
          platform: 'youtube',
          primaryNiche: state.creator.startingNiche,
          ...(secondaryNiche ? { secondaryNiche } : {}),
          talentId: state.creator.talents[0]!,
          supplyTier: state.creator.finances.cash > 1_200 ? 'standard' : 'budget',
          scope: 'standard',
          ...(booking ? { bookingOfferId: booking.id } : {}),
        },
      });
      if (prod.ok) {
        state = prod.state;
      } else {
        const gig = dispatchAction(state, { type: 'SIDE_GIG' });
        if (gig.ok) {
          state = gig.state;
        } else {
          const end = dispatchAction(state, { type: 'END_MONTH' });
          if (end.ok) state = end.state;
        }
      }
    }

    assertNoInvalidNumbers(state.creator);
  }

  expect(state.isEnded).toBe(true);
  expect(state.summary).not.toBeNull();
  return state;
}

describe('Headless Career Playthrough Smoke Simulation', () => {
  it('completes 30 multi-style runs with zero NaN/soft-locks, punishes extreme grinding, and rewards Legacy progression', () => {
    const baseMeta = createInitialMetaState();
    let grindEarlyFailures = 0;
    let officeSafeMonthsTotal = 0;

    for (let i = 1; i <= 10; i += 1) {
      const grindEnd = simulateHeadlessRun(
        createNewRun(baseMeta, {
          creatorName: `Grinder ${i}`,
          background: 'freelancer',
          startingNiche: 'mukbang',
          startingTalent: 'comedy',
          seed: 500 + i,
        }),
        'extreme_grind',
      );
      if (
        grindEnd.summary!.endReason === 'burnout' ||
        grindEnd.summary!.endReason === 'health_collapse' ||
        grindEnd.summary!.endReason === 'bankruptcy'
      ) {
        grindEarlyFailures += 1;
      }

      const safeEnd = simulateHeadlessRun(
        createNewRun(baseMeta, {
          creatorName: `Safe ${i}`,
          background: 'office_worker',
          startingNiche: 'review',
          startingTalent: 'deep_dive',
          seed: 800 + i,
        }),
        'office_safe',
      );
      officeSafeMonthsTotal += safeEnd.summary!.monthsSurvived;
    }

    // Extreme grinder without rest reliably fails early
    expect(grindEarlyFailures).toBeGreaterThanOrEqual(7);
    // Safe office worker survives multiple years on average
    expect(officeSafeMonthsTotal / 10).toBeGreaterThanOrEqual(36);

    // Multi-generation progression: play 10 sequential runs accumulating Legacy upgrades
    let progMeta = createInitialMetaState();
    for (let gen = 1; gen <= 10; gen += 1) {
      const run = createNewRun(progMeta, {
        creatorName: `Gen ${gen}`,
        background: gen % 2 === 0 ? 'student' : 'freelancer',
        startingNiche: progMeta.upgrades.unlock_cooking > 0 ? 'cooking' : 'gaming',
        startingTalent: 'storytelling',
        seed: 1_000 + gen,
      });
      const ended = simulateHeadlessRun(run, 'student_hybrid');
      progMeta = commitRunToMeta(progMeta, ended);

      for (const upId of [
        'starting_cash',
        'debt_cushion',
        'stress_resistance',
        'starter_gear',
        'unlock_cooking',
      ] as const) {
        const bought = purchaseMetaUpgrade(progMeta, upId);
        if (bought.ok) progMeta = bought.metaState;
      }
    }

    expect(progMeta.totalRunsCompleted).toBe(10);
    expect(progMeta.history).toHaveLength(10);
    expect(progMeta.totalLegacyPointsEarned).toBeGreaterThanOrEqual(50);
  }, 20_000);
});
