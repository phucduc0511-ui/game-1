import type { RoomId } from '@game-types/index';

export interface TargetSlotSize {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
}

export type ProceduralFallbackPreset =
  | 'character_base'
  | 'hair_short'
  | 'hair_long'
  | 'hair_spiky'
  | 'outfit_hoodie'
  | 'outfit_street'
  | 'outfit_blazer'
  | 'accessory_glasses'
  | 'accessory_headset'
  | 'desk_pc'
  | 'tripod_ringlight'
  | 'sofa_cozy'
  | 'kitchen_counter'
  | 'fridge_unit'
  | 'plant_pot'
  | 'neon_sign'
  | 'bookshelf'
  | 'bed_frame';

export interface Scene3DAssetEntry {
  readonly id: string;
  readonly label: string;
  readonly kind: 'character_part' | 'furniture' | 'decor';
  /** Procedural Three.js primitive builder preset used as instant placeholder / fallback */
  readonly fallbackPreset: ProceduralFallbackPreset;
  /** External CC0 GLB/GLTF path resolved via import.meta.env.BASE_URL (Vercel + GitHub Pages safe) */
  readonly glbUrl?: string;
  readonly defaultColor: string;
  readonly targetSize: TargetSlotSize;
  readonly roomHint?: RoomId;
  /** Optional Y rotation in radians to orient Kenney models toward room interior */
  readonly rotateY?: number;
}

const MODEL_BASE = `${import.meta.env.BASE_URL}models`;

/**
 * Curated CC0 Kenney Mini Characters mapping by outfit/style ID.
 * All 4 files exist in `public/models/character/`.
 */
export const CHARACTER_GLTF_BY_OUTFIT: Readonly<Record<string, string>> = {
  outfit_hoodie_casual: `${MODEL_BASE}/character/character-male-a.gltf`,
  outfit_tee_home: `${MODEL_BASE}/character/character-female-a.gltf`,
  outfit_streetwear: `${MODEL_BASE}/character/character-male-c.gltf`,
  outfit_chef_apron: `${MODEL_BASE}/character/character-female-a.gltf`,
  outfit_blazer_pro: `${MODEL_BASE}/character/character-female-c.gltf`,
  outfit_legacy_jacket: `${MODEL_BASE}/character/character-male-c.gltf`,
};

export function getCharacterGlbUrlForOutfit(outfitId: string): string {
  return (
    CHARACTER_GLTF_BY_OUTFIT[outfitId] ?? `${MODEL_BASE}/character/character-male-a.gltf`
  );
}

/**
 * Unified 3D asset registry for Sprint 2B (Direction A: Warm Stylized Matte Comic 3D).
 * Maps every catalog item ID to our curated CC0 Kenney `.glb`/`.gltf` files in `public/models/`
 * with instant procedural Three.js fallback if loading is pending or offline.
 */
export const SCENE_3D_ASSET_MANIFEST: Readonly<Record<string, Scene3DAssetEntry>> = {
  // --- Character Base & Outfits ---
  character_creator_base: {
    id: 'character_creator_base',
    label: 'Nhân vật Creator 3D',
    kind: 'character_part',
    fallbackPreset: 'character_base',
    glbUrl: `${MODEL_BASE}/character/character-male-a.gltf`,
    defaultColor: '#F3C9A5',
    targetSize: { width: 0.72, height: 1.55, depth: 0.56 },
  },
  outfit_hoodie_casual: {
    id: 'outfit_hoodie_casual',
    label: 'Áo Hoodie Năng Động',
    kind: 'character_part',
    fallbackPreset: 'outfit_hoodie',
    glbUrl: `${MODEL_BASE}/character/character-male-a.gltf`,
    defaultColor: '#2E7CC8',
    targetSize: { width: 0.72, height: 1.55, depth: 0.56 },
  },
  outfit_tee_home: {
    id: 'outfit_tee_home',
    label: 'Áo Thun Ở Nhà Thoải Mái',
    kind: 'character_part',
    fallbackPreset: 'outfit_hoodie',
    glbUrl: `${MODEL_BASE}/character/character-female-a.gltf`,
    defaultColor: '#D89B62',
    targetSize: { width: 0.72, height: 1.55, depth: 0.56 },
  },
  outfit_streetwear: {
    id: 'outfit_streetwear',
    label: 'Áo Khoác Streetwear',
    kind: 'character_part',
    fallbackPreset: 'outfit_street',
    glbUrl: `${MODEL_BASE}/character/character-male-c.gltf`,
    defaultColor: '#C95B3C',
    targetSize: { width: 0.72, height: 1.55, depth: 0.56 },
  },
  outfit_chef_apron: {
    id: 'outfit_chef_apron',
    label: 'Tạp Dề Đầu Bếp Mukbang',
    kind: 'character_part',
    fallbackPreset: 'outfit_hoodie',
    glbUrl: `${MODEL_BASE}/character/character-female-a.gltf`,
    defaultColor: '#C95B3C',
    targetSize: { width: 0.72, height: 1.55, depth: 0.56 },
  },
  outfit_blazer_pro: {
    id: 'outfit_blazer_pro',
    label: 'Blazer Reviewer Chuyên Nghiệp',
    kind: 'character_part',
    fallbackPreset: 'outfit_blazer',
    glbUrl: `${MODEL_BASE}/character/character-female-c.gltf`,
    defaultColor: '#2F7D95',
    targetSize: { width: 0.72, height: 1.55, depth: 0.56 },
  },
  outfit_legacy_jacket: {
    id: 'outfit_legacy_jacket',
    label: 'Áo Khoác Di Sản Creator',
    kind: 'character_part',
    fallbackPreset: 'outfit_street',
    glbUrl: `${MODEL_BASE}/character/character-male-c.gltf`,
    defaultColor: '#D89B62',
    targetSize: { width: 0.72, height: 1.55, depth: 0.56 },
  },

  // --- Room 1: Studio ---
  furn_desk_basic: {
    id: 'furn_desk_basic',
    label: 'Bàn PC Quay Dựng',
    kind: 'furniture',
    fallbackPreset: 'desk_pc',
    glbUrl: `${MODEL_BASE}/furniture/desk.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 1.55, height: 1.15, depth: 0.9 },
    roomHint: 'studio',
  },
  furn_desk_dual_monitor: {
    id: 'furn_desk_dual_monitor',
    label: 'Bàn PC 2 Màn Hình',
    kind: 'furniture',
    fallbackPreset: 'desk_pc',
    glbUrl: `${MODEL_BASE}/furniture/deskCorner.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 1.7, height: 1.2, depth: 1.1 },
    roomHint: 'studio',
  },
  furn_desk_pro_battlestation: {
    id: 'furn_desk_pro_battlestation',
    label: 'Bàn Dựng Studio Pro',
    kind: 'furniture',
    fallbackPreset: 'desk_pc',
    glbUrl: `${MODEL_BASE}/furniture/deskCorner.glb`,
    defaultColor: '#C95B3C',
    targetSize: { width: 1.75, height: 1.25, depth: 1.15 },
    roomHint: 'studio',
  },
  furn_tripod_basic: {
    id: 'furn_tripod_basic',
    label: 'Chân Máy & Đèn Ring',
    kind: 'furniture',
    fallbackPreset: 'tripod_ringlight',
    glbUrl: `${MODEL_BASE}/furniture/lampRoundFloor.glb`,
    defaultColor: '#3F5164',
    targetSize: { width: 0.65, height: 1.6, depth: 0.65 },
    roomHint: 'studio',
  },
  furn_tripod_softbox: {
    id: 'furn_tripod_softbox',
    label: 'Đèn Softbox Studio',
    kind: 'furniture',
    fallbackPreset: 'tripod_ringlight',
    glbUrl: `${MODEL_BASE}/furniture/lampSquareFloor.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 0.72, height: 1.65, depth: 0.72 },
    roomHint: 'studio',
  },
  furn_tripod_cinema: {
    id: 'furn_tripod_cinema',
    label: 'Giàn Đèn Cinema Pro',
    kind: 'furniture',
    fallbackPreset: 'tripod_ringlight',
    glbUrl: `${MODEL_BASE}/furniture/lampSquareFloor.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 0.78, height: 1.75, depth: 0.78 },
    roomHint: 'studio',
  },
  decor_neon_studio: {
    id: 'decor_neon_studio',
    label: 'Kệ Đèn & Màn Hình Studio',
    kind: 'decor',
    fallbackPreset: 'neon_sign',
    glbUrl: `${MODEL_BASE}/furniture/televisionModern.glb`,
    defaultColor: '#C95B3C',
    targetSize: { width: 1.05, height: 0.85, depth: 0.45 },
    roomHint: 'studio',
  },
  decor_acoustic_panels: {
    id: 'decor_acoustic_panels',
    label: 'Kệ Cách Âm & Sách Studio',
    kind: 'decor',
    fallbackPreset: 'bookshelf',
    glbUrl: `${MODEL_BASE}/furniture/bookcaseOpen.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 1.05, height: 1.55, depth: 0.45 },
    roomHint: 'studio',
  },
  decor_led_hex_wall: {
    id: 'decor_led_hex_wall',
    label: 'Kệ Trưng Bày Studio',
    kind: 'decor',
    fallbackPreset: 'bookshelf',
    glbUrl: `${MODEL_BASE}/furniture/bookcaseOpen.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 1.1, height: 1.6, depth: 0.45 },
    roomHint: 'studio',
  },

  // --- Room 2: Living / Chill ---
  furn_sofa_basic: {
    id: 'furn_sofa_basic',
    label: 'Sofa Phòng Khách',
    kind: 'furniture',
    fallbackPreset: 'sofa_cozy',
    glbUrl: `${MODEL_BASE}/furniture/loungeSofa.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 1.8, height: 0.9, depth: 0.95 },
    roomHint: 'living',
  },
  furn_sofa_lshape: {
    id: 'furn_sofa_lshape',
    label: 'Sofa Góc Thư Giãn',
    kind: 'furniture',
    fallbackPreset: 'sofa_cozy',
    glbUrl: `${MODEL_BASE}/furniture/loungeDesignSofa.glb`,
    defaultColor: '#C95B3C',
    targetSize: { width: 1.9, height: 0.92, depth: 1.0 },
    roomHint: 'living',
  },
  furn_sofa_podcast_lounge: {
    id: 'furn_sofa_podcast_lounge',
    label: 'Sofa Podcast Cao Cấp',
    kind: 'furniture',
    fallbackPreset: 'sofa_cozy',
    glbUrl: `${MODEL_BASE}/furniture/loungeDesignSofa.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 1.95, height: 0.95, depth: 1.0 },
    roomHint: 'living',
  },
  furn_bed_cozy: {
    id: 'furn_bed_cozy',
    label: 'Giường Nghỉ Ngơi',
    kind: 'furniture',
    fallbackPreset: 'bed_frame',
    glbUrl: `${MODEL_BASE}/furniture/bedSingle.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 1.25, height: 0.78, depth: 1.85 },
    roomHint: 'living',
  },
  furn_bed_loft_premium: {
    id: 'furn_bed_loft_premium',
    label: 'Giường Đôi Cao Cấp',
    kind: 'furniture',
    fallbackPreset: 'bed_frame',
    glbUrl: `${MODEL_BASE}/furniture/bedDouble.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 1.65, height: 0.85, depth: 1.9 },
    roomHint: 'living',
  },
  wardrobe_mirror_unit: {
    id: 'wardrobe_mirror_unit',
    label: 'Tủ Đồ 360°',
    kind: 'decor',
    fallbackPreset: 'bookshelf',
    glbUrl: `${MODEL_BASE}/furniture/cabinetBedDrawer.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 0.95, height: 1.25, depth: 0.65 },
    roomHint: 'living',
  },
  decor_plant_monstera: {
    id: 'decor_plant_monstera',
    label: 'Chậu Cây Monstera',
    kind: 'decor',
    fallbackPreset: 'plant_pot',
    glbUrl: `${MODEL_BASE}/furniture/pottedPlant.glb`,
    defaultColor: '#46B94E',
    targetSize: { width: 0.65, height: 1.15, depth: 0.65 },
    roomHint: 'living',
  },
  decor_bookshelf_wood: {
    id: 'decor_bookshelf_wood',
    label: 'Kệ Sách & Nút Bạc',
    kind: 'decor',
    fallbackPreset: 'bookshelf',
    glbUrl: `${MODEL_BASE}/furniture/bookcaseOpen.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 1.05, height: 1.6, depth: 0.45 },
    roomHint: 'living',
  },
  decor_trophy_case: {
    id: 'decor_trophy_case',
    label: 'Tủ Trưng Bày Nút Bạc / Vàng',
    kind: 'decor',
    fallbackPreset: 'bookshelf',
    glbUrl: `${MODEL_BASE}/furniture/bookcaseOpen.glb`,
    defaultColor: '#C95B3C',
    targetSize: { width: 1.1, height: 1.65, depth: 0.45 },
    roomHint: 'living',
  },

  // --- Room 3: Kitchen / Mukbang ---
  furn_kitchen_basic: {
    id: 'furn_kitchen_basic',
    label: 'Bàn Bếp & Góc Mukbang',
    kind: 'furniture',
    fallbackPreset: 'kitchen_counter',
    glbUrl: `${MODEL_BASE}/furniture/kitchenCabinet.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 1.75, height: 1.0, depth: 0.85 },
    roomHint: 'kitchen',
  },
  furn_kitchen_island: {
    id: 'furn_kitchen_island',
    label: 'Bếp Nấu Ăn Chuyên Dụng',
    kind: 'furniture',
    fallbackPreset: 'kitchen_counter',
    glbUrl: `${MODEL_BASE}/furniture/kitchenStove.glb`,
    defaultColor: '#C95B3C',
    targetSize: { width: 1.75, height: 1.1, depth: 0.88 },
    roomHint: 'kitchen',
  },
  furn_kitchen_chef_studio: {
    id: 'furn_kitchen_chef_studio',
    label: 'Bếp Studio Đầu Bếp Pro',
    kind: 'furniture',
    fallbackPreset: 'kitchen_counter',
    glbUrl: `${MODEL_BASE}/furniture/kitchenStove.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 1.85, height: 1.15, depth: 0.9 },
    roomHint: 'kitchen',
  },
  furn_fridge_basic: {
    id: 'furn_fridge_basic',
    label: 'Tủ Lạnh Chứa Đồ Ăn',
    kind: 'furniture',
    fallbackPreset: 'fridge_unit',
    glbUrl: `${MODEL_BASE}/furniture/kitchenFridge.glb`,
    defaultColor: '#E5EEF5',
    targetSize: { width: 0.88, height: 1.75, depth: 0.82 },
    roomHint: 'kitchen',
  },
  furn_fridge_smart_double: {
    id: 'furn_fridge_smart_double',
    label: 'Tủ Lạnh Thông Minh 2 Cánh',
    kind: 'furniture',
    fallbackPreset: 'fridge_unit',
    glbUrl: `${MODEL_BASE}/furniture/kitchenFridge.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 0.96, height: 1.85, depth: 0.86 },
    roomHint: 'kitchen',
  },
  decor_spice_rack: {
    id: 'decor_spice_rack',
    label: 'Bàn Trà & Kệ Gia Vị',
    kind: 'decor',
    fallbackPreset: 'kitchen_counter',
    glbUrl: `${MODEL_BASE}/furniture/tableCoffee.glb`,
    defaultColor: '#D89B62',
    targetSize: { width: 0.95, height: 0.72, depth: 0.65 },
    roomHint: 'kitchen',
  },
  decor_coffee_bar: {
    id: 'decor_coffee_bar',
    label: 'Quầy Pha Cà Phê',
    kind: 'decor',
    fallbackPreset: 'kitchen_counter',
    glbUrl: `${MODEL_BASE}/furniture/kitchenCoffeeMachine.glb`,
    defaultColor: '#C95B3C',
    targetSize: { width: 0.8, height: 0.95, depth: 0.65 },
    roomHint: 'kitchen',
  },

  // --- Bonus studio accessories ---
  prop_desk_chair: {
    id: 'prop_desk_chair',
    label: 'Ghế Xoay Studio',
    kind: 'furniture',
    fallbackPreset: 'desk_pc',
    glbUrl: `${MODEL_BASE}/furniture/chairDesk.glb`,
    defaultColor: '#2F7D95',
    targetSize: { width: 0.65, height: 0.95, depth: 0.65 },
    roomHint: 'studio',
  },
  prop_pc_screen: {
    id: 'prop_pc_screen',
    label: 'Màn Hình PC',
    kind: 'decor',
    fallbackPreset: 'desk_pc',
    glbUrl: `${MODEL_BASE}/furniture/computerScreen.glb`,
    defaultColor: '#3F5164',
    targetSize: { width: 0.62, height: 0.48, depth: 0.25 },
    roomHint: 'studio',
  },
  prop_laptop: {
    id: 'prop_laptop',
    label: 'Laptop Dựng Phim',
    kind: 'decor',
    fallbackPreset: 'desk_pc',
    glbUrl: `${MODEL_BASE}/furniture/laptop.glb`,
    defaultColor: '#3F5164',
    targetSize: { width: 0.45, height: 0.32, depth: 0.36 },
    roomHint: 'studio',
  },
};

export function getScene3DAsset(assetId: string): Scene3DAssetEntry | undefined {
  return SCENE_3D_ASSET_MANIFEST[assetId];
}

export function getRoomDefaultAssetIds(roomId: RoomId): ReadonlyArray<string> {
  return Object.values(SCENE_3D_ASSET_MANIFEST)
    .filter((entry) => entry.roomHint === roomId)
    .map((entry) => entry.id);
}
