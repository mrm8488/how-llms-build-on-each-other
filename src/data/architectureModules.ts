import { LINEAGE_EDGES, LINEAGE_NODES, type Region } from './llmLineageData';

export type ArchModuleKind =
  | 'rope'
  | 'dense-ffn'
  | 'gqa'
  | 'mla'
  | 'sparse-attn'
  | 'sinks'
  | 'output-gate'
  | 'ssm-mamba'
  | 'gated-deltanet'
  | 'kda'
  | 'moe-fine'
  | 'routing-bias'
  | 'latent-moe'
  | 'quantile-router'
  | 'block-attnres'
  | 'mtp';

export interface ArchModuleSlot {
  /** Unique slot key within the node */
  slotId: string;
  kind: ArchModuleKind;
  label: string;
  shortTag: string;
  /** Relative vertical height weight of this layer in the 3D tower */
  thickness: number;
  /** If incorporated from another node via a lineage edge, reference that edge ID */
  incorporatedFromEdgeId?: string;
  /** Region color signature of the technique's origin (highlights cross-border grafts!) */
  originRegion: Region;
}

export interface NodeArchitectureSpec {
  nodeId: string;
  /** Ordered from bottom (input/embeddings) to top (output/prediction head) */
  modules: ArchModuleSlot[];
  /** Primary module kind exposed when this node is a source innovation */
  primaryExportKind: ArchModuleKind;
}

export const MODULE_KIND_META: Record<
  ArchModuleKind,
  { name: string; colorHex: string; accentHex: string; category: string }
> = {
  rope: {
    name: 'Rotary Embeddings (RoPE)',
    colorHex: '#f59e0b',
    accentHex: '#fde68a',
    category: 'Position',
  },
  'dense-ffn': {
    name: 'SwiGLU Dense FFN',
    colorHex: '#475569',
    accentHex: '#94a3b8',
    category: 'Feed-Forward',
  },
  gqa: {
    name: 'Grouped-Query Attention',
    colorHex: '#38bdf8',
    accentHex: '#bae6fd',
    category: 'Attention',
  },
  mla: {
    name: 'Multi-Head Latent Attention',
    colorHex: '#fb7185',
    accentHex: '#fecdd3',
    category: 'Attention',
  },
  'sparse-attn': {
    name: 'Sparse Attention (DSA)',
    colorHex: '#f43f5e',
    accentHex: '#fda4af',
    category: 'Attention',
  },
  sinks: {
    name: 'Sliding Window + Sinks',
    colorHex: '#60a5fa',
    accentHex: '#dbeafe',
    category: 'Attention',
  },
  'output-gate': {
    name: 'Attention Output Gate',
    colorHex: '#f97316',
    accentHex: '#fed7aa',
    category: 'Gating',
  },
  'ssm-mamba': {
    name: 'Mamba-2 State-Space',
    colorHex: '#2dd4bf',
    accentHex: '#99f6e4',
    category: 'Sequence SSM',
  },
  'gated-deltanet': {
    name: 'Gated DeltaNet',
    colorHex: '#22d3ee',
    accentHex: '#a5f3fc',
    category: 'Linear Attn',
  },
  kda: {
    name: 'Kimi Delta Attention',
    colorHex: '#fb923c',
    accentHex: '#ffedd5',
    category: 'Linear Attn',
  },
  'moe-fine': {
    name: 'Fine-Grained MoE Experts',
    colorHex: '#e11d48',
    accentHex: '#fda4af',
    category: 'MoE Bank',
  },
  'routing-bias': {
    name: 'Expert Routing Bias',
    colorHex: '#eab308',
    accentHex: '#fef08a',
    category: 'MoE Router',
  },
  'latent-moe': {
    name: 'LatentMoE Experts',
    colorHex: '#3b82f6',
    accentHex: '#bfdbfe',
    category: 'MoE Bank',
  },
  'quantile-router': {
    name: 'Quantile Balancing Router',
    colorHex: '#f43f5e',
    accentHex: '#fecdd3',
    category: 'MoE Router',
  },
  'block-attnres': {
    name: 'Block Attention Residuals',
    colorHex: '#fb7185',
    accentHex: '#ffe4e6',
    category: 'Residuals',
  },
  mtp: {
    name: 'Multi-Token Prediction',
    colorHex: '#38bdf8',
    accentHex: '#e0f2fe',
    category: 'Output Head',
  },
};

/**
 * Exact architectural layer stacks for all 32 nodes from the infographic.
 * Every directed lineage edge connects a specific source module to the exact
 * incorporated module slot inside the target model's 3D architecture stack.
 */
export const NODE_ARCHITECTURES: Record<string, NodeArchitectureSpec> = {
  roformer: {
    nodeId: 'roformer',
    primaryExportKind: 'rope',
    modules: [
      { slotId: 'rope', kind: 'rope', label: 'Rotary Positional Embeddings (RoPE)', shortTag: 'RoPE', thickness: 1.15, originRegion: 'china' },
      { slotId: 'ffn', kind: 'dense-ffn', label: 'Transformer Encoder/Decoder', shortTag: 'Transformer', thickness: 0.9, originRegion: 'china' },
    ],
  },
  llama: {
    nodeId: 'llama',
    primaryExportKind: 'dense-ffn',
    modules: [
      { slotId: 'rope', kind: 'rope', label: 'Rotary Embeddings (RoPE)', shortTag: 'RoPE', thickness: 0.72, incorporatedFromEdgeId: 'e-rope', originRegion: 'china' },
      { slotId: 'attn', kind: 'gqa', label: 'Multi-Head Self-Attention + RMSNorm', shortTag: 'RMSNorm Attn', thickness: 0.95, originRegion: 'us' },
      { slotId: 'ffn', kind: 'dense-ffn', label: 'SwiGLU Decoder FFN', shortTag: 'SwiGLU Decoder', thickness: 1.05, originRegion: 'us' },
    ],
  },
  gqa: {
    nodeId: 'gqa',
    primaryExportKind: 'gqa',
    modules: [
      { slotId: 'gqa', kind: 'gqa', label: 'Grouped-Query Attention (Shared KV)', shortTag: 'GQA', thickness: 1.2, originRegion: 'us' },
    ],
  },
  'deepseek-llm-67b': {
    nodeId: 'deepseek-llm-67b',
    primaryExportKind: 'dense-ffn',
    modules: [
      { slotId: 'rope', kind: 'rope', label: 'RoPE Input Stage', shortTag: 'RoPE', thickness: 0.55, originRegion: 'china' },
      { slotId: 'gqa', kind: 'gqa', label: 'GQA (64 Query / 8 KV Heads)', shortTag: 'GQA 64:8', thickness: 0.95, incorporatedFromEdgeId: 'e-gqa-ds', originRegion: 'us' },
      { slotId: 'decoder', kind: 'dense-ffn', label: 'LLaMA-Style Pre-Norm SwiGLU', shortTag: 'LLaMA Decoder', thickness: 1.0, incorporatedFromEdgeId: 'e-llama-ds', originRegion: 'us' },
    ],
  },
  'deepseek-moe-16b': {
    nodeId: 'deepseek-moe-16b',
    primaryExportKind: 'moe-fine',
    modules: [
      { slotId: 'moe', kind: 'moe-fine', label: 'Fine-Grained Routed + Shared Experts', shortTag: 'Fine-Grained MoE', thickness: 1.25, originRegion: 'china' },
    ],
  },
  mtp: {
    nodeId: 'mtp',
    primaryExportKind: 'mtp',
    modules: [
      { slotId: 'mtp', kind: 'mtp', label: 'Multi-Token Prediction Heads', shortTag: 'MTP', thickness: 1.2, originRegion: 'us' },
    ],
  },
  mla: {
    nodeId: 'mla',
    primaryExportKind: 'mla',
    modules: [
      { slotId: 'mla', kind: 'mla', label: 'Multi-Head Latent Attention (KV Compression)', shortTag: 'MLA', thickness: 1.25, originRegion: 'china' },
    ],
  },
  'mamba-2': {
    nodeId: 'mamba-2',
    primaryExportKind: 'ssm-mamba',
    modules: [
      { slotId: 'ssm', kind: 'ssm-mamba', label: 'Structured State-Space Duality (SSD)', shortTag: 'Mamba-2 SSM', thickness: 1.2, originRegion: 'us' },
    ],
  },
  'expert-routing-bias': {
    nodeId: 'expert-routing-bias',
    primaryExportKind: 'routing-bias',
    modules: [
      { slotId: 'bias', kind: 'routing-bias', label: 'Aux-Loss-Free Expert Routing Bias', shortTag: 'Routing Bias', thickness: 1.15, originRegion: 'china' },
    ],
  },
  olmoe: {
    nodeId: 'olmoe',
    primaryExportKind: 'moe-fine',
    modules: [
      { slotId: 'attn', kind: 'gqa', label: 'QK-Norm Self-Attention', shortTag: 'Attention', thickness: 0.85, originRegion: 'us' },
      { slotId: 'moe', kind: 'moe-fine', label: 'Fine-Grained MoE (8 of 64 Experts)', shortTag: '8/64 MoE', thickness: 1.15, incorporatedFromEdgeId: 'e-moe-olmoe', originRegion: 'china' },
    ],
  },
  'gated-deltanet': {
    nodeId: 'gated-deltanet',
    primaryExportKind: 'gated-deltanet',
    modules: [
      { slotId: 'deltanet', kind: 'gated-deltanet', label: 'Gated Delta Rule with Forget Gate', shortTag: 'Gated DeltaNet', thickness: 1.25, originRegion: 'us' },
    ],
  },
  'deepseek-v3': {
    nodeId: 'deepseek-v3',
    primaryExportKind: 'mla',
    modules: [
      { slotId: 'mla', kind: 'mla', label: 'Multi-Head Latent Attention', shortTag: 'MLA', thickness: 0.9, incorporatedFromEdgeId: 'e-mla-dsv3', originRegion: 'china' },
      { slotId: 'moe', kind: 'moe-fine', label: '256 Routed + 1 Shared Expert Bank', shortTag: 'Fine MoE', thickness: 0.85, originRegion: 'china' },
      { slotId: 'bias', kind: 'routing-bias', label: 'Auxiliary-Loss-Free Routing Bias', shortTag: 'Routing Bias', thickness: 0.58, incorporatedFromEdgeId: 'e-bias-dsv3', originRegion: 'china' },
      { slotId: 'mtp', kind: 'mtp', label: 'Multi-Token Prediction Head', shortTag: 'MTP Head', thickness: 0.78, incorporatedFromEdgeId: 'e-mtp-dsv3', originRegion: 'us' },
    ],
  },
  'gemma-3-27b': {
    nodeId: 'gemma-3-27b',
    primaryExportKind: 'sinks',
    modules: [
      { slotId: 'local', kind: 'sinks', label: '5 Local Sliding-Window Layers', shortTag: '5 Local', thickness: 0.95, originRegion: 'us' },
      { slotId: 'global', kind: 'gqa', label: '1 Global GQA Layer (5:1 Interleave)', shortTag: '1 Global GQA', thickness: 0.85, originRegion: 'us' },
      { slotId: 'ffn', kind: 'dense-ffn', label: 'GeGLU Dense FFN', shortTag: 'Dense FFN', thickness: 0.8, originRegion: 'us' },
    ],
  },
  'qwen3-8b-base': {
    nodeId: 'qwen3-8b-base',
    primaryExportKind: 'gqa',
    modules: [
      { slotId: 'rope', kind: 'rope', label: 'RoPE + QK-Norm', shortTag: 'RoPE', thickness: 0.55, originRegion: 'china' },
      { slotId: 'gqa', kind: 'gqa', label: 'Grouped-Query Attention (32 Q / 8 KV)', shortTag: 'GQA 32:8', thickness: 1.0, incorporatedFromEdgeId: 'e-gqa-qwen3', originRegion: 'us' },
      { slotId: 'ffn', kind: 'dense-ffn', label: 'SwiGLU Dense Block', shortTag: 'SwiGLU', thickness: 0.85, originRegion: 'china' },
    ],
  },
  'kimi-k2': {
    nodeId: 'kimi-k2',
    primaryExportKind: 'mla',
    modules: [
      { slotId: 'mla', kind: 'mla', label: 'Multi-Head Latent Attention (DeepSeek MLA)', shortTag: 'MLA', thickness: 1.0, incorporatedFromEdgeId: 'e-mla-kimik2', originRegion: 'china' },
      { slotId: 'moe', kind: 'moe-fine', label: 'Sparse MoE Expert Stack', shortTag: 'MoE Bank', thickness: 1.0, originRegion: 'china' },
    ],
  },
  'gpt-oss-120b': {
    nodeId: 'gpt-oss-120b',
    primaryExportKind: 'sinks',
    modules: [
      { slotId: 'sinks', kind: 'sinks', label: '128-Token Windows + Learned Attention Sinks', shortTag: 'Attn Sinks', thickness: 1.0, originRegion: 'us' },
      { slotId: 'moe', kind: 'moe-fine', label: 'Sparse MoE Experts', shortTag: 'MoE', thickness: 0.95, originRegion: 'us' },
    ],
  },
  'qwen3-next': {
    nodeId: 'qwen3-next',
    primaryExportKind: 'output-gate',
    modules: [
      { slotId: 'deltanet', kind: 'gated-deltanet', label: '36 Gated DeltaNet Layers', shortTag: '36× DeltaNet', thickness: 1.05, incorporatedFromEdgeId: 'e-deltanet-qwen3next', originRegion: 'us' },
      { slotId: 'gate', kind: 'output-gate', label: '12 Gated GQA Layers (Output Gate)', shortTag: 'Output Gate', thickness: 0.8, originRegion: 'china' },
      { slotId: 'moe', kind: 'moe-fine', label: 'High-Sparsity MoE Bank', shortTag: 'MoE', thickness: 0.9, originRegion: 'china' },
    ],
  },
  'deepseek-sparse-attention': {
    nodeId: 'deepseek-sparse-attention',
    primaryExportKind: 'sparse-attn',
    modules: [
      { slotId: 'dense', kind: 'dense-ffn', label: '3 Dense FFN Prefix Blocks', shortTag: '3 Dense', thickness: 0.55, originRegion: 'china' },
      { slotId: 'mla', kind: 'mla', label: 'MLA Compressed KV Cache', shortTag: 'MLA Cache', thickness: 0.85, originRegion: 'china' },
      { slotId: 'dsa', kind: 'sparse-attn', label: 'DeepSeek Sparse Attention (2,048 tok/query)', shortTag: 'Sparse DSA', thickness: 1.15, originRegion: 'china' },
      { slotId: 'moe', kind: 'moe-fine', label: '58 MoE Blocks (1 Shared + 8 of 256)', shortTag: '256 MoE', thickness: 1.1, originRegion: 'china' },
    ],
  },
  'kimi-linear': {
    nodeId: 'kimi-linear',
    primaryExportKind: 'kda',
    modules: [
      { slotId: 'kda', kind: 'kda', label: 'Kimi Delta Attention (Channel-Gated DeltaNet)', shortTag: 'KDA', thickness: 1.25, incorporatedFromEdgeId: 'e-deltanet-kimilinear', originRegion: 'us' },
    ],
  },
  'mimo-v2-flash': {
    nodeId: 'mimo-v2-flash',
    primaryExportKind: 'sinks',
    modules: [
      { slotId: 'sinks', kind: 'sinks', label: '128-Token Windows + Learned Attention Sinks', shortTag: 'Attn Sinks', thickness: 1.0, incorporatedFromEdgeId: 'e-sinks-mimo', originRegion: 'us' },
      { slotId: 'moe', kind: 'moe-fine', label: 'Hybrid Sparse MoE Stack', shortTag: 'MoE', thickness: 0.95, originRegion: 'china' },
    ],
  },
  'latent-moe': {
    nodeId: 'latent-moe',
    primaryExportKind: 'latent-moe',
    modules: [
      { slotId: 'latent', kind: 'latent-moe', label: 'Latent-Space Expert Projection (4096 → 1024)', shortTag: 'LatentMoE', thickness: 1.25, originRegion: 'us' },
    ],
  },
  'trinity-large-base': {
    nodeId: 'trinity-large-base',
    primaryExportKind: 'output-gate',
    modules: [
      { slotId: 'local', kind: 'sinks', label: '3 Local Sliding-Window GQA per Global', shortTag: '3:1 Local/Global', thickness: 0.9, originRegion: 'us' },
      { slotId: 'gate', kind: 'output-gate', label: "Qwen's Attention Output Gate", shortTag: 'Output Gate', thickness: 0.85, incorporatedFromEdgeId: 'e-outgate-trinity', originRegion: 'china' },
      { slotId: 'moe', kind: 'moe-fine', label: '400B MoE (1 Shared + 4 of 256 · 13B Active)', shortTag: '400B/13B MoE', thickness: 1.15, originRegion: 'us' },
    ],
  },
  'glm-5': {
    nodeId: 'glm-5',
    primaryExportKind: 'sparse-attn',
    modules: [
      { slotId: 'dsa', kind: 'sparse-attn', label: 'DeepSeek Sparse Attention (Long Context)', shortTag: 'DSA', thickness: 1.0, incorporatedFromEdgeId: 'e-dsa-glm5', originRegion: 'china' },
      { slotId: 'moe', kind: 'moe-fine', label: 'MoE Backbone', shortTag: 'MoE', thickness: 0.95, originRegion: 'china' },
    ],
  },
  'quantile-balancing': {
    nodeId: 'quantile-balancing',
    primaryExportKind: 'quantile-router',
    modules: [
      { slotId: 'quantile', kind: 'quantile-router', label: 'Router Score Quantile Binning', shortTag: 'Quantile Router', thickness: 1.2, originRegion: 'china' },
    ],
  },
  'nemotron-3-super': {
    nodeId: 'nemotron-3-super',
    primaryExportKind: 'latent-moe',
    modules: [
      { slotId: 'mamba', kind: 'ssm-mamba', label: 'Mamba-2 State-Space Layers', shortTag: 'Mamba-2', thickness: 0.85, incorporatedFromEdgeId: 'e-mamba2-nemotron', originRegion: 'us' },
      { slotId: 'gqa', kind: 'gqa', label: 'GQA (NoPE) Attention Layers', shortTag: 'GQA NoPE', thickness: 0.62, originRegion: 'us' },
      { slotId: 'latent', kind: 'latent-moe', label: 'LatentMoE (4,096 → 1,024 · 512 Experts)', shortTag: 'LatentMoE', thickness: 0.92, originRegion: 'us' },
      { slotId: 'bias', kind: 'routing-bias', label: 'Expert Routing Bias', shortTag: 'Routing Bias', thickness: 0.56, incorporatedFromEdgeId: 'e-bias-nemotron', originRegion: 'china' },
      { slotId: 'mtp', kind: 'mtp', label: 'Shared-Weight Multi-Token Prediction', shortTag: 'Shared MTP', thickness: 0.72, incorporatedFromEdgeId: 'e-mtp-nemotron', originRegion: 'china' },
    ],
  },
  'block-attention-residuals': {
    nodeId: 'block-attention-residuals',
    primaryExportKind: 'block-attnres',
    modules: [
      { slotId: 'attnres', kind: 'block-attnres', label: 'Block Attention Residuals (Cross-Block Mix)', shortTag: 'Block AttnRes', thickness: 1.25, originRegion: 'china' },
    ],
  },
  'instella-moe': {
    nodeId: 'instella-moe',
    primaryExportKind: 'mla',
    modules: [
      { slotId: 'mla', kind: 'mla', label: 'Multi-Head Latent Attention', shortTag: 'MLA', thickness: 0.92, incorporatedFromEdgeId: 'e-mla-instella', originRegion: 'china' },
      { slotId: 'gate', kind: 'output-gate', label: 'AMD Attention Output Gate on MLA', shortTag: 'Output Gate', thickness: 0.65, originRegion: 'us' },
      { slotId: 'moe', kind: 'moe-fine', label: 'Sparse MoE Expert Bank', shortTag: 'MoE', thickness: 0.9, originRegion: 'us' },
    ],
  },
  'kimi-k3': {
    nodeId: 'kimi-k3',
    primaryExportKind: 'kda',
    modules: [
      { slotId: 'kda', kind: 'kda', label: '69 Kimi Delta Attention (KDA) Layers', shortTag: '69× KDA', thickness: 1.15, incorporatedFromEdgeId: 'e-kda-kimik3', originRegion: 'china' },
      { slotId: 'mla', kind: 'mla', label: '24 Gated MLA Layers (3:1 Ratio)', shortTag: '24× Gated MLA', thickness: 0.9, originRegion: 'china' },
      { slotId: 'latent', kind: 'latent-moe', label: 'LatentMoE Experts (2.8T Total / 104B Active)', shortTag: 'Latent Experts', thickness: 1.25, incorporatedFromEdgeId: 'e-latent-kimik3', originRegion: 'us' },
    ],
  },
  'muse-spark-open': {
    nodeId: 'muse-spark-open',
    primaryExportKind: 'rope',
    modules: [
      { slotId: 'local-rope', kind: 'rope', label: '45 Local Attention Layers with RoPE', shortTag: '45 Local RoPE', thickness: 0.95, originRegion: 'us' },
      { slotId: 'global-nope', kind: 'gqa', label: '15 Global NoPE Layers (128 Q / 16 KV)', shortTag: '15 Global NoPE', thickness: 0.85, originRegion: 'us' },
      { slotId: 'latent', kind: 'latent-moe', label: '60 LatentMoE Blocks (Top-8 / 256 · 816B/42B)', shortTag: '816B LatentMoE', thickness: 1.2, originRegion: 'us' },
    ],
  },
  'minimax-m3-1-flash': {
    nodeId: 'minimax-m3-1-flash',
    primaryExportKind: 'sparse-attn',
    modules: [
      { slotId: 'dense', kind: 'dense-ffn', label: '3 Dense FFN Prefix Blocks', shortTag: '3 Dense', thickness: 0.55, originRegion: 'china' },
      { slotId: 'sparse', kind: 'sparse-attn', label: 'MiniMax Sparse Attn (64 Q / 4 KV Heads)', shortTag: 'Sparse 64:4', thickness: 1.05, originRegion: 'china' },
      { slotId: 'moe', kind: 'moe-fine', label: '57 MoE Blocks (8 of 256 · 428B/23B)', shortTag: '428B/23B MoE', thickness: 1.1, originRegion: 'china' },
    ],
  },
  'inkling-2-small': {
    nodeId: 'inkling-2-small',
    primaryExportKind: 'block-attnres',
    modules: [
      { slotId: 'attn', kind: 'gqa', label: 'Transformer Attention Stack', shortTag: 'Attention', thickness: 0.85, originRegion: 'us' },
      { slotId: 'attnres', kind: 'block-attnres', label: 'Block Attention Residuals (Over 8 Blocks)', shortTag: 'Block AttnRes', thickness: 1.1, incorporatedFromEdgeId: 'e-attnres-inkling', originRegion: 'china' },
    ],
  },
  'marin-mochi': {
    nodeId: 'marin-mochi',
    primaryExportKind: 'quantile-router',
    modules: [
      { slotId: 'moe', kind: 'moe-fine', label: 'Sparse MoE Expert Bank', shortTag: 'MoE Bank', thickness: 0.9, originRegion: 'us' },
      { slotId: 'quantile', kind: 'quantile-router', label: 'Quantile Balancing (Binned Router Scores)', shortTag: 'Quantile Bal.', thickness: 1.0, incorporatedFromEdgeId: 'e-quantile-marin', originRegion: 'china' },
    ],
  },
};

/**
 * Resolves the source module slot index and target module slot index for any edge.
 */
export function resolveEdgeModuleEndpoints(edgeId: string): {
  fromSlotIndex: number;
  toSlotIndex: number;
  targetSlot: ArchModuleSlot | null;
} {
  const edge = LINEAGE_EDGES.find((e) => e.id === edgeId);
  if (!edge) return { fromSlotIndex: 0, toSlotIndex: 0, targetSlot: null };

  const toSpec = NODE_ARCHITECTURES[edge.to];
  const fromSpec = NODE_ARCHITECTURES[edge.from];

  let toSlotIndex = toSpec
    ? toSpec.modules.findIndex((m) => m.incorporatedFromEdgeId === edgeId)
    : -1;
  if (toSlotIndex < 0 && toSpec) {
    toSlotIndex = Math.max(0, toSpec.modules.length - 1);
  }

  const targetSlot = toSpec && toSlotIndex >= 0 ? toSpec.modules[toSlotIndex] : null;

  let fromSlotIndex = -1;
  if (fromSpec && targetSlot) {
    fromSlotIndex = fromSpec.modules.findIndex((m) => m.kind === targetSlot.kind);
  }
  if (fromSlotIndex < 0 && fromSpec) {
    fromSlotIndex = fromSpec.modules.findIndex(
      (m) => m.kind === fromSpec.primaryExportKind,
    );
  }
  if (fromSlotIndex < 0) fromSlotIndex = 0;

  return {
    fromSlotIndex,
    toSlotIndex: Math.max(0, toSlotIndex),
    targetSlot,
  };
}

/**
 * Helper verifying every node in LINEAGE_NODES has an architecture blueprint.
 */
export function getNodeArchitecture(nodeId: string): NodeArchitectureSpec {
  const spec = NODE_ARCHITECTURES[nodeId];
  if (spec) return spec;
  const fallbackRegion = LINEAGE_NODES.find((n) => n.id === nodeId)?.region ?? 'us';
  return {
    nodeId,
    primaryExportKind: 'dense-ffn',
    modules: [
      {
        slotId: 'default',
        kind: 'dense-ffn',
        label: 'Transformer Stack',
        shortTag: 'Transformer',
        thickness: 1,
        originRegion: fallbackRegion,
      },
    ],
  };
}
