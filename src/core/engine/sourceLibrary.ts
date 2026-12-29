import type {
  ActionResult,
  ActiveFilmingBatchSession,
  ActiveProductionSession,
  BookingOffer,
  ContentDraftInput,
  CreatorState,
  EditBlock,
  EditFromSourcesInput,
  FilmSourceInput,
  FilmingContext,
  FilmingIncident,
  NicheId,
  PolyominoShapeId,
  RunState,
  SourceRole,
  SupplyTier,
  VideoSource,
} from '@game-types/index';
import { BALANCE, DEFAULT_GAME_CONFIG } from '../config';
import {
  FIXED_EDIT_BLOCKS,
  GOLDEN_HAND_BLOCK,
  MAX_POST_BLOCKS_PER_CLIP,
  getPolyominoTemplate,
} from '../data/blocks';
import { CARD_IDS, CARD_TUNING, FILMING_INCIDENTS } from '../data/cardsAndEvents';
import { getFilmingSessionConfig } from '../data/filmingSessions';
import { ALL_TALENT_IDS, getNiche } from '../data/niches';
import { PLATFORMS } from '../data/platforms';
import { getSupplyOption } from '../data/upgrades';
import { createRng, type SeededRng } from '../rng';
import { advanceCalendarDays, advanceTimeSlots } from './dayCycle';
import {
  createEditGridState,
  getEditGridSizeForScope,
  normalizeBlockShape,
} from './editingGrid';
import { totalEquipmentQualityBonus } from './productionSession';
import {
  adjustStressDelta,
  appendLog,
  clamp,
  clamp01,
  failResult,
  getCurrentDay,
  getStamina,
  getTimeSlot,
  hasCard,
  okResult,
  patchVitals,
} from './stateHelpers';

export type ContextMiniGameId =
  | 'outdoor_focus'
  | 'pc_reflex'
  | 'kitchen_heat'
  | 'studio_pacing'
  | 'sofa_noise';

export interface FilmingContextDefinition {
  readonly context: FilmingContext;
  readonly label: string;
  readonly isOutdoor: boolean;
  readonly miniGameId: ContextMiniGameId;
  readonly miniGameName: string;
  readonly staminaCost: number;
  readonly hungerCost: number;
  readonly travelCost: number;
  readonly baseDaysCost: number;
  readonly baseQualityBonus: number;
  readonly favoredNiches: ReadonlyArray<NicheId>;
  readonly favoredNicheBonus: number;
}

export const FILMING_CONTEXT_DEFINITIONS: Readonly<Record<FilmingContext, FilmingContextDefinition>> = {
  pc_desk: {
    context: 'pc_desk',
    label: 'Bàn PC / Góc Gaming',
    isOutdoor: false,
    miniGameId: 'pc_reflex',
    miniGameName: 'Phản xạ Highlight PC',
    staminaCost: 20,
    hungerCost: 12,
    travelCost: 0,
    baseDaysCost: 0,
    baseQualityBonus: 3,
    favoredNiches: ['gaming', 'education'],
    favoredNicheBonus: 6,
  },
  studio_tripod: {
    context: 'studio_tripod',
    label: 'Góc Studio / Chân máy',
    isOutdoor: false,
    miniGameId: 'studio_pacing',
    miniGameName: 'Giữ nhịp thoại Studio',
    staminaCost: 22,
    hungerCost: 13,
    travelCost: 0,
    baseDaysCost: 0,
    baseQualityBonus: 6,
    favoredNiches: ['review', 'lifestyle', 'education'],
    favoredNicheBonus: 6,
  },
  kitchen: {
    context: 'kitchen',
    label: 'Góc Bếp / Bàn ăn',
    isOutdoor: false,
    miniGameId: 'kitchen_heat',
    miniGameName: 'Canh lửa & Góc quay Bếp',
    staminaCost: 25,
    hungerCost: 10,
    travelCost: 20,
    baseDaysCost: 0,
    baseQualityBonus: 5,
    favoredNiches: ['cooking', 'mukbang'],
    favoredNicheBonus: 8,
  },
  sofa: {
    context: 'sofa',
    label: 'Sofa / Góc Tâm sự',
    isOutdoor: false,
    miniGameId: 'sofa_noise',
    miniGameName: 'Gạt tạp âm Sofa',
    staminaCost: 16,
    hungerCost: 10,
    travelCost: 0,
    baseDaysCost: 0,
    baseQualityBonus: 4,
    favoredNiches: ['podcast', 'lifestyle'],
    favoredNicheBonus: 7,
  },
  outdoor_trip: {
    context: 'outdoor_trip',
    label: 'Đi Quay Ngoại Cảnh',
    isOutdoor: true,
    miniGameId: 'outdoor_focus',
    miniGameName: 'Căn nét & Bắt khoảnh khắc Ngoại cảnh',
    staminaCost: 36,
    hungerCost: 22,
    travelCost: 120,
    baseDaysCost: 1,
    baseQualityBonus: 14,
    favoredNiches: ['travel', 'mukbang', 'cooking', 'lifestyle'],
    favoredNicheBonus: 10,
  },
};

export const ALL_FILMING_CONTEXTS: ReadonlyArray<FilmingContext> = [
  'pc_desk',
  'studio_tripod',
  'kitchen',
  'sofa',
  'outdoor_trip',
];

export const ALL_SOURCE_ROLES: ReadonlyArray<SourceRole> = [
  'hook',
  'aroll',
  'broll',
  'audio',
  'outdoor',
  'drama',
  'booking',
];

/**
 * Strictly filters `FILMING_INCIDENTS` by `context` AND `niche`.
 * Guarantees an incident from another context (e.g. PC lag during outdoor travel) can NEVER appear.
 */
export function getMatchingFilmingIncidents(
  context: FilmingContext,
  niche: NicheId,
): ReadonlyArray<FilmingIncident> {
  return FILMING_INCIDENTS.filter((incident) => {
    if (!incident.allowedContexts.includes(context)) return false;
    if (incident.allowedNiches && incident.allowedNiches.length > 0) {
      return incident.allowedNiches.includes(niche);
    }
    return true;
  });
}

/**
 * Scores the 5 context-specific filming mini-games from normalized player performance (`0..1`)
 * combined with relevant gear & creator skills.
 */
export function scoreContextMiniGame(
  context: FilmingContext,
  performance01: number,
  creator: CreatorState,
): {
  readonly miniGameId: ContextMiniGameId;
  readonly score: number;
  readonly isCritical: boolean;
} {
  const def = FILMING_CONTEXT_DEFINITIONS[context];
  const perf = clamp01(performance01);

  let gearAndSkillBonus = 0;
  switch (context) {
    case 'outdoor_trip':
      gearAndSkillBonus = creator.equipment.camera * 5 + creator.skills.charisma * 0.12;
      break;
    case 'pc_desk':
      gearAndSkillBonus = creator.equipment.computer * 5 + creator.skills.editing * 0.12;
      break;
    case 'kitchen':
      gearAndSkillBonus = creator.equipment.lighting * 5 + creator.skills.editing * 0.12;
      break;
    case 'studio_tripod':
      gearAndSkillBonus =
        (creator.equipment.camera + creator.equipment.lighting) * 2.5 +
        creator.skills.charisma * 0.14;
      break;
    case 'sofa':
      gearAndSkillBonus = creator.equipment.audio * 5 + creator.skills.charisma * 0.14;
      break;
  }

  const raw = 25 + perf * 60 + gearAndSkillBonus;
  const score = clamp(Math.round(raw), 15, 100);
  return {
    miniGameId: def.miniGameId,
    score,
    isCritical: perf >= 0.85,
  };
}

/** Picks a polyomino shape and rotation lock flag based on source role, capture quality, and drama status. */
export function pickSourceShape(
  role: SourceRole,
  quality: number,
  isDrama: boolean,
  rng: SeededRng,
): { readonly shapeId: PolyominoShapeId; readonly lockedRotation: boolean } {
  if (isDrama || role === 'drama') {
    const shapeId = rng.pick<PolyominoShapeId>(['c_6', 'z_5', 'f_5', 'w_5', 'plus_5']);
    return { shapeId, lockedRotation: true };
  }
  if (quality < 45) {
    const shapeId = rng.pick<PolyominoShapeId>(['w_5', 'z_5', 'f_5', 'u_5']);
    return { shapeId, lockedRotation: true };
  }
  if (role === 'broll' || role === 'audio') {
    const shapeId = rng.pick<PolyominoShapeId>(['dot_1x1', 'bar_1x2', 'l_3', 'bar_1x3']);
    return { shapeId, lockedRotation: false };
  }
  if (role === 'outdoor') {
    const shapeId = rng.pick<PolyominoShapeId>(['u_5', 't_long_5', 'l_4', 'square_2x2']);
    return { shapeId, lockedRotation: false };
  }
  const shapeId = rng.pick<PolyominoShapeId>(['bar_1x3', 't_4', 'l_4', 'z_4', 'u_5', 't_long_5']);
  return { shapeId, lockedRotation: false };
}

/** Builds a Drama `VideoSource` when the player chooses `filmAsDrama` during an incident. */
export function createDramaSourceFromIncident(params: {
  readonly state: RunState;
  readonly context: FilmingContext;
  readonly niche: NicheId;
  readonly quality: number;
  readonly incidentTitle: string;
  readonly rng: SeededRng;
}): VideoSource {
  const { state, context, niche, quality, incidentTitle, rng } = params;
  const shapeInfo = pickSourceShape('drama', quality, true, rng);
  return {
    id: `src-drama-m${state.currentMonth}d${getCurrentDay(state)}-${rng.int(100, 999)}`,
    label: `Hậu trường Drama: ${incidentTitle}`,
    context,
    niche,
    role: 'drama',
    quality: clamp(Math.round(quality), 40, 100),
    isDrama: true,
    createdMonth: state.currentMonth,
    createdDay: getCurrentDay(state),
    shapeId: shapeInfo.shapeId,
    lockedRotation: shapeInfo.lockedRotation,
  };
}

/**
 * Executes `FILM_SOURCE`: shoots raw footage in 1 of the 5 contexts and stores it in `sourceLibrary` (max 16 slots).
 * Outdoor trips cost extra travel money + stamina + 1–2 calendar days.
 */
export function performFilmSource(
  state: RunState,
  input: FilmSourceInput,
  settleMonthEnd: (monthEndState: RunState) => ActionResult,
): ActionResult {
  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 16;
  const currentLibrary = state.sourceLibrary ?? [];
  if (currentLibrary.length >= maxStorage) {
    return failResult(
      state,
      'SOURCE_STORAGE_FULL',
      `Ổ cứng Source đã đầy (${currentLibrary.length}/${maxStorage} ô). Hãy dựng video hoặc xóa bớt source cũ.`,
    );
  }
  if (!ALL_FILMING_CONTEXTS.includes(input.context)) {
    return failResult(state, 'INVALID_PAYLOAD', 'Bối cảnh quay không hợp lệ.');
  }
  if (!ALL_SOURCE_ROLES.includes(input.role) || input.role === 'booking') {
    return failResult(state, 'INVALID_PAYLOAD', 'Vai trò source không hợp lệ.');
  }
  if (!state.unlockedNiches.includes(input.niche)) {
    return failResult(state, 'NICHE_LOCKED', `Ngành "${input.niche}" chưa được mở khóa.`);
  }

  const ctxDef = FILMING_CONTEXT_DEFINITIONS[input.context];
  const nicheDef = getNiche(input.niche);
  const supplyOpt = getSupplyOption(input.supplyTier);
  const currentStamina = getStamina(state.creator);

  if (currentStamina < ctxDef.staminaCost) {
    return failResult(
      state,
      'INSUFFICIENT_STAMINA',
      `Không đủ Thể lực để quay tại ${ctxDef.label} (cần ${ctxDef.staminaCost}, hiện có ${currentStamina}). Hãy ăn uống hoặc đi ngủ.`,
    );
  }

  const supplyCost = Math.max(
    0,
    Math.round(
      nicheDef.baseSupplyCost *
        0.65 *
        supplyOpt.costMultiplier *
        state.creator.passiveModifiers.supplyCostMultiplier,
    ),
  );
  const totalCashCost = supplyCost + ctxDef.travelCost;
  if (state.creator.finances.cash < totalCashCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Không đủ tiền chi phí quay & di chuyển (cần ${totalCashCost}, hiện có ${state.creator.finances.cash}).`,
    );
  }

  const rng = createRng(state.rngState);
  const miniScore =
    typeof input.miniGameScore === 'number' && Number.isFinite(input.miniGameScore)
      ? clamp(Math.round(input.miniGameScore), 15, 100)
      : scoreContextMiniGame(input.context, rng.range(0.35, 0.95), state.creator).score;
  const incidentScoreBonus =
    typeof input.incidentScoreBonus === 'number' && Number.isFinite(input.incidentScoreBonus)
      ? clamp(Math.round(input.incidentScoreBonus), -25, 25)
      : 0;
  const incidentEnergyDelta =
    typeof input.incidentEnergyDelta === 'number' && Number.isFinite(input.incidentEnergyDelta)
      ? clamp(Math.round(input.incidentEnergyDelta), -25, 15)
      : 0;
  const incidentStressDelta =
    typeof input.incidentStressDelta === 'number' && Number.isFinite(input.incidentStressDelta)
      ? clamp(Math.round(input.incidentStressDelta), -20, 30)
      : 0;

  const favoredBonus = ctxDef.favoredNiches.includes(input.niche) ? ctxDef.favoredNicheBonus : 0;
  const gearBonus = Math.round(totalEquipmentQualityBonus(state.creator) * 0.25);
  const quality = clamp(
    Math.round(
      miniScore * 0.65 +
        incidentScoreBonus +
        ctxDef.baseQualityBonus +
        favoredBonus +
        supplyOpt.qualityBonus * 0.5 +
        gearBonus,
    ),
    20,
    100,
  );

  const resolvedRole: SourceRole =
    input.context === 'outdoor_trip' && input.role === 'aroll' ? 'outdoor' : input.role;
  const isDrama = resolvedRole === 'drama';
  const shapeInfo = pickSourceShape(resolvedRole, quality, isDrama, rng);

  const createdSource: VideoSource = {
    id: `src-m${state.currentMonth}d${getCurrentDay(state)}-${currentLibrary.length + 1}-${rng.int(100, 999)}`,
    label: `${ctxDef.label} · ${nicheDef.name} (${resolvedRole.toUpperCase()})`,
    context: input.context,
    niche: input.niche,
    role: resolvedRole,
    quality,
    isDrama,
    createdMonth: state.currentMonth,
    createdDay: getCurrentDay(state),
    shapeId: shapeInfo.shapeId,
    lockedRotation: shapeInfo.lockedRotation,
  };

  const rawStressGain =
    Math.max(0, Math.round(nicheDef.baseStressCost * 0.6)) +
    (isDrama ? 4 : 0) +
    incidentStressDelta;
  const stressGain =
    rawStressGain > 0 ? adjustStressDelta(state.creator, rawStressGain) : rawStressGain;
  const healthLoss = Math.max(0, Math.round(nicheDef.baseHealthCost * 0.5));

  let workingState: RunState = {
    ...state,
    rngState: rng.getState(),
    sourceLibrary: [...currentLibrary, createdSource],
    creator: {
      ...state.creator,
      vitals: patchVitals(state.creator, {
        staminaDelta: -ctxDef.staminaCost + incidentEnergyDelta,
        hungerDelta: -ctxDef.hungerCost,
        healthDelta: -healthLoss,
        stressDelta: stressGain,
      }),
      finances: {
        ...state.creator.finances,
        cash: state.creator.finances.cash - totalCashCost,
      },
    },
  };

  // Outdoor trips spend 1 day (or 2 days for travel / premium shoots)
  const daysSpent =
    input.context === 'outdoor_trip'
      ? input.niche === 'travel' || input.supplyTier === 'premium'
        ? 2
        : 1
      : ctxDef.baseDaysCost;

  if (daysSpent > 0) {
    const advanced = advanceCalendarDays(workingState, daysSpent, settleMonthEnd, {
      recoverSleepEachDay: false,
    });
    workingState = advanced.state;
  }

  const summaryText = `Quay Source "${createdSource.label}" (Chất lượng ${quality}/100, -${ctxDef.staminaCost} Thể lực${daysSpent > 0 ? `, tốn ${daysSpent} ngày` : ''}) → lưu ổ cứng (${workingState.sourceLibrary?.length ?? 0}/${maxStorage}).`;
  if (!workingState.isEnded) {
    workingState = appendLog(workingState, 'content', summaryText);
  }

  return okResult(workingState, {
    actionType: 'FILM_SOURCE',
    month: workingState.currentMonth,
    day: getCurrentDay(workingState),
    summaryText,
    createdSource,
    ...(workingState.isEnded && workingState.summary
      ? { runEndedSummary: workingState.summary }
      : {}),
  });
}

/** Deletes a raw `VideoSource` from `state.sourceLibrary` to free hard-drive capacity. */
export function performDeleteSource(state: RunState, sourceId: string): ActionResult {
  const library = state.sourceLibrary ?? [];
  const target = library.find((s) => s.id === sourceId);
  if (!target) {
    return failResult(state, 'SOURCE_NOT_FOUND', `Không tìm thấy Source "${sourceId}" trong ổ cứng.`);
  }
  const nextLibrary = library.filter((s) => s.id !== sourceId);
  const summaryText = `Đã xóa Source "${target.label ?? target.id}" khỏi ổ cứng (${nextLibrary.length}/${DEFAULT_GAME_CONFIG.maxSourceStorage ?? 12}).`;
  const nextState = appendLog({ ...state, sourceLibrary: nextLibrary }, 'system', summaryText);

  return okResult(nextState, {
    actionType: 'DELETE_SOURCE',
    month: state.currentMonth,
    day: getCurrentDay(state),
    summaryText,
  });
}

function buildBookingRectangle(width: number, height: number) {
  const coords = [];
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      coords.push({ row, col });
    }
  }
  return coords;
}

/**
 * Starts a Block-Edit session directly from 2–4 raw `VideoSource`s in `state.sourceLibrary`.
 * Sources are consumed upon `FINISH_PRODUCTION`.
 */
export function performStartEditFromSources(
  state: RunState,
  input: EditFromSourcesInput,
): ActionResult {
  if (!PLATFORMS.some((p) => p.id === input.platform)) {
    return failResult(state, 'INVALID_PAYLOAD', 'Nền tảng không hợp lệ.');
  }
  if (!ALL_TALENT_IDS.includes(input.talentId)) {
    return failResult(state, 'INVALID_PAYLOAD', 'Sở trường không hợp lệ.');
  }
  if (!state.unlockedNiches.includes(input.primaryNiche)) {
    return failResult(state, 'NICHE_LOCKED', `Ngành "${input.primaryNiche}" chưa được mở khóa.`);
  }
  if (input.secondaryNiche !== undefined) {
    if (input.secondaryNiche === input.primaryNiche) {
      return failResult(state, 'INVALID_PAYLOAD', 'Ngành phụ không được trùng với ngành chính.');
    }
    if (!state.unlockedNiches.includes(input.secondaryNiche)) {
      return failResult(
        state,
        'NICHE_LOCKED',
        `Ngành phụ "${input.secondaryNiche}" chưa được mở khóa.`,
      );
    }
  }

  const uniqueIds = Array.from(new Set(input.sourceIds));
  if (uniqueIds.length < 2 || uniqueIds.length > 4) {
    return failResult(
      state,
      'INVALID_PAYLOAD',
      'Cần chọn từ 2 đến 4 Source trong ổ cứng để dựng thành 1 video.',
    );
  }

  const library = state.sourceLibrary ?? [];
  const selectedSources: VideoSource[] = [];
  for (const id of uniqueIds) {
    const found = library.find((s) => s.id === id);
    if (!found) {
      return failResult(state, 'SOURCE_NOT_FOUND', `Không tìm thấy Source "${id}" trong ổ cứng.`);
    }
    selectedSources.push(found);
  }

  const staminaCost = BALANCE.production.editStaminaCost[input.scope];
  const hungerCost = BALANCE.production.editHungerCost[input.scope];
  const currentStamina = getStamina(state.creator);
  if (currentStamina < staminaCost) {
    return failResult(
      state,
      'INSUFFICIENT_STAMINA',
      `Không đủ Thể lực để dựng clip (cần ${staminaCost}, hiện có ${currentStamina}).`,
    );
  }

  let bookingOffer: BookingOffer | undefined;
  if (input.bookingOfferId) {
    bookingOffer = state.acceptedBookingOffers.find(
      (b) => b.id === input.bookingOfferId && b.expiresAtMonth >= state.currentMonth,
    );
    if (!bookingOffer) {
      return failResult(
        state,
        'INVALID_PAYLOAD',
        'Hợp đồng Booking không tồn tại hoặc đã hết hạn.',
      );
    }
  }

  const rng = createRng(state.rngState);
  const gridSize = getEditGridSizeForScope(
    state.creator.equipment.computer,
    state.creator.skills.editing,
    input.scope,
  );
  const sessionId = `edit-m${state.currentMonth}d${getCurrentDay(state)}-${state.recentContent.length + 1}-${rng.int(100, 999)}`;

  const tray: EditBlock[] = [];
  for (const src of selectedSources) {
    const tpl = getPolyominoTemplate(src.shapeId);
    const perCell = 11 + (src.quality / 100) * 10 + (src.isDrama ? 3 : 0);
    tray.push({
      id: `${sessionId}-src-${src.id}`,
      label: src.label ?? `${src.role.toUpperCase()} (${src.quality}đ)`,
      category: src.role === 'audio' ? 'music' : 'scene',
      shape: normalizeBlockShape(tpl.shape),
      baseScore: Math.max(8, Math.round(tpl.cellCount * perCell)),
      rotation: 0,
      hint: src.lockedRotation
        ? '🔒 Khóa xoay — hãy tính kỹ vị trí đặt!'
        : `Vai trò: ${src.role.toUpperCase()}`,
      sourceId: src.id,
      role: src.role,
      shapeId: src.shapeId,
      lockedRotation: src.lockedRotation ?? tpl.defaultLockedRotation ?? false,
    });
  }

  const hasGoldenHand = hasCard(state.creator, CARD_IDS.goldenHand);
  const postMultiplier = hasGoldenHand ? 1 + CARD_TUNING.goldenHandPostBonus : 1;
  const unlockedPost = FIXED_EDIT_BLOCKS.filter(
    (b) => b.minEditingSkill <= state.creator.skills.editing,
  );
  const pickedPost = rng.shuffle(unlockedPost).slice(0, MAX_POST_BLOCKS_PER_CLIP);
  for (const tpl of pickedPost) {
    tray.push({
      id: `${sessionId}-${tpl.id}`,
      label: tpl.label,
      category: tpl.category,
      shape: tpl.shape,
      baseScore: Math.round(tpl.baseScore * postMultiplier),
      rotation: 0,
      hint: tpl.hint,
      role: tpl.role ?? (tpl.category === 'music' ? 'audio' : 'broll'),
      ...(tpl.shapeId ? { shapeId: tpl.shapeId } : {}),
      lockedRotation: tpl.lockedRotation ?? false,
    });
  }

  if (hasGoldenHand) {
    tray.push({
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
    tray.push({
      id: `${sessionId}-booking-${bookingOffer.id}`,
      label: `QC: ${bookingOffer.sponsorName}`,
      category: 'booking',
      shape: buildBookingRectangle(width, height),
      baseScore: 0,
      rotation: 0,
      hint: 'Đặt cạnh A-Roll an toàn; tránh sát Hook hoặc Drama!',
      bookingOfferId: bookingOffer.id,
      role: 'booking',
      lockedRotation: bookingOffer.riskTier === 'risky',
    });
  }

  const avgQuality = Math.round(
    selectedSources.reduce((sum, s) => sum + s.quality, 0) / selectedSources.length,
  );

  const draft: ContentDraftInput = {
    platform: input.platform,
    primaryNiche: input.primaryNiche,
    ...(input.secondaryNiche ? { secondaryNiche: input.secondaryNiche } : {}),
    talentId: input.talentId,
    supplyTier: 'standard',
    scope: input.scope,
    ...(input.bookingOfferId ? { bookingOfferId: input.bookingOfferId } : {}),
  };

  const session: ActiveProductionSession = {
    sessionId,
    draft,
    phase: 'editing',
    filmingChallenge: {
      kind: 'timing_bar',
      title: 'Dựng từ Ổ cứng Source',
      prompt: 'Đã nạp các Source đã quay vào Bảng Dựng.',
      sweetSpotStart: 0.3,
      sweetSpotEnd: 0.7,
      goldSpotStart: 0.45,
      goldSpotEnd: 0.55,
    },
    filmingScore: avgQuality,
    editGrid: createEditGridState(gridSize, tray),
    filmingContext: selectedSources[0]?.context,
    consumedSourceIds: uniqueIds,
  };

  const summaryText = `Mở Bảng Dựng ${gridSize}×${gridSize} từ ${selectedSources.length} Source (điểm nền ${avgQuality}/100, -${staminaCost} Thể lực).`;
  const nextState = appendLog(
    {
      ...state,
      rngState: rng.getState(),
      activeProduction: session,
      creator: {
        ...state.creator,
        vitals: patchVitals(state.creator, {
          staminaDelta: -staminaCost,
          hungerDelta: -hungerCost,
        }),
      },
    },
    'content',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'START_EDIT_FROM_SOURCES',
    month: state.currentMonth,
    day: getCurrentDay(state),
    summaryText,
  });
}

// ---------------------------------------------------------------------------
// Sprint 2B Multi-Take Batch Filming Session (START / RECORD / FINISH)
// ---------------------------------------------------------------------------

/**
 * Starts a multi-take Batch Filming session (1× startup fee & time cost, then 1..maxTakes takes).
 * Outdoor trips pay travel cost once and can capture up to 3 sources (Hook / A-Roll Outdoor / B-Roll).
 */
export function performStartFilmingBatch(
  state: RunState,
  payload: {
    readonly context: FilmingContext;
    readonly niche: NicheId;
    readonly supplyTier: SupplyTier;
  },
  settleMonthEnd: (monthEndState: RunState) => ActionResult,
): ActionResult {
  if (state.activeFilmingBatch) {
    return failResult(
      state,
      'BATCH_SESSION_ACTIVE',
      'Đang có phiên quay gộp mở — hãy ghi thêm take hoặc kết thúc phiên trước.',
    );
  }
  if (!ALL_FILMING_CONTEXTS.includes(payload.context)) {
    return failResult(state, 'INVALID_PAYLOAD', 'Bối cảnh quay không hợp lệ.');
  }
  if (!state.unlockedNiches.includes(payload.niche)) {
    return failResult(state, 'NICHE_LOCKED', `Ngành "${payload.niche}" chưa được mở khóa.`);
  }

  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 16;
  const currentLibrary = state.sourceLibrary ?? [];
  if (currentLibrary.length >= maxStorage) {
    return failResult(
      state,
      'SOURCE_STORAGE_FULL',
      `Ổ cứng Source đã đầy (${currentLibrary.length}/${maxStorage} ô). Hãy dựng video hoặc xóa bớt source cũ.`,
    );
  }

  const sessionCfg = getFilmingSessionConfig(payload.context);
  const ctxDef = FILMING_CONTEXT_DEFINITIONS[payload.context];
  const nicheDef = getNiche(payload.niche);
  const supplyOpt = getSupplyOption(payload.supplyTier);

  const currentStamina = getStamina(state.creator);
  if (currentStamina < sessionCfg.startupStaminaCost) {
    return failResult(
      state,
      'INSUFFICIENT_STAMINA',
      `Không đủ Thể lực để mở phiên quay ${ctxDef.label} (cần ${sessionCfg.startupStaminaCost}, hiện có ${currentStamina}).`,
    );
  }

  const setupSupplyCost = Math.max(
    0,
    Math.round(
      nicheDef.baseSupplyCost *
        0.5 *
        supplyOpt.costMultiplier *
        state.creator.passiveModifiers.supplyCostMultiplier,
    ),
  );
  const totalStartupCost = sessionCfg.startupCost + setupSupplyCost;
  if (state.creator.finances.cash < totalStartupCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Không đủ tiền khởi động phiên quay ${ctxDef.label} (cần ${totalStartupCost}, hiện có ${state.creator.finances.cash}).`,
    );
  }

  const rng = createRng(state.rngState);
  const sessionId = `batch-m${state.currentMonth}d${getCurrentDay(state)}-${rng.int(100, 999)}`;

  const batch: ActiveFilmingBatchSession = {
    sessionId,
    context: payload.context,
    niche: payload.niche,
    supplyTier: payload.supplyTier,
    maxTakes: sessionCfg.maxTakes,
    completedTakes: 0,
    capturedSources: [],
    startupPaid: true,
    allowEarlyStop: sessionCfg.allowEarlyStop,
  };

  let workingState: RunState = {
    ...state,
    rngState: rng.getState(),
    activeFilmingBatch: batch,
    creator: {
      ...state.creator,
      vitals: patchVitals(state.creator, {
        staminaDelta: -sessionCfg.startupStaminaCost,
      }),
      finances: {
        ...state.creator.finances,
        cash: state.creator.finances.cash - totalStartupCost,
      },
    },
  };

  if (payload.context === 'outdoor_trip') {
    const daysSpent = payload.niche === 'travel' && payload.supplyTier === 'premium' ? 2 : 1;
    const advanced = advanceCalendarDays(workingState, daysSpent, settleMonthEnd, {
      recoverSleepEachDay: false,
    });
    workingState = advanced.state;
  } else {
    const slotAdv = advanceTimeSlots(workingState, sessionCfg.timeSlotsCost, settleMonthEnd);
    workingState = slotAdv.state;
  }

  // If the run ended due to month-end settlement during travel, clear active batch
  if (workingState.isEnded) {
    workingState = { ...workingState, activeFilmingBatch: null };
  }

  const summaryText = `🎬 Khởi động phiên quay gộp ${ctxDef.label} (${nicheDef.name}, tối đa ${sessionCfg.maxTakes} source, phí khởi động -${totalStartupCost} tiền, -${sessionCfg.startupStaminaCost} Thể lực).`;
  if (!workingState.isEnded) {
    workingState = appendLog(workingState, 'content', summaryText);
  }

  return okResult(workingState, {
    actionType: 'START_FILMING_BATCH',
    month: workingState.currentMonth,
    day: getCurrentDay(workingState),
    timeSlot: getTimeSlot(workingState),
    summaryText,
    ...(workingState.isEnded && workingState.summary
      ? { runEndedSummary: workingState.summary }
      : {}),
  });
}

/**
 * Records one take inside the currently active Batch Filming session without repaying startup cost.
 */
export function performRecordBatchTake(state: RunState, input: FilmSourceInput): ActionResult {
  const batch = state.activeFilmingBatch;
  if (!batch) {
    return failResult(
      state,
      'NO_ACTIVE_BATCH_SESSION',
      'Không có phiên quay gộp nào đang diễn ra.',
    );
  }
  if (batch.completedTakes >= batch.maxTakes) {
    return failResult(
      state,
      'BATCH_MAX_TAKES_REACHED',
      `Đã quay đủ ${batch.maxTakes}/${batch.maxTakes} take của phiên này. Hãy bấm Kết thúc & Lưu Source.`,
    );
  }

  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 16;
  const totalOccupiedAfter = (state.sourceLibrary?.length ?? 0) + batch.capturedSources.length;
  if (totalOccupiedAfter >= maxStorage) {
    return failResult(
      state,
      'SOURCE_STORAGE_FULL',
      `Ổ cứng Source không còn chỗ trống (${totalOccupiedAfter}/${maxStorage} ô). Hãy kết thúc phiên và dọn ổ cứng.`,
    );
  }

  if (!ALL_SOURCE_ROLES.includes(input.role) || input.role === 'booking') {
    return failResult(state, 'INVALID_PAYLOAD', 'Vai trò source không hợp lệ.');
  }

  const sessionCfg = getFilmingSessionConfig(batch.context);
  const ctxDef = FILMING_CONTEXT_DEFINITIONS[batch.context];
  const nicheDef = getNiche(batch.niche);
  const supplyOpt = getSupplyOption(batch.supplyTier);

  const currentStamina = getStamina(state.creator);
  if (currentStamina < sessionCfg.staminaCostPerTake) {
    return failResult(
      state,
      'INSUFFICIENT_STAMINA',
      `Không đủ Thể lực để quay thêm take (cần ${sessionCfg.staminaCostPerTake}, hiện có ${currentStamina}). Bạn có thể bấm Dừng sớm để lưu các source đã quay.`,
    );
  }

  const rng = createRng(state.rngState);
  const miniScore =
    typeof input.miniGameScore === 'number' && Number.isFinite(input.miniGameScore)
      ? clamp(Math.round(input.miniGameScore), 15, 100)
      : scoreContextMiniGame(batch.context, rng.range(0.4, 0.95), state.creator).score;
  const incidentScoreBonus =
    typeof input.incidentScoreBonus === 'number' && Number.isFinite(input.incidentScoreBonus)
      ? clamp(Math.round(input.incidentScoreBonus), -25, 25)
      : 0;
  const incidentEnergyDelta =
    typeof input.incidentEnergyDelta === 'number' && Number.isFinite(input.incidentEnergyDelta)
      ? clamp(Math.round(input.incidentEnergyDelta), -25, 15)
      : 0;
  const incidentStressDelta =
    typeof input.incidentStressDelta === 'number' && Number.isFinite(input.incidentStressDelta)
      ? clamp(Math.round(input.incidentStressDelta), -20, 30)
      : 0;

  const favoredBonus = ctxDef.favoredNiches.includes(batch.niche) ? ctxDef.favoredNicheBonus : 0;
  const gearBonus = Math.round(totalEquipmentQualityBonus(state.creator) * 0.25);
  const outdoorBatchSynergy = batch.context === 'outdoor_trip' ? 4 : 0;
  const quality = clamp(
    Math.round(
      miniScore * 0.65 +
        incidentScoreBonus +
        ctxDef.baseQualityBonus +
        favoredBonus +
        supplyOpt.qualityBonus * 0.5 +
        gearBonus +
        outdoorBatchSynergy,
    ),
    20,
    100,
  );

  const resolvedRole: SourceRole =
    batch.context === 'outdoor_trip' && input.role === 'aroll' ? 'outdoor' : input.role;
  const isDrama = resolvedRole === 'drama';
  const shapeInfo = pickSourceShape(resolvedRole, quality, isDrama, rng);
  const takeNumber = batch.completedTakes + 1;

  const createdSource: VideoSource = {
    id: `${batch.sessionId}-t${takeNumber}-${rng.int(100, 999)}`,
    label: `${ctxDef.label} · ${nicheDef.name} #${takeNumber} (${resolvedRole.toUpperCase()})`,
    context: batch.context,
    niche: batch.niche,
    role: resolvedRole,
    quality,
    isDrama,
    createdMonth: state.currentMonth,
    createdDay: getCurrentDay(state),
    shapeId: shapeInfo.shapeId,
    lockedRotation: shapeInfo.lockedRotation,
  };

  const rawStressGain =
    Math.max(0, Math.round(nicheDef.baseStressCost * 0.45)) +
    (isDrama ? 4 : 0) +
    incidentStressDelta;
  const stressGain =
    rawStressGain > 0 ? adjustStressDelta(state.creator, rawStressGain) : rawStressGain;
  const healthLoss = Math.max(0, Math.round(nicheDef.baseHealthCost * 0.35));

  const nextBatch: ActiveFilmingBatchSession = {
    ...batch,
    completedTakes: takeNumber,
    capturedSources: [...batch.capturedSources, createdSource],
  };

  const summaryText = `🎥 Take ${takeNumber}/${batch.maxTakes}: "${createdSource.label}" (Chất lượng ${quality}/100, -${sessionCfg.staminaCostPerTake} Thể lực).`;
  const nextState = appendLog(
    {
      ...state,
      rngState: rng.getState(),
      activeFilmingBatch: nextBatch,
      creator: {
        ...state.creator,
        vitals: patchVitals(state.creator, {
          staminaDelta: -sessionCfg.staminaCostPerTake + incidentEnergyDelta,
          hungerDelta: -sessionCfg.hungerCostPerTake,
          healthDelta: -healthLoss,
          stressDelta: stressGain,
        }),
      },
    },
    'content',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'RECORD_BATCH_TAKE',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
    createdSource,
  });
}

/**
 * Finishes an active Batch Filming session (supports early stop after Take 1 or 2)
 * and commits all captured sources into `state.sourceLibrary` (up to `maxSourceStorage = 16`).
 */
export function performFinishFilmingBatch(state: RunState): ActionResult {
  const batch = state.activeFilmingBatch;
  if (!batch) {
    return failResult(
      state,
      'NO_ACTIVE_BATCH_SESSION',
      'Không có phiên quay gộp nào để kết thúc.',
    );
  }

  const maxStorage = DEFAULT_GAME_CONFIG.maxSourceStorage ?? 16;
  const existing = state.sourceLibrary ?? [];
  const availableSlots = Math.max(0, maxStorage - existing.length);
  const committed = batch.capturedSources.slice(0, availableSlots);
  const nextLibrary = [...existing, ...committed];

  const droppedCount = Math.max(0, batch.capturedSources.length - committed.length);
  const overflowNote =
    droppedCount > 0
      ? ` ⚠️ Ổ cứng đã đầy ${maxStorage}/${maxStorage} ô — bỏ qua ${droppedCount} take vượt giới hạn.`
      : '';
  const summaryText =
    committed.length > 0
      ? `💾 Kết thúc phiên quay gộp: đã cất ${committed.length} Source vào ổ cứng (${nextLibrary.length}/${maxStorage} ô).${overflowNote}`
      : `Đã đóng phiên quay gộp (chưa lưu thêm Source nào).${overflowNote}`;

  const nextState = appendLog(
    {
      ...state,
      activeFilmingBatch: null,
      sourceLibrary: nextLibrary,
    },
    'content',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'FINISH_FILMING_BATCH',
    month: nextState.currentMonth,
    day: getCurrentDay(nextState),
    timeSlot: getTimeSlot(nextState),
    summaryText,
  });
}

/** Counts how many placed blocks in an editing session originated from `outdoor_trip` or carry role `outdoor`. */
export function countPlacedOutdoorSources(
  state: RunState,
  session: ActiveProductionSession,
): number {
  if (!session.editGrid) return 0;
  const byId = new Map<string, VideoSource>((state.sourceLibrary ?? []).map((s) => [s.id, s]));
  let count = 0;
  for (const placed of session.editGrid.placed) {
    const src = placed.block.sourceId ? byId.get(placed.block.sourceId) : undefined;
    if (src?.context === 'outdoor_trip' || placed.block.role === 'outdoor') {
      count += 1;
    }
  }
  return count;
}
