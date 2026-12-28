import { formatCareerDate, getEditGridSize } from '@core/index';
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
}

export function TopStatusHud({
  runState,
  catalog,
  onBackToMenu,
  onOpenChannelSheet,
}: TopStatusHudProps) {
  const { creator, currentMonth, actionPointsRemaining, currentTrend } = runState;
  const dateInfo = formatCareerDate(currentMonth);
  const maxAp = catalog.config.actionPointsPerMonth;
  const netMonthly = creator.finances.monthlySalary - creator.finances.monthlyUpkeep;
  const hotNicheName =
    NICHE_VISUAL_META[currentTrend.hotNiche]?.shortName ?? currentTrend.hotNiche;
  const satNicheName =
    NICHE_VISUAL_META[currentTrend.saturatedNiche]?.shortName ?? currentTrend.saturatedNiche;

  return (
    <header className="z-20 flex flex-col gap-1.5 border-b border-[#DCE4EE] bg-white/95 px-3 py-2 shadow-xs backdrop-blur-md">
      {/* Row 1: Time + AP, Cash, Menu */}
      <div className="flex items-center justify-between gap-1.5">
        {/* Time & AP Pill */}
        <div className="flex items-center gap-2 rounded-full border border-[#D8E2EE] bg-[#F4F7FA] px-2.5 py-1">
          <HudStatIcon kind="ap" className="h-5 w-5 shrink-0" />
          <div className="leading-tight">
            <div className="text-[11px] font-extrabold text-[#1A2B3C]">{dateInfo.label}</div>
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#1D72C8]">
              <span>{actionPointsRemaining} AP</span>
              <span className="inline-flex items-center gap-0.5">
                {Array.from({ length: maxAp }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-2 rounded-full ${
                      idx < actionPointsRemaining ? 'bg-[#46B94E]' : 'bg-[#CBD7E4]'
                    }`}
                  />
                ))}
              </span>
            </div>
          </div>
        </div>

        {/* Cash & Monthly Flow Pill */}
        <div className="flex items-center gap-1.5 rounded-full border border-[#D8E2EE] bg-[#F4F7FA] px-2.5 py-1">
          <HudStatIcon kind="cash" className="h-5 w-5 shrink-0" />
          <div className="leading-tight">
            <div
              className={`text-xs font-extrabold ${
                creator.finances.cash < 0 ? 'text-[#C95B3C]' : 'text-[#1A2B3C]'
              }`}
            >
              ${creator.finances.cash.toLocaleString('vi-VN')}
            </div>
            <div className="text-[10px] font-semibold text-[#5A6E82]">
              {netMonthly >= 0 ? `+$${netMonthly}/th` : `-$${Math.abs(netMonthly)}/th`}
            </div>
          </div>
        </div>

        {/* Back to Menu Button */}
        <button
          type="button"
          id="btn-hud-main-menu"
          onClick={onBackToMenu}
          className="sims-btn-ghost rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-[#5A6E82]"
          title="Về Menu Chính"
        >
          Menu
        </button>
      </div>

      {/* Row 2: Compact Channel Subs + Trend Ticker */}
      <div className="flex items-center justify-between gap-1.5 text-[11px]">
        <button
          type="button"
          id="btn-hud-channel-overview"
          onClick={onOpenChannelSheet}
          className="flex min-w-0 items-center gap-2 rounded-lg border border-[#E2EAF3] bg-[#F8FAFC] px-2 py-1 text-left transition hover:bg-[#EEF4FA]"
        >
          <span className="inline-flex items-center gap-1 font-bold text-[#1A2B3C]">
            <PlatformSvgIcon platform="youtube" className="h-3.5 w-3.5" />
            {formatCompactNumber(creator.channel.subscribersByPlatform.youtube)}
            {creator.channel.monetizedPlatforms.youtube && (
              <span className="text-[#46B94E]" title="Đã bật kiếm tiền YouTube">
                ✓
              </span>
            )}
          </span>
          <span className="text-[#CBD5E1]">|</span>
          <span className="inline-flex items-center gap-1 font-bold text-[#1A2B3C]">
            <PlatformSvgIcon platform="tiktok" className="h-3.5 w-3.5" />
            {formatCompactNumber(creator.channel.subscribersByPlatform.tiktok)}
            {creator.channel.monetizedPlatforms.tiktok && (
              <span className="text-[#46B94E]" title="Đã bật kiếm tiền TikTok">
                ✓
              </span>
            )}
          </span>
          <span className="text-[#CBD5E1]">|</span>
          <span className="truncate font-semibold text-[#2F7D95]">
            ♥ {formatCompactNumber(creator.channel.coreFans)} Fan
          </span>
        </button>

        <div
          className="flex shrink-0 items-center gap-1 rounded-lg border border-[#F2D5CB] bg-[#FDF3EF] px-2 py-1 font-bold text-[#B34B2D]"
          title={currentTrend.topicTitle}
        >
          <span>🔥 {hotNicheName}</span>
          <span className="text-[10px] font-medium text-[#7C6A63]">↓{satNicheName}</span>
        </div>
      </div>
    </header>
  );
}

interface BottomAvatarVitalsClusterProps {
  readonly runState: RunState;
  readonly latestClip?: ContentPerformanceResult | null;
  readonly onOpenLifePanel: () => void;
}

export function BottomAvatarVitalsCluster({
  runState,
  latestClip,
  onOpenLifePanel,
}: BottomAvatarVitalsClusterProps) {
  const { creator } = runState;
  const moodInfo = resolveCreatorMood(creator, latestClip);
  const gridSize = getEditGridSize(creator.equipment.computer, creator.skills.editing);

  return (
    <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#DCE4EE] bg-white/95 p-2 shadow-sm backdrop-blur-md">
      {/* Sims 4 Character Portrait */}
      <button
        type="button"
        id="btn-avatar-status"
        onClick={onOpenLifePanel}
        className="flex items-center gap-2 text-left"
      >
        <div
          className="relative h-13 w-13 shrink-0 overflow-hidden rounded-2xl border-[2.5px] bg-[#E8DFD5] shadow-xs"
          style={{ borderColor: moodInfo.ringColor }}
        >
          <img
            src={AVATAR_BY_MOOD[moodInfo.mood]}
            alt={creator.name}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="max-w-[108px] truncate text-xs font-extrabold text-[#1A2B3C]">
            {creator.name}
          </div>
          <span
            className="mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: moodInfo.pillBg, color: moodInfo.pillText }}
          >
            {moodInfo.label}
          </span>
          <div className="mt-0.5 text-[10px] font-semibold text-[#5A6E82]">
            Bảng Edit {gridSize}×{gridSize}
          </div>
        </div>
      </button>

      {/* 3 Compact Need Bars (Energy, Health, Stress) */}
      <div className="flex flex-1 flex-col gap-1.5 pl-1">
        <VitalBarRow
          kind="energy"
          value={creator.vitals.energy}
          barColor="#46B94E"
        />
        <VitalBarRow
          kind="health"
          value={creator.vitals.health}
          barColor={creator.vitals.health <= 30 ? '#C95B3C' : '#2F7D95'}
        />
        <VitalBarRow
          kind="stress"
          value={creator.vitals.stress}
          barColor={creator.vitals.stress >= 75 ? '#C95B3C' : '#D89B62'}
          warnHigh={creator.vitals.stress >= 75}
        />
      </div>
    </div>
  );
}

function VitalBarRow({
  kind,
  value,
  barColor,
  warnHigh = false,
}: {
  readonly kind: HudStatKind;
  readonly value: number;
  readonly barColor: string;
  readonly warnHigh?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <HudStatIcon kind={kind} className="h-4 w-4 shrink-0" />
      <div className="flex-1">
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8EEF5]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: barColor }}
          />
        </div>
      </div>
      <span
        className={`w-7 text-right text-[10px] font-extrabold ${
          warnHigh ? 'text-[#C95B3C]' : 'text-[#1A2B3C]'
        }`}
      >
        {Math.round(value)}
      </span>
    </div>
  );
}
