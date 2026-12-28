import test from 'node:test';
import assert from 'node:assert/strict';
import { LINEAGE_EDGES, LINEAGE_NODES } from '../data/llmLineageData';
import {
  computeChronologicalPositions,
  computeLineageStats,
  getActiveMilestoneAtProgress,
  getLineageHighlightSet,
  getNodeConnections,
  isNodeMatchingFilter,
} from './lineageGraph';

test('dataset integrity: all 32 nodes have unique IDs and valid dates', () => {
  assert.equal(LINEAGE_NODES.length, 32);
  const ids = new Set(LINEAGE_NODES.map((n) => n.id));
  assert.equal(ids.size, LINEAGE_NODES.length);
  for (const node of LINEAGE_NODES) {
    assert.match(node.isoDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(node.name.length > 0);
  }
});

test('all edges reference valid nodes and flow forward in time', () => {
  const map = new Map(LINEAGE_NODES.map((n) => [n.id, n]));
  for (const edge of LINEAGE_EDGES) {
    const src = map.get(edge.from);
    const dst = map.get(edge.to);
    assert.ok(src, `Missing source node ${edge.from}`);
    assert.ok(dst, `Missing target node ${edge.to}`);
    assert.ok(
      src.isoDate <= dst.isoDate,
      `Edge ${edge.id} flows backwards: ${src.isoDate} -> ${dst.isoDate}`,
    );
  }
});

test('chronological 3D layout produces monotonically increasing X and non-overlapping monoliths', () => {
  const { layouts, yearMarkers, edgeSpecs } = computeChronologicalPositions();
  assert.equal(layouts.length, LINEAGE_NODES.length);
  assert.equal(yearMarkers.length, 5);
  assert.equal(edgeSpecs.length, LINEAGE_EDGES.length);

  for (let i = 1; i < layouts.length; i++) {
    assert.ok(
      layouts[i].x > layouts[i - 1].x,
      `Expected monotonic X at index ${i}`,
    );
    assert.ok(
      layouts[i].progress >= layouts[i - 1].progress,
      `Expected monotonic progress at index ${i}`,
    );
  }

  // Verify minimum 3D pairwise distance between any two monolith centers
  for (let i = 0; i < layouts.length; i++) {
    for (let j = i + 1; j < layouts.length; j++) {
      const dist = Math.hypot(
        layouts[i].x - layouts[j].x,
        layouts[i].z - layouts[j].z,
      );
      assert.ok(
        dist >= 1.5,
        `Monoliths ${layouts[i].node.id} and ${layouts[j].node.id} too close: ${dist.toFixed(2)}`,
      );
    }
  }
});

test('lineage traversal traces multi-hop cross-border chains accurately', () => {
  // RoFormer -> LLaMA -> DeepSeek LLM 67B
  const fromRoformer = getLineageHighlightSet('roformer');
  assert.ok(fromRoformer.descendants.has('llama'));
  assert.ok(fromRoformer.descendants.has('deepseek-llm-67b'));
  assert.equal(fromRoformer.ancestors.size, 0);

  // DeepSeek-V3 has MTP, MLA, Routing bias ancestors and Nemotron 3 Super + Instella-MoE descendants
  const dsv3 = getLineageHighlightSet('deepseek-v3');
  assert.ok(dsv3.ancestors.has('mtp'));
  assert.ok(dsv3.ancestors.has('mla'));
  assert.ok(dsv3.ancestors.has('expert-routing-bias'));
  assert.ok(dsv3.descendants.has('nemotron-3-super'));
  assert.ok(dsv3.descendants.has('instella-moe'));
});

test('flagship and cross-border stats match infographic counts', () => {
  const stats = computeLineageStats();
  assert.equal(stats.flagshipCount, 6);
  assert.ok(stats.usToChinaEdges >= 6);
  assert.ok(stats.chinaToUsEdges >= 6);

  const nemotron = LINEAGE_NODES.find((n) => n.id === 'nemotron-3-super')!;
  assert.equal(isNodeMatchingFilter(nemotron, 'flagships'), true);
  assert.equal(isNodeMatchingFilter(nemotron, 'us'), true);
  assert.equal(isNodeMatchingFilter(nemotron, 'china'), false);

  const conns = getNodeConnections('nemotron-3-super');
  assert.ok(conns.incoming.length >= 2);
});

test('timeline progress resolves first and last milestones accurately', () => {
  const { layouts } = computeChronologicalPositions();
  assert.equal(getActiveMilestoneAtProgress(0, layouts).node.id, 'roformer');
  assert.equal(getActiveMilestoneAtProgress(1, layouts).node.id, 'marin-mochi');
});

test('every model has a stacked modular architecture and every edge anchors to exact module slots', () => {
  const { layouts, edgeSpecs } = computeChronologicalPositions();
  for (const layout of layouts) {
    assert.ok(
      layout.moduleSlots.length >= 1,
      `Expected at least 1 module slot on ${layout.node.id}`,
    );
    for (let i = 1; i < layout.moduleSlots.length; i++) {
      assert.ok(
        layout.moduleSlots[i].assembledY > layout.moduleSlots[i - 1].assembledY,
        `Modules must stack upward on ${layout.node.id}`,
      );
      assert.ok(
        layout.moduleSlots[i].explodedY > layout.moduleSlots[i].assembledY,
        `Exploded view must separate modules upward on ${layout.node.id}`,
      );
    }
  }

  for (const spec of edgeSpecs) {
    const srcSlot = spec.fromNode.moduleSlots[spec.fromSlotIndex];
    const dstSlot = spec.toNode.moduleSlots[spec.toSlotIndex];
    assert.ok(srcSlot, `Missing source module slot for ${spec.edge.id}`);
    assert.ok(dstSlot, `Missing target module slot for ${spec.edge.id}`);
    assert.equal(
      dstSlot.slot.incorporatedFromEdgeId,
      spec.edge.id,
      `Edge ${spec.edge.id} must bind to an incorporated module slot inside ${spec.toNode.node.id}`,
    );
  }
});
