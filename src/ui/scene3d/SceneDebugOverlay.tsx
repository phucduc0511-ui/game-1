import { useEffect, useState } from 'react';

export interface SceneDebugCharacterStatus {
  readonly mode: 'LOADING' | 'GLTF' | 'FALLBACK';
  readonly url: string;
  readonly error?: string;
}

export interface SceneDebugLoadError {
  readonly url: string;
  readonly reason: string;
}

export interface SceneDebugTapInfo {
  readonly time: string;
  readonly targetEl: string;
  readonly raycastResult: string;
}

export interface SceneDebugSnapshot {
  readonly character: SceneDebugCharacterStatus;
  readonly furnitureOk: number;
  readonly furnitureFallback: number;
  readonly furnitureErrors: ReadonlyArray<SceneDebugLoadError>;
  readonly lastTap: SceneDebugTapInfo | null;
  readonly runtimeErrors: ReadonlyArray<string>;
}

/** Returns true ONLY when URL query string contains `debug=1`. */
export function isSceneDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('debug') === '1';
  } catch {
    return false;
  }
}

type Listener = () => void;

const listeners = new Set<Listener>();

let state: SceneDebugSnapshot = {
  character: { mode: 'LOADING', url: '' },
  furnitureOk: 0,
  furnitureFallback: 0,
  furnitureErrors: [],
  lastTap: null,
  runtimeErrors: [],
};

function emit(): void {
  if (!isSceneDebugEnabled()) return;
  for (const fn of listeners) fn();
}

export const sceneDebugTelemetry = {
  resetRoom(): void {
    if (!isSceneDebugEnabled()) return;
    state = {
      ...state,
      character: { mode: 'LOADING', url: '' },
      furnitureOk: 0,
      furnitureFallback: 0,
      furnitureErrors: [],
    };
    emit();
  },

  setCharacter(status: SceneDebugCharacterStatus): void {
    if (!isSceneDebugEnabled()) return;
    state = { ...state, character: status };
    emit();
  },

  recordFurnitureOk(): void {
    if (!isSceneDebugEnabled()) return;
    state = { ...state, furnitureOk: state.furnitureOk + 1 };
    emit();
  },

  recordFurnitureFallback(url?: string, reason?: string): void {
    if (!isSceneDebugEnabled()) return;
    const nextErrors =
      url && reason
        ? [...state.furnitureErrors.filter((e) => e.url !== url), { url, reason }].slice(-5)
        : state.furnitureErrors;
    state = {
      ...state,
      furnitureFallback: state.furnitureFallback + 1,
      furnitureErrors: nextErrors,
    };
    emit();
  },

  recordTap(targetEl: string, raycastResult: string): void {
    if (!isSceneDebugEnabled()) return;
    const now = new Date();
    const time = now.toTimeString().slice(0, 8);
    state = {
      ...state,
      lastTap: { time, targetEl, raycastResult },
    };
    emit();
  },

  recordRuntimeError(msg: string): void {
    if (!isSceneDebugEnabled()) return;
    const trimmed = msg.slice(0, 180);
    state = {
      ...state,
      runtimeErrors: [...state.runtimeErrors.slice(-4), trimmed],
    };
    emit();
  },

  getSnapshot(): SceneDebugSnapshot {
    return state;
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

export function describeHtmlTarget(el: EventTarget | null): string {
  if (!(el instanceof Element)) return String(el ?? 'unknown');
  const tag = el.tagName.toLowerCase();
  const id = el.id ? `#${el.id}` : '';
  const cls =
    typeof el.className === 'string' && el.className.trim()
      ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
      : '';
  return `${tag}${id}${cls}`;
}

/**
 * Lightweight semi-transparent Debug Overlay activated ONLY by `?debug=1` in URL.
 * Displays live GLTF/Fallback status for Character & Furniture, Last Tap HTML target + Raycaster hit,
 * and recent Three.js/GLTF console/window errors with Collapse & Copy Log controls.
 */
export function SceneDebugOverlay() {
  const enabled = isSceneDebugEnabled();
  const [snap, setSnap] = useState<SceneDebugSnapshot>(() => sceneDebugTelemetry.getSnapshot());
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const unsub = sceneDebugTelemetry.subscribe(() => {
      setSnap(sceneDebugTelemetry.getSnapshot());
    });

    // Global pointerdown capture so we see WHICH HTML element actually receives taps (even if HUD blocks canvas)
    const onGlobalPointerDown = (ev: PointerEvent) => {
      const targetDesc = describeHtmlTarget(ev.target);
      const isCanvas = ev.target instanceof HTMLCanvasElement;
      if (!isCanvas) {
        sceneDebugTelemetry.recordTap(targetDesc, 'BLOCKED_BY_HTML (không trúng canvas 3D)');
      }
    };
    window.addEventListener('pointerdown', onGlobalPointerDown, true);

    // Capture Three.js / GLTF / WebGL console.error & window errors
    const origConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      const joined = args
        .map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : String(a)))
        .join(' ');
      if (/three|gltf|glb|webgl|model|404|texture|shader|colormap/i.test(joined)) {
        sceneDebugTelemetry.recordRuntimeError(`[console.error] ${joined}`);
      }
      origConsoleError.apply(console, args);
    };

    const onWinError = (ev: ErrorEvent) => {
      sceneDebugTelemetry.recordRuntimeError(`[window.onerror] ${ev.message || 'Unknown error'}`);
    };
    const onUnhandled = (ev: PromiseRejectionEvent) => {
      const reason = ev.reason instanceof Error ? ev.reason.message : String(ev.reason ?? '');
      if (/three|gltf|glb|webgl|model|fetch|404/i.test(reason)) {
        sceneDebugTelemetry.recordRuntimeError(`[rejection] ${reason}`);
      }
    };

    window.addEventListener('error', onWinError);
    window.addEventListener('unhandledrejection', onUnhandled);

    return () => {
      unsub();
      window.removeEventListener('pointerdown', onGlobalPointerDown, true);
      window.removeEventListener('error', onWinError);
      window.removeEventListener('unhandledrejection', onUnhandled);
      console.error = origConsoleError;
    };
  }, [enabled]);

  if (!enabled) return null;

  const formatLogText = () => {
    const lines = [
      `=== 3D SCENE DEBUG (${window.location.href}) ===`,
      `Viewport: ${window.innerWidth}x${window.innerHeight} | DPR: ${window.devicePixelRatio}`,
      `Character: ${snap.character.mode} | ${snap.character.url}${snap.character.error ? ` | ERR: ${snap.character.error}` : ''}`,
      `Furniture: ${snap.furnitureOk} GLTF OK / ${snap.furnitureFallback} FALLBACK`,
      ...snap.furnitureErrors.map((e, i) => `  Err#${i + 1}: ${e.url} -> ${e.reason}`),
      `Last Tap: ${snap.lastTap ? `[${snap.lastTap.time}] ${snap.lastTap.targetEl} => ${snap.lastTap.raycastResult}` : 'none'}`,
      `Runtime Errors (${snap.runtimeErrors.length}):`,
      ...snap.runtimeErrors.map((e) => `  - ${e}`),
    ];
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatLogText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback if clipboard blocked
    }
  };

  return (
    <div
      id="scene-debug-overlay"
      className="pointer-events-auto fixed bottom-[96px] left-2 z-[70] max-h-[168px] max-w-[260px] overflow-y-auto rounded-xl border border-[#46B94E]/60 bg-[#0F172A]/88 p-2 font-mono text-[9.5px] leading-snug text-[#E2E8F0] shadow-xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-1">
        <span className="font-bold text-[#86EFAC]">🛠 3D Debug (?debug=1)</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-white/25"
          >
            {copied ? '✓ Copied' : 'Copy log'}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-white/25"
          >
            {collapsed ? 'Mở rộng' : 'Thu gọn'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="mt-1.5 space-y-1 break-all">
          <div>
            <span className="text-[#94A3B8]">Character: </span>
            <span
              className={
                snap.character.mode === 'GLTF'
                  ? 'font-bold text-[#4ADE80]'
                  : snap.character.mode === 'FALLBACK'
                    ? 'font-bold text-[#F87171]'
                    : 'text-[#FACC15]'
              }
            >
              {snap.character.mode}
            </span>
            {snap.character.url && (
              <span className="text-[#CBD5E1]"> ({snap.character.url.split('/').pop()})</span>
            )}
            {snap.character.error && (
              <div className="text-[9px] text-[#FCA5A5]">↳ {snap.character.error}</div>
            )}
          </div>

          <div>
            <span className="text-[#94A3B8]">Furniture: </span>
            <span className="font-bold text-[#4ADE80]">{snap.furnitureOk} GLTF OK</span>
            <span> / </span>
            <span className="font-bold text-[#FBBF24]">{snap.furnitureFallback} FALLBACK</span>
            {snap.furnitureErrors.length > 0 && (
              <ul className="mt-0.5 space-y-0.5 text-[9px] text-[#FCA5A5]">
                {snap.furnitureErrors.map((err, idx) => (
                  <li key={`${err.url}-${idx}`}>
                    • {err.url}: {err.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <span className="text-[#94A3B8]">Last Tap: </span>
            {snap.lastTap ? (
              <div>
                <span className="text-[#93C5FD]">[{snap.lastTap.time}]</span>{' '}
                <span className="text-[#FDE68A]">{snap.lastTap.targetEl}</span>
                <div className="text-[#E2E8F0]">↳ {snap.lastTap.raycastResult}</div>
              </div>
            ) : (
              <span className="text-[#64748B]">Chưa chạm</span>
            )}
          </div>

          {snap.runtimeErrors.length > 0 && (
            <div className="border-t border-white/10 pt-1">
              <div className="text-[#FCA5A5]">Errors ({snap.runtimeErrors.length}):</div>
              {snap.runtimeErrors.map((e, i) => (
                <div key={i} className="text-[9px] text-[#FECACA]">
                  • {e}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
