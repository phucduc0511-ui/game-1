import type {
  CatalogItemCategory,
  FilmingContext,
  GridCoordinate,
  MetaSaveState,
  RoomId,
  RunState,
  TimeSlot,
} from '@game-types/index';
import {
  getDailyCounters,
  getHunger,
  getStamina,
  getTimeSlot,
} from './engine/stateHelpers';

export const ROOM_GRID_SIZE = 8 as const;

export type RoomPopupMenuId =
  | 'pc_desk_menu'
  | 'tripod_menu'
  | 'sofa_menu'
  | 'bed_sleep_menu'
  | 'wardrobe_menu'
  | 'front_door_outdoor'
  | 'kitchen_cook_menu'
  | 'fridge_meal_menu'
  | 'decor_slot'
  | 'clutter_tidy';

export interface RoomPopupAction {
  readonly id: string;
  readonly label: string;
  readonly actionType:
    | 'START_FILMING_BATCH'
    | 'START_EDIT_FROM_SOURCES'
    | 'TAKE_COURSE'
    | 'REST'
    | 'SLEEP_NEXT_DAY'
    | 'SOCIALIZE'
    | 'BUY_MEAL'
    | 'EAT_MEAL'
    | 'TIDY_ROOM'
    | 'OPEN_WARDROBE'
    | 'OPEN_DECOR_SHOP';
  readonly filmingContext?: FilmingContext;
}

export interface RoomSlotDefinition {
  readonly slotId: string;
  readonly label: string;
  readonly allowedCategories: ReadonlyArray<CatalogItemCategory>;
  readonly defaultItemId?: string;
  /** Anchor tile inside the 8×8 room grid (0..7, 0..7) */
  readonly tile: GridCoordinate;
  /** Walkable tile where the 3D creator stands to interact */
  readonly interactionTile: GridCoordinate;
  readonly popupMenuId: RoomPopupMenuId;
  readonly actions: ReadonlyArray<RoomPopupAction>;
}

export interface RoomDoorDefinition {
  readonly doorId: string;
  readonly label: string;
  readonly tile: GridCoordinate;
  readonly interactionTile: GridCoordinate;
  /** Target room ID when switching rooms; `null` for the Living Room Front Door (opens Outdoor Trip) */
  readonly targetRoomId: RoomId | null;
  readonly opensOutdoorTrip?: boolean;
  readonly popupMenuId?: RoomPopupMenuId;
}

export interface RoomConfig {
  readonly roomId: RoomId;
  readonly name: string;
  readonly description: string;
  readonly gridSize: typeof ROOM_GRID_SIZE;
  readonly spawnTile: GridCoordinate;
  readonly slots: ReadonlyArray<RoomSlotDefinition>;
  readonly doors: ReadonlyArray<RoomDoorDefinition>;
}

/**
 * 3-Room 8×8 layout configuration for Sprint 2B 3D House (`studio`, `living`, `kitchen`).
 * Pure data — zero Three.js/DOM imports so both Core and UI can consume it directly.
 */
export const ROOM_CONFIGS: Readonly<Record<RoomId, RoomConfig>> = {
  studio: {
    roomId: 'studio',
    name: 'Phòng Studio Quay Dựng',
    description: 'Bàn PC dựng Block-Edit, chân máy quay và tường trang trí đèn Neon.',
    gridSize: ROOM_GRID_SIZE,
    spawnTile: { row: 4, col: 4 },
    slots: [
      {
        slotId: 'desk',
        label: 'Bàn PC Quay & Dựng',
        allowedCategories: ['furniture'],
        defaultItemId: 'furn_desk_basic',
        tile: { row: 1, col: 2 },
        interactionTile: { row: 2, col: 2 },
        popupMenuId: 'pc_desk_menu',
        actions: [
          {
            id: 'film_pc',
            label: 'Quay Source Gaming / PC',
            actionType: 'START_FILMING_BATCH',
            filmingContext: 'pc_desk',
          },
          {
            id: 'edit_sources',
            label: 'Dựng Video (Block-Edit)',
            actionType: 'START_EDIT_FROM_SOURCES',
          },
          {
            id: 'study_course',
            label: 'Học Khóa học Kỹ năng',
            actionType: 'TAKE_COURSE',
          },
        ],
      },
      {
        slotId: 'tripod',
        label: 'Chân Máy & Đèn Studio',
        allowedCategories: ['lighting_prop'],
        defaultItemId: 'furn_tripod_basic',
        tile: { row: 2, col: 6 },
        interactionTile: { row: 3, col: 5 },
        popupMenuId: 'tripod_menu',
        actions: [
          {
            id: 'film_studio',
            label: 'Quay Review / Studio Tripod',
            actionType: 'START_FILMING_BATCH',
            filmingContext: 'studio_tripod',
          },
          {
            id: 'open_decor',
            label: 'Đổi Đèn / Trang Trí',
            actionType: 'OPEN_DECOR_SHOP',
          },
        ],
      },
      {
        slotId: 'wall_decor',
        label: 'Tường Trang Trí Studio',
        allowedCategories: ['decor'],
        tile: { row: 0, col: 4 },
        interactionTile: { row: 1, col: 4 },
        popupMenuId: 'decor_slot',
        actions: [
          {
            id: 'decor_studio',
            label: 'Trang trí tường Studio',
            actionType: 'OPEN_DECOR_SHOP',
          },
        ],
      },
      {
        slotId: 'clutter_desk',
        label: 'Ly Cà Phê & Giấy Nháp',
        allowedCategories: ['decor'],
        tile: { row: 3, col: 2 },
        interactionTile: { row: 3, col: 3 },
        popupMenuId: 'clutter_tidy',
        actions: [
          {
            id: 'tidy_studio',
            label: 'Dọn dẹp góc làm việc (-6 Stress)',
            actionType: 'TIDY_ROOM',
          },
        ],
      },
    ],
    doors: [
      {
        doorId: 'door_studio_to_living',
        label: 'Sang Phòng Khách',
        tile: { row: 7, col: 4 },
        interactionTile: { row: 6, col: 4 },
        targetRoomId: 'living',
      },
    ],
  },

  living: {
    roomId: 'living',
    name: 'Phòng Khách & Nghỉ Ngơi',
    description: 'Sofa tâm sự/Podcast, giường ngủ qua ngày, tủ đồ 360° và Cửa Chính đi Ngoại Cảnh.',
    gridSize: ROOM_GRID_SIZE,
    spawnTile: { row: 4, col: 4 },
    slots: [
      {
        slotId: 'sofa',
        label: 'Sofa Phòng Khách',
        allowedCategories: ['furniture'],
        defaultItemId: 'furn_sofa_basic',
        tile: { row: 2, col: 2 },
        interactionTile: { row: 3, col: 2 },
        popupMenuId: 'sofa_menu',
        actions: [
          {
            id: 'film_sofa',
            label: 'Quay Podcast / Tâm sự trên Sofa',
            actionType: 'START_FILMING_BATCH',
            filmingContext: 'sofa',
          },
          {
            id: 'rest_sofa',
            label: 'Thư giãn / Chữa lành',
            actionType: 'REST',
          },
          {
            id: 'social_friends',
            label: 'Gặp gỡ Bạn bè / Gia đình',
            actionType: 'SOCIALIZE',
          },
        ],
      },
      {
        slotId: 'bed',
        label: 'Giường Nghỉ Ngơi',
        allowedCategories: ['furniture'],
        defaultItemId: 'furn_bed_cozy',
        tile: { row: 1, col: 6 },
        interactionTile: { row: 2, col: 5 },
        popupMenuId: 'bed_sleep_menu',
        actions: [
          {
            id: 'sleep_bed',
            label: 'Đi Ngủ sang ngày hôm sau',
            actionType: 'SLEEP_NEXT_DAY',
          },
          {
            id: 'nap_bed',
            label: 'Chợp mắt 1 buổi',
            actionType: 'REST',
          },
        ],
      },
      {
        slotId: 'wardrobe',
        label: 'Gương & Tủ Đồ 360°',
        allowedCategories: ['decor'],
        tile: { row: 5, col: 1 },
        interactionTile: { row: 5, col: 2 },
        popupMenuId: 'wardrobe_menu',
        actions: [
          {
            id: 'open_wardrobe_360',
            label: 'Mở Tủ Đồ 360° & Chụp Avatar',
            actionType: 'OPEN_WARDROBE',
          },
        ],
      },
      {
        slotId: 'living_decor',
        label: 'Góc Cây Xanh / Kệ Nút Bạc',
        allowedCategories: ['decor'],
        tile: { row: 1, col: 4 },
        interactionTile: { row: 2, col: 4 },
        popupMenuId: 'decor_slot',
        actions: [
          {
            id: 'decor_living',
            label: 'Bày trí Phòng Khách',
            actionType: 'OPEN_DECOR_SHOP',
          },
        ],
      },
    ],
    doors: [
      {
        doorId: 'door_living_to_studio',
        label: 'Vào Phòng Studio',
        tile: { row: 0, col: 4 },
        interactionTile: { row: 1, col: 4 },
        targetRoomId: 'studio',
      },
      {
        doorId: 'door_living_to_kitchen',
        label: 'Sang Nhà Bếp',
        tile: { row: 4, col: 7 },
        interactionTile: { row: 4, col: 6 },
        targetRoomId: 'kitchen',
      },
      {
        doorId: 'front_door',
        label: 'Cửa Chính · Đi Quay Ngoại Cảnh',
        tile: { row: 7, col: 4 },
        interactionTile: { row: 6, col: 4 },
        targetRoomId: null,
        opensOutdoorTrip: true,
        popupMenuId: 'front_door_outdoor',
      },
    ],
  },

  kitchen: {
    roomId: 'kitchen',
    name: 'Nhà Bếp & Góc Ẩm Thực',
    description: 'Bàn bếp quay Nấu ăn/Mukbang và tủ lạnh lưu trữ đồ ăn hồi Độ No.',
    gridSize: ROOM_GRID_SIZE,
    spawnTile: { row: 4, col: 3 },
    slots: [
      {
        slotId: 'counter',
        label: 'Bàn Bếp & Góc Mukbang',
        allowedCategories: ['furniture'],
        defaultItemId: 'furn_kitchen_basic',
        tile: { row: 1, col: 3 },
        interactionTile: { row: 2, col: 3 },
        popupMenuId: 'kitchen_cook_menu',
        actions: [
          {
            id: 'film_kitchen',
            label: 'Quay Nấu ăn / Mukbang',
            actionType: 'START_FILMING_BATCH',
            filmingContext: 'kitchen',
          },
        ],
      },
      {
        slotId: 'fridge',
        label: 'Tủ Lạnh & Đồ Ăn',
        allowedCategories: ['furniture'],
        defaultItemId: 'furn_fridge_basic',
        tile: { row: 1, col: 6 },
        interactionTile: { row: 2, col: 6 },
        popupMenuId: 'fridge_meal_menu',
        actions: [
          {
            id: 'eat_meal',
            label: 'Ăn đồ trong tủ lạnh',
            actionType: 'EAT_MEAL',
          },
          {
            id: 'buy_meal',
            label: 'Đi chợ / Mua đồ ăn',
            actionType: 'BUY_MEAL',
          },
        ],
      },
      {
        slotId: 'kitchen_decor',
        label: 'Kệ Gia Vị / Quầy Cà Phê',
        allowedCategories: ['decor'],
        tile: { row: 5, col: 6 },
        interactionTile: { row: 5, col: 5 },
        popupMenuId: 'decor_slot',
        actions: [
          {
            id: 'decor_kitchen',
            label: 'Trang trí Nhà Bếp',
            actionType: 'OPEN_DECOR_SHOP',
          },
        ],
      },
    ],
    doors: [
      {
        doorId: 'door_kitchen_to_living',
        label: 'Về Phòng Khách',
        tile: { row: 4, col: 0 },
        interactionTile: { row: 4, col: 1 },
        targetRoomId: 'living',
      },
    ],
  },
};

export function getRoomConfig(roomId: RoomId): RoomConfig {
  return ROOM_CONFIGS[roomId];
}

// ---------------------------------------------------------------------------
// Room Atmosphere & Minimap Notifications (`getRoomAtmosphere`)
// ---------------------------------------------------------------------------

export type RoomClutterLevel = 'clean' | 'light' | 'messy' | 'chaotic';

export interface RoomTrophyItem {
  readonly id: string;
  readonly label: string;
  readonly tier: 'bronze' | 'silver' | 'gold' | 'legacy';
  readonly roomId: RoomId;
}

export interface RoomLightingState {
  readonly timeSlot: TimeSlot;
  readonly label: string;
  readonly skyColor: string;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly ambientColor: string;
  readonly ambientIntensity: number;
  readonly indoorLampsOn: boolean;
}

export interface RoomNotificationBadge {
  readonly reason: string;
  readonly priority: 'info' | 'warning';
}

export interface RoomAtmosphere {
  readonly clutterLevel: RoomClutterLevel;
  readonly clutterCount: number;
  readonly canTidyClutter: boolean;
  readonly trophies: ReadonlyArray<RoomTrophyItem>;
  readonly lighting: RoomLightingState;
  readonly minimapBadges: Readonly<Record<RoomId, RoomNotificationBadge | null>>;
}

const LIGHTING_BY_SLOT: Readonly<Record<TimeSlot, RoomLightingState>> = {
  morning: {
    timeSlot: 'morning',
    label: 'Nắng sớm trong trẻo',
    skyColor: '#D8EEFF',
    sunColor: '#FFF3D6',
    sunIntensity: 1.05,
    ambientColor: '#E9F2FA',
    ambientIntensity: 0.72,
    indoorLampsOn: false,
  },
  noon: {
    timeSlot: 'noon',
    label: 'Nắng trưa rực rỡ',
    skyColor: '#BFE4FF',
    sunColor: '#FFFFFF',
    sunIntensity: 1.25,
    ambientColor: '#F6F9FC',
    ambientIntensity: 0.85,
    indoorLampsOn: false,
  },
  afternoon: {
    timeSlot: 'afternoon',
    label: 'Nắng chiều hoàng hôn ấm',
    skyColor: '#FCD5B5',
    sunColor: '#FFB978',
    sunIntensity: 0.95,
    ambientColor: '#F5E1CE',
    ambientIntensity: 0.68,
    indoorLampsOn: false,
  },
  night: {
    timeSlot: 'night',
    label: 'Đêm tối bật đèn phòng ấm',
    skyColor: '#1E293B',
    sunColor: '#94A3B8',
    sunIntensity: 0.2,
    ambientColor: '#334155',
    ambientIntensity: 0.42,
    indoorLampsOn: true,
  },
};

/**
 * Computes live 3D room visual atmosphere & minimap notification dots purely from `RunState` (+ optional `MetaSaveState`).
 */
export function getRoomAtmosphere(
  state: RunState,
  metaState?: MetaSaveState,
): RoomAtmosphere {
  const stress = state.creator.vitals.stress;
  const stamina = getStamina(state.creator);
  const hunger = getHunger(state.creator);
  const counters = getDailyCounters(state);
  const timeSlot = getTimeSlot(state);

  // 1. Clutter level driven by Stress (tidying once today resets visible clutter to clean)
  let clutterLevel: RoomClutterLevel = 'clean';
  let clutterCount = 0;
  if (!counters.roomTidiedToday) {
    if (stress >= 75) {
      clutterLevel = 'chaotic';
      clutterCount = 6;
    } else if (stress >= 50) {
      clutterLevel = 'messy';
      clutterCount = 4;
    } else if (stress >= 30) {
      clutterLevel = 'light';
      clutterCount = 2;
    }
  }
  const canTidyClutter = !counters.roomTidiedToday && (stress >= 25 || clutterCount > 0);

  // 2. Trophies & Play Buttons based on Subscribers / Monetization / Legacy runs
  const trophies: RoomTrophyItem[] = [];
  const { channel } = state.creator;
  if (channel.monetizedPlatforms.youtube || channel.monetizedPlatforms.tiktok) {
    trophies.push({
      id: 'trophy_monetized',
      label: 'Chứng nhận Bật Kiếm Tiền',
      tier: 'bronze',
      roomId: 'studio',
    });
  }
  if (channel.peakSubscribers >= 10_000) {
    trophies.push({
      id: 'trophy_10k_rising',
      label: 'Cúp Creator 10K Sub',
      tier: 'bronze',
      roomId: 'studio',
    });
  }
  if (channel.peakSubscribers >= 100_000) {
    trophies.push({
      id: 'trophy_silver_play',
      label: 'Nút Bạc 100K Subscribers',
      tier: 'silver',
      roomId: 'living',
    });
  }
  if (channel.peakSubscribers >= 1_000_000) {
    trophies.push({
      id: 'trophy_gold_play',
      label: 'Nút Vàng 1M Subscribers',
      tier: 'gold',
      roomId: 'living',
    });
  }
  const completedRuns = metaState?.totalRunsCompleted ?? Math.max(0, state.runNumber - 1);
  if (completedRuns >= 1) {
    trophies.push({
      id: 'trophy_legacy_crest',
      label: `Huy hiệu Di Sản Kiếp ${state.runNumber}`,
      tier: 'legacy',
      roomId: 'living',
    });
  }

  // 3. Lighting by current 4-slot time of day
  const lighting = LIGHTING_BY_SLOT[timeSlot];

  // 4. Minimap badges for the 3 rooms
  let studioBadge: RoomNotificationBadge | null = null;
  if (state.pendingDevelopmentDraft) {
    studioBadge = { reason: 'Có Thẻ Phát Triển mới!', priority: 'warning' };
  } else if (state.pendingBookingOffer) {
    studioBadge = { reason: 'Có đề nghị Booking mới', priority: 'info' };
  } else if ((state.sourceLibrary?.length ?? 0) >= 2) {
    studioBadge = {
      reason: `Đủ ${state.sourceLibrary?.length} Source để dựng clip`,
      priority: 'info',
    };
  } else if (canTidyClutter && clutterCount >= 4) {
    studioBadge = { reason: 'Góc làm việc bừa bộn — nên dọn dẹp', priority: 'warning' };
  }

  let livingBadge: RoomNotificationBadge | null = null;
  if (state.pendingEvent) {
    livingBadge = { reason: `Sự kiện: ${state.pendingEvent.title}`, priority: 'warning' };
  } else if (stamina <= 25 || timeSlot === 'night') {
    livingBadge = { reason: 'Nên về giường Đi Ngủ hồi thể lực', priority: 'warning' };
  } else if (stress >= 65) {
    livingBadge = { reason: 'Stress cao — nghỉ ngơi trên Sofa', priority: 'warning' };
  }

  let kitchenBadge: RoomNotificationBadge | null = null;
  if (hunger <= 25) {
    kitchenBadge = { reason: 'Rất đói! Hãy vào bếp ăn ngay', priority: 'warning' };
  } else if (hunger <= 45) {
    kitchenBadge = { reason: 'Bắt đầu đói — có thể ăn bữa chính', priority: 'info' };
  }

  return {
    clutterLevel,
    clutterCount,
    canTidyClutter,
    trophies,
    lighting,
    minimapBadges: {
      studio: studioBadge,
      living: livingBadge,
      kitchen: kitchenBadge,
    },
  };
}
