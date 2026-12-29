import type {
  ActionResult,
  ActiveRandomEvent,
  CreatorState,
  EventChoiceEffect,
  GameAction,
  PendingDevelopmentDraft,
  RelationshipId,
  RunEndReason,
  RunState,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from '../config';
import { CARD_EFFECTS, DEVELOPMENT_CARDS, RANDOM_EVENTS } from '../data/cardsAndEvents';
import { ALL_TALENT_IDS } from '../data/niches';
import { getPlatform } from '../data/platforms';
import { createRng, type SeededRng } from '../rng';
import { simulateContentPerformance } from './contentSimulator';
import { advanceCalendarDays, advanceTimeSlots, performBuyMeal, performEatMeal } from './dayCycle';
import {
  autoPackBlocks,
  placeBlockOnGrid,
  removeBlockFromGrid,
  rotateTrayBlockInGrid,
  scoreEditGrid,
} from './editingGrid';
import { buildRunSummary } from './legacySystem';
import {
  applyEndOfMonthLifeCosts,
  applyStartOfMonthRefresh,
  generateMonthlyTrend,
  performBorrowFromFamily,
  performQuitDayJob,
  performRest,
  performSideGig,
  performSocialize,
  rollMonthlyBookingOffer,
  tidyRoomClutter,
} from './lifeSim';
import {
  advanceSessionToEditing,
  calculateSupplyCost,
  createProductionSession,
  evaluateFilmingInput,
  getDefaultContextForNiche,
  simulateAutoProductionMiniGames,
  validateContentDraft,
} from './productionSession';
import {
  countPlacedOutdoorSources,
  createDramaSourceFromIncident,
  performDeleteSource,
  performFilmSource,
  performFinishFilmingBatch,
  performRecordBatchTake,
  performStartEditFromSources,
  performStartFilmingBatch,
} from './sourceLibrary';
import {
  adjustStressDelta,
  appendLog,
  clampStat,
  createDefaultDailyCounters,
  failResult,
  getCurrentDay,
  getTimeSlot,
  okResult,
  patchVitals,
} from './stateHelpers';
import {
  performBuyEquipment,
  performTakeCourse,
  performUpgradeEnvironment,
} from './upgradeSystem';
import {
  buyCatalogItem,
  equipLookItem,
  equipRoomItem,
  performSetAvatarSnapshot,
  performSwitchRoom,
} from './wardrobeSystem';

const PRODUCTION_SESSION_ACTIONS: ReadonlySet<GameAction['type']> = new Set([
  'SUBMIT_FILMING',
  'PLACE_EDIT_BLOCK',
  'REMOVE_EDIT_BLOCK',
  'ROTATE_TRAY_BLOCK',
  'AUTO_PACK_EDIT_GRID',
  'FINISH_PRODUCTION',
]);

const BATCH_SESSION_ACTIONS: ReadonlySet<GameAction['type']> = new Set([
  'RECORD_BATCH_TAKE',
  'FINISH_FILMING_BATCH',
]);

function detectVitalFailure(creator: CreatorState): RunEndReason | null {
  if (creator.vitals.health <= 0) return 'health_collapse';
  if (creator.vitals.stress >= 100) return 'burnout';
  return null;
}

function finalizeEndedRun(
  state: RunState,
  endReason: RunEndReason,
  actionType: GameAction['type'],
  headline: string,
  extraReport: Partial<
    Pick<
      Extract<ActionResult, { ok: true }>['report'],
      'contentResult' | 'passiveIncomeEarned' | 'salaryEarned' | 'upkeepPaid'
    >
  > = {},
): ActionResult {
  const summary = buildRunSummary(state, endReason);
  const endedState = appendLog(
    {
      ...state,
      activeProduction: null,
      activeFilmingBatch: null,
      pendingEvent: null,
      pendingBookingOffer: null,
      pendingDevelopmentDraft: null,
      isEnded: true,
      summary,
    },
    'system',
    headline,
  );
  return okResult(endedState, {
    actionType,
    month: endedState.currentMonth,
    day: getCurrentDay(endedState),
    timeSlot: getTimeSlot(endedState),
    summaryText: headline,
    runEndedSummary: summary,
    ...extraReport,
  });
}

function draftDevelopmentCards(
  creator: CreatorState,
  reason: string,
  rng: SeededRng,
): PendingDevelopmentDraft | null {
  const unowned = DEVELOPMENT_CARDS.filter(
    (card) => !creator.activeDevelopmentCardIds.includes(card.id),
  );
  if (unowned.length === 0) return null;
  const choices = rng.shuffle(unowned).slice(0, BALANCE.milestones.draftSize);
  return { reason, choices };
}

function rollMonthlyRandomEvent(state: RunState, rng: SeededRng): ActiveRandomEvent | null {
  if (!rng.chance(BALANCE.monthly.eventChance)) return null;
  const eligible = RANDOM_EVENTS.filter(
    (e) =>
      (e.minMonth === undefined || state.currentMonth >= e.minMonth) &&
      (e.minSubscribers === undefined ||
        state.creator.channel.totalSubscribers >= e.minSubscribers),
  );
  if (eligible.length === 0) return null;
  const picked = rng.weightedPick(eligible, (e) => e.weight);
  return {
    eventId: picked.id,
    title: picked.title,
    description: picked.description,
    choices: picked.choices,
  };
}

function handleStartProduction(
  state: RunState,
  action: Extract<GameAction, { type: 'START_PRODUCTION' }>,
): ActionResult {
  const check = validateContentDraft(state, action.payload);
  if (!check.ok) return failResult(state, check.errorCode, check.message);

  const rng = createRng(state.rngState);
  const sessionId = `prod-m${state.currentMonth}-${state.recentContent.length + 1}-${rng.int(100, 999)}`;
  const session = createProductionSession({
    sessionId,
    creator: state.creator,
    draft: action.payload,
    rng,
  });

  const updatedCreator: CreatorState = {
    ...state.creator,
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash - check.supplyCost,
    },
  };

  const summaryText = `Bắt đầu quay clip ${action.payload.primaryNiche} trên ${action.payload.platform} (-${check.staminaCost} Thể lực, -${check.supplyCost} vật tư).`;
  const nextState = appendLog(
    {
      ...state,
      rngState: rng.getState(),
      actionPointsRemaining: Math.max(0, state.actionPointsRemaining - check.apCost),
      creator: updatedCreator,
      activeProduction: session,
    },
    'content',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'START_PRODUCTION',
    month: state.currentMonth,
    day: getCurrentDay(state),
    summaryText,
  });
}

function handleSubmitFilming(
  state: RunState,
  action: Extract<GameAction, { type: 'SUBMIT_FILMING' }>,
): ActionResult {
  const session = state.activeProduction;
  if (!session) {
    return failResult(state, 'NO_ACTIVE_PRODUCTION', 'Không có phiên quay nào đang diễn ra.');
  }
  if (session.phase !== 'filming') {
    return failResult(state, 'INVALID_PRODUCTION_PHASE', 'Phiên sản xuất đã qua Pha Quay.');
  }

  const evalRes = evaluateFilmingInput(session.filmingChallenge, action.payload);
  if (!evalRes.ok) {
    return failResult(state, evalRes.errorCode, evalRes.message);
  }

  const rng = createRng(state.rngState);
  const bookingOffer = session.draft.bookingOfferId
    ? state.acceptedBookingOffers.find((b) => b.id === session.draft.bookingOfferId)
    : undefined;

  const stressDelta =
    evalRes.stressDelta > 0
      ? adjustStressDelta(state.creator, evalRes.stressDelta)
      : evalRes.stressDelta;
  const updatedCreator: CreatorState = {
    ...state.creator,
    vitals: patchVitals(state.creator, {
      staminaDelta: evalRes.energyDelta,
      stressDelta,
    }),
  };

  let nextSourceLibrary = state.sourceLibrary ?? [];
  let createdDramaSource = undefined;
  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 12;
  if (evalRes.filmAsDrama && nextSourceLibrary.length < maxStorage) {
    createdDramaSource = createDramaSourceFromIncident({
      state,
      context: session.filmingContext ?? getDefaultContextForNiche(session.draft.primaryNiche),
      niche: session.draft.primaryNiche,
      quality: evalRes.filmingScore,
      incidentTitle: evalRes.incidentTitle ?? 'Sự cố hậu trường',
      rng,
    });
    nextSourceLibrary = [...nextSourceLibrary, createdDramaSource];
  }

  const nextSession = advanceSessionToEditing({
    session,
    creator: updatedCreator,
    filmingScore: evalRes.filmingScore,
    bookingOffer,
    rng,
  });

  const summaryText = createdDramaSource
    ? `🎬 Quay luôn làm hậu trường (${evalRes.filmingScore}/100) → đã lưu Source Drama vào ổ cứng & mở Bảng Edit ${nextSession.editGrid?.size}×${nextSession.editGrid?.size}!`
    : `Hoàn tất Pha Quay (${evalRes.filmingScore}/100 điểm) → chuyển sang Bảng Edit ${nextSession.editGrid?.size}×${nextSession.editGrid?.size}.`;
  return okResult(
    {
      ...state,
      rngState: rng.getState(),
      sourceLibrary: nextSourceLibrary,
      creator: updatedCreator,
      activeProduction: nextSession,
    },
    {
      actionType: 'SUBMIT_FILMING',
      month: state.currentMonth,
      day: getCurrentDay(state),
      summaryText,
      ...(createdDramaSource ? { createdSource: createdDramaSource } : {}),
    },
  );
}

function handleFinishProduction(state: RunState): ActionResult {
  const session = state.activeProduction;
  if (!session) {
    return failResult(state, 'NO_ACTIVE_PRODUCTION', 'Không có phiên sản xuất nào đang mở.');
  }
  if (session.phase !== 'editing' || !session.editGrid || session.filmingScore === null) {
    return failResult(
      state,
      'INVALID_PRODUCTION_PHASE',
      'Cần hoàn thành Pha Quay trước khi xuất video.',
    );
  }

  const rng = createRng(state.rngState);
  const editBreakdown = scoreEditGrid(session.editGrid);
  const bookingOffer = session.draft.bookingOfferId
    ? state.acceptedBookingOffers.find((b) => b.id === session.draft.bookingOfferId)
    : undefined;
  const supplyCost = session.consumedSourceIds?.length
    ? 0
    : calculateSupplyCost(state.creator, session.draft);

  const outdoorSourceCount = countPlacedOutdoorSources(state, session);
  const sim = simulateContentPerformance({
    state,
    contentId: session.sessionId,
    draft: session.draft,
    supplyCost,
    filmingScore: session.filmingScore,
    editScore: editBreakdown.totalEditScore,
    editBreakdown,
    bookingOffer,
    outdoorSourceCount,
    rng,
  });

  let pendingDraft: PendingDevelopmentDraft | null = state.pendingDevelopmentDraft;
  if (!pendingDraft && sim.unlockedFirstMonetization) {
    pendingDraft = draftDevelopmentCards(
      sim.updatedCreator,
      'Cột mốc lớn: Bật kiếm tiền lần đầu tiên!',
      rng,
    );
  } else if (!pendingDraft && sim.crossedSubscriberMilestones.length > 0) {
    const topMilestone = sim.crossedSubscriberMilestones[sim.crossedSubscriberMilestones.length - 1];
    pendingDraft = draftDevelopmentCards(
      sim.updatedCreator,
      `Cột mốc lớn: Đạt ${topMilestone?.toLocaleString('en-US')} Subscribers!`,
      rng,
    );
  }

  const consumedSet = new Set(session.consumedSourceIds ?? []);
  const remainingSourceLibrary =
    consumedSet.size > 0
      ? (state.sourceLibrary ?? []).filter((src) => !consumedSet.has(src.id))
      : (state.sourceLibrary ?? []);

  const summaryText = `Xuất clip [${sim.result.grade}] (${sim.result.qualityScore}đ): ${sim.result.views} views, +${sim.result.newSubscribers} sub, +${sim.result.revenue} doanh thu.`;
  const nextRecent = [sim.result, ...state.recentContent].slice(0, 24);

  let workingState = appendLog(
    {
      ...state,
      rngState: rng.getState(),
      sourceLibrary: remainingSourceLibrary,
      creator: sim.updatedCreator,
      activeProduction: null,
      acceptedBookingOffers: sim.remainingAcceptedBookings,
      pendingDevelopmentDraft: pendingDraft,
      recentContent: nextRecent,
    },
    'content',
    summaryText,
  );

  const vitalFailure = detectVitalFailure(sim.updatedCreator);
  if (vitalFailure) {
    const reasonLabel =
      vitalFailure === 'burnout'
        ? 'Bạn đã bị Burnout (Stress chạm 100) ngay sau khi cày clip!'
        : 'Cơ thể suy kiệt (Health về 0) sau buổi quay quá sức!';
    return finalizeEndedRun(workingState, vitalFailure, 'FINISH_PRODUCTION', reasonLabel, {
      contentResult: sim.result,
    });
  }

  const slotsSpent = session.consumedSourceIds?.length
    ? BALANCE.production.editTimeSlotCost[session.draft.scope]
    : BALANCE.production.timeSlotCost[session.draft.scope];
  const slotAdv = advanceTimeSlots(
    workingState,
    slotsSpent,
    pendingDraft ? undefined : handleEndMonth,
  );
  workingState = slotAdv.state;

  return okResult(workingState, {
    actionType: 'FINISH_PRODUCTION',
    month: workingState.currentMonth,
    day: getCurrentDay(workingState),
    timeSlot: getTimeSlot(workingState),
    summaryText,
    contentResult: sim.result,
    ...(pendingDraft ? { triggeredDevelopmentDraft: pendingDraft } : {}),
    ...(workingState.isEnded && workingState.summary
      ? { runEndedSummary: workingState.summary }
      : {}),
  });
}

function handleProduceContentAuto(
  state: RunState,
  action: Extract<GameAction, { type: 'PRODUCE_CONTENT_AUTO' }>,
): ActionResult {
  const check = validateContentDraft(state, action.payload);
  if (!check.ok) return failResult(state, check.errorCode, check.message);

  const rng = createRng(state.rngState);
  const contentId = `auto-m${state.currentMonth}-${state.recentContent.length + 1}-${rng.int(100, 999)}`;

  const preDeductedCreator: CreatorState = {
    ...state.creator,
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash - check.supplyCost,
    },
  };
  const preDeductedState: RunState = {
    ...state,
    actionPointsRemaining: Math.max(0, state.actionPointsRemaining - check.apCost),
    creator: preDeductedCreator,
  };

  const autoMini = simulateAutoProductionMiniGames({
    sessionId: contentId,
    creator: preDeductedCreator,
    draft: action.payload,
    bookingOffer: check.bookingOffer,
    rng,
  });

  const sim = simulateContentPerformance({
    state: preDeductedState,
    contentId,
    draft: action.payload,
    supplyCost: check.supplyCost,
    filmingScore: autoMini.filmingScore,
    editScore: autoMini.effectiveEditScore,
    editBreakdown: autoMini.editBreakdown,
    bookingOffer: check.bookingOffer,
    rng,
  });

  let pendingDraft: PendingDevelopmentDraft | null = state.pendingDevelopmentDraft;
  if (!pendingDraft && sim.unlockedFirstMonetization) {
    pendingDraft = draftDevelopmentCards(
      sim.updatedCreator,
      'Cột mốc lớn: Bật kiếm tiền lần đầu tiên!',
      rng,
    );
  } else if (!pendingDraft && sim.crossedSubscriberMilestones.length > 0) {
    const topMilestone = sim.crossedSubscriberMilestones[sim.crossedSubscriberMilestones.length - 1];
    pendingDraft = draftDevelopmentCards(
      sim.updatedCreator,
      `Cột mốc lớn: Đạt ${topMilestone?.toLocaleString('en-US')} Subscribers!`,
      rng,
    );
  }

  const summaryText = `⚡ Làm Nhanh [${sim.result.grade}] (${sim.result.qualityScore}đ): ${sim.result.views} views, +${sim.result.newSubscribers} sub, +${sim.result.revenue} doanh thu.`;
  let workingState = appendLog(
    {
      ...preDeductedState,
      rngState: rng.getState(),
      creator: sim.updatedCreator,
      acceptedBookingOffers: sim.remainingAcceptedBookings,
      pendingDevelopmentDraft: pendingDraft,
      recentContent: [sim.result, ...state.recentContent].slice(0, 24),
    },
    'content',
    summaryText,
  );

  const vitalFailure = detectVitalFailure(sim.updatedCreator);
  if (vitalFailure) {
    const reasonLabel =
      vitalFailure === 'burnout'
        ? 'Bạn đã bị Burnout (Stress chạm 100) do cày quá sức!'
        : 'Cơ thể suy kiệt (Health về 0) do làm việc kiệt quệ!';
    return finalizeEndedRun(workingState, vitalFailure, 'PRODUCE_CONTENT_AUTO', reasonLabel, {
      contentResult: sim.result,
    });
  }

  const slotAdv = advanceTimeSlots(
    workingState,
    BALANCE.production.timeSlotCost[action.payload.scope],
    pendingDraft ? undefined : handleEndMonth,
  );
  workingState = slotAdv.state;

  return okResult(workingState, {
    actionType: 'PRODUCE_CONTENT_AUTO',
    month: workingState.currentMonth,
    day: getCurrentDay(workingState),
    timeSlot: getTimeSlot(workingState),
    summaryText,
    contentResult: sim.result,
    ...(pendingDraft ? { triggeredDevelopmentDraft: pendingDraft } : {}),
    ...(workingState.isEnded && workingState.summary
      ? { runEndedSummary: workingState.summary }
      : {}),
  });
}

function handlePickDevelopmentCard(state: RunState, cardId: string): ActionResult {
  if (!state.pendingDevelopmentDraft) {
    return failResult(state, 'NO_PENDING_DRAFT', 'Không có đợt rút Thẻ Phát Triển nào đang chờ.');
  }
  const chosen = state.pendingDevelopmentDraft.choices.find((c) => c.id === cardId);
  if (!chosen) {
    return failResult(
      state,
      'INVALID_PAYLOAD',
      `Thẻ "${cardId}" không nằm trong 3 lựa chọn hiện tại.`,
    );
  }

  const rng = createRng(state.rngState);
  const effect = CARD_EFFECTS[chosen.id] ?? {};
  const { creator } = state;

  let nextTalents = creator.talents;
  if (effect.grantExtraTalent) {
    const candidates = ALL_TALENT_IDS.filter((t) => !creator.talents.includes(t));
    if (candidates.length > 0) {
      nextTalents = [...creator.talents, rng.pick(candidates)];
    }
  }

  const updatedCreator: CreatorState = {
    ...creator,
    talents: nextTalents,
    activeDevelopmentCardIds: [...creator.activeDevelopmentCardIds, chosen.id],
    channel: {
      ...creator.channel,
      algorithmTrust: clampStat(
        creator.channel.algorithmTrust + (effect.algorithmTrustDelta ?? 0),
      ),
      brandReputation: clampStat(
        creator.channel.brandReputation + (effect.brandReputationDelta ?? 0),
      ),
    },
    passiveModifiers: {
      stressGainMultiplier: Number(
        (
          creator.passiveModifiers.stressGainMultiplier *
          (effect.stressGainMultiplierFactor ?? 1)
        ).toFixed(4),
      ),
      courseExpMultiplier: Number(
        (
          creator.passiveModifiers.courseExpMultiplier +
          (effect.courseExpMultiplierBonus ?? 0)
        ).toFixed(4),
      ),
      courseCostMultiplier: Number(
        (
          creator.passiveModifiers.courseCostMultiplier *
          (effect.courseCostMultiplierFactor ?? 1)
        ).toFixed(4),
      ),
      supplyCostMultiplier: Number(
        (
          creator.passiveModifiers.supplyCostMultiplier *
          (effect.supplyCostMultiplierFactor ?? 1)
        ).toFixed(4),
      ),
      ignoreAudienceDilution:
        creator.passiveModifiers.ignoreAudienceDilution ||
        Boolean(effect.ignoreAudienceDilution),
    },
  };

  const summaryText = `Nhận Thẻ Phát Triển: ${chosen.badge} ${chosen.name}!`;
  const nextState = appendLog(
    {
      ...state,
      rngState: rng.getState(),
      creator: updatedCreator,
      pendingDevelopmentDraft: null,
    },
    'upgrade',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'PICK_DEVELOPMENT_CARD',
    month: state.currentMonth,
    summaryText,
  });
}

function applyEventEffect(creator: CreatorState, effect: EventChoiceEffect): CreatorState {
  const rawStress = effect.stressDelta ?? 0;
  const stressDelta = rawStress > 0 ? adjustStressDelta(creator, rawStress) : rawStress;

  const nextRelationships = { ...creator.relationships };
  if (effect.relationshipDeltas) {
    for (const key of Object.keys(effect.relationshipDeltas) as RelationshipId[]) {
      const delta = effect.relationshipDeltas[key];
      if (delta !== undefined) {
        nextRelationships[key] = clampStat(nextRelationships[key] + delta);
      }
    }
  }

  const subDelta = effect.subscribersDelta ?? 0;
  const primaryPlatform =
    creator.channel.subscribersByPlatform.youtube >= creator.channel.subscribersByPlatform.tiktok
      ? 'youtube'
      : 'tiktok';
  const nextSubsByPlatform = {
    ...creator.channel.subscribersByPlatform,
    [primaryPlatform]: Math.max(
      0,
      creator.channel.subscribersByPlatform[primaryPlatform] + subDelta,
    ),
  };
  const nextTotalSubs = nextSubsByPlatform.tiktok + nextSubsByPlatform.youtube;
  const nextPeakSubs = Math.max(creator.channel.peakSubscribers, nextTotalSubs);
  const nextMonetized = {
    tiktok:
      creator.channel.monetizedPlatforms.tiktok ||
      nextSubsByPlatform.tiktok >= getPlatform('tiktok').monetizationThreshold,
    youtube:
      creator.channel.monetizedPlatforms.youtube ||
      nextSubsByPlatform.youtube >= getPlatform('youtube').monetizationThreshold,
  };

  const cashDelta = effect.cashDelta ?? 0;
  return {
    ...creator,
    vitals: patchVitals(creator, {
      staminaDelta: effect.energyDelta ?? 0,
      healthDelta: effect.healthDelta ?? 0,
      stressDelta,
    }),
    finances: {
      ...creator.finances,
      cash: creator.finances.cash + cashDelta,
      totalRevenue:
        cashDelta > 0 ? creator.finances.totalRevenue + cashDelta : creator.finances.totalRevenue,
    },
    relationships: nextRelationships,
    channel: {
      ...creator.channel,
      subscribersByPlatform: nextSubsByPlatform,
      monetizedPlatforms: nextMonetized,
      totalSubscribers: nextTotalSubs,
      peakSubscribers: nextPeakSubs,
      coreFans: Math.min(
        nextTotalSubs,
        Math.max(0, creator.channel.coreFans + (effect.coreFansDelta ?? 0)),
      ),
      algorithmTrust: clampStat(
        creator.channel.algorithmTrust + (effect.algorithmTrustDelta ?? 0),
      ),
      brandReputation: clampStat(
        creator.channel.brandReputation + (effect.brandReputationDelta ?? 0),
      ),
    },
  };
}

function handleResolveEvent(state: RunState, choiceId: string): ActionResult {
  if (!state.pendingEvent) {
    return failResult(state, 'NO_PENDING_EVENT', 'Không có sự kiện nào đang chờ xử lý.');
  }
  const choice = state.pendingEvent.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return failResult(state, 'INVALID_EVENT_CHOICE', `Lựa chọn "${choiceId}" không hợp lệ.`);
  }

  const updatedCreator = applyEventEffect(state.creator, choice.effect);
  const summaryText = `Sự kiện "${state.pendingEvent.title}" → ${choice.label}.`;
  const workingState = appendLog(
    {
      ...state,
      creator: updatedCreator,
      pendingEvent: null,
    },
    'event',
    summaryText,
  );

  if (updatedCreator.finances.cash < -updatedCreator.finances.debtLimit) {
    return finalizeEndedRun(
      workingState,
      'bankruptcy',
      'RESOLVE_EVENT',
      'Phá sản do nợ vượt quá hạn mức chịu đựng!',
    );
  }
  const vitalFailure = detectVitalFailure(updatedCreator);
  if (vitalFailure) {
    return finalizeEndedRun(
      workingState,
      vitalFailure,
      'RESOLVE_EVENT',
      vitalFailure === 'burnout'
        ? 'Bạn bị Burnout sau biến cố!'
        : 'Sức khỏe suy kiệt hoàn toàn sau biến cố!',
    );
  }

  return okResult(workingState, {
    actionType: 'RESOLVE_EVENT',
    month: state.currentMonth,
    day: getCurrentDay(state),
    summaryText,
  });
}

function handleRespondBooking(state: RunState, accept: boolean): ActionResult {
  const offer = state.pendingBookingOffer;
  if (!offer) {
    return failResult(state, 'NO_PENDING_BOOKING', 'Không có đề nghị Booking nào đang chờ.');
  }

  let nextAccepted = state.acceptedBookingOffers;
  if (accept) {
    nextAccepted = [...state.acceptedBookingOffers, offer].slice(
      -BALANCE.monthly.maxAcceptedBookings,
    );
  }

  const summaryText = accept
    ? `Đã nhận Booking "${offer.title}" (${offer.payout} tiền — gắn vào clip và xếp khối QC để nhận).`
    : `Đã từ chối Booking "${offer.title}".`;

  const nextState = appendLog(
    {
      ...state,
      pendingBookingOffer: null,
      acceptedBookingOffers: nextAccepted,
    },
    'finance',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'RESPOND_BOOKING',
    month: state.currentMonth,
    day: getCurrentDay(state),
    summaryText,
  });
}

function handleEndMonth(state: RunState): ActionResult {
  const { creator: postUpkeepCreator, upkeepPaid } = applyEndOfMonthLifeCosts(state);
  const endOfMonthState: RunState = {
    ...state,
    creator: postUpkeepCreator,
    pendingBookingOffer: null,
  };

  // 1. Check end-of-month failure conditions
  if (postUpkeepCreator.finances.cash < -postUpkeepCreator.finances.debtLimit) {
    return finalizeEndedRun(
      endOfMonthState,
      'bankruptcy',
      'END_MONTH',
      `Phá sản ở Tháng ${state.currentMonth}: tiền mặt (${postUpkeepCreator.finances.cash}) tụt quá hạn mức nợ (-${postUpkeepCreator.finances.debtLimit}).`,
      { upkeepPaid },
    );
  }
  const vitalFailure = detectVitalFailure(postUpkeepCreator);
  if (vitalFailure) {
    return finalizeEndedRun(
      endOfMonthState,
      vitalFailure,
      'END_MONTH',
      vitalFailure === 'burnout'
        ? `Burnout ở Tháng ${state.currentMonth}: áp lực tinh thần chạm ngưỡng 100!`
        : `Suy kiệt sức khỏe ở Tháng ${state.currentMonth}: Health tụt về 0!`,
      { upkeepPaid },
    );
  }

  // 2. Check full 5-year career completion at end of Month 60
  if (state.currentMonth >= DEFAULT_GAME_CONFIG.maxCareerMonths) {
    return finalizeEndedRun(
      endOfMonthState,
      'career_completed',
      'END_MONTH',
      `Hoàn thành trọn vẹn ${DEFAULT_GAME_CONFIG.maxYears ?? 5} năm (${DEFAULT_GAME_CONFIG.maxCareerMonths} tháng) sự nghiệp Content Creator trong vinh quang!`,
      { upkeepPaid },
    );
  }

  // 3. Transition to Day 1 of next month
  const nextMonth = state.currentMonth + 1;
  const rng = createRng(state.rngState);

  const refresh = applyStartOfMonthRefresh(postUpkeepCreator, nextMonth);
  const nextTrend = generateMonthlyTrend(nextMonth, state.unlockedNiches, rng);
  const unexpiredBookings = state.acceptedBookingOffers.filter(
    (offer) => offer.expiresAtMonth >= nextMonth,
  );

  // New Year Development Card draft (Months 13, 25, 37, 49)
  const isNewYear = (nextMonth - 1) % 12 === 0;
  const yearNumber = Math.floor((nextMonth - 1) / 12) + 1;
  const triggeredDraft = isNewYear
    ? draftDevelopmentCards(
        refresh.creator,
        `Chào đón Năm ${yearNumber}: Chọn 1 Thẻ Phát Triển định hình lối chơi!`,
        rng,
      )
    : null;

  let workingState: RunState = {
    ...endOfMonthState,
    rngState: rng.getState(),
    currentMonth: nextMonth,
    currentDay: 1,
    timeSlot: 'morning',
    timeSlotIndex: 0,
    dailyCounters: createDefaultDailyCounters(),
    activeFilmingBatch: null,
    actionPointsRemaining: refresh.actionPoints,
    creator: refresh.creator,
    currentTrend: nextTrend,
    acceptedBookingOffers: unexpiredBookings,
    pendingDevelopmentDraft: triggeredDraft,
  };

  // Roll monthly random event & booking offer (skip event roll on New Year draft month to avoid double modal spam)
  const triggeredEvent = triggeredDraft ? null : rollMonthlyRandomEvent(workingState, rng);
  const triggeredBooking = rollMonthlyBookingOffer(refresh.creator, nextMonth, rng);

  const summaryParts = [
    `Sang Tháng ${nextMonth} · Ngày 1 (chi phí -${upkeepPaid}`,
    refresh.salaryEarned > 0 ? `, lương/trợ cấp +${refresh.salaryEarned}` : '',
    refresh.passiveIncomeEarned > 0 ? `, thụ động YT +${refresh.passiveIncomeEarned}` : '',
    `). Trend: "${nextTrend.topicTitle}" (${nextTrend.hotNiche}).`,
  ];
  const summaryText = summaryParts.join('');

  workingState = appendLog(
    {
      ...workingState,
      rngState: rng.getState(),
      pendingEvent: triggeredEvent,
      pendingBookingOffer: triggeredBooking,
    },
    'system',
    summaryText,
  );

  if (refresh.graduatedThisMonth) {
    workingState = appendLog(
      workingState,
      'life',
      '🎓 Chúc mừng tốt nghiệp Đại học! Bạn chính thức làm Creator Full-time (không còn trừ thể lực đi học mỗi ngày).',
    );
  }

  return okResult(workingState, {
    actionType: 'END_MONTH',
    month: nextMonth,
    day: 1,
    timeSlot: 'morning',
    summaryText,
    upkeepPaid,
    salaryEarned: refresh.salaryEarned,
    passiveIncomeEarned: refresh.passiveIncomeEarned,
    ...(triggeredEvent ? { triggeredEvent } : {}),
    ...(triggeredBooking ? { triggeredBooking } : {}),
    ...(triggeredDraft ? { triggeredDevelopmentDraft: triggeredDraft } : {}),
  });
}

/**
 * Sprint 2A/2B `sleepNextDay(state)`: advances `currentDay + 1`, resets `timeSlot` to `morning` and `dailyCounters`,
 * restores stamina (penalized when hungry), and automatically settles the month when crossing Day 28 -> Day 1 of the next month.
 */
export function sleepNextDay(state: RunState): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }
  const advanced = advanceCalendarDays(state, 1, handleEndMonth, {
    recoverSleepEachDay: true,
  });

  if (advanced.monthEndedResult && advanced.monthEndedResult.ok) {
    const monthReport = advanced.monthEndedResult.report;
    const finalState = advanced.state;
    return okResult(finalState, {
      ...monthReport,
      actionType: 'SLEEP_NEXT_DAY',
      month: finalState.currentMonth,
      day: getCurrentDay(finalState),
      timeSlot: getTimeSlot(finalState),
      summaryText: `Ngủ qua Ngày 28 → ${monthReport.summaryText}`,
    });
  }

  const nextState = advanced.state;
  const vitalFailure = detectVitalFailure(nextState.creator);
  if (vitalFailure) {
    return finalizeEndedRun(
      nextState,
      vitalFailure,
      'SLEEP_NEXT_DAY',
      vitalFailure === 'burnout'
        ? 'Bạn bị Burnout khi đi ngủ trong tình trạng quá căng thẳng & đói!'
        : 'Cơ thể suy kiệt do nhịn đói nhiều ngày!',
    );
  }

  const nextDay = getCurrentDay(nextState);
  const summaryText = advanced.sleptHungry
    ? `Ngủ sang Sáng Ngày ${nextDay} (đói bụng: chỉ hồi +${advanced.staminaRecoveredTotal} Thể lực, +Stress nhẹ).`
    : `Ngủ ngon sang Sáng Ngày ${nextDay} (+${advanced.staminaRecoveredTotal} Thể lực).`;

  const logged = appendLog(nextState, 'life', summaryText);
  return okResult(logged, {
    actionType: 'SLEEP_NEXT_DAY',
    month: logged.currentMonth,
    day: nextDay,
    timeSlot: getTimeSlot(logged),
    summaryText,
  });
}

/**
 * Single pure state-transition router for every `GameAction` in `RunState`.
 */
export function dispatchAction(
  state: RunState,
  action: GameAction,
  metaState?: import('@game-types/index').MetaSaveState,
): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }

  if (
    state.pendingDevelopmentDraft !== null &&
    action.type !== 'PICK_DEVELOPMENT_CARD' &&
    action.type !== 'RETIRE_RUN'
  ) {
    return failResult(
      state,
      'PENDING_DRAFT_REQUIRED',
      'Vui lòng chọn 1 Thẻ Phát Triển trước khi thực hiện hành động khác.',
    );
  }

  if (
    state.pendingEvent !== null &&
    action.type !== 'RESOLVE_EVENT' &&
    action.type !== 'RETIRE_RUN'
  ) {
    return failResult(
      state,
      'PENDING_EVENT_REQUIRED',
      'Vui lòng xử lý Sự kiện hiện tại trước khi tiếp tục.',
    );
  }

  if (state.activeProduction !== null && !PRODUCTION_SESSION_ACTIONS.has(action.type)) {
    return failResult(
      state,
      'PRODUCTION_IN_PROGRESS',
      'Đang trong phiên quay/dựng clip — hãy hoàn tất hoặc xuất video trước.',
    );
  }

  if (state.activeProduction === null && PRODUCTION_SESSION_ACTIONS.has(action.type)) {
    return failResult(
      state,
      'NO_ACTIVE_PRODUCTION',
      'Không có phiên sản xuất clip nào đang mở.',
    );
  }

  if (
    state.activeFilmingBatch &&
    !BATCH_SESSION_ACTIONS.has(action.type) &&
    action.type !== 'RETIRE_RUN'
  ) {
    return failResult(
      state,
      'BATCH_SESSION_ACTIVE',
      'Đang trong phiên quay gộp — hãy ghi thêm take hoặc bấm Kết thúc & Lưu Source.',
    );
  }

  if (!state.activeFilmingBatch && BATCH_SESSION_ACTIONS.has(action.type)) {
    return failResult(
      state,
      'NO_ACTIVE_BATCH_SESSION',
      'Không có phiên quay gộp nào đang diễn ra.',
    );
  }

  switch (action.type) {
    case 'PRODUCE_CONTENT_AUTO':
      return handleProduceContentAuto(state, action);
    case 'START_PRODUCTION':
      return handleStartProduction(state, action);
    case 'SUBMIT_FILMING':
      return handleSubmitFilming(state, action);
    case 'PLACE_EDIT_BLOCK': {
      const session = state.activeProduction!;
      if (session.phase !== 'editing' || !session.editGrid) {
        return failResult(state, 'INVALID_PRODUCTION_PHASE', 'Chưa ở Pha Edit Xếp Gạch.');
      }
      const placed = placeBlockOnGrid(
        session.editGrid,
        action.payload.blockId,
        action.payload.origin,
      );
      if (!placed.ok) {
        return failResult(state, 'INVALID_BLOCK_PLACEMENT', placed.reason);
      }
      return okResult(
        {
          ...state,
          activeProduction: { ...session, editGrid: placed.grid },
        },
        {
          actionType: 'PLACE_EDIT_BLOCK',
          month: state.currentMonth,
          day: getCurrentDay(state),
          timeSlot: getTimeSlot(state),
          summaryText: `Đã đặt khối "${action.payload.blockId}" lên bảng dựng.`,
        },
      );
    }
    case 'REMOVE_EDIT_BLOCK': {
      const session = state.activeProduction!;
      if (session.phase !== 'editing' || !session.editGrid) {
        return failResult(state, 'INVALID_PRODUCTION_PHASE', 'Chưa ở Pha Edit Xếp Gạch.');
      }
      const removed = removeBlockFromGrid(session.editGrid, action.payload.blockId);
      if (!removed.ok) {
        return failResult(state, 'INVALID_BLOCK_PLACEMENT', removed.reason);
      }
      return okResult(
        {
          ...state,
          activeProduction: { ...session, editGrid: removed.grid },
        },
        {
          actionType: 'REMOVE_EDIT_BLOCK',
          month: state.currentMonth,
          day: getCurrentDay(state),
          timeSlot: getTimeSlot(state),
          summaryText: `Đã nhấc khối "${action.payload.blockId}" về khay.`,
        },
      );
    }
    case 'ROTATE_TRAY_BLOCK': {
      const session = state.activeProduction!;
      if (session.phase !== 'editing' || !session.editGrid) {
        return failResult(state, 'INVALID_PRODUCTION_PHASE', 'Chưa ở Pha Edit Xếp Gạch.');
      }
      const rotated = rotateTrayBlockInGrid(session.editGrid, action.payload.blockId);
      if (!rotated.ok) {
        return failResult(
          state,
          rotated.locked ? 'BLOCK_ROTATION_LOCKED' : 'INVALID_PAYLOAD',
          rotated.reason,
        );
      }
      return okResult(
        {
          ...state,
          activeProduction: { ...session, editGrid: rotated.grid },
        },
        {
          actionType: 'ROTATE_TRAY_BLOCK',
          month: state.currentMonth,
          day: getCurrentDay(state),
          timeSlot: getTimeSlot(state),
          summaryText: `Đã xoay khối "${action.payload.blockId}" 90°.`,
        },
      );
    }
    case 'AUTO_PACK_EDIT_GRID': {
      const session = state.activeProduction!;
      if (session.phase !== 'editing' || !session.editGrid) {
        return failResult(state, 'INVALID_PRODUCTION_PHASE', 'Chưa ở Pha Edit Xếp Gạch.');
      }
      const packed = autoPackBlocks(session.editGrid, { prioritizeBooking: true });
      return okResult(
        {
          ...state,
          activeProduction: { ...session, editGrid: packed },
        },
        {
          actionType: 'AUTO_PACK_EDIT_GRID',
          month: state.currentMonth,
          day: getCurrentDay(state),
          timeSlot: getTimeSlot(state),
          summaryText: '⚡ Đã tự động xếp tối ưu các khối vào bảng dựng.',
        },
      );
    }
    case 'FINISH_PRODUCTION':
      return handleFinishProduction(state);
    case 'FILM_SOURCE': {
      const res = performFilmSource(state, action.payload, handleEndMonth);
      if (res.ok && !res.state.isEnded) {
        const vitalFailure = detectVitalFailure(res.state.creator);
        if (vitalFailure) {
          const reasonLabel =
            vitalFailure === 'burnout'
              ? 'Burnout! Căng thẳng chạm 100 sau buổi quay Source.'
              : 'Suy kiệt thể chất! Sức khỏe về 0 sau buổi quay Source.';
          return finalizeEndedRun(res.state, vitalFailure, 'FILM_SOURCE', reasonLabel);
        }
      }
      return res;
    }
    case 'DELETE_SOURCE':
      return performDeleteSource(state, action.payload.sourceId);
    case 'START_EDIT_FROM_SOURCES':
      return performStartEditFromSources(state, action.payload);
    case 'START_FILMING_BATCH': {
      const res = performStartFilmingBatch(state, action.payload, handleEndMonth);
      if (res.ok && !res.state.isEnded) {
        const vitalFailure = detectVitalFailure(res.state.creator);
        if (vitalFailure) {
          const reasonLabel =
            vitalFailure === 'burnout'
              ? 'Burnout! Căng thẳng chạm 100 khi khởi động phiên quay.'
              : 'Suy kiệt thể chất! Sức khỏe về 0.';
          return finalizeEndedRun(res.state, vitalFailure, 'START_FILMING_BATCH', reasonLabel);
        }
      }
      return res;
    }
    case 'RECORD_BATCH_TAKE': {
      const res = performRecordBatchTake(state, action.payload);
      if (res.ok && !res.state.isEnded) {
        const vitalFailure = detectVitalFailure(res.state.creator);
        if (vitalFailure) {
          const reasonLabel =
            vitalFailure === 'burnout'
              ? 'Burnout! Căng thẳng chạm 100 trong lúc quay gộp.'
              : 'Suy kiệt thể chất! Sức khỏe về 0 trong lúc quay gộp.';
          return finalizeEndedRun(res.state, vitalFailure, 'RECORD_BATCH_TAKE', reasonLabel);
        }
      }
      return res;
    }
    case 'FINISH_FILMING_BATCH':
      return performFinishFilmingBatch(state);
    case 'BUY_MEAL': {
      const res = performBuyMeal(
        state,
        action.payload.mealId,
        action.payload.quantity ?? 1,
        action.payload.eatImmediately ?? false,
        handleEndMonth,
      );
      if (res.ok && !res.state.isEnded) {
        const vitalFailure = detectVitalFailure(res.state.creator);
        if (vitalFailure) {
          const reasonLabel =
            vitalFailure === 'burnout'
              ? 'Burnout! Căng thẳng chạm 100.'
              : 'Suy kiệt thể chất! Sức khỏe về 0.';
          return finalizeEndedRun(res.state, vitalFailure, 'BUY_MEAL', reasonLabel);
        }
      }
      return res;
    }
    case 'EAT_MEAL': {
      const res = performEatMeal(state, action.payload.mealId, handleEndMonth);
      if (res.ok && !res.state.isEnded) {
        const vitalFailure = detectVitalFailure(res.state.creator);
        if (vitalFailure) {
          const reasonLabel =
            vitalFailure === 'burnout'
              ? 'Burnout! Căng thẳng chạm 100.'
              : 'Suy kiệt thể chất! Sức khỏe về 0.';
          return finalizeEndedRun(res.state, vitalFailure, 'EAT_MEAL', reasonLabel);
        }
      }
      return res;
    }
    case 'TIDY_ROOM':
      return tidyRoomClutter(state);
    case 'SLEEP_NEXT_DAY':
      return sleepNextDay(state);
    case 'BUY_COSMETIC_ITEM':
      return buyCatalogItem(state, action.payload.itemId, metaState);
    case 'UPDATE_CHARACTER_LOOK':
      return equipLookItem(state, action.payload);
    case 'UPDATE_ROOM_DECOR':
      return equipRoomItem(state, action.payload);
    case 'SWITCH_ROOM':
      return performSwitchRoom(state, action.payload.roomId);
    case 'SET_AVATAR_SNAPSHOT':
      return performSetAvatarSnapshot(state, action.payload.avatarDataUrl);
    case 'TAKE_COURSE': {
      const res = performTakeCourse(state, action.payload.courseId, handleEndMonth);
      if (res.ok && !res.state.isEnded) {
        const vitalFailure = detectVitalFailure(res.state.creator);
        if (vitalFailure) {
          const reasonLabel =
            vitalFailure === 'burnout'
              ? 'Burnout! Căng thẳng chạm 100 sau khóa học.'
              : 'Suy kiệt thể chất! Sức khỏe về 0.';
          return finalizeEndedRun(res.state, vitalFailure, 'TAKE_COURSE', reasonLabel);
        }
      }
      return res;
    }
    case 'BUY_EQUIPMENT':
      return performBuyEquipment(state, action.payload.slot, action.payload.targetTier);
    case 'UPGRADE_ENVIRONMENT':
      return performUpgradeEnvironment(state, action.payload.targetTier);
    case 'SOCIALIZE':
      return performSocialize(state, action.payload.relationship, handleEndMonth);
    case 'BORROW_FROM_FAMILY':
      return performBorrowFromFamily(state);
    case 'QUIT_DAY_JOB':
      return performQuitDayJob(state);
    case 'REST':
      return performRest(state, action.payload.option, handleEndMonth);
    case 'SIDE_GIG': {
      const res = performSideGig(state, handleEndMonth);
      if (res.ok && !res.state.isEnded) {
        const vitalFailure = detectVitalFailure(res.state.creator);
        if (vitalFailure) {
          const reasonLabel =
            vitalFailure === 'burnout'
              ? 'Burnout! Căng thẳng chạm 100 do làm thêm quá sức.'
              : 'Suy kiệt thể chất! Sức khỏe về 0.';
          return finalizeEndedRun(res.state, vitalFailure, 'SIDE_GIG', reasonLabel);
        }
      }
      return res;
    }
    case 'RESPOND_BOOKING':
      return handleRespondBooking(state, action.payload.accept);
    case 'PICK_DEVELOPMENT_CARD':
      return handlePickDevelopmentCard(state, action.payload.cardId);
    case 'RESOLVE_EVENT':
      return handleResolveEvent(state, action.payload.choiceId);
    case 'END_MONTH':
      return handleEndMonth(state);
    case 'RETIRE_RUN': {
      if (state.currentMonth < DEFAULT_GAME_CONFIG.minRetireMonth) {
        return failResult(
          state,
          'RETIREMENT_TOO_EARLY',
          `Chỉ có thể Giải nghệ & Truyền nghề từ Tháng ${DEFAULT_GAME_CONFIG.minRetireMonth} trở đi.`,
        );
      }
      return finalizeEndedRun(
        state,
        'retired_early',
        'RETIRE_RUN',
        `Chủ động Giải nghệ & Truyền nghề ở Tháng ${state.currentMonth}.`,
      );
    }
  }
}
