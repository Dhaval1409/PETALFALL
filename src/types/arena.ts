import type { AnimationName } from './rig';

export type AppMode =
  | 'home'
  | 'lobby'
  | 'character'
  | 'studio'
  | 'royale'
  | 'topup'
  | 'arena'
  | 'dead'
  | 'vikiki'
  | 'mall'
  | 'spellbound'
  | 'profile'
  | 'about';

export type ArenaWeaponId = 'surgeGun' | 'surgeBlaster' | 'surgeSmg' | 'surgeShotgun' | 'scissors';

export type SakuraVehicleId = 'cycle' | 'scooter' | 'hoverboard' | 'gtr' | 'mustang' | 'supercar';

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
  /** True for realistic closed-cabin coupes where the player drives from inside the tinted cabin */
  hideDriver?: boolean;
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
  gtr: {
    id: 'gtr',
    name: 'Nissan Skyline R34 GT-R',
    shortName: 'GT-R R34',
    unlockLevel: 25,
    maxSpeed: 45.0,
    boostSpeed: 57.0,
    accel: 11.8,
    turnRate: 10.2,
    cameraDist: 6.5,
    collisionRadius: 1.16,
    accentHex: '#1462e8',
    tagline: 'F&F Silver & Cobalt Blue JDM Coupe',
    hideDriver: true,
  },
  mustang: {
    id: 'mustang',
    name: 'Mustang · Muscle GT',
    shortName: 'Mustang',
    unlockLevel: 30,
    maxSpeed: 46.0,
    boostSpeed: 58.0,
    accel: 11.6,
    turnRate: 9.8,
    cameraDist: 6.7,
    collisionRadius: 1.18,
    accentHex: '#f5b82e',
    tagline: '3 Changeable Skins · Yellow / White SRT / Acid-Lime',
    hideDriver: true,
  },
  supercar: {
    id: 'supercar',
    name: 'Sakura Apex Supercar',
    shortName: 'Apex V12',
    unlockLevel: 35,
    maxSpeed: 44.0,
    boostSpeed: 55.0,
    accel: 11.0,
    turnRate: 9.5,
    cameraDist: 7.2,
    collisionRadius: 1.15,
    accentHex: '#f43f5e',
    tagline: 'Widebody open-top V12 hypercar',
  },
};

export const SAKURA_VEHICLE_LIST: SakuraVehicleSpec[] = [
  SAKURA_VEHICLES.cycle,
  SAKURA_VEHICLES.scooter,
  SAKURA_VEHICLES.hoverboard,
  SAKURA_VEHICLES.gtr,
  SAKURA_VEHICLES.mustang,
  SAKURA_VEHICLES.supercar,
];

export type CarModelFamily = 'skyline_r34' | 'muscle_gt' | 'apex';

export type CarSkinId =
  | 'skyline_ff_silver_blue'
  | 'muscle_bumblebee_yellow'
  | 'muscle_srt_white_red'
  | 'muscle_srt_acid_lime'
  | 'apex_crimson';

export type MustangSkinId =
  | 'muscle_bumblebee_yellow'
  | 'muscle_srt_white_red'
  | 'muscle_srt_acid_lime';

export interface CarSkinSpec {
  id: CarSkinId;
  vehicleId: Extract<SakuraVehicleId, 'gtr' | 'mustang' | 'supercar'>;
  family: CarModelFamily;
  familyLabel: string;
  name: string;
  shortName: string;
  tagline: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  headlightHex: string;
  outerHeadlightHex?: string;
  rimHex: string;
  caliperHex: string;
  underglowHex: string;
  hasSplitterStruts: boolean;
}

export const CAR_SKINS: Record<CarSkinId, CarSkinSpec> = {
  skyline_ff_silver_blue: {
    id: 'skyline_ff_silver_blue',
    vehicleId: 'gtr',
    family: 'skyline_r34',
    familyLabel: 'Nissan Skyline R34 GT-R',
    name: 'Skyline R34 · F&F Silver Blue',
    shortName: 'R34 Silver Blue',
    tagline: 'Metallic silver with twin cobalt hood stripes, intercooler & white GT wing',
    primaryHex: '#cfd7e2',
    secondaryHex: '#0f5ae6',
    accentHex: '#38bdf8',
    headlightHex: '#e0f2fe',
    rimHex: '#334155',
    caliperHex: '#f59e0b',
    underglowHex: '#1d6ef2',
    hasSplitterStruts: false,
  },
  muscle_bumblebee_yellow: {
    id: 'muscle_bumblebee_yellow',
    vehicleId: 'mustang',
    family: 'muscle_gt',
    familyLabel: 'Mustang · Muscle GT (3 Skins)',
    name: 'Mustang · Bumblebee Yellow',
    shortName: 'Bumblebee Yellow',
    tagline: 'Rally golden yellow with twin matte-black hood stripes & white halo rings',
    primaryHex: '#f3b124',
    secondaryHex: '#181b22',
    accentHex: '#fde047',
    headlightHex: '#ffffff',
    outerHeadlightHex: '#ffffff',
    rimHex: '#d8e0ea',
    caliperHex: '#d97706',
    underglowHex: '#f59e0b',
    hasSplitterStruts: false,
  },
  muscle_srt_white_red: {
    id: 'muscle_srt_white_red',
    vehicleId: 'mustang',
    family: 'muscle_gt',
    familyLabel: 'Mustang · Muscle GT (3 Skins)',
    name: 'Mustang · White Carbon SRT',
    shortName: 'White Red SRT',
    tagline: 'Pearl white with black/crimson band, amber+white quad halos & red carbon splitter',
    primaryHex: '#eef3f8',
    secondaryHex: '#10131a',
    accentHex: '#e11d48',
    headlightHex: '#ff7a18',
    outerHeadlightHex: '#f8fafc',
    rimHex: '#141821',
    caliperHex: '#e11d48',
    underglowHex: '#e11d48',
    hasSplitterStruts: true,
  },
  muscle_srt_acid_lime: {
    id: 'muscle_srt_acid_lime',
    vehicleId: 'mustang',
    family: 'muscle_gt',
    familyLabel: 'Mustang · Muscle GT (3 Skins)',
    name: 'Mustang · Acid-Lime Toxic SRT',
    shortName: 'Acid-Lime SRT',
    tagline: 'Neon acid-lime with black camo-splatter wrap, neon-green quad halos & carbon splitter',
    primaryHex: '#c5ff00',
    secondaryHex: '#0f1608',
    accentHex: '#4ade80',
    headlightHex: '#4ade80',
    outerHeadlightHex: '#4ade80',
    rimHex: '#12151b',
    caliperHex: '#a3e635',
    underglowHex: '#84cc16',
    hasSplitterStruts: true,
  },
  apex_crimson: {
    id: 'apex_crimson',
    vehicleId: 'supercar',
    family: 'apex',
    familyLabel: 'Sakura Apex V12',
    name: 'Sakura Apex · Crimson V12',
    shortName: 'Apex Crimson',
    tagline: 'Widebody open-top midnight-crimson hypercar with cyan pinstripes',
    primaryHex: '#e11d48',
    secondaryHex: '#0f172a',
    accentHex: '#38bdf8',
    headlightHex: '#38bdf8',
    rimHex: '#e2e8f0',
    caliperHex: '#ef4444',
    underglowHex: '#f43f5e',
    hasSplitterStruts: false,
  },
};

export const CAR_SKIN_LIST: CarSkinSpec[] = [
  CAR_SKINS.skyline_ff_silver_blue,
  CAR_SKINS.muscle_bumblebee_yellow,
  CAR_SKINS.muscle_srt_white_red,
  CAR_SKINS.muscle_srt_acid_lime,
  CAR_SKINS.apex_crimson,
];

export const MUSTANG_SKIN_LIST: CarSkinSpec[] = CAR_SKIN_LIST.filter(
  (s) => s.vehicleId === 'mustang',
);

export const GTR_SKIN_LIST: CarSkinSpec[] = CAR_SKIN_LIST.filter(
  (s) => s.vehicleId === 'gtr',
);

export const CAR_MODEL_FAMILIES: Array<{
  family: CarModelFamily;
  vehicleId: Extract<SakuraVehicleId, 'gtr' | 'mustang' | 'supercar'>;
  label: string;
  skins: CarSkinSpec[];
}> = [
  {
    family: 'skyline_r34',
    vehicleId: 'gtr',
    label: 'Nissan Skyline R34 GT-R',
    skins: GTR_SKIN_LIST,
  },
  {
    family: 'muscle_gt',
    vehicleId: 'mustang',
    label: 'Mustang · Muscle GT (3 Skins)',
    skins: MUSTANG_SKIN_LIST,
  },
  {
    family: 'apex',
    vehicleId: 'supercar',
    label: 'Sakura Apex V12',
    skins: CAR_SKIN_LIST.filter((s) => s.family === 'apex'),
  },
];

const CAR_SKIN_STORAGE_KEY = 'petalfall-car-skin-v1';
const MUSTANG_SKIN_STORAGE_KEY = 'petalfall-mustang-skin-v1';

export function loadSavedCarSkin(): CarSkinId {
  try {
    const raw = window.localStorage.getItem(CAR_SKIN_STORAGE_KEY);
    if (raw && raw in CAR_SKINS) return raw as CarSkinId;
  } catch {
    // ignore storage errors
  }
  return 'muscle_srt_white_red';
}

export function loadSavedMustangSkin(): MustangSkinId {
  try {
    const raw = window.localStorage.getItem(MUSTANG_SKIN_STORAGE_KEY);
    if (
      raw === 'muscle_bumblebee_yellow' ||
      raw === 'muscle_srt_white_red' ||
      raw === 'muscle_srt_acid_lime'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'muscle_bumblebee_yellow';
}

export function saveCarSkin(skinId: CarSkinId): void {
  try {
    window.localStorage.setItem(CAR_SKIN_STORAGE_KEY, skinId);
    if (
      skinId === 'muscle_bumblebee_yellow' ||
      skinId === 'muscle_srt_white_red' ||
      skinId === 'muscle_srt_acid_lime'
    ) {
      window.localStorage.setItem(MUSTANG_SKIN_STORAGE_KEY, skinId);
    }
  } catch {
    // ignore storage errors
  }
}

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
  adminOnly?: boolean;
}

export type PhotoModeAngle = 'selfie' | 'scenic' | 'lowHero' | 'freeOrbit';

export type PhotoModeFilter = 'original' | 'sakura' | 'golden' | 'pastel' | 'neon';

export const PHOTO_FILTER_CSS: Record<PhotoModeFilter, string> = {
  original: 'none',
  sakura: 'saturate(1.22) contrast(1.04) brightness(1.04) hue-rotate(-6deg)',
  golden: 'sepia(0.24) saturate(1.32) contrast(1.06) brightness(1.03)',
  pastel: 'saturate(0.9) contrast(0.94) brightness(1.1) hue-rotate(4deg)',
  neon: 'saturate(1.48) contrast(1.16) brightness(0.98) hue-rotate(12deg)',
};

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
  isSittingOnBench?: boolean;
  benchSeatIndex?: number; // 0..N-1
  benchSeatTotal?: number; // 3 for benches, 8 for Fire Camp, 2 for Meadow Swing
  benchOccupiedCount?: number; // 0..N
  nearbyBenchLabel?: string | null;
  nearbyBenchIsCampfire?: boolean;
  nearbyBenchIsSwing?: boolean;
  isSwinging?: boolean;
  nearbyCycleStandName?: string | null;
  nearbyParkedCycle?: boolean;
  isCycleTransitioning?: boolean;
  // Interactive Photo Mode / Selfie Spots
  isPhotoMode?: boolean;
  photoSpotId?: string | null;
  photoSpotName?: string | null;
  photoAngle?: PhotoModeAngle;
  photoFilter?: PhotoModeFilter;
  photoPose?: AnimationName | null;
  photoZoom?: number;
  nearbyPhotoSpotId?: string | null;
  nearbyPhotoSpotName?: string | null;
  activeVehicle?: SakuraVehicleId | null;
  activeCarSkin?: CarSkinId;
  activeCarId?: import('../three/vehicles/types').CarId;
  activeCarSkinConfig?: import('../three/vehicles/types').CarSkinConfig;
  vehicleSpeedKmh?: number;
  vehicleBoosting?: boolean;
  carGear?: number; // 0 = R, 1..6 = forward gear
  carRpm?: number; // 0..1
  carDrifting?: boolean;
  isAdminFlying?: boolean;
  zoneToast: string | null;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  trainX: number;
  trainZ: number;
  fishing?: import('./fishing').FishingHudSnapshot;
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
  selectCarSkin?: (skin: CarSkinId) => void;
  selectStudioVehicle?: (
    carId: import('../three/vehicles/types').CarId,
    skin?: import('../three/vehicles/types').CarSkinConfig,
  ) => void;
  updateStudioSkin?: (
    patch: Partial<import('../three/vehicles/types').CarSkinConfig>,
  ) => void;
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
  toggleBenchSit?: () => void;
  switchBenchSeat?: () => void;
  interactCycleStand?: () => void;
  pushLocalChatBubble?: (text: string) => void;
  // Interactive Photo Mode / Selfie Spots
  enterPhotoMode?: (spotId?: string | null) => void;
  exitPhotoMode?: () => void;
  setPhotoAngle?: (angle: PhotoModeAngle) => void;
  setPhotoFilter?: (filter: PhotoModeFilter) => void;
  setPhotoPose?: (pose: AnimationName | null) => void;
  setPhotoZoom?: (zoom: number) => void;
  goToPhotoSpot?: (spotId: string) => void;
  capturePhotoScreenshot?: (includeWatermark?: boolean) => string | null;
  drawMinimap: (canvas: HTMLCanvasElement) => void;
  requestPointerLock: () => void;
  castFishingLine?: () => void;
  reelFishingTap?: () => void;
  cancelFishing?: () => void;
  syncFishingLoadout?: (rodId: import('./fishing').FishingRodId, baitId: import('./fishing').FishingBaitId) => void;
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
  localTeam: DeadTdmTeam;
  realPlayerCount: number;
  blueRealCount: number;
  redRealCount: number;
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
