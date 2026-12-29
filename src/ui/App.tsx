import { useEffect } from 'react';
import { RasterAssetPreloader } from '@ui/components/SimsIcon';
import { useGameEngine } from '@ui/hooks/useGameEngine';
import { EndOfRunScreen } from '@ui/screens/EndOfRunScreen';
import { LegacyShopScreen } from '@ui/screens/LegacyShopScreen';
import { MainMenuScreen } from '@ui/screens/MainMenuScreen';
import { RunDashboardScreen } from '@ui/screens/RunDashboardScreen';

export function App() {
  const {
    catalog,
    metaState,
    runState,
    unlockedNiches,
    activeScreen,
    toastMessage,
    latestPublishedClip,
    startNewRun,
    continueRun,
    navigateTo,
    dispatch,
    buyCosmeticItem,
    scoreGrid,
    canPlaceBlock,
    getUpgradeCost,
    buyMetaUpgrade,
    finishEndedRunToShop,
    dismissPublishedClip,
    showToast,
    dismissToast,
  } = useGameEngine();

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      dismissToast();
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [dismissToast, toastMessage]);

  const isDashboard = activeScreen === 'dashboard' && Boolean(runState);

  return (
    <div
      className={
        isDashboard
          ? 'h-[100dvh] w-full overflow-hidden bg-[#FAF3E8]'
          : 'mx-auto min-h-[100dvh] w-full max-w-[460px] bg-[#F4F7FA] shadow-[0_0_40px_rgba(24,50,78,0.12)] sm:border-x sm:border-[#D4E0EC]'
      }
    >
      <RasterAssetPreloader />
      {/* Floating Non-blocking Toast Banner */}
      {toastMessage && (
        <div
          className={`pointer-events-none fixed left-1/2 top-2 z-[60] w-full -translate-x-1/2 px-2 ${
            isDashboard ? 'max-w-[235px] lg:max-w-[340px]' : 'max-w-[420px]'
          }`}
        >
          <button
            type="button"
            onClick={dismissToast}
            className={`pointer-events-auto flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-1.5 text-left text-[11px] font-bold shadow-lg backdrop-blur-md ${
              toastMessage.kind === 'error'
                ? 'border-[#E8B4A6] bg-[#FDF1ED]/96 text-[#A33B1E]'
                : 'border-[#C5DDF4] bg-white/96 text-[#1A2B3C]'
            }`}
          >
            <span className="line-clamp-2">{toastMessage.text}</span>
            <span className="shrink-0 text-[10px] text-[#5A6E82]">✕</span>
          </button>
        </div>
      )}

      {isDashboard && runState ? (
        <RunDashboardScreen
          runState={runState}
          metaState={metaState}
          catalog={catalog}
          latestPublishedClip={latestPublishedClip}
          onDispatch={(action, options) => dispatch(action, options)}
          onBuyCosmetic={buyCosmeticItem}
          scoreGrid={scoreGrid}
          canPlaceBlock={canPlaceBlock}
          onDismissPublishedClip={dismissPublishedClip}
          onShowToast={showToast}
          onBackToMenu={() => navigateTo('main_menu')}
        />
      ) : activeScreen === 'end_of_run' && runState ? (
        <EndOfRunScreen
          runState={runState}
          onCommitAndOpenLegacyShop={finishEndedRunToShop}
        />
      ) : activeScreen === 'legacy_shop' ? (
        <LegacyShopScreen
          catalog={catalog}
          metaState={metaState}
          getUpgradeCost={getUpgradeCost}
          onBuyUpgrade={buyMetaUpgrade}
          onBackToMainMenu={() => navigateTo('main_menu')}
        />
      ) : (
        <MainMenuScreen
          catalog={catalog}
          metaState={metaState}
          existingRun={runState}
          unlockedNiches={unlockedNiches}
          onStartNewRun={startNewRun}
          onContinueRun={continueRun}
          onOpenLegacyShop={() => navigateTo('legacy_shop')}
        />
      )}
    </div>
  );
}
