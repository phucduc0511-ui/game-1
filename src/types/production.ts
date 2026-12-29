import type { ContentDraftInput, NicheId, PersonalTalentId, PlatformId, ProductionScope, SupplyTier } from './content';

/**
 * Sprint 1 supported 2..5; Sprint 2A expands Block-Edit to 4..7 (keeps 2 | 3 for Sprint 1 save migration).
 */
export type EditGridSize = 2 | 3 | 4 | 5 | 6 | 7;

export type Sprint2EditGridSize = 4 | 5 | 6 | 7;

export type BlockRotation = 0 | 90 | 180 | 270;

export type EditBlockCategory = 'scene' | 'effect' | 'music' | 'booking';

/** Physical filming context / location in Sprint 2A */
export type FilmingContext =
  | 'pc_desk'
  | 'studio_tripod'
  | 'kitchen'
  | 'sofa'
  | 'outdoor_trip';

/** Functional role of a video source block on the Block-Edit board (drives Adjacency bonuses) */
export type SourceRole =
  | 'hook'
  | 'aroll'
  | 'broll'
  | 'audio'
  | 'outdoor'
  | 'drama'
  | 'booking';

/** Canonical polyomino shape identifiers, including large 5-6 cell Sprint 2A shapes */
export type PolyominoShapeId =
  | 'dot_1x1'
  | 'bar_1x2'
  | 'bar_1x3'
  | 'l_3'
  | 'square_2x2'
  | 't_4'
  | 'z_4'
  | 'l_4'
  /** Large 5-6 cell Sprint 2A shapes */
  | 'u_5'       // Chữ U (5 ô)
  | 'w_5'       // Chữ W (5 ô)
  | 'z_5'       // Chữ Z bậc thang (5 ô)
  | 'plus_5'    // Dấu + (5 ô)
  | 'c_6'       // Chữ C khoét ruột (6 ô)
  | 't_long_5'  // Chữ T dài (5 ô)
  | 'f_5';      // Chữ F lệch (5 ô)

export interface GridCoordinate {
  readonly row: number;
  readonly col: number;
}

/**
 * Relative cell offsets anchored near (0, 0), e.g.
 * 1x2 bar = [{row:0,col:0}, {row:0,col:1}]
 * L-shape = [{row:0,col:0}, {row:1,col:0}, {row:1,col:1}]
 */
export type BlockShape = ReadonlyArray<GridCoordinate>;

export interface PolyominoShapeTemplate {
  readonly id: PolyominoShapeId;
  readonly name: string;
  readonly cellCount: number;
  readonly shape: BlockShape;
  readonly defaultLockedRotation?: boolean;
}

/** Raw filmed footage stored in the creator's hard drive (`sourceLibrary`, max 10-12 slots) */
export interface VideoSource {
  readonly id: string;
  readonly label?: string;
  readonly context: FilmingContext;
  readonly niche: NicheId;
  readonly role: SourceRole;
  /** 0..100 capture quality from filming session */
  readonly quality: number;
  /** True if captured via "Quay luôn làm hậu trường" (filmAsDrama) during an incident */
  readonly isDrama: boolean;
  readonly createdMonth: number;
  readonly createdDay?: number;
  readonly shapeId: PolyominoShapeId;
  readonly lockedRotation?: boolean;
}

export interface FilmSourceInput {
  readonly context: FilmingContext;
  readonly niche: NicheId;
  readonly role: SourceRole;
  readonly supplyTier: SupplyTier;
  /** Optional 0..100 score from ContextFilmingMiniGames (clamped safely in Core) */
  readonly miniGameScore?: number;
  /** Optional score modifier from chosen FilmingIncident option */
  readonly incidentScoreBonus?: number;
  /** Optional stamina/energy modifier from chosen FilmingIncident option */
  readonly incidentEnergyDelta?: number;
  /** Optional stress modifier from chosen FilmingIncident option */
  readonly incidentStressDelta?: number;
}

/**
 * Sprint 2B Batch Filming Session configuration per context:
 * Pay startup cost once, capture up to `maxTakes` sources (2-3 per session), and allow early stop.
 */
export interface FilmingSessionConfig {
  readonly context: FilmingContext;
  /** Maximum takes per batch (outdoor_trip: 3; pc_desk/kitchen/studio_tripod: 2-3; sofa: 2) */
  readonly maxTakes: number;
  /** One-time startup cash cost (e.g. travel/setup fee) paid when launching the batch */
  readonly startupCost: number;
  /** One-time startup stamina cost */
  readonly startupStaminaCost: number;
  /** Incremental stamina cost per take inside the session */
  readonly staminaCostPerTake: number;
  /** Incremental hunger cost per take inside the session */
  readonly hungerCostPerTake: number;
  /** Number of time slots consumed by launching the session (e.g. 1-2 slots; outdoor_trip may span 1-2 days) */
  readonly timeSlotsCost: number;
  readonly allowEarlyStop: boolean;
}

export interface ActiveFilmingBatchSession {
  readonly sessionId: string;
  readonly context: FilmingContext;
  readonly niche: NicheId;
  readonly supplyTier: SupplyTier;
  readonly maxTakes: number;
  readonly completedTakes: number;
  readonly capturedSources: ReadonlyArray<VideoSource>;
  readonly startupPaid: boolean;
  readonly allowEarlyStop: boolean;
}

export interface EditFromSourcesInput {
  readonly platform: PlatformId;
  readonly primaryNiche: NicheId;
  readonly secondaryNiche?: NicheId;
  readonly talentId: PersonalTalentId;
  readonly scope: ProductionScope;
  readonly sourceIds: ReadonlyArray<string>;
  readonly bookingOfferId?: string;
}

export interface EditBlock {
  readonly id: string;
  readonly label: string;
  readonly category: EditBlockCategory;
  readonly shape: BlockShape;
  readonly baseScore: number;
  readonly rotation: BlockRotation;
  /** Optional hint shown to casual players (e.g. "Hợp TikTok", "Giữ tiền Booking") */
  readonly hint?: string;
  readonly bookingOfferId?: string;
  /** Sprint 2A: links block back to a stored VideoSource */
  readonly sourceId?: string;
  /** Sprint 2A: functional role used by Adjacency scoring */
  readonly role?: SourceRole;
  /** Sprint 2A: canonical polyomino identifier */
  readonly shapeId?: PolyominoShapeId;
  /** Sprint 2A: when true, player cannot rotate this block 90° */
  readonly lockedRotation?: boolean;
}

export interface FixedEditBlockTemplate {
  readonly id: string;
  readonly label: string;
  readonly category: 'effect' | 'music';
  readonly shape: BlockShape;
  readonly baseScore: number;
  readonly minEditingSkill: number;
  readonly hint: string;
  readonly role?: SourceRole;
  readonly shapeId?: PolyominoShapeId;
  readonly lockedRotation?: boolean;
}

export interface PlacedEditBlock {
  readonly block: EditBlock;
  readonly origin: GridCoordinate;
}

export interface EditGridState {
  readonly size: EditGridSize;
  /** Available unplaced blocks in the bottom tray */
  readonly tray: ReadonlyArray<EditBlock>;
  /** Blocks currently placed on the size x size grid */
  readonly placed: ReadonlyArray<PlacedEditBlock>;
}

export type AdjacencyRuleId =
  | 'hook_aroll_synergy'
  | 'aroll_broll_synergy'
  | 'audio_aroll_synergy'
  | 'drama_hook_viral'
  | 'outdoor_broll_cinematic'
  | 'booking_hook_penalty'
  | 'booking_drama_penalty'
  | 'booking_aroll_safe'
  | 'same_role_clutter_penalty';

export interface AdjacencyBonusLog {
  readonly ruleId: AdjacencyRuleId;
  readonly blockAId: string;
  readonly blockBId: string;
  readonly label: string;
  readonly scoreDelta: number;
  readonly viralBonus?: number;
  readonly isPenalty?: boolean;
}

export interface EditGridScoreBreakdown {
  readonly baseBlockScore: number;
  readonly completedRows: number;
  readonly completedCols: number;
  readonly isFullGrid: boolean;
  readonly occupiedCells: number;
  readonly totalCells: number;
  readonly fillRatio: number;
  readonly lineBonusMultiplier: number;
  readonly fullGridBonusMultiplier: number;
  readonly totalEditScore: number;
  readonly bookingPlaced: boolean;
  /** Sprint 2A: net score delta from orthogonal block adjacency rules */
  readonly adjacencyScoreDelta?: number;
  /** Sprint 2A: human-readable log of every triggered adjacency bonus/penalty */
  readonly adjacencyLogs?: ReadonlyArray<AdjacencyBonusLog>;
}

export type FilmingMiniGameKind = 'timing_bar' | 'studio_incident';

export interface TimingBarChallenge {
  readonly kind: 'timing_bar';
  readonly title: string;
  readonly prompt: string;
  /** Normalized 0..1 range where good capture starts/ends */
  readonly sweetSpotStart: number;
  readonly sweetSpotEnd: number;
  /** Normalized 0..1 range inside sweet spot for gold critical hit */
  readonly goldSpotStart: number;
  readonly goldSpotEnd: number;
}

export interface StudioIncidentOption {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly scoreBonus: number;
  readonly energyDelta: number;
  readonly stressDelta: number;
  /** Sprint 2A: "Quay luôn làm hậu trường" — saves a Drama VideoSource to sourceLibrary */
  readonly filmAsDrama?: boolean;
}

export interface StudioIncidentChallenge {
  readonly kind: 'studio_incident';
  readonly title: string;
  readonly prompt: string;
  readonly options: ReadonlyArray<StudioIncidentOption>;
  /** Sprint 2A: optional context/niche filters on legacy StudioIncidentChallenge */
  readonly allowedContexts?: ReadonlyArray<FilmingContext>;
  readonly allowedNiches?: ReadonlyArray<NicheId>;
}

/**
 * Sprint 2A context-strict filming incident definition.
 * Every incident MUST declare `allowedContexts` so kitchen incidents never fire at pc_desk, etc.
 */
export interface FilmingIncident {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  readonly allowedContexts: ReadonlyArray<FilmingContext>;
  readonly allowedNiches?: ReadonlyArray<NicheId>;
  readonly options: ReadonlyArray<StudioIncidentOption>;
}

export type FilmingChallenge = TimingBarChallenge | StudioIncidentChallenge;

export type FilmingInput =
  | { readonly kind: 'timing_bar'; readonly hitPosition: number }
  | { readonly kind: 'studio_incident'; readonly optionId: string };

export type ProductionPhase = 'filming' | 'editing';

export interface ActiveProductionSession {
  readonly sessionId: string;
  readonly draft: ContentDraftInput;
  readonly phase: ProductionPhase;
  readonly filmingChallenge: FilmingChallenge;
  /** 0..100 score from filming phase once submitted */
  readonly filmingScore: number | null;
  /** Initialized once filming phase completes */
  readonly editGrid: EditGridState | null;
  /** Sprint 2A: context used if this session was launched from a location */
  readonly filmingContext?: FilmingContext;
  /** Sprint 2A: IDs of VideoSources consumed when editing from sourceLibrary */
  readonly consumedSourceIds?: ReadonlyArray<string>;
}
