import type { FilmingContext, FilmingSessionConfig } from '@game-types/index';

/**
 * Sprint 2B Batch Filming configurations per physical context.
 * Players pay one-time startup cost/time when starting the session, then record 1..maxTakes
 * sources continuously (with early stop allowed at any time).
 */
export const FILMING_SESSIONS: ReadonlyArray<FilmingSessionConfig> = [
  {
    context: 'outdoor_trip',
    maxTakes: 3,
    startupCost: 120,
    startupStaminaCost: 14,
    staminaCostPerTake: 10,
    hungerCostPerTake: 8,
    timeSlotsCost: 4,
    allowEarlyStop: true,
  },
  {
    context: 'pc_desk',
    maxTakes: 3,
    startupCost: 0,
    startupStaminaCost: 6,
    staminaCostPerTake: 10,
    hungerCostPerTake: 6,
    timeSlotsCost: 1,
    allowEarlyStop: true,
  },
  {
    context: 'studio_tripod',
    maxTakes: 3,
    startupCost: 15,
    startupStaminaCost: 8,
    staminaCostPerTake: 10,
    hungerCostPerTake: 7,
    timeSlotsCost: 1,
    allowEarlyStop: true,
  },
  {
    context: 'kitchen',
    maxTakes: 3,
    startupCost: 25,
    startupStaminaCost: 8,
    staminaCostPerTake: 12,
    hungerCostPerTake: 5,
    timeSlotsCost: 2,
    allowEarlyStop: true,
  },
  {
    context: 'sofa',
    maxTakes: 2,
    startupCost: 0,
    startupStaminaCost: 5,
    staminaCostPerTake: 8,
    hungerCostPerTake: 5,
    timeSlotsCost: 1,
    allowEarlyStop: true,
  },
];

const SESSION_BY_CONTEXT = new Map<FilmingContext, FilmingSessionConfig>(
  FILMING_SESSIONS.map((s) => [s.context, s]),
);

export function getFilmingSessionConfig(context: FilmingContext): FilmingSessionConfig {
  const cfg = SESSION_BY_CONTEXT.get(context);
  if (!cfg) throw new Error(`Unknown filming session context: ${context}`);
  return cfg;
}
