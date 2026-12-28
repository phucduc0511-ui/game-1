import { formatCareerDate, getEditGridSize, getUnlockedNiches } from '@core/index';
import type {
  ActionResult,
  BlockRotation,
  BlockShape,
  BookingOffer,
  ContentDraftInput,
  ContentGrade,
  ContentPerformanceResult,
  EditBlock,
  EditGridScoreBreakdown,
  EditGridSize,
  EditGridState,
  FilmingChallenge,
  GameAction,
  GridCoordinate,
  LegacyPointBreakdown,
  MetaPurchaseResult,
  MetaSaveState,
  MetaUpgradeId,
  MonthlyLogEntry,
  MonthlyLogKind,
  NicheId,
  PlacedEditBlock,
  RunEndReason,
  RunState,
  RunSummary,
} from '@game-types/index';
import {
  MOCK_BOOKING_TEMPLATES,
  MOCK_CATALOG,
  MOCK_DEVELOPMENT_CARDS,
  MOCK_NICHES,
  MOCK_PLATFORMS,
  MOCK_RANDOM_EVENTS,
  MOCK_STUDIO_INCIDENTS,
  MOCK_SUPPLY_OPTIONS,
  MOCK_TALENTS,
} from './mockCatalog';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function nextSeed(rngState: number): { readonly nextState: number; readonly float: number } {
  const next = (Math.imul(rngState || 1, 1664525) + 1013904223) >>> 0;
  return { nextState: next, float: next / 4294967296 };
}

function appendLog(
  logs: ReadonlyArray<MonthlyLogEntry>,
  month: number,
  kind: MonthlyLogKind,
  message: string,
): ReadonlyArray<MonthlyLogEntry> {
  const entry: MonthlyLogEntry = {
    id: `log-${month}-${logs.length + 1}`,
    month,
    kind,
    message,
  };
  return [entry, ...logs].slice(0, 40);
}

export function rotateShape90(shape: BlockShape): BlockShape {
  const rotated = shape.map((c) => ({ row: c.col, col: -c.row }));
  let minRow = Infinity;
  let minCol = Infinity;
  for (const c of rotated) {
    if (c.row < minRow) minRow = c.row;
    if (c.col < minCol) minCol = c.col;
  }
  return rotated.map((c) => ({
    row: c.row - (Number.isFinite(minRow) ? minRow : 0),
    col: c.col - (Number.isFinite(minCol) ? minCol : 0),
  }));
}

export function canPlaceBlockOnGrid(
  grid: EditGridState,
  block: EditBlock,
  origin: GridCoordinate,
): boolean {
  const occupied = new Set<string>();
  for (const item of grid.placed) {
    for (const offset of item.block.shape) {
      occupied.add(`${item.origin.row + offset.row},${item.origin.col + offset.col}`);
    }
  }
  for (const offset of block.shape) {
    const r = origin.row + offset.row;
    const c = origin.col + offset.col;
    if (r < 0 || c < 0 || r >= grid.size || c >= grid.size) return false;
    if (occupied.has(`${r},${c}`)) return false;
  }
  return true;
}

export function scoreEditGridMock(grid: EditGridState): EditGridScoreBreakdown {
  const totalCells = grid.size * grid.size;
  const board: boolean[][] = Array.from({ length: grid.size }, () =>
    Array.from({ length: grid.size }, () => false),
  );

  let baseBlockScore = 0;
  let bookingPlaced = false;

  for (const item of grid.placed) {
    baseBlockScore += item.block.baseScore;
    if (item.block.category === 'booking') bookingPlaced = true;
    for (const offset of item.block.shape) {
      const r = item.origin.row + offset.row;
      const c = item.origin.col + offset.col;
      const rowArr = board[r];
      if (rowArr && c >= 0 && c < grid.size) {
        rowArr[c] = true;
      }
    }
  }

  let occupiedCells = 0;
  let completedRows = 0;
  for (let r = 0; r < grid.size; r += 1) {
    const rowArr = board[r];
    if (!rowArr) continue;
    let rowFull = true;
    for (let c = 0; c < grid.size; c += 1) {
      if (rowArr[c]) {
        occupiedCells += 1;
      } else {
        rowFull = false;
      }
    }
    if (rowFull) completedRows += 1;
  }

  let completedCols = 0;
  for (let c = 0; c < grid.size; c += 1) {
    let colFull = true;
    for (let r = 0; r < grid.size; r += 1) {
      const rowArr = board[r];
      if (!rowArr || !rowArr[c]) {
        colFull = false;
        break;
      }
    }
    if (colFull) completedCols += 1;
  }

  const isFullGrid = occupiedCells === totalCells && totalCells > 0;
  const fillRatio = totalCells > 0 ? occupiedCells / totalCells : 0;
  const lineBonusMultiplier = 1 + (completedRows + completedCols) * 0.08;
  const fullGridBonusMultiplier = isFullGrid ? 1.2 : 1;
  const totalEditScore = Math.round(
    baseBlockScore * lineBonusMultiplier * fullGridBonusMultiplier,
  );

  return {
    baseBlockScore,
    completedRows,
    completedCols,
    isFullGrid,
    occupiedCells,
    totalCells,
    fillRatio,
    lineBonusMultiplier,
    fullGridBonusMultiplier,
    totalEditScore,
    bookingPlaced,
  };
}

function autoPackGrid(grid: EditGridState): EditGridState {
  let current: EditGridState = {
    size: grid.size,
    tray: [...grid.tray, ...grid.placed.map((p) => p.block)],
    placed: [],
  };

  const sorted = [...current.tray].sort((a, b) => {
    if (a.category === 'booking' && b.category !== 'booking') return -1;
    if (b.category === 'booking' && a.category !== 'booking') return 1;
    return b.baseScore - a.baseScore;
  });

  const remainingTray: EditBlock[] = [];
  const placedList: PlacedEditBlock[] = [];

  for (const rawBlock of sorted) {
    let candidate = rawBlock;
    let placedSuccess = false;
    for (let rotStep = 0; rotStep < 4 && !placedSuccess; rotStep += 1) {
      for (let r = 0; r < current.size && !placedSuccess; r += 1) {
        for (let c = 0; c < current.size && !placedSuccess; c += 1) {
          const testGrid: EditGridState = {
            size: current.size,
            tray: [],
            placed: placedList,
          };
          if (canPlaceBlockOnGrid(testGrid, candidate, { row: r, col: c })) {
            placedList.push({ block: candidate, origin: { row: r, col: c } });
            placedSuccess = true;
          }
        }
      }
      if (!placedSuccess) {
        const nextRotation = (((candidate.rotation + 90) % 360) as BlockRotation);
        candidate = {
          ...candidate,
          shape: rotateShape90(candidate.shape),
          rotation: nextRotation,
        };
      }
    }
    if (!placedSuccess) {
      remainingTray.push(rawBlock);
    }
  }

  current = {
    size: grid.size,
    tray: remainingTray,
    placed: placedList,
  };
  return current;
}

function computeGrade(qualityScore: number): ContentGrade {
  if (qualityScore >= 92) return 'SS';
  if (qualityScore >= 82) return 'S';
  if (qualityScore >= 70) return 'A';
  if (qualityScore >= 56) return 'B';
  if (qualityScore >= 42) return 'C';
  return 'D';
}

function buildRunSummary(state: RunState, reason: RunEndReason): RunSummary {
  const masteredNiches = (Object.keys(state.creator.nicheMastery) as NicheId[]).filter(
    (n) => state.creator.nicheMastery[n] >= MOCK_CATALOG.config.nicheMasteryThreshold,
  );
  const fromSubscribers = Math.floor(state.creator.channel.peakSubscribers / 1500);
  const fromViews = Math.floor(state.creator.channel.totalViews / 40000);
  const fromCoreFans = Math.floor(state.creator.channel.coreFans / 400);
  const fromMonthsSurvived = Math.floor(state.currentMonth / 4);
  const fromMasteredNiches = masteredNiches.length * 6;
  const completionBonus =
    reason === 'career_completed'
      ? 30
      : reason === 'retired_early' && state.currentMonth >= 60
        ? 18
        : reason === 'retired_early'
          ? 6
          : 0;
  const rawTotal =
    fromSubscribers +
    fromViews +
    fromCoreFans +
    fromMonthsSurvived +
    fromMasteredNiches +
    completionBonus;
  const totalAwarded = Math.max(5, rawTotal);

  const legacyBreakdown: LegacyPointBreakdown = {
    fromSubscribers,
    fromViews,
    fromCoreFans,
    fromMonthsSurvived,
    fromMasteredNiches,
    completionBonus,
    totalAwarded,
  };

  return {
    runNumber: state.runNumber,
    creatorName: state.creator.name,
    background: state.creator.background,
    seed: state.seed,
    endReason: reason,
    monthsSurvived: state.currentMonth,
    peakSubscribers: state.creator.channel.peakSubscribers,
    coreFans: state.creator.channel.coreFans,
    totalViews: state.creator.channel.totalViews,
    totalRevenue: state.creator.finances.totalRevenue,
    finalCash: state.creator.finances.cash,
    masteredNiches,
    legacyBreakdown,
  };
}

export function applyMockMetaToNewRun(baseRun: RunState, metaState: MetaSaveState): RunState {
  const u = metaState.upgrades;
  const bg = MOCK_CATALOG.backgrounds.find((b) => b.id === baseRun.creator.background);
  const cashBonus = u.starting_cash * 200 + (bg?.startingCashDelta ?? 0);
  const gearTier = u.starter_gear >= 2 ? 1 : 0;
  const camTier = u.starter_gear >= 1 ? 1 : 0;

  return {
    ...baseRun,
    unlockedNiches: getUnlockedNiches(metaState),
    creator: {
      ...baseRun.creator,
      finances: {
        ...baseRun.creator.finances,
        cash: MOCK_CATALOG.config.baseStartingCash + cashBonus,
        debtLimit: MOCK_CATALOG.config.baseDebtLimit + u.debt_cushion * 250,
      },
      skills: {
        editing: baseRun.creator.skills.editing + u.innate_editing * 6,
        charisma: baseRun.creator.skills.charisma + u.innate_charisma * 6,
        algorithmSeo: baseRun.creator.skills.algorithmSeo + u.innate_seo * 6,
        resilience: baseRun.creator.skills.resilience + u.stress_resistance * 4,
      },
      equipment: {
        camera: camTier,
        audio: gearTier,
        computer: gearTier,
        lighting: camTier,
      },
      passiveModifiers: {
        ...baseRun.creator.passiveModifiers,
        stressGainMultiplier: Math.max(0.5, 1 - u.stress_resistance * 0.08),
        courseExpMultiplier: 1 + u.fast_learner * 0.15,
      },
    },
  };
}

function buildFilmingChallenge(state: RunState): {
  readonly nextRng: number;
  readonly challenge: FilmingChallenge;
} {
  const step = nextSeed(state.rngState);
  if (step.float < 0.58) {
    const camBonus = state.creator.equipment.camera * 0.03;
    const energyBonus = (state.creator.vitals.energy / 100) * 0.06;
    const halfWidth = clamp(0.13 + camBonus + energyBonus, 0.12, 0.25);
    const center = 0.42 + (step.float - 0.25) * 0.35;
    const sweetSpotStart = clamp(center - halfWidth, 0.1, 0.65);
    const sweetSpotEnd = clamp(center + halfWidth, sweetSpotStart + 0.2, 0.92);
    const goldHalf = halfWidth * 0.38;
    const mid = (sweetSpotStart + sweetSpotEnd) / 2;
    return {
      nextRng: step.nextState,
      challenge: {
        kind: 'timing_bar',
        title: 'Căn Nhịp Khoảnh Khắc Vàng!',
        prompt: 'Bấm nút QUAY! đúng lúc con trỏ lướt vào vùng Xanh hoặc Vàng ở giữa thanh.',
        sweetSpotStart,
        sweetSpotEnd,
        goldSpotStart: mid - goldHalf,
        goldSpotEnd: mid + goldHalf,
      },
    };
  }

  const idx = Math.floor(step.float * MOCK_STUDIO_INCIDENTS.length) % MOCK_STUDIO_INCIDENTS.length;
  const incident = MOCK_STUDIO_INCIDENTS[idx] ?? MOCK_STUDIO_INCIDENTS[0]!;
  return {
    nextRng: step.nextState,
    challenge: incident,
  };
}

function buildEditTrayFromFilming(
  state: RunState,
  draft: ContentDraftInput,
  filmingScore: number,
  gridSize: EditGridSize,
): ReadonlyArray<EditBlock> {
  const equipBonus =
    state.creator.equipment.camera * 3 +
    state.creator.equipment.audio * 2 +
    state.creator.equipment.lighting * 2;
  const supply = MOCK_SUPPLY_OPTIONS.find((s) => s.tier === draft.supplyTier);
  const baseSceneScore = Math.round(14 + filmingScore * 0.2 + equipBonus + (supply?.qualityBonus ?? 0) * 0.5);

  const blocks: EditBlock[] = [
    {
      id: `scene-open-${state.currentMonth}`,
      label: 'Cảnh Mở Đầu Bắt Mắt',
      category: 'scene',
      shape: gridSize === 2
        ? [{ row: 0, col: 0 }]
        : [
            { row: 0, col: 0 },
            { row: 0, col: 1 },
          ],
      baseScore: baseSceneScore,
      rotation: 0,
      hint: 'Hook 3 giây đầu',
    },
    {
      id: `scene-main-${state.currentMonth}`,
      label: 'Cảnh Cao Trào Chính',
      category: 'scene',
      shape:
        gridSize >= 4
          ? [
              { row: 0, col: 0 },
              { row: 1, col: 0 },
              { row: 1, col: 1 },
            ]
          : [
              { row: 0, col: 0 },
              { row: 1, col: 0 },
            ],
      baseScore: Math.round(baseSceneScore * 1.35),
      rotation: 0,
      hint: 'Nguồn điểm cốt lõi',
    },
  ];

  if (gridSize >= 3) {
    blocks.push({
      id: `scene-close-${state.currentMonth}`,
      label: 'Cảnh Kết & Kêu Gọi Sub',
      category: 'scene',
      shape: [{ row: 0, col: 0 }],
      baseScore: Math.round(baseSceneScore * 0.72),
      rotation: 0,
      hint: 'Tăng chuyển đổi Sub',
    });
  }

  for (const tmpl of MOCK_CATALOG.fixedEditBlocks) {
    if (state.creator.skills.editing >= tmpl.minEditingSkill) {
      if (gridSize === 2 && tmpl.shape.length > 2) continue;
      blocks.push({
        id: `${tmpl.id}-${state.currentMonth}`,
        label: tmpl.label,
        category: tmpl.category,
        shape: tmpl.shape,
        baseScore: state.creator.activeDevelopmentCardIds.includes('card_golden_hands')
          ? Math.round(tmpl.baseScore * 1.35)
          : tmpl.baseScore,
        rotation: 0,
        hint: tmpl.hint,
      });
    }
  }

  if (draft.bookingOfferId) {
    const offer = state.acceptedBookingOffers.find((b) => b.id === draft.bookingOfferId);
    if (offer) {
      const w = Math.min(offer.blockWidth, gridSize);
      const h = Math.min(offer.blockHeight, gridSize);
      const shape: GridCoordinate[] = [];
      for (let r = 0; r < h; r += 1) {
        for (let c = 0; c < w; c += 1) {
          shape.push({ row: r, col: c });
        }
      }
      blocks.push({
        id: `booking-block-${offer.id}`,
        label: `QC: ${offer.sponsorName}`,
        category: 'booking',
        shape,
        baseScore: 6,
        rotation: 0,
        hint: `Đặt vào lưới để nhận +$${offer.payout}`,
        bookingOfferId: offer.id,
      });
    }
  }

  return blocks;
}

function evaluateClipAndApply(
  state: RunState,
  draft: ContentDraftInput,
  filmingScore: number,
  editBreakdown: EditGridScoreBreakdown,
): ActionResult {
  const niche = MOCK_NICHES.find((n) => n.id === draft.primaryNiche) ?? MOCK_NICHES[0]!;
  const platform = MOCK_PLATFORMS.find((p) => p.id === draft.platform) ?? MOCK_PLATFORMS[0]!;
  const supply = MOCK_SUPPLY_OPTIONS.find((s) => s.tier === draft.supplyTier) ?? MOCK_SUPPLY_OPTIONS[0]!;
  const env =
    MOCK_CATALOG.environments.find((e) => e.tier === state.creator.environmentTier) ??
    MOCK_CATALOG.environments[0]!;

  const saleDiscount = state.creator.activeDevelopmentCardIds.includes('card_sale_hunter') ? 0.8 : 1;
  const supplyCost = Math.round(
    niche.baseSupplyCost *
      supply.costMultiplier *
      (draft.scope === 'ambitious' ? 1.5 : 1) *
      state.creator.passiveModifiers.supplyCostMultiplier *
      saleDiscount,
  );

  const skillPower =
    state.creator.skills.editing * platform.editingWeight +
    state.creator.skills.charisma * platform.charismaWeight +
    state.creator.skills.algorithmSeo * platform.seoWeight;

  const rawQuality =
    filmingScore * 0.34 +
    Math.min(55, editBreakdown.totalEditScore * 0.62) +
    skillPower * 0.35 +
    supply.qualityBonus +
    (draft.scope === 'ambitious' ? 9 : 0) +
    (draft.platform === 'tiktok' && state.creator.activeDevelopmentCardIds.includes('card_short_king')
      ? 10
      : 0);

  const qualityScore = clamp(Math.round(rawQuality), 18, env.qualityCap);
  const grade = computeGrade(qualityScore);

  const hadTrendMatch = state.currentTrend.hotNiche === draft.primaryNiche;
  const hadTalentMatch = niche.favoredTalents.includes(draft.talentId);
  const primaryMastery = state.creator.nicheMastery[draft.primaryNiche] ?? 0;
  const secondaryMastery = draft.secondaryNiche
    ? state.creator.nicheMastery[draft.secondaryNiche] ?? 0
    : 0;
  const hadSynergyBonus = Boolean(
    draft.secondaryNiche && primaryMastery >= 25 && secondaryMastery >= 25,
  );

  const fanProtection =
    state.creator.channel.totalSubscribers > 0
      ? state.creator.channel.coreFans / state.creator.channel.totalSubscribers
      : 1;
  const hadAudienceDilution =
    !state.creator.passiveModifiers.ignoreAudienceDilution &&
    !state.creator.activeDevelopmentCardIds.includes('card_multitask_master') &&
    state.creator.channel.totalSubscribers >= 10000 &&
    primaryMastery < 15 &&
    fanProtection < 0.25;

  const rng1 = nextSeed(state.rngState);
  const collabBonus = state.creator.relationships.partner_collab >= 60 ? 0.07 : 0;
  const viralChance =
    platform.viralBaseChance +
    supply.viralChanceBonus +
    collabBonus +
    (draft.talentId === 'comedy' && draft.platform === 'tiktok' ? 0.08 : 0) +
    (qualityScore >= 80 ? 0.1 : 0);
  const isViral = rng1.float < viralChance;

  let multiplier = 1;
  if (hadTrendMatch) {
    multiplier *=
      state.currentTrend.hotMultiplier + (draft.talentId === 'trend_hunter' ? 0.18 : 0);
  } else if (state.currentTrend.saturatedNiche === draft.primaryNiche) {
    multiplier *= state.currentTrend.saturatedMultiplier;
  }
  if (hadTalentMatch) multiplier *= 1.15;
  if (hadSynergyBonus) multiplier *= 1.15;
  if (hadAudienceDilution) multiplier *= 0.8;
  if (isViral) {
    multiplier *= state.creator.activeDevelopmentCardIds.includes('card_drama_lord') ? 3.8 : 2.5;
  }

  const baseViews =
    380 +
    state.creator.channel.subscribersByPlatform[draft.platform] * 1.45 +
    state.creator.channel.coreFans * 3.2 +
    qualityScore * qualityScore * 1.35;
  const views = Math.max(120, Math.round(baseViews * multiplier));
  const subRate = draft.platform === 'tiktok' ? 0.048 : 0.026;
  const newSubscribers = Math.max(8, Math.round(views * subRate * (qualityScore / 65)));

  const coreFanFactor =
    (draft.talentId === 'storytelling' ? 0.26 : 0.16) +
    (grade === 'S' || grade === 'SS' ? 0.1 : grade === 'A' ? 0.05 : 0) +
    (state.creator.relationships.partner_collab >= 60 ? 0.05 : 0);
  const newCoreFans = Math.max(2, Math.round(newSubscribers * coreFanFactor));

  const nextPlatformSubs =
    state.creator.channel.subscribersByPlatform[draft.platform] + newSubscribers;
  const isMonetizedNow = nextPlatformSubs >= platform.monetizationThreshold;
  const adRevenue = isMonetizedNow
    ? Math.round((views / 1000) * platform.baseRpm * niche.rpmMultiplier)
    : 0;

  let bookingPayout = 0;
  let hadBookingBacklash = false;
  let repDelta = qualityScore >= 75 ? 2 : 0;
  let extraBacklashStress = 0;
  let nextRng = rng1.nextState;
  let remainingBookings = state.acceptedBookingOffers;

  if (draft.bookingOfferId && editBreakdown.bookingPlaced) {
    const offer = state.acceptedBookingOffers.find((b) => b.id === draft.bookingOfferId);
    if (offer) {
      bookingPayout =
        offer.riskTier === 'clean' &&
        state.creator.activeDevelopmentCardIds.includes('card_clean_sponsor_magnet')
          ? Math.round(offer.payout * 1.25)
          : offer.payout;
      remainingBookings = state.acceptedBookingOffers.filter((b) => b.id !== offer.id);
      if (offer.riskTier === 'risky') {
        const rng2 = nextSeed(nextRng);
        nextRng = rng2.nextState;
        if (rng2.float < offer.backlashChance) {
          hadBookingBacklash = true;
          repDelta += offer.reputationDeltaOnBacklash;
          extraBacklashStress = offer.stressDeltaOnBacklash;
        } else {
          repDelta += offer.reputationDeltaOnSafe;
        }
      } else {
        repDelta += offer.reputationDeltaOnSafe;
      }
    }
  }

  const totalClipRevenue = adRevenue + bookingPayout;
  const energyDelta = -Math.round(niche.baseEnergyCost * (draft.scope === 'ambitious' ? 1.35 : 1));
  const healthDelta = -niche.baseHealthCost;
  const rawStress =
    niche.baseStressCost +
    (draft.talentId === 'cozy_chill' ? -4 : 0) +
    extraBacklashStress;
  const stressMultiplier = state.creator.activeDevelopmentCardIds.includes('card_work_life_balance')
    ? state.creator.passiveModifiers.stressGainMultiplier * 0.75
    : state.creator.passiveModifiers.stressGainMultiplier;
  const stressDelta =
    rawStress > 0 ? Math.round(rawStress * stressMultiplier) : rawStress;

  const primaryGain = draft.scope === 'ambitious' ? 11 : 7;
  const masteryGain: Partial<Record<NicheId, number>> = {
    [draft.primaryNiche]: primaryGain,
    ...(draft.secondaryNiche ? { [draft.secondaryNiche]: 4 } : {}),
  };

  const result: ContentPerformanceResult = {
    id: `clip-${state.currentMonth}-${state.recentContent.length + 1}`,
    month: state.currentMonth,
    platform: draft.platform,
    primaryNiche: draft.primaryNiche,
    secondaryNiche: draft.secondaryNiche,
    talentId: draft.talentId,
    supplyTier: draft.supplyTier,
    scope: draft.scope,
    supplyCost,
    qualityScore,
    grade,
    editGridFillRatio: editBreakdown.fillRatio,
    views,
    newSubscribers,
    newCoreFans,
    adRevenue,
    bookingPayout,
    revenue: totalClipRevenue,
    isViral,
    hadTalentMatch,
    hadTrendMatch,
    hadSynergyBonus,
    hadAudienceDilution,
    hadBookingBacklash,
    energyDelta,
    healthDelta,
    stressDelta,
    masteryGain,
  };

  const nextSubsByPlatform = {
    ...state.creator.channel.subscribersByPlatform,
    [draft.platform]: nextPlatformSubs,
  };
  const nextTotalSubs = nextSubsByPlatform.tiktok + nextSubsByPlatform.youtube;
  const nextMonetized = {
    ...state.creator.channel.monetizedPlatforms,
    [draft.platform]:
      state.creator.channel.monetizedPlatforms[draft.platform] || isMonetizedNow,
  };

  const nextHealth = clamp(state.creator.vitals.health + healthDelta, 0, 100);
  const nextStress = clamp(state.creator.vitals.stress + stressDelta, 0, 100);
  const nextEnergy = clamp(state.creator.vitals.energy + energyDelta, 0, 100);
  const nextCash = state.creator.finances.cash - supplyCost + totalClipRevenue;

  const nextMastery = { ...state.creator.nicheMastery };
  nextMastery[draft.primaryNiche] = clamp(
    (nextMastery[draft.primaryNiche] ?? 0) + primaryGain,
    0,
    100,
  );
  if (draft.secondaryNiche) {
    nextMastery[draft.secondaryNiche] = clamp(
      (nextMastery[draft.secondaryNiche] ?? 0) + 4,
      0,
      100,
    );
  }

  const viralTag = isViral ? ' 🔥 NỔ VIRAL!' : '';
  const backlashTag = hadBookingBacklash ? ' ⚠️ Bị bóc phốt QC!' : '';
  const msg = `Đăng clip ${niche.name} (${platform.name}) đạt hạng ${grade} (${qualityScore}đ): +${views.toLocaleString('vi-VN')} view, +${newSubscribers.toLocaleString('vi-VN')} sub, thu +$${totalClipRevenue}${viralTag}${backlashTag}`;

  let nextState: RunState = {
    ...state,
    rngState: nextRng,
    activeProduction: null,
    acceptedBookingOffers: remainingBookings,
    recentContent: [result, ...state.recentContent].slice(0, 12),
    logs: appendLog(state.logs, state.currentMonth, 'content', msg),
    creator: {
      ...state.creator,
      vitals: {
        energy: nextEnergy,
        health: nextHealth,
        stress: nextStress,
      },
      finances: {
        ...state.creator.finances,
        cash: nextCash,
        totalRevenue: state.creator.finances.totalRevenue + totalClipRevenue,
      },
      nicheMastery: nextMastery,
      channel: {
        ...state.creator.channel,
        subscribersByPlatform: nextSubsByPlatform,
        monetizedPlatforms: nextMonetized,
        totalSubscribers: nextTotalSubs,
        peakSubscribers: Math.max(state.creator.channel.peakSubscribers, nextTotalSubs),
        coreFans: state.creator.channel.coreFans + newCoreFans,
        totalViews: state.creator.channel.totalViews + views,
        algorithmTrust: clamp(
          state.creator.channel.algorithmTrust + (qualityScore >= 70 ? 3 : -1),
          0,
          100,
        ),
        brandReputation: clamp(state.creator.channel.brandReputation + repDelta, 0, 100),
        evergreenBacklogPower:
          state.creator.channel.evergreenBacklogPower +
          (draft.platform === 'youtube' ? Math.round(qualityScore * 0.12) : 1),
      },
    },
  };

  if (nextStress >= 100 || nextHealth <= 0) {
    const endReason: RunEndReason = nextStress >= 100 ? 'burnout' : 'health_collapse';
    const summary = buildRunSummary(nextState, endReason);
    nextState = {
      ...nextState,
      isEnded: true,
      summary,
      logs: appendLog(
        nextState.logs,
        nextState.currentMonth,
        'system',
        endReason === 'burnout'
          ? 'Áp lực Stress chạm ngưỡng 100 — Bạn rơi vào trạng thái Burnout!'
          : 'Sức khỏe suy kiệt về 0 — Bạn buộc phải dừng sự nghiệp để điều trị.',
      ),
    };
    return {
      ok: true,
      state: nextState,
      report: {
        actionType: 'FINISH_PRODUCTION',
        month: state.currentMonth,
        summaryText: msg,
        contentResult: result,
        runEndedSummary: summary,
      },
    };
  }

  return {
    ok: true,
    state: nextState,
    report: {
      actionType: 'FINISH_PRODUCTION',
      month: state.currentMonth,
      summaryText: msg,
      contentResult: result,
    },
  };
}

export function dispatchActionMockFallback(state: RunState, action: GameAction): ActionResult {
  if (state.isEnded) {
    return {
      ok: false,
      errorCode: 'RUN_ALREADY_ENDED',
      message: 'Kiếp sự nghiệp này đã khép lại.',
      state,
    };
  }

  switch (action.type) {
    case 'PRODUCE_CONTENT_AUTO': {
      const apCost = action.payload.scope === 'ambitious' ? 2 : 1;
      if (state.actionPointsRemaining < apCost) {
        return {
          ok: false,
          errorCode: 'INSUFFICIENT_AP',
          message: `Cần ${apCost} AP để sản xuất clip này.`,
          state,
        };
      }
      if (!state.unlockedNiches.includes(action.payload.primaryNiche)) {
        return {
          ok: false,
          errorCode: 'NICHE_LOCKED',
          message: 'Ngành nội dung này chưa được mở khóa.',
          state,
        };
      }
      const gridSize = getEditGridSize(
        state.creator.equipment.computer,
        state.creator.skills.editing,
      );
      const tray = buildEditTrayFromFilming(state, action.payload, 72, gridSize);
      const packed = autoPackGrid({ size: gridSize, tray, placed: [] });
      const breakdown = scoreEditGridMock(packed);
      const afterApState: RunState = {
        ...state,
        actionPointsRemaining: state.actionPointsRemaining - apCost,
      };
      return evaluateClipAndApply(afterApState, action.payload, 72, breakdown);
    }

    case 'START_PRODUCTION': {
      const apCost = action.payload.scope === 'ambitious' ? 2 : 1;
      if (state.actionPointsRemaining < apCost) {
        return {
          ok: false,
          errorCode: 'INSUFFICIENT_AP',
          message: `Cần ${apCost} AP để bắt đầu quay clip.`,
          state,
        };
      }
      if (state.activeProduction) {
        return {
          ok: false,
          errorCode: 'PRODUCTION_IN_PROGRESS',
          message: 'Đang có một phiên quay dựng chưa hoàn tất.',
          state,
        };
      }
      const { nextRng, challenge } = buildFilmingChallenge(state);
      const nextState: RunState = {
        ...state,
        rngState: nextRng,
        actionPointsRemaining: state.actionPointsRemaining - apCost,
        activeProduction: {
          sessionId: `prod-${state.currentMonth}-${Date.now()}`,
          draft: action.payload,
          phase: 'filming',
          filmingChallenge: challenge,
          filmingScore: null,
          editGrid: null,
        },
      };
      return {
        ok: true,
        state: nextState,
        report: {
          actionType: action.type,
          month: state.currentMonth,
          summaryText: 'Đã bấm máy bắt đầu Pha Quay!',
        },
      };
    }

    case 'SUBMIT_FILMING': {
      const active = state.activeProduction;
      if (!active || active.phase !== 'filming') {
        return {
          ok: false,
          errorCode: 'INVALID_PRODUCTION_PHASE',
          message: 'Không ở trong Pha Quay.',
          state,
        };
      }

      let filmingScore = 65;
      let extraEnergy = 0;
      let extraStress = 0;

      if (
        action.payload.kind === 'timing_bar' &&
        active.filmingChallenge.kind === 'timing_bar'
      ) {
        const pos = clamp(action.payload.hitPosition, 0, 1);
        const ch = active.filmingChallenge;
        if (pos >= ch.goldSpotStart && pos <= ch.goldSpotEnd) {
          filmingScore = 96;
        } else if (pos >= ch.sweetSpotStart && pos <= ch.sweetSpotEnd) {
          filmingScore = 78;
        } else {
          const dist = Math.min(
            Math.abs(pos - ch.sweetSpotStart),
            Math.abs(pos - ch.sweetSpotEnd),
          );
          filmingScore = clamp(Math.round(62 - dist * 95), 32, 62);
        }
      } else if (
        action.payload.kind === 'studio_incident' &&
        active.filmingChallenge.kind === 'studio_incident'
      ) {
        const chosenOptionId = action.payload.optionId;
        const opt = active.filmingChallenge.options.find(
          (o) => o.id === chosenOptionId,
        );
        filmingScore = clamp(66 + (opt?.scoreBonus ?? 12), 40, 96);
        extraEnergy = opt?.energyDelta ?? 0;
        extraStress = opt?.stressDelta ?? 0;
      }

      const gridSize = getEditGridSize(
        state.creator.equipment.computer,
        state.creator.skills.editing,
      );
      const tray = buildEditTrayFromFilming(state, active.draft, filmingScore, gridSize);

      const nextState: RunState = {
        ...state,
        creator: {
          ...state.creator,
          vitals: {
            ...state.creator.vitals,
            energy: clamp(state.creator.vitals.energy + extraEnergy, 0, 100),
            stress: clamp(state.creator.vitals.stress + extraStress, 0, 100),
          },
        },
        activeProduction: {
          ...active,
          phase: 'editing',
          filmingScore,
          editGrid: {
            size: gridSize,
            tray,
            placed: [],
          },
        },
      };

      return {
        ok: true,
        state: nextState,
        report: {
          actionType: action.type,
          month: state.currentMonth,
          summaryText: `Pha Quay đạt ${filmingScore}/100 điểm! Chuyển sang Bảng Edit ${gridSize}×${gridSize}.`,
        },
      };
    }

    case 'PLACE_EDIT_BLOCK': {
      const active = state.activeProduction;
      if (!active || active.phase !== 'editing' || !active.editGrid) {
        return {
          ok: false,
          errorCode: 'INVALID_PRODUCTION_PHASE',
          message: 'Không ở trong Pha Edit Xếp Gạch.',
          state,
        };
      }
      const block = active.editGrid.tray.find((b) => b.id === action.payload.blockId);
      if (!block || !canPlaceBlockOnGrid(active.editGrid, block, action.payload.origin)) {
        return {
          ok: false,
          errorCode: 'INVALID_BLOCK_PLACEMENT',
          message: 'Vị trí đặt khối không vừa hoặc bị đè lên khối khác.',
          state,
        };
      }
      const nextGrid: EditGridState = {
        ...active.editGrid,
        tray: active.editGrid.tray.filter((b) => b.id !== block.id),
        placed: [...active.editGrid.placed, { block, origin: action.payload.origin }],
      };
      return {
        ok: true,
        state: {
          ...state,
          activeProduction: { ...active, editGrid: nextGrid },
        },
        report: {
          actionType: action.type,
          month: state.currentMonth,
          summaryText: `Đã đặt "${block.label}" vào bảng Edit.`,
        },
      };
    }

    case 'REMOVE_EDIT_BLOCK': {
      const active = state.activeProduction;
      if (!active || active.phase !== 'editing' || !active.editGrid) {
        return {
          ok: false,
          errorCode: 'INVALID_PRODUCTION_PHASE',
          message: 'Không ở trong Pha Edit Xếp Gạch.',
          state,
        };
      }
      const found = active.editGrid.placed.find((p) => p.block.id === action.payload.blockId);
      if (!found) {
        return {
          ok: false,
          errorCode: 'INVALID_PAYLOAD',
          message: 'Không tìm thấy khối cần nhấc ra.',
          state,
        };
      }
      const nextGrid: EditGridState = {
        ...active.editGrid,
        tray: [...active.editGrid.tray, found.block],
        placed: active.editGrid.placed.filter((p) => p.block.id !== action.payload.blockId),
      };
      return {
        ok: true,
        state: {
          ...state,
          activeProduction: { ...active, editGrid: nextGrid },
        },
        report: {
          actionType: action.type,
          month: state.currentMonth,
          summaryText: `Đã nhấc "${found.block.label}" về khay chờ.`,
        },
      };
    }

    case 'ROTATE_TRAY_BLOCK': {
      const active = state.activeProduction;
      if (!active || active.phase !== 'editing' || !active.editGrid) {
        return {
          ok: false,
          errorCode: 'INVALID_PRODUCTION_PHASE',
          message: 'Không ở trong Pha Edit Xếp Gạch.',
          state,
        };
      }
      const nextTray = active.editGrid.tray.map((b) => {
        if (b.id !== action.payload.blockId) return b;
        const nextRotation = (((b.rotation + 90) % 360) as BlockRotation);
        return {
          ...b,
          shape: rotateShape90(b.shape),
          rotation: nextRotation,
        };
      });
      return {
        ok: true,
        state: {
          ...state,
          activeProduction: {
            ...active,
            editGrid: { ...active.editGrid, tray: nextTray },
          },
        },
        report: {
          actionType: action.type,
          month: state.currentMonth,
          summaryText: 'Đã xoay khối 90°.',
        },
      };
    }

    case 'AUTO_PACK_EDIT_GRID': {
      const active = state.activeProduction;
      if (!active || active.phase !== 'editing' || !active.editGrid) {
        return {
          ok: false,
          errorCode: 'INVALID_PRODUCTION_PHASE',
          message: 'Không ở trong Pha Edit Xếp Gạch.',
          state,
        };
      }
      const packed = autoPackGrid(active.editGrid);
      return {
        ok: true,
        state: {
          ...state,
          activeProduction: { ...active, editGrid: packed },
        },
        report: {
          actionType: action.type,
          month: state.currentMonth,
          summaryText: 'Đã tự động xếp tối ưu các khối vào bảng Edit!',
        },
      };
    }

    case 'FINISH_PRODUCTION': {
      const active = state.activeProduction;
      if (!active || active.phase !== 'editing' || !active.editGrid) {
        return {
          ok: false,
          errorCode: 'INVALID_PRODUCTION_PHASE',
          message: 'Chưa sẵn sàng xuất video.',
          state,
        };
      }
      const breakdown = scoreEditGridMock(active.editGrid);
      return evaluateClipAndApply(state, active.draft, active.filmingScore ?? 70, breakdown);
    }

    case 'TAKE_COURSE': {
      const course = MOCK_CATALOG.courses.find((c) => c.id === action.payload.courseId);
      if (!course) {
        return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Khóa học không tồn tại.', state };
      }
      if (state.actionPointsRemaining < course.apCost) {
        return { ok: false, errorCode: 'INSUFFICIENT_AP', message: 'Không đủ AP trong tháng này.', state };
      }
      if (state.creator.skills[course.targetSkill] < course.minSkillRequired) {
        return {
          ok: false,
          errorCode: 'SKILL_REQUIREMENT_NOT_MET',
          message: `Cần đạt ít nhất ${course.minSkillRequired} điểm kỹ năng nền tảng.`,
          state,
        };
      }
      const finalCost = Math.round(course.cost * state.creator.passiveModifiers.courseCostMultiplier);
      if (state.creator.finances.cash - finalCost < -state.creator.finances.debtLimit) {
        return { ok: false, errorCode: 'INSUFFICIENT_FUNDS', message: 'Không đủ tiền học phí.', state };
      }
      const expMult =
        state.creator.passiveModifiers.courseExpMultiplier *
        (state.creator.activeDevelopmentCardIds.includes('card_fast_study') ? 1.35 : 1);
      const gain = Math.round(course.skillGain * expMult);
      const nextSkillVal = clamp(state.creator.skills[course.targetSkill] + gain, 0, 100);
      const msg = `Hoàn thành khóa "${course.name}" (-$${finalCost}): +${gain} điểm kỹ năng!`;

      const nextState: RunState = {
        ...state,
        actionPointsRemaining: state.actionPointsRemaining - course.apCost,
        logs: appendLog(state.logs, state.currentMonth, 'upgrade', msg),
        creator: {
          ...state.creator,
          finances: {
            ...state.creator.finances,
            cash: state.creator.finances.cash - finalCost,
          },
          vitals: {
            ...state.creator.vitals,
            energy: clamp(state.creator.vitals.energy - course.energyCost, 0, 100),
            stress: clamp(state.creator.vitals.stress + course.stressDelta, 0, 100),
          },
          skills: {
            ...state.creator.skills,
            [course.targetSkill]: nextSkillVal,
          },
        },
      };
      return {
        ok: true,
        state: nextState,
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'BUY_EQUIPMENT': {
      const currentTier = state.creator.equipment[action.payload.slot];
      if (action.payload.targetTier !== currentTier + 1) {
        return {
          ok: false,
          errorCode: 'INVALID_UPGRADE_STEP',
          message: 'Cần nâng cấp tuần tự từng bậc thiết bị.',
          state,
        };
      }
      const item = MOCK_CATALOG.equipment.find(
        (e) => e.slot === action.payload.slot && e.tier === action.payload.targetTier,
      );
      if (!item) {
        return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Không tìm thấy thiết bị.', state };
      }
      const discount = state.creator.activeDevelopmentCardIds.includes('card_sale_hunter') ? 0.8 : 1;
      const cost = Math.round(item.cost * discount);
      if (state.creator.finances.cash < cost) {
        return {
          ok: false,
          errorCode: 'INSUFFICIENT_FUNDS',
          message: `Cần $${cost} tiền mặt để sắm ${item.name}.`,
          state,
        };
      }
      const msg = `Sắm mới "${item.name}" (Tier ${item.tier}) với giá $${cost}!`;
      return {
        ok: true,
        state: {
          ...state,
          logs: appendLog(state.logs, state.currentMonth, 'upgrade', msg),
          creator: {
            ...state.creator,
            finances: {
              ...state.creator.finances,
              cash: state.creator.finances.cash - cost,
            },
            equipment: {
              ...state.creator.equipment,
              [action.payload.slot]: action.payload.targetTier,
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'UPGRADE_ENVIRONMENT': {
      if (action.payload.targetTier !== state.creator.environmentTier + 1) {
        return {
          ok: false,
          errorCode: 'INVALID_UPGRADE_STEP',
          message: 'Cần chuyển lên cấp phòng kế tiếp theo thứ tự.',
          state,
        };
      }
      const env = MOCK_CATALOG.environments.find((e) => e.tier === action.payload.targetTier);
      if (!env) {
        return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Không tìm thấy không gian này.', state };
      }
      if (state.creator.finances.cash < env.upgradeCost) {
        return {
          ok: false,
          errorCode: 'INSUFFICIENT_FUNDS',
          message: `Cần $${env.upgradeCost} để chuyển sang ${env.name}.`,
          state,
        };
      }
      const msg = `Chuyển sang không gian mới: "${env.name}"! Trần chất lượng nâng lên ${env.qualityCap}.`;
      return {
        ok: true,
        state: {
          ...state,
          logs: appendLog(state.logs, state.currentMonth, 'upgrade', msg),
          creator: {
            ...state.creator,
            environmentTier: env.tier,
            finances: {
              ...state.creator.finances,
              cash: state.creator.finances.cash - env.upgradeCost,
              monthlyUpkeep: env.monthlyUpkeep,
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'SOCIALIZE': {
      const act = MOCK_CATALOG.socialActions.find(
        (s) => s.relationship === action.payload.relationship,
      );
      if (!act) {
        return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Hoạt động không hợp lệ.', state };
      }
      if (state.actionPointsRemaining < act.apCost) {
        return { ok: false, errorCode: 'INSUFFICIENT_AP', message: 'Hết AP để đi giao lưu tháng này.', state };
      }
      const nextVal = clamp(
        state.creator.relationships[act.relationship] + act.relationshipGain,
        0,
        100,
      );
      const msg = `${act.label}: +${act.relationshipGain} tình cảm, ${act.stressDelta} Stress.`;
      return {
        ok: true,
        state: {
          ...state,
          actionPointsRemaining: state.actionPointsRemaining - act.apCost,
          logs: appendLog(state.logs, state.currentMonth, 'life', msg),
          creator: {
            ...state.creator,
            finances: {
              ...state.creator.finances,
              cash: state.creator.finances.cash - act.cashCost,
            },
            vitals: {
              ...state.creator.vitals,
              energy: clamp(state.creator.vitals.energy + act.energyDelta, 0, 100),
              stress: clamp(state.creator.vitals.stress + act.stressDelta, 0, 100),
            },
            relationships: {
              ...state.creator.relationships,
              [act.relationship]: nextVal,
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'BORROW_FROM_FAMILY': {
      if (state.creator.relationships.family < 70) {
        return {
          ok: false,
          errorCode: 'FAMILY_RELATIONSHIP_TOO_LOW',
          message: 'Cần quan hệ Gia đình >= 70 để mượn vốn khẩn cấp.',
          state,
        };
      }
      const loanAmount = 350;
      const msg = `Gia đình tin tưởng hỗ trợ khẩn cấp +$${loanAmount} vượt qua giai đoạn khó khăn!`;
      return {
        ok: true,
        state: {
          ...state,
          logs: appendLog(state.logs, state.currentMonth, 'finance', msg),
          creator: {
            ...state.creator,
            finances: {
              ...state.creator.finances,
              cash: state.creator.finances.cash + loanAmount,
              familyLoansUsed: state.creator.finances.familyLoansUsed + 1,
            },
            relationships: {
              ...state.creator.relationships,
              family: clamp(state.creator.relationships.family - 15, 0, 100),
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'QUIT_DAY_JOB': {
      if (state.creator.employmentStatus === 'full_time_creator') {
        return {
          ok: false,
          errorCode: 'ALREADY_FULL_TIME',
          message: 'Bạn đã là Creator Full-time rồi.',
          state,
        };
      }
      const msg =
        'Quyết định bước ngoặt: Chuyển sang làm Content Creator Full-time (trọn vẹn 3 AP/tháng)!';
      return {
        ok: true,
        state: {
          ...state,
          logs: appendLog(state.logs, state.currentMonth, 'life', msg),
          creator: {
            ...state.creator,
            employmentStatus: 'full_time_creator',
            finances: {
              ...state.creator.finances,
              monthlySalary: 0,
            },
            passiveModifiers: {
              ...state.creator.passiveModifiers,
              courseCostMultiplier: 1,
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'REST': {
      if (state.actionPointsRemaining < 1) {
        return { ok: false, errorCode: 'INSUFFICIENT_AP', message: 'Cần 1 AP để nghỉ ngơi.', state };
      }
      const isWellness = action.payload.option === 'wellness_day';
      const cost = isWellness ? 85 : 0;
      if (isWellness && state.creator.finances.cash < cost) {
        return {
          ok: false,
          errorCode: 'INSUFFICIENT_FUNDS',
          message: 'Cần $85 cho gói Chăm sóc sức khỏe chuyên sâu.',
          state,
        };
      }
      const energyGain = isWellness ? 48 : 34;
      const healthGain = isWellness ? 22 : 10;
      const stressRelief = isWellness ? 28 : 16;
      const msg = isWellness
        ? 'Đi spa & khám sức khỏe tổng quát (-$85): Hồi phục mạnh Thể chất & Tinh thần!'
        : 'Ngủ bù & dọn dẹp phòng ốc: Hồi +34 Energy, +10 Health, giảm -16 Stress.';
      return {
        ok: true,
        state: {
          ...state,
          actionPointsRemaining: state.actionPointsRemaining - 1,
          logs: appendLog(state.logs, state.currentMonth, 'life', msg),
          creator: {
            ...state.creator,
            finances: {
              ...state.creator.finances,
              cash: state.creator.finances.cash - cost,
            },
            vitals: {
              energy: clamp(state.creator.vitals.energy + energyGain, 0, 100),
              health: clamp(state.creator.vitals.health + healthGain, 0, 100),
              stress: clamp(state.creator.vitals.stress - stressRelief, 0, 100),
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'SIDE_GIG': {
      if (state.actionPointsRemaining < 1) {
        return { ok: false, errorCode: 'INSUFFICIENT_AP', message: 'Cần 1 AP để nhận việc làm thêm.', state };
      }
      const pay = 160 + Math.round(state.creator.skills.editing * 1.4);
      const msg = `Nhận dựng clip dạo Part-time kiếm gấp +$${pay} (-16 Energy, +9 Stress).`;
      return {
        ok: true,
        state: {
          ...state,
          actionPointsRemaining: state.actionPointsRemaining - 1,
          logs: appendLog(state.logs, state.currentMonth, 'finance', msg),
          creator: {
            ...state.creator,
            finances: {
              ...state.creator.finances,
              cash: state.creator.finances.cash + pay,
            },
            vitals: {
              ...state.creator.vitals,
              energy: clamp(state.creator.vitals.energy - 16, 0, 100),
              stress: clamp(state.creator.vitals.stress + 9, 0, 100),
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'RESPOND_BOOKING': {
      const offer = state.pendingBookingOffer;
      if (!offer) {
        return { ok: false, errorCode: 'NO_PENDING_BOOKING', message: 'Không có đề nghị Booking.', state };
      }
      const accepted = action.payload.accept;
      const msg = accepted
        ? `Đã nhận hợp đồng Booking "${offer.sponsorName}" ($${offer.payout}) — nhớ gắn vào clip trước Tháng ${offer.expiresAtMonth}!`
        : `Đã từ chối lời mời quảng cáo từ "${offer.sponsorName}".`;
      return {
        ok: true,
        state: {
          ...state,
          pendingBookingOffer: null,
          acceptedBookingOffers: accepted
            ? [...state.acceptedBookingOffers, offer]
            : state.acceptedBookingOffers,
          logs: appendLog(state.logs, state.currentMonth, 'finance', msg),
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'PICK_DEVELOPMENT_CARD': {
      const draft = state.pendingDevelopmentDraft;
      if (!draft) {
        return { ok: false, errorCode: 'NO_PENDING_DRAFT', message: 'Không có lượt rút thẻ.', state };
      }
      const chosen = draft.choices.find((c) => c.id === action.payload.cardId);
      if (!chosen) {
        return { ok: false, errorCode: 'INVALID_PAYLOAD', message: 'Thẻ không hợp lệ.', state };
      }
      const msg = `Rút Thẻ Phát Triển mới: [${chosen.name}] — ${chosen.description}`;
      return {
        ok: true,
        state: {
          ...state,
          pendingDevelopmentDraft: null,
          logs: appendLog(state.logs, state.currentMonth, 'upgrade', msg),
          creator: {
            ...state.creator,
            activeDevelopmentCardIds: [...state.creator.activeDevelopmentCardIds, chosen.id],
            finances: {
              ...state.creator.finances,
              monthlyUpkeep:
                chosen.id === 'card_cozy_routine'
                  ? Math.max(100, state.creator.finances.monthlyUpkeep - 40)
                  : state.creator.finances.monthlyUpkeep,
            },
            passiveModifiers: {
              ...state.creator.passiveModifiers,
              ignoreAudienceDilution:
                state.creator.passiveModifiers.ignoreAudienceDilution ||
                chosen.id === 'card_multitask_master',
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'RESOLVE_EVENT': {
      const ev = state.pendingEvent;
      if (!ev) {
        return { ok: false, errorCode: 'NO_PENDING_EVENT', message: 'Không có sự kiện chờ xử lý.', state };
      }
      const choice = ev.choices.find((c) => c.id === action.payload.choiceId);
      if (!choice) {
        return { ok: false, errorCode: 'INVALID_EVENT_CHOICE', message: 'Lựa chọn không hợp lệ.', state };
      }
      const eff = choice.effect;
      const subDelta = eff.subscribersDelta ?? 0;
      const nextYtSubs = Math.max(
        0,
        state.creator.channel.subscribersByPlatform.youtube + Math.round(subDelta * 0.4),
      );
      const nextTtSubs = Math.max(
        0,
        state.creator.channel.subscribersByPlatform.tiktok + Math.round(subDelta * 0.6),
      );
      const nextTotalSubs = nextYtSubs + nextTtSubs;
      const msg = `Sự kiện "${ev.title}": Chọn "${choice.label}".`;

      return {
        ok: true,
        state: {
          ...state,
          pendingEvent: null,
          logs: appendLog(state.logs, state.currentMonth, 'event', msg),
          creator: {
            ...state.creator,
            finances: {
              ...state.creator.finances,
              cash: state.creator.finances.cash + (eff.cashDelta ?? 0),
            },
            vitals: {
              energy: clamp(state.creator.vitals.energy + (eff.energyDelta ?? 0), 0, 100),
              health: clamp(state.creator.vitals.health + (eff.healthDelta ?? 0), 0, 100),
              stress: clamp(state.creator.vitals.stress + (eff.stressDelta ?? 0), 0, 100),
            },
            relationships: {
              family: clamp(
                state.creator.relationships.family + (eff.relationshipDeltas?.family ?? 0),
                0,
                100,
              ),
              friends: clamp(
                state.creator.relationships.friends + (eff.relationshipDeltas?.friends ?? 0),
                0,
                100,
              ),
              partner_collab: clamp(
                state.creator.relationships.partner_collab +
                  (eff.relationshipDeltas?.partner_collab ?? 0),
                0,
                100,
              ),
            },
            channel: {
              ...state.creator.channel,
              subscribersByPlatform: { tiktok: nextTtSubs, youtube: nextYtSubs },
              totalSubscribers: nextTotalSubs,
              peakSubscribers: Math.max(state.creator.channel.peakSubscribers, nextTotalSubs),
              coreFans: Math.max(0, state.creator.channel.coreFans + (eff.coreFansDelta ?? 0)),
              algorithmTrust: clamp(
                state.creator.channel.algorithmTrust + (eff.algorithmTrustDelta ?? 0),
                0,
                100,
              ),
              brandReputation: clamp(
                state.creator.channel.brandReputation + (eff.brandReputationDelta ?? 0),
                0,
                100,
              ),
            },
          },
        },
        report: { actionType: action.type, month: state.currentMonth, summaryText: msg },
      };
    }

    case 'RETIRE_RUN': {
      if (state.currentMonth < MOCK_CATALOG.config.minRetireMonth) {
        return {
          ok: false,
          errorCode: 'RETIREMENT_TOO_EARLY',
          message: `Cần trụ vững ít nhất đến Tháng ${MOCK_CATALOG.config.minRetireMonth} ( hết Năm 1 ) mới có thể Giải nghệ & Truyền nghề.`,
          state,
        };
      }
      const summary = buildRunSummary(state, 'retired_early');
      const endedState: RunState = {
        ...state,
        isEnded: true,
        summary,
        logs: appendLog(
          state.logs,
          state.currentMonth,
          'system',
          `Bạn chọn Giải nghệ & Truyền nghề ở ${formatCareerDate(state.currentMonth).label}!`,
        ),
      };
      return {
        ok: true,
        state: endedState,
        report: {
          actionType: action.type,
          month: state.currentMonth,
          summaryText: 'Giải nghệ truyền nghề thành công!',
          runEndedSummary: summary,
        },
      };
    }

    case 'END_MONTH': {
      if (state.pendingEvent) {
        return {
          ok: false,
          errorCode: 'PENDING_EVENT_REQUIRED',
          message: 'Hãy xử lý Sự kiện đang diễn ra trước khi qua tháng.',
          state,
        };
      }
      if (state.pendingDevelopmentDraft) {
        return {
          ok: false,
          errorCode: 'PENDING_DRAFT_REQUIRED',
          message: 'Hãy chọn 1 Thẻ Phát Triển trước khi qua tháng.',
          state,
        };
      }

      const env =
        MOCK_CATALOG.environments.find((e) => e.tier === state.creator.environmentTier) ??
        MOCK_CATALOG.environments[0]!;
      const upkeep = state.creator.finances.monthlyUpkeep;
      const salary = state.creator.finances.monthlySalary;
      const studentAllowance =
        state.creator.employmentStatus === 'student' && state.creator.relationships.family >= 60
          ? 110
          : 0;
      const passiveIncome = state.creator.channel.monetizedPlatforms.youtube
        ? Math.round(
            state.creator.channel.evergreenBacklogPower *
              (state.creator.activeDevelopmentCardIds.includes('card_evergreen_library')
                ? 4.2
                : 3),
          )
        : 0;

      const netCash = state.creator.finances.cash + salary + studentAllowance + passiveIncome - upkeep;

      if (state.currentMonth >= MOCK_CATALOG.config.maxCareerMonths) {
        const tempEndState: RunState = {
          ...state,
          creator: {
            ...state.creator,
            finances: {
              ...state.creator.finances,
              cash: netCash,
              totalRevenue: state.creator.finances.totalRevenue + passiveIncome,
            },
          },
        };
        const summary = buildRunSummary(tempEndState, 'career_completed');
        const finalState: RunState = {
          ...tempEndState,
          isEnded: true,
          summary,
          logs: appendLog(
            state.logs,
            state.currentMonth,
            'system',
            'Chúc mừng! Bạn đã hoàn thành trọn vẹn 8 năm (96 tháng) sự nghiệp rực rỡ!',
          ),
        };
        return {
          ok: true,
          state: finalState,
          report: {
            actionType: action.type,
            month: state.currentMonth,
            summaryText: 'Hoàn thành 8 năm sự nghiệp vinh quang!',
            runEndedSummary: summary,
          },
        };
      }

      const nextMonth = state.currentMonth + 1;
      const graduatedNow =
        state.creator.employmentStatus === 'student' && nextMonth === 37;
      const nextEmployment = graduatedNow
        ? 'full_time_creator'
        : state.creator.employmentStatus;
      const reservedAp = nextEmployment === 'full_time_creator' ? 0 : 1;

      const jobStress =
        nextEmployment === 'office_worker'
          ? 6
          : nextEmployment === 'student'
            ? 2
            : 0;
      const familyStressRelief =
        state.creator.relationships.family >= 70
          ? 5
          : state.creator.relationships.family < 25
            ? -5
            : 0;
      const cardStressRelief = state.creator.activeDevelopmentCardIds.includes(
        'card_family_pillar',
      )
        ? 6
        : 0;
      const cardEnergyBonus = state.creator.activeDevelopmentCardIds.includes(
        'card_cozy_routine',
      )
        ? 12
        : 0;

      const nextEnergy = clamp(
        state.creator.vitals.energy + env.monthlyEnergyRecovery + cardEnergyBonus,
        0,
        100,
      );
      const nextStress = clamp(
        state.creator.vitals.stress +
          jobStress -
          env.monthlyStressRelief -
          familyStressRelief -
          cardStressRelief,
        0,
        100,
      );

      // Roll next trend
      const r1 = nextSeed(state.rngState);
      const unlockedList = state.unlockedNiches;
      const hotIdx = Math.floor(r1.float * unlockedList.length) % unlockedList.length;
      const hotNiche = unlockedList[hotIdx] ?? 'gaming';
      const r2 = nextSeed(r1.nextState);
      const satNiche =
        unlockedList[(hotIdx + 1) % unlockedList.length] ??
        (hotNiche === 'gaming' ? 'review' : 'gaming');
      const talentIdx = Math.floor(r2.float * MOCK_TALENTS.length) % MOCK_TALENTS.length;
      const favoredTalent = MOCK_TALENTS[talentIdx]?.id ?? 'comedy';

      const trendTopics: Record<NicheId, string> = {
        gaming: 'Giải đấu Indie & Thử thách Phá đảo Không Tưởng',
        mukbang: 'Review Món Ăn Đêm Hẻm Nhỏ Đang Gây Sốt',
        travel: 'Chuyến Đi Chữa Lành Ít Người Biết Cuối Tuần',
        review: 'So Kèo Đồ Công Nghệ Ngon-Bổ-Rẻ Đáng Tiền Nhất',
        cooking: 'Thực Đơn Cơm Nhà 50K Ấm Bụng Ngày Mưa',
        podcast: 'Tâm Sự Tuổi 20: Chọn Ổn Định Hay Đuổi Theo Đam Mê?',
        lifestyle: 'Cải Tạo Góc Phòng Trọ Ấm Cúng Tông Gỗ & Gạch',
        education: 'Quản Lý Tài Chính Cá Nhân Cho Người Trẻ Tự Lập',
      };

      // Annual development card draft (month 13, 25, 37, 49, 61, 73, 85)
      let pendingDevelopmentDraft = null;
      if ((nextMonth - 1) % 12 === 0) {
        const availableCards = MOCK_DEVELOPMENT_CARDS.filter(
          (c) => !state.creator.activeDevelopmentCardIds.includes(c.id),
        );
        const startIdx = Math.floor(r2.float * Math.max(1, availableCards.length));
        const picks = [0, 1, 2]
          .map((offset) => availableCards[(startIdx + offset) % Math.max(1, availableCards.length)])
          .filter((item): item is NonNullable<typeof item> => Boolean(item));
        if (picks.length > 0) {
          pendingDevelopmentDraft = {
            reason: `Cột mốc bước sang Năm ${Math.floor((nextMonth - 1) / 12) + 1}! Chọn 1 Thẻ Phát Triển định hình lối chơi:`,
            choices: picks,
          };
        }
      }

      // Random event or Booking offer
      const r3 = nextSeed(r2.nextState);
      let pendingEvent = null;
      let pendingBookingOffer: BookingOffer | null = state.pendingBookingOffer;

      if (!pendingDevelopmentDraft && r3.float < 0.34) {
        const evIdx = Math.floor(r3.float * 100) % MOCK_RANDOM_EVENTS.length;
        const ev = MOCK_RANDOM_EVENTS[evIdx];
        if (ev) {
          pendingEvent = {
            eventId: ev.id,
            title: ev.title,
            description: ev.description,
            choices: ev.choices,
          };
        }
      } else if (
        !pendingDevelopmentDraft &&
        !pendingBookingOffer &&
        state.creator.channel.totalSubscribers >= 250 &&
        r3.float >= 0.34 &&
        r3.float < 0.68
      ) {
        const bIdx = Math.floor(r3.float * 100) % MOCK_BOOKING_TEMPLATES.length;
        const tmpl = MOCK_BOOKING_TEMPLATES[bIdx] ?? MOCK_BOOKING_TEMPLATES[0]!;
        pendingBookingOffer = {
          ...tmpl,
          id: `book-${nextMonth}`,
          expiresAtMonth: nextMonth + 3,
        };
      }

      const monthSummary = `Sang ${formatCareerDate(nextMonth).label}: Thu lương/trợ cấp +$${salary + studentAllowance}, YouTube thụ động +$${passiveIncome}, chi sinh hoạt -$${upkeep}.${graduatedNow ? ' 🎓 Bạn đã tốt nghiệp Đại học sang Full-time (3 AP/tháng)!' : ''}`;

      let nextState: RunState = {
        ...state,
        rngState: r3.nextState,
        currentMonth: nextMonth,
        actionPointsRemaining: MOCK_CATALOG.config.actionPointsPerMonth - reservedAp,
        currentTrend: {
          month: nextMonth,
          topicTitle: trendTopics[hotNiche],
          hotNiche,
          hotMultiplier: 1.3,
          favoredTalent,
          saturatedNiche: satNiche,
          saturatedMultiplier: 0.85,
        },
        pendingDevelopmentDraft,
        pendingEvent,
        pendingBookingOffer,
        acceptedBookingOffers: state.acceptedBookingOffers.filter(
          (b) => b.expiresAtMonth >= nextMonth,
        ),
        logs: appendLog(state.logs, nextMonth, 'finance', monthSummary),
        creator: {
          ...state.creator,
          employmentStatus: nextEmployment,
          vitals: {
            ...state.creator.vitals,
            energy: nextEnergy,
            stress: nextStress,
          },
          finances: {
            ...state.creator.finances,
            cash: netCash,
            totalRevenue: state.creator.finances.totalRevenue + passiveIncome,
          },
          relationships: {
            family: state.creator.activeDevelopmentCardIds.includes('card_family_pillar')
              ? state.creator.relationships.family
              : clamp(state.creator.relationships.family - 2, 0, 100),
            friends: clamp(state.creator.relationships.friends - 2, 0, 100),
            partner_collab: clamp(state.creator.relationships.partner_collab - 2, 0, 100),
          },
        },
      };

      if (netCash < -state.creator.finances.debtLimit || nextStress >= 100) {
        const reason: RunEndReason =
          netCash < -state.creator.finances.debtLimit ? 'bankruptcy' : 'burnout';
        const summary = buildRunSummary(nextState, reason);
        nextState = {
          ...nextState,
          isEnded: true,
          summary,
          logs: appendLog(
            nextState.logs,
            nextMonth,
            'system',
            reason === 'bankruptcy'
              ? 'Nợ vượt quá hạn mức chịu đựng — Bạn buộc phải khép lại kiếp này vì Phá sản!'
              : 'Áp lực công việc & cuộc sống vượt mốc 100 — Bạn bị Burnout!',
          ),
        };
        return {
          ok: true,
          state: nextState,
          report: {
            actionType: action.type,
            month: nextMonth,
            summaryText: monthSummary,
            salaryEarned: salary + studentAllowance,
            passiveIncomeEarned: passiveIncome,
            upkeepPaid: upkeep,
            runEndedSummary: summary,
          },
        };
      }

      return {
        ok: true,
        state: nextState,
        report: {
          actionType: action.type,
          month: nextMonth,
          summaryText: monthSummary,
          salaryEarned: salary + studentAllowance,
          passiveIncomeEarned: passiveIncome,
          upkeepPaid: upkeep,
          triggeredEvent: pendingEvent ?? undefined,
          triggeredBooking: pendingBookingOffer ?? undefined,
          triggeredDevelopmentDraft: pendingDevelopmentDraft ?? undefined,
        },
      };
    }
  }
}

export function commitRunToMetaMock(metaState: MetaSaveState, endedRun: RunState): MetaSaveState {
  const summary = endedRun.summary ?? buildRunSummary(endedRun, 'retired_early');
  const alreadyRecorded = metaState.history.some(
    (h) => h.runNumber === summary.runNumber && h.seed === summary.seed,
  );
  if (alreadyRecorded) return metaState;
  const awarded = summary.legacyBreakdown.totalAwarded;
  return {
    ...metaState,
    totalRunsCompleted: metaState.totalRunsCompleted + 1,
    legacyPointsBalance: metaState.legacyPointsBalance + awarded,
    totalLegacyPointsEarned: metaState.totalLegacyPointsEarned + awarded,
    history: [summary, ...metaState.history].slice(0, 20),
  };
}

export function getMetaUpgradeCostMock(
  metaState: MetaSaveState,
  upgradeId: MetaUpgradeId,
): number {
  const def = MOCK_CATALOG.metaUpgrades.find((u) => u.id === upgradeId);
  if (!def) return 0;
  const level = metaState.upgrades[upgradeId] ?? 0;
  return def.baseCost + level * def.costIncrement;
}

export function purchaseMetaUpgradeMock(
  metaState: MetaSaveState,
  upgradeId: MetaUpgradeId,
): MetaPurchaseResult {
  const def = MOCK_CATALOG.metaUpgrades.find((u) => u.id === upgradeId);
  if (!def) {
    return {
      ok: false,
      metaState,
      errorCode: 'UNKNOWN_UPGRADE',
      message: 'Nâng cấp Di Sản không tồn tại.',
    };
  }
  const currentLevel = metaState.upgrades[upgradeId] ?? 0;
  if (currentLevel >= def.maxLevel) {
    return {
      ok: false,
      metaState,
      errorCode: 'MAX_LEVEL_REACHED',
      message: 'Nâng cấp này đã đạt cấp tối đa.',
    };
  }
  const cost = getMetaUpgradeCostMock(metaState, upgradeId);
  if (metaState.legacyPointsBalance < cost) {
    return {
      ok: false,
      metaState,
      errorCode: 'INSUFFICIENT_LEGACY_POINTS',
      message: `Cần ${cost} Điểm Di Sản để nâng cấp.`,
    };
  }
  return {
    ok: true,
    metaState: {
      ...metaState,
      legacyPointsBalance: metaState.legacyPointsBalance - cost,
      upgrades: {
        ...metaState.upgrades,
        [upgradeId]: currentLevel + 1,
      },
    },
  };
}
