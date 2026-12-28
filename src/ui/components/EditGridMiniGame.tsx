import { useEffect, useMemo, useState } from 'react';
import type {
  ActiveProductionSession,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridState,
  GameAction,
  GridCoordinate,
} from '@game-types/index';
import {
  BLOCK_META_BY_CATEGORY,
  BlockTileGraphic,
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

  if (!grid) return null;

  const selectedBlock = grid.tray.find((b) => b.id === selectedBlockId) ?? null;
  const breakdown = scoreGrid(grid);

  // Map occupied cells -> PlacedEditBlock + track completed rows/cols
  const { cellMap, fullRows, fullCols } = useMemo(() => {
    const map = new Map<string, EditBlock>();
    for (const item of grid.placed) {
      for (const off of item.block.shape) {
        map.set(`${item.origin.row + off.row},${item.origin.col + off.col}`, item.block);
      }
    }
    const rSet = new Set<number>();
    const cSet = new Set<number>();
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
    return { cellMap: map, fullRows: rSet, fullCols: cSet };
  }, [grid]);

  // Ghost preview coordinates
  const ghostInfo = useMemo(() => {
    if (!selectedBlock || !previewOrigin) return null;
    const valid = canPlaceBlock(grid, selectedBlock, previewOrigin);
    const coords = new Set<string>();
    for (const off of selectedBlock.shape) {
      coords.add(`${previewOrigin.row + off.row},${previewOrigin.col + off.col}`);
    }
    return { valid, coords };
  }, [canPlaceBlock, grid, previewOrigin, selectedBlock]);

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

  const lineBonusPct = Math.round((breakdown.lineBonusMultiplier - 1) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/60 p-2.5 backdrop-blur-xs">
      <div className="sims-panel animate-sheet-up flex max-h-[94dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] bg-[#F4F7FA] px-4 py-2.5">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D72C8]">
              Bước 2/2 · Pha Dựng Block-Edit ({grid.size}×{grid.size})
            </span>
            <h2 className="text-sm font-extrabold text-[#1A2B3C]">
              Xếp Gạch Dựng Clip · Điểm Quay {session.filmingScore ?? 70}/100
            </h2>
          </div>

          <div className="rounded-xl border border-[#CFE0F0] bg-white px-2.5 py-1 text-right">
            <div className="text-[10px] font-bold text-[#5A6E82]">Điểm Bảng Dựng</div>
            <div className="text-sm font-extrabold text-[#2B8A32]">{breakdown.totalEditScore}đ</div>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
          {/* Bonus Badges Strip */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 font-bold text-[#475569]">
                Lấp {breakdown.occupiedCells}/{breakdown.totalCells} ô
              </span>
              {lineBonusPct > 0 && (
                <span className="rounded-full bg-[#E9F8EA] px-2.5 py-0.5 font-extrabold text-[#287D2F]">
                  ✦ Kín hàng/cột +{lineBonusPct}%
                </span>
              )}
              {breakdown.isFullGrid && (
                <span className="rounded-full bg-[#FFF3DF] px-2.5 py-0.5 font-extrabold text-[#A65F18]">
                  🌟 Mượt Mà 100% (+20%)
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
                {breakdown.bookingPlaced ? '💼 Đã giữ tiền QC' : '💼 Chưa đặt khối QC'}
              </span>
            )}
          </div>

          {/* Square Block-Edit Board */}
          <div className="mx-auto w-full max-w-[276px] rounded-2xl border-2 border-[#C8D7E6] bg-[#EBF1F7] p-2.5 shadow-inner">
            <div
              className="grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${grid.size}, minmax(0, 1fr))` }}
              onMouseLeave={() => setPreviewOrigin(null)}
            >
              {Array.from({ length: grid.size * grid.size }).map((_, idx) => {
                const row = Math.floor(idx / grid.size);
                const col = idx % grid.size;
                const key = `${row},${col}`;
                const placedBlock = cellMap.get(key);
                const inCompletedLine = fullRows.has(row) || fullCols.has(col);
                const inGhost = ghostInfo?.coords.has(key) ?? false;

                return (
                  <button
                    key={key}
                    type="button"
                    id={`edit-cell-${row}-${col}`}
                    onMouseEnter={() => setPreviewOrigin({ row, col })}
                    onClick={() => handleCellClick(row, col)}
                    className={`relative aspect-square w-full overflow-hidden rounded-xl border transition ${
                      placedBlock
                        ? 'border-transparent bg-white shadow-xs active:scale-95'
                        : inGhost
                          ? ghostInfo?.valid
                            ? 'border-2 border-dashed border-[#46B94E] bg-[#46B94E]/25'
                            : 'border-2 border-dashed border-[#C95B3C] bg-[#C95B3C]/20'
                          : 'border-[#CFDCE9] bg-white/85 hover:border-[#1D72C8]'
                    } ${inCompletedLine && placedBlock ? 'grid-cell-completed' : ''}`}
                    title={
                      placedBlock
                        ? `${placedBlock.label} (Chạm để nhấc ra)`
                        : 'Chạm để đặt khối đang chọn'
                    }
                  >
                    {placedBlock && (
                      <BlockTileGraphic
                        category={placedBlock.category}
                        className="h-full w-full p-0.5"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-center text-[11px] font-medium text-[#5A6E82]">
            Chạm chọn khối bên dưới → Chạm ô trống trên bảng để đặt (chạm khối đã đặt để nhấc ra)
          </p>

          {/* Controls: Rotate 90 & Auto Pack */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="btn-rotate-block"
              disabled={!selectedBlock}
              onClick={() => {
                if (selectedBlock) {
                  onDispatch({
                    type: 'ROTATE_TRAY_BLOCK',
                    payload: { blockId: selectedBlock.id },
                  });
                }
              }}
              className="sims-btn-ghost rounded-xl py-2 text-xs font-extrabold text-[#1D72C8]"
            >
              ↻ Xoay Khối 90°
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
                Cảnh quay · Hiệu ứng · Nhạc · QC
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
                  const catMeta = BLOCK_META_BY_CATEGORY[block.category];
                  return (
                    <button
                      key={block.id}
                      type="button"
                      id={`tray-block-${block.id}`}
                      onClick={() => setSelectedBlockId(block.id)}
                      className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                        isSelected
                          ? 'border-[#1D72C8] bg-[#EAF3FC] ring-2 ring-[#1D72C8]/40'
                          : 'border-[#DCE4EE] bg-white hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <MiniBlockPreview block={block} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold"
                            style={{
                              backgroundColor: catMeta.lightBg,
                              color: catMeta.color,
                            }}
                          >
                            {catMeta.label}
                          </span>
                          <span className="text-[11px] font-extrabold text-[#2B8A32]">
                            +{block.baseScore}đ
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs font-bold text-[#1A2B3C]">
                          {block.label}
                        </div>
                        {block.hint && (
                          <div className="truncate text-[10px] text-[#5A6E82]">{block.hint}</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Export Video CTA */}
        <div className="border-t border-[#E6EEF6] bg-[#F8FAFC] p-3.5">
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

function MiniBlockPreview({ block }: { readonly block: EditBlock }) {
  const maxRow = Math.max(...block.shape.map((c) => c.row), 0) + 1;
  const maxCol = Math.max(...block.shape.map((c) => c.col), 0) + 1;
  const coords = new Set(block.shape.map((c) => `${c.row},${c.col}`));

  return (
    <div
      className="grid shrink-0 gap-0.5 rounded-lg bg-[#EEF3F8] p-1"
      style={{ gridTemplateColumns: `repeat(${maxCol}, 14px)` }}
    >
      {Array.from({ length: maxRow * maxCol }).map((_, idx) => {
        const r = Math.floor(idx / maxCol);
        const c = idx % maxCol;
        const filled = coords.has(`${r},${c}`);
        return (
          <div key={idx} className="h-3.5 w-3.5">
            {filled && <BlockTileGraphic category={block.category} className="h-full w-full" />}
          </div>
        );
      })}
    </div>
  );
}
