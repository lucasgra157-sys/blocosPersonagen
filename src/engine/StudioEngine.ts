import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  FaceExpression,
  GarmentStyleConfig,
  MaterialFinish,
  OutfitConfig,
  StudioPlaybackState,
  VideoFormat,
} from '../types/studio';
import {
  ACC_ITEMS,
  BOTTOM_ITEMS,
  COLOR_SWATCHES,
  DECAL_TYPES,
  HAIR_COLOR_SWATCHES,
  HAIR_ITEMS,
  MATERIAL_FINISHES,
  SCENE_DEFS,
  SCENE_SHOW_COLORS,
  SCENE_SHOW_NAMES,
  SCENE_TIMESTAMPS,
  SHOE_ITEMS,
  TEXTURE_PATTERNS,
  TOP_ITEMS,
  getDefaultOutfit,
  getItemName,
  getItemShortName,
} from './catalog';
import { StudioAudio } from './audio';
import {
  buildFaceCanvas,
  buildGarmentCanvas,
  buildSleeveCanvas,
  makeCanvas,
  makeTexture,
} from './textures';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInCubic = (x: number) => x * x * x;
const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const elasticOut = (x: number) =>
  x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(rng: () => number, arr: T[]): T => arr[Math.floor(rng() * arr.length)];
const fmtTime = (s: number) => {
  const sec = Math.max(0, Math.floor(s));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
};

const PALETTE = [0x00a2ff, 0xff4757, 0xffcf3f, 0x3ddc84, 0xff4fd8, 0x21e6ff, 0xff8c1a];
const SLOT_COLORS: Record<string, string> = {
  hair: '#ff4fd8',
  top: '#ffcf3f',
  bottom: '#3ddc84',
  shoeL: '#ff8c1a',
  shoeR: '#ff8c1a',
  acc: '#21e6ff',
};

const REST: Record<string, [number, number, number]> = {
  body: [0, 0, 0],
  armL: [-1.5, 4, 0],
  armR: [1.5, 4, 0],
  legL: [-0.5, 2, 0],
  legR: [0.5, 2, 0],
  head: [0, 4.72, 0],
};

interface PartDef {
  obj: THREE.Object3D;
  parent: keyof typeof REST;
  pos: [number, number, number];
  rot?: [number, number, number];
}

interface ItemMeshRef {
  obj: THREE.Object3D;
  parent: keyof typeof REST;
  pos: THREE.Vector3;
  rot: THREE.Euler;
  flyPos: THREE.Vector3;
  flyRot: THREE.Euler;
}

interface DynamicItem {
  id: string;
  slot: string;
  name: string;
  group: THREE.Group;
  meshes: ItemMeshRef[];
  flyFrom: { pos: THREE.Vector3; rot: THREE.Euler; lift: number };
  state: 'hidden' | 'flying' | 'docked' | 'exiting';
  adhoc: { type: 'equip' | 'exit'; start: number; delay: number; dur: number } | null;
  adjust?: (outfit: OutfitConfig, item: DynamicItem) => void;
  swayMesh?: THREE.Object3D;
  flapL?: THREE.Object3D;
  flapR?: THREE.Object3D;
}

interface TimelineWin {
  fly: number;
  dock: number;
  exit?: { start: number; dur: number };
}

class ParticleSystem {
  n: number;
  cursor = 0;
  pos: Float32Array;
  col: Float32Array;
  vel: Float32Array;
  life: Float32Array;
  maxLife: Float32Array;
  base: Float32Array;
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  private tmpCol = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    n: number,
    canvas: HTMLCanvasElement,
    size: number,
    blending: THREE.Blending,
    opacity: number
  ) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    this.base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const mat = new THREE.PointsMaterial({
      size,
      map: makeTexture(canvas),
      transparent: true,
      opacity,
      depthWrite: false,
      blending,
      vertexColors: true,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, colorHex: number) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.n;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.tmpCol.setHex(colorHex);
    this.base[i * 3] = this.tmpCol.r;
    this.base[i * 3 + 1] = this.tmpCol.g;
    this.base[i * 3 + 2] = this.tmpCol.b;
  }

  update(dt: number, grav: number, drag: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -999;
        continue;
      }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= grav * dt;
      const dr = Math.max(0, 1 - drag * dt);
      this.vel[i * 3] *= dr;
      this.vel[i * 3 + 1] *= dr;
      this.vel[i * 3 + 2] *= dr;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = clamp((this.life[i] / this.maxLife[i]) * 1.8, 0, 1);
      this.col[i * 3] = this.base[i * 3] * f;
      this.col[i * 3 + 1] = this.base[i * 3 + 1] * f;
      this.col[i * 3 + 2] = this.base[i * 3 + 2] * f;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    (this.points.material as THREE.PointsMaterial).map?.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

const SCENE_COLORS_3D = [
  { bg: new THREE.Color(0x2a1157), hemi: new THREE.Color(0xcdb4ff), ground: new THREE.Color(0x3a1a6e) },
  { bg: new THREE.Color(0x63c5ff), hemi: new THREE.Color(0xffffff), ground: new THREE.Color(0x4b974b) },
  { bg: new THREE.Color(0x14275e), hemi: new THREE.Color(0xbfe3ff), ground: new THREE.Color(0xdfeffc) },
  { bg: new THREE.Color(0x3b1f7a), hemi: new THREE.Color(0xffeff9), ground: new THREE.Color(0xec4899) },
];

export class StudioEngine {
  outCanvas: HTMLCanvasElement;
  outCtx: CanvasRenderingContext2D;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  audio = new StudioAudio();
  isSoftwareGl: boolean;

  width = 1920;
  height = 1080;
  format: VideoFormat = 'youtube_kids';

  // Avatar hierarchy
  avatarRoot = new THREE.Group();
  bodyGroup = new THREE.Group();
  headGroup = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  legL = new THREE.Group();
  legR = new THREE.Group();
  parents: Record<string, THREE.Object3D>;

  skinMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  faceTextures: Record<string, THREE.CanvasTexture> = {};
  legMeshL: THREE.Mesh;
  legMeshR: THREE.Mesh;
  basePantsMat: THREE.MeshStandardMaterial;
  torsoFrontMat: THREE.MeshStandardMaterial;
  torsoSideMat: THREE.MeshStandardMaterial;

  // Dynamic slots (rebuilt on style/item change)
  activeSlots: Record<string, DynamicItem> = {};
  accItems: Record<string, DynamicItem> = {};
  currentOutfit: OutfitConfig = getDefaultOutfit();
  userCustomizedCycle = -1;
  cycleWindows: Record<string, TimelineWin> = {};
  cycleOrder: string[] = [];

  // Environment & lighting
  hemi: THREE.HemisphereLight;
  groundMat: THREE.MeshStandardMaterial;
  sceneGroups: THREE.Group[] = [];
  clouds: THREE.Group[] = [];
  obbyPlatforms: THREE.Mesh[] = [];
  rainbowArcs: THREE.Mesh[] = [];
  decorBlocks: Array<THREE.Object3D> = [];
  coins: THREE.Group[] = [];

  // Particles
  starSys: ParticleSystem;
  heartSys: ParticleSystem;
  snowSys: ParticleSystem;
  burstRng = mulberry32(555);
  ambientTimer = 0;
  heartTimer = 0;

  // Timeline & Animation state
  playing = true;
  autoLoop = true;
  speed = 1;
  masterT = 0;
  currentCycle = -1;
  heldEnd = false;
  prevT = -1;
  seekSuppress = false;
  wall = 0;

  // Camera orbit
  userYaw = 0;
  userYawT = 0;
  userPitch = 0;
  userPitchT = 0;
  zoomOff = 0;
  zoomOffT = 0;
  camDist = 11.4;
  camY = 3.25;

  // Scene transitions & expression timers
  sceneIdx = 0;
  sceneTrans: { from: number; to: number; p: number; swapped: boolean } | null = null;
  happyUntil = 0;
  poseUntil = 0;
  kickUntil = 0;
  dockPulseUntil = 0;
  nextBlink = 2;
  blinkUntil = 0;
  faceKind = 'smile';
  hudToast: { text: string; color: string; start: number } | null = null;

  // Recording / Export
  recording = false;
  recDur = 60;
  recElapsed = 0;
  recFps = 60;
  recorder: MediaRecorder | null = null;
  chunks: Blob[] = [];
  recMime = '';
  converting = false;
  exportCanceled = false;
  lastDownloadURL: string | null = null;
  lastDownloadName: string | null = null;
  ff: unknown = null;
  exportPhase = '';
  exportMessage = '';
  exportProgress = 0;

  // Loop & callbacks
  private rafId = 0;
  private lastNow = performance.now();
  private sessionSeed = (Date.now() % 99991) + 17;
  private onStateUpdate?: (state: StudioPlaybackState) => void;
  private onOutfitUpdate?: (outfit: OutfitConfig) => void;
  private onToast?: (msg: string, type?: 'ok' | 'warn' | 'err') => void;
  private lastStateEmit = 0;

  // Pre-allocated math objects (zero GC in loop)
  private tmpV = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private tmpQ2 = new THREE.Quaternion();
  private pmremEnv: THREE.Texture | null = null;

  constructor(
    outCanvas: HTMLCanvasElement,
    initialFormat: VideoFormat,
    callbacks: {
      onStateUpdate?: (state: StudioPlaybackState) => void;
      onOutfitUpdate?: (outfit: OutfitConfig) => void;
      onToast?: (msg: string, type?: 'ok' | 'warn' | 'err') => void;
    }
  ) {
    this.outCanvas = outCanvas;
    this.outCtx = outCanvas.getContext('2d')!;
    this.format = initialFormat;
    this.width = initialFormat === 'youtube_kids' ? 1920 : 1080;
    this.height = initialFormat === 'youtube_kids' ? 1080 : 1920;
    outCanvas.width = this.width;
    outCanvas.height = this.height;

    this.onStateUpdate = callbacks.onStateUpdate;
    this.onOutfitUpdate = callbacks.onOutfitUpdate;
    this.onToast = callbacks.onToast;

    // Detect software WebGL cleanly
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      preserveDrawingBuffer: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = SCENE_COLORS_3D[0].bg.clone();
    this.scene.fog = new THREE.Fog(SCENE_COLORS_3D[0].bg.clone(), 22, 48);

    // Environment map for satin/metallic garments
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.pmremEnv;
      pmrem.dispose();
    } catch {
      // ignore if WebGL env generation unavailable
    }

    this.camera = new THREE.PerspectiveCamera(
      initialFormat === 'youtube_kids' ? 37 : 40,
      this.width / this.height,
      0.1,
      120
    );
    this.camera.position.set(0, 3.25, initialFormat === 'youtube_kids' ? 10.6 : 12);

    // Three-point lighting rig
    this.hemi = new THREE.HemisphereLight(0xcdb4ff, 0x443355, 1.25);
    this.scene.add(this.hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.4);
    keyLight.position.set(6, 12, 7);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 34;
    keyLight.shadow.bias = -0.0006;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x9db8ff, 0.9);
    fillLight.position.set(-7, 5, -3);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xff6ad5, 1.45);
    rimLight.position.set(-2, 7, -9);
    this.scene.add(rimLight);

    // Build avatar base skeleton
    this.scene.add(this.avatarRoot);
    this.avatarRoot.add(this.bodyGroup);

    this.skinMat = new THREE.MeshStandardMaterial({ color: 0xf5cd30, roughness: 0.62, metalness: 0.05 });
    this.rebuildFaceTextures(this.currentOutfit.skinColor);
    this.faceMat = new THREE.MeshStandardMaterial({ map: this.faceTextures.smile, roughness: 0.6 });

    const baseTorsoTex = makeTexture(
      makeCanvas(256, 256, (ctx) => {
        ctx.fillStyle = '#d8dbe2';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#b8bcc8';
        ctx.fillRect(0, 0, 256, 18);
        ctx.fillStyle = '#8b92a1';
        ctx.font = '900 30px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BÁSICO', 128, 140);
      }),
      true
    );
    this.torsoSideMat = new THREE.MeshStandardMaterial({ color: 0xd8dbe2, roughness: 0.8 });
    this.torsoFrontMat = new THREE.MeshStandardMaterial({ map: baseTorsoTex, roughness: 0.8 });

    const torsoMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2, 2, 1),
      [this.torsoSideMat, this.torsoSideMat, this.torsoSideMat, this.torsoSideMat, this.torsoFrontMat, this.torsoSideMat]
    );
    torsoMesh.position.set(0, 3, 0);
    torsoMesh.castShadow = true;
    this.bodyGroup.add(torsoMesh);

    this.headGroup.position.set(0, 4.72, 0);
    this.bodyGroup.add(this.headGroup);
    const headMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.3, 1.3),
      [this.skinMat, this.skinMat, this.skinMat, this.skinMat, this.faceMat, this.skinMat]
    );
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    this.armL.position.set(-1.5, 4, 0);
    this.armR.position.set(1.5, 4, 0);
    this.bodyGroup.add(this.armL);
    this.bodyGroup.add(this.armR);
    const sleeveDef = new THREE.MeshStandardMaterial({ color: 0xc9cdd6, roughness: 0.8 });
    [this.armL, this.armR].forEach((ag) => {
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2, 0.98), this.skinMat);
      a.position.set(0, -1, 0);
      a.castShadow = true;
      ag.add(a);
      const s = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.82, 1.04), sleeveDef);
      s.position.set(0, -0.45, 0);
      ag.add(s);
    });

    const basePantsTex = makeTexture(
      makeCanvas(256, 256, (ctx) => {
        ctx.fillStyle = '#aab0ba';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#8d939e';
        ctx.fillRect(0, 226, 256, 30);
      }),
      true
    );
    this.basePantsMat = new THREE.MeshStandardMaterial({ map: basePantsTex, roughness: 0.8 });

    this.legL.position.set(-0.5, 2, 0);
    this.legR.position.set(0.5, 2, 0);
    this.bodyGroup.add(this.legL);
    this.bodyGroup.add(this.legR);

    this.legMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2, 0.98), this.basePantsMat);
    this.legMeshL.position.set(0, -1, 0);
    this.legMeshL.castShadow = true;
    this.legL.add(this.legMeshL);

    this.legMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2, 0.98), this.basePantsMat);
    this.legMeshR.position.set(0, -1, 0);
    this.legMeshR.castShadow = true;
    this.legR.add(this.legMeshR);

    this.parents = {
      body: this.bodyGroup,
      armL: this.armL,
      armR: this.armR,
      legL: this.legL,
      legR: this.legR,
      head: this.headGroup,
    };

    // Ground & Scenery
    this.groundMat = new THREE.MeshStandardMaterial({ color: 0x3a1a6e, roughness: 0.95 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(95, 95), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.buildAllScenes();
    this.buildFloatingDecor();
    this.buildAccessories();

    // Particle systems
    const starCanvas = makeCanvas(128, 128, (x) => {
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      x.fillStyle = '#fff';
      x.save();
      x.translate(64, 64);
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 13 : 34;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) x.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath();
      x.fill();
      x.restore();
    });
    const heartCanvas = makeCanvas(128, 128, (x) => {
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,120,190,.9)');
      g.addColorStop(1, 'rgba(255,120,190,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      x.fillStyle = '#ff5f9e';
      x.save();
      x.translate(64, 66);
      x.beginPath();
      x.moveTo(0, 26);
      x.bezierCurveTo(-34, -2, -26, -34, 0, -14);
      x.bezierCurveTo(26, -34, 34, -2, 0, 26);
      x.fill();
      x.restore();
    });
    const snowCanvas = makeCanvas(64, 64, (x) => {
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.6, 'rgba(235,246,255,.8)');
      g.addColorStop(1, 'rgba(235,246,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    });

    this.starSys = new ParticleSystem(this.scene, 300, starCanvas, 0.5, THREE.AdditiveBlending, 1);
    this.heartSys = new ParticleSystem(this.scene, 140, heartCanvas, 0.65, THREE.AdditiveBlending, 1);
    this.snowSys = new ParticleSystem(this.scene, 220, snowCanvas, 0.17, THREE.NormalBlending, 0.9);

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // ignore
      }
    }

    this.startCycle(0);
    this.rafId = requestAnimationFrame(this.frame);
  }

  private rebuildFaceTextures(skinColor: string) {
    Object.values(this.faceTextures).forEach((t) => t.dispose());
    this.faceTextures = {
      smile: makeTexture(buildFaceCanvas('smile', skinColor)),
      happy: makeTexture(buildFaceCanvas('happy', skinColor)),
      wink: makeTexture(buildFaceCanvas('wink', skinColor)),
      stars: makeTexture(buildFaceCanvas('stars', skinColor)),
      blink: makeTexture(
        makeCanvas(256, 256, (ctx) => {
          ctx.fillStyle = skinColor;
          ctx.fillRect(0, 0, 256, 256);
          ctx.strokeStyle = '#12143a';
          ctx.lineWidth = 12;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(64, 104);
          ctx.lineTo(104, 104);
          ctx.moveTo(152, 104);
          ctx.lineTo(192, 104);
          ctx.stroke();
          ctx.lineWidth = 13;
          ctx.beginPath();
          ctx.arc(128, 142, 46, Math.PI * 0.16, Math.PI * 0.84);
          ctx.stroke();
        })
      ),
    };
  }

  private bx(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = !this.isSoftwareGl;
    return m;
  }

  private std(color: string | number, rough = 0.72, metal = 0.05, extra?: THREE.MeshStandardMaterialParameters) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: metal,
      ...extra,
    });
  }

  private disposeItem(item?: DynamicItem) {
    if (!item) return;
    item.meshes.forEach((m) => {
      m.obj.parent?.remove(m.obj);
      m.obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mt) => {
            if (mt) {
              (mt as THREE.MeshStandardMaterial).map?.dispose();
              mt.dispose();
            }
          });
        }
      });
    });
    item.group.parent?.remove(item.group);
  }

  private createDynamicItem(
    id: string,
    slot: string,
    name: string,
    parts: PartDef[],
    flyFrom: { pos: [number, number, number]; rot: [number, number, number]; lift: number },
    adjust?: (outfit: OutfitConfig, item: DynamicItem) => void
  ): DynamicItem {
    const group = new THREE.Group();
    group.visible = false;
    this.scene.add(group);
    const meshes: ItemMeshRef[] = parts.map((p) => {
      const rest = REST[p.parent];
      const pos = new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]);
      const rot = new THREE.Euler(p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0);
      const flyPos = pos.clone().add(new THREE.Vector3(rest[0], rest[1], rest[2]));
      p.obj.position.copy(flyPos);
      p.obj.rotation.copy(rot);
      group.add(p.obj);
      return { obj: p.obj, parent: p.parent, pos, rot, flyPos, flyRot: rot.clone() };
    });
    return {
      id,
      slot,
      name,
      group,
      meshes,
      flyFrom: {
        pos: new THREE.Vector3(...flyFrom.pos),
        rot: new THREE.Euler(...flyFrom.rot),
        lift: flyFrom.lift,
      },
      state: 'hidden',
      adhoc: null,
      adjust,
    };
  }

  private finishProps(finish: MaterialFinish, primaryColor: string): Partial<THREE.MeshStandardMaterialParameters> {
    const def = MATERIAL_FINISHES.find((f) => f.id === finish) ?? MATERIAL_FINISHES[0];
    if (finish === 'neon') {
      return {
        roughness: def.roughness,
        metalness: def.metalness,
        emissive: new THREE.Color(primaryColor),
        emissiveIntensity: 0.42,
      };
    }
    return { roughness: def.roughness, metalness: def.metalness };
  }

  private buildHairMesh(id: string, colorHex: string): DynamicItem {
    const mainMat = this.std(colorHex, 0.48, 0.18);
    const hiMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex).offsetHSL(0, 0, 0.12),
      roughness: 0.45,
      metalness: 0.15,
    });
    const bandMat = this.std(0xff4fd8, 0.4, 0.1);
    const g = new THREE.Group();
    let swayMesh: THREE.Object3D | undefined;

    if (id === 'hairSpiky') {
      g.add(this.bx(1.42, 0.44, 1.42, mainMat, 0, 0.6, 0));
      const spikes: Array<[number, number, number, number, number]> = [
        [-0.45, 0.98, -0.3, 0.3, -0.2],
        [0.4, 1.0, -0.35, -0.25, -0.15],
        [0, 1.06, 0.1, 0.1, 0.2],
        [-0.3, 0.95, 0.42, -0.2, 0.45],
        [0.45, 0.92, 0.36, 0.3, 0.4],
        [0.05, 0.92, -0.55, 0.15, -0.5],
        [-0.56, 0.9, 0.05, 0.45, 0.1],
      ];
      spikes.forEach((s) => {
        const m = this.bx(0.34, 0.62, 0.34, mainMat, s[0], s[1], s[2]);
        m.rotation.z = s[3];
        m.rotation.x = s[4];
        g.add(m);
      });
    } else if (id === 'hairLong') {
      g.add(this.bx(1.44, 0.5, 1.44, mainMat, 0, 0.58, 0));
      g.add(this.bx(1.44, 0.52, 0.3, mainMat, 0, 0.3, 0.6));
      g.add(this.bx(0.32, 1.7, 1.36, mainMat, -0.73, -0.42, -0.02));
      g.add(this.bx(0.32, 1.7, 1.36, mainMat, 0.73, -0.42, -0.02));
      const back = this.bx(1.46, 2.3, 0.36, mainMat, 0, -0.78, -0.62);
      g.add(back);
      g.add(this.bx(0.24, 2.0, 0.08, hiMat, -0.34, -0.72, -0.42));
      g.add(this.bx(0.24, 2.0, 0.08, hiMat, 0.34, -0.72, -0.42));
      swayMesh = back;
    } else if (id === 'hairSpaceBuns') {
      g.add(this.bx(1.42, 0.46, 1.42, mainMat, 0, 0.58, 0));
      g.add(this.bx(1.38, 0.36, 0.25, mainMat, 0, 0.36, 0.6));
      [-1, 1].forEach((sgn) => {
        g.add(this.bx(0.24, 0.75, 0.3, mainMat, sgn * 0.72, 0.05, 0.15));
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 14), mainMat);
        bun.position.set(sgn * 0.76, 1.02, -0.06);
        bun.castShadow = !this.isSoftwareGl;
        g.add(bun);
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 18), bandMat);
        tie.position.set(sgn * 0.65, 0.76, -0.04);
        tie.rotation.set(Math.PI / 2, 0, -sgn * 0.4);
        g.add(tie);
      });
    } else if (id === 'hairBob') {
      g.add(this.bx(1.46, 0.48, 1.46, mainMat, 0, 0.56, 0));
      g.add(this.bx(1.44, 0.38, 0.26, mainMat, 0, 0.34, 0.61));
      g.add(this.bx(0.28, 1.12, 1.38, mainMat, -0.73, -0.08, -0.02));
      g.add(this.bx(0.28, 1.12, 1.38, mainMat, 0.73, -0.08, -0.02));
      g.add(this.bx(1.48, 1.15, 0.3, mainMat, 0, -0.08, -0.64));
    } else if (id === 'hairCurly') {
      const puffs: Array<[number, number, number, number]> = [
        [0, 0.85, 0, 0.58],
        [-0.55, 0.78, 0.15, 0.44],
        [0.55, 0.78, 0.15, 0.44],
        [-0.58, 0.66, -0.35, 0.44],
        [0.58, 0.66, -0.35, 0.44],
        [0, 0.74, -0.58, 0.48],
        [-0.78, 0.25, -0.05, 0.4],
        [0.78, 0.25, -0.05, 0.4],
        [-0.76, -0.22, -0.1, 0.36],
        [0.76, -0.22, -0.1, 0.36],
        [0, 0.7, 0.52, 0.38],
      ];
      puffs.forEach(([px, py, pz, r], idx) => {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), idx % 3 === 0 ? hiMat : mainMat);
        puff.position.set(px, py, pz);
        puff.castShadow = !this.isSoftwareGl;
        g.add(puff);
      });
    } else {
      // hairPonytail
      g.add(this.bx(1.42, 0.48, 1.42, mainMat, 0, 0.58, 0));
      g.add(this.bx(1.36, 0.34, 0.24, mainMat, 0, 0.38, 0.58));
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 16), bandMat);
      tie.position.set(0, 0.78, -0.68);
      tie.rotation.x = Math.PI / 4;
      g.add(tie);
      const tail = new THREE.Group();
      tail.position.set(0, 0.75, -0.78);
      tail.add(this.bx(0.55, 1.65, 0.5, mainMat, 0, -0.78, -0.22));
      tail.add(this.bx(0.32, 1.45, 0.14, hiMat, 0, -0.75, -0.45));
      g.add(tail);
      swayMesh = tail;
    }

    const item = this.createDynamicItem(
      id,
      'hair',
      getItemName(id),
      [{ obj: g, parent: 'head', pos: [0, 0, 0] }],
      { pos: [0, 10.6, 1.6], rot: [0.3, 0.9, 0.25], lift: 0.6 }
    );
    item.swayMesh = swayMesh;
    return item;
  }

  private buildTopMesh(id: string, style: GarmentStyleConfig): DynamicItem {
    const fTex = makeTexture(buildGarmentCanvas('top', id, style, true), true);
    const sTex = makeTexture(buildGarmentCanvas('top', id, style, false), true);
    const slTex = makeTexture(buildSleeveCanvas(style), true);

    const fp = this.finishProps(style.finish, style.primaryColor);
    const sMat = new THREE.MeshStandardMaterial({ map: sTex, ...fp });
    const fMat = new THREE.MeshStandardMaterial({ map: fTex, ...fp });
    const sleeveMat = new THREE.MeshStandardMaterial({ map: slTex, ...fp });
    const trimMat = this.std(style.secondaryColor, fp.roughness ?? 0.6, fp.metalness ?? 0.1);

    const isCropped = style.cut === 'cropped';
    const isOversized = style.cut === 'oversized';
    const isSleeveless = style.cut === 'sleeveless';
    const isLong = style.cut === 'long_sleeve';

    const w = isOversized ? 2.38 : 2.16;
    const h = isCropped ? 1.45 : isOversized ? 2.24 : 2.08;
    const d = isOversized ? 1.32 : 1.16;
    const torsoY = isCropped ? 3.31 : isOversized ? 2.95 : 3.0;

    const shell = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sMat, sMat, sMat, sMat, fMat, sMat]);
    shell.castShadow = !this.isSoftwareGl;

    if (id === 'topDenim' || id === 'topVarsity') {
      shell.add(this.bx(w * 0.94, 0.2, d + 0.06, trimMat, 0, h / 2 + 0.05, 0));
    }
    if (id === 'topCyber') {
      const glow = new THREE.MeshStandardMaterial({
        color: style.secondaryColor,
        emissive: new THREE.Color(style.secondaryColor),
        emissiveIntensity: 0.8,
        roughness: 0.2,
      });
      shell.add(this.bx(w + 0.16, 0.22, d + 0.12, glow, 0, h / 2 - 0.14, 0));
    }
    if (id === 'topPrincess') {
      const ruffle = this.bx(w + 0.18, 0.22, d + 0.16, trimMat, 0, -h / 2 + 0.08, 0);
      shell.add(ruffle);
    }

    const parts: PartDef[] = [{ obj: shell, parent: 'body', pos: [0, torsoY, 0] }];

    if (id === 'topHoodie') {
      parts.push({
        obj: this.bx(1.72, 0.56, 0.58, this.std(style.primaryColor, 0.85), 0, 0, 0),
        parent: 'body',
        pos: [0, 4.08, -0.64],
      });
    }

    if (!isSleeveless) {
      const sLen = isLong || isOversized ? 1.94 : 0.96;
      const sThick = isOversized ? 1.24 : 1.14;
      parts.push({ obj: this.bx(sThick, sLen, sThick, sleeveMat), parent: 'armL', pos: [0, -sLen / 2 + 0.03, 0] });
      parts.push({ obj: this.bx(sThick, sLen, sThick, sleeveMat), parent: 'armR', pos: [0, -sLen / 2 + 0.03, 0] });
    } else {
      parts.push({ obj: this.bx(1.06, 0.22, 1.08, trimMat), parent: 'armL', pos: [0, -0.08, 0] });
      parts.push({ obj: this.bx(1.06, 0.22, 1.08, trimMat), parent: 'armR', pos: [0, -0.08, 0] });
    }

    return this.createDynamicItem(id, 'top', getItemName(id), parts, {
      pos: [-7.6, 3.4, 1.4],
      rot: [0.25, -1.0, 0.35],
      lift: 1.2,
    });
  }

  private buildBottomMesh(id: string, style: GarmentStyleConfig): DynamicItem {
    const fTex = makeTexture(buildGarmentCanvas('bottom', id, style, true), true);
    const sTex = makeTexture(buildGarmentCanvas('bottom', id, style, false), true);
    const fp = this.finishProps(style.finish, style.primaryColor);
    const sMat = new THREE.MeshStandardMaterial({ map: sTex, ...fp });
    const fMat = new THREE.MeshStandardMaterial({ map: fTex, ...fp });
    const trimMat = this.std(style.secondaryColor, fp.roughness ?? 0.5, fp.metalness ?? 0.2);

    const waist = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.55, 1.14), [sMat, sMat, sMat, sMat, fMat, sMat]);
    waist.castShadow = !this.isSoftwareGl;
    if (id === 'botShorts') {
      waist.add(this.bx(0.42, 0.26, 0.1, trimMat, 0, 0, 0.6));
    }

    const parts: PartDef[] = [{ obj: waist, parent: 'body', pos: [0, 2.12, 0] }];

    if (style.cut === 'skirt_pleated' || style.cut === 'skirt_tutu') {
      const skirtG = new THREE.Group();
      const layers = style.cut === 'skirt_tutu' ? 3 : 1;
      for (let i = 0; i < layers; i++) {
        const radTop = 1.08 + i * 0.12;
        const radBot = style.cut === 'skirt_tutu' ? 1.75 + i * 0.18 : 1.56;
        const h = style.cut === 'skirt_tutu' ? 0.56 : 1.12;
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(radTop, radBot, h, 8), i % 2 ? trimMat : fMat);
        cone.position.y = -0.35 - i * 0.24;
        cone.scale.z = 0.68;
        cone.castShadow = !this.isSoftwareGl;
        skirtG.add(cone);
      }
      parts.push({ obj: skirtG, parent: 'body', pos: [0, 1.85, 0] });
    } else {
      const len = style.cut === 'shorts' ? 0.88 : style.cut === 'capri' ? 1.38 : 1.9;
      (['legL', 'legR'] as const).forEach((side, idx) => {
        const sign = idx === 0 ? -1 : 1;
        const shell = new THREE.Mesh(new THREE.BoxGeometry(1.12, len, 1.12), [sMat, sMat, sMat, sMat, fMat, sMat]);
        shell.castShadow = !this.isSoftwareGl;
        if (id === 'botCargo') {
          shell.add(this.bx(0.18, 0.52, 0.6, trimMat, sign * 0.62, -0.1, 0));
        }
        if (id === 'botJoggers') {
          shell.add(this.bx(0.08, len * 0.9, 0.22, trimMat, sign * 0.56, 0, 0));
        }
        parts.push({ obj: shell, parent: side, pos: [0, -len / 2 + 0.03, 0] });
      });
    }

    return this.createDynamicItem(id, 'bottom', getItemName(id), parts, {
      pos: [7.6, 2.2, 1.4],
      rot: [0.15, 2.8, -0.25],
      lift: 1.0,
    });
  }

  private buildShoeMesh(styleId: string, side: 'L' | 'R', colorHex: string, accentHex: string): DynamicItem {
    const parent = side === 'L' ? 'legL' : 'legR';
    const g = new THREE.Group();
    const mainMat = this.std(colorHex, 0.55, 0.1);
    const accMat = this.std(accentHex, 0.45, 0.2);

    if (styleId === 'shoeSandal') {
      g.add(this.bx(1.16, 0.16, 1.5, mainMat, 0, -0.42, 0.05));
      g.add(this.bx(1.12, 0.1, 0.2, accMat, 0, -0.3, 0.42));
      g.add(this.bx(1.12, 0.1, 0.2, this.std(0x21e6ff, 0.5), 0, -0.3, 0.02));
    } else if (styleId === 'shoeBoot') {
      g.add(this.bx(1.16, 0.95, 1.45, mainMat, 0, 0.16, 0));
      g.add(this.bx(1.26, 0.24, 1.56, accMat, 0, -0.4, 0.02));
    } else if (styleId === 'shoeRoller') {
      g.add(this.bx(1.16, 0.68, 1.44, mainMat, 0, 0.06, 0));
      g.add(this.bx(1.2, 0.14, 1.48, accMat, 0, -0.3, 0));
      const wheelMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      [-0.48, 0.48].forEach((wx) => {
        [-0.45, 0.45].forEach((wz) => {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 14), wheelMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, -0.46, wz);
          g.add(w);
        });
      });
    } else if (styleId === 'shoeHighTop') {
      g.add(this.bx(1.16, 0.85, 1.46, mainMat, 0, 0.14, 0));
      g.add(this.bx(1.22, 0.2, 1.54, this.std(0xffffff, 0.6), 0, -0.34, 0.02));
      g.add(this.bx(1.18, 0.18, 0.35, accMat, 0, 0.46, 0.56));
    } else if (styleId === 'shoeMaryJane') {
      g.add(this.bx(1.1, 0.65, 1.1, this.std(accentHex, 0.8), 0, 0.28, -0.05));
      g.add(this.bx(1.16, 0.42, 1.46, mainMat, 0, -0.08, 0.02));
      g.add(this.bx(1.18, 0.12, 0.22, mainMat, 0, 0.18, 0.32));
    } else {
      g.add(this.bx(1.14, 0.56, 1.42, mainMat, 0, 0.02, 0));
      g.add(this.bx(1.2, 0.18, 1.52, accMat, 0, -0.33, 0.02));
    }

    const sx = side === 'L' ? -1 : 1;
    return this.createDynamicItem(
      `${styleId}_${side}`,
      `shoe${side}`,
      getItemName(styleId),
      [{ obj: g, parent, pos: [0, -1.72, 0.12] }],
      { pos: [sx * 2.4, -3.6, 2.4], rot: [0.5, sx * 0.6, sx * 0.3], lift: 0.5 }
    );
  }

  private buildAccessories() {
    // 1. Cap
    {
      const g = new THREE.Group();
      g.add(this.bx(1.5, 0.5, 1.5, this.std(0xe2231a, 0.55), 0, 0, 0));
      g.add(this.bx(1.16, 0.12, 0.85, this.std(0xb81b14, 0.55), 0, -0.2, 0.95));
      g.add(this.bx(0.2, 0.1, 0.2, this.std(0xffffff, 0.5), 0, 0.29, 0));
      this.accItems.accCap = this.createDynamicItem(
        'accCap',
        'acc',
        getItemName('accCap'),
        [{ obj: g, parent: 'head', pos: [0, 0.82, 0.04], rot: [-0.07, 0, 0] }],
        { pos: [6.8, 7.8, 2.2], rot: [0.35, 1.5, 0.4], lift: 1.5 },
        (outfit, item) => {
          item.meshes[0].pos.y = outfit.hair === 'hairSpiky' || outfit.hair === 'hairCurly' ? 1.18 : 0.92;
        }
      );
    }
    // 2. Glasses
    {
      const g = new THREE.Group();
      g.add(this.bx(1.36, 0.34, 0.1, this.std(0x12143a, 0.35), 0, 0, 0));
      const lens = this.std(0x1c2f6e, 0.15, 0.6);
      g.add(this.bx(0.52, 0.28, 0.08, lens, -0.32, 0, 0.05));
      g.add(this.bx(0.52, 0.28, 0.08, lens, 0.32, 0, 0.05));
      g.add(this.bx(0.08, 0.08, 0.72, this.std(0x12143a, 0.35), -0.66, 0.04, -0.36));
      g.add(this.bx(0.08, 0.08, 0.72, this.std(0x12143a, 0.35), 0.66, 0.04, -0.36));
      this.accItems.accGlasses = this.createDynamicItem(
        'accGlasses',
        'acc',
        getItemName('accGlasses'),
        [{ obj: g, parent: 'head', pos: [0, 0.1, 0.66] }],
        { pos: [-6.8, 7.4, 2.2], rot: [0.3, -1.4, -0.35], lift: 1.4 }
      );
    }
    // 3. Backpack
    {
      const g = new THREE.Group();
      g.add(this.bx(1.7, 1.8, 0.62, this.std(0xff8c1a, 0.7), 0, 0, 0));
      g.add(this.bx(1.1, 0.85, 0.22, this.std(0xffcf3f, 0.7), 0, -0.3, -0.4));
      g.add(this.bx(0.55, 0.14, 0.2, this.std(0xe2231a, 0.6), 0, 0.96, 0));
      this.accItems.accBackpack = this.createDynamicItem(
        'accBackpack',
        'acc',
        getItemName('accBackpack'),
        [{ obj: g, parent: 'body', pos: [0, 3.05, -0.9] }],
        { pos: [6.9, 6.4, 2.4], rot: [0.3, 2.2, 0.3], lift: 1.6 }
      );
    }
    // 4. Wings
    {
      const g = new THREE.Group();
      const featherMat = this.std(0xf4f8ff, 0.35, 0.15, { emissive: new THREE.Color(0x21e6ff), emissiveIntensity: 0.35 });
      const makeWing = (sign: number) => {
        const w = new THREE.Group();
        w.position.set(sign * 0.5, 0.1, 0);
        w.rotation.y = -sign * 0.45;
        const f1 = this.bx(1.6, 0.5, 0.12, featherMat, sign * 0.85, 0.45, 0);
        f1.rotation.z = -sign * 0.55;
        const f2 = this.bx(1.9, 0.5, 0.12, featherMat, sign * 1.0, 0.05, 0);
        f2.rotation.z = -sign * 0.25;
        const f3 = this.bx(1.5, 0.5, 0.12, featherMat, sign * 0.85, -0.35, 0);
        f3.rotation.z = sign * 0.1;
        w.add(f1, f2, f3);
        return w;
      };
      const wl = makeWing(-1);
      const wr = makeWing(1);
      g.add(wl, wr);
      const item = this.createDynamicItem(
        'accWings',
        'acc',
        getItemName('accWings'),
        [{ obj: g, parent: 'body', pos: [0, 3.55, -0.72] }],
        { pos: [-7, 7, 2.4], rot: [0.3, -2.2, -0.3], lift: 1.6 },
        (outfit, it) => {
          it.meshes[0].pos.z = outfit.acc.includes('accBackpack') ? -1.42 : -0.72;
        }
      );
      item.flapL = wl;
      item.flapR = wr;
      this.accItems.accWings = item;
    }
    // 5. Mask
    {
      const g = new THREE.Group();
      const dark = this.std(0x232633, 0.5);
      g.add(this.bx(1.06, 0.55, 0.16, dark, 0, 0, 0));
      g.add(this.bx(0.08, 0.22, 1.25, dark, -0.56, 0.06, -0.6));
      g.add(this.bx(0.08, 0.22, 1.25, dark, 0.56, 0.06, -0.6));
      this.accItems.accMask = this.createDynamicItem(
        'accMask',
        'acc',
        getItemName('accMask'),
        [{ obj: g, parent: 'head', pos: [0, -0.32, 0.64] }],
        { pos: [6.6, 5.6, 2.6], rot: [0.4, 1.8, 0.5], lift: 1.3 }
      );
    }
    // 6. Crown (NEW)
    {
      const g = new THREE.Group();
      const gold = this.std(0xffcf3f, 0.22, 0.82);
      g.add(this.bx(1.12, 0.26, 1.12, gold, 0, 0, 0));
      [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44], [0, 0.48]].forEach(([px, pz]) => {
        g.add(this.bx(0.22, 0.4, 0.22, gold, px, 0.3, pz));
      });
      g.add(this.bx(0.18, 0.18, 0.12, this.std(0xff2d55, 0.2, 0.3, { emissive: new THREE.Color(0xff2d55), emissiveIntensity: 0.4 }), 0, 0.04, 0.56));
      this.accItems.accCrown = this.createDynamicItem(
        'accCrown',
        'acc',
        getItemName('accCrown'),
        [{ obj: g, parent: 'head', pos: [0, 1.0, 0] }],
        { pos: [0, 11.2, 2.0], rot: [0.2, 1.4, 0.2], lift: 1.4 },
        (outfit, it) => {
          it.meshes[0].pos.y = outfit.hair === 'hairSpiky' || outfit.hair === 'hairCurly' ? 1.28 : 1.02;
        }
      );
    }
    // 7. Gamer Headphones (NEW)
    {
      const g = new THREE.Group();
      const bodyM = this.std(0x18181b, 0.35, 0.3);
      const neonM = this.std(0x22d3ee, 0.25, 0.1, { emissive: new THREE.Color(0x22d3ee), emissiveIntensity: 0.7 });
      g.add(this.bx(1.54, 0.16, 0.24, bodyM, 0, 0.78, 0));
      g.add(this.bx(0.14, 0.8, 0.22, bodyM, -0.74, 0.4, 0));
      g.add(this.bx(0.14, 0.8, 0.22, bodyM, 0.74, 0.4, 0));
      g.add(this.bx(0.24, 0.58, 0.56, bodyM, -0.82, 0.02, 0));
      g.add(this.bx(0.24, 0.58, 0.56, bodyM, 0.82, 0.02, 0));
      g.add(this.bx(0.08, 0.38, 0.38, neonM, -0.94, 0.02, 0));
      g.add(this.bx(0.08, 0.38, 0.38, neonM, 0.94, 0.02, 0));
      this.accItems.accHeadphones = this.createDynamicItem(
        'accHeadphones',
        'acc',
        getItemName('accHeadphones'),
        [{ obj: g, parent: 'head', pos: [0, 0.04, 0] }],
        { pos: [-6.5, 8.2, 1.8], rot: [0.3, -1.1, 0.2], lift: 1.4 }
      );
    }
    // 8. Kawaii Bow (NEW)
    {
      const g = new THREE.Group();
      const bowM = this.std(0xff4fd8, 0.45, 0.12);
      const centerM = this.std(0xffcf3f, 0.35, 0.2);
      g.add(this.bx(0.28, 0.28, 0.24, centerM, 0, 0, 0));
      const lWing = this.bx(0.56, 0.42, 0.2, bowM, -0.38, 0.05, 0);
      lWing.rotation.z = 0.2;
      const rWing = this.bx(0.56, 0.42, 0.2, bowM, 0.38, 0.05, 0);
      rWing.rotation.z = -0.2;
      g.add(lWing, rWing);
      this.accItems.accBow = this.createDynamicItem(
        'accBow',
        'acc',
        getItemName('accBow'),
        [{ obj: g, parent: 'head', pos: [0, 0.96, 0.22], rot: [-0.2, 0, 0] }],
        { pos: [6.2, 9.2, 2.0], rot: [0.2, 0.9, -0.3], lift: 1.5 },
        (outfit, it) => {
          it.meshes[0].pos.y = outfit.hair === 'hairSpiky' || outfit.hair === 'hairCurly' ? 1.18 : 0.94;
        }
      );
    }
    // 9. Cozy Scarf (NEW)
    {
      const g = new THREE.Group();
      const scarfM = this.std(0xef4444, 0.85, 0.02);
      const stripeM = this.std(0xfde047, 0.75, 0.05);
      g.add(this.bx(2.22, 0.36, 1.24, scarfM, 0, 0, 0));
      g.add(this.bx(0.42, 0.95, 0.18, scarfM, 0.45, -0.52, 0.65));
      g.add(this.bx(0.44, 0.16, 0.2, stripeM, 0.45, -0.82, 0.65));
      this.accItems.accScarf = this.createDynamicItem(
        'accScarf',
        'acc',
        getItemName('accScarf'),
        [{ obj: g, parent: 'body', pos: [0, 4.02, 0] }],
        { pos: [-6.4, 5.2, 2.5], rot: [0.3, 1.2, 0.2], lift: 1.2 }
      );
    }
  }

  private rebuildOutfitMeshes(outfit: OutfitConfig) {
    // Dispose old dynamic slot meshes
    ['hair', 'top', 'bottom', 'shoeL', 'shoeR'].forEach((slot) => {
      this.disposeItem(this.activeSlots[slot]);
    });

    this.skinMat.color.set(outfit.skinColor);
    this.rebuildFaceTextures(outfit.skinColor);
    this.legMeshL.material =
      outfit.bottomStyle.cut === 'shorts' ||
      outfit.bottomStyle.cut === 'skirt_pleated' ||
      outfit.bottomStyle.cut === 'skirt_tutu'
        ? this.skinMat
        : this.basePantsMat;
    this.legMeshR.material = this.legMeshL.material;

    this.activeSlots.hair = this.buildHairMesh(outfit.hair, outfit.hairColor);
    this.activeSlots.top = this.buildTopMesh(outfit.top, outfit.topStyle);
    this.activeSlots.bottom = this.buildBottomMesh(outfit.bottom, outfit.bottomStyle);
    this.activeSlots.shoeL = this.buildShoeMesh(outfit.shoes, 'L', outfit.shoeColor, outfit.shoeAccent);
    this.activeSlots.shoeR = this.buildShoeMesh(outfit.shoes, 'R', outfit.shoeColor, outfit.shoeAccent);
  }

  private buildAllScenes() {
    const makeStuds = (parent: THREE.Group, color: number, cols: number, rows: number, spacing: number, skipCenter: boolean) => {
      const geo = new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12);
      const mat = this.std(color, 0.6);
      const list: Array<[number, number]> = [];
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const px = (i - (cols - 1) / 2) * spacing;
          const pz = (j - (rows - 1) / 2) * spacing;
          if (skipCenter && Math.abs(px) < 1.7 && Math.abs(pz) < 1.3) continue;
          list.push([px, pz]);
        }
      }
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      const mtx = new THREE.Matrix4();
      list.forEach((p, idx) => {
        mtx.makeTranslation(p[0], 0.05, p[1]);
        inst.setMatrixAt(idx, mtx);
      });
      inst.computeBoundingSphere();
      inst.receiveShadow = true;
      parent.add(inst);
    };

    // Scene 0: Neon Fashion Studio
    {
      const g = new THREE.Group();
      const bdTex = makeTexture(
        makeCanvas(512, 512, (x) => {
          const grad = x.createLinearGradient(0, 0, 0, 512);
          grad.addColorStop(0, '#ff4fd8');
          grad.addColorStop(0.45, '#6a2ff0');
          grad.addColorStop(1, '#00a2ff');
          x.fillStyle = grad;
          x.fillRect(0, 0, 512, 512);
          const rng = mulberry32(7);
          x.fillStyle = 'rgba(255,255,255,.8)';
          for (let i = 0; i < 70; i++) {
            const s = 1 + rng() * 3;
            x.fillRect(rng() * 512, rng() * 512, s, s);
          }
        })
      );
      const bd = new THREE.Mesh(new THREE.PlaneGeometry(54, 29), new THREE.MeshBasicMaterial({ map: bdTex, fog: false }));
      bd.position.set(0, 10.5, -12);
      g.add(bd);

      const runwayTex = makeTexture(
        makeCanvas(256, 256, (x) => {
          for (let gy = 0; gy < 8; gy++) {
            for (let gx = 0; gx < 8; gx++) {
              x.fillStyle = (gx + gy) % 2 ? '#8a3ff0' : '#ff4fd8';
              x.fillRect(gx * 32, gy * 32, 32, 32);
            }
          }
        }),
        true
      );
      const topMat = new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.55 });
      const sideMat = this.std(0x4a1d8a, 0.7);
      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, 5), [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      plat.position.y = -0.25;
      plat.receiveShadow = true;
      g.add(plat);
      makeStuds(g, 0xff4fd8, 8, 6, 0.92, true);

      const neonM = new THREE.MeshBasicMaterial({ color: 0x21e6ff });
      const neonP = new THREE.MeshBasicMaterial({ color: 0xff4fd8 });
      g.add(this.bx(7.3, 0.12, 0.12, neonP, 0, 0.03, 2.52));
      g.add(this.bx(7.3, 0.12, 0.12, neonM, 0, 0.03, -2.52));
      g.add(this.bx(12, 0.3, 0.3, this.std(0x1c1040, 0.8), 0, 10.4, -0.8));
      [-4, 0, 4].forEach((px) =>
        g.add(this.bx(0.7, 0.5, 0.7, this.std(0x12143a, 0.5, 0.1, { emissive: new THREE.Color(0xffcf3f), emissiveIntensity: 0.8 }), px, 10.0, -0.8))
      );
      g.visible = true;
      this.scene.add(g);
      this.sceneGroups.push(g);
    }

    // Scene 1: Robloxian City
    {
      const g = new THREE.Group();
      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, 5), this.std(0x4b974b, 0.8));
      plat.position.y = -0.25;
      plat.receiveShadow = true;
      g.add(plat);
      makeStuds(g, 0x5cb85c, 8, 6, 0.92, true);

      const buildings: Array<[number, number, number, number, number, string]> = [
        [-11, -13, 4, 9, 4, '#e2574b'],
        [-6.5, -15, 3.4, 12, 3.4, '#4b7de2'],
        [-2.5, -13.5, 3, 6.5, 3, '#e2a34b'],
        [2, -15, 3.6, 10.5, 3.6, '#7a4be2'],
        [6.5, -13, 3.2, 7.5, 3.2, '#3fae9c'],
        [11, -15, 4, 13, 4, '#d84b8f'],
        [-15.5, -16, 4.5, 14, 4.5, '#3b82f6'],
        [15.5, -16, 4.5, 11, 4.5, '#f97316'],
      ];
      buildings.forEach((b) => {
        const winTex = makeTexture(
          makeCanvas(128, 256, (x) => {
            x.fillStyle = b[5];
            x.fillRect(0, 0, 128, 256);
            const rng = mulberry32(b[5].charCodeAt(1) * 19);
            for (let gy = 0; gy < 10; gy++) {
              for (let gx = 0; gx < 4; gx++) {
                x.fillStyle = rng() < 0.45 ? '#ffe9a3' : 'rgba(10,14,40,0.5)';
                x.fillRect(10 + gx * 30, 12 + gy * 24, 18, 14);
              }
            }
          }),
          true
        );
        const m = new THREE.Mesh(new THREE.BoxGeometry(b[2], b[3], b[4]), new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.85 }));
        m.position.set(b[0], b[3] / 2 - 0.5, b[1]);
        g.add(m);
      });

      const cloudMat = this.std(0xffffff, 0.9, 0, { emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.35 });
      for (let i = 0; i < 5; i++) {
        const c = new THREE.Group();
        c.add(this.bx(2.6, 0.9, 1.1, cloudMat, 0, 0, 0));
        c.add(this.bx(1.5, 0.8, 1.0, cloudMat, -1.4, -0.15, 0.1));
        c.add(this.bx(1.7, 0.85, 1.0, cloudMat, 1.5, -0.1, -0.1));
        c.position.set(-14 + i * 6.5, 8.5 + (i % 3) * 1.6, -7 - (i % 2) * 4);
        c.userData.speed = 0.25 + (i % 3) * 0.12;
        g.add(c);
        this.clouds.push(c);
      }
      g.visible = false;
      this.scene.add(g);
      this.sceneGroups.push(g);
    }

    // Scene 2: Winter Obby
    {
      const g = new THREE.Group();
      const bdTex = makeTexture(
        makeCanvas(512, 512, (x) => {
          const grad = x.createLinearGradient(0, 0, 0, 512);
          grad.addColorStop(0, '#0e2a5e');
          grad.addColorStop(0.55, '#1e6fae');
          grad.addColorStop(1, '#7fd8ff');
          x.fillStyle = grad;
          x.fillRect(0, 0, 512, 512);
        })
      );
      const bd = new THREE.Mesh(new THREE.PlaneGeometry(54, 29), new THREE.MeshBasicMaterial({ map: bdTex, fog: false }));
      bd.position.set(0, 10.5, -12);
      g.add(bd);

      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, 5), this.std(0xbfe3ff, 0.25, 0.15));
      plat.position.y = -0.25;
      plat.receiveShadow = true;
      g.add(plat);

      const obs: Array<[number, number, number, number]> = [
        [-4.6, 1.1, -3, 0xff4757],
        [4.7, 1.8, -3.6, 0xffcf3f],
        [-6.4, 2.9, -5.5, 0x3ddc84],
        [6.5, 3.5, -6, 0x00a2ff],
        [0.5, 4.4, -8, 0xff4fd8],
      ];
      obs.forEach((o, i) => {
        const p = this.bx(2.2, 0.4, 2.2, this.std(o[3], 0.5, 0.05, { emissive: new THREE.Color(o[3]), emissiveIntensity: 0.15 }), o[0], o[1], o[2]);
        p.userData = { y0: o[1], phase: i * 1.3 };
        g.add(p);
        this.obbyPlatforms.push(p);
      });

      g.visible = false;
      this.scene.add(g);
      this.sceneGroups.push(g);
    }

    // Scene 3: Rainbow Kids Stage (NEW)
    {
      const g = new THREE.Group();
      const bdTex = makeTexture(
        makeCanvas(512, 512, (x) => {
          const grad = x.createLinearGradient(0, 0, 0, 512);
          grad.addColorStop(0, '#38bdf8');
          grad.addColorStop(0.5, '#a855f7');
          grad.addColorStop(1, '#f472b6');
          x.fillStyle = grad;
          x.fillRect(0, 0, 512, 512);
        })
      );
      const bd = new THREE.Mesh(new THREE.PlaneGeometry(54, 29), new THREE.MeshBasicMaterial({ map: bdTex, fog: false }));
      bd.position.set(0, 10.5, -12);
      g.add(bd);

      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 5.2), this.std(0xfde047, 0.45, 0.1));
      plat.position.y = -0.25;
      plat.receiveShadow = true;
      g.add(plat);
      makeStuds(g, 0xffffff, 8, 6, 0.94, true);

      const rainbowColors = [0xff4757, 0xff8c1a, 0xffcf3f, 0x3ddc84, 0x00a2ff, 0xa855f7];
      rainbowColors.forEach((col, i) => {
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(6.8 - i * 0.45, 0.22, 10, 48, Math.PI),
          this.std(col, 0.4, 0.1, { emissive: new THREE.Color(col), emissiveIntensity: 0.25 })
        );
        torus.position.set(0, 0.4, -7.2);
        g.add(torus);
        this.rainbowArcs.push(torus);
      });

      g.visible = false;
      this.scene.add(g);
      this.sceneGroups.push(g);
    }
  }

  private buildFloatingDecor() {
    const decorGroup = new THREE.Group();
    this.scene.add(decorGroup);
    const rng = mulberry32(1234);
    for (let i = 0; i < 10; i++) {
      const s = 0.35 + rng() * 0.35;
      const m = this.bx(
        s,
        s,
        s,
        this.std(PALETTE[i % PALETTE.length], 0.5, 0.05, {
          emissive: new THREE.Color(PALETTE[i % PALETTE.length]),
          emissiveIntensity: 0.12,
        })
      );
      m.castShadow = false;
      m.userData = {
        r: 4.4 + rng() * 3.2,
        speed: 0.1 + rng() * 0.18,
        phase: rng() * 6.28,
        y0: 1 + rng() * 6.2,
        rs: 0.4 + rng() * 0.8,
      };
      decorGroup.add(m);
      this.decorBlocks.push(m);
    }

    const coinTex = makeTexture(
      makeCanvas(128, 128, (x) => {
        x.fillStyle = '#ffcf3f';
        x.beginPath();
        x.arc(64, 64, 60, 0, 7);
        x.fill();
        x.strokeStyle = '#c8901a';
        x.lineWidth = 8;
        x.stroke();
        x.fillStyle = '#8a5f00';
        x.font = '900 52px Nunito, sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('R$', 64, 68);
      }),
      true
    );
    const capMat = new THREE.MeshStandardMaterial({ map: coinTex, roughness: 0.3, metalness: 0.5 });
    const sideMat = this.std(0xc8901a, 0.35, 0.5);
    [
      [-3.8, 5.9, -1.9],
      [3.8, 6.3, -2.1],
      [3.3, 1.3, -2.9],
    ].forEach((p, i) => {
      const wrap = new THREE.Group();
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 24), [sideMat, capMat, capMat]);
      c.rotation.x = Math.PI / 2;
      wrap.add(c);
      wrap.position.set(p[0], p[1], p[2]);
      wrap.userData = { phase: i * 2.1, y0: p[1] };
      decorGroup.add(wrap);
      this.coins.push(wrap);
    });
  }

  private getActiveItemsMap(): Record<string, DynamicItem> {
    return {
      ...this.activeSlots,
      ...this.accItems,
    };
  }

  private getTargetItemIds(outfit: OutfitConfig): string[] {
    return [
      outfit.hair,
      outfit.top,
      outfit.bottom,
      `${outfit.shoes}_L`,
      `${outfit.shoes}_R`,
      ...outfit.acc,
    ];
  }

  private buildCycleSchedule(cycle: number): OutfitConfig {
    const rng = mulberry32(this.sessionSeed + cycle * 7919);
    let outfit: OutfitConfig;
    if (cycle === 0 && this.userCustomizedCycle !== 0) {
      outfit = getDefaultOutfit();
    } else if (this.userCustomizedCycle === cycle) {
      outfit = JSON.parse(JSON.stringify(this.currentOutfit)) as OutfitConfig;
    } else {
      const hairItem = pick(rng, HAIR_ITEMS);
      const topItem = pick(rng, TOP_ITEMS);
      const botItem = pick(rng, BOTTOM_ITEMS);
      const shoeItem = pick(rng, SHOE_ITEMS);
      const accPool = ACC_ITEMS.map((a) => a.id);
      for (let i = accPool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [accPool[i], accPool[j]] = [accPool[j], accPool[i]];
      }
      const pat = pick(rng, TEXTURE_PATTERNS).id;
      const pCol = pick(rng, COLOR_SWATCHES);
      const sCol = pick(rng, COLOR_SWATCHES);
      outfit = {
        hair: hairItem.id,
        hairColor: pick(rng, HAIR_COLOR_SWATCHES),
        top: topItem.id,
        topStyle: {
          ...(topItem.defaultStyle!),
          pattern: rng() < 0.5 ? pat : topItem.defaultStyle!.pattern,
          primaryColor: rng() < 0.55 ? pCol : topItem.defaultStyle!.primaryColor,
          secondaryColor: rng() < 0.55 ? sCol : topItem.defaultStyle!.secondaryColor,
        },
        bottom: botItem.id,
        bottomStyle: { ...(botItem.defaultStyle!) },
        shoes: shoeItem.id,
        shoeColor: shoeItem.defaultColor ?? '#ffffff',
        shoeAccent: shoeItem.defaultAccent ?? '#ff4757',
        acc: accPool.slice(0, 1 + Math.floor(rng() * 3)),
        skinColor: '#f5cd30',
        faceExpr: 'auto',
        scene: cycle % SCENE_DEFS.length,
      };
    }

    const ids = this.getTargetItemIds(outfit);
    const win: Record<string, TimelineWin> = {};
    win[outfit.hair] = { fly: 6.2, dock: 8.0 };
    win[outfit.top] = { fly: 13.0, dock: 15.4 };
    win[outfit.bottom] = { fly: 23.0, dock: 25.4 };
    win[`${outfit.shoes}_L`] = { fly: 33.0, dock: 34.4 };
    win[`${outfit.shoes}_R`] = { fly: 35.4, dock: 36.8 };
    outfit.acc.forEach((a, i) => {
      const dock = outfit.acc.length === 1 ? 44.5 : 41.8 + i * (5.6 / (outfit.acc.length - 1));
      win[a] = { fly: dock - 1.5, dock };
    });
    const rev = ids.slice().reverse();
    rev.forEach((id, i) => {
      if (win[id]) win[id].exit = { start: 57.6 + i * 0.2, dur: 0.85 };
    });

    this.cycleOrder = ids;
    this.cycleWindows = win;
    return outfit;
  }

  private startCycle(n: number) {
    this.currentCycle = n;
    this.currentOutfit = this.buildCycleSchedule(n);
    this.rebuildOutfitMeshes(this.currentOutfit);
    Object.values(this.accItems).forEach((it) => {
      it.adhoc = null;
      this.setItemState(it, 'hidden');
    });
    this.requestScene(this.currentOutfit.scene);
    this.heldEnd = false;
    this.prevT = -1;
    this.onOutfitUpdate?.(JSON.parse(JSON.stringify(this.currentOutfit)));
    if (n > 0 && !this.recording) {
      this.onToast?.(`Look #${n + 1} — novo visual no ar!`, 'ok');
    }
  }

  applyOutfitUpdate(nextOutfit: OutfitConfig, animateNew = true) {
    const prevIds = this.getTargetItemIds(this.currentOutfit);
    this.userCustomizedCycle = this.currentCycle;
    const oldScene = this.currentOutfit.scene;
    this.currentOutfit = JSON.parse(JSON.stringify(nextOutfit));

    let t = this.masterT - this.currentCycle * 60;
    if (t >= 57.4) {
      this.masterT = this.currentCycle * 60 + 50;
      this.prevT = -1;
      this.seekSuppress = true;
      t = 50;
      this.heldEnd = false;
    }

    // Recompute windows for current outfit
    const ids = this.getTargetItemIds(this.currentOutfit);
    const win: Record<string, TimelineWin> = {};
    win[this.currentOutfit.hair] = { fly: 6.2, dock: 8.0 };
    win[this.currentOutfit.top] = { fly: 13.0, dock: 15.4 };
    win[this.currentOutfit.bottom] = { fly: 23.0, dock: 25.4 };
    win[`${this.currentOutfit.shoes}_L`] = { fly: 33.0, dock: 34.4 };
    win[`${this.currentOutfit.shoes}_R`] = { fly: 35.4, dock: 36.8 };
    this.currentOutfit.acc.forEach((a, i) => {
      const dock = this.currentOutfit.acc.length === 1 ? 44.5 : 41.8 + i * (5.6 / (this.currentOutfit.acc.length - 1));
      win[a] = { fly: dock - 1.5, dock };
    });
    ids
      .slice()
      .reverse()
      .forEach((id, i) => {
        if (win[id]) win[id].exit = { start: 57.6 + i * 0.2, dur: 0.85 };
      });
    this.cycleOrder = ids;
    this.cycleWindows = win;

    this.rebuildOutfitMeshes(this.currentOutfit);

    // Handle adhoc equip animations for changed slots if already past their timeline dock
    if (animateNew) {
      const changedHair = !prevIds.includes(this.currentOutfit.hair);
      const changedTop = !prevIds.includes(this.currentOutfit.top);
      const changedBottom = !prevIds.includes(this.currentOutfit.bottom);
      const changedShoes = !prevIds.includes(`${this.currentOutfit.shoes}_L`);
      if (changedHair && t >= win[this.currentOutfit.hair].dock) {
        this.activeSlots.hair.adhoc = { type: 'equip', start: this.wall, delay: 0.05, dur: 0.85 };
      }
      if (changedTop && t >= win[this.currentOutfit.top].dock) {
        this.activeSlots.top.adhoc = { type: 'equip', start: this.wall, delay: 0.05, dur: 0.85 };
      }
      if (changedBottom && t >= win[this.currentOutfit.bottom].dock) {
        this.activeSlots.bottom.adhoc = { type: 'equip', start: this.wall, delay: 0.05, dur: 0.85 };
      }
      if (changedShoes && t >= win[`${this.currentOutfit.shoes}_L`].dock) {
        this.activeSlots.shoeL.adhoc = { type: 'equip', start: this.wall, delay: 0.05, dur: 0.75 };
        this.activeSlots.shoeR.adhoc = { type: 'equip', start: this.wall, delay: 0.15, dur: 0.75 };
      }
      Object.values(this.accItems).forEach((accIt) => {
        const wasOn = prevIds.includes(accIt.id);
        const nowOn = ids.includes(accIt.id);
        if (!wasOn && nowOn && t >= (win[accIt.id]?.dock ?? 45)) {
          accIt.adhoc = { type: 'equip', start: this.wall, delay: 0.06, dur: 0.85 };
        } else if (wasOn && !nowOn && accIt.state === 'docked') {
          accIt.adhoc = { type: 'exit', start: this.wall, delay: 0, dur: 0.65 };
        }
      });
    }

    if (this.currentOutfit.scene !== oldScene) {
      this.requestScene(this.currentOutfit.scene);
    }

    this.dockPulseUntil = this.wall + 0.35;
    this.onOutfitUpdate?.(JSON.parse(JSON.stringify(this.currentOutfit)));
  }

  randomizeOutfit() {
    const rng = Math.random;
    const hair = HAIR_ITEMS[Math.floor(rng() * HAIR_ITEMS.length)];
    const top = TOP_ITEMS[Math.floor(rng() * TOP_ITEMS.length)];
    const bot = BOTTOM_ITEMS[Math.floor(rng() * BOTTOM_ITEMS.length)];
    const shoe = SHOE_ITEMS[Math.floor(rng() * SHOE_ITEMS.length)];
    const accPool = ACC_ITEMS.map((a) => a.id);
    for (let i = accPool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [accPool[i], accPool[j]] = [accPool[j], accPool[i]];
    }
    const patTop = TEXTURE_PATTERNS[Math.floor(rng() * TEXTURE_PATTERNS.length)].id;
    const patBot = TEXTURE_PATTERNS[Math.floor(rng() * TEXTURE_PATTERNS.length)].id;
    const next: OutfitConfig = {
      ...this.currentOutfit,
      hair: hair.id,
      hairColor: HAIR_COLOR_SWATCHES[Math.floor(rng() * HAIR_COLOR_SWATCHES.length)],
      top: top.id,
      topStyle: {
        ...(top.defaultStyle!),
        pattern: patTop,
        primaryColor: COLOR_SWATCHES[Math.floor(rng() * COLOR_SWATCHES.length)],
        secondaryColor: COLOR_SWATCHES[Math.floor(rng() * COLOR_SWATCHES.length)],
        decal: DECAL_TYPES[Math.floor(rng() * DECAL_TYPES.length)].id,
      },
      bottom: bot.id,
      bottomStyle: {
        ...(bot.defaultStyle!),
        pattern: rng() < 0.45 ? patBot : bot.defaultStyle!.pattern,
      },
      shoes: shoe.id,
      shoeColor: shoe.defaultColor ?? '#ffffff',
      shoeAccent: shoe.defaultAccent ?? '#ff4757',
      acc: accPool.slice(0, 1 + Math.floor(rng() * 3)),
    };
    this.applyOutfitUpdate(next, true);
    this.poseUntil = this.wall + 1.1;
    this.audio.sfxSparkle();
    this.onToast?.('Look aleatório montado!', 'ok');
  }

  setVideoFormat(fmt: VideoFormat) {
    if (this.format === fmt) return;
    this.format = fmt;
    this.width = fmt === 'youtube_kids' ? 1920 : 1080;
    this.height = fmt === 'youtube_kids' ? 1080 : 1920;
    this.outCanvas.width = this.width;
    this.outCanvas.height = this.height;
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.fov = fmt === 'youtube_kids' ? 37 : 40;
    this.camera.updateProjectionMatrix();
  }

  setPlaying(p: boolean) {
    if (this.recording && !p) return;
    this.playing = p;
    this.audio.setPlaying(p);
  }

  setAutoLoop(auto: boolean) {
    this.autoLoop = auto;
    if (auto && this.heldEnd) {
      this.heldEnd = false;
      this.setPlaying(true);
    }
  }

  jumpToScene(i: number) {
    this.masterT = this.currentCycle * 60 + SCENE_TIMESTAMPS[i] + 0.001;
    this.seekSuppress = true;
    this.prevT = -1;
    this.heldEnd = false;
  }

  seekLocal(t: number) {
    if (this.recording) return;
    this.masterT = this.currentCycle * 60 + clamp(t, 0, 59.99);
    this.seekSuppress = true;
    this.prevT = -1;
    this.heldEnd = false;
  }

  restartShow() {
    if (this.recording || this.converting) return;
    this.userCustomizedCycle = -1;
    this.heldEnd = false;
    this.speed = 1;
    this.masterT = 0;
    this.currentCycle = -1;
    this.prevT = -1;
    this.seekSuppress = true;
    this.userYawT = 0;
    this.userPitchT = 0;
    this.zoomOffT = 0;
    this.setPlaying(true);
    this.onToast?.('Show reiniciado do início!', 'ok');
  }

  orbitDelta(dx: number, dy: number) {
    this.userYawT += dx * 0.011;
    this.userPitchT = clamp(this.userPitchT + dy * 0.008, -1.1, 2.2);
  }

  zoomDelta(dy: number) {
    this.zoomOffT = clamp(this.zoomOffT + dy * 0.004, -3, 4.5);
  }

  resetCamera() {
    this.userYawT = 0;
    this.userPitchT = 0;
    this.zoomOffT = 0;
  }

  private requestScene(idx: number) {
    if (idx === this.sceneIdx && !this.sceneTrans) return;
    this.sceneTrans = { from: this.sceneIdx, to: idx, p: 0, swapped: false };
  }

  private updateSceneTrans(dt: number) {
    if (!this.sceneTrans) {
      this.scene.background = SCENE_COLORS_3D[this.sceneIdx].bg;
      this.scene.fog = new THREE.Fog(SCENE_COLORS_3D[this.sceneIdx].bg.clone(), 22, 48);
      this.groundMat.color.copy(SCENE_COLORS_3D[this.sceneIdx].ground);
      this.hemi.color.copy(SCENE_COLORS_3D[this.sceneIdx].hemi);
      return;
    }
    this.sceneTrans.p += dt / 0.55;
    const p = clamp(this.sceneTrans.p, 0, 1);
    const e = easeInOutCubic(p);
    if (p >= 0.5 && !this.sceneTrans.swapped) {
      this.sceneGroups[this.sceneTrans.from].visible = false;
      this.sceneGroups[this.sceneTrans.to].visible = true;
      this.sceneIdx = this.sceneTrans.to;
      this.sceneTrans.swapped = true;
    }
    const A = SCENE_COLORS_3D[this.sceneTrans.from];
    const B = SCENE_COLORS_3D[this.sceneTrans.to];
    const col = A.bg.clone().lerp(B.bg, e);
    this.scene.background = col;
    this.scene.fog = new THREE.Fog(col, 22, 48);
    this.groundMat.color.copy(A.ground).lerp(B.ground, e);
    this.hemi.color.copy(A.hemi).lerp(B.hemi, e);
    if (p >= 1) this.sceneTrans = null;
  }

  private itemToGroup(item: DynamicItem) {
    item.meshes.forEach((m) => {
      item.group.add(m.obj);
      m.obj.position.copy(m.flyPos);
      m.obj.rotation.copy(m.flyRot);
      m.obj.scale.setScalar(1);
    });
  }

  private itemToBody(item: DynamicItem) {
    if (item.adjust) item.adjust(this.currentOutfit, item);
    item.meshes.forEach((m) => {
      this.parents[m.parent].add(m.obj);
      m.obj.position.copy(m.pos);
      m.obj.rotation.copy(m.rot);
      m.obj.scale.setScalar(1);
    });
    item.group.visible = false;
  }

  private setItemState(item: DynamicItem, st: DynamicItem['state']) {
    if (item.state === st) return;
    item.state = st;
    if (st === 'hidden') {
      this.itemToGroup(item);
      item.group.visible = false;
    } else if (st === 'flying' || st === 'exiting') {
      this.itemToGroup(item);
      item.group.visible = true;
    } else if (st === 'docked') {
      this.itemToBody(item);
    }
  }

  private exitsEnabled() {
    if (this.recording) return this.recDur - this.recElapsed >= 2.6;
    return this.autoLoop;
  }

  private desiredState(item: DynamicItem, t: number): DynamicItem['state'] {
    if (!this.cycleOrder.includes(item.id)) return 'hidden';
    const w = this.cycleWindows[item.id];
    if (!w) return 'hidden';
    if (t < w.fly) return 'hidden';
    if (t < w.dock) return 'flying';
    if (this.exitsEnabled() && w.exit && t >= w.exit.start) {
      return t < w.exit.start + w.exit.dur ? 'exiting' : 'hidden';
    }
    return 'docked';
  }

  private updateFlight(item: DynamicItem, p: number, exiting: boolean) {
    this.bodyGroup.updateWorldMatrix(true, false);
    this.bodyGroup.getWorldPosition(this.tmpV);
    this.bodyGroup.getWorldQuaternion(this.tmpQ);
    const e = easeInOutCubic(clamp(p, 0, 1));
    if (!exiting) {
      item.group.position.lerpVectors(item.flyFrom.pos, this.tmpV, e);
      item.group.position.y += Math.sin(e * Math.PI) * item.flyFrom.lift;
      this.tmpQ2.setFromEuler(item.flyFrom.rot);
      item.group.quaternion.slerpQuaternions(this.tmpQ2, this.tmpQ, e);
      const s = p < 0.3 ? easeOutBack(p / 0.3) : 1;
      item.group.scale.setScalar(Math.max(0.001, s));
    } else {
      item.group.position.lerpVectors(this.tmpV, item.flyFrom.pos, e);
      item.group.position.y += Math.sin(e * Math.PI) * item.flyFrom.lift * 0.5;
      this.tmpQ2.setFromEuler(item.flyFrom.rot);
      item.group.quaternion.slerpQuaternions(this.tmpQ, this.tmpQ2, e);
      item.group.scale.setScalar(Math.max(0.001, 1 - easeInCubic(p)));
    }
  }

  private burstAt(x: number, y: number, z: number, count: number, colors: number[], speed: number) {
    for (let i = 0; i < count; i++) {
      const a = this.burstRng() * Math.PI * 2;
      const b = this.burstRng() * Math.PI - Math.PI / 2;
      const s = speed * (0.5 + this.burstRng() * 0.8);
      this.starSys.spawn(
        x,
        y,
        z,
        Math.cos(a) * Math.cos(b) * s,
        Math.sin(b) * s + speed * 0.5,
        Math.sin(a) * Math.cos(b) * s,
        0.7 + this.burstRng() * 0.5,
        colors[Math.floor(this.burstRng() * colors.length)]
      );
    }
  }

  private dockFX(item: DynamicItem) {
    const m = item.meshes[0];
    m.obj.getWorldPosition(this.tmpV);
    this.burstAt(this.tmpV.x, this.tmpV.y, this.tmpV.z, 24, [0xffcf3f, 0xffffff, 0x21e6ff, 0xff4fd8], 2.4);
    this.audio.sfxPop();
    this.audio.sfxSparkle();
    this.happyUntil = this.wall + 1.3;
    this.dockPulseUntil = this.wall + 0.4;
    if (item.slot === 'top' || item.slot === 'bottom' || item.slot === 'hair') this.poseUntil = this.wall + 0.9;
    if (item.slot === 'bottom' || item.slot === 'shoeL' || item.slot === 'shoeR') this.kickUntil = this.wall + 0.8;
    this.hudToast = { text: `✓ ${item.name}`, color: SLOT_COLORS[item.slot] || '#21e6ff', start: this.wall };
  }

  private updateItems(t: number) {
    const allItems = this.getActiveItemsMap();
    Object.values(allItems).forEach((item) => {
      if (item.adhoc) {
        const a = item.adhoc;
        const el = this.wall - a.start - a.delay;
        if (el < 0) {
          this.setItemState(item, a.type === 'equip' ? 'hidden' : 'docked');
          return;
        }
        if (el < a.dur) {
          this.setItemState(item, a.type === 'equip' ? 'flying' : 'exiting');
          this.updateFlight(item, el / a.dur, a.type === 'exit');
          return;
        }
        item.adhoc = null;
        if (a.type === 'equip') this.dockFX(item);
      }

      const st = this.desiredState(item, t);
      const w = this.cycleWindows[item.id];
      if (w) {
        const natural = this.playing && !this.seekSuppress && this.prevT >= 0 && t - this.prevT < 0.6 && t - this.prevT > 0;
        if (st === 'docked' && item.state !== 'docked' && natural && this.prevT < w.dock) this.dockFX(item);
        if (st === 'flying' && item.state === 'hidden' && natural && this.prevT < w.fly) this.audio.sfxSwoosh();
      }
      this.setItemState(item, st);
      if (st === 'flying' && w) {
        this.updateFlight(item, (t - w.fly) / (w.dock - w.fly), false);
      } else if (st === 'exiting' && w?.exit) {
        this.updateFlight(item, (t - w.exit.start) / w.exit.dur, true);
      } else if (st === 'docked' && w) {
        const pp = (t - w.dock) / 0.45;
        const s = pp >= 0 && pp < 1 ? 1 + 0.16 * Math.sin(pp * Math.PI) * (1 - pp) : 1;
        item.meshes.forEach((m) => m.obj.scale.setScalar(s));
      }
    });
  }

  private updateIdle(t: number, dt: number) {
    const es = elasticOut(clamp((t - 0.35) / 0.9, 0, 1));
    this.avatarRoot.scale.setScalar(Math.max(0.001, es));
    let sy = 0;
    if (t >= 49 && t < 53.5) sy = easeInOutCubic((t - 49) / 4.5) * Math.PI * 2;
    this.userYaw += (this.userYawT - this.userYaw) * (1 - Math.exp(-dt * 8));
    this.avatarRoot.rotation.y = sy + this.userYaw;

    let jy = 0;
    [54.6, 56.3].forEach((jt) => {
      const p = (t - jt) / 0.75;
      if (p > 0 && p < 1) jy = Math.max(jy, Math.sin(p * Math.PI) * 0.75);
      if (this.playing && this.prevT >= 0 && t - this.prevT < 0.6) {
        if (this.prevT < jt && t >= jt) this.audio.sfxJump();
        if (this.prevT < jt + 0.75 && t >= jt + 0.75) {
          this.audio.sfxLand();
          this.burstAt(-0.5, 0.15, 0.3, 8, [0xffffff, 0xbfe3ff], 1.2);
          this.burstAt(0.5, 0.15, 0.3, 8, [0xffffff, 0xbfe3ff], 1.2);
        }
      }
    });

    this.bodyGroup.position.y = Math.sin(this.wall * 2.1) * 0.05 + jy;
    this.bodyGroup.rotation.z = Math.sin(this.wall * 1.35) * 0.035;
    const dp = clamp((this.dockPulseUntil - this.wall) / 0.4, 0, 1);
    const dq = Math.sin(dp * Math.PI);
    this.bodyGroup.scale.set(1 + 0.04 * dq, 1 - 0.06 * dq, 1 + 0.04 * dq);

    this.headGroup.rotation.y = Math.sin(this.wall * 0.7) * 0.14;
    this.headGroup.rotation.z = Math.sin(this.wall * 1.15) * 0.05;
    this.headGroup.rotation.x = Math.sin(this.wall * 0.9) * 0.04;

    const pe = clamp((this.poseUntil - this.wall) / 0.9, 0, 1);
    const env = Math.sin(pe * Math.PI);
    this.armL.rotation.z = -0.07 - 2.1 * env;
    this.armR.rotation.z = 0.07 + 2.1 * env;
    this.armL.rotation.x = Math.sin(this.wall * 1.6) * 0.09;
    this.armR.rotation.x = Math.sin(this.wall * 1.6 + Math.PI) * 0.09;

    const ke = clamp((this.kickUntil - this.wall) / 0.8, 0, 1);
    const envK = Math.sin(ke * Math.PI);
    this.legL.rotation.x = Math.sin(this.wall * 1.7) * 0.04 + envK * Math.sin(this.wall * 10) * 0.25;
    this.legR.rotation.x = Math.sin(this.wall * 1.7 + Math.PI) * 0.04 - envK * Math.sin(this.wall * 10) * 0.25;

    if (this.wall > this.nextBlink) {
      this.blinkUntil = this.wall + 0.14;
      this.nextBlink = this.wall + 2.2 + Math.random() * 2.8;
    }

    let kind: string;
    if (this.currentOutfit.faceExpr !== 'auto') {
      kind = this.wall < this.blinkUntil ? 'blink' : this.currentOutfit.faceExpr;
    } else {
      kind = this.wall < this.happyUntil ? 'happy' : this.wall < this.blinkUntil ? 'blink' : 'smile';
    }
    if (kind !== this.faceKind && this.faceTextures[kind]) {
      this.faceKind = kind;
      this.faceMat.map = this.faceTextures[kind];
      this.faceMat.needsUpdate = true;
    }

    const wings = this.accItems.accWings;
    if (wings && wings.state === 'docked' && wings.flapL && wings.flapR) {
      wings.flapL.rotation.y = 0.45 + Math.sin(this.wall * 7) * 0.3;
      wings.flapR.rotation.y = -0.45 - Math.sin(this.wall * 7) * 0.3;
    }
    const hair = this.activeSlots.hair;
    if (hair && hair.state === 'docked' && hair.swayMesh) {
      hair.swayMesh.rotation.x = Math.sin(this.wall * 2) * 0.06;
    }
  }

  private updateCamera(t: number, dt: number) {
    const baseDist = this.format === 'youtube_kids' ? 10.6 : 11.8;
    const introDist = this.format === 'youtube_kids' ? 12.8 : 14.2;
    let distT = baseDist;
    if (t < 3) distT = lerp(introDist, baseDist, easeOutCubic(t / 3));

    this.zoomOff += (this.zoomOffT - this.zoomOff) * (1 - Math.exp(-dt * 8));
    this.userPitch += (this.userPitchT - this.userPitch) * (1 - Math.exp(-dt * 8));
    distT = clamp(distT + this.zoomOff, 7.6, 16.5);
    const yT = (this.format === 'youtube_kids' ? 3.15 : 3.3) + this.userPitch;
    this.camDist += (distT - this.camDist) * (1 - Math.exp(-dt * 5));
    this.camY += (yT - this.camY) * (1 - Math.exp(-dt * 5));
    this.camera.position.set(Math.sin(this.wall * 0.3) * 0.12, this.camY, this.camDist);
    this.camera.lookAt(0, 2.9, 0);
  }

  private updateDecor(dt: number) {
    this.decorBlocks.forEach((m) => {
      const u = m.userData;
      const a = this.wall * u.speed + u.phase;
      m.position.set(Math.cos(a) * u.r, u.y0 + Math.sin(this.wall * 0.8 + u.phase) * 0.5, -2.6 + Math.sin(a) * 1.6);
      m.rotation.x += dt * u.rs;
      m.rotation.y += dt * u.rs * 1.3;
    });
    this.coins.forEach((c) => {
      c.rotation.y = this.wall * 1.5 + c.userData.phase;
      c.position.y = c.userData.y0 + Math.sin(this.wall * 1.3 + c.userData.phase) * 0.25;
    });
    this.clouds.forEach((c) => {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 19) c.position.x = -19;
    });
    this.obbyPlatforms.forEach((p) => {
      p.position.y = p.userData.y0 + Math.sin(this.wall * 1.2 + p.userData.phase) * 0.15;
    });
  }

  private updateParticles(dt: number, tLocal: number) {
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 0.32;
      const side = this.burstRng() < 0.5 ? -1 : 1;
      this.starSys.spawn(
        side * (2.6 + this.burstRng() * 3),
        0.5 + this.burstRng() * 7,
        -3 + this.burstRng() * 3.4,
        (this.burstRng() - 0.5) * 0.2,
        0.35 + this.burstRng() * 0.3,
        0,
        2.4,
        PALETTE[Math.floor(this.burstRng() * PALETTE.length)]
      );
    }
    if (tLocal >= 48 && tLocal < 57.4) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = 0.2;
        const side = this.burstRng() < 0.5 ? -1 : 1;
        this.heartSys.spawn(
          side * (0.8 + this.burstRng() * 2.4),
          0.2,
          0.8 + this.burstRng(),
          (this.burstRng() - 0.5) * 0.5,
          1.4 + this.burstRng() * 0.9,
          0,
          2.2,
          this.burstRng() < 0.5 ? 0xff5f9e : 0xff4757
        );
      }
    }
    this.starSys.update(dt, 1.6, 0.7);
    this.heartSys.update(dt, -0.15, 0.4);
    if (this.sceneIdx === 2) {
      for (let i = 0; i < this.snowSys.n; i++) {
        if (this.snowSys.life[i] <= 0) {
          this.snowSys.spawn(
            -9 + this.burstRng() * 18,
            8 + this.burstRng() * 5,
            -7 + this.burstRng() * 10,
            (this.burstRng() - 0.5) * 0.4,
            -(0.55 + this.burstRng() * 0.7),
            0,
            9,
            0xffffff
          );
        }
      }
    }
    this.snowSys.update(dt, 0, 0);
  }

  findScene(t: number) {
    for (let i = SCENE_TIMESTAMPS.length - 2; i >= 0; i--) {
      if (t >= SCENE_TIMESTAMPS[i]) return i;
    }
    return 0;
  }

  private drawHUD(t: number) {
    const ctx = this.outCtx;
    const W = this.width;
    const H = this.height;
    const isKids = this.format === 'youtube_kids';

    ctx.save();
    ctx.textBaseline = 'middle';

    const rr = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    const pillText = (text: string, cx: number, cy: number, font: string, color: string, bg: string, border: string | null, padX: number, h: number) => {
      ctx.font = font;
      const w = ctx.measureText(text).width + padX * 2;
      rr(cx - w / 2, cy - h / 2, w, h, h / 2);
      ctx.fillStyle = bg;
      ctx.fill();
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = isKids ? 4 : 5;
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(text, cx, cy + 2);
    };

    const sIdx = this.findScene(t);
    const edge = Math.min(t - SCENE_TIMESTAMPS[sIdx], SCENE_TIMESTAMPS[sIdx + 1] - t);
    const chipA = clamp(edge / 0.35, 0, 1) * 0.95;

    if (chipA > 0.01) {
      ctx.globalAlpha = chipA;
      if (isKids) {
        pillText(
          `CENA ${sIdx + 1} · ${SCENE_SHOW_NAMES[sIdx]}`,
          310,
          72,
          '400 28px Bungee, sans-serif',
          '#ffffff',
          'rgba(10,12,40,0.78)',
          SCENE_SHOW_COLORS[sIdx],
          28,
          60
        );
      } else {
        pillText(
          `CENA ${sIdx + 1} · ${SCENE_SHOW_NAMES[sIdx]}`,
          540,
          118,
          '400 38px Bungee, sans-serif',
          '#ffffff',
          'rgba(10,12,40,0.74)',
          SCENE_SHOW_COLORS[sIdx],
          38,
          82
        );
      }
    }
    ctx.globalAlpha = 1;

    // Look badge
    if (this.currentCycle > 0 || this.userCustomizedCycle === this.currentCycle) {
      ctx.globalAlpha = 0.94;
      if (isKids) {
        pillText(`LOOK #${this.currentCycle + 1}`, W - 180, 72, '400 26px Bungee, sans-serif', '#fff', 'rgba(236,72,153,0.9)', null, 24, 54);
      } else {
        pillText(`LOOK #${this.currentCycle + 1}`, 176, 224, '400 30px Bungee, sans-serif', '#fff', 'rgba(236,72,153,0.9)', null, 24, 58);
      }
      ctx.globalAlpha = 1;
    }

    // Intro banner
    if (t < 4.8) {
      const a = Math.min(clamp((t - 0.3) / 0.7, 0, 1), clamp((4.8 - t) / 0.4, 0, 1));
      if (a > 0) {
        const pop = easeOutBack(clamp((t - 0.3) / 0.8, 0, 1));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(W / 2, isKids ? 175 : 220);
        ctx.scale(pop * (isKids ? 0.82 : 1), pop * (isKids ? 0.82 : 1));
        ctx.textAlign = 'center';
        ctx.font = '400 84px Bungee, sans-serif';
        ctx.lineWidth = 18;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#12143a';
        ctx.strokeText('VISTA-SE E', 0, -64);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('VISTA-SE E', 0, -64);
        ctx.font = '400 104px Bungee, sans-serif';
        ctx.strokeText('IMPRESSIONE!', 8, 80);
        const g = ctx.createLinearGradient(-440, 0, 440, 0);
        g.addColorStop(0, '#ffcf3f');
        g.addColorStop(0.5, '#ff8c1a');
        g.addColorStop(1, '#ff4fd8');
        ctx.fillStyle = g;
        ctx.fillText('IMPRESSIONE!', 0, 78);
        ctx.restore();
      }
    }

    // Item toast
    if (this.hudToast) {
      const age = this.wall - this.hudToast.start;
      if (age < 1.9) {
        const a = Math.min(clamp(age / 0.2, 0, 1), clamp((1.9 - age) / 0.3, 0, 1));
        ctx.globalAlpha = a;
        if (isKids) {
          pillText(this.hudToast.text, W / 2, H - 155, '900 32px Nunito, sans-serif', '#ffffff', 'rgba(12,14,44,0.88)', this.hudToast.color, 32, 68);
        } else {
          pillText(this.hudToast.text, 540, 1690, '900 42px Nunito, sans-serif', '#ffffff', 'rgba(12,14,44,0.88)', this.hudToast.color, 38, 84);
        }
        ctx.globalAlpha = 1;
      }
    }

    // Grand Finale overlay
    if (t >= 48) {
      const a = Math.min(clamp((t - 48) / 0.6, 0, 1), this.exitsEnabled() ? clamp((57.7 - t) / 0.4, 0, 1) : 1);
      if (a > 0) {
        ctx.save();
        ctx.globalAlpha = a;
        const pop = easeOutBack(clamp((t - 48.1) / 0.6, 0, 1));
        ctx.save();
        ctx.translate(W / 2, isKids ? 115 : 155);
        ctx.scale(pop * (isKids ? 0.78 : 1), pop * (isKids ? 0.78 : 1));
        ctx.textAlign = 'center';
        ctx.font = '400 88px Bungee, sans-serif';
        ctx.lineWidth = 18;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#12143a';
        ctx.strokeText('LOOK COMPLETO!', 0, 0);
        const bg2 = ctx.createLinearGradient(-420, 0, 420, 0);
        bg2.addColorStop(0, '#ffcf3f');
        bg2.addColorStop(0.5, '#ff4fd8');
        bg2.addColorStop(1, '#21e6ff');
        ctx.fillStyle = bg2;
        ctx.fillText('LOOK COMPLETO!', 0, 0);
        ctx.restore();

        // Outfit summary chips at bottom or side
        const chipA = clamp((t - 49.4) / 0.5, 0, 1);
        if (chipA > 0) {
          ctx.globalAlpha = a * chipA;
          const names: Array<[string, string]> = [
            [getItemShortName(this.currentOutfit.hair), '#ff4fd8'],
            [getItemShortName(this.currentOutfit.top), '#ffcf3f'],
            [getItemShortName(this.currentOutfit.bottom), '#3ddc84'],
            [getItemShortName(this.currentOutfit.shoes), '#ff8c1a'],
            ...this.currentOutfit.acc.map((x): [string, string] => [getItemShortName(x), '#21e6ff']),
          ];

          if (isKids) {
            // Left side stacked showcase cards for 1920x1080 YouTube Kids!
            ctx.font = '900 24px Nunito, sans-serif';
            names.slice(0, 6).forEach(([label, col], idx) => {
              const y = 240 + idx * 72;
              const x = 64;
              const w = Math.max(230, ctx.measureText(label).width + 64);
              rr(x, y, w, 54, 27);
              ctx.fillStyle = 'rgba(14,16,48,0.88)';
              ctx.fill();
              ctx.strokeStyle = col;
              ctx.lineWidth = 3.5;
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(x + 26, y + 27, 7, 0, Math.PI * 2);
              ctx.fillStyle = col;
              ctx.fill();
              ctx.fillStyle = '#fff';
              ctx.textAlign = 'left';
              ctx.fillText(label, x + 44, y + 29);
            });
          } else {
            ctx.font = '900 28px Nunito, sans-serif';
            const rows: Array<Array<[string, string, number]>> = [];
            let row: Array<[string, string, number]> = [];
            let rw = 0;
            names.forEach(([label, col]) => {
              const w = ctx.measureText(label).width + 56;
              if (rw + w > 960 && row.length) {
                rows.push(row);
                row = [];
                rw = 0;
              }
              row.push([label, col, w]);
              rw += w + 14;
            });
            if (row.length) rows.push(row);
            rows.forEach((r2, ri) => {
              const total = r2.reduce((s, c) => s + c[2], 0) + (r2.length - 1) * 14;
              let x = 540 - total / 2;
              const y = 1630 + ri * 64;
              r2.forEach(([label, col, w]) => {
                rr(x, y - 28, w, 56, 28);
                ctx.fillStyle = 'rgba(14,16,48,0.88)';
                ctx.fill();
                ctx.strokeStyle = col;
                ctx.lineWidth = 4;
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(x + 28, y, 8, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.textAlign = 'left';
                ctx.fillText(label, x + 46, y + 2);
                x += w + 14;
              });
            });
          }
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }

    // Progress bar (adapted to both 1920x1080 and 1080x1920)
    const px = isKids ? 80 : 60;
    const py = isKids ? H - 64 : H - 94;
    const pw = W - px * 2;
    const ph = isKids ? 16 : 22;

    ctx.textAlign = 'left';
    ctx.font = isKids ? '400 22px Bungee, sans-serif' : '400 26px Bungee, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText(`CENA ${sIdx + 1}/7 · ${isKids ? 'YOUTUBE KIDS 16:9' : 'SHORTS 9:16'}`, px, py - 24);
    ctx.textAlign = 'right';
    ctx.font = isKids ? '800 24px Nunito, sans-serif' : '800 30px Nunito, sans-serif';
    ctx.fillText(`${fmtTime(t)} / 1:00`, px + pw, py - 24);

    const segW: number[] = [];
    for (let i = 0; i < 7; i++) {
      segW.push(((SCENE_TIMESTAMPS[i + 1] - SCENE_TIMESTAMPS[i]) / 60) * (pw - 6 * 6));
    }
    const drawSegs = (alpha: number) => {
      let x = px;
      for (let i = 0; i < 7; i++) {
        ctx.globalAlpha = alpha;
        rr(x, py, segW[i], ph, ph / 2);
        ctx.fillStyle = SCENE_SHOW_COLORS[i];
        ctx.fill();
        x += segW[i] + 6;
      }
    };
    drawSegs(0.28);
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py - 4, pw * clamp(t / 60, 0, 1), ph + 8);
    ctx.clip();
    drawSegs(1);
    ctx.restore();
    ctx.globalAlpha = 1;

    if (this.sceneTrans) {
      const fa = Math.sin(clamp(this.sceneTrans.p, 0, 1) * Math.PI) * 0.85;
      ctx.globalAlpha = fa;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  captureAvatarSnapshot(options: {
    angle: 'front' | 'three_quarter' | 'closeup';
    transparentBg: boolean;
    basicNoobMode?: boolean;
  }): string {
    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevCamPos = this.camera.position.clone();
    const prevYaw = this.avatarRoot.rotation.y;
    const prevScale = this.avatarRoot.scale.clone();
    const prevSceneVis = this.sceneGroups.map((g) => g.visible);
    const prevGroundVis = this.scene.children.map((c) => c.visible);

    // Ensure all active outfit items are temporarily docked for snapshot
    const prevStates: Array<{ item: DynamicItem; state: DynamicItem['state'] }> = [];
    const allItems = this.getActiveItemsMap();
    const targetIds = options.basicNoobMode ? [] : this.getTargetItemIds(this.currentOutfit);

    Object.values(allItems).forEach((item) => {
      prevStates.push({ item, state: item.state });
      if (targetIds.includes(item.id)) {
        this.setItemState(item, 'docked');
      } else {
        this.setItemState(item, 'hidden');
      }
    });

    if (options.basicNoobMode) {
      this.legMeshL.material = this.basePantsMat;
      this.legMeshR.material = this.basePantsMat;
    }

    if (options.transparentBg) {
      this.scene.background = null;
      this.scene.fog = null;
      this.sceneGroups.forEach((g) => (g.visible = false));
      this.scene.children.forEach((c) => {
        if (c !== this.avatarRoot && !(c as THREE.Light).isLight) c.visible = false;
      });
      this.renderer.setClearColor(0x000000, 0);
    }

    this.avatarRoot.scale.setScalar(1);
    if (options.angle === 'front') {
      this.avatarRoot.rotation.y = 0;
      this.camera.position.set(0, 3.1, this.format === 'youtube_kids' ? 8.2 : 9.8);
      this.camera.lookAt(0, 2.85, 0);
    } else if (options.angle === 'three_quarter') {
      this.avatarRoot.rotation.y = 0.48;
      this.camera.position.set(0, 3.25, this.format === 'youtube_kids' ? 8.0 : 9.6);
      this.camera.lookAt(0, 2.85, 0);
    } else {
      this.avatarRoot.rotation.y = 0.26;
      this.camera.position.set(0, 4.15, this.format === 'youtube_kids' ? 5.6 : 6.8);
      this.camera.lookAt(0, 3.85, 0);
    }

    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');

    // Restore exact scene state
    this.scene.background = prevBg;
    this.scene.fog = prevFog;
    this.camera.position.copy(prevCamPos);
    this.avatarRoot.rotation.y = prevYaw;
    this.avatarRoot.scale.copy(prevScale);
    this.scene.children.forEach((c, i) => {
      c.visible = prevGroundVis[i];
    });
    this.sceneGroups.forEach((g, i) => {
      g.visible = prevSceneVis[i];
    });
    prevStates.forEach(({ item, state }) => this.setItemState(item, state));
    if (options.basicNoobMode) {
      const isShort =
        this.currentOutfit.bottomStyle.cut === 'shorts' ||
        this.currentOutfit.bottomStyle.cut === 'skirt_pleated' ||
        this.currentOutfit.bottomStyle.cut === 'skirt_tutu';
      this.legMeshL.material = isShort ? this.skinMat : this.basePantsMat;
      this.legMeshR.material = this.legMeshL.material;
    }
    this.renderer.setClearColor(0x000000, 1);

    return dataUrl;
  }

  private frame = (now: number) => {
    this.rafId = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.lastNow) / 1000);
    this.lastNow = now;
    this.wall = now / 1000;

    if (this.playing) {
      this.masterT += dt * this.speed;
      if (this.recording) {
        this.recElapsed += dt;
        this.masterT = Math.min(this.masterT, this.recDur * this.speed - 0.0001);
        if (this.recElapsed >= this.recDur) this.finishRecording();
      } else if (!this.autoLoop && !this.heldEnd) {
        const lt = this.masterT - this.currentCycle * 60;
        if (lt >= 57.5) {
          this.masterT = this.currentCycle * 60 + 57.5;
          this.heldEnd = true;
          this.setPlaying(false);
        }
      }
    }

    const cyc = Math.floor(this.masterT / 60);
    if (cyc !== this.currentCycle) this.startCycle(cyc);
    const t = this.masterT - this.currentCycle * 60;

    this.updateItems(t);
    this.updateIdle(t, dt);
    this.updateCamera(t, dt);
    this.updateDecor(dt);
    this.updateParticles(dt, t);
    this.updateSceneTrans(dt);

    this.renderer.render(this.scene, this.camera);
    this.outCtx.clearRect(0, 0, this.width, this.height);
    this.outCtx.drawImage(this.renderer.domElement, 0, 0, this.width, this.height);
    this.drawHUD(t);

    this.seekSuppress = false;
    this.prevT = t;

    if (now - this.lastStateEmit > 90) {
      this.lastStateEmit = now;
      this.emitState(t);
    }
  };

  private emitState(t?: number) {
    const localT = t ?? this.masterT - Math.max(0, this.currentCycle) * 60;
    this.onStateUpdate?.({
      playing: this.playing,
      autoLoop: this.autoLoop,
      localTime: localT,
      sceneIndex: this.findScene(localT),
      cycle: Math.max(0, this.currentCycle),
      recording: this.recording,
      recElapsed: this.recElapsed,
      recDuration: this.recDur,
      exportPhase: this.exportPhase,
      exportMessage: this.exportMessage,
      exportProgress: this.exportProgress,
      downloadUrl: this.lastDownloadURL,
      downloadName: this.lastDownloadName,
    });
  }

  /* ============================== VIDEO RECORDING & MP4 EXPORT ============================== */
  private pickMime() {
    const cands = [
      'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    for (const c of cands) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c)) return c;
    }
    return '';
  }

  async startExport(durationSec: number, fps: number, includeAudio: boolean) {
    if (this.recording || this.converting) return;
    if (!window.MediaRecorder || !this.outCanvas.captureStream) {
      this.onToast?.('Este navegador não suporta gravação de canvas (MediaRecorder).', 'err');
      return;
    }
    this.audio.unlock();
    if (this.audio.ctx && this.audio.ctx.state === 'suspended') {
      try {
        await this.audio.ctx.resume();
      } catch {
        // ignore
      }
    }

    this.exportCanceled = false;
    this.recDur = durationSec;
    this.recFps = fps;
    this.speed = durationSec < 60 ? 60 / durationSec : 1;
    this.masterT = 0;
    this.currentCycle = -1;
    this.heldEnd = false;
    this.prevT = -1;
    this.userYawT = 0;
    this.userPitchT = 0;
    this.zoomOffT = 0;
    this.setPlaying(true);
    if (this.audio.recGain) this.audio.recGain.gain.value = includeAudio ? 1 : 0;

    this.recording = true;
    this.recElapsed = 0;
    this.exportPhase = 'GRAVANDO';
    this.exportMessage = `Capturando ${this.width}×${this.height} @ ${fps} fps (${this.format === 'youtube_kids' ? 'YouTube Kids 16:9' : 'Shorts 9:16'})`;
    this.exportProgress = 0;
    this.emitState();

    await new Promise<void>((res) => requestAnimationFrame(() => requestAnimationFrame(() => res())));
    if (this.exportCanceled) return;

    let stream: MediaStream;
    try {
      stream = this.outCanvas.captureStream(fps);
    } catch {
      this.abortExport('Falha ao iniciar a captura do canvas.');
      return;
    }

    if (includeAudio && this.audio.dest) {
      this.audio.dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    }

    this.recMime = this.pickMime();
    const bitrate = durationSec <= 60 ? 12000000 : 8000000;
    const opts: MediaRecorderOptions = { videoBitsPerSecond: bitrate, audioBitsPerSecond: 128000 };
    if (this.recMime) opts.mimeType = this.recMime;

    this.chunks = [];
    try {
      this.recorder = new MediaRecorder(stream, opts);
    } catch {
      try {
        this.recorder = new MediaRecorder(stream);
      } catch {
        this.abortExport('MediaRecorder indisponível neste navegador.');
        return;
      }
    }
    this.recMime = this.recorder.mimeType || this.recMime || 'video/webm';
    this.recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.onstop = () => this.handleRecordingDone();
    this.recorder.onerror = () => this.abortExport('Erro durante a gravação do vídeo.');
    this.recorder.start(1000);
  }

  private finishRecording() {
    if (!this.recording) return;
    this.recording = false;
    this.speed = 1;
    this.exportPhase = 'PROCESSANDO';
    this.exportMessage = 'Finalizando arquivo de vídeo…';
    this.emitState();
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        this.handleRecordingDone();
      }
    } else {
      this.handleRecordingDone();
    }
  }

  private handleRecordingDone() {
    if (this.audio.recGain) this.audio.recGain.gain.value = 1;
    const blob = new Blob(this.chunks, { type: (this.recMime || 'video/webm').split(';')[0] });
    this.chunks = [];
    if (this.exportCanceled) {
      this.exportPhase = '';
      this.emitState();
      return;
    }
    if (blob.size === 0) {
      this.abortExport('Nenhum frame foi capturado. Tente novamente.');
      return;
    }
    const ext = this.recMime.includes('mp4') ? 'mp4' : 'webm';
    this.exportDone(blob, ext);
  }

  private exportDone(blob: Blob, ext: string) {
    if (this.lastDownloadURL) URL.revokeObjectURL(this.lastDownloadURL);
    this.lastDownloadURL = URL.createObjectURL(blob);
    const prefix = this.format === 'youtube_kids' ? 'youtube-kids-1920x1080' : 'youtube-shorts-1080x1920';
    const fname = `${prefix}-${this.recDur}s.${ext}`;
    this.lastDownloadName = fname;
    const a = document.createElement('a');
    a.href = this.lastDownloadURL;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();

    const mb = (blob.size / 1048576).toFixed(1);
    this.exportPhase = 'PRONTO';
    this.exportMessage = `${fname} (${mb} MB) salvo com sucesso!`;
    this.exportProgress = 1;
    this.audio.sfxFanfare();
    this.onToast?.(`Vídeo ${ext.toUpperCase()} exportado (${mb} MB)!`, 'ok');
    this.emitState();
  }

  cancelExport() {
    this.exportCanceled = true;
    this.recording = false;
    this.converting = false;
    this.speed = 1;
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // ignore
      }
    }
    if (this.audio.recGain) this.audio.recGain.gain.value = 1;
    this.exportPhase = '';
    this.exportMessage = '';
    this.emitState();
    this.onToast?.('Exportação cancelada.', 'warn');
  }

  clearExportBanner() {
    this.exportPhase = '';
    this.exportMessage = '';
    this.emitState();
  }

  private abortExport(msg: string) {
    this.exportCanceled = true;
    this.recording = false;
    this.converting = false;
    this.speed = 1;
    if (this.audio.recGain) this.audio.recGain.gain.value = 1;
    this.exportPhase = '';
    this.emitState();
    this.onToast?.(msg, 'err');
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.audio.dispose();
    this.starSys.dispose();
    this.heartSys.dispose();
    this.snowSys.dispose();
    this.pmremEnv?.dispose();
    Object.values(this.faceTextures).forEach((t) => t.dispose());
    Object.values(this.activeSlots).forEach((it) => this.disposeItem(it));
    Object.values(this.accItems).forEach((it) => this.disposeItem(it));
    this.renderer.dispose();
  }
}
