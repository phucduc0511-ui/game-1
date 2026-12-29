import type {
  AdjacencyBonusLog,
  AdjacencyRuleId,
  BlockRotation,
  BlockShape,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridSize,
  EditGridState,
  EquipmentTier,
  GridCoordinate,
  PlacedEditBlock,
  ProductionScope,
  SourceRole,
  Sprint2EditGridSize,
} from '@game-types/index';
import { BALANCE } from '../config';
import { clamp } from './stateHelpers';

/**
 * Sprint 2A Block-Edit board dimensions (`4×4` -> `7×7`) from computer tier and editing skill.
 */
export function getEditGridSize(
  computerTier: EquipmentTier,
  editingSkill: number,
): Sprint2EditGridSize {
  if (computerTier >= 3 || editingSkill >= 75) return 7;
  if (computerTier >= 2 || editingSkill >= 45) return 6;
  if (computerTier >= 1 || editingSkill >= 20) return 5;
  return 4;
}

/** Optional scope-aware board sizing (ambitious clips get +1 dimension up to 7×7). */
export function getEditGridSizeForScope(
  computerTier: EquipmentTier,
  editingSkill: number,
  scope: ProductionScope,
): Sprint2EditGridSize {
  const base = getEditGridSize(computerTier, editingSkill);
  if (scope === 'ambitious' && base < 7) {
    return (base + 1) as Sprint2EditGridSize;
  }
  return base;
}

/** Shifts a block shape so its minimum row & col are anchored at (0, 0) in canonical row-major order. */
export function normalizeBlockShape(shape: BlockShape): BlockShape {
  if (shape.length === 0) return [];
  const minRow = Math.min(...shape.map((c) => c.row));
  const minCol = Math.min(...shape.map((c) => c.col));
  const seen = new Set<string>();
  const normalized: GridCoordinate[] = [];
  for (const cell of shape) {
    const row = cell.row - minRow;
    const col = cell.col - minCol;
    const key = `${row},${col}`;
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push({ row, col });
    }
  }
  normalized.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
  return normalized;
}

/** Rotates a `BlockShape` 90° clockwise and normalizes its anchor back to (0, 0). */
export function rotateBlockShape(shape: BlockShape): BlockShape {
  if (shape.length === 0) return [];
  const normalized = normalizeBlockShape(shape);
  const maxRow = Math.max(...normalized.map((c) => c.row));
  const rotated = normalized.map((c) => ({
    row: c.col,
    col: maxRow - c.row,
  }));
  return normalizeBlockShape(rotated);
}

export function nextBlockRotation(rotation: BlockRotation): BlockRotation {
  switch (rotation) {
    case 0:
      return 90;
    case 90:
      return 180;
    case 180:
      return 270;
    case 270:
      return 0;
  }
}

export function rotateEditBlock(block: EditBlock): EditBlock {
  if (block.lockedRotation) return block;
  return {
    ...block,
    shape: rotateBlockShape(block.shape),
    rotation: nextBlockRotation(block.rotation),
  };
}

export function createEditGridState(
  size: EditGridSize,
  tray: ReadonlyArray<EditBlock>,
): EditGridState {
  return {
    size,
    tray: tray.map((b) => ({ ...b, shape: normalizeBlockShape(b.shape) })),
    placed: [],
  };
}

/** Builds a `size × size` matrix containing the occupying `block.id` or `null`. */
export function getOccupancyMatrix(
  grid: EditGridState,
): ReadonlyArray<ReadonlyArray<string | null>> {
  const matrix: Array<Array<string | null>> = Array.from({ length: grid.size }, () =>
    Array.from({ length: grid.size }, () => null),
  );
  for (const item of grid.placed) {
    for (const offset of item.block.shape) {
      const r = item.origin.row + offset.row;
      const c = item.origin.col + offset.col;
      if (r >= 0 && r < grid.size && c >= 0 && c < grid.size) {
        matrix[r]![c] = item.block.id;
      }
    }
  }
  return matrix;
}

/** True iff every cell of `block` placed at `origin` stays inside bounds and hits no occupied cell. */
export function canPlaceBlock(
  grid: EditGridState,
  block: EditBlock,
  origin: GridCoordinate,
): boolean {
  if (block.shape.length === 0) return false;
  if (!Number.isInteger(origin.row) || !Number.isInteger(origin.col)) return false;
  const occupancy = getOccupancyMatrix(grid);
  for (const offset of block.shape) {
    const r = origin.row + offset.row;
    const c = origin.col + offset.col;
    if (r < 0 || r >= grid.size || c < 0 || c >= grid.size) {
      return false;
    }
    if (occupancy[r]?.[c] !== null) {
      return false;
    }
  }
  return true;
}

export type GridEditOperationResult =
  | { readonly ok: true; readonly grid: EditGridState }
  | { readonly ok: false; readonly reason: string; readonly locked?: boolean };

/** Places a block from `grid.tray` onto `origin` if valid. */
export function placeBlockOnGrid(
  grid: EditGridState,
  blockId: string,
  origin: GridCoordinate,
): GridEditOperationResult {
  const blockIndex = grid.tray.findIndex((b) => b.id === blockId);
  if (blockIndex === -1) {
    return { ok: false, reason: `Không tìm thấy khối "${blockId}" trong khay.` };
  }
  const block = grid.tray[blockIndex]!;
  if (!canPlaceBlock(grid, block, origin)) {
    return { ok: false, reason: 'Vị trí đặt khối bị tràn biên hoặc đè lên khối khác.' };
  }
  const nextTray = grid.tray.filter((_, idx) => idx !== blockIndex);
  const placedEntry: PlacedEditBlock = { block, origin };
  return {
    ok: true,
    grid: {
      ...grid,
      tray: nextTray,
      placed: [...grid.placed, placedEntry],
    },
  };
}

/** Lifts an already-placed block off the board and returns it to `grid.tray`. */
export function removeBlockFromGrid(
  grid: EditGridState,
  blockId: string,
): GridEditOperationResult {
  const placedIndex = grid.placed.findIndex((p) => p.block.id === blockId);
  if (placedIndex === -1) {
    return { ok: false, reason: `Không tìm thấy khối "${blockId}" trên bảng dựng.` };
  }
  const removed = grid.placed[placedIndex]!;
  return {
    ok: true,
    grid: {
      ...grid,
      tray: [...grid.tray, removed.block],
      placed: grid.placed.filter((_, idx) => idx !== placedIndex),
    },
  };
}

/** Rotates a block currently sitting in `grid.tray` by 90° clockwise unless `lockedRotation` is set. */
export function rotateTrayBlockInGrid(
  grid: EditGridState,
  blockId: string,
): GridEditOperationResult {
  const blockIndex = grid.tray.findIndex((b) => b.id === blockId);
  if (blockIndex === -1) {
    return { ok: false, reason: `Không tìm thấy khối "${blockId}" trong khay để xoay.` };
  }
  const block = grid.tray[blockIndex]!;
  if (block.lockedRotation) {
    return {
      ok: false,
      locked: true,
      reason: `Khối "${block.label}" bị khóa xoay (🔒) và không thể xoay 90°.`,
    };
  }
  const nextTray = grid.tray.map((b, idx) => (idx === blockIndex ? rotateEditBlock(b) : b));
  return {
    ok: true,
    grid: {
      ...grid,
      tray: nextTray,
    },
  };
}

/** Infers a canonical `SourceRole` for legacy blocks that do not explicitly set `role`. */
export function resolveBlockRole(block: EditBlock): SourceRole {
  if (block.role) return block.role;
  if (block.category === 'booking') return 'booking';
  if (block.category === 'music') return 'audio';
  if (block.category === 'effect') return 'broll';
  return 'aroll';
}

interface AdjacencyPairEvaluation {
  readonly ruleId: AdjacencyRuleId;
  readonly label: string;
  readonly scoreDelta: number;
  readonly viralBonus?: number;
  readonly isPenalty?: boolean;
}

function evaluateRolePair(roleA: SourceRole, roleB: SourceRole): AdjacencyPairEvaluation | null {
  const pair = [roleA, roleB].sort().join('+');
  switch (pair) {
    case 'audio+hook':
      return {
        ruleId: 'audio_aroll_synergy',
        label: 'Audio chạm Hook: Giữ chân người xem cực mạnh',
        scoreDelta: 8,
      };
    case 'aroll+audio':
      return {
        ruleId: 'audio_aroll_synergy',
        label: 'Audio chạm A-Roll: Âm thanh chỉn chu',
        scoreDelta: 6,
      };
    case 'aroll+hook':
      return {
        ruleId: 'hook_aroll_synergy',
        label: 'Hook chạm A-Roll: Mở đầu cuốn hút',
        scoreDelta: 7,
      };
    case 'aroll+broll':
      return {
        ruleId: 'aroll_broll_synergy',
        label: 'B-Roll chạm A-Roll: Nhịp dựng mượt mà',
        scoreDelta: 6,
      };
    case 'broll+outdoor':
      return {
        ruleId: 'outdoor_broll_cinematic',
        label: 'B-Roll chạm Ngoại cảnh: Hình ảnh chỉn chu, điện ảnh',
        scoreDelta: 8,
      };
    case 'audio+outdoor':
      return {
        ruleId: 'audio_aroll_synergy',
        label: 'Thuyết minh chạm Ngoại cảnh: Phóng sự sống động',
        scoreDelta: 7,
      };
    case 'drama+hook':
      return {
        ruleId: 'drama_hook_viral',
        label: 'Drama chạm Hook: Bùng nổ Viral! (+View, +rủi ro Stress)',
        scoreDelta: 6,
        viralBonus: 0.14,
      };
    case 'booking+drama':
      return {
        ruleId: 'booking_drama_penalty',
        label: 'Drama chạm Quảng cáo: Nhãn hàng phật ý! (-Uy tín & hiệu quả QC)',
        scoreDelta: -12,
        isPenalty: true,
      };
    case 'booking+hook':
      return {
        ruleId: 'booking_hook_penalty',
        label: 'Quảng cáo chạm Hook: Người xem dễ lướt qua',
        scoreDelta: -7,
        isPenalty: true,
      };
    case 'aroll+booking':
      return {
        ruleId: 'booking_aroll_safe',
        label: 'Quảng cáo lồng trong A-Roll: Tự nhiên & an toàn',
        scoreDelta: 4,
      };
    default:
      return null;
  }
}

/**
 * Evaluates orthogonal adjacency interactions between all distinct pairs of placed blocks.
 */
export function evaluateAdjacencyBonuses(grid: EditGridState): {
  readonly adjacencyScoreDelta: number;
  readonly adjacencyLogs: ReadonlyArray<AdjacencyBonusLog>;
  readonly hasDramaBookingConflict: boolean;
  readonly hasDramaHookCombo: boolean;
  readonly totalViralBonus: number;
} {
  if (grid.placed.length < 2) {
    return {
      adjacencyScoreDelta: 0,
      adjacencyLogs: [],
      hasDramaBookingConflict: false,
      hasDramaHookCombo: false,
      totalViralBonus: 0,
    };
  }

  const occupancy = getOccupancyMatrix(grid);
  const blockById = new Map<string, EditBlock>(grid.placed.map((p) => [p.block.id, p.block]));
  const seenPairs = new Set<string>();
  const logs: AdjacencyBonusLog[] = [];
  let scoreDelta = 0;
  let totalViralBonus = 0;
  let hasDramaBookingConflict = false;
  let hasDramaHookCombo = false;

  const dirs = [
    [0, 1],
    [1, 0],
  ] as const;

  for (let r = 0; r < grid.size; r += 1) {
    for (let c = 0; c < grid.size; c += 1) {
      const idA = occupancy[r]?.[c];
      if (!idA) continue;
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= grid.size || nc >= grid.size) continue;
        const idB = occupancy[nr]?.[nc];
        if (!idB || idB === idA) continue;

        const [firstId, secondId] = idA < idB ? [idA, idB] : [idB, idA];
        const pairKey = `${firstId}::${secondId}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const blockA = blockById.get(firstId);
        const blockB = blockById.get(secondId);
        if (!blockA || !blockB) continue;

        const roleA = resolveBlockRole(blockA);
        const roleB = resolveBlockRole(blockB);
        const pairSorted = [roleA, roleB].sort().join('+');
        if (pairSorted === 'booking+drama') hasDramaBookingConflict = true;
        if (pairSorted === 'drama+hook') hasDramaHookCombo = true;

        const evaluation = evaluateRolePair(roleA, roleB);
        if (!evaluation) continue;

        scoreDelta += evaluation.scoreDelta;
        if (evaluation.viralBonus) totalViralBonus += evaluation.viralBonus;
        logs.push({
          ruleId: evaluation.ruleId,
          blockAId: firstId,
          blockBId: secondId,
          label: evaluation.label,
          scoreDelta: evaluation.scoreDelta,
          ...(evaluation.viralBonus ? { viralBonus: evaluation.viralBonus } : {}),
          ...(evaluation.isPenalty ? { isPenalty: true } : {}),
        });
      }
    }
  }

  return {
    adjacencyScoreDelta: scoreDelta,
    adjacencyLogs: logs,
    hasDramaBookingConflict,
    hasDramaHookCombo,
    totalViralBonus,
  };
}

/**
 * Evaluates a Block-Edit grid (`4×4..7×7`, plus legacy `2×2..3×3`):
 * - `+8%` per completed row or column
 * - `×1.20` (`+20%`) when 100% of cells are filled
 * - Adds Sprint 2A orthogonal `adjacencyScoreDelta` & `adjacencyLogs`
 */
export function scoreEditGrid(grid: EditGridState): EditGridScoreBreakdown {
  const totalCells = grid.size * grid.size;
  const occupancy = getOccupancyMatrix(grid);

  let occupiedCells = 0;
  let completedRows = 0;
  let completedCols = 0;

  for (let r = 0; r < grid.size; r += 1) {
    let rowFull = true;
    for (let c = 0; c < grid.size; c += 1) {
      if (occupancy[r]?.[c] !== null) {
        occupiedCells += 1;
      } else {
        rowFull = false;
      }
    }
    if (rowFull) completedRows += 1;
  }

  for (let c = 0; c < grid.size; c += 1) {
    let colFull = true;
    for (let r = 0; r < grid.size; r += 1) {
      if (occupancy[r]?.[c] === null) {
        colFull = false;
        break;
      }
    }
    if (colFull) completedCols += 1;
  }

  const baseBlockScore = grid.placed.reduce((sum, item) => sum + item.block.baseScore, 0);
  const isFullGrid = totalCells > 0 && occupiedCells === totalCells;
  const fillRatio = totalCells > 0 ? occupiedCells / totalCells : 0;
  const lineBonusMultiplier = Number(
    (1 + BALANCE.edit.lineBonusPerLine * (completedRows + completedCols)).toFixed(4),
  );
  const fullGridBonusMultiplier = isFullGrid ? BALANCE.edit.fullGridBonus : 1;
  const bookingPlaced = grid.placed.some((p) => p.block.category === 'booking');

  if (occupiedCells === 0) {
    return {
      baseBlockScore: 0,
      completedRows: 0,
      completedCols: 0,
      isFullGrid: false,
      occupiedCells: 0,
      totalCells,
      fillRatio: 0,
      lineBonusMultiplier: 1,
      fullGridBonusMultiplier: 1,
      totalEditScore: 0,
      bookingPlaced: false,
      adjacencyScoreDelta: 0,
      adjacencyLogs: [],
    };
  }

  const adjacency = evaluateAdjacencyBonuses(grid);
  const avgScorePerCell = baseBlockScore / occupiedCells;
  const normalizedQuality = Math.min(1, avgScorePerCell / BALANCE.edit.referenceScorePerCell);
  const rawScore =
    fillRatio * BALANCE.edit.fillWeight + normalizedQuality * BALANCE.edit.qualityWeight;
  const totalEditScore = clamp(
    Math.round(
      rawScore * lineBonusMultiplier * fullGridBonusMultiplier + adjacency.adjacencyScoreDelta,
    ),
    0,
    100,
  );

  return {
    baseBlockScore,
    completedRows,
    completedCols,
    isFullGrid,
    occupiedCells,
    totalCells,
    fillRatio,
    lineBonusMultiplier,
    fullGridBonusMultiplier,
    totalEditScore,
    bookingPlaced,
    adjacencyScoreDelta: adjacency.adjacencyScoreDelta,
    adjacencyLogs: adjacency.adjacencyLogs,
  };
}

interface PreparedRotation {
  readonly block: EditBlock;
  readonly maxRow: number;
  readonly maxCol: number;
}

function getUniqueRotations(original: EditBlock): ReadonlyArray<PreparedRotation> {
  const result: PreparedRotation[] = [];
  const seenKeys = new Set<string>();
  let cur: EditBlock = { ...original, shape: normalizeBlockShape(original.shape) };
  const maxRotations = original.lockedRotation ? 1 : 4;

  for (let rot = 0; rot < maxRotations; rot += 1) {
    const key = cur.shape.map((c) => `${c.row}:${c.col}`).join('|');
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      let maxRow = 0;
      let maxCol = 0;
      for (const c of cur.shape) {
        if (c.row > maxRow) maxRow = c.row;
        if (c.col > maxCol) maxCol = c.col;
      }
      result.push({ block: cur, maxRow, maxCol });
    }
    if (!original.lockedRotation) {
      cur = rotateEditBlock(cur);
    }
  }
  return result;
}

function packWithOrder(size: EditGridSize, orderedBlocks: ReadonlyArray<EditBlock>): EditGridState {
  const placed: PlacedEditBlock[] = [];
  const leftover: EditBlock[] = [];
  const totalCells = size * size;

  const occupancy: Array<Array<string | null>> = Array.from({ length: size }, () =>
    new Array<string | null>(size).fill(null),
  );
  const roleById = new Map<string, SourceRole>();
  const rowCounts = new Array<number>(size).fill(0);
  const colCounts = new Array<number>(size).fill(0);
  let occupiedCount = 0;

  for (const originalBlock of orderedBlocks) {
    if (occupiedCount + originalBlock.shape.length > totalCells) {
      leftover.push(originalBlock);
      continue;
    }

    const candidateRole = resolveBlockRole(originalBlock);
    const rotations = getUniqueRotations(originalBlock);
    let bestPlacement: { block: EditBlock; origin: GridCoordinate; heuristic: number } | null = null;

    for (const { block: candidate, maxRow, maxCol } of rotations) {
      const rowLimit = size - 1 - maxRow;
      const colLimit = size - 1 - maxCol;
      for (let row = 0; row <= rowLimit; row += 1) {
        for (let col = 0; col <= colLimit; col += 1) {
          let fits = true;
          for (const offset of candidate.shape) {
            if (occupancy[row + offset.row]![col + offset.col] !== null) {
              fits = false;
              break;
            }
          }
          if (!fits) continue;

          const rowAdds = new Array<number>(size).fill(0);
          const colAdds = new Array<number>(size).fill(0);
          const touchedNeighbors = new Set<string>();
          let contacts = 0;
          for (const offset of candidate.shape) {
            const r = row + offset.row;
            const c = col + offset.col;
            rowAdds[r] = rowAdds[r]! + 1;
            colAdds[c] = colAdds[c]! + 1;

            const neighbors = [
              r > 0 ? occupancy[r - 1]![c] : 'WALL',
              r + 1 < size ? occupancy[r + 1]![c] : 'WALL',
              c > 0 ? occupancy[r]![c - 1] : 'WALL',
              c + 1 < size ? occupancy[r]![c + 1] : 'WALL',
            ];
            for (const nb of neighbors) {
              if (nb !== null && nb !== undefined) {
                contacts += 1;
                if (nb !== 'WALL') touchedNeighbors.add(nb);
              }
            }
          }

          let adjacencyHeuristic = 0;
          for (const nbId of touchedNeighbors) {
            const nbRole = roleById.get(nbId);
            if (!nbRole) continue;
            const ev = evaluateRolePair(candidateRole, nbRole);
            if (ev) adjacencyHeuristic += ev.scoreDelta * 15;
          }

          let newLines = 0;
          for (let i = 0; i < size; i += 1) {
            if (rowAdds[i]! > 0 && rowCounts[i]! + rowAdds[i]! === size) newLines += 1;
            if (colAdds[i]! > 0 && colCounts[i]! + colAdds[i]! === size) newLines += 1;
          }

          const willFillAll = occupiedCount + candidate.shape.length === totalCells;
          const heuristic =
            (willFillAll ? 1_000 : 0) +
            newLines * 120 +
            adjacencyHeuristic +
            contacts * 12 -
            (row * 2 + col);
          if (!bestPlacement || heuristic > bestPlacement.heuristic) {
            bestPlacement = { block: candidate, origin: { row, col }, heuristic };
          }
        }
      }
    }

    if (bestPlacement) {
      placed.push({ block: bestPlacement.block, origin: bestPlacement.origin });
      roleById.set(bestPlacement.block.id, candidateRole);
      for (const offset of bestPlacement.block.shape) {
        const r = bestPlacement.origin.row + offset.row;
        const c = bestPlacement.origin.col + offset.col;
        occupancy[r]![c] = bestPlacement.block.id;
        rowCounts[r] = rowCounts[r]! + 1;
        colCounts[c] = colCounts[c]! + 1;
        occupiedCount += 1;
      }
    } else {
      leftover.push(originalBlock);
    }
  }

  return {
    size,
    tray: leftover,
    placed,
  };
}

/**
 * Deterministically packs available blocks onto boards up to `7×7` without overlap,
 * respecting `lockedRotation`, prioritizing booking blocks, and favoring positive adjacency combos.
 */
export function autoPackBlocks(
  grid: EditGridState,
  options: { readonly prioritizeBooking?: boolean } = {},
): EditGridState {
  const prioritizeBooking = options.prioritizeBooking ?? true;
  const allBlocks: EditBlock[] = [...grid.placed.map((p) => p.block), ...grid.tray];
  if (allBlocks.length === 0) return grid;

  const bookingRank = (b: EditBlock): number =>
    prioritizeBooking && b.category === 'booking' ? 0 : 1;

  const areaFirst = [...allBlocks].sort((a, b) => {
    const rankDiff = bookingRank(a) - bookingRank(b);
    if (rankDiff !== 0) return rankDiff;
    if (b.shape.length !== a.shape.length) return b.shape.length - a.shape.length;
    return b.baseScore - a.baseScore;
  });

  const densityFirst = [...allBlocks].sort((a, b) => {
    const rankDiff = bookingRank(a) - bookingRank(b);
    if (rankDiff !== 0) return rankDiff;
    const densityA = a.baseScore / Math.max(1, a.shape.length);
    const densityB = b.baseScore / Math.max(1, b.shape.length);
    if (densityB !== densityA) return densityB - densityA;
    return b.shape.length - a.shape.length;
  });

  const candidateA = packWithOrder(grid.size, areaFirst);
  const candidateB = packWithOrder(grid.size, densityFirst);

  const scoreA = scoreEditGrid(candidateA);
  const scoreB = scoreEditGrid(candidateB);
  const valueA = (scoreA.bookingPlaced && prioritizeBooking ? 10_000 : 0) + scoreA.totalEditScore;
  const valueB = (scoreB.bookingPlaced && prioritizeBooking ? 10_000 : 0) + scoreB.totalEditScore;

  return valueB > valueA ? candidateB : candidateA;
}
