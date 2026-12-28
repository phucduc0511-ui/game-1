import type {
  BookingOffer,
  ContentDraftInput,
  ContentPerformanceResult,
  MonthlyTrend,
  NicheDefinition,
  NicheId,
  PersonalTalentDefinition,
  PlatformDefinition,
  SupplyOption,
} from './content';
import type {
  BackgroundDefinition,
  CreatorState,
  EnvironmentTier,
  EquipmentSlot,
  EquipmentTier,
  RelationshipId,
} from './creator';
import type {
  ActiveProductionSession,
  EditGridScoreBreakdown,
  EditGridSize,
  EditGridState,
  FilmingInput,
  FixedEditBlockTemplate,
  GridCoordinate,
} from './production';
import type {
  ActiveRandomEvent,
  CourseDefinition,
  DevelopmentCardDefinition,
  EnvironmentDefinition,
  EquipmentUpgradeDefinition,
  PendingDevelopmentDraft,
  RandomEventDefinition,
  RestOptionId,
  SocialActionDefinition,
} from './progression';
import type {
  MetaSaveState,
  MetaUpgradeDefinition,
  MetaUpgradeId,
  NewRunOptions,
  RunSummary,
} from './roguelite';

export interface GameConfig {
  /** Minimum career horizon where full retirement bonus unlocks (60 months = 5 years) */
  readonly careerMilestoneMonths: number;
  /** Maximum career length before automatic glorious retirement (96 months = 8 years) */
  readonly maxCareerMonths: number;
  /** Earliest month the player may voluntarily retire (12 months = 1 year) */
  readonly minRetireMonth: number;
  /** Base Action Points refreshed at the start of every month before job/study reservation */
  readonly actionPointsPerMonth: number;
  /** Default starting cash before background & meta upgrades */
  readonly baseStartingCash: number;
  /** Default debt limit before bankruptcy */
  readonly baseDebtLimit: number;
  /** Minimum mastery required for a niche to count as mastered in legacy scoring */
  readonly nicheMasteryThreshold: number;
}

export type MonthlyLogKind = 'content' | 'upgrade' | 'life' | 'finance' | 'event' | 'system';

export interface MonthlyLogEntry {
  readonly id: string;
  readonly month: number;
  readonly kind: MonthlyLogKind;
  readonly message: string;
}

export interface RunState {
  readonly runNumber: number;
  readonly seed: number;
  readonly rngState: number;
  /** 1-indexed current month (1..96) */
  readonly currentMonth: number;
  readonly actionPointsRemaining: number;
  readonly creator: CreatorState;
  readonly unlockedNiches: ReadonlyArray<NicheId>;
  readonly currentTrend: MonthlyTrend;
  readonly activeProduction: ActiveProductionSession | null;
  readonly pendingEvent: ActiveRandomEvent | null;
  readonly pendingBookingOffer: BookingOffer | null;
  readonly acceptedBookingOffers: ReadonlyArray<BookingOffer>;
  readonly pendingDevelopmentDraft: PendingDevelopmentDraft | null;
  readonly recentContent: ReadonlyArray<ContentPerformanceResult>;
  readonly logs: ReadonlyArray<MonthlyLogEntry>;
  readonly isEnded: boolean;
  readonly summary: RunSummary | null;
}

export type GameAction =
  /** Quick auto-produce shortcut bypassing manual mini-games */
  | { readonly type: 'PRODUCE_CONTENT_AUTO'; readonly payload: ContentDraftInput }
  /** Interactive 2-step production flow: Start -> Filming -> Block-Edit -> Finish */
  | { readonly type: 'START_PRODUCTION'; readonly payload: ContentDraftInput }
  | { readonly type: 'SUBMIT_FILMING'; readonly payload: FilmingInput }
  | {
      readonly type: 'PLACE_EDIT_BLOCK';
      readonly payload: { readonly blockId: string; readonly origin: GridCoordinate };
    }
  | { readonly type: 'REMOVE_EDIT_BLOCK'; readonly payload: { readonly blockId: string } }
  | { readonly type: 'ROTATE_TRAY_BLOCK'; readonly payload: { readonly blockId: string } }
  | { readonly type: 'AUTO_PACK_EDIT_GRID' }
  | { readonly type: 'FINISH_PRODUCTION' }
  /** Life Sim & Progression actions */
  | { readonly type: 'TAKE_COURSE'; readonly payload: { readonly courseId: string } }
  | {
      readonly type: 'BUY_EQUIPMENT';
      readonly payload: { readonly slot: EquipmentSlot; readonly targetTier: EquipmentTier };
    }
  | {
      readonly type: 'UPGRADE_ENVIRONMENT';
      readonly payload: { readonly targetTier: EnvironmentTier };
    }
  | { readonly type: 'SOCIALIZE'; readonly payload: { readonly relationship: RelationshipId } }
  | { readonly type: 'BORROW_FROM_FAMILY' }
  | { readonly type: 'QUIT_DAY_JOB' }
  | { readonly type: 'REST'; readonly payload: { readonly option: RestOptionId } }
  | { readonly type: 'SIDE_GIG' }
  | { readonly type: 'RESPOND_BOOKING'; readonly payload: { readonly accept: boolean } }
  | { readonly type: 'PICK_DEVELOPMENT_CARD'; readonly payload: { readonly cardId: string } }
  | { readonly type: 'RESOLVE_EVENT'; readonly payload: { readonly choiceId: string } }
  | { readonly type: 'END_MONTH' }
  | { readonly type: 'RETIRE_RUN' };

export type ActionErrorCode =
  | 'RUN_ALREADY_ENDED'
  | 'PRODUCTION_IN_PROGRESS'
  | 'NO_ACTIVE_PRODUCTION'
  | 'INVALID_PRODUCTION_PHASE'
  | 'INVALID_BLOCK_PLACEMENT'
  | 'PENDING_EVENT_REQUIRED'
  | 'NO_PENDING_EVENT'
  | 'INVALID_EVENT_CHOICE'
  | 'PENDING_DRAFT_REQUIRED'
  | 'NO_PENDING_DRAFT'
  | 'NO_PENDING_BOOKING'
  | 'NICHE_LOCKED'
  | 'INSUFFICIENT_AP'
  | 'INSUFFICIENT_FUNDS'
  | 'INVALID_UPGRADE_STEP'
  | 'SKILL_REQUIREMENT_NOT_MET'
  | 'FAMILY_RELATIONSHIP_TOO_LOW'
  | 'ALREADY_FULL_TIME'
  | 'RETIREMENT_TOO_EARLY'
  | 'INVALID_PAYLOAD'
  | 'NOT_IMPLEMENTED';

export interface TurnReport {
  readonly actionType: GameAction['type'];
  readonly month: number;
  readonly summaryText: string;
  readonly contentResult?: ContentPerformanceResult;
  readonly passiveIncomeEarned?: number;
  readonly salaryEarned?: number;
  readonly upkeepPaid?: number;
  readonly triggeredEvent?: ActiveRandomEvent;
  readonly triggeredBooking?: BookingOffer;
  readonly triggeredDevelopmentDraft?: PendingDevelopmentDraft;
  readonly runEndedSummary?: RunSummary;
}

export type ActionResult =
  | {
      readonly ok: true;
      readonly state: RunState;
      readonly report: TurnReport;
    }
  | {
      readonly ok: false;
      readonly errorCode: ActionErrorCode;
      readonly message: string;
      readonly state: RunState;
    };

export interface GameCatalog {
  readonly config: GameConfig;
  readonly backgrounds: ReadonlyArray<BackgroundDefinition>;
  readonly platforms: ReadonlyArray<PlatformDefinition>;
  readonly niches: ReadonlyArray<NicheDefinition>;
  readonly talents: ReadonlyArray<PersonalTalentDefinition>;
  readonly supplyOptions: ReadonlyArray<SupplyOption>;
  readonly courses: ReadonlyArray<CourseDefinition>;
  readonly equipment: ReadonlyArray<EquipmentUpgradeDefinition>;
  readonly environments: ReadonlyArray<EnvironmentDefinition>;
  readonly socialActions: ReadonlyArray<SocialActionDefinition>;
  readonly fixedEditBlocks: ReadonlyArray<FixedEditBlockTemplate>;
  readonly developmentCards: ReadonlyArray<DevelopmentCardDefinition>;
  readonly events: ReadonlyArray<RandomEventDefinition>;
  readonly metaUpgrades: ReadonlyArray<MetaUpgradeDefinition>;
}

export interface MetaPurchaseResult {
  readonly ok: boolean;
  readonly metaState: MetaSaveState;
  readonly errorCode?: 'INSUFFICIENT_LEGACY_POINTS' | 'MAX_LEVEL_REACHED' | 'UNKNOWN_UPGRADE';
  readonly message?: string;
}

/**
 * Public facade contract exported by `src/core/index.ts`.
 * UI must interact with game logic strictly through this interface.
 */
export interface GameEngineApi {
  readonly getCatalog: () => GameCatalog;
  readonly createInitialMetaState: () => MetaSaveState;
  readonly getUnlockedNiches: (metaState: MetaSaveState) => ReadonlyArray<NicheId>;
  readonly createNewRun: (metaState: MetaSaveState, options: NewRunOptions) => RunState;
  readonly dispatchAction: (state: RunState, action: GameAction) => ActionResult;
  readonly commitRunToMeta: (metaState: MetaSaveState, endedRun: RunState) => MetaSaveState;
  readonly purchaseMetaUpgrade: (
    metaState: MetaSaveState,
    upgradeId: MetaUpgradeId,
  ) => MetaPurchaseResult;
  readonly getMetaUpgradeCost: (metaState: MetaSaveState, upgradeId: MetaUpgradeId) => number;
  readonly getEditGridSize: (computerTier: EquipmentTier, editingSkill: number) => EditGridSize;
  readonly scoreEditGrid: (grid: EditGridState) => EditGridScoreBreakdown;
  readonly formatCareerDate: (month: number) => {
    readonly year: number;
    readonly monthOfYear: number;
    readonly label: string;
  };
  readonly getRecommendedNiches: (state: RunState) => ReadonlyArray<NicheId>;
}
