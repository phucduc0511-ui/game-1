import { useEffect, useRef, useState } from 'react';
import { BALANCE, DEFAULT_CHARACTER_LOOK, type RoomPopupAction } from '@core/index';
import type {
  ActionResult,
  ContentPerformanceResult,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridState,
  FilmingContext,
  GameAction,
  GameCatalog,
  GridCoordinate,
  MetaSaveState,
  RoomId,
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
import { MealMenuModal } from '@ui/components/MealMenuModal';
import { MonthlyLogFeed } from '@ui/components/MonthlyLogFeed';
import {
  DockSvgIcon,
  type DockIconKind,
  GRADE_BADGE_STYLE,
  NICHE_VISUAL_META,
  PlatformBadge,
  formatCompactNumber,
} from '@ui/components/SimsIcon';
import { SourceFilmingModal } from '@ui/components/SourceFilmingModal';
import { SourceLibraryModal } from '@ui/components/SourceLibraryModal';
import {
  BottomAvatarVitalsCluster,
  TopLeftClockTimelineHud,
  TopRightMinimapHud,
  type HouseRenderMode,
} from '@ui/components/StatusHud';
import { UpgradeShopModal, type UpgradeShopTab } from '@ui/components/UpgradeShopModal';
import { Room3DScene } from '@ui/scene3d/Room3DScene';
import { RoomDecorPanel } from '@ui/scene3d/RoomDecorPanel';
import { SceneDebugOverlay } from '@ui/scene3d/SceneDebugOverlay';
import { WardrobeModal } from '@ui/scene3d/WardrobeModal';
import {
  captureCharacterAvatarSnapshot,
  captureCharacterAvatarSnapshotAsync,
} from '@ui/scene3d/avatarSnapshot';

type ActiveModalSheet =
  | null
  | 'source_filming'
  | 'source_library'
  | 'content_prep'
  | 'meal_menu'
  | 'life_social'
  | 'upgrade_equipment'
  | 'upgrade_courses'
  | 'upgrade_environment'
  | 'channel_logs'
  | 'wardrobe';

interface RunDashboardScreenProps {
  readonly runState: RunState;
  readonly metaState: MetaSaveState;
  readonly catalog: GameCatalog;
  readonly latestPublishedClip: ContentPerformanceResult | null;
  readonly onDispatch: (
    action: GameAction,
    options?: { readonly silent?: boolean },
  ) => ActionResult | null | void;
  readonly onBuyCosmetic: (itemId: string) => ActionResult | null;
  readonly scoreGrid: (grid: EditGridState) => EditGridScoreBreakdown;
  readonly canPlaceBlock: (
    grid: EditGridState,
    block: EditBlock,
    origin: GridCoordinate,
  ) => boolean;
  readonly onDismissPublishedClip: () => void;
  readonly onShowToast?: (kind: 'info' | 'error', text: string) => void;
  readonly onBackToMenu: () => void;
}

export function RunDashboardScreen({
  runState,
  metaState,
  catalog,
  latestPublishedClip,
  onDispatch,
  onBuyCosmetic,
  scoreGrid,
  canPlaceBlock,
  onDismissPublishedClip,
  onShowToast,
  onBackToMenu,
}: RunDashboardScreenProps) {
  const [renderMode, setRenderMode] = useState<HouseRenderMode>('3d');
  const [viewMode2D, setViewMode2D] = useState<StageViewMode>('dollhouse');
  const [openSheet, setOpenSheet] = useState<ActiveModalSheet>(null);
  const [decorMode, setDecorMode] = useState(false);
  const [selectedDecorSlotId, setSelectedDecorSlotId] = useState<string | null>(null);
  const [filmingInitialContext, setFilmingInitialContext] = useState<FilmingContext | undefined>(
    undefined,
  );
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 && window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(window.innerWidth < 768 && window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Automatically capture a crisp close-up 3D HUD Avatar (GLTF + Direction A) when initializing a new run
  const autoCapturedRunRef = useRef<number | null>(null);
  useEffect(() => {
    if (runState.wardrobeAndDecor?.avatarDataUrl) return;
    if (autoCapturedRunRef.current === runState.runNumber) return;
    autoCapturedRunRef.current = runState.runNumber;

    let mounted = true;
    const look = runState.wardrobeAndDecor?.activeLook ?? DEFAULT_CHARACTER_LOOK;
    void captureCharacterAvatarSnapshotAsync(look, 160).then((asyncSnap) => {
      if (!mounted) return;
      const snapshot = asyncSnap ?? captureCharacterAvatarSnapshot(look, 160);
      if (snapshot) {
        onDispatch(
          { type: 'SET_AVATAR_SNAPSHOT', payload: { avatarDataUrl: snapshot } },
          { silent: true },
        );
      }
    });
    return () => {
      mounted = false;
    };
  }, [onDispatch, runState.runNumber, runState.wardrobeAndDecor]);

  const currentEnvironment = catalog.environments.find(
    (e) => e.tier === runState.creator.environmentTier,
  );
  const currentDay = runState.currentDay ?? 1;
  const daysPerMonth = catalog.config.daysPerMonth ?? BALANCE.dayCycle.daysPerMonth;
  const stamina = runState.creator.vitals.stamina ?? runState.creator.vitals.energy;
  const sourceCount = runState.sourceLibrary?.length ?? 0;
  const isMonthEndDay = currentDay >= daysPerMonth;
  const isNightSlot = (runState.timeSlot ?? 'morning') === 'night';

  const openFilmingWithContext = (ctx?: FilmingContext) => {
    setDecorMode(false);
    setFilmingInitialContext(ctx);
    setOpenSheet('source_filming');
  };

  const openDecorModeWithSlot = (slotId?: string) => {
    setOpenSheet(null);
    setRenderMode('3d');
    setDecorMode(true);
    if (slotId) setSelectedDecorSlotId(slotId);
  };

  const handleToggleDecorMode = () => {
    setDecorMode((prev) => {
      const next = !prev;
      if (next) {
        setOpenSheet(null);
        setRenderMode('3d');
      }
      return next;
    });
  };

  const handleOpenWardrobe = () => {
    setDecorMode(false);
    setOpenSheet('wardrobe');
  };

  const handleHotspot2D = (hotspot: HotspotActionId) => {
    switch (hotspot) {
      case 'film_source':
        openFilmingWithContext(undefined);
        break;
      case 'open_source_library':
        setOpenSheet('source_library');
        break;
      case 'open_gear_shop':
        setOpenSheet('upgrade_equipment');
        break;
      case 'open_course_shop':
        setOpenSheet('upgrade_courses');
        break;
      case 'open_meals':
        setOpenSheet('meal_menu');
        break;
      case 'open_social':
        setOpenSheet('life_social');
        break;
    }
  };

  const handle3DRoomAction = (action: RoomPopupAction) => {
    switch (action.actionType) {
      case 'START_FILMING_BATCH':
        openFilmingWithContext(action.filmingContext);
        break;
      case 'START_EDIT_FROM_SOURCES':
        setOpenSheet('source_library');
        break;
      case 'TAKE_COURSE':
        setOpenSheet('upgrade_courses');
        break;
      case 'OPEN_WARDROBE':
        handleOpenWardrobe();
        break;
      case 'OPEN_DECOR_SHOP': {
        const inferredSlot =
          action.id === 'open_decor'
            ? 'tripod'
            : action.id === 'decor_studio'
              ? 'wall_decor'
              : action.id === 'decor_living'
                ? 'living_decor'
                : action.id === 'decor_kitchen'
                  ? 'kitchen_decor'
                  : undefined;
        openDecorModeWithSlot(inferredSlot);
        break;
      }
      case 'EAT_MEAL':
      case 'BUY_MEAL':
        setOpenSheet('meal_menu');
        break;
      case 'REST':
      case 'SOCIALIZE':
        setOpenSheet('life_social');
        break;
      case 'TIDY_ROOM':
        onDispatch({ type: 'TIDY_ROOM' });
        break;
      case 'SLEEP_NEXT_DAY':
        onDispatch({ type: 'SLEEP_NEXT_DAY' });
        break;
    }
  };

  const handleSwitchRoom = (roomId: RoomId) => {
    onDispatch({ type: 'SWITCH_ROOM', payload: { roomId } });
  };

  const shopInitialTab: UpgradeShopTab =
    openSheet === 'upgrade_courses'
      ? 'courses'
      : openSheet === 'upgrade_environment'
        ? 'environment'
        : 'equipment';

  const showPortrait3DLock = isPortraitMobile && renderMode === '3d';
  const isPortrait2DFallback = isPortraitMobile && renderMode === '2d';

  const compactActionDock = (
    <div className="pointer-events-auto flex shrink-0 items-center gap-1 lg:gap-1.5 rounded-2xl border-2 border-[#2E1E16]/15 bg-white/94 px-2 lg:px-2.5 py-1.5 shadow-md backdrop-blur-md">
      <DockCircleButton
        id="dock-btn-social"
        iconKind="social"
        label="Đời sống"
        bg="#2F7D95"
        onClick={() => setOpenSheet('life_social')}
      />
      <DockCircleButton
        id="dock-btn-storage"
        iconKind="storage"
        label="Ổ cứng"
        bg="#1D72C8"
        badge={sourceCount > 0 ? String(sourceCount) : undefined}
        onClick={() => setOpenSheet('source_library')}
      />
      <DockCircleButton
        id="dock-btn-produce"
        iconKind="produce"
        label="Quay Gộp"
        bg="#46B94E"
        hero
        badge={runState.activeFilmingBatch ? 'REC' : undefined}
        onClick={() => openFilmingWithContext(undefined)}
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

      <button
        type="button"
        id="btn-sleep-next-day"
        onClick={() => onDispatch({ type: 'SLEEP_NEXT_DAY' })}
        className={`${
          stamina <= 25 || isMonthEndDay || isNightSlot
            ? 'sims-btn-green'
            : 'sims-btn-blue'
        } ml-0.5 lg:ml-1 shrink-0 rounded-2xl px-2 lg:px-2.5 py-2 text-[10px] lg:text-[10.5px] font-extrabold uppercase leading-tight tracking-wide`}
        title={`Đi ngủ sang Ngày ${isMonthEndDay ? '1 tháng sau (Chốt tháng)' : currentDay + 1}`}
      >
        {isMonthEndDay ? 'Chốt Tháng ▶' : '🌙 Đi Ngủ ▶'}
      </button>
    </div>
  );

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#FAF3E8]">
      {showPortrait3DLock ? (
        /* Strict Landscape Lock Overlay on Portrait Mobile — never overlaps 3D canvas or landscape HUD */
        <div
          id="landscape-lock-overlay"
          className="flex h-full w-full flex-col items-center justify-center bg-[#FAF3E8] px-6 text-center"
        >
          <div className="sims-panel flex max-w-[340px] flex-col items-center border-2 border-[#2E1E16] bg-white p-6 shadow-xl">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#2E1E16] bg-[#FFF8EB] text-3xl shadow-sm">
              📱↻
            </div>
            <h2 className="text-base font-extrabold text-[#1A2B3C]">
              Xoay ngang điện thoại để vào nhà 3D
            </h2>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#5A6E82]">
              Không gian nhà 3D 3 phòng & HUD 4 góc được thiết kế tối ưu cho màn hình ngang để bạn
              chạm đồ vật, di chuyển và trang trí mượt mà nhất.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-[#2F7D95]">
              <span className="rounded-full bg-[#EAF4F8] px-2.5 py-1">🏠 3 Phòng 3D</span>
              <span className="rounded-full bg-[#EDF9EE] px-2.5 py-1">👕 Tủ đồ 360°</span>
            </div>

            <button
              type="button"
              id="btn-fallback-2d-portrait"
              onClick={() => {
                setDecorMode(false);
                setRenderMode('2d');
              }}
              className="mt-5 rounded-xl border border-[#CBD8E6] bg-[#F4F7FA] px-3.5 py-2 text-xs font-extrabold text-[#485C70] transition hover:bg-[#E8F0F8]"
            >
              Chơi tạm bản 2D dọc
            </button>
          </div>
        </div>
      ) : isPortrait2DFallback ? (
        /* Clean Vertical 2D Fallback Layout (zero landscape HUD overlap) */
        <div className="flex h-full w-full flex-col justify-between bg-[#E5EDF5] p-2">
          <div className="flex items-start justify-between gap-2">
            <TopLeftClockTimelineHud
              runState={runState}
              catalog={catalog}
              onOpenChannelSheet={() => setOpenSheet('channel_logs')}
              onOpenMealModal={() => setOpenSheet('meal_menu')}
            />
            <div className="flex shrink-0 flex-col gap-1">
              <button
                type="button"
                id="btn-portrait-switch-3d"
                onClick={() => setRenderMode('3d')}
                className="rounded-xl border border-[#2E1E16]/20 bg-[#EDF9EE] px-2.5 py-1.5 text-[10px] font-extrabold text-[#247A2B] shadow-xs"
              >
                🏠 Nhà 3D
              </button>
              <button
                type="button"
                onClick={handleOpenWardrobe}
                className="rounded-xl border border-[#2E1E16]/15 bg-white px-2.5 py-1.5 text-[10px] font-extrabold text-[#1A2B3C] shadow-xs"
              >
                👕 Tủ đồ
              </button>
              <button
                type="button"
                onClick={onBackToMenu}
                className="rounded-xl border border-[#CBD8E6] bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#5A6E82]"
              >
                Menu
              </button>
            </div>
          </div>

          <div className="my-2 min-h-0 flex-1 overflow-hidden">
            <DollhouseStage
              runState={runState}
              currentEnvironment={currentEnvironment}
              viewMode={viewMode2D}
              onToggleViewMode={setViewMode2D}
              onHotspotClick={handleHotspot2D}
            />
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <BottomAvatarVitalsCluster
              runState={runState}
              latestClip={latestPublishedClip}
              onOpenLifePanel={() => setOpenSheet('life_social')}
              onOpenMealModal={() => setOpenSheet('meal_menu')}
            />
            <div className="max-w-full overflow-x-auto">{compactActionDock}</div>
          </div>
        </div>
      ) : (
        /* Landscape Mode (Mobile Landscape 844x390 / 915x412 & Desktop PC): Full 3D Stage + 4-Corner HUD */
        <>
          {/* Full-Viewport Center Stage (>80% dedicated to 3D Cutaway House or 2D Dollhouse) */}
          <div className="absolute inset-0 z-0">
            {renderMode === '3d' ? (
              <Room3DScene
                runState={runState}
                metaState={metaState}
                decorMode={decorMode}
                selectedDecorSlotId={selectedDecorSlotId}
                onSelectDecorSlot={setSelectedDecorSlotId}
                onRoomAction={(act) => handle3DRoomAction(act)}
                onSwitchRoom={handleSwitchRoom}
                onOpenOutdoorTrip={() => openFilmingWithContext('outdoor_trip')}
                onBlockedAction={(reason) => onShowToast?.('error', reason)}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#E5EDF5] px-2 py-16">
                <div className="flex h-full w-full max-w-[520px] flex-col">
                  <DollhouseStage
                    runState={runState}
                    currentEnvironment={currentEnvironment}
                    viewMode={viewMode2D}
                    onToggleViewMode={setViewMode2D}
                    onHotspotClick={handleHotspot2D}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4-Corner Landscape HUD Overlay (pointer-events-none leaves >80% 3D stage clickable) */}
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-1.5 sm:p-2.5">
            {/* Top Row: Top-Left Sun/Moon Clock + 28-Day Milestones | Top-Right Wardrobe/Decor/Minimap */}
            <div className="flex flex-nowrap items-start justify-between gap-2">
              <TopLeftClockTimelineHud
                runState={runState}
                catalog={catalog}
                onOpenChannelSheet={() => setOpenSheet('channel_logs')}
                onOpenMealModal={() => setOpenSheet('meal_menu')}
              />

              {!decorMode && (
                <TopRightMinimapHud
                  runState={runState}
                  metaState={metaState}
                  renderMode={renderMode}
                  decorMode={decorMode}
                  onChangeRenderMode={(mode) => {
                    if (mode === '2d') setDecorMode(false);
                    setRenderMode(mode);
                  }}
                  onOpenWardrobe={handleOpenWardrobe}
                  onToggleDecorMode={handleToggleDecorMode}
                  onSwitchRoom={handleSwitchRoom}
                  onOpenOutdoorTrip={() => openFilmingWithContext('outdoor_trip')}
                  onBackToMenu={onBackToMenu}
                />
              )}
            </div>

            {/* Bottom Row: Bottom-Left Avatar & 4 Need Bars | Bottom-Right Compact Sims Dock + Sleep CTA */}
            <div className="flex flex-nowrap items-end justify-between gap-2">
              <BottomAvatarVitalsCluster
                runState={runState}
                latestClip={latestPublishedClip}
                onOpenLifePanel={() => setOpenSheet('life_social')}
                onOpenMealModal={() => setOpenSheet('meal_menu')}
              />

              {!decorMode && compactActionDock}
            </div>
          </div>

          {/* Live 3D Room Decor & Upgrade Mode Side Panel */}
          {decorMode && renderMode === '3d' && (
            <RoomDecorPanel
              runState={runState}
              metaState={metaState}
              catalog={catalog}
              selectedSlotId={selectedDecorSlotId}
              onSelectSlot={setSelectedDecorSlotId}
              onSwitchRoom={handleSwitchRoom}
              onDispatch={onDispatch}
              onBuyCosmetic={onBuyCosmetic}
              onClose={() => setDecorMode(false)}
            />
          )}
        </>
      )}

      {/* Optional ?debug=1 Live 3D Diagnostics Overlay (hidden by default) */}
      <SceneDebugOverlay />

      {/* Active Sheets */}
      {openSheet === 'wardrobe' && (
        <WardrobeModal
          runState={runState}
          metaState={metaState}
          catalog={catalog}
          onDispatch={onDispatch}
          onBuyCosmetic={onBuyCosmetic}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'source_filming' && (
        <SourceFilmingModal
          runState={runState}
          catalog={catalog}
          initialContext={filmingInitialContext}
          onDispatch={onDispatch}
          onOpenStorage={() => setOpenSheet('source_library')}
          onOpenQuickClip={() => setOpenSheet('content_prep')}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'source_library' && (
        <SourceLibraryModal
          runState={runState}
          catalog={catalog}
          onDispatch={onDispatch}
          onOpenFilming={() => openFilmingWithContext(undefined)}
          onOpenQuickClip={() => setOpenSheet('content_prep')}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'content_prep' && (
        <ContentPrepModal
          runState={runState}
          catalog={catalog}
          onDispatch={onDispatch}
          onOpenSourceFilming={() => openFilmingWithContext(undefined)}
          onOpenSourceLibrary={() => setOpenSheet('source_library')}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'meal_menu' && (
        <MealMenuModal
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
          onOpenMealModal={() => setOpenSheet('meal_menu')}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {(openSheet === 'upgrade_equipment' ||
        openSheet === 'upgrade_courses' ||
        openSheet === 'upgrade_environment') && (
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
  badge,
  onClick,
}: {
  readonly id: string;
  readonly iconKind: DockIconKind;
  readonly label: string;
  readonly bg: string;
  readonly hero?: boolean;
  readonly badge?: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      className="relative flex flex-col items-center gap-0.5 focus:outline-none"
    >
      <span
        className={`sims-circle-dock-btn relative ${hero ? 'h-10 w-10' : 'h-8 w-8'}`}
        style={{ backgroundColor: bg }}
      >
        <DockSvgIcon kind={iconKind} className={hero ? 'h-5 w-5' : 'h-4 w-4'} />
        {badge && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-white bg-[#C95B3C] px-1 text-[8px] font-extrabold text-white shadow-xs">
            {badge}
          </span>
        )}
      </span>
      <span className="whitespace-nowrap text-[8.5px] font-extrabold text-[#485C70]">{label}</span>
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
