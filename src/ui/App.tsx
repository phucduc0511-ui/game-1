import {
  createInitialMetaState,
  createNewRun,
  formatCareerDate,
  getEditGridSize,
} from '@core/index';

/**
 * Minimal Sprint 1 UI shell.
 * Owned by [UI] — replace with MainMenuScreen, RunDashboardScreen, Filming/Block-Edit Mini-games, EndOfRunScreen & LegacyShopScreen.
 */
export function App() {
  const previewMeta = createInitialMetaState();
  const previewRun = createNewRun(previewMeta, {
    creatorName: 'New Creator',
    background: 'student',
    startingNiche: 'gaming',
    startingTalent: 'comedy',
  });
  const dateInfo = formatCareerDate(previewRun.currentMonth);
  const gridSize = getEditGridSize(
    previewRun.creator.equipment.computer,
    previewRun.creator.skills.editing,
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-10">
      <header className="space-y-1">
        <span className="inline-block rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-medium text-indigo-300">
          Sprint 1 · Architecture Ready
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-white">Creator Legacy</h1>
        <p className="text-sm text-slate-400">
          Giả lập cuộc sống &amp; sự nghiệp Content Creator đa ngành, Block-Edit &amp; Roguelite.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="text-slate-400">
            Kiếp #{previewRun.runNumber} · Bảng Edit {gridSize}×{gridSize}
          </span>
          <span className="font-medium text-emerald-400">{dateInfo.label}</span>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs text-slate-400">
          <li>• Logic thuần TypeScript: <code className="text-slate-200">src/core/</code></li>
          <li>• Giao diện Mobile-first: <code className="text-slate-200">src/ui/</code></li>
          <li>• Hợp đồng dữ liệu chung: <code className="text-slate-200">src/types/</code></li>
          <li>• Tài liệu &amp; Backlog: <code className="text-slate-200">docs/</code></li>
        </ul>
      </section>
    </main>
  );
}
