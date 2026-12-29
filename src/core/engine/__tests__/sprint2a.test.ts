import { describe, expect, it } from 'vitest';
import type {
  BookingOffer,
  EditBlock,
  EditGridSize,
  RunState,
} from '@game-types/index';
import { LARGE_POLYOMINO_IDS, POLYOMINO_TEMPLATES, SHAPES, getPolyominoTemplate } from '../../data/blocks';
import { FILMING_INCIDENTS } from '../../data/cardsAndEvents';
import { MEALS } from '../../data/meals';
import { PLATFORMS } from '../../data/platforms';
import {
  DEFAULT_GAME_CONFIG,
  autoPackBlocks,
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
  rotateTrayBlockInGrid,
  scoreContextMiniGame,
  scoreEditGrid,
  sleepNextDay,
} from '../../index';
import { createRng } from '../../rng';
import { simulateContentPerformance } from '../contentSimulator';
import { ALL_FILMING_CONTEXTS } from '../sourceLibrary';

function isOrthogonallyConnected(shape: ReadonlyArray<{ row: number; col: number }>): boolean {
  if (shape.length <= 1) return true;
  const set = new Set(shape.map((c) => `${c.row},${c.col}`));
  const visited = new Set<string>();
  const queue = [shape[0]!];
  visited.add(`${shape[0]!.row},${shape[0]!.col}`);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const key = `${cur.row + dr},${cur.col + dc}`;
      if (set.has(key) && !visited.has(key)) {
        visited.add(key);
        queue.push({ row: cur.row + dr, col: cur.col + dc });
      }
    }
  }
  return visited.size === shape.length;
}

describe('Sprint 2A Core Gameplay Engine', () => {
  it('configures 5-year (60m x 28d) horizon, 16-slot storage, and ~35% lower monetization gates', () => {
    expect(DEFAULT_GAME_CONFIG.maxYears).toBe(5);
    expect(DEFAULT_GAME_CONFIG.maxCareerMonths).toBe(60);
    expect(DEFAULT_GAME_CONFIG.daysPerMonth).toBe(28);
    expect(DEFAULT_GAME_CONFIG.maxSourceStorage).toBe(16);

    const yt = PLATFORMS.find((p) => p.id === 'youtube')!;
    const tt = PLATFORMS.find((p) => p.id === 'tiktok')!;
    expect(yt.monetizationThreshold).toBe(650);
    expect(tt.monetizationThreshold).toBe(6_500);

    const catalog = getCatalog();
    expect(catalog.meals).toBe(MEALS);
    expect(catalog.filmingIncidents).toBe(FILMING_INCIDENTS);
    expect(catalog.polyominoTemplates).toBe(POLYOMINO_TEMPLATES);

    expect(formatCareerDate(1, 15)).toEqual({
      year: 1,
      monthOfYear: 1,
      dayOfMonth: 15,
      label: 'Năm 1 · Tháng 1 · Ngày 15',
    });
  });

  it('handles sleepNextDay, hunger penalties (<25), Day 28 -> Month end settlement, and Month 60 completion', () => {
    const meta = createInitialMetaState();
    const run = createNewRun(meta, {
      creatorName: 'Daily Runner',
      background: 'office_worker',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 101,
    });
    expect(run.schemaVersion).toBe(3);
    expect(run.currentDay).toBe(1);
    expect(run.creator.vitals.stamina).toBe(run.creator.vitals.energy);
    expect(run.creator.vitals.hunger).toBe(80);

    // 1. Sleep with full hunger vs hungry (<25): hungry recovers less stamina & increases stress
    const tiredWellFed: RunState = {
      ...run,
      creator: {
        ...run.creator,
        vitals: { energy: 10, stamina: 10, hunger: 75, health: 100, stress: 20 },
      },
    };
    const tiredHungry: RunState = {
      ...run,
      creator: {
        ...run.creator,
        vitals: { energy: 10, stamina: 10, hunger: 18, health: 100, stress: 20 },
      },
    };
    const resFed = sleepNextDay(tiredWellFed);
    const resHungry = sleepNextDay(tiredHungry);
    expect(resFed.ok && resHungry.ok).toBe(true);
    if (!resFed.ok || !resHungry.ok) return;

    expect(resFed.state.currentDay).toBe(2);
    expect(resFed.state.creator.vitals.stamina!).toBeGreaterThan(
      resHungry.state.creator.vitals.stamina!,
    );
    expect(resHungry.state.creator.vitals.stress).toBeGreaterThan(
      resFed.state.creator.vitals.stress,
    );
    expect(resHungry.state.creator.vitals.health).toBeLessThan(100);

    // 2. Sleeping on Day 28 triggers monthly settlement and transitions to Month 2 Day 1
    const day28: RunState = {
      ...run,
      currentDay: 28,
      creator: { ...run.creator, finances: { ...run.creator.finances, cash: 2_000 } },
    };
    const crossMonth = dispatchAction(day28, { type: 'SLEEP_NEXT_DAY' });
    expect(crossMonth.ok).toBe(true);
    if (!crossMonth.ok) return;
    expect(crossMonth.state.currentMonth).toBe(2);
    expect(crossMonth.state.currentDay).toBe(1);
    expect(crossMonth.report.upkeepPaid).toBe(300);
    expect(crossMonth.report.salaryEarned).toBe(600);

    // 3. Sleeping past Month 60 Day 28 completes the 5-year career
    const month60Day28: RunState = {
      ...run,
      currentMonth: 60,
      currentDay: 28,
      creator: { ...run.creator, finances: { ...run.creator.finances, cash: 5_000 } },
    };
    const finished = sleepNextDay(month60Day28);
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    expect(finished.state.isEnded).toBe(true);
    expect(finished.state.summary?.endReason).toBe('career_completed');
  });

  it('buys and eats meals safely (blocks negative cash, restores hunger & stamina, handles MEAL_NOT_OWNED)', () => {
    const run = createNewRun(createInitialMetaState(), {
      creatorName: 'Foodie',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 12,
    });
    const hungryRun: RunState = {
      ...run,
      creator: {
        ...run.creator,
        vitals: { energy: 25, stamina: 25, hunger: 15, health: 90, stress: 40 },
        finances: { ...run.creator.finances, cash: 100 },
        foodInventory: {},
      },
    };

    // Cannot buy feast (280) with 100 cash -> INSUFFICIENT_FUNDS
    const tooExpensive = dispatchAction(hungryRun, {
      type: 'BUY_MEAL',
      payload: { mealId: 'recovery_feast', quantity: 1 },
    });
    expect(tooExpensive.ok).toBe(false);
    if (!tooExpensive.ok) expect(tooExpensive.errorCode).toBe('INSUFFICIENT_FUNDS');

    // Eating unowned meal -> MEAL_NOT_OWNED
    const notOwned = dispatchAction(hungryRun, {
      type: 'EAT_MEAL',
      payload: { mealId: 'home_cooked' },
    });
    expect(notOwned.ok).toBe(false);
    if (!notOwned.ok) expect(notOwned.errorCode).toBe('MEAL_NOT_OWNED');

    // Buy home_cooked (80) to inventory, then eat it
    const bought = dispatchAction(hungryRun, {
      type: 'BUY_MEAL',
      payload: { mealId: 'home_cooked', quantity: 1 },
    });
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.state.creator.finances.cash).toBe(20);
    expect(bought.state.creator.foodInventory?.home_cooked).toBe(1);

    const eaten = dispatchAction(bought.state, {
      type: 'EAT_MEAL',
      payload: { mealId: 'home_cooked' },
    });
    expect(eaten.ok).toBe(true);
    if (!eaten.ok) return;
    expect(eaten.state.creator.vitals.hunger!).toBeGreaterThan(15);
    expect(eaten.state.creator.vitals.stamina!).toBeGreaterThan(25);
    expect(eaten.state.creator.foodInventory?.home_cooked).toBeUndefined();
  });

  it('filters filming incidents strictly by context + niche, supports all 5 context mini-games, and creates Drama sources via filmAsDrama', () => {
    // 1. Every incident has allowedContexts and at least one filmAsDrama option
    for (const inc of FILMING_INCIDENTS) {
      expect(inc.allowedContexts.length).toBeGreaterThan(0);
      expect(inc.options.some((o) => o.filmAsDrama === true)).toBe(true);
    }

    // 2. Travel outdoor_trip NEVER returns PC combat lag or kitchen incidents
    const outdoorTravel = getMatchingFilmingIncidents('outdoor_trip', 'travel');
    expect(outdoorTravel.length).toBeGreaterThan(0);
    expect(outdoorTravel.every((i) => i.allowedContexts.includes('outdoor_trip'))).toBe(true);
    expect(outdoorTravel.some((i) => i.id === 'pc_lag_combat')).toBe(false);
    expect(outdoorTravel.some((i) => i.id === 'kitchen_spicy_choke')).toBe(false);

    // 3. PC Desk + review NEVER returns gaming-only pc_lag_combat
    const pcReview = getMatchingFilmingIncidents('pc_desk', 'review');
    expect(pcReview.length).toBeGreaterThan(0);
    expect(pcReview.some((i) => i.id === 'pc_lag_combat')).toBe(false);

    // 4. All 5 context mini-games return valid 0..100 scores
    const run = createNewRun(createInitialMetaState(), {
      creatorName: 'Director',
      background: 'freelancer',
      startingNiche: 'travel',
      startingTalent: 'storytelling',
      seed: 77,
    });
    for (const ctx of ALL_FILMING_CONTEXTS) {
      const low = scoreContextMiniGame(ctx, 0.1, run.creator);
      const high = scoreContextMiniGame(ctx, 0.95, run.creator);
      expect(high.score).toBeGreaterThan(low.score);
      expect(high.isCritical).toBe(true);
    }

    // 5. Outdoor filming spends 1-2 days + travel cost and stores VideoSource in sourceLibrary
    const richRun: RunState = {
      ...run,
      creator: { ...run.creator, finances: { ...run.creator.finances, cash: 5_000 } },
    };
    const filmedOutdoor = dispatchAction(richRun, {
      type: 'FILM_SOURCE',
      payload: { context: 'outdoor_trip', niche: 'travel', role: 'aroll', supplyTier: 'standard' },
    });
    expect(filmedOutdoor.ok).toBe(true);
    if (!filmedOutdoor.ok) return;
    expect(filmedOutdoor.state.currentDay).toBe(3); // travel outdoor takes 2 days (Day 1 -> Day 3)
    expect(filmedOutdoor.state.sourceLibrary).toHaveLength(1);
    expect(filmedOutdoor.report.createdSource?.role).toBe('outdoor');

    // 6. Film a 2nd source, edit from 2 sources, and verify sources are consumed on FINISH_PRODUCTION
    const filmedHook = dispatchAction(filmedOutdoor.state, {
      type: 'FILM_SOURCE',
      payload: { context: 'sofa', niche: 'travel', role: 'hook', supplyTier: 'budget' },
    });
    expect(filmedHook.ok).toBe(true);
    if (!filmedHook.ok) return;
    expect(filmedHook.state.sourceLibrary).toHaveLength(2);

    const srcIds = filmedHook.state.sourceLibrary!.map((s) => s.id);
    const editStarted = dispatchAction(filmedHook.state, {
      type: 'START_EDIT_FROM_SOURCES',
      payload: {
        platform: 'youtube',
        primaryNiche: 'travel',
        talentId: 'storytelling',
        scope: 'standard',
        sourceIds: srcIds,
      },
    });
    expect(editStarted.ok).toBe(true);
    if (!editStarted.ok) return;
    expect(editStarted.state.activeProduction?.phase).toBe('editing');

    const packed = dispatchAction(editStarted.state, { type: 'AUTO_PACK_EDIT_GRID' });
    expect(packed.ok).toBe(true);
    if (!packed.ok) return;

    const finished = dispatchAction(packed.state, { type: 'FINISH_PRODUCTION' });
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    expect(finished.state.sourceLibrary).toHaveLength(0);

    // 7. Storage cap 16 returns SOURCE_STORAGE_FULL and DELETE_SOURCE frees space
    const fullLibState: RunState = {
      ...richRun,
      sourceLibrary: Array.from({ length: 16 }, (_, idx) => ({
        id: `s-${idx}`,
        context: 'pc_desk',
        niche: 'gaming',
        role: 'aroll',
        quality: 70,
        isDrama: false,
        createdMonth: 1,
        shapeId: 'bar_1x2',
      })),
    };
    const overflow = dispatchAction(fullLibState, {
      type: 'FILM_SOURCE',
      payload: { context: 'pc_desk', niche: 'gaming', role: 'broll', supplyTier: 'budget' },
    });
    expect(overflow.ok).toBe(false);
    if (!overflow.ok) expect(overflow.errorCode).toBe('SOURCE_STORAGE_FULL');

    const deleted = dispatchAction(fullLibState, {
      type: 'DELETE_SOURCE',
      payload: { sourceId: 's-0' },
    });
    expect(deleted.ok).toBe(true);
    if (deleted.ok) expect(deleted.state.sourceLibrary).toHaveLength(15);
  });

  it('validates 7 large 5-6 cell polyominoes, 4x4..7x7 sizing, lockedRotation, and Block-Edit adjacency rules', () => {
    // 1. 4x4..7x7 grid scaling
    expect(getEditGridSize(0, 5)).toBe(4);
    expect(getEditGridSize(1, 5)).toBe(5);
    expect(getEditGridSize(0, 20)).toBe(5);
    expect(getEditGridSize(2, 5)).toBe(6);
    expect(getEditGridSize(3, 5)).toBe(7);
    expect(getEditGridSize(0, 75)).toBe(7);

    // 2. All 7 large polyominoes have 5-6 cells, orthogonal connectivity, and normalized origin (0,0)
    expect(LARGE_POLYOMINO_IDS).toHaveLength(7);
    for (const id of LARGE_POLYOMINO_IDS) {
      const tpl = getPolyominoTemplate(id);
      expect(tpl.shape).toHaveLength(tpl.cellCount);
      expect(tpl.cellCount === 5 || tpl.cellCount === 6).toBe(true);
      expect(Math.min(...tpl.shape.map((c) => c.row))).toBe(0);
      expect(Math.min(...tpl.shape.map((c) => c.col))).toBe(0);
      expect(isOrthogonallyConnected(tpl.shape)).toBe(true);
    }

    // 3. lockedRotation blocks rotation and is respected by autoPackBlocks on 7x7 boards
    const lockedDrama: EditBlock = {
      id: 'drama-1',
      label: 'Drama C6',
      category: 'scene',
      shape: SHAPES.c6,
      baseScore: 90,
      rotation: 0,
      role: 'drama',
      shapeId: 'c_6',
      lockedRotation: true,
    };
    const gridLocked = createEditGridState(7 as EditGridSize, [lockedDrama]);
    const rotAttempt = rotateTrayBlockInGrid(gridLocked, 'drama-1');
    expect(rotAttempt.ok).toBe(false);
    if (!rotAttempt.ok) expect(rotAttempt.locked).toBe(true);

    const packed7 = autoPackBlocks(gridLocked);
    expect(packed7.placed).toHaveLength(1);
    expect(packed7.placed[0]!.block.rotation).toBe(0);
    expect(packed7.placed[0]!.block.shape).toEqual(SHAPES.c6);

    // 4. Adjacency rules: audio+hook (+8), broll+outdoor (+8), drama+hook (+6 & viralBonus), drama+booking (-12 penalty)
    const hookBlock: EditBlock = {
      id: 'hook',
      label: 'Hook',
      category: 'scene',
      shape: SHAPES.single,
      baseScore: 20,
      rotation: 0,
      role: 'hook',
    };
    const audioBlock: EditBlock = {
      id: 'audio',
      label: 'Audio',
      category: 'music',
      shape: SHAPES.single,
      baseScore: 20,
      rotation: 0,
      role: 'audio',
    };
    const brollBlock: EditBlock = {
      id: 'broll',
      label: 'B-Roll',
      category: 'effect',
      shape: SHAPES.single,
      baseScore: 20,
      rotation: 0,
      role: 'broll',
    };
    const outdoorBlock: EditBlock = {
      id: 'outdoor',
      label: 'Outdoor',
      category: 'scene',
      shape: SHAPES.single,
      baseScore: 20,
      rotation: 0,
      role: 'outdoor',
    };
    const dramaBlock: EditBlock = {
      id: 'drama',
      label: 'Drama',
      category: 'scene',
      shape: SHAPES.single,
      baseScore: 20,
      rotation: 0,
      role: 'drama',
    };
    const bookingBlock: EditBlock = {
      id: 'booking',
      label: 'Booking',
      category: 'booking',
      shape: SHAPES.single,
      baseScore: 0,
      rotation: 0,
      role: 'booking',
      bookingOfferId: 'bk-clean',
    };

    // Positive combo board: hook(0,0) touches audio(0,1) and drama(1,0); broll(2,0) touches outdoor(2,1)
    let comboGrid = createEditGridState(4, [hookBlock, audioBlock, dramaBlock, brollBlock, outdoorBlock]);
    comboGrid = (placeBlockOnGrid(comboGrid, 'hook', { row: 0, col: 0 }) as { ok: true; grid: typeof comboGrid }).grid;
    comboGrid = (placeBlockOnGrid(comboGrid, 'audio', { row: 0, col: 1 }) as { ok: true; grid: typeof comboGrid }).grid;
    comboGrid = (placeBlockOnGrid(comboGrid, 'drama', { row: 1, col: 0 }) as { ok: true; grid: typeof comboGrid }).grid;
    comboGrid = (placeBlockOnGrid(comboGrid, 'broll', { row: 2, col: 0 }) as { ok: true; grid: typeof comboGrid }).grid;
    comboGrid = (placeBlockOnGrid(comboGrid, 'outdoor', { row: 2, col: 1 }) as { ok: true; grid: typeof comboGrid }).grid;

    const comboAdj = evaluateAdjacencyBonuses(comboGrid);
    expect(comboAdj.hasDramaHookCombo).toBe(true);
    expect(comboAdj.totalViralBonus).toBeGreaterThan(0);
    expect(comboAdj.adjacencyScoreDelta).toBe(8 + 6 + 8); // audio+hook + drama+hook + broll+outdoor
    expect(scoreEditGrid(comboGrid).adjacencyLogs).toHaveLength(3);

    // Conflict board: drama(0,0) touches booking(0,1) -> -12 penalty & reduced booking payout/reputation in simulator
    let conflictGrid = createEditGridState(4, [dramaBlock, bookingBlock]);
    conflictGrid = (placeBlockOnGrid(conflictGrid, 'drama', { row: 0, col: 0 }) as { ok: true; grid: typeof conflictGrid }).grid;
    conflictGrid = (placeBlockOnGrid(conflictGrid, 'booking', { row: 0, col: 1 }) as { ok: true; grid: typeof conflictGrid }).grid;

    const conflictBreakdown = scoreEditGrid(conflictGrid);
    expect(conflictBreakdown.adjacencyScoreDelta).toBe(-12);
    expect(conflictBreakdown.adjacencyLogs?.[0]?.isPenalty).toBe(true);

    const cleanBooking: BookingOffer = {
      id: 'bk-clean',
      sponsorName: 'Brand Sạch',
      title: 'Tài trợ',
      description: 'An toàn',
      riskTier: 'clean',
      payout: 400,
      backlashChance: 0,
      reputationDeltaOnSafe: 2,
      reputationDeltaOnBacklash: 0,
      stressDeltaOnBacklash: 0,
      blockWidth: 1,
      blockHeight: 1,
      expiresAtMonth: 5,
    };
    const simState = {
      ...createNewRun(createInitialMetaState(), {
        creatorName: 'Adj Sim',
        background: 'freelancer',
        startingNiche: 'gaming',
        startingTalent: 'comedy',
        seed: 9,
      }),
      acceptedBookingOffers: [cleanBooking],
    };
    const simConflict = simulateContentPerformance({
      state: simState,
      contentId: 'adj-1',
      draft: {
        platform: 'youtube',
        primaryNiche: 'gaming',
        talentId: 'comedy',
        supplyTier: 'budget',
        scope: 'standard',
        bookingOfferId: cleanBooking.id,
      },
      supplyCost: 20,
      filmingScore: 70,
      editScore: conflictBreakdown.totalEditScore,
      editBreakdown: conflictBreakdown,
      bookingOffer: cleanBooking,
      rng: createRng(9),
    });
    expect(simConflict.result.bookingPayout).toBe(300); // 400 * 0.75 penalty
    expect(simConflict.updatedCreator.channel.brandReputation).toBeLessThan(
      simState.creator.channel.brandReputation,
    );
  });

  it('migrates Sprint 1 saves to Sprint 2A cleanly without NaN or corrupted debt', () => {
    const base = createNewRun(createInitialMetaState(), {
      creatorName: 'Legacy Save',
      background: 'office_worker',
      startingNiche: 'review',
      startingTalent: 'deep_dive',
      seed: 42,
    });
    // Simulate a Sprint 1 save (no schemaVersion, no currentDay, no stamina/hunger, NaN cash & month 80)
    const legacyRaw = {
      ...base,
      schemaVersion: undefined,
      currentMonth: 80,
      currentDay: undefined,
      sourceLibrary: undefined,
      creator: {
        ...base.creator,
        vitals: { energy: 64, health: 88, stress: Number.NaN },
        finances: { ...base.creator.finances, cash: -99999, debtLimit: 500 },
        foodInventory: undefined,
      },
    };

    const migrated = migrateRunState(legacyRaw);
    expect(migrated).not.toBeNull();
    if (!migrated) return;

    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.currentMonth).toBe(60); // clamped to 5-year cap
    expect(migrated.currentDay).toBe(1);
    expect(migrated.sourceLibrary).toEqual([]);
    expect(migrated.creator.vitals.stamina).toBe(64);
    expect(migrated.creator.vitals.hunger).toBe(80);
    expect(Number.isFinite(migrated.creator.vitals.stress)).toBe(true);
    expect(migrated.creator.finances.cash).toBe(-500); // clamped to -debtLimit
    expect(migrated.creator.foodInventory).toEqual({});
    expect(migrateRunState(null)).toBeNull();
  });
});
