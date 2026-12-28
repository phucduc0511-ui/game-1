import { useMemo, useState } from 'react';
import {
  FILMING_CONTEXT_DEFINITIONS,
  getMatchingFilmingIncidents,
} from '@core/index';
import type {
  ActionResult,
  FilmingContext,
  FilmingIncident,
  GameAction,
  GameCatalog,
  NicheId,
  RunState,
  SourceRole,
  StudioIncidentOption,
  SupplyTier,
} from '@game-types/index';
import {
  ContextFilmingMiniGames,
  type ContextMiniGameOutcome,
} from '@ui/components/ContextFilmingMiniGames';
import {
  FILMING_CONTEXT_META,
  NICHE_VISUAL_META,
  NicheGlyph,
  SOURCE_ROLE_META,
} from '@ui/components/SimsIcon';

interface SourceFilmingModalProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onDispatch: (action: GameAction) => ActionResult | null | void;
  readonly onOpenStorage: () => void;
  readonly onOpenQuickClip: () => void;
  readonly onClose: () => void;
}

const CONTEXT_ORDER: ReadonlyArray<FilmingContext> = [
  'pc_desk',
  'studio_tripod',
  'kitchen',
  'sofa',
  'outdoor_trip',
];

const SELECTABLE_ROLES: ReadonlyArray<Exclude<SourceRole, 'booking' | 'drama'>> = [
  'hook',
  'aroll',
  'broll',
  'audio',
  'outdoor',
];

type FilmingStep = 'setup' | 'minigame' | 'incident' | 'saved';

export function SourceFilmingModal({
  runState,
  catalog,
  onDispatch,
  onOpenStorage,
  onOpenQuickClip,
  onClose,
}: SourceFilmingModalProps) {
  const { creator, unlockedNiches, currentTrend } = runState;
  const maxStorage = catalog.config.maxSourceStorage ?? 12;
  const currentStorage = runState.sourceLibrary?.length ?? 0;
  const isStorageFull = currentStorage >= maxStorage;
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;

  const [step, setStep] = useState<FilmingStep>('setup');
  const [context, setContext] = useState<FilmingContext>('pc_desk');
  const [niche, setNiche] = useState<NicheId>(
    unlockedNiches.includes(currentTrend.hotNiche)
      ? currentTrend.hotNiche
      : creator.startingNiche,
  );
  const [role, setRole] = useState<Exclude<SourceRole, 'booking' | 'drama'>>('hook');
  const [supplyTier, setSupplyTier] = useState<SupplyTier>('standard');
  const [miniOutcome, setMiniOutcome] = useState<ContextMiniGameOutcome | null>(null);
  const [savedAsDrama, setSavedAsDrama] = useState(false);

  const ctxDef = FILMING_CONTEXT_DEFINITIONS[context];
  const nicheDef = catalog.niches.find((n) => n.id === niche);
  const supplyOpt = catalog.supplyOptions.find((s) => s.tier === supplyTier);

  const estSupplyCost = Math.max(
    0,
    Math.round(
      (nicheDef?.baseSupplyCost ?? 40) *
        0.65 *
        (supplyOpt?.costMultiplier ?? 1) *
        creator.passiveModifiers.supplyCostMultiplier,
    ),
  );
  const totalCashCost = estSupplyCost + ctxDef.travelCost;
  const daysSpent =
    context === 'outdoor_trip'
      ? niche === 'travel' || supplyTier === 'premium'
        ? 2
        : 1
      : ctxDef.baseDaysCost;

  const canStart =
    !isStorageFull && stamina >= ctxDef.staminaCost && creator.finances.cash >= totalCashCost;

  // Context-strict incident picked deterministically from src/core
  const matchedIncident: FilmingIncident | null = useMemo(() => {
    const list = getMatchingFilmingIncidents(context, niche);
    if (list.length === 0) return null;
    const seedIdx =
      Math.abs(
        runState.rngState +
          runState.currentMonth * 7 +
          (runState.currentDay ?? 1) * 13 +
          currentStorage * 5,
      ) % list.length;
    return list[seedIdx] ?? list[0] ?? null;
  }, [context, niche, runState.rngState, runState.currentMonth, runState.currentDay, currentStorage]);

  const handleContextChange = (nextCtx: FilmingContext) => {
    setContext(nextCtx);
    if (nextCtx === 'outdoor_trip') {
      setRole('outdoor');
    } else if (nextCtx === 'sofa') {
      setRole('audio');
    }
  };

  const handleMiniGameComplete = (outcome: ContextMiniGameOutcome) => {
    setMiniOutcome(outcome);
    if (matchedIncident) {
      setStep('incident');
    } else {
      const res = onDispatch({
        type: 'FILM_SOURCE',
        payload: {
          context,
          niche,
          role,
          supplyTier,
          miniGameScore: outcome.score,
        },
      });
      if (!res || res.ok) {
        setSavedAsDrama(false);
        setStep('saved');
      }
    }
  };

  const handleResolveIncidentOption = (opt: StudioIncidentOption) => {
    const finalRole: SourceRole = opt.filmAsDrama ? 'drama' : role;
    const res = onDispatch({
      type: 'FILM_SOURCE',
      payload: {
        context,
        niche,
        role: finalRole,
        supplyTier,
        ...(miniOutcome ? { miniGameScore: miniOutcome.score } : {}),
        incidentScoreBonus: opt.scoreBonus,
        incidentEnergyDelta: opt.energyDelta,
        incidentStressDelta: opt.stressDelta,
      },
    });
    if (!res || res.ok) {
      setSavedAsDrama(Boolean(opt.filmAsDrama));
      setStep('saved');
    }
  };

  const handleShootAnother = () => {
    setMiniOutcome(null);
    setSavedAsDrama(false);
    setStep('setup');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A2B3C]/50 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[92dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
              Đi Quay Source &amp; Ngoại Cảnh
            </h2>
            <p className="text-[11px] font-semibold text-[#5A6E82]">
              Ổ cứng: <strong className={isStorageFull ? 'text-[#C95B3C]' : 'text-[#1A2B3C]'}>{currentStorage}/{maxStorage} ô</strong> · Thể lực{' '}
              <strong>{Math.round(stamina)}/100</strong>
            </p>
          </div>
          <button
            type="button"
            id="btn-close-source-filming"
            onClick={onClose}
            className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        {/* Mode Switcher Strip (only on setup / saved) */}
        {(step === 'setup' || step === 'saved') && (
          <div className="grid grid-cols-3 gap-1.5 border-b border-[#E6EEF6] bg-[#F4F7FA] px-3 py-2">
            <button
              type="button"
              className="rounded-xl bg-[#46B94E] py-1.5 text-[11px] font-extrabold text-white shadow-xs"
            >
              🎬 Quay Source
            </button>
            <button
              type="button"
              id="btn-switch-to-storage"
              onClick={onOpenStorage}
              className="rounded-xl border border-[#DCE4EE] bg-white py-1.5 text-[11px] font-extrabold text-[#1D72C8]"
            >
              💾 Ổ Cứng ({currentStorage}/{maxStorage})
            </button>
            <button
              type="button"
              id="btn-switch-to-quick-clip"
              onClick={onOpenQuickClip}
              className="rounded-xl border border-[#DCE4EE] bg-white py-1.5 text-[11px] font-extrabold text-[#5A6E82]"
            >
              ⚡ Clip Nhanh
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {step === 'setup' && (
            <>
              {isStorageFull && (
                <div className="rounded-xl border border-[#E7B5A7] bg-[#FDF1ED] p-3 text-xs font-bold text-[#9C3F25]">
                  ⚠️ Ổ cứng Source đã đầy ({currentStorage}/{maxStorage} ô). Hãy mở{' '}
                  <button
                    type="button"
                    onClick={onOpenStorage}
                    className="underline font-extrabold text-[#1D72C8]"
                  >
                    Ổ Cứng Source
                  </button>{' '}
                  để dựng video hoặc xóa bớt source cũ!
                </div>
              )}

              {/* 1. Choose 1 of 5 Filming Contexts */}
              <div>
                <span className="mb-1.5 block text-xs font-extrabold text-[#1A2B3C]">
                  1. Chọn Bối Cảnh Quay (5 Địa Điểm)
                </span>
                <div className="space-y-1.5">
                  {CONTEXT_ORDER.map((ctxId) => {
                    const def = FILMING_CONTEXT_DEFINITIONS[ctxId];
                    const meta = FILMING_CONTEXT_META[ctxId];
                    const active = context === ctxId;
                    const isFavored = def.favoredNiches.includes(niche);
                    return (
                      <button
                        key={ctxId}
                        type="button"
                        id={`film-context-${ctxId}`}
                        onClick={() => handleContextChange(ctxId)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-[#1D72C8] bg-[#EDF5FD] ring-1 ring-[#1D72C8]'
                            : 'border-[#DCE4EE] bg-white hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-[#1A2B3C]">
                              {def.label}
                            </span>
                            {def.isOutdoor && (
                              <span className="rounded-full bg-[#EDF9EE] px-1.5 py-0.5 text-[9px] font-extrabold text-[#247A2B]">
                                🌄 Ngoại cảnh (+{def.baseQualityBonus}đ)
                              </span>
                            )}
                            {isFavored && (
                              <span className="rounded-full bg-[#FCF5EC] px-1.5 py-0.5 text-[9px] font-extrabold text-[#A66E38]">
                                ✨ Hợp ngành +{def.favoredNicheBonus}đ
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[10px] font-semibold text-[#5A6E82]">
                            Mini-game: <strong className="text-[#2F7D95]">{meta.miniGameShort}</strong>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-[10px] font-extrabold leading-tight">
                          <div className="text-[#287D2F]">-{def.staminaCost} TL</div>
                          {def.travelCost > 0 && (
                            <div className="text-[#C95B3C]">${def.travelCost} đi lại</div>
                          )}
                          {def.baseDaysCost > 0 && (
                            <div className="text-[#1D72C8]">1–2 ngày</div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Choose Source Role */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#1A2B3C]">
                    2. Vai Trò Source (Xếp kề cạnh Block-Edit)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {SELECTABLE_ROLES.map((r) => {
                    const meta = SOURCE_ROLE_META[r];
                    const active = role === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        id={`film-role-${r}`}
                        onClick={() => setRole(r)}
                        className={`rounded-xl border px-2 py-2 text-left transition ${
                          active
                            ? 'ring-2'
                            : 'border-[#DCE4EE] bg-white'
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: meta.lightBg,
                                borderColor: meta.color,
                                color: meta.color,
                              }
                            : undefined
                        }
                      >
                        <div className="text-xs font-extrabold" style={{ color: meta.color }}>
                          {meta.label}
                        </div>
                        <div className="mt-0.5 text-[9px] font-semibold text-[#5A6E82]">
                          Mã {meta.shortCode}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[10px] font-semibold text-[#5A6E82]">
                  💡 {SOURCE_ROLE_META[role].hint}
                </p>
              </div>

              {/* 3. Niche & Supply Tier */}
              <div>
                <span className="mb-1.5 block text-xs font-extrabold text-[#1A2B3C]">
                  3. Ngành Nội Dung &amp; Vật Tư Quay
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {unlockedNiches.map((nId) => {
                    const active = niche === nId;
                    const isHot = currentTrend.hotNiche === nId;
                    const favoredByCtx = ctxDef.favoredNiches.includes(nId);
                    return (
                      <button
                        key={nId}
                        type="button"
                        id={`film-niche-${nId}`}
                        onClick={() => setNiche(nId)}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                          active
                            ? 'border-[#46B94E] bg-[#EEF9EF] ring-1 ring-[#46B94E]'
                            : 'border-[#DCE4EE] bg-white'
                        }`}
                      >
                        <NicheGlyph niche={nId} size={24} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-extrabold text-[#1A2B3C]">
                            {NICHE_VISUAL_META[nId].shortName}
                          </div>
                          <div className="truncate text-[9px] font-bold text-[#5A6E82]">
                            {isHot ? '🔥 Trend' : favoredByCtx ? '✨ Hợp bối cảnh' : 'Sẵn sàng'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {catalog.supplyOptions.map((opt) => {
                    const active = supplyTier === opt.tier;
                    return (
                      <button
                        key={opt.tier}
                        type="button"
                        id={`film-supply-${opt.tier}`}
                        onClick={() => setSupplyTier(opt.tier)}
                        className={`rounded-xl border px-2 py-1.5 text-center transition ${
                          active
                            ? 'border-[#1D72C8] bg-[#EDF5FD] font-extrabold text-[#1D72C8]'
                            : 'border-[#DCE4EE] bg-white font-semibold text-[#5A6E82]'
                        }`}
                      >
                        <div className="text-[11px]">{opt.label}</div>
                        <div className="text-[9px]">+{Math.round(opt.qualityBonus * 0.5)}đ</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cost Summary Strip */}
              <div className="sims-panel-soft flex flex-wrap items-center justify-between gap-1.5 p-2.5 text-[11px] font-extrabold">
                <span className="text-[#1A2B3C]">Chi phí quay:</span>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      stamina >= ctxDef.staminaCost
                        ? 'bg-[#EDF9EE] text-[#287D2F]'
                        : 'bg-[#FDF1ED] text-[#C95B3C]'
                    }`}
                  >
                    ⚡ -{ctxDef.staminaCost} TL
                  </span>
                  <span className="rounded-full bg-[#FCF5EC] px-2 py-0.5 text-[#A66E38]">
                    🍜 -{ctxDef.hungerCost} No
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      creator.finances.cash >= totalCashCost
                        ? 'bg-[#EAF3FC] text-[#1D72C8]'
                        : 'bg-[#FDF1ED] text-[#C95B3C]'
                    }`}
                  >
                    💵 ${totalCashCost}
                    {ctxDef.travelCost > 0 ? ` (gồm $${ctxDef.travelCost} đi lại)` : ''}
                  </span>
                  {daysSpent > 0 && (
                    <span className="rounded-full bg-[#FDF1ED] px-2 py-0.5 text-[#9C3F25]">
                      📅 Tốn {daysSpent} ngày
                    </span>
                  )}
                </div>
              </div>
            </>
          )}

          {step === 'minigame' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-2 text-[11px] font-extrabold">
                <span className="text-[#1A2B3C]">{ctxDef.label}</span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px]"
                  style={{
                    backgroundColor: SOURCE_ROLE_META[role].lightBg,
                    color: SOURCE_ROLE_META[role].color,
                  }}
                >
                  {SOURCE_ROLE_META[role].label} · {NICHE_VISUAL_META[niche].shortName}
                </span>
              </div>

              <ContextFilmingMiniGames
                context={context}
                creator={creator}
                onComplete={handleMiniGameComplete}
              />
            </div>
          )}

          {step === 'incident' && matchedIncident && (
            <div className="space-y-3">
              {miniOutcome && (
                <div className="flex items-center justify-between rounded-xl border border-[#BFE4C3] bg-[#EDF9EE] px-3 py-2 text-xs font-extrabold text-[#247A2B]">
                  <span>
                    {miniOutcome.isCritical
                      ? '🌟 Pha quay xuất sắc!'
                      : '✓ Hoàn thành mini-game quay!'}
                  </span>
                  <span>Ước tính {miniOutcome.score}/100đ</span>
                </div>
              )}

              <div className="rounded-2xl border border-[#E5B0A1] bg-[#FDF6F3] p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C95B3C]">
                  Sự cố thực tế tại {ctxDef.label}
                </div>
                <h3 className="mt-0.5 text-sm font-extrabold text-[#1A2B3C]">
                  {matchedIncident.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#465A6E]">
                  {matchedIncident.prompt}
                </p>
              </div>

              <div className="space-y-2">
                {matchedIncident.options.map((opt, idx) => {
                  const isDramaOpt = Boolean(opt.filmAsDrama);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      id={`btn-source-incident-opt-${idx}`}
                      onClick={() => handleResolveIncidentOption(opt)}
                      className={`flex w-full flex-col items-start rounded-xl p-3 text-left transition ${
                        isDramaOpt
                          ? 'sims-btn-brick'
                          : 'sims-btn-ghost'
                      }`}
                    >
                      {isDramaOpt && (
                        <span className="mb-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                          🎬 Quay luôn làm hậu trường · Lưu Source Drama!
                        </span>
                      )}
                      <span
                        className={`text-xs font-extrabold ${
                          isDramaOpt ? 'text-white' : 'text-[#1D72C8]'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span
                        className={`mt-0.5 text-[11px] font-semibold ${
                          isDramaOpt ? 'text-white/90' : 'text-[#2E8535]'
                        }`}
                      >
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'saved' && (
            <div className="space-y-3 py-2 text-center">
              <div
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 text-2xl ${
                  savedAsDrama
                    ? 'border-[#9C3F25] bg-[#FDF1ED]'
                    : 'border-[#46B94E] bg-[#EDF9EE]'
                }`}
              >
                {savedAsDrama ? '🎬' : '💾'}
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#1A2B3C]">
                  {savedAsDrama
                    ? 'Đã Lưu Source Drama Hậu Trường!'
                    : 'Đã Lưu Source Vào Ổ Cứng!'}
                </h3>
                <p className="mt-1 text-xs text-[#5A6E82]">
                  Ổ cứng hiện có{' '}
                  <strong className="text-[#1A2B3C]">
                    {currentStorage}/{maxStorage} ô
                  </strong>
                  .{' '}
                  {currentStorage >= 2
                    ? 'Bạn đã đủ 2–4 Source để vào Pha Dựng Block-Edit ngay!'
                    : 'Hãy quay thêm ít nhất 1 Source nữa để ghép thành video (cần 2–4 Source).'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  id="btn-source-shoot-more"
                  disabled={isStorageFull}
                  onClick={handleShootAnother}
                  className="sims-btn-blue rounded-xl py-2.5 text-xs font-extrabold"
                >
                  🎬 Quay Thêm Source
                </button>
                <button
                  type="button"
                  id="btn-source-open-hdd"
                  onClick={onOpenStorage}
                  className="sims-btn-green rounded-xl py-2.5 text-xs font-extrabold"
                >
                  💾 Mở Ổ Cứng ({currentStorage}/{maxStorage})
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Setup Footer CTA */}
        {step === 'setup' && (
          <div className="border-t border-[#E6EEF6] bg-[#F8FAFC] p-3.5">
            <button
              type="button"
              id="btn-start-source-minigame"
              disabled={!canStart}
              onClick={() => setStep('minigame')}
              className="sims-btn-green w-full rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
            >
              🎬 BẮT ĐẦU QUAY ({FILMING_CONTEXT_META[context].shortLabel}) ▶
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
