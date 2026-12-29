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
  /** Procedural Three.js primitive builder preset used when no external GLB is loaded */
  readonly fallbackPreset: ProceduralFallbackPreset;
  /** Optional external GLB path resolved via import.meta.env.BASE_URL (ready for drop-in 3D models) */
  readonly glbUrl?: string;
  readonly defaultColor: string;
  readonly targetSize: TargetSlotSize;
  readonly roomHint?: RoomId;
}

const MODEL_BASE = `${import.meta.env.BASE_URL}assets/models`;

/**
 * Unified 3D asset registry for Sprint 2B (Direction A: Warm Stylized Low-Poly 3D).
 * Every entry works out-of-the-box via procedural Three.js geometry and exposes a `.glb` slot
 * resolved with `import.meta.env.BASE_URL` for Vercel + GitHub Pages compatibility.
 */
export const SCENE_3D_ASSET_MANIFEST: Readonly<Record<string, Scene3DAssetEntry>> = {
  // --- Character Parts ---
  character_creator_base: {
    id: 'character_creator_base',
    label: 'Nhân vật Creator 3D',
    kind: 'character_part',
    fallbackPreset: 'character_base',
    glbUrl: `${MODEL_BASE}/character/creator-base.glb`,
    defaultColor: '#F3C9A5',
    targetSize: { width: 0.7, height: 1.65, depth: 0.5 },
  },
  hair_short_neat: {
    id: 'hair_short_neat',
    label: 'Tóc ngắn gọn gàng',
    kind: 'character_part',
    fallbackPreset: 'hair_short',
    glbUrl: `${MODEL_BASE}/character/hair-short.glb`,
    defaultColor: '#2B2420',
    targetSize: { width: 0.42, height: 0.28, depth: 0.44 },
  },
  hair_long_wave: {
    id: 'hair_long_wave',
    label: 'Tóc dài uốn sóng',
    kind: 'character_part',
    fallbackPreset: 'hair_long',
    glbUrl: `${MODEL_BASE}/character/hair-long.glb`,
    defaultColor: '#4A2C22',
    targetSize: { width: 0.48, height: 0.56, depth: 0.48 },
  },
  hair_spiky_gamer: {
    id: 'hair_spiky_gamer',
    label: 'Tóc vuốt dựng cá tính',
    kind: 'character_part',
    fallbackPreset: 'hair_spiky',
    glbUrl: `${MODEL_BASE}/character/hair-spiky.glb`,
    defaultColor: '#1E293B',
    targetSize: { width: 0.46, height: 0.36, depth: 0.46 },
  },
  outfit_hoodie_casual: {
    id: 'outfit_hoodie_casual',
    label: 'Áo Hoodie Năng Động',
    kind: 'character_part',
    fallbackPreset: 'outfit_hoodie',
    glbUrl: `${MODEL_BASE}/character/outfit-hoodie.glb`,
    defaultColor: '#2E7CC8',
    targetSize: { width: 0.62, height: 0.72, depth: 0.38 },
  },
  outfit_streetwear: {
    id: 'outfit_streetwear',
    label: 'Áo Khoác Streetwear',
    kind: 'character_part',
    fallbackPreset: 'outfit_street',
    glbUrl: `${MODEL_BASE}/character/outfit-street.glb`,
    defaultColor: '#C95B3C',
    targetSize: { width: 0.66, height: 0.76, depth: 0.42 },
  },
  outfit_blazer_pro: {
    id: 'outfit_blazer_pro',
    label: 'Blazer Reviewer Chuyên Nghiệp',
    kind: 'character_part',
    fallbackPreset: 'outfit_blazer',
    glbUrl: `${MODEL_BASE}/character/outfit-blazer.glb`,
    defaultColor: '#2F5D73',
    targetSize: { width: 0.64, height: 0.78, depth: 0.4 },
  },
  acc_glasses_round: {
    id: 'acc_glasses_round',
    label: 'Kính Tròn Tri Thức',
    kind: 'character_part',
    fallbackPreset: 'accessory_glasses',
    glbUrl: `${MODEL_BASE}/character/acc-glasses.glb`,
    defaultColor: '#334155',
    targetSize: { width: 0.34, height: 0.1, depth: 0.14 },
  },
  acc_headset_streamer: {
    id: 'acc_headset_streamer',
    label: 'Tai Nghe Streamer LED',
    kind: 'character_part',
    fallbackPreset: 'accessory_headset',
    glbUrl: `${MODEL_BASE}/character/acc-headset.glb`,
    defaultColor: '#46B94E',
    targetSize: { width: 0.46, height: 0.34, depth: 0.24 },
  },

  // --- Room 1: Studio ---
  furn_desk_basic: {
    id: 'furn_desk_basic',
    label: 'Bàn PC Quay Dựng',
    kind: 'furniture',
    fallbackPreset: 'desk_pc',
    glbUrl: `${MODEL_BASE}/furniture/desk-pc.glb`,
    defaultColor: '#C69363',
    targetSize: { width: 1.8, height: 1.35, depth: 0.9 },
    roomHint: 'studio',
  },
  furn_tripod_basic: {
    id: 'furn_tripod_basic',
    label: 'Chân Máy & Đèn Ring',
    kind: 'furniture',
    fallbackPreset: 'tripod_ringlight',
    glbUrl: `${MODEL_BASE}/furniture/tripod-ringlight.glb`,
    defaultColor: '#334155',
    targetSize: { width: 0.7, height: 1.7, depth: 0.7 },
    roomHint: 'studio',
  },
  decor_neon_studio: {
    id: 'decor_neon_studio',
    label: 'Đèn Neon "ON AIR"',
    kind: 'decor',
    fallbackPreset: 'neon_sign',
    glbUrl: `${MODEL_BASE}/decor/neon-onair.glb`,
    defaultColor: '#FF6B4A',
    targetSize: { width: 0.9, height: 0.35, depth: 0.12 },
    roomHint: 'studio',
  },

  // --- Room 2: Living / Chill ---
  furn_sofa_basic: {
    id: 'furn_sofa_basic',
    label: 'Sofa Phòng Khách',
    kind: 'furniture',
    fallbackPreset: 'sofa_cozy',
    glbUrl: `${MODEL_BASE}/furniture/sofa-cozy.glb`,
    defaultColor: '#4E86A8',
    targetSize: { width: 2.0, height: 0.95, depth: 0.95 },
    roomHint: 'living',
  },
  furn_bed_cozy: {
    id: 'furn_bed_cozy',
    label: 'Giường Nghỉ Ngơi',
    kind: 'furniture',
    fallbackPreset: 'bed_frame',
    glbUrl: `${MODEL_BASE}/furniture/bed-cozy.glb`,
    defaultColor: '#E5D3B3',
    targetSize: { width: 1.4, height: 0.75, depth: 2.0 },
    roomHint: 'living',
  },
  decor_plant_monstera: {
    id: 'decor_plant_monstera',
    label: 'Chậu Cây Monstera',
    kind: 'decor',
    fallbackPreset: 'plant_pot',
    glbUrl: `${MODEL_BASE}/decor/plant-monstera.glb`,
    defaultColor: '#46B94E',
    targetSize: { width: 0.55, height: 1.1, depth: 0.55 },
    roomHint: 'living',
  },
  decor_bookshelf_wood: {
    id: 'decor_bookshelf_wood',
    label: 'Kệ Sách & Nút Bạc',
    kind: 'decor',
    fallbackPreset: 'bookshelf',
    glbUrl: `${MODEL_BASE}/decor/bookshelf.glb`,
    defaultColor: '#B57F50',
    targetSize: { width: 1.1, height: 1.75, depth: 0.42 },
    roomHint: 'living',
  },

  // --- Room 3: Kitchen / Mukbang ---
  furn_kitchen_basic: {
    id: 'furn_kitchen_basic',
    label: 'Bàn Bếp & Góc Mukbang',
    kind: 'furniture',
    fallbackPreset: 'kitchen_counter',
    glbUrl: `${MODEL_BASE}/furniture/kitchen-counter.glb`,
    defaultColor: '#E8DFD1',
    targetSize: { width: 2.2, height: 1.05, depth: 0.85 },
    roomHint: 'kitchen',
  },
  furn_fridge_basic: {
    id: 'furn_fridge_basic',
    label: 'Tủ Lạnh Chứa Đồ Ăn',
    kind: 'furniture',
    fallbackPreset: 'fridge_unit',
    glbUrl: `${MODEL_BASE}/furniture/fridge-unit.glb`,
    defaultColor: '#DCE8F2',
    targetSize: { width: 0.85, height: 1.85, depth: 0.8 },
    roomHint: 'kitchen',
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
