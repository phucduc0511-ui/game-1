import type {
  ActionResult,
  BookingOffer,
  CreatorState,
  MonthlyLogEntry,
  MonthlyTrend,
  NicheId,
  RelationshipId,
  RelationshipMap,
  RestOptionId,
  RunState,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from '../config';
import { CARD_IDS, CARD_TUNING } from '../data/cardsAndEvents';
import {
  BOOKING_TEMPLATES,
  REST_OPTIONS,
  SIDE_GIG,
  SOCIAL_ACTIONS,
  getBackground,
} from '../data/lifeSim';
import { ALL_TALENT_IDS, TREND_TOPICS } from '../data/niches';
import { getEnvironment } from '../data/upgrades';
import type { SeededRng } from '../rng';
import { advanceTimeSlots } from './dayCycle';
import {
  adjustStressDelta,
  appendLog,
  clampStat,
  clampVitals,
  failResult,
  getCurrentDay,
  getDailyCounters,
  getStamina,
  getTimeSlot,
  hasCard,
  okResult,
  patchVitals,
} from './stateHelpers';

const RELATIONSHIP_IDS: ReadonlyArray<RelationshipId> = ['family', 'friends', 'partner_collab'];

/** Extracts the most recent month a social action was taken for `relationship`. */
export function getLastSocialMonth(
  logs: ReadonlyArray<MonthlyLogEntry>,
  relationship: RelationshipId,
  creator?: CreatorState,
): number {
  const tracked = creator?.lastSocialMonth?.[relationship];
  if (typeof tracked === 'number' && Number.isFinite(tracked) && tracked >= 1) {
    return tracked;
  }
  const prefix = `social:${relationship}:`;
  for (let i = logs.length - 1; i >= 0; i -= 1) {
    const entry = logs[i];
    if (entry && entry.id.startsWith(prefix)) {
      return entry.month;
    }
  }
  return 1;
}

export function performSocialize(
  state: RunState,
  relationship: RelationshipId,
  settleMonthEnd?: (monthEndState: RunState) => ActionResult,
): ActionResult {
  const actionDef = SOCIAL_ACTIONS.find((a) => a.relationship === relationship);
  if (!actionDef) {
    return failResult(state, 'INVALID_PAYLOAD', 'Mối quan hệ không hợp lệ.');
  }
  const staminaCost = BALANCE.dayCycle.socialStaminaCost;
  const currentStamina = getStamina(state.creator);
  if (currentStamina < staminaCost) {
    return failResult(
      state,
      'INSUFFICIENT_STAMINA',
      `Không đủ Thể lực để "${actionDef.label}" (cần ${staminaCost}, hiện có ${currentStamina}).`,
    );
  }
  if (state.creator.finances.cash < actionDef.cashCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Cần ${actionDef.cashCost} để "${actionDef.label}".`,
    );
  }

  const prevValue = state.creator.relationships[relationship];
  const extraFriendsRelief =
    relationship === 'friends' && prevValue >= 70 ? -5 : 0;
  const totalStressDelta = actionDef.stressDelta + extraFriendsRelief;

  const updatedCreator: CreatorState = {
    ...state.creator,
    vitals: patchVitals(state.creator, {
      staminaDelta: -staminaCost,
      hungerDelta: -BALANCE.dayCycle.socialHungerCost,
      stressDelta: totalStressDelta,
    }),
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash - actionDef.cashCost,
    },
    relationships: {
      ...state.creator.relationships,
      [relationship]: clampStat(prevValue + actionDef.relationshipGain),
    },
    lastSocialMonth: {
      family: state.creator.lastSocialMonth?.family ?? 1,
      friends: state.creator.lastSocialMonth?.friends ?? 1,
      partner_collab: state.creator.lastSocialMonth?.partner_collab ?? 1,
      [relationship]: state.currentMonth,
    },
  };

  const logId = `social:${relationship}:${state.currentMonth}:${state.logs.length + 1}`;
  const summaryText = `${actionDef.label}: +${actionDef.relationshipGain} quan hệ, ${totalStressDelta} Stress (-${staminaCost} Thể lực, 1 buổi).`;
  const baseState = appendLog(
    {
      ...state,
      actionPointsRemaining: Math.max(0, state.actionPointsRemaining - actionDef.apCost),
      creator: updatedCreator,
    },
    'life',
    summaryText,
    logId,
  );
  const slotAdv = advanceTimeSlots(baseState, BALANCE.dayCycle.socialTimeSlots, settleMonthEnd);
  const nextState = slotAdv.state;

  return okResult(nextState, {
    actionType: 'SOCIALIZE',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
    ...(nextState.isEnded && nextState.summary ? { runEndedSummary: nextState.summary } : {}),
  });
}

export function getFamilyLoanAmount(familyLoansUsed: number): number {
  return Math.max(
    BALANCE.life.familyLoanMin,
    BALANCE.life.familyLoanBase - familyLoansUsed * BALANCE.life.familyLoanStep,
  );
}

export function performBorrowFromFamily(state: RunState): ActionResult {
  const { creator } = state;
  if (creator.relationships.family < BALANCE.life.familySupportThreshold) {
    return failResult(
      state,
      'FAMILY_RELATIONSHIP_TOO_LOW',
      `Cần quan hệ Gia đình >= ${BALANCE.life.familySupportThreshold} để mượn vốn khẩn cấp.`,
    );
  }

  const loanAmount = getFamilyLoanAmount(creator.finances.familyLoansUsed);

  const updatedCreator: CreatorState = {
    ...creator,
    finances: {
      ...creator.finances,
      cash: creator.finances.cash + loanAmount,
      familyLoansUsed: creator.finances.familyLoansUsed + 1,
    },
    relationships: {
      ...creator.relationships,
      family: clampStat(creator.relationships.family - BALANCE.life.familyLoanRelationshipCost),
    },
  };

  const summaryText = `Gia đình hỗ trợ vốn khẩn cấp +${loanAmount} (quan hệ Gia đình -${BALANCE.life.familyLoanRelationshipCost}).`;
  const nextState = appendLog({ ...state, creator: updatedCreator }, 'finance', summaryText);

  return okResult(nextState, {
    actionType: 'BORROW_FROM_FAMILY',
    month: state.currentMonth,
    day: getCurrentDay(state),
    timeSlot: getTimeSlot(state),
    summaryText,
  });
}

export function performQuitDayJob(state: RunState): ActionResult {
  const { creator } = state;
  if (creator.employmentStatus === 'full_time_creator') {
    return failResult(state, 'ALREADY_FULL_TIME', 'Bạn đã là Creator Full-time.');
  }
  if (
    creator.employmentStatus === 'student' &&
    state.currentMonth < BALANCE.life.studentEarlyQuitMonth
  ) {
    return failResult(
      state,
      'INVALID_UPGRADE_STEP',
      `Sinh viên chỉ có thể bảo lưu sang Full-time từ Tháng ${BALANCE.life.studentEarlyQuitMonth}.`,
    );
  }

  const wasStudent = creator.employmentStatus === 'student';
  const studentDiscount = getBackground('student').courseCostMultiplier;
  const restoredCourseCostMult = wasStudent
    ? Number((creator.passiveModifiers.courseCostMultiplier / studentDiscount).toFixed(4))
    : creator.passiveModifiers.courseCostMultiplier;

  const updatedCreator: CreatorState = {
    ...creator,
    employmentStatus: 'full_time_creator',
    finances: {
      ...creator.finances,
      monthlySalary: 0,
      monthlyUpkeep: getEnvironment(creator.environmentTier).monthlyUpkeep,
    },
    passiveModifiers: {
      ...creator.passiveModifiers,
      courseCostMultiplier: restoredCourseCostMult,
    },
  };

  const summaryText = wasStudent
    ? 'Bảo lưu việc học để tập trung làm Content Creator Full-time (không còn trừ thể lực đi học mỗi ngày)!'
    : 'Chính thức nghỉ việc văn phòng để làm Content Creator Full-time (không còn trừ thể lực đi làm mỗi ngày)!';

  const nextState = appendLog(
    {
      ...state,
      actionPointsRemaining: Math.min(
        DEFAULT_GAME_CONFIG.actionPointsPerMonth,
        state.actionPointsRemaining + 1,
      ),
      creator: updatedCreator,
    },
    'life',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'QUIT_DAY_JOB',
    month: state.currentMonth,
    day: getCurrentDay(state),
    timeSlot: getTimeSlot(state),
    summaryText,
  });
}

export function performRest(
  state: RunState,
  optionId: RestOptionId,
  settleMonthEnd?: (monthEndState: RunState) => ActionResult,
): ActionResult {
  const option = REST_OPTIONS.find((r) => r.id === optionId);
  if (!option) {
    return failResult(state, 'INVALID_PAYLOAD', 'Lựa chọn nghỉ ngơi không hợp lệ.');
  }
  if (state.creator.finances.cash < option.cashCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Cần ${option.cashCost} để "${option.label}".`,
    );
  }

  const slotsCost = BALANCE.dayCycle.restTimeSlots[optionId];
  const updatedCreator: CreatorState = {
    ...state.creator,
    vitals: patchVitals(state.creator, {
      staminaDelta: option.energyDelta,
      hungerDelta: -BALANCE.dayCycle.restHungerCost,
      healthDelta: option.healthDelta,
      stressDelta: option.stressDelta,
    }),
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash - option.cashCost,
    },
  };

  const summaryText = `${option.label}: +${option.energyDelta} Thể lực, +${option.healthDelta} Health, ${option.stressDelta} Stress.`;
  const baseState = appendLog(
    {
      ...state,
      actionPointsRemaining: Math.max(0, state.actionPointsRemaining - option.apCost),
      creator: updatedCreator,
    },
    'life',
    summaryText,
  );
  const slotAdv = advanceTimeSlots(baseState, slotsCost, settleMonthEnd);
  const nextState = slotAdv.state;

  return okResult(nextState, {
    actionType: 'REST',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
    ...(nextState.isEnded && nextState.summary ? { runEndedSummary: nextState.summary } : {}),
  });
}

export function performSideGig(
  state: RunState,
  settleMonthEnd?: (monthEndState: RunState) => ActionResult,
): ActionResult {
  const counters = getDailyCounters(state);
  if (counters.sideGigsToday >= BALANCE.dayCycle.maxSideGigsPerDay) {
    return failResult(
      state,
      'DAILY_LIMIT_REACHED',
      `Chỉ có thể làm thêm Part-time tối đa ${BALANCE.dayCycle.maxSideGigsPerDay} lần/ngày (hãy Đi Ngủ sang ngày mới).`,
    );
  }

  const staminaCost = BALANCE.dayCycle.sideGigStaminaCost;
  const currentStamina = getStamina(state.creator);
  if (currentStamina < staminaCost) {
    return failResult(
      state,
      'INSUFFICIENT_STAMINA',
      `Không đủ Thể lực để làm thêm Part-time (cần ${staminaCost}, hiện có ${currentStamina}).`,
    );
  }
  const stressGain = adjustStressDelta(state.creator, SIDE_GIG.stressDelta);
  const updatedCreator: CreatorState = {
    ...state.creator,
    vitals: patchVitals(state.creator, {
      staminaDelta: -staminaCost,
      hungerDelta: -BALANCE.dayCycle.sideGigHungerCost,
      stressDelta: stressGain,
    }),
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash + SIDE_GIG.payout,
    },
  };

  const summaryText = `${SIDE_GIG.label} (2 buổi): +${SIDE_GIG.payout} tiền mặt (-${staminaCost} Thể lực, +${stressGain} Stress).`;
  const baseState = appendLog(
    {
      ...state,
      actionPointsRemaining: Math.max(0, state.actionPointsRemaining - SIDE_GIG.apCost),
      dailyCounters: {
        ...counters,
        sideGigsToday: counters.sideGigsToday + 1,
      },
      creator: updatedCreator,
    },
    'finance',
    summaryText,
  );
  const slotAdv = advanceTimeSlots(baseState, BALANCE.dayCycle.sideGigTimeSlots, settleMonthEnd);
  const nextState = slotAdv.state;

  return okResult(nextState, {
    actionType: 'SIDE_GIG',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
    ...(nextState.isEnded && nextState.summary ? { runEndedSummary: nextState.summary } : {}),
  });
}

/**
 * Sprint 2B 3D-room micro-interaction: tidies scattered coffee cups / draft notes.
 * Free (`0` cash, `0` time slots), limited to 1 time per day, grants `-6 Stress`.
 */
export function tidyRoomClutter(state: RunState): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }
  const counters = getDailyCounters(state);
  if (counters.roomTidiedToday) {
    return failResult(
      state,
      'DAILY_LIMIT_REACHED',
      'Bạn đã dọn dẹp phòng hôm nay rồi (đặt lại khi ngủ sang ngày mới).',
    );
  }

  const relief = BALANCE.dayCycle.tidyRoomStressRelief;
  const updatedCreator: CreatorState = {
    ...state.creator,
    vitals: patchVitals(state.creator, {
      stressDelta: -relief,
    }),
  };

  const summaryText = `🧹 Dọn gọn ly cà phê & giấy nháp trong phòng: -${relief} Stress (miễn phí).`;
  const nextState = appendLog(
    {
      ...state,
      dailyCounters: {
        ...counters,
        roomTidiedToday: true,
      },
      creator: updatedCreator,
    },
    'life',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'TIDY_ROOM',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
  });
}

export const performTidyRoom = tidyRoomClutter;

/**
 * Applies end-of-month upkeep, relationship neglect decay and job/family stress pressures
 * BEFORE failure checks run.
 */
export function applyEndOfMonthLifeCosts(state: RunState): {
  readonly creator: CreatorState;
  readonly upkeepPaid: number;
} {
  const { creator } = state;
  const upkeepPaid = creator.finances.monthlyUpkeep;
  const familyAnchor = hasCard(creator, CARD_IDS.familyAnchor);

  const nextRelationships: RelationshipMap = { ...creator.relationships };
  for (const rel of RELATIONSHIP_IDS) {
    if (rel === 'family' && familyAnchor) continue;
    const lastVisited = getLastSocialMonth(state.logs, rel, creator);
    if (state.currentMonth - lastVisited >= BALANCE.life.neglectMonths) {
      nextRelationships[rel] = clampStat(nextRelationships[rel] - BALANCE.life.neglectDecay);
    }
  }

  let rawMonthlyStress = 0;
  if (creator.employmentStatus === 'office_worker') {
    rawMonthlyStress += getBackground('office_worker').monthlyStressDelta;
  } else if (creator.employmentStatus === 'student') {
    rawMonthlyStress += getBackground('student').monthlyStressDelta;
  }
  if (nextRelationships.family < BALANCE.life.familyPressureThreshold) {
    rawMonthlyStress += BALANCE.life.familyPressureStress;
  }
  if (nextRelationships.partner_collab < BALANCE.life.partnerLowThreshold) {
    rawMonthlyStress += BALANCE.life.partnerLowStress;
  }

  const stressGain = adjustStressDelta(creator, rawMonthlyStress);
  const exhaustedHealthLoss =
    getStamina(creator) <= 0 ? BALANCE.life.healthDamageWhenExhausted : 0;

  const nextCreator: CreatorState = {
    ...creator,
    vitals: patchVitals(creator, {
      healthDelta: -exhaustedHealthLoss,
      stressDelta: stressGain,
    }),
    finances: {
      ...creator.finances,
      cash: creator.finances.cash - upkeepPaid,
    },
    relationships: nextRelationships,
  };

  return { creator: nextCreator, upkeepPaid };
}

/**
 * Applies start-of-new-month graduation, salary/allowance, YouTube passive income, vitals recovery and AP refresh.
 */
export function applyStartOfMonthRefresh(
  creator: CreatorState,
  nextMonth: number,
): {
  readonly creator: CreatorState;
  readonly actionPoints: number;
  readonly salaryEarned: number;
  readonly passiveIncomeEarned: number;
  readonly graduatedThisMonth: boolean;
} {
  let workingCreator = creator;
  let graduatedThisMonth = false;

  const studentGradMonth = getBackground('student').graduationMonth ?? 36;
  if (workingCreator.employmentStatus === 'student' && nextMonth > studentGradMonth) {
    graduatedThisMonth = true;
    const studentDiscount = getBackground('student').courseCostMultiplier;
    workingCreator = {
      ...workingCreator,
      employmentStatus: 'full_time_creator',
      finances: {
        ...workingCreator.finances,
        monthlySalary: 0,
        monthlyUpkeep: getEnvironment(workingCreator.environmentTier).monthlyUpkeep,
      },
      passiveModifiers: {
        ...workingCreator.passiveModifiers,
        courseCostMultiplier: Number(
          (workingCreator.passiveModifiers.courseCostMultiplier / studentDiscount).toFixed(4),
        ),
      },
    };
  }

  let salaryEarned = 0;
  if (workingCreator.employmentStatus === 'office_worker') {
    salaryEarned = workingCreator.finances.monthlySalary;
  } else if (
    workingCreator.employmentStatus === 'student' &&
    workingCreator.relationships.family >= BALANCE.life.studentAllowanceFamilyThreshold
  ) {
    salaryEarned = BALANCE.life.studentAllowance;
  }

  let passiveIncomeEarned = 0;
  let nextBacklogPower = workingCreator.channel.evergreenBacklogPower;
  if (workingCreator.channel.monetizedPlatforms.youtube && nextBacklogPower > 0) {
    passiveIncomeEarned = Math.max(5, Math.round(nextBacklogPower * 2.2));
    nextBacklogPower = Math.floor(nextBacklogPower * BALANCE.content.evergreenMonthlyDecay);
  }

  const env = getEnvironment(workingCreator.environmentTier);
  const energyRecovery =
    env.monthlyEnergyRecovery +
    (hasCard(workingCreator, CARD_IDS.ironBody) ? CARD_TUNING.ironBodyEnergyRecovery : 0);
  const stressRelief =
    BALANCE.life.baseMonthlyStressRelief +
    env.monthlyStressRelief +
    (workingCreator.relationships.family >= BALANCE.life.familySupportThreshold
      ? BALANCE.life.familySupportStressRelief
      : 0) +
    (hasCard(workingCreator, CARD_IDS.familyAnchor) ? CARD_TUNING.familyAnchorStressRelief : 0);

  const refreshedCreator: CreatorState = {
    ...workingCreator,
    vitals: clampVitals({
      energy: getStamina(workingCreator) + energyRecovery,
      stamina: getStamina(workingCreator) + energyRecovery,
      hunger: workingCreator.vitals.hunger ?? BALANCE.dayCycle.initialHunger,
      health: workingCreator.vitals.health,
      stress: workingCreator.vitals.stress - stressRelief,
    }),
    finances: {
      ...workingCreator.finances,
      cash: workingCreator.finances.cash + salaryEarned + passiveIncomeEarned,
      totalRevenue: workingCreator.finances.totalRevenue + passiveIncomeEarned,
    },
    channel: {
      ...workingCreator.channel,
      evergreenBacklogPower: nextBacklogPower,
    },
  };

  const reservedAp = refreshedCreator.employmentStatus === 'full_time_creator' ? 0 : 1;
  const actionPoints = Math.max(1, DEFAULT_GAME_CONFIG.actionPointsPerMonth - reservedAp);

  return {
    creator: refreshedCreator,
    actionPoints,
    salaryEarned,
    passiveIncomeEarned,
    graduatedThisMonth,
  };
}

export function generateMonthlyTrend(
  month: number,
  unlockedNiches: ReadonlyArray<NicheId>,
  rng: SeededRng,
): MonthlyTrend {
  const pool: ReadonlyArray<NicheId> =
    unlockedNiches.length > 0 ? unlockedNiches : ['gaming', 'mukbang', 'travel', 'review'];
  const hotNiche = rng.pick(pool);
  const otherNiches = pool.filter((n) => n !== hotNiche);
  const saturatedNiche = otherNiches.length > 0 ? rng.pick(otherNiches) : 'review';
  const favoredTalent = rng.pick(ALL_TALENT_IDS);
  const topicTitle = rng.pick(TREND_TOPICS[hotNiche]);

  return {
    month,
    topicTitle,
    hotNiche,
    hotMultiplier: 1.3,
    favoredTalent,
    saturatedNiche,
    saturatedMultiplier: 0.85,
  };
}

export function rollMonthlyBookingOffer(
  creator: CreatorState,
  month: number,
  rng: SeededRng,
): BookingOffer | null {
  const isCashTight = creator.finances.cash < creator.finances.monthlyUpkeep;
  const friendBonus = creator.relationships.friends >= 75 ? 0.08 : 0;
  const triggerChance =
    (isCashTight ? BALANCE.monthly.bookingChanceWhenBroke : BALANCE.monthly.bookingChance) +
    friendBonus;

  if (!rng.chance(triggerChance)) return null;

  const eligible = BOOKING_TEMPLATES.filter(
    (b) => b.minSubscribers <= creator.channel.totalSubscribers,
  );
  if (eligible.length === 0) return null;

  const template = rng.weightedPick(eligible, (b) => {
    if (b.riskTier === 'risky' && creator.finances.cash < 0) {
      return b.weight * 2;
    }
    if (b.riskTier === 'clean' && creator.relationships.friends >= 75) {
      return b.weight * 1.5;
    }
    return b.weight;
  });

  const subScale = Math.min(
    BALANCE.booking.maxPayoutMultiplier,
    1 + Math.sqrt(creator.channel.totalSubscribers / BALANCE.booking.subscriberScale),
  );
  const repScale = 0.85 + (creator.channel.brandReputation / 100) * 0.4;
  const payout = Math.round(template.basePayout * subScale * repScale);

  return {
    id: `booking-m${month}-${template.templateId}-${rng.int(100, 999)}`,
    sponsorName: template.sponsorName,
    title: template.title,
    description: template.description,
    riskTier: template.riskTier,
    payout,
    backlashChance: template.backlashChance,
    reputationDeltaOnSafe: template.reputationDeltaOnSafe,
    reputationDeltaOnBacklash: template.reputationDeltaOnBacklash,
    stressDeltaOnBacklash: template.stressDeltaOnBacklash,
    blockWidth: template.blockWidth,
    blockHeight: template.blockHeight,
    expiresAtMonth: month + BALANCE.monthly.bookingDurationMonths,
  };
}
