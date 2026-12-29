import type { GridCoordinate } from '@game-types/index';
import type { RoomConfig } from '@core/index';

export const ROOM_CELL_SIZE = 1.0;

/** Maps a 0..7 grid tile to centered 3D room world coordinates (y = 0). */
export function tileToWorld(
  tile: GridCoordinate,
  gridSize = 8,
): { readonly x: number; readonly z: number } {
  const half = (gridSize - 1) / 2;
  return {
    x: (tile.col - half) * ROOM_CELL_SIZE,
    z: (tile.row - half) * ROOM_CELL_SIZE,
  };
}

/** Converts centered 3D room world coordinates back to clamped 0..7 grid tile. */
export function worldToTile(x: number, z: number, gridSize = 8): GridCoordinate {
  const half = (gridSize - 1) / 2;
  const col = Math.max(0, Math.min(gridSize - 1, Math.round(x / ROOM_CELL_SIZE + half)));
  const row = Math.max(0, Math.min(gridSize - 1, Math.round(z / ROOM_CELL_SIZE + half)));
  return { row, col };
}

function keyOf(c: GridCoordinate): string {
  return `${c.row},${c.col}`;
}

/**
 * Builds an 8×8 walkability matrix where furniture anchor tiles are blocked,
 * while interactionTiles, door interactionTiles, and spawnTile always stay walkable.
 */
export function buildWalkableMatrix(room: RoomConfig): boolean[][] {
  const n = room.gridSize;
  const matrix: boolean[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => true),
  );

  for (const slot of room.slots) {
    if (
      slot.tile.row >= 0 &&
      slot.tile.row < n &&
      slot.tile.col >= 0 &&
      slot.tile.col < n
    ) {
      matrix[slot.tile.row]![slot.tile.col] = false;
    }
  }

  // Always guarantee spawn & interaction tiles remain walkable
  matrix[room.spawnTile.row]![room.spawnTile.col] = true;
  for (const slot of room.slots) {
    matrix[slot.interactionTile.row]![slot.interactionTile.col] = true;
  }
  for (const door of room.doors) {
    matrix[door.interactionTile.row]![door.interactionTile.col] = true;
  }

  return matrix;
}

/** Returns all walkable tiles in the room (used for idle strolls). */
export function getWalkableTiles(room: RoomConfig): ReadonlyArray<GridCoordinate> {
  const walkable = buildWalkableMatrix(room);
  const result: GridCoordinate[] = [];
  for (let row = 1; row < room.gridSize - 1; row += 1) {
    for (let col = 1; col < room.gridSize - 1; col += 1) {
      if (walkable[row]?.[col]) {
        result.push({ row, col });
      }
    }
  }
  return result.length > 0 ? result : [room.spawnTile];
}

/**
 * Deterministic A* pathfinder on the 8×8 room grid (4-way orthogonal movement).
 * Returns ordered waypoints excluding `start` and ending on `goal`.
 */
export function findPathAStar(
  room: RoomConfig,
  start: GridCoordinate,
  goal: GridCoordinate,
): ReadonlyArray<GridCoordinate> {
  if (start.row === goal.row && start.col === goal.col) return [];

  const n = room.gridSize;
  const walkable = buildWalkableMatrix(room);
  walkable[start.row]![start.col] = true;
  walkable[goal.row]![goal.col] = true;

  const startKey = keyOf(start);
  const goalKey = keyOf(goal);

  const open: GridCoordinate[] = [start];
  const cameFrom = new Map<string, GridCoordinate>();
  const gScore = new Map<string, number>([[startKey, 0]]);
  const fScore = new Map<string, number>([
    [startKey, Math.abs(start.row - goal.row) + Math.abs(start.col - goal.col)],
  ]);
  const closed = new Set<string>();

  const dirs: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (open.length > 0) {
    let bestIdx = 0;
    let bestF = fScore.get(keyOf(open[0]!)) ?? Infinity;
    for (let i = 1; i < open.length; i += 1) {
      const f = fScore.get(keyOf(open[i]!)) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const current = open.splice(bestIdx, 1)[0]!;
    const currentKey = keyOf(current);
    if (currentKey === goalKey) {
      const path: GridCoordinate[] = [];
      let cursor: GridCoordinate | undefined = current;
      while (cursor && keyOf(cursor) !== startKey) {
        path.unshift(cursor);
        cursor = cameFrom.get(keyOf(cursor));
      }
      return path;
    }

    closed.add(currentKey);
    const currentG = gScore.get(currentKey) ?? Infinity;

    for (const [dr, dc] of dirs) {
      const nr = current.row + dr;
      const nc = current.col + dc;
      if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
      if (!walkable[nr]?.[nc]) continue;

      const neighbor: GridCoordinate = { row: nr, col: nc };
      const nKey = keyOf(neighbor);
      if (closed.has(nKey)) continue;

      const tentativeG = currentG + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        const h = Math.abs(nr - goal.row) + Math.abs(nc - goal.col);
        fScore.set(nKey, tentativeG + h);
        if (!open.some((node) => node.row === nr && node.col === nc)) {
          open.push(neighbor);
        }
      }
    }
  }

  // Fallback direct step if completely boxed in
  return [goal];
}
