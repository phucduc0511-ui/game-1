import type { ContentDraftInput } from './content';

export type EditGridSize = 2 | 3 | 4 | 5;

export type BlockRotation = 0 | 90 | 180 | 270;

export type EditBlockCategory = 'scene' | 'effect' | 'music' | 'booking';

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
}

export interface FixedEditBlockTemplate {
  readonly id: string;
  readonly label: string;
  readonly category: 'effect' | 'music';
  readonly shape: BlockShape;
  readonly baseScore: number;
  readonly minEditingSkill: number;
  readonly hint: string;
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
}

export interface StudioIncidentChallenge {
  readonly kind: 'studio_incident';
  readonly title: string;
  readonly prompt: string;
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
}
