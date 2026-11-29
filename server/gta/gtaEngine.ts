import type { SakuraVehicleId } from '../../src/types/arena';
import type {
  GtaBagItem,
  GtaDamageIncomingEvent,
  GtaExplosionEvent,
  GtaNpcSnapshot,
  GtaPlayerWantedSnapshot,
  GtaPoliceSnapshot,
  GtaPoliceUnitType,
  GtaProjectileSnapshot,
  GtaSettings,
  GtaStolenVehicleEvent,
  GtaWorldSnapshot,
} from '../../src/types/gta';
import {
  PEDESTRIAN_LOOPS,
  SAKURA_SHOPS,
  VEHICLE_ROAD_LOOPS,
  clampWorldCoord,
  findNearestShop,
  resolveObstacleAvoidance,
  type ShopDoorway,
} from './worldMap';

const MAX_PEDESTRIANS = 18;
const MAX_RIDERS = 8;
const MAX_POLICE_GLOBAL = 24;
const MAX_BAG_ITEMS = 24;
const EVADE_DISTANCE = 52;
const STAR_DECAY_SECONDS = 16;

const NPC_FIRST_NAMES = [
  'Kenji', 'Yuki', 'Haruto', 'Aoi', 'Ren', 'Hina', 'Sora', 'Mio',
  'Takumi', 'Sakura', 'Kaito', 'Yuna', 'Riku', 'Mei', 'Daiki', 'Nana',
];

const SHIRT_PALETTE = [
  0x2563eb, 0xe11d48, 0x059669, 0xd97706, 0x7c3aed,
  0x0891b2, 0x334155, 0xdb2777, 0x4f46e5, 0xf97316,
];

const PANTS_PALETTE = [0x1e293b, 0x0f172a, 0x374151, 0x1d4ed8, 0x44403c];
const SKIN_PALETTE = [0xf5d0b5, 0xf1c27d, 0xe0ac69, 0xc68642, 0xfad7bd];
const HAIR_PALETTE = [0x111827, 0x3f2a1d, 0x713f12, 0x1e1b4b, 0x4a044e];
const VEHICLE_PALETTE = [0xf472b6, 0x22d3ee, 0xf59e0b, 0xa855f7, 0x10b981, 0xef4444];

const CIVILIAN_LOOT_TABLE: Array<{
  name: string;
  category: GtaBagItem['category'];
  icon: string;
  value: number;
}> = [
  { name: 'Sakura Yen Bundle', category: 'cash', icon: '💴', value: 450 },
  { name: 'Neon Smartphone', category: 'loot', icon: '📱', value: 680 },
  { name: 'Gold Chrono Watch', category: 'loot', icon: '⌚', value: 1200 },
  { name: 'Ramen Street Cash', category: 'cash', icon: '💵', value: 320 },
  { name: 'Designer Shades', category: 'loot', icon: '🕶️', value: 520 },
  { name: 'Rare Arcade Token', category: 'contraband', icon: '🪙', value: 900 },
];

interface ConnectedPlayer {
  playerId: string;
  displayName: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isDead: boolean;
  activeVehicle: SakuraVehicleId | null;
  lastUpdateAt: number;
  lastAttackAt: number;
  lastStealAt: number;
  // Wanted tracking
  crimePoints: number;
  stars: 0 | 1 | 2 | 3 | 4 | 5;
  evading: boolean;
  evadeTimer: number;
  bustedCount: number;
  policeKills: number;
  civilianKills: number;
  thefts: number;
  // Bag
  bag: GtaBagItem[];
}

interface InternalNpc extends GtaNpcSnapshot {
  loopIdx: number;
  waypointIdx: number;
  stateTimer: number;
  shopCooldown: number;
  targetShop: ShopDoorway | null;
  fleeFromX: number;
  fleeFromZ: number;
  respawnTimer: number;
  originalKind: 'pedestrian' | 'cyclist' | 'scooterist';
}

interface InternalPolice extends GtaPoliceSnapshot {
  speed: number;
  fireCooldown: number;
  rocketCooldown: number;
  orbitAngle: number;
  arrestProgress: number;
  despawnTimer: number;
  officersDeployed?: boolean;
  deployTimer?: number;
  fromCarId?: string;
}

interface InternalProjectile extends GtaProjectileSnapshot {
  ttl: number;
  damage: number;
  splashRadius: number;
}

export interface GtaEngineCallbacks {
  onSendBag: (playerId: string, items: GtaBagItem[], totalValue: number) => void;
  onSendVehicleStolen: (playerId: string, event: GtaStolenVehicleEvent) => void;
  onSendPlayerDamage: (playerId: string, event: GtaDamageIncomingEvent) => void;
  onSendCrimeNotice: (
    playerId: string,
    title: string,
    detail: string,
    tone: 'crime' | 'wanted' | 'loot' | 'escaped' | 'busted',
  ) => void;
}

function randomPick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function computeStarsFromStats(
  _crimePoints: number,
  _policeKills: number,
  _civilianKills: number,
): 0 | 1 | 2 | 3 | 4 | 5 {
  // Police & wanted stars disabled — GTA Mode is Bike/Scooter Stealing + Living World only
  return 0;
}

function desiredPoliceComposition(_stars: number): Record<GtaPoliceUnitType, number> {
  return { foot: 0, cycle: 0, car: 0, helicopter: 0 };
}

export class GtaSimulationEngine {
  private gtaMode = false;
  private players = new Map<string, ConnectedPlayer>();
  private npcs: InternalNpc[] = [];
  private police: InternalPolice[] = [];
  private projectiles: InternalProjectile[] = [];
  private explosions: GtaExplosionEvent[] = [];
  private nextEntitySeq = 1;
  private callbacks: GtaEngineCallbacks;

  constructor(initialGtaMode: boolean, callbacks: GtaEngineCallbacks) {
    this.callbacks = callbacks;
    this.setGtaMode(initialGtaMode);
  }

  public isGtaMode(): boolean {
    return this.gtaMode;
  }

  public setGtaMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (next === this.gtaMode && (next ? this.npcs.length > 0 : this.npcs.length === 0)) {
      return;
    }
    this.gtaMode = next;
    if (!next) {
      // Clear all living world entities, police, projectiles, and wanted stars immediately
      this.npcs = [];
      this.police = [];
      this.projectiles = [];
      this.explosions = [];
      for (const p of this.players.values()) {
        p.crimePoints = 0;
        p.stars = 0;
        p.evading = false;
        p.evadeTimer = 0;
        p.policeKills = 0;
        p.civilianKills = 0;
      }
    } else {
      this.spawnInitialWorldPopulation();
    }
  }

  public upsertPlayer(
    playerId: string,
    displayName: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
  ): void {
    const cleanId = playerId.slice(0, 64);
    const cleanName = (displayName || 'Player').slice(0, 32);
    const existing = this.players.get(cleanId);
    if (existing) {
      existing.displayName = cleanName;
      existing.x = clampWorldCoord(x, -260, 260);
      existing.y = clampWorldCoord(y, -20, 80);
      existing.z = clampWorldCoord(z, -240, 700);
      existing.yaw = Number.isFinite(yaw) ? yaw : 0;
      existing.lastUpdateAt = Date.now();
      this.syncPlayerBag(existing);
      return;
    }
    const created: ConnectedPlayer = {
      playerId: cleanId,
      displayName: cleanName,
      x: clampWorldCoord(x, -260, 260),
      y: clampWorldCoord(y, -20, 80),
      z: clampWorldCoord(z, -240, 700),
      yaw: Number.isFinite(yaw) ? yaw : 0,
      isDead: false,
      activeVehicle: null,
      lastUpdateAt: Date.now(),
      lastAttackAt: 0,
      lastStealAt: 0,
      crimePoints: 0,
      stars: 0,
      evading: false,
      evadeTimer: 0,
      bustedCount: 0,
      policeKills: 0,
      civilianKills: 0,
      thefts: 0,
      bag: [],
    };
    this.players.set(cleanId, created);
    this.syncPlayerBag(created);
  }

  public updatePlayerPosition(
    playerId: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    isDead: boolean,
    activeVehicle: SakuraVehicleId | null,
    displayName?: string,
  ): void {
    let p = this.players.get(playerId);
    if (!p) {
      this.upsertPlayer(playerId, displayName || 'Player', x, y, z, yaw);
      p = this.players.get(playerId);
      if (!p) return;
    }
    const wasDead = p.isDead;
    p.x = clampWorldCoord(x, -260, 260);
    p.y = clampWorldCoord(y, -20, 80);
    p.z = clampWorldCoord(z, -240, 700);
    p.yaw = Number.isFinite(yaw) ? yaw : p.yaw;
    p.isDead = Boolean(isDead);
    p.activeVehicle = activeVehicle;
    p.lastUpdateAt = Date.now();

    if (!wasDead && p.isDead && p.stars > 0) {
      this.handlePlayerDeath(playerId);
    }
  }

  public removePlayer(playerId: string): void {
    const existed = this.players.delete(playerId);
    if (existed) {
      this.retargetOrDespawnPoliceFor(playerId);
    }
  }

  public handlePlayerDeath(playerId: string): void {
    const p = this.players.get(playerId);
    if (!p) return;
    const hadStars = p.stars > 0 || p.crimePoints > 0;
    p.isDead = true;
    p.crimePoints = 0;
    p.stars = 0;
    p.evading = false;
    p.evadeTimer = 0;
    p.policeKills = 0;
    p.civilianKills = 0;
    this.retargetOrDespawnPoliceFor(playerId);
    if (hadStars && this.gtaMode) {
      this.callbacks.onSendCrimeNotice(
        playerId,
        'WASTED — WANTED CLEARED',
        'Respawning in Sakura City. All stars & police pursuit cleared.',
        'busted',
      );
    }
  }

  public handleDropBagItem(playerId: string, itemId: string): void {
    const p = this.players.get(playerId);
    if (!p) return;
    const idx = p.bag.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    p.bag.splice(idx, 1);
    this.syncPlayerBag(p);
  }

  public handleClearBag(playerId: string): void {
    const p = this.players.get(playerId);
    if (!p) return;
    p.bag = [];
    this.syncPlayerBag(p);
  }

  public handleStealVehicle(playerId: string, npcId: string): void {
    if (!this.gtaMode) return;
    const player = this.players.get(playerId);
    if (!player || player.isDead) return;
    const now = Date.now();
    if (now - player.lastStealAt < 450) return;

    const npc = this.npcs.find((n) => n.id === npcId);
    if (!npc || npc.state !== 'riding' || !npc.vehicleType) return;

    // Server-side anti-cheat distance validation (generous enough for moving vehicles + mobile latency)
    const dist = Math.hypot(npc.x - player.x, npc.z - player.z);
    if (dist > 11.5) return;

    player.lastStealAt = now;
    const stolenType = npc.vehicleType;
    npc.vehicleType = null;
    npc.state = 'fallen';
    npc.stateTimer = 1.6;
    npc.speed = 0;
    npc.fleeFromX = player.x;
    npc.fleeFromZ = player.z;

    player.thefts += 1;
    this.addBagItem(player, {
      id: `key_${this.nextEntitySeq++}`,
      name: stolenType === 'scooter' ? 'Stolen Neon Scooter Key' : 'Stolen Street Cycle Key',
      category: 'vehicle_key',
      icon: stolenType === 'scooter' ? '🛵' : '🚲',
      value: stolenType === 'scooter' ? 1400 : 800,
      quantity: 1,
      vehicleType: stolenType,
      stolenAt: now,
    });

    this.callbacks.onSendCrimeNotice(
      player.playerId,
      stolenType === 'scooter' ? '🛵 SCOOTER STOLEN' : '🚲 CYCLE STOLEN',
      `Pulled ${npc.name} off their ${stolenType === 'scooter' ? 'Neon Scooter' : 'Street Cycle'} — Key added to Bag!`,
      'loot',
    );
    this.callbacks.onSendVehicleStolen(player.playerId, {
      vehicleType: stolenType,
      npcId: npc.id,
      npcName: npc.name,
      x: npc.x,
      z: npc.z,
      yaw: npc.yaw,
    });
  }

  public handleAttackNpc(
    _playerId: string,
    _npcId: string,
    _rawDamage: number,
    _weaponName: string,
    _isMelee = false,
  ): void {
    // Police & civilian combat disabled in GTA Mode (bike/scooter stealing only)
    return;
  }

  public handleAttackPolice(
    _playerId: string,
    _policeId: string,
    _rawDamage: number,
    _weaponName: string,
    _isMelee = false,
  ): void {
    // Police disabled in GTA Mode (bike/scooter stealing only)
    return;
  }

  private addBagItem(player: ConnectedPlayer, item: GtaBagItem): void {
    // Stack cash / identical loot names cleanly
    const existing = player.bag.find(
      (it) => it.name === item.name && it.category === item.category && it.category !== 'vehicle_key',
    );
    if (existing) {
      existing.quantity += item.quantity;
      existing.stolenAt = item.stolenAt;
    } else {
      player.bag.unshift(item);
      if (player.bag.length > MAX_BAG_ITEMS) {
        player.bag.pop();
      }
    }
    this.syncPlayerBag(player);
  }

  private syncPlayerBag(player: ConnectedPlayer): void {
    const totalValue = player.bag.reduce((sum, it) => sum + it.value * it.quantity, 0);
    this.callbacks.onSendBag(player.playerId, player.bag, totalValue);
  }

  private addCrimePoints(player: ConnectedPlayer, points: number, reason: string): void {
    const prevStars = player.stars;
    player.crimePoints = Math.min(600, player.crimePoints + points);
    player.evading = false;
    player.evadeTimer = 0;
    const nextStars = computeStarsFromStats(
      player.crimePoints,
      player.policeKills,
      player.civilianKills,
    );
    player.stars = nextStars;

    if (nextStars > prevStars) {
      const escalationDetail =
        nextStars === 5
          ? '5★ MAX WANTED — Police Helicopter & Rocket Gunship Dispatched!'
          : nextStars >= 3
            ? `${nextStars}★ WANTED — High-Speed Patrol Cars Intercepting!`
            : `${nextStars}★ WANTED — Patrol Officers & Police Units Dispatched!`;
      this.callbacks.onSendCrimeNotice(player.playerId, `★`.repeat(nextStars) + ' WANTED LEVEL UP', escalationDetail, 'wanted');
    } else {
      this.callbacks.onSendCrimeNotice(player.playerId, `+${points} CRIME`, reason, 'crime');
    }
  }

  private panicNearbyCivilians(originX: number, originZ: number, radius: number): void {
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.state === 'dead' || n.state === 'in_shop' || n.state === 'fallen') continue;
      const d = Math.hypot(n.x - originX, n.z - originZ);
      if (d <= radius) {
        n.state = 'fleeing';
        n.fleeFromX = originX;
        n.fleeFromZ = originZ;
        n.stateTimer = 6 + Math.random() * 4;
        if (n.vehicleType) {
          // Riders speed away on their bikes/scooters if not dismounted
          n.state = 'riding';
        }
      }
    }
  }

  private spawnInitialWorldPopulation(): void {
    this.npcs = [];
    for (let i = 0; i < MAX_PEDESTRIANS; i++) {
      this.npcs.push(this.createNpc('pedestrian', i));
    }
    for (let i = 0; i < MAX_RIDERS; i++) {
      const kind = i % 2 === 0 ? 'cyclist' : 'scooterist';
      this.npcs.push(this.createNpc(kind, i));
    }
  }

  private createNpc(
    kind: 'pedestrian' | 'cyclist' | 'scooterist',
    seedIndex: number,
  ): InternalNpc {
    const id = `npc_${this.nextEntitySeq++}`;
    const isRider = kind !== 'pedestrian';
    const loops = isRider ? VEHICLE_ROAD_LOOPS : PEDESTRIAN_LOOPS;
    const loopIdx = seedIndex % loops.length;
    const loop = loops[loopIdx];
    const waypointIdx = Math.floor(Math.random() * loop.length);
    const nextIdx = (waypointIdx + 1) % loop.length;
    const a = loop[waypointIdx];
    const b = loop[nextIdx];
    const t = Math.random();
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);

    return {
      id,
      kind,
      originalKind: kind,
      name: randomPick(NPC_FIRST_NAMES),
      state: isRider ? 'riding' : 'walking',
      x,
      y: 0,
      z,
      yaw,
      speed: kind === 'scooterist' ? 11.5 : kind === 'cyclist' ? 8.2 : 2.3 + Math.random() * 0.7,
      hp: isRider ? 90 : 75,
      maxHp: isRider ? 90 : 75,
      skinHex: randomPick(SKIN_PALETTE),
      shirtHex: randomPick(SHIRT_PALETTE),
      pantsHex: randomPick(PANTS_PALETTE),
      hairHex: randomPick(HAIR_PALETTE),
      vehicleType: kind === 'scooterist' ? 'scooter' : kind === 'cyclist' ? 'cycle' : null,
      vehicleColorHex: randomPick(VEHICLE_PALETTE),
      shopId: null,
      visibility: 1,
      loopIdx,
      waypointIdx: nextIdx,
      stateTimer: 0,
      shopCooldown: 6 + Math.random() * 14,
      targetShop: null,
      fleeFromX: 0,
      fleeFromZ: 0,
      respawnTimer: 0,
    };
  }

  private respawnNpcInPlace(npc: InternalNpc, index: number): void {
    const fresh = this.createNpc(npc.originalKind, index);
    Object.assign(npc, fresh, { id: npc.id });
  }

  private retargetOrDespawnPoliceFor(clearedPlayerId: string): void {
    // Find any other alive connected player with stars >= 1
    const otherWanted = Array.from(this.players.values())
      .filter((p) => p.playerId !== clearedPlayerId && !p.isDead && p.stars >= 1)
      .sort((a, b) => b.stars - a.stars);

    for (let i = this.police.length - 1; i >= 0; i--) {
      const unit = this.police[i];
      if (unit.targetPlayerId !== clearedPlayerId) continue;

      if (otherWanted.length > 0 && unit.state !== 'dead') {
        // Retarget to another wanted player if that player needs this unit type
        let reassigned = false;
        for (const candidate of otherWanted) {
          const desired = desiredPoliceComposition(candidate.stars);
          const currentOfType = this.police.filter(
            (u) =>
              u.id !== unit.id &&
              u.state !== 'dead' &&
              u.targetPlayerId === candidate.playerId &&
              u.unitType === unit.unitType,
          ).length;
          if (currentOfType < desired[unit.unitType]) {
            unit.targetPlayerId = candidate.playerId;
            unit.state = unit.unitType === 'helicopter' ? 'orbiting' : 'chasing';
            reassigned = true;
            break;
          }
        }
        if (!reassigned) {
          this.police.splice(i, 1);
        }
      } else {
        this.police.splice(i, 1);
      }
    }

    // Also drop projectiles aimed at the cleared player
    this.projectiles = this.projectiles.filter((proj) => proj.targetPlayerId !== clearedPlayerId);
  }

  private spawnExplosion(x: number, y: number, z: number, radius: number): void {
    this.explosions.push({
      id: `exp_${this.nextEntitySeq++}`,
      x,
      y,
      z,
      radius,
      createdAt: Date.now(),
    });
    if (this.explosions.length > 12) {
      this.explosions.shift();
    }
  }

  public tick(dt: number): void {
    if (!this.gtaMode) return;
    const clampedDt = Math.min(0.15, Math.max(0.01, dt));
    const now = Date.now();

    // Keep connected players active (sockets clean up on disconnect; only expire truly orphaned > 10m)
    for (const [pid, p] of this.players.entries()) {
      if (now - p.lastUpdateAt > 600000) {
        this.removePlayer(pid);
      }
    }

    // Expire old explosion visuals (> 1.4s)
    this.explosions = this.explosions.filter((e) => now - e.createdAt < 1400);

    this.tickNpcs(clampedDt);
    // Police & projectiles disabled — ensure zero police units or projectiles exist
    if (this.police.length > 0) this.police = [];
    if (this.projectiles.length > 0) this.projectiles = [];
    if (this.explosions.length > 0) this.explosions = [];
  }

  private tickNpcs(dt: number): void {
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];

      if (npc.state === 'dead') {
        npc.respawnTimer -= dt;
        if (npc.respawnTimer <= 0) {
          this.respawnNpcInPlace(npc, i);
        }
        continue;
      }

      if (npc.state === 'fallen') {
        npc.stateTimer -= dt;
        if (npc.stateTimer <= 0) {
          npc.state = 'fleeing';
          npc.stateTimer = 9;
        }
        continue;
      }

      if (npc.state === 'fleeing') {
        npc.stateTimer -= dt;
        const dx = npc.x - npc.fleeFromX;
        const dz = npc.z - npc.fleeFromZ;
        const len = Math.hypot(dx, dz) || 1;
        const fleeSpeed = 5.8;
        npc.yaw = Math.atan2(dx, dz);
        const nextPos = resolveObstacleAvoidance(
          npc.x + (dx / len) * fleeSpeed * dt,
          npc.z + (dz / len) * fleeSpeed * dt,
          0.55,
        );
        npc.x = nextPos.x;
        npc.z = nextPos.z;
        npc.speed = fleeSpeed;
        if (npc.stateTimer <= 0) {
          if (npc.originalKind !== 'pedestrian' && !npc.vehicleType) {
            // Stolen rider eventually leaves and respawns fresh with a bike/scooter
            this.respawnNpcInPlace(npc, i);
          } else {
            npc.state = 'walking';
            npc.speed = 2.5;
          }
        }
        continue;
      }

      // Pedestrians entering / inside / exiting Sakura shops
      if (npc.state === 'entering_shop' && npc.targetShop) {
        const shop = npc.targetShop;
        const dx = shop.insideX - npc.x;
        const dz = shop.insideZ - npc.z;
        const dist = Math.hypot(dx, dz);
        npc.yaw = Math.atan2(dx, dz);
        const step = 2.0 * dt;
        if (dist <= step + 0.25) {
          npc.x = shop.insideX;
          npc.z = shop.insideZ;
          npc.state = 'in_shop';
          npc.visibility = 0;
          npc.speed = 0;
          npc.stateTimer = 4 + Math.random() * 6;
        } else {
          npc.x += (dx / dist) * step;
          npc.z += (dz / dist) * step;
          npc.speed = 2.0;
          // Smoothly fade out as they cross the shop doorway threshold
          npc.visibility = Math.max(0.08, Math.min(1, dist / 2.2));
        }
        continue;
      }

      if (npc.state === 'in_shop' && npc.targetShop) {
        npc.visibility = 0;
        npc.stateTimer -= dt;
        if (npc.stateTimer <= 0) {
          npc.state = 'exiting_shop';
          npc.yaw = npc.targetShop.exitYaw;
        }
        continue;
      }

      if (npc.state === 'exiting_shop' && npc.targetShop) {
        const shop = npc.targetShop;
        const dx = shop.sidewalkX - npc.x;
        const dz = shop.sidewalkZ - npc.z;
        const dist = Math.hypot(dx, dz);
        npc.yaw = Math.atan2(dx, dz);
        const step = 2.0 * dt;
        if (dist <= step + 0.25) {
          npc.x = shop.sidewalkX;
          npc.z = shop.sidewalkZ;
          npc.visibility = 1;
          npc.state = 'walking';
          npc.shopId = null;
          npc.targetShop = null;
          npc.shopCooldown = 14 + Math.random() * 18;
        } else {
          npc.x += (dx / dist) * step;
          npc.z += (dz / dist) * step;
          npc.speed = 2.0;
          npc.visibility = Math.max(0.1, Math.min(1, 1 - dist / 4.2));
        }
        continue;
      }

      if (npc.state === 'idle') {
        npc.speed = 0;
        npc.stateTimer -= dt;
        if (npc.stateTimer <= 0) {
          npc.state = 'walking';
          npc.speed = 2.3 + Math.random() * 0.6;
        }
        continue;
      }

      // Standard walking (pedestrian) or riding (cyclist/scooterist)
      const isRider = npc.state === 'riding' && npc.vehicleType !== null;
      const loops = isRider ? VEHICLE_ROAD_LOOPS : PEDESTRIAN_LOOPS;
      const loop = loops[npc.loopIdx % loops.length];
      const target = loop[npc.waypointIdx % loop.length];

      const dx = target.x - npc.x;
      const dz = target.z - npc.z;
      const dist = Math.hypot(dx, dz);
      let moveSpeed = isRider
        ? npc.vehicleType === 'scooter'
          ? 9.5
          : 7.2
        : 2.45;

      // GTA-style confrontation: if a player on foot blocks/approaches a rider, the rider brakes so the player can steal it!
      if (isRider) {
        for (const p of this.players.values()) {
          if (p.isDead || p.activeVehicle) continue;
          const pd = Math.hypot(p.x - npc.x, p.z - npc.z);
          if (pd < 5.5) {
            moveSpeed = 0.6;
            break;
          } else if (pd < 9.5) {
            moveSpeed *= 0.3;
            break;
          }
        }
      }

      npc.speed = moveSpeed;
      npc.visibility = 1;

      if (dist < 1.2) {
        npc.waypointIdx = (npc.waypointIdx + 1) % loop.length;
        // Pedestrians occasionally idle at corners
        if (!isRider && Math.random() < 0.22) {
          npc.state = 'idle';
          npc.stateTimer = 2.2 + Math.random() * 3.0;
          continue;
        }
      } else {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        // Soft separation from other NPCs to avoid clumping
        let avoidX = 0;
        let avoidZ = 0;
        for (let j = 0; j < this.npcs.length; j++) {
          if (i === j) continue;
          const other = this.npcs[j];
          if (other.state === 'in_shop' || other.state === 'dead') continue;
          const odx = npc.x - other.x;
          const odz = npc.z - other.z;
          const odSq = odx * odx + odz * odz;
          const minSep = isRider ? 3.2 : 1.4;
          if (odSq > 0.001 && odSq < minSep * minSep) {
            const od = Math.sqrt(odSq);
            const push = (minSep - od) / minSep;
            avoidX += (odx / od) * push * 1.4;
            avoidZ += (odz / od) * push * 1.4;
          }
        }
        const vx = dirX * moveSpeed + avoidX;
        const vz = dirZ * moveSpeed + avoidZ;
        npc.yaw = Math.atan2(vx, vz);
        const resolved = resolveObstacleAvoidance(
          npc.x + vx * dt,
          npc.z + vz * dt,
          isRider ? 0.65 : 0.45,
        );
        npc.x = resolved.x;
        npc.z = resolved.z;
      }

      // Pedestrians near Shopping Street peel off into real shop doors!
      if (!isRider) {
        npc.shopCooldown -= dt;
        if (npc.shopCooldown <= 0) {
          const shop = findNearestShop(npc.x, npc.z, 5.2);
          if (shop && Math.random() < 0.45) {
            npc.targetShop = shop;
            npc.shopId = shop.id;
            npc.state = 'entering_shop';
          } else {
            npc.shopCooldown = 5 + Math.random() * 8;
          }
        }
      }
    }
  }

  private tickWantedAndPoliceSpawns(dt: number): void {
    // Clean up dead police units after death animation
    for (let i = this.police.length - 1; i >= 0; i--) {
      if (this.police[i].state === 'dead') {
        this.police[i].despawnTimer -= dt;
        if (this.police[i].despawnTimer <= 0) {
          this.police.splice(i, 1);
        }
      }
    }

    for (const player of this.players.values()) {
      if (player.isDead || player.stars <= 0) {
        player.evading = false;
        player.evadeTimer = 0;
        continue;
      }

      // Check closest alive police unit targeting this player for escape / star decay
      let closestPoliceDist = Infinity;
      for (let i = 0; i < this.police.length; i++) {
        const u = this.police[i];
        if (u.state === 'dead' || u.targetPlayerId !== player.playerId) continue;
        const d = Math.hypot(u.x - player.x, u.z - player.z);
        if (d < closestPoliceDist) closestPoliceDist = d;
      }

      if (closestPoliceDist > EVADE_DISTANCE) {
        player.evading = true;
        player.evadeTimer += dt;
        if (player.evadeTimer >= STAR_DECAY_SECONDS) {
          player.evadeTimer = 0;
          const nextStar = Math.max(0, player.stars - 1) as 0 | 1 | 2 | 3 | 4 | 5;
          player.stars = nextStar;
          // Lower crimePoints to match new star tier
          const starThresholds = [0, 25, 55, 105, 160, 225];
          player.crimePoints = starThresholds[nextStar];
          if (nextStar === 0) {
            player.evading = false;
            player.policeKills = 0;
            player.civilianKills = 0;
            this.retargetOrDespawnPoliceFor(player.playerId);
            this.callbacks.onSendCrimeNotice(
              player.playerId,
              'ESCAPED THE POLICE',
              'You lost the Sakura Police! Wanted level cleared.',
              'escaped',
            );
            continue;
          } else {
            this.callbacks.onSendCrimeNotice(
              player.playerId,
              'HEAT COOLING DOWN',
              `Wanted level dropped to ${nextStar}★ — stay hidden to clear pursuit.`,
              'escaped',
            );
          }
        }
      } else {
        player.evading = false;
        player.evadeTimer = Math.max(0, player.evadeTimer - dt * 2.5);
      }

      // Spawn required police units for this wanted player (strictly capped)
      const desired = desiredPoliceComposition(player.stars);
      const types: GtaPoliceUnitType[] = ['helicopter', 'car', 'cycle', 'foot'];
      for (const unitType of types) {
        const activeCount = this.police.filter(
          (u) =>
            u.state !== 'dead' &&
            u.targetPlayerId === player.playerId &&
            u.unitType === unitType &&
            !(unitType === 'foot' && u.fromCarId),
        ).length;

        const needed = desired[unitType] - activeCount;
        for (let k = 0; k < needed; k++) {
          if (this.police.length >= MAX_POLICE_GLOBAL) break;
          this.police.push(this.spawnPoliceUnit(unitType, player));
          if (unitType === 'helicopter') {
            this.callbacks.onSendCrimeNotice(
              player.playerId,
              '🚁 5★ POLICE HELICOPTER OVERHEAD!',
              'Tokyo Metropolitan Police Chopper is chasing you from the sky — look up!',
              'wanted',
            );
          }
        }
      }
    }

    // Despawn any police whose target is no longer wanted or disconnected
    for (let i = this.police.length - 1; i >= 0; i--) {
      const u = this.police[i];
      if (u.state === 'dead') continue;
      const target = this.players.get(u.targetPlayerId);
      if (!target || target.isDead || target.stars <= 0) {
        this.retargetOrDespawnPoliceFor(u.targetPlayerId);
        break;
      }
    }
  }

  private spawnPoliceUnit(
    unitType: GtaPoliceUnitType,
    target: ConnectedPlayer,
    overridePos?: { x: number; z: number },
    fromCarId?: string,
  ): InternalPolice {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist =
      unitType === 'helicopter' ? 32 : unitType === 'car' ? 36 : unitType === 'cycle' ? 28 : 22;
    const rawX = overridePos ? overridePos.x : target.x + Math.cos(angle) * spawnDist;
    const rawZ = overridePos ? overridePos.z : target.z + Math.sin(angle) * spawnDist;
    const pos = unitType === 'helicopter' ? { x: rawX, z: rawZ } : resolveObstacleAvoidance(rawX, rawZ, 1.1);
    const yaw = Math.atan2(target.x - pos.x, target.z - pos.z);

    const maxHp =
      unitType === 'helicopter' ? 380 : unitType === 'car' ? 220 : unitType === 'cycle' ? 100 : 95;
    const speed =
      unitType === 'helicopter'
        ? 24
        : unitType === 'car'
          ? 17 + target.stars * 2.1
          : unitType === 'cycle'
            ? 12.2
            : 7.4 + target.stars * 0.42;

    return {
      id: `pol_${this.nextEntitySeq++}`,
      unitType,
      targetPlayerId: target.playerId,
      state: unitType === 'helicopter' ? 'orbiting' : 'chasing',
      x: pos.x,
      y: unitType === 'helicopter' ? Math.max(15, target.y + 16) : 0,
      z: pos.z,
      yaw,
      hp: maxHp,
      maxHp,
      sirenOn: unitType === 'car' || unitType === 'helicopter',
      lastFireAt: 0,
      speed,
      fireCooldown: fromCarId ? 0.65 + Math.random() * 0.45 : 1.15 + Math.random() * 0.75,
      rocketCooldown: 4.5,
      orbitAngle: angle,
      arrestProgress: 0,
      despawnTimer: 0,
      officersDeployed: false,
      deployTimer: 0.45,
      fromCarId,
    };
  }

  private deployOfficersFromCar(car: InternalPolice, target: ConnectedPlayer): void {
    car.officersDeployed = true;
    const aliveFootForPlayer = this.police.filter(
      (u) =>
        u.state !== 'dead' &&
        u.targetPlayerId === target.playerId &&
        u.unitType === 'foot',
    ).length;

    const maxFootPerPlayer = target.stars >= 4 ? 5 : 4;
    const slots = Math.min(2, maxFootPerPlayer - aliveFootForPlayer);
    if (slots <= 0) return;

    // Spawn officers right outside the car's left & right doors!
    const perpX = Math.cos(car.yaw);
    const perpZ = -Math.sin(car.yaw);
    const sides = slots >= 2 ? [-2.15, 2.15] : [2.15];
    for (const side of sides) {
      if (this.police.length >= MAX_POLICE_GLOBAL) break;
      const ox = car.x + perpX * side;
      const oz = car.z + perpZ * side;
      this.police.push(this.spawnPoliceUnit('foot', target, { x: ox, z: oz }, car.id));
    }
  }

  private tickPoliceAi(dt: number, now: number): void {
    for (let i = 0; i < this.police.length; i++) {
      const unit = this.police[i];
      if (unit.state === 'dead') continue;

      const target = this.players.get(unit.targetPlayerId);
      if (!target || target.isDead || target.stars <= 0) continue;

      const dx = target.x - unit.x;
      const dz = target.z - unit.z;
      const horizDist = Math.hypot(dx, dz);

      if (unit.unitType === 'helicopter') {
        // 5-Star Police Helicopter swoops dramatically overhead at low visible altitude!
        unit.orbitAngle += dt * 0.62;
        const desiredOrbitR = 19.5;
        const goalX = target.x + Math.cos(unit.orbitAngle) * desiredOrbitR;
        const goalZ = target.z + Math.sin(unit.orbitAngle) * desiredOrbitR;
        const goalY = Math.max(13.5, target.y + 14.5 + Math.sin(unit.orbitAngle * 1.4) * 1.8);

        const gx = goalX - unit.x;
        const gy = goalY - unit.y;
        const gz = goalZ - unit.z;
        const gLen = Math.hypot(gx, gy, gz) || 1;
        const step = Math.min(gLen, unit.speed * dt);
        unit.x += (gx / gLen) * step;
        unit.y += (gy / gLen) * step;
        unit.z += (gz / gLen) * step;
        unit.yaw = Math.atan2(dx, dz);
        unit.state = 'orbiting';

        unit.fireCooldown -= dt;
        if (unit.fireCooldown <= 0 && horizDist < 68) {
          unit.fireCooldown = 0.85;
          unit.lastFireAt = now;
          this.firePoliceProjectile(unit, target, 'bullet', 44, 6, 0);
        }

        unit.rocketCooldown -= dt;
        if (unit.rocketCooldown <= 0 && horizDist < 72) {
          unit.rocketCooldown = 5.2;
          unit.lastFireAt = now;
          this.firePoliceProjectile(unit, target, 'rocket', 27, 18, 6.5);
        }
        continue;
      }

      // Police Patrol Car: Chases player, brakes to a halt, and DEPLOYS foot officers (NEVER fires from inside car!)
      if (unit.unitType === 'car') {
        const stopDist = 16.0;
        const reengageDist = 42.0;

        if (unit.officersDeployed && horizDist > reengageDist) {
          const crewAlive = this.police.some(
            (u) => u.state !== 'dead' && u.fromCarId === unit.id,
          );
          if (!crewAlive) {
            unit.officersDeployed = false;
            unit.deployTimer = 0.45;
          }
        }

        if (!unit.officersDeployed && horizDist > stopDist) {
          unit.state = 'chasing';
          const dirX = dx / (horizDist || 1);
          const dirZ = dz / (horizDist || 1);
          let sepX = 0;
          let sepZ = 0;
          for (let j = 0; j < this.police.length; j++) {
            if (i === j) continue;
            const o = this.police[j];
            if (o.state === 'dead' || o.unitType !== 'car') continue;
            const odx = unit.x - o.x;
            const odz = unit.z - o.z;
            const odSq = odx * odx + odz * odz;
            if (odSq > 0.001 && odSq < 36) {
              const od = Math.sqrt(odSq);
              sepX += (odx / od) * (6.0 - od) * 1.9;
              sepZ += (odz / od) * (6.0 - od) * 1.9;
            }
          }
          const carSpeed = 17.0 + target.stars * 2.1;
          const vx = dirX * carSpeed + sepX;
          const vz = dirZ * carSpeed + sepZ;
          unit.yaw = Math.atan2(vx, vz);
          const nextPos = resolveObstacleAvoidance(
            unit.x + vx * dt,
            unit.z + vz * dt,
            1.5,
          );
          unit.x = nextPos.x;
          unit.z = nextPos.z;
          unit.y = Math.max(0, target.y * 0.1);
        } else if (!unit.officersDeployed) {
          // Car has pulled up — brake to stop and deploy Metropolitan Officers out the doors!
          unit.state = 'engaging';
          unit.deployTimer = (unit.deployTimer ?? 0.45) - dt;
          if (unit.deployTimer <= 0) {
            this.deployOfficersFromCar(unit, target);
          }
        } else {
          // Parked patrol car with sirens blazing while dismounted officers engage on foot
          unit.state = 'engaging';
        }
        continue;
      }

      // Ground Police Officers (Foot & Cycle): Chase on foot/cycle and fire pistols cleanly!
      const preferredDist = unit.unitType === 'cycle' ? 9.0 : 8.5;
      const aggroSpeed =
        unit.unitType === 'cycle'
          ? 12.2 + target.stars * 0.5
          : 7.4 + target.stars * 0.45;

      if (horizDist > preferredDist) {
        unit.state = 'chasing';
        const dirX = dx / (horizDist || 1);
        const dirZ = dz / (horizDist || 1);

        let sepX = 0;
        let sepZ = 0;
        for (let j = 0; j < this.police.length; j++) {
          if (i === j) continue;
          const o = this.police[j];
          if (o.state === 'dead' || o.unitType === 'helicopter') continue;
          const odx = unit.x - o.x;
          const odz = unit.z - o.z;
          const odSq = odx * odx + odz * odz;
          const minSep = o.unitType === 'car' ? 3.4 : 2.1;
          if (odSq > 0.001 && odSq < minSep * minSep) {
            const od = Math.sqrt(odSq);
            sepX += (odx / od) * (minSep - od) * 1.8;
            sepZ += (odz / od) * (minSep - od) * 1.8;
          }
        }

        const vx = dirX * aggroSpeed + sepX;
        const vz = dirZ * aggroSpeed + sepZ;
        unit.yaw = Math.atan2(vx, vz);
        const nextPos = resolveObstacleAvoidance(
          unit.x + vx * dt,
          unit.z + vz * dt,
          0.55,
        );
        unit.x = nextPos.x;
        unit.z = nextPos.z;
        unit.y = Math.max(0, target.y * 0.1);
      } else {
        unit.yaw = Math.atan2(dx, dz);
        unit.state = horizDist < 2.8 && target.stars <= 2 ? 'arresting' : 'engaging';
      }

      // Close-range arrest baton / takedown at 1-2 stars if foot officer catches player
      if (unit.unitType === 'foot' && horizDist < 2.6) {
        unit.arrestProgress += dt;
        if (unit.arrestProgress >= 1.25) {
          unit.arrestProgress = 0;
          this.callbacks.onSendPlayerDamage(target.playerId, {
            amount: target.stars <= 2 ? 10 : 14,
            sourceKind: 'police_arrest',
            sourceUnitId: unit.id,
            attackerName: 'Metropolitan Officer',
            weaponName: 'Police Baton / Arrest',
          });
        }
      } else {
        unit.arrestProgress = Math.max(0, unit.arrestProgress - dt);
      }

      // On-foot / cycle police gunfire (balanced so players can survive shootouts & reach 5★!)
      unit.fireCooldown -= dt;
      const engageRange = 28;
      if (unit.fireCooldown <= 0 && horizDist <= engageRange) {
        const baseInterval = Math.max(1.15, 2.25 - target.stars * 0.2);
        unit.fireCooldown = baseInterval + Math.random() * 0.45;
        unit.lastFireAt = now;
        const dmg = target.stars >= 3 ? 7 : 5;
        this.firePoliceProjectile(unit, target, 'bullet', 36, dmg, 0);
      }
    }
  }

  private firePoliceProjectile(
    unit: InternalPolice,
    target: ConnectedPlayer,
    kind: 'bullet' | 'rocket',
    speed: number,
    damage: number,
    splashRadius: number,
  ): void {
    const startY = unit.unitType === 'helicopter' ? unit.y - 1.4 : unit.unitType === 'car' ? 1.5 : 1.35;
    const targetY = target.y + 1.15;
    // Slight realistic inaccuracy so players can weave, dodge & take cover
    const jitter = kind === 'rocket' ? 1.8 : 1.15;
    const tx = target.x + (Math.random() - 0.5) * jitter;
    const ty = targetY + (Math.random() - 0.5) * 0.45;
    const tz = target.z + (Math.random() - 0.5) * jitter;

    const dx = tx - unit.x;
    const dy = ty - startY;
    const dz = tz - unit.z;
    const len = Math.hypot(dx, dy, dz) || 1;

    this.projectiles.push({
      id: `prj_${this.nextEntitySeq++}`,
      kind,
      ownerUnitId: unit.id,
      targetPlayerId: target.playerId,
      x: unit.x,
      y: startY,
      z: unit.z,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      vz: (dz / len) * speed,
      ttl: kind === 'rocket' ? 4.2 : 1.9,
      damage,
      splashRadius,
    });

    if (this.projectiles.length > 36) {
      this.projectiles.shift();
    }
  }

  private tickProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const target = this.players.get(p.targetPlayerId);
      let impacted = false;

      if (target && !target.isDead) {
        const hitDist = Math.hypot(p.x - target.x, p.y - (target.y + 1.1), p.z - target.z);
        if (hitDist <= (p.kind === 'rocket' ? 2.6 : 1.55)) {
          impacted = true;
          if (p.kind === 'rocket') {
            this.spawnExplosion(p.x, Math.max(0.4, p.y), p.z, p.splashRadius);
          }
          this.callbacks.onSendPlayerDamage(target.playerId, {
            amount: p.damage,
            sourceKind: p.kind === 'rocket' ? 'heli_rocket' : p.ownerUnitId ? 'police_bullet' : 'heli_bullet',
            sourceUnitId: p.ownerUnitId,
            attackerName: p.kind === 'rocket' ? '5★ Police Gunship' : 'Sakura Police',
            weaponName: p.kind === 'rocket' ? 'Heli Rocket Launcher' : 'Service Carbine',
            explosionX: p.kind === 'rocket' ? p.x : undefined,
            explosionY: p.kind === 'rocket' ? Math.max(0.4, p.y) : undefined,
            explosionZ: p.kind === 'rocket' ? p.z : undefined,
          });
        }
      }

      // Rocket ground detonation splash
      if (!impacted && p.kind === 'rocket' && p.y <= 0.45) {
        impacted = true;
        this.spawnExplosion(p.x, 0.45, p.z, p.splashRadius);
        if (target && !target.isDead) {
          const splashDist = Math.hypot(p.x - target.x, p.z - target.z);
          if (splashDist <= p.splashRadius) {
            const falloff = 1 - (splashDist / p.splashRadius) * 0.6;
            this.callbacks.onSendPlayerDamage(target.playerId, {
              amount: Math.max(8, Math.round(p.damage * falloff)),
              sourceKind: 'heli_rocket',
              sourceUnitId: p.ownerUnitId,
              attackerName: '5★ Police Gunship',
              weaponName: 'Heli Rocket Splash',
              explosionX: p.x,
              explosionY: 0.45,
              explosionZ: p.z,
            });
          }
        }
      }

      if (impacted || p.ttl <= 0 || p.y < -2) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  public getSnapshot(settings: GtaSettings): GtaWorldSnapshot {
    const wantedByPlayer: Record<string, GtaPlayerWantedSnapshot> = {};
    let wantedPlayers = 0;
    for (const p of this.players.values()) {
      if (p.stars > 0) wantedPlayers++;
      wantedByPlayer[p.playerId] = {
        playerId: p.playerId,
        displayName: p.displayName,
        crimePoints: p.crimePoints,
        stars: p.stars,
        evading: p.evading,
        decayProgress: p.evading ? Math.min(1, p.evadeTimer / STAR_DECAY_SECONDS) : 0,
        bustedCount: p.bustedCount,
        policeKills: p.policeKills,
        civilianKills: p.civilianKills,
        thefts: p.thefts,
      };
    }

    let pedestrians = 0;
    let riders = 0;
    const npcs: GtaNpcSnapshot[] = this.npcs.map((n) => {
      if (n.vehicleType) riders++;
      else pedestrians++;
      return {
        id: n.id,
        kind: n.kind,
        name: n.name,
        state: n.state,
        x: Math.round(n.x * 100) / 100,
        y: Math.round(n.y * 100) / 100,
        z: Math.round(n.z * 100) / 100,
        yaw: Math.round(n.yaw * 1000) / 1000,
        speed: Math.round(n.speed * 10) / 10,
        hp: n.hp,
        maxHp: n.maxHp,
        skinHex: n.skinHex,
        shirtHex: n.shirtHex,
        pantsHex: n.pantsHex,
        hairHex: n.hairHex,
        vehicleType: n.vehicleType,
        vehicleColorHex: n.vehicleColorHex,
        shopId: n.shopId,
        visibility: Math.round(n.visibility * 100) / 100,
      };
    });

    const police: GtaPoliceSnapshot[] = this.police.map((u) => ({
      id: u.id,
      unitType: u.unitType,
      targetPlayerId: u.targetPlayerId,
      state: u.state,
      x: Math.round(u.x * 100) / 100,
      y: Math.round(u.y * 100) / 100,
      z: Math.round(u.z * 100) / 100,
      yaw: Math.round(u.yaw * 1000) / 1000,
      hp: u.hp,
      maxHp: u.maxHp,
      sirenOn: u.sirenOn,
      lastFireAt: u.lastFireAt,
    }));

    const projectiles: GtaProjectileSnapshot[] = this.projectiles.map((p) => ({
      id: p.id,
      kind: p.kind,
      ownerUnitId: p.ownerUnitId,
      targetPlayerId: p.targetPlayerId,
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
      z: Math.round(p.z * 100) / 100,
      vx: Math.round(p.vx * 10) / 10,
      vy: Math.round(p.vy * 10) / 10,
      vz: Math.round(p.vz * 10) / 10,
    }));

    return {
      serverTime: Date.now(),
      gtaMode: settings.gtaMode,
      npcs,
      police,
      projectiles,
      explosions: this.explosions,
      wantedByPlayer,
      counts: {
        pedestrians,
        riders,
        police: police.length,
        wantedPlayers,
      },
    };
  }
}
