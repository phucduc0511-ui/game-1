import { describe, expect, it } from 'vitest';
import type {
  EditGridSize,
  EquipmentTier,
  FilmingInput,
  GameAction,
  RunState,
} from '@game-types/index';
import {
  canPlaceBlock,
  commitRunToMeta,
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  getEditGridSize,
  getMetaUpgradeCost,
  getUnlockedNiches,
  purchaseMetaUpgrade,
  scoreEditGrid,
} from '@core/index';

function assertOk(state: RunState, action: GameAction): RunState {
  const res = dispatchAction(state, action);
  if (!res.ok) {
    throw new Error(
      `Expected action ${action.type} to succeed at month ${state.currentMonth}, got ${res.errorCode}: ${res.message}`,
    );
  }
  return res.state;
}

function resolvePendingInterrupts(
  initial: RunState,
  options: { acceptBookings?: boolean } = {},
): {
  state: RunState;
  eventsResolved: number;
  bookingsHandled: number;
  draftsPicked: number;
} {
  let state = initial;
  let eventsResolved = 0;
  let bookingsHandled = 0;
  let draftsPicked = 0;

  while (!state.isEnded) {
    if (state.pendingDevelopmentDraft) {
      const card = state.pendingDevelopmentDraft.choices[0]!;
      state = assertOk(state, {
        type: 'PICK_DEVELOPMENT_CARD',
        payload: { cardId: card.id },
      });
      draftsPicked += 1;
      continue;
    }
    if (state.pendingEvent) {
      const choice = state.pendingEvent.choices[0]!;
      state = assertOk(state, {
        type: 'RESOLVE_EVENT',
        payload: { choiceId: choice.id },
      });
      eventsResolved += 1;
      continue;
    }
    if (state.pendingBookingOffer) {
      state = assertOk(state, {
        type: 'RESPOND_BOOKING',
        payload: { accept: options.acceptBookings ?? true },
      });
      bookingsHandled += 1;
      continue;
    }
    break;
  }

  return { state, eventsResolved, bookingsHandled, draftsPicked };
}

function runManualProduction(
  initial: RunState,
  expectedGridSize: EditGridSize,
  bookingOfferId?: string,
): RunState {
  let state = assertOk(initial, {
    type: 'START_PRODUCTION',
    payload: {
      platform: 'youtube',
      primaryNiche: initial.creator.startingNiche,
      talentId: initial.creator.talents[0]!,
      supplyTier: 'budget',
      scope: 'standard',
      ...(bookingOfferId ? { bookingOfferId } : {}),
    },
  });

  expect(state.activeProduction?.phase).toBe('filming');

  const challenge = state.activeProduction!.filmingChallenge;
  const filmingInput: FilmingInput =
    challenge.kind === 'timing_bar'
      ? {
          kind: 'timing_bar',
          hitPosition: (challenge.goldSpotStart + challenge.goldSpotEnd) / 2,
        }
      : {
          kind: 'studio_incident',
          optionId: challenge.options[0]!.id,
        };

  state = assertOk(state, {
    type: 'SUBMIT_FILMING',
    payload: filmingInput,
  });

  expect(state.activeProduction?.phase).toBe('editing');
  const editGrid = state.activeProduction!.editGrid!;
  expect(editGrid.size).toBe(expectedGridSize);

  // Exercise manual rotate, place, remove, and then auto-pack
  const firstTrayBlock = editGrid.tray.find((b) => !b.lockedRotation) ?? editGrid.tray[0];
  if (firstTrayBlock && !firstTrayBlock.lockedRotation) {
    state = assertOk(state, {
      type: 'ROTATE_TRAY_BLOCK',
      payload: { blockId: firstTrayBlock.id },
    });

    const rotatedGrid = state.activeProduction!.editGrid!;
    const rotatedBlock = rotatedGrid.tray.find((b) => b.id === firstTrayBlock.id)!;
    let placedOrigin: { row: number; col: number } | null = null;
    for (let r = 0; r < rotatedGrid.size && !placedOrigin; r += 1) {
      for (let c = 0; c < rotatedGrid.size && !placedOrigin; c += 1) {
        if (canPlaceBlock(rotatedGrid, rotatedBlock, { row: r, col: c })) {
          placedOrigin = { row: r, col: c };
        }
      }
    }

    if (placedOrigin) {
      state = assertOk(state, {
        type: 'PLACE_EDIT_BLOCK',
        payload: { blockId: rotatedBlock.id, origin: placedOrigin },
      });
      expect(state.activeProduction!.editGrid!.placed.length).toBe(1);

      state = assertOk(state, {
        type: 'REMOVE_EDIT_BLOCK',
        payload: { blockId: rotatedBlock.id },
      });
      expect(state.activeProduction!.editGrid!.placed.length).toBe(0);
    }
  }

  state = assertOk(state, { type: 'AUTO_PACK_EDIT_GRID' });
  const breakdown = scoreEditGrid(state.activeProduction!.editGrid!);
  expect(breakdown.occupiedCells).toBeGreaterThan(0);
  expect(breakdown.totalEditScore).toBeGreaterThan(0);

  if (bookingOfferId) {
    expect(breakdown.bookingPlaced).toBe(true);
  }

  state = assertOk(state, { type: 'FINISH_PRODUCTION' });
  expect(state.activeProduction).toBeNull();
  return state;
}

describe('QA Integration: Full Single-Life Loop & Roguelite Legacy Inheritance', () => {
  it('completes Character Init -> Filming + Block-Edit (4x4 to 7x7) -> Life/Event/Booking -> EndOfRun -> LegacyShop -> New Life', () => {
    // 1. Character initialization (Life #1)
    let meta = createInitialMetaState();
    let run = createNewRun(meta, {
      creatorName: 'QA Creator',
      background: 'office_worker',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 202601,
    });

    expect(run.runNumber).toBe(1);
    expect(run.currentMonth).toBe(1);
    expect(getEditGridSize(run.creator.equipment.computer, run.creator.skills.editing)).toBe(4);

    // 2. Manual Filming + Block-Edit across all 4 board sizes: 4x4 -> 5x5 -> 6x6 -> 7x7
    const observedGridSizes: EditGridSize[] = [];

    // 4x4 at Computer Tier 0
    run = runManualProduction(run, 4);
    observedGridSizes.push(4);

    // Fund equipment upgrades cleanly via side gigs / salary over a few months,
    // while also exercising Life Sim (Rest, Socialize, Event, Booking).
    let totalEvents = 0;
    let totalBookingsAccepted = 0;
    let bookingClipCompleted = false;

    const targetTiers: ReadonlyArray<{ tier: EquipmentTier; expectedSize: EditGridSize }> = [
      { tier: 1, expectedSize: 5 },
      { tier: 2, expectedSize: 6 },
      { tier: 3, expectedSize: 7 },
    ];
    let tierCursor = 0;

    for (let safety = 0; safety < 36 && !run.isEnded; safety += 1) {
      const interrupts = resolvePendingInterrupts(run, { acceptBookings: true });
      run = interrupts.state;
      totalEvents += interrupts.eventsResolved;
      totalBookingsAccepted += interrupts.bookingsHandled;
      if (run.isEnded) break;

      // Upgrade computer whenever affordable to progress 4x4 -> 5x5 -> 6x6 -> 7x7
      const nextTierSpec = targetTiers[tierCursor];
      if (nextTierSpec) {
        const buyRes = dispatchAction(run, {
          type: 'BUY_EQUIPMENT',
          payload: { slot: 'computer', targetTier: nextTierSpec.tier },
        });
        if (buyRes.ok) {
          run = buyRes.state;
          expect(
            getEditGridSize(run.creator.equipment.computer, run.creator.skills.editing),
          ).toBe(nextTierSpec.expectedSize);

          if ((run.creator.vitals.stamina ?? run.creator.vitals.energy) >= 25 && run.creator.finances.cash >= 100) {
            const attachedBooking = run.acceptedBookingOffers[0]?.id;
            run = runManualProduction(run, nextTierSpec.expectedSize, attachedBooking);
            observedGridSizes.push(nextTierSpec.expectedSize);
            if (attachedBooking) bookingClipCompleted = true;
            tierCursor += 1;
            continue;
          }
        }
      }

      // If we have an accepted booking and haven't tested a booking clip yet, shoot one now
      if (
        !bookingClipCompleted &&
        run.acceptedBookingOffers.length > 0 &&
        (run.creator.vitals.stamina ?? run.creator.vitals.energy) >= 25 &&
        run.creator.finances.cash >= 100
      ) {
        const size = getEditGridSize(run.creator.equipment.computer, run.creator.skills.editing);
        const beforeCash = run.creator.finances.cash;
        run = runManualProduction(run, size, run.acceptedBookingOffers[0]!.id);
        expect(run.recentContent[0]!.bookingPayout).toBeGreaterThan(0);
        expect(run.creator.finances.cash).toBeGreaterThan(beforeCash);
        bookingClipCompleted = true;
      }

      // Spend remaining AP on Life Sim actions (Rest / Socialize / Side Gig)
      while (run.actionPointsRemaining > 0 && !run.isEnded) {
        if (run.creator.vitals.stress >= 45 || (run.creator.vitals.stamina ?? run.creator.vitals.energy) <= 40) {
          run = assertOk(run, { type: 'REST', payload: { option: 'basic_rest' } });
        } else if (run.creator.relationships.family < 75 && run.creator.finances.cash >= 20) {
          run = assertOk(run, { type: 'SOCIALIZE', payload: { relationship: 'family' } });
        } else if ((run.dailyCounters?.sideGigsToday ?? 0) < 1) {
          run = assertOk(run, { type: 'SIDE_GIG' });
        } else {
          run = assertOk(run, { type: 'REST', payload: { option: 'basic_rest' } });
        }
      }

      // Stop once we've verified all 4 grid sizes, reached >= Month 12, and seen events/bookings
      if (tierCursor >= targetTiers.length && run.currentMonth >= 12 && totalEvents > 0) {
        break;
      }

      run = assertOk(run, { type: 'END_MONTH' });
    }

    expect(observedGridSizes).toEqual([4, 5, 6, 7]);
    expect(totalEvents).toBeGreaterThan(0);
    expect(totalBookingsAccepted).toBeGreaterThan(0);
    expect(run.isEnded).toBe(false);

    // 3. EndOfRun: Voluntary retirement (>= Month 12)
    run = assertOk(run, { type: 'RETIRE_RUN' });
    expect(run.isEnded).toBe(true);
    expect(run.summary).not.toBeNull();
    expect(run.summary!.endReason).toBe('retired_early');
    expect(run.summary!.legacyBreakdown.totalAwarded).toBeGreaterThanOrEqual(5);

    // 4. Commit run to MetaSaveState (and verify idempotency)
    const committedMeta = commitRunToMeta(meta, run);
    expect(committedMeta.totalRunsCompleted).toBe(1);
    expect(committedMeta.legacyPointsBalance).toBe(run.summary!.legacyBreakdown.totalAwarded);
    expect(committedMeta.history).toHaveLength(1);

    const committedTwice = commitRunToMeta(committedMeta, run);
    expect(committedTwice).toEqual(committedMeta);
    meta = committedMeta;

    // 5. LegacyShop: Purchase upgrades using earned Legacy Points
    // Ensure we have enough points to buy at least starting_cash (cost 10) or innate_editing (cost 12)
    const affordableUpgrade =
      meta.legacyPointsBalance >= getMetaUpgradeCost(meta, 'starting_cash')
        ? 'starting_cash'
        : null;

    if (affordableUpgrade) {
      const costBefore = getMetaUpgradeCost(meta, affordableUpgrade);
      const balanceBefore = meta.legacyPointsBalance;
      const buyRes = purchaseMetaUpgrade(meta, affordableUpgrade);
      expect(buyRes.ok).toBe(true);
      meta = buyRes.metaState;
      expect(meta.upgrades[affordableUpgrade]).toBe(1);
      expect(meta.legacyPointsBalance).toBe(balanceBefore - costBefore);
    }

    // Also verify niche unlock purchase works when player has sufficient points
    const metaWithBonusPoints = {
      ...meta,
      legacyPointsBalance: meta.legacyPointsBalance + 100,
    };
    const unlockRes = purchaseMetaUpgrade(metaWithBonusPoints, 'unlock_cooking');
    expect(unlockRes.ok).toBe(true);
    const gearRes = purchaseMetaUpgrade(unlockRes.metaState, 'starter_gear');
    expect(gearRes.ok).toBe(true);
    const nextMeta = gearRes.metaState;

    expect(getUnlockedNiches(nextMeta)).toContain('cooking');

    // 6. Start Life #2 and verify all purchased legacy bonuses are preserved
    const run2 = createNewRun(nextMeta, {
      creatorName: 'QA Creator Gen 2',
      background: 'freelancer',
      startingNiche: 'cooking',
      startingTalent: 'cozy_chill',
      seed: 202602,
    });

    expect(run2.runNumber).toBe(2);
    expect(run2.creator.startingNiche).toBe('cooking');
    expect(run2.unlockedNiches).toContain('cooking');
    expect(run2.creator.equipment.camera).toBe(1);
    expect(run2.creator.finances.cash).toBe(
      800 + nextMeta.upgrades.starting_cash * 300,
    );
  });
});
