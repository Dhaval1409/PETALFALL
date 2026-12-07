import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import type {
  ArenaWeaponId,
  CameraPerspective,
  DeadTdmCommandBridge,
  DeadTdmHudSnapshot,
  DeadTdmKillEntry,
  DeadTdmNearbyPickup,
  DeadTdmTeam,
} from '../types/arena';
import { ARENA_WEAPONS } from '../types/arena';
import type {
  AccessoriesState,
  BodyType,
  FaceExpression,
  HairStyle,
} from '../types/rig';
import { RobloxCharacterRig } from '../three/robloxRig';
import {
  createArenaWeaponModel,
  createFragGrenadeModel,
  FirstPersonWeaponRig,
  type ArenaWeaponModelHandle,
  type FragGrenadeModelHandle,
} from '../three/arenaWeapons';
import { composeCombatPose } from '../three/arenaCombatPose';
import { ArenaVfxManager } from '../three/arenaVfxAndBots';
import { CombatAudioEngine } from '../three/combatAudio';
import { buildDeadHospitalWorld } from '../three/deadHospitalWorld';
import { DEFAULT_OUTFITS } from '../three/robloxClothing';
import {
  computeCameraSensitivityScale,
  computeTouchSensitivityRad,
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
  DeadIncomingHit,
  DeadLocalPose,
  DeadMatchKillEvent,
  DeadOutgoingHit,
  DeadOutgoingKill,
  DeadRemotePlayer,
  DeadSharedScores,
} from '../hooks/useDeadMatchmaking';

export const DEAD_TDM_TARGET_KILLS = 40;
const AVATAR_SCALE = 0.38;
const RESPAWN_DELAY = 3.4;
const BOT_RESPAWN_DELAY = 3.1;
const SLIDE_DURATION = 1.05;
const ABILITY_MAX_COOLDOWN = 5.0;

export interface DeadTdmViewportProps {
  localUid: string;
  localTeam: DeadTdmTeam;
  isMultiplayerMatch: boolean;
  isMatchHost: boolean;
  blueRealCount: number;
  redRealCount: number;
  sharedScoresRef: MutableRefObject<DeadSharedScores>;
  remotePlayersRef: MutableRefObject<DeadRemotePlayer[]>;
  registerIncomingHitHandler: (fn: ((hit: DeadIncomingHit) => void) | null) => void;
  registerRemoteKillHandler: (fn: ((kill: DeadMatchKillEvent) => void) | null) => void;
  onPublishLocalPose?: (pose: DeadLocalPose) => void;
  onSendPlayerHit?: (hit: DeadOutgoingHit) => void;
  onReportMatchKill?: (kill: DeadOutgoingKill) => void;
  playerName: string;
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
  graphics: GraphicsSettings;
  onHudUpdate: (snapshot: DeadTdmHudSnapshot) => void;
  commandRef: MutableRefObject<DeadTdmCommandBridge | null>;
  onReady?: () => void;
}

interface TdmNameplate {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
}

function drawTdmNameplate(plate: TdmNameplate, name: string, team: DeadTdmTeam, hp: number) {
  const { canvas, ctx, texture } = plate;
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const isBlue = team === 'blue';
    const pillW = 280;
    const pillH = 88;
    const px = (canvas.width - pillW) / 2;
    const py = (canvas.height - pillH) / 2;

    ctx.fillStyle = isBlue ? 'rgba(8, 22, 38, 0.86)' : 'rgba(34, 8, 12, 0.88)';
    ctx.strokeStyle = isBlue ? 'rgba(56, 189, 248, 0.9)' : 'rgba(239, 68, 68, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isBlue ? '#bae6fd' : '#fecaca';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, canvas.width / 2, py + 30, pillW - 24);

    const bx = px + 24;
    const by = py + 56;
    const bw = pillW - 48;
    const bh = 15;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.95)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 7);
    ctx.fill();

    const frac = Math.max(0, Math.min(1, hp / 100));
    if (frac > 0) {
      ctx.fillStyle = isBlue ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(8, bw * frac), bh, 7);
      ctx.fill();
    }
  }
  texture.needsUpdate = true;
}

function createTdmNameplate(name: string, team: DeadTdmTeam): TdmNameplate {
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
  sprite.position.set(0, 2.48, 0);
  sprite.scale.set(2.2, 0.55, 1);
  const plate: TdmNameplate = { sprite, canvas, ctx, texture };
  drawTdmNameplate(plate, name, team, 100);
  return plate;
}

type BotFirearmId = 'surgeGun' | 'surgeBlaster' | 'surgeSmg' | 'surgeShotgun';

interface TdmBotUnit {
  id: string;
  name: string;
  team: DeadTdmTeam;
  weapon: BotFirearmId;
  root: THREE.Group;
  rig: RobloxCharacterRig;
  weaponModel: ArenaWeaponModelHandle;
  ringMesh: THREE.Mesh;
  nameplate: TdmNameplate;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  hp: number;
  alive: boolean;
  respawnTimer: number;
  fireCooldown: number;
  recoil: number;
  flash: number;
  strafeDir: number;
  strafeTimer: number;
  patrolIndex: number;
  hitFlash: number;
}

interface BotRosterSpec {
  id: string;
  name: string;
  team: DeadTdmTeam;
  weapon: BotFirearmId;
  hair: HairStyle;
  hairColor: string;
  skin: string;
  outfitIdx: number;
}

interface RemoteTdmAvatar {
  uid: string;
  team: DeadTdmTeam;
  displayName: string;
  root: THREE.Group;
  rig: RobloxCharacterRig;
  weapons: Record<ArenaWeaponId, ArenaWeaponModelHandle>;
  ringMesh: THREE.Mesh;
  nameplate: TdmNameplate;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  pitch: number;
  anim: 'idle' | 'walk' | 'run' | 'jump';
  weapon: ArenaWeaponId;
  hp: number;
  lastDrawnHp: number;
  lastDrawnName: string;
  isDead: boolean;
  lastShotMs: number;
  recoil: number;
  flash: number;
  lookSig: string;
}

const BLUE_BOT_POOL: BotRosterSpec[] = [
  { id: 'blue-1', name: 'Warden-07', team: 'blue', weapon: 'surgeGun', hair: 'messyAnime', hairColor: '#0ea5e9', skin: '#f2d3bc', outfitIdx: 0 },
  { id: 'blue-2', name: 'Ghost-Med', team: 'blue', weapon: 'surgeBlaster', hair: 'longWavy', hairColor: '#e2e8f0', skin: '#e8c4ab', outfitIdx: 2 },
  { id: 'blue-3', name: 'Valkyrie-X', team: 'blue', weapon: 'surgeSmg', hair: 'twinTails', hairColor: '#38bdf8', skin: '#d7a98a', outfitIdx: 1 },
  { id: 'blue-4', name: 'Cipher-88', team: 'blue', weapon: 'surgeShotgun', hair: 'spiky', hairColor: '#0284c7', skin: '#e6c1a8', outfitIdx: 5 },
];

const RED_BOT_POOL: BotRosterSpec[] = [
  { id: 'red-1', name: 'Reaper-404', team: 'red', weapon: 'surgeSmg', hair: 'spiky', hairColor: '#991b1b', skin: '#e2c5b5', outfitIdx: 3 },
  { id: 'red-2', name: 'Butcher-09', team: 'red', weapon: 'surgeShotgun', hair: 'spiky', hairColor: '#1f2937', skin: '#cfa68d', outfitIdx: 4 },
  { id: 'red-3', name: 'Hollow-66', team: 'red', weapon: 'surgeBlaster', hair: 'messyAnime', hairColor: '#dc2626', skin: '#e7d2c4', outfitIdx: 5 },
  { id: 'red-4', name: 'Morgue-13', team: 'red', weapon: 'surgeGun', hair: 'longWavy', hairColor: '#450a0a', skin: '#d8b4a0', outfitIdx: 6 },
];

const MAX_GRENADES = 3;
const GRENADE_FUSE_SEC = 1.55;
const GRENADE_BLAST_RADIUS = 8.0;
const MAX_LOOT_DROPS = 12;
const LOOT_DROP_LIFETIME = 24;

interface ActiveFragGrenade {
  model: FragGrenadeModelHandle;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  fuseLeft: number;
  bounceCooldown: number;
}

interface ActiveExplosionFx {
  group: THREE.Group;
  outerMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight | null;
  age: number;
  duration: number;
}

interface WorldLootDrop {
  id: string;
  kind: 'weapon' | 'grenade';
  weapon?: ArenaWeaponId;
  label: string;
  pos: THREE.Vector3;
  group: THREE.Group;
  spinTarget: THREE.Object3D;
  ringMat: THREE.MeshBasicMaterial;
  age: number;
  disposeModel: () => void;
}

// Reusable scratch vectors (zero per-frame GC churn)
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveWish = new THREE.Vector3();
const _slideDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _shotDir = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _tppPivot = new THREE.Vector3();
const _tppDesired = new THREE.Vector3();
const _tppArmDir = new THREE.Vector3();
const _fppEye = new THREE.Vector3();
const _lookPt = new THREE.Vector3();
const _botEye = new THREE.Vector3();
const _targetEye = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _sparkPos = new THREE.Vector3();
const _killerFwd = new THREE.Vector3();
const _beamEnd = new THREE.Vector3();
const _shockOrigin = new THREE.Vector3();

function rayIntersectsSphere(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
): number | null {
  const ocX = origin.x - center.x;
  const ocY = origin.y - center.y;
  const ocZ = origin.z - center.z;
  const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
}

export function DeadTdmViewport(props: DeadTdmViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const { graphics } = propsRef.current;
    const isMobileTouch =
      window.matchMedia?.('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 900);
    const isMobileOrLow = isMobileTouch || graphics.preset === 'low' || graphics.preset === 'medium';
    const shadowsEnabled = !isMobileTouch && graphics.shadows !== 'off';
    const initW = Math.max(1, Math.floor(mount.clientWidth || window.innerWidth));
    const initH = Math.max(1, Math.floor(mount.clientHeight || window.innerHeight));
    const renderer = new THREE.WebGLRenderer({
      antialias: graphics.preset !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      stencil: false,
    });
    const initialDpr = computeEffectivePixelRatio(graphics.resolutionScale, false);
    renderer.setPixelRatio(initialDpr);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.setSize(initW, initH, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = shadowsEnabled;
    renderer.shadowMap.type =
      graphics.shadows === 'soft' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const maxAniso = Math.min(
      renderer.capabilities.getMaxAnisotropy(),
      graphics.preset === 'low' ? 4 : 16,
    );

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      70,
      (mount.clientWidth || window.innerWidth) / Math.max(1, mount.clientHeight || window.innerHeight),
      0.08,
      210,
    );
    scene.add(camera);

    // Build Abandoned Broken Horror Hospital World (InstancedMesh batched for 60 FPS mobile)
    const world = buildDeadHospitalWorld(scene, shadowsEnabled, isMobileOrLow);
    const vfx = new ArenaVfxManager();
    scene.add(vfx.group);

    const audio = new CombatAudioEngine();
    audio.setMuted(propsRef.current.audioMuted);

    // =========================================================================
    // LOCAL PLAYER RIG + WEAPONS + TEAM RING
    // =========================================================================
    const playerRig = new RobloxCharacterRig();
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

    const playerRoot = new THREE.Group();
    playerRoot.name = 'DeadTdmPlayer';
    playerRig.root.scale.setScalar(AVATAR_SCALE);
    playerRoot.add(playerRig.root);
    scene.add(playerRoot);

    const tppWeapons: Record<ArenaWeaponId, ArenaWeaponModelHandle> = {
      surgeGun: createArenaWeaponModel('surgeGun'),
      surgeBlaster: createArenaWeaponModel('surgeBlaster'),
      surgeSmg: createArenaWeaponModel('surgeSmg'),
      surgeShotgun: createArenaWeaponModel('surgeShotgun'),
      scissors: createArenaWeaponModel('scissors'),
    };
    const rightHandGrip = playerRig.getHandMount('right');
    for (const w of Object.values(tppWeapons)) {
      w.group.scale.setScalar(1.0);
      rightHandGrip.add(w.group);
    }

    const fppRig = new FirstPersonWeaponRig();
    camera.add(fppRig.root);

    // =========================================================================
    // ARMORY TABLE 3D WEAPON & GRENADE DISPLAYS (NORTH BLUE SPAWN WARD)
    // =========================================================================
    const armoryDisplayGroup = new THREE.Group();
    scene.add(armoryDisplayGroup);
    const armoryDisplays: Array<{
      holder: THREE.Group;
      baseY: number;
      phase: number;
      dispose: () => void;
    }> = [];

    world.armoryTableSlots.forEach((slot, idx) => {
      const holder = new THREE.Group();
      holder.position.copy(slot.pos);
      if (slot.kind === 'weapon' && slot.weapon) {
        const wm = createArenaWeaponModel(slot.weapon);
        const s = slot.weapon === 'surgeBlaster' ? 0.44 : slot.weapon === 'surgeShotgun' ? 0.48 : 0.56;
        wm.group.scale.setScalar(s);
        wm.group.rotation.set(0.12, Math.PI * 0.5, 0.08);
        holder.add(wm.group);
        armoryDisplays.push({
          holder,
          baseY: slot.pos.y,
          phase: idx * 1.15,
          dispose: () => wm.dispose(),
        });
      } else {
        const g1 = createFragGrenadeModel();
        const g2 = createFragGrenadeModel();
        g1.group.scale.setScalar(1.45);
        g2.group.scale.setScalar(1.45);
        g1.group.position.set(-0.22, 0, 0.06);
        g2.group.position.set(0.22, -0.02, -0.06);
        g2.group.rotation.z = 0.25;
        holder.add(g1.group, g2.group);
        armoryDisplays.push({
          holder,
          baseY: slot.pos.y,
          phase: idx * 1.15,
          dispose: () => {
            g1.dispose();
            g2.dispose();
          },
        });
      }
      armoryDisplayGroup.add(holder);
    });

    // Shared geometries for explosions & enemy loot drops (zero runtime geometry allocations!)
    const sharedExplosionGeo = new THREE.SphereGeometry(1, 14, 10);
    const sharedDropRingGeo = new THREE.RingGeometry(0.45, 0.64, 20);
    sharedDropRingGeo.rotateX(-Math.PI / 2);
    const activeGrenades: ActiveFragGrenade[] = [];
    const activeExplosions: ActiveExplosionFx[] = [];
    const lootDrops: WorldLootDrop[] = [];
    let lootSeq = 1;

    // =========================================================================
    // 4v4 AI TEAMMATES & ENEMIES (3 BLUE PHANTOM + 4 RED CRIMSON)
    // =========================================================================
    const ringGeo = new THREE.RingGeometry(0.46, 0.62, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const blueRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const redRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });

    const localTeam: DeadTdmTeam = propsRef.current.localTeam;
    const enemyTeam: DeadTdmTeam = localTeam === 'blue' ? 'red' : 'blue';
    const mySpawns = localTeam === 'blue' ? world.blueSpawns : world.redSpawns;
    const spawnFacingYaw = localTeam === 'blue' ? 0 : Math.PI;

    const blueBotSlots = Math.max(0, 4 - propsRef.current.blueRealCount);
    const redBotSlots = Math.max(0, 4 - propsRef.current.redRealCount);
    const activeBotRoster: BotRosterSpec[] = [
      ...BLUE_BOT_POOL.slice(0, blueBotSlots),
      ...RED_BOT_POOL.slice(0, redBotSlots),
    ];

    const bots: TdmBotUnit[] = activeBotRoster.map((spec, idx) => {
      const rig = new RobloxCharacterRig();
      const outfit = DEFAULT_OUTFITS[spec.outfitIdx % DEFAULT_OUTFITS.length];
      rig.applyAppearance(
        {
          bodyType: idx % 2 === 0 ? 'boy' : 'girl',
          skinColor: spec.skin,
          hairStyle: spec.hair,
          hairColor: spec.hairColor,
          faceExpression: spec.team === 'red' ? 'determined' : 'cool',
          shirtSrc: outfit?.shirtSrc ?? null,
          pantsSrc: outfit?.pantsSrc ?? null,
        },
        maxAniso,
      );
      rig.root.scale.setScalar(AVATAR_SCALE);

      const weaponModel = createArenaWeaponModel(spec.weapon);
      rig.getHandMount('right').add(weaponModel.group);

      const root = new THREE.Group();
      root.add(rig.root);

      const ringMesh = new THREE.Mesh(ringGeo, spec.team === 'blue' ? blueRingMat : redRingMat);
      ringMesh.position.y = 0.04;
      root.add(ringMesh);

      const nameplate = createTdmNameplate(spec.name, spec.team);
      root.add(nameplate.sprite);

      scene.add(root);

      const spawns = spec.team === 'blue' ? world.blueSpawns : world.redSpawns;
      const sp = spawns[idx % spawns.length];
      return {
        id: spec.id,
        name: spec.name,
        team: spec.team,
        weapon: spec.weapon,
        root,
        rig,
        weaponModel,
        ringMesh,
        nameplate,
        pos: sp.clone(),
        vel: new THREE.Vector3(),
        yaw: spec.team === 'blue' ? 0 : Math.PI,
        pitch: 0,
        hp: 100,
        alive: true,
        respawnTimer: 0,
        fireCooldown: 0.6 + Math.random() * 0.8,
        recoil: 0,
        flash: 0,
        strafeDir: idx % 2 === 0 ? 1 : -1,
        strafeTimer: 1.0 + Math.random() * 1.5,
        patrolIndex: idx % world.patrolNodes.length,
        hitFlash: 0,
      };
    });

    // =========================================================================
    // LIVE REMOTE REAL-PLAYER AVATARS (UP TO 7 OTHER REAL PLAYERS IN 4v4)
    // =========================================================================
    const remoteAvatars = new Map<string, RemoteTdmAvatar>();

    const disposeRemoteAvatar = (avatar: RemoteTdmAvatar) => {
      scene.remove(avatar.root);
      Object.values(avatar.weapons).forEach((w) => w.dispose());
      avatar.rig.dispose();
      avatar.nameplate.texture.dispose();
      (avatar.nameplate.sprite.material as THREE.SpriteMaterial).dispose();
    };

    // =========================================================================
    // MATCH & PLAYER COMBAT STATE
    // =========================================================================
    let blueScore = propsRef.current.isMultiplayerMatch
      ? propsRef.current.sharedScoresRef.current.blueScore
      : 0;
    let redScore = propsRef.current.isMultiplayerMatch
      ? propsRef.current.sharedScoresRef.current.redScore
      : 0;
    let winner: DeadTdmTeam | null = propsRef.current.isMultiplayerMatch
      ? propsRef.current.sharedScoresRef.current.winner
      : null;
    let matchElapsedSec = 0;

    const playerPos = mySpawns[1 % mySpawns.length].clone();
    const playerVel = new THREE.Vector3();
    let camYaw = spawnFacingYaw;
    let camPitch = -0.05;
    let targetCamYaw = spawnFacingYaw;
    let targetCamPitch = -0.05;
    let coyoteTimer = 0;
    let hudDirty = true;
    let playerHp = 100;
    let stamina = 100;
    let kills = 0;
    let deaths = 0;
    let headshots = 0;
    let streak = 0;
    let bestStreak = 0;
    let isDead = false;
    let respawnTimer = 0;
    let killerBotId: string | null = null;
    let killerPlayerUid: string | null = null;
    let killerName: string | null = null;
    let killerWeapon: string | null = null;
    let killerWasHeadshot = false;
    let lastLocalShotMs = 0;

    let primarySlotWeapon: ArenaWeaponId = 'surgeGun';
    let secondarySlotWeapon: ArenaWeaponId = 'surgeBlaster';
    let activeWeapon: ArenaWeaponId = 'surgeGun';
    const ammoByWeapon: Record<ArenaWeaponId, number> = {
      surgeGun: ARENA_WEAPONS.surgeGun.magSize,
      surgeBlaster: ARENA_WEAPONS.surgeBlaster.magSize,
      surgeSmg: ARENA_WEAPONS.surgeSmg.magSize,
      surgeShotgun: ARENA_WEAPONS.surgeShotgun.magSize,
      scissors: 0,
    };
    let grenades = 2;
    let grenadeCooldown = 0;
    let explosionShake = 0;
    let nearbyPickup: DeadTdmNearbyPickup | null = null;
    let pickupToast: string | null = null;
    let pickupToastTimer = 0;
    let isReloading = false;
    let reloadTimer = 0;
    let reloadDuration = 1.45;
    let reloadStagePlayed = 0;
    let fireCooldown = 0;
    let recoil = 0;
    let flash = 0;
    let meleeSwingTimer = 0;
    let meleeCombo = 0;
    let abilityCooldown = 0;
    let abilityBurst = 0;

    let perspective: CameraPerspective = 'tpp';
    let isAiming = false;
    let scopeBlend = 0;
    let scopeZoomIndex: 0 | 1 = 0;
    let isSliding = false;
    let slideTimer = 0;
    let isGrounded = true;
    let hitMarker: 'none' | 'body' | 'head' | 'kill' = 'none';
    let hitMarkerTimer = 0;
    let damageFlash = 0;
    let pointerLocked = false;
    let fireHeld = false;
    let killFeedSeq = 1;
    let killFeed: DeadTdmKillEntry[] = [];
    let ambienceStarted = false;

    const keys = new Set<string>();

    const ensureHorrorAudioStarted = () => {
      if (!ambienceStarted) {
        ambienceStarted = true;
        audio.startHorrorAmbience();
      }
    };

    const pushKillFeed = (
      killer: string,
      killerTeam: DeadTdmTeam,
      victim: string,
      victimTeam: DeadTdmTeam,
      weapon: string,
      isHeadshot: boolean,
    ) => {
      killFeed = [
        {
          id: killFeedSeq++,
          killer,
          killerTeam,
          victim,
          victimTeam,
          weapon,
          isHeadshot,
          timestamp: performance.now(),
        },
        ...killFeed,
      ].slice(0, 6);
    };

    const awardTeamKill = (team: DeadTdmTeam) => {
      if (winner) return;
      if (team === 'blue') {
        blueScore += 1;
        if (blueScore >= DEAD_TDM_TARGET_KILLS) {
          blueScore = DEAD_TDM_TARGET_KILLS;
          winner = 'blue';
          fireHeld = false;
          if (document.pointerLockElement) document.exitPointerLock?.();
        }
      } else {
        redScore += 1;
        if (redScore >= DEAD_TDM_TARGET_KILLS) {
          redScore = DEAD_TDM_TARGET_KILLS;
          winner = 'red';
          fireHeld = false;
          if (document.pointerLockElement) document.exitPointerLock?.();
        }
      }
    };

    const setToast = (msg: string) => {
      pickupToast = msg;
      pickupToastTimer = 1.9;
      hudDirty = true;
    };

    const removeLootDropAt = (idx: number) => {
      const drop = lootDrops[idx];
      if (!drop) return;
      scene.remove(drop.group);
      drop.disposeModel();
      drop.ringMat.dispose();
      lootDrops.splice(idx, 1);
    };

    const spawnLootDrop = (origin: THREE.Vector3, kind: 'weapon' | 'grenade', weapon?: ArenaWeaponId) => {
      while (lootDrops.length >= MAX_LOOT_DROPS) {
        removeLootDropAt(0);
      }
      const dropGroup = new THREE.Group();
      const pos = new THREE.Vector3(origin.x, world.getGroundHeightAt(origin.x, origin.z, origin.y), origin.z);
      dropGroup.position.copy(pos);

      const accentColor =
        kind === 'grenade'
          ? 0x84cc16
          : weapon === 'surgeSmg'
            ? 0xf59e0b
            : weapon === 'surgeShotgun'
              ? 0xef4444
              : weapon === 'surgeBlaster'
                ? 0x60a5fa
                : 0x38bdf8;
      const ringMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      });
      const ring = new THREE.Mesh(sharedDropRingGeo, ringMat);
      ring.position.y = 0.05;
      dropGroup.add(ring);

      const spinTarget = new THREE.Group();
      spinTarget.position.y = 0.58;
      let disposeModel = () => {};
      let label = 'Frag Grenade (+1)';

      if (kind === 'weapon' && weapon) {
        const wm = createArenaWeaponModel(weapon);
        const sc = weapon === 'surgeBlaster' ? 0.44 : weapon === 'surgeShotgun' ? 0.48 : 0.54;
        wm.group.scale.setScalar(sc);
        wm.group.rotation.set(0.18, 0, 0.14);
        spinTarget.add(wm.group);
        disposeModel = () => wm.dispose();
        label = ARENA_WEAPONS[weapon].shortName;
      } else {
        const gm = createFragGrenadeModel();
        gm.group.scale.setScalar(1.65);
        spinTarget.add(gm.group);
        disposeModel = () => gm.dispose();
      }
      dropGroup.add(spinTarget);
      scene.add(dropGroup);

      lootDrops.push({
        id: `drop-${lootSeq++}`,
        kind,
        weapon,
        label,
        pos,
        group: dropGroup,
        spinTarget,
        ringMat,
        age: 0,
        disposeModel,
      });
    };

    const respawnPlayer = () => {
      const sp = mySpawns[Math.floor(Math.random() * mySpawns.length)];
      playerPos.copy(sp);
      playerVel.set(0, 0, 0);
      camYaw = spawnFacingYaw;
      camPitch = -0.05;
      targetCamYaw = spawnFacingYaw;
      targetCamPitch = -0.05;
      playerHp = 100;
      hudDirty = true;
      stamina = 100;
      isDead = false;
      respawnTimer = 0;
      killerBotId = null;
      killerPlayerUid = null;
      killerName = null;
      killerWeapon = null;
      killerWasHeadshot = false;
      isReloading = false;
      grenades = Math.max(grenades, 2);
      ammoByWeapon.surgeGun = ARENA_WEAPONS.surgeGun.magSize;
      ammoByWeapon.surgeBlaster = ARENA_WEAPONS.surgeBlaster.magSize;
      ammoByWeapon.surgeSmg = ARENA_WEAPONS.surgeSmg.magSize;
      ammoByWeapon.surgeShotgun = ARENA_WEAPONS.surgeShotgun.magSize;
    };

    const resetMatch = () => {
      blueScore = 0;
      redScore = 0;
      winner = null;
      matchElapsedSec = 0;
      kills = 0;
      deaths = 0;
      headshots = 0;
      streak = 0;
      bestStreak = 0;
      killFeed = [];
      grenades = 2;
      primarySlotWeapon = 'surgeGun';
      secondarySlotWeapon = 'surgeBlaster';
      activeWeapon = 'surgeGun';
      while (lootDrops.length > 0) removeLootDropAt(0);
      while (activeGrenades.length > 0) {
        const g = activeGrenades.pop()!;
        scene.remove(g.model.group);
        g.model.dispose();
      }
      respawnPlayer();

      bots.forEach((b, idx) => {
        const spawns = b.team === 'blue' ? world.blueSpawns : world.redSpawns;
        b.pos.copy(spawns[idx % spawns.length]);
        b.vel.set(0, 0, 0);
        b.hp = 100;
        b.alive = true;
        b.respawnTimer = 0;
        b.root.visible = true;
        b.yaw = b.team === 'blue' ? 0 : Math.PI;
        b.fireCooldown = 0.5 + Math.random() * 0.6;
        drawTdmNameplate(b.nameplate, b.name, b.team, 100);
      });
    };

    const selectWeapon = (next: ArenaWeaponId) => {
      if (activeWeapon === next) return;
      activeWeapon = next;
      isReloading = false;
      if (next === 'scissors') isAiming = false;
      audio.playWeaponSwitch(next === 'scissors');
      hudDirty = true;
    };

    const equipWeaponFromPickup = (weaponId: ArenaWeaponId) => {
      if (weaponId === 'scissors') return;
      ammoByWeapon[weaponId] = ARENA_WEAPONS[weaponId].magSize;
      if (primarySlotWeapon === weaponId || secondarySlotWeapon === weaponId) {
        activeWeapon = weaponId;
        isReloading = false;
        audio.playPickup();
        setToast(`Refilled ${ARENA_WEAPONS[weaponId].shortName}`);
        return;
      }
      if (activeWeapon === secondarySlotWeapon) {
        secondarySlotWeapon = weaponId;
      } else {
        primarySlotWeapon = weaponId;
      }
      activeWeapon = weaponId;
      isReloading = false;
      isAiming = false;
      audio.playPickup();
      setToast(`Equipped ${ARENA_WEAPONS[weaponId].shortName}`);
    };

    const interactPickup = () => {
      if (isDead || winner || !nearbyPickup) return;
      ensureHorrorAudioStarted();
      if (nearbyPickup.kind === 'table') {
        const slot = world.armoryTableSlots.find((s) => s.id === nearbyPickup!.id);
        if (!slot) return;
        if (slot.kind === 'grenade') {
          if (grenades >= MAX_GRENADES) {
            setToast('Frag Grenades Full (3/3)');
          } else {
            grenades = MAX_GRENADES;
            audio.playPickup();
            setToast('Restocked Frag Grenades (3/3)');
          }
        } else if (slot.weapon) {
          equipWeaponFromPickup(slot.weapon);
        }
        return;
      }

      const dropIdx = lootDrops.findIndex((d) => d.id === nearbyPickup!.id);
      if (dropIdx === -1) return;
      const drop = lootDrops[dropIdx];
      if (drop.kind === 'grenade') {
        if (grenades < MAX_GRENADES) {
          grenades = Math.min(MAX_GRENADES, grenades + 1);
          audio.playPickup();
          setToast(`+1 Frag Grenade (${grenades}/${MAX_GRENADES})`);
          removeLootDropAt(dropIdx);
        } else {
          setToast('Frag Grenades Full (3/3)');
        }
      } else if (drop.weapon) {
        equipWeaponFromPickup(drop.weapon);
        removeLootDropAt(dropIdx);
      }
    };

    const detonateGrenade = (pos: THREE.Vector3) => {
      const { dist, pan } = computeSpatialShot(pos);
      audio.playGrenadeExplosion(dist, pan);

      // Massive fiery 3D explosion fireball + shockwave + sparks + camera shake
      const fxGroup = new THREE.Group();
      fxGroup.position.copy(pos);
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xff5514,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const outerMesh = new THREE.Mesh(sharedExplosionGeo, outerMat);
      const coreMesh = new THREE.Mesh(sharedExplosionGeo, coreMat);
      outerMesh.scale.setScalar(0.7);
      coreMesh.scale.setScalar(0.35);
      fxGroup.add(outerMesh, coreMesh);

      let light: THREE.PointLight | null = null;
      if (!isMobileOrLow) {
        light = new THREE.PointLight(0xff7b29, 75, 22, 1.5);
        fxGroup.add(light);
      }
      scene.add(fxGroup);
      activeExplosions.push({
        group: fxGroup,
        outerMesh,
        coreMesh,
        outerMat,
        coreMat,
        light,
        age: 0,
        duration: 0.52,
      });

      _shockOrigin.set(pos.x, pos.y + 0.25, pos.z);
      vfx.spawnShockwave(_shockOrigin, 0xff6b2b, GRENADE_BLAST_RADIUS, 0.45);
      vfx.spawnSparks(_shockOrigin, isMobileOrLow ? 14 : 22, 'gold', 15);
      vfx.spawnSparks(_shockOrigin, isMobileOrLow ? 8 : 14, 'crimson', 11);

      if (dist < 18) {
        explosionShake = Math.max(explosionShake, (1 - dist / 18) * 0.55);
      }

      // Blast damage to all enemy bots & enemy real players within 8.0m radius
      let hitAnyRemote = false;
      for (const b of bots) {
        if (!b.alive || b.team !== enemyTeam) continue;
        const d = b.pos.distanceTo(pos);
        if (d <= GRENADE_BLAST_RADIUS) {
          const falloff = 1 - d / GRENADE_BLAST_RADIUS;
          const dmg = Math.round(35 + 120 * Math.pow(falloff, 0.72));
          applyDamageToBot(
            b,
            dmg,
            false,
            propsRef.current.playerName || 'You',
            localTeam,
            'FRAG',
            true,
          );
        }
      }
      remoteAvatars.forEach((r) => {
        if (r.isDead || r.team !== enemyTeam) return;
        const d = r.pos.distanceTo(pos);
        if (d <= GRENADE_BLAST_RADIUS) {
          const falloff = 1 - d / GRENADE_BLAST_RADIUS;
          const dmg = Math.round(35 + 120 * Math.pow(falloff, 0.72));
          propsRef.current.onSendPlayerHit?.({
            targetUid: r.uid,
            damage: dmg,
            weaponName: 'FRAG',
            isHeadshot: false,
          });
          hitAnyRemote = true;
        }
      });
      if (hitAnyRemote) {
        hitMarker = 'body';
        hitMarkerTimer = 0.16;
        audio.playHitMarker('body');
      }

      // Gentle self-shockwave if player is standing right on top of their own grenade
      const selfDist = playerPos.distanceTo(pos);
      if (!isDead && !winner && selfDist < 3.0) {
        const selfDmg = Math.round((1 - selfDist / 3.0) * 22);
        if (selfDmg > 0) {
          playerHp = Math.max(8, playerHp - selfDmg);
          damageFlash = Math.min(1, damageFlash + 0.42);
        }
      }
      hudDirty = true;
    };

    const throwGrenade = () => {
      if (isDead || winner || grenades <= 0 || grenadeCooldown > 0) return;
      ensureHorrorAudioStarted();
      grenades -= 1;
      grenadeCooldown = 0.65;
      audio.playGrenadeThrow();

      camera.getWorldPosition(_rayOrigin);
      camera.getWorldDirection(_camFwd).normalize();

      const model = createFragGrenadeModel();
      model.group.scale.setScalar(1.35);
      const startPos = _rayOrigin.clone().addScaledVector(_camFwd, 0.78);
      startPos.y = Math.max(0.4, startPos.y - 0.1);
      model.group.position.copy(startPos);
      scene.add(model.group);

      const throwVel = _camFwd.clone().multiplyScalar(19.5);
      throwVel.y += 5.4;
      throwVel.x += playerVel.x * 0.35;
      throwVel.z += playerVel.z * 0.35;

      activeGrenades.push({
        model,
        pos: startPos,
        vel: throwVel,
        age: 0,
        fuseLeft: GRENADE_FUSE_SEC,
        bounceCooldown: 0,
      });
      hudDirty = true;
    };

    const startReload = () => {
      const spec = ARENA_WEAPONS[activeWeapon];
      if (spec.isMelee || isReloading || ammoByWeapon[activeWeapon] >= spec.magSize) return;
      isReloading = true;
      reloadTimer = 0;
      reloadDuration = spec.reloadTime;
      reloadStagePlayed = 0;
      audio.playReloadStage('out');
    };

    const triggerJump = () => {
      if (isDead || winner || (!isGrounded && coyoteTimer <= 0)) return;
      playerVel.y = 10.6;
      isGrounded = false;
      coyoteTimer = 0;
      isSliding = false;
      audio.playJump(false);
    };

    const triggerSlide = () => {
      if (isDead || winner || !isGrounded || isSliding || stamina < 22) return;
      isSliding = true;
      slideTimer = SLIDE_DURATION;
      stamina = Math.max(0, stamina - 24);
      const sinY = Math.sin(camYaw);
      const cosY = Math.cos(camYaw);
      const fwd =
        ((keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)) +
        mobileInput.moveY;
      const right =
        ((keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)) +
        mobileInput.moveX;
      _slideDir.set(sinY * fwd - cosY * right, 0, cosY * fwd + sinY * right);
      if (_slideDir.lengthSq() < 0.01) {
        _slideDir.set(sinY, 0, cosY);
      }
      _slideDir.normalize();
      audio.playSlideWhoosh();
    };

    const triggerSurgeAbility = () => {
      if (isDead || winner || abilityCooldown > 0) return;
      abilityCooldown = ABILITY_MAX_COOLDOWN;
      abilityBurst = 1.0;
      hudDirty = true;
      audio.playSurgeAbility();
      _shockOrigin.set(playerPos.x, playerPos.y + 0.35, playerPos.z);
      vfx.spawnShockwave(_shockOrigin, 0x38bdf8, 8.5, 0.5);
      // Damage & knockback nearby enemies (bots + real opponents) within 8.5m
      let hitRemoteNova = false;
      for (const b of bots) {
        if (!b.alive || b.team !== enemyTeam) continue;
        const dist = b.pos.distanceTo(playerPos);
        if (dist <= 8.5) {
          applyDamageToBot(
            b,
            55,
            false,
            propsRef.current.playerName || 'Player',
            localTeam,
            'Surge Nova',
            true,
          );
        }
      }
      remoteAvatars.forEach((r) => {
        if (r.isDead || r.team !== enemyTeam) return;
        const dist = r.pos.distanceTo(playerPos);
        if (dist <= 8.5) {
          propsRef.current.onSendPlayerHit?.({
            targetUid: r.uid,
            damage: 55,
            weaponName: 'Surge Nova',
            isHeadshot: false,
          });
          hitRemoteNova = true;
        }
      });
      if (hitRemoteNova) {
        hitMarker = 'body';
        hitMarkerTimer = 0.16;
        audio.playHitMarker('body');
      }
    };

    const applyDamageToBot = (
      bot: TdmBotUnit,
      damage: number,
      isHeadshot: boolean,
      attackerName: string,
      attackerTeam: DeadTdmTeam,
      weaponLabel: string,
      fromLocalPlayer: boolean,
    ) => {
      if (!bot.alive || winner) return;
      bot.hp = Math.max(0, bot.hp - damage);
      bot.hitFlash = 0.16;
      drawTdmNameplate(bot.nameplate, bot.name, bot.team, bot.hp);

      if (bot.hp <= 0) {
        bot.alive = false;
        bot.respawnTimer = BOT_RESPAWN_DELAY;
        bot.root.visible = false;
        _sparkPos.set(bot.pos.x, bot.pos.y + 1.2, bot.pos.z);
        vfx.spawnSparks(_sparkPos, 14, bot.team === 'red' ? 'crimson' : 'cyan', 9);
        // Enemies drop their gun (+ 50% chance for a Frag Grenade!) right where they fell!
        if (bot.team === enemyTeam) {
          spawnLootDrop(bot.pos, 'weapon', bot.weapon);
          if (Math.random() < 0.5) {
            _sparkPos.set(bot.pos.x + 0.95, bot.pos.y, bot.pos.z + 0.45);
            spawnLootDrop(_sparkPos, 'grenade');
          }
        }

        if (propsRef.current.isMultiplayerMatch) {
          // Local player kills & host-authoritative bot-vs-bot kills sync to shared 40-kill match
          if (fromLocalPlayer || propsRef.current.isMatchHost) {
            propsRef.current.onReportMatchKill?.({
              killerUid: fromLocalPlayer ? propsRef.current.localUid || 'local_player' : `bot_${attackerTeam}`,
              killerName: attackerName,
              killerTeam: attackerTeam,
              victimUid: `bot_${bot.id}`,
              victimName: bot.name,
              victimTeam: bot.team,
              weapon: weaponLabel,
              isHeadshot,
            });
          }
        } else {
          awardTeamKill(attackerTeam);
          pushKillFeed(attackerName, attackerTeam, bot.name, bot.team, weaponLabel, isHeadshot);
        }

        if (fromLocalPlayer) {
          kills += 1;
          streak += 1;
          if (streak > bestStreak) bestStreak = streak;
          if (isHeadshot) headshots += 1;
          hitMarker = 'kill';
          hitMarkerTimer = 0.24;
          audio.playHitMarker('kill');
        }
      } else if (fromLocalPlayer) {
        hitMarker = isHeadshot ? 'head' : 'body';
        hitMarkerTimer = 0.15;
        audio.playHitMarker(isHeadshot ? 'head' : 'body');
      }
    };

    const damageLocalPlayer = (
      amount: number,
      attacker: TdmBotUnit,
      isHeadshot: boolean,
    ) => {
      if (isDead || winner) return;
      playerHp = Math.max(0, playerHp - amount);
      damageFlash = Math.min(1, damageFlash + 0.68);
      audio.playIncomingBulletImpact(isHeadshot);

      if (playerHp <= 0) {
        isDead = true;
        deaths += 1;
        streak = 0;
        respawnTimer = RESPAWN_DELAY;
        fireHeld = false;
        isAiming = false;
        killerPlayerUid = null;
        killerBotId = attacker.id;
        killerName = attacker.name;
        killerWeapon = ARENA_WEAPONS[attacker.weapon].shortName;
        killerWasHeadshot = isHeadshot;
        if (propsRef.current.isMultiplayerMatch) {
          propsRef.current.onReportMatchKill?.({
            killerUid: `bot_${attacker.id}`,
            killerName: attacker.name,
            killerTeam: attacker.team,
            victimUid: propsRef.current.localUid || 'local_player',
            victimName: propsRef.current.playerName || 'You',
            victimTeam: localTeam,
            weapon: ARENA_WEAPONS[attacker.weapon].shortName,
            isHeadshot,
          });
        } else {
          awardTeamKill(attacker.team);
          pushKillFeed(
            attacker.name,
            attacker.team,
            propsRef.current.playerName || 'You',
            localTeam,
            ARENA_WEAPONS[attacker.weapon].shortName,
            isHeadshot,
          );
        }
      }
    };

    // Real-time incoming hits from opposing real players!
    propsRef.current.registerIncomingHitHandler((hit) => {
      if (isDead || winner || hit.attackerTeam === localTeam) return;
      playerHp = Math.max(0, playerHp - hit.damage);
      damageFlash = Math.min(1, damageFlash + 0.72);
      audio.playIncomingBulletImpact(hit.isHeadshot);
      hudDirty = true;

      if (playerHp <= 0) {
        isDead = true;
        deaths += 1;
        streak = 0;
        respawnTimer = RESPAWN_DELAY;
        fireHeld = false;
        isAiming = false;
        killerBotId = null;
        killerPlayerUid = hit.attackerUid;
        killerName = hit.attackerName;
        killerWeapon = hit.weaponName;
        killerWasHeadshot = hit.isHeadshot;
        propsRef.current.onReportMatchKill?.({
          killerUid: hit.attackerUid,
          killerName: hit.attackerName,
          killerTeam: hit.attackerTeam,
          victimUid: propsRef.current.localUid || 'local_player',
          victimName: propsRef.current.playerName || 'You',
          victimTeam: localTeam,
          weapon: hit.weaponName,
          isHeadshot: hit.isHeadshot,
        });
      }
    });

    // Real-time shared kill feed + kill confirmation when we eliminate a real opponent!
    propsRef.current.registerRemoteKillHandler((kill) => {
      pushKillFeed(
        kill.killerName,
        kill.killerTeam,
        kill.victimName,
        kill.victimTeam,
        kill.weapon,
        kill.isHeadshot,
      );
      if (
        kill.killerUid === propsRef.current.localUid &&
        kill.victimUid !== propsRef.current.localUid &&
        !kill.victimUid.startsWith('bot_')
      ) {
        kills += 1;
        streak += 1;
        if (streak > bestStreak) bestStreak = streak;
        if (kill.isHeadshot) headshots += 1;
        hitMarker = 'kill';
        hitMarkerTimer = 0.28;
        audio.playHitMarker('kill');
        const victimAvatar = remoteAvatars.get(kill.victimUid);
        if (victimAvatar) {
          _sparkPos.set(victimAvatar.pos.x, victimAvatar.pos.y + 1.2, victimAvatar.pos.z);
          vfx.spawnSparks(_sparkPos, 16, victimAvatar.team === 'red' ? 'crimson' : 'cyan', 9);
          if (victimAvatar.weapon !== 'scissors') {
            spawnLootDrop(victimAvatar.pos, 'weapon', victimAvatar.weapon);
          }
        }
      }
      hudDirty = true;
    });

    const computeSpatialShot = (sourcePos: THREE.Vector3): { dist: number; pan: number } => {
      const dx = sourcePos.x - camera.position.x;
      const dy = sourcePos.y - camera.position.y;
      const dz = sourcePos.z - camera.position.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < 0.01) return { dist: 0, pan: 0 };
      _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      const pan = (dx * _camRight.x + dy * _camRight.y + dz * _camRight.z) / dist;
      return { dist, pan };
    };

    const fireLocalWeapon = () => {
      if (isDead || winner || fireCooldown > 0 || isReloading) return;
      ensureHorrorAudioStarted();
      const spec = ARENA_WEAPONS[activeWeapon];

      if (spec.isMelee) {
        fireCooldown = spec.fireInterval;
        meleeSwingTimer = 0.28;
        meleeCombo = (meleeCombo + 1) % 3;
        lastLocalShotMs = Date.now();
        audio.playScissorsSnip(meleeCombo === 2);
        camera.getWorldDirection(_camFwd);
        for (const b of bots) {
          if (!b.alive || b.team !== enemyTeam) continue;
          const dist = b.pos.distanceTo(playerPos);
          if (dist <= spec.range + 0.7) {
            _toTarget.subVectors(b.pos, playerPos).normalize();
            if (_toTarget.dot(_camFwd) > 0.35) {
              applyDamageToBot(
                b,
                spec.damage,
                false,
                propsRef.current.playerName || 'You',
                localTeam,
                spec.shortName,
                true,
              );
            }
          }
        }
        let hitRemoteMelee = false;
        remoteAvatars.forEach((r) => {
          if (r.isDead || r.team !== enemyTeam) return;
          const dist = r.pos.distanceTo(playerPos);
          if (dist <= spec.range + 0.85) {
            _toTarget.subVectors(r.pos, playerPos).normalize();
            if (_toTarget.dot(_camFwd) > 0.32) {
              propsRef.current.onSendPlayerHit?.({
                targetUid: r.uid,
                damage: spec.damage,
                weaponName: spec.shortName,
                isHeadshot: false,
              });
              hitRemoteMelee = true;
            }
          }
        });
        if (hitRemoteMelee) {
          hitMarker = 'body';
          hitMarkerTimer = 0.16;
          audio.playHitMarker('body');
        }
        return;
      }

      if (ammoByWeapon[activeWeapon] <= 0) {
        startReload();
        return;
      }

      ammoByWeapon[activeWeapon] -= 1;
      fireCooldown = spec.fireInterval;
      lastLocalShotMs = Date.now();
      recoil =
        activeWeapon === 'surgeBlaster'
          ? 1.0
          : activeWeapon === 'surgeShotgun'
            ? 0.92
            : activeWeapon === 'surgeSmg'
              ? 0.34
              : 0.45;
      flash = 1.0;

      if (activeWeapon === 'surgeBlaster') {
        audio.playSurgeBlasterShot();
      } else if (activeWeapon === 'surgeShotgun') {
        audio.playShotgunShot();
      } else if (activeWeapon === 'surgeSmg') {
        audio.playSmgShot();
      } else {
        audio.playSurgeGunShot();
      }

      // Camera raycast from screen center (supports multi-pellet shotgun spread!)
      camera.getWorldPosition(_rayOrigin);
      camera.getWorldDirection(_rayDir).normalize();
      if (perspective === 'fpp') {
        fppRig.getActiveMuzzleWorldPos(activeWeapon, _muzzlePos);
      } else {
        tppWeapons[activeWeapon].muzzleAnchor.getWorldPosition(_muzzlePos);
      }

      const pellets = spec.pellets ?? 1;
      const baseSpread =
        spec.spreadRad !== undefined
          ? isAiming
            ? spec.spreadRad * 0.62
            : spec.spreadRad
          : isAiming
            ? 0.002
            : activeWeapon === 'surgeBlaster'
              ? 0.018
              : 0.014;
      const beamColor =
        activeWeapon === 'surgeBlaster'
          ? 0xfacc15
          : activeWeapon === 'surgeShotgun'
            ? 0xfb923c
            : activeWeapon === 'surgeSmg'
              ? 0xfbbf24
              : 0x38bdf8;
      const beamRadius = activeWeapon === 'surgeBlaster' ? 0.048 : activeWeapon === 'surgeShotgun' ? 0.02 : 0.024;
      const beamDur = activeWeapon === 'surgeBlaster' ? 0.14 : 0.075;

      const pelletDamageByBot = new Map<TdmBotUnit, { dmg: number; head: boolean }>();
      const pelletDamageByRemote = new Map<RemoteTdmAvatar, { dmg: number; head: boolean }>();

      for (let p = 0; p < pellets; p++) {
        _shotDir.copy(_rayDir);
        const spreadMult = p === 0 && pellets > 1 ? 0.32 : 1.0;
        _shotDir.x += (Math.random() - 0.5) * baseSpread * spreadMult;
        _shotDir.y += (Math.random() - 0.5) * baseSpread * spreadMult;
        _shotDir.z += (Math.random() - 0.5) * baseSpread * spreadMult;
        _shotDir.normalize();

        const worldHitDist = world.raycastWorldDistance(_rayOrigin, _shotDir, spec.range);
        let bestDist = worldHitDist;
        let hitBot: TdmBotUnit | null = null;
        let hitRemote: RemoteTdmAvatar | null = null;
        let isHeadshot = false;

        for (const b of bots) {
          if (!b.alive || b.team !== enemyTeam) continue;
          _targetEye.set(b.pos.x, b.pos.y + 1.66, b.pos.z);
          const tHead = rayIntersectsSphere(_rayOrigin, _shotDir, _targetEye, 0.34);
          if (tHead !== null && tHead < bestDist) {
            bestDist = tHead;
            hitBot = b;
            hitRemote = null;
            isHeadshot = true;
          }
          _targetEye.set(b.pos.x, b.pos.y + 1.02, b.pos.z);
          const tBody = rayIntersectsSphere(_rayOrigin, _shotDir, _targetEye, 0.52);
          if (tBody !== null && tBody < bestDist) {
            bestDist = tBody;
            hitBot = b;
            hitRemote = null;
            isHeadshot = false;
          }
        }

        // Also raycast live enemy REAL PLAYERS!
        remoteAvatars.forEach((r) => {
          if (r.isDead || r.team !== enemyTeam) return;
          _targetEye.set(r.pos.x, r.pos.y + 1.66, r.pos.z);
          const tHead = rayIntersectsSphere(_rayOrigin, _shotDir, _targetEye, 0.36);
          if (tHead !== null && tHead < bestDist) {
            bestDist = tHead;
            hitRemote = r;
            hitBot = null;
            isHeadshot = true;
          }
          _targetEye.set(r.pos.x, r.pos.y + 1.02, r.pos.z);
          const tBody = rayIntersectsSphere(_rayOrigin, _shotDir, _targetEye, 0.55);
          if (tBody !== null && tBody < bestDist) {
            bestDist = tBody;
            hitRemote = r;
            hitBot = null;
            isHeadshot = false;
          }
        });

        _beamEnd.copy(_rayOrigin).addScaledVector(_shotDir, bestDist);
        vfx.spawnBeam(_muzzlePos, _beamEnd, beamColor, beamRadius, beamDur);
        if (p < 3) {
          vfx.spawnSparks(
            _beamEnd,
            hitBot || hitRemote ? 6 : 3,
            hitBot || hitRemote ? 'crimson' : 'gold',
            7,
          );
        }

        if (hitBot) {
          const pelletDmg = Math.round(spec.damage * (isHeadshot ? spec.headMultiplier : 1));
          const prev = pelletDamageByBot.get(hitBot);
          if (prev) {
            prev.dmg += pelletDmg;
            if (isHeadshot) prev.head = true;
          } else {
            pelletDamageByBot.set(hitBot, { dmg: pelletDmg, head: isHeadshot });
          }
        } else if (hitRemote) {
          const pelletDmg = Math.round(spec.damage * (isHeadshot ? spec.headMultiplier : 1));
          const prev = pelletDamageByRemote.get(hitRemote);
          if (prev) {
            prev.dmg += pelletDmg;
            if (isHeadshot) prev.head = true;
          } else {
            pelletDamageByRemote.set(hitRemote, { dmg: pelletDmg, head: isHeadshot });
          }
        }
      }

      pelletDamageByBot.forEach((info, bot) => {
        applyDamageToBot(
          bot,
          info.dmg,
          info.head,
          propsRef.current.playerName || 'You',
          localTeam,
          spec.shortName,
          true,
        );
      });
      pelletDamageByRemote.forEach((info, remote) => {
        propsRef.current.onSendPlayerHit?.({
          targetUid: remote.uid,
          damage: info.dmg,
          weaponName: spec.shortName,
          isHeadshot: info.head,
        });
        hitMarker = info.head ? 'head' : 'body';
        hitMarkerTimer = 0.16;
        audio.playHitMarker(info.head ? 'head' : 'body');
      });
      hudDirty = true;

      if (ammoByWeapon[activeWeapon] === 0) {
        startReload();
      }
    };

    // =========================================================================
    // INPUT & TOUCH CONTROLS
    // =========================================================================
    const requestPointerLock = () => {
      ensureHorrorAudioStarted();
      if (winner) return;
      try {
        renderer.domElement.requestPointerLock?.();
      } catch {
        // ignore unsupported pointer lock
      }
    };

    const onPointerLockChange = () => {
      pointerLocked = document.pointerLockElement === renderer.domElement;
    };

    const getTdmScopeMultiplier = () => {
      if (!isAiming) return 1;
      if (activeWeapon === 'surgeBlaster') return scopeZoomIndex === 1 ? 0.28 : 0.5;
      return 0.65;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!pointerLocked || winner) return;
      const sensScale = computeCameraSensitivityScale(
        propsRef.current.graphics.cameraSensitivity,
      );
      if (sensScale <= 0) return;
      const sens = 0.00235 * getTdmScopeMultiplier() * sensScale;
      targetCamYaw -= e.movementX * sens;
      targetCamPitch = Math.max(-1.25, Math.min(1.22, targetCamPitch - e.movementY * sens));
    };

    const onMouseDown = (e: MouseEvent) => {
      if (winner) return;
      ensureHorrorAudioStarted();
      if (e.target !== renderer.domElement) return;
      if (!pointerLocked) {
        requestPointerLock();
        return;
      }
      if (e.button === 0) {
        fireHeld = true;
        fireLocalWeapon();
      } else if (e.button === 2) {
        if (ARENA_WEAPONS[activeWeapon].hasScope) isAiming = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) fireHeld = false;
      if (e.button === 2) isAiming = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (e.target === renderer.domElement) e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      if (!pointerLocked || winner) return;
      if (isAiming && activeWeapon === 'surgeBlaster') {
        scopeZoomIndex = e.deltaY < 0 ? 1 : 0;
        return;
      }
      const order: ArenaWeaponId[] = [primarySlotWeapon, secondarySlotWeapon, 'scissors'];
      const cur = order.indexOf(activeWeapon);
      const next = order[(cur + (e.deltaY > 0 ? 1 : order.length - 1)) % order.length];
      selectWeapon(next);
    };

    // Fallback right-half touch drag-to-look on canvas (used if DynamicTouchSurfaces is inactive)
    let touchLookId: number | null = null;
    let lastTouchX = 0;
    let lastTouchY = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.target !== renderer.domElement) return;
      ensureHorrorAudioStarted();
      const halfW = window.innerWidth * 0.5;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (touchLookId === null && t.clientX >= halfW) {
          touchLookId = t.identifier;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
          break;
        }
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchLookId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchLookId) {
          if (e.cancelable) e.preventDefault();
          const dx = t.clientX - lastTouchX;
          const dy = t.clientY - lastTouchY;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
          const sens = computeTouchSensitivityRad(
            propsRef.current.graphics.cameraSensitivity,
            getTdmScopeMultiplier(),
          );
          if (sens <= 0) break;
          targetCamYaw -= dx * sens;
          targetCamPitch = Math.max(-1.2, Math.min(1.2, targetCamPitch - dy * sens));
          break;
        }
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchLookId) {
          touchLookId = null;
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      ensureHorrorAudioStarted();
      const code = e.code;
      keys.add(code);
      if (code === 'Space') {
        e.preventDefault();
        triggerJump();
      } else if (code === 'Digit1') {
        selectWeapon(primarySlotWeapon);
      } else if (code === 'Digit2') {
        selectWeapon(secondarySlotWeapon);
      } else if (code === 'Digit3') {
        selectWeapon('scissors');
      } else if (code === 'KeyG') {
        throwGrenade();
      } else if (code === 'KeyE' || code === 'KeyF') {
        interactPickup();
      } else if (code === 'KeyR') {
        startReload();
      } else if (code === 'KeyC') {
        triggerSlide();
      } else if (code === 'KeyV') {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      } else if (code === 'KeyQ') {
        if (isAiming && activeWeapon === 'surgeBlaster') {
          scopeZoomIndex = scopeZoomIndex === 0 ? 1 : 0;
        } else {
          triggerSurgeAbility();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onWindowBlur = () => {
      keys.clear();
      touchLookId = null;
      fireHeld = false;
      resetMobileInput();
    };

    const perfCtrl = new AdaptivePerfController(isMobileTouch);
    let cachedW = initW;
    let cachedH = initH;
    let lastViewportW = initW;
    let lastViewportH = initH;
    let appliedPixelRatio = initialDpr;

    const updateCachedSize = () => {
      if (!mount) return;
      cachedW = Math.max(1, Math.floor(mount.clientWidth || window.innerWidth));
      cachedH = Math.max(1, Math.floor(mount.clientHeight || window.innerHeight));
    };

    // Zero-reflow DPR & viewport sync (never touches DOM layout during tick)
    const syncViewportSize = (force = false) => {
      const gfx = propsRef.current.graphics;
      const baseDpr = computeEffectivePixelRatio(gfx.resolutionScale, false);
      const targetDpr = Math.max(0.48, Math.round(baseDpr * perfCtrl.getScale() * 100) / 100);
      const dprChanged = Math.abs(targetDpr - appliedPixelRatio) > 0.015;
      if (!force && !dprChanged && cachedW === lastViewportW && cachedH === lastViewportH) return;
      lastViewportW = cachedW;
      lastViewportH = cachedH;
      appliedPixelRatio = targetDpr;
      renderer.setPixelRatio(targetDpr);
      camera.aspect = cachedW / cachedH;
      camera.updateProjectionMatrix();
      renderer.setSize(cachedW, cachedH, false);
    };

    const onResize = () => {
      updateCachedSize();
      syncViewportSize(true);
    };
    const resizeObserver = new ResizeObserver(() => {
      updateCachedSize();
      syncViewportSize(false);
    });
    resizeObserver.observe(mount);

    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('fullscreenchange', onResize);
    document.addEventListener('webkitfullscreenchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: false });
    renderer.domElement.addEventListener('touchend', onTouchEnd, { passive: true });
    renderer.domElement.addEventListener('touchcancel', onTouchEnd, { passive: true });

    // Expose command bridge to DeadTdmHud & MobileControls
    propsRef.current.commandRef.current = {
      selectWeapon,
      cycleWeapon: () => {
        const order: ArenaWeaponId[] = [primarySlotWeapon, secondarySlotWeapon, 'scissors'];
        selectWeapon(order[(order.indexOf(activeWeapon) + 1) % order.length]);
      },
      togglePerspective: () => {
        perspective = perspective === 'tpp' ? 'fpp' : 'tpp';
      },
      triggerJump,
      setFireHeld: (active) => {
        fireHeld = active;
        if (active) fireLocalWeapon();
      },
      toggleAim: () => {
        if (!ARENA_WEAPONS[activeWeapon].hasScope) return;
        isAiming = !isAiming;
      },
      triggerSlide,
      triggerReload: startReload,
      triggerSurgeAbility,
      throwGrenade,
      interactPickup,
      resetMatch,
      requestPointerLock,
    };

    // =========================================================================
    // MAIN 240Hz-READY HORROR TDM SIMULATION & RENDER LOOP (with Thermal DRS)
    // =========================================================================
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let hudEmitAccum = 0;
    let readyFired = false;

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
        perfCtrl.reset();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const tick = (nowMs: number) => {
      rafId = window.requestAnimationFrame(tick);

      if (document.hidden) {
        lastTime = nowMs;
        return;
      }

      const gfx = propsRef.current.graphics;
      if (perfCtrl.shouldSkipFrame(nowMs, gfx.fpsLimit, false)) {
        return;
      }

      const rawFrameMs = nowMs - lastTime;
      const drsStepped = perfCtrl.recordFrame(
        rawFrameMs,
        gfx.fpsLimit,
        shouldEnableDynamicResolution(gfx, isMobileTouch, true),
      );
      syncViewportSize(drsStepped);

      const dt = Math.min(0.05, Math.max(0.001, rawFrameMs / 1000));
      lastTime = nowMs;
      elapsed += dt;

      // Sync shared 40-kill scoreboard from Firestore in live multiplayer matches
      if (propsRef.current.isMultiplayerMatch) {
        const shared = propsRef.current.sharedScoresRef.current;
        blueScore = shared.blueScore;
        redScore = shared.redScore;
        if (!winner && shared.winner) {
          winner = shared.winner;
          fireHeld = false;
          if (document.pointerLockElement) document.exitPointerLock?.();
          hudDirty = true;
        }
      }
      if (!winner) matchElapsedSec += dt;

      audio.setMuted(propsRef.current.audioMuted);

      // Update flickering hospital lights, red beacons & periodic storm lightning
      world.update(dt, elapsed, () => {
        audio.playDistantThunder();
      });

      // Timers & cooldowns
      if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
      if (grenadeCooldown > 0) grenadeCooldown = Math.max(0, grenadeCooldown - dt);
      if (explosionShake > 0) explosionShake = Math.max(0, explosionShake - dt * 1.45);
      if (pickupToastTimer > 0) {
        pickupToastTimer -= dt;
        if (pickupToastTimer <= 0) {
          pickupToast = null;
          hudDirty = true;
        }
      }
      if (abilityCooldown > 0) abilityCooldown = Math.max(0, abilityCooldown - dt);
      if (abilityBurst > 0) abilityBurst = Math.max(0, abilityBurst - dt * 2.4);
      if (recoil > 0) recoil = Math.max(0, recoil - dt * 6.5);
      if (flash > 0) flash = Math.max(0, flash - dt * 16);
      if (meleeSwingTimer > 0) meleeSwingTimer = Math.max(0, meleeSwingTimer - dt);
      if (damageFlash > 0) damageFlash = Math.max(0, damageFlash - dt * 2.2);
      if (hitMarkerTimer > 0) {
        hitMarkerTimer -= dt;
        if (hitMarkerTimer <= 0) hitMarker = 'none';
      }

      // Reload progression + realistic steel reload foley stages
      if (isReloading) {
        reloadTimer += dt;
        const prog = Math.min(1, reloadTimer / reloadDuration);
        if (prog >= 0.48 && reloadStagePlayed < 1) {
          reloadStagePlayed = 1;
          audio.playReloadStage('in');
        }
        if (prog >= 0.8 && reloadStagePlayed < 2) {
          reloadStagePlayed = 2;
          audio.playReloadStage('rack');
        }
        if (prog >= 1) {
          ammoByWeapon[activeWeapon] = ARENA_WEAPONS[activeWeapon].magSize;
          isReloading = false;
          reloadTimer = 0;
        }
      }

      // Auto-fire while LMB / Touch Fire held
      if (fireHeld && !isDead && !winner && fireCooldown <= 0) {
        fireLocalWeapon();
      }

      // Consume right-half mobile camera drag deltas from zero-GC mobileInputBus
      if (mobileInput.lookDeltaX !== 0 || mobileInput.lookDeltaY !== 0) {
        const dx = mobileInput.lookDeltaX;
        const dy = mobileInput.lookDeltaY;
        mobileInput.lookDeltaX = 0;
        mobileInput.lookDeltaY = 0;
        if (!winner) {
          ensureHorrorAudioStarted();
          const sens = computeTouchSensitivityRad(
            propsRef.current.graphics.cameraSensitivity,
            getTdmScopeMultiplier(),
          );
          if (sens > 0) {
            targetCamYaw -= dx * sens;
            targetCamPitch = Math.max(-1.25, Math.min(1.22, targetCamPitch - dy * sens));
          }
        }
      }

      // Ultra-smooth frame-rate-independent camera look damping (eliminates mouse/touch micro-stutter)
      const camAlpha = propsRef.current.graphics.smoothCamera ? 1 - Math.exp(-38 * dt) : 1;
      camYaw += (targetCamYaw - camYaw) * camAlpha;
      camPitch += (targetCamPitch - camPitch) * camAlpha;

      // -----------------------------------------------------------------------
      // LOCAL PLAYER MOVEMENT & PHYSICS
      // -----------------------------------------------------------------------
      let moveSpeedNorm = 0;
      let strafeNorm = 0;
      let forwardNorm = 0;

      if (isDead) {
        respawnTimer -= dt;
        if (respawnTimer <= 0 && !winner) {
          respawnPlayer();
        }
      } else if (!winner) {
        const keyFwd =
          (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const keyRight =
          (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const fwdInput = THREE.MathUtils.clamp(keyFwd + mobileInput.moveY, -1, 1);
        const rightInput = THREE.MathUtils.clamp(keyRight + mobileInput.moveX, -1, 1);
        const sprinting =
          (keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileInput.sprinting) &&
          fwdInput > 0.25 &&
          !isAiming &&
          stamina > 5;

        forwardNorm = fwdInput;
        strafeNorm = rightInput;

        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);

        if (isSliding) {
          slideTimer -= dt;
          if (slideTimer <= 0) isSliding = false;
          const slideSpeed = 12.8 * (0.45 + 0.55 * Math.max(0, slideTimer / SLIDE_DURATION));
          playerVel.x = _slideDir.x * slideSpeed;
          playerVel.z = _slideDir.z * slideSpeed;
          moveSpeedNorm = 1;
        } else {
          _moveWish.set(
            sinY * fwdInput - cosY * rightInput,
            0,
            cosY * fwdInput + sinY * rightInput,
          );
          const accelAlpha = 1 - Math.exp(-16 * dt);
          const wishLen = _moveWish.length();
          if (wishLen > 0.001) {
            const wishMag = Math.min(1, wishLen);
            _moveWish.multiplyScalar(1 / wishLen);
            const baseSpeed = (isAiming ? 5.2 : sprinting ? 10.8 : 8.0) * wishMag;
            playerVel.x += (_moveWish.x * baseSpeed - playerVel.x) * accelAlpha;
            playerVel.z += (_moveWish.z * baseSpeed - playerVel.z) * accelAlpha;
            moveSpeedNorm = Math.min(1, Math.hypot(playerVel.x, playerVel.z) / 9.5);
            if (sprinting) stamina = Math.max(0, stamina - dt * 14);
          } else {
            playerVel.x += (0 - playerVel.x) * accelAlpha;
            playerVel.z += (0 - playerVel.z) * accelAlpha;
            stamina = Math.min(100, stamina + dt * 24);
          }
          if (!sprinting) stamina = Math.min(100, stamina + dt * 15);
        }

        // Gravity & vertical step with 0.11s jump coyote time
        playerVel.y -= 26 * dt;
        playerPos.x += playerVel.x * dt;
        playerPos.z += playerVel.z * dt;
        playerPos.y += playerVel.y * dt;

        world.resolveHorizontalCollision(playerPos, 0.52, 2.0);
        const groundY = world.getGroundHeightAt(playerPos.x, playerPos.z, playerPos.y);
        if (playerPos.y <= groundY) {
          playerPos.y = groundY;
          playerVel.y = 0;
          isGrounded = true;
          coyoteTimer = 0.11;
        } else {
          isGrounded = false;
          coyoteTimer = Math.max(0, coyoteTimer - dt);
        }

        // Passive out-of-combat slight HP regen after 4s? Keep TDM fast-paced: slow regen below 100
        if (damageFlash <= 0 && playerHp < 100) {
          playerHp = Math.min(100, playerHp + dt * 3.5);
        }
      }

      // Update player character rig pose & weapons
      playerRoot.visible = !isDead && perspective === 'tpp';
      playerRoot.position.copy(playerPos);
      playerRoot.rotation.y = camYaw;

      const combatPose = composeCombatPose({
        time: elapsed,
        weapon: activeWeapon,
        moveSpeedNorm,
        strafeNorm,
        forwardNorm,
        isAirborne: !isGrounded,
        velY: playerVel.y,
        isSliding,
        aimPitchDeg: THREE.MathUtils.radToDeg(camPitch),
        isAiming,
        recoil,
        isReloading,
        reloadProgress: isReloading ? Math.min(1, reloadTimer / reloadDuration) : 0,
        meleeSwingProgress: meleeSwingTimer > 0 ? 1 - meleeSwingTimer / 0.28 : 0,
        meleeComboIndex: meleeCombo,
        isHeavyMelee: meleeCombo === 2,
        abilityBurst,
      });
      playerRig.applyPose(
        combatPose.pose,
        combatPose.rootOffsetY,
        dt,
        propsRef.current.hairPhysics,
        false,
        { pitchX: combatPose.rootPitchX, yawY: combatPose.rootYawY },
      );

      for (const [wid, model] of Object.entries(tppWeapons)) {
        model.group.visible = wid === activeWeapon;
        if (wid === activeWeapon) {
          model.updateLive({
            time: elapsed,
            recoil,
            flash,
            reloadProgress: isReloading ? Math.min(1, reloadTimer / reloadDuration) : 0,
            isReloading,
            meleeSwingProgress: meleeSwingTimer > 0 ? 1 - meleeSwingTimer / 0.28 : 0,
            meleeComboIndex: meleeCombo,
            isHeavyMelee: meleeCombo === 2,
          });
        }
      }

      // -----------------------------------------------------------------------
      // PUBLISH LOCAL POSE & SYNC LIVE REMOTE REAL-PLAYER AVATARS
      // -----------------------------------------------------------------------
      if (propsRef.current.isMultiplayerMatch && propsRef.current.onPublishLocalPose) {
        const animState: 'idle' | 'walk' | 'run' | 'jump' = !isGrounded
          ? 'jump'
          : moveSpeedNorm > 0.72
            ? 'run'
            : moveSpeedNorm > 0.14
              ? 'walk'
              : 'idle';
        propsRef.current.onPublishLocalPose({
          x: playerPos.x,
          y: playerPos.y,
          z: playerPos.z,
          yaw: camYaw,
          pitch: camPitch,
          anim: animState,
          weapon: activeWeapon,
          hp: playerHp,
          isDead,
          kills,
          deaths,
          lastShotMs: lastLocalShotMs,
        });
      }

      // Sync remote real players from Firestore snapshot ref (zero React re-renders)
      const latestRemotes = propsRef.current.remotePlayersRef.current;
      const seenRemoteUids = new Set<string>();
      for (let ri = 0; ri < latestRemotes.length; ri++) {
        const rp = latestRemotes[ri];
        seenRemoteUids.add(rp.uid);
        let avatar = remoteAvatars.get(rp.uid);
        const lookSig = `${rp.bodyType}|${rp.skinColor}|${rp.hairStyle}|${rp.hairColor}|${rp.faceExpression}|${rp.outfitId}`;

        if (!avatar) {
          const rig = new RobloxCharacterRig();
          const outfit =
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
              shirtSrc: outfit?.shirtSrc ?? null,
              pantsSrc: outfit?.pantsSrc ?? null,
            },
            maxAniso,
          );
          rig.root.scale.setScalar(AVATAR_SCALE);

          const hand = rig.getHandMount('right');
          const weapons: Record<ArenaWeaponId, ArenaWeaponModelHandle> = {
            surgeGun: createArenaWeaponModel('surgeGun'),
            surgeBlaster: createArenaWeaponModel('surgeBlaster'),
            surgeSmg: createArenaWeaponModel('surgeSmg'),
            surgeShotgun: createArenaWeaponModel('surgeShotgun'),
            scissors: createArenaWeaponModel('scissors'),
          };
          Object.values(weapons).forEach((w) => hand.add(w.group));

          const root = new THREE.Group();
          root.add(rig.root);

          const ringMesh = new THREE.Mesh(ringGeo, rp.team === 'blue' ? blueRingMat : redRingMat);
          ringMesh.position.y = 0.04;
          root.add(ringMesh);

          const nameplate = createTdmNameplate(rp.displayName, rp.team);
          root.add(nameplate.sprite);

          scene.add(root);

          avatar = {
            uid: rp.uid,
            team: rp.team,
            displayName: rp.displayName,
            root,
            rig,
            weapons,
            ringMesh,
            nameplate,
            pos: new THREE.Vector3(rp.x, rp.y, rp.z),
            targetPos: new THREE.Vector3(rp.x, rp.y, rp.z),
            yaw: rp.yaw,
            targetYaw: rp.yaw,
            pitch: rp.pitch,
            anim: rp.anim,
            weapon: rp.weapon,
            hp: rp.hp,
            lastDrawnHp: rp.hp,
            lastDrawnName: rp.displayName,
            isDead: rp.isDead,
            lastShotMs: rp.lastShotMs,
            recoil: 0,
            flash: 0,
            lookSig,
          };
          drawTdmNameplate(nameplate, rp.displayName, rp.team, rp.hp);
          remoteAvatars.set(rp.uid, avatar);
        } else {
          if (avatar.lookSig !== lookSig) {
            const outfit =
              DEFAULT_OUTFITS.find((o) => o.id === rp.outfitId) ??
              DEFAULT_OUTFITS.find((o) => o.id === 'squid-game-green') ??
              DEFAULT_OUTFITS[0];
            avatar.rig.applyAppearance(
              {
                bodyType: rp.bodyType,
                skinColor: rp.skinColor,
                hairStyle: rp.hairStyle,
                hairColor: rp.hairColor,
                faceExpression: rp.faceExpression,
                shirtSrc: outfit?.shirtSrc ?? null,
                pantsSrc: outfit?.pantsSrc ?? null,
              },
              maxAniso,
            );
            avatar.lookSig = lookSig;
          }

          // Detect live remote gunshot!
          if (rp.lastShotMs > avatar.lastShotMs && avatar.lastShotMs > 0 && !rp.isDead) {
            avatar.recoil = rp.weapon === 'surgeBlaster' || rp.weapon === 'surgeShotgun' ? 0.95 : 0.45;
            avatar.flash = 1.0;
            if (rp.weapon !== 'scissors') {
              const activeWep = avatar.weapons[rp.weapon] ?? avatar.weapons.surgeGun;
              activeWep.muzzleAnchor.getWorldPosition(_muzzlePos);
              _shotDir
                .set(
                  Math.sin(rp.yaw) * Math.cos(rp.pitch),
                  Math.sin(rp.pitch),
                  Math.cos(rp.yaw) * Math.cos(rp.pitch),
                )
                .normalize();
              const shotDist = world.raycastWorldDistance(_muzzlePos, _shotDir, 90);
              _beamEnd.copy(_muzzlePos).addScaledVector(_shotDir, shotDist);
              vfx.spawnBeam(
                _muzzlePos,
                _beamEnd,
                rp.team === 'red' ? 0xf87171 : 0x38bdf8,
                rp.weapon === 'surgeBlaster' ? 0.044 : 0.024,
                rp.weapon === 'surgeBlaster' ? 0.13 : 0.075,
              );
              const { dist, pan } = computeSpatialShot(avatar.pos);
              const isSpectatedRealKiller = isDead && killerPlayerUid === avatar.uid;
              audio.playRemoteWeaponShot(
                rp.weapon as BotFirearmId,
                dist,
                pan,
                isSpectatedRealKiller,
              );
            }
          }

          avatar.targetPos.set(rp.x, rp.y, rp.z);
          avatar.targetYaw = rp.yaw;
          avatar.pitch = rp.pitch;
          avatar.anim = rp.anim;
          avatar.weapon = rp.weapon;
          avatar.hp = rp.hp;
          avatar.isDead = rp.isDead;
          avatar.displayName = rp.displayName;
          avatar.lastShotMs = rp.lastShotMs;

          if (avatar.hp !== avatar.lastDrawnHp || avatar.displayName !== avatar.lastDrawnName) {
            drawTdmNameplate(avatar.nameplate, avatar.displayName, avatar.team, avatar.hp);
            avatar.lastDrawnHp = avatar.hp;
            avatar.lastDrawnName = avatar.displayName;
          }
        }
      }

      // Remove disconnected remote players cleanly
      remoteAvatars.forEach((avatar, uidKey) => {
        if (!seenRemoteUids.has(uidKey)) {
          disposeRemoteAvatar(avatar);
          remoteAvatars.delete(uidKey);
        }
      });

      // Interpolate & animate all live remote real players
      const remoteLerp = 1 - Math.exp(-16 * dt);
      remoteAvatars.forEach((avatar) => {
        if (avatar.recoil > 0) avatar.recoil = Math.max(0, avatar.recoil - dt * 6);
        if (avatar.flash > 0) avatar.flash = Math.max(0, avatar.flash - dt * 16);

        if (avatar.pos.distanceToSquared(avatar.targetPos) > 100) {
          avatar.pos.copy(avatar.targetPos);
        } else {
          avatar.pos.lerp(avatar.targetPos, remoteLerp);
        }
        const yawDiff = Math.atan2(
          Math.sin(avatar.targetYaw - avatar.yaw),
          Math.cos(avatar.targetYaw - avatar.yaw),
        );
        avatar.yaw += yawDiff * remoteLerp;

        const isSpectatedRealKiller = isDead && killerPlayerUid === avatar.uid;
        avatar.root.visible = !avatar.isDead && !isSpectatedRealKiller;
        avatar.root.position.copy(avatar.pos);
        avatar.root.rotation.y = avatar.yaw;

        if (!avatar.isDead) {
          const rSpeed =
            avatar.anim === 'run' ? 0.95 : avatar.anim === 'walk' ? 0.55 : avatar.anim === 'jump' ? 0.5 : 0;
          const rPose = composeCombatPose({
            time: elapsed,
            weapon: avatar.weapon,
            moveSpeedNorm: rSpeed,
            strafeNorm: 0,
            forwardNorm: rSpeed > 0 ? 1 : 0,
            isAirborne: avatar.anim === 'jump',
            velY: 0,
            isSliding: false,
            aimPitchDeg: THREE.MathUtils.radToDeg(avatar.pitch),
            isAiming: false,
            recoil: avatar.recoil,
            isReloading: false,
            reloadProgress: 0,
            meleeSwingProgress: 0,
            meleeComboIndex: 0,
            isHeavyMelee: false,
            abilityBurst: 0,
          });
          avatar.rig.applyPose(rPose.pose, rPose.rootOffsetY, dt, false, false, {
            pitchX: rPose.rootPitchX,
            yawY: rPose.rootYawY,
          });
          for (const [wid, model] of Object.entries(avatar.weapons)) {
            model.group.visible = wid === avatar.weapon;
            if (wid === avatar.weapon) {
              model.updateLive({
                time: elapsed,
                recoil: avatar.recoil,
                flash: avatar.flash,
                reloadProgress: 0,
                isReloading: false,
                meleeSwingProgress: 0,
                meleeComboIndex: 0,
                isHeavyMelee: false,
              });
            }
          }
        }
      });

      // -----------------------------------------------------------------------
      // 4v4 AI TEAMMATES & ENEMY BOTS SIMULATION
      // -----------------------------------------------------------------------
      for (const bot of bots) {
        if (bot.recoil > 0) bot.recoil = Math.max(0, bot.recoil - dt * 6);
        if (bot.flash > 0) bot.flash = Math.max(0, bot.flash - dt * 16);
        if (bot.hitFlash > 0) bot.hitFlash = Math.max(0, bot.hitFlash - dt);

        if (!bot.alive) {
          if (!winner) {
            bot.respawnTimer -= dt;
            if (bot.respawnTimer <= 0) {
              const spawns = bot.team === 'blue' ? world.blueSpawns : world.redSpawns;
              bot.pos.copy(spawns[Math.floor(Math.random() * spawns.length)]);
              bot.pos.x += (Math.random() - 0.5) * 3;
              bot.hp = 100;
              bot.alive = true;
              bot.root.visible = true;
              bot.fireCooldown = 0.65;
              drawTdmNameplate(bot.nameplate, bot.name, bot.team, 100);
            }
          }
          continue;
        }

        if (winner) continue;

        // Find nearest visible opposing target (enemy bots hunt Local Player + opposing bots + opposing real players)
        let bestTargetPos: THREE.Vector3 | null = null;
        let bestTargetBot: TdmBotUnit | null = null;
        let bestTargetIsPlayer = false;
        let bestDist = 52;
        let hasLos = false;

        _botEye.set(bot.pos.x, bot.pos.y + 1.55, bot.pos.z);

        // Candidate: Local Player (only if bot is on the opposing team and player is alive)
        if (bot.team !== localTeam && !isDead) {
          const d = bot.pos.distanceTo(playerPos);
          if (d < bestDist) {
            _targetEye.set(playerPos.x, playerPos.y + 1.45, playerPos.z);
            _toTarget.subVectors(_targetEye, _botEye).normalize();
            const wallD = world.raycastWorldDistance(_botEye, _toTarget, d);
            if (wallD >= d - 0.85) {
              bestDist = d;
              bestTargetPos = playerPos;
              bestTargetIsPlayer = true;
              bestTargetBot = null;
              hasLos = true;
            }
          }
        }

        // Candidate: Opposing team bots
        for (const other of bots) {
          if (!other.alive || other.team === bot.team) continue;
          const d = bot.pos.distanceTo(other.pos);
          if (d < bestDist) {
            _targetEye.set(other.pos.x, other.pos.y + 1.45, other.pos.z);
            _toTarget.subVectors(_targetEye, _botEye).normalize();
            const wallD = world.raycastWorldDistance(_botEye, _toTarget, d);
            if (wallD >= d - 0.85) {
              bestDist = d;
              bestTargetPos = other.pos;
              bestTargetBot = other;
              bestTargetIsPlayer = false;
              hasLos = true;
            }
          }
        }

        // Candidate: Opposing live real players (visual engagement so bots pressure real opponents)
        remoteAvatars.forEach((remote) => {
          if (remote.isDead || remote.team === bot.team) return;
          const d = bot.pos.distanceTo(remote.pos);
          if (d < bestDist) {
            _targetEye.set(remote.pos.x, remote.pos.y + 1.45, remote.pos.z);
            _toTarget.subVectors(_targetEye, _botEye).normalize();
            const wallD = world.raycastWorldDistance(_botEye, _toTarget, d);
            if (wallD >= d - 0.85) {
              bestDist = d;
              bestTargetPos = remote.pos;
              bestTargetBot = null;
              bestTargetIsPlayer = false;
              hasLos = true;
            }
          }
        });

        let botMoveSpeed = 0;
        let botStrafe = 0;
        let botFwd = 0;

        if (hasLos && bestTargetPos) {
          // Aim smoothly at enemy & strafe unpredictably in horror corridors
          const dx = bestTargetPos.x - bot.pos.x;
          const dz = bestTargetPos.z - bot.pos.z;
          const desiredYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(desiredYaw - bot.yaw), Math.cos(desiredYaw - bot.yaw));
          bot.yaw += diff * Math.min(1, dt * 8.5);

          bot.strafeTimer -= dt;
          if (bot.strafeTimer <= 0) {
            bot.strafeDir = -bot.strafeDir;
            bot.strafeTimer = 0.8 + Math.random() * 1.4;
          }

          const idealRange =
            bot.weapon === 'surgeBlaster'
              ? 22
              : bot.weapon === 'surgeShotgun'
                ? 7.5
                : bot.weapon === 'surgeSmg'
                  ? 10.5
                  : 13.5;
          const pushSign = bestDist > idealRange + 4 ? 1 : bestDist < idealRange - 4 ? -0.75 : 0;
          const strafeX = -Math.cos(bot.yaw) * bot.strafeDir;
          const strafeZ = Math.sin(bot.yaw) * bot.strafeDir;
          const fwdX = Math.sin(bot.yaw) * pushSign;
          const fwdZ = Math.cos(bot.yaw) * pushSign;
          const spd = bot.weapon === 'surgeSmg' ? 6.1 : 5.4;

          bot.pos.x += (strafeX * 0.78 + fwdX * 0.65) * spd * dt;
          bot.pos.z += (strafeZ * 0.78 + fwdZ * 0.65) * spd * dt;
          botMoveSpeed = 0.75;
          botStrafe = bot.strafeDir;
          botFwd = pushSign;

          // Shoot at enemy!
          bot.fireCooldown -= dt;
          if (bot.fireCooldown <= 0 && Math.abs(diff) < 0.34) {
            const isSniper = bot.weapon === 'surgeBlaster';
            const isShotgun = bot.weapon === 'surgeShotgun';
            const isSmg = bot.weapon === 'surgeSmg';
            bot.fireCooldown = isSniper
              ? 1.55 + Math.random() * 0.65
              : isShotgun
                ? 1.05 + Math.random() * 0.35
                : isSmg
                  ? 0.14 + Math.random() * 0.09
                  : 0.24 + Math.random() * 0.16;
            bot.recoil = isSniper || isShotgun ? 0.9 : 0.42;
            bot.flash = 1.0;

            bot.weaponModel.muzzleAnchor.getWorldPosition(_muzzlePos);
            _targetEye.set(bestTargetPos.x, bestTargetPos.y + 1.25, bestTargetPos.z);
            const missJitter = isSniper ? 0.45 : isShotgun ? 0.85 : 0.65;
            const hitChance = bestTargetIsPlayer
              ? isSniper
                ? 0.25
                : isShotgun
                  ? bestDist < 14
                    ? 0.36
                    : 0.14
                  : isSmg
                    ? 0.26
                    : 0.31
              : isSniper
                ? 0.4
                : 0.42;
            const didHit = Math.random() < hitChance;
            _beamEnd.copy(_targetEye);
            if (!didHit) {
              _beamEnd.x += (Math.random() - 0.5) * missJitter * 2.5;
              _beamEnd.y += (Math.random() - 0.5) * 1.1;
              _beamEnd.z += (Math.random() - 0.5) * missJitter * 2.5;
            }
            const beamCount = isShotgun ? 3 : 1;
            for (let bp = 0; bp < beamCount; bp++) {
              _sparkPos.copy(_beamEnd);
              if (bp > 0) {
                _sparkPos.x += (Math.random() - 0.5) * 1.2;
                _sparkPos.y += (Math.random() - 0.5) * 0.8;
                _sparkPos.z += (Math.random() - 0.5) * 1.2;
              }
              vfx.spawnBeam(
                _muzzlePos,
                _sparkPos,
                bot.team === 'red' ? 0xf87171 : 0x38bdf8,
                isSniper ? 0.042 : 0.022,
                isSniper ? 0.13 : 0.07,
              );
            }

            // Realistic 3D spatialized enemy/teammate gun sound!
            const { dist, pan } = computeSpatialShot(bot.pos);
            const isSpectatedKiller = isDead && killerBotId === bot.id;
            audio.playRemoteWeaponShot(bot.weapon, dist, pan, isSpectatedKiller);

            if (didHit) {
              const isHead = Math.random() < 0.18;
              const dmg = isSniper
                ? isHead
                  ? 72
                  : 46
                : isShotgun
                  ? bestDist < 12
                    ? isHead
                      ? 44
                      : 30
                    : 14
                  : isSmg
                    ? isHead
                      ? 16
                      : 9
                    : isHead
                      ? 22
                      : 13;
              vfx.spawnSparks(_beamEnd, 5, bot.team === 'red' ? 'crimson' : 'cyan', 6);
              if (bestTargetIsPlayer) {
                damageLocalPlayer(dmg, bot, isHead);
              } else if (bestTargetBot) {
                applyDamageToBot(
                  bestTargetBot,
                  dmg,
                  isHead,
                  bot.name,
                  bot.team,
                  ARENA_WEAPONS[bot.weapon].shortName,
                  false,
                );
              }
            }
          }
        } else {
          // Patrol across the 3 ruined hospital lanes toward center & opposing wing
          const node = world.patrolNodes[bot.patrolIndex % world.patrolNodes.length];
          const dx = node.x - bot.pos.x;
          const dz = node.z - bot.pos.z;
          const distToNode = Math.hypot(dx, dz);
          if (distToNode < 2.8) {
            bot.patrolIndex = Math.floor(Math.random() * world.patrolNodes.length);
          } else {
            const desiredYaw = Math.atan2(dx, dz);
            const diff = Math.atan2(Math.sin(desiredYaw - bot.yaw), Math.cos(desiredYaw - bot.yaw));
            bot.yaw += diff * Math.min(1, dt * 6.5);
            const spd = 6.4;
            bot.pos.x += (dx / distToNode) * spd * dt;
            bot.pos.z += (dz / distToNode) * spd * dt;
            botMoveSpeed = 0.85;
            botFwd = 1;
          }
        }

        world.resolveHorizontalCollision(bot.pos, 0.52, 2.0);
        bot.pos.y = world.getGroundHeightAt(bot.pos.x, bot.pos.z, bot.pos.y);

        // Hide the killer's mesh only during FPP killer POV killcam so camera isn't inside their head!
        const isSpectatedKiller = isDead && killerBotId === bot.id;
        bot.root.visible = !isSpectatedKiller;
        bot.root.position.copy(bot.pos);
        bot.root.rotation.y = bot.yaw;

        const botPose = composeCombatPose({
          time: elapsed + bot.patrolIndex * 0.7,
          weapon: bot.weapon,
          moveSpeedNorm: botMoveSpeed,
          strafeNorm: botStrafe,
          forwardNorm: botFwd,
          isAirborne: false,
          velY: 0,
          isSliding: false,
          aimPitchDeg: 0,
          isAiming: hasLos,
          recoil: bot.recoil,
          isReloading: false,
          reloadProgress: 0,
          meleeSwingProgress: 0,
          meleeComboIndex: 0,
          isHeavyMelee: false,
          abilityBurst: 0,
        });
        bot.rig.applyPose(botPose.pose, botPose.rootOffsetY, dt, false, false, {
          pitchX: botPose.rootPitchX,
          yawY: botPose.rootYawY,
        });
        bot.weaponModel.updateLive({
          time: elapsed,
          recoil: bot.recoil,
          flash: bot.flash,
          reloadProgress: 0,
          isReloading: false,
          meleeSwingProgress: 0,
          meleeComboIndex: 0,
          isHeavyMelee: false,
        });
      }

      // -----------------------------------------------------------------------
      // CAMERA (FPP KILLER POV KILLCAM / TPP OVER-SHOULDER / FPP VIEWMODEL)
      // -----------------------------------------------------------------------
      const spec = ARENA_WEAPONS[activeWeapon];
      const targetScope = !isDead && isAiming && spec.hasScope ? 1 : 0;
      scopeBlend = THREE.MathUtils.damp(scopeBlend, targetScope, 16, dt);

      const targetFov =
        isDead
          ? 74
          : THREE.MathUtils.lerp(
              perspective === 'fpp' ? 76 : 70,
              activeWeapon === 'surgeBlaster' && scopeZoomIndex === 1
                ? spec.secondaryScopeFov ?? 10
                : spec.adsFov,
              scopeBlend,
            );
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 15, dt);
        camera.updateProjectionMatrix();
      }

      if (isDead) {
        // Authentic FPP Killer POV Killcam (supports both real-player killers & bot killers!)
        const killerPlayer = killerPlayerUid ? remoteAvatars.get(killerPlayerUid) : undefined;
        const killerBot = !killerPlayer ? bots.find((b) => b.id === killerBotId && b.alive) : undefined;
        if (killerPlayer && !killerPlayer.isDead) {
          camera.position.set(killerPlayer.pos.x, killerPlayer.pos.y + 1.62, killerPlayer.pos.z);
          _killerFwd
            .set(
              Math.sin(killerPlayer.yaw) * Math.cos(killerPlayer.pitch),
              Math.sin(killerPlayer.pitch),
              Math.cos(killerPlayer.yaw) * Math.cos(killerPlayer.pitch),
            )
            .normalize();
          _lookPt.copy(camera.position).addScaledVector(_killerFwd, 18);
          camera.lookAt(_lookPt);
          fppRig.root.visible = true;
          fppRig.update({
            weapon: killerPlayer.weapon,
            visible: true,
            time: elapsed,
            delta: dt,
            moveSpeedNorm: killerPlayer.anim === 'idle' ? 0.1 : 0.65,
            aimBlend: 0.25,
            scopeBlend: 0,
            recoil: killerPlayer.recoil,
            flash: killerPlayer.flash,
            isReloading: false,
            reloadProgress: 0,
            isSliding: false,
            isAirborne: killerPlayer.anim === 'jump',
            equipProgress: 1,
            meleeSwingProgress: 0,
            meleeComboIndex: 0,
            isHeavyMelee: false,
          });
        } else if (killerBot) {
          camera.position.set(killerBot.pos.x, killerBot.pos.y + 1.62, killerBot.pos.z);
          _killerFwd.set(Math.sin(killerBot.yaw), -0.04, Math.cos(killerBot.yaw)).normalize();
          _lookPt.copy(camera.position).addScaledVector(_killerFwd, 18);
          camera.lookAt(_lookPt);
          fppRig.root.visible = true;
          fppRig.update({
            weapon: killerBot.weapon,
            visible: true,
            time: elapsed,
            delta: dt,
            moveSpeedNorm: 0.65,
            aimBlend: 0.25,
            scopeBlend: 0,
            recoil: killerBot.recoil,
            flash: killerBot.flash,
            isReloading: false,
            reloadProgress: 0,
            isSliding: false,
            isAirborne: false,
            equipProgress: 1,
            meleeSwingProgress: 0,
            meleeComboIndex: 0,
            isHeavyMelee: false,
          });
        } else {
          // Killer also died -> eerie high overview of broken hospital atrium
          camera.position.set(playerPos.x, playerPos.y + 4.8, playerPos.z - 5.5);
          camera.lookAt(playerPos.x, playerPos.y + 1.0, playerPos.z);
          fppRig.root.visible = false;
        }
      } else if (perspective === 'fpp' || (scopeBlend > 0.65 && activeWeapon === 'surgeBlaster')) {
        const eyeH = isSliding ? 1.02 : 1.62;
        _fppEye.set(playerPos.x, playerPos.y + eyeH, playerPos.z);
        camera.position.copy(_fppEye);
        _camFwd.set(
          Math.sin(camYaw) * Math.cos(camPitch),
          Math.sin(camPitch),
          Math.cos(camYaw) * Math.cos(camPitch),
        );
        _lookPt.copy(_fppEye).addScaledVector(_camFwd, 24);
        camera.lookAt(_lookPt);
        fppRig.root.visible = true;
        fppRig.update({
          weapon: activeWeapon,
          visible: true,
          time: elapsed,
          delta: dt,
          moveSpeedNorm,
          aimBlend: scopeBlend,
          scopeBlend,
          recoil,
          flash,
          isReloading,
          reloadProgress: isReloading ? Math.min(1, reloadTimer / reloadDuration) : 0,
          isSliding,
          isAirborne: !isGrounded,
          equipProgress: 1,
          meleeSwingProgress: meleeSwingTimer > 0 ? 1 - meleeSwingTimer / 0.28 : 0,
          meleeComboIndex: meleeCombo,
          isHeavyMelee: meleeCombo === 2,
        });
      } else {
        fppRig.root.visible = false;
        const pivotY = playerPos.y + (isSliding ? 1.1 : 1.56);
        const shoulderSide = THREE.MathUtils.lerp(0.62, 0.42, scopeBlend);
        const backDist = THREE.MathUtils.lerp(3.9, 2.05, scopeBlend);
        const rightX = -Math.cos(camYaw);
        const rightZ = Math.sin(camYaw);

        _tppPivot.set(
          playerPos.x + rightX * shoulderSide,
          pivotY,
          playerPos.z + rightZ * shoulderSide,
        );
        _camFwd.set(
          Math.sin(camYaw) * Math.cos(camPitch),
          Math.sin(camPitch),
          Math.cos(camYaw) * Math.cos(camPitch),
        );
        _tppDesired.copy(_tppPivot).addScaledVector(_camFwd, -backDist);
        _tppArmDir.subVectors(_tppDesired, _tppPivot).normalize();
        const wallClamp = world.raycastWorldDistance(_tppPivot, _tppArmDir, backDist);
        const safeDist = Math.max(0.45, Math.min(backDist, wallClamp - 0.35));
        camera.position.copy(_tppPivot).addScaledVector(_tppArmDir, safeDist);
        _lookPt.copy(_tppPivot).addScaledVector(_camFwd, 36);
        camera.lookAt(_lookPt);
      }

      // -----------------------------------------------------------------------
      // ARMORY TABLE ANIMATION, ENEMY LOOT DROPS & THROWN FRAG GRENADES
      // -----------------------------------------------------------------------
      for (let i = 0; i < armoryDisplays.length; i++) {
        const d = armoryDisplays[i];
        d.holder.position.y = d.baseY + Math.sin(elapsed * 2.2 + d.phase) * 0.065;
        d.holder.rotation.y = elapsed * 0.85 + d.phase;
      }

      // Animate & detect nearest Armory Table Slot or Enemy Drop Pickup
      let closestPickup: DeadTdmNearbyPickup | null = null;
      let closestDist = 2.75;

      if (!isDead && !winner) {
        for (let i = 0; i < world.armoryTableSlots.length; i++) {
          const slot = world.armoryTableSlots[i];
          const dx = playerPos.x - slot.pos.x;
          const dz = playerPos.z - slot.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < closestDist) {
            closestDist = d;
            closestPickup = {
              id: slot.id,
              label: slot.label,
              kind: 'table',
              weapon: slot.weapon,
            };
          }
        }
      }

      for (let i = lootDrops.length - 1; i >= 0; i--) {
        const drop = lootDrops[i];
        drop.age += dt;
        if (drop.age >= LOOT_DROP_LIFETIME) {
          removeLootDropAt(i);
          continue;
        }
        drop.spinTarget.rotation.y += dt * 1.9;
        drop.spinTarget.position.y = 0.56 + Math.sin(elapsed * 3.0 + i) * 0.1;
        drop.ringMat.opacity =
          drop.age > LOOT_DROP_LIFETIME - 3
            ? 0.25 + 0.5 * Math.abs(Math.sin(elapsed * 10))
            : 0.62 + 0.22 * Math.sin(elapsed * 4 + i);

        if (!isDead && !winner) {
          const d = Math.hypot(playerPos.x - drop.pos.x, playerPos.z - drop.pos.z);
          // Auto-collect grenade drops on walk-over!
          if (drop.kind === 'grenade' && d < 2.15 && grenades < MAX_GRENADES) {
            grenades = Math.min(MAX_GRENADES, grenades + 1);
            audio.playPickup();
            setToast(`+1 Frag Grenade (${grenades}/${MAX_GRENADES})`);
            removeLootDropAt(i);
            continue;
          }
          // Auto-refill ammo if walking over a dropped gun you already hold & need ammo for
          if (
            drop.kind === 'weapon' &&
            drop.weapon &&
            d < 2.0 &&
            (drop.weapon === primarySlotWeapon || drop.weapon === secondarySlotWeapon) &&
            ammoByWeapon[drop.weapon] < ARENA_WEAPONS[drop.weapon].magSize
          ) {
            ammoByWeapon[drop.weapon] = ARENA_WEAPONS[drop.weapon].magSize;
            audio.playPickup();
            setToast(`Ammo Refilled (${ARENA_WEAPONS[drop.weapon].shortName})`);
            removeLootDropAt(i);
            continue;
          }
          if (d < closestDist) {
            closestDist = d;
            closestPickup = {
              id: drop.id,
              label: drop.label,
              kind: drop.kind === 'grenade' ? 'grenade' : 'drop',
              weapon: drop.weapon,
            };
          }
        }
      }
      if (nearbyPickup?.id !== closestPickup?.id) {
        nearbyPickup = closestPickup;
        hudDirty = true;
      }

      // Thrown Frag Grenade ballistic physics, wall/floor bounces & BOOM detonation!
      for (let i = activeGrenades.length - 1; i >= 0; i--) {
        const g = activeGrenades[i];
        g.age += dt;
        g.fuseLeft -= dt;
        if (g.bounceCooldown > 0) g.bounceCooldown -= dt;

        // Gravity & integration
        g.vel.y -= 21.5 * dt;
        const prevX = g.pos.x;
        const prevZ = g.pos.z;
        g.pos.x += g.vel.x * dt;
        g.pos.y += g.vel.y * dt;
        g.pos.z += g.vel.z * dt;

        // Wall collision bounce
        const beforeX = g.pos.x;
        const beforeZ = g.pos.z;
        world.resolveHorizontalCollision(g.pos, 0.2, 0.4);
        const pushX = g.pos.x - beforeX;
        const pushZ = g.pos.z - beforeZ;
        if (Math.abs(pushX) > 0.004 || Math.abs(pushZ) > 0.004) {
          if (Math.abs(pushX) > 0.004) g.vel.x = -g.vel.x * 0.5;
          if (Math.abs(pushZ) > 0.004) g.vel.z = -g.vel.z * 0.5;
          if (g.bounceCooldown <= 0) {
            audio.playGrenadeBounce(Math.min(1, g.vel.length() / 12));
            g.bounceCooldown = 0.14;
          }
        }

        // Floor bounce
        const groundY = world.getGroundHeightAt(g.pos.x, g.pos.z, g.pos.y) + 0.16;
        if (g.pos.y <= groundY) {
          g.pos.y = groundY;
          if (Math.abs(g.vel.y) > 1.4) {
            if (g.bounceCooldown <= 0) {
              audio.playGrenadeBounce(Math.min(1, Math.abs(g.vel.y) / 10));
              g.bounceCooldown = 0.14;
            }
            g.vel.y = -g.vel.y * 0.42;
            g.vel.x *= 0.72;
            g.vel.z *= 0.72;
          } else {
            g.vel.y = 0;
            g.vel.x *= 0.85;
            g.vel.z *= 0.85;
          }
        }

        // Tumble spin & blinking red fuse LED (accelerates right before BOOM!)
        const horizSpd = Math.hypot(g.pos.x - prevX, g.pos.z - prevZ) / Math.max(dt, 0.001);
        g.model.group.position.copy(g.pos);
        g.model.group.rotation.x += (horizSpd * 0.9 + 2.5) * dt;
        g.model.group.rotation.z += 3.2 * dt;
        const blinkFreq = g.fuseLeft < 0.5 ? 28 : 11;
        const blinkOn = Math.sin(g.age * blinkFreq) > 0;
        g.model.blinkMat.color.setHex(blinkOn ? 0xff2222 : 0x450a0a);

        // Proximity impact detonation if it hits right near a live enemy (bot or real player) after 0.25s!
        let proximityHit = false;
        if (g.age > 0.25) {
          for (const b of bots) {
            if (!b.alive || b.team !== enemyTeam) continue;
            const dx = b.pos.x - g.pos.x;
            const dy = b.pos.y + 0.9 - g.pos.y;
            const dz = b.pos.z - g.pos.z;
            if (dx * dx + dy * dy + dz * dz < 1.35 * 1.35) {
              proximityHit = true;
              break;
            }
          }
          if (!proximityHit) {
            remoteAvatars.forEach((r) => {
              if (proximityHit || r.isDead || r.team !== enemyTeam) return;
              const dx = r.pos.x - g.pos.x;
              const dy = r.pos.y + 0.9 - g.pos.y;
              const dz = r.pos.z - g.pos.z;
              if (dx * dx + dy * dy + dz * dz < 1.45 * 1.45) {
                proximityHit = true;
              }
            });
          }
        }

        if (g.fuseLeft <= 0 || proximityHit) {
          const boomPos = g.pos.clone();
          scene.remove(g.model.group);
          g.model.dispose();
          activeGrenades.splice(i, 1);
          detonateGrenade(boomPos);
        }
      }

      // Animate active fiery 3D explosions
      for (let i = activeExplosions.length - 1; i >= 0; i--) {
        const fx = activeExplosions[i];
        fx.age += dt;
        const t = Math.min(1, fx.age / fx.duration);
        if (t >= 1) {
          scene.remove(fx.group);
          fx.outerMat.dispose();
          fx.coreMat.dispose();
          activeExplosions.splice(i, 1);
          continue;
        }
        const easeOut = 1 - Math.pow(1 - t, 3);
        fx.outerMesh.scale.setScalar(0.8 + easeOut * 5.2);
        fx.coreMesh.scale.setScalar(0.45 + easeOut * 3.1);
        fx.outerMat.opacity = (1 - t) * 0.88;
        fx.coreMat.opacity = Math.max(0, 1 - t * 1.55);
        if (fx.light) {
          fx.light.intensity = (1 - t) * (1 - t) * 75;
        }
      }

      // Apply brief camera blast shake from nearby explosions
      if (explosionShake > 0.005) {
        camera.position.x += (Math.random() - 0.5) * explosionShake * 0.45;
        camera.position.y += (Math.random() - 0.5) * explosionShake * 0.45;
      }

      vfx.update(dt);
      renderer.render(scene, camera);

      if (!readyFired) {
        readyFired = true;
        propsRef.current.onReady?.();
      }

      // Emit throttled HUD snapshot (8Hz on mobile touch, 13Hz desktop, immediate on shots/kills/damage)
      const hudEmitInterval = isMobileTouch ? 0.125 : 0.075;
      hudEmitAccum += dt;
      if (hudDirty || hudEmitAccum >= hudEmitInterval) {
        hudEmitAccum = 0;
        hudDirty = false;
        propsRef.current.onHudUpdate({
          localTeam,
          realPlayerCount: propsRef.current.blueRealCount + propsRef.current.redRealCount,
          blueRealCount: propsRef.current.blueRealCount,
          redRealCount: propsRef.current.redRealCount,
          blueScore,
          redScore,
          targetKills: DEAD_TDM_TARGET_KILLS,
          winner,
          matchElapsedSec,
          hp: Math.round(playerHp),
          maxHp: 100,
          stamina: Math.round(stamina),
          kills,
          deaths,
          headshots,
          streak,
          bestStreak,
          weapon: activeWeapon,
          primarySlotWeapon,
          secondarySlotWeapon,
          ammo: ammoByWeapon[activeWeapon],
          maxAmmo: ARENA_WEAPONS[activeWeapon].magSize,
          isReloading,
          reloadProgress: isReloading ? Math.min(1, reloadTimer / reloadDuration) : 0,
          grenades,
          maxGrenades: MAX_GRENADES,
          grenadeCooldown,
          nearbyPickup,
          pickupToast,
          perspective,
          isAiming,
          scopeBlend,
          scopeZoomIndex,
          isSliding,
          spreadPx: isAiming ? 6 : Math.round(10 + moveSpeedNorm * 10 + recoil * 14),
          abilityCooldown,
          abilityMaxCooldown: ABILITY_MAX_COOLDOWN,
          hitMarker,
          damageFlash,
          pointerLocked,
          isDead,
          respawnTimer: Math.max(0, respawnTimer),
          respawnDuration: RESPAWN_DELAY,
          killerName,
          killerWeapon,
          killerWasHeadshot,
          killFeed,
        });
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      propsRef.current.registerIncomingHitHandler(null);
      propsRef.current.registerRemoteKillHandler(null);
      propsRef.current.commandRef.current = null;
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('fullscreenchange', onResize);
      document.removeEventListener('webkitfullscreenchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      resetMobileInput();
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('touchend', onTouchEnd);
      renderer.domElement.removeEventListener('touchcancel', onTouchEnd);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }

      audio.dispose();
      vfx.dispose();
      world.dispose();
      fppRig.dispose();
      Object.values(tppWeapons).forEach((w) => w.dispose());
      armoryDisplays.forEach((d) => d.dispose());
      while (lootDrops.length > 0) removeLootDropAt(0);
      while (activeGrenades.length > 0) {
        const g = activeGrenades.pop()!;
        scene.remove(g.model.group);
        g.model.dispose();
      }
      while (activeExplosions.length > 0) {
        const fx = activeExplosions.pop()!;
        scene.remove(fx.group);
        fx.outerMat.dispose();
        fx.coreMat.dispose();
      }
      sharedExplosionGeo.dispose();
      sharedDropRingGeo.dispose();
      playerRig.dispose();
      ringGeo.dispose();
      blueRingMat.dispose();
      redRingMat.dispose();
      bots.forEach((b) => {
        b.weaponModel.dispose();
        b.rig.dispose();
        b.nameplate.texture.dispose();
        (b.nameplate.sprite.material as THREE.SpriteMaterial).dispose();
      });
      remoteAvatars.forEach((avatar) => disposeRemoteAvatar(avatar));
      remoteAvatars.clear();
      renderer.dispose();
    };
  }, [
    props.localTeam,
    props.isMultiplayerMatch,
    props.blueRealCount,
    props.redRealCount,
    props.bodyType,
    props.skinColor,
    props.hairStyle,
    props.hairColor,
    props.faceExpression,
    props.shirtSrc,
    props.pantsSrc,
    props.graphics.preset,
    props.graphics.shadows,
  ]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#05080a] touch-none"
    />
  );
}
