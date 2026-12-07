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
import {
  SakuraVehicleManager,
  type CarPhysicsDriveTelemetry,
  type VehicleTerrainSlope,
} from '../three/sakuraVehicles';
import { RealisticCarPhysics, VehicleTerrainFollower } from '../three/carPhysicsEngine';
import { CarAudioSynth } from '../three/carAudioSynth';
import { CARS } from '../three/vehicles/carCatalog';
import { getStudioVehicleDriveProfile } from '../three/vehicles/skinApplier';
import type { CarId, CarSkinConfig } from '../three/vehicles/types';
import {
  buildVikikiWorld,
  evaluateVikikiAtmosphere,
  VIKIKI_FAST_TRAVEL_SPOTS,
  VIKIKI_WORLD_HALF,
  type ShaderStyle,
  type VikikiInteractable,
  type VikikiTimePreset,
} from '../three/vikikiWorld';
import { createCoastalPostPipeline } from '../three/vikiki/postProcessing';
import {
  computeCameraSensitivityScale,
  computeTouchSensitivityRad,
  mobileDriveInput,
  mobileInput,
  resetMobileInput,
} from '../three/mobileInputBus';
import { computeEffectivePixelRatio, type GraphicsSettings } from '../types/graphics';

export interface VikikiHudSnapshot {
  zoneName: string;
  phaseLabel: 'Summer Day' | 'Coastal Morning' | 'Golden Sunset' | 'Coastal Night';
  shaderStyle: ShaderStyle;
  perspective: CameraPerspective;
  activeVehicle: SakuraVehicleId | null;
  activeCarSkin: CarSkinId;
  activeCarId?: CarId;
  activeCarSkinConfig?: CarSkinConfig;
  speedKmh: number;
  carGear?: number; // 0 = R, 1..6
  carRpm?: number; // 0..1
  carDrifting?: boolean;
  isRidingTrain: boolean;
  isSitting: boolean;
  isSwimming?: boolean;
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
  selectStudioVehicle: (carId: CarId, skin?: CarSkinConfig) => void;
  updateStudioSkin: (patch: Partial<CarSkinConfig>) => void;
  cycleShaderStyle: () => void;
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
  const carAudioRef = useRef<CarAudioSynth | null>(null);

  useEffect(() => {
    soundRef.current?.setMuted(props.audioMuted);
    carAudioRef.current?.setMuted(props.audioMuted);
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
      antialias: !isSoftwareGl && initialGfx.preset !== 'low',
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

    const maxAniso = Math.min(
      renderer.capabilities.getMaxAnisotropy(),
      initialGfx.preset === 'low' ? 4 : 16,
    );

    const initialAtmo = evaluateVikikiAtmosphere(propsRef.current.timePreset);
    renderer.toneMappingExposure = initialAtmo.exposure;

    const scene = new THREE.Scene();

    // Studio environment map for crisp metallic paint & glass (strictly 0 on world at night so roads never glare!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity =
      0.16 * initialAtmo.dayFactor + 0.08 * initialAtmo.sunsetFactor;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(64, width / height, 0.15, 2800);
    scene.add(camera);

    // Build 2 km x 2 km Shiozaki / Vikiki Coastal Open World (owns sky dome, fog & directional/hemi/bounce lights)
    const world = buildVikikiWorld(scene, renderer, isSoftwareGl, {
      qualityTier: initialGfx.preset,
      isMobileTouch,
      shadowsEnabled: initialShadows,
    });
    world.setAtmosphere(initialAtmo.tod);

    const postPipeline = createCoastalPostPipeline(
      renderer,
      scene,
      camera,
      width,
      height,
      isSoftwareGl,
    );
    let shaderStyle: ShaderStyle =
      isSoftwareGl || isMobileTouch || initialGfx.preset === 'low' ? 'original' : 'realistic';
    world.setShaderStyle(shaderStyle);
    postPipeline.setShaderStyle(shaderStyle);
    postPipeline.setAtmosphere(initialAtmo.tod, world.getSunPosition());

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

    // Rideable Coastal Vehicles (Bicycle, Scooter, Hoverboard, GT-R, Mustang, Supercar)
    const vehicleManager = new SakuraVehicleManager();
    vehicleManager.setEnvironmentMap(
      envRT.texture,
      0.92 * initialAtmo.dayFactor + 0.68 * initialAtmo.sunsetFactor + 0.4 * initialAtmo.nightFactor,
    );
    scene.add(vehicleManager.group);
    scene.add(vehicleManager.smokeGroup);

    const carPhysics = new RealisticCarPhysics();
    const carAudio = new CarAudioSynth();
    carAudio.setMuted(propsRef.current.audioMuted);
    carAudioRef.current = carAudio;

    const sound = new VikikiSoundSynth();
    sound.setMuted(propsRef.current.audioMuted);
    soundRef.current = sound;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Spawn at Iconic Anime Bay Overlook (facing South toward Shiozaki Bay, Enoden Tram & Enomura Island!)
    const startSpot = VIKIKI_FAST_TRAVEL_SPOTS[0];
    const startY =
      startSpot.preserveY && startSpot.y !== undefined
        ? startSpot.y
        : world.getGroundHeightAt(startSpot.x, startSpot.z, startSpot.y);
    const playerPos = new THREE.Vector3(startSpot.x, startY, startSpot.z);
    let velY = 0;
    let isGrounded = true;
    let isSwimming = false;
    let wasCameraUnderwater = false;
    let yaw = startSpot.yaw;
    let pitch = startSpot.pitch ?? -0.105;
    const terrainFollower = new VehicleTerrainFollower();
    let bodyYaw = yaw;
    let perspective: CameraPerspective = 'tpp';
    let activeVehicle: SakuraVehicleId | null = null;
    let activeCarSkin: CarSkinId = vehicleManager.getCarSkin();
    let vehicleSpeed = 0;
    let vehicleSteerVisual = 0;
    let vehicleVisualY = playerPos.y;
    let lastSlopeSin = 0;
    let lastManualLookMs = 0;
    let carHudGear = 1;
    let carHudRpm = 0.14;
    let carHudDrifting = false;
    const vehicleSlopeScratch: VehicleTerrainSlope = { pitch: 0, roll: 0 };
    const _vehicleVisualPos = new THREE.Vector3();
    const _riderOffsetScratch = new THREE.Vector3();
    const carTelemetryScratch: CarPhysicsDriveTelemetry = {
      signedSpeed: 0,
      steerVisual: 0,
      isBraking: false,
      driftIntensity: 0,
      burnoutIntensity: 0,
      suspPitch: 0,
      suspRoll: 0,
      suspHeave: 0,
      terrainPitch: 0,
      terrainRoll: 0,
    };
    const isFourWheelCarId = (v: SakuraVehicleId | null): boolean =>
      v === 'gtr' || v === 'mustang' || v === 'supercar';
    let isRidingTrain = false;
    let isSitting = false;
    let sitYaw = 0;
    let ramuneBoostTimer = 0;
    let boostBtnHeld = false;
    let animTime = 0;
    let toastMessage: string | null =
      'Welcome to Vikiki Coast (2 km × 2 km) — Explore 45 roads, University, Downtown & Shiozaki Bay!';
    let toastTimer = 5.5;
    let pointerLocked = false;
    let draggingMouse = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    const currentCamPos = new THREE.Vector3(
      playerPos.x - Math.sin(yaw) * 5.2,
      playerPos.y + 2.6,
      playerPos.z - Math.cos(yaw) * 5.2,
    );
    const smoothedLookTarget = new THREE.Vector3(playerPos.x, playerPos.y + 2.1, playerPos.z);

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
        } else if (!isFourWheelCarId(activeVehicle)) {
          // For 4-wheel cars, Space is Handbrake Drift!
          velY = activeVehicle ? 7.6 : 8.8;
          isGrounded = false;
        }
      } else if (code === 'KeyV') {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      } else if (code === 'KeyE') {
        performInteract();
      } else if (code === 'KeyB') {
        sound.playBell(1560, true);
        showToast('Ring-ring! Coastal horn', 1.8);
      } else if (code === 'Digit1') {
        selectVehicle(null);
      } else if (code === 'Digit2') {
        selectVehicle('cycle');
      } else if (code === 'Digit3') {
        selectVehicle('scooter');
      } else if (code === 'Digit4') {
        selectVehicle('hoverboard');
      } else if (code === 'Digit5') {
        selectVehicle('gtr');
      } else if (code === 'Digit6') {
        selectVehicle('mustang');
      } else if (code === 'Digit7') {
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
      terrainFollower.reset(playerPos.y);
      vehicleVisualY = playerPos.y;
      lastSlopeSin = 0;
      if (isFourWheelCarId(activeVehicle)) {
        carPhysics.reset(bodyYaw, 0, 0);
      }
      vehicleManager.setActiveVehicle(activeVehicle);
      if (activeVehicle) {
        const displayName =
          activeVehicle === 'mustang'
            ? CAR_SKINS[vehicleManager.getMustangSkin()].name
            : SAKURA_VEHICLES[activeVehicle].name;
        sound.playBell(1320, false);
        showToast(
          isFourWheelCarId(activeVehicle)
            ? `${displayName} — W/S Throttle & Brake · A/D Steer · Space Drift · Shift Nitro`
            : `Mounted ${displayName} — Shift to boost, B for bell`,
          3.2,
        );
      } else {
        showToast('Walking on foot', 1.8);
      }
    };

    const selectCarSkin = (skinId: CarSkinId) => {
      if (!(skinId in CAR_SKINS)) return;
      activeCarSkin = skinId;
      vehicleManager.setCarSkin(skinId);
      saveCarSkin(skinId);
      const targetVehicle = CAR_SKINS[skinId].vehicleId;
      if (activeVehicle !== targetVehicle) {
        isRidingTrain = false;
        isSitting = false;
        activeVehicle = targetVehicle;
        carPhysics.reset(bodyYaw, carPhysics.vx, carPhysics.vz);
        vehicleManager.setActiveVehicle(targetVehicle, true);
      }
      showToast(`Car skin: ${CAR_SKINS[skinId].name}`, 2.4);
    };

    const selectStudioVehicle = (carId: CarId, skinOverride?: CarSkinConfig) => {
      if (!(carId in CARS)) return;
      isRidingTrain = false;
      isSitting = false;
      const wasCar = isFourWheelCarId(activeVehicle);
      vehicleManager.setStudioVehicle(carId, skinOverride);
      activeVehicle = vehicleManager.getActiveVehicle();
      terrainFollower.reset(playerPos.y);
      vehicleVisualY = playerPos.y;
      lastSlopeSin = 0;
      if (!wasCar) {
        carPhysics.reset(bodyYaw, 0, 0);
      } else {
        carPhysics.reset(bodyYaw, carPhysics.vx, carPhysics.vz);
      }
      const meta = CARS[carId];
      sound.playBell(1320, false);
      showToast(
        `${meta.fullName} (${meta.horsepower}) — W/S Gas & Brake · A/D Steer · Space Drift · Shift Boost`,
        3.4,
      );
    };

    const updateStudioSkin = (patch: Partial<CarSkinConfig>) => {
      const nextSkin: CarSkinConfig = { ...vehicleManager.getActiveStudioSkin(), ...patch };
      vehicleManager.applyStudioSkin(nextSkin);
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
          const exitY = world.getGroundHeightAt(_trainPos.x, _trainPos.z + 5.2, _trainPos.y + 1.5);
          playerPos.set(_trainPos.x, exitY + 0.15, _trainPos.z + 5.2);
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
        showToast('Harbor fog bell echoes across Shiozaki Harbor & Bay!', 3.8);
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
      }
    };

    const teleportToSpot = (spotId: string) => {
      const sp = world.fastTravelSpots.find((s) => s.id === spotId);
      if (!sp) return;
      isRidingTrain = false;
      isSitting = false;
      velY = 0;
      const targetY =
        sp.preserveY && sp.y !== undefined
          ? sp.y
          : world.getGroundHeightAt(sp.x, sp.z, sp.y) + 0.15;
      playerPos.set(sp.x, targetY, sp.z);
      yaw = sp.yaw;
      bodyYaw = sp.yaw;
      pitch = sp.pitch ?? -0.08;
      if (isFourWheelCarId(activeVehicle)) {
        carPhysics.reset(bodyYaw, 0, 0);
      }
      currentCamPos.set(
        playerPos.x - Math.sin(yaw) * 5.2,
        playerPos.y + 2.4,
        playerPos.z - Math.cos(yaw) * 5.2,
      );
      sound.playPop();
      showToast(`Fast traveled to ${sp.name}`, 2.8);
    };

    const cycleShaderStyle = () => {
      shaderStyle =
        shaderStyle === 'realistic'
          ? 'aesthetic'
          : shaderStyle === 'aesthetic'
            ? 'original'
            : 'realistic';
      world.setShaderStyle(shaderStyle);
      postPipeline.setShaderStyle(shaderStyle);
      const label =
        shaderStyle === 'realistic'
          ? 'Natural Coastal Film'
          : shaderStyle === 'aesthetic'
            ? 'Aesthetic Dreamy Glow'
            : 'Classic Fast PBR';
      showToast(`Visual Style: ${label}`, 2.4);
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
        if (Math.abs(e.movementX) > 1 || Math.abs(e.movementY) > 1) {
          lastManualLookMs = performance.now();
        }
      } else if (draggingMouse) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        yaw -= dx * 0.0042 * sensScale;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.0038 * sensScale, -1.15, 1.15);
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          lastManualLookMs = performance.now();
        }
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
      selectStudioVehicle,
      updateStudioSkin,
      cycleShaderStyle,
      togglePerspective: () => {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      },
      triggerJump: () => {
        if (isSitting) {
          isSitting = false;
        } else if (isGrounded && !isRidingTrain && !isFourWheelCarId(activeVehicle)) {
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
      postPipeline.setSize(viewW, viewH, renderer.getPixelRatio());
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    window.addEventListener('resize', syncSize);

    // Atmosphere poll state
    let lastAtmoPoll = performance.now();
    let lastPreset = propsRef.current.timePreset;
    let lastAppliedTod = initialAtmo.tod;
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
        lastManualLookMs = now;
        mobileInput.lookDeltaX = 0;
        mobileInput.lookDeltaY = 0;
      }

      // Poll & transition Time-of-Day atmosphere (Summer Day / Coastal Morning / Golden Sunset / Coastal Night)
      const preset = propsRef.current.timePreset;
      if (preset !== lastPreset || now - lastAtmoPoll >= 2000) {
        lastPreset = preset;
        lastAtmoPoll = now;
        targetAtmo = evaluateVikikiAtmosphere(preset);
        if (targetAtmo.tod !== lastAppliedTod) {
          lastAppliedTod = targetAtmo.tod;
          world.setAtmosphere(targetAtmo.tod);
          postPipeline.setAtmosphere(targetAtmo.tod, world.getSunPosition());
        }
      }
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetAtmo.exposure,
        3.2,
        dt,
      );
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        0.16 * targetAtmo.dayFactor + 0.08 * targetAtmo.sunsetFactor,
        3.2,
        dt,
      );
      vehicleManager.setEnvironmentIntensityScale(
        0.92 * targetAtmo.dayFactor + 0.68 * targetAtmo.sunsetFactor + 0.4 * targetAtmo.nightFactor,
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
      const hasMoveInput = Math.hypot(inFwd, inRight) > 0.08 || mobileDriveInput.active;
      if (isSitting && hasMoveInput) {
        isSitting = false;
      }

      const sprintHeld =
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight') ||
        boostBtnHeld ||
        mobileInput.sprinting ||
        mobileDriveInput.boost;
      const ramuneMult = ramuneBoostTimer > 0 ? 1.35 : 1.0;

      // Update Player Movement / Vehicle / Train Riding
      let speedMps = 0;
      let usingRealisticCarPhys = false;
      const prevCarX = playerPos.x;
      const prevCarZ = playerPos.z;
      const wasGrounded = isGrounded;
      const prevVelY = velY;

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

        if (activeVehicle && isFourWheelCarId(activeVehicle)) {
          usingRealisticCarPhys = true;
          const driveProfile = getStudioVehicleDriveProfile(vehicleManager.getActiveCarId());
          const throttleCmd = THREE.MathUtils.clamp(
            Math.max(inFwd, mobileDriveInput.throttle),
            0,
            1,
          );
          const brakeCmd = THREE.MathUtils.clamp(
            Math.max(-inFwd, mobileDriveInput.brake),
            0,
            1,
          );
          const steerCmd = THREE.MathUtils.clamp(-inRight + mobileDriveInput.steer, -1, 1); // +1 = Left (A), -1 = Right (D)
          const handbrakeHeld = keys.has('Space') || mobileDriveInput.handbrake;
          const carFrame = carPhysics.step(dt, playerPos.x, playerPos.z, isGrounded, {
            throttle: throttleCmd,
            brake: brakeCmd,
            steer: steerCmd,
            handbrake: handbrakeHeld,
            boost: sprintHeld,
            maxSpeed: driveProfile.maxSpeed * ramuneMult,
            boostSpeed: driveProfile.boostSpeed * ramuneMult,
            accel: driveProfile.accel,
            slopeSin: lastSlopeSin,
          });
          playerPos.x = carFrame.posX;
          playerPos.z = carFrame.posZ;
          bodyYaw = carFrame.heading;
          vehicleSpeed = carFrame.forwardSpeed;
          vehicleSteerVisual = carFrame.steerVisual;
          mobileDriveInput.liveSteerFeedback = carFrame.steerVisual;
          speedMps = carFrame.speedAbs;
          carHudGear = carFrame.gear;
          carHudRpm = carFrame.rpm;
          carHudDrifting = carFrame.isDrifting;

          carTelemetryScratch.signedSpeed = carFrame.forwardSpeed;
          carTelemetryScratch.steerVisual = carFrame.steerVisual;
          carTelemetryScratch.isBraking = carFrame.isBraking;
          carTelemetryScratch.driftIntensity = carFrame.driftIntensity;
          carTelemetryScratch.burnoutIntensity = carFrame.burnoutIntensity;
          carTelemetryScratch.suspPitch = carFrame.suspPitch;
          carTelemetryScratch.suspRoll = carFrame.suspRoll;
          carTelemetryScratch.suspHeave = carFrame.suspHeave;

          // Engine + turbo/V8 + tire screech audio!
          const audioProfile = driveProfile.soundProfile;
          carAudio.update(
            true,
            audioProfile,
            carFrame.rpm,
            throttleCmd,
            sprintHeld && throttleCmd > 0.1,
            Math.max(carFrame.driftIntensity, carFrame.burnoutIntensity * 0.85),
            carFrame.justShiftedUp,
          );

          // Gentle chase-camera auto-follow behind the car heading when user isn't rotating mouse
          if (now - lastManualLookMs > 900 && Math.abs(carFrame.forwardSpeed) > 1.2) {
            let yawDiff = carFrame.heading - yaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            const followRate = carFrame.forwardSpeed > 0 ? 3.8 : 1.6;
            yaw += yawDiff * (1 - Math.exp(-followRate * dt));
          }
        } else if (activeVehicle) {
          const spec = SAKURA_VEHICLES[activeVehicle];
          const lightHillMult = 1 - Math.max(0, lastSlopeSin) * 0.34 + Math.max(0, -lastSlopeSin) * 0.24;
          const maxSpd = (sprintHeld ? spec.boostSpeed : spec.maxSpeed) * ramuneMult * lightHillMult;
          if (mobileDriveInput.active) {
            const targetSpd =
              mobileDriveInput.throttle > 0.05
                ? maxSpd * mobileDriveInput.throttle
                : mobileDriveInput.brake > 0.05
                  ? -Math.min(7.5, maxSpd * 0.45) * mobileDriveInput.brake
                  : 0;
            vehicleSpeed = THREE.MathUtils.damp(
              vehicleSpeed,
              targetSpd,
              mobileDriveInput.brake > 0.05 && vehicleSpeed > 0.5 ? 10.0 : 5.2,
              dt,
            );
            const steerDir = vehicleSpeed >= -0.05 ? 1 : -1;
            if (Math.abs(vehicleSpeed) > 0.3) {
              bodyYaw += mobileDriveInput.steer * Math.min(3.2, spec.turnRate * 0.48) * steerDir * dt;
            }
            vehicleSteerVisual = THREE.MathUtils.damp(
              vehicleSteerVisual,
              mobileDriveInput.steer * 0.85,
              11,
              dt,
            );
            mobileDriveInput.liveSteerFeedback = mobileDriveInput.steer;
            if (now - lastManualLookMs > 900 && Math.abs(vehicleSpeed) > 1.0) {
              let yawDiff = bodyYaw - yaw;
              while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
              while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
              yaw += yawDiff * (1 - Math.exp(-3.4 * dt));
            }
          } else if (_moveWish.lengthSq() > 0.01) {
            const wishYaw = Math.atan2(_moveWish.x, _moveWish.z);
            let diff = wishYaw - bodyYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            bodyYaw += diff * Math.min(1, spec.turnRate * dt);
            vehicleSteerVisual = THREE.MathUtils.damp(
              vehicleSteerVisual,
              THREE.MathUtils.clamp(diff * 1.4, -0.85, 0.85),
              10,
              dt,
            );
            vehicleSpeed = THREE.MathUtils.damp(vehicleSpeed, maxSpd, 4.5, dt);
            mobileDriveInput.liveSteerFeedback = THREE.MathUtils.clamp(vehicleSteerVisual, -1, 1);
          } else {
            vehicleSteerVisual = THREE.MathUtils.damp(vehicleSteerVisual, 0, 8, dt);
            vehicleSpeed = THREE.MathUtils.damp(vehicleSpeed, 0, 5.2, dt);
            mobileDriveInput.liveSteerFeedback = 0;
          }
          playerPos.x += Math.sin(bodyYaw) * vehicleSpeed * dt;
          playerPos.z += Math.cos(bodyYaw) * vehicleSpeed * dt;
          speedMps = Math.abs(vehicleSpeed);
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

        // Clamp inside 2 km x 2 km world bounds
        const maxBound = VIKIKI_WORLD_HALF - 25;
        playerPos.x = THREE.MathUtils.clamp(playerPos.x, -maxBound, maxBound);
        playerPos.z = THREE.MathUtils.clamp(playerPos.z, -maxBound, maxBound);

        const intendedCarX = playerPos.x;
        const intendedCarZ = playerPos.z;

        // Gravity, Coastal Swimming Buoyancy & Smooth Slope-Hugging Grounding
        const oceanY = world.getOceanSurfaceY(playerPos.x, playerPos.z, elapsed);
        world.resolveHorizontalCollision(
          playerPos,
          usingRealisticCarPhys
            ? getStudioVehicleDriveProfile(vehicleManager.getActiveCarId()).collisionRadius
            : activeVehicle
              ? SAKURA_VEHICLES[activeVehicle].collisionRadius
              : 0.48,
        );
        if (usingRealisticCarPhys) {
          carPhysics.syncAfterCollision(
            prevCarX,
            prevCarZ,
            intendedCarX,
            intendedCarZ,
            playerPos.x,
            playerPos.z,
            dt,
          );
        }
        const groundY = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y);
        const swimTargetY = oceanY - 1.15;
        if (!activeVehicle && groundY < swimTargetY - 0.15 && playerPos.y <= oceanY - 0.35) {
          isSwimming = true;
          isGrounded = true;
          velY = 0;
          playerPos.y = THREE.MathUtils.damp(playerPos.y, swimTargetY, 6.5, dt);
        } else {
          isSwimming = false;
          velY -= 22.0 * dt;
          playerPos.y += velY * dt;
          const slopeStickTol = activeVehicle ? 0.72 : 0.38;
          if (playerPos.y <= groundY) {
            playerPos.y = groundY;
            if (!wasGrounded && usingRealisticCarPhys && prevVelY < -3.5) {
              carPhysics.triggerLandingImpact(prevVelY);
            }
            velY = 0;
            isGrounded = true;
          } else if (wasGrounded && playerPos.y - groundY <= slopeStickTol && velY <= 0.1) {
            // Stay glued to downhill road grades with zero ramp floating; VehicleTerrainFollower damps abrupt steps cleanly
            playerPos.y = groundY;
            velY = 0;
            isGrounded = true;
          } else {
            isGrounded = false;
          }
        }

        // 4-point zero-ramp-lag terrain follower for ALL rideable vehicles (cars, superbikes, cycle, scooter, hoverboard)
        if (activeVehicle) {
          const isCar = usingRealisticCarPhys && !vehicleManager.isActiveStudioBike();
          const halfWb = isCar
            ? 1.38
            : activeVehicle === 'cycle'
              ? 0.66
              : activeVehicle === 'scooter'
                ? 0.68
                : 0.85;
          const halfTr = isCar ? 0.86 : 0.42;
          const sample = terrainFollower.sample(
            dt,
            playerPos.x,
            playerPos.y,
            playerPos.z,
            bodyYaw,
            isGrounded,
            halfWb,
            halfTr,
            (gx, gz, ry) => world.getGroundHeightAt(gx, gz, ry),
            !isCar,
          );
          vehicleVisualY = sample.visualY;
          vehicleSlopeScratch.pitch = sample.pitch;
          vehicleSlopeScratch.roll = sample.roll;
          lastSlopeSin = sample.slopeSin;
          carTelemetryScratch.terrainPitch = sample.pitch;
          carTelemetryScratch.terrainRoll = sample.roll;
        } else {
          vehicleVisualY = playerPos.y;
          lastSlopeSin = 0;
        }
      }

      if (!usingRealisticCarPhys) {
        carAudio.update(false, 'gtr', 0.14, 0, false, 0, false);
        carHudDrifting = false;
      }

      // Animate Character Rig & Rideable Vehicle Model
      animTime += dt;
      if (activeVehicle && !isRidingTrain) {
        if (vehicleManager.getActiveVehicle() !== activeVehicle) {
          vehicleManager.setActiveVehicle(activeVehicle);
        }
        _vehicleVisualPos.set(playerPos.x, vehicleVisualY, playerPos.z);
        const riderPose = vehicleManager.update(
          dt,
          _vehicleVisualPos,
          bodyYaw,
          Math.abs(vehicleSpeed),
          vehicleSteerVisual,
          sprintHeld && Math.abs(vehicleSpeed) > 3,
          usingRealisticCarPhys ? carTelemetryScratch : undefined,
          vehicleSlopeScratch,
        );
        if (riderPose) {
          _riderOffsetScratch
            .set(0, riderPose.worldOffsetY, riderPose.worldOffsetForward)
            .applyQuaternion(vehicleManager.group.quaternion);
          playerRig.root.position.copy(_vehicleVisualPos).add(_riderOffsetScratch);
          playerRig.root.rotation.order = 'YXZ';
          playerRig.root.rotation.set(
            riderPose.worldPitchX ?? 0,
            bodyYaw,
            riderPose.worldRollZ ?? 0,
          );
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
        const hideDriver =
          riderPose?.hideDriver !== undefined
            ? riderPose.hideDriver
            : Boolean(SAKURA_VEHICLES[activeVehicle].hideDriver);
        playerRig.root.visible = perspective === 'tpp' && !hideDriver;
      } else {
        vehicleManager.updateSmokePool(dt);
        vehicleManager.setActiveVehicle(null);
        playerRig.root.position.copy(playerPos);
        playerRig.root.rotation.order = 'YXZ';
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

      // Smooth Chase / First-Person Camera (both position AND look target damped to eliminate hill jitter!)
      const camBaseY = activeVehicle && !isRidingTrain ? vehicleVisualY : playerPos.y;
      if (perspective === 'fpp') {
        camera.position.set(playerPos.x, camBaseY + (usingRealisticCarPhys ? 1.18 : 1.62), playerPos.z);
        _lookAtPt.set(
          playerPos.x + Math.sin(yaw) * Math.cos(pitch) * 18,
          camBaseY + (usingRealisticCarPhys ? 1.18 : 1.62) + Math.sin(pitch) * 18,
          playerPos.z + Math.cos(yaw) * Math.cos(pitch) * 18,
        );
        camera.lookAt(_lookAtPt);
      } else {
        const camDist = activeVehicle
          ? (usingRealisticCarPhys
              ? getStudioVehicleDriveProfile(vehicleManager.getActiveCarId()).cameraDist
              : SAKURA_VEHICLES[activeVehicle].cameraDist) +
            (usingRealisticCarPhys && sprintHeld ? 0.55 : 0)
          : isRidingTrain
            ? 8.5
            : 5.2;
        const camHeight = activeVehicle ? (usingRealisticCarPhys ? 2.18 : 2.45) : isRidingTrain ? 3.2 : 2.1;
        _tppTarget.set(playerPos.x, camBaseY + camHeight, playerPos.z);
        const horizDist = Math.cos(pitch) * camDist;
        _camGoal.set(
          _tppTarget.x - Math.sin(yaw) * horizDist,
          _tppTarget.y - Math.sin(pitch) * camDist,
          _tppTarget.z - Math.cos(yaw) * horizDist,
        );
        const camGround = world.getGroundHeightAt(_camGoal.x, _camGoal.z, _camGoal.y);
        if (_camGoal.y < camGround + 0.55) _camGoal.y = camGround + 0.55;
        if (currentCamPos.distanceToSquared(_camGoal) > 400) {
          currentCamPos.copy(_camGoal);
          smoothedLookTarget.copy(_tppTarget);
        } else {
          currentCamPos.x = THREE.MathUtils.damp(currentCamPos.x, _camGoal.x, 11, dt);
          currentCamPos.y = THREE.MathUtils.damp(currentCamPos.y, _camGoal.y, 10, dt);
          currentCamPos.z = THREE.MathUtils.damp(currentCamPos.z, _camGoal.z, 11, dt);
          smoothedLookTarget.x = THREE.MathUtils.damp(smoothedLookTarget.x, _tppTarget.x, 15, dt);
          smoothedLookTarget.y = THREE.MathUtils.damp(smoothedLookTarget.y, _tppTarget.y, 12, dt);
          smoothedLookTarget.z = THREE.MathUtils.damp(smoothedLookTarget.z, _tppTarget.z, 15, dt);
        }
        camera.position.copy(currentCamPos);
        camera.lookAt(smoothedLookTarget);
      }

      // Dynamic FOV widening when driving fast or boosting!
      const targetFov = activeVehicle
        ? 63 + Math.min(15, speedMps * 0.30 + (sprintHeld && speedMps > 5 ? 3.5 : 0))
        : 64;
      if (Math.abs(camera.fov - targetFov) > 0.08) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
        camera.updateProjectionMatrix();
      }

      // Underwater camera fog & refraction check
      const camOceanY = world.getOceanSurfaceY(camera.position.x, camera.position.z, elapsed);
      const camUnderwater = camera.position.y < camOceanY - 0.08;
      if (camUnderwater !== wasCameraUnderwater) {
        wasCameraUnderwater = camUnderwater;
        world.setUnderwaterFog(camUnderwater);
      }
      postPipeline.setUnderwater(camUnderwater, elapsed);

      // Update Vikiki 2 km x 2 km Coastal World (ocean, swaying grass/trees, trams, monorail, boats, seagulls)
      world.update(dt, elapsed, camera.position, playerPos);

      postPipeline.render(camera);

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
          shaderStyle,
          perspective,
          activeVehicle,
          activeCarSkin,
          activeCarId: vehicleManager.getActiveCarId(),
          activeCarSkinConfig: vehicleManager.getActiveStudioSkin(),
          speedKmh: Math.round(speedMps * 3.6),
          carGear: usingRealisticCarPhys ? carHudGear : undefined,
          carRpm: usingRealisticCarPhys ? carHudRpm : undefined,
          carDrifting: usingRealisticCarPhys ? carHudDrifting : undefined,
          isRidingTrain,
          isSitting,
          isSwimming,
          onSkyDeck: playerPos.y >= 40,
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
      carAudioRef.current = null;
      carAudio.dispose();
      sound.dispose();
      vehicleManager.dispose();
      playerRig.dispose();
      postPipeline.dispose();
      world.dispose();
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
