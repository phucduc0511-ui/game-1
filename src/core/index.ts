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

export function formatCareerDate(month: number): {
  readonly year: number;
  readonly monthOfYear: number;
  readonly label: string;
} {
  const safeMonth = Math.max(1, Math.floor(month));
  const year = Math.floor((safeMonth - 1) / 12) + 1;
  const monthOfYear = ((safeMonth - 1) % 12) + 1;
  return {
    year,
    monthOfYear,
    label: `Năm ${year} · Tháng ${monthOfYear}`,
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
};
