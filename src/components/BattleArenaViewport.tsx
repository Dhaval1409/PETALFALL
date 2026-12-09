import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  ArenaCommandBridge,
  ArenaHudSnapshot,
  ArenaWeaponId,
  BotBehaviorMode,
  CameraPerspective,
  CarSkinId,
  KillFeedEntry,
  PhotoModeAngle,
  PhotoModeFilter,
  SakuraVehicleId,
} from '../types/arena';
import {
  ARENA_WEAPONS,
  CAR_SKINS,
  PHOTO_FILTER_CSS,
  SAKURA_VEHICLES,
  saveCarSkin,
} from '../types/arena';
import type {
  AccessoriesState,
  AnimationName,
  BodyType,
  FaceExpression,
  HairStyle,
} from '../types/rig';
import { createZeroPose } from '../types/rig';
import { evaluateAnimationFrame, evaluateFishingFrame, evaluateSwingRideFrame } from '../three/animations';
import {
  FISHING_BAITS,
  FISHING_RODS,
  loadFishingSave,
  persistFishingSave,
  rollCaughtFish,
  type CaughtFishItem,
  type FishSpeciesDef,
  type FishingBaitId,
  type FishingMinigamePhase,
  type FishingRodId,
} from '../types/fishing';
import { RobloxCharacterRig } from '../three/robloxRig';
import { StagePropsManager } from '../three/stageProps';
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
  buildSakuraWorld,
  type SakuraBenchSeat,
  type SakuraBenchSpot,
  type SakuraCycleStand,
  type SakuraPhotoSpot,
} from '../three/sakuraWorld';
import {
  stepCycleTransition,
  type CycleTransitionFrame,
  type CycleTransitionState,
} from '../three/cycleTransitionAnim';
import { RemotePlayerCycle } from '../three/remoteCycleMesh';
import { RobloxChatBubbleStack } from '../three/robloxChatBubble';
import { ADMIN_ONLY_PHOTO_SPOT_IDS, FAST_TRAVEL_SPOTS, HOSPITAL_PVP_BOUNDS } from '../three/sakuraTextures';
import {
  createArenaWeaponModel,
  FirstPersonWeaponRig,
  type ArenaWeaponModelHandle,
} from '../three/arenaWeapons';
import { composeCombatPose } from '../three/arenaCombatPose';
import { ArenaBotManager, ArenaVfxManager } from '../three/arenaVfxAndBots';
import { CombatAudioEngine } from '../three/combatAudio';
import { DEFAULT_OUTFITS } from '../three/robloxClothing';
import {
  computeCameraSensitivityScale,
  computeTouchSensitivityRad,
  mobileDriveInput,
  mobileInput,
  resetMobileInput,
} from '../three/mobileInputBus';
import {
  computeEffectivePixelRatio,
  shouldEnableDynamicResolution,
  type GraphicsSettings,
} from '../types/graphics';
import { AdaptivePerfController } from '../three/adaptivePerf';
import type {
  IncomingPvpHit,
  LocalArenaPose,
  OutgoingPvpHit,
  RemoteArenaPlayer,
  RemoteCycleState,
} from '../hooks/useAreaMultiplayer';
import {
  GtaWorldRenderer,
  type NearbyStealTarget,
} from '../three/gtaWorldRenderer';
import type {
  GtaDamageIncomingEvent,
  GtaStolenVehicleEvent,
  GtaWorldSnapshot,
} from '../types/gta';
import {
  evaluateDayNightState,
  type DayNightState,
  type TimeOfDayMode,
} from '../three/dayNightCycle';

export interface BattleArenaViewportProps {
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
  isAdmin: boolean;
  isGuest?: boolean;
  onGuestBlocked?: (featureLabel: string) => void;
  graphics: GraphicsSettings;
  remotePlayersRef: MutableRefObject<RemoteArenaPlayer[]>;
  onSyncLocalPose?: (pose: LocalArenaPose) => void;
  onSendPvpHit?: (hit: OutgoingPvpHit) => void;
  incomingHitQueueRef?: MutableRefObject<IncomingPvpHit[]>;
  // Optional Global GTA Mode props (completely inactive when gtaEnabled is false)
  gtaEnabled?: boolean;
  gtaSnapshotRef?: MutableRefObject<GtaWorldSnapshot | null>;
  gtaIncomingDamageQueueRef?: MutableRefObject<GtaDamageIncomingEvent[]>;
  gtaStolenVehicleQueueRef?: MutableRefObject<GtaStolenVehicleEvent[]>;
  onGtaSyncPosition?: (
    x: number,
    y: number,
    z: number,
    yaw: number,
    isDead: boolean,
    activeVehicle: SakuraVehicleId | null,
  ) => void;
  onGtaStealVehicle?: (npcId: string) => void;
  onGtaAttackNpc?: (npcId: string, damage: number, weaponName: string, isMelee?: boolean) => void;
  onGtaAttackPolice?: (
    policeId: string,
    damage: number,
    weaponName: string,
    isMelee?: boolean,
  ) => void;
  onGtaPlayerDied?: () => void;
  onGtaNearbyStealChange?: (target: NearbyStealTarget | null) => void;
  timeOfDayMode?: TimeOfDayMode;
  localPlayerUid?: string;
  chatMessages?: Array<{
    messageId: string;
    senderUid: string;
    senderName: string;
    text: string;
    createdAtMs: number;
  }>;
  onHudUpdate: (snapshot: ArenaHudSnapshot) => void;
  commandRef: MutableRefObject<ArenaCommandBridge | null>;
  onReady?: () => void;
}

const HOSPITAL_RESPAWN_SPOTS: Array<{ name: string; x: number; y: number; z: number; yaw: number }> = [
  { name: 'Front Entrance Canopy', x: 0, y: 0, z: 384, yaw: Math.PI },
  { name: 'West Courtyard', x: -22, y: 0, z: 355, yaw: Math.PI * 0.85 },
  { name: 'East Courtyard', x: 24, y: 0, z: 358, yaw: -Math.PI * 0.85 },
  { name: 'West Parking Lot', x: -75, y: 0, z: 368, yaw: Math.PI * 0.6 },
  { name: 'Hospital Main Lobby', x: 0, y: 0, z: 408, yaw: Math.PI },
  { name: 'Hospital Cafeteria', x: -68, y: 0, z: 418, yaw: Math.PI * 0.5 },
  { name: 'Hospital ER Ward', x: 64, y: 0, z: 416, yaw: -Math.PI * 0.5 },
  { name: 'Central Corridor', x: 0, y: 0, z: 446, yaw: 0 },
  { name: 'West Corridor', x: -56, y: 0, z: 446, yaw: Math.PI * 0.5 },
  { name: 'East Corridor', x: 56, y: 0, z: 446, yaw: -Math.PI * 0.5 },
  { name: 'Central Hospital Garden', x: 0, y: 0, z: 526, yaw: 0 },
  { name: 'East Ambulance Bay', x: 122, y: 0, z: 418, yaw: -Math.PI * 0.5 },
  { name: 'Rear Annex Path', x: 0, y: 0, z: 578, yaw: 0 },
  { name: 'Rooftop Helipad Wing', x: -68, y: 17, z: 456, yaw: Math.PI * 0.5 },
];

interface ReusableNameplate {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
}

function drawPlayerNameplate(
  plate: ReusableNameplate,
  name: string,
  isAdmin: boolean,
  inPvpZone: boolean,
  hp: number,
): void {
  const { canvas, ctx, texture, sprite } = plate;
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const label = (isAdmin ? `★ ${name}` : name).slice(0, 24);
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    const textW = Math.min(430, Math.ceil(ctx.measureText(label).width));
    const pillW = Math.max(inPvpZone ? 240 : 150, textW + 56);
    const pillH = inPvpZone ? 96 : 62;
    const px = (canvas.width - pillW) / 2;
    const py = (canvas.height - pillH) / 2;

    ctx.fillStyle = isAdmin ? 'rgba(30, 20, 6, 0.86)' : 'rgba(8, 12, 22, 0.82)';
    ctx.strokeStyle = inPvpZone
      ? 'rgba(244, 63, 94, 0.85)'
      : isAdmin
        ? 'rgba(251, 191, 36, 0.9)'
        : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, inPvpZone ? 22 : 31);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isAdmin ? '#fde68a' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, inPvpZone ? py + 32 : canvas.height / 2 + 1, 430);

    if (inPvpZone) {
      const clampedHp = Math.max(0, Math.min(100, Math.round(hp)));
      const barW = pillW - 44;
      const barH = 16;
      const bx = px + 22;
      const by = py + 62;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, barH, 8);
      ctx.fill();

      const frac = clampedHp / 100;
      if (frac > 0) {
        ctx.fillStyle = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#f59e0b' : '#f43f5e';
        ctx.beginPath();
        ctx.roundRect(bx, by, Math.max(10, barW * frac), barH, 8);
        ctx.fill();
      }
    }
  }
  texture.needsUpdate = true;
  sprite.scale.set(2.35, 0.58, 1);
}

function createPlayerNameplate(
  name: string,
  isAdmin: boolean,
  inPvpZone: boolean,
  hp: number,
): ReusableNameplate {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, 2.52, 0);
  const plate: ReusableNameplate = { sprite, canvas, ctx, texture };
  drawPlayerNameplate(plate, name, isAdmin, inPvpZone, hp);
  return plate;
}

function disableShadowsOnSubtree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
}

const SHOWCASE_EMOTE_CYCLE: AnimationName[] = ['fly', 'backflip', 'siuuu', 'griddy', 'dance', 'wave'];
const ABILITY_MAX_COOLDOWN = 5.0;
const _zeroPose = createZeroPose();

// Zero-GC scratch vectors for per-frame combat & camera math
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveWish = new THREE.Vector3();
const _slideDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _shotDir = new THREE.Vector3();
const _aimTarget = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _tppPivot = new THREE.Vector3();
const _tppDesired = new THREE.Vector3();
const _tppArmDir = new THREE.Vector3();
const _fppEye = new THREE.Vector3();
const _lookPoint = new THREE.Vector3();
const _crosshairWorldPt = new THREE.Vector3();
const _knockDir = new THREE.Vector3();
const _sparkPos = new THREE.Vector3();
const _remoteMuzzle = new THREE.Vector3();
const _remoteBeamEnd = new THREE.Vector3();
const _killerFwd = new THREE.Vector3();
const _killerRight = new THREE.Vector3();
const _killerPivot = new THREE.Vector3();
const _killerDesired = new THREE.Vector3();
const _killerLook = new THREE.Vector3();

const AVATAR_SCALE = 0.38;
const SLIDE_DURATION = 1.15;
const SWITCH_DURATION = 0.42;
const RESPAWN_DELAY = 3.8;
const SOLO_HOSPITAL_BOT_COUNT = 2;

// 10 interior Metro bench seats (left & right rows inside cabin)
const METRO_SEATS: Array<{ x: number; z: number; faceYaw: number }> = [
  { x: -1.16, z: -4.2, faceYaw: Math.PI / 2 },
  { x: -1.16, z: -2.1, faceYaw: Math.PI / 2 },
  { x: -1.16, z: 0.0, faceYaw: Math.PI / 2 },
  { x: -1.16, z: 2.1, faceYaw: Math.PI / 2 },
  { x: -1.16, z: 4.2, faceYaw: Math.PI / 2 },
  { x: 1.16, z: -4.2, faceYaw: -Math.PI / 2 },
  { x: 1.16, z: -2.1, faceYaw: -Math.PI / 2 },
  { x: 1.16, z: 0.0, faceYaw: -Math.PI / 2 },
  { x: 1.16, z: 2.1, faceYaw: -Math.PI / 2 },
  { x: 1.16, z: 4.2, faceYaw: -Math.PI / 2 },
];

export function BattleArenaViewport(props: BattleArenaViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef(props);
  propsRef.current = props;

  const playerRigRef = useRef<RobloxCharacterRig | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const audioRef = useRef<CombatAudioEngine | null>(null);
  const carAudioRef = useRef<CarAudioSynth | null>(null);

  useEffect(() => {
    audioRef.current?.setMuted(props.audioMuted);
    carAudioRef.current?.setMuted(props.audioMuted);
  }, [props.audioMuted]);

  useEffect(() => {
    playerRigRef.current?.setAccessories(props.accessories);
  }, [props.accessories]);

  useEffect(() => {
    const rig = playerRigRef.current;
    const renderer = rendererRef.current;
    if (!rig || !renderer) return;
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    rig.applyAppearance(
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

    const isMobileTouch =
      window.matchMedia?.('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && window.innerWidth < 1100);

    const initialGfx = propsRef.current.graphics;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && initialGfx.preset !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      stencil: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(computeEffectivePixelRatio(initialGfx.resolutionScale, isSoftwareGl));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.setSize(width, height, false);
    const initialShadows =
      !isSoftwareGl &&
      initialGfx.shadows !== 'off' &&
      (!isMobileTouch || initialGfx.preset === 'high' || initialGfx.preset === 'ultra');
    renderer.shadowMap.enabled = initialShadows;
    renderer.shadowMap.type =
      initialGfx.shadows === 'soft'
        ? THREE.PCFSoftShadowMap
        : THREE.BasicShadowMap;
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

    // Real-time Day / Sunrise / Sunset / Night atmosphere for Sakura Village & Hospital
    const initialTimeMode: TimeOfDayMode = propsRef.current.timeOfDayMode ?? 'auto';
    const initialDn = evaluateDayNightState(initialTimeMode);
    renderer.toneMappingExposure = initialDn.exposure;

    const scene = new THREE.Scene();
    const skyBgColor = new THREE.Color(initialDn.skyBgHex);
    scene.background = skyBgColor;
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    // Keep world RoomEnvironment IBL off (0.0) at night so wet asphalt roads, station roof,
    // concrete pillars, and avatar retain deep moody night lighting instead of white studio glare.
    scene.environmentIntensity = THREE.MathUtils.lerp(0.0, 0.12, initialDn.dayFactor);
    pmremGenerator.dispose();
    let baseFogDensity = 0.0011;
    let currentFogDensityMult = initialDn.fogDensityMult;
    const fog = new THREE.FogExp2(initialDn.fogHex, baseFogDensity * currentFogDensityMult);
    scene.fog = fog;

    const initialFar = isMobileTouch
      ? Math.min(initialGfx.drawDistance, 460)
      : initialGfx.drawDistance;
    const camera = new THREE.PerspectiveCamera(65, width / height, 0.12, initialFar);
    scene.add(camera);

    const hemiLight = new THREE.HemisphereLight(
      initialDn.hemiSkyHex,
      initialDn.hemiGroundHex,
      initialDn.hemiIntensity,
    );
    scene.add(hemiLight);

    const ambLight = new THREE.AmbientLight(initialDn.ambientHex, initialDn.ambientIntensity);
    scene.add(ambLight);

    const sunLight = new THREE.DirectionalLight(initialDn.sunHex, initialDn.sunIntensity);
    sunLight.position.set(45, 75, 40);
    sunLight.castShadow = initialShadows;
    const initShadowRes = isSoftwareGl
      ? 512
      : isMobileTouch
        ? 1024
        : initialGfx.shadows === 'soft'
          ? 2048
          : 1024;
    sunLight.shadow.mapSize.set(initShadowRes, initShadowRes);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 280;
    sunLight.shadow.camera.left = -95;
    sunLight.shadow.camera.right = 95;
    sunLight.shadow.camera.top = 95;
    sunLight.shadow.camera.bottom = -95;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(initialDn.rimHex, initialDn.rimIntensity);
    rimLight.position.set(-40, 28, -45);
    scene.add(rimLight);

    // Zero-GC Day/Night smooth transition state
    let lastTimeOfDayMode: TimeOfDayMode = initialTimeMode;
    let lastDnPollMs = performance.now();
    let targetDn: DayNightState = initialDn;
    let currentDayFactor = initialDn.dayFactor;
    const _dnTargetSky = new THREE.Color(initialDn.skyBgHex);
    const _dnTargetFog = new THREE.Color(initialDn.fogHex);
    const _dnTargetHemiSky = new THREE.Color(initialDn.hemiSkyHex);
    const _dnTargetHemiGround = new THREE.Color(initialDn.hemiGroundHex);
    const _dnTargetAmb = new THREE.Color(initialDn.ambientHex);
    const _dnTargetSun = new THREE.Color(initialDn.sunHex);
    const _dnTargetRim = new THREE.Color(initialDn.rimHex);
    const currentSunOffset = { ...initialDn.sunOffset };

    // Build complete Sakura Village + Sakura General Hospital 3D World
    let appliedWorldAdminAccess = Boolean(propsRef.current.isAdmin);
    const world = buildSakuraWorld(maxAniso, appliedWorldAdminAccess);
    scene.add(world.root);

    const vfx = new ArenaVfxManager();
    scene.add(vfx.group);

    const botManager = new ArenaBotManager(maxAniso);
    scene.add(botManager.group);

    const audio = new CombatAudioEngine();
    audio.setMuted(propsRef.current.audioMuted);
    audioRef.current = audio;

    // Player R15 Character Rig scaled to match Sakura Village & Hospital proportions (0.38)
    const playerRig = new RobloxCharacterRig();
    playerRig.root.scale.setScalar(AVATAR_SCALE);
    playerRig.applyAppearance(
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
    playerRig.setAccessories(propsRef.current.accessories);
    scene.add(playerRig.root);
    playerRigRef.current = playerRig;

    // Live 3D Stage Props (Thrones, Floating Meditation Aura, Clouds, Campfire, Royal Crest) attached to player avatar!
    const playerStageProps = new StagePropsManager();
    playerRig.root.add(playerStageProps.group);

    // Sakura Village Rideable Vehicles (Cycle, Neon Drift Scooter, Cyber Hoverboard, GT-R, Mustang, Supercar)
    const vehicleManager = new SakuraVehicleManager();
    vehicleManager.setEnvironmentMap(
      envRT.texture,
      THREE.MathUtils.lerp(0.4, 0.92, initialDn.dayFactor),
    );
    scene.add(vehicleManager.group);
    scene.add(vehicleManager.smokeGroup);
    const carPhysics = new RealisticCarPhysics();
    const terrainFollower = new VehicleTerrainFollower();
    const carAudio = new CarAudioSynth();
    carAudio.setMuted(propsRef.current.audioMuted);
    carAudioRef.current = carAudio;
    let activeVehicle: SakuraVehicleId | null = null;
    let activeCarSkin: CarSkinId = vehicleManager.getCarSkin();
    let vehicleSteerInput = 0;
    let isVehicleBoosting = false;
    let lastSlopeSin = 0;
    let vehicleVisualY = 0;
    let lastManualLookMs = 0;
    let carHudGear = 1;
    let carHudRpm = 0.14;
    let carHudDrifting = false;
    let usingRealisticCarPhys = false;
    const vehicleSlopeScratch: VehicleTerrainSlope = { pitch: 0, roll: 0 };
    const _vehicleVisualPos = new THREE.Vector3();
    const _riderOffsetScratch = new THREE.Vector3();
    const smoothedVehicleCamPos = new THREE.Vector3();
    let smoothedVehicleCamInit = false;
    let smoothedTppBaseY = 0;
    let smoothedTppBaseYInit = false;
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

    // Mount TPP Arena Weapons onto right hand (strictly hidden outside Hospital PVP!)
    const tppWeapons: Record<ArenaWeaponId, ArenaWeaponModelHandle> = {
      surgeGun: createArenaWeaponModel('surgeGun'),
      surgeBlaster: createArenaWeaponModel('surgeBlaster'),
      surgeSmg: createArenaWeaponModel('surgeSmg'),
      surgeShotgun: createArenaWeaponModel('surgeShotgun'),
      scissors: createArenaWeaponModel('scissors'),
    };
    Object.values(tppWeapons).forEach((w) => {
      w.group.visible = false;
    });
    const handMount = playerRig.getHandMount('right');
    handMount.add(
      tppWeapons.surgeGun.group,
      tppWeapons.surgeBlaster.group,
      tppWeapons.surgeSmg.group,
      tppWeapons.surgeShotgun.group,
      tppWeapons.scissors.group,
    );

    // Sleek 3D Fishing Rod mounted on Right Hand (shown automatically while fishing at Petalfall Fishing Pier!)
    const tppFishingRodGroup = new THREE.Group();
    tppFishingRodGroup.visible = false;
    tppFishingRodGroup.position.set(0.02, -0.08, 0.14);
    tppFishingRodGroup.rotation.set(Math.PI * 0.44, 0, 0);
    const rodHandleMat = new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.85 });
    const rodShaftMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.25 });
    const rodReelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });
    const rodHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.48, 8), rodHandleMat);
    rodHandle.position.y = 0.14;
    const rodShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.036, 2.35, 8), rodShaftMat);
    rodShaft.position.y = 1.48;
    const rodReelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 10), rodReelMat);
    rodReelBody.rotation.z = Math.PI / 2;
    rodReelBody.position.set(0, 0.44, 0.09);
    const rodTipMarker = new THREE.Object3D();
    rodTipMarker.position.set(0, 2.66, 0);
    tppFishingRodGroup.add(rodHandle, rodShaft, rodReelBody, rodTipMarker);
    handMount.add(tppFishingRodGroup);
    const _rodTipWorld = new THREE.Vector3();

    // Dedicated FPP Weapon Viewmodel Rig mounted onto Camera (hidden outside Hospital PVP!)
    const fppRig = new FirstPersonWeaponRig();
    fppRig.root.visible = false;
    camera.add(fppRig.root);

    // =========================================================================
    // LIVE MOVEMENT, ZONE, METRO & HOSPITAL PVP COMBAT STATE
    // =========================================================================
    // Start in Sakura Village Centre facing south straight toward Sakura General Hospital
    const playerPos = new THREE.Vector3(6, 0, 36);
    const playerVel = new THREE.Vector3();
    let yaw = Math.PI; // -sin(PI)=0, -cos(PI)=+1 => facing +Z (Hospital Avenue)
    let pitch = -0.04;
    let bodyYaw = 0;

    let maxHp = propsRef.current.gtaEnabled ? 200 : 100;
    let hp = maxHp;
    let stamina = 100;
    let kills = 0;
    let deaths = 0;
    let streak = 0;
    let timeSinceDamaged = 5;
    let damageFlash = 0;

    // Zone & Death/Respawn state
    let inPvpZone = false;
    let lastGuestPvpBlockMs = 0;
    let zoneName = world.getZoneName(playerPos.x, playerPos.y, playerPos.z, false);
    let zoneToast: string | null = propsRef.current.isGuest
      ? '🌸 Exploring Sakura City as Guest — Walk, sit on benches & ride the Metro!'
      : '🌸 Welcome to Sakura Village (Safe Zone) — Enter Sakura Hospital for PVP!';
    let zoneToastTimer = 4.2;
    let isDead = false;
    let respawnTimer = 0;

    // CoD-style Killer POV Spectate state (hides dead local rig & follows killer until respawn)
    let killerType: 'remote' | 'bot' | null = null;
    let killerUid: string | null = null;
    let killerBotId: number | null = null;
    let killerName: string | null = null;
    let killerWeapon: string | null = null;
    let killerWasHeadshot = false;
    const killerLastPos = new THREE.Vector3();
    let killerLastYaw = 0;
    const spectateCamPos = new THREE.Vector3();
    const spectateLookAt = new THREE.Vector3();
    let spectateInitialized = false;

    // Solo Hospital PVP Bot Controller: 2 AI bots when solo in PVP, auto-OFF when 2+ real players in PVP
    let soloBotGraceTimer = 2.0;
    let hadSoloBots = false;
    let soloBotsToastShown = false;

    // Sakura Metro riding state
    let isRidingMetro = false;
    let ridingCarIdx = -1;
    let isSeatedInMetro = false;
    let metroSeatIdx = 0;
    let metroLocalX = 0;
    let metroLocalZ = 0;
    let metroPrompt: string | null = null;
    let metroKnockCooldown = 0;
    let metroTumbleTimer = 0;

    // Weapons (active ONLY inside Sakura General Hospital PVP Zone)
    let activeWeapon: ArenaWeaponId = 'surgeGun';
    let displayedWeapon: ArenaWeaponId = 'surgeGun';
    const ammoByWeapon: Record<ArenaWeaponId, number> = {
      surgeGun: ARENA_WEAPONS.surgeGun.magSize,
      surgeBlaster: ARENA_WEAPONS.surgeBlaster.magSize,
      surgeSmg: ARENA_WEAPONS.surgeSmg.magSize,
      surgeShotgun: ARENA_WEAPONS.surgeShotgun.magSize,
      scissors: 0,
    };
    let isReloading = false;
    let reloadElapsed = 0;
    const reloadStageDone = { out: false, in: false, rack: false };
    let fireCooldown = 0;
    let recoil = 0;
    let muzzleFlash = 0;
    let isSwitching = false;
    let switchElapsed = 0;
    let equipProgress = 1;
    let combatReadyTimer = 0;
    let combatReadyBlend = 0;
    let leftHandIkWeight = 1;

    // Melee Scissors state
    let meleeSwingTimer = 0;
    let meleeSwingDuration = 0.34;
    let meleeComboIndex = 0;
    let isHeavyMelee = false;
    let meleeHitApplied = false;

    // Perspective & Scope state
    let perspective: CameraPerspective = 'tpp';
    let perspectiveBlend = 0;
    let isRightMouseHeld = false;
    let isAimToggled = false;
    let aimBlend = 0;
    let scopeBlend = 0;
    let scopeZoomIndex: 0 | 1 = 0;

    // Movement & Slide state (calibrated for 0.38 scale)
    let isAirborne = false;
    let isSliding = false;
    let slideElapsed = 0;
    let slideBlend = 0;
    let slideSparkAccum = 0;
    let eyeHeightCur = 1.62;
    let tppPivotYCur = 1.66;

    // Surge Nova & Emotes
    let abilityCooldown = 0;
    let abilityBurstTimer = 0;
    let showcaseEmote: AnimationName | null = null;
    let showcaseTime = 0;
    let showcaseCycleIdx = 0;

    // Hit marker & kill feed
    let hitMarker: 'none' | 'body' | 'head' | 'kill' = 'none';
    let hitMarkerTimer = 0;
    let killFeed: KillFeedEntry[] = [];
    let nextKillId = 1;

    // Live server mode: zero AI bots spawned! Real multiplayer players render in remotePlayersGroup.
    let botMode: BotBehaviorMode = 'combat';
    let lastShotMs = 0;
    let lastRespawnSpotIdx = -1;

    interface RemotePlayerVisual {
      uid: string;
      displayName: string;
      root: THREE.Group;
      rig: RobloxCharacterRig;
      cycle: RemotePlayerCycle;
      weapons: Record<ArenaWeaponId, ArenaWeaponModelHandle> | null;
      nameplate: ReusableNameplate;
      chatBubble: RobloxChatBubbleStack;
      lookSig: string;
      nameSig: string;
      targetPos: THREE.Vector3;
      targetYaw: number;
      anim: 'idle' | 'walk' | 'run' | 'jump';
      emote: AnimationName | null;
      emoteTime: number;
      inPvpZone: boolean;
      weapon: ArenaWeaponId;
      hp: number;
      localPredictedHp: number;
      isDead: boolean;
      lastShotMs: number;
      recoil: number;
      flash: number;
      meleeSwing: number;
      killCreditCooldownMs: number;
      animPhase: number;
      cycleState: RemoteCycleState;
      cyclePos: THREE.Vector3;
      cycleYaw: number;
      cycleSpeed: number;
      cycleTerrainPitch: number;
      cycleTerrainRoll: number;
    }

    const remotePlayersGroup = new THREE.Group();
    scene.add(remotePlayersGroup);
    const remoteVisuals = new Map<string, RemotePlayerVisual>();
    const activeRemoteIds = new Set<string>();
    let remoteFrameCounter = 0;

    // Roblox-style 3D Overhead Chat Bubble Stack for the local player (dedicated world-upright anchor)
    const localBubbleAnchor = new THREE.Group();
    const localChatBubble = new RobloxChatBubbleStack(2.38);
    localBubbleAnchor.add(localChatBubble.group);
    scene.add(localBubbleAnchor);

    const seenChatIds = new Set<string>();
    const initialChatMsgs = propsRef.current.chatMessages ?? [];
    for (let i = 0; i < initialChatMsgs.length; i++) {
      seenChatIds.add(initialChatMsgs[i].messageId);
    }
    let lastOptimisticChatText = '';
    let lastOptimisticChatMs = 0;

    const pushLocalChatBubble = (text: string) => {
      const trimmed = text.replace(/\s+/g, ' ').trim();
      if (!trimmed) return;
      localChatBubble.pushMessage(trimmed);
      lastOptimisticChatText = trimmed;
      lastOptimisticChatMs = performance.now();
    };

    // Interactive Sakura City 3-Seater Benches, Fire Camp Logs, Meadow Swing, Cycle Stands & Scenic Photo Spots
    let isSittingOnBench = false;
    let activeBench: SakuraBenchSpot | null = null;
    let activeBenchSeat: SakuraBenchSeat | null = null;
    let activeSwingPitchX = 0;
    let activeSwingAngleRad = 0;
    let activeSwingAngVel = 0;
    let benchStandGraceTimer = 0;
    let nearbyBench: SakuraBenchSpot | null = null;
    let nearbyCycleStand: SakuraCycleStand | null = null;
    let nearbyPhotoSpot: SakuraPhotoSpot | null = null;
    let interactScanTimer = 0;

    // Interactive Petalfall Fishing Area Gameplay State (Cast -> Wait -> Bite -> Reel -> Catch!)
    let fishingNearDock = false;
    let fishingNearShop = false;
    let fishingPhase: FishingMinigamePhase = 'idle';
    let fishingPhaseTimer = 0;
    let fishingWaitTarget = 3.2;
    let fishingBiteWindow = 2.6;
    let fishingReelProgress = 35;
    let fishingBobberPos = { x: 380, y: 0.14, z: -132 };
    let fishingHookedSpecies: FishSpeciesDef | null = null;
    let fishingHookedItem: CaughtFishItem | null = null;
    let fishingLastCatch: CaughtFishItem | null = null;
    let fishingLastSpecies: FishSpeciesDef | null = null;
    let fishingRodId: FishingRodId = loadFishingSave().equippedRod;
    let fishingBaitId: FishingBaitId = loadFishingSave().equippedBait;

    const applyRodColor = (rodId: FishingRodId) => {
      const def = FISHING_RODS.find((r) => r.id === rodId) ?? FISHING_RODS[0];
      rodShaftMat.color.set(def.colorHex);
    };
    applyRodColor(fishingRodId);

    const cancelFishing = (silent = false) => {
      if (fishingPhase === 'idle') return;
      fishingPhase = 'idle';
      fishingPhaseTimer = 0;
      fishingReelProgress = 0;
      fishingHookedSpecies = null;
      fishingHookedItem = null;
      tppFishingRodGroup.visible = false;
      world.setFishingLineState({
        active: false,
        rodTipX: 0,
        rodTipY: 0,
        rodTipZ: 0,
        bobberX: 0,
        bobberY: 0,
        bobberZ: 0,
        biting: false,
        reeling: false,
      });
      if (!silent) {
        showZoneToast('🎣 Fishing line reeled in', 1.6);
      }
      hudDirty = true;
    };

    const castFishingLine = () => {
      if (!propsRef.current.isAdmin) return;
      if (isDead || inPvpZone || activeVehicle || isRidingMetro || isPhotoMode || isAdminFlying) return;
      if (!world.isOnFishingDock(playerPos.x, playerPos.z)) {
        showZoneToast('🎣 Walk onto the Petalfall Fishing Pier to cast your line!', 2.2);
        return;
      }
      const save = loadFishingSave();
      fishingRodId = save.equippedRod;
      fishingBaitId = save.equippedBait;
      applyRodColor(fishingRodId);

      // Consume 1 special bait if equipped (standard bait is unlimited)
      if (fishingBaitId !== 'standard') {
        const stock = save.baitStock[fishingBaitId] ?? 0;
        if (stock > 0) {
          save.baitStock[fishingBaitId] = stock - 1;
          persistFishingSave(save);
        } else {
          fishingBaitId = 'standard';
          save.equippedBait = 'standard';
          persistFishingSave(save);
        }
      }

      const rod = FISHING_RODS.find((r) => r.id === fishingRodId) ?? FISHING_RODS[0];
      const bait = FISHING_BAITS.find((b) => b.id === fishingBaitId) ?? FISHING_BAITS[0];
      const speedMult = rod.biteSpeedMult * bait.biteSpeedMult;

      // Face the pond water cleanly when casting
      if (!isSittingOnBench) {
        bodyYaw = Math.PI;
      }
      fishingBobberPos = world.getCastTargetForPlayer(playerPos.x, playerPos.z, bodyYaw);
      fishingPhase = 'casting';
      fishingPhaseTimer = 0;
      fishingWaitTarget = (2.2 + Math.random() * 2.8) / speedMult;
      fishingReelProgress = 36;
      fishingHookedSpecies = null;
      fishingHookedItem = null;
      showcaseEmote = null;
      audio.playJump(false);
      showZoneToast('🎣 Line cast! Wait for a bite...', 2.2);
      hudDirty = true;
    };

    const reelFishingTap = () => {
      if (fishingPhase === 'biting') {
        const isNight = propsRef.current.timeOfDayMode !== 'day';
        const rolled = rollCaughtFish(fishingRodId, fishingBaitId, isNight);
        fishingHookedSpecies = rolled.species;
        fishingHookedItem = rolled.item;
        fishingPhase = 'reeling';
        fishingPhaseTimer = 0;
        fishingReelProgress = 38;
        audio.playJump(true);
        showZoneToast(`🐟 Hooked a ${rolled.species.name}! Tap fast to reel it in!`, 2.0);
        hudDirty = true;
        return;
      }
      if (fishingPhase === 'reeling') {
        const rod = FISHING_RODS.find((r) => r.id === fishingRodId) ?? FISHING_RODS[0];
        fishingReelProgress = Math.min(100, fishingReelProgress + 11.5 * rod.reelPower);
        if (fishingReelProgress >= 100 && fishingHookedItem && fishingHookedSpecies) {
          // Fish caught! Persist to player's Fishing Bag & Collection
          const save = loadFishingSave();
          save.bag.unshift(fishingHookedItem);
          if (save.bag.length > 60) save.bag.length = 60;
          if (!save.discovered.includes(fishingHookedSpecies.id)) {
            save.discovered.push(fishingHookedSpecies.id);
          }
          save.totalCaught += 1;
          if (fishingHookedItem.sizeCm > save.biggestFishCm) {
            save.biggestFishCm = fishingHookedItem.sizeCm;
            save.biggestFishName = fishingHookedSpecies.name;
          }
          persistFishingSave(save);

          fishingLastCatch = fishingHookedItem;
          fishingLastSpecies = fishingHookedSpecies;
          fishingPhase = 'caught';
          fishingPhaseTimer = 0;
          audio.playJump(true);
          showZoneToast(
            `${fishingHookedSpecies.emoji} Caught ${fishingHookedSpecies.name} (${fishingHookedItem.sizeCm}cm · ${fishingHookedSpecies.rarity})!`,
            3.4,
          );
        }
        hudDirty = true;
      }
    };

    const syncFishingLoadout = (rodId: FishingRodId, baitId: FishingBaitId) => {
      fishingRodId = rodId;
      fishingBaitId = baitId;
      applyRodColor(rodId);
      hudDirty = true;
    };

    // Interactive Photo Mode / Selfie Spot Studio State
    let isPhotoMode = false;
    let activePhotoSpot: SakuraPhotoSpot | null = null;
    let photoAngle: PhotoModeAngle = 'selfie';
    let photoFilter: PhotoModeFilter = 'original';
    let photoPose: AnimationName | null = null;
    let photoPoseTime = 0;
    let photoZoom = 1.0;
    let photoOrbitYaw = 0.22;
    let photoOrbitPitch = 0.08;
    let photoCamInit = false;
    const _photoCamPosCur = new THREE.Vector3();
    const _photoCamLookCur = new THREE.Vector3();
    const _photoCamPosTarget = new THREE.Vector3();
    const _photoCamLookTarget = new THREE.Vector3();

    // Realistic 3D Cycle Pick-Up / Drop Animation & Persistent Visible Parked Cycle
    interface ParkedCycleRecord {
      x: number;
      y: number;
      z: number;
      yaw: number;
      terrainPitch: number;
      terrainRoll: number;
      leanRoll: number;
      steerRad: number;
    }
    let cycleAnim: CycleTransitionState | null = null;
    let cycleAnimFrame: CycleTransitionFrame | null = null;
    let borrowedStandRef: { standId: string; bayIndex: number } | null = null;
    let parkedCycle: ParkedCycleRecord | null = null;
    let nearbyParkedCycle = false;
    const _cycleAnimBikePos = new THREE.Vector3();
    const _cycleDropStopScratch = new THREE.Vector3();

    // GTA Mode Pooled 3D Renderer (remains hidden & empty when GTA Mode is OFF)
    const gtaRenderer = new GtaWorldRenderer(scene);
    let prevGtaEnabled = Boolean(propsRef.current.gtaEnabled);
    let killedInGtaCity = false;
    let lastNearbyStealSig = '';
    let gtaScanTimer = 0;

    let isAdminFlying = false;
    let flyAnimTime = 0;
    let flyVerticalCmd: -1 | 0 | 1 = 0;

    const isGtaActive = () => Boolean(propsRef.current.isAdmin && propsRef.current.gtaEnabled);
    const isArmedNow = () => inPvpZone && !isRidingMetro && !activeVehicle && !isAdminFlying && !isPhotoMode;

    const ensureRemoteWeapons = (vis: RemotePlayerVisual): Record<ArenaWeaponId, ArenaWeaponModelHandle> => {
      if (vis.weapons) return vis.weapons;
      const remoteWeapons: Record<ArenaWeaponId, ArenaWeaponModelHandle> = {
        surgeGun: createArenaWeaponModel('surgeGun'),
        surgeBlaster: createArenaWeaponModel('surgeBlaster'),
        surgeSmg: createArenaWeaponModel('surgeSmg'),
        surgeShotgun: createArenaWeaponModel('surgeShotgun'),
        scissors: createArenaWeaponModel('scissors'),
      };
      const rHand = vis.rig.getHandMount('right');
      Object.values(remoteWeapons).forEach((w) => {
        disableShadowsOnSubtree(w.group);
        w.group.visible = false;
        rHand.add(w.group);
      });
      vis.weapons = remoteWeapons;
      return remoteWeapons;
    };

    const disposeRemoteVisual = (vis: RemotePlayerVisual) => {
      remotePlayersGroup.remove(vis.root);
      remotePlayersGroup.remove(vis.cycle.group);
      vis.cycle.dispose();
      if (vis.weapons) {
        Object.values(vis.weapons).forEach((w) => {
          w.group.parent?.remove(w.group);
          w.dispose();
        });
      }
      vis.chatBubble.dispose();
      vis.rig.dispose();
      const mat = vis.nameplate.sprite.material as THREE.SpriteMaterial;
      vis.nameplate.texture.dispose();
      mat.dispose();
    };

    interface RemoteRayHit {
      vis: RemotePlayerVisual;
      distance: number;
      hitPoint: THREE.Vector3;
      isHeadshot: boolean;
    }

    const raycastRemotePlayers = (
      origin: THREE.Vector3,
      dir: THREE.Vector3,
      maxDist: number,
    ): RemoteRayHit | null => {
      let best: RemoteRayHit | null = null;
      for (const vis of remoteVisuals.values()) {
        if (!vis.inPvpZone || vis.isDead) continue;
        const p = vis.root.position;

        // 1. Head sphere (calibrated for 0.38 Sakura avatar scale)
        const headRadius = 0.42;
        const hx = p.x - origin.x;
        const hy = p.y + 1.66 - origin.y;
        const hz = p.z - origin.z;
        const hProj = hx * dir.x + hy * dir.y + hz * dir.z;
        if (hProj > 0.1 && hProj < maxDist) {
          const perpSq = hx * hx + hy * hy + hz * hz - hProj * hProj;
          if (perpSq <= headRadius * headRadius) {
            const hitDist = Math.max(0.1, hProj - Math.sqrt(headRadius * headRadius - perpSq));
            if (hitDist < maxDist && (!best || hitDist < best.distance)) {
              best = {
                vis,
                distance: hitDist,
                hitPoint: origin.clone().addScaledVector(dir, hitDist),
                isHeadshot: true,
              };
              continue;
            }
          }
        }

        // 2. Vertical torso/legs capsule
        const segMinY = p.y + 0.2;
        const segMaxY = p.y + 1.48;
        const segLen = segMaxY - segMinY;
        const w0x = origin.x - p.x;
        const w0y = origin.y - segMinY;
        const w0z = origin.z - p.z;
        const b = dir.y;
        const dDotW0 = dir.x * w0x + dir.y * w0y + dir.z * w0z;
        const uDotW0 = w0y;
        const denom = 1 - b * b;
        const s =
          denom < 1e-5
            ? THREE.MathUtils.clamp(uDotW0, 0, segLen)
            : THREE.MathUtils.clamp((uDotW0 - b * dDotW0) / denom, 0, segLen);
        const t = Math.max(0, s * b - dDotW0);
        if (t > 0.1 && t < maxDist) {
          const rx = origin.x + dir.x * t;
          const ry = origin.y + dir.y * t;
          const rz = origin.z + dir.z * t;
          const cy = segMinY + s;
          const dx = rx - p.x;
          const dy = ry - cy;
          const dz = rz - p.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          const bodyRadius = 0.56;
          if (distSq <= bodyRadius * bodyRadius) {
            const hitDist = Math.max(
              0.1,
              t - Math.sqrt(Math.max(0, bodyRadius * bodyRadius - distSq)) * 0.5,
            );
            if (hitDist < maxDist && (!best || hitDist < best.distance)) {
              best = {
                vis,
                distance: hitDist,
                hitPoint: origin.clone().addScaledVector(dir, hitDist),
                isHeadshot: false,
              };
            }
          }
        }
      }
      return best;
    };

    const applyRemotePlayerHit = (
      vis: RemotePlayerVisual,
      dmg: number,
      hitPoint: THREE.Vector3,
      weaponLabel: string,
      isHeadshot: boolean,
      sparkCount = 10,
    ): boolean => {
      propsRef.current.onSendPvpHit?.({
        targetUid: vis.uid,
        damage: dmg,
        weaponName: weaponLabel,
        isHeadshot,
      });

      vfx.spawnSparks(hitPoint, sparkCount, isHeadshot ? 'gold' : 'cyan', isHeadshot ? 10 : 7);

      const nowMs = Date.now();
      vis.localPredictedHp = Math.max(0, vis.localPredictedHp - dmg);
      if (vis.localPredictedHp <= 0 && nowMs > vis.killCreditCooldownMs) {
        vis.killCreditCooldownMs = nowMs + 3200;
        kills++;
        streak++;
        pushKillFeed('YOU', vis.displayName, weaponLabel, isHeadshot);
        return true;
      }
      return false;
    };

    const pickRandomHospitalSpawn = () => {
      const count = HOSPITAL_RESPAWN_SPOTS.length;
      const candidateIndices: number[] = [];
      for (let i = 0; i < count; i++) {
        if (i !== lastRespawnSpotIdx) candidateIndices.push(i);
      }

      // Prefer spots safely away (>12m) from other live players in PVP so nobody gets spawn-camped
      const safeIndices = candidateIndices.filter((idx) => {
        const spot = HOSPITAL_RESPAWN_SPOTS[idx];
        for (const vis of remoteVisuals.values()) {
          if (!vis.inPvpZone || vis.isDead) continue;
          const d = Math.hypot(vis.root.position.x - spot.x, vis.root.position.z - spot.z);
          if (d < 12) return false;
        }
        return true;
      });

      const pool = safeIndices.length > 0 ? safeIndices : candidateIndices;
      const chosenIdx = pool[Math.floor(Math.random() * pool.length)] ?? 0;
      lastRespawnSpotIdx = chosenIdx;
      return HOSPITAL_RESPAWN_SPOTS[chosenIdx];
    };

    // Input tracking
    const keys = new Set<string>();
    let isLeftMouseHeld = false;
    let pointerLocked = false;
    let isDragLooking = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    let hudDirty = true;
    let hudEmitTimer = 0;
    let elapsedTime = 0;

    const showZoneToast = (msg: string, duration = 3.6) => {
      zoneToast = msg;
      zoneToastTimer = duration;
      hudDirty = true;
    };

    const pushKillFeed = (killer: string, victim: string, weaponName: string, isHeadshot: boolean) => {
      killFeed = [
        {
          id: nextKillId++,
          killer,
          victim,
          weapon: weaponName,
          isHeadshot,
          timestamp: performance.now(),
        },
        ...killFeed.slice(0, 3),
      ];
      hudDirty = true;
    };

    const disarmForSafeZone = () => {
      isReloading = false;
      reloadElapsed = 0;
      isAimToggled = false;
      isRightMouseHeld = false;
      isLeftMouseHeld = false;
      isSliding = false;
      slideElapsed = 0;
      slideBlend = 0;
      recoil = 0;
      muzzleFlash = 0;
      meleeSwingTimer = 0;
      aimBlend = 0;
      scopeBlend = 0;
      combatReadyBlend = 0;
      combatReadyTimer = 0;
      tppWeapons.surgeGun.group.visible = false;
      tppWeapons.surgeBlaster.group.visible = false;
      tppWeapons.scissors.group.visible = false;
      fppRig.root.visible = false;
      hp = maxHp;
    };

    const BENCH_SEAT_Y_OFFSET = 0.23; // Calibrated for 'sit' pose (scale 0.38): thighs rest flush on y=0.57m plank!

    const isBenchSeatOccupiedByRemote = (seat: SakuraBenchSeat): boolean => {
      for (const vis of remoteVisuals.values()) {
        if (vis.isDead) continue;
        const dx = vis.root.position.x - seat.x;
        const dz = vis.root.position.z - seat.z;
        if (dx * dx + dz * dz < 0.42 && Math.abs(vis.root.position.y - seat.y) < 1.2) {
          return true;
        }
      }
      return false;
    };

    const countBenchOccupied = (bench: SakuraBenchSpot | null): number => {
      if (!bench) return 0;
      let count = 0;
      for (let i = 0; i < bench.seats.length; i++) {
        const seat = bench.seats[i];
        const isMine = isSittingOnBench && activeBench?.id === bench.id && activeBenchSeat?.seatIndex === seat.seatIndex;
        if (isMine || isBenchSeatOccupiedByRemote(seat)) {
          count++;
        }
      }
      return count;
    };

    const standUpFromBench = (silent = false) => {
      if (!isSittingOnBench) return;
      const wasSwing = Boolean(activeBench?.isSwing);
      const wasCampfire = Boolean(activeBench?.isCampfire);
      const prevSeat = activeBenchSeat ?? activeBench;
      isSittingOnBench = false;
      activeBench = null;
      activeBenchSeat = null;
      activeSwingPitchX = 0;
      activeSwingAngleRad = 0;
      activeSwingAngVel = 0;
      benchStandGraceTimer = 0;
      playerRig.root.rotation.x = 0;
      if (prevSeat) {
        const stepFwd = wasSwing ? 1.25 : 0.86;
        playerPos.x = prevSeat.x + Math.sin(prevSeat.yaw) * stepFwd;
        playerPos.z = prevSeat.z + Math.cos(prevSeat.yaw) * stepFwd;
        playerPos.y = world.getGroundHeightAt(playerPos.x, playerPos.z, prevSeat.y + 0.8);
        world.resolveHorizontalCollision(playerPos, 0.48, 1.88);
      }
      playerVel.set(0, 0, 0);
      if (!silent) {
        showZoneToast(
          wasSwing
            ? '🌿 Hopped off the Quiet Meadow Swing'
            : wasCampfire
              ? '🔥 Stood up from Sakura Fire Camp'
              : '🚶 Stood up from bench',
          1.4,
        );
      }
      hudDirty = true;
    };

    const toggleBenchSit = () => {
      if (isSittingOnBench) {
        standUpFromBench(false);
        return;
      }
      if (isDead || inPvpZone || isRidingMetro || activeVehicle || cycleAnim || isAdminFlying) return;
      const b = world.findNearestBench(playerPos.x, playerPos.y, playerPos.z, 3.8);
      if (!b) return;

      // Pick the closest FREE seat on this bench, Fire Camp circle, or Meadow Swing!
      let bestSeat: SakuraBenchSeat | null = null;
      let bestDistSq = Infinity;
      for (let i = 0; i < b.seats.length; i++) {
        const s = b.seats[i];
        if (isBenchSeatOccupiedByRemote(s)) continue;
        const dx = playerPos.x - s.x;
        const dz = playerPos.z - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestSeat = s;
        }
      }
      if (!bestSeat) {
        showZoneToast(`🪑 All ${b.seats.length} seats at ${b.label} are occupied!`, 2.2);
        return;
      }

      activeBench = b;
      activeBenchSeat = bestSeat;
      activeSwingPitchX = 0;
      activeSwingAngleRad = 0;
      activeSwingAngVel = 0;
      isSittingOnBench = true;
      benchStandGraceTimer = 0.28;
      showcaseEmote = null;
      isSliding = false;
      isAirborne = false;
      isAimToggled = false;
      perspective = 'tpp';
      if (b.isSwing) {
        world.kickSwing(bestSeat.seatIndex);
        const pose = world.getSwingSeatPose(bestSeat.seatIndex);
        playerPos.set(pose.x, pose.y - 0.32, pose.z);
        bodyYaw = pose.yaw;
        activeSwingPitchX = pose.pitchX;
        activeSwingAngleRad = pose.angleRad;
        activeSwingAngVel = pose.angVel;
      } else {
        playerPos.set(bestSeat.x, bestSeat.y + BENCH_SEAT_Y_OFFSET, bestSeat.z);
        bodyYaw = bestSeat.yaw;
      }
      playerVel.set(0, 0, 0);
      audio.playJump(false);
      const total = b.seats.length;
      showZoneToast(
        b.isSwing
          ? `🌿 Swinging on ${b.label} (${bestSeat.seatIndex + 1}/${total}) — Hold [W/S] to Swing Higher · [Q] Switch · [F] Hop Off`
          : b.isCampfire
            ? `🔥 Seated at ${b.label} (Seat ${bestSeat.seatIndex + 1}/${total}) — [Q] Switch Seat · [F] Stand Up`
            : `🪑 Seated on ${b.label} (Seat ${bestSeat.seatIndex + 1}/${total}) — [Q] Switch Seat · [F] Stand Up`,
        3.0,
      );
      hudDirty = true;
    };

    const switchBenchSeat = () => {
      if (!isSittingOnBench || !activeBench || !activeBenchSeat) return;
      const total = activeBench.seats.length;
      for (let step = 1; step < total; step++) {
        const candidate = activeBench.seats[(activeBenchSeat.seatIndex + step) % total];
        if (isBenchSeatOccupiedByRemote(candidate)) continue;
        activeBenchSeat = candidate;
        if (activeBench.isSwing) {
          world.kickSwing(candidate.seatIndex);
          const pose = world.getSwingSeatPose(candidate.seatIndex);
          playerPos.set(pose.x, pose.y - 0.32, pose.z);
          bodyYaw = pose.yaw;
          activeSwingPitchX = pose.pitchX;
          activeSwingAngleRad = pose.angleRad;
          activeSwingAngVel = pose.angVel;
        } else {
          playerPos.set(candidate.x, candidate.y + BENCH_SEAT_Y_OFFSET, candidate.z);
          bodyYaw = candidate.yaw;
          activeSwingPitchX = 0;
          activeSwingAngleRad = 0;
          activeSwingAngVel = 0;
        }
        showZoneToast(
          activeBench.isSwing
            ? `🌿 Switched to Swing ${candidate.seatIndex + 1}/${total}`
            : activeBench.isCampfire
              ? `🔥 Moved to Campfire Log ${candidate.seatIndex + 1}/${total}`
              : `🪑 Moved to Seat ${candidate.seatIndex + 1}/${total}`,
          1.5,
        );
        hudDirty = true;
        return;
      }
      showZoneToast('🪑 Other seats here are occupied', 1.6);
    };

    const restoreBorrowedStandBay = () => {
      if (borrowedStandRef) {
        world.setCycleStandBayVisible(borrowedStandRef.standId, borrowedStandRef.bayIndex, true);
        borrowedStandRef = null;
      }
    };

    const clearParkedCycleAndAnim = (restoreBay = true) => {
      cycleAnim = null;
      cycleAnimFrame = null;
      parkedCycle = null;
      nearbyParkedCycle = false;
      vehicleManager.hideParkedCycle();
      if (restoreBay) {
        restoreBorrowedStandBay();
      }
    };

    const startCyclePickupFromStand = (stand: SakuraCycleStand) => {
      if (cycleAnim || activeVehicle || isDead || inPvpZone || isRidingMetro) return;
      if (isSittingOnBench) standUpFromBench(true);
      if (isAdminFlying) {
        isAdminFlying = false;
        flyVerticalCmd = 0;
      }
      // If an earlier borrowed cycle was parked elsewhere, restore its old stand bay first
      if (parkedCycle) {
        parkedCycle = null;
        nearbyParkedCycle = false;
        restoreBorrowedStandBay();
      }

      const bayIdx = world.findBestCycleStandBay(stand.id, playerPos.x, playerPos.z, true);
      const bayPose = world.getCycleStandBayPose(stand.id, bayIdx) ?? {
        x: stand.x,
        y: stand.y + 0.14,
        z: stand.z,
        yaw: stand.yaw,
        bayIndex: 1,
      };
      // Swap out the static bay bicycle on the EXACT same frame the interactive 3D cycle appears
      world.setCycleStandBayVisible(stand.id, bayPose.bayIndex, false);
      borrowedStandRef = { standId: stand.id, bayIndex: bayPose.bayIndex };

      const outX = stand.x + Math.sin(stand.yaw) * 2.15;
      const outZ = stand.z + Math.cos(stand.yaw) * 2.15;
      const outY = world.getGroundHeightAt(outX, outZ, stand.y + 0.5);

      cycleAnim = {
        kind: 'pickup-stand',
        elapsed: 0,
        duration: 1.22,
        startPlayerX: playerPos.x,
        startPlayerY: playerPos.y,
        startPlayerZ: playerPos.z,
        startPlayerYaw: bodyYaw,
        startBikeX: bayPose.x,
        startBikeY: bayPose.y,
        startBikeZ: bayPose.z,
        startBikeYaw: bayPose.yaw,
        endBikeX: outX,
        endBikeY: outY,
        endBikeZ: outZ,
        endBikeYaw: stand.yaw,
        startLeanRoll: 0,
        startSteerRad: 0,
        startKickstand: 0,
        standId: stand.id,
        standName: stand.name,
        standBayIndex: bayPose.bayIndex,
        prevBikeX: bayPose.x,
        prevBikeZ: bayPose.z,
      };
      cycleAnimFrame = null;

      _cycleAnimBikePos.set(bayPose.x, bayPose.y, bayPose.z);
      vehicleManager.poseCycleManual({
        worldPos: _cycleAnimBikePos,
        yaw: bayPose.yaw,
        leanRoll: 0,
        steerRad: 0,
        kickstandDeploy: 0,
      });

      playerVel.set(0, 0, 0);
      showcaseEmote = null;
      perspective = 'tpp';
      isAimToggled = false;
      isSliding = false;
      audio.playWeaponSwitch(false);
      hudDirty = true;
    };

    const startCyclePickupFromGround = (
      bikeX: number,
      bikeY: number,
      bikeZ: number,
      bikeYaw: number,
      leanRoll = -0.2,
      steerRad = 0.34,
      kickstand = 1.0,
    ) => {
      if (cycleAnim || activeVehicle || isDead || inPvpZone || isRidingMetro) return;
      if (isSittingOnBench) standUpFromBench(true);
      if (isAdminFlying) {
        isAdminFlying = false;
        flyVerticalCmd = 0;
      }
      parkedCycle = null;
      nearbyParkedCycle = false;

      cycleAnim = {
        kind: 'pickup-ground',
        elapsed: 0,
        duration: 0.92,
        startPlayerX: playerPos.x,
        startPlayerY: playerPos.y,
        startPlayerZ: playerPos.z,
        startPlayerYaw: bodyYaw,
        startBikeX: bikeX,
        startBikeY: bikeY,
        startBikeZ: bikeZ,
        startBikeYaw: bikeYaw,
        endBikeX: bikeX,
        endBikeY: bikeY,
        endBikeZ: bikeZ,
        endBikeYaw: bikeYaw,
        startLeanRoll: leanRoll,
        startSteerRad: steerRad,
        startKickstand: kickstand,
        standId: null,
        standName: null,
        standBayIndex: -1,
        prevBikeX: bikeX,
        prevBikeZ: bikeZ,
      };
      cycleAnimFrame = null;

      _cycleAnimBikePos.set(bikeX, bikeY, bikeZ);
      vehicleManager.poseCycleManual({
        worldPos: _cycleAnimBikePos,
        yaw: bikeYaw,
        leanRoll,
        steerRad,
        kickstandDeploy: kickstand,
      });

      playerVel.set(0, 0, 0);
      showcaseEmote = null;
      perspective = 'tpp';
      isAimToggled = false;
      isSliding = false;
      audio.playWeaponSwitch(false);
      hudDirty = true;
    };

    const startCycleDrop = (nearStand: SakuraCycleStand | null) => {
      if (cycleAnim || activeVehicle !== 'cycle' || isDead || inPvpZone || isRidingMetro) return;

      const curSpeed = Math.hypot(playerVel.x, playerVel.z);
      const startBX = playerPos.x;
      const startBY = vehicleVisualY;
      const startBZ = playerPos.z;
      const startBYaw = bodyYaw;

      // Switch driving physics off immediately, while keeping the 3D cycle 100% VISIBLE during drop animation
      activeVehicle = null;
      vehicleManager.setActiveVehicle(null);
      vehicleSteerInput = 0;
      isVehicleBoosting = false;
      lastSlopeSin = 0;
      smoothedVehicleCamInit = false;
      playerVel.set(0, 0, 0);

      if (nearStand) {
        const bayIdx = world.findBestCycleStandBay(nearStand.id, startBX, startBZ, false);
        const bayPose = world.getCycleStandBayPose(nearStand.id, bayIdx) ?? {
          x: nearStand.x,
          y: nearStand.y + 0.14,
          z: nearStand.z,
          yaw: nearStand.yaw,
          bayIndex: 1,
        };
        cycleAnim = {
          kind: 'drop-stand',
          elapsed: 0,
          duration: 1.22,
          startPlayerX: startBX,
          startPlayerY: startBY,
          startPlayerZ: startBZ,
          startPlayerYaw: startBYaw,
          startBikeX: startBX,
          startBikeY: startBY,
          startBikeZ: startBZ,
          startBikeYaw: startBYaw,
          endBikeX: bayPose.x,
          endBikeY: bayPose.y,
          endBikeZ: bayPose.z,
          endBikeYaw: bayPose.yaw,
          startLeanRoll: 0,
          startSteerRad: 0,
          startKickstand: 0,
          standId: nearStand.id,
          standName: nearStand.name,
          standBayIndex: bayPose.bayIndex,
          prevBikeX: startBX,
          prevBikeZ: startBZ,
        };
      } else {
        // Roll forward a realistic short braking distance before dismounting & kicking kickstand down
        const brakeRoll = THREE.MathUtils.clamp(curSpeed * 0.08, 0, 0.78);
        _cycleDropStopScratch.set(
          startBX + Math.sin(startBYaw) * brakeRoll,
          startBY,
          startBZ + Math.cos(startBYaw) * brakeRoll,
        );
        world.resolveHorizontalCollision(_cycleDropStopScratch, 0.62, 1.5);
        const stopY = world.getGroundHeightAt(
          _cycleDropStopScratch.x,
          _cycleDropStopScratch.z,
          startBY + 0.5,
        );
        cycleAnim = {
          kind: 'drop-ground',
          elapsed: 0,
          duration: 0.94,
          startPlayerX: startBX,
          startPlayerY: startBY,
          startPlayerZ: startBZ,
          startPlayerYaw: startBYaw,
          startBikeX: startBX,
          startBikeY: startBY,
          startBikeZ: startBZ,
          startBikeYaw: startBYaw,
          endBikeX: _cycleDropStopScratch.x,
          endBikeY: stopY,
          endBikeZ: _cycleDropStopScratch.z,
          endBikeYaw: startBYaw,
          startLeanRoll: 0,
          startSteerRad: 0,
          startKickstand: 0,
          standId: null,
          standName: null,
          standBayIndex: -1,
          prevBikeX: startBX,
          prevBikeZ: startBZ,
        };
      }
      cycleAnimFrame = null;

      _cycleAnimBikePos.set(startBX, startBY, startBZ);
      vehicleManager.poseCycleManual({
        worldPos: _cycleAnimBikePos,
        yaw: startBYaw,
        terrainPitch: vehicleSlopeScratch.pitch,
        terrainRoll: vehicleSlopeScratch.roll,
        leanRoll: 0,
        steerRad: 0,
        kickstandDeploy: 0,
      });

      audio.playWeaponSwitch(false);
      hudDirty = true;
    };

    const selectVehicle = (vehicle: SakuraVehicleId | null) => {
      if (vehicle) {
        if (propsRef.current.isGuest) {
          propsRef.current.onGuestBlocked?.(
            vehicle === 'cycle' ? 'Sakura Cycle Riding' : 'Vehicles',
          );
          return;
        }
        if (isDead) return;
        if (inPvpZone) {
          showZoneToast('⚔️ Vehicles are disabled inside Hospital PVP Zone!', 2.4);
          return;
        }
        if (isRidingMetro) {
          showZoneToast('🚇 Exit the Sakura Metro first to summon a vehicle!', 2.4);
          return;
        }
        if (isSittingOnBench) {
          standUpFromBench(true);
        }
        if (isAdminFlying) {
          isAdminFlying = false;
          flyVerticalCmd = 0;
        }
        // Selecting the bicycle from menu plays the real physical pickup/mount animation (no instant snap!)
        if (vehicle === 'cycle' && !activeVehicle && !cycleAnim) {
          const nearSt = world.findNearestCycleStand(playerPos.x, playerPos.y, playerPos.z, 5.2);
          if (nearSt) {
            startCyclePickupFromStand(nearSt);
            return;
          }
          if (parkedCycle && Math.hypot(playerPos.x - parkedCycle.x, playerPos.z - parkedCycle.z) < 4.5) {
            startCyclePickupFromGround(
              parkedCycle.x,
              parkedCycle.y,
              parkedCycle.z,
              parkedCycle.yaw,
              parkedCycle.leanRoll,
              parkedCycle.steerRad,
              1.0,
            );
            return;
          }
          // Place bicycle naturally beside the player's right side on its kickstand and mount it smoothly
          clearParkedCycleAndAnim(true);
          const bx = playerPos.x - Math.cos(bodyYaw) * 0.56;
          const bz = playerPos.z + Math.sin(bodyYaw) * 0.56;
          const by = world.getGroundHeightAt(bx, bz, playerPos.y + 0.5);
          startCyclePickupFromGround(bx, by, bz, bodyYaw, -0.2, 0.34, 1.0);
          return;
        }
        clearParkedCycleAndAnim(true);
        activeVehicle = vehicle;
        terrainFollower.reset(playerPos.y);
        vehicleVisualY = playerPos.y;
        lastSlopeSin = 0;
        smoothedVehicleCamInit = false;
        if (isFourWheelCarId(vehicle)) {
          carPhysics.reset(bodyYaw, 0, 0);
        }
        vehicleManager.setActiveVehicle(vehicle);
        showcaseEmote = null;
        perspective = 'tpp';
        isAimToggled = false;
        isSliding = false;
        const specV = SAKURA_VEHICLES[vehicle];
        const displayName =
          vehicle === 'mustang'
            ? CAR_SKINS[vehicleManager.getMustangSkin()].name
            : specV.name;
        audio.playJump(false);
        showZoneToast(
          isFourWheelCarId(vehicle)
            ? `🏎️ ${displayName} — W/S Gas & Brake · A/D Steer · Space Drift · Shift Nitro`
            : vehicle === 'cycle'
              ? `🚲 ${displayName} — Ride around Sakura City! Press [F] to park`
              : `🏎️ ${displayName} summoned! Hold Shift to Boost`,
          3.0,
        );
      } else if (activeVehicle === 'cycle' && !isDead && !inPvpZone && !isRidingMetro) {
        const nearSt = world.findNearestCycleStand(playerPos.x, playerPos.y, playerPos.z, 6.2);
        startCycleDrop(nearSt);
      } else if (activeVehicle) {
        clearParkedCycleAndAnim(true);
        activeVehicle = null;
        vehicleManager.setActiveVehicle(null);
        vehicleSteerInput = 0;
        isVehicleBoosting = false;
        lastSlopeSin = 0;
        smoothedVehicleCamInit = false;
        carAudio.update(false, 'gtr', 0.14, 0, false, 0, false);
        showZoneToast('🚶 Dismounted vehicle', 1.6);
      }
      hudDirty = true;
    };

    const interactCycleStand = () => {
      if (isDead || inPvpZone || isRidingMetro || cycleAnim) return;
      if (propsRef.current.isGuest) {
        propsRef.current.onGuestBlocked?.('Sakura Cycle Riding');
        return;
      }
      if (activeVehicle === 'cycle') {
        const nearSt = world.findNearestCycleStand(playerPos.x, playerPos.y, playerPos.z, 6.2);
        startCycleDrop(nearSt);
        return;
      }
      if (activeVehicle) return;
      // 1. If standing near your own visible parked cycle on the street, pick it back up with animation!
      if (
        parkedCycle &&
        Math.hypot(playerPos.x - parkedCycle.x, playerPos.z - parkedCycle.z) <= 4.3 &&
        Math.abs(playerPos.y - parkedCycle.y) <= 2.6
      ) {
        startCyclePickupFromGround(
          parkedCycle.x,
          parkedCycle.y,
          parkedCycle.z,
          parkedCycle.yaw,
          parkedCycle.leanRoll,
          parkedCycle.steerRad,
          1.0,
        );
        return;
      }
      // 2. Otherwise roll a real bicycle right out of the nearest Cycle Stand bay & mount it!
      const stand = world.findNearestCycleStand(playerPos.x, playerPos.y, playerPos.z, 5.2);
      if (!stand) return;
      startCyclePickupFromStand(stand);
    };

    // =========================================================================
    // INTERACTIVE PHOTO MODE / SELFIE SPOTS
    // =========================================================================
    const applyPhotoCanvasFilter = () => {
      renderer.domElement.style.filter = isPhotoMode ? PHOTO_FILTER_CSS[photoFilter] : '';
    };

    const applyPhotoAnglePreset = (angle: PhotoModeAngle) => {
      photoAngle = angle;
      if (angle === 'selfie') {
        photoOrbitYaw = 0.22;
        photoOrbitPitch = 0.08;
        photoZoom = 0.92;
      } else if (angle === 'scenic') {
        photoOrbitYaw = 0.44;
        photoOrbitPitch = 0.14;
        photoZoom = 1.24;
      } else if (angle === 'lowHero') {
        photoOrbitYaw = -0.34;
        photoOrbitPitch = -0.15;
        photoZoom = 0.98;
      }
      hudDirty = true;
    };

    const playCameraShutterSound = () => {
      if (propsRef.current.audioMuted) return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const nowT = ctx.currentTime;
        const bufSize = Math.floor(ctx.sampleRate * 0.055);
        const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          const env = Math.exp(-i / (bufSize * 0.22));
          ch[i] = (Math.random() * 2 - 1) * env * 0.5;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400, nowT);
        bp.Q.setValueAtTime(1.1, nowT);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.32, nowT);
        gain.gain.exponentialRampToValueAtTime(0.001, nowT + 0.06);
        noise.connect(bp);
        bp.connect(gain);
        gain.connect(ctx.destination);
        noise.start(nowT);
        noise.stop(nowT + 0.06);
        setTimeout(() => {
          void ctx.close();
        }, 160);
      } catch {
        // Ignore audio context autoplay restrictions
      }
    };

    const goToPhotoSpot = (spotId: string) => {
      if (isDead) return;
      if (propsRef.current.isGuest) {
        propsRef.current.onGuestBlocked?.('Photo Mode & Selfie Spots');
        return;
      }
      if (inPvpZone) {
        showZoneToast('📸 Exit Hospital PVP Zone to use Sakura Photo Spots!', 2.4);
        return;
      }
      if (isRidingMetro) {
        showZoneToast('🚇 Exit the Sakura Metro first to visit a Photo Spot!', 2.4);
        return;
      }
      if (cycleAnim) return;
      if (ADMIN_ONLY_PHOTO_SPOT_IDS.has(spotId) && !propsRef.current.isAdmin) {
        showZoneToast('🔒 This preview area is currently Admin-only!', 2.2);
        return;
      }
      const spot = world.photoSpots.find((s) => s.id === spotId);
      if (!spot) return;

      if (isSittingOnBench) standUpFromBench(false);
      if (isAdminFlying) {
        isAdminFlying = false;
        flyVerticalCmd = 0;
      }
      // Keep Sakura Cycle if riding one (so you can pose with your bicycle!), otherwise dismount cars cleanly
      if (activeVehicle && activeVehicle !== 'cycle') {
        activeVehicle = null;
        vehicleManager.setActiveVehicle(null);
      }

      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }

      playerPos.set(spot.x, spot.y, spot.z);
      playerVel.set(0, 0, 0);
      isAirborne = false;
      isSliding = false;
      showcaseEmote = null;
      bodyYaw = spot.playerYaw;
      yaw = spot.playerYaw + Math.PI;
      vehicleVisualY = spot.y;
      terrainFollower.reset(spot.y);

      activePhotoSpot = spot;
      isPhotoMode = true;
      photoCamInit = false;
      perspective = 'tpp';
      isAimToggled = false;
      isLeftMouseHeld = false;
      isRightMouseHeld = false;
      photoPose = activeVehicle === 'cycle' ? null : 'wave';
      photoPoseTime = 0;
      applyPhotoAnglePreset('selfie');
      applyPhotoCanvasFilter();
      showZoneToast(`📸 ${spot.name} — ${spot.subtitle}`, 2.6);
      hudDirty = true;
    };

    const enterPhotoMode = (spotId?: string | null) => {
      if (isDead) return;
      if (propsRef.current.isGuest) {
        propsRef.current.onGuestBlocked?.('Photo Mode & Selfie Spots');
        return;
      }
      if (inPvpZone) {
        showZoneToast('📸 Photo Mode is available in Sakura City Safe Zone!', 2.4);
        return;
      }
      if (isRidingMetro) {
        showZoneToast('🚇 Step off the Sakura Metro to open Photo Mode!', 2.4);
        return;
      }
      if (cycleAnim) return;

      if (spotId) {
        goToPhotoSpot(spotId);
        return;
      }

      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      playerVel.set(0, 0, 0);
      isSliding = false;
      isAimToggled = false;
      isLeftMouseHeld = false;
      isRightMouseHeld = false;
      perspective = 'tpp';

      // If standing near a scenic Photo Spot, lock onto its framing automatically!
      const nearSpot = world.findNearestPhotoSpot(playerPos.x, playerPos.y, playerPos.z, 5.2);
      if (nearSpot) {
        activePhotoSpot = nearSpot;
        if (!isSittingOnBench) {
          bodyYaw = nearSpot.playerYaw;
          yaw = nearSpot.playerYaw + Math.PI;
        }
        photoPose = activeVehicle === 'cycle' || isSittingOnBench ? null : 'wave';
      } else {
        activePhotoSpot = null;
        photoPose = showcaseEmote;
      }

      isPhotoMode = true;
      photoPoseTime = 0;
      photoCamInit = false;
      applyPhotoAnglePreset(nearSpot ? 'selfie' : 'scenic');
      applyPhotoCanvasFilter();
      hudDirty = true;
    };

    const exitPhotoMode = () => {
      if (!isPhotoMode) return;
      isPhotoMode = false;
      activePhotoSpot = null;
      photoPose = null;
      photoCamInit = false;
      applyPhotoCanvasFilter();
      hudDirty = true;
    };

    const setPhotoPoseCmd = (pose: AnimationName | null) => {
      if (!isPhotoMode) return;
      if (activeVehicle === 'cycle' || isSittingOnBench) {
        photoPose = null;
      } else {
        photoPose = pose;
        photoPoseTime = 0;
      }
      hudDirty = true;
    };

    const setPhotoFilterCmd = (filter: PhotoModeFilter) => {
      photoFilter = filter;
      applyPhotoCanvasFilter();
      hudDirty = true;
    };

    const setPhotoZoomCmd = (zoom: number) => {
      photoZoom = THREE.MathUtils.clamp(zoom, 0.55, 1.85);
      hudDirty = true;
    };

    const capturePhotoScreenshot = (includeWatermark = true): string | null => {
      // Temporarily hide floating chat bubbles and remote nameplates so the PNG is cinema-clean!
      const prevLocalBubbleVis = localBubbleAnchor.visible;
      localBubbleAnchor.visible = false;
      const savedRemoteUi: Array<{ vis: RemotePlayerVisual; np: boolean; cb: boolean }> = [];
      for (const vis of remoteVisuals.values()) {
        savedRemoteUi.push({
          vis,
          np: vis.nameplate.sprite.visible,
          cb: vis.chatBubble.group.visible,
        });
        vis.nameplate.sprite.visible = false;
        vis.chatBubble.setVisible(false);
      }

      // Render fresh WebGL frame immediately before capturing the drawing buffer
      renderer.render(scene, camera);

      const srcCanvas = renderer.domElement;
      const outW = srcCanvas.width || 1280;
      const outH = srcCanvas.height || 720;
      const offscreen = document.createElement('canvas');
      offscreen.width = outW;
      offscreen.height = outH;
      const ctx = offscreen.getContext('2d');
      let dataUrl: string | null = null;

      if (ctx) {
        const cssFilter = PHOTO_FILTER_CSS[photoFilter];
        if (cssFilter && cssFilter !== 'none') {
          ctx.filter = cssFilter;
        }
        ctx.drawImage(srcCanvas, 0, 0, outW, outH);
        ctx.filter = 'none';

        if (includeWatermark) {
          const pad = Math.max(18, Math.round(outW * 0.02));
          const titleSize = Math.max(18, Math.round(outW * 0.017));
          const subSize = Math.max(12, Math.round(outW * 0.0105));
          ctx.save();
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.shadowColor = 'rgba(10, 8, 22, 0.85)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = 'rgba(255, 241, 248, 0.94)';
          ctx.font = `900 ${titleSize}px "Inter", system-ui, sans-serif`;
          ctx.fillText('PETALFALL · SAKURA CITY', outW - pad, outH - pad - subSize - 4);
          ctx.fillStyle = 'rgba(249, 168, 212, 0.92)';
          ctx.font = `700 ${subSize}px "Inter", system-ui, sans-serif`;
          const spotTag = activePhotoSpot ? activePhotoSpot.name : zoneName;
          ctx.fillText(spotTag.toUpperCase(), outW - pad, outH - pad);
          ctx.restore();
        }

        try {
          dataUrl = offscreen.toDataURL('image/png');
          const link = document.createElement('a');
          const slug = (activePhotoSpot?.id ?? 'sakura-city').replace(/[^a-z0-9-]/gi, '-');
          link.download = `petalfall-${slug}-${Date.now()}.png`;
          link.href = dataUrl;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch {
          dataUrl = null;
        }
      }

      // Restore floating UI & render normal frame
      localBubbleAnchor.visible = prevLocalBubbleVis;
      for (let i = 0; i < savedRemoteUi.length; i++) {
        const s = savedRemoteUi[i];
        s.vis.nameplate.sprite.visible = s.np;
        s.vis.chatBubble.setVisible(s.cb);
      }
      renderer.render(scene, camera);
      playCameraShutterSound();
      return dataUrl;
    };

    const selectCarSkin = (skinId: CarSkinId) => {
      if (!(skinId in CAR_SKINS)) return;
      activeCarSkin = skinId;
      vehicleManager.setCarSkin(skinId);
      saveCarSkin(skinId);
      const targetVehicle = CAR_SKINS[skinId].vehicleId;
      if (activeVehicle && activeVehicle !== targetVehicle && propsRef.current.isAdmin) {
        activeVehicle = targetVehicle;
        carPhysics.reset(bodyYaw, carPhysics.vx, carPhysics.vz);
        vehicleManager.setActiveVehicle(targetVehicle, true);
      }
      showZoneToast(`🎨 ${CAR_SKINS[skinId].name}`, 2.4);
      hudDirty = true;
    };

    const selectStudioVehicle = (carId: CarId, skinOverride?: CarSkinConfig) => {
      if (!(carId in CARS)) return;
      if (isDead) return;
      if (inPvpZone) {
        showZoneToast('⚔️ Vehicles are disabled inside Hospital PVP Zone!', 2.4);
        return;
      }
      if (isRidingMetro) {
        showZoneToast('🚇 Exit the Sakura Metro first to summon a vehicle!', 2.4);
        return;
      }
      if (isAdminFlying) {
        isAdminFlying = false;
        flyVerticalCmd = 0;
      }
      clearParkedCycleAndAnim(true);
      const wasCar = isFourWheelCarId(activeVehicle);
      vehicleManager.setStudioVehicle(carId, skinOverride);
      activeVehicle = vehicleManager.getActiveVehicle();
      terrainFollower.reset(playerPos.y);
      vehicleVisualY = playerPos.y;
      lastSlopeSin = 0;
      smoothedVehicleCamInit = false;
      if (!wasCar) {
        carPhysics.reset(bodyYaw, 0, 0);
      } else {
        carPhysics.reset(bodyYaw, carPhysics.vx, carPhysics.vz);
      }
      showcaseEmote = null;
      perspective = 'tpp';
      isAimToggled = false;
      isSliding = false;
      const meta = CARS[carId];
      audio.playJump(false);
      showZoneToast(
        `${meta.fullName} (${meta.horsepower}) — W/S Gas & Brake · A/D Steer · Space Drift · Shift Boost`,
        3.2,
      );
      hudDirty = true;
    };

    const updateStudioSkin = (patch: Partial<CarSkinConfig>) => {
      const nextSkin: CarSkinConfig = { ...vehicleManager.getActiveStudioSkin(), ...patch };
      vehicleManager.applyStudioSkin(nextSkin);
      hudDirty = true;
    };

    const toggleAdminFly = () => {
      if (!propsRef.current.isAdmin) return;
      if (isDead) return;
      if (inPvpZone) {
        showZoneToast('⚔️ Flight is only available in Sakura City Safe Zone!', 2.4);
        return;
      }
      if (isRidingMetro) {
        showZoneToast('🚇 Exit Sakura Metro before flying!', 2.4);
        return;
      }
      if (isAdminFlying) {
        isAdminFlying = false;
        flyVerticalCmd = 0;
        showZoneToast('🛬 Admin Flight OFF — Descending to ground', 2.0);
      } else {
        clearParkedCycleAndAnim(true);
        if (activeVehicle) {
          activeVehicle = null;
          vehicleManager.setActiveVehicle(null);
          vehicleSteerInput = 0;
          isVehicleBoosting = false;
        }
        isAdminFlying = true;
        flyAnimTime = 0;
        flyVerticalCmd = 0;
        showcaseEmote = null;
        isSliding = false;
        isAimToggled = false;
        perspective = 'tpp';
        const gY = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y);
        if (playerPos.y < gY + 1.4) {
          playerPos.y = gY + 1.4;
        }
        playerVel.y = 4.5;
        isAirborne = true;
        audio.playJump(true);
        _sparkPos.set(playerPos.x, playerPos.y, playerPos.z);
        vfx.spawnShockwave(_sparkPos, 0x38bdf8, 3.2, 0.35);
        showZoneToast('🦸 Admin Flight ON! Space/Up = Climb · C/Down = Descend · Shift = Boost', 3.4);
      }
      hudDirty = true;
    };

    const syncPvpZoneState = (silent = false) => {
      const nowInPvp = !isRidingMetro && world.isInHospitalPvpZone(playerPos.x, playerPos.z);
      if (nowInPvp && propsRef.current.isGuest) {
        // Strictly keep Guest Mode visitors in Safe Zone (PVP is disabled for guests)
        playerPos.z = Math.min(playerPos.z, HOSPITAL_PVP_BOUNDS.z0 - 2.5);
        playerPos.y = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y + 0.5);
        playerVel.z = Math.min(0, playerVel.z);
        inPvpZone = false;
        disarmForSafeZone();
        const nowMs = performance.now();
        if (!silent && nowMs - lastGuestPvpBlockMs > 3200) {
          lastGuestPvpBlockMs = nowMs;
          showZoneToast('🔒 Hospital PVP requires sign-in — Exploring Safe Zone as Guest', 3.0);
          propsRef.current.onGuestBlocked?.('Hospital PVP Arena');
        }
        hudDirty = true;
        return;
      }
      if (nowInPvp !== inPvpZone) {
        inPvpZone = nowInPvp;
        if (nowInPvp) {
          if (isAdminFlying) {
            isAdminFlying = false;
            flyVerticalCmd = 0;
          }
          clearParkedCycleAndAnim(true);
          if (activeVehicle) {
            activeVehicle = null;
            vehicleManager.setActiveVehicle(null);
            vehicleSteerInput = 0;
            isVehicleBoosting = false;
          }
          displayedWeapon = activeWeapon;
          isSwitching = true;
          switchElapsed = 0;
          equipProgress = 0;
          audio.playWeaponSwitch(activeWeapon === 'scissors');
          if (!silent) {
            showZoneToast('⚔️ Entered Sakura Hospital PVP Zone — Weapons Equipped!');
          }
        } else {
          disarmForSafeZone();
          if (!silent) {
            showZoneToast(
              isGtaActive()
                ? '🚲 Sakura City Safe Zone — GTA Bike Stealing Active'
                : '🛡️ Safe Zone — Weapons Removed (No PVP Outside Hospital)',
            );
          }
        }
        hudDirty = true;
      }
    };

    const stealNearbyGtaVehicle = () => {
      if (!isGtaActive() || isDead || isRidingMetro || activeVehicle || isAdminFlying) return;
      const nearby = gtaRenderer.findNearestStealableRider(playerPos, 8.6);
      if (!nearby) return;
      propsRef.current.onGtaStealVehicle?.(nearby.npcId);
    };

    const exitMetroCar = (forceSafe = false) => {
      if (!isRidingMetro || ridingCarIdx < 0) return;
      const metro = world.getMetroState();
      if (!forceSafe && metro.speed >= 10) {
        showZoneToast('🚇 Wait for the Sakura Metro to stop at a station to exit!', 2.2);
        return;
      }
      const exitT = world.getMetroExitTransform(ridingCarIdx);
      world.setMetroCarInterior(ridingCarIdx, false);
      isRidingMetro = false;
      isSeatedInMetro = false;
      ridingCarIdx = -1;
      playerPos.set(exitT.x, exitT.y, exitT.z);
      playerVel.set(0, 0, 0);
      yaw = exitT.yaw;
      showZoneToast(`🚇 Exited at ${exitT.stationName}`, 2.6);
      syncPvpZoneState(true);
      hudDirty = true;
    };

    const toggleMetroRide = () => {
      if (isDead || inPvpZone) return;
      if (isRidingMetro) {
        exitMetroCar(false);
        return;
      }
      const metro = world.getMetroState();
      const nearCar = world.findNearMetroCar(playerPos.x, playerPos.y, playerPos.z);
      if (nearCar >= 0 && metro.speed < 10) {
        if (isSittingOnBench) standUpFromBench(true);
        ridingCarIdx = nearCar;
        isRidingMetro = true;
        isSeatedInMetro = false;
        metroLocalX = 0;
        metroLocalZ = 0;
        metroKnockCooldown = 0;
        metroTumbleTimer = 0;
        showcaseEmote = null;
        if (isAdminFlying) {
          isAdminFlying = false;
          flyVerticalCmd = 0;
        }
        clearParkedCycleAndAnim(true);
        if (activeVehicle) {
          activeVehicle = null;
          vehicleManager.setActiveVehicle(null);
          vehicleSteerInput = 0;
          isVehicleBoosting = false;
        }
        disarmForSafeZone();
        world.setMetroCarInterior(nearCar, true);
        showZoneToast('🚇 Boarded Sakura Metro! Press [F] to Sit, [R] to Exit at Station', 3.2);
        hudDirty = true;
      }
    };

    const toggleMetroSit = () => {
      if (!isRidingMetro) return;
      if (isSeatedInMetro) {
        isSeatedInMetro = false;
        metroLocalX = 0;
        showZoneToast('Standing in Metro cabin', 1.6);
      } else {
        // Pick closest seat to current cabin position
        let bestIdx = 0;
        let bestD = 1e9;
        for (let i = 0; i < METRO_SEATS.length; i++) {
          const s = METRO_SEATS[i];
          const d = Math.hypot(s.x - metroLocalX, s.z - metroLocalZ);
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        metroSeatIdx = bestIdx;
        isSeatedInMetro = true;
        metroLocalX = METRO_SEATS[bestIdx].x;
        metroLocalZ = METRO_SEATS[bestIdx].z;
        showZoneToast('🪑 Seated on Sakura Metro — Press [F] to Stand', 1.8);
      }
      hudDirty = true;
    };

    const clearKillerSpectate = () => {
      if (killerType === 'remote' && killerUid) {
        const kv = remoteVisuals.get(killerUid);
        if (kv) kv.root.visible = true;
      }
      for (let i = 0; i < botManager.bots.length; i++) {
        botManager.bots[i].rig.root.visible = true;
      }
      killerType = null;
      killerUid = null;
      killerBotId = null;
      killerName = null;
      killerWeapon = null;
      killerWasHeadshot = false;
      spectateInitialized = false;
      playerRig.root.visible = true;
    };

    const respawnAtHospital = () => {
      if (isRidingMetro) exitMetroCar(true);
      const spot = pickRandomHospitalSpawn();
      isDead = false;
      respawnTimer = 0;
      clearKillerSpectate();
      playerPos.set(spot.x, spot.y, spot.z);
      playerPos.y = world.getGroundHeightAt(playerPos.x, playerPos.z, spot.y + 0.5);
      world.resolveHorizontalCollision(playerPos, 0.48, 1.88);
      playerVel.set(0, 0, 0);
      yaw = spot.yaw;
      pitch = -0.04;
      bodyYaw = yaw + Math.PI;
      playerRig.root.rotation.x = 0;
      hp = maxHp;
      stamina = 100;
      isSliding = false;
      slideElapsed = 0;
      slideBlend = 0;
      metroKnockCooldown = 0;
      metroTumbleTimer = 0;
      isReloading = false;
      reloadElapsed = 0;
      isAimToggled = false;
      isRightMouseHeld = false;
      isLeftMouseHeld = false;
      showcaseEmote = null;
      ammoByWeapon.surgeGun = ARENA_WEAPONS.surgeGun.magSize;
      ammoByWeapon.surgeBlaster = ARENA_WEAPONS.surgeBlaster.magSize;
      inPvpZone = true;
      displayedWeapon = activeWeapon;
      isSwitching = true;
      switchElapsed = 0;
      equipProgress = 0;
      vfx.spawnShockwave(new THREE.Vector3(playerPos.x, playerPos.y + 0.25, playerPos.z), 0x38bdf8, 2.2, 0.42);
      showZoneToast(`🏥 Respawned at ${spot.name}!`, 2.8);
      hudDirty = true;
    };

    const respawnAtSakuraCity = () => {
      if (isRidingMetro) exitMetroCar(true);
      isDead = false;
      killedInGtaCity = false;
      respawnTimer = 0;
      clearKillerSpectate();
      clearParkedCycleAndAnim(true);
      if (activeVehicle) {
        activeVehicle = null;
        vehicleManager.setActiveVehicle(null);
        vehicleSteerInput = 0;
        isVehicleBoosting = false;
      }
      playerPos.set(6, 0, 36);
      playerPos.y = world.getGroundHeightAt(playerPos.x, playerPos.z, 0.5);
      world.resolveHorizontalCollision(playerPos, 0.48, 1.88);
      playerVel.set(0, 0, 0);
      yaw = Math.PI;
      pitch = -0.04;
      bodyYaw = 0;
      playerRig.root.rotation.x = 0;
      hp = maxHp;
      stamina = 100;
      isSliding = false;
      slideElapsed = 0;
      slideBlend = 0;
      metroKnockCooldown = 0;
      metroTumbleTimer = 0;
      isReloading = false;
      reloadElapsed = 0;
      isAimToggled = false;
      isRightMouseHeld = false;
      isLeftMouseHeld = false;
      showcaseEmote = null;
      ammoByWeapon.surgeGun = ARENA_WEAPONS.surgeGun.magSize;
      ammoByWeapon.surgeBlaster = ARENA_WEAPONS.surgeBlaster.magSize;
      inPvpZone = false;
      vfx.spawnShockwave(new THREE.Vector3(playerPos.x, playerPos.y + 0.25, playerPos.z), 0x38bdf8, 2.2, 0.42);
      showZoneToast('🌸 Respawned in Sakura City — Wanted Level Cleared!', 3.0);
      hudDirty = true;
    };

    const resetPlayer = () => {
      if (isRidingMetro) exitMetroCar(true);
      isSittingOnBench = false;
      activeBench = null;
      activeBenchSeat = null;
      isAdminFlying = false;
      flyVerticalCmd = 0;
      isDead = false;
      killedInGtaCity = false;
      respawnTimer = 0;
      clearKillerSpectate();
      playerPos.set(6, 0, 36);
      playerPos.y = world.getGroundHeightAt(playerPos.x, playerPos.z, 0.5);
      playerVel.set(0, 0, 0);
      yaw = Math.PI;
      pitch = -0.04;
      bodyYaw = 0;
      playerRig.root.rotation.x = 0;
      hp = maxHp;
      stamina = 100;
      metroKnockCooldown = 0;
      metroTumbleTimer = 0;
      showcaseEmote = null;
      ammoByWeapon.surgeGun = ARENA_WEAPONS.surgeGun.magSize;
      ammoByWeapon.surgeBlaster = ARENA_WEAPONS.surgeBlaster.magSize;
      disarmForSafeZone();
      inPvpZone = false;
      showZoneToast(
        isGtaActive()
          ? '🚲 Returned to Sakura Village (Admin GTA Bike Steal Active)'
          : '🌸 Returned to Sakura Village Safe Zone (Weapons Removed)',
        2.8,
      );
      hudDirty = true;
    };

    const teleportToSpot = (spotId: string) => {
      const spot = FAST_TRAVEL_SPOTS.find((s) => s.id === spotId);
      if (!spot) return;
      if (spot.adminOnly && !propsRef.current.isAdmin) {
        showZoneToast('🔒 This preview area is currently Admin-only!', 2.2);
        return;
      }
      if (propsRef.current.isGuest && spot.isPvp) {
        propsRef.current.onGuestBlocked?.('Hospital PVP Arena');
        return;
      }
      if (isPhotoMode) exitPhotoMode();
      if (isRidingMetro) exitMetroCar(true);
      isAdminFlying = false;
      flyVerticalCmd = 0;
      isDead = false;
      respawnTimer = 0;
      clearKillerSpectate();
      playerRig.root.rotation.x = 0;

      // When pressing the PVP Zone drop button, drop at a random Hospital PVP location to avoid spawn stacking
      const dropSpot = spotId === 'hosp_gate' ? pickRandomHospitalSpawn() : spot;
      playerPos.set(dropSpot.x, dropSpot.y, dropSpot.z);
      playerPos.y = world.getGroundHeightAt(dropSpot.x, dropSpot.z, dropSpot.y + 0.5);
      world.resolveHorizontalCollision(playerPos, 0.48, 1.88);
      playerVel.set(0, 0, 0);
      yaw = dropSpot.yaw;
      pitch = -0.04;
      bodyYaw = yaw + Math.PI;
      showcaseEmote = null;
      isSittingOnBench = false;
      activeBench = null;
      activeBenchSeat = null;
      isSliding = false;
      slideElapsed = 0;
      slideBlend = 0;
      metroKnockCooldown = 0;
      metroTumbleTimer = 0;
      hp = maxHp;
      ammoByWeapon.surgeGun = ARENA_WEAPONS.surgeGun.magSize;
      ammoByWeapon.surgeBlaster = ARENA_WEAPONS.surgeBlaster.magSize;

      if (cycleAnim) {
        clearParkedCycleAndAnim(true);
      }
      const destPvp = world.isInHospitalPvpZone(playerPos.x, playerPos.z);
      inPvpZone = destPvp;
      if (destPvp) {
        clearParkedCycleAndAnim(true);
        if (activeVehicle) {
          activeVehicle = null;
          vehicleManager.setActiveVehicle(null);
          vehicleSteerInput = 0;
          isVehicleBoosting = false;
        }
        displayedWeapon = activeWeapon;
        isSwitching = true;
        switchElapsed = 0;
        equipProgress = 0;
        audio.playWeaponSwitch(activeWeapon === 'scissors');
        vfx.spawnShockwave(new THREE.Vector3(playerPos.x, playerPos.y + 0.25, playerPos.z), 0xf43f5e, 2.2, 0.4);
        showZoneToast(`⚔️ Dropped into ${dropSpot.name} (PVP Active — Weapons Equipped!)`, 3.2);
      } else {
        disarmForSafeZone();
        showZoneToast(`${spot.icon} Teleported to ${spot.name} (Safe Zone — No PVP)`, 2.8);
      }
      hudDirty = true;
    };

    const selectWeapon = (next: ArenaWeaponId) => {
      if (!isArmedNow() || isDead) return;
      if (next === activeWeapon) return;
      activeWeapon = next;
      isSwitching = true;
      switchElapsed = 0;
      equipProgress = 0;
      isReloading = false;
      reloadElapsed = 0;
      recoil = 0;
      muzzleFlash = 0;
      meleeSwingTimer = 0;
      if (next === 'scissors') {
        isAimToggled = false;
      }
      audio.playWeaponSwitch(next === 'scissors');
      hudDirty = true;
    };

    const startReload = () => {
      if (!isArmedNow() || isDead) return;
      const spec = ARENA_WEAPONS[activeWeapon];
      if (spec.isMelee || isReloading || (isSwitching && equipProgress < 0.72)) return;
      if (ammoByWeapon[activeWeapon] >= spec.magSize) return;
      isReloading = true;
      reloadElapsed = 0;
      reloadStageDone.out = false;
      reloadStageDone.in = false;
      reloadStageDone.rack = false;
      isAimToggled = false;
      hudDirty = true;
    };

    const startSlide = () => {
      if (!isArmedNow() || isDead) return;
      if (isSliding || isAirborne || stamina < 20) return;
      showcaseEmote = null;
      isSliding = true;
      slideElapsed = 0;
      stamina = Math.max(0, stamina - 26);

      _camForward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
      _camRight.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
      _slideDir.set(0, 0, 0);
      if (keys.has('KeyW') || keys.has('ArrowUp')) _slideDir.add(_camForward);
      if (keys.has('KeyS') || keys.has('ArrowDown')) _slideDir.sub(_camForward);
      if (keys.has('KeyD') || keys.has('ArrowRight')) _slideDir.add(_camRight);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) _slideDir.sub(_camRight);
      if (Math.abs(mobileInput.moveY) > 0.05) {
        _slideDir.addScaledVector(_camForward, mobileInput.moveY);
      }
      if (Math.abs(mobileInput.moveX) > 0.05) {
        _slideDir.addScaledVector(_camRight, mobileInput.moveX);
      }
      if (_slideDir.lengthSq() < 0.01) {
        _slideDir.copy(_camForward);
      } else {
        _slideDir.normalize();
      }

      playerVel.x = THREE.MathUtils.lerp(playerVel.x, _slideDir.x * 16.5, 0.72);
      playerVel.z = THREE.MathUtils.lerp(playerVel.z, _slideDir.z * 16.5, 0.72);
      audio.playSlideWhoosh();
      hudDirty = true;
    };

    const triggerSurgeAbility = () => {
      if (!isArmedNow() || isDead) return;
      if (abilityCooldown > 0) return;
      showcaseEmote = null;
      abilityCooldown = ABILITY_MAX_COOLDOWN;
      abilityBurstTimer = 0.52;

      _camForward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
      playerVel.x = _camForward.x * 15.5;
      playerVel.z = _camForward.z * 15.5;
      playerVel.y = Math.max(playerVel.y, 7.6);
      isAirborne = true;
      isSliding = false;

      _sparkPos.set(playerPos.x, playerPos.y + 0.65, playerPos.z);
      vfx.spawnShockwave(_sparkPos, 0x38bdf8, 6.2, 0.48);
      _sparkPos.set(playerPos.x, playerPos.y + 1.05, playerPos.z);
      vfx.spawnShockwave(_sparkPos, 0x60a5fa, 4.4, 0.36);
      vfx.spawnSparks(_sparkPos, 20, 'cyan', 9);
      audio.playSurgeAbility();

      let hitAny = false;
      let killedAny = false;
      for (let i = 0; i < botManager.bots.length; i++) {
        const bot = botManager.bots[i];
        if (!bot.alive) continue;
        const dist = bot.pos.distanceTo(playerPos);
        if (dist <= 7.2) {
          _knockDir.subVectors(bot.pos, playerPos);
          _knockDir.y = 0;
          if (_knockDir.lengthSq() > 0.001) _knockDir.normalize();
          else _knockDir.copy(_camForward);

          const killed = botManager.damageBot(bot, 58, _knockDir, 11);
          vfx.spawnSparks(new THREE.Vector3(bot.pos.x, bot.pos.y + 1.15, bot.pos.z), 10, 'cyan', 8);
          hitAny = true;
          if (killed) {
            kills++;
            streak++;
            killedAny = true;
            pushKillFeed('YOU', bot.name, 'Surge Nova', false);
          }
        }
      }

      for (const vis of remoteVisuals.values()) {
        if (!vis.inPvpZone || vis.isDead) continue;
        const dist = vis.root.position.distanceTo(playerPos);
        if (dist <= 7.2) {
          const hitPt = new THREE.Vector3(
            vis.root.position.x,
            vis.root.position.y + 1.15,
            vis.root.position.z,
          );
          const killed = applyRemotePlayerHit(vis, 58, hitPt, 'Surge Nova', false, 12);
          hitAny = true;
          if (killed) killedAny = true;
        }
      }

      if (hitAny) {
        hitMarker = killedAny ? 'kill' : 'body';
        hitMarkerTimer = killedAny ? 0.3 : 0.18;
        audio.playHitMarker(killedAny ? 'kill' : 'body');
      }
      hudDirty = true;
    };

    const triggerMeleeSwing = (heavy: boolean) => {
      if (!isArmedNow() || isDead) return;
      if (fireCooldown > 0 || (isSwitching && equipProgress < 0.72)) return;
      showcaseEmote = null;
      const spec = ARENA_WEAPONS.scissors;
      isHeavyMelee = heavy;
      meleeSwingDuration = heavy ? 0.44 : 0.32;
      meleeSwingTimer = 1.0;
      meleeHitApplied = false;
      fireCooldown = heavy ? 0.54 : spec.fireInterval;
      meleeComboIndex = (meleeComboIndex + 1) % 3;
      lastShotMs = Date.now();

      _camForward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
      if (!isSliding) {
        const dashBoost = heavy ? 12.5 : 7.0;
        playerVel.x = THREE.MathUtils.lerp(playerVel.x, _camForward.x * dashBoost, 0.65);
        playerVel.z = THREE.MathUtils.lerp(playerVel.z, _camForward.z * dashBoost, 0.65);
      }

      audio.playScissorsSnip(heavy);
      hudDirty = true;
    };

    const performMeleeHitDetection = () => {
      if (!isArmedNow() || isDead) return;
      const spec = ARENA_WEAPONS.scissors;
      const reach = isHeavyMelee ? spec.range + 1.1 : spec.range;
      const dmg = isHeavyMelee ? 160 : spec.damage;

      camera.getWorldPosition(_rayOrigin);
      camera.getWorldDirection(_rayDir);
      _camForward.set(_rayDir.x, 0, _rayDir.z);
      if (_camForward.lengthSq() > 0.0001) _camForward.normalize();
      else _camForward.set(-Math.sin(yaw), 0, -Math.cos(yaw));

      const directHit = botManager.raycastBots(_rayOrigin, _rayDir, reach + 2.4);
      const hitSet = new Set<number>();

      let hitBest: 'none' | 'body' | 'head' | 'kill' = 'none';
      const applyScissorHit = (botIdx: number) => {
        const bot = botManager.bots[botIdx];
        if (!bot || !bot.alive || hitSet.has(bot.id)) return;
        hitSet.add(bot.id);

        const dx = bot.pos.x - playerPos.x;
        const dz = bot.pos.z - playerPos.z;
        _knockDir.set(dx, 0, dz);
        if (_knockDir.lengthSq() > 0.001) _knockDir.normalize();
        else _knockDir.copy(_camForward);

        const killed = botManager.damageBot(bot, dmg, _knockDir, isHeavyMelee ? 11 : 7);
        _sparkPos.set(bot.pos.x, bot.pos.y + 1.15, bot.pos.z);
        vfx.spawnSparks(_sparkPos, isHeavyMelee ? 14 : 10, isHeavyMelee ? 'gold' : 'cyan', 9);
        vfx.spawnShockwave(_sparkPos, 0x22d3ee, isHeavyMelee ? 2.1 : 1.5, 0.28);

        if (killed) {
          kills++;
          streak++;
          hitBest = 'kill';
          pushKillFeed('YOU', bot.name, isHeavyMelee ? 'Scissors X-Snip' : 'Scissors', false);
        } else if (hitBest !== 'kill') {
          hitBest = isHeavyMelee ? 'head' : 'body';
        }
      };

      if (directHit) {
        const dPlayer = directHit.bot.pos.distanceTo(playerPos);
        if (dPlayer <= reach + 0.65) {
          const idx = botManager.bots.indexOf(directHit.bot);
          if (idx !== -1) applyScissorHit(idx);
        }
      }

      for (let i = 0; i < botManager.bots.length; i++) {
        const bot = botManager.bots[i];
        if (!bot.alive || hitSet.has(bot.id)) continue;
        const dx = bot.pos.x - playerPos.x;
        const dy = Math.abs(bot.pos.y - playerPos.y);
        const dz = bot.pos.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > reach || dy > 2.2) continue;

        _knockDir.set(dx, 0, dz);
        if (_knockDir.lengthSq() > 0.001) _knockDir.normalize();
        const dot = _knockDir.dot(_camForward);
        if (dot > 0.12 || dist < 1.6) {
          applyScissorHit(i);
        }
      }

      // Check live multiplayer opponents inside melee reach & cone
      const remoteHitSet = new Set<string>();
      const directRemote = raycastRemotePlayers(_rayOrigin, _rayDir, reach + 2.4);
      const applyRemoteScissors = (vis: RemotePlayerVisual) => {
        if (!vis.inPvpZone || vis.isDead || remoteHitSet.has(vis.uid)) return;
        remoteHitSet.add(vis.uid);
        _sparkPos.set(vis.root.position.x, vis.root.position.y + 1.15, vis.root.position.z);
        vfx.spawnShockwave(_sparkPos, 0x22d3ee, isHeavyMelee ? 2.1 : 1.5, 0.28);
        const killed = applyRemotePlayerHit(
          vis,
          dmg,
          _sparkPos.clone(),
          isHeavyMelee ? 'Scissors X-Snip' : 'Scissors',
          false,
          isHeavyMelee ? 14 : 10,
        );
        if (killed) {
          hitBest = 'kill';
        } else if (hitBest !== 'kill') {
          hitBest = isHeavyMelee ? 'head' : 'body';
        }
      };

      if (directRemote && directRemote.vis.root.position.distanceTo(playerPos) <= reach + 0.85) {
        applyRemoteScissors(directRemote.vis);
      }
      for (const vis of remoteVisuals.values()) {
        if (!vis.inPvpZone || vis.isDead || remoteHitSet.has(vis.uid)) continue;
        const dx = vis.root.position.x - playerPos.x;
        const dy = Math.abs(vis.root.position.y - playerPos.y);
        const dz = vis.root.position.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > reach + 0.35 || dy > 2.2) continue;
        _knockDir.set(dx, 0, dz);
        if (_knockDir.lengthSq() > 0.001) _knockDir.normalize();
        const dot = _knockDir.dot(_camForward);
        if (dot > 0.1 || dist < 1.8) {
          applyRemoteScissors(vis);
        }
      }

      // GTA Mode Melee Hits against Street NPCs & Police
      if (isGtaActive()) {
        const gtaTargets = gtaRenderer.findMeleeTargets(playerPos, _camForward, reach + 0.5);
        for (let i = 0; i < gtaTargets.length; i++) {
          const tgt = gtaTargets[i];
          _sparkPos.set(tgt.pos.x, tgt.pos.y + 1.15, tgt.pos.z);
          vfx.spawnSparks(_sparkPos, isHeavyMelee ? 14 : 10, 'gold', 9);
          vfx.spawnShockwave(_sparkPos, 0xf59e0b, 1.5, 0.28);
          if (tgt.kind === 'npc') {
            propsRef.current.onGtaAttackNpc?.(
              tgt.id,
              dmg,
              isHeavyMelee ? 'Scissors X-Snip' : 'Scissors',
              true,
            );
          } else {
            propsRef.current.onGtaAttackPolice?.(
              tgt.id,
              dmg,
              isHeavyMelee ? 'Scissors X-Snip' : 'Scissors',
              true,
            );
          }
          hitBest = isHeavyMelee ? 'kill' : 'body';
        }
      }

      if (hitBest !== 'none') {
        hitMarker = hitBest;
        hitMarkerTimer = hitBest === 'kill' ? 0.32 : 0.16;
        audio.playHitMarker(hitBest);
        hudDirty = true;
      }
    };

    const fireRangedWeapon = () => {
      if (!isArmedNow() || isDead) return;
      const spec = ARENA_WEAPONS[activeWeapon];
      if (spec.isMelee || fireCooldown > 0 || isReloading || (isSwitching && equipProgress < 0.72)) return;

      if (ammoByWeapon[activeWeapon] <= 0) {
        startReload();
        return;
      }

      showcaseEmote = null;
      ammoByWeapon[activeWeapon] -= 1;
      fireCooldown = spec.fireInterval;
      recoil = 1.0;
      muzzleFlash = 1.0;
      combatReadyTimer = 0.55;
      lastShotMs = Date.now();

      const isSniper = activeWeapon === 'surgeBlaster';
      const aimFactor = 1 - aimBlend * 0.52;
      pitch = THREE.MathUtils.clamp(
        pitch + (isSniper ? 0.032 : 0.0072) * aimFactor,
        -1.25,
        1.22,
      );

      if (isSniper) audio.playSurgeBlasterShot();
      else audio.playSurgeGunShot();

      camera.getWorldPosition(_rayOrigin);
      camera.getWorldDirection(_rayDir);

      let spreadRad = isSniper ? 0.011 : 0.013;
      if (isSniper && scopeBlend > 0.55) {
        spreadRad = 0.00025;
      } else if (aimBlend > 0.35) {
        spreadRad *= 0.34;
      }
      if (isAirborne) spreadRad *= isSniper && scopeBlend > 0.55 ? 1.8 : 1.35;
      if (isSliding) spreadRad *= 1.05;

      _shotDir
        .copy(_rayDir)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * spreadRad,
            (Math.random() - 0.5) * spreadRad,
            (Math.random() - 0.5) * spreadRad,
          ),
        )
        .normalize();

      const worldDist = world.raycastWorldDistance(_rayOrigin, _shotDir, spec.range);
      const botHit = inPvpZone ? botManager.raycastBots(_rayOrigin, _shotDir, worldDist) : null;
      const remoteHit = inPvpZone
        ? raycastRemotePlayers(
            _rayOrigin,
            _shotDir,
            botHit ? Math.min(worldDist, botHit.distance) : worldDist,
          )
        : null;
      const maxGtaDist = remoteHit
        ? Math.min(worldDist, remoteHit.distance)
        : botHit
          ? Math.min(worldDist, botHit.distance)
          : worldDist;
      const gtaHit = isGtaActive()
        ? gtaRenderer.raycastTarget(_rayOrigin, _shotDir, maxGtaDist)
        : null;

      let finalDist = worldDist;
      if (gtaHit) {
        finalDist = gtaHit.distance;
        _aimTarget.copy(gtaHit.hitPoint);
      } else if (remoteHit) {
        finalDist = remoteHit.distance;
        _aimTarget.copy(remoteHit.hitPoint);
      } else if (botHit) {
        finalDist = botHit.distance;
        _aimTarget.copy(botHit.hitPoint);
      } else {
        _aimTarget.copy(_rayOrigin).addScaledVector(_shotDir, finalDist);
      }

      const isScopedView =
        (isSniper && scopeBlend > 0.65) || (activeWeapon === 'surgeGun' && scopeBlend > 0.32);
      const isUsingFppRig = perspectiveBlend > 0.55 && !isScopedView;
      if (isUsingFppRig) {
        fppRig.getActiveMuzzleWorldPos(activeWeapon, _muzzlePos);
      } else if (isScopedView) {
        _muzzlePos.copy(_rayOrigin).addScaledVector(_rayDir, 0.7);
        _muzzlePos.y -= 0.1;
      } else {
        tppWeapons[activeWeapon].muzzleAnchor.getWorldPosition(_muzzlePos);
      }

      if (isSniper) {
        vfx.spawnBeam(_muzzlePos, _aimTarget, 0x38bdf8, 0.065, 0.32);
        vfx.spawnBeam(_muzzlePos, _aimTarget, 0xe0f2fe, 0.025, 0.22);
        vfx.spawnShockwave(_aimTarget, 0x38bdf8, 1.6, 0.32);
      } else {
        vfx.spawnBeam(_muzzlePos, _aimTarget, 0x38bdf8, 0.026, 0.11);
      }

      if (gtaHit) {
        const dmg = Math.round(spec.damage * (gtaHit.isHeadshot ? spec.headMultiplier : 1));
        vfx.spawnSparks(
          gtaHit.hitPoint,
          isSniper ? 16 : 9,
          gtaHit.isHeadshot ? 'gold' : 'cyan',
          isSniper ? 10 : 6.5,
        );
        if (gtaHit.kind === 'npc') {
          propsRef.current.onGtaAttackNpc?.(gtaHit.id, dmg, spec.shortName, false);
        } else {
          propsRef.current.onGtaAttackPolice?.(gtaHit.id, dmg, spec.shortName, false);
        }
        hitMarker = gtaHit.isHeadshot ? 'head' : 'body';
        hitMarkerTimer = 0.2;
        audio.playHitMarker(hitMarker);
      } else if (remoteHit) {
        const dmg = Math.round(spec.damage * (remoteHit.isHeadshot ? spec.headMultiplier : 1));
        const killed = applyRemotePlayerHit(
          remoteHit.vis,
          dmg,
          remoteHit.hitPoint,
          spec.shortName,
          remoteHit.isHeadshot,
          isSniper ? 16 : 9,
        );
        if (killed) {
          hitMarker = 'kill';
          hitMarkerTimer = 0.34;
          audio.playHitMarker('kill');
        } else {
          hitMarker = remoteHit.isHeadshot ? 'head' : 'body';
          hitMarkerTimer = 0.17;
          audio.playHitMarker(remoteHit.isHeadshot ? 'head' : 'body');
        }
      } else if (botHit) {
        const dmg = Math.round(spec.damage * (botHit.isHeadshot ? spec.headMultiplier : 1));
        _knockDir.copy(_shotDir);
        _knockDir.y = 0;
        if (_knockDir.lengthSq() > 0.001) _knockDir.normalize();

        const killed = botManager.damageBot(botHit.bot, dmg, _knockDir, isSniper ? 10 : 3.0);
        vfx.spawnSparks(
          botHit.hitPoint,
          isSniper ? 16 : 8,
          botHit.isHeadshot ? 'gold' : 'cyan',
          isSniper ? 10 : 6.5,
        );

        if (killed) {
          kills++;
          streak++;
          hitMarker = 'kill';
          hitMarkerTimer = 0.34;
          audio.playHitMarker('kill');
          pushKillFeed('YOU', botHit.bot.name, spec.shortName, botHit.isHeadshot);
        } else {
          hitMarker = botHit.isHeadshot ? 'head' : 'body';
          hitMarkerTimer = 0.17;
          audio.playHitMarker(botHit.isHeadshot ? 'head' : 'body');
        }
      } else if (finalDist < spec.range - 0.5) {
        vfx.spawnSparks(_aimTarget, isSniper ? 10 : 5, 'cyan', 5.5);
      }

      if (ammoByWeapon[activeWeapon] <= 0) {
        startReload();
      }
      hudDirty = true;
    };

    // Expose live Command Bridge to React HUD / Top Bar
    propsRef.current.commandRef.current = {
      spawnBots(_count: number) {
        // AI bots are removed from live servers
      },
      clearBots() {
        botManager.clearAll();
        hudDirty = true;
      },
      setBotMode(mode: BotBehaviorMode) {
        botMode = mode;
        hudDirty = true;
      },
      selectWeapon,
      cycleWeapon() {
        const order: ArenaWeaponId[] = ['surgeGun', 'surgeBlaster', 'scissors'];
        const curIdx = order.indexOf(activeWeapon);
        selectWeapon(order[(curIdx + 1) % order.length]);
      },
      setPerspective(next: CameraPerspective) {
        perspective = next;
        hudDirty = true;
      },
      togglePerspective() {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
        hudDirty = true;
      },
      triggerJump() {
        if (isDead) {
          if (killedInGtaCity) respawnAtSakuraCity();
          else respawnAtHospital();
          return;
        }
        if (!isAirborne && !isRidingMetro) {
          showcaseEmote = null;
          isSliding = false;
          playerVel.y = 10.2;
          isAirborne = true;
          audio.playJump(false);
          hudDirty = true;
        }
      },
      setFireHeld(active: boolean) {
        if (!active) {
          isLeftMouseHeld = false;
          return;
        }
        if (!isArmedNow() || isDead) {
          isLeftMouseHeld = false;
          return;
        }
        isLeftMouseHeld = true;
        if (activeWeapon === 'scissors') {
          triggerMeleeSwing(false);
        } else {
          fireRangedWeapon();
        }
      },
      toggleAim() {
        if (!isArmedNow() || isDead) return;
        if (activeWeapon === 'scissors') {
          triggerMeleeSwing(true);
        } else {
          isAimToggled = !isAimToggled;
          hudDirty = true;
        }
      },
      triggerSlide: startSlide,
      triggerHeavyMelee() {
        if (isArmedNow() && !isDead && activeWeapon === 'scissors') {
          triggerMeleeSwing(true);
        }
      },
      triggerReload: startReload,
      triggerSurgeAbility,
      triggerShowcaseEmote(anim: AnimationName | null) {
        if (!propsRef.current.isAdmin && anim !== null) return;
        if (isRidingMetro || isDead) return;
        showcaseEmote = anim;
        showcaseTime = 0;
        if (anim) {
          perspective = 'tpp';
          isAimToggled = false;
        }
        hudDirty = true;
      },
      resetPlayer,
      respawnNow() {
        if (killedInGtaCity) respawnAtSakuraCity();
        else respawnAtHospital();
      },
      teleportToSpot,
      toggleMetroRide,
      toggleMetroSit,
      toggleBenchSit,
      switchBenchSeat,
      interactCycleStand,
      castFishingLine,
      reelFishingTap,
      cancelFishing: () => cancelFishing(false),
      syncFishingLoadout,
      pushLocalChatBubble,
      enterPhotoMode,
      exitPhotoMode,
      setPhotoAngle: applyPhotoAnglePreset,
      setPhotoFilter: setPhotoFilterCmd,
      setPhotoPose: setPhotoPoseCmd,
      setPhotoZoom: setPhotoZoomCmd,
      goToPhotoSpot,
      capturePhotoScreenshot,
      selectVehicle(id: SakuraVehicleId | null) {
        if (!propsRef.current.isAdmin && id !== null && id !== 'cycle') return;
        selectVehicle(id);
      },
      selectCarSkin,
      selectStudioVehicle(carId: CarId, skin?: CarSkinConfig) {
        if (!propsRef.current.isAdmin) return;
        selectStudioVehicle(carId, skin);
      },
      updateStudioSkin,
      triggerGtaSteal: stealNearbyGtaVehicle,
      mountGtaStolenVehicle(vehicle: 'cycle' | 'scooter') {
        if (!isGtaActive()) return;
        selectVehicle(vehicle);
      },
      toggleAdminFly,
      setFlyVertical(dir: -1 | 0 | 1) {
        if (!propsRef.current.isAdmin || !isAdminFlying) {
          flyVerticalCmd = 0;
          return;
        }
        flyVerticalCmd = dir;
      },
      drawMinimap(canvas: HTMLCanvasElement) {
        const remoteCoords = Array.from(remoteVisuals.values()).map((v) => ({
          x: v.root.position.x,
          z: v.root.position.z,
        }));
        const botCoords = botManager.getAliveBotCoords();
        const policeCoords = isGtaActive() ? gtaRenderer.getPoliceMinimapCoords() : [];
        world.drawMinimap(canvas, playerPos.x, playerPos.z, yaw, [
          ...remoteCoords,
          ...botCoords,
          ...policeCoords,
        ]);
      },
      requestPointerLock() {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // Ignore pointer lock rejection inside restricted sandboxes
        }
      },
    };

    // =========================================================================
    // INPUT & POINTER LOCK HANDLERS
    // =========================================================================
    const onPointerLockChange = () => {
      pointerLocked = document.pointerLockElement === renderer.domElement;
      if (!pointerLocked) {
        isLeftMouseHeld = false;
        isRightMouseHeld = false;
      }
      hudDirty = true;
    };

    const onCanvasMouseDown = (e: MouseEvent) => {
      if (isDead) return;
      if (isPhotoMode) {
        if (e.button === 0) {
          isDragLooking = true;
          lastMouseX = e.clientX;
          lastMouseY = e.clientY;
        }
        return;
      }
      if (e.button === 0) {
        if (!pointerLocked) {
          try {
            renderer.domElement.requestPointerLock?.();
          } catch {
            // Fallback drag-aim works seamlessly if pointer lock is unavailable
          }
          isDragLooking = true;
          lastMouseX = e.clientX;
          lastMouseY = e.clientY;
        }
        // Fire/slash inside Hospital PVP Zone OR anywhere in Sakura City when GTA Mode is ON
        if (isArmedNow()) {
          isLeftMouseHeld = true;
          if (activeWeapon === 'scissors') {
            triggerMeleeSwing(false);
          } else {
            fireRangedWeapon();
          }
        }
      } else if (e.button === 2) {
        e.preventDefault();
        if (!isArmedNow()) return;
        if (activeWeapon === 'scissors') {
          triggerMeleeSwing(true);
        } else {
          isRightMouseHeld = true;
          hudDirty = true;
        }
      }
    };

    const onWindowMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        isLeftMouseHeld = false;
        isDragLooking = false;
      } else if (e.button === 2) {
        isRightMouseHeld = false;
        hudDirty = true;
      }
    };

    const getLookScopeMultiplier = () => {
      if (isArmedNow() && activeWeapon === 'surgeBlaster' && scopeBlend > 0.5) {
        return scopeZoomIndex === 1 ? 0.24 : 0.46;
      }
      if (isArmedNow() && activeWeapon === 'surgeGun' && scopeBlend > 0.4) {
        return 0.68;
      }
      return 1;
    };

    const onWindowMouseMove = (e: MouseEvent) => {
      if (isPhotoMode) {
        if (isDragLooking) {
          const dx = e.clientX - lastMouseX;
          const dy = e.clientY - lastMouseY;
          lastMouseX = e.clientX;
          lastMouseY = e.clientY;
          photoOrbitYaw -= dx * 0.0065;
          photoOrbitPitch = THREE.MathUtils.clamp(photoOrbitPitch + dy * 0.0052, -0.34, 0.92);
          if (photoAngle !== 'freeOrbit' && (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5)) {
            photoAngle = 'freeOrbit';
            hudDirty = true;
          }
        }
        return;
      }

      const sensScale = computeCameraSensitivityScale(
        propsRef.current.graphics.cameraSensitivity,
      );
      if (sensScale <= 0) return;
      const sensitivityBase = 0.0023 * getLookScopeMultiplier() * sensScale;

      if (pointerLocked) {
        yaw -= e.movementX * sensitivityBase;
        pitch = THREE.MathUtils.clamp(pitch - e.movementY * sensitivityBase, -1.22, 1.18);
        if (Math.abs(e.movementX) > 1 || Math.abs(e.movementY) > 1) {
          lastManualLookMs = performance.now();
        }
      } else if (isDragLooking) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        yaw -= dx * sensitivityBase * 1.4;
        pitch = THREE.MathUtils.clamp(pitch - dy * sensitivityBase * 1.4, -1.22, 1.18);
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          lastManualLookMs = performance.now();
        }
      }
    };

    // Fallback right-half canvas touch drag (used if DynamicTouchSurfaces is inactive)
    let lookTouchId: number | null = null;
    let lastTouchX = 0;
    let lastTouchY = 0;
    let pendingTouchYaw = 0;
    let pendingTouchPitch = 0;
    let smoothedArmLength = 4.8;

    const onCanvasTouchStart = (e: TouchEvent) => {
      if (isDead) return;
      if (lookTouchId !== null) return;
      const halfW = isPhotoMode ? 0 : window.innerWidth * 0.5;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch && touch.clientX >= halfW) {
          lookTouchId = touch.identifier;
          lastTouchX = touch.clientX;
          lastTouchY = touch.clientY;
          break;
        }
      }
    };

    const onCanvasTouchMove = (e: TouchEvent) => {
      if (lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          if (e.cancelable) e.preventDefault();
          const dx = t.clientX - lastTouchX;
          const dy = t.clientY - lastTouchY;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
          if (isPhotoMode) {
            photoOrbitYaw -= dx * 0.0075;
            photoOrbitPitch = THREE.MathUtils.clamp(photoOrbitPitch + dy * 0.006, -0.34, 0.92);
            if (photoAngle !== 'freeOrbit' && (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5)) {
              photoAngle = 'freeOrbit';
              hudDirty = true;
            }
            break;
          }
          const touchSens = computeTouchSensitivityRad(
            propsRef.current.graphics.cameraSensitivity,
            getLookScopeMultiplier(),
          );
          if (touchSens <= 0) break;
          if (propsRef.current.graphics.smoothCamera) {
            pendingTouchYaw -= dx * touchSens;
            pendingTouchPitch -= dy * touchSens;
          } else {
            yaw -= dx * touchSens;
            pitch = THREE.MathUtils.clamp(pitch - dy * touchSens, -1.22, 1.18);
          }
          break;
        }
      }
    };

    const onCanvasTouchEnd = (e: TouchEvent) => {
      if (lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) {
          lookTouchId = null;
          break;
        }
      }
    };

    const onCanvasWheel = (e: WheelEvent) => {
      if (isPhotoMode) {
        e.preventDefault();
        photoZoom = THREE.MathUtils.clamp(photoZoom + e.deltaY * 0.0008, 0.55, 1.85);
        hudDirty = true;
        return;
      }
      if (!inPvpZone || isDead || isRidingMetro) return;
      if (activeWeapon === 'surgeBlaster' && (isRightMouseHeld || isAimToggled)) {
        e.preventDefault();
        scopeZoomIndex = e.deltaY < 0 ? 1 : 0;
        hudDirty = true;
      } else if (pointerLocked) {
        e.preventDefault();
        const order: ArenaWeaponId[] = ['surgeGun', 'surgeBlaster', 'scissors'];
        const curIdx = order.indexOf(activeWeapon);
        const nextIdx = (curIdx + (e.deltaY > 0 ? 1 : order.length - 1)) % order.length;
        selectWeapon(order[nextIdx]);
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'KeyP' && !e.repeat && !isDead) {
        e.preventDefault();
        if (isPhotoMode) {
          exitPhotoMode();
        } else {
          enterPhotoMode();
        }
        return;
      }

      if (isPhotoMode) {
        if (e.code === 'Escape') {
          e.preventDefault();
          exitPhotoMode();
        }
        return;
      }

      keys.add(e.code);

      if (isDead) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          if (killedInGtaCity) respawnAtSakuraCity();
          else respawnAtHospital();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (fishingPhase === 'biting' || fishingPhase === 'reeling') {
          reelFishingTap();
        } else if (isSittingOnBench) {
          if (fishingPhase !== 'idle') cancelFishing(true);
          standUpFromBench(false);
        } else if (isAdminFlying) {
          // Space climbs while flying (handled continuously in tick loop)
        } else if (!inPvpZone && !isRidingMetro && isFourWheelCarId(activeVehicle)) {
          // Space engages Handbrake Drift for 4-wheel cars (handled continuously in tick loop)
        } else if (!isAirborne && !isRidingMetro) {
          showcaseEmote = null;
          isSliding = false;
          playerVel.y = 10.2;
          isAirborne = true;
          audio.playJump(false);
          hudDirty = true;
        }
      } else if (e.code === 'KeyX') {
        if (!e.repeat && propsRef.current.isAdmin) {
          e.preventDefault();
          toggleAdminFly();
        }
      } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
        if (!e.repeat && isArmedNow()) startSlide();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        // Inside Hospital PVP, tapping Shift slides while moving; in Safe Zone Shift sprints/boosts flight!
        if (!e.repeat && inPvpZone && !isRidingMetro && !isAdminFlying && Math.hypot(playerVel.x, playerVel.z) > 4.5) {
          startSlide();
        }
      } else if (e.code === 'Digit1') {
        selectWeapon('surgeGun');
      } else if (e.code === 'Digit2') {
        selectWeapon('surgeBlaster');
      } else if (e.code === 'Digit3') {
        selectWeapon('scissors');
      } else if (e.code === 'KeyR') {
        if (inPvpZone) {
          startReload();
        } else {
          toggleMetroRide();
        }
      } else if (e.code === 'KeyV') {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
        hudDirty = true;
      } else if (e.code === 'KeyQ') {
        if (isSittingOnBench) {
          switchBenchSeat();
          return;
        }
        if (!isArmedNow()) return;
        if (activeWeapon === 'scissors') {
          triggerMeleeSwing(true);
        } else {
          isAimToggled = !isAimToggled;
          hudDirty = true;
        }
      } else if (e.code === 'KeyZ') {
        if (isArmedNow() && activeWeapon === 'surgeBlaster' && (isRightMouseHeld || isAimToggled)) {
          scopeZoomIndex = scopeZoomIndex === 0 ? 1 : 0;
          hudDirty = true;
        }
      } else if (e.code === 'KeyE') {
        if (isArmedNow()) {
          triggerSurgeAbility();
        } else if (!inPvpZone && !isRidingMetro && !activeVehicle && fishingNearDock) {
          if (fishingPhase === 'idle' || fishingPhase === 'caught') {
            castFishingLine();
          } else if (fishingPhase === 'biting' || fishingPhase === 'reeling') {
            reelFishingTap();
          } else {
            cancelFishing(false);
          }
        } else if (
          !inPvpZone &&
          !isRidingMetro &&
          !cycleAnim &&
          (nearbyParkedCycle || nearbyCycleStand || activeVehicle === 'cycle')
        ) {
          interactCycleStand();
        }
      } else if (e.code === 'KeyF') {
        if (cycleAnim) {
          // Wait for active cycle mount/drop animation to finish
        } else if (isRidingMetro) {
          toggleMetroSit();
        } else if (isSittingOnBench) {
          toggleBenchSit();
        } else if (activeVehicle === 'cycle') {
          interactCycleStand();
        } else if (isGtaActive() && activeVehicle) {
          selectVehicle(null);
        } else if (!inPvpZone && !activeVehicle && nearbyBench) {
          toggleBenchSit();
        } else if (!inPvpZone && !activeVehicle && (nearbyParkedCycle || nearbyCycleStand)) {
          interactCycleStand();
        } else if (isGtaActive() && gtaRenderer.findNearestStealableRider(playerPos, 8.6)) {
          stealNearbyGtaVehicle();
        } else if (propsRef.current.isAdmin) {
          if (showcaseEmote) {
            showcaseCycleIdx = (showcaseCycleIdx + 1) % SHOWCASE_EMOTE_CYCLE.length;
            showcaseEmote = SHOWCASE_EMOTE_CYCLE[showcaseCycleIdx];
          } else {
            showcaseEmote = SHOWCASE_EMOTE_CYCLE[showcaseCycleIdx];
            perspective = 'tpp';
            isAimToggled = false;
          }
          showcaseTime = 0;
          hudDirty = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onWindowBlur = () => {
      keys.clear();
      lookTouchId = null;
      isLeftMouseHeld = false;
      isRightMouseHeld = false;
      isDragLooking = false;
      pendingTouchYaw = 0;
      pendingTouchPitch = 0;
      resetMobileInput();
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('mousedown', onCanvasMouseDown);
    renderer.domElement.addEventListener('touchstart', onCanvasTouchStart, { passive: true });
    renderer.domElement.addEventListener('touchmove', onCanvasTouchMove, { passive: false });
    renderer.domElement.addEventListener('touchend', onCanvasTouchEnd, { passive: true });
    renderer.domElement.addEventListener('touchcancel', onCanvasTouchEnd, { passive: true });
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onCanvasWheel, { passive: false });
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    const perfCtrl = new AdaptivePerfController(isMobileTouch);
    let cachedW = Math.max(1, Math.floor(width));
    let cachedH = Math.max(1, Math.floor(height));
    let lastViewportW = cachedW;
    let lastViewportH = cachedH;
    let appliedPixelRatio = computeEffectivePixelRatio(initialGfx.resolutionScale, isSoftwareGl);
    let appliedShadows: 'off' | 'fast' | 'soft' = initialShadows ? initialGfx.shadows : 'off';
    let appliedFar = initialFar;

    const updateCachedViewportSize = () => {
      cachedW = Math.max(1, Math.floor(container.clientWidth || window.innerWidth));
      cachedH = Math.max(1, Math.floor(container.clientHeight || window.innerHeight));
    };

    // Zero-reflow viewport sync (never reads DOM layout inside tick!)
    const syncViewportSize = (force = false) => {
      const gfx = propsRef.current.graphics;
      const baseDpr = computeEffectivePixelRatio(gfx.resolutionScale, isSoftwareGl);
      const targetDpr = Math.max(0.45, Math.round(baseDpr * perfCtrl.getScale() * 100) / 100);
      const w = cachedW;
      const h = cachedH;
      const dprChanged = Math.abs(targetDpr - appliedPixelRatio) > 0.015;
      if (!force && !dprChanged && w === lastViewportW && h === lastViewportH) return;
      lastViewportW = w;
      lastViewportH = h;
      appliedPixelRatio = targetDpr;
      renderer.setPixelRatio(targetDpr);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const syncLiveGraphics = () => {
      const gfx = propsRef.current.graphics;
      const pvpTrim = gfx.pvpBoost && inPvpZone;

      // 1. Dynamic Shadows (Off / Fast 1024 / Soft 2048; respects HD & Ultra on both Mobile and Desktop)
      const desiredShadows: 'off' | 'fast' | 'soft' = isSoftwareGl
        ? 'off'
        : isMobileTouch
          ? gfx.shadows !== 'off' && !pvpTrim && (gfx.preset === 'high' || gfx.preset === 'ultra')
            ? gfx.shadows
            : 'off'
          : pvpTrim && gfx.preset !== 'ultra'
            ? 'off'
            : gfx.shadows;
      if (desiredShadows !== appliedShadows) {
        appliedShadows = desiredShadows;
        const enableShadow = desiredShadows !== 'off';
        renderer.shadowMap.enabled = enableShadow;
        sunLight.castShadow = enableShadow;
        if (enableShadow) {
          const nextRes = desiredShadows === 'soft' ? 2048 : 1024;
          const nextType =
            desiredShadows === 'soft' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
          if (renderer.shadowMap.type !== nextType) {
            renderer.shadowMap.type = nextType;
          }
          if (sunLight.shadow.mapSize.width !== nextRes) {
            sunLight.shadow.mapSize.set(nextRes, nextRes);
            sunLight.shadow.map?.dispose();
            sunLight.shadow.map = null;
          }
        }
        renderer.shadowMap.needsUpdate = true;
      }

      // 2. Camera Far Draw Distance + matching atmospheric fog density (respects HD/Ultra on mobile!)
      const mobileCap = isMobileTouch
        ? gfx.preset === 'ultra'
          ? 1800
          : gfx.preset === 'high'
            ? 1050
            : 520
        : gfx.drawDistance;
      const desiredFar = pvpTrim ? Math.min(mobileCap, 460) : Math.min(mobileCap, gfx.drawDistance);
      if (Math.abs(desiredFar - appliedFar) > 5) {
        appliedFar = desiredFar;
        camera.far = desiredFar;
        camera.updateProjectionMatrix();
        baseFogDensity =
          desiredFar <= 320
            ? 0.0036
            : desiredFar <= 580
              ? 0.0022
              : desiredFar <= 1150
                ? 0.0014
                : 0.0011;
        fog.density = baseFogDensity * currentFogDensityMult;
      }
    };

    const onViewportResizeEvent = () => {
      updateCachedViewportSize();
      syncViewportSize(true);
    };
    const resizeObserver = new ResizeObserver(() => {
      updateCachedViewportSize();
      syncViewportSize(false);
    });
    resizeObserver.observe(container);
    window.addEventListener('resize', onViewportResizeEvent);
    window.addEventListener('orientationchange', onViewportResizeEvent);
    document.addEventListener('fullscreenchange', onViewportResizeEvent);
    document.addEventListener('webkitfullscreenchange', onViewportResizeEvent);
    window.visualViewport?.addEventListener('resize', onViewportResizeEvent);

    // =========================================================================
    // MAIN SIMULATION & RENDER LOOP (240Hz-ready + Thermal DRS + Software Fence)
    // =========================================================================
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const afterDraw = (next: () => void) => {
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(next);
        return;
      }
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (fence) gl.deleteSync(fence);
          return;
        }
        if (!fence || gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) {
          if (fence) gl.deleteSync(fence);
          rafId = requestAnimationFrame(next);
        } else {
          rafId = requestAnimationFrame(poll);
        }
      };
      rafId = requestAnimationFrame(poll);
    };

    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
        perfCtrl.reset();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const tick = () => {
      if (disposed) return;

      // Instant thermal/battery pause when app/tab is backgrounded
      if (document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
        return;
      }

      const now = performance.now();
      const gfx = propsRef.current.graphics;
      // Optional FPS cap for battery saver (30/60/90/120); 240 = uncapped native refresh!
      if (perfCtrl.shouldSkipFrame(now, gfx.fpsLimit, isSoftwareGl)) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const rawFrameMs = now - lastTime;
      const drsStepped = perfCtrl.recordFrame(
        rawFrameMs,
        gfx.fpsLimit,
        !isSoftwareGl && shouldEnableDynamicResolution(gfx, isMobileTouch, inPvpZone),
      );
      syncViewportSize(drsStepped);
      syncLiveGraphics();

      const dt = Math.min(0.05, Math.max(0.001, rawFrameMs / 1000));
      lastTime = now;
      elapsedTime += dt;

      // Consume right-half mobile camera drag deltas from zero-GC mobileInputBus
      if (mobileInput.lookDeltaX !== 0 || mobileInput.lookDeltaY !== 0) {
        const dx = mobileInput.lookDeltaX;
        const dy = mobileInput.lookDeltaY;
        mobileInput.lookDeltaX = 0;
        mobileInput.lookDeltaY = 0;
        if (!isDead) {
          const touchSens = computeTouchSensitivityRad(
            gfx.cameraSensitivity,
            getLookScopeMultiplier(),
          );
          if (touchSens > 0) {
            if (gfx.smoothCamera) {
              pendingTouchYaw -= dx * touchSens;
              pendingTouchPitch -= dy * touchSens;
            } else {
              yaw -= dx * touchSens;
              pitch = THREE.MathUtils.clamp(pitch - dy * touchSens, -1.22, 1.18);
            }
          }
        }
      }

      // Consume smooth touch look deltas with silky high-refresh exponential damping
      if (pendingTouchYaw !== 0 || pendingTouchPitch !== 0) {
        const step = gfx.smoothCamera ? 1 - Math.exp(-42 * dt) : 1;
        const dyaw = pendingTouchYaw * step;
        const dpitch = pendingTouchPitch * step;
        yaw += dyaw;
        pitch = THREE.MathUtils.clamp(pitch + dpitch, -1.22, 1.18);
        pendingTouchYaw -= dyaw;
        pendingTouchPitch -= dpitch;
        if (Math.abs(pendingTouchYaw) < 1e-5) pendingTouchYaw = 0;
        if (Math.abs(pendingTouchPitch) < 1e-5) pendingTouchPitch = 0;
      }

      // Zone toast decay
      if (zoneToastTimer > 0) {
        zoneToastTimer -= dt;
        if (zoneToastTimer <= 0) {
          zoneToast = null;
          hudDirty = true;
        }
      }

      // 1. Death Countdown & Auto-Respawn
      if (isDead) {
        respawnTimer = Math.max(0, respawnTimer - dt);
        playerRig.root.visible = false;
        tppWeapons.surgeGun.group.visible = false;
        tppWeapons.surgeBlaster.group.visible = false;
        tppWeapons.scissors.group.visible = false;
        fppRig.root.visible = false;
        if (respawnTimer <= 0) {
          if (killedInGtaCity) respawnAtSakuraCity();
          else respawnAtHospital();
        }
      }

      // React cleanly if Admin flips GTA Mode ON/OFF live while player is in Sakura City
      const gtaNow = isGtaActive();
      if (gtaNow !== prevGtaEnabled) {
        prevGtaEnabled = gtaNow;
        if (!gtaNow) {
          gtaRenderer.clearAll();
          if (lastNearbyStealSig !== '') {
            lastNearbyStealSig = '';
            propsRef.current.onGtaNearbyStealChange?.(null);
          }
          if (!inPvpZone) {
            disarmForSafeZone();
            if (!propsRef.current.isAdmin && activeVehicle && activeVehicle !== 'cycle') {
              activeVehicle = null;
              vehicleManager.setActiveVehicle(null);
            }
          }
          showZoneToast('🛡️ GTA Mode turned OFF — Standard Sakura City restored', 3.0);
        } else {
          showZoneToast('🚲 Admin GTA Mode ON — Living NPCs & Bike/Scooter Stealing Active!', 3.2);
        }
        hudDirty = true;
      }

      // 2. Timers & Cooldowns
      fireCooldown = Math.max(0, fireCooldown - dt);
      recoil = Math.max(0, recoil - dt * (activeWeapon === 'surgeBlaster' ? 3.2 : 8.5));
      muzzleFlash = Math.max(0, muzzleFlash - dt * 15);
      if (isSwitching) {
        switchElapsed += dt;
        equipProgress = Math.min(1, switchElapsed / SWITCH_DURATION);
        if (equipProgress >= 0.38 && displayedWeapon !== activeWeapon) {
          displayedWeapon = activeWeapon;
        }
        if (equipProgress >= 1) {
          isSwitching = false;
          displayedWeapon = activeWeapon;
        }
      } else {
        equipProgress = Math.min(1, equipProgress + dt * 4.2);
      }
      abilityCooldown = Math.max(0, abilityCooldown - dt);
      abilityBurstTimer = Math.max(0, abilityBurstTimer - dt);
      combatReadyTimer = Math.max(0, combatReadyTimer - dt);
      damageFlash = Math.max(0, damageFlash - dt * 2.4);
      metroKnockCooldown = Math.max(0, metroKnockCooldown - dt);
      metroTumbleTimer = Math.max(0, metroTumbleTimer - dt);
      timeSinceDamaged += dt;

      if (hitMarkerTimer > 0) {
        hitMarkerTimer -= dt;
        if (hitMarkerTimer <= 0) {
          hitMarker = 'none';
          hudDirty = true;
        }
      }

      // Dynamic GTA survivability pool (200 HP in GTA Sakura City, classic 100 HP inside Hospital PVP)
      const targetMaxHp = gtaNow && !inPvpZone ? 200 : 100;
      if (maxHp !== targetMaxHp) {
        if (targetMaxHp > maxHp && !isDead) {
          hp = Math.min(targetMaxHp, hp + (targetMaxHp - maxHp));
        } else {
          hp = Math.min(targetMaxHp, hp);
        }
        maxHp = targetMaxHp;
        hudDirty = true;
      }

      if (!isDead && hp < maxHp) {
        if (gtaNow && !inPvpZone) {
          const nearestCopDist = gtaRenderer.getNearestPoliceDistance(playerPos);
          if (nearestCopDist > 26 && timeSinceDamaged > 1.2) {
            // Fast heal when you put distance between yourself and police!
            hp = Math.min(maxHp, hp + 42 * dt);
          } else if (timeSinceDamaged > 2.4) {
            // Steady tactical cover regen
            hp = Math.min(maxHp, hp + 22 * dt);
          }
        } else if (timeSinceDamaged > 3.2 || !inPvpZone) {
          hp = Math.min(maxHp, hp + (inPvpZone ? 10 : 40) * dt);
        }
      }

      // 3. Reload, Auto-fire & Melee (Hospital PVP Zone OR GTA Mode)
      const spec = ARENA_WEAPONS[activeWeapon];
      const armedLoopNow = isArmedNow();
      if (armedLoopNow && !isDead) {
        if (isReloading) {
          reloadElapsed += dt;
          const reloadP = Math.min(1, reloadElapsed / Math.max(0.1, spec.reloadTime));
          if (!reloadStageDone.out && reloadP >= 0.20) {
            reloadStageDone.out = true;
            audio.playReloadStage('out');
          }
          if (!reloadStageDone.in && reloadP >= 0.72) {
            reloadStageDone.in = true;
            audio.playReloadStage('in');
          }
          if (!reloadStageDone.rack && reloadP >= 0.84) {
            reloadStageDone.rack = true;
            audio.playReloadStage('rack');
          }
          if (reloadElapsed >= spec.reloadTime) {
            isReloading = false;
            reloadElapsed = 0;
            ammoByWeapon[activeWeapon] = spec.magSize;
            hudDirty = true;
          }
        }

        if (isLeftMouseHeld && fireCooldown <= 0 && !isReloading && !(isSwitching && equipProgress < 0.72)) {
          if (activeWeapon === 'surgeGun' || activeWeapon === 'surgeBlaster') {
            fireRangedWeapon();
          } else if (activeWeapon === 'scissors') {
            triggerMeleeSwing(false);
          }
        }
      }

      let meleeProgress = 0;
      if (meleeSwingTimer > 0) {
        meleeSwingTimer = Math.max(0, meleeSwingTimer - dt / meleeSwingDuration);
        meleeProgress = 1 - meleeSwingTimer;
        if (!meleeHitApplied && meleeProgress >= 0.36) {
          meleeHitApplied = true;
          performMeleeHitDetection();
        }
      }

      // 4. Player Movement (Sakura Metro Riding OR On-Foot Safe Zone / Hospital PVP)
      _camForward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
      _camRight.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

      const keyFwd =
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const keyStrafe =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const forwardCmd = isDead || isPhotoMode
        ? 0
        : THREE.MathUtils.clamp(keyFwd + mobileInput.moveY, -1, 1);
      const strafeCmd = isDead || isPhotoMode
        ? 0
        : THREE.MathUtils.clamp(keyStrafe + mobileInput.moveX, -1, 1);

      if (Math.abs(forwardCmd) > 0.01 || Math.abs(strafeCmd) > 0.01) {
        showcaseEmote = null;
      }

      const isAimingNow =
        armedLoopNow &&
        !isDead &&
        !spec.isMelee &&
        !isReloading &&
        !(isSwitching && equipProgress < 0.65) &&
        (isRightMouseHeld || isAimToggled);

      let horizSpeed = 0;

      if (!isDead && isSittingOnBench && activeBench && activeBenchSeat) {
        if (benchStandGraceTimer > 0) {
          benchStandGraceTimer = Math.max(0, benchStandGraceTimer - dt);
        }
        if (activeBench.isSwing) {
          // On the Quiet Meadow Swing: W/S (or joystick forward/back) pumps the swing higher! Press [F] or [Space] to hop off.
          world.driveSwingInput(activeBenchSeat.seatIndex, isPhotoMode ? 0 : forwardCmd, dt);
          const pose = world.getSwingSeatPose(activeBenchSeat.seatIndex);
          playerPos.set(pose.x, pose.y - 0.32, pose.z);
          playerVel.set(0, 0, 0);
          bodyYaw = pose.yaw;
          activeSwingPitchX = pose.pitchX;
          activeSwingAngleRad = pose.angleRad;
          activeSwingAngVel = pose.angVel;
          horizSpeed = 0;
          isAirborne = false;
        } else if (!isPhotoMode && benchStandGraceTimer <= 0 && (Math.abs(forwardCmd) > 0.3 || Math.abs(strafeCmd) > 0.3)) {
          standUpFromBench(true);
        } else {
          playerPos.set(
            activeBenchSeat.x,
            activeBenchSeat.y + BENCH_SEAT_Y_OFFSET,
            activeBenchSeat.z,
          );
          playerVel.set(0, 0, 0);
          bodyYaw = activeBenchSeat.yaw;
          activeSwingPitchX = 0;
          activeSwingAngleRad = 0;
          activeSwingAngVel = 0;
          horizSpeed = 0;
          isAirborne = false;
        }
      }

      if (!isDead && isPhotoMode) {
        // Hold character steady for clean Selfie / Scenic photography framing
        playerVel.set(0, 0, 0);
        horizSpeed = 0;
        isAirborne = false;
      } else if (!isDead && cycleAnim) {
        // Real 3D Cycle Pick-Up (stand roll-out / ground lift + leg-over-saddle) & Drop (dismount + kickstand / bay park)
        const animNow = cycleAnim;
        const cf = stepCycleTransition(animNow, dt, (gx, gz, ry) => world.getGroundHeightAt(gx, gz, ry));
        cycleAnimFrame = cf;

        playerPos.set(cf.playerX, cf.playerY, cf.playerZ);
        playerVel.set(0, 0, 0);
        bodyYaw = cf.playerYaw;
        horizSpeed = 0;
        isAirborne = false;

        // Sample 4-point terrain slope under the bicycle so both tires touch hills/ramps during pickup & drop!
        const bikeSlope = terrainFollower.sample(
          dt,
          cf.bikeX,
          cf.bikeY,
          cf.bikeZ,
          cf.bikeYaw,
          true,
          0.66,
          0.42,
          (gx, gz, ry) => world.getGroundHeightAt(gx, gz, ry),
          true,
        );
        const alignedBikeY =
          animNow.kind === 'pickup-stand' && animNow.elapsed / animNow.duration < 0.28
            ? cf.bikeY
            : animNow.kind === 'drop-stand' && animNow.elapsed / animNow.duration > 0.8
              ? cf.bikeY
              : bikeSlope.visualY;
        vehicleVisualY = alignedBikeY;
        vehicleSlopeScratch.pitch = bikeSlope.pitch;
        vehicleSlopeScratch.roll = bikeSlope.roll;

        _cycleAnimBikePos.set(cf.bikeX, alignedBikeY, cf.bikeZ);
        vehicleManager.poseCycleManual({
          worldPos: _cycleAnimBikePos,
          yaw: cf.bikeYaw,
          terrainPitch: bikeSlope.pitch,
          terrainRoll: bikeSlope.roll,
          leanRoll: cf.bikeLeanRoll,
          steerRad: cf.bikeSteerRad,
          kickstandDeploy: cf.kickstandDeploy,
          wheelRollDelta: cf.wheelRollDelta,
        });

        if (cf.done) {
          if (animNow.kind === 'pickup-stand' || animNow.kind === 'pickup-ground') {
            playerPos.set(cf.bikeX, alignedBikeY, cf.bikeZ);
            bodyYaw = cf.bikeYaw;
            activeVehicle = 'cycle';
            vehicleManager.setActiveVehicle('cycle');
            terrainFollower.reset(alignedBikeY);
            vehicleVisualY = alignedBikeY;
            lastSlopeSin = 0;
            smoothedVehicleCamInit = false;
            cycleAnim = null;
            cycleAnimFrame = null;
            audio.playJump(false);
            showZoneToast(
              animNow.standName
                ? `🚲 Riding Sakura Cycle from ${animNow.standName} — Press [F] to park`
                : '🚲 Riding Sakura Cycle — Press [F] to park',
              2.6,
            );
          } else if (animNow.kind === 'drop-stand') {
            if (animNow.standId && animNow.standBayIndex >= 0) {
              world.setCycleStandBayVisible(animNow.standId, animNow.standBayIndex, true);
              if (
                borrowedStandRef &&
                borrowedStandRef.standId === animNow.standId &&
                borrowedStandRef.bayIndex === animNow.standBayIndex
              ) {
                borrowedStandRef = null;
              } else {
                restoreBorrowedStandBay();
              }
            }
            vehicleManager.hideParkedCycle();
            parkedCycle = null;
            nearbyParkedCycle = false;
            cycleAnim = null;
            cycleAnimFrame = null;
            showZoneToast(
              animNow.standName ? `🚲 Parked cycle at ${animNow.standName}` : '🚲 Parked cycle at stand',
              2.2,
            );
          } else {
            // drop-ground: keep the 3D bicycle 100% VISIBLE resting on its kickstand in the world!
            parkedCycle = {
              x: cf.bikeX,
              y: alignedBikeY,
              z: cf.bikeZ,
              yaw: cf.bikeYaw,
              terrainPitch: bikeSlope.pitch,
              terrainRoll: bikeSlope.roll,
              leanRoll: cf.bikeLeanRoll,
              steerRad: cf.bikeSteerRad,
            };
            nearbyParkedCycle = true;
            cycleAnim = null;
            cycleAnimFrame = null;
            showZoneToast('🚲 Cycle parked on kickstand — Press [E] near it to pick up', 2.6);
          }
          hudDirty = true;
        }
      } else if (isSittingOnBench && activeBench && activeBenchSeat) {
        // Seated calmly on a Sakura City 3-seater bench — skip walking/driving movement
      } else if (isRidingMetro && ridingCarIdx >= 0) {
        const carT = world.getMetroCarTransform(ridingCarIdx);
        if (carT) {
          if (!isSeatedInMetro && (forwardCmd !== 0 || strafeCmd !== 0)) {
            const c = Math.cos(carT.ry);
            const s = Math.sin(carT.ry);
            const wx = _camForward.x * forwardCmd + _camRight.x * strafeCmd;
            const wz = _camForward.z * forwardCmd + _camRight.z * strafeCmd;
            const len = Math.hypot(wx, wz) || 1;
            const nx = wx / len;
            const nz = wz / len;
            // Transform world wish direction into car local coordinates
            const lx = nx * c - nz * s;
            const lz = nx * s + nz * c;
            metroLocalX = THREE.MathUtils.clamp(metroLocalX + lx * 3.8 * dt, -1.18, 1.18);
            metroLocalZ = THREE.MathUtils.clamp(metroLocalZ + lz * 3.8 * dt, -6.1, 6.1);
            horizSpeed = 3.8;
          }
          const cosR = Math.cos(carT.ry);
          const sinR = Math.sin(carT.ry);
          playerPos.set(
            carT.x + metroLocalX * cosR + metroLocalZ * sinR,
            carT.y + 0.92,
            carT.z - metroLocalX * sinR + metroLocalZ * cosR,
          );
          playerVel.set(0, 0, 0);
          isAirborne = false;
        }
      } else if (!isDead && isAdminFlying) {
        // Strictly Admin-only Safe-Zone Real 3D Free-Flight!
        if (!propsRef.current.isAdmin || inPvpZone || activeVehicle) {
          isAdminFlying = false;
          flyVerticalCmd = 0;
          hudDirty = true;
        } else {
          isSliding = false;
          showcaseEmote = null;
          stamina = 100;

          _moveWish.set(0, 0, 0);
          _moveWish.addScaledVector(_camForward, forwardCmd);
          _moveWish.addScaledVector(_camRight, strafeCmd);
          const wishLen = _moveWish.length();
          const wishMag = Math.min(1, wishLen);
          if (wishLen > 0.001) _moveWish.multiplyScalar(1 / wishLen);

          const isBoostHeld =
            keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileInput.sprinting;
          const flySpeed = isBoostHeld ? 34.0 : 21.5;

          const keyUp = keys.has('Space') || flyVerticalCmd > 0 ? 1 : 0;
          const keyDown =
            keys.has('KeyC') || keys.has('ControlLeft') || flyVerticalCmd < 0 ? 1 : 0;
          let targetVy = (keyUp - keyDown) * (isBoostHeld ? 18.0 : 12.5);
          // Smooth superhero pitch-assisted flying when pushing forward without explicit up/down buttons
          if (keyUp === 0 && keyDown === 0 && forwardCmd > 0.12) {
            targetVy += Math.sin(pitch) * flySpeed * forwardCmd * 0.85;
          }

          playerVel.x = THREE.MathUtils.damp(playerVel.x, _moveWish.x * flySpeed * wishMag, 7.5, dt);
          playerVel.z = THREE.MathUtils.damp(playerVel.z, _moveWish.z * flySpeed * wishMag, 7.5, dt);
          playerVel.y = THREE.MathUtils.damp(playerVel.y, targetVy, 8.5, dt);

          playerPos.x = THREE.MathUtils.clamp(playerPos.x + playerVel.x * dt, -245, 245);
          playerPos.z = THREE.MathUtils.clamp(playerPos.z + playerVel.z * dt, -210, 680);
          playerPos.y += playerVel.y * dt;

          const groundY = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y);
          if (playerPos.y <= groundY + 0.15 && keyDown > 0) {
            // Smooth touchdown when intentionally descending into the ground
            playerPos.y = groundY;
            playerVel.y = 0;
            isAdminFlying = false;
            flyVerticalCmd = 0;
            isAirborne = false;
            showZoneToast('🛬 Landed in Sakura City', 1.8);
            hudDirty = true;
          } else {
            playerPos.y = THREE.MathUtils.clamp(playerPos.y, groundY + 0.45, 115);
            isAirborne = true;
          }

          // Block flying inside Hospital PVP zone (auto-land/exit flight if entering PVP)
          if (world.isInHospitalPvpZone(playerPos.x, playerPos.z)) {
            isAdminFlying = false;
            flyVerticalCmd = 0;
            syncPvpZoneState(false);
          }

          horizSpeed = Math.hypot(playerVel.x, playerVel.z);
        }
      } else if (!isDead) {
        usingRealisticCarPhys = false;
        const prevCarX = playerPos.x;
        const prevCarZ = playerPos.z;
        const wasAirborne = isAirborne;
        const prevVelY = playerVel.y;

        if (isSliding && inPvpZone) {
          slideElapsed += dt;
          const p = Math.min(1, slideElapsed / SLIDE_DURATION);
          let slideSpeed: number;
          if (p < 0.16) {
            const u = p / 0.16;
            slideSpeed = THREE.MathUtils.lerp(13.0, 18.2, u * u * (3 - 2 * u));
          } else if (p < 0.68) {
            const u = (p - 0.16) / 0.52;
            slideSpeed = THREE.MathUtils.lerp(18.2, 14.5, u);
          } else {
            const u = (p - 0.68) / 0.32;
            slideSpeed = THREE.MathUtils.lerp(14.5, 10.2, u * u * (3 - 2 * u));
          }

          const steerX = _camRight.x * strafeCmd * 3.8;
          const steerZ = _camRight.z * strafeCmd * 3.8;
          playerVel.x = THREE.MathUtils.damp(playerVel.x, _slideDir.x * slideSpeed + steerX, 11, dt);
          playerVel.z = THREE.MathUtils.damp(playerVel.z, _slideDir.z * slideSpeed + steerZ, 11, dt);

          slideSparkAccum += dt;
          if (slideSparkAccum >= 0.05 && p < 0.85) {
            slideSparkAccum = 0;
            _sparkPos.set(playerPos.x, playerPos.y + 0.08, playerPos.z);
            vfx.spawnSparks(_sparkPos, 2, 'cyan', 4.5);
          }

          if (slideElapsed >= SLIDE_DURATION) {
            isSliding = false;
            hudDirty = true;
          }
        } else {
          isSliding = false;
          stamina = Math.min(100, stamina + 28 * dt);
          const isShiftHeld =
            keys.has('ShiftLeft') ||
            keys.has('ShiftRight') ||
            mobileInput.sprinting ||
            mobileDriveInput.boost;
          const vehSpec = !inPvpZone && activeVehicle ? SAKURA_VEHICLES[activeVehicle] : null;

          if (vehSpec && isFourWheelCarId(activeVehicle)) {
            // Authentic 4-Wheel Car / Superbike Physics (single-source position update + hill gravity!)
            usingRealisticCarPhys = true;
            const driveProfile = getStudioVehicleDriveProfile(vehicleManager.getActiveCarId());
            const throttleCmd = THREE.MathUtils.clamp(
              Math.max(forwardCmd, mobileDriveInput.throttle),
              0,
              1,
            );
            const brakeCmd = THREE.MathUtils.clamp(
              Math.max(-forwardCmd, mobileDriveInput.brake),
              0,
              1,
            );
            const steerCmd = THREE.MathUtils.clamp(-strafeCmd + mobileDriveInput.steer, -1, 1); // +1 Left (A), -1 Right (D)
            const handbrakeHeld = keys.has('Space') || mobileDriveInput.handbrake;
            const carFrame = carPhysics.step(dt, playerPos.x, playerPos.z, !isAirborne, {
              throttle: throttleCmd,
              brake: brakeCmd,
              steer: steerCmd,
              handbrake: handbrakeHeld,
              boost: isShiftHeld,
              maxSpeed: driveProfile.maxSpeed,
              boostSpeed: driveProfile.boostSpeed,
              accel: driveProfile.accel,
              slopeSin: lastSlopeSin,
            });
            playerPos.x = carFrame.posX;
            playerPos.z = carFrame.posZ;
            playerVel.x = carFrame.vx;
            playerVel.z = carFrame.vz;
            bodyYaw = carFrame.heading;
            vehicleSteerInput = carFrame.steerVisual;
            mobileDriveInput.liveSteerFeedback = carFrame.steerVisual;
            isVehicleBoosting = isShiftHeld && throttleCmd > 0.1;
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

            const audioProfile = driveProfile.soundProfile;
            carAudio.update(
              true,
              audioProfile,
              carFrame.rpm,
              throttleCmd,
              isVehicleBoosting,
              Math.max(carFrame.driftIntensity, carFrame.burnoutIntensity * 0.85),
              carFrame.justShiftedUp,
            );

            // Gentle chase-camera auto-follow behind the car heading (BattleArena look dir is yaw + PI)
            if (performance.now() - lastManualLookMs > 900 && Math.abs(carFrame.forwardSpeed) > 1.2) {
              const targetCamYaw = carFrame.heading + Math.PI;
              let yawDiff = targetCamYaw - yaw;
              while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
              while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
              const followRate = carFrame.forwardSpeed > 0 ? 3.8 : 1.6;
              yaw += yawDiff * (1 - Math.exp(-followRate * dt));
            }
          } else {
            const effFwd =
              vehSpec && mobileDriveInput.active
                ? THREE.MathUtils.clamp(
                    forwardCmd + mobileDriveInput.throttle - mobileDriveInput.brake,
                    -1,
                    1,
                  )
                : forwardCmd;
            const effStrafe =
              vehSpec && mobileDriveInput.active
                ? THREE.MathUtils.clamp(strafeCmd - mobileDriveInput.steer, -1, 1)
                : strafeCmd;
            _moveWish.set(0, 0, 0);
            _moveWish.addScaledVector(_camForward, effFwd);
            _moveWish.addScaledVector(_camRight, effStrafe);
            const wishLen = _moveWish.length();
            const wishMag = Math.min(1, wishLen);
            if (wishLen > 0.001) _moveWish.multiplyScalar(1 / wishLen);

            isVehicleBoosting = Boolean(vehSpec && isShiftHeld && wishMag > 0.15);

            // Hill speed modulation for cycle / scooter / hoverboard (slows slightly uphill, speeds slightly downhill)
            const lightHillMult = vehSpec
              ? 1 - Math.max(0, lastSlopeSin) * 0.34 + Math.max(0, -lastSlopeSin) * 0.24
              : 1;
            const moveSpeed = vehSpec
              ? (isShiftHeld ? vehSpec.boostSpeed : vehSpec.maxSpeed) * lightHillMult
              : inPvpZone
                ? isAimingNow
                  ? 7.2
                  : activeWeapon === 'scissors'
                    ? isShiftHeld
                      ? 14.5
                      : 12.5
                    : isShiftHeld
                      ? 13.6
                      : 11.2
                : isShiftHeld
                  ? 15.5
                  : 8.5;
            const targetSpeed = moveSpeed * wishMag;
            const accel = isAirborne
              ? metroTumbleTimer > 0
                ? 1.2
                : 6.0
              : vehSpec
                ? wishMag > 0.05
                  ? vehSpec.accel
                  : Math.max(4.5, vehSpec.accel * 0.65)
                : 15.0;
            playerVel.x = THREE.MathUtils.damp(playerVel.x, _moveWish.x * targetSpeed, accel, dt);
            playerVel.z = THREE.MathUtils.damp(playerVel.z, _moveWish.z * targetSpeed, accel, dt);

            if (vehSpec && wishMag > 0.08) {
              // Compute smooth steering input (-1 right .. +1 left) relative to current vehicle heading
              const wishYaw = Math.atan2(_moveWish.x, _moveWish.z);
              let steerDiff = wishYaw - bodyYaw;
              while (steerDiff > Math.PI) steerDiff -= Math.PI * 2;
              while (steerDiff < -Math.PI) steerDiff += Math.PI * 2;
              vehicleSteerInput = THREE.MathUtils.clamp(steerDiff * 1.4, -1, 1);
              mobileDriveInput.liveSteerFeedback = vehicleSteerInput;
            } else {
              vehicleSteerInput = 0;
              mobileDriveInput.liveSteerFeedback = 0;
            }
          }
        }

        // Apply station escalator conveyor assist
        const esc = world.getEscalatorPush(playerPos.x, playerPos.y, playerPos.z);
        if (esc) {
          playerPos.x += esc.dx * dt;
          playerPos.z += esc.dz * dt;
        }

        // Single-source horizontal integration (carPhysics.step already integrated carFrame.posX/posZ!)
        if (!usingRealisticCarPhys) {
          playerPos.x += playerVel.x * dt;
          playerPos.z += playerVel.z * dt;
        }
        const intendedCarX = playerPos.x;
        const intendedCarZ = playerPos.z;

        playerVel.y -= 25.0 * dt;
        playerPos.y += playerVel.y * dt;

        // Check moving Metro train collision — knocks player off the patri down to the ground!
        if (metroKnockCooldown <= 0) {
          const trainHit = world.checkMetroTrainHit(playerPos);
          if (trainHit) {
            playerVel.set(trainHit.pushX, trainHit.pushY, trainHit.pushZ);
            if (usingRealisticCarPhys) {
              carPhysics.reset(bodyYaw, trainHit.pushX, trainHit.pushZ);
            }
            isAirborne = true;
            isSliding = false;
            slideElapsed = 0;
            slideBlend = 0;
            showcaseEmote = null;
            metroKnockCooldown = 1.0;
            metroTumbleTimer = 1.3;
            damageFlash = Math.min(1, damageFlash + 0.85);
            _sparkPos.set(trainHit.impactX, trainHit.impactY, trainHit.impactZ);
            vfx.spawnSparks(_sparkPos, 18, 'gold', 11);
            vfx.spawnShockwave(_sparkPos, 0xff5c93, 3.6, 0.36);
            audio.playJump(true);
            audio.playHitMarker('body');
            showZoneToast('🚆 Metro train se takkar! Patri se niche gir gaye!', 2.6);
          }
        }

        const activeColRadius = !inPvpZone && activeVehicle ? SAKURA_VEHICLES[activeVehicle].collisionRadius : 0.48;
        world.resolveHorizontalCollision(playerPos, activeColRadius, isSliding ? 1.0 : 1.88);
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
          playerVel.x = carPhysics.vx;
          playerVel.z = carPhysics.vz;
        }

        const groundY = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y);
        const slopeStickTol = !inPvpZone && activeVehicle ? 0.72 : 0.22;
        if (playerPos.y <= groundY) {
          playerPos.y = groundY;
          if (wasAirborne && usingRealisticCarPhys && prevVelY < -3.5) {
            carPhysics.triggerLandingImpact(prevVelY);
          }
          playerVel.y = 0;
          metroTumbleTimer = 0;
          if (isAirborne) {
            isAirborne = false;
            hudDirty = true;
          }
        } else if (!wasAirborne && playerVel.y <= 0.1 && playerPos.y - groundY <= slopeStickTol) {
          // Stay glued to downhill slopes with zero ramp floating; VehicleTerrainFollower damps abrupt steps cleanly
          playerPos.y = groundY;
          playerVel.y = 0;
          isAirborne = false;
        } else {
          isAirborne = true;
        }

        // 4-point zero-ramp-lag terrain follower for ALL rideable vehicles (cars, superbikes, cycle, scooter, hoverboard)
        if (!inPvpZone && activeVehicle) {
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
            !isAirborne,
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

        horizSpeed = Math.hypot(playerVel.x, playerVel.z);

        // Immediately enforce Hospital PVP <-> Safe Zone transition & weapon auto-equip/remove!
        syncPvpZoneState(false);
      }

      if (!usingRealisticCarPhys) {
        carAudio.update(false, 'gtr', 0.14, 0, false, 0, false);
        carHudDrifting = false;
      }

      // Compute Metro prompt & live zone name
      const metroState = world.getMetroState();
      if (isRidingMetro) {
        metroPrompt =
          metroState.speed < 10
            ? `[R] Exit at ${metroState.currentStationName} · [F] ${isSeatedInMetro ? 'Stand' : 'Sit'}`
            : `Riding Sakura Metro · [F] ${isSeatedInMetro ? 'Stand' : 'Sit'}`;
      } else if (!inPvpZone && !isDead) {
        const nearCar = world.findNearMetroCar(playerPos.x, playerPos.y, playerPos.z);
        if (nearCar >= 0 && metroState.speed < 10) {
          metroPrompt = `[R] Board Sakura Metro (${metroState.currentStationName})`;
        } else {
          metroPrompt = null;
        }
      } else {
        metroPrompt = null;
      }

      zoneName = world.getZoneName(playerPos.x, playerPos.y, playerPos.z, isRidingMetro);

      // Smooth slide/aim/scope/perspective blends
      slideBlend = THREE.MathUtils.damp(slideBlend, isSliding ? 1 : 0, isSliding ? 15 : 10, dt);
      aimBlend = THREE.MathUtils.damp(aimBlend, isAimingNow ? 1 : 0, 12, dt);
      const wantsCombatReady = armedLoopNow && (isAimingNow || combatReadyTimer > 0 || recoil > 0.04);
      combatReadyBlend = THREE.MathUtils.damp(
        combatReadyBlend,
        wantsCombatReady ? 1 : 0,
        wantsCombatReady ? 22 : 6.5,
        dt,
      );
      const wantsScope =
        armedLoopNow && (activeWeapon === 'surgeBlaster' || activeWeapon === 'surgeGun') && isAimingNow;
      scopeBlend = THREE.MathUtils.damp(scopeBlend, wantsScope ? 1 : 0, 14, dt);
      perspectiveBlend = THREE.MathUtils.damp(perspectiveBlend, perspective === 'fpp' ? 1 : 0, 10, dt);

      // Dynamic Camera FOV (with speed sense when driving cars, portrait lens in Photo Mode!)
      let targetFov = isDead
        ? 68
        : isPhotoMode
          ? photoAngle === 'selfie'
            ? 50
            : photoAngle === 'scenic'
              ? 64
              : photoAngle === 'lowHero'
                ? 58
                : 56
          : usingRealisticCarPhys
            ? 64 + Math.min(15, horizSpeed * 0.30 + (isVehicleBoosting ? 3.5 : 0))
            : THREE.MathUtils.lerp(65, 75, slideBlend);
      if (!isDead && !isPhotoMode && armedLoopNow && activeWeapon === 'surgeBlaster' && scopeBlend > 0.01) {
        const scopedFov = scopeZoomIndex === 1 ? (spec.secondaryScopeFov ?? 10) : spec.adsFov;
        targetFov = THREE.MathUtils.lerp(targetFov, scopedFov, scopeBlend);
      } else if (!isDead && !isPhotoMode && armedLoopNow && activeWeapon === 'surgeGun' && scopeBlend > 0.01) {
        targetFov = THREE.MathUtils.lerp(targetFov, spec.adsFov, scopeBlend);
      }
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, usingRealisticCarPhys ? 7 : 12, dt);
        camera.updateProjectionMatrix();
      }

      // 5. Camera Placement (True First-Person Killer POV while dead; Photo Studio Camera; TPP/FPP + Scope while alive)
      let effectiveFirstPerson = 0;
      let finalArm = 4.8;
      let killerFppWeapon: ArenaWeaponId = 'surgeGun';
      let killerFppMoveNorm = 0;
      let killerFppAirborne = false;
      let killerFppRecoil = 0;
      let killerFppFlash = 0;
      let killerFppMelee = 0;
      let hasLiveFppKiller = false;

      if (isDead) {
        // Resolve live killer transform & weapon state (real remote player or Hospital AI bot)
        if (killerType === 'remote' && killerUid) {
          const kv = remoteVisuals.get(killerUid);
          if (kv) {
            killerLastPos.copy(kv.root.position);
            killerLastYaw = kv.root.rotation.y;
            _killerFwd.set(-Math.sin(killerLastYaw), 0, -Math.cos(killerLastYaw)).normalize();
            _killerRight.set(Math.cos(killerLastYaw), 0, -Math.sin(killerLastYaw)).normalize();
            killerFppWeapon = kv.weapon;
            killerFppMoveNorm = kv.anim === 'run' ? 1 : kv.anim === 'walk' ? 0.55 : 0;
            killerFppAirborne = kv.anim === 'jump';
            killerFppRecoil = kv.recoil;
            killerFppFlash = kv.flash;
            killerFppMelee = kv.meleeSwing > 0 ? 1 - kv.meleeSwing : 0;
            hasLiveFppKiller = true;
          }
        } else if (killerType === 'bot' && killerBotId !== null) {
          const kb = botManager.bots.find((b) => b.id === killerBotId);
          if (kb) {
            killerLastPos.copy(kb.pos);
            killerLastYaw = kb.yaw;
            _killerFwd.set(Math.sin(killerLastYaw), 0, Math.cos(killerLastYaw)).normalize();
            _killerRight.set(-Math.cos(killerLastYaw), 0, Math.sin(killerLastYaw)).normalize();
            killerFppWeapon = kb.weaponId;
            killerFppMoveNorm = Math.min(1, Math.hypot(kb.vel.x, kb.vel.z) / 7.5);
            killerFppAirborne = kb.vel.y > 0.6;
            killerFppRecoil = kb.recoil;
            killerFppFlash = kb.flash;
            killerFppMelee = kb.meleeSwingTimer > 0 ? 1 - kb.meleeSwingTimer : 0;
            hasLiveFppKiller = true;
          }
        }

        if (!hasLiveFppKiller) {
          // Graceful slow look-around from killer's last eye position if they left mid-killcam
          killerLastYaw += dt * 0.35;
          _killerFwd.set(Math.sin(killerLastYaw), 0, Math.cos(killerLastYaw)).normalize();
          _killerRight.set(-Math.cos(killerLastYaw), 0, Math.sin(killerLastYaw)).normalize();
        }

        // True First-Person Eye Camera (CoD Killcam FPP — directly inside killer's eyes looking along their aim)
        _killerDesired.set(
          killerLastPos.x + _killerFwd.x * 0.14,
          killerLastPos.y + 1.64,
          killerLastPos.z + _killerFwd.z * 0.14,
        );
        _killerLook.set(
          killerLastPos.x + _killerFwd.x * 28,
          killerLastPos.y + 1.56,
          killerLastPos.z + _killerFwd.z * 28,
        );

        if (!spectateInitialized) {
          // Instant CoD-style cut directly into the killer's FPP eyes
          spectateCamPos.copy(_killerDesired);
          spectateLookAt.copy(_killerLook);
          spectateInitialized = true;
        } else {
          spectateCamPos.lerp(_killerDesired, 1 - Math.exp(-22 * dt));
          spectateLookAt.lerp(_killerLook, 1 - Math.exp(-16 * dt));
        }

        camera.position.copy(spectateCamPos);
        camera.lookAt(spectateLookAt);
        _crosshairWorldPt.copy(spectateLookAt);
      } else if (isPhotoMode) {
        // Interactive Photo Studio Camera: Selfie / Scenic Wide / Low Hero / 360° Free Orbit + Zoom
        const baseY = activeVehicle ? vehicleVisualY : playerPos.y;
        const baseDist =
          photoAngle === 'selfie'
            ? 2.75
            : photoAngle === 'scenic'
              ? 5.6
              : photoAngle === 'lowHero'
                ? 3.85
                : 4.35;
        const dist = baseDist * photoZoom;
        const pivotY =
          photoAngle === 'selfie'
            ? 1.44
            : photoAngle === 'scenic'
              ? 1.52
              : photoAngle === 'lowHero'
                ? 0.92
                : 1.36;
        const lookY =
          photoAngle === 'selfie'
            ? 1.4
            : photoAngle === 'scenic'
              ? 1.85
              : photoAngle === 'lowHero'
                ? 1.98
                : 1.38;

        const camAzimuth = bodyYaw + photoOrbitYaw;
        const cosEl = Math.cos(photoOrbitPitch);
        const cx = playerPos.x + Math.sin(camAzimuth) * cosEl * dist;
        const cz = playerPos.z + Math.cos(camAzimuth) * cosEl * dist;
        const groundAtCam = world.getGroundHeightAt(cx, cz, baseY);
        const cy = Math.max(groundAtCam + 0.34, baseY + pivotY + Math.sin(photoOrbitPitch) * dist);

        _photoCamPosTarget.set(cx, cy, cz);
        _photoCamLookTarget.set(playerPos.x, baseY + lookY, playerPos.z);

        if (!photoCamInit) {
          _photoCamPosCur.copy(_photoCamPosTarget);
          _photoCamLookCur.copy(_photoCamLookTarget);
          photoCamInit = true;
        } else {
          _photoCamPosCur.x = THREE.MathUtils.damp(_photoCamPosCur.x, _photoCamPosTarget.x, 9, dt);
          _photoCamPosCur.y = THREE.MathUtils.damp(_photoCamPosCur.y, _photoCamPosTarget.y, 9, dt);
          _photoCamPosCur.z = THREE.MathUtils.damp(_photoCamPosCur.z, _photoCamPosTarget.z, 9, dt);
          _photoCamLookCur.x = THREE.MathUtils.damp(_photoCamLookCur.x, _photoCamLookTarget.x, 10, dt);
          _photoCamLookCur.y = THREE.MathUtils.damp(_photoCamLookCur.y, _photoCamLookTarget.y, 10, dt);
          _photoCamLookCur.z = THREE.MathUtils.damp(_photoCamLookCur.z, _photoCamLookTarget.z, 10, dt);
        }

        camera.position.copy(_photoCamPosCur);
        camera.lookAt(_photoCamLookCur);
        _crosshairWorldPt.copy(_photoCamLookCur);
        effectiveFirstPerson = 0;
        finalArm = dist;
      } else {
        const baseEye = isSeatedInMetro || isSittingOnBench ? 1.24 : 1.62;
        const targetEyeY = THREE.MathUtils.lerp(baseEye, 0.95, slideBlend);
        eyeHeightCur = THREE.MathUtils.damp(eyeHeightCur, targetEyeY, 14, dt);

        const targetTppPivotY = THREE.MathUtils.lerp(1.66, 1.08, slideBlend) - aimBlend * 0.08;
        tppPivotYCur = THREE.MathUtils.damp(tppPivotYCur, targetTppPivotY, 12, dt);

        const cosP = Math.cos(pitch);
        _rayDir.set(-Math.sin(yaw) * cosP, Math.sin(pitch), -Math.cos(yaw) * cosP).normalize();
        _camRight.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

        _fppEye.set(playerPos.x, playerPos.y + eyeHeightCur, playerPos.z);

        const tppRightOffset =
          !armedLoopNow || showcaseEmote || isRidingMetro
            ? 0.0
            : THREE.MathUtils.lerp(0.92, 0.78, aimBlend);
        const tppArmLength = isRidingMetro
          ? 2.2
          : !inPvpZone && activeVehicle
            ? (usingRealisticCarPhys
                ? getStudioVehicleDriveProfile(vehicleManager.getActiveCarId()).cameraDist
                : SAKURA_VEHICLES[activeVehicle].cameraDist) +
              (isVehicleBoosting ? 0.55 : 0)
            : showcaseEmote
              ? 4.6
              : armedLoopNow
                ? THREE.MathUtils.lerp(4.4, 3.3, aimBlend) + slideBlend * 0.45
                : 4.8;

        const rawBaseY = !inPvpZone && activeVehicle ? vehicleVisualY : playerPos.y;
        if (!smoothedTppBaseYInit || Math.abs(rawBaseY - smoothedTppBaseY) > 6.0) {
          smoothedTppBaseY = rawBaseY;
          smoothedTppBaseYInit = true;
        } else {
          smoothedTppBaseY = THREE.MathUtils.damp(
            smoothedTppBaseY,
            rawBaseY,
            !inPvpZone && activeVehicle ? 11 : 22,
            dt,
          );
        }

        _tppPivot.set(
          playerPos.x + _camRight.x * tppRightOffset,
          smoothedTppBaseY + tppPivotYCur,
          playerPos.z + _camRight.z * tppRightOffset,
        );
        _tppArmDir.copy(_rayDir).negate();

        finalArm = Math.min(
          tppArmLength,
          Math.max(1.0, world.raycastWorldDistance(_tppPivot, _tppArmDir, tppArmLength) - 0.35),
        );
        // Extra wall-block safety step-in for tight Hospital corridors & Metro interiors
        for (let step = 0; step < 5; step++) {
          const cx = _tppPivot.x + _tppArmDir.x * finalArm;
          const cy = _tppPivot.y + _tppArmDir.y * finalArm;
          const cz = _tppPivot.z + _tppArmDir.z * finalArm;
          if (!world.isCameraBlocked(cx, cy, cz)) break;
          finalArm = Math.max(0.85, finalArm * 0.72);
        }

        if (gfx.smoothCamera) {
          // Instant pull-in near walls (zero clipping), silky smooth ease-out when space opens up
          smoothedArmLength =
            finalArm < smoothedArmLength
              ? finalArm
              : THREE.MathUtils.damp(smoothedArmLength, finalArm, 20, dt);
        } else {
          smoothedArmLength = finalArm;
        }

        _tppDesired.copy(_tppPivot).addScaledVector(_tppArmDir, smoothedArmLength);
        _tppDesired.y = Math.max(smoothedTppBaseY + 0.35, _tppDesired.y);

        // Smooth vehicle chase-camera position with damp so driving never jitters at any FPS
        if (!inPvpZone && activeVehicle) {
          if (
            !smoothedVehicleCamInit ||
            smoothedVehicleCamPos.distanceToSquared(_tppDesired) > 225 ||
            finalArm < tppArmLength - 0.4
          ) {
            smoothedVehicleCamPos.copy(_tppDesired);
            smoothedVehicleCamInit = true;
          } else {
            smoothedVehicleCamPos.x = THREE.MathUtils.damp(smoothedVehicleCamPos.x, _tppDesired.x, 14, dt);
            smoothedVehicleCamPos.y = THREE.MathUtils.damp(smoothedVehicleCamPos.y, _tppDesired.y, 11, dt);
            smoothedVehicleCamPos.z = THREE.MathUtils.damp(smoothedVehicleCamPos.z, _tppDesired.z, 14, dt);
          }
          _tppDesired.copy(smoothedVehicleCamPos);
        } else {
          smoothedVehicleCamInit = false;
        }

        effectiveFirstPerson = Math.max(perspectiveBlend, scopeBlend);
        camera.position.lerpVectors(_tppDesired, _fppEye, effectiveFirstPerson);

        _lookPoint.copy(camera.position).addScaledVector(_rayDir, 100);
        camera.lookAt(_lookPoint);

        if (effectiveFirstPerson > 0.5 && slideBlend > 0.05) {
          camera.rotateZ(-0.075 * slideBlend * effectiveFirstPerson * (1 - scopeBlend));
        }

        // Compute crosshair world target inside Hospital PVP or GTA Mode
        if (armedLoopNow) {
          const crossWorldDist = world.raycastWorldDistance(camera.position, _rayDir, 160);
          const crossBotHit = inPvpZone
            ? botManager.raycastBots(camera.position, _rayDir, crossWorldDist)
            : null;
          const convergeDist = Math.max(6, crossBotHit ? crossBotHit.distance : crossWorldDist);
          _crosshairWorldPt.copy(camera.position).addScaledVector(_rayDir, convergeDist);
        } else {
          _crosshairWorldPt.copy(camera.position).addScaledVector(_rayDir, 40);
        }
      }

      // 6. Player R15 Character Pose, Safe-Zone Unarmed Animation vs Hospital PVP Armed Combat Pose
      const hidingDriverInClosedCar =
        !inPvpZone &&
        !isRidingMetro &&
        Boolean(
          activeVehicle &&
            (usingRealisticCarPhys
              ? !vehicleManager.isActiveStudioBike()
              : SAKURA_VEHICLES[activeVehicle].hideDriver),
        );
      playerRig.root.visible = !isDead && !hidingDriverInClosedCar;
      const hidePlayerRig =
        !isDead &&
        !hidingDriverInClosedCar &&
        (effectiveFirstPerson > 0.62 || (finalArm < 1.0 && effectiveFirstPerson < 0.5));
      if (!isDead) {
        playerRig.setFirstPersonHidden(hidePlayerRig);
      }
      playerRig.root.position.copy(playerPos);

      const moveSpeedNorm = Math.min(1, horizSpeed / (inPvpZone ? 11.2 : 12.0));

      playerRig.root.rotation.order = 'YXZ';
      playerRig.root.rotation.x = 0;
      playerRig.root.rotation.z = 0;
      if (isRidingMetro && isSeatedInMetro && ridingCarIdx >= 0) {
        const carT = world.getMetroCarTransform(ridingCarIdx);
        if (carT) {
          bodyYaw = carT.ry + METRO_SEATS[metroSeatIdx].faceYaw;
          playerRig.root.rotation.y = bodyYaw;
        }
      } else if (isPhotoMode && !isDead) {
        // Keep avatar facing scenic framing direction while orbiting camera freely in Photo Mode
        playerRig.root.rotation.y = bodyYaw;
      } else if (cycleAnim && !isDead) {
        // Keep avatar heading aligned to bicycle mount/dismount choreography (camera can orbit freely!)
        playerRig.root.rotation.y = bodyYaw;
      } else if (isSittingOnBench && activeBenchSeat && !isDead) {
        // Lock seated avatar cleanly facing outward from bench/fire/swing (and pitch gently with pendulum on the Meadow Swing!)
        bodyYaw = activeBenchSeat.yaw;
        playerRig.root.rotation.order = 'YXZ';
        playerRig.root.rotation.set(activeBench?.isSwing ? activeSwingPitchX : 0, bodyYaw, 0);
      } else if (usingRealisticCarPhys && !isDead) {
        // Heading is driven directly by RealisticCarPhysics (preserves reverse & drift slip angles!)
        playerRig.root.rotation.y = bodyYaw;
      } else if (!isDead) {
        const toAimX = _crosshairWorldPt.x - playerPos.x;
        const toAimZ = _crosshairWorldPt.z - playerPos.z;
        const toAimXZ = Math.hypot(toAimX, toAimZ);
        const aimBodyYaw = toAimXZ > 2.0 ? Math.atan2(toAimX, toAimZ) : yaw + Math.PI;
        let targetBodyYaw = bodyYaw;

        if (armedLoopNow && (combatReadyBlend > 0.15 || isAimingNow || perspective === 'fpp')) {
          // Hospital PVP aiming/firing/FPP: align body crisply with crosshair aim
          targetBodyYaw = aimBodyYaw;
        } else if (!armedLoopNow && perspective === 'fpp' && !activeVehicle) {
          // Safe Zone FPP on foot: turn body with first-person view
          targetBodyYaw = yaw + Math.PI;
        } else if (horizSpeed > 0.45) {
          // Third-person movement (on foot or riding cycle/scooter): smoothly face travel direction
          targetBodyYaw = Math.atan2(playerVel.x, playerVel.z);
        }
        // When standing still or stopped in TPP, keep bodyYaw unchanged so dragging the screen
        // orbits the camera 360° freely around your character (to view your face or pose with friends!)

        let diffBody = targetBodyYaw - bodyYaw;
        while (diffBody > Math.PI) diffBody -= Math.PI * 2;
        while (diffBody < -Math.PI) diffBody += Math.PI * 2;
        bodyYaw += diffBody * Math.min(1, dt * (combatReadyBlend > 0.15 ? 20 : 14));
        playerRig.root.rotation.y = bodyYaw;
      }

      if (isDead) {
        // Keep knocked-out pose while waiting for Hospital respawn
      } else if (isPhotoMode && photoPose && !activeVehicle && !isSittingOnBench) {
        photoPoseTime += dt;
        const frame = evaluateAnimationFrame(photoPose, photoPoseTime, _zeroPose);
        playerRig.applyPose(frame.pose, frame.rootOffsetY, dt, propsRef.current.hairPhysics, false, {
          offsetX: frame.rootOffsetX,
          offsetZ: frame.rootOffsetZ,
          pitchX: frame.rootPitchX,
          yawY: frame.rootYawY,
          directRootRotation: frame.directRootRotation,
        });
        playerRig.updateAccessories(photoPose, photoPoseTime, true, dt);
        playerStageProps.update(photoPose, photoPoseTime, true, dt);
        tppWeapons.surgeGun.group.visible = false;
        tppWeapons.surgeBlaster.group.visible = false;
        tppWeapons.scissors.group.visible = false;
      } else if (isAdminFlying) {
        flyAnimTime += dt * (horizSpeed > 6 ? 1.35 : 1.0);
        const flyFrame = evaluateAnimationFrame('fly', flyAnimTime, _zeroPose);
        const forwardLean = THREE.MathUtils.clamp(horizSpeed / 26, 0, 1) * 0.28;
        playerRig.applyPose(flyFrame.pose, flyFrame.rootOffsetY, dt, propsRef.current.hairPhysics, false, {
          offsetX: flyFrame.rootOffsetX,
          offsetZ: flyFrame.rootOffsetZ,
          pitchX: (flyFrame.rootPitchX ?? 0) + forwardLean,
          yawY: flyFrame.rootYawY,
          directRootRotation: flyFrame.directRootRotation,
        });
        playerRig.updateAccessories('fly', flyAnimTime, true, dt);
        playerStageProps.update('idle', elapsedTime, false, dt);
        tppWeapons.surgeGun.group.visible = false;
        tppWeapons.surgeBlaster.group.visible = false;
        tppWeapons.scissors.group.visible = false;
      } else if (showcaseEmote) {
        showcaseTime += dt;
        const frame = evaluateAnimationFrame(showcaseEmote, showcaseTime, _zeroPose);
        playerRig.applyPose(frame.pose, frame.rootOffsetY, dt, propsRef.current.hairPhysics, false, {
          offsetX: frame.rootOffsetX,
          offsetZ: frame.rootOffsetZ,
          pitchX: frame.rootPitchX,
          yawY: frame.rootYawY,
          directRootRotation: frame.directRootRotation,
        });
        playerRig.updateAccessories(showcaseEmote, showcaseTime, true, dt);
        playerStageProps.update(showcaseEmote, showcaseTime, true, dt);
        tppWeapons.surgeGun.group.visible = false;
        tppWeapons.surgeBlaster.group.visible = false;
        tppWeapons.scissors.group.visible = false;
      } else if (cycleAnim && cycleAnimFrame) {
        vehicleManager.updateSmokePool(dt);
        playerStageProps.update('idle', elapsedTime, false, dt);
        playerRig.applyPose(
          cycleAnimFrame.pose,
          cycleAnimFrame.rootOffsetY,
          dt,
          propsRef.current.hairPhysics,
          false,
          {
            offsetX: cycleAnimFrame.rootOffsetX,
            offsetZ: cycleAnimFrame.rootOffsetZ,
            pitchX: cycleAnimFrame.rootPitchX,
            yawY: cycleAnimFrame.rootYawY,
          },
        );
        playerRig.updateAccessories('walk', elapsedTime, true, dt);
        tppWeapons.surgeGun.group.visible = false;
        tppWeapons.surgeBlaster.group.visible = false;
        tppWeapons.scissors.group.visible = false;
      } else if (!inPvpZone && !isRidingMetro && activeVehicle) {
        playerStageProps.update('idle', elapsedTime, false, dt);
        _vehicleVisualPos.set(playerPos.x, vehicleVisualY, playerPos.z);
        const rider = vehicleManager.update(
          dt,
          _vehicleVisualPos,
          bodyYaw,
          horizSpeed,
          vehicleSteerInput,
          isVehicleBoosting,
          usingRealisticCarPhys ? carTelemetryScratch : undefined,
          vehicleSlopeScratch,
        );
        if (rider) {
          _riderOffsetScratch
            .set(0, rider.worldOffsetY, rider.worldOffsetForward)
            .applyQuaternion(vehicleManager.group.quaternion);
          playerRig.root.position.copy(_vehicleVisualPos).add(_riderOffsetScratch);
          playerRig.root.rotation.order = 'YXZ';
          playerRig.root.rotation.set(
            rider.worldPitchX ?? 0,
            bodyYaw,
            rider.worldRollZ ?? 0,
          );
          playerRig.applyPose(rider.pose, rider.rootOffsetY, dt, propsRef.current.hairPhysics, false, {
            offsetX: rider.rootOffsetX,
            offsetZ: rider.rootOffsetZ,
            pitchX: rider.rootPitchX,
            yawY: rider.rootYawY,
          });
        }
        playerRig.updateAccessories(horizSpeed > 6 ? 'run' : 'idle', elapsedTime, true, dt);
        tppWeapons.surgeGun.group.visible = false;
        tppWeapons.surgeBlaster.group.visible = false;
        tppWeapons.scissors.group.visible = false;
      } else if (!armedLoopNow) {
        vehicleManager.updateSmokePool(dt);
        playerStageProps.update('idle', elapsedTime, false, dt);
        // SAFE ZONE / SAKURA METRO / BENCH / FIRE CAMP / MEADOW SWING / FISHING PIER: 100% UNARMED
        const isRidingSwingNow = Boolean(isSittingOnBench && activeBench?.isSwing);
        const isAtCampfireNow = Boolean(isSittingOnBench && activeBench?.isCampfire);
        const isFishingActiveNow = fishingPhase !== 'idle';

        // Advance Petalfall Fishing state machine smoothly each frame
        fishingNearDock = !inPvpZone && !isRidingMetro && !activeVehicle && world.isOnFishingDock(playerPos.x, playerPos.z);
        fishingNearShop = !inPvpZone && !isRidingMetro && !activeVehicle && world.isNearFishingShop(playerPos.x, playerPos.z);
        if (isFishingActiveNow) {
          if (!fishingNearDock || (!isSittingOnBench && horizSpeed > 1.4)) {
            cancelFishing(true);
          } else {
            fishingPhaseTimer += dt;
            if (fishingPhase === 'casting' && fishingPhaseTimer >= 0.45) {
              fishingPhase = 'waiting';
              fishingPhaseTimer = 0;
              hudDirty = true;
            } else if (fishingPhase === 'waiting' && fishingPhaseTimer >= fishingWaitTarget) {
              fishingPhase = 'biting';
              fishingPhaseTimer = 0;
              audio.playJump(true);
              showZoneToast('🐟 BITE!! Press [Space] / [E] or Tap REEL NOW!', 2.2);
              hudDirty = true;
            } else if (fishingPhase === 'biting' && fishingPhaseTimer >= fishingBiteWindow) {
              showZoneToast('💨 The fish slipped away! Cast again.', 2.0);
              cancelFishing(true);
            } else if (fishingPhase === 'reeling') {
              const rarityDrain =
                fishingHookedSpecies?.rarity === 'Legendary'
                  ? 23
                  : fishingHookedSpecies?.rarity === 'Epic'
                    ? 19
                    : fishingHookedSpecies?.rarity === 'Rare'
                      ? 16
                      : 13;
              fishingReelProgress = Math.max(0, fishingReelProgress - rarityDrain * dt);
              hudDirty = true;
              if (fishingReelProgress <= 0) {
                showZoneToast('💨 Line snapped! Tap faster next time.', 2.2);
                cancelFishing(true);
              }
            } else if (fishingPhase === 'caught' && fishingPhaseTimer >= 3.0) {
              fishingPhase = 'idle';
              fishingPhaseTimer = 0;
              hudDirty = true;
            }
          }
        }

        const safeAnim: AnimationName = isAtCampfireNow
          ? 'campfireSit'
          : isSittingOnBench
            ? 'sit'
            : isSeatedInMetro
              ? 'campfireSit'
              : isAirborne
                ? 'jump'
                : horizSpeed > 10.2
                  ? 'run'
                  : horizSpeed > 0.65
                    ? 'walk'
                    : 'idle';
        const frame =
          fishingPhase !== 'idle'
            ? evaluateFishingFrame(
                fishingPhase,
                isSittingOnBench,
                elapsedTime,
                Math.min(1, fishingPhaseTimer / 0.45),
              )
            : isRidingSwingNow
              ? evaluateSwingRideFrame(activeSwingAngleRad, activeSwingAngVel, elapsedTime)
              : evaluateAnimationFrame(safeAnim, elapsedTime, _zeroPose);
        playerRig.applyPose(frame.pose, frame.rootOffsetY, dt, propsRef.current.hairPhysics, false, {
          offsetX: frame.rootOffsetX,
          offsetZ: isAtCampfireNow ? 0 : frame.rootOffsetZ,
          pitchX: frame.rootPitchX,
          yawY: frame.rootYawY,
          directRootRotation: frame.directRootRotation,
        });
        playerRig.updateAccessories(safeAnim, elapsedTime, true, dt);

        // Update 3D Fishing Rod visibility & live 3D cast line to water bobber!
        tppFishingRodGroup.visible = fishingPhase !== 'idle';
        if (fishingPhase !== 'idle') {
          playerRig.root.updateMatrixWorld(true);
          rodTipMarker.getWorldPosition(_rodTipWorld);
          world.setFishingLineState({
            active: fishingPhase === 'waiting' || fishingPhase === 'biting' || fishingPhase === 'reeling',
            rodTipX: _rodTipWorld.x,
            rodTipY: _rodTipWorld.y,
            rodTipZ: _rodTipWorld.z,
            bobberX: fishingBobberPos.x,
            bobberY: fishingBobberPos.y,
            bobberZ: fishingBobberPos.z,
            biting: fishingPhase === 'biting',
            reeling: fishingPhase === 'reeling',
          });
        } else {
          world.setFishingLineState({
            active: false,
            rodTipX: 0,
            rodTipY: 0,
            rodTipZ: 0,
            bobberX: 0,
            bobberY: 0,
            bobberZ: 0,
            biting: false,
            reeling: false,
          });
        }
        tppWeapons.surgeGun.group.visible = false;
        tppWeapons.surgeBlaster.group.visible = false;
        tppWeapons.scissors.group.visible = false;
      } else {
        playerStageProps.update('idle', elapsedTime, false, dt);
        // SAKURA HOSPITAL PVP ZONE: Full armed R15 combat animations + 2-hand IK!
        const toAimX = _crosshairWorldPt.x - playerPos.x;
        const toAimZ = _crosshairWorldPt.z - playerPos.z;
        const toAimXZ = Math.hypot(toAimX, toAimZ);
        const aimHeightOrigin = playerPos.y + THREE.MathUtils.lerp(1.26, 0.78, slideBlend);
        const convergedPitchDeg =
          toAimXZ > 2.5
            ? THREE.MathUtils.radToDeg(Math.atan2(_crosshairWorldPt.y - aimHeightOrigin, toAimXZ))
            : THREE.MathUtils.radToDeg(pitch);

        const isFreeForwardRun =
          !isSliding &&
          combatReadyBlend < 0.2 &&
          horizSpeed > 1.2 &&
          forwardCmd >= 0 &&
          (displayedWeapon === 'surgeGun' || displayedWeapon === 'surgeBlaster');

        const reloadNorm = isReloading ? Math.min(1, reloadElapsed / Math.max(0.1, spec.reloadTime)) : 0;
        const composed = composeCombatPose({
          time: elapsedTime,
          weapon: displayedWeapon,
          moveSpeedNorm,
          strafeNorm: isFreeForwardRun ? 0 : strafeCmd,
          forwardNorm: isFreeForwardRun ? 1 : forwardCmd,
          isAirborne,
          velY: playerVel.y,
          isSliding,
          slideBlend,
          aimPitchDeg: convergedPitchDeg,
          isAiming: isAimingNow,
          combatReady: combatReadyBlend,
          recoil,
          isReloading,
          reloadProgress: reloadNorm,
          isSwitching,
          switchProgress: equipProgress,
          meleeSwingProgress: meleeProgress,
          meleeComboIndex,
          isHeavyMelee,
          abilityBurst: abilityBurstTimer / 0.52,
        });

        playerRig.applyPose(composed.pose, composed.rootOffsetY, dt, propsRef.current.hairPhysics, false, {
          pitchX: composed.rootPitchX,
          yawY: composed.rootYawY,
        });
        playerRig.updateAccessories(
          isAirborne ? 'jump' : moveSpeedNorm > 0.15 ? 'run' : 'idle',
          elapsedTime,
          true,
          dt,
        );

        tppWeapons.surgeGun.group.visible = !hidePlayerRig && displayedWeapon === 'surgeGun';
        tppWeapons.surgeBlaster.group.visible = !hidePlayerRig && displayedWeapon === 'surgeBlaster';
        tppWeapons.scissors.group.visible = !hidePlayerRig && displayedWeapon === 'scissors';

        tppWeapons[displayedWeapon].updateLive({
          time: elapsedTime,
          recoil,
          flash: muzzleFlash,
          reloadProgress: reloadNorm,
          isReloading,
          meleeSwingProgress: meleeProgress,
          meleeComboIndex,
          isHeavyMelee,
        });

        const activeForegrip = tppWeapons[displayedWeapon].foregripAnchor;
        const wantsTwoHandIk =
          Boolean(activeForegrip) &&
          !isReloading &&
          !(isSwitching && equipProgress < 0.78) &&
          abilityBurstTimer <= 0.04;
        leftHandIkWeight = THREE.MathUtils.damp(
          leftHandIkWeight,
          wantsTwoHandIk ? 1 : 0,
          wantsTwoHandIk ? 18 : 22,
          dt,
        );
        if (activeForegrip && leftHandIkWeight > 0.01) {
          playerRig.solveLeftArmTwoHandGrip(activeForegrip, leftHandIkWeight);
        }
      }

      // 7. Update FPP Weapon Rig (local player in FPP, OR killer's live FPP weapon viewmodel during Killcam!)
      if (isDead) {
        fppRig.update({
          weapon: killerFppWeapon,
          time: elapsedTime,
          delta: dt,
          moveSpeedNorm: killerFppMoveNorm,
          isAirborne: killerFppAirborne,
          isSliding: false,
          aimBlend: killerFppRecoil > 0.08 ? 0.35 : 0,
          scopeBlend: 0,
          combatReady: 1,
          recoil: killerFppRecoil,
          flash: killerFppFlash,
          isReloading: false,
          reloadProgress: 0,
          equipProgress: 1,
          isSwitching: false,
          meleeSwingProgress: killerFppMelee,
          meleeComboIndex: Math.floor(elapsedTime * 2) % 2,
          isHeavyMelee: false,
          visible: hasLiveFppKiller,
        });
      } else {
        fppRig.update({
          weapon: displayedWeapon,
          time: elapsedTime,
          delta: dt,
          moveSpeedNorm,
          isAirborne,
          isSliding,
          aimBlend,
          scopeBlend,
          combatReady: combatReadyBlend,
          recoil,
          flash: muzzleFlash,
          isReloading,
          reloadProgress: isReloading ? Math.min(1, reloadElapsed / Math.max(0.1, spec.reloadTime)) : 0,
          equipProgress,
          isSwitching,
          meleeSwingProgress: meleeProgress,
          meleeComboIndex,
          isHeavyMelee,
          visible: armedLoopNow && perspectiveBlend > 0.52 && !showcaseEmote,
        });
      }

      // 8. Real-Time Day / Night Atmosphere & Sakura World Update
      const desiredTimeMode: TimeOfDayMode = propsRef.current.timeOfDayMode ?? 'auto';
      if (desiredTimeMode !== lastTimeOfDayMode || now - lastDnPollMs >= 2000) {
        lastTimeOfDayMode = desiredTimeMode;
        lastDnPollMs = now;
        targetDn = evaluateDayNightState(desiredTimeMode);
        _dnTargetSky.setHex(targetDn.skyBgHex);
        _dnTargetFog.setHex(targetDn.fogHex);
        _dnTargetHemiSky.setHex(targetDn.hemiSkyHex);
        _dnTargetHemiGround.setHex(targetDn.hemiGroundHex);
        _dnTargetAmb.setHex(targetDn.ambientHex);
        _dnTargetSun.setHex(targetDn.sunHex);
        _dnTargetRim.setHex(targetDn.rimHex);
      }

      const dnBlend = 1 - Math.exp(-3.4 * dt);
      currentDayFactor = THREE.MathUtils.damp(currentDayFactor, targetDn.dayFactor, 3.4, dt);
      currentFogDensityMult = THREE.MathUtils.damp(
        currentFogDensityMult,
        targetDn.fogDensityMult,
        3.4,
        dt,
      );
      skyBgColor.lerp(_dnTargetSky, dnBlend);
      fog.color.lerp(_dnTargetFog, dnBlend);
      fog.density = baseFogDensity * currentFogDensityMult;
      hemiLight.color.lerp(_dnTargetHemiSky, dnBlend);
      hemiLight.groundColor.lerp(_dnTargetHemiGround, dnBlend);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetDn.hemiIntensity, 3.4, dt);
      ambLight.color.lerp(_dnTargetAmb, dnBlend);
      ambLight.intensity = THREE.MathUtils.damp(ambLight.intensity, targetDn.ambientIntensity, 3.4, dt);
      sunLight.color.lerp(_dnTargetSun, dnBlend);
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, targetDn.sunIntensity, 3.4, dt);
      rimLight.color.lerp(_dnTargetRim, dnBlend);
      rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, targetDn.rimIntensity, 3.4, dt);
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetDn.exposure,
        3.4,
        dt,
      );
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        THREE.MathUtils.lerp(0.0, 0.12, currentDayFactor),
        3.4,
        dt,
      );
      vehicleManager.setEnvironmentIntensityScale(
        THREE.MathUtils.lerp(0.4, 0.92, currentDayFactor),
      );
      currentSunOffset.x = THREE.MathUtils.damp(currentSunOffset.x, targetDn.sunOffset.x, 3.4, dt);
      currentSunOffset.y = THREE.MathUtils.damp(currentSunOffset.y, targetDn.sunOffset.y, 3.4, dt);
      currentSunOffset.z = THREE.MathUtils.damp(currentSunOffset.z, targetDn.sunOffset.z, 3.4, dt);

      if (appliedWorldAdminAccess !== Boolean(propsRef.current.isAdmin)) {
        appliedWorldAdminAccess = Boolean(propsRef.current.isAdmin);
        world.setAdminAccess(appliedWorldAdminAccess);
      }

      world.update(dt, elapsedTime, camera.position, sunLight, {
        worldAnimations: gfx.worldAnimations,
        inPvpZone,
        pvpBoost: gfx.pvpBoost,
        farDistance: appliedFar,
        shadowsEnabled: appliedShadows !== 'off',
        dayFactor: currentDayFactor,
        sunOffset: currentSunOffset,
      });
      vfx.update(dt);

      // 8.0 Dynamic Solo Hospital PVP Bot Controller:
      // Spawn 2 random AI bots on Hospital when no other real player is in the PVP zone;
      // turn bots OFF immediately the moment a 2nd real player enters the Hospital PVP zone!
      const latestRemotes = propsRef.current.remotePlayersRef.current;
      let remotePlayersInPvp = 0;
      for (let i = 0; i < latestRemotes.length; i++) {
        if (latestRemotes[i].inPvpZone) remotePlayersInPvp++;
      }

      if (remotePlayersInPvp >= 1) {
        soloBotGraceTimer = 0;
        soloBotsToastShown = false;
        if (botManager.bots.length > 0) {
          botManager.clearAll();
          hudDirty = true;
          if (hadSoloBots && inPvpZone) {
            showZoneToast('⚔️ Real player entered Hospital PVP — AI Bots turned OFF!', 3.2);
          }
          hadSoloBots = false;
        }
      } else if (inPvpZone || latestRemotes.length === 0) {
        soloBotGraceTimer += dt;
        if (soloBotGraceTimer >= 1.2) {
          let spawnedAny = false;
          while (botManager.bots.length < SOLO_HOSPITAL_BOT_COUNT) {
            botManager.spawnBot(world, playerPos);
            spawnedAny = true;
          }
          if (spawnedAny) {
            hadSoloBots = true;
            hudDirty = true;
          }
          if (inPvpZone && !soloBotsToastShown && botManager.bots.length > 0) {
            soloBotsToastShown = true;
            showZoneToast('🤖 Solo Hospital PVP — 2 AI Bots active for combat!', 3.0);
          }
        }
      }

      const playSpatialEnemyShot = (
        weapon: ArenaWeaponId,
        sourcePos: THREE.Vector3,
        isSpectated = false,
      ) => {
        const dx = sourcePos.x - camera.position.x;
        const dy = sourcePos.y + 1.35 - camera.position.y;
        const dz = sourcePos.z - camera.position.z;
        const dist = Math.hypot(dx, dy, dz);
        const pan =
          dist > 0.25 ? (_camRight.x * dx + _camRight.z * dz) / dist : 0;
        audio.playRemoteWeaponShot(weapon, dist, pan, isSpectated);
      };

      botManager.update(
        dt,
        world,
        vfx,
        playerPos,
        !isDead && hp > 0,
        inPvpZone,
        botMode,
        (dmg, _fromPos, attackerBot) => {
          if (!inPvpZone || isDead) return;
          hp = Math.max(0, hp - dmg);
          timeSinceDamaged = 0;
          damageFlash = Math.min(1, damageFlash + 0.65);
          audio.playIncomingBulletImpact(false);
          hudDirty = true;
          if (hp <= 0) {
            deaths++;
            streak = 0;
            isDead = true;
            respawnTimer = RESPAWN_DELAY;
            killerType = 'bot';
            killerUid = null;
            killerBotId = attackerBot.id;
            killerName = attackerBot.name;
            killerWeapon = attackerBot.weaponId === 'scissors' ? 'Surge Scissors' : 'MED-50 AR';
            killerWasHeadshot = false;
            killerLastPos.copy(attackerBot.pos);
            killerLastYaw = attackerBot.yaw;
            spectateInitialized = false;
            playerRig.root.visible = false;
            isAimToggled = false;
            isRightMouseHeld = false;
            isLeftMouseHeld = false;
            isReloading = false;
            isSliding = false;
            if (document.pointerLockElement === renderer.domElement) {
              document.exitPointerLock?.();
            }
            pushKillFeed(attackerBot.name, 'YOU', killerWeapon, false);
            if (gtaNow) propsRef.current.onGtaPlayerDied?.();
          }
        },
        (firingBot) => {
          const isSpectatedBot = isDead && killerType === 'bot' && killerBotId === firingBot.id;
          playSpatialEnemyShot(firingBot.weaponId, firingBot.pos, isSpectatedBot);
        },
      );

      // Hide only the spectated bot's body/head while inside its FPP eyes so its head never blocks the camera
      for (let i = 0; i < botManager.bots.length; i++) {
        const b = botManager.bots[i];
        b.rig.root.visible = !(isDead && killerType === 'bot' && killerBotId === b.id);
      }

      // 8A. Process incoming real-time PvP hits from other players in Hospital PVP
      const incomingQueue = propsRef.current.incomingHitQueueRef?.current;
      if (incomingQueue && incomingQueue.length > 0) {
        while (incomingQueue.length > 0) {
          const hit = incomingQueue.shift();
          if (!hit || !inPvpZone || isDead) continue;
          hp = Math.max(0, hp - hit.damage);
          timeSinceDamaged = 0;
          damageFlash = Math.min(1, damageFlash + (hit.isHeadshot ? 0.9 : 0.65));
          audio.playIncomingBulletImpact(hit.isHeadshot);
          hudDirty = true;
          if (hp <= 0) {
            deaths++;
            streak = 0;
            isDead = true;
            respawnTimer = RESPAWN_DELAY;
            killerType = 'remote';
            killerUid = hit.attackerUid;
            killerBotId = null;
            killerName = hit.attackerName;
            killerWeapon = hit.weaponName;
            killerWasHeadshot = hit.isHeadshot;
            const kv = remoteVisuals.get(hit.attackerUid);
            if (kv) {
              killerLastPos.copy(kv.root.position);
              killerLastYaw = kv.root.rotation.y;
            } else {
              killerLastPos.copy(playerPos);
              killerLastYaw = yaw;
            }
            spectateInitialized = false;
            playerRig.root.visible = false;
            isAimToggled = false;
            isRightMouseHeld = false;
            isLeftMouseHeld = false;
            isReloading = false;
            isSliding = false;
            if (document.pointerLockElement === renderer.domElement) {
              document.exitPointerLock?.();
            }
            pushKillFeed(hit.attackerName, 'YOU', hit.weaponName, hit.isHeadshot);
            if (gtaNow) propsRef.current.onGtaPlayerDied?.();
            break;
          }
        }
      }

      // 8A-2. GTA Mode Simulation Render, Vehicle Theft Mounts & Incoming Police/Rocket Damage
      gtaRenderer.update(
        dt,
        elapsedTime,
        propsRef.current.gtaSnapshotRef?.current ?? null,
        gtaNow,
        camera.position,
        (gx, gz, fy) => world.getGroundHeightAt(gx, gz, fy ?? 0.5),
      );

      if (gtaNow) {
        propsRef.current.onGtaSyncPosition?.(
          playerPos.x,
          playerPos.y,
          playerPos.z,
          yaw,
          isDead,
          activeVehicle,
        );

        // Mount stolen cycle/scooter confirmed by server
        const stolenQueue = propsRef.current.gtaStolenVehicleQueueRef?.current;
        if (stolenQueue && stolenQueue.length > 0) {
          while (stolenQueue.length > 0) {
            const ev = stolenQueue.shift();
            if (!ev || isDead || inPvpZone) continue;
            selectVehicle(ev.vehicleType);
            showZoneToast(
              `🔥 Stole ${ev.npcName}'s ${ev.vehicleType === 'scooter' ? 'Scooter' : 'Cycle'}! Press [F] to exit`,
              3.2,
            );
          }
        }

        // Scan nearest stealable NPC rider at ~5Hz (only notifies React on change)
        gtaScanTimer += dt;
        if (gtaScanTimer >= 0.2) {
          gtaScanTimer = 0;
          const nearby =
            !isDead && !activeVehicle && !isRidingMetro
              ? gtaRenderer.findNearestStealableRider(playerPos, 8.6)
              : null;
          const sig = nearby ? `${nearby.npcId}:${nearby.vehicleType}` : '';
          if (sig !== lastNearbyStealSig) {
            lastNearbyStealSig = sig;
            propsRef.current.onGtaNearbyStealChange?.(nearby);
          }
        }

        // Process incoming police bullets, baton arrests & 5-star helicopter rockets
        const gtaDmgQueue = propsRef.current.gtaIncomingDamageQueueRef?.current;
        if (gtaDmgQueue && gtaDmgQueue.length > 0) {
          while (gtaDmgQueue.length > 0) {
            const dmgEv = gtaDmgQueue.shift();
            if (!dmgEv || isDead) continue;
            hp = Math.max(0, hp - dmgEv.amount);
            timeSinceDamaged = 0;
            damageFlash = Math.min(1, damageFlash + (dmgEv.sourceKind === 'heli_rocket' ? 1.0 : 0.6));
            audio.playIncomingBulletImpact(dmgEv.sourceKind === 'heli_rocket');
            if (
              dmgEv.sourceKind === 'heli_rocket' &&
              dmgEv.explosionX !== undefined &&
              dmgEv.explosionY !== undefined &&
              dmgEv.explosionZ !== undefined
            ) {
              _sparkPos.set(dmgEv.explosionX, dmgEv.explosionY, dmgEv.explosionZ);
              vfx.spawnShockwave(_sparkPos, 0xf97316, 6.2, 0.5);
              vfx.spawnSparks(_sparkPos, 24, 'gold', 12);
            }
            hudDirty = true;
            if (hp <= 0) {
              deaths++;
              streak = 0;
              isDead = true;
              killedInGtaCity = !inPvpZone;
              respawnTimer = RESPAWN_DELAY;
              killerType = null;
              killerUid = null;
              killerBotId = null;
              killerName = dmgEv.attackerName;
              killerWeapon = dmgEv.weaponName;
              killerWasHeadshot = false;
              killerLastPos.copy(playerPos);
              killerLastYaw = yaw;
              spectateInitialized = false;
              playerRig.root.visible = false;
              isAimToggled = false;
              isRightMouseHeld = false;
              isLeftMouseHeld = false;
              isReloading = false;
              isSliding = false;
              clearParkedCycleAndAnim(true);
              if (activeVehicle) {
                activeVehicle = null;
                vehicleManager.setActiveVehicle(null);
              }
              if (document.pointerLockElement === renderer.domElement) {
                document.exitPointerLock?.();
              }
              pushKillFeed(dmgEv.attackerName, 'YOU', dmgEv.weaponName, false);
              propsRef.current.onGtaPlayerDied?.();
              break;
            }
          }
        }
      }

      // 8B. Sync & smoothly animate real-time remote players (up to 15 players per area)
      // Uses zero-re-render ref, distance culling/LOD, zero-GC nameplates & no remote shadows for smooth PvP FPS.
      activeRemoteIds.clear();
      remoteFrameCounter += 1;
      const lerpAlpha = 1 - Math.exp(-12 * dt);
      const CULL_DIST_SQ = 165 * 165;
      const NAMEPLATE_DIST_SQ = 75 * 75;
      const FULL_IK_DIST_SQ = 45 * 45;
      const HALF_RATE_DIST_SQ = 55 * 55;

      for (let i = 0; i < latestRemotes.length; i++) {
        const rp = latestRemotes[i];
        activeRemoteIds.add(rp.uid);
        const lookSig = `${rp.bodyType}|${rp.skinColor}|${rp.hairStyle}|${rp.hairColor}|${rp.faceExpression}|${rp.outfitId}`;
        const hpBucket = Math.ceil(rp.hp / 5) * 5;
        const nameSig = `${rp.displayName}|${rp.isAdmin ? '1' : '0'}|${rp.inPvpZone ? '1' : '0'}|${hpBucket}`;
        let vis = remoteVisuals.get(rp.uid);

        if (!vis) {
          const root = new THREE.Group();
          root.position.set(rp.x, rp.y, rp.z);
          root.rotation.y = rp.yaw;

          const rig = new RobloxCharacterRig();
          rig.root.scale.setScalar(AVATAR_SCALE);
          rig.root.rotation.y = Math.PI;
          root.add(rig.root);

          const outfitRec =
            DEFAULT_OUTFITS.find((o) => o.id === rp.outfitId) ??
            DEFAULT_OUTFITS.find((o) => o.id === 'squid-game-green') ??
            DEFAULT_OUTFITS[0];

          rig.applyAppearance(
            {
              bodyType: rp.bodyType,
              skinColor: rp.skinColor,
              hairStyle: rp.hairStyle,
              hairColor: rp.hairColor,
              faceExpression: rp.faceExpression,
              shirtSrc: outfitRec.shirtSrc,
              pantsSrc: outfitRec.pantsSrc,
            },
            maxAniso,
          );
          if (rp.isAdmin && outfitRec.presetLook?.accessories) {
            const pa = outfitRec.presetLook.accessories;
            rig.setAccessories({
              wingStyle: pa.wingStyle ?? 'none',
              wingScale: pa.wingScale ?? 1.05,
              capeStyle: pa.capeStyle ?? 'none',
              capeColor: pa.capeColor ?? '#f8fafc',
              headphoneStyle: pa.headphoneStyle ?? 'none',
              headpieceStyle: pa.headpieceStyle ?? 'none',
              auraStyle: pa.auraStyle ?? 'none',
              shoulderStyle: pa.shoulderStyle ?? 'none',
            });
          }
          disableShadowsOnSubtree(rig.root);

          const nameplate = createPlayerNameplate(
            rp.displayName,
            rp.isAdmin,
            rp.inPvpZone,
            rp.hp,
          );
          root.add(nameplate.sprite);

          const chatBubble = new RobloxChatBubbleStack(2.92);
          root.add(chatBubble.group);
          remotePlayersGroup.add(root);

          const cycle = new RemotePlayerCycle(rp.uid);
          remotePlayersGroup.add(cycle.group);

          vis = {
            uid: rp.uid,
            displayName: rp.displayName,
            root,
            rig,
            cycle,
            weapons: null,
            nameplate,
            chatBubble,
            lookSig,
            nameSig,
            targetPos: new THREE.Vector3(rp.x, rp.y, rp.z),
            targetYaw: rp.yaw,
            anim: rp.anim,
            emote: rp.emote,
            emoteTime: 0,
            inPvpZone: rp.inPvpZone,
            weapon: rp.weapon,
            hp: rp.hp,
            localPredictedHp: rp.hp,
            isDead: rp.isDead,
            lastShotMs: rp.lastShotMs,
            recoil: 0,
            flash: 0,
            meleeSwing: 0,
            killCreditCooldownMs: 0,
            animPhase: Math.random() * 6,
            cycleState: rp.cycleState,
            cyclePos: new THREE.Vector3(rp.cycleX, rp.cycleY, rp.cycleZ),
            cycleYaw: rp.cycleYaw,
            cycleSpeed: rp.cycleSpeed,
            cycleTerrainPitch: 0,
            cycleTerrainRoll: 0,
          };
          if (rp.inPvpZone) {
            ensureRemoteWeapons(vis);
          }
          remoteVisuals.set(rp.uid, vis);
        } else {
          const wasDead = vis.isDead;
          vis.displayName = rp.displayName;
          vis.targetPos.set(rp.x, rp.y, rp.z);
          vis.targetYaw = rp.yaw;
          vis.anim = rp.anim;
          if (vis.emote !== rp.emote) {
            vis.emote = rp.emote;
            vis.emoteTime = 0;
          }
          vis.inPvpZone = rp.inPvpZone;
          vis.weapon = rp.weapon;
          vis.hp = rp.hp;
          vis.isDead = rp.isDead;
          vis.cycleState = rp.cycleState;
          vis.cyclePos.set(rp.cycleX, rp.cycleY, rp.cycleZ);
          vis.cycleSpeed = rp.cycleSpeed;

          // Sync predicted HP cleanly on respawn or when server HP catches up
          if (wasDead && !rp.isDead) {
            vis.localPredictedHp = 100;
          } else if (rp.hp < vis.localPredictedHp || rp.hp === 100) {
            vis.localPredictedHp = rp.hp;
          }

          if (vis.lookSig !== lookSig) {
            vis.lookSig = lookSig;
            const outfitRec =
              DEFAULT_OUTFITS.find((o) => o.id === rp.outfitId) ??
              DEFAULT_OUTFITS.find((o) => o.id === 'squid-game-green') ??
              DEFAULT_OUTFITS[0];
            vis.rig.applyAppearance(
              {
                bodyType: rp.bodyType,
                skinColor: rp.skinColor,
                hairStyle: rp.hairStyle,
                hairColor: rp.hairColor,
                faceExpression: rp.faceExpression,
                shirtSrc: outfitRec.shirtSrc,
                pantsSrc: outfitRec.pantsSrc,
              },
              maxAniso,
            );
            if (rp.isAdmin) {
              const pa = outfitRec.presetLook?.accessories;
              vis.rig.setAccessories({
                wingStyle: pa?.wingStyle ?? 'none',
                wingScale: pa?.wingScale ?? 1.05,
                capeStyle: pa?.capeStyle ?? 'none',
                capeColor: pa?.capeColor ?? '#f8fafc',
                headphoneStyle: pa?.headphoneStyle ?? 'none',
                headpieceStyle: pa?.headpieceStyle ?? 'none',
                auraStyle: pa?.auraStyle ?? 'none',
                shoulderStyle: pa?.shoulderStyle ?? 'none',
              });
            }
            disableShadowsOnSubtree(vis.rig.root);
          }

          if (vis.nameSig !== nameSig) {
            vis.nameSig = nameSig;
            drawPlayerNameplate(
              vis.nameplate,
              rp.displayName,
              rp.isAdmin,
              rp.inPvpZone,
              rp.hp,
            );
          }
        }

        // Smooth interpolation toward latest networked transform
        if (vis.root.position.distanceToSquared(vis.targetPos) > 324) {
          vis.root.position.copy(vis.targetPos);
        } else {
          vis.root.position.lerp(vis.targetPos, lerpAlpha);
        }
        let yawDiff = vis.targetYaw - vis.root.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        vis.root.rotation.y += yawDiff * lerpAlpha;

        // Smooth cycle yaw toward networked bicycle heading
        let cyDiff = rp.cycleYaw - vis.cycleYaw;
        while (cyDiff > Math.PI) cyDiff -= Math.PI * 2;
        while (cyDiff < -Math.PI) cyDiff += Math.PI * 2;
        vis.cycleYaw += cyDiff * lerpAlpha;

        // Compute distance to local player for LOD culling (never cull active Killer POV target!)
        const isSpectatedKiller = isDead && killerType === 'remote' && killerUid === vis.uid;
        const rdx = vis.root.position.x - playerPos.x;
        const rdz = vis.root.position.z - playerPos.z;
        const distSq = rdx * rdx + rdz * rdz;

        // Handle parked remote bicycles independently so friends' parked bikes stay visible even if they walked away
        const isRemoteRidingCycle = vis.cycleState === 'riding' && !vis.inPvpZone && !vis.isDead;
        const isRemoteParkedCycle = vis.cycleState === 'parked' && !vis.inPvpZone;
        if (isRemoteParkedCycle) {
          const bdx = vis.cyclePos.x - playerPos.x;
          const bdz = vis.cyclePos.z - playerPos.z;
          const bikeDistSq = bdx * bdx + bdz * bdz;
          if (bikeDistSq <= CULL_DIST_SQ) {
            const sf = Math.sin(rp.cycleYaw);
            const cf = Math.cos(rp.cycleYaw);
            const hF = world.getGroundHeightAt(vis.cyclePos.x + sf * 0.66, vis.cyclePos.z + cf * 0.66, vis.cyclePos.y);
            const hB = world.getGroundHeightAt(vis.cyclePos.x - sf * 0.66, vis.cyclePos.z - cf * 0.66, vis.cyclePos.y);
            const hR = world.getGroundHeightAt(vis.cyclePos.x + cf * 0.42, vis.cyclePos.z - sf * 0.42, vis.cyclePos.y);
            const hL = world.getGroundHeightAt(vis.cyclePos.x - cf * 0.42, vis.cyclePos.z + sf * 0.42, vis.cyclePos.y);
            const pSlope = THREE.MathUtils.clamp(-Math.atan2(hF - hB, 1.32), -0.46, 0.46);
            const rSlope = THREE.MathUtils.clamp(-Math.atan2(hR - hL, 0.84), -0.35, 0.35);
            vis.cycle.updateParked(dt, vis.cyclePos.x, vis.cyclePos.y, vis.cyclePos.z, rp.cycleYaw, pSlope, rSlope);
          } else {
            vis.cycle.setVisible(false);
          }
        } else if (!isRemoteRidingCycle) {
          vis.cycle.setVisible(false);
        }

        vis.chatBubble.update(dt);
        if (!isSpectatedKiller && distSq > CULL_DIST_SQ) {
          vis.root.visible = false;
          vis.chatBubble.setVisible(false);
          if (isRemoteRidingCycle) vis.cycle.setVisible(false);
          vis.lastShotMs = Math.max(vis.lastShotMs, rp.lastShotMs);
          continue;
        }
        // In true FPP Killer POV, hide the spectated killer's 3D head/body so the camera sits cleanly inside their eyes
        vis.root.visible = !isSpectatedKiller;
        vis.nameplate.sprite.visible = !isSpectatedKiller && distSq < NAMEPLATE_DIST_SQ;
        vis.chatBubble.setVisible(!isSpectatedKiller && !vis.isDead && distSq < NAMEPLATE_DIST_SQ);

        // Trigger visible muzzle flash, recoil, 3D spatialized gunfire audio & tracer when remote player fires nearby in PVP
        if (rp.lastShotMs > vis.lastShotMs) {
          vis.lastShotMs = rp.lastShotMs;
          if (rp.inPvpZone && !rp.isDead) {
            vis.recoil = 1.0;
            vis.flash = 1.0;
            playSpatialEnemyShot(rp.weapon, vis.root.position, isSpectatedKiller);
            if (rp.weapon === 'scissors') {
              vis.meleeSwing = 1.0;
            } else {
              const isSniper = rp.weapon === 'surgeBlaster';
              const fx = -Math.sin(vis.root.rotation.y);
              const fz = -Math.cos(vis.root.rotation.y);
              if (isSpectatedKiller) {
                const rx = Math.cos(vis.root.rotation.y);
                const rz = -Math.sin(vis.root.rotation.y);
                _remoteMuzzle.set(
                  vis.root.position.x + fx * 0.85 + rx * 0.24,
                  vis.root.position.y + 1.44,
                  vis.root.position.z + fz * 0.85 + rz * 0.24,
                );
              } else {
                const weapons = ensureRemoteWeapons(vis);
                weapons[rp.weapon].muzzleAnchor.getWorldPosition(_remoteMuzzle);
              }
              _remoteBeamEnd.set(
                _remoteMuzzle.x + fx * (isSniper ? 42 : 26),
                _remoteMuzzle.y,
                _remoteMuzzle.z + fz * (isSniper ? 42 : 26),
              );
              vfx.spawnBeam(
                _remoteMuzzle,
                _remoteBeamEnd,
                0x38bdf8,
                isSniper ? 0.055 : 0.024,
                isSniper ? 0.24 : 0.1,
              );
            }
          }
        }

        vis.recoil = Math.max(0, vis.recoil - dt * 6.5);
        vis.flash = Math.max(0, vis.flash - dt * 14);
        vis.meleeSwing = Math.max(0, vis.meleeSwing - dt * 3.1);
        vis.animPhase += dt;

        // Show remote player's equipped weapon ONLY inside Hospital PVP while alive & not emoting
        const showWeapon = vis.inPvpZone && !vis.isDead && !vis.emote;
        const weapons = showWeapon ? ensureRemoteWeapons(vis) : vis.weapons;
        if (weapons) {
          weapons.surgeGun.group.visible = showWeapon && vis.weapon === 'surgeGun';
          weapons.surgeBlaster.group.visible = showWeapon && vis.weapon === 'surgeBlaster';
          weapons.scissors.group.visible = showWeapon && vis.weapon === 'scissors';
        }

        // Update remote player's riding bicycle every frame so wheels spin & tilt smoothly on hills
        let remoteCyclePose: ReturnType<RemotePlayerCycle['updateRiding']> | null = null;
        if (isRemoteRidingCycle) {
          const sf = Math.sin(vis.cycleYaw);
          const cf = Math.cos(vis.cycleYaw);
          const bx = vis.root.position.x;
          const by = vis.root.position.y;
          const bz = vis.root.position.z;
          const hF = world.getGroundHeightAt(bx + sf * 0.66, bz + cf * 0.66, by);
          const hB = world.getGroundHeightAt(bx - sf * 0.66, bz - cf * 0.66, by);
          const hR = world.getGroundHeightAt(bx + cf * 0.42, bz - sf * 0.42, by);
          const hL = world.getGroundHeightAt(bx - cf * 0.42, bz + sf * 0.42, by);
          const targetPitch = THREE.MathUtils.clamp(-Math.atan2(hF - hB, 1.32), -0.46, 0.46);
          const targetRoll = THREE.MathUtils.clamp(-Math.atan2(hR - hL, 0.84), -0.35, 0.35);
          vis.cycleTerrainPitch = THREE.MathUtils.damp(vis.cycleTerrainPitch, targetPitch, 10, dt);
          vis.cycleTerrainRoll = THREE.MathUtils.damp(vis.cycleTerrainRoll, targetRoll, 10, dt);
          remoteCyclePose = vis.cycle.updateRiding(
            dt,
            vis.root.position,
            vis.cycleYaw,
            vis.cycleSpeed,
            vis.cycleTerrainPitch,
            vis.cycleTerrainRoll,
          );
          vis.rig.root.position.set(0, 0.14, 0.18);
          vis.rig.root.rotation.order = 'YXZ';
          vis.rig.root.rotation.set(vis.cycleTerrainPitch, Math.PI, vis.cycleTerrainRoll);
        } else {
          vis.rig.root.position.set(0, 0, 0);
          vis.rig.root.rotation.order = 'YXZ';
          vis.rig.root.rotation.y = Math.PI;
          vis.rig.root.rotation.z = 0;
        }

        // Half-rate skeletal pose evaluation for distant players (55m–165m), always full-rate for spectated killer
        const shouldAnimateThisFrame =
          isSpectatedKiller || distSq < HALF_RATE_DIST_SQ || ((remoteFrameCounter + i) & 1) === 0;
        if (!shouldAnimateThisFrame) continue;

        const animDt = isSpectatedKiller || distSq < HALF_RATE_DIST_SQ ? dt : dt * 2;

        if (vis.isDead) {
          vis.rig.root.rotation.x = THREE.MathUtils.lerp(vis.rig.root.rotation.x, -Math.PI * 0.48, lerpAlpha);
          const deadFrame = evaluateAnimationFrame('idle', vis.animPhase, _zeroPose);
          vis.rig.applyPose(deadFrame.pose, deadFrame.rootOffsetY, animDt, false, false);
        } else if (remoteCyclePose) {
          vis.rig.applyPose(remoteCyclePose, 0, animDt, false, false);
        } else if (vis.emote) {
          vis.rig.root.rotation.x = THREE.MathUtils.lerp(vis.rig.root.rotation.x, 0, lerpAlpha);
          vis.emoteTime += animDt;
          const emoteFrame = evaluateAnimationFrame(vis.emote, vis.emoteTime, _zeroPose);
          vis.rig.applyPose(emoteFrame.pose, emoteFrame.rootOffsetY, animDt, true, false, {
            offsetX: emoteFrame.rootOffsetX,
            offsetZ: emoteFrame.rootOffsetZ,
            pitchX: emoteFrame.rootPitchX,
            yawY: emoteFrame.rootYawY,
            directRootRotation: emoteFrame.directRootRotation,
          });
        } else if (vis.inPvpZone) {
          vis.rig.root.rotation.x = THREE.MathUtils.lerp(vis.rig.root.rotation.x, 0, lerpAlpha);
          const moveNorm = vis.anim === 'run' ? 1 : vis.anim === 'walk' ? 0.55 : 0;
          const composed = composeCombatPose({
            time: vis.animPhase,
            weapon: vis.weapon,
            moveSpeedNorm: moveNorm,
            strafeNorm: 0,
            forwardNorm: moveNorm,
            isAirborne: vis.anim === 'jump',
            velY: vis.anim === 'jump' ? 3 : 0,
            isSliding: false,
            slideBlend: 0,
            aimPitchDeg: 0,
            isAiming: vis.recoil > 0.05,
            combatReady: 1,
            recoil: vis.recoil,
            isReloading: false,
            reloadProgress: 0,
            isSwitching: false,
            switchProgress: 1,
            meleeSwingProgress: vis.meleeSwing > 0 ? 1 - vis.meleeSwing : 0,
            meleeComboIndex: 0,
            isHeavyMelee: false,
            abilityBurst: 0,
          });
          vis.rig.applyPose(composed.pose, composed.rootOffsetY, animDt, false, false, {
            pitchX: composed.rootPitchX,
            yawY: composed.rootYawY,
          });
          if (weapons) {
            weapons[vis.weapon].updateLive({
              time: vis.animPhase,
              recoil: vis.recoil,
              flash: vis.flash,
              reloadProgress: 0,
              isReloading: false,
              meleeSwingProgress: vis.meleeSwing > 0 ? 1 - vis.meleeSwing : 0,
              meleeComboIndex: 0,
              isHeavyMelee: false,
            });
            if (distSq < FULL_IK_DIST_SQ || vis.recoil > 0.05) {
              const fg = weapons[vis.weapon].foregripAnchor;
              if (fg) {
                vis.rig.solveLeftArmTwoHandGrip(fg, 1);
              }
            }
          }
        } else {
          vis.rig.root.rotation.x = THREE.MathUtils.lerp(vis.rig.root.rotation.x, 0, lerpAlpha);
          const remoteFrame = evaluateAnimationFrame(vis.anim, vis.animPhase, _zeroPose);
          vis.rig.applyPose(remoteFrame.pose, remoteFrame.rootOffsetY, animDt, false, false);
        }

        if (rp.isAdmin) {
          vis.rig.updateAccessories(vis.emote ?? vis.anim, vis.animPhase, true, animDt);
        }
      }

      for (const [uidKey, vis] of remoteVisuals.entries()) {
        if (!activeRemoteIds.has(uidKey)) {
          disposeRemoteVisual(vis);
          remoteVisuals.delete(uidKey);
        }
      }

      // Sync live Sakura City chat messages into Roblox-style 3D overhead speech bubbles
      const liveChatMessages = propsRef.current.chatMessages;
      if (liveChatMessages && liveChatMessages.length > 0) {
        const myUid = propsRef.current.localPlayerUid;
        for (let i = 0; i < liveChatMessages.length; i++) {
          const msg = liveChatMessages[i];
          if (seenChatIds.has(msg.messageId)) continue;
          seenChatIds.add(msg.messageId);
          // Skip stale messages older than 12s on late sync
          if (Date.now() - msg.createdAtMs > 12_000) continue;
          const cleaned = msg.text.replace(/\s+/g, ' ').trim();
          if (!cleaned) continue;
          if (myUid && msg.senderUid === myUid) {
            const isOptimisticEcho =
              cleaned === lastOptimisticChatText && now - lastOptimisticChatMs < 9000;
            if (!isOptimisticEcho) {
              localChatBubble.pushMessage(cleaned);
            }
          } else {
            const speakerVis = remoteVisuals.get(msg.senderUid);
            if (speakerVis) {
              speakerVis.chatBubble.pushMessage(cleaned);
            }
          }
        }
      }

      // Position & animate local player's upright Roblox overhead speech bubble stack
      localBubbleAnchor.position.copy(playerRig.root.position);
      const localBubbleYOffset = isSittingOnBench || isSeatedInMetro ? -0.24 : activeVehicle === 'cycle' ? 0.2 : 0;
      localChatBubble.update(dt, localBubbleYOffset);
      localChatBubble.setVisible(!isDead && !isPhotoMode && perspective === 'tpp');

      // Periodic lightweight scan for nearby interactive Benches, Parked Cycle, Cycle Stands & Photo Spots (10Hz)
      interactScanTimer += dt;
      if (interactScanTimer >= 0.1) {
        interactScanTimer = 0;
        const prevBenchId = nearbyBench?.id ?? null;
        const prevStandId = nearbyCycleStand?.id ?? null;
        const prevParkedNear = nearbyParkedCycle;
        const prevPhotoSpotId = nearbyPhotoSpot?.id ?? null;
        if (!isDead && !inPvpZone && !isRidingMetro && !isAdminFlying && !cycleAnim && !isPhotoMode) {
          nearbyBench =
            !activeVehicle && !isSittingOnBench
              ? world.findNearestBench(playerPos.x, playerPos.y, playerPos.z, 3.6)
              : null;
          nearbyParkedCycle =
            !activeVehicle &&
            !isSittingOnBench &&
            parkedCycle !== null &&
            Math.hypot(playerPos.x - parkedCycle.x, playerPos.z - parkedCycle.z) <= 4.3 &&
            Math.abs(playerPos.y - parkedCycle.y) <= 2.6;
          nearbyCycleStand =
            !activeVehicle || activeVehicle === 'cycle'
              ? world.findNearestCycleStand(playerPos.x, playerPos.y, playerPos.z, 5.2)
              : null;
          nearbyPhotoSpot = world.findNearestPhotoSpot(playerPos.x, playerPos.y, playerPos.z, 4.8);
        } else {
          nearbyBench = null;
          nearbyCycleStand = null;
          nearbyParkedCycle = false;
          nearbyPhotoSpot = null;
        }
        if (
          (nearbyBench?.id ?? null) !== prevBenchId ||
          (nearbyCycleStand?.id ?? null) !== prevStandId ||
          nearbyParkedCycle !== prevParkedNear ||
          (nearbyPhotoSpot?.id ?? null) !== prevPhotoSpotId
        ) {
          hudDirty = true;
        }
      }

      // Publish local player's pose, weapon, HP, death state, lastShotMs & live cycle state to area room
      const localAnimState: LocalArenaPose['anim'] = isAirborne
        ? 'jump'
        : moveSpeedNorm > 0.62
          ? 'run'
          : moveSpeedNorm > 0.08
            ? 'walk'
            : 'idle';
      const localCycleState: RemoteCycleState =
        !inPvpZone && !isDead && activeVehicle === 'cycle'
          ? 'riding'
          : !inPvpZone && parkedCycle !== null
            ? 'parked'
            : 'none';
      const syncedYaw =
        isSittingOnBench && activeBenchSeat
          ? activeBenchSeat.yaw + Math.PI
          : !armedLoopNow || activeVehicle || isPhotoMode
            ? bodyYaw + Math.PI
            : yaw;
      propsRef.current.onSyncLocalPose?.({
        x: playerPos.x,
        y: activeVehicle === 'cycle' ? vehicleVisualY : playerPos.y,
        z: playerPos.z,
        yaw: syncedYaw,
        anim: localAnimState,
        emote: isPhotoMode
          ? photoPose
          : isSittingOnBench
            ? 'sit'
            : isSeatedInMetro
              ? 'sit'
              : isAdminFlying
                ? 'fly'
                : showcaseEmote,
        inPvpZone,
        weapon: activeWeapon,
        hp: Math.round(hp),
        isDead,
        lastShotMs,
        cycleState: localCycleState,
        cycleX:
          localCycleState === 'riding'
            ? playerPos.x
            : localCycleState === 'parked' && parkedCycle
              ? parkedCycle.x
              : 0,
        cycleY:
          localCycleState === 'riding'
            ? vehicleVisualY
            : localCycleState === 'parked' && parkedCycle
              ? parkedCycle.y
              : 0,
        cycleZ:
          localCycleState === 'riding'
            ? playerPos.z
            : localCycleState === 'parked' && parkedCycle
              ? parkedCycle.z
              : 0,
        cycleYaw:
          localCycleState === 'riding'
            ? bodyYaw
            : localCycleState === 'parked' && parkedCycle
              ? parkedCycle.yaw
              : 0,
        cycleSpeed: localCycleState === 'riding' ? Math.round(horizSpeed * 10) / 10 : 0,
      });

      if (killFeed.length > 0 && now - killFeed[killFeed.length - 1].timestamp > 4500) {
        killFeed = killFeed.filter((k) => now - k.timestamp <= 4500);
        hudDirty = true;
      }

      // 9. Emit throttled HUD snapshot (8Hz on Mobile, 10Hz Low/Med, 14Hz Desktop High/Ultra, instant on combat events)
      const hudEmitInterval = isMobileTouch
        ? 0.125
        : gfx.preset === 'low' || gfx.preset === 'medium'
          ? 0.105
          : 0.07;
      hudEmitTimer += dt;
      if (hudDirty || hudEmitTimer >= hudEmitInterval) {
        hudDirty = false;
        hudEmitTimer = 0;

        let spreadPx = activeWeapon === 'surgeBlaster' ? 18 : 10;
        spreadPx += moveSpeedNorm * 8 + recoil * 12 + (isAirborne ? 10 : 0) + (isSliding ? 4 : 0);
        spreadPx *= 1 - aimBlend * 0.55;

        propsRef.current.onHudUpdate({
          hp: Math.round(hp),
          maxHp,
          stamina: Math.round(stamina),
          kills,
          deaths,
          streak,
          weapon: activeWeapon,
          ammo: ammoByWeapon[activeWeapon],
          maxAmmo: spec.magSize,
          isReloading,
          reloadProgress: isReloading ? Math.min(1, reloadElapsed / Math.max(0.1, spec.reloadTime)) : 0,
          perspective,
          isAiming: isAimingNow,
          scopeBlend,
          scopeZoomIndex,
          isSliding,
          isAirborne,
          spreadPx,
          botCount: botManager.bots.length,
          botMode,
          abilityCooldown,
          abilityMaxCooldown: ABILITY_MAX_COOLDOWN,
          showcaseEmote,
          hitMarker,
          damageFlash,
          pointerLocked,
          killFeed,
          inPvpZone,
          zoneName,
          isDead,
          respawnTimer,
          respawnDuration: RESPAWN_DELAY,
          killerName,
          killerWeapon,
          killerIsBot: killerType === 'bot',
          killerWasHeadshot,
          isRidingMetro,
          isSeatedInMetro,
          metroPrompt,
          isSittingOnBench,
          benchSeatIndex: isSittingOnBench ? activeBenchSeat?.seatIndex ?? 0 : undefined,
          benchSeatTotal: (isSittingOnBench ? activeBench : nearbyBench)?.seats.length ?? 3,
          benchOccupiedCount: countBenchOccupied(isSittingOnBench ? activeBench : nearbyBench),
          nearbyBenchLabel: isSittingOnBench ? activeBench?.label ?? 'Sakura Bench' : nearbyBench?.label ?? null,
          nearbyBenchIsCampfire: Boolean((isSittingOnBench ? activeBench : nearbyBench)?.isCampfire),
          nearbyBenchIsSwing: Boolean((isSittingOnBench ? activeBench : nearbyBench)?.isSwing),
          isSwinging: Boolean(isSittingOnBench && activeBench?.isSwing),
          nearbyCycleStandName: nearbyCycleStand?.name ?? null,
          nearbyParkedCycle,
          isCycleTransitioning: Boolean(cycleAnim),
          isPhotoMode,
          photoSpotId: activePhotoSpot?.id ?? null,
          photoSpotName: activePhotoSpot?.name ?? null,
          photoAngle,
          photoFilter,
          photoPose,
          photoZoom,
          nearbyPhotoSpotId: nearbyPhotoSpot?.id ?? null,
          nearbyPhotoSpotName: nearbyPhotoSpot?.name ?? null,
          zoneToast,
          playerX: playerPos.x,
          playerY: playerPos.y,
          playerZ: playerPos.z,
          playerYaw: yaw,
          trainX: metroState.headX,
          trainZ: metroState.headZ,
          fishing: {
            nearDock: fishingNearDock,
            nearShop: fishingNearShop,
            phase: fishingPhase,
            reelProgress: Math.round(fishingReelProgress),
            biteTimeLeft:
              fishingPhase === 'biting'
                ? Math.max(0, 1 - fishingPhaseTimer / fishingBiteWindow)
                : 0,
            lastCatch: fishingLastCatch,
            lastCatchSpecies: fishingLastSpecies,
            activeHookedSpecies: fishingHookedSpecies,
          },
          activeVehicle,
          activeCarSkin,
          activeCarId: vehicleManager.getActiveCarId(),
          activeCarSkinConfig: vehicleManager.getActiveStudioSkin(),
          vehicleSpeedKmh: activeVehicle ? Math.round(horizSpeed * 3.6) : undefined,
          vehicleBoosting: isVehicleBoosting,
          carGear: usingRealisticCarPhys ? carHudGear : undefined,
          carRpm: usingRealisticCarPhys ? carHudRpm : undefined,
          carDrifting: usingRealisticCarPhys ? carHudDrifting : undefined,
          isAdminFlying,
        });
      }

      renderer.render(scene, camera);
      if (!notifiedReady) {
        notifiedReady = true;
        propsRef.current.onReady?.();
      }
      afterDraw(tick);
    };

    let notifiedReady = false;
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', onViewportResizeEvent);
      window.removeEventListener('orientationchange', onViewportResizeEvent);
      document.removeEventListener('fullscreenchange', onViewportResizeEvent);
      document.removeEventListener('webkitfullscreenchange', onViewportResizeEvent);
      window.visualViewport?.removeEventListener('resize', onViewportResizeEvent);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      renderer.domElement.removeEventListener('mousedown', onCanvasMouseDown);
      renderer.domElement.removeEventListener('touchstart', onCanvasTouchStart);
      renderer.domElement.removeEventListener('touchmove', onCanvasTouchMove);
      renderer.domElement.removeEventListener('touchend', onCanvasTouchEnd);
      renderer.domElement.removeEventListener('touchcancel', onCanvasTouchEnd);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onCanvasWheel);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      resetMobileInput();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      propsRef.current.commandRef.current = null;
      playerRigRef.current = null;
      rendererRef.current = null;
      audioRef.current = null;
      carAudioRef.current = null;

      for (const vis of remoteVisuals.values()) {
        disposeRemoteVisual(vis);
      }
      remoteVisuals.clear();
      scene.remove(localBubbleAnchor);
      localChatBubble.dispose();

      Object.values(tppWeapons).forEach((w) => w.dispose());
      fppRig.dispose();
      botManager.dispose();
      gtaRenderer.dispose();
      vfx.dispose();
      world.dispose();
      vehicleManager.dispose();
      playerStageProps.dispose();
      playerRig.dispose();
      carAudio.dispose();
      audio.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={mountRef} className="relative w-full h-full select-none cursor-crosshair">
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0a0f2a] text-slate-200 text-sm">
          WebGL context lost — restoring Sakura Village & Hospital PVP…
        </div>
      )}
    </div>
  );
}
