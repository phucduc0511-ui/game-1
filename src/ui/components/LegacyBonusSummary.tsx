import type { MetaSaveState, MetaUpgradeDefinition } from '@game-types/index';
import { PlumbobIcon } from '@ui/components/SimsIcon';

interface LegacyBonusSummaryProps {
  readonly metaState: MetaSaveState;
  readonly metaUpgrades: ReadonlyArray<MetaUpgradeDefinition>;
  readonly onOpenLegacyShop: () => void;
}

export function LegacyBonusSummary({
  metaState,
  metaUpgrades,
  onOpenLegacyShop,
}: LegacyBonusSummaryProps) {
  const activeUpgrades = metaUpgrades.filter((u) => (metaState.upgrades[u.id] ?? 0) > 0);

  return (
    <section className="sims-panel p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <PlumbobIcon className="h-8 w-8 shrink-0" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-[#5A6E82]">
              Gia Tài Kế Thừa · {metaState.totalRunsCompleted} Kiếp Đã Qua
            </div>
            <div className="text-sm font-bold text-[#1A2B3C]">
              Đang có{' '}
              <span className="text-[#2E8F36]">{metaState.legacyPointsBalance} Điểm Di Sản</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          id="btn-open-legacy-shop-summary"
          onClick={onOpenLegacyShop}
          className="sims-btn-blue shrink-0 rounded-xl px-3 py-2 text-xs font-bold"
        >
          Cây Kế Thừa
        </button>
      </div>

      {activeUpgrades.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E6EEF6] pt-2.5">
          {activeUpgrades.map((u) => {
            const level = metaState.upgrades[u.id] ?? 0;
            return (
              <span
                key={u.id}
                className="inline-flex items-center gap-1 rounded-full border border-[#CFE0F0] bg-[#F4F7FA] px-2.5 py-1 text-[11px] font-semibold text-[#1A2B3C]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#46B94E]" />
                {u.name} {u.maxLevel > 1 ? `Lv.${level}` : ''}
              </span>
            );
          })}
        </div>
      ) : (
        <p className="mt-2.5 border-t border-[#E6EEF6] pt-2 text-xs text-[#5A6E82]">
          Hoàn thành hoặc kết thúc kiếp đầu tiên để tích lũy Điểm Di Sản mở khóa Ngành mới &amp; vốn khởi đầu!
        </p>
      )}
    </section>
  );
}
