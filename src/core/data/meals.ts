import type { MealItem } from '@game-types/index';

/**
 * Sprint 2B meal & quick-snack catalog.
 * - Main meals (`isQuickSnack === false`): cost 1 time slot, blocked if `hunger >= 85`,
 *   restore high hunger and only light stamina (+8..+15) so `SLEEP_NEXT_DAY` remains the primary recovery source.
 * - Quick snacks / coffee (`isQuickSnack === true`): cost 0 time slots, capped at 2/day,
 *   and consecutive drinks/snacks in the same day add mild stress.
 */
export const QUICK_SNACK_MEAL_IDS: ReadonlySet<string> = new Set([
  'iced_coffee_combo',
  'quick_energy_snack',
]);

export function isQuickSnackMeal(mealId: string): boolean {
  return QUICK_SNACK_MEAL_IDS.has(mealId);
}

export const MEALS: ReadonlyArray<MealItem> = [
  {
    id: 'instant_noodles',
    name: 'Mì gói trứng',
    description: 'Bữa chính rẻ nhất khu trọ (1 buổi), chống đói nhanh nhưng hồi ít thể lực.',
    cost: 25,
    hungerRestore: 28,
    staminaRestore: 8,
    healthDelta: -2,
    stressDelta: 0,
  },
  {
    id: 'street_banh_mi',
    name: 'Bánh mì & Trà đá',
    description: 'Bữa chính gọn nhẹ (1 buổi), no vừa phải cho ngày chạy deadline.',
    cost: 45,
    hungerRestore: 38,
    staminaRestore: 10,
    healthDelta: 0,
    stressDelta: -2,
  },
  {
    id: 'home_cooked',
    name: 'Cơm nhà tự nấu',
    description: 'Bữa chính cân bằng dinh dưỡng (1 buổi), no lâu và tốt cho sức khỏe.',
    cost: 80,
    hungerRestore: 52,
    staminaRestore: 12,
    healthDelta: 3,
    stressDelta: -4,
  },
  {
    id: 'quick_energy_snack',
    name: 'Bánh kẹp & Nước trái cây (Ăn vặt)',
    description: 'Đồ ăn vặt nhanh (0 buổi, tối đa 2 lần/ngày), chống đói nhẹ giữa ca quay.',
    cost: 55,
    hungerRestore: 18,
    staminaRestore: 10,
    healthDelta: 0,
    stressDelta: 0,
  },
  {
    id: 'iced_coffee_combo',
    name: 'Cà phê sữa & Bánh ngọt (Ăn vặt)',
    description: 'Nạp tỉnh táo nhanh (0 buổi, tối đa 2 lần/ngày); uống liên tục trong ngày sẽ tăng nhẹ Stress.',
    cost: 95,
    hungerRestore: 16,
    staminaRestore: 14,
    healthDelta: -1,
    stressDelta: -3,
  },
  {
    id: 'healthy_bowl',
    name: 'Bữa Healthy Eat-Clean',
    description: 'Bữa chính giàu đạm & rau xanh (1 buổi), hồi sức khỏe bền bỉ.',
    cost: 150,
    hungerRestore: 64,
    staminaRestore: 14,
    healthDelta: 6,
    stressDelta: -6,
  },
  {
    id: 'recovery_feast',
    name: 'Tiệc Hồi Sức Lẩu / Nướng',
    description: 'Bữa ngon thịnh soạn (1 buổi), no căng bụng và giải tỏa Stress mạnh.',
    cost: 280,
    hungerRestore: 85,
    staminaRestore: 15,
    healthDelta: 8,
    stressDelta: -14,
  },
];

const MEAL_BY_ID = new Map<string, MealItem>(MEALS.map((m) => [m.id, m]));

export function findMeal(mealId: string): MealItem | undefined {
  return MEAL_BY_ID.get(mealId);
}
