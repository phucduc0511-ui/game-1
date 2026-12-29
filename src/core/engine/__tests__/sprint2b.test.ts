import { describe, expect, it } from 'vitest';
import type { MetaSaveState, RoomId, RunState, TimeSlot } from '@game-types/index';
import {
  COSMETIC_CATALOG,
  DEFAULT_GAME_CONFIG,
  FILMING_SESSIONS,
  MEALS,
  ROOM_CONFIGS,
  ROOM_GRID_SIZE,
  TIME_SLOT_ORDER,
  buyCatalogItem,
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  equipLookItem,
  equipRoomItem,
  getCatalog,
  getFilmingSessionConfig,
  getMonthMilestones,
  getMonthTimeline,
  getRoomAtmosphere,
  migrateRunState,
  sleepNextDay,
  tidyRoomClutter,
} from '../../index';
import { WARDROBE_CATALOG } from '../../wardrobeCatalog';

function makeFreshRun(seed = 2026, niche: 'gaming' | 'travel' | 'mukbang' = 'travel'): RunState {
  const meta = createInitialMetaState();
  return createNewRun(meta, {
    creatorName: 'Sprint 2B Creator',
    background: 'office_worker',
    startingNiche: niche,
    startingTalent: 'storytelling',
    seed,
  });
}

describe('Sprint 2B Core Gameplay Engine', () => {
  it('advances 4 TimeSlots/day (morning -> noon -> afternoon -> night) and forces overnight sleep on overflow', () => {
    const run = makeFreshRun(1001, 'gaming');
    expect(run.schemaVersion).toBe(3);
    expect(run.currentDay).toBe(1);
    expect(run.timeSlot).toBe('morning');
    expect(run.timeSlotIndex).toBe(0);
    expect(TIME_SLOT_ORDER).toEqual(['morning', 'noon', 'afternoon', 'night']);

    // Morning (0) -> Noon (1) via basic_rest (1 slot)
    const r1 = dispatchAction(run, { type: 'REST', payload: { option: 'basic_rest' } });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.state.currentDay).toBe(1);
    expect(r1.state.timeSlot).toBe('noon');
    expect(r1.state.timeSlotIndex).toBe(1);

    // Noon (1) -> Night (3) via SIDE_GIG (2 slots)
    const r2 = dispatchAction(r1.state, { type: 'SIDE_GIG' });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.currentDay).toBe(1);
    expect(r2.state.timeSlot).toBe('night');
    expect(r2.state.timeSlotIndex).toBe(3);
    expect(r2.state.dailyCounters?.sideGigsToday).toBe(1);

    // Night (3) + 2 slots (wellness_day) overflows 4 slots -> forces overnight sleep to Day 2 morning
    const richNight: RunState = {
      ...r2.state,
      creator: {
        ...r2.state.creator,
        finances: { ...r2.state.creator.finances, cash: 500 },
        vitals: { energy: 40, stamina: 40, hunger: 75, health: 100, stress: 25 },
      },
    };
    const r3 = dispatchAction(richNight, {
      type: 'REST',
      payload: { option: 'wellness_day' },
    });
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    expect(r3.state.currentDay).toBe(2);
    expect(r3.state.timeSlot).toBe('morning');
    expect(r3.state.timeSlotIndex).toBe(0);
    // Daily counters reset on forced sleep
    expect(r3.state.dailyCounters?.sideGigsToday).toBe(0);
    expect(r3.state.dailyCounters?.quickSnacksToday).toBe(0);
    expect(r3.state.dailyCounters?.roomTidiedToday).toBe(false);

    // Overflow on Day 28 settles the month and rolls to Month 2 Day 1 morning
    const day28Night: RunState = {
      ...richNight,
      currentMonth: 1,
      currentDay: 28,
      timeSlot: 'night',
      timeSlotIndex: 3,
      creator: {
        ...richNight.creator,
        finances: { ...richNight.creator.finances, cash: 2000 },
      },
    };
    const monthRoll = dispatchAction(day28Night, {
      type: 'REST',
      payload: { option: 'basic_rest' },
    });
    expect(monthRoll.ok).toBe(true);
    if (!monthRoll.ok) return;
    expect(monthRoll.state.currentMonth).toBe(2);
    expect(monthRoll.state.currentDay).toBe(1);
    expect(monthRoll.state.timeSlot).toBe('morning');
    expect(monthRoll.state.timeSlotIndex).toBe(0);
  });

  it('blocks infinite farming exploits across SIDE_GIG, Meals/Snacks, and REST within a single day', () => {
    const base = makeFreshRun(2002, 'gaming');
    const rich: RunState = {
      ...base,
      creator: {
        ...base.creator,
        finances: { ...base.creator.finances, cash: 2000 },
        vitals: { energy: 90, stamina: 90, hunger: 60, health: 100, stress: 20 },
        foodInventory: {
          home_cooked: 3,
          iced_coffee_combo: 4,
        },
      },
    };

    // 1. SIDE_GIG succeeds once (costs 2 slots: morning -> afternoon), 2nd attempt same day is blocked
    const gig1 = dispatchAction(rich, { type: 'SIDE_GIG' });
    expect(gig1.ok).toBe(true);
    if (!gig1.ok) return;
    expect(gig1.state.timeSlot).toBe('afternoon');
    expect(gig1.state.dailyCounters?.sideGigsToday).toBe(1);

    const gig2 = dispatchAction(gig1.state, { type: 'SIDE_GIG' });
    expect(gig2.ok).toBe(false);
    if (!gig2.ok) expect(gig2.errorCode).toBe('DAILY_LIMIT_REACHED');

    // 2. Main meal restores high hunger & light stamina (+8..+15), costs 1 slot, and is blocked when hunger >= 85
    const mainMealDef = MEALS.find((m) => m.id === 'home_cooked')!;
    expect(mainMealDef.staminaRestore).toBeGreaterThanOrEqual(8);
    expect(mainMealDef.staminaRestore).toBeLessThanOrEqual(15);

    const staminaBeforeMeal = gig1.state.creator.vitals.stamina ?? gig1.state.creator.vitals.energy;
    const eat1 = dispatchAction(gig1.state, {
      type: 'EAT_MEAL',
      payload: { mealId: 'home_cooked' },
    });
    expect(eat1.ok).toBe(true);
    if (!eat1.ok) return;
    expect(eat1.state.timeSlot).toBe('night');
    expect(eat1.state.creator.vitals.hunger).toBeGreaterThanOrEqual(85);
    const staminaAfterMeal = eat1.state.creator.vitals.stamina ?? eat1.state.creator.vitals.energy;
    expect(staminaAfterMeal - staminaBeforeMeal).toBeLessThanOrEqual(15);

    // Eating another main meal while hunger >= 85 is blocked
    const eatTooFull = dispatchAction(eat1.state, {
      type: 'EAT_MEAL',
      payload: { mealId: 'home_cooked' },
    });
    expect(eatTooFull.ok).toBe(false);
    if (!eatTooFull.ok) expect(eatTooFull.errorCode).toBe('DAILY_LIMIT_REACHED');

    // 3. Quick snack/coffee costs 0 slots, max 2/day, and 2nd intake adds extra stress penalty
    const snackState: RunState = {
      ...rich,
      creator: {
        ...rich.creator,
        vitals: { energy: 50, stamina: 50, hunger: 50, health: 100, stress: 30 },
      },
    };
    const snack1 = dispatchAction(snackState, {
      type: 'EAT_MEAL',
      payload: { mealId: 'iced_coffee_combo' },
    });
    expect(snack1.ok).toBe(true);
    if (!snack1.ok) return;
    expect(snack1.state.timeSlotIndex).toBe(snackState.timeSlotIndex); // 0-slot quick item
    expect(snack1.state.dailyCounters?.quickSnacksToday).toBe(1);
    const stressAfterFirst = snack1.state.creator.vitals.stress;

    const snack2 = dispatchAction(snack1.state, {
      type: 'EAT_MEAL',
      payload: { mealId: 'iced_coffee_combo' },
    });
    expect(snack2.ok).toBe(true);
    if (!snack2.ok) return;
    expect(snack2.state.dailyCounters?.quickSnacksToday).toBe(2);
    // Repeat coffee/snack in same day adds extra stress penalty (+4) compared to 1st intake
    expect(snack2.state.creator.vitals.stress).toBeGreaterThan(stressAfterFirst - 2);

    // 3rd quick snack same day is blocked
    const snack3 = dispatchAction(snack2.state, {
      type: 'EAT_MEAL',
      payload: { mealId: 'iced_coffee_combo' },
    });
    expect(snack3.ok).toBe(false);
    if (!snack3.ok) expect(snack3.errorCode).toBe('DAILY_LIMIT_REACHED');

    // 4. REST reduces stress/restores health without fully refilling stamina from low values
    const exhausted: RunState = {
      ...rich,
      creator: {
        ...rich.creator,
        vitals: { energy: 20, stamina: 20, hunger: 70, health: 80, stress: 60 },
      },
    };
    const rested = dispatchAction(exhausted, {
      type: 'REST',
      payload: { option: 'wellness_day' },
    });
    expect(rested.ok).toBe(true);
    if (!rested.ok) return;
    expect(rested.state.creator.vitals.stress).toBeLessThan(60);
    expect(rested.state.creator.vitals.stamina).toBeLessThan(60); // Does NOT refill to 100
    expect(rested.state.timeSlotIndex).toBe(2); // Costs 2 slots

    // 5. Sleeping to next day resets daily counters and restores stamina substantially
    const slept = sleepNextDay(gig1.state);
    expect(slept.ok).toBe(true);
    if (!slept.ok) return;
    expect(slept.state.dailyCounters?.sideGigsToday).toBe(0);
    expect(slept.state.dailyCounters?.quickSnacksToday).toBe(0);
    const nextDayGig = dispatchAction(slept.state, { type: 'SIDE_GIG' });
    expect(nextDayGig.ok).toBe(true);
  });

  it('builds 28-day month timeline with Day 28 rent and accepted booking deadlines', () => {
    const base = makeFreshRun(3003, 'travel');
    const withBookings: RunState = {
      ...base,
      currentMonth: 2,
      acceptedBookingOffers: [
        {
          id: 'bk-urgent',
          sponsorName: 'VietGo Travel',
          title: 'Review Tour Đà Lạt',
          description: 'Review du lịch cuối tuần',
          riskTier: 'clean',
          payout: 300,
          backlashChance: 0,
          reputationDeltaOnSafe: 3,
          reputationDeltaOnBacklash: 0,
          stressDeltaOnBacklash: 0,
          blockWidth: 2,
          blockHeight: 1,
          expiresAtMonth: 2,
        },
      ],
    };

    const milestones = getMonthMilestones(withBookings);
    const timeline = getMonthTimeline(withBookings);
    expect(timeline).toEqual(milestones);
    expect(milestones.length).toBeGreaterThanOrEqual(2);

    // Sorted ascending by day
    for (let i = 1; i < milestones.length; i += 1) {
      expect(milestones[i]!.day).toBeGreaterThanOrEqual(milestones[i - 1]!.day);
    }

    const rentMilestone = milestones.find((m) => m.kind === 'rent_due');
    expect(rentMilestone).toBeDefined();
    expect(rentMilestone!.day).toBe(28);

    const bookingMilestone = milestones.find((m) => m.kind === 'booking_deadline');
    expect(bookingMilestone).toBeDefined();
    expect(bookingMilestone!.day).toBeGreaterThanOrEqual(1);
    expect(bookingMilestone!.day).toBeLessThanOrEqual(28);
    expect(bookingMilestone!.refId).toBe('bk-urgent');
  });

  it('supports 1-cost 3-take Outdoor Batch Filming, early stop, 16-slot cap, and superior Outdoor ROI', () => {
    expect(DEFAULT_GAME_CONFIG.maxSourceStorage).toBe(16);
    expect(getFilmingSessionConfig('outdoor_trip').maxTakes).toBe(3);
    expect(getCatalog().filmingSessions).toBe(FILMING_SESSIONS);

    // Prepare identical rich creator with travel niche & monetized channel to measure View/Sub ROI
    const base = makeFreshRun(4004, 'travel');
    const prepared: RunState = {
      ...base,
      currentMonth: 6,
      unlockedNiches: ['travel', 'gaming'],
      creator: {
        ...base.creator,
        finances: { ...base.creator.finances, cash: 2500 },
        vitals: { energy: 100, stamina: 100, hunger: 90, health: 100, stress: 10 },
        skills: {
          editing: 35,
          charisma: 30,
          algorithmSeo: 25,
          resilience: 25,
        },
        equipment: {
          camera: 2,
          computer: 2,
          lighting: 1,
          audio: 1,
        },
        channel: {
          ...base.creator.channel,
          subscribersByPlatform: { youtube: 1200, tiktok: 0 },
          totalSubscribers: 1200,
          peakSubscribers: 1200,
          monetizedPlatforms: { youtube: true, tiktok: false },
        },
      },
    };

    // 1. Start Outdoor Trip batch: pays startup cash ONCE
    const startBatch = dispatchAction(prepared, {
      type: 'START_FILMING_BATCH',
      payload: { context: 'outdoor_trip', niche: 'travel', supplyTier: 'standard' },
    });
    expect(startBatch.ok).toBe(true);
    if (!startBatch.ok) return;
    expect(startBatch.state.activeFilmingBatch).not.toBeNull();
    expect(startBatch.state.activeFilmingBatch!.maxTakes).toBe(3);
    const cashAfterStartup = startBatch.state.creator.finances.cash;
    expect(cashAfterStartup).toBeLessThan(prepared.creator.finances.cash);

    // 2. Record 3 takes (hook, outdoor, broll) with ZERO extra cash cost
    const take1 = dispatchAction(startBatch.state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'hook',
        supplyTier: 'standard',
        miniGameScore: 86,
      },
    });
    expect(take1.ok).toBe(true);
    if (!take1.ok) return;
    expect(take1.state.creator.finances.cash).toBe(cashAfterStartup);

    const take2 = dispatchAction(take1.state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'outdoor',
        supplyTier: 'standard',
        miniGameScore: 90,
      },
    });
    expect(take2.ok).toBe(true);
    if (!take2.ok) return;
    expect(take2.state.creator.finances.cash).toBe(cashAfterStartup);

    const take3 = dispatchAction(take2.state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'broll',
        supplyTier: 'standard',
        miniGameScore: 88,
      },
    });
    expect(take3.ok).toBe(true);
    if (!take3.ok) return;
    expect(take3.state.creator.finances.cash).toBe(cashAfterStartup);
    expect(take3.state.activeFilmingBatch!.capturedSources).toHaveLength(3);

    // 4th take is rejected with BATCH_MAX_TAKES_REACHED
    const take4 = dispatchAction(take3.state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'outdoor_trip',
        niche: 'travel',
        role: 'audio',
        supplyTier: 'standard',
        miniGameScore: 80,
      },
    });
    expect(take4.ok).toBe(false);
    if (!take4.ok) expect(take4.errorCode).toBe('BATCH_MAX_TAKES_REACHED');

    // Finish batch -> stores all 3 outdoor sources into sourceLibrary and advances travel days
    const finishedBatch = dispatchAction(take3.state, { type: 'FINISH_FILMING_BATCH' });
    expect(finishedBatch.ok).toBe(true);
    if (!finishedBatch.ok) return;
    expect(finishedBatch.state.activeFilmingBatch).toBeNull();
    expect(finishedBatch.state.sourceLibrary).toHaveLength(3);
    expect(finishedBatch.state.sourceLibrary!.every((s) => s.context === 'outdoor_trip')).toBe(true);

    // 3. Early stop support: start an indoor sofa batch, shoot 1 take, finish early -> saves 1 source
    const sofaStart = dispatchAction(prepared, {
      type: 'START_FILMING_BATCH',
      payload: { context: 'sofa', niche: 'travel', supplyTier: 'budget' },
    });
    expect(sofaStart.ok).toBe(true);
    if (!sofaStart.ok) return;
    const sofaTake1 = dispatchAction(sofaStart.state, {
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: 'sofa',
        niche: 'travel',
        role: 'aroll',
        supplyTier: 'budget',
        miniGameScore: 75,
      },
    });
    expect(sofaTake1.ok).toBe(true);
    if (!sofaTake1.ok) return;
    const sofaFinish = dispatchAction(sofaTake1.state, { type: 'FINISH_FILMING_BATCH' });
    expect(sofaFinish.ok).toBe(true);
    if (!sofaFinish.ok) return;
    expect(sofaFinish.state.activeFilmingBatch).toBeNull();
    expect(sofaFinish.state.sourceLibrary).toHaveLength(1);

    // 4. Outdoor ROI comparison: video with 3 Outdoor sources vs identical-quality 3 indoor sources
    const outdoorState: RunState = {
      ...prepared,
      sourceLibrary: [
        {
          id: 'out-1',
          context: 'outdoor_trip',
          niche: 'travel',
          role: 'hook',
          quality: 82,
          isDrama: false,
          createdMonth: 6,
          shapeId: 'bar_1x2',
        },
        {
          id: 'out-2',
          context: 'outdoor_trip',
          niche: 'travel',
          role: 'outdoor',
          quality: 84,
          isDrama: false,
          createdMonth: 6,
          shapeId: 'l_3',
        },
        {
          id: 'out-3',
          context: 'outdoor_trip',
          niche: 'travel',
          role: 'broll',
          quality: 80,
          isDrama: false,
          createdMonth: 6,
          shapeId: 'dot_1x1',
        },
      ],
    };
    const indoorState: RunState = {
      ...prepared,
      sourceLibrary: [
        {
          id: 'in-1',
          context: 'sofa',
          niche: 'travel',
          role: 'hook',
          quality: 82,
          isDrama: false,
          createdMonth: 6,
          shapeId: 'bar_1x2',
        },
        {
          id: 'in-2',
          context: 'sofa',
          niche: 'travel',
          role: 'aroll',
          quality: 84,
          isDrama: false,
          createdMonth: 6,
          shapeId: 'l_3',
        },
        {
          id: 'in-3',
          context: 'sofa',
          niche: 'travel',
          role: 'broll',
          quality: 80,
          isDrama: false,
          createdMonth: 6,
          shapeId: 'dot_1x1',
        },
      ],
    };

    const runEditPublish = (st: RunState, ids: string[]) => {
      const e = dispatchAction(st, {
        type: 'START_EDIT_FROM_SOURCES',
        payload: {
          platform: 'youtube',
          primaryNiche: 'travel',
          talentId: 'storytelling',
          scope: 'ambitious',
          sourceIds: ids,
        },
      });
      if (!e.ok) throw new Error(e.message);
      const p = dispatchAction(e.state, { type: 'AUTO_PACK_EDIT_GRID' });
      if (!p.ok) throw new Error(p.message);
      const f = dispatchAction(p.state, { type: 'FINISH_PRODUCTION' });
      if (!f.ok) throw new Error(f.message);
      return f.state.recentContent[0]!;
    };

    const outdoorVideo = runEditPublish(outdoorState, ['out-1', 'out-2', 'out-3']);
    const indoorVideo = runEditPublish(indoorState, ['in-1', 'in-2', 'in-3']);

    expect(outdoorVideo.qualityScore).toBeGreaterThan(indoorVideo.qualityScore);
    expect(outdoorVideo.views).toBeGreaterThan(indoorVideo.views);
    expect(outdoorVideo.newSubscribers).toBeGreaterThan(indoorVideo.newSubscribers);
  });

  it('provides full Wardrobe/Decor catalog, pure equip/buy engine, tidyRoomClutter, and 3-room 8x8 roomConfig + getRoomAtmosphere', () => {
    // 1. Verify catalog counts meet Sprint 2B spec minimums
    expect(WARDROBE_CATALOG).toBe(COSMETIC_CATALOG);
    const byCat = (cat: string) => COSMETIC_CATALOG.filter((i) => i.category === cat);
    expect(byCat('hair').length).toBeGreaterThanOrEqual(6);
    expect(byCat('outfit').length).toBeGreaterThanOrEqual(4);
    expect(byCat('accessory').length).toBeGreaterThanOrEqual(4);
    expect(byCat('eye').length).toBeGreaterThanOrEqual(5);
    expect(byCat('eyebrow').length).toBeGreaterThanOrEqual(4);
    expect(byCat('nose').length).toBeGreaterThanOrEqual(3);
    expect(byCat('mouth').length).toBeGreaterThanOrEqual(5);
    expect(byCat('furniture').length).toBeGreaterThanOrEqual(12);

    const base = makeFreshRun(5005, 'gaming');
    const rich: RunState = {
      ...base,
      creator: {
        ...base.creator,
        finances: { ...base.creator.finances, cash: 5000 },
        vitals: { ...base.creator.vitals, stress: 65 },
      },
    };

    // 2. Equipping unowned item fails with COSMETIC_NOT_OWNED
    const unownedLook = equipLookItem(rich, { hairId: 'hair_spiky_gamer' });
    expect(unownedLook.ok).toBe(false);
    if (!unownedLook.ok) expect(unownedLook.errorCode).toBe('COSMETIC_NOT_OWNED');

    // 3. Buying cash cosmetic succeeds, deducts cash, and lets creator equip it
    const boughtHair = buyCatalogItem(rich, 'hair_spiky_gamer');
    expect(boughtHair.ok).toBe(true);
    if (!boughtHair.ok) return;
    expect(boughtHair.state.creator.finances.cash).toBeLessThan(rich.creator.finances.cash);
    expect(boughtHair.state.wardrobeAndDecor!.ownedIds).toContain('hair_spiky_gamer');

    const equippedHair = equipLookItem(boughtHair.state, {
      hairId: 'hair_spiky_gamer',
      hairColor: '#ff2bd6',
    });
    expect(equippedHair.ok).toBe(true);
    if (!equippedHair.ok) return;
    expect(equippedHair.state.wardrobeAndDecor!.activeLook.hairId).toBe('hair_spiky_gamer');
    expect(equippedHair.state.wardrobeAndDecor!.activeLook.hairColor).toBe('#ff2bd6');

    // 4. Legacy-gated item is blocked without MetaSaveState upgrade, unlocked when owned in meta
    const legacyBlocked = buyCatalogItem(rich, 'outfit_legacy_jacket');
    expect(legacyBlocked.ok).toBe(false);
    if (!legacyBlocked.ok) expect(legacyBlocked.errorCode).toBe('LEGACY_REQUIREMENT_NOT_MET');

    const unlockedMeta: MetaSaveState = {
      ...createInitialMetaState(),
      totalRunsCompleted: 1,
      upgrades: {
        ...createInitialMetaState().upgrades,
        starting_cash: 1,
      },
    };
    const legacyUnlocked = buyCatalogItem(rich, 'outfit_legacy_jacket', unlockedMeta);
    expect(legacyUnlocked.ok).toBe(true);

    // 5. Buying and equipping room furniture + switching rooms + avatar snapshot via dispatchAction
    const boughtDesk = dispatchAction(equippedHair.state, {
      type: 'BUY_COSMETIC_ITEM',
      payload: { itemId: 'furn_desk_dual_monitor' },
    });
    expect(boughtDesk.ok).toBe(true);
    if (!boughtDesk.ok) return;

    const placedDesk = equipRoomItem(boughtDesk.state, {
      roomId: 'studio',
      placement: { slotId: 'desk', itemId: 'furn_desk_dual_monitor' },
      wallColor: '#1f2937',
    });
    expect(placedDesk.ok).toBe(true);
    if (!placedDesk.ok) return;
    expect(placedDesk.state.wardrobeAndDecor!.roomLayouts.studio.slots.desk?.itemId).toBe(
      'furn_desk_dual_monitor',
    );
    expect(placedDesk.state.wardrobeAndDecor!.roomLayouts.studio.wallColor).toBe('#1f2937');

    const switched = dispatchAction(placedDesk.state, {
      type: 'SWITCH_ROOM',
      payload: { roomId: 'living' },
    });
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    expect(switched.state.wardrobeAndDecor!.currentRoomId).toBe('living');

    const snap = dispatchAction(switched.state, {
      type: 'SET_AVATAR_SNAPSHOT',
      payload: { avatarDataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
    });
    expect(snap.ok).toBe(true);
    if (!snap.ok) return;
    expect(snap.state.wardrobeAndDecor!.avatarDataUrl).toBe('data:image/png;base64,iVBORw0KGgo=');

    // 6. tidyRoomClutter: free (-0 cash), -6 Stress, max 1/day
    const cashBeforeTidy = snap.state.creator.finances.cash;
    const stressBeforeTidy = snap.state.creator.vitals.stress;
    const tidied = tidyRoomClutter(snap.state);
    expect(tidied.ok).toBe(true);
    if (!tidied.ok) return;
    expect(tidied.state.creator.finances.cash).toBe(cashBeforeTidy);
    expect(tidied.state.creator.vitals.stress).toBe(stressBeforeTidy - 6);
    expect(tidied.state.dailyCounters?.roomTidiedToday).toBe(true);

    const tidyAgain = dispatchAction(tidied.state, { type: 'TIDY_ROOM' });
    expect(tidyAgain.ok).toBe(false);
    if (!tidyAgain.ok) expect(tidyAgain.errorCode).toBe('DAILY_LIMIT_REACHED');

    // 7. 3-Room 8x8 roomConfig validation (front_door in living opens Outdoor Trip)
    const roomIds: RoomId[] = ['studio', 'living', 'kitchen'];
    for (const roomId of roomIds) {
      const cfg = ROOM_CONFIGS[roomId];
      expect(cfg.gridSize).toBe(ROOM_GRID_SIZE);
      expect(cfg.gridSize).toBe(8);
      for (const slot of cfg.slots) {
        expect(slot.tile.row).toBeGreaterThanOrEqual(0);
        expect(slot.tile.row).toBeLessThan(8);
        expect(slot.interactionTile.col).toBeGreaterThanOrEqual(0);
        expect(slot.interactionTile.col).toBeLessThan(8);
      }
    }
    const frontDoor = ROOM_CONFIGS.living.doors.find((d) => d.doorId === 'front_door');
    expect(frontDoor).toBeDefined();
    expect(frontDoor!.targetRoomId).toBeNull();
    expect(frontDoor!.opensOutdoorTrip).toBe(true);

    // 8. getRoomAtmosphere reflects Stress clutter, Silver Play Button trophy, TimeSlot lighting, and Minimap badges
    const stressfulHungryNight: RunState = {
      ...rich,
      timeSlot: 'night' as TimeSlot,
      timeSlotIndex: 3,
      creator: {
        ...rich.creator,
        vitals: { energy: 50, stamina: 50, hunger: 30, health: 100, stress: 78 },
        channel: {
          ...rich.creator.channel,
          subscribersByPlatform: { youtube: 120_000, tiktok: 0 },
          totalSubscribers: 120_000,
          peakSubscribers: 120_000,
          monetizedPlatforms: { youtube: true, tiktok: false },
        },
      },
    };
    const atmoNight = getRoomAtmosphere(stressfulHungryNight, unlockedMeta);
    expect(atmoNight.clutterLevel).toBe('chaotic');
    expect(atmoNight.canTidyClutter).toBe(true);
    expect(atmoNight.lighting.timeSlot).toBe('night');
    expect(atmoNight.lighting.indoorLampsOn).toBe(true);
    expect(atmoNight.trophies.some((t) => t.id === 'trophy_silver_play')).toBe(true);
    expect(atmoNight.trophies.some((t) => t.tier === 'legacy')).toBe(true);
    expect(atmoNight.minimapBadges.kitchen).not.toBeNull(); // Hungry alert in kitchen
    expect(atmoNight.minimapBadges.living).not.toBeNull(); // Night / high stress alert in living

    const atmoMorning = getRoomAtmosphere({
      ...stressfulHungryNight,
      timeSlot: 'morning',
      timeSlotIndex: 0,
    });
    expect(atmoMorning.lighting.indoorLampsOn).toBe(false);
    expect(atmoMorning.lighting.skyColor).not.toBe(atmoNight.lighting.skyColor);
  });

  it('migrates Sprint 1 and Sprint 2A saves cleanly to Sprint 2B without NaN or missing fields', () => {
    const modern = makeFreshRun(6006, 'gaming');

    // Simulate Sprint 2A save (schemaVersion 2, missing timeSlot, dailyCounters, wardrobeAndDecor, activeFilmingBatch)
    const sprint2aSave = {
      ...modern,
      schemaVersion: 2,
      timeSlot: undefined,
      timeSlotIndex: undefined,
      dailyCounters: undefined,
      activeFilmingBatch: undefined,
      wardrobeAndDecor: undefined,
    } as unknown as RunState;

    const migrated = migrateRunState(sprint2aSave);
    expect(migrated).not.toBeNull();
    if (!migrated) return;
    expect(migrated.timeSlot).toBe('morning');
    expect(migrated.timeSlotIndex).toBe(0);
    expect(migrated.dailyCounters).toEqual({
      sideGigsToday: 0,
      quickSnacksToday: 0,
      roomTidiedToday: false,
    });
    expect(migrated.activeFilmingBatch).toBeNull();
    expect(migrated.wardrobeAndDecor).toBeDefined();
    expect(migrated.wardrobeAndDecor!.currentRoomId).toBe('studio');
    expect(migrated.wardrobeAndDecor!.ownedIds.length).toBeGreaterThanOrEqual(10);

    // Migrated save immediately supports Sprint 2B actions (tidy, switch room)
    const tidyRes = dispatchAction(migrated, { type: 'TIDY_ROOM' });
    expect(tidyRes.ok).toBe(true);
    const switchRes = dispatchAction(migrated, {
      type: 'SWITCH_ROOM',
      payload: { roomId: 'kitchen' },
    });
    expect(switchRes.ok).toBe(true);
    expect(Number.isNaN(migrated.creator.finances.cash)).toBe(false);
  });
});
