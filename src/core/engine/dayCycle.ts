import type {
  ActionResult,
  CreatorState,
  DayMilestone,
  FoodInventory,
  MealItem,
  RunState,
  TimeSlotIndex,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from '../config';
import { CARD_IDS, CARD_TUNING } from '../data/cardsAndEvents';
import { getBackground } from '../data/lifeSim';
import { findMeal, isQuickSnackMeal } from '../data/meals';
import { getEnvironment } from '../data/upgrades';
import {
  TIME_SLOT_LABELS,
  TIME_SLOT_ORDER,
  adjustStressDelta,
  appendLog,
  clampStat,
  createDefaultDailyCounters,
  failResult,
  getCurrentDay,
  getDailyCounters,
  getHunger,
  getStamina,
  getTimeSlot,
  getTimeSlotIndex,
  hasCard,
  okResult,
  patchVitals,
} from './stateHelpers';

/** Daily overnight stamina recovery bonus contributed by the room/studio environment. */
export function getEnvironmentSleepStaminaBonus(monthlyEnergyRecovery: number): number {
  return Math.round(monthlyEnergyRecovery * 0.4);
}

/**
 * Computes overnight stamina/hunger/health/stress updates for sleeping 1 day.
 * - Hunger < 25 penalizes stamina recovery and adds light stress.
 * - Hunger < 20 (starving) additionally drains health.
 * - `lateNightPenalty` (exceeding `night` / exhaustion auto-sleep) mildly reduces stamina recovery & adds stress.
 */
export function applyOvernightSleepToCreator(
  creator: CreatorState,
  options: { readonly lateNightPenalty?: boolean } = {},
): {
  readonly creator: CreatorState;
  readonly staminaRecovered: number;
  readonly wasHungry: boolean;
  readonly wasStarving: boolean;
  readonly hadLateNightPenalty: boolean;
} {
  const currentHunger = getHunger(creator);
  const currentStamina = getStamina(creator);
  const env = getEnvironment(creator.environmentTier);
  const bg =
    creator.employmentStatus === 'full_time_creator'
      ? null
      : getBackground(creator.employmentStatus === 'student' ? 'student' : 'office_worker');
  const reservedDailyStamina = bg?.reservedStaminaPerDay ?? 0;

  const wasHungry = currentHunger < BALANCE.dayCycle.hungryThreshold;
  const wasStarving = currentHunger < BALANCE.dayCycle.starvingThreshold;
  const hadLateNightPenalty = Boolean(options.lateNightPenalty);

  const ironBodyBonus = hasCard(creator, CARD_IDS.ironBody)
    ? Math.round(CARD_TUNING.ironBodyEnergyRecovery * 0.5)
    : 0;
  const baseRecovery =
    BALANCE.dayCycle.sleepBaseStaminaRestore +
    getEnvironmentSleepStaminaBonus(env.monthlyEnergyRecovery) +
    ironBodyBonus -
    reservedDailyStamina;
  const effectiveRecovery = Math.max(
    12,
    baseRecovery -
      (wasHungry ? BALANCE.dayCycle.hungryStaminaPenalty : 0) -
      (hadLateNightPenalty ? BALANCE.dayCycle.lateNightStaminaPenalty : 0),
  );

  const nextStamina = clampStat(Math.min(100, currentStamina + effectiveRecovery));
  const staminaRecovered = Math.max(0, nextStamina - currentStamina);
  const nextHunger = clampStat(currentHunger - BALANCE.dayCycle.sleepHungerDrop);
  const healthDelta = wasStarving ? -BALANCE.dayCycle.starvingHealthPenalty : 0;

  let rawStressDelta = wasHungry
    ? BALANCE.dayCycle.hungryStressPenalty
    : -BALANCE.dayCycle.sleepStressRelief;
  if (hadLateNightPenalty) {
    rawStressDelta += BALANCE.dayCycle.lateNightStressPenalty;
  }
  const stressDelta =
    rawStressDelta > 0 ? adjustStressDelta(creator, rawStressDelta) : rawStressDelta;

  return {
    creator: {
      ...creator,
      vitals: patchVitals(creator, {
        staminaDelta: nextStamina - currentStamina,
        hungerDelta: nextHunger - currentHunger,
        healthDelta,
        stressDelta,
      }),
    },
    staminaRecovered,
    wasHungry,
    wasStarving,
    hadLateNightPenalty,
  };
}

/**
 * Advances `days` calendar days (default 1) and resets `timeSlot` to `morning` (`0`) and `dailyCounters`.
 * Whenever `currentDay` passes `daysPerMonth` (28), triggers `settleMonthEnd` and resets to Day 1 of the next month
 * (unless the run ended on Day 28).
 */
export function advanceCalendarDays(
  state: RunState,
  days: number,
  settleMonthEnd: (monthEndState: RunState) => ActionResult,
  options: { readonly recoverSleepEachDay?: boolean; readonly lateNightPenalty?: boolean } = {},
): {
  readonly state: RunState;
  readonly monthEndedResult?: ActionResult;
  readonly sleptHungry: boolean;
  readonly staminaRecoveredTotal: number;
} {
  const daysPerMonth = DEFAULT_GAME_CONFIG.daysPerMonth ?? BALANCE.dayCycle.daysPerMonth;
  const recoverSleep = options.recoverSleepEachDay ?? true;
  let current = state;
  let sleptHungry = false;
  let staminaRecoveredTotal = 0;
  let lastMonthResult: ActionResult | undefined;

  for (let step = 0; step < days; step += 1) {
    if (current.isEnded) break;

    if (recoverSleep) {
      const overnight = applyOvernightSleepToCreator(current.creator, {
        lateNightPenalty: step === 0 && options.lateNightPenalty,
      });
      staminaRecoveredTotal += overnight.staminaRecovered;
      if (overnight.wasHungry) sleptHungry = true;
      current = { ...current, creator: overnight.creator };
    } else {
      // Multi-day travel/course still drops daily hunger lightly
      current = {
        ...current,
        creator: {
          ...current.creator,
          vitals: patchVitals(current.creator, {
            hungerDelta: -Math.round(BALANCE.dayCycle.sleepHungerDrop * 0.5),
          }),
        },
      };
    }

    const nextDay = getCurrentDay(current) + 1;
    if (nextDay > daysPerMonth) {
      const monthRes = settleMonthEnd({ ...current, currentDay: daysPerMonth });
      lastMonthResult = monthRes;
      if (!monthRes.ok) {
        return {
          state: current,
          monthEndedResult: monthRes,
          sleptHungry,
          staminaRecoveredTotal,
        };
      }
      if (monthRes.state.isEnded) {
        current = monthRes.state;
        break;
      }
      current = {
        ...monthRes.state,
        currentDay: 1,
        timeSlot: 'morning',
        timeSlotIndex: 0,
        dailyCounters: createDefaultDailyCounters(),
      };
    } else {
      current = {
        ...current,
        currentDay: nextDay,
        timeSlot: 'morning',
        timeSlotIndex: 0,
        dailyCounters: createDefaultDailyCounters(),
      };
    }
  }

  return {
    state: current,
    ...(lastMonthResult ? { monthEndedResult: lastMonthResult } : {}),
    sleptHungry,
    staminaRecoveredTotal,
  };
}

/**
 * Advances the 4-slot daily clock (`morning(0) → noon(1) → afternoon(2) → night(3)`).
 * When `currentSlotIndex + slotsCost >= 4` (exceeds `night`), automatically forces overnight sleep
 * into `morning` of the next day (applying mild sleep-deprivation penalty if overshooting past night or exhausted).
 */
export function advanceTimeSlots(
  state: RunState,
  slotsCost: number,
  settleMonthEnd?: (monthEndState: RunState) => ActionResult,
): {
  readonly state: RunState;
  readonly forcedSleep: boolean;
  readonly hadLateNightPenalty: boolean;
  readonly monthEndedResult?: ActionResult;
} {
  if (slotsCost <= 0 || state.isEnded) {
    return { state, forcedSleep: false, hadLateNightPenalty: false };
  }

  const currentIdx = getTimeSlotIndex(state);
  const nextRaw = currentIdx + Math.floor(slotsCost);

  if (nextRaw < BALANCE.dayCycle.slotsPerDay) {
    const nextIdx = nextRaw as TimeSlotIndex;
    return {
      state: {
        ...state,
        timeSlotIndex: nextIdx,
        timeSlot: TIME_SLOT_ORDER[nextIdx],
      },
      forcedSleep: false,
      hadLateNightPenalty: false,
    };
  }

  // Exceeded `night` -> forced overnight sleep to next morning
  const hadLateNightPenalty =
    nextRaw > BALANCE.dayCycle.slotsPerDay || getStamina(state.creator) <= 10;

  if (!settleMonthEnd) {
    // Fallback without month settlement callback: clamp to night
    return {
      state: {
        ...state,
        timeSlotIndex: 3,
        timeSlot: 'night',
      },
      forcedSleep: false,
      hadLateNightPenalty: false,
    };
  }

  const advanced = advanceCalendarDays(state, 1, settleMonthEnd, {
    recoverSleepEachDay: true,
    lateNightPenalty: hadLateNightPenalty,
  });

  const note = hadLateNightPenalty
    ? `🌙 Làm quá khuya sang Ngày ${getCurrentDay(advanced.state)} (buộc đi ngủ, bị phạt nhẹ thiếu ngủ).`
    : `🌙 Hết 4 buổi trong ngày — tự động đi ngủ sang Sáng Ngày ${getCurrentDay(advanced.state)}.`;
  const loggedState = advanced.state.isEnded
    ? advanced.state
    : appendLog(advanced.state, 'life', note);

  return {
    state: loggedState,
    forcedSleep: true,
    hadLateNightPenalty,
    ...(advanced.monthEndedResult ? { monthEndedResult: advanced.monthEndedResult } : {}),
  };
}

function applyMealToCreator(
  creator: CreatorState,
  meal: MealItem,
  extraStress = 0,
): CreatorState {
  const rawStress = meal.stressDelta + extraStress;
  const nextStressDelta =
    rawStress > 0 ? adjustStressDelta(creator, rawStress) : rawStress;
  return {
    ...creator,
    vitals: patchVitals(creator, {
      staminaDelta: meal.staminaRestore,
      hungerDelta: meal.hungerRestore,
      healthDelta: meal.healthDelta,
      stressDelta: nextStressDelta,
    }),
  };
}

function validateAndConsumeMeal(
  state: RunState,
  meal: MealItem,
  settleMonthEnd?: (monthEndState: RunState) => ActionResult,
):
  | {
      readonly ok: true;
      readonly state: RunState;
      readonly isQuickSnack: boolean;
      readonly extraStress: number;
      readonly forcedSleep: boolean;
    }
  | { readonly ok: false; readonly result: ActionResult } {
  const quickSnack = isQuickSnackMeal(meal.id);
  const counters = getDailyCounters(state);

  if (quickSnack) {
    if (counters.quickSnacksToday >= BALANCE.dayCycle.maxQuickSnacksPerDay) {
      return {
        ok: false,
        result: failResult(
          state,
          'DAILY_LIMIT_REACHED',
          `Chỉ được dùng tối đa ${BALANCE.dayCycle.maxQuickSnacksPerDay} lần đồ ăn vặt / cà phê mỗi ngày (hãy đi ngủ để sang ngày mới).`,
        ),
      };
    }
    const extraStress =
      counters.quickSnacksToday >= 1 ? BALANCE.dayCycle.quickSnackRepeatStressPenalty : 0;
    const updatedCreator = applyMealToCreator(state.creator, meal, extraStress);
    return {
      ok: true,
      state: {
        ...state,
        creator: updatedCreator,
        dailyCounters: {
          ...counters,
          quickSnacksToday: counters.quickSnacksToday + 1,
        },
      },
      isQuickSnack: true,
      extraStress,
      forcedSleep: false,
    };
  }

  // Main meal: blocked when already full (hunger >= 85), costs 1 time slot
  const currentHunger = getHunger(state.creator);
  if (currentHunger >= BALANCE.dayCycle.mainMealMaxHungerThreshold) {
    return {
      ok: false,
      result: failResult(
        state,
        'DAILY_LIMIT_REACHED',
        `Bạn đã no (Độ No ${currentHunger}/${BALANCE.dayCycle.mainMealMaxHungerThreshold}), chưa thể ăn thêm bữa chính lúc này.`,
      ),
    };
  }

  const updatedCreator = applyMealToCreator(state.creator, meal, 0);
  const afterMeal: RunState = {
    ...state,
    creator: updatedCreator,
  };
  const slotAdv = advanceTimeSlots(afterMeal, BALANCE.dayCycle.mainMealTimeSlots, settleMonthEnd);
  return {
    ok: true,
    state: slotAdv.state,
    isQuickSnack: false,
    extraStress: 0,
    forcedSleep: slotAdv.forcedSleep,
  };
}

/**
 * Buys 1..N units of a `MealItem` (prevents negative cash).
 * Can either eat immediately (respecting hunger/snack daily limits & time slots) or store into `creator.foodInventory`.
 */
export function performBuyMeal(
  state: RunState,
  mealId: string,
  quantity = 1,
  eatImmediately = false,
  settleMonthEnd?: (monthEndState: RunState) => ActionResult,
): ActionResult {
  const meal = findMeal(mealId);
  if (!meal) {
    return failResult(state, 'INVALID_PAYLOAD', `Món ăn "${mealId}" không tồn tại.`);
  }
  const safeQty = Math.floor(quantity);
  if (!Number.isFinite(quantity) || safeQty < 1 || safeQty > 20) {
    return failResult(state, 'INVALID_PAYLOAD', 'Số lượng mua đồ ăn không hợp lệ (1–20).');
  }

  const totalCost = meal.cost * safeQty;
  if (state.creator.finances.cash < totalCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Không đủ tiền mua ${safeQty}× "${meal.name}" (cần ${totalCost}, hiện có ${state.creator.finances.cash}).`,
    );
  }

  let workingState: RunState = {
    ...state,
    creator: {
      ...state.creator,
      finances: {
        ...state.creator.finances,
        cash: state.creator.finances.cash - totalCost,
      },
    },
  };

  let storedQty = safeQty;
  let extraNote = '';
  if (eatImmediately) {
    const consumed = validateAndConsumeMeal(workingState, meal, settleMonthEnd);
    if (!consumed.ok) {
      // Reject before deducting cash
      return failResult(state, consumed.result.ok ? 'INVALID_PAYLOAD' : consumed.result.errorCode, consumed.result.ok ? '' : consumed.result.message);
    }
    workingState = consumed.state;
    storedQty = safeQty - 1;
    if (consumed.extraStress > 0) {
      extraNote = ` (uống/ăn vặt liên tục +${consumed.extraStress} Stress)`;
    }
  }

  if (storedQty > 0) {
    const prevInventory: FoodInventory = workingState.creator.foodInventory ?? {};
    workingState = {
      ...workingState,
      creator: {
        ...workingState.creator,
        foodInventory: {
          ...prevInventory,
          [meal.id]: (prevInventory[meal.id] ?? 0) + storedQty,
        },
      },
    };
  }

  const summaryText = eatImmediately
    ? `Mua & ăn ngay "${meal.name}" (-${totalCost} tiền, +${meal.hungerRestore} Độ No, +${meal.staminaRestore} Thể lực)${extraNote}.`
    : `Mua ${safeQty}× "${meal.name}" cất tủ lạnh (-${totalCost} tiền).`;

  const nextState = workingState.isEnded
    ? workingState
    : appendLog(workingState, 'life', summaryText);
  return okResult(nextState, {
    actionType: 'BUY_MEAL',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
    ...(nextState.isEnded && nextState.summary ? { runEndedSummary: nextState.summary } : {}),
  });
}

/** Consumes 1 unit of a stored `MealItem` from `creator.foodInventory`. */
export function performEatMeal(
  state: RunState,
  mealId: string,
  settleMonthEnd?: (monthEndState: RunState) => ActionResult,
): ActionResult {
  const meal = findMeal(mealId);
  if (!meal) {
    return failResult(state, 'INVALID_PAYLOAD', `Món ăn "${mealId}" không tồn tại.`);
  }
  const inventory = state.creator.foodInventory ?? {};
  const owned = inventory[meal.id] ?? 0;
  if (owned < 1) {
    return failResult(
      state,
      'MEAL_NOT_OWNED',
      `Trong tủ không còn "${meal.name}". Hãy mua thêm trước khi ăn.`,
    );
  }

  const consumed = validateAndConsumeMeal(state, meal, settleMonthEnd);
  if (!consumed.ok) {
    return consumed.result;
  }

  const nextCount = owned - 1;
  const nextInventory: Record<string, number> = { ...(consumed.state.creator.foodInventory ?? inventory) };
  if (nextCount <= 0) {
    delete nextInventory[meal.id];
  } else {
    nextInventory[meal.id] = nextCount;
  }

  const eatenState: RunState = {
    ...consumed.state,
    creator: {
      ...consumed.state.creator,
      foodInventory: nextInventory,
    },
  };

  const slotLabel = consumed.isQuickSnack
    ? '0 buổi'
    : `1 buổi → ${TIME_SLOT_LABELS[getTimeSlot(eatenState)]}`;
  const extraNote =
    consumed.extraStress > 0 ? ` · uống/ăn vặt liên tục +${consumed.extraStress} Stress` : '';
  const summaryText = `Ăn "${meal.name}" (${slotLabel}): +${meal.hungerRestore} Độ No, +${meal.staminaRestore} Thể lực${extraNote}.`;
  const nextState = eatenState.isEnded
    ? eatenState
    : appendLog(eatenState, 'life', summaryText);

  return okResult(nextState, {
    actionType: 'EAT_MEAL',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
    ...(nextState.isEnded && nextState.summary ? { runEndedSummary: nextState.summary } : {}),
  });
}

/**
 * Sprint 2B 28-day timeline milestones for the HUD bar:
 * - Rent / upkeep due on Day 28
 * - Deadlines for all currently accepted Booking offers
 * - Mid-month Trend peak & active monthly events / New Year milestone
 */
export function getMonthMilestones(state: RunState): ReadonlyArray<DayMilestone> {
  const daysPerMonth = DEFAULT_GAME_CONFIG.daysPerMonth ?? BALANCE.dayCycle.daysPerMonth;
  const milestones: DayMilestone[] = [];

  if (state.pendingEvent) {
    milestones.push({
      day: getCurrentDay(state),
      kind: 'monthly_event',
      label: `Sự kiện tháng: ${state.pendingEvent.title}`,
      refId: state.pendingEvent.eventId,
    });
  }

  milestones.push({
    day: Math.min(14, daysPerMonth),
    kind: 'monthly_event',
    label: `Đỉnh Trend tháng: ${state.currentTrend.topicTitle}`,
    refId: `trend-m${state.currentMonth}`,
  });

  for (const offer of state.acceptedBookingOffers) {
    const expiresThisMonth = offer.expiresAtMonth <= state.currentMonth;
    milestones.push({
      day: expiresThisMonth ? Math.min(26, daysPerMonth) : daysPerMonth,
      kind: 'booking_deadline',
      label: expiresThisMonth
        ? `Hạn chót Booking: ${offer.sponsorName} (hết Tháng ${state.currentMonth})`
        : `Booking ${offer.sponsorName} (hạn Tháng ${offer.expiresAtMonth})`,
      refId: offer.id,
    });
  }

  milestones.push({
    day: daysPerMonth,
    kind: 'rent_due',
    label: `Chốt sổ tháng & Tiền nhà (-${state.creator.finances.monthlyUpkeep})`,
    refId: `rent-m${state.currentMonth}`,
  });

  if (state.currentMonth % 12 === 0 && state.currentMonth < DEFAULT_GAME_CONFIG.maxCareerMonths) {
    milestones.push({
      day: daysPerMonth,
      kind: 'monthly_event',
      label: `Cuối Năm ${state.currentMonth / 12}: Rút Thẻ Phát Triển năm mới`,
      refId: `new-year-m${state.currentMonth}`,
    });
  }

  return milestones.sort((a, b) => a.day - b.day);
}

/** Alias exported for callers referencing `getMonthTimeline(state)` (Sprint 2B spec). */
export const getMonthTimeline = getMonthMilestones;
