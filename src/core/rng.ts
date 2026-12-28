/**
 * Seeded deterministic PRNG (mulberry32) for the whole gameplay engine.
 *
 * Rules (see docs/ARCHITECTURE.md §2.1):
 * - Every random roll inside `src/core/engine/` MUST go through `SeededRng`.
 * - The 32-bit internal state is persisted back into `RunState.rngState`
 *   after each action so that a run can be replayed 100% deterministically.
 */
export interface SeededRng {
  /** Float in [0, 1) */
  next(): number;
  /** Integer in [min, max] (both inclusive) */
  int(min: number, max: number): number;
  /** Float in [min, max) */
  range(min: number, max: number): number;
  /** True with probability `p` (clamped to 0..1) */
  chance(p: number): boolean;
  /** Uniformly picks one element; throws on empty arrays */
  pick<T>(items: ReadonlyArray<T>): T;
  /** Picks one element proportional to `weight(item)`; throws on empty arrays */
  weightedPick<T>(items: ReadonlyArray<T>, weight: (item: T) => number): T;
  /** Returns a new shuffled array (Fisher–Yates), never mutates the input */
  shuffle<T>(items: ReadonlyArray<T>): T[];
  /** Current internal 32-bit state, to be stored in `RunState.rngState` */
  getState(): number;
}

/** Normalizes any number (negative, float, NaN) to a valid unsigned 32-bit state. */
export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  return Math.floor(Math.abs(seed)) >>> 0;
}

export function createRng(state: number): SeededRng {
  let s = normalizeSeed(state);

  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const pick = <T>(items: ReadonlyArray<T>): T => {
    if (items.length === 0) throw new Error('SeededRng.pick: empty array');
    return items[Math.floor(next() * items.length)] as T;
  };

  return {
    next,
    int,
    range: (min, max) => min + next() * (max - min),
    chance: (p) => next() < Math.min(1, Math.max(0, p)),
    pick,
    weightedPick: <T>(items: ReadonlyArray<T>, weight: (item: T) => number): T => {
      if (items.length === 0) throw new Error('SeededRng.weightedPick: empty array');
      const weights = items.map((item) => Math.max(0, weight(item)));
      const total = weights.reduce((sum, w) => sum + w, 0);
      if (total <= 0) return pick(items);
      let roll = next() * total;
      for (let i = 0; i < items.length; i += 1) {
        roll -= weights[i] as number;
        if (roll < 0) return items[i] as T;
      }
      return items[items.length - 1] as T;
    },
    shuffle: <T>(items: ReadonlyArray<T>): T[] => {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const tmp = copy[i] as T;
        copy[i] = copy[j] as T;
        copy[j] = tmp;
      }
      return copy;
    },
    getState: () => s,
  };
}

/** Runs `fn` with a fresh rng built from `state` and returns the result + the advanced state. */
export function withRng<T>(state: number, fn: (rng: SeededRng) => T): {
  readonly result: T;
  readonly rngState: number;
} {
  const rng = createRng(state);
  const result = fn(rng);
  return { result, rngState: rng.getState() };
}
