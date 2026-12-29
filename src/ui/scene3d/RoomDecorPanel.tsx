import { useEffect, useMemo, useState } from 'react';
import {
  COSMETIC_CATALOG,
  getRoomConfig,
  isLegacyRequirementMet,
  type RoomSlotDefinition,
} from '@core/index';
import type {
  ActionResult,
  CatalogItem,
  GameAction,
  GameCatalog,
  MetaSaveState,
  MetaUpgradeId,
  RoomId,
  RunState,
} from '@game-types/index';

type DecorTabId = 'slots' | 'surface';

export interface RoomDecorPanelProps {
  readonly runState: RunState;
  readonly metaState: MetaSaveState;
  readonly catalog: GameCatalog;
  readonly selectedSlotId: string | null;
  readonly onSelectSlot: (slotId: string | null) => void;
  readonly onSwitchRoom: (roomId: RoomId) => void;
  readonly onDispatch: (
    action: GameAction,
    options?: { readonly silent?: boolean },
  ) => ActionResult | null | void;
  readonly onBuyCosmetic: (itemId: string) => ActionResult | null;
  readonly onClose: () => void;
}

const ROOM_TABS: ReadonlyArray<{ readonly id: RoomId; readonly label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'living', label: 'P.Khách' },
  { id: 'kitchen', label: 'Nhà Bếp' },
];

const WALL_SWATCHES: ReadonlyArray<{ readonly label: string; readonly hex: string }> = [
  { label: 'Kem ấm', hex: '#F4EDE2' },
  { label: 'Be giấy mỹ thuật', hex: '#F6F1E7' },
  { label: 'Xanh xô thơm', hex: '#DCE5DC' },
  { label: 'Xám studio', hex: '#D5DCE4' },
  { label: 'Đào đất nhạt', hex: '#F2DFD3' },
  { label: 'Xanh biển nhạt', hex: '#D8E7EE' },
];

const FLOOR_SWATCHES: ReadonlyArray<{ readonly label: string; readonly hex: string }> = [
  { label: 'Gỗ sồi ấm', hex: '#C99B6B' },
  { label: 'Gỗ mật ong', hex: '#CFA57A' },
  { label: 'Gạch kem bếp', hex: '#D6C7B2' },
  { label: 'Gỗ óc chó', hex: '#9E714C' },
  { label: 'Gạch đất nung', hex: '#C48166' },
  { label: 'Xi măng ấm', hex: '#B9B5AC' },
];

const THEME_FLOOR_PAIRS: Readonly<Record<string, { readonly wall: string; readonly floor: string }>> = {
  theme_warm_wood: { wall: '#F4EDE2', floor: '#C99B6B' },
  theme_minimal_sage: { wall: '#DCE5DC', floor: '#CFA57A' },
  theme_studio_slate: { wall: '#D5DCE4', floor: '#9E714C' },
};

const PROP_ACCENT_SWATCHES: ReadonlyArray<{ readonly label: string; readonly hex: string }> = [
  { label: 'Gỗ ấm', hex: '#D89B62' },
  { label: 'Gạch cam', hex: '#C95B3C' },
  { label: 'Xanh teal', hex: '#2F7D95' },
  { label: 'Xanh lá', hex: '#46B94E' },
  { label: 'Xám đá', hex: '#485C70' },
  { label: 'Kem sáng', hex: '#E5D3B3' },
];

/** Returns true if a RoomSlotDefinition is user-customizable in Decor Mode. */
export function isCustomizableDecorSlot(slot: RoomSlotDefinition): boolean {
  return slot.slotId !== 'clutter_desk' && slot.slotId !== 'wardrobe';
}

/** Filters COSMETIC_CATALOG items that belong to a specific room slot. */
function getItemsForRoomSlot(
  roomId: RoomId,
  slot: RoomSlotDefinition,
): ReadonlyArray<CatalogItem> {
  return COSMETIC_CATALOG.filter((item) => {
    if (!slot.allowedCategories.includes(item.category)) return false;
    if (item.roomHint && item.roomHint !== roomId) return false;

    switch (slot.slotId) {
      case 'desk':
        return item.id.startsWith('furn_desk_');
      case 'tripod':
        return item.id.startsWith('furn_tripod_');
      case 'sofa':
        return item.id.startsWith('furn_sofa_');
      case 'bed':
        return item.id.startsWith('furn_bed_');
      case 'counter':
        return item.id.startsWith('furn_kitchen_');
      case 'fridge':
        return item.id.startsWith('furn_fridge_');
      case 'wall_decor':
      case 'living_decor':
      case 'kitchen_decor':
        return item.category === 'decor' && item.roomHint === roomId;
      default:
        return true;
    }
  });
}

export function RoomDecorPanel({
  runState,
  metaState,
  catalog,
  selectedSlotId,
  onSelectSlot,
  onSwitchRoom,
  onDispatch,
  onBuyCosmetic,
  onClose,
}: RoomDecorPanelProps) {
  const [activeTab, setActiveTab] = useState<DecorTabId>('slots');

  const currentRoomId: RoomId = runState.wardrobeAndDecor?.currentRoomId ?? 'studio';
  const roomConfig = useMemo(() => getRoomConfig(currentRoomId), [currentRoomId]);
  const customizableSlots = useMemo(
    () => roomConfig.slots.filter(isCustomizableDecorSlot),
    [roomConfig.slots],
  );
  const ownedSet = useMemo(
    () => new Set(runState.wardrobeAndDecor?.ownedIds ?? []),
    [runState.wardrobeAndDecor?.ownedIds],
  );
  const roomLayout = runState.wardrobeAndDecor?.roomLayouts?.[currentRoomId];
  const cash = runState.creator.finances.cash;

  const legacyNameMap = useMemo(() => {
    const map = new Map<MetaUpgradeId, string>();
    for (const u of catalog.metaUpgrades) {
      map.set(u.id, u.name);
    }
    return map;
  }, [catalog.metaUpgrades]);

  // Auto-select the first customizable slot whenever room changes or selectedSlotId isn't in current room
  useEffect(() => {
    const valid = customizableSlots.some((s) => s.slotId === selectedSlotId);
    if (!valid && customizableSlots.length > 0) {
      onSelectSlot(customizableSlots[0]!.slotId);
    }
  }, [customizableSlots, onSelectSlot, selectedSlotId]);

  // Switch to slots tab automatically if user taps a 3D slot pad while on surface tab
  useEffect(() => {
    if (selectedSlotId) {
      setActiveTab('slots');
    }
  }, [selectedSlotId]);

  const activeSlot =
    customizableSlots.find((s) => s.slotId === selectedSlotId) ?? customizableSlots[0] ?? null;

  const slotItems = useMemo(
    () => (activeSlot ? getItemsForRoomSlot(currentRoomId, activeSlot) : []),
    [activeSlot, currentRoomId],
  );

  const wallFloorThemes = useMemo(
    () => COSMETIC_CATALOG.filter((item) => item.category === 'wall_floor'),
    [],
  );

  const currentPlaced = activeSlot ? roomLayout?.slots[activeSlot.slotId] : undefined;
  const currentItemId = currentPlaced?.itemId ?? activeSlot?.defaultItemId;
  const currentWallColor = roomLayout?.wallColor ?? '#F4EDE2';
  const currentFloorColor = roomLayout?.floorColor ?? '#C99B6B';

  const handleEquipSlotItem = (slotId: string, itemId: string, color?: string) => {
    onDispatch({
      type: 'UPDATE_ROOM_DECOR',
      payload: {
        roomId: currentRoomId,
        placement: {
          slotId,
          itemId,
          ...(color ? { color } : {}),
        },
      },
    });
  };

  const handleBuyAndPlace = (slotId: string, item: CatalogItem) => {
    const res = onBuyCosmetic(item.id);
    if (res?.ok) {
      handleEquipSlotItem(slotId, item.id);
    }
  };

  const handleApplyTheme = (theme: CatalogItem) => {
    const pair = THEME_FLOOR_PAIRS[theme.id] ?? {
      wall: theme.defaultColor ?? '#F4EDE2',
      floor: '#C99B6B',
    };
    const isOwned = ownedSet.has(theme.id);
    if (!isOwned) {
      const res = onBuyCosmetic(theme.id);
      if (!res?.ok) return;
    }
    onDispatch({
      type: 'UPDATE_ROOM_DECOR',
      payload: {
        roomId: currentRoomId,
        wallColor: pair.wall,
        floorColor: pair.floor,
      },
    });
  };

  const handleSetWallColor = (hex: string) => {
    onDispatch({
      type: 'UPDATE_ROOM_DECOR',
      payload: {
        roomId: currentRoomId,
        wallColor: hex,
      },
    });
  };

  const handleSetFloorColor = (hex: string) => {
    onDispatch({
      type: 'UPDATE_ROOM_DECOR',
      payload: {
        roomId: currentRoomId,
        floorColor: hex,
      },
    });
  };

  return (
    <div
      id="room-decor-panel"
      className="pointer-events-auto fixed bottom-2 right-2 top-2 z-40 flex w-[min(350px,calc(100vw-16px))] flex-col overflow-hidden rounded-2xl border-2 border-[#2E1E16] bg-white/96 shadow-2xl backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E4ECF4] bg-[#FAF3E8] px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm">🎨</span>
            <h3 className="truncate text-xs font-extrabold text-[#1A2B3C]">
              Trang Trí & Nâng Cấp Phòng
            </h3>
          </div>
          <p className="truncate text-[10px] font-semibold text-[#5A6E82]">
            Chạm ô sáng trong nhà 3D để đổi đồ ngay
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="rounded-full border border-[#CBE7CE] bg-[#EDF9EE] px-2 py-0.5 text-[10.5px] font-extrabold text-[#247A2B]">
            ${cash.toLocaleString('vi-VN')}
          </span>
          <button
            type="button"
            id="btn-close-decor-mode"
            onClick={onClose}
            className="sims-btn-green rounded-xl px-2.5 py-1 text-[10.5px] font-extrabold"
          >
            Xong ✓
          </button>
        </div>
      </div>

      {/* Room Switcher Bar */}
      <div className="grid grid-cols-3 gap-1 border-b border-[#E4ECF4] bg-white px-2.5 py-1.5">
        {ROOM_TABS.map((room) => {
          const active = currentRoomId === room.id;
          return (
            <button
              key={room.id}
              type="button"
              id={`decor-room-tab-${room.id}`}
              onClick={() => onSwitchRoom(room.id)}
              className={`rounded-xl border py-1 text-[10.5px] font-extrabold transition ${
                active
                  ? 'border-[#46B94E] bg-[#EDF9EE] text-[#1E5B24]'
                  : 'border-[#DCE4EE] bg-[#F8FAFC] text-[#5A6E82] hover:bg-white'
              }`}
            >
              {room.label}
            </button>
          );
        })}
      </div>

      {/* Sub-mode Tabs: Nội thất Ô Cắm vs Tường & Sàn */}
      <div className="grid grid-cols-2 gap-1.5 border-b border-[#E4ECF4] bg-[#F8FAFC] px-2.5 py-1.5">
        <button
          type="button"
          id="decor-tab-slots"
          onClick={() => setActiveTab('slots')}
          className={`rounded-xl border-2 py-1 text-[11px] font-extrabold transition ${
            activeTab === 'slots'
              ? 'border-[#1D72C8] bg-[#EAF3FC] text-[#15599E]'
              : 'border-transparent bg-white text-[#5A6E82]'
          }`}
        >
          🛋️ Ô Cắm Nội Thất
        </button>
        <button
          type="button"
          id="decor-tab-surface"
          onClick={() => setActiveTab('surface')}
          className={`rounded-xl border-2 py-1 text-[11px] font-extrabold transition ${
            activeTab === 'surface'
              ? 'border-[#1D72C8] bg-[#EAF3FC] text-[#15599E]'
              : 'border-transparent bg-white text-[#5A6E82]'
          }`}
        >
          🖌️ Tường & Sàn
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
        {activeTab === 'slots' ? (
          <>
            {/* Customizable Slots Selector Pills (synced with 3D room highlights) */}
            <div className="flex flex-wrap gap-1.5">
              {customizableSlots.map((slot) => {
                const isSelected = activeSlot?.slotId === slot.slotId;
                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    id={`decor-slot-pill-${slot.slotId}`}
                    onClick={() => onSelectSlot(slot.slotId)}
                    className={`rounded-xl border-2 px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                      isSelected
                        ? 'border-[#46B94E] bg-[#EDF9EE] text-[#1E5B24]'
                        : 'border-[#DCE4EE] bg-white text-[#485C70] hover:border-[#1D72C8]'
                    }`}
                  >
                    📍 {slot.label}
                  </button>
                );
              })}
            </div>

            {activeSlot && (
              <>
                {/* Optional Accent Color Swatch for Currently Placed Item */}
                {currentItemId && ownedSet.has(currentItemId) && (
                  <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FAFC] p-2">
                    <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold text-[#485C70]">
                      <span>🎨 Đổi sắc gỗ / sơn cho ô này</span>
                      {currentPlaced?.color && (
                        <button
                          type="button"
                          onClick={() => handleEquipSlotItem(activeSlot.slotId, currentItemId)}
                          className="text-[9.5px] text-[#1D72C8] hover:underline"
                        >
                          Mặc định
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PROP_ACCENT_SWATCHES.map((sw) => {
                        const selected =
                          currentPlaced?.color?.toLowerCase() === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            title={sw.label}
                            onClick={() =>
                              handleEquipSlotItem(activeSlot.slotId, currentItemId, sw.hex)
                            }
                            className={`h-6 w-6 rounded-full border-2 transition ${
                              selected
                                ? 'scale-110 border-[#2E1E16] ring-2 ring-[#46B94E]'
                                : 'border-[#CBD5E1] hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Compatible Furniture / Decor Models for Selected Slot */}
                <div className="space-y-2">
                  {slotItems.map((item) => {
                    const isPlaced = currentItemId === item.id;
                    const isOwned = ownedSet.has(item.id);
                    const legacyMet = item.legacyRequiredId
                      ? isLegacyRequirementMet(runState, item.legacyRequiredId, metaState)
                      : true;
                    const legacyLabel = item.legacyRequiredId
                      ? legacyNameMap.get(item.legacyRequiredId) ?? item.legacyRequiredId
                      : null;
                    const canAfford = cash >= item.price;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl border-2 p-2.5 transition ${
                          isPlaced
                            ? 'border-[#46B94E] bg-[#F1FBF2]'
                            : 'border-[#E2EAF3] bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span
                            className="mt-0.5 h-7 w-7 shrink-0 rounded-xl border-2 border-[#2E1E16]/35"
                            style={{ backgroundColor: item.defaultColor ?? '#D89B62' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-extrabold text-[#1A2B3C]">
                                {item.name}
                              </span>
                              {item.price === 0 && (
                                <span className="shrink-0 rounded-full bg-[#F1F5F9] px-1.5 py-0.5 text-[9px] font-bold text-[#5A6E82]">
                                  Cơ bản
                                </span>
                              )}
                            </div>
                            {item.description && (
                              <p className="mt-0.5 text-[10px] text-[#5A6E82]">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-end gap-1.5">
                          {isOwned ? (
                            <button
                              type="button"
                              onClick={() => handleEquipSlotItem(activeSlot.slotId, item.id)}
                              className={`w-full rounded-xl py-1.5 text-[11px] font-extrabold transition ${
                                isPlaced
                                  ? 'bg-[#46B94E] text-white'
                                  : 'bg-[#EAF3FC] text-[#1D72C8] hover:bg-[#D8EAFB]'
                              }`}
                            >
                              {isPlaced ? '✓ Đang đặt tại ô này' : 'Đặt vào phòng ngay'}
                            </button>
                          ) : !legacyMet ? (
                            <div className="flex w-full items-center justify-between rounded-xl bg-[#FDF1ED] px-2.5 py-1.5 text-[10px] font-extrabold text-[#A33B1E]">
                              <span className="truncate">🔒 Cần Di Sản: {legacyLabel}</span>
                              <span className="shrink-0">${item.price}</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => handleBuyAndPlace(activeSlot.slotId, item)}
                              className={`w-full rounded-xl py-1.5 text-[11px] font-extrabold transition ${
                                canAfford
                                  ? 'sims-btn-blue'
                                  : 'cursor-not-allowed bg-[#E2EAF3] text-[#7F91A4]'
                              }`}
                            >
                              {canAfford
                                ? `🛍️ Mua & Đặt Ngay ($${item.price})`
                                : `Thiếu tiền ($${item.price})`}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          /* Surface Tab: Wall/Floor Themes + Direct Color Swatches */
          <div className="space-y-3">
            {/* Curated Wall & Floor Themes */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#5A6E82]">
                ✨ Bộ Phối Tường & Sàn
              </div>
              {wallFloorThemes.map((theme) => {
                const pair = THEME_FLOOR_PAIRS[theme.id] ?? {
                  wall: theme.defaultColor ?? '#F4EDE2',
                  floor: '#C99B6B',
                };
                const isOwned = ownedSet.has(theme.id);
                const isApplied =
                  currentWallColor.toLowerCase() === pair.wall.toLowerCase() &&
                  currentFloorColor.toLowerCase() === pair.floor.toLowerCase();
                const canAfford = cash >= theme.price;

                return (
                  <div
                    key={theme.id}
                    className={`flex items-center justify-between gap-2 rounded-2xl border-2 p-2.5 ${
                      isApplied
                        ? 'border-[#46B94E] bg-[#F1FBF2]'
                        : 'border-[#E2EAF3] bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 overflow-hidden rounded-xl border-2 border-[#2E1E16]/35">
                        <span className="h-full w-1/2" style={{ backgroundColor: pair.wall }} />
                        <span className="h-full w-1/2" style={{ backgroundColor: pair.floor }} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#1A2B3C]">
                          {theme.name}
                        </div>
                        <div className="text-[9.5px] font-semibold text-[#5A6E82]">
                          {isOwned ? 'Đã sở hữu' : `Giá $${theme.price}`}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!isOwned && !canAfford}
                      onClick={() => handleApplyTheme(theme)}
                      className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[10.5px] font-extrabold ${
                        isApplied
                          ? 'bg-[#46B94E] text-white'
                          : isOwned
                            ? 'bg-[#EAF3FC] text-[#1D72C8] hover:bg-[#D8EAFB]'
                            : canAfford
                              ? 'sims-btn-blue'
                              : 'cursor-not-allowed bg-[#E2EAF3] text-[#7F91A4]'
                      }`}
                    >
                      {isApplied ? '✓ Đang dùng' : isOwned ? 'Áp dụng' : `Mua $${theme.price}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Direct Wall Swatches */}
            <div className="rounded-2xl border border-[#E2EAF3] bg-white p-2.5">
              <div className="mb-1.5 text-[10.5px] font-extrabold text-[#485C70]">
                🧱 Sơn Tường Tông Ấm
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {WALL_SWATCHES.map((sw) => {
                  const active = currentWallColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => handleSetWallColor(sw.hex)}
                      className={`flex items-center gap-1.5 rounded-xl border-2 p-1.5 text-left transition ${
                        active
                          ? 'border-[#46B94E] bg-[#F1FBF2]'
                          : 'border-[#E2EAF3] bg-[#F8FAFC] hover:bg-white'
                      }`}
                    >
                      <span
                        className="h-5 w-5 shrink-0 rounded-md border border-[#2E1E16]/30"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span className="truncate text-[9.5px] font-bold text-[#1A2B3C]">
                        {sw.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct Floor Swatches */}
            <div className="rounded-2xl border border-[#E2EAF3] bg-white p-2.5">
              <div className="mb-1.5 text-[10.5px] font-extrabold text-[#485C70]">
                🪵 Lát Sàn Gỗ & Gạch Ấm
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {FLOOR_SWATCHES.map((sw) => {
                  const active = currentFloorColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => handleSetFloorColor(sw.hex)}
                      className={`flex items-center gap-1.5 rounded-xl border-2 p-1.5 text-left transition ${
                        active
                          ? 'border-[#46B94E] bg-[#F1FBF2]'
                          : 'border-[#E2EAF3] bg-[#F8FAFC] hover:bg-white'
                      }`}
                    >
                      <span
                        className="h-5 w-5 shrink-0 rounded-md border border-[#2E1E16]/30"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span className="truncate text-[9.5px] font-bold text-[#1A2B3C]">
                        {sw.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
