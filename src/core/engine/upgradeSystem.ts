import type {
  ActionResult,
  CreatorState,
  EnvironmentTier,
  EquipmentSlot,
  EquipmentTier,
  RunState,
} from '@game-types/index';
import { CARD_IDS, CARD_TUNING } from '../data/cardsAndEvents';
import { getBackground } from '../data/lifeSim';
import { COURSES, ENVIRONMENTS, EQUIPMENT, EQUIPMENT_SLOTS } from '../data/upgrades';
import {
  adjustStressDelta,
  appendLog,
  clampStat,
  clampVitals,
  failResult,
  hasCard,
  okResult,
} from './stateHelpers';

export function getEffectiveCourseCost(creator: CreatorState, baseCost: number): number {
  return Math.max(0, Math.round(baseCost * creator.passiveModifiers.courseCostMultiplier));
}

export function getEffectiveEquipmentCost(creator: CreatorState, baseCost: number): number {
  const discountFactor = hasCard(creator, CARD_IDS.saleHunter)
    ? CARD_TUNING.saleHunterEquipmentFactor
    : 1;
  return Math.max(0, Math.round(baseCost * discountFactor));
}

export function performTakeCourse(state: RunState, courseId: string): ActionResult {
  const course = COURSES.find((c) => c.id === courseId);
  if (!course) {
    return failResult(state, 'INVALID_PAYLOAD', `Khóa học "${courseId}" không tồn tại.`);
  }

  const { creator } = state;
  const currentSkill = creator.skills[course.targetSkill];
  if (currentSkill < course.minSkillRequired) {
    return failResult(
      state,
      'SKILL_REQUIREMENT_NOT_MET',
      `Cần ${course.targetSkill} >= ${course.minSkillRequired} để học "${course.name}".`,
    );
  }
  if (state.actionPointsRemaining < course.apCost) {
    return failResult(state, 'INSUFFICIENT_AP', `Cần ${course.apCost} AP để tham gia khóa học.`);
  }

  const effectiveCost = getEffectiveCourseCost(creator, course.cost);
  if (creator.finances.cash < effectiveCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Không đủ tiền học phí (cần ${effectiveCost}, hiện có ${creator.finances.cash}).`,
    );
  }

  const effectiveGain = Math.max(
    1,
    Math.round(course.skillGain * creator.passiveModifiers.courseExpMultiplier),
  );
  const stressDelta =
    course.stressDelta > 0
      ? adjustStressDelta(creator, course.stressDelta)
      : course.stressDelta;

  const updatedCreator: CreatorState = {
    ...creator,
    vitals: clampVitals({
      energy: creator.vitals.energy - course.energyCost,
      health: creator.vitals.health,
      stress: creator.vitals.stress + stressDelta,
    }),
    finances: {
      ...creator.finances,
      cash: creator.finances.cash - effectiveCost,
    },
    skills: {
      ...creator.skills,
      [course.targetSkill]: clampStat(currentSkill + effectiveGain),
    },
  };

  const summaryText = `Hoàn thành "${course.name}": +${effectiveGain} ${course.targetSkill} (-${effectiveCost} tiền).`;
  const nextState = appendLog(
    {
      ...state,
      actionPointsRemaining: state.actionPointsRemaining - course.apCost,
      creator: updatedCreator,
    },
    'upgrade',
    summaryText,
  );

  return okResult(nextState, {
    actionType: 'TAKE_COURSE',
    month: state.currentMonth,
    summaryText,
  });
}

export function performBuyEquipment(
  state: RunState,
  slot: EquipmentSlot,
  targetTier: EquipmentTier,
): ActionResult {
  if (!EQUIPMENT_SLOTS.includes(slot)) {
    return failResult(state, 'INVALID_PAYLOAD', 'Loại thiết bị không hợp lệ.');
  }
  const currentTier = state.creator.equipment[slot];
  if (targetTier !== currentTier + 1) {
    return failResult(
      state,
      'INVALID_UPGRADE_STEP',
      `Thiết bị chỉ được nâng từng bậc một (hiện Tier ${currentTier} → cần mua Tier ${currentTier + 1}).`,
    );
  }

  const upgradeDef = EQUIPMENT.find((e) => e.slot === slot && e.tier === targetTier);
  if (!upgradeDef) {
    return failResult(state, 'INVALID_PAYLOAD', 'Không tìm thấy bậc thiết bị.');
  }

  const effectiveCost = getEffectiveEquipmentCost(state.creator, upgradeDef.cost);

  if (state.creator.finances.cash < effectiveCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Không đủ tiền mua "${upgradeDef.name}" (cần ${effectiveCost}).`,
    );
  }

  const updatedCreator: CreatorState = {
    ...state.creator,
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash - effectiveCost,
    },
    equipment: {
      ...state.creator.equipment,
      [slot]: targetTier,
    },
  };

  const summaryText = `Nâng cấp thiết bị: ${upgradeDef.name} (Tier ${targetTier}, -${effectiveCost} tiền).`;
  const nextState = appendLog({ ...state, creator: updatedCreator }, 'upgrade', summaryText);

  return okResult(nextState, {
    actionType: 'BUY_EQUIPMENT',
    month: state.currentMonth,
    summaryText,
  });
}

export function performUpgradeEnvironment(
  state: RunState,
  targetTier: EnvironmentTier,
): ActionResult {
  const currentTier = state.creator.environmentTier;
  if (targetTier !== currentTier + 1) {
    return failResult(
      state,
      'INVALID_UPGRADE_STEP',
      `Môi trường chỉ được nâng từng bậc một (hiện Tier ${currentTier} → cần nâng Tier ${currentTier + 1}).`,
    );
  }

  const envDef = ENVIRONMENTS.find((e) => e.tier === targetTier);
  if (!envDef) {
    return failResult(state, 'INVALID_PAYLOAD', 'Bậc môi trường không tồn tại.');
  }

  if (state.creator.finances.cash < envDef.upgradeCost) {
    return failResult(
      state,
      'INSUFFICIENT_FUNDS',
      `Không đủ tiền chuyển sang "${envDef.name}" (cần ${envDef.upgradeCost}).`,
    );
  }

  const studentUpkeepDelta =
    state.creator.employmentStatus === 'student'
      ? getBackground('student').monthlyUpkeepDelta
      : 0;
  const nextMonthlyUpkeep = Math.max(100, envDef.monthlyUpkeep + studentUpkeepDelta);

  const updatedCreator: CreatorState = {
    ...state.creator,
    environmentTier: targetTier,
    finances: {
      ...state.creator.finances,
      cash: state.creator.finances.cash - envDef.upgradeCost,
      monthlyUpkeep: nextMonthlyUpkeep,
    },
  };

  const summaryText = `Chuyển sang "${envDef.name}" (trần chất lượng ${envDef.qualityCap}, chi phí tháng ${nextMonthlyUpkeep}).`;
  const nextState = appendLog({ ...state, creator: updatedCreator }, 'upgrade', summaryText);

  return okResult(nextState, {
    actionType: 'UPGRADE_ENVIRONMENT',
    month: state.currentMonth,
    summaryText,
  });
}
