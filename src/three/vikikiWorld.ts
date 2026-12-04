import * as THREE from 'three';
import {
  ATMOSPHERE_PRESETS,
  getDistrictName,
  MAP_HALF,
  MAP_SIZE,
  SHADER_PRESETS,
  VISTA_PRESETS,
  WATER_LEVEL,
  type ShaderStyle,
  type TimeOfDay,
} from './vikiki/mapConfig';
import {
  getCoastZ,
  getOceanWaveHeight,
  getTerrainHeight,
  ISLAND_CENTER,
} from './vikiki/terrain';
import {
  buildShiozakiWorld,
  type BuiltWorld,
  type WorldBuildOptions,
} from './vikiki/worldBuilder';

export { SHADER_PRESETS, type ShaderStyle, type TimeOfDay };

export type VikikiTimePreset = 'auto' | 'day' | 'sunset' | 'night';

export interface VikikiFastTravelSpot {
  id: string;
  name: string;
  district: string;
  description: string;
  x: number;
  y?: number;
  z: number;
  yaw: number; // VikikiViewport convention: 0 = South (+Z), Math.PI = North (-Z)
  pitch?: number;
  preserveY?: boolean;
}

export interface VikikiInteractable {
  id: string;
  kind:
    | 'bike_rack'
    | 'train'
    | 'shrine_bell'
    | 'bench'
    | 'vending'
    | 'cafe'
    | 'seacandle_up'
    | 'seacandle_down'
    | 'harbor_bell';
  label: string;
  detail: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  sitYaw?: number;
}

export interface VikikiAtmosphereState {
  tod: TimeOfDay;
  dayFactor: number;
  sunsetFactor: number;
  nightFactor: number;
  phaseLabel: 'Summer Day' | 'Coastal Morning' | 'Golden Sunset' | 'Coastal Night';
  exposure: number;
}

export interface VikikiWorldHandle {
  worldSizeMeters: number;
  built: BuiltWorld;
  fastTravelSpots: VikikiFastTravelSpot[];
  interactables: VikikiInteractable[];
  getGroundHeightAt: (x: number, z: number, currentY?: number) => number;
  resolveHorizontalCollision: (
    pos: THREE.Vector3,
    radius: number,
    bodyHeight?: number,
    stepUpHeight?: number,
  ) => void;
  getOceanSurfaceY: (x: number, z: number, timeSec: number) => number;
  getZoneName: (x: number, z: number) => string;
  getTrainTransform: (outPos: THREE.Vector3) => { yaw: number; speed: number; stopped: boolean };
  getNearbyInteractable: (
    x: number,
    y: number,
    z: number,
    isRidingTrain: boolean,
  ) => VikikiInteractable | null;
  setAtmosphere: (tod: TimeOfDay) => void;
  setShaderStyle: (style: ShaderStyle) => void;
  setUnderwaterFog: (underwater: boolean) => void;
  getSunPosition: () => THREE.Vector3;
  update: (
    dt: number,
    elapsed: number,
    camPos: THREE.Vector3,
    playerPos: THREE.Vector3,
  ) => void;
  drawMinimap: (
    canvas: HTMLCanvasElement,
    playerX: number,
    playerZ: number,
    playerYaw: number,
  ) => void;
  dispose: () => void;
}

export const VIKIKI_WORLD_HALF = MAP_HALF; // 1,000m half-size -> 2,000m x 2,000m (2 km x 2 km)
export const VIKIKI_WORLD_SIZE = MAP_SIZE;

// Convert Three.js camera yaw (where 0 = -Z, Math.PI = +Z) to VikikiViewport forward yaw (0 = +Z, Math.PI = -Z)
function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export const VIKIKI_FAST_TRAVEL_SPOTS: VikikiFastTravelSpot[] = VISTA_PRESETS.map((v) => ({
  id: v.id,
  name: v.name,
  district: v.district,
  description: v.description,
  x: v.position[0],
  y: v.position[1],
  z: v.position[2],
  yaw: wrapAngle(v.yaw + Math.PI),
  pitch: v.pitch,
  preserveY: v.preserveY,
}));

export function evaluateVikikiAtmosphere(
  preset: VikikiTimePreset,
  nowDate = new Date(),
): VikikiAtmosphereState {
  let tod: TimeOfDay = 'noon';
  if (preset === 'day') {
    tod = 'noon';
  } else if (preset === 'sunset') {
    tod = 'sunset';
  } else if (preset === 'night') {
    tod = 'night';
  } else {
    const h = nowDate.getHours() + nowDate.getMinutes() / 60;
    if (h >= 6 && h < 10.5) tod = 'morning';
    else if (h >= 10.5 && h < 17) tod = 'noon';
    else if (h >= 17 && h < 20) tod = 'sunset';
    else tod = 'night';
  }

  const cfg = ATMOSPHERE_PRESETS[tod];
  const phaseLabel: VikikiAtmosphereState['phaseLabel'] =
    tod === 'noon'
      ? 'Summer Day'
      : tod === 'morning'
        ? 'Coastal Morning'
        : tod === 'sunset'
          ? 'Golden Sunset'
          : 'Coastal Night';

  return {
    tod,
    dayFactor: tod === 'noon' || tod === 'morning' ? 1 : 0,
    sunsetFactor: tod === 'sunset' ? 1 : 0,
    nightFactor: tod === 'night' ? 1 : 0,
    phaseLabel,
    exposure: cfg.exposure,
  };
}

/**
 * Pre-renders the entire 2km x 2km coastline, Enomura Island, 45 roads, and ~980 buildings
 * ONCE onto a 512x512 offscreen canvas so live minimap draws take <0.15ms per frame.
 */
function buildStaticMinimapCanvas(built: BuiltWorld): HTMLCanvasElement {
  const size = 512;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const toMapX = (wx: number) => ((wx + MAP_HALF) / MAP_SIZE) * size;
  const toMapY = (wz: number) => ((wz + MAP_HALF) / MAP_SIZE) * size;

  // 1. Ocean backdrop
  const seaGrad = ctx.createLinearGradient(0, 0, 0, size);
  seaGrad.addColorStop(0, '#0f3c5c');
  seaGrad.addColorStop(0.55, '#135a7e');
  seaGrad.addColorStop(1, '#0b3252');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. Mainland landmass above curved coastline
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let px = 0; px <= size; px += 4) {
    const wx = (px / size) * MAP_SIZE - MAP_HALF;
    const cz = getCoastZ(wx);
    ctx.lineTo(px, toMapY(cz));
  }
  ctx.lineTo(size, 0);
  ctx.closePath();
  const landGrad = ctx.createLinearGradient(0, 0, 0, size * 0.68);
  landGrad.addColorStop(0, '#274c35');
  landGrad.addColorStop(0.55, '#3b6d43');
  landGrad.addColorStop(0.95, '#689359');
  landGrad.addColorStop(1, '#d2c29d');
  ctx.fillStyle = landGrad;
  ctx.fill();

  // Subtle sandy shoreline stroke
  ctx.strokeStyle = 'rgba(236, 224, 192, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let px = 0; px <= size; px += 4) {
    const wx = (px / size) * MAP_SIZE - MAP_HALF;
    const cz = getCoastZ(wx);
    if (px === 0) ctx.moveTo(px, toMapY(cz));
    else ctx.lineTo(px, toMapY(cz));
  }
  ctx.stroke();

  // 3. Enomura Lighthouse Island + Emerald Peninsula + White Cliff Cove
  ctx.fillStyle = '#3c7145';
  ctx.beginPath();
  ctx.ellipse(
    toMapX(ISLAND_CENTER.x),
    toMapY(ISLAND_CENTER.z),
    (165 / MAP_SIZE) * size,
    (138 / MAP_SIZE) * size,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.strokeStyle = 'rgba(236, 224, 192, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Causeway bridge to Enomura Island
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(toMapX(456), toMapY(300));
  ctx.lineTo(toMapX(456), toMapY(585));
  ctx.stroke();

  // 4. All 45 roads, alleys & trails
  for (const road of built.roads) {
    if (road.samples.length < 2) continue;
    ctx.beginPath();
    for (let i = 0; i < road.samples.length; i++) {
      const s = road.samples[i];
      const mx = toMapX(s.x);
      const my = toMapY(s.z);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (road.isDirt) {
      ctx.strokeStyle = 'rgba(180, 146, 102, 0.78)';
      ctx.lineWidth = 1.5;
    } else if (road.isAlley) {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.lineWidth = 1.6;
    } else {
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.lineWidth = Math.max(2.0, (road.width / MAP_SIZE) * size * 1.15);
    }
    ctx.stroke();
  }

  // 5. All ~980 coastal houses & downtown blocks
  ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
  for (let i = 0; i < built.minimapBuildings.length; i++) {
    const b = built.minimapBuildings[i];
    const mx = toMapX(b.x);
    const my = toMapY(b.z);
    const mw = Math.max(1.8, (b.w / MAP_SIZE) * size);
    const md = Math.max(1.8, (b.d / MAP_SIZE) * size);
    ctx.fillRect(mx - mw * 0.5, my - md * 0.5, mw, md);
  }

  // 6. Highlight key landmarks on the static map
  const pins: Array<[number, number, string]> = [
    [0, 68, '#38bdf8'], // Anime Bay Overlook
    [460, 145, '#f472b6'], // Chūō Downtown
    [670, 245, '#a78bfa'], // Coastal University
    [460, 10, '#2dd4bf'], // Grand Central
    [-95, -535, '#f87171'], // Suga Shrine
    [460, 685, '#facc15'], // Enomura Island
  ];
  for (const [lx, lz, col] of pins) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(toMapX(lx), toMapY(lz), 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return off;
}

export function buildVikikiWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  options?: WorldBuildOptions,
): VikikiWorldHandle {
  const built = buildShiozakiWorld(scene, renderer, isSoftwareGl, options);
  const staticMapCanvas = buildStaticMinimapCanvas(built);
  const _tramPosScratch = new THREE.Vector3();

  // Landmark interactables around the 2km x 2km Shiozaki world
  const interactables: VikikiInteractable[] = [
    {
      id: 'ramen-shop',
      kind: 'cafe',
      label: 'Shiozaki Ramen Corner',
      detail: 'Order steaming seaside ramen (+25s energy boost)',
      x: 544.5,
      y: getTerrainHeight(544.5, 324) + 0.5,
      z: 324.0,
      radius: 5.5,
    },
    {
      id: 'konbini-vending',
      kind: 'vending',
      label: '7-Eleven Konbini & Drink Machine',
      detail: 'Grab cold Ramune Soda (+25s sprint & ride boost)',
      x: 236.0,
      y: getTerrainHeight(236.0, -214.0) + 0.5,
      z: -214.0,
      radius: 6.0,
    },
    {
      id: 'suga-shrine-bell',
      kind: 'shrine_bell',
      label: 'Suga Highland Shrine Bell',
      detail: 'Ring the shrine bell & draw an Omikuji fortune',
      x: -95.0,
      y: getTerrainHeight(-95.0, -578.0) + 1.0,
      z: -578.0,
      radius: 7.0,
    },
    {
      id: 'miharashi-teahouse',
      kind: 'cafe',
      label: 'Miharashi-tei Seaside Teahouse',
      detail: 'Enjoy iced matcha overlooking the Emerald Peninsula',
      x: -319.0,
      y: getTerrainHeight(-319.0, 396.0) + 0.5,
      z: 396.0,
      radius: 5.5,
    },
    {
      id: 'overlook-bench',
      kind: 'bench',
      label: 'Anime Bay Overlook Viewpoint',
      detail: 'Sit & watch the crescent turquoise bay',
      x: 4.5,
      y: getTerrainHeight(4.5, 70.0) + 0.4,
      z: 70.0,
      radius: 4.2,
      sitYaw: 0,
    },
    {
      id: 'harbor-pier-bell',
      kind: 'harbor_bell',
      label: 'Harbor Marina Pier Bell',
      detail: 'Ring the coastal harbor brass bell',
      x: 26.0,
      y: 2.4,
      z: 288.0,
      radius: 5.5,
    },
    {
      id: 'uni-rooftop-view',
      kind: 'bench',
      label: 'University Okujō Rooftop',
      detail: 'Relax on the sea-green rooftop terrace',
      x: 670.0,
      y: 24.4,
      z: 252.0,
      radius: 4.8,
      sitYaw: 0,
    },
  ];

  const getGroundHeightAt = (x: number, z: number, currentY?: number): number => {
    const baseY = built.sampleGroundY(x, z);
    const refY = currentY !== undefined ? currentY : baseY + 2.0;
    const hit = built.collision.getFloorAt(x, z, baseY, refY, 1.35);
    return hit.y;
  };

  const resolveHorizontalCollision = (
    pos: THREE.Vector3,
    radius: number,
    bodyHeight = 1.75,
    stepUpHeight = 0.72,
  ): void => {
    built.collision.resolveHorizontal(pos, radius, pos.y, bodyHeight, stepUpHeight);
  };

  const getOceanSurfaceY = (x: number, z: number, timeSec: number): number => {
    return getOceanWaveHeight(x, z, timeSec, WATER_LEVEL);
  };

  const getNearbyInteractable = (
    x: number,
    y: number,
    z: number,
    isRidingTrain: boolean,
  ): VikikiInteractable | null => {
    // Check live coastal Enoden tram proximity first
    built.getTrainTransform(_tramPosScratch);
    const tramDist = Math.hypot(x - _tramPosScratch.x, z - _tramPosScratch.z);
    if (isRidingTrain || (tramDist < 9.5 && Math.abs(y - _tramPosScratch.y) < 4.5)) {
      return {
        id: 'enoden-coastal-tram',
        kind: 'train',
        label: isRidingTrain ? 'Exit Coastal Enoden Tram' : 'Board Coastal Enoden Tram',
        detail: isRidingTrain
          ? 'Step off along Harbor Boulevard'
          : 'Ride the scenic shoreline tram across Shiozaki Bay',
        x: _tramPosScratch.x,
        y: _tramPosScratch.y,
        z: _tramPosScratch.z,
        radius: 9.5,
      };
    }

    let best: VikikiInteractable | null = null;
    let bestD = Infinity;
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      const d = Math.hypot(x - it.x, z - it.z);
      if (d <= it.radius && Math.abs(y - it.y) < 5.5 && d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  };

  const drawMinimap = (
    canvas: HTMLCanvasElement,
    playerX: number,
    playerZ: number,
    playerYaw: number,
  ) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Blit pre-rendered 2km x 2km world bitmap in one GPU-accelerated call
    ctx.drawImage(staticMapCanvas, 0, 0, w, h);

    const toX = (wx: number) => ((wx + MAP_HALF) / MAP_SIZE) * w;
    const toY = (wz: number) => ((wz + MAP_HALF) / MAP_SIZE) * h;

    // Live Enoden trams & monorails
    const dyn = built.getMinimapDynamicState();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(toX(dyn.coastTramX), toY(dyn.coastTramZ), Math.max(3, w * 0.018), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(toX(dyn.hillTramX), toY(dyn.hillTramZ), Math.max(2.4, w * 0.014), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    for (let i = 0; i < dyn.monorails.length; i++) {
      const m = dyn.monorails[i];
      ctx.beginPath();
      ctx.arc(toX(m.x), toY(m.z), Math.max(2.2, w * 0.013), 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional chevron
    const px = toX(playerX);
    const py = toY(playerZ);
    const fwdX = Math.sin(playerYaw);
    const fwdY = Math.cos(playerYaw);
    const angle = Math.atan2(fwdY, fwdX);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    const sz = Math.max(5.5, w * 0.036);
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.72, -sz * 0.62);
    ctx.lineTo(-sz * 0.35, 0);
    ctx.lineTo(-sz * 0.72, sz * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  return {
    worldSizeMeters: MAP_SIZE,
    built,
    fastTravelSpots: VIKIKI_FAST_TRAVEL_SPOTS,
    interactables,
    getGroundHeightAt,
    resolveHorizontalCollision,
    getOceanSurfaceY,
    getZoneName: getDistrictName,
    getTrainTransform: built.getTrainTransform,
    getNearbyInteractable,
    setAtmosphere: built.setAtmosphere,
    setShaderStyle: built.setShaderStyle,
    setUnderwaterFog: built.setUnderwaterFog,
    getSunPosition: built.getSunPosition,
    update: (dt, elapsed, camPos, playerPos) => {
      built.update(elapsed, dt, camPos.x, camPos.z, playerPos.x, playerPos.z);
    },
    drawMinimap,
    dispose: () => {
      built.dispose();
    },
  };
}
