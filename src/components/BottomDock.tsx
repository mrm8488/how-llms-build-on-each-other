import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Layers,
  List,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  LINEAGE_NODES,
  TIMELINE_YEARS,
  type LineageNode,
} from '../data/llmLineageData';
import type { CameraPreset } from '../scene/LineageSceneController';
import type { FilterMode, YearMarker3D } from '../utils/lineageGraph';

interface BottomDockProps {
  progress: number;
  isPlaying: boolean;
  playbackSpeed: number;
  cameraPreset: CameraPreset;
  filter: FilterMode;
  showLabels: boolean;
  explodeArch: boolean;
  isCollapsed: boolean;
  selectedId: string | null;
  yearMarkers: YearMarker3D[];
  onTogglePlay: () => void;
  onReplay: () => void;
  onScrub: (value: number) => void;
  onJumpYear: (year: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onChangeFilter: (filter: FilterMode) => void;
  onToggleLabels: () => void;
  onToggleExplode: () => void;
  onToggleCollapse: () => void;
  onSelectNode: (nodeId: string) => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'top', label: 'Top Map' },
  { id: 'follow', label: 'Follow' },
];

const FILTER_OPTIONS: { id: FilterMode; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'cross-border', label: 'Cross-Border' },
  { id: 'flagships', label: '6 Flagships' },
  { id: 'us', label: 'U.S.' },
  { id: 'china', label: 'China' },
];

export function BottomDock({
  progress,
  isPlaying,
  playbackSpeed,
  cameraPreset,
  filter,
  showLabels,
  explodeArch,
  isCollapsed,
  selectedId,
  yearMarkers,
  onTogglePlay,
  onReplay,
  onScrub,
  onJumpYear,
  onChangeSpeed,
  onChangeCamera,
  onChangeFilter,
  onToggleLabels,
  onToggleExplode,
  onToggleCollapse,
  onSelectNode,
}: BottomDockProps) {
  const [directoryOpen, setDirectoryOpen] = useState(false);

  const flagshipNodes: LineageNode[] = LINEAGE_NODES.filter(
    (n) => n.kind === 'flagship',
  );

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-30 flex w-[min(1040px,95vw)] -translate-x-1/2 flex-col items-center"
      data-testid="bottom-dock-wrapper"
    >
      {/* Collapsible Index / Flagship Quick-Jump Tray (opens upward above dock only on demand) */}
      {directoryOpen && !isCollapsed && (
        <div
          aria-label="Milestone directory"
          className="pointer-events-auto mb-2.5 w-full rounded-xl border border-white/12 bg-[#0b101d]/95 p-3.5 shadow-2xl"
        >
          <div className="mb-2.5 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-slate-200">
              Jump to a flagship architecture or milestone
            </span>
            <button
              type="button"
              onClick={() => setDirectoryOpen(false)}
              className="text-xs text-slate-400 transition-colors hover:text-slate-100"
            >
              Close list
            </button>
          </div>

          {/* 6 Flagship Architectures */}
          <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
            {flagshipNodes.map((n) => {
              const isSelected = selectedId === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onSelectNode(n.id);
                    setDirectoryOpen(false);
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    isSelected
                      ? 'border-amber-400/70 bg-[#1a243d]'
                      : 'border-white/8 bg-[#111829] hover:border-white/20 hover:bg-[#172138]'
                  }`}
                >
                  <div className="truncate text-xs font-semibold text-slate-100">
                    {n.flagship?.displayName ?? n.shortName}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-[10px] text-slate-400">
                    <span className={n.region === 'us' ? 'text-sky-300' : 'text-rose-300'}>
                      {n.region === 'us' ? 'US' : 'CN'}
                    </span>{' '}
                    · {n.flagship?.totalParamsLabel.replace(' total', '')} /{' '}
                    {n.flagship?.activeParamsLabel.replace(' active', '')}
                  </div>
                </button>
              );
            })}
          </div>

          {/* All 32 chronological milestones */}
          <div className="thin-scroll flex max-h-28 flex-wrap gap-1.5 overflow-y-auto border-t border-white/8 pt-2.5">
            {LINEAGE_NODES.map((n) => {
              const isSelected = selectedId === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onSelectNode(n.id);
                    setDirectoryOpen(false);
                  }}
                  className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    isSelected
                      ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/60'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span
                    className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${
                      n.region === 'us' ? 'bg-sky-400' : 'bg-rose-400'
                    }`}
                    aria-hidden="true"
                  />
                  {n.shortName}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapse / Expand Handle (Zen Mode Toggle) */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!isCollapsed}
        aria-label={isCollapsed ? 'Show controls' : 'Hide controls'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg rounded-b-md border border-white/12 bg-[#0b101d]/92 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-[#141d31] hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
      >
        {isCollapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Unified Horizontal Bottom Control Dock */}
      <div
        className={`pointer-events-auto w-full overflow-hidden rounded-xl border border-white/12 bg-[#0b101d]/92 shadow-2xl transition-all duration-200 ${
          isCollapsed
            ? 'pointer-events-none max-h-0 translate-y-6 border-transparent opacity-0'
            : 'max-h-[260px] translate-y-0 opacity-100'
        }`}
      >
        <div className="flex flex-col gap-2 px-3 py-2.5 sm:gap-2.5 sm:px-3.5 sm:py-3">
          {/* Row 1: Playback + Chronological Timeline Scrubber + Year Quick Jumps */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-500 px-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0 sm:h-9 sm:px-3"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{progress >= 0.99 ? 'Play Story' : 'Play'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onReplay}
                aria-label="Replay from 2021"
                title="Replay from 2021"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#121a2d] text-slate-300 transition-colors hover:border-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400 sm:h-9 sm:w-9"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeSpeed(
                    playbackSpeed === 1 ? 2 : playbackSpeed === 2 ? 0.5 : 1,
                  )
                }
                aria-label={`Playback speed ${playbackSpeed}x`}
                className="font-mono-tabular hidden h-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#121a2d] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white sm:flex"
              >
                {playbackSpeed}x
              </button>
            </div>

            {/* Scrubber Slider */}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:gap-1">
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => onScrub(Number(e.target.value) / 1000)}
                aria-label="Timeline progress from 2021 to 2026"
                className="lineage-scrubber w-full"
              />
              <div className="flex items-center justify-between px-0.5">
                {TIMELINE_YEARS.map((year) => {
                  const marker = yearMarkers.find((m) => m.year === year);
                  const reached = marker ? progress >= marker.progress - 0.01 : true;
                  return (
                    <button
                      key={year}
                      type="button"
                      onClick={() => onJumpYear(year)}
                      className={`font-mono-tabular text-[10px] font-medium transition-colors hover:text-white sm:text-[11px] ${
                        reached ? 'text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      {year}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Camera Presets + Region/Flow Filter + Directory & Labels (single horizontal row) */}
          <div className="thin-scroll flex flex-nowrap items-center justify-between gap-2 overflow-x-auto border-t border-white/8 pt-2">
            {/* Camera View Segmented Control */}
            <div
              className="flex shrink-0 items-center gap-1 rounded-lg bg-[#121a2d] p-0.5"
              role="group"
              aria-label="Camera views"
            >
              <span className="hidden items-center px-1.5 text-slate-500 sm:inline-flex">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              {CAMERA_OPTIONS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onChangeCamera(cam.id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 sm:px-2.5 sm:text-xs ${
                    cameraPreset === cam.id
                      ? 'bg-white/14 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {/* Filter Segmented Control */}
            <div
              className="flex shrink-0 items-center gap-1 rounded-lg bg-[#121a2d] p-0.5"
              role="group"
              aria-label="Filter milestones"
            >
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFilter(opt.id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 sm:px-2.5 sm:text-xs ${
                    filter === opt.id
                      ? 'bg-white/14 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Utility Controls: Explode Architecture, Index & Labels */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleExplode}
                aria-pressed={explodeArch}
                aria-label={
                  explodeArch
                    ? 'Assemble architectures'
                    : 'Explode model architectures'
                }
                className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 sm:h-8 sm:px-2.5 sm:text-xs ${
                  explodeArch
                    ? 'border-amber-400/55 bg-amber-500/20 text-amber-100'
                    : 'border-white/10 bg-[#121a2d] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{explodeArch ? 'Exploded' : 'Explode'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDirectoryOpen((v) => !v)}
                aria-expanded={directoryOpen}
                className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 sm:h-8 sm:px-2.5 sm:text-xs ${
                  directoryOpen
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                    : 'border-white/10 bg-[#121a2d] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Models</span>
              </button>

              <button
                type="button"
                onClick={onToggleLabels}
                aria-pressed={showLabels}
                aria-label={showLabels ? 'Hide 3D labels' : 'Show 3D labels'}
                className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/10 bg-[#121a2d] px-2 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400 sm:h-8 sm:px-2.5 sm:text-xs"
              >
                {showLabels ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Labels</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Labels Off</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
