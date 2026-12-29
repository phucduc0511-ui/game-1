import type {
  BookingOffer,
  ContentDraftInput,
  ContentGrade,
  ContentPerformanceResult,
  CreatorState,
  EditGridScoreBreakdown,
  NicheId,
  RunState,
} from '@game-types/index';
import { BALANCE } from '../config';
import { CARD_IDS, CARD_TUNING } from '../data/cardsAndEvents';
import { COZY_NICHES, getNiche } from '../data/niches';
import { getPlatform } from '../data/platforms';
import { getEnvironment, getSupplyOption } from '../data/upgrades';
import type { SeededRng } from '../rng';
import { totalEquipmentQualityBonus } from './productionSession';
import { adjustStressDelta, clamp, clamp01, clampStat, clampVitals, hasCard } from './stateHelpers';

export function qualityScoreToGrade(score: number): ContentGrade {
  if (score >= 90) return 'SS';
  if (score >= 78) return 'S';
  if (score >= 65) return 'A';
  if (score >= 50) return 'B';
  if (score >= 35) return 'C';
  return 'D';
}

export interface ContentSimulationParams {
  readonly state: RunState;
  readonly contentId: string;
  readonly draft: ContentDraftInput;
  readonly supplyCost: number;
  readonly filmingScore: number;
  readonly editScore: number;
  readonly editBreakdown: EditGridScoreBreakdown;
  readonly bookingOffer?: BookingOffer;
  readonly extraFilmingEnergyDelta?: number;
  readonly extraFilmingStressDelta?: number;
  /** Sprint 2B: count of placed outdoor_trip / outdoor-role sources driving Outdoor ROI boost */
  readonly outdoorSourceCount?: number;
  readonly rng: SeededRng;
}

export interface ContentSimulationOutcome {
  readonly result: ContentPerformanceResult;
  readonly updatedCreator: CreatorState;
  readonly remainingAcceptedBookings: ReadonlyArray<BookingOffer>;
  readonly unlockedFirstMonetization: boolean;
  readonly crossedSubscriberMilestones: ReadonlyArray<number>;
}

/**
 * Converts a completed Filming + Block-Edit session into `ContentPerformanceResult`
 * and computes the immutable `CreatorState` update (channel, finances, vitals, mastery).
 *
 * Note: `supplyCost` and `AP` are expected to be deducted by the caller when the session starts
 * (or immediately before calling this function in auto-production), while `revenue` is added here.
 */
export function simulateContentPerformance(
  params: ContentSimulationParams,
): ContentSimulationOutcome {
  const {
    state,
    contentId,
    draft,
    supplyCost,
    filmingScore,
    editScore,
    editBreakdown,
    bookingOffer,
    extraFilmingEnergyDelta = 0,
    extraFilmingStressDelta = 0,
    outdoorSourceCount = 0,
    rng,
  } = params;

  const { creator, currentTrend } = state;
  const platform = getPlatform(draft.platform);
  const primaryNiche = getNiche(draft.primaryNiche);
  const environment = getEnvironment(creator.environmentTier);
  const supplyOpt = getSupplyOption(draft.supplyTier);

  const ownsSelectedTalent = creator.talents.includes(draft.talentId);

  // Sprint 2B Outdoor ROI detection
  const adjacencyLogsPreview = editBreakdown.adjacencyLogs ?? [];
  const hasOutdoorComboAdjacency = adjacencyLogsPreview.some(
    (log) =>
      log.ruleId === 'outdoor_broll_cinematic' ||
      (log.ruleId === 'audio_aroll_synergy' && log.label.includes('Ngoại cảnh')),
  );
  const hasMultiOutdoorBoost = outdoorSourceCount >= 2;
  const hasOutdoorComboBoost = !hasMultiOutdoorBoost && outdoorSourceCount >= 1 && hasOutdoorComboAdjacency;
  const outdoorQualityBonus = hasMultiOutdoorBoost
    ? BALANCE.content.outdoorMultiQualityBonus
    : hasOutdoorComboBoost
      ? BALANCE.content.outdoorComboQualityBonus
      : 0;
  const effectiveQualityCap =
    hasMultiOutdoorBoost || hasOutdoorComboBoost
      ? Math.min(100, environment.qualityCap + BALANCE.content.outdoorCapLift)
      : environment.qualityCap;

  // 1. Quality score & grade
  const weightedSkill =
    creator.skills.editing * platform.editingWeight +
    creator.skills.charisma * platform.charismaWeight +
    creator.skills.algorithmSeo * platform.seoWeight;
  const gearScore = Math.min(100, totalEquipmentQualityBonus(creator) * 1.25);
  const masteryScore = creator.nicheMastery[draft.primaryNiche];
  const deepDiveBonus =
    ownsSelectedTalent &&
    draft.talentId === 'deep_dive' &&
    (draft.primaryNiche === 'review' ||
      draft.primaryNiche === 'education' ||
      draft.primaryNiche === 'gaming')
      ? 8
      : 0;

  const craftScore = clamp(
    weightedSkill * 0.5 + gearScore * 0.3 + masteryScore * 0.2 + deepDiveBonus,
    0,
    100,
  );
  const rawQuality = 0.35 * filmingScore + 0.4 * editScore + 0.25 * craftScore + outdoorQualityBonus;
  const scopeQualityMult =
    draft.scope === 'ambitious' ? BALANCE.production.ambitiousQualityMultiplier : 1;
  const energyQualityMult =
    creator.vitals.energy < BALANCE.content.lowEnergyThreshold
      ? BALANCE.content.lowEnergyQualityMultiplier
      : 1;
  const qualityScore = clamp(
    Math.round(Math.min(effectiveQualityCap, rawQuality * scopeQualityMult * energyQualityMult)),
    0,
    100,
  );
  const grade = qualityScoreToGrade(qualityScore);

  // 2. Talent, Trend, Hybrid Synergy & Audience Dilution
  const hadTalentMatch = ownsSelectedTalent && primaryNiche.favoredTalents.includes(draft.talentId);

  const isHotPrimary = currentTrend.hotNiche === draft.primaryNiche;
  const isHotSecondary =
    draft.secondaryNiche !== undefined && currentTrend.hotNiche === draft.secondaryNiche;
  const isSaturatedPrimary = currentTrend.saturatedNiche === draft.primaryNiche;
  const hadTrendMatch = isHotPrimary || isHotSecondary;

  let trendMultiplier = 1;
  if (isHotPrimary) {
    trendMultiplier = currentTrend.hotMultiplier;
  } else if (isHotSecondary) {
    trendMultiplier = 1 + (currentTrend.hotMultiplier - 1) * 0.5;
  } else if (isSaturatedPrimary) {
    trendMultiplier = currentTrend.saturatedMultiplier;
  }
  if (hadTrendMatch && ownsSelectedTalent && draft.talentId === 'trend_hunter') {
    trendMultiplier *= BALANCE.content.trendHunterMultiplier;
  }
  if (ownsSelectedTalent && draft.talentId === currentTrend.favoredTalent) {
    trendMultiplier *= BALANCE.content.trendTalentMultiplier;
  }

  const hadSynergyBonus =
    draft.secondaryNiche !== undefined &&
    creator.nicheMastery[draft.primaryNiche] >= BALANCE.content.synergyMasteryThreshold &&
    creator.nicheMastery[draft.secondaryNiche] >= BALANCE.content.synergyMasteryThreshold;

  const isUnfamiliarNiche =
    creator.nicheMastery[draft.primaryNiche] < BALANCE.content.dilutionMasteryThreshold ||
    (draft.secondaryNiche !== undefined &&
      creator.nicheMastery[draft.secondaryNiche] < BALANCE.content.dilutionMasteryThreshold);
  const dilutionImmune =
    creator.passiveModifiers.ignoreAudienceDilution ||
    hasCard(creator, CARD_IDS.multitaskMaster);

  let effectiveDilutionPenalty = 0;
  if (
    !dilutionImmune &&
    creator.channel.totalSubscribers > BALANCE.content.dilutionChannelThreshold &&
    isUnfamiliarNiche
  ) {
    const coreFanRatio =
      creator.channel.totalSubscribers > 0
        ? creator.channel.coreFans / creator.channel.totalSubscribers
        : 0;
    const mitigation = clamp01(coreFanRatio / BALANCE.content.dilutionCoreFanRatioImmunity);
    effectiveDilutionPenalty = BALANCE.content.dilutionPenalty * (1 - mitigation);
  }
  const hadAudienceDilution = effectiveDilutionPenalty > 0.01;
  const dilutionMultiplier = 1 - effectiveDilutionPenalty;

  // 3. Booking payout, backlash roll & Sprint 2A Adjacency interactions
  const adjacencyLogs = editBreakdown.adjacencyLogs ?? [];
  const adjacencyViralBonus = adjacencyLogs.reduce((sum, log) => sum + (log.viralBonus ?? 0), 0);
  const hasDramaHookCombo = adjacencyLogs.some((log) => log.ruleId === 'drama_hook_viral');
  const hasDramaBookingConflict = adjacencyLogs.some(
    (log) => log.ruleId === 'booking_drama_penalty',
  );

  let bookingPayout = 0;
  let hadBookingBacklash = false;
  let bookingRepDelta = 0;
  let bookingBacklashStress = 0;
  let remainingAcceptedBookings = state.acceptedBookingOffers;

  if (bookingOffer && editBreakdown.bookingPlaced) {
    const brandMagnetMult = hasCard(creator, CARD_IDS.brandMagnet)
      ? CARD_TUNING.brandMagnetPayoutFactor
      : 1;
    const dramaBookingMult = hasDramaBookingConflict
      ? BALANCE.content.dramaBookingPayoutFactor
      : 1;
    bookingPayout = Math.round(bookingOffer.payout * brandMagnetMult * dramaBookingMult);
    if (hasDramaBookingConflict) {
      bookingRepDelta += BALANCE.content.dramaBookingReputationPenalty;
    }
    if (bookingOffer.riskTier === 'risky' && rng.chance(bookingOffer.backlashChance)) {
      hadBookingBacklash = true;
      bookingRepDelta += bookingOffer.reputationDeltaOnBacklash;
      bookingBacklashStress = bookingOffer.stressDeltaOnBacklash;
    } else {
      bookingRepDelta += bookingOffer.reputationDeltaOnSafe;
    }
    remainingAcceptedBookings = state.acceptedBookingOffers.filter(
      (offer) => offer.id !== bookingOffer.id,
    );
  }

  // 4. Views, Viral, Subscribers, Core Fans & Ad Revenue
  const platCfg = BALANCE.content.platform[draft.platform];
  const prevPlatformSubs = creator.channel.subscribersByPlatform[draft.platform];
  const partnerCollabActive =
    creator.relationships.partner_collab >= BALANCE.life.partnerCollabThreshold;

  const outdoorViralBonus = hasMultiOutdoorBoost
    ? BALANCE.content.outdoorMultiViralBonus
    : hasOutdoorComboBoost
      ? BALANCE.content.outdoorComboViralBonus
      : 0;
  const outdoorReachMultiplier = hasMultiOutdoorBoost
    ? BALANCE.content.outdoorMultiReachMultiplier
    : hasOutdoorComboBoost
      ? BALANCE.content.outdoorComboReachMultiplier
      : 1;
  const outdoorSubConvMultiplier = hasMultiOutdoorBoost
    ? BALANCE.content.outdoorMultiSubConvMultiplier
    : hasOutdoorComboBoost
      ? BALANCE.content.outdoorComboSubConvMultiplier
      : 1;

  const viralChance = clamp(
    platform.viralBaseChance +
      supplyOpt.viralChanceBonus +
      adjacencyViralBonus +
      outdoorViralBonus +
      (ownsSelectedTalent && draft.talentId === 'comedy' ? 0.05 : 0) +
      (partnerCollabActive ? 0.04 : 0) +
      (hasCard(creator, CARD_IDS.viralSpark) ? CARD_TUNING.viralSparkChance : 0) +
      (qualityScore >= 85 ? 0.05 : 0),
    0,
    BALANCE.content.viralChanceCap,
  );
  const isViral = rng.chance(viralChance);
  const viralMultiplier = isViral
    ? rng.range(BALANCE.content.viralMinMultiplier, BALANCE.content.viralMaxMultiplier)
    : 1;

  const trustMultiplier = 0.5 + (creator.channel.algorithmTrust / 100) * 1.1;
  const qualityCurve = Math.pow(Math.max(12, qualityScore) / 55, 1.55);
  const dramaMultiplier =
    hadBookingBacklash && hasCard(creator, CARD_IDS.dramaLord)
      ? CARD_TUNING.dramaLordViewMultiplier
      : 1;
  const cardReachMultiplier = hasCard(creator, CARD_IDS.algorithmWhisperer)
    ? CARD_TUNING.algorithmWhispererReach
    : 1;
  const noise = rng.range(BALANCE.content.noiseMin, BALANCE.content.noiseMax);

  const baseReach =
    (platCfg.baseReach + prevPlatformSubs * platCfg.reachPerSub) * platCfg.reachMultiplier;
  const views = Math.max(
    25,
    Math.round(
      baseReach *
        trustMultiplier *
        qualityCurve *
        trendMultiplier *
        (hadTalentMatch ? BALANCE.content.talentMatchMultiplier : 1) *
        (hadSynergyBonus ? BALANCE.content.synergyMultiplier : 1) *
        dilutionMultiplier *
        viralMultiplier *
        dramaMultiplier *
        cardReachMultiplier *
        outdoorReachMultiplier *
        noise,
    ),
  );

  const retentionBoost =
    draft.platform === 'youtube' && ownsSelectedTalent && draft.talentId === 'storytelling'
      ? 1.15
      : 1;
  const subRate =
    (platCfg.subConversion *
      (0.4 + (qualityScore / 100) * 1.1) *
      retentionBoost *
      outdoorSubConvMultiplier) /
    (1 + prevPlatformSubs / BALANCE.content.subConversionSoftCap);
  const newSubscribers = Math.max(1, Math.round(views * subRate));

  const baseCoreRate = BALANCE.content.coreFanRateByGrade[grade];
  const talentCoreBonus =
    (ownsSelectedTalent && draft.talentId === 'storytelling' ? 0.05 : 0) +
    (ownsSelectedTalent && draft.talentId === 'cozy_chill' ? 0.04 : 0) +
    (partnerCollabActive ? 0.03 : 0);
  const nicheCoreBonus =
    draft.primaryNiche === 'podcast' ? 0.05 : draft.primaryNiche === 'cooking' ? 0.03 : 0;
  const newCoreFans = Math.max(
    0,
    Math.round(newSubscribers * (baseCoreRate + talentCoreBonus + nicheCoreBonus)),
  );

  const wasAnyPlatformMonetized =
    creator.channel.monetizedPlatforms.tiktok || creator.channel.monetizedPlatforms.youtube;
  const isMonetizedForThisClip =
    creator.channel.monetizedPlatforms[draft.platform] ||
    prevPlatformSubs >= platform.monetizationThreshold;
  const reputationRpmFactor = 0.75 + (creator.channel.brandReputation / 100) * 0.5;
  const adRevenue = isMonetizedForThisClip
    ? Math.max(
        1,
        Math.round(
          (views / 1_000) * platform.baseRpm * primaryNiche.rpmMultiplier * reputationRpmFactor,
        ),
      )
    : 0;
  const revenue = adRevenue + bookingPayout;

  const evergreenGain =
    draft.platform === 'youtube'
      ? Math.max(
          1,
          Math.round((views / 1_000) * platform.evergreenFactor * (0.5 + qualityScore / 100)),
        )
      : Math.round((views / 1_000) * platform.evergreenFactor * 0.25);

  // 5. Vitals & mastery deltas
  const scopeVitalsMult =
    draft.scope === 'ambitious' ? BALANCE.production.ambitiousVitalsMultiplier : 1;
  const baseEnergyLoss = Math.round(primaryNiche.baseEnergyCost * scopeVitalsMult);
  const energyDelta = -baseEnergyLoss + extraFilmingEnergyDelta;

  const healthFactor = hasCard(creator, CARD_IDS.ironBody)
    ? CARD_TUNING.ironBodyHealthFactor
    : 1;
  const exhaustionPenalty = creator.vitals.energy + energyDelta <= 0 ? 4 : 0;
  const healthDelta = -(
    Math.round(primaryNiche.baseHealthCost * scopeVitalsMult * healthFactor) + exhaustionPenalty
  );

  let rawProductionStress =
    primaryNiche.baseStressCost * scopeVitalsMult +
    extraFilmingStressDelta +
    (hasDramaHookCombo ? BALANCE.content.dramaHookStressRisk : 0);
  if (
    ownsSelectedTalent &&
    draft.talentId === 'cozy_chill' &&
    COZY_NICHES.includes(draft.primaryNiche)
  ) {
    rawProductionStress -= 4;
  }
  const stressDelta =
    adjustStressDelta(creator, rawProductionStress) +
    adjustStressDelta(creator, bookingBacklashStress);

  const primaryMasteryAdd = clamp(
    3 +
      (qualityScore >= 75 ? 2 : qualityScore >= 50 ? 1 : 0) +
      (draft.scope === 'ambitious' ? 1 : 0),
    1,
    8,
  );
  const masteryGain: Partial<Record<NicheId, number>> = {
    [draft.primaryNiche]: primaryMasteryAdd,
    ...(draft.secondaryNiche ? { [draft.secondaryNiche]: 3 } : {}),
  };

  const nextNicheMastery = { ...creator.nicheMastery };
  nextNicheMastery[draft.primaryNiche] = clampStat(
    nextNicheMastery[draft.primaryNiche] + primaryMasteryAdd,
  );
  if (draft.secondaryNiche) {
    nextNicheMastery[draft.secondaryNiche] = clampStat(
      nextNicheMastery[draft.secondaryNiche] + 3,
    );
  }

  // 6. Updated channel & milestone checks
  const nextSubsByPlatform = {
    ...creator.channel.subscribersByPlatform,
    [draft.platform]: prevPlatformSubs + newSubscribers,
  };
  const nextMonetizedPlatforms = {
    tiktok:
      creator.channel.monetizedPlatforms.tiktok ||
      nextSubsByPlatform.tiktok >= getPlatform('tiktok').monetizationThreshold,
    youtube:
      creator.channel.monetizedPlatforms.youtube ||
      nextSubsByPlatform.youtube >= getPlatform('youtube').monetizationThreshold,
  };
  const isNowAnyMonetized = nextMonetizedPlatforms.tiktok || nextMonetizedPlatforms.youtube;
  const unlockedFirstMonetization = !wasAnyPlatformMonetized && isNowAnyMonetized;

  const prevPeak = creator.channel.peakSubscribers;
  const nextTotalSubscribers = nextSubsByPlatform.tiktok + nextSubsByPlatform.youtube;
  const nextPeakSubscribers = Math.max(prevPeak, nextTotalSubscribers);

  const crossedSubscriberMilestones = BALANCE.milestones.subscriberMilestones.filter(
    (m) => prevPeak < m && nextPeakSubscribers >= m,
  );

  const trustDelta =
    grade === 'SS'
      ? 4
      : grade === 'S'
        ? 3
        : grade === 'A'
          ? 2
          : grade === 'B'
            ? 1
            : grade === 'D'
              ? -2
              : 0;
  const contentRepDelta =
    (grade === 'SS' || grade === 'S' ? 2 : grade === 'D' ? -1 : 0) +
    (ownsSelectedTalent && draft.talentId === 'deep_dive' ? 1 : 0);

  const hungerDrop = BALANCE.production.hungerCost[draft.scope];
  const nextStamina =
    (typeof creator.vitals.stamina === 'number' ? creator.vitals.stamina : creator.vitals.energy) +
    energyDelta;

  const updatedCreator: CreatorState = {
    ...creator,
    vitals: clampVitals({
      energy: nextStamina,
      stamina: nextStamina,
      hunger: (creator.vitals.hunger ?? BALANCE.dayCycle.initialHunger) - hungerDrop,
      health: creator.vitals.health + healthDelta,
      stress: creator.vitals.stress + stressDelta,
    }),
    finances: {
      ...creator.finances,
      cash: creator.finances.cash + revenue,
      totalRevenue: creator.finances.totalRevenue + revenue,
    },
    nicheMastery: nextNicheMastery,
    channel: {
      subscribersByPlatform: nextSubsByPlatform,
      monetizedPlatforms: nextMonetizedPlatforms,
      totalSubscribers: nextTotalSubscribers,
      peakSubscribers: nextPeakSubscribers,
      coreFans: Math.min(nextTotalSubscribers, creator.channel.coreFans + newCoreFans),
      totalViews: creator.channel.totalViews + views,
      algorithmTrust: clampStat(creator.channel.algorithmTrust + trustDelta),
      brandReputation: clampStat(
        creator.channel.brandReputation + contentRepDelta + bookingRepDelta,
      ),
      evergreenBacklogPower: creator.channel.evergreenBacklogPower + evergreenGain,
    },
  };

  const result: ContentPerformanceResult = {
    id: contentId,
    month: state.currentMonth,
    platform: draft.platform,
    primaryNiche: draft.primaryNiche,
    ...(draft.secondaryNiche ? { secondaryNiche: draft.secondaryNiche } : {}),
    talentId: draft.talentId,
    supplyTier: draft.supplyTier,
    scope: draft.scope,
    supplyCost,
    qualityScore,
    grade,
    editGridFillRatio: editBreakdown.fillRatio,
    views,
    newSubscribers,
    newCoreFans,
    adRevenue,
    bookingPayout,
    revenue,
    isViral,
    hadTalentMatch,
    hadTrendMatch,
    hadSynergyBonus,
    hadAudienceDilution,
    hadBookingBacklash,
    energyDelta,
    healthDelta,
    stressDelta,
    masteryGain,
  };

  return {
    result,
    updatedCreator,
    remainingAcceptedBookings,
    unlockedFirstMonetization,
    crossedSubscriberMilestones,
  };
}
