import { describe, expect, it } from 'vitest';
import type { BlockShape, EditBlock, EditGridSize } from '@game-types/index';
import { SHAPES } from '../../data/blocks';
import { createRng } from '../../rng';
import {
  autoPackBlocks,
  canPlaceBlock,
  createEditGridState,
  getEditGridSize,
  getOccupancyMatrix,
  placeBlockOnGrid,
  removeBlockFromGrid,
  rotateBlockShape,
  rotateTrayBlockInGrid,
  scoreEditGrid,
} from '../editingGrid';

function makeBlock(
  id: string,
  shape: BlockShape = SHAPES.single,
  baseScore = 15,
  category: EditBlock['category'] = 'scene',
): EditBlock {
  return {
    id,
    label: id,
    category,
    shape,
    baseScore,
    rotation: 0,
  };
}

describe('editingGrid engine (GAMEPLAY-02)', () => {
  it('scales grid size accurately across computer tiers and editing skill thresholds (4x4..7x7)', () => {
    expect(getEditGridSize(0, 0)).toBe(4);
    expect(getEditGridSize(0, 19)).toBe(4);
    expect(getEditGridSize(0, 20)).toBe(5);
    expect(getEditGridSize(1, 0)).toBe(5);
    expect(getEditGridSize(0, 44)).toBe(5);
    expect(getEditGridSize(0, 45)).toBe(6);
    expect(getEditGridSize(2, 0)).toBe(6);
    expect(getEditGridSize(0, 74)).toBe(6);
    expect(getEditGridSize(0, 75)).toBe(7);
    expect(getEditGridSize(3, 0)).toBe(7);
  });

  it('rotates asymmetric shapes 90° clockwise and returns to original after 4 rotations', () => {
    const original = SHAPES.lShape;
    const r1 = rotateBlockShape(original);
    const r2 = rotateBlockShape(r1);
    const r3 = rotateBlockShape(r2);
    const r4 = rotateBlockShape(r3);

    expect(r1).not.toEqual(original);
    expect(r4).toEqual(original);

    const bar1 = rotateBlockShape(SHAPES.barH3);
    expect(bar1).toEqual([
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
    ]);
  });

  it('prevents out-of-bounds and overlapping placements across 2x2..5x5 boards', () => {
    for (const size of [2, 3, 4, 5] as ReadonlyArray<EditGridSize>) {
      const b1 = makeBlock('b1', SHAPES.square2, 40);
      const b2 = makeBlock('b2', SHAPES.barH2, 20);
      const grid0 = createEditGridState(size, [b1, b2]);

      // Out of bounds on bottom-right border
      expect(canPlaceBlock(grid0, b1, { row: size - 1, col: size - 1 })).toBe(false);
      expect(canPlaceBlock(grid0, b1, { row: -1, col: 0 })).toBe(false);

      const placed1 = placeBlockOnGrid(grid0, 'b1', { row: 0, col: 0 });
      expect(placed1.ok).toBe(true);
      if (!placed1.ok) return;

      // Overlap on (1, 1)
      const overlap = placeBlockOnGrid(placed1.grid, 'b2', { row: 1, col: 0 });
      expect(overlap.ok).toBe(false);
    }
  });

  it('places, rotates in tray, and removes blocks back to tray cleanly', () => {
    const b1 = makeBlock('bar', SHAPES.barH2, 20);
    let grid = createEditGridState(2, [b1]);

    const rot = rotateTrayBlockInGrid(grid, 'bar');
    expect(rot.ok).toBe(true);
    if (!rot.ok) return;
    grid = rot.grid;
    expect(grid.tray[0]?.rotation).toBe(90);

    const placed = placeBlockOnGrid(grid, 'bar', { row: 0, col: 1 });
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    expect(placed.grid.tray).toHaveLength(0);
    expect(placed.grid.placed).toHaveLength(1);

    const lifted = removeBlockFromGrid(placed.grid, 'bar');
    expect(lifted.ok).toBe(true);
    if (!lifted.ok) return;
    expect(lifted.grid.placed).toHaveLength(0);
    expect(lifted.grid.tray).toHaveLength(1);
    expect(lifted.grid.tray[0]?.id).toBe('bar');
  });

  it('computes +8% line bonus per completed row/col, +20% full-grid bonus and bookingPlaced flag', () => {
    const top = makeBlock('top', SHAPES.barH2, 20, 'booking');
    const bottomLeft = makeBlock('bl', SHAPES.single, 20);
    const bottomRight = makeBlock('br', SHAPES.single, 20);

    let grid = createEditGridState(2, [top, bottomLeft, bottomRight]);
    const step1 = placeBlockOnGrid(grid, 'top', { row: 0, col: 0 });
    expect(step1.ok).toBe(true);
    if (!step1.ok) return;
    grid = step1.grid;

    const partial = scoreEditGrid(grid);
    expect(partial.completedRows).toBe(1);
    expect(partial.completedCols).toBe(0);
    expect(partial.isFullGrid).toBe(false);
    expect(partial.lineBonusMultiplier).toBeCloseTo(1.08, 4);
    expect(partial.fullGridBonusMultiplier).toBe(1);
    expect(partial.bookingPlaced).toBe(true);

    const step2 = placeBlockOnGrid(grid, 'bl', { row: 1, col: 0 });
    const step3 = step2.ok ? placeBlockOnGrid(step2.grid, 'br', { row: 1, col: 1 }) : step2;
    expect(step3.ok).toBe(true);
    if (!step3.ok) return;

    const full = scoreEditGrid(step3.grid);
    expect(full.isFullGrid).toBe(true);
    expect(full.completedRows).toBe(2);
    expect(full.completedCols).toBe(2);
    expect(full.lineBonusMultiplier).toBeCloseTo(1.32, 4);
    expect(full.fullGridBonusMultiplier).toBeCloseTo(1.2, 4);
    expect(full.totalEditScore).toBeGreaterThan(partial.totalEditScore);
    expect(full.totalEditScore).toBeLessThanOrEqual(100);
  });

  it('autoPackBlocks never overlaps, never drops blocks, and prioritizes booking blocks across 150 random trays', () => {
    const rng = createRng(2026);
    const shapeList = Object.values(SHAPES);

    for (let trial = 0; trial < 150; trial += 1) {
      const size = rng.pick([2, 3, 4, 5] as const);
      const count = rng.int(2, 7);
      const blocks: EditBlock[] = [];

      // Include a booking block that is guaranteed to fit an empty board
      blocks.push(makeBlock(`bk-${trial}`, SHAPES.barH2, 0, 'booking'));
      for (let i = 0; i < count; i += 1) {
        blocks.push(makeBlock(`b-${trial}-${i}`, rng.pick(shapeList), rng.int(8, 50)));
      }

      const initial = createEditGridState(size, blocks);
      const packed = autoPackBlocks(initial);

      // Total block conservation
      const allIdsAfter = [
        ...packed.placed.map((p) => p.block.id),
        ...packed.tray.map((b) => b.id),
      ].sort();
      const allIdsBefore = blocks.map((b) => b.id).sort();
      expect(allIdsAfter).toEqual(allIdsBefore);

      // Booking block prioritized and placed
      expect(scoreEditGrid(packed).bookingPlaced).toBe(true);

      // Verify zero overlaps and in-bounds for every cell
      const seenCells = new Set<string>();
      for (const item of packed.placed) {
        for (const offset of item.block.shape) {
          const r = item.origin.row + offset.row;
          const c = item.origin.col + offset.col;
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThan(size);
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThan(size);
          const key = `${r},${c}`;
          expect(seenCells.has(key)).toBe(false);
          seenCells.add(key);
        }
      }

      const matrix = getOccupancyMatrix(packed);
      const flatNonNull = matrix.flat().filter((cell) => cell !== null);
      expect(flatNonNull).toHaveLength(seenCells.size);
    }
  });
});
