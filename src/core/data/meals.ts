import type { MealItem } from '@game-types/index';

/**
 * Sprint 2A purchasable meal & drink catalog.
 * Players can eat immediately or store items in `creator.foodInventory`.
 */
export const MEALS: ReadonlyArray<MealItem> = [
  {
    id: 'instant_noodles',
    name: 'Mì gói trứng',
    description: 'Rẻ nhất khu trọ, chống đói qua ngày nhưng ăn nhiều hơi hại sức khỏe.',
    cost: 25,
    hungerRestore: 22,
    staminaRestore: 10,
    healthDelta: -2,
    stressDelta: 0,
  },
  {
    id: 'street_banh_mi',
    name: 'Bánh mì & Trà đá',
    description: 'Nhanh gọn, no vừa phải, hợp những ngày chạy deadline.',
    cost: 45,
    hungerRestore: 35,
    staminaRestore: 18,
    healthDelta: 0,
    stressDelta: -2,
  },
  {
    id: 'home_cooked',
    name: 'Cơm nhà tự nấu',
    description: 'Cân bằng dinh dưỡng, hồi thể lực & độ no ổn định.',
    cost: 80,
    hungerRestore: 50,
    staminaRestore: 28,
    healthDelta: 3,
    stressDelta: -4,
  },
  {
    id: 'iced_coffee_combo',
    name: 'Cà phê sữa & Bánh ngọt',
    description: 'Bơm thể lực và xả Stress cực nhanh để dựng clip xuyên buổi.',
    cost: 95,
    hungerRestore: 28,
    staminaRestore: 42,
    healthDelta: -1,
    stressDelta: -8,
  },
  {
    id: 'healthy_bowl',
    name: 'Bữa Healthy Eat-Clean',
    description: 'Đầy đủ đạm và rau xanh, hồi sức khỏe và thể lực bền bỉ.',
    cost: 150,
    hungerRestore: 60,
    staminaRestore: 40,
    healthDelta: 6,
    stressDelta: -6,
  },
  {
    id: 'recovery_feast',
    name: 'Tiệc Hồi Sức Lẩu / Nướng',
    description: 'Bữa ngon thịnh soạn giúp no căng, nạp đầy thể lực và giải tỏa Stress lớn.',
    cost: 280,
    hungerRestore: 85,
    staminaRestore: 65,
    healthDelta: 8,
    stressDelta: -16,
  },
];

const MEAL_BY_ID = new Map<string, MealItem>(MEALS.map((m) => [m.id, m]));

export function findMeal(mealId: string): MealItem | undefined {
  return MEAL_BY_ID.get(mealId);
}
