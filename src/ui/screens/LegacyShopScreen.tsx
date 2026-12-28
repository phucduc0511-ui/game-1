import { useState } from 'react';
import type {
  GameCatalog,
  MetaPurchaseResult,
  MetaSaveState,
  MetaUpgradeCategory,
  MetaUpgradeId,
} from '@game-types/index';
import { NicheGlyph, PlumbobIcon } from '@ui/components/SimsIcon';

interface LegacyShopScreenProps {
  readonly catalog: GameCatalog;
  readonly metaState: MetaSaveState;
  readonly getUpgradeCost: (upgradeId: MetaUpgradeId) => number;
  readonly onBuyUpgrade: (upgradeId: MetaUpgradeId) => MetaPurchaseResult;
  readonly onBackToMainMenu: () => void;
}

export function LegacyShopScreen({
  catalog,
  metaState,
  getUpgradeCost,
  onBuyUpgrade,
  onBackToMainMenu,
}: LegacyShopScreenProps) {
  const [activeTab, setActiveTab] = useState<MetaUpgradeCategory>('starter_bonus');

  const starterUpgrades = catalog.metaUpgrades.filter((u) => u.category === 'starter_bonus');
  const nicheUnlocks = catalog.metaUpgrades.filter((u) => u.category === 'niche_unlock');
  const items = activeTab === 'starter_bonus' ? starterUpgrades : nicheUnlocks;

  return (
    <div className="flex min-h-[100dvh] flex-col gap-3.5 bg-[#F4F7FA] px-3.5 pb-6 pt-3.5">
      {/* Header */}
      <header className="sims-panel flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2.5">
          <PlumbobIcon className="h-9 w-9" />
          <div>
            <h1 className="text-base font-extrabold uppercase tracking-tight text-[#1A2B3C]">
              Cây Kế Thừa Di Sản
            </h1>
            <p className="text-xs font-bold text-[#2B8A32]">
              Số dư: {metaState.legacyPointsBalance} Điểm Di Sản
            </p>
          </div>
        </div>

        <button
          type="button"
          id="btn-legacy-back-menu"
          onClick={onBackToMainMenu}
          className="sims-btn-ghost rounded-xl px-3 py-1.5 text-xs font-extrabold"
        >
          Menu Chính
        </button>
      </header>

      {/* 2 Clean Sims Tabs: 8 Starter Upgrades vs 4 Niche Unlocks */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          id="tab-legacy-starter"
          onClick={() => setActiveTab('starter_bonus')}
          className={`rounded-2xl py-2.5 text-xs font-extrabold transition ${
            activeTab === 'starter_bonus'
              ? 'sims-btn-blue'
              : 'sims-btn-ghost text-[#5A6E82]'
          }`}
        >
          Nâng Cấp Xuất Phát ({starterUpgrades.length})
        </button>
        <button
          type="button"
          id="tab-legacy-niches"
          onClick={() => setActiveTab('niche_unlock')}
          className={`rounded-2xl py-2.5 text-xs font-extrabold transition ${
            activeTab === 'niche_unlock'
              ? 'sims-btn-blue'
              : 'sims-btn-ghost text-[#5A6E82]'
          }`}
        >
          Mở Khóa Ngành Mới ({nicheUnlocks.length})
        </button>
      </div>

      {/* Upgrade List */}
      <div className="flex-1 space-y-2.5">
        {items.map((upg) => {
          const currentLevel = metaState.upgrades[upg.id] ?? 0;
          const isMaxed = currentLevel >= upg.maxLevel;
          const cost = getUpgradeCost(upg.id);
          const canAfford = !isMaxed && metaState.legacyPointsBalance >= cost;

          return (
            <div key={upg.id} className="sims-panel p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  {upg.unlocksNiche && <NicheGlyph niche={upg.unlocksNiche} size={36} />}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="text-xs font-extrabold text-[#1A2B3C]">{upg.name}</h2>
                      <span className="rounded-full bg-[#F1F6FB] px-2 py-0.5 text-[10px] font-extrabold text-[#1D72C8]">
                        Cấp {currentLevel}/{upg.maxLevel}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#5A6E82]">
                      {upg.description}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#2F7D95]">
                      ✦ {upg.effectPerLevelLabel}
                    </p>
                  </div>
                </div>

                {isMaxed ? (
                  <span className="shrink-0 rounded-xl bg-[#E9F8EA] px-3 py-2 text-[11px] font-extrabold text-[#287D2F]">
                    ✓ Đã Mở
                  </span>
                ) : (
                  <button
                    type="button"
                    id={`btn-buy-meta-${upg.id}`}
                    disabled={!canAfford}
                    onClick={() => onBuyUpgrade(upg.id)}
                    className="sims-btn-green shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold"
                  >
                    {cost} Điểm
                  </button>
                )}
              </div>

              {/* Level Progress Pips */}
              {upg.maxLevel > 1 && (
                <div className="mt-2.5 flex gap-1">
                  {Array.from({ length: upg.maxLevel }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 flex-1 rounded-full ${
                        i < currentLevel ? 'bg-[#46B94E]' : 'bg-[#E2EAF3]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Start New Run CTA */}
      <button
        type="button"
        id="btn-legacy-start-next-run"
        onClick={onBackToMainMenu}
        className="sims-btn-green mt-1 w-full rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
      >
        KHỞI TẠO KIẾP MỚI NGAY ▶
      </button>
    </div>
  );
}
