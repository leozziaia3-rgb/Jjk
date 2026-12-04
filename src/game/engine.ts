import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DesertAudioEngine } from './audio';
import {
  CharacterRig,
  createAnvilObstacle,
  createCactusModel,
  createCartoonCloudModel,
  createCoyoteModel,
  createDesertStoneModel,
  createFakeTunnelObstacle,
  createGiantSpringObstacle,
  createHighwaySignModel,
  createMesaModel,
  createRoadrunnerModel,
  createRocketObstacle,
  createSandstoneArchModel,
  createSeedPileModel,
  createTumbleweedModel,
  createTunnelWallObstacle,
  createTntObstacle,
} from './models';
import {
  checkPlayerObstacleCollision,
  collectSeed,
  computeForwardSpeed,
  computeWaveSpacing,
  generateFairWave,
  shiftLane,
  stepPlayerPhysics,
  triggerDuck,
  triggerJump,
  triggerTurbo,
  createInitialPlayerState,
} from './rules';
import {
  createAcmeLabelTexture,
  createAcmePackTexture,
  createContactShadowTexture,
  createCoyoteFurTexture,
  createCoyoteTailTexture,
  createDesertSandTextures,
  createForgedIronTexture,
  createFreeSeedSignTexture,
  createHazardStripeTexture,
  createHighwaySignTexture,
  createMesaRockTextures,
  createPaintedFakeTunnelMuralTexture,
  createRoadTextures,
  createRoadrunnerPlumageTexture,
  createRoadrunnerPlumeTexture,
  createRocketHullTexture,
  createShockwaveTexture,
  createTntTexture,
  createToonGradientMap,
  createTunnelSignTexture,
  createWarningRingTexture,
} from './textures';
import {
  CharacterId,
  GameState,
  LANE_POSITIONS,
  LaneIndex,
  ObstacleKind,
  PlayerSimState,
  RunStatsSnapshot,
} from './types';

export interface HudSnapshot {
  score: number;
  distance: number;
  seedCount: number;
  bestScore: number;
  turboCharge: number;
  turboActive: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (snapshot: RunStatsSnapshot) => void;
  onTurboProgressDom?: (charge: number, active: boolean) => void;
}

interface PooledObstacle {
  active: boolean;
  kind: ObstacleKind;
  lane: LaneIndex;
  z: number;
  blockedLanes?: LaneIndex[];
  passed: boolean;
  whistlePlayed: boolean;
  clanged: boolean;
  anvilY: number;
  root: THREE.Group;
  anvilBody?: THREE.Group;
  shadowDisc?: THREE.Mesh;
  warningRing?: THREE.Mesh;
  shockwaveRing?: THREE.Mesh;
  shockwaveTimer?: number;
  flameMesh?: THREE.Mesh;
  sparkMesh?: THREE.Mesh;
  coilGroup?: THREE.Group;
  coyoteHit?: boolean;
  configureTunnel?: (openLane: LaneIndex, mode: 'duck' | 'jump') => void;
}

interface PooledSeed {
  active: boolean;
  lane: LaneIndex;
  z: number;
  root: THREE.Group;
}

interface SceneryItem {
  root: THREE.Group;
  z: number;
  xBase: number;
}

interface CloudItem {
  root: THREE.Group;
  z: number;
  xBase: number;
  driftSpeed: number;
  bobPhase: number;
}

interface TumbleweedItem {
  root: THREE.Group;
  z: number;
  x: number;
  dir: number;
  phase: number;
}

const PARTICLE_COUNT = 220;
const BEST_SCORE_KEY = 'micmic_desert_best_score_v1';

// Pre-allocated scratch math objects (Zero GC inside rAF)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export class DesertRunnerEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public audio: DesertAudioEngine;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envMap: THREE.Texture;
  private sunLight: THREE.DirectionalLight;

  private gradientMap: THREE.DataTexture;
  private roadTexMap: THREE.CanvasTexture;
  private roadBumpMap: THREE.CanvasTexture;
  private sandTexMap: THREE.CanvasTexture;
  private sandBumpMap: THREE.CanvasTexture;
  private rockTexMap: THREE.CanvasTexture;

  private roadrunnerRig: CharacterRig;
  private coyoteRig: CharacterRig;
  private playerShadow: THREE.Mesh;
  private chaserShadow: THREE.Mesh;

  private obstaclePool: PooledObstacle[] = [];
  private seedPool: PooledSeed[] = [];
  private sceneryPool: SceneryItem[] = [];
  private cloudPool: CloudItem[] = [];
  private tumbleweedPool: TumbleweedItem[] = [];

  // Particle ring buffer
  private particleMesh: THREE.InstancedMesh;
  private pLife = new Float32Array(PARTICLE_COUNT);
  private pMaxLife = new Float32Array(PARTICLE_COUNT);
  private pPos = new Float32Array(PARTICLE_COUNT * 3);
  private pVel = new Float32Array(PARTICLE_COUNT * 3);
  private pSize = new Float32Array(PARTICLE_COUNT);
  private pCursor = 0;

  // Game state
  private gameState: GameState = 'title';
  private character: CharacterId = 'roadrunner';
  private sim: PlayerSimState;
  private bestScore = 0;

  private nextWaveZ = -58;
  private animDist = 0;
  private footstepAccum = 0;
  private dustAccum = 0;
  private coyoteFlyTimer = 0;
  private coyoteCharTimer = 0;
  private coyoteX = 0;
  private coyoteRoll = 0;
  private trauma = 0;
  private hitstopTimer = 0;
  private crashDelayTimer = 0;
  private pendingCrashKind: ObstacleKind | undefined;
  private lastHudPush = 0;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.audio = new DesertAudioEngine();
    this.bestScore = this.loadBestScore();
    this.sim = createInitialPlayerState(this.character);

    // 1. Detect software WebGL
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    container.appendChild(this.renderer.domElement);

    // 3. Scene, sky & fog
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x52c4f5);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x88d7f7, 0.0085);

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 260);
    this.camera.position.set(0, 4.4, 8.6);
    this.camera.lookAt(0, 1.5, -14);

    // Studio RoomEnvironment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    // 4. 3-Point Cinema Desert Lighting
    const hemi = new THREE.HemisphereLight(0x9ce3ff, 0xe07a3d, 0.9);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1cc, 2.05);
    this.sunLight.position.set(16, 28, 14);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 85;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -18;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0xffb56b, 0.55);
    rimLight.position.set(-14, 10, -22);
    this.scene.add(rimLight);

    // 5. Procedural Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.gradientMap = createToonGradientMap(4);
    const roadTex = createRoadTextures(maxAniso);
    this.roadTexMap = roadTex.map;
    this.roadBumpMap = roadTex.bumpMap;
    this.roadTexMap.repeat.set(1, 14);
    this.roadBumpMap.repeat.set(1, 14);

    const sandTex = createDesertSandTextures(maxAniso);
    this.sandTexMap = sandTex.map;
    this.sandBumpMap = sandTex.bumpMap;

    const rockTex = createMesaRockTextures(maxAniso);
    this.rockTexMap = rockTex.map;

    const tntTex = createTntTexture(maxAniso);
    const acmeTex = createAcmeLabelTexture('ACME', '#fef08a', '#dc2626', maxAniso);
    const duckSignTex = createTunnelSignTexture('duck', maxAniso);
    const jumpSignTex = createTunnelSignTexture('jump', maxAniso);
    const muralTex = createPaintedFakeTunnelMuralTexture(maxAniso);
    const highwaySignTex = createHighwaySignTexture(maxAniso);
    const freeSeedSignTex = createFreeSeedSignTexture(maxAniso);
    const shadowTex = createContactShadowTexture();
    const warningTex = createWarningRingTexture();
    const shockwaveTex = createShockwaveTexture();
    const ironTex = createForgedIronTexture(maxAniso);
    const hazardTex = createHazardStripeTexture(maxAniso);
    const rocketHullTex = createRocketHullTexture(maxAniso);
    const roadrunnerPlumageTex = createRoadrunnerPlumageTexture(maxAniso);
    const roadrunnerPlumeTex = createRoadrunnerPlumeTexture(maxAniso);
    const coyoteFurTex = createCoyoteFurTexture(maxAniso);
    const coyoteTailTex = createCoyoteTailTexture(maxAniso);
    const acmePackTex = createAcmePackTexture(maxAniso);

    // 6. Desert Ground & 3-Lane Highway
    const desertGeo = new THREE.PlaneGeometry(260, 260);
    desertGeo.rotateX(-Math.PI / 2);
    const desertMat = new THREE.MeshStandardMaterial({
      map: this.sandTexMap,
      bumpMap: this.sandBumpMap,
      bumpScale: 0.12,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    });
    const desertFloor = new THREE.Mesh(desertGeo, desertMat);
    desertFloor.position.set(0, 0, -90);
    desertFloor.receiveShadow = true;
    this.scene.add(desertFloor);

    const roadGeo = new THREE.PlaneGeometry(11.6, 220);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTexMap,
      bumpMap: this.roadBumpMap,
      bumpScale: 0.06,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.02,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    // Offset >= 0.02 above desert floor to avoid Z-fighting
    roadMesh.position.set(0, 0.025, -80);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Bright cartoon sun disc + outer halo high in upper right sky
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(8.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe066, fog: false }),
    );
    sunDisc.position.set(34, 44, -150);
    this.scene.add(sunDisc);

    const sunHalo = new THREE.Mesh(
      new THREE.RingGeometry(8.8, 11.4, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.45,
        fog: false,
      }),
    );
    sunHalo.position.set(34, 44, -150.2);
    this.scene.add(sunHalo);

    // 7. Characters + Contact Shadows
    this.roadrunnerRig = createRoadrunnerModel(
      this.gradientMap,
      roadrunnerPlumageTex,
      roadrunnerPlumeTex,
    );
    this.coyoteRig = createCoyoteModel(
      this.gradientMap,
      coyoteFurTex,
      coyoteTailTex,
      acmePackTex,
    );
    this.scene.add(this.roadrunnerRig.root);
    this.scene.add(this.coyoteRig.root);

    const charShadowGeo = new THREE.CircleGeometry(0.9, 18);
    charShadowGeo.rotateX(-Math.PI / 2);
    const charShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.playerShadow = new THREE.Mesh(charShadowGeo, charShadowMat);
    this.playerShadow.position.y = 0.04;
    this.scene.add(this.playerShadow);

    this.chaserShadow = new THREE.Mesh(charShadowGeo, charShadowMat);
    this.chaserShadow.position.y = 0.04;
    this.scene.add(this.chaserShadow);

    // 8. Scenery Pool (Monument Valley Mesas, Natural Sandstone Arches, Clouds, Tumbleweeds, Highway Signs & Cacti)
    this.initSceneryPool(rockTex.map, highwaySignTex);

    // 9. Obstacle & Birdseed Pools
    this.initPools(
      acmeTex,
      tntTex,
      rockTex.map,
      duckSignTex,
      jumpSignTex,
      muralTex,
      freeSeedSignTex,
      shadowTex,
      warningTex,
      shockwaveTex,
      ironTex.map,
      ironTex.bumpMap,
      hazardTex,
      rocketHullTex,
    );

    // 10. Zero-GC Pooled Particle System
    const partGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.scene.add(this.particleMesh);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // ResizeObserver for crisp viewport sizing
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.applyTitlePose();
    this.pushHud(true);

    this.clock.start();
    this.scheduleNextFrame();
  }

  private loadBestScore(): number {
    try {
      const raw = localStorage.getItem(BEST_SCORE_KEY);
      return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(val: number): void {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(val)));
    } catch {
      // Ignore storage restrictions
    }
  }

  private initSceneryPool(
    rockTex: THREE.CanvasTexture,
    highwaySignTex: THREE.CanvasTexture,
  ): void {
    // Monument Valley "Mitten" Mesas on outer canyon perimeter
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const scale = 0.75 + (i % 3) * 0.35;
      const mesa = createMesaModel(this.gradientMap, rockTex, scale);
      const x = side * (28 + (i % 4) * 11);
      const z = 10 - i * 16;
      mesa.position.set(x, 0, z);
      mesa.rotation.y = (i * 0.9) % (Math.PI * 2);
      this.scene.add(mesa);
      this.sceneryPool.push({ root: mesa, z, xBase: x });
    }

    // 3 Towering Overhead Red Sandstone Natural Arches spanning high over the highway
    for (let i = 0; i < 3; i++) {
      const arch = createSandstoneArchModel(this.gradientMap, rockTex);
      const z = -38 - i * 62;
      arch.position.set(0, 0, z);
      arch.rotation.y = i % 2 === 0 ? 0.06 : -0.06;
      this.scene.add(arch);
      this.sceneryPool.push({ root: arch, z, xBase: 0 });
    }

    // 4 "RUTA ACME 66" roadside highway signs
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const sign = createHighwaySignModel(this.gradientMap, highwaySignTex);
      const x = side * 7.6;
      const z = -18 - i * 45;
      sign.position.set(x, 0, z);
      sign.rotation.y = side * -0.22;
      this.scene.add(sign);
      this.sceneryPool.push({ root: sign, z, xBase: x });
    }

    // Saguaro cacti along the road shoulders
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cactus = createCactusModel(this.gradientMap);
      const x = side * (8.5 + (i % 5) * 2.4);
      const z = 8 - i * 8.8;
      cactus.position.set(x, 0, z);
      cactus.rotation.y = (i * 1.1) % (Math.PI * 2);
      const s = 0.8 + (i % 3) * 0.18;
      cactus.scale.setScalar(s);
      this.scene.add(cactus);
      this.sceneryPool.push({ root: cactus, z, xBase: x });
    }

    // Scattered small cartoon stones/pebbles along desert shoulders
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const stone = createDesertStoneModel(this.gradientMap);
      const x = side * (7.2 + (i % 6) * 2.8);
      const z = 12 - i * 9.8;
      stone.position.set(x, 0, z);
      stone.rotation.y = (i * 1.7) % (Math.PI * 2);
      stone.scale.setScalar(0.75 + (i % 3) * 0.3);
      this.scene.add(stone);
      this.sceneryPool.push({ root: stone, z, xBase: x });
    }

    // 8 Drifting Cartoon Sky Clouds
    for (let i = 0; i < 8; i++) {
      const cloud = createCartoonCloudModel(this.gradientMap);
      const xBase = ((i % 4) - 1.5) * 26 + (i % 2 === 0 ? 6 : -6);
      const y = 21 + (i % 3) * 4.5;
      const z = -14 - i * 21;
      cloud.position.set(xBase, y, z);
      cloud.scale.setScalar(0.9 + (i % 3) * 0.35);
      this.scene.add(cloud);
      this.cloudPool.push({
        root: cloud,
        z,
        xBase,
        driftSpeed: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 3) * 0.2),
        bobPhase: i * 1.1,
      });
    }

    // 4 Rolling Desert Tumbleweeds drifting across the sand shoulders & highway
    for (let i = 0; i < 4; i++) {
      const tw = createTumbleweedModel(this.gradientMap);
      const dir = i % 2 === 0 ? 1 : -1;
      const x = -dir * (10 + i * 3);
      const z = -22 - i * 38;
      tw.position.set(x, 0.48, z);
      this.scene.add(tw);
      this.tumbleweedPool.push({ root: tw, z, x, dir, phase: i * 1.4 });
    }
  }

  private initPools(
    acmeTex: THREE.CanvasTexture,
    tntTex: THREE.CanvasTexture,
    rockTex: THREE.CanvasTexture,
    duckSignTex: THREE.CanvasTexture,
    jumpSignTex: THREE.CanvasTexture,
    muralTex: THREE.CanvasTexture,
    freeSeedSignTex: THREE.CanvasTexture,
    shadowTex: THREE.CanvasTexture,
    warningTex: THREE.CanvasTexture,
    shockwaveTex: THREE.CanvasTexture,
    ironMap: THREE.CanvasTexture,
    ironBump: THREE.CanvasTexture,
    hazardTex: THREE.CanvasTexture,
    rocketHullTex: THREE.CanvasTexture,
  ): void {
    // 6 Falling Anvils
    for (let i = 0; i < 6; i++) {
      const obj = createAnvilObstacle(
        this.gradientMap,
        acmeTex,
        shadowTex,
        warningTex,
        shockwaveTex,
        ironMap,
        ironBump,
      );
      obj.root.visible = false;
      this.scene.add(obj.root);
      this.obstaclePool.push({
        active: false,
        kind: 'anvil',
        lane: 0,
        z: 0,
        passed: false,
        whistlePlayed: false,
        clanged: false,
        anvilY: 26,
        root: obj.root,
        anvilBody: obj.anvilBody,
        shadowDisc: obj.shadowDisc,
        warningRing: obj.warningRing,
        shockwaveRing: obj.shockwaveRing,
        shockwaveTimer: 0,
      });
    }

    // 8 Rockets (used for low & mid)
    for (let i = 0; i < 8; i++) {
      const obj = createRocketObstacle(this.gradientMap, rocketHullTex);
      obj.root.visible = false;
      this.scene.add(obj.root);
      this.obstaclePool.push({
        active: false,
        kind: 'rocket_low',
        lane: 0,
        z: 0,
        passed: false,
        whistlePlayed: false,
        clanged: false,
        anvilY: 0,
        root: obj.root,
        flameMesh: obj.flameMesh,
      });
    }

    // 8 TNT Crates
    for (let i = 0; i < 8; i++) {
      const obj = createTntObstacle(this.gradientMap, tntTex, hazardTex);
      obj.root.visible = false;
      this.scene.add(obj.root);
      this.obstaclePool.push({
        active: false,
        kind: 'tnt',
        lane: 0,
        z: 0,
        passed: false,
        whistlePlayed: false,
        clanged: false,
        anvilY: 0,
        root: obj.root,
        sparkMesh: obj.sparkMesh,
      });
    }

    // 5 Giant ACME Springs
    for (let i = 0; i < 5; i++) {
      const obj = createGiantSpringObstacle(this.gradientMap, acmeTex, hazardTex);
      obj.root.visible = false;
      this.scene.add(obj.root);
      this.obstaclePool.push({
        active: false,
        kind: 'giant_spring',
        lane: 0,
        z: 0,
        passed: false,
        whistlePlayed: false,
        clanged: false,
        anvilY: 0,
        root: obj.root,
        coilGroup: obj.coilGroup,
      });
    }

    // 5 Painted Fake Tunnel Monoliths
    for (let i = 0; i < 5; i++) {
      const root = createFakeTunnelObstacle(this.gradientMap, rockTex, muralTex, acmeTex);
      root.visible = false;
      this.scene.add(root);
      this.obstaclePool.push({
        active: false,
        kind: 'fake_tunnel',
        lane: 0,
        z: 0,
        passed: false,
        whistlePlayed: false,
        clanged: false,
        anvilY: 0,
        root,
      });
    }

    // 4 Painted Tunnel Walls (3-lane archway)
    for (let i = 0; i < 4; i++) {
      const obj = createTunnelWallObstacle(
        this.gradientMap,
        rockTex,
        duckSignTex,
        jumpSignTex,
        hazardTex,
        acmeTex,
      );
      obj.root.visible = false;
      this.scene.add(obj.root);
      this.obstaclePool.push({
        active: false,
        kind: 'tunnel_duck',
        lane: 0,
        z: 0,
        passed: false,
        whistlePlayed: false,
        clanged: false,
        anvilY: 0,
        root: obj.root,
        configureTunnel: obj.configure,
      });
    }

    // 18 Birdseed (Alpiste) Bowls with mini ALPISTE tags
    for (let i = 0; i < 18; i++) {
      const seedRoot = createSeedPileModel(this.gradientMap, freeSeedSignTex);
      seedRoot.visible = false;
      this.scene.add(seedRoot);
      this.seedPool.push({
        active: false,
        lane: 0,
        z: 0,
        root: seedRoot,
      });
    }
  }

  public setCharacter(charId: CharacterId): void {
    this.character = charId;
    if (this.gameState === 'title') {
      this.applyTitlePose();
    }
  }

  public getGameState(): GameState {
    return this.gameState;
  }

  public getCharacter(): CharacterId {
    return this.character;
  }

  public startRun(charId?: CharacterId): void {
    if (charId) this.character = charId;
    this.audio.unlock();
    this.audio.setPaused(false);
    this.resetWorldEntities();
    this.sim = createInitialPlayerState(this.character);
    this.gameState = 'playing';
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.crashDelayTimer = 0;
    this.coyoteFlyTimer = 0;
    this.coyoteCharTimer = 0;
    this.coyoteX = 0;
    this.coyoteRoll = 0;
    this.coyoteRig.setCharred?.(false);
    this.coyoteRig.setShocked?.(false);
    this.pendingCrashKind = undefined;
    this.nextWaveZ = -56;

    // Seed an inviting initial trail of golden birdseed right ahead
    for (let i = 0; i < 3; i++) {
      this.spawnSeed(0, -24 - i * 4.5);
    }

    this.pushHud(true);
    this.audio.playMeepMeep();
  }

  public setPaused(paused: boolean): void {
    if (this.gameState !== 'playing' && this.gameState !== 'paused') return;
    this.gameState = paused ? 'paused' : 'playing';
    this.audio.setPaused(paused);
    if (!paused) {
      this.clock.getDelta(); // Flush accumulated paused delta
    }
  }

  public returnToTitle(): void {
    this.resetWorldEntities();
    this.gameState = 'title';
    this.audio.setPaused(false);
    this.sim = createInitialPlayerState(this.character);
    this.coyoteRig.setCharred?.(false);
    this.coyoteRig.setShocked?.(false);
    this.applyTitlePose();
    this.pushHud(true);
  }

  public inputLane(delta: -1 | 1): void {
    if (this.gameState !== 'playing' || this.crashDelayTimer > 0) return;
    this.audio.unlock();
    const next = shiftLane(this.sim.lane, delta);
    if (next !== this.sim.lane) {
      this.sim.lane = next;
    }
  }

  public inputJump(): void {
    if (this.gameState !== 'playing' || this.crashDelayTimer > 0) return;
    this.audio.unlock();
    if (triggerJump(this.sim)) {
      this.audio.playJump();
      this.spawnParticles(this.sim.x, 0.15, 0.2, 6, 0xf3c68f, 3.2);
    }
  }

  public inputDuck(): void {
    if (this.gameState !== 'playing' || this.crashDelayTimer > 0) return;
    this.audio.unlock();
    triggerDuck(this.sim);
    this.audio.playDuck();
  }

  public inputTurbo(): void {
    if (this.gameState !== 'playing' || this.crashDelayTimer > 0) return;
    this.audio.unlock();
    if (triggerTurbo(this.sim)) {
      this.audio.playMeepMeep();
      this.trauma = Math.min(1, this.trauma + 0.35);
      if (this.character === 'coyote') {
        this.spawnParticles(this.sim.x, 0.45, 0.72, 14, 0xf97316, 6.2);
      } else {
        this.spawnParticles(this.sim.x, 0.9, 0.4, 14, 0x38bdf8, 6.5);
      }
      this.pushHud(true);
    }
  }

  private resetWorldEntities(): void {
    for (const obs of this.obstaclePool) {
      obs.active = false;
      obs.coyoteHit = false;
      obs.root.visible = false;
    }
    for (const s of this.seedPool) {
      s.active = false;
      s.root.visible = false;
    }
    this.pLife.fill(0);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private applyTitlePose(): void {
    this.roadrunnerRig.root.visible = true;
    this.coyoteRig.root.visible = true;
    this.chaserShadow.visible = true;

    const rrFocus = this.character === 'roadrunner';
    this.roadrunnerRig.root.position.set(rrFocus ? -1.1 : -1.85, 0, rrFocus ? 1.05 : 0.30);
    this.roadrunnerRig.root.rotation.set(0, Math.PI - 0.38, 0);
    this.roadrunnerRig.root.scale.setScalar(rrFocus ? 1.06 : 0.94);

    this.coyoteRig.root.position.set(rrFocus ? 1.85 : 1.1, 0, rrFocus ? 0.30 : 1.05);
    this.coyoteRig.root.rotation.set(0, Math.PI + 0.38, 0);
    this.coyoteRig.root.scale.setScalar(rrFocus ? 0.94 : 1.06);
  }

  private spawnObstacleFromPool(
    kind: ObstacleKind,
    lane: LaneIndex,
    z: number,
    blockedLanes?: LaneIndex[],
  ): void {
    const isRocket = kind === 'rocket_low' || kind === 'rocket_mid';
    const isTunnel = kind === 'tunnel_duck' || kind === 'tunnel_jump';

    const match = this.obstaclePool.find((o) => {
      if (o.active) return false;
      if (isRocket) return o.kind === 'rocket_low' || o.kind === 'rocket_mid';
      if (isTunnel) return o.kind === 'tunnel_duck' || o.kind === 'tunnel_jump';
      return o.kind === kind;
    });
    if (!match) return;

    match.active = true;
    match.kind = kind;
    match.lane = lane;
    match.z = z;
    match.blockedLanes = blockedLanes;
    match.passed = false;
    match.coyoteHit = false;
    match.whistlePlayed = false;
    match.clanged = false;
    match.anvilY = kind === 'anvil' ? 25 : 0;

    match.root.visible = true;
    match.root.rotation.set(0, 0, 0);

    if (isTunnel && match.configureTunnel) {
      match.root.position.set(0, 0, z);
      match.configureTunnel(lane, kind === 'tunnel_duck' ? 'duck' : 'jump');
    } else {
      const y =
        kind === 'rocket_low' ? 0.65 : kind === 'rocket_mid' ? 1.6 : 0;
      match.root.position.set(LANE_POSITIONS[lane], y, z);
      if (kind === 'anvil' && match.anvilBody && match.shadowDisc && match.warningRing) {
        match.anvilBody.position.y = 25;
        match.shadowDisc.scale.setScalar(0.25);
        match.warningRing.scale.setScalar(0.45);
        match.shockwaveTimer = 0;
        if (match.shockwaveRing) {
          match.shockwaveRing.visible = false;
          match.shockwaveRing.scale.setScalar(0.4);
        }
      }
    }
  }

  private spawnSeed(lane: LaneIndex, z: number): void {
    const seed = this.seedPool.find((s) => !s.active);
    if (!seed) return;
    seed.active = true;
    seed.lane = lane;
    seed.z = z;
    seed.root.visible = true;
    seed.root.position.set(LANE_POSITIONS[lane], 0, z);
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    spreadSpeed: number,
  ): void {
    _color.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const idx = this.pCursor;
      this.pCursor = (this.pCursor + 1) % PARTICLE_COUNT;

      const life = 0.28 + Math.random() * 0.35;
      this.pLife[idx] = life;
      this.pMaxLife[idx] = life;
      this.pSize[idx] = 0.55 + Math.random() * 0.85;

      this.pPos[idx * 3] = x + (Math.random() - 0.5) * 0.5;
      this.pPos[idx * 3 + 1] = y + Math.random() * 0.3;
      this.pPos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.5;

      this.pVel[idx * 3] = (Math.random() - 0.5) * spreadSpeed;
      this.pVel[idx * 3 + 1] = 1.5 + Math.random() * spreadSpeed * 0.9;
      this.pVel[idx * 3 + 2] = (Math.random() - 0.5) * spreadSpeed + 3.0;

      this.particleMesh.setColorAt(idx, _color);
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private stepParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (this.pLife[i] <= 0) continue;
      anyActive = true;
      this.pLife[i] -= dt;
      if (this.pLife[i] <= 0) {
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }

      const i3 = i * 3;
      this.pVel[i3 + 1] -= 14 * dt;
      this.pPos[i3] += this.pVel[i3] * dt;
      this.pPos[i3 + 1] = Math.max(0.05, this.pPos[i3 + 1] + this.pVel[i3 + 1] * dt);
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * dt;

      const ratio = this.pLife[i] / this.pMaxLife[i];
      const sc = this.pSize[i] * ratio;
      _pos.set(this.pPos[i3], this.pPos[i3 + 1], this.pPos[i3 + 2]);
      _scale.set(sc, sc, sc);
      _quat.identity();
      _mat4.compose(_pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private animateCharacterRig(
    rig: CharacterRig,
    distPhase: number,
    isGrounded: boolean,
    isDucking: boolean,
    isTurbo: boolean,
    isRoadrunner: boolean,
    dt = 0.016,
    elapsed = 0,
    isTitleHonk = false,
    showWhirlwind = true,
    bankRoll = 0,
  ): void {
    const strideFreq = isRoadrunner ? (isTurbo ? 3.4 : 2.5) : 1.38;
    const phase = distPhase * strideFreq;
    const damp = 1 - Math.exp(-13 * dt);
    const neckBob = isRoadrunner && isGrounded ? Math.sin(phase * 2) * 0.085 : 0;

    if (isGrounded) {
      rig.leftLegPivot.rotation.x = Math.sin(phase) * (isRoadrunner ? 1.25 : 1.05);
      rig.rightLegPivot.rotation.x = -Math.sin(phase) * (isRoadrunner ? 1.25 : 1.05);
      rig.bodyPivot.position.y = 0.88 + Math.abs(Math.sin(phase)) * 0.11;
      rig.headPivot.rotation.x = (isDucking ? 0.42 : Math.sin(phase * 2) * 0.06) - neckBob * 0.72;
      rig.tailPivot.rotation.x = isTurbo ? -0.32 : Math.sin(phase * 2) * 0.14;
      if (isRoadrunner) {
        rig.tailPivot.rotation.y = Math.sin(phase) * 0.08;
      }
    } else {
      rig.leftLegPivot.rotation.x = 0.55;
      rig.rightLegPivot.rotation.x = -0.45;
      rig.headPivot.rotation.x = -0.18;
      rig.tailPivot.rotation.x = 0.35;
      if (isRoadrunner) {
        rig.tailPivot.rotation.y = 0;
      }
    }

    // Roadrunner articulated wings, beak mandible snap, blinking, and inertia neck/crest stretch
    if (isRoadrunner) {
      if (rig.neckPivot && rig.crestPivot) {
        const targetNeckX = (isDucking ? 0.96 : isTurbo ? 0.56 : 0) + neckBob;
        const targetCrestX = isTurbo ? -0.68 : isDucking ? -0.32 : isTitleHonk ? -0.22 : 0;
        const targetTailZ = isTurbo ? 1.42 : 1.0;
        rig.neckPivot.rotation.x += (targetNeckX - rig.neckPivot.rotation.x) * damp;
        rig.crestPivot.rotation.x += (targetCrestX - rig.crestPivot.rotation.x) * damp;
        rig.tailPivot.scale.z += (targetTailZ - rig.tailPivot.scale.z) * damp;
      }

      if (rig.wingLPivot && rig.wingRPivot) {
        const wingBase = !isGrounded
          ? 0.92 + Math.sin(elapsed * 22) * 0.24
          : isDucking
            ? 0.45
            : isTurbo
              ? 0.18
              : 0.10 + Math.sin(phase * 2) * 0.09;
        const bankFlare = Math.abs(bankRoll) * 0.55;
        const wingLTarget = -wingBase - (bankRoll > 0 ? bankFlare : 0);
        const wingRTarget = wingBase + (bankRoll < 0 ? bankFlare : 0);
        rig.wingLPivot.rotation.z += (wingLTarget - rig.wingLPivot.rotation.z) * damp;
        rig.wingRPivot.rotation.z += (wingRTarget - rig.wingRPivot.rotation.z) * damp;
      }

      if (rig.beakBottomPivot) {
        const snapOpen = isTurbo || isTitleHonk;
        const targetBeak = snapOpen ? 0.36 + Math.abs(Math.sin(elapsed * 24)) * 0.16 : 0;
        rig.beakBottomPivot.rotation.x +=
          (targetBeak - rig.beakBottomPivot.rotation.x) * damp;
      }

      if (rig.eyelidLPivot && rig.eyelidRPivot) {
        const isBlinking = !isTurbo && !isDucking && elapsed % 3.4 < 0.13;
        const lidRot = isBlinking ? -1.15 : isTurbo ? 0.78 : isDucking ? -0.18 : 0.58;
        const lidDamp = isBlinking ? 1 - Math.exp(-32 * dt) : damp;
        rig.eyelidLPivot.rotation.x += (lidRot - rig.eyelidLPivot.rotation.x) * lidDamp;
        rig.eyelidRPivot.rotation.x += (lidRot - rig.eyelidRPivot.rotation.x) * lidDamp;
      }
    } else {
      const isShocked = Boolean(rig.root.userData.isCoyoteShocked?.());
      const coyoteBob = isGrounded ? Math.sin(phase * 2) * 0.05 : 0;

      if (rig.neckPivot) {
        const targetNeckX = (isDucking ? 0.56 : isTurbo ? 0.34 : 0.14) + coyoteBob;
        rig.neckPivot.rotation.x += (targetNeckX - rig.neckPivot.rotation.x) * damp;
      }

      if (isGrounded) {
        rig.tailPivot.rotation.y = Math.sin(phase) * 0.24;
        rig.tailPivot.rotation.x = isTurbo ? -0.34 : Math.sin(phase * 2) * 0.14 - 0.06;
      } else {
        rig.tailPivot.rotation.y = Math.sin(elapsed * 18) * 0.16;
      }

      if (rig.leftArmPivot && rig.rightArmPivot) {
        // Coyote frantic arm pumping during pursuit, flailing wildly when airborne
        const bankFlare = Math.abs(bankRoll) * 0.42;
        const armTargetL = !isGrounded
          ? -2.1 + Math.sin(elapsed * 26) * 0.35
          : Math.sin(phase) * 1.15 - (bankRoll > 0 ? bankFlare : 0);
        const armTargetR = !isGrounded
          ? -2.1 - Math.sin(elapsed * 26) * 0.35
          : -Math.sin(phase) * 1.15 - (bankRoll < 0 ? bankFlare : 0);
        rig.leftArmPivot.rotation.x += (armTargetL - rig.leftArmPivot.rotation.x) * damp;
        rig.rightArmPivot.rotation.x += (armTargetR - rig.rightArmPivot.rotation.x) * damp;
        rig.leftArmPivot.rotation.z += ((bankRoll > 0 ? -bankFlare * 0.6 : 0) - rig.leftArmPivot.rotation.z) * damp;
        rig.rightArmPivot.rotation.z += ((bankRoll < 0 ? bankFlare * 0.6 : 0) - rig.rightArmPivot.rotation.z) * damp;
      }

      if (!isShocked) {
        if (rig.earLPivot && rig.earRPivot) {
          const earSweepX = isTurbo ? -0.34 : isDucking ? -0.32 : -0.04 + Math.sin(phase * 2) * 0.08;
          rig.earLPivot.rotation.x += (earSweepX - rig.earLPivot.rotation.x) * damp;
          rig.earRPivot.rotation.x += (earSweepX - rig.earRPivot.rotation.x) * damp;
        }

        if (rig.jawPivot) {
          const pantOpen = isTurbo || isTitleHonk;
          const targetJaw = pantOpen
            ? 0.20 + Math.abs(Math.sin(elapsed * 18)) * 0.12
            : isGrounded
              ? 0.05 + Math.abs(Math.sin(phase)) * 0.05
              : 0.26;
          rig.jawPivot.rotation.x += (targetJaw - rig.jawPivot.rotation.x) * damp;
        }

        if (rig.eyelidLPivot && rig.eyelidRPivot) {
          const isBlinking = !isTurbo && !isDucking && elapsed % 3.9 < 0.12;
          const lidRot = isBlinking ? -1.18 : isTurbo ? 0.34 : isDucking ? -0.25 : -0.12;
          const lidDamp = isBlinking ? 1 - Math.exp(-32 * dt) : damp;
          rig.eyelidLPivot.rotation.x += (lidRot - rig.eyelidLPivot.rotation.x) * lidDamp;
          rig.eyelidRPivot.rotation.x += (lidRot - rig.eyelidRPivot.rotation.x) * lidDamp;
        }
      }
    }

    // Roadrunner constant whirlwind leg blur during active sprint
    if (rig.whirlwindGroup) {
      rig.whirlwindGroup.visible = isGrounded && showWhirlwind;
      if (isGrounded && showWhirlwind) {
        rig.whirlwindGroup.rotation.x += isTurbo ? 0.98 : 0.58;
        const s = isTurbo ? 1.28 : 1.0;
        rig.whirlwindGroup.scale.set(s, s, s);
      }
    } else if (rig.speedBlurDisc) {
      const mat = rig.speedBlurDisc.material as THREE.MeshBasicMaterial;
      mat.opacity = showWhirlwind ? (isTurbo ? 0.72 : isGrounded ? 0.45 : 0) : 0;
      rig.speedBlurDisc.rotation.x += 0.55;
    }

    if (rig.extraJetFlame) {
      rig.extraJetFlame.visible = isTurbo;
      const mat = rig.extraJetFlame.material as THREE.MeshBasicMaterial;
      mat.opacity = isTurbo ? 0.95 : 0;
      if (isTurbo) {
        rig.extraJetFlame.scale.setScalar(0.85 + Math.random() * 0.38);
      }
    }
  }

  private updatePlaying(dt: number, elapsed: number): void {
    // Handle hitstop / dramatic crash beat before gameover modal
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.crashDelayTimer > 0) {
      this.crashDelayTimer -= dt;
      const heroRig =
        this.character === 'roadrunner' ? this.roadrunnerRig : this.coyoteRig;
      if (this.pendingCrashKind === 'giant_spring') {
        heroRig.root.position.y += 14 * dt;
        heroRig.root.rotation.x += 12 * dt;
        heroRig.root.rotation.z += 9 * dt;
      } else {
        heroRig.root.rotation.z += 8 * dt;
      }
      this.stepParticles(dt);
      if (this.crashDelayTimer <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    const prevTurbo = this.sim.turboTimer > 0;
    const { landed } = stepPlayerPhysics(this.sim, dt, this.character);
    const isTurbo = this.sim.turboTimer > 0;

    if (landed) {
      this.spawnParticles(this.sim.x, 0.12, 0.1, 7, 0xe8b274, 3.8);
      this.audio.playFootstep(this.character === 'roadrunner');
    }

    const speed = computeForwardSpeed(this.sim.distance, isTurbo, this.character);
    const moveZ = speed * dt;
    this.animDist += moveZ;

    // Scroll road & sand UVs seamlessly
    this.roadTexMap.offset.y += moveZ * 0.062;
    this.roadBumpMap.offset.y += moveZ * 0.062;
    this.sandTexMap.offset.y += moveZ * 0.054;
    this.sandBumpMap.offset.y += moveZ * 0.054;

    // Footstep SFX + running foot dust
    if (this.sim.isGrounded) {
      this.footstepAccum += moveZ;
      const stepStride = this.character === 'roadrunner' ? 3.2 : 4.1;
      if (this.footstepAccum >= stepStride) {
        this.footstepAccum = 0;
        this.audio.playFootstep(this.character === 'roadrunner');
      }

      // Volumetric dust clouds & friction sparks from Roadrunner's whirlwind feet
      this.dustAccum += dt;
      const dustRate = this.character === 'roadrunner' ? (isTurbo ? 0.025 : 0.045) : 0.085;
      if (this.dustAccum >= dustRate) {
        this.dustAccum = 0;
        const coyoteRocket = this.character === 'coyote' && isTurbo;
        this.spawnParticles(
          this.sim.x,
          0.18,
          0.65,
          isTurbo ? 3 : 2,
          coyoteRocket ? 0xf97316 : isTurbo ? 0x60a5fa : 0xf4d59c,
          isTurbo ? 3.5 : 2.6,
        );
        if (this.character === 'roadrunner' || coyoteRocket) {
          this.spawnParticles(
            this.sim.x,
            coyoteRocket ? 0.28 : 0.22,
            coyoteRocket ? 0.72 : 0.35,
            isTurbo ? 3 : 1,
            isTurbo ? 0xfef08a : 0xfb923c,
            4.2,
          );
        }
      }
    }

    // Recycle desert scenery (Mesas, Sandstone Arches, Highway Signs, Cacti, Stones)
    for (const item of this.sceneryPool) {
      item.z += moveZ;
      if (item.z > 22) {
        item.z -= 186;
      }
      item.root.position.z = item.z;
    }

    // Drift sky clouds
    for (const c of this.cloudPool) {
      c.z += moveZ * 0.28;
      if (c.z > 24) {
        c.z -= 182;
      }
      c.root.position.z = c.z;
      c.root.position.x = c.xBase + Math.sin(elapsed * 0.35 + c.bobPhase) * 3.5;
    }

    // Roll desert tumbleweeds across desert shoulders
    for (const tw of this.tumbleweedPool) {
      tw.z += moveZ * 0.9;
      tw.x += tw.dir * 3.8 * dt;
      if (tw.x > 19) tw.x = -19;
      if (tw.x < -19) tw.x = 19;
      if (tw.z > 18) {
        tw.z -= 160;
      }
      tw.root.position.set(
        tw.x,
        0.48 + Math.abs(Math.sin(elapsed * 7 + tw.phase)) * 0.35,
        tw.z,
      );
      tw.root.rotation.z -= tw.dir * 6.5 * dt;
      tw.root.rotation.x += 5.2 * dt;
    }

    // Spawn waves ahead
    this.nextWaveZ += moveZ;
    if (this.nextWaveZ >= -95) {
      const wave = generateFairWave(this.sim.distance);
      for (const bp of wave.obstacles) {
        this.spawnObstacleFromPool(
          bp.kind,
          bp.lane,
          this.nextWaveZ + bp.zOffset,
          bp.blockedLanes,
        );
      }
      if (wave.seedLane !== null) {
        this.spawnSeed(wave.seedLane, this.nextWaveZ - 5.5);
        if (Math.random() < 0.65) {
          this.spawnSeed(wave.seedLane, this.nextWaveZ - 9.0);
        }
      }
      this.nextWaveZ -= computeWaveSpacing(this.sim.distance);
    }

    // Position Hero & Chaser
    const heroRig =
      this.character === 'roadrunner' ? this.roadrunnerRig : this.coyoteRig;
    const chaserRig =
      this.character === 'roadrunner' ? this.coyoteRig : this.roadrunnerRig;

    const isDucking = this.sim.isGrounded && this.sim.duckTimer > 0;
    heroRig.root.visible = true;
    heroRig.root.position.set(this.sim.x, this.sim.y, 0);
    heroRig.root.rotation.set(isDucking ? 0.25 : 0, 0, this.sim.rollAngle);
    heroRig.root.scale.set(this.sim.squashX, this.sim.squashY, 1);

    // Blink briefly during post-turbo grace invulnerability
    if (!isTurbo && this.sim.invincibleTimer > 0) {
      heroRig.root.visible = Math.floor(elapsed * 20) % 2 === 0;
    }

    this.animateCharacterRig(
      heroRig,
      this.animDist,
      this.sim.isGrounded,
      isDucking,
      isTurbo,
      this.character === 'roadrunner',
      dt,
      elapsed,
      false,
      true,
      this.sim.rollAngle,
    );

    this.playerShadow.position.set(this.sim.x, 0.04, 0);
    const shadowScale = Math.max(0.45, 1 - this.sim.y * 0.14);
    this.playerShadow.scale.setScalar(shadowScale);

    // Chaser behavior: Coyote chases frantically behind Roadrunner, leaning into curves & getting blasted!
    if (this.character === 'roadrunner') {
      chaserRig.root.visible = true;
      this.chaserShadow.visible = true;

      if (this.coyoteCharTimer > 0) {
        this.coyoteCharTimer -= dt;
        if (this.coyoteCharTimer <= 0) {
          this.coyoteRig.setCharred?.(false);
        } else if (Math.random() < 0.35) {
          this.spawnParticles(this.coyoteX, 1.1, chaserRig.root.position.z, 1, 0x292524, 1.8);
        }
      }

      const prevCx = this.coyoteX;
      const targetChaserZ = isTurbo ? 10.5 : 3.55;
      const cz =
        chaserRig.root.position.z +
        (targetChaserZ - chaserRig.root.position.z) * (1 - Math.exp(-5 * dt));
      this.coyoteX =
        prevCx +
        (this.sim.x - prevCx) * (1 - Math.exp(-5.2 * dt));
      const cvx = (this.coyoteX - prevCx) / Math.max(dt, 1e-4);
      const targetCRoll = THREE.MathUtils.clamp(-cvx * 0.042, -0.52, 0.52);
      this.coyoteRoll += (targetCRoll - this.coyoteRoll) * (1 - Math.exp(-12 * dt));

      let cy = 0;
      let pitchRot = 0;
      let spinRoll = this.coyoteRoll;
      if (this.coyoteFlyTimer > 0) {
        this.coyoteFlyTimer = Math.max(0, this.coyoteFlyTimer - dt);
        if (this.coyoteFlyTimer <= 0) {
          this.coyoteRig.setShocked?.(false);
        }
        const arcT = 1 - this.coyoteFlyTimer / 1.1;
        cy = Math.sin(arcT * Math.PI) * 4.8;
        pitchRot = arcT * Math.PI * 4;
        spinRoll += arcT * Math.PI * 3;
      }

      chaserRig.root.position.set(this.coyoteX, cy, cz);
      chaserRig.root.rotation.set(pitchRot, 0, spinRoll);
      chaserRig.root.scale.setScalar(1);
      this.chaserShadow.position.set(this.coyoteX, 0.04, cz);
      this.chaserShadow.scale.setScalar(Math.max(0.35, 1 - cy * 0.14));
      this.animateCharacterRig(
        chaserRig,
        this.animDist * 1.25,
        cy <= 0.1,
        false,
        false,
        false,
        dt,
        elapsed,
      );
    } else {
      chaserRig.root.visible = false;
      this.chaserShadow.visible = false;
    }

    // Update Birdseed Collectibles
    for (const s of this.seedPool) {
      if (!s.active) continue;
      s.z += moveZ;
      s.root.position.z = s.z;
      s.root.rotation.y += dt * 3.2;
      s.root.position.y = Math.sin(elapsed * 5 + s.z) * 0.14;

      if (Math.abs(s.z) < 1.35 && Math.abs(this.sim.x - LANE_POSITIONS[s.lane]) < 1.35) {
        s.active = false;
        s.root.visible = false;
        collectSeed(this.sim);
        this.audio.playSeedPickup();
        this.spawnParticles(LANE_POSITIONS[s.lane], 0.6, 0, 8, 0xfacc15, 4.5);
        this.pushHud(true);
      } else if (s.z > 14) {
        s.active = false;
        s.root.visible = false;
      }
    }

    // Update Obstacles & Collisions
    for (const obs of this.obstaclePool) {
      if (!obs.active) continue;

      // Rockets streak forward toward player slightly faster than road scroll
      const rocketExtra =
        obs.kind === 'rocket_low' || obs.kind === 'rocket_mid' ? 9.5 * dt : 0;
      obs.z += moveZ + rocketExtra;
      obs.root.position.z = obs.z;

      if (obs.kind === 'rocket_low' || obs.kind === 'rocket_mid') {
        if (!obs.whistlePlayed && obs.z > -38) {
          obs.whistlePlayed = true;
          this.audio.playRocketWhoosh();
        }
        obs.root.rotation.z += dt * 3.6;
        if (obs.flameMesh) {
          obs.flameMesh.scale.setScalar(0.85 + Math.random() * 0.35);
        }
        if (Math.random() < 0.45) {
          this.spawnParticles(
            LANE_POSITIONS[obs.lane],
            obs.root.position.y,
            obs.z - 1.4,
            1,
            0xff7b00,
            1.8,
          );
        }
      } else if (obs.kind === 'tnt' && obs.sparkMesh) {
        obs.sparkMesh.rotation.y += dt * 10;
        obs.sparkMesh.rotation.z += dt * 6;
        obs.sparkMesh.scale.setScalar(0.8 + Math.sin(elapsed * 22) * 0.3);
      } else if (obs.kind === 'giant_spring' && obs.coilGroup) {
        obs.coilGroup.scale.y = 0.82 + Math.sin(elapsed * 9 + obs.z) * 0.22;
      } else if (obs.kind === 'anvil' && obs.anvilBody && obs.shadowDisc && obs.warningRing) {
        // Trigger falling whistle & drop as anvil nears z = -42 .. -12
        if (!obs.whistlePlayed && obs.z > -46) {
          obs.whistlePlayed = true;
          this.audio.playAnvilWhistle();
        }
        // Map z in [-46, -12] -> anvilY [25 -> 0]
        const fallT = THREE.MathUtils.clamp((obs.z + 46) / 34, 0, 1);
        const eased = fallT * fallT; // accelerating gravity fall!
        obs.anvilY = (1 - eased) * 25;
        obs.anvilBody.position.y = obs.anvilY;

        // Growing circular ground shadow telegraph
        const ringScale = 0.25 + 0.85 * fallT;
        obs.shadowDisc.scale.setScalar(ringScale);
        obs.warningRing.scale.setScalar(
          ringScale * (1 + Math.sin(elapsed * 18) * 0.08),
        );
        obs.warningRing.rotation.z += dt * 2.5;

        if (fallT >= 1 && !obs.clanged) {
          obs.clanged = true;
          obs.shockwaveTimer = 0.45;
          if (obs.shockwaveRing) {
            obs.shockwaveRing.visible = true;
            obs.shockwaveRing.scale.setScalar(0.35);
          }
          this.audio.playAnvilClang();
          this.trauma = Math.min(1, this.trauma + 0.24);
          this.spawnParticles(LANE_POSITIONS[obs.lane], 0.2, obs.z, 12, 0xd6a16b, 4.8);
        }

        if (obs.shockwaveTimer && obs.shockwaveTimer > 0 && obs.shockwaveRing) {
          obs.shockwaveTimer = Math.max(0, obs.shockwaveTimer - dt);
          const progress = 1 - obs.shockwaveTimer / 0.45;
          obs.shockwaveRing.scale.setScalar(0.45 + progress * 1.65);
          (obs.shockwaveRing.material as THREE.MeshBasicMaterial).opacity =
            (1 - progress) * 0.85;
          if (obs.shockwaveTimer <= 0) {
            obs.shockwaveRing.visible = false;
          }
        }
      }

      // Collision check
      const isTunnel = obs.kind === 'tunnel_duck' || obs.kind === 'tunnel_jump';
      const hit = checkPlayerObstacleCollision(
        this.sim.x,
        this.sim.y,
        isDucking,
        0,
        {
          kind: obs.kind,
          lane: obs.lane,
          z: obs.z,
          yMin: 0,
          yMax: 0,
          halfDepth: isTunnel ? 0.62 : 0.68,
          blockedLanes: obs.blockedLanes,
          anvilY: obs.anvilY,
        },
      );

      if (hit) {
        if (this.sim.invincibleTimer > 0) {
          // Turbo smashes obstacles out of the way!
          if (!isTunnel) {
            obs.active = false;
            obs.root.visible = false;
            this.audio.playExplosion();
            this.trauma = Math.min(1, this.trauma + 0.35);
            this.spawnParticles(LANE_POSITIONS[obs.lane], 0.8, obs.z, 18, 0xfbbf24, 7.5);
          }
        } else {
          // Player crashed! Trigger hitstop + camera shake + explosion/boing + short beat
          if (obs.kind === 'giant_spring') {
            this.audio.playSpringBoing();
          } else {
            this.audio.playExplosion();
          }
          if (this.character === 'coyote' && obs.kind === 'tnt') {
            this.coyoteRig.setCharred?.(true);
          }
          this.trauma = 1.0;
          this.hitstopTimer = 0.055;
          this.crashDelayTimer = 0.45;
          this.pendingCrashKind = obs.kind;
          this.spawnParticles(this.sim.x, this.sim.y + 0.9, 0, 26, 0xff5400, 9.5);
          this.spawnParticles(this.sim.x, this.sim.y + 1.1, 0, 14, 0xfef08a, 7.0);
          if (obs.kind === 'tnt') {
            obs.active = false;
            obs.root.visible = false;
          }
          return;
        }
      }

      // Comical Coyote obstacle/TNT hit behind the Roadrunner!
      if (
        this.character === 'roadrunner' &&
        !obs.coyoteHit &&
        !isTunnel &&
        this.coyoteFlyTimer <= 0 &&
        obs.z > 2.3 &&
        obs.z < 4.8 &&
        Math.abs(this.coyoteX - LANE_POSITIONS[obs.lane]) < 1.35
      ) {
        obs.coyoteHit = true;
        this.coyoteFlyTimer = 1.1;
        this.coyoteRig.setShocked?.(true);
        if (obs.kind === 'giant_spring') {
          this.audio.playSpringBoing();
          this.spawnParticles(this.coyoteX, 0.8, 3.5, 14, 0xfef08a, 6.0);
        } else {
          this.audio.playExplosion();
          this.coyoteRig.setCharred?.(true);
          this.coyoteCharTimer = 2.1;
          this.spawnParticles(this.coyoteX, 0.9, 3.5, 22, 0xff5400, 8.5);
          this.spawnParticles(this.coyoteX, 1.1, 3.5, 12, 0x292524, 6.5);
          obs.active = false;
          obs.root.visible = false;
        }
      }

      if (obs.z > 16) {
        obs.active = false;
        obs.root.visible = false;
      }
    }

    this.stepParticles(dt);

    // Dynamic Camera FOV + Trauma Shake
    const targetFov = isTurbo ? 81 : 60 + Math.min(8, (speed - 22) * 0.35);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
    this.camera.updateProjectionMatrix();

    const camTargetX = this.sim.x * 0.62;
    this.camera.position.x +=
      (camTargetX - this.camera.position.x) * (1 - Math.exp(-9 * dt));
    this.camera.position.y = 4.55 + this.sim.y * 0.42;
    this.camera.position.z = isTurbo ? 7.6 : 8.7;

    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * 0.7 * shake;
    const shakeY = (Math.random() - 0.5) * 0.55 * shake;
    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;
    this.camera.lookAt(this.sim.x * 0.45, 1.45 + this.sim.y * 0.35, -16);

    // Update turbo bar smoothly via direct DOM callback + throttled HUD snapshot
    this.callbacks.onTurboProgressDom?.(this.sim.turboCharge, isTurbo);
    if (prevTurbo !== isTurbo || elapsed - this.lastHudPush >= 0.09) {
      this.pushHud(false, elapsed);
    }
  }

  private finalizeGameOver(): void {
    this.gameState = 'gameover';
    const finalScore = this.sim.score;
    const isNewRecord = finalScore > this.bestScore;
    if (isNewRecord) {
      this.bestScore = finalScore;
      this.saveBestScore(this.bestScore);
    }
    this.pushHud(true);
    this.callbacks.onGameOver({
      score: finalScore,
      bestScore: this.bestScore,
      distance: Math.floor(this.sim.distance),
      seedCount: this.sim.seedCount,
      isNewRecord,
      character: this.character,
      hitKind: this.pendingCrashKind,
    });
  }

  private pushHud(force: boolean, elapsed = 0): void {
    if (!force && elapsed - this.lastHudPush < 0.08) return;
    this.lastHudPush = elapsed;
    this.callbacks.onHudUpdate({
      score: this.sim.score,
      distance: Math.floor(this.sim.distance),
      seedCount: this.sim.seedCount,
      bestScore: Math.max(this.bestScore, this.sim.score),
      turboCharge: Math.round(this.sim.turboCharge),
      turboActive: this.sim.turboTimer > 0,
    });
  }

  private updateTitleScene(dt: number, elapsed: number): void {
    // Gentle desert highway flow and showcase animation on title screen
    const titleSpeed = 9.0;
    const moveZ = titleSpeed * dt;
    this.animDist += moveZ;

    this.roadTexMap.offset.y += moveZ * 0.062;
    this.roadBumpMap.offset.y += moveZ * 0.062;
    this.sandTexMap.offset.y += moveZ * 0.054;
    this.sandBumpMap.offset.y += moveZ * 0.054;

    for (const item of this.sceneryPool) {
      item.z += moveZ;
      if (item.z > 22) item.z -= 186;
      item.root.position.z = item.z;
    }

    for (const c of this.cloudPool) {
      c.z += moveZ * 0.25;
      if (c.z > 24) c.z -= 182;
      c.root.position.z = c.z;
      c.root.position.x = c.xBase + Math.sin(elapsed * 0.35 + c.bobPhase) * 3.5;
    }

    for (const tw of this.tumbleweedPool) {
      tw.z += moveZ * 0.85;
      tw.x += tw.dir * 2.8 * dt;
      if (tw.x > 19) tw.x = -19;
      if (tw.x < -19) tw.x = 19;
      if (tw.z > 18) tw.z -= 160;
      tw.root.position.set(
        tw.x,
        0.48 + Math.abs(Math.sin(elapsed * 6 + tw.phase)) * 0.28,
        tw.z,
      );
      tw.root.rotation.z -= tw.dir * 5.2 * dt;
    }

    // Playful periodic "¡Mic, mic!" beak-snap & Coyote scheming pant cycle on title screen
    const honkCycle = elapsed % 3.2 < 0.55;
    const coyotePantCycle = elapsed % 3.6 > 1.7 && elapsed % 3.6 < 2.4;
    this.animateCharacterRig(
      this.roadrunnerRig,
      this.animDist,
      true,
      false,
      false,
      true,
      dt,
      elapsed,
      honkCycle,
      false,
    );
    this.animateCharacterRig(
      this.coyoteRig,
      this.animDist * 0.9,
      true,
      false,
      false,
      false,
      dt,
      elapsed,
      coyotePantCycle,
      false,
    );

    this.playerShadow.position.set(
      this.roadrunnerRig.root.position.x,
      0.04,
      this.roadrunnerRig.root.position.z,
    );
    this.chaserShadow.position.set(
      this.coyoteRig.root.position.x,
      0.04,
      this.coyoteRig.root.position.z,
    );

    // Smooth atmospheric camera sway showcasing Monument Valley vistas & heroes
    this.camera.fov += (56 - this.camera.fov) * (1 - Math.exp(-5 * dt));
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      Math.sin(elapsed * 0.45) * 1.15,
      2.95 + Math.sin(elapsed * 0.6) * 0.14,
      6.9,
    );
    this.camera.lookAt(0, 1.55, -8);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.gameState === 'title') {
      this.updateTitleScene(dt, elapsed);
    } else if (this.gameState === 'playing') {
      this.updatePlaying(dt, elapsed);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.audio.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.envMap.dispose();
    this.gradientMap.dispose();
    this.roadTexMap.dispose();
    this.roadBumpMap.dispose();
    this.sandTexMap.dispose();
    this.sandBumpMap.dispose();
    this.rockTexMap.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
