import { getEnvironmentSleepStaminaBonus } from '@core/index';
import type { EnvironmentDefinition, RunState } from '@game-types/index';
import {
  DOLLHOUSE_MAP_ASSET,
  HotspotPinIcon,
  STUDIO_SCENE_BY_TIER,
} from '@ui/components/SimsIcon';

export type StageViewMode = 'dollhouse' | 'studio';

export type HotspotActionId =
  | 'film_source'
  | 'open_source_library'
  | 'open_gear_shop'
  | 'open_course_shop'
  | 'open_meals'
  | 'open_social';

interface DollhouseStageProps {
  readonly runState: RunState;
  readonly currentEnvironment: EnvironmentDefinition | undefined;
  readonly viewMode: StageViewMode;
  readonly onToggleViewMode: (mode: StageViewMode) => void;
  readonly onHotspotClick: (hotspot: HotspotActionId) => void;
}

interface HotspotConfig {
  readonly id: HotspotActionId;
  readonly label: string;
  readonly subLabel: string;
  readonly top: string;
  readonly left: string;
  readonly accentColor: string;
}

const DOLLHOUSE_HOTSPOTS: ReadonlyArray<HotspotConfig> = [
  {
    id: 'film_source',
    label: 'Bàn Quay & PC',
    subLabel: 'Đi Quay Source',
    top: '27%',
    left: '27%',
    accentColor: '#46B94E',
  },
  {
    id: 'open_gear_shop',
    label: 'Kệ Gear & Đèn',
    subLabel: 'Sắm Thiết Bị',
    top: '19%',
    left: '72%',
    accentColor: '#D89B62',
  },
  {
    id: 'open_course_shop',
    label: 'Góc Học Tập',
    subLabel: 'Học Skill',
    top: '51%',
    left: '76%',
    accentColor: '#2F7D95',
  },
  {
    id: 'open_meals',
    label: 'Bếp & Tủ Ăn',
    subLabel: 'Ăn Uống / Hồi No',
    top: '72%',
    left: '26%',
    accentColor: '#1D72C8',
  },
  {
    id: 'open_social',
    label: 'Cửa & Sofa',
    subLabel: 'Xã Hội & Nghỉ',
    top: '77%',
    left: '68%',
    accentColor: '#C95B3C',
  },
];

export function DollhouseStage({
  runState,
  currentEnvironment,
  viewMode,
  onToggleViewMode,
  onHotspotClick,
}: DollhouseStageProps) {
  const studioImg = STUDIO_SCENE_BY_TIER[runState.creator.environmentTier];
  const sourceCount = runState.sourceLibrary?.length ?? 0;

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#D4E0EC] bg-[#EAE2D7] shadow-inner">
      {/* Top Floating View Mode Switcher + Source/Booking Indicator */}
      <div className="absolute left-2.5 right-2.5 top-2.5 z-10 flex items-center justify-between gap-1.5">
        <div className="inline-flex rounded-full border border-[#DCE4EE] bg-white/95 p-0.5 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            id="btn-view-dollhouse"
            onClick={() => onToggleViewMode('dollhouse')}
            className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition ${
              viewMode === 'dollhouse'
                ? 'bg-[#1D72C8] text-white'
                : 'text-[#5A6E82] hover:text-[#1A2B3C]'
            }`}
          >
            Bản Đồ Phòng
          </button>
          <button
            type="button"
            id="btn-view-studio"
            onClick={() => onToggleViewMode('studio')}
            className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition ${
              viewMode === 'studio'
                ? 'bg-[#1D72C8] text-white'
                : 'text-[#5A6E82] hover:text-[#1A2B3C]'
            }`}
          >
            Góc Quay (T{runState.creator.environmentTier})
          </button>
        </div>

        <div className="flex items-center gap-1">
          {sourceCount >= 2 && (
            <button
              type="button"
              id="btn-stage-source-ready"
              onClick={() => onHotspotClick('open_source_library')}
              className="rounded-full border border-[#46B94E] bg-[#EDF9EE]/95 px-2 py-1 text-[10px] font-extrabold text-[#247A2B] shadow-xs"
            >
              💾 {sourceCount} Source · Dựng ▶
            </button>
          )}
          {runState.acceptedBookingOffers.length > 0 && (
            <button
              type="button"
              id="btn-stage-booking-reminder"
              onClick={() => onHotspotClick('open_source_library')}
              className="rounded-full border border-[#D89B62] bg-[#FFF8EB]/95 px-2 py-1 text-[10px] font-extrabold text-[#9B5C1B] shadow-xs"
            >
              💼 {runState.acceptedBookingOffers.length} QC
            </button>
          )}
        </div>
      </div>

      {/* Main Scene Canvas */}
      {viewMode === 'dollhouse' ? (
        <div className="relative h-full min-h-[280px] w-full flex-1 select-none">
          <img
            src={DOLLHOUSE_MAP_ASSET}
            alt="Bản đồ căn phòng Top-down Dollhouse"
            className="h-full w-full object-cover object-center"
          />

          {/* 5 Interactive Clickable Sims 4 Hotspots */}
          {DOLLHOUSE_HOTSPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              id={`hotspot-${spot.id}`}
              onClick={() => onHotspotClick(spot.id)}
              style={{ top: spot.top, left: spot.left }}
              className="hotspot-float group absolute z-10 flex flex-col items-center focus:outline-none"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-md transition-transform group-hover:scale-110 group-active:scale-95"
                style={{ backgroundColor: spot.accentColor }}
              >
                <HotspotPinIcon className="h-5 w-5" />
              </span>
              <span className="mt-1 whitespace-nowrap rounded-xl border border-[#DCE4EE] bg-white/95 px-2 py-0.5 text-center shadow-md backdrop-blur-xs">
                <span className="block text-[10px] font-extrabold leading-tight text-[#1A2B3C]">
                  {spot.label}
                </span>
                <span
                  className="block text-[9px] font-bold leading-tight"
                  style={{ color: spot.accentColor }}
                >
                  {spot.subLabel}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="relative flex h-full min-h-[280px] w-full flex-1 flex-col justify-end">
          <img
            src={studioImg}
            alt={currentEnvironment?.name ?? 'Phòng quay hiện tại'}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A2B3C]/75 via-transparent to-[#1A2B3C]/20" />

          <div className="relative z-10 m-3 flex items-end justify-between gap-2 rounded-2xl border border-white/40 bg-white/92 p-3 backdrop-blur-md">
            <div className="min-w-0">
              <span className="inline-block rounded-full bg-[#EAF3FC] px-2 py-0.5 text-[10px] font-extrabold text-[#1D72C8]">
                Môi trường Tier {runState.creator.environmentTier} · Trần điểm{' '}
                {currentEnvironment?.qualityCap ?? 68}
              </span>
              <h3 className="mt-0.5 truncate text-sm font-extrabold text-[#1A2B3C]">
                {currentEnvironment?.name ?? 'Phòng trọ khởi nghiệp'}
              </h3>
              <p className="text-[11px] text-[#5A6E82]">
                Chi phí thuê: ${runState.creator.finances.monthlyUpkeep}/tháng · Hồi +
                {getEnvironmentSleepStaminaBonus(currentEnvironment?.monthlyEnergyRecovery ?? 28)}{' '}
                Thể lực/đêm
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-1.5">
              <button
                type="button"
                id="btn-studio-produce"
                onClick={() => onHotspotClick('film_source')}
                className="sims-btn-green rounded-xl px-3 py-1.5 text-xs font-extrabold"
              >
                🎬 Quay Source
              </button>
              <button
                type="button"
                id="btn-studio-upgrade-room"
                onClick={() => onHotspotClick('open_gear_shop')}
                className="sims-btn-blue rounded-xl px-3 py-1.5 text-[11px] font-bold"
              >
                Nâng Cấp Phòng
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
