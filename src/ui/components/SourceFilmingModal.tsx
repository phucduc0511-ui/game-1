import { useEffect, useMemo, useState } from 'react';
import {
  FILMING_CONTEXT_DEFINITIONS,
  getFilmingSessionConfig,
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
  readonly initialContext?: FilmingContext;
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

type BatchUiPhase = 'setup' | 'choose_take_role' | 'minigame' | 'incident' | 'batch_done';

export function SourceFilmingModal({
  runState,
  catalog,
  initialContext,
  onDispatch,
  onOpenStorage,
  onOpenQuickClip,
  onClose,
}: SourceFilmingModalProps) {
  const { creator, unlockedNiches, currentTrend } = runState;
  const activeBatch = runState.activeFilmingBatch ?? null;
  const maxStorage = catalog.config.maxSourceStorage ?? 16;
  const currentStorage = runState.sourceLibrary?.length ?? 0;
  const bufferedTakes = activeBatch?.capturedSources.length ?? 0;
  const totalOccupiedAfterSave = Math.min(maxStorage, currentStorage + bufferedTakes);
  const isStorageFull = totalOccupiedAfterSave >= maxStorage;
  const stamina = creator.vitals.stamina ?? creator.vitals.energy;

  const [phase, setPhase] = useState<BatchUiPhase>(
    activeBatch ? 'choose_take_role' : 'setup',
  );
  const [context, setContext] = useState<FilmingContext>(
    activeBatch?.context ?? initialContext ?? 'pc_desk',
  );
  const [niche, setNiche] = useState<NicheId>(
    activeBatch?.niche ??
      (unlockedNiches.includes(currentTrend.hotNiche)
        ? currentTrend.hotNiche
        : creator.startingNiche),
  );
  const [role, setRole] = useState<Exclude<SourceRole, 'booking' | 'drama'>>(
    (activeBatch?.context ?? initialContext) === 'outdoor_trip'
      ? 'outdoor'
      : (activeBatch?.context ?? initialContext) === 'sofa'
        ? 'audio'
        : 'hook',
  );
  const [supplyTier, setSupplyTier] = useState<SupplyTier>(
    activeBatch?.supplyTier ?? 'standard',
  );
  const [miniOutcome, setMiniOutcome] = useState<ContextMiniGameOutcome | null>(null);
  const [lastSavedCount, setLastSavedCount] = useState<number>(0);

  // Sync phase when activeBatch begins or finishes externally
  useEffect(() => {
    if (activeBatch && phase === 'setup') {
      setContext(activeBatch.context);
      setNiche(activeBatch.niche);
      setSupplyTier(activeBatch.supplyTier);
      setPhase('choose_take_role');
    }
  }, [activeBatch, phase]);

  const effectiveContext = activeBatch?.context ?? context;
  const effectiveNiche = activeBatch?.niche ?? niche;
  const effectiveSupply = activeBatch?.supplyTier ?? supplyTier;

  const ctxDef = FILMING_CONTEXT_DEFINITIONS[effectiveContext];
  const sessionCfg = getFilmingSessionConfig(effectiveContext);
  const nicheDef = catalog.niches.find((n) => n.id === effectiveNiche);
  const supplyOpt = catalog.supplyOptions.find((s) => s.tier === effectiveSupply);

  const setupSupplyCost = Math.max(
    0,
    Math.round(
      (nicheDef?.baseSupplyCost ?? 40) *
        0.5 *
        (supplyOpt?.costMultiplier ?? 1) *
        creator.passiveModifiers.supplyCostMultiplier,
    ),
  );
  const totalStartupCost = sessionCfg.startupCost + setupSupplyCost;
  const canStartBatch =
    currentStorage < maxStorage &&
    stamina >= sessionCfg.startupStaminaCost &&
    creator.finances.cash >= totalStartupCost;

  const canRecordAnotherTake = Boolean(
    activeBatch &&
      activeBatch.completedTakes < activeBatch.maxTakes &&
      totalOccupiedAfterSave < maxStorage &&
      stamina >= sessionCfg.staminaCostPerTake,
  );

  // Context-strict incident picked deterministically from src/core
  const matchedIncident: FilmingIncident | null = useMemo(() => {
    const list = getMatchingFilmingIncidents(effectiveContext, effectiveNiche);
    if (list.length === 0) return null;
    const seedIdx =
      Math.abs(
        runState.rngState +
          runState.currentMonth * 7 +
          (runState.currentDay ?? 1) * 13 +
          (currentStorage + bufferedTakes) * 5,
      ) % list.length;
    return list[seedIdx] ?? list[0] ?? null;
  }, [
    bufferedTakes,
    currentStorage,
    effectiveContext,
    effectiveNiche,
    runState.currentDay,
    runState.currentMonth,
    runState.rngState,
  ]);

  const handleContextChange = (nextCtx: FilmingContext) => {
    setContext(nextCtx);
    if (nextCtx === 'outdoor_trip') {
      setRole('outdoor');
    } else if (nextCtx === 'sofa') {
      setRole('audio');
    }
  };

  const handleStartBatch = () => {
    if (!canStartBatch) return;
    const res = onDispatch({
      type: 'START_FILMING_BATCH',
      payload: { context, niche, supplyTier },
    });
    if (!res || res.ok) {
      setMiniOutcome(null);
      setPhase('choose_take_role');
    }
  };

  const handleMiniGameComplete = (outcome: ContextMiniGameOutcome) => {
    setMiniOutcome(outcome);
    if (matchedIncident) {
      setPhase('incident');
    } else {
      const res = onDispatch({
        type: 'RECORD_BATCH_TAKE',
        payload: {
          context: effectiveContext,
          niche: effectiveNiche,
          role,
          supplyTier: effectiveSupply,
          miniGameScore: outcome.score,
        },
      });
      if (!res || res.ok) {
        setMiniOutcome(null);
        setPhase('choose_take_role');
      }
    }
  };

  const handleResolveIncidentOption = (opt: StudioIncidentOption) => {
    const finalRole: SourceRole = opt.filmAsDrama ? 'drama' : role;
    const res = onDispatch({
      type: 'RECORD_BATCH_TAKE',
      payload: {
        context: effectiveContext,
        niche: effectiveNiche,
        role: finalRole,
        supplyTier: effectiveSupply,
        ...(miniOutcome ? { miniGameScore: miniOutcome.score } : {}),
        incidentScoreBonus: opt.scoreBonus,
        incidentEnergyDelta: opt.energyDelta,
        incidentStressDelta: opt.stressDelta,
      },
    });
    if (!res || res.ok) {
      setMiniOutcome(null);
      // Suggest a distinct next role automatically for smooth multi-take variety!
      const nextRoleMap: Record<
        Exclude<SourceRole, 'booking' | 'drama'>,
        Exclude<SourceRole, 'booking' | 'drama'>
      > = {
        hook: 'aroll',
        aroll: 'broll',
        broll: 'audio',
        audio: 'hook',
        outdoor: 'broll',
      };
      setRole(nextRoleMap[role] ?? 'broll');
      setPhase('choose_take_role');
    }
  };

  const handleFinishAndSaveBatch = () => {
    const saved = activeBatch?.capturedSources.length ?? 0;
    const res = onDispatch({ type: 'FINISH_FILMING_BATCH' });
    if (!res || res.ok) {
      setLastSavedCount(saved);
      setPhase('batch_done');
    }
  };

  const activeTakeNumber = activeBatch
    ? Math.min(activeBatch.maxTakes, activeBatch.completedTakes + 1)
    : 1;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A2B3C]/50 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
              {activeBatch
                ? `Phiên Quay Gộp · ${ctxDef.label}`
                : 'Đi Quay Source & Ngoại Cảnh'}
            </h2>
            <p className="text-[11px] font-semibold text-[#5A6E82]">
              Ổ cứng:{' '}
              <strong className={isStorageFull ? 'text-[#C95B3C]' : 'text-[#1A2B3C]'}>
                {totalOccupiedAfterSave}/{maxStorage} ô
              </strong>{' '}
              · Thể lực <strong>{Math.round(stamina)}/100</strong>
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

        {/* Mode Switcher Strip (only when not mid-batch) */}
        {!activeBatch && (
          <div className="grid grid-cols-3 gap-1.5 border-b border-[#E6EEF6] bg-[#F4F7FA] px-3 py-2">
            <button
              type="button"
              className="rounded-xl bg-[#46B94E] py-1.5 text-[11px] font-extrabold text-white shadow-xs"
            >
              🎬 Quay Gộp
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

        {/* Batch Take Progress Bar (Take 1/3 -> 2/3 -> 3/3) */}
        {activeBatch && (
          <div className="border-b border-[#DCE4EE] bg-[#F4F7FA] px-4 py-2.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="text-[#1D72C8]">
                Tiến trình phiên: Take {activeBatch.completedTakes}/{activeBatch.maxTakes}
              </span>
              <span className="text-[#247A2B]">
                Đã trả phí khởi động 1 lần · +{activeBatch.capturedSources.length} Source
              </span>
            </div>
            <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${activeBatch.maxTakes}, minmax(0, 1fr))` }}>
              {Array.from({ length: activeBatch.maxTakes }).map((_, idx) => {
                const captured = activeBatch.capturedSources[idx];
                const isCurrent = idx === activeBatch.completedTakes;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border px-2 py-1.5 text-center text-[10px] font-extrabold ${
                      captured
                        ? 'border-[#46B94E] bg-[#EDF9EE] text-[#247A2B]'
                        : isCurrent
                          ? 'border-[#1D72C8] bg-[#EAF3FC] text-[#1D72C8]'
                          : 'border-[#DCE4EE] bg-white text-[#8FA1B3]'
                    }`}
                  >
                    <div>Take {idx + 1}/{activeBatch.maxTakes}</div>
                    <div className="mt-0.5 truncate text-[9px]">
                      {captured
                        ? `${SOURCE_ROLE_META[captured.role].label} (${captured.quality}đ)`
                        : isCurrent
                          ? 'Đang chuẩn bị'
                          : 'Chờ quay'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {phase === 'setup' && !activeBatch && (
            <>
              {currentStorage >= maxStorage && (
                <div className="rounded-xl border border-[#E7B5A7] bg-[#FDF1ED] p-3 text-xs font-bold text-[#9C3F25]">
                  ⚠️ Ổ cứng Source đã đầy ({currentStorage}/{maxStorage} ô). Hãy mở{' '}
                  <button
                    type="button"
                    onClick={onOpenStorage}
                    className="font-extrabold text-[#1D72C8] underline"
                  >
                    Ổ Cứng Source
                  </button>{' '}
                  để dựng video hoặc xóa bớt source cũ!
                </div>
              )}

              {/* 1. Choose 1 of 5 Filming Contexts */}
              <div>
                <span className="mb-1.5 block text-xs font-extrabold text-[#1A2B3C]">
                  1. Chọn Bối Cảnh Quay (Trả 1 lần · Quay 2–3 Take)
                </span>
                <div className="space-y-1.5">
                  {CONTEXT_ORDER.map((ctxId) => {
                    const def = FILMING_CONTEXT_DEFINITIONS[ctxId];
                    const cfg = getFilmingSessionConfig(ctxId);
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
                            <span className="rounded-full bg-[#EAF3FC] px-1.5 py-0.5 text-[9px] font-extrabold text-[#1D72C8]">
                              Tối đa {cfg.maxTakes} take
                            </span>
                            {isFavored && (
                              <span className="rounded-full bg-[#FCF5EC] px-1.5 py-0.5 text-[9px] font-extrabold text-[#A66E38]">
                                ✨ Hợp ngành +{def.favoredNicheBonus}đ
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[10px] font-semibold text-[#5A6E82]">
                            Mini-game: <strong className="text-[#2F7D95]">{meta.miniGameShort}</strong>{' '}
                            · Mỗi take -{cfg.staminaCostPerTake} TL
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-[10px] font-extrabold leading-tight">
                          <div className="text-[#287D2F]">Mở -{cfg.startupStaminaCost} TL</div>
                          {cfg.startupCost > 0 && (
                            <div className="text-[#C95B3C]">Phí ${cfg.startupCost}</div>
                          )}
                          <div className="text-[#1D72C8]">
                            {ctxId === 'outdoor_trip' ? '1–2 ngày' : `${cfg.timeSlotsCost} buổi`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Niche & Supply Tier */}
              <div>
                <span className="mb-1.5 block text-xs font-extrabold text-[#1A2B3C]">
                  2. Ngành Nội Dung &amp; Mức Vật Tư Phiên Quay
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

              {/* Startup Cost Summary */}
              <div className="sims-panel-soft flex flex-wrap items-center justify-between gap-1.5 p-2.5 text-[11px] font-extrabold">
                <span className="text-[#1A2B3C]">Phí mở phiên (1 lần):</span>
                <div className="flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      stamina >= sessionCfg.startupStaminaCost
                        ? 'bg-[#EDF9EE] text-[#287D2F]'
                        : 'bg-[#FDF1ED] text-[#C95B3C]'
                    }`}
                  >
                    ⚡ -{sessionCfg.startupStaminaCost} TL
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      creator.finances.cash >= totalStartupCost
                        ? 'bg-[#EAF3FC] text-[#1D72C8]'
                        : 'bg-[#FDF1ED] text-[#C95B3C]'
                    }`}
                  >
                    💵 ${totalStartupCost}
                  </span>
                  <span className="rounded-full bg-[#FCF5EC] px-2 py-0.5 text-[#9A5B1A]">
                    🎥 Tối đa {sessionCfg.maxTakes} Take
                  </span>
                </div>
              </div>
            </>
          )}

          {phase === 'choose_take_role' && activeBatch && (
            <div className="space-y-3">
              {activeBatch.completedTakes >= activeBatch.maxTakes ? (
                <div className="rounded-2xl border border-[#BFE4C3] bg-[#EDF9EE] p-3.5 text-center">
                  <div className="text-sm font-extrabold text-[#247A2B]">
                    🎉 Đã hoàn tất đủ {activeBatch.maxTakes}/{activeBatch.maxTakes} Take!
                  </div>
                  <p className="mt-1 text-xs text-[#485C70]">
                    Bấm nút bên dưới để cất trọn {activeBatch.capturedSources.length} Source vào Ổ
                    Cứng ({totalOccupiedAfterSave}/{maxStorage} ô) và hậu kỳ bất cứ lúc nào.
                  </p>
                </div>
              ) : (
                <>
                  <div className="sims-panel-soft p-3">
                    <div className="flex items-center justify-between text-xs font-extrabold text-[#1A2B3C]">
                      <span>Chọn Vai Trò cho Take {activeTakeNumber}/{activeBatch.maxTakes}</span>
                      <span className="text-[10.5px] text-[#2F7D95]">
                        -{sessionCfg.staminaCostPerTake} TL · -{sessionCfg.hungerCostPerTake} No
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {SELECTABLE_ROLES.map((r) => {
                        const meta = SOURCE_ROLE_META[r];
                        const active = role === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            id={`batch-role-${r}`}
                            onClick={() => setRole(r)}
                            className={`rounded-xl border px-2 py-2 text-left transition ${
                              active ? 'ring-2' : 'border-[#DCE4EE] bg-white'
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
                            <div className="text-[9px] font-semibold text-[#5A6E82]">
                              Mã {meta.shortCode}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[10px] font-semibold text-[#5A6E82]">
                      💡 {SOURCE_ROLE_META[role].hint}
                    </p>
                  </div>

                  {!canRecordAnotherTake && (
                    <div className="rounded-xl border border-[#E7B5A7] bg-[#FDF1ED] px-3 py-2 text-[11px] font-bold text-[#9C3F25]">
                      {totalOccupiedAfterSave >= maxStorage
                        ? `⚠️ Ổ cứng đã chạm trần ${maxStorage}/${maxStorage} ô. Hãy dừng & lưu phiên này.`
                        : `⚠️ Không đủ Thể lực cho take tiếp theo (cần ${sessionCfg.staminaCostPerTake} TL). Bạn có thể bấm Dừng & Lưu để giữ các Source đã quay!`}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {phase === 'minigame' && activeBatch && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-2 text-[11px] font-extrabold">
                <span className="text-[#1A2B3C]">
                  Take {activeTakeNumber}/{activeBatch.maxTakes} · {ctxDef.label}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px]"
                  style={{
                    backgroundColor: SOURCE_ROLE_META[role].lightBg,
                    color: SOURCE_ROLE_META[role].color,
                  }}
                >
                  {SOURCE_ROLE_META[role].label} · {NICHE_VISUAL_META[effectiveNiche].shortName}
                </span>
              </div>

              <ContextFilmingMiniGames
                context={effectiveContext}
                creator={creator}
                onComplete={handleMiniGameComplete}
              />
            </div>
          )}

          {phase === 'incident' && matchedIncident && (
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
                        isDramaOpt ? 'sims-btn-brick' : 'sims-btn-ghost'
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

          {phase === 'batch_done' && !activeBatch && (
            <div className="space-y-3 py-2 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#46B94E] bg-[#EDF9EE] text-2xl">
                💾
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#1A2B3C]">
                  Đã Cất {lastSavedCount} Source Vào Ổ Cứng!
                </h3>
                <p className="mt-1 text-xs text-[#5A6E82]">
                  Ổ cứng hiện có{' '}
                  <strong className="text-[#1A2B3C]">
                    {currentStorage}/{maxStorage} ô
                  </strong>
                  .{' '}
                  {currentStorage >= 2
                    ? 'Bạn có thể mở Ổ Cứng để ghép 2–4 Source vào Bảng Dựng Block-Edit ngay!'
                    : 'Hãy quay thêm Source để đủ 2–4 Source dựng thành video hoàn chỉnh.'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  id="btn-batch-new-session"
                  disabled={currentStorage >= maxStorage}
                  onClick={() => setPhase('setup')}
                  className="sims-btn-blue rounded-xl py-2.5 text-xs font-extrabold"
                >
                  🎬 Mở Phiên Mới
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

        {/* Footer CTAs */}
        {phase === 'setup' && !activeBatch && (
          <div className="border-t border-[#E6EEF6] bg-[#F8FAFC] p-3.5">
            <button
              type="button"
              id="btn-start-source-minigame"
              disabled={!canStartBatch}
              onClick={handleStartBatch}
              className="sims-btn-green w-full rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
            >
              🎬 MỞ PHIÊN QUAY GỘP ({sessionCfg.maxTakes} TAKE) ▶
            </button>
          </div>
        )}

        {phase === 'choose_take_role' && activeBatch && (
          <div className="flex flex-col gap-2 border-t border-[#E6EEF6] bg-[#F8FAFC] p-3.5">
            {activeBatch.completedTakes < activeBatch.maxTakes && (
              <button
                type="button"
                id="btn-record-next-take"
                disabled={!canRecordAnotherTake}
                onClick={() => setPhase('minigame')}
                className="sims-btn-green w-full rounded-2xl py-3 text-sm font-extrabold uppercase tracking-wider"
              >
                🎥 BẤM MÁY TAKE {activeTakeNumber}/{activeBatch.maxTakes} ({SOURCE_ROLE_META[role].label}) ▶
              </button>
            )}
            <button
              type="button"
              id="btn-finish-filming-batch"
              onClick={handleFinishAndSaveBatch}
              className={`${
                activeBatch.completedTakes >= activeBatch.maxTakes
                  ? 'sims-btn-green'
                  : 'sims-btn-blue'
              } w-full rounded-xl py-2.5 text-xs font-extrabold`}
            >
              💾 Dừng &amp; Lưu vào Ổ cứng ({totalOccupiedAfterSave}/{maxStorage})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
