import { useState } from 'react';
import {
  BALANCE,
  calculateSupplyCost,
  getProductionStaminaCost,
} from '@core/index';
import type {
  ActionResult,
  ContentDraftInput,
  GameAction,
  GameCatalog,
  NicheId,
  PersonalTalentId,
  PlatformId,
  ProductionScope,
  RunState,
  SupplyTier,
} from '@game-types/index';
import {
  NICHE_VISUAL_META,
  NicheGlyph,
  PlatformBadge,
  formatCompactNumber,
} from '@ui/components/SimsIcon';

interface ContentPrepModalProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onDispatch: (action: GameAction) => ActionResult | null | void;
  readonly onOpenSourceFilming: () => void;
  readonly onOpenSourceLibrary: () => void;
  readonly onClose: () => void;
}

export function ContentPrepModal({
  runState,
  catalog,
  onDispatch,
  onOpenSourceFilming,
  onOpenSourceLibrary,
  onClose,
}: ContentPrepModalProps) {
  const { creator, currentTrend, unlockedNiches, acceptedBookingOffers } = runState;
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;
  const sourceCount = runState.sourceLibrary?.length ?? 0;
  const maxStorage = catalog.config.maxSourceStorage ?? 12;

  const [platform, setPlatform] = useState<PlatformId>('tiktok');
  const [primaryNiche, setPrimaryNiche] = useState<NicheId>(
    unlockedNiches.includes(currentTrend.hotNiche)
      ? currentTrend.hotNiche
      : creator.startingNiche,
  );
  const [secondaryNiche, setSecondaryNiche] = useState<NicheId | ''>('');
  const [talentId, setTalentId] = useState<PersonalTalentId>(
    creator.talents[0] ?? 'comedy',
  );
  const [supplyTier, setSupplyTier] = useState<SupplyTier>('standard');
  const [scope, setScope] = useState<ProductionScope>('standard');
  const [bookingOfferId, setBookingOfferId] = useState<string>(
    acceptedBookingOffers[0]?.id ?? '',
  );

  const buildDraft = (): ContentDraftInput => ({
    platform,
    primaryNiche,
    ...(secondaryNiche && secondaryNiche !== primaryNiche ? { secondaryNiche } : {}),
    talentId,
    supplyTier,
    scope,
    ...(bookingOfferId ? { bookingOfferId } : {}),
  });

  const currentDraft = buildDraft();
  const staminaCost = getProductionStaminaCost(scope);
  const hungerCost = BALANCE.production.hungerCost[scope];
  const estSupplyCost = calculateSupplyCost(creator, currentDraft);
  const canProduce = stamina >= staminaCost && creator.finances.cash >= estSupplyCost;

  const primaryMastery = creator.nicheMastery[primaryNiche] ?? 0;
  const secondaryMastery = secondaryNiche ? creator.nicheMastery[secondaryNiche] ?? 0 : 0;
  const hasSynergy = Boolean(
    secondaryNiche && primaryMastery >= 25 && secondaryMastery >= 25,
  );

  const handleStartManual = () => {
    if (!canProduce) return;
    const res = onDispatch({ type: 'START_PRODUCTION', payload: currentDraft });
    if (!res || res.ok) onClose();
  };

  const handleAutoProduce = () => {
    if (!canProduce) return;
    const res = onDispatch({ type: 'PRODUCE_CONTENT_AUTO', payload: currentDraft });
    if (!res || res.ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A2B3C]/50 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[90dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
              Quay &amp; Dựng Clip Nhanh (1 Phiên)
            </h2>
            <p className="text-[11px] font-semibold text-[#5A6E82]">
              🔥 Trend tháng: <strong className="text-[#C95B3C]">{currentTrend.topicTitle}</strong>
            </p>
          </div>
          <button
            type="button"
            id="btn-close-content-prep"
            onClick={onClose}
            className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        {/* Mode Switcher Strip */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#E6EEF6] bg-[#F4F7FA] px-3 py-2">
          <button
            type="button"
            id="btn-prep-to-filming"
            onClick={onOpenSourceFilming}
            className="rounded-xl border border-[#DCE4EE] bg-white py-1.5 text-[11px] font-extrabold text-[#247A2B]"
          >
            🎬 Quay Source
          </button>
          <button
            type="button"
            id="btn-prep-to-storage"
            onClick={onOpenSourceLibrary}
            className="rounded-xl border border-[#DCE4EE] bg-white py-1.5 text-[11px] font-extrabold text-[#1D72C8]"
          >
            💾 Ổ Cứng ({sourceCount}/{maxStorage})
          </button>
          <button
            type="button"
            className="rounded-xl bg-[#2F7D95] py-1.5 text-[11px] font-extrabold text-white shadow-xs"
          >
            ⚡ Clip Nhanh
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {/* 1. Platform */}
          <div>
            <span className="mb-1.5 block text-xs font-extrabold text-[#1A2B3C]">
              1. Chọn Nền Tảng Đăng Tải
            </span>
            <div className="grid grid-cols-2 gap-2">
              {catalog.platforms.map((p) => {
                const active = platform === p.id;
                const subs = creator.channel.subscribersByPlatform[p.id];
                const monetized = creator.channel.monetizedPlatforms[p.id];
                return (
                  <button
                    key={p.id}
                    type="button"
                    id={`prep-platform-${p.id}`}
                    onClick={() => setPlatform(p.id)}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-[#1D72C8] bg-[#EDF5FD] ring-1 ring-[#1D72C8]'
                        : 'border-[#DCE4EE] bg-white'
                    }`}
                  >
                    <PlatformBadge platform={p.id} />
                    <span className="mt-1.5 text-[11px] font-bold text-[#1A2B3C]">
                      {formatCompactNumber(subs)} / {formatCompactNumber(p.monetizationThreshold)}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        monetized ? 'text-[#2B8A32]' : 'text-[#5A6E82]'
                      }`}
                    >
                      {monetized ? '✓ Đã bật kiếm tiền' : 'Đang nuôi kênh'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Primary Niche */}
          <div>
            <span className="mb-1.5 block text-xs font-extrabold text-[#1A2B3C]">
              2. Ngành Nội Dung Chính
            </span>
            <div className="grid grid-cols-2 gap-2">
              {unlockedNiches.map((nId) => {
                const active = primaryNiche === nId;
                const isHot = currentTrend.hotNiche === nId;
                const isSat = currentTrend.saturatedNiche === nId;
                const mastery = creator.nicheMastery[nId] ?? 0;
                const def = catalog.niches.find((n) => n.id === nId);
                const matchesTalent = def?.favoredTalents.includes(talentId) ?? false;

                return (
                  <button
                    key={nId}
                    type="button"
                    id={`prep-niche-${nId}`}
                    onClick={() => {
                      setPrimaryNiche(nId);
                      if (secondaryNiche === nId) setSecondaryNiche('');
                    }}
                    className={`flex flex-col rounded-xl border p-2 text-left transition ${
                      active
                        ? 'border-[#46B94E] bg-[#EEF9EF] ring-1 ring-[#46B94E]'
                        : 'border-[#DCE4EE] bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <NicheGlyph niche={nId} size={28} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-extrabold text-[#1A2B3C]">
                          {NICHE_VISUAL_META[nId].shortName}
                        </div>
                        <div className="text-[10px] font-semibold text-[#5A6E82]">
                          Mastery {mastery}
                        </div>
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {isHot && (
                        <span className="rounded-full bg-[#FCECE7] px-1.5 py-0.5 text-[9px] font-extrabold text-[#C95B3C]">
                          🔥 Đang Trend
                        </span>
                      )}
                      {matchesTalent && (
                        <span className="rounded-full bg-[#FFF4E3] px-1.5 py-0.5 text-[9px] font-extrabold text-[#AD6319]">
                          ✨ Hợp sở trường
                        </span>
                      )}
                      {isSat && (
                        <span className="rounded-full bg-[#EEF2F6] px-1.5 py-0.5 text-[9px] font-bold text-[#64748B]">
                          ↓ Bão hòa
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Hybrid Niche */}
          {unlockedNiches.length > 1 && (
            <div className="sims-panel-soft p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="select-secondary-niche"
                  className="text-[11px] font-extrabold text-[#1A2B3C]"
                >
                  Ghép Đa Ngành (Hybrid tùy chọn)
                </label>
                {hasSynergy && (
                  <span className="rounded-full bg-[#E9F8EA] px-2 py-0.5 text-[10px] font-extrabold text-[#2B8A32]">
                    🤝 Synergy +15%!
                  </span>
                )}
              </div>
              <select
                id="select-secondary-niche"
                value={secondaryNiche}
                onChange={(e) => setSecondaryNiche(e.target.value as NicheId | '')}
                className="mt-1.5 w-full rounded-xl border border-[#CBD8E6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1A2B3C]"
              >
                <option value="">— Không ghép (Tập trung 1 ngành) —</option>
                {unlockedNiches
                  .filter((n) => n !== primaryNiche)
                  .map((n) => (
                    <option key={n} value={n}>
                      + {NICHE_VISUAL_META[n].shortName} (Mastery {creator.nicheMastery[n] ?? 0})
                    </option>
                  ))}
              </select>
            </div>
          )}

          {/* 3. Talent & Scope */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="select-prep-talent"
                className="mb-1 block text-[11px] font-extrabold text-[#1A2B3C]"
              >
                Sở Trường Áp Dụng
              </label>
              <select
                id="select-prep-talent"
                value={talentId}
                onChange={(e) => setTalentId(e.target.value as PersonalTalentId)}
                className="w-full rounded-xl border border-[#CBD8E6] bg-[#F8FAFC] px-2.5 py-2 text-xs font-bold text-[#1A2B3C]"
              >
                {creator.talents.map((tId) => {
                  const def = catalog.talents.find((t) => t.id === tId);
                  return (
                    <option key={tId} value={tId}>
                      {def?.name ?? tId}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="select-prep-scope"
                className="mb-1 block text-[11px] font-extrabold text-[#1A2B3C]"
              >
                Quy Mô Sản Xuất
              </label>
              <select
                id="select-prep-scope"
                value={scope}
                onChange={(e) => setScope(e.target.value as ProductionScope)}
                className="w-full rounded-xl border border-[#CBD8E6] bg-[#F8FAFC] px-2.5 py-2 text-xs font-bold text-[#1A2B3C]"
              >
                <option value="standard">
                  Clip Thường (-{BALANCE.production.staminaCost.standard} TL)
                </option>
                <option value="ambitious">
                  Dự Án Lớn (-{BALANCE.production.staminaCost.ambitious} TL · +Chất lượng)
                </option>
              </select>
            </div>
          </div>

          {/* Supply Tier Pills */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-extrabold text-[#1A2B3C]">3. Mức Đầu Tư Vật Tư</span>
              <span className="font-bold text-[#C95B3C]">
                ${estSupplyCost} · -{staminaCost} TL · -{hungerCost} No
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {catalog.supplyOptions.map((opt) => {
                const active = supplyTier === opt.tier;
                return (
                  <button
                    key={opt.tier}
                    type="button"
                    id={`prep-supply-${opt.tier}`}
                    onClick={() => setSupplyTier(opt.tier)}
                    className={`rounded-xl border px-2 py-2 text-center transition ${
                      active
                        ? 'border-[#1D72C8] bg-[#EDF5FD] font-extrabold text-[#1D72C8]'
                        : 'border-[#DCE4EE] bg-white font-semibold text-[#5A6E82]'
                    }`}
                  >
                    <div className="text-[11px]">{opt.label}</div>
                    <div className="text-[10px]">+{opt.qualityBonus}đ</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Attach Accepted Booking */}
          {acceptedBookingOffers.length > 0 && (
            <div className="rounded-xl border border-[#E5C199] bg-[#FFF8EE] p-3">
              <label
                htmlFor="select-prep-booking"
                className="block text-xs font-extrabold text-[#9A5B1A]"
              >
                💼 Gắn Hợp Đồng Booking (+Tiền Tài Trợ)
              </label>
              <select
                id="select-prep-booking"
                value={bookingOfferId}
                onChange={(e) => setBookingOfferId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DFBE99] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1A2B3C]"
              >
                <option value="">— Không gắn quảng cáo ở clip này —</option>
                {acceptedBookingOffers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.sponsorName} (+${b.payout} · Khối {b.blockWidth}×{b.blockHeight})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Footer CTAs: Auto vs Manual Mini-game */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-[#E6EEF6] bg-[#F8FAFC] p-3.5">
          <button
            type="button"
            id="btn-produce-auto"
            disabled={!canProduce}
            onClick={handleAutoProduce}
            className="sims-btn-blue rounded-xl py-3 text-xs font-extrabold"
          >
            ⚡ Làm Nhanh (Auto)
          </button>
          <button
            type="button"
            id="btn-start-filming"
            disabled={!canProduce}
            onClick={handleStartManual}
            className="sims-btn-green rounded-xl py-3 text-xs font-extrabold"
          >
            🎬 Bấm Máy Quay ▶
          </button>
        </div>
      </div>
    </div>
  );
}
