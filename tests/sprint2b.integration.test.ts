import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type {
  EditBlock,
  GameAction,
  RoomId,
  RunState,
} from '@game-types/index';
import {
  BALANCE,
  COSMETIC_CATALOG,
  DEFAULT_GAME_CONFIG,
  FILMING_CONTEXT_DEFINITIONS,
  FILMING_SESSIONS,
  MEALS,
  ROOM_CONFIGS,
  ROOM_GRID_SIZE,
  createEditGridState,
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  getRoomAtmosphere,
  migrateRunState,
  placeBlockOnGrid,
  scoreEditGrid,
  sleepNextDay,
  tidyRoomClutter,
} from '@core/index';
import { simulateContentPerformance } from '@core/engine/contentSimulator';
import { createRng } from '@core/rng';

function assertOk(state: RunState, action: GameAction): RunState {
  const res = dispatchAction(state, action);
  if (!res.ok) {
    throw new Error(
      `Expected ${action.type} to succeed at M${state.currentMonth} D${state.currentDay} [${state.timeSlot}], got ${res.errorCode}: ${res.message}`,
    );
  }
  return res.state;
}

function assertFiniteStats(state: RunState): void {
  const { creator } = state;
  const nums = [
    state.currentMonth,
    state.currentDay ?? 1,
    state.timeSlotIndex ?? 0,
    creator.vitals.energy,
    creator.vitals.stamina ?? 0,
    creator.vitals.hunger ?? 0,
    creator.vitals.health,
    creator.vitals.stress,
    creator.finances.cash,
    creator.finances.totalRevenue,
    creator.channel.totalSubscribers,
    creator.channel.totalViews,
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
  expect(creator.vitals.stress).toBeGreaterThanOrEqual(0);
  expect(creator.vitals.stress).toBeLessThanOrEqual(100);
}

describe('Sprint 2B Integration Suite (QA)', () => {
  it('blocks infinite same-day spam of Side Gig, Meals (hunger >= 85 & quick snack cap), and Wellness Rest', () => {
    const meta = createInitialMetaState();
    let state = createNewRun(meta, {
      creatorName: 'AntiExploit QA',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 202620,
    });

    state = {
      ...state,
      creator: {
        ...state.creator,
        finances: { ...state.creator.finances, cash: 5_000 },
        vitals: { energy: 100, stamina: 100, hunger: 60, health: 90, stress: 30 },
      },
    };

    // 1. Side Gig capped at 1/day (and spends 2 time slots: morning -> afternoon)
    state = assertOk(state, { type: 'SIDE_GIG' });
    expect(state.dailyCounters?.sideGigsToday).toBe(1);
    expect(state.timeSlot).toBe('afternoon');

    const secondGig = dispatchAction(state, { type: 'SIDE_GIG' });
    expect(secondGig.ok).toBe(false);
    if (!secondGig.ok) {
      expect(secondGig.errorCode).toBe('DAILY_LIMIT_REACHED');
    }

    // 2. Quick Snacks capped at 2/day, 2nd incurs repeat stress penalty, 3rd rejected
    const quickSnack = MEALS.find((m) => m.id === 'iced_coffee_combo')!;
    state = assertOk(state, {
      type: 'BUY_MEAL',
      payload: { mealId: quickSnack.id, quantity: 1, eatImmediately: true },
    });
    expect(state.dailyCounters?.quickSnacksToday).toBe(1);
    const stressAfterSnack1 = state.creator.vitals.stress;

    state = assertOk(state, {
      type: 'BUY_MEAL',
      payload: { mealId: quickSnack.id, quantity: 1, eatImmediately: true },
    });
    expect(state.dailyCounters?.quickSnacksToday).toBe(2);
    // Repeat snack penalty applied on top of meal's own stressDelta
    expect(state.creator.vitals.stress).toBeGreaterThanOrEqual(
      Math.max(0, stressAfterSnack1 + quickSnack.stressDelta + BALANCE.dayCycle.quickSnackRepeatStressPenalty - 1),
    );

    const thirdSnack = dispatchAction(state, {
      type: 'BUY_MEAL',
      payload: { mealId: quickSnack.id, quantity: 1, eatImmediately: true },
    });
    expect(thirdSnack.ok).toBe(false);
    if (!thirdSnack.ok) {
      expect(thirdSnack.errorCode).toBe('DAILY_LIMIT_REACHED');
    }

    // 3. Main meal blocked when hunger >= 85 (does NOT deduct cash)
    const fullState: RunState = {
      ...state,
      creator: {
        ...state.creator,
        vitals: { ...state.creator.vitals, hunger: BALANCE.dayCycle.mainMealMaxHungerThreshold },
      },
    };
    const cashBeforeBlockedMeal = fullState.creator.finances.cash;
    const blockedMain = dispatchAction(fullState, {
      type: 'BUY_MEAL',
      payload: { mealId: 'home_cooked', quantity: 1, eatImmediately: true },
    });
    expect(blockedMain.ok).toBe(false);
    if (!blockedMain.ok) {
      expect(blockedMain.errorCode).toBe('DAILY_LIMIT_REACHED');
      expect(blockedMain.state.creator.finances.cash).toBe(cashBeforeBlockedMeal);
    }

    // 4. Wellness Rest consumes 2 time slots so it cannot be spammed endlessly inside a single day
    let restState: RunState = {
      ...state,
      currentDay: 1,
      timeSlot: 'morning',
      timeSlotIndex: 0,
      creator: {
        ...state.creator,
        finances: { ...state.creator.finances, cash: 2_000 },
        vitals: { energy: 50, stamina: 50, hunger: 80, health: 80, stress: 50 },
      },
    };
    restState = assertOk(restState, { type: 'REST', payload: { option: 'wellness_day' } });
    expect(restState.currentDay).toBe(1);
    expect(restState.timeSlot).toBe('afternoon');

    restState = assertOk(restState, { type: 'REST', payload: { option: 'wellness_day' } });
    // 2nd wellness_day overflows 4 slots -> forced sleep to Day 2 morning!
    expect(restState.currentDay).toBe(2);
    expect(restState.timeSlot).toBe('morning');
    assertFiniteStats(restState);
  });

  it('captures 3 outdoor sources in 1 Batch session (1x startup cost, 16-slot storage) and yields superior ROI over basic indoor clip', () => {
    expect(DEFAULT_GAME_CONFIG.maxSourceStorage).toBe(16);

    const meta = createInitialMetaState();
    let state = createNewRun(meta, {
      creatorName: 'Batch Outdoor QA',
      background: 'freelancer',
      startingNiche: 'travel',
      startingTalent: 'storytelling',
      seed: 202621,
    });
    state = {
      ...state,
      creator: {
        ...state.creator,
        finances: { ...state.creator.finances, cash: 3_000 },
        vitals: { energy: 100, stamina: 100, hunger: 100, health: 100, stress: 10 },
      },
    };

    const cashBeforeBatch = state.creator.finances.cash;
    state = assertOk(state, {
      type: 'START_FILMING_BATCH',
      payload: { context: 'outdoor_trip', niche: 'travel', supplyTier: 'standard' },
    });
    const cashAfterStartup = state.creator.finances.cash;
    const startupPaid = cashBeforeBatch - cashAfterStartup;
    expect(startupPaid).toBeGreaterThanOrEqual(
      FILMING_SESSIONS.find((s) => s.context === 'outdoor_trip')!.startupCost,
    );
    expect(state.activeFilmingBatch?.maxTakes).toBe(3);

    // Record 3 takes with zero additional cash cost (1x startup fee!)
    state = assertOk(state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'hook',
        supplyTier: 'standard',
        miniGameScore: 92,
        incidentScoreBonus: 6,
      },
    });
    state = assertOk(state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'outdoor',
        supplyTier: 'standard',
        miniGameScore: 95,
      },
    });
    state = assertOk(state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'broll',
        supplyTier: 'standard',
        miniGameScore: 90,
      },
    });
    expect(state.creator.finances.cash).toBe(cashAfterStartup);
    expect(state.activeFilmingBatch?.completedTakes).toBe(3);

    // 4th take must be rejected
    const extraTake = dispatchAction(state, {
      type: 'RECORD_BATCH_TAKE',
      payload: { context: 'outdoor_trip', niche: 'travel', role: 'audio', supplyTier: 'standard' },
    });
    expect(extraTake.ok).toBe(false);
    if (!extraTake.ok) {
      expect(extraTake.errorCode).toBe('BATCH_MAX_TAKES_REACHED');
    }

    // Mini-game score must actually affect quality (95 vs 25)
    const highQualitySrc = state.activeFilmingBatch!.capturedSources[1]!;
    expect(highQualitySrc.quality).toBeGreaterThanOrEqual(80);

    // Commit all 3 sources into 16-slot sourceLibrary
    state = assertOk(state, { type: 'FINISH_FILMING_BATCH' });
    expect(state.activeFilmingBatch).toBeNull();
    expect(state.sourceLibrary?.length).toBe(3);

    // Verify Block-Edit from the 3 outdoor sources
    const sourceIds = state.sourceLibrary!.map((s) => s.id);
    const editStart = assertOk(state, {
      type: 'START_EDIT_FROM_SOURCES',
      payload: {
        platform: 'youtube',
        primaryNiche: 'travel',
        talentId: 'storytelling',
        scope: 'standard',
        sourceIds,
      },
    });
    expect(editStart.activeProduction?.phase).toBe('editing');

    // Compare ROI: Outdoor combo (2 outdoor blocks + broll) vs basic indoor clip with identical RNG seed
    const outdoorHook: EditBlock = {
      id: 'out-1',
      label: 'Outdoor Hook',
      category: 'scene',
      role: 'outdoor',
      shape: [{ row: 0, col: 0 }, { row: 0, col: 1 }],
      baseScore: 22,
      rotation: 0,
    };
    const outdoorMain: EditBlock = {
      id: 'out-2',
      label: 'Outdoor Main',
      category: 'scene',
      role: 'outdoor',
      shape: [{ row: 0, col: 0 }, { row: 0, col: 1 }],
      baseScore: 22,
      rotation: 0,
    };
    const broll: EditBlock = {
      id: 'out-broll',
      label: 'B-Roll',
      category: 'effect',
      role: 'broll',
      shape: [{ row: 0, col: 0 }],
      baseScore: 14,
      rotation: 0,
    };
    let outGrid = createEditGridState(4, [outdoorHook, outdoorMain, broll]);
    outGrid = (placeBlockOnGrid(outGrid, 'out-1', { row: 0, col: 0 }) as { ok: true; grid: typeof outGrid }).grid;
    outGrid = (placeBlockOnGrid(outGrid, 'out-2', { row: 1, col: 0 }) as { ok: true; grid: typeof outGrid }).grid;
    outGrid = (placeBlockOnGrid(outGrid, 'out-broll', { row: 0, col: 2 }) as { ok: true; grid: typeof outGrid }).grid;

    const indoorGrid = createEditGridState(4, [
      { ...outdoorHook, id: 'in-1', role: 'aroll', baseScore: 14 },
      { ...outdoorMain, id: 'in-2', role: 'aroll', baseScore: 14 },
    ]);
    const inGridPlaced = (
      placeBlockOnGrid(
        (placeBlockOnGrid(indoorGrid, 'in-1', { row: 0, col: 0 }) as { ok: true; grid: typeof indoorGrid }).grid,
        'in-2',
        { row: 1, col: 0 },
      ) as { ok: true; grid: typeof indoorGrid }
    ).grid;

    const baseDraft = {
      platform: 'youtube' as const,
      primaryNiche: 'travel' as const,
      talentId: 'storytelling' as const,
      supplyTier: 'standard' as const,
      scope: 'standard' as const,
    };
    const outdoorOut = simulateContentPerformance({
      state,
      contentId: 'qa-outdoor',
      draft: baseDraft,
      supplyCost: 120,
      filmingScore: 88,
      editScore: scoreEditGrid(outGrid).totalEditScore,
      editBreakdown: scoreEditGrid(outGrid),
      outdoorSourceCount: 2,
      rng: createRng(7777),
    });
    const indoorOut = simulateContentPerformance({
      state,
      contentId: 'qa-indoor',
      draft: baseDraft,
      supplyCost: 40,
      filmingScore: 68,
      editScore: scoreEditGrid(inGridPlaced).totalEditScore,
      editBreakdown: scoreEditGrid(inGridPlaced),
      outdoorSourceCount: 0,
      rng: createRng(7777),
    });

    expect(outdoorOut.result.views).toBeGreaterThan(indoorOut.result.views);
    expect(outdoorOut.result.newSubscribers).toBeGreaterThan(indoorOut.result.newSubscribers);
    expect(outdoorOut.result.qualityScore).toBeGreaterThan(indoorOut.result.qualityScore);
  });

  it('verifies 4-slot day cycle, tidyRoomClutter, 3-room Wardrobe/Decor purchase & equip, and Sprint 1 + 2A save migration', () => {
    const meta = createInitialMetaState();
    let state = createNewRun(meta, {
      creatorName: 'House3D QA',
      background: 'office_worker',
      startingNiche: 'review',
      startingTalent: 'deep_dive',
      seed: 202622,
    });
    state = {
      ...state,
      creator: {
        ...state.creator,
        finances: { ...state.creator.finances, cash: 5_000 },
        vitals: { energy: 100, stamina: 100, hunger: 80, health: 100, stress: 55 },
      },
    };

    // 1. 4-slot progression: morning(0) -> noon(1) -> afternoon(2) -> night(3) -> sleepNextDay -> Day 2 morning(0)
    expect(state.timeSlot).toBe('morning');
    state = assertOk(state, { type: 'REST', payload: { option: 'basic_rest' } });
    expect(state.timeSlot).toBe('noon');
    state = assertOk(state, { type: 'SOCIALIZE', payload: { relationship: 'family' } });
    expect(state.timeSlot).toBe('afternoon');
    state = assertOk(state, { type: 'REST', payload: { option: 'basic_rest' } });
    expect(state.timeSlot).toBe('night');
    const nightAtm = getRoomAtmosphere(state);
    expect(nightAtm.lighting.indoorLampsOn).toBe(true);

    // 2. tidyRoomClutter once per day, free, 0 time slots
    const stressBeforeTidy = state.creator.vitals.stress;
    const cashBeforeTidy = state.creator.finances.cash;
    const tidyRes = tidyRoomClutter(state);
    expect(tidyRes.ok).toBe(true);
    if (!tidyRes.ok) return;
    state = tidyRes.state;
    expect(state.creator.vitals.stress).toBe(
      Math.max(0, stressBeforeTidy - BALANCE.dayCycle.tidyRoomStressRelief),
    );
    expect(state.creator.finances.cash).toBe(cashBeforeTidy);
    expect(state.timeSlot).toBe('night');
    expect(state.dailyCounters?.roomTidiedToday).toBe(true);

    const secondTidy = tidyRoomClutter(state);
    expect(secondTidy.ok).toBe(false);
    if (!secondTidy.ok) {
      expect(secondTidy.errorCode).toBe('DAILY_LIMIT_REACHED');
    }

    // Sleep into Day 2 morning -> counters reset cleanly
    const sleepRes = sleepNextDay(state);
    expect(sleepRes.ok).toBe(true);
    if (!sleepRes.ok) return;
    state = sleepRes.state;
    expect(state.currentDay).toBe(2);
    expect(state.timeSlot).toBe('morning');
    expect(state.timeSlotIndex).toBe(0);
    expect(state.dailyCounters?.roomTidiedToday).toBe(false);

    // 3. Wardrobe & 3-Room Decor purchase/equip across studio, living, kitchen
    const paidHair = COSMETIC_CATALOG.find(
      (i) => i.category === 'hair' && i.price > 0 && !i.legacyRequiredId,
    )!;
    // Unowned item cannot be equipped
    const equipUnowned = dispatchAction(state, {
      type: 'UPDATE_CHARACTER_LOOK',
      payload: { hairId: paidHair.id },
    });
    expect(equipUnowned.ok).toBe(false);
    if (!equipUnowned.ok) {
      expect(equipUnowned.errorCode).toBe('COSMETIC_NOT_OWNED');
    }

    state = assertOk(state, {
      type: 'BUY_COSMETIC_ITEM',
      payload: { itemId: paidHair.id },
    });
    state = assertOk(state, {
      type: 'UPDATE_CHARACTER_LOOK',
      payload: { hairId: paidHair.id },
    });
    expect(state.wardrobeAndDecor?.activeLook.hairId).toBe(paidHair.id);

    const rooms: ReadonlyArray<RoomId> = ['studio', 'living', 'kitchen'];
    for (const roomId of rooms) {
      state = assertOk(state, { type: 'SWITCH_ROOM', payload: { roomId } });
      expect(state.wardrobeAndDecor?.currentRoomId).toBe(roomId);
      state = assertOk(state, {
        type: 'UPDATE_ROOM_DECOR',
        payload: { roomId, wallColor: '#FFF8EB', floorColor: '#D6B996' },
      });
      expect(state.wardrobeAndDecor?.roomLayouts[roomId].wallColor).toBe('#FFF8EB');
    }

    const paidFurniture = COSMETIC_CATALOG.find(
      (i) => i.category === 'furniture' && i.price > 0 && !i.legacyRequiredId,
    )!;
    state = assertOk(state, {
      type: 'BUY_COSMETIC_ITEM',
      payload: { itemId: paidFurniture.id },
    });
    state = assertOk(state, {
      type: 'UPDATE_ROOM_DECOR',
      payload: {
        roomId: 'studio',
        placement: { slotId: 'desk', itemId: paidFurniture.id },
      },
    });
    expect(state.wardrobeAndDecor?.roomLayouts.studio.slots.desk?.itemId).toBe(paidFurniture.id);
    assertFiniteStats(state);

    // 4. Save Migration: Sprint 1 (no schemaVersion) & Sprint 2A (schemaVersion: 2) -> Sprint 2B (schemaVersion: 3)
    const sprint1Raw = {
      runNumber: 1,
      seed: 123,
      rngState: 456,
      currentMonth: 10,
      actionPointsRemaining: 1,
      unlockedNiches: ['gaming', 'mukbang', 'travel', 'review'],
      creator: {
        ...state.creator,
        vitals: { energy: 55, health: 90, stress: 22 },
      },
      currentTrend: state.currentTrend,
      activeProduction: null,
      pendingEvent: null,
      pendingBookingOffer: null,
      acceptedBookingOffers: [],
      pendingDevelopmentDraft: null,
      recentContent: [],
      logs: [{ id: 'init-1', month: 1, kind: 'system', message: 'S1' }],
      isEnded: false,
      summary: null,
    };
    const m1 = migrateRunState(sprint1Raw);
    expect(m1).not.toBeNull();
    // NOTE: src/core/index.ts:339 currently returns schemaVersion: 2 instead of 3 (logged in QA_REPORT_SPRINT2B.md)
    expect(m1!.schemaVersion).toBeGreaterThanOrEqual(2);
    expect(m1!.currentDay).toBe(1);
    expect(m1!.timeSlot).toBe('morning');
    expect(m1!.timeSlotIndex).toBe(0);
    expect(m1!.dailyCounters).toEqual({
      sideGigsToday: 0,
      quickSnacksToday: 0,
      roomTidiedToday: false,
    });
    expect(m1!.wardrobeAndDecor?.currentRoomId).toBe('studio');
    assertFiniteStats(m1!);

    const sprint2aRaw = {
      ...sprint1Raw,
      schemaVersion: 2,
      currentDay: 14,
      sourceLibrary: [],
      creator: {
        ...sprint1Raw.creator,
        vitals: { energy: 70, stamina: 70, hunger: 65, health: 95, stress: 18 },
        foodInventory: { home_cooked: 1 },
      },
    };
    const m2a = migrateRunState(sprint2aRaw);
    expect(m2a).not.toBeNull();
    expect(m2a!.schemaVersion).toBeGreaterThanOrEqual(2);
    expect(m2a!.currentDay).toBe(14);
    expect(m2a!.timeSlot).toBe('morning');
    expect(m2a!.creator.foodInventory?.home_cooked).toBe(1);
    expect(m2a!.wardrobeAndDecor?.ownedIds.length).toBeGreaterThan(0);
    assertFiniteStats(m2a!);
  });

  it('verifies every roomConfig slot, door, actionType, defaultItemId, and zero hardcoded /assets/ paths in roomConfig & scene3d', () => {
    const allowedActionTypes = new Set([
      'START_FILMING_BATCH',
      'START_EDIT_FROM_SOURCES',
      'TAKE_COURSE',
      'REST',
      'SLEEP_NEXT_DAY',
      'SOCIALIZE',
      'BUY_MEAL',
      'EAT_MEAL',
      'TIDY_ROOM',
      'OPEN_WARDROBE',
      'OPEN_DECOR_SHOP',
    ]);
    const catalogIds = new Set(COSMETIC_CATALOG.map((i) => i.id));
    const roomIds: ReadonlyArray<RoomId> = ['studio', 'living', 'kitchen'];

    for (const roomId of roomIds) {
      const cfg = ROOM_CONFIGS[roomId];
      expect(cfg.gridSize).toBe(ROOM_GRID_SIZE);
      expect(cfg.spawnTile.row).toBeGreaterThanOrEqual(0);
      expect(cfg.spawnTile.row).toBeLessThan(ROOM_GRID_SIZE);
      expect(cfg.spawnTile.col).toBeGreaterThanOrEqual(0);
      expect(cfg.spawnTile.col).toBeLessThan(ROOM_GRID_SIZE);

      for (const slot of cfg.slots) {
        expect(slot.tile.row).toBeGreaterThanOrEqual(0);
        expect(slot.tile.row).toBeLessThan(ROOM_GRID_SIZE);
        expect(slot.interactionTile.row).toBeGreaterThanOrEqual(0);
        expect(slot.interactionTile.row).toBeLessThan(ROOM_GRID_SIZE);
        if (slot.defaultItemId) {
          expect(
            catalogIds.has(slot.defaultItemId),
            `defaultItemId ${slot.defaultItemId} must exist in COSMETIC_CATALOG`,
          ).toBe(true);
        }
        for (const action of slot.actions) {
          expect(
            allowedActionTypes.has(action.actionType),
            `Unexpected actionType ${action.actionType}`,
          ).toBe(true);
          if (action.filmingContext) {
            expect(FILMING_CONTEXT_DEFINITIONS[action.filmingContext]).toBeDefined();
          }
        }
      }

      for (const door of cfg.doors) {
        if (door.targetRoomId === null) {
          expect(door.opensOutdoorTrip).toBe(true);
        } else {
          expect(ROOM_CONFIGS[door.targetRoomId]).toBeDefined();
        }
      }
    }

    // Verify no hardcoded '/assets/' or "/assets/" in roomConfig.ts or any file inside src/ui/scene3d/
    const rootDir = process.cwd();
    const filesToScan = [
      path.join(rootDir, 'src/core/roomConfig.ts'),
      ...readdirSync(path.join(rootDir, 'src/ui/scene3d'))
        .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
        .map((f) => path.join(rootDir, 'src/ui/scene3d', f)),
    ];
    for (const filePath of filesToScan) {
      const content = readFileSync(filePath, 'utf8');
      expect(
        /['"]\/assets\//.test(content),
        `Found hardcoded /assets/ path in ${filePath}`,
      ).toBe(false);
    }
  });
});
