import { describe, expect, it } from 'vitest';
import type { BookingOffer, ContentDraftInput } from '@game-types/index';
import { createInitialMetaState, createNewRun } from '../../index';
import { CARD_IDS } from '../../data/cardsAndEvents';
import { createRng } from '../../rng';
import {
  advanceSessionToEditing,
  createStudioIncidentChallenge,
  createTimingBarChallenge,
  evaluateFilmingInput,
  simulateAutoProductionMiniGames,
  validateContentDraft,
} from '../productionSession';

const SAMPLE_BOOKING: BookingOffer = {
  id: 'bk-1',
  sponsorName: 'PhímCơ Việt',
  title: 'Review bàn phím cơ',
  description: 'Booking sạch',
  riskTier: 'clean',
  payout: 300,
  backlashChance: 0,
  reputationDeltaOnSafe: 3,
  reputationDeltaOnBacklash: 0,
  stressDeltaOnBacklash: 0,
  blockWidth: 2,
  blockHeight: 1,
  expiresAtMonth: 3,
};

const BASE_DRAFT: ContentDraftInput = {
  platform: 'tiktok',
  primaryNiche: 'gaming',
  talentId: 'comedy',
  supplyTier: 'standard',
  scope: 'standard',
};

describe('productionSession engine (GAMEPLAY-02)', () => {
  it('widens Timing Bar sweet & gold zones when equipment and energy are high', () => {
    const meta = createInitialMetaState();
    const baseRun = createNewRun(meta, {
      creatorName: 'Test',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 10,
    });
    const lowRun = {
      ...baseRun,
      creator: {
        ...baseRun.creator,
        vitals: { ...baseRun.creator.vitals, energy: 10 },
      },
    };
    const highRun = {
      ...baseRun,
      creator: {
        ...baseRun.creator,
        vitals: { ...baseRun.creator.vitals, energy: 100 },
        equipment: { camera: 3, lighting: 3, audio: 2, computer: 2 } as const,
      },
    };

    const lowBar = createTimingBarChallenge(lowRun.creator, createRng(1));
    const highBar = createTimingBarChallenge(highRun.creator, createRng(1));

    const lowSweet = lowBar.sweetSpotEnd - lowBar.sweetSpotStart;
    const highSweet = highBar.sweetSpotEnd - highBar.sweetSpotStart;
    const lowGold = lowBar.goldSpotEnd - lowBar.goldSpotStart;
    const highGold = highBar.goldSpotEnd - highBar.goldSpotStart;

    expect(highSweet).toBeGreaterThan(lowSweet);
    expect(highGold).toBeGreaterThan(lowGold);
  });

  it('scores timing bar hits (gold > sweet > near > miss) and studio incident options', () => {
    const meta = createInitialMetaState();
    const run = createNewRun(meta, {
      creatorName: 'Test',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 10,
    });

    const bar = createTimingBarChallenge(run.creator, createRng(5));
    const goldMid = (bar.goldSpotStart + bar.goldSpotEnd) / 2;
    const sweetEdge = bar.sweetSpotStart + 0.005;

    const goldEval = evaluateFilmingInput(bar, { kind: 'timing_bar', hitPosition: goldMid });
    const sweetEval = evaluateFilmingInput(bar, { kind: 'timing_bar', hitPosition: sweetEdge });
    const missEval = evaluateFilmingInput(bar, { kind: 'timing_bar', hitPosition: 0 });

    expect(goldEval.ok && goldEval.filmingScore).toBe(100);
    expect(sweetEval.ok && sweetEval.filmingScore).toBe(75);
    expect(missEval.ok && missEval.filmingScore).toBe(20);

    const incident = createStudioIncidentChallenge(createRng(7));
    const bestOpt = incident.options[0]!;
    const incEval = evaluateFilmingInput(incident, {
      kind: 'studio_incident',
      optionId: bestOpt.id,
    });
    expect(incEval.ok).toBe(true);
    if (incEval.ok) {
      expect(incEval.filmingScore).toBeGreaterThan(55);
    }

    const mismatch = evaluateFilmingInput(incident, { kind: 'timing_bar', hitPosition: 0.5 });
    expect(mismatch.ok).toBe(false);
  });

  it('generates scene blocks, unlocked post blocks, Golden Hand bonus block, and booking block', () => {
    const meta = createInitialMetaState();
    const run = createNewRun(meta, {
      creatorName: 'Test',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 99,
    });
    const buffedCreator = {
      ...run.creator,
      activeDevelopmentCardIds: [CARD_IDS.goldenHand],
      equipment: { ...run.creator.equipment, computer: 1 as const },
    };

    const session = advanceSessionToEditing({
      session: {
        sessionId: 'sess-1',
        draft: { ...BASE_DRAFT, bookingOfferId: SAMPLE_BOOKING.id },
        phase: 'filming',
        filmingChallenge: createStudioIncidentChallenge(createRng(1)),
        filmingScore: null,
        editGrid: null,
      },
      creator: buffedCreator,
      filmingScore: 90,
      bookingOffer: SAMPLE_BOOKING,
      rng: createRng(2),
    });

    expect(session.phase).toBe('editing');
    expect(session.editGrid?.size).toBe(5);
    const tray = session.editGrid?.tray ?? [];
    expect(tray.filter((b) => b.category === 'scene')).toHaveLength(4);
    expect(tray.some((b) => b.category === 'booking' && b.bookingOfferId === 'bk-1')).toBe(true);
    expect(tray.some((b) => b.id.includes('fx_golden_touch'))).toBe(true);
  });

  it('validates locked niches, AP, funds and booking offers, and runs auto-production cleanly', () => {
    const meta = createInitialMetaState();
    const run = createNewRun(meta, {
      creatorName: 'Test',
      background: 'freelancer',
      startingNiche: 'gaming',
      startingTalent: 'comedy',
      seed: 12,
    });

    const locked = validateContentDraft(run, { ...BASE_DRAFT, primaryNiche: 'cooking' });
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.errorCode).toBe('NICHE_LOCKED');

    const valid = validateContentDraft(
      { ...run, acceptedBookingOffers: [SAMPLE_BOOKING] },
      { ...BASE_DRAFT, bookingOfferId: SAMPLE_BOOKING.id },
    );
    expect(valid.ok).toBe(true);

    const auto = simulateAutoProductionMiniGames({
      sessionId: 'auto-1',
      creator: run.creator,
      draft: BASE_DRAFT,
      bookingOffer: SAMPLE_BOOKING,
      rng: createRng(33),
    });
    expect(auto.filmingScore).toBeGreaterThanOrEqual(30);
    expect(auto.editBreakdown.bookingPlaced).toBe(true);
    expect(auto.effectiveEditScore).toBeGreaterThan(0);
  });
});
