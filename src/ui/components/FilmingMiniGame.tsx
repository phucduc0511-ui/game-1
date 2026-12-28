import { useEffect, useRef, useState } from 'react';
import type {
  ActiveProductionSession,
  EnvironmentTier,
  GameAction,
  TimingBarChallenge,
} from '@game-types/index';
import {
  FILMING_CONTEXT_META,
  NICHE_VISUAL_META,
  PlatformBadge,
  STUDIO_SCENE_BY_TIER,
} from '@ui/components/SimsIcon';

interface FilmingMiniGameProps {
  readonly session: ActiveProductionSession;
  readonly environmentTier: EnvironmentTier;
  readonly onDispatch: (action: GameAction) => void;
}

export function FilmingMiniGame({
  session,
  environmentTier,
  onDispatch,
}: FilmingMiniGameProps) {
  const challenge = session.filmingChallenge;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/60 p-3 backdrop-blur-xs">
      <div className="sims-panel animate-sheet-up w-full max-w-[410px] overflow-hidden">
        {/* Studio Viewfinder Header */}
        <div className="relative h-28 w-full overflow-hidden">
          <img
            src={STUDIO_SCENE_BY_TIER[environmentTier]}
            alt="Phòng quay"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A2B3C]/85 via-[#1A2B3C]/30 to-transparent" />
          <div className="absolute left-3 right-3 top-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C95B3C] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
              REC · Bước 1/2: Pha Quay
            </span>
            <PlatformBadge platform={session.draft.platform} />
          </div>
          <div className="absolute bottom-2.5 left-3 right-3 text-white">
            <div className="flex items-center gap-1.5 text-xs font-semibold opacity-95">
              <span>Chủ đề: {NICHE_VISUAL_META[session.draft.primaryNiche].shortName}</span>
              {session.filmingContext && (
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                  {FILMING_CONTEXT_META[session.filmingContext].shortLabel}
                </span>
              )}
            </div>
            <h2 className="text-sm font-extrabold">{challenge.title}</h2>
          </div>
        </div>

        {/* Challenge Body */}
        {challenge.kind === 'timing_bar' ? (
          <TimingBarView
            challenge={challenge}
            onHit={(hitPosition) =>
              onDispatch({
                type: 'SUBMIT_FILMING',
                payload: { kind: 'timing_bar', hitPosition },
              })
            }
          />
        ) : (
          <div className="space-y-3 p-4">
            <p className="text-xs font-medium leading-relaxed text-[#465A6E]">
              {challenge.prompt}
            </p>
            <div className="space-y-2">
              {challenge.options.map((opt, index) => {
                const isDrama = Boolean(opt.filmAsDrama);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    id={`btn-incident-opt-${index}`}
                    onClick={() =>
                      onDispatch({
                        type: 'SUBMIT_FILMING',
                        payload: { kind: 'studio_incident', optionId: opt.id },
                      })
                    }
                    className={`flex w-full flex-col items-start rounded-xl p-3 text-left ${
                      isDrama ? 'sims-btn-brick' : 'sims-btn-ghost'
                    }`}
                  >
                    {isDrama && (
                      <span className="mb-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                        🎬 Quay luôn làm hậu trường · Lưu Source Drama!
                      </span>
                    )}
                    <span
                      className={`text-xs font-extrabold ${
                        isDrama ? 'text-white' : 'text-[#1D72C8]'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <span
                      className={`mt-0.5 text-[11px] font-semibold ${
                        isDrama ? 'text-white/90' : 'text-[#2E8535]'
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
      </div>
    </div>
  );
}

function TimingBarView({
  challenge,
  onHit,
}: {
  readonly challenge: TimingBarChallenge;
  readonly onHit: (pos: number) => void;
}) {
  const [cursor, setCursor] = useState<number>(0.08);
  const [lockedResult, setLockedResult] = useState<'gold' | 'sweet' | 'miss' | null>(null);
  const posRef = useRef<number>(0.08);
  const dirRef = useRef<1 | -1>(1);
  const lockedRef = useRef<boolean>(false);

  useEffect(() => {
    let lastTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      if (lockedRef.current) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      let next = posRef.current + dirRef.current * dt * 1.05;
      if (next >= 0.98) {
        next = 0.98;
        dirRef.current = -1;
      } else if (next <= 0.02) {
        next = 0.02;
        dirRef.current = 1;
      }
      posRef.current = next;
      setCursor(next);
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  const handleCapture = () => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    const hit = posRef.current;
    if (hit >= challenge.goldSpotStart && hit <= challenge.goldSpotEnd) {
      setLockedResult('gold');
    } else if (hit >= challenge.sweetSpotStart && hit <= challenge.sweetSpotEnd) {
      setLockedResult('sweet');
    } else {
      setLockedResult('miss');
    }
    window.setTimeout(() => {
      onHit(hit);
    }, 320);
  };

  return (
    <div className="space-y-4 p-4">
      <p className="text-xs font-medium text-[#4A5E72]">{challenge.prompt}</p>

      {/* Timing Bar Track */}
      <div className="rounded-2xl border border-[#D8E2EE] bg-[#F4F7FA] p-3.5">
        <div className="relative h-9 w-full overflow-hidden rounded-xl border border-[#C6D5E5] bg-[#E3ECF5]">
          {/* Green Sweet Spot */}
          <div
            className="absolute bottom-0 top-0 bg-[#46B94E]/80"
            style={{
              left: `${challenge.sweetSpotStart * 100}%`,
              width: `${(challenge.sweetSpotEnd - challenge.sweetSpotStart) * 100}%`,
            }}
          />
          {/* Warm Gold Critical Spot */}
          <div
            className="absolute bottom-0 top-0 border-x border-white/70 bg-[#D89B62]"
            style={{
              left: `${challenge.goldSpotStart * 100}%`,
              width: `${(challenge.goldSpotEnd - challenge.goldSpotStart) * 100}%`,
            }}
          />
          {/* Moving Needle */}
          <div
            className="absolute -top-0.5 -bottom-0.5 w-2 -translate-x-1/2 rounded-full border border-[#1A2B3C] bg-white shadow-md"
            style={{ left: `${cursor * 100}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-[#5A6E82]">
          <span>Lệch nhịp</span>
          <span className="text-[#2D8B34]">■ Vùng Chuẩn</span>
          <span className="text-[#AD6724]">■ Khoảnh Khắc Vàng</span>
        </div>
      </div>

      {lockedResult && (
        <div
          className={`rounded-xl py-1.5 text-center text-xs font-extrabold ${
            lockedResult === 'gold'
              ? 'bg-[#FFF4E2] text-[#A55E16]'
              : lockedResult === 'sweet'
                ? 'bg-[#E9F8EA] text-[#287D2F]'
                : 'bg-[#FCEEE9] text-[#A64023]'
          }`}
        >
          {lockedResult === 'gold'
            ? '🌟 KHOẢNH KHẮC VÀNG XUẤT SẮC!'
            : lockedResult === 'sweet'
              ? '✓ BẮT NHỊP QUAY RẤT TỐT!'
              : '😅 Hơi rung tay nhưng vẫn lấy được cảnh!'}
        </div>
      )}

      <button
        type="button"
        id="btn-timing-capture"
        disabled={lockedResult !== null}
        onClick={handleCapture}
        className="sims-btn-green w-full rounded-2xl py-4 text-base font-extrabold uppercase tracking-wider"
      >
        🎥 BẤM QUAY!
      </button>
    </div>
  );
}
