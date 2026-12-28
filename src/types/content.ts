export type PlatformId = 'tiktok' | 'youtube';

export type BaseNicheId = 'gaming' | 'mukbang' | 'travel' | 'review';

export type UnlockableNicheId = 'cooking' | 'podcast' | 'lifestyle' | 'education';

export type NicheId = BaseNicheId | UnlockableNicheId;

export type PersonalTalentId =
  | 'comedy'
  | 'storytelling'
  | 'deep_dive'
  | 'trend_hunter'
  | 'cozy_chill';

export type SupplyTier = 'budget' | 'standard' | 'premium';

export type ProductionScope = 'standard' | 'ambitious';

export type ContentGrade = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS';

export type BookingRiskTier = 'clean' | 'risky';

export interface PlatformDefinition {
  readonly id: PlatformId;
  readonly name: string;
  readonly description: string;
  /** Minimum subscribers on this platform required to earn direct view revenue */
  readonly monetizationThreshold: number;
  readonly baseRpm: number;
  readonly viralBaseChance: number;
  readonly evergreenFactor: number;
  readonly editingWeight: number;
  readonly charismaWeight: number;
  readonly seoWeight: number;
}

export interface NicheDefinition {
  readonly id: NicheId;
  readonly name: string;
  readonly description: string;
  readonly unlockedByDefault: boolean;
  readonly baseSupplyCost: number;
  readonly baseEnergyCost: number;
  readonly baseHealthCost: number;
  readonly baseStressCost: number;
  readonly rpmMultiplier: number;
  readonly favoredTalents: ReadonlyArray<PersonalTalentId>;
  readonly primarySkills: ReadonlyArray<'editing' | 'charisma' | 'algorithmSeo'>;
}

export interface PersonalTalentDefinition {
  readonly id: PersonalTalentId;
  readonly name: string;
  readonly description: string;
  readonly preferredNiches: ReadonlyArray<NicheId>;
}

export interface SupplyOption {
  readonly tier: SupplyTier;
  readonly label: string;
  readonly costMultiplier: number;
  readonly qualityBonus: number;
  readonly viralChanceBonus: number;
}

export interface BookingOffer {
  readonly id: string;
  readonly sponsorName: string;
  readonly title: string;
  readonly description: string;
  readonly riskTier: BookingRiskTier;
  readonly payout: number;
  /** Probability 0..1 of public backlash when riskTier is 'risky' */
  readonly backlashChance: number;
  readonly reputationDeltaOnSafe: number;
  readonly reputationDeltaOnBacklash: number;
  readonly stressDeltaOnBacklash: number;
  /** Grid block dimensions (e.g. 2x1 or 2x2) taken on the Block-Edit board */
  readonly blockWidth: number;
  readonly blockHeight: number;
  readonly expiresAtMonth: number;
}

export interface MonthlyTrend {
  readonly month: number;
  readonly topicTitle: string;
  readonly hotNiche: NicheId;
  readonly hotMultiplier: number;
  readonly favoredTalent: PersonalTalentId;
  readonly saturatedNiche: NicheId;
  readonly saturatedMultiplier: number;
}

export interface ContentDraftInput {
  readonly platform: PlatformId;
  readonly primaryNiche: NicheId;
  readonly secondaryNiche?: NicheId;
  readonly talentId: PersonalTalentId;
  readonly supplyTier: SupplyTier;
  readonly scope: ProductionScope;
  readonly bookingOfferId?: string;
}

export interface ContentPerformanceResult {
  readonly id: string;
  readonly month: number;
  readonly platform: PlatformId;
  readonly primaryNiche: NicheId;
  readonly secondaryNiche?: NicheId;
  readonly talentId: PersonalTalentId;
  readonly supplyTier: SupplyTier;
  readonly scope: ProductionScope;
  readonly supplyCost: number;
  readonly qualityScore: number;
  readonly grade: ContentGrade;
  readonly editGridFillRatio: number;
  readonly views: number;
  readonly newSubscribers: number;
  readonly newCoreFans: number;
  readonly adRevenue: number;
  readonly bookingPayout: number;
  readonly revenue: number;
  readonly isViral: boolean;
  readonly hadTalentMatch: boolean;
  readonly hadTrendMatch: boolean;
  readonly hadSynergyBonus: boolean;
  readonly hadAudienceDilution: boolean;
  readonly hadBookingBacklash: boolean;
  readonly energyDelta: number;
  readonly healthDelta: number;
  readonly stressDelta: number;
  readonly masteryGain: Partial<Record<NicheId, number>>;
}
