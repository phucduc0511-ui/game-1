import { useEffect, useMemo, useState } from 'react';
import { evaluateAdjacencyBonuses } from '@core/index';
import type {
  ActiveProductionSession,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridState,
  GameAction,
  GridCoordinate,
  SourceRole,
} from '@game-types/index';
import {
  BLOCK_META_BY_CATEGORY,
  BlockTileGraphic,
  PadlockIcon,
  SOURCE_ROLE_META,
} from '@ui/components/SimsIcon';

interface EditGridMiniGameProps {
  readonly session: ActiveProductionSession;
  readonly scoreGrid: (grid: EditGridState) => EditGridScoreBreakdown;
  readonly canPlaceBlock: (
    grid: EditGridState,
    block: EditBlock,
    origin: GridCoordinate,
  ) => boolean;
  readonly onDispatch: (action: GameAction) => void;
}

function getEffectiveBlockRole(block: EditBlock): SourceRole {
  if (block.role) return block.role;
  if (block.category === 'booking') return 'booking';
  if (block.category === 'music') return 'audio';
  if (block.category === 'effect') return 'broll';
  return 'aroll';
}

export function EditGridMiniGame({
  session,
  scoreGrid,
  canPlaceBlock,
  onDispatch,
}: EditGridMiniGameProps) {
  const grid = session.editGrid;
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    grid?.tray[0]?.id ?? null,
  );
  const [previewOrigin, setPreviewOrigin] = useState<GridCoordinate | null>(null);

  useEffect(() => {
    if (!grid) return;
    if (!selectedBlockId || !grid.tray.some((b) => b.id === selectedBlockId)) {
      setSelectedBlockId(grid.tray[0]?.id ?? null);
    }
  }, [grid, selectedBlockId]);

  const selectedBlock = grid?.tray.find((b) => b.id === selectedBlockId) ?? null;
  const breakdown = useMemo(() => (grid ? scoreGrid(grid) : null), [grid, scoreGrid]);
  const adjacency = useMemo(
    () =>
      grid
        ? evaluateAdjacencyBonuses(grid)
        : {
            adjacencyScoreDelta: 0,
            adjacencyLogs: [],
            hasDramaBookingConflict: false,
            hasDramaHookCombo: false,
            totalViralBonus: 0,
          },
    [grid],
  );

  // Map occupied cells -> block, anchor cells, completed lines, and adjacency status
  const {
    cellMap,
    anchorCellByBlockId,
    fullRows,
    fullCols,
    comboBlockIds,
    conflictBlockIds,
  } = useMemo(() => {
    const map = new Map<string, EditBlock>();
    const anchors = new Map<string, string>();
    const rSet = new Set<number>();
    const cSet = new Set<number>();
    const combos = new Set<string>();
    const conflicts = new Set<string>();

    if (!grid) {
      return {
        cellMap: map,
        anchorCellByBlockId: anchors,
        fullRows: rSet,
        fullCols: cSet,
        comboBlockIds: combos,
        conflictBlockIds: conflicts,
      };
    }

    for (const item of grid.placed) {
      const firstOff = item.block.shape[0];
      if (firstOff) {
        anchors.set(
          item.block.id,
          `${item.origin.row + firstOff.row},${item.origin.col + firstOff.col}`,
        );
      }
      for (const off of item.block.shape) {
        map.set(`${item.origin.row + off.row},${item.origin.col + off.col}`, item.block);
      }
    }

    for (let r = 0; r < grid.size; r += 1) {
      let ok = true;
      for (let c = 0; c < grid.size; c += 1) {
        if (!map.has(`${r},${c}`)) ok = false;
      }
      if (ok) rSet.add(r);
    }
    for (let c = 0; c < grid.size; c += 1) {
      let ok = true;
      for (let r = 0; r < grid.size; r += 1) {
        if (!map.has(`${r},${c}`)) ok = false;
      }
      if (ok) cSet.add(c);
    }

    for (const log of adjacency.adjacencyLogs) {
      if (log.isPenalty || log.scoreDelta < 0) {
        conflicts.add(log.blockAId);
        conflicts.add(log.blockBId);
      } else {
        combos.add(log.blockAId);
        combos.add(log.blockBId);
      }
    }

    return {
      cellMap: map,
      anchorCellByBlockId: anchors,
      fullRows: rSet,
      fullCols: cSet,
      comboBlockIds: combos,
      conflictBlockIds: conflicts,
    };
  }, [adjacency.adjacencyLogs, grid]);

  // Ghost preview coordinates
  const ghostInfo = useMemo(() => {
    if (!grid || !selectedBlock || !previewOrigin) return null;
    const valid = canPlaceBlock(grid, selectedBlock, previewOrigin);
    const coords = new Set<string>();
    for (const off of selectedBlock.shape) {
      coords.add(`${previewOrigin.row + off.row},${previewOrigin.col + off.col}`);
    }
    return { valid, coords };
  }, [canPlaceBlock, grid, previewOrigin, selectedBlock]);

  if (!grid || !breakdown) return null;

  const handleCellClick = (row: number, col: number) => {
    const existing = cellMap.get(`${row},${col}`);
    if (existing) {
      onDispatch({ type: 'REMOVE_EDIT_BLOCK', payload: { blockId: existing.id } });
      return;
    }
    if (selectedBlock) {
      onDispatch({
        type: 'PLACE_EDIT_BLOCK',
        payload: { blockId: selectedBlock.id, origin: { row, col } },
      });
      setPreviewOrigin(null);
    }
  };

  // Support 1-finger touch drag across board cells to preview & drop cleanly
  const handleTouchMoveOnBoard = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!selectedBlock) return;
    const touch = e.touches[0];
    if (!touch) return;
    const target = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null;
    const cellEl = target?.closest<HTMLElement>('[data-grid-row][data-grid-col]');
    if (!cellEl) return;
    const r = Number(cellEl.dataset.gridRow);
    const c = Number(cellEl.dataset.gridCol);
    if (Number.isInteger(r) && Number.isInteger(c)) {
      setPreviewOrigin({ row: r, col: c });
    }
  };

  const handleTouchEndOnBoard = () => {
    if (!selectedBlock || !previewOrigin) return;
    if (canPlaceBlock(grid, selectedBlock, previewOrigin)) {
      onDispatch({
        type: 'PLACE_EDIT_BLOCK',
        payload: { blockId: selectedBlock.id, origin: previewOrigin },
      });
    }
    setPreviewOrigin(null);
  };

  const lineBonusPct = Math.round((breakdown.lineBonusMultiplier - 1) * 100);
  const isCompactGrid = grid.size >= 6;
  const boardMaxWidthClass = grid.size >= 6 ? 'max-w-[344px]' : 'max-w-[292px]';
  const gridGapClass = grid.size >= 6 ? 'gap-1' : 'gap-1.5';
  const cellRadiusClass =
    grid.size >= 7 ? 'rounded-md' : grid.size === 6 ? 'rounded-lg' : 'rounded-xl';
  const isSelectedLocked = Boolean(selectedBlock?.lockedRotation);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/60 p-2 backdrop-blur-xs">
      <div className="sims-panel animate-sheet-up flex max-h-[95dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] bg-[#F4F7FA] px-3.5 py-2.5">
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D72C8]">
              Pha Dựng Block-Edit ({grid.size}×{grid.size})
            </span>
            <h2 className="truncate text-sm font-extrabold text-[#1A2B3C]">
              Xếp Khối &amp; Kề Cạnh · Nền {session.filmingScore ?? 70}/100
            </h2>
          </div>

          <div className="shrink-0 rounded-xl border border-[#CFE0F0] bg-white px-2.5 py-1 text-right">
            <div className="text-[9px] font-bold text-[#5A6E82]">Điểm Dựng</div>
            <div className="text-sm font-extrabold text-[#2B8A32]">{breakdown.totalEditScore}đ</div>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
          {/* Bonus Badges Strip */}
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px]">
            <div className="flex flex-wrap gap-1">
              <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 font-bold text-[#475569]">
                Lấp {breakdown.occupiedCells}/{breakdown.totalCells} ô
              </span>
              {lineBonusPct > 0 && (
                <span className="rounded-full bg-[#E9F8EA] px-2 py-0.5 font-extrabold text-[#287D2F]">
                  ✦ Kín hàng +{lineBonusPct}%
                </span>
              )}
              {breakdown.isFullGrid && (
                <span className="rounded-full bg-[#FFF3DF] px-2 py-0.5 font-extrabold text-[#A65F18]">
                  🌟 100% (+20%)
                </span>
              )}
              {adjacency.adjacencyScoreDelta !== 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 font-extrabold ${
                    adjacency.adjacencyScoreDelta > 0
                      ? 'bg-[#E9F8EA] text-[#267A2D]'
                      : 'bg-[#FDF1ED] text-[#9C3F25]'
                  }`}
                >
                  Kề cạnh {adjacency.adjacencyScoreDelta > 0 ? '+' : ''}
                  {adjacency.adjacencyScoreDelta}đ
                </span>
              )}
              {adjacency.totalViralBonus > 0 && (
                <span className="rounded-full bg-[#FCF5EC] px-2 py-0.5 font-extrabold text-[#A66E38]">
                  🔥 +{Math.round(adjacency.totalViralBonus * 100)}% Viral
                </span>
              )}
            </div>

            {session.draft.bookingOfferId && (
              <span
                className={`rounded-full px-2 py-0.5 font-extrabold ${
                  breakdown.bookingPlaced
                    ? 'bg-[#E9F8EA] text-[#287D2F]'
                    : 'bg-[#FCEEE9] text-[#B04324]'
                }`}
              >
                {breakdown.bookingPlaced ? '💼 Giữ QC' : '💼 Chưa đặt QC'}
              </span>
            )}
          </div>

          {/* Drama + Booking Conflict Red Alert */}
          {adjacency.hasDramaBookingConflict && (
            <div className="rounded-xl border-2 border-[#C95B3C] bg-[#FDF1ED] px-3 py-1.5 text-[11px] font-extrabold text-[#9C3F25]">
              ⚠️ CẢNH BÁO: Khối Drama đang chạm Quảng cáo! Hãy tách ra để tránh bị nhãn hàng phạt
              (-12đ &amp; giảm uy tín/tiền Booking).
            </div>
          )}

          {/* Responsive Square Block-Edit Board (4x4 -> 7x7) */}
          <div
            className={`mx-auto w-full ${boardMaxWidthClass} rounded-2xl border-2 border-[#C8D7E6] bg-[#EBF1F7] p-2 shadow-inner`}
          >
            <div
              className={`grid ${gridGapClass} touch-none`}
              style={{ gridTemplateColumns: `repeat(${grid.size}, minmax(0, 1fr))` }}
              onMouseLeave={() => setPreviewOrigin(null)}
              onTouchMove={handleTouchMoveOnBoard}
              onTouchEnd={handleTouchEndOnBoard}
            >
              {Array.from({ length: grid.size * grid.size }).map((_, idx) => {
                const row = Math.floor(idx / grid.size);
                const col = idx % grid.size;
                const key = `${row},${col}`;
                const placedBlock = cellMap.get(key);
                const inCompletedLine = fullRows.has(row) || fullCols.has(col);
                const inGhost = ghostInfo?.coords.has(key) ?? false;
                const isAnchor = placedBlock
                  ? anchorCellByBlockId.get(placedBlock.id) === key
                  : false;
                const blockRole = placedBlock ? getEffectiveBlockRole(placedBlock) : undefined;
                const hasConflict = placedBlock ? conflictBlockIds.has(placedBlock.id) : false;
                const hasCombo = placedBlock
                  ? !hasConflict && comboBlockIds.has(placedBlock.id)
                  : false;

                return (
                  <button
                    key={key}
                    type="button"
                    id={`edit-cell-${row}-${col}`}
                    data-grid-row={row}
                    data-grid-col={col}
                    onMouseEnter={() => setPreviewOrigin({ row, col })}
                    onClick={() => handleCellClick(row, col)}
                    className={`relative aspect-square w-full overflow-hidden ${cellRadiusClass} border transition ${
                      placedBlock
                        ? 'border-transparent bg-white shadow-xs active:scale-95'
                        : inGhost
                          ? ghostInfo?.valid
                            ? 'border-2 border-dashed border-[#46B94E] bg-[#46B94E]/25'
                            : 'border-2 border-dashed border-[#C95B3C] bg-[#C95B3C]/20'
                          : 'border-[#CFDCE9] bg-white/85 hover:border-[#1D72C8]'
                    } ${hasConflict ? 'grid-cell-conflict' : hasCombo ? 'grid-cell-combo' : ''} ${
                      inCompletedLine && placedBlock && !hasConflict ? 'grid-cell-completed' : ''
                    }`}
                    title={
                      placedBlock
                        ? `${placedBlock.label} (Chạm để nhấc ra)`
                        : 'Chạm để đặt khối đang chọn'
                    }
                  >
                    {placedBlock && (
                      <>
                        <BlockTileGraphic
                          category={placedBlock.category}
                          role={blockRole}
                          className="h-full w-full p-[1px]"
                        />

                        {/* Anchor badges: Role code + Lock + Combo/Conflict indicator */}
                        {isAnchor && blockRole && (
                          <span
                            className={`pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-white/92 font-extrabold leading-none text-[#1A2B3C] ${
                              isCompactGrid ? 'px-0.5 py-[1px] text-[7px]' : 'px-1 py-0.5 text-[8px]'
                            }`}
                          >
                            {SOURCE_ROLE_META[blockRole].shortCode}
                          </span>
                        )}

                        {isAnchor && placedBlock.lockedRotation && (
                          <span
                            className="pointer-events-none absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#FCF5EC] shadow-xs"
                            title="Khối bị khóa xoay"
                          >
                            <PadlockIcon className="h-2.5 w-2.5" />
                          </span>
                        )}

                        {isAnchor && hasConflict && (
                          <span
                            className={`pointer-events-none absolute left-0.5 top-0.5 rounded bg-[#C95B3C] font-extrabold leading-none text-white ${
                              isCompactGrid ? 'px-0.5 py-[1px] text-[6.5px]' : 'px-1 py-0.5 text-[7.5px]'
                            }`}
                          >
                            ⚠️Phạt
                          </span>
                        )}

                        {isAnchor && hasCombo && (
                          <span
                            className={`pointer-events-none absolute left-0.5 top-0.5 rounded bg-[#46B94E] font-extrabold leading-none text-white ${
                              isCompactGrid ? 'px-0.5 py-[1px] text-[6.5px]' : 'px-1 py-0.5 text-[7.5px]'
                            }`}
                          >
                            +Combo
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Adjacency Score Breakdown Panel */}
          <div className="sims-panel-soft p-2.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[#1A2B3C]">
                🔗 Tổng Hợp Kề Cạnh ({adjacency.adjacencyLogs.length})
              </span>
              <span
                className={
                  adjacency.adjacencyScoreDelta > 0
                    ? 'text-[#267A2D]'
                    : adjacency.adjacencyScoreDelta < 0
                      ? 'text-[#C95B3C]'
                      : 'text-[#5A6E82]'
                }
              >
                {adjacency.adjacencyScoreDelta >= 0 ? '+' : ''}
                {adjacency.adjacencyScoreDelta}đ
              </span>
            </div>

            {adjacency.adjacencyLogs.length === 0 ? (
              <p className="mt-1 text-[10px] font-medium leading-snug text-[#5A6E82]">
                Đặt cạnh nhau để kích hoạt Combo: <strong>Hook + A-Roll</strong>,{' '}
                <strong>A-Roll + B-Roll/Audio</strong>, <strong>B-Roll + Ngoại cảnh</strong>,{' '}
                <strong>Drama + Hook (+Viral)</strong>. Tránh <strong>Booking</strong> chạm{' '}
                <strong>Drama/Hook</strong>!
              </p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {adjacency.adjacencyLogs.map((log, idx) => {
                  const isNeg = Boolean(log.isPenalty) || log.scoreDelta < 0;
                  return (
                    <li
                      key={`${log.blockAId}-${log.blockBId}-${idx}`}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[10.5px] font-bold ${
                        isNeg
                          ? 'border-[#E6B3A5] bg-[#FDF1ED] text-[#9C3F25]'
                          : 'border-[#BFE4C3] bg-[#EDF9EE] text-[#247A2B]'
                      }`}
                    >
                      <span className="min-w-0 flex-1 leading-tight">
                        {isNeg ? '⚠️ ' : '✨ '}
                        {log.label}
                      </span>
                      <span className="shrink-0 font-extrabold">
                        {log.scoreDelta > 0 ? `+${log.scoreDelta}đ` : `${log.scoreDelta}đ`}
                        {log.viralBonus ? ` · +${Math.round(log.viralBonus * 100)}%V` : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Controls: Rotate 90 (respecting lockedRotation) & Auto Pack */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="btn-rotate-block"
              disabled={!selectedBlock || isSelectedLocked}
              onClick={() => {
                if (selectedBlock && !selectedBlock.lockedRotation) {
                  onDispatch({
                    type: 'ROTATE_TRAY_BLOCK',
                    payload: { blockId: selectedBlock.id },
                  });
                }
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold ${
                isSelectedLocked
                  ? 'border border-[#E2BA91] bg-[#FCF5EC] text-[#9A5B1A] cursor-not-allowed'
                  : 'sims-btn-ghost text-[#1D72C8]'
              }`}
            >
              {isSelectedLocked ? (
                <>
                  <PadlockIcon className="h-3.5 w-3.5" />
                  <span>Khối khóa xoay</span>
                </>
              ) : (
                <span>↻ Xoay Khối 90°</span>
              )}
            </button>
            <button
              type="button"
              id="btn-auto-pack-grid"
              onClick={() => onDispatch({ type: 'AUTO_PACK_EDIT_GRID' })}
              className="sims-btn-blue rounded-xl py-2 text-xs font-extrabold"
            >
              ⚡ Tự Xếp (Auto)
            </button>
          </div>

          {/* Unplaced Block Tray */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-extrabold text-[#1A2B3C]">
                Khay Khối Chưa Đặt ({grid.tray.length})
              </span>
              <span className="text-[10px] font-semibold text-[#5A6E82]">
                Chạm khối → Chạm/kéo lên bảng
              </span>
            </div>

            {grid.tray.length === 0 ? (
              <div className="rounded-xl border border-[#CBE8CE] bg-[#EFFAF0] py-3 text-center text-xs font-bold text-[#297E30]">
                ✓ Tất cả các khối đã được xếp lên bảng!
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {grid.tray.map((block) => {
                  const isSelected = block.id === selectedBlock?.id;
                  const role = getEffectiveBlockRole(block);
                  const roleMeta = SOURCE_ROLE_META[role];
                  const catMeta = BLOCK_META_BY_CATEGORY[block.category];

                  return (
                    <button
                      key={block.id}
                      type="button"
                      id={`tray-block-${block.id}`}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                        isSelected
                          ? 'border-[#1D72C8] bg-[#EAF3FC] ring-2 ring-[#1D72C8]/40'
                          : 'border-[#DCE4EE] bg-white hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <MiniBlockPreview block={block} role={role} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span
                            className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold"
                            style={{
                              backgroundColor: roleMeta?.lightBg ?? catMeta.lightBg,
                              color: roleMeta?.color ?? catMeta.color,
                            }}
                          >
                            {roleMeta?.label ?? catMeta.label}
                          </span>
                          <span className="text-[10.5px] font-extrabold text-[#2B8A32]">
                            +{block.baseScore}đ
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1">
                          <span className="truncate text-[11px] font-bold text-[#1A2B3C]">
                            {block.label}
                          </span>
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          <span className="text-[9.5px] font-semibold text-[#5A6E82]">
                            {block.shape.length} ô
                          </span>
                          {block.lockedRotation && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#FCF5EC] px-1 py-0.5 text-[9px] font-extrabold text-[#9A5B1A]">
                              <PadlockIcon className="h-2.5 w-2.5" />
                              Khóa xoay
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Export Video CTA */}
        <div className="border-t border-[#E6EEF6] bg-[#F8FAFC] p-3">
          <button
            type="button"
            id="btn-finish-production"
            onClick={() => onDispatch({ type: 'FINISH_PRODUCTION' })}
            className="sims-btn-green w-full rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
          >
            XUẤT VIDEO LÊN KÊNH ▶
          </button>
        </div>
      </div>
    </div>
  );
}

function MiniBlockPreview({
  block,
  role,
}: {
  readonly block: EditBlock;
  readonly role: SourceRole;
}) {
  const maxRow = Math.max(...block.shape.map((c) => c.row), 0) + 1;
  const maxCol = Math.max(...block.shape.map((c) => c.col), 0) + 1;
  const coords = new Set(block.shape.map((c) => `${c.row},${c.col}`));
  const cellPx = maxRow >= 3 || maxCol >= 3 ? 11 : 14;

  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#EEF3F8] p-1">
      <div
        className="grid gap-0.5"
        style={{ gridTemplateColumns: `repeat(${maxCol}, ${cellPx}px)` }}
      >
        {Array.from({ length: maxRow * maxCol }).map((_, idx) => {
          const r = Math.floor(idx / maxCol);
          const c = idx % maxCol;
          const filled = coords.has(`${r},${c}`);
          return (
            <div key={idx} style={{ width: cellPx, height: cellPx }}>
              {filled && (
                <BlockTileGraphic
                  category={block.category}
                  role={role}
                  className="h-full w-full"
                />
              )}
            </div>
          );
        })}
      </div>
      {block.lockedRotation && (
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#FCF5EC] shadow-xs">
          <PadlockIcon className="h-2.5 w-2.5" />
        </span>
      )}
    </div>
  );
}
