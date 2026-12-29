import type {
  CharacterLook,
  DailyCounters,
  GameCatalog,
  GameEngineApi,
  NicheId,
  RunState,
  TimeSlot,
  TimeSlotIndex,
  WardrobeAndDecorState,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from './config';
import { POLYOMINO_TEMPLATES } from './data/blocks';
import { FILMING_INCIDENTS } from './data/cardsAndEvents';
import { GAME_CATALOG } from './data/catalog';
import { REST_OPTIONS, SIDE_GIG } from './data/lifeSim';
import { MEALS } from './data/meals';
import { getNiche } from './data/niches';
import { createNewRun } from './engine/createRun';
import { getEnvironmentSleepStaminaBonus } from './engine/dayCycle';
import {
  autoPackBlocks,
  canPlaceBlock,
  createEditGridState,
  evaluateAdjacencyBonuses,
  getEditGridSize,
  getEditGridSizeForScope,
  getOccupancyMatrix,
  normalizeBlockShape,
  placeBlockOnGrid,
  removeBlockFromGrid,
  rotateBlockShape,
  rotateEditBlock,
  rotateTrayBlockInGrid,
  scoreEditGrid,
} from './engine/editingGrid';
import {
  buildRunSummary,
  commitRunToMeta,
  computeLegacyBreakdown,
  createInitialMetaState,
  getMasteredNiches,
  getMetaUpgradeCost,
  getUnlockedNiches,
  purchaseMetaUpgrade,
} from './engine/legacySystem';
import { getFamilyLoanAmount } from './engine/lifeSim';
import {
  calculateSupplyCost,
  getDefaultContextForNiche,
  getProductionApCost,
  getProductionStaminaCost,
  validateContentDraft,
} from './engine/productionSession';
import {
  FILMING_CONTEXT_DEFINITIONS,
  getMatchingFilmingIncidents,
  scoreContextMiniGame,
} from './engine/sourceLibrary';
import { clamp, clampStat, clampVitals } from './engine/stateHelpers';
import { dispatchAction, sleepNextDay } from './engine/turnResolver';
import { getEffectiveCourseCost, getEffectiveEquipmentCost } from './engine/upgradeSystem';

export {
  BALANCE,
  DEFAULT_GAME_CONFIG,
  FILMING_CONTEXT_DEFINITIONS,
  FILMING_INCIDENTS,
  MEALS,
  POLYOMINO_TEMPLATES,
  REST_OPTIONS,
  SIDE_GIG,
  autoPackBlocks,
  buildRunSummary,
  calculateSupplyCost,
  canPlaceBlock,
  commitRunToMeta,
  computeLegacyBreakdown,
  createEditGridState,
  createInitialMetaState,
  createNewRun,
  dispatchAction,
  evaluateAdjacencyBonuses,
  getDefaultContextForNiche,
  getEditGridSize,
  getEditGridSizeForScope,
  getEffectiveCourseCost,
  getEffectiveEquipmentCost,
  getEnvironmentSleepStaminaBonus,
  getFamilyLoanAmount,
  getMasteredNiches,
  getMatchingFilmingIncidents,
  getMetaUpgradeCost,
  getOccupancyMatrix,
  getProductionApCost,
  getProductionStaminaCost,
  getUnlockedNiches,
  normalizeBlockShape,
  placeBlockOnGrid,
  purchaseMetaUpgrade,
  removeBlockFromGrid,
  rotateBlockShape,
  rotateEditBlock,
  rotateTrayBlockInGrid,
  scoreContextMiniGame,
  scoreEditGrid,
  sleepNextDay,
  validateContentDraft,
};
export { createRng, normalizeSeed, withRng, type SeededRng } from './rng';

export function getCatalog(): GameCatalog {
  return GAME_CATALOG;
}

export function formatCareerDate(
  month: number,
  day?: number,
): {
  readonly year: number;
  readonly monthOfYear: number;
  readonly dayOfMonth?: number;
  readonly label: string;
} {
  const safeMonth = Math.max(1, Math.floor(month));
  const year = Math.floor((safeMonth - 1) / 12) + 1;
  const monthOfYear = ((safeMonth - 1) % 12) + 1;
  if (typeof day === 'number' && Number.isFinite(day)) {
    const daysPerMonth = DEFAULT_GAME_CONFIG.daysPerMonth ?? 28;
    const dayOfMonth = Math.max(1, Math.min(daysPerMonth, Math.floor(day)));
    return {
      year,
      monthOfYear,
      dayOfMonth,
      label: `Năm ${year} · Tháng ${monthOfYear} · Ngày ${dayOfMonth}`,
    };
  }
  return {
    year,
    monthOfYear,
    label: `Năm ${year} · Tháng ${monthOfYear}`,
  };
}

function safeFinite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

const TIME_SLOT_ORDER: ReadonlyArray<TimeSlot> = ['morning', 'noon', 'afternoon', 'night'];

export const DEFAULT_CHARACTER_LOOK: CharacterLook = {
  skinColor: '#F3C9A5',
  hairId: 'hair_short_neat',
  hairColor: '#2B2420',
  eyebrowId: 'brow_natural',
  eyeId: 'eye_warm_round',
  noseId: 'nose_soft',
  mouthId: 'mouth_smile',
  outfitId: 'outfit_hoodie_casual',
  outfitColor: '#2E7CC8',
  accessoryId: 'acc_none',
};

export function createDefaultWardrobeAndDecorState(): WardrobeAndDecorState {
  return {
    ownedIds: [
      'hair_short_neat',
      'brow_natural',
      'eye_warm_round',
      'nose_soft',
      'mouth_smile',
      'outfit_hoodie_casual',
      'acc_none',
      'furn_desk_basic',
      'furn_tripod_basic',
      'furn_sofa_basic',
      'furn_kitchen_basic',
    ],
    activeLook: DEFAULT_CHARACTER_LOOK,
    roomLayouts: {
      studio: {
        roomId: 'studio',
        wallColor: '#F4EDE2',
        floorColor: '#C99B6B',
        slots: {
          desk: { slotId: 'desk', itemId: 'furn_desk_basic' },
          tripod: { slotId: 'tripod', itemId: 'furn_tripod_basic' },
        },
      },
      living: {
        roomId: 'living',
        wallColor: '#F6F1E7',
        floorColor: '#CFA57A',
        slots: {
          sofa: { slotId: 'sofa', itemId: 'furn_sofa_basic' },
        },
      },
      kitchen: {
        roomId: 'kitchen',
        wallColor: '#F2EFE9',
        floorColor: '#D6C7B2',
        slots: {
          counter: { slotId: 'counter', itemId: 'furn_kitchen_basic' },
        },
      },
    },
    currentRoomId: 'studio',
  };
}

export function createDefaultDailyCounters(): DailyCounters {
  return {
    sideGigsToday: 0,
    quickSnacksToday: 0,
    roomTidiedToday: false,
  };
}

/**
 * Safely migrates a Sprint 1 or Sprint 2A saved `RunState` to include all latest defaults
 * (stamina, hunger, foodInventory, sourceLibrary, 4 time slots, dailyCounters, wardrobeAndDecor)
 * without losing player progress, RNG state, or channel metrics.
 */
export function migrateRunState(raw: unknown): RunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<RunState>;
  if (typeof candidate.currentMonth !== 'number' || !Number.isFinite(candidate.currentMonth) || !candidate.creator) {
    return null;
  }
  const creator = candidate.creator;
  if (!creator.vitals || !creator.finances || !creator.channel) {
    return null;
  }

  const maxMonths = DEFAULT_GAME_CONFIG.maxCareerMonths;
  const daysPerMonth = DEFAULT_GAME_CONFIG.daysPerMonth ?? 28;
  const safeMonth = clamp(Math.floor(candidate.currentMonth), 1, maxMonths);
  const currentDay =
    typeof candidate.currentDay === 'number' && Number.isFinite(candidate.currentDay)
      ? clamp(Math.floor(candidate.currentDay), 1, daysPerMonth)
      : 1;

  const rawSlotIdx = safeFinite(candidate.timeSlotIndex, 0);
  const safeSlotIdx = clamp(Math.floor(rawSlotIdx), 0, 3) as TimeSlotIndex;
  const safeTimeSlot: TimeSlot =
    candidate.timeSlot && TIME_SLOT_ORDER.includes(candidate.timeSlot)
      ? candidate.timeSlot
      : TIME_SLOT_ORDER[safeSlotIdx] ?? 'morning';

  const safeDailyCounters: DailyCounters = {
    sideGigsToday: Math.max(0, Math.floor(safeFinite(candidate.dailyCounters?.sideGigsToday, 0))),
    quickSnacksToday: Math.max(
      0,
      Math.floor(safeFinite(candidate.dailyCounters?.quickSnacksToday, 0)),
    ),
    roomTidiedToday: Boolean(candidate.dailyCounters?.roomTidiedToday),
  };

  const defaultWardrobe = createDefaultWardrobeAndDecorState();
  const safeWardrobe: WardrobeAndDecorState = candidate.wardrobeAndDecor
    ? {
        ownedIds: Array.isArray(candidate.wardrobeAndDecor.ownedIds)
          ? candidate.wardrobeAndDecor.ownedIds
          : defaultWardrobe.ownedIds,
        activeLook: {
          ...defaultWardrobe.activeLook,
          ...(candidate.wardrobeAndDecor.activeLook ?? {}),
        },
        roomLayouts: {
          studio: candidate.wardrobeAndDecor.roomLayouts?.studio ?? defaultWardrobe.roomLayouts.studio,
          living: candidate.wardrobeAndDecor.roomLayouts?.living ?? defaultWardrobe.roomLayouts.living,
          kitchen: candidate.wardrobeAndDecor.roomLayouts?.kitchen ?? defaultWardrobe.roomLayouts.kitchen,
        },
        currentRoomId:
          candidate.wardrobeAndDecor.currentRoomId === 'living' ||
          candidate.wardrobeAndDecor.currentRoomId === 'kitchen' ||
          candidate.wardrobeAndDecor.currentRoomId === 'studio'
            ? candidate.wardrobeAndDecor.currentRoomId
            : 'studio',
        ...(candidate.wardrobeAndDecor.avatarDataUrl
          ? { avatarDataUrl: candidate.wardrobeAndDecor.avatarDataUrl }
          : {}),
      }
    : defaultWardrobe;

  const rawEnergy = safeFinite(creator.vitals.energy, 80);
  const rawStamina = safeFinite(creator.vitals.stamina, rawEnergy);
  const rawHunger = safeFinite(creator.vitals.hunger, BALANCE.dayCycle.initialHunger);
  const sanitizedVitals = clampVitals({
    energy: rawStamina,
    stamina: rawStamina,
    hunger: rawHunger,
    health: safeFinite(creator.vitals.health, 100),
    stress: safeFinite(creator.vitals.stress, 10),
  });

  const safeDebtLimit = Math.max(
    0,
    Math.round(safeFinite(creator.finances.debtLimit, DEFAULT_GAME_CONFIG.baseDebtLimit)),
  );
  const rawCash = Math.round(safeFinite(creator.finances.cash, 0));
  const safeCash = candidate.isEnded ? rawCash : Math.max(-safeDebtLimit, rawCash);

  const sanitizedFood: Record<string, number> = {};
  if (creator.foodInventory && typeof creator.foodInventory === 'object') {
    for (const [k, v] of Object.entries(creator.foodInventory)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1) {
        sanitizedFood[k] = Math.floor(v);
      }
    }
  }

  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 16;
  const sanitizedSources = Array.isArray(candidate.sourceLibrary)
    ? candidate.sourceLibrary.slice(0, maxStorage)
    : [];

  return {
    ...(candidate as RunState),
    schemaVersion: candidate.schemaVersion === 3 ? 3 : 2,
    currentMonth: safeMonth,
    currentDay,
    timeSlot: safeTimeSlot,
    timeSlotIndex: safeSlotIdx,
    dailyCounters: safeDailyCounters,
    activeFilmingBatch: candidate.activeFilmingBatch ?? null,
    wardrobeAndDecor: safeWardrobe,
    actionPointsRemaining: Math.max(0, Math.floor(safeFinite(candidate.actionPointsRemaining, 0))),
    sourceLibrary: sanitizedSources,
    creator: {
      ...creator,
      vitals: sanitizedVitals,
      finances: {
        ...creator.finances,
        cash: safeCash,
        monthlySalary: Math.max(0, Math.round(safeFinite(creator.finances.monthlySalary, 0))),
        monthlyUpkeep: Math.max(0, Math.round(safeFinite(creator.finances.monthlyUpkeep, 300))),
        debtLimit: safeDebtLimit,
        totalRevenue: Math.max(0, Math.round(safeFinite(creator.finances.totalRevenue, 0))),
        familyLoansUsed: Math.max(0, Math.floor(safeFinite(creator.finances.familyLoansUsed, 0))),
      },
      relationships: {
        family: clampStat(safeFinite(creator.relationships?.family, 65)),
        friends: clampStat(safeFinite(creator.relationships?.friends, 60)),
        partner_collab: clampStat(safeFinite(creator.relationships?.partner_collab, 40)),
      },
      lastSocialMonth: creator.lastSocialMonth ?? {
        family: safeMonth,
        friends: safeMonth,
        partner_collab: safeMonth,
      },
      foodInventory: sanitizedFood,
    },
  };
}

/**
 * Recommends unlocked niches matching the current month's hot trend, the creator's personal talents,
 * or the creator's highest mastery niches (excluding the saturated niche when alternatives exist).
 */
export function getRecommendedNiches(state: RunState): ReadonlyArray<NicheId> {
  const unlocked = state.unlockedNiches;
  const candidates: NicheId[] = [];

  if (unlocked.includes(state.currentTrend.hotNiche)) {
    candidates.push(state.currentTrend.hotNiche);
  }

  for (const nicheId of unlocked) {
    const def = getNiche(nicheId);
    const matchesTalent = state.creator.talents.some((t) => def.favoredTalents.includes(t));
    if (matchesTalent && nicheId !== state.currentTrend.saturatedNiche) {
      candidates.push(nicheId);
    }
  }

  if (unlocked.includes(state.creator.startingNiche)) {
    candidates.push(state.creator.startingNiche);
  }

  return candidates.filter((niche, index, arr) => arr.indexOf(niche) === index);
}

export const gameEngine: GameEngineApi = {
  getCatalog,
  createInitialMetaState,
  getUnlockedNiches,
  createNewRun,
  dispatchAction,
  commitRunToMeta,
  purchaseMetaUpgrade,
  getMetaUpgradeCost,
  getEditGridSize,
  scoreEditGrid,
  formatCareerDate,
  getRecommendedNiches,
  migrateRunState,
};
