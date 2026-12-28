import { useCallback, useEffect, useMemo, useState } from 'react';
import { canPlaceBlock as coreCanPlaceBlock, gameEngine } from '@core/index';
import type {
  ActionResult,
  ContentPerformanceResult,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridState,
  GameAction,
  GameCatalog,
  GridCoordinate,
  MetaPurchaseResult,
  MetaSaveState,
  MetaUpgradeId,
  NewRunOptions,
  NicheId,
  RunState,
  TurnReport,
} from '@game-types/index';

const META_STORAGE_KEY = 'creator_legacy_meta_v1';
const RUN_STORAGE_KEY = 'creator_legacy_run_v1';

export type AppScreenId = 'main_menu' | 'dashboard' | 'end_of_run' | 'legacy_shop';

function loadStoredMeta(): MetaSaveState {
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return gameEngine.createInitialMetaState();
    const parsed = JSON.parse(raw) as MetaSaveState;
    if (parsed && parsed.version === 1 && parsed.upgrades) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage and start clean
  }
  return gameEngine.createInitialMetaState();
}

function loadStoredRun(): RunState | null {
  try {
    const raw = window.localStorage.getItem(RUN_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (gameEngine.migrateRunState) {
      return gameEngine.migrateRunState(parsed);
    }
    const legacy = parsed as RunState;
    if (legacy && typeof legacy.currentMonth === 'number' && legacy.creator) {
      return legacy;
    }
  } catch {
    // Ignore corrupted storage
  }
  return null;
}

export interface UseGameEngineReturn {
  readonly catalog: GameCatalog;
  readonly metaState: MetaSaveState;
  readonly runState: RunState | null;
  readonly unlockedNiches: ReadonlyArray<NicheId>;
  readonly activeScreen: AppScreenId;
  readonly toastMessage: { readonly kind: 'info' | 'error'; readonly text: string } | null;
  readonly latestPublishedClip: ContentPerformanceResult | null;
  readonly startNewRun: (options: NewRunOptions) => void;
  readonly continueRun: () => void;
  readonly navigateTo: (screen: AppScreenId) => void;
  readonly dispatch: (action: GameAction) => ActionResult | null;
  readonly scoreGrid: (grid: EditGridState) => EditGridScoreBreakdown;
  readonly canPlaceBlock: (
    grid: EditGridState,
    block: EditBlock,
    origin: GridCoordinate,
  ) => boolean;
  readonly getUpgradeCost: (upgradeId: MetaUpgradeId) => number;
  readonly buyMetaUpgrade: (upgradeId: MetaUpgradeId) => MetaPurchaseResult;
  readonly finishEndedRunToShop: () => void;
  readonly dismissPublishedClip: () => void;
  readonly dismissToast: () => void;
}

export function useGameEngine(): UseGameEngineReturn {
  const catalog = useMemo(() => gameEngine.getCatalog(), []);

  const [metaState, setMetaState] = useState<MetaSaveState>(() => loadStoredMeta());
  const [runState, setRunState] = useState<RunState | null>(() => loadStoredRun());
  const [activeScreen, setActiveScreen] = useState<AppScreenId>(() => {
    const existing = loadStoredRun();
    if (!existing) return 'main_menu';
    return existing.isEnded ? 'end_of_run' : 'dashboard';
  });
  const [toastMessage, setToastMessage] = useState<{
    readonly kind: 'info' | 'error';
    readonly text: string;
  } | null>(null);
  const [latestPublishedClip, setLatestPublishedClip] =
    useState<ContentPerformanceResult | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(metaState));
    } catch {
      // Ignore quota issues
    }
  }, [metaState]);

  useEffect(() => {
    try {
      if (runState) {
        window.localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(runState));
      } else {
        window.localStorage.removeItem(RUN_STORAGE_KEY);
      }
    } catch {
      // Ignore quota issues
    }
  }, [runState]);

  const unlockedNiches = useMemo(
    () => gameEngine.getUnlockedNiches(metaState),
    [metaState],
  );

  const startNewRun = useCallback(
    (options: NewRunOptions) => {
      const seed = options.seed ?? Math.floor(Date.now() % 1_000_000) + 1;
      const newRun = gameEngine.createNewRun(metaState, { ...options, seed });
      setRunState(newRun);
      setLatestPublishedClip(null);
      setToastMessage({
        kind: 'info',
        text: `Bắt đầu Kiếp #${newRun.runNumber} cùng ${newRun.creator.name}!`,
      });
      setActiveScreen('dashboard');
    },
    [metaState],
  );

  const continueRun = useCallback(() => {
    if (!runState) return;
    setActiveScreen(runState.isEnded ? 'end_of_run' : 'dashboard');
  }, [runState]);

  const navigateTo = useCallback((screen: AppScreenId) => {
    setActiveScreen(screen);
  }, []);

  const handleTurnReport = useCallback((report: TurnReport) => {
    if (report.contentResult) {
      setLatestPublishedClip(report.contentResult);
    }
    if (report.summaryText) {
      setToastMessage({ kind: 'info', text: report.summaryText });
    }
  }, []);

  const dispatch = useCallback(
    (action: GameAction): ActionResult | null => {
      if (!runState) return null;
      const result = gameEngine.dispatchAction(runState, action);

      if (result.ok) {
        setRunState(result.state);
        handleTurnReport(result.report);
        if (result.state.isEnded) {
          setActiveScreen('end_of_run');
        }
      } else {
        setToastMessage({ kind: 'error', text: result.message });
      }
      return result;
    },
    [handleTurnReport, runState],
  );

  const scoreGrid = useCallback(
    (grid: EditGridState): EditGridScoreBreakdown => gameEngine.scoreEditGrid(grid),
    [],
  );

  const canPlaceBlock = useCallback(
    (grid: EditGridState, block: EditBlock, origin: GridCoordinate): boolean =>
      coreCanPlaceBlock(grid, block, origin),
    [],
  );

  const getUpgradeCost = useCallback(
    (upgradeId: MetaUpgradeId): number => gameEngine.getMetaUpgradeCost(metaState, upgradeId),
    [metaState],
  );

  const buyMetaUpgrade = useCallback(
    (upgradeId: MetaUpgradeId): MetaPurchaseResult => {
      const result = gameEngine.purchaseMetaUpgrade(metaState, upgradeId);

      if (result.ok) {
        setMetaState(result.metaState);
        setToastMessage({ kind: 'info', text: 'Đã nâng cấp Cây Kế Thừa thành công!' });
      } else if (result.message) {
        setToastMessage({ kind: 'error', text: result.message });
      }
      return result;
    },
    [metaState],
  );

  const finishEndedRunToShop = useCallback(() => {
    if (runState && runState.isEnded) {
      const nextMeta = gameEngine.commitRunToMeta(metaState, runState);
      setMetaState(nextMeta);
      setRunState(null);
    }
    setActiveScreen('legacy_shop');
  }, [metaState, runState]);

  const dismissPublishedClip = useCallback(() => {
    setLatestPublishedClip(null);
  }, []);

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  return {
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
    scoreGrid,
    canPlaceBlock,
    getUpgradeCost,
    buyMetaUpgrade,
    finishEndedRunToShop,
    dismissPublishedClip,
    dismissToast,
  };
}
