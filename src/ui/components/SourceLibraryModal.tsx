import { useMemo, useState } from 'react';
import {
  BALANCE,
  FILMING_CONTEXT_DEFINITIONS,
  POLYOMINO_TEMPLATES,
  getEditGridSizeForScope,
} from '@core/index';
import type {
  GameAction,
  GameCatalog,
  NicheId,
  PersonalTalentId,
  PlatformId,
  PolyominoShapeId,
  ProductionScope,
  RunState,
  SourceRole,
  VideoSource,
} from '@game-types/index';
import {
  BlockTileGraphic,
  NICHE_VISUAL_META,
  PadlockIcon,
  PlatformBadge,
  SOURCE_ROLE_META,
  formatCompactNumber,
} from '@ui/components/SimsIcon';

interface SourceLibraryModalProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onDispatch: (action: GameAction) => void;
  readonly onOpenFilming: () => void;
  readonly onOpenQuickClip: () => void;
  readonly onClose: () => void;
}

const ROLE_FILTER_ORDER: ReadonlyArray<'all' | Exclude<SourceRole, 'booking'>> = [
  'all',
  'hook',
  'aroll',
  'broll',
  'audio',
  'outdoor',
  'drama',
];

export function SourceLibraryModal({
  runState,
  catalog,
  onDispatch,
  onOpenFilming,
  onOpenQuickClip,
  onClose,
}: SourceLibraryModalProps) {
  const { creator, unlockedNiches, acceptedBookingOffers } = runState;
  const sources = runState.sourceLibrary ?? [];
  const maxStorage = catalog.config.maxSourceStorage ?? 12;
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;

  const [roleFilter, setRoleFilter] = useState<'all' | Exclude<SourceRole, 'booking'>>('all');
  const [selectedIds, setSelectedIds] = useState<ReadonlyArray<string>>(() =>
    sources.slice(0, Math.min(2, sources.length)).map((s) => s.id),
  );
  const [showEditConfig, setShowEditConfig] = useState(false);

  const [platform, setPlatform] = useState<PlatformId>('tiktok');
  const [primaryNiche, setPrimaryNiche] = useState<NicheId>(
    sources[0]?.niche ?? creator.startingNiche,
  );
  const [secondaryNiche, setSecondaryNiche] = useState<NicheId | ''>('');
  const [talentId, setTalentId] = useState<PersonalTalentId>(creator.talents[0] ?? 'comedy');
  const [scope, setScope] = useState<ProductionScope>('standard');
  const [bookingOfferId, setBookingOfferId] = useState<string>(
    acceptedBookingOffers[0]?.id ?? '',
  );

  // Keep selectedIds synced with existing sources
  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => sources.some((s) => s.id === id)),
    [selectedIds, sources],
  );

  const filteredSources = useMemo(
    () =>
      roleFilter === 'all' ? sources : sources.filter((src) => src.role === roleFilter),
    [roleFilter, sources],
  );

  const toggleSelect = (src: VideoSource) => {
    setSelectedIds((prev) => {
      const cleaned = prev.filter((id) => sources.some((s) => s.id === id));
      if (cleaned.includes(src.id)) {
        return cleaned.filter((id) => id !== src.id);
      }
      if (cleaned.length >= 4) return cleaned;
      if (cleaned.length === 0) {
        setPrimaryNiche(src.niche);
      }
      return [...cleaned, src.id];
    });
  };

  const editStaminaCost = BALANCE.production.editStaminaCost[scope];
  const editHungerCost = BALANCE.production.editHungerCost[scope];
  const nextGridSize = getEditGridSizeForScope(
    creator.equipment.computer,
    creator.skills.editing,
    scope,
  );
  const canStartEdit =
    validSelectedIds.length >= 2 &&
    validSelectedIds.length <= 4 &&
    stamina >= editStaminaCost;

  const handleLaunchEdit = () => {
    if (!canStartEdit) return;
    onDispatch({
      type: 'START_EDIT_FROM_SOURCES',
      payload: {
        platform,
        primaryNiche,
        ...(secondaryNiche && secondaryNiche !== primaryNiche ? { secondaryNiche } : {}),
        talentId,
        scope,
        sourceIds: validSelectedIds,
        ...(bookingOfferId ? { bookingOfferId } : {}),
      },
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A2B3C]/50 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[92dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
              Ổ Cứng Source ({sources.length}/{maxStorage} ô)
            </h2>
            <p className="text-[11px] font-semibold text-[#5A6E82]">
              Chọn 2–4 Source đã quay để nạp vào Bảng Dựng Block-Edit
            </p>
          </div>
          <button
            type="button"
            id="btn-close-source-library"
            onClick={onClose}
            className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        {/* Mode Switcher Strip */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#E6EEF6] bg-[#F4F7FA] px-3 py-2">
          <button
            type="button"
            id="btn-hdd-to-filming"
            onClick={onOpenFilming}
            className="rounded-xl border border-[#DCE4EE] bg-white py-1.5 text-[11px] font-extrabold text-[#247A2B]"
          >
            🎬 Quay Source
          </button>
          <button
            type="button"
            className="rounded-xl bg-[#1D72C8] py-1.5 text-[11px] font-extrabold text-white shadow-xs"
          >
            💾 Ổ Cứng ({sources.length}/{maxStorage})
          </button>
          <button
            type="button"
            id="btn-hdd-to-quick-clip"
            onClick={onOpenQuickClip}
            className="rounded-xl border border-[#DCE4EE] bg-white py-1.5 text-[11px] font-extrabold text-[#5A6E82]"
          >
            ⚡ Clip Nhanh
          </button>
        </div>

        {/* Capacity Bar + Role Filter */}
        <div className="border-b border-[#E6EEF6] bg-white px-4 py-2.5">
          <div className="flex items-center justify-between text-[10px] font-extrabold text-[#5A6E82]">
            <span>Dung lượng ổ cứng</span>
            <span className={sources.length >= maxStorage ? 'text-[#C95B3C]' : 'text-[#1A2B3C]'}>
              {sources.length}/{maxStorage} Source · Đang chọn {validSelectedIds.length}/4
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E6EEF6]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, (sources.length / maxStorage) * 100)}%`,
                backgroundColor:
                  sources.length >= maxStorage
                    ? '#C95B3C'
                    : sources.length >= maxStorage - 2
                      ? '#D89B62'
                      : '#1D72C8',
              }}
            />
          </div>

          {/* Role Filter Pills */}
          <div className="mt-2 flex gap-1 overflow-x-auto pb-0.5">
            {ROLE_FILTER_ORDER.map((r) => {
              const active = roleFilter === r;
              const label = r === 'all' ? `Tất cả (${sources.length})` : SOURCE_ROLE_META[r].label;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold transition ${
                    active
                      ? 'border-[#1D72C8] bg-[#1D72C8] text-white'
                      : 'border-[#DCE4EE] bg-[#F4F7FA] text-[#5A6E82]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body: Either Source Grid or Clip Assembly Settings */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
          {!showEditConfig ? (
            sources.length === 0 ? (
              <div className="sims-panel-soft space-y-2.5 p-6 text-center">
                <div className="text-2xl">💾</div>
                <div className="text-xs font-extrabold text-[#1A2B3C]">
                  Ổ cứng chưa có Source nào
                </div>
                <p className="text-[11px] text-[#5A6E82]">
                  Hãy đi quay từ 2–4 Source (Hook, A-Roll, B-Roll, Audio, Ngoại cảnh hoặc Drama)
                  để ghép thành video chất lượng cao!
                </p>
                <button
                  type="button"
                  id="btn-empty-hdd-film"
                  onClick={onOpenFilming}
                  className="sims-btn-green rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  🎬 Đi Quay Source Đầu Tiên ▶
                </button>
              </div>
            ) : filteredSources.length === 0 ? (
              <p className="py-8 text-center text-xs font-semibold text-[#5A6E82]">
                Không có Source thuộc vai trò này trong ổ cứng.
              </p>
            ) : (
              filteredSources.map((src) => {
                const isSelected = validSelectedIds.includes(src.id);
                const roleMeta = SOURCE_ROLE_META[src.role];
                const ctxDef = FILMING_CONTEXT_DEFINITIONS[src.context];
                const tpl = POLYOMINO_TEMPLATES.find((t) => t.id === src.shapeId);
                const isLocked = Boolean(src.lockedRotation || tpl?.defaultLockedRotation);

                return (
                  <div
                    key={src.id}
                    className={`flex items-center gap-2.5 rounded-2xl border p-2.5 transition ${
                      isSelected
                        ? 'border-[#1D72C8] bg-[#EDF5FD] ring-1 ring-[#1D72C8]'
                        : 'border-[#DCE4EE] bg-white'
                    }`}
                  >
                    {/* Tap area to toggle select */}
                    <button
                      type="button"
                      id={`source-card-${src.id}`}
                      onClick={() => toggleSelect(src)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <SourceShapePreview
                        shapeId={src.shapeId}
                        role={src.role}
                        locked={isLocked}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold"
                            style={{
                              backgroundColor: roleMeta.lightBg,
                              color: roleMeta.color,
                              border: `1px solid ${roleMeta.border}`,
                            }}
                          >
                            {roleMeta.label}
                          </span>
                          <span className="rounded-md bg-[#EDF9EE] px-1.5 py-0.5 text-[9px] font-extrabold text-[#267A2D]">
                            {src.quality}/100đ
                          </span>
                          {src.isDrama && (
                            <span className="rounded-md bg-[#FDF1ED] px-1.5 py-0.5 text-[9px] font-extrabold text-[#9C3F25]">
                              🎬 Hậu trường
                            </span>
                          )}
                          {isLocked && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#FCF5EC] px-1.5 py-0.5 text-[9px] font-extrabold text-[#9A5B1A]">
                              <PadlockIcon className="h-2.5 w-2.5" />
                              Khóa xoay
                            </span>
                          )}
                        </div>

                        <div className="mt-1 truncate text-xs font-extrabold text-[#1A2B3C]">
                          {NICHE_VISUAL_META[src.niche]?.shortName ?? src.niche} · {ctxDef.label}
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-[#5A6E82]">
                          {tpl?.name ?? src.shapeId} ({tpl?.cellCount ?? 3} ô) · T{src.createdMonth}
                          {src.createdDay ? `·N${src.createdDay}` : ''}
                        </div>
                      </div>
                    </button>

                    {/* Selection check + Delete button */}
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSelect(src)}
                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[11px] font-extrabold ${
                          isSelected
                            ? 'border-[#1D72C8] bg-[#1D72C8] text-white'
                            : 'border-[#CBD7E4] bg-white text-transparent'
                        }`}
                        aria-label="Chọn source để dựng"
                      >
                        ✓
                      </button>
                      <button
                        type="button"
                        id={`btn-delete-source-${src.id}`}
                        onClick={() =>
                          onDispatch({ type: 'DELETE_SOURCE', payload: { sourceId: src.id } })
                        }
                        className="rounded-lg border border-[#E7B5A7] bg-[#FDF1ED] px-2 py-0.5 text-[10px] font-extrabold text-[#9C3F25] hover:bg-[#FADFD7]"
                        title="Xóa Source khỏi ổ cứng"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            /* Step 2: Configure Clip Assembly before entering Block-Edit */
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#1D72C8]">
                  Cấu Hình Dựng Video ({validSelectedIds.length} Source đã chọn)
                </span>
                <button
                  type="button"
                  onClick={() => setShowEditConfig(false)}
                  className="text-[11px] font-bold text-[#5A6E82] underline"
                >
                  ← Chọn lại Source
                </button>
              </div>

              {/* Platform */}
              <div className="grid grid-cols-2 gap-2">
                {catalog.platforms.map((p) => {
                  const active = platform === p.id;
                  const subs = creator.channel.subscribersByPlatform[p.id];
                  const monetized = creator.channel.monetizedPlatforms[p.id];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      id={`hdd-platform-${p.id}`}
                      onClick={() => setPlatform(p.id)}
                      className={`flex flex-col items-start rounded-xl border p-2 text-left transition ${
                        active
                          ? 'border-[#1D72C8] bg-[#EDF5FD] ring-1 ring-[#1D72C8]'
                          : 'border-[#DCE4EE] bg-white'
                      }`}
                    >
                      <PlatformBadge platform={p.id} />
                      <span className="mt-1 text-[10px] font-bold text-[#1A2B3C]">
                        {formatCompactNumber(subs)} / {formatCompactNumber(p.monetizationThreshold)}
                      </span>
                      <span
                        className={`text-[9px] font-bold ${
                          monetized ? 'text-[#2B8A32]' : 'text-[#5A6E82]'
                        }`}
                      >
                        {monetized ? '✓ Đã bật kiếm tiền' : 'Chưa bật kiếm tiền'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Primary + Secondary Niche */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#1A2B3C]">
                    Ngành Chính
                  </label>
                  <select
                    value={primaryNiche}
                    onChange={(e) => {
                      const next = e.target.value as NicheId;
                      setPrimaryNiche(next);
                      if (secondaryNiche === next) setSecondaryNiche('');
                    }}
                    className="w-full rounded-xl border border-[#CBD8E6] bg-white px-2.5 py-2 text-xs font-bold text-[#1A2B3C]"
                  >
                    {unlockedNiches.map((n) => (
                      <option key={n} value={n}>
                        {NICHE_VISUAL_META[n].shortName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#1A2B3C]">
                    Ngành Phụ (Tùy chọn)
                  </label>
                  <select
                    value={secondaryNiche}
                    onChange={(e) => setSecondaryNiche(e.target.value as NicheId | '')}
                    className="w-full rounded-xl border border-[#CBD8E6] bg-white px-2.5 py-2 text-xs font-bold text-[#1A2B3C]"
                  >
                    <option value="">— Không ghép —</option>
                    {unlockedNiches
                      .filter((n) => n !== primaryNiche)
                      .map((n) => (
                        <option key={n} value={n}>
                          + {NICHE_VISUAL_META[n].shortName}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Talent + Scope */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#1A2B3C]">
                    Sở Trường
                  </label>
                  <select
                    value={talentId}
                    onChange={(e) => setTalentId(e.target.value as PersonalTalentId)}
                    className="w-full rounded-xl border border-[#CBD8E6] bg-white px-2.5 py-2 text-xs font-bold text-[#1A2B3C]"
                  >
                    {creator.talents.map((tId) => {
                      const def = catalog.talents.find((t) => t.id === tId);
                      return (
                        <option key={tId} value={tId}>
                          {def?.name ?? tId}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#1A2B3C]">
                    Quy Mô Dựng
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as ProductionScope)}
                    className="w-full rounded-xl border border-[#CBD8E6] bg-white px-2.5 py-2 text-xs font-bold text-[#1A2B3C]"
                  >
                    <option value="standard">
                      Thường (-{BALANCE.production.editStaminaCost.standard} TL)
                    </option>
                    <option value="ambitious">
                      Dự án lớn (-{BALANCE.production.editStaminaCost.ambitious} TL · Lưới +1)
                    </option>
                  </select>
                </div>
              </div>

              {/* Booking Offer */}
              {acceptedBookingOffers.length > 0 && (
                <div className="rounded-xl border border-[#E5C199] bg-[#FFF8EE] p-2.5">
                  <label className="block text-[11px] font-extrabold text-[#9A5B1A]">
                    💼 Gắn Hợp Đồng Booking
                  </label>
                  <select
                    value={bookingOfferId}
                    onChange={(e) => setBookingOfferId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DFBE99] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1A2B3C]"
                  >
                    <option value="">— Không gắn quảng cáo —</option>
                    {acceptedBookingOffers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.sponsorName} (+${b.payout} · {b.blockWidth}×{b.blockHeight})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Edit Cost Preview */}
              <div className="sims-panel-soft flex flex-wrap items-center justify-between gap-1.5 p-2.5 text-[11px] font-extrabold">
                <span className="text-[#1A2B3C]">
                  Bảng Dựng: <strong className="text-[#1D72C8]">{nextGridSize}×{nextGridSize}</strong>
                </span>
                <div className="flex gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      stamina >= editStaminaCost
                        ? 'bg-[#EDF9EE] text-[#267A2D]'
                        : 'bg-[#FDF1ED] text-[#C95B3C]'
                    }`}
                  >
                    ⚡ -{editStaminaCost} TL
                  </span>
                  <span className="rounded-full bg-[#FCF5EC] px-2 py-0.5 text-[#A66E38]">
                    🍜 -{editHungerCost} No
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="border-t border-[#E6EEF6] bg-[#F8FAFC] p-3.5">
          {!showEditConfig ? (
            <button
              type="button"
              id="btn-hdd-proceed-edit-config"
              disabled={validSelectedIds.length < 2 || validSelectedIds.length > 4}
              onClick={() => setShowEditConfig(true)}
              className="sims-btn-green w-full rounded-2xl py-3 text-xs font-extrabold uppercase tracking-wider"
            >
              {validSelectedIds.length < 2
                ? `Chọn thêm ${2 - validSelectedIds.length} Source nữa (tối thiểu 2)`
                : `🧩 Vào Pha Dựng (${validSelectedIds.length} Source) ▶`}
            </button>
          ) : (
            <button
              type="button"
              id="btn-hdd-start-edit"
              disabled={!canStartEdit}
              onClick={handleLaunchEdit}
              className="sims-btn-green w-full rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
            >
              🧩 MỞ BẢNG DỰNG {nextGridSize}×{nextGridSize} ▶
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SourceShapePreview({
  shapeId,
  role,
  locked,
}: {
  readonly shapeId: PolyominoShapeId;
  readonly role: SourceRole;
  readonly locked: boolean;
}) {
  const tpl = POLYOMINO_TEMPLATES.find((t) => t.id === shapeId);
  const shape = tpl?.shape ?? [{ row: 0, col: 0 }];
  const maxRow = Math.max(...shape.map((c) => c.row), 0) + 1;
  const maxCol = Math.max(...shape.map((c) => c.col), 0) + 1;
  const coords = new Set(shape.map((c) => `${c.row},${c.col}`));
  const cellPx = maxRow >= 3 || maxCol >= 3 ? 11 : 14;
  const category = role === 'audio' ? 'music' : role === 'broll' ? 'effect' : role === 'booking' ? 'booking' : 'scene';

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#DCE4EE] bg-[#EEF3F8] p-1">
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
              {filled && <BlockTileGraphic category={category} role={role} className="h-full w-full" />}
            </div>
          );
        })}
      </div>
      {locked && (
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#FCF5EC] shadow-xs">
          <PadlockIcon className="h-2.5 w-2.5" />
        </span>
      )}
    </div>
  );
}
