import { useState } from 'react';
import {
  BALANCE,
  getEditGridSize,
  getEffectiveCourseCost,
  getEffectiveEquipmentCost,
  getEnvironmentSleepStaminaBonus,
} from '@core/index';
import type {
  EquipmentSlot,
  EquipmentTier,
  GameAction,
  GameCatalog,
  RunState,
  SkillId,
} from '@game-types/index';
import {
  EQUIPMENT_LABELS,
  SKILL_LABELS,
  STUDIO_SCENE_BY_TIER,
} from '@ui/components/SimsIcon';

export type UpgradeShopTab = 'equipment' | 'courses' | 'environment';

interface UpgradeShopModalProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly initialTab?: UpgradeShopTab;
  readonly onDispatch: (action: GameAction) => void;
  readonly onClose: () => void;
}

const SLOTS: ReadonlyArray<EquipmentSlot> = ['computer', 'camera', 'audio', 'lighting'];
const SKILLS: ReadonlyArray<SkillId> = ['editing', 'charisma', 'algorithmSeo', 'resilience'];

export function UpgradeShopModal({
  runState,
  catalog,
  initialTab = 'equipment',
  onDispatch,
  onClose,
}: UpgradeShopModalProps) {
  const [tab, setTab] = useState<UpgradeShopTab>(initialTab);
  const { creator } = runState;
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;
  const currentGridSize = getEditGridSize(creator.equipment.computer, creator.skills.editing);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A2B3C]/45 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[88dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
              Cửa Hàng Thiết Bị, Học Skill &amp; Phòng Quay
            </h2>
            <p className="text-[11px] font-semibold text-[#5A6E82]">
              Số dư:{' '}
              <strong className="text-[#1A2B3C]">
                ${creator.finances.cash.toLocaleString('vi-VN')}
              </strong>{' '}
              · Thể lực {Math.round(stamina)}/100 · Bảng Edit {currentGridSize}×{currentGridSize}
            </p>
          </div>
          <button
            type="button"
            id="btn-close-upgrade-shop"
            onClick={onClose}
            className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        {/* 3 Sims Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#E6EEF6] bg-[#F4F7FA] px-3 py-2">
          <button
            type="button"
            id="tab-shop-equipment"
            onClick={() => setTab('equipment')}
            className={`rounded-xl py-1.5 text-xs font-extrabold transition ${
              tab === 'equipment'
                ? 'bg-[#1D72C8] text-white shadow-xs'
                : 'border border-[#DCE4EE] bg-white text-[#5A6E82]'
            }`}
          >
            Thiết Bị
          </button>
          <button
            type="button"
            id="tab-shop-courses"
            onClick={() => setTab('courses')}
            className={`rounded-xl py-1.5 text-xs font-extrabold transition ${
              tab === 'courses'
                ? 'bg-[#2F7D95] text-white shadow-xs'
                : 'border border-[#DCE4EE] bg-white text-[#5A6E82]'
            }`}
          >
            Học Skill
          </button>
          <button
            type="button"
            id="tab-shop-environment"
            onClick={() => setTab('environment')}
            className={`rounded-xl py-1.5 text-xs font-extrabold transition ${
              tab === 'environment'
                ? 'bg-[#46B94E] text-white shadow-xs'
                : 'border border-[#DCE4EE] bg-white text-[#5A6E82]'
            }`}
          >
            Phòng Quay
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'equipment' &&
            SLOTS.map((slot) => {
              const currentTier = creator.equipment[slot];
              const nextTier = (currentTier + 1) as EquipmentTier;
              const nextItem =
                currentTier < 3
                  ? catalog.equipment.find((e) => e.slot === slot && e.tier === nextTier)
                  : undefined;

              return (
                <div key={slot} className="sims-panel-soft p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-extrabold text-[#1A2B3C]">
                        {EQUIPMENT_LABELS[slot]}
                      </span>
                      {slot === 'computer' && (
                        <span className="ml-1.5 rounded-full bg-[#EAF3FC] px-2 py-0.5 text-[10px] font-bold text-[#1D72C8]">
                          Mở rộng lưới 4×4 → 7×7
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3].map((t) => (
                        <span
                          key={t}
                          className={`h-2.5 w-5 rounded-full ${
                            t <= currentTier ? 'bg-[#46B94E]' : 'bg-[#D5E0EC]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {nextItem ? (() => {
                    const effectiveEquipCost = getEffectiveEquipmentCost(creator, nextItem.cost);
                    const hasEquipDiscount = effectiveEquipCost < nextItem.cost;
                    return (
                      <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#E4ECF5] pt-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#1A2B3C]">
                            Bậc {nextItem.tier}: {nextItem.name}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#5A6E82]">{nextItem.description}</p>
                        </div>
                        <button
                          type="button"
                          id={`btn-buy-equip-${slot}`}
                          disabled={creator.finances.cash < effectiveEquipCost}
                          onClick={() =>
                            onDispatch({
                              type: 'BUY_EQUIPMENT',
                              payload: { slot, targetTier: nextItem.tier },
                            })
                          }
                          className="sims-btn-green shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold"
                        >
                          {hasEquipDiscount ? (
                            <span className="flex items-center gap-1">
                              <span className="text-[10px] line-through opacity-75">
                                ${nextItem.cost}
                              </span>
                              <span>${effectiveEquipCost}</span>
                            </span>
                          ) : (
                            `$${effectiveEquipCost}`
                          )}
                        </button>
                      </div>
                    );
                  })() : (
                    <p className="mt-2 text-[11px] font-bold text-[#2D8D35]">
                      ✓ Đã đạt cấp thiết bị tối đa (Tier 3)!
                    </p>
                  )}
                </div>
              );
            })}

          {tab === 'courses' && (
            <>
              {/* Current Skills Bar Summary */}
              <div className="sims-panel-soft grid grid-cols-2 gap-2 p-3">
                {SKILLS.map((sk) => (
                  <div key={sk}>
                    <div className="flex justify-between text-[11px] font-bold text-[#1A2B3C]">
                      <span>{SKILL_LABELS[sk]}</span>
                      <span className="text-[#2F7D95]">{creator.skills[sk]}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E1EAF3]">
                      <div
                        className="h-full rounded-full bg-[#2F7D95]"
                        style={{ width: `${Math.min(100, creator.skills[sk])}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {creator.passiveModifiers.courseCostMultiplier < 1 && (
                <div className="rounded-xl border border-[#C6E6D0] bg-[#EDF9EE] px-3 py-1.5 text-[11px] font-bold text-[#267A2E]">
                  🎓 Ưu đãi Học phí: Đang giảm{' '}
                  {Math.round((1 - creator.passiveModifiers.courseCostMultiplier) * 100)}% cho mọi
                  khóa học kỹ năng!
                </div>
              )}

              {catalog.courses.map((course) => {
                const discountedCost = getEffectiveCourseCost(creator, course.cost);
                const staminaCost = Math.max(12, course.energyCost * 2);
                const daysSpent =
                  course.minSkillRequired > 0
                    ? BALANCE.dayCycle.courseDaysPro
                    : BALANCE.dayCycle.courseDaysBasic;
                const hungerCost = BALANCE.dayCycle.courseHungerCost;
                const skillOk = creator.skills[course.targetSkill] >= course.minSkillRequired;
                const staminaOk = stamina >= staminaCost;
                const cashOk = creator.finances.cash >= discountedCost;
                const canLearn = skillOk && staminaOk && cashOk;

                return (
                  <div key={course.id} className="sims-panel-soft p-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <span className="rounded-full border border-[#D4E3EE] bg-white px-2 py-0.5 text-[10px] font-bold text-[#2F7D95]">
                          {SKILL_LABELS[course.targetSkill]} +{course.skillGain}
                        </span>
                        <div className="mt-1 text-xs font-extrabold text-[#1A2B3C]">
                          {course.name}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#5A6E82]">{course.description}</p>

                        {/* Explicit Sprint 2A Cost Pills: Days + Stamina + Cash (+ Hunger) */}
                        <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-extrabold">
                          <span className="rounded-full border border-[#C5DDF4] bg-[#EAF3FC] px-2 py-0.5 text-[#1D72C8]">
                            📅 {daysSpent} ngày
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 ${
                              staminaOk
                                ? 'border-[#C1E4C4] bg-[#EDF9EE] text-[#287D2F]'
                                : 'border-[#E7B5A7] bg-[#FDF1ED] text-[#C95B3C]'
                            }`}
                          >
                            ⚡ -{staminaCost} Thể lực
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 ${
                              cashOk
                                ? 'border-[#E2BA91] bg-[#FCF5EC] text-[#9A5B1A]'
                                : 'border-[#E7B5A7] bg-[#FDF1ED] text-[#C95B3C]'
                            }`}
                          >
                            💵 ${discountedCost}
                          </span>
                          <span className="rounded-full border border-[#DCE4EE] bg-white px-2 py-0.5 text-[#5A6E82]">
                            🍜 -{hungerCost} No
                          </span>
                        </div>

                        {!skillOk && (
                          <p className="mt-1 text-[10px] font-bold text-[#C95B3C]">
                            🔒 Yêu cầu {SKILL_LABELS[course.targetSkill]} &gt;= {course.minSkillRequired}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        id={`btn-course-${course.id}`}
                        disabled={!canLearn}
                        onClick={() =>
                          onDispatch({ type: 'TAKE_COURSE', payload: { courseId: course.id } })
                        }
                        className="sims-btn-blue shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold"
                      >
                        Học ngay
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'environment' &&
            catalog.environments.map((env) => {
              const isCurrent = creator.environmentTier === env.tier;
              const isOwned = creator.environmentTier > env.tier;
              const isNext = env.tier === creator.environmentTier + 1;

              return (
                <div
                  key={env.tier}
                  className={`overflow-hidden rounded-2xl border ${
                    isCurrent
                      ? 'border-[#46B94E] bg-[#F2FBF3]'
                      : 'border-[#DCE4EE] bg-[#F8FAFC]'
                  }`}
                >
                  <div className="relative h-28 w-full">
                    <img
                      src={STUDIO_SCENE_BY_TIER[env.tier]}
                      alt={env.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-2.5 top-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#1A2B3C] shadow-xs">
                      Tier {env.tier} · Trần chất lượng {env.qualityCap}
                    </span>
                  </div>
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-[#1A2B3C]">{env.name}</div>
                        <div className="text-[11px] font-semibold text-[#5A6E82]">
                          Sinh hoạt phí: ${env.monthlyUpkeep}/tháng · Hồi +
                          {getEnvironmentSleepStaminaBonus(env.monthlyEnergyRecovery)} Thể lực/đêm
                        </div>
                      </div>
                      {isCurrent ? (
                        <span className="rounded-xl bg-[#46B94E] px-2.5 py-1.5 text-[11px] font-extrabold text-white">
                          Đang ở
                        </span>
                      ) : isOwned ? (
                        <span className="text-[11px] font-bold text-[#5A6E82]">Đã qua</span>
                      ) : (
                        <button
                          type="button"
                          id={`btn-upgrade-env-${env.tier}`}
                          disabled={!isNext || creator.finances.cash < env.upgradeCost}
                          onClick={() =>
                            onDispatch({
                              type: 'UPGRADE_ENVIRONMENT',
                              payload: { targetTier: env.tier },
                            })
                          }
                          className="sims-btn-green shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold"
                        >
                          ${env.upgradeCost}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[#5A6E82]">{env.description}</p>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
