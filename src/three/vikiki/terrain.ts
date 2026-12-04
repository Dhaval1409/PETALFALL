import * as THREE from 'three';

export interface RoadPath {
  id: string;
  name: string;
  width: number;
  isAlley?: boolean;
  isDirt?: boolean;
  hasRetainingWall?: boolean;
  wallHeight?: number;
  curve: THREE.CatmullRomCurve3;
  samples: { x: number; y: number; z: number; tx: number; tz: number }[];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Smooth deterministic 2D value noise for organic hills
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    val += amp * noise2D(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

// Curved crescent bay shoreline Z coordinate as a function of X
// Creates the exact crescent cove in the center, emerald peninsula on the left, and sweeping town shoreline on the right
export function getCoastZ(x: number): number {
  const centerCove = Math.cos(x * 0.004) * 24;
  const leftPeninsula = smoothstep(-140, -340, x) * (1 - smoothstep(-340, -560, x)) * 185;
  const eastHeadland = smoothstep(320, 950, x) * 195;
  const westHeadland = smoothstep(-520, -980, x) * 180;
  return 285 - centerCove + leftPeninsula + eastHeadland + westHeadland;
}

// Island center & heightfield (Enomura Lighthouse Island positioned east so the central crescent bay vista matches the photo)
export const ISLAND_CENTER = { x: 460, z: 685 };

export function getIslandHeight(x: number, z: number): number {
  const dx = (x - ISLAND_CENTER.x) / 1.15;
  const dz = (z - ISLAND_CENTER.z) / 0.92;
  const dist = Math.hypot(dx, dz);
  if (dist > 195) return -10;
  const ridge = fbm(x * 0.015 + 4.1, z * 0.015 + 2.3) * 7.5;
  const profile = (1 - smoothstep(30, 165, dist)) * 24;
  return -3.2 + profile + (dist < 145 ? ridge * (1 - dist / 170) : 0);
}

// Distant across-the-bay coastal mountain range on the far horizon (matching Image 2 silhouette)
export function getFarBayMountainHeight(x: number, z: number): number {
  if (z < 920) return -12;
  const ridgeBand = smoothstep(940, 1220, z) * (1 - smoothstep(1380, 1620, z));
  const peakWave =
    (0.45 + 0.55 * fbm(x * 0.0028 + 2.1, z * 0.0025)) *
    (0.55 + 0.45 * Math.sin(x * 0.0032 + 0.8));
  // Lower opening near the center-left horizon sea channel
  const channelDip = 1 - 0.65 * (1 - smoothstep(120, 420, Math.abs(x + 110)));
  return -4 + ridgeBand * peakWave * 92 * channelDip;
}

// Base natural hillside terrain height before road flattening
export function getRawTerrainHeight(x: number, z: number): number {
  const coastZ = getCoastZ(x);
  const islandH = getIslandHeight(x, z);
  const farMountainH = getFarBayMountainHeight(x, z);

  // Left Emerald Peninsula Headland jutting into the bay around X=-320, Z=360..490
  const penDist = Math.hypot((x + 315) / 145, (z - 395) / 115);
  const peninsulaH =
    penDist < 1.35
      ? -1.5 + (1 - smoothstep(0.15, 1.25, penDist)) * (36 + fbm(x * 0.012, z * 0.012) * 14)
      : -10;

  // White Limestone Sea-Arch Headland Cove on the Southwest coast (X ∈ [-690, -455], Z ∈ [335, 455])
  const wcDist = Math.hypot((x + 510) / 86, (z - 376) / 56);
  const whiteCliffH =
    wcDist < 1.35
      ? -1.6 + (1 - smoothstep(0.18, 1.25, wcDist)) * (31 + fbm(x * 0.018 + 2.5, z * 0.018) * 9)
      : -10;

  // Shallow clear turquoise reef shelf inside the White Cliff Sea-Arch Cove
  const coveDist = Math.hypot((x + 575) / 140, (z - 440) / 110);
  const coveReefShelf = coveDist < 1.2 ? -0.95 - smoothstep(0.2, 1.2, coveDist) * 1.4 : -10;

  // If well out in the bay water
  if (z > coastZ + 12) {
    const seaDrop = smoothstep(coastZ + 12, coastZ + 95, z);
    const seabed = -0.6 - seaDrop * 7.5 + (fbm(x * 0.01, z * 0.01) - 0.5) * 1.2;
    return Math.max(seabed, coveReefShelf, islandH, farMountainH, peninsulaH, whiteCliffH);
  }

  // Waterfront promenade terrace right behind the seawall (y ≈ 2.8m)
  const distInland = coastZ - z;
  const shoreBlend = smoothstep(-6, 16, distInland);

  // Gentle town slope rising from Z=280 northward
  const townRise = smoothstep(10, 420, distInland) * 28.0;

  // Higher northern mountain foothills beyond Z < -180
  const northMountain = smoothstep(410, 980, distInland) * 44.0;

  // Western & Eastern embracing coastal headlands/hills (Image 2 mountain cradle)
  const westRidge = smoothstep(-260, -860, x) * smoothstep(-20, 320, distInland) * 42.0;
  const eastRidge = smoothstep(320, 900, x) * smoothstep(-20, 320, distInland) * 36.0;

  // Outer perimeter mountain ring beyond 2km playable border (-1000..1000) so there's zero void
  const edgeDist = Math.max(Math.abs(x) - 960, Math.max(0, -z - 960));
  const outerRim = edgeDist > 0 ? smoothstep(0, 420, edgeDist) * 72.0 : 0;

  // Organic undulation (suppressed near the waterfront boulevard for clean tram & street lines)
  const hillAmp = smoothstep(30, 220, distInland) * 11.0;
  const hills = (fbm(x * 0.0042 + 10.4, z * 0.0042 + 3.7) - 0.42) * hillAmp;

  // Keep central Shiozaki Slope & Terrace Gables neighborhood smoothly terraced
  const centralTownMask =
    1 -
    0.58 *
      (1 - smoothstep(130, 340, Math.abs(x))) *
      (1 - smoothstep(160, 320, Math.abs(z - 100)));

  let h =
    -0.5 +
    shoreBlend * (3.3 + (townRise + hills * centralTownMask + northMountain + westRidge + eastRidge + outerRim));

  // Sculpt the Hero Steep Slope Road & Crescent Bowl around X ∈ [-30, 30], Z ∈ [40, 158]
  // At Z = 68 (camera standing), ground is ~25.2m; drops smoothly down to ~10.5m at Z = 148 T-junction!
  if (Math.abs(x) < 42 && z > 35 && z < 165) {
    const xBlend = 1 - smoothstep(10, 42, Math.abs(x));
    const zBlend = smoothstep(35, 52, z) * (1 - smoothstep(145, 165, z));
    const slopeT = smoothstep(50, 148, z);
    const targetSlopeY = THREE.MathUtils.lerp(28.0, 10.2, slopeT);
    h = THREE.MathUtils.lerp(h, targetSlopeY, xBlend * zBlend * 0.94);
  }

  // Sculpt Ajisai Tram Crossing Steep Slope & Hillside Railway Shelf (X ∈ [222, 278], Z ∈ [122, 266])
  if (x > 222 && x < 278 && z > 122 && z < 268) {
    const xBlend = 1 - smoothstep(9, 28, Math.abs(x - 250));
    const zBlend = smoothstep(122, 138, z) * (1 - smoothstep(254, 268, z));
    let targetAjisaiY = 12.0;
    if (z <= 197) {
      const slopeT = smoothstep(138, 197, z);
      targetAjisaiY = THREE.MathUtils.lerp(26.2, 12.0, slopeT);
    } else if (z <= 211) {
      targetAjisaiY = 12.0;
    } else {
      const lowerT = smoothstep(211, 262, z);
      targetAjisaiY = THREE.MathUtils.lerp(12.0, 2.85, lowerT);
    }
    h = THREE.MathUtils.lerp(h, targetAjisaiY, xBlend * zBlend * 0.95);
  }

  // Sculpt Yūyake Hilltop Steps Ridge & Stairway Gorge (X ∈ [-204, -150], Z ∈ [-174, -92])
  if (x > -206 && x < -150 && z > -174 && z < -92) {
    const tZ = Math.max(0, Math.min(1, (z - -148) / 44));
    const spineX = THREE.MathUtils.lerp(-175, -186, tZ);
    const xBlend = 1 - smoothstep(6, 24, Math.abs(x - spineX));
    const zBlend = smoothstep(-174, -158, z) * (1 - smoothstep(-104, -92, z));
    let targetStepY = 43.3;
    if (tZ > 0 && tZ <= 0.4) {
      targetStepY = THREE.MathUtils.lerp(43.3, 36.3, tZ / 0.4);
    } else if (tZ > 0.4 && tZ <= 0.52) {
      targetStepY = 36.3;
    } else if (tZ > 0.52) {
      targetStepY = THREE.MathUtils.lerp(36.3, 27.5, (tZ - 0.52) / 0.48);
    }
    h = THREE.MathUtils.lerp(h, targetStepY, xBlend * zBlend);
  }

  let combined = Math.max(h, islandH, farMountainH, peninsulaH, whiteCliffH);

  // Sculpt Miharashi Sea Stairs Seaside Cliff Descent on the Emerald Peninsula (X ∈ [-342, -288], Z ∈ [338, 444])
  if (x > -342 && x < -288 && z > 338 && z < 444) {
    const tM = Math.max(0, Math.min(1, (z - 369.5) / 26.0));
    const mSpineX = -315.0 - tM * tM * 1.9;
    const xBlend = 1 - smoothstep(5, 24, Math.abs(x - mSpineX));
    const zBlend = smoothstep(338, 354, z) * (1 - smoothstep(426, 444, z));
    let targetCliffY = 23.0;
    if (z <= 369.5) {
      targetCliffY = 23.0;
    } else if (z > 369.5 && z <= 379.2) {
      targetCliffY = THREE.MathUtils.lerp(23.0, 17.5, (z - 369.5) / (379.2 - 369.5));
    } else if (z > 379.2 && z <= 381.6) {
      targetCliffY = 17.5;
    } else if (z > 381.6 && z <= 395.5) {
      targetCliffY = THREE.MathUtils.lerp(17.5, 9.2, (z - 381.6) / (395.5 - 381.6));
    } else if (z > 395.5 && z <= 400.5) {
      targetCliffY = 9.2;
    } else if (z > 400.5) {
      targetCliffY = THREE.MathUtils.lerp(9.2, 0.2, smoothstep(400.5, 434, z));
    }
    combined = THREE.MathUtils.lerp(combined, targetCliffY, xBlend * zBlend);
  }

  // Flat waterfront bluff turnout for Shiozaki Ramen Corner (X ∈ [524, 568], Z ∈ [316, 350])
  if (x > 524 && x < 568 && z > 316 && z < 350) {
    const rxBlend = 1 - smoothstep(10, 22, Math.abs(x - 545));
    const rzBlend = smoothstep(316, 324, z) * (1 - smoothstep(344, 350, z));
    combined = THREE.MathUtils.lerp(combined, 3.6, rxBlend * rzBlend);
  }

  // Sculpt elevated coastal campus plateau for Shiozaki Coastal University (X ∈ [584, 756], Z ∈ [126, 318])
  if (x > 584 && x < 756 && z > 126 && z < 318) {
    const uxBlend = 1 - smoothstep(66, 86, Math.abs(x - 670));
    const uzBlend = smoothstep(126, 146, z) * (1 - smoothstep(298, 318, z));
    combined = THREE.MathUtils.lerp(combined, 11.5, uxBlend * uzBlend);
  }

  // Sculpt Suga Shrine Steps & Upper Sanctuary Terrace (X ∈ [-134, -56], Z ∈ [-612, -514])
  if (x > -134 && x < -56 && z > -612 && z < -514) {
    const sxBlend = 1 - smoothstep(18, 39, Math.abs(x + 95));
    const szBlend = smoothstep(-612, -594, z) * (1 - smoothstep(-524, -514, z));
    const climbT = 1 - smoothstep(-564, -530, z);
    const targetSugaY = THREE.MathUtils.lerp(55.5, 68.5, climbT);
    combined = THREE.MathUtils.lerp(combined, targetSugaY, sxBlend * szBlend * 0.96);
  }

  // Sculpt Konbini Corner Intersection Plaza (X ∈ [210, 266], Z ∈ [-242, -188])
  if (x > 210 && x < 266 && z > -242 && z < -188) {
    const kxBlend = 1 - smoothstep(14, 28, Math.abs(x - 238));
    const kzBlend = smoothstep(-242, -226, z) * (1 - smoothstep(-202, -188, z));
    combined = THREE.MathUtils.lerp(combined, 28.5, kxBlend * kzBlend * 0.96);
  }

  // Sculpt Higashiyama Uphill Corner Apartment Pad (X ∈ [292, 344], Z ∈ [-296, -248])
  if (x > 292 && x < 344 && z > -296 && z < -248) {
    const hxBlend = 1 - smoothstep(12, 26, Math.abs(x - 318));
    const hzBlend = smoothstep(-296, -280, z) * (1 - smoothstep(-260, -248, z));
    combined = THREE.MathUtils.lerp(combined, 33.2, hxBlend * hzBlend * 0.95);
  }

  // Sculpt Shiozaki Chūō Downtown Terraced Urban City Basin (X ∈ [342, 580], Z ∈ [26, 286])
  if (x > 342 && x < 580 && z > 26 && z < 286) {
    const dxBlend = 1 - smoothstep(92, 119, Math.abs(x - 461));
    const dzBlend = smoothstep(26, 50, z) * (1 - smoothstep(262, 286, z));
    const northT = 1 - smoothstep(45, 270, z);
    const targetCityY = THREE.MathUtils.lerp(4.8, 13.8, northT);
    combined = THREE.MathUtils.lerp(combined, targetCityY, dxBlend * dzBlend * 0.96);
  }

  // Flatten Shiozaki Grand Central Station Terminal Plateau & Forecourt (X ∈ [378, 540], Z ∈ [-66, 20])
  if (x > 378 && x < 540 && z > -66 && z < 20) {
    const sxBlend = 1 - smoothstep(64, 81, Math.abs(x - 459));
    const szBlend = smoothstep(-66, -50, z) * (1 - smoothstep(6, 20, z));
    combined = THREE.MathUtils.lerp(combined, 14.5, sxBlend * szBlend * 0.97);
  }

  return combined;
}

interface RoadSegmentCache {
  roadId: string;
  roadIdx: number;
  width: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  pts: { x: number; y: number; z: number; tx: number; tz: number }[];
}

interface FlatRoadSeg {
  roadIdx: number;
  roadId: string;
  width: number;
  ax: number;
  ay: number;
  az: number;
  abx: number;
  aby: number;
  abz: number;
  invLenSq: number;
  atx: number;
  atz: number;
  btx: number;
  btz: number;
}

const ROAD_GRID_CELL = 48;
let cachedRoadPolylines: RoadSegmentCache[] | null = null;
let cachedFlatRoadSegs: FlatRoadSeg[] = [];
let cachedRoadGrid: Map<number, number[]> | null = null;
let cachedRoadsRef: RoadPath[] | null = null;

function roadCellKey(ix: number, iz: number): number {
  return ((ix + 2048) << 12) | ((iz + 2048) & 0xfff);
}

// Compute terrain height with exact segment-distance road corridor grading (O(1) spatial grid accelerated)
export function getTerrainHeight(x: number, z: number): number {
  const raw = getRawTerrainHeight(x, z);
  // Coastal promenade & tram corridor flattening around z ∈ [coastZ - 42, coastZ - 2]
  const coastZ = getCoastZ(x);
  const dCoast = coastZ - z;
  let baseH = raw;
  if (dCoast > 2 && dCoast < 46 && Math.abs(x) < 920) {
    const t =
      smoothstep(2, 10, dCoast) * (1 - smoothstep(32, 46, dCoast));
    const targetPromenadeY = 2.85;
    baseH = THREE.MathUtils.lerp(raw, targetPromenadeY, t * 0.92);
  }

  // Exact segment-distance grading for ALL roads and narrow gali alleys via 2D spatial grid
  if (cachedRoadGrid) {
    const ix = Math.floor(x / ROAD_GRID_CELL);
    const iz = Math.floor(z / ROAD_GRID_CELL);
    const segList = cachedRoadGrid.get(roadCellKey(ix, iz));
    if (segList) {
      let bestDistSq = Infinity;
      let bestY = baseH;
      let roadW = 10;

      for (let k = 0; k < segList.length; k++) {
        const s = cachedFlatRoadSegs[segList[k]];
        const t =
          s.invLenSq > 0
            ? Math.max(0, Math.min(1, ((x - s.ax) * s.abx + (z - s.az) * s.abz) * s.invLenSq))
            : 0;
        const dx = x - (s.ax + s.abx * t);
        const dz = z - (s.az + s.abz * t);
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestY = s.ay + s.aby * t;
          roadW = s.width;
        }
      }

      const outer = roadW * 1.65;
      if (bestDistSq < outer * outer) {
        const d = Math.sqrt(bestDistSq);
        const inner = roadW * 0.62;
        const blend = 1 - smoothstep(inner, outer, d);
        // Slightly recess the terrain bed (-0.12m) directly under the road ribbon so terrain triangles never poke through!
        const roadBedY = bestY - 0.12;
        baseH = THREE.MathUtils.lerp(baseH, roadBedY, blend);
      }
    }
  }

  // Carve recessed stair beds (-1.75m) underneath Yūyake Hilltop Steps so 11m terrain quads never hide any step
  if (x > -204 && x < -158 && z > -164 && z < -96) {
    const sx = -175;
    const sz = -148;
    const dx = -11;
    const dz = 44;
    const lenSq = dx * dx + dz * dz;
    const t = ((x - sx) * dx + (z - sz) * dz) / lenSq;
    if (t >= -0.22 && t <= 1.08) {
      const projX = sx + dx * t;
      const projZ = sz + dz * t;
      const perp = Math.hypot(x - projX, z - projZ);
      if (perp < 10.5) {
        let stairY = 43.3;
        if (t > 0 && t <= 0.4) {
          stairY = THREE.MathUtils.lerp(43.3, 36.3, t / 0.4);
        } else if (t > 0.4 && t <= 0.52) {
          stairY = 36.3;
        } else if (t > 0.52) {
          stairY = THREE.MathUtils.lerp(36.3, 27.5, Math.min(1, (t - 0.52) / 0.48));
        }
        const topFade = t < -0.1 ? 1 - smoothstep(-0.1, -0.22, t) : 1;
        const endFade = t > 0.98 ? 1 - smoothstep(0.98, 1.08, t) : 1;
        const sideBlend = 1 - smoothstep(3.4, 10.5, perp);
        baseH = THREE.MathUtils.lerp(baseH, stairY - 1.75, sideBlend * topFade * endFade);
      }
    }
  }

  // Carve recessed stair bed (-1.75m) underneath Miharashi Sea Stairs so terrain never swallows any step
  if (x > -334 && x < -300 && z > 362 && z < 405) {
    const tM = Math.max(0, Math.min(1, (z - 369.5) / 26.0));
    const mSpineX = -315.0 - tM * tM * 1.9;
    const perp = Math.abs(x - mSpineX);
    if (perp < 10.5) {
      let mY = 23.0;
      if (z > 369.5 && z <= 379.2) {
        mY = THREE.MathUtils.lerp(23.0, 17.5, (z - 369.5) / (379.2 - 369.5));
      } else if (z > 379.2 && z <= 381.6) {
        mY = 17.5;
      } else if (z > 381.6 && z <= 395.5) {
        mY = THREE.MathUtils.lerp(17.5, 9.2, (z - 381.6) / (395.5 - 381.6));
      } else if (z > 395.5) {
        mY = 9.2;
      }
      const zFade = smoothstep(362, 366, z) * (1 - smoothstep(398, 405, z));
      const sideBlend = 1 - smoothstep(3.4, 10.5, perp);
      baseH = THREE.MathUtils.lerp(baseH, mY - 1.75, sideBlend * zFade);
    }
  }

  // Carve recessed stair bed (-1.75m) underneath Suga Shrine Steps (X ∈ [-103, -87], Z ∈ [-564, -527])
  if (x > -104 && x < -86 && z > -566 && z < -526) {
    const perp = Math.abs(x + 95);
    if (perp < 8.5) {
      const tStep = Math.max(0, Math.min(1, (-530 - z) / 34));
      const stairY = THREE.MathUtils.lerp(55.5, 68.5, tStep);
      const zFade = smoothstep(-566, -562, z) * (1 - smoothstep(-529, -526, z));
      const sideBlend = 1 - smoothstep(4.0, 8.5, perp);
      baseH = THREE.MathUtils.lerp(baseH, stairY - 1.75, sideBlend * zFade);
    }
  }

  return baseH;
}

// Build the sweeping road splines across the 2km x 2km city
function createRoadPath(
  id: string,
  name: string,
  width: number,
  controlXZ: [number, number][],
  options?: { isAlley?: boolean; isDirt?: boolean; hasRetainingWall?: boolean; wallHeight?: number; sampleCount?: number },
): RoadPath {
  const pts3 = controlXZ.map(([x, z]) => {
    const y = getRawTerrainHeight(x, z);
    return new THREE.Vector3(x, y, z);
  });
  const curve = new THREE.CatmullRomCurve3(pts3, false, 'catmullrom', 0.45);
  const autoCount = Math.max(80, Math.min(360, Math.round(curve.getLength() / 4.2)));
  const count = Math.max(options?.sampleCount ?? 120, autoCount);
  const samples: { x: number; y: number; z: number; tx: number; tz: number }[] = [];
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const len = Math.hypot(t.x, t.z) || 1;
    samples.push({ x: p.x, y: p.y, z: p.z, tx: t.x / len, tz: t.z / len });
  }
  return {
    id,
    name,
    width,
    isAlley: options?.isAlley,
    isDirt: options?.isDirt,
    hasRetainingWall: options?.hasRetainingWall,
    wallHeight: options?.wallHeight,
    curve,
    samples,
  };
}

export function buildRoadNetwork(): RoadPath[] {
  const roads: RoadPath[] = [
    // 1. Waterfront Harbor Boulevard (runs strictly inland along the entire curved bay behind the tramway)
    createRoadPath(
      'harbor-blvd',
      'Harbor Boulevard',
      11.5,
      [
        [-880, 438],
        [-640, 312],
        [-415, 282],
        [-315, 271],
        [-215, 260],
        [-28, 240],
        [14, 238],
        [42, 238],
        [155, 240],
        [250, 250],
        [410, 276],
        [542, 314],
        [660, 342],
        [880, 452],
      ],
      { sampleCount: 260 },
    ),

    // 2. Hero Photo-Matched Steep Slope ("Anime Bay Overlook") connecting Terrace Ridge to Valley Cross
    createRoadPath(
      'anime-slope',
      'Shiozaki Hero Slope',
      9.6,
      [
        [0, -148],
        [0, -35],
        [0, 35],
        [0, 72],
        [0, 112],
        [0, 148],
      ],
      { hasRetainingWall: false, sampleCount: 110 },
    ),

    // 3. T-Junction Cross Street linking Kamakura Sea Bend <-> Hero Slope <-> Terrace Gables Ave
    createRoadPath(
      'anime-cross-street',
      'Shiozaki Valley Cross',
      8.6,
      [
        [-92, 165],
        [-58, 152],
        [0, 148],
        [56, 150],
        [118, 162],
        [185, 145],
      ],
      { hasRetainingWall: true, wallHeight: 4.5, sampleCount: 120 },
    ),

    // 4. Kamakura Sea-View Bend ("badi mod" linking Pine Ridge hub directly down to Harbor Blvd)
    createRoadPath(
      'kamakura-descent',
      'Kamakura Sea Bend',
      9.5,
      [
        [-95, -455],
        [-115, -310],
        [-78, -170],
        [-112, -30],
        [-85, 85],
        [-92, 165],
        [-54, 212],
        [-28, 240],
      ],
      { hasRetainingWall: true, wallHeight: 6.5, sampleCount: 210 },
    ),

    // 5. West Switchbacks ("badi badi mod" linking Harbor Blvd <-> Pine Ridge Crest)
    createRoadPath(
      'west-switchback',
      'West Switchback Highway',
      10.0,
      [
        [-415, 282],
        [-310, 210],
        [-455, 125],
        [-280, 35],
        [-470, -55],
        [-295, -145],
        [-485, -245],
        [-310, -355],
        [-95, -455],
      ],
      { hasRetainingWall: true, wallHeight: 8.5, sampleCount: 270 },
    ),

    // 6. Terrace Gables Parkour Avenue (links Kamakura Bend <-> Hero North <-> Harbor Blvd)
    createRoadPath(
      'terrace-ave',
      'Terrace Gables Avenue',
      8.5,
      [
        [-78, -170],
        [0, -148],
        [95, -125],
        [175, -35],
        [115, 55],
        [185, 145],
        [135, 206],
        [155, 240],
      ],
      { hasRetainingWall: true, wallHeight: 5.5, sampleCount: 200 },
    ),

    // 7. East Coastal Villas Winding Loop (routes around West/North perimeter of Downtown & links Harbor Blvd <-> Pine Ridge Crest)
    createRoadPath(
      'east-villas-loop',
      'East Ridge Curve',
      9.5,
      [
        [410, 276],
        [346, 195],
        [342, 75],
        [365, -45],
        [525, -165],
        [355, -295],
        [185, -425],
        [-95, -455],
      ],
      { hasRetainingWall: true, wallHeight: 7.5, sampleCount: 250 },
    ),

    // 8. Narrow Pedestrian Gali 1 (Old Town intimate alley linking Harbor Blvd up to Yūyake Hilltop Steps!)
    createRoadPath(
      'old-town-gali-1',
      'Old Town Gali',
      4.4,
      [
        [-215, 260],
        [-185, 185],
        [-210, 115],
        [-162, 52],
        [-195, -25],
        [-186, -104],
      ],
      { isAlley: true, hasRetainingWall: true, wallHeight: 4.5, sampleCount: 150 },
    ),

    // 9. Yūyake Hilltop Ridge Drive (links West Switchbacks <-> Yūyake Upper Landing <-> Kamakura Bend)
    createRoadPath(
      'yuyake-ridge-link',
      'Yūyake Ridge Drive',
      7.4,
      [
        [-295, -145],
        [-232, -155],
        [-175, -157],
        [-128, -164],
        [-78, -170],
      ],
      { hasRetainingWall: true, wallHeight: 4.2, sampleCount: 90 },
    ),

    // 10. Narrow Pedestrian Gali 2 (Terrace Gables parkour alley linking Harbor Blvd up to Terrace Ave)
    createRoadPath(
      'terrace-gali-2',
      'Terrace Parkour Lane',
      4.2,
      [
        [42, 238],
        [62, 175],
        [88, 105],
        [66, 22],
        [95, -52],
        [135, -80],
      ],
      { isAlley: true, hasRetainingWall: true, wallHeight: 4.0, sampleCount: 135 },
    ),

    // 11. Valley Town Street linking Hero T-Junction down to Harbor Boulevard
    createRoadPath(
      'valley-link',
      'Valley Bay Street',
      7.6,
      [
        [36, 149],
        [44, 185],
        [24, 216],
        [14, 238],
      ],
      { hasRetainingWall: false, sampleCount: 80 },
    ),

    // 12. Ajisai Tram Crossing Steep Sea-View Slope linking Terrace Gables Ave <-> Harbor Boulevard!
    createRoadPath(
      'ajisai-slope',
      'Ajisai Crossing Slope',
      6.4,
      [
        [185, 145],
        [222, 134],
        [250, 142],
        [250, 168],
        [250, 196],
        [250, 210],
        [250, 250],
      ],
      { hasRetainingWall: false, sampleCount: 135 },
    ),

    // 13. Shiozaki University Main Gate Avenue connecting Harbor Boulevard smoothly into the Campus Gate Plaza
    createRoadPath(
      'university-ave',
      'University Gate Avenue',
      10.5,
      [
        [660, 342],
        [664, 328],
        [668, 314],
        [670, 300],
        [670, 289],
      ],
      { hasRetainingWall: false, sampleCount: 75 },
    ),

    // 14. North Highland Loop passing Suga Shrine Steps ("須賀神社") & linking Pine Ridge <-> East Ridge
    createRoadPath(
      'suga-ridge-loop',
      'Suga Shrine Highland Loop',
      8.8,
      [
        [-95, -455],
        [-155, -490],
        [-132, -525],
        [-95, -525],
        [-54, -526],
        [45, -545],
        [135, -490],
        [185, -425],
      ],
      { hasRetainingWall: true, wallHeight: 5.5, sampleCount: 200 },
    ),

    // 15. Higashiyama & Konbini Corner Slope linking Terrace Gables Ave <-> 7-Eleven Corner <-> East Ridge Curve
    createRoadPath(
      'higashiyama-konbini-ave',
      'Higashiyama Slope Avenue',
      8.6,
      [
        [95, -125],
        [165, -168],
        [235, -206],
        [272, -238],
        [308, -264],
        [355, -295],
      ],
      { hasRetainingWall: true, wallHeight: 5.2, sampleCount: 160 },
    ),

    // 16. Konbini Corner Cross Street connecting North Ridge <-> Konbini Corner <-> Terrace Ave
    createRoadPath(
      'konbini-cross-lane',
      'Shiozaki Konbini Cross',
      7.4,
      [
        [212, -248],
        [235, -206],
        [258, -165],
        [240, -104],
        [175, -35],
      ],
      { hasRetainingWall: false, sampleCount: 110 },
    ),

    // 17. Shiozaki Chūō Boulevard (Wide 4-lane downtown central axis terminating at Grand Central Forecourt & looping West)
    createRoadPath(
      'city-chuo-blvd',
      'Shiozaki Chūō Boulevard',
      14.0,
      [
        [460, 290],
        [460, 215],
        [460, 145],
        [460, 75],
        [460, 34],
        [460, 10],
        [390, 6],
        [370, -18],
        [365, -45],
      ],
      { hasRetainingWall: false, sampleCount: 165 },
    ),

    // 18. Ekimae Station Avenue (Central Downtown East-West boulevard linking West Loop to University West Parkway)
    createRoadPath(
      'city-station-ave',
      'Ekimae Station Avenue',
      12.5,
      [
        [344, 145],
        [395, 145],
        [460, 145],
        [530, 145],
        [579, 145],
      ],
      { hasRetainingWall: false, sampleCount: 115 },
    ),

    // 19. Bayfront City Cross Street (South Downtown East-West street linking across to University West Gate)
    createRoadPath(
      'city-harbor-cross',
      'Bayfront City Avenue',
      11.0,
      [
        [346, 215],
        [395, 215],
        [460, 215],
        [530, 215],
        [585, 224],
        [594, 224],
      ],
      { hasRetainingWall: false, sampleCount: 115 },
    ),

    // 20. North City Commercial Street (North Downtown East-West street)
    createRoadPath(
      'city-north-st',
      'Chūō North Street',
      10.2,
      [
        [342, 75],
        [395, 75],
        [460, 75],
        [530, 75],
        [566, 75],
      ],
      { hasRetainingWall: false, sampleCount: 100 },
    ),

    // 21. Downtown West Avenue (Shōtengai West grid street connecting Harbor Blvd <-> Grand Central West Plaza)
    createRoadPath(
      'city-west-ave',
      'Shōtengai West Avenue',
      9.6,
      [
        [395, 273],
        [395, 215],
        [395, 145],
        [395, 75],
        [395, 38],
        [390, 6],
      ],
      { hasRetainingWall: false, sampleCount: 110 },
    ),

    // 22. Downtown East Civic Avenue (Civic East grid street linking Harbor Blvd <-> Station Forecourt)
    createRoadPath(
      'city-east-ave',
      'Civic East Avenue',
      9.6,
      [
        [530, 310],
        [530, 215],
        [530, 145],
        [530, 75],
        [530, 38],
        [530, 10],
        [460, 10],
      ],
      { hasRetainingWall: false, sampleCount: 125 },
    ),

    // 23. Northwest Skyline Mountain Highway (linking West Switchbacks <-> NW Mountain Forest <-> Suga Highland Loop)
    createRoadPath(
      'nw-mountain-highway',
      'Northwest Skyline Drive',
      9.8,
      [
        [-485, -245],
        [-670, -335],
        [-810, -495],
        [-670, -680],
        [-420, -760],
        [-190, -695],
        [-132, -525],
      ],
      { hasRetainingWall: true, wallHeight: 7.5, sampleCount: 250 },
    ),

    // 24. West Headland Coastal Road (linking Harbor Blvd West <-> Western Cliffs <-> NW Skyline Drive)
    createRoadPath(
      'nw-cliff-coastal-road',
      'West Headland Cliff Road',
      9.0,
      [
        [-640, 312],
        [-785, 225],
        [-835, 55],
        [-765, -135],
        [-670, -335],
      ],
      { hasRetainingWall: true, wallHeight: 7.0, sampleCount: 200 },
    ),

    // 25. Northeast Highland Express (linking Suga Ridge <-> Far NE Ridges <-> East Ridge Curve)
    createRoadPath(
      'ne-highland-express',
      'Northeast Highland Drive',
      9.8,
      [
        [45, -545],
        [195, -690],
        [440, -755],
        [690, -670],
        [810, -460],
        [745, -245],
        [525, -165],
      ],
      { hasRetainingWall: true, wallHeight: 7.5, sampleCount: 260 },
    ),

    // 26. East Coast Cliff Drive (outer eastern coastal route bypassing University & linking Harbor East <-> NE Highlands)
    createRoadPath(
      'east-coast-bypass',
      'East Coast Cliff Drive',
      9.4,
      [
        [880, 452],
        [845, 285],
        [815, 130],
        [785, -45],
        [745, -245],
      ],
      { hasRetainingWall: true, wallHeight: 6.5, sampleCount: 190 },
    ),

    // 27. University North Connector (linking Downtown Chūō North St <-> East Coast Cliff Drive cleanly north of Campus)
    createRoadPath(
      'uni-north-link',
      'University North Parkway',
      8.6,
      [
        [530, 75],
        [566, 75],
        [645, 92],
        [750, 106],
        [815, 130],
      ],
      { hasRetainingWall: true, wallHeight: 5.0, sampleCount: 110 },
    ),

    // 28. Central-North Cross Valley Road (linking Kamakura / Yūyake Ridge across to Konbini Corner)
    createRoadPath(
      'central-north-valley',
      'Central Valley Cross Road',
      8.4,
      [
        [-78, -170],
        [15, -245],
        [125, -295],
        [212, -248],
      ],
      { hasRetainingWall: true, wallHeight: 5.5, sampleCount: 120 },
    ),

    // 29. Pine Crest Valley Connector (linking upper Kamakura Bend <-> Higashiyama North Ridge)
    createRoadPath(
      'north-crest-connector',
      'Pine Crest Parkway',
      8.2,
      [
        [-115, -310],
        [-15, -365],
        [95, -360],
        [185, -425],
      ],
      { hasRetainingWall: true, wallHeight: 5.8, sampleCount: 120 },
    ),

    // 30. Enomura Island Scenic Ring Road (circling Lighthouse Island from the Causeway Bridge)
    createRoadPath(
      'island-loop-road',
      'Enomura Island Ring',
      7.4,
      [
        [456, 582],
        [402, 622],
        [392, 688],
        [415, 748],
        [462, 765],
        [515, 745],
        [532, 685],
        [518, 622],
        [456, 582],
      ],
      { hasRetainingWall: false, sampleCount: 160 },
    ),

    // 31. University West Parkway (connecting Downtown North/Ekimae/Bayfront streets to University West Gate & Harbor Blvd)
    createRoadPath(
      'uni-west-campus-rd',
      'University West Parkway',
      9.6,
      [
        [566, 75],
        [579, 145],
        [585, 224],
        [586, 294],
        [660, 342],
      ],
      { hasRetainingWall: false, sampleCount: 120 },
    ),

    // 32. Miharashi Peninsula Approach Lane (linking Harbor Blvd cleanly onto Emerald Peninsula lookout & Miharashi Sea Stairs)
    createRoadPath(
      'peninsula-lookout-lane',
      'Miharashi Peninsula Lane',
      5.2,
      [
        [-315, 271],
        [-315, 308],
        [-315, 340],
        [-315, 366],
      ],
      { isAlley: true, hasRetainingWall: false, sampleCount: 85 },
    ),

    // 33. East Bayfront Promenade linking University Harbor Blvd <-> Eastern Seaside Village <-> East Coast Cliff Drive
    createRoadPath(
      'harbor-promenade-east',
      'East Bayfront Promenade',
      9.2,
      [
        [660, 342],
        [745, 358],
        [814, 336],
        [845, 285],
      ],
      { hasRetainingWall: true, wallHeight: 4.5, sampleCount: 95 },
    ),

    // 34. Old Town Upper Hillside Alley linking West Switchbacks <-> Old Town Gali <-> Kamakura Descent
    createRoadPath(
      'old-town-hill-cross',
      'Old Town Hill Lane',
      4.6,
      [
        [-295, -145],
        [-258, -50],
        [-195, -25],
        [-112, -30],
      ],
      { isAlley: true, hasRetainingWall: true, wallHeight: 5.0, sampleCount: 95 },
    ),

    // 35. West Bayside Terrace Loop behind Emerald Peninsula & Old Town
    createRoadPath(
      'west-bayside-terrace',
      'West Bayside Terrace',
      8.4,
      [
        [-415, 282],
        [-395, 195],
        [-310, 210],
        [-215, 260],
      ],
      { hasRetainingWall: true, wallHeight: 6.2, sampleCount: 105 },
    ),

    // 36. Central Sakura Mid-Slope Avenue linking Central Valley Cross <-> Terrace Ave <-> East Ridge Curve
    createRoadPath(
      'central-sakura-avenue',
      'Central Sakura Avenue',
      8.6,
      [
        [15, -245],
        [125, -180],
        [175, -35],
        [265, -25],
        [365, -45],
      ],
      { hasRetainingWall: true, wallHeight: 5.4, sampleCount: 145 },
    ),

    // 37. Ajisai Midtown Connector linking Ajisai Slope Crest directly into East Ridge & Downtown North
    createRoadPath(
      'ajisai-midtown-link',
      'Ajisai Midtown Link',
      8.6,
      [
        [250, 142],
        [296, 114],
        [342, 75],
      ],
      { hasRetainingWall: true, wallHeight: 5.2, sampleCount: 75 },
    ),

    // 38. Higashiyama East Spur linking Higashiyama Ridge across to East Coast Bypass & NE Highlands
    createRoadPath(
      'higashiyama-east-spur',
      'Higashiyama East Drive',
      8.4,
      [
        [355, -295],
        [460, -340],
        [575, -310],
        [660, -245],
        [745, -245],
      ],
      { hasRetainingWall: true, wallHeight: 6.0, sampleCount: 140 },
    ),

    // 39. Northwest Pine Valley Drive linking West Headland Plateau to Suga Highland Loop
    createRoadPath(
      'nw-pine-valley-drive',
      'Pine Valley Terrace',
      8.8,
      [
        [-670, -335],
        [-515, -395],
        [-365, -460],
        [-245, -475],
        [-132, -525],
      ],
      { hasRetainingWall: true, wallHeight: 7.0, sampleCount: 165 },
    ),

    // 40. Southwest Cliffside Terrace linking Headland Cliff Road up into West Switchbacks
    createRoadPath(
      'sw-cliffside-terrace',
      'Southwest Cliff Terrace',
      7.8,
      [
        [-640, 312],
        [-565, 215],
        [-585, 85],
        [-455, 125],
      ],
      { hasRetainingWall: true, wallHeight: 6.5, sampleCount: 130 },
    ),

    // 41. Downtown Bayfront Ramen Connector linking Civic East Ave down to Ramen Corner & Harbor Blvd
    createRoadPath(
      'downtown-station-harbor-ext',
      'Bayfront Civic Link',
      9.6,
      [
        [530, 215],
        [558, 260],
        [542, 314],
      ],
      { hasRetainingWall: false, sampleCount: 75 },
    ),

    // 42. Northeast Overlook Ridge Road linking East Ridge Loop to NE Highland Crest
    createRoadPath(
      'ne-overlook-ridge-road',
      'Northeast Overlook Way',
      8.6,
      [
        [185, -425],
        [285, -510],
        [415, -545],
        [565, -475],
        [690, -380],
        [745, -245],
      ],
      { hasRetainingWall: true, wallHeight: 6.8, sampleCount: 185 },
    ),

    // 43. Suga Pine Ridge Dirt Nature Trail (unpaved forest footpath linking Suga Shrine Loop <-> Pine Valley Terrace)
    createRoadPath(
      'suga-forest-trail',
      'Suga Forest Dirt Trail',
      3.8,
      [
        [-95, -525],
        [-165, -590],
        [-265, -540],
        [-245, -475],
      ],
      { isDirt: true, hasRetainingWall: false, sampleCount: 95 },
    ),

    // 44. White Cliff Bluff Nature Footpath (scenic dirt cliffside walk overlooking emerald sea arches)
    createRoadPath(
      'white-cliff-bluff-trail',
      'White Cliff Bluff Trail',
      3.5,
      [
        [-565, 215],
        [-545, 285],
        [-495, 342],
        [-435, 345],
        [-415, 282],
      ],
      { isDirt: true, hasRetainingWall: false, sampleCount: 95 },
    ),

    // 45. Enomura Island Cape Footpath (scenic coastal dirt path circling the south sea cliff tip)
    createRoadPath(
      'enomura-cape-trail',
      'Enomura Cape Trail',
      3.4,
      [
        [462, 765],
        [495, 795],
        [535, 768],
        [532, 685],
      ],
      { isDirt: true, hasRetainingWall: false, sampleCount: 75 },
    ),
  ];

  // Populate road segment cache + 2D spatial grid so terrain grading & roadside queries run ~25x faster
  const flatSegs: FlatRoadSeg[] = [];
  const grid = new Map<number, number[]>();

  cachedRoadPolylines = roads.map((r, roadIdx) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const pts = r.samples.map((s) => {
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.z < minZ) minZ = s.z;
      if (s.z > maxZ) maxZ = s.z;
      return { x: s.x, y: s.y, z: s.z, tx: s.tx, tz: s.tz };
    });

    const pad = r.width * 1.7 + 4.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const segIdx = flatSegs.length;
      flatSegs.push({
        roadIdx,
        roadId: r.id,
        width: r.width,
        ax: a.x,
        ay: a.y,
        az: a.z,
        abx,
        aby,
        abz,
        invLenSq: lenSq > 1e-5 ? 1 / lenSq : 0,
        atx: a.tx,
        atz: a.tz,
        btx: b.tx,
        btz: b.tz,
      });

      const sMinX = Math.min(a.x, b.x) - pad;
      const sMaxX = Math.max(a.x, b.x) + pad;
      const sMinZ = Math.min(a.z, b.z) - pad;
      const sMaxZ = Math.max(a.z, b.z) + pad;
      const ix0 = Math.floor(sMinX / ROAD_GRID_CELL);
      const ix1 = Math.floor(sMaxX / ROAD_GRID_CELL);
      const iz0 = Math.floor(sMinZ / ROAD_GRID_CELL);
      const iz1 = Math.floor(sMaxZ / ROAD_GRID_CELL);
      for (let iz = iz0; iz <= iz1; iz++) {
        for (let ix = ix0; ix <= ix1; ix++) {
          const key = roadCellKey(ix, iz);
          let list = grid.get(key);
          if (!list) {
            list = [];
            grid.set(key, list);
          }
          list.push(segIdx);
        }
      }
    }

    return { roadId: r.id, roadIdx, width: r.width, minX, maxX, minZ, maxZ, pts };
  });

  cachedFlatRoadSegs = flatSegs;
  cachedRoadGrid = grid;
  cachedRoadsRef = roads;

  return roads;
}

// Coastal train track curve (follows bayfront promenade cleanly without dipping under peninsula headlands)
export function buildTramCurve(): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  for (let x = -880; x <= 880; x += 55) {
    const rawCoastTramZ = getCoastZ(x) - 10;
    // Keep track safely along the waterfront shelf past Emerald Peninsula & White Cliffs (-560..-140)
    const z =
      x >= -560 && x <= -140
        ? Math.min(rawCoastTramZ, 286 + Math.max(0, -x - 315) * 0.14)
        : rawCoastTramZ;
    const y = Math.max(2.85, getTerrainHeight(x, z) + 0.08);
    pts.push(new THREE.Vector3(x, y, z));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
}

// Elevated hillside tramway crossing across the foot of Ajisai Slope (extending cleanly into hillside portals!)
export function buildHillsideTramCurve(): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [
    new THREE.Vector3(156, 12.0, 207),
    new THREE.Vector3(172, 12.0, 206),
    new THREE.Vector3(210, 12.0, 203.5),
    new THREE.Vector3(250, 12.0, 203),
    new THREE.Vector3(290, 12.0, 203.5),
    new THREE.Vector3(328, 12.0, 206),
    new THREE.Vector3(344, 12.0, 207),
  ];
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
}

// Elevated Dual-Track Coastal Monorail Viaduct Loop linking Grand Central <-> University <-> Harbor Pier
export function buildMonorailLoopCurve(): THREE.CatmullRomCurve3 {
  const safeY = (x: number, z: number, minY: number) =>
    Math.max(minY, getTerrainHeight(x, z) + 14.2);

  const pts: THREE.Vector3[] = [
    new THREE.Vector3(460, 26.2, -6),
    new THREE.Vector3(535, 26.2, -6),
    new THREE.Vector3(579, safeY(579, 48, 25.0), 48),
    new THREE.Vector3(579, safeY(579, 155, 23.0), 155),
    new THREE.Vector3(579, 22.0, 255),
    new THREE.Vector3(564, safeY(564, 298, 20.5), 298),
    new THREE.Vector3(460, safeY(460, 288, 18.5), 288),
    new THREE.Vector3(310, safeY(310, 274, 17.0), 274),
    new THREE.Vector3(165, safeY(165, 262, 16.0), 262),
    new THREE.Vector3(63, 15.5, 260),
    new THREE.Vector3(-42, safeY(-42, 232, 22.0), 232),
    new THREE.Vector3(-68, safeY(-68, 130, 32.0), 130),
    new THREE.Vector3(-24, safeY(-24, 18, 36.0), 18),
    new THREE.Vector3(138, safeY(138, -20, 34.0), -20),
    new THREE.Vector3(292, safeY(292, -14, 29.5), -14),
    new THREE.Vector3(382, 26.2, -6),
  ];
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.42);
}

// Exact shortest segment distance from (x, z) to road network (spatial-grid accelerated)
export function getNearestRoadSample(
  roads: RoadPath[],
  x: number,
  z: number,
  excludeRoadId?: string,
): { dist: number; road: RoadPath; tx: number; tz: number; rx: number; rz: number } {
  let minD2 = Infinity;
  let bestRoad = roads[0];
  let bestTx = 1;
  let bestTz = 0;
  let bestRx = roads[0].samples[0].x;
  let bestRz = roads[0].samples[0].z;

  if (cachedRoadGrid && cachedRoadsRef === roads) {
    const cx = Math.floor(x / ROAD_GRID_CELL);
    const cz = Math.floor(z / ROAD_GRID_CELL);
    // Search center cell first, then 3x3 neighborhood if needed
    for (let ring = 0; ring <= 1; ring++) {
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (ring === 1 && dx === 0 && dz === 0) continue;
          const list = cachedRoadGrid.get(roadCellKey(cx + dx, cz + dz));
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const s = cachedFlatRoadSegs[list[k]];
            if (excludeRoadId && s.roadId === excludeRoadId) continue;
            const t =
              s.invLenSq > 0
                ? Math.max(0, Math.min(1, ((x - s.ax) * s.abx + (z - s.az) * s.abz) * s.invLenSq))
                : 0;
            const px = s.ax + s.abx * t;
            const pz = s.az + s.abz * t;
            const ddx = x - px;
            const ddz = z - pz;
            const d2 = ddx * ddx + ddz * ddz;
            if (d2 < minD2) {
              minD2 = d2;
              bestRoad = roads[s.roadIdx];
              bestTx = s.atx + (s.btx - s.atx) * t;
              bestTz = s.atz + (s.btz - s.atz) * t;
              bestRx = px;
              bestRz = pz;
            }
          }
        }
      }
      // If found within cell radius, we have the exact global nearest road
      if (minD2 < ROAD_GRID_CELL * ROAD_GRID_CELL * 0.65) {
        const len = Math.hypot(bestTx, bestTz) || 1;
        return {
          dist: Math.sqrt(minD2),
          road: bestRoad,
          tx: bestTx / len,
          tz: bestTz / len,
          rx: bestRx,
          rz: bestRz,
        };
      }
    }
    if (minD2 < Infinity) {
      const len = Math.hypot(bestTx, bestTz) || 1;
      return {
        dist: Math.sqrt(minD2),
        road: bestRoad,
        tx: bestTx / len,
        tz: bestTz / len,
        rx: bestRx,
        rz: bestRz,
      };
    }
  }

  // Fallback exact scan for distant wilderness points > 72m from any road
  for (const road of roads) {
    if (excludeRoadId && road.id === excludeRoadId) continue;
    const samples = road.samples;
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const t = lenSq > 1e-5 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq)) : 0;
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const dx = x - px;
      const dz = z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) {
        minD2 = d2;
        bestRoad = road;
        bestTx = a.tx + (b.tx - a.tx) * t;
        bestTz = a.tz + (b.tz - a.tz) * t;
        bestRx = px;
        bestRz = pz;
      }
    }
  }

  const len = Math.hypot(bestTx, bestTz) || 1;
  return {
    dist: Math.sqrt(minD2),
    road: bestRoad,
    tx: bestTx / len,
    tz: bestTz / len,
    rx: bestRx,
    rz: bestRz,
  };
}

export function getOceanWaveHeight(x: number, z: number, timeSec: number, waterLevel = 0): number {
  const swell1 = Math.sin(x * 0.042 + z * 0.018 + timeSec * 1.45) * 0.16;
  const swell2 = Math.cos(z * 0.058 - x * 0.016 - timeSec * 1.18) * 0.13;
  const chop = Math.sin((x - z) * 0.11 + timeSec * 2.1) * 0.05;
  return waterLevel + swell1 + swell2 + chop;
}
