import * as THREE from 'three';
import { getVikikiTexture } from './vikikiTextures';

export type VikikiTimePreset = 'auto' | 'day' | 'sunset' | 'night';

export interface VikikiFastTravelSpot {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  yaw: number;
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
  dayFactor: number; // 1 = bright summer day
  sunsetFactor: number; // 1 = golden Enoshima sunset
  nightFactor: number; // 1 = starlit night
  phaseLabel: 'Summer Day' | 'Golden Sunset' | 'Coastal Night';
  sunDir: { x: number; y: number; z: number };
  skyTopHex: number;
  skyHorizonHex: number;
  fogHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  exposure: number;
}

export interface VikikiWorldHandle {
  root: THREE.Group;
  worldSizeMeters: number;
  fastTravelSpots: VikikiFastTravelSpot[];
  interactables: VikikiInteractable[];
  getGroundHeightAt: (x: number, z: number, currentY?: number) => number;
  resolveHorizontalCollision: (
    pos: THREE.Vector3,
    radius: number,
  ) => void;
  getZoneName: (x: number, z: number) => string;
  getTrainTransform: (outPos: THREE.Vector3) => { yaw: number; speed: number; stopped: boolean };
  getNearbyInteractable: (
    x: number,
    y: number,
    z: number,
    isRidingTrain: boolean,
  ) => VikikiInteractable | null;
  update: (
    dt: number,
    elapsed: number,
    camPos: THREE.Vector3,
    atmosphere: VikikiAtmosphereState,
    sunLight?: THREE.DirectionalLight,
  ) => void;
  drawMinimap: (
    canvas: HTMLCanvasElement,
    playerX: number,
    playerZ: number,
    playerYaw: number,
  ) => void;
  dispose: () => void;
}

export const VIKIKI_WORLD_HALF = 800; // 1,600m x 1,600m (1.6 km x 1.6 km)
export const VIKIKI_WORLD_SIZE = VIKIKI_WORLD_HALF * 2;

const BRIDGE_Z_START = -86;
const BRIDGE_Z_END = 266;
const BRIDGE_HALF_W = 8.4;
const ISLAND_CX = 0;
const ISLAND_CZ = 445;
const SEACANDLE_DECK_Y = 82;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Natural crescent bay coastline curve (matches Reference Image 1).
 * North of coastZ is coastal promenade & terraced hills; south of coastZ is beach & ocean bay.
 */
export function getCoastlineZ(x: number): number {
  const bayCurve = Math.cos(clamp(x / 360, -Math.PI, Math.PI)) * 28;
  // West & East green headlands jutting gently into the sea
  const westCape = Math.exp(-Math.pow((x + 560) / 165, 2)) * 165;
  const eastCape = Math.exp(-Math.pow((x - 565) / 160, 2)) * 155;
  return -76 - bayCurve + westCape + eastCape;
}

/**
 * Elevation of the 330m Vikiki Sea Causeway Bridge connecting mainland to Vikiki-Enoshima Island.
 */
export function getBridgeDeckY(z: number): number {
  const t = clamp((z - BRIDGE_Z_START) / (BRIDGE_Z_END - BRIDGE_Z_START), 0, 1);
  const arch = Math.sin(t * Math.PI) * 3.8;
  return 2.75 + t * 0.55 + arch;
}

/**
 * Continuous deterministic elevation field across all 1.6 km x 1.6 km of Vikiki Coastal City.
 */
export function getTerrainHeightRaw(x: number, z: number): number {
  // 1. Vikiki-Enoshima Island (center 0, 445)
  const ix = (x - ISLAND_CX) / 210;
  const iz = (z - ISLAND_CZ) / 172;
  const islandR = Math.hypot(ix, iz);
  let islandH = -5.5;
  if (islandR < 1.25) {
    const core = 1 - smoothstep(0.16, 1.04, islandR);
    const summitFlat = smoothstep(0.32, 0.08, islandR) * 6;
    const ridgeNoise =
      Math.sin(x * 0.025) * Math.cos(z * 0.028) * 2.4 * (1 - smoothstep(0.1, 0.95, islandR));
    // Carved shrine approach stairway path on north side of island (x near 0, z 265..420)
    const stairCorr = Math.exp(-Math.pow(x / 18, 2)) * smoothstep(255, 310, z) * (1 - smoothstep(425, 455, z));
    const stairRamp = 3.2 + clamp((z - 266) / 155, 0, 1) * 34.5;
    const baseIsland = -4.2 + core * 40.5 + summitFlat + ridgeNoise;
    islandH = baseIsland * (1 - stairCorr * 0.65) + stairRamp * (stairCorr * 0.65);
  }

  // 2. Mainland Coastline, Crescent Beach, Coastal Shelf, Terraced Hills & Green Mountains
  const coastZ = getCoastlineZ(x);
  const distInland = coastZ - z; // positive inland (north), negative toward ocean (south)

  let mainlandH: number;
  if (distInland < -48) {
    // Deep bay seabed
    mainlandH = -5.5;
  } else if (distInland < 0) {
    // Crescent sandy beach gently sloping into water
    const bt = (distInland + 48) / 48; // 0 at water, 1 at seawall edge
    mainlandH = -1.8 + smoothstep(0, 1, bt) * 4.4;
  } else if (distInland < 56) {
    // Flat coastal promenade, Route 134 highway & Enoden coastal railway shelf!
    mainlandH = 2.6;
  } else {
    // Terraced Kamakura-style hillside rising gracefully into green coastal mountains
    const hillD = distInland - 56;
    const baseSlope = hillD * 0.082 + smoothstep(220, 620, hillD) * 42;
    const naturalUndulation =
      (Math.sin(x * 0.0085) * 4.5 + Math.cos((x + z) * 0.006) * 3.8) *
      smoothstep(20, 180, hillD);

    // Flatten slightly along the 3 iconic coastal slope avenues so roads & bicycles glide smoothly
    const avenueFactor = Math.max(
      Math.exp(-Math.pow(x / 20, 2)), // Central Iconic Shinkai Slope
      Math.exp(-Math.pow((x + 260) / 22, 2)), // West Old Town Slope
      Math.exp(-Math.pow((x - 260) / 22, 2)), // East Hydrangea Slope
    );

    const rawHill = 2.6 + baseSlope + naturalUndulation * (1 - avenueFactor * 0.88);
    // Windmill Sunset Hill peak in NW (-480, -390)
    const windmillPeak = Math.exp(-((x + 480) ** 2 + (z + 390) ** 2) / 14500) * 16;
    mainlandH = rawHill + windmillPeak;
  }

  // West Cape Marina flat harbor quay
  if (x > -520 && x < -340 && z > -75 && z < 45) {
    const quayBlend =
      smoothstep(-520, -490, x) *
      (1 - smoothstep(-365, -340, x)) *
      smoothstep(-75, -55, z) *
      (1 - smoothstep(25, 45, z));
    mainlandH = Math.max(mainlandH, 2.35 * quayBlend + mainlandH * (1 - quayBlend));
  }

  return Math.max(mainlandH, islandH);
}

/**
 * Evaluates real-time or preset Vikiki coastal atmosphere (Summer Day / Golden Sunset / Coastal Night).
 */
export function evaluateVikikiAtmosphere(
  preset: VikikiTimePreset,
  now: Date = new Date(),
): VikikiAtmosphereState {
  const hr = now.getHours() + now.getMinutes() / 60;
  let dayFactor = 1;
  let sunsetFactor = 0;
  let nightFactor = 0;

  if (preset === 'day') {
    dayFactor = 1;
  } else if (preset === 'sunset') {
    dayFactor = 0;
    sunsetFactor = 1;
  } else if (preset === 'night') {
    dayFactor = 0;
    nightFactor = 1;
  } else {
    // Auto Real-Time Clock:
    // 07:00-16:30 Summer Day | 16:30-19:15 Golden Sunset | 19:15-05:30 Starlit Night | 05:30-07:00 Sunrise
    if (hr >= 7.0 && hr < 16.5) {
      dayFactor = 1;
    } else if (hr >= 16.5 && hr < 18.0) {
      const t = smoothstep(16.5, 18.0, hr);
      dayFactor = 1 - t;
      sunsetFactor = t;
    } else if (hr >= 18.0 && hr < 19.3) {
      const t = smoothstep(18.0, 19.3, hr);
      sunsetFactor = 1 - t;
      nightFactor = t;
    } else if (hr >= 5.5 && hr < 7.0) {
      const t = smoothstep(5.5, 7.0, hr);
      sunsetFactor = Math.sin(t * Math.PI);
      dayFactor = t;
      nightFactor = Math.max(0, 1 - t * 1.4);
    } else {
      dayFactor = 0;
      nightFactor = 1;
    }
  }

  const phaseLabel: VikikiAtmosphereState['phaseLabel'] =
    sunsetFactor >= 0.45
      ? 'Golden Sunset'
      : nightFactor >= 0.5
        ? 'Coastal Night'
        : 'Summer Day';

  const mixHex = (dayHex: number, setHex: number, nHex: number): number => {
    const c = new THREE.Color(0x000000);
    const total = Math.max(0.001, dayFactor + sunsetFactor + nightFactor);
    const cd = new THREE.Color(dayHex);
    const cs = new THREE.Color(setHex);
    const cn = new THREE.Color(nHex);
    c.r = (cd.r * dayFactor + cs.r * sunsetFactor + cn.r * nightFactor) / total;
    c.g = (cd.g * dayFactor + cs.g * sunsetFactor + cn.g * nightFactor) / total;
    c.b = (cd.b * dayFactor + cs.b * sunsetFactor + cn.b * nightFactor) / total;
    return c.getHex();
  };

  // Position sun over Vikiki Bay / Enoshima Island during Golden Sunset (just like Reference Image 3!)
  const sunX = 160 * dayFactor - 110 * sunsetFactor - 80 * nightFactor;
  const sunY = 230 * dayFactor + 68 * sunsetFactor + 160 * nightFactor;
  const sunZ = 180 * dayFactor + 360 * sunsetFactor + 140 * nightFactor;

  return {
    dayFactor,
    sunsetFactor,
    nightFactor,
    phaseLabel,
    sunDir: { x: sunX, y: sunY, z: sunZ },
    skyTopHex: mixHex(0x1677e8, 0x3b68a8, 0x071026),
    skyHorizonHex: mixHex(0xb8e6ff, 0xffbe6b, 0x162447),
    fogHex: mixHex(0xcbe9ff, 0xffc785, 0x13203d),
    hemiSkyHex: mixHex(0xd4f0ff, 0xffd7a3, 0x7c97d8),
    hemiGroundHex: mixHex(0x6b8268, 0x6b5145, 0x1d2536),
    hemiIntensity: 1.35 * dayFactor + 1.15 * sunsetFactor + 0.72 * nightFactor,
    sunHex: mixHex(0xfff7e6, 0xffa64d, 0x9ab8ff),
    sunIntensity: 2.35 * dayFactor + 2.15 * sunsetFactor + 0.85 * nightFactor,
    exposure: 1.08 * dayFactor + 1.12 * sunsetFactor + 1.18 * nightFactor,
  };
}

interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export const VIKIKI_FAST_TRAVEL_SPOTS: VikikiFastTravelSpot[] = [
  {
    id: 'shinkai_slope',
    name: 'Shinkai Vista Slope',
    district: 'Iconic Coastal Hilltop',
    x: 0,
    z: -282,
    yaw: 0,
  },
  {
    id: 'seaside_crossing',
    name: 'Seaside Train Crossing',
    district: 'Vikiki Coastal Line',
    x: 0,
    z: -108,
    yaw: 0,
  },
  {
    id: 'crescent_beach',
    name: 'Golden Crescent Beach',
    district: 'Vikiki Bay Shoreline',
    x: 135,
    z: -62,
    yaw: 0.2,
  },
  {
    id: 'sea_bridge',
    name: 'Vikiki Sea Bridge',
    district: '330m Ocean Causeway',
    x: 0,
    z: 86,
    yaw: 0,
  },
  {
    id: 'enoshima_shrine',
    name: 'Benten Island Shrine',
    district: 'Vikiki-Enoshima Island',
    x: 0,
    z: 325,
    yaw: 0,
  },
  {
    id: 'sea_candle',
    name: 'Sea Candle Lighthouse',
    district: 'Island Summit Observatory',
    x: 0,
    z: 416,
    yaw: 0,
  },
  {
    id: 'old_town_arcade',
    name: 'Old Town Cafe Street',
    district: 'Shotengai & Ramen',
    x: -260,
    z: -195,
    yaw: 0,
  },
  {
    id: 'west_marina',
    name: 'West Cape Marina',
    district: 'Harbor Piers & Boats',
    x: -430,
    z: -20,
    yaw: 0.4,
  },
  {
    id: 'hydrangea_temple',
    name: 'Hydrangea Temple Park',
    district: 'East Hillside Sanctuary',
    x: 260,
    z: -295,
    yaw: 0,
  },
  {
    id: 'windmill_ridge',
    name: 'Sunset Windmill Ridge',
    district: 'Panoramic Overlook',
    x: -475,
    z: -365,
    yaw: -0.45,
  },
];

export function buildVikikiWorld(maxAniso: number): VikikiWorldHandle {
  const root = new THREE.Group();
  root.name = 'VikikiCoastalWorld';

  const rand = seededRand(202607);
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const colliders: CollisionBox[] = [];
  const addBoxCollider = (cx: number, cz: number, hw: number, hd: number, minY = -20, maxY = 120) => {
    colliders.push({
      minX: cx - hw,
      maxX: cx + hw,
      minZ: cz - hd,
      maxZ: cz + hd,
      minY,
      maxY,
    });
  };

  const interactables: VikikiInteractable[] = [];

  // =========================================================================
  // 1. DYNAMIC ANIME COASTAL SKY DOME + DRIFTING CUMULUS CLOUDS + STARS
  // =========================================================================
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x1677e8) },
    uHorizonColor: { value: new THREE.Color(0xb8e6ff) },
    uSunDir: { value: new THREE.Vector3(0.35, 0.55, 0.65).normalize() },
    uSunColor: { value: new THREE.Color(0xfff7e6) },
    uSunsetGlow: { value: 0.0 },
    uNightFactor: { value: 0.0 },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunsetGlow;
        uniform float uNightFactor;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          // Warm solar halo & crisp sun disc
          col += uSunColor * pow(sunDot, 12.0) * (0.28 + uSunsetGlow * 0.55) * (1.0 - uNightFactor * 0.7);
          col += vec3(1.0, 0.96, 0.88) * smoothstep(0.9965, 0.9992, sunDot) * (1.0 - uNightFactor * 0.85);
          // Extra warm peach band near horizon during golden sunset
          col += vec3(1.0, 0.48, 0.22) * uSunsetGlow * pow(1.0 - h, 4.0) * 0.35;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1480, 40, 24)), skyMat);
  skyDome.frustumCulled = false;
  root.add(skyDome);

  // Twinkling night starfield dome (visible only at night / dusk)
  const starCount = 700;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(0.14 + rand() * 0.86);
    const r = 1360;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xe2eeff,
      size: 6.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    }),
  );
  const starField = new THREE.Points(starGeo, starMat);
  starField.frustumCulled = false;
  root.add(starField);

  // Towering Makoto Shinkai Summer Cumulus Cloud Clusters around the ocean horizon!
  const cloudGroup = new THREE.Group();
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.28,
      fog: false,
    }),
  );
  const cloudPuffGeo = trackGeo(new THREE.IcosahedronGeometry(1, 2));
  const cloudMatrices: THREE.Matrix4[] = [];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  for (let c = 0; c < 18; c++) {
    const angle = (c / 18) * Math.PI * 2;
    const dist = 780 + rand() * 340;
    const baseX = Math.cos(angle) * dist;
    const baseZ = Math.sin(angle) * dist;
    const baseY = 175 + rand() * 95;
    const puffs = 5 + Math.floor(rand() * 4);
    for (let p = 0; p < puffs; p++) {
      const px = baseX + (rand() - 0.5) * 140;
      const py = baseY + (p === 0 ? 32 : (rand() - 0.35) * 58);
      const pz = baseZ + (rand() - 0.5) * 110;
      const sx = 44 + rand() * 58;
      const sy = 30 + rand() * 44;
      const sz = 40 + rand() * 52;
      tmpP.set(px, py, pz);
      tmpS.set(sx, sy, sz);
      tmpQ.identity();
      tmpM.compose(tmpP, tmpQ, tmpS);
      cloudMatrices.push(tmpM.clone());
    }
  }
  const cloudInst = new THREE.InstancedMesh(cloudPuffGeo, cloudMat, cloudMatrices.length);
  cloudMatrices.forEach((m, i) => cloudInst.setMatrixAt(i, m));
  cloudInst.instanceMatrix.needsUpdate = true;
  cloudInst.frustumCulled = false;
  cloudGroup.add(cloudInst);
  root.add(cloudGroup);

  // =========================================================================
  // 2. CONTINUOUS 1.6 KM x 1.6 KM VERTEX-COLORED TERRAIN MESH
  // =========================================================================
  const TERRAIN_SEG = 192;
  const terrainGeo = trackGeo(
    new THREE.PlaneGeometry(VIKIKI_WORLD_SIZE + 260, VIKIKI_WORLD_SIZE + 260, TERRAIN_SEG, TERRAIN_SEG),
  );
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tCol = new Float32Array(tPos.count * 3);
  const cGrass = new THREE.Color(0x529648);
  const cDarkForest = new THREE.Color(0x2f6c35);
  const cSand = new THREE.Color(0xe6d3ae);
  const cRock = new THREE.Color(0x6e747a);
  const cPromenade = new THREE.Color(0xbcc4cc);
  const cWork = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vz = tPos.getZ(i);
    const vy = getTerrainHeightRaw(vx, vz);
    tPos.setY(i, vy);

    const coastZ = getCoastlineZ(vx);
    const inland = coastZ - vz;
    const islandDist = Math.hypot((vx - ISLAND_CX) / 210, (vz - ISLAND_CZ) / 172);

    if (vy < 2.2) {
      // Golden beach sand & rocky island tidepools
      if (islandDist < 1.15 && islandDist > 0.78) {
        cWork.copy(cRock).lerp(cSand, 0.35);
      } else {
        cWork.copy(cSand);
      }
    } else if (inland >= 0 && inland < 56 && islandDist > 1.2) {
      // Coastal promenade shelf
      cWork.copy(cPromenade);
    } else if (vy > 36) {
      cWork.copy(cGrass).lerp(cDarkForest, clamp((vy - 36) / 36, 0, 0.85));
    } else {
      const n = 0.5 + 0.5 * Math.sin(vx * 0.03) * Math.cos(vz * 0.03);
      cWork.copy(cGrass).lerp(cDarkForest, n * 0.35);
    }

    tCol[i * 3] = cWork.r;
    tCol[i * 3 + 1] = cWork.g;
    tCol[i * 3 + 2] = cWork.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: getVikikiTexture('vikiki_hillside_grass', maxAniso, 46, 46),
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // =========================================================================
  // 3. ANIMATED PBR TURQUOISE-COBALT PACIFIC OCEAN (onBeforeCompile)
  // =========================================================================
  const oceanUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.35, 0.55, 0.65).normalize() },
    uSunColor: { value: new THREE.Color(0xfff7e6) },
    uShallowColor: { value: new THREE.Color(0x1db3d4) },
    uDeepColor: { value: new THREE.Color(0x0b4b9c) },
  };
  const oceanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x167bc2,
      roughness: 0.16,
      metalness: 0.32,
      transparent: true,
      opacity: 0.94,
    }),
  );
  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.uniforms.uSunDir = oceanUniforms.uSunDir;
    shader.uniforms.uSunColor = oceanUniforms.uSunColor;
    shader.uniforms.uShallowColor = oceanUniforms.uShallowColor;
    shader.uniforms.uDeepColor = oceanUniforms.uDeepColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        varying vec3 vOceanWorldPos;
        varying float vWaveCrest;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vec4 oWp = modelMatrix * vec4(transformed, 1.0);
        float w1 = sin(oWp.x * 0.045 + uTime * 1.45) * 0.22;
        float w2 = cos(oWp.z * 0.055 - uTime * 1.15) * 0.18;
        float w3 = sin((oWp.x + oWp.z) * 0.09 + uTime * 2.1) * 0.08;
        transformed.y += w1 + w2 + w3;
        vWaveCrest = (w1 + w2 + w3);
        vOceanWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        varying vec3 vOceanWorldPos;
        varying float vWaveCrest;
        `,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float shoreBlend = smoothstep(-55.0, 260.0, vOceanWorldPos.z);
        float islandGlow = 1.0 - smoothstep(140.0, 260.0, length(vOceanWorldPos.xz - vec2(0.0, 445.0)));
        vec3 waterCol = mix(uShallowColor, uDeepColor, clamp(shoreBlend - islandGlow * 0.65, 0.0, 1.0));
        // Sparkling sunlit wave shimmer
        float glintWave = sin(vOceanWorldPos.x * 0.42 + uTime * 2.8) * cos(vOceanWorldPos.z * 0.38 - uTime * 2.1);
        float foam = smoothstep(0.32, 0.46, vWaveCrest + glintWave * 0.12);
        vec3 viewDirW = normalize(cameraPosition - vOceanWorldPos);
        vec3 reflDir = reflect(-normalize(uSunDir), normalize(vec3(glintWave * 0.14, 1.0, glintWave * 0.12)));
        float sunSparkle = pow(max(dot(viewDirW, reflDir), 0.0), 48.0) * 1.35;
        diffuseColor.rgb = waterCol + vec3(0.68, 0.92, 1.0) * foam * 0.28 + uSunColor * sunSparkle;
        `,
      );
  };

  const oceanGeo = trackGeo(new THREE.PlaneGeometry(3400, 2400, 110, 90));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, 0.05, 580);
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // =========================================================================
  // 4. COASTAL ROUTE 134, SLOPING AVENUES, SEAWALL & 330m SEA BRIDGE
  // =========================================================================
  const roadHighwayMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_road_coastal_lane', maxAniso, 1, 75),
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const roadSlopeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_road_slope_joko', maxAniso, 1, 8),
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_retaining_concrete', maxAniso, 4, 2),
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const bridgeConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_bridge_concrete', maxAniso, 2, 16),
      roughness: 0.78,
      metalness: 0.06,
    }),
  );
  const boardwalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_boardwalk_wood', maxAniso, 2, 18),
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  // Build terrain-conforming road ribbons helper
  const buildTerrainRibbon = (
    points: Array<{ x: number; z: number }>,
    width: number,
    yOffset: number,
    mat: THREE.Material,
    overrideY?: (x: number, z: number) => number,
  ) => {
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let accLen = 0;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      if (i > 0) accLen += Math.hypot(p.x - prev.x, p.z - prev.z);

      const lx = p.x + nx * (width * 0.5);
      const lz = p.z + nz * (width * 0.5);
      const rx = p.x - nx * (width * 0.5);
      const rz = p.z - nz * (width * 0.5);
      const ly = (overrideY ? overrideY(lx, lz) : getTerrainHeightRaw(lx, lz)) + yOffset;
      const ry = (overrideY ? overrideY(rx, rz) : getTerrainHeightRaw(rx, rz)) + yOffset;

      verts.push(lx, ly, lz, rx, ry, rz);
      uvs.push(0, accLen / 20, 1, accLen / 20);

      if (i > 0) {
        const base = (i - 1) * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  // Route 134 Coastal Highway running 1.4 km along the bay shoreline!
  const route134Pts: Array<{ x: number; z: number }> = [];
  for (let x = -660; x <= 660; x += 20) {
    route134Pts.push({ x, z: getCoastlineZ(x) - 18 });
  }
  buildTerrainRibbon(route134Pts, 13.5, 0.14, roadHighwayMat, () => 2.6);

  // Coastal Seawall Pedestrian Boardwalk right above the crescent beach
  const seawallPts: Array<{ x: number; z: number }> = [];
  for (let x = -620; x <= 620; x += 20) {
    seawallPts.push({ x, z: getCoastlineZ(x) - 5 });
  }
  buildTerrainRibbon(seawallPts, 6.4, 0.18, boardwalkMat, () => 2.6);

  // 3 Iconic Hillside Sloping Avenues plunging down toward the ocean!
  const buildHillsideSlopeRoad = (centerX: number, zTop: number, zBottom: number, width: number) => {
    const pts: Array<{ x: number; z: number }> = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const z = zTop + (zBottom - zTop) * t;
      // Subtle organic Kamakura S-curve on side avenues, straight iconic vista on central slope
      const curveX = centerX === 0 ? Math.sin(t * Math.PI) * 3.5 : Math.sin(t * Math.PI * 1.4) * 14;
      pts.push({ x: centerX + curveX, z });
    }
    buildTerrainRibbon(pts, width, 0.16, roadSlopeMat);
  };

  buildHillsideSlopeRoad(0, -450, getCoastlineZ(0) - 16, 11.2); // Iconic Central Shinkai Vista Slope!
  buildHillsideSlopeRoad(-260, -430, getCoastlineZ(-260) - 16, 10.2); // Old Town Arcade Slope
  buildHillsideSlopeRoad(260, -430, getCoastlineZ(260) - 16, 10.2); // Hydrangea Temple Slope

  // Mid-hillside Cross Street connecting Old Town <-> Central Overlook <-> Hydrangea Park
  const midHillPts: Array<{ x: number; z: number }> = [];
  for (let x = -480; x <= 440; x += 24) {
    midHillPts.push({ x, z: -260 + Math.sin(x * 0.008) * 18 });
  }
  buildTerrainRibbon(midHillPts, 9.2, 0.15, roadHighwayMat);

  // Upper Ridge Scenic Drive to Windmill Meadow
  const upperRidgePts: Array<{ x: number; z: number }> = [];
  for (let x = -490; x <= 320; x += 24) {
    upperRidgePts.push({ x, z: -385 + Math.cos(x * 0.007) * 16 });
  }
  buildTerrainRibbon(upperRidgePts, 8.6, 0.15, roadHighwayMat);

  // 330m VIKIKI SEA CAUSEWAY BRIDGE (Mainland -> Vikiki-Enoshima Island)
  const bridgeGroup = new THREE.Group();
  const bridgePts: Array<{ x: number; z: number }> = [];
  for (let z = BRIDGE_Z_START; z <= BRIDGE_Z_END; z += 11) {
    bridgePts.push({ x: 0, z });
  }
  buildTerrainRibbon(bridgePts, BRIDGE_HALF_W * 2, 0.05, bridgeConcreteMat, (_x, z) => getBridgeDeckY(z));
  buildTerrainRibbon(bridgePts, 9.6, 0.12, roadHighwayMat, (_x, z) => getBridgeDeckY(z));

  // Bridge piers, side parapet walls, and vintage white coastal bridge lamps
  const pierGeo = trackGeo(new THREE.CylinderGeometry(1.15, 1.45, 12, 10));
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.42, 1.25, 11.2));
  const bridgeLampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8));
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffd27d,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    }),
  );
  const lampBulbGeo = trackGeo(new THREE.SphereGeometry(0.38, 10, 10));
  const whiteSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.55 }),
  );

  for (let z = BRIDGE_Z_START + 6; z <= BRIDGE_Z_END - 6; z += 11) {
    const deckY = getBridgeDeckY(z);
    // Parapet rails on both sides
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railPostGeo, bridgeConcreteMat);
      rail.position.set(side * (BRIDGE_HALF_W - 0.28), deckY + 0.62, z);
      bridgeGroup.add(rail);
    }
    // Underwater bridge support pillars every 33m
    if (Math.abs(z) % 33 < 11) {
      for (const side of [-4.8, 4.8]) {
        const pier = new THREE.Mesh(pierGeo, concreteMat);
        pier.position.set(side, deckY - 6.0, z);
        bridgeGroup.add(pier);
      }
      // Coastal bridge lampposts
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(bridgeLampPoleGeo, whiteSteelMat);
        pole.position.set(side * (BRIDGE_HALF_W - 0.55), deckY + 2.8, z);
        bridgeGroup.add(pole);
        const bulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
        bulb.position.set(side * (BRIDGE_HALF_W - 0.55), deckY + 5.65, z);
        bridgeGroup.add(bulb);
      }
    }
  }
  root.add(bridgeGroup);

  // =========================================================================
  // 5. VIKIKI-ENODEN COASTAL RAILWAY, 2-CAR VINTAGE TRAIN & SEASIDE CROSSING!
  // =========================================================================
  const TRACK_MIN_X = -650;
  const TRACK_MAX_X = 650;
  const getTrackZ = (x: number): number => getCoastlineZ(x) - 34;

  const railPts: Array<{ x: number; z: number }> = [];
  for (let x = TRACK_MIN_X; x <= TRACK_MAX_X; x += 16) {
    railPts.push({ x, z: getTrackZ(x) });
  }
  const railBallastMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b7078, roughness: 0.94, metalness: 0.04 }),
  );
  buildTerrainRibbon(railPts, 4.6, 0.12, railBallastMat, () => 2.6);

  // Steel twin rail strips
  const steelRailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.85 }),
  );
  const leftRailPts = railPts.map((p) => ({ x: p.x, z: p.z - 0.72 }));
  const rightRailPts = railPts.map((p) => ({ x: p.x, z: p.z + 0.72 }));
  buildTerrainRibbon(leftRailPts, 0.16, 0.24, steelRailMat, () => 2.6);
  buildTerrainRibbon(rightRailPts, 0.16, 0.24, steelRailMat, () => 2.6);

  // 3 Open-Air Vintage Coastal Train Stations
  const stationXs = [-430, 14, 430];
  const stationNames = ['West Cape Station', 'Vikiki Seaside Crossing', 'East Cove Station'];
  const platformMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd6dce3, roughness: 0.84 }),
  );
  const stationRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e5a3b, roughness: 0.55, metalness: 0.15 }),
  );
  for (let s = 0; s < stationXs.length; s++) {
    const sx = stationXs[s];
    const sz = getTrackZ(sx) - 4.4;
    const plat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.75, 4.2)), platformMat);
    plat.position.set(sx, 2.95, sz);
    plat.receiveShadow = true;
    root.add(plat);
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.25, 3.8)), stationRoofMat);
    canopy.position.set(sx, 6.2, sz);
    canopy.castShadow = true;
    root.add(canopy);
    for (const px of [-9, 0, 9]) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 8)), whiteSteelMat);
      col.position.set(sx + px, 4.6, sz);
      root.add(col);
    }
    // Interactive waiting bench on each station platform
    interactables.push({
      id: `station_bench_${s}`,
      kind: 'bench',
      label: `Sit at ${stationNames[s]}`,
      detail: 'Watch the green Enoden coastal train glide past Vikiki Bay',
      x: sx - 5,
      y: 3.35,
      z: sz,
      radius: 4.0,
      sitYaw: 0,
    });
  }

  // Famous Kamakurakokomae-style Seaside Railway Crossing (X = 0, Z = getTrackZ(0))!
  const crossingZ = getTrackZ(0);
  const crossingStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_crossing_stripe', maxAniso, 4, 1),
      roughness: 0.5,
    }),
  );
  const crossingRedLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff2222,
      emissiveIntensity: 0.15,
      roughness: 0.3,
    }),
  );
  const crossingBarPivots: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const postGroup = new THREE.Group();
    postGroup.position.set(side * 6.8, 2.6, crossingZ + side * 3.4);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 10)), crossingStripeMat);
    pole.position.y = 2.1;
    postGroup.add(pole);
    // Twin alternating red crossing flashers
    for (const ox of [-0.45, 0.45]) {
      const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 10)), crossingRedLampMat);
      lamp.position.set(ox, 3.3, 0.16);
      postGroup.add(lamp);
    }
    // Animated boom barrier arm
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.35, 0);
    const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 6.2, 8)), crossingStripeMat);
    bar.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bar.position.x = -side * 3.1;
    pivot.add(bar);
    postGroup.add(pivot);
    crossingBarPivots.push(pivot);
    root.add(postGroup);
  }

  // 2-Car Vintage Green-and-Cream Vikiki-Enoden Coastal Train!
  const trainGroup = new THREE.Group();
  const enodenSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_enoden_side', maxAniso),
      roughness: 0.42,
      metalness: 0.16,
    }),
  );
  const enodenFrontMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_enoden_front', maxAniso),
      roughness: 0.42,
      metalness: 0.18,
    }),
  );
  const enodenRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65, metalness: 0.35 }),
  );
  const darkBogieMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.45 }),
  );
  const carMaterials = [
    enodenFrontMat,
    enodenFrontMat,
    enodenRoofMat,
    darkBogieMat,
    enodenSideMat,
    enodenSideMat,
  ];
  for (const offsetX of [-8.2, 8.2]) {
    const car = new THREE.Group();
    car.position.x = offsetX;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15.2, 3.25, 2.75)), carMaterials);
    body.position.y = 2.18;
    body.castShadow = true;
    car.add(body);
    // Roof AC pods & diamond pantograph
    const ac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.42, 1.65)), whiteSteelMat);
    ac.position.set(0, 3.98, 0);
    car.add(ac);
    const panto = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.9, 1.3)), darkBogieMat);
    panto.position.set(-4.2, 4.25, 0);
    car.add(panto);
    // Bogies / wheel trucks
    for (const bx of [-4.6, 4.6]) {
      const bogie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.65, 2.2)), darkBogieMat);
      bogie.position.set(bx, 0.42, 0);
      car.add(bogie);
    }
    trainGroup.add(car);
  }
  root.add(trainGroup);

  // Train animation state
  let trainX = -140;
  let trainDir = 1;
  let trainStopTimer = 0;
  let lastStoppedStation = -1;
  let trainSpeedNow = 24;

  // =========================================================================
  // 6. VIKIKI-ENOSHIMA SEA CANDLE LIGHTHOUSE & ISLAND BENTEN SHRINE
  // =========================================================================
  const summitY = getTerrainHeightRaw(ISLAND_CX, ISLAND_CZ);
  const seaCandleGroup = new THREE.Group();
  seaCandleGroup.position.set(ISLAND_CX, summitY, ISLAND_CZ);

  const seaCandleGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_seacandle_glass', maxAniso, 3, 6),
      roughness: 0.2,
      metalness: 0.55,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.15,
    }),
  );
  // Wide stone & garden base pavilion
  const scBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(16, 19, 5.5, 16)), bridgeConcreteMat);
  scBase.position.y = 2.5;
  scBase.receiveShadow = true;
  seaCandleGroup.add(scBase);

  // Inverted-cone tapered steel & glass lattice tower shaft (iconic Enoshima Sea Candle silhouette!)
  const scShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.8, 10.5, 42, 16)), seaCandleGlassMat);
  scShaft.position.y = 25;
  scShaft.castShadow = true;
  seaCandleGroup.add(scShaft);

  // Glass Sky Observation Deck (y = SEACANDLE_DECK_Y in world coords!)
  const deckLocalY = SEACANDLE_DECK_Y - summitY;
  const scDeckFloor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(11.5, 9.8, 2.2, 24)), whiteSteelMat);
  scDeckFloor.position.y = deckLocalY - 1.1;
  seaCandleGroup.add(scDeckFloor);

  const scDeckGlass = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(11.3, 11.3, 3.6, 24, 1, true)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.34,
        roughness: 0.1,
        metalness: 0.4,
        side: THREE.DoubleSide,
      }),
    ),
  );
  scDeckGlass.position.y = deckLocalY + 1.8;
  seaCandleGroup.add(scDeckGlass);

  const scCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.2, 11.8, 2.4, 24)), whiteSteelMat);
  scCrown.position.y = deckLocalY + 4.8;
  seaCandleGroup.add(scCrown);

  // Rotating Lighthouse Beacon & Volumetric Glow Beam
  const beaconPivot = new THREE.Group();
  beaconPivot.position.y = deckLocalY + 7.2;
  const beaconCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 3.2, 12)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfde047,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      }),
    ),
  );
  beaconPivot.add(beaconCore);
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beamGeo = trackGeo(new THREE.ConeGeometry(22, 190, 16, 1, true));
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(95, 0, 0);
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  const beam2 = new THREE.Mesh(beamGeo, beamMat);
  beam2.rotation.y = Math.PI;
  beaconPivot.add(beam1, beam2);
  seaCandleGroup.add(beaconPivot);
  root.add(seaCandleGroup);
  addBoxCollider(ISLAND_CX, ISLAND_CZ, 11, 11, summitY - 2, summitY + 28);

  // Interactive Sky Elevator at base + Return Lift on Sky Deck!
  interactables.push({
    id: 'seacandle_elevator_up',
    kind: 'seacandle_up',
    label: 'Ride Sea Candle Elevator',
    detail: 'Ascend to the 82m panoramic lighthouse sky deck',
    x: ISLAND_CX,
    y: summitY + 1,
    z: ISLAND_CZ - 18,
    radius: 5.5,
  });
  interactables.push({
    id: 'seacandle_elevator_down',
    kind: 'seacandle_down',
    label: 'Return to Island Summit',
    detail: 'Take the elevator back down to Vikiki-Enoshima Plaza',
    x: ISLAND_CX,
    y: SEACANDLE_DECK_Y,
    z: ISLAND_CZ - 7.2,
    radius: 5.0,
  });

  // Benten Island Shrine & East Cliff Vermilion Torii Shrines
  const vermilionMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.44, metalness: 0.08 }),
  );
  const darkRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_roof_kawara_slate', maxAniso, 3, 2),
      roughness: 0.6,
    }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.25, metalness: 0.85 }),
  );

  const buildToriiGate = (x: number, z: number, rotY: number, scale = 1) => {
    const g = new THREE.Group();
    const gy = getTerrainHeightRaw(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);
    const pGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 9.2, 10));
    const leftP = new THREE.Mesh(pGeo, vermilionMat);
    leftP.position.set(-3.4, 4.6, 0);
    const rightP = new THREE.Mesh(pGeo, vermilionMat);
    rightP.position.set(3.4, 4.6, 0);
    const kasagi = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.2, 0.85, 1.15)), vermilionMat);
    kasagi.position.y = 9.3;
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 0.32, 1.28)), darkBogieMat);
    cap.position.y = 9.85;
    const nuki = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.52, 0.55)), vermilionMat);
    nuki.position.y = 7.45;
    g.add(leftP, rightP, kasagi, cap, nuki);
    root.add(g);
  };

  buildToriiGate(0, 276, 0, 1.15); // Island Bridgehead Grand Torii
  buildToriiGate(0, 318, 0, 0.92); // Benten Shrine Approach Torii
  buildToriiGate(492, 42, -0.45, 1.05); // East Surf Cliff Ocean Torii

  const buildShrinePavilion = (id: string, title: string, x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    const gy = getTerrainHeightRaw(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 1.4, 10)), concreteMat);
    base.position.y = 0.7;
    const hall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(11.5, 5.2, 7.6)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.8 })),
    );
    hall.position.y = 3.8;
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(10.5, 4.2, 4)), darkRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 8.4;
    const bell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.65, 12, 10)), goldMat);
    bell.position.set(0, 4.8, 4.2);
    const rope = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.4, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.9 })),
    );
    rope.position.set(0, 3.2, 4.2);
    g.add(base, hall, roof, bell, rope);
    root.add(g);
    addBoxCollider(x, z, 6.2, 4.8, gy - 1, gy + 12);

    interactables.push({
      id,
      kind: 'shrine_bell',
      label: `Ring ${title} Bell`,
      detail: 'Chime the brass suzu bell and draw a coastal Omikuji fortune',
      x: x + Math.sin(rotY) * 6.5,
      y: gy + 1,
      z: z + Math.cos(rotY) * 6.5,
      radius: 5.5,
    });
  };

  buildShrinePavilion('shrine_benten', 'Benten Island Shrine', 0, 344, Math.PI);
  buildShrinePavilion('shrine_cliff', 'East Cliff Ocean Shrine', 515, 22, Math.PI * 0.75);
  buildShrinePavilion('shrine_hydrangea', 'Hydrangea Hill Temple', 260, -335, 0);

  // =========================================================================
  // 7. COMPOSITE COASTAL JAPANESE HOUSES, VILLAS & SHOTENGAI SHOPS (190+!)
  // =========================================================================
  const houseStyles = [
    {
      wall: getVikikiTexture('vikiki_house_traditional_wood', maxAniso),
      roof: getVikikiTexture('vikiki_roof_kawara_blue', maxAniso, 3, 2),
    },
    {
      wall: getVikikiTexture('vikiki_house_stucco_cream', maxAniso),
      roof: getVikikiTexture('vikiki_roof_kawara_slate', maxAniso, 3, 2),
    },
    {
      wall: getVikikiTexture('vikiki_villa_sky_blue', maxAniso),
      roof: getVikikiTexture('vikiki_roof_kawara_slate', maxAniso, 3, 2),
    },
    {
      wall: getVikikiTexture('vikiki_villa_coastal_white', maxAniso),
      roof: getVikikiTexture('vikiki_roof_teal_shingle', maxAniso, 3, 2),
    },
    {
      wall: getVikikiTexture('vikiki_house_traditional_wood', maxAniso),
      roof: getVikikiTexture('vikiki_roof_terracotta', maxAniso, 3, 2),
    },
  ];
  const wallMats = houseStyles.map((s) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: s.wall,
        roughness: 0.78,
        metalness: 0.04,
      }),
    ),
  );
  const roofMats = houseStyles.map((s) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: s.roof,
        roughness: 0.45,
        metalness: 0.14,
      }),
    ),
  );
  const nightWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffb347,
      emissiveIntensity: 0.0,
      roughness: 0.25,
    }),
  );

  // Build composite gabled roof geometry (beveled prism with overhanging eaves)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.56, 0);
  gableShape.lineTo(0.56, 0);
  gableShape.lineTo(0, 0.44);
  gableShape.closePath();
  const gableGeo = trackGeo(
    new THREE.ExtrudeGeometry(gableShape, {
      depth: 1.12,
      bevelEnabled: false,
    }),
  );
  gableGeo.translate(0, 0, -0.56);

  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const housePlacements: Array<{
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    style: number;
  }> = [];

  // Hand-crafted hero houses framing the Iconic Shinkai Slope (Image 1 & 2!)
  const heroSlopeHouses: Array<[number, number, number, number, number, number, number]> = [
    [-16, -268, 12, 7.6, 10, 0.05, 0],
    [16.5, -262, 13, 8.2, 11, -0.05, 1],
    [-17, -238, 11.5, 7.2, 10, 0.06, 2], // Sky-blue coastal villa like Image 2!
    [17, -232, 12, 7.8, 10.5, -0.06, 3], // White & teal-roofed villa like Image 3!
    [-16.5, -206, 12, 7.0, 9.5, 0.04, 0],
    [16.5, -200, 11.5, 7.4, 10, -0.04, 4],
    [-17.5, -172, 12.5, 8.0, 10.5, 0.02, 3],
    [17.5, -166, 12, 7.2, 10, -0.02, 0],
    [-16, -304, 12, 8.2, 10, 0.04, 1],
    [16.5, -300, 12.5, 7.8, 10.5, -0.04, 0],
    [-17, -338, 12, 7.5, 10, 0.05, 2],
    [17, -334, 12, 8.0, 10, -0.05, 3],
  ];
  for (const [x, z, w, h, d, rotY, style] of heroSlopeHouses) {
    const gy = getTerrainHeightRaw(x, z);
    housePlacements.push({ x, y: gy, z, w, h, d, rotY, style });
    addBoxCollider(x, z, w * 0.52, d * 0.52, gy - 4, gy + h + 6);
  }

  // Fill sweeping hillside coastal town neighborhoods across the full 1.4 km width!
  for (let i = 0; i < 210; i++) {
    const x = -600 + rand() * 1200;
    const coastZ = getCoastlineZ(x);
    const z = coastZ - 58 - rand() * 340;
    // Keep clear of the 3 slope avenues, mid-hill cross road, and parks
    if (Math.abs(x) < 25) continue;
    if (Math.abs(x + 260) < 26) continue;
    if (Math.abs(x - 260) < 26) continue;
    if (Math.abs(z + 260) < 18) continue;
    if (Math.abs(z + 385) < 18) continue;
    if (Math.hypot(x + 480, z + 390) < 75) continue; // Windmill Meadow clear
    if (Math.hypot(x - 260, z + 335) < 48) continue; // Hydrangea Temple clear

    // Avoid overlapping existing placements
    let tooClose = false;
    for (let j = 0; j < housePlacements.length; j++) {
      const o = housePlacements[j];
      if (Math.hypot(o.x - x, o.z - z) < 18) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const w = 9.5 + rand() * 6.5;
    const h = 5.8 + rand() * 4.4;
    const d = 8.5 + rand() * 5.2;
    const gy = getTerrainHeightRaw(x, z);
    const rotY = (rand() - 0.5) * 0.28;
    const style = Math.floor(rand() * houseStyles.length);
    housePlacements.push({ x, y: gy, z, w, h, d, rotY, style });
    addBoxCollider(x, z, w * 0.5, d * 0.5, gy - 5, gy + h + 5);
  }

  // Group houses by style into ultra-fast InstancedMeshes (retaining foundation + walls + gabled roof + night window glow!)
  const styleBuckets = houseStyles.map(() => [] as typeof housePlacements);
  housePlacements.forEach((hp) => styleBuckets[hp.style].push(hp));

  // Concrete hillside retaining plinth under every house so zero houses float on sloped ground!
  const allFoundations = new THREE.InstancedMesh(unitBoxGeo, concreteMat, housePlacements.length);
  const allNightWins = new THREE.InstancedMesh(unitBoxGeo, nightWindowMat, housePlacements.length);
  housePlacements.forEach((hp, idx) => {
    tmpP.set(hp.x, hp.y - 2.6, hp.z);
    tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hp.rotY);
    tmpS.set(hp.w + 0.8, 5.8, hp.d + 0.8);
    tmpM.compose(tmpP, tmpQ, tmpS);
    allFoundations.setMatrixAt(idx, tmpM);

    tmpP.set(hp.x, hp.y + hp.h * 0.55, hp.z);
    tmpS.set(hp.w * 1.01, hp.h * 0.42, hp.d * 1.01);
    tmpM.compose(tmpP, tmpQ, tmpS);
    allNightWins.setMatrixAt(idx, tmpM);
  });
  allFoundations.instanceMatrix.needsUpdate = true;
  allFoundations.computeBoundingSphere();
  allNightWins.instanceMatrix.needsUpdate = true;
  allNightWins.computeBoundingSphere();
  allNightWins.visible = false;
  root.add(allFoundations, allNightWins);

  styleBuckets.forEach((bucket, styleIdx) => {
    if (bucket.length === 0) return;
    const wallInst = new THREE.InstancedMesh(unitBoxGeo, wallMats[styleIdx], bucket.length);
    const roofInst = new THREE.InstancedMesh(gableGeo, roofMats[styleIdx], bucket.length);
    wallInst.castShadow = true;
    wallInst.receiveShadow = true;
    roofInst.castShadow = true;

    bucket.forEach((hp, i) => {
      tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hp.rotY);
      tmpP.set(hp.x, hp.y + hp.h * 0.5, hp.z);
      tmpS.set(hp.w, hp.h, hp.d);
      tmpM.compose(tmpP, tmpQ, tmpS);
      wallInst.setMatrixAt(i, tmpM);

      tmpP.set(hp.x, hp.y + hp.h - 0.15, hp.z);
      tmpS.set(hp.w * 1.06, hp.h * 0.9, hp.d * 1.05);
      tmpM.compose(tmpP, tmpQ, tmpS);
      roofInst.setMatrixAt(i, tmpM);
    });
    wallInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    roofInst.instanceMatrix.needsUpdate = true;
    roofInst.computeBoundingSphere();
    root.add(wallInst, roofInst);
  });

  // =========================================================================
  // 8. INTERACTIVE SHOPS, CAFES, VENDING MACHINES, BENCHES & BIKE RACKS
  // =========================================================================
  const buildShop = (
    id: string,
    title: string,
    detail: string,
    texId: string,
    x: number,
    z: number,
    rotY: number,
  ) => {
    const gy = getTerrainHeightRaw(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;

    const frontMat = trackMat(
      new THREE.MeshStandardMaterial({ map: getVikikiTexture(texId, maxAniso), roughness: 0.65 }),
    );
    const sideMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe5e0d5, roughness: 0.82 }));
    const box = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.4, 6.2, 8.8)),
      [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat],
    );
    box.position.y = 3.1;
    box.castShadow = true;
    box.receiveShadow = true;
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.4, 0.7, 9.8)), roofMats[0]);
    roof.position.y = 6.45;
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.2, 4.5, 9.6)), concreteMat);
    base.position.y = -2.2;
    g.add(base, box, roof);
    root.add(g);
    addBoxCollider(x, z, 6.4, 4.6, gy - 3, gy + 8);

    interactables.push({
      id,
      kind: 'cafe',
      label: `Visit ${title}`,
      detail,
      x: x + Math.sin(rotY) * 6.8,
      y: gy + 1,
      z: z + Math.cos(rotY) * 6.8,
      radius: 5.2,
    });
  };

  // Old Town Coastal Shotengai & Beachfront Shops
  buildShop(
    'shop_ocean_cafe',
    'Ocean Breeze Cafe',
    'Order an iced Shonan latte overlooking Vikiki Bay',
    'vikiki_shop_ocean_cafe',
    -242,
    -198,
    -Math.PI / 2,
  );
  buildShop(
    'shop_shonan_ramen',
    'Shonan Coastal Ramen',
    'Enjoy steaming shio-ramen with fresh sea breeze',
    'vikiki_shop_shonan_ramen',
    -278,
    -218,
    Math.PI / 2,
  );
  buildShop(
    'shop_matcha_bakery',
    'Matcha & Taiyaki Bakery',
    'Pick up warm matcha taiyaki waffles',
    'vikiki_shop_matcha_bakery',
    -242,
    -234,
    -Math.PI / 2,
  );
  buildShop(
    'shop_surf_rental',
    'Vikiki Surf & Cycle Shack',
    'Browse surfboards & beach cruiser bicycles',
    'vikiki_shop_surf_rental',
    162,
    getCoastlineZ(162) - 48,
    0,
  );
  buildShop(
    'shop_fish_market',
    'Harbor Seafood Market',
    'Taste grilled seaside scallops at West Cape Marina',
    'vikiki_shop_fish_market',
    -418,
    -46,
    0,
  );

  // Iconic Japanese Coastal Vending Machines (dispense Ramune / Iced Coffee + stamina boost!)
  const vendFrontMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_vending_machine', maxAniso),
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.32,
    }),
  );
  const vendSideMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.25 }),
  );
  const vendGeo = trackGeo(new THREE.BoxGeometry(1.5, 2.55, 1.05));
  const vendSpots: Array<[number, number, number, string]> = [
    [9.2, -252, -Math.PI / 2, 'Slope Overlook'],
    [-11.5, getCoastlineZ(-11.5) - 26, 0, 'Seaside Crossing'],
    [-249, -184, -Math.PI / 2, 'Old Town Arcade'],
    [138, getCoastlineZ(138) - 10, 0, 'Crescent Beach'],
    [12, 286, -Math.PI / 2, 'Enoshima Island Gate'],
  ];
  vendSpots.forEach(([vx, vz, rotY, loc], i) => {
    const gy = getTerrainHeightRaw(vx, vz);
    const vm = new THREE.Mesh(vendGeo, [
      vendSideMat,
      vendSideMat,
      vendSideMat,
      vendSideMat,
      vendFrontMat,
      vendSideMat,
    ]);
    vm.position.set(vx, gy + 1.28, vz);
    vm.rotation.y = rotY;
    vm.castShadow = true;
    root.add(vm);
    interactables.push({
      id: `vending_${i}`,
      kind: 'vending',
      label: 'Buy Cold Ramune Soda',
      detail: `${loc} Vending Machine — refreshing sprint boost!`,
      x: vx,
      y: gy + 1,
      z: vz,
      radius: 4.0,
    });
  });

  // Parked Coastal Rental Bicycle Racks (5 spots across 1.6 km — press E to hop on a Bicycle!)
  const bikeFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.32, metalness: 0.65 }),
  );
  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
  const wheelGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.06, 8, 16));
  const bikeRackSpots: Array<[number, number, string]> = [
    [8.2, -276, 'Shinkai Slope Bike Stand'],
    [12.5, getCoastlineZ(12.5) - 12, 'Seaside Crossing Bike Rack'],
    [122, getCoastlineZ(122) - 8, 'Golden Beach Boardwalk Bikes'],
    [-11.5, 272, 'Enoshima Island Bike Dock'],
    [-250, -190, 'Old Town Cafe Bike Stand'],
  ];
  bikeRackSpots.forEach(([bx, bz, title], i) => {
    const gy = getTerrainHeightRaw(bx, bz);
    const rack = new THREE.Group();
    rack.position.set(bx, gy, bz);
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.14, 2.2)), concreteMat);
    pad.position.y = 0.07;
    rack.add(pad);
    // 3 parked cruiser bicycles rendered in composite detail
    for (let b = -1; b <= 1; b++) {
      const bike = new THREE.Group();
      bike.position.set(b * 1.25, 0.48, 0);
      const w1 = new THREE.Mesh(wheelGeo, tireMat);
      w1.position.set(0, 0, -0.58);
      w1.rotation.y = Math.PI / 2;
      const w2 = new THREE.Mesh(wheelGeo, tireMat);
      w2.position.set(0, 0, 0.58);
      w2.rotation.y = Math.PI / 2;
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.48, 1.15)), bikeFrameMat);
      frame.position.y = 0.25;
      const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6)), whiteSteelMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.65, 0.45);
      bike.add(w1, w2, frame, bar);
      rack.add(bike);
    }
    root.add(rack);
    interactables.push({
      id: `bike_rack_${i}`,
      kind: 'bike_rack',
      label: `Ride Rental Bicycle`,
      detail: `${title} — cruise Vikiki's coastal hills & bridge`,
      x: bx,
      y: gy + 0.8,
      z: bz,
      radius: 4.5,
    });
  });

  // =========================================================================
  // 9. UTILITY POLES, OVERHEAD POWER LINES & ORANGE CONVEX STREET MIRRORS
  // =========================================================================
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.88 }));
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 11.5, 8));
  const crossArmGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.16, 0.16));
  const poleCoords: Array<{ x: number; y: number; z: number }> = [];

  // Line both sides of the Iconic Slope & Coastal Route 134 with authentic Japanese poles!
  for (let z = -420; z <= -120; z += 36) {
    const px = z % 72 === 0 ? -8.6 : 8.6;
    poleCoords.push({ x: px, y: getTerrainHeightRaw(px, z), z });
  }
  for (let x = -560; x <= 560; x += 48) {
    const pz = getCoastlineZ(x) - 26;
    poleCoords.push({ x, y: 2.6, z: pz });
  }

  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCoords.length);
  const armInst = new THREE.InstancedMesh(crossArmGeo, poleMat, poleCoords.length);
  poleCoords.forEach((p, i) => {
    tmpP.set(p.x, p.y + 5.6, p.z);
    tmpQ.identity();
    tmpS.set(1, 1, 1);
    tmpM.compose(tmpP, tmpQ, tmpS);
    poleInst.setMatrixAt(i, tmpM);

    tmpP.set(p.x, p.y + 10.6, p.z);
    tmpM.compose(tmpP, tmpQ, tmpS);
    armInst.setMatrixAt(i, tmpM);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  armInst.instanceMatrix.needsUpdate = true;
  armInst.computeBoundingSphere();
  root.add(poleInst, armInst);

  // Authentic overhead sagging black power wires along the Iconic Slope & Coastal Highway!
  const wireVerts: number[] = [];
  const addWireSpan = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    const segs = 6;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const sag0 = Math.sin(t0 * Math.PI) * 1.15;
      const sag1 = Math.sin(t1 * Math.PI) * 1.15;
      wireVerts.push(
        ax + (bx - ax) * t0,
        ay + (by - ay) * t0 - sag0,
        az + (bz - az) * t0,
        ax + (bx - ax) * t1,
        ay + (by - ay) * t1 - sag1,
        az + (bz - az) * t1,
      );
    }
  };
  for (let i = 0; i < poleCoords.length - 1; i++) {
    const a = poleCoords[i];
    const b = poleCoords[i + 1];
    if (Math.hypot(a.x - b.x, a.z - b.z) < 62) {
      addWireSpan(a.x - 0.9, a.y + 10.5, a.z, b.x - 0.9, b.y + 10.5, b.z);
      addWireSpan(a.x + 0.9, a.y + 10.5, a.z, b.x + 0.9, b.y + 10.5, b.z);
      addWireSpan(a.x, a.y + 9.4, a.z, b.x, b.y + 9.4, b.z);
    }
  }
  const wireGeo = trackGeo(new THREE.BufferGeometry());
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
  const wireLines = new THREE.LineSegments(
    wireGeo,
    trackMat(new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.72 })),
  );
  root.add(wireLines);

  // Signature Orange-Pole Convex Traffic Mirrors (Image 2!)
  const orangePoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
  const mirrorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.08, metalness: 0.92 }));
  const mirrorSpots: Array<[number, number]> = [
    [6.8, -245],
    [-6.8, -180],
    [7.2, -138],
    [-253, -210],
  ];
  mirrorSpots.forEach(([mx, mz]) => {
    const gy = getTerrainHeightRaw(mx, mz);
    const mg = new THREE.Group();
    mg.position.set(mx, gy, mz);
    const p = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.08, 3.4, 8)), orangePoleMat);
    p.position.y = 1.7;
    const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16)), orangePoleMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 3.2;
    const glass = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45)), mirrorMat);
    glass.rotation.x = Math.PI / 2;
    glass.position.set(0, 3.2, 0.02);
    mg.add(p, rim, glass);
    root.add(mg);
  });

  // =========================================================================
  // 10. WEST CAPE MARINA, BEACH UMBRELLAS/CHAIRS, WINDMILL RIDGE & FOLIAGE
  // =========================================================================
  // West Cape Marina Wooden Piers & Bobbing Sailboats / Fishing Boats
  const marinaGroup = new THREE.Group();
  const pierOffsets = [-465, -425, -385];
  pierOffsets.forEach((px, idx) => {
    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.65, 58)), boardwalkMat);
    pier.position.set(px, 1.35, 18);
    pier.receiveShadow = true;
    marinaGroup.add(pier);
    if (idx === 1) {
      interactables.push({
        id: 'harbor_bell_pier',
        kind: 'harbor_bell',
        label: 'Ring Marina Harbor Bell',
        detail: 'Sound the West Cape Marina bronze fog bell across Vikiki Bay',
        x: px,
        y: 1.7,
        z: 42,
        radius: 5.5,
      });
    }
  });
  // White-and-Red Harbor Breakwater Lighthouse
  const hlGroup = new THREE.Group();
  hlGroup.position.set(-512, 1.2, 74);
  const hlBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.2, 6.2, 3.2, 12)), concreteMat);
  const hlTower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.2, 3.2, 18, 14)), whiteSteelMat);
  hlTower.position.y = 10;
  const hlBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.55, 2.75, 3.6, 14)), vermilionMat);
  hlBand.position.y = 13.5;
  const hlCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.8, 3.2, 14)), vermilionMat);
  hlCap.position.y = 20.5;
  hlGroup.add(hlBase, hlTower, hlBand, hlCap);
  marinaGroup.add(hlGroup);
  root.add(marinaGroup);

  // Bobbing Sailboats & Fishing Boats across Vikiki Bay
  const boats: Array<{ group: THREE.Group; baseY: number; phase: number; radius: number }> = [];
  const boatHullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.1 }));
  const boatStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }));
  const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }));
  const boatCoords: Array<[number, number, number]> = [
    [-446, 38, 0.2],
    [-405, 52, -0.3],
    [-362, 28, 0.1],
    [-210, 140, 0.8],
    [195, 175, -0.6],
    [320, 260, -1.1],
    [-280, 310, 0.9],
    [130, 355, 0.4],
  ];
  boatCoords.forEach(([bx, bz, rotY], i) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.35, bz);
    bg.rotation.y = rotY;
    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.35, 8.6)), boatHullMat);
    hull.position.y = 0.4;
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.32, 0.36, 8.7)), boatStripeMat);
    stripe.position.y = 0.35;
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 9.2, 6)), whiteSteelMat);
    mast.position.set(0, 5.2, -0.4);
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0, 7.6);
    sailShape.lineTo(4.6, 0.8);
    sailShape.closePath();
    const sail = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(sailShape)), sailMat);
    sail.rotation.y = Math.PI / 2;
    sail.position.set(0.1, 1.8, -0.4);
    bg.add(hull, stripe, mast, sail);
    root.add(bg);
    boats.push({ group: bg, baseY: 0.32, phase: i * 1.15, radius: 0.18 });
  });

  // Crescent Beach Umbrellas, Wooden Deck Chairs & Interactive Oceanview Benches
  const umbrellaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_umbrella_stripe', maxAniso, 2, 1),
      roughness: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  const umbrellaConeGeo = trackGeo(new THREE.ConeGeometry(2.3, 1.05, 12, 1, true));
  const umbrellaPoleGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 3.1, 6));
  const benchWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb08256, roughness: 0.82 }));
  const beachUmbrellaXs = [-210, -172, -134, -96, 62, 98, 134, 170, 206, 242];
  beachUmbrellaXs.forEach((ux, i) => {
    const uz = getCoastlineZ(ux) + 14 + (i % 2) * 8;
    const gy = getTerrainHeightRaw(ux, uz);
    const ug = new THREE.Group();
    ug.position.set(ux, gy, uz);
    const p = new THREE.Mesh(umbrellaPoleGeo, whiteSteelMat);
    p.position.y = 1.5;
    const c = new THREE.Mesh(umbrellaConeGeo, umbrellaMat);
    c.position.y = 2.85;
    const chair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.36, 2.1)), benchWoodMat);
    chair.position.set(1.3, 0.35, 0.2);
    ug.add(p, c, chair);
    root.add(ug);
    if (i === 5 || i === 6) {
      interactables.push({
        id: `beach_chair_${i}`,
        kind: 'bench',
        label: 'Relax on Beach Deck Chair',
        detail: 'Take in the sparkling Vikiki Bay ocean waves',
        x: ux + 1.3,
        y: gy + 0.5,
        z: uz + 0.2,
        radius: 4.0,
        sitYaw: 0,
      });
    }
  });

  // Sunset Windmill Ridge (3 Giant Animated Coastal Wind Turbines!)
  const windmillRotors: THREE.Group[] = [];
  const windmillSpots: Array<[number, number]> = [
    [-480, -390],
    [-430, -425],
    [-535, -360],
  ];
  windmillSpots.forEach(([wx, wz], idx) => {
    const gy = getTerrainHeightRaw(wx, wz);
    const wg = new THREE.Group();
    wg.position.set(wx, gy, wz);
    wg.rotation.y = 0.45;
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 1.45, 34, 12)), whiteSteelMat);
    mast.position.y = 17;
    mast.castShadow = true;
    const hub = new THREE.Group();
    hub.position.set(0, 34, 1.2);
    const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.15, 10, 10)), whiteSteelMat);
    hub.add(nose);
    for (let b = 0; b < 3; b++) {
      const bladePivot = new THREE.Group();
      bladePivot.rotation.z = (b / 3) * Math.PI * 2 + idx * 0.6;
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 14.5, 0.22)), whiteSteelMat);
      blade.position.y = 7.4;
      bladePivot.add(blade);
      hub.add(bladePivot);
    }
    wg.add(mast, hub);
    root.add(wg);
    windmillRotors.push(hub);
  });

  // Scenic Oceanview Overlook Bench at Windmill Ridge & Iconic Shinkai Slope
  const benchCoords: Array<[number, number, number, string]> = [
    [-465, -352, 0.45, 'Sunset Windmill Overlook'],
    [-8.8, -280, 0.1, 'Shinkai Vista Overlook'],
    [11.5, 422, 0, 'Sea Candle Island Overlook'],
  ];
  benchCoords.forEach(([bx, bz, yaw, name], i) => {
    const gy = getTerrainHeightRaw(bx, bz);
    const bg = new THREE.Group();
    bg.position.set(bx, gy, bz);
    bg.rotation.y = yaw;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.16, 0.72)), benchWoodMat);
    seat.position.y = 0.55;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.58, 0.12)), benchWoodMat);
    back.position.set(0, 0.92, -0.32);
    bg.add(seat, back);
    root.add(bg);
    interactables.push({
      id: `vista_bench_${i}`,
      kind: 'bench',
      label: `Sit at ${name}`,
      detail: 'Enjoy a calm panoramic view of Vikiki Coast',
      x: bx,
      y: gy + 0.5,
      z: bz,
      radius: 4.0,
      sitYaw: yaw,
    });
  });

  // =========================================================================
  // 11. INSTANCED COASTAL PINES, PALM TREES & BLOOMING KAMAKURA HYDRANGEAS (500+)
  // =========================================================================
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4f39, roughness: 0.92 }));
  const pineCanopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b7d42, roughness: 0.85 }));
  const hydrangeaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getVikikiTexture('vikiki_hydrangea_blooms', maxAniso),
      roughness: 0.8,
    }),
  );

  const treeSpots: Array<{ x: number; y: number; z: number; scale: number; tint: THREE.Color }> = [];
  const paletteTints = [
    new THREE.Color(0x4f9d4c),
    new THREE.Color(0x3a8244),
    new THREE.Color(0x66ad52),
    new THREE.Color(0x2e6f3d),
  ];
  for (let i = 0; i < 420; i++) {
    let tx: number;
    let tz: number;
    if (i < 75) {
      // Lush forested Vikiki-Enoshima Island!
      const ang = rand() * Math.PI * 2;
      const rad = 28 + rand() * 145;
      tx = ISLAND_CX + Math.cos(ang) * rad * 1.05;
      tz = ISLAND_CZ + Math.sin(ang) * rad * 0.82;
      if (Math.abs(tx) < 16 && tz < ISLAND_CZ + 15) continue; // Keep shrine path clear
    } else {
      // Mainland coastal hillsides, headlands & mountain ridges
      tx = -710 + rand() * 1420;
      const cz = getCoastlineZ(tx);
      tz = cz - 46 - rand() * 580;
      if (Math.abs(tx) < 20 && tz > -460) continue;
      if (Math.abs(tx + 260) < 22 && tz > -440) continue;
      if (Math.abs(tx - 260) < 22 && tz > -440) continue;
      if (Math.abs(tz + 260) < 14 || Math.abs(tz + 385) < 14) continue;
    }
    const ty = getTerrainHeightRaw(tx, tz);
    if (ty < 2.2) continue;
    treeSpots.push({
      x: tx,
      y: ty,
      z: tz,
      scale: 0.8 + rand() * 1.15,
      tint: paletteTints[i % paletteTints.length],
    });
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.45, 5.2, 6));
  const crownGeo = trackGeo(new THREE.DodecahedronGeometry(3.4, 1));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, pineCanopyMat, treeSpots.length);
  crownInst.castShadow = true;
  treeSpots.forEach((t, i) => {
    tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.37);
    tmpP.set(t.x, t.y + 2.4 * t.scale, t.z);
    tmpS.set(t.scale, t.scale, t.scale);
    tmpM.compose(tmpP, tmpQ, tmpS);
    trunkInst.setMatrixAt(i, tmpM);

    tmpP.set(t.x, t.y + 6.2 * t.scale, t.z);
    tmpS.set(t.scale * 1.12, t.scale * 0.88, t.scale * 1.12);
    tmpM.compose(tmpP, tmpQ, tmpS);
    crownInst.setMatrixAt(i, tmpM);
    crownInst.setColorAt(i, t.tint);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  crownInst.computeBoundingSphere();
  root.add(trunkInst, crownInst);

  // Kamakura Blue/Violet/Pink Hydrangea Flower Bushes along Iconic Slope & Hydrangea Temple!
  const hydSpots: Array<{ x: number; y: number; z: number; s: number }> = [];
  for (let z = -340; z <= -140; z += 14) {
    hydSpots.push({ x: -8.2, y: getTerrainHeightRaw(-8.2, z), z, s: 1.25 + (Math.abs(z) % 5) * 0.14 });
    hydSpots.push({ x: 8.2, y: getTerrainHeightRaw(8.2, z), z, s: 1.25 + (Math.abs(z) % 4) * 0.16 });
  }
  for (let i = 0; i < 64; i++) {
    const hx = 225 + rand() * 70;
    const hz = -350 + rand() * 90;
    hydSpots.push({ x: hx, y: getTerrainHeightRaw(hx, hz), z: hz, s: 1.4 + rand() * 1.1 });
  }
  const hydGeo = trackGeo(new THREE.DodecahedronGeometry(1.15, 1));
  const hydInst = new THREE.InstancedMesh(hydGeo, hydrangeaMat, hydSpots.length);
  hydSpots.forEach((h, i) => {
    tmpP.set(h.x, h.y + 0.65 * h.s, h.z);
    tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.9);
    tmpS.set(h.s * 1.2, h.s * 0.85, h.s * 1.2);
    tmpM.compose(tmpP, tmpQ, tmpS);
    hydInst.setMatrixAt(i, tmpM);
  });
  hydInst.instanceMatrix.needsUpdate = true;
  hydInst.computeBoundingSphere();
  root.add(hydInst);

  // =========================================================================
  // 12. AMBIENT COASTAL KEI VANS & CIRCLING SEAGULLS
  // =========================================================================
  const keiCars: Array<{ group: THREE.Group; t: number; speed: number; lane: number }> = [];
  const keiColors = [0xf8fafc, 0xfef3c7, 0xbae6fd, 0xd1fae5, 0xfecdd3];
  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    const paintMat = trackMat(
      new THREE.MeshStandardMaterial({ color: keiColors[i % keiColors.length], roughness: 0.34, metalness: 0.18 }),
    );
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 1.55, 4.1)), paintMat);
    body.position.y = 1.05;
    body.castShadow = true;
    const cabin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.86, 0.72, 2.6)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.18, metalness: 0.5 })),
    );
    cabin.position.set(0, 1.5, -0.15);
    cg.add(body, cabin);
    root.add(cg);
    keiCars.push({ group: cg, t: i / 8, speed: 0.018 + (i % 3) * 0.004, lane: i % 2 === 0 ? 1 : -1 });
  }

  // Circling coastal seagulls over the crescent bay!
  const seagulls: Array<{ group: THREE.Group; leftWing: THREE.Mesh; rightWing: THREE.Mesh; angle: number; radius: number; height: number; speed: number }> = [];
  const gullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
  const gullWingGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.08, 0.45));
  for (let i = 0; i < 14; i++) {
    const gg = new THREE.Group();
    const body = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.9, 6)), gullMat);
    body.rotation.x = Math.PI / 2;
    const lw = new THREE.Mesh(gullWingGeo, gullMat);
    lw.position.x = -0.68;
    const rw = new THREE.Mesh(gullWingGeo, gullMat);
    rw.position.x = 0.68;
    gg.add(body, lw, rw);
    root.add(gg);
    seagulls.push({
      group: gg,
      leftWing: lw,
      rightWing: rw,
      angle: (i / 14) * Math.PI * 2,
      radius: 90 + (i % 5) * 65,
      height: 26 + (i % 4) * 11,
      speed: 0.14 + (i % 3) * 0.04,
    });
  }

  // =========================================================================
  // GROUNDING, COLLISION & INTERACTION HELPERS
  // =========================================================================
  const getGroundHeightAt = (x: number, z: number, currentY = 0): number => {
    // Sky Observation Deck on top of Sea Candle Lighthouse!
    const distCandle = Math.hypot(x - ISLAND_CX, z - ISLAND_CZ);
    if (distCandle <= 10.6 && currentY >= SEACANDLE_DECK_Y - 6) {
      return SEACANDLE_DECK_Y;
    }

    // 330m Vikiki Sea Causeway Bridge
    if (Math.abs(x) <= BRIDGE_HALF_W - 0.6 && z >= BRIDGE_Z_START - 4 && z <= BRIDGE_Z_END + 4) {
      return Math.max(getBridgeDeckY(z), getTerrainHeightRaw(x, z));
    }

    // West Cape Marina Piers
    for (let i = 0; i < pierOffsets.length; i++) {
      if (Math.abs(x - pierOffsets[i]) <= 2.9 && z >= -11 && z <= 47) {
        return 1.72;
      }
    }

    // Don't let player sink deep underwater — shallow wading edge stops at y = 0.05
    return Math.max(0.05, getTerrainHeightRaw(x, z));
  };

  const resolveHorizontalCollision = (pos: THREE.Vector3, radius: number): void => {
    // Keep within the 1.6 km x 1.6 km Vikiki Coastal perimeter
    pos.x = clamp(pos.x, -VIKIKI_WORLD_HALF + 25, VIKIKI_WORLD_HALF - 25);
    pos.z = clamp(pos.z, -VIKIKI_WORLD_HALF + 25, VIKIKI_WORLD_HALF - 25);

    // Keep player safely inside Sea Candle Sky Deck glass railing when upstairs!
    if (pos.y >= SEACANDLE_DECK_Y - 4) {
      const dx = pos.x - ISLAND_CX;
      const dz = pos.z - ISLAND_CZ;
      const d = Math.hypot(dx, dz);
      if (d > 9.4) {
        pos.x = ISLAND_CX + (dx / d) * 9.4;
        pos.z = ISLAND_CZ + (dz / d) * 9.4;
      }
      return;
    }

    // Bridge side guardrails prevent accidentally falling into the bay while cycling across
    if (pos.z > BRIDGE_Z_START + 4 && pos.z < BRIDGE_Z_END - 4 && Math.abs(pos.x) < BRIDGE_HALF_W + 2.5) {
      const limit = BRIDGE_HALF_W - 0.9 - radius;
      if (Math.abs(pos.x) < BRIDGE_HALF_W + 1.5 && pos.y > 2.2) {
        pos.x = clamp(pos.x, -limit, limit);
      }
    }

    // Prevent wading far out into deep ocean (keep on beach, piers, bridge, and island)
    const rawH = getTerrainHeightRaw(pos.x, pos.z);
    const onBridge = Math.abs(pos.x) <= BRIDGE_HALF_W && pos.z >= BRIDGE_Z_START - 4 && pos.z <= BRIDGE_Z_END + 4;
    const onPier = pierOffsets.some((px) => Math.abs(pos.x - px) <= 3.0 && pos.z >= -12 && pos.z <= 48);
    if (!onBridge && !onPier && rawH < -0.55) {
      // Gently nudge toward nearest shoreline (mainland or Enoshima Island)
      const distIsland = Math.hypot(pos.x - ISLAND_CX, pos.z - ISLAND_CZ);
      if (distIsland < 245) {
        const inv = 1 / Math.max(0.01, distIsland);
        pos.x -= (pos.x - ISLAND_CX) * inv * 0.85;
        pos.z -= (pos.z - ISLAND_CZ) * inv * 0.85;
      } else {
        pos.z -= 0.9;
      }
    }

    // Building & shrine AABB resolution
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (pos.y > b.maxY || pos.y + 1.8 < b.minY) continue;
      const cx = clamp(pos.x, b.minX, b.maxX);
      const cz = clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          const left = Math.abs(pos.x - b.minX);
          const right = Math.abs(b.maxX - pos.x);
          const top = Math.abs(pos.z - b.minZ);
          const bot = Math.abs(b.maxZ - pos.z);
          const m = Math.min(left, right, top, bot);
          if (m === left) pos.x = b.minX - radius;
          else if (m === right) pos.x = b.maxX + radius;
          else if (m === top) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  };

  const getZoneName = (x: number, z: number): string => {
    if (Math.hypot(x - ISLAND_CX, z - ISLAND_CZ) < 210) {
      if (Math.hypot(x - ISLAND_CX, z - ISLAND_CZ) < 26) return 'Sea Candle Observatory';
      if (z < 365) return 'Benten Island Shrine';
      return 'Vikiki-Enoshima Island';
    }
    if (Math.abs(x) < 16 && z > BRIDGE_Z_START && z < BRIDGE_Z_END) return 'Vikiki Sea Bridge';
    if (x < -330 && z > -100 && z < 110) return 'West Cape Marina';
    if (x > 390 && z > -90 && z < 120) return 'East Surf Cliff Shrine';
    if (x < -370 && z < -310) return 'Sunset Windmill Ridge';
    if (x < -170 && z < -130 && z > -310) return 'Old Town Cafe Arcade';
    if (x > 180 && z < -230 && z > -400) return 'Hydrangea Temple Park';
    if (Math.abs(x) < 35 && Math.abs(z - crossingZ) < 28) return 'Seaside Train Crossing';
    if (Math.abs(x) < 38 && z < -160 && z > -390) return 'Shinkai Vista Slope';
    if (z > getCoastlineZ(x) - 10) return 'Golden Crescent Beach';
    return 'Vikiki Coastal Hillside';
  };

  const getTrainTransform = (outPos: THREE.Vector3) => {
    const tz = getTrackZ(trainX);
    const tzAhead = getTrackZ(trainX + trainDir * 4);
    const yaw = Math.atan2(trainDir * 4, tzAhead - tz);
    outPos.set(trainX, 2.75, tz);
    return { yaw, speed: trainSpeedNow, stopped: trainStopTimer > 0 };
  };

  const _trainProbe = new THREE.Vector3();
  const getNearbyInteractable = (
    x: number,
    y: number,
    z: number,
    isRidingTrain: boolean,
  ): VikikiInteractable | null => {
    if (isRidingTrain) {
      return {
        id: 'train_exit',
        kind: 'train',
        label: 'Step Off Coastal Train',
        detail: 'Exit onto the Vikiki seaside promenade',
        x,
        y,
        z,
        radius: 99,
      };
    }

    // Check proximity to the live green-and-cream Enoden train!
    getTrainTransform(_trainProbe);
    const trainDist = Math.hypot(x - _trainProbe.x, z - _trainProbe.z);
    if (trainDist < 19 && Math.abs(y - _trainProbe.y) < 5) {
      return {
        id: 'train_board',
        kind: 'train',
        label: 'Board Enoden Coastal Train',
        detail: 'Ride along the 1.4 km Vikiki ocean shoreline!',
        x: _trainProbe.x,
        y: _trainProbe.y,
        z: _trainProbe.z,
        radius: 19,
      };
    }

    let best: VikikiInteractable | null = null;
    let bestD = Infinity;
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      if (Math.abs(y - it.y) > 4.8) continue;
      const d = Math.hypot(x - it.x, z - it.z);
      if (d <= it.radius && d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  };

  // =========================================================================
  // ZERO-GC PER-FRAME ANIMATION LOOP
  // =========================================================================
  const _sunVec = new THREE.Vector3();
  const _targetSkyTop = new THREE.Color();
  const _targetSkyHor = new THREE.Color();
  const _targetSunCol = new THREE.Color();
  const _cloudTint = new THREE.Color();
  const _trainPos = new THREE.Vector3();

  const update = (
    dt: number,
    elapsed: number,
    camPos: THREE.Vector3,
    atmosphere: VikikiAtmosphereState,
    sunLight?: THREE.DirectionalLight,
  ): void => {
    const blend = 1 - Math.exp(-3.2 * dt);

    // 1. Sky Dome, Ocean Shader, Stars & Night Windows
    skyDome.position.set(camPos.x, 0, camPos.z);
    starField.position.set(camPos.x, 0, camPos.z);
    cloudGroup.position.set(camPos.x * 0.25, 0, camPos.z * 0.25);
    cloudGroup.rotation.y = elapsed * 0.0022;

    _sunVec.set(atmosphere.sunDir.x, atmosphere.sunDir.y, atmosphere.sunDir.z).normalize();
    _targetSkyTop.setHex(atmosphere.skyTopHex);
    _targetSkyHor.setHex(atmosphere.skyHorizonHex);
    _targetSunCol.setHex(atmosphere.sunHex);

    skyUniforms.uTopColor.value.lerp(_targetSkyTop, blend);
    skyUniforms.uHorizonColor.value.lerp(_targetSkyHor, blend);
    skyUniforms.uSunDir.value.lerp(_sunVec, blend).normalize();
    skyUniforms.uSunColor.value.lerp(_targetSunCol, blend);
    skyUniforms.uSunsetGlow.value = THREE.MathUtils.damp(
      skyUniforms.uSunsetGlow.value,
      atmosphere.sunsetFactor,
      3.2,
      dt,
    );
    skyUniforms.uNightFactor.value = THREE.MathUtils.damp(
      skyUniforms.uNightFactor.value,
      atmosphere.nightFactor,
      3.2,
      dt,
    );

    starMat.opacity = atmosphere.nightFactor * 0.92;
    starField.visible = atmosphere.nightFactor > 0.05;

    _cloudTint.setHex(
      atmosphere.sunsetFactor > 0.45
        ? 0xffd2a6
        : atmosphere.nightFactor > 0.5
          ? 0x263554
          : 0xffffff,
    );
    cloudMat.color.lerp(_cloudTint, blend);
    cloudMat.emissiveIntensity =
      0.26 * atmosphere.dayFactor + 0.34 * atmosphere.sunsetFactor + 0.04 * atmosphere.nightFactor;

    oceanUniforms.uTime.value = elapsed;
    oceanUniforms.uSunDir.value.copy(skyUniforms.uSunDir.value);
    oceanUniforms.uSunColor.value.copy(skyUniforms.uSunColor.value);
    oceanUniforms.uShallowColor.value.setHex(
      atmosphere.nightFactor > 0.5 ? 0x0d365c : atmosphere.sunsetFactor > 0.45 ? 0x237fa8 : 0x1db3d4,
    );
    oceanUniforms.uDeepColor.value.setHex(
      atmosphere.nightFactor > 0.5 ? 0x061533 : atmosphere.sunsetFactor > 0.45 ? 0x173d78 : 0x0b4b9c,
    );

    // Warm glowing house windows & streetlamps at Golden Sunset / Coastal Night!
    const nightGlow = Math.max(atmosphere.nightFactor, atmosphere.sunsetFactor * 0.55);
    allNightWins.visible = nightGlow > 0.08;
    nightWindowMat.emissiveIntensity = nightGlow * 1.15;
    lampBulbMat.emissiveIntensity = 0.25 + nightGlow * 2.1;
    beamMat.opacity = 0.08 + nightGlow * 0.24;

    if (sunLight) {
      sunLight.position.set(
        camPos.x + atmosphere.sunDir.x * 0.85,
        Math.max(40, atmosphere.sunDir.y * 0.9),
        camPos.z + atmosphere.sunDir.z * 0.85,
      );
      sunLight.target.position.set(camPos.x, 0, camPos.z);
      sunLight.target.updateMatrixWorld();
    }

    // 2. Vikiki-Enoden Coastal Train + Automatic Seaside Crossing Gates!
    if (trainStopTimer > 0) {
      trainStopTimer = Math.max(0, trainStopTimer - dt);
      trainSpeedNow = 0;
    } else {
      trainSpeedNow = 25;
      trainX += trainDir * trainSpeedNow * dt;
      if (trainX > TRACK_MAX_X - 24) {
        trainX = TRACK_MAX_X - 24;
        trainDir = -1;
        lastStoppedStation = -1;
      } else if (trainX < TRACK_MIN_X + 24) {
        trainX = TRACK_MIN_X + 24;
        trainDir = 1;
        lastStoppedStation = -1;
      }
      for (let s = 0; s < stationXs.length; s++) {
        if (lastStoppedStation !== s && Math.abs(trainX - stationXs[s]) < 2.2) {
          lastStoppedStation = s;
          trainStopTimer = 5.5;
          break;
        }
      }
    }

    const tr = getTrainTransform(_trainPos);
    trainGroup.position.copy(_trainPos);
    trainGroup.rotation.y = tr.yaw - Math.PI / 2;

    // Lower striped crossing barriers & blink twin red lamps when train nears Seaside Crossing!
    const crossingActive = Math.abs(trainX) < 95;
    const targetBarAngle = crossingActive ? 0 : 1.38;
    for (let i = 0; i < crossingBarPivots.length; i++) {
      const sign = i === 0 ? -1 : 1;
      crossingBarPivots[i].rotation.z = THREE.MathUtils.damp(
        crossingBarPivots[i].rotation.z,
        sign * targetBarAngle,
        5.5,
        dt,
      );
    }
    crossingRedLampMat.emissiveIntensity = crossingActive
      ? Math.sin(elapsed * 12) > 0
        ? 2.2
        : 0.2
      : 0.08;

    // 3. Lighthouse Beacon, Windmills, Bobbing Boats, Ambient Kei Vans & Seagulls
    beaconPivot.rotation.y += dt * 0.62;
    for (let i = 0; i < windmillRotors.length; i++) {
      windmillRotors[i].rotation.z -= dt * (0.95 + i * 0.12);
    }
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      b.group.position.y = b.baseY + Math.sin(elapsed * 1.45 + b.phase) * b.radius;
      b.group.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.045;
      b.group.rotation.x = Math.cos(elapsed * 0.95 + b.phase) * 0.03;
    }
    for (let i = 0; i < keiCars.length; i++) {
      const k = keiCars[i];
      k.t = (k.t + k.speed * dt) % 1;
      const x = k.lane > 0 ? -620 + k.t * 1240 : 620 - k.t * 1240;
      const z = getCoastlineZ(x) - 18 + k.lane * 2.8;
      const nextX = x + k.lane * 4;
      const nextZ = getCoastlineZ(nextX) - 18 + k.lane * 2.8;
      k.group.position.set(x, 2.75, z);
      k.group.rotation.y = Math.atan2(nextX - x, nextZ - z);
    }
    for (let i = 0; i < seagulls.length; i++) {
      const g = seagulls[i];
      g.angle += g.speed * dt;
      const gx = Math.cos(g.angle) * g.radius;
      const gz = 140 + Math.sin(g.angle) * (g.radius * 0.72);
      g.group.position.set(gx, g.height + Math.sin(elapsed * 1.6 + i) * 2.4, gz);
      g.group.rotation.y = -g.angle;
      const flap = Math.sin(elapsed * 7.5 + i * 1.3) * 0.38;
      g.leftWing.rotation.z = flap;
      g.rightWing.rotation.z = -flap;
    }
  };

  // =========================================================================
  // INTERACTIVE 1.6 KM x 1.6 KM COASTAL MINIMAP PAINTER
  // =========================================================================
  const drawMinimap = (
    canvas: HTMLCanvasElement,
    playerX: number,
    playerZ: number,
    playerYaw: number,
  ): void => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const toPx = (wx: number, wz: number): [number, number] => [
      ((wx + VIKIKI_WORLD_HALF) / VIKIKI_WORLD_SIZE) * w,
      ((wz + VIKIKI_WORLD_HALF) / VIKIKI_WORLD_SIZE) * h,
    ];

    // Ocean Bay fill
    ctx.fillStyle = '#0e4a8a';
    ctx.fillRect(0, 0, w, h);

    // Mainland emerald coastline shape
    ctx.fillStyle = '#2d6e41';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    for (let x = VIKIKI_WORLD_HALF; x >= -VIKIKI_WORLD_HALF; x -= 40) {
      const [px, py] = toPx(x, getCoastlineZ(x));
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Sandy crescent beach ribbon
    ctx.strokeStyle = '#e6d3ae';
    ctx.lineWidth = Math.max(3, w * 0.015);
    ctx.beginPath();
    for (let x = -VIKIKI_WORLD_HALF; x <= VIKIKI_WORLD_HALF; x += 40) {
      const [px, py] = toPx(x, getCoastlineZ(x) + 12);
      if (x === -VIKIKI_WORLD_HALF) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Vikiki-Enoshima Island
    const [ix, iy] = toPx(ISLAND_CX, ISLAND_CZ);
    ctx.fillStyle = '#388248';
    ctx.beginPath();
    ctx.ellipse(ix, iy, (210 / VIKIKI_WORLD_SIZE) * w, (172 / VIKIKI_WORLD_SIZE) * h, 0, 0, Math.PI * 2);
    ctx.fill();

    // 330m Sea Bridge
    const [b0x, b0y] = toPx(0, BRIDGE_Z_START);
    const [b1x, b1y] = toPx(0, BRIDGE_Z_END);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(3, w * 0.014);
    ctx.beginPath();
    ctx.moveTo(b0x, b0y);
    ctx.lineTo(b1x, b1y);
    ctx.stroke();

    // Enoden Coastal Railway line
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = TRACK_MIN_X; x <= TRACK_MAX_X; x += 40) {
      const [px, py] = toPx(x, getTrackZ(x));
      if (x === TRACK_MIN_X) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Live Enoden Train Marker
    const [tx, ty] = toPx(trainX, getTrackZ(trainX));
    ctx.fillStyle = '#fde047';
    ctx.fillRect(tx - 4, ty - 2.5, 8, 5);

    // Player Arrow Marker
    const [px, py] = toPx(playerX, playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const dispose = (): void => {
    for (let i = 0; i < disposables.length; i++) {
      disposables[i].dispose();
    }
  };

  return {
    root,
    worldSizeMeters: VIKIKI_WORLD_SIZE,
    fastTravelSpots: VIKIKI_FAST_TRAVEL_SPOTS,
    interactables,
    getGroundHeightAt,
    resolveHorizontalCollision,
    getZoneName,
    getTrainTransform,
    getNearbyInteractable,
    update,
    drawMinimap,
    dispose,
  };
}
