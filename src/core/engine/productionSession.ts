import type {
  ActionErrorCode,
  ActiveProductionSession,
  BlockShape,
  BookingOffer,
  ContentDraftInput,
  CreatorState,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridSize,
  EditGridState,
  FilmingChallenge,
  FilmingContext,
  FilmingInput,
  NicheId,
  ProductionScope,
  RunState,
  SourceRole,
  StudioIncidentChallenge,
  TimingBarChallenge,
} from '@game-types/index';
import { BALANCE } from '../config';
import {
  FIXED_EDIT_BLOCKS,
  GOLDEN_HAND_BLOCK,
  MAX_POST_BLOCKS_PER_CLIP,
  SCENE_SHAPES,
} from '../data/blocks';
import { CARD_IDS, CARD_TUNING, FILMING_INCIDENTS } from '../data/cardsAndEvents';
import { ALL_TALENT_IDS, getNiche } from '../data/niches';
import { PLATFORMS } from '../data/platforms';
import { EQUIPMENT_SLOTS, getEquipment, getSupplyOption } from '../data/upgrades';
import type { SeededRng } from '../rng';
import {
  autoPackBlocks,
  createEditGridState,
  getEditGridSize,
  normalizeBlockShape,
  scoreEditGrid,
} from './editingGrid';
import { clamp, clamp01, getStamina, hasCard } from './stateHelpers';

export function getDefaultContextForNiche(niche: NicheId): FilmingContext {
  switch (niche) {
    case 'gaming':
      return 'pc_desk';
    case 'mukbang':
    case 'cooking':
      return 'kitchen';
    case 'travel':
      return 'outdoor_trip';
    case 'podcast':
      return 'sofa';
    case 'review':
    case 'lifestyle':
    case 'education':
      return 'studio_tripod';
  }
}

export function getProductionApCost(scope: ProductionScope): number {
  return BALANCE.production.apCost[scope];
}

export function getProductionStaminaCost(scope: ProductionScope): number {
  return BALANCE.production.staminaCost[scope];
}

export function calculateSupplyCost(creator: CreatorState, draft: ContentDraftInput): number {
  const primaryCost = getNiche(draft.primaryNiche).baseSupplyCost;
  const secondaryCost = draft.secondaryNiche
    ? getNiche(draft.secondaryNiche).baseSupplyCost * BALANCE.production.secondaryNicheSupplyShare
    : 0;
  const supplyOpt = getSupplyOption(draft.supplyTier);
  const scopeMult =
    draft.scope === 'ambitious' ? BALANCE.production.ambitiousSupplyMultiplier : 1;
  return Math.max(
    0,
    Math.round(
      (primaryCost + secondaryCost) *
        supplyOpt.costMultiplier *
        scopeMult *
        creator.passiveModifiers.supplyCostMultiplier,
    ),
  );
}

export function totalEquipmentQualityBonus(creator: CreatorState): number {
  return EQUIPMENT_SLOTS.reduce(
    (sum, slot) => sum + getEquipment(slot, creator.equipment[slot]).qualityBonus,
    0,
  );
}

export type DraftValidationResult =
  | {
      readonly ok: true;
      readonly apCost: number;
      readonly staminaCost: number;
      readonly hungerCost: number;
      readonly supplyCost: number;
      readonly bookingOffer: BookingOffer | undefined;
    }
  | {
      readonly ok: false;
      readonly errorCode: ActionErrorCode;
      readonly message: string;
    };

export function validateContentDraft(
  state: RunState,
  draft: ContentDraftInput,
): DraftValidationResult {
  if (!PLATFORMS.some((p) => p.id === draft.platform)) {
    return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Nền tảng không hợp lệ.' };
  }
  if (!ALL_TALENT_IDS.includes(draft.talentId)) {
    return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Sở trường không hợp lệ.' };
  }
  if (!state.unlockedNiches.includes(draft.primaryNiche)) {
    return {
      ok: false,
      errorCode: 'NICHE_LOCKED',
      message: `Ngành "${draft.primaryNiche}" chưa được mở khóa.`,
    };
  }
  if (draft.secondaryNiche !== undefined) {
    if (draft.secondaryNiche === draft.primaryNiche) {
      return {
        ok: false,
        errorCode: 'INVALID_PAYLOAD',
        message: 'Ngành phụ không được trùng với ngành chính.',
      };
    }
    if (!state.unlockedNiches.includes(draft.secondaryNiche)) {
      return {
        ok: false,
        errorCode: 'NICHE_LOCKED',
        message: `Ngành phụ "${draft.secondaryNiche}" chưa được mở khóa.`,
      };
    }
  }

  let bookingOffer: BookingOffer | undefined;
  if (draft.bookingOfferId !== undefined) {
    bookingOffer = state.acceptedBookingOffers.find(
      (offer) => offer.id === draft.bookingOfferId && offer.expiresAtMonth >= state.currentMonth,
    );
    if (!bookingOffer) {
      return {
        ok: false,
        errorCode: 'INVALID_PAYLOAD',
        message: 'Hợp đồng Booking không tồn tại hoặc đã hết hạn.',
      };
    }
  }

  const apCost = getProductionApCost(draft.scope);
  const staminaCost = getProductionStaminaCost(draft.scope);
  const hungerCost = BALANCE.production.hungerCost[draft.scope];

  // Sprint 2A enforces stamina when present; legacy unmigrated Sprint 1 states with stamina===undefined remain compatible.
  if (typeof state.creator.vitals.stamina === 'number') {
    const currentStamina = getStamina(state.creator);
    if (currentStamina < staminaCost) {
      return {
        ok: false,
        errorCode: 'INSUFFICIENT_STAMINA',
        message: `Cần ${staminaCost} Thể lực để sản xuất clip (hiện có ${currentStamina}). Hãy ăn uống hoặc đi ngủ.`,
      };
    }
  }

  const supplyCost = calculateSupplyCost(state.creator, draft);
  if (state.creator.finances.cash < supplyCost) {
    return {
      ok: false,
      errorCode: 'INSUFFICIENT_FUNDS',
      message: `Không đủ tiền mua vật tư (cần ${supplyCost}, hiện có ${state.creator.finances.cash}).`,
    };
  }

  return { ok: true, apCost, staminaCost, hungerCost, supplyCost, bookingOffer };
}

export function createTimingBarChallenge(
  creator: CreatorState,
  rng: SeededRng,
): TimingBarChallenge {
  const avgVisualTier = (creator.equipment.camera + creator.equipment.lighting) / 2;
  const energyRatio = clamp01(getStamina(creator) / 100);

  const sweetWidth = clamp(0.2 + 0.035 * avgVisualTier + 0.08 * energyRatio, 0.18, 0.48);
  const goldWidth = clamp(
    0.06 + 0.018 * avgVisualTier + 0.03 * energyRatio,
    0.05,
    sweetWidth * 0.65,
  );

  const sweetSpotStart = Number(rng.range(0.12, 0.88 - sweetWidth).toFixed(3));
  const sweetSpotEnd = Number((sweetSpotStart + sweetWidth).toFixed(3));
  const goldOffset = (sweetWidth - goldWidth) / 2;
  const goldSpotStart = Number((sweetSpotStart + goldOffset).toFixed(3));
  const goldSpotEnd = Number((goldSpotStart + goldWidth).toFixed(3));

  return {
    kind: 'timing_bar',
    title: 'Căn nhịp Khoảnh khắc Vàng',
    prompt: 'Bấm QUAY! khi thanh trượt vào vùng Xanh hoặc Vàng để bắt trọn khoảnh khắc đẹp nhất.',
    sweetSpotStart,
    sweetSpotEnd,
    goldSpotStart,
    goldSpotEnd,
  };
}

export function createStudioIncidentChallenge(
  rng: SeededRng,
  context: FilmingContext = 'studio_tripod',
  niche?: NicheId,
): StudioIncidentChallenge {
  const filtered = FILMING_INCIDENTS.filter((inc) => {
    if (!inc.allowedContexts.includes(context)) return false;
    if (niche && inc.allowedNiches && inc.allowedNiches.length > 0) {
      return inc.allowedNiches.includes(niche);
    }
    return true;
  });
  const pool = filtered.length > 0 ? filtered : FILMING_INCIDENTS.filter((inc) => inc.allowedContexts.includes(context));
  const incident = rng.pick(pool.length > 0 ? pool : FILMING_INCIDENTS);
  return {
    kind: 'studio_incident',
    title: incident.title,
    prompt: incident.prompt,
    options: incident.options,
    allowedContexts: incident.allowedContexts,
    ...(incident.allowedNiches ? { allowedNiches: incident.allowedNiches } : {}),
  };
}

export function createFilmingChallenge(
  creator: CreatorState,
  rng: SeededRng,
  context: FilmingContext = 'studio_tripod',
  niche?: NicheId,
): FilmingChallenge {
  return rng.chance(0.5)
    ? createTimingBarChallenge(creator, rng)
    : createStudioIncidentChallenge(rng, context, niche);
}

export type FilmingEvaluation =
  | {
      readonly ok: true;
      readonly filmingScore: number;
      readonly energyDelta: number;
      readonly stressDelta: number;
      readonly filmAsDrama: boolean;
      readonly incidentTitle?: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: ActionErrorCode;
      readonly message: string;
    };

export function evaluateFilmingInput(
  challenge: FilmingChallenge,
  input: FilmingInput,
): FilmingEvaluation {
  if (challenge.kind !== input.kind) {
    return {
      ok: false,
      errorCode: 'INVALID_PAYLOAD',
      message: 'Dữ liệu đầu vào Pha Quay không khớp với thử thách hiện tại.',
    };
  }

  if (challenge.kind === 'timing_bar' && input.kind === 'timing_bar') {
    if (!Number.isFinite(input.hitPosition)) {
      return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Vị trí bấm không hợp lệ.' };
    }
    const pos = clamp01(input.hitPosition);
    let filmingScore: number = BALANCE.filming.missScore;
    if (pos >= challenge.goldSpotStart && pos <= challenge.goldSpotEnd) {
      filmingScore = BALANCE.filming.goldScore;
    } else if (pos >= challenge.sweetSpotStart && pos <= challenge.sweetSpotEnd) {
      filmingScore = BALANCE.filming.sweetScore;
    } else if (
      pos >= challenge.sweetSpotStart - BALANCE.filming.nearMargin &&
      pos <= challenge.sweetSpotEnd + BALANCE.filming.nearMargin
    ) {
      filmingScore = BALANCE.filming.nearScore;
    }
    return { ok: true, filmingScore, energyDelta: 0, stressDelta: 0, filmAsDrama: false };
  }

  if (challenge.kind === 'studio_incident' && input.kind === 'studio_incident') {
    const option = challenge.options.find((o) => o.id === input.optionId);
    if (!option) {
      return {
        ok: false,
        errorCode: 'INVALID_PAYLOAD',
        message: `Lựa chọn sự cố "${input.optionId}" không tồn tại.`,
      };
    }
    const filmingScore = clamp(
      BALANCE.filming.incidentBaseScore + option.scoreBonus,
      0,
      100,
    );
    return {
      ok: true,
      filmingScore,
      energyDelta: option.energyDelta,
      stressDelta: option.stressDelta,
      filmAsDrama: Boolean(option.filmAsDrama),
      incidentTitle: challenge.title,
    };
  }

  return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Không thể chấm điểm Pha Quay.' };
}

function shapeFitsDimension(shape: BlockShape, size: EditGridSize): boolean {
  const normalized = normalizeBlockShape(shape);
  const maxRow = Math.max(...normalized.map((c) => c.row));
  const maxCol = Math.max(...normalized.map((c) => c.col));
  return (maxRow < size && maxCol < size) || (maxCol < size && maxRow < size);
}

function buildRectangleShape(width: number, height: number): BlockShape {
  const coords = [];
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      coords.push({ row, col });
    }
  }
  return coords;
}

const SCENE_ROLE_SEQUENCE: ReadonlyArray<SourceRole> = ['hook', 'aroll', 'broll', 'outdoor', 'aroll'];

/**
 * Generates the initial Block-Edit tray (scene blocks + unlocked post-production blocks + optional booking block).
 */
export function buildEditTrayForSession(params: {
  readonly sessionId: string;
  readonly creator: CreatorState;
  readonly draft: ContentDraftInput;
  readonly filmingScore: number;
  readonly gridSize: EditGridSize;
  readonly bookingOffer?: BookingOffer;
  readonly rng: SeededRng;
}): ReadonlyArray<EditBlock> {
  const { sessionId, creator, draft, filmingScore, gridSize, bookingOffer, rng } = params;
  const blocks: EditBlock[] = [];

  let sceneCount = filmingScore >= 80 ? 4 : filmingScore >= 50 ? 3 : 2;
  if (draft.scope === 'ambitious') {
    sceneCount = Math.min(5, sceneCount + 1);
  }

  const supplyBonus = getSupplyOption(draft.supplyTier).qualityBonus;
  const gearBonus = totalEquipmentQualityBonus(creator);
  const perCellQuality =
    10 + (filmingScore / 100) * 8 + supplyBonus * 0.35 + gearBonus * 0.12;

  const fittingSceneShapes = SCENE_SHAPES.filter((s) => shapeFitsDimension(s.shape, gridSize));
  for (let i = 0; i < sceneCount; i += 1) {
    const picked = rng.weightedPick(fittingSceneShapes, (s) => s.weight);
    const jitter = rng.range(0.9, 1.1);
    const baseScore = Math.max(6, Math.round(picked.shape.length * perCellQuality * jitter));
    const role = SCENE_ROLE_SEQUENCE[i % SCENE_ROLE_SEQUENCE.length] ?? 'aroll';
    blocks.push({
      id: `${sessionId}-scene-${i + 1}`,
      label: `Cảnh quay #${i + 1} (${picked.label})`,
      category: 'scene',
      shape: picked.shape,
      baseScore,
      rotation: 0,
      hint: `Vai trò: ${role.toUpperCase()}`,
      role,
      shapeId: picked.shapeId,
      lockedRotation: filmingScore < 40 && picked.shape.length >= 4,
    });
  }

  const hasGoldenHand = hasCard(creator, CARD_IDS.goldenHand);
  const postMultiplier = hasGoldenHand ? 1 + CARD_TUNING.goldenHandPostBonus : 1;

  const unlockedFixed = FIXED_EDIT_BLOCKS.filter(
    (b) => b.minEditingSkill <= creator.skills.editing && shapeFitsDimension(b.shape, gridSize),
  );
  const chosenFixed = rng.shuffle(unlockedFixed).slice(0, MAX_POST_BLOCKS_PER_CLIP);
  for (const template of chosenFixed) {
    blocks.push({
      id: `${sessionId}-${template.id}`,
      label: template.label,
      category: template.category,
      shape: template.shape,
      baseScore: Math.round(template.baseScore * postMultiplier),
      rotation: 0,
      hint: template.hint,
      role: template.role ?? (template.category === 'music' ? 'audio' : 'broll'),
      ...(template.shapeId ? { shapeId: template.shapeId } : {}),
    });
  }

  if (hasGoldenHand) {
    blocks.push({
      id: `${sessionId}-${GOLDEN_HAND_BLOCK.id}`,
      label: GOLDEN_HAND_BLOCK.label,
      category: GOLDEN_HAND_BLOCK.category,
      shape: GOLDEN_HAND_BLOCK.shape,
      baseScore: Math.round(GOLDEN_HAND_BLOCK.baseScore * postMultiplier),
      rotation: 0,
      hint: GOLDEN_HAND_BLOCK.hint,
      role: 'broll',
      shapeId: 'dot_1x1',
    });
  }

  if (bookingOffer) {
    const width = Math.min(gridSize, Math.max(1, bookingOffer.blockWidth));
    const height = Math.min(gridSize, Math.max(1, bookingOffer.blockHeight));
    blocks.push({
      id: `${sessionId}-booking-${bookingOffer.id}`,
      label: `QC: ${bookingOffer.sponsorName}`,
      category: 'booking',
      shape: buildRectangleShape(width, height),
      baseScore: 0,
      rotation: 0,
      hint: 'Xếp lọt vào bảng để nhận tiền Booking (tránh sát Hook/Drama)',
      bookingOfferId: bookingOffer.id,
      role: 'booking',
    });
  }

  return blocks;
}

export function createProductionSession(params: {
  readonly sessionId: string;
  readonly creator: CreatorState;
  readonly draft: ContentDraftInput;
  readonly rng: SeededRng;
}): ActiveProductionSession {
  const { sessionId, creator, draft, rng } = params;
  const filmingContext = getDefaultContextForNiche(draft.primaryNiche);
  return {
    sessionId,
    draft,
    phase: 'filming',
    filmingChallenge: createFilmingChallenge(creator, rng, filmingContext, draft.primaryNiche),
    filmingScore: null,
    editGrid: null,
    filmingContext,
  };
}

export function advanceSessionToEditing(params: {
  readonly session: ActiveProductionSession;
  readonly creator: CreatorState;
  readonly filmingScore: number;
  readonly bookingOffer?: BookingOffer;
  readonly rng: SeededRng;
}): ActiveProductionSession {
  const { session, creator, filmingScore, bookingOffer, rng } = params;
  const gridSize = getEditGridSize(creator.equipment.computer, creator.skills.editing);
  const tray = buildEditTrayForSession({
    sessionId: session.sessionId,
    creator,
    draft: session.draft,
    filmingScore,
    gridSize,
    bookingOffer,
    rng,
  });
  return {
    ...session,
    phase: 'editing',
    filmingScore,
    editGrid: createEditGridState(gridSize, tray),
  };
}

export interface AutoProductionSummary {
  readonly filmingScore: number;
  readonly packedGrid: EditGridState;
  readonly editBreakdown: EditGridScoreBreakdown;
  readonly effectiveEditScore: number;
}

/**
 * Fast Auto-Production shortcut (`⚡ Làm Nhanh`): estimates filming score from gear & energy,
 * auto-packs the generated tray, and applies a light 10% convenience discount so manual play stays rewarding.
 */
export function simulateAutoProductionMiniGames(params: {
  readonly sessionId: string;
  readonly creator: CreatorState;
  readonly draft: ContentDraftInput;
  readonly bookingOffer?: BookingOffer;
  readonly rng: SeededRng;
}): AutoProductionSummary {
  const { sessionId, creator, draft, bookingOffer, rng } = params;
  const avgTier =
    (creator.equipment.camera +
      creator.equipment.audio +
      creator.equipment.computer +
      creator.equipment.lighting) /
    4;
  const jitter = rng.int(-BALANCE.filming.autoJitter, BALANCE.filming.autoJitter);
  const rawFilming =
    BALANCE.filming.autoBaseScore + avgTier * BALANCE.filming.autoTierBonus + jitter;
  const filmingScore = clamp(Math.round(rawFilming), 30, 92);

  const gridSize = getEditGridSize(creator.equipment.computer, creator.skills.editing);
  const tray = buildEditTrayForSession({
    sessionId,
    creator,
    draft,
    filmingScore,
    gridSize,
    bookingOffer,
    rng,
  });
  const packedGrid = autoPackBlocks(createEditGridState(gridSize, tray), {
    prioritizeBooking: true,
  });
  const editBreakdown = scoreEditGrid(packedGrid);
  const effectiveEditScore = clamp(
    Math.round(editBreakdown.totalEditScore * BALANCE.edit.autoProductionPenalty),
    0,
    100,
  );

  return {
    filmingScore,
    packedGrid,
    editBreakdown,
    effectiveEditScore,
  };
}
