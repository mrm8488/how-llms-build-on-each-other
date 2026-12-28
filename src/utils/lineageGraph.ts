import {
  LINEAGE_EDGES,
  LINEAGE_NODES,
  TIMELINE_YEARS,
  type LineageEdge,
  type LineageNode,
  type Region,
} from '../data/llmLineageData';
import {
  getNodeArchitecture,
  resolveEdgeModuleEndpoints,
  type ArchModuleSlot,
} from '../data/architectureModules';

export type FilterMode = 'all' | 'cross-border' | 'us' | 'china' | 'flagships';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface ModuleSlotLayout3D {
  slot: ArchModuleSlot;
  index: number;
  /** Center Y in assembled architecture stack */
  assembledY: number;
  /** Center Y when model architecture is expanded / exploded */
  explodedY: number;
  /** Allocated vertical height for this module */
  slotHeight: number;
}

export interface NodeLayout3D {
  node: LineageNode;
  /** Chronological normalized progress in [0, 1] */
  progress: number;
  /** World X position along chronological spine */
  x: number;
  /** Base elevation Y (flush on terrace deck) */
  y: number;
  /** World Z position (US on negative Z north terrace, China on positive Z south terrace) */
  z: number;
  /** Sculpted height of the 3D architectural monument */
  height: number;
  /** Cross-border connectivity degree */
  degree: number;
  /** Vertical 3D stack positions for every neural architecture module */
  moduleSlots: ModuleSlotLayout3D[];
}

export interface EdgeCurveSpec {
  edge: LineageEdge;
  fromNode: NodeLayout3D;
  toNode: NodeLayout3D;
  fromSlotIndex: number;
  toSlotIndex: number;
  isCrossBorder: boolean;
  /** Normalized timeline progress when the connection starts drawing */
  revealStart: number;
  /** Normalized timeline progress when the connection finishes drawing */
  revealEnd: number;
  /** Control points for CatmullRom / Cubic arch */
  controlPoints: Vec3Tuple[];
  /** Midpoint in 3D space for floating badge / camera inspection */
  apex: Vec3Tuple;
}

export interface YearMarker3D {
  year: number;
  progress: number;
  x: number;
}

export interface LineageHighlightSet {
  focusId: string | null;
  ancestors: Set<string>;
  descendants: Set<string>;
  activeNodeIds: Set<string>;
  activeEdgeIds: Set<string>;
}

export const SPINE_MIN_X = -24.2;
export const SPINE_MAX_X = 24.2;
export const US_TERRACE_Z = -6.6;
export const CHINA_TERRACE_Z = 6.6;

/**
 * Computes evenly paced, chronologically ordered normalized progress [0..1]
 * using rank-blended spacing so dense eras (2025-2026) have generous 3D
 * breathing room while still preserving exact chronological order and year gaps.
 */
export function computeChronologicalPositions(
  nodes: LineageNode[] = LINEAGE_NODES,
  edges: LineageEdge[] = LINEAGE_EDGES,
): {
  layouts: NodeLayout3D[];
  layoutById: Map<string, NodeLayout3D>;
  yearMarkers: YearMarker3D[];
  edgeSpecs: EdgeCurveSpec[];
} {
  const sorted = [...nodes].sort((a, b) => a.isoDate.localeCompare(b.isoDate));

  // Count edge degrees for prominence
  const degreeMap = new Map<string, number>();
  for (const edge of edges) {
    degreeMap.set(edge.from, (degreeMap.get(edge.from) ?? 0) + 1);
    degreeMap.set(edge.to, (degreeMap.get(edge.to) ?? 0) + 1);
  }

  // Compute rank-based X with modest year-boundary pauses so monoliths never overlap
  const rawSteps: number[] = [];
  let cursor = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const sameRegion = prev.region === curr.region;
      const yearJump = curr.year - prev.year;
      let step = sameRegion ? 1.32 : 0.9;
      if (yearJump >= 2) step += 1.05;
      else if (yearJump === 1) step += 0.72;
      cursor += step;
    }
    rawSteps.push(cursor);
  }
  const maxCursor = rawSteps[rawSteps.length - 1] || 1;

  // Alternate inner/outer terrace stagger within each region so labels & towers stay crisp
  const regionCounter: Record<Region, number> = { us: 0, china: 0 };

  const layouts: NodeLayout3D[] = sorted.map((node, index) => {
    const progress = rawSteps[index] / maxCursor;
    const x = SPINE_MIN_X + progress * (SPINE_MAX_X - SPINE_MIN_X);
    const regIdx = regionCounter[node.region]++;
    // Subtle architectural terrace stagger: flagships slightly prouder toward outer edge
    const laneOffset =
      node.kind === 'flagship'
        ? 1.05
        : regIdx % 2 === 0
          ? -0.55
          : 0.7;
    const z =
      node.region === 'us'
        ? US_TERRACE_Z - laneOffset
        : CHINA_TERRACE_Z + laneOffset;

    const degree = degreeMap.get(node.id) ?? 0;

    // Height reflects architectural role & flagship scale (log-scaled parameter count)
    const archSpec = getNodeArchitecture(node.id);
    let height = 2.2;
    if (node.kind === 'flagship' && node.flagship) {
      height = 2.65 + Math.log10(Math.max(50, node.flagship.totalParamsB)) * 1.15;
    } else if (node.kind === 'model') {
      height = 2.55 + archSpec.modules.length * 0.42 + Math.min(degree, 3) * 0.1;
    } else {
      height = 2.15 + node.importance * 0.28 + Math.min(degree, 3) * 0.12;
    }

    // Compute exact vertical assembled & exploded Y centers for every module in this architecture
    const baseDeckY = 0.56;
    const usableH = Math.max(1.2, height - baseDeckY - 0.35);
    const totalWeight = archSpec.modules.reduce((s, m) => s + m.thickness, 0) || 1;
    const gap = archSpec.modules.length > 1 ? 0.14 : 0;
    const availForBlocks = Math.max(0.8, usableH - gap * (archSpec.modules.length - 1));

    let curY = baseDeckY;
    const moduleSlots: ModuleSlotLayout3D[] = archSpec.modules.map((slot, idx) => {
      const slotHeight = Math.max(0.42, (slot.thickness / totalWeight) * availForBlocks);
      const assembledY = curY + slotHeight * 0.5;
      // Exploded view adds crisp vertical breathing room between layers for X-ray inspection
      const explodedY = assembledY + idx * 0.68 + 0.18;
      curY += slotHeight + gap;
      return {
        slot,
        index: idx,
        assembledY,
        explodedY,
        slotHeight,
      };
    });

    return {
      node,
      progress,
      x,
      y: 0,
      z,
      height: Math.max(height, curY + 0.28),
      degree,
      moduleSlots,
    };
  });

  const layoutById = new Map<string, NodeLayout3D>(
    layouts.map((item) => [item.node.id, item]),
  );

  // Place year markers cleanly before the first node of each year
  const yearMarkers: YearMarker3D[] = TIMELINE_YEARS.map((year) => {
    const yearNodes = layouts.filter((l) => l.node.year === year);
    if (yearNodes.length === 0) {
      return { year, progress: 0, x: SPINE_MIN_X };
    }
    const first = yearNodes[0];
    const markerX =
      year === TIMELINE_YEARS[0] ? first.x - 1.2 : first.x - 1.05;
    const progress = (markerX - SPINE_MIN_X) / (SPINE_MAX_X - SPINE_MIN_X);
    return { year, progress: Math.max(0, Math.min(1, progress)), x: markerX };
  });

  // Build smooth 3D vaulted arch curve specs for each directed edge
  let crossArchIndex = 0;
  let intraArchIndex = 0;

  const edgeSpecs: EdgeCurveSpec[] = edges
    .map((edge) => {
      const fromNode = layoutById.get(edge.from);
      const toNode = layoutById.get(edge.to);
      if (!fromNode || !toNode) return null;

      const isCrossBorder = fromNode.node.region !== toNode.node.region;
      const { fromSlotIndex, toSlotIndex } = resolveEdgeModuleEndpoints(edge.id);
      const fromSlot = fromNode.moduleSlots[fromSlotIndex] ?? fromNode.moduleSlots[0];
      const toSlot = toNode.moduleSlots[toSlotIndex] ?? toNode.moduleSlots[0];

      // Anchor conduit directly into the exact architectural layer Y of source & target!
      const startY = fromSlot ? fromSlot.assembledY : fromNode.height * 0.85;
      const endY = toSlot ? toSlot.assembledY : toNode.height * 0.85;
      const dx = toNode.x - fromNode.x;
      const span = Math.hypot(dx, toNode.z - fromNode.z);

      let controlPoints: Vec3Tuple[];
      let apex: Vec3Tuple;

      if (isCrossBorder) {
        const idx = crossArchIndex++;
        const archHeight =
          Math.max(fromNode.height, toNode.height, startY, endY) +
          1.35 +
          Math.min(span * 0.095, 2.35) +
          (idx % 4) * 0.32;
        const midX = (fromNode.x + toNode.x) * 0.5;
        const midZ = (fromNode.z + toNode.z) * 0.5;

        controlPoints = [
          { x: fromNode.x, y: startY, z: fromNode.z },
          {
            x: fromNode.x + dx * 0.24,
            y: startY + (archHeight - startY) * 0.74,
            z: fromNode.z * 0.54,
          },
          { x: midX, y: archHeight, z: midZ },
          {
            x: fromNode.x + dx * 0.76,
            y: endY + (archHeight - endY) * 0.74,
            z: toNode.z * 0.54,
          },
          { x: toNode.x, y: endY, z: toNode.z },
        ];
        apex = { x: midX, y: archHeight, z: midZ };
      } else {
        const idx = intraArchIndex++;
        const dirSign = fromNode.node.region === 'us' ? -1 : 1;
        const outwardPush = Math.min(Math.abs(dx) * 0.28 + 0.75, 2.7 + (idx % 2) * 0.7);
        const baseZ = (fromNode.z + toNode.z) * 0.5;
        const outerSweepZ = baseZ + dirSign * outwardPush;
        const archHeight =
          Math.max(startY, endY) + 0.95 + Math.min(Math.abs(dx) * 0.09, 1.55);
        const midX = (fromNode.x + toNode.x) * 0.5;

        controlPoints = [
          { x: fromNode.x, y: startY, z: fromNode.z },
          { x: midX, y: archHeight, z: outerSweepZ },
          { x: toNode.x, y: endY, z: toNode.z },
        ];
        apex = { x: midX, y: archHeight, z: outerSweepZ };
      }

      // Edge begins illuminating slightly before target node appears so energy "arrives" to build it
      const lead = Math.min(0.055, Math.max(0.02, (toNode.progress - fromNode.progress) * 0.45));
      const revealStart = Math.max(fromNode.progress, toNode.progress - lead);
      const revealEnd = Math.min(1, toNode.progress + 0.015);

      return {
        edge,
        fromNode,
        toNode,
        fromSlotIndex,
        toSlotIndex,
        isCrossBorder,
        revealStart,
        revealEnd,
        controlPoints,
        apex,
      };
    })
    .filter((item): item is EdgeCurveSpec => item !== null);

  return { layouts, layoutById, yearMarkers, edgeSpecs };
}

/**
 * Traverses all upstream ancestors and downstream descendants of a focused node.
 */
export function getLineageHighlightSet(
  focusId: string | null,
  edges: LineageEdge[] = LINEAGE_EDGES,
): LineageHighlightSet {
  const ancestors = new Set<string>();
  const descendants = new Set<string>();
  const activeNodeIds = new Set<string>();
  const activeEdgeIds = new Set<string>();

  if (!focusId) {
    return { focusId: null, ancestors, descendants, activeNodeIds, activeEdgeIds };
  }

  activeNodeIds.add(focusId);

  // BFS upstream (ancestors)
  const upQueue = [focusId];
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    for (const edge of edges) {
      if (edge.to === curr) {
        activeEdgeIds.add(edge.id);
        if (!ancestors.has(edge.from)) {
          ancestors.add(edge.from);
          activeNodeIds.add(edge.from);
          upQueue.push(edge.from);
        }
      }
    }
  }

  // BFS downstream (descendants)
  const downQueue = [focusId];
  while (downQueue.length > 0) {
    const curr = downQueue.shift()!;
    for (const edge of edges) {
      if (edge.from === curr) {
        activeEdgeIds.add(edge.id);
        if (!descendants.has(edge.to)) {
          descendants.add(edge.to);
          activeNodeIds.add(edge.to);
          downQueue.push(edge.to);
        }
      }
    }
  }

  return { focusId, ancestors, descendants, activeNodeIds, activeEdgeIds };
}

/**
 * Determines whether a node passes the active filter mode.
 */
export function isNodeMatchingFilter(
  node: LineageNode,
  filter: FilterMode,
  edges: LineageEdge[] = LINEAGE_EDGES,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'us') return node.region === 'us';
  if (filter === 'china') return node.region === 'china';
  if (filter === 'flagships') return node.kind === 'flagship';
  if (filter === 'cross-border') {
    const nodeRegionMap = new Map(LINEAGE_NODES.map((n) => [n.id, n.region]));
    return edges.some((e) => {
      if (e.from !== node.id && e.to !== node.id) return false;
      const fromReg = nodeRegionMap.get(e.from);
      const toReg = nodeRegionMap.get(e.to);
      return fromReg !== undefined && toReg !== undefined && fromReg !== toReg;
    });
  }
  return true;
}

/**
 * Determines whether an edge passes the active filter mode.
 */
export function isEdgeMatchingFilter(
  edge: EdgeCurveSpec,
  filter: FilterMode,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'cross-border') return edge.isCrossBorder;
  if (filter === 'us') {
    return edge.fromNode.node.region === 'us' || edge.toNode.node.region === 'us';
  }
  if (filter === 'china') {
    return edge.fromNode.node.region === 'china' || edge.toNode.node.region === 'china';
  }
  if (filter === 'flagships') {
    return (
      edge.fromNode.node.kind === 'flagship' || edge.toNode.node.kind === 'flagship'
    );
  }
  return true;
}

/**
 * Returns the latest node reached at a given timeline progress [0..1].
 */
export function getActiveMilestoneAtProgress(
  progress: number,
  layouts: NodeLayout3D[],
): NodeLayout3D {
  const clamped = Math.max(0, Math.min(1, progress));
  let active = layouts[0];
  for (const layout of layouts) {
    if (layout.progress <= clamped + 0.002) {
      active = layout;
    } else {
      break;
    }
  }
  return active;
}

/**
 * Computes direct incoming and outgoing edges for an inspected node.
 */
export function getNodeConnections(
  nodeId: string,
  edges: LineageEdge[] = LINEAGE_EDGES,
  nodes: LineageNode[] = LINEAGE_NODES,
): {
  incoming: { edge: LineageEdge; source: LineageNode }[];
  outgoing: { edge: LineageEdge; target: LineageNode }[];
} {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const incoming: { edge: LineageEdge; source: LineageNode }[] = [];
  const outgoing: { edge: LineageEdge; target: LineageNode }[] = [];

  for (const edge of edges) {
    if (edge.to === nodeId) {
      const source = nodeMap.get(edge.from);
      if (source) incoming.push({ edge, source });
    }
    if (edge.from === nodeId) {
      const target = nodeMap.get(edge.to);
      if (target) outgoing.push({ edge, target });
    }
  }

  return { incoming, outgoing };
}

/**
 * Computes summary counts for the lineage network (cross-border vs intra-region).
 */
export function computeLineageStats(
  nodes: LineageNode[] = LINEAGE_NODES,
  edges: LineageEdge[] = LINEAGE_EDGES,
): {
  totalNodes: number;
  usCount: number;
  chinaCount: number;
  flagshipCount: number;
  crossBorderEdges: number;
  usToChinaEdges: number;
  chinaToUsEdges: number;
} {
  const map = new Map(nodes.map((n) => [n.id, n]));
  let usToChinaEdges = 0;
  let chinaToUsEdges = 0;
  for (const e of edges) {
    const f = map.get(e.from);
    const t = map.get(e.to);
    if (!f || !t) continue;
    if (f.region === 'us' && t.region === 'china') usToChinaEdges++;
    if (f.region === 'china' && t.region === 'us') chinaToUsEdges++;
  }
  return {
    totalNodes: nodes.length,
    usCount: nodes.filter((n) => n.region === 'us').length,
    chinaCount: nodes.filter((n) => n.region === 'china').length,
    flagshipCount: nodes.filter((n) => n.kind === 'flagship').length,
    crossBorderEdges: usToChinaEdges + chinaToUsEdges,
    usToChinaEdges,
    chinaToUsEdges,
  };
}
