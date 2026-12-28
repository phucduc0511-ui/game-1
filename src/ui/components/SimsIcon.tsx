import type {
  ContentGrade,
  ContentPerformanceResult,
  CreatorState,
  EditBlockCategory,
  EnvironmentTier,
  EquipmentSlot,
  FilmingContext,
  NicheId,
  PlatformId,
  RelationshipId,
  RunEndReason,
  SkillId,
  SourceRole,
  StartingBackgroundId,
} from '@game-types/index';

export type CreatorMoodState = 'normal' | 'inspired' | 'burnout';

const ASSET_BASE = `${import.meta.env.BASE_URL}assets`;

export const DOLLHOUSE_MAP_ASSET = `${ASSET_BASE}/scenes/dollhouse-map.png`;

export const STUDIO_SCENE_BY_TIER: Record<EnvironmentTier, string> = {
  0: `${ASSET_BASE}/scenes/studio-tier-0-dorm.png`,
  1: `${ASSET_BASE}/scenes/studio-tier-1-private.png`,
  2: `${ASSET_BASE}/scenes/studio-tier-2-apartment.png`,
  3: `${ASSET_BASE}/scenes/studio-tier-3-studio.png`,
};

export const AVATAR_BY_MOOD: Record<CreatorMoodState, string> = {
  normal: `${ASSET_BASE}/avatars/creator-normal.png`,
  inspired: `${ASSET_BASE}/avatars/creator-inspired.png`,
  burnout: `${ASSET_BASE}/avatars/creator-burnout.png`,
};

export const ALL_RASTER_ASSETS: ReadonlyArray<string> = [
  DOLLHOUSE_MAP_ASSET,
  STUDIO_SCENE_BY_TIER[0],
  STUDIO_SCENE_BY_TIER[1],
  STUDIO_SCENE_BY_TIER[2],
  STUDIO_SCENE_BY_TIER[3],
  AVATAR_BY_MOOD.normal,
  AVATAR_BY_MOOD.inspired,
  AVATAR_BY_MOOD.burnout,
];

export const BLOCK_TILE_SVG_BY_CATEGORY: Record<EditBlockCategory, string> = {
  scene: `${ASSET_BASE}/blocks/tile-scene.svg`,
  effect: `${ASSET_BASE}/blocks/tile-effect.svg`,
  music: `${ASSET_BASE}/blocks/tile-music.svg`,
  booking: `${ASSET_BASE}/blocks/tile-booking.svg`,
};

export const BLOCK_META_BY_CATEGORY: Record<
  EditBlockCategory,
  { readonly label: string; readonly color: string; readonly lightBg: string }
> = {
  scene: { label: 'Cảnh quay', color: '#C95B3C', lightBg: '#FDF1ED' },
  effect: { label: 'Hiệu ứng', color: '#2F7D95', lightBg: '#ECF6F9' },
  music: { label: 'Nhạc nền', color: '#1D72C8', lightBg: '#EBF3FC' },
  booking: { label: 'Quảng cáo', color: '#D89B62', lightBg: '#FCF5EC' },
};

/**
 * Eagerly preloads all 8 raster scenes and character portraits during initial document load
 * so transitions between Dollhouse, Studio Tiers 0-3, and Avatar moods are instantaneous.
 */
export function RasterAssetPreloader() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-px w-px overflow-hidden opacity-0"
    >
      {ALL_RASTER_ASSETS.map((src) => (
        <img key={src} src={src} alt="" loading="eager" decoding="sync" />
      ))}
    </div>
  );
}

export function PlumbobIcon({ className = 'h-8 w-8' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <polygon
        points="24,3 39,24 24,45 9,24"
        fill="#46B94E"
        stroke="#1E4D22"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <polygon points="24,3 39,24 24,24" fill="#7CE083" />
      <polygon points="24,3 9,24 24,24" fill="#57CB5F" />
      <polygon points="24,45 39,24 24,24" fill="#2F9436" />
      <polygon points="24,45 9,24 24,24" fill="#3CA843" />
      <polygon
        points="24,3 39,24 24,45 9,24"
        stroke="#1E4D22"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <line x1="9" y1="24" x2="39" y2="24" stroke="#1E4D22" strokeWidth="1.5" opacity="0.45" />
      <line x1="24" y1="3" x2="24" y2="45" stroke="#1E4D22" strokeWidth="1.5" opacity="0.45" />
    </svg>
  );
}

export function HotspotPinIcon({ className = 'h-5 w-5' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="#FFFFFF" stroke="#1D72C8" strokeWidth="2.5" />
      <polygon
        points="20,9 29,20 20,31 11,20"
        fill="#46B94E"
        stroke="#1E4D22"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon points="20,9 29,20 20,20" fill="#82E388" />
    </svg>
  );
}

export const SOURCE_ROLE_META: Record<
  SourceRole,
  {
    readonly label: string;
    readonly shortCode: string;
    readonly color: string;
    readonly lightBg: string;
    readonly border: string;
    readonly hint: string;
  }
> = {
  hook: {
    label: 'Hook',
    shortCode: 'HK',
    color: '#C95B3C',
    lightBg: '#FDF1ED',
    border: '#E5A996',
    hint: 'Đặt sát A-Roll, Audio hoặc Drama (+Viral)',
  },
  aroll: {
    label: 'A-Roll',
    shortCode: 'AR',
    color: '#1D72C8',
    lightBg: '#EBF3FC',
    border: '#9FC4EA',
    hint: 'Khung xương chính — ghép tốt với Hook, B-Roll, Audio & Booking',
  },
  broll: {
    label: 'B-Roll',
    shortCode: 'BR',
    color: '#2F7D95',
    lightBg: '#ECF6F9',
    border: '#9BC7D5',
    hint: 'Đặt cạnh A-Roll hoặc Ngoại cảnh để cộng điểm điện ảnh',
  },
  audio: {
    label: 'Audio',
    shortCode: 'AU',
    color: '#3B5E82',
    lightBg: '#EEF3F8',
    border: '#A7BDD3',
    hint: 'Đặt cạnh Hook (+8đ) hoặc A-Roll (+6đ)',
  },
  outdoor: {
    label: 'Ngoại cảnh',
    shortCode: 'NC',
    color: '#46B94E',
    lightBg: '#EDF9EE',
    border: '#9FDAA3',
    hint: 'Chất lượng cao — đặt cạnh B-Roll (+8đ điện ảnh)',
  },
  drama: {
    label: 'Drama',
    shortCode: 'DR',
    color: '#9C3F25',
    lightBg: '#FBEAE5',
    border: '#D98C77',
    hint: 'Chạm Hook bùng nổ Viral! Tuyệt đối tránh chạm Quảng cáo',
  },
  booking: {
    label: 'Quảng cáo',
    shortCode: 'QC',
    color: '#A66E38',
    lightBg: '#FCF5EC',
    border: '#E2BA91',
    hint: 'Đặt cạnh A-Roll (+4đ an toàn); tránh Hook (-7đ) & Drama (-12đ)',
  },
};

export const FILMING_CONTEXT_META: Record<
  FilmingContext,
  {
    readonly shortLabel: string;
    readonly badgeColor: string;
    readonly lightBg: string;
    readonly miniGameShort: string;
  }
> = {
  pc_desk: {
    shortLabel: 'Bàn PC',
    badgeColor: '#1D72C8',
    lightBg: '#EBF3FC',
    miniGameShort: 'Phản xạ Highlight',
  },
  studio_tripod: {
    shortLabel: 'Tripod Studio',
    badgeColor: '#2F7D95',
    lightBg: '#ECF6F9',
    miniGameShort: 'Giữ nhịp thoại',
  },
  kitchen: {
    shortLabel: 'Góc Bếp',
    badgeColor: '#C95B3C',
    lightBg: '#FDF1ED',
    miniGameShort: 'Canh nhiệt / lửa',
  },
  sofa: {
    shortLabel: 'Sofa Tâm sự',
    badgeColor: '#A66E38',
    lightBg: '#FCF5EC',
    miniGameShort: 'Gạt tạp âm',
  },
  outdoor_trip: {
    shortLabel: 'Đi Ngoại Cảnh',
    badgeColor: '#46B94E',
    lightBg: '#EDF9EE',
    miniGameShort: 'Bắt khoảnh khắc vàng',
  },
};

export function PadlockIcon({ className = 'h-3.5 w-3.5' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="5"
        y="10.5"
        width="14"
        height="10.5"
        rx="2.5"
        fill="#D89B62"
        stroke="#4D3016"
        strokeWidth="2"
      />
      <path
        d="M8.5 10.5V7.5C8.5 5.5 10 4 12 4C14 4 15.5 5.5 15.5 7.5V10.5"
        stroke="#4D3016"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="15.5" r="1.4" fill="#4D3016" />
    </svg>
  );
}

export type HudStatKind = 'ap' | 'calendar' | 'cash' | 'energy' | 'hunger' | 'health' | 'stress';

export function HudStatIcon({
  kind,
  className = 'h-5 w-5',
}: {
  readonly kind: HudStatKind;
  readonly className?: string;
}) {
  if (kind === 'ap' || kind === 'calendar') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#E9F2FC" stroke="#1D72C8" strokeWidth="2" />
        <rect
          x="9.5"
          y="11"
          width="17"
          height="15"
          rx="3"
          fill="#FFFFFF"
          stroke="#1D72C8"
          strokeWidth="2"
        />
        <path d="M9.5 15.5H26.5" stroke="#1D72C8" strokeWidth="2" />
        <path
          d="M14 9V12.5M22 9V12.5"
          stroke="#1D72C8"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect x="13" y="18.5" width="3.5" height="3.5" rx="0.8" fill="#46B94E" />
        <rect x="19.5" y="18.5" width="3.5" height="3.5" rx="0.8" fill="#D89B62" />
      </svg>
    );
  }
  if (kind === 'cash') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#D89B62" stroke="#4D3016" strokeWidth="2" />
        <circle cx="18" cy="18" r="11.5" fill="#F3C492" stroke="#A66D38" strokeWidth="1.5" />
        <path
          d="M18 10.5V25.5M21.5 14.3C21.5 12.9 20 12.2 18 12.2C15.9 12.2 14.5 13.1 14.5 14.7C14.5 16.4 16 17 18 17.6C20.2 18.2 21.8 19 21.8 21C21.8 22.8 20.2 23.9 18 23.9C15.8 23.9 14.2 22.9 14.2 21.4"
          stroke="#4D3016"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'energy') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#E9F8EA" stroke="#46B94E" strokeWidth="2" />
        <path
          d="M20.5 7.5L10.5 19.5H17.5L15.5 28.5L25.5 16.5H18.5L20.5 7.5Z"
          fill="#46B94E"
          stroke="#1E4D22"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'hunger') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#FCF4EA" stroke="#D89B62" strokeWidth="2" />
        <path
          d="M9.5 17.5H26.5C26.5 22.2 22.7 25.5 18 25.5C13.3 25.5 9.5 22.2 9.5 17.5Z"
          fill="#D89B62"
          stroke="#4D3016"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M13 13.5C13 11.8 14.2 11.2 14.2 9.8M18 13.5C18 11.8 19.2 11.2 19.2 9.8M23 13.5C23 11.8 24.2 11.2 24.2 9.8"
          stroke="#C95B3C"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'health') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#FDEEEE" stroke="#D64C4C" strokeWidth="2" />
        <path
          d="M18 27C18 27 9.5 21.6 9.5 15.2C9.5 12.3 11.8 10 14.6 10C16.3 10 17.4 10.9 18 12C18.6 10.9 19.7 10 21.4 10C24.2 10 26.5 12.3 26.5 15.2C26.5 21.6 18 27 18 27Z"
          fill="#E25555"
          stroke="#5E1D1D"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <circle cx="18" cy="18" r="15" fill="#FDF0EB" stroke="#C95B3C" strokeWidth="2" />
      <path
        d="M18.8 7.8C19.5 11.5 16 13.4 16 16.5C16 18.2 17.2 19.3 18.7 19.3C20.5 19.3 21.5 17.7 21.3 15.8C24.2 17.7 25.5 20.5 24.8 23.6C24.1 26.6 21.3 28.5 18 28.5C13.9 28.5 10.8 25.4 11.2 21.1C11.6 16.6 15.8 12.1 18.8 7.8Z"
        fill="#C95B3C"
        stroke="#4A251B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export type DockIconKind = 'dollhouse' | 'social' | 'produce' | 'storage' | 'food' | 'shop' | 'log';

export function DockSvgIcon({
  kind,
  className = 'h-5 w-5',
}: {
  readonly kind: DockIconKind;
  readonly className?: string;
}) {
  if (kind === 'produce') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <rect x="5" y="10" width="19" height="16" rx="3.5" fill="#FFFFFF" />
        <path d="M24 15L31.5 11V25L24 21V15Z" fill="#FFFFFF" />
        <circle cx="11.5" cy="15.5" r="2.2" fill="#46B94E" />
        <rect x="9.5" y="20" width="10" height="2.4" rx="1.2" fill="#46B94E" />
      </svg>
    );
  }
  if (kind === 'storage') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <rect x="7" y="8" width="22" height="20" rx="3.5" fill="#FFFFFF" />
        <rect x="10.5" y="11.5" width="15" height="6" rx="1.5" fill="#1D72C8" />
        <rect x="10.5" y="20.5" width="9" height="3.5" rx="1.2" fill="#2F7D95" />
        <circle cx="23.5" cy="22.2" r="2" fill="#46B94E" />
      </svg>
    );
  }
  if (kind === 'food') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 18H28C28 23.2 23.6 27 18 27C12.4 27 8 23.2 8 18Z"
          fill="#FFFFFF"
        />
        <path
          d="M12.5 14C12.5 12 13.8 11.4 13.8 9.8M18 14C18 12 19.3 11.4 19.3 9.8M23.5 14C23.5 12 24.8 11.4 24.8 9.8"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'dollhouse') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M6 16.5L18 7L30 16.5V28.5C30 29.3 29.3 30 28.5 30H7.5C6.7 30 6 29.3 6 28.5V16.5Z"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M6 20H19V30M19 23H30" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="12.5" cy="25" r="1.8" fill="#FFFFFF" />
      </svg>
    );
  }
  if (kind === 'social') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 10.5C8 8.6 9.6 7 11.5 7H24.5C26.4 7 28 8.6 28 10.5V20.5C28 22.4 26.4 24 24.5 24H15L9.5 28.5V24C8.6 23.4 8 22.1 8 20.5V10.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M18 20.2C18 20.2 13.5 17.3 13.5 14C13.5 12.4 14.7 11.2 16.2 11.2C17.1 11.2 17.7 11.7 18 12.3C18.3 11.7 18.9 11.2 19.8 11.2C21.3 11.2 22.5 12.4 22.5 14C22.5 17.3 18 20.2 18 20.2Z"
          fill="#2F7D95"
        />
      </svg>
    );
  }
  if (kind === 'shop') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <rect x="8" y="13" width="20" height="16" rx="3" fill="#FFFFFF" />
        <path
          d="M13.5 13V10.5C13.5 8 15.5 6 18 6C20.5 6 22.5 8 22.5 10.5V13"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M18 17L19.6 20.3L23.2 20.8L20.6 23.3L21.2 26.8L18 25.1L14.8 26.8L15.4 23.3L12.8 20.8L16.4 20.3L18 17Z"
          fill="#D89B62"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect x="7" y="7" width="22" height="22" rx="4" stroke="#FFFFFF" strokeWidth="2.5" />
      <rect x="11.5" y="19" width="3" height="6" rx="1" fill="#FFFFFF" />
      <rect x="16.5" y="14" width="3" height="11" rx="1" fill="#FFFFFF" />
      <rect x="21.5" y="11" width="3" height="14" rx="1" fill="#FFFFFF" />
    </svg>
  );
}

export function BlockTileGraphic({
  category,
  role,
  className = 'h-full w-full',
}: {
  readonly category: EditBlockCategory;
  readonly role?: SourceRole;
  readonly className?: string;
}) {
  if (role === 'drama') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12"
          fill="#9C3F25"
          stroke="#4A1A0E"
          strokeWidth="2.5"
        />
        <path
          d="M32 14L47 45H17L32 14Z"
          fill="#FFF4EA"
          stroke="#4A1A0E"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M32 25V34" stroke="#9C3F25" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="32" cy="40" r="2.2" fill="#9C3F25" />
      </svg>
    );
  }
  if (role === 'outdoor') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12"
          fill="#46B94E"
          stroke="#1D5421"
          strokeWidth="2.5"
        />
        <circle cx="43" cy="21" r="6" fill="#F6D59E" stroke="#1D5421" strokeWidth="2" />
        <path
          d="M12 45L26 26L36 39L42 32L52 45H12Z"
          fill="#F5FBF5"
          stroke="#1D5421"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (role === 'aroll') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12"
          fill="#1D72C8"
          stroke="#0F355E"
          strokeWidth="2.5"
        />
        <rect
          x="14"
          y="20"
          width="26"
          height="24"
          rx="4"
          fill="#FFFFFF"
          stroke="#0F355E"
          strokeWidth="2"
        />
        <path
          d="M40 27L51 21V43L40 37V27Z"
          fill="#E5F1FC"
          stroke="#0F355E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="32" r="4" fill="#1D72C8" />
      </svg>
    );
  }
  if (role === 'booking' || category === 'booking') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12"
          fill="#D89B62"
          stroke="#4D3016"
          strokeWidth="2.5"
        />
        <circle cx="32" cy="32" r="15" fill="#FFF8EE" stroke="#4D3016" strokeWidth="2" />
        <path
          d="M32 21V43M36.5 26.5C36.5 24.5 34.6 23.5 32 23.5C29.3 23.5 27.5 24.8 27.5 27C27.5 29.3 29.5 30.2 32 31C34.8 31.9 37 33 37 35.8C37 38.4 34.9 40 32 40C29.1 40 27 38.6 27 36.4"
          stroke="#B66A25"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (role === 'audio' || category === 'music') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12"
          fill="#3B5E82"
          stroke="#1B2F44"
          strokeWidth="2.5"
        />
        <path
          d="M27 41V22L43 18V37"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="41.5" r="5" fill="#FFFFFF" stroke="#1B2F44" strokeWidth="2" />
        <circle cx="39" cy="37.5" r="5" fill="#FFFFFF" stroke="#1B2F44" strokeWidth="2" />
      </svg>
    );
  }
  if (role === 'broll' || category === 'effect') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12"
          fill="#2F7D95"
          stroke="#153742"
          strokeWidth="2.5"
        />
        <path
          d="M32 16L35.8 27.2L47 31L35.8 34.8L32 46L28.2 34.8L17 31L28.2 27.2L32 16Z"
          fill="#FFFDF7"
          stroke="#153742"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="45" cy="19" r="3" fill="#F6D59E" stroke="#153742" strokeWidth="1.5" />
      </svg>
    );
  }
  // Hook or default scene
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="12"
        fill="#C95B3C"
        stroke="#4A251B"
        strokeWidth="2.5"
      />
      <rect
        x="16"
        y="21"
        width="32"
        height="24"
        rx="4"
        fill="#FFF7F0"
        stroke="#4A251B"
        strokeWidth="2"
      />
      <path d="M16 27H48" stroke="#4A251B" strokeWidth="2" />
      <path
        d="M22 21L19 27M30 21L27 27M38 21L35 27M45 21L42 27"
        stroke="#C95B3C"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M29 31.5L38 36L29 40.5V31.5Z"
        fill="#C95B3C"
        stroke="#4A251B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlatformSvgIcon({
  platform,
  className = 'h-4 w-4',
}: {
  readonly platform: PlatformId;
  readonly className?: string;
}) {
  if (platform === 'youtube') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <rect
          x="3"
          y="7"
          width="30"
          height="22"
          rx="6"
          fill="#C95B3C"
          stroke="#4A251B"
          strokeWidth="2"
        />
        <path d="M15 13.2L23.5 18L15 22.8V13.2Z" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect
        x="5"
        y="4"
        width="26"
        height="28"
        rx="6"
        fill="#2F7D95"
        stroke="#153742"
        strokeWidth="2"
      />
      <path
        d="M21 10V21.5C21 23.7 19.2 25.5 17 25.5C14.8 25.5 13 23.7 13 21.5C13 19.3 14.8 17.5 17 17.5C17.5 17.5 18 17.6 18.4 17.8V14.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 10C21.6 12.2 23.3 13.8 25.5 14.2"
        stroke="#F6D59E"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function resolveCreatorMood(
  creator: CreatorState,
  recentClip?: ContentPerformanceResult | null,
): {
  readonly mood: CreatorMoodState;
  readonly label: string;
  readonly ringColor: string;
  readonly pillBg: string;
  readonly pillText: string;
} {
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;
  const hunger = creator.vitals.hunger ?? 80;

  if (
    creator.vitals.stress >= 70 ||
    stamina <= 25 ||
    hunger < 20 ||
    creator.vitals.health <= 30
  ) {
    return {
      mood: 'burnout',
      label:
        creator.vitals.stress >= 82
          ? 'Sắp Burnout!'
          : hunger < 20
            ? 'Đói lả!'
            : 'Mệt mỏi',
      ringColor: '#C95B3C',
      pillBg: '#FCECE7',
      pillText: '#A83F23',
    };
  }

  if (
    (stamina >= 68 && hunger >= 45 && creator.vitals.stress <= 38) ||
    (recentClip && (recentClip.isViral || recentClip.grade === 'S' || recentClip.grade === 'SS'))
  ) {
    return {
      mood: 'inspired',
      label: 'Hứng khởi',
      ringColor: '#46B94E',
      pillBg: '#E9F8EA',
      pillText: '#267A2D',
    };
  }

  return {
    mood: 'normal',
    label: 'Tập trung',
    ringColor: '#1D72C8',
    pillBg: '#EAF2FC',
    pillText: '#16589C',
  };
}

export function resolveEndReasonAvatar(reason: RunEndReason): CreatorMoodState {
  if (reason === 'career_completed' || reason === 'retired_early') return 'inspired';
  if (reason === 'burnout' || reason === 'health_collapse') return 'burnout';
  return 'normal';
}

export const NICHE_VISUAL_META: Record<
  NicheId,
  { readonly shortName: string; readonly color: string; readonly code: string }
> = {
  gaming: { shortName: 'Gaming', color: '#1D72C8', code: 'GM' },
  mukbang: { shortName: 'Mukbang', color: '#C95B3C', code: 'MB' },
  travel: { shortName: 'Du lịch', color: '#46B94E', code: 'DL' },
  review: { shortName: 'Review', color: '#2F7D95', code: 'RV' },
  cooking: { shortName: 'Nấu ăn', color: '#D89B62', code: 'NA' },
  podcast: { shortName: 'Podcast', color: '#2F7D95', code: 'PC' },
  lifestyle: { shortName: 'Lifestyle', color: '#C95B3C', code: 'LS' },
  education: { shortName: 'Kiến thức', color: '#1D72C8', code: 'KT' },
};

export const SKILL_LABELS: Record<SkillId, string> = {
  editing: 'Kỹ năng Edit',
  charisma: 'Duyên ống kính',
  algorithmSeo: 'Thuật toán & SEO',
  resilience: 'Bản lĩnh tâm lý',
};

export const EQUIPMENT_LABELS: Record<EquipmentSlot, string> = {
  camera: 'Máy quay',
  audio: 'Thu âm',
  computer: 'Dàn PC Dựng',
  lighting: 'Ánh sáng',
};

export const RELATIONSHIP_LABELS: Record<
  RelationshipId,
  { readonly name: string; readonly perkHint: string; readonly color: string }
> = {
  family: {
    name: 'Gia đình',
    perkHint: '>= 70 giảm Stress & mở Mượn vốn khẩn cấp',
    color: '#C95B3C',
  },
  friends: {
    name: 'Bạn bè & Đồng nghiệp',
    perkHint: 'Xả Stress mạnh nhất mỗi lần gặp gỡ',
    color: '#1D72C8',
  },
  partner_collab: {
    name: 'Người yêu / Collab',
    perkHint: '>= 60 tăng tỉ lệ Viral & Fan cứng mới',
    color: '#46B94E',
  },
};

export const BACKGROUND_LABELS: Record<StartingBackgroundId, string> = {
  student: 'Sinh viên',
  office_worker: 'Văn phòng',
  freelancer: 'Tự do',
};

export const GRADE_BADGE_STYLE: Record<
  ContentGrade,
  { readonly bg: string; readonly text: string; readonly border: string }
> = {
  SS: { bg: '#FFF5E4', text: '#9E5D19', border: '#D89B62' },
  S: { bg: '#E9F8EA', text: '#247A2B', border: '#46B94E' },
  A: { bg: '#EAF3FC', text: '#16589E', border: '#1D72C8' },
  B: { bg: '#ECF6F9', text: '#216074', border: '#2F7D95' },
  C: { bg: '#F4F7FA', text: '#4B5E71', border: '#C7D4E2' },
  D: { bg: '#FCEEE9', text: '#9F3C20', border: '#C95B3C' },
};

export function NicheGlyph({
  niche,
  size = 34,
}: {
  readonly niche: NicheId;
  readonly size?: number;
}) {
  const meta = NICHE_VISUAL_META[niche];
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white font-bold text-white shadow-sm"
      style={{
        width: size,
        height: size,
        backgroundColor: meta.color,
        fontSize: Math.max(10, Math.round(size * 0.34)),
      }}
      aria-hidden="true"
    >
      {niche === 'gaming' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <rect x="3" y="7" width="18" height="10" rx="4" />
          <path d="M8 10v4M6 12h4M15.5 11h.01M17.5 13h.01" strokeLinecap="round" />
        </svg>
      )}
      {niche === 'mukbang' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <path
            d="M4 13h16a7 7 0 0 1-14 0H4Zm3-5c0-1.5 1.5-2 1.5-3.5M12 8c0-1.5 1.5-2 1.5-3.5M16.5 8c0-1.5 1.5-2 1.5-3.5"
            strokeLinecap="round"
          />
        </svg>
      )}
      {niche === 'travel' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <path d="M12 21s7-5.8 7-11.2A7 7 0 0 0 5 9.8C5 15.2 12 21 12 21Z" />
          <circle cx="12" cy="9.8" r="2.3" />
        </svg>
      )}
      {niche === 'review' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <polygon
            points="12,3 14.9,8.8 21.3,9.7 16.6,14.2 17.7,20.6 12,17.6 6.3,20.6 7.4,14.2 2.7,9.7 9.1,8.8"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {niche === 'cooking' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <path
            d="M6 10a4 4 0 0 1 3-3.8A4.2 4.2 0 0 1 15 6.2 4 4 0 0 1 18 10c0 2-1.5 3.3-2 3.8V19H8v-5.2C7.5 13.3 6 12 6 10Z"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {niche === 'podcast' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" strokeLinecap="round" />
        </svg>
      )}
      {niche === 'lifestyle' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <path
            d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3Z"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {niche === 'education' && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2.2">
          <path
            d="M3 9l9-4.5L21 9l-9 4.5L3 9Zm3 2.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}

export function PlatformBadge({ platform }: { readonly platform: PlatformId }) {
  const label = platform === 'youtube' ? 'YouTube' : 'TikTok';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE4EE] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1A2B3C]">
      <PlatformSvgIcon platform={platform} className="h-4 w-4" />
      <span>{label}</span>
    </span>
  );
}

export function formatCompactNumber(num: number): string {
  if (Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (Math.abs(num) >= 10_000) {
    return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return num.toLocaleString('vi-VN');
}
