import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomDock } from './components/BottomDock';
import { HeaderOverlay } from './components/HeaderOverlay';
import { NodeInspector } from './components/NodeInspector';
import { LINEAGE_NODES } from './data/llmLineageData';
import {
  LineageSceneController,
  type CameraPreset,
} from './scene/LineageSceneController';
import {
  computeChronologicalPositions,
  computeLineageStats,
  getActiveMilestoneAtProgress,
  type FilterMode,
} from './utils/lineageGraph';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LineageSceneController | null>(null);

  const graphMeta = useMemo(() => computeChronologicalPositions(), []);
  const stats = useMemo(() => computeLineageStats(), []);

  // Optional URL query params for deterministic deep-links / inspection (?focus=deepseek-v3, ?progress=0.5, ?play=1)
  const initialQuery = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const focus = params.get('focus');
    const validFocus = LINEAGE_NODES.some((n) => n.id === focus) ? focus : null;
    const rawProgress = params.get('progress');
    const parsedProgress =
      rawProgress !== null && !Number.isNaN(Number(rawProgress))
        ? Math.max(0, Math.min(1, Number(rawProgress)))
        : 1;
    const autoPlay = params.get('play') === '1';
    return { validFocus, parsedProgress, autoPlay };
  }, []);

  const [progress, setProgress] = useState<number>(initialQuery.parsedProgress);
  const [isPlaying, setIsPlaying] = useState<boolean>(initialQuery.autoPlay);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialQuery.validFocus,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [explodeArch, setExplodeArch] = useState<boolean>(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const selectedNode = useMemo(
    () => LINEAGE_NODES.find((n) => n.id === selectedId) ?? null,
    [selectedId],
  );

  const activeMilestone = useMemo(
    () => getActiveMilestoneAtProgress(progress, graphMeta.layouts).node,
    [progress, graphMeta.layouts],
  );

  const visibleCount = useMemo(
    () => graphMeta.layouts.filter((l) => l.progress <= progress + 0.004).length,
    [graphMeta.layouts, progress],
  );

  // Store React state setters in a ref so the Three.js mount effect never tears down
  const callbacksRef = useRef({
    onSelectNode: (nodeId: string | null) => {
      setSelectedId((prev) => (prev === nodeId ? null : nodeId));
    },
    onHoverNode: (nodeId: string | null) => {
      setHoveredId(nodeId);
    },
    onProgressTick: (nextProgress: number) => {
      setProgress(nextProgress);
    },
    onPlaybackEnd: () => {
      setIsPlaying(false);
    },
    onContextLost: (lost: boolean) => {
      setContextLost(lost);
    },
  });

  // Mount Three.js WebGL scene exactly once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    const labelEl = labelLayerRef.current;
    if (!mountEl || !labelEl) return;

    const controller = new LineageSceneController(
      mountEl,
      labelEl,
      {
        progress: initialQuery.parsedProgress,
        isPlaying: initialQuery.autoPlay,
        playbackSpeed: 1,
        selectedId: initialQuery.validFocus,
        filter: 'all',
        cameraPreset: 'overview',
        showLabels: true,
        explodeArch: false,
      },
      {
        onSelectNode: (id) => callbacksRef.current.onSelectNode(id),
        onHoverNode: (id) => callbacksRef.current.onHoverNode(id),
        onProgressTick: (p) => callbacksRef.current.onProgressTick(p),
        onPlaybackEnd: () => callbacksRef.current.onPlaybackEnd(),
        onContextLost: (lost) => callbacksRef.current.onContextLost(lost),
      },
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [initialQuery]);

  // Push lightweight UI state updates into the persistent Three.js controller
  useEffect(() => {
    controllerRef.current?.updateState({
      progress,
      isPlaying,
      playbackSpeed,
      selectedId,
      filter,
      cameraPreset,
      showLabels,
      explodeArch,
    });
  }, [
    progress,
    isPlaying,
    playbackSpeed,
    selectedId,
    filter,
    cameraPreset,
    showLabels,
    explodeArch,
  ]);

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (progress >= 0.99) {
        setProgress(0);
        setSelectedId(null);
      }
      setIsPlaying(true);
    }
  }, [isPlaying, progress]);

  const handleReplay = useCallback(() => {
    setSelectedId(null);
    setProgress(0);
    setCameraPreset('follow');
    setIsPlaying(true);
  }, []);

  const handleScrub = useCallback((val: number) => {
    setIsPlaying(false);
    setProgress(val);
  }, []);

  const handleJumpYear = useCallback(
    (year: number) => {
      const targetNodes = graphMeta.layouts.filter((l) => l.node.year === year);
      if (targetNodes.length === 0) return;
      const lastInYear = targetNodes[targetNodes.length - 1];
      setIsPlaying(false);
      setProgress(Math.min(1, lastInYear.progress + 0.005));
    },
    [graphMeta.layouts],
  );

  const handleChangeCamera = useCallback((preset: CameraPreset) => {
    setSelectedId(null);
    setCameraPreset(preset);
    controllerRef.current?.applyCameraPreset(preset, false);
  }, []);

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      setIsPlaying(false);
      const layout = graphMeta.layoutById.get(nodeId);
      if (layout && progress < layout.progress) {
        setProgress(Math.min(1, layout.progress + 0.015));
      }
      setSelectedId(nodeId);
    },
    [graphMeta.layoutById, progress],
  );

  const handleReplayIncorporation = useCallback((nodeId: string) => {
    setIsPlaying(false);
    controllerRef.current?.replayNodeIncorporation(nodeId);
  }, []);

  // Global keyboard shortcuts (Space play/pause, H toggle HUD, Escape clear selection, 1-4 cameras)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        setIsDockCollapsed((v) => !v);
      } else if (e.key === 'Escape') {
        setSelectedId(null);
      } else if (e.key === '1') {
        handleChangeCamera('overview');
      } else if (e.key === '2') {
        handleChangeCamera('bridge');
      } else if (e.key === '3') {
        handleChangeCamera('top');
      } else if (e.key === '4') {
        handleChangeCamera('follow');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleChangeCamera]);

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-[#090d16]"
      data-state={isPlaying ? 'playing' : selectedId ? 'inspecting' : 'ready'}
      data-selected-node={selectedId ?? ''}
      data-camera-preset={cameraPreset}
      data-filter={filter}
      data-hovered-node={hoveredId ?? ''}
    >
      {/* Dedicated WebGL Mount Container (never unmounted by React HUD changes) */}
      <div
        ref={canvasMountRef}
        data-testid="webgl-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {/* Projected 3D Semantic DOM Labels */}
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        aria-label="3D milestone labels"
      />

      {/* Graceful WebGL Context Loss Fallback */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d16]/95 p-6 text-center"
        >
          <div className="max-w-md rounded-xl border border-white/12 bg-[#111829] p-6">
            <h2 className="font-display text-lg font-semibold text-white">
              3D Graphics Context Paused
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              WebGL rendering was temporarily suspended by the browser. Reload
              to restore the interactive 3D lineage scene.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Reload Scene
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Editorial Title & Legend */}
      <HeaderOverlay
        activeMilestone={activeMilestone}
        isPlaying={isPlaying}
        progress={progress}
        visibleCount={visibleCount}
        totalCount={stats.totalNodes}
        crossBorderCount={stats.crossBorderEdges}
        isHudHidden={isDockCollapsed}
      />

      {/* On-Demand Right-Side Node Inspector (only shown when a milestone is clicked) */}
      <NodeInspector
        node={selectedNode}
        onSelectNode={handleSelectNode}
        onReplayIncorporation={handleReplayIncorporation}
        onClose={() => setSelectedId(null)}
      />

      {/* Unified Collapsible Bottom Control Dock */}
      <BottomDock
        progress={progress}
        isPlaying={isPlaying}
        playbackSpeed={playbackSpeed}
        cameraPreset={cameraPreset}
        filter={filter}
        showLabels={showLabels}
        explodeArch={explodeArch}
        isCollapsed={isDockCollapsed}
        selectedId={selectedId}
        yearMarkers={graphMeta.yearMarkers}
        onTogglePlay={handleTogglePlay}
        onReplay={handleReplay}
        onScrub={handleScrub}
        onJumpYear={handleJumpYear}
        onChangeSpeed={setPlaybackSpeed}
        onChangeCamera={handleChangeCamera}
        onChangeFilter={setFilter}
        onToggleLabels={() => setShowLabels((v) => !v)}
        onToggleExplode={() => setExplodeArch((v) => !v)}
        onToggleCollapse={() => setIsDockCollapsed((v) => !v)}
        onSelectNode={handleSelectNode}
      />
    </main>
  );
}
