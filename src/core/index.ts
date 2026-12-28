import type {
  GameCatalog,
  GameEngineApi,
  NicheId,
  RunState,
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

/**
 * Safely migrates a Sprint 1 saved `RunState` (schemaVersion undefined/1) to Sprint 2A defaults
 * without losing player progress, RNG state, or channel metrics, and sanitizes NaN/negative-debt edge cases.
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

  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 12;
  const sanitizedSources = Array.isArray(candidate.sourceLibrary)
    ? candidate.sourceLibrary.slice(0, maxStorage)
    : [];

  return {
    ...(candidate as RunState),
    schemaVersion: 2,
    currentMonth: safeMonth,
    currentDay,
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
