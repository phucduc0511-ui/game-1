import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createRng, normalizeSeed, withRng } from '../rng';

const CORE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      return entry === '__tests__' ? [] : listSourceFiles(full);
    }
    return full.endsWith('.ts') ? [full] : [];
  });
}

describe('SeededRng', () => {
  it('produces the exact same sequence for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(Array.from({ length: 5 }, () => a.next())).not.toEqual(
      Array.from({ length: 5 }, () => b.next()),
    );
  });

  it('can resume from a persisted state', () => {
    const rng = createRng(7);
    rng.next();
    rng.next();
    const resumed = createRng(rng.getState());
    expect(resumed.next()).toBe(rng.next());
  });

  it('keeps next() in [0,1) and int() inside inclusive bounds', () => {
    const rng = createRng(123);
    for (let i = 0; i < 2_000; i += 1) {
      const f = rng.next();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const n = rng.int(-3, 3);
      expect(n).toBeGreaterThanOrEqual(-3);
      expect(n).toBeLessThanOrEqual(3);
      expect(Number.isInteger(n)).toBe(true);
    }
  });

  it('hits every integer in a small range', () => {
    const rng = createRng(99);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i += 1) seen.add(rng.int(1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('weightedPick respects zero weights and shuffle does not mutate input', () => {
    const rng = createRng(5);
    for (let i = 0; i < 200; i += 1) {
      expect(rng.weightedPick(['a', 'b', 'c'], (x) => (x === 'b' ? 1 : 0))).toBe('b');
    }
    const input = [1, 2, 3, 4, 5];
    const shuffled = rng.shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect([...shuffled].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('chance() handles edge probabilities', () => {
    const rng = createRng(11);
    for (let i = 0; i < 100; i += 1) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
    }
  });

  it('normalizes invalid seeds and withRng returns the advanced state', () => {
    expect(normalizeSeed(-5.7)).toBe(5);
    expect(normalizeSeed(Number.NaN)).toBe(0);
    const { result, rngState } = withRng(10, (rng) => rng.int(1, 100));
    expect(result).toBeGreaterThanOrEqual(1);
    expect(rngState).not.toBe(10);
  });

  it('src/core never calls Math.random()', () => {
    const offenders = listSourceFiles(CORE_DIR).filter((file) =>
      readFileSync(file, 'utf8').includes('Math.random('),
    );
    expect(offenders).toEqual([]);
  });

  it('src/core never imports React, DOM storage or src/ui', () => {
    const forbidden = [/from ['"]react/, /from ['"]@ui\//, /\blocalStorage\b/, /\bdocument\./, /\bwindow\./];
    const offenders = listSourceFiles(CORE_DIR).filter((file) => {
      const content = readFileSync(file, 'utf8');
      return forbidden.some((re) => re.test(content));
    });
    expect(offenders).toEqual([]);
  });
});
