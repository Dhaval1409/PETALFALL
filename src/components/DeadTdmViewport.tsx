import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import type {
  ArenaWeaponId,
  CameraPerspective,
  DeadTdmCommandBridge,
  DeadTdmHudSnapshot,
  DeadTdmKillEntry,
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
  FirstPersonWeaponRig,
  type ArenaWeaponModelHandle,
} from '../three/arenaWeapons';
import { composeCombatPose } from '../three/arenaCombatPose';
import { ArenaVfxManager } from '../three/arenaVfxAndBots';
import { CombatAudioEngine } from '../three/combatAudio';
import { buildDeadHospitalWorld } from '../three/deadHospitalWorld';
import { DEFAULT_OUTFITS } from '../three/robloxClothing';
import { computeEffectivePixelRatio, type GraphicsSettings } from '../types/graphics';

export const DEAD_TDM_TARGET_KILLS = 40;
const AVATAR_SCALE = 0.38;
const RESPAWN_DELAY = 3.4;
const BOT_RESPAWN_DELAY = 3.1;
const SLIDE_DURATION = 1.05;
const ABILITY_MAX_COOLDOWN = 5.0;

export interface DeadTdmViewportProps {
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

interface TdmBotUnit {
  id: string;
  name: string;
  team: DeadTdmTeam;
  weapon: 'surgeGun' | 'surgeBlaster';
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
  weapon: 'surgeGun' | 'surgeBlaster';
  hair: HairStyle;
  hairColor: string;
  skin: string;
  outfitIdx: number;
}

const BOT_ROSTER: BotRosterSpec[] = [
  // 3 Blue Phantom AI Teammates (with Local Player = 4v4!)
  { id: 'blue-1', name: 'Warden-07', team: 'blue', weapon: 'surgeGun', hair: 'messyAnime', hairColor: '#0ea5e9', skin: '#f2d3bc', outfitIdx: 0 },
  { id: 'blue-2', name: 'Ghost-Med', team: 'blue', weapon: 'surgeBlaster', hair: 'longWavy', hairColor: '#e2e8f0', skin: '#e8c4ab', outfitIdx: 2 },
  { id: 'blue-3', name: 'Valkyrie-X', team: 'blue', weapon: 'surgeGun', hair: 'twinTails', hairColor: '#38bdf8', skin: '#d7a98a', outfitIdx: 1 },
  // 4 Red Crimson AI Enemies
  { id: 'red-1', name: 'Reaper-404', team: 'red', weapon: 'surgeGun', hair: 'spiky', hairColor: '#991b1b', skin: '#e2c5b5', outfitIdx: 3 },
  { id: 'red-2', name: 'Butcher-09', team: 'red', weapon: 'surgeBlaster', hair: 'spiky', hairColor: '#1f2937', skin: '#cfa68d', outfitIdx: 4 },
  { id: 'red-3', name: 'Hollow-66', team: 'red', weapon: 'surgeGun', hair: 'messyAnime', hairColor: '#dc2626', skin: '#e7d2c4', outfitIdx: 5 },
  { id: 'red-4', name: 'Morgue-13', team: 'red', weapon: 'surgeGun', hair: 'longWavy', hairColor: '#450a0a', skin: '#d8b4a0', outfitIdx: 6 },
];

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
    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobileTouch && graphics.preset !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(computeEffectivePixelRatio(graphics.resolutionScale, false));
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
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
      isMobileOrLow ? 2 : 8,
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

    const bots: TdmBotUnit[] = BOT_ROSTER.map((spec, idx) => {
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
    // MATCH & PLAYER COMBAT STATE
    // =========================================================================
    let blueScore = 0;
    let redScore = 0;
    let winner: DeadTdmTeam | null = null;
    let matchElapsedSec = 0;

    const playerPos = world.blueSpawns[1].clone();
    const playerVel = new THREE.Vector3();
    let camYaw = 0; // Looking south (+Z) toward center atrium & Red Morgue
    let camPitch = -0.05;
    let targetCamYaw = 0;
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
    let killerName: string | null = null;
    let killerWeapon: string | null = null;
    let killerWasHeadshot = false;

    let activeWeapon: ArenaWeaponId = 'surgeGun';
    const ammoByWeapon: Record<ArenaWeaponId, number> = {
      surgeGun: ARENA_WEAPONS.surgeGun.magSize,
      surgeBlaster: ARENA_WEAPONS.surgeBlaster.magSize,
      scissors: 0,
    };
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

    const respawnPlayer = () => {
      const sp = world.blueSpawns[Math.floor(Math.random() * world.blueSpawns.length)];
      playerPos.copy(sp);
      playerVel.set(0, 0, 0);
      camYaw = 0;
      camPitch = -0.05;
      targetCamYaw = 0;
      targetCamPitch = -0.05;
      playerHp = 100;
      hudDirty = true;
      stamina = 100;
      isDead = false;
      respawnTimer = 0;
      killerBotId = null;
      killerName = null;
      killerWeapon = null;
      killerWasHeadshot = false;
      isReloading = false;
      ammoByWeapon.surgeGun = ARENA_WEAPONS.surgeGun.magSize;
      ammoByWeapon.surgeBlaster = ARENA_WEAPONS.surgeBlaster.magSize;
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
      _slideDir.set(Math.sin(camYaw), 0, Math.cos(camYaw)).normalize();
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
      // Damage & knockback nearby Red enemies within 8.5m
      for (const b of bots) {
        if (!b.alive || b.team !== 'red') continue;
        const dist = b.pos.distanceTo(playerPos);
        if (dist <= 8.5) {
          applyDamageToBot(b, 55, false, propsRef.current.playerName || 'Phantom', 'blue', 'Surge Nova', true);
        }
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
        awardTeamKill(attackerTeam);
        pushKillFeed(attackerName, attackerTeam, bot.name, bot.team, weaponLabel, isHeadshot);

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
        killerBotId = attacker.id;
        killerName = attacker.name;
        killerWeapon = ARENA_WEAPONS[attacker.weapon].shortName;
        killerWasHeadshot = isHeadshot;
        awardTeamKill('red');
        pushKillFeed(
          attacker.name,
          'red',
          propsRef.current.playerName || 'You',
          'blue',
          ARENA_WEAPONS[attacker.weapon].shortName,
          isHeadshot,
        );
      }
    };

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
        audio.playScissorsSnip(meleeCombo === 2);
        camera.getWorldDirection(_camFwd);
        for (const b of bots) {
          if (!b.alive || b.team !== 'red') continue;
          const dist = b.pos.distanceTo(playerPos);
          if (dist <= spec.range + 0.7) {
            _toTarget.subVectors(b.pos, playerPos).normalize();
            if (_toTarget.dot(_camFwd) > 0.35) {
              applyDamageToBot(
                b,
                spec.damage,
                false,
                propsRef.current.playerName || 'You',
                'blue',
                spec.shortName,
                true,
              );
            }
          }
        }
        return;
      }

      if (ammoByWeapon[activeWeapon] <= 0) {
        startReload();
        return;
      }

      ammoByWeapon[activeWeapon] -= 1;
      fireCooldown = spec.fireInterval;
      recoil = activeWeapon === 'surgeBlaster' ? 1.0 : 0.45;
      flash = 1.0;

      if (activeWeapon === 'surgeBlaster') {
        audio.playSurgeBlasterShot();
      } else {
        audio.playSurgeGunShot();
      }

      // Camera raycast from screen center
      camera.getWorldPosition(_rayOrigin);
      camera.getWorldDirection(_rayDir).normalize();
      const spreadRad = isAiming ? 0.002 : activeWeapon === 'surgeBlaster' ? 0.018 : 0.014;
      _shotDir.copy(_rayDir);
      _shotDir.x += (Math.random() - 0.5) * spreadRad;
      _shotDir.y += (Math.random() - 0.5) * spreadRad;
      _shotDir.z += (Math.random() - 0.5) * spreadRad;
      _shotDir.normalize();

      const worldHitDist = world.raycastWorldDistance(_rayOrigin, _shotDir, spec.range);
      let bestDist = worldHitDist;
      let hitBot: TdmBotUnit | null = null;
      let isHeadshot = false;

      for (const b of bots) {
        if (!b.alive || b.team !== 'red') continue;
        // Head hitbox sphere
        _targetEye.set(b.pos.x, b.pos.y + 1.66, b.pos.z);
        const tHead = rayIntersectsSphere(_rayOrigin, _shotDir, _targetEye, 0.34);
        if (tHead !== null && tHead < bestDist) {
          bestDist = tHead;
          hitBot = b;
          isHeadshot = true;
        }
        // Torso hitbox sphere
        _targetEye.set(b.pos.x, b.pos.y + 1.02, b.pos.z);
        const tBody = rayIntersectsSphere(_rayOrigin, _shotDir, _targetEye, 0.52);
        if (tBody !== null && tBody < bestDist) {
          bestDist = tBody;
          hitBot = b;
          isHeadshot = false;
        }
      }

      _beamEnd.copy(_rayOrigin).addScaledVector(_shotDir, bestDist);
      if (perspective === 'fpp') {
        fppRig.getActiveMuzzleWorldPos(activeWeapon, _muzzlePos);
      } else {
        tppWeapons[activeWeapon].muzzleAnchor.getWorldPosition(_muzzlePos);
      }
      vfx.spawnBeam(
        _muzzlePos,
        _beamEnd,
        activeWeapon === 'surgeBlaster' ? 0xfacc15 : 0x38bdf8,
        activeWeapon === 'surgeBlaster' ? 0.048 : 0.024,
        activeWeapon === 'surgeBlaster' ? 0.14 : 0.075,
      );
      vfx.spawnSparks(_beamEnd, hitBot ? 8 : 4, hitBot ? 'crimson' : 'gold', 7);
      hudDirty = true;

      if (hitBot) {
        const dmg = Math.round(spec.damage * (isHeadshot ? spec.headMultiplier : 1));
        applyDamageToBot(
          hitBot,
          dmg,
          isHeadshot,
          propsRef.current.playerName || 'You',
          'blue',
          spec.shortName,
          true,
        );
      }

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

    const onMouseMove = (e: MouseEvent) => {
      if (!pointerLocked || winner) return;
      const sens = isAiming ? (scopeZoomIndex === 1 ? 0.00085 : 0.00145) : 0.00235;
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
      const order: ArenaWeaponId[] = ['surgeGun', 'surgeBlaster', 'scissors'];
      const cur = order.indexOf(activeWeapon);
      const next = order[(cur + (e.deltaY > 0 ? 1 : order.length - 1)) % order.length];
      selectWeapon(next);
    };

    // Touch drag-to-look on canvas for mobile players
    let touchLookId: number | null = null;
    let lastTouchX = 0;
    let lastTouchY = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.target !== renderer.domElement) return;
      ensureHorrorAudioStarted();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (touchLookId === null && t.clientX > window.innerWidth * 0.32) {
          touchLookId = t.identifier;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
        }
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchLookId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchLookId) {
          const dx = t.clientX - lastTouchX;
          const dy = t.clientY - lastTouchY;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
          const sens = isAiming ? 0.003 : 0.0052;
          targetCamYaw -= dx * sens;
          targetCamPitch = Math.max(-1.2, Math.min(1.2, targetCamPitch - dy * sens));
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
        selectWeapon('surgeGun');
      } else if (code === 'Digit2') {
        selectWeapon('surgeBlaster');
      } else if (code === 'Digit3') {
        selectWeapon('scissors');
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

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = Math.max(1, mount.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });
    renderer.domElement.addEventListener('touchend', onTouchEnd, { passive: true });
    renderer.domElement.addEventListener('touchcancel', onTouchEnd, { passive: true });

    // Expose command bridge to DeadTdmHud & MobileControls
    propsRef.current.commandRef.current = {
      selectWeapon,
      cycleWeapon: () => {
        const order: ArenaWeaponId[] = ['surgeGun', 'surgeBlaster', 'scissors'];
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
      resetMatch,
      requestPointerLock,
    };

    // =========================================================================
    // MAIN 60FPS HORROR TDM SIMULATION & RENDER LOOP
    // =========================================================================
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let hudEmitAccum = 0;
    let readyFired = false;

    const tick = (nowMs: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
      lastTime = nowMs;
      elapsed += dt;
      if (!winner) matchElapsedSec += dt;

      audio.setMuted(propsRef.current.audioMuted);

      // Update flickering hospital lights, red beacons & periodic storm lightning
      world.update(dt, elapsed, () => {
        audio.playDistantThunder();
      });

      // Timers & cooldowns
      if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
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

      // Ultra-smooth frame-rate-independent camera look damping (eliminates mouse/touch micro-stutter)
      const camAlpha = 1 - Math.exp(-36 * dt);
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
        const fwdInput = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const rightInput = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const sprinting = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && fwdInput > 0 && !isAiming && stamina > 5;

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
          if (_moveWish.lengthSq() > 0.001) {
            _moveWish.normalize();
            const baseSpeed = isAiming ? 5.2 : sprinting ? 10.8 : 8.0;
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

        // Find nearest visible opposing target (Blue bots hunt Red bots; Red bots hunt Player + Blue bots)
        let bestTargetPos: THREE.Vector3 | null = null;
        let bestTargetBot: TdmBotUnit | null = null;
        let bestTargetIsPlayer = false;
        let bestDist = 52;
        let hasLos = false;

        _botEye.set(bot.pos.x, bot.pos.y + 1.55, bot.pos.z);

        // Candidate: Local Player (only if bot is Red team and player is alive)
        if (bot.team === 'red' && !isDead) {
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

          const idealRange = bot.weapon === 'surgeBlaster' ? 22 : 13;
          const pushSign = bestDist > idealRange + 4 ? 1 : bestDist < idealRange - 4 ? -0.75 : 0;
          const strafeX = -Math.cos(bot.yaw) * bot.strafeDir;
          const strafeZ = Math.sin(bot.yaw) * bot.strafeDir;
          const fwdX = Math.sin(bot.yaw) * pushSign;
          const fwdZ = Math.cos(bot.yaw) * pushSign;
          const spd = 5.4;

          bot.pos.x += (strafeX * 0.78 + fwdX * 0.65) * spd * dt;
          bot.pos.z += (strafeZ * 0.78 + fwdZ * 0.65) * spd * dt;
          botMoveSpeed = 0.75;
          botStrafe = bot.strafeDir;
          botFwd = pushSign;

          // Shoot at enemy!
          bot.fireCooldown -= dt;
          if (bot.fireCooldown <= 0 && Math.abs(diff) < 0.34) {
            const isSniper = bot.weapon === 'surgeBlaster';
            bot.fireCooldown = isSniper
              ? 1.55 + Math.random() * 0.65
              : 0.24 + Math.random() * 0.16;
            bot.recoil = isSniper ? 0.9 : 0.42;
            bot.flash = 1.0;

            bot.weaponModel.muzzleAnchor.getWorldPosition(_muzzlePos);
            _targetEye.set(bestTargetPos.x, bestTargetPos.y + 1.25, bestTargetPos.z);
            const missJitter = isSniper ? 0.45 : 0.65;
            const hitChance = bestTargetIsPlayer
              ? isSniper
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
            vfx.spawnBeam(
              _muzzlePos,
              _beamEnd,
              bot.team === 'red' ? 0xf87171 : 0x38bdf8,
              isSniper ? 0.042 : 0.022,
              isSniper ? 0.13 : 0.07,
            );

            // Realistic 3D spatialized enemy/teammate gun sound!
            const { dist, pan } = computeSpatialShot(bot.pos);
            const isSpectatedKiller = isDead && killerBotId === bot.id;
            audio.playRemoteWeaponShot(bot.weapon, dist, pan, isSpectatedKiller);

            if (didHit) {
              const isHead = Math.random() < 0.18;
              const dmg = isSniper ? (isHead ? 72 : 46) : isHead ? 22 : 13;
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
        // Authentic FPP Killer POV Killcam!
        const killer = bots.find((b) => b.id === killerBotId && b.alive);
        if (killer) {
          camera.position.set(killer.pos.x, killer.pos.y + 1.62, killer.pos.z);
          _killerFwd.set(Math.sin(killer.yaw), -0.04, Math.cos(killer.yaw)).normalize();
          _lookPt.copy(camera.position).addScaledVector(_killerFwd, 18);
          camera.lookAt(_lookPt);
          fppRig.root.visible = true;
          fppRig.update({
            weapon: killer.weapon,
            visible: true,
            time: elapsed,
            delta: dt,
            moveSpeedNorm: 0.65,
            aimBlend: 0.25,
            scopeBlend: 0,
            recoil: killer.recoil,
            flash: killer.flash,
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

      vfx.update(dt);
      renderer.render(scene, camera);

      if (!readyFired) {
        readyFired = true;
        propsRef.current.onReady?.();
      }

      // Emit throttled HUD snapshot (~10Hz steady-state, immediate on shots/kills/damage)
      hudEmitAccum += dt;
      if (hudDirty || hudEmitAccum >= 0.095) {
        hudEmitAccum = 0;
        hudDirty = false;
        propsRef.current.onHudUpdate({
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
          ammo: ammoByWeapon[activeWeapon],
          maxAmmo: ARENA_WEAPONS[activeWeapon].magSize,
          isReloading,
          reloadProgress: isReloading ? Math.min(1, reloadTimer / reloadDuration) : 0,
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
      propsRef.current.commandRef.current = null;
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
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
      renderer.dispose();
    };
  }, [
    props.bodyType,
    props.skinColor,
    props.hairStyle,
    props.hairColor,
    props.faceExpression,
    props.shirtSrc,
    props.pantsSrc,
    props.graphics,
  ]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#05080a] touch-none"
    />
  );
}
