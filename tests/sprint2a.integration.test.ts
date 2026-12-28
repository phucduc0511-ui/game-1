import { describe, expect, it } from 'vitest';
import type {
  BookingOffer,
  EditBlock,
  FilmingContext,
  GameAction,
  NicheId,
  RunState,
} from '@game-types/index';
import {
  BALANCE,
  DEFAULT_GAME_CONFIG,
  FILMING_CONTEXT_DEFINITIONS,
  FILMING_INCIDENTS,
  MEALS,
  createEditGridState,
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  evaluateAdjacencyBonuses,
  formatCareerDate,
  getCatalog,
  getEditGridSize,
  getMatchingFilmingIncidents,
  migrateRunState,
  placeBlockOnGrid,
  scoreEditGrid,
  sleepNextDay,
} from '@core/index';

const ALL_CONTEXTS: ReadonlyArray<FilmingContext> = [
  'pc_desk',
  'studio_tripod',
  'kitchen',
  'sofa',
  'outdoor_trip',
];

const ALL_NICHES: ReadonlyArray<NicheId> = [
  'gaming',
  'mukbang',
  'travel',
  'review',
  'cooking',
  'podcast',
  'lifestyle',
  'education',
];

function assertOk(state: RunState, action: GameAction): RunState {
  const res = dispatchAction(state, action);
  if (!res.ok) {
    throw new Error(
      `Expected ${action.type} to succeed at M${state.currentMonth} D${state.currentDay}, got ${res.errorCode}: ${res.message}`,
    );
  }
  return res.state;
}

function assertFiniteCreatorStats(state: RunState): void {
  const { creator } = state;
  const nums = [
    state.currentMonth,
    state.currentDay ?? 1,
    creator.vitals.energy,
    creator.vitals.stamina ?? 0,
    creator.vitals.hunger ?? 0,
    creator.vitals.health,
    creator.vitals.stress,
    creator.finances.cash,
    creator.finances.monthlySalary,
    creator.finances.monthlyUpkeep,
    creator.finances.debtLimit,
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
  expect(creator.vitals.stamina).toBe(creator.vitals.energy);
  expect(creator.vitals.hunger).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.hunger).toBeLessThanOrEqual(100);
  expect(creator.vitals.stamina).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.stamina).toBeLessThanOrEqual(100);
  expect(creator.vitals.health).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.health).toBeLessThanOrEqual(100);
  expect(creator.vitals.stress).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.stress).toBeLessThanOrEqual(100);
}

function resolveInterrupts(state: RunState): RunState {
  let cur = state;
  while (!cur.isEnded) {
    if (cur.pendingDevelopmentDraft) {
      cur = assertOk(cur, {
        type: 'PICK_DEVELOPMENT_CARD',
        payload: { cardId: cur.pendingDevelopmentDraft.choices[0]!.id },
      });
      continue;
    }
    if (cur.pendingEvent) {
      cur = assertOk(cur, {
        type: 'RESOLVE_EVENT',
        payload: { choiceId: cur.pendingEvent.choices[0]!.id },
      });
      continue;
    }
    if (cur.pendingBookingOffer) {
      cur = assertOk(cur, {
        type: 'RESPOND_BOOKING',
        payload: { accept: false },
      });
      continue;
    }
    break;
  }
  return cur;
}

describe('Sprint 2A Integration Suite (QA)', () => {
  it('verifies full Sprint 2A cycle: meals -> film 3 sources (outdoor + incident drama) -> 4x4 & 7x7 Block-Edit adjacency/penalty -> course days -> Day 28 rollover -> 5-year (Month 60) completion', () => {
    const meta = createInitialMetaState();
    let state = createNewRun(meta, {
      creatorName: 'QA Sprint 2A Creator',
      background: 'freelancer',
      startingNiche: 'travel',
      startingTalent: 'storytelling',
      seed: 20260201,
    });

    // Give enough cash to cover travel, meals, courses, and equipment upgrades during the journey
    state = {
      ...state,
      creator: {
        ...state.creator,
        finances: {
          ...state.creator.finances,
          cash: 8_000,
        },
        vitals: {
          ...state.creator.vitals,
          energy: 45,
          stamina: 45,
          hunger: 30,
        },
      },
    };

    // 1. Buy meal (store in pantry) -> Eat meal -> verify Hunger & Stamina restored
    const targetMeal = MEALS.find((m) => m.id === 'home_cooked')!;
    const cashBeforeMeal = state.creator.finances.cash;
    const hungerBeforeMeal = state.creator.vitals.hunger!;
    const staminaBeforeMeal = state.creator.vitals.stamina!;

    state = assertOk(state, {
      type: 'BUY_MEAL',
      payload: { mealId: targetMeal.id, quantity: 2, eatImmediately: false },
    });
    expect(state.creator.finances.cash).toBe(cashBeforeMeal - targetMeal.cost * 2);
    expect(state.creator.foodInventory?.[targetMeal.id]).toBe(2);

    state = assertOk(state, {
      type: 'EAT_MEAL',
      payload: { mealId: targetMeal.id },
    });
    expect(state.creator.foodInventory?.[targetMeal.id]).toBe(1);
    expect(state.creator.vitals.hunger).toBe(
      Math.min(100, hungerBeforeMeal + targetMeal.hungerRestore),
    );
    expect(state.creator.vitals.stamina).toBe(
      Math.min(100, staminaBeforeMeal + targetMeal.staminaRestore),
    );
    assertFiniteCreatorStats(state);

    // 2. Film 3 sources:
    //    (a) Regular studio/pc source
    //    (b) Outdoor trip source (spends travel money + extra stamina/hunger + 1-2 calendar days)
    //    (c) Drama source captured from a real studio incident ("filmAsDrama")
    const dayBeforeSources = state.currentDay ?? 1;
    state = assertOk(state, {
      type: 'FILM_SOURCE',
      payload: {
        context: 'pc_desk',
        niche: 'travel',
        role: 'hook',
        supplyTier: 'standard',
      },
    });
    expect(state.sourceLibrary?.length).toBe(1);
    expect(state.currentDay).toBe(dayBeforeSources);

    // Eat stored meal so we have full stamina for outdoor trip
    state = assertOk(state, {
      type: 'EAT_MEAL',
      payload: { mealId: targetMeal.id },
    });
    const cashBeforeOutdoor = state.creator.finances.cash;
    const staminaBeforeOutdoor = state.creator.vitals.stamina!;
    state = assertOk(state, {
      type: 'FILM_SOURCE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'outdoor',
        supplyTier: 'standard',
      },
    });
    expect(state.sourceLibrary?.length).toBe(2);
    expect(state.sourceLibrary![1]!.context).toBe('outdoor_trip');
    expect(state.currentDay).toBe(dayBeforeSources + 2); // travel outdoor trip = 2 days
    expect(state.creator.finances.cash).toBeLessThan(
      cashBeforeOutdoor - FILMING_CONTEXT_DEFINITIONS.outdoor_trip.travelCost,
    );
    expect(state.creator.vitals.stamina!).toBe(
      staminaBeforeOutdoor - FILMING_CONTEXT_DEFINITIONS.outdoor_trip.staminaCost,
    );

    // (c) Capture a Drama source via a real START_PRODUCTION -> SUBMIT_FILMING studio_incident with filmAsDrama
    let dramaCaptured = false;
    for (let attemptSeed = 1; attemptSeed <= 30 && !dramaCaptured; attemptSeed += 1) {
      const probe: RunState = {
        ...state,
        rngState: attemptSeed * 7919,
        creator: {
          ...state.creator,
          vitals: { energy: 100, stamina: 100, hunger: 100, health: 100, stress: 15 },
        },
      };
      const startRes = dispatchAction(probe, {
        type: 'START_PRODUCTION',
        payload: {
          platform: 'youtube',
          primaryNiche: 'travel',
          talentId: 'storytelling',
          supplyTier: 'budget',
          scope: 'standard',
        },
      });
      if (!startRes.ok || !startRes.state.activeProduction) continue;
      const challenge = startRes.state.activeProduction.filmingChallenge;
      if (challenge.kind !== 'studio_incident') continue;

      const dramaOpt = challenge.options.find((o) => o.filmAsDrama);
      if (!dramaOpt) continue;

      // Verify incident strictly matches context/niche
      expect(challenge.allowedContexts).toContain(startRes.state.activeProduction.filmingContext);
      if (challenge.allowedNiches && challenge.allowedNiches.length > 0) {
        expect(challenge.allowedNiches).toContain('travel');
      }

      const submitRes = dispatchAction(startRes.state, {
        type: 'SUBMIT_FILMING',
        payload: { kind: 'studio_incident', optionId: dramaOpt.id },
      });
      expect(submitRes.ok).toBe(true);
      if (!submitRes.ok) continue;

      const dramaSource = submitRes.state.sourceLibrary?.find((s) => s.isDrama && s.role === 'drama');
      expect(dramaSource).toBeDefined();
      expect(dramaSource!.lockedRotation).toBe(true);

      // Cleanly finish that clip so we keep the 3 sources in sourceLibrary for editing next
      let tmp = assertOk(submitRes.state, { type: 'AUTO_PACK_EDIT_GRID' });
      tmp = assertOk(tmp, { type: 'FINISH_PRODUCTION' });
      state = resolveInterrupts(tmp);
      dramaCaptured = true;
    }

    expect(dramaCaptured).toBe(true);
    expect(state.sourceLibrary?.length).toBe(3);
    assertFiniteCreatorStats(state);

    // 3. Edit 4x4 grid from the 3 stored sources (and verify locked rotation + source consumption)
    expect(getEditGridSize(state.creator.equipment.computer, state.creator.skills.editing)).toBe(4);
    const selectedIds = state.sourceLibrary!.map((s) => s.id);

    const mockBooking: BookingOffer = {
      id: 'qa-booking-1',
      sponsorName: 'QA Sponsor',
      title: 'Tài trợ QA',
      description: 'Test adjacency penalty drama + booking',
      riskTier: 'clean',
      payout: 400,
      backlashChance: 0,
      reputationDeltaOnSafe: 2,
      reputationDeltaOnBacklash: 0,
      stressDeltaOnBacklash: 0,
      blockWidth: 1,
      blockHeight: 1,
      expiresAtMonth: state.currentMonth + 2,
    };

    state = {
      ...state,
      acceptedBookingOffers: [mockBooking],
      creator: {
        ...state.creator,
        vitals: { ...state.creator.vitals, energy: 100, stamina: 100, hunger: 100 },
      },
    };

    state = assertOk(state, {
      type: 'START_EDIT_FROM_SOURCES',
      payload: {
        platform: 'youtube',
        primaryNiche: 'travel',
        talentId: 'storytelling',
        scope: 'standard',
        sourceIds: selectedIds,
        bookingOfferId: mockBooking.id,
      },
    });
    expect(state.activeProduction?.editGrid?.size).toBe(4);

    // Locked drama block must reject rotation
    const lockedDramaBlock = state.activeProduction!.editGrid!.tray.find(
      (b) => b.role === 'drama' && b.lockedRotation,
    );
    expect(lockedDramaBlock).toBeDefined();
    const rotRes = dispatchAction(state, {
      type: 'ROTATE_TRAY_BLOCK',
      payload: { blockId: lockedDramaBlock!.id },
    });
    expect(rotRes.ok).toBe(false);
    if (!rotRes.ok) {
      expect(rotRes.errorCode).toBe('BLOCK_ROTATION_LOCKED');
    }

    // Finish the 4x4 clip and verify the 3 sources were consumed from sourceLibrary
    state = assertOk(state, { type: 'AUTO_PACK_EDIT_GRID' });
    state = assertOk(state, { type: 'FINISH_PRODUCTION' });
    state = resolveInterrupts(state);
    expect(state.sourceLibrary?.length).toBe(0);

    // 4. Directly verify 4x4 and 7x7 Block-Edit adjacency bonuses AND drama+booking penalty
    const hookBlock: EditBlock = {
      id: 'b-hook',
      label: 'Hook',
      category: 'scene',
      role: 'hook',
      shape: [{ row: 0, col: 0 }, { row: 0, col: 1 }],
      baseScore: 18,
      rotation: 0,
    };
    const arollBlock: EditBlock = {
      id: 'b-aroll',
      label: 'A-Roll',
      category: 'scene',
      role: 'aroll',
      shape: [{ row: 0, col: 0 }, { row: 0, col: 1 }],
      baseScore: 18,
      rotation: 0,
    };
    const brollBlock: EditBlock = {
      id: 'b-broll',
      label: 'B-Roll',
      category: 'effect',
      role: 'broll',
      shape: [{ row: 0, col: 0 }],
      baseScore: 12,
      rotation: 0,
    };
    const outdoorBlock: EditBlock = {
      id: 'b-outdoor',
      label: 'Outdoor',
      category: 'scene',
      role: 'outdoor',
      shape: [{ row: 0, col: 0 }, { row: 1, col: 0 }],
      baseScore: 22,
      rotation: 0,
    };
    const dramaBlock: EditBlock = {
      id: 'b-drama',
      label: 'Drama',
      category: 'scene',
      role: 'drama',
      shape: [{ row: 0, col: 0 }],
      baseScore: 20,
      rotation: 0,
      lockedRotation: true,
    };
    const bookingBlock: EditBlock = {
      id: 'b-booking',
      label: 'QC Booking',
      category: 'booking',
      role: 'booking',
      shape: [{ row: 0, col: 0 }],
      baseScore: 0,
      rotation: 0,
      bookingOfferId: mockBooking.id,
    };

    // Positive adjacency combo on 4x4: hook+aroll (+7), aroll+broll (+6), broll+outdoor (+8), drama+hook (+6, +14% viral)
    let g4 = createEditGridState(4, [hookBlock, arollBlock, brollBlock, outdoorBlock, dramaBlock]);
    g4 = (placeBlockOnGrid(g4, 'b-hook', { row: 0, col: 0 }) as { ok: true; grid: typeof g4 }).grid;
    g4 = (placeBlockOnGrid(g4, 'b-aroll', { row: 1, col: 0 }) as { ok: true; grid: typeof g4 }).grid;
    g4 = (placeBlockOnGrid(g4, 'b-broll', { row: 1, col: 2 }) as { ok: true; grid: typeof g4 }).grid;
    g4 = (placeBlockOnGrid(g4, 'b-outdoor', { row: 1, col: 3 }) as { ok: true; grid: typeof g4 }).grid;
    g4 = (placeBlockOnGrid(g4, 'b-drama', { row: 0, col: 2 }) as { ok: true; grid: typeof g4 }).grid;

    const adj4 = evaluateAdjacencyBonuses(g4);
    expect(adj4.hasDramaHookCombo).toBe(true);
    expect(adj4.hasDramaBookingConflict).toBe(false);
    expect(adj4.totalViralBonus).toBeCloseTo(0.14, 4);
    expect(adj4.adjacencyScoreDelta).toBe(7 + 6 + 8 + 6);
    expect(scoreEditGrid(g4).adjacencyScoreDelta).toBe(27);

    // 7x7 grid with both positive bonus (aroll+booking +4, broll+outdoor +8) AND drama+booking penalty (-12)
    let g7 = createEditGridState(7, [
      hookBlock,
      arollBlock,
      brollBlock,
      outdoorBlock,
      dramaBlock,
      bookingBlock,
    ]);
    g7 = (placeBlockOnGrid(g7, 'b-drama', { row: 0, col: 0 }) as { ok: true; grid: typeof g7 }).grid;
    g7 = (placeBlockOnGrid(g7, 'b-booking', { row: 0, col: 1 }) as { ok: true; grid: typeof g7 }).grid;
    g7 = (placeBlockOnGrid(g7, 'b-aroll', { row: 1, col: 1 }) as { ok: true; grid: typeof g7 }).grid;
    g7 = (placeBlockOnGrid(g7, 'b-broll', { row: 1, col: 3 }) as { ok: true; grid: typeof g7 }).grid;
    g7 = (placeBlockOnGrid(g7, 'b-outdoor', { row: 1, col: 4 }) as { ok: true; grid: typeof g7 }).grid;
    expect(g7.size).toBe(7);

    const adj7 = evaluateAdjacencyBonuses(g7);
    expect(adj7.hasDramaBookingConflict).toBe(true);
    expect(adj7.adjacencyLogs.some((l) => l.isPenalty && l.scoreDelta === -12)).toBe(true);
    expect(adj7.adjacencyScoreDelta).toBe(-12 + 4 + 6 + 8);
    expect(scoreEditGrid(g7).adjacencyScoreDelta).toBe(6);

    // Verify drama + booking conflict applies payout & reputation penalty when finishing a real 7x7 session
    const catalog = getCatalog();
    const firstCourse = catalog.courses.find((c) => c.minSkillRequired === 0)!;
    state = {
      ...state,
      acceptedBookingOffers: [mockBooking],
      creator: {
        ...state.creator,
        equipment: { ...state.creator.equipment, computer: 3 },
        vitals: { energy: 100, stamina: 100, hunger: 100, health: 100, stress: 10 },
        channel: { ...state.creator.channel, brandReputation: 50 },
      },
    };
    expect(getEditGridSize(state.creator.equipment.computer, state.creator.skills.editing)).toBe(7);

    // Craft a real 7x7 editing session via START_PRODUCTION + injected conflict board to verify end-to-end payout penalty
    const conflictState: RunState = {
      ...state,
      activeProduction: {
        sessionId: 'qa-conflict-7x7',
        draft: {
          platform: 'youtube',
          primaryNiche: 'travel',
          talentId: 'storytelling',
          supplyTier: 'standard',
          scope: 'standard',
          bookingOfferId: mockBooking.id,
        },
        phase: 'editing',
        filmingChallenge: {
          kind: 'timing_bar',
          title: 'QA',
          prompt: 'QA',
          sweetSpotStart: 0.3,
          sweetSpotEnd: 0.7,
          goldSpotStart: 0.45,
          goldSpotEnd: 0.55,
        },
        filmingScore: 75,
        editGrid: g7,
      },
    };
    const conflictFinished = assertOk(conflictState, { type: 'FINISH_PRODUCTION' });
    const publishedConflict = conflictFinished.recentContent[0]!;
    expect(publishedConflict.bookingPayout).toBe(
      Math.round(mockBooking.payout * BALANCE.content.dramaBookingPayoutFactor),
    );
    expect(conflictFinished.creator.channel.brandReputation).toBeLessThan(50);

    // 5. Take a skill course -> spends calendar days (courseDaysBasic = 2)
    state = resolveInterrupts(conflictFinished);
    state = {
      ...state,
      creator: {
        ...state.creator,
        vitals: { ...state.creator.vitals, energy: 100, stamina: 100, hunger: 100 },
        finances: { ...state.creator.finances, cash: Math.max(state.creator.finances.cash, 2_000) },
      },
    };
    const dayBeforeCourse = state.currentDay ?? 1;
    const skillBeforeCourse = state.creator.skills[firstCourse.targetSkill];
    state = assertOk(state, {
      type: 'TAKE_COURSE',
      payload: { courseId: firstCourse.id },
    });
    expect(state.creator.skills[firstCourse.targetSkill]).toBeGreaterThan(skillBeforeCourse);
    expect(state.currentDay).toBe(dayBeforeCourse + BALANCE.dayCycle.courseDaysBasic);
    assertFiniteCreatorStats(state);

    // 6. Sleep across Day 28 -> settles month end and advances to Month 2 · Day 1
    state = {
      ...state,
      currentMonth: 1,
      currentDay: 28,
      creator: {
        ...state.creator,
        vitals: { energy: 50, stamina: 50, hunger: 80, health: 100, stress: 20 },
      },
    };
    const sleepRollover = sleepNextDay(state);
    expect(sleepRollover.ok).toBe(true);
    if (!sleepRollover.ok) return;
    expect(sleepRollover.state.currentMonth).toBe(2);
    expect(sleepRollover.state.currentDay).toBe(1);
    expect(sleepRollover.report.upkeepPaid).toBeGreaterThan(0);
    assertFiniteCreatorStats(sleepRollover.state);

    // 7. Complete career at exactly 5 years (Month 60, Day 28 -> sleepNextDay ends run as career_completed)
    expect(DEFAULT_GAME_CONFIG.maxYears).toBe(5);
    expect(DEFAULT_GAME_CONFIG.maxCareerMonths).toBe(60);
    const finalDayState: RunState = {
      ...resolveInterrupts(sleepRollover.state),
      currentMonth: 60,
      currentDay: 28,
      creator: {
        ...sleepRollover.state.creator,
        finances: { ...sleepRollover.state.creator.finances, cash: 5_000 },
        vitals: { energy: 80, stamina: 80, hunger: 80, health: 100, stress: 10 },
      },
    };
    const completedRes = sleepNextDay(finalDayState);
    expect(completedRes.ok).toBe(true);
    if (!completedRes.ok) return;
    expect(completedRes.state.isEnded).toBe(true);
    expect(completedRes.state.currentMonth).toBe(60);
    expect(completedRes.state.summary?.endReason).toBe('career_completed');
    expect(completedRes.state.summary?.legacyBreakdown.completionBonus).toBe(30);
    expect(formatCareerDate(completedRes.state.currentMonth, 28).label).toBe(
      'Năm 5 · Tháng 12 · Ngày 28',
    );
  });

  it('guarantees every filming incident strictly matches its allowed context and niche across all 40 combinations', () => {
    expect(FILMING_INCIDENTS.length).toBeGreaterThan(0);
    for (const ctx of ALL_CONTEXTS) {
      for (const niche of ALL_NICHES) {
        const matches = getMatchingFilmingIncidents(ctx, niche);
        expect(matches.length, `Expected at least 1 incident for ${ctx}/${niche}`).toBeGreaterThan(0);
        for (const inc of matches) {
          expect(inc.allowedContexts).toContain(ctx);
          if (inc.allowedNiches && inc.allowedNiches.length > 0) {
            expect(inc.allowedNiches).toContain(niche);
          }
        }
      }
    }
  });

  it('migrates Sprint 1 saved RunState cleanly into Sprint 2A with zero crashes, zero NaN, and working actions', () => {
    const sprint1Save = {
      runNumber: 2,
      seed: 424242,
      rngState: 987654321,
      currentMonth: 18,
      actionPointsRemaining: 2,
      unlockedNiches: ['gaming', 'mukbang', 'travel', 'review'],
      creator: {
        name: 'Legacy Sprint 1 Creator',
        background: 'student',
        employmentStatus: 'student',
        startingNiche: 'gaming',
        talents: ['comedy'],
        vitals: {
          energy: 64,
          health: 88,
          stress: 31,
        },
        finances: {
          cash: 450,
          monthlySalary: 0,
          monthlyUpkeep: 220,
          debtLimit: 500,
          totalRevenue: 1_200,
          familyLoansUsed: 0,
        },
        relationships: {
          family: 70,
          friends: 62,
          partner_collab: 45,
        },
        skills: {
          editing: 18,
          charisma: 12,
          algorithmSeo: 10,
          resilience: 8,
        },
        equipment: {
          camera: 1,
          audio: 0,
          computer: 1,
          lighting: 0,
        },
        environmentTier: 0,
        nicheMastery: {
          gaming: 28,
          mukbang: 5,
          travel: 0,
          review: 0,
          cooking: 0,
          podcast: 0,
          lifestyle: 0,
          education: 0,
        },
        channel: {
          subscribersByPlatform: { tiktok: 1_400, youtube: 420 },
          monetizedPlatforms: { tiktok: false, youtube: false },
          totalSubscribers: 1_820,
          peakSubscribers: 1_820,
          coreFans: 160,
          totalViews: 24_000,
          algorithmTrust: 42,
          brandReputation: 32,
          evergreenBacklogPower: 8,
        },
        activeDevelopmentCardIds: [],
        passiveModifiers: {
          stressGainMultiplier: 1,
          courseExpMultiplier: 1,
          courseCostMultiplier: 0.75,
          supplyCostMultiplier: 1,
          ignoreAudienceDilution: false,
        },
      },
      currentTrend: {
        month: 18,
        topicTitle: 'Speedrun hài',
        hotNiche: 'gaming',
        hotMultiplier: 1.3,
        favoredTalent: 'comedy',
        saturatedNiche: 'review',
        saturatedMultiplier: 0.85,
      },
      activeProduction: null,
      pendingEvent: null,
      pendingBookingOffer: null,
      acceptedBookingOffers: [],
      pendingDevelopmentDraft: null,
      recentContent: [],
      logs: [{ id: 'init-1', month: 1, kind: 'system', message: 'Legacy run start' }],
      isEnded: false,
      summary: null,
    };

    const migrated = migrateRunState(sprint1Save);
    expect(migrated).not.toBeNull();
    if (!migrated) return;

    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.currentMonth).toBe(18);
    expect(migrated.currentDay).toBe(1);
    expect(migrated.rngState).toBe(987654321);
    expect(migrated.sourceLibrary).toEqual([]);
    expect(migrated.creator.foodInventory).toEqual({});
    expect(migrated.creator.vitals.stamina).toBe(64);
    expect(migrated.creator.vitals.energy).toBe(64);
    expect(migrated.creator.vitals.hunger).toBe(BALANCE.dayCycle.initialHunger);
    assertFiniteCreatorStats(migrated);

    // Ensure migrated Sprint 1 save runs Sprint 2A actions seamlessly
    let next = assertOk(migrated, {
      type: 'BUY_MEAL',
      payload: { mealId: 'street_banh_mi', quantity: 1, eatImmediately: true },
    });
    next = assertOk(next, {
      type: 'FILM_SOURCE',
      payload: { context: 'pc_desk', niche: 'gaming', role: 'aroll', supplyTier: 'budget' },
    });
    next = assertOk(next, { type: 'SLEEP_NEXT_DAY' });
    expect(next.currentDay).toBe(2);
    expect(next.sourceLibrary?.length).toBe(1);
    assertFiniteCreatorStats(next);

    // Corrupted Sprint 1 save with NaN / extreme values should sanitize cleanly without NaN
    const corruptedSprint1 = {
      ...sprint1Save,
      currentMonth: 96, // old 8-year save beyond new 5-year cap
      creator: {
        ...sprint1Save.creator,
        vitals: { energy: Number.NaN, health: Number.NaN, stress: Number.POSITIVE_INFINITY },
        finances: {
          ...sprint1Save.creator.finances,
          cash: -99999,
          debtLimit: Number.NaN,
        },
      },
    };
    const sanitized = migrateRunState(corruptedSprint1);
    expect(sanitized).not.toBeNull();
    if (!sanitized) return;
    expect(sanitized.currentMonth).toBe(60);
    expect(sanitized.creator.finances.cash).toBe(-DEFAULT_GAME_CONFIG.baseDebtLimit);
    assertFiniteCreatorStats(sanitized);
  });
});
