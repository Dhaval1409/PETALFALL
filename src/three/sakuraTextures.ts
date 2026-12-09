import * as THREE from 'three';
import type { FastTravelSpot } from '../types/arena';

export const PI = Math.PI;
export const TAU = Math.PI * 2;

export const CL = 'https://res.cloudinary.com/xbicmhte/image/upload/';

export const IMG: Record<string, string> = {
  imax_cladding: 'v1792939394',
  red_carpet: 'v1792986009',
  metro_hall: 'v1792986040',
  escalator_steps: 'v1792986047',
  person_cloth: 'v1792983109',
  person_hair: 'v1792983124',
  avatar_kimono: 'v1792983129',
  avatar_hair: 'v1792983124',
  fuji_backdrop: 'v1792937955',
  fuji_backdrop_day: 'v1795939374',
  pano_night_fuji: 'v1792938064',
  pano_day_fuji: 'v1795939427',
  garba_tent: 'v1792938265',
  garba_gate: 'v1792938315',
  garba_wall: 'v1792938369',
  water_night: 'v1792938447',
  gravel_path: 'v1792938487',
  sidewalk: 'v1792938535',
  plaza_stone: 'v1792938597',
  grass_night: 'v1792938642',
  house_side_wall: 'v1792938805',
  house_1f_b: 'v1792938846',
  house_1f_a: 'v1792938901',
  house_2f_b: 'v1792938941',
  house_2f_c: 'v1792938980',
  house_2f_a: 'v1792939023',
  poster_4: 'v1792939088',
  poster_3: 'v1792939132',
  poster_2: 'v1792939172',
  poster_1: 'v1792939206',
  imax_screen_3: 'v1792939258',
  imax_screen_2: 'v1792939317',
  imax_screen_1: 'v1792939360',
  imax_lobby_facade: 'v1792939481',
  mela_tent: 'v1792939542',
  mela_gate: 'v1792939591',
  mela_wall: 'v1792939650',
  platform_tile: 'v1792939719',
  station_roof: 'v1792939779',
  metro_car_side: 'v1792939825',
  concrete_viaduct: 'v1792939879',
  bark: 'v1792939987',
  sakura_canopy: 'v1792940042',
  wood_planks: 'v1792940100',
  vending_front: 'v1792940142',
  road_lanes: 'v1792940217',
  crosswalk: 'v1792940263',
  asphalt_wet: 'v1792940336',
  shop_side_wall: 'v1792940408',
  izakaya: 'v1792940460',
  gifts: 'v1792940501',
  tea: 'v1792940553',
  sweets: 'v1792940617',
  books: 'v1792940722',
  cafe: 'v1792940789',
  sushi: 'v1792940842',
  ramen: 'v1792940880',
  tram_side: 'v1792943113',
  tram_front: 'v1792943733',
  lake_water: 'v1792943187',
  eave_wood: 'v1792938700',
  roof_kawara: 'v1792938748',
  led_ad_1: 'v1792946355',
  led_ad_2: 'v1792946376',
  led_ad_3: 'v1792946385',
  sb_1: 'v1792981188',
  sb_2: 'v1792981199',
  sb_3: 'v1792981214',
  sb_4: 'v1792981213',
  sb_5: 'v1792981227',
  sb_6: 'v1792981285',
  sb_7: 'v1792981299',
  sb_8: 'v1792981302',
  sb_109: 'v1792981376',
  stone_lantern: 'v1792940983',
  stone_mossy: 'v1792941034',
  temple_front: 'v1792941087',
  red_lacquer: 'v1792941145',
  cliff_rock: 'v1793119947',
  waterfall_flow: 'v1793119999',
  gorge_water: 'v1793119980',
  tower_deck: 'v1793119975',
  tower_base: 'v1793119980',
  tower_plaza: 'v1793120022',
  metro_int_floor: 'v1793170870',
  metro_int_wall: 'v1793170873',
  metro_int_ceiling: 'v1793170885',
  metro_int_seat: 'v1793170895',
  metro_int_door: 'v1793170898',
  tunnel_concrete: 'v1793170906',
  tunnel_wall: 'v1793170914',
  ug_wall: 'v1793170920',
  ug_ceiling: 'v1793170927',
  ug_floor: 'v1793170933',
  ug_column: 'v1793170938',
  sb_roof: 'v1793170946',
  infill_facade_1: 'v1793170951',
  infill_facade_2: 'v1793170955',
  infill_facade_3: 'v1793170960',
  metro_car_front: 'v1793174666',
  metro_car_back: 'v1793174675',
  hospital_facade: 'v1795595810',
  hospital_roof: 'v1795595864',
  hospital_ceiling: 'v1795595886',
  hospital_floor: 'v1795595891',
  hosp_bone: 'v1795595911',
  hosp_stairs_concrete: 'v1795595921',
  hosp_ac: 'v1795595931',
  hosp_heli_livery: 'v1795595934',
  hosp_tv: 'v1795595940',
  hosp_xray_film: 'v1795595954',
  hosp_poster_anatomy: 'v1795595955',
  hosp_poster_hygiene: 'v1795595961',
  hosp_poster_eye: 'v1795595968',
  hosp_tile_wall: 'v1795595976',
  hosp_morgue_drawer: 'v1795595982',
};

export const cloudinaryUrl = (key: string, width = 1024): string =>
  `${CL}f_auto,q_auto,w_${width}/${IMG[key]}/${key}.png`;

export const HOSPITAL_PVP_BOUNDS = {
  x0: -150,
  x1: 150,
  z0: 336,
  z1: 690,
} as const;

export function isInHospitalPvpZone(x: number, z: number): boolean {
  return (
    x >= HOSPITAL_PVP_BOUNDS.x0 &&
    x <= HOSPITAL_PVP_BOUNDS.x1 &&
    z >= HOSPITAL_PVP_BOUNDS.z0 &&
    z <= HOSPITAL_PVP_BOUNDS.z1
  );
}

/**
 * Eastern expansion zones (Fire Camp, Quiet Meadow Swing, Petalfall Fishing Pier)
 * remain strictly Admin-Only until explicitly made public.
 */
export const EASTERN_EXPANSION_PUBLIC_MAX_X = 296;

export const ADMIN_ONLY_PHOTO_SPOT_IDS = new Set<string>([
  'fire-camp-photo',
  'meadow-swing-photo',
  'fishing-pier-photo',
]);

export const FAST_TRAVEL_SPOTS: FastTravelSpot[] = [
  { id: 'hosp_gate', name: 'Hospital PVP Gate', icon: '⚔️', x: 0, y: 0, z: 344, yaw: Math.PI, isPvp: true },
  { id: 'hosp_lobby', name: 'Hospital Lobby', icon: '🏥', x: 0, y: 0, z: 404, yaw: Math.PI, isPvp: true },
  { id: 'hosp_roof', name: 'Hospital Rooftop', icon: '🚁', x: -55, y: 17, z: 478, yaw: Math.PI / 2, isPvp: true },
  { id: 'hosp_garden', name: 'Hospital Garden', icon: '🌿', x: 0, y: 0, z: 530, yaw: 0, isPvp: true },
  { id: 'village', name: 'Village Centre', icon: '🏘️', x: 6, y: 0, z: 36, yaw: Math.PI, isPvp: false },
  { id: 'petalfall_station', name: 'Petalfall Station', icon: '🚉', x: -88, y: 0.72, z: 228, yaw: Math.PI / 2, isPvp: false },
  { id: 'memory_wall', name: 'Memory Wall', icon: '💌', x: -48, y: 0, z: 196, yaw: 0, isPvp: false },
  { id: 'empty_bench', name: 'The Empty Bench', icon: '🪑', x: -48, y: 0, z: 253, yaw: Math.PI, isPvp: false },
  { id: 'metro_sakura', name: 'Sakura Metro', icon: '🚇', x: 6, y: 0, z: 47, yaw: 0, isPvp: false },
  { id: 'imax', name: 'IMAX Complex', icon: '🎬', x: -140, y: 0, z: -76, yaw: 0, isPvp: false },
  { id: 'mela', name: 'Matsuri Mela', icon: '🎪', x: 0, y: 0, z: -100, yaw: 0, isPvp: false },
  { id: 'garba', name: 'Garba Ground', icon: '🪔', x: 160, y: 0, z: -80, yaw: 0, isPvp: false },
  { id: 'pagoda', name: 'Pagoda & Temple', icon: '⛩️', x: 100, y: 0, z: 46, yaw: Math.PI, isPvp: false },
  { id: 'park', name: 'Sakura Park', icon: '🌸', x: -75, y: 0, z: -10, yaw: 0, isPvp: false },
  { id: 'shibuya', name: 'Shibuya Crossing', icon: '🌃', x: -380, y: 0, z: -146, yaw: 0, isPvp: false },
  { id: 'tower', name: 'Tokyo Tower', icon: '🗼', x: -135, y: 0, z: -222, yaw: 0, isPvp: false },
  { id: 'waterfall', name: 'Waterfall Shrine', icon: '💧', x: 262, y: 0, z: -236, yaw: 0, isPvp: false },
  { id: 'fire_camp', name: 'Sakura Fire Camp', icon: '🔥', x: 370, y: 0, z: 48, yaw: -Math.PI / 2, isPvp: false, adminOnly: true },
  { id: 'meadow_swing', name: 'Quiet Meadow Swing', icon: '🌿', x: 576, y: 0, z: -90, yaw: -Math.PI / 2, isPvp: false, adminOnly: true },
  { id: 'fishing_pier', name: 'Petalfall Fishing Pier', icon: '🎣', x: 380, y: 0.72, z: -115, yaw: Math.PI, isPvp: false, adminOnly: true },
];

export interface ColliderBox {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  h: number;
  r?: number;
}

export interface RaycastSolidBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface ColliderCircle {
  x: number;
  z: number;
  r: number;
}

export interface WalkSurface {
  k: 'f' | 'r';
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y?: number;
  ax?: 'x' | 'z';
  a0?: number;
  a1?: number;
  b?: number;
  H?: number;
  n?: number;
  esc?: number;
  dx?: number;
  dz?: number;
}

export interface InstSpec {
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  c?: number;
}

export interface TiledSpec {
  tiled: {
    key: string;
    col: number;
    tile: number;
  };
}

export type MaterialArg = THREE.Material | THREE.Material[] | TiledSpec;

export function clampVal(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

export function rotXZ(lx: number, lz: number, yaw: number): [number, number] {
  return [
    lx * Math.cos(yaw) + lz * Math.sin(yaw),
    -lx * Math.sin(yaw) + lz * Math.cos(yaw),
  ];
}

export interface SakuraBuildContext {
  root: THREE.Group;
  rr: () => number;
  rg: (a: number, b: number) => number;
  clamp: (v: number, a: number, b: number) => number;
  rot: (lx: number, lz: number, yaw: number) => [number, number];
  cvs: (w: number, h: number) => HTMLCanvasElement;
  ct: (c: HTMLCanvasElement) => THREE.CanvasTexture;
  cache: <T>(k: string, f: () => T) => T;
  M: (c: number, r?: number, m?: number) => THREE.MeshStandardMaterial;
  E: (c: number, i?: number) => THREE.MeshStandardMaterial;
  BM: (c: number) => THREE.MeshBasicMaterial;
  FM: (c: number, f: number) => THREE.MeshStandardMaterial;
  withTex: (key: string, cb: (t: THREE.Texture) => void, w?: number) => void;
  loadInto: <T extends THREE.Material>(
    m: T,
    key: string,
    rep?: [number, number],
    ei?: number,
    onOk?: (t: THREE.Texture) => void,
  ) => T;
  TM: (
    key: string,
    col: number,
    ei?: number,
    rep?: [number, number],
    rough?: number,
  ) => THREE.MeshStandardMaterial;
  TILED: (key: string, col: number, tile?: number) => TiledSpec;
  BOX: THREE.BoxGeometry;
  CYL: THREE.CylinderGeometry;
  SPH: THREE.SphereGeometry;
  CONE: THREE.ConeGeometry;
  CONE4: THREE.ConeGeometry;
  ICO: THREE.IcosahedronGeometry;
  mesh: (
    g: THREE.BufferGeometry,
    m: THREE.Material | THREE.Material[],
    x?: number,
    y?: number,
    z?: number,
    p?: THREE.Object3D,
  ) => THREE.Mesh;
  bx: (
    w: number,
    h: number,
    d: number,
    m: MaterialArg,
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => THREE.Mesh;
  cyl: (
    r: number,
    h: number,
    m: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => THREE.Mesh;
  cone: (
    r: number,
    h: number,
    m: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => THREE.Mesh;
  sph: (
    r: number,
    m: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => THREE.Mesh;
  flat: (
    w: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
  ) => THREE.Mesh;
  disc: (
    r: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
    seg?: number,
  ) => THREE.Mesh;
  ns: <T extends THREE.Object3D>(o: T) => T;
  roof: (
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    p?: THREE.Object3D,
  ) => THREE.Mesh;
  GL: THREE.CanvasTexture;
  gp: (a: number[], s: number, c: number, p?: THREE.Object3D) => THREE.Points;
  label: (
    t: string,
    w: number,
    h: number,
    bg: string | null,
    fg: string,
    glow?: string,
  ) => THREE.Mesh;
  sign: (
    t: string,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    ry: number | undefined,
    bg: string | null,
    fg: string,
    glow?: string,
  ) => THREE.Mesh;
  inst: (
    g: THREE.BufferGeometry,
    m: THREE.Material | THREE.Material[],
    a: InstSpec[],
    sh?: boolean,
  ) => THREE.InstancedMesh | null;
  BOXES: ColliderBox[];
  RAY_SOLIDS: RaycastSolidBox[];
  CIRC: ColliderCircle[];
  TREES: Array<{ x: number; z: number; s: number }>;
  SURF: WalkSurface[];
  ESCT: THREE.Texture[];
  LAN: InstSpec[][];
  LANC: number[];
  GLOWP: number[];
  STR: number[];
  LAMPS: Array<[number, number]>;
  BENCHES: Array<{ x: number; z: number; yaw: number }>;
  POOLS: Array<{ x: number; z: number; s: number }>;
  WATER: THREE.MeshStandardMaterial[];
  HOSP_ANIM: Array<(dt: number, t: number, camX?: number, camZ?: number) => void>;
  water: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial;
  applyEnv: (envTex: THREE.Texture | null) => void;
  addB: (x: number, z: number, w: number, d: number, h?: number) => void;
  addC: (x: number, z: number, r: number) => void;
  addLan: (x: number, y: number, z: number, ci: number) => void;
  lanternLine: (
    a: [number, number, number],
    b: [number, number, number],
    n: number,
    sag: number,
    ci: number,
  ) => void;
  addBench: (x: number, z: number, yaw: number) => void;
  hospClear: (x: number, z: number, w?: number) => boolean;
  addTreeFn: (x: number, z: number, s?: number) => void;
  REDL: THREE.MeshStandardMaterial;
  STONEM: THREE.MeshStandardMaterial;
  LANTM: THREE.MeshStandardMaterial;
  TFRONT: THREE.MeshStandardMaterial;
  TSIDE: THREE.MeshStandardMaterial;
  WOODM: THREE.MeshStandardMaterial;
  VIADM: THREE.MeshStandardMaterial;
  PLATM: THREE.MeshStandardMaterial;
  ROOFT: THREE.MeshStandardMaterial;
  ROOFH: THREE.MeshStandardMaterial;
  GOLD: THREE.MeshStandardMaterial;
  DARKROOF: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createSakuraBuildContext(
  root: THREE.Group,
  maxAniso = 4,
): SakuraBuildContext {
  let seed = 20240915;
  const rr = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const rg = (a: number, b: number) => a + rr() * (b - a);
  const aniso = Math.min(8, Math.max(1, maxAniso));

  const texturesToDispose = new Set<THREE.Texture>();
  const geometriesToDispose = new Set<THREE.BufferGeometry>();
  const materialsToDispose = new Set<THREE.Material>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.add(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texturesToDispose.add(t);
    return t;
  };

  const setCS = (t: THREE.Texture) => {
    t.colorSpace = THREE.SRGBColorSpace;
  };

  const cvs = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  const ct = (c: HTMLCanvasElement) => {
    const t = trackTex(new THREE.CanvasTexture(c));
    setCS(t);
    t.anisotropy = Math.min(16, aniso);
    return t;
  };

  const mc: Record<string, unknown> = {};
  const cache = <T,>(k: string, f: () => T): T => {
    if (mc[k] !== undefined) return mc[k] as T;
    const val = f();
    mc[k] = val;
    return val;
  };

  const M = (c: number, r = 0.8, m = 0) =>
    cache(
      `m|${c}|${r}|${m}`,
      () => trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })),
    );

  const E = (c: number, i = 1.4) =>
    cache(
      `e|${c}|${i}`,
      () =>
        trackMat(
          new THREE.MeshStandardMaterial({
            color: c,
            emissive: c,
            emissiveIntensity: i,
            roughness: 0.5,
          }),
        ),
    );

  const BM = (c: number) =>
    cache(`b|${c}`, () => trackMat(new THREE.MeshBasicMaterial({ color: c })));

  const FM = (c: number, f: number) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: f,
        polygonOffsetUnits: f,
      }),
    );

  const TL = new THREE.TextureLoader();
  TL.setCrossOrigin('anonymous');

  interface TexEntry {
    t: THREE.Texture | null;
    q: Array<(t: THREE.Texture) => void>;
    bad: boolean;
  }
  const TCACHE: Record<string, TexEntry> = {};

  const withTex = (key: string, cb: (t: THREE.Texture) => void, w = 1024) => {
    if (!IMG[key]) return;
    let e = TCACHE[key];
    if (!e) {
      e = TCACHE[key] = { t: null, q: [], bad: false };
      TL.load(
        cloudinaryUrl(key, w),
        (t) => {
          trackTex(t);
          setCS(t);
          t.anisotropy = aniso;
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
          e.t = t;
          e.q.forEach((fn) => fn(t));
          e.q = [];
        },
        undefined,
        () => {
          e.bad = true;
          e.q = [];
        },
      );
    }
    if (e.t) cb(e.t);
    else if (!e.bad) e.q.push(cb);
  };

  const loadInto = <T extends THREE.Material>(
    m: T,
    key: string,
    rep?: [number, number],
    ei?: number,
    onOk?: (t: THREE.Texture) => void,
  ): T => {
    trackMat(m);
    withTex(key, (t) => {
      const tt = trackTex(t.clone());
      tt.needsUpdate = true;
      tt.wrapS = THREE.RepeatWrapping;
      tt.wrapT = THREE.RepeatWrapping;
      if (rep) tt.repeat.set(rep[0], rep[1]);
      const matAny = m as unknown as {
        map: THREE.Texture | null;
        color?: THREE.Color;
        emissiveMap?: THREE.Texture | null;
        emissive?: THREE.Color;
        emissiveIntensity?: number;
        needsUpdate: boolean;
      };
      matAny.map = tt;
      if (matAny.color) matAny.color.set(0xffffff);
      if (ei && matAny.emissive) {
        matAny.emissiveMap = tt;
        matAny.emissive.set(0xffffff);
        matAny.emissiveIntensity = ei;
      }
      matAny.needsUpdate = true;
      if (onOk) onOk(tt);
    });
    return m;
  };

  const TM = (
    key: string,
    col: number,
    ei = 0.4,
    rep: [number, number] = [1, 1],
    rough = 0.9,
  ) =>
    loadInto(
      new THREE.MeshStandardMaterial({ color: col, roughness: rough }),
      key,
      rep,
      ei,
    );

  const TILED = (key: string, col: number, tile = 8): TiledSpec => ({
    tiled: { key, col, tile },
  });

  const tiledMats = (s: { key: string; col: number; tile: number }, w: number, h: number, d: number) => {
    const k = (a: number, b: number) =>
      TM(s.key, s.col, 0.35, [Math.max(1, Math.round(a / s.tile)), Math.max(1, Math.round(b / s.tile))]);
    const f = M(s.col, 0.9);
    return [k(d, h), k(d, h), f, f, k(w, h), k(w, h)];
  };

  const BOX = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const CYL = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 12));
  const SPH = trackGeo(new THREE.SphereGeometry(1, 12, 10));
  const CONE = trackGeo(new THREE.ConeGeometry(1, 1, 12));
  const CONE4 = trackGeo(new THREE.ConeGeometry(1, 1, 4).rotateY(PI / 4));
  const ICO = trackGeo(new THREE.IcosahedronGeometry(1, 1));

  const mesh = (
    g: THREE.BufferGeometry,
    m: THREE.Material | THREE.Material[],
    x = 0,
    y = 0,
    z = 0,
    p: THREE.Object3D = root,
  ) => {
    trackGeo(g);
    if (Array.isArray(m)) m.forEach((mat) => trackMat(mat));
    else trackMat(m);
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };

  const bx = (
    w: number,
    h: number,
    d: number,
    m: MaterialArg,
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => {
    const mat =
      !Array.isArray(m) && 'tiled' in m
        ? tiledMats(m.tiled, w, h, d)
        : m;
    const o = mesh(BOX, mat, x, y, z, p);
    o.scale.set(w, h, d);
    return o;
  };

  const cyl = (
    r: number,
    h: number,
    m: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => {
    const o = mesh(CYL, m, x, y, z, p);
    o.scale.set(r, h, r);
    return o;
  };

  const cone = (
    r: number,
    h: number,
    m: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => {
    const o = mesh(CONE, m, x, y, z, p);
    o.scale.set(r, h, r);
    return o;
  };

  const sph = (
    r: number,
    m: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    p?: THREE.Object3D,
  ) => {
    const o = mesh(SPH, m, x, y, z, p);
    o.scale.setScalar(r);
    return o;
  };

  const flat = (
    w: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
  ) => mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), m, x, y, z);

  const disc = (
    r: number,
    x: number,
    y: number,
    z: number,
    m: THREE.Material,
    seg = 48,
  ) => mesh(new THREE.CircleGeometry(r, seg).rotateX(-PI / 2), m, x, y, z);

  const ns = <T extends THREE.Object3D>(o: T): T => {
    o.userData.ns = 1;
    return o;
  };

  const roof = (
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    p?: THREE.Object3D,
  ) => {
    const r = mesh(CONE4, m, x, y, z, p);
    r.scale.set(sx / 0.7071, sy, sz / 0.7071);
    return r;
  };

  const GL = (() => {
    const c = cvs(64, 64);
    const x = c.getContext('2d')!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.3, 'rgba(255,255,255,.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return trackTex(new THREE.CanvasTexture(c));
  })();

  const gmat = (s: number, c: number) =>
    cache(
      `g|${s}|${c}`,
      () =>
        trackMat(
          new THREE.PointsMaterial({
            size: s,
            map: GL,
            color: c,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        ),
    );

  const gp = (a: number[], s: number, c: number, p: THREE.Object3D = root) => {
    const g = trackGeo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
    const o = ns(new THREE.Points(g, gmat(s, c)));
    p.add(o);
    return o;
  };

  const label = (
    t: string,
    w: number,
    h: number,
    bg: string | null,
    fg: string,
    glow?: string,
  ) => {
    const cw = 512;
    const ch = Math.max(64, Math.round((512 * h) / w));
    const c = cvs(cw, ch);
    const x = c.getContext('2d')!;
    if (bg) {
      x.fillStyle = bg;
      x.fillRect(0, 0, cw, ch);
      x.strokeStyle = fg;
      x.lineWidth = ch * 0.06;
      x.strokeRect(ch * 0.05, ch * 0.05, cw - ch * 0.1, ch * 0.9);
    }
    let fs = ch * 0.55;
    x.font = `bold ${fs}px sans-serif`;
    while (x.measureText(t).width > cw * 0.9 && fs > 10) {
      fs -= 2;
      x.font = `bold ${fs}px sans-serif`;
    }
    x.fillStyle = fg;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    if (!bg) {
      x.shadowColor = glow || fg;
      x.shadowBlur = ch * 0.18;
    }
    x.fillText(t, cw / 2, ch / 2 + ch * 0.03);
    if (!bg) x.fillText(t, cw / 2, ch / 2 + ch * 0.03);
    const geo = trackGeo(new THREE.PlaneGeometry(w, h));
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: ct(c),
        side: THREE.DoubleSide,
        transparent: !bg,
        depthWrite: !!bg,
      }),
    );
    return ns(new THREE.Mesh(geo, mat));
  };

  const sign = (
    t: string,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    ry: number | undefined,
    bg: string | null,
    fg: string,
    glow?: string,
  ) => {
    const s = label(t, w, h, bg, fg, glow);
    s.position.set(x, y, z);
    s.rotation.y = ry || 0;
    root.add(s);
    return s;
  };

  const dm = new THREE.Object3D();
  dm.rotation.order = 'YXZ';
  const tc = new THREE.Color();

  const inst = (
    g: THREE.BufferGeometry,
    m: THREE.Material | THREE.Material[],
    a: InstSpec[],
    sh = true,
  ) => {
    if (!a.length) return null;
    trackGeo(g);
    if (Array.isArray(m)) m.forEach((mat) => trackMat(mat));
    else trackMat(m);
    const im = new THREE.InstancedMesh(g, m, a.length);
    const col = a.some((q) => q.c !== undefined);
    a.forEach((q, i) => {
      dm.position.set(q.x, q.y, q.z);
      dm.rotation.set(q.rx || 0, q.ry || 0, q.rz || 0);
      dm.scale.set(
        q.sx == null ? 1 : q.sx,
        q.sy == null ? 1 : q.sy,
        q.sz == null ? 1 : q.sz,
      );
      dm.updateMatrix();
      im.setMatrixAt(i, dm.matrix);
      if (col) im.setColorAt(i, tc.set(q.c === undefined ? 0xffffff : q.c));
    });
    im.instanceMatrix.needsUpdate = true;
    if (col && im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    im.userData.ns = !sh;
    im.castShadow = sh;
    im.receiveShadow = true;
    root.add(im);
    return im;
  };

  const BOXES: ColliderBox[] = [];
  const RAY_SOLIDS: RaycastSolidBox[] = [];
  const CIRC: ColliderCircle[] = [];
  const TREES: Array<{ x: number; z: number; s: number }> = [];
  const SURF: WalkSurface[] = [];
  const ESCT: THREE.Texture[] = [];
  const LAN: InstSpec[][] = [[], [], [], []];
  const LANC = [0xff3b30, 0xffa63d, 0xfff0b0, 0xff7ab8];
  const GLOWP: number[] = [];
  const STR: number[] = [];
  const LAMPS: Array<[number, number]> = [];
  const BENCHES: Array<{ x: number; z: number; yaw: number }> = [];
  const POOLS: Array<{ x: number; z: number; s: number }> = [];
  const WATER: THREE.MeshStandardMaterial[] = [];
  const HOSP_ANIM: Array<(dt: number, t: number, camX?: number, camZ?: number) => void> = [];

  let currentEnv: THREE.Texture | null = null;
  const applyEnv = (envTex: THREE.Texture | null) => {
    currentEnv = envTex;
    WATER.forEach((m) => {
      m.envMap = currentEnv;
      m.envMapIntensity = 0.8;
      m.needsUpdate = true;
    });
  };
  const water = (m: THREE.MeshStandardMaterial) => {
    trackMat(m);
    WATER.push(m);
    if (currentEnv) {
      m.envMap = currentEnv;
      m.envMapIntensity = 0.8;
      m.needsUpdate = true;
    }
    return m;
  };

  const addB = (x: number, z: number, w: number, d: number, h = 6) => {
    BOXES.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
  };
  const addC = (x: number, z: number, r: number) => {
    CIRC.push({ x, z, r });
  };

  const addLan = (x: number, y: number, z: number, ci: number) => {
    LAN[ci % 4].push({ x, y, z, sx: 0.32, sy: 0.44, sz: 0.32 });
    GLOWP.push(x, y, z);
  };

  const lanternLine = (
    a: [number, number, number],
    b: [number, number, number],
    n: number,
    sag: number,
    ci: number,
  ) => {
    let pv: [number, number, number] | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p: [number, number, number] = [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ];
      if (pv) STR.push(...pv, ...p);
      if (ci >= 0 && i > 0 && i < n) addLan(p[0], p[1] - 0.5, p[2], ci === 9 ? i : ci);
      pv = p;
    }
  };

  const addBench = (x: number, z: number, yaw: number) => {
    BENCHES.push({ x, z, yaw });
  };

  const hospClear = (x: number, z: number, w = 0) =>
    Math.abs(x) < 9 + w / 2 && z > 146 && z < 305;

  const addTreeFn = (x: number, z: number, s = 1) => {
    if (
      hospClear(x, z, 2) ||
      SURF.some((r) => x > r.x0 - 4 && x < r.x1 + 4 && z > r.z0 - 4 && z < r.z1 + 4)
    ) {
      return;
    }
    TREES.push({ x, z, s });
  };

  const REDL = TM('red_lacquer', 0xd13a2c, 0.25, [1, 2], 0.55);
  const STONEM = TM('stone_mossy', 0x9b9aa3, 0.15, [1, 1], 0.9);
  const LANTM = TM('stone_lantern', 0xffc070, 0.9, [1, 1], 0.8);
  const TFRONT = TM('temple_front', 0xf1e6d2, 0.6, [1, 1], 0.8);
  const TSIDE = M(0xf1e6d2, 0.8);
  const WOODM = TM('wood_planks', 0x8a5a36, 0.1, [2, 1], 0.8);
  const VIADM = TM('concrete_viaduct', 0x9a9aa6, 0.12, [1, 1], 0.8);
  const PLATM = TM('platform_tile', 0xb9b4c4, 0.12, [12, 1], 0.8);
  const ROOFT = TM('station_roof', 0x14a3a3, 0.25, [8, 2], 0.5);
  const ROOFH = TM('station_roof', 0x14a3a3, 0.25, [2, 1], 0.5);
  const GOLD = M(0xd9b45a, 0.35, 0.4);
  const DARKROOF = M(0x2a2f3c, 0.6);

  const dispose = () => {
    texturesToDispose.forEach((t) => t.dispose());
    geometriesToDispose.forEach((g) => g.dispose());
    materialsToDispose.forEach((m) => m.dispose());
    texturesToDispose.clear();
    geometriesToDispose.clear();
    materialsToDispose.clear();
  };

  return {
    root,
    rr,
    rg,
    clamp: clampVal,
    rot: rotXZ,
    cvs,
    ct,
    cache,
    M,
    E,
    BM,
    FM,
    withTex,
    loadInto,
    TM,
    TILED,
    BOX,
    CYL,
    SPH,
    CONE,
    CONE4,
    ICO,
    mesh,
    bx,
    cyl,
    cone,
    sph,
    flat,
    disc,
    ns,
    roof,
    GL,
    gp,
    label,
    sign,
    inst,
    BOXES,
    RAY_SOLIDS,
    CIRC,
    TREES,
    SURF,
    ESCT,
    LAN,
    LANC,
    GLOWP,
    STR,
    LAMPS,
    BENCHES,
    POOLS,
    WATER,
    HOSP_ANIM,
    water,
    applyEnv,
    addB,
    addC,
    addLan,
    lanternLine,
    addBench,
    hospClear,
    addTreeFn,
    REDL,
    STONEM,
    LANTM,
    TFRONT,
    TSIDE,
    WOODM,
    VIADM,
    PLATM,
    ROOFT,
    ROOFH,
    GOLD,
    DARKROOF,
    dispose,
  };
}
