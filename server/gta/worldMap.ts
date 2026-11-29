/**
 * Exact Sakura City road lanes, sidewalks, shop doors, and obstacle colliders
 * derived directly from src/three/sakuraWorld.ts so server-authoritative NPCs
 * and police walk real sidewalks, enter/exit real shop doors, and ride real roads.
 */

export interface ShopDoorway {
  id: string;
  name: string;
  /** Point on sidewalk right in front of the door */
  sidewalkX: number;
  sidewalkZ: number;
  /** Point just inside the shop threshold */
  doorX: number;
  doorZ: number;
  /** Deep inside shop where NPC disappears while shopping */
  insideX: number;
  insideZ: number;
  /** Yaw facing into the shop */
  enterYaw: number;
  /** Yaw facing back out onto the sidewalk */
  exitYaw: number;
}

export interface Waypoint2D {
  x: number;
  z: number;
}

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const SHOP_NAMES = [
  'Ramen Shop',
  'Sushi Bar',
  'Sakura Café',
  'Bookstore',
  'Wagashi Sweets',
  'Matcha Tea',
  'Gift Shop',
  'Izakaya',
];

/**
 * 36 real shops along Sakura Shopping Street (z = 6 facing +z, z = 34 facing -z)
 * matching src/three/sakuraWorld.ts lines 879-902.
 */
export const SAKURA_SHOPS: ShopDoorway[] = (() => {
  const shops: ShopDoorway[] = [];
  let n = 0;
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 9; k++) {
      for (const sx of [-1, 1] as const) {
        const x = sx * (15 + k * 10);
        const z = side > 0 ? 34 : 6;
        const dir = side > 0 ? -1 : 1; // points from shop center toward street (z=20)
        // Shop is 8x8 -> front facade is at z + dir * 4
        const doorZ = z + dir * 4.15;
        const sidewalkZ = z + dir * 6.4; // z=12.4 (north sidewalk) or z=27.6 (south sidewalk)
        const insideZ = z + dir * 2.1;
        const enterYaw = side > 0 ? 0 : Math.PI; // facing +z if side>0, facing -z if side<0
        const exitYaw = side > 0 ? Math.PI : 0;
        shops.push({
          id: `shop_${n}`,
          name: SHOP_NAMES[n % SHOP_NAMES.length],
          sidewalkX: x,
          sidewalkZ,
          doorX: x,
          doorZ,
          insideX: x,
          insideZ,
          enterYaw,
          exitYaw,
        });
        n++;
      }
    }
  }
  return shops;
})();

/**
 * Closed sidewalk loops around Sakura Shopping Street & main avenues.
 * Pedestrians walk along these loops, pause to idle, and peel off into nearby shops.
 */
export const PEDESTRIAN_LOOPS: Waypoint2D[][] = [
  // Shopping street north & south sidewalks loop (bustling central promenade)
  [
    { x: -105, z: 12.4 },
    { x: -12, z: 12.4 },
    { x: 12, z: 12.4 },
    { x: 105, z: 12.4 },
    { x: 105, z: 27.6 },
    { x: 12, z: 27.6 },
    { x: -12, z: 27.6 },
    { x: -105, z: 27.6 },
  ],
  // Central avenue & south village square loop
  [
    { x: -7.8, z: 27.6 },
    { x: -7.8, z: 94.5 },
    { x: 54.5, z: 94.5 },
    { x: 54.5, z: 27.6 },
  ],
  // West district loop
  [
    { x: -94.5, z: 27.6 },
    { x: -94.5, z: 94.5 },
    { x: -7.8, z: 94.5 },
    { x: -7.8, z: 27.6 },
  ],
  // North shrine avenue & market loop
  [
    { x: -7.8, z: 12.4 },
    { x: -7.8, z: -64.5 },
    { x: 82.5, z: -64.5 },
    { x: 82.5, z: 12.4 },
  ],
];

/**
 * Closed road circuits for bicycle and scooter NPC riders (right-hand / left-hand clean lanes).
 * Coordinates lie strictly on the paved asphalt roads from ROADS[] in sakuraWorld.ts.
 */
export const VEHICLE_ROAD_LOOPS: Waypoint2D[][] = [
  // Inner Grand Sakura Circuit (Main Shopping St z=20 -> East x=160 -> North z=-70 -> West x=-140)
  [
    { x: -140, z: 23.0 },
    { x: 160, z: 23.0 },
    { x: 160, z: -70.0 },
    { x: -140, z: -70.0 },
  ],
  // Reverse inner lane on Shopping St & North Ave
  [
    { x: 156, z: 17.0 },
    { x: -136, z: 17.0 },
    { x: -136, z: -67.5 },
    { x: 156, z: -67.5 },
  ],
  // South Village Loop (Shopping St z=20 -> East connector x=60 -> South Ave z=100 -> West connector x=-100)
  [
    { x: -100, z: 23.2 },
    { x: 60, z: 23.2 },
    { x: 60, z: 100.0 },
    { x: -100, z: 100.0 },
  ],
  // Central Spine & South Loop (x=0 -> z=100 -> x=60 -> z=20)
  [
    { x: 3.0, z: 20.0 },
    { x: 3.0, z: 98.5 },
    { x: -98.5, z: 98.5 },
    { x: -98.5, z: 17.2 },
  ],
];

/**
 * Major static building footprints (shops + key landmarks) for server-side obstacle avoidance.
 */
export const SAKURA_OBSTACLES: ObstacleBox[] = (() => {
  const boxes: ObstacleBox[] = [];
  // All 36 shopping street buildings (8x8 centered at x, z=6 or z=34)
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 9; k++) {
      for (const sx of [-1, 1] as const) {
        const x = sx * (15 + k * 10);
        const z = side > 0 ? 34 : 6;
        boxes.push({
          minX: x - 4.4,
          maxX: x + 4.4,
          minZ: z - 4.4,
          maxZ: z + 4.4,
        });
      }
    }
  }
  return boxes;
})();

/**
 * Pushes an entity softly outside static building footprints (used for fleeing NPCs and chasing police).
 */
export function resolveObstacleAvoidance(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  let outX = x;
  let outZ = z;
  for (let i = 0; i < SAKURA_OBSTACLES.length; i++) {
    const b = SAKURA_OBSTACLES[i];
    const minX = b.minX - radius;
    const maxX = b.maxX + radius;
    const minZ = b.minZ - radius;
    const maxZ = b.maxZ + radius;
    if (outX > minX && outX < maxX && outZ > minZ && outZ < maxZ) {
      const dl = outX - minX;
      const dr = maxX - outX;
      const dt = outZ - minZ;
      const db = maxZ - outZ;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) outX = minX;
      else if (m === dr) outX = maxX;
      else if (m === dt) outZ = minZ;
      else outZ = maxZ;
    }
  }
  // Keep within playable Sakura City + Hospital bounds
  outX = Math.max(-240, Math.min(240, outX));
  outZ = Math.max(-210, Math.min(640, outZ));
  return { x: outX, z: outZ };
}

export function findNearestShop(x: number, z: number, maxDist = 14): ShopDoorway | null {
  let best: ShopDoorway | null = null;
  let bestD = maxDist;
  for (let i = 0; i < SAKURA_SHOPS.length; i++) {
    const s = SAKURA_SHOPS[i];
    const d = Math.hypot(s.sidewalkX - x, s.sidewalkZ - z);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function clampWorldCoord(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}
