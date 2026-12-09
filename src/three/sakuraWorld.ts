import * as THREE from 'three';
import {
  ADMIN_ONLY_PHOTO_SPOT_IDS,
  EASTERN_EXPANSION_PUBLIC_MAX_X,
  PI,
  TAU,
  createSakuraBuildContext,
  isInHospitalPvpZone,
  type InstSpec,
  type WalkSurface,
} from './sakuraTextures';
import { buildSakuraHospital } from './sakuraHospital';
import {
  PETALFALL_TEXTURE_SLOTS,
  buildPetalfallDistrict,
  getPetalfallZoneName,
  isInPetalfallDistrict,
} from './petalfallDistrict';
import {
  SAKURA_CHRISTMAS_EVENT_ACTIVE,
  buildSakuraChristmasEvent,
  createSakuraSnowGroundTexture,
} from './sakuraChristmasEvent';
import {
  FIRE_CAMP_POS,
  MEADOW_CENTER,
  MEADOW_SWING_POS,
  buildSakuraSocialExpansion,
  isInFireCampZone,
  isInSolitudeMeadowZone,
  isNearMeadowSwing,
  type SwingSeatWorldPose,
} from './sakuraSocialExpansion';
import {
  FISHING_DOCK_POS,
  FISHING_LAKE_POS,
  FISHING_LAKE_RX,
  FISHING_LAKE_RZ,
  buildSakuraFishingArea,
  isInFishingAreaZone,
  type FishingLineRenderState,
} from './sakuraFishingArea';

export interface SakuraStationInfo {
  id: string;
  n: string;
  x: number;
  z: number;
  y: number;
  ax: 'x' | 'z';
  skip?: number;
  ug?: number;
  bg?: string;
  fg?: string;
  hall?: [number, number, number, number, number];
  ex?: number;
  ez?: number;
  u: number;
  pr?: { x0: number; x1: number; z0: number; z1: number };
  sd?: number;
  e?: number;
  st?: { run: number; n: number; H: number; lo: number; hi: number };
}

export interface SakuraBenchSeat {
  seatIndex: number; // 0 = Left, 1 = Center, 2 = Right
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SakuraBenchSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  label: string;
  seats: SakuraBenchSeat[];
  interactRadius?: number;
  isCampfire?: boolean;
  isSwing?: boolean;
}

export interface SakuraCycleStand {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SakuraCycleStandBayPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  bayIndex: number;
}

export interface SakuraPhotoSpot {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  z: number;
  playerYaw: number;
  defaultPitch: number;
  defaultDist: number;
}

export interface SakuraWorld {
  root: THREE.Group;
  botSpawnPoints: THREE.Vector3[];
  jumpPads: Array<{ position: THREE.Vector3; radius: number; impulse: number }>;
  benches: SakuraBenchSpot[];
  cycleStands: SakuraCycleStand[];
  photoSpots: SakuraPhotoSpot[];
  findNearestBench: (x: number, y: number, z: number, maxDist?: number) => SakuraBenchSpot | null;
  getSwingSeatPose: (seatIndex: number) => SwingSeatWorldPose;
  driveSwingInput: (seatIndex: number, pumpInput: number, dt: number) => void;
  kickSwing: (seatIndex: number) => void;
  isOnFishingDock: (x: number, z: number) => boolean;
  isNearFishingShop: (x: number, z: number) => boolean;
  getCastTargetForPlayer: (px: number, pz: number, yaw: number) => { x: number; y: number; z: number };
  setFishingLineState: (state: FishingLineRenderState) => void;
  findNearestCycleStand: (
    x: number,
    y: number,
    z: number,
    maxDist?: number,
  ) => SakuraCycleStand | null;
  findNearestPhotoSpot: (
    x: number,
    y: number,
    z: number,
    maxDist?: number,
  ) => SakuraPhotoSpot | null;
  getCycleStandBayPose: (standId: string, bayIndex: number) => SakuraCycleStandBayPose | null;
  setCycleStandBayVisible: (standId: string, bayIndex: number, visible: boolean) => void;
  findBestCycleStandBay: (
    standId: string,
    px: number,
    pz: number,
    wantOccupied: boolean,
  ) => number;
  isInHospitalPvpZone: (x: number, z: number) => boolean;
  getZoneName: (x: number, y: number, z: number, isRidingMetro: boolean) => string;
  getGroundHeightAt: (x: number, z: number, currentY?: number) => number;
  resolveHorizontalCollision: (
    pos: THREE.Vector3,
    radius: number,
    entityHeight?: number,
  ) => void;
  raycastWorldDistance: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ) => number;
  isCameraBlocked: (x: number, y: number, z: number) => boolean;
  getEscalatorPush: (x: number, y: number, z: number) => { dx: number; dz: number } | null;
  findNearMetroCar: (x: number, y: number, z: number) => number;
  setMetroCarInterior: (carIdx: number, inside: boolean) => void;
  getMetroCarTransform: (
    carIdx: number,
  ) => { x: number; y: number; z: number; ry: number; rx: number } | null;
  getMetroExitTransform: (carIdx: number) => {
    x: number;
    y: number;
    z: number;
    yaw: number;
    stationName: string;
    isUnderground: boolean;
  };
  getMetroState: () => {
    speed: number;
    dwell: number;
    currentStationName: string;
    headX: number;
    headZ: number;
  };
  checkMetroTrainHit: (pos: THREE.Vector3) => {
    pushX: number;
    pushY: number;
    pushZ: number;
    impactX: number;
    impactY: number;
    impactZ: number;
    speed: number;
  } | null;
  update: (
    dt: number,
    elapsed: number,
    camPos: THREE.Vector3,
    sunLight?: THREE.DirectionalLight,
    options?: {
      worldAnimations?: 'minimal' | 'normal' | 'full';
      inPvpZone?: boolean;
      pvpBoost?: boolean;
      farDistance?: number;
      shadowsEnabled?: boolean;
      dayFactor?: number;
      sunOffset?: { x: number; y: number; z: number };
    },
  ) => void;
  drawMinimap: (
    canvas: HTMLCanvasElement,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    botCoords: Array<{ x: number; z: number }>,
  ) => void;
  setAdminAccess: (isAdmin: boolean) => void;
  dispose: () => void;
}

const CX = -380;
const CZ = -190;
const GX = 160;
const GZ = -150;
const TW = { x: -135, z: -250 };
const FALLS = { x: 262, z: -262 };

const UGHOLE = { x0: -271, x1: -260.5, z0: -162, z1: -158 };
const UGSTAIR = { x0: -273.8, x1: -260.5, z0: -161.5, z1: -158.5, n: 14, yb: -6.5 };
const UGPLAT = { x0: -277.6, x1: -273.8, z0: -190.5, z1: -129.5 };

const inRect = (
  x: number,
  z: number,
  r: { x0: number; x1: number; z0: number; z1: number },
) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export function buildSakuraWorld(maxAniso = 4, initialIsAdmin = false): SakuraWorld {
  let adminExpansionUnlocked = Boolean(initialIsAdmin);
  const root = new THREE.Group();
  root.name = 'SakuraVillageAndHospitalWorld';

  const ctx = createSakuraBuildContext(root, maxAniso);
  const {
    rr,
    rg,
    clamp,
    rot,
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
    HOSP_ANIM,
    water,
    applyEnv,
    addB,
    addC,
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
  } = ctx;

  const PAL = [0xff5c93, 0xffd23f, 0x3bceac, 0x4cc9f0, 0xff9f1c, 0xb388ff];
  const SUNOFF = new THREE.Vector3(150, 90, -140);

  const stairY = (x: number) => {
    const t = clamp((x - UGSTAIR.x0) / (UGSTAIR.x1 - UGSTAIR.x0), 0, 1);
    return UGSTAIR.yb * (1 - Math.ceil(t * UGSTAIR.n - 1e-6) / UGSTAIR.n);
  };

  const holeGeo = (x0: number, x1: number, z0: number, z1: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(x0, -z1);
    sh.lineTo(x1, -z1);
    sh.lineTo(x1, -z0);
    sh.lineTo(x0, -z0);
    sh.lineTo(x0, -z1);
    const h = new THREE.Path();
    h.moveTo(UGHOLE.x0, -UGHOLE.z1);
    h.lineTo(UGHOLE.x1, -UGHOLE.z1);
    h.lineTo(UGHOLE.x1, -UGHOLE.z0);
    h.lineTo(UGHOLE.x0, -UGHOLE.z0);
    h.lineTo(UGHOLE.x0, -UGHOLE.z1);
    sh.holes.push(h);
    return new THREE.ShapeGeometry(sh).rotateX(-PI / 2);
  };

  // ---------- sky, moon, stars, clouds, mountains (Real-Time Day + Night Dual Dome) ----------
  const backdrop: THREE.Object3D[] = [];
  let sky: THREE.Mesh;
  let skyDay: THREE.Mesh;
  let skyDayMat: THREE.MeshBasicMaterial;
  let starsField: THREE.Points;
  let starsMat: THREE.PointsMaterial;
  let nightCloudSprites: THREE.Sprite[] = [];
  {
    const c = cvs(8, 512);
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 512);
    (
      [
        [0, '#04051a'],
        [0.22, '#0a0f3a'],
        [0.38, '#1a1f5c'],
        [0.46, '#33307a'],
        [0.5, '#4a3a86'],
        [1, '#4a3a86'],
      ] as Array<[number, string]>
    ).forEach((a) => g.addColorStop(a[0], a[1]));
    x.fillStyle = g;
    x.fillRect(0, 0, 8, 512);
    sky = ns(
      mesh(
        new THREE.SphereGeometry(1100, 28, 18),
        new THREE.MeshBasicMaterial({
          map: ct(c),
          side: THREE.BackSide,
          fog: false,
          depthWrite: false,
        }),
      ),
    );
    sky.renderOrder = -3;

    // Daytime crisp spring sky gradient fallback (replaced by 2K pano_day_fuji once loaded)
    const cDay = cvs(8, 512);
    const xDay = cDay.getContext('2d')!;
    const gDay = xDay.createLinearGradient(0, 0, 0, 512);
    (
      [
        [0, '#2c7be5'],
        [0.25, '#5ca9f5'],
        [0.42, '#9bd2fb'],
        [0.5, '#d6edff'],
        [1, '#e8f5ff'],
      ] as Array<[number, string]>
    ).forEach((a) => gDay.addColorStop(a[0], a[1]));
    xDay.fillStyle = gDay;
    xDay.fillRect(0, 0, 8, 512);
    skyDayMat = new THREE.MeshBasicMaterial({
      map: ct(cDay),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    });
    skyDay = ns(mesh(new THREE.SphereGeometry(1090, 28, 18), skyDayMat));
    skyDay.renderOrder = -2;
    skyDay.visible = false;

    const p: number[] = [];
    for (let i = 0; i < 600; i++) {
      const a = rr() * TAU;
      const e = rr() * 1.2 + 0.1;
      p.push(
        Math.cos(a) * Math.cos(e) * 1000,
        Math.sin(e) * 800 + 40,
        Math.sin(a) * Math.cos(e) * 1000,
      );
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    starsMat = new THREE.PointsMaterial({
      size: 2.2,
      map: GL,
      transparent: true,
      depthWrite: false,
      fog: false,
      sizeAttenuation: false,
      opacity: 0.8,
    });
    starsField = ns(new THREE.Points(g2, starsMat));
    root.add(starsField);

    const sc = cvs(256, 256);
    const sx = sc.getContext('2d')!;
    const sg = sx.createRadialGradient(128, 128, 10, 128, 128, 128);
    sg.addColorStop(0, 'rgba(240,246,255,1)');
    sg.addColorStop(0.25, 'rgba(190,210,255,.6)');
    sg.addColorStop(1, 'rgba(150,170,255,0)');
    sx.fillStyle = sg;
    sx.fillRect(0, 0, 256, 256);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: ct(sc), fog: false, depthWrite: false }),
    );
    sp.scale.set(240, 240, 1);
    sp.position.set(330, 260, -900);
    root.add(sp);
    backdrop.push(sp);

    const cc = cvs(256, 96);
    const cx = cc.getContext('2d')!;
    const cg = cx.createRadialGradient(128, 48, 4, 128, 48, 128);
    cg.addColorStop(0, 'rgba(120,110,200,.4)');
    cg.addColorStop(1, 'rgba(120,110,200,0)');
    cx.fillStyle = cg;
    cx.fillRect(0, 0, 256, 96);
    const ctex = ct(cc);
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: ctex, fog: false, depthWrite: false, opacity: 0.7 }),
      );
      const a = rg(0, TAU);
      const r = rg(500, 900);
      s.scale.set(rg(260, 420), rg(60, 110), 1);
      s.position.set(Math.cos(a) * r, rg(120, 260), Math.sin(a) * r);
      root.add(s);
      nightCloudSprites.push(s);
    }
  }
  {
    const V2 = (a: Array<[number, number]>) => a.map((q) => new THREE.Vector2(q[0], q[1]));
    backdrop.push(
      ns(
        mesh(
          new THREE.LatheGeometry(
            V2([
              [0, 262],
              [10, 250],
              [36, 205],
              [78, 140],
              [130, 80],
              [190, 38],
              [270, 12],
              [380, 0],
            ]),
            48,
          ),
          M(0x2b3566, 1),
          -60,
          0,
          -640,
        ),
      ),
    );
    backdrop.push(
      ns(
        mesh(
          new THREE.LatheGeometry(
            V2([
              [0, 262.6],
              [10.4, 250.4],
              [36.6, 205.4],
              [62.4, 165.4],
            ]),
            48,
          ),
          M(0xc9d4f0, 0.9),
          -60,
          0,
          -640,
        ),
      ),
    );
    const hc = [0x161c3a, 0x1f1a3f, 0x142636, 0x1b2342];
    for (let i = 0; i < 12; i++) {
      const h = ns(mesh(SPH, M(hc[i % 4], 1), -700 + i * 125 + rg(-30, 30), 0, -500 - rg(0, 90)));
      h.scale.set(rg(110, 190), rg(40, 85), rg(50, 80));
      backdrop.push(h);
    }
    ns(
      mesh(
        holeGeo(-2500, 2500, -2500, 2500),
        M(SAKURA_CHRISTMAS_EVENT_ACTIVE ? 0xdbe7f5 : 0x16301f, 1),
        0,
        -0.3,
        0,
      ),
    );
  }

  let PANO = false;
  let nightEnvTex: THREE.Texture | null = null;
  let dayEnvTex: THREE.Texture | null = null;
  let activeEnvIsDay: boolean | null = null;
  const envOf = (t: THREE.Texture) => {
    const e = t.clone();
    e.mapping = THREE.EquirectangularReflectionMapping;
    e.wrapS = THREE.ClampToEdgeWrapping;
    e.wrapT = THREE.ClampToEdgeWrapping;
    e.needsUpdate = true;
    return e;
  };
  const skyMat = sky.material as THREE.MeshBasicMaterial;
  if (skyMat.map) {
    nightEnvTex = envOf(skyMat.map);
    applyEnv(nightEnvTex);
  }
  withTex(
    'pano_night_fuji',
    (t) => {
      skyMat.map = t;
      skyMat.needsUpdate = true;
      PANO = true;
      backdrop.forEach((o) => {
        o.visible = false;
      });
      nightEnvTex = envOf(t);
      if (activeEnvIsDay !== true) {
        applyEnv(nightEnvTex);
        activeEnvIsDay = false;
      }
    },
    2048,
  );
  withTex(
    'pano_day_fuji',
    (t) => {
      skyDayMat.map = t;
      skyDayMat.needsUpdate = true;
      PANO = true;
      backdrop.forEach((o) => {
        o.visible = false;
      });
      dayEnvTex = envOf(t);
      if (activeEnvIsDay === true) {
        applyEnv(dayEnvTex);
      }
    },
    2048,
  );

  // ---------- ground + roads ----------
  const gC = cvs(256, 256);
  {
    const x = gC.getContext('2d')!;
    x.fillStyle = '#2e5236';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      x.fillStyle = rr() < 0.5 ? 'rgba(20,50,30,.35)' : 'rgba(80,130,70,.28)';
      x.fillRect(rr() * 256, rr() * 256, 1 + rr() * 2, 2 + rr() * 4);
    }
  }
  const gT = ct(gC);
  gT.wrapS = THREE.RepeatWrapping;
  gT.wrapT = THREE.RepeatWrapping;
  gT.repeat.set(0.15625, 0.15625);
  const snowGroundTex = SAKURA_CHRISTMAS_EVENT_ACTIVE
    ? createSakuraSnowGroundTexture(maxAniso)
    : null;
  const groundMat = new THREE.MeshStandardMaterial({
    map: snowGroundTex ?? gT,
    roughness: SAKURA_CHRISTMAS_EVENT_ACTIVE ? 0.92 : 1,
  });
  mesh(holeGeo(-480, 790, -335, 340), groundMat, 0, 0, 0);
  if (!SAKURA_CHRISTMAS_EVENT_ACTIVE) {
    loadInto(groundMat, 'grass_night', [0.125, 0.125], 0.14);
  }

  type RoadDef = [number, number, number, number, string?];
  const ROADS: RoadDef[] = [
    [12, 282, 0, 19],
    [340, 12, 0, 20],
    [10, 100, -140, -30],
    [10, 123, 160, -41.5],
    [300, 8, 10, -70],
    [8, 26, -82, -83],
    [6, 192, 88, -166],
    [340, 8, 0, 100],
    [14, 224, CX, -178],
    [112, 14, CX, -190],
    [240, 8, -260, -70],
    [8, 80, -100, 60],
    [8, 80, 60, 60],
    [6, 52, 100, 46, 'p'],
    [8, 14, 160, -110, 'p'],
    [8, 120, -94, -130],
    [56, 8, -157, -190],
    [8, 36, -135, -207],
    [70, 8, 195, -70],
    [8, 264, 225, -112],
    [60, 12, 200, 20],
    [34, 8, 242, -238],
    [14, 128, CX, -2],
    [210, 12, -275, 20],
    [140, 8, -254, -190],
    [6, 11, -262, -177.5, 'p'],
  ];

  ROADS.forEach(([w, d, x, z, k], ri) => {
    const yb = ri * 0.0007;
    if (k === 'p') {
      flat(w, d, x, 0.07, z, loadInto(FM(0x9f938a, -2), 'gravel_path', [w / 6, d / 6], 0.15));
      return;
    }
    flat(
      w + 6,
      d + 6,
      x,
      0.03 + yb,
      z,
      loadInto(FM(0xb4a39a, -1), 'sidewalk', [(w + 6) / 6, (d + 6) / 6], 0.15),
    );
    const am = FM(0x2f2d3a, -2);
    am.roughness = 0.6;
    flat(w, d, x, 0.06 + yb, z, loadInto(am, 'asphalt_wet', [w / 8, d / 8], 0.22));
    const horiz = w > d;
    const lm = FM(0xffffff, -3);
    lm.transparent = true;
    lm.roughness = 0.6;
    loadInto(lm, 'road_lanes', [1, (horiz ? w : d) / 16], 0.2, (tt) => {
      tt.center.set(0.5, 0.5);
      tt.rotation = horiz ? PI / 2 : 0;
    });
    flat(w, d, x, 0.075 + yb, z, lm);
  });

  {
    const cw = (w: number, d: number, x: number, z: number, rotated: boolean) => {
      const m = FM(0xffffff, -4);
      m.transparent = true;
      loadInto(m, 'crosswalk', [1, 1], 0.25, (tt) => {
        if (rotated) {
          tt.center.set(0.5, 0.5);
          tt.rotation = PI / 2;
        }
      });
      flat(w, d, x, 0.09, z, m);
    };
    [8, 32].forEach((z) => cw(12, 3.4, 0, z, false));
    [-14, 14].forEach((x) => cw(3.4, 10, x, 20, true));
    [-66, -74].forEach((z) => cw(7.5, 3.4, 88, z, false));
    inst(
      BOX,
      M(0x9aa0aa, 0.4, 0.6),
      [19.3, 20.7].map((z) => ({ x: 0, y: 0.12, z, sx: 330, sy: 0.1, sz: 0.14 })),
      false,
    );
  }

  // ---------- metro line ----------
  const Y = 11.5;
  const HI = 8.5;
  const trackPts: Array<{ x: number; z: number }> = [];
  const TKP: Array<[number, number, number]> = [
    [-62, 62, 11.5], [-31, 62, 11.5], [0, 62, 11.5], [31, 62, 11.5], [62, 61.5, 11.5], [100, 55, 11.5],
    [140, 43, 11.5], [180, 25, 11.5], [208, 2, 11.5], [224, -22, 11.5], [231, -46, 11.5], [238, -72, 11.5],
    [244, -100, 11.5], [244, -125, 11.5], [244, -148, 11.5], [244, -170, 11.5], [244, -195, 11.5], [244, -210, 11.5],
    [239.6, -220.6, 11.5], [229, -225, 11.5], [218.4, -220.6, 11.5], [214, -210, 11.5],
    [214, -180, 11.5], [214, -150, 11.5], [214, -122, 11.5], [214, -98, 11.5], [214, -84, 11.5], [212.8, -76, 11.5], [208.5, -71.5, 11.5],
    [204, -70, 11.5], [184, -70, 11.5], [165, -70, 11.5], [146, -70, 11.5], [126, -70, 11.5], [95, -70, 11.5],
    [62, -70, 11.5], [31, -70, 11.5], [0, -70, 11.5], [-31, -70, 11.5], [-62, -70, 11.5], [-72, -70, 11.5],
    [-80.4, -71.7, 11.5], [-87.6, -76.4, 11.5], [-92.3, -83.6, 11.5], [-94, -92, 11.5], [-94, -115, 11], [-94, -140, 10.2],
    [-94, -168, 9.1], [-95.7, -176.4, 8.5], [-100.4, -183.6, 8.5], [-107.6, -188.3, 8.5], [-116, -190, 8.5], [-134, -190, 8.5],
    [-152, -190, 8.5], [-170, -190, 8.5], [-188, -190, 8.5], [-198, -191.81, 6.57], [-208, -196.37, 4.48], [-218, -202.37, 2.27],
    [-228, -208.5, 0.04], [-238, -213.46, -2.08], [-248, -215.92, -4.04], [-262, -216, -6.7], [-268.89, -214.63, -7], [-274.73, -210.73, -7],
    [-278.63, -204.89, -7], [-280, -198, -7], [-280, -180, -7], [-280, -160, -7], [-280, -140, -7], [-280, -129, -7],
    [-280, -112, -3.77], [-280, -96, -0.73], [-280, -80, 2.31], [-280, -62, 5.73], [-280, -42, 9.53], [-280, -28, 11.5],
    [-280, -8, 11.5], [-280, 22, 11.5], [-276.96, 37.31, 11.5], [-268.28, 50.28, 11.5], [-255.31, 58.96, 11.5], [-240, 62, 11.5],
    [-220, 62, 11.5], [-200, 62, 11.5], [-180, 62, 11.5], [-155, 62, 11.5], [-130, 62, 11.5], [-100, 62, 11.5],
  ];
  const TK = new THREE.CatmullRomCurve3(
    TKP.map((a) => new THREE.Vector3(a[0], a[2], a[1])),
    true,
    'centripetal',
  );
  TK.arcLengthDivisions = 4000;
  TK.updateArcLengths();
  const TKLEN = TK.getLength();
  for (let i = 0; i < 360; i++) {
    const p = TK.getPointAt(i / 360);
    if (p.y > -0.5) trackPts.push({ x: p.x, z: p.z });
  }

  // Spatial-hashed walkable track deck segments so players can run along the entire Metro patri
  interface TrackSeg {
    ax: number;
    ay: number;
    az: number;
    dx: number;
    dy: number;
    dz: number;
    lenSq: number;
  }
  const TRACK_CELL = 16;
  const TRACK_HALF_WIDTH = 2.45; // 2.1m deck half-width + seamless bridge over 0.3m platform gap
  const TRACK_HALF_WIDTH_SQ = TRACK_HALF_WIDTH * TRACK_HALF_WIDTH;
  const trackSegs: TrackSeg[] = [];
  const trackGrid = new Map<string, number[]>();
  {
    const segCount = Math.max(420, Math.round(TKLEN / 2.4));
    for (let i = 0; i < segCount; i++) {
      const a = TK.getPointAt(i / segCount);
      const b = TK.getPointAt(((i + 1) % segCount) / segCount);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const lenSq = dx * dx + dz * dz;
      const idx = trackSegs.length;
      trackSegs.push({ ax: a.x, ay: a.y, az: a.z, dx, dy, dz, lenSq: Math.max(1e-5, lenSq) });
      const pad = TRACK_HALF_WIDTH + 0.5;
      const cMinX = Math.floor((Math.min(a.x, b.x) - pad) / TRACK_CELL);
      const cMaxX = Math.floor((Math.max(a.x, b.x) + pad) / TRACK_CELL);
      const cMinZ = Math.floor((Math.min(a.z, b.z) - pad) / TRACK_CELL);
      const cMaxZ = Math.floor((Math.max(a.z, b.z) + pad) / TRACK_CELL);
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        for (let cz = cMinZ; cz <= cMaxZ; cz++) {
          const key = `${cx},${cz}`;
          let bucket = trackGrid.get(key);
          if (!bucket) {
            bucket = [];
            trackGrid.set(key, bucket);
          }
          bucket.push(idx);
        }
      }
    }
  }

  const metroTrackHeightAt = (x: number, z: number, currentY: number): number | null => {
    const cx = Math.floor(x / TRACK_CELL);
    const cz = Math.floor(z / TRACK_CELL);
    const bucket = trackGrid.get(`${cx},${cz}`);
    if (!bucket) return null;
    let bestY: number | null = null;
    let bestDistSq = TRACK_HALF_WIDTH_SQ + 1;
    for (let i = 0; i < bucket.length; i++) {
      const s = trackSegs[bucket[i]];
      const t = clamp(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq, 0, 1);
      const px = s.ax + s.dx * t;
      const pz = s.az + s.dz * t;
      const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dSq > TRACK_HALF_WIDTH_SQ) continue;
      const ty = s.ay + s.dy * t + 0.08;
      // Only snap when player is near track elevation (ignore ground players passing underneath viaduct)
      if (ty - currentY > 2.4 || currentY - ty > 4.5) continue;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestY = ty;
      }
    }
    return bestY;
  };

  const ST: SakuraStationInfo[] = [
    { n: '桜駅 SAKURA', x: 0, z: 62, y: Y, ax: 'x', skip: 1, id: 'sakura', u: 0 },
    { n: '滝駅 WATERFALL', x: 244, z: -170, y: Y, ax: 'z', bg: '#0f2a3a', fg: '#bff0ff', hall: [234.5, -170, -PI / 2, 9, 5.6], id: 'waterfall', u: 0 },
    { n: 'ガルバ・まつり駅 GARBA·MELA', x: 82, z: -70, y: Y, ax: 'x', bg: '#4a0f2e', fg: '#ffd98a', hall: [98, -58, PI, 9, 5.6], id: 'garba_mela', u: 0 },
    { n: 'IMAX駅 IMAX', x: -152, z: -190, y: HI, ax: 'x', bg: '#0a1a3a', fg: '#9be7ff', hall: [-170, -203, 0, 9, 5.6], id: 'imax', u: 0 },
    { n: '渋谷駅 SHIBUYA ↓', x: -280, z: -160, y: -7, ax: 'z', ug: 1, bg: '#2a0a3a', fg: '#ff9ec4', ex: -275.7, ez: -160, id: 'shibuya', u: 0 },
  ];
  const STOPS: Array<{ s: SakuraStationInfo; u: number }> = [];
  {
    const L = TK.getLengths(4000);
    ST.forEach((s) => {
      let bd = 1e9;
      let bi = 0;
      for (let i = 0; i <= 4000; i++) {
        const p = TK.getPoint(i / 4000);
        const d = Math.hypot(p.x - s.x, p.z - s.z, (p.y - s.y) * 2);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      s.u = L[bi] / TKLEN;
      STOPS.push({ s, u: (s.u + 31 / TKLEN) % 1 });
    });
    STOPS.sort((a, b) => a.u - b.u);
  }

  // ---------- platform + ESCALATOR access ----------
  const STAIR_W = [3.7, 6.2];
  const platRect = (s: SakuraStationInfo, sd: number) => {
    const a = Math.min(sd * 2.4, sd * 6.2);
    const b = Math.max(sd * 2.4, sd * 6.2);
    return s.ax === 'x'
      ? { x0: s.x - 31, x1: s.x + 31, z0: s.z + a, z1: s.z + b }
      : { x0: s.x + a, x1: s.x + b, z0: s.z - 31, z1: s.z + 31 };
  };
  const addAccess = (s: SakuraStationInfo, sd: number, e: number) => {
    const H = s.y + 0.5;
    const run = 1.0;
    const n = Math.round(H / 0.6);
    const L = n * run;
    const lo = Math.min(sd * STAIR_W[0], sd * STAIR_W[1]);
    const hi = Math.max(sd * STAIR_W[0], sd * STAIR_W[1]);
    const pr = platRect(s, sd);
    s.pr = pr;
    s.sd = sd;
    s.e = e;
    SURF.push({ k: 'f', y: H, x0: pr.x0, x1: pr.x1, z0: pr.z0, z1: pr.z1 });
    let r: WalkSurface;
    if (s.ax === 'x') {
      const xa = s.x + e * 31;
      const xb = s.x + e * (31 + L);
      r = {
        k: 'r',
        ax: 'x',
        a0: xb,
        a1: xa,
        b: 0.3,
        H,
        n,
        x0: Math.min(xa, xb),
        x1: Math.max(xa, xb),
        z0: s.z + lo,
        z1: s.z + hi,
        esc: 1,
        dx: -e,
        dz: 0,
      };
    } else {
      const za = s.z - e * 31;
      const zb = s.z - e * (31 + L);
      r = {
        k: 'r',
        ax: 'z',
        a0: zb,
        a1: za,
        b: 0.3,
        H,
        n,
        x0: s.x + lo,
        x1: s.x + hi,
        z0: Math.min(za, zb),
        z1: Math.max(za, zb),
        esc: 1,
        dx: 0,
        dz: e,
      };
    }
    SURF.push(r);
    s.st = { run, n, H, lo, hi };
  };
  addAccess(ST[0], 1, 1);
  addAccess(ST[1], 1, 1);
  addAccess(ST[2], -1, 1);
  addAccess(ST[3], -1, 1);
  SURF.push({ k: 'f', y: 12, x0: -31, x1: 31, z0: 55.8, z1: 59.6 });
  SURF.push({
    k: 'r',
    ax: 'z',
    a0: 44.24,
    a1: 55.98,
    b: 0.3,
    H: 11.8,
    n: 1,
    x0: 24.8,
    x1: 28.2,
    z0: 44.24,
    z1: 55.98,
    esc: 1,
    dx: 0,
    dz: 1,
  });

  const surfAt = (x: number, z: number, py: number): number | null => {
    let best: number | null = null;
    let bd = 1e9;
    for (const r of SURF) {
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      let h = 0;
      if (r.k === 'f') {
        h = r.y ?? 0;
      } else {
        const a0 = r.a0 ?? 0;
        const a1 = r.a1 ?? 1;
        const t = clamp(((r.ax === 'x' ? x : z) - a0) / (a1 - a0), 0, 1);
        h = (r.b ?? 0) + ((r.H ?? 0) - (r.b ?? 0)) * t;
      }
      if (h - py > 2.8 || py - h > 3.5) continue;
      const d = Math.abs(h - py);
      if (d < bd) {
        bd = d;
        best = h;
      }
    }
    return best;
  };

  function blocked(x: number, z: number, pad = 0): boolean {
    for (const r of ROADS) {
      if (Math.abs(x - r[2]) < r[0] / 2 + 4 + pad && Math.abs(z - r[3]) < r[1] / 2 + 4 + pad) {
        return true;
      }
    }
    if (x > -176 - pad && x < -58 + pad && z > -142 - pad && z < -64 + pad) return true;
    if (x > -80 - pad && x < 80 + pad && z > -244 - pad && z < -112 + pad) return true;
    if (Math.hypot(x - 160, z + 150) < 62 + pad) return true;
    if (Math.hypot(x - 200, z - 100) < 66 + pad) return true;
    if (x > CX - 62 - pad && x < CX + 62 + pad && z > -292 - pad && z < -64 + pad) return true;
    if (x > -278 - pad && x < -244 + pad && z > -176 - pad && z < -144 + pad) return true;
    if (x > -180 - pad && x < -90 + pad && z > -292 - pad && z < -206 + pad) return true;
    if (x > 215 - pad && x < 296 + pad && z > -292 - pad && z < -236 + pad) return true;
    if (Math.abs(z - 135) < 12 + pad) return true;
    for (const r of SURF) {
      if (x > r.x0 - 3 - pad && x < r.x1 + 3 + pad && z > r.z0 - 3 - pad && z < r.z1 + 3 + pad) {
        return true;
      }
    }
    if (x > -42 - pad && x < 42 + pad && z > 38 - pad && z < 84 + pad) return true;
    if (Math.hypot(x - 110, z - 75) < 40 + pad) return true;
    if (Math.hypot(x + 75, z + 35) < 24 + pad) return true;
    if (x > 58 - pad && x < 92 + pad && z > -52 - pad && z < -18 + pad) return true;
    if (Math.hypot(x - 88, z + 268) < 14 + pad) return true;
    if (isInPetalfallDistrict(x, z, pad)) return true;
    for (let i = 0; i < trackPts.length; i += 2) {
      const p = trackPts[i];
      if (Math.abs(p.x - x) < 5 + pad && Math.abs(p.z - z) < 5 + pad) return true;
    }
    return false;
  }

  const onLakeBridge = (x: number, z: number) => Math.abs(x) < 7 && Math.abs(z - 135) < 9;

  function groundAt(x: number, z: number): number {
    if (x > 231 && x < 254 && z < -266 && z > -290) return 6;
    if (x > 238 && x < 246 && z >= -266 && z < -246) {
      return Math.min(6, 0.5 * Math.ceil((-246 - z) / 1.667));
    }
    if (x > -160 && x < -120) {
      if (z <= -92 && z >= -100.2) return 1.5;
      if (z > -92 && z < -84) return Math.min(1.5, 0.3 * Math.ceil((-84 - z) / 1.6));
    }
    if (onLakeBridge(x, z)) {
      const u = (z - 135) / 9;
      return 2.6 * (1 - u * u);
    }
    if (x > 81 && x < 95 && z > -273 && z < -263) return 0.5;
    return 0;
  }

  // ---------- Japanese houses ----------
  {
    const HE: InstSpec[] = [];
    const HR: InstSpec[] = [];
    const HWV: InstSpec[][] = [[], [], [], [], []];
    const HSIDE = TM('house_side_wall', 0xe8d9bd, 0.3);
    const HOUSEMATS = ['house_2f_a', 'house_2f_b', 'house_2f_c', 'house_1f_a', 'house_1f_b'].map(
      (k) => [HSIDE, HSIDE, HSIDE, HSIDE, TM(k, 0xe8d9bd, 0.7), HSIDE],
    );
    const addHouse = (x: number, z: number, yaw: number) => {
      const w = rg(6, 9);
      const d = rg(5.5, 8);
      const two = rr() < 0.4;
      const h = two ? 6.4 : 3.4;
      rr();
      rr();
      HWV[
        two
          ? Math.abs((x * 7 + z * 13) | 0) % 3
          : 3 + (Math.abs((x * 5 + z * 11) | 0) % 2)
      ].push({ x, y: h / 2, z, ry: yaw, sx: w, sy: h, sz: d });
      HE.push({ x, y: h + 0.05, z, ry: yaw, sx: w + 1.2, sy: 0.3, sz: d + 1.2 });
      const rh = two ? 2.4 : 2;
      HR.push({
        x,
        y: h + 0.15 + rh / 2,
        z,
        ry: yaw,
        sx: (w / 2 + 1) / 0.7071,
        sy: rh,
        sz: (d / 2 + 1) / 0.7071,
      });
      for (let i = 0; i < (two ? 4 : 2); i++) rr();
      const sw = Math.abs(Math.sin(yaw)) > 0.5;
      addB(x, z, (sw ? d : w) + 1, (sw ? w : d) + 1, h + 2);
    };
    [-46, -28, 54, 78, 116, 160, 184, 208].forEach((z) => {
      for (let x = -204; x <= 204; x += 17) {
        const hx = x + rg(-2, 2);
        const hz = z + rg(-1.5, 1.5);
        if (blocked(hx, hz, 5) || rr() < 0.12) continue;
        const s0 = HWV.map((a) => a.length);
        const s1 = HE.length;
        const s2 = HR.length;
        const s3 = BOXES.length;
        addHouse(hx, hz, z > 140 ? PI : z < 20 ? 0 : PI);
        if (hospClear(hx, hz, 8)) {
          HWV.forEach((a, i) => {
            a.length = s0[i];
          });
          HE.length = s1;
          HR.length = s2;
          BOXES.length = s3;
        }
      }
    });
    HWV.forEach((arr, i) => inst(BOX, HOUSEMATS[i], arr));
    inst(BOX, TM('eave_wood', 0x4a3426, 0.15, [3, 1], 0.85), HE);
    inst(CONE4, TM('roof_kawara', 0x3a4050, 0.25, [2, 2], 0.6), HR);
  }

  // ---------- shopping street ----------
  {
    const SN: Array<[string, string, string]> = [
      ['RAMEN 拉麺', '#7a1f1f', '#ffd98a'],
      ['SUSHI 寿司', '#10304a', '#9be7ff'],
      ['CAFÉ 喫茶', '#3a2418', '#ffdca8'],
      ['BOOKS 本屋', '#1d3a2a', '#c9ffd9'],
      ['SWEETS 和菓子', '#5a1d4a', '#ffc6ec'],
      ['TEA お茶', '#1f3d2a', '#d8ffb0'],
      ['GIFTS お土産', '#4a2a10', '#ffe0a0'],
      ['IZAKAYA 居酒屋', '#4a0f1a', '#ffb4b4'],
    ];
    const SS = SN.map((a) => label(a[0], 7, 1.5, a[1], a[2]));
    const SBC = [0xe9dcc4, 0xd8c3a0, 0xcfd8dc, 0xe8c8b0, 0xf0e2d0];
    const SR: InstSpec[] = [];
    const SRF: InstSpec[] = [];
    let n = 0;
    const shopSide = TM('shop_side_wall', 0xd8c3a0, 0.35);
    const shopTop = M(0x2b3342, 0.8);
    const SHOPMATS = ['ramen', 'sushi', 'cafe', 'books', 'sweets', 'tea', 'gifts', 'izakaya'].map(
      (k, i) => [shopSide, shopSide, shopTop, shopTop, TM(k, SBC[i % 5], 0.7), shopSide],
    );
    for (const side of [-1, 1]) {
      for (let k = 0; k < 9; k++) {
        for (const sx of [-1, 1]) {
          const x = sx * (15 + k * 10);
          const z = side > 0 ? 34 : 6;
          const yaw = side > 0 ? PI : 0;
          const dir = side > 0 ? -1 : 1;
          const sm = new THREE.Mesh(BOX, SHOPMATS[n % 8]);
          sm.position.set(x, 4, z);
          sm.scale.set(8, 8, 8);
          sm.rotation.y = yaw;
          sm.castShadow = sm.receiveShadow = true;
          root.add(sm);
          SR.push({ x, y: 8.25, z, sx: 9.4, sy: 0.5, sz: 9.4 });
          SRF.push({ x, y: 8.5 + 1.4, z, sx: 5.2 / 0.7071, sy: 2.8, sz: 5.2 / 0.7071 });
          const s = SS[n % 8].clone();
          s.position.set(x, 6.7, z + dir * 4.12);
          s.rotation.y = yaw;
          root.add(s);
          addB(x, z, 8, 8, 9);
          n++;
        }
      }
    }
    inst(BOX, TM('eave_wood', 0x4a3426, 0.15, [4, 1], 0.85), SR);
    inst(CONE4, TM('roof_kawara', 0x3a4050, 0.25, [3, 2], 0.6), SRF);
    const VB: InstSpec[] = [];
    const VF: InstSpec[] = [];
    [
      [-12, 11],
      [12, 11],
      [-12, 29],
      [12, 29],
      [-44, 11.5],
      [44, 28.5],
      [-72, 28.5],
      [72, 11.5],
    ].forEach((a, i) => {
      const yaw = a[1] < 20 ? 0 : PI;
      VB.push({
        x: a[0],
        y: 0.95,
        z: a[1],
        sx: 1.1,
        sy: 1.9,
        sz: 0.9,
        ry: yaw,
        c: [0xd7263d, 0x1f6fd1, 0xf5a623][i % 3],
      });
      const r = rot(0, 0.47, yaw);
      VF.push({ x: a[0] + r[0], y: 1.0, z: a[1] + r[1], sx: 1.0, sy: 1.7, sz: 0.05, ry: yaw });
    });
    inst(BOX, M(0xffffff, 0.5, 0.3), VB);
    inst(BOX, TM('vending_front', 0xbfe8ff, 1.0), VF, false);
    for (let x = -100; x <= 100; x += 20) {
      if (Math.abs(x) < 12) continue;
      lanternLine([x, 8.5, 10.6], [x, 8.5, 29.4], 8, 1.2, 9);
      LAMPS.push([x + 10, 11.2], [x + 10, 28.8]);
    }
    for (let z = -120; z <= 150; z += 24) {
      if ((z > -5 && z < 44) || (z > 120 && z < 150) || (z > 92 && z < 110)) continue;
      LAMPS.push([-8.5, z], [8.5, z]);
    }
    for (let x = -130; x <= 150; x += 30) {
      if (Math.abs(x) < 14 || Math.abs(x - 88) < 10 || Math.abs(x - 160) < 10) continue;
      LAMPS.push([x, -75], [x, -65]);
    }
    // Sidewalk benches facing the street (moved off main road intersection onto clean corner sidewalk!)
    addBench(-78, 28.4, PI);
    addBench(78, 28.4, PI);
    addBench(-10.5, 107.2, 0);
  }

  // ---------- pagoda, temple, torii ----------
  const torii = (x: number, z: number, yaw: number, s: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    g.scale.setScalar(s);
    root.add(g);
    [-3.2, 3.2].forEach((px) => {
      cyl(0.45, 6.6, REDL, px, 3.3, 0, g);
      cyl(0.55, 0.5, M(0x1b1620, 0.6), px, 0.25, 0, g);
    });
    bx(9.4, 0.55, 0.7, REDL, 0, 6.35, 0, g);
    bx(10.8, 0.4, 0.95, M(0x1b1620, 0.6), 0, 7, 0, g);
    bx(8.2, 0.35, 0.45, REDL, 0, 5.2, 0, g);
    bx(0.5, 0.8, 0.6, REDL, 0, 5.8, 0, g);
  };
  const toro = (x: number, z: number, s = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    root.add(g);
    cyl(0.55, 0.5, STONEM, 0, 0.25, 0, g);
    cyl(0.22, 1.5, STONEM, 0, 1.25, 0, g);
    bx(1.1, 0.8, 1.1, LANTM, 0, 2.3, 0, g);
    bx(1.7, 0.25, 1.7, STONEM, 0, 2.85, 0, g);
    cone(1.2, 0.6, STONEM, 0, 3.2, 0, g);
    GLOWP.push(x, 2.3 * s, z);
    POOLS.push({ x, z, s });
  };
  {
    const pg = new THREE.Group();
    pg.position.set(104, 0, 75);
    root.add(pg);
    bx(18, 1, 18, STONEM, 0, 0.5, 0, pg);
    bx(15, 0.5, 15, STONEM, 0, 1.25, 0, pg);
    for (let i = 0; i < 5; i++) {
      const y = 1.5 + i * 4.3;
      const w = 8.2 - i;
      bx(w, 3, w, REDL, 0, y + 1.5, 0, pg);
      bx(w + 0.5, 0.25, w + 0.5, M(0xd9b45a, 0.4, 0.3), 0, y + 3.05, 0, pg);
      roof(DARKROOF, 0, y + 4.15, 0, w / 2 + 2.2, 1.9, w / 2 + 2.2, pg);
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].forEach((a) =>
        bx(
          a[0] ? 0.08 : 1.3,
          1.1,
          a[1] ? 0.08 : 1.3,
          E(0xffc86a, 1.5),
          a[0] * (w / 2 + 0.03),
          y + 1.6,
          a[1] * (w / 2 + 0.03),
          pg,
        ),
      );
    }
    cyl(0.18, 6, M(0xd9b45a, 0.3, 0.5), 0, 26.5, 0, pg);
    for (let k = 0; k < 5; k++) cyl(0.55 - k * 0.07, 0.15, M(0xd9b45a, 0.3, 0.5), 0, 24.4 + k * 1.1, 0, pg);
    addB(104, 75, 18, 18, 24);

    const th = new THREE.Group();
    th.position.set(136, 0, 72);
    th.rotation.y = -PI / 2;
    root.add(th);
    bx(18, 1, 13, STONEM, 0, 0.5, 0, th);
    const TW1 = TM('stone_mossy', 0x9b9aa3, 0.2, [2, 1], 0.9);
    const TW2 = TM('stone_mossy', 0x9b9aa3, 0.2, [3, 1], 0.9);
    bx(14, 5.2, 9, [TW1, TW1, TSIDE, TSIDE, TFRONT, TW2], 0, 3.6, 0, th);
    [-6.2, -2.1, 2.1, 6.2].forEach((px) => cyl(0.38, 5.2, REDL, px, 3.6, 5.2, th));
    bx(14.4, 0.35, 0.5, REDL, 0, 5.8, 5.2, th);
    roof(DARKROOF, 0, 8.2, 0, 11.2, 3.6, 8.4, th);
    [0, 1, 2].forEach((i) => bx(5 - i, 0.4, 0.4, M(0xdfd6c6, 0.8), 0, 0.3 + i * 0.3, 7.4 - i * 0.3, th));
    addB(136, 72, 13, 18, 12);
    [28, 40, 52].forEach((z) => torii(100, z, 0, 1));
    torii(120, 20, PI / 2, 1.4);
    [
      [96, 30],
      [104, 30],
      [96, 46],
      [104, 46],
      [96, 62],
      [104, 62],
    ].forEach((a) => toro(a[0], a[1], 0.9));
    [
      [88, 60],
      [120, 92],
      [96, 96],
      [124, 58],
    ].forEach((a) => addTreeFn(a[0], a[1], 1.2));
    lanternLine([96, 8, 36], [104, 8, 36], 6, 0.6, 1);
    lanternLine([96, 8, 54], [104, 8, 54], 6, 0.6, 1);
  }

  // ---------- river, lake, bridges, sakura park, fuji deck ----------
  {
    const rc = cvs(128, 128);
    const rx = rc.getContext('2d')!;
    rx.fillStyle = '#3a89a8';
    rx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 38; i++) {
      rx.strokeStyle = `rgba(255,230,240,${rg(0.1, 0.3)})`;
      rx.lineWidth = rg(1, 2.4);
      rx.beginPath();
      const y = rg(0, 128);
      const x0 = rg(0, 100);
      rx.moveTo(x0, y);
      rx.quadraticCurveTo(x0 + 14, y + rg(-4, 4), x0 + rg(20, 40), y);
      rx.stroke();
    }
    const rt = ct(rc);
    rt.wrapS = THREE.RepeatWrapping;
    rt.wrapT = THREE.RepeatWrapping;
    rt.repeat.set(70, 2);
    const lt = rt.clone();
    lt.needsUpdate = true;
    lt.repeat.set(8, 8);
    withTex('water_night', (t) => {
      (rt as THREE.Texture).image = t.image;
      rt.needsUpdate = true;
    });
    withTex('lake_water', (t) => {
      (lt as THREE.Texture).image = t.image;
      lt.repeat.set(4, 4);
      lt.needsUpdate = true;
    });
    const wm = (t: THREE.Texture, o: number) =>
      water(
        new THREE.MeshStandardMaterial({
          map: t,
          color: 0xffffff,
          roughness: 0.12,
          metalness: 0.35,
          transparent: true,
          opacity: o,
          emissive: 0x20475a,
          emissiveIntensity: 0.35,
        }),
      );
    ns(flat(640, 14, 0, 0.14, 135, wm(rt, 0.93)));
    ns(disc(60, 200, 0.14, 100, wm(lt, 0.93), 64));
    [127.6, 142.4].forEach((z) => bx(640, 0.5, 0.8, M(0x8b8795, 0.9), 0, 0.25, z));
    const rail = M(0xd9b45a, 0.4, 0.3);
    for (let i = 0; i < 12; i++) {
      const z0 = 126 + i * 1.5 + 0.75;
      const u = (z0 - 135) / 9;
      bx(14, 0.4, 1.62, REDL, 0, 2.6 * (1 - u * u) - 0.2, z0).rotation.x = Math.atan(0.578 * u);
      [-6.8, 6.8].forEach((sx) => bx(0.25, 1.1, 0.25, REDL, sx, 2.6 * (1 - u * u) + 0.45, z0));
    }
    [-6.8, 6.8].forEach((sx) => {
      for (let i = 0; i < 11; i++) {
        const z0 = 127 + i * 1.6 + 0.8;
        const u = (z0 - 135) / 9;
        bx(0.18, 0.18, 1.7, rail, sx, 2.6 * (1 - u * u) + 1, z0).rotation.x = Math.atan(0.578 * u);
      }
    });
    [-1, 1].forEach((s) => {
      cyl(0.5, 3, REDL, s * 6.8, 1.5, 125.8);
      cyl(0.5, 3, REDL, s * 6.8, 1.5, 144.2);
      sph(0.45, E(0xffc070, 1.5), s * 6.8, 3.3, 125.8);
      sph(0.45, E(0xffc070, 1.5), s * 6.8, 3.3, 144.2);
      GLOWP.push(s * 6.8, 3.3, 125.8, s * 6.8, 3.3, 144.2);
    });
    cyl(6, 0.5, M(0x6b8a52, 1), 214, 0.25, 96);
    for (let i = 0; i < 18; i++) {
      const x = 152 + i * 3.3;
      const y = 2 * Math.sin((PI * i) / 17) + 0.3;
      bx(3.5, 0.35, 4, REDL, x, y, 96);
      bx(3.5, 0.2, 0.2, rail, x, y + 1, 94.1);
      bx(3.5, 0.2, 0.2, rail, x, y + 1, 97.9);
    }
    toro(209, 92, 1.2);
    toro(219, 100, 1.1);
    const lp: InstSpec[] = [];
    for (let i = 0; i < 40; i++) {
      const a = rg(0, TAU);
      const r = rg(8, 50);
      lp.push({
        x: 200 + Math.cos(a) * r,
        y: 0.17,
        z: 100 + Math.sin(a) * r,
        sx: rg(0.5, 1.1),
        sy: 0.03,
        sz: rg(0.5, 1.1),
      });
    }
    inst(CYL, M(0x4f9a52, 0.8), lp, false);
  }
  {
    disc(20, -75, 0.04, -35, loadInto(FM(0x6fa05a, -1), 'grass_night', [10, 10], 0.3), 40);
    disc(11.5, -70, 0.06, -38, loadInto(FM(0x9f938a, -2), 'gravel_path', [4, 4], 0.2), 40);
    ns(
      disc(
        6.5,
        -70,
        0.09,
        -38,
        water(
          loadInto(
            new THREE.MeshStandardMaterial({
              color: 0x3a89a8,
              roughness: 0.1,
              metalness: 0.4,
              polygonOffset: true,
              polygonOffsetFactor: -4,
              polygonOffsetUnits: -4,
            }),
            'lake_water',
            [1.5, 1.5],
            0.45,
          ),
        ),
        32,
      ),
    );
    addC(-70, -38, 6.4);
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14;
      mesh(
        new THREE.DodecahedronGeometry(0.7 + (i % 3) * 0.2, 0),
        STONEM,
        -70 + Math.cos(a) * 6.8,
        0.35,
        -38 + Math.sin(a) * 6.8,
      );
    }
    for (let i = 0; i < 8; i++) {
      bx(1.1, 0.25, 2.2, WOODM, -73.5 + i, 0.6 + Math.sin((PI * i) / 7) * 1.1, -38);
    }
    [
      [-88, -44],
      [-62, -26],
      [-92, -26],
      [-60, -46],
      [-78, -50],
      [-86, -30],
      [-66, -22],
    ].forEach((a) => addTreeFn(a[0], a[1], 1.3));
    [
      [-80, -24, 0],
      [-60, -36, -PI / 2],
      [-88, -36, PI / 2],
      [-72, -52, PI],
    ].forEach((a) => addBench(a[0], a[1], a[2]));
    toro(-82, -26);
    toro(-62, -48);
    flat(26, 26, 75, 0.07, -35, loadInto(FM(0xb7aa9a, -3), 'plaza_stone', [4, 4], 0.15));
    addTreeFn(75, -35, 2);
    [
      [64, -24],
      [86, -24],
      [64, -46],
      [86, -46],
    ].forEach((a) => toro(a[0], a[1]));
    bx(5, 3.6, 4, [REDL, REDL, REDL, REDL, TFRONT, REDL], 75, 1.8, -46);
    roof(DARKROOF, 75, 4.6, -46, 5.2, 2, 4.4);
    addB(75, -46, 5, 4, 6);
    torii(75, -28, 0, 0.9);
    addBench(66, -35, PI / 2);
    addBench(84, -35, -PI / 2);
    bx(14, 0.5, 10, WOODM, 88, 0.25, -268);
    bx(14, 0.9, 0.2, WOODM, 88, 1, -272.9);
    [-1, 1].forEach((s) => bx(0.2, 0.9, 10, WOODM, 88 + s * 6.9, 1, -268));
    sign('富士見台  FUJI VIEW DECK', 9, 1.8, 88, 3.4, -262.4, 0, '#2b1236', '#ffd98a');
    toro(82, -271);
    toro(94, -271);
    addBench(88, -271, PI);
  }

  // ---------- IMAX complex ----------
  const bbC = cvs(512, 170);
  const bbX = bbC.getContext('2d')!;
  const bbT = ct(bbC);
  const BBI: Array<CanvasImageSource | undefined> = [];
  [1, 2, 3].forEach((i) =>
    withTex('imax_screen_' + i, (t) => {
      BBI[i - 1] = t.image as CanvasImageSource;
    }),
  );
  const MOVIES = ['SAKURA NIGHTS · IN IMAX', 'THE LAST MATSURI', 'DRAGON OF FUJI 3D'];
  function drawBB(t: number) {
    const idx = Math.floor(t / 4) % 3;
    const im = BBI[idx];
    bbX.textAlign = 'center';
    bbX.textBaseline = 'middle';
    bbX.fillStyle = '#fff';
    bbX.shadowColor = '#000';
    if (im) {
      bbX.drawImage(im, 0, 0, 512, 170);
      bbX.fillStyle = 'rgba(0,0,0,.4)';
      bbX.fillRect(0, 96, 512, 74);
      bbX.fillStyle = '#fff';
      bbX.shadowBlur = 10;
      bbX.font = 'bold 40px sans-serif';
      bbX.fillText('NOW SHOWING', 256, 122);
      bbX.font = 'bold 22px sans-serif';
      bbX.fillText(MOVIES[idx], 256, 152);
    } else {
      const g = bbX.createLinearGradient(0, 0, 512, 170);
      const h = (t * 20) % 360;
      g.addColorStop(0, `hsl(${h},80%,35%)`);
      g.addColorStop(0.5, `hsl(${(h + 80) % 360},85%,45%)`);
      g.addColorStop(1, `hsl(${(h + 160) % 360},80%,30%)`);
      bbX.fillStyle = g;
      bbX.fillRect(0, 0, 512, 170);
      bbX.globalAlpha = 0.25;
      bbX.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) {
        const x = ((t * 60 + i * 140) % 700) - 100;
        bbX.beginPath();
        bbX.moveTo(x, 0);
        bbX.lineTo(x + 60, 0);
        bbX.lineTo(x - 40, 170);
        bbX.lineTo(x - 100, 170);
        bbX.fill();
      }
      bbX.globalAlpha = 1;
      bbX.fillStyle = '#fff';
      bbX.shadowBlur = 12;
      bbX.font = 'bold 56px sans-serif';
      bbX.fillText('NOW SHOWING', 256, 62);
      bbX.font = 'bold 30px sans-serif';
      bbX.fillText(MOVIES[idx], 256, 118);
    }
    bbX.shadowBlur = 0;
    bbT.needsUpdate = true;
  }
  drawBB(0);
  {
    const ix = -140;
    const F = -104;
    const dark = M(0x151a2c, 0.5, 0.3);
    const steel = M(0xcfd8dc, 0.3, 0.6);
    const CY = E(0x58d0ff, 1.8);
    const WARM = E(0xfff0cf, 1.6);
    const clad = TILED('imax_cladding', 0x39466e, 12);
    const cladM = TM('imax_cladding', 0x39466e, 0.35, [2, 2], 0.5);
    bx(76, 14, 36, clad, ix, 7, -122);
    bx(80, 0.8, 40, M(0x2d3550, 0.6), ix, 14.4, -122);
    bx(66, 24, 30, clad, ix, 26, -125);
    bx(58, 42, 38, clad, ix, 21, -161);
    bx(60, 1, 40, clad, ix, 42.5, -161);
    addB(ix, -141, 76, 78, 46);
    {
      const fc = cvs(768, 140);
      const fx = fc.getContext('2d')!;
      fx.fillStyle = '#0c1226';
      fx.fillRect(0, 0, 768, 140);
      for (let c = 0; c < 24; c++) {
        fx.fillStyle = rr() < 0.8 ? '#ffcf80' : '#243360';
        fx.fillRect(c * 32 + 3, 6, 26, 46);
      }
      fx.fillStyle = '#ffe9b8';
      fx.fillRect(0, 62, 768, 78);
      [90, 250, 518, 678].forEach((x) => {
        fx.fillStyle = '#5a3a28';
        fx.fillRect(x, 108, 80, 24);
        fx.fillStyle = '#7ad4ff';
        fx.fillRect(x + 8, 94, 24, 14);
      });
      for (let i = 0; i < 28; i++) {
        const x = 20 + i * 26 + rg(-6, 6);
        fx.fillStyle = 'rgba(40,24,40,.8)';
        fx.fillRect(x, 96, 8, 34);
        fx.beginPath();
        fx.arc(x + 4, 90, 6, 0, TAU);
        fx.fill();
      }
      fx.fillStyle = '#10162c';
      for (let c = 0; c <= 24; c++) fx.fillRect(c * 32 - 1, 0, 3, 140);
      fx.fillRect(0, 56, 768, 6);
      const fm = new THREE.MeshBasicMaterial({ map: ct(fc) });
      ns(mesh(new THREE.PlaneGeometry(76, 13), fm, ix, 6.9, F + 0.06));
      withTex('imax_lobby_facade', (t) => {
        fm.map = t;
        fm.needsUpdate = true;
      });
    }
    bx(48, 1, 14, clad, ix, 10.6, F + 7);
    bx(48.4, 0.3, 0.4, CY, ix, 10.2, F + 14);
    bx(40, 0.1, 11, WARM, ix, 10.04, F + 6.8);
    [-21, -7, 7, 21].forEach((x) => cyl(0.5, 10, steel, ix + x, 5, F + 13.2));
    bx(32, 3, 0.4, dark, ix, 12.6, F + 14);
    sign('NOW SHOWING · IMAX', 30, 2.4, ix, 12.6, F + 14.25, 0, '#0a1a3a', '#9be7ff');
    GLOWP.push(ix, 6, F + 2, ix - 15, 9.5, F + 8, ix + 15, 9.5, F + 8);
    bx(60, 22, 0.4, dark, ix, 26, -109.95);
    ns(mesh(new THREE.PlaneGeometry(54, 18), new THREE.MeshBasicMaterial({ map: bbT }), ix, 26, -109.7));
    bx(57.6, 0.8, 0.7, CY, ix, 35.6, -109.55);
    bx(57.6, 0.8, 0.7, CY, ix, 16.4, -109.55);
    [-1, 1].forEach((s) => bx(0.8, 19.6, 0.7, CY, ix + s * 28.4, 26, -109.55));
    bx(60, 15, 2, clad, ix, 47, -117);
    [-24, -8, 8, 24].forEach((x) => bx(1, 9, 1.2, steel, ix + x, 42.5, -117));
    sign('IMAX', 56, 13, ix, 47, -115.9, 0, '#0a2f7a', '#ffffff');
    bx(60.6, 0.5, 0.6, CY, ix, 54.7, -116);
    bx(60.6, 0.5, 0.6, CY, ix, 39.3, -116);
    [-1, 1].forEach((s) => bx(0.5, 15.6, 0.6, CY, ix + s * 30.1, 47, -116));
    [-1, 1].forEach((s) => {
      const px = ix + s * 38;
      bx(5, 50, 5, clad, px, 25, -108);
      [-1.5, 1.5].forEach((o) => bx(0.5, 46, 0.4, CY, px + o, 25, -105.4));
      cone(3.6, 5, cladM, px, 52.5, -108);
      sph(0.9, CY, px, 56, -108);
      GLOWP.push(px, 56, -108);
    });
    {
      const sl: InstSpec[] = [];
      [-1, 1].forEach((s) => {
        for (let z = -138; z <= -112; z += 4) sl.push({ x: ix + s * 33.15, y: 26, z, sx: 0.35, sy: 22, sz: 0.35 });
        for (let z = -176; z <= -146; z += 6) sl.push({ x: ix + s * 29.2, y: 21, z, sx: 0.35, sy: 38, sz: 0.35 });
      });
      inst(BOX, CY, sl, false);
    }
    [-1, 0, 1].forEach((s) => {
      const b = ns(
        new THREE.Mesh(
          new THREE.ConeGeometry(4, 90, 14, 1, true).rotateX(PI).translate(0, 45, 0),
          new THREE.MeshBasicMaterial({
            color: 0xbfe4ff,
            transparent: true,
            opacity: 0.1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        ),
      );
      b.position.set(ix + s * 20, 43, -120);
      b.rotation.set(-0.2, 0, -s * 0.3);
      root.add(b);
    });
    flat(80, 40, ix, 0.07, -84, loadInto(FM(0xb7aa9a, -3), 'plaza_stone', [10, 5], 0.15));
    {
      const c = cvs(128, 256);
      const x = c.getContext('2d')!;
      x.fillStyle = '#8a1426';
      x.fillRect(0, 0, 128, 256);
      x.fillStyle = 'rgba(0,0,0,.18)';
      for (let i = 0; i < 64; i++) x.fillRect(12 + (i % 8) * 13, Math.floor(i / 8) * 32 + 4, 6, 24);
      x.strokeStyle = '#d9b45a';
      x.lineWidth = 5;
      x.strokeRect(6, -4, 116, 264);
      x.lineWidth = 2;
      x.strokeRect(15, -4, 98, 264);
      x.fillStyle = 'rgba(217,180,90,.85)';
      for (let y = 0; y < 256; y += 64) {
        x.beginPath();
        x.moveTo(64, y + 8);
        x.lineTo(86, y + 32);
        x.lineTo(64, y + 56);
        x.lineTo(42, y + 32);
        x.closePath();
        x.fill();
        x.fillStyle = '#8a1426';
        x.beginPath();
        x.arc(64, y + 32, 6, 0, TAU);
        x.fill();
        x.fillStyle = 'rgba(217,180,90,.85)';
      }
      const ct2 = ct(c);
      ct2.wrapS = THREE.RepeatWrapping;
      ct2.wrapT = THREE.RepeatWrapping;
      ct2.repeat.set(1, 4);
      const cm = FM(0xffffff, -4);
      cm.map = cm.emissiveMap = ct2;
      cm.emissive.set(0xffffff);
      cm.emissiveIntensity = 0.3;
      cm.roughness = 0.8;
      flat(10, 34, ix, 0.09, -86, loadInto(cm, 'red_carpet', [1, 4], 0.3));
    }
    [0, 1].forEach((k) =>
      bx(
        34,
        0.3 - k * 0.15,
        2,
        loadInto(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), 'plaza_stone', [6, 1], 0.15),
        ix,
        (0.3 - k * 0.15) / 2,
        F + 15 + k * 2,
      ),
    );
    const PT: Array<[string, string]> = [
      ['SAKURA NIGHTS', '#7a1f4a'],
      ['LAST MATSURI', '#7a3a10'],
      ['DRAGON OF FUJI', '#10405a'],
      ['NINJA 3D', '#2a1a5a'],
    ];
    [-30, -16, 16, 30].forEach((x, i) => {
      bx(6, 8.4, 0.5, dark, ix + x, 4.2, F + 24);
      bx(6.3, 0.2, 0.6, CY, ix + x, 8.5, F + 24);
      const l = label(PT[i][0], 5.4, 7.6, PT[i][1], '#ffe9b8');
      l.position.set(ix + x, 4.2, F + 24.3);
      root.add(l);
      withTex('poster_' + (i + 1), (t) => {
        (l.material as THREE.MeshBasicMaterial).map = t;
        (l.material as THREE.MeshBasicMaterial).needsUpdate = true;
      });
    });
    [
      [-178, -86],
      [-102, -86],
      [-176, -70],
      [-104, -70],
    ].forEach((a) => addTreeFn(a[0], a[1], 1.3));
    (
      [
        [ix - 34, -92],
        [ix + 34, -92],
        [ix - 34, -72],
        [ix + 34, -72],
        [ix - 22, -66],
        [ix + 22, -66],
      ] as Array<[number, number]>
    ).forEach((a) => LAMPS.push(a));
    flat(36, 36, -82, 0.07, -114, FM(0x2a2833, -3));
    const ps: InstSpec[] = [];
    const pcb: InstSpec[] = [];
    const pcc: InstSpec[] = [];
    for (let i = 0; i <= 8; i++) {
      [-105, -124].forEach((z) => ps.push({ x: -96 + i * 3.5, y: 0.09, z, sx: 0.15, sy: 0.02, sz: 5.4 }));
    }
    for (let i = 0; i < 8; i++) {
      for (const z of [-105, -124]) {
        if (i > 0 && rr() < 0.65) {
          const c = PAL[(rr() * 6) | 0];
          const x = -94.3 + i * 3.5;
          pcb.push({ x, y: 0.75, z, sx: 2, sy: 0.8, sz: 4.2, c });
          pcc.push({ x, y: 1.4, z: z - 0.2, sx: 1.7, sy: 0.6, sz: 2.2 });
        }
      }
    }
    inst(BOX, M(0xf4efe6, 0.8), ps, false);
    inst(BOX, M(0xffffff, 0.4, 0.3), pcb);
    inst(BOX, M(0x9fb7c9, 0.2, 0.5), pcc);
    (
      [
        [-98, -100],
        [-66, -100],
        [-98, -128],
        [-66, -128],
      ] as Array<[number, number]>
    ).forEach((a) => LAMPS.push(a));
  }

  // ---------- Mela & Garba compounds ----------
  const stripeTex = (a: string, b: string) => {
    const c = cvs(64, 64);
    const x = c.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 ? a : b;
      x.fillRect(i * 8, 0, 8, 64);
    }
    const t = ct(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    return t;
  };

  function compound(o: {
    X0: number;
    X1: number;
    Z0: number;
    Z1: number;
    gateX: number;
    gap: number;
    wall: ReturnType<typeof TILED>;
    trim: THREE.Material;
    towerRoof: THREE.Material;
    orb: number;
    tent: THREE.CanvasTexture;
    tentImg: string;
    tentR: number;
    tentH: number;
    tentY: number;
    drumC: number;
    mastTop: number;
    tentZ: number;
  }) {
    const WH = 7;
    const CX2 = (o.X0 + o.X1) / 2;
    const CZ2 = (o.Z0 + o.Z1) / 2;
    const fw = (o.X1 - o.X0) / 2 - o.gap / 2;
    const L = CX2 - o.gap / 2 - fw / 2;
    const Rr = CX2 + o.gap / 2 + fw / 2;
    [L, Rr].forEach((x) => {
      bx(fw, WH, 1.2, o.wall, x, WH / 2, o.Z1);
      bx(fw + 0.4, 0.6, 1.8, REDL, x, WH + 0.3, o.Z1);
    });
    [o.X0, o.X1].forEach((x) => {
      bx(1.2, WH, o.Z1 - o.Z0, o.wall, x, WH / 2, CZ2);
      bx(1.8, 0.6, o.Z1 - o.Z0, REDL, x, WH + 0.3, CZ2);
    });
    bx(o.X1 - o.X0, WH, 1.2, o.wall, CX2, WH / 2, o.Z0);
    bx(o.X1 - o.X0, 0.6, 1.8, REDL, CX2, WH + 0.3, o.Z0);
    addB(CX2, CZ2, o.X1 - o.X0 + 2, o.Z1 - o.Z0 + 3, 9);
    [
      [o.X0, o.Z1],
      [o.X1, o.Z1],
      [o.X0, o.Z0],
      [o.X1, o.Z0],
    ].forEach((a) => {
      cyl(2.2, 11, REDL, a[0], 5.5, a[1]);
      cyl(2.6, 0.6, o.trim, a[0], 11.2, a[1]);
      cone(3.2, 3.4, o.towerRoof, a[0], 13, a[1]);
      sph(0.5, E(o.orb, 1.6), a[0], 15.2, a[1]);
      GLOWP.push(a[0], 15.2, a[1]);
    });
    const tx = CX2;
    const tz = o.tentZ;
    cyl(
      o.tentR - 0.6,
      6,
      loadInto(new THREE.MeshStandardMaterial({ color: o.drumC, roughness: 0.8 }), o.tentImg, [6, 1], 0.45),
      tx,
      8,
      tz,
    );
    const tm = new THREE.MeshStandardMaterial({ map: o.tent, roughness: 0.8 });
    cone(o.tentR, o.tentH, tm, tx, o.tentY, tz);
    loadInto(tm, o.tentImg, [3, 1], 0.35);
    cyl(0.35, 12, M(0xd9b45a, 0.35, 0.5), tx, o.mastTop - 6.4, tz);
    sph(1, E(o.orb, 1.8), tx, o.mastTop, tz);
    GLOWP.push(tx, o.mastTop, tz);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      sph(
        0.35,
        E([0xffd58a, 0xff9ec4, 0x9be7ff][i % 3], 1.6),
        tx + Math.cos(a) * (o.tentR + 0.2),
        11.2,
        tz + Math.sin(a) * (o.tentR + 0.2),
      );
    }
    lanternLine([o.X0, 8.6, o.Z1 + 0.8], [o.gateX - o.gap / 2 + 1, 9.6, o.Z1 + 0.8], 10, 1.2, 9);
    lanternLine([o.gateX + o.gap / 2 - 1, 9.6, o.Z1 + 0.8], [o.X1, 8.6, o.Z1 + 0.8], 10, 1.2, 9);
  }
  {
    const wall = TILED('mela_wall', 0xe9d8b8, 7);
    compound({
      X0: -75,
      X1: 75,
      Z0: -239.5,
      Z1: -119.5,
      gateX: 0,
      gap: 22,
      wall,
      trim: GOLD,
      towerRoof: DARKROOF,
      orb: 0xff9a3d,
      tent: stripeTex('#f5efe0', '#ff4d8d'),
      tentImg: 'mela_tent',
      tentR: 26,
      tentH: 11,
      tentY: 16.5,
      drumC: 0xb03060,
      mastTop: 34.4,
      tentZ: -179.5,
    });
    [-9, 9].forEach((s) => {
      cyl(0.9, 9, REDL, s, 4.5, -122);
      cyl(1.2, 0.6, GOLD, s, 0.3, -122);
      cyl(1.1, 0.5, GOLD, s, 9.2, -122);
      sph(0.8, E(0xff9a3d, 1.6), s, 10.2, -122);
      GLOWP.push(s, 10.2, -122);
    });
    bx(22, 1.3, 1.5, REDL, 0, 9.3, -122);
    bx(25, 0.5, 2, GOLD, 0, 10.2, -122);
    bx(18, 0.4, 1.2, M(0x1b1620, 0.5), 0, 10.7, -122);
    const d = M(0x5a2412, 0.7);
    mesh(BOX, [d, d, d, d, TM('mela_gate', 0x5a2412, 0.6), d], 0, 4.3, -122.6).scale.set(16.4, 8.6, 0.5);
    sign('🎪 MATSURI MELA 祭', 16, 3.4, 0, 12.6, -121.4, 0, '#4a0f2e', '#ffd98a');
    sign('WELCOME · ようこそ', 11, 1.5, 0, 8.2, -121.3, 0, '#2b1236', '#ffb4d0');
    lanternLine([-9, 9, -121], [9, 9, -121], 10, 1.4, 9);
    lanternLine([-9, 11, -121.2], [9, 11, -121.2], 10, 1.0, 9);
    toro(-14, -115, 1.1);
    toro(14, -115, 1.1);
    flat(150, 120, 0, 0.05, -179, loadInto(FM(0x7a6048, -2), 'gravel_path', [25, 20], 0.15));
  }
  {
    const wall = TILED('garba_wall', 0xe9d8b8, 7);
    const gt = M(0xd98a43, 0.6);
    const goldM = M(0xffd15b, 0.35, 0.4);
    compound({
      X0: 112,
      X1: 208,
      Z0: -200,
      Z1: -104,
      gateX: GX,
      gap: 16,
      wall,
      trim: GOLD,
      towerRoof: DARKROOF,
      orb: 0xffd447,
      tent: stripeTex('#ffd447', '#e72c72'),
      tentImg: 'garba_tent',
      tentR: 22,
      tentH: 10,
      tentY: 16,
      drumC: 0x6b1d5a,
      mastTop: 33.4,
      tentZ: GZ,
    });
    [0xff2e9a, 0x39d9ff, 0xffd447, 0x8c4dff, 0x44ffb1, 0xff573d].forEach((c, i) => {
      const a = (i * TAU) / 6;
      const b = ns(
        new THREE.Mesh(
          new THREE.ConeGeometry(4.5, 34, 18, 1, true).rotateX(PI).translate(0, 17, 0),
          new THREE.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: 0.12,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        ),
      );
      b.position.set(GX + Math.cos(a) * 30, 7, GZ + Math.sin(a) * 30);
      b.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
      root.add(b);
    });
    [-8, 8].forEach((s) => {
      cyl(1.1, 10, gt, GX + s, 5, -103);
      cyl(1.5, 0.6, goldM, GX + s, 0.3, -103);
      cyl(1.3, 0.5, goldM, GX + s, 10.2, -103);
      sph(0.9, E(0xff4d9b, 1.6), GX + s, 11.2, -103);
      GLOWP.push(GX + s, 11.2, -103);
    });
    bx(20, 1.4, 1.6, gt, GX, 10.3, -103);
    bx(24, 0.6, 2, goldM, GX, 11.3, -103);
    const d = M(0x5a2412, 0.7);
    mesh(BOX, [d, d, d, d, TM('garba_gate', 0x5a2412, 0.6), d], GX, 4.6, -103.4).scale.set(13.8, 9.2, 0.5);
    sign('GARBA GROUND', 17, 3.6, GX, 13.4, -102.1, 0, '#3a0f4a', '#ffd76a');
    sign('શુભ નવરાત્રી · SHUBH NAVRATRI', 13, 1.6, GX, 8.2, -102.4, 0, '#501b4b', '#ffe5a0');
    lanternLine([GX - 8, 9.6, -102.3], [GX + 8, 9.6, -102.3], 12, 1.3, 9);
    toro(GX - 13, -99, 1.1);
    toro(GX + 13, -99, 1.1);
    sign('✨ NAVRATRI GARBA MAHOTSAV ✨', 22, 2.8, GX, 24, GZ + 56, 0, '#30103f', '#ffd76a');
  }

  // ---------- Metro track, stations, escalators, 6-car train ----------
  const metro = {
    cars: [] as THREE.Group[],
    u: 0,
    dwell: 0,
    speed: 0,
    nxt: 1,
  };
  {
    const tunM = (k: string, rep: [number, number], ei = 0.55) =>
      loadInto(
        new THREE.MeshStandardMaterial({
          color: 0x5b6075,
          roughness: 0.8,
          emissive: 0x30364c,
          emissiveIntensity: 0.7,
          side: THREE.DoubleSide,
        }),
        k,
        rep,
        ei,
      );
    const TUNC = tunM('tunnel_concrete', [2, 1]);
    const TUNW = tunM('tunnel_wall', [1, 2]);
    const UGC = tunM('ug_ceiling', [6, 1]);
    const UGW = tunM('ug_wall', [1, 2]);
    const UGCOL = TM('ug_column', 0xe6e6ee, 0.5, [1, 2], 0.5);
    const UGS = ST.find((s) => s.ug);
    const N = Math.round(TKLEN / 2.6);
    const dk: InstSpec[] = [];
    const rl: InstSpec[] = [];
    const pil: InstSpec[] = [];
    const cap: InstSpec[] = [];
    const sl: InstSpec[] = [];
    const pc: number[] = [];
    const tcl: InstSpec[] = [];
    const twl: InstSpec[] = [];
    const tclW: InstSpec[] = [];
    const twlW: InstSpec[] = [];
    const tlt: InstSpec[] = [];

    for (let i = 0; i < N; i++) {
      const u = i / N;
      const p = TK.getPointAt(u);
      const tn = TK.getTangentAt(u);
      const hl = Math.hypot(tn.x, tn.z) || 1;
      const ry = Math.atan2(tn.x, tn.z);
      const rx = -Math.asin(clamp(tn.y, -1, 1));
      const len = (TKLEN / N) * 1.12;
      const nx = tn.z / hl;
      const nz = -tn.x / hl;
      if (p.y > -0.6) dk.push({ x: p.x, y: p.y - 0.4, z: p.z, ry, rx, sx: 4.2, sy: 0.8, sz: len });
      [-1, 1].forEach((s) =>
        rl.push({ x: p.x + nx * s, y: p.y + 0.08, z: p.z + nz * s, ry, rx, sx: 0.12, sy: 0.14, sz: len }),
      );
      if (i % 2 === 0) sl.push({ x: p.x, y: p.y - 0.05, z: p.z, ry, rx, sx: 3.6, sy: 0.06, sz: 0.3 });
      if ((p.y > 3 || (p.x > 100 && p.y > 1.2)) && i % 5 === 0) {
        pil.push({ x: p.x, y: (p.y - 0.8) / 2, z: p.z, sx: 0.8, sy: p.y - 0.8, sz: 0.8 });
        cap.push({ x: p.x, y: p.y - 0.9, z: p.z, ry, sx: 6, sy: 0.6, sz: 1.4 });
        addC(p.x, p.z, 1.1);
      }
      if (p.y > 3 && i % 8 === 0) {
        [-1, 1].forEach((s) => pc.push(p.x + nx * s * 2.3, p.y + 0.35, p.z + nz * s * 2.3));
      }
      if (p.y < 2.6 && p.x < 0) {
        const wide = Boolean(UGS && Math.hypot(p.x - UGS.x, p.z - UGS.z) < 38);
        const hw = wide ? 8.4 : 2.7;
        (wide ? tclW : tcl).push({ x: p.x, y: p.y + 4.75, z: p.z, ry, rx, sx: hw * 2 + 0.8, sy: 0.35, sz: len });
        [-1, 1].forEach((s) => {
          if (wide && s === 1 && Math.abs(p.z + 160) < 3.4) return;
          (wide ? twlW : twl).push({
            x: p.x + nx * s * hw,
            y: p.y + 2.0,
            z: p.z + nz * s * hw,
            ry,
            rx,
            sx: 0.3,
            sy: 5.6,
            sz: len,
          });
        });
        if (i % 3 === 0) tlt.push({ x: p.x, y: p.y + 4.5, z: p.z, ry, rx, sx: wide ? 5 : 0.6, sy: 0.08, sz: 0.9 });
        if (p.y > -0.8) {
          if (Math.abs(tn.x) > Math.abs(tn.z)) addB(p.x, p.z, len * 1.1, hw * 2 + 0.6, 6);
          else addB(p.x, p.z, hw * 2 + 0.6, len * 1.1, 6);
        }
      }
    }
    inst(BOX, VIADM, dk);
    inst(BOX, M(0xcfd3dc, 0.3, 0.7), rl, false);
    inst(CYL, VIADM, pil);
    inst(BOX, VIADM, cap);
    inst(BOX, M(0x4a3a30, 0.9), sl, false);
    inst(BOX, TUNC, tcl, false);
    inst(BOX, TUNW, twl, false);
    inst(BOX, UGC, tclW, false);
    inst(BOX, UGW, twlW, false);
    inst(BOX, E(0xfff0cf, 1.6), tlt, false);
    gp(pc, 1.1, 0xffe9b8);

    // escalators
    const escCan = (() => {
      const c = cvs(64, 64);
      const x = c.getContext('2d')!;
      x.fillStyle = '#4a505c';
      x.fillRect(0, 0, 64, 64);
      x.fillStyle = '#aeb6c4';
      for (let i = 10; i < 62; i += 7) x.fillRect(0, i, 64, 3);
      x.fillStyle = '#2a2d36';
      for (let i = 13; i < 62; i += 7) x.fillRect(0, i, 64, 1);
      x.fillStyle = '#ffd23f';
      x.fillRect(0, 0, 64, 6);
      return c;
    })();
    const escSide = TM('concrete_viaduct', 0x8a93a3, 0.15, [4, 1], 0.5);
    const escCapM = M(0x555a66, 0.5, 0.4);
    const escSteel = M(0xcfd8dc, 0.3, 0.6);
    const escDark = M(0x2a2d36, 0.6, 0.4);
    const escGlass = new THREE.MeshStandardMaterial({
      color: 0x9be7ff,
      transparent: true,
      opacity: 0.3,
      roughness: 0.1,
      metalness: 0.5,
      emissive: 0x2a6a8a,
      emissiveIntensity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const mkStairs = (s: SakuraStationInfo) => {
      if (!s.st || s.e === undefined || s.sd === undefined) return;
      const { run, n, H, lo, hi } = s.st;
      const e = s.e;
      const L = n * run;
      const w = hi - lo;
      const c = (lo + hi) / 2;
      const X = s.ax === 'x';
      const b = 0.3;
      const Hr = H - b;
      const Ls = Math.hypot(L, Hr);
      const ang = Math.atan2(Hr, L);
      const mid = 31 + L / 2;
      const bx0 = X ? s.x + e * mid : s.x + c;
      const bz0 = X ? s.z + c : s.z - e * mid;
      const dX = X ? -e : 0;
      const dZ = X ? 0 : e;
      const yawE = Math.atan2(dX, dZ);
      const g = new THREE.Group();
      g.rotation.order = 'YXZ';
      g.position.set(bx0, (b + H) / 2, bz0);
      g.rotation.set(-ang, yawE, 0);
      root.add(g);
      const et = ct(escCan);
      et.wrapS = THREE.RepeatWrapping;
      et.wrapT = THREE.RepeatWrapping;
      et.repeat.set(1, Math.max(4, Math.round(Ls / 0.45)));
      ESCT.push(et);
      const top = new THREE.MeshStandardMaterial({
        map: et,
        emissiveMap: et,
        emissive: 0xffffff,
        emissiveIntensity: 0.3,
        roughness: 0.5,
        metalness: 0.3,
      });
      const body = mesh(BOX, [escSide, escSide, top, escDark, escCapM, escCapM], 0, -0.25, 0, g);
      body.scale.set(w, 0.5, Ls);
      bx(w - 0.3, 0.9, Ls, escDark, 0, -0.95, 0, g);
      [-1, 1].forEach((sd) => {
        const lx = sd * (w / 2 - 0.06);
        bx(0.14, 0.4, Ls, escDark, lx, 0.15, 0, g);
        ns(bx(0.1, 1.0, Ls, escGlass, lx, 0.72, 0, g));
        bx(0.2, 0.12, Ls, E(0x7ad4ff, 0.9), lx, 1.28, 0, g);
        for (let k = 0; k <= 4; k++) {
          const zz = -Ls / 2 + 0.3 + (k * (Ls - 0.6)) / 4;
          bx(0.1, 3.3, 0.1, escSteel, lx, 1.6, zz, g);
        }
        bx(0.1, 0.1, Ls, E(0x58d0ff, 1.4), sd * (w / 2 - 0.02), 3.3, 0, g);
      });
      ns(bx(w + 0.5, 0.1, Ls, escGlass, 0, 3.3, 0, g));
      bx(0.4, 0.05, Ls * 0.9, E(0xfff0cf, 1.6), 0, 3.22, 0, g);
      for (let k = 0; k < 3; k++) {
        bx(w + 0.3, 0.18, 0.5, escCapM, 0, 3.3, -Ls / 2 + 0.3 + (k * (Ls - 0.6)) / 2, g);
      }
      {
        const sa = Math.sin(ang);
        const ca = Math.cos(ang);
        const LEN = 7.5;
        const back = 3.3 * sa;
        const h0 = H + 3.3 * ca;
        const zl = LEN + back;
        const zc = (LEN - back) / 2;
        const tpx = X ? s.x + e * 31 : s.x + c;
        const tpz = X ? s.z + c : s.z - e * 31;
        const lg = new THREE.Group();
        lg.position.set(tpx, 0, tpz);
        lg.rotation.y = yawE;
        root.add(lg);
        const ol = s.sd * e;
        ns(bx(w + 0.5, 0.1, zl, escGlass, 0, h0, zc, lg));
        bx(0.4, 0.05, zl * 0.9, E(0xfff0cf, 1.6), 0, h0 - 0.08, zc, lg);
        [-1, 1].forEach((sd) => bx(0.1, 0.1, zl, E(0x58d0ff, 1.4), sd * (w / 2 - 0.02), h0, zc, lg));
        [0, LEN * 0.5, LEN].forEach((zz) => bx(w + 0.3, 0.18, 0.3, escCapM, 0, h0, zz, lg));
        bx(w + 0.3, 0.18, 0.5, escCapM, 0, h0, -back * 0.5, lg);
        const ph = h0 - H;
        [-1, 1].forEach((sd) =>
          [0.35, LEN * 0.5, LEN - 0.35].forEach((zz) =>
            bx(0.1, ph, 0.1, escSteel, sd * (w / 2 - 0.06), H + ph / 2, zz, lg),
          ),
        );
        const lx = ol * (w / 2 - 0.06);
        ns(bx(0.1, 1.0, LEN, escGlass, lx, H + 0.55, LEN / 2, lg));
        bx(0.2, 0.12, LEN, E(0x7ad4ff, 0.9), lx, H + 1.1, LEN / 2, lg);
        bx(w - 0.2, 0.04, 0.35, E(0xffd23f, 1), 0, H + 0.03, 0.2, lg);
      }
      [0.35, 0.62, 0.88].forEach((t) => {
        const hh = b + Hr * t - 1.4;
        if (hh < 1) return;
        const dd = 31 + L * (1 - t);
        const px = X ? s.x + e * dd : s.x + c;
        const pz = X ? s.z + c : s.z - e * dd;
        cyl(0.22, hh, VIADM, px, hh / 2, pz);
        bx(w - 0.2, 0.25, 0.8, escDark, px, hh, pz).rotation.y = X ? PI / 2 : 0;
      });
      GLOWP.push(bx0, (b + H) / 2 + 2, bz0);
      const fd = 31 + L + 2.6;
      const fpx = X ? s.x + e * fd : s.x + c;
      const fpz = X ? s.z + c : s.z - e * fd;
      flat(X ? 5 : w + 2, X ? w + 2 : 5, fpx, 0.08, fpz, loadInto(FM(0xb7aa9a, -3), 'plaza_stone', [1, 1], 0.15));
      const outer = s.sd > 0 ? hi + 0.9 : lo - 0.9;
      const sd2 = 31 + L + 0.6;
      const fx = X ? s.x + e * sd2 : s.x + outer;
      const fz = X ? s.z + outer : s.z - e * sd2;
      cyl(0.08, 3, M(0x3a3440, 0.5, 0.5), fx, 1.5, fz);
      addC(fx, fz, 0.3);
      sign(
        '↑ ESCALATOR · ' + s.n,
        7,
        1.1,
        fx,
        3.3,
        fz,
        X ? (e > 0 ? PI / 2 : -PI / 2) : e > 0 ? PI : 0,
        s.bg || '#0c3a3a',
        s.fg || '#bfffee',
      );
      GLOWP.push(fx, 3.3, fz);
    };

    // Sakura main station
    const sg = new THREE.Group();
    sg.position.set(0, Y, 62);
    root.add(sg);
    const rail2 = M(0xcfd8dc, 0.3, 0.6);
    [-1, 1].forEach((s) => {
      bx(62, 0.9, 3.8, PLATM, 0, 0.05, s * 4.3, sg);
      bx(62, 0.08, 0.25, E(0xffd23f, 1), 0, 0.52, s * 2.55, sg);
      (s < 0 ? [[-31, 23.5], [29.5, 31]] : [[-31, 31]]).forEach(([a, b]) => {
        bx(b - a, 0.08, 0.08, rail2, (a + b) / 2, 1.55, s * 6.1, sg);
        bx(b - a, 0.08, 0.08, rail2, (a + b) / 2, 1.05, s * 6.1, sg);
      });
      for (let i = -14; i <= 14; i++) {
        if (!(s < 0 && i * 2.1 > 23.5 && i * 2.1 < 29.5)) {
          bx(0.07, 1.4, 0.07, rail2, i * 2.1, 1.15, s * 6.1, sg);
        }
      }
    });
    bx(64, 0.4, 15.6, ROOFT, 0, 7.6, 0, sg);
    bx(64.4, 0.15, 16, ROOFT, 0, 7.85, 0, sg);
    for (let i = -3; i <= 3; i++) {
      [-1, 1].forEach((s) => {
        cyl(0.3, 7, M(0xe6e6ee, 0.5), i * 9, 4, s * 6.6, sg);
        const bd = label('桜駅 ' + (i + 4), 1.8, 0.9, '#10304a', '#9be7ff');
        bd.position.set(i * 9, 5.2, s * 6.95);
        bd.rotation.y = s > 0 ? 0 : PI;
        sg.add(bd);
      });
    }
    for (let i = -6; i <= 6; i++) bx(0.4, 0.08, 12, E(0xfff0cf, 1.6), i * 4.6, 7.3, 0, sg);
    [-1, 1].forEach((s) => {
      const l = label('桜駅  SAKURA STATION', 10, 2, '#0c3a3a', '#bfffee');
      l.position.set(0, 6.3, s * 7.85);
      l.rotation.y = s > 0 ? 0 : PI;
      sg.add(l);
    });
    [-20, -8, 8, 20].forEach((x) =>
      [-1, 1].forEach((s) => {
        bx(2.4, 0.15, 0.8, WOODM, x, 1, s * 4.6, sg);
        bx(2.4, 0.6, 0.12, WOODM, x, 1.35, s * 4.9, sg);
      }),
    );

    const ex = 26.5;
    const ang = -Math.atan((Y + 0.5) / 12.0);
    const ESC = { cy: 5.95, cz: 50.11, L: 16.6 };
    {
      const c = cvs(128, 64);
      const x = c.getContext('2d')!;
      x.fillStyle = '#6a707c';
      x.fillRect(0, 0, 128, 64);
      x.fillStyle = '#2a2d36';
      x.fillRect(0, 0, 128, 10);
      x.fillStyle = '#9ba2b0';
      for (let i = 0; i < 128; i += 8) x.fillRect(i, 12, 4, 50);
      x.fillStyle = '#ffd23f';
      x.fillRect(0, 60, 128, 4);
      const et = ct(c);
      et.wrapS = THREE.RepeatWrapping;
      et.wrapT = THREE.RepeatWrapping;
      et.repeat.set(1, 14);
      ESCT.push(et);
      const top = loadInto(
        new THREE.MeshStandardMaterial({
          map: et,
          emissiveMap: et,
          emissive: 0xffffff,
          emissiveIntensity: 0.3,
          roughness: 0.5,
          metalness: 0.3,
        }),
        'escalator_steps',
        [1, 14],
        0.3,
        (tt) => ESCT.push(tt),
      );
      const side = TM('concrete_viaduct', 0x8a93a3, 0.15, [4, 1], 0.5);
      const cap = M(0x555a66, 0.5, 0.4);
      const es = mesh(BOX, [side, side, top, side, cap, cap], ex, ESC.cy, ESC.cz);
      es.scale.set(3.4, 0.5, ESC.L);
      es.rotation.x = ang;
    }
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const zz = 44.4 + 11 * t;
      bx(3.2, 0.06, 0.2, E(0xffd23f, 0.7), ex, zz - 43.8 + 0.3, zz).rotation.x = ang;
    }
    [-1.6, 1.6].forEach((s2) => {
      bx(0.1, 0.9, ESC.L, E(0x7ad4ff, 0.8), ex + s2, ESC.cy + 0.8, ESC.cz).rotation.x = ang;
    });
    flat(22, 18, 20.5, 0.05, 47.25, loadInto(FM(0xb7aa9a, -3), 'plaza_stone', [4, 3], 0.15));
    {
      const wall = TM('concrete_viaduct', 0x7d95a6, 0.2, [2, 1], 0.6);
      const face = loadInto(TM('concrete_viaduct', 0x7d95a6, 0.25, [2, 1], 0.6), 'metro_hall', [1, 1], 0.6);
      mesh(BOX, [face, face, ROOFH, wall, wall, wall], 18, 2.5, 47).scale.set(7, 5, 14);
      bx(3.4, 0.25, 5.6, ROOFH, 23.2, 3.9, 47);
      bx(3.4, 3.9, 0.25, wall, 23.2, 1.95, 44.2);
      bx(3.4, 3.9, 0.25, wall, 23.2, 1.95, 49.8);
      const gl = new THREE.MeshStandardMaterial({
        color: 0x9be7ff,
        transparent: true,
        opacity: 0.28,
        roughness: 0.1,
        metalness: 0.5,
        emissive: 0x2a6a8a,
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const up = [0, Math.cos(ang), Math.sin(ang)];
      const dir = [0, Math.sin(-ang), Math.cos(-ang)];
      const part = (len: number, along: number, side: number, h: number) => {
        const o = bx(
          0.12,
          h,
          len,
          gl,
          ex + side * 1.9,
          ESC.cy + (up[1] * h) / 2 + dir[1] * along,
          ESC.cz + (up[2] * h) / 2 + dir[2] * along,
        );
        o.rotation.x = ang;
        ns(o);
      };
      part(ESC.L, 0, 1, 3);
      part(ESC.L / 2, ESC.L / 4, -1, 3);
      const gr = bx(4.2, 0.2, ESC.L, ROOFH, ex, ESC.cy + up[1] * 3.1, ESC.cz + up[2] * 3.1);
      gr.rotation.x = ang;
      bx(4.2, 0.2, 4.6, ROOFH, ex, 14.05, 56.1);
      [-1, 1].forEach((sd) => ns(bx(0.12, 2.1, 4.6, gl, ex + sd * 1.9, 13.0, 56.1)));
    }
    bx(8.4, 0.5, 15, ROOFH, 17.2, 5.25, 47);
    addB(18, 47, 7.5, 14.5, 6);
    bx(5.4, 0.2, 3.4, ROOFH, ex, 3.5, 43.6);
    [-1, 1].forEach((s2) => cyl(0.1, 3.5, M(0xcfd8dc, 0.3, 0.6), ex + s2 * 2.5, 1.75, 42.2));

    // other stations
    const mkStation = (o: SakuraStationInfo) => {
      const g = new THREE.Group();
      g.position.set(o.x, o.y, o.z);
      g.rotation.y = o.ax === 'z' ? PI / 2 : 0;
      root.add(g);
      const r2 = M(0xcfd8dc, 0.3, 0.6);
      const PL = 62;
      [-1, 1].forEach((s) => {
        bx(PL, 0.9, 3.8, PLATM, 0, 0.05, s * 4.3, g);
        bx(PL, 0.08, 0.25, E(0xffd23f, 1), 0, 0.52, s * 2.55, g);
        if (!o.ug) bx(PL, 0.08, 0.08, r2, 0, 1.3, s * 6.1, g);
        if (!o.ug && o.y > 3) {
          for (let i = -2; i <= 2; i++) cyl(0.45, o.y - 0.4, VIADM, i * 14, -(o.y + 0.4) / 2, s * 4.3, g);
        }
      });
      [-20, -8, 8, 20].forEach((x) =>
        [-1, 1].forEach((s) => {
          bx(2.4, 0.15, 0.8, WOODM, x, 1, s * 4.6, g);
          bx(2.4, 0.6, 0.12, WOODM, x, 1.35, s * 4.9, g);
        }),
      );
      if (!o.ug) {
        bx(64, 0.4, 15.6, ROOFT, 0, 7.6, 0, g);
        bx(64.4, 0.15, 16, ROOFT, 0, 7.85, 0, g);
        for (let i = -3; i <= 3; i++) [-1, 1].forEach((s) => cyl(0.3, 7, M(0xe6e6ee, 0.5), i * 9, 4, s * 6.6, g));
        for (let i = -6; i <= 6; i++) bx(0.4, 0.08, 12, E(0xfff0cf, 1.6), i * 4.6, 7.3, 0, g);
        [-1, 1].forEach((s) => {
          const l = label(o.n, 10, 2, o.bg || '#0c3a3a', o.fg || '#bfffee');
          l.position.set(0, 6.3, s * 7.85);
          l.rotation.y = s > 0 ? 0 : PI;
          g.add(l);
        });
      } else {
        bx(PL + 2, 0.3, 17.2, TM('ug_floor', 0x2a2d3a, 0.5, [16, 4], 0.7), 0, -0.5, 0, g);
        for (let i = -3; i <= 3; i++) [-1, 1].forEach((s) => cyl(0.32, 5.2, UGCOL, i * 9, 2.1, s * 7.2, g));
        for (let i = -6; i <= 6; i++) [-1, 1].forEach((s) => bx(0.5, 0.08, 1.2, E(0xfff0cf, 1.8), i * 4.6, 4.45, s * 4.3, g));
        [-24, -14, 14, 24].forEach((k) =>
          [-1, 1].forEach((s) => {
            const l = label(o.n, 7, 1.4, o.bg || '#2a0a3a', o.fg || '#ff9ec4');
            l.position.set(k, 2.8, s * 8.2);
            l.rotation.y = s > 0 ? PI : 0;
            g.add(l);
          }),
        );
        [-1, 1].forEach((e) => [-1, 1].forEach((s) => bx(0.3, 5.6, 6.2, UGW, e * 38, 2.05, s * 5.75, g)));
      }
      GLOWP.push(o.x, o.y + 3, o.z);
    };

    const mkHall = (s: SakuraStationInfo) => {
      if (!s.hall) return;
      const [hx, hz, yaw, w, d] = s.hall;
      const wallH = TM('concrete_viaduct', 0x7d95a6, 0.2, [2, 1], 0.6);
      bx(w, 4.6, d, wallH, hx, 2.3, hz).rotation.y = yaw;
      bx(w + 0.8, 0.4, d + 0.8, ROOFH, hx, 4.8, hz).rotation.y = yaw;
      const f = rot(0, d / 2 + 0.08, yaw);
      sign(s.n, w - 1, 1.3, hx + f[0], 3.3, hz + f[1], yaw, s.bg || '#0c3a3a', s.fg || '#bfffee');
      const sw = Math.abs(Math.sin(yaw)) > 0.5;
      addB(hx, hz, (sw ? d : w) + 1, (sw ? w : d) + 1, 6);
      GLOWP.push(hx + f[0], 2.2, hz + f[1]);
    };
    ST.forEach((s) => {
      if (!s.skip) mkStation(s);
      mkHall(s);
      if (s.st) mkStairs(s);
    });
    sign('↓ 渋谷 SHIBUYA · UNDERGROUND', 9, 1.6, -214.8, 8.7, -201.2, PI / 2, '#2a0a3a', '#ff9ec4');
    sign('↑ 桜駅 SAKURA LINE', 9, 1.6, -280, 8.8, -78.6, 0, '#10304a', '#9be7ff');

    // Shibuya underground stair corridor
    {
      const NS = UGSTAIR.n;
      const dxs = (UGSTAIR.x1 - UGSTAIR.x0) / NS;
      const zc = (UGSTAIR.z0 + UGSTAIR.z1) / 2;
      const wd = UGSTAIR.z1 - UGSTAIR.z0;
      const xm = (UGSTAIR.x0 + UGSTAIR.x1) / 2;
      const xl = UGSTAIR.x1 - UGSTAIR.x0;
      for (let i = 1; i <= NS; i++) {
        const yt = UGSTAIR.yb * (1 - i / NS);
        ns(bx(dxs, yt + 7.2, wd, STONEM, UGSTAIR.x0 + (i - 0.5) * dxs, (yt - 7.2) / 2, zc));
      }
      [UGHOLE.z0 + 0.25, UGHOLE.z1 - 0.25].forEach((z) => {
        bx(xl, 7.4, 0.5, STONEM, xm, -3.5, z);
        bx(xl, 0.07, 0.07, GOLD, xm, 1.15, z);
        addB(xm, z, xl, 0.5, 1.2);
      });
      [UGHOLE.z0 + 0.25, UGHOLE.z1 - 0.25].forEach((z) =>
        [UGSTAIR.x0 + 2.5, UGSTAIR.x1].forEach((x) => cyl(0.06, 1.2, GOLD, x, 0.6, z)),
      );
      addB(UGHOLE.x0 - 0.4, zc, 0.8, 4.4, 2);
      const pv = (w: number, d: number, x: number, z: number) =>
        flat(w, d, x, 0.07, z, loadInto(FM(0xb7aa9a, -3), 'plaza_stone', [Math.max(1, w / 6), Math.max(1, d / 6)], 0.15));
      pv(29, 10, -260.5, -167);
      pv(29, 10, -260.5, -153);
      pv(4, 4, -273, -160);
      pv(14.5, 4, -253.25, -160);
      [-162.9, -157.1].forEach((z) => cyl(0.28, 4.4, REDL, -259.6, 2.2, z));
      bx(0.5, 0.5, 6.8, REDL, -259.6, 4.5, -160);
      sign('渋谷駅 SHIBUYA STATION ↓', 6, 1.2, -259.3, 4.5, -160, PI / 2, '#2a0a3a', '#ff9ec4');
      sign('渋谷駅 SHIBUYA STATION ↓', 6, 1.2, -259.9, 4.5, -160, -PI / 2, '#2a0a3a', '#ff9ec4');
      toro(-250, -167, 1);
      toro(-250, -153, 1);
      LAMPS.push([-250, -172], [-250, -148], [-268, -172], [-268, -148]);
      ns(
        mesh(
          new THREE.CylinderGeometry(1.8, 1.8, 18, 16, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xff9ec4,
            transparent: true,
            opacity: 0.14,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
          -259.6,
          9,
          -160,
        ),
      );
      GLOWP.push(-259.6, 5, -160);
    }

    // 6-car Metro train
    const mkCar = (head: boolean, tail: boolean) => {
      const g = new THREE.Group();
      const W = 3;
      const Ln = 11.6;
      const o = 0.3;
      const grey = M(0xcfd3dc, 0.5, 0.4);
      g.rotation.order = 'YXZ';
      bx(W - 0.5, 0.7, Ln - 1, M(0x22252e, 0.6), 0, o + 0.35, 0, g);
      const cs = TM('metro_car_side', 0xe9eef5, 0.6);
      const cb = M(0xe9eef5, 0.35, 0.3);
      const cf = head ? TM('metro_car_front', 0xe9eef5, 0.55, [1, 1], 0.5) : cb;
      const ck = tail ? TM('metro_car_back', 0xe9eef5, 0.55, [1, 1], 0.5) : cb;
      const outer = mesh(BOX, [cs, cs, cb, cb, cf, ck], 0, o + 2.25, 0, g);
      outer.scale.set(W, 3.1, Ln);
      bx(2, 0.4, 4, grey, 0, o + 4.05, -2.6, g);
      bx(2, 0.4, 3, grey, 0, o + 4.05, 2.4, g);

      const ig = new THREE.Group();
      ig.visible = false;
      g.add(ig);
      const IM = (c: number, ei = 0.55) =>
        cache(
          `im|${c}|${ei}`,
          () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: ei, roughness: 0.7 }),
        );
      const ib = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
        ns(bx(w, h, d, m, x, y, z, ig));
      const ic = (r: number, h: number, m: THREE.Material, x: number, y: number, z: number) =>
        ns(cyl(r, h, m, x, y, z, ig));
      const TI = (k: string, c: number, ei: number, rep: [number, number]) =>
        cache(`ti|${k}|${rep[0]}|${rep[1]}`, () => TM(k, c, ei, rep, 0.7));
      const wallC = TI('metro_int_wall', 0xdfe5ee, 0.5, [4, 1]);
      const endC = TI('metro_int_wall', 0xdfe5ee, 0.5, [1, 1]);
      const ceilC = TI('metro_int_ceiling', 0xdfe5ee, 0.5, [1, 4]);
      const floorC = TI('metro_int_floor', 0x4a4f60, 0.45, [1, 4]);
      const seatC = TI('metro_int_seat', 0x1f6fd1, 0.65, [1, 5]);
      const backC = TI('metro_int_seat', 0x1f6fd1, 0.65, [5, 1]);
      const doorC = TI('metro_int_door', 0x9be7ff, 0.5, [1, 1]);
      const baseC = IM(0x2a3045, 0.4);
      const steel = IM(0xcfd8dc, 0.5);
      const strapC = IM(0xffd23f, 0.7);
      ib(2.9, 0.1, 11.4, floorC, 0, 1.0, 0);
      ib(2.9, 0.1, 11.4, ceilC, 0, 4.05, 0);
      ib(0.35, 0.05, 10.4, E(0xfff0cf, 1.8), 0, 3.97, 0);
      [-1, 1].forEach((s) => {
        ib(0.1, 0.95, 11.4, wallC, s * 1.45, 1.5, 0);
        ib(0.1, 0.7, 11.4, wallC, s * 1.45, 3.7, 0);
        [-5.7, -2.85, 0, 2.85, 5.7].forEach((z) => ib(0.12, 1.4, 0.3, wallC, s * 1.45, 2.65, z));
        ib(0.75, 0.4, 10.2, baseC, s * 1.0, 1.25, 0);
        ib(0.75, 0.14, 10.2, seatC, s * 1.0, 1.52, 0);
        ib(0.1, 0.55, 10.2, backC, s * 1.35, 1.9, 0);
        [-3.8, -1.9, 0, 1.9, 3.8].forEach((sz) => {
          ib(0.7, 0.04, 1.6, IM(0x3578e5, 0.5), s * 1.0, 1.58, sz);
          ib(0.08, 0.45, 1.6, IM(0x2865cc, 0.5), s * 1.33, 1.9, sz);
        });
        [-4.75, -2.85, -0.95, 0.95, 2.85, 4.75].forEach((dz) => {
          ib(0.72, 0.24, 0.06, steel, s * 1.0, 1.66, dz);
        });
        for (let z = -4.2; z <= 4.2; z += 1.4) ib(0.05, 0.35, 0.05, strapC, s * 0.6, 3.75, z);
      });
      [-1, 1].forEach((s) => {
        ib(2.9, 3, 0.15, endC, 0, 2.55, s * 5.7);
        ib(1.2, 2, 0.05, doorC, 0, 2.4, s * 5.6);
      });
      ib(0.05, 0.05, 10.4, steel, 0, 3.55, 0);
      [-3.5, 0, 3.5].forEach((z) => ic(0.04, 2.5, steel, 0, 2.3, z));
      g.userData.outer = outer;
      g.userData.inner = ig;
      root.add(g);
      return g;
    };
    for (let i = 0; i < 6; i++) metro.cars.push(mkCar(i === 0, i === 5));
    metro.u = STOPS[0].u;
    metro.nxt = 1 % STOPS.length;
    metro.dwell = 5;
    metro.speed = 0;
  }

  const TRAIN_CAR_SPACING = 11.6;
  const updateMetro = (dt: number) => {
    if (metro.dwell > 0) {
      metro.dwell = Math.max(0, metro.dwell - dt);
      metro.speed = 0;
    } else {
      const target = STOPS[metro.nxt];
      let distance = ((target.u - metro.u + 1) % 1) * TKLEN;
      const targetSpeed = Math.min(20, Math.sqrt(2 * 4.5 * distance));
      metro.speed += clamp(targetSpeed - metro.speed, -4.5 * dt, 2.5 * dt);
      const travel = Math.min(distance, metro.speed * dt);
      metro.u = (metro.u + travel / TKLEN) % 1;
      distance -= travel;
      if (distance < 0.35 || (metro.speed < 0.25 && distance < 1.2)) {
        metro.u = target.u;
        metro.speed = 0;
        metro.dwell = 12;
        metro.nxt = (metro.nxt + 1) % STOPS.length;
      }
    }
    metro.cars.forEach((car, i) => {
      const u = (metro.u - (i * TRAIN_CAR_SPACING) / TKLEN + 1) % 1;
      const p = TK.getPointAt(u);
      const tangent = TK.getTangentAt(u);
      car.position.set(p.x, p.y - 0.5, p.z);
      car.rotation.set(-Math.asin(clamp(tangent.y, -1, 1)), Math.atan2(tangent.x, tangent.z), 0);
    });
  };
  updateMetro(0);

  // ---------- road vehicles + tram ----------
  const autos: Array<{
    g: THREE.Group;
    l: { ax: 'x'; f: number; a: number; b: number; sp: number };
    p: number;
  }> = [];
  const LANES: Array<{ ax: 'x'; f: number; a: number; b: number; sp: number }> = [
    { ax: 'x', f: 24, a: -165, b: 165, sp: 9.5 },
    { ax: 'x', f: 16, a: 165, b: -165, sp: 8.5 },
    { ax: 'x', f: -68, a: -135, b: 155, sp: 8 },
    { ax: 'x', f: -72, a: 155, b: -135, sp: 9 },
    { ax: 'x', f: -187, a: -390, b: -232, sp: 8 },
    { ax: 'x', f: -193, a: -232, b: -390, sp: 8 },
  ];
  let n0 = 0;
  LANES.forEach((l) => {
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const c = [0xd7263d, 0xf5f5f0, 0x1f6fd1, 0xffd23f, 0x2d3a4a, 0x3bceac, 0xff7a3d][n0 % 7];
      bx(2, 0.8, 4.4, M(c, 0.35, 0.4), 0, 0.75, 0, g);
      bx(1.7, 0.7, 2.3, M(0x9fb7c9, 0.2, 0.5), 0, 1.45, -0.2, g);
      [-1, 1].forEach((sx) => [-1.4, 1.4].forEach((z) => bx(0.25, 0.6, 0.7, M(0x111111, 0.8), sx, 0.3, z, g)));
      [-0.7, 0.7].forEach((x) => {
        bx(0.35, 0.2, 0.1, E(0xfff0c0, 2.5), x, 0.85, 2.22, g);
        bx(0.35, 0.2, 0.1, E(0xff2020, 1.8), x, 0.85, -2.22, g);
      });
      root.add(g);
      autos.push({ g, l, p: i / 3 + (n0 % 2) * 0.17 });
      n0++;
    }
  });

  const TRAM = new THREE.Group();
  root.add(TRAM);
  let tramX = 0;
  let tramDirection = 1;
  TRAM.position.set(tramX, 0, 20);
  TRAM.rotation.y = PI / 2;
  {
    const ts = TM('tram_side', 0xd7263d, 0.55);
    const tf = TM('tram_front', 0xd7263d, 0.55);
    const tb = M(0xd7263d, 0.4, 0.2);
    mesh(BOX, [ts, ts, tb, tb, tf, tf], 0, 2.2, 0, TRAM).scale.set(3.2, 3, 13);
    bx(2.8, 0.35, 11, M(0xb01d30, 0.5), 0, 3.85, 0, TRAM);
    const pm = M(0x2a2a30, 0.5, 0.5);
    bx(1.2, 0.12, 1.5, pm, 0, 4.1, 0, TRAM);
    [
      [0.7, -0.362],
      [-0.7, 0.362],
    ].forEach((a) => {
      bx(0.08, 1.98, 0.08, pm, 0, 5.025, a[0] / 2, TRAM).rotation.x = a[1];
    });
    bx(2.2, 0.08, 0.12, pm, 0, 5.95, 0, TRAM);
    const tyre = M(0x1b1d24, 0.5, 0.5);
    const hub = M(0xb8bcc6, 0.3, 0.8);
    [-4.2, 4.2].forEach((z) => {
      bx(2.7, 0.22, 2.4, tyre, 0, 0.55, z, TRAM);
      [-1, 1].forEach((sx) =>
        [-0.8, 0.8].forEach((dz) => {
          cyl(0.5, 0.2, tyre, sx * 1.45, 0.5, z + dz, TRAM).rotation.z = PI / 2;
          cyl(0.28, 0.24, hub, sx * 1.45, 0.5, z + dz, TRAM).rotation.z = PI / 2;
        }),
      );
    });
    [-0.9, 0.9].forEach((x) => {
      sph(0.2, E(0xfffbe0, 3), x, 1.4, 6.55, TRAM);
      sph(0.17, E(0xff2020, 2.2), x, 1.4, -6.55, TRAM);
    });
    const wm2 = M(0x2a2a30, 0.6, 0.4);
    const pl: InstSpec[] = [];
    const ar: InstSpec[] = [];
    const hg: InstSpec[] = [];
    bx(330, 0.06, 0.06, wm2, 0, 6, 20);
    for (let x = -150; x <= 150; x += 30) {
      if (Math.abs(x) < 10) continue;
      pl.push({ x, y: 3.3, z: 13.3, sx: 0.14, sy: 6.6, sz: 0.14 });
      ar.push({ x, y: 6.3, z: 16.7, sx: 0.1, sy: 0.1, sz: 6.8 });
      hg.push({ x, y: 6.15, z: 20, sx: 0.05, sy: 0.3, sz: 0.05 });
    }
    inst(CYL, wm2, pl);
    inst(BOX, wm2, ar);
    inst(BOX, wm2, hg, false);
  }

  // ---------- Shibuya district ----------
  const LEDS: Array<(t: number) => void> = [];
  {
    const dark = M(0x151a2c, 0.5, 0.3);
    const CY = E(0x58d0ff, 1.8);
    const steel = M(0xcfd8dc, 0.3, 0.6);
    const roofM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const ADS = ['SAKURA COLA', 'RAMEN 拉麺 · 本日限定', 'NOW SHOWING · IMAX', 'NAVRATRI GARBA 祭'];
    const LEDI: Array<CanvasImageSource | undefined> = [];
    [1, 2, 3].forEach((i) =>
      withTex('led_ad_' + i, (t) => {
        LEDI[i - 1] = t.image as CanvasImageSource;
      }),
    );
    let fs = 7;
    const fr = () => (fs = (fs * 16807) % 2147483647) / 2147483647;
    {
      const c = cvs(256, 256);
      const x = c.getContext('2d')!;
      x.fillStyle = '#5a5e6c';
      x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2500; i++) {
        x.fillStyle = fr() < 0.5 ? 'rgba(30,32,42,.25)' : 'rgba(150,155,170,.22)';
        x.fillRect(fr() * 256, fr() * 256, 1 + fr() * 2, 1 + fr() * 2);
      }
      for (let i = 0; i < 7; i++) {
        x.fillStyle = `rgba(20,22,30,${0.12 + fr() * 0.12})`;
        x.beginPath();
        x.ellipse(fr() * 256, fr() * 256, 10 + fr() * 26, 8 + fr() * 18, fr() * 3, 0, 6.3);
        x.fill();
      }
      x.strokeStyle = 'rgba(20,22,30,.55)';
      x.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        x.beginPath();
        x.moveTo(i * 64, 0);
        x.lineTo(i * 64, 256);
        x.moveTo(0, i * 64);
        x.lineTo(256, i * 64);
        x.stroke();
      }
      const rt = ct(c);
      rt.wrapS = THREE.RepeatWrapping;
      rt.wrapT = THREE.RepeatWrapping;
      rt.repeat.set(3, 3);
      roofM.map = roofM.emissiveMap = rt;
      roofM.emissive.set(0xffffff);
      roofM.emissiveIntensity = 0.3;
    }
    const roofFor = (w: number, d: number) => {
      const m = roofM.clone();
      const t = roofM.map!.clone();
      t.needsUpdate = true;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(Math.max(1, w / 9), Math.max(1, d / 9));
      m.map = m.emissiveMap = t;
      return loadInto(m, 'sb_roof', [Math.max(1, w / 12), Math.max(1, d / 12)], 0.3);
    };
    const acM = M(0x9aa0ae, 0.5, 0.5);
    const stairM = M(0x6e7385, 0.7, 0.2);
    const tankM = M(0x7a5c40, 0.8);
    const tankC = M(0x4a3a2c, 0.7);
    const facSrc = [210, 190, 330, 30, 260, 150].map((hue) => {
      const c = cvs(256, 256);
      const x = c.getContext('2d')!;
      x.fillStyle = `hsl(${hue},30%,12%)`;
      x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 8; r++) {
        for (let q = 0; q < 8; q++) {
          const on = fr() < 0.72;
          const k = fr();
          x.fillStyle = on ? (k < 0.7 ? '#ffd98a' : k < 0.85 ? '#9be7ff' : '#ff9ec4') : '#12151f';
          x.fillRect(q * 32 + 5, r * 32 + 6, 22, 20);
        }
      }
      x.fillStyle = `hsl(${hue},40%,20%)`;
      for (let r = 0; r <= 8; r++) x.fillRect(0, r * 32 - 1, 256, 3);
      return c;
    });
    const fac = (key: string, w: number, h: number, ci: number) => {
      const m = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.55,
        metalness: 0.2,
        emissive: 0xffffff,
        emissiveIntensity: 0.85,
      });
      const pt = ct(facSrc[ci % 6]);
      pt.wrapS = THREE.RepeatWrapping;
      pt.wrapT = THREE.RepeatWrapping;
      pt.repeat.set(Math.max(1, Math.round(w / 8)), Math.max(1, Math.round(h / 8)));
      m.map = m.emissiveMap = pt;
      withTex(key, (t) => {
        const tt = t.clone();
        tt.needsUpdate = true;
        tt.wrapS = THREE.RepeatWrapping;
        tt.wrapT = THREE.RepeatWrapping;
        tt.repeat.set(Math.max(1, Math.round(w / 20)), Math.max(1, Math.round(h / 20)));
        m.map = m.emissiveMap = tt;
        m.emissiveIntensity = 0.75;
        m.needsUpdate = true;
      });
      return m;
    };
    flat(112, 198, CX, 0.02, -191, loadInto(FM(0x5a5666, -1), 'plaza_stone', [14, 25], 0.1));
    const cw = (w: number, d: number, x: number, z: number, rotated: boolean) => {
      const m = FM(0xffffff, -4);
      m.transparent = true;
      loadInto(m, 'crosswalk', [1, 1], 0.25, (tt) => {
        if (rotated) {
          tt.center.set(0.5, 0.5);
          tt.rotation = PI / 2;
        }
      });
      flat(w, d, x, 0.09, z, m);
    };
    [-10, 10].forEach((o) => {
      cw(14, 3.4, CX, CZ + o, false);
      cw(3.4, 14, CX + o, CZ, true);
    });
    [
      [PI / 4, -5],
      [-PI / 4, -6],
    ].forEach(([th, f]) => {
      const m = FM(0xffffff, f);
      m.transparent = true;
      loadInto(m, 'crosswalk', [1, 1], 0.25);
      flat(16, 3.4, CX, 0.1, CZ, m).rotation.y = th;
    });
    for (let z = -280; z <= -80; z += 24) {
      if (Math.abs(z - CZ) < 16) continue;
      LAMPS.push([CX - 8.8, z], [CX + 8.8, z]);
    }
    for (let x = CX - 50; x <= CX + 50; x += 24) {
      if (Math.abs(x - CX) < 16) continue;
      LAMPS.push([x, CZ - 8.8], [x, CZ + 8.8]);
    }
    const SPEC: Array<[number, number, number, number, [number, number, number, number]]> = [
      [22, 22, 22, 22, [64, 56, 70, 60]],
      [22, 54, 22, 36, [92, 80, 104, 86]],
      [44, 22, 22, 22, [44, 52, 40, 48]],
      [22, 84, 22, 20, [70, 62, 76, 58]],
    ];
    const ledAt: Array<{ x: number; wz: number; ry: number; k: number }> = [];
    let bi = 0;
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz], qi) =>
      SPEC.forEach(([ox, oz, w, d, hs], si) => {
        const x = CX + sx * ox;
        const z = CZ + sz * oz;
        const h = hs[qi];
        const key = 'sb_' + ((bi % 8) + 1);
        const ci = bi++;
        if (qi === 1 && si === 0) {
          const cm = fac('sb_109', 40, h, ci);
          const cyT = mesh(new THREE.CylinderGeometry(1, 1, 1, 28), [cm, roofM, roofM], x, h / 2, z);
          cyT.scale.set(11, h, 11);
          [0.33, 0.66, 0.97].forEach((f) => cyl(11.3, 0.5, CY, x, h * f, z));
          const sg2 = label('SAKURA 109', 14, 4.5, '#d81b60', '#ffffff');
          sg2.position.set(x - 0.7071 * 11.3, h * 0.82, z + 0.7071 * 11.3);
          sg2.rotation.y = -PI / 4;
          root.add(sg2);
          addB(x, z, 22, 22, h + 4);
          sph(0.6, E(0xff3030, 2), x, h + 1, z);
          GLOWP.push(x, h + 1, z);
          return;
        }
        const mx = fac(key, d, h, ci);
        const mz = fac(key, w, h, ci);
        const b = mesh(BOX, [mx, mx, roofM, roofM, mz, mz], x, h / 2, z);
        b.scale.set(w, h, d);
        addB(x, z, w, d, h + 4);
        bx(w + 0.6, 0.8, d + 0.6, roofFor(w + 0.6, d + 0.6), x, h + 0.4, z);
        cyl(0.12, 8, steel, x, h + 4, z);
        const rf = h + 0.8;
        for (let k = 0; k < 4; k++) {
          const sw = 1.6 + fr() * 1.6;
          const sd = 1.4 + fr() * 1.2;
          const sh = 0.9 + fr() * 0.9;
          bx(sw, sh, sd, acM, x + (fr() - 0.5) * (w - 7), rf + sh / 2, z + (fr() - 0.5) * (d - 7));
        }
        bx(3.4, 2.4, 3.4, stairM, x + w * 0.26, rf + 1.2, z - d * 0.24);
        if (fr() < 0.75) {
          const tx = x - w * 0.24;
          const tz = z + d * 0.2;
          [
            [-0.8, -0.8],
            [0.8, -0.8],
            [-0.8, 0.8],
            [0.8, 0.8],
          ].forEach((a) => cyl(0.1, 1.4, tankC, tx + a[0], rf + 0.7, tz + a[1]));
          cyl(1.3, 2.2, tankM, tx, rf + 2.5, tz);
          cone(1.45, 0.9, tankC, tx, rf + 4.05, tz);
        }
        sph(0.5, E(0xff3030, 2), x, h + 8.2, z);
        GLOWP.push(x, h + 8.2, z);
        if (si === 0) bx(0.5, h * 0.92, 0.5, CY, CX + sx * 11, h * 0.46, CZ + sz * 11);
        if (si === 0 || (qi === 1 && si === 2)) {
          ledAt.push({
            x: CX + sx * (qi === 1 ? 44 : 22),
            wz: CZ + sz * (11 - 0.3),
            ry: sz > 0 ? PI : 0,
            k: ledAt.length,
          });
        }
        if (si === 0 && (qi === 0 || qi === 3)) {
          const c = cvs(128, 512);
          const q = c.getContext('2d')!;
          q.fillStyle = '#d3122a';
          q.fillRect(0, 0, 128, 512);
          q.strokeStyle = '#fff';
          q.lineWidth = 6;
          q.strokeRect(6, 6, 116, 500);
          q.fillStyle = '#fff';
          q.textAlign = 'center';
          q.textBaseline = 'middle';
          q.font = 'bold 84px sans-serif';
          ['ラ', 'ー', 'メ', 'ン', '拉', '麺'].forEach((ch, i) => q.fillText(ch, 64, 60 + i * 78));
          const bn = ns(
            mesh(
              new THREE.PlaneGeometry(5, 20),
              new THREE.MeshBasicMaterial({ map: ct(c) }),
              CX + sx * (11 - 0.3),
              40,
              z,
            ),
          );
          bn.rotation.y = (-sx * PI) / 2;
        }
      }),
    );

    ledAt.forEach((a) => {
      const W = 12;
      const H = 6.75;
      const c = cvs(512, 288);
      const cx = c.getContext('2d')!;
      const tex = ct(c);
      const k = a.k;
      const draw = (t: number) => {
        const idx = (Math.floor(t / 5) + k) % 4;
        const im = LEDI[idx % 3];
        if (im) cx.drawImage(im, 0, 0, 512, 288);
        else {
          const g = cx.createLinearGradient(0, 0, 512, 288);
          const h = (t * 25 + k * 70) % 360;
          g.addColorStop(0, `hsl(${h},85%,40%)`);
          g.addColorStop(1, `hsl(${(h + 90) % 360},85%,30%)`);
          cx.fillStyle = g;
          cx.fillRect(0, 0, 512, 288);
        }
        cx.fillStyle = 'rgba(0,0,0,.4)';
        cx.fillRect(0, 204, 512, 84);
        cx.fillStyle = '#fff';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.shadowColor = '#000';
        cx.shadowBlur = 10;
        cx.font = 'bold 38px sans-serif';
        cx.fillText(ADS[idx], 256, 246);
        cx.shadowBlur = 0;
        tex.needsUpdate = true;
      };
      draw(0);
      LEDS.push(draw);
      const g = new THREE.Group();
      g.position.set(a.x, 24, a.wz);
      g.rotation.y = a.ry;
      root.add(g);
      bx(W + 0.8, H + 0.8, 0.5, dark, 0, 0, 0, g);
      ns(mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.3, g));
      bx(W + 0.9, 0.25, 0.6, CY, 0, H / 2 + 0.45, 0, g);
      bx(W + 0.9, 0.25, 0.6, CY, 0, -H / 2 - 0.45, 0, g);
      const l = label('SHIBUYA 渋谷', 8, 1.5, '#1a0a2a', '#ff9ec4');
      l.position.set(0, H / 2 + 1.5, 0.3);
      g.add(l);
    });
    [
      [-8.8, -8.8],
      [8.8, -8.8],
      [-8.8, 8.8],
      [8.8, 8.8],
    ].forEach(([ox, oz]) => {
      const x = CX + ox;
      const z = CZ + oz;
      const fz = oz < 0 ? 0.27 : -0.27;
      cyl(0.09, 4.6, M(0x2d2a36, 0.6, 0.4), x, 2.3, z);
      bx(0.5, 1.3, 0.4, dark, x, 4.5, z);
      sph(0.14, M(0x552222, 0.6), x, 4.95, z + fz);
      sph(0.14, M(0x554422, 0.6), x, 4.5, z + fz);
      sph(0.14, E(0x30ff70, 2.2), x, 4.05, z + fz);
      GLOWP.push(x, 4.05, z + fz);
    });
    {
      const hg = new THREE.Group();
      hg.position.set(CX + 8.6, 0, CZ + 17);
      hg.rotation.y = -0.5;
      root.add(hg);
      const br = M(0xc9a06a, 0.35, 0.5);
      bx(1.7, 0.7, 1.7, STONEM, 0, 0.35, 0, hg);
      bx(0.5, 0.5, 0.95, br, 0, 1.0, 0, hg);
      bx(0.3, 0.6, 0.3, br, 0, 1.25, 0.5, hg);
      sph(0.21, br, 0, 1.6, 0.62, hg);
      cone(0.07, 0.2, br, -0.1, 1.83, 0.58, hg);
      cone(0.07, 0.2, br, 0.1, 1.83, 0.58, hg);
      [
        [-0.15, 0.3],
        [0.15, 0.3],
        [-0.15, -0.3],
        [0.15, -0.3],
      ].forEach((a) => bx(0.12, 0.45, 0.12, br, a[0], 0.72, a[1], hg));
      bx(0.1, 0.1, 0.45, br, 0, 1.25, -0.62, hg).rotation.x = 0.6;
      const pl = label('忠犬ハチ公', 1.4, 0.45, '#2b1236', '#ffd98a');
      pl.position.set(0, 0.35, 0.86);
      hg.add(pl);
      addC(CX + 8.6, CZ + 17, 0.9);
      POOLS.push({ x: CX + 8.6, z: CZ + 17, s: 0.7 });
    }
  }

  // ================= Tokyo Tower + Waterfall Gorge =================
  const WFS: THREE.Texture[] = [];
  let BLINK: THREE.Mesh | null = null;
  let ws = 91;
  const wr = () => (ws = (ws * 16807) % 2147483647) / 2147483647;
  const wg = (a: number, b: number) => a + wr() * (b - a);
  const GRAVEL = (w: number, d: number, x: number, z: number) =>
    flat(w, d, x, 0.07, z, loadInto(FM(0x9f938a, -2), 'gravel_path', [Math.max(1, w / 6), Math.max(1, d / 6)], 0.15));

  {
    const tx = TW.x;
    const tz = TW.z;
    const HT = 105;
    const wAt = (y: number) => 1.3 + 12 * Math.pow(Math.max(0, 1 - y / HT), 1.8);
    const LV = [0, 9, 20, 32, 45, 58, 72, 86, 98, 105];
    const COR: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    const OR: InstSpec[] = [];
    const WH: InstSpec[] = [];
    const P3 = (k: number, c: number): [number, number, number] => {
      const w = wAt(LV[k]);
      return [tx + COR[c][0] * w, LV[k], tz + COR[c][1] * w];
    };
    const beam = (a: [number, number, number], b: [number, number, number], th: number, arr: InstSpec[]) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dy, dz);
      arr.push({
        x: (a[0] + b[0]) / 2,
        y: (a[1] + b[1]) / 2,
        z: (a[2] + b[2]) / 2,
        rx: Math.atan2(Math.hypot(dx, dz), dy),
        ry: Math.atan2(dx, dz),
        sx: th,
        sy: len,
        sz: th,
      });
    };
    for (let k = 0; k < LV.length; k++) {
      const arr = k % 2 ? WH : OR;
      for (let c = 0; c < 4; c++) {
        const c2 = (c + 1) % 4;
        beam(P3(k, c), P3(k, c2), 0.32, arr);
        if (k < LV.length - 1) {
          beam(P3(k, c), P3(k + 1, c), Math.max(0.3, wAt(LV[k]) * 0.08), arr);
          beam(P3(k, c), P3(k + 1, c2), 0.2, arr);
          beam(P3(k, c2), P3(k + 1, c), 0.2, arr);
        }
      }
    }
    const orM = new THREE.MeshStandardMaterial({ color: 0xe8431f, emissive: 0xff5a1e, emissiveIntensity: 0.55, roughness: 0.5, metalness: 0.3 });
    const whM = new THREE.MeshStandardMaterial({ color: 0xf5efe6, emissive: 0xfff0d8, emissiveIntensity: 0.3, roughness: 0.5, metalness: 0.3 });
    inst(BOX, orM, OR);
    inst(BOX, whM, WH);
    COR.forEach((c) => bx(2.4, 0.8, 2.4, STONEM, tx + c[0] * wAt(0), 0.4, tz + c[1] * wAt(0)));
    const dc = cvs(256, 64);
    const dx = dc.getContext('2d')!;
    dx.fillStyle = '#1a1424';
    dx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 16; i++) {
      dx.fillStyle = i % 5 === 3 ? '#9be7ff' : '#ffd98a';
      dx.fillRect(i * 16 + 2, 12, 12, 34);
    }
    dx.fillStyle = '#e8431f';
    dx.fillRect(0, 0, 256, 6);
    dx.fillRect(0, 58, 256, 6);
    const dt0 = ct(dc);
    dt0.wrapS = THREE.RepeatWrapping;
    dt0.wrapT = THREE.RepeatWrapping;
    dt0.repeat.set(2, 1);
    const deckM = new THREE.MeshStandardMaterial({ map: dt0, emissiveMap: dt0, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.5 });
    loadInto(deckM, 'tower_deck', [2, 1], 0.9);
    const cap = M(0xe8431f, 0.5, 0.3);
    const RING = E(0xffd9a0, 1.8);
    const ring = (y: number, hw: number) =>
      [-1, 1].forEach((s) => {
        bx(hw * 2 + 0.4, 0.25, 0.35, RING, tx, y, tz + s * hw);
        bx(0.35, 0.25, hw * 2 + 0.4, RING, tx + s * hw, y, tz);
      });
    const deck = (yc: number, hw: number, h: number) => {
      bx(hw * 2, h, hw * 2, [deckM, deckM, cap, cap, deckM, deckM], tx, yc, tz);
      bx(hw * 2 + 1.6, 0.6, hw * 2 + 1.6, cap, tx, yc + h / 2 + 0.3, tz);
      bx(hw * 2 + 1.2, 0.5, hw * 2 + 1.2, cap, tx, yc - h / 2 - 0.25, tz);
      ring(yc + h / 2 + 0.65, hw + 0.7);
      ring(yc - h / 2 - 0.55, hw + 0.6);
      GLOWP.push(tx, yc, tz);
    };
    deck(33.5, 10, 5);
    deck(73, 4.4, 3.5);
    for (let i = 0; i < 6; i++) cyl(0.75 - i * 0.1, 4, i % 2 ? whM : orM, tx, 107 + i * 4, tz);
    cyl(0.1, 12, whM, tx, 135, tz);
    BLINK = sph(0.8, new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 3 }), tx, 141.2, tz);
    GLOWP.push(tx, 141, tz);
    const side = M(0x8a7d72, 0.8);
    const rf = M(0x3a3f4e, 0.7);
    const front = loadInto(new THREE.MeshStandardMaterial({ color: 0xe9d9c0, roughness: 0.8 }), 'tower_base', [1, 1], 0.7);
    mesh(BOX, [side, side, rf, rf, front, side], tx, 4.5, tz).scale.set(22, 9, 16);
    sign('東京タワー  TOKYO TOWER', 16, 2.2, tx, 10.2, tz + 8.1, 0, '#2b0f0a', '#ffb06a');
    addB(tx, tz, 28, 28, 14);
    COR.forEach((c) => {
      const b = ns(
        new THREE.Mesh(
          new THREE.ConeGeometry(5, 70, 14, 1, true).rotateX(PI).translate(0, 35, 0),
          new THREE.MeshBasicMaterial({
            color: 0xffc890,
            transparent: true,
            opacity: 0.09,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        ),
      );
      b.position.set(tx + c[0] * 17, 0, tz + c[1] * 17);
      b.rotation.set(-c[1] * 0.22, 0, c[0] * 0.22);
      root.add(b);
    });
    flat(62, 56, tx, 0.07, tz - 2, loadInto(FM(0xb7aa9a, -3), 'tower_plaza', [6, 6], 0.2));
    [
      [-24, -20],
      [24, -20],
      [-24, 20],
      [24, 20],
    ].forEach((a) => LAMPS.push([tx + a[0], tz + a[1]]));
    addBench(tx - 12, tz + 23, 0);
    addBench(tx + 12, tz + 23, 0);
    toro(tx - 9, tz + 22);
    toro(tx + 9, tz + 22);
    [
      [-34, 20],
      [34, 20],
      [-34, -22],
      [34, -22],
    ].forEach((a) => addTreeFn(tx + a[0], tz + a[1], 1.2));
    lanternLine([tx - 24, 7, tz + 24], [tx + 24, 7, tz + 24], 14, 1.3, 9);
  }

  {
    const gx = FALLS.x;
    const gz = FALLS.z;
    const rockM = new THREE.MeshStandardMaterial({ color: 0x7a7886, roughness: 0.95 });
    loadInto(rockM, 'cliff_rock', [1, 1], 0.1);
    const GR = [0xc8c6d4, 0xb4b2c2, 0xdcd8e6, 0xa7a5b8];
    const RK: InstSpec[] = [];
    for (let j = 0; j < 10; j++) {
      for (let x = 254; x <= 292; x += 4.2) {
        for (const zr of [-277, -285]) {
          const y = j * 4.2 + 1.5;
          const hMax = 38 - Math.abs(x - 268) * 0.25 + wg(-3, 3);
          if (y > hMax) continue;
          const near = Math.abs(x - gx) < 3.4 && zr === -277;
          const r = wg(3.2, 5.2);
          RK.push({
            x: x + wg(-1, 1),
            y,
            z: zr + (near ? -3 : wg(-1.5, 1.5)),
            ry: wg(0, TAU),
            sx: r * wg(1, 1.3),
            sy: r * wg(0.8, 1.1),
            sz: r,
            c: GR[(wr() * 4) | 0],
          });
        }
      }
    }
    for (let i = 0; i < 8; i++) {
      RK.push({ x: wg(221, 229), y: wg(2, 6), z: wg(-286, -268), ry: wg(0, TAU), sx: wg(3, 5), sy: wg(3, 5), sz: wg(3, 5), c: GR[i % 4] });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16 + wg(-0.1, 0.1);
      RK.push({ x: gx + Math.cos(a) * 13.2, y: 0.5, z: gz + Math.sin(a) * 13.2, ry: wg(0, TAU), sx: wg(0.9, 1.7), sy: wg(0.7, 1.2), sz: wg(0.9, 1.7), c: GR[i % 4] });
    }
    for (let i = 0; i < 8; i++) {
      RK.push({ x: wg(278, 291), y: 0.6, z: wg(-262, -246), ry: wg(0, TAU), sx: wg(1, 2.2), sy: wg(0.8, 1.6), sz: wg(1, 2.2), c: GR[i % 4] });
    }
    inst(ICO, rockM, RK);
    addB(273, -281, 40, 18, 40);
    addB(226, -277, 9, 22, 10);
    addB(234.5, -266, 7, 0.8, 8);
    addB(250, -266, 8, 0.8, 8);
    addC(gx, gz, 11.5);
    GRAVEL(34, 34, gx, gz);
    const pm = water(
      loadInto(
        new THREE.MeshStandardMaterial({
          color: 0x3a9ab8,
          roughness: 0.1,
          metalness: 0.4,
          transparent: true,
          opacity: 0.92,
          emissive: 0x1d5a70,
          emissiveIntensity: 0.35,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
        'gorge_water',
        [2, 2],
        0.4,
      ),
    );
    ns(disc(12.5, gx, 0.14, gz, pm, 40));
    const fc = cvs(128, 256);
    const fx = fc.getContext('2d')!;
    fx.fillStyle = 'rgba(150,200,230,.55)';
    fx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 70; i++) {
      const x = wg(0, 128);
      const y = wg(0, 256);
      const l = wg(30, 90);
      const a = wg(0.25, 0.8);
      const lw = wg(1, 4);
      [0, -256].forEach((o) => {
        fx.strokeStyle = `rgba(255,255,255,${a})`;
        fx.lineWidth = lw;
        fx.beginPath();
        fx.moveTo(x, y + o);
        fx.lineTo(x, y + o + l);
        fx.stroke();
      });
    }
    const ft = ct(fc);
    ft.wrapS = THREE.RepeatWrapping;
    ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.set(1, 3);
    WFS.push(ft);
    const fm = new THREE.MeshBasicMaterial({ map: ft, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    loadInto(fm, 'waterfall_flow', [1, 3], 0, (tt) => WFS.push(tt));
    ns(mesh(new THREE.PlaneGeometry(6.6, 35), fm, gx, 18.5, -272.6));
    const mp: number[] = [];
    for (let i = 0; i < 90; i++) {
      const a = wg(0, TAU);
      const r = wg(0, 9);
      mp.push(gx + Math.cos(a) * r * 0.9, wg(0.4, 6), -270 + Math.sin(a) * r * 0.6);
    }
    gp(mp, 6, 0x9fb4cc);
    GLOWP.push(gx, 6, -268);
    bx(23, 6, 22, STONEM, 242.5, 3, -277);
    for (let i = 0; i < 12; i++) {
      const h = (i + 1) * 0.5;
      bx(8, h, 1.667, STONEM, 242, h / 2, -246 - (i + 0.5) * 1.667);
    }
    torii(242, -244.5, 0, 0.9);
    toro(236, -247, 0.9);
    toro(248, -247, 0.9);
    [
      [234.5, -266],
      [250, -266],
    ].forEach((a) => {
      bx(a[0] === 234.5 ? 7 : 8, 0.25, 0.3, REDL, a[0], 6.9, a[1]);
    });
    const sx0 = 241;
    const sz0 = -279.5;
    const sy0 = 6;
    bx(10, 0.6, 8, STONEM, sx0, sy0 + 0.3, sz0);
    bx(7, 3.2, 5, [TSIDE, TSIDE, TSIDE, TSIDE, TFRONT, TSIDE], sx0, sy0 + 2.2, sz0 - 0.5);
    [-3.2, 3.2].forEach((px) => cyl(0.3, 3.4, REDL, sx0 + px, sy0 + 2.3, sz0 + 2.3));
    bx(8, 0.35, 0.5, REDL, sx0, sy0 + 3.9, sz0 + 2.3);
    roof(DARKROOF, sx0, sy0 + 5.3, sz0 - 0.5, 5.8, 2.2, 4.4);
    sign('滝神社  WATERFALL SHRINE', 8, 1.2, sx0, sy0 + 3.1, sz0 + 2.1, 0, '#2b1236', '#ffd98a');
    addB(sx0, sz0 - 0.5, 8, 6, 12);
    [
      [236, -270],
      [247, -270],
    ].forEach((a) => {
      cyl(0.5, 0.5, STONEM, a[0], sy0 + 0.25, a[1]);
      cyl(0.2, 1.3, STONEM, a[0], sy0 + 1.1, a[1]);
      bx(1, 0.7, 1, LANTM, a[0], sy0 + 2.1, a[1]);
      cone(1.1, 0.55, STONEM, a[0], sy0 + 2.65, a[1]);
      GLOWP.push(a[0], sy0 + 2.1, a[1]);
    });
    const pl: InstSpec[] = [];
    for (let i = 0; i < 26; i++) {
      const u = i / 25;
      pl.push({
        x: 252 + 24 * u,
        y: 6.3 - 4.8 * u * (1 - u),
        z: -267.5,
        rz: Math.atan((-4.8 * (1 - 2 * u)) / 24),
        sx: 0.95,
        sy: 0.12,
        sz: 2.4,
      });
    }
    inst(BOX, WOODM, pl);
    bx(5, 6.4, 5, STONEM, 277, 3.2, -267.5);
    [252, 276].forEach((x) => [-266.4, -268.6].forEach((z) => bx(0.3, 1.5, 0.3, WOODM, x, 7.1, z)));
    lanternLine([252, 7.4, -266.4], [276, 7.4, -266.4], 14, 1.2, 1);
    lanternLine([252, 7.4, -268.6], [276, 7.4, -268.6], 14, 1.2, -1);
    [
      [222, -250],
      [284, -250],
      [290, -232],
      [232, -236],
      [276, -238],
    ].forEach((a) => addTreeFn(a[0], a[1], 1.3));
    (
      [
        [250, -243],
        [276, -246],
        [233, -241],
      ] as Array<[number, number]>
    ).forEach((a) => LAMPS.push(a));
  }

  // ================= CITY INFILL =================
  {
    for (let z = -228; z <= 8; z += 24) {
      if (Math.abs(z + 70) < 14) continue;
      if (z < -80) {
        LAMPS.push([225 + 8.8, z]);
        continue;
      }
      LAMPS.push([225 - 8.8, z], [225 + 8.8, z]);
    }
    for (let z = -180; z <= -80; z += 24) {
      if (Math.abs(z + 108) < 12 || Math.abs(z + 132) < 6) continue;
      LAMPS.push([-94 - 8.8, z], [-94 + 8.8, z]);
    }
    for (let x = -178; x <= -130; x += 24) LAMPS.push([x, -190 - 8.8], [x, -190 + 8.8]);
    for (let z = -60; z <= 60; z += 24) LAMPS.push([CX - 8.8, z], [CX + 8.8, z]);
    for (let x = -356; x <= -176; x += 24) {
      if (Math.abs(x + 280) < 8) continue;
      LAMPS.push([x, 20 - 7.5], [x, 20 + 7.5]);
    }
    for (let x = -304; x <= -232; x += 24) LAMPS.push([x, -190 - 8.8], [x, -190 + 8.8]);
    for (let x = -370; x <= -150; x += 30) {
      if (Math.abs(x + 280) < 10) continue;
      LAMPS.push([x, -75], [x, -65]);
    }
    for (let x = 180; x <= 220; x += 24) LAMPS.push([x, 20 - 7.5], [x, 20 + 7.5]);

    let cs = 77;
    const cr = () => (cs = (cs * 16807) % 2147483647) / 2147483647;
    const cg = (a: number, b: number) => a + cr() * (b - a);
    const FSRC = [210, 190, 330, 30, 260].map((hue) => {
      const c = cvs(256, 256);
      const x = c.getContext('2d')!;
      x.fillStyle = `hsl(${hue},28%,13%)`;
      x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 8; r++) {
        for (let q = 0; q < 8; q++) {
          const on = cr() < 0.7;
          const k = cr();
          x.fillStyle = on ? (k < 0.7 ? '#ffd98a' : k < 0.85 ? '#9be7ff' : '#ff9ec4') : '#12151f';
          x.fillRect(q * 32 + 5, r * 32 + 6, 22, 20);
        }
      }
      x.fillStyle = `hsl(${hue},40%,20%)`;
      for (let r = 0; r <= 8; r++) x.fillRect(0, r * 32 - 1, 256, 3);
      return c;
    });
    const FM2: Record<string, THREE.MeshStandardMaterial> = {};
    const facade = (k: number, w: number, h: number) => {
      const key = `${k}|${w}|${h}`;
      if (!FM2[key]) {
        const t = ct(FSRC[k]);
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(Math.max(1, Math.round(w / 8)), Math.max(1, Math.round(h / 8)));
        FM2[key] = new THREE.MeshStandardMaterial({
          map: t,
          emissiveMap: t,
          emissive: 0xffffff,
          emissiveIntensity: 0.8,
          color: 0xffffff,
          roughness: 0.6,
          metalness: 0.15,
        });
        loadInto(
          FM2[key],
          'infill_facade_' + ((k % 3) + 1),
          [Math.max(1, Math.round(w / 20)), Math.max(1, Math.round(h / 20))],
          0.75,
        );
      }
      return FM2[key];
    };
    const roofM2 = loadInto(new THREE.MeshStandardMaterial({ color: 0x3a3f4e, roughness: 0.8 }), 'sb_roof', [2, 2], 0.25);
    const ZONES: Array<[number, number, number, number]> = [
      [-324, -186, -290, -236],
      [-330, -190, -176, -100],
      [-330, -190, -60, 118],
      [-440, -330, -60, 118],
      [-440, -214, 150, 290],
      [-205, 205, 224, 292],
      [236, 292, -112, 2],
      [236, 292, 38, 124],
      [236, 292, 150, 290],
    ];
    const HS = [14, 18, 22, 28, 36, 46];
    const WS = [12, 15, 18];
    ZONES.forEach(([x0, x1, z0, z1]) => {
      for (let x = x0 + 12; x <= x1 - 10; x += 26) {
        for (let z = z0 + 12; z <= z1 - 10; z += 26) {
          const px = x + cg(-4, 4);
          const pz = z + cg(-4, 4);
          const w = WS[(cr() * 3) | 0];
          const d = WS[(cr() * 3) | 0];
          const h = HS[(cr() * 6) | 0];
          const k = (cr() * 5) | 0;
          if (px < -440 || px > 290 || pz < -280 || pz > 290) continue;
          if (
            blocked(px, pz, 7) ||
            BOXES.some((b) => px > b.x0 - 6 && px < b.x1 + 6 && pz > b.z0 - 6 && pz < b.z1 + 6) ||
            hospClear(px, pz, Math.max(w, d))
          ) {
            continue;
          }
          const m = facade(k, Math.max(w, d), h);
          const o = mesh(BOX, [m, m, roofM2, roofM2, m, m], px, h / 2, pz);
          o.scale.set(w, h, d);
          bx(w + 0.6, 0.6, d + 0.6, roofM2, px, h + 0.3, pz);
          addB(px, pz, w, d, h + 2);
          if (h > 30) {
            sph(0.5, E(0xff3030, 2), px, h + 1.5, pz);
            GLOWP.push(px, h + 1.5, pz);
          }
        }
      }
    });
  }

  // ---------- Sakura trees (village) ----------
  for (let z = -112; z <= 150; z += 14) {
    if ((z > -4 && z < 44) || (z > 118 && z < 152) || (z > 88 && z < 112)) continue;
    [-1, 1].forEach((sx) => addTreeFn(sx * 12.5, z + 5, 1));
  }
  for (let x = -130; x <= 150; x += 14) {
    if (Math.abs(x) < 14 || Math.abs(x - 88) < 10 || Math.abs(x - 160) < 10 || Math.abs(x + 82) < 10) continue;
    [-1, 1].forEach((s) => addTreeFn(x + 4, -70 + s * 8.5, 1));
  }
  for (let i = 0, tries = 0; i < 120 && tries < 1600; tries++) {
    const x = rg(-430, 290);
    const z = rg(-278, 290);
    if (blocked(x, z, 3) || BOXES.some((b) => x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3)) {
      continue;
    }
    addTreeFn(x, z, rg(0.8, 1.5));
    i++;
  }

  // ================= BUILD SAKURA GENERAL HOSPITAL (PVP ZONE) =================
  buildSakuraHospital(ctx, gT);

  // ================= BUILD PETALFALL MEMORIAL DISTRICT (STORY EXPANSION) =================
  const petalfallDistrict = buildPetalfallDistrict(ctx);

  // ================= TEMPORARY SEASONAL CHRISTMAS SNOW & TREE EVENT =================
  const christmasEvent = SAKURA_CHRISTMAS_EVENT_ACTIVE
    ? buildSakuraChristmasEvent(root, addC)
    : null;

  // ================= SAKURA SOCIAL EXPANSION (ADMIN-ONLY: FIRE CAMP + FAR-AWAY MEADOW SWING) =================
  const socialExpansion = buildSakuraSocialExpansion(ctx, maxAniso);
  socialExpansion.group.visible = adminExpansionUnlocked;
  root.add(socialExpansion.group);

  // ================= PETALFALL FISHING AREA (ADMIN-ONLY: PIER, PAVILION, SHOP, TORII, WATERFALL & POND) =================
  const fishingArea = buildSakuraFishingArea(ctx, maxAniso);
  fishingArea.group.visible = adminExpansionUnlocked;
  root.add(fishingArea.group);

  const adminOnlyBenchIds = new Set<string>([
    ...socialExpansion.benches.map((b) => b.id),
    ...fishingArea.benches.map((b) => b.id),
  ]);
  const adminOnlyPhotoSpotGroups: THREE.Group[] = [];

  // ---------- flush Sakura trees ----------
  {
    const tr: InstSpec[] = [];
    const cr: InstSpec[] = [];
    const PP = SAKURA_CHRISTMAS_EVENT_ACTIVE
      ? [0xf8fafc, 0xeef5ff, 0xffe4ee, 0xf1f5f9, 0xffd6e6, 0xffffff]
      : [0xffc2d9, 0xffb0cc, 0xff9fc0, 0xffd6e6, 0xf9a8c9, 0xffe4ee];
    const pk = () => PP[(rr() * 6) | 0];
    TREES.forEach(({ x, z, s }) => {
      tr.push({ x, y: 2.1 * s, z, sx: 0.34 * s, sy: 4.2 * s, sz: 0.34 * s, c: 0x5a3a28 });
      for (let k = 0; k < 4; k++) {
        const top = k === 0;
        const a = rg(0, TAU);
        const low = rr();
        const rad = top ? 0 : (1.2 + low * 2.2) * s;
        const by = top ? 7.4 * s : (4.6 + (1 - low) * 2.2) * s;
        const r0 = (top ? 1.5 : rg(1.1, 1.75)) * s;
        const cx = x + Math.cos(a) * rad;
        const cz = z + Math.sin(a) * rad;
        cr.push({
          x: cx,
          y: by,
          z: cz,
          ry: rg(0, TAU),
          sx: r0 * rg(1, 1.25),
          sy: r0 * rg(0.7, 0.9),
          sz: r0 * rg(1, 1.25),
          c: pk(),
        });
      }
      addC(x, z, 0.5 * s);
    });
    const barkM = loadInto(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 'bark', [1, 2], 0.1);
    inst(CYL, barkM, tr);
    inst(ICO, loadInto(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), 'sakura_canopy', [1, 1], 0.2), cr);
  }

  let streetLampPoolMat: THREE.MeshBasicMaterial | null = null;
  let streetGlowPoints: THREE.Points | null = null;

  // ---------- Extra welcoming 3-seater benches in 100% open sidewalk & plaza areas ----------
  addBench(9.8, 43.0, -PI / 2);
  addBench(-9.8, 43.0, PI / 2);
  addBench(-9.8, 49.0, PI / 2);
  addBench(-67.5, -14.0, PI / 2);
  addBench(10.5, -91.5, -PI / 2);
  addBench(93.5, 48.0, PI);

  const buildThreeSeats = (
    bx: number,
    by: number,
    bz: number,
    yaw: number,
    spacing = 1.08,
  ): SakuraBenchSeat[] =>
    [-spacing, 0, spacing].map((lx, seatIndex) => {
      // Slightly forward of the backrest (+0.08 local Z) so thighs rest flush on seat without clipping backrest
      const off = rot(lx, 0.08, yaw);
      return {
        seatIndex,
        x: bx + off[0],
        y: by,
        z: bz + off[1],
        yaw,
      };
    });

  const interactiveBenches: SakuraBenchSpot[] = BENCHES.map((b, idx) => {
    const by = groundAt(b.x, b.z);
    return {
      id: `sakura-bench-${idx}`,
      x: b.x,
      y: by,
      z: b.z,
      yaw: b.yaw,
      label:
        Math.hypot(b.x - 6, b.z - 36) < 22
          ? 'Village Plaza Bench'
          : Math.hypot(b.x + 75, b.z + 10) < 35
            ? 'Sakura Park Bench'
            : 'Sakura City Bench',
      seats: buildThreeSeats(b.x, by, b.z, b.yaw, 1.08),
    };
  });
  // Register the iconic Petalfall Memorial Empty Bench with 3 seats so friends can sit together there too
  interactiveBenches.push({
    id: 'petalfall-empty-bench',
    x: -48,
    y: 0.14,
    z: 256.5,
    yaw: PI,
    label: 'The Empty Bench',
    seats: buildThreeSeats(-48, 0.14, 256.5, PI, 0.92),
  });
  // Register Sakura Fire Camp (8 seats around fire) & Quiet Meadow Swing (2 live pendulum seats)
  interactiveBenches.push(...socialExpansion.benches, ...fishingArea.benches);

  // ---------- 8 Interactive 3D Sakura Cycle Stands (100% Verified Clear of ALL Shops, Buildings & Roads!) ----------
  const cycleStands: SakuraCycleStand[] = [
    { id: 'village-centre', name: 'Village Centre Cycle Stand', x: -13.8, y: 0, z: 45.5, yaw: PI / 2 },
    { id: 'sakura-park', name: 'Sakura Park Cycle Stand', x: -61.5, y: 0, z: -14.0, yaw: PI / 2 },
    { id: 'matsuri-mela', name: 'Matsuri Mela Cycle Stand', x: 13.5, y: 0, z: -96.5, yaw: -PI / 2 },
    { id: 'pagoda-temple', name: 'Pagoda Cycle Stand', x: 91.0, y: 0, z: 46.5, yaw: PI / 2 },
    { id: 'petalfall-station', name: 'Petalfall Station Cycle Stand', x: -74.0, y: 0, z: 217.5, yaw: 0 },
    { id: 'imax-complex', name: 'IMAX Plaza Cycle Stand', x: -124.0, y: 0, z: -82.0, yaw: 0 },
    { id: 'shibuya-crossing', name: 'Shibuya Cycle Stand', x: -366.0, y: 0, z: -84.0, yaw: -PI / 2 },
    { id: 'tokyo-tower', name: 'Tokyo Tower Cycle Stand', x: -116.0, y: 0, z: -228.0, yaw: -PI / 2 },
  ];

  const cycleStandBays = new Map<
    string,
    { stand: SakuraCycleStand; bikes: THREE.Group[]; bayOffsets: number[] }
  >();

  {
    const standPadMat = M(0xd8dde6, 0.85, 0.05);
    const standStripeMat = M(0x14b8a6, 0.45, 0.12);
    const standSteelMat = M(0x1f2937, 0.38, 0.72);
    const standRoofMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });
    const standTrimMat = E(0xff6ea8, 1.35);
    const standRackMat = M(0x94a3b8, 0.3, 0.8);
    const standTireMat = M(0x18181b, 0.82, 0.06);
    const standRimMat = M(0xe2e8f0, 0.22, 0.85);
    const standSeatMat = M(0x3f2314, 0.75, 0.05);
    const bikeColors = [0xf43f5e, 0x10b981, 0x38bdf8].map((hex) => M(hex, 0.32, 0.55));
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    // Crisp illuminated "SAKURA CYCLE • FREE" sign canvas texture
    const signCanvas = cvs(512, 128);
    const sctx = signCanvas.getContext('2d')!;
    sctx.fillStyle = '#0f172a';
    sctx.fillRect(0, 0, 512, 128);
    sctx.fillStyle = '#14b8a6';
    sctx.fillRect(0, 0, 512, 14);
    sctx.fillStyle = '#f472b6';
    sctx.fillRect(0, 114, 512, 14);
    sctx.fillStyle = '#ffffff';
    sctx.font = '900 38px "Inter", system-ui, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('SAKURA CYCLE STAND', 256, 52);
    sctx.fillStyle = '#5eead4';
    sctx.font = '700 22px "Inter", system-ui, sans-serif';
    sctx.fillText('FREE TRAVEL CYCLES  •  PRESS [E]', 256, 92);
    const signTex = ct(signCanvas);
    const standSignMat = new THREE.MeshBasicMaterial({ map: signTex });

    const padGeo = new THREE.BoxGeometry(5.6, 0.14, 2.9);
    const stripeGeo = new THREE.BoxGeometry(5.3, 0.02, 0.24);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.075, 2.75, 8);
    const roofGeo = new THREE.BoxGeometry(5.8, 0.09, 2.6);
    const trimGeo = new THREE.BoxGeometry(5.86, 0.08, 0.08);
    const signBoardGeo = new THREE.BoxGeometry(3.5, 0.78, 0.14);
    const signFaceGeo = new THREE.PlaneGeometry(3.38, 0.68);
    const rackLoopGeo = new THREE.TorusGeometry(0.32, 0.032, 8, 16, PI);
    const wheelGeo = new THREE.TorusGeometry(0.32, 0.045, 8, 16);
    const rimGeo = new THREE.TorusGeometry(0.28, 0.018, 6, 14);
    const tubeGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.68, 6);
    const seatGeo = new THREE.BoxGeometry(0.14, 0.06, 0.24);
    const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.48, 6);
    const beaconGeo = new THREE.RingGeometry(0.75, 0.96, 24);
    beaconGeo.rotateX(-PI / 2);

    cycleStands.forEach((st) => {
      const g = new THREE.Group();
      g.position.set(st.x, st.y, st.z);
      g.rotation.y = st.yaw;

      // Concrete bay pad & teal front safety stripe
      const pad = new THREE.Mesh(padGeo, standPadMat);
      pad.position.set(0, 0.07, 0);
      pad.receiveShadow = true;
      g.add(pad);

      const stripe = new THREE.Mesh(stripeGeo, standStripeMat);
      stripe.position.set(0, 0.15, 1.24);
      g.add(stripe);

      // 4 shelter canopy posts (set toward rear so front stays wide open for taking cycles)
      const postCoords: Array<[number, number]> = [
        [-2.55, -1.05],
        [2.55, -1.05],
        [-2.55, 0.72],
        [2.55, 0.72],
      ];
      postCoords.forEach(([px, pz]) => {
        const post = new THREE.Mesh(postGeo, standSteelMat);
        post.position.set(px, 1.44, pz);
        post.castShadow = true;
        g.add(post);
      });

      // Canopy roof + glowing sakura front trim + overhead sign
      const canopy = new THREE.Mesh(roofGeo, standRoofMat);
      canopy.position.set(0, 2.86, -0.15);
      canopy.rotation.x = 0.07;
      g.add(canopy);

      const frontTrim = new THREE.Mesh(trimGeo, standTrimMat);
      frontTrim.position.set(0, 2.77, 1.15);
      g.add(frontTrim);

      const signBoard = new THREE.Mesh(signBoardGeo, standSteelMat);
      signBoard.position.set(0, 3.25, 1.05);
      g.add(signBoard);

      const signFront = new THREE.Mesh(signFaceGeo, standSignMat);
      signFront.position.set(0, 3.25, 1.125);
      g.add(signFront);

      const signBack = new THREE.Mesh(signFaceGeo, standSignMat);
      signBack.position.set(0, 3.25, 0.975);
      signBack.rotation.y = PI;
      g.add(signBack);

      // 3 Galvanized U-racks + 3 Parked Detailed 3D Cycles
      const bayOffsets = [-1.55, 0, 1.55];
      const bayBikes: THREE.Group[] = [];
      bayOffsets.forEach((bxOff, idx) => {
        const rack = new THREE.Mesh(rackLoopGeo, standRackMat);
        rack.position.set(bxOff - 0.32, 0.14, -0.15);
        rack.rotation.y = PI / 2;
        g.add(rack);

        const bike = new THREE.Group();
        bike.position.set(bxOff, 0.14, 0.02);
        bike.rotation.y = (idx - 1) * 0.08;
        bayBikes.push(bike);
        const fMat = bikeColors[idx % bikeColors.length];

        // Front & rear wheels
        const rWheel = new THREE.Mesh(wheelGeo, standTireMat);
        rWheel.position.set(0, 0.36, -0.52);
        rWheel.rotation.y = PI / 2;
        bike.add(rWheel);
        const rRim = new THREE.Mesh(rimGeo, standRimMat);
        rRim.position.copy(rWheel.position);
        rRim.rotation.y = PI / 2;
        bike.add(rRim);

        const fWheel = new THREE.Mesh(wheelGeo, standTireMat);
        fWheel.position.set(0, 0.36, 0.52);
        fWheel.rotation.y = PI / 2;
        bike.add(fWheel);
        const fRim = new THREE.Mesh(rimGeo, standRimMat);
        fRim.position.copy(fWheel.position);
        fRim.rotation.y = PI / 2;
        bike.add(fRim);

        // Diamond bicycle frame tubes
        const topTube = new THREE.Mesh(tubeGeo, fMat);
        topTube.position.set(0, 0.76, 0.02);
        topTube.rotation.x = PI / 2 - 0.08;
        bike.add(topTube);

        const seatTube = new THREE.Mesh(tubeGeo, fMat);
        seatTube.position.set(0, 0.58, -0.24);
        seatTube.rotation.x = -0.22;
        bike.add(seatTube);

        const forkTube = new THREE.Mesh(tubeGeo, fMat);
        forkTube.position.set(0, 0.62, 0.42);
        forkTube.rotation.x = 0.25;
        bike.add(forkTube);

        const saddle = new THREE.Mesh(seatGeo, standSeatMat);
        saddle.position.set(0, 0.94, -0.32);
        bike.add(saddle);

        const handlebar = new THREE.Mesh(barGeo, standRimMat);
        handlebar.position.set(0, 0.97, 0.34);
        handlebar.rotation.z = PI / 2;
        bike.add(handlebar);

        g.add(bike);
      });

      cycleStandBays.set(st.id, { stand: st, bikes: bayBikes, bayOffsets });

      // Subtle glowing teal pickup marker on the ground right in front of the stand
      const beacon = new THREE.Mesh(beaconGeo, beaconRingMat);
      beacon.position.set(0, 0.05, 2.05);
      g.add(beacon);

      root.add(g);
      // Light collision on the back half of the stand so players can walk right up to the front bay
      const backOff = rot(0, -0.55, st.yaw);
      addC(st.x + backOff[0], st.z + backOff[1], 1.55);
    });
  }

  // ---------- 4 Interactive 3D Scenic Photo / Selfie Spots (Sakura Park, Pagoda, Tokyo Tower, Petalfall Station) ----------
  const photoSpots: SakuraPhotoSpot[] = [
    {
      id: 'sakura-park-photo',
      name: 'Sakura Park',
      subtitle: 'Cherry Blossom Grove',
      x: -73.5,
      y: groundAt(-73.5, -15.5),
      z: -15.5,
      playerYaw: 0.06,
      defaultPitch: -0.06,
      defaultDist: 4.5,
    },
    {
      id: 'pagoda-photo',
      name: 'Pagoda Temple',
      subtitle: 'Crimson Five-Story Pagoda',
      x: 99.0,
      y: groundAt(99.0, 50.5),
      z: 50.5,
      playerYaw: -PI * 0.72,
      defaultPitch: -0.14,
      defaultDist: 5.2,
    },
    {
      id: 'tokyo-tower-photo',
      name: 'Tokyo Tower',
      subtitle: 'Skyline Spire Viewpoint',
      x: -134.0,
      y: groundAt(-134.0, -225.0),
      z: -225.0,
      playerYaw: 0.08,
      defaultPitch: -0.22,
      defaultDist: 5.4,
    },
    {
      id: 'petalfall-station-photo',
      name: 'Petalfall Station',
      subtitle: 'Lantern Platform Memories',
      x: -84.5,
      y: 0.72,
      z: 226.5,
      playerYaw: PI * 0.5,
      defaultPitch: -0.05,
      defaultDist: 4.4,
    },
    ...(christmasEvent
      ? [
          {
            id: 'christmas-tree-photo',
            name: 'Christmas Tree Plaza',
            subtitle: 'Holiday Snow & Gift Tree',
            x: christmasEvent.treePosition.x + 6.4,
            y: 0.12,
            z: christmasEvent.treePosition.z - 5.2,
            playerYaw: 0.65,
            defaultPitch: -0.14,
            defaultDist: 5.4,
          },
        ]
      : []),
    ...socialExpansion.photoSpots,
    ...fishingArea.photoSpots,
  ];

  {
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const ringInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });
    const tripodMat = M(0x334155, 0.35, 0.78);
    const camBodyMat = M(0x111827, 0.42, 0.55);
    const camLensMat = M(0x38bdf8, 0.12, 0.85);
    const camLedMat = E(0xff6ea8, 1.8);

    const outerRingGeo = new THREE.RingGeometry(1.05, 1.24, 32);
    outerRingGeo.rotateX(-PI / 2);
    const innerRingGeo = new THREE.RingGeometry(0.68, 0.76, 28);
    innerRingGeo.rotateX(-PI / 2);
    const legGeo = new THREE.CylinderGeometry(0.018, 0.014, 1.38, 6);
    const headGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.1, 10);
    const bodyGeo = new THREE.BoxGeometry(0.28, 0.18, 0.15);
    const lensGeo = new THREE.CylinderGeometry(0.068, 0.072, 0.14, 12);
    lensGeo.rotateX(PI / 2);
    const ledGeo = new THREE.SphereGeometry(0.022, 8, 8);

    photoSpots.forEach((ps) => {
      const g = new THREE.Group();
      g.position.set(ps.x, ps.y, ps.z);
      g.rotation.y = ps.playerYaw;

      const outerRing = new THREE.Mesh(outerRingGeo, ringOuterMat);
      outerRing.position.y = 0.05;
      g.add(outerRing);

      const innerRing = new THREE.Mesh(innerRingGeo, ringInnerMat);
      innerRing.position.y = 0.055;
      g.add(innerRing);

      // Stylized 3D Camera Tripod placed cleanly to the front-right of the selfie pad
      const tripod = new THREE.Group();
      tripod.position.set(1.38, 0, 1.35);
      tripod.rotation.y = PI + 0.58;

      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * TAU;
        const leg = new THREE.Mesh(legGeo, tripodMat);
        leg.position.set(Math.cos(ang) * 0.18, 0.66, Math.sin(ang) * 0.18);
        leg.rotation.z = Math.cos(ang) * 0.22;
        leg.rotation.x = -Math.sin(ang) * 0.22;
        tripod.add(leg);
      }

      const head = new THREE.Mesh(headGeo, tripodMat);
      head.position.set(0, 1.34, 0);
      tripod.add(head);

      const body = new THREE.Mesh(bodyGeo, camBodyMat);
      body.position.set(0, 1.46, 0);
      tripod.add(body);

      const lens = new THREE.Mesh(lensGeo, camLensMat);
      lens.position.set(0, 1.46, 0.12);
      tripod.add(lens);

      const led = new THREE.Mesh(ledGeo, camLedMat);
      led.position.set(0.09, 1.52, 0.08);
      tripod.add(led);

      g.add(tripod);
      if (ADMIN_ONLY_PHOTO_SPOT_IDS.has(ps.id)) {
        g.visible = adminExpansionUnlocked;
        adminOnlyPhotoSpotGroups.push(g);
      }
      root.add(g);
    });
  }

  // ---------- flush 3-seater benches, streetlamps, lanterns, strings ----------
  {
    const bs: InstSpec[] = [];
    const bb: InstSpec[] = [];
    const bLeg: InstSpec[] = [];
    const bArm: InstSpec[] = [];
    BENCHES.forEach((b) => {
      const by = groundAt(b.x, b.z);
      // Wide 3.4m wooden 3-seater park bench so 3 players sit side-by-side comfortably!
      bs.push({ x: b.x, y: by + 0.5, z: b.z, ry: b.yaw, sx: 3.4, sy: 0.14, sz: 0.72 });
      const r = rot(0, -0.32, b.yaw);
      bb.push({ x: b.x + r[0], y: by + 0.9, z: b.z + r[1], ry: b.yaw, sx: 3.4, sy: 0.48, sz: 0.1 });
      // Cast-iron legs (left, center, right) & side armrests for sturdy 3-seater silhouette
      for (const lx of [-1.48, 0, 1.48]) {
        for (const lz of [-0.25, 0.25]) {
          const p = rot(lx, lz, b.yaw);
          bLeg.push({ x: b.x + p[0], y: by + 0.25, z: b.z + p[1], ry: b.yaw, sx: 0.08, sy: 0.5, sz: 0.08 });
        }
      }
      for (const lx of [-1.58, 1.58]) {
        const armP = rot(lx, 0, b.yaw);
        bArm.push({ x: b.x + armP[0], y: by + 0.72, z: b.z + armP[1], ry: b.yaw, sx: 0.08, sy: 0.07, sz: 0.68 });
      }
    });
    const benchIronMat = M(0x272b36, 0.42, 0.72);
    inst(BOX, WOODM, bs);
    inst(BOX, WOODM, bb);
    inst(BOX, benchIronMat, bLeg);
    inst(BOX, benchIronMat, bArm);

    const lb: InstSpec[] = [];
    const lp1: InstSpec[] = [];
    const lp2: InstSpec[] = [];
    const lco: InstSpec[] = [];
    const lpl: InstSpec[] = [];
    const lbar: InstSpec[] = [];
    const lcap: InstSpec[] = [];
    const lfin: InstSpec[] = [];
    const bulb: InstSpec[] = [];
    LAMPS.forEach((l) => {
      const x = l[0];
      const z = l[1];
      lb.push({ x, y: 0.3, z, sx: 0.42, sy: 0.6, sz: 0.42 }, { x, y: 0.68, z, sx: 0.3, sy: 0.16, sz: 0.3 });
      lp1.push({ x, y: 2.2, z, sx: 0.15, sy: 3.4, sz: 0.15 });
      lp2.push({ x, y: 4.6, z, sx: 0.09, sy: 2.2, sz: 0.09 });
      lco.push(
        { x, y: 1.1, z, sx: 0.24, sy: 0.14, sz: 0.24 },
        { x, y: 3.9, z, sx: 0.2, sy: 0.12, sz: 0.2 },
        { x, y: 5.65, z, sx: 0.17, sy: 0.1, sz: 0.17 },
      );
      lpl.push({ x, y: 5.78, z, sx: 0.52, sy: 0.1, sz: 0.52 });
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].forEach((a) => lbar.push({ x: x + a[0] * 0.46, y: 6.2, z: z + a[1] * 0.46, sx: 0.035, sy: 0.85, sz: 0.035 }));
      lcap.push({ x, y: 6.95, z, sx: 0.68, sy: 0.6, sz: 0.68 });
      lfin.push({ x, y: 7.34, z, sx: 0.09, sy: 0.09, sz: 0.09 });
      bulb.push({ x, y: 6.2, z, sx: 0.36, sy: 0.36, sz: 0.36 });
      GLOWP.push(x, 6.2, z);
    });
    const lm = M(0x3a3440, 0.45, 0.6);
    const gold = M(0xd9b45a, 0.35, 0.6);
    const stoneL = TM('stone_mossy', 0x8f8d97, 0.1, [1, 1], 0.9);
    inst(CYL, stoneL, lb);
    inst(CYL, lm, lp1);
    inst(CYL, lm, lp2);
    inst(CYL, gold, lco);
    inst(CYL, lm, lpl);
    inst(CYL, lm, lbar, false);
    inst(CONE, lm, lcap);
    inst(SPH, gold, lfin, false);
    inst(SPH, E(0xffe2a8, 2.2), bulb, false);

    const pools: InstSpec[] = LAMPS.map((l) => ({ x: l[0], y: 0.11, z: l[1], sx: 11, sy: 1, sz: 11, c: 0xffffff })).concat(
      POOLS.map((q) => ({ x: q.x, y: 0.11, z: q.z, sx: 8 * q.s, sy: 1, sz: 8 * q.s, c: 0x99663a })),
    );
    streetLampPoolMat = new THREE.MeshBasicMaterial({
      map: GL,
      color: 0xffb870,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    inst(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), streetLampPoolMat, pools, false);
    const lanternTexLoader = new THREE.TextureLoader();
    lanternTexLoader.setCrossOrigin('anonymous');
    const paperLanternTex = lanternTexLoader.load(PETALFALL_TEXTURE_SLOTS.paperLanternTex, (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.wrapS = THREE.RepeatWrapping;
      loaded.wrapT = THREE.ClampToEdgeWrapping;
      loaded.anisotropy = 4;
      loaded.needsUpdate = true;
    });
    paperLanternTex.colorSpace = THREE.SRGBColorSpace;
    paperLanternTex.wrapS = THREE.RepeatWrapping;
    paperLanternTex.wrapT = THREE.ClampToEdgeWrapping;
    paperLanternTex.anisotropy = 4;
    const lanternTintPalette = [0xffffff, 0xffe4ea, 0xfff1d6, 0xffd6e6];
    LAN.forEach((a, i) =>
      inst(
        SPH,
        new THREE.MeshBasicMaterial({
          map: paperLanternTex,
          color: lanternTintPalette[i % lanternTintPalette.length],
        }),
        a,
        false,
      ),
    );
    streetGlowPoints = gp(GLOWP, 3.2, 0xffc78a);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(STR, 3));
    root.add(ns(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x2a1a22 }))));
  }

  // ---------- Hospital PVP Bot Spawn Points (strictly inside Sakura General Hospital) ----------
  const botSpawnPoints: THREE.Vector3[] = [
    new THREE.Vector3(0, 0, 384),       // Front Entrance Canopy
    new THREE.Vector3(-22, 0, 355),     // West Courtyard
    new THREE.Vector3(24, 0, 358),      // East Courtyard
    new THREE.Vector3(-75, 0, 368),     // West Parking Lot
    new THREE.Vector3(0, 0, 408),       // Main Lobby
    new THREE.Vector3(-68, 0, 418),     // Cafeteria
    new THREE.Vector3(64, 0, 416),      // ER Ward
    new THREE.Vector3(0, 0, 446),       // Main Corridor Central
    new THREE.Vector3(-56, 0, 446),     // West Corridor
    new THREE.Vector3(56, 0, 446),      // East Corridor
    new THREE.Vector3(0, 0, 526),       // Central Hospital Garden
    new THREE.Vector3(122, 0, 418),     // East Ambulance Bay
    new THREE.Vector3(0, 0, 578),       // Rear Annex Path
    new THREE.Vector3(-68, 17, 456),    // Rooftop Helipad Wing
  ];

  // ---------- Physics & Queries ----------
  const ugWalk = (x: number, z: number) => inRect(x, z, UGPLAT) || inRect(x, z, UGSTAIR);

  const getGroundHeightAt = (x: number, z: number, currentY = 0): number => {
    if (inRect(x, z, UGSTAIR) && (currentY < -0.5 || x >= UGHOLE.x0)) return stairY(x);
    const th = metroTrackHeightAt(x, z, currentY);
    if (currentY < -0.5 && inRect(x, z, UGPLAT)) {
      if (th !== null && Math.abs(th - currentY) < Math.abs(UGSTAIR.yb - currentY) - 0.3) return th;
      return UGSTAIR.yb;
    }
    const sh = surfAt(x, z, currentY);
    if (sh !== null && th !== null) {
      if (sh > th && sh - currentY <= 1.2) return sh;
      return Math.abs(sh - currentY) <= Math.abs(th - currentY) ? sh : th;
    }
    if (sh !== null) return sh;
    if (th !== null) return th;
    if (adminExpansionUnlocked) {
      const dockH = fishingArea.getDockGroundHeight(x, z);
      if (dockH !== null) return dockH;
    }
    return groundAt(x, z);
  };

  const resolveHorizontalCollision = (
    pos: THREE.Vector3,
    radius: number,
    _entityHeight = 1.9,
  ): void => {
    // World outer bounds: regular players stay within public Sakura City; Admin can explore eastern expansion zones
    pos.x = clamp(pos.x, -438, adminExpansionUnlocked ? 735 : EASTERN_EXPANSION_PUBLIC_MAX_X);
    pos.z = clamp(pos.z, -284, 785);

    const onMetroTrack = metroTrackHeightAt(pos.x, pos.z, pos.y) !== null;

    // Underground clamping (allow running smoothly along the underground Metro track tunnel!)
    if (pos.y < -0.5) {
      if (!ugWalk(pos.x, pos.z) && !onMetroTrack) {
        pos.x = clamp(pos.x, UGPLAT.x0 + radius, UGSTAIR.x1 - radius);
        if (pos.x > UGPLAT.x1) {
          pos.z = clamp(pos.z, UGSTAIR.z0 + radius, UGSTAIR.z1 - radius);
        } else {
          pos.z = clamp(pos.z, UGPLAT.z0 + radius, UGPLAT.z1 - radius);
        }
      }
      return;
    }

    // While running on top of the Metro track deck, skip under-viaduct pillars and tunnel portal walls
    if (onMetroTrack) return;

    // River & Lake water barriers (when near ground level)
    if (pos.y < 2.2) {
      if (Math.abs(pos.z - 135) < 7.5 + radius && Math.abs(pos.x) > 6.8) {
        pos.z = pos.z < 135 ? 135 - 7.5 - radius : 135 + 7.5 + radius;
      }
      const lakeDx = pos.x - 200;
      const lakeDz = pos.z - 100;
      const lakeDist = Math.hypot(lakeDx, lakeDz);
      const minLake = 58 + radius;
      if (lakeDist < minLake && lakeDist > 0.001) {
        pos.x = 200 + (lakeDx / lakeDist) * minLake;
        pos.z = 100 + (lakeDz / lakeDist) * minLake;
      }
      if (adminExpansionUnlocked) {
        fishingArea.resolveLakeBarrier(pos, radius);
      }
    }

    const onRooftop = pos.y > 10;

    // AABB BOXES push-out
    for (let i = 0; i < BOXES.length; i++) {
      const b = BOXES[i];
      if (b.r) {
        if (!onRooftop) continue;
      } else {
        if (pos.y >= b.h - 0.25) continue;
      }
      const closestX = clamp(pos.x, b.x0, b.x1);
      const closestZ = clamp(pos.z, b.z0, b.z1);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box: push out along nearest face
          const dLeft = Math.abs(pos.x - b.x0);
          const dRight = Math.abs(b.x1 - pos.x);
          const dFront = Math.abs(pos.z - b.z0);
          const dBack = Math.abs(b.z1 - pos.z);
          const minD = Math.min(dLeft, dRight, dFront, dBack);
          if (minD === dLeft) pos.x = b.x0 - radius;
          else if (minD === dRight) pos.x = b.x1 + radius;
          else if (minD === dFront) pos.z = b.z0 - radius;
          else pos.z = b.z1 + radius;
        }
      }
    }

    // Circle colliders (trees, pillars, fountain, ponds)
    if (!onRooftop) {
      for (let i = 0; i < CIRC.length; i++) {
        const c = CIRC[i];
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const minDist = c.r + radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          pos.x = c.x + (dx / dist) * minDist;
          pos.z = c.z + (dz / dist) * minDist;
        }
      }
    }
  };

  const raycastBoxSlab = (
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    maxDist: number,
  ): number => {
    let tmin = 0;
    let tmax = maxDist;

    if (Math.abs(dx) < 1e-7) {
      if (ox < minX || ox > maxX) return maxDist;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - ox) * inv;
      let t2 = (maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return maxDist;
    }

    if (Math.abs(dy) < 1e-7) {
      if (oy < minY || oy > maxY) return maxDist;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - oy) * inv;
      let t2 = (maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return maxDist;
    }

    if (Math.abs(dz) < 1e-7) {
      if (oz < minZ || oz > maxZ) return maxDist;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - oz) * inv;
      let t2 = (maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return maxDist;
    }

    return tmin > 0.05 ? tmin : maxDist;
  };

  const raycastWorldDistance = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): number => {
    let best = maxDist;
    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;

    // Ground plane y = 0
    if (dy < -1e-5 && oy > 0) {
      const t = -oy / dy;
      if (t > 0.05 && t < best) best = t;
    }

    for (let i = 0; i < BOXES.length; i++) {
      const b = BOXES[i];
      const minY = b.r ? 17 : 0;
      const maxY = b.r ? 20.5 : b.h;
      const t = raycastBoxSlab(ox, oy, oz, dx, dy, dz, b.x0, b.x1, minY, maxY, b.z0, b.z1, best);
      if (t < best) best = t;
    }

    for (let i = 0; i < RAY_SOLIDS.length; i++) {
      const s = RAY_SOLIDS[i];
      const t = raycastBoxSlab(ox, oy, oz, dx, dy, dz, s.minX, s.maxX, s.minY, s.maxY, s.minZ, s.maxZ, best);
      if (t < best) best = t;
    }

    return best;
  };

  const isCameraBlocked = (x: number, y: number, z: number): boolean =>
    BOXES.some((b) => {
      if (b.r) return y > 16.5 && y < 21 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
      return y < b.h + 0.4 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
    });

  const getEscalatorPush = (
    x: number,
    y: number,
    z: number,
  ): { dx: number; dz: number } | null => {
    if (y < -0.5) return null;
    for (const r2 of SURF) {
      if (!r2.esc || x < r2.x0 || x > r2.x1 || z < r2.z0 || z > r2.z1) continue;
      const a0 = r2.a0 ?? 0;
      const a1 = r2.a1 ?? 1;
      const tt = clamp(((r2.ax === 'x' ? x : z) - a0) / (a1 - a0), 0, 1);
      const expectedY = (r2.b ?? 0) + ((r2.H ?? 0) - (r2.b ?? 0)) * tt;
      if (Math.abs(y - expectedY) > 1.8) continue;
      return { dx: (r2.dx ?? 0) * 1.9, dz: (r2.dz ?? 0) * 1.9 };
    }
    return null;
  };

  const getZoneName = (
    x: number,
    y: number,
    z: number,
    isRidingMetro: boolean,
  ): string => {
    if (isRidingMetro) return 'Sakura Metro Line';
    if (isInHospitalPvpZone(x, z)) {
      if (y > 14) return 'Hospital Rooftop & Helipad';
      if (z < 396) return 'Hospital Courtyard';
      if (z >= 560) return 'Hospital Rear Annex';
      if (x > -30 && x < 30 && z < 440) return 'Hospital Main Lobby';
      if (x <= -30 && z < 440) return 'Hospital Cafeteria';
      if (x >= 30 && z < 440) return 'Hospital ER Wing';
      if (x > -30 && x < 30 && z >= 500) return 'Hospital Central Garden';
      if (z >= 512) return x < 0 ? 'ICU & Surgery Wing' : 'OT-2 & Maternity';
      return x < 0 ? 'Hospital Wards & Pharmacy' : 'Lab · X-Ray · MRI';
    }
    if (y < -0.5) return 'Shibuya Underground Metro';
    if (x < -310 && z < -60) return 'Shibuya Crossing';
    if (x > -185 && x < -95 && z < -200) return 'Tokyo Tower Plaza';
    if (x > -185 && x < -95 && z < -65) return 'IMAX Entertainment District';
    if (x > -80 && x < 80 && z < -110) return 'Matsuri Mela Grounds';
    if (x > 105 && x < 215 && z < -95) return 'Garba Mahotsav Ground';
    if (x > 215 && z < -220) return 'Waterfall Gorge & Shrine';
    if (x > 80 && x < 155 && z > 25 && z < 105) return 'Pagoda & Temple';
    if (x > -105 && x < -45 && z > -60 && z < -10) return 'Sakura Park';
    if (isInFishingAreaZone(x, z)) return 'Petalfall Fishing Pier';
    if (isNearMeadowSwing(x, z)) return 'Quiet Meadow Swing';
    if (isInSolitudeMeadowZone(x, z)) return 'Solitude Grass Meadow';
    if (isInFireCampZone(x, z)) return 'Sakura Fire Camp';
    const pfZone = getPetalfallZoneName(x, z);
    if (pfZone) return pfZone;
    if (z > 140 && z < 336) return 'Hospital Avenue';
    return 'Sakura Village Centre';
  };

  // ---------- Metro riding helpers ----------
  const findNearMetroCar = (x: number, y: number, z: number): number => {
    let bi = -1;
    let bd = 1e9;
    metro.cars.forEach((c, i) => {
      if (Math.abs(c.position.y + 0.5 - y) > 3.5) return;
      const d = Math.hypot(x - c.position.x, z - c.position.z);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    return bd < 15 ? bi : -1;
  };

  const setMetroCarInterior = (carIdx: number, inside: boolean): void => {
    const c = metro.cars[carIdx];
    if (!c) return;
    if (c.userData.outer) c.userData.outer.visible = !inside;
    if (c.userData.inner) c.userData.inner.visible = inside;
  };

  const getMetroCarTransform = (carIdx: number) => {
    const c = metro.cars[carIdx];
    if (!c) return null;
    return {
      x: c.position.x,
      y: c.position.y,
      z: c.position.z,
      ry: c.rotation.y,
      rx: c.rotation.x,
    };
  };

  const getMetroExitTransform = (carIdx: number) => {
    const cc = metro.cars[carIdx] || metro.cars[0];
    let st = ST[0];
    let sd = 1e9;
    ST.forEach((s) => {
      const d = Math.hypot(s.x - cc.position.x, s.z - cc.position.z);
      if (d < sd) {
        sd = d;
        st = s;
      }
    });
    if (st.ug) {
      return {
        x: UGPLAT.x0 + 1.9,
        y: UGSTAIR.yb,
        z: clamp(cc.position.z, UGPLAT.z0 + 1, UGPLAT.z1 - 1),
        yaw: -PI / 2,
        stationName: st.n,
        isUnderground: true,
      };
    }
    if (st.pr) {
      const pr = st.pr;
      const ax = st.ax === 'x';
      return {
        x: ax ? clamp(cc.position.x, pr.x0 + 1, pr.x1 - 1) : (pr.x0 + pr.x1) / 2,
        y: st.y + 0.5,
        z: ax ? (pr.z0 + pr.z1) / 2 : clamp(cc.position.z, pr.z0 + 1, pr.z1 - 1),
        yaw: PI,
        stationName: st.n,
        isUnderground: false,
      };
    }
    return {
      x: st.ex ?? 6,
      y: 0,
      z: st.ez ?? 36,
      yaw: PI,
      stationName: st.n,
      isUnderground: false,
    };
  };

  const getMetroState = () => {
    const prevStop = STOPS[(metro.nxt + STOPS.length - 1) % STOPS.length];
    const head = metro.cars[0];
    return {
      speed: metro.speed,
      dwell: metro.dwell,
      currentStationName: prevStop.s.n,
      headX: head ? head.position.x : 0,
      headZ: head ? head.position.z : 62,
    };
  };

  // Detect moving Metro train hitting a player standing/running on the tracks & launch them off the patri
  const checkMetroTrainHit = (pos: THREE.Vector3) => {
    if (metro.speed < 1.2) return null;
    for (let i = 0; i < metro.cars.length; i++) {
      const car = metro.cars[i];
      // Vertical overlap with train body (car.position.y is trackY - 0.5, roof is ~+4.1)
      if (pos.y < car.position.y - 0.5 || pos.y > car.position.y + 3.9) continue;
      const dx = pos.x - car.position.x;
      const dz = pos.z - car.position.z;
      if (dx * dx + dz * dz > 7.4 * 7.4) continue;

      const ry = car.rotation.y;
      const cosR = Math.cos(ry);
      const sinR = Math.sin(ry);
      // Local forward (+Z) and right (+X) in world XZ
      const localX = dx * cosR - dz * sinR;
      const localZ = dx * sinR + dz * cosR;
      if (Math.abs(localZ) < 6.25 && Math.abs(localX) < 2.05) {
        const rightX = cosR;
        const rightZ = -sinR;
        const fwdX = sinR;
        const fwdZ = cosR;

        // Prefer knocking player off the open drop side (not back onto a station platform)
        let sideSign = localX >= 0 ? 1 : -1;
        const plusClear = surfAt(car.position.x + rightX * 3.8, car.position.z + rightZ * 3.8, pos.y) === null;
        const minusClear = surfAt(car.position.x - rightX * 3.8, car.position.z - rightZ * 3.8, pos.y) === null;
        if (sideSign > 0 && !plusClear && minusClear) sideSign = -1;
        else if (sideSign < 0 && !minusClear && plusClear) sideSign = 1;

        const impactX = pos.x;
        const impactY = pos.y + 1.0;
        const impactZ = pos.z;

        // Immediately clear player outside the 2.45m track deck edge so they drop off the elevated patri
        const targetLocalX = sideSign * 2.9;
        const shift = targetLocalX - localX;
        pos.x += rightX * shift;
        pos.z += rightZ * shift;
        pos.y += 0.35;

        const sideSpeed = 14.5 + metro.speed * 0.45;
        const fwdSpeed = metro.speed * 0.55;
        const upSpeed = 7.6 + metro.speed * 0.22;

        return {
          pushX: rightX * sideSign * sideSpeed + fwdX * fwdSpeed,
          pushY: upSpeed,
          pushZ: rightZ * sideSign * sideSpeed + fwdZ * fwdSpeed,
          impactX,
          impactY,
          impactZ,
          speed: metro.speed,
        };
      }
    }
    return null;
  };

  // ---------- Static Minimap Base Canvas (covers Sakura Village, Fire Camp, Far Meadow & Hospital PVP) ----------
  const MAP_W = 280;
  const MAP_H = 340;
  const MAP_X_MIN = -450;
  const MAP_X_MAX = 755;
  const MAP_Z_MIN = -310;
  const MAP_Z_MAX = 710;
  const MS = Math.min(MAP_W / (MAP_X_MAX - MAP_X_MIN), MAP_H / (MAP_Z_MAX - MAP_Z_MIN));
  const mapOffX = (MAP_W - (MAP_X_MAX - MAP_X_MIN) * MS) / 2;
  const mapOffZ = (MAP_H - (MAP_Z_MAX - MAP_Z_MIN) * MS) / 2;
  const mx = (x: number) => (x - MAP_X_MIN) * MS + mapOffX;
  const mz = (z: number) => (z - MAP_Z_MIN) * MS + mapOffZ;

  const statC = cvs(MAP_W, MAP_H);
  {
    const x = statC.getContext('2d')!;
    x.fillStyle = '#1b2f24';
    x.fillRect(0, 0, MAP_W, MAP_H);

    // River & Lake
    x.fillStyle = '#2d7290';
    x.fillRect(0, mz(128), MAP_W, 14 * MS);
    x.beginPath();
    x.arc(mx(200), mz(100), 60 * MS, 0, TAU);
    x.fill();

    // Roads + Hospital Avenue
    x.fillStyle = '#737688';
    ROADS.forEach((r) =>
      x.fillRect(mx(r[2] - r[0] / 2), mz(r[3] - r[1] / 2), Math.max(1.5, r[0] * MS), Math.max(1.5, r[1] * MS)),
    );
    x.fillRect(mx(-6), mz(160), Math.max(2, 12 * MS), 185 * MS);

    // Village Districts
    x.fillStyle = '#7a6048';
    x.fillRect(mx(-75), mz(-239), 150 * MS, 120 * MS);
    x.fillStyle = '#5a2a6a';
    x.fillRect(mx(112), mz(-200), 96 * MS, 96 * MS);
    x.fillStyle = '#364d74';
    x.fillRect(mx(-178), mz(-180), 76 * MS, 78 * MS);
    x.fillStyle = '#5b397c';
    x.fillRect(mx(CX - 56), mz(-290), 112 * MS, 198 * MS);
    x.fillStyle = '#c9462a';
    x.fillRect(mx(-166), mz(-280), 62 * MS, 56 * MS);
    x.fillStyle = '#4a9ab8';
    x.beginPath();
    x.arc(mx(262), mz(-262), 13 * MS, 0, TAU);
    x.fill();

    // Hospital PVP Zone highlight (crimson combat perimeter)
    x.fillStyle = 'rgba(239, 68, 68, 0.28)';
    x.fillRect(mx(-150), mz(336), 300 * MS, 354 * MS);
    x.strokeStyle = '#ff3b5c';
    x.lineWidth = 2;
    x.strokeRect(mx(-150), mz(336), 300 * MS, 354 * MS);
    // Hospital main footprint
    x.fillStyle = '#dbeafe';
    x.fillRect(mx(-110), mz(396), 220 * MS, 164 * MS);
    x.fillStyle = '#2f7d3a';
    x.fillRect(mx(-30), mz(500), 60 * MS, 60 * MS);

    // Metro curve
    x.strokeStyle = '#ff7aa8';
    x.lineWidth = 1.6;
    x.setLineDash([4, 3]);
    x.beginPath();
    for (let i = 0; i < 240; i++) {
      const p = TK.getPointAt(i / 240);
      if (i) x.lineTo(mx(p.x), mz(p.z));
      else x.moveTo(mx(p.x), mz(p.z));
    }
    x.closePath();
    x.stroke();
    x.setLineDash([]);

    // Stations
    ST.forEach((s) => {
      x.fillStyle = '#4fe3c1';
      x.fillRect(mx(s.x) - 2.5, mz(s.z) - 2.5, 5, 5);
    });

    // Sakura Cycle Stands (teal-emerald ring markers)
    cycleStands.forEach((st) => {
      x.fillStyle = '#2dd4bf';
      x.beginPath();
      x.arc(mx(st.x), mz(st.z), 2.8, 0, TAU);
      x.fill();
      x.strokeStyle = '#0f172a';
      x.lineWidth = 1;
      x.stroke();
    });

    // Scenic Photo Spots (pink-gold camera pins — admin-only pins drawn dynamically in drawMinimap)
    photoSpots.forEach((ps) => {
      if (ADMIN_ONLY_PHOTO_SPOT_IDS.has(ps.id)) return;
      x.fillStyle = '#f472b6';
      x.beginPath();
      x.arc(mx(ps.x), mz(ps.z), 3.1, 0, TAU);
      x.fill();
      x.strokeStyle = '#fef08a';
      x.lineWidth = 1.2;
      x.stroke();
    });

    // Labels
    x.fillStyle = '#f8fafc';
    x.font = 'bold 8px sans-serif';
    x.textAlign = 'center';
    (
      [
        ['SHIBUYA', CX, -195],
        ['IMAX', -140, -112],
        ['MELA', 0, -180],
        ['GARBA', GX, -150],
        ['VILLAGE', 0, 12],
        ['TOWER', -135, -252],
        ['FALLS', 262, -230],
      ] as Array<[string, number, number]>
    ).forEach((a) => x.fillText(a[0], mx(a[1]), mz(a[2])));

    // Petalfall Memorial District (Station, Memory Wall, Empty Bench)
    x.fillStyle = '#4a2442';
    x.fillRect(mx(-118), mz(196), 38 * MS, 64 * MS);
    x.fillStyle = '#7c2d5e';
    x.fillRect(mx(-66), mz(182), 36 * MS, 20 * MS);
    x.beginPath();
    x.arc(mx(-48), mz(258), 13 * MS, 0, TAU);
    x.fill();
    x.fillStyle = '#9ca3af';
    x.fillRect(mx(-84), mz(224), 78 * MS, Math.max(2, 8 * MS));
    x.fillStyle = '#f9a8d4';
    x.font = 'bold 7px sans-serif';
    x.fillText('PETALFALL', mx(-74), mz(227));

    x.fillStyle = '#fecaca';
    x.font = 'bold 9px sans-serif';
    x.fillText('⚔ HOSPITAL PVP', mx(0), mz(375));
    x.fillStyle = '#1e3a8a';
    x.font = 'bold 8px sans-serif';
    x.fillText('SAKURA HOSPITAL', mx(0), mz(465));
  }

  const drawMinimap = (
    canvas: HTMLCanvasElement,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    botCoords: Array<{ x: number; z: number }>,
  ) => {
    if (canvas.width !== MAP_W || canvas.height !== MAP_H) {
      canvas.width = MAP_W;
      canvas.height = MAP_H;
    }
    const c2 = canvas.getContext('2d');
    if (!c2) return;
    c2.drawImage(statC, 0, 0);

    // Draw Admin-Only expansion zones dynamically so regular players never see them until made public
    if (adminExpansionUnlocked) {
      // Sakura Fire Camp
      c2.fillStyle = 'rgba(251, 146, 60, 0.35)';
      c2.beginPath();
      c2.arc(mx(FIRE_CAMP_POS.x), mz(FIRE_CAMP_POS.z), 18 * MS, 0, TAU);
      c2.fill();
      c2.strokeStyle = '#fb923c';
      c2.lineWidth = 1.5;
      c2.stroke();
      c2.fillStyle = '#fde68a';
      c2.beginPath();
      c2.arc(mx(FIRE_CAMP_POS.x), mz(FIRE_CAMP_POS.z), 2.8, 0, TAU);
      c2.fill();
      c2.fillStyle = '#fed7aa';
      c2.font = 'bold 7px sans-serif';
      c2.textAlign = 'center';
      c2.fillText('🔥 FIRE CAMP', mx(FIRE_CAMP_POS.x), mz(FIRE_CAMP_POS.z) + 12);

      // Quiet Meadow Swing
      c2.fillStyle = 'rgba(74, 222, 128, 0.28)';
      c2.beginPath();
      c2.arc(mx(MEADOW_CENTER.x), mz(MEADOW_CENTER.z), 125 * MS, 0, TAU);
      c2.fill();
      c2.strokeStyle = '#4ade80';
      c2.lineWidth = 1.4;
      c2.stroke();
      c2.fillStyle = '#bbf7d0';
      c2.beginPath();
      c2.arc(mx(MEADOW_SWING_POS.x), mz(MEADOW_SWING_POS.z), 3.1, 0, TAU);
      c2.fill();
      c2.fillStyle = '#dcfce7';
      c2.font = 'bold 7px sans-serif';
      c2.fillText('🌿 SWING', mx(MEADOW_SWING_POS.x), mz(MEADOW_SWING_POS.z) + 12);

      // Petalfall Fishing Pond & Pier
      c2.fillStyle = 'rgba(56, 189, 248, 0.42)';
      c2.beginPath();
      c2.ellipse(mx(FISHING_LAKE_POS.x), mz(FISHING_LAKE_POS.z), FISHING_LAKE_RX * MS, FISHING_LAKE_RZ * MS, 0, 0, TAU);
      c2.fill();
      c2.strokeStyle = '#38bdf8';
      c2.lineWidth = 1.4;
      c2.stroke();
      c2.fillStyle = '#fbbf24';
      c2.fillRect(mx(FISHING_DOCK_POS.x) - 3.5, mz(FISHING_DOCK_POS.z) - 2, 7, 4);
      c2.fillStyle = '#bae6fd';
      c2.font = 'bold 7px sans-serif';
      c2.fillText('🎣 FISHING', mx(FISHING_LAKE_POS.x), mz(FISHING_LAKE_POS.z) + 12);

      // Admin-only photo spot pins
      for (let i = 0; i < photoSpots.length; i++) {
        const ps = photoSpots[i];
        if (!ADMIN_ONLY_PHOTO_SPOT_IDS.has(ps.id)) continue;
        c2.fillStyle = '#f472b6';
        c2.beginPath();
        c2.arc(mx(ps.x), mz(ps.z), 3.1, 0, TAU);
        c2.fill();
        c2.strokeStyle = '#fef08a';
        c2.lineWidth = 1.2;
        c2.stroke();
      }
    }

    // Draw Hospital PVP Bots
    for (let i = 0; i < botCoords.length; i++) {
      const b = botCoords[i];
      c2.fillStyle = '#ff2d55';
      c2.beginPath();
      c2.arc(mx(b.x), mz(b.z), 3, 0, TAU);
      c2.fill();
      c2.strokeStyle = '#fff';
      c2.lineWidth = 0.8;
      c2.stroke();
    }

    // Draw Metro Train Head
    if (metro.cars[0]) {
      c2.fillStyle = '#ffec6a';
      c2.strokeStyle = '#111';
      c2.lineWidth = 1;
      c2.beginPath();
      c2.arc(mx(metro.cars[0].position.x), mz(metro.cars[0].position.z), 3.2, 0, TAU);
      c2.fill();
      c2.stroke();
    }

    // Draw Player Arrow
    c2.save();
    c2.translate(mx(playerX), mz(playerZ));
    c2.rotate(-playerYaw);
    c2.fillStyle = '#38bdf8';
    c2.strokeStyle = '#ffffff';
    c2.lineWidth = 1.4;
    c2.beginPath();
    c2.moveTo(0, -6.5);
    c2.lineTo(4.5, 5.5);
    c2.lineTo(0, 3);
    c2.lineTo(-4.5, 5.5);
    c2.closePath();
    c2.fill();
    c2.stroke();
    c2.restore();
  };

  // ---------- Animated World Loop ----------
  let ledTimer = 0;
  let lastSunSnapX = Number.NaN;
  let lastSunSnapZ = Number.NaN;
  let lastSunOffX = Number.NaN;
  let lastSunOffY = Number.NaN;
  let lastSunOffZ = Number.NaN;
  let lastSkyScale = 1;
  const update = (
    dt: number,
    elapsed: number,
    camPos: THREE.Vector3,
    sunLight?: THREE.DirectionalLight,
    options?: {
      worldAnimations?: 'minimal' | 'normal' | 'full';
      inPvpZone?: boolean;
      pvpBoost?: boolean;
      farDistance?: number;
      shadowsEnabled?: boolean;
      dayFactor?: number;
      sunOffset?: { x: number; y: number; z: number };
    },
  ) => {
    const animLevel = options?.worldAnimations ?? 'full';
    const pvpTrim = Boolean(options?.pvpBoost && options?.inPvpZone);

    updateMetro(dt);

    if (!pvpTrim) {
      // Tram
      tramX += tramDirection * 10 * dt;
      if (tramX >= 150) {
        tramX = 150;
        tramDirection = -1;
      } else if (tramX <= -150) {
        tramX = -150;
        tramDirection = 1;
      }
      TRAM.position.x = tramX;
      TRAM.rotation.y = tramDirection * (PI / 2);

      // Road vehicles
      for (let i = 0; i < autos.length; i++) {
        const a = autos[i];
        const len = Math.abs(a.l.b - a.l.a);
        a.p = (a.p + (a.l.sp * dt) / len) % 1;
        const x = a.l.a + (a.l.b - a.l.a) * a.p;
        a.g.position.set(x, 0, a.l.f);
        a.g.rotation.y = a.l.b > a.l.a ? PI / 2 : -PI / 2;
      }

      // Waterfall & Escalator UV scroll
      if (animLevel !== 'minimal') {
        for (let i = 0; i < WFS.length; i++) {
          WFS[i].offset.y = (elapsed * 1.1) % 1;
        }
        for (let i = 0; i < ESCT.length; i++) {
          ESCT[i].offset.y = (elapsed * 1.6) % 1;
        }
      }

      // Blinking Tokyo Tower beacon
      if (BLINK) {
        const mat = BLINK.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = Math.sin(elapsed * 3.5) > 0 ? 3.2 : 0.4;
      }

      // Refresh animated IMAX billboard & Shibuya LED screens (skip on minimal/low to avoid GPU upload hitches)
      if (animLevel !== 'minimal') {
        const ledInterval = animLevel === 'normal' ? 1.0 : 0.28;
        ledTimer += dt;
        if (ledTimer > ledInterval) {
          ledTimer = 0;
          drawBB(elapsed);
          for (let i = 0; i < LEDS.length; i++) LEDS[i](elapsed);
        }
      }
    }

    // Hospital & district animations (distance-culled per landmark for mobile FPS!)
    if (options?.inPvpZone || animLevel !== 'minimal') {
      for (let i = 0; i < HOSP_ANIM.length; i++) {
        HOSP_ANIM[i](dt, elapsed, camPos.x, camPos.z);
      }
    }

    // Keep sky domes & stars inside camera.far even at aggressive low-end draw distances
    const farDist = options?.farDistance ?? 2200;
    const desiredSkyScale = farDist < 1250 ? Math.max(0.2, (farDist * 0.86) / 1100) : 1;
    if (Math.abs(desiredSkyScale - lastSkyScale) > 0.005) {
      lastSkyScale = desiredSkyScale;
      sky.scale.setScalar(desiredSkyScale);
      skyDay.scale.setScalar(desiredSkyScale);
      starsField.scale.setScalar(desiredSkyScale);
    }
    const skyY = PANO ? -60 * desiredSkyScale : camPos.y;
    sky.position.set(camPos.x, skyY, camPos.z);
    skyDay.position.set(camPos.x, skyY, camPos.z);
    starsField.position.set(camPos.x, 0, camPos.z);

    // Smooth real-time Day <-> Night visual crossfade (pano_day_fuji <-> pano_night_fuji)
    const dayFactor = options?.dayFactor ?? 0;
    christmasEvent?.update(dt, elapsed, camPos.x, camPos.z, dayFactor, animLevel);
    if (adminExpansionUnlocked) {
      socialExpansion.update(dt, elapsed, camPos.x, camPos.z, dayFactor, animLevel);
      fishingArea.update(dt, elapsed, camPos.x, camPos.z, dayFactor, animLevel);
    }
    skyDay.visible = dayFactor > 0.01;
    skyDayMat.opacity = dayFactor;
    sky.visible = dayFactor < 0.995;

    const nightVis = Math.max(0, 1 - dayFactor * 1.25);
    starsField.visible = nightVis > 0.02;
    starsMat.opacity = nightVis * 0.85;
    for (let i = 0; i < nightCloudSprites.length; i++) {
      nightCloudSprites[i].visible = nightVis > 0.05;
    }

    if (streetLampPoolMat) {
      streetLampPoolMat.opacity = 0.5 * nightVis;
    }
    if (streetGlowPoints) {
      streetGlowPoints.visible = nightVis > 0.08;
      const gMat = streetGlowPoints.material as THREE.PointsMaterial;
      gMat.opacity = nightVis;
    }

    const wantDayEnv = dayFactor >= 0.5;
    if (wantDayEnv !== activeEnvIsDay) {
      if (wantDayEnv && dayEnvTex) {
        applyEnv(dayEnvTex);
        activeEnvIsDay = true;
      } else if (!wantDayEnv && nightEnvTex) {
        applyEnv(nightEnvTex);
        activeEnvIsDay = false;
      }
    }

    // Keep directional sunlight tracking player area & real-time sun arc
    if (sunLight && options?.shadowsEnabled !== false) {
      const sOff = options?.sunOffset ?? SUNOFF;
      const snapX = Math.round(camPos.x / 2) * 2;
      const snapZ = Math.round(camPos.z / 2) * 2;
      const offChanged =
        Math.abs(sOff.x - lastSunOffX) > 1.5 ||
        Math.abs(sOff.y - lastSunOffY) > 1.5 ||
        Math.abs(sOff.z - lastSunOffZ) > 1.5;
      if (snapX !== lastSunSnapX || snapZ !== lastSunSnapZ || offChanged) {
        lastSunSnapX = snapX;
        lastSunSnapZ = snapZ;
        lastSunOffX = sOff.x;
        lastSunOffY = sOff.y;
        lastSunOffZ = sOff.z;
        sunLight.position.set(snapX + sOff.x, sOff.y, snapZ + sOff.z);
        sunLight.target.position.set(snapX, 0, snapZ);
        sunLight.target.updateMatrixWorld();
      }
    }
  };

  const findNearestBench = (
    x: number,
    y: number,
    z: number,
    maxDist = 3.6,
  ): SakuraBenchSpot | null => {
    let best: SakuraBenchSpot | null = null;
    let bestNormSq = Infinity;
    for (let i = 0; i < interactiveBenches.length; i++) {
      const b = interactiveBenches[i];
      if (!adminExpansionUnlocked && adminOnlyBenchIds.has(b.id)) continue;
      if (Math.abs(y - b.y) > 2.4) continue;
      const limitDist = Math.max(maxDist, b.interactRadius ?? maxDist);
      const dx = x - b.x;
      const dz = z - b.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= limitDist * limitDist) {
        // Prefer closest actual seat when overlapping or inside large circles like Fire Camp
        let minSeatSq = dSq;
        for (let s = 0; s < b.seats.length; s++) {
          const seat = b.seats[s];
          const sSq = (x - seat.x) * (x - seat.x) + (z - seat.z) * (z - seat.z);
          if (sSq < minSeatSq) minSeatSq = sSq;
        }
        if (minSeatSq < bestNormSq) {
          bestNormSq = minSeatSq;
          best = b;
        }
      }
    }
    return best;
  };

  const findNearestCycleStand = (
    x: number,
    y: number,
    z: number,
    maxDist = 5.2,
  ): SakuraCycleStand | null => {
    let best: SakuraCycleStand | null = null;
    let bestDistSq = maxDist * maxDist;
    for (let i = 0; i < cycleStands.length; i++) {
      const st = cycleStands[i];
      if (Math.abs(y - st.y) > 2.8) continue;
      const dx = x - st.x;
      const dz = z - st.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = st;
      }
    }
    return best;
  };

  const getCycleStandBayPose = (
    standId: string,
    bayIndex: number,
  ): SakuraCycleStandBayPose | null => {
    const entry = cycleStandBays.get(standId);
    if (!entry) return null;
    const clampedIdx = Math.max(0, Math.min(entry.bayOffsets.length - 1, bayIndex));
    const bxOff = entry.bayOffsets[clampedIdx];
    const bzOff = 0.02;
    const cosY = Math.cos(entry.stand.yaw);
    const sinY = Math.sin(entry.stand.yaw);
    return {
      x: entry.stand.x + bxOff * cosY + bzOff * sinY,
      y: entry.stand.y + 0.14,
      z: entry.stand.z - bxOff * sinY + bzOff * cosY,
      yaw: entry.stand.yaw + (clampedIdx - 1) * 0.08,
      bayIndex: clampedIdx,
    };
  };

  const setCycleStandBayVisible = (
    standId: string,
    bayIndex: number,
    visible: boolean,
  ): void => {
    const entry = cycleStandBays.get(standId);
    if (!entry) return;
    const bike = entry.bikes[bayIndex];
    if (bike) bike.visible = visible;
  };

  const findBestCycleStandBay = (
    standId: string,
    px: number,
    pz: number,
    wantOccupied: boolean,
  ): number => {
    const entry = cycleStandBays.get(standId);
    if (!entry) return 1;
    let bestIdx = -1;
    let bestDistSq = Infinity;
    for (let i = 0; i < entry.bikes.length; i++) {
      if (entry.bikes[i].visible !== wantOccupied) continue;
      const pose = getCycleStandBayPose(standId, i);
      if (!pose) continue;
      const dx = px - pose.x;
      const dz = pz - pose.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return bestIdx >= 0 ? bestIdx : 1;
  };

  const findNearestPhotoSpot = (
    x: number,
    y: number,
    z: number,
    maxDist = 4.6,
  ): SakuraPhotoSpot | null => {
    let best: SakuraPhotoSpot | null = null;
    let bestDistSq = maxDist * maxDist;
    for (let i = 0; i < photoSpots.length; i++) {
      const ps = photoSpots[i];
      if (!adminExpansionUnlocked && ADMIN_ONLY_PHOTO_SPOT_IDS.has(ps.id)) continue;
      if (Math.abs(y - ps.y) > 2.8) continue;
      const dx = x - ps.x;
      const dz = z - ps.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = ps;
      }
    }
    return best;
  };

  const setAdminAccess = (enabled: boolean) => {
    adminExpansionUnlocked = Boolean(enabled);
    socialExpansion.group.visible = adminExpansionUnlocked;
    fishingArea.group.visible = adminExpansionUnlocked;
    for (let i = 0; i < adminOnlyPhotoSpotGroups.length; i++) {
      adminOnlyPhotoSpotGroups[i].visible = adminExpansionUnlocked;
    }
  };

  return {
    root,
    botSpawnPoints,
    jumpPads: [],
    benches: interactiveBenches,
    cycleStands,
    photoSpots,
    findNearestBench,
    getSwingSeatPose: socialExpansion.getSwingSeatPose,
    driveSwingInput: socialExpansion.driveSwingInput,
    kickSwing: socialExpansion.kickSwing,
    isOnFishingDock: (x, z) => (adminExpansionUnlocked ? fishingArea.isOnFishingDock(x, z) : false),
    isNearFishingShop: (x, z) => (adminExpansionUnlocked ? fishingArea.isNearFishingShop(x, z) : false),
    getCastTargetForPlayer: fishingArea.getCastTargetForPlayer,
    setFishingLineState: fishingArea.setFishingLineState,
    findNearestCycleStand,
    findNearestPhotoSpot,
    getCycleStandBayPose,
    setCycleStandBayVisible,
    findBestCycleStandBay,
    isInHospitalPvpZone,
    getZoneName,
    getGroundHeightAt,
    resolveHorizontalCollision,
    raycastWorldDistance,
    isCameraBlocked,
    getEscalatorPush,
    findNearMetroCar,
    setMetroCarInterior,
    getMetroCarTransform,
    getMetroExitTransform,
    getMetroState,
    checkMetroTrainHit,
    update,
    drawMinimap,
    setAdminAccess,
    dispose: () => {
      fishingArea.dispose();
      socialExpansion.dispose();
      christmasEvent?.dispose();
      snowGroundTex?.dispose();
      petalfallDistrict.dispose();
      ctx.dispose();
    },
  };
}
