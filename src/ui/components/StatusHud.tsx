import { BALANCE, formatCareerDate, getEditGridSize } from '@core/index';
import type { ContentPerformanceResult, GameCatalog, RunState } from '@game-types/index';
import {
  AVATAR_BY_MOOD,
  HudStatIcon,
  type HudStatKind,
  NICHE_VISUAL_META,
  PlatformSvgIcon,
  formatCompactNumber,
  resolveCreatorMood,
} from '@ui/components/SimsIcon';

interface TopStatusHudProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onBackToMenu: () => void;
  readonly onOpenChannelSheet: () => void;
  readonly onOpenMealModal: () => void;
}

export function TopStatusHud({
  runState,
  catalog,
  onBackToMenu,
  onOpenChannelSheet,
  onOpenMealModal,
}: TopStatusHudProps) {
  const { creator, currentMonth, currentTrend } = runState;
  const currentDay = runState.currentDay ?? 1;
  const maxYears = catalog.config.maxYears ?? 5;
  const daysPerMonth = catalog.config.daysPerMonth ?? BALANCE.dayCycle.daysPerMonth;
  const dateInfo = formatCareerDate(currentMonth, currentDay);
  const netMonthly = creator.finances.monthlySalary - creator.finances.monthlyUpkeep;
  const hotNicheName =
    NICHE_VISUAL_META[currentTrend.hotNiche]?.shortName ?? currentTrend.hotNiche;
  const satNicheName =
    NICHE_VISUAL_META[currentTrend.saturatedNiche]?.shortName ?? currentTrend.saturatedNiche;

  const ytPlatform = catalog.platforms.find((p) => p.id === 'youtube');
  const ttPlatform = catalog.platforms.find((p) => p.id === 'tiktok');
  const ytTarget = ytPlatform?.monetizationThreshold ?? 650;
  const ttTarget = ttPlatform?.monetizationThreshold ?? 6_500;
  const ytSubs = creator.channel.subscribersByPlatform.youtube;
  const ttSubs = creator.channel.subscribersByPlatform.tiktok;

  const hunger = creator.vitals.hunger ?? BALANCE.dayCycle.initialHunger;
  const isHungry = hunger < BALANCE.dayCycle.hungryThreshold;
  const pantryCount = Object.values(creator.foodInventory ?? {}).reduce((s, n) => s + n, 0);

  return (
    <header className="z-20 flex flex-col gap-1.5 border-b border-[#DCE4EE] bg-white/95 px-2.5 py-2 shadow-xs backdrop-blur-md">
      {/* Row 1: Năm X/5 · Tháng Y · Ngày Z/28 + Cash + Quick Food + Menu */}
      <div className="flex items-center justify-between gap-1.5">
        {/* Calendar Pill (5 Years · 28 Days) */}
        <div
          className="flex min-w-0 items-center gap-1.5 rounded-2xl border border-[#D8E2EE] bg-[#F4F7FA] px-2 py-1"
          title={`Tháng ${currentMonth}/${catalog.config.maxCareerMonths} · Chốt tháng sau Ngày ${daysPerMonth}`}
        >
          <HudStatIcon kind="calendar" className="h-5 w-5 shrink-0" />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[10.5px] font-extrabold text-[#1A2B3C]">
              Năm {dateInfo.year}/{maxYears} · Tháng {dateInfo.monthOfYear} · Ngày {currentDay}/
              {daysPerMonth}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#DAE4EF]">
                <div
                  className="h-full rounded-full bg-[#1D72C8] transition-all duration-300"
                  style={{ width: `${Math.min(100, (currentDay / daysPerMonth) * 100)}%` }}
                />
              </div>
              <span className="shrink-0 text-[9px] font-bold text-[#5A6E82]">
                T{currentMonth}/{catalog.config.maxCareerMonths}
              </span>
            </div>
          </div>
        </div>

        {/* Cash & Monthly Flow Pill */}
        <div className="flex shrink-0 items-center gap-1 rounded-2xl border border-[#D8E2EE] bg-[#F4F7FA] px-2 py-1">
          <HudStatIcon kind="cash" className="h-4 w-4 shrink-0" />
          <div className="leading-tight">
            <div
              className={`text-[11px] font-extrabold ${
                creator.finances.cash < 0 ? 'text-[#C95B3C]' : 'text-[#1A2B3C]'
              }`}
            >
              ${creator.finances.cash.toLocaleString('vi-VN')}
            </div>
            <div className="text-[9px] font-semibold text-[#5A6E82]">
              {netMonthly >= 0 ? `+$${netMonthly}/th` : `-$${Math.abs(netMonthly)}/th`}
            </div>
          </div>
        </div>

        {/* Quick Food Button + Menu */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            id="btn-hud-meal-menu"
            onClick={onOpenMealModal}
            className={`relative rounded-xl border px-2 py-1.5 text-[10px] font-extrabold transition ${
              isHungry
                ? 'border-[#C95B3C] bg-[#FDF1ED] text-[#A8381B]'
                : 'border-[#E2BA91] bg-[#FCF5EC] text-[#9A5B1A] hover:bg-[#F8EAD8]'
            }`}
            title="Mở Thực đơn & Tủ đồ ăn"
          >
            🍜 {pantryCount > 0 ? `(${pantryCount})` : 'Ăn'}
            {isHungry && (
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-[#C95B3C]" />
            )}
          </button>

          <button
            type="button"
            id="btn-hud-main-menu"
            onClick={onBackToMenu}
            className="sims-btn-ghost rounded-xl px-2 py-1.5 text-[10px] font-bold text-[#5A6E82]"
            title="Về Menu Chính"
          >
            Menu
          </button>
        </div>
      </div>

      {/* Row 2: Monetization Progress (from src/core platforms) + Trend Ticker */}
      <div className="flex items-center justify-between gap-1.5 text-[10px]">
        <button
          type="button"
          id="btn-hud-channel-overview"
          onClick={onOpenChannelSheet}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#E2EAF3] bg-[#F8FAFC] px-2 py-1 text-left transition hover:bg-[#EEF4FA]"
          title="Xem chi tiết mốc bật kiếm tiền & thông số kênh"
        >
          {/* YouTube Monetization Progress */}
          <span className="inline-flex min-w-0 items-center gap-1 font-bold text-[#1A2B3C]">
            <PlatformSvgIcon platform="youtube" className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {creator.channel.monetizedPlatforms.youtube
                ? `${formatCompactNumber(ytSubs)} ✓`
                : `${formatCompactNumber(ytSubs)}/${formatCompactNumber(ytTarget)}`}
            </span>
          </span>
          <span className="text-[#CBD5E1]">|</span>
          {/* TikTok Monetization Progress */}
          <span className="inline-flex min-w-0 items-center gap-1 font-bold text-[#1A2B3C]">
            <PlatformSvgIcon platform="tiktok" className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {creator.channel.monetizedPlatforms.tiktok
                ? `${formatCompactNumber(ttSubs)} ✓`
                : `${formatCompactNumber(ttSubs)}/${formatCompactNumber(ttTarget)}`}
            </span>
          </span>
          <span className="text-[#CBD5E1]">|</span>
          <span className="shrink-0 font-semibold text-[#2F7D95]">
            ♥ {formatCompactNumber(creator.channel.coreFans)}
          </span>
        </button>

        <div
          className="flex shrink-0 items-center gap-1 rounded-lg border border-[#F2D5CB] bg-[#FDF3EF] px-2 py-1 font-bold text-[#B34B2D]"
          title={currentTrend.topicTitle}
        >
          <span>🔥 {hotNicheName}</span>
          <span className="text-[9px] font-medium text-[#7C6A63]">↓{satNicheName}</span>
        </div>
      </div>
    </header>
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

  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DCE4EE] bg-white/95 p-2 shadow-sm backdrop-blur-md">
      {/* Sims 4 Character Portrait */}
      <button
        type="button"
        id="btn-avatar-status"
        onClick={onOpenLifePanel}
        className="flex shrink-0 items-center gap-2 text-left"
      >
        <div
          className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-[2.5px] bg-[#E8DFD5] shadow-xs"
          style={{ borderColor: moodInfo.ringColor }}
        >
          <img
            src={AVATAR_BY_MOOD[moodInfo.mood]}
            alt={creator.name}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="max-w-[84px] truncate text-[11px] font-extrabold text-[#1A2B3C]">
            {creator.name}
          </div>
          <span
            className="mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold"
            style={{ backgroundColor: moodInfo.pillBg, color: moodInfo.pillText }}
          >
            {moodInfo.label}
          </span>
          <div className="mt-0.5 text-[9px] font-semibold text-[#5A6E82]">
            Edit {gridSize}×{gridSize}
          </div>
        </div>
      </button>

      {/* 4 Compact Need Bars (Stamina, Hunger, Health, Stress) */}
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
        <div className="flex items-center justify-between text-[9px] font-bold leading-none">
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
