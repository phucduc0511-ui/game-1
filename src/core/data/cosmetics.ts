import type { CatalogItem, CatalogItemCategory, CharacterLook, WardrobeAndDecorState } from '@game-types/index';

/**
 * Sprint 2B Wardrobe & 3-Room Furniture/Decor Catalog.
 * Includes starter items (price 0), cash-purchasable upgrades, and Legacy-unlocked exclusives:
 * - 7 hair styles, 6 outfits, 6 accessories (incl. none), 5 eyes, 4 eyebrows, 3 noses, 5 mouths
 * - 2-3 tiers/styles per main furniture & decor slot across `studio`, `living`, and `kitchen`
 * - 3 wall/floor themes
 *
 * All IDs align 1:1 with `src/ui/scene3d/assetManifest.ts` & `DEFAULT_CHARACTER_LOOK`.
 */
export const COSMETIC_CATALOG: ReadonlyArray<CatalogItem> = [
  // ---- Hair (7 styles, >= 6 required) ----
  {
    id: 'hair_short_neat',
    name: 'Tóc ngắn gọn gàng',
    category: 'hair',
    price: 0,
    defaultColor: '#2B2420',
    description: 'Kiểu tóc khởi đầu gọn gàng, thân thiện ống kính.',
  },
  {
    id: 'hair_bob_cozy',
    name: 'Tóc Bob mềm mại',
    category: 'hair',
    price: 0,
    defaultColor: '#3E2B22',
    description: 'Tóc ngang vai tự nhiên, hợp phong cách đời thường.',
  },
  {
    id: 'hair_long_wave',
    name: 'Tóc dài uốn sóng',
    category: 'hair',
    price: 180,
    defaultColor: '#4A2C22',
    description: 'Bồng bềnh, lên hình cực đẹp dưới ánh đèn studio.',
  },
  {
    id: 'hair_spiky_gamer',
    name: 'Tóc vuốt dựng cá tính',
    category: 'hair',
    price: 220,
    defaultColor: '#1E293B',
    description: 'Phong cách streamer năng động, sắc nét.',
  },
  {
    id: 'hair_bun_studio',
    name: 'Tóc búi cao gọn gàng',
    category: 'hair',
    price: 260,
    defaultColor: '#3B2820',
    description: 'Hợp khi nấu ăn trong bếp hoặc tập trung dựng clip.',
  },
  {
    id: 'hair_ponytail_travel',
    name: 'Tóc đuôi ngựa ngoại cảnh',
    category: 'hair',
    price: 300,
    defaultColor: '#5C3A28',
    description: 'Năng động cho những chuyến đi quay ngoại cảnh.',
  },
  {
    id: 'hair_legacy_prism',
    name: 'Tóc Highlight Di Sản',
    category: 'hair',
    price: 480,
    legacyRequiredId: 'innate_charisma',
    defaultColor: '#4F46E5',
    description: 'Kiểu tóc đặc quyền mở khóa qua Nâng cấp Di Sản Duyên Ống Kính.',
  },

  // ---- Eyebrows (4 styles) ----
  {
    id: 'brow_natural',
    name: 'Lông mày tự nhiên',
    category: 'eyebrow',
    price: 0,
    defaultColor: '#2B2420',
  },
  {
    id: 'brow_arched_bold',
    name: 'Lông mày sắc nét',
    category: 'eyebrow',
    price: 0,
    defaultColor: '#231F20',
  },
  {
    id: 'brow_soft_curve',
    name: 'Lông mày cong dịu dàng',
    category: 'eyebrow',
    price: 80,
    defaultColor: '#3A2D28',
  },
  {
    id: 'brow_determined',
    name: 'Lông mày quyết đoán',
    category: 'eyebrow',
    price: 110,
    defaultColor: '#1F1B18',
  },

  // ---- Eyes (5 styles) ----
  {
    id: 'eye_warm_round',
    name: 'Mắt tròn ấm áp',
    category: 'eye',
    price: 0,
    defaultColor: '#2C221E',
  },
  {
    id: 'eye_almond_sharp',
    name: 'Mắt hạnh nhân sắc sảo',
    category: 'eye',
    price: 0,
    defaultColor: '#1E293B',
  },
  {
    id: 'eye_chill_half',
    name: 'Mắt chill điềm tĩnh',
    category: 'eye',
    price: 100,
    defaultColor: '#374151',
  },
  {
    id: 'eye_sparkle_star',
    name: 'Mắt lấp lánh ánh sao',
    category: 'eye',
    price: 140,
    defaultColor: '#1D4ED8',
  },
  {
    id: 'eye_focus_pro',
    name: 'Ánh mắt đạo diễn',
    category: 'eye',
    price: 180,
    defaultColor: '#0F172A',
  },

  // ---- Noses (3 styles) ----
  {
    id: 'nose_soft',
    name: 'Mũi mềm hài hòa',
    category: 'nose',
    price: 0,
    defaultColor: '#E5B48C',
  },
  {
    id: 'nose_button',
    name: 'Mũi tròn dễ thương',
    category: 'nose',
    price: 0,
    defaultColor: '#E5B48C',
  },
  {
    id: 'nose_sharp',
    name: 'Mũi cao thanh thoát',
    category: 'nose',
    price: 90,
    defaultColor: '#E2AF86',
  },

  // ---- Mouths (5 styles) ----
  {
    id: 'mouth_smile',
    name: 'Cười mỉm thân thiện',
    category: 'mouth',
    price: 0,
    defaultColor: '#B85C5C',
  },
  {
    id: 'mouth_grin_big',
    name: 'Cười tươi năng lượng',
    category: 'mouth',
    price: 0,
    defaultColor: '#C45B5B',
  },
  {
    id: 'mouth_calm_line',
    name: 'Nét điềm đạm',
    category: 'mouth',
    price: 80,
    defaultColor: '#A85555',
  },
  {
    id: 'mouth_cat_w',
    name: 'Cười tinh nghịch',
    category: 'mouth',
    price: 120,
    defaultColor: '#C96363',
  },
  {
    id: 'mouth_laugh_open',
    name: 'Cười thả ga hào hứng',
    category: 'mouth',
    price: 140,
    defaultColor: '#D15B5B',
  },

  // ---- Outfits (6 styles, >= 4 required) ----
  {
    id: 'outfit_hoodie_casual',
    name: 'Áo Hoodie Năng Động',
    category: 'outfit',
    price: 0,
    defaultColor: '#2E7CC8',
    description: 'Hoodie khởi đầu thoải mái cả ngày dài.',
  },
  {
    id: 'outfit_tee_home',
    name: 'Áo Thun Ở Nhà Thoải Mái',
    category: 'outfit',
    price: 0,
    defaultColor: '#64748B',
    description: 'Nhẹ nhàng khi tâm sự trên Sofa hoặc ở nhà.',
  },
  {
    id: 'outfit_streetwear',
    name: 'Áo Khoác Streetwear',
    category: 'outfit',
    price: 280,
    defaultColor: '#C95B3C',
    description: 'Phong cách đường phố cực bắt mắt khi quay ngoại cảnh.',
  },
  {
    id: 'outfit_chef_apron',
    name: 'Tạp Dề Đầu Bếp Studio',
    category: 'outfit',
    price: 240,
    defaultColor: '#D97706',
    roomHint: 'kitchen',
    description: 'Đúng chất Creator Ẩm thực / Mukbang.',
  },
  {
    id: 'outfit_blazer_pro',
    name: 'Blazer Reviewer Chuyên Nghiệp',
    category: 'outfit',
    price: 520,
    defaultColor: '#2F5D73',
    description: 'Tạo cảm giác uy tín cao khi review và nhận Booking.',
  },
  {
    id: 'outfit_legacy_jacket',
    name: 'Áo Khoác Huyền Thoại Di Sản',
    category: 'outfit',
    price: 750,
    legacyRequiredId: 'starting_cash',
    defaultColor: '#0F766E',
    description: 'Trang phục đặc quyền mở khóa qua Di Sản Quỹ Khởi Nghiệp.',
  },

  // ---- Accessories (6 items incl. none, >= 4 required) ----
  {
    id: 'acc_none',
    name: 'Không đeo phụ kiện',
    category: 'accessory',
    price: 0,
    defaultColor: '#94A3B8',
  },
  {
    id: 'acc_glasses_round',
    name: 'Kính Tròn Tri Thức',
    category: 'accessory',
    price: 140,
    defaultColor: '#334155',
    description: 'Nhấn nhá vẻ chuyên môn và dễ mến.',
  },
  {
    id: 'acc_headset_streamer',
    name: 'Tai Nghe Streamer LED',
    category: 'accessory',
    price: 260,
    defaultColor: '#46B94E',
    description: 'Đậm chất góc bàn PC gaming & livestream.',
  },
  {
    id: 'acc_cap_outdoor',
    name: 'Mũ Lưỡi Trai Ngoại Cảnh',
    category: 'accessory',
    price: 180,
    defaultColor: '#B45309',
    description: 'Gọn gàng, chắn nắng cho các chuyến đi quay xa.',
  },
  {
    id: 'acc_camera_strap',
    name: 'Dây Đeo Máy Ảnh Vlog',
    category: 'accessory',
    price: 320,
    defaultColor: '#1E293B',
    description: 'Sẵn sàng bấm máy mọi khoảnh khắc đời thường.',
  },
  {
    id: 'acc_legacy_earpiece',
    name: 'Tai Nghe Đạo Diễn Di Sản',
    category: 'accessory',
    price: 580,
    legacyRequiredId: 'innate_seo',
    defaultColor: '#F59E0B',
    description: 'Phụ kiện đặc quyền mở khóa qua Di Sản Nhạy Thuật Toán.',
  },

  // ---- Studio Room Furniture & Decor (2-3 tiers per main slot) ----
  {
    id: 'furn_desk_basic',
    name: 'Bàn PC Quay Dựng Cơ Bản',
    category: 'furniture',
    price: 0,
    defaultColor: '#C69363',
    roomHint: 'studio',
  },
  {
    id: 'furn_desk_dual_monitor',
    name: 'Bàn PC 2 Màn Hình Dựng Phim',
    category: 'furniture',
    price: 450,
    defaultColor: '#8B5E3C',
    roomHint: 'studio',
  },
  {
    id: 'furn_desk_pro_battlestation',
    name: 'Bàn Workstation Creator Pro',
    category: 'furniture',
    price: 1_100,
    legacyRequiredId: 'starter_gear',
    defaultColor: '#334155',
    roomHint: 'studio',
  },
  {
    id: 'furn_tripod_basic',
    name: 'Chân Máy & Đèn Ring Cơ Bản',
    category: 'lighting_prop',
    price: 0,
    defaultColor: '#334155',
    roomHint: 'studio',
  },
  {
    id: 'furn_tripod_softbox',
    name: 'Bộ Chân Máy Softbox Kép',
    category: 'lighting_prop',
    price: 420,
    defaultColor: '#475569',
    roomHint: 'studio',
  },
  {
    id: 'furn_tripod_cinema',
    name: 'Hệ Đèn Cinema & Teleprompter',
    category: 'lighting_prop',
    price: 960,
    defaultColor: '#1E293B',
    roomHint: 'studio',
  },
  {
    id: 'decor_neon_studio',
    name: 'Đèn Neon "ON AIR"',
    category: 'decor',
    price: 260,
    defaultColor: '#FF6B4A',
    roomHint: 'studio',
  },
  {
    id: 'decor_acoustic_panels',
    name: 'Tấm Tiêu Âm Gỗ Ấm',
    category: 'decor',
    price: 360,
    defaultColor: '#A67C52',
    roomHint: 'studio',
  },
  {
    id: 'decor_led_hex_wall',
    name: 'Tường Đèn Lục Giác RGB',
    category: 'decor',
    price: 620,
    legacyRequiredId: 'innate_editing',
    defaultColor: '#38BDF8',
    roomHint: 'studio',
  },

  // ---- Living Room Furniture & Decor (2-3 tiers per main slot) ----
  {
    id: 'furn_sofa_basic',
    name: 'Sofa Phòng Khách Ấm Cúng',
    category: 'furniture',
    price: 0,
    defaultColor: '#4E86A8',
    roomHint: 'living',
  },
  {
    id: 'furn_sofa_lshape',
    name: 'Sofa Chữ L Vải Bố Cao Cấp',
    category: 'furniture',
    price: 520,
    defaultColor: '#3B6E8C',
    roomHint: 'living',
  },
  {
    id: 'furn_sofa_podcast_lounge',
    name: 'Góc Sofa Podcast Sang Trọng',
    category: 'furniture',
    price: 980,
    legacyRequiredId: 'unlock_podcast',
    defaultColor: '#7C4D3B',
    roomHint: 'living',
  },
  {
    id: 'furn_bed_cozy',
    name: 'Giường Nghỉ Ngơi Gọn Gàng',
    category: 'furniture',
    price: 0,
    defaultColor: '#E5D3B3',
    roomHint: 'living',
  },
  {
    id: 'furn_bed_loft_premium',
    name: 'Giường Nệm Cao Su Hồi Sức',
    category: 'furniture',
    price: 680,
    defaultColor: '#D6B98C',
    roomHint: 'living',
  },
  {
    id: 'decor_plant_monstera',
    name: 'Chậu Cây Monstera Xanh Mát',
    category: 'decor',
    price: 160,
    defaultColor: '#46B94E',
    roomHint: 'living',
  },
  {
    id: 'decor_bookshelf_wood',
    name: 'Kệ Sách & Tủ Cúp Nút Bạc',
    category: 'decor',
    price: 240,
    defaultColor: '#B57F50',
    roomHint: 'living',
  },
  {
    id: 'decor_trophy_case',
    name: 'Tủ Kính Trưng Bày Di Sản',
    category: 'decor',
    price: 460,
    defaultColor: '#D4A373',
    roomHint: 'living',
  },

  // ---- Kitchen Furniture & Decor (2-3 tiers per main slot) ----
  {
    id: 'furn_kitchen_basic',
    name: 'Bàn Bếp & Góc Mukbang Cơ Bản',
    category: 'furniture',
    price: 0,
    defaultColor: '#E8DFD1',
    roomHint: 'kitchen',
  },
  {
    id: 'furn_kitchen_island',
    name: 'Đảo Bếp Đá Sáng Quay Ẩm Thực',
    category: 'furniture',
    price: 580,
    defaultColor: '#D8CFC2',
    roomHint: 'kitchen',
  },
  {
    id: 'furn_kitchen_chef_studio',
    name: 'Bếp Studio Đầu Bếp Chuyên Nghiệp',
    category: 'furniture',
    price: 1_200,
    legacyRequiredId: 'unlock_cooking',
    defaultColor: '#B8A898',
    roomHint: 'kitchen',
  },
  {
    id: 'furn_fridge_basic',
    name: 'Tủ Lạnh Chứa Đồ Ăn Cơ Bản',
    category: 'furniture',
    price: 0,
    defaultColor: '#DCE8F2',
    roomHint: 'kitchen',
  },
  {
    id: 'furn_fridge_smart_double',
    name: 'Tủ Lạnh 2 Cánh Thông Minh',
    category: 'furniture',
    price: 490,
    defaultColor: '#CBD5E1',
    roomHint: 'kitchen',
  },
  {
    id: 'decor_spice_rack',
    name: 'Kệ Gia Vị & Nồi Đất Gốm',
    category: 'decor',
    price: 150,
    defaultColor: '#C27849',
    roomHint: 'kitchen',
  },
  {
    id: 'decor_coffee_bar',
    name: 'Góc Pha Cà Phê Pour-Over',
    category: 'decor',
    price: 340,
    defaultColor: '#6F4E37',
    roomHint: 'kitchen',
  },

  // ---- Wall / Floor Themes ----
  {
    id: 'theme_warm_wood',
    name: 'Tường Kem & Sàn Gỗ Ấm',
    category: 'wall_floor',
    price: 0,
    defaultColor: '#F4EDE2',
  },
  {
    id: 'theme_minimal_sage',
    name: 'Tường Xanh Xô Thơm Tối Giản',
    category: 'wall_floor',
    price: 220,
    defaultColor: '#DCE5DC',
  },
  {
    id: 'theme_studio_slate',
    name: 'Tường Xám Studio Hiện Đại',
    category: 'wall_floor',
    price: 380,
    defaultColor: '#D5DCE4',
  },
];

const COSMETIC_BY_ID = new Map<string, CatalogItem>(COSMETIC_CATALOG.map((item) => [item.id, item]));

export function findCatalogItem(itemId: string): CatalogItem | undefined {
  return COSMETIC_BY_ID.get(itemId);
}

export function getCatalogItemsByCategory(
  category: CatalogItemCategory,
): ReadonlyArray<CatalogItem> {
  return COSMETIC_CATALOG.filter((item) => item.category === category);
}

/** Starter item IDs owned automatically at the beginning of a run (all price === 0 items). */
export const STARTER_COSMETIC_IDS: ReadonlyArray<string> = COSMETIC_CATALOG.filter(
  (item) => item.price === 0 && !item.legacyRequiredId,
).map((item) => item.id);

export const DEFAULT_CHARACTER_LOOK: CharacterLook = {
  skinColor: '#F3C9A5',
  hairId: 'hair_short_neat',
  hairColor: '#2B2420',
  eyebrowId: 'brow_natural',
  eyeId: 'eye_warm_round',
  noseId: 'nose_soft',
  mouthId: 'mouth_smile',
  outfitId: 'outfit_hoodie_casual',
  outfitColor: '#2E7CC8',
  accessoryId: 'acc_none',
};

export function createDefaultWardrobeAndDecorState(): WardrobeAndDecorState {
  return {
    ownedIds: [...STARTER_COSMETIC_IDS],
    activeLook: DEFAULT_CHARACTER_LOOK,
    roomLayouts: {
      studio: {
        roomId: 'studio',
        wallColor: '#F4EDE2',
        floorColor: '#C99B6B',
        slots: {
          desk: { slotId: 'desk', itemId: 'furn_desk_basic' },
          tripod: { slotId: 'tripod', itemId: 'furn_tripod_basic' },
        },
      },
      living: {
        roomId: 'living',
        wallColor: '#F6F1E7',
        floorColor: '#CFA57A',
        slots: {
          sofa: { slotId: 'sofa', itemId: 'furn_sofa_basic' },
          bed: { slotId: 'bed', itemId: 'furn_bed_cozy' },
        },
      },
      kitchen: {
        roomId: 'kitchen',
        wallColor: '#F2EFE9',
        floorColor: '#D6C7B2',
        slots: {
          counter: { slotId: 'counter', itemId: 'furn_kitchen_basic' },
          fridge: { slotId: 'fridge', itemId: 'furn_fridge_basic' },
        },
      },
    },
    currentRoomId: 'studio',
  };
}
