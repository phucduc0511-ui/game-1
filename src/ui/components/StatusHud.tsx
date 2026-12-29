import { useMemo, useState } from 'react';
import {
  BALANCE,
  TIME_SLOT_LABELS,
  TIME_SLOT_ORDER,
  formatCareerDate,
  getEditGridSize,
  getMonthTimeline,
  getRoomAtmosphere,
} from '@core/index';
import type {
  ContentPerformanceResult,
  DayMilestone,
  GameCatalog,
  MetaSaveState,
  RoomId,
  RunState,
  TimeSlot,
} from '@game-types/index';
import {
  AVATAR_BY_MOOD,
  HudStatIcon,
  type HudStatKind,
  NICHE_VISUAL_META,
  PlatformSvgIcon,
  formatCompactNumber,
  resolveCreatorMood,
} from '@ui/components/SimsIcon';

export type HouseRenderMode = '3d' | '2d';

interface TopLeftClockTimelineHudProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onOpenChannelSheet: () => void;
  readonly onOpenMealModal: () => void;
}

/**
 * Top-Left Landscape HUD Cluster:
 * - Visual Sun/Moon Arc Clock moving across 4 TimeSlots (Sáng / Trưa / Chiều / Tối)
 * - 28-Day Timeline Bar with Rent Due, Booking Deadline, and Monthly Event milestone pins from `getMonthTimeline()`
 * - Cash, Monetization Progress, and Quick Food shortcut
 */
export function TopLeftClockTimelineHud({
  runState,
  catalog,
  onOpenChannelSheet,
  onOpenMealModal,
}: TopLeftClockTimelineHudProps) {
  const { creator, currentMonth, currentTrend } = runState;
  const currentDay = runState.currentDay ?? 1;
  const timeSlot: TimeSlot = runState.timeSlot ?? 'morning';
  const slotIdx = Math.max(0, TIME_SLOT_ORDER.indexOf(timeSlot));
  const maxYears = catalog.config.maxYears ?? 5;
  const daysPerMonth = catalog.config.daysPerMonth ?? BALANCE.dayCycle.daysPerMonth;
  const dateInfo = formatCareerDate(currentMonth, currentDay);
  const milestones = useMemo(() => getMonthTimeline(runState), [runState]);
  const [activeMilestone, setActiveMilestone] = useState<DayMilestone | null>(null);

  const ytTarget =
    catalog.platforms.find((p) => p.id === 'youtube')?.monetizationThreshold ?? 650;
  const ttTarget =
    catalog.platforms.find((p) => p.id === 'tiktok')?.monetizationThreshold ?? 6_500;
  const ytSubs = creator.channel.subscribersByPlatform.youtube;
  const ttSubs = creator.channel.subscribersByPlatform.tiktok;
  const hotNicheName =
    NICHE_VISUAL_META[currentTrend.hotNiche]?.shortName ?? currentTrend.hotNiche;

  const hunger = creator.vitals.hunger ?? BALANCE.dayCycle.initialHunger;
  const isHungry = hunger < BALANCE.dayCycle.hungryThreshold;
  const pantryCount = Object.values(creator.foodInventory ?? {}).reduce((s, n) => s + n, 0);

  // Sun/Moon arc coordinates along a 180° semicircle (cx=44, cy=28, r=24)
  const arcAngles = [Math.PI * 0.88, Math.PI * 0.62, Math.PI * 0.36, Math.PI * 0.12] as const;
  const angle = arcAngles[slotIdx] ?? arcAngles[0];
  const orbX = 44 + Math.cos(angle) * 24;
  const orbY = 28 - Math.sin(angle) * 22;
  const isNight = timeSlot === 'night';

  return (
    <div className="pointer-events-auto flex w-full max-w-[300px] lg:max-w-[332px] flex-col gap-1.5 rounded-2xl border-2 border-[#2E1E16]/15 bg-white/94 p-1.5 lg:p-2 shadow-md backdrop-blur-md">
      {/* Row 1: Sun/Moon Arc Clock + Date + Cash + Quick Food */}
      <div className="flex items-center gap-2">
        {/* Visual Sun/Moon Arc SVG */}
        <div
          className={`relative flex h-10 w-[88px] shrink-0 flex-col items-center justify-end overflow-hidden rounded-xl border px-1 pb-0.5 ${
            isNight
              ? 'border-[#334155] bg-[#1E293B] text-white'
              : timeSlot === 'afternoon'
                ? 'border-[#E6B892] bg-[#FDE8D3] text-[#7A3F1A]'
                : 'border-[#CFE0F0] bg-[#EAF4FF] text-[#1A2B3C]'
          }`}
          title={`Buổi hiện tại: ${TIME_SLOT_LABELS[timeSlot]} (${slotIdx + 1}/4)`}
        >
          <svg viewBox="0 0 88 32" className="h-7 w-full" aria-hidden="true">
            <path
              d="M 16 28 A 28 24 0 0 1 72 28"
              fill="none"
              stroke={isNight ? '#64748B' : '#94B3D1'}
              strokeWidth="1.8"
              strokeDasharray="3 3"
            />
            {isNight ? (
              <g transform={`translate(${orbX}, ${orbY})`}>
                <circle r="5.5" fill="#FDE68A" stroke="#2E1E16" strokeWidth="1.2" />
                <circle cx="2.2" cy="-1.2" r="4.2" fill="#1E293B" />
              </g>
            ) : (
              <circle
                cx={orbX}
                cy={orbY}
                r="5.5"
                fill={timeSlot === 'afternoon' ? '#C95B3C' : '#E8A845'}
                stroke="#2E1E16"
                strokeWidth="1.2"
              />
            )}
          </svg>
          <span className="-mt-1 text-[9px] font-extrabold leading-none">
            {TIME_SLOT_LABELS[timeSlot]} · {slotIdx + 1}/4
          </span>
        </div>

        {/* Date + Cash */}
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[10.5px] font-extrabold text-[#1A2B3C]">
            Năm {dateInfo.year}/{maxYears} · Tháng {dateInfo.monthOfYear} · Ngày {currentDay}/
            {daysPerMonth}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-extrabold ${
                creator.finances.cash < 0 ? 'text-[#C95B3C]' : 'text-[#247A2B]'
              }`}
            >
              ${creator.finances.cash.toLocaleString('vi-VN')}
            </span>
            <span className="rounded-full bg-[#FDF3EF] px-1.5 py-0.5 text-[9px] font-extrabold text-[#B34B2D]">
              🔥 {hotNicheName}
            </span>
          </div>
        </div>

        {/* Quick Meal Shortcut */}
        <button
          type="button"
          id="btn-hud-meal-menu"
          onClick={onOpenMealModal}
          className={`relative shrink-0 rounded-xl border px-2 py-1.5 text-[10px] font-extrabold transition ${
            isHungry
              ? 'border-[#C95B3C] bg-[#FDF1ED] text-[#A8381B]'
              : 'border-[#E2BA91] bg-[#FCF5EC] text-[#9A5B1A] hover:bg-[#F8EAD8]'
          }`}
          title="Mở Thực đơn & Tủ đồ ăn"
        >
          🍜{pantryCount > 0 ? ` ${pantryCount}` : ''}
          {isHungry && (
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-[#C95B3C]" />
          )}
        </button>
      </div>

      {/* Row 2: 28-Day Progress Bar with Milestones (Rent Due, Booking Deadlines, Events) */}
      <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FAFC] px-2 py-1.5">
        <div className="relative h-2.5 w-full rounded-full bg-[#E1EAF3]">
          <div
            className="h-full rounded-full bg-[#1D72C8] transition-all duration-300"
            style={{ width: `${Math.min(100, (currentDay / daysPerMonth) * 100)}%` }}
          />
          {milestones.map((ms, idx) => {
            const leftPct = Math.max(4, Math.min(96, (ms.day / daysPerMonth) * 100));
            const icon =
              ms.kind === 'rent_due' ? '🏠' : ms.kind === 'booking_deadline' ? '💼' : '⭐';
            const badgeBg =
              ms.kind === 'rent_due'
                ? 'bg-[#C95B3C]'
                : ms.kind === 'booking_deadline'
                  ? 'bg-[#D89B62]'
                  : 'bg-[#2F7D95]';
            return (
              <button
                key={`${ms.kind}-${ms.day}-${idx}`}
                type="button"
                onClick={() =>
                  setActiveMilestone((prev) =>
                    prev?.label === ms.label ? null : ms,
                  )
                }
                title={`Ngày ${ms.day}: ${ms.label}`}
                style={{ left: `${leftPct}%` }}
                className={`absolute top-1/2 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white text-[8px] shadow-xs transition hover:scale-125 ${badgeBg}`}
              >
                {icon}
              </button>
            );
          })}
        </div>

        <div className="mt-1 flex items-center justify-between text-[9px] font-bold text-[#5A6E82]">
          <span className="truncate">
            {activeMilestone
              ? `Ngày ${activeMilestone.day}: ${activeMilestone.label}`
              : `Mốc tháng: 🏠 N28 Tiền nhà (-$${creator.finances.monthlyUpkeep})${
                  runState.acceptedBookingOffers.length > 0
                    ? ` · 💼 ${runState.acceptedBookingOffers.length} Booking`
                    : ''
                }`}
          </span>
          <button
            type="button"
            id="btn-hud-channel-overview"
            onClick={onOpenChannelSheet}
            className="ml-1.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[9px] font-extrabold text-[#1A2B3C] border border-[#DCE4EE]"
            title="Tiến độ Bật kiếm tiền"
          >
            <PlatformSvgIcon platform="youtube" className="h-3 w-3" />
            {creator.channel.monetizedPlatforms.youtube
              ? '✓'
              : `${formatCompactNumber(ytSubs)}/${formatCompactNumber(ytTarget)}`}
            <span className="text-[#CBD5E1]">|</span>
            <PlatformSvgIcon platform="tiktok" className="h-3 w-3" />
            {creator.channel.monetizedPlatforms.tiktok
              ? '✓'
              : `${formatCompactNumber(ttSubs)}/${formatCompactNumber(ttTarget)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

interface TopRightMinimapHudProps {
  readonly runState: RunState;
  readonly metaState?: MetaSaveState;
  readonly renderMode: HouseRenderMode;
  readonly decorMode?: boolean;
  readonly onChangeRenderMode: (mode: HouseRenderMode) => void;
  readonly onOpenWardrobe: () => void;
  readonly onToggleDecorMode: () => void;
  readonly onSwitchRoom: (roomId: RoomId) => void;
  readonly onOpenOutdoorTrip: () => void;
  readonly onBackToMenu: () => void;
}

const MINIMAP_ROOMS: ReadonlyArray<{
  readonly id: RoomId;
  readonly shortName: string;
  readonly color: string;
}> = [
  { id: 'studio', shortName: 'Studio', color: '#2F7D95' },
  { id: 'living', shortName: 'P.Khách', color: '#C95B3C' },
  { id: 'kitchen', shortName: 'Nhà Bếp', color: '#D89B62' },
];

/**
 * Top-Right Landscape HUD Cluster:
 * - Quick Wardrobe 360°, Room Decor Mode, `2D | 3D` view switcher + Menu button
 * - Compact 3-Room Interactive Minimap with player dot, event/booking notification dots, and 1-tap room switch
 */
export function TopRightMinimapHud({
  runState,
  metaState,
  renderMode,
  decorMode = false,
  onChangeRenderMode,
  onOpenWardrobe,
  onToggleDecorMode,
  onSwitchRoom,
  onOpenOutdoorTrip,
  onBackToMenu,
}: TopRightMinimapHudProps) {
  const currentRoom: RoomId = runState.wardrobeAndDecor?.currentRoomId ?? 'studio';
  const atmosphere = useMemo(
    () => getRoomAtmosphere(runState, metaState),
    [metaState, runState],
  );
  const currentBadge = atmosphere.minimapBadges[currentRoom];

  return (
    <div className="pointer-events-none flex flex-col items-end gap-1.5">
      {/* Top Row: Wardrobe + Decor + 2D | 3D Switcher + Menu */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          id="btn-hud-wardrobe"
          onClick={onOpenWardrobe}
          className="rounded-xl border-2 border-[#2E1E16]/15 bg-white/94 px-2 py-1 text-[10px] font-extrabold text-[#1A2B3C] shadow-sm backdrop-blur-md transition hover:border-[#2F7D95] hover:bg-[#EAF4F8]"
          title="Mở Phòng Thử Đồ 360° & Cửa Hàng Tủ Đồ"
        >
          👕 Tủ đồ
        </button>

        <button
          type="button"
          id="btn-hud-room-decor"
          onClick={onToggleDecorMode}
          className={`rounded-xl border-2 px-2 py-1 text-[10px] font-extrabold shadow-sm backdrop-blur-md transition ${
            decorMode
              ? 'border-[#2E1E16] bg-[#46B94E] text-white'
              : 'border-[#2E1E16]/15 bg-white/94 text-[#1A2B3C] hover:border-[#D89B62] hover:bg-[#FCF5EC]'
          }`}
          title="Bật chế độ Trang Trí & Nâng Cấp Phòng 3D"
        >
          🎨 Trang trí
        </button>

        <div className="inline-flex rounded-full border-2 border-[#2E1E16]/15 bg-white/94 p-0.5 shadow-sm backdrop-blur-md">
          <button
            type="button"
            id="btn-mode-2d"
            onClick={() => onChangeRenderMode('2d')}
            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
              renderMode === '2d'
                ? 'bg-[#1D72C8] text-white'
                : 'text-[#5A6E82] hover:text-[#1A2B3C]'
            }`}
          >
            2D
          </button>
          <button
            type="button"
            id="btn-mode-3d"
            onClick={() => onChangeRenderMode('3d')}
            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
              renderMode === '3d'
                ? 'bg-[#46B94E] text-white'
                : 'text-[#5A6E82] hover:text-[#1A2B3C]'
            }`}
          >
            3D
          </button>
        </div>

        <button
          type="button"
          id="btn-hud-main-menu"
          onClick={onBackToMenu}
          className="sims-btn-ghost rounded-xl px-2.5 py-1 text-[10px] font-extrabold text-[#5A6E82]"
          title="Về Menu Chính"
        >
          Menu
        </button>
      </div>

      {/* 3-Room Interactive Minimap Card */}
      <div className="pointer-events-auto rounded-2xl border-2 border-[#2E1E16]/15 bg-white/94 p-1.5 shadow-md backdrop-blur-md">
        <div className="mb-1 flex items-center justify-between gap-2 px-1 text-[9px] font-extrabold uppercase tracking-wide text-[#5A6E82]">
          <span>🗺️ Bản Đồ 3 Phòng</span>
          <button
            type="button"
            id="btn-minimap-outdoor"
            onClick={onOpenOutdoorTrip}
            className="rounded-full bg-[#EDF9EE] px-1.5 py-0.5 text-[8.5px] font-extrabold text-[#247A2B] hover:bg-[#DCF4DE]"
            title="Đi Quay Ngoại Cảnh"
          >
            🌄 Ngoại cảnh
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {MINIMAP_ROOMS.map((room) => {
            const isActive = currentRoom === room.id;
            const badge = atmosphere.minimapBadges[room.id];
            return (
              <button
                key={room.id}
                type="button"
                id={`minimap-room-${room.id}`}
                onClick={() => onSwitchRoom(room.id)}
                title={badge ? `${room.shortName}: ${badge.reason}` : `Chuyển sang ${room.shortName}`}
                className={`relative flex h-11 w-[62px] flex-col items-center justify-center rounded-xl border-2 px-1 text-center transition ${
                  isActive
                    ? 'border-[#46B94E] bg-[#EDF9EE] shadow-xs'
                    : 'border-[#DCE4EE] bg-[#F8FAFC] hover:bg-white'
                }`}
              >
                <span
                  className="text-[9.5px] font-extrabold leading-tight"
                  style={{ color: isActive ? '#1E5B24' : '#1A2B3C' }}
                >
                  {room.shortName}
                </span>

                {/* Player Position Green Dot */}
                {isActive && (
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-[8px] font-extrabold text-[#267A2D]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#46B94E]" />
                    Bạn
                  </span>
                )}

                {/* Event / Booking / Alert Dot */}
                {badge && (
                  <span
                    className={`absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white ${
                      badge.priority === 'warning' ? 'bg-[#C95B3C]' : 'bg-[#D89B62]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {currentBadge && (
          <div className="mt-1 max-w-[196px] truncate px-1 text-[9px] font-bold text-[#9C3F25]">
            • {currentBadge.reason}
          </div>
        )}
      </div>
    </div>
  );
}

interface BottomAvatarVitalsClusterProps {
  readonly runState: RunState;
  readonly latestClip?: ContentPerformanceResult | null;
  readonly onOpenLifePanel: () => void;
  readonly onOpenMealModal: () => void;
}

export function BottomAvatarVitalsCluster({
  runState,
  latestClip,
  onOpenLifePanel,
  onOpenMealModal,
}: BottomAvatarVitalsClusterProps) {
  const { creator } = runState;
  const moodInfo = resolveCreatorMood(creator, latestClip);
  const gridSize = getEditGridSize(creator.equipment.computer, creator.skills.editing);
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;
  const hunger = creator.vitals.hunger ?? BALANCE.dayCycle.initialHunger;
  const isHungry = hunger < BALANCE.dayCycle.hungryThreshold;
  const portraitSrc = runState.wardrobeAndDecor?.avatarDataUrl ?? AVATAR_BY_MOOD[moodInfo.mood];

  return (
    <div className="pointer-events-auto flex w-full max-w-[276px] lg:max-w-[308px] items-center justify-between gap-1.5 lg:gap-2 rounded-2xl border-2 border-[#2E1E16]/15 bg-white/94 p-1.5 lg:p-2 shadow-md backdrop-blur-md">
      {/* Sims 4 Character Portrait */}
      <button
        type="button"
        id="btn-avatar-status"
        onClick={onOpenLifePanel}
        className="flex shrink-0 items-center gap-1.5 text-left"
      >
        <div
          className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border-[2.5px] bg-[#E8DFD5] shadow-xs"
          style={{ borderColor: moodInfo.ringColor }}
        >
          <img
            src={portraitSrc}
            alt={creator.name}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="max-w-[74px] truncate text-[10.5px] font-extrabold text-[#1A2B3C]">
            {creator.name}
          </div>
          <span
            className="mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[8.5px] font-bold"
            style={{ backgroundColor: moodInfo.pillBg, color: moodInfo.pillText }}
          >
            {moodInfo.label}
          </span>
          <div className="mt-0.5 text-[8.5px] font-semibold text-[#5A6E82]">
            Edit {gridSize}×{gridSize}
          </div>
        </div>
      </button>

      {/* 4 Compact Need Bars (Thể lực, Độ no, Sức khỏe, Stress) */}
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-2 gap-y-1.5 pl-0.5">
        <VitalBarRow
          kind="energy"
          label="Thể lực"
          value={stamina}
          barColor={stamina <= 25 ? '#C95B3C' : '#46B94E'}
          warn={stamina <= 25}
        />
        <button
          type="button"
          onClick={onOpenMealModal}
          className="text-left focus:outline-none"
          title="Chạm để ăn uống / mua đồ ăn"
        >
          <VitalBarRow
            kind="hunger"
            label={isHungry ? 'Đói!' : 'Độ no'}
            value={hunger}
            barColor={isHungry ? '#C95B3C' : '#D89B62'}
            warn={isHungry}
          />
        </button>
        <VitalBarRow
          kind="health"
          label="Sức khỏe"
          value={creator.vitals.health}
          barColor={creator.vitals.health <= 30 ? '#C95B3C' : '#2F7D95'}
          warn={creator.vitals.health <= 30}
        />
        <VitalBarRow
          kind="stress"
          label="Stress"
          value={creator.vitals.stress}
          barColor={creator.vitals.stress >= 75 ? '#C95B3C' : '#D89B62'}
          warn={creator.vitals.stress >= 75}
        />
      </div>
    </div>
  );
}

function VitalBarRow({
  kind,
  label,
  value,
  barColor,
  warn = false,
}: {
  readonly kind: HudStatKind;
  readonly label: string;
  readonly value: number;
  readonly barColor: string;
  readonly warn?: boolean;
}) {
  return (
    <div className="flex items-center gap-1">
      <HudStatIcon kind={kind} className="h-3.5 w-3.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between text-[8.5px] font-bold leading-none">
          <span className={`truncate ${warn ? 'text-[#C95B3C]' : 'text-[#5A6E82]'}`}>{label}</span>
          <span className={warn ? 'text-[#C95B3C]' : 'text-[#1A2B3C]'}>{Math.round(value)}</span>
        </div>
        <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E8EEF5]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: barColor }}
          />
        </div>
      </div>
    </div>
  );
}
