import * as THREE from 'three';
import type { SakuraBuildContext } from './sakuraTextures';
import type { SakuraBenchSeat, SakuraBenchSpot, SakuraPhotoSpot } from './sakuraWorld';

// Located cleanly in the building-free north-eastern wilderness, facing due NORTH (-Z) toward Mt. Fuji!
export const FISHING_LAKE_POS = { x: 380, z: -158 } as const;
export const FISHING_DOCK_POS = { x: 380, z: -118 } as const;
export const FISHING_SHOP_POS = { x: 369.5, z: -115.5 } as const;

export const FISHING_LAKE_RX = 37;
export const FISHING_LAKE_RZ = 32;
export const FISHING_DOCK_DECK_Y = 0.68;

export interface FishingLineRenderState {
  active: boolean;
  rodTipX: number;
  rodTipY: number;
  rodTipZ: number;
  bobberX: number;
  bobberY: number;
  bobberZ: number;
  biting: boolean;
  reeling: boolean;
}

export interface SakuraFishingAreaHandle {
  group: THREE.Group;
  benches: SakuraBenchSpot[];
  photoSpots: SakuraPhotoSpot[];
  getDockGroundHeight: (x: number, z: number) => number | null;
  resolveLakeBarrier: (pos: THREE.Vector3, radius: number) => void;
  isOnFishingDock: (x: number, z: number) => boolean;
  isNearFishingShop: (x: number, z: number) => boolean;
  getCastTargetForPlayer: (px: number, pz: number, yaw: number) => { x: number; y: number; z: number };
  setFishingLineState: (state: FishingLineRenderState) => void;
  update: (
    dt: number,
    elapsed: number,
    camX: number,
    camZ: number,
    dayFactor: number,
    animLevel: 'minimal' | 'normal' | 'full',
  ) => void;
  dispose: () => void;
}

// ============================================================================
// PROCEDURAL TEXTURES FOR SIGNBOARDS, SAKURA BANNER & FLOWING WATERFALL
// ============================================================================
function createWoodSignTex(
  title: string,
  subtitle: string,
  withFishIcon: boolean,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d')!;

  const grad = g.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#5a351e');
  grad.addColorStop(0.5, '#472815');
  grad.addColorStop(1, '#341c0d');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 192);

  // Subtle plank seams
  g.fillStyle = 'rgba(18, 8, 3, 0.42)';
  g.fillRect(0, 62, 512, 3);
  g.fillRect(0, 128, 512, 3);
  g.strokeStyle = '#fbbf24';
  g.lineWidth = 5;
  g.strokeRect(12, 12, 488, 168);

  g.fillStyle = '#fff8eb';
  g.font = 'bold 46px sans-serif';
  g.textAlign = withFishIcon ? 'left' : 'center';
  g.textBaseline = 'middle';
  g.fillText(title, withFishIcon ? 42 : 256, subtitle ? 76 : 98);

  if (subtitle) {
    g.fillStyle = '#fde68a';
    g.font = 'bold 24px sans-serif';
    g.fillText(subtitle, withFishIcon ? 44 : 256, 136);
  }

  if (withFishIcon) {
    // Stylized golden fish silhouette on the right of the Fishing Hangout sign
    g.fillStyle = '#fde68a';
    g.beginPath();
    g.ellipse(418, 96, 36, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(448, 96);
    g.lineTo(474, 74);
    g.lineTo(474, 118);
    g.closePath();
    g.fill();
    g.fillStyle = '#472815';
    g.beginPath();
    g.arc(398, 92, 4, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSakuraNorenBannerTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d')!;

  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#2e1d47');
  grad.addColorStop(1, '#1d1333');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 512);

  g.strokeStyle = '#f472b6';
  g.lineWidth = 6;
  g.strokeRect(14, 14, 228, 484);

  // 5-petal pink sakura blossom emblem at top
  g.save();
  g.translate(128, 155);
  g.fillStyle = '#f472b6';
  for (let i = 0; i < 5; i++) {
    g.save();
    g.rotate((i / 5) * Math.PI * 2 - Math.PI / 2);
    g.beginPath();
    g.ellipse(0, -44, 24, 38, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#fef08a';
  g.beginPath();
  g.arc(0, 0, 14, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Vertical Japanese "釣り" (Fishing) calligraphy
  g.fillStyle = '#fbcfe8';
  g.font = 'bold 84px serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('釣', 128, 315);
  g.fillText('り', 128, 415);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(147, 197, 253, 0.3)');
  grad.addColorStop(0.25, 'rgba(219, 234, 254, 0.92)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.75, 'rgba(191, 219, 254, 0.92)');
  grad.addColorStop(1, 'rgba(147, 197, 253, 0.3)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 42; i++) {
    const x = (i * 37) % 240 + 8;
    const y = (i * 73) % 480;
    const h = 45 + (i % 5) * 28;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(96, 165, 250, 0.42)';
    g.fillRect(x, y, 4 + (i % 4) * 2, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createPondWaterTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, '#1d5b86');
  grad.addColorStop(0.55, '#16456b');
  grad.addColorStop(1, '#102e4d');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Shimmering moonlit / sakura water ripples
  g.strokeStyle = 'rgba(196, 232, 255, 0.16)';
  g.lineWidth = 2;
  for (let i = 0; i < 65; i++) {
    const x = (i * 89) % 512;
    const y = (i * 53) % 512;
    g.beginPath();
    g.ellipse(x, y, 18 + (i % 4) * 10, 4 + (i % 3) * 2, 0, 0, Math.PI * 2);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// SCULPTURAL NON-BOXY GEOMETRY HELPERS (Curved Roofs, Cliffs, Sakuras, Fish)
// ============================================================================
function createBeveledPlankGeo(
  w: number,
  h: number,
  d: number,
  cornerR = 0.05,
  bevel = 0.018,
): THREE.BufferGeometry {
  const hw = w * 0.5 - bevel;
  const hd = d * 0.5 - bevel;
  const r = Math.min(cornerR, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/** Curved upturned Japanese hipped pavilion roof (sculpted pagoda curve, zero flat pyramid!). */
function createJapaneseCurvedRoofGeo(
  widthX: number,
  depthZ: number,
  height: number,
  ridgeWidth = 0.35,
): THREE.BufferGeometry {
  const segX = 12;
  const segZ = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ;
    const nz = (vz - 0.5) * 2; // -1..1
    for (let ix = 0; ix <= segX; ix++) {
      const vx = ix / segX;
      const nx = (vx - 0.5) * 2; // -1..1

      // Distance from central ridge segment
      const dxRidge = Math.max(0, Math.abs(nx) - ridgeWidth) / Math.max(0.01, 1 - ridgeWidth);
      const dist = Math.max(dxRidge, Math.abs(nz)); // 0 at ridge -> 1 at eave
      // Concave swooping Japanese kawara roof slope
      const slopeY = Math.pow(1 - Math.min(1, dist), 1.45) * height;
      // Graceful upturned corners at the four eaves!
      const cornerLift = Math.pow(Math.abs(nx) * Math.abs(nz), 2.4) * (height * 0.28);

      positions.push(nx * widthX * 0.5, slopeY + cornerLift, nz * depthZ * 0.5);
      uvs.push(vx * 4, vz * 4);
    }
  }
  const stride = segX + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Organic displaced boulder / mossy cliff stone. */
function createCliffRockGeo(radius: number, detail: number, seed: number, flatY = 0.78): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const n1 = Math.sin(nx * 3.2 + seed) * Math.cos(ny * 2.9 - seed) * Math.sin(nz * 3.1 + seed);
    const n2 = Math.cos((nx + nz) * 5.4 + seed * 1.6) * 0.08;
    const s = 1 + n1 * 0.25 + n2;
    let oy = y * s * flatY;
    if (oy < -radius * flatY * 0.45) {
      oy = -radius * flatY * 0.45 + (oy + radius * flatY * 0.45) * 0.2;
    }
    pos.setXYZ(i, x * s, oy, z * s);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Billowy multi-lobed sakura foliage cloud. */
function createSakuraBlossomCloudGeo(rx: number, ry: number, rz: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const lobe = Math.sin(x * 3.5 + seed) * Math.cos(z * 3.3 - seed) * 0.22 + Math.sin(y * 5.2 + seed) * 0.09;
    const s = 1 + lobe;
    pos.setXYZ(i, x * rx * s, y * ry * (y < 0 ? 0.72 : 1.0) * s, z * rz * s);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Gnarled tapered sakura trunk with flared roots & natural lean. */
function createSakuraTrunkGeo(height: number, baseR: number, topR: number, leanX: number, leanZ: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, baseR, height, 12, 10);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    const ang = Math.atan2(z, x);
    const rootFlare = Math.pow(Math.max(0, 1 - t * 3.4), 2.1) * (0.34 + 0.24 * Math.sin(ang * 5 + seed));
    const flute = 1 + rootFlare + Math.sin(ang * 5 + t * 4 + seed) * 0.05;
    pos.setXYZ(
      i,
      x * flute + Math.sin(t * Math.PI * 0.85) * leanX,
      y,
      z * flute + Math.sin(t * Math.PI * 0.85) * leanZ,
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted swimming Koi / Sakura Fish silhouette (tapered teardrop body + flared V-tail). */
function createFishBodyGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.42),
    new THREE.Vector2(0.11, 0.30),
    new THREE.Vector2(0.16, 0.10),
    new THREE.Vector2(0.12, -0.14),
    new THREE.Vector2(0.05, -0.32),
    new THREE.Vector2(0.14, -0.48),
    new THREE.Vector2(0.0, -0.42),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.rotateX(Math.PI / 2);
  geo.scale(0.62, 1.0, 1.0); // Sleek laterally-compressed fish body
  return geo;
}

export function isInFishingAreaZone(x: number, z: number): boolean {
  return Math.hypot(x - FISHING_LAKE_POS.x, z - FISHING_LAKE_POS.z) <= 68;
}

export function buildSakuraFishingArea(
  ctx: SakuraBuildContext,
  maxAniso = 4,
): SakuraFishingAreaHandle {
  const group = new THREE.Group();
  group.name = 'SakuraFishingArea';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTexs.push(t);
    return t;
  };

  // Materials
  const darkTimberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.88 }));
  const warmDeckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8d5832, roughness: 0.78 }));
  const plankLightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa96f41, roughness: 0.74 }));
  const roofTileMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a2f3d, roughness: 0.76, metalness: 0.14 }));
  const roofTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3720, roughness: 0.82 }));
  const crimsonLacquerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.42, metalness: 0.12 }));
  const goldAccentMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5b942, roughness: 0.35, metalness: 0.72 }));
  const darkIronMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.4, metalness: 0.74 }));
  const cliffRockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x58626b, roughness: 0.94 }));
  const mossRockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d6b50, roughness: 0.92 }));
  const grassShoreMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.94 }));
  const sakuraPinkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.84 }));
  const sakuraDeepMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.86 }));
  const sakuraLightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.82 }));
  const coolerRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 }));
  const coolerWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
  const lanternGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffa63a,
      emissiveIntensity: 2.4,
      roughness: 0.28,
    }),
  );

  const lx = FISHING_LAKE_POS.x;
  const lz = FISHING_LAKE_POS.z;
  const dx = FISHING_DOCK_POS.x;
  const dz = FISHING_DOCK_POS.z;

  // Reusable sculpted Japanese deck & hanging lanterns
  const deckLanternFrameGeo = trackGeo(createBeveledPlankGeo(0.54, 0.08, 0.54, 0.04, 0.015));
  const deckLanternCoreGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.52, 8));
  const deckLanternCapGeo = trackGeo(createJapaneseCurvedRoofGeo(0.68, 0.68, 0.24, 0.1));
  const createDeckLantern = (scale = 1): THREE.Group => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(deckLanternFrameGeo, darkTimberMat);
    base.position.y = 0.04;
    const core = new THREE.Mesh(deckLanternCoreGeo, lanternGlowMat);
    core.position.y = 0.34;
    const cap = new THREE.Mesh(deckLanternCapGeo, darkTimberMat);
    cap.position.y = 0.58;
    // 4 vertical wooden corner posts around lantern glass
    const postG = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.54, 6));
    for (const sx of [-0.21, 0.21]) {
      for (const sz of [-0.21, 0.21]) {
        const p = new THREE.Mesh(postG, darkTimberMat);
        p.position.set(sx, 0.33, sz);
        g.add(p);
      }
    }
    g.add(base, core, cap);
    g.scale.setScalar(scale);
    return g;
  };

  const hangLanternBodyGeo = trackGeo(new THREE.SphereGeometry(0.22, 12, 10));
  hangLanternBodyGeo.scale(0.86, 1.38, 0.86);
  const hangCapGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 10));
  const createPaperLantern = (scale = 1): THREE.Group => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(hangLanternBodyGeo, lanternGlowMat);
    const topCap = new THREE.Mesh(hangCapGeo, darkIronMat);
    topCap.position.y = 0.29;
    const botCap = new THREE.Mesh(hangCapGeo, darkIronMat);
    botCap.position.y = -0.29;
    g.add(body, topCap, botCap);
    g.scale.setScalar(scale);
    return g;
  };

  // =========================================================================
  // 1. SCENIC WOODLAND ACCESS FOOTPATH FROM EASTERN FORK (316, 20) -> PIER (380, -104)
  // =========================================================================
  const pathPts = [
    new THREE.Vector3(316, 0.04, 20),
    new THREE.Vector3(336, 0.04, -22),
    new THREE.Vector3(358, 0.04, -64),
    new THREE.Vector3(376, 0.04, -92),
    new THREE.Vector3(dx, 0.04, dz + 11),
  ];
  const pathCurve = new THREE.CatmullRomCurve3(pathPts);
  const pathPositions: number[] = [];
  const pathIndices: number[] = [];
  const PATH_SAMPLES = 36;
  for (let i = 0; i <= PATH_SAMPLES; i++) {
    const t = i / PATH_SAMPLES;
    const pt = pathCurve.getPoint(t);
    const tan = pathCurve.getTangent(t).normalize();
    const px = -tan.z;
    const pz = tan.x;
    const hw = 2.1;
    pathPositions.push(pt.x - px * hw, 0.042, pt.z - pz * hw);
    pathPositions.push(pt.x + px * hw, 0.042, pt.z + pz * hw);
    if (i < PATH_SAMPLES) {
      const a = i * 2;
      pathIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const pathGeo = trackGeo(new THREE.BufferGeometry());
  pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pathPositions, 3));
  pathGeo.setIndex(pathIndices);
  pathGeo.computeVertexNormals();
  const pathMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b6b57,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const pathMesh = new THREE.Mesh(pathGeo, pathMat);
  pathMesh.receiveShadow = true;
  group.add(pathMesh);

  // =========================================================================
  // 2. TRANQUIL SAKURA FISHING POND + ROCKY SHORELINE + SWIMMING 3D FISH
  // =========================================================================
  //Lush lakeside grass meadow apron surrounding the pond (stands out fresh green even in winter!)
  const shoreApronGeo = trackGeo(new THREE.CircleGeometry(62, 56));
  shoreApronGeo.rotateX(-Math.PI / 2);
  const shoreApron = new THREE.Mesh(shoreApronGeo, grassShoreMat);
  shoreApron.position.set(lx, 0.035, lz);
  shoreApron.receiveShadow = true;
  group.add(shoreApron);

  // Pond water surface (oval serene lake)
  const waterTex = trackTex(createPondWaterTexture(maxAniso));
  const pondWaterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x3b8ec2,
      roughness: 0.16,
      metalness: 0.28,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  const pondGeo = trackGeo(new THREE.CircleGeometry(1, 56));
  pondGeo.rotateX(-Math.PI / 2);
  const pondMesh = new THREE.Mesh(pondGeo, pondWaterMat);
  pondMesh.position.set(lx, 0.12, lz);
  pondMesh.scale.set(FISHING_LAKE_RX, 1, FISHING_LAKE_RZ);
  pondMesh.receiveShadow = true;
  group.add(pondMesh);

  // Deep lakebed underneath so water has rich depth
  const lakeBedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0c2238, roughness: 0.96 }));
  const lakeBed = new THREE.Mesh(pondGeo, lakeBedMat);
  lakeBed.position.set(lx, 0.05, lz);
  lakeBed.scale.set(FISHING_LAKE_RX + 1.2, 1, FISHING_LAKE_RZ + 1.2);
  group.add(lakeBed);

  // Sculpted shoreline boulders framing the pond edge (leaving south pier entry open!)
  const rockGeos = [
    trackGeo(createCliffRockGeo(1.0, 2, 1.7, 0.7)),
    trackGeo(createCliffRockGeo(1.0, 2, 4.9, 0.65)),
    trackGeo(createCliffRockGeo(1.0, 2, 8.3, 0.78)),
  ];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    // Skip right under the South Fishing Dock entrance (a near Math.PI/2)
    const angSouth = Math.abs(Math.atan2(Math.sin(a - Math.PI * 0.5), Math.cos(a - Math.PI * 0.5)));
    if (angSouth < 0.38) continue;
    const rx = lx + Math.cos(a) * (FISHING_LAKE_RX + 0.6 + (i % 3) * 0.8);
    const rz = lz + Math.sin(a) * (FISHING_LAKE_RZ + 0.6 + (i % 2) * 0.9);
    const sc = 1.3 + (i % 4) * 0.55;
    const rock = new THREE.Mesh(rockGeos[i % 3], i % 2 === 0 ? mossRockMat : cliffRockMat);
    rock.position.set(rx, sc * 0.25, rz);
    rock.scale.set(sc * 1.25, sc * 0.72, sc);
    rock.rotation.y = a + i * 0.5;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // Animated Swimming 3D Fish gliding in natural circles beneath the lake surface!
  const fishGeo = trackGeo(createFishBodyGeo());
  const swimmingFish: Array<{
    mesh: THREE.Mesh;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    depth: number;
  }> = [];
  const fishColors = [0xf97316, 0xf472b6, 0xfacc15, 0x38bdf8, 0xa855f7, 0xfb923c, 0xf9a8d4];
  for (let i = 0; i < 18; i++) {
    const fMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: fishColors[i % fishColors.length],
        emissive: fishColors[i % fishColors.length],
        emissiveIntensity: i % 5 === 3 || i % 5 === 4 ? 0.45 : 0.14,
        roughness: 0.35,
      }),
    );
    const fm = new THREE.Mesh(fishGeo, fMat);
    const sc = 0.85 + (i % 4) * 0.26;
    fm.scale.setScalar(sc);
    group.add(fm);
    swimmingFish.push({
      mesh: fm,
      cx: lx + ((i % 5) - 2) * 6.5,
      cz: lz + ((i % 3) - 1) * 5.5 - 3,
      rx: 5.5 + (i % 4) * 3.8,
      rz: 4.2 + (i % 3) * 3.4,
      speed: (0.28 + (i % 5) * 0.07) * (i % 2 === 0 ? 1 : -1),
      phase: i * 1.15,
      depth: 0.08 + (i % 3) * 0.015,
    });
  }

  // =========================================================================
  // 3. WATER-STANDING CRIMSON TORII GATE (Directly across water from the dock!)
  // =========================================================================
  const toriiGroup = new THREE.Group();
  toriiGroup.position.set(lx + 4, 0.1, lz - 10);
  toriiGroup.rotation.y = -0.14;
  group.add(toriiGroup);

  const toriiPillarGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.46, 10.6, 12));
  const toriiBaseGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.68, 1.35, 12));
  for (const sx of [-4.1, 4.1]) {
    const base = new THREE.Mesh(toriiBaseGeo, darkIronMat);
    base.position.set(sx, 0.65, 0);
    const pillar = new THREE.Mesh(toriiPillarGeo, crimsonLacquerMat);
    pillar.position.set(sx, 5.4, 0);
    pillar.castShadow = true;
    toriiGroup.add(base, pillar);
  }
  // Curved upturned Kasagi top lintel (TubeGeometry arc!)
  const kasagiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.4, 11.2, 0),
    new THREE.Vector3(-3.2, 10.55, 0),
    new THREE.Vector3(0, 10.42, 0),
    new THREE.Vector3(3.2, 10.55, 0),
    new THREE.Vector3(6.4, 11.2, 0),
  ]);
  const kasagi = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(kasagiCurve, 22, 0.36, 8, false)), crimsonLacquerMat);
  const kasagiCap = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(kasagiCurve, 22, 0.39, 8, false)), roofTileMat);
  kasagiCap.position.y = 0.22;
  const nukiBeam = new THREE.Mesh(trackGeo(createBeveledPlankGeo(10.8, 0.44, 0.42, 0.06, 0.03)), crimsonLacquerMat);
  nukiBeam.position.set(0, 8.65, 0);
  const centerStrut = new THREE.Mesh(trackGeo(createBeveledPlankGeo(0.58, 1.6, 0.36, 0.05, 0.03)), darkIronMat);
  centerStrut.position.set(0, 9.55, 0);
  const toriiL1 = createPaperLantern(1.3);
  toriiL1.position.set(-4.8, 7.8, 0);
  const toriiL2 = createPaperLantern(1.3);
  toriiL2.position.set(4.8, 7.8, 0);
  toriiGroup.add(kasagi, kasagiCap, nukiBeam, centerStrut, toriiL1, toriiL2);

  // =========================================================================
  // 4. ICONIC ARCHED RED JAPANESE BRIDGE (Across the north-west pond cove!)
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(lx - 15, 0.12, lz - 24);
  bridgeGroup.rotation.y = 0.28;
  group.add(bridgeGroup);

  const BRIDGE_SEGMENTS = 16;
  const BRIDGE_SPAN = 22;
  const deckPlankG = trackGeo(createBeveledPlankGeo(BRIDGE_SPAN / BRIDGE_SEGMENTS + 0.14, 0.22, 3.6, 0.04, 0.02));
  const railPostG = trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 1.35, 8));
  const railPtsL: THREE.Vector3[] = [];
  const railPtsR: THREE.Vector3[] = [];

  for (let i = 0; i <= BRIDGE_SEGMENTS; i++) {
    const u = i / BRIDGE_SEGMENTS;
    const bx = (u - 0.5) * BRIDGE_SPAN;
    const archY = Math.sin(u * Math.PI) * 3.8 + 0.35;
    const slope = Math.cos(u * Math.PI) * (3.8 * Math.PI / BRIDGE_SPAN);

    if (i < BRIDGE_SEGMENTS) {
      const nextU = (i + 0.5) / BRIDGE_SEGMENTS;
      const mxB = (nextU - 0.5) * BRIDGE_SPAN;
      const myB = Math.sin(nextU * Math.PI) * 3.8 + 0.35;
      const sl = Math.atan(Math.cos(nextU * Math.PI) * (3.8 * Math.PI / BRIDGE_SPAN));
      const plank = new THREE.Mesh(deckPlankG, warmDeckMat);
      plank.position.set(mxB, myB, 0);
      plank.rotation.z = sl;
      plank.castShadow = true;
      bridgeGroup.add(plank);
    }

    railPtsL.push(new THREE.Vector3(bx, archY + 1.15, -1.72));
    railPtsR.push(new THREE.Vector3(bx, archY + 1.15, 1.72));

    if (i % 2 === 0) {
      for (const sz of [-1.72, 1.72]) {
        const post = new THREE.Mesh(railPostG, crimsonLacquerMat);
        post.position.set(bx, archY + 0.65, sz);
        bridgeGroup.add(post);
        if (i === 0 || i === BRIDGE_SEGMENTS || i === BRIDGE_SEGMENTS / 2) {
          const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), lanternGlowMat);
          cap.position.set(bx, archY + 1.42, sz);
          bridgeGroup.add(cap);
        }
      }
    }
    void slope;
  }
  const railL = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsL), 24, 0.11, 8, false)), crimsonLacquerMat);
  const railR = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsR), 24, 0.11, 8, false)), crimsonLacquerMat);
  bridgeGroup.add(railL, railR);

  // =========================================================================
  // 5. CLIFFSIDE ANIMATED WATERFALL & ILLUMINATED 2-TIER JAPANESE PAGODA (North-East Cliff)
  // =========================================================================
  const cliffX = lx + 24;
  const cliffZ = lz - 28;
  const cliffGroup = new THREE.Group();
  cliffGroup.position.set(cliffX, 0, cliffZ);
  group.add(cliffGroup);

  // Stacked organic mossy cliff outcrop
  const cliffClusters: Array<[number, number, number, number, number, number]> = [
    [0, 5.2, -3.5, 10.5, 8.8, 8.5],
    [-7.5, 3.8, -1.5, 7.2, 6.2, 6.8],
    [8.2, 4.2, -1.8, 7.8, 6.8, 7.2],
    [-4.2, 2.2, 3.2, 4.6, 3.4, 4.2],
    [4.6, 2.4, 3.0, 4.8, 3.6, 4.2],
    [0, 8.8, -4.8, 8.6, 4.5, 7.2],
  ];
  cliffClusters.forEach(([cx, cy, cz, sx, sy, sz], idx) => {
    const r = new THREE.Mesh(rockGeos[idx % 3], idx % 2 === 0 ? cliffRockMat : mossRockMat);
    r.position.set(cx, cy, cz);
    r.scale.set(sx, sy, sz);
    r.rotation.y = idx * 0.9;
    r.castShadow = true;
    r.receiveShadow = true;
    cliffGroup.add(r);
  });

  // Flowing Animated Waterfall Ribbon + Foaming Splash Pool
  const waterfallTex = trackTex(createWaterfallTexture());
  const waterfallMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: waterfallTex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const wfCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 10.6, 1.4),
    new THREE.Vector3(0, 8.2, 3.2),
    new THREE.Vector3(0, 4.2, 4.4),
    new THREE.Vector3(0, 0.15, 5.1),
  ]);
  const wfPositions: number[] = [];
  const wfUvs: number[] = [];
  const wfIndices: number[] = [];
  const WF_SEGS = 16;
  for (let i = 0; i <= WF_SEGS; i++) {
    const t = i / WF_SEGS;
    const pt = wfCurve.getPoint(t);
    const halfW = 1.9 + t * 1.15;
    wfPositions.push(pt.x - halfW, pt.y, pt.z, pt.x + halfW, pt.y, pt.z);
    wfUvs.push(0, t * 2.2, 1, t * 2.2);
    if (i < WF_SEGS) {
      const a = i * 2;
      wfIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const wfGeo = trackGeo(new THREE.BufferGeometry());
  wfGeo.setAttribute('position', new THREE.Float32BufferAttribute(wfPositions, 3));
  wfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wfUvs, 2));
  wfGeo.setIndex(wfIndices);
  const waterfallMesh = new THREE.Mesh(wfGeo, waterfallMat);
  cliffGroup.add(waterfallMesh);

  // Foaming waterfall splash rings on the lake surface
  const foamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  const foamRingGeo = trackGeo(new THREE.RingGeometry(1.4, 3.8, 24));
  foamRingGeo.rotateX(-Math.PI / 2);
  const foamRing1 = new THREE.Mesh(foamRingGeo, foamMat);
  foamRing1.position.set(0, 0.17, 5.2);
  const foamRing2 = new THREE.Mesh(foamRingGeo, foamMat);
  foamRing2.position.set(0, 0.18, 5.2);
  foamRing2.scale.setScalar(1.35);
  cliffGroup.add(foamRing1, foamRing2);

  // Illuminated 2-Tier Japanese Pagoda perched dramatically atop the waterfall cliff!
  const pagoda = new THREE.Group();
  pagoda.position.set(-1.5, 11.4, -4.6);
  pagoda.rotation.y = -0.35;
  cliffGroup.add(pagoda);

  const pagBase = new THREE.Mesh(trackGeo(createBeveledPlankGeo(7.2, 0.7, 7.2, 0.1, 0.04)), cliffRockMat);
  pagBase.position.y = 0.35;
  const pagBody1 = new THREE.Mesh(trackGeo(createBeveledPlankGeo(5.6, 3.8, 5.6, 0.08, 0.04)), darkTimberMat);
  pagBody1.position.y = 2.6;
  const pagGlow1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.72, 2.2, 4.4)), lanternGlowMat);
  pagGlow1.position.y = 2.6;
  const pagGlow1B = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 2.2, 5.72)), lanternGlowMat);
  pagGlow1B.position.y = 2.6;
  const pagRoof1 = new THREE.Mesh(trackGeo(createJapaneseCurvedRoofGeo(9.4, 9.4, 2.4, 0.15)), roofTileMat);
  pagRoof1.position.y = 4.35;

  const pagBody2 = new THREE.Mesh(trackGeo(createBeveledPlankGeo(4.1, 3.2, 4.1, 0.06, 0.04)), darkTimberMat);
  pagBody2.position.y = 7.1;
  const pagGlow2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.22, 1.8, 3.1)), lanternGlowMat);
  pagGlow2.position.y = 7.1;
  const pagGlow2B = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 1.8, 4.22)), lanternGlowMat);
  pagGlow2B.position.y = 7.1;
  const pagRoof2 = new THREE.Mesh(trackGeo(createJapaneseCurvedRoofGeo(7.6, 7.6, 2.5, 0.12)), roofTileMat);
  pagRoof2.position.y = 8.6;
  const pagSpire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.18, 2.8, 8)), goldAccentMat);
  pagSpire.position.y = 12.1;

  pagoda.add(pagBase, pagBody1, pagGlow1, pagGlow1B, pagRoof1, pagBody2, pagGlow2, pagGlow2B, pagRoof2, pagSpire);

  // =========================================================================
  // 6. MAIN WOODEN FISHING PIER, "FISHING HANGOUT" PAVILION & "FISHING SHOP"
  // =========================================================================
  // Deck footprint: main pier x ∈ [dx - 9.5, dx + 9.5], z ∈ [dz - 7.5, dz + 5.5]
  // Connected Shop platform on left: x ∈ [dx - 15.5, dx - 9.5], z ∈ [dz - 1.5, dz + 5.5]
  const dockGroup = new THREE.Group();
  dockGroup.position.set(dx, 0, dz);
  group.add(dockGroup);

  // Timber pilings supporting the pier over the lake water
  const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 2.1, 10));
  for (let px = -14; px <= 9; px += 4.6) {
    for (const pz of [-7.0, -2.2, 2.5, 5.2]) {
      if (px < -9.5 && pz < -1.5) continue;
      const pil = new THREE.Mesh(pilingGeo, darkTimberMat);
      pil.position.set(px, -0.35, pz);
      dockGroup.add(pil);
    }
  }

  // Sculpted individual beveled deck planks across the Main Pier & Shop Wing
  const mainDeckBase = new THREE.Mesh(
    trackGeo(createBeveledPlankGeo(19.2, 0.28, 13.0, 0.12, 0.04)),
    warmDeckMat,
  );
  mainDeckBase.position.set(0, FISHING_DOCK_DECK_Y - 0.14, -1.0);
  mainDeckBase.receiveShadow = true;
  mainDeckBase.castShadow = true;
  dockGroup.add(mainDeckBase);

  const shopDeckBase = new THREE.Mesh(
    trackGeo(createBeveledPlankGeo(6.4, 0.28, 7.4, 0.1, 0.04)),
    warmDeckMat,
  );
  shopDeckBase.position.set(-12.6, FISHING_DOCK_DECK_Y - 0.14, 1.8);
  shopDeckBase.receiveShadow = true;
  shopDeckBase.castShadow = true;
  dockGroup.add(shopDeckBase);

  // Sloped wooden entry stairs on the south shore (z = +5.5 -> +7.8) for smooth walk-up onto the pier
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(
      trackGeo(createBeveledPlankGeo(5.8, 0.18, 0.62, 0.05, 0.02)),
      plankLightMat,
    );
    step.position.set(0, FISHING_DOCK_DECK_Y - (s + 0.5) * 0.16, 5.8 + s * 0.58);
    step.receiveShadow = true;
    dockGroup.add(step);
  }

  // Timber mooring bollards along the front pier edge + glowing Japanese deck lanterns
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.92, 10));
  for (const bx of [-8.8, -3.2, 3.2, 8.8]) {
    const bol = new THREE.Mesh(bollardGeo, darkTimberMat);
    bol.position.set(bx, FISHING_DOCK_DECK_Y + 0.42, -7.1);
    bol.castShadow = true;
    dockGroup.add(bol);
  }
  const deckLanternPositions: Array<[number, number]> = [
    [-8.9, -6.4],
    [8.9, -6.4],
    [8.9, -1.2],
    [-3.4, 5.0],
    [3.4, 5.0],
  ];
  deckLanternPositions.forEach(([lxP, lzP]) => {
    const dl = createDeckLantern(1.05);
    dl.position.set(lxP, FISHING_DOCK_DECK_Y, lzP);
    dockGroup.add(dl);
  });

  // COVERED "FISHING HANGOUT" JAPANESE PAVILION (Left-Center of Main Pier)
  const pavGroup = new THREE.Group();
  pavGroup.position.set(-2.6, FISHING_DOCK_DECK_Y, -0.4);
  dockGroup.add(pavGroup);

  const pavPostGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 4.4, 10));
  for (const px of [-4.2, 4.2]) {
    for (const pz of [-3.0, 3.0]) {
      const post = new THREE.Mesh(pavPostGeo, darkTimberMat);
      post.position.set(px, 2.2, pz);
      post.castShadow = true;
      pavGroup.add(post);
      ctx.CIRC.push({ x: dx - 2.6 + px, z: dz - 0.4 + pz, r: 0.34 });
    }
  }

  // Pavilion curved upturned tile roof + ridge beam + carved hanging "Fishing Hangout" sign + 4 paper lanterns
  const pavRoof = new THREE.Mesh(
    trackGeo(createJapaneseCurvedRoofGeo(12.2, 9.4, 2.65, 0.32)),
    roofTileMat,
  );
  pavRoof.position.y = 4.28;
  pavRoof.castShadow = true;
  const pavBeamF = new THREE.Mesh(trackGeo(createBeveledPlankGeo(9.2, 0.34, 0.32, 0.04, 0.02)), roofTrimMat);
  pavBeamF.position.set(0, 4.25, -3.0);
  const pavBeamB = new THREE.Mesh(trackGeo(createBeveledPlankGeo(9.2, 0.34, 0.32, 0.04, 0.02)), roofTrimMat);
  pavBeamB.position.set(0, 4.25, 3.0);

  const hangoutSignTex = trackTex(createWoodSignTex('Fishing Hangout', 'Fish · Relax · Chill', true));
  const hangoutSignMat = trackMat(new THREE.MeshStandardMaterial({ map: hangoutSignTex, roughness: 0.7 }));
  const hangoutBoard = new THREE.Mesh(trackGeo(createBeveledPlankGeo(4.8, 0.16, 1.55, 0.1, 0.03)), darkTimberMat);
  hangoutBoard.rotation.x = Math.PI / 2;
  hangoutBoard.position.set(0, 3.52, -3.05);
  const signFaceG = trackGeo(new THREE.PlaneGeometry(4.45, 1.32));
  const signF1 = new THREE.Mesh(signFaceG, hangoutSignMat);
  signF1.position.set(0, 3.52, -3.14);
  signF1.rotation.y = Math.PI;
  const signF2 = new THREE.Mesh(signFaceG, hangoutSignMat);
  signF2.position.set(0, 3.52, -2.96);

  for (const [lxP, lzP] of [[-4.7, -3.4], [4.7, -3.4], [-4.7, 3.4], [4.7, 3.4]] as const) {
    const pl = createPaperLantern(1.0);
    pl.position.set(lxP, 3.58, lzP);
    pavGroup.add(pl);
  }
  const pavLight = new THREE.PointLight(0xffb454, 3.2, 26, 1.5);
  pavLight.position.set(0, 3.6, 0);
  pavGroup.add(pavRoof, pavBeamF, pavBeamB, hangoutBoard, signF1, signF2, pavLight);

  // Vertical Sakura "釣り" Noren Banner on a sculpted timber frame beside the pier!
  const bannerFrame = new THREE.Group();
  bannerFrame.position.set(-8.6, FISHING_DOCK_DECK_Y, -3.6);
  dockGroup.add(bannerFrame);
  const bfPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 3.9, 10)), darkTimberMat);
  bfPost.position.y = 1.95;
  const bfArm = new THREE.Mesh(trackGeo(createBeveledPlankGeo(2.2, 0.18, 0.18, 0.04, 0.02)), darkTimberMat);
  bfArm.position.set(0.95, 3.65, 0);
  const norenTex = trackTex(createSakuraNorenBannerTex());
  const norenMat = trackMat(new THREE.MeshStandardMaterial({ map: norenTex, roughness: 0.85, side: THREE.DoubleSide }));
  const norenMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.35, 2.45)), norenMat);
  norenMesh.position.set(0.95, 2.35, 0);
  const bfLantern = createPaperLantern(0.8);
  bfLantern.position.set(1.88, 3.22, 0);
  bannerFrame.add(bfPost, bfArm, norenMesh, bfLantern);

  // CONNECTED "FISHING SHOP" BAIT & GEAR STALL + SHOPKEEPER NPC (Left Wing of Pier!)
  const shopGroup = new THREE.Group();
  shopGroup.position.set(-12.2, FISHING_DOCK_DECK_Y, 1.4);
  shopGroup.rotation.y = Math.PI * 0.5;
  dockGroup.add(shopGroup);

  const shopRoof = new THREE.Mesh(trackGeo(createJapaneseCurvedRoofGeo(6.8, 5.2, 1.8, 0.25)), roofTileMat);
  shopRoof.position.y = 3.55;
  shopRoof.castShadow = true;
  const shopCounter = new THREE.Mesh(trackGeo(createBeveledPlankGeo(4.8, 1.12, 1.15, 0.06, 0.03)), plankLightMat);
  shopCounter.position.set(0, 0.56, 1.1);
  shopCounter.castShadow = true;
  const shopBackWall = new THREE.Mesh(trackGeo(createBeveledPlankGeo(4.9, 3.4, 0.24, 0.04, 0.02)), darkTimberMat);
  shopBackWall.position.set(0, 1.7, -1.4);
  for (const sx of [-2.3, 2.3]) {
    const sp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.17, 3.55, 8)), darkTimberMat);
    sp.position.set(sx, 1.77, 1.45);
    shopGroup.add(sp);
  }

  const shopSignTex = trackTex(createWoodSignTex('FISHING SHOP', 'BAIT · RODS · SELL FISH', false));
  const shopSignMat = trackMat(new THREE.MeshStandardMaterial({ map: shopSignTex, roughness: 0.7 }));
  const shopSignBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 1.12)), shopSignMat);
  shopSignBoard.position.set(0, 3.05, 1.65);

  const shopLanternL = createPaperLantern(0.8);
  shopLanternL.position.set(-2.5, 2.85, 1.6);
  const shopLanternR = createPaperLantern(0.8);
  shopLanternR.position.set(2.5, 2.85, 1.6);

  // Friendly Stylized Angler Shopkeeper NPC standing behind the Fishing Shop counter!
  const npcGroup = new THREE.Group();
  npcGroup.position.set(0, 0, -0.15);
  const npcTorso = new THREE.Mesh(
    trackGeo(createBeveledPlankGeo(0.76, 0.88, 0.42, 0.08, 0.03)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })),
  );
  npcTorso.position.y = 1.24;
  const npcHead = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.28, 12, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf4d2b6, roughness: 0.75 })),
  );
  npcHead.position.y = 1.94;
  const npcHat = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.48, 0.24, 12)),
    plankLightMat,
  );
  npcHat.position.y = 2.18;
  npcGroup.add(npcTorso, npcHead, npcHat);

  // Display fishing rods leaning neatly in a shop rack
  const displayRodGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.03, 2.4, 6));
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(displayRodGeo, i === 3 ? goldAccentMat : plankLightMat);
    r.position.set(-1.7 + i * 0.28, 1.3, -1.05);
    r.rotation.x = 0.14;
    shopGroup.add(r);
  }
  shopGroup.add(shopRoof, shopCounter, shopBackWall, shopSignBoard, shopLanternL, shopLanternR, npcGroup);
  ctx.CIRC.push({ x: FISHING_SHOP_POS.x, z: FISHING_SHOP_POS.z, r: 2.2 });

  // Cozy Dock Props: Red-and-White Fishing Cooler Box + Wooden Fish Buckets & Barrels
  const coolerGroup = new THREE.Group();
  coolerGroup.position.set(-5.2, FISHING_DOCK_DECK_Y, -3.6);
  coolerGroup.rotation.y = 0.28;
  const coolerBody = new THREE.Mesh(trackGeo(createBeveledPlankGeo(1.18, 0.64, 0.68, 0.08, 0.03)), coolerRedMat);
  coolerBody.position.y = 0.32;
  const coolerLid = new THREE.Mesh(trackGeo(createBeveledPlankGeo(1.24, 0.14, 0.74, 0.08, 0.03)), coolerWhiteMat);
  coolerLid.position.y = 0.69;
  coolerGroup.add(coolerBody, coolerLid);
  dockGroup.add(coolerGroup);

  const bucketProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.32, 0.52),
    new THREE.Vector2(0.28, 0.52),
    new THREE.Vector2(0.22, 0.05),
    new THREE.Vector2(0, 0.05),
  ];
  const bucketGeo = trackGeo(new THREE.LatheGeometry(bucketProfile, 12));
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.36, 0.92, 12));
  for (const [bx, bz] of [[-7.2, -2.5], [1.4, -6.2], [6.6, -5.8]] as const) {
    const bk = new THREE.Mesh(bucketGeo, plankLightMat);
    bk.position.set(bx, FISHING_DOCK_DECK_Y, bz);
    dockGroup.add(bk);
  }
  const barrel1 = new THREE.Mesh(barrelGeo, darkTimberMat);
  barrel1.position.set(-7.8, FISHING_DOCK_DECK_Y + 0.46, -1.5);
  dockGroup.add(barrel1);

  // =========================================================================
  // 7. 6 INTERACTIVE FISHING DOCK BENCHES (Sit with Friends & Fish Together!)
  // =========================================================================
  const fishingBenchGeo = trackGeo(createBeveledPlankGeo(2.85, 0.14, 0.72, 0.06, 0.025));
  const benchLegGeo = trackGeo(createBeveledPlankGeo(0.24, 0.42, 0.62, 0.04, 0.015));
  const fishingDockSeats: SakuraBenchSeat[] = [];

  // Two low wooden dockside benches along the north water edge (3 seats each = 6 seats!)
  const benchCentersX = [-0.4, 4.8];
  let seatCounter = 0;
  benchCentersX.forEach((bx) => {
    const bg = new THREE.Group();
    bg.position.set(bx, FISHING_DOCK_DECK_Y, -5.85);
    const top = new THREE.Mesh(fishingBenchGeo, plankLightMat);
    top.position.y = 0.44;
    top.castShadow = true;
    top.receiveShadow = true;
    const l1 = new THREE.Mesh(benchLegGeo, darkTimberMat);
    l1.position.set(-1.02, 0.21, 0);
    const l2 = new THREE.Mesh(benchLegGeo, darkTimberMat);
    l2.position.set(1.02, 0.21, 0);
    bg.add(top, l1, l2);
    dockGroup.add(bg);

    for (const sxOff of [-0.92, 0, 0.92]) {
      fishingDockSeats.push({
        seatIndex: seatCounter++,
        x: dx + bx + sxOff,
        y: FISHING_DOCK_DECK_Y + 0.16,
        z: dz - 5.85,
        yaw: Math.PI, // Face due NORTH (-Z) straight over the pond, Torii & Mt. Fuji!
      });
    }
  });

  // =========================================================================
  // 8. LUSH SCULPTED PINK SAKURA TREES FRAMING THE DOCK & LAKESIDE
  // =========================================================================
  const sakuraTrunkA = trackGeo(createSakuraTrunkGeo(5.2, 0.58, 0.24, 0.55, -0.35, 1.4));
  const sakuraTrunkB = trackGeo(createSakuraTrunkGeo(4.8, 0.52, 0.22, -0.45, 0.4, 3.8));
  const sakuraCloudA = trackGeo(createSakuraBlossomCloudGeo(3.4, 2.2, 3.1, 1.5));
  const sakuraCloudB = trackGeo(createSakuraBlossomCloudGeo(2.6, 1.8, 2.5, 4.2));

  const buildSakuraTree = (tx: number, tz: number, sc: number, rotY: number, idx: number) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0.02, tz);
    tg.rotation.y = rotY;
    tg.scale.setScalar(sc);

    const trunk = new THREE.Mesh(idx % 2 === 0 ? sakuraTrunkA : sakuraTrunkB, darkTimberMat);
    trunk.castShadow = true;
    tg.add(trunk);

    // 3 arched reaching limbs + layered pink blossom clouds
    const cloudSpots: Array<[number, number, number, number, THREE.Material]> = [
      [0.4, 6.2, -0.2, 1.15, sakuraPinkMat],
      [-2.1, 5.4, 1.2, 0.95, sakuraDeepMat],
      [2.3, 5.6, -1.1, 0.98, sakuraLightMat],
      [0.2, 5.2, 2.1, 0.85, sakuraPinkMat],
    ];
    cloudSpots.forEach(([cx, cy, cz, cs, mat], ci) => {
      const c = new THREE.Mesh(ci === 0 ? sakuraCloudA : sakuraCloudB, mat);
      c.position.set(cx, cy, cz);
      c.scale.setScalar(cs);
      c.castShadow = true;
      tg.add(c);
    });
    group.add(tg);
    ctx.CIRC.push({ x: tx, z: tz, r: 0.72 * sc });
  };

  const sakuraSpots: Array<[number, number, number, number]> = [
    [dx - 16.5, dz + 5.5, 1.25, 0.4],
    [dx - 19.5, dz - 8.5, 1.12, 1.9],
    [dx + 14.5, dz + 2.5, 1.18, -0.7],
    [lx - 39, lz - 10, 1.15, 2.3],
    [lx - 32, lz - 34, 1.22, 0.9],
    [lx + 8, lz - 39, 1.1, 3.1],
    [lx + 40, lz - 6, 1.24, 1.2],
  ];
  sakuraSpots.forEach(([tx, tz, sc, ry], idx) => buildSakuraTree(tx, tz, sc, ry, idx));

  // Drifting pink Sakura Petals floating gently over the pond & pier
  const PETAL_COUNT = 54;
  const petalPositions = new Float32Array(PETAL_COUNT * 3);
  const petalSeeds: Array<{ rx: number; rz: number; baseY: number; speed: number; phase: number }> = [];
  for (let i = 0; i < PETAL_COUNT; i++) {
    petalSeeds.push({
      rx: ((i * 37) % 52) - 26,
      rz: ((i * 53) % 46) - 23,
      baseY: 0.8 + (i % 7) * 1.1,
      speed: 0.16 + (i % 5) * 0.04,
      phase: i * 0.71,
    });
  }
  const petalGeo = trackGeo(new THREE.BufferGeometry());
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xfbcfe8,
      size: 0.24,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  const petalPoints = new THREE.Points(petalGeo, petalMat);
  petalPoints.position.set(lx, 0, lz + 16);
  group.add(petalPoints);

  // =========================================================================
  // 9. REAL-TIME 3D FISHING LINE + RED-AND-WHITE BOBBER + WATER RIPPLE RINGS
  // =========================================================================
  const LINE_SEGMENTS = 14;
  const linePosArr = new Float32Array((LINE_SEGMENTS + 1) * 3);
  const lineGeo = trackGeo(new THREE.BufferGeometry());
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePosArr, 3));
  const lineMat = trackMat(new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.85 }));
  const fishingLine = new THREE.Line(lineGeo, lineMat);
  fishingLine.visible = false;
  fishingLine.frustumCulled = false;
  group.add(fishingLine);

  const bobberGroup = new THREE.Group();
  bobberGroup.visible = false;
  const bobTop = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    coolerRedMat,
  );
  const bobBot = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)),
    coolerWhiteMat,
  );
  const bobStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6)), goldAccentMat);
  bobStem.position.y = 0.14;
  bobberGroup.add(bobTop, bobBot, bobStem);
  group.add(bobberGroup);

  const rippleGeo = trackGeo(new THREE.RingGeometry(0.22, 0.34, 24));
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  const bobberRipple1 = new THREE.Mesh(rippleGeo, rippleMat);
  const bobberRipple2 = new THREE.Mesh(rippleGeo, rippleMat);
  bobberRipple1.visible = false;
  bobberRipple2.visible = false;
  group.add(bobberRipple1, bobberRipple2);

  let lineState: FishingLineRenderState = {
    active: false,
    rodTipX: dx,
    rodTipY: 2,
    rodTipZ: dz,
    bobberX: dx,
    bobberY: 0.14,
    bobberZ: dz - 14,
    biting: false,
    reeling: false,
  };

  const setFishingLineState = (next: FishingLineRenderState) => {
    lineState = next;
  };

  // =========================================================================
  // 10. PIER ELEVATION, LAKE COLLISION & FISHING ZONES
  // =========================================================================
  const getDockGroundHeight = (x: number, z: number): number | null => {
    const rx = x - dx;
    const rz = z - dz;
    // Main pier deck
    if (rx >= -9.6 && rx <= 9.6 && rz >= -7.5 && rz <= 5.5) {
      return FISHING_DOCK_DECK_Y;
    }
    // Shop wing deck
    if (rx >= -15.8 && rx <= -9.4 && rz >= -1.8 && rz <= 5.5) {
      return FISHING_DOCK_DECK_Y;
    }
    // Entry stairs ramp (z = +5.5 -> +8.1)
    if (rx >= -3.1 && rx <= 3.1 && rz > 5.5 && rz <= 8.1) {
      const t = 1 - (rz - 5.5) / 2.6;
      return Math.max(0, FISHING_DOCK_DECK_Y * t);
    }
    return null;
  };

  const isOnFishingDock = (x: number, z: number): boolean => {
    const rx = x - dx;
    const rz = z - dz;
    return rx >= -9.8 && rx <= 9.8 && rz >= -7.8 && rz <= 5.6;
  };

  const isNearFishingShop = (x: number, z: number): boolean => {
    return Math.hypot(x - FISHING_SHOP_POS.x, z - FISHING_SHOP_POS.z) <= 5.8;
  };

  const getCastTargetForPlayer = (px: number, pz: number, yaw: number) => {
    // Cast cleanly out into the open pond water 11-15m ahead of the player
    const dist = 12.5;
    let tx = px + Math.sin(yaw) * dist;
    let tz = pz + Math.cos(yaw) * dist;
    // Clamp gently inside the fishing pond ellipse so the bobber ALWAYS lands in the water!
    const nx = (tx - lx) / (FISHING_LAKE_RX - 5);
    const nz = (tz - lz) / (FISHING_LAKE_RZ - 5);
    const mag = Math.hypot(nx, nz);
    if (mag > 0.88) {
      tx = lx + (nx / mag) * (FISHING_LAKE_RX - 5) * 0.86;
      tz = lz + (nz / mag) * (FISHING_LAKE_RZ - 5) * 0.86;
    }
    // Never land on the dock itself
    if (tz > dz - 9.2) tz = dz - 11.5;
    return { x: tx, y: 0.14, z: tz };
  };

  const resolveLakeBarrier = (pos: THREE.Vector3, radius: number) => {
    if (pos.y > 2.4) return;
    // Allow walking smoothly anywhere on the wooden pier or stairs
    if (getDockGroundHeight(pos.x, pos.z) !== null) return;

    // Push player gently out of the fishing pond ellipse if stepping off the shoreline
    const ex = (pos.x - lx) / (FISHING_LAKE_RX + radius);
    const ez = (pos.z - lz) / (FISHING_LAKE_RZ + radius);
    const d = Math.hypot(ex, ez);
    if (d < 1.0 && d > 0.001) {
      pos.x = lx + (ex / d) * (FISHING_LAKE_RX + radius);
      pos.z = lz + (ez / d) * (FISHING_LAKE_RZ + radius);
    }
  };

  const benches: SakuraBenchSpot[] = [
    {
      id: 'sakura-fishing-dock',
      x: dx + 2.2,
      y: FISHING_DOCK_DECK_Y,
      z: dz - 5.85,
      yaw: Math.PI,
      label: 'Fishing Hangout Pier',
      seats: fishingDockSeats,
      interactRadius: 6.2,
    },
  ];

  const photoSpots: SakuraPhotoSpot[] = [
    {
      id: 'fishing-pier-photo',
      name: 'Petalfall Fishing Pier',
      subtitle: 'Lantern-lit dock, water Torii, waterfall & Mt. Fuji',
      x: dx + 1.5,
      y: FISHING_DOCK_DECK_Y,
      z: dz - 3.8,
      playerYaw: 0, // Player faces camera toward south-side while framing Torii, Waterfall & Fuji behind!
      defaultPitch: -0.05,
      defaultDist: 6.5,
    },
  ];

  const update = (
    dt: number,
    elapsed: number,
    camX: number,
    camZ: number,
    dayFactor: number,
    animLevel: 'minimal' | 'normal' | 'full',
  ) => {
    const dist = Math.hypot(camX - lx, camZ - lz);
    if (dist < 140) {
      const nightGlow = Math.max(0.35, 1.25 - dayFactor * 0.72);
      pavLight.intensity = dist < 85 ? 3.2 * nightGlow : 0;
      // Scroll flowing waterfall texture downward
      waterfallTex.offset.y = (elapsed * 0.95) % 1;
      const foamPulse = 1 + Math.sin(elapsed * 4.5) * 0.14;
      foamRing1.scale.setScalar(foamPulse);
      foamRing2.scale.setScalar(1.25 + Math.cos(elapsed * 3.8) * 0.18);

      // Animate 18 swimming 3D fish beneath the pond water!
      for (let i = 0; i < swimmingFish.length; i++) {
        const f = swimmingFish[i];
        const a = elapsed * f.speed + f.phase;
        const fx = f.cx + Math.cos(a) * f.rx;
        const fz = f.cz + Math.sin(a) * f.rz;
        const vx = -Math.sin(a) * f.rx * f.speed;
        const vz = Math.cos(a) * f.rz * f.speed;
        f.mesh.position.set(fx, f.depth + Math.sin(elapsed * 2.4 + f.phase) * 0.02, fz);
        f.mesh.rotation.y = Math.atan2(vx, vz) + Math.sin(elapsed * 7.5 + f.phase) * 0.12;
      }

      // Gently falling pink sakura petals over the pier & lake
      if (animLevel !== 'minimal') {
        const attr = petalGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < PETAL_COUNT; i++) {
          const ps = petalSeeds[i];
          const life = (elapsed * ps.speed + ps.phase) % 1;
          const py = 8.2 * (1 - life) + 0.2;
          const swayX = Math.sin(elapsed * 1.4 + ps.phase) * 1.4;
          const swayZ = Math.cos(elapsed * 1.1 + ps.phase) * 1.1;
          attr.setXYZ(i, ps.rx + swayX, py, ps.rz + swayZ);
        }
        attr.needsUpdate = true;
      }
    } else {
      pavLight.intensity = 0;
    }

    // Update live 3D fishing line, floating/biting bobber & expanding water ripple rings
    fishingLine.visible = lineState.active;
    bobberGroup.visible = lineState.active;
    bobberRipple1.visible = lineState.active;
    bobberRipple2.visible = lineState.active;

    if (lineState.active) {
      const bobOsc = lineState.biting
        ? -0.14 + Math.sin(elapsed * 22) * 0.09
        : lineState.reeling
          ? Math.sin(elapsed * 16) * 0.06
          : Math.sin(elapsed * 3.4) * 0.035;
      const by = lineState.bobberY + bobOsc;
      const bx = lineState.bobberX + (lineState.reeling ? Math.sin(elapsed * 9) * 0.45 : 0);
      const bz = lineState.bobberZ + (lineState.reeling ? Math.cos(elapsed * 7) * 0.25 : 0);

      bobberGroup.position.set(bx, by, bz);
      bobberGroup.rotation.z = lineState.biting ? Math.sin(elapsed * 19) * 0.35 : Math.sin(elapsed * 2.1) * 0.08;

      const rip1 = (elapsed * (lineState.biting || lineState.reeling ? 1.8 : 0.75)) % 1;
      const rip2 = (rip1 + 0.5) % 1;
      bobberRipple1.position.set(bx, 0.145, bz);
      bobberRipple1.scale.setScalar(0.7 + rip1 * (lineState.biting ? 4.4 : 2.6));
      bobberRipple2.position.set(bx, 0.146, bz);
      bobberRipple2.scale.setScalar(0.7 + rip2 * (lineState.biting ? 4.4 : 2.6));
      rippleMat.opacity = (1 - Math.min(rip1, rip2) * 0.6) * (lineState.biting ? 0.92 : 0.55);

      const lineAttr = lineGeo.attributes.position as THREE.BufferAttribute;
      const sagAmount = lineState.reeling ? 0.18 : 0.85;
      for (let i = 0; i <= LINE_SEGMENTS; i++) {
        const t = i / LINE_SEGMENTS;
        const lxI = THREE.MathUtils.lerp(lineState.rodTipX, bx, t);
        const lzI = THREE.MathUtils.lerp(lineState.rodTipZ, bz, t);
        const sag = Math.sin(t * Math.PI) * sagAmount;
        const lyI = THREE.MathUtils.lerp(lineState.rodTipY, by + 0.18, t) - sag;
        lineAttr.setXYZ(i, lxI, lyI, lzI);
      }
      lineAttr.needsUpdate = true;
    }
    void dt;
  };

  return {
    group,
    benches,
    photoSpots,
    getDockGroundHeight,
    resolveLakeBarrier,
    isOnFishingDock,
    isNearFishingShop,
    getCastTargetForPlayer,
    setFishingLineState,
    update,
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
    },
  };
}
