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
  ActiveFilmingBatchSession,
  ActiveProductionSession,
  EditFromSourcesInput,
  EditGridScoreBreakdown,
  EditGridSize,
  EditGridState,
  FilmSourceInput,
  FilmingContext,
  FilmingIncident,
  FilmingInput,
  FilmingSessionConfig,
  FixedEditBlockTemplate,
  GridCoordinate,
  PolyominoShapeTemplate,
  VideoSource,
} from './production';
import type {
  ActiveRandomEvent,
  CourseDefinition,
  DevelopmentCardDefinition,
  EnvironmentDefinition,
  EquipmentUpgradeDefinition,
  MealItem,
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
import type {
  CatalogItem,
  CharacterLook,
  RoomId,
  RoomSlotPlacement,
  WardrobeAndDecorState,
} from './wardrobe3d';

/** Sprint 2B T1: 4 time slots per day */
export type TimeSlot = 'morning' | 'noon' | 'afternoon' | 'night';

export type TimeSlotIndex = 0 | 1 | 2 | 3;

/** Sprint 2B anti-spam daily counters (reset at start of every new day) */
export interface DailyCounters {
  readonly sideGigsToday: number;
  readonly quickSnacksToday: number;
  readonly roomTidiedToday: boolean;
}

export type DayMilestoneKind = 'rent_due' | 'booking_deadline' | 'monthly_event';

/** Milestone marker shown on the 28-day monthly timeline bar */
export interface DayMilestone {
  readonly day: number;
  readonly kind: DayMilestoneKind;
  readonly label: string;
  readonly refId?: string;
}

export interface GameConfig {
  /** Minimum career horizon where full retirement bonus unlocks (Sprint 2: 36m = 3 years) */
  readonly careerMilestoneMonths: number;
  /** Maximum career length before automatic glorious retirement (Sprint 2: 60 months = 5 years) */
  readonly maxCareerMonths: number;
  /** Sprint 2A/2B: Career cap in years (5 years = 60 months) */
  readonly maxYears?: number;
  /** Sprint 2A/2B: Number of days per month (28 days) */
  readonly daysPerMonth?: number;
  /** Sprint 2B: Maximum VideoSource slots stored on the creator's hard drive (raised to 16 in Sprint 2B) */
  readonly maxSourceStorage?: number;
  /** Earliest month the player may voluntarily retire (12 months = 1 year) */
  readonly minRetireMonth: number;
  /** Base Action Points refreshed at the start of every month (Sprint 1 legacy; replaced by daily stamina + 4 time slots) */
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
  readonly day?: number;
  readonly timeSlot?: TimeSlot;
  readonly kind: MonthlyLogKind;
  readonly message: string;
}

export interface RunState {
  /** Schema version for save migration (undefined/1 = Sprint 1, 2 = Sprint 2A, 3 = Sprint 2B) */
  readonly schemaVersion?: 1 | 2 | 3;
  readonly runNumber: number;
  readonly seed: number;
  readonly rngState: number;
  /** 1-indexed current month (1..60) */
  readonly currentMonth: number;
  /** 1-indexed day within the current month (1..28); defaults to 1 on Sprint 1 migration */
  readonly currentDay?: number;
  /** Sprint 2B T1: current time slot within the day */
  readonly timeSlot?: TimeSlot;
  /** Sprint 2B T1: 0=morning, 1=noon, 2=afternoon, 3=night */
  readonly timeSlotIndex?: TimeSlotIndex;
  /** Sprint 2B: daily anti-spam counters */
  readonly dailyCounters?: DailyCounters;
  /** Sprint 1 legacy AP remaining; superseded by creator.vitals.stamina + timeSlot */
  readonly actionPointsRemaining: number;
  readonly creator: CreatorState;
  readonly unlockedNiches: ReadonlyArray<NicheId>;
  /** Hard-drive library of filmed raw sources (capped at 16 slots in Sprint 2B) */
  readonly sourceLibrary?: ReadonlyArray<VideoSource>;
  readonly currentTrend: MonthlyTrend;
  readonly activeProduction: ActiveProductionSession | null;
  /** Sprint 2B: active multi-take batch filming session */
  readonly activeFilmingBatch?: ActiveFilmingBatchSession | null;
  /** Sprint 2B: 3-room 3D house decor & 360° wardrobe state */
  readonly wardrobeAndDecor?: WardrobeAndDecorState;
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
  /** Sprint 2A: Source hard-drive & decoupled Film / Edit workflow */
  | { readonly type: 'FILM_SOURCE'; readonly payload: FilmSourceInput }
  | { readonly type: 'DELETE_SOURCE'; readonly payload: { readonly sourceId: string } }
  | { readonly type: 'START_EDIT_FROM_SOURCES'; readonly payload: EditFromSourcesInput }
  /** Sprint 2B: Multi-take Batch Filming Session */
  | {
      readonly type: 'START_FILMING_BATCH';
      readonly payload: {
        readonly context: FilmingContext;
        readonly niche: NicheId;
        readonly supplyTier: ContentDraftInput['supplyTier'];
      };
    }
  | { readonly type: 'RECORD_BATCH_TAKE'; readonly payload: FilmSourceInput }
  | { readonly type: 'FINISH_FILMING_BATCH' }
  /** Sprint 2A/2B: Daily Stamina, Hunger, Meals, Tidy Room & Sleep cycle */
  | {
      readonly type: 'BUY_MEAL';
      readonly payload: {
        readonly mealId: string;
        readonly quantity?: number;
        readonly eatImmediately?: boolean;
      };
    }
  | { readonly type: 'EAT_MEAL'; readonly payload: { readonly mealId: string } }
  | { readonly type: 'TIDY_ROOM' }
  | { readonly type: 'SLEEP_NEXT_DAY' }
  /** Sprint 2B: 3-Room 3D House & 360° Wardrobe actions */
  | { readonly type: 'BUY_COSMETIC_ITEM'; readonly payload: { readonly itemId: string } }
  | { readonly type: 'UPDATE_CHARACTER_LOOK'; readonly payload: Partial<CharacterLook> }
  | {
      readonly type: 'UPDATE_ROOM_DECOR';
      readonly payload: {
        readonly roomId: RoomId;
        readonly wallColor?: string;
        readonly floorColor?: string;
        readonly placement?: RoomSlotPlacement;
      };
    }
  | { readonly type: 'SWITCH_ROOM'; readonly payload: { readonly roomId: RoomId } }
  | { readonly type: 'SET_AVATAR_SNAPSHOT'; readonly payload: { readonly avatarDataUrl: string } }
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
  | 'BLOCK_ROTATION_LOCKED'
  | 'SOURCE_STORAGE_FULL'
  | 'SOURCE_NOT_FOUND'
  | 'BATCH_SESSION_ACTIVE'
  | 'NO_ACTIVE_BATCH_SESSION'
  | 'BATCH_MAX_TAKES_REACHED'
  | 'DAILY_LIMIT_REACHED'
  | 'INSUFFICIENT_TIME_SLOTS'
  | 'INSUFFICIENT_STAMINA'
  | 'MEAL_NOT_OWNED'
  | 'COSMETIC_NOT_OWNED'
  | 'LEGACY_REQUIREMENT_NOT_MET'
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
  readonly day?: number;
  readonly timeSlot?: TimeSlot;
  readonly summaryText: string;
  readonly contentResult?: ContentPerformanceResult;
  readonly createdSource?: VideoSource;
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
  /** Sprint 2A optional catalog extensions */
  readonly meals?: ReadonlyArray<MealItem>;
  readonly filmingIncidents?: ReadonlyArray<FilmingIncident>;
  readonly polyominoTemplates?: ReadonlyArray<PolyominoShapeTemplate>;
  /** Sprint 2B optional catalog extensions */
  readonly filmingSessions?: ReadonlyArray<FilmingSessionConfig>;
  readonly cosmeticCatalog?: ReadonlyArray<CatalogItem>;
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
  readonly dispatchAction: (
    state: RunState,
    action: GameAction,
    metaState?: MetaSaveState,
  ) => ActionResult;
  readonly commitRunToMeta: (metaState: MetaSaveState, endedRun: RunState) => MetaSaveState;
  readonly purchaseMetaUpgrade: (
    metaState: MetaSaveState,
    upgradeId: MetaUpgradeId,
  ) => MetaPurchaseResult;
  readonly getMetaUpgradeCost: (metaState: MetaSaveState, upgradeId: MetaUpgradeId) => number;
  readonly getEditGridSize: (computerTier: EquipmentTier, editingSkill: number) => EditGridSize;
  readonly scoreEditGrid: (grid: EditGridState) => EditGridScoreBreakdown;
  readonly formatCareerDate: (month: number, day?: number) => {
    readonly year: number;
    readonly monthOfYear: number;
    readonly dayOfMonth?: number;
    readonly label: string;
  };
  readonly getRecommendedNiches: (state: RunState) => ReadonlyArray<NicheId>;
  /** Migrates Sprint 1 & Sprint 2A saved RunState cleanly to latest defaults without data loss */
  readonly migrateRunState?: (raw: unknown) => RunState | null;
  /** Sprint 2B: returns upcoming milestones (rent due, booking deadlines, monthly events) for the 28-day timeline */
  readonly getMonthMilestones?: (state: RunState) => ReadonlyArray<DayMilestone>;
}
