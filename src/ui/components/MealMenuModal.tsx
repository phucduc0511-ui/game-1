import { BALANCE, MEALS } from '@core/index';
import type { GameAction, GameCatalog, RunState } from '@game-types/index';
import { HudStatIcon } from '@ui/components/SimsIcon';

interface MealMenuModalProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onDispatch: (action: GameAction) => void;
  readonly onClose: () => void;
}

export function MealMenuModal({
  runState,
  catalog,
  onDispatch,
  onClose,
}: MealMenuModalProps) {
  const { creator } = runState;
  const meals = catalog.meals ?? MEALS;
  const inventory = creator.foodInventory ?? {};
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;
  const hunger = creator.vitals.hunger ?? BALANCE.dayCycle.initialHunger;
  const isHungry = hunger < BALANCE.dayCycle.hungryThreshold;
  const isStarving = hunger < BALANCE.dayCycle.starvingThreshold;

  const ownedItems = meals
    .map((meal) => ({ meal, qty: inventory[meal.id] ?? 0 }))
    .filter((entry) => entry.qty > 0);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A2B3C]/45 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[88dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#A66E38]">
              Ăn Uống &amp; Tủ Đồ Ăn
            </h2>
            <p className="text-[11px] font-semibold text-[#5A6E82]">
              Số dư:{' '}
              <strong className="text-[#1A2B3C]">
                ${creator.finances.cash.toLocaleString('vi-VN')}
              </strong>{' '}
              · Độ no {Math.round(hunger)}/100 · Thể lực {Math.round(stamina)}/100
            </p>
          </div>
          <button
            type="button"
            id="btn-close-meal-modal"
            onClick={onClose}
            className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {/* Current Stamina & Hunger Live Bars */}
          <div className="sims-panel-soft grid grid-cols-2 gap-2.5 p-3">
            <div>
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="inline-flex items-center gap-1 text-[#1A2B3C]">
                  <HudStatIcon kind="hunger" className="h-4 w-4" />
                  Độ no
                </span>
                <span className={isHungry ? 'text-[#C95B3C]' : 'text-[#A66E38]'}>
                  {Math.round(hunger)}/100
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E3ECF5]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(0, Math.min(100, hunger))}%`,
                    backgroundColor: isHungry ? '#C95B3C' : '#D89B62',
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="inline-flex items-center gap-1 text-[#1A2B3C]">
                  <HudStatIcon kind="energy" className="h-4 w-4" />
                  Thể lực
                </span>
                <span className={stamina <= 25 ? 'text-[#C95B3C]' : 'text-[#2B8A32]'}>
                  {Math.round(stamina)}/100
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E3ECF5]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(0, Math.min(100, stamina))}%`,
                    backgroundColor: stamina <= 25 ? '#C95B3C' : '#46B94E',
                  }}
                />
              </div>
            </div>
          </div>

          {isHungry && (
            <div className="rounded-xl border border-[#E5B0A1] bg-[#FDF1ED] px-3 py-2 text-[11px] font-bold text-[#9C3F25]">
              {isStarving
                ? `⚠️ Đang đói lả (< ${BALANCE.dayCycle.starvingThreshold}): Đi ngủ lúc này sẽ bị trừ -${BALANCE.dayCycle.hungryStaminaPenalty} Thể lực hồi, +${BALANCE.dayCycle.hungryStressPenalty} Stress và -${BALANCE.dayCycle.starvingHealthPenalty} Sức khỏe!`
                : `⚠️ Bụng đang đói (< ${BALANCE.dayCycle.hungryThreshold}): Đi ngủ sẽ giảm -${BALANCE.dayCycle.hungryStaminaPenalty} Thể lực hồi phục và +${BALANCE.dayCycle.hungryStressPenalty} Stress.`}
            </div>
          )}

          {/* Owned Pantry */}
          <section className="space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#1A2B3C]">
              <span>🧊 Đồ Ăn Trong Tủ ({ownedItems.reduce((s, e) => s + e.qty, 0)} phần)</span>
              <span className="text-[10px] font-semibold text-[#5A6E82]">
                Ăn ngay không tốn thêm tiền
              </span>
            </div>

            {ownedItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD8E6] bg-[#F8FAFC] px-3 py-2.5 text-center text-[11px] text-[#5A6E82]">
                Tủ lạnh đang trống. Hãy mua đồ ăn bên dưới để ăn ngay hoặc trữ sẵn!
              </div>
            ) : (
              <div className="space-y-1.5">
                {ownedItems.map(({ meal, qty }) => (
                  <div
                    key={meal.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#C6E4CA] bg-[#F1FBF2] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#1A2B3C]">
                        {meal.name}{' '}
                        <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-[#2B8A32] border border-[#C6E4CA]">
                          ×{qty}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] font-bold text-[#485C70]">
                        +{meal.hungerRestore} Độ no · +{meal.staminaRestore} Thể lực
                        {meal.healthDelta !== 0
                          ? ` · ${meal.healthDelta > 0 ? '+' : ''}${meal.healthDelta} Health`
                          : ''}
                        {meal.stressDelta !== 0
                          ? ` · ${meal.stressDelta > 0 ? '+' : ''}${meal.stressDelta} Stress`
                          : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      id={`btn-eat-meal-${meal.id}`}
                      onClick={() => onDispatch({ type: 'EAT_MEAL', payload: { mealId: meal.id } })}
                      className="sims-btn-green shrink-0 rounded-xl px-3 py-1.5 text-xs font-extrabold"
                    >
                      Ăn ngay
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Buy Meal Menu */}
          <section className="space-y-2">
            <div className="text-xs font-extrabold text-[#1A2B3C]">
              🍽️ Thực Đơn Mua Đồ Ăn (Giá &amp; Chỉ số chuẩn)
            </div>
            <div className="space-y-2">
              {meals.map((meal) => {
                const canAfford = creator.finances.cash >= meal.cost;
                return (
                  <div key={meal.id} className="sims-panel-soft p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#1A2B3C]">{meal.name}</div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#5A6E82]">
                          {meal.description}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#E2BA91] bg-[#FCF5EC] px-2.5 py-0.5 text-xs font-extrabold text-[#9A5B1A]">
                        ${meal.cost}
                      </span>
                    </div>

                    {/* Exact Recovery Badges */}
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-extrabold">
                      <span className="rounded-full bg-[#FCF5EC] px-2 py-0.5 text-[#A66E38] border border-[#E6C7A5]">
                        +{meal.hungerRestore} Độ no
                      </span>
                      <span className="rounded-full bg-[#E9F8EA] px-2 py-0.5 text-[#267A2D] border border-[#BFE4C3]">
                        +{meal.staminaRestore} Thể lực
                      </span>
                      {meal.healthDelta !== 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 border ${
                            meal.healthDelta > 0
                              ? 'bg-[#ECF6F9] text-[#2F7D95] border-[#B4D8E3]'
                              : 'bg-[#FDF1ED] text-[#C95B3C] border-[#E8B8A9]'
                          }`}
                        >
                          {meal.healthDelta > 0 ? '+' : ''}
                          {meal.healthDelta} Health
                        </span>
                      )}
                      {meal.stressDelta !== 0 && (
                        <span className="rounded-full bg-[#EAF3FC] px-2 py-0.5 text-[#1D72C8] border border-[#BCD7F2]">
                          {meal.stressDelta > 0 ? '+' : ''}
                          {meal.stressDelta} Stress
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        id={`btn-buy-eat-meal-${meal.id}`}
                        disabled={!canAfford}
                        onClick={() =>
                          onDispatch({
                            type: 'BUY_MEAL',
                            payload: { mealId: meal.id, quantity: 1, eatImmediately: true },
                          })
                        }
                        className="sims-btn-green rounded-xl py-1.5 text-[11px] font-extrabold"
                      >
                        Mua &amp; Ăn (${meal.cost})
                      </button>
                      <button
                        type="button"
                        id={`btn-buy-store-meal-${meal.id}`}
                        disabled={!canAfford}
                        onClick={() =>
                          onDispatch({
                            type: 'BUY_MEAL',
                            payload: { mealId: meal.id, quantity: 1, eatImmediately: false },
                          })
                        }
                        className="sims-btn-ghost rounded-xl py-1.5 text-[11px] font-extrabold text-[#1D72C8]"
                      >
                        + Cất tủ (${meal.cost})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
