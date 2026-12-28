import type {
  GameCatalog,
  GameEngineApi,
  NicheId,
  RunState,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from './config';
import { GAME_CATALOG } from './data/catalog';
import { REST_OPTIONS, SIDE_GIG } from './data/lifeSim';
import { getNiche } from './data/niches';
import { createNewRun } from './engine/createRun';
import {
  autoPackBlocks,
  canPlaceBlock,
  createEditGridState,
  getEditGridSize,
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
  getProductionApCost,
  validateContentDraft,
} from './engine/productionSession';
import { dispatchAction } from './engine/turnResolver';
import { getEffectiveCourseCost, getEffectiveEquipmentCost } from './engine/upgradeSystem';

export {
  BALANCE,
  DEFAULT_GAME_CONFIG,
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
  getEditGridSize,
  getEffectiveCourseCost,
  getEffectiveEquipmentCost,
  getFamilyLoanAmount,
  getMasteredNiches,
  getMetaUpgradeCost,
  getOccupancyMatrix,
  getProductionApCost,
  getUnlockedNiches,
  normalizeBlockShape,
  placeBlockOnGrid,
  purchaseMetaUpgrade,
  removeBlockFromGrid,
  rotateBlockShape,
  rotateEditBlock,
  rotateTrayBlockInGrid,
  scoreEditGrid,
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
    const dayOfMonth = Math.max(1, Math.min(28, Math.floor(day)));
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

/**
 * Safely migrates a Sprint 1 saved `RunState` (schemaVersion undefined/1) to Sprint 2A defaults
 * without losing player progress, RNG state, or channel metrics.
 */
export function migrateRunState(raw: unknown): RunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<RunState>;
  if (typeof candidate.currentMonth !== 'number' || !candidate.creator) {
    return null;
  }
  const creator = candidate.creator;
  const stamina =
    typeof creator.vitals.stamina === 'number' ? creator.vitals.stamina : creator.vitals.energy;
  const hunger = typeof creator.vitals.hunger === 'number' ? creator.vitals.hunger : 80;
  const currentDay =
    typeof candidate.currentDay === 'number' && candidate.currentDay >= 1
      ? Math.min(28, Math.floor(candidate.currentDay))
      : 1;

  return {
    ...(candidate as RunState),
    schemaVersion: 2,
    currentDay,
    sourceLibrary: Array.isArray(candidate.sourceLibrary) ? candidate.sourceLibrary : [],
    creator: {
      ...creator,
      vitals: {
        ...creator.vitals,
        stamina,
        hunger,
      },
      foodInventory: creator.foodInventory ?? {},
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
