import type {
  ActionResult,
  CatalogItem,
  CharacterLook,
  MetaSaveState,
  MetaUpgradeId,
  RoomId,
  RoomSlotPlacement,
  RunState,
  WardrobeAndDecorState,
} from '@game-types/index';
import {
  createDefaultWardrobeAndDecorState,
  findCatalogItem,
} from '../data/cosmetics';
import {
  appendLog,
  failResult,
  getCurrentDay,
  getTimeSlot,
  okResult,
} from './stateHelpers';

const VALID_ROOMS: ReadonlyArray<RoomId> = ['studio', 'living', 'kitchen'];

const LOOK_ID_FIELDS: ReadonlyArray<
  keyof Pick<
    CharacterLook,
    'hairId' | 'eyebrowId' | 'eyeId' | 'noseId' | 'mouthId' | 'outfitId' | 'accessoryId'
  >
> = ['hairId', 'eyebrowId', 'eyeId', 'noseId', 'mouthId', 'outfitId', 'accessoryId'];

const LOOK_FIELD_TO_CATEGORY: Readonly<Record<(typeof LOOK_ID_FIELDS)[number], CatalogItem['category']>> = {
  hairId: 'hair',
  eyebrowId: 'eyebrow',
  eyeId: 'eye',
  noseId: 'nose',
  mouthId: 'mouth',
  outfitId: 'outfit',
  accessoryId: 'accessory',
};

const COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function ensureWardrobeState(state: RunState): WardrobeAndDecorState {
  return state.wardrobeAndDecor ?? createDefaultWardrobeAndDecorState();
}

/**
 * Checks whether a Legacy meta requirement (`legacyRequiredId`) is satisfied.
 * When `metaState` is supplied, validates directly against `metaState.upgrades`.
 * When omitted (e.g. inside `dispatchAction`), infers niche unlocks from `state.unlockedNiches`
 * and starter meta upgrades from `state.runNumber >= 2` / inherited stats.
 */
export function isLegacyRequirementMet(
  state: RunState,
  requiredId: MetaUpgradeId,
  metaState?: MetaSaveState,
): boolean {
  if (metaState) {
    return (metaState.upgrades[requiredId] ?? 0) > 0;
  }
  switch (requiredId) {
    case 'unlock_cooking':
      return state.unlockedNiches.includes('cooking');
    case 'unlock_podcast':
      return state.unlockedNiches.includes('podcast');
    case 'unlock_lifestyle':
      return state.unlockedNiches.includes('lifestyle');
    case 'unlock_education':
      return state.unlockedNiches.includes('education');
    case 'starter_gear':
      return state.runNumber >= 2 && (state.creator.equipment.camera >= 1 || state.creator.equipment.computer >= 1);
    case 'innate_editing':
      return state.runNumber >= 2;
    case 'innate_charisma':
      return state.runNumber >= 2;
    case 'innate_seo':
      return state.runNumber >= 2;
    case 'starting_cash':
    case 'stress_resistance':
    case 'fast_learner':
    case 'debt_cushion':
      return state.runNumber >= 2;
  }
}

/**
 * Purchases a Wardrobe / Decor `CatalogItem` by cash, enforcing `legacyRequiredId` and non-negative cash.
 */
export function buyCatalogItem(
  state: RunState,
  itemId: string,
  metaState?: MetaSaveState,
): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }
  const item = findCatalogItem(itemId);
  if (!item) {
    return failResult(state, 'INVALID_PAYLOAD', `Vật phẩm "${itemId}" không tồn tại trong cửa hàng.`);
  }

  const wardrobe = ensureWardrobeState(state);
  if (wardrobe.ownedIds.includes(item.id)) {
    return failResult(state, 'INVALID_PAYLOAD', `Bạn đã sở hữu "${item.name}" rồi.`);
  }

  if (item.legacyRequiredId && !isLegacyRequirementMet(state, item.legacyRequiredId, metaState)) {
    return failResult(
      state,
      'LEGACY_REQUIREMENT_NOT_MET',
      `Vật phẩm "${item.name}" yêu cầu mở khóa Di Sản (${item.legacyRequiredId}) trước.`,
    );
  }

  if (state.creator.finances.cash < item.price) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Không đủ tiền mua "${item.name}" (cần ${item.price}, hiện có ${state.creator.finances.cash}).`,
    );
  }

  const nextWardrobe: WardrobeAndDecorState = {
    ...wardrobe,
    ownedIds: [...wardrobe.ownedIds, item.id],
  };

  const summaryText = `🛍️ Đã mua "${item.name}" (-${item.price} tiền) vào Tủ đồ / Kho nội thất.`;
  const nextState = appendLog(
    {
      ...state,
      wardrobeAndDecor: nextWardrobe,
      creator: {
        ...state.creator,
        finances: {
          ...state.creator.finances,
          cash: state.creator.finances.cash - item.price,
        },
      },
    },
    'upgrade',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'BUY_COSMETIC_ITEM',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
  });
}

/**
 * Updates one or more appearance properties (`CharacterLook`).
 * Rejects any item ID not currently owned (`COSMETIC_NOT_OWNED`) or mismatched category.
 */
export function equipLookItem(
  state: RunState,
  patch: Partial<CharacterLook>,
): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }
  const wardrobe = ensureWardrobeState(state);

  for (const field of LOOK_ID_FIELDS) {
    const nextItemId = patch[field];
    if (nextItemId === undefined) continue;
    const item = findCatalogItem(nextItemId);
    if (!item || item.category !== LOOK_FIELD_TO_CATEGORY[field]) {
      return failResult(
        state,
        'INVALID_PAYLOAD',
        `Mã ngoại hình "${nextItemId}" không hợp lệ cho mục ${field}.`,
      );
    }
    if (!wardrobe.ownedIds.includes(nextItemId)) {
      return failResult(
        state,
        'COSMETIC_NOT_OWNED',
        `Bạn chưa sở hữu "${item.name}". Hãy mua trước khi trang bị.`,
      );
    }
  }

  for (const colorField of ['skinColor', 'hairColor', 'outfitColor'] as const) {
    const val = patch[colorField];
    if (val !== undefined && !COLOR_PATTERN.test(val)) {
      return failResult(state, 'INVALID_PAYLOAD', `Mã màu "${val}" không hợp lệ.`);
    }
  }

  const nextLook: CharacterLook = {
    ...wardrobe.activeLook,
    ...patch,
  };
  const nextWardrobe: WardrobeAndDecorState = {
    ...wardrobe,
    activeLook: nextLook,
  };

  const summaryText = '✨ Đã cập nhật ngoại hình nhân vật trong Tủ đồ 360°.';
  const nextState = appendLog({ ...state, wardrobeAndDecor: nextWardrobe }, 'life', summaryText);

  return okResult(nextState, {
    actionType: 'UPDATE_CHARACTER_LOOK',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
  });
}

/**
 * Equips furniture/decor into a room slot or updates wall/floor colors.
 * Rejects unowned item IDs (`COSMETIC_NOT_OWNED`).
 */
export function equipRoomItem(
  state: RunState,
  payload: {
    readonly roomId: RoomId;
    readonly wallColor?: string;
    readonly floorColor?: string;
    readonly placement?: RoomSlotPlacement;
  },
): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }
  if (!VALID_ROOMS.includes(payload.roomId)) {
    return failResult(state, 'INVALID_PAYLOAD', `Phòng "${String(payload.roomId)}" không tồn tại.`);
  }
  if (payload.wallColor !== undefined && !COLOR_PATTERN.test(payload.wallColor)) {
    return failResult(state, 'INVALID_PAYLOAD', 'Mã màu tường không hợp lệ.');
  }
  if (payload.floorColor !== undefined && !COLOR_PATTERN.test(payload.floorColor)) {
    return failResult(state, 'INVALID_PAYLOAD', 'Mã màu sàn không hợp lệ.');
  }

  const wardrobe = ensureWardrobeState(state);
  const currentLayout = wardrobe.roomLayouts[payload.roomId];
  let nextSlots = currentLayout.slots;

  if (payload.placement) {
    const { slotId, itemId, color } = payload.placement;
    if (!slotId.trim()) {
      return failResult(state, 'INVALID_PAYLOAD', 'Ô cắm nội thất không hợp lệ.');
    }
    const item = findCatalogItem(itemId);
    if (!item) {
      return failResult(state, 'INVALID_PAYLOAD', `Nội thất "${itemId}" không tồn tại.`);
    }
    if (
      item.category !== 'furniture' &&
      item.category !== 'decor' &&
      item.category !== 'lighting_prop'
    ) {
      return failResult(
        state,
        'INVALID_PAYLOAD',
        `"${item.name}" không phải đồ nội thất / trang trí phòng.`,
      );
    }
    if (!wardrobe.ownedIds.includes(item.id)) {
      return failResult(
        state,
        'COSMETIC_NOT_OWNED',
        `Bạn chưa sở hữu "${item.name}". Hãy mua trước khi đặt vào phòng.`,
      );
    }
    if (color !== undefined && !COLOR_PATTERN.test(color)) {
      return failResult(state, 'INVALID_PAYLOAD', 'Mã màu nội thất không hợp lệ.');
    }
    nextSlots = {
      ...currentLayout.slots,
      [slotId]: {
        slotId,
        itemId,
        ...(color ? { color } : {}),
      },
    };
  }

  const nextWardrobe: WardrobeAndDecorState = {
    ...wardrobe,
    roomLayouts: {
      ...wardrobe.roomLayouts,
      [payload.roomId]: {
        ...currentLayout,
        wallColor: payload.wallColor ?? currentLayout.wallColor,
        floorColor: payload.floorColor ?? currentLayout.floorColor,
        slots: nextSlots,
      },
    },
  };

  const summaryText = payload.placement
    ? `🛋️ Đã bày trí "${findCatalogItem(payload.placement.itemId)?.name ?? payload.placement.itemId}" tại phòng ${payload.roomId}.`
    : `🎨 Đã đổi tông màu tường/sàn cho phòng ${payload.roomId}.`;
  const nextState = appendLog({ ...state, wardrobeAndDecor: nextWardrobe }, 'life', summaryText);

  return okResult(nextState, {
    actionType: 'UPDATE_ROOM_DECOR',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
  });
}

export function performSwitchRoom(state: RunState, roomId: RoomId): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }
  if (!VALID_ROOMS.includes(roomId)) {
    return failResult(state, 'INVALID_PAYLOAD', `Phòng "${String(roomId)}" không hợp lệ.`);
  }
  const wardrobe = ensureWardrobeState(state);
  const nextState: RunState = {
    ...state,
    wardrobeAndDecor: {
      ...wardrobe,
      currentRoomId: roomId,
    },
  };
  return okResult(nextState, {
    actionType: 'SWITCH_ROOM',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText: `Di chuyển sang phòng ${roomId}.`,
  });
}

export function performSetAvatarSnapshot(state: RunState, avatarDataUrl: string): ActionResult {
  if (state.isEnded) {
    return failResult(state, 'RUN_ALREADY_ENDED', 'Kiếp chơi này đã kết thúc.');
  }
  const trimmed = avatarDataUrl.trim();
  if (!trimmed.startsWith('data:image/')) {
    return failResult(
      state,
      'INVALID_PAYLOAD',
      'Ảnh chân dung Avatar phải ở định dạng data:image/... hợp lệ.',
    );
  }
  const wardrobe = ensureWardrobeState(state);
  const nextState: RunState = {
    ...state,
    wardrobeAndDecor: {
      ...wardrobe,
      avatarDataUrl: trimmed,
    },
  };
  return okResult(nextState, {
    actionType: 'SET_AVATAR_SNAPSHOT',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText: '📸 Đã lưu ảnh chân dung 3D mới lên HUD.',
  });
}

// Aliases matching TASKS.md action handler naming
export const performBuyCosmeticItem = buyCatalogItem;
export const performUpdateCharacterLook = equipLookItem;
export const performUpdateRoomDecor = equipRoomItem;
