import type {
  ActionResult,
  CreatorState,
  FoodInventory,
  MealItem,
  RunState,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from '../config';
import { CARD_IDS, CARD_TUNING } from '../data/cardsAndEvents';
import { getBackground } from '../data/lifeSim';
import { findMeal } from '../data/meals';
import { getEnvironment } from '../data/upgrades';
import {
  adjustStressDelta,
  appendLog,
  clampStat,
  failResult,
  getCurrentDay,
  getHunger,
  getStamina,
  hasCard,
  okResult,
  patchVitals,
} from './stateHelpers';

function applyMealToCreator(creator: CreatorState, meal: MealItem): CreatorState {
  const nextStressDelta =
    meal.stressDelta > 0 ? adjustStressDelta(creator, meal.stressDelta) : meal.stressDelta;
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

/**
 * Buys 1..N units of a `MealItem` (prevents negative cash).
 * Can either eat immediately or store into `creator.foodInventory`.
 */
export function performBuyMeal(
  state: RunState,
  mealId: string,
  quantity = 1,
  eatImmediately = false,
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

  let updatedCreator: CreatorState = {
    ...state.creator,
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash - totalCost,
    },
  };

  const prevInventory: FoodInventory = updatedCreator.foodInventory ?? {};
  let storedQty = safeQty;
  if (eatImmediately) {
    updatedCreator = applyMealToCreator(updatedCreator, meal);
    storedQty = safeQty - 1;
  }

  if (storedQty > 0) {
    updatedCreator = {
      ...updatedCreator,
      foodInventory: {
        ...prevInventory,
        [meal.id]: (prevInventory[meal.id] ?? 0) + storedQty,
      },
    };
  }

  const summaryText = eatImmediately
    ? `Mua & ăn ngay "${meal.name}" (-${totalCost} tiền, +${meal.hungerRestore} Độ No, +${meal.staminaRestore} Thể lực).`
    : `Mua ${safeQty}× "${meal.name}" cất tủ lạnh (-${totalCost} tiền).`;

  const nextState = appendLog({ ...state, creator: updatedCreator }, 'life', summaryText);
  return okResult(nextState, {
    actionType: 'BUY_MEAL',
    month: state.currentMonth,
    day: getCurrentDay(state),
    summaryText,
  });
}

/** Consumes 1 unit of a stored `MealItem` from `creator.foodInventory`. */
export function performEatMeal(state: RunState, mealId: string): ActionResult {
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

  const nextCount = owned - 1;
  const nextInventory: Record<string, number> = { ...inventory };
  if (nextCount <= 0) {
    delete nextInventory[meal.id];
  } else {
    nextInventory[meal.id] = nextCount;
  }

  const eatenCreator: CreatorState = {
    ...applyMealToCreator(state.creator, meal),
    foodInventory: nextInventory,
  };

  const summaryText = `Ăn "${meal.name}": +${meal.hungerRestore} Độ No, +${meal.staminaRestore} Thể lực.`;
  const nextState = appendLog({ ...state, creator: eatenCreator }, 'life', summaryText);

  return okResult(nextState, {
    actionType: 'EAT_MEAL',
    month: state.currentMonth,
    day: getCurrentDay(state),
    summaryText,
  });
}

/**
 * Computes overnight stamina/hunger/health/stress updates for sleeping 1 day.
 * - Hunger < 25 penalizes stamina recovery and adds light stress.
 * - Hunger < 20 (starving) additionally drains health.
 */
export function applyOvernightSleepToCreator(creator: CreatorState): {
  readonly creator: CreatorState;
  readonly staminaRecovered: number;
  readonly wasHungry: boolean;
  readonly wasStarving: boolean;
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
    baseRecovery - (wasHungry ? BALANCE.dayCycle.hungryStaminaPenalty : 0),
  );

  const nextStamina = clampStat(Math.min(100, currentStamina + effectiveRecovery));
  const staminaRecovered = Math.max(0, nextStamina - currentStamina);
  const nextHunger = clampStat(currentHunger - BALANCE.dayCycle.sleepHungerDrop);
  const healthDelta = wasStarving ? -BALANCE.dayCycle.starvingHealthPenalty : 0;
  const stressDelta = wasHungry
    ? adjustStressDelta(creator, BALANCE.dayCycle.hungryStressPenalty)
    : -BALANCE.dayCycle.sleepStressRelief;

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
  };
}

/** Daily overnight stamina recovery bonus contributed by the room/studio environment. */
export function getEnvironmentSleepStaminaBonus(monthlyEnergyRecovery: number): number {
  return Math.round(monthlyEnergyRecovery * 0.4);
}

/**
 * Advances `days` calendar days (default 1). Whenever `currentDay` passes `daysPerMonth` (28),
 * triggers `settleMonthEnd` and resets to Day 1 of the next month (unless the run ended on Day 28).
 */
export function advanceCalendarDays(
  state: RunState,
  days: number,
  settleMonthEnd: (monthEndState: RunState) => ActionResult,
  options: { readonly recoverSleepEachDay?: boolean } = {},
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
      const overnight = applyOvernightSleepToCreator(current.creator);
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
      current = { ...monthRes.state, currentDay: 1 };
    } else {
      current = { ...current, currentDay: nextDay };
    }
  }

  return {
    state: current,
    ...(lastMonthResult ? { monthEndedResult: lastMonthResult } : {}),
    sleptHungry,
    staminaRecoveredTotal,
  };
}
