import type { AnimationName } from './rig';

export type AppMode =
  | 'lobby'
  | 'character'
  | 'studio'
  | 'royale'
  | 'topup'
  | 'arena'
  | 'dead'
  | 'vikiki'
  | 'mall'
  | 'profile'
  | 'about';

export type ArenaWeaponId = 'surgeGun' | 'surgeBlaster' | 'surgeSmg' | 'surgeShotgun' | 'scissors';

export type SakuraVehicleId = 'cycle' | 'scooter' | 'hoverboard' | 'supercar';

export interface SakuraVehicleSpec {
  id: SakuraVehicleId;
  name: string;
  shortName: string;
  unlockLevel: number;
  maxSpeed: number; // world units/sec
  boostSpeed: number; // world units/sec when boosting
  accel: number;
  turnRate: number;
  cameraDist: number;
  collisionRadius: number;
  accentHex: string;
  tagline: string;
}

export const SAKURA_VEHICLES: Record<SakuraVehicleId, SakuraVehicleSpec> = {
  cycle: {
    id: 'cycle',
    name: 'Sakura Street Cycle',
    shortName: 'Cycle',
    unlockLevel: 1,
    maxSpeed: 18.5,
    boostSpeed: 23.0,
    accel: 10.5,
    turnRate: 13.0,
    cameraDist: 5.1,
    collisionRadius: 0.62,
    accentHex: '#f472b6',
    tagline: 'Nimble street BMX cruiser',
  },
  scooter: {
    id: 'scooter',
    name: 'Neon Drift Scooter',
    shortName: 'Scooter',
    unlockLevel: 12,
    maxSpeed: 25.0,
    boostSpeed: 31.0,
    accel: 11.5,
    turnRate: 12.0,
    cameraDist: 5.4,
    collisionRadius: 0.68,
    accentHex: '#22d3ee',
    tagline: 'Cyber underglow street drifter',
  },
  hoverboard: {
    id: 'hoverboard',
    name: 'Cyber Hoverboard',
    shortName: 'Hoverboard',
    unlockLevel: 20,
    maxSpeed: 32.5,
    boostSpeed: 40.0,
    accel: 12.5,
    turnRate: 11.5,
    cameraDist: 5.7,
    collisionRadius: 0.72,
    accentHex: '#a855f7',
    tagline: 'Anti-gravity plasma glider',
  },
  supercar: {
    id: 'supercar',
    name: 'Sakura Apex Supercar',
    shortName: 'Supercar',
    unlockLevel: 35,
    maxSpeed: 44.0,
    boostSpeed: 55.0,
    accel: 11.0,
    turnRate: 9.5,
    cameraDist: 7.4,
    collisionRadius: 1.15,
    accentHex: '#f43f5e',
    tagline: 'Widebody open-top V12 hypercar',
  },
};

export const SAKURA_VEHICLE_LIST: SakuraVehicleSpec[] = [
  SAKURA_VEHICLES.cycle,
  SAKURA_VEHICLES.scooter,
  SAKURA_VEHICLES.hoverboard,
  SAKURA_VEHICLES.supercar,
];

export type CameraPerspective = 'tpp' | 'fpp';

export type BotBehaviorMode = 'combat' | 'aggressive' | 'dummy';

export interface ArenaWeaponSpec {
  id: ArenaWeaponId;
  slot: 1 | 2 | 3;
  name: string;
  shortName: string;
  mobileBadge: string;
  role: string;
  magSize: number;
  fireInterval: number; // seconds between shots/swings
  damage: number;
  headMultiplier: number;
  reloadTime: number; // seconds
  range: number;
  adsFov: number;
  secondaryScopeFov?: number;
  hasScope: boolean;
  isMelee: boolean;
  pellets?: number;
  spreadRad?: number;
  accentHex: string;
}

export const ARENA_WEAPONS: Record<ArenaWeaponId, ArenaWeaponSpec> = {
  surgeGun: {
    id: 'surgeGun',
    slot: 1,
    name: 'MED-50 Surge AR',
    shortName: 'MED-50 AR',
    mobileBadge: 'AR',
    role: 'Assault Rifle',
    magSize: 32,
    fireInterval: 0.105,
    damage: 22,
    headMultiplier: 1.65,
    reloadTime: 1.45,
    range: 165,
    adsFov: 46,
    hasScope: true,
    isMelee: false,
    accentHex: '#38bdf8',
  },
  surgeBlaster: {
    id: 'surgeBlaster',
    slot: 2,
    name: 'AMP-10 Surge Sniper',
    shortName: 'AMP-10 Sniper',
    mobileBadge: 'SNP',
    role: '1-Shot Sniper',
    magSize: 6,
    fireInterval: 0.92,
    damage: 120,
    headMultiplier: 2.0,
    reloadTime: 2.05,
    range: 260,
    adsFov: 22,
    secondaryScopeFov: 10,
    hasScope: true,
    isMelee: false,
    accentHex: '#60a5fa',
  },
  surgeSmg: {
    id: 'surgeSmg',
    slot: 1,
    name: 'VX-9 Rapid SMG',
    shortName: 'VX-9 SMG',
    mobileBadge: 'SMG',
    role: 'Rapid CQB SMG',
    magSize: 40,
    fireInterval: 0.062,
    damage: 15,
    headMultiplier: 1.55,
    reloadTime: 1.15,
    range: 110,
    adsFov: 52,
    hasScope: true,
    isMelee: false,
    spreadRad: 0.02,
    accentHex: '#f59e0b',
  },
  surgeShotgun: {
    id: 'surgeShotgun',
    slot: 2,
    name: 'M12 Trench Shotgun',
    shortName: 'M12 Shotgun',
    mobileBadge: 'SHT',
    role: 'Pump Shotgun',
    magSize: 8,
    fireInterval: 0.78,
    damage: 20, // x7 pellets = 140 max point-blank!
    headMultiplier: 1.35,
    reloadTime: 1.75,
    range: 46,
    adsFov: 56,
    hasScope: true,
    isMelee: false,
    pellets: 7,
    spreadRad: 0.068,
    accentHex: '#ef4444',
  },
  scissors: {
    id: 'scissors',
    slot: 3,
    name: 'Surge Scissors',
    shortName: 'Scissors',
    mobileBadge: 'MEL',
    role: '1-Shot Melee',
    magSize: 0,
    fireInterval: 0.34,
    damage: 120,
    headMultiplier: 1.5,
    reloadTime: 0,
    range: 3.4,
    adsFov: 60,
    hasScope: false,
    isMelee: true,
    accentHex: '#22d3ee',
  },
};

export const ARENA_WEAPON_LIST: ArenaWeaponSpec[] = [
  ARENA_WEAPONS.surgeGun,
  ARENA_WEAPONS.surgeBlaster,
  ARENA_WEAPONS.scissors,
];

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  isHeadshot: boolean;
  timestamp: number;
}

export interface FastTravelSpot {
  id: string;
  name: string;
  icon: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isPvp?: boolean;
}

export interface ArenaHudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  kills: number;
  deaths: number;
  streak: number;
  weapon: ArenaWeaponId;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  perspective: CameraPerspective;
  isAiming: boolean;
  scopeBlend: number; // 0..1 smooth zoom progress
  scopeZoomIndex: 0 | 1; // 0 = 2.5x, 1 = 5.0x
  isSliding: boolean;
  isAirborne: boolean;
  spreadPx: number;
  botCount: number;
  botMode: BotBehaviorMode;
  abilityCooldown: number; // seconds remaining (0 = ready)
  abilityMaxCooldown: number;
  showcaseEmote: AnimationName | null;
  hitMarker: 'none' | 'body' | 'head' | 'kill';
  damageFlash: number; // 0..1 red vignette when hit
  pointerLocked: boolean;
  killFeed: KillFeedEntry[];
  // Sakura Village + Hospital PVP Zone state
  inPvpZone: boolean;
  zoneName: string;
  isDead: boolean;
  respawnTimer: number;
  respawnDuration: number;
  killerName: string | null;
  killerWeapon: string | null;
  killerIsBot: boolean;
  killerWasHeadshot: boolean;
  isRidingMetro: boolean;
  isSeatedInMetro: boolean;
  metroPrompt: string | null;
  activeVehicle?: SakuraVehicleId | null;
  vehicleSpeedKmh?: number;
  vehicleBoosting?: boolean;
  isAdminFlying?: boolean;
  zoneToast: string | null;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  trainX: number;
  trainZ: number;
}

export interface ArenaCommandBridge {
  spawnBots: (count: number) => void;
  clearBots: () => void;
  setBotMode: (mode: BotBehaviorMode) => void;
  selectWeapon: (weapon: ArenaWeaponId) => void;
  cycleWeapon: () => void;
  setPerspective: (perspective: CameraPerspective) => void;
  togglePerspective: () => void;
  triggerJump: () => void;
  setFireHeld: (active: boolean) => void;
  toggleAim: () => void;
  triggerSlide: () => void;
  triggerHeavyMelee: () => void;
  triggerReload: () => void;
  triggerSurgeAbility: () => void;
  triggerShowcaseEmote: (anim: AnimationName | null) => void;
  selectVehicle?: (vehicle: SakuraVehicleId | null) => void;
  setVehicleBoostHeld?: (active: boolean) => void;
  triggerGtaSteal?: () => void;
  mountGtaStolenVehicle?: (vehicle: 'cycle' | 'scooter') => void;
  toggleAdminFly?: () => void;
  setFlyVertical?: (dir: -1 | 0 | 1) => void;
  resetPlayer: () => void;
  respawnNow: () => void;
  teleportToSpot: (spotId: string) => void;
  toggleMetroRide: () => void;
  toggleMetroSit: () => void;
  drawMinimap: (canvas: HTMLCanvasElement) => void;
  requestPointerLock: () => void;
}

export type DeadTdmTeam = 'blue' | 'red';

export interface DeadTdmKillEntry {
  id: number;
  killer: string;
  killerTeam: DeadTdmTeam;
  victim: string;
  victimTeam: DeadTdmTeam;
  weapon: string;
  isHeadshot: boolean;
  timestamp: number;
}

export interface DeadTdmNearbyPickup {
  id: string;
  label: string;
  kind: 'table' | 'drop' | 'grenade';
  weapon?: ArenaWeaponId;
}

export interface DeadTdmHudSnapshot {
  blueScore: number;
  redScore: number;
  targetKills: number;
  winner: DeadTdmTeam | null;
  matchElapsedSec: number;
  hp: number;
  maxHp: number;
  stamina: number;
  kills: number;
  deaths: number;
  headshots: number;
  streak: number;
  bestStreak: number;
  weapon: ArenaWeaponId;
  primarySlotWeapon: ArenaWeaponId;
  secondarySlotWeapon: ArenaWeaponId;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
  grenades: number;
  maxGrenades: number;
  grenadeCooldown: number;
  nearbyPickup: DeadTdmNearbyPickup | null;
  pickupToast: string | null;
  perspective: CameraPerspective;
  isAiming: boolean;
  scopeBlend: number;
  scopeZoomIndex: 0 | 1;
  isSliding: boolean;
  spreadPx: number;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  hitMarker: 'none' | 'body' | 'head' | 'kill';
  damageFlash: number;
  pointerLocked: boolean;
  isDead: boolean;
  respawnTimer: number;
  respawnDuration: number;
  killerName: string | null;
  killerWeapon: string | null;
  killerWasHeadshot: boolean;
  killFeed: DeadTdmKillEntry[];
}

export interface DeadTdmCommandBridge {
  selectWeapon: (weapon: ArenaWeaponId) => void;
  cycleWeapon: () => void;
  togglePerspective: () => void;
  triggerJump: () => void;
  setFireHeld: (active: boolean) => void;
  toggleAim: () => void;
  triggerSlide: () => void;
  triggerReload: () => void;
  triggerSurgeAbility: () => void;
  throwGrenade: () => void;
  interactPickup: () => void;
  resetMatch: () => void;
  requestPointerLock: () => void;
}
