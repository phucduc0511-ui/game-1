import type { NicheId, PersonalTalentId, UnlockableNicheId } from './content';
import type { StartingBackgroundId } from './creator';

export type RunEndReason =
  | 'bankruptcy'
  | 'burnout'
  | 'health_collapse'
  | 'retired_early'
  | 'career_completed';

export type MetaUpgradeId =
  | 'starting_cash'
  | 'innate_editing'
  | 'innate_charisma'
  | 'innate_seo'
  | 'stress_resistance'
  | 'fast_learner'
  | 'starter_gear'
  | 'debt_cushion'
  | 'unlock_cooking'
  | 'unlock_podcast'
  | 'unlock_lifestyle'
  | 'unlock_education';

export type MetaUpgradeCategory = 'starter_bonus' | 'niche_unlock';

export interface MetaUpgradeDefinition {
  readonly id: MetaUpgradeId;
  readonly category: MetaUpgradeCategory;
  readonly name: string;
  readonly description: string;
  readonly maxLevel: number;
  readonly baseCost: number;
  readonly costIncrement: number;
  readonly effectPerLevelLabel: string;
  readonly unlocksNiche?: UnlockableNicheId;
}

export interface LegacyPointBreakdown {
  readonly fromSubscribers: number;
  readonly fromViews: number;
  readonly fromCoreFans: number;
  readonly fromMonthsSurvived: number;
  readonly fromMasteredNiches: number;
  readonly completionBonus: number;
  readonly totalAwarded: number;
}

export interface RunSummary {
  readonly runNumber: number;
  readonly creatorName: string;
  readonly background: StartingBackgroundId;
  readonly seed: number;
  readonly endReason: RunEndReason;
  readonly monthsSurvived: number;
  readonly peakSubscribers: number;
  readonly coreFans: number;
  readonly totalViews: number;
  readonly totalRevenue: number;
  readonly finalCash: number;
  readonly masteredNiches: ReadonlyArray<NicheId>;
  readonly legacyBreakdown: LegacyPointBreakdown;
}

export interface MetaSaveState {
  readonly version: 1;
  readonly totalRunsCompleted: number;
  readonly legacyPointsBalance: number;
  readonly totalLegacyPointsEarned: number;
  readonly upgrades: Record<MetaUpgradeId, number>;
  readonly history: ReadonlyArray<RunSummary>;
}

export interface NewRunOptions {
  readonly creatorName: string;
  readonly background: StartingBackgroundId;
  readonly startingNiche: NicheId;
  readonly startingTalent: PersonalTalentId;
  readonly seed?: number;
}
