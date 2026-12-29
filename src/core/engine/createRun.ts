import type {
  EmploymentStatus,
  EquipmentLoadout,
  MetaSaveState,
  NewRunOptions,
  NicheId,
  NicheMasteryMap,
  RunState,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from '../config';
import { createDefaultWardrobeAndDecorState } from '../data/cosmetics';
import { BACKGROUND_STARTING_STRESS, getBackground } from '../data/lifeSim';
import { META_EFFECTS } from '../data/metaUpgrades';
import { ALL_TALENT_IDS, NICHES, TREND_TOPICS } from '../data/niches';
import { getEnvironment } from '../data/upgrades';
import { createRng, normalizeSeed } from '../rng';
import { getUnlockedNiches } from './legacySystem';
import { clampStat, createDefaultDailyCounters } from './stateHelpers';

/**
 * Initializes a brand-new Sprint 2A career run (5 years × 28 days, stamina + hunger,
 * empty 12-slot `sourceLibrary`, `foodInventory`) applying Starting Background traits,
 * Personal Talent, and all purchased Roguelite Legacy Tree bonuses.
 */
export function createNewRun(metaState: MetaSaveState, options: NewRunOptions): RunState {
  const seed = normalizeSeed(options.seed ?? 1);
  const rng = createRng(seed);

  const unlockedNiches = getUnlockedNiches(metaState);
  const startingNiche: NicheId = unlockedNiches.includes(options.startingNiche)
    ? options.startingNiche
    : 'gaming';
  const startingTalent = ALL_TALENT_IDS.includes(options.startingTalent)
    ? options.startingTalent
    : 'comedy';

  const bg = getBackground(options.background);
  const employmentStatus: EmploymentStatus =
    options.background === 'student'
      ? 'student'
      : options.background === 'office_worker'
        ? 'office_worker'
        : 'full_time_creator';

  const baseEnv = getEnvironment(0);
  const startingCash = Math.max(
    0,
    DEFAULT_GAME_CONFIG.baseStartingCash +
      bg.startingCashDelta +
      metaState.upgrades.starting_cash * META_EFFECTS.startingCashPerLevel,
  );
  const monthlyUpkeep = Math.max(100, baseEnv.monthlyUpkeep + bg.monthlyUpkeepDelta);
  const debtLimit =
    DEFAULT_GAME_CONFIG.baseDebtLimit +
    metaState.upgrades.debt_cushion * META_EFFECTS.debtLimitPerLevel;

  const equipment: EquipmentLoadout = {
    camera: 0,
    audio: 0,
    computer: 0,
    lighting: 0,
  };
  const starterGearLevel = Math.min(
    META_EFFECTS.starterGearOrder.length,
    metaState.upgrades.starter_gear,
  );
  const mutableEquipment: Record<keyof EquipmentLoadout, 0 | 1 | 2 | 3> = { ...equipment };
  for (let i = 0; i < starterGearLevel; i += 1) {
    const slot = META_EFFECTS.starterGearOrder[i];
    if (slot) mutableEquipment[slot] = 1;
  }

  const nicheMastery = Object.fromEntries(
    NICHES.map((n) => [n.id, n.id === startingNiche ? 10 : 0]),
  ) as NicheMasteryMap;

  const stressGainMultiplier = Number(
    Math.max(
      0.4,
      1 - metaState.upgrades.stress_resistance * META_EFFECTS.stressGainReductionPerLevel,
    ).toFixed(4),
  );
  const courseExpMultiplier = Number(
    (1 + metaState.upgrades.fast_learner * META_EFFECTS.courseExpBonusPerLevel).toFixed(4),
  );

  const otherUnlocked = unlockedNiches.filter((n) => n !== startingNiche);
  const saturatedNiche: NicheId =
    otherUnlocked.length > 0 ? rng.pick(otherUnlocked) : 'review';
  const openingTopic = rng.pick(TREND_TOPICS[startingNiche]);

  const creatorName = options.creatorName.trim() || 'Creator Vô Danh';
  const actionPointsRemaining = Math.max(
    1,
    DEFAULT_GAME_CONFIG.actionPointsPerMonth - bg.reservedApPerMonth,
  );
  const startingStamina = clampStat(100 - (bg.reservedStaminaPerDay ?? 0));

  return {
    schemaVersion: 3,
    runNumber: metaState.totalRunsCompleted + 1,
    seed,
    rngState: rng.getState(),
    currentMonth: 1,
    currentDay: 1,
    timeSlot: 'morning',
    timeSlotIndex: 0,
    dailyCounters: createDefaultDailyCounters(),
    actionPointsRemaining,
    unlockedNiches,
    sourceLibrary: [],
    activeFilmingBatch: null,
    wardrobeAndDecor: createDefaultWardrobeAndDecorState(),
    creator: {
      name: creatorName,
      background: options.background,
      employmentStatus,
      startingNiche,
      talents: [startingTalent],
      vitals: {
        energy: startingStamina,
        stamina: startingStamina,
        hunger: BALANCE.dayCycle.initialHunger,
        health: 100,
        stress: BACKGROUND_STARTING_STRESS[options.background],
      },
      finances: {
        cash: startingCash,
        monthlySalary: bg.monthlySalary,
        monthlyUpkeep,
        debtLimit,
        totalRevenue: 0,
        familyLoansUsed: 0,
      },
      relationships: {
        family: 65,
        friends: 60,
        partner_collab: 40,
      },
      lastSocialMonth: {
        family: 1,
        friends: 1,
        partner_collab: 1,
      },
      foodInventory: {
        instant_noodles: 2,
      },
      skills: {
        editing: clampStat(5 + metaState.upgrades.innate_editing * META_EFFECTS.skillPerLevel),
        charisma: clampStat(5 + metaState.upgrades.innate_charisma * META_EFFECTS.skillPerLevel),
        algorithmSeo: clampStat(5 + metaState.upgrades.innate_seo * META_EFFECTS.skillPerLevel),
        resilience: 5,
      },
      equipment: mutableEquipment,
      environmentTier: 0,
      nicheMastery,
      channel: {
        subscribersByPlatform: {
          tiktok: 0,
          youtube: 0,
        },
        monetizedPlatforms: {
          tiktok: false,
          youtube: false,
        },
        totalSubscribers: 0,
        peakSubscribers: 0,
        coreFans: 0,
        totalViews: 0,
        algorithmTrust: 30,
        brandReputation: 25,
        evergreenBacklogPower: 0,
      },
      activeDevelopmentCardIds: [],
      passiveModifiers: {
        stressGainMultiplier,
        courseExpMultiplier,
        courseCostMultiplier: bg.courseCostMultiplier,
        supplyCostMultiplier: 1,
        ignoreAudienceDilution: false,
      },
    },
    currentTrend: {
      month: 1,
      topicTitle: openingTopic,
      hotNiche: startingNiche,
      hotMultiplier: 1.3,
      favoredTalent: startingTalent,
      saturatedNiche,
      saturatedMultiplier: 0.85,
    },
    activeProduction: null,
    pendingEvent: null,
    pendingBookingOffer: null,
    acceptedBookingOffers: [],
    pendingDevelopmentDraft: null,
    recentContent: [],
    logs: [
      {
        id: 'init-1',
        month: 1,
        day: 1,
        timeSlot: 'morning',
        kind: 'system',
        message: `${creatorName} bắt đầu hành trình Content Creator 5 năm (${bg.name} · Ngành ${startingNiche}).`,
      },
    ],
    isEnded: false,
    summary: null,
  };
}
