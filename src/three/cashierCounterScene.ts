import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PRACTICE_CURRENCY_TOKENS,
  formatRupees,
  sumDenomTray,
  type CashierCustomerOrder,
  type DenomToken,
  type DenomTrayMap,
} from '../types/mall';
import { createZeroPose, type BodyType, type FaceExpression, type HairStyle } from '../types/rig';
import { DEFAULT_OUTFITS } from './robloxClothing';
import { RobloxCharacterRig } from './robloxRig';
import { evaluateAnimationFrame } from './animations';
import {
  playBagRustle,
  playCashDrawerClose,
  playCashDrawerOpen,
  playCoinClink,
  playItemDrop,
  playNotePick,
  playReceiptPrint,
  playScannerBeep,
  playUpiSoundbox,
} from './cashierAudio';

export type CashierCameraPreset = 'counter' | 'drawer' | 'scanner';

export interface CashierSceneCallbacks {
  onScanItem: (itemId: string) => void;
  onCollectCash: () => void;
  onPickDenom: (tokenId: string) => void;
  onReturnDenom: (tokenId: string) => void;
  onToggleDrawer: () => void;
  onHoverHint: (hint: string | null) => void;
}

interface BeltProductEntity {
  itemId: string;
  nameEn: string;
  emoji: string;
  unitPrice: number;
  qty: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  state: 'belt' | 'scanning' | 'bagged';
  animT: number;
  startPos: THREE.Vector3;
  bagSlotPos: THREE.Vector3;
  beltTargetX: number;
  beltTargetZ: number;
  dropDelay: number;
  dropped: boolean;
}

interface DrawerSlotEntity {
  token: DenomToken;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  highlightMat: THREE.MeshStandardMaterial;
  stackGroup: THREE.Group;
  blockedCard: THREE.Mesh;
  slotWorldPos: THREE.Vector3;
}

interface FlyingCurrencyEntity {
  mesh: THREE.Object3D;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  t: number;
  duration: number;
  removeOnFinish: boolean;
}

const CUSTOMER_LOOKS: Array<{
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfitIdx: number;
}> = [
  { bodyType: 'girl', skinColor: '#f3cfb3', hairStyle: 'longWavy', hairColor: '#1f1a18', outfitIdx: 7 },
  { bodyType: 'boy', skinColor: '#e0ac84', hairStyle: 'messyAnime', hairColor: '#18181b', outfitIdx: 0 },
  { bodyType: 'girl', skinColor: '#f6d7bd', hairStyle: 'twinTails', hairColor: '#5c2d16', outfitIdx: 8 },
  { bodyType: 'boy', skinColor: '#d19972', hairStyle: 'spiky', hairColor: '#27272a', outfitIdx: 3 },
  { bodyType: 'girl', skinColor: '#ecc19f', hairStyle: 'sleekBob', hairColor: '#291d18', outfitIdx: 9 },
  { bodyType: 'boy', skinColor: '#cfa17c', hairStyle: 'fade', hairColor: '#1f1a18', outfitIdx: 2 },
];

const CAMERA_PRESETS: Record<
  CashierCameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3; fov: number }
> = {
  counter: {
    pos: new THREE.Vector3(0.05, 1.56, 1.48),
    target: new THREE.Vector3(0.0, 1.05, -0.34),
    fov: 54,
  },
  drawer: {
    pos: new THREE.Vector3(0.04, 1.88, 1.32),
    target: new THREE.Vector3(0.04, 0.9, 0.52),
    fov: 50,
  },
  scanner: {
    pos: new THREE.Vector3(-0.22, 1.52, 1.28),
    target: new THREE.Vector3(-0.26, 0.98, -0.16),
    fov: 50,
  },
};

const SCANNER_WINDOW_X = -0.02;
const SCANNER_WINDOW_Z = -0.02;

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * First-Person 3D Interactive Mall Cashier Counter Simulator.
 * Features articulated first-person 3D cashier hands, true drag-over-laser scanning,
 * physical customer cash collection into the till, spring-loaded 3D cash drawer with
 * printed denomination plates, live 3-customer checkout queue, thermal receipt printer,
 * UPI QR soundbox, and VFD pole display.
 */
export class CashierCounterScene {
  private readonly container: HTMLElement;
  private readonly callbacks: CashierSceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envTarget: THREE.WebGLRenderTarget;

  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTexs: THREE.Texture[] = [];

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly clickables: THREE.Object3D[] = [];
  private readonly dynamicGroup = new THREE.Group();
  private readonly tenderedGroup = new THREE.Group();
  private readonly changeMatGroup = new THREE.Group();
  private readonly flyingGroup = new THREE.Group();

  // Hardware animated parts
  private beltTex: THREE.CanvasTexture | null = null;
  private beltMovingTimer = 0;
  private scannerLaserMat: THREE.MeshBasicMaterial | null = null;
  private scannerLedMat: THREE.MeshStandardMaterial | null = null;
  private handheldGun: THREE.Group | null = null;
  private handheldBeam: THREE.Mesh | null = null;
  private scannerFlashTimer = 0;

  // Customer Cash Drop Zone Ring
  private cashDropRing: THREE.Mesh | null = null;
  private cashDropRingMat: THREE.MeshBasicMaterial | null = null;

  // Thermal Receipt Printer
  private receiptStripMesh: THREE.Mesh | null = null;
  private receiptCanvas: HTMLCanvasElement;
  private receiptCtx: CanvasRenderingContext2D | null;
  private receiptTex: THREE.CanvasTexture;
  private receiptPrintProgress = 0; // 0 = hidden, 1 = fully printed out
  private receiptPrinting = false;

  // Indian UPI QR Soundbox
  private upiSoundboxLedMat: THREE.MeshStandardMaterial | null = null;
  private upiSoundboxFlashTimer = 0;

  // Customer-Facing VFD Pole Display
  private vfdCanvas: HTMLCanvasElement;
  private vfdCtx: CanvasRenderingContext2D | null;
  private vfdTex: THREE.CanvasTexture;

  // Live 3D POS Monitor CanvasTexture
  private posCanvas: HTMLCanvasElement;
  private posCtx: CanvasRenderingContext2D | null;
  private posTex: THREE.CanvasTexture;

  // First-Person Articulated 3D Cashier Hands
  private leftHandGroup = new THREE.Group();
  private rightHandGroup = new THREE.Group();
  private readonly leftHandRest = new THREE.Vector3(-0.46, 1.04, 0.72);
  private readonly rightHandRest = new THREE.Vector3(0.42, 1.04, 0.7);
  private readonly leftHandTarget = new THREE.Vector3(-0.46, 1.04, 0.72);
  private readonly rightHandTarget = new THREE.Vector3(0.42, 1.04, 0.7);
  private rightHandActionTimer = 0;
  private readonly rightHandActionPos = new THREE.Vector3();
  private leftHandActionTimer = 0;
  private readonly leftHandActionPos = new THREE.Vector3();

  // Cash Register Drawer Box
  private drawerTrayGroup = new THREE.Group();
  private drawerOpen = false;
  private drawerSlide = 0; // 0 = closed, 1 = popped wide open
  private drawerSlots = new Map<string, DrawerSlotEntity>();
  private noteTexCache = new Map<string, THREE.CanvasTexture>();
  private coinTexCache = new Map<string, THREE.CanvasTexture>();

  // Active Customer Rig + 2 Waiting Queue Customers
  private customerRig: RobloxCharacterRig;
  private queueRigs: RobloxCharacterRig[] = [];
  private customerEnterX = 0;
  private customerTargetX = 0.02;
  private queueStepOffset = 0;
  private customerReaction: 'idle' | 'happy' | 'upset' | 'handing' = 'idle';
  private customerReactionTimer = 0;
  private customerPhoneGroup = new THREE.Group();
  private customerPhoneTex: THREE.CanvasTexture | null = null;

  // Active Order & Interactive Entities
  private currentOrder: CashierCustomerOrder | null = null;
  private scannedIds: Record<string, boolean> = {};
  private changeTray: DenomTrayMap = {};
  private cashCollected = false;
  private tenderedSpawnedForOrderId: string | null = null;
  private upiSoundboxPlayedForOrderId: string | null = null;
  private beltItems: BeltProductEntity[] = [];
  private flyingNotes: FlyingCurrencyEntity[] = [];

  // True 3D Drag-Over-Laser State
  private draggedItem: BeltProductEntity | null = null;
  private dragMoved = false;
  private readonly dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.04);
  private readonly dragHitPoint = new THREE.Vector3();
  private pointerDownHit: THREE.Object3D | null = null;
  private pointerDownPos = { x: 0, y: 0 };

  // Camera & Pointer parallax
  private cameraPreset: CashierCameraPreset = 'counter';
  private camPosCur = CAMERA_PRESETS.counter.pos.clone();
  private camTargetCur = CAMERA_PRESETS.counter.target.clone();
  private pointerParallaxX = 0;
  private pointerParallaxY = 0;
  private hoveredObject: THREE.Object3D | null = null;
  private lastHoverRaycast = 0;

  // Scratch vectors (Zero-GC loop)
  private readonly _zeroPose = createZeroPose();
  private readonly _tmpPos = new THREE.Vector3();
  private readonly _tmpTarget = new THREE.Vector3();

  private frameId = 0;
  private disposed = false;
  private lastNow = performance.now();
  private elapsed = 0;

  constructor(container: HTMLElement, callbacks: CashierSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f2533);
    this.scene.fog = new THREE.Fog(0x232938, 6.5, 19);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.58;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.05, 40);
    this.camera.position.copy(this.camPosCur);
    this.camera.lookAt(this.camTargetCur);

    // 3-Point Warm Hypermarket Counter Lighting
    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x3b3530, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.48);
    keyLight.position.set(1.8, 4.2, 2.6);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.camera.left = -2.8;
      keyLight.shadow.camera.right = 2.8;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -2.8;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-2.4, 2.5, -2.5);
    this.scene.add(rimLight);

    const counterSpot = new THREE.PointLight(0xfffbeb, 1.38, 6.5, 1.6);
    counterSpot.position.set(0, 2.35, 0.35);
    this.scene.add(counterSpot);

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    // POS Monitor Canvas
    this.posCanvas = document.createElement('canvas');
    this.posCanvas.width = 512;
    this.posCanvas.height = 384;
    this.posCtx = this.posCanvas.getContext('2d');
    this.posTex = this.trackTex(new THREE.CanvasTexture(this.posCanvas));
    this.posTex.colorSpace = THREE.SRGBColorSpace;
    this.posTex.anisotropy = maxAniso;

    // Customer-Facing VFD Pole Display Canvas
    this.vfdCanvas = document.createElement('canvas');
    this.vfdCanvas.width = 256;
    this.vfdCanvas.height = 96;
    this.vfdCtx = this.vfdCanvas.getContext('2d');
    this.vfdTex = this.trackTex(new THREE.CanvasTexture(this.vfdCanvas));
    this.vfdTex.colorSpace = THREE.SRGBColorSpace;
    this.vfdTex.anisotropy = maxAniso;

    // Thermal Receipt Paper Canvas
    this.receiptCanvas = document.createElement('canvas');
    this.receiptCanvas.width = 192;
    this.receiptCanvas.height = 384;
    this.receiptCtx = this.receiptCanvas.getContext('2d');
    this.receiptTex = this.trackTex(new THREE.CanvasTexture(this.receiptCanvas));
    this.receiptTex.colorSpace = THREE.SRGBColorSpace;
    this.receiptTex.anisotropy = maxAniso;

    // Build all currency textures upfront
    this.initCurrencyTextures();

    // Build Mall Backdrop, Checkout Counter, Hardware Props, Cash Drawer & First-Person Hands
    this.buildMallBackdrop();
    this.buildCheckoutCounterHardware();
    this.buildCashRegisterDrawerBox();
    this.buildFirstPersonHands();

    this.scene.add(this.dynamicGroup, this.tenderedGroup, this.changeMatGroup, this.flyingGroup);

    // Live 3D Customer Rig standing right across the counter!
    this.customerRig = new RobloxCharacterRig();
    this.customerRig.root.scale.setScalar(0.38);
    this.customerRig.root.position.set(0.02, 0.0, -0.92);
    this.customerRig.root.rotation.set(0, 0, 0);
    this.scene.add(this.customerRig.root);
    this.applyCustomerLook(this.customerRig, 0);
    this.buildCustomerPhone();
    this.scene.add(this.customerPhoneGroup);

    // 2 Waiting Queue Customers behind the active shopper
    for (let q = 0; q < 2; q++) {
      const qRig = new RobloxCharacterRig();
      qRig.root.scale.setScalar(0.38);
      qRig.root.position.set(-0.24 - q * 0.28, 0, -2.18 - q * 1.18);
      qRig.root.rotation.set(0, 0.14 - q * 0.08, 0);
      this.scene.add(qRig.root);
      this.queueRigs.push(qRig);
      this.applyCustomerLook(qRig, q + 1, 'classic');
    }

    this.redrawPosScreen();
    this.redrawVfdDisplay();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.scheduleNextFrame();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.ownedTexs.push(t);
    return t;
  }

  private applyCustomerLook(rig: RobloxCharacterRig, lookIndex: number, exprOverride?: FaceExpression): void {
    const look = CUSTOMER_LOOKS[Math.abs(lookIndex) % CUSTOMER_LOOKS.length];
    const outfit = DEFAULT_OUTFITS[look.outfitIdx % DEFAULT_OUTFITS.length];
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const faceExpression: FaceExpression =
      exprOverride ?? (look.bodyType === 'girl' ? 'girlSweet' : 'classic');
    void rig.applyAppearance(
      {
        bodyType: look.bodyType,
        skinColor: look.skinColor,
        hairStyle: look.hairStyle,
        hairColor: look.hairColor,
        faceExpression,
        shirtSrc: outfit.shirtSrc,
        pantsSrc: outfit.pantsSrc,
      },
      aniso,
    );
  }

  private initCurrencyTextures(): void {
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    for (const token of PRACTICE_CURRENCY_TOKENS) {
      if (token.kind === 'note') {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 128;
        const ctx = c.getContext('2d');
        if (ctx) {
          const grad = ctx.createLinearGradient(0, 0, 256, 128);
          grad.addColorStop(0, token.primaryColor);
          grad.addColorStop(1, token.secondaryColor);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 256, 128);

          ctx.strokeStyle = token.accentColor;
          ctx.lineWidth = 6;
          ctx.strokeRect(8, 8, 240, 112);

          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.beginPath();
          ctx.arc(128, 64, 38, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = '900 48px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`₹${token.value}`, 128, 56);

          ctx.font = 'bold 20px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`₹${token.value}`, 18, 28);
          ctx.textAlign = 'right';
          ctx.fillText(`₹${token.value}`, 238, 28);

          ctx.textAlign = 'center';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillStyle = token.accentColor;
          ctx.fillText('PRACTICE MONEY · SAKURA MALL', 128, 102);
        }
        const tex = this.trackTex(new THREE.CanvasTexture(c));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = aniso;
        this.noteTexCache.set(token.id, tex);
      } else {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        if (ctx) {
          const grad = ctx.createRadialGradient(48, 44, 10, 64, 64, 62);
          grad.addColorStop(0, token.accentColor);
          grad.addColorStop(0.65, token.primaryColor);
          grad.addColorStop(1, token.secondaryColor);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(64, 64, 62, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#ffffffaa';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(64, 64, 52, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#1e293b';
          ctx.font = '900 44px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`₹${token.value}`, 64, 60);

          ctx.font = 'bold 11px sans-serif';
          ctx.fillText('PRACTICE', 64, 94);
        }
        const tex = this.trackTex(new THREE.CanvasTexture(c));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = aniso;
        this.coinTexCache.set(token.id, tex);
      }
    }
  }

  private createDenomLabelTexture(label: string, accentHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 48;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 128, 48);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, 128, 7);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 28px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 64, 29);
    }
    const tex = this.trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  private buildMallBackdrop(): void {
    const floorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xcabaa6, roughness: 0.32, metalness: 0.08 }));
    const floor = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(18, 16)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const backWallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b332c, roughness: 0.65 }));
    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 6.5, 0.3)), backWallMat);
    backWall.position.set(0, 3.25, -6.2);
    this.scene.add(backWall);

    // Queue stanchion dividers on the floor guiding the checkout line!
    const chromeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 }));
    const beltRopeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 }));
    for (const qz of [-1.7, -3.1]) {
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.032, 0.92, 10)), chromeMat);
      post.position.set(0.55, 0.46, qz);
      const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.04, 14)), chromeMat);
      base.position.set(0.55, 0.02, qz);
      this.scene.add(post, base);
    }
    const strap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.018, 0.055, 1.4)), beltRopeMat);
    strap.position.set(0.55, 0.84, -2.4);
    this.scene.add(strap);

    // Glowing "LANE 01 · EXPRESS ₹" overhead beacon
    const laneCanvas = document.createElement('canvas');
    laneCanvas.width = 512;
    laneCanvas.height = 128;
    const lctx = laneCanvas.getContext('2d');
    if (lctx) {
      lctx.fillStyle = '#0f766e';
      lctx.fillRect(0, 0, 512, 128);
      lctx.strokeStyle = '#fde047';
      lctx.lineWidth = 8;
      lctx.strokeRect(8, 8, 496, 112);
      lctx.fillStyle = '#ffffff';
      lctx.font = '900 44px sans-serif';
      lctx.textAlign = 'center';
      lctx.fillText('LANE 01 · EXPRESS ₹', 256, 58);
      lctx.fillStyle = '#fde047';
      lctx.font = 'bold 26px sans-serif';
      lctx.fillText('SAKURA GRAND MALL HYPERMARKET', 256, 98);
    }
    const laneTex = this.trackTex(new THREE.CanvasTexture(laneCanvas));
    laneTex.colorSpace = THREE.SRGBColorSpace;
    const laneSign = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.2, 0.78, 0.16)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: laneTex,
          emissiveMap: laneTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.45,
        }),
      ),
    );
    laneSign.position.set(0, 2.85, -2.8);
    this.scene.add(laneSign);

    // Background Supermarket Shelves with colorful boxes
    const shelfMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.55 }));
    const colors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xec4899, 0x8b5cf6];
    for (const sx of [-3.4, 3.4]) {
      const rack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.6, 2.4, 0.65)), shelfMat);
      rack.position.set(sx, 1.2, -4.4);
      this.scene.add(rack);
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          const box = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.34)),
            this.trackMat(
              new THREE.MeshStandardMaterial({
                color: colors[(row * 4 + col) % colors.length],
                roughness: 0.4,
              }),
            ),
          );
          box.position.set(sx - 0.8 + col * 0.54, 0.65 + row * 0.62, -4.05);
          this.scene.add(box);
        }
      }
    }

    // Chrome Shopping Trolley parked beside the Customer
    const redHandleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }));
    const trolley = new THREE.Group();
    trolley.position.set(-1.12, 0, -1.05);
    trolley.rotation.y = 0.42;
    const basket = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 0.44, 0.82)), chromeMat);
    basket.position.y = 0.72;
    const handle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8)), redHandleMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.02, 0.44);
    trolley.add(basket, handle);
    this.scene.add(trolley);
  }

  private buildCheckoutCounterHardware(): void {
    const counterBaseMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 0.48, metalness: 0.25 }));
    const marbleTopMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.26, metalness: 0.08 }));
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.86 }));
    const tealStripMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x0f766e, emissiveIntensity: 0.55 }),
    );

    // 1. Main Hypermarket Checkout Counter Body (Top surface at Y = 0.90m)
    const counterBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.74, 0.84, 0.98)), counterBaseMat);
    counterBody.position.set(0, 0.42, 0.0);
    counterBody.receiveShadow = true;
    const counterTop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.78, 0.06, 1.02)), marbleTopMat);
    counterTop.position.set(0, 0.87, 0.0);
    counterTop.receiveShadow = true;
    const accentTrim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.8, 0.06, 0.05)), tealStripMat);
    accentTrim.position.set(0, 0.78, -0.5);
    this.scene.add(counterBody, counterTop, accentTrim);

    // 2. Ribbed Rubber Conveyor Belt on Left Side
    const beltC = document.createElement('canvas');
    beltC.width = 256;
    beltC.height = 128;
    const bctx = beltC.getContext('2d');
    if (bctx) {
      bctx.fillStyle = '#1e242e';
      bctx.fillRect(0, 0, 256, 128);
      for (let x = 0; x < 256; x += 24) {
        bctx.fillStyle = '#2d3544';
        bctx.fillRect(x, 0, 8, 128);
        bctx.fillStyle = '#12161d';
        bctx.fillRect(x + 8, 0, 3, 128);
      }
      bctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      for (let x = 16; x < 256; x += 64) {
        bctx.beginPath();
        bctx.moveTo(x, 44);
        bctx.lineTo(x + 14, 64);
        bctx.lineTo(x, 84);
        bctx.lineTo(x + 8, 84);
        bctx.lineTo(x + 22, 64);
        bctx.lineTo(x + 8, 44);
        bctx.closePath();
        bctx.fill();
      }
    }
    this.beltTex = this.trackTex(new THREE.CanvasTexture(beltC));
    this.beltTex.colorSpace = THREE.SRGBColorSpace;
    this.beltTex.wrapS = THREE.RepeatWrapping;
    this.beltTex.wrapT = THREE.RepeatWrapping;
    this.beltTex.repeat.set(2.4, 1);

    const beltMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.12, 0.03, 0.66)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.85, metalness: 0.08 })),
    );
    beltMesh.position.set(-0.78, 0.91, -0.02);
    beltMesh.receiveShadow = true;

    for (const rz of [-0.36, 0.32]) {
      const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.14, 0.055, 0.04)), steelMat);
      rail.position.set(-0.78, 0.925, rz);
      this.scene.add(rail);
    }
    this.scene.add(beltMesh);

    // 2B. Impulse Candy & Gum Rack beside left edge of conveyor belt
    const candyRack = new THREE.Group();
    candyRack.position.set(-1.42, 0.9, -0.34);
    const rackFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 0.38, 0.32)), counterBaseMat);
    rackFrame.position.y = 0.19;
    candyRack.add(rackFrame);
    const candyColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xa855f7, 0x22c55e, 0xf97316];
    for (let tier = 0; tier < 3; tier++) {
      for (let c = 0; c < 3; c++) {
        const bar = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.06, 0.07, 0.075)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: candyColors[(tier * 3 + c) % candyColors.length], roughness: 0.35 })),
        );
        bar.position.set(0.05, 0.09 + tier * 0.11, -0.09 + c * 0.09);
        candyRack.add(bar);
      }
    }
    this.scene.add(candyRack);

    // 3. Recessed Flatbed Laser Barcode Scanner Machine (Center: X = -0.02, Z = -0.02)
    const scannerPlate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.025, 0.42)), steelMat);
    scannerPlate.position.set(SCANNER_WINDOW_X, 0.91, SCANNER_WINDOW_Z);
    const scannerGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.03, 0.28)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08, metalness: 0.45 })),
    );
    scannerGlass.position.set(SCANNER_WINDOW_X, 0.913, SCANNER_WINDOW_Z);

    this.scannerLaserMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.72 }),
    );
    const laserBar1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.21, 0.006, 0.012)), this.scannerLaserMat);
    laserBar1.position.set(SCANNER_WINDOW_X, 0.93, SCANNER_WINDOW_Z);
    const laserBar2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.012, 0.006, 0.24)), this.scannerLaserMat);
    laserBar2.position.set(SCANNER_WINDOW_X, 0.93, SCANNER_WINDOW_Z);

    const scanTower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.26, 0.26, 0.08)), counterBaseMat);
    scanTower.position.set(SCANNER_WINDOW_X, 1.03, -0.25);
    const scanTowerGlass = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.18, 0.16)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x7f1d1d })),
    );
    scanTowerGlass.position.set(SCANNER_WINDOW_X, 1.03, -0.208);

    this.scannerLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.8 }),
    );
    const ledStrip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.024, 0.02)), this.scannerLedMat);
    ledStrip.position.set(SCANNER_WINDOW_X, 1.14, -0.205);
    this.scene.add(scannerPlate, scannerGlass, laserBar1, laserBar2, scanTower, scanTowerGlass, ledStrip);

    // 3B. Composite 3D Handheld Barcode Scanner Gun on Cradle
    const gun = new THREE.Group();
    gun.position.set(0.25, 1.02, -0.13);
    gun.rotation.set(0.12, 0.55, 0.1);
    const gunMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38 }));
    const grip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.045, 0.14, 0.055)), gunMat);
    grip.position.y = -0.06;
    grip.rotation.x = 0.24;
    const head = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.065, 0.06, 0.14)), gunMat);
    head.position.set(0, 0.02, -0.02);
    const trigger = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.02, 0.04, 0.025)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })),
    );
    trigger.position.set(0, -0.02, -0.035);
    const nozzle = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.05, 0.03)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff1e42 })),
    );
    nozzle.position.set(0, 0.02, -0.092);
    nozzle.rotation.y = Math.PI;
    gun.add(grip, head, trigger, nozzle);
    this.handheldGun = gun;
    this.scene.add(gun);

    this.handheldBeam = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.06, 0.36, 8, 1, true)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff1e42, transparent: true, opacity: 0.42, side: THREE.DoubleSide })),
    );
    this.handheldBeam.visible = false;
    this.scene.add(this.handheldBeam);

    // 3C. Glowing Golden Customer Cash Drop Zone Ring (visible when customer puts cash down!)
    this.cashDropRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    this.cashDropRing = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.21, 0.245, 28)),
      this.cashDropRingMat,
    );
    this.cashDropRing.rotation.x = -Math.PI / 2;
    this.cashDropRing.position.set(-0.04, 0.908, -0.37);
    this.cashDropRing.visible = false;
    this.scene.add(this.cashDropRing);

    // 4. Elevated Touchscreen POS Monitor
    const posStand = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.04, 0.07, 0.24, 12)), counterBaseMat);
    posStand.position.set(0.62, 1.01, -0.24);
    const posBezel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.42, 0.045)), counterBaseMat);
    posBezel.position.set(0.62, 1.24, -0.22);
    posBezel.rotation.set(-0.22, -0.34, 0);
    const posScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.51, 0.37)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: this.posTex })),
    );
    posScreen.position.set(0.612, 1.242, -0.194);
    posScreen.rotation.set(-0.22, -0.34, 0);
    this.scene.add(posStand, posBezel, posScreen);

    // 4B. 3D Thermal Receipt Printer beside POS Monitor (X = +0.96, Z = -0.30)
    const printerGroup = new THREE.Group();
    printerGroup.position.set(0.96, 0.9, -0.3);
    printerGroup.rotation.y = -0.35;
    const printerBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.22)), counterBaseMat);
    printerBody.position.y = 0.07;
    const paperSlot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.12, 0.015, 0.022)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 })),
    );
    paperSlot.position.set(0, 0.142, 0.04);
    const printerLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.018, 0.012, 0.012)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.2 })),
    );
    printerLed.position.set(0.06, 0.12, 0.112);

    this.receiptStripMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.1, 0.24)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: this.receiptTex, roughness: 0.72, side: THREE.DoubleSide })),
    );
    this.receiptStripMesh.position.set(0, 0.15, 0.048);
    this.receiptStripMesh.rotation.x = 0.22;
    this.receiptStripMesh.scale.y = 0.001;
    this.receiptStripMesh.visible = false;
    printerGroup.add(printerBody, paperSlot, printerLed, this.receiptStripMesh);
    this.scene.add(printerGroup);

    // 4C. Authentic Indian UPI QR Soundbox on the Counter (X = +0.34, Z = -0.39)
    const soundbox = new THREE.Group();
    soundbox.position.set(0.34, 0.9, -0.39);
    soundbox.rotation.y = -0.18;
    const sbBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.13, 0.09, 0.1)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.38 })),
    );
    sbBase.position.y = 0.045;
    const qrCanvas = document.createElement('canvas');
    qrCanvas.width = 128;
    qrCanvas.height = 160;
    const qctx = qrCanvas.getContext('2d');
    if (qctx) {
      qctx.fillStyle = '#0284c7';
      qctx.fillRect(0, 0, 128, 160);
      qctx.fillStyle = '#ffffff';
      qctx.fillRect(10, 32, 108, 108);
      qctx.fillStyle = '#ffffff';
      qctx.font = '900 15px sans-serif';
      qctx.textAlign = 'center';
      qctx.fillText('SAKURA PAY ₹', 64, 22);
      qctx.fillStyle = '#0f172a';
      // Crisp stylized QR blocks
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if ((r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3) || (r * 7 + c * 11) % 3 === 0) {
            qctx.fillRect(18 + c * 10, 40 + r * 10, 8, 8);
          }
        }
      }
      qctx.fillStyle = '#fde047';
      qctx.font = 'bold 12px sans-serif';
      qctx.fillText('SCAN & PAY UPI', 64, 154);
    }
    const qrTex = this.trackTex(new THREE.CanvasTexture(qrCanvas));
    qrTex.colorSpace = THREE.SRGBColorSpace;
    const sbCard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.115, 0.145, 0.012)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: qrTex, roughness: 0.35 })),
    );
    sbCard.position.set(0, 0.15, -0.01);
    sbCard.rotation.x = -0.18;
    this.upiSoundboxLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 }),
    );
    const sbLed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.016, 0.014)), this.upiSoundboxLedMat);
    sbLed.position.set(0, 0.072, 0.052);
    soundbox.add(sbBase, sbCard, sbLed);
    this.scene.add(soundbox);

    // 4D. Customer-Facing Green VFD Pole Display (X = +0.52, Z = -0.45)
    const vfdPole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.016, 0.02, 0.44, 10)), steelMat);
    vfdPole.position.set(0.52, 1.12, -0.45);
    const vfdHead = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.11, 0.05)), counterBaseMat);
    vfdHead.position.set(0.52, 1.37, -0.45);
    vfdHead.rotation.y = -0.22;
    const vfdScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.25, 0.082)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: this.vfdTex })),
    );
    vfdScreen.position.set(0.514, 1.37, -0.422);
    vfdScreen.rotation.y = -0.22;
    this.scene.add(vfdPole, vfdHead, vfdScreen);

    // 5. Sakura Grand Mall Branded Paper Shopping Bag in Bagging Area (Right: X = +1.05, Z = 0.06)
    const bagGroup = new THREE.Group();
    bagGroup.position.set(1.04, 0.9, 0.06);
    const bagMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.65 }));
    const bagInnerMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x831843, roughness: 0.8 }));
    const wallT = 0.015;
    const bw = 0.38;
    const bh = 0.34;
    const bd = 0.28;
    const frontW = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(bw, bh, wallT)), bagMat);
    frontW.position.set(0, bh * 0.5, bd * 0.5);
    const backW = frontW.clone();
    backW.position.z = -bd * 0.5;
    const leftW = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(wallT, bh, bd)), bagMat);
    leftW.position.set(-bw * 0.5, bh * 0.5, 0);
    const rightW = leftW.clone();
    rightW.position.x = bw * 0.5;
    const bottomW = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(bw, 0.02, bd)), bagInnerMat);
    bottomW.position.y = 0.01;
    const handleGeo = this.trackGeo(new THREE.TorusGeometry(0.065, 0.008, 6, 16, Math.PI));
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.7 }));
    const h1 = new THREE.Mesh(handleGeo, goldMat);
    h1.position.set(0, bh, bd * 0.5);
    const h2 = h1.clone();
    h2.position.z = -bd * 0.5;
    bagGroup.add(frontW, backW, leftW, rightW, bottomW, h1, h2);
    this.scene.add(bagGroup);

    // 6. Green Felt "Hand-Back Change Mat" beside the Cash Drawer
    const matBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.56, 0.022, 0.36)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.82 })),
    );
    matBase.position.set(-0.62, 0.91, 0.28);
    const matTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.58, 0.016, 0.38)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd4a03a, metalness: 0.8, roughness: 0.25 })),
    );
    matTrim.position.set(-0.62, 0.903, 0.28);
    this.scene.add(matBase, matTrim);
  }

  /**
   * Builds stylized articulated First-Person 3D Cashier Hands with Sakura Mall teal uniform sleeves!
   */
  private buildFirstPersonHands(): void {
    const sleeveMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 }));
    const cuffMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf0c29e, roughness: 0.48 }));

    const createHandRig = (side: -1 | 1): THREE.Group => {
      const root = new THREE.Group();
      // Forearm uniform sleeve extending toward player camera (+Z)
      const forearm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.085, 0.075, 0.34)), sleeveMat);
      forearm.position.set(0, -0.02, 0.24);
      const cuff = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.09, 0.08, 0.032)), cuffMat);
      cuff.position.set(0, -0.018, 0.075);
      // Wrist & Palm
      const palm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.078, 0.032, 0.095)), skinMat);
      palm.position.set(0, -0.006, 0.0);
      // 4 Fingers slightly curled naturally
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.015, 0.018, 0.052)), skinMat);
        finger.position.set(-0.027 + f * 0.018, -0.012, -0.068);
        finger.rotation.x = 0.28;
        root.add(finger);
      }
      // Opposable Thumb on inner side
      const thumb = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.018, 0.02, 0.044)), skinMat);
      thumb.position.set(-side * 0.046, -0.01, -0.02);
      thumb.rotation.y = side * 0.55;
      root.add(forearm, cuff, palm, thumb);
      return root;
    };

    this.leftHandGroup = createHandRig(-1);
    this.leftHandGroup.position.copy(this.leftHandRest);
    this.leftHandGroup.rotation.set(-0.15, -0.18, 0.06);

    this.rightHandGroup = createHandRig(1);
    this.rightHandGroup.position.copy(this.rightHandRest);
    this.rightHandGroup.rotation.set(-0.15, 0.18, -0.06);

    this.scene.add(this.leftHandGroup, this.rightHandGroup);
  }

  /**
   * Builds the physical Spring-Loaded 3D Cash Register Drawer Box with crisp printed ₹ labels!
   */
  private buildCashRegisterDrawerBox(): void {
    const casingMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.38, metalness: 0.65 }));
    const dividerMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 }));
    const chromeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 }));

    const housing = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.94, 0.14, 0.52)), casingMat);
    housing.position.set(0.18, 0.97, 0.14);
    this.scene.add(housing);

    this.drawerTrayGroup.position.set(0.18, 0.97, 0.14);
    this.scene.add(this.drawerTrayGroup);

    const trayFloor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 0.02, 0.48)), casingMat);
    trayFloor.position.y = -0.05;
    const trayBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 0.1, 0.02)), casingMat);
    trayBack.position.set(0, 0, -0.23);
    const trayLeft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.02, 0.1, 0.48)), casingMat);
    trayLeft.position.set(-0.44, 0, 0);
    const trayRight = trayLeft.clone();
    trayRight.position.x = 0.44;
    const trayFront = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.92, 0.115, 0.03)), casingMat);
    trayFront.position.set(0, 0.0, 0.245);

    const handle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.032, 0.03)), chromeMat);
    handle.position.set(0, 0.01, 0.27);
    handle.userData = {
      interactType: 'drawer_toggle',
      hoverLabel: 'Cash Register Drawer (Tap to Open / Close)',
    };
    this.clickables.push(handle);

    const midDivider = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.88, 0.085, 0.016)), dividerMat);
    midDivider.position.set(0, -0.005, 0.04);

    this.drawerTrayGroup.add(trayFloor, trayBack, trayLeft, trayRight, trayFront, handle, midDivider);

    // Blocked ("Chhutta nahi hai") Empty Card Texture
    const emptyCanvas = document.createElement('canvas');
    emptyCanvas.width = 128;
    emptyCanvas.height = 128;
    const ectx = emptyCanvas.getContext('2d');
    if (ectx) {
      ectx.fillStyle = '#450a0a';
      ectx.fillRect(0, 0, 128, 128);
      ectx.strokeStyle = '#ef4444';
      ectx.lineWidth = 8;
      ectx.strokeRect(6, 6, 116, 116);
      ectx.fillStyle = '#fca5a5';
      ectx.font = '900 26px sans-serif';
      ectx.textAlign = 'center';
      ectx.fillText('EMPTY', 64, 58);
      ectx.font = 'bold 22px sans-serif';
      ectx.fillText('खाली', 64, 92);
    }
    const emptyTex = this.trackTex(new THREE.CanvasTexture(emptyCanvas));
    emptyTex.colorSpace = THREE.SRGBColorSpace;
    const emptyMat = this.trackMat(new THREE.MeshBasicMaterial({ map: emptyTex }));

    // BACK ROW: 6 Note Compartments (₹500, ₹200, ₹100, ₹50, ₹20, ₹10)
    const notes = PRACTICE_CURRENCY_TOKENS.filter((t) => t.kind === 'note');
    const noteSlotW = 0.84 / notes.length;
    notes.forEach((token, idx) => {
      const sx = -0.42 + (idx + 0.5) * noteSlotW;
      const sz = -0.095;
      const slotGroup = new THREE.Group();
      slotGroup.position.set(sx, -0.035, sz);

      if (idx > 0) {
        const div = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.012, 0.08, 0.25)), dividerMat);
        div.position.set(-noteSlotW * 0.5, 0.03, 0);
        slotGroup.add(div);
      }

      const highlightMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0xfacc15,
          emissiveIntensity: 0,
          roughness: 0.5,
        }),
      );
      const slotPad = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(noteSlotW - 0.016, 0.008, 0.22)), highlightMat);
      slotGroup.add(slotPad);

      // Printed Denomination Label Plate right on the front divider lip!
      const labelTex = this.createDenomLabelTexture(`₹${token.value}`, token.primaryColor);
      const labelPlate = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.11, 0.034)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: labelTex })),
      );
      labelPlate.position.set(0, 0.068, 0.125);
      labelPlate.rotation.x = -0.62;
      slotGroup.add(labelPlate);

      const stackGroup = new THREE.Group();
      const noteTex = this.noteTexCache.get(token.id)!;
      const noteMat = this.trackMat(new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.6 }));
      const stackBlock = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.116, 0.026, 0.2)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: token.accentColor, roughness: 0.7 })),
      );
      stackBlock.position.y = 0.016;
      const topNoteFace = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.195, 0.112)),
        noteMat,
      );
      topNoteFace.rotation.x = -Math.PI / 2;
      topNoteFace.rotation.z = Math.PI / 2;
      topNoteFace.position.y = 0.031;
      const clipBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.02, 0.012, 0.09)), chromeMat);
      clipBar.position.set(0, 0.039, -0.055);
      stackGroup.add(stackBlock, topNoteFace, clipBar);
      slotGroup.add(stackGroup);

      const blockedCard = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.11, 0.14)), emptyMat);
      blockedCard.rotation.x = -Math.PI / 2;
      blockedCard.position.y = 0.012;
      blockedCard.visible = false;
      slotGroup.add(blockedCard);

      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(noteSlotW - 0.008, 0.11, 0.24)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
      );
      hitMesh.position.y = 0.04;
      hitMesh.userData = {
        interactType: 'drawer_slot',
        tokenId: token.id,
        hoverLabel: `Pick ${token.labelEn} (${token.labelHi}) from Drawer`,
      };
      slotGroup.add(hitMesh);
      this.clickables.push(hitMesh);

      this.drawerTrayGroup.add(slotGroup);
      this.drawerSlots.set(token.id, {
        token,
        group: slotGroup,
        hitMesh,
        highlightMat,
        stackGroup,
        blockedCard,
        slotWorldPos: new THREE.Vector3(),
      });
    });

    // FRONT ROW: 4 Metallic Coin Cups (₹10, ₹5, ₹2, ₹1)
    const coins = PRACTICE_CURRENCY_TOKENS.filter((t) => t.kind === 'coin');
    const coinSlotW = 0.84 / coins.length;
    coins.forEach((token, idx) => {
      const sx = -0.42 + (idx + 0.5) * coinSlotW;
      const sz = 0.14;
      const slotGroup = new THREE.Group();
      slotGroup.position.set(sx, -0.035, sz);

      if (idx > 0) {
        const div = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.012, 0.075, 0.18)), dividerMat);
        div.position.set(-coinSlotW * 0.5, 0.025, 0);
        slotGroup.add(div);
      }

      const highlightMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0xfacc15,
          emissiveIntensity: 0,
          roughness: 0.45,
        }),
      );
      const cupBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(coinSlotW - 0.022, 0.01, 0.16)), highlightMat);
      slotGroup.add(cupBase);

      // Printed Coin Denomination Plate on front edge
      const labelTex = this.createDenomLabelTexture(`₹${token.value}`, token.primaryColor);
      const labelPlate = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.115, 0.034)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: labelTex })),
      );
      labelPlate.position.set(0, 0.068, 0.088);
      labelPlate.rotation.x = -0.62;
      slotGroup.add(labelPlate);

      const stackGroup = new THREE.Group();
      const coinTex = this.coinTexCache.get(token.id)!;
      const coinTopMat = this.trackMat(
        new THREE.MeshStandardMaterial({ map: coinTex, metalness: 0.62, roughness: 0.28 }),
      );
      const coinEdgeMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: token.primaryColor, metalness: 0.78, roughness: 0.25 }),
      );
      const coinPositions: Array<[number, number, number]> = [
        [-0.042, 0.016, -0.01],
        [0.042, 0.016, -0.012],
        [0, 0.024, 0.028],
        [-0.024, 0.032, -0.024],
        [0.028, 0.03, 0.014],
      ];
      const coinGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 18));
      for (const [cx, cy, cz] of coinPositions) {
        const coinMesh = new THREE.Mesh(coinGeo, [coinEdgeMat, coinTopMat, coinEdgeMat]);
        coinMesh.position.set(cx, cy, cz);
        stackGroup.add(coinMesh);
      }
      slotGroup.add(stackGroup);

      const blockedCard = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.14, 0.12)), emptyMat);
      blockedCard.rotation.x = -Math.PI / 2;
      blockedCard.position.y = 0.014;
      blockedCard.visible = false;
      slotGroup.add(blockedCard);

      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(coinSlotW - 0.006, 0.15, 0.21)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
      );
      hitMesh.position.y = 0.055;
      hitMesh.userData = {
        interactType: 'drawer_slot',
        tokenId: token.id,
        hoverLabel: `Pick ${token.labelEn} (${token.labelHi}) from Drawer`,
      };
      slotGroup.add(hitMesh);
      this.clickables.push(hitMesh);

      this.drawerTrayGroup.add(slotGroup);
      this.drawerSlots.set(token.id, {
        token,
        group: slotGroup,
        hitMesh,
        highlightMat,
        stackGroup,
        blockedCard,
        slotWorldPos: new THREE.Vector3(),
      });
    });
  }

  private buildCustomerPhone(): void {
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.13, 0.24, 0.016)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.7 })),
    );
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 440;
    this.customerPhoneTex = this.trackTex(new THREE.CanvasTexture(c));
    this.customerPhoneTex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.115, 0.22)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: this.customerPhoneTex })),
    );
    screen.position.z = 0.01;
    this.customerPhoneGroup.add(body, screen);
    this.customerPhoneGroup.position.set(0.22, 1.24, -0.45);
    this.customerPhoneGroup.rotation.set(-0.12, -0.15, 0);
    this.customerPhoneGroup.visible = false;
  }

  private updateCustomerPhoneScreen(order: CashierCustomerOrder): void {
    if (!this.customerPhoneTex) return;
    const canvas = this.customerPhoneTex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 256, 440);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(128, 105, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', 128, 124);

    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText('UPI PAID', 128, 192);

    ctx.font = '900 48px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(formatRupees(order.billTotal), 128, 258);

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#fde047';
    ctx.fillText(order.upiRefId || 'SAKURA-UPI', 128, 315);

    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#d1fae5';
    ctx.fillText('Sakura Grand Mall', 128, 368);
    this.customerPhoneTex.needsUpdate = true;
  }

  private redrawReceiptPaper(): void {
    const ctx = this.receiptCtx;
    if (!ctx) return;
    ctx.fillStyle = '#fafaf9';
    ctx.fillRect(0, 0, 192, 384);
    ctx.fillStyle = '#1c1917';
    ctx.font = '900 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SAKURA GRAND MALL', 96, 28);
    ctx.font = '12px monospace';
    ctx.fillText('LANE 01 · TAX INVOICE', 96, 48);
    ctx.fillText('--------------------', 96, 66);

    const order = this.currentOrder;
    if (order) {
      let y = 90;
      ctx.textAlign = 'left';
      for (const it of order.items) {
        ctx.fillText(`${it.nameEn.slice(0, 11)} x${it.qty}`, 12, y);
        ctx.textAlign = 'right';
        ctx.fillText(`₹${it.unitPrice * it.qty}`, 180, y);
        ctx.textAlign = 'left';
        y += 24;
      }
      ctx.textAlign = 'center';
      ctx.fillText('--------------------', 96, y + 8);
      ctx.font = '900 18px monospace';
      ctx.fillText(`TOTAL ${formatRupees(order.billTotal)}`, 96, y + 36);
      ctx.font = '12px monospace';
      ctx.fillText(
        order.paymentMethod === 'upi' ? 'PAID VIA UPI ✓' : `CASH ${formatRupees(order.tenderedAmount)}`,
        96,
        y + 62,
      );
      ctx.fillText('DHANYAVAAD! VISIT AGAIN', 96, 356);
    }
    this.receiptTex.needsUpdate = true;
  }

  private redrawVfdDisplay(): void {
    const ctx = this.vfdCtx;
    if (!ctx) return;
    ctx.fillStyle = '#04120c';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 88);

    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    const order = this.currentOrder;
    if (!order) {
      ctx.fillText('WELCOME TO', 16, 40);
      ctx.fillText('SAKURA MALL ₹', 16, 72);
    } else {
      const scannedItems = order.items.filter((it) => Boolean(this.scannedIds[it.itemId]));
      const allScanned = scannedItems.length === order.items.length;
      if (allScanned) {
        ctx.fillText('TOTAL DUE:', 16, 38);
        ctx.font = '900 26px monospace';
        ctx.fillStyle = '#86efac';
        ctx.fillText(formatRupees(order.billTotal), 16, 74);
      } else if (scannedItems.length > 0) {
        const last = scannedItems[scannedItems.length - 1];
        ctx.fillText(last.nameEn.slice(0, 14).toUpperCase(), 16, 38);
        ctx.fillStyle = '#86efac';
        ctx.fillText(`₹${last.unitPrice * last.qty}`, 16, 74);
      } else {
        ctx.fillText('NEXT CUSTOMER', 16, 40);
        ctx.fillText('PLEASE PLACE ITEM', 16, 72);
      }
    }
    this.vfdTex.needsUpdate = true;
  }

  private createProductBoxTexture(
    emoji: string,
    nameEn: string,
    unitPrice: number,
    qty: number,
    bgHex: string,
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 256, 256);

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(14, 14, 228, 146);

      ctx.font = '64px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, 128, 66);

      ctx.fillStyle = '#0f172a';
      ctx.font = '900 22px sans-serif';
      ctx.fillText(nameEn.slice(0, 15), 128, 124);

      ctx.fillStyle = '#0f766e';
      ctx.font = '900 20px monospace';
      ctx.fillText(qty > 1 ? `₹${unitPrice} × ${qty}` : `₹${unitPrice}`, 128, 148);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(28, 174, 200, 66);
      ctx.fillStyle = '#000000';
      for (let x = 38; x < 216; x += 6) {
        const barW = ((x * 13) % 3) + 1.5;
        ctx.fillRect(x, 182, barW, 40);
      }
      ctx.font = 'bold 14px monospace';
      ctx.fillText('8901234 567890', 128, 232);
    }
    const tex = this.trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  /**
   * Synchronizes the live customer order, scanned items, cash collection state, and change mat.
   */
  public setOrder(
    order: CashierCustomerOrder | null,
    scannedIds: Record<string, boolean>,
    changeTray: DenomTrayMap,
    cashCollected = false,
  ): void {
    const isNewOrder = order?.orderId !== this.currentOrder?.orderId;
    const justCollectedCash = !isNewOrder && cashCollected && !this.cashCollected;

    this.currentOrder = order;
    this.scannedIds = { ...scannedIds };
    this.changeTray = { ...changeTray };
    this.cashCollected = cashCollected;

    if (isNewOrder) {
      this.clearDynamicOrderMeshes();
      this.draggedItem = null;
      this.customerPhoneGroup.visible = false;
      this.tenderedSpawnedForOrderId = null;
      this.upiSoundboxPlayedForOrderId = null;
      this.customerReaction = 'idle';
      this.customerTargetX = 0.02;
      this.customerEnterX = -1.35; // Walks up smoothly from the queue
      this.queueStepOffset = 0.95; // Queue behind steps forward!
      this.receiptPrinting = false;
      this.receiptPrintProgress = 0;
      if (this.receiptStripMesh) {
        this.receiptStripMesh.visible = false;
        this.receiptStripMesh.scale.y = 0.001;
      }
      if (this.cashDropRing) this.cashDropRing.visible = false;
      this.setDrawerOpen(false, false);

      if (order) {
        this.applyCustomerLook(this.customerRig, order.customerIndex);
        this.queueRigs.forEach((qRig, idx) => {
          this.applyCustomerLook(qRig, order.customerIndex + idx + 1);
        });

        const palette = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#0891b2'];
        order.items.forEach((it, idx) => {
          const prodGroup = new THREE.Group();
          const bgHex = palette[idx % palette.length];
          const tex = this.createProductBoxTexture(it.emoji, it.nameEn, it.unitPrice, it.qty, bgHex);
          const bodyMat = this.trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
          const capMat = this.trackMat(new THREE.MeshStandardMaterial({ color: bgHex, roughness: 0.4 }));

          const shapeKind = idx % 3;
          if (shapeKind === 0) {
            const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.17, 0.21, 0.13)), bodyMat);
            box.position.y = 0.105;
            const lid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.175, 0.02, 0.135)), capMat);
            lid.position.y = 0.215;
            prodGroup.add(box, lid);
          } else if (shapeKind === 1) {
            const cyl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.068, 0.072, 0.2, 16)), bodyMat);
            cyl.position.y = 0.1;
            const neck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.055, 0.04, 12)), capMat);
            neck.position.y = 0.215;
            const cap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 12)), capMat);
            cap.position.y = 0.242;
            prodGroup.add(cyl, neck, cap);
          } else {
            const pack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.21, 0.15, 0.14)), bodyMat);
            pack.position.y = 0.075;
            const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.215, 0.022, 0.04)), capMat);
            trim.position.y = 0.156;
            prodGroup.add(pack, trim);
          }

          const hitMesh = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.26, 0.28, 0.24)),
            this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
          );
          hitMesh.position.y = 0.13;
          hitMesh.userData = {
            interactType: 'belt_item',
            itemId: it.itemId,
            hoverLabel: `Drag across laser or tap: ${it.emoji} ${it.nameEn} (${formatRupees(it.unitPrice * it.qty)})`,
          };
          prodGroup.add(hitMesh);
          this.clickables.push(hitMesh);

          const startX = -0.44 - idx * 0.25;
          const startZ = idx % 2 === 0 ? -0.1 : 0.11;
          const alreadyScanned = Boolean(scannedIds[it.itemId]);
          prodGroup.position.set(startX, alreadyScanned ? 0.925 : 1.38 + idx * 0.12, startZ);
          this.dynamicGroup.add(prodGroup);

          this.beltItems.push({
            itemId: it.itemId,
            nameEn: it.nameEn,
            emoji: it.emoji,
            unitPrice: it.unitPrice,
            qty: it.qty,
            group: prodGroup,
            hitMesh,
            state: alreadyScanned ? 'bagged' : 'belt',
            animT: 0,
            startPos: prodGroup.position.clone(),
            bagSlotPos: new THREE.Vector3(
              0.96 + (idx % 2) * 0.14,
              1.02 + Math.floor(idx / 2) * 0.06,
              0.02 + ((idx % 3) - 1) * 0.05,
            ),
            beltTargetX: startX,
            beltTargetZ: startZ,
            dropDelay: idx * 0.16,
            dropped: alreadyScanned,
          });
        });

        // Update blocked ("Chhutta nahi hai") visual cards inside Cash Register Drawer
        const blocked = new Set(order.blockedChangeTokens);
        for (const [id, slot] of this.drawerSlots.entries()) {
          const isBlocked = blocked.has(id);
          slot.stackGroup.visible = !isBlocked;
          slot.blockedCard.visible = isBlocked;
        }
      }
    } else {
      // Trigger scanning animations for any newly scanned items
      let newlyScanned = false;
      for (const bi of this.beltItems) {
        if (scannedIds[bi.itemId] && bi.state === 'belt') {
          bi.state = 'scanning';
          bi.animT = 0;
          bi.startPos.copy(bi.group.position);
          if (this.draggedItem === bi) {
            this.draggedItem = null;
          }
          newlyScanned = true;
        }
      }
      if (newlyScanned) {
        this.triggerScannerFlash();
        this.beltMovingTimer = 0.65;
        this.repackRemainingBeltItems();
        this.leftHandActionPos.set(SCANNER_WINDOW_X - 0.08, 1.08, SCANNER_WINDOW_Z + 0.14);
        this.leftHandActionTimer = 0.45;
      }
    }

    if (justCollectedCash) {
      this.animateCollectCustomerCash();
    }

    // Check if ALL items are scanned → customer places cash on Drop Zone OR shows UPI phone + soundbox!
    if (order) {
      const allScanned = order.items.every((i) => Boolean(this.scannedIds[i.itemId]));
      if (allScanned) {
        if (order.paymentMethod === 'cash') {
          if (!this.cashCollected && this.tenderedSpawnedForOrderId !== order.orderId) {
            this.tenderedSpawnedForOrderId = order.orderId;
            this.spawnCustomerTenderedCash(order);
            this.customerReaction = 'handing';
            this.customerReactionTimer = 1.8;
            this.setCameraPreset('counter');
          }
        } else {
          if (!this.customerPhoneGroup.visible) {
            this.updateCustomerPhoneScreen(order);
            this.customerPhoneGroup.visible = true;
            this.customerReaction = 'handing';
            this.customerReactionTimer = 2.0;
            this.setCameraPreset('counter');
          }
          if (this.upiSoundboxPlayedForOrderId !== order.orderId) {
            this.upiSoundboxPlayedForOrderId = order.orderId;
            this.upiSoundboxFlashTimer = 1.6;
            playUpiSoundbox();
          }
        }
      }
    }

    this.syncChangeMatVisuals();
    this.redrawPosScreen();
    this.redrawVfdDisplay();
  }

  /**
   * Scoops the customer's physical cash from the counter drop zone into the register & pops the drawer open!
   */
  public animateCollectCustomerCash(): void {
    playNotePick();
    this.rightHandActionPos.set(-0.04, 1.06, -0.28);
    this.rightHandActionTimer = 0.48;

    // Remove clickable hitbox for customer_cash
    for (let i = this.clickables.length - 1; i >= 0; i--) {
      if (this.clickables[i].userData?.interactType === 'customer_cash') {
        this.clickables.splice(i, 1);
      }
    }

    if (this.cashDropRing) this.cashDropRing.visible = false;

    // Launch each tendered piece flying right into the register!
    const pieces = [...this.tenderedGroup.children];
    this.tenderedGroup.clear();
    pieces.forEach((child, idx) => {
      if (child.userData?.interactType === 'customer_cash') return;
      const start = child.position.clone();
      const end = new THREE.Vector3(0.18 + (idx % 3 - 1) * 0.08, 1.02, 0.2);
      this.flyingGroup.add(child);
      this.flyingNotes.push({
        mesh: child,
        startPos: start,
        endPos: end,
        t: 0,
        duration: 0.34,
        removeOnFinish: true,
      });
    });

    this.setDrawerOpen(true, true);
    this.setCameraPreset('drawer');
  }

  public setCameraPreset(preset: CashierCameraPreset): void {
    this.cameraPreset = preset;
  }

  public setDrawerOpen(open: boolean, playSound = true): void {
    if (this.drawerOpen === open) return;
    this.drawerOpen = open;
    if (playSound) {
      if (open) playCashDrawerOpen();
      else playCashDrawerClose();
    }
  }

  public isDrawerOpen(): boolean {
    return this.drawerOpen;
  }

  public triggerCustomerOutcome(happy: boolean): void {
    this.customerReaction = happy ? 'happy' : 'upset';
    this.customerReactionTimer = 1.8;
    this.setDrawerOpen(false, true);
    this.setCameraPreset('counter');

    // Print curling paper receipt from thermal printer!
    this.redrawReceiptPaper();
    this.receiptPrinting = true;
    this.receiptPrintProgress = 0;
    if (this.receiptStripMesh) {
      this.receiptStripMesh.visible = true;
      this.receiptStripMesh.scale.y = 0.01;
    }
    playReceiptPrint();

    if (this.currentOrder) {
      const look = CUSTOMER_LOOKS[this.currentOrder.customerIndex % CUSTOMER_LOOKS.length];
      const expr: FaceExpression = happy
        ? look.bodyType === 'girl'
          ? 'girlHappyLaugh'
          : 'wink'
        : 'determined';
      this.applyCustomerLook(this.customerRig, this.currentOrder.customerIndex, expr);
      if (happy) {
        this.customerTargetX = 1.45; // Happy customer walks off with their shopping!
      }
    }
  }

  /** Animates a real 3D note or coin flying from the drawer slot onto the green Change Mat + right hand reach! */
  public animatePickFromDrawer(tokenId: string): void {
    const slot = this.drawerSlots.get(tokenId);
    if (!slot) return;
    if (slot.token.kind === 'note') playNotePick();
    else playCoinClink(slot.token.value);

    slot.group.getWorldPosition(slot.slotWorldPos);
    this.rightHandActionPos.set(
      slot.slotWorldPos.x,
      slot.slotWorldPos.y + 0.13,
      slot.slotWorldPos.z + 0.1,
    );
    this.rightHandActionTimer = 0.22;

    const mesh = this.createSingleCurrencyMesh(slot.token);
    const start = slot.slotWorldPos.clone().add(new THREE.Vector3(0, 0.05, 0));
    const end = new THREE.Vector3(
      -0.62 + (Math.random() - 0.5) * 0.24,
      0.945,
      0.28 + (Math.random() - 0.5) * 0.14,
    );
    mesh.position.copy(start);
    this.flyingGroup.add(mesh);
    this.flyingNotes.push({
      mesh,
      startPos: start,
      endPos: end,
      t: 0,
      duration: 0.28,
      removeOnFinish: true,
    });
  }

  private triggerScannerFlash(): void {
    this.scannerFlashTimer = 0.26;
    const scannedCount = Object.values(this.scannedIds).filter(Boolean).length;
    playScannerBeep(scannedCount % 4);
  }

  private repackRemainingBeltItems(): void {
    let idx = 0;
    for (const bi of this.beltItems) {
      if (bi.state === 'belt') {
        bi.beltTargetX = -0.44 - idx * 0.25;
        idx++;
      }
    }
  }

  private createSingleCurrencyMesh(token: DenomToken): THREE.Object3D {
    if (token.kind === 'note') {
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: this.noteTexCache.get(token.id),
          roughness: 0.58,
          side: THREE.DoubleSide,
        }),
      );
      const plane = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.18, 0.095)), mat);
      plane.rotation.x = -Math.PI / 2;
      return plane;
    }
    const topMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.coinTexCache.get(token.id),
        metalness: 0.65,
        roughness: 0.25,
      }),
    );
    const edgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: token.primaryColor, metalness: 0.8, roughness: 0.25 }),
    );
    return new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 16)), [
      edgeMat,
      topMat,
      edgeMat,
    ]);
  }

  private spawnCustomerTenderedCash(order: CashierCustomerOrder): void {
    for (let i = this.clickables.length - 1; i >= 0; i--) {
      if (this.clickables[i].userData?.interactType === 'customer_cash') {
        this.clickables.splice(i, 1);
      }
    }
    this.tenderedGroup.clear();
    let idx = 0;
    for (const token of PRACTICE_CURRENCY_TOKENS) {
      const count = Math.min(8, Math.max(0, Math.floor(order.tenderedTray[token.id] || 0)));
      for (let i = 0; i < count; i++) {
        const mesh = this.createSingleCurrencyMesh(token);
        const fanAngle = (idx - 1.5) * 0.14;
        mesh.position.set(
          -0.11 + (idx % 3) * 0.085,
          0.918 + idx * 0.006,
          -0.4 + Math.floor(idx / 3) * 0.06,
        );
        mesh.rotation.z = fanAngle;
        this.tenderedGroup.add(mesh);
        idx++;
      }
    }

    // Generous clickable hitbox right over the customer's cash stack!
    const cashHit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.36)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    cashHit.position.set(-0.04, 0.96, -0.37);
    cashHit.userData = {
      interactType: 'customer_cash',
      hoverLabel: `Tap to Take ${formatRupees(order.tenderedAmount)} Cash & Open Drawer`,
    };
    this.tenderedGroup.add(cashHit);
    this.clickables.push(cashHit);

    if (this.cashDropRing) {
      this.cashDropRing.visible = true;
    }
    playNotePick();
  }

  private syncChangeMatVisuals(): void {
    for (let i = this.clickables.length - 1; i >= 0; i--) {
      if (this.clickables[i].userData?.interactType === 'change_mat_piece') {
        this.clickables.splice(i, 1);
      }
    }
    this.changeMatGroup.clear();

    let pieceIdx = 0;
    for (const token of PRACTICE_CURRENCY_TOKENS) {
      const count = Math.min(12, Math.max(0, Math.floor(this.changeTray[token.id] || 0)));
      for (let i = 0; i < count; i++) {
        const piece = this.createSingleCurrencyMesh(token);
        const col = pieceIdx % 3;
        const row = Math.floor(pieceIdx / 3);
        const px = -0.78 + col * 0.16;
        const pz = 0.22 + (row % 2) * 0.12;
        const py = 0.928 + pieceIdx * 0.0055;
        piece.position.set(px, py, pz);
        if (token.kind === 'note') {
          piece.rotation.z = ((pieceIdx % 3) - 1) * 0.08;
        }
        piece.userData = {
          interactType: 'change_mat_piece',
          tokenId: token.id,
          hoverLabel: `Return ${token.labelEn} back to Drawer`,
        };
        this.changeMatGroup.add(piece);
        this.clickables.push(piece);
        pieceIdx++;
      }
    }
  }

  private clearDynamicOrderMeshes(): void {
    for (let i = this.clickables.length - 1; i >= 0; i--) {
      const t = this.clickables[i].userData?.interactType;
      if (t === 'belt_item' || t === 'change_mat_piece' || t === 'customer_cash') {
        this.clickables.splice(i, 1);
      }
    }
    this.dynamicGroup.clear();
    this.tenderedGroup.clear();
    this.changeMatGroup.clear();
    this.flyingGroup.clear();
    this.beltItems = [];
    this.flyingNotes = [];
  }

  private redrawPosScreen(): void {
    const ctx = this.posCtx;
    if (!ctx) return;
    const w = this.posCanvas.width;
    const h = this.posCanvas.height;

    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, w, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SAKURA POS · LANE 01', 18, 34);

    const order = this.currentOrder;
    if (!order) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('READY FOR SHIFT', w * 0.5, h * 0.48);
      ctx.font = '18px sans-serif';
      ctx.fillText('Select difficulty to begin serving!', w * 0.5, h * 0.58);
      this.posTex.needsUpdate = true;
      return;
    }

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`CUST #${order.customerIndex + 1}/${order.totalCustomers}`, w - 18, 34);

    let y = 84;
    let scannedSum = 0;
    let allScanned = true;
    for (const it of order.items) {
      const scanned = Boolean(this.scannedIds[it.itemId]);
      if (!scanned) allScanned = false;
      const lineTotal = it.unitPrice * it.qty;
      if (scanned) scannedSum += lineTotal;

      ctx.textAlign = 'left';
      ctx.font = scanned ? 'bold 20px monospace' : '18px monospace';
      ctx.fillStyle = scanned ? '#e2e8f0' : '#475569';
      const prefix = scanned ? '✓ ' : '○ ';
      ctx.fillText(`${prefix}${it.nameEn.slice(0, 18)} x${it.qty}`, 18, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = scanned ? '#34d399' : '#64748b';
      ctx.fillText(scanned ? formatRupees(lineTotal) : 'SCAN', w - 18, y);
      y += 32;
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 232);
    ctx.lineTo(w - 16, 232);
    ctx.stroke();

    if (allScanned) {
      ctx.textAlign = 'left';
      ctx.font = 'bold 18px monospace';
      let dy = 258;
      if (order.discountAmount > 0) {
        ctx.fillStyle = '#34d399';
        ctx.fillText(`COUPON ${order.couponCode || ''}`, 18, dy);
        ctx.textAlign = 'right';
        ctx.fillText(`-${formatRupees(order.discountAmount)}`, w - 18, dy);
        dy += 24;
      }
      if (order.gstAmount > 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fbbf24';
        ctx.fillText('GST (ROUNDED ₹)', 18, dy);
        ctx.textAlign = 'right';
        ctx.fillText(`+${formatRupees(order.gstAmount)}`, w - 18, dy);
        dy += 24;
      }

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(14, 304, w - 28, 66);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '900 28px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`BILL ${formatRupees(order.billTotal)}`, 24, 346);

      ctx.textAlign = 'right';
      if (order.paymentMethod === 'cash') {
        if (!this.cashCollected) {
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 20px monospace';
          ctx.fillText(`TAKE ${formatRupees(order.tenderedAmount)}`, w - 24, 330);
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText('TAP CASH ON COUNTER', w - 24, 356);
        } else {
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 20px monospace';
          ctx.fillText(`PAID ${formatRupees(order.tenderedAmount)}`, w - 24, 330);
          const curChange = sumDenomTray(this.changeTray);
          ctx.fillStyle = '#4ade80';
          ctx.fillText(`CHANGE ${formatRupees(curChange)}`, w - 24, 358);
        }
      } else {
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 22px monospace';
        ctx.fillText('UPI RECEIVED ✓', w - 24, 346);
      }
    } else {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNED: ${formatRupees(scannedSum)}`, w * 0.5, 290);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px sans-serif';
      ctx.fillText('Drag item across red laser or tap!', w * 0.5, 332);
    }

    this.posTex.needsUpdate = true;
  }

  private getPointerHit(clientX: number, clientY: number): THREE.Object3D | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickables, false);
    for (const h of hits) {
      const data = h.object.userData;
      if (data?.interactType === 'belt_item' && this.scannedIds[data.itemId]) {
        continue;
      }
      if (data?.interactType === 'drawer_slot' && this.drawerSlide < 0.35) {
        continue;
      }
      if (data?.interactType === 'customer_cash' && this.cashCollected) {
        continue;
      }
      return h.object;
    }
    return null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.pointerParallaxX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      this.pointerParallaxY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }

    // Active 3D Drag-Over-Laser Scanning!
    if (this.draggedItem && this.draggedItem.state === 'belt') {
      const distMoved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (distMoved > 8) this.dragMoved = true;

      if (rect.width > 0 && rect.height > 0) {
        this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHitPoint)) {
          const cx = THREE.MathUtils.clamp(this.dragHitPoint.x, -1.25, 0.85);
          const cz = THREE.MathUtils.clamp(this.dragHitPoint.z, -0.34, 0.34);
          this.draggedItem.group.position.set(cx, 1.06, cz);
          this.draggedItem.group.rotation.z = -0.14;
          this.draggedItem.group.rotation.y = 0.25;

          // Auto-scan the instant the held product crosses over the red flatbed laser window!
          const laserDist = Math.hypot(cx - SCANNER_WINDOW_X, cz - SCANNER_WINDOW_Z);
          if (laserDist < 0.24) {
            const scannedId = this.draggedItem.itemId;
            this.draggedItem = null;
            this.callbacks.onScanItem(scannedId);
            this.renderer.domElement.style.cursor = 'default';
          }
        }
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    const hit = this.getPointerHit(e.clientX, e.clientY);
    if (hit !== this.hoveredObject) {
      if (this.hoveredObject?.userData?.interactType === 'drawer_slot') {
        const prevSlot = this.drawerSlots.get(this.hoveredObject.userData.tokenId);
        if (prevSlot) prevSlot.highlightMat.emissiveIntensity = 0;
      }
      this.hoveredObject = hit;
      if (hit?.userData?.interactType === 'drawer_slot') {
        const slot = this.drawerSlots.get(hit.userData.tokenId);
        if (slot) slot.highlightMat.emissiveIntensity = 0.85;
      }
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
      this.callbacks.onHoverHint(hit?.userData?.hoverLabel ?? null);
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    const hit = this.getPointerHit(e.clientX, e.clientY);
    this.pointerDownHit = hit;
    this.dragMoved = false;

    if (hit?.userData?.interactType === 'belt_item' && typeof hit.userData.itemId === 'string') {
      const entity = this.beltItems.find((b) => b.itemId === hit.userData.itemId && b.state === 'belt');
      if (entity) {
        this.draggedItem = entity;
        this.renderer.domElement.style.cursor = 'grabbing';
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer events
        }
      }
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    const dist = Math.hypot(dx, dy);

    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    // Release dragged 3D product: quick tap OR rightward flick still scans cleanly!
    if (this.draggedItem) {
      const item = this.draggedItem;
      this.draggedItem = null;
      this.renderer.domElement.style.cursor = 'default';
      if (item.state === 'belt') {
        if (!this.dragMoved || dist < 24 || dx > 18) {
          this.callbacks.onScanItem(item.itemId);
        } else {
          // Settled back onto conveyor belt without crossing laser
          playItemDrop();
        }
      }
      this.pointerDownHit = null;
      return;
    }

    this.pointerDownHit = null;
    if (dist > 28) return;

    const hit = this.getPointerHit(e.clientX, e.clientY);
    if (!hit) return;

    const { interactType, itemId, tokenId } = hit.userData || {};
    if (interactType === 'belt_item' && typeof itemId === 'string') {
      this.callbacks.onScanItem(itemId);
    } else if (interactType === 'customer_cash') {
      this.callbacks.onCollectCash();
    } else if (interactType === 'drawer_slot' && typeof tokenId === 'string') {
      const blocked = this.currentOrder?.blockedChangeTokens.includes(tokenId);
      if (blocked) return;
      this.animatePickFromDrawer(tokenId);
      this.callbacks.onPickDenom(tokenId);
    } else if (interactType === 'change_mat_piece' && typeof tokenId === 'string') {
      playNotePick();
      this.callbacks.onReturnDenom(tokenId);
    } else if (interactType === 'drawer_toggle') {
      this.callbacks.onToggleDrawer();
    }
  };

  private handleResize = () => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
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
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;
    this.elapsed += dt;

    // 1. Smooth First-Person Camera Damping + subtle head parallax
    const preset = CAMERA_PRESETS[this.cameraPreset];
    this._tmpPos.copy(preset.pos);
    this._tmpPos.x += this.pointerParallaxX * 0.045;
    this._tmpPos.y -= this.pointerParallaxY * 0.02;
    this._tmpTarget.copy(preset.target);
    this._tmpTarget.x += this.pointerParallaxX * 0.028;

    const camLambda = 6.5;
    this.camPosCur.x = THREE.MathUtils.damp(this.camPosCur.x, this._tmpPos.x, camLambda, dt);
    this.camPosCur.y = THREE.MathUtils.damp(this.camPosCur.y, this._tmpPos.y, camLambda, dt);
    this.camPosCur.z = THREE.MathUtils.damp(this.camPosCur.z, this._tmpPos.z, camLambda, dt);
    this.camTargetCur.x = THREE.MathUtils.damp(this.camTargetCur.x, this._tmpTarget.x, camLambda, dt);
    this.camTargetCur.y = THREE.MathUtils.damp(this.camTargetCur.y, this._tmpTarget.y, camLambda, dt);
    this.camTargetCur.z = THREE.MathUtils.damp(this.camTargetCur.z, this._tmpTarget.z, camLambda, dt);

    if (Math.abs(this.camera.fov - preset.fov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, preset.fov, 6, dt);
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.copy(this.camPosCur);
    this.camera.lookAt(this.camTargetCur);

    // 2. Spring-damped 3D Cash Register Drawer Box slide
    const targetSlide = this.drawerOpen ? 1 : 0;
    this.drawerSlide = THREE.MathUtils.damp(this.drawerSlide, targetSlide, 10.5, dt);
    this.drawerTrayGroup.position.z = 0.14 + this.drawerSlide * 0.44;

    // 3. Conveyor Belt scroll & 3D Products (drop-in, drag-over-laser, and bag arc!)
    if (this.beltMovingTimer > 0) {
      this.beltMovingTimer = Math.max(0, this.beltMovingTimer - dt);
      if (this.beltTex) {
        this.beltTex.offset.x = (this.beltTex.offset.x - dt * 1.45) % 1;
      }
    }

    let activeScanningItem: BeltProductEntity | null = null;
    for (const bi of this.beltItems) {
      if (bi === this.draggedItem) {
        continue;
      }
      if (bi.state === 'belt') {
        if (!bi.dropped) {
          bi.dropDelay -= dt;
          if (bi.dropDelay <= 0) {
            bi.group.position.y = THREE.MathUtils.damp(bi.group.position.y, 0.925, 13, dt);
            if (bi.group.position.y <= 0.935) {
              bi.group.position.y = 0.925;
              bi.dropped = true;
              playItemDrop();
            }
          }
        } else {
          bi.group.position.x = THREE.MathUtils.damp(bi.group.position.x, bi.beltTargetX, 7.5, dt);
          bi.group.position.z = THREE.MathUtils.damp(bi.group.position.z, bi.beltTargetZ, 7.5, dt);
          const hovered = this.hoveredObject === bi.hitMesh;
          bi.group.position.y = THREE.MathUtils.damp(bi.group.position.y, hovered ? 0.968 : 0.925, 14, dt);
          bi.group.rotation.y = THREE.MathUtils.damp(bi.group.rotation.y, hovered ? 0.22 : 0, 10, dt);
          bi.group.rotation.z = THREE.MathUtils.damp(bi.group.rotation.z, 0, 12, dt);
        }
      } else if (bi.state === 'scanning') {
        activeScanningItem = bi;
        bi.animT = Math.min(1, bi.animT + dt * 2.1);
        const t = bi.animT;
        if (t < 0.48) {
          const k = t / 0.48;
          bi.group.position.x = THREE.MathUtils.lerp(bi.startPos.x, SCANNER_WINDOW_X, k);
          bi.group.position.z = THREE.MathUtils.lerp(bi.startPos.z, SCANNER_WINDOW_Z, k);
          bi.group.position.y = 0.94 + Math.sin(k * Math.PI) * 0.2;
          bi.group.rotation.y = k * Math.PI * 0.5;
          bi.group.rotation.z = 0;
        } else {
          const k = (t - 0.48) / 0.52;
          bi.group.position.x = THREE.MathUtils.lerp(SCANNER_WINDOW_X, bi.bagSlotPos.x, k);
          bi.group.position.z = THREE.MathUtils.lerp(SCANNER_WINDOW_Z, bi.bagSlotPos.z, k);
          bi.group.position.y = THREE.MathUtils.lerp(1.04, bi.bagSlotPos.y, k) + Math.sin(k * Math.PI) * 0.34;
          bi.group.scale.setScalar(THREE.MathUtils.lerp(1, 0.72, k));
        }
        if (t >= 1) {
          bi.state = 'bagged';
          bi.group.position.copy(bi.bagSlotPos);
          bi.group.scale.setScalar(0.72);
          playBagRustle();
        }
      }
    }

    // 4. First-Person Articulated 3D Cashier Hands Animation
    // Left Hand: holds dragged item, follows scanning item, or rests smoothly
    if (this.draggedItem) {
      this.leftHandTarget.set(
        this.draggedItem.group.position.x - 0.06,
        this.draggedItem.group.position.y + 0.04,
        this.draggedItem.group.position.z + 0.14,
      );
    } else if (activeScanningItem && activeScanningItem.animT < 0.65) {
      this.leftHandTarget.set(
        activeScanningItem.group.position.x - 0.06,
        activeScanningItem.group.position.y + 0.04,
        activeScanningItem.group.position.z + 0.14,
      );
    } else if (this.leftHandActionTimer > 0) {
      this.leftHandActionTimer = Math.max(0, this.leftHandActionTimer - dt);
      this.leftHandTarget.copy(this.leftHandActionPos);
    } else if (this.drawerOpen) {
      // Tuck left hand cleanly aside when counting change so the drawer & change mat are 100% open
      this.leftHandTarget.set(-0.88, 0.96, 1.06);
    } else {
      this.leftHandTarget.set(
        this.leftHandRest.x + this.pointerParallaxX * 0.04,
        this.leftHandRest.y + Math.sin(this.elapsed * 2.1) * 0.008,
        this.leftHandRest.z,
      );
    }
    this.leftHandGroup.position.x = THREE.MathUtils.damp(this.leftHandGroup.position.x, this.leftHandTarget.x, 14, dt);
    this.leftHandGroup.position.y = THREE.MathUtils.damp(this.leftHandGroup.position.y, this.leftHandTarget.y, 14, dt);
    this.leftHandGroup.position.z = THREE.MathUtils.damp(this.leftHandGroup.position.z, this.leftHandTarget.z, 14, dt);

    // Right Hand: reaches briefly into tapped drawer slot, scoops customer cash, aims scanner gun, or tucks aside when drawer is open
    if (this.rightHandActionTimer > 0) {
      this.rightHandActionTimer = Math.max(0, this.rightHandActionTimer - dt);
      this.rightHandTarget.copy(this.rightHandActionPos);
    } else if (this.scannerFlashTimer > 0) {
      this.rightHandTarget.set(0.28, 1.12, 0.04);
    } else if (this.drawerOpen) {
      // Keep right hand completely clear of the ₹1/₹2/₹5/₹10 coin cups!
      this.rightHandTarget.set(0.86, 0.96, 1.06);
    } else {
      this.rightHandTarget.set(
        this.rightHandRest.x + this.pointerParallaxX * 0.04,
        this.rightHandRest.y + Math.sin(this.elapsed * 2.1 + 1.2) * 0.008,
        this.rightHandRest.z,
      );
    }
    this.rightHandGroup.position.x = THREE.MathUtils.damp(this.rightHandGroup.position.x, this.rightHandTarget.x, 14, dt);
    this.rightHandGroup.position.y = THREE.MathUtils.damp(this.rightHandGroup.position.y, this.rightHandTarget.y, 14, dt);
    this.rightHandGroup.position.z = THREE.MathUtils.damp(this.rightHandGroup.position.z, this.rightHandTarget.z, 14, dt);

    // 5. Barcode Scanner Red Laser Flash, Proximity Glow & Handheld Gun Animation
    const nearLaser =
      this.draggedItem != null &&
      Math.hypot(
        this.draggedItem.group.position.x - SCANNER_WINDOW_X,
        this.draggedItem.group.position.z - SCANNER_WINDOW_Z,
      ) < 0.48;

    if (this.scannerFlashTimer > 0) {
      this.scannerFlashTimer = Math.max(0, this.scannerFlashTimer - dt);
      if (this.scannerLaserMat) this.scannerLaserMat.opacity = 1.0;
      if (this.scannerLedMat) {
        this.scannerLedMat.color.setHex(0x22c55e);
        this.scannerLedMat.emissive.setHex(0x22c55e);
      }
      if (this.handheldGun) {
        this.handheldGun.position.y = THREE.MathUtils.damp(this.handheldGun.position.y, 1.15, 16, dt);
        this.handheldGun.rotation.y = THREE.MathUtils.damp(this.handheldGun.rotation.y, 1.05, 16, dt);
      }
      if (this.handheldBeam) {
        this.handheldBeam.visible = true;
        this.handheldBeam.position.set(0.08, 1.04, -0.06);
        this.handheldBeam.rotation.set(0.15, 0, Math.PI * 0.42);
      }
    } else {
      if (this.scannerLaserMat) {
        this.scannerLaserMat.opacity = nearLaser ? 0.98 : 0.5 + 0.25 * Math.sin(this.elapsed * 9);
      }
      if (this.scannerLedMat) {
        this.scannerLedMat.color.setHex(nearLaser ? 0xff2244 : 0xf59e0b);
        this.scannerLedMat.emissive.setHex(nearLaser ? 0xff2244 : 0xf59e0b);
      }
      if (this.handheldGun) {
        this.handheldGun.position.y = THREE.MathUtils.damp(this.handheldGun.position.y, 1.02, 10, dt);
        this.handheldGun.rotation.y = THREE.MathUtils.damp(this.handheldGun.rotation.y, 0.55, 10, dt);
      }
      if (this.handheldBeam) {
        this.handheldBeam.visible = false;
      }
    }

    // 5B. Pulsing Customer Cash Drop Zone Ring
    if (this.cashDropRing && this.cashDropRing.visible && this.cashDropRingMat) {
      const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.06;
      this.cashDropRing.scale.set(pulse, pulse, 1);
      this.cashDropRingMat.opacity = 0.65 + 0.3 * Math.sin(this.elapsed * 5.2);
    }

    // 5C. Thermal Receipt Printer paper extrusion
    if (this.receiptPrinting && this.receiptStripMesh) {
      this.receiptPrintProgress = Math.min(1, this.receiptPrintProgress + dt * 2.2);
      this.receiptStripMesh.scale.y = Math.max(0.01, this.receiptPrintProgress);
      this.receiptStripMesh.position.y = 0.145 + this.receiptPrintProgress * 0.115;
      if (this.receiptPrintProgress >= 1) {
        this.receiptPrinting = false;
      }
    }

    // 5D. UPI QR Soundbox Emerald Flash
    if (this.upiSoundboxFlashTimer > 0 && this.upiSoundboxLedMat) {
      this.upiSoundboxFlashTimer = Math.max(0, this.upiSoundboxFlashTimer - dt);
      const blink = Math.sin(this.elapsed * 22) > 0;
      this.upiSoundboxLedMat.color.setHex(blink ? 0x22c55e : 0x86efac);
      this.upiSoundboxLedMat.emissive.setHex(0x22c55e);
      this.upiSoundboxLedMat.emissiveIntensity = blink ? 1.8 : 0.8;
    } else if (this.upiSoundboxLedMat) {
      this.upiSoundboxLedMat.color.setHex(0x38bdf8);
      this.upiSoundboxLedMat.emissive.setHex(0x0284c7);
      this.upiSoundboxLedMat.emissiveIntensity = 0.55;
    }

    // 6. Flying Notes & Coins (Drawer -> Change Mat OR Customer Cash -> Register)
    for (let i = this.flyingNotes.length - 1; i >= 0; i--) {
      const fn = this.flyingNotes[i];
      fn.t = Math.min(1, fn.t + dt / fn.duration);
      fn.mesh.position.lerpVectors(fn.startPos, fn.endPos, fn.t);
      fn.mesh.position.y += Math.sin(fn.t * Math.PI) * 0.22;
      if (fn.t >= 1) {
        if (fn.removeOnFinish) {
          this.flyingGroup.remove(fn.mesh);
        }
        this.flyingNotes.splice(i, 1);
      }
    }

    // 7. Animate Active Customer + 2 Waiting Queue Shoppers
    this.customerEnterX = THREE.MathUtils.damp(this.customerEnterX, this.customerTargetX, 4.5, dt);
    this.customerRig.root.position.set(this.customerEnterX, 0, -0.92);
    const walking = Math.abs(this.customerEnterX - this.customerTargetX) > 0.06;
    if (this.customerReactionTimer > 0) {
      this.customerReactionTimer = Math.max(0, this.customerReactionTimer - dt);
      if (this.customerReactionTimer === 0) this.customerReaction = 'idle';
    }
    const custAnim = walking
      ? 'walk'
      : this.customerReaction === 'happy'
        ? 'wave'
        : 'idle';
    const frame = evaluateAnimationFrame(custAnim, this.elapsed, this._zeroPose, 'right');
    if (this.customerReaction === 'handing') {
      frame.pose.rightShoulder.x = -55;
      frame.pose.rightElbow.x = -25;
    } else if (this.customerReaction === 'upset') {
      frame.pose.head.y = Math.sin(this.elapsed * 16) * 24;
    }
    this.customerRig.applyPose(frame.pose, frame.rootOffsetY, dt, false, false);

    // Queue customers step forward & wait patiently in line
    this.queueStepOffset = THREE.MathUtils.damp(this.queueStepOffset, 0, 3.8, dt);
    const queueWalking = this.queueStepOffset > 0.06;
    this.queueRigs.forEach((qRig, idx) => {
      const baseZ = -2.18 - idx * 1.18 - this.queueStepOffset;
      qRig.root.position.set(-0.24 - idx * 0.28, 0, baseZ);
      const qFrame = evaluateAnimationFrame(
        queueWalking ? 'walk' : 'idle',
        this.elapsed + (idx + 1) * 1.7,
        this._zeroPose,
        'right',
      );
      qRig.applyPose(qFrame.pose, qFrame.rootOffsetY, dt, false, false);
    });

    if (this.customerPhoneGroup.visible) {
      this.customerPhoneGroup.position.y = 1.24 + Math.sin(this.elapsed * 2.8) * 0.015;
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);
    this.customerRig.dispose();
    for (const qRig of this.queueRigs) qRig.dispose();
    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
    for (const t of this.ownedTexs) t.dispose();
    this.envTarget.dispose();
    this.renderer.dispose();
  }
}
