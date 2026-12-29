import type { MetaUpgradeId } from './roguelite';

/** 3 navigable rooms in the Sprint 2B 3D House (Direction A: Warm Stylized Low-Poly 3D) */
export type RoomId = 'studio' | 'living' | 'kitchen';

export type CatalogItemCategory =
  | 'hair'
  | 'eyebrow'
  | 'eye'
  | 'nose'
  | 'mouth'
  | 'outfit'
  | 'accessory'
  | 'furniture'
  | 'decor'
  | 'lighting_prop'
  | 'wall_floor';

/** Full customizable appearance for the 3D stylized creator & 360° Wardrobe */
export interface CharacterLook {
  readonly skinColor: string;
  readonly hairId: string;
  readonly hairColor: string;
  readonly eyebrowId: string;
  readonly eyeId: string;
  readonly noseId: string;
  readonly mouthId: string;
  readonly outfitId: string;
  readonly outfitColor: string;
  readonly accessoryId: string;
}

/** Shop / Wardrobe / Decor catalog item definition */
export interface CatalogItem {
  readonly id: string;
  readonly name: string;
  readonly category: CatalogItemCategory;
  readonly price: number;
  /** Optional Legacy meta upgrade ID required to unlock this item */
  readonly legacyRequiredId?: MetaUpgradeId;
  readonly defaultColor: string;
  readonly roomHint?: RoomId;
  readonly description?: string;
}

export interface RoomSlotPlacement {
  readonly slotId: string;
  readonly itemId: string;
  readonly color?: string;
}

export interface RoomLayout {
  readonly roomId: RoomId;
  readonly wallColor: string;
  readonly floorColor: string;
  readonly slots: Readonly<Record<string, RoomSlotPlacement>>;
}

export interface WardrobeAndDecorState {
  readonly ownedIds: ReadonlyArray<string>;
  readonly activeLook: CharacterLook;
  readonly roomLayouts: Record<RoomId, RoomLayout>;
  readonly currentRoomId: RoomId;
  /** Optional PNG data URL captured from the 360° 3D wardrobe for HUD portrait */
  readonly avatarDataUrl?: string;
}
