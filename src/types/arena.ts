import type { AnimationName } from './rig';

export type AppMode =
  | 'lobby'
  | 'character'
  | 'studio'
  | 'royale'
  | 'topup'
  | 'arena'
  | 'dead'
  | 'profile'
  | 'about';

export type ArenaWeaponId = 'surgeGun' | 'surgeBlaster' | 'scissors';

export type CameraPerspective = 'tpp' | 'fpp';

export type BotBehaviorMode = 'combat' | 'aggressive' | 'dummy';

export interface ArenaWeaponSpec {
  id: ArenaWeaponId;
  slot: 1 | 2 | 3;
  name: string;
  shortName: string;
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
  accentHex: string;
}

export const ARENA_WEAPONS: Record<ArenaWeaponId, ArenaWeaponSpec> = {
  surgeGun: {
    id: 'surgeGun',
    slot: 1,
    name: 'MED-50 Surge AR',
    shortName: 'MED-50 AR',
    role: 'Syringe AR',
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
  scissors: {
    id: 'scissors',
    slot: 3,
    name: 'Surge Scissors',
    shortName: 'Scissors',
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
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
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
  resetMatch: () => void;
  requestPointerLock: () => void;
}
