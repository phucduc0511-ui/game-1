import { useCallback, useEffect, useRef, useState } from 'react';
import { FILMING_CONTEXT_DEFINITIONS, scoreContextMiniGame } from '@core/index';
import type { CreatorState, FilmingContext } from '@game-types/index';

export interface ContextMiniGameOutcome {
  readonly performance01: number;
  readonly score: number;
  readonly isCritical: boolean;
}

interface ContextFilmingMiniGamesProps {
  readonly context: FilmingContext;
  readonly creator: CreatorState;
  readonly onComplete: (outcome: ContextMiniGameOutcome) => void;
}

export function ContextFilmingMiniGames({
  context,
  creator,
  onComplete,
}: ContextFilmingMiniGamesProps) {
  const ctxDef = FILMING_CONTEXT_DEFINITIONS[context];
  const finishedRef = useRef(false);

  const finalize = useCallback(
    (performance01: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const clamped = Math.max(0, Math.min(1, performance01));
      const evaluated = scoreContextMiniGame(context, clamped, creator);
      onComplete({
        performance01: clamped,
        score: evaluated.score,
        isCritical: evaluated.isCritical,
      });
    },
    [context, creator, onComplete],
  );

  switch (ctxDef.miniGameId) {
    case 'outdoor_focus':
      return <OutdoorFocusMiniGame onFinish={finalize} />;
    case 'pc_reflex':
      return <PcReflexMiniGame onFinish={finalize} />;
    case 'kitchen_heat':
      return <KitchenHeatMiniGame onFinish={finalize} />;
    case 'studio_pacing':
      return <StudioPacingMiniGame onFinish={finalize} />;
    case 'sofa_noise':
      return <SofaNoiseMiniGame onFinish={finalize} />;
  }
}

/* =========================================================================
 * 1. OUTDOOR FOCUS: Bắt khoảnh khắc vàng (3 quick taps / 6.5s)
 * ========================================================================= */
function OutdoorFocusMiniGame({
  onFinish,
}: {
  readonly onFinish: (performance01: number) => void;
}) {
  const TOTAL_SHOTS = 3;
  const DURATION_MS = 6500;
  const [cursor, setCursor] = useState(0.1);
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS);
  const [shots, setShots] = useState<ReadonlyArray<'gold' | 'good' | 'miss'>>([]);
  const posRef = useRef(0.1);
  const dirRef = useRef<1 | -1>(1);
  const shotsRef = useRef<Array<'gold' | 'good' | 'miss'>>([]);
  const doneRef = useRef(false);

  const commitFinish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const total = shotsRef.current.reduce(
      (sum, s) => sum + (s === 'gold' ? 1 : s === 'good' ? 0.72 : 0.28),
      0,
    );
    const perf = total / TOTAL_SHOTS;
    window.setTimeout(() => onFinish(perf), 260);
  }, [onFinish]);

  useEffect(() => {
    const start = performance.now();
    let last = start;
    let raf = 0;

    const tick = (now: number) => {
      if (doneRef.current) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const elapsed = now - start;
      const remaining = Math.max(0, DURATION_MS - elapsed);
      setTimeLeftMs(remaining);

      const speed = 1.15 + shotsRef.current.length * 0.16;
      let next = posRef.current + dirRef.current * dt * speed;
      if (next >= 0.96) {
        next = 0.96;
        dirRef.current = -1;
      } else if (next <= 0.04) {
        next = 0.04;
        dirRef.current = 1;
      }
      posRef.current = next;
      setCursor(next);

      if (remaining <= 0) {
        commitFinish();
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [commitFinish]);

  const handleSnap = () => {
    if (doneRef.current) return;
    const p = posRef.current;
    const result: 'gold' | 'good' | 'miss' =
      p >= 0.43 && p <= 0.57 ? 'gold' : p >= 0.3 && p <= 0.7 ? 'good' : 'miss';
    shotsRef.current = [...shotsRef.current, result];
    setShots([...shotsRef.current]);
    if (shotsRef.current.length >= TOTAL_SHOTS) {
      commitFinish();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#247A2B]">📷 Bắt Khoảnh Khắc Vàng ({shots.length}/{TOTAL_SHOTS})</span>
        <span className="rounded-full bg-[#EDF9EE] px-2 py-0.5 text-[11px] text-[#247A2B]">
          {(timeLeftMs / 1000).toFixed(1)}s
        </span>
      </div>
      <p className="text-[11px] font-medium text-[#5A6E82]">
        Chạm nút <strong>BẮT NÉT!</strong> đúng lúc khung lấy nét đi qua vùng Xanh / Vàng giữa ống
        kính.
      </p>

      <div className="rounded-2xl border border-[#D4E2EE] bg-[#F4F7FA] p-3">
        <div className="relative h-10 w-full overflow-hidden rounded-xl border border-[#C6D5E5] bg-[#E3ECF5]">
          <div className="absolute bottom-0 top-0 left-[30%] w-[40%] bg-[#46B94E]/75" />
          <div className="absolute bottom-0 top-0 left-[43%] w-[14%] border-x border-white/80 bg-[#D89B62]" />
          <div
            className="absolute -bottom-0.5 -top-0.5 w-2.5 -translate-x-1/2 rounded-full border-2 border-[#1A2B3C] bg-white shadow-sm"
            style={{ left: `${cursor * 100}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-center gap-2">
          {Array.from({ length: TOTAL_SHOTS }).map((_, idx) => {
            const shot = shots[idx];
            return (
              <span
                key={idx}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border ${
                  shot === 'gold'
                    ? 'border-[#D89B62] bg-[#FCF5EC] text-[#9A5B1A]'
                    : shot === 'good'
                      ? 'border-[#46B94E] bg-[#EDF9EE] text-[#267A2D]'
                      : shot === 'miss'
                        ? 'border-[#C95B3C] bg-[#FDF1ED] text-[#9C3F25]'
                        : 'border-[#D8E2EE] bg-white text-[#8FA1B3]'
                }`}
              >
                {shot === 'gold'
                  ? '★ Vàng'
                  : shot === 'good'
                    ? '✓ Chuẩn'
                    : shot === 'miss'
                      ? '✕ Lệch'
                      : `Cảnh ${idx + 1}`}
              </span>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        id="btn-minigame-outdoor-snap"
        disabled={shots.length >= TOTAL_SHOTS}
        onClick={handleSnap}
        className="sims-btn-green w-full rounded-2xl py-4 text-base font-extrabold uppercase tracking-wider"
      >
        📸 BẮT NÉT KHOẢNH KHẮC!
      </button>
    </div>
  );
}

/* =========================================================================
 * 2. PC REFLEX: Phản xạ Highlight PC (4 targets in 6.5s)
 * ========================================================================= */
const PC_PAD_LABELS = ['Pha Combat', 'Góc Facecam', 'Chat Bùng Nổ', 'Highlight Cuối'] as const;

function PcReflexMiniGame({
  onFinish,
}: {
  readonly onFinish: (performance01: number) => void;
}) {
  const TOTAL_ROUNDS = 4;
  const DURATION_MS = 6500;
  const [activePad, setActivePad] = useState<number>(0);
  const [hits, setHits] = useState(0);
  const [round, setRound] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS);
  const [flash, setFlash] = useState<'hit' | 'miss' | null>(null);
  const hitsRef = useRef(0);
  const roundRef = useRef(0);
  const padRef = useRef(0);
  const doneRef = useRef(false);

  const commitFinish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const perf = hitsRef.current / TOTAL_ROUNDS;
    window.setTimeout(() => onFinish(perf), 240);
  }, [onFinish]);

  useEffect(() => {
    const start = performance.now();
    let lastSwap = start;
    const swapInterval = 1450;
    const interval = window.setInterval(() => {
      if (doneRef.current) return;
      const now = performance.now();
      const remaining = Math.max(0, DURATION_MS - (now - start));
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        commitFinish();
        return;
      }
      if (now - lastSwap >= swapInterval) {
        lastSwap = now;
        const nextPad = (padRef.current + 1 + (Math.floor(now) % 3)) % 4;
        padRef.current = nextPad;
        setActivePad(nextPad);
      }
    }, 60);
    return () => window.clearInterval(interval);
  }, [commitFinish]);

  const handleTapPad = (idx: number) => {
    if (doneRef.current) return;
    const isHit = idx === padRef.current;
    roundRef.current += 1;
    setRound(roundRef.current);
    if (isHit) {
      hitsRef.current += 1;
      setHits(hitsRef.current);
      setFlash('hit');
    } else {
      setFlash('miss');
    }
    window.setTimeout(() => setFlash(null), 180);

    if (roundRef.current >= TOTAL_ROUNDS) {
      commitFinish();
      return;
    }
    const nextPad = (idx + 1 + (roundRef.current % 2)) % 4;
    padRef.current = nextPad;
    setActivePad(nextPad);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#1D72C8]">
          🖥️ Phản Xạ Highlight ({hits}/{TOTAL_ROUNDS})
        </span>
        <span className="rounded-full bg-[#EAF3FC] px-2 py-0.5 text-[11px] text-[#1D72C8]">
          {(timeLeftMs / 1000).toFixed(1)}s
        </span>
      </div>
      <p className="text-[11px] font-medium text-[#5A6E82]">
        Chạm nhanh ô đang bật nhãn <strong>★ HIGHLIGHT!</strong> để cắt trọn pha xử lý mãn nhãn.
      </p>

      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#D4E2EE] bg-[#F4F7FA] p-3">
        {PC_PAD_LABELS.map((label, idx) => {
          const isTarget = idx === activePad;
          return (
            <button
              key={label}
              type="button"
              id={`btn-minigame-pc-pad-${idx}`}
              onClick={() => handleTapPad(idx)}
              className={`flex min-h-[78px] flex-col items-center justify-center rounded-xl border-2 p-2 text-center transition active:scale-95 ${
                isTarget
                  ? 'border-[#C95B3C] bg-[#FDF1ED] text-[#9C3F25] shadow-sm'
                  : 'border-[#CFDCE9] bg-white text-[#5A6E82]'
              }`}
            >
              <span className="text-xs font-extrabold">{label}</span>
              <span
                className={`mt-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  isTarget ? 'bg-[#C95B3C] text-white' : 'bg-[#EEF3F8] text-[#7D8F9F]'
                }`}
              >
                {isTarget ? '★ BẤM NGAY!' : 'Đang chờ...'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="text-center text-[11px] font-bold text-[#5A6E82]">
        {flash === 'hit'
          ? '✓ Bắt kịp pha Highlight cực gắt!'
          : flash === 'miss'
            ? '😅 Bấm trượt mất rồi!'
            : `Đã bấm ${round}/${TOTAL_ROUNDS} lượt`}
      </div>
    </div>
  );
}

/* =========================================================================
 * 3. KITCHEN HEAT: Canh nhiệt / lửa (hold/tap for 6s inside green zone)
 * ========================================================================= */
function KitchenHeatMiniGame({
  onFinish,
}: {
  readonly onFinish: (performance01: number) => void;
}) {
  const DURATION_MS = 6000;
  const [heat, setHeat] = useState(55);
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS);
  const [inZonePct, setInZonePct] = useState(100);
  const heatRef = useRef(55);
  const holdingRef = useRef(false);
  const goodMsRef = useRef(0);
  const totalMsRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => {
    const start = performance.now();
    let last = start;
    let raf = 0;

    const tick = (now: number) => {
      if (doneRef.current) return;
      const dtMs = Math.min(50, now - last);
      const dt = dtMs / 1000;
      last = now;

      const delta = holdingRef.current ? 46 * dt : -30 * dt;
      const nextHeat = Math.max(5, Math.min(98, heatRef.current + delta));
      heatRef.current = nextHeat;
      setHeat(nextHeat);

      totalMsRef.current += dtMs;
      if (nextHeat >= 40 && nextHeat <= 76) {
        goodMsRef.current += dtMs;
      }
      setInZonePct(Math.round((goodMsRef.current / Math.max(1, totalMsRef.current)) * 100));

      const remaining = Math.max(0, DURATION_MS - (now - start));
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        doneRef.current = true;
        const perf = goodMsRef.current / Math.max(1, totalMsRef.current);
        window.setTimeout(() => onFinish(perf), 220);
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [onFinish]);

  const inSweetZone = heat >= 40 && heat <= 76;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#C95B3C]">🔥 Canh Lửa &amp; Góc Quay Bếp</span>
        <span className="rounded-full bg-[#FDF1ED] px-2 py-0.5 text-[11px] text-[#9C3F25]">
          {(timeLeftMs / 1000).toFixed(1)}s · Chuẩn {inZonePct}%
        </span>
      </div>
      <p className="text-[11px] font-medium text-[#5A6E82]">
        <strong>Chạm hoặc giữ nút</strong> để giữ thanh nhiệt nằm gọn trong vùng Xanh (40–76°), đừng
        để tắt bếp hay khét chảo!
      </p>

      <div className="rounded-2xl border border-[#D4E2EE] bg-[#F4F7FA] p-3.5">
        <div className="relative h-10 w-full overflow-hidden rounded-xl border border-[#C6D5E5] bg-[#E3ECF5]">
          {/* Ideal Green Cooking Band */}
          <div className="absolute bottom-0 top-0 left-[40%] w-[36%] border-x border-white/80 bg-[#46B94E]/75" />
          {/* Overheat Terracotta Band */}
          <div className="absolute bottom-0 top-0 left-[76%] w-[24%] bg-[#C95B3C]/35" />
          {/* Current Heat Fill */}
          <div
            className="absolute bottom-1 top-1 left-1 rounded-lg transition-none"
            style={{
              width: `${Math.max(4, heat - 2)}%`,
              backgroundColor: inSweetZone ? '#D89B62' : '#C95B3C',
            }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] font-bold">
          <span className="text-[#5A6E82]">Nguội</span>
          <span className={inSweetZone ? 'text-[#267A2D]' : 'text-[#C95B3C]'}>
            {inSweetZone ? '✓ Lửa chuẩn mùi thơm!' : heat > 76 ? '⚠️ Quá lửa!' : '⚠️ Sắp tắt lửa!'}
          </span>
          <span className="text-[#C95B3C]">Cháy khét</span>
        </div>
      </div>

      <button
        type="button"
        id="btn-minigame-kitchen-fire"
        onPointerDown={() => {
          holdingRef.current = true;
        }}
        onPointerUp={() => {
          holdingRef.current = false;
        }}
        onPointerLeave={() => {
          holdingRef.current = false;
        }}
        onClick={() => {
          heatRef.current = Math.min(96, heatRef.current + 12);
          setHeat(heatRef.current);
        }}
        className="sims-btn-brick w-full select-none rounded-2xl py-4 text-base font-extrabold uppercase tracking-wider"
      >
        🔥 GIỮ / BẤM TĂNG LỬA!
      </button>
    </div>
  );
}

/* =========================================================================
 * 4. STUDIO PACING: Nhịp thoại Studio (4 beats in 6.5s)
 * ========================================================================= */
const BEAT_TIMES_MS = [1100, 2500, 3900, 5300] as const;

function StudioPacingMiniGame({
  onFinish,
}: {
  readonly onFinish: (performance01: number) => void;
}) {
  const DURATION_MS = 6500;
  const [elapsedMs, setElapsedMs] = useState(0);
  const [resolved, setResolved] = useState<Record<number, 'good' | 'miss'>>({});
  const elapsedRef = useRef(0);
  const resolvedRef = useRef<Record<number, 'good' | 'miss'>>({});
  const doneRef = useRef(false);

  const commitFinish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const goodCount = Object.values(resolvedRef.current).filter((r) => r === 'good').length;
    const perf = goodCount / BEAT_TIMES_MS.length;
    window.setTimeout(() => onFinish(perf), 240);
  }, [onFinish]);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      if (doneRef.current) return;
      const elapsed = now - start;
      elapsedRef.current = elapsed;
      setElapsedMs(elapsed);

      if (elapsed >= DURATION_MS) {
        commitFinish();
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [commitFinish]);

  const handleTapBeat = () => {
    if (doneRef.current) return;
    const nowMs = elapsedRef.current;
    let bestIdx = -1;
    let bestDiff = Infinity;
    BEAT_TIMES_MS.forEach((t, idx) => {
      if (resolvedRef.current[idx]) return;
      const diff = Math.abs(nowMs - t);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = idx;
      }
    });
    if (bestIdx === -1) return;
    resolvedRef.current = {
      ...resolvedRef.current,
      [bestIdx]: bestDiff <= 420 ? 'good' : 'miss',
    };
    setResolved({ ...resolvedRef.current });

    if (Object.keys(resolvedRef.current).length >= BEAT_TIMES_MS.length) {
      commitFinish();
    }
  };

  const timeLeft = Math.max(0, DURATION_MS - elapsedMs);
  const hitCount = Object.values(resolved).filter((v) => v === 'good').length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#2F7D95]">
          🎙️ Giữ Nhịp Thoại Studio ({hitCount}/{BEAT_TIMES_MS.length})
        </span>
        <span className="rounded-full bg-[#ECF6F9] px-2 py-0.5 text-[11px] text-[#2F7D95]">
          {(timeLeft / 1000).toFixed(1)}s
        </span>
      </div>
      <p className="text-[11px] font-medium text-[#5A6E82]">
        Chạm <strong>ĐỌC NHỊP!</strong> khi từng chấm thoại đi vào khung giữa bảng nhắc chữ.
      </p>

      <div className="rounded-2xl border border-[#D4E2EE] bg-[#F4F7FA] p-3.5">
        <div className="relative h-12 w-full overflow-hidden rounded-xl border border-[#C6D5E5] bg-white">
          {/* Center Vocal Zone */}
          <div className="absolute bottom-0 top-0 left-[42%] w-[16%] border-x-2 border-[#2F7D95] bg-[#ECF6F9]" />
          {BEAT_TIMES_MS.map((targetMs, idx) => {
            const delta = targetMs - elapsedMs;
            const leftPct = 50 + (delta / 1600) * 50;
            const status = resolved[idx];
            if (leftPct < -10 || leftPct > 110) return null;
            return (
              <div
                key={idx}
                className={`absolute top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[10px] font-extrabold text-white ${
                  status === 'good'
                    ? 'border-[#1E4D22] bg-[#46B94E]'
                    : status === 'miss'
                      ? 'border-[#4A251B] bg-[#C95B3C]'
                      : 'border-[#153742] bg-[#2F7D95]'
                }`}
                style={{ left: `${leftPct}%` }}
              >
                {status === 'good' ? '✓' : idx + 1}
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        id="btn-minigame-studio-beat"
        onClick={handleTapBeat}
        className="sims-btn-blue w-full rounded-2xl py-4 text-base font-extrabold uppercase tracking-wider"
      >
        🎙️ BẮT NHỊP THOẠI!
      </button>
    </div>
  );
}

/* =========================================================================
 * 5. SOFA NOISE: Gạt tạp âm Sofa (tap 5 noise bubbles in 6.5s)
 * ========================================================================= */
interface NoiseBubble {
  readonly id: number;
  readonly label: string;
  readonly leftPct: number;
  readonly topPct: number;
  readonly cleared: boolean;
}

const INITIAL_NOISE_BUBBLES: ReadonlyArray<NoiseBubble> = [
  { id: 0, label: '🔊 Tiếng khoan', leftPct: 16, topPct: 18, cleared: false },
  { id: 1, label: '🛵 Tiếng xe máy', leftPct: 68, topPct: 16, cleared: false },
  { id: 2, label: '🔔 Chuông cửa', leftPct: 14, topPct: 66, cleared: false },
  { id: 3, label: '📢 Loa rao', leftPct: 66, topPct: 68, cleared: false },
  { id: 4, label: '🐕 Tiếng chó sủa', leftPct: 40, topPct: 42, cleared: false },
];

function SofaNoiseMiniGame({
  onFinish,
}: {
  readonly onFinish: (performance01: number) => void;
}) {
  const DURATION_MS = 6500;
  const [bubbles, setBubbles] = useState<ReadonlyArray<NoiseBubble>>(INITIAL_NOISE_BUBBLES);
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION_MS);
  const clearedCountRef = useRef(0);
  const doneRef = useRef(false);

  const commitFinish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const perf = clearedCountRef.current / INITIAL_NOISE_BUBBLES.length;
    window.setTimeout(() => onFinish(perf), 220);
  }, [onFinish]);

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      if (doneRef.current) return;
      const remaining = Math.max(0, DURATION_MS - (performance.now() - start));
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        commitFinish();
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [commitFinish]);

  const handleMuteBubble = (id: number) => {
    if (doneRef.current) return;
    setBubbles((prev) =>
      prev.map((b) => {
        if (b.id !== id || b.cleared) return b;
        clearedCountRef.current += 1;
        return { ...b, cleared: true };
      }),
    );
    if (clearedCountRef.current >= INITIAL_NOISE_BUBBLES.length) {
      commitFinish();
    }
  };

  const clearedCount = bubbles.filter((b) => b.cleared).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="text-[#A66E38]">
          🛋️ Gạt Tạp Âm Sofa ({clearedCount}/{INITIAL_NOISE_BUBBLES.length})
        </span>
        <span className="rounded-full bg-[#FCF5EC] px-2 py-0.5 text-[11px] text-[#9A5B1A]">
          {(timeLeftMs / 1000).toFixed(1)}s
        </span>
      </div>
      <p className="text-[11px] font-medium text-[#5A6E82]">
        Chạm nhanh vào tất cả <strong>bong bóng tạp âm</strong> để giữ giọng thu podcast thật sạch!
      </p>

      <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-[#D4E2EE] bg-[#F5EBE0]">
        {/* Mic Anchor */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#2F7D95] bg-white text-lg shadow-xs">
          🎙️
        </div>

        {bubbles.map((b) =>
          b.cleared ? null : (
            <button
              key={b.id}
              type="button"
              id={`btn-minigame-sofa-noise-${b.id}`}
              onClick={() => handleMuteBubble(b.id)}
              style={{ left: `${b.leftPct}%`, top: `${b.topPct}%` }}
              className="absolute rounded-full border-2 border-[#9C3F25] bg-[#FDF1ED] px-2.5 py-1.5 text-[11px] font-extrabold text-[#9C3F25] shadow-sm transition active:scale-90"
            >
              {b.label} ✕
            </button>
          ),
        )}
      </div>

      <div className="text-center text-[11px] font-bold text-[#2F7D95]">
        {clearedCount >= INITIAL_NOISE_BUBBLES.length
          ? '✓ Phòng thu yên tĩnh hoàn hảo!'
          : `Còn ${INITIAL_NOISE_BUBBLES.length - clearedCount} tạp âm cần gạt`}
      </div>
    </div>
  );
}
