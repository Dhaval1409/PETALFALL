import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CameraPerspective, CarSkinId, SakuraVehicleId } from '../types/arena';
import { CAR_SKINS, SAKURA_VEHICLES, saveCarSkin } from '../types/arena';
import type {
  AccessoriesState,
  BodyType,
  FaceExpression,
  HairStyle,
} from '../types/rig';
import { createZeroPose } from '../types/rig';
import { evaluateAnimationFrame } from '../three/animations';
import { RobloxCharacterRig } from '../three/robloxRig';
import { SakuraVehicleManager } from '../three/sakuraVehicles';
import {
  buildVikikiWorld,
  evaluateVikikiAtmosphere,
  VIKIKI_FAST_TRAVEL_SPOTS,
  type VikikiInteractable,
  type VikikiTimePreset,
} from '../three/vikikiWorld';
import { disposeVikikiTextureCache } from '../three/vikikiTextures';
import {
  computeCameraSensitivityScale,
  computeTouchSensitivityRad,
  mobileInput,
  resetMobileInput,
} from '../three/mobileInputBus';
import { computeEffectivePixelRatio, type GraphicsSettings } from '../types/graphics';

export interface VikikiHudSnapshot {
  zoneName: string;
  phaseLabel: 'Summer Day' | 'Golden Sunset' | 'Coastal Night';
  perspective: CameraPerspective;
  activeVehicle: SakuraVehicleId | null;
  activeCarSkin: CarSkinId;
  speedKmh: number;
  isRidingTrain: boolean;
  isSitting: boolean;
  onSkyDeck: boolean;
  nearbyInteractable: VikikiInteractable | null;
  toastMessage: string | null;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  boostSecondsLeft: number;
  pointerLocked: boolean;
}

export interface VikikiCommandBridge {
  selectVehicle: (vehicle: SakuraVehicleId | null) => void;
  selectCarSkin: (skin: CarSkinId) => void;
  togglePerspective: () => void;
  triggerJump: () => void;
  triggerInteract: () => void;
  ringBikeBell: () => void;
  teleportToSpot: (spotId: string) => void;
  setBoostHeld: (active: boolean) => void;
  drawMinimap: (canvas: HTMLCanvasElement) => void;
  requestPointerLock: () => void;
}

export interface VikikiViewportProps {
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  faceExpression: FaceExpression;
  accessories: AccessoriesState;
  shirtSrc: string | null;
  pantsSrc: string | null;
  hairPhysics: boolean;
  audioMuted: boolean;
  timePreset: VikikiTimePreset;
  graphics: GraphicsSettings;
  onHudUpdate: (snapshot: VikikiHudSnapshot) => void;
  commandRef: MutableRefObject<VikikiCommandBridge | null>;
  onReady?: () => void;
}

const AVATAR_SCALE = 0.38;
const _zeroPose = createZeroPose();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveWish = new THREE.Vector3();
const _trainPos = new THREE.Vector3();
const _tppTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookAtPt = new THREE.Vector3();

const OMIKUJI_FORTUNES = [
  'Daikichi (Great Blessing) — Clear Pacific breezes & golden sunset ahead!',
  'Chukichi (Middle Blessing) — A scenic bicycle ride across Vikiki Bridge brings joy.',
  'Kichi (Good Fortune) — Catch the green Enoden coastal train at the crossing.',
  'Shokichi (Warm Luck) — Fresh ramen & iced Ramune await in Old Town Arcade.',
];

class VikikiSoundSynth {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(m: boolean) {
    this.muted = m;
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  playBell(freq = 1480, double = true) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const ring = (delay: number) => {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.55);
    };
    ring(0);
    if (double) ring(0.14);
  }

  playShrineBell() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 587.3, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12 / (i + 1), now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.85);
    });
  }

  playTrainChime() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  playPop() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export function VikikiViewport(props: VikikiViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef(props);
  propsRef.current = props;

  const rigRef = useRef<RobloxCharacterRig | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const soundRef = useRef<VikikiSoundSynth | null>(null);

  useEffect(() => {
    soundRef.current?.setMuted(props.audioMuted);
  }, [props.audioMuted]);

  useEffect(() => {
    rigRef.current?.setAccessories(props.accessories);
  }, [props.accessories]);

  useEffect(() => {
    const rig = rigRef.current;
    const renderer = rendererRef.current;
    if (!rig || !renderer) return;
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    void rig.applyAppearance(
      {
        bodyType: props.bodyType,
        skinColor: props.skinColor,
        hairStyle: props.hairStyle,
        hairColor: props.hairColor,
        faceExpression: props.faceExpression,
        shirtSrc: props.shirtSrc,
        pantsSrc: props.pantsSrc,
      },
      maxAniso,
    );
  }, [
    props.bodyType,
    props.skinColor,
    props.hairStyle,
    props.hairColor,
    props.faceExpression,
    props.shirtSrc,
    props.pantsSrc,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    resetMobileInput();

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const initialGfx = propsRef.current.graphics;
    const isMobileTouch =
      window.matchMedia?.('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && window.innerWidth < 1100);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isMobileTouch && initialGfx.preset !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      stencil: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(computeEffectivePixelRatio(initialGfx.resolutionScale, isSoftwareGl));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.setSize(width, height, false);
    const initialShadows = !isSoftwareGl && initialGfx.shadows !== 'off' && !isMobileTouch;
    renderer.shadowMap.enabled = initialShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), isMobileTouch ? 2 : 8);

    const initialAtmo = evaluateVikikiAtmosphere(propsRef.current.timePreset);
    renderer.toneMappingExposure = initialAtmo.exposure;

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(initialAtmo.skyHorizonHex);
    scene.background = bgColor;
    const fog = new THREE.FogExp2(initialAtmo.fogHex, 0.00058);
    scene.fog = fog;

    // Studio environment map for crisp metallic bike frames, lighthouse glass, and ocean reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.48;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(64, width / height, 0.15, 2200);
    scene.add(camera);

    const hemiLight = new THREE.HemisphereLight(
      initialAtmo.hemiSkyHex,
      initialAtmo.hemiGroundHex,
      initialAtmo.hemiIntensity,
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initialAtmo.sunHex, initialAtmo.sunIntensity);
    sunLight.position.set(initialAtmo.sunDir.x, initialAtmo.sunDir.y, initialAtmo.sunDir.z);
    sunLight.castShadow = initialShadows;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 420;
    sunLight.shadow.camera.left = -120;
    sunLight.shadow.camera.right = 120;
    sunLight.shadow.camera.top = 120;
    sunLight.shadow.camera.bottom = -120;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Build 1.6 km x 1.6 km Vikiki Coastal Open World!
    const world = buildVikikiWorld(maxAniso);
    scene.add(world.root);

    // Player Avatar Rig
    const playerRig = new RobloxCharacterRig();
    playerRig.root.scale.setScalar(AVATAR_SCALE);
    playerRig.setAccessories(propsRef.current.accessories);
    void playerRig.applyAppearance(
      {
        bodyType: propsRef.current.bodyType,
        skinColor: propsRef.current.skinColor,
        hairStyle: propsRef.current.hairStyle,
        hairColor: propsRef.current.hairColor,
        faceExpression: propsRef.current.faceExpression,
        shirtSrc: propsRef.current.shirtSrc,
        pantsSrc: propsRef.current.pantsSrc,
      },
      maxAniso,
    );
    scene.add(playerRig.root);
    rigRef.current = playerRig;

    // Rideable Coastal Vehicles (Bicycle, Scooter, Hoverboard, Coastal Car)
    const vehicleManager = new SakuraVehicleManager();
    scene.add(vehicleManager.group);

    const sound = new VikikiSoundSynth();
    sound.setMuted(propsRef.current.audioMuted);
    soundRef.current = sound;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Spawn at Iconic Shinkai Slope Overlook (facing South toward Bay, Enoden Train & Sea Candle!)
    const startSpot = VIKIKI_FAST_TRAVEL_SPOTS[0];
    const playerPos = new THREE.Vector3(
      startSpot.x,
      world.getGroundHeightAt(startSpot.x, startSpot.z),
      startSpot.z,
    );
    let velY = 0;
    let isGrounded = true;
    let yaw = startSpot.yaw; // 0 = looking South (+Z) down the coastal hill toward Vikiki Bay!
    let pitch = -0.1;
    let bodyYaw = yaw;
    let perspective: CameraPerspective = 'tpp';
    let activeVehicle: SakuraVehicleId | null = null;
    let activeCarSkin: CarSkinId = vehicleManager.getCarSkin();
    let vehicleSpeed = 0;
    let vehicleSteerVisual = 0;
    let vehicleWheelAngle = 0;
    let isRidingTrain = false;
    let isSitting = false;
    let sitYaw = 0;
    let ramuneBoostTimer = 0;
    let boostBtnHeld = false;
    let animTime = 0;
    let toastMessage: string | null = 'Welcome to Vikiki Coast (1.6 km × 1.6 km) — Ride a bike or board the Enoden train!';
    let toastTimer = 5.5;
    let pointerLocked = false;
    let draggingMouse = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let currentCamPos = new THREE.Vector3(playerPos.x, playerPos.y + 4, playerPos.z - 6);

    const showToast = (msg: string, sec = 4.0) => {
      toastMessage = msg;
      toastTimer = sec;
    };

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const code = e.code;
      keys.add(code);
      if (code === 'Space' && isGrounded && !isRidingTrain) {
        if (isSitting) {
          isSitting = false;
        } else {
          velY = activeVehicle ? 7.6 : 8.8;
          isGrounded = false;
        }
      } else if (code === 'KeyV') {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      } else if (code === 'KeyE') {
        performInteract();
      } else if (code === 'KeyB') {
        sound.playBell(1560, true);
        showToast('Ring-ring! Coastal bicycle bell', 1.8);
      } else if (code === 'Digit1') {
        selectVehicle(null);
      } else if (code === 'Digit2') {
        selectVehicle('cycle');
      } else if (code === 'Digit3') {
        selectVehicle('scooter');
      } else if (code === 'Digit4') {
        selectVehicle('hoverboard');
      } else if (code === 'Digit5') {
        selectVehicle('supercar');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    const selectVehicle = (v: SakuraVehicleId | null) => {
      if (isRidingTrain && v) {
        isRidingTrain = false;
      }
      isSitting = false;
      activeVehicle = activeVehicle === v ? null : v;
      vehicleSpeed = 0;
      vehicleManager.setActiveVehicle(activeVehicle);
      if (activeVehicle) {
        const displayName =
          activeVehicle === 'supercar'
            ? CAR_SKINS[activeCarSkin].name
            : SAKURA_VEHICLES[activeVehicle].name;
        sound.playBell(1320, false);
        showToast(`Mounted ${displayName} — Shift to boost, B for bell`, 2.8);
      } else {
        showToast('Walking on foot', 1.8);
      }
    };

    const selectCarSkin = (skinId: CarSkinId) => {
      if (!(skinId in CAR_SKINS)) return;
      activeCarSkin = skinId;
      vehicleManager.setCarSkin(skinId);
      saveCarSkin(skinId);
      showToast(`Car skin: ${CAR_SKINS[skinId].name}`, 2.4);
    };

    const performInteract = () => {
      if (isSitting) {
        isSitting = false;
        showToast('Stood up', 1.5);
        return;
      }
      const near = world.getNearbyInteractable(
        playerPos.x,
        playerPos.y,
        playerPos.z,
        isRidingTrain,
      );
      if (!near) return;

      if (near.kind === 'train') {
        if (isRidingTrain) {
          isRidingTrain = false;
          world.getTrainTransform(_trainPos);
          playerPos.set(_trainPos.x, 2.75, _trainPos.z + 5.2);
          showToast('Stepped off the Vikiki-Enoden Coastal Train', 2.6);
        } else {
          activeVehicle = null;
          vehicleManager.setActiveVehicle(null);
          isRidingTrain = true;
          sound.playTrainChime();
          showToast('All aboard the Vikiki-Enoden Coastal Line! Press E to exit anytime.', 3.6);
        }
      } else if (near.kind === 'bike_rack') {
        isSitting = false;
        isRidingTrain = false;
        activeVehicle = 'cycle';
        vehicleSpeed = 0;
        vehicleManager.setActiveVehicle('cycle');
        sound.playBell(1520, true);
        showToast('Grabbed a Coastal Cruiser Bicycle! Pedal down toward Vikiki Bay.', 3.2);
      } else if (near.kind === 'shrine_bell') {
        sound.playShrineBell();
        const fortune = OMIKUJI_FORTUNES[Math.floor(Math.random() * OMIKUJI_FORTUNES.length)];
        showToast(`Omikuji Fortune: ${fortune}`, 5.2);
      } else if (near.kind === 'harbor_bell') {
        sound.playShrineBell();
        showToast('Harbor fog bell echoes across West Cape Marina & Vikiki Bay!', 3.8);
      } else if (near.kind === 'vending') {
        sound.playPop();
        ramuneBoostTimer = 25;
        showToast('Cold Ramune Soda! +35% sprint & cycling boost for 25s', 3.6);
      } else if (near.kind === 'cafe') {
        sound.playPop();
        ramuneBoostTimer = 30;
        showToast(`${near.label} — ${near.detail}`, 4.2);
      } else if (near.kind === 'bench') {
        activeVehicle = null;
        vehicleManager.setActiveVehicle(null);
        isSitting = true;
        playerPos.set(near.x, near.y, near.z);
        sitYaw = near.sitYaw ?? 0;
        bodyYaw = sitYaw;
        yaw = sitYaw;
        showToast('Relaxing with a coastal breeze — Move or press Space / E to stand up', 3.4);
      } else if (near.kind === 'seacandle_up') {
        activeVehicle = null;
        vehicleManager.setActiveVehicle(null);
        playerPos.set(0, 82.1, 445 - 6.5);
        velY = 0;
        yaw = Math.PI; // Look back over the 330m Sea Bridge, crescent bay & coastal hillside!
        pitch = -0.14;
        sound.playTrainChime();
        showToast('Welcome to the 82m Sea Candle Sky Observatory! 360° Vikiki panorama.', 4.5);
      } else if (near.kind === 'seacandle_down') {
        playerPos.set(0, world.getGroundHeightAt(0, 424), 424);
        velY = 0;
        sound.playPop();
        showToast('Returned to Vikiki-Enoshima Island Summit Plaza', 2.8);
      }
    };

    const teleportToSpot = (spotId: string) => {
      const sp = world.fastTravelSpots.find((s) => s.id === spotId);
      if (!sp) return;
      isRidingTrain = false;
      isSitting = false;
      velY = 0;
      const gy = world.getGroundHeightAt(sp.x, sp.z);
      playerPos.set(sp.x, gy + 0.15, sp.z);
      yaw = sp.yaw;
      bodyYaw = sp.yaw;
      pitch = -0.08;
      sound.playPop();
      showToast(`Fast traveled to ${sp.name}`, 2.8);
    };

    // Mouse Look (Pointer Lock OR Click-and-Drag fallback)
    const onPointerLockChange = () => {
      pointerLocked = document.pointerLockElement === renderer.domElement;
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        draggingMouse = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    };
    const onMouseUp = () => {
      draggingMouse = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      const sensScale = computeCameraSensitivityScale(propsRef.current.graphics.cameraSensitivity);
      if (pointerLocked) {
        yaw -= e.movementX * 0.0024 * sensScale;
        pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022 * sensScale, -1.15, 1.15);
      } else if (draggingMouse) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        yaw -= dx * 0.0042 * sensScale;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.0038 * sensScale, -1.15, 1.15);
      }
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);

    // Expose live Command Bridge to VikikiHud
    propsRef.current.commandRef.current = {
      selectVehicle,
      selectCarSkin,
      togglePerspective: () => {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      },
      triggerJump: () => {
        if (isSitting) {
          isSitting = false;
        } else if (isGrounded && !isRidingTrain) {
          velY = activeVehicle ? 7.6 : 8.8;
          isGrounded = false;
        }
      },
      triggerInteract: performInteract,
      ringBikeBell: () => {
        sound.playBell(1560, true);
        showToast('Ring-ring! Coastal bicycle bell', 1.8);
      },
      teleportToSpot,
      setBoostHeld: (active) => {
        boostBtnHeld = active;
      },
      drawMinimap: (canvas) => {
        world.drawMinimap(canvas, playerPos.x, playerPos.z, yaw);
      },
      requestPointerLock: () => {
        renderer.domElement.requestPointerLock?.();
      },
    };

    // Viewport Resize Sync
    let viewW = width;
    let viewH = height;
    const syncSize = () => {
      const nextW = Math.max(1, container.clientWidth || window.innerWidth);
      const nextH = Math.max(1, container.clientHeight || window.innerHeight);
      if (nextW === viewW && nextH === viewH) return;
      viewW = nextW;
      viewH = nextH;
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH, false);
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    window.addEventListener('resize', syncSize);

    // Atmosphere smooth color targets
    const _tBg = new THREE.Color(initialAtmo.skyHorizonHex);
    const _tFog = new THREE.Color(initialAtmo.fogHex);
    const _tHemiSky = new THREE.Color(initialAtmo.hemiSkyHex);
    const _tHemiGnd = new THREE.Color(initialAtmo.hemiGroundHex);
    const _tSun = new THREE.Color(initialAtmo.sunHex);
    let lastAtmoPoll = performance.now();
    let lastPreset = propsRef.current.timePreset;
    let targetAtmo = initialAtmo;

    // Main Render Loop (with Software WebGL fence pacing)
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastHudPush = 0;
    let notifiedReady = false;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (toastTimer > 0) {
        toastTimer = Math.max(0, toastTimer - dt);
        if (toastTimer === 0) toastMessage = null;
      }
      if (ramuneBoostTimer > 0) {
        ramuneBoostTimer = Math.max(0, ramuneBoostTimer - dt);
      }

      // Mobile look deltas from shared mobileInputBus
      if (mobileInput.lookDeltaX !== 0 || mobileInput.lookDeltaY !== 0) {
        const touchRad = computeTouchSensitivityRad(propsRef.current.graphics.cameraSensitivity, 1);
        yaw -= mobileInput.lookDeltaX * touchRad;
        pitch = THREE.MathUtils.clamp(pitch - mobileInput.lookDeltaY * touchRad, -1.15, 1.15);
        mobileInput.lookDeltaX = 0;
        mobileInput.lookDeltaY = 0;
      }

      // Poll & smoothly transition Time-of-Day atmosphere (Summer Day / Golden Sunset / Coastal Night)
      const preset = propsRef.current.timePreset;
      if (preset !== lastPreset || now - lastAtmoPoll >= 2000) {
        lastPreset = preset;
        lastAtmoPoll = now;
        targetAtmo = evaluateVikikiAtmosphere(preset);
        _tBg.setHex(targetAtmo.skyHorizonHex);
        _tFog.setHex(targetAtmo.fogHex);
        _tHemiSky.setHex(targetAtmo.hemiSkyHex);
        _tHemiGnd.setHex(targetAtmo.hemiGroundHex);
        _tSun.setHex(targetAtmo.sunHex);
      }
      const atmoBlend = 1 - Math.exp(-3.2 * dt);
      bgColor.lerp(_tBg, atmoBlend);
      fog.color.lerp(_tFog, atmoBlend);
      hemiLight.color.lerp(_tHemiSky, atmoBlend);
      hemiLight.groundColor.lerp(_tHemiGnd, atmoBlend);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetAtmo.hemiIntensity, 3.2, dt);
      sunLight.color.lerp(_tSun, atmoBlend);
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, targetAtmo.sunIntensity, 3.2, dt);
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetAtmo.exposure,
        3.2,
        dt,
      );

      // Compute directional movement input (Keyboard + Mobile Joystick)
      let inFwd = 0;
      let inRight = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inFwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inFwd -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inRight += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inRight -= 1;
      if (Math.abs(mobileInput.moveY) > 0.04 || Math.abs(mobileInput.moveX) > 0.04) {
        inFwd += mobileInput.moveY;
        inRight += mobileInput.moveX;
      }
      const hasMoveInput = Math.hypot(inFwd, inRight) > 0.08;
      if (isSitting && hasMoveInput) {
        isSitting = false;
      }

      const sprintHeld =
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight') ||
        boostBtnHeld ||
        mobileInput.sprinting;
      const ramuneMult = ramuneBoostTimer > 0 ? 1.35 : 1.0;

      // Update Player Movement / Vehicle / Train Riding
      let speedMps = 0;
      if (isRidingTrain) {
        const tr = world.getTrainTransform(_trainPos);
        // Sit on scenic open roof / cab deck of Enoden coastal train!
        playerPos.set(_trainPos.x, _trainPos.y + 3.85, _trainPos.z);
        bodyYaw = tr.yaw;
        speedMps = tr.speed;
        vehicleSpeed = 0;
      } else if (isSitting) {
        velY = 0;
        isGrounded = true;
        speedMps = 0;
        bodyYaw = sitYaw;
      } else {
        _camForward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
        _camRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
        _moveWish
          .set(0, 0, 0)
          .addScaledVector(_camForward, inFwd)
          .addScaledVector(_camRight, inRight);
        if (_moveWish.lengthSq() > 1) _moveWish.normalize();

        if (activeVehicle) {
          const spec = SAKURA_VEHICLES[activeVehicle];
          const maxSpd = (sprintHeld ? spec.boostSpeed : spec.maxSpeed) * ramuneMult;
          if (_moveWish.lengthSq() > 0.01) {
            const wishYaw = Math.atan2(_moveWish.x, _moveWish.z);
            let diff = wishYaw - bodyYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            bodyYaw += diff * Math.min(1, spec.turnRate * dt);
            vehicleSteerVisual = THREE.MathUtils.damp(
              vehicleSteerVisual,
              THREE.MathUtils.clamp(diff * 1.4, -0.55, 0.55),
              10,
              dt,
            );
            vehicleSpeed = THREE.MathUtils.damp(vehicleSpeed, maxSpd, 4.5, dt);
          } else {
            vehicleSteerVisual = THREE.MathUtils.damp(vehicleSteerVisual, 0, 8, dt);
            vehicleSpeed = THREE.MathUtils.damp(vehicleSpeed, 0, 5.2, dt);
          }
          playerPos.x += Math.sin(bodyYaw) * vehicleSpeed * dt;
          playerPos.z += Math.cos(bodyYaw) * vehicleSpeed * dt;
          speedMps = Math.abs(vehicleSpeed);
          vehicleWheelAngle += vehicleSpeed * dt * 2.1;
        } else {
          const walkSpd = (sprintHeld ? 13.8 : 7.8) * ramuneMult;
          if (_moveWish.lengthSq() > 0.01) {
            const wishYaw = Math.atan2(_moveWish.x, _moveWish.z);
            let diff = wishYaw - bodyYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            bodyYaw += diff * Math.min(1, 12 * dt);
            playerPos.x += _moveWish.x * walkSpd * dt;
            playerPos.z += _moveWish.z * walkSpd * dt;
            speedMps = walkSpd * _moveWish.length();
          }
        }

        // Gravity & Grounding on terrain, bridge, piers, and Sea Candle sky deck
        velY -= 22.0 * dt;
        playerPos.y += velY * dt;
        world.resolveHorizontalCollision(
          playerPos,
          activeVehicle ? SAKURA_VEHICLES[activeVehicle].collisionRadius : 0.48,
        );
        const groundY = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y);
        if (playerPos.y <= groundY) {
          playerPos.y = groundY;
          velY = 0;
          isGrounded = true;
        } else if (playerPos.y - groundY < 0.45 && velY <= 0) {
          // Smooth downhill slope hugging so cycling down Shinkai Slope never bounces!
          playerPos.y = groundY;
          velY = 0;
          isGrounded = true;
        } else {
          isGrounded = false;
        }
      }

      // Animate Character Rig & Rideable Vehicle Model
      animTime += dt;
      if (activeVehicle && !isRidingTrain) {
        if (vehicleManager.getActiveVehicle() !== activeVehicle) {
          vehicleManager.setActiveVehicle(activeVehicle);
        }
        const riderPose = vehicleManager.update(
          dt,
          playerPos,
          bodyYaw,
          vehicleSpeed,
          vehicleSteerVisual,
          sprintHeld && vehicleSpeed > 3,
        );
        if (riderPose) {
          playerRig.root.position.set(
            playerPos.x + Math.sin(bodyYaw) * riderPose.worldOffsetForward,
            playerPos.y + riderPose.worldOffsetY,
            playerPos.z + Math.cos(bodyYaw) * riderPose.worldOffsetForward,
          );
          playerRig.root.rotation.set(0, bodyYaw, 0);
          playerRig.applyPose(
            riderPose.pose,
            riderPose.rootOffsetY,
            dt,
            propsRef.current.hairPhysics,
            false,
            {
              offsetX: riderPose.rootOffsetX,
              offsetZ: riderPose.rootOffsetZ,
              pitchX: riderPose.rootPitchX,
              yawY: riderPose.rootYawY,
            },
          );
        }
        playerRig.root.visible = perspective === 'tpp';
      } else {
        vehicleManager.setActiveVehicle(null);
        playerRig.root.position.copy(playerPos);
        playerRig.root.rotation.set(0, bodyYaw, 0);
        const animName = isSitting
          ? 'campfireSit'
          : !isGrounded
            ? 'jump'
            : speedMps > 9.5
              ? 'run'
              : speedMps > 0.6
                ? 'walk'
                : 'idle';
        const frame = evaluateAnimationFrame(animName, animTime, _zeroPose, 'right');
        playerRig.applyPose(frame.pose, frame.rootOffsetY, dt, propsRef.current.hairPhysics, false);
        playerRig.root.visible = perspective === 'tpp';
      }

      // Smooth Chase / First-Person Camera
      if (perspective === 'fpp') {
        camera.position.set(playerPos.x, playerPos.y + 1.62, playerPos.z);
        _lookAtPt.set(
          playerPos.x + Math.sin(yaw) * Math.cos(pitch) * 18,
          playerPos.y + 1.62 + Math.sin(pitch) * 18,
          playerPos.z + Math.cos(yaw) * Math.cos(pitch) * 18,
        );
        camera.lookAt(_lookAtPt);
      } else {
        const camDist = activeVehicle
          ? SAKURA_VEHICLES[activeVehicle].cameraDist
          : isRidingTrain
            ? 8.5
            : 5.2;
        const camHeight = activeVehicle ? 2.45 : isRidingTrain ? 3.2 : 2.1;
        _tppTarget.set(playerPos.x, playerPos.y + camHeight, playerPos.z);
        const horizDist = Math.cos(pitch) * camDist;
        _camGoal.set(
          _tppTarget.x - Math.sin(yaw) * horizDist,
          _tppTarget.y - Math.sin(pitch) * camDist,
          _tppTarget.z - Math.cos(yaw) * horizDist,
        );
        const camGround = world.getGroundHeightAt(_camGoal.x, _camGoal.z, _camGoal.y);
        if (_camGoal.y < camGround + 0.55) _camGoal.y = camGround + 0.55;
        currentCamPos.x = THREE.MathUtils.damp(currentCamPos.x, _camGoal.x, 10, dt);
        currentCamPos.y = THREE.MathUtils.damp(currentCamPos.y, _camGoal.y, 10, dt);
        currentCamPos.z = THREE.MathUtils.damp(currentCamPos.z, _camGoal.z, 10, dt);
        camera.position.copy(currentCamPos);
        camera.lookAt(_tppTarget);
      }

      // Dynamic FOV widening when cycling/driving fast!
      const targetFov = activeVehicle ? 64 + Math.min(12, speedMps * 0.28) : 64;
      if (Math.abs(camera.fov - targetFov) > 0.08) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
        camera.updateProjectionMatrix();
      }

      // Update Vikiki 1.6 km Coastal World (ocean waves, Enoden train, crossing gates, clouds, seagulls)
      world.update(dt, elapsed, camera.position, targetAtmo, sunLight);

      renderer.render(scene, camera);

      if (!notifiedReady) {
        notifiedReady = true;
        propsRef.current.onReady?.();
      }

      // Push throttled HUD updates (~10Hz)
      if (now - lastHudPush >= 100) {
        lastHudPush = now;
        const nearby = world.getNearbyInteractable(
          playerPos.x,
          playerPos.y,
          playerPos.z,
          isRidingTrain,
        );
        propsRef.current.onHudUpdate({
          zoneName: world.getZoneName(playerPos.x, playerPos.z),
          phaseLabel: targetAtmo.phaseLabel,
          perspective,
          activeVehicle,
          activeCarSkin,
          speedKmh: Math.round(speedMps * 3.6),
          isRidingTrain,
          isSitting,
          onSkyDeck: playerPos.y >= 78,
          nearbyInteractable: nearby,
          toastMessage,
          playerX: playerPos.x,
          playerY: playerPos.y,
          playerZ: playerPos.z,
          playerYaw: yaw,
          boostSecondsLeft: Math.ceil(ramuneBoostTimer),
          pointerLocked,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('resize', syncSize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      propsRef.current.commandRef.current = null;
      sound.dispose();
      vehicleManager.dispose();
      playerRig.dispose();
      world.dispose();
      disposeVikikiTextureCache();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0a1324] text-sky-100 z-20">
          <div className="text-center space-y-2 px-6">
            <p className="font-display text-lg font-semibold">Vikiki 3D Viewport Suspended</p>
            <p className="text-sm text-sky-200/75">
              Restoring WebGL automatically. Reload if it does not resume.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
