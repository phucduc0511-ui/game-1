import type {
  ActionResult,
  BaseNicheId,
  EditGridScoreBreakdown,
  EditGridSize,
  EditGridState,
  EquipmentTier,
  GameAction,
  GameCatalog,
  GameConfig,
  GameEngineApi,
  MetaPurchaseResult,
  MetaSaveState,
  MetaUpgradeId,
  NewRunOptions,
  NicheId,
  RunState,
} from '@game-types/index';

/**
 * Default Sprint 1 career configuration (5-8 years = 60-96 months).
 * Owned by [GAMEPLAY] — balance numbers may be refined in src/core/data/.
 */
export const DEFAULT_GAME_CONFIG: GameConfig = {
  careerMilestoneMonths: 60,
  maxCareerMonths: 96,
  minRetireMonth: 12,
  actionPointsPerMonth: 3,
  baseStartingCash: 800,
  baseDebtLimit: 500,
  nicheMasteryThreshold: 50,
};

const BASE_NICHES: ReadonlyArray<BaseNicheId> = ['gaming', 'mukbang', 'travel', 'review'];

const EMPTY_CATALOG: GameCatalog = {
  config: DEFAULT_GAME_CONFIG,
  backgrounds: [],
  platforms: [],
  niches: [],
  talents: [],
  supplyOptions: [],
  courses: [],
  equipment: [],
  environments: [],
  socialActions: [],
  fixedEditBlocks: [],
  developmentCards: [],
  events: [],
  metaUpgrades: [],
};

export function getCatalog(): GameCatalog {
  // TODO [GAMEPLAY-01]: Wire static catalogs from src/core/data/*
  return EMPTY_CATALOG;
}

export function createInitialMetaState(): MetaSaveState {
  return {
    version: 1,
    totalRunsCompleted: 0,
    legacyPointsBalance: 0,
    totalLegacyPointsEarned: 0,
    upgrades: {
      starting_cash: 0,
      innate_editing: 0,
      innate_charisma: 0,
      innate_seo: 0,
      stress_resistance: 0,
      fast_learner: 0,
      starter_gear: 0,
      debt_cushion: 0,
      unlock_cooking: 0,
      unlock_podcast: 0,
      unlock_lifestyle: 0,
      unlock_education: 0,
    },
    history: [],
  };
}

export function getUnlockedNiches(metaState: MetaSaveState): ReadonlyArray<NicheId> {
  const unlocked: NicheId[] = [...BASE_NICHES];
  if (metaState.upgrades.unlock_cooking > 0) unlocked.push('cooking');
  if (metaState.upgrades.unlock_podcast > 0) unlocked.push('podcast');
  if (metaState.upgrades.unlock_lifestyle > 0) unlocked.push('lifestyle');
  if (metaState.upgrades.unlock_education > 0) unlocked.push('education');
  return unlocked;
}

export function getEditGridSize(computerTier: EquipmentTier, editingSkill: number): EditGridSize {
  if (computerTier >= 3 || editingSkill >= 75) return 5;
  if (computerTier >= 2 || editingSkill >= 45) return 4;
  if (computerTier >= 1 || editingSkill >= 20) return 3;
  return 2;
}

export function scoreEditGrid(grid: EditGridState): EditGridScoreBreakdown {
  // TODO [GAMEPLAY-02]: Delegate to src/core/engine/editingGrid.ts
  const totalCells = grid.size * grid.size;
  return {
    baseBlockScore: 0,
    completedRows: 0,
    completedCols: 0,
    isFullGrid: false,
    occupiedCells: 0,
    totalCells,
    fillRatio: 0,
    lineBonusMultiplier: 1,
    fullGridBonusMultiplier: 1,
    totalEditScore: 0,
    bookingPlaced: false,
  };
}

export function createNewRun(metaState: MetaSaveState, options: NewRunOptions): RunState {
  // TODO [GAMEPLAY-05]: Delegate to src/core/engine/createRun.ts with full background & meta bonuses
  const seed = options.seed ?? 1;
  const unlockedNiches = getUnlockedNiches(metaState);
  const startingNiche: NicheId = unlockedNiches.includes(options.startingNiche)
    ? options.startingNiche
    : 'gaming';

  const employmentStatus =
    options.background === 'student'
      ? 'student'
      : options.background === 'office_worker'
        ? 'office_worker'
        : 'full_time_creator';

  const reservedAp = employmentStatus === 'full_time_creator' ? 0 : 1;

  return {
    runNumber: metaState.totalRunsCompleted + 1,
    seed,
    rngState: seed,
    currentMonth: 1,
    actionPointsRemaining: DEFAULT_GAME_CONFIG.actionPointsPerMonth - reservedAp,
    unlockedNiches,
    creator: {
      name: options.creatorName.trim() || 'Creator Vô Danh',
      background: options.background,
      employmentStatus,
      startingNiche,
      talents: [options.startingTalent],
      vitals: {
        energy: 100,
        health: 100,
        stress: options.background === 'office_worker' ? 20 : 10,
      },
      finances: {
        cash: DEFAULT_GAME_CONFIG.baseStartingCash,
        monthlySalary: options.background === 'office_worker' ? 600 : 0,
        monthlyUpkeep: options.background === 'student' ? 220 : 300,
        debtLimit: DEFAULT_GAME_CONFIG.baseDebtLimit,
        totalRevenue: 0,
        familyLoansUsed: 0,
      },
      relationships: {
        family: 65,
        friends: 60,
        partner_collab: 40,
      },
      skills: {
        editing: 5,
        charisma: 5,
        algorithmSeo: 5,
        resilience: 5,
      },
      equipment: {
        camera: 0,
        audio: 0,
        computer: 0,
        lighting: 0,
      },
      environmentTier: 0,
      nicheMastery: {
        gaming: startingNiche === 'gaming' ? 10 : 0,
        mukbang: startingNiche === 'mukbang' ? 10 : 0,
        travel: startingNiche === 'travel' ? 10 : 0,
        review: startingNiche === 'review' ? 10 : 0,
        cooking: startingNiche === 'cooking' ? 10 : 0,
        podcast: startingNiche === 'podcast' ? 10 : 0,
        lifestyle: startingNiche === 'lifestyle' ? 10 : 0,
        education: startingNiche === 'education' ? 10 : 0,
      },
      channel: {
        subscribersByPlatform: {
          tiktok: 0,
          youtube: 0,
        },
        monetizedPlatforms: {
          tiktok: false,
          youtube: false,
        },
        totalSubscribers: 0,
        peakSubscribers: 0,
        coreFans: 0,
        totalViews: 0,
        algorithmTrust: 30,
        brandReputation: 25,
        evergreenBacklogPower: 0,
      },
      activeDevelopmentCardIds: [],
      passiveModifiers: {
        stressGainMultiplier: 1,
        courseExpMultiplier: 1,
        courseCostMultiplier: options.background === 'student' ? 0.75 : 1,
        supplyCostMultiplier: 1,
        ignoreAudienceDilution: false,
      },
    },
    currentTrend: {
      month: 1,
      topicTitle: 'Thử thách khởi nghiệp 0 đồng',
      hotNiche: startingNiche,
      hotMultiplier: 1.3,
      favoredTalent: options.startingTalent,
      saturatedNiche: startingNiche === 'gaming' ? 'review' : 'gaming',
      saturatedMultiplier: 0.85,
    },
    activeProduction: null,
    pendingEvent: null,
    pendingBookingOffer: null,
    acceptedBookingOffers: [],
    pendingDevelopmentDraft: null,
    recentContent: [],
    logs: [
      {
        id: 'init-1',
        month: 1,
        kind: 'system',
        message: 'Bắt đầu hành trình Content Creator mới (Sprint 1 Scaffold).',
      },
    ],
    isEnded: false,
    summary: null,
  };
}

export function dispatchAction(state: RunState, action: GameAction): ActionResult {
  // TODO [GAMEPLAY-02..05]: Route actions to productionSession, editingGrid, lifeSim, turnResolver, legacySystem
  return {
    ok: false,
    errorCode: 'NOT_IMPLEMENTED',
    message: `Action "${action.type}" chưa được cài đặt bởi [GAMEPLAY].`,
    state,
  };
}

export function commitRunToMeta(metaState: MetaSaveState, _endedRun: RunState): MetaSaveState {
  // TODO [GAMEPLAY-05]: Commit ended RunSummary & legacy points into MetaSaveState
  return metaState;
}

export function purchaseMetaUpgrade(
  metaState: MetaSaveState,
  _upgradeId: MetaUpgradeId,
): MetaPurchaseResult {
  // TODO [GAMEPLAY-05]: Deduct legacy points & increment meta upgrade level
  return {
    ok: false,
    metaState,
    errorCode: 'UNKNOWN_UPGRADE',
    message: 'Cây Kế Thừa chưa được cài đặt bởi [GAMEPLAY].',
  };
}

export function getMetaUpgradeCost(_metaState: MetaSaveState, _upgradeId: MetaUpgradeId): number {
  // TODO [GAMEPLAY-05]: Read upgrade cost from src/core/data/metaUpgrades.ts
  return 0;
}

export function formatCareerDate(month: number): {
  readonly year: number;
  readonly monthOfYear: number;
  readonly label: string;
} {
  const safeMonth = Math.max(1, Math.floor(month));
  const year = Math.floor((safeMonth - 1) / 12) + 1;
  const monthOfYear = ((safeMonth - 1) % 12) + 1;
  return {
    year,
    monthOfYear,
    label: `Năm ${year} · Tháng ${monthOfYear}`,
  };
}

export function getRecommendedNiches(state: RunState): ReadonlyArray<NicheId> {
  return [state.currentTrend.hotNiche, state.creator.startingNiche].filter(
    (niche, index, arr) => arr.indexOf(niche) === index,
  );
}

export const gameEngine: GameEngineApi = {
  getCatalog,
  createInitialMetaState,
  getUnlockedNiches,
  createNewRun,
  dispatchAction,
  commitRunToMeta,
  purchaseMetaUpgrade,
  getMetaUpgradeCost,
  getEditGridSize,
  scoreEditGrid,
  formatCareerDate,
  getRecommendedNiches,
};
