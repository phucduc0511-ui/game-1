import type {
  CourseDefinition,
  EnvironmentDefinition,
  EnvironmentTier,
  EquipmentSlot,
  EquipmentTier,
  EquipmentUpgradeDefinition,
  SupplyOption,
  SupplyTier,
} from '@game-types/index';

/** 8 skill courses: basic + pro for each of the 4 skills (GDD §4.3). */
export const COURSES: ReadonlyArray<CourseDefinition> = [
  {
    id: 'editing_basic',
    name: 'Edit cơ bản với CapCut',
    description: 'Cắt ghép, chèn chữ, nhạc nền — mở rộng bảng Edit nhanh hơn.',
    targetSkill: 'editing',
    cost: 150,
    apCost: 1,
    energyCost: 10,
    stressDelta: 3,
    skillGain: 10,
    minSkillRequired: 0,
  },
  {
    id: 'editing_pro',
    name: 'Hậu kỳ chuyên nghiệp (Premiere/DaVinci)',
    description: 'Chỉnh màu, motion graphics — mở khối Hậu kỳ cao cấp.',
    targetSkill: 'editing',
    cost: 450,
    apCost: 1,
    energyCost: 14,
    stressDelta: 5,
    skillGain: 18,
    minSkillRequired: 30,
  },
  {
    id: 'charisma_basic',
    name: 'Tự tin trước ống kính',
    description: 'Luyện giọng, biểu cảm, bớt run khi quay.',
    targetSkill: 'charisma',
    cost: 150,
    apCost: 1,
    energyCost: 10,
    stressDelta: 3,
    skillGain: 10,
    minSkillRequired: 0,
  },
  {
    id: 'charisma_pro',
    name: 'Dẫn dắt & Kể chuyện cuốn hút',
    description: 'Giữ chân người xem tới giây cuối.',
    targetSkill: 'charisma',
    cost: 450,
    apCost: 1,
    energyCost: 14,
    stressDelta: 5,
    skillGain: 18,
    minSkillRequired: 30,
  },
  {
    id: 'seo_basic',
    name: 'Hiểu thuật toán cơ bản',
    description: 'Tiêu đề, thumbnail, hashtag đúng chuẩn.',
    targetSkill: 'algorithmSeo',
    cost: 150,
    apCost: 1,
    energyCost: 8,
    stressDelta: 3,
    skillGain: 10,
    minSkillRequired: 0,
  },
  {
    id: 'seo_pro',
    name: 'Phân tích dữ liệu kênh',
    description: 'Đọc retention, A/B test thumbnail.',
    targetSkill: 'algorithmSeo',
    cost: 450,
    apCost: 1,
    energyCost: 12,
    stressDelta: 5,
    skillGain: 18,
    minSkillRequired: 30,
  },
  {
    id: 'resilience_basic',
    name: 'Thiền & Quản lý cảm xúc',
    description: 'Bình tĩnh hơn trước bình luận tiêu cực.',
    targetSkill: 'resilience',
    cost: 120,
    apCost: 1,
    energyCost: 5,
    stressDelta: -5,
    skillGain: 10,
    minSkillRequired: 0,
  },
  {
    id: 'resilience_pro',
    name: 'Tâm lý học cho Creator',
    description: 'Chống Burnout bền vững.',
    targetSkill: 'resilience',
    cost: 380,
    apCost: 1,
    energyCost: 8,
    stressDelta: -8,
    skillGain: 16,
    minSkillRequired: 25,
  },
];

const EQUIPMENT_NAMES: Readonly<Record<EquipmentSlot, readonly [string, string, string, string]>> = {
  camera: ['Điện thoại cũ', 'Điện thoại flagship', 'Máy ảnh Mirrorless', 'Cinema Camera'],
  audio: ['Mic tai nghe', 'Mic cài áo', 'Mic thu âm USB', 'Combo Mic XLR + Soundcard'],
  computer: ['Laptop cũ', 'Laptop tầm trung', 'PC dựng phim', 'Workstation'],
  lighting: ['Đèn trần phòng trọ', 'Đèn vòng LED', 'Bộ đèn softbox', 'Hệ đèn Studio'],
};

const EQUIPMENT_COSTS: Readonly<Record<EquipmentSlot, readonly [number, number, number, number]>> = {
  camera: [0, 400, 1_200, 3_000],
  audio: [0, 250, 800, 2_000],
  computer: [0, 500, 1_500, 3_500],
  lighting: [0, 200, 700, 1_800],
};

const EQUIPMENT_QUALITY: readonly [number, number, number, number] = [0, 6, 12, 20];

export const EQUIPMENT_SLOTS: ReadonlyArray<EquipmentSlot> = ['camera', 'audio', 'computer', 'lighting'];
const TIERS: ReadonlyArray<EquipmentTier> = [0, 1, 2, 3];

/** 4 slots × 4 tiers (tier 0 is the free starting gear). */
export const EQUIPMENT: ReadonlyArray<EquipmentUpgradeDefinition> = EQUIPMENT_SLOTS.flatMap((slot) =>
  TIERS.map((tier) => ({
    slot,
    tier,
    name: EQUIPMENT_NAMES[slot][tier],
    description:
      slot === 'computer'
        ? 'Máy tính quyết định kích thước Bảng Edit Xếp Gạch.'
        : 'Tăng chất lượng Khối Cảnh Quay.',
    cost: EQUIPMENT_COSTS[slot][tier],
    qualityBonus: EQUIPMENT_QUALITY[tier],
  })),
);

export function getEquipment(slot: EquipmentSlot, tier: EquipmentTier): EquipmentUpgradeDefinition {
  const def = EQUIPMENT.find((e) => e.slot === slot && e.tier === tier);
  if (!def) throw new Error(`Unknown equipment: ${slot} tier ${tier}`);
  return def;
}

/** 3 supply tiers spent per clip (GDD §4.3). */
export const SUPPLY_OPTIONS: ReadonlyArray<SupplyOption> = [
  { tier: 'budget', label: 'Tiết kiệm', costMultiplier: 0.6, qualityBonus: 0, viralChanceBonus: 0 },
  { tier: 'standard', label: 'Tiêu chuẩn', costMultiplier: 1, qualityBonus: 8, viralChanceBonus: 0.02 },
  { tier: 'premium', label: 'Cao cấp', costMultiplier: 1.8, qualityBonus: 16, viralChanceBonus: 0.05 },
];

export function getSupplyOption(tier: SupplyTier): SupplyOption {
  const option = SUPPLY_OPTIONS.find((s) => s.tier === tier);
  if (!option) throw new Error(`Unknown supply tier: ${tier}`);
  return option;
}

/** 4 work environments (GDD §4.3). */
export const ENVIRONMENTS: ReadonlyArray<EnvironmentDefinition> = [
  {
    tier: 0,
    name: 'Phòng trọ ghép',
    description: 'Ồn ào, chật chội nhưng rẻ.',
    upgradeCost: 0,
    monthlyUpkeep: 300,
    qualityCap: 70,
    monthlyEnergyRecovery: 25,
    monthlyStressRelief: 0,
  },
  {
    tier: 1,
    name: 'Phòng trọ riêng',
    description: 'Yên tĩnh hơn, có góc quay nhỏ.',
    upgradeCost: 600,
    monthlyUpkeep: 450,
    qualityCap: 80,
    monthlyEnergyRecovery: 30,
    monthlyStressRelief: 3,
  },
  {
    tier: 2,
    name: 'Căn hộ có góc quay',
    description: 'Không gian đẹp, ánh sáng tự nhiên tốt.',
    upgradeCost: 2_000,
    monthlyUpkeep: 700,
    qualityCap: 90,
    monthlyEnergyRecovery: 35,
    monthlyStressRelief: 6,
  },
  {
    tier: 3,
    name: 'Studio riêng',
    description: 'Trần chất lượng tối đa, hồi sức tốt nhất.',
    upgradeCost: 5_000,
    monthlyUpkeep: 1_100,
    qualityCap: 100,
    monthlyEnergyRecovery: 40,
    monthlyStressRelief: 10,
  },
];

export function getEnvironment(tier: EnvironmentTier): EnvironmentDefinition {
  const env = ENVIRONMENTS.find((e) => e.tier === tier);
  if (!env) throw new Error(`Unknown environment tier: ${tier}`);
  return env;
}
