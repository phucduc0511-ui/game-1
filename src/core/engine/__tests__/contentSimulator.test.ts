import { describe, expect, it } from 'vitest';
import type { BookingOffer, ContentDraftInput, EditGridScoreBreakdown, RunState } from '@game-types/index';
import { CARD_IDS } from '../../data/cardsAndEvents';
import { createInitialMetaState, createNewRun } from '../../index';
import { createRng } from '../../rng';
import { qualityScoreToGrade, simulateContentPerformance } from '../contentSimulator';

const GOOD_EDIT: EditGridScoreBreakdown = {
  baseBlockScore: 90,
  completedRows: 3,
  completedCols: 3,
  isFullGrid: true,
  occupiedCells: 9,
  totalCells: 9,
  fillRatio: 1,
  lineBonusMultiplier: 1.48,
  fullGridBonusMultiplier: 1.2,
  totalEditScore: 92,
  bookingPlaced: false,
};

function buildBaseRun(): RunState {
  const meta = createInitialMetaState();
  return createNewRun(meta, {
    creatorName: 'Sim Tester',
    background: 'freelancer',
    startingNiche: 'gaming',
    startingTalent: 'comedy',
    seed: 100,
  });
}

describe('contentSimulator engine (GAMEPLAY-03)', () => {
  it('maps quality scores to D..SS grades properly', () => {
    expect(qualityScoreToGrade(20)).toBe('D');
    expect(qualityScoreToGrade(40)).toBe('C');
    expect(qualityScoreToGrade(55)).toBe('B');
    expect(qualityScoreToGrade(70)).toBe('A');
    expect(qualityScoreToGrade(82)).toBe('S');
    expect(qualityScoreToGrade(95)).toBe('SS');
  });

  it('enforces YouTube (1.000) and TikTok (10.000) monetization thresholds accurately', () => {
    const base = buildBaseRun();
    const ytDraft: ContentDraftInput = {
      platform: 'youtube',
      primaryNiche: 'gaming',
      talentId: 'comedy',
      supplyTier: 'standard',
      scope: 'standard',
    };

    const unmonetized = simulateContentPerformance({
      state: base,
      contentId: 'c1',
      draft: ytDraft,
      supplyCost: 40,
      filmingScore: 80,
      editScore: 85,
      editBreakdown: GOOD_EDIT,
      rng: createRng(1),
    });
    expect(unmonetized.result.adRevenue).toBe(0);

    // 1.500 YouTube subscribers -> monetized, earns ad revenue
    const ytReady: RunState = {
      ...base,
      creator: {
        ...base.creator,
        channel: {
          ...base.creator.channel,
          subscribersByPlatform: { tiktok: 5_000, youtube: 1_500 },
          totalSubscribers: 6_500,
          peakSubscribers: 6_500,
        },
      },
    };
    const ytPaid = simulateContentPerformance({
      state: ytReady,
      contentId: 'c2',
      draft: ytDraft,
      supplyCost: 40,
      filmingScore: 80,
      editScore: 85,
      editBreakdown: GOOD_EDIT,
      rng: createRng(1),
    });
    expect(ytPaid.result.adRevenue).toBeGreaterThan(0);

    // 5.000 TikTok followers -> still below 10.000 gate -> 0 ad revenue
    const ttUnpaid = simulateContentPerformance({
      state: ytReady,
      contentId: 'c3',
      draft: { ...ytDraft, platform: 'tiktok' },
      supplyCost: 40,
      filmingScore: 80,
      editScore: 85,
      editBreakdown: GOOD_EDIT,
      rng: createRng(1),
    });
    expect(ttUnpaid.result.adRevenue).toBe(0);

    // 12.000 TikTok followers -> earns ad revenue
    const ttReady: RunState = {
      ...base,
      creator: {
        ...base.creator,
        channel: {
          ...base.creator.channel,
          subscribersByPlatform: { tiktok: 12_000, youtube: 0 },
          totalSubscribers: 12_000,
          peakSubscribers: 12_000,
        },
      },
    };
    const ttPaid = simulateContentPerformance({
      state: ttReady,
      contentId: 'c4',
      draft: { ...ytDraft, platform: 'tiktok' },
      supplyCost: 40,
      filmingScore: 80,
      editScore: 85,
      editBreakdown: GOOD_EDIT,
      rng: createRng(1),
    });
    expect(ttPaid.result.adRevenue).toBeGreaterThan(0);
  });

  it('applies hybrid niche synergy (+15%) and core-fan / card dilution mitigation', () => {
    const base = buildBaseRun();
    const masteredState: RunState = {
      ...base,
      creator: {
        ...base.creator,
        nicheMastery: { ...base.creator.nicheMastery, gaming: 30, review: 30 },
      },
    };

    const synergyRun = simulateContentPerformance({
      state: masteredState,
      contentId: 'syn',
      draft: {
        platform: 'youtube',
        primaryNiche: 'gaming',
        secondaryNiche: 'review',
        talentId: 'comedy',
        supplyTier: 'standard',
        scope: 'standard',
      },
      supplyCost: 60,
      filmingScore: 80,
      editScore: 80,
      editBreakdown: GOOD_EDIT,
      rng: createRng(42),
    });
    expect(synergyRun.result.hadSynergyBonus).toBe(true);
    expect(synergyRun.result.hadTalentMatch).toBe(true);
    expect(synergyRun.result.hadTrendMatch).toBe(true);

    // Big channel (>10k) pivoting to unfamiliar niche (mastery 0) with 0 core fans -> diluted
    const bigCasualChannel: RunState = {
      ...base,
      creator: {
        ...base.creator,
        channel: {
          ...base.creator.channel,
          subscribersByPlatform: { tiktok: 20_000, youtube: 0 },
          totalSubscribers: 20_000,
          peakSubscribers: 20_000,
          coreFans: 0,
        },
      },
    };
    const diluted = simulateContentPerformance({
      state: bigCasualChannel,
      contentId: 'dil-1',
      draft: {
        platform: 'tiktok',
        primaryNiche: 'travel',
        talentId: 'comedy',
        supplyTier: 'standard',
        scope: 'standard',
      },
      supplyCost: 80,
      filmingScore: 75,
      editScore: 75,
      editBreakdown: GOOD_EDIT,
      rng: createRng(7),
    });
    expect(diluted.result.hadAudienceDilution).toBe(true);

    // Same big channel with loyal core fans (30% ratio) -> immune to dilution
    const bigLoyalChannel: RunState = {
      ...bigCasualChannel,
      creator: {
        ...bigCasualChannel.creator,
        channel: { ...bigCasualChannel.creator.channel, coreFans: 6_000 },
      },
    };
    const loyalPivot = simulateContentPerformance({
      state: bigLoyalChannel,
      contentId: 'dil-2',
      draft: {
        platform: 'tiktok',
        primaryNiche: 'travel',
        talentId: 'comedy',
        supplyTier: 'standard',
        scope: 'standard',
      },
      supplyCost: 80,
      filmingScore: 75,
      editScore: 75,
      editBreakdown: GOOD_EDIT,
      rng: createRng(7),
    });
    expect(loyalPivot.result.hadAudienceDilution).toBe(false);
    expect(loyalPivot.result.views).toBeGreaterThan(diluted.result.views);

    // Multitask Master card also removes dilution even with 0 core fans
    const cardProtected: RunState = {
      ...bigCasualChannel,
      creator: {
        ...bigCasualChannel.creator,
        activeDevelopmentCardIds: [CARD_IDS.multitaskMaster],
      },
    };
    const cardPivot = simulateContentPerformance({
      state: cardProtected,
      contentId: 'dil-3',
      draft: {
        platform: 'tiktok',
        primaryNiche: 'travel',
        talentId: 'comedy',
        supplyTier: 'standard',
        scope: 'standard',
      },
      supplyCost: 80,
      filmingScore: 75,
      editScore: 75,
      editBreakdown: GOOD_EDIT,
      rng: createRng(7),
    });
    expect(cardPivot.result.hadAudienceDilution).toBe(false);
  });

  it('pays booking only when bookingPlaced is true and triggers risky backlash probabilistically', () => {
    const riskyOffer: BookingOffer = {
      id: 'risk-1',
      sponsorName: 'App Lạ',
      title: 'Quảng cáo mạo hiểm',
      description: 'Dễ bị phốt',
      riskTier: 'risky',
      payout: 900,
      backlashChance: 0.5,
      reputationDeltaOnSafe: 0,
      reputationDeltaOnBacklash: -20,
      stressDeltaOnBacklash: 20,
      blockWidth: 2,
      blockHeight: 2,
      expiresAtMonth: 5,
    };
    const base = {
      ...buildBaseRun(),
      acceptedBookingOffers: [riskyOffer],
    };

    // Booking NOT placed on edit grid -> 0 payout, offer remains in acceptedBookingOffers
    const unplaced = simulateContentPerformance({
      state: base,
      contentId: 'bk-no',
      draft: {
        platform: 'tiktok',
        primaryNiche: 'gaming',
        talentId: 'comedy',
        supplyTier: 'standard',
        scope: 'standard',
        bookingOfferId: riskyOffer.id,
      },
      supplyCost: 40,
      filmingScore: 75,
      editScore: 75,
      editBreakdown: { ...GOOD_EDIT, bookingPlaced: false },
      bookingOffer: riskyOffer,
      rng: createRng(1),
    });
    expect(unplaced.result.bookingPayout).toBe(0);
    expect(unplaced.remainingAcceptedBookings).toHaveLength(1);

    // Placed across multiple seeds -> always pays 900, sometimes triggers backlash
    let sawBacklash = false;
    let sawSafe = false;
    for (let seed = 1; seed <= 20; seed += 1) {
      const placed = simulateContentPerformance({
        state: base,
        contentId: `bk-${seed}`,
        draft: {
          platform: 'tiktok',
          primaryNiche: 'gaming',
          talentId: 'comedy',
          supplyTier: 'standard',
          scope: 'standard',
          bookingOfferId: riskyOffer.id,
        },
        supplyCost: 40,
        filmingScore: 75,
        editScore: 75,
        editBreakdown: { ...GOOD_EDIT, bookingPlaced: true },
        bookingOffer: riskyOffer,
        rng: createRng(seed),
      });
      expect(placed.result.bookingPayout).toBe(900);
      expect(placed.remainingAcceptedBookings).toHaveLength(0);
      if (placed.result.hadBookingBacklash) {
        sawBacklash = true;
        expect(placed.updatedCreator.channel.brandReputation).toBeLessThan(
          base.creator.channel.brandReputation,
        );
      } else {
        sawSafe = true;
      }
    }
    expect(sawBacklash).toBe(true);
    expect(sawSafe).toBe(true);
  });
});
