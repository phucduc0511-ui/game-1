import type { EnvironmentTier, EquipmentSlot, EquipmentTier, RelationshipId, SkillId } from './creator';

export type RestOptionId = 'basic_rest' | 'wellness_day';

/** Sprint 2A: purchasable food/meal item that restores hunger (Độ No) and stamina */
export interface MealItem {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly cost: number;
  readonly hungerRestore: number;
  readonly staminaRestore: number;
  readonly healthDelta: number;
  readonly stressDelta: number;
}

export interface CourseDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly targetSkill: SkillId;
  readonly cost: number;
  readonly apCost: number;
  readonly energyCost: number;
  readonly stressDelta: number;
  readonly skillGain: number;
  readonly minSkillRequired: number;
}

export interface EquipmentUpgradeDefinition {
  readonly slot: EquipmentSlot;
  readonly tier: EquipmentTier;
  readonly name: string;
  readonly description: string;
  readonly cost: number;
  readonly qualityBonus: number;
}

export interface EnvironmentDefinition {
  readonly tier: EnvironmentTier;
  readonly name: string;
  readonly description: string;
  readonly upgradeCost: number;
  readonly monthlyUpkeep: number;
  readonly qualityCap: number;
  readonly monthlyEnergyRecovery: number;
  readonly monthlyStressRelief: number;
}

export interface SocialActionDefinition {
  readonly relationship: RelationshipId;
  readonly label: string;
  readonly description: string;
  readonly apCost: number;
  readonly cashCost: number;
  readonly relationshipGain: number;
  readonly stressDelta: number;
  readonly energyDelta: number;
}

export interface EventChoiceEffect {
  readonly cashDelta?: number;
  readonly energyDelta?: number;
  readonly healthDelta?: number;
  readonly stressDelta?: number;
  readonly subscribersDelta?: number;
  readonly coreFansDelta?: number;
  readonly algorithmTrustDelta?: number;
  readonly brandReputationDelta?: number;
  readonly relationshipDeltas?: Partial<Record<RelationshipId, number>>;
}

export interface EventChoice {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly effect: EventChoiceEffect;
}

export interface RandomEventDefinition {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly minMonth?: number;
  readonly minSubscribers?: number;
  readonly weight: number;
  readonly choices: ReadonlyArray<EventChoice>;
}

export interface ActiveRandomEvent {
  readonly eventId: string;
  readonly title: string;
  readonly description: string;
  readonly choices: ReadonlyArray<EventChoice>;
}

export interface DevelopmentCardDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly badge: string;
  readonly rarity: 'common' | 'rare' | 'epic';
}

export interface PendingDevelopmentDraft {
  readonly reason: string;
  readonly choices: ReadonlyArray<DevelopmentCardDefinition>;
}
