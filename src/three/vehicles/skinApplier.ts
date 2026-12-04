import * as THREE from 'three';
import { applyWheelFinish, type BuiltCarHandle } from './carBuilder';
import { CARS } from './carCatalog';
import {
  createBodySkinTexture,
  createBrakeRotorTexture,
  createCarbonNormalMap,
  createHoneycombGrillTexture,
  createMetallicFlakeRoughnessMap,
  createTireSidewallTexture,
  createTireTreadNormalMap,
} from './textures';
import type { CarId, CarSkinConfig } from './types';

export interface SharedVehicleTextures {
  carbonNormalMap: THREE.CanvasTexture;
  flakeRoughnessMap: THREE.CanvasTexture;
  rotorMap: THREE.CanvasTexture;
  tireNormalMap: THREE.CanvasTexture;
  tireSidewallMap: THREE.CanvasTexture;
  grillMap: THREE.CanvasTexture;
  maxAnisotropy: number;
  dispose: () => void;
}

export function createSharedVehicleTextures(maxAnisotropy = 4): SharedVehicleTextures {
  const carbonNormalMap = createCarbonNormalMap(maxAnisotropy);
  const flakeRoughnessMap = createMetallicFlakeRoughnessMap(maxAnisotropy);
  const rotorMap = createBrakeRotorTexture(maxAnisotropy);
  const tireNormalMap = createTireTreadNormalMap(maxAnisotropy);
  const tireSidewallMap = createTireSidewallTexture(maxAnisotropy);
  const grillMap = createHoneycombGrillTexture(maxAnisotropy);

  return {
    carbonNormalMap,
    flakeRoughnessMap,
    rotorMap,
    tireNormalMap,
    tireSidewallMap,
    grillMap,
    maxAnisotropy,
    dispose: () => {
      carbonNormalMap.dispose();
      flakeRoughnessMap.dispose();
      rotorMap.dispose();
      tireNormalMap.dispose();
      tireSidewallMap.dispose();
      grillMap.dispose();
    },
  };
}

export interface AppliedSkinTracker {
  bodyTexture: THREE.Texture | null;
  lastTextureKey: string;
  loadToken: number;
}

export function createAppliedSkinTracker(): AppliedSkinTracker {
  return {
    bodyTexture: null,
    lastTextureKey: '',
    loadToken: 0,
  };
}

export function disposeAppliedSkinTracker(tracker: AppliedSkinTracker): void {
  tracker.loadToken += 1;
  if (tracker.bodyTexture) {
    tracker.bodyTexture.dispose();
    tracker.bodyTexture = null;
  }
  tracker.lastTextureKey = '';
}

/**
 * Applies a full CarSkinConfig to any BuiltCarHandle (car or superbike),
 * updating PBR paint finish, livery or custom UV wrap texture, accent trim,
 * wheels, calipers, headlights, glass tint, aero wing, pop-ups, and camber.
 */
export function applyCarSkinToHandle(
  handle: BuiltCarHandle,
  skin: CarSkinConfig,
  shared: SharedVehicleTextures,
  tracker: AppliedSkinTracker,
): void {
  const bodyMat = handle.bodyMaterial;

  // 1. Body base texture (custom UV wrap dataURL or procedural 1024px livery canvas)
  const texKey = skin.customSkinDataUrl
    ? `custom:${skin.customSkinDataUrl.slice(0, 64)}:${skin.customSkinDataUrl.length}`
    : `proc:${skin.bodyColor}|${skin.finish}|${skin.livery}|${skin.accentColor}`;

  if (texKey !== tracker.lastTextureKey) {
    tracker.lastTextureKey = texKey;
    const token = ++tracker.loadToken;

    if (skin.customSkinDataUrl) {
      const loader = new THREE.TextureLoader();
      loader.load(
        skin.customSkinDataUrl,
        (loadedTex) => {
          if (token !== tracker.loadToken) {
            loadedTex.dispose();
            return;
          }
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.anisotropy = shared.maxAnisotropy;
          loadedTex.flipY = false;
          loadedTex.needsUpdate = true;

          const prev = tracker.bodyTexture;
          tracker.bodyTexture = loadedTex;
          bodyMat.map = loadedTex;
          bodyMat.color.set('#ffffff');
          bodyMat.needsUpdate = true;
          if (prev) prev.dispose();
        },
        undefined,
        () => {
          // Fallback to procedural livery if image decode fails
          if (token !== tracker.loadToken) return;
          const proc = createBodySkinTexture(
            skin.bodyColor,
            skin.finish,
            skin.livery,
            skin.accentColor,
            shared.maxAnisotropy,
          );
          const prev = tracker.bodyTexture;
          tracker.bodyTexture = proc;
          bodyMat.map = proc;
          bodyMat.color.set('#ffffff');
          bodyMat.needsUpdate = true;
          if (prev) prev.dispose();
        },
      );
    } else {
      const procTex = createBodySkinTexture(
        skin.bodyColor,
        skin.finish,
        skin.livery,
        skin.accentColor,
        shared.maxAnisotropy,
      );
      const prev = tracker.bodyTexture;
      tracker.bodyTexture = procTex;
      bodyMat.map = procTex;
      bodyMat.color.set('#ffffff');
      if (prev) prev.dispose();
    }
  }

  // 2. Calibrated automotive PBR paint finish parameters
  bodyMat.normalMap = null;
  bodyMat.roughnessMap = null;
  bodyMat.iridescence = 0;
  bodyMat.iridescenceIOR = 1.3;

  switch (skin.finish) {
    case 'gloss':
      bodyMat.metalness = 0.25;
      bodyMat.roughness = 0.16;
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.04;
      bodyMat.envMapIntensity = 1.45;
      break;
    case 'metallic':
      bodyMat.metalness = 0.62;
      bodyMat.roughness = 0.22;
      bodyMat.roughnessMap = shared.flakeRoughnessMap;
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.05;
      bodyMat.envMapIntensity = 1.65;
      break;
    case 'satin':
      bodyMat.metalness = 0.32;
      bodyMat.roughness = 0.44;
      bodyMat.clearcoat = 0.22;
      bodyMat.clearcoatRoughness = 0.38;
      bodyMat.envMapIntensity = 1.0;
      break;
    case 'carbon':
      bodyMat.metalness = 0.28;
      bodyMat.roughness = 0.30;
      bodyMat.normalMap = shared.carbonNormalMap;
      bodyMat.normalScale.set(0.45, 0.45);
      bodyMat.clearcoat = 0.92;
      bodyMat.clearcoatRoughness = 0.08;
      bodyMat.envMapIntensity = 1.35;
      break;
    case 'chrome':
      bodyMat.metalness = 0.98;
      bodyMat.roughness = 0.06;
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.02;
      bodyMat.envMapIntensity = 2.0;
      break;
    case 'pearlescent':
      bodyMat.metalness = 0.52;
      bodyMat.roughness = 0.18;
      bodyMat.roughnessMap = shared.flakeRoughnessMap;
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.04;
      bodyMat.iridescence = 0.85;
      bodyMat.iridescenceIOR = 1.42;
      bodyMat.iridescenceThicknessRange = [180, 440];
      bodyMat.envMapIntensity = 1.7;
      break;
  }
  bodyMat.needsUpdate = true;

  // 3. Accent trim, wheel finish, rim pinstripe, calipers, headlamps & glass tint
  handle.accentMaterial.color.set(skin.accentColor);
  handle.accentMaterial.needsUpdate = true;

  applyWheelFinish(handle.wheelRimMaterial, skin.wheelFinish);

  if (skin.rimPinStripe) {
    handle.rimLipMaterial.color.set(skin.accentColor);
    handle.rimLipMaterial.emissive.set(skin.accentColor);
    handle.rimLipMaterial.emissiveIntensity = 0.35;
  } else {
    handle.rimLipMaterial.color.copy(handle.wheelRimMaterial.color);
    handle.rimLipMaterial.emissive.set('#000000');
    handle.rimLipMaterial.emissiveIntensity = 0;
  }
  handle.rimLipMaterial.needsUpdate = true;

  handle.caliperMaterial.color.set(skin.caliperColor);
  handle.caliperMaterial.needsUpdate = true;

  handle.headlightGlowMaterial.color.set(skin.headlightGlow);
  handle.headlightGlowMaterial.emissive.set(skin.headlightGlow);
  handle.headlightGlowMaterial.needsUpdate = true;

  handle.glassMaterial.opacity = THREE.MathUtils.clamp(skin.windowTint, 0.15, 0.94);
  handle.glassMaterial.needsUpdate = true;

  // 4. Aero wing visibility & pop-up headlights
  handle.wingGroup.visible = skin.aeroWing;
  if (handle.popupLeftPivot) {
    handle.popupLeftPivot.rotation.x = skin.popupsOpen ? -0.44 : 0;
  }
  if (handle.popupRightPivot) {
    handle.popupRightPivot.rotation.x = skin.popupsOpen ? -0.44 : 0;
  }

  // 5. Wheel negative camber (indices 0 & 2 are left, 1 & 3 are right in carBuilder)
  if (!handle.isBike && handle.wheelMeshes.length === 4) {
    const camberRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(skin.camberAngle, 0, 10));
    handle.wheelMeshes[0].rotation.z = -camberRad;
    handle.wheelMeshes[1].rotation.z = camberRad;
    handle.wheelMeshes[2].rotation.z = -camberRad;
    handle.wheelMeshes[3].rotation.z = camberRad;
  }
}

// =========================================================================
// LOCAL STORAGE PERSISTENCE FOR ACTIVE VEHICLE & CUSTOM SKINS
// =========================================================================
const ACTIVE_CAR_ID_KEY = 'r15-studio-active-car-v1';
const SAVED_SKINS_KEY = 'r15-studio-car-skins-v1';

export function loadSavedActiveCarId(): CarId {
  try {
    const raw = window.localStorage.getItem(ACTIVE_CAR_ID_KEY);
    if (raw && raw in CARS) return raw as CarId;
  } catch {
    // ignore storage errors
  }
  return 'gtr15';
}

export function saveActiveCarId(carId: CarId): void {
  try {
    window.localStorage.setItem(ACTIVE_CAR_ID_KEY, carId);
  } catch {
    // ignore storage errors
  }
}

function readAllSavedSkins(): Partial<Record<CarId, Partial<CarSkinConfig>>> {
  try {
    const raw = window.localStorage.getItem(SAVED_SKINS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadSavedCarSkinConfig(carId: CarId): CarSkinConfig {
  const base = CARS[carId]?.defaultSkin ?? CARS.gtr15.defaultSkin;
  const all = readAllSavedSkins();
  const saved = all[carId];
  if (!saved) return { ...base };
  return { ...base, ...saved };
}

export function saveCarSkinConfig(carId: CarId, skin: CarSkinConfig): void {
  try {
    const all = readAllSavedSkins();
    // Avoid exceeding localStorage quota with huge custom wrap dataUrls
    const toPersist: CarSkinConfig = { ...skin };
    if (toPersist.customSkinDataUrl && toPersist.customSkinDataUrl.length > 180_000) {
      delete toPersist.customSkinDataUrl;
    }
    all[carId] = toPersist;
    window.localStorage.setItem(SAVED_SKINS_KEY, JSON.stringify(all));
  } catch {
    // ignore quota errors
  }
}

export function resetCarSkinConfig(carId: CarId): CarSkinConfig {
  const fresh = { ...(CARS[carId]?.defaultSkin ?? CARS.gtr15.defaultSkin) };
  try {
    const all = readAllSavedSkins();
    delete all[carId];
    window.localStorage.setItem(SAVED_SKINS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
  return fresh;
}

export interface StudioVehicleDriveProfile {
  maxSpeed: number;
  boostSpeed: number;
  accel: number;
  cameraDist: number;
  collisionRadius: number;
  soundProfile: 'gtr' | 'mustang';
  isBike: boolean;
}

const V8_MUSCLE_IDS = new Set<CarId>([
  'mustang500',
  'dominator',
  'corvette8',
  'viperacr',
  'fordgt',
  'koenig',
  'astonv12',
]);

export function getStudioVehicleDriveProfile(carId: CarId): StudioVehicleDriveProfile {
  const meta = CARS[carId] ?? CARS.gtr15;
  const hpMatch = meta.horsepower.replace(/,/g, '').match(/\d+/);
  const hp = hpMatch ? parseInt(hpMatch[0], 10) : 600;
  const isBike = meta.category === 'bike';

  if (isBike) {
    const hpNorm = THREE.MathUtils.clamp((hp - 110) / 210, 0, 1);
    return {
      maxSpeed: 42 + hpNorm * 12,
      boostSpeed: 54 + hpNorm * 15,
      accel: 14.5 + hpNorm * 4.5,
      cameraDist: 5.4,
      collisionRadius: 0.78,
      soundProfile: 'gtr',
      isBike: true,
    };
  }

  const hpNorm = THREE.MathUtils.clamp((hp - 250) / 1350, 0, 1);
  return {
    maxSpeed: 42 + hpNorm * 14,
    boostSpeed: 54 + hpNorm * 18,
    accel: 11.2 + hpNorm * 4.2,
    cameraDist: 6.65,
    collisionRadius: 1.18,
    soundProfile: V8_MUSCLE_IDS.has(carId) ? 'mustang' : 'gtr',
    isBike: false,
  };
}
