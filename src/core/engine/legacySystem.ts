import type {
  BaseNicheId,
  CreatorState,
  LegacyPointBreakdown,
  MetaPurchaseResult,
  MetaSaveState,
  MetaUpgradeId,
  NicheId,
  RunEndReason,
  RunState,
  RunSummary,
} from '@game-types/index';
import { DEFAULT_GAME_CONFIG } from '../config';
import { findMetaUpgrade } from '../data/metaUpgrades';
import { NICHES } from '../data/niches';

const BASE_NICHES: ReadonlyArray<BaseNicheId> = ['gaming', 'mukbang', 'travel', 'review'];

export function createInitialMetaState(): MetaSaveState {
  return {
    version: 1,
    totalRunsCompleted: 0,
    legacyPointsBalance: 0,
    totalLegacyPointsEarned: 0,
    upgrades: {
      starting_cash: 0,
      innate_editing: 0,
      innate_charisma: 0,
      innate_seo: 0,
      stress_resistance: 0,
      fast_learner: 0,
      starter_gear: 0,
      debt_cushion: 0,
      unlock_cooking: 0,
      unlock_podcast: 0,
      unlock_lifestyle: 0,
      unlock_education: 0,
    },
    history: [],
  };
}

export function getUnlockedNiches(metaState: MetaSaveState): ReadonlyArray<NicheId> {
  const unlocked: NicheId[] = [...BASE_NICHES];
  if (metaState.upgrades.unlock_cooking > 0) unlocked.push('cooking');
  if (metaState.upgrades.unlock_podcast > 0) unlocked.push('podcast');
  if (metaState.upgrades.unlock_lifestyle > 0) unlocked.push('lifestyle');
  if (metaState.upgrades.unlock_education > 0) unlocked.push('education');
  return unlocked;
}

export function getMasteredNiches(creator: CreatorState): ReadonlyArray<NicheId> {
  return NICHES.filter(
    (n) => creator.nicheMastery[n.id] >= DEFAULT_GAME_CONFIG.nicheMasteryThreshold,
  ).map((n) => n.id);
}

/**
 * Computes Legacy Points awarded at the end of a run (GDD §6.3).
 * Guarantees a minimum of `5` points even on early failure so every run progresses the Legacy Tree.
 */
export function computeLegacyBreakdown(
  state: RunState,
  endReason: RunEndReason,
): LegacyPointBreakdown {
  const { channel } = state.creator;
  const masteredCount = getMasteredNiches(state.creator).length;

  const fromSubscribers = Math.floor(Math.sqrt(Math.max(0, channel.peakSubscribers)) / 10);
  const fromViews = Math.floor(3 * Math.log10(Math.max(0, channel.totalViews) + 1));
  const fromCoreFans = Math.min(40, Math.floor(Math.max(0, channel.coreFans) / 500));
  const fromMonthsSurvived = Math.floor(Math.max(0, state.currentMonth) / 4);
  const fromMasteredNiches = masteredCount * 8;

  let completionBonus = 0;
  if (endReason === 'career_completed') {
    completionBonus = 30;
  } else if (
    endReason === 'retired_early' &&
    state.currentMonth >= DEFAULT_GAME_CONFIG.careerMilestoneMonths
  ) {
    completionBonus = 15;
  } else if (endReason === 'retired_early') {
    completionBonus = 4;
  }

  const rawTotal =
    fromSubscribers +
    fromViews +
    fromCoreFans +
    fromMonthsSurvived +
    fromMasteredNiches +
    completionBonus;
  const totalAwarded = Math.max(5, rawTotal);

  return {
    fromSubscribers,
    fromViews,
    fromCoreFans,
    fromMonthsSurvived,
    fromMasteredNiches,
    completionBonus,
    totalAwarded,
  };
}

export function buildRunSummary(state: RunState, endReason: RunEndReason): RunSummary {
  return {
    runNumber: state.runNumber,
    creatorName: state.creator.name,
    background: state.creator.background,
    seed: state.seed,
    endReason,
    monthsSurvived: state.currentMonth,
    peakSubscribers: state.creator.channel.peakSubscribers,
    coreFans: state.creator.channel.coreFans,
    totalViews: state.creator.channel.totalViews,
    totalRevenue: state.creator.finances.totalRevenue,
    finalCash: state.creator.finances.cash,
    masteredNiches: getMasteredNiches(state.creator),
    legacyBreakdown: computeLegacyBreakdown(state, endReason),
  };
}

/**
 * Commits a finished `RunState` into `MetaSaveState` idempotently (safe if invoked twice for the same run).
 */
export function commitRunToMeta(metaState: MetaSaveState, endedRun: RunState): MetaSaveState {
  if (!endedRun.isEnded || !endedRun.summary) {
    return metaState;
  }
  const summary = endedRun.summary;
  const alreadyCommitted = metaState.history.some(
    (entry) => entry.runNumber === summary.runNumber && entry.seed === summary.seed,
  );
  if (alreadyCommitted) {
    return metaState;
  }
  const points = summary.legacyBreakdown.totalAwarded;
  return {
    ...metaState,
    totalRunsCompleted: metaState.totalRunsCompleted + 1,
    legacyPointsBalance: metaState.legacyPointsBalance + points,
    totalLegacyPointsEarned: metaState.totalLegacyPointsEarned + points,
    history: [...metaState.history, summary],
  };
}

export function getMetaUpgradeCost(metaState: MetaSaveState, upgradeId: MetaUpgradeId): number {
  const def = findMetaUpgrade(upgradeId);
  if (!def) return 0;
  const currentLevel = metaState.upgrades[upgradeId] ?? 0;
  return def.baseCost + currentLevel * def.costIncrement;
}

export function purchaseMetaUpgrade(
  metaState: MetaSaveState,
  upgradeId: MetaUpgradeId,
): MetaPurchaseResult {
  const def = findMetaUpgrade(upgradeId);
  if (!def) {
    return {
      ok: false,
      metaState,
      errorCode: 'UNKNOWN_UPGRADE',
      message: `Không tìm thấy nâng cấp Di Sản "${String(upgradeId)}".`,
    };
  }

  const currentLevel = metaState.upgrades[upgradeId] ?? 0;
  if (currentLevel >= def.maxLevel) {
    return {
      ok: false,
      metaState,
      errorCode: 'MAX_LEVEL_REACHED',
      message: `"${def.name}" đã đạt cấp tối đa (${def.maxLevel}).`,
    };
  }

  const cost = getMetaUpgradeCost(metaState, upgradeId);
  if (metaState.legacyPointsBalance < cost) {
    return {
      ok: false,
      metaState,
      errorCode: 'INSUFFICIENT_LEGACY_POINTS',
      message: `Cần ${cost} Điểm Di Sản (hiện có ${metaState.legacyPointsBalance}).`,
    };
  }

  return {
    ok: true,
    metaState: {
      ...metaState,
      legacyPointsBalance: metaState.legacyPointsBalance - cost,
      upgrades: {
        ...metaState.upgrades,
        [upgradeId]: currentLevel + 1,
      },
    },
  };
}
