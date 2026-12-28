import type { LineageNode } from '../data/llmLineageData';

interface HeaderOverlayProps {
  activeMilestone: LineageNode;
  isPlaying: boolean;
  progress: number;
  visibleCount: number;
  totalCount: number;
  crossBorderCount: number;
  isHudHidden: boolean;
}

export function HeaderOverlay({
  activeMilestone,
  isPlaying,
  progress,
  visibleCount,
  totalCount,
  crossBorderCount,
  isHudHidden,
}: HeaderOverlayProps) {
  return (
    <header
      className={`pointer-events-none fixed top-3 left-3 z-20 max-w-[calc(100vw-24px)] transition-opacity duration-200 sm:top-5 sm:left-5 sm:max-w-md ${
        isHudHidden ? 'opacity-35' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-auto rounded-xl border border-white/10 bg-[#0b101d]/90 px-3 py-2 shadow-lg sm:px-4 sm:py-3">
        <h1 className="font-display text-base font-semibold tracking-tight text-slate-50 sm:text-xl">
          How LLMs Build on Each Other
        </h1>

        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-sky-300">
            <span
              className="inline-block h-2 w-2 rounded-xs bg-sky-400"
              aria-hidden="true"
            />
            U.S. organizations
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-300">
            <span
              className="inline-block h-2 w-2 rounded-xs bg-rose-400"
              aria-hidden="true"
            />
            Chinese organizations
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-2 border-t border-white/8 pt-2 text-xs text-slate-300">
          <span
            className="font-mono-tabular font-semibold text-amber-300"
            data-testid="active-date-readout"
          >
            {activeMilestone.dateLabel}
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="truncate font-medium text-slate-100">
            {isPlaying || progress < 0.99
              ? activeMilestone.name
              : `${visibleCount}/${totalCount} milestones · ${crossBorderCount} cross-border links`}
          </span>
        </div>
      </div>
    </header>
  );
}
