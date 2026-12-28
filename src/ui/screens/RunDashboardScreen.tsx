import { useState } from 'react';
import type {
  ContentPerformanceResult,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridState,
  GameAction,
  GameCatalog,
  GridCoordinate,
  RunState,
} from '@game-types/index';
import { ContentPrepModal } from '@ui/components/ContentPrepModal';
import { DevelopmentCardModal } from '@ui/components/DevelopmentCardModal';
import {
  DollhouseStage,
  type HotspotActionId,
  type StageViewMode,
} from '@ui/components/DollhouseStage';
import { EditGridMiniGame } from '@ui/components/EditGridMiniGame';
import { EventAndBookingModal } from '@ui/components/EventAndBookingModal';
import { FilmingMiniGame } from '@ui/components/FilmingMiniGame';
import { LifeSocialPanel } from '@ui/components/LifeSocialPanel';
import { MonthlyLogFeed } from '@ui/components/MonthlyLogFeed';
import {
  DockSvgIcon,
  type DockIconKind,
  GRADE_BADGE_STYLE,
  NICHE_VISUAL_META,
  PlatformBadge,
  formatCompactNumber,
} from '@ui/components/SimsIcon';
import { BottomAvatarVitalsCluster, TopStatusHud } from '@ui/components/StatusHud';
import { UpgradeShopModal, type UpgradeShopTab } from '@ui/components/UpgradeShopModal';

type ActiveModalSheet =
  | null
  | 'content_prep'
  | 'life_social'
  | 'upgrade_equipment'
  | 'upgrade_courses'
  | 'channel_logs';

interface RunDashboardScreenProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly latestPublishedClip: ContentPerformanceResult | null;
  readonly onDispatch: (action: GameAction) => void;
  readonly scoreGrid: (grid: EditGridState) => EditGridScoreBreakdown;
  readonly canPlaceBlock: (
    grid: EditGridState,
    block: EditBlock,
    origin: GridCoordinate,
  ) => boolean;
  readonly onDismissPublishedClip: () => void;
  readonly onBackToMenu: () => void;
}

export function RunDashboardScreen({
  runState,
  catalog,
  latestPublishedClip,
  onDispatch,
  scoreGrid,
  canPlaceBlock,
  onDismissPublishedClip,
  onBackToMenu,
}: RunDashboardScreenProps) {
  const [viewMode, setViewMode] = useState<StageViewMode>('dollhouse');
  const [openSheet, setOpenSheet] = useState<ActiveModalSheet>(null);

  const currentEnvironment = catalog.environments.find(
    (e) => e.tier === runState.creator.environmentTier,
  );

  const handleHotspot = (hotspot: HotspotActionId) => {
    switch (hotspot) {
      case 'produce_clip':
        setOpenSheet('content_prep');
        break;
      case 'open_gear_shop':
        setOpenSheet('upgrade_equipment');
        break;
      case 'open_course_shop':
        setOpenSheet('upgrade_courses');
        break;
      case 'quick_rest':
        if (runState.actionPointsRemaining >= 1) {
          onDispatch({ type: 'REST', payload: { option: 'basic_rest' } });
        } else {
          setOpenSheet('life_social');
        }
        break;
      case 'open_social':
        setOpenSheet('life_social');
        break;
    }
  };

  const shopInitialTab: UpgradeShopTab =
    openSheet === 'upgrade_courses' ? 'courses' : 'equipment';

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#F4F7FA]">
      {/* 1. Edge-Pinned Top Status HUD */}
      <TopStatusHud
        runState={runState}
        catalog={catalog}
        onBackToMenu={onBackToMenu}
        onOpenChannelSheet={() => setOpenSheet('channel_logs')}
      />

      {/* 2. Spacious Center Interactive Stage (Dollhouse Hotspots / Studio Tier 0-3) */}
      <main className="flex min-h-0 flex-1 flex-col gap-2 p-2.5">
        <DollhouseStage
          runState={runState}
          currentEnvironment={currentEnvironment}
          viewMode={viewMode}
          onToggleViewMode={setViewMode}
          onHotspotClick={handleHotspot}
        />

        {/* 3. Edge-Pinned Sims 4 Avatar Portrait & Vitals Cluster */}
        <BottomAvatarVitalsCluster
          runState={runState}
          latestClip={latestPublishedClip}
          onOpenLifePanel={() => setOpenSheet('life_social')}
        />
      </main>

      {/* 4. Sims 4 Circular Icon Action Dock + End Month CTA */}
      <footer className="z-20 border-t border-[#DCE4EE] bg-white px-2.5 pb-3 pt-2 shadow-[0_-4px_14px_rgba(24,50,78,0.06)]">
        <div className="flex items-center justify-between gap-1.5">
          {/* Circular Sims 4 Menu Buttons */}
          <div className="flex items-center gap-1.5">
            <DockCircleButton
              id="dock-btn-view"
              iconKind="dollhouse"
              label="Góc nhìn"
              bg="#1D72C8"
              onClick={() =>
                setViewMode((prev) => (prev === 'dollhouse' ? 'studio' : 'dollhouse'))
              }
            />
            <DockCircleButton
              id="dock-btn-social"
              iconKind="social"
              label="Đời sống"
              bg="#2F7D95"
              onClick={() => setOpenSheet('life_social')}
            />
            <DockCircleButton
              id="dock-btn-produce"
              iconKind="produce"
              label="Quay Clip"
              bg="#46B94E"
              hero
              onClick={() => setOpenSheet('content_prep')}
            />
            <DockCircleButton
              id="dock-btn-shop"
              iconKind="shop"
              label="Nâng cấp"
              bg="#D89B62"
              onClick={() => setOpenSheet('upgrade_equipment')}
            />
            <DockCircleButton
              id="dock-btn-logs"
              iconKind="log"
              label="Kênh"
              bg="#4B6B8A"
              onClick={() => setOpenSheet('channel_logs')}
            />
          </div>

          {/* Next Month Turn Button */}
          <button
            type="button"
            id="btn-end-month"
            onClick={() => onDispatch({ type: 'END_MONTH' })}
            className={`${
              runState.actionPointsRemaining === 0 ? 'sims-btn-green' : 'sims-btn-blue'
            } shrink-0 rounded-2xl px-2.5 py-2.5 text-[11px] font-extrabold uppercase tracking-wide`}
          >
            Qua Tháng ▶
          </button>
        </div>
      </footer>

      {/* Active Sheets */}
      {openSheet === 'content_prep' && (
        <ContentPrepModal
          runState={runState}
          catalog={catalog}
          onDispatch={onDispatch}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'life_social' && (
        <LifeSocialPanel
          runState={runState}
          catalog={catalog}
          onDispatch={onDispatch}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {(openSheet === 'upgrade_equipment' || openSheet === 'upgrade_courses') && (
        <UpgradeShopModal
          runState={runState}
          catalog={catalog}
          initialTab={shopInitialTab}
          onDispatch={onDispatch}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'channel_logs' && (
        <MonthlyLogFeed
          runState={runState}
          catalog={catalog}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {/* Priority Gameplay Overlays: Production -> Dev Card -> Event/Booking -> Clip Report */}
      {runState.activeProduction?.phase === 'filming' && (
        <FilmingMiniGame
          session={runState.activeProduction}
          environmentTier={runState.creator.environmentTier}
          onDispatch={onDispatch}
        />
      )}

      {runState.activeProduction?.phase === 'editing' && (
        <EditGridMiniGame
          session={runState.activeProduction}
          scoreGrid={scoreGrid}
          canPlaceBlock={canPlaceBlock}
          onDispatch={onDispatch}
        />
      )}

      {!runState.activeProduction && runState.pendingDevelopmentDraft && (
        <DevelopmentCardModal
          draft={runState.pendingDevelopmentDraft}
          onDispatch={onDispatch}
        />
      )}

      {!runState.activeProduction &&
        !runState.pendingDevelopmentDraft &&
        (runState.pendingEvent || runState.pendingBookingOffer) && (
          <EventAndBookingModal
            pendingEvent={runState.pendingEvent}
            pendingBooking={runState.pendingBookingOffer}
            onDispatch={onDispatch}
          />
        )}

      {!runState.activeProduction &&
        !runState.pendingDevelopmentDraft &&
        !runState.pendingEvent &&
        !runState.pendingBookingOffer &&
        latestPublishedClip && (
          <PublishedClipResultModal
            clip={latestPublishedClip}
            onClose={onDismissPublishedClip}
          />
        )}
    </div>
  );
}

function DockCircleButton({
  id,
  iconKind,
  label,
  bg,
  hero = false,
  onClick,
}: {
  readonly id: string;
  readonly iconKind: DockIconKind;
  readonly label: string;
  readonly bg: string;
  readonly hero?: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      className="flex flex-col items-center gap-0.5 focus:outline-none"
    >
      <span
        className={`sims-circle-dock-btn ${hero ? 'h-12 w-12' : 'h-9 w-9'}`}
        style={{ backgroundColor: bg }}
      >
        <DockSvgIcon kind={iconKind} className={hero ? 'h-6 w-6' : 'h-[18px] w-[18px]'} />
      </span>
      <span className="whitespace-nowrap text-[9px] font-extrabold text-[#485C70]">{label}</span>
    </button>
  );
}

function PublishedClipResultModal({
  clip,
  onClose,
}: {
  readonly clip: ContentPerformanceResult;
  readonly onClose: () => void;
}) {
  const gradeStyle = GRADE_BADGE_STYLE[clip.grade];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/55 p-3 backdrop-blur-xs">
      <div className="sims-panel animate-sheet-up w-full max-w-[390px] overflow-hidden p-4">
        <div className="flex items-center justify-between gap-3 border-b border-[#E6EEF6] pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <PlatformBadge platform={clip.platform} />
              {clip.isViral && (
                <span className="rounded-full bg-[#FCECE7] px-2 py-0.5 text-[10px] font-extrabold text-[#C95B3C]">
                  🔥 NỔ VIRAL!
                </span>
              )}
            </div>
            <h3 className="mt-1 text-base font-extrabold text-[#1A2B3C]">
              Clip {NICHE_VISUAL_META[clip.primaryNiche].shortName} Đã Lên Sóng!
            </h3>
          </div>

          <div
            className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-extrabold"
            style={{
              backgroundColor: gradeStyle.bg,
              color: gradeStyle.text,
              borderColor: gradeStyle.border,
            }}
          >
            <span className="text-xl leading-none">{clip.grade}</span>
            <span className="text-[10px]">{clip.qualityScore}/100</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="sims-panel-soft p-2.5">
            <div className="text-[10px] font-bold text-[#5A6E82]">Lượt Xem</div>
            <div className="text-sm font-extrabold text-[#1A2B3C]">
              +{formatCompactNumber(clip.views)}
            </div>
          </div>
          <div className="sims-panel-soft p-2.5">
            <div className="text-[10px] font-bold text-[#5A6E82]">Người Đăng Ký Mới</div>
            <div className="text-sm font-extrabold text-[#1D72C8]">
              +{formatCompactNumber(clip.newSubscribers)}
            </div>
          </div>
          <div className="sims-panel-soft p-2.5">
            <div className="text-[10px] font-bold text-[#5A6E82]">Fan Cứng Trung Thành</div>
            <div className="text-sm font-extrabold text-[#2F7D95]">
              +{formatCompactNumber(clip.newCoreFans)}
            </div>
          </div>
          <div className="sims-panel-soft p-2.5">
            <div className="text-[10px] font-bold text-[#5A6E82]">Tổng Doanh Thu Clip</div>
            <div className="text-sm font-extrabold text-[#2B8A32]">
              +${clip.revenue.toLocaleString('vi-VN')}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
          {clip.hadTrendMatch && (
            <span className="rounded-full bg-[#FCECE7] px-2 py-0.5 text-[#C95B3C]">
              🔥 Bắt trúng Trend tháng
            </span>
          )}
          {clip.hadTalentMatch && (
            <span className="rounded-full bg-[#FFF4E2] px-2 py-0.5 text-[#A55E16]">
              ✨ Đúng sở trường
            </span>
          )}
          {clip.hadSynergyBonus && (
            <span className="rounded-full bg-[#E9F8EA] px-2 py-0.5 text-[#287D2F]">
              🤝 Thưởng Đa ngành +15%
            </span>
          )}
          {clip.bookingPayout > 0 && (
            <span className="rounded-full bg-[#FFF6E8] px-2 py-0.5 text-[#9A5B1A]">
              💼 Tiền Booking +${clip.bookingPayout}
            </span>
          )}
          {clip.hadBookingBacklash && (
            <span className="rounded-full bg-[#FCECE7] px-2 py-0.5 text-[#A8381B]">
              ⚠️ Bị khán giả bóc phốt QC!
            </span>
          )}
        </div>

        <button
          type="button"
          id="btn-close-clip-result"
          onClick={onClose}
          className="sims-btn-green mt-3.5 w-full rounded-xl py-2.5 text-xs font-extrabold uppercase"
        >
          Tuyệt Vời! Tiếp Tục ▶
        </button>
      </div>
    </div>
  );
}
