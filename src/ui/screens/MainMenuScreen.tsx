import { useState } from 'react';
import { formatCareerDate } from '@core/index';
import type {
  GameCatalog,
  MetaSaveState,
  NewRunOptions,
  NicheId,
  PersonalTalentId,
  RunState,
  StartingBackgroundId,
} from '@game-types/index';
import { LegacyBonusSummary } from '@ui/components/LegacyBonusSummary';
import {
  AVATAR_BY_MOOD,
  DockSvgIcon,
  NicheGlyph,
  PlumbobIcon,
  STUDIO_SCENE_BY_TIER,
  formatCompactNumber,
} from '@ui/components/SimsIcon';

interface MainMenuScreenProps {
  readonly catalog: GameCatalog;
  readonly metaState: MetaSaveState;
  readonly existingRun: RunState | null;
  readonly unlockedNiches: ReadonlyArray<NicheId>;
  readonly onStartNewRun: (options: NewRunOptions) => void;
  readonly onContinueRun: () => void;
  readonly onOpenLegacyShop: () => void;
}

export function MainMenuScreen({
  catalog,
  metaState,
  existingRun,
  unlockedNiches,
  onStartNewRun,
  onContinueRun,
  onOpenLegacyShop,
}: MainMenuScreenProps) {
  const [creatorName, setCreatorName] = useState<string>('Minh Creator');
  const [background, setBackground] = useState<StartingBackgroundId>('student');
  const [startingNiche, setStartingNiche] = useState<NicheId>('gaming');
  const [startingTalent, setStartingTalent] = useState<PersonalTalentId>('comedy');

  const selectedNicheDef = catalog.niches.find((n) => n.id === startingNiche);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNewRun({
      creatorName: creatorName.trim() || 'Minh Creator',
      background,
      startingNiche: unlockedNiches.includes(startingNiche) ? startingNiche : 'gaming',
      startingTalent,
    });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col gap-3.5 bg-[#F4F7FA] px-3.5 pb-6 pt-3.5">
      {/* Sims 4 Launcher Header */}
      <header className="sims-panel flex items-center justify-between px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <PlumbobIcon className="h-9 w-9 shrink-0" />
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-[#1A2B3C]">
              CREATOR <span className="text-[#46B94E]">LEGACY</span>
            </h1>
            <p className="text-[11px] font-medium text-[#5A6E82]">
              Giả lập Đời sống · Block-Edit · Roguelite
            </p>
          </div>
        </div>

        <button
          type="button"
          id="btn-header-legacy-shop"
          onClick={onOpenLegacyShop}
          className="sims-circle-dock-btn h-10 w-10 bg-[#D89B62]"
          title="Cửa hàng Cây Kế Thừa"
        >
          <DockSvgIcon kind="shop" className="h-5 w-5" />
        </button>
      </header>

      {/* Hero Visual Card (Warm Comic Studio + Sims Avatar) */}
      <section className="sims-panel relative overflow-hidden p-0">
        <div className="relative h-36 w-full overflow-hidden">
          <img
            src={STUDIO_SCENE_BY_TIER[2]}
            alt="Góc phòng quay Creator"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A2B3C]/80 via-[#1A2B3C]/20 to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src={AVATAR_BY_MOOD.inspired}
                alt="Creator Avatar"
                className="h-13 w-13 rounded-2xl border-2 border-white object-cover shadow-md"
              />
              <div className="text-white">
                <span className="inline-block rounded-full bg-[#46B94E] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                  {catalog.config.maxYears ?? 5} Năm · {catalog.config.daysPerMonth ?? 28} Ngày/Tháng
                </span>
                <p className="mt-0.5 text-sm font-bold leading-snug">
                  Từ phòng trọ nhỏ đến Studio đỉnh cao
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Continue Existing Run Card */}
      {existingRun && !existingRun.isEnded && (
        <section className="sims-panel border-[#B9D6F2] bg-white p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#1D72C8]">
                Đang lưu dở · Kiếp #{existingRun.runNumber}
              </div>
              <div className="truncate text-sm font-extrabold text-[#1A2B3C]">
                {existingRun.creator.name} ·{' '}
                {formatCareerDate(existingRun.currentMonth, existingRun.currentDay ?? 1).label}
              </div>
              <div className="mt-0.5 text-xs text-[#5A6E82]">
                ${existingRun.creator.finances.cash.toLocaleString('vi-VN')} ·{' '}
                {formatCompactNumber(existingRun.creator.channel.totalSubscribers)} Sub · Thể lực{' '}
                {Math.round(existingRun.creator.vitals.stamina ?? existingRun.creator.vitals.energy)}
                /100
              </div>
            </div>
            <button
              type="button"
              id="btn-continue-saved-run"
              onClick={onContinueRun}
              className="sims-btn-blue shrink-0 rounded-xl px-3.5 py-2.5 text-xs font-extrabold"
            >
              TIẾP TỤC ▶
            </button>
          </div>
        </section>
      )}

      {/* Legacy Bonus Summary */}
      <LegacyBonusSummary
        metaState={metaState}
        metaUpgrades={catalog.metaUpgrades}
        onOpenLegacyShop={onOpenLegacyShop}
      />

      {/* New Run Creator Builder Form */}
      <form onSubmit={handleSubmit} className="sims-panel flex flex-col gap-4 p-4">
        <div className="border-b border-[#E6EEF6] pb-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
            Khởi Tạo Kiếp Sự Nghiệp Mới (#{metaState.totalRunsCompleted + 1})
          </h2>
        </div>

        {/* Name Input */}
        <div>
          <label
            htmlFor="input-creator-name"
            className="mb-1 block text-xs font-bold text-[#1A2B3C]"
          >
            Tên Kênh / Nghệ Danh Creator
          </label>
          <input
            id="input-creator-name"
            type="text"
            maxLength={28}
            value={creatorName}
            onChange={(e) => setCreatorName(e.target.value)}
            placeholder="Nhập tên Creator của bạn..."
            className="w-full rounded-xl border border-[#CBD8E6] bg-[#F4F7FA] px-3 py-2 text-sm font-semibold text-[#1A2B3C] outline-none transition focus:border-[#1D72C8] focus:bg-white"
          />
        </div>

        {/* 1. Starting Background */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-bold text-[#1A2B3C]">1. Hoàn Cảnh Xuất Phát</span>
            <span className="text-[11px] text-[#5A6E82]">
              Ảnh hưởng Thể lực mỗi ngày &amp; thu nhập
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {catalog.backgrounds.map((bg) => {
              const active = background === bg.id;
              const reserved = bg.reservedStaminaPerDay ?? 0;
              return (
                <button
                  key={bg.id}
                  type="button"
                  id={`select-bg-${bg.id}`}
                  onClick={() => setBackground(bg.id)}
                  className={`flex flex-col rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-[#1D72C8] bg-[#EDF5FD] ring-1 ring-[#1D72C8]'
                      : 'border-[#DCE4EE] bg-[#F9FBFD] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#1A2B3C]">{bg.name}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-[#CFE0F0] bg-white px-2 py-0.5 text-[10px] font-bold text-[#1D72C8]">
                        {reserved > 0 ? `-${reserved} TL/ngày` : '100% Thể lực'}
                      </span>
                      {bg.monthlySalary > 0 && (
                        <span className="rounded-full bg-[#E9F8EA] px-2 py-0.5 text-[10px] font-bold text-[#277D2E]">
                          +${bg.monthlySalary}/th
                        </span>
                      )}
                      {bg.courseCostMultiplier < 1 && (
                        <span className="rounded-full bg-[#ECF6F9] px-2 py-0.5 text-[10px] font-bold text-[#216175]">
                          -{Math.round((1 - bg.courseCostMultiplier) * 100)}% Học phí
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#5A6E82]">
                    {bg.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Starting Niche */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-bold text-[#1A2B3C]">2. Ngành Nội Dung Mở Màn</span>
            <span className="text-[11px] text-[#5A6E82]">
              Đã mở {unlockedNiches.length}/{catalog.niches.length} ngành
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {catalog.niches.map((niche) => {
              const isUnlocked = unlockedNiches.includes(niche.id);
              const active = startingNiche === niche.id;
              return (
                <button
                  key={niche.id}
                  type="button"
                  id={`select-niche-${niche.id}`}
                  disabled={!isUnlocked}
                  onClick={() => setStartingNiche(niche.id)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                    !isUnlocked
                      ? 'cursor-not-allowed border-[#E4EBF3] bg-[#F1F5F9] opacity-60'
                      : active
                        ? 'border-[#46B94E] bg-[#EDF9EE] ring-1 ring-[#46B94E]'
                        : 'border-[#DCE4EE] bg-white hover:bg-[#F7FAFD]'
                  }`}
                >
                  <NicheGlyph niche={niche.id} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[#1A2B3C]">{niche.name}</div>
                    <div className="truncate text-[10px] font-medium text-[#5A6E82]">
                      {isUnlocked ? `Vật tư ~$${niche.baseSupplyCost}` : '🔒 Mở ở Di Sản'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          {selectedNicheDef && (
            <p className="mt-1.5 rounded-lg bg-[#F4F7FA] px-2.5 py-1.5 text-[11px] text-[#5A6E82]">
              <strong className="text-[#1A2B3C]">{selectedNicheDef.name}:</strong>{' '}
              {selectedNicheDef.description}
            </p>
          )}
        </div>

        {/* 3. Starting Personal Talent */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-bold text-[#1A2B3C]">3. Sở Trường Cá Nhân</span>
            <span className="text-[11px] text-[#5A6E82]">Tạo chất riêng cho kênh</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {catalog.talents.map((talent) => {
              const active = startingTalent === talent.id;
              const matchesSelectedNiche =
                selectedNicheDef?.favoredTalents.includes(talent.id) ?? false;
              return (
                <button
                  key={talent.id}
                  type="button"
                  id={`select-talent-${talent.id}`}
                  onClick={() => setStartingTalent(talent.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? 'border-[#1D72C8] bg-[#EDF5FD] ring-1 ring-[#1D72C8]'
                      : 'border-[#DCE4EE] bg-white hover:bg-[#F7FAFD]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#1A2B3C]">{talent.name}</span>
                      {matchesSelectedNiche && (
                        <span className="rounded-full bg-[#FFF3E0] px-2 py-0.5 text-[10px] font-bold text-[#B3651B]">
                          ✨ Hợp {selectedNicheDef?.name}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#5A6E82]">{talent.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Signature Sims 4 Green PLAY CTA */}
        <button
          type="submit"
          id="btn-start-new-run"
          className="sims-btn-green mt-1 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
        >
          <span>BẮT ĐẦU KIẾP MỚI</span>
          <span aria-hidden="true">▶</span>
        </button>
      </form>
    </div>
  );
}
