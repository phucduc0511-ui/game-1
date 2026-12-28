import type { GameConfig } from '@game-types/index';

/**
 * Default Sprint 1 career configuration (5-8 years = 60-96 months).
 * Owned by [GAMEPLAY].
 */
export const DEFAULT_GAME_CONFIG: GameConfig = {
  careerMilestoneMonths: 60,
  maxCareerMonths: 96,
  minRetireMonth: 12,
  actionPointsPerMonth: 3,
  baseStartingCash: 800,
  baseDebtLimit: 500,
  nicheMasteryThreshold: 50,
};

/**
 * Internal balance knobs (Sprint 1 starting values).
 * Not part of the `src/types/` contract — tune freely inside `src/core/`.
 */
export const BALANCE = {
  /** Block-Edit (GDD §5) */
  edit: {
    lineBonusPerLine: 0.08,
    fullGridBonus: 1.2,
    fillWeight: 55,
    qualityWeight: 45,
    /** Average block score per cell considered "excellent" */
    referenceScorePerCell: 20,
    autoProductionPenalty: 0.9,
  },
  /** Filming mini-game */
  filming: {
    goldScore: 100,
    sweetScore: 75,
    nearScore: 45,
    missScore: 20,
    nearMargin: 0.08,
    incidentBaseScore: 55,
    autoBaseScore: 60,
    autoTierBonus: 4,
    autoJitter: 6,
  },
  /** Production costs */
  production: {
    apCost: { standard: 1, ambitious: 2 },
    ambitiousSupplyMultiplier: 1.5,
    ambitiousVitalsMultiplier: 1.6,
    ambitiousQualityMultiplier: 1.15,
    secondaryNicheSupplyShare: 0.5,
  },
  /** Content performance (GDD §3.3 & §4) */
  content: {
    talentMatchMultiplier: 1.15,
    trendHunterMultiplier: 1.15,
    trendTalentMultiplier: 1.1,
    synergyMultiplier: 1.15,
    synergyMasteryThreshold: 25,
    dilutionPenalty: 0.2,
    dilutionChannelThreshold: 10_000,
    dilutionMasteryThreshold: 15,
    /** Core-fan ratio (coreFans / totalSubs) where the dilution penalty fully disappears */
    dilutionCoreFanRatioImmunity: 0.25,
    lowEnergyThreshold: 20,
    lowEnergyQualityMultiplier: 0.85,
    viralMinMultiplier: 3,
    viralMaxMultiplier: 6,
    viralChanceCap: 0.6,
    noiseMin: 0.85,
    noiseMax: 1.15,
    evergreenViewShare: 0.05,
    evergreenMonthlyDecay: 0.97,
    platform: {
      tiktok: { baseReach: 400, reachPerSub: 1.3, reachMultiplier: 1.8, subConversion: 0.032 },
      youtube: { baseReach: 250, reachPerSub: 1.1, reachMultiplier: 1.0, subConversion: 0.04 },
    },
    /** Sub conversion is divided by (1 + subs / softCap) to slow down huge channels */
    subConversionSoftCap: 60_000,
    coreFanRateByGrade: { D: 0.02, C: 0.04, B: 0.07, A: 0.11, S: 0.15, SS: 0.2 },
  },
  /** Life sim (GDD §3) */
  life: {
    baseMonthlyStressRelief: 6,
    familySupportThreshold: 70,
    familySupportStressRelief: 3,
    familyPressureThreshold: 25,
    familyPressureStress: 5,
    partnerCollabThreshold: 60,
    partnerLowThreshold: 20,
    partnerLowStress: 3,
    studentAllowance: 150,
    studentAllowanceFamilyThreshold: 50,
    studentEarlyQuitMonth: 12,
    neglectMonths: 3,
    neglectDecay: 3,
    familyLoanBase: 800,
    familyLoanStep: 200,
    familyLoanMin: 200,
    familyLoanRelationshipCost: 15,
    resilienceStressReductionCap: 0.4,
    healthDamageWhenExhausted: 1,
  },
  /** Monthly random rolls */
  monthly: {
    eventChance: 0.35,
    bookingChance: 0.3,
    bookingChanceWhenBroke: 0.45,
    bookingDurationMonths: 2,
    maxAcceptedBookings: 3,
  },
  /** Booking payout scaling with channel size */
  booking: {
    subscriberScale: 20_000,
    maxPayoutMultiplier: 6,
  },
  /** Roguelite milestones */
  milestones: {
    subscriberMilestones: [100_000, 1_000_000] as ReadonlyArray<number>,
    draftSize: 3,
  },
} as const;
