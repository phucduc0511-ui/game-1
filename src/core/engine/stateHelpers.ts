import type {
  ActionErrorCode,
  ActionResult,
  CreatorState,
  CreatorVitals,
  MonthlyLogEntry,
  MonthlyLogKind,
  RunState,
  TurnReport,
} from '@game-types/index';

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

export function clampVitals(vitals: CreatorVitals): CreatorVitals {
  return {
    energy: clampStat(vitals.energy),
    health: clampStat(vitals.health),
    stress: clampStat(vitals.stress),
  };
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
