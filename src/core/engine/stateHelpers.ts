import type {
  ActionErrorCode,
  ActionResult,
  CreatorState,
  CreatorVitals,
  DailyCounters,
  MonthlyLogEntry,
  MonthlyLogKind,
  RunState,
  TimeSlot,
  TimeSlotIndex,
  TurnReport,
} from '@game-types/index';
import { BALANCE } from '../config';

export const TIME_SLOT_ORDER: readonly [TimeSlot, TimeSlot, TimeSlot, TimeSlot] = [
  'morning',
  'noon',
  'afternoon',
  'night',
];

export const TIME_SLOT_LABELS: Readonly<Record<TimeSlot, string>> = {
  morning: 'Sáng',
  noon: 'Trưa',
  afternoon: 'Chiều',
  night: 'Tối',
};

export function createDefaultDailyCounters(): DailyCounters {
  return {
    sideGigsToday: 0,
    quickSnacksToday: 0,
    roomTidiedToday: false,
  };
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

/** Clamps a 0..100 integer stat (vitals, skills, relationships, mastery, trust, reputation). */
export function clampStat(value: number): number {
  return clamp(Math.round(value), 0, 100);
}

export function getStamina(creator: CreatorState): number {
  const raw =
    typeof creator.vitals.stamina === 'number' && Number.isFinite(creator.vitals.stamina)
      ? creator.vitals.stamina
      : creator.vitals.energy;
  return clampStat(raw);
}

export function getHunger(creator: CreatorState): number {
  const raw =
    typeof creator.vitals.hunger === 'number' && Number.isFinite(creator.vitals.hunger)
      ? creator.vitals.hunger
      : BALANCE.dayCycle.initialHunger;
  return clampStat(raw);
}

export function getCurrentDay(state: RunState): number {
  if (typeof state.currentDay === 'number' && Number.isFinite(state.currentDay)) {
    return clamp(Math.floor(state.currentDay), 1, BALANCE.dayCycle.daysPerMonth);
  }
  return 1;
}

export function getTimeSlotIndex(state: RunState): TimeSlotIndex {
  if (typeof state.timeSlotIndex === 'number' && Number.isFinite(state.timeSlotIndex)) {
    return clamp(Math.floor(state.timeSlotIndex), 0, 3) as TimeSlotIndex;
  }
  if (state.timeSlot) {
    const idx = TIME_SLOT_ORDER.indexOf(state.timeSlot);
    if (idx >= 0) return idx as TimeSlotIndex;
  }
  return 0;
}

export function getTimeSlot(state: RunState): TimeSlot {
  return TIME_SLOT_ORDER[getTimeSlotIndex(state)];
}

export function getDailyCounters(state: RunState): DailyCounters {
  const c = state.dailyCounters;
  if (!c) return createDefaultDailyCounters();
  return {
    sideGigsToday: Math.max(0, Math.floor(Number.isFinite(c.sideGigsToday) ? c.sideGigsToday : 0)),
    quickSnacksToday: Math.max(
      0,
      Math.floor(Number.isFinite(c.quickSnacksToday) ? c.quickSnacksToday : 0),
    ),
    roomTidiedToday: Boolean(c.roomTidiedToday),
  };
}

/**
 * Clamps all vitals to 0..100 and keeps `energy` and `stamina` synchronized
 * so both Sprint 1 and Sprint 2A/2B consumers see consistent values.
 */
export function clampVitals(vitals: CreatorVitals): CreatorVitals {
  const resolvedStamina = clampStat(
    typeof vitals.stamina === 'number' && Number.isFinite(vitals.stamina)
      ? vitals.stamina
      : vitals.energy,
  );
  const resolvedHunger = clampStat(
    typeof vitals.hunger === 'number' && Number.isFinite(vitals.hunger)
      ? vitals.hunger
      : BALANCE.dayCycle.initialHunger,
  );
  return {
    energy: resolvedStamina,
    stamina: resolvedStamina,
    hunger: resolvedHunger,
    health: clampStat(vitals.health),
    stress: clampStat(vitals.stress),
  };
}

export function patchVitals(
  creator: CreatorState,
  deltas: {
    readonly staminaDelta?: number;
    readonly hungerDelta?: number;
    readonly healthDelta?: number;
    readonly stressDelta?: number;
  },
): CreatorVitals {
  const nextStamina = getStamina(creator) + (deltas.staminaDelta ?? 0);
  const nextHunger = getHunger(creator) + (deltas.hungerDelta ?? 0);
  return clampVitals({
    energy: nextStamina,
    stamina: nextStamina,
    hunger: nextHunger,
    health: creator.vitals.health + (deltas.healthDelta ?? 0),
    stress: creator.vitals.stress + (deltas.stressDelta ?? 0),
  });
}

export function hasCard(creator: CreatorState, cardId: string): boolean {
  return creator.activeDevelopmentCardIds.includes(cardId);
}

/** Applies stress multipliers + resilience reduction to positive stress gains; keeps negative deltas intact. */
export function adjustStressDelta(creator: CreatorState, rawDelta: number): number {
  if (rawDelta <= 0) return Math.round(rawDelta);
  const resilienceReduction = Math.min(0.4, creator.skills.resilience * 0.004);
  const scaled = rawDelta * creator.passiveModifiers.stressGainMultiplier * (1 - resilienceReduction);
  return Math.max(0, Math.round(scaled));
}

const MAX_LOGS_KEPT = 80;

function nextLogSequence(logs: ReadonlyArray<MonthlyLogEntry>): number {
  let maxSeq = logs.length;
  for (const entry of logs) {
    const match = /(\d+)$/.exec(entry.id);
    if (match) {
      const parsed = Number.parseInt(match[1] ?? '0', 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return maxSeq + 1;
}

export function createLogEntry(
  state: RunState,
  kind: MonthlyLogKind,
  message: string,
  customId?: string,
): MonthlyLogEntry {
  return {
    id: customId ?? `log-m${state.currentMonth}-${nextLogSequence(state.logs)}`,
    month: state.currentMonth,
    day: getCurrentDay(state),
    timeSlot: getTimeSlot(state),
    kind,
    message,
  };
}

export function appendLog(
  state: RunState,
  kind: MonthlyLogKind,
  message: string,
  customId?: string,
): RunState {
  const entry = createLogEntry(state, kind, message, customId);
  const nextLogs = [...state.logs, entry];
  return {
    ...state,
    logs: nextLogs.length > MAX_LOGS_KEPT ? nextLogs.slice(nextLogs.length - MAX_LOGS_KEPT) : nextLogs,
  };
}

export function okResult(state: RunState, report: TurnReport): ActionResult {
  return { ok: true, state, report };
}

export function failResult(
  state: RunState,
  errorCode: ActionErrorCode,
  message: string,
): ActionResult {
  return { ok: false, errorCode, message, state };
}
