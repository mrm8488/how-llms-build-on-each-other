import * as THREE from 'three';
import type { ArchModuleKind } from '../data/architectureModules';
import type { Region } from '../data/llmLineageData';
import type {
  EdgeCurveSpec,
  ModuleSlotLayout3D,
  NodeLayout3D,
} from '../utils/lineageGraph';
import { REGION_COLORS, type ScenePaletteMaterials } from './materials';
import {
  ARCH_DIAGRAM_COLORS,
  createArchFaceplateTexture,
  createBaseInputPlateTexture,
  createResidualAddTexture,
} from './textures';

export interface BuiltModuleRig {
  slotLayout: ModuleSlotLayout3D;
  /** Group placed inside riser; animated smoothly for exploded view & incorporation docking */
  group: THREE.Group;
  /** Translucent rectangular blueprint slot guide visible inside the rack while an adopted module is gliding in */
  slotGuide: THREE.LineSegments | null;
  /** Crisp rectangular perimeter lock-in flash shown when an adopted technique docks into its bay */
  dockFrame: THREE.LineSegments;
  dockFrameMat: THREE.LineBasicMaterial;
  /** Left-side residual stream "⊕" add/norm junction node attached to this layer */
  residualNode: THREE.Mesh | null;
  /** Meshes that respond to highlight/dim state */
  accentMeshes: THREE.Mesh[];
  bodyMeshes: THREE.Mesh[];
  faceplateMat: THREE.MeshStandardMaterial;
}

export interface BuiltNodeRig {
  layout: NodeLayout3D;
  root: THREE.Group;
  /** Animated inner group that rises smoothly from the plinth */
  riser: THREE.Group;
  /** Ground contact shadow disc (scales in smoothly as rack rises) */
  shadowMesh: THREE.Mesh;
  baseShadowScale: number;
  /** Vertical Transformer rack frame rails + residual stream rail that stretch when exploded */
  chassisRails: THREE.Mesh[];
  baseChassisHeight: number;
  /** Top LM-Head / Output bus cap that lifts smoothly with exploded stack */
  topCap: THREE.Group | null;
  baseTopCapY: number;
  /** Individual modular neural architecture blocks stacked bottom -> top */
  modules: BuiltModuleRig[];
  /** Dedicated invisible hit proxy for fast raycasting */
  hitProxy: THREE.Mesh;
  /** World-space anchor Y for floating label */
  labelY: number;
  /** Cloned per-node materials to dispose cleanly */
  ownedMaterials: THREE.Material[];
}

export interface BuiltEdgeRig {
  spec: EdgeCurveSpec;
  curve: THREE.CatmullRomCurve3;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  totalIndexCount: number;
}

export interface SharedNodeGeometries {
  shadowDisc: THREE.PlaneGeometry;
  baseSlab: THREE.BoxGeometry;
  baseSlabFlagship: THREE.BoxGeometry;
  basePlatePlane: THREE.PlaneGeometry;
  railPost: THREE.BoxGeometry;
  residualAddBox: THREE.BoxGeometry;
  unitBox: THREE.BoxGeometry;
  faceplatePlane: THREE.PlaneGeometry;
  dockFrameEdges: THREE.EdgesGeometry;
  slotGuideEdges: THREE.EdgesGeometry;
  hitBox: THREE.BoxGeometry;
  dispose: () => void;
}

export interface BuilderTextureRegistry {
  maxAniso: number;
  residualAddTex: THREE.CanvasTexture;
  faceplateCache: Map<string, THREE.CanvasTexture>;
  basePlateCache: Map<string, THREE.CanvasTexture>;
  dispose: () => void;
}

export function createBuilderTextureRegistry(maxAniso: number): BuilderTextureRegistry {
  const residualAddTex = createResidualAddTexture(maxAniso);
  const faceplateCache = new Map<string, THREE.CanvasTexture>();
  const basePlateCache = new Map<string, THREE.CanvasTexture>();

  return {
    maxAniso,
    residualAddTex,
    faceplateCache,
    basePlateCache,
    dispose: () => {
      residualAddTex.dispose();
      for (const tex of faceplateCache.values()) tex.dispose();
      for (const tex of basePlateCache.values()) tex.dispose();
      faceplateCache.clear();
      basePlateCache.clear();
    },
  };
}

function getCachedFaceplate(
  reg: BuilderTextureRegistry,
  kind: ArchModuleKind,
  shortTag: string,
  isAdopted: boolean,
  originRegion: Region,
): THREE.CanvasTexture {
  const key = `${kind}|${shortTag}|${isAdopted ? 1 : 0}|${originRegion}`;
  let tex = reg.faceplateCache.get(key);
  if (!tex) {
    tex = createArchFaceplateTexture(kind, shortTag, isAdopted, originRegion, reg.maxAniso);
    reg.faceplateCache.set(key, tex);
  }
  return tex;
}

function getCachedBasePlate(
  reg: BuilderTextureRegistry,
  label: string,
  region: Region,
): THREE.CanvasTexture {
  const key = `${label}|${region}`;
  let tex = reg.basePlateCache.get(key);
  if (!tex) {
    tex = createBaseInputPlateTexture(label, region, reg.maxAniso);
    reg.basePlateCache.set(key, tex);
  }
  return tex;
}

export function createSharedNodeGeometries(): SharedNodeGeometries {
  const shadowDisc = new THREE.PlaneGeometry(2.35, 1.55);
  shadowDisc.rotateX(-Math.PI / 2);

  // Clean rectangular Transformer PCB / rack baseplates (zero jewelry pedestals)
  const baseSlab = new THREE.BoxGeometry(1.52, 0.16, 0.84);
  baseSlab.translate(0, 0.08, 0);

  const baseSlabFlagship = new THREE.BoxGeometry(1.8, 0.18, 0.94);
  baseSlabFlagship.translate(0, 0.09, 0);

  const basePlatePlane = new THREE.PlaneGeometry(1.42, 0.36);
  basePlatePlane.rotateX(-Math.PI / 2);

  // Square architectural rack vertical post (pivot at bottom)
  const railPost = new THREE.BoxGeometry(0.052, 1, 0.052);
  railPost.translate(0, 0.5, 0);

  const residualAddBox = new THREE.BoxGeometry(0.15, 0.15, 0.08);

  // Shared unit cube scaled cleanly into every neural sub-block (QKV heads, MoE blades, MLA slabs, matrices)
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  const faceplatePlane = new THREE.PlaneGeometry(1, 1);

  const tempDockBox = new THREE.BoxGeometry(1.38, 0.54, 0.72);
  const dockFrameEdges = new THREE.EdgesGeometry(tempDockBox);
  tempDockBox.dispose();

  const tempGuideBox = new THREE.BoxGeometry(1.26, 0.44, 0.58);
  const slotGuideEdges = new THREE.EdgesGeometry(tempGuideBox);
  tempGuideBox.dispose();

  const hitBox = new THREE.BoxGeometry(1.75, 1, 1.15);
  hitBox.translate(0, 0.5, 0);

  const all: THREE.BufferGeometry[] = [
    shadowDisc,
    baseSlab,
    baseSlabFlagship,
    basePlatePlane,
    railPost,
    residualAddBox,
    unitBox,
    faceplatePlane,
    dockFrameEdges,
    slotGuideEdges,
    hitBox,
  ];

  return {
    shadowDisc,
    baseSlab,
    baseSlabFlagship,
    basePlatePlane,
    railPost,
    residualAddBox,
    unitBox,
    faceplatePlane,
    dockFrameEdges,
    slotGuideEdges,
    hitBox,
    dispose: () => {
      for (const g of all) g.dispose();
    },
  };
}

/**
 * Helper to add a rectilinear architectural sub-block into a module container.
 */
function addBlock(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  castShadow = false,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Builds an unmistakable 3D Neural Network Architecture Block (rectilinear Transformer / MoE / SSM module)
 * with printed schematic faceplates AND authentic 3D structural sub-components.
 */
function buildSingleArchModule(
  slotLayout: ModuleSlotLayout3D,
  isFlagship: boolean,
  isMultiLayer: boolean,
  geos: SharedNodeGeometries,
  mats: ScenePaletteMaterials,
  texReg: BuilderTextureRegistry,
  ownedMaterials: THREE.Material[],
  castShadow: boolean,
): BuiltModuleRig {
  const { slot, slotHeight } = slotLayout;
  const kind: ArchModuleKind = slot.kind;
  const diagColors = ARCH_DIAGRAM_COLORS[kind];
  const isIncorporated = Boolean(slot.incorporatedFromEdgeId);

  const group = new THREE.Group();
  group.position.set(0, slotLayout.assembledY, 0);

  // Matte-satin engineering materials (ZERO glossy clearcoat, ZERO gem sheen!)
  const housingMat = new THREE.MeshStandardMaterial({
    color: diagColors.bodyHex,
    roughness: 0.72,
    metalness: 0.16,
    emissive: new THREE.Color(diagColors.bodyHex),
    emissiveIntensity: 0.14,
  });

  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x0d1422,
    roughness: 0.82,
    metalness: 0.12,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: diagColors.accentHex,
    roughness: 0.42,
    metalness: 0.18,
    emissive: new THREE.Color(diagColors.accentHex),
    emissiveIntensity: isIncorporated ? 0.55 : 0.34,
  });

  const faceplateTex = getCachedFaceplate(
    texReg,
    kind,
    slot.shortTag,
    isIncorporated,
    slot.originRegion,
  );
  const faceplateMat = new THREE.MeshStandardMaterial({
    map: faceplateTex,
    roughness: 0.88,
    metalness: 0.0,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: faceplateTex,
    emissiveIntensity: 0.48,
  });

  const dockFrameMat = new THREE.LineBasicMaterial({
    color: isIncorporated ? 0xfbbf24 : diagColors.accentHex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  ownedMaterials.push(housingMat, darkRecessMat, accentMat, faceplateMat, dockFrameMat);

  const accentMeshes: THREE.Mesh[] = [];
  const bodyMeshes: THREE.Mesh[] = [];

  // Rectilinear engineering module dimensions
  const W = isFlagship ? 1.54 : 1.28;
  const H = Math.max(0.38, Math.min(0.76, slotHeight * 0.92));
  const D = isFlagship ? 0.62 : 0.54;

  // Front & back printed ML schematic faceplates (flush on the front/back of the compute block)
  const attachFaceplates = (fw: number, fh: number, fz: number) => {
    const front = new THREE.Mesh(geos.faceplatePlane, faceplateMat);
    front.scale.set(fw, fh, 1);
    front.position.set(0, 0, fz + 0.008);
    group.add(front);

    const back = new THREE.Mesh(geos.faceplatePlane, faceplateMat);
    back.scale.set(fw, fh, 1);
    back.position.set(0, 0, -(fz + 0.008));
    back.rotation.y = Math.PI;
    group.add(back);
  };

  switch (kind) {
    case 'moe-fine': {
      // Unmistakable Raschka MoE Architecture:
      // Bottom Router Gate bar + open rack holding 1 wider Shared Expert blade + 6 thin Routed Expert blades!
      const routerH = H * 0.22;
      const routerBar = addBlock(group, geos.unitBox, mats.darkBasePlinth, W, routerH, D, 0, -H * 0.39, 0, castShadow);
      const topCollector = addBlock(group, geos.unitBox, mats.darkBasePlinth, W, routerH * 0.72, D, 0, H * 0.42, 0, castShadow);
      bodyMeshes.push(routerBar, topCollector);

      // Subtle backplate so the schematic diagram reads crisply behind/beside the blades
      const coreBack = addBlock(group, geos.unitBox, darkRecessMat, W * 0.96, H * 0.62, D * 0.38, 0, 0.02, -D * 0.16);
      bodyMeshes.push(coreBack);

      const bladeH = H * 0.62;
      const bladeD = D * 0.88;
      // 1 wider Shared Expert slab on the left
      const sharedW = W * 0.2;
      const shared = addBlock(
        group,
        geos.unitBox,
        accentMat,
        sharedW,
        bladeH,
        bladeD,
        -W * 0.37,
        0.02,
        0.02,
        castShadow,
      );
      accentMeshes.push(shared);

      // 6 discrete parallel vertical Routed Expert blades (3 active illuminated, 3 dark recessed)
      const expertCount = 6;
      const startX = -W * 0.17;
      const spanW = W * 0.64;
      const step = spanW / (expertCount - 1);
      const activeExperts = new Set([0, 2, 4]);
      for (let i = 0; i < expertCount; i++) {
        const isAct = activeExperts.has(i);
        const blade = addBlock(
          group,
          geos.unitBox,
          isAct ? housingMat : darkRecessMat,
          step * 0.62,
          bladeH,
          isAct ? bladeD : bladeD * 0.76,
          startX + i * step,
          0.02,
          isAct ? 0.03 : -0.02,
          castShadow,
        );
        if (isAct) {
          bodyMeshes.push(blade);
          // Active expert top status strip
          const strip = addBlock(
            group,
            geos.unitBox,
            accentMat,
            step * 0.62,
            0.035,
            bladeD * 0.96,
            startX + i * step,
            bladeH * 0.48,
            0.03,
          );
          accentMeshes.push(strip);
        }
      }
      // Compact schematic label plate mounted cleanly across the bottom router bus
      attachFaceplates(W * 0.94, H * 0.86, D * 0.5);
      break;
    }

    case 'latent-moe': {
      // LatentMoE (4096 -> 1024): Wide bottom Down-Proj bar + compact narrow middle Latent Expert blades + wide top Up-Proj bar!
      const projH = H * 0.26;
      const downProj = addBlock(group, geos.unitBox, housingMat, W, projH, D, 0, -H * 0.37, 0, castShadow);
      const upProj = addBlock(group, geos.unitBox, housingMat, W, projH, D, 0, H * 0.37, 0, castShadow);
      bodyMeshes.push(downProj, upProj);

      // Narrow recessed latent bay housing 5 compact parallel expert cards
      const latentBay = addBlock(group, geos.unitBox, darkRecessMat, W * 0.66, H * 0.48, D * 0.78, 0, 0, 0);
      bodyMeshes.push(latentBay);

      for (let i = 0; i < 5; i++) {
        const lx = -W * 0.24 + i * (W * 0.12);
        const isAct = i === 1 || i === 3;
        const ex = addBlock(
          group,
          geos.unitBox,
          isAct ? accentMat : housingMat,
          W * 0.085,
          H * 0.46,
          D * 0.9,
          lx,
          0,
          0.02,
        );
        if (isAct) accentMeshes.push(ex);
        else bodyMeshes.push(ex);
      }
      attachFaceplates(W * 0.94, H * 0.88, D * 0.5);
      break;
    }

    case 'mla': {
      // Multi-Head Latent Attention (MLA): Rectilinear Low-Rank Bottleneck Compression Stack (NO pink hourglass cone!)
      const tierH = H * 0.3;
      const botSlab = addBlock(group, geos.unitBox, housingMat, W, tierH, D, 0, -H * 0.35, 0, castShadow);
      const topSlab = addBlock(group, geos.unitBox, housingMat, W, tierH, D, 0, H * 0.35, 0, castShadow);
      // Visibly pinched rectangular c_KV Latent Cache core bar between the wide input/output projections
      const latentCore = addBlock(group, geos.unitBox, accentMat, W * 0.56, H * 0.38, D * 0.72, 0, 0, 0, castShadow);
      // Dark side compression brackets framing the bottleneck
      addBlock(group, geos.unitBox, darkRecessMat, W * 0.14, H * 0.34, D * 0.55, -W * 0.39, 0, 0);
      addBlock(group, geos.unitBox, darkRecessMat, W * 0.14, H * 0.34, D * 0.55, W * 0.39, 0, 0);
      bodyMeshes.push(botSlab, topSlab);
      accentMeshes.push(latentCore);
      attachFaceplates(W * 0.94, H * 0.88, D * 0.5);
      break;
    }

    case 'gqa': {
      // Grouped-Query Attention: Main compute slab + protruding top bank of 6 Query head tiles & 2 wider shared KV tiles!
      const baseBody = addBlock(group, geos.unitBox, housingMat, W, H * 0.78, D, 0, -H * 0.1, 0, castShadow);
      bodyMeshes.push(baseBody);

      // Protruding Q-head array on top-left (6 thin Query head tiles)
      for (let i = 0; i < 6; i++) {
        const qx = -W * 0.42 + i * (W * 0.095);
        const qTile = addBlock(group, geos.unitBox, accentMat, W * 0.068, H * 0.24, D * 0.78, qx, H * 0.38, 0);
        accentMeshes.push(qTile);
      }
      // 2 wider Shared K / V head blocks on top-right
      for (let k = 0; k < 2; k++) {
        const kx = W * 0.2 + k * (W * 0.19);
        const kvTile = addBlock(group, geos.unitBox, mats.brushedTitanium, W * 0.15, H * 0.24, D * 0.82, kx, H * 0.38, 0);
        bodyMeshes.push(kvTile);
      }
      attachFaceplates(W * 0.94, H * 0.74, D * 0.5);
      break;
    }

    case 'sparse-attn': {
      // Sparse Attention (DSA / MiniMax): Matte compute slab + 3D top 4x4 sparse token-selection matrix grid!
      const body = addBlock(group, geos.unitBox, housingMat, W, H * 0.82, D, 0, -H * 0.08, 0, castShadow);
      bodyMeshes.push(body);

      // 3D Sparse Attention Matrix tiles across the top surface (selected top-k cells protrude & highlight)
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          const isSelected = c === 0 || (r + c * 2) % 3 === 0;
          const tile = addBlock(
            group,
            geos.unitBox,
            isSelected ? accentMat : darkRecessMat,
            W * 0.125,
            isSelected ? H * 0.18 : H * 0.07,
            D * 0.24,
            -W * 0.38 + c * (W * 0.152),
            H * 0.36 + (isSelected ? 0.03 : 0),
            -D * 0.28 + r * (D * 0.28),
          );
          if (isSelected) accentMeshes.push(tile);
        }
      }
      attachFaceplates(W * 0.94, H * 0.78, D * 0.5);
      break;
    }

    case 'sinks': {
      // Sliding Window + Learned Attention Sinks: Compute slab + tall amber Column-0 Sink pillar + local window bar bank
      const body = addBlock(group, geos.unitBox, housingMat, W, H * 0.82, D, 0, -H * 0.08, 0, castShadow);
      bodyMeshes.push(body);

      // Prominent Column-0 Sink Token anchor bar on the left top edge
      const sinkBar = addBlock(group, geos.unitBox, mats.warmBrass, W * 0.14, H * 0.26, D * 0.86, -W * 0.39, H * 0.4, 0);
      accentMeshes.push(sinkBar);

      // Local sliding window bars on the right half
      for (let i = 0; i < 4; i++) {
        const winBar = addBlock(
          group,
          geos.unitBox,
          accentMat,
          W * 0.12,
          H * 0.18,
          D * 0.78,
          W * 0.04 + i * (W * 0.14),
          H * 0.37,
          0,
        );
        accentMeshes.push(winBar);
      }
      attachFaceplates(W * 0.94, H * 0.78, D * 0.5);
      break;
    }

    case 'ssm-mamba': {
      // Mamba-2 State-Space: Stacked horizontal recurrent state plates + rectangular Right-Side Feedback Loop Pipe!
      const body = addBlock(group, geos.unitBox, housingMat, W * 0.9, H * 0.94, D, -W * 0.04, 0, 0, castShadow);
      bodyMeshes.push(body);

      // Prominent rectangular recurrent state feedback pipe wrapping around the right side (h_{t-1} -> h_t)
      const pipeRight = addBlock(group, geos.unitBox, accentMat, 0.07, H * 0.92, 0.09, W * 0.49, 0, 0);
      const pipeTop = addBlock(group, geos.unitBox, accentMat, 0.16, 0.06, 0.09, W * 0.44, H * 0.43, 0);
      const pipeBot = addBlock(group, geos.unitBox, accentMat, 0.16, 0.06, 0.09, W * 0.44, -H * 0.43, 0);
      accentMeshes.push(pipeRight, pipeTop, pipeBot);

      attachFaceplates(W * 0.84, H * 0.86, D * 0.5);
      break;
    }

    case 'gated-deltanet':
    case 'kda': {
      // Gated DeltaNet / KDA: Fast-weight memory matrix slab + vertical Forget-Gate bypass rail on the right!
      const body = addBlock(group, geos.unitBox, housingMat, W * 0.92, H * 0.92, D, -W * 0.03, 0, 0, castShadow);
      bodyMeshes.push(body);

      // Top memory matrix cell array (4x2 fast-weight state tiles)
      for (let i = 0; i < 4; i++) {
        const cell = addBlock(
          group,
          geos.unitBox,
          i % 2 === 0 ? accentMat : darkRecessMat,
          W * 0.16,
          0.06,
          D * 0.68,
          -W * 0.32 + i * (W * 0.2),
          H * 0.48,
          0,
        );
        if (i % 2 === 0) accentMeshes.push(cell);
      }

      // External Forget-Gate (alpha) control rail along right edge
      const alphaRail = addBlock(group, geos.unitBox, mats.warmBrass, 0.075, H * 0.88, 0.11, W * 0.48, 0, 0);
      accentMeshes.push(alphaRail);

      attachFaceplates(W * 0.86, H * 0.84, D * 0.5);
      break;
    }

    case 'output-gate': {
      // Attention Output Gate: Slim precision gating crossbar + raised central sigmoid valve block
      const bar = addBlock(group, geos.unitBox, housingMat, W, H * 0.86, D * 0.92, 0, 0, 0, castShadow);
      const valve = addBlock(group, geos.unitBox, accentMat, W * 0.26, H * 0.22, D * 0.98, 0, H * 0.48, 0);
      bodyMeshes.push(bar);
      accentMeshes.push(valve);
      attachFaceplates(W * 0.94, H * 0.82, D * 0.46);
      break;
    }

    case 'routing-bias':
    case 'quantile-router': {
      // Precision MoE Router Balancing Bar: Matte control bar + 6 mini 3D balanced bar-chart columns + brass threshold rail!
      const base = addBlock(group, geos.unitBox, housingMat, W, H * 0.72, D * 0.92, 0, -H * 0.12, 0, castShadow);
      bodyMeshes.push(base);

      // 6 leveled load-balance bars along top edge
      for (let i = 0; i < 6; i++) {
        const bx = -W * 0.37 + i * (W * 0.148);
        const bh = H * (0.2 + (i % 2 === 0 ? 0.03 : 0.01));
        const col = addBlock(group, geos.unitBox, accentMat, W * 0.095, bh, D * 0.42, bx, H * 0.34, 0);
        accentMeshes.push(col);
      }
      // Horizontal target threshold brass rail
      const rail = addBlock(group, geos.unitBox, mats.warmBrass, W * 0.92, 0.032, 0.05, 0, H * 0.42, D * 0.28);
      accentMeshes.push(rail);

      attachFaceplates(W * 0.94, H * 0.68, D * 0.46);
      break;
    }

    case 'block-attnres': {
      // Block Attention Residuals: Mixer slab + 3 external stepped vertical skip-connection bypass buses
      const body = addBlock(group, geos.unitBox, housingMat, W * 0.9, H * 0.88, D * 0.9, 0, 0, 0, castShadow);
      bodyMeshes.push(body);

      for (const side of [-1, 1]) {
        const bus = addBlock(group, geos.unitBox, accentMat, 0.075, H * 1.06, 0.12, side * W * 0.48, 0, 0);
        accentMeshes.push(bus);
      }
      attachFaceplates(W * 0.86, H * 0.82, D * 0.45);
      break;
    }

    case 'mtp': {
      // Multi-Token Prediction: Shared hidden-state bus + 3 distinct parallel stepped Lookahead Head cards (t+1, t+2, t+3)!
      const busH = H * 0.22;
      const bus = addBlock(group, geos.unitBox, mats.darkBasePlinth, W, busH, D * 0.94, 0, -H * 0.38, 0, castShadow);
      bodyMeshes.push(bus);

      // 3 distinct vertical prediction head cards side-by-side (t+1 tallest, t+2, t+3)
      const cardW = W * 0.29;
      for (let i = 0; i < 3; i++) {
        const cx = -W * 0.33 + i * (W * 0.33);
        const cardH = H * (0.76 - i * 0.08);
        const card = addBlock(
          group,
          geos.unitBox,
          i === 0 ? accentMat : housingMat,
          cardW,
          cardH,
          D * 0.84,
          cx,
          -H * 0.26 + cardH * 0.5,
          0,
          castShadow,
        );
        if (i === 0) accentMeshes.push(card);
        else bodyMeshes.push(card);

        // Crisp top token-step accent cap on each lookahead head
        const cap = addBlock(
          group,
          geos.unitBox,
          accentMat,
          cardW,
          0.036,
          D * 0.86,
          cx,
          -H * 0.26 + cardH + 0.015,
          0,
        );
        accentMeshes.push(cap);
      }
      attachFaceplates(W * 0.94, H * 0.84, D * 0.47);
      break;
    }

    case 'rope': {
      // Rotary Positional Embeddings: Clean rectilinear Q/K phase-encoding plate + top paired phase bars
      const plate = addBlock(group, geos.unitBox, housingMat, W, H * 0.84, D * 0.92, 0, -H * 0.06, 0, castShadow);
      bodyMeshes.push(plate);
      for (let i = 0; i < 4; i++) {
        const px = -W * 0.34 + i * (W * 0.225);
        const bar = addBlock(group, geos.unitBox, accentMat, W * 0.16, 0.065, D * 0.45, px, H * 0.4, 0);
        accentMeshes.push(bar);
      }
      attachFaceplates(W * 0.94, H * 0.8, D * 0.46);
      break;
    }

    case 'dense-ffn':
    default: {
      // SwiGLU Dense FFN: Solid graphite-slate compute block with dual Gate/Up top projection bars
      const slab = addBlock(group, geos.unitBox, housingMat, W, H * 0.88, D, 0, -H * 0.04, 0, castShadow);
      const leftUp = addBlock(group, geos.unitBox, mats.brushedTitanium, W * 0.44, H * 0.12, D * 0.86, -W * 0.24, H * 0.44, 0);
      const rightGate = addBlock(group, geos.unitBox, mats.brushedTitanium, W * 0.44, H * 0.12, D * 0.86, W * 0.24, H * 0.44, 0);
      bodyMeshes.push(slab, leftUp, rightGate);
      attachFaceplates(W * 0.94, H * 0.82, D * 0.5);
      break;
    }
  }

  // Adopted/incorporated technique brass top corner rail indicator
  if (isIncorporated) {
    const graftRail = addBlock(group, geos.unitBox, mats.warmBrass, W + 0.06, 0.036, D + 0.05, 0, -H * 0.49, 0);
    accentMeshes.push(graftRail);
  }

  // Left-side Residual Stream "⊕" Add & Norm junction node (visually defines a Transformer block!)
  let residualNode: THREE.Mesh | null = null;
  if (isMultiLayer) {
    const resMat = new THREE.MeshStandardMaterial({
      map: texReg.residualAddTex,
      roughness: 0.4,
      metalness: 0.2,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texReg.residualAddTex,
      emissiveIntensity: 0.35,
    });
    ownedMaterials.push(resMat);
    residualNode = new THREE.Mesh(geos.residualAddBox, resMat);
    residualNode.position.set(-(W * 0.5 + 0.16), H * 0.34, 0.06);
    group.add(residualNode);

    // Horizontal residual tap-in bar from the block out to the left skip-connection rail
    addBlock(
      group,
      geos.unitBox,
      mats.brushedTitanium,
      0.16,
      0.036,
      0.04,
      -(W * 0.5 + 0.07),
      H * 0.34,
      0.06,
    );
  }

  // Crisp rectangular perimeter lock-in flash (fires when an adopted module docks into its bay)
  const dockFrame = new THREE.LineSegments(geos.dockFrameEdges, dockFrameMat);
  dockFrame.scale.set(W / 1.38, H / 0.54, D / 0.72);
  dockFrame.visible = false;
  group.add(dockFrame);

  // Subtle rectangular Blueprint Slot Guide left inside the rack bay while adopted module is mid-flight
  let slotGuide: THREE.LineSegments | null = null;
  if (isIncorporated) {
    const guideMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    ownedMaterials.push(guideMat);
    slotGuide = new THREE.LineSegments(geos.slotGuideEdges, guideMat);
    slotGuide.scale.set(W / 1.26, H / 0.44, D / 0.58);
    slotGuide.position.set(0, slotLayout.assembledY, 0);
    slotGuide.visible = false;
  }

  return {
    slotLayout,
    group,
    slotGuide,
    dockFrame,
    dockFrameMat,
    residualNode,
    accentMeshes,
    bodyMeshes,
    faceplateMat,
  };
}

/**
 * Builds a precision 3D Transformer Architecture Rack / Compute Block Stack for a milestone node.
 */
export function buildNodeMonument(
  layout: NodeLayout3D,
  geos: SharedNodeGeometries,
  mats: ScenePaletteMaterials,
  texReg: BuilderTextureRegistry,
  castShadow: boolean,
): BuiltNodeRig {
  const { node, x, z, height, moduleSlots } = layout;
  const isUs = node.region === 'us';
  const isFlagship = node.kind === 'flagship';
  const isMultiLayer = moduleSlots.length >= 2;

  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.name = `node-${node.id}`;

  const ownedMaterials: THREE.Material[] = [];

  // Grounding contact shadow flush on terrace deck
  const baseShadowScale = isFlagship ? 1.18 : 0.96;
  const shadowMesh = new THREE.Mesh(geos.shadowDisc, mats.contactShadow);
  shadowMesh.position.y = 0.016;
  shadowMesh.scale.setScalar(baseShadowScale);
  root.add(shadowMesh);

  // Riser group animates upward as timeline reaches this milestone
  const riser = new THREE.Group();
  root.add(riser);

  // 1. Rectilinear dark-anodized Transformer PCB Base Slab + Front Region Stripe + Printed Base Plate
  const base = new THREE.Mesh(
    isFlagship ? geos.baseSlabFlagship : geos.baseSlab,
    mats.darkBasePlinth,
  );
  base.castShadow = castShadow;
  base.receiveShadow = true;
  riser.add(base);

  const baseW = isFlagship ? 1.8 : 1.52;
  const baseH = isFlagship ? 0.18 : 0.16;
  const baseD = isFlagship ? 0.94 : 0.84;

  // Front & back region color bezel bar along the base slab
  const trimMat = (isUs ? mats.usAccentGlow : mats.chinaAccentGlow).clone();
  trimMat.emissiveIntensity = 0.72;
  ownedMaterials.push(trimMat);
  addBlock(riser, geos.unitBox, trimMat, baseW + 0.02, 0.045, 0.04, 0, baseH - 0.03, baseD * 0.5 + 0.01);
  addBlock(riser, geos.unitBox, trimMat, baseW + 0.02, 0.045, 0.04, 0, baseH - 0.03, -(baseD * 0.5 + 0.01));

  // Printed baseplate label ("TOKEN EMBEDDING" for multi-layer models, "TECH MODULE" for single innovations)
  const baseLabelTex = getCachedBasePlate(
    texReg,
    isMultiLayer ? 'TOKEN EMBEDDING' : 'TECH MODULE',
    node.region,
  );
  const basePlateMat = new THREE.MeshStandardMaterial({
    map: baseLabelTex,
    roughness: 0.65,
    metalness: 0.1,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: baseLabelTex,
    emissiveIntensity: 0.25,
  });
  ownedMaterials.push(basePlateMat);
  const basePlate = new THREE.Mesh(geos.basePlatePlane, basePlateMat);
  basePlate.scale.set(isFlagship ? 1.14 : 0.96, 1, 1);
  basePlate.position.set(0, baseH + 0.006, 0.2);
  riser.add(basePlate);

  // 2. Vertical Transformer Rack Side Frame Rails + Left-Side Residual Skip-Connection Bus
  const chassisRails: THREE.Mesh[] = [];
  const topSlot = moduleSlots[moduleSlots.length - 1];
  const baseTopY = topSlot ? topSlot.assembledY + topSlot.slotHeight * 0.5 + 0.12 : height;
  const baseChassisHeight = Math.max(0.65, baseTopY - baseH);

  let topCap: THREE.Group | null = null;
  if (isMultiLayer) {
    const rackHalfW = isFlagship ? 0.8 : 0.67;
    // Left & right structural rack columns
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(geos.railPost, mats.brushedTitanium);
      post.position.set(side * rackHalfW, baseH, -0.18);
      post.scale.set(1, baseChassisHeight, 1);
      riser.add(post);
      chassisRails.push(post);
    }

    // Prominent Left-Side Residual Skip-Connection Vertical Bus Rail (x -> + -> + -> out)
    const resRailMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.35,
      metalness: 0.55,
      emissive: new THREE.Color(0x64748b),
      emissiveIntensity: 0.3,
    });
    ownedMaterials.push(resRailMat);
    const residualBusRail = new THREE.Mesh(geos.railPost, resRailMat);
    residualBusRail.position.set(-(rackHalfW + 0.13), baseH, 0.06);
    residualBusRail.scale.set(0.85, baseChassisHeight, 0.85);
    riser.add(residualBusRail);
    chassisRails.push(residualBusRail);

    // Top LM Head / Output Bus Cap spanning across the top of the Transformer stack
    topCap = new THREE.Group();
    topCap.position.set(0, baseTopY, 0);
    addBlock(topCap, geos.unitBox, mats.brushedTitanium, baseW * 0.92, 0.075, 0.44, 0, 0.04, -0.04);
    addBlock(topCap, geos.unitBox, trimMat, baseW * 0.62, 0.032, 0.12, 0, 0.09, 0.1);
    riser.add(topCap);
  } else {
    // Clean twin low-profile lab dock risers holding the standalone innovation module cartridge
    for (const side of [-1, 1]) {
      const mount = new THREE.Mesh(geos.railPost, mats.brushedTitanium);
      mount.position.set(side * 0.42, baseH, 0);
      mount.scale.set(1.4, Math.max(0.28, moduleSlots[0].assembledY - baseH - 0.18), 1.8);
      riser.add(mount);
      chassisRails.push(mount);
    }
  }

  // 3. Build each real stacked neural architecture block
  const modules: BuiltModuleRig[] = moduleSlots.map((slotLayout) => {
    const modRig = buildSingleArchModule(
      slotLayout,
      isFlagship,
      isMultiLayer,
      geos,
      mats,
      texReg,
      ownedMaterials,
      castShadow,
    );
    riser.add(modRig.group);
    if (modRig.slotGuide) {
      riser.add(modRig.slotGuide);
    }
    return modRig;
  });

  // Dedicated invisible hit proxy for fast raycasting
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  ownedMaterials.push(hitMat);
  const hitProxy = new THREE.Mesh(geos.hitBox, hitMat);
  hitProxy.scale.set(
    isFlagship ? 1.15 : 1.0,
    Math.max(height, baseTopY) + 0.65,
    isFlagship ? 1.15 : 1.0,
  );
  hitProxy.userData = { nodeId: node.id };
  root.add(hitProxy);

  return {
    layout,
    root,
    riser,
    shadowMesh,
    baseShadowScale,
    chassisRails,
    baseChassisHeight,
    topCap,
    baseTopCapY: baseTopY,
    modules,
    hitProxy,
    labelY: Math.max(height, baseTopY) + 0.56,
    ownedMaterials,
  };
}

/**
 * Builds a smooth 3D vaulted optical conduit tube anchored directly to exact module slots.
 */
export function buildEdgeConduit(spec: EdgeCurveSpec): BuiltEdgeRig {
  const pts = spec.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);

  const tubularSegments = spec.isCrossBorder ? 44 : 34;
  const radius = spec.edge.strength === 'explicit' ? 0.058 : 0.038;
  const radialSegments = 6;

  const geometry = new THREE.TubeGeometry(
    curve,
    tubularSegments,
    radius,
    radialSegments,
    false,
  );
  const totalIndexCount = geometry.index
    ? geometry.index.count
    : geometry.attributes.position.count;

  const isFromUs = spec.fromNode.node.region === 'us';
  const baseColor = isFromUs
    ? REGION_COLORS.us.bright
    : REGION_COLORS.china.bright;
  const emissiveColor = isFromUs ? 0x2563eb : 0xdc2626;

  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: new THREE.Color(emissiveColor),
    emissiveIntensity: spec.edge.strength === 'explicit' ? 0.68 : 0.32,
    roughness: 0.28,
    metalness: 0.35,
    transparent: true,
    opacity: spec.edge.strength === 'explicit' ? 0.84 : 0.44,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `edge-${spec.edge.id}`;
  mesh.renderOrder = 2;

  return {
    spec,
    curve,
    mesh,
    material,
    totalIndexCount,
  };
}

/**
 * Rebuilds a conduit's curve & TubeGeometry so its endpoints plug directly into the
 * exact current (assembled or exploded) Y elevation of its source and target module slots.
 */
export function rebuildEdgeConduitEndpoints(
  rig: BuiltEdgeRig,
  startY: number,
  endY: number,
): void {
  const { spec } = rig;
  const pts = spec.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const origStartY = pts[0].y;
  const origEndY = pts[pts.length - 1].y;
  const dStart = startY - origStartY;
  const dEnd = endY - origEndY;

  pts[0].y = startY;
  pts[pts.length - 1].y = endY;

  if (pts.length === 5) {
    pts[1].y += dStart * 0.65;
    pts[2].y += Math.max(dStart, dEnd) * 0.45;
    pts[3].y += dEnd * 0.65;
  } else if (pts.length === 3) {
    pts[1].y += Math.max(dStart, dEnd) * 0.55;
  }

  const nextCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
  const tubularSegments = spec.isCrossBorder ? 44 : 34;
  const radius = spec.edge.strength === 'explicit' ? 0.058 : 0.038;
  const nextGeo = new THREE.TubeGeometry(nextCurve, tubularSegments, radius, 6, false);

  rig.mesh.geometry.dispose();
  rig.mesh.geometry = nextGeo;
  rig.curve = nextCurve;
  rig.totalIndexCount = nextGeo.index
    ? nextGeo.index.count
    : nextGeo.attributes.position.count;
}

