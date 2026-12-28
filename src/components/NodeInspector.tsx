import { ArrowDownLeft, ArrowUpRight, Layers, Play, X } from 'lucide-react';
import {
  getNodeArchitecture,
  MODULE_KIND_META,
} from '../data/architectureModules';
import { LINEAGE_EDGES, LINEAGE_NODES, type LineageNode } from '../data/llmLineageData';
import { getNodeConnections } from '../utils/lineageGraph';

interface NodeInspectorProps {
  node: LineageNode | null;
  onSelectNode: (nodeId: string) => void;
  onReplayIncorporation: (nodeId: string) => void;
  onClose: () => void;
}

export function NodeInspector({
  node,
  onSelectNode,
  onReplayIncorporation,
  onClose,
}: NodeInspectorProps) {
  if (!node) return null;

  const { incoming, outgoing } = getNodeConnections(node.id);
  const archSpec = getNodeArchitecture(node.id);
  // Display top-to-bottom matching the 3D vertical stack (output heads at top -> input/RoPE at bottom)
  const stackTopDown = [...archSpec.modules].reverse();
  const hasIncorporatedModules = stackTopDown.some(
    (m) => Boolean(m.incorporatedFromEdgeId),
  );

  const isUs = node.region === 'us';
  const regionLabel = isUs ? 'U.S. organization' : 'Chinese organization';
  const kindLabel =
    node.kind === 'flagship'
      ? 'Flagship architecture'
      : node.kind === 'innovation'
        ? 'Core innovation'
        : 'Foundation model';

  const activePct =
    node.flagship && node.flagship.totalParamsB > 0
      ? ((node.flagship.activeParamsB / node.flagship.totalParamsB) * 100).toFixed(1)
      : null;

  return (
    <aside
      aria-label={`Details for ${node.name}`}
      data-testid="node-inspector"
      className="fixed top-5 right-5 z-30 flex max-h-[calc(100vh-148px)] w-[min(368px,calc(100vw-40px))] flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0b101d]/94 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-white/8 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className={isUs ? 'font-medium text-sky-300' : 'font-medium text-rose-300'}>
              {regionLabel}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>{kindLabel}</span>
          </div>
          <h2 className="font-display mt-1 text-lg font-semibold leading-snug text-slate-50">
            {node.name}
          </h2>
          <p className="font-mono-tabular mt-0.5 text-xs text-slate-400">
            {node.org} · {node.dateLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/8 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="thin-scroll flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        <p className="text-sm leading-relaxed text-slate-200">{node.summary}</p>

        {/* Interactive 3D Architecture Blueprint Stack */}
        <section className="space-y-2.5 border-t border-white/8 pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Layers className="h-3.5 w-3.5 text-amber-300" />
              3D architecture stack
            </span>
            {hasIncorporatedModules && (
              <button
                type="button"
                onClick={() => onReplayIncorporation(node.id)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>Replay Assembly</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5" data-testid="architecture-stack-list">
            {stackTopDown.map((slot) => {
              const meta = MODULE_KIND_META[slot.kind];
              const edge = slot.incorporatedFromEdgeId
                ? LINEAGE_EDGES.find((e) => e.id === slot.incorporatedFromEdgeId)
                : null;
              const sourceNode = edge
                ? LINEAGE_NODES.find((n) => n.id === edge.from)
                : null;
              const isAdopted = Boolean(sourceNode);

              const content = (
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: meta.colorHex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-100">
                        {slot.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {isAdopted && sourceNode ? (
                          <span className="text-amber-300/95">
                            Incorporated from {sourceNode.shortName} ({sourceNode.org})
                          </span>
                        ) : (
                          <span>
                            {meta.category} · Native layer
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isAdopted && sourceNode && (
                    <ArrowDownLeft
                      className={`h-3.5 w-3.5 shrink-0 ${
                        sourceNode.region === 'us'
                          ? 'text-sky-400'
                          : 'text-rose-400'
                      }`}
                    />
                  )}
                </div>
              );

              if (isAdopted && sourceNode) {
                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    onClick={() => onSelectNode(sourceNode.id)}
                    className="w-full rounded-lg border border-amber-400/28 bg-[#131b2e] px-3 py-2 text-left transition-colors hover:border-amber-300/55 hover:bg-[#19243d] focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={slot.slotId}
                  className="rounded-lg border border-white/8 bg-[#101727] px-3 py-2"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </section>

        {/* Flagship Parameter Scale Breakdown */}
        {node.flagship && (
          <section className="space-y-2.5 border-t border-white/8 pt-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-medium text-slate-200">
                {node.flagship.displayName} scale
              </span>
              {activePct && (
                <span className="font-mono-tabular text-slate-300">
                  {activePct}% active
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/8 bg-[#111829] px-3 py-2.5">
              <div>
                <div className="text-[11px] text-slate-400">Total parameters</div>
                <div className="font-mono-tabular mt-0.5 text-base font-semibold text-slate-50">
                  {node.flagship.totalParamsLabel.replace(' total', '')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Active per token</div>
                <div
                  className={`font-mono-tabular mt-0.5 text-base font-semibold ${
                    isUs ? 'text-sky-300' : 'text-rose-300'
                  }`}
                >
                  {node.flagship.activeParamsLabel.replace(' active', '')}
                </div>
              </div>
            </div>

            <div>
              <div className="flex h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                {node.flagship.layerBreakdown.map((seg) => {
                  const colorClass =
                    seg.tone === 'primary'
                      ? isUs
                        ? 'bg-sky-500'
                        : 'bg-rose-500'
                      : seg.tone === 'accent'
                        ? 'bg-amber-400'
                        : 'bg-slate-400';
                  return (
                    <div
                      key={seg.label}
                      style={{ width: `${Math.round(seg.ratio * 100)}%` }}
                      className={colorClass}
                      title={seg.label}
                    />
                  );
                })}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                {node.flagship.layerBreakdown.map((seg) => (
                  <span key={seg.label}>{seg.label}</span>
                ))}
              </div>
            </div>

            <p className="text-xs font-medium text-amber-200/90">
              {node.flagship.architectureNote}
            </p>
          </section>
        )}

        {/* Adopted by (Downstream) */}
        <section className="space-y-2 border-t border-white/8 pt-3.5">
          <h3 className="text-xs font-medium text-slate-400">
            Adopted by ({outgoing.length})
          </h3>
          {outgoing.length === 0 ? (
            <p className="text-xs text-slate-500">
              Recent frontier milestone on the 2026 horizon.
            </p>
          ) : (
            <div className="space-y-1.5">
              {outgoing.map(({ edge, target }) => (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => onSelectNode(target.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#111829] px-3 py-2 text-left transition-colors hover:border-white/20 hover:bg-[#172138] focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {target.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {edge.label} · {target.org} ({target.year})
                    </div>
                  </div>
                  <ArrowUpRight
                    className={`h-3.5 w-3.5 shrink-0 ${
                      target.region === 'us' ? 'text-sky-400' : 'text-rose-400'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Built From summary (for models whose incoming links are already shown in stack) */}
        {incoming.length === 0 && (
          <section className="border-t border-white/8 pt-3 text-xs text-slate-500">
            Foundational architectural origin in this timeline.
          </section>
        )}
      </div>
    </aside>
  );
}
