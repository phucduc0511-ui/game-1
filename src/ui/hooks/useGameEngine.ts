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
import { MOCK_CATALOG } from '@ui/mocks/mockCatalog';
import {
  applyMockMetaToNewRun,
  canPlaceBlockOnGrid,
  commitRunToMetaMock,
  dispatchActionMockFallback,
  getMetaUpgradeCostMock,
  purchaseMetaUpgradeMock,
  scoreEditGridMock,
} from '@ui/mocks/mockEngineFallback';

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
    const parsed = JSON.parse(raw) as RunState;
    if (parsed && typeof parsed.currentMonth === 'number' && parsed.creator) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage
  }
  return null;
}

export interface UseGameEngineReturn {
  readonly catalog: GameCatalog;
  readonly isMockPreviewMode: boolean;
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
  const coreCatalog = useMemo(() => gameEngine.getCatalog(), []);
  const isMockPreviewMode = coreCatalog.backgrounds.length === 0;
  const catalog: GameCatalog = isMockPreviewMode ? MOCK_CATALOG : coreCatalog;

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
      const baseRun = gameEngine.createNewRun(metaState, { ...options, seed });
      const hydratedRun = isMockPreviewMode
        ? applyMockMetaToNewRun(baseRun, metaState)
        : baseRun;
      setRunState(hydratedRun);
      setLatestPublishedClip(null);
      setToastMessage({
        kind: 'info',
        text: `Bắt đầu Kiếp #${hydratedRun.runNumber} cùng ${hydratedRun.creator.name}!`,
      });
      setActiveScreen('dashboard');
    },
    [isMockPreviewMode, metaState],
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
      const coreResult = gameEngine.dispatchAction(runState, action);
      const finalResult =
        !coreResult.ok && coreResult.errorCode === 'NOT_IMPLEMENTED'
          ? dispatchActionMockFallback(runState, action)
          : coreResult;

      if (finalResult.ok) {
        setRunState(finalResult.state);
        handleTurnReport(finalResult.report);
        if (finalResult.state.isEnded) {
          setActiveScreen('end_of_run');
        }
      } else {
        setToastMessage({ kind: 'error', text: finalResult.message });
      }
      return finalResult;
    },
    [handleTurnReport, runState],
  );

  const scoreGrid = useCallback(
    (grid: EditGridState): EditGridScoreBreakdown => {
      const coreScore = gameEngine.scoreEditGrid(grid);
      if (coreScore.occupiedCells === 0 && grid.placed.length > 0) {
        return scoreEditGridMock(grid);
      }
      return coreScore;
    },
    [],
  );

  const canPlaceBlock = useCallback(
    (grid: EditGridState, block: EditBlock, origin: GridCoordinate): boolean =>
      isMockPreviewMode
        ? canPlaceBlockOnGrid(grid, block, origin)
        : coreCanPlaceBlock(grid, block, origin),
    [isMockPreviewMode],
  );

  const getUpgradeCost = useCallback(
    (upgradeId: MetaUpgradeId): number => {
      const coreCost = gameEngine.getMetaUpgradeCost(metaState, upgradeId);
      if (coreCost === 0 && isMockPreviewMode) {
        return getMetaUpgradeCostMock(metaState, upgradeId);
      }
      return coreCost;
    },
    [isMockPreviewMode, metaState],
  );

  const buyMetaUpgrade = useCallback(
    (upgradeId: MetaUpgradeId): MetaPurchaseResult => {
      const coreRes = gameEngine.purchaseMetaUpgrade(metaState, upgradeId);
      const finalRes =
        !coreRes.ok && coreRes.errorCode === 'UNKNOWN_UPGRADE'
          ? purchaseMetaUpgradeMock(metaState, upgradeId)
          : coreRes;

      if (finalRes.ok) {
        setMetaState(finalRes.metaState);
        setToastMessage({ kind: 'info', text: 'Đã nâng cấp Cây Kế Thừa thành công!' });
      } else if (finalRes.message) {
        setToastMessage({ kind: 'error', text: finalRes.message });
      }
      return finalRes;
    },
    [metaState],
  );

  const finishEndedRunToShop = useCallback(() => {
    if (runState && runState.isEnded) {
      const coreCommitted = gameEngine.commitRunToMeta(metaState, runState);
      const nextMeta =
        coreCommitted === metaState && coreCommitted.totalRunsCompleted === metaState.totalRunsCompleted
          ? commitRunToMetaMock(metaState, runState)
          : coreCommitted;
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
    isMockPreviewMode,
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
