import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CHINA_TERRACE_Z,
  SPINE_MAX_X,
  SPINE_MIN_X,
  US_TERRACE_Z,
  computeChronologicalPositions,
  getActiveMilestoneAtProgress,
  getLineageHighlightSet,
  isEdgeMatchingFilter,
  isNodeMatchingFilter,
  type EdgeCurveSpec,
  type FilterMode,
  type LineageHighlightSet,
  type NodeLayout3D,
  type YearMarker3D,
} from '../utils/lineageGraph';
import {
  buildEdgeConduit,
  buildNodeMonument,
  createBuilderTextureRegistry,
  createSharedNodeGeometries,
  rebuildEdgeConduitEndpoints,
  type BuilderTextureRegistry,
  type BuiltEdgeRig,
  type BuiltNodeRig,
  type SharedNodeGeometries,
} from './builders';
import {
  REGION_COLORS,
  createSceneMaterials,
  type ScenePaletteMaterials,
} from './materials';
import {
  createBrushedBumpTexture,
  createContactShadowTexture,
  createDeckGridTexture,
  createTerraceBannerTexture,
  createYearPlaqueTexture,
} from './textures';

export type CameraPreset = 'overview' | 'bridge' | 'top' | 'follow';

export interface SceneCallbacks {
  onSelectNode: (nodeId: string | null) => void;
  onHoverNode: (nodeId: string | null) => void;
  onProgressTick: (progress: number, activeNodeId: string) => void;
  onPlaybackEnd: () => void;
  onContextLost: (lost: boolean) => void;
}

export interface SceneStateSnapshot {
  progress: number;
  isPlaying: boolean;
  playbackSpeed: number;
  selectedId: string | null;
  filter: FilterMode;
  cameraPreset: CameraPreset;
  showLabels: boolean;
  explodeArch: boolean;
}

// Module-scoped reusable scratch math objects (zero per-frame GC allocation)
const _vPos = new THREE.Vector3();
const _vTan = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _vProj = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const _color = new THREE.Color();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

const PHOTONS_PER_EDGE = 5;
const FULL_PLAYBACK_DURATION_SEC = 19; // 2021 -> 2026 brisk chronological story playback

interface LabelEntry {
  el: HTMLButtonElement;
  nodeId: string;
  layout: NodeLayout3D;
  labelY: number;
}

interface EdgeLabelEntry {
  el: HTMLDivElement;
  edgeRig: BuiltEdgeRig;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class LineageSceneController {
  private container: HTMLDivElement;
  private labelOverlay: HTMLDivElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private reducedMotion: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private sharedGeos: SharedNodeGeometries;
  private materials: ScenePaletteMaterials;
  private builderTexReg: BuilderTextureRegistry;
  private extraGeometries: THREE.BufferGeometry[] = [];
  private extraMaterials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  public readonly layouts: NodeLayout3D[];
  public readonly layoutById: Map<string, NodeLayout3D>;
  public readonly yearMarkers: YearMarker3D[];
  public readonly edgeSpecs: EdgeCurveSpec[];

  private nodeRigs: BuiltNodeRig[] = [];
  private nodeRigById = new Map<string, BuiltNodeRig>();
  private edgeRigs: BuiltEdgeRig[] = [];
  private edgeRigById = new Map<string, BuiltEdgeRig>();
  private hitProxies: THREE.Mesh[] = [];
  private photonMesh!: THREE.InstancedMesh;
  private progressRailMesh!: THREE.Mesh;
  private cursorBeaconGroup!: THREE.Group;

  // Projected DOM labels
  private nodeLabels: LabelEntry[] = [];
  private edgeLabels: EdgeLabelEntry[] = [];
  private moduleCalloutEls: HTMLDivElement[] = [];

  // Interactive & animation state
  private state: SceneStateSnapshot;
  private hoveredId: string | null = null;
  private highlightSet: LineageHighlightSet;
  private currentRiserProgress = new Map<string, number>();
  private currentExplodeAmount = new Map<string, number>();
  private moduleDockPulseAge = new Map<string, number>();
  private prevEdgeRevealed = new Map<string, boolean>();
  /** Active focused incorporation replay timer (wall-clock based so speed matches across GPU & software WebGL) */
  private activeIncorporationReplay: { nodeId: string; startMs: number; duration: number } | null = null;

  // Camera transition state
  private cameraAnimating = false;
  private targetCamPos = new THREE.Vector3(0, 22.8, 39.2);
  private targetControlsLook = new THREE.Vector3(0, 1.3, 0);

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(-99, -99);
  private pointerDownPos = { x: 0, y: 0 };
  private lastRaycastMs = 0;

  // Loop & timing
  private disposed = false;
  private frameId = 0;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private lastProgressEmitMs = 0;

  // Bound event listeners for clean removal
  private handleResizeBound: () => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(
    container: HTMLDivElement,
    labelOverlay: HTMLDivElement,
    initialState: SceneStateSnapshot,
    callbacks: SceneCallbacks,
  ) {
    this.container = container;
    this.labelOverlay = labelOverlay;
    this.callbacks = callbacks;
    this.state = { ...initialState };
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const computed = computeChronologicalPositions();
    this.layouts = computed.layouts;
    this.layoutById = computed.layoutById;
    this.yearMarkers = computed.yearMarkers;
    this.edgeSpecs = computed.edgeSpecs;
    this.highlightSet = getLineageHighlightSet(this.state.selectedId);

    // 1. Renderer setup (modern PBR + software-WebGL guard)
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, horizon fog & RoomEnvironment studio reflections
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d16);
    this.scene.fog = new THREE.FogExp2(0x090d16, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 220);
    this.camera.position.set(0, 22.8, 39.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.minPolarAngle = 0.14;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 76;
    this.controls.target.set(0, 1.3, 0);
    this.controls.update();

    // Cancel any scripted camera flight the moment user interacts
    this.controls.addEventListener('start', () => {
      this.cameraAnimating = false;
    });

    // 4. Warm/cool 3-point architectural lighting rig (identical intensities across GPU/SwiftShader)
    this.setupLighting();

    // 5. Textures & calibrated PBR materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const bumpTex = createBrushedBumpTexture(maxAniso);
    const deckTex = createDeckGridTexture(maxAniso);
    const shadowTex = createContactShadowTexture();
    this.textures.push(bumpTex, deckTex, shadowTex);

    this.materials = createSceneMaterials(bumpTex, shadowTex, this.isSoftwareGl);
    this.sharedGeos = createSharedNodeGeometries();
    this.builderTexReg = createBuilderTextureRegistry(maxAniso);

    // 6. Build architectural plinth, terraces, chronological spine, nodes, conduits, and instanced photons
    this.buildArchitecturalStage(deckTex, bumpTex, maxAniso);
    this.buildNodesAndConduits();
    this.buildInstancedPhotons();
    this.buildDomLabelPool();

    // Initialize risers to match starting progress cleanly
    for (const rig of this.nodeRigs) {
      const revealed = this.state.progress >= rig.layout.progress - 0.002 ? 1 : 0;
      this.currentRiserProgress.set(rig.layout.node.id, revealed);
    }

    // Apply initial preset or node focus
    if (this.state.selectedId) {
      this.focusCameraOnNode(this.state.selectedId, true);
    } else {
      this.applyCameraPreset(this.state.cameraPreset, true);
    }

    // Pre-warm shaders on GPUs (skip on software WebGL)
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 7. Wire events
    this.handleResizeBound = this.handleResize.bind(this);
    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.handleContextRestoredBound = () => {
      this.callbacks.onContextLost(false);
    };

    window.addEventListener('resize', this.handleResizeBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMoveBound);
    dom.addEventListener('pointerdown', this.handlePointerDownBound);
    dom.addEventListener('pointerup', this.handlePointerUpBound);
    dom.addEventListener('webglcontextlost', this.handleContextLostBound);
    dom.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    // 8. Start loop
    this.lastTimeMs = performance.now();
    this.tick();
  }

  private setupLighting(): void {
    // Cool twilight sky / deep slate ground bounce
    const hemi = new THREE.HemisphereLight(0xa3c9ff, 0x101728, 1.2);
    this.scene.add(hemi);

    // Warm tungsten architectural key light
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.15);
    keyLight.position.set(-18, 32, 22);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 6;
    keyLight.shadow.camera.far = 92;
    keyLight.shadow.camera.left = -36;
    keyLight.shadow.camera.right = 36;
    keyLight.shadow.camera.top = 24;
    keyLight.shadow.camera.bottom = -24;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Cool rim backlight to carve sculptural metal edges
    const rimLight = new THREE.DirectionalLight(0x7cb8ff, 0.9);
    rimLight.position.set(24, 18, -26);
    this.scene.add(rimLight);

    // Subtle warm front-right fill for the Chinese vermilion terrace
    const warmFill = new THREE.DirectionalLight(0xffb49a, 0.52);
    warmFill.position.set(14, 12, 26);
    this.scene.add(warmFill);
  }

  private buildArchitecturalStage(
    deckTex: THREE.CanvasTexture,
    bumpTex: THREE.CanvasTexture,
    maxAniso: number,
  ): void {
    // Infinite-feeling gallery floor fading into horizon fog
    const floorGeo = new THREE.PlaneGeometry(160, 110, 1, 1);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: deckTex,
      bumpMap: bumpTex,
      bumpScale: 0.008,
      roughness: 0.84,
      metalness: 0.16,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.24;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.extraGeometries.push(floorGeo);
    this.extraMaterials.push(floorMat);

    // Helper for sculpted North (US) and South (China) raised terraces
    const terraceW = SPINE_MAX_X - SPINE_MIN_X + 7.5;
    const terraceD = 6.9;
    const terraceH = 0.24;
    const terraceGeo = new THREE.BoxGeometry(terraceW, terraceH, terraceD);
    this.extraGeometries.push(terraceGeo);

    const buildTerrace = (
      zCenter: number,
      edgeTrimZ: number,
      accentColor: number,
      title: string,
      subtitle: string,
      accentHex: string,
      bannerZ: number,
    ) => {
      const deck = new THREE.Mesh(terraceGeo, this.materials.darkBasePlinth);
      deck.position.set(0, -terraceH / 2, zCenter);
      deck.receiveShadow = true;
      this.scene.add(deck);

      // Luminous anodized canyon-edge accent rail
      const railGeo = new THREE.BoxGeometry(terraceW, 0.07, 0.14);
      const railMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: new THREE.Color(accentColor),
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.6,
      });
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, -0.02, edgeTrimZ);
      this.scene.add(rail);
      this.extraGeometries.push(railGeo);
      this.extraMaterials.push(railMat);

      // Outer brushed titanium curb
      const curbGeo = new THREE.BoxGeometry(terraceW + 0.3, 0.1, 0.16);
      const curb = new THREE.Mesh(curbGeo, this.materials.brushedTitanium);
      curb.position.set(0, -0.05, zCenter + (zCenter < 0 ? -terraceD / 2 : terraceD / 2));
      this.scene.add(curb);
      this.extraGeometries.push(curbGeo);

      // Engraved floor nameplate along the outer edge (offset +0.02 on Y to prevent Z-fighting)
      const bannerTex = createTerraceBannerTexture(title, subtitle, accentHex, maxAniso);
      this.textures.push(bannerTex);
      const bannerGeo = new THREE.PlaneGeometry(14.5, 2.7);
      bannerGeo.rotateX(-Math.PI / 2);
      const bannerMat = new THREE.MeshBasicMaterial({
        map: bannerTex,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const banner = new THREE.Mesh(bannerGeo, bannerMat);
      banner.position.set(-14.5, 0.022, bannerZ);
      this.scene.add(banner);
      this.extraGeometries.push(bannerGeo);
      this.extraMaterials.push(bannerMat);
    };

    buildTerrace(
      US_TERRACE_Z - 0.35,
      US_TERRACE_Z + 3.1,
      REGION_COLORS.us.bright,
      'U.S. ORGANIZATIONS',
      'Meta · Google · OpenAI · NVIDIA · Ai2 · MIT · AMD · Arcee',
      '#60a5fa',
      US_TERRACE_Z - 2.65,
    );

    buildTerrace(
      CHINA_TERRACE_Z + 0.35,
      CHINA_TERRACE_Z - 3.1,
      REGION_COLORS.china.bright,
      'CHINESE ORGANIZATIONS',
      'Zhuiyi · DeepSeek · Alibaba Qwen · Moonshot · Xiaomi · Z.ai · MiniMax',
      '#f87171',
      CHINA_TERRACE_Z + 2.65,
    );

    // Central sunken chronological channel (z = 0)
    const channelW = terraceW;
    const channelGeo = new THREE.PlaneGeometry(channelW, 6.2);
    channelGeo.rotateX(-Math.PI / 2);
    const channel = new THREE.Mesh(channelGeo, this.materials.channelGlass);
    channel.position.set(0, -0.18, 0);
    this.scene.add(channel);
    this.extraGeometries.push(channelGeo);

    // Base recessed spine track
    const spineLen = SPINE_MAX_X - SPINE_MIN_X + 2;
    const trackGeo = new THREE.BoxGeometry(spineLen, 0.05, 0.14);
    const track = new THREE.Mesh(trackGeo, this.materials.brushedTitanium);
    track.position.set(0, -0.14, 0);
    this.scene.add(track);
    this.extraGeometries.push(trackGeo);

    // Active glowing timeline progress rail (scales X dynamically with progress)
    const activeRailGeo = new THREE.BoxGeometry(1, 0.075, 0.18);
    activeRailGeo.translate(0.5, 0, 0); // pivot at left end
    const activeRailMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: new THREE.Color(0xd99b38),
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.5,
    });
    this.progressRailMesh = new THREE.Mesh(activeRailGeo, activeRailMat);
    this.progressRailMesh.position.set(SPINE_MIN_X - 1, -0.11, 0);
    this.scene.add(this.progressRailMesh);
    this.extraGeometries.push(activeRailGeo);
    this.extraMaterials.push(activeRailMat);

    // Moving chronological cursor beacon along central spine
    this.cursorBeaconGroup = new THREE.Group();
    const cursorBaseGeo = new THREE.CylinderGeometry(0.28, 0.38, 0.16, 6);
    const cursorBase = new THREE.Mesh(cursorBaseGeo, this.materials.warmBrass);
    cursorBase.position.y = -0.05;
    this.cursorBeaconGroup.add(cursorBase);

    const cursorGemGeo = new THREE.OctahedronGeometry(0.22, 0);
    const cursorGemMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.4,
      roughness: 0.12,
      metalness: 0.3,
    });
    const cursorGem = new THREE.Mesh(cursorGemGeo, cursorGemMat);
    cursorGem.position.y = 0.32;
    this.cursorBeaconGroup.add(cursorGem);
    this.scene.add(this.cursorBeaconGroup);
    this.extraGeometries.push(cursorBaseGeo, cursorGemGeo);
    this.extraMaterials.push(cursorGemMat);

    // Inlaid Year Plaques & Architectural Era Dividers (2021, 2023, 2024, 2025, 2026)
    const plaqueGeo = new THREE.PlaneGeometry(2.6, 1.3);
    plaqueGeo.rotateX(-Math.PI / 2);
    const dividerGeo = new THREE.BoxGeometry(0.05, 0.03, 18.6);
    const dividerMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
      metalness: 0.5,
      transparent: true,
      opacity: 0.42,
    });
    this.extraGeometries.push(plaqueGeo, dividerGeo);
    this.extraMaterials.push(dividerMat);

    for (const marker of this.yearMarkers) {
      const tex = createYearPlaqueTexture(marker.year, maxAniso);
      this.textures.push(tex);
      const pMat = new THREE.MeshBasicMaterial({
        map: tex,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.extraMaterials.push(pMat);

      const plaque = new THREE.Mesh(plaqueGeo, pMat);
      plaque.position.set(marker.x, -0.09, 0);
      this.scene.add(plaque);

      // Subtle architectural cross-axis era rule spanning both terraces
      const divider = new THREE.Mesh(dividerGeo, dividerMat);
      divider.position.set(marker.x - 1.38, -0.005, 0);
      this.scene.add(divider);
    }
  }

  private buildNodesAndConduits(): void {
    const castShadow = !this.isSoftwareGl;
    for (const layout of this.layouts) {
      const rig = buildNodeMonument(
        layout,
        this.sharedGeos,
        this.materials,
        this.builderTexReg,
        castShadow,
      );
      this.scene.add(rig.root);
      this.nodeRigs.push(rig);
      this.nodeRigById.set(layout.node.id, rig);
      this.hitProxies.push(rig.hitProxy);
    }

    for (const spec of this.edgeSpecs) {
      const rig = buildEdgeConduit(spec);
      this.scene.add(rig.mesh);
      this.edgeRigs.push(rig);
      this.edgeRigById.set(spec.edge.id, rig);
      this.prevEdgeRevealed.set(
        spec.edge.id,
        this.state.progress >= spec.revealEnd,
      );
    }
  }

  private buildInstancedPhotons(): void {
    const count = this.edgeRigs.length * PHOTONS_PER_EDGE;
    const photonGeo = new THREE.CapsuleGeometry(0.055, 0.32, 4, 8);
    // Align capsule along +Z so quaternion.setFromUnitVectors((0,0,1), tangent) aims along curve
    photonGeo.rotateX(Math.PI / 2);

    const photonMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });

    this.photonMesh = new THREE.InstancedMesh(photonGeo, photonMat, count);
    this.photonMesh.frustumCulled = false;
    this.photonMesh.renderOrder = 3;

    // Initialize instance colors by origin region
    let idx = 0;
    for (const edgeRig of this.edgeRigs) {
      const isUs = edgeRig.spec.fromNode.node.region === 'us';
      _color.setHex(isUs ? 0x93c5fd : 0xfca5a5);
      for (let k = 0; k < PHOTONS_PER_EDGE; k++) {
        this.photonMesh.setColorAt(idx, _color);
        _mat4.makeScale(0, 0, 0);
        this.photonMesh.setMatrixAt(idx, _mat4);
        idx++;
      }
    }
    if (this.photonMesh.instanceColor) {
      this.photonMesh.instanceColor.needsUpdate = true;
    }
    this.photonMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.photonMesh);

    this.extraGeometries.push(photonGeo);
    this.extraMaterials.push(photonMat);
  }

  private buildDomLabelPool(): void {
    this.labelOverlay.innerHTML = '';

    // Node floating clickable labels
    for (const rig of this.nodeRigs) {
      const { node } = rig.layout;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.nodeId = node.id;
      btn.setAttribute('aria-label', `Inspect ${node.name} (${node.org}, ${node.year})`);
      btn.className =
        'absolute top-0 left-0 pointer-events-auto cursor-pointer select-none whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium tracking-tight transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-sky-400';

      const borderAccent =
        node.region === 'us'
          ? 'rgba(96, 165, 250, 0.45)'
          : 'rgba(248, 113, 113, 0.45)';
      btn.style.backgroundColor = 'rgba(10, 15, 28, 0.88)';
      btn.style.border = `1px solid ${borderAccent}`;
      btn.style.color = '#f1f5f9';
      btn.style.willChange = 'transform, opacity';
      btn.style.opacity = '0';
      btn.style.pointerEvents = 'none';

      const flagshipSub = node.flagship
        ? `<span style="color:#94a3b8;margin-left:5px;font-family:var(--font-mono);font-size:10px">${node.flagship.totalParamsLabel.replace(' total', '')}</span>`
        : '';
      btn.innerHTML = `<span>${node.shortName}</span>${flagshipSub}`;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onSelectNode(node.id);
      });

      this.labelOverlay.appendChild(btn);
      this.nodeLabels.push({
        el: btn,
        nodeId: node.id,
        layout: rig.layout,
        labelY: rig.labelY,
      });
    }

    // Edge concept apex labels (shown when lineage is focused or during playback frontier)
    for (const edgeRig of this.edgeRigs) {
      if (edgeRig.spec.edge.strength !== 'explicit') continue;
      const tag = document.createElement('div');
      tag.className =
        'absolute top-0 left-0 pointer-events-none select-none whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium tracking-wide';
      const isUs = edgeRig.spec.fromNode.node.region === 'us';
      tag.style.backgroundColor = isUs
        ? 'rgba(22, 46, 84, 0.92)'
        : 'rgba(78, 25, 22, 0.92)';
      tag.style.border = isUs
        ? '1px solid rgba(147, 197, 253, 0.45)'
        : '1px solid rgba(252, 165, 165, 0.45)';
      tag.style.color = isUs ? '#dbeafe' : '#fee2e2';
      tag.style.opacity = '0';
      tag.style.willChange = 'transform, opacity';
      tag.textContent = edgeRig.spec.edge.label;
      this.labelOverlay.appendChild(tag);
      this.edgeLabels.push({ el: tag, edgeRig });
    }

    // Pool of 6 architectural module callout tags displayed beside the selected model's 3D stack
    this.moduleCalloutEls = [];
    for (let i = 0; i < 6; i++) {
      const el = document.createElement('div');
      el.className =
        'absolute top-0 left-0 pointer-events-none select-none whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-medium tracking-tight';
      el.style.backgroundColor = 'rgba(10, 15, 28, 0.92)';
      el.style.border = '1px solid rgba(251, 191, 36, 0.45)';
      el.style.color = '#f8fafc';
      el.style.opacity = '0';
      el.style.willChange = 'transform, opacity';
      el.style.zIndex = '25';
      this.labelOverlay.appendChild(el);
      this.moduleCalloutEls.push(el);
    }
  }

  /**
   * Replays the physical incorporation animation for a model's incoming techniques:
   * its adopted modules travel along the incoming conduits and dock into its architecture stack!
   */
  public replayNodeIncorporation(nodeId: string): void {
    const layout = this.layoutById.get(nodeId);
    if (!layout) return;
    if (this.state.progress < layout.progress) {
      this.state.progress = Math.min(1, layout.progress + 0.02);
    }
    this.activeIncorporationReplay = {
      nodeId,
      startMs: performance.now(),
      duration: 1.45,
    };
    this.focusCameraOnNode(nodeId, false);
  }

  private syncEdgeConduitAnchors(): void {
    for (const rig of this.edgeRigs) {
      const { spec } = rig;
      const fromExpanded =
        this.state.explodeArch || spec.fromNode.node.id === this.state.selectedId;
      const toExpanded =
        this.state.explodeArch || spec.toNode.node.id === this.state.selectedId;

      const fromSlot =
        spec.fromNode.moduleSlots[spec.fromSlotIndex] ??
        spec.fromNode.moduleSlots[0];
      const toSlot =
        spec.toNode.moduleSlots[spec.toSlotIndex] ?? spec.toNode.moduleSlots[0];

      const targetStartY = fromSlot
        ? fromExpanded
          ? fromSlot.explodedY
          : fromSlot.assembledY
        : spec.fromNode.height * 0.85;
      const targetEndY = toSlot
        ? toExpanded
          ? toSlot.explodedY
          : toSlot.assembledY
        : spec.toNode.height * 0.85;

      const currStartY = rig.curve.points[0].y;
      const currEndY = rig.curve.points[rig.curve.points.length - 1].y;
      if (
        Math.abs(currStartY - targetStartY) > 0.02 ||
        Math.abs(currEndY - targetEndY) > 0.02
      ) {
        rebuildEdgeConduitEndpoints(rig, targetStartY, targetEndY);
      }
    }
  }

  public updateState(next: Partial<SceneStateSnapshot>): void {
    const prevPreset = this.state.cameraPreset;
    const prevSelected = this.state.selectedId;
    const prevExplode = this.state.explodeArch;
    this.state = { ...this.state, ...next };

    if (next.selectedId !== undefined && next.selectedId !== prevSelected) {
      this.highlightSet = getLineageHighlightSet(this.state.selectedId);
      if (this.state.selectedId) {
        const targetLayout = this.layoutById.get(this.state.selectedId);
        if (targetLayout && this.state.progress < targetLayout.progress) {
          this.state.progress = Math.min(1, targetLayout.progress + 0.02);
        }
        // Automatically trigger a crisp incorporation docking sequence when inspecting a model with adopted techniques
        const hasIncoming = targetLayout?.moduleSlots.some(
          (m) => Boolean(m.slot.incorporatedFromEdgeId),
        );
        if (hasIncoming) {
          this.activeIncorporationReplay = {
            nodeId: this.state.selectedId,
            startMs: performance.now(),
            duration: 1.35,
          };
        } else {
          this.activeIncorporationReplay = null;
        }
        this.focusCameraOnNode(this.state.selectedId, false);
      } else {
        this.activeIncorporationReplay = null;
        this.applyCameraPreset(this.state.cameraPreset, false);
      }
      this.syncEdgeConduitAnchors();
    } else if (
      next.explodeArch !== undefined &&
      next.explodeArch !== prevExplode
    ) {
      this.syncEdgeConduitAnchors();
    } else if (
      next.cameraPreset !== undefined &&
      next.cameraPreset !== prevPreset
    ) {
      this.applyCameraPreset(this.state.cameraPreset, false);
    }
  }

  public applyCameraPreset(preset: CameraPreset, immediate = false): void {
    this.state.cameraPreset = preset;
    if (preset === 'overview') {
      this.targetCamPos.set(0, 22.8, 39.2);
      this.targetControlsLook.set(0, 1.3, 0);
    } else if (preset === 'bridge') {
      this.targetCamPos.set(-30.5, 7.2, 7.6);
      this.targetControlsLook.set(5, 2.3, -0.3);
    } else if (preset === 'top') {
      this.targetCamPos.set(0, 44.5, 8.8);
      this.targetControlsLook.set(0, 0, 0);
    } else if (preset === 'follow') {
      const frontierX =
        SPINE_MIN_X + this.state.progress * (SPINE_MAX_X - SPINE_MIN_X);
      this.targetCamPos.set(frontierX - 7.0, 12.2, 21.5);
      this.targetControlsLook.set(frontierX + 1.8, 2.0, 0);
    }

    if (immediate) {
      this.camera.position.copy(this.targetCamPos);
      this.controls.target.copy(this.targetControlsLook);
      this.controls.update();
      this.cameraAnimating = false;
    } else {
      this.cameraAnimating = true;
    }
  }

  public focusCameraOnNode(nodeId: string, immediate = false): void {
    const layout = this.layoutById.get(nodeId);
    if (!layout) return;

    // Frame straight toward the model's front (+Z) architectural schematic faceplates with generous headroom
    const extraExplodeH = Math.max(0, layout.moduleSlots.length - 1) * 0.68;
    const explodedTopY = layout.height + extraExplodeH;
    const zOffset = (layout.z < 0 ? 12.8 : 11.4) + extraExplodeH * 1.15;

    this.targetCamPos.set(
      THREE.MathUtils.clamp(layout.x - 1.35, -33, 33),
      Math.max(5.8, explodedTopY * 0.72 + 1.85),
      layout.z + zOffset,
    );
    this.targetControlsLook.set(
      layout.x + 0.55,
      explodedTopY * 0.49,
      layout.z * 0.78,
    );

    if (immediate) {
      this.camera.position.copy(this.targetCamPos);
      this.controls.target.copy(this.targetControlsLook);
      this.controls.update();
      this.cameraAnimating = false;
    } else {
      this.cameraAnimating = true;
    }
  }

  private handleResize(): void {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerMove(e: PointerEvent): void {
    const now = performance.now();
    if (now - this.lastRaycastMs < 48) return;
    this.lastRaycastMs = now;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    const hitId = hits.length > 0 ? (hits[0].object.userData.nodeId as string) : null;

    if (hitId !== this.hoveredId) {
      this.hoveredId = hitId;
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      this.callbacks.onHoverNode(hitId);
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  private handlePointerUp(e: PointerEvent): void {
    // Distinguish click from orbit drag
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    if (dist > 6) return;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    if (hits.length > 0) {
      const hitId = hits[0].object.userData.nodeId as string;
      this.callbacks.onSelectNode(hitId);
    }
  }

  private updateSceneAnimation(dt: number, nowMs: number): void {
    const motionFactor = this.reducedMotion ? 0.25 : 1;
    this.elapsedSec += dt * motionFactor;

    // 1. Advance chronological playback when playing
    if (this.state.isPlaying) {
      const step = (dt * this.state.playbackSpeed) / FULL_PLAYBACK_DURATION_SEC;
      const nextProgress = Math.min(1, this.state.progress + step);
      this.state.progress = nextProgress;

      if (nowMs - this.lastProgressEmitMs >= 95 || nextProgress >= 1) {
        this.lastProgressEmitMs = nowMs;
        const active = getActiveMilestoneAtProgress(nextProgress, this.layouts);
        this.callbacks.onProgressTick(nextProgress, active.node.id);
      }

      if (nextProgress >= 1) {
        this.state.isPlaying = false;
        this.callbacks.onPlaybackEnd();
      }
    }

    const progress = this.state.progress;
    const spineLen = SPINE_MAX_X - SPINE_MIN_X + 2;
    const activeRailLen = Math.max(0.2, progress * spineLen);
    this.progressRailMesh.scale.set(activeRailLen, 1, 1);

    const frontierX = SPINE_MIN_X - 1 + activeRailLen;
    this.cursorBeaconGroup.position.set(frontierX, 0, 0);
    this.cursorBeaconGroup.rotation.y = this.elapsedSec * 1.4;

    // 2. Smooth camera damping (either follow-playback or preset/focus flight)
    if (this.state.cameraPreset === 'follow' && !this.state.selectedId) {
      const fx = THREE.MathUtils.clamp(frontierX, SPINE_MIN_X + 3, SPINE_MAX_X - 3);
      _camGoalPos.set(fx - 7.5, 11.8, 20.5);
      _camGoalTarget.set(fx + 1.8, 2.0, 0);
      const dampLambda = this.isSoftwareGl ? 6 : 3.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, dampLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, dampLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, dampLambda, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, dampLambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, dampLambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, dampLambda, dt);
    } else if (this.cameraAnimating) {
      const dampLambda = this.isSoftwareGl ? 10 : 4.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCamPos.x, dampLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCamPos.y, dampLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCamPos.z, dampLambda, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.targetControlsLook.x, dampLambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.targetControlsLook.y, dampLambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.targetControlsLook.z, dampLambda, dt);

      if (
        this.camera.position.distanceTo(this.targetCamPos) < 0.08 &&
        this.controls.target.distanceTo(this.targetControlsLook) < 0.08
      ) {
        this.cameraAnimating = false;
      }
    }

    this.controls.update();

    // 3. Determine active highlight set (selected takes precedence; hover previews lineage)
    const activeHighlight = this.state.selectedId
      ? this.highlightSet
      : this.hoveredId
        ? getLineageHighlightSet(this.hoveredId)
        : null;

    // Advance focused incorporation replay timer using wall-clock elapsed time
    let replayT = 1;
    let replayNodeId: string | null = null;
    if (this.activeIncorporationReplay) {
      const replayElapsedSec = Math.max(
        0,
        (nowMs - this.activeIncorporationReplay.startMs) / 1000,
      );
      replayNodeId = this.activeIncorporationReplay.nodeId;
      replayT = THREE.MathUtils.clamp(
        replayElapsedSec / this.activeIncorporationReplay.duration,
        0,
        1,
      );
      if (replayElapsedSec >= this.activeIncorporationReplay.duration + 0.65) {
        this.activeIncorporationReplay = null;
        replayNodeId = null;
      }
    }

    // 4. Animate 3D optical conduits & instanced streaming photons FIRST so module docking knows exact revealFrac
    const edgeRevealMap = new Map<string, number>();
    let photonIdx = 0;
    for (let eIdx = 0; eIdx < this.edgeRigs.length; eIdx++) {
      const rig = this.edgeRigs[eIdx];
      const { spec } = rig;

      const span = Math.max(0.005, spec.revealEnd - spec.revealStart);
      let revealFrac = THREE.MathUtils.clamp(
        (progress - spec.revealStart) / span,
        0,
        1,
      );

      // If user is watching a focused incorporation replay on this target model, sweep its incoming edges live!
      if (replayNodeId && spec.toNode.node.id === replayNodeId) {
        revealFrac = THREE.MathUtils.clamp(replayT * 1.15, 0, 1);
      }
      edgeRevealMap.set(spec.edge.id, revealFrac);

      const wasRevealed = this.prevEdgeRevealed.get(spec.edge.id) ?? false;
      const isNowRevealed = revealFrac >= 0.985;
      if (isNowRevealed && !wasRevealed) {
        this.moduleDockPulseAge.set(spec.edge.id, 0.001);
      }
      if (!isNowRevealed) {
        this.prevEdgeRevealed.set(spec.edge.id, false);
      } else {
        this.prevEdgeRevealed.set(spec.edge.id, true);
      }

      const matchesFilter = isEdgeMatchingFilter(spec, this.state.filter);
      const inLineage = activeHighlight
        ? activeHighlight.activeEdgeIds.has(spec.edge.id)
        : true;

      if (revealFrac <= 0.005 || !matchesFilter) {
        rig.mesh.visible = false;
      } else {
        rig.mesh.visible = true;
        const drawCount =
          Math.floor((rig.totalIndexCount * revealFrac) / 6) * 6;
        rig.mesh.geometry.setDrawRange(0, Math.max(6, drawCount));

        if (activeHighlight) {
          rig.material.opacity = inLineage ? 0.96 : 0.09;
          rig.material.emissiveIntensity = inLineage ? 1.45 : 0.1;
        } else {
          rig.material.opacity = spec.edge.strength === 'explicit' ? 0.84 : 0.36;
          rig.material.emissiveIntensity =
            spec.edge.strength === 'explicit' ? 0.72 : 0.3;
        }
      }

      // Position instanced directional photon beads streaming along each active conduit
      const showPhotons =
        rig.mesh.visible &&
        revealFrac > 0.15 &&
        (!activeHighlight || inLineage);

      const speed =
        activeHighlight && inLineage
          ? 0.46
          : spec.edge.strength === 'explicit'
            ? 0.26
            : 0.16;

      for (let k = 0; k < PHOTONS_PER_EDGE; k++) {
        if (!showPhotons) {
          _mat4.makeScale(0, 0, 0);
          this.photonMesh.setMatrixAt(photonIdx, _mat4);
        } else {
          const rawT =
            (this.elapsedSec * speed + k / PHOTONS_PER_EDGE + eIdx * 0.13) % 1;
          const u = rawT * revealFrac;
          rig.curve.getPointAt(u, _vPos);
          rig.curve.getTangentAt(u, _vTan);
          _vLook.copy(_vPos).add(_vTan);
          _mat4.lookAt(_vPos, _vLook, _up);
          _quat.setFromRotationMatrix(_mat4);

          const pulseScale =
            (activeHighlight && inLineage ? 1.38 : 0.96) *
            Math.sin(Math.min(1, u * 6) * (Math.PI / 2)) *
            Math.sin(Math.min(1, (1 - u) * 6) * (Math.PI / 2));

          _vScale.set(pulseScale, pulseScale, pulseScale * 1.35);
          _mat4.compose(_vPos, _quat, _vScale);
          this.photonMesh.setMatrixAt(photonIdx, _mat4);
        }
        photonIdx++;
      }
    }
    this.photonMesh.instanceMatrix.needsUpdate = true;

    // 5. Animate modular architectural towers, exploded X-ray separation & live technique docking!
    for (const rig of this.nodeRigs) {
      const { node, progress: nodeP, x, z } = rig.layout;
      const reached = progress >= nodeP - 0.004;
      const targetRise = reached ? 1 : 0;
      const prevRise = this.currentRiserProgress.get(node.id) ?? 0;
      const nextRise = THREE.MathUtils.damp(
        prevRise,
        targetRise,
        this.isSoftwareGl ? 12 : 6.5,
        dt,
      );
      this.currentRiserProgress.set(node.id, nextRise);

      const visScale = Math.max(0.001, nextRise);
      rig.riser.visible = nextRise > 0.015;
      rig.riser.scale.set(
        0.78 + 0.22 * visScale,
        visScale,
        0.78 + 0.22 * visScale,
      );
      rig.riser.position.y = (1 - visScale) * -0.4;
      rig.shadowMesh.visible = nextRise > 0.05;
      rig.shadowMesh.scale.setScalar(rig.baseShadowScale * visScale);

      // Smoothly expand architecture stack vertically when globally exploded OR when inspecting this model
      const wantsExplode =
        this.state.explodeArch || node.id === this.state.selectedId;
      const prevExplode = this.currentExplodeAmount.get(node.id) ?? 0;
      const nextExplode = THREE.MathUtils.damp(
        prevExplode,
        wantsExplode ? 1 : 0,
        this.isSoftwareGl ? 10 : 5.5,
        dt,
      );
      this.currentExplodeAmount.set(node.id, nextExplode);

      // Stretch Transformer rack rails & residual bus and lift top LM-Head cap smoothly when exploded
      const extraExplodeH =
        rig.modules.length > 1
          ? (rig.modules.length - 1) * 0.68 * nextExplode + 0.18 * nextExplode
          : 0;
      if (rig.modules.length >= 2) {
        for (const rail of rig.chassisRails) {
          rail.scale.y = rig.baseChassisHeight + extraExplodeH;
        }
        if (rig.topCap) {
          rig.topCap.position.y = rig.baseTopCapY + extraExplodeH;
        }
      }

      // Compute crisp architectural emphasis level (matte-satin calibration, zero neon gem blow-out)
      const matchesFilter = isNodeMatchingFilter(node, this.state.filter);
      const inLineage = activeHighlight
        ? activeHighlight.activeNodeIds.has(node.id)
        : true;
      const isFocused =
        node.id === this.state.selectedId || node.id === this.hoveredId;

      const accentEmissiveTarget = !matchesFilter
        ? 0.04
        : isFocused
          ? 0.72
          : inLineage
            ? activeHighlight
              ? 0.52
              : 0.36
            : 0.06;

      const bodyEmissiveTarget = !matchesFilter
        ? 0.01
        : isFocused
          ? 0.28
          : inLineage
            ? activeHighlight
              ? 0.18
              : 0.12
            : 0.02;

      const faceplateEmissiveTarget = !matchesFilter
        ? 0.06
        : isFocused
          ? 0.68
          : inLineage
            ? activeHighlight
              ? 0.52
              : 0.44
            : 0.09;

      // Update each individual architectural module inside this Transformer stack
      for (const mod of rig.modules) {
        const { slotLayout } = mod;
        const targetY = THREE.MathUtils.lerp(
          slotLayout.assembledY,
          slotLayout.explodedY,
          nextExplode,
        );

        const edgeId = slotLayout.slot.incorporatedFromEdgeId;
        const incomingEdge = edgeId ? this.edgeRigById.get(edgeId) : undefined;
        const incomingReveal = edgeId ? (edgeRevealMap.get(edgeId) ?? 1) : 1;

        const isGlidingIn = Boolean(
          incomingEdge && incomingReveal < 0.995 && rig.riser.visible,
        );

        // Show subtle rectangular Blueprint Slot Guide inside the empty rack bay while module is gliding in
        if (mod.slotGuide) {
          mod.slotGuide.position.y = targetY;
          mod.slotGuide.visible = isGlidingIn;
        }

        // Physically glide the incorporated technique cartridge along its incoming conduit curve into its rack bay
        if (isGlidingIn && incomingEdge) {
          const u = THREE.MathUtils.clamp(incomingReveal, 0.02, 1);
          incomingEdge.curve.getPointAt(u, _vPos);
          const localX = (_vPos.x - x) / (0.78 + 0.22 * visScale);
          const localY = (_vPos.y - rig.riser.position.y) / visScale;
          const localZ = (_vPos.z - z) / (0.78 + 0.22 * visScale);
          const settleBlend = THREE.MathUtils.smoothstep(u, 0.8, 1.0);
          mod.group.position.set(
            THREE.MathUtils.lerp(localX, 0, settleBlend),
            THREE.MathUtils.lerp(localY, targetY, settleBlend),
            THREE.MathUtils.lerp(localZ, 0, settleBlend),
          );
          const carrierScale = THREE.MathUtils.lerp(0.68, 1.0, settleBlend);
          mod.group.scale.setScalar(carrierScale);
        } else {
          mod.group.position.set(0, targetY, 0);
          mod.group.scale.setScalar(1);
        }

        // Crisp rectangular lock-in perimeter flash when an adopted technique seats into its bay
        if (edgeId) {
          const pulseAge = this.moduleDockPulseAge.get(edgeId) ?? 0;
          if (pulseAge > 0 && pulseAge < 0.55) {
            const nextAge = pulseAge + dt;
            this.moduleDockPulseAge.set(edgeId, nextAge);
            const t = nextAge / 0.55;
            mod.dockFrame.visible = true;
            const s = 1 + t * 0.12;
            mod.dockFrame.scale.set(1.04 * s, 1.04 * s, 1.06 * s);
            mod.dockFrameMat.opacity = (1 - t) * 0.88;
          } else {
            mod.dockFrame.visible = false;
            if (pulseAge >= 0.55) this.moduleDockPulseAge.set(edgeId, 0);
          }
        }

        mod.faceplateMat.emissiveIntensity = faceplateEmissiveTarget;
        for (const am of mod.accentMeshes) {
          const mat = am.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = accentEmissiveTarget;
        }
        for (const bm of mod.bodyMeshes) {
          const mat = bm.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = bodyEmissiveTarget;
        }
      }
    }

    // 6. Project decluttered 3D labels + selected model's architectural layer callouts
    this.updateProjectedLabels(activeHighlight);
  }

  private updateProjectedLabels(activeHighlight: LineageHighlightSet | null): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    if (!this.state.showLabels) {
      for (const lbl of this.nodeLabels) {
        lbl.el.style.opacity = '0';
        lbl.el.style.pointerEvents = 'none';
      }
      for (const elbl of this.edgeLabels) {
        elbl.el.style.opacity = '0';
      }
      for (const mEl of this.moduleCalloutEls) {
        mEl.style.opacity = '0';
      }
      return;
    }

    const frontierNode = getActiveMilestoneAtProgress(
      this.state.progress,
      this.layouts,
    );

    // Sort candidates by priority so important/selected labels win screen real estate
    const candidates: {
      entry: LabelEntry;
      sx: number;
      sy: number;
      priority: number;
      isFocused: boolean;
      inLineage: boolean;
    }[] = [];

    for (const entry of this.nodeLabels) {
      const { layout, nodeId } = entry;
      const risen = (this.currentRiserProgress.get(nodeId) ?? 0) > 0.35;
      const matchesFilter = isNodeMatchingFilter(layout.node, this.state.filter);

      if (!risen || !matchesFilter) {
        entry.el.style.opacity = '0';
        entry.el.style.pointerEvents = 'none';
        continue;
      }

      const explodeBoost =
        (this.currentExplodeAmount.get(nodeId) ?? 0) *
        Math.max(0, layout.moduleSlots.length - 1) *
        0.68;
      _vProj.set(layout.x, entry.labelY + explodeBoost, layout.z);
      _vProj.project(this.camera);

      // Behind camera or clipped outside safe HUD margins
      if (
        _vProj.z > 1 ||
        _vProj.x < -0.96 ||
        _vProj.x > 0.96 ||
        _vProj.y < -0.82 ||
        _vProj.y > 0.86
      ) {
        entry.el.style.opacity = '0';
        entry.el.style.pointerEvents = 'none';
        continue;
      }

      const sx = (_vProj.x * 0.5 + 0.5) * width;
      const sy = (-_vProj.y * 0.5 + 0.5) * height;

      // Keep top-left title and bottom dock unobstructed
      if ((sx < 340 && sy < 115) || sy > height - 115) {
        entry.el.style.opacity = '0';
        entry.el.style.pointerEvents = 'none';
        continue;
      }

      const isFocused =
        nodeId === this.state.selectedId || nodeId === this.hoveredId;
      const inLineage = activeHighlight
        ? activeHighlight.activeNodeIds.has(nodeId)
        : false;
      const isFrontier = nodeId === frontierNode.node.id && this.state.isPlaying;

      let priority = layout.node.importance * 100;
      if (layout.node.kind === 'flagship') priority += 220;
      if (isFrontier) priority += 400;
      if (inLineage) priority += 500;
      if (isFocused) priority += 900;

      // When inspecting a node, hide non-lineage labels for editorial calm
      if (activeHighlight && !inLineage) {
        entry.el.style.opacity = '0';
        entry.el.style.pointerEvents = 'none';
        continue;
      }

      candidates.push({ entry, sx, sy, priority, isFocused, inLineage });
    }

    candidates.sort((a, b) => b.priority - a.priority);

    const occupied: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const maxLabels = activeHighlight ? 14 : width < 768 ? 7 : 15;
    let placedCount = 0;

    for (const c of candidates) {
      const boxW = Math.max(82, c.entry.layout.node.shortName.length * 7.2 + 28);
      const boxH = 26;
      const x1 = c.sx - boxW / 2;
      const y1 = c.sy - boxH / 2;
      const x2 = c.sx + boxW / 2;
      const y2 = c.sy + boxH / 2;

      const collides = occupied.some(
        (b) => !(x2 + 6 < b.x1 || x1 - 6 > b.x2 || y2 + 4 < b.y1 || y1 - 4 > b.y2),
      );

      if ((collides || placedCount >= maxLabels) && !c.isFocused) {
        c.entry.el.style.opacity = '0';
        c.entry.el.style.pointerEvents = 'none';
        continue;
      }

      occupied.push({ x1, y1, x2, y2 });
      placedCount++;
      c.entry.el.style.transform = `translate3d(${Math.round(c.sx)}px, ${Math.round(c.sy)}px, 0) translate(-50%, -50%)`;
      c.entry.el.style.opacity = c.isFocused ? '1' : '0.94';
      c.entry.el.style.pointerEvents = 'auto';
      c.entry.el.style.zIndex = c.isFocused ? '30' : '20';
    }

    // Project Edge Concept Tags (visible on active lineage or freshly completed playback arches)
    for (const elbl of this.edgeLabels) {
      const { spec } = elbl.edgeRig;
      const showForLineage =
        activeHighlight !== null &&
        activeHighlight.activeEdgeIds.has(spec.edge.id);
      const showForPlayback =
        !activeHighlight &&
        this.state.isPlaying &&
        this.state.progress >= spec.revealStart &&
        this.state.progress <= spec.revealEnd + 0.08;

      if (!elbl.edgeRig.mesh.visible || (!showForLineage && !showForPlayback)) {
        elbl.el.style.opacity = '0';
        continue;
      }

      _vProj.set(spec.apex.x, spec.apex.y + 0.35, spec.apex.z);
      _vProj.project(this.camera);

      if (_vProj.z > 1 || Math.abs(_vProj.x) > 0.94 || Math.abs(_vProj.y) > 0.85) {
        elbl.el.style.opacity = '0';
        continue;
      }

      const sx = (_vProj.x * 0.5 + 0.5) * width;
      const sy = (-_vProj.y * 0.5 + 0.5) * height;
      const boxW = Math.max(64, spec.edge.label.length * 6.5 + 18);
      const boxH = 22;
      const x1 = sx - boxW / 2;
      const y1 = sy - boxH / 2;
      const x2 = sx + boxW / 2;
      const y2 = sy + boxH / 2;

      const collides = occupied.some(
        (b) => !(x2 + 4 < b.x1 || x1 - 4 > b.x2 || y2 + 4 < b.y1 || y1 - 4 > b.y2),
      );
      if (collides) {
        elbl.el.style.opacity = '0';
        continue;
      }

      occupied.push({ x1, y1, x2, y2 });
      elbl.el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -50%)`;
      elbl.el.style.opacity = '0.96';
    }

    // Project Architectural Module Callout Labels right beside the inspected model's exploded layer slots
    for (const mEl of this.moduleCalloutEls) {
      mEl.style.opacity = '0';
    }
    if (this.state.selectedId && width >= 640) {
      const selRig = this.nodeRigById.get(this.state.selectedId);
      if (selRig && selRig.modules.length > 1) {
        const explodeAmt = this.currentExplodeAmount.get(this.state.selectedId) ?? 1;
        const projectedCallouts: {
          idx: number;
          sx: number;
          sy: number;
          shortTag: string;
          isAdopted: boolean;
        }[] = [];

        selRig.modules.forEach((mod, idx) => {
          if (!this.moduleCalloutEls[idx]) return;
          // Anchor callout directly to the layer's target slot height so mid-flight gliding never causes label overlap
          const slotY = THREE.MathUtils.lerp(
            mod.slotLayout.assembledY,
            mod.slotLayout.explodedY,
            explodeAmt,
          );
          const worldY = selRig.riser.position.y + slotY;
          _vProj.set(selRig.layout.x + 1.15, worldY, selRig.layout.z);
          _vProj.project(this.camera);
          if (_vProj.z > 1 || Math.abs(_vProj.x) > 0.92 || Math.abs(_vProj.y) > 0.88) {
            return;
          }
          const sx = (_vProj.x * 0.5 + 0.5) * width;
          const sy = (-_vProj.y * 0.5 + 0.5) * height;
          // Avoid overlapping right-side inspector drawer
          if (sx > width - 395) return;

          const { slot } = mod.slotLayout;
          projectedCallouts.push({
            idx,
            sx,
            sy,
            shortTag: slot.shortTag,
            isAdopted: Boolean(slot.incorporatedFromEdgeId),
          });
        });

        // Sort top-to-bottom and enforce minimum 24px vertical spacing so module tags never collide
        projectedCallouts.sort((a, b) => a.sy - b.sy);
        let prevSy = -Infinity;
        for (const item of projectedCallouts) {
          const placedSy = Math.max(58, Math.max(item.sy, prevSy + 24));
          if (placedSy > height - 122) continue;
          prevSy = placedSy;

          const callout = this.moduleCalloutEls[item.idx];
          callout.style.border = item.isAdopted
            ? '1px solid rgba(251, 191, 36, 0.72)'
            : '1px solid rgba(148, 163, 184, 0.35)';
          callout.style.color = item.isAdopted ? '#fef3c7' : '#cbd5e1';
          callout.textContent = item.isAdopted
            ? `+ ${item.shortTag}`
            : item.shortTag;
          callout.style.transform = `translate3d(${Math.round(item.sx)}px, ${Math.round(placedSy)}px, 0) translate(0%, -50%)`;
          callout.style.opacity = '0.96';
        }
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (nowMs - this.lastTimeMs) / 1000));
    this.lastTimeMs = nowMs;

    this.updateSceneAnimation(dt, nowMs);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMoveBound);
    dom.removeEventListener('pointerdown', this.handlePointerDownBound);
    dom.removeEventListener('pointerup', this.handlePointerUpBound);
    dom.removeEventListener('webglcontextlost', this.handleContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.controls.dispose();
    this.sharedGeos.dispose();
    this.materials.dispose();
    this.builderTexReg.dispose();
    for (const rig of this.nodeRigs) {
      for (const m of rig.ownedMaterials) m.dispose();
    }
    for (const er of this.edgeRigs) {
      er.mesh.geometry.dispose();
      er.material.dispose();
    }
    for (const g of this.extraGeometries) g.dispose();
    for (const m of this.extraMaterials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.envRenderTarget?.dispose();
    this.renderer.dispose();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
    this.labelOverlay.innerHTML = '';
  }
}
