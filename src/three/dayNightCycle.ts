import * as THREE from 'three';

export type TimeOfDayMode = 'auto' | 'day' | 'night';

export const FUJI_BACKDROP_DAY_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795939374/fuji_backdrop_day.png';
export const PANO_DAY_FUJI_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795939427/pano_day_fuji.png';
export const FUJI_BACKDROP_NIGHT_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1792937955/fuji_backdrop.png';
export const PANO_NIGHT_FUJI_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1792938064/pano_night_fuji.png';
export const LOBBY_FLOOR_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795955255/bottom_img.png';
export const LOBBY_BG_DAY_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795956606/lobby_bg_day.png';
export const PLINTH_GRASS_TOP_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795956565/plinth_grass_top.png';
export const PLINTH_STONE_RIM_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795956576/plinth_stone_rim.png';
export const LOBBY_GRASS_TUFT_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795956582/lobby_grass_tuft.png';
export const LOBBY_SAKURA_FLOWER_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795956592/lobby_sakura_flower_cluster.png';

const STORAGE_KEY = 'sakura_time_of_day_mode_v1';

export function loadTimeOfDayMode(): TimeOfDayMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'day' || raw === 'night' || raw === 'auto') return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveTimeOfDayMode(mode: TimeOfDayMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export interface DayNightState {
  mode: TimeOfDayMode;
  localHour: number;
  /** 0 = full night, 1 = full bright day, 0.2..0.8 = sunrise/sunset golden hour */
  dayFactor: number;
  /** Peaks at 1.0 during sunrise/sunset transition for warm golden-hour lighting */
  goldenFactor: number;
  /** 1.0 at night (streetlamps & stars glowing), 0.0 during bright daytime */
  nightGlow: number;
  isDay: boolean;
  phaseLabel: 'Day' | 'Sunrise' | 'Sunset' | 'Night';
  skyBgHex: number;
  fogHex: number;
  fogDensityMult: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  ambientHex: number;
  ambientIntensity: number;
  sunHex: number;
  sunIntensity: number;
  rimHex: number;
  rimIntensity: number;
  exposure: number;
  sunOffset: { x: number; y: number; z: number };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _cG = new THREE.Color();

function blendHex3(nightHex: number, goldenHex: number, dayHex: number, dayFactor: number, goldenFactor: number): number {
  _cA.setHex(nightHex);
  _cB.setHex(dayHex);
  _cA.lerp(_cB, dayFactor);
  if (goldenFactor > 0.001) {
    _cG.setHex(goldenHex);
    _cA.lerp(_cG, goldenFactor * 0.55);
  }
  return _cA.getHex();
}

/**
 * Computes real-time Day / Sunrise / Sunset / Night atmosphere state from the
 * player's local clock (in 'auto' mode) or from manual 'day' / 'night' override.
 * - Sunrise transition: 05:30 – 07:00
 * - Bright Daylight:    07:00 – 17:30
 * - Sunset transition:  17:30 – 19:00
 * - Lush Nighttime:     19:00 – 05:30
 */
export function evaluateDayNightState(
  mode: TimeOfDayMode,
  now: Date = new Date(),
): DayNightState {
  const localHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;

  let dayFactor: number;
  let phaseLabel: DayNightState['phaseLabel'];

  if (mode === 'day') {
    dayFactor = 1;
    phaseLabel = 'Day';
  } else if (mode === 'night') {
    dayFactor = 0;
    phaseLabel = 'Night';
  } else if (localHour >= 5.5 && localHour < 6.5) {
    dayFactor = smoothstep(5.5, 6.5, localHour);
    phaseLabel = dayFactor >= 0.7 ? 'Day' : 'Sunrise';
  } else if (localHour >= 6.5 && localHour < 18.5) {
    dayFactor = 1;
    phaseLabel = 'Day';
  } else if (localHour >= 18.5 && localHour < 19.75) {
    dayFactor = 1 - smoothstep(18.5, 19.75, localHour);
    phaseLabel = dayFactor <= 0.28 ? 'Night' : 'Sunset';
  } else {
    dayFactor = 0;
    phaseLabel = 'Night';
  }

  const goldenFactor = Math.max(0, Math.min(1, 4 * dayFactor * (1 - dayFactor)));
  const nightGlow = 1 - smoothstep(0.22, 0.78, dayFactor);
  const isDay = dayFactor >= 0.5;

  // Dynamic sun arc during day (east -> high noon -> west), gentle moonlight arc at night
  let sunX = 150;
  let sunY = 90;
  let sunZ = -140;
  if (dayFactor > 0.05) {
    const effectiveHour = mode === 'day' ? 11.5 : Math.max(6, Math.min(18.5, localHour));
    const arcT = (effectiveHour - 6) / 12.5; // 0 morning .. 0.5 noon .. 1 evening
    const elev = Math.sin(arcT * Math.PI);
    const daySunX = THREE.MathUtils.lerp(180, -180, arcT);
    const daySunY = 55 + elev * 135;
    const daySunZ = THREE.MathUtils.lerp(-110, -160, elev);
    sunX = THREE.MathUtils.lerp(150, daySunX, dayFactor);
    sunY = THREE.MathUtils.lerp(90, daySunY, dayFactor);
    sunZ = THREE.MathUtils.lerp(-140, daySunZ, dayFactor);
  }

  return {
    mode,
    localHour,
    dayFactor,
    goldenFactor,
    nightGlow,
    isDay,
    phaseLabel,
    skyBgHex: blendHex3(0x0a0f2a, 0xd88c7e, 0x8cc9f8, dayFactor, goldenFactor),
    fogHex: blendHex3(0x151a3c, 0xb87e8e, 0xc9e5fb, dayFactor, goldenFactor),
    fogDensityMult: THREE.MathUtils.lerp(1.0, 0.74, dayFactor),
    hemiSkyHex: blendHex3(0x8fa8ff, 0xffd0a8, 0xd4efff, dayFactor, goldenFactor),
    hemiGroundHex: blendHex3(0x3b2c4e, 0x6b5663, 0x7b8d72, dayFactor, goldenFactor),
    hemiIntensity: THREE.MathUtils.lerp(1.15, 1.48, dayFactor),
    ambientHex: blendHex3(0x6e82cc, 0xffd6b0, 0xfff8ee, dayFactor, goldenFactor),
    ambientIntensity: THREE.MathUtils.lerp(0.55, 0.58, dayFactor),
    sunHex: blendHex3(0xc8d8ff, 0xffb36b, 0xfff5de, dayFactor, goldenFactor),
    sunIntensity: THREE.MathUtils.lerp(1.35, 2.25, dayFactor),
    rimHex: blendHex3(0xffb7d5, 0xffa680, 0xffdde9, dayFactor, goldenFactor),
    rimIntensity: THREE.MathUtils.lerp(0.55, 0.42, dayFactor),
    exposure: THREE.MathUtils.lerp(1.25, 1.12, dayFactor),
    sunOffset: { x: sunX, y: sunY, z: sunZ },
  };
}
