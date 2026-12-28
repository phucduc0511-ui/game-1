import type { NicheId, PersonalTalentId, PlatformId } from './content';

export type SkillId = 'editing' | 'charisma' | 'algorithmSeo' | 'resilience';

export type CreatorSkills = Record<SkillId, number>;

export type EquipmentSlot = 'camera' | 'audio' | 'computer' | 'lighting';

export type EquipmentTier = 0 | 1 | 2 | 3;

export type EquipmentLoadout = Record<EquipmentSlot, EquipmentTier>;

export type EnvironmentTier = 0 | 1 | 2 | 3;

export type NicheMasteryMap = Record<NicheId, number>;

export type StartingBackgroundId = 'student' | 'office_worker' | 'freelancer';

export type EmploymentStatus = 'student' | 'office_worker' | 'full_time_creator';

export type RelationshipId = 'family' | 'friends' | 'partner_collab';

export type RelationshipMap = Record<RelationshipId, number>;

/** Mapping of MealItem.id -> owned quantity in fridge/pantry (Sprint 2A). */
export type FoodInventory = Readonly<Record<string, number>>;

export interface BackgroundDefinition {
  readonly id: StartingBackgroundId;
  readonly name: string;
  readonly description: string;
  readonly startingCashDelta: number;
  readonly monthlySalary: number;
  readonly monthlyUpkeepDelta: number;
  /** AP reserved each month while in this status before quitting/graduating (Sprint 1 legacy) */
  readonly reservedApPerMonth: number;
  /** Daily stamina reserved for study/day job in Sprint 2A */
  readonly reservedStaminaPerDay?: number;
  readonly monthlyStressDelta: number;
  readonly courseCostMultiplier: number;
  /** Month when students automatically graduate (undefined for non-students) */
  readonly graduationMonth?: number;
}

export interface CreatorVitals {
  /** 0..100 (Sprint 1 energy; mirrors stamina in Sprint 2A for backward compatibility) */
  readonly energy: number;
  /** 0..100 (Sprint 2A primary daily action resource replacing fixed AP) */
  readonly stamina?: number;
  /** 0..100 (Sprint 2A Độ No — drops each day/action; restored by eating MealItem) */
  readonly hunger?: number;
  /** 0..100; <= 0 triggers health_collapse */
  readonly health: number;
  /** 0..100; >= 100 triggers burnout */
  readonly stress: number;
}

export interface CreatorFinances {
  /** Current cash; can drop below 0 up to -debtLimit */
  readonly cash: number;
  /** Active monthly salary from day job (0 when full-time creator) */
  readonly monthlySalary: number;
  /** Fixed monthly living + studio upkeep deducted at month end */
  readonly monthlyUpkeep: number;
  /** Max allowed negative cash before bankruptcy */
  readonly debtLimit: number;
  /** Cumulative gross revenue earned in this run */
  readonly totalRevenue: number;
  /** Count of emergency loans taken from family during this run */
  readonly familyLoansUsed: number;
}

export interface ChannelMetrics {
  readonly subscribersByPlatform: Record<PlatformId, number>;
  readonly monetizedPlatforms: Record<PlatformId, boolean>;
  readonly totalSubscribers: number;
  readonly peakSubscribers: number;
  /** Loyal fans who protect views when pivoting across multiple niches */
  readonly coreFans: number;
  readonly totalViews: number;
  /** 0..100 platform recommendation trust */
  readonly algorithmTrust: number;
  /** 0..100 brand & audience reputation */
  readonly brandReputation: number;
  /** Cumulative passive evergreen catalog weight */
  readonly evergreenBacklogPower: number;
}

export interface CreatorState {
  readonly name: string;
  readonly background: StartingBackgroundId;
  readonly employmentStatus: EmploymentStatus;
  readonly startingNiche: NicheId;
  readonly talents: ReadonlyArray<PersonalTalentId>;
  readonly vitals: CreatorVitals;
  readonly finances: CreatorFinances;
  readonly relationships: RelationshipMap;
  /** Optional last month each relationship was interacted with (for neglect decay tracking) */
  readonly lastSocialMonth?: RelationshipMap;
  /** Owned meals/food items in pantry (Sprint 2A) */
  readonly foodInventory?: FoodInventory;
  readonly skills: CreatorSkills;
  readonly equipment: EquipmentLoadout;
  readonly environmentTier: EnvironmentTier;
  readonly nicheMastery: NicheMasteryMap;
  readonly channel: ChannelMetrics;
  readonly activeDevelopmentCardIds: ReadonlyArray<string>;
  /** Modifiers inherited from roguelite meta upgrades + development cards */
  readonly passiveModifiers: {
    readonly stressGainMultiplier: number;
    readonly courseExpMultiplier: number;
    readonly courseCostMultiplier: number;
    readonly supplyCostMultiplier: number;
    readonly ignoreAudienceDilution: boolean;
  };
}
