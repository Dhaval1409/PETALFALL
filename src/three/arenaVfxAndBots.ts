import * as THREE from 'three';
import type { ArenaWeaponId, BotBehaviorMode } from '../types/arena';
import type { HairStyle, FaceExpression } from '../types/rig';
import { RobloxCharacterRig } from './robloxRig';
import { DEFAULT_OUTFITS } from './robloxClothing';
import { createArenaWeaponModel, type ArenaWeaponModelHandle } from './arenaWeapons';
import { composeCombatPose } from './arenaCombatPose';
import { HOSPITAL_PVP_BOUNDS } from './sakuraTextures';

export interface ArenaWorldLike {
  botSpawnPoints: THREE.Vector3[];
  getGroundHeightAt: (x: number, z: number, currentY?: number) => number;
  resolveHorizontalCollision: (pos: THREE.Vector3, radius: number, entityHeight?: number) => void;
  raycastWorldDistance: (origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number) => number;
  isInHospitalPvpZone: (x: number, z: number) => boolean;
}

// ============================================================================
// 1. 3D COMBAT VFX MANAGER (Plasma Tracers, Rail Beams, Sparks, Slide Sparks, Surge Nova)
// ============================================================================

interface TracerItem {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface SparkItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ShockwaveItem {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

const _upAxis = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();

export class ArenaVfxManager {
  public readonly group = new THREE.Group();
  private readonly tracers: TracerItem[] = [];
  private readonly sparks: SparkItem[] = [];
  private readonly shockwaves: ShockwaveItem[] = [];

  private readonly unitBeamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  private readonly sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
  private readonly ringGeo = new THREE.TorusGeometry(1.0, 0.07, 10, 36);
  private readonly sparkMatCyan = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private readonly sparkMatGold = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private readonly sparkMatCrimson = new THREE.MeshBasicMaterial({
    color: 0xf87171,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  constructor() {
    this.group.name = 'ArenaCombatVFX';
    this.ringGeo.rotateX(Math.PI / 2);
  }

  public spawnBeam(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    radius: number,
    duration: number,
  ) {
    _tmpDir.subVectors(end, start);
    const length = _tmpDir.length();
    if (length < 0.05) return;
    _tmpDir.divideScalar(length);
    _tmpMid.addVectors(start, end).multiplyScalar(0.5);

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.unitBeamGeo, mat);
    mesh.position.copy(_tmpMid);
    mesh.quaternion.setFromUnitVectors(_upAxis, _tmpDir);
    mesh.scale.set(radius, length, radius);
    this.group.add(mesh);

    this.tracers.push({ mesh, mat, life: 0, maxLife: duration });
  }

  public spawnSparks(
    origin: THREE.Vector3,
    count: number,
    palette: 'cyan' | 'gold' | 'crimson' = 'cyan',
    speed = 9,
  ) {
    const mat =
      palette === 'gold'
        ? this.sparkMatGold
        : palette === 'crimson'
          ? this.sparkMatCrimson
          : this.sparkMatCyan;

    for (let i = 0; i < count; i++) {
      if (this.sparks.length > 90) break;
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const elev = 0.25 + Math.random() * 0.9;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new THREE.Vector3(Math.cos(a) * spd, elev * spd * 0.75, Math.sin(a) * spd);
      this.group.add(mesh);
      this.sparks.push({ mesh, vel, life: 0, maxLife: 0.22 + Math.random() * 0.24 });
    }
  }

  public spawnShockwave(origin: THREE.Vector3, colorHex: number, maxScale: number, duration = 0.45) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(origin);
    mesh.scale.setScalar(0.3);
    this.group.add(mesh);
    this.shockwaves.push({ mesh, mat, life: 0, maxLife: duration, maxScale });
  }

  public update(dt: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life += dt;
      if (tr.life >= tr.maxLife) {
        this.group.remove(tr.mesh);
        tr.mat.dispose();
        this.tracers.splice(i, 1);
      } else {
        const u = tr.life / tr.maxLife;
        tr.mat.opacity = (1 - u) * 0.95;
        tr.mesh.scale.x *= 1 - dt * 4.5;
        tr.mesh.scale.z *= 1 - dt * 4.5;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.group.remove(sp.mesh);
        this.sparks.splice(i, 1);
      } else {
        const u = sp.life / sp.maxLife;
        sp.vel.y -= 24 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.scale.setScalar(Math.max(0.01, (1 - u) * 1.15));
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.group.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const u = sw.life / sw.maxLife;
        const ease = 1 - Math.pow(1 - u, 3);
        sw.mesh.scale.setScalar(0.35 + ease * sw.maxScale);
        sw.mat.opacity = (1 - u) * 0.88;
      }
    }
  }

  public dispose() {
    for (const tr of this.tracers) {
      this.group.remove(tr.mesh);
      tr.mat.dispose();
    }
    this.tracers.length = 0;
    for (const sp of this.sparks) this.group.remove(sp.mesh);
    this.sparks.length = 0;
    for (const sw of this.shockwaves) {
      this.group.remove(sw.mesh);
      sw.mat.dispose();
    }
    this.shockwaves.length = 0;

    this.unitBeamGeo.dispose();
    this.sparkGeo.dispose();
    this.ringGeo.dispose();
    this.sparkMatCyan.dispose();
    this.sparkMatGold.dispose();
    this.sparkMatCrimson.dispose();
  }
}

// ============================================================================
// 2. SMART PVP ENEMY BOT MANAGER (Full R15 Rigs + Health Bars + Combat AI)
// ============================================================================

const BOT_CALLSIGNS = [
  'VORTEX-01',
  'KINETIC-X',
  'NOVA-9',
  'CIPHER-7',
  'BLITZ-4',
  'STRIKER-Z',
  'PHANTOM-2',
  'APEX-8',
];

const BOT_HAIR_POOL: HairStyle[] = ['spiky', 'swept', 'messyAnime', 'fade', 'long'];
const BOT_FACE_POOL: FaceExpression[] = ['determined', 'cool', 'smirk', 'classic'];
const BOT_SKIN_POOL = ['#f2c9a0', '#ece9e6', '#d89b6a', '#fde0c6', '#9e6240'];

interface BotNameplate {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  mat: THREE.SpriteMaterial;
  lastHp: number;
}

function createBotNameplate(name: string, maxHp: number): BotNameplate {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.78, 1);
  sprite.position.set(0, 5.75, 0);

  const np: BotNameplate = { sprite, canvas, ctx, tex, mat, lastHp: -1 };
  drawBotNameplate(np, name, maxHp, maxHp);
  return np;
}

function drawBotNameplate(np: BotNameplate, name: string, hp: number, maxHp: number) {
  const clamped = Math.max(0, Math.round(hp));
  if (clamped === np.lastHp) return;
  np.lastHp = clamped;

  const { ctx, canvas } = np;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Dark backing bar
  ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
  ctx.beginPath();
  ctx.roundRect(14, 6, 228, 56, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bot callsign & HP text
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(name, 26, 28);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`${clamped}`, 230, 28);

  // Health bar track
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(26, 38, 204, 14);

  const frac = Math.max(0, Math.min(1, clamped / maxHp));
  ctx.fillStyle = frac > 0.5 ? '#ef4444' : frac > 0.25 ? '#f59e0b' : '#f43f5e';
  ctx.fillRect(26, 38, 204 * frac, 14);

  np.tex.needsUpdate = true;
}

export interface ArenaBotInstance {
  id: number;
  name: string;
  rig: RobloxCharacterRig;
  weapon: ArenaWeaponModelHandle;
  weaponId: ArenaWeaponId;
  nameplate: BotNameplate;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  deathTimer: number;
  strafeDir: number;
  strafeTimer: number;
  jumpTimer: number;
  fireCooldown: number;
  recoil: number;
  flash: number;
  hitFlashTimer: number;
  meleeSwingTimer: number;
  animTime: number;
}

export interface BotRayHitResult {
  bot: ArenaBotInstance;
  distance: number;
  hitPoint: THREE.Vector3;
  isHeadshot: boolean;
}

export class ArenaBotManager {
  public readonly group = new THREE.Group();
  public readonly bots: ArenaBotInstance[] = [];
  private nextBotId = 1;
  private maxAnisotropy: number;

  constructor(maxAnisotropy = 4) {
    this.group.name = 'ArenaEnemyBots';
    this.maxAnisotropy = maxAnisotropy;
  }

  public spawnBot(world: ArenaWorldLike, playerPos: THREE.Vector3): ArenaBotInstance {
    // Cap max simultaneous bots to 10 so FPS stays silky smooth
    if (this.bots.length >= 10) {
      this.removeBot(this.bots[0]);
    }

    const id = this.nextBotId++;
    const name = BOT_CALLSIGNS[(id - 1) % BOT_CALLSIGNS.length];

    // Pick a truly randomized Hospital PVP spawn point well-separated from the player and other bots
    const candidates = world.botSpawnPoints;
    const startIdx = Math.floor(Math.random() * candidates.length);
    let bestSpawn = candidates[startIdx] ?? candidates[0];
    let bestScore = -1e9;
    for (let i = 0; i < candidates.length; i++) {
      const pt = candidates[(startIdx + i) % candidates.length];
      const dPlayer = pt.distanceTo(playerPos);
      let score = dPlayer < 12 ? -120 : -Math.abs(dPlayer - 26);
      // Keep bots spread across different wings of the Hospital
      for (let b = 0; b < this.bots.length; b++) {
        const dBot = pt.distanceTo(this.bots[b].pos);
        if (dBot < 14) score -= 60;
      }
      score += (Math.random() - 0.5) * 32;
      if (score > bestScore) {
        bestScore = score;
        bestSpawn = pt;
      }
    }

    const rig = new RobloxCharacterRig();
    rig.root.scale.setScalar(0.38);
    // Varied random rival outfits (skip admin-exclusive Psycho Doctor preset)
    const eligibleOutfits = DEFAULT_OUTFITS.filter((o) => o.id !== 'psycho-doctor');
    const outfit =
      eligibleOutfits[Math.floor(Math.random() * eligibleOutfits.length)] ?? DEFAULT_OUTFITS[0];
    const randSkin = BOT_SKIN_POOL[Math.floor(Math.random() * BOT_SKIN_POOL.length)];
    const randHair = BOT_HAIR_POOL[Math.floor(Math.random() * BOT_HAIR_POOL.length)];
    const randFace = BOT_FACE_POOL[Math.floor(Math.random() * BOT_FACE_POOL.length)];
    rig.applyAppearance(
      {
        bodyType: outfit.gender === 'girl' ? 'girl' : 'boy',
        skinColor: randSkin,
        hairStyle: outfit.gender === 'girl' ? 'longWavy' : randHair,
        hairColor: Math.random() < 0.5 ? '#181a20' : '#475569',
        faceExpression: outfit.gender === 'girl' ? 'girlSweet' : randFace,
        shirtSrc: outfit.shirtSrc,
        pantsSrc: outfit.pantsSrc,
      },
      this.maxAnisotropy,
    );

    // Ensure first solo bot uses Surge Gun; second randomly wields Surge Gun or Scissors
    const weaponId: ArenaWeaponId =
      this.bots.length === 0 ? 'surgeGun' : Math.random() < 0.35 ? 'scissors' : 'surgeGun';
    const weapon = createArenaWeaponModel(weaponId);
    rig.getHandMount('right').add(weapon.group);

    rig.setAccessories({
      wingStyle: 'none',
      wingScale: 1,
      capeStyle: id % 4 === 0 ? 'shadow' : 'none',
      capeColor: '#991b1b',
      headphoneStyle: 'none',
      headpieceStyle: id % 3 === 0 ? 'abyssCrown' : 'none',
      auraStyle: 'none',
      shoulderStyle: 'none',
    });

    // Disable dynamic shadows on bots to keep FPS smooth during PvP
    rig.root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });

    const nameplate = createBotNameplate(name, 100);
    rig.root.add(nameplate.sprite);

    const pos = bestSpawn.clone();
    pos.x = THREE.MathUtils.clamp(
      pos.x + (Math.random() - 0.5) * 2.4,
      HOSPITAL_PVP_BOUNDS.x0 + 6,
      HOSPITAL_PVP_BOUNDS.x1 - 6,
    );
    pos.z = THREE.MathUtils.clamp(
      pos.z + (Math.random() - 0.5) * 2.4,
      HOSPITAL_PVP_BOUNDS.z0 + 6,
      HOSPITAL_PVP_BOUNDS.z1 - 6,
    );
    pos.y = world.getGroundHeightAt(pos.x, pos.z, pos.y + 0.5);
    rig.root.position.copy(pos);
    this.group.add(rig.root);

    const bot: ArenaBotInstance = {
      id,
      name,
      rig,
      weapon,
      weaponId,
      nameplate,
      pos,
      vel: new THREE.Vector3(),
      yaw: Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z),
      hp: 100,
      maxHp: 100,
      alive: true,
      deathTimer: 0,
      strafeDir: id % 2 === 0 ? 1 : -1,
      strafeTimer: 1.2 + Math.random() * 1.4,
      jumpTimer: 1.8 + Math.random() * 2.6,
      fireCooldown: 0.7 + Math.random() * 0.8,
      recoil: 0,
      flash: 0,
      hitFlashTimer: 0,
      meleeSwingTimer: 0,
      animTime: Math.random() * 10,
    };

    this.bots.push(bot);
    return bot;
  }

  public getAliveBotCoords(): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < this.bots.length; i++) {
      if (this.bots[i].alive) {
        out.push({ x: this.bots[i].pos.x, z: this.bots[i].pos.z });
      }
    }
    return out;
  }

  public removeBot(bot: ArenaBotInstance) {
    const idx = this.bots.indexOf(bot);
    if (idx !== -1) this.bots.splice(idx, 1);
    this.group.remove(bot.rig.root);
    bot.weapon.group.parent?.remove(bot.weapon.group);
    bot.weapon.dispose();
    bot.nameplate.tex.dispose();
    bot.nameplate.mat.dispose();
    bot.rig.dispose();
  }

  public clearAll() {
    while (this.bots.length > 0) {
      this.removeBot(this.bots[this.bots.length - 1]);
    }
  }

  /**
   * Exact 3D ray-vs-head-sphere and ray-vs-vertical-capsule-segment hit check
   * calibrated for 0.38 Sakura avatar scale (~1.9u tall).
   */
  public raycastBots(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): BotRayHitResult | null {
    let best: BotRayHitResult | null = null;

    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      if (!bot.alive) continue;

      // 1. Head sphere (center pos.y + 1.66, radius 0.38)
      const headRadius = 0.38;
      const hx = bot.pos.x - origin.x;
      const hy = bot.pos.y + 1.66 - origin.y;
      const hz = bot.pos.z - origin.z;
      const hProj = hx * dir.x + hy * dir.y + hz * dir.z;
      if (hProj > 0.1 && hProj < maxDist) {
        const perpSq = hx * hx + hy * hy + hz * hz - hProj * hProj;
        if (perpSq <= headRadius * headRadius) {
          const hitDist = Math.max(0.1, hProj - Math.sqrt(headRadius * headRadius - perpSq));
          if (hitDist < maxDist && (!best || hitDist < best.distance)) {
            best = {
              bot,
              distance: hitDist,
              hitPoint: origin.clone().addScaledVector(dir, hitDist),
              isHeadshot: true,
            };
            continue;
          }
        }
      }

      // 2. Vertical capsule segment (pos.y + 0.20 .. pos.y + 1.48, radius 0.50)
      const segMinY = bot.pos.y + 0.20;
      const segMaxY = bot.pos.y + 1.48;
      const segLen = segMaxY - segMinY;

      const w0x = origin.x - bot.pos.x;
      const w0y = origin.y - segMinY;
      const w0z = origin.z - bot.pos.z;

      const b = dir.y;
      const dDotW0 = dir.x * w0x + dir.y * w0y + dir.z * w0z;
      const uDotW0 = w0y;
      const denom = 1 - b * b;

      let s: number;
      let t: number;

      if (denom < 1e-5) {
        s = THREE.MathUtils.clamp(uDotW0, 0, segLen);
        t = Math.max(0, s * b - dDotW0);
      } else {
        s = THREE.MathUtils.clamp((uDotW0 - b * dDotW0) / denom, 0, segLen);
        t = Math.max(0, s * b - dDotW0);
      }

      if (t > 0.1 && t < maxDist) {
        const rx = origin.x + dir.x * t;
        const ry = origin.y + dir.y * t;
        const rz = origin.z + dir.z * t;
        const cy = segMinY + s;

        const dx = rx - bot.pos.x;
        const dy = ry - cy;
        const dz = rz - bot.pos.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const bodyRadius = 0.50;

        if (distSq <= bodyRadius * bodyRadius) {
          const hitDist = Math.max(0.1, t - Math.sqrt(Math.max(0, bodyRadius * bodyRadius - distSq)) * 0.5);
          if (hitDist < maxDist && (!best || hitDist < best.distance)) {
            const hitPt = origin.clone().addScaledVector(dir, hitDist);
            best = {
              bot,
              distance: hitDist,
              hitPoint: hitPt,
              isHeadshot: hitPt.y >= bot.pos.y + 1.42,
            };
          }
        }
      }
    }

    return best;
  }

  public damageBot(
    bot: ArenaBotInstance,
    amount: number,
    knockbackDir: THREE.Vector3,
    knockbackStrength: number,
  ): boolean {
    if (!bot.alive) return false;
    bot.hp = Math.max(0, bot.hp - amount);
    bot.hitFlashTimer = 0.18;
    bot.vel.x += knockbackDir.x * knockbackStrength;
    bot.vel.z += knockbackDir.z * knockbackStrength;
    if (knockbackStrength > 5) {
      bot.vel.y = Math.max(bot.vel.y, 4.2);
    }
    drawBotNameplate(bot.nameplate, bot.name, bot.hp, bot.maxHp);

    if (bot.hp <= 0) {
      bot.alive = false;
      bot.deathTimer = 0;
      bot.nameplate.sprite.visible = false;
      return true;
    }
    return false;
  }

  public update(
    dt: number,
    world: ArenaWorldLike,
    vfx: ArenaVfxManager,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
    playerInPvpZone: boolean,
    botMode: BotBehaviorMode,
    onBotShootPlayer: (damage: number, fromPos: THREE.Vector3, bot: ArenaBotInstance) => void,
    onBotFireAudio?: (bot: ArenaBotInstance) => void,
  ) {
    const gravity = 24;
    const minX = HOSPITAL_PVP_BOUNDS.x0 + 5;
    const maxX = HOSPITAL_PVP_BOUNDS.x1 - 5;
    const minZ = HOSPITAL_PVP_BOUNDS.z0 + 5;
    const maxZ = HOSPITAL_PVP_BOUNDS.z1 - 5;

    for (let i = this.bots.length - 1; i >= 0; i--) {
      const bot = this.bots[i];
      bot.animTime += dt;

      if (!bot.alive) {
        bot.deathTimer += dt;
        const fallT = Math.min(1, bot.deathTimer / 0.45);
        bot.rig.root.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.48, fallT * fallT);
        bot.rig.root.position.y = bot.pos.y + fallT * 0.22;

        if (bot.deathTimer > 2.2) {
          const sp = world.botSpawnPoints[Math.floor(Math.random() * world.botSpawnPoints.length)];
          bot.pos.copy(sp);
          bot.pos.x = THREE.MathUtils.clamp(bot.pos.x + (Math.random() - 0.5) * 2.6, minX, maxX);
          bot.pos.z = THREE.MathUtils.clamp(bot.pos.z + (Math.random() - 0.5) * 2.6, minZ, maxZ);
          bot.pos.y = world.getGroundHeightAt(bot.pos.x, bot.pos.z, sp.y + 0.5);
          bot.vel.set(0, 0, 0);
          bot.hp = bot.maxHp;
          bot.alive = true;
          bot.deathTimer = 0;
          bot.rig.root.rotation.x = 0;
          bot.nameplate.sprite.visible = true;
          drawBotNameplate(bot.nameplate, bot.name, bot.hp, bot.maxHp);
          vfx.spawnShockwave(new THREE.Vector3(bot.pos.x, bot.pos.y + 0.2, bot.pos.z), 0xf87171, 1.5, 0.35);
        }
        continue;
      }

      const canEngagePlayer = playerInPvpZone && playerAlive;
      const toPlayerX = playerPos.x - bot.pos.x;
      const toPlayerZ = playerPos.z - bot.pos.z;
      const distXZ = Math.hypot(toPlayerX, toPlayerZ);

      let moveX = 0;
      let moveZ = 0;
      let moveSpeedNorm = 0;
      let strafeNorm = 0;
      let forwardNorm = 0;

      if (!canEngagePlayer || botMode === 'dummy') {
        // Active tactical patrol inside Sakura Hospital (looks lively during Killer POV spectate!)
        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeDir *= -1;
          bot.strafeTimer = 1.8 + Math.random() * 1.4;
          if (!canEngagePlayer) {
            bot.yaw += (Math.random() - 0.5) * 1.35;
          }
        }
        if (canEngagePlayer) {
          const targetYaw = Math.atan2(toPlayerX, toPlayerZ);
          let diffYaw = targetYaw - bot.yaw;
          while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
          while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
          bot.yaw += diffYaw * Math.min(1, dt * 6);
          const sideX = Math.cos(bot.yaw) * bot.strafeDir;
          const sideZ = -Math.sin(bot.yaw) * bot.strafeDir;
          moveX = sideX * 2.4;
          moveZ = sideZ * 2.4;
          moveSpeedNorm = 0.3;
          strafeNorm = bot.strafeDir * 0.4;
        } else {
          // Turn inward if approaching Hospital PvP border
          if (
            bot.pos.x < minX + 8 ||
            bot.pos.x > maxX - 8 ||
            bot.pos.z < minZ + 8 ||
            bot.pos.z > maxZ - 8
          ) {
            const cx = (minX + maxX) * 0.5;
            const cz = (minZ + maxZ) * 0.5;
            const inwardYaw = Math.atan2(cx - bot.pos.x, cz - bot.pos.z);
            let diffIn = inwardYaw - bot.yaw;
            while (diffIn > Math.PI) diffIn -= Math.PI * 2;
            while (diffIn < -Math.PI) diffIn += Math.PI * 2;
            bot.yaw += diffIn * Math.min(1, dt * 5);
          }
          const fwdX = Math.sin(bot.yaw);
          const fwdZ = Math.cos(bot.yaw);
          const rightX = -Math.cos(bot.yaw) * bot.strafeDir;
          const rightZ = Math.sin(bot.yaw) * bot.strafeDir;
          moveX = fwdX * 4.6 + rightX * 1.4;
          moveZ = fwdZ * 4.6 + rightZ * 1.4;
          moveSpeedNorm = 0.62;
          forwardNorm = 0.85;
          strafeNorm = bot.strafeDir * 0.25;
        }
      } else {
        const targetYaw = Math.atan2(toPlayerX, toPlayerZ);
        let diffYaw = targetYaw - bot.yaw;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        bot.yaw += diffYaw * Math.min(1, dt * 8);

        const isMeleeBot = bot.weaponId === 'scissors';
        const preferredDist = botMode === 'aggressive' ? (isMeleeBot ? 1.8 : 9) : isMeleeBot ? 2.2 : 15;
        const baseSpeed = botMode === 'aggressive' ? 7.8 : 6.2;

        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
          bot.strafeTimer = 0.9 + Math.random() * 1.4;
        }

        const fwdX = distXZ > 0.1 ? toPlayerX / distXZ : 0;
        const fwdZ = distXZ > 0.1 ? toPlayerZ / distXZ : 1;
        const rightX = Math.cos(bot.yaw);
        const rightZ = -Math.sin(bot.yaw);

        let fCmd = 0;
        if (distXZ > preferredDist + 2.5) fCmd = 1;
        else if (distXZ < preferredDist - 2.5 && !isMeleeBot) fCmd = -0.7;

        const sCmd = isMeleeBot && distXZ > 4 ? bot.strafeDir * 0.45 : bot.strafeDir * 0.85;
        const len = Math.hypot(fCmd, sCmd) || 1;
        moveX = ((fwdX * fCmd + rightX * sCmd) / len) * baseSpeed;
        moveZ = ((fwdZ * fCmd + rightZ * sCmd) / len) * baseSpeed;
        moveSpeedNorm = Math.min(1, Math.hypot(moveX, moveZ) / 7.8);
        forwardNorm = fCmd;
        strafeNorm = sCmd;

        // Occasional tactical hop during gunfights
        bot.jumpTimer -= dt;
        const groundYCheck = world.getGroundHeightAt(bot.pos.x, bot.pos.z, bot.pos.y);
        if (bot.jumpTimer <= 0 && bot.pos.y <= groundYCheck + 0.12) {
          bot.vel.y = 8.8;
          bot.jumpTimer = 2.0 + Math.random() * 2.6;
        }
      }

      // Blend AI velocity with knockback & apply physics
      bot.vel.x = THREE.MathUtils.damp(bot.vel.x, moveX, 8, dt);
      bot.vel.z = THREE.MathUtils.damp(bot.vel.z, moveZ, 8, dt);
      bot.vel.y -= gravity * dt;

      bot.pos.x += bot.vel.x * dt;
      bot.pos.z += bot.vel.z * dt;
      bot.pos.y += bot.vel.y * dt;

      // Keep bots strictly inside Hospital PVP perimeter
      bot.pos.x = THREE.MathUtils.clamp(bot.pos.x, minX, maxX);
      bot.pos.z = THREE.MathUtils.clamp(bot.pos.z, minZ, maxZ);

      world.resolveHorizontalCollision(bot.pos, 0.48, 1.9);
      bot.pos.x = THREE.MathUtils.clamp(bot.pos.x, minX, maxX);
      bot.pos.z = THREE.MathUtils.clamp(bot.pos.z, minZ, maxZ);

      const groundY = world.getGroundHeightAt(bot.pos.x, bot.pos.z, bot.pos.y);
      let isAirborne = false;
      if (bot.pos.y <= groundY) {
        bot.pos.y = groundY;
        bot.vel.y = 0;
      } else {
        isAirborne = true;
      }

      // Bot Combat Firing / Melee AI (ONLY when player is inside Hospital PVP Zone!)
      bot.recoil = Math.max(0, bot.recoil - dt * 6);
      bot.flash = Math.max(0, bot.flash - dt * 10);
      bot.hitFlashTimer = Math.max(0, bot.hitFlashTimer - dt);
      if (bot.meleeSwingTimer > 0) {
        bot.meleeSwingTimer = Math.max(0, bot.meleeSwingTimer - dt * 2.6);
      }

      if (botMode !== 'dummy' && canEngagePlayer) {
        bot.fireCooldown -= dt;
        if (bot.fireCooldown <= 0) {
          if (bot.weaponId === 'scissors') {
            if (distXZ < 2.4 && Math.abs(playerPos.y - bot.pos.y) < 1.8) {
              bot.meleeSwingTimer = 1.0;
              bot.fireCooldown = botMode === 'aggressive' ? 0.85 : 1.15;
              onBotFireAudio?.(bot);
              onBotShootPlayer(12, bot.pos, bot);
              vfx.spawnSparks(new THREE.Vector3(playerPos.x, playerPos.y + 1.15, playerPos.z), 6, 'crimson', 5.5);
            } else {
              bot.fireCooldown = 0.25;
            }
          } else if (distXZ < 72) {
            const eyeOrigin = new THREE.Vector3(bot.pos.x, bot.pos.y + 1.45, bot.pos.z);
            const targetPt = new THREE.Vector3(playerPos.x, playerPos.y + 1.25, playerPos.z);
            const dir = targetPt.clone().sub(eyeOrigin);
            const dist = dir.length();
            dir.divideScalar(Math.max(0.001, dist));
            const wallDist = world.raycastWorldDistance(eyeOrigin, dir, dist);

            if (wallDist >= dist - 0.5) {
              bot.recoil = 1;
              bot.flash = 1;
              bot.fireCooldown = (botMode === 'aggressive' ? 0.55 : 0.85) + Math.random() * 0.45;
              onBotFireAudio?.(bot);

              const spread = botMode === 'aggressive' ? 0.055 : 0.08;
              const shotDir = dir
                .clone()
                .add(
                  new THREE.Vector3(
                    (Math.random() - 0.5) * spread,
                    (Math.random() - 0.5) * spread * 0.6,
                    (Math.random() - 0.5) * spread,
                  ),
                )
                .normalize();
              const muzzlePos = new THREE.Vector3();
              bot.weapon.muzzleAnchor.getWorldPosition(muzzlePos);
              const endPt = eyeOrigin.clone().addScaledVector(shotDir, Math.min(dist + 3, 40));
              vfx.spawnBeam(muzzlePos, endPt, 0xf87171, 0.032, 0.14);

              const aimError = shotDir.angleTo(dir);
              if (aimError < 0.048) {
                onBotShootPlayer(botMode === 'aggressive' ? 8 : 6, bot.pos, bot);
              }
            } else {
              bot.fireCooldown = 0.35;
            }
          }
        }
      }

      // Apply live R15 Combat Pose & Weapon Animation
      bot.rig.root.position.copy(bot.pos);
      bot.rig.root.rotation.y = bot.yaw;

      const aimPitchDeg = canEngagePlayer
        ? THREE.MathUtils.clamp(
            THREE.MathUtils.radToDeg(Math.atan2(playerPos.y - bot.pos.y, Math.max(1.5, distXZ))),
            -35,
            35,
          )
        : 0;

      const composed = composeCombatPose({
        time: bot.animTime,
        weapon: bot.weaponId,
        moveSpeedNorm,
        strafeNorm,
        forwardNorm,
        isAirborne,
        velY: bot.vel.y,
        isSliding: false,
        aimPitchDeg,
        isAiming: canEngagePlayer && botMode !== 'dummy' && distXZ < 28,
        recoil: bot.recoil,
        isReloading: false,
        reloadProgress: 0,
        meleeSwingProgress: bot.meleeSwingTimer > 0 ? 1 - bot.meleeSwingTimer : 0,
        meleeComboIndex: Math.floor(bot.animTime) % 2,
        isHeavyMelee: false,
        abilityBurst: 0,
      });

      bot.rig.applyPose(composed.pose, composed.rootOffsetY, dt, true, false, {
        pitchX: composed.rootPitchX,
      });
      bot.rig.updateAccessories(isAirborne ? 'jump' : moveSpeedNorm > 0.2 ? 'run' : 'idle', bot.animTime, true, dt);

      bot.weapon.updateLive({
        time: bot.animTime,
        recoil: bot.recoil,
        flash: bot.flash,
        reloadProgress: 0,
        isReloading: false,
        meleeSwingProgress: bot.meleeSwingTimer > 0 ? 1 - bot.meleeSwingTimer : 0,
        meleeComboIndex: Math.floor(bot.animTime) % 2,
        isHeavyMelee: false,
      });
    }
  }

  public dispose() {
    this.clearAll();
  }
}
