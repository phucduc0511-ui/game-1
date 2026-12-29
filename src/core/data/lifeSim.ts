import type {
  BackgroundDefinition,
  BookingOffer,
  RelationshipId,
  RestOptionId,
  SocialActionDefinition,
  StartingBackgroundId,
} from '@game-types/index';

/** 3 starting backgrounds (GDD §3.1). Upkeep delta is applied on top of the environment upkeep. */
export const BACKGROUNDS: ReadonlyArray<BackgroundDefinition> = [
  {
    id: 'student',
    name: 'Sinh viên',
    description:
      'Tiền trọ rẻ, giảm 25% học phí khóa học, có trợ cấp gia đình. Tốn thể lực đi học mỗi ngày tới khi tốt nghiệp (Tháng 36).',
    startingCashDelta: -200,
    monthlySalary: 0,
    monthlyUpkeepDelta: -80,
    reservedApPerMonth: 1,
    reservedStaminaPerDay: 18,
    monthlyStressDelta: 2,
    courseCostMultiplier: 0.75,
    graduationMonth: 36,
  },
  {
    id: 'office_worker',
    name: 'Nhân viên văn phòng',
    description:
      'Lương cứng hàng tháng nuôi nghề, vốn mở màn khá. Tốn thể lực đi làm mỗi ngày & +6 Stress/tháng cho tới khi nghỉ việc.',
    startingCashDelta: 300,
    monthlySalary: 600,
    monthlyUpkeepDelta: 0,
    reservedApPerMonth: 1,
    reservedStaminaPerDay: 22,
    monthlyStressDelta: 6,
    courseCostMultiplier: 1,
  },
  {
    id: 'freelancer',
    name: 'Tự do / Part-time',
    description: 'Toàn bộ thể lực mỗi ngày cho sự nghiệp Creator, nhưng không lương cứng — nguy cơ phá sản cao.',
    startingCashDelta: 0,
    monthlySalary: 0,
    monthlyUpkeepDelta: 0,
    reservedApPerMonth: 0,
    reservedStaminaPerDay: 0,
    monthlyStressDelta: 0,
    courseCostMultiplier: 1,
  },
];

/** Starting stress per background (internal, not in the contract). */
export const BACKGROUND_STARTING_STRESS: Readonly<Record<StartingBackgroundId, number>> = {
  student: 10,
  office_worker: 20,
  freelancer: 10,
};

export function getBackground(id: StartingBackgroundId): BackgroundDefinition {
  const bg = BACKGROUNDS.find((b) => b.id === id);
  if (!bg) throw new Error(`Unknown background: ${id}`);
  return bg;
}

/** Social actions for the 3 relationships (GDD §3.2). */
export const SOCIAL_ACTIONS: ReadonlyArray<SocialActionDefinition> = [
  {
    relationship: 'family',
    label: 'Về nhà ăn cơm',
    description: 'Gặp Gia đình: tăng tình cảm, giảm Stress.',
    apCost: 1,
    cashCost: 20,
    relationshipGain: 12,
    stressDelta: -8,
    energyDelta: -3,
  },
  {
    relationship: 'friends',
    label: 'Đi chơi với bạn bè',
    description: 'Gặp Bạn bè / Đồng nghiệp: hồi Stress cực mạnh.',
    apCost: 1,
    cashCost: 60,
    relationshipGain: 12,
    stressDelta: -14,
    energyDelta: -6,
  },
  {
    relationship: 'partner_collab',
    label: 'Hẹn hò / Collab',
    description: 'Dành thời gian cho Người yêu / Cộng đồng Collab: mở buff Hỗ trợ Quay khi >= 60.',
    apCost: 1,
    cashCost: 80,
    relationshipGain: 14,
    stressDelta: -10,
    energyDelta: -4,
  },
];

export function getSocialAction(relationship: RelationshipId): SocialActionDefinition {
  const action = SOCIAL_ACTIONS.find((a) => a.relationship === relationship);
  if (!action) throw new Error(`Unknown relationship: ${relationship}`);
  return action;
}

/** Internal definition for rest options (`RestOptionId` is in the contract, its data is not). */
export interface RestOptionDefinition {
  readonly id: RestOptionId;
  readonly label: string;
  readonly apCost: number;
  readonly cashCost: number;
  readonly energyDelta: number;
  readonly healthDelta: number;
  readonly stressDelta: number;
}

export const REST_OPTIONS: ReadonlyArray<RestOptionDefinition> = [
  {
    id: 'basic_rest',
    label: 'Chợp mắt & Thư giãn (1 buổi)',
    apCost: 1,
    cashCost: 0,
    energyDelta: 14,
    healthDelta: 8,
    stressDelta: -12,
  },
  {
    id: 'wellness_day',
    label: 'Chữa lành: Gym + Spa (2 buổi)',
    apCost: 1,
    cashCost: 150,
    energyDelta: 22,
    healthDelta: 18,
    stressDelta: -24,
  },
];

/** Part-time side gig (1 AP). */
export const SIDE_GIG = {
  label: 'Làm thêm Part-time',
  apCost: 1,
  payout: 220,
  stressDelta: 8,
  energyDelta: -15,
} as const;

/** Internal booking template; the engine stamps `id` and `expiresAtMonth`. */
export interface BookingTemplate
  extends Omit<BookingOffer, 'id' | 'expiresAtMonth' | 'payout'> {
  readonly templateId: string;
  readonly basePayout: number;
  readonly minSubscribers: number;
  readonly weight: number;
}

/** 5 clean + 3 risky booking templates (GDD §3.3). */
export const BOOKING_TEMPLATES: ReadonlyArray<BookingTemplate> = [
  {
    templateId: 'clean_milk_tea',
    sponsorName: 'Trà Sữa Nhà Làm',
    title: 'Review trà sữa mới ra mắt',
    description: 'Nhãn hàng địa phương uy tín, nội dung dễ thương.',
    riskTier: 'clean',
    basePayout: 180,
    backlashChance: 0,
    reputationDeltaOnSafe: 2,
    reputationDeltaOnBacklash: 0,
    stressDeltaOnBacklash: 0,
    blockWidth: 2,
    blockHeight: 1,
    minSubscribers: 0,
    weight: 3,
  },
  {
    templateId: 'clean_keyboard',
    sponsorName: 'PhímCơ Việt',
    title: 'Giới thiệu bàn phím cơ',
    description: 'Đồ công nghệ chất lượng, khán giả tin tưởng.',
    riskTier: 'clean',
    basePayout: 260,
    backlashChance: 0,
    reputationDeltaOnSafe: 3,
    reputationDeltaOnBacklash: 0,
    stressDeltaOnBacklash: 0,
    blockWidth: 2,
    blockHeight: 1,
    minSubscribers: 500,
    weight: 3,
  },
  {
    templateId: 'clean_travel_app',
    sponsorName: 'Đi Đâu App',
    title: 'Đặt phòng homestay qua app',
    description: 'Ứng dụng du lịch nổi tiếng, hợp đồng minh bạch.',
    riskTier: 'clean',
    basePayout: 340,
    backlashChance: 0,
    reputationDeltaOnSafe: 3,
    reputationDeltaOnBacklash: 0,
    stressDeltaOnBacklash: 0,
    blockWidth: 2,
    blockHeight: 2,
    minSubscribers: 2_000,
    weight: 2,
  },
  {
    templateId: 'clean_bank',
    sponsorName: 'Ngân hàng Số Xanh',
    title: 'Mở tài khoản tiết kiệm cho Gen Z',
    description: 'Thương hiệu lớn, tăng uy tín rõ rệt.',
    riskTier: 'clean',
    basePayout: 520,
    backlashChance: 0,
    reputationDeltaOnSafe: 5,
    reputationDeltaOnBacklash: 0,
    stressDeltaOnBacklash: 0,
    blockWidth: 2,
    blockHeight: 2,
    minSubscribers: 10_000,
    weight: 2,
  },
  {
    templateId: 'clean_cookware',
    sponsorName: 'Bếp Ấm',
    title: 'Trải nghiệm bộ nồi chống dính',
    description: 'Đồ gia dụng bền đẹp, khán giả gia đình yêu thích.',
    riskTier: 'clean',
    basePayout: 240,
    backlashChance: 0,
    reputationDeltaOnSafe: 2,
    reputationDeltaOnBacklash: 0,
    stressDeltaOnBacklash: 0,
    blockWidth: 2,
    blockHeight: 1,
    minSubscribers: 300,
    weight: 2,
  },
  {
    templateId: 'risky_slim_tea',
    sponsorName: 'Trà Giảm Cân Thần Tốc',
    title: 'Quảng cáo trà giảm 5kg/tuần',
    description: '⚠️ Sản phẩm chưa kiểm chứng — tiền rất lớn nhưng dễ bị bóc phốt.',
    riskTier: 'risky',
    basePayout: 700,
    backlashChance: 0.4,
    reputationDeltaOnSafe: 0,
    reputationDeltaOnBacklash: -18,
    stressDeltaOnBacklash: 20,
    blockWidth: 2,
    blockHeight: 1,
    minSubscribers: 0,
    weight: 2,
  },
  {
    templateId: 'risky_betting',
    sponsorName: 'App Dự Đoán May Mắn',
    title: 'Giới thiệu app “kiếm tiền online”',
    description: '⚠️ Mập mờ cờ bạc — cứu phá sản nhanh, rủi ro phốt rất cao.',
    riskTier: 'risky',
    basePayout: 1_100,
    backlashChance: 0.45,
    reputationDeltaOnSafe: 0,
    reputationDeltaOnBacklash: -25,
    stressDeltaOnBacklash: 25,
    blockWidth: 2,
    blockHeight: 2,
    minSubscribers: 1_000,
    weight: 1,
  },
  {
    templateId: 'risky_fake_gadget',
    sponsorName: 'Siêu Phẩm Giá Sốc',
    title: 'Review “điện thoại xịn” giá 990K',
    description: '⚠️ Hàng nhái đội lốt — dễ bị khán giả soi.',
    riskTier: 'risky',
    basePayout: 850,
    backlashChance: 0.3,
    reputationDeltaOnSafe: 0,
    reputationDeltaOnBacklash: -15,
    stressDeltaOnBacklash: 15,
    blockWidth: 2,
    blockHeight: 1,
    minSubscribers: 500,
    weight: 2,
  },
];
