import * as THREE from 'three';
import type {
  AuraStyle,
  HeadpieceStyle,
  ShoulderStyle,
  WingStyle,
} from '../types/rig';

export interface AnimatedAccessoryHandle {
  group: THREE.Group;
  style: string;
  update: (t: number, isFlying: boolean, isSeated: boolean) => void;
  dispose: () => void;
}

export interface ExtraWingRigHandle {
  group: THREE.Group;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  spinGroup?: THREE.Group;
  style: Exclude<WingStyle, 'none'>;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  texs: THREE.Texture[];
}

function createStarShape(outerR: number, innerR: number, points = 4): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function createLeafGeometry(length: number, width: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(length * 0.28, width * 0.58, length * 0.72, width * 0.42, length, 0);
  s.bezierCurveTo(length * 0.72, -width * 0.42, length * 0.28, -width * 0.58, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.009);
  return geo;
}

function createGalaxyRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.25, '#818cf8');
  grad.addColorStop(0.55, '#c084fc');
  grad.addColorStop(0.8, '#f472b6');
  grad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 64);

  // Twinkling nebula stars
  for (let i = 0; i < 65; i++) {
    const x = (i * 37) % 256;
    const y = (i * 19) % 64;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(224,242,254,0.65)';
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 2.2 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createKatanaWrapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Deep obsidian black base wrap (tsuka-ito)
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, 128, 256);

  // Crisp glowing electric-blue diamond openings (samegawa under-glow)
  const rows = 9;
  const cols = 4;
  const cellW = 128 / cols;
  const cellH = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cx = (col + 0.5) * cellW;
      const cy = (r + 0.5) * cellH;
      const dx = cellW * 0.34;
      const dy = cellH * 0.36;

      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, dx * 1.15);
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(0.45, '#38bdf8');
      grad.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(cx, cy - dy);
      ctx.lineTo(cx + dx, cy);
      ctx.lineTo(cx, cy + dy);
      ctx.lineTo(cx - dx, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Diagonal matte black cord criss-cross straps over the glowing blue diamonds
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 4.2;
  for (let r = -2; r <= rows + 2; r++) {
    const y0 = r * cellH;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(128, y0 + cellH * 4);
    ctx.moveTo(128, y0);
    ctx.lineTo(0, y0 + cellH * 4);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Creates an organic curved 3D flame tongue geometry rooted at y = 0 pointing upward along +Y. */
function createFlameTongueGeometry(radius: number, height: number): THREE.ConeGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 8, 5, false);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const frac = y / height;
    // Graceful organic S-whip flame curve
    const swayX = Math.sin(frac * Math.PI * 1.35) * radius * 0.65 * frac;
    const swayZ = Math.cos(frac * Math.PI * 1.1) * radius * 0.35 * frac;
    pos.setX(i, pos.getX(i) * (1 - frac * 0.25) + swayX);
    pos.setZ(i, pos.getZ(i) * (1 - frac * 0.25) + swayZ);
  }
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 1. EXTRA-RARE BACK WINGS & DECORATIONS (Crystal, Cosmic, Forest)
// ============================================================================

/**
 * Frozen Sovereign — Crystal Wings: grand sweeping multi-prism glacial crystal blades
 * radiating outward from a frost-diamond dorsal crest.
 */
export function buildCrystalWings(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_CrystalWings';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const iceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xa5f3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      roughness: 0.1,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
    }),
  );
  const deepIceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.22,
      clearcoat: 1.0,
      flatShading: true,
    }),
  );
  const silverFrostMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.18,
    }),
  );

  // Dorsal glacial diamond mount
  const coreCrystal = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
    deepIceMat,
  );
  coreCrystal.scale.set(0.9, 1.55, 0.55);
  group.add(coreCrystal);

  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.24, 0));

  const buildSide = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.06, -0.05);

    // Sweeping silver-ice wing spine arch
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.56, 0.62, -0.14),
      new THREE.Vector3(side * 1.28, 1.02, -0.22),
      new THREE.Vector3(side * 1.98, 0.92, -0.18),
    ]);
    const spine = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(archCurve, 16, 0.04, 6, false)),
      silverFrostMat,
    );
    pivot.add(spine);

    // 8 Long Outer Crystal Wing Blades fanning in a sweeping diamond-feather arc
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const pt = archCurve.getPoint(0.18 + t * 0.82);
      const blade = new THREE.Mesh(shardGeo, i % 2 === 0 ? iceMat : deepIceMat);
      const len = 3.2 + Math.sin(t * Math.PI) * 1.9;
      blade.scale.set(len, 0.52 - t * 0.12, 0.24);
      const angle = -1.12 + t * 1.48;
      blade.position.set(
        pt.x + side * Math.cos(angle) * (len * 0.13),
        pt.y + Math.sin(angle) * (len * 0.13),
        pt.z - 0.04,
      );
      blade.rotation.z = side === 1 ? angle : Math.PI - angle;
      blade.rotation.y = side * 0.18;
      blade.castShadow = true;
      pivot.add(blade);
    }

    // 6 Floating Inner Glacial Prism Accents hovering cleanly between blades
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const pt = archCurve.getPoint(0.12 + t * 0.72);
      const prism = new THREE.Mesh(shardGeo, iceMat);
      prism.scale.set(1.65, 0.36, 0.22);
      const angle = -0.9 + t * 1.15;
      prism.position.set(pt.x, pt.y + 0.04, pt.z - 0.12);
      prism.rotation.z = side === 1 ? angle : Math.PI - angle;
      pivot.add(prism);
    }

    return pivot;
  };

  const leftPivot = buildSide(1);
  const rightPivot = buildSide(-1);
  group.add(leftPivot, rightPivot);

  return { group, leftPivot, rightPivot, style: 'crystal', geos, mats, texs };
}

/**
 * Cosmic Entity — Cosmic Back Decoration: grand rotating celestial astrolabe ring,
 * luminous starburst compass, twin crescent energy wings, and nebula crystal core.
 */
export function buildCosmicBack(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_CosmicBack';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const galTex = createGalaxyRingTexture();
  texs.push(galTex);

  const nebulaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: galTex,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.45,
    }),
  );
  const goldAstralMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      metalness: 0.92,
      roughness: 0.2,
    }),
  );
  const starGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
    }),
  );

  // Central rotating celestial astrolabe wheel behind upper back
  const spinGroup = new THREE.Group();
  spinGroup.position.set(0, 0.25, -0.22);
  group.add(spinGroup);

  const outerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.18, 0.042, 12, 48)),
    nebulaMat,
  );
  spinGroup.add(outerRing);

  const innerGoldRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.82, 0.028, 10, 40)),
    goldAstralMat,
  );
  spinGroup.add(innerGoldRing);

  // 8 golden astral compass rays radiating around the wheel
  const rayGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.42, 4));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isCardinal = i % 2 === 0;
    const ray = new THREE.Mesh(rayGeo, isCardinal ? goldAstralMat : starGlowMat);
    const r = isCardinal ? 1.38 : 1.02;
    ray.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    ray.rotation.z = a - Math.PI / 2;
    ray.scale.setScalar(isCardinal ? 1.2 : 0.72);
    spinGroup.add(ray);
  }

  // Twin sweeping astral crescent wing arcs on left & right pivots
  const starGeo = trackGeo(
    new THREE.ExtrudeGeometry(createStarShape(0.16, 0.05, 4), {
      depth: 0.03,
      bevelEnabled: false,
    }),
  );
  starGeo.translate(0, 0, -0.015);

  const buildArcWing = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 0.12, -0.18);

    const upperArc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, 0),
      new THREE.Vector3(side * 0.78, 0.88, -0.12),
      new THREE.Vector3(side * 1.72, 1.18, -0.16),
      new THREE.Vector3(side * 2.38, 0.65, -0.1),
    ]);
    const upperMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(upperArc, 22, 0.048, 8, false)),
      nebulaMat,
    );
    pivot.add(upperMesh);

    const lowerArc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.1, 0),
      new THREE.Vector3(side * 0.68, -0.18, -0.1),
      new THREE.Vector3(side * 1.48, -0.68, -0.12),
      new THREE.Vector3(side * 1.98, -0.25, -0.08),
    ]);
    const lowerMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(lowerArc, 18, 0.035, 8, false)),
      goldAstralMat,
    );
    pivot.add(lowerMesh);

    // Floating cosmic 4-point star ornaments suspended along the wing arcs
    for (let i = 0; i < 4; i++) {
      const pt = upperArc.getPoint(0.28 + i * 0.22);
      const star = new THREE.Mesh(starGeo, i % 2 === 0 ? starGlowMat : goldAstralMat);
      star.position.set(pt.x, pt.y - 0.16, pt.z - 0.04);
      star.scale.setScalar(0.85 + (i % 2) * 0.4);
      pivot.add(star);
    }

    return pivot;
  };

  const leftPivot = buildArcWing(1);
  const rightPivot = buildArcWing(-1);
  group.add(leftPivot, rightPivot);

  return { group, leftPivot, rightPivot, spinGroup, style: 'cosmic', geos, mats, texs };
}

/**
 * Ancient Forest Spirit — Glowing Leaf & Vine Wings: sweeping curved mossy branches
 * adorned with bioluminescent emerald & golden forest leaves.
 */
export function buildForestWings(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_ForestWings';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b321d,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const glowLeafMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.05,
      sheen: 0.5,
    }),
  );
  const goldenLeafMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xa3e635,
      emissive: 0x65a30d,
      emissiveIntensity: 0.55,
      roughness: 0.38,
      metalness: 0.05,
    }),
  );

  // Mossy knot core on back
  const coreKnot = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(0.18, 0)),
    barkMat,
  );
  coreKnot.scale.set(1.1, 1.35, 0.5);
  group.add(coreKnot);

  const bigLeafGeo = trackGeo(createLeafGeometry(0.76, 0.32));
  const smallLeafGeo = trackGeo(createLeafGeometry(0.46, 0.22));

  const buildSide = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.05, -0.05);

    const mainVine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.55, 0.56, -0.14),
      new THREE.Vector3(side * 1.32, 0.96, -0.22),
      new THREE.Vector3(side * 2.08, 0.72, -0.18),
    ]);
    pivot.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(mainVine, 20, 0.046, 7, false)),
        barkMat,
      ),
    );

    const lowerVine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.08, 0),
      new THREE.Vector3(side * 0.52, -0.18, -0.12),
      new THREE.Vector3(side * 1.24, -0.52, -0.16),
      new THREE.Vector3(side * 1.72, -0.34, -0.14),
    ]);
    pivot.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(lowerVine, 16, 0.032, 7, false)),
        barkMat,
      ),
    );

    // 10 Lush glowing leaf blades fanning along upper vine
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const pt = mainVine.getPoint(0.12 + t * 0.88);
      const leaf = new THREE.Mesh(
        i % 3 === 0 ? smallLeafGeo : bigLeafGeo,
        i % 2 === 0 ? glowLeafMat : goldenLeafMat,
      );
      leaf.position.copy(pt);
      const angle = -0.95 + t * 1.32;
      leaf.rotation.order = 'YXZ';
      leaf.rotation.set(0.12, side === 1 ? 0.18 : Math.PI - 0.18, angle);
      leaf.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.42);
      leaf.castShadow = true;
      pivot.add(leaf);
    }

    // 6 Cascading lower vine leaves
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const pt = lowerVine.getPoint(0.2 + t * 0.8);
      const leaf = new THREE.Mesh(smallLeafGeo, i % 2 === 0 ? goldenLeafMat : glowLeafMat);
      leaf.position.copy(pt);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.set(0.08, side === 1 ? 0.22 : Math.PI - 0.22, -0.75 + t * 0.72);
      pivot.add(leaf);
    }

    return pivot;
  };

  const leftPivot = buildSide(1);
  const rightPivot = buildSide(-1);
  group.add(leftPivot, rightPivot);

  return { group, leftPivot, rightPivot, style: 'forest', geos, mats, texs };
}

/**
 * DARK Blue Flame — Twin Back Katanas: dual parallel Japanese katanas strapped diagonally
 * across the back with glowing electric-blue diamond-wrapped hilts rising over the shoulder,
 * polished obsidian scabbards inlaid with glowing blue plasma veins, and chrome-blue tsuba guards.
 */
export function buildTwinKatanas(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_TwinKatanas';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const wrapTex = createKatanaWrapTexture();
  texs.push(wrapTex);

  const scabbardMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0e17,
      roughness: 0.18,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    }),
  );
  const hiltWrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wrapTex,
      emissive: 0x2563eb,
      emissiveMap: wrapTex,
      emissiveIntensity: 1.15,
      roughness: 0.45,
      metalness: 0.2,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.94,
      roughness: 0.18,
    }),
  );
  const blueGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    }),
  );
  const harnessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.72,
      metalness: 0.3,
    }),
  );

  // Sleek dark dorsal mounting plate with glowing blue chevron accent
  const mountPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.52, 0.08)),
    harnessMat,
  );
  mountPlate.position.set(0, -0.04, -0.02);
  group.add(mountPlate);

  const mountGlow = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.11, 0)),
    blueGlowMat,
  );
  mountGlow.scale.set(0.9, 1.4, 0.45);
  mountGlow.position.set(0, -0.04, -0.075);
  group.add(mountGlow);

  // Shared geometries for both parallel katanas
  const sayaGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.046, 2.38, 12));
  const energyStripGeo = trackGeo(new THREE.BoxGeometry(0.022, 2.15, 0.092));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.09, 12));
  const tsubaGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.036, 18));
  const tsubaRingGeo = trackGeo(new THREE.TorusGeometry(0.142, 0.014, 8, 22));
  tsubaRingGeo.rotateX(Math.PI / 2);
  const hiltGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.056, 0.88, 12));
  const pommelGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.054, 0.08, 12));
  const tipCapGeo = trackGeo(new THREE.ConeGeometry(0.046, 0.16, 10));
  tipCapGeo.rotateX(Math.PI);

  const buildKatana = (offsetX: number, offsetY: number, offsetZ: number, tiltZ: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(offsetX, offsetY, offsetZ);
    pivot.rotation.z = tiltZ;
    pivot.rotation.x = 0.06;

    // Glossy obsidian scabbard (saya) extending diagonally down-left across back
    const saya = new THREE.Mesh(sayaGeo, scabbardMat);
    saya.scale.set(0.75, 1, 1.25);
    saya.position.y = -0.58;
    saya.castShadow = true;
    pivot.add(saya);

    // Glowing electric-blue plasma energy vein running down the scabbard spine
    const strip = new THREE.Mesh(energyStripGeo, blueGlowMat);
    strip.position.set(0, -0.56, -0.018);
    pivot.add(strip);

    // Metallic kojiri scabbard tip + glowing blue ring
    const tipCap = new THREE.Mesh(tipCapGeo, chromeMat);
    tipCap.scale.set(0.78, 1, 1.25);
    tipCap.position.y = -1.84;
    pivot.add(tipCap);

    // Koiguchi metallic scabbard mouth collar
    const collar = new THREE.Mesh(collarGeo, chromeMat);
    collar.scale.set(0.8, 1, 1.28);
    collar.position.y = 0.62;
    pivot.add(collar);

    // Ornate metallic circular Tsuba handguard + glowing electric-blue rim
    const tsuba = new THREE.Mesh(tsubaGeo, chromeMat);
    tsuba.position.y = 0.70;
    tsuba.castShadow = true;
    pivot.add(tsuba);

    const tsubaRing = new THREE.Mesh(tsubaRingGeo, blueGlowMat);
    tsubaRing.position.y = 0.70;
    pivot.add(tsubaRing);

    // Glowing blue-diamond wrapped Tsuka katana hilt rising high over the shoulder
    const hilt = new THREE.Mesh(hiltGeo, hiltWrapMat);
    hilt.scale.set(0.78, 1, 1.18);
    hilt.position.y = 1.16;
    hilt.castShadow = true;
    pivot.add(hilt);

    // Chrome Kashira pommel cap
    const pommel = new THREE.Mesh(pommelGeo, chromeMat);
    pommel.scale.set(0.8, 1, 1.2);
    pommel.position.y = 1.62;
    pivot.add(pommel);

    const pommelGem = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.045, 0)),
      blueGlowMat,
    );
    pommelGem.position.y = 1.67;
    pivot.add(pommelGem);

    return pivot;
  };

  // Two sleek parallel katanas rising diagonally above the viewer's right (+X) shoulder
  // just like the DARK Blue Flame reference!
  const leftPivot = buildKatana(0.18, 0.16, -0.14, -0.62);
  const rightPivot = buildKatana(0.46, -0.08, -0.22, -0.74);
  group.add(leftPivot, rightPivot);

  return { group, leftPivot, rightPivot, style: 'twinKatanas', geos, mats, texs };
}

/**
 * Generates a high-contrast royal-blue to charred-black tattered wing feather texture.
 */
function createCobaltWingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.35, '#1d4ed8');
  grad.addColorStop(0.72, '#1e3a8a');
  grad.addColorStop(0.9, '#090d1a');
  grad.addColorStop(1, '#04060d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Electric cobalt feather barbs & dark tattered edge streaks
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * 256;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(5, 8, 18, 0.52)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(128, y + (i % 2 === 0 ? 18 : -12), 256, y + 26);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cobalt Crystal Reaper: 4 Massive Tattered Electric-Blue & Black-Tipped Demon/Fallen-Angel Wings
 * (2 towering upper wings + 2 dramatic lower wings fanning out from the back!).
 */
export function buildCobaltQuadWings(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_CobaltQuadWings';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const wingTex = createCobaltWingTexture();
  texs.push(wingTex);

  const cobaltFeatherMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      map: wingTex,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.65,
      roughness: 0.34,
      metalness: 0.18,
      clearcoat: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  const brightEdgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.15,
      roughness: 0.24,
      metalness: 0.25,
      side: THREE.DoubleSide,
    }),
  );
  const darkBoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090e1c,
      roughness: 0.38,
      metalness: 0.55,
    }),
  );

  // Helper: sculpted tattered jagged wing-blade silhouette extending along +X and drooping down (-Y)
  const makeTatteredBladeGeo = (len: number, w: number, depth: number, droop: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(len * 0.25, w * 0.52, len * 0.68, w * 0.28, len, -droop);
    // Jagged tattered trailing notches along bottom edge!
    sh.lineTo(len * 0.78, -droop * 0.82 - w * 0.22);
    sh.lineTo(len * 0.84, -droop * 0.65 - w * 0.04);
    sh.lineTo(len * 0.56, -droop * 0.48 - w * 0.36);
    sh.lineTo(len * 0.60, -droop * 0.34 - w * 0.14);
    sh.lineTo(len * 0.32, -droop * 0.22 - w * 0.38);
    sh.lineTo(len * 0.20, -w * 0.16);
    sh.closePath();

    const g = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.45,
      bevelSize: 0.015,
      bevelSegments: 1,
      curveSegments: 8,
    });
    g.translate(0, 0, -depth * 0.5);
    return trackGeo(g);
  };

  // Sculpted upper & lower wing tattered blade geometries
  const upperPrimaryGeo = makeTatteredBladeGeo(2.35, 0.56, 0.045, 0.95);
  const upperMidGeo = makeTatteredBladeGeo(1.88, 0.46, 0.04, 1.05);
  const upperInnerGeo = makeTatteredBladeGeo(1.36, 0.42, 0.036, 0.92);

  const lowerPrimaryGeo = makeTatteredBladeGeo(1.75, 0.46, 0.04, 0.88);
  const lowerInnerGeo = makeTatteredBladeGeo(1.26, 0.38, 0.034, 0.78);

  const spineTubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.55, 0.62, -0.10),
    new THREE.Vector3(1.35, 0.86, -0.18),
    new THREE.Vector3(2.15, 0.38, -0.22),
  ]);
  const upperSpineGeo = trackGeo(new THREE.TubeGeometry(spineTubeCurve, 14, 0.055, 8, false));

  const lowerSpineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.35, -0.02),
    new THREE.Vector3(0.48, -0.20, -0.08),
    new THREE.Vector3(1.18, -0.28, -0.14),
    new THREE.Vector3(1.72, -0.78, -0.18),
  ]);
  const lowerSpineGeo = trackGeo(new THREE.TubeGeometry(lowerSpineCurve, 12, 0.042, 8, false));

  // Center dorsal mounting clasp
  const hub = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), darkBoneMat);
  hub.scale.set(1.1, 1.4, 0.55);
  group.add(hub);

  const buildHalfQuadWing = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24, 0.18, -0.06);

    const inner = new THREE.Group();
    inner.scale.x = side;
    pivot.add(inner);

    // --- UPPER TOWERING TATTERED BLUE WING ---
    const upperGroup = new THREE.Group();
    upperGroup.position.set(0, 0.14, 0);
    inner.add(upperGroup);

    const uSpine = new THREE.Mesh(upperSpineGeo, darkBoneMat);
    uSpine.castShadow = true;
    upperGroup.add(uSpine);

    // Glowing electric-blue leading ridge highlight
    const ridgeHighlight = new THREE.Mesh(upperSpineGeo, brightEdgeMat);
    ridgeHighlight.scale.set(0.96, 0.72, 0.72);
    ridgeHighlight.position.set(0.05, 0.04, 0.03);
    upperGroup.add(ridgeHighlight);

    const upperPlumes: Array<{
      geo: THREE.BufferGeometry;
      pos: [number, number, number];
      rz: number;
      ry: number;
      mat: THREE.Material;
    }> = [
      { geo: upperPrimaryGeo, pos: [0.38, 0.54, -0.08], rz: 0.34, ry: -0.08, mat: cobaltFeatherMat },
      { geo: upperPrimaryGeo, pos: [0.62, 0.68, -0.12], rz: 0.04, ry: -0.14, mat: cobaltFeatherMat },
      { geo: upperMidGeo, pos: [0.46, 0.42, -0.07], rz: -0.26, ry: -0.06, mat: cobaltFeatherMat },
      { geo: upperInnerGeo, pos: [0.24, 0.22, -0.04], rz: -0.58, ry: -0.02, mat: cobaltFeatherMat },
      { geo: upperInnerGeo, pos: [0.95, 0.66, -0.14], rz: -0.18, ry: -0.18, mat: brightEdgeMat },
    ];
    for (const pl of upperPlumes) {
      const m = new THREE.Mesh(pl.geo, pl.mat);
      m.position.set(...pl.pos);
      m.rotation.set(0, pl.ry, pl.rz);
      m.castShadow = true;
      upperGroup.add(m);
    }

    // --- LOWER DRAMATIC TATTERED BLUE WING ---
    const lowerGroup = new THREE.Group();
    lowerGroup.position.set(0.04, -0.42, -0.04);
    lowerGroup.rotation.z = -0.18;
    inner.add(lowerGroup);

    const lSpine = new THREE.Mesh(lowerSpineGeo, darkBoneMat);
    lSpine.castShadow = true;
    lowerGroup.add(lSpine);

    const lowerPlumes: Array<{
      geo: THREE.BufferGeometry;
      pos: [number, number, number];
      rz: number;
      ry: number;
      mat: THREE.Material;
    }> = [
      { geo: lowerPrimaryGeo, pos: [0.26, -0.18, -0.05], rz: 0.06, ry: -0.06, mat: cobaltFeatherMat },
      { geo: lowerPrimaryGeo, pos: [0.44, -0.26, -0.09], rz: -0.28, ry: -0.12, mat: cobaltFeatherMat },
      { geo: lowerInnerGeo, pos: [0.22, -0.34, -0.04], rz: -0.62, ry: -0.04, mat: cobaltFeatherMat },
      { geo: lowerInnerGeo, pos: [0.68, -0.32, -0.11], rz: -0.44, ry: -0.14, mat: brightEdgeMat },
    ];
    for (const pl of lowerPlumes) {
      const m = new THREE.Mesh(pl.geo, pl.mat);
      m.position.set(...pl.pos);
      m.rotation.set(0, pl.ry, pl.rz);
      m.castShadow = true;
      lowerGroup.add(m);
    }

    return pivot;
  };

  const leftPivot = buildHalfQuadWing(1);
  const rightPivot = buildHalfQuadWing(-1);
  group.add(leftPivot, rightPivot);

  return { group, leftPivot, rightPivot, style: 'cobaltQuad', geos, mats, texs };
}

/**
 * Cobalt Crystal Reaper: 3D Glowing Faceted Neon-Blue Crystal Gauntlet Cluster
 * attached non-destructively to the character's right forearm (`j.rightElbow`),
 * matching the crystalline glowing blue right arm in the reference outfit!
 */
export function buildCobaltCrystalArm(): AnimatedAccessoryHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_CobaltCrystalArm';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const deepSapphireMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d4ed8,
      emissive: 0x1d4ed8,
      emissiveIntensity: 1.25,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 1.0,
    }),
  );
  const electricCyanMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.85,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
    }),
  );
  const brightCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
    }),
  );

  // Subtle local blue glow illuminating the sleeve & torso beside the crystal arm
  const armLight = new THREE.PointLight(0x0ea5e9, 2.8, 5.5, 1.5);
  armLight.position.set(0, -0.58, 0.55);
  group.add(armLight);

  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  const prismGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.44, 5));

  // Dense organic cluster of 22 faceted glowing blue crystal shards wrapping around the right forearm & hand
  // (in j.rightElbow local space: forearm spans y = 0..-0.62, hand spans y = -0.62..-1.18, arm width ±0.5)
  const shardSpecs: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    scale: [number, number, number];
    mat: THREE.Material;
    usePrism?: boolean;
  }> = [
    // Lower wrist / fist glowing crystal crust (brightest!)
    { pos: [0.0, -0.92, 0.50], rot: [0.55, 0.1, 0.15], scale: [1.1, 1.45, 0.9], mat: electricCyanMat, usePrism: true },
    { pos: [-0.36, -0.88, 0.36], rot: [0.42, 0.5, 0.72], scale: [1.0, 1.35, 0.9], mat: electricCyanMat, usePrism: true },
    { pos: [0.32, -0.90, 0.38], rot: [0.45, -0.4, -0.62], scale: [0.95, 1.28, 0.85], mat: brightCoreMat, usePrism: true },
    { pos: [-0.46, -0.86, 0.0], rot: [0.1, 0.2, 1.12], scale: [1.05, 1.32, 0.9], mat: electricCyanMat, usePrism: true },
    { pos: [0.44, -0.86, -0.06], rot: [-0.1, -0.2, -1.08], scale: [0.95, 1.2, 0.85], mat: deepSapphireMat, usePrism: true },
    { pos: [-0.14, -0.94, -0.48], rot: [-0.55, 0.2, 0.2], scale: [1.0, 1.3, 0.85], mat: deepSapphireMat, usePrism: true },
    { pos: [0.22, -0.88, -0.44], rot: [-0.48, -0.3, -0.25], scale: [0.95, 1.25, 0.85], mat: electricCyanMat, usePrism: true },
    { pos: [-0.18, -1.06, 0.22], rot: [2.4, 0.2, 0.3], scale: [0.9, 1.15, 0.85], mat: brightCoreMat },
    { pos: [0.18, -1.06, -0.12], rot: [-2.4, -0.2, -0.25], scale: [0.88, 1.12, 0.85], mat: electricCyanMat },

    // Mid-forearm climbing jagged crystal cluster
    { pos: [-0.16, -0.64, 0.50], rot: [0.35, 0.2, 0.28], scale: [1.15, 1.55, 0.95], mat: electricCyanMat, usePrism: true },
    { pos: [0.24, -0.60, 0.46], rot: [0.42, -0.3, -0.32], scale: [1.0, 1.4, 0.85], mat: deepSapphireMat, usePrism: true },
    { pos: [-0.48, -0.58, 0.16], rot: [0.25, 0.4, 0.92], scale: [1.12, 1.5, 0.9], mat: electricCyanMat, usePrism: true },
    { pos: [-0.46, -0.54, -0.26], rot: [-0.28, 0.3, 0.98], scale: [1.02, 1.38, 0.88], mat: deepSapphireMat, usePrism: true },
    { pos: [0.44, -0.62, 0.14], rot: [0.22, -0.3, -0.86], scale: [0.92, 1.28, 0.82], mat: electricCyanMat, usePrism: true },
    { pos: [0.06, -0.62, -0.48], rot: [-0.45, 0.1, -0.15], scale: [1.08, 1.42, 0.9], mat: deepSapphireMat, usePrism: true },
    { pos: [-0.28, -0.74, 0.44], rot: [0.3, 0.1, 0.45], scale: [0.9, 1.25, 0.85], mat: brightCoreMat },

    // Upper-forearm scattered jagged sapphire spikes tapering into black sleeve!
    { pos: [-0.26, -0.32, 0.46], rot: [0.28, 0.2, 0.36], scale: [0.95, 1.35, 0.8], mat: deepSapphireMat, usePrism: true },
    { pos: [0.14, -0.26, 0.46], rot: [0.22, -0.2, -0.18], scale: [0.85, 1.2, 0.78], mat: electricCyanMat, usePrism: true },
    { pos: [-0.48, -0.28, -0.04], rot: [0.1, 0.1, 0.82], scale: [0.92, 1.3, 0.82], mat: deepSapphireMat, usePrism: true },
    { pos: [-0.14, -0.30, -0.46], rot: [-0.32, 0.2, 0.22], scale: [0.85, 1.18, 0.78], mat: deepSapphireMat, usePrism: true },
    { pos: [-0.36, -0.08, 0.34], rot: [0.24, 0.3, 0.52], scale: [0.72, 1.05, 0.68], mat: electricCyanMat, usePrism: true },
    { pos: [0.04, -0.44, 0.48], rot: [0.35, 0.0, 0.08], scale: [0.88, 1.15, 0.8], mat: brightCoreMat },
  ];

  for (const s of shardSpecs) {
    const m = new THREE.Mesh(s.usePrism ? prismGeo : shardGeo, s.mat);
    m.position.set(...s.pos);
    m.rotation.set(...s.rot);
    m.scale.set(...s.scale);
    group.add(m);
  }

  return {
    group,
    style: 'cobaltCrystalArm',
    update(t) {
      const pulse = 1.65 + Math.sin(t * 4.2) * 0.35;
      electricCyanMat.emissiveIntensity = pulse;
      deepSapphireMat.emissiveIntensity = 1.05 + Math.sin(t * 3.4 + 1.1) * 0.25;
      armLight.intensity = 2.4 + Math.sin(t * 5.0) * 0.6;
    },
    dispose() {
      group.remove(armLight);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// 2. EXTRA-RARE HEADPIECES (Crowns, Halos, Horns, Giant Antlers + Flowers)
// ============================================================================

export function buildHeadpiece(style: Exclude<HeadpieceStyle, 'none'>): AnimatedAccessoryHandle {
  const group = new THREE.Group();
  group.name = `Accessory_Headpiece_${style}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  let haloPivot: THREE.Group | null = null;
  const orbitingStars: THREE.Object3D[] = [];
  const hornFlames: Array<{ mesh: THREE.Mesh; phase: number; baseY: number; baseScale: number }> = [];

  if (style === 'divineCrown') {
    // 1. Divine Emperor: Golden Halo + Ornate Celestial Crown
    const goldMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.32,
        metalness: 0.94,
        roughness: 0.16,
        clearcoat: 0.8,
      }),
    );
    const haloGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.35,
        metalness: 0.5,
        roughness: 0.15,
      }),
    );
    const sapphireMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        roughness: 0.1,
        clearcoat: 1,
      }),
    );

    // Sculpted Celestial Crown band perched cleanly on crown of head (y = 1.13)
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.55, 0.055, 10, 32)),
      goldMat,
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.13;
    band.castShadow = true;
    group.add(band);

    // 8 Celestial crown spires (tallest royal sunburst spire at front +Z)
    const spireGeo = trackGeo(new THREE.ConeGeometry(0.062, 0.34, 5));
    const gemGeo = trackGeo(new THREE.OctahedronGeometry(0.055, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const isFront = i === 2; // sin(PI/2)=1 -> +Z front
      const isMajor = i % 2 === 0;
      const spire = new THREE.Mesh(spireGeo, goldMat);
      spire.position.set(Math.cos(a) * 0.55, 1.28 + (isFront ? 0.08 : 0), Math.sin(a) * 0.55);
      spire.scale.set(isFront ? 1.3 : 1, isFront ? 1.45 : isMajor ? 1.05 : 0.72, 1);
      group.add(spire);

      if (isMajor) {
        const gem = new THREE.Mesh(gemGeo, sapphireMat);
        gem.position.set(Math.cos(a) * 0.59, 1.16, Math.sin(a) * 0.59);
        group.add(gem);
      }
    }

    // Floating Golden Halo with radiating sun-spikes hovering above the crown
    haloPivot = new THREE.Group();
    haloPivot.position.set(0, 1.56, -0.06);
    haloPivot.rotation.x = -0.14;
    group.add(haloPivot);

    const haloRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.66, 0.042, 12, 42)),
      haloGlowMat,
    );
    haloRing.rotation.x = Math.PI / 2;
    haloPivot.add(haloRing);

    const sunSpikeGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.22, 4));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spike = new THREE.Mesh(sunSpikeGeo, goldMat);
      spike.position.set(Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78);
      spike.rotation.z = -Math.PI / 2;
      spike.rotation.y = -a;
      haloPivot.add(spike);
    }
  } else if (style === 'abyssCrown') {
    // 2. Abyss Monarch: Sweeping Curved Black Demon Horns + Spiked Dark Iron Ruby Crown
    const hornMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x111116,
        roughness: 0.26,
        metalness: 0.55,
        clearcoat: 0.7,
      }),
    );
    const darkIronMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1f1f26,
        metalness: 0.85,
        roughness: 0.3,
      }),
    );
    const crimsonGemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.4,
        roughness: 0.14,
      }),
    );

    // Twin dramatic curving obsidian horns sweeping outward, back, then curling sharply upward
    for (const side of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.36, 1.04, 0.14),
        new THREE.Vector3(side * 0.68, 1.24, 0.04),
        new THREE.Vector3(side * 0.96, 1.54, -0.18),
        new THREE.Vector3(side * 0.82, 1.94, -0.1),
      ]);
      // Tapered horn built from 3 smoothly narrowing tube segments + sharp cone tip
      const baseSeg = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(hornCurve, 18, 0.082, 10, false)),
        hornMat,
      );
      baseSeg.castShadow = true;
      group.add(baseSeg);

      const tipCone = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.075, 0.3, 8)),
        hornMat,
      );
      tipCone.position.set(side * 0.79, 2.04, -0.08);
      tipCone.rotation.z = side * 0.25;
      group.add(tipCone);

      // Glowing crimson horn-root band
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.095, 0.018, 8, 16)),
        crimsonGemMat,
      );
      ring.position.set(side * 0.44, 1.1, 0.11);
      ring.rotation.set(0.4, side * 0.6, 0.5);
      group.add(ring);
    }

    // Jagged Dark Iron Crown band with burning crimson front core
    const crownBand = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.56, 0.052, 8, 28)),
      darkIronMat,
    );
    crownBand.rotation.x = Math.PI / 2;
    crownBand.position.y = 1.13;
    group.add(crownBand);

    const shardGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.36, 4));
    for (let i = 0; i < 7; i++) {
      const a = -0.35 + (i / 6) * (Math.PI + 0.7);
      const isCenter = i === 3;
      const spike = new THREE.Mesh(shardGeo, darkIronMat);
      spike.position.set(Math.cos(a) * 0.56, 1.29 + (isCenter ? 0.1 : 0), Math.sin(a) * 0.56);
      spike.scale.set(isCenter ? 1.25 : 0.9, isCenter ? 1.5 : 0.95, 0.9);
      group.add(spike);
    }

    const frontRuby = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.095, 0)),
      crimsonGemMat,
    );
    frontRuby.scale.set(0.85, 1.35, 0.65);
    frontRuby.position.set(0, 1.22, 0.6);
    group.add(frontRuby);
  } else if (style === 'galaxyHalo') {
    // 3. Cosmic Entity: Tilted Galaxy Nebula Halo + Orbiting 3D Star Ornaments
    const galTex = createGalaxyRingTexture();
    texs.push(galTex);

    const nebulaRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: galTex,
        emissive: 0x8b5cf6,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      }),
    );
    const starMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.1,
        roughness: 0.15,
      }),
    );
    const cyanStarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa5f3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.2,
        roughness: 0.15,
      }),
    );

    haloPivot = new THREE.Group();
    haloPivot.position.set(0, 1.48, -0.1);
    haloPivot.rotation.set(0.24, 0, 0.16);
    group.add(haloPivot);

    const mainHalo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.76, 0.048, 12, 48)),
      nebulaRingMat,
    );
    mainHalo.rotation.x = Math.PI / 2;
    haloPivot.add(mainHalo);

    const innerHalo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.56, 0.02, 8, 36)),
      cyanStarMat,
    );
    innerHalo.rotation.x = Math.PI / 2;
    innerHalo.rotation.y = 0.35;
    haloPivot.add(innerHalo);

    const starGeo = trackGeo(
      new THREE.ExtrudeGeometry(createStarShape(0.14, 0.045, 4), {
        depth: 0.028,
        bevelEnabled: false,
      }),
    );
    starGeo.translate(0, 0, -0.014);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, i % 2 === 0 ? starMat : cyanStarMat);
      star.position.set(Math.cos(a) * 0.92, Math.sin(i * 1.4) * 0.12, Math.sin(a) * 0.92);
      star.scale.setScalar(0.75 + (i % 3) * 0.25);
      haloPivot.add(star);
      orbitingStars.push(star);
    }
  } else if (style === 'iceCrown') {
    // 4. Frozen Sovereign: Translucent Glacial Ice Crown with towering crystalline spires
    const iceMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.55,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.9,
        flatShading: true,
      }),
    );
    const silverMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.92,
        roughness: 0.18,
      }),
    );

    const circlet = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.56, 0.045, 10, 32)),
      silverMat,
    );
    circlet.rotation.x = Math.PI / 2;
    circlet.position.y = 1.13;
    group.add(circlet);

    const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const frontBoost = Math.max(0, Math.sin(a)); // tallest in front (+Z)
      const h = 1.4 + frontBoost * 2.2;
      const spire = new THREE.Mesh(shardGeo, iceMat);
      spire.scale.set(0.68, h, 0.45);
      spire.position.set(Math.cos(a) * 0.56, 1.18 + h * 0.08, Math.sin(a) * 0.56);
      spire.rotation.y = -a;
      spire.rotation.z = -Math.cos(a) * 0.16;
      group.add(spire);
    }
  } else if (style === 'forestAntlers') {
    // 5. Ancient Forest Spirit: Giant Branching Stag Antlers + Flower Crown + Glowing Leaves
    const antlerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b4423,
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    const vineMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x15803d,
        roughness: 0.8,
        metalness: 0.02,
      }),
    );
    const glowLeafMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x16a34a,
        emissiveIntensity: 0.7,
        roughness: 0.35,
      }),
    );

    // Woven Emerald Vine Flower Crown around forehead/temples
    const wreath = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.58, 0.055, 8, 30)),
      vineMat,
    );
    wreath.rotation.x = Math.PI / 2;
    wreath.position.y = 1.11;
    group.add(wreath);

    const blossomColors = [0xf472b6, 0xfef08a, 0xc084fc, 0xfb7185, 0xfde047];
    const petalGeo = trackGeo(new THREE.SphereGeometry(0.055, 7, 6));
    const centerGeo = trackGeo(new THREE.SphereGeometry(0.035, 6, 6));
    const centerMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35 }),
    );
    const blossomMats = blossomColors.map((hex) =>
      trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45 })),
    );

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const flower = new THREE.Group();
      flower.position.set(Math.cos(a) * 0.61, 1.12 + Math.sin(i * 2) * 0.02, Math.sin(a) * 0.61);
      flower.lookAt(Math.cos(a) * 2, 1.25, Math.sin(a) * 2);

      const pMat = blossomMats[i % blossomMats.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, pMat);
        petal.position.set(Math.cos(pa) * 0.052, Math.sin(pa) * 0.052, 0);
        petal.scale.set(1, 1, 0.55);
        flower.add(petal);
      }
      flower.add(new THREE.Mesh(centerGeo, centerMat));
      group.add(flower);
    }

    // Giant Majestic Stag Antlers (Left & Right main beams + 3 curved tines each + glowing leaves)
    const leafGeo = trackGeo(createLeafGeometry(0.24, 0.11));
    for (const side of [-1, 1]) {
      const mainBeam = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.3, 1.08, -0.02),
        new THREE.Vector3(side * 0.66, 1.46, -0.08),
        new THREE.Vector3(side * 1.12, 1.88, -0.14),
        new THREE.Vector3(side * 1.38, 2.34, -0.04),
      ]);
      const beamMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(mainBeam, 18, 0.052, 8, false)),
        antlerMat,
      );
      beamMesh.castShadow = true;
      group.add(beamMesh);

      // 3 Branching Antler Tines
      const tineSpecs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
        [
          new THREE.Vector3(side * 0.54, 1.36, -0.06),
          new THREE.Vector3(side * 0.68, 1.56, 0.16),
          new THREE.Vector3(side * 0.62, 1.82, 0.28),
        ],
        [
          new THREE.Vector3(side * 0.88, 1.66, -0.11),
          new THREE.Vector3(side * 0.94, 1.96, 0.06),
          new THREE.Vector3(side * 0.86, 2.26, 0.14),
        ],
        [
          new THREE.Vector3(side * 1.16, 1.94, -0.12),
          new THREE.Vector3(side * 1.42, 2.08, -0.18),
          new THREE.Vector3(side * 1.58, 2.32, -0.12),
        ],
      ];

      for (const pts of tineSpecs) {
        const tineCurve = new THREE.CatmullRomCurve3(pts);
        const tineMesh = new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(tineCurve, 10, 0.032, 7, false)),
          antlerMat,
        );
        tineMesh.castShadow = true;
        group.add(tineMesh);

        // Glowing leaf sprouting near each tine tip
        const leaf = new THREE.Mesh(leafGeo, glowLeafMat);
        leaf.position.copy(pts[1]);
        leaf.rotation.set(0.2, side === 1 ? 0.3 : Math.PI - 0.3, 0.45);
        group.add(leaf);
      }
    }
  } else if (style === 'blueFlameHorns') {
    // 6. DARK Blue Flame: Glossy Obsidian Demon Horns with Glowing Electric-Blue Bands & Flame Wisps
    const hornObsidianMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x090b12,
        emissive: 0x0f1f4a,
        emissiveIntensity: 0.35,
        roughness: 0.16,
        metalness: 0.65,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
      }),
    );
    const blueBandMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
      }),
    );
    const outerFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const coreFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    const flameGeo = trackGeo(createFlameTongueGeometry(0.08, 0.36));

    for (const side of [-1, 1]) {
      // Sleek sharp upward-curving obsidian horn emerging cleanly through messy anime hair
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.36, 1.06, 0.08),
        new THREE.Vector3(side * 0.56, 1.32, 0.04),
        new THREE.Vector3(side * 0.64, 1.66, -0.02),
        new THREE.Vector3(side * 0.54, 1.98, 0.02),
      ]);
      const hornBody = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(hornCurve, 18, 0.072, 10, false)),
        hornObsidianMat,
      );
      hornBody.castShadow = true;
      group.add(hornBody);

      const hornTip = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.068, 0.32, 9)),
        hornObsidianMat,
      );
      hornTip.position.set(side * 0.51, 2.09, 0.03);
      hornTip.rotation.z = side * 0.24;
      group.add(hornTip);

      // 3 Glowing electric-blue plasma rings wrapping up the horn shaft
      for (let r = 0; r < 3; r++) {
        const u = 0.24 + r * 0.25;
        const pt = hornCurve.getPoint(u);
        const tangent = hornCurve.getTangent(u);
        const ring = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.082 - r * 0.008, 0.014, 8, 16)),
          blueBandMat,
        );
        ring.position.copy(pt);
        ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
        group.add(ring);
      }

      // 3 Flickering additive blue flame wisps rising from each horn
      const wispPoints = [0.35, 0.68, 0.96];
      wispPoints.forEach((u, idx) => {
        const pt = hornCurve.getPoint(u);
        const fOuter = new THREE.Mesh(flameGeo, outerFlameMat);
        fOuter.position.set(pt.x, pt.y + 0.02, pt.z);
        const sc = 0.85 + idx * 0.22;
        fOuter.scale.setScalar(sc);
        group.add(fOuter);
        hornFlames.push({ mesh: fOuter, phase: idx * 2.1 + side, baseY: pt.y + 0.02, baseScale: sc });

        const fCore = new THREE.Mesh(flameGeo, coreFlameMat);
        fCore.position.set(pt.x, pt.y + 0.04, pt.z);
        const coreSc = sc * 0.56;
        fCore.scale.setScalar(coreSc);
        group.add(fCore);
        hornFlames.push({ mesh: fCore, phase: idx * 2.1 + side + 0.9, baseY: pt.y + 0.04, baseScale: coreSc });
      });
    }
  } else if (style === 'wolfEars') {
    // Obsidian Wolf Slayer: Tall Pointed White Furry Wolf Ears with Charcoal-Black Outer Rim & Soft Grey Inner Hollows
    const outerBlackMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x181a1f,
        roughness: 0.72,
        metalness: 0.08,
      }),
    );
    const whiteFurMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4f6f9,
        roughness: 0.65,
        metalness: 0.04,
      }),
    );
    const innerEarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4d8df,
        roughness: 0.78,
        metalness: 0.02,
      }),
    );

    // Sculpted tall pointed wolf ear shell
    const earShape = new THREE.Shape();
    earShape.moveTo(-0.15, 0);
    earShape.quadraticCurveTo(-0.17, 0.24, -0.02, 0.56);
    earShape.quadraticCurveTo(0.02, 0.60, 0.05, 0.54);
    earShape.quadraticCurveTo(0.18, 0.24, 0.14, 0);
    earShape.closePath();

    const outerEarGeo = trackGeo(
      new THREE.ExtrudeGeometry(earShape, {
        depth: 0.085,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.018,
        bevelSegments: 2,
      }),
    );
    outerEarGeo.translate(0, 0, -0.042);

    const innerShape = new THREE.Shape();
    innerShape.moveTo(-0.095, 0.04);
    innerShape.quadraticCurveTo(-0.11, 0.22, 0.0, 0.45);
    innerShape.quadraticCurveTo(0.11, 0.22, 0.09, 0.04);
    innerShape.closePath();

    const innerEarGeo = trackGeo(
      new THREE.ExtrudeGeometry(innerShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 1,
      }),
    );
    innerEarGeo.translate(0, 0, 0.024);

    const tuftGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.17, 5));

    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      // Perched cleanly above the messy white anime hair crown
      earPivot.position.set(side * 0.36, 1.06, 0.02);
      earPivot.rotation.set(0.06, side * 0.16, -side * 0.14);
      group.add(earPivot);

      // Dark charcoal-black outer rim shell
      const outerShell = new THREE.Mesh(outerEarGeo, outerBlackMat);
      outerShell.scale.set(side === 1 ? 1 : -1, 1, 1);
      outerShell.castShadow = true;
      earPivot.add(outerShell);

      // Snow-white front-inner fur body nested cleanly inside the black rim
      const whiteFace = new THREE.Mesh(outerEarGeo, whiteFurMat);
      whiteFace.scale.set((side === 1 ? 1 : -1) * 0.84, 0.90, 0.88);
      whiteFace.position.set(0, 0.01, 0.022);
      earPivot.add(whiteFace);

      // Soft grey inner ear hollow
      const innerHollow = new THREE.Mesh(innerEarGeo, innerEarMat);
      innerHollow.scale.set(side === 1 ? 1 : -1, 0.86, 0.85);
      innerHollow.position.set(0, 0.02, 0.036);
      earPivot.add(innerHollow);

      // Fluffy white cheek/base fur tufts where ear meets hair
      for (let i = 0; i < 3; i++) {
        const tuft = new THREE.Mesh(tuftGeo, whiteFurMat);
        tuft.position.set((i - 1) * 0.055, 0.06 + (i === 1 ? 0.03 : 0), 0.055);
        tuft.rotation.z = (i - 1) * -0.42;
        tuft.rotation.x = 0.25;
        earPivot.add(tuft);
      }

      orbitingStars.push(earPivot as unknown as THREE.Object3D);
    }
  } else if (style === 'backwardsCap') {
    // Snowy Bow Street: Soft Washed Charcoal Backwards Baseball Cap with Front Strap Cutout & Back Visor
    const capFabricMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x333742,
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    const capTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22252d,
        roughness: 0.8,
        metalness: 0.08,
      }),
    );
    const buckleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.85,
        roughness: 0.25,
      }),
    );

    const capRoot = new THREE.Group();
    capRoot.position.set(0, 0.92, -0.02);
    capRoot.rotation.set(-0.08, -0.14, 0.06); // Cute slightly cocked backwards street angle!
    group.add(capRoot);

    // Sculpted soft-washed cap crown hemisphere
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.68, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      capFabricMat,
    );
    dome.scale.set(1.06, 0.86, 1.08);
    dome.castShadow = true;
    capRoot.add(dome);

    // Top crown button
    const topBtn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 10, 8)), capTrimMat);
    topBtn.scale.set(1, 0.55, 1);
    topBtn.position.set(0, 0.58, 0);
    capRoot.add(topBtn);

    // Lower sweatband rim
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.67, 0.055, 8, 28)), capTrimMat);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1.05, 1.06, 1);
    band.position.y = 0.03;
    capRoot.add(band);

    // Front backwards-cap adjustment strap + metal slide buckle over forehead
    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.095, 0.075)), capTrimMat);
    strap.position.set(-0.08, 0.08, 0.68);
    strap.rotation.y = -0.14;
    capRoot.add(strap);

    const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.09)), buckleMat);
    buckle.position.set(-0.18, 0.08, 0.69);
    capRoot.add(buckle);

    // Curved backwards visor projecting cleanly to the back-right
    const brimShape = new THREE.Shape();
    brimShape.moveTo(-0.56, 0);
    brimShape.quadraticCurveTo(-0.48, -0.64, 0, -0.72);
    brimShape.quadraticCurveTo(0.48, -0.64, 0.56, 0);
    brimShape.quadraticCurveTo(0, -0.12, -0.56, 0);
    const brimGeo = trackGeo(
      new THREE.ExtrudeGeometry(brimShape, {
        depth: 0.042,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2,
      }),
    );
    brimGeo.rotateX(Math.PI / 2);
    const brim = new THREE.Mesh(brimGeo, capTrimMat);
    brim.position.set(0.08, 0.04, -0.44);
    brim.rotation.set(0.16, 0.24, 0);
    brim.castShadow = true;
    capRoot.add(brim);
  } else if (style === 'catBowHeadphones') {
    // Kitty Bow Y2K: Glossy White Cat-Ear Headphones with Twin Sculpted White Satin Bows & Heart Earcups
    const whiteGlossMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.22,
        metalness: 0.06,
        clearcoat: 0.75,
      }),
    );
    const softCushionMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.8,
        metalness: 0.02,
      }),
    );
    const innerCatMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6c7c9,
        roughness: 0.7,
      }),
    );
    const ribbonMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.45,
        metalness: 0.04,
      }),
    );
    const heartBlackMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x18181f,
        roughness: 0.3,
        metalness: 0.2,
      }),
    );

    // Smooth curved white headband arcing over the hair
    const bandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.74, 0.48, 0.02),
      new THREE.Vector3(-0.62, 1.04, 0.02),
      new THREE.Vector3(0, 1.24, 0.02),
      new THREE.Vector3(0.62, 1.04, 0.02),
      new THREE.Vector3(0.74, 0.48, 0.02),
    ]);
    const bandMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(bandCurve, 28, 0.072, 10, false)),
      whiteGlossMat,
    );
    bandMesh.castShadow = true;
    group.add(bandMesh);

    // Sculpted white cat ears perched atop the headband
    const catEarShape = new THREE.Shape();
    catEarShape.moveTo(-0.15, 0);
    catEarShape.quadraticCurveTo(-0.14, 0.22, 0, 0.38);
    catEarShape.quadraticCurveTo(0.14, 0.22, 0.15, 0);
    catEarShape.closePath();
    const catEarGeo = trackGeo(
      new THREE.ExtrudeGeometry(catEarShape, {
        depth: 0.07,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.015,
        bevelSegments: 2,
      }),
    );
    catEarGeo.translate(0, 0, -0.035);

    // Cute 3D white satin ribbon bow builder
    const loopGeo = trackGeo(new THREE.SphereGeometry(0.13, 10, 8));
    const tailGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.22, 0.026));
    const heartGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 0));

    for (const side of [-1, 1]) {
      // Cat Ear
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.34, 1.15, 0.02);
      earGroup.rotation.z = -side * 0.24;
      group.add(earGroup);

      const outerEar = new THREE.Mesh(catEarGeo, whiteGlossMat);
      outerEar.castShadow = true;
      earGroup.add(outerEar);

      const innerEar = new THREE.Mesh(catEarGeo, innerCatMat);
      innerEar.scale.set(0.65, 0.68, 0.65);
      innerEar.position.set(0, 0.02, 0.028);
      earGroup.add(innerEar);

      // Large Sculpted White Satin Ribbon Bow perched on upper side of headband
      const bowGroup = new THREE.Group();
      bowGroup.position.set(side * 0.64, 0.94, 0.12);
      bowGroup.rotation.set(0.06, side * 0.36, -side * 0.42);
      group.add(bowGroup);

      const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 8)), ribbonMat);
      bowGroup.add(knot);
      for (const bSide of [-1, 1]) {
        const loop = new THREE.Mesh(loopGeo, ribbonMat);
        loop.scale.set(1.22, 0.78, 0.46);
        loop.position.set(bSide * 0.13, 0.02, 0);
        loop.rotation.z = bSide * 0.16;
        bowGroup.add(loop);

        const tail = new THREE.Mesh(tailGeo, ribbonMat);
        tail.position.set(bSide * 0.075, -0.15, -0.01);
        tail.rotation.z = bSide * 0.28;
        bowGroup.add(tail);
      }

      // Cushioned White Earcups + Black Heart Accent Emblem
      const cupGroup = new THREE.Group();
      cupGroup.position.set(side * 0.75, 0.48, 0.02);
      group.add(cupGroup);

      const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.11, 20)), softCushionMat);
      pad.rotation.z = Math.PI / 2;
      pad.position.x = -side * 0.03;
      cupGroup.add(pad);

      const shell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.20, 0.14, 20)), whiteGlossMat);
      shell.rotation.z = Math.PI / 2;
      shell.position.x = side * 0.05;
      shell.castShadow = true;
      cupGroup.add(shell);

      const heartBadge = new THREE.Mesh(heartGeo, heartBlackMat);
      heartBadge.scale.set(0.35, 1.05, 0.9);
      heartBadge.position.set(side * 0.13, 0, 0);
      cupGroup.add(heartBadge);
    }
  } else if (style === 'skyStarHeadphones') {
    // Sky Star Aesthetic: Crisp White & Baby-Blue Headphones + Cute Baby-Blue Star Hair Clips + Top Messy Bun Accent
    const whiteGlossMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.2,
        metalness: 0.08,
        clearcoat: 0.8,
      }),
    );
    const babyBlueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x60a5fa,
        emissiveIntensity: 0.22,
        roughness: 0.32,
        metalness: 0.12,
      }),
    );
    const bunHairMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3d241b,
        roughness: 0.62,
        metalness: 0.05,
      }),
    );

    // Messy top hair bun puff perched cleanly above the white headband
    const bunGroup = new THREE.Group();
    bunGroup.position.set(0, 1.32, -0.06);
    group.add(bunGroup);
    const bunCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.29, 12, 10)), bunHairMat);
    bunCore.scale.set(1.15, 0.88, 1.05);
    bunCore.castShadow = true;
    bunGroup.add(bunCore);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 8, 8)), bunHairMat);
      puff.position.set(Math.cos(a) * 0.18, 0.06 + (i % 2) * 0.06, Math.sin(a) * 0.16);
      bunGroup.add(puff);
    }

    // Sleek white headband
    const bandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.74, 0.46, 0.02),
      new THREE.Vector3(-0.64, 1.0, 0.02),
      new THREE.Vector3(0, 1.2, 0.02),
      new THREE.Vector3(0.64, 1.0, 0.02),
      new THREE.Vector3(0.74, 0.46, 0.02),
    ]);
    group.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(bandCurve, 28, 0.062, 10, false)), whiteGlossMat),
    );

    // White & pastel baby-blue earcups
    for (const side of [-1, 1]) {
      const cupGroup = new THREE.Group();
      cupGroup.position.set(side * 0.75, 0.46, 0.02);
      group.add(cupGroup);

      const whiteCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.23, 0.22, 0.14, 20)), whiteGlossMat);
      whiteCup.rotation.z = Math.PI / 2;
      whiteCup.castShadow = true;
      cupGroup.add(whiteCup);

      const blueCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.18, 0.06, 18)), babyBlueMat);
      blueCap.rotation.z = Math.PI / 2;
      blueCap.position.x = side * 0.09;
      cupGroup.add(blueCap);
    }

    // Twin Baby-Blue 5-Point Star Hair Clips tucked onto the upper-left bangs!
    const starClipGeo = trackGeo(
      new THREE.ExtrudeGeometry(createStarShape(0.115, 0.052, 5), {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 1,
      }),
    );
    const clip1 = new THREE.Mesh(starClipGeo, babyBlueMat);
    clip1.position.set(-0.42, 0.88, 0.56);
    clip1.rotation.set(-0.18, -0.35, 0.22);
    group.add(clip1);

    const clip2 = new THREE.Mesh(starClipGeo, whiteGlossMat);
    clip2.scale.setScalar(0.68);
    clip2.position.set(-0.34, 0.99, 0.55);
    clip2.rotation.set(-0.16, -0.3, -0.18);
    group.add(clip2);
  } else if (style === 'doctorAngerVein') {
    // Admin Psycho Doctor: Classic Reflective Chrome Doctor's Forehead Mirror + Floating Comic Anime Anger Vein Mark (💢)
    const strapMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.15 }),
    );
    const chromeMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        metalness: 0.96,
        roughness: 0.08,
        clearcoat: 1.0,
      }),
    );
    const inkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111116,
        emissive: 0x991b1b,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      }),
    );
    const veinAccentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.05,
        roughness: 0.25,
      }),
    );

    // Elastic black medical headband circling above brow
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.66, 0.042, 10, 32)), strapMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.76, 0.02);
    band.scale.set(1.02, 1.04, 1);
    group.add(band);

    // Chrome ball-joint mount + circular concave Doctor's reflective forehead mirror
    const mount = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 10, 8)), chromeMat);
    mount.position.set(-0.24, 0.84, 0.67);
    group.add(mount);

    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(-0.26, 0.88, 0.74);
    mirrorGroup.rotation.set(-0.14, -0.18, 0.08);
    group.add(mirrorGroup);

    const mirrorRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.036, 24)), strapMat);
    mirrorRim.rotation.x = Math.PI / 2;
    mirrorGroup.add(mirrorRim);

    const mirrorDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.215, 0.215, 0.042, 24)), chromeMat);
    mirrorDisc.rotation.x = Math.PI / 2;
    mirrorDisc.position.z = 0.004;
    mirrorGroup.add(mirrorDisc);

    const peephole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.052, 14)), strapMat);
    peephole.rotation.x = Math.PI / 2;
    mirrorGroup.add(peephole);

    // Floating Comic Anime Cross-Vein Anger Mark (💢) hovering above upper-right temple (matching artwork!)
    const angerNode = new THREE.Group();
    angerNode.position.set(0.66, 1.18, 0.42);
    angerNode.rotation.set(0, 0.22, -0.18);
    group.add(angerNode);
    orbitingStars.push(angerNode);

    for (let q = 0; q < 4; q++) {
      const ang = (q * Math.PI) / 2 + Math.PI / 4;
      const bracketCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang - 0.55) * 0.21, Math.sin(ang - 0.55) * 0.21, 0),
        new THREE.Vector3(Math.cos(ang) * 0.085, Math.sin(ang) * 0.085, 0.015),
        new THREE.Vector3(Math.cos(ang + 0.55) * 0.21, Math.sin(ang + 0.55) * 0.21, 0),
      ]);
      const outerBracket = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(bracketCurve, 12, 0.032, 8, false)),
        inkMat,
      );
      angerNode.add(outerBracket);

      const innerGlow = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(bracketCurve, 12, 0.016, 6, false)),
        veinAccentMat,
      );
      innerGlow.position.z = 0.022;
      angerNode.add(innerGlow);
    }
  } else if (style === 'crimsonArcaneCrown') {
    // Crimson Arcane Overlord: Dark Spiked Hooded Cowl + Floating Jagged Spiked Molten-Crimson Halo Crown!
    const hoodMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0c0a0f, roughness: 0.78, metalness: 0.14, side: THREE.DoubleSide }),
    );
    const darkIronMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x16141a, roughness: 0.34, metalness: 0.85 }),
    );
    const moltenCrimsonMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2a3c,
        emissive: 0xdc2626,
        emissiveIntensity: 1.75,
        roughness: 0.2,
        metalness: 0.2,
      }),
    );

    // Sculpted arched dark hood wrapping back, top, and sides of head while framing glowing eyes
    const hoodShell = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.79, 22, 18, -Math.PI * 0.18, Math.PI * 1.36, 0.06, Math.PI * 0.78)),
      hoodMat,
    );
    hoodShell.position.set(0, 0.62, -0.02);
    hoodShell.rotation.y = Math.PI;
    hoodShell.scale.set(1.04, 1.08, 1.12);
    group.add(hoodShell);

    // Forward pointed hood cowl arch framing the face
    const cowlRim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.68, 0.11, 12, 24, Math.PI * 1.24)),
      hoodMat,
    );
    cowlRim.position.set(0, 0.62, 0.44);
    cowlRim.rotation.z = -Math.PI * 0.12;
    group.add(cowlRim);

    // Subtle dark spikes studding the hood crest
    const hoodSpikeGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.17, 5));
    for (let i = 0; i < 6; i++) {
      const a = -0.75 + i * 0.3;
      const sp = new THREE.Mesh(hoodSpikeGeo, darkIronMat);
      sp.position.set(Math.sin(a) * 0.76, 1.16 + Math.cos(a) * 0.24, 0.32 - Math.abs(a) * 0.2);
      sp.rotation.z = -a * 0.75;
      sp.rotation.x = 0.22;
      group.add(sp);
    }

    // Floating Jagged Spiked Crimson Arcane Halo Crown hovering above hood!
    haloPivot = new THREE.Group();
    haloPivot.position.set(0, 1.64, -0.02);
    group.add(haloPivot);

    const outerHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.64, 0.052, 10, 28)), darkIronMat);
    outerHalo.rotation.x = Math.PI / 2;
    haloPivot.add(outerHalo);

    const innerMoltenHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.635, 0.024, 8, 28)), moltenCrimsonMat);
    innerMoltenHalo.rotation.x = Math.PI / 2;
    haloPivot.add(innerMoltenHalo);

    const crownSpikeGeo = trackGeo(new THREE.ConeGeometry(0.058, 0.29, 5));
    const coreShardGeo = trackGeo(new THREE.OctahedronGeometry(0.05, 0));
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const isMajor = i % 2 === 0;
      const spike = new THREE.Mesh(crownSpikeGeo, darkIronMat);
      spike.position.set(Math.cos(ang) * 0.65, isMajor ? 0.12 : 0.05, Math.sin(ang) * 0.65);
      spike.scale.setScalar(isMajor ? 1.15 : 0.75);
      spike.rotation.z = -Math.cos(ang) * 0.32;
      spike.rotation.x = Math.sin(ang) * 0.32;
      haloPivot.add(spike);

      // Glowing crimson crystal shard at each crown spike base
      const shard = new THREE.Mesh(coreShardGeo, moltenCrimsonMat);
      shard.position.set(Math.cos(ang) * 0.68, 0.02, Math.sin(ang) * 0.68);
      shard.scale.set(0.7, isMajor ? 1.5 : 1.0, 0.7);
      haloPivot.add(shard);
    }
  } else if (style === 'daliMaskHood') {
    // Money Heist Robber: Full Bright Crimson-Red Hood + Iconic Sculpted White Salvador Dalí Mask w/ Curled Moustache!
    const hoodRedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72, metalness: 0.04, side: THREE.DoubleSide }),
    );
    const hoodShadowMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85, metalness: 0.02 }),
    );

    // Full red hood covering top, back, sides, and neck seamlessly
    const hoodDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.74, 24, 18)), hoodRedMat);
    hoodDome.position.set(0, 0.62, -0.02);
    hoodDome.scale.set(1.02, 1.06, 1.05);
    group.add(hoodDome);

    const hoodNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 0.56, 20)), hoodRedMat);
    hoodNeck.position.set(0, 0.25, -0.04);
    group.add(hoodNeck);

    const hoodTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.58, 0.085, 10, 24)), hoodRedMat);
    hoodTrim.position.set(0, 0.62, 0.52);
    group.add(hoodTrim);

    const innerShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.55, 22)), hoodShadowMat);
    innerShadow.position.set(0, 0.62, 0.56);
    group.add(innerShadow);

    // High-res procedural Salvador Dalí mask canvas texture
    const mc = document.createElement('canvas');
    mc.width = 512;
    mc.height = 512;
    const mctx = mc.getContext('2d')!;
    // Sculpted ivory-white mask base with subtle cheek/jaw shading
    const bgGrad = mctx.createRadialGradient(256, 240, 40, 256, 256, 260);
    bgGrad.addColorStop(0, '#fffaf5');
    bgGrad.addColorStop(0.72, '#f5ebe0');
    bgGrad.addColorStop(1, '#d6c7b8');
    mctx.fillStyle = bgGrad;
    mctx.fillRect(0, 0, 512, 512);

    // Subtle rosy Dalí cheek blush & nose bridge contour
    for (const bx of [146, 366]) {
      const blush = mctx.createRadialGradient(bx, 286, 6, bx, 286, 56);
      blush.addColorStop(0, 'rgba(235, 140, 125, 0.34)');
      blush.addColorStop(1, 'rgba(235, 140, 125, 0)');
      mctx.fillStyle = blush;
      mctx.beginPath();
      mctx.arc(bx, 286, 56, 0, Math.PI * 2);
      mctx.fill();
    }
    mctx.strokeStyle = 'rgba(140, 110, 95, 0.38)';
    mctx.lineWidth = 8;
    mctx.lineCap = 'round';
    mctx.beginPath();
    mctx.moveTo(240, 195);
    mctx.lineTo(234, 276);
    mctx.quadraticCurveTo(256, 294, 278, 276);
    mctx.lineTo(272, 195);
    mctx.stroke();

    // Expressive dark arched Dalí eyebrows & dark almond eye cutouts
    for (const s of [-1, 1]) {
      const cx = s === -1 ? 182 : 330;
      mctx.strokeStyle = '#111116';
      mctx.lineWidth = 14;
      mctx.lineCap = 'round';
      mctx.beginPath();
      mctx.moveTo(cx - s * 50, 184);
      mctx.quadraticCurveTo(cx - s * 4, 134, cx + s * 54, 178);
      mctx.stroke();

      mctx.fillStyle = '#0c0c10';
      mctx.beginPath();
      mctx.ellipse(cx, 224, 34, 18, s * 0.08, 0, Math.PI * 2);
      mctx.fill();
    }

    // Iconic dramatic upturned curled Salvador Dalí black moustache!
    mctx.strokeStyle = '#0e0e13';
    mctx.lineWidth = 14;
    mctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      mctx.beginPath();
      mctx.moveTo(256, 326);
      mctx.bezierCurveTo(256 + s * 42, 314, 256 + s * 102, 336, 256 + s * 134, 266);
      mctx.quadraticCurveTo(256 + s * 144, 240, 256 + s * 124, 232);
      mctx.stroke();
    }

    // Sculpted small closed smirk & classic Dalí chin goatee
    mctx.strokeStyle = '#9c5d55';
    mctx.lineWidth = 9;
    mctx.beginPath();
    mctx.moveTo(222, 362);
    mctx.quadraticCurveTo(256, 374, 290, 362);
    mctx.stroke();

    mctx.fillStyle = '#111116';
    mctx.beginPath();
    mctx.moveTo(240, 396);
    mctx.lineTo(272, 396);
    mctx.lineTo(256, 424);
    mctx.closePath();
    mctx.fill();

    const maskTex = new THREE.CanvasTexture(mc);
    maskTex.colorSpace = THREE.SRGBColorSpace;
    maskTex.needsUpdate = true;
    texs.push(maskTex);

    const maskMat = trackMat(
      new THREE.MeshPhysicalMaterial({ map: maskTex, roughness: 0.32, metalness: 0.05, clearcoat: 0.35 }),
    );
    const maskShield = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.62, 24, 20, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.16, Math.PI * 0.68)),
      maskMat,
    );
    maskShield.position.set(0, 0.6, 0.1);
    maskShield.rotation.y = Math.PI / 2;
    maskShield.scale.set(0.95, 1.06, 1.04);
    group.add(maskShield);

    // 3D Sculpted nose & curled moustache tips protruding cleanly from the mask!
    const maskWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf7eee3, roughness: 0.34 }));
    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.18, 8)), maskWhiteMat);
    nose.position.set(0, 0.59, 0.72);
    nose.rotation.x = Math.PI * 0.38;
    group.add(nose);

    const stacheMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0d0d12, roughness: 0.45 }));
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.44, 0.69),
        new THREE.Vector3(s * 0.16, 0.43, 0.68),
        new THREE.Vector3(s * 0.3, 0.54, 0.62),
        new THREE.Vector3(s * 0.33, 0.65, 0.58),
      ]);
      const stacheTip = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 12, 0.022, 6, false)), stacheMat);
      group.add(stacheTip);
    }
  } else if (style === 'akatsukiStrawHat') {
    // Akatsuki Naruto: Scratched Metal Forehead Protector + Wide Traditional Conical Bamboo Straw Hat w/ Hanging White Cloth Strips!
    const headbandClothMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111218, roughness: 0.85 }));
    const headbandBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.655, 0.655, 0.18, 24, 1, true)), headbandClothMat);
    headbandBand.position.set(0, 0.9, 0);
    group.add(headbandBand);

    // Brushed steel forehead plate with scratched-out Konoha leaf symbol!
    const pc = document.createElement('canvas');
    pc.width = 256;
    pc.height = 128;
    const pctx = pc.getContext('2d')!;
    const pGrad = pctx.createLinearGradient(0, 0, 256, 128);
    pGrad.addColorStop(0, '#cbd5e1');
    pGrad.addColorStop(0.5, '#94a3b8');
    pGrad.addColorStop(1, '#64748b');
    pctx.fillStyle = pGrad;
    pctx.fillRect(0, 0, 256, 128);
    // 6 metal rivets along sides
    pctx.fillStyle = '#334155';
    for (const rx of [22, 234]) {
      for (const ry of [28, 64, 100]) {
        pctx.beginPath();
        pctx.arc(rx, ry, 7, 0, Math.PI * 2);
        pctx.fill();
      }
    }
    // Spiral village emblem
    pctx.strokeStyle = '#1e293b';
    pctx.lineWidth = 7;
    pctx.beginPath();
    pctx.arc(128, 66, 26, 0, Math.PI * 1.65);
    pctx.stroke();
    pctx.beginPath();
    pctx.arc(128, 66, 12, 0, Math.PI * 1.5);
    pctx.stroke();
    // Deep Akatsuki rogue horizontal slash across the symbol!
    pctx.strokeStyle = '#09090d';
    pctx.lineWidth = 9;
    pctx.beginPath();
    pctx.moveTo(64, 66);
    pctx.lineTo(192, 62);
    pctx.stroke();
    const plateTex = new THREE.CanvasTexture(pc);
    plateTex.colorSpace = THREE.SRGBColorSpace;
    plateTex.needsUpdate = true;
    texs.push(plateTex);

    const plateMat = trackMat(new THREE.MeshStandardMaterial({ map: plateTex, metalness: 0.82, roughness: 0.28 }));
    const plateMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.21, 0.08)), plateMat);
    plateMesh.position.set(0, 0.9, 0.65);
    group.add(plateMesh);

    // Traditional Wide Conical Woven Bamboo Straw Hat (Kasa)
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 256;
    const sctx = sc.getContext('2d')!;
    sctx.fillStyle = '#d6b475';
    sctx.fillRect(0, 0, 256, 256);
    sctx.strokeStyle = '#9a763c';
    sctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 10) {
      sctx.beginPath();
      sctx.moveTo(0, y);
      sctx.lineTo(256, y);
      sctx.stroke();
    }
    sctx.strokeStyle = 'rgba(110, 78, 32, 0.35)';
    for (let x = 0; x < 256; x += 14) {
      sctx.beginPath();
      sctx.moveTo(x, 0);
      sctx.lineTo(x, 256);
      sctx.stroke();
    }
    const strawTex = new THREE.CanvasTexture(sc);
    strawTex.colorSpace = THREE.SRGBColorSpace;
    strawTex.wrapS = THREE.RepeatWrapping;
    strawTex.wrapT = THREE.RepeatWrapping;
    strawTex.repeat.set(4, 2);
    strawTex.needsUpdate = true;
    texs.push(strawTex);

    const strawMat = trackMat(new THREE.MeshStandardMaterial({ map: strawTex, roughness: 0.88, side: THREE.DoubleSide }));
    const hatCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.48, 0.62, 28, 1, true)), strawMat);
    hatCone.position.set(0, 1.38, -0.02);
    group.add(hatCone);

    const hatRim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.46, 0.045, 8, 32)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5b28, roughness: 0.85 })),
    );
    hatRim.rotation.x = Math.PI / 2;
    hatRim.position.set(0, 1.07, -0.02);
    group.add(hatRim);

    // Crimson Akatsuki cord wrapped near the top peak of the straw hat
    const hatCord = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.42, 0.036, 8, 22)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 })),
    );
    hatCord.rotation.x = Math.PI / 2;
    hatCord.position.set(0, 1.52, -0.02);
    group.add(hatCord);

    // 10 Iconic Hanging White Fabric Strips / Paper Talismans around the straw hat brim (gently swaying!)
    const stripMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, side: THREE.DoubleSide }));
    const stripGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.44, 0.015));
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const stripPivot = new THREE.Group();
      stripPivot.position.set(Math.cos(ang) * 1.42, 1.06, Math.sin(ang) * 1.42 - 0.02);
      stripPivot.rotation.y = -ang + Math.PI / 2;
      const stripMesh = new THREE.Mesh(stripGeo, stripMat);
      stripMesh.position.y = -0.22;
      stripPivot.add(stripMesh);
      group.add(stripPivot);
      orbitingStars.push(stripPivot);
    }
  } else if (style === 'wizardGlasses') {
    // Harry Potter Hogwarts: Classic Round Silver-Framed Wizard Glasses!
    const silverMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4d8e0, metalness: 0.92, roughness: 0.18 }),
    );
    const lensMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.28,
        clearcoat: 1,
      }),
    );

    const frameGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.018, 10, 26));
    const lensGeo = trackGeo(new THREE.CircleGeometry(0.175, 22));
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(frameGeo, silverMat);
      rim.position.set(s * 0.23, 0.67, 0.675);
      group.add(rim);

      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(s * 0.23, 0.67, 0.672);
      group.add(lens);

      // Thin metallic temple arms resting along sides of head
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.022, 0.72)), silverMat);
      arm.position.set(s * 0.43, 0.69, 0.34);
      arm.rotation.y = -s * 0.24;
      group.add(arm);
    }
    // Curved nose bridge bar connecting both round frames
    const bridge = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.065, 0.015, 8, 14, Math.PI)), silverMat);
    bridge.position.set(0, 0.67, 0.675);
    group.add(bridge);
  } else if (style === 'squidGuardSquare' || style === 'squidGuardTriangle' || style === 'squidGuardCircle') {
    // Squid Game — Full Hot-Pink/Magenta Head-Covering Hood + Smooth Matte-Black Geometric Face Mask (Square / Triangle / Circle)!
    const pinkHoodMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe11d74, roughness: 0.7, metalness: 0.04, side: THREE.DoubleSide }),
    );
    const blackMaskBaseMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.48, metalness: 0.22 }),
    );

    // Complete pink hood covering entire head & neck with zero exposed skin or hair
    const hoodDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.745, 24, 18)), pinkHoodMat);
    hoodDome.position.set(0, 0.62, -0.02);
    hoodDome.scale.set(1.03, 1.07, 1.06);
    group.add(hoodDome);

    const hoodNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 0.56, 20)), pinkHoodMat);
    hoodNeck.position.set(0, 0.25, -0.04);
    group.add(hoodNeck);

    const hoodRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.585, 0.09, 10, 24)), pinkHoodMat);
    hoodRim.position.set(0, 0.62, 0.5);
    group.add(hoodRim);

    // Crisp matte-black ventilated mesh face mask texture + high-contrast white Square / Triangle / Circle symbol!
    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = 512;
    const sctx = sc.getContext('2d')!;
    sctx.fillStyle = '#111216';
    sctx.fillRect(0, 0, 512, 512);
    // Fine dark fencing-mask micro-perforation dots
    sctx.fillStyle = '#1d1f26';
    for (let y = 16; y < 500; y += 16) {
      for (let x = 16; x < 500; x += 16) {
        sctx.fillRect(x, y, 4, 4);
      }
    }
    // Signature horizontal seam line across middle of Squid Game guard mask
    sctx.strokeStyle = '#050508';
    sctx.lineWidth = 8;
    sctx.beginPath();
    sctx.moveTo(0, 290);
    sctx.lineTo(512, 290);
    sctx.stroke();

    // Crisp iconic white geometric symbol centered on upper-mid mask!
    sctx.strokeStyle = '#ffffff';
    sctx.lineWidth = 24;
    sctx.lineJoin = 'miter';
    if (style === 'squidGuardSquare') {
      sctx.strokeRect(166, 136, 180, 180);
    } else if (style === 'squidGuardTriangle') {
      sctx.beginPath();
      sctx.moveTo(256, 122);
      sctx.lineTo(362, 314);
      sctx.lineTo(150, 314);
      sctx.closePath();
      sctx.stroke();
    } else {
      sctx.beginPath();
      sctx.arc(256, 226, 94, 0, Math.PI * 2);
      sctx.stroke();
    }

    const guardTex = new THREE.CanvasTexture(sc);
    guardTex.colorSpace = THREE.SRGBColorSpace;
    guardTex.needsUpdate = true;
    texs.push(guardTex);

    const guardMaskMat = trackMat(
      new THREE.MeshStandardMaterial({ map: guardTex, roughness: 0.42, metalness: 0.25 }),
    );
    const guardShield = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.64, 24, 20, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.14, Math.PI * 0.72)),
      guardMaskMat,
    );
    guardShield.position.set(0, 0.6, 0.08);
    guardShield.rotation.y = Math.PI / 2;
    guardShield.scale.set(0.96, 1.08, 1.05);
    group.add(guardShield);

    // Subtle matte black trim collar around mask perimeter
    const maskBezel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.54, 0.032, 8, 26)), blackMaskBaseMat);
    maskBezel.position.set(0, 0.61, 0.56);
    group.add(maskBezel);
  }

  return {
    group,
    style,
    update(t) {
      if (haloPivot) {
        haloPivot.rotation.y = t * (style === 'galaxyHalo' ? 0.7 : style === 'crimsonArcaneCrown' ? 0.55 : 0.45);
        const baseHaloY = style === 'galaxyHalo' ? 1.48 : style === 'crimsonArcaneCrown' ? 1.64 : 1.56;
        haloPivot.position.y = baseHaloY + Math.sin(t * 2.2) * 0.045;
      }
      if (style === 'wolfEars') {
        for (let i = 0; i < orbitingStars.length; i++) {
          const side = i === 0 ? -1 : 1;
          // Lively subtle wolf ear twitch every few seconds
          const twitch = Math.pow(Math.max(0, Math.sin(t * 1.45 + i * 2.7)), 14) * 0.16;
          orbitingStars[i].rotation.z = -side * (0.14 + Math.sin(t * 2.1 + i) * 0.025 + twitch);
        }
      } else if (style === 'doctorAngerVein') {
        // Comical anime throbbing anger mark pulse!
        for (const mark of orbitingStars) {
          const throb = 1 + Math.pow(Math.max(0, Math.sin(t * 6.2)), 4) * 0.24;
          mark.scale.setScalar(throb);
          mark.position.y = 1.18 + Math.sin(t * 4.5) * 0.03;
        }
      } else if (style === 'akatsukiStrawHat') {
        // Gentle wind sway on hanging white cloth strips around the bamboo straw hat
        for (let i = 0; i < orbitingStars.length; i++) {
          orbitingStars[i].rotation.x = 0.08 + Math.sin(t * 2.8 + i * 0.7) * 0.12;
        }
      } else {
        for (let i = 0; i < orbitingStars.length; i++) {
          orbitingStars[i].rotation.y = t * 1.8 + i;
        }
      }
      for (const hf of hornFlames) {
        const flicker = 0.8 + Math.sin(t * 11.5 + hf.phase) * 0.25 + Math.cos(t * 18.2 + hf.phase * 1.7) * 0.14;
        hf.mesh.scale.set(hf.baseScale * (0.9 + flicker * 0.15), hf.baseScale * flicker * 1.25, hf.baseScale);
        hf.mesh.rotation.z = Math.sin(t * 8.5 + hf.phase) * 0.22;
        hf.mesh.position.y = hf.baseY + Math.sin(t * 9.0 + hf.phase) * 0.025;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

// ============================================================================
// 3. EXTRA-RARE SHOULDER ORNAMENTS (Frozen Pauldrons, Divine, Abyss, Forest)
// ============================================================================

export function buildShoulderOrnaments(style: Exclude<ShoulderStyle, 'none'>): AnimatedAccessoryHandle {
  const group = new THREE.Group();
  group.name = `Accessory_Shoulders_${style}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const shoulderFlames: Array<{ mesh: THREE.Mesh; phase: number; baseY: number; sx: number; sy: number }> = [];
  const shoulderArcs: THREE.Mesh[] = [];
  let plushieSwingPivot: THREE.Group | null = null;

  if (style === 'frozen') {
    // Frozen Sovereign: Sculpted Glacial Ice Crystal Shoulder Pauldrons
    const iceMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.48,
        roughness: 0.1,
        metalness: 0.15,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.9,
        flatShading: true,
      }),
    );
    const frostSilverMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 }),
    );
    const crystalGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
    const capGeo = trackGeo(new THREE.SphereGeometry(0.42, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));

    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(side * 1.08, 1.44, 0);
      group.add(p);

      const cap = new THREE.Mesh(capGeo, frostSilverMat);
      cap.scale.set(1.05, 0.55, 1.15);
      p.add(cap);

      // 3 jagged upward ice crystal spikes erupting from each shoulder
      const specs: Array<[number, number, number, number, number]> = [
        [side * 0.12, 0.34, 0, 2.3, -side * 0.28],
        [side * 0.28, 0.22, 0.18, 1.5, -side * 0.52],
        [side * 0.26, 0.22, -0.18, 1.5, -side * 0.52],
      ];
      for (const [x, y, z, sy, rz] of specs) {
        const shard = new THREE.Mesh(crystalGeo, iceMat);
        shard.position.set(x, y, z);
        shard.scale.set(0.68, sy, 0.58);
        shard.rotation.z = rz;
        p.add(shard);
      }
    }
  } else if (style === 'divine') {
    // Divine Emperor: Gilded Celestial Winged Epaulets
    const goldMat = trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xfacc15, metalness: 0.94, roughness: 0.18, clearcoat: 0.8 }),
    );
    const pearlMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 0.45, roughness: 0.2 }),
    );
    const plateGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.46, 0.14, 16));
    const wingletGeo = trackGeo(createLeafGeometry(0.45, 0.18));

    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(side * 1.06, 1.48, 0);
      group.add(p);

      const plate = new THREE.Mesh(plateGeo, goldMat);
      plate.scale.set(1, 0.8, 1.15);
      p.add(plate);

      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 12, 10)), pearlMat);
      orb.position.set(side * 0.08, 0.1, 0);
      p.add(orb);

      for (let i = 0; i < 3; i++) {
        const w = new THREE.Mesh(wingletGeo, goldMat);
        w.position.set(side * 0.18, 0.08 + i * 0.04, -0.12 + i * 0.12);
        w.rotation.y = side === 1 ? -0.2 : Math.PI + 0.2;
        w.rotation.z = 0.48 - i * 0.18;
        p.add(w);
      }
    }
  } else if (style === 'abyss') {
    // Abyss Monarch: Spiked Dark Obsidian & Ruby Pauldrons
    const darkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x18181f, metalness: 0.85, roughness: 0.28 }),
    );
    const redMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.2, roughness: 0.18 }),
    );
    const domeGeo = trackGeo(new THREE.SphereGeometry(0.42, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
    const spikeGeo = trackGeo(new THREE.ConeGeometry(0.08, 0.42, 5));

    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(side * 1.08, 1.44, 0);
      group.add(p);

      const dome = new THREE.Mesh(domeGeo, darkMat);
      dome.scale.set(1.08, 0.65, 1.15);
      p.add(dome);

      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.1, 0)), redMat);
      gem.position.set(side * 0.26, 0.12, 0.26);
      p.add(gem);

      for (const rz of [-side * 0.22, -side * 0.65]) {
        const sp = new THREE.Mesh(spikeGeo, darkMat);
        sp.position.set(side * 0.16, 0.34, 0);
        sp.rotation.z = rz;
        p.add(sp);
      }
    }
  } else if (style === 'blueFlame') {
    // DARK Blue Flame: Roaring Electric-Blue Shoulder Flame Plumes & Plasma Halo Rings
    const darkBracketMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x090c14,
        metalness: 0.78,
        roughness: 0.22,
        clearcoat: 0.9,
      }),
    );
    const cobaltFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1d4ed8,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const cyanFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const coreFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    const ringGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.026, 8, 28));
    const bracketGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 0.14, 10));
    const flameGeo = trackGeo(createFlameTongueGeometry(0.18, 0.72));

    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(side * 1.06, 1.44, 0);
      group.add(p);

      // Sleek obsidian energy vent plate hugging upper shoulder
      const plate = new THREE.Mesh(bracketGeo, darkBracketMat);
      plate.scale.set(1.04, 0.75, 1.12);
      p.add(plate);

      // Glowing electric-blue plasma collar ring
      const arcRing = new THREE.Mesh(ringGeo, cyanFlameMat);
      arcRing.rotation.x = Math.PI / 2 + 0.12;
      arcRing.rotation.y = side * 0.25;
      arcRing.position.y = 0.08;
      p.add(arcRing);
      shoulderArcs.push(arcRing);

      // 5 Multi-layered flickering blue flame plumes roaring upward from each shoulder
      const offsets: Array<[number, number, number, number]> = [
        [0, 0.04, 0, 1.18],
        [side * 0.2, 0.02, 0.16, 0.92],
        [side * 0.2, 0.02, -0.16, 0.92],
        [-side * 0.14, 0.05, 0.18, 0.78],
        [-side * 0.14, 0.05, -0.18, 0.78],
      ];

      offsets.forEach(([ox, oy, oz, sc], idx) => {
        const outer = new THREE.Mesh(flameGeo, idx % 2 === 0 ? cobaltFlameMat : cyanFlameMat);
        outer.position.set(ox, oy, oz);
        outer.rotation.z = -side * (0.14 + idx * 0.05);
        outer.scale.set(sc, sc * 1.15, sc);
        p.add(outer);
        shoulderFlames.push({ mesh: outer, phase: idx * 1.45 + side * 2, baseY: oy, sx: sc, sy: sc * 1.15 });

        if (idx < 3) {
          const inner = new THREE.Mesh(flameGeo, coreFlameMat);
          inner.position.set(ox, oy + 0.03, oz);
          inner.rotation.z = -side * (0.12 + idx * 0.04);
          inner.scale.set(sc * 0.52, sc * 0.78, sc * 0.52);
          p.add(inner);
          shoulderFlames.push({ mesh: inner, phase: idx * 1.45 + side * 2 + 0.7, baseY: oy + 0.03, sx: sc * 0.52, sy: sc * 0.78 });
        }
      });
    }
  } else if (style === 'cobaltReaper') {
    // Cobalt Crystal Reaper Streetwear Gear:
    //  1) 3D Silver Chain Necklace + Sculpted White Skull Pendant on Upper Chest
    //  2) 3D Black Tactical Harness Shoulder Straps with Metallic Silver Buckles
    //  3) 3D Black Streetwear Mini-Backpack on Back
    //  4) 3D Little Blue Demon Plushie Keychain (white crown + glowing red eyes + mini wings) dangling at Left Hip!
    const silverMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.2,
      }),
    );
    const skullWhiteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.36,
        metalness: 0.08,
      }),
    );
    const darkSocketMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x090b10 }));
    const strapBlackMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111520,
        roughness: 0.62,
        metalness: 0.18,
      }),
    );
    const cobaltTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.5,
        roughness: 0.35,
      }),
    );
    const plushBlueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x25497e,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    const plushDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));
    const redEyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

    // --- 1. 3D SILVER CHAIN NECKLACE + SKULL PENDANT ---
    const linkGeo = trackGeo(new THREE.TorusGeometry(0.048, 0.016, 8, 12));
    const numLinks = 18;
    for (let i = 0; i < numLinks; i++) {
      const a = (i / numLinks) * Math.PI * 2;
      const rx = 0.52;
      const rz = 0.54;
      const lx = Math.sin(a) * rx;
      const lz = Math.cos(a) * rz;
      // Front dips naturally into a U-curve on the upper chest!
      const frontDrop = Math.max(0, Math.cos(a)) * 0.24;
      const link = new THREE.Mesh(linkGeo, silverMat);
      link.position.set(lx, 1.46 - frontDrop, lz);
      link.rotation.y = a;
      link.rotation.x = i % 2 === 0 ? 0.45 : -0.45;
      group.add(link);
    }

    // 3D Sculpted White Skull Pendant right at the chest collar dip
    const skullGroup = new THREE.Group();
    skullGroup.position.set(0, 1.15, 0.55);
    group.add(skullGroup);

    const cranium = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.115, 14, 12)), skullWhiteMat);
    cranium.scale.set(1.05, 1.0, 0.85);
    skullGroup.add(cranium);
    const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.125, 0.075, 0.11)), skullWhiteMat);
    jaw.position.set(0, -0.09, 0.02);
    skullGroup.add(jaw);
    const eyeSocketGeo = trackGeo(new THREE.SphereGeometry(0.032, 8, 8));
    for (const sx of [-0.044, 0.044]) {
      const sock = new THREE.Mesh(eyeSocketGeo, darkSocketMat);
      sock.position.set(sx, -0.005, 0.082);
      sock.scale.set(1, 1.15, 0.5);
      skullGroup.add(sock);
    }
    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.032, 3)), darkSocketMat);
    nose.position.set(0, -0.048, 0.09);
    skullGroup.add(nose);

    // --- 2. TACTICAL HARNESS SHOULDER STRAPS + SILVER BUCKLES ---
    const frontStrapGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.44, 0.055));
    const topStrapGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.06, 1.06));
    const buckleGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.14, 0.075));
    const buckleHoleGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.075, 0.085));
    for (const side of [-1, 1]) {
      const sx = side * 0.68;
      const frontStrap = new THREE.Mesh(frontStrapGeo, strapBlackMat);
      frontStrap.position.set(sx, 0.76, 0.515);
      group.add(frontStrap);

      const topStrap = new THREE.Mesh(topStrapGeo, strapBlackMat);
      topStrap.position.set(sx, 1.51, 0);
      group.add(topStrap);

      // Metallic silver strap buckle on upper chest
      const buckle = new THREE.Mesh(buckleGeo, silverMat);
      buckle.position.set(sx, 1.02, 0.53);
      group.add(buckle);
      const hole = new THREE.Mesh(buckleHoleGeo, strapBlackMat);
      hole.position.set(sx, 1.02, 0.532);
      group.add(hole);

      // Tiny cobalt chevron tab below buckle
      const tab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.065)), cobaltTrimMat);
      tab.position.set(sx, 0.84, 0.525);
      group.add(tab);
    }

    // --- 3. BLACK STREETWEAR MINI-BACKPACK ---
    const packBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 1.15, 0.42)), strapBlackMat);
    packBody.position.set(0, 0.72, -0.66);
    packBody.castShadow = true;
    group.add(packBody);

    const packPocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.54, 0.14)), strapBlackMat);
    packPocket.position.set(0, 0.44, -0.88);
    group.add(packPocket);

    const packStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.06, 0.16)), cobaltTrimMat);
    packStripe.position.set(0, 0.72, -0.88);
    group.add(packStripe);

    // --- 4. 3D LITTLE BLUE DEMON PLUSHIE KEYCHAIN HANGING AT LEFT HIP (+X) ---
    const plushPivot = new THREE.Group();
    plushPivot.position.set(1.12, 0.22, 0.18);
    group.add(plushPivot);
    plushieSwingPivot = plushPivot;

    // Hanging silver chain links
    for (let k = 0; k < 4; k++) {
      const cl = new THREE.Mesh(linkGeo, silverMat);
      cl.scale.setScalar(0.65);
      cl.position.set(0, -k * 0.055, 0);
      cl.rotation.y = k % 2 === 0 ? 0 : Math.PI / 2;
      plushPivot.add(cl);
    }

    const plushBodyGroup = new THREE.Group();
    plushBodyGroup.position.set(0, -0.46, 0);
    plushPivot.add(plushBodyGroup);

    // Chubby cobalt demon plushie torso & round head
    const pHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 14, 12)), plushBlueMat);
    pHead.scale.set(1.08, 0.96, 0.95);
    pHead.position.set(0, 0.12, 0);
    pHead.castShadow = true;
    plushBodyGroup.add(pHead);

    const pBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.19, 12, 10)), plushBlueMat);
    pBody.scale.set(0.95, 1.15, 0.85);
    pBody.position.set(0, -0.18, 0);
    plushBodyGroup.add(pBody);

    // Little plushie arms & stubby legs
    const pLimbGeo = trackGeo(new THREE.SphereGeometry(0.075, 8, 8));
    for (const sx of [-1, 1]) {
      const pArm = new THREE.Mesh(pLimbGeo, plushBlueMat);
      pArm.position.set(sx * 0.19, -0.14, 0.05);
      pArm.scale.set(0.85, 1.2, 0.85);
      plushBodyGroup.add(pArm);

      const pLeg = new THREE.Mesh(pLimbGeo, plushBlueMat);
      pLeg.position.set(sx * 0.09, -0.38, 0.03);
      pLeg.scale.set(0.9, 1.15, 1.0);
      plushBodyGroup.add(pLeg);

      // Twin dark demon horns + little side bat wings
      const pHorn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.05, 0.15, 6)), plushDarkMat);
      pHorn.position.set(sx * 0.13, 0.30, 0.02);
      pHorn.rotation.z = -sx * 0.38;
      plushBodyGroup.add(pHorn);

      const pWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.03)), cobaltTrimMat);
      pWing.position.set(sx * 0.24, -0.10, -0.08);
      pWing.rotation.z = -sx * 0.35;
      pWing.rotation.y = sx * 0.4;
      plushBodyGroup.add(pWing);

      // Fierce glowing red plushie eyes
      const pEye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.044, 8, 8)), redEyeMat);
      pEye.position.set(sx * 0.085, 0.10, 0.19);
      pEye.scale.set(1.15, 0.85, 0.55);
      plushBodyGroup.add(pEye);
    }

    // Crisp tiny white crown on plushie forehead
    const pCrown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.07, 4)), skullWhiteMat);
    pCrown.position.set(0, 0.23, 0.19);
    plushBodyGroup.add(pCrown);
  } else if (style === 'forest') {
    // Ancient Forest Spirit: Mossy Vine & Glowing Leaf Shoulder Garlands
    const vineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.82 }));
    const glowLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x10b981, emissiveIntensity: 0.72 }),
    );
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.06, 8, 20));
    const leafGeo = trackGeo(createLeafGeometry(0.36, 0.16));

    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(side * 1.04, 1.46, 0);
      group.add(p);

      const pad = new THREE.Mesh(ringGeo, vineMat);
      pad.rotation.x = Math.PI / 2;
      p.add(pad);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const lf = new THREE.Mesh(leafGeo, glowLeafMat);
        lf.position.set(Math.cos(a) * 0.24, 0.06, Math.sin(a) * 0.24);
        lf.rotation.y = -a;
        lf.rotation.z = 0.42;
        p.add(lf);
      }
    }
  } else if (style === 'wolfMantle') {
    // Obsidian Wolf Slayer: 3D Charcoal-Black Plaid Wrapped Neck Scarf + Shaggy Dark Fur Shoulder Mantle + Chest Leather Buckle
    const plaidCanvas = document.createElement('canvas');
    plaidCanvas.width = 256;
    plaidCanvas.height = 256;
    const pctx = plaidCanvas.getContext('2d')!;
    pctx.fillStyle = '#111318';
    pctx.fillRect(0, 0, 256, 256);
    // Diagonal dark charcoal & ash plaid weave
    pctx.save();
    pctx.translate(128, 128);
    pctx.rotate(Math.PI / 4);
    for (let i = -240; i < 240; i += 44) {
      pctx.fillStyle = 'rgba(72, 78, 90, 0.42)';
      pctx.fillRect(i, -260, 18, 520);
      pctx.fillRect(-260, i, 520, 18);
      pctx.fillStyle = 'rgba(130, 138, 152, 0.16)';
      pctx.fillRect(i + 22, -260, 4, 520);
      pctx.fillRect(-260, i + 22, 520, 4);
    }
    pctx.restore();
    const plaidTex = new THREE.CanvasTexture(plaidCanvas);
    plaidTex.colorSpace = THREE.SRGBColorSpace;
    plaidTex.wrapS = THREE.RepeatWrapping;
    plaidTex.wrapT = THREE.RepeatWrapping;
    plaidTex.repeat.set(3, 1.4);
    plaidTex.needsUpdate = true;

    const scarfMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: plaidTex,
        roughness: 0.85,
        metalness: 0.04,
      }),
    );
    const furDarkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1d22,
        roughness: 0.92,
        metalness: 0.04,
      }),
    );
    const furHighlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2d3139,
        roughness: 0.88,
        metalness: 0.05,
      }),
    );
    const leatherMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x121317,
        roughness: 0.48,
        metalness: 0.22,
      }),
    );
    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        metalness: 0.88,
        roughness: 0.26,
      }),
    );

    // 1) Sculpted 3D Plaid Neck Scarf wrapping snugly around neck & lower chin
    const lowerScarf = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.64, 0.72, 0.34, 18)),
      scarfMat,
    );
    lowerScarf.position.set(0, 1.56, 0.03);
    lowerScarf.scale.set(1.06, 1, 0.96);
    lowerScarf.castShadow = true;
    group.add(lowerScarf);

    // Layered upper folded scarf ring hugging the lower jaw
    const upperFold = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.56, 0.145, 10, 24)),
      scarfMat,
    );
    upperFold.rotation.x = Math.PI / 2 + 0.12;
    upperFold.position.set(0, 1.66, 0.06);
    upperFold.scale.set(1.06, 0.94, 1.0);
    group.add(upperFold);

    // Front folded triangular scarf drape resting over the upper collar
    const drapeGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.28, 0.14));
    const frontDrape = new THREE.Mesh(drapeGeo, scarfMat);
    frontDrape.position.set(0.06, 1.44, 0.54);
    frontDrape.rotation.set(0.28, 0.08, -0.16);
    group.add(frontDrape);

    // 2) Shaggy Dark Charcoal Fur Shoulder Mantle across both shoulders & upper chest
    const furTuftGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.36, 5));
    furTuftGeo.rotateX(Math.PI);
    const furBaseGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.22, 1.08));

    for (const side of [-1, 1]) {
      const shoulderCap = new THREE.Mesh(furBaseGeo, furDarkMat);
      shoulderCap.position.set(side * 0.88, 1.44, 0);
      shoulderCap.rotation.z = -side * 0.14;
      shoulderCap.castShadow = true;
      group.add(shoulderCap);

      // Shaggy jagged dark-fur tufts spilling over chest, back & outer shoulder
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const tuft = new THREE.Mesh(furTuftGeo, i % 2 === 0 ? furDarkMat : furHighlightMat);
        tuft.position.set(
          side * (0.76 + Math.cos(angle) * 0.34),
          1.26 - (i % 3) * 0.05,
          Math.sin(angle) * 0.48,
        );
        tuft.rotation.z = -side * (0.18 + (i % 3) * 0.08);
        tuft.rotation.x = Math.sin(angle) * 0.16;
        tuft.scale.set(1.05, 0.85 + (i % 3) * 0.22, 0.85);
        group.add(tuft);
      }
    }

    // 3) Front Upper-Chest Leather Buckle Strap
    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.14, 0.06)), leatherMat);
    strap.position.set(0, 1.24, 0.52);
    group.add(strap);

    const buckleFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.18, 0.08)), steelMat);
    buckleFrame.position.set(-0.04, 1.24, 0.53);
    group.add(buckleFrame);

    const buckleCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.10, 0.11, 0.095)), leatherMat);
    buckleCore.position.set(-0.04, 1.24, 0.532);
    group.add(buckleCore);

    return {
      group,
      style,
      update() {
        // Fitted snugly to torso; follows torso rig motion naturally
      },
      dispose() {
        plaidTex.dispose();
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  } else if (style === 'kittyPurse' || style === 'skyStarPurse') {
    // Girl Y2K Accessories: Silver Necklace with Heart/Star Pendant + Cute White Shoulder Mini-Purse at Left Hip!
    const isStarTheme = style === 'skyStarPurse';
    const silverMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.18,
      }),
    );
    const whiteBagMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
        metalness: 0.04,
        clearcoat: 0.4,
      }),
    );
    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isStarTheme ? 0x93c5fd : 0x64748b,
        emissive: isStarTheme ? 0x60a5fa : 0x000000,
        emissiveIntensity: isStarTheme ? 0.35 : 0,
        metalness: isStarTheme ? 0.15 : 0.85,
        roughness: 0.28,
      }),
    );

    // 1) Delicate Silver Necklace Chain + Chest Pendant (Heart for Kitty Y2K, 5-Point Star for Sky Star)
    const neckChain = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.42, 0.018, 8, 28)), silverMat);
    neckChain.rotation.x = Math.PI / 2 + 0.36;
    neckChain.position.set(0, 1.44, 0.16);
    group.add(neckChain);

    if (isStarTheme) {
      const starPendantGeo = trackGeo(
        new THREE.ExtrudeGeometry(createStarShape(0.088, 0.04, 5), {
          depth: 0.022,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.005,
          bevelSegments: 1,
        }),
      );
      const pendant = new THREE.Mesh(starPendantGeo, whiteBagMat);
      pendant.position.set(0, 1.24, 0.53);
      group.add(pendant);
    } else {
      const heartPendant = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.075, 0)), silverMat);
      heartPendant.scale.set(1.15, 1.05, 0.45);
      heartPendant.position.set(0, 1.26, 0.53);
      group.add(heartPendant);
    }

    // 2) White Shoulder Strap draping cleanly over the Left Shoulder
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.76, 1.46, 0.24),
      new THREE.Vector3(0.84, 1.48, 0.0),
      new THREE.Vector3(0.76, 1.44, -0.24),
      new THREE.Vector3(1.06, 0.58, -0.16),
      new THREE.Vector3(1.14, 0.22, 0.04),
      new THREE.Vector3(1.06, 0.58, 0.22),
      new THREE.Vector3(0.76, 1.46, 0.24),
    ]);
    const strapMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(strapCurve, 32, 0.036, 8, true)),
      whiteBagMat,
    );
    group.add(strapMesh);

    // 3) Cute Sculpted White Mini-Purse swinging gently at Left Hip
    plushieSwingPivot = new THREE.Group();
    plushieSwingPivot.position.set(1.14, 0.22, 0.04);
    group.add(plushieSwingPivot);

    const bagBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.42, 0.48)), whiteBagMat);
    bagBody.position.set(0.04, -0.22, 0);
    bagBody.castShadow = true;
    plushieSwingPivot.add(bagBody);

    const bagFlap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.46, 12)), whiteBagMat);
    bagFlap.rotation.x = Math.PI / 2;
    bagFlap.position.set(0.04, -0.04, 0);
    plushieSwingPivot.add(bagFlap);

    if (isStarTheme) {
      // Baby-blue 3D star charm + tiny bow on outer face of the white purse
      const charmGeo = trackGeo(
        new THREE.ExtrudeGeometry(createStarShape(0.11, 0.048, 5), {
          depth: 0.03,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.006,
          bevelSegments: 1,
        }),
      );
      const starCharm = new THREE.Mesh(charmGeo, accentMat);
      starCharm.rotation.y = Math.PI / 2;
      starCharm.position.set(0.16, -0.24, 0.04);
      plushieSwingPivot.add(starCharm);
    } else {
      // Glossy silver heart emblem on outer face of the white purse
      const heartCharm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.068, 0)), accentMat);
      heartCharm.scale.set(0.35, 1.05, 1.05);
      heartCharm.position.set(0.17, -0.24, 0);
      plushieSwingPivot.add(heartCharm);
    }
  } else if (style === 'doctorStethoscope') {
    // Admin Psycho Doctor: Realistic 3D Matte-Black Stethoscope Draped Around Neck with Chrome Earpieces & Swinging Diaphragm!
    const rubberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111318,
        roughness: 0.62,
        metalness: 0.14,
      }),
    );
    const chromeMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.9,
      }),
    );
    const earTipMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.38,
        metalness: 0.05,
      }),
    );
    const cyanSealMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.25,
      }),
    );

    // Main curved black rubber tubing looping cleanly behind the neck and down both sides of chest
    const neckLoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 0.76, 0.56), // right chest (diaphragm end)
      new THREE.Vector3(-0.48, 1.24, 0.42),
      new THREE.Vector3(-0.42, 1.54, 0.06),
      new THREE.Vector3(0.0, 1.56, -0.34), // behind collar
      new THREE.Vector3(0.42, 1.54, 0.06),
      new THREE.Vector3(0.48, 1.26, 0.42),
      new THREE.Vector3(0.46, 0.88, 0.54), // left chest (binaural Y-junction)
    ]);
    const mainTube = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(neckLoopCurve, 40, 0.044, 10, false)),
      rubberMat,
    );
    mainTube.castShadow = true;
    group.add(mainTube);

    // Left chest: brushed chrome Y-junction + twin curved stainless binaural ear-tubes + white ear tips
    const yHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.048, 0.12, 12)), chromeMat);
    yHub.position.set(0.46, 0.85, 0.54);
    group.add(yHub);

    for (const s of [-1, 1]) {
      const earCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.46, 0.82, 0.54),
        new THREE.Vector3(0.46 + s * 0.16, 0.64, 0.58),
        new THREE.Vector3(0.46 + s * 0.19, 0.44, 0.56),
        new THREE.Vector3(0.46 + s * 0.09, 0.36, 0.55),
      ]);
      const armMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(earCurve, 16, 0.022, 8, false)),
        chromeMat,
      );
      group.add(armMesh);

      const tip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 10, 8)), earTipMat);
      tip.position.set(0.46 + s * 0.08, 0.355, 0.55);
      tip.scale.set(1.15, 0.85, 0.85);
      group.add(tip);
    }

    // Right chest: swinging circular chrome acoustic chestpiece diaphragm
    plushieSwingPivot = new THREE.Group();
    plushieSwingPivot.position.set(-0.46, 0.76, 0.56);
    group.add(plushieSwingPivot);

    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 10)), chromeMat);
    stem.position.set(0, -0.07, 0);
    plushieSwingPivot.add(stem);

    const chestRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.165, 0.068, 22)), rubberMat);
    chestRim.rotation.x = Math.PI / 2;
    chestRim.position.set(0, -0.19, 0.01);
    plushieSwingPivot.add(chestRim);

    const chestFace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.142, 0.142, 0.076, 22)), chromeMat);
    chestFace.rotation.x = Math.PI / 2;
    chestFace.position.set(0, -0.19, 0.012);
    plushieSwingPivot.add(chestFace);

    const centerDot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.082, 14)), cyanSealMat);
    centerDot.rotation.x = Math.PI / 2;
    centerDot.position.set(0, -0.19, 0.016);
    plushieSwingPivot.add(centerDot);
  } else if (style === 'crimsonArcanePauldrons') {
    // Crimson Arcane Overlord: Heavy Spiked Obsidian Armored Pauldrons + Glowing Molten Cracks + Draped Silver Chest Chains!
    const armorMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x121016, metalness: 0.84, roughness: 0.32 }),
    );
    const spikeSteelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a2630, metalness: 0.9, roughness: 0.24 }),
    );
    const moltenRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2a3c,
        emissive: 0xdc2626,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      }),
    );
    const chainMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.22 }),
    );

    const pauldronDomeGeo = trackGeo(new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const lowerPlateGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.16, 0.68));
    const spikeGeo = trackGeo(new THREE.ConeGeometry(0.068, 0.34, 5));

    for (const s of [-1, 1]) {
      const pGroup = new THREE.Group();
      pGroup.position.set(s * 1.24, 0.9, 0);
      pGroup.rotation.z = -s * 0.22;
      group.add(pGroup);

      const upperDome = new THREE.Mesh(pauldronDomeGeo, armorMat);
      upperDome.scale.set(1.18, 0.82, 1.32);
      pGroup.add(upperDome);

      const lowerPlate = new THREE.Mesh(lowerPlateGeo, armorMat);
      lowerPlate.position.set(s * 0.16, -0.1, 0);
      lowerPlate.rotation.z = -s * 0.32;
      pGroup.add(lowerPlate);

      // Glowing molten fissure trim along pauldron rim
      const emberRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.022, 8, 22)), moltenRedMat);
      emberRim.rotation.x = Math.PI / 2;
      emberRim.position.y = 0.02;
      pGroup.add(emberRim);

      // 5 intimidating jagged obsidian spikes per shoulder!
      const spikePositions: Array<[number, number, number, number, number]> = [
        [0, 0.42, 0, 0, 0],
        [s * 0.32, 0.32, 0.18, -s * 0.65, 0.28],
        [s * 0.32, 0.32, -0.18, -s * 0.65, -0.28],
        [s * 0.16, 0.38, 0.32, -s * 0.25, 0.55],
        [s * 0.16, 0.38, -0.32, -s * 0.25, -0.55],
      ];
      for (const [sx, sy, sz, rz, rx] of spikePositions) {
        const sp = new THREE.Mesh(spikeGeo, spikeSteelMat);
        sp.position.set(sx, sy, sz);
        sp.rotation.set(rx, 0, rz);
        pGroup.add(sp);
      }
    }

    // Twin draped metallic silver chest chains connecting both armored shoulders!
    const linkGeo = trackGeo(new THREE.TorusGeometry(0.052, 0.016, 6, 12));
    for (const row of [0, 1]) {
      const linkCount = 11;
      for (let i = 0; i < linkCount; i++) {
        const u = i / (linkCount - 1);
        const x = THREE.MathUtils.lerp(-0.92, 0.92, u);
        const sag = Math.sin(u * Math.PI) * (row === 0 ? 0.32 : 0.56);
        const link = new THREE.Mesh(linkGeo, chainMat);
        link.position.set(x, 0.88 - sag, 0.56 + row * 0.02);
        link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
        group.add(link);
      }
    }
  } else if (style === 'akatsukiCollar') {
    // Akatsuki Rogue Cloak: Iconic High Raised Black Shinobi Collar w/ Deep Crimson Inner Lining!
    const outerCollarMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0d0d13, roughness: 0.76, metalness: 0.08, side: THREE.FrontSide }),
    );
    const innerRedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x88131d, roughness: 0.72, metalness: 0.05, side: THREE.BackSide }),
    );

    // Tall flared collar cylinder open at front chin V-notch (thetaStart = 0.42, thetaLength = 2*PI - 0.84)
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.84, 0.74, 0.64, 24, 1, true, 0.42, Math.PI * 2 - 0.84));
    const outerCollar = new THREE.Mesh(collarGeo, outerCollarMat);
    outerCollar.position.set(0, 1.18, -0.02);
    group.add(outerCollar);

    const innerCollar = new THREE.Mesh(collarGeo, innerRedMat);
    innerCollar.position.set(0, 1.18, -0.02);
    innerCollar.scale.set(0.98, 0.99, 0.98);
    group.add(innerCollar);

    // Crisp rim trim along top of raised collar
    const rimArc = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.83, 0.028, 8, 28, Math.PI * 2 - 0.84)),
      outerCollarMat,
    );
    rimArc.rotation.x = Math.PI / 2;
    rimArc.rotation.z = -Math.PI / 2 + 0.42;
    rimArc.position.set(0, 1.5, -0.02);
    group.add(rimArc);
  } else if (style === 'gryffindorScarf') {
    // Harry Potter Hogwarts: Cozy Burgundy & Gold Striped House Scarf + Hanging Tails + Brown Leather Hogwarts Book Bag!
    const burgundyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.88 }));
    const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.84 }));
    const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b3516, roughness: 0.62, metalness: 0.08 }));
    const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 }));

    // Cozy knitted wrap around neck
    const scarfWrap = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.64, 0.145, 12, 26)), burgundyMat);
    scarfWrap.rotation.x = Math.PI / 2;
    scarfWrap.position.set(0, 0.98, 0.02);
    group.add(scarfWrap);

    // Gold knit stripes encircling neck wrap
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stripe = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.152, 0.022, 6, 14)), goldMat);
      stripe.position.set(Math.cos(a) * 0.64, 0.98, Math.sin(a) * 0.64 + 0.02);
      stripe.rotation.y = -a;
      group.add(stripe);
    }

    // Swinging striped front scarf tail draped down left chest
    plushieSwingPivot = new THREE.Group();
    plushieSwingPivot.position.set(0.32, 0.92, 0.58);
    group.add(plushieSwingPivot);

    const tailBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 1.08, 0.085)), burgundyMat);
    tailBody.position.set(0, -0.54, 0);
    plushieSwingPivot.add(tailBody);

    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.08, 0.092)), goldMat);
      band.position.set(0, -0.18 - i * 0.24, 0);
      plushieSwingPivot.add(band);
    }
    // Gold fringe tassels at bottom of scarf tail
    for (let i = -2; i <= 2; i++) {
      const tassel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.012, 0.14, 6)), goldMat);
      tassel.position.set(i * 0.052, -1.14, 0);
      plushieSwingPivot.add(tassel);
    }

    // Small brown leather Hogwarts book bag slung cleanly on the right hip with cross-body strap!
    const bagStrapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.56, 1.02, 0.42),
      new THREE.Vector3(0.0, 0.44, 0.56),
      new THREE.Vector3(-0.98, -0.18, 0.12),
      new THREE.Vector3(-0.2, 0.46, -0.56),
      new THREE.Vector3(0.56, 1.02, -0.34),
    ]);
    const bagStrap = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(bagStrapCurve, 28, 0.032, 6, true)), leatherMat);
    group.add(bagStrap);

    const bookBag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.48, 0.56)), leatherMat);
    bookBag.position.set(-1.08, -0.34, 0.02);
    bookBag.rotation.z = 0.08;
    group.add(bookBag);

    const bagFlap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.22, 0.58)), leatherMat);
    bagFlap.position.set(-1.09, -0.18, 0.02);
    group.add(bagFlap);

    const bagBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.09, 0.1)), brassMat);
    bagBuckle.position.set(-1.26, -0.26, 0.02);
    group.add(bagBuckle);
  }

  return {
    group,
    style,
    update(t, isFlying) {
      if (shoulderFlames.length > 0) {
        const boost = isFlying ? 1.28 : 1.0;
        for (const sf of shoulderFlames) {
          const wave = 0.8 + Math.sin(t * 11.2 + sf.phase) * 0.26 + Math.cos(t * 17.6 + sf.phase * 1.3) * 0.15;
          sf.mesh.scale.set(sf.sx * (0.9 + wave * 0.16), sf.sy * wave * boost, sf.sx);
          sf.mesh.position.y = sf.baseY + Math.sin(t * 9.5 + sf.phase) * 0.03;
          sf.mesh.rotation.y = Math.sin(t * 6.4 + sf.phase) * 0.35;
        }
        for (let i = 0; i < shoulderArcs.length; i++) {
          shoulderArcs[i].rotation.z = t * (i === 0 ? 2.4 : -2.4);
        }
      }
      if (plushieSwingPivot) {
        const amp = isFlying ? 0.28 : 0.11;
        plushieSwingPivot.rotation.z = Math.sin(t * 3.1) * amp;
        plushieSwingPivot.rotation.x = Math.cos(t * 2.4) * amp * 0.7;
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// 4. EXTRA-RARE FLOATING AURAS (Golden Rings, Dark Crystals, Planets, Snowflakes, Butterflies)
// ============================================================================

export function buildAuraEffect(style: Exclude<AuraStyle, 'none'>): AnimatedAccessoryHandle {
  const group = new THREE.Group();
  group.name = `Accessory_Aura_${style}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  if (style === 'divineRings') {
    // 1. Divine Emperor: 3 Interlocking Tilted Floating Golden Gyroscope Rings + Starlight Orbs
    const goldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xd97706,
        emissiveIntensity: 0.72,
        metalness: 0.9,
        roughness: 0.18,
      }),
    );
    const orbMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfffbeb }),
    );

    const ringSpecs = [
      { r: 1.72, tube: 0.028, tiltX: 0.48, tiltZ: 0.32, speed: 0.65 },
      { r: 1.96, tube: 0.024, tiltX: -0.52, tiltZ: 0.4, speed: -0.5 },
      { r: 1.48, tube: 0.022, tiltX: 0.15, tiltZ: -0.68, speed: 0.85 },
    ];
    const rings: Array<{ pivot: THREE.Group; speed: number }> = [];
    const orbGeo = trackGeo(new THREE.OctahedronGeometry(0.075, 0));

    for (const spec of ringSpecs) {
      const pivot = new THREE.Group();
      pivot.rotation.set(spec.tiltX, 0, spec.tiltZ);
      group.add(pivot);

      const torus = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(spec.r, spec.tube, 10, 56)),
        goldMat,
      );
      torus.rotation.x = Math.PI / 2;
      pivot.add(torus);

      // Twin luminous star beads gliding along each ring
      for (const a of [0, Math.PI]) {
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(Math.cos(a) * spec.r, 0, Math.sin(a) * spec.r);
        pivot.add(orb);
      }
      rings.push({ pivot, speed: spec.speed });
    }

    return {
      group,
      style,
      update(t) {
        for (const r of rings) {
          r.pivot.rotation.y = t * r.speed;
        }
        group.position.y = 0.78 + Math.sin(t * 1.8) * 0.08;
      },
      dispose() {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (style === 'abyssCrystals') {
    // 2. Abyss Monarch: Red Aura Ring + Floating Orbiting Dark Obsidian Crystals
    const darkCrystalMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x111118,
        emissive: 0x991b1b,
        emissiveIntensity: 0.62,
        roughness: 0.2,
        metalness: 0.65,
        flatShading: true,
      }),
    );
    const redAuraMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const emberMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf87171,
        blending: THREE.AdditiveBlending,
      }),
    );

    // Swirling crimson energy halo rings around waist/chest
    const auraRing1 = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.55, 0.038, 10, 48)),
      redAuraMat,
    );
    auraRing1.rotation.x = Math.PI / 2 + 0.2;
    group.add(auraRing1);

    const auraRing2 = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.85, 0.025, 8, 48)),
      redAuraMat,
    );
    auraRing2.rotation.x = Math.PI / 2 - 0.26;
    group.add(auraRing2);

    // 7 Floating Jagged Dark Crystals orbiting & bobbing
    const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 0));
    const crystals: Array<{ mesh: THREE.Mesh; radius: number; phase: number; baseY: number }> = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(shardGeo, darkCrystalMat);
      m.scale.set(0.68, 1.85 + (i % 3) * 0.45, 0.68);
      m.castShadow = true;
      group.add(m);
      crystals.push({
        mesh: m,
        radius: 1.55 + (i % 3) * 0.28,
        phase: (i / 7) * Math.PI * 2,
        baseY: -0.25 + (i % 4) * 0.34,
      });
    }

    // 12 Rising Red Aura Sparks
    const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));
    const sparks: Array<{ mesh: THREE.Mesh; phase: number; radius: number; angle: number }> = [];
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Mesh(sparkGeo, emberMat);
      group.add(s);
      sparks.push({
        mesh: s,
        phase: i / 12,
        radius: 1.2 + (i % 4) * 0.22,
        angle: i * 1.7,
      });
    }

    return {
      group,
      style,
      update(t) {
        group.position.y = 0.72;
        auraRing1.rotation.z = t * 1.1;
        auraRing2.rotation.z = -t * 0.85;

        for (const c of crystals) {
          const a = t * 0.72 + c.phase;
          c.mesh.position.set(
            Math.cos(a) * c.radius,
            c.baseY + Math.sin(t * 2.4 + c.phase) * 0.2,
            Math.sin(a) * c.radius,
          );
          c.mesh.rotation.y = t * 1.6 + c.phase;
          c.mesh.rotation.z = Math.sin(t * 1.5 + c.phase) * 0.25;
        }
        for (const s of sparks) {
          const u = ((t * 0.45 + s.phase) % 1 + 1) % 1;
          const a = s.angle + u * 2.8;
          s.mesh.position.set(Math.cos(a) * s.radius, -0.8 + u * 2.4, Math.sin(a) * s.radius);
          s.mesh.scale.setScalar(Math.max(0.01, Math.sin(u * Math.PI) * 1.3));
        }
      },
      dispose() {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (style === 'cosmicPlanets') {
    // 3. Cosmic Entity: Orbiting Floating 3D Planets (Ringed Saturn, Ice World, Nebula Moon) + Stars
    const orbitGroup = new THREE.Group();
    group.add(orbitGroup);

    const planets: Array<{ node: THREE.Group; radius: number; speed: number; phase: number; yAmp: number; yOff: number }> = [];

    // Planet A: Ringed Golden Saturn
    const saturn = new THREE.Group();
    const satMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.35, roughness: 0.45 }),
    );
    const satRingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.4, side: THREE.DoubleSide }),
    );
    saturn.add(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 18, 14)), satMat));
    const satRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.31, 0.48, 28)), satRingMat);
    satRing.rotation.x = Math.PI / 2 - 0.38;
    saturn.add(satRing);
    orbitGroup.add(saturn);
    planets.push({ node: saturn, radius: 2.05, speed: 0.58, phase: 0.4, yAmp: 0.22, yOff: 0.35 });

    // Planet B: Glowing Cyan-Violet Nebula Planet
    const cyanWorld = new THREE.Group();
    const cyanMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x6366f1, emissiveIntensity: 0.6, roughness: 0.3 }),
    );
    cyanWorld.add(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.19, 16, 12)), cyanMat));
    const cyanOrbitRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.29, 0.015, 8, 24)), satRingMat);
    cyanOrbitRing.rotation.set(0.8, 0.4, 0);
    cyanWorld.add(cyanOrbitRing);
    orbitGroup.add(cyanWorld);
    planets.push({ node: cyanWorld, radius: 1.72, speed: -0.78, phase: 2.5, yAmp: 0.28, yOff: -0.1 });

    // Planet C: Crimson Astral Moon
    const moon = new THREE.Group();
    const moonMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xbe185d, emissiveIntensity: 0.65, roughness: 0.4 }),
    );
    moon.add(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 14, 10)), moonMat));
    orbitGroup.add(moon);
    planets.push({ node: moon, radius: 1.55, speed: 0.96, phase: 4.5, yAmp: 0.32, yOff: 0.68 });

    // Faint dotted orbital track ring + 10 twinkling stars
    const trackRingMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.32 }),
    );
    const orbitTrack = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.92, 0.012, 6, 60)),
      trackRingMat,
    );
    orbitTrack.rotation.x = Math.PI / 2 + 0.16;
    group.add(orbitTrack);

    const starMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    const starGeo = trackGeo(new THREE.OctahedronGeometry(0.045, 0));
    const stars: Array<{ mesh: THREE.Mesh; radius: number; phase: number; y: number }> = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(starGeo, starMat);
      group.add(m);
      stars.push({
        mesh: m,
        radius: 1.45 + (i % 4) * 0.26,
        phase: (i / 10) * Math.PI * 2,
        y: -0.35 + (i % 5) * 0.32,
      });
    }

    return {
      group,
      style,
      update(t) {
        group.position.y = 0.85;
        for (const p of planets) {
          const a = t * p.speed + p.phase;
          p.node.position.set(
            Math.cos(a) * p.radius,
            p.yOff + Math.sin(t * 1.5 + p.phase) * p.yAmp,
            Math.sin(a) * p.radius,
          );
          p.node.rotation.y = t * 1.2 + p.phase;
        }
        for (const s of stars) {
          const a = t * 0.35 + s.phase;
          s.mesh.position.set(Math.cos(a) * s.radius, s.y + Math.sin(t * 2 + s.phase) * 0.1, Math.sin(a) * s.radius);
          s.mesh.scale.setScalar(0.65 + Math.abs(Math.sin(t * 3.5 + s.phase)) * 0.65);
        }
      },
      dispose() {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (style === 'snowflakes') {
    // 4. Frozen Sovereign: Swirling 3D Crystalline 6-Arm Snowflakes + Frost Mist Ring
    const flakeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.95,
        roughness: 0.15,
      }),
    );
    const mistMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    const frostRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.65, 0.032, 8, 48)),
      mistMat,
    );
    frostRing.rotation.x = Math.PI / 2;
    frostRing.position.y = -0.35;
    group.add(frostRing);

    // Build reusable 6-arm 3D snowflake star shape
    const armGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.024, 0.018));
    const flakes: Array<{ node: THREE.Group; radius: number; phase: number; speed: number; baseY: number }> = [];

    for (let i = 0; i < 12; i++) {
      const flake = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const bar = new THREE.Mesh(armGeo, flakeMat);
        bar.rotation.z = (k * Math.PI) / 3;
        flake.add(bar);
      }
      flake.scale.setScalar(0.7 + (i % 4) * 0.25);
      group.add(flake);
      flakes.push({
        node: flake,
        radius: 1.35 + (i % 4) * 0.26,
        phase: (i / 12) * Math.PI * 2,
        speed: 0.45 + (i % 3) * 0.15,
        baseY: -0.45 + (i % 5) * 0.36,
      });
    }

    return {
      group,
      style,
      update(t) {
        group.position.y = 0.78;
        frostRing.rotation.z = t * 0.6;
        for (const f of flakes) {
          const a = t * f.speed + f.phase;
          f.node.position.set(
            Math.cos(a) * f.radius,
            f.baseY + Math.sin(t * 1.8 + f.phase) * 0.24,
            Math.sin(a) * f.radius,
          );
          f.node.rotation.y = t * 1.4 + f.phase;
          f.node.rotation.x = Math.sin(t + f.phase) * 0.4;
        }
      },
      dispose() {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (style === 'blueFlameAura') {
    // 6. DARK Blue Flame: Heavy Roaring 3D Blue Flame Vortex + Crackling 3D Electric-Blue Lightning
    //    + Rising Blue Plasma Embers + Real Flickering Cobalt-Blue PointLights illuminating the character!
    const deepBlueFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1d4ed8,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const electricBlueMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.74,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const whiteCyanCoreMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const lightningBoltMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const vortexRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    // Real dynamic flickering electric-blue firelights casting vivid blue glow on the dark hoodie & face!
    const chestFireLight = new THREE.PointLight(0x2563eb, 6.5, 13, 1.35);
    chestFireLight.position.set(0, 0.35, 1.15);
    group.add(chestFireLight);

    const rimFireLight = new THREE.PointLight(0x38bdf8, 4.2, 11, 1.45);
    rimFireLight.position.set(0, 1.25, -1.1);
    group.add(rimFireLight);

    // Twin swirling electric-blue energy vortex rings around lower legs & waist
    const lowerRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.52, 0.048, 10, 52)),
      vortexRingMat,
    );
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = -1.65;
    group.add(lowerRing);

    const upperRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.78, 0.026, 8, 52)),
      electricBlueMat,
    );
    upperRing.rotation.x = Math.PI / 2 + 0.16;
    upperRing.position.y = -0.55;
    group.add(upperRing);

    // 14 Heavy Multi-Layered 3D Blazing Blue Flame Tongues roaring upward around the character
    const tallFlameGeo = trackGeo(createFlameTongueGeometry(0.28, 1.55));
    const innerFlameGeo = trackGeo(createFlameTongueGeometry(0.15, 1.05));
    const flames: Array<{
      outer: THREE.Mesh;
      inner: THREE.Mesh;
      angle: number;
      radius: number;
      baseY: number;
      phase: number;
      scale: number;
      orbitSpeed: number;
    }> = [];

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const tier = i % 3;
      const radius = tier === 0 ? 1.32 : tier === 1 ? 1.58 : 1.18;
      const baseY = tier === 0 ? -1.85 : tier === 1 ? -1.35 : -0.45;
      const scale = tier === 0 ? 1.22 : tier === 1 ? 0.98 : 0.82;

      const outer = new THREE.Mesh(tallFlameGeo, i % 2 === 0 ? deepBlueFlameMat : electricBlueMat);
      const inner = new THREE.Mesh(innerFlameGeo, i % 3 === 0 ? whiteCyanCoreMat : electricBlueMat);
      outer.position.set(Math.cos(a) * radius, baseY, Math.sin(a) * radius);
      inner.position.copy(outer.position);
      group.add(outer, inner);

      flames.push({
        outer,
        inner,
        angle: a,
        radius,
        baseY,
        phase: i * 1.17,
        scale,
        orbitSpeed: i % 2 === 0 ? 0.32 : -0.24,
      });
    }

    // 8 Jagged 3D Electric-Blue Lightning Arc Bolts crackling around the torso, arms, and aura
    const bolts: Array<{ mesh: THREE.Mesh; phase: number; speed: number; baseRotY: number }> = [];
    for (let b = 0; b < 8; b++) {
      const a0 = (b / 8) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      const rBase = 1.18 + (b % 3) * 0.24;
      const yStart = -1.35 + (b % 3) * 0.55;
      for (let s = 0; s <= 7; s++) {
        const u = s / 7;
        const ang = a0 + u * 0.72 + Math.sin(s * 3.1 + b) * 0.14;
        const rad = rBase + Math.cos(s * 4.3 + b * 2) * 0.18;
        const y = yStart + u * 2.15 + Math.sin(s * 5.7 + b) * 0.14;
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const boltGeo = trackGeo(new THREE.TubeGeometry(curve, 18, b % 2 === 0 ? 0.022 : 0.015, 5, false));
      const boltMesh = new THREE.Mesh(boltGeo, b % 3 === 0 ? whiteCyanCoreMat : lightningBoltMat);
      group.add(boltMesh);
      bolts.push({
        mesh: boltMesh,
        phase: b * 1.9,
        speed: 1.4 + (b % 3) * 0.45,
        baseRotY: a0 * 0.3,
      });
    }

    // 20 Rising Helical Blue Flame Embers & Plasma Sparks
    const emberGeo = trackGeo(new THREE.OctahedronGeometry(0.048, 0));
    const embers: Array<{ mesh: THREE.Mesh; phase: number; radius: number; angle: number; speed: number }> = [];
    for (let i = 0; i < 20; i++) {
      const em = new THREE.Mesh(emberGeo, i % 2 === 0 ? whiteCyanCoreMat : electricBlueMat);
      group.add(em);
      embers.push({
        mesh: em,
        phase: i / 20,
        radius: 1.05 + (i % 5) * 0.22,
        angle: i * 1.35,
        speed: 0.42 + (i % 4) * 0.1,
      });
    }

    return {
      group,
      style,
      update(t, isFlying) {
        group.position.y = 0.72;
        const intensityBoost = isFlying ? 1.3 : 1.0;

        // Organic flickering blue firelight
        chestFireLight.intensity = (5.8 + Math.sin(t * 14.2) * 1.1 + Math.cos(t * 23.5) * 0.65) * intensityBoost;
        rimFireLight.intensity = (3.8 + Math.cos(t * 11.7) * 0.9) * intensityBoost;

        lowerRing.rotation.z = t * 1.5;
        upperRing.rotation.z = -t * 1.15;
        upperRing.position.y = -0.55 + Math.sin(t * 2.4) * 0.16;

        for (const f of flames) {
          const ang = f.angle + t * f.orbitSpeed;
          const flick = 0.78 + Math.sin(t * 10.5 + f.phase) * 0.28 + Math.cos(t * 17.8 + f.phase * 1.6) * 0.16;
          const x = Math.cos(ang) * f.radius;
          const z = Math.sin(ang) * f.radius;
          const y = f.baseY + Math.sin(t * 6.5 + f.phase) * 0.08;

          f.outer.position.set(x, y, z);
          f.outer.rotation.y = -ang;
          f.outer.rotation.z = Math.sin(t * 7.8 + f.phase) * 0.18;
          f.outer.scale.set(f.scale * (0.88 + flick * 0.18), f.scale * flick * 1.25 * intensityBoost, f.scale);

          f.inner.position.set(x, y + 0.08, z);
          f.inner.rotation.y = -ang + 0.35;
          f.inner.rotation.z = Math.cos(t * 9.2 + f.phase) * 0.16;
          f.inner.scale.set(f.scale * 0.85, f.scale * flick * 1.1 * intensityBoost, f.scale * 0.85);
        }

        // Rapid crackling lightning flashes (staggered visibility & stepped angular jumps)
        for (const b of bolts) {
          const pulse = Math.sin(t * 16.5 + b.phase) * Math.cos(t * 9.3 + b.phase * 2.1);
          const active = pulse > -0.15;
          b.mesh.visible = active;
          if (active) {
            const step = Math.floor(t * 12 + b.phase);
            b.mesh.rotation.y = b.baseRotY + step * 0.65;
            b.mesh.scale.setScalar(0.92 + Math.abs(pulse) * 0.24);
          }
        }

        for (const e of embers) {
          const u = ((t * e.speed + e.phase) % 1 + 1) % 1;
          const ang = e.angle + u * 3.8;
          const r = e.radius * (1.08 - u * 0.22);
          e.mesh.position.set(Math.cos(ang) * r, -1.75 + u * 3.85, Math.sin(ang) * r);
          e.mesh.rotation.y = t * 4 + e.angle;
          const sc = Math.max(0.01, Math.sin(u * Math.PI) * 1.35);
          e.mesh.scale.setScalar(sc);
        }
      },
      dispose() {
        group.remove(chestFireLight, rimFireLight);
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (style === 'cobaltCrystal') {
    // Cobalt Crystal Reaper Aura: Floating Faceted Glowing Electric-Blue Crystal Shards
    // + Shimmering Cobalt Sparkles + Crisp Sapphire Rim Light!
    const shardMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x2563eb,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.45,
        roughness: 0.12,
        metalness: 0.18,
        clearcoat: 1.0,
      }),
    );
    const sparkleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const sapphireRimLight = new THREE.PointLight(0x2563eb, 3.6, 10, 1.45);
    sapphireRimLight.position.set(-0.85, 0.65, 0.85);
    group.add(sapphireRimLight);

    const crystalGeo = trackGeo(new THREE.OctahedronGeometry(0.13, 0));
    const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.042, 0));

    const shards: Array<{ mesh: THREE.Mesh; radius: number; phase: number; speed: number; baseY: number }> = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(crystalGeo, shardMat);
      m.scale.set(0.65, 1.85, 0.65);
      group.add(m);
      shards.push({
        mesh: m,
        radius: 1.52 + (i % 3) * 0.24,
        phase: (i / 8) * Math.PI * 2,
        speed: 0.55 + (i % 3) * 0.16,
        baseY: -0.75 + (i % 4) * 0.52,
      });
    }

    const motes: Array<{ mesh: THREE.Mesh; radius: number; phase: number; speed: number; angle: number }> = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(moteGeo, sparkleMat);
      group.add(m);
      motes.push({
        mesh: m,
        radius: 1.18 + (i % 4) * 0.25,
        phase: i * 0.43,
        speed: 0.34 + (i % 3) * 0.12,
        angle: (i / 14) * Math.PI * 2,
      });
    }

    return {
      group,
      style,
      update(t, isFlying) {
        group.position.y = 0.72;
        const spd = isFlying ? 1.55 : 1.0;
        sapphireRimLight.intensity = 3.2 + Math.sin(t * 4.5) * 0.75;
        for (const s of shards) {
          const a = t * s.speed * spd + s.phase;
          s.mesh.position.set(
            Math.cos(a) * s.radius,
            s.baseY + Math.sin(t * 2.1 + s.phase) * 0.22,
            Math.sin(a) * s.radius,
          );
          s.mesh.rotation.set(t * 0.9 + s.phase, t * 1.4, Math.sin(t + s.phase) * 0.4);
        }
        for (const m of motes) {
          const u = ((t * m.speed + m.phase) % 1 + 1) % 1;
          const a = m.angle + u * 2.2;
          m.mesh.position.set(Math.cos(a) * m.radius, -1.45 + u * 3.2, Math.sin(a) * m.radius);
          m.mesh.scale.setScalar(Math.max(0.01, Math.sin(u * Math.PI) * 1.15));
        }
      },
      dispose() {
        group.remove(sapphireRimLight);
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (style === 'phantomMist') {
    // Phantom Wraith Striker: Swirling Luminous White Spirit Mist Wisps + Twinkling Silver-White Stardust Aura
    const mistRibbonMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const brightWispMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const starMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    const phantomRimLight = new THREE.PointLight(0xe2e8f0, 3.2, 11, 1.4);
    phantomRimLight.position.set(0, 1.35, -0.75);
    group.add(phantomRimLight);

    // 3 Helical rising white spirit-mist trails wrapping around the avatar
    const swirlRibbons: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const pts: THREE.Vector3[] = [];
      const baseAngle = (i / 3) * Math.PI * 2;
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        const a = baseAngle + u * Math.PI * 2.2;
        const r = 1.65 - u * 0.25 + Math.sin(u * Math.PI * 2) * 0.18;
        pts.push(new THREE.Vector3(Math.cos(a) * r, -1.65 + u * 3.65, Math.sin(a) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 32, 0.048 - i * 0.008, 6, false));
      const ribbon = new THREE.Mesh(tubeGeo, i === 0 ? brightWispMat : mistRibbonMat);
      group.add(ribbon);
      swirlRibbons.push(ribbon);
    }

    // 26 Twinkling 4-point silver-white stardust motes floating around the character
    const starGeo = trackGeo(new THREE.OctahedronGeometry(0.055, 0));
    const stars: Array<{ mesh: THREE.Mesh; radius: number; phase: number; speed: number; angle: number; scale: number }> = [];
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(starGeo, starMat);
      group.add(m);
      stars.push({
        mesh: m,
        radius: 1.05 + (i % 5) * 0.34,
        phase: i * 0.39,
        speed: 0.24 + (i % 4) * 0.08,
        angle: (i / 26) * Math.PI * 2,
        scale: 0.55 + (i % 3) * 0.42,
      });
    }

    // Soft glowing ground spirit mist ring beneath feet
    const mistRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.95, 2.05, 36)),
      mistRibbonMat,
    );
    mistRing.rotation.x = -Math.PI / 2;
    mistRing.position.y = -1.78;
    group.add(mistRing);

    return {
      group,
      style,
      update(t, isFlying) {
        group.position.y = 0.65;
        const spd = isFlying ? 1.5 : 1.0;
        phantomRimLight.intensity = 2.9 + Math.sin(t * 3.2) * 0.65;
        for (let i = 0; i < swirlRibbons.length; i++) {
          swirlRibbons[i].rotation.y = t * (0.55 + i * 0.22) * spd * (i % 2 === 0 ? 1 : -1);
          swirlRibbons[i].position.y = Math.sin(t * 1.9 + i * 2.1) * 0.14;
        }
        mistRing.rotation.z = t * 0.42;
        const ringPulse = 0.96 + Math.sin(t * 2.6) * 0.08;
        mistRing.scale.set(ringPulse, ringPulse, 1);

        for (const s of stars) {
          const u = ((t * s.speed * spd + s.phase) % 1 + 1) % 1;
          const a = s.angle + u * 1.85;
          s.mesh.position.set(
            Math.cos(a) * s.radius,
            -1.75 + u * 4.3,
            Math.sin(a) * s.radius,
          );
          const twinkle = Math.sin(u * Math.PI) * (0.65 + Math.abs(Math.sin(t * 6.5 + s.phase * 5)) * 0.65);
          s.mesh.scale.setScalar(Math.max(0.01, twinkle * s.scale));
          s.mesh.rotation.y = t * 2.2 + s.phase;
        }
      },
      dispose() {
        group.remove(phantomRimLight);
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (style === 'crimsonSoulWisps') {
    // Crimson Arcane Overlord: 8 Orbiting Glowing Crimson Soul Wisps (dark spirit core + glowing red eyes + flame tail) + 6 Floating Obsidian Crimson Shards!
    const orbCoreMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x09070c, roughness: 0.25, metalness: 0.4 }));
    const eyeGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b4d }));
    const haloFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const shardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x160a0d,
        emissive: 0xdc2626,
        emissiveIntensity: 1.15,
        roughness: 0.22,
        metalness: 0.65,
      }),
    );

    const coreGeo = trackGeo(new THREE.SphereGeometry(0.11, 12, 10));
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.024, 6, 6));
    const haloGeo = trackGeo(new THREE.SphereGeometry(0.18, 12, 10));
    const tailGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.34, 8));
    const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.13, 0));

    const wisps: Array<{ root: THREE.Group; radius: number; phase: number; speed: number; baseY: number }> = [];
    for (let i = 0; i < 8; i++) {
      const wRoot = new THREE.Group();
      const core = new THREE.Mesh(coreGeo, orbCoreMat);
      wRoot.add(core);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, eyeGlowMat);
        eye.position.set(s * 0.042, 0.015, 0.095);
        wRoot.add(eye);
      }
      const halo = new THREE.Mesh(haloGeo, haloFlameMat);
      wRoot.add(halo);
      const tail = new THREE.Mesh(tailGeo, haloFlameMat);
      tail.position.y = 0.2;
      wRoot.add(tail);

      group.add(wRoot);
      wisps.push({
        root: wRoot,
        radius: 1.48 + (i % 3) * 0.28,
        phase: (i / 8) * Math.PI * 2,
        speed: 0.62 + (i % 3) * 0.14,
        baseY: -0.1 + (i % 4) * 0.56,
      });
    }

    const shards: Array<{ mesh: THREE.Mesh; radius: number; phase: number; baseY: number }> = [];
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(shardGeo, shardMat);
      sh.scale.set(0.65, 1.8, 0.65);
      group.add(sh);
      shards.push({
        mesh: sh,
        radius: 1.24 + (i % 2) * 0.35,
        phase: (i / 6) * Math.PI * 2,
        baseY: -0.95 + (i % 3) * 0.38,
      });
    }

    const crimsonLight = new THREE.PointLight(0xef4444, 2.2, 6.5);
    crimsonLight.position.set(0, 0.9, 0.4);
    group.add(crimsonLight);

    return {
      group,
      style,
      update(t, isFlying) {
        group.position.y = 0.72;
        const mult = isFlying ? 1.55 : 1.0;
        crimsonLight.intensity = 2.0 + Math.sin(t * 4.2) * 0.55;
        for (const w of wisps) {
          const a = t * w.speed * mult + w.phase;
          const x = Math.cos(a) * w.radius;
          const z = Math.sin(a) * w.radius;
          const y = w.baseY + Math.sin(t * 2.6 + w.phase * 2) * 0.28;
          w.root.position.set(x, y, z);
          w.root.rotation.y = Math.atan2(x, z);
          const sc = 0.9 + Math.sin(t * 5.2 + w.phase) * 0.12;
          w.root.scale.setScalar(sc);
        }
        for (const s of shards) {
          const a = -t * 0.55 * mult + s.phase;
          s.mesh.position.set(Math.cos(a) * s.radius, s.baseY + Math.sin(t * 2.1 + s.phase) * 0.18, Math.sin(a) * s.radius);
          s.mesh.rotation.y = t * 1.4 + s.phase;
          s.mesh.rotation.z = Math.sin(t * 1.8 + s.phase) * 0.25;
        }
      },
      dispose() {
        group.remove(crimsonLight);
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  // 5. Ancient Forest Spirit: 6 Animated 3D Butterflies with flapping double-wings + glowing forest motes
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.06, 0.16, 0.24, 0.18, 0.22, 0.04);
  wingShape.bezierCurveTo(0.22, -0.1, 0.08, -0.14, 0, -0.02);
  const bWingGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingShape, { depth: 0.008, bevelEnabled: false }),
  );
  const bodyGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.012, 0.14, 6));
  bodyGeo.rotateX(Math.PI / 2);

  const butterflyColors = [0xfef08a, 0x38bdf8, 0xf472b6, 0x4ade80, 0xfbbf24, 0xc084fc];
  const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6 }));

  const butterflies: Array<{
    root: THREE.Group;
    leftW: THREE.Mesh;
    rightW: THREE.Mesh;
    radius: number;
    phase: number;
    speed: number;
    baseY: number;
  }> = [];

  for (let i = 0; i < 6; i++) {
    const colorHex = butterflyColors[i % butterflyColors.length];
    const wMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.55,
        roughness: 0.3,
        side: THREE.DoubleSide,
      }),
    );

    const bRoot = new THREE.Group();
    bRoot.add(new THREE.Mesh(bodyGeo, bodyMat));

    const leftW = new THREE.Mesh(bWingGeo, wMat);
    const rightW = new THREE.Mesh(bWingGeo, wMat);
    rightW.scale.x = -1;
    bRoot.add(leftW, rightW);
    bRoot.scale.setScalar(0.95 + (i % 3) * 0.2);
    group.add(bRoot);

    butterflies.push({
      root: bRoot,
      leftW,
      rightW,
      radius: 1.38 + (i % 3) * 0.32,
      phase: (i / 6) * Math.PI * 2,
      speed: 0.65 + (i % 3) * 0.16,
      baseY: 0.05 + (i % 4) * 0.42,
    });
  }

  // Soft golden-green firefly sparkles
  const moteGeo = trackGeo(new THREE.SphereGeometry(0.035, 6, 6));
  const moteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x86efac }));
  const motes: Array<{ mesh: THREE.Mesh; phase: number; radius: number; y: number }> = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(moteGeo, moteMat);
    group.add(m);
    motes.push({
      mesh: m,
      phase: i * 0.72,
      radius: 1.2 + (i % 4) * 0.28,
      y: -0.35 + (i % 5) * 0.42,
    });
  }

  return {
    group,
    style,
    update(t) {
      group.position.y = 0.85;
      for (const b of butterflies) {
        const a = t * b.speed + b.phase;
        const x = Math.cos(a) * b.radius;
        const z = Math.sin(a) * b.radius;
        const y = b.baseY + Math.sin(t * 2.4 + b.phase * 2) * 0.28;
        b.root.position.set(x, y, z);
        // Orient butterfly tangent along its flight orbit
        b.root.rotation.y = -a;
        b.root.rotation.z = Math.sin(t * 2.4 + b.phase) * 0.18;

        // Rapid delicate butterfly wing flutter!
        const flap = Math.sin(t * 15.5 + b.phase * 3) * 0.72 + 0.15;
        b.leftW.rotation.y = flap;
        b.rightW.rotation.y = -flap;
      }
      for (const m of motes) {
        const a = -t * 0.4 + m.phase;
        m.mesh.position.set(Math.cos(a) * m.radius, m.y + Math.sin(t * 2.2 + m.phase) * 0.2, Math.sin(a) * m.radius);
        m.mesh.scale.setScalar(0.5 + Math.abs(Math.sin(t * 3 + m.phase)) * 0.75);
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// 5. OBSIDIAN RUNE GREATSWORD (Massive Back Greatsword + Swinging Pommel Chain)
// ============================================================================

function createGreatswordRuneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Matte obsidian blade body
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 256, 512);

  // Gleaming beveled metallic silver outer edge along left side
  const edgeGrad = ctx.createLinearGradient(0, 0, 62, 0);
  edgeGrad.addColorStop(0, '#f1f5f9');
  edgeGrad.addColorStop(0.45, '#94a3b8');
  edgeGrad.addColorStop(0.85, '#334155');
  edgeGrad.addColorStop(1, '#090b10');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 62, 512);

  // Glowing ice-blue & silver arcane rune inscriptions down the obsidian fuller
  ctx.save();
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Upper serpentine rune glyph
  ctx.beginPath();
  ctx.moveTo(148, 86);
  ctx.bezierCurveTo(110, 118, 192, 148, 138, 196);
  ctx.bezierCurveTo(106, 224, 178, 256, 140, 294);
  ctx.stroke();

  // Orbiting arcane ring + star dot
  ctx.beginPath();
  ctx.arc(154, 142, 20, 0, Math.PI * 1.65);
  ctx.stroke();

  // Lower bright icy-white & sky-blue twin-scroll rune near blade tip
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(116, 362);
  ctx.bezierCurveTo(156, 344, 184, 386, 136, 408);
  ctx.bezierCurveTo(96, 424, 138, 466, 176, 444);
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(138, 308, 7, 0, Math.PI * 2);
  ctx.arc(124, 468, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildObsidianGreatsword(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_Back_ObsidianGreatsword';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const runeTex = createGreatswordRuneTexture();
  texs.push(runeTex);

  const obsidianMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x101319,
      roughness: 0.24,
      metalness: 0.78,
      clearcoat: 0.85,
    }),
  );
  const bladeFaceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: runeTex,
      emissiveMap: runeTex,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.75,
      clearcoat: 0.9,
    }),
  );
  const silverEdgeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.7,
    }),
  );
  const glintMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.95,
    }),
  );
  const runeGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // leftPivot holds the entire massive diagonal greatsword across the back
  const leftPivot = new THREE.Group();
  leftPivot.position.set(0.08, 0.18, -0.14);
  leftPivot.rotation.z = -0.68; // Hilt upper-right, giant curved rune blade lower-left!
  leftPivot.rotation.x = 0.05;
  group.add(leftPivot);

  // 1) Broad curved obsidian greatsword blade extending down-left
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.22, 0.55);
  bladeShape.lineTo(0.26, 0.55);
  bladeShape.quadraticCurveTo(0.38, -0.68, 0.34, -1.78);
  bladeShape.lineTo(0.54, -2.36); // Sweeping razor-hooked broad tip
  bladeShape.quadraticCurveTo(-0.08, -2.44, -0.34, -2.18);
  bladeShape.quadraticCurveTo(-0.24, -1.02, -0.22, 0.55);
  bladeShape.closePath();

  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.032,
      bevelSegments: 2,
    }),
  );
  bladeGeo.translate(0, 0, -0.055);
  const bladeMesh = new THREE.Mesh(bladeGeo, bladeFaceMat);
  bladeMesh.castShadow = true;
  leftPivot.add(bladeMesh);

  // Gleaming metallic-silver beveled outer cutting edge rim along the curved blade tip
  const edgeRimShape = new THREE.Shape();
  edgeRimShape.moveTo(0.24, -1.32);
  edgeRimShape.lineTo(0.36, -1.78);
  edgeRimShape.lineTo(0.57, -2.39);
  edgeRimShape.quadraticCurveTo(-0.08, -2.48, -0.36, -2.20);
  edgeRimShape.lineTo(-0.20, -2.06);
  edgeRimShape.quadraticCurveTo(0.02, -2.26, 0.36, -2.18);
  edgeRimShape.lineTo(0.24, -1.72);
  edgeRimShape.closePath();
  const edgeRimGeo = trackGeo(
    new THREE.ExtrudeGeometry(edgeRimShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 1,
    }),
  );
  edgeRimGeo.translate(0, 0, -0.065);
  leftPivot.add(new THREE.Mesh(edgeRimGeo, silverEdgeMat));

  // Glowing ice-blue arcane rune accent crystals embedded cleanly on both faces of the lower blade
  const runeDotGeo = trackGeo(new THREE.OctahedronGeometry(0.065, 0));
  for (const [rx, ry, sy] of [[0.02, -1.36, 1.9], [-0.04, -1.68, 1.3], [0.06, -1.96, 1.4]]) {
    for (const fz of [0.095, -0.095]) {
      const rGlow = new THREE.Mesh(runeDotGeo, runeGlowMat);
      rGlow.position.set(rx, ry, fz);
      rGlow.scale.set(0.6, sy, 0.3);
      leftPivot.add(rGlow);
    }
  }

  // 2) Flared gothic diamond crossguard collar above shoulder
  const guard = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 0)), obsidianMat);
  guard.scale.set(1.28, 0.72, 0.62);
  guard.position.set(0, 0.66, 0);
  guard.castShadow = true;
  leftPivot.add(guard);

  const guardTrim = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), silverEdgeMat);
  guardTrim.scale.set(1.05, 0.58, 0.74);
  guardTrim.position.set(0, 0.66, 0);
  leftPivot.add(guardTrim);

  // 3) Long ribbed dark-metal two-handed greatsword hilt rising high above right shoulder
  const hiltCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.105, 1.18, 12)), obsidianMat);
  hiltCore.position.set(0, 1.32, 0);
  hiltCore.castShadow = true;
  leftPivot.add(hiltCore);

  const ringGeo = trackGeo(new THREE.TorusGeometry(0.11, 0.026, 8, 16));
  ringGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(ringGeo, i % 2 === 0 ? obsidianMat : silverEdgeMat);
    r.position.set(0, 0.88 + i * 0.175, 0);
    leftPivot.add(r);
  }

  // 4) Oversized faceted obsidian diamond pommel + crisp 4-point glowing star glint
  const pommel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.31, 0)), obsidianMat);
  pommel.scale.set(0.92, 1.38, 0.58);
  pommel.position.set(0, 2.08, 0);
  pommel.castShadow = true;
  leftPivot.add(pommel);

  const pommelCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.34, 4)), obsidianMat);
  pommelCap.position.set(0, 2.54, 0);
  leftPivot.add(pommelCap);

  const starGeo = trackGeo(new THREE.ExtrudeGeometry(createStarShape(0.13, 0.022, 4), { depth: 0.014, bevelEnabled: false }));
  for (const fz of [0.16, -0.17]) {
    const glint = new THREE.Mesh(starGeo, glintMat);
    glint.position.set(0, 2.08, fz);
    leftPivot.add(glint);
  }

  // 5) rightPivot = Dangling Metallic Chain + Black Diamond Charm suspended directly beneath the high pommel!
  const rightPivot = new THREE.Group();
  // Positioned at the pommel tip in world-aligned back coordinates so gravity pulls it straight down
  rightPivot.position.set(1.42, 1.72, -0.12);
  group.add(rightPivot);

  const linkGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.018, 7, 14));
  for (let i = 0; i < 5; i++) {
    const link = new THREE.Mesh(linkGeo, i % 2 === 0 ? obsidianMat : silverEdgeMat);
    link.position.set(0, -0.08 - i * 0.125, 0);
    link.rotation.y = (i % 2) * (Math.PI / 2);
    rightPivot.add(link);
  }

  // Faceted hanging black obsidian diamond charm + star glint at bottom of chain
  const charm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), obsidianMat);
  charm.scale.set(0.68, 1.55, 0.48);
  charm.position.set(0, -0.86, 0);
  charm.castShadow = true;
  rightPivot.add(charm);

  const charmGlint = new THREE.Mesh(starGeo, glintMat);
  charmGlint.scale.setScalar(0.55);
  charmGlint.position.set(0, -0.84, 0.08);
  rightPivot.add(charmGlint);

  return {
    group,
    leftPivot,
    rightPivot,
    style: 'obsidianGreatsword',
    geos,
    mats,
    texs,
  };
}

// ============================================================================
// 6. PHANTOM WRAITH SPIRIT STAND (Towering Blazing-White Spectral Demon + Clawed Arms)
// ============================================================================

export function buildPhantomSpirit(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_Back_PhantomSpirit';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Materials: ethereal smoky dark-grey core, luminous white spectral body, blazing white glow face features
  const smokeCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x475569,
      emissiveIntensity: 0.45,
      roughness: 0.72,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const ghostWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.95,
      roughness: 0.32,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const spiritFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const mistSheenMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const faceGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    }),
  );

  // Towering Phantom Demon Body rooted directly behind & soaring above the avatar
  const spiritBody = new THREE.Group();
  spiritBody.position.set(0, 0.35, -0.68);
  group.add(spiritBody);

  // 1) Ethereal tapering spectral torso rising in smoke tendrils
  const torsoMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.92, 0.32, 2.25, 12)),
    ghostWhiteMat,
  );
  torsoMesh.position.set(0, 0.92, -0.18);
  torsoMesh.scale.set(1.18, 1, 0.72);
  spiritBody.add(torsoMesh);

  // Inner shadowy torso rib-core for dramatic silver-smoke depth
  const darkTorsoCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.68, 0.24, 1.95, 10)),
    smokeCoreMat,
  );
  darkTorsoCore.position.set(0, 0.98, -0.02);
  darkTorsoCore.scale.set(1.06, 1, 0.65);
  spiritBody.add(darkTorsoCore);

  // Swirling spectral smoke ribs & lower mist wisps curling around the character's back
  const tendrilGeo = trackGeo(createFlameTongueGeometry(0.28, 1.38));
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const tMesh = new THREE.Mesh(tendrilGeo, i % 2 === 0 ? spiritFlameMat : mistSheenMat);
    tMesh.position.set(
      Math.cos(angle) * 0.72,
      0.25 + (i % 3) * 0.42,
      -0.16 + Math.sin(angle) * 0.38,
    );
    tMesh.rotation.z = -Math.cos(angle) * 0.45;
    tMesh.rotation.y = angle;
    tMesh.scale.set(0.95, 0.85 + (i % 3) * 0.32, 0.85);
    spiritBody.add(tMesh);
  }

  // 2) Shadowy Spectral Demon Head towering menacingly above the player's head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.38, 0.08);
  headGroup.rotation.x = 0.16; // Looking ominously down over the character!
  spiritBody.add(headGroup);

  const cranium = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.72, 14, 12)), smokeCoreMat);
  cranium.scale.set(1.06, 1.08, 0.92);
  headGroup.add(cranium);

  // Glowing white outer aura halo hugging the phantom skull
  const skullAura = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.82, 12, 10)), mistSheenMat);
  skullAura.scale.set(1.12, 1.14, 0.88);
  skullAura.position.z = -0.12;
  headGroup.add(skullAura);

  // Razor-angled glowing white demon eyes
  const eyeShape = new THREE.Shape();
  eyeShape.moveTo(0, -0.02);
  eyeShape.lineTo(0.32, 0.16);
  eyeShape.lineTo(0.24, -0.10);
  eyeShape.lineTo(0.02, -0.14);
  eyeShape.closePath();
  const eyeGeo = trackGeo(new THREE.ShapeGeometry(eyeShape));

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, faceGlowMat);
    eye.scale.x = side;
    eye.position.set(side * 0.12, 0.10, 0.67);
    eye.rotation.y = side * 0.16;
    headGroup.add(eye);
  }

  // Wide jagged toothy glowing-white demon grin
  const grinShape = new THREE.Shape();
  grinShape.moveTo(-0.46, 0.02);
  // Upper sawtooth edge curving into sinister smile
  grinShape.lineTo(-0.34, -0.08);
  grinShape.lineTo(-0.26, -0.01);
  grinShape.lineTo(-0.16, -0.13);
  grinShape.lineTo(-0.08, -0.04);
  grinShape.lineTo(0.0, -0.15);
  grinShape.lineTo(0.08, -0.04);
  grinShape.lineTo(0.16, -0.13);
  grinShape.lineTo(0.26, -0.01);
  grinShape.lineTo(0.34, -0.08);
  grinShape.lineTo(0.46, 0.02);
  // Lower jagged jaw edge
  grinShape.lineTo(0.32, -0.24);
  grinShape.lineTo(0.22, -0.14);
  grinShape.lineTo(0.12, -0.30);
  grinShape.lineTo(0.0, -0.18);
  grinShape.lineTo(-0.12, -0.30);
  grinShape.lineTo(-0.22, -0.14);
  grinShape.lineTo(-0.32, -0.24);
  grinShape.closePath();

  const grinMesh = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(grinShape)), faceGlowMat);
  grinMesh.position.set(0, -0.12, 0.66);
  headGroup.add(grinMesh);

  // Wild blazing white spiky flame-mane erupting from the phantom demon's crown & cheeks
  const maneSpikeGeo = trackGeo(createFlameTongueGeometry(0.26, 1.42));
  const maneSpecs: Array<[number, number, number, number, number, number]> = [
    [0, 0.56, -0.12, 0, 1.35, 1.45],
    [-0.28, 0.54, -0.10, 0.28, 1.15, 1.38],
    [0.28, 0.54, -0.10, -0.28, 1.15, 1.38],
    [-0.56, 0.42, -0.08, 0.62, 1.08, 1.28],
    [0.56, 0.42, -0.08, -0.62, 1.08, 1.28],
    [-0.72, 0.16, -0.12, 0.96, 1.0, 1.15],
    [0.72, 0.16, -0.12, -0.96, 1.0, 1.15],
    [-0.64, -0.18, -0.14, 1.28, 0.92, 1.05],
    [0.64, -0.18, -0.14, -1.28, 0.92, 1.05],
    [-0.16, 0.64, -0.26, 0.14, 1.22, 1.55],
    [0.16, 0.64, -0.26, -0.14, 1.22, 1.55],
  ];
  for (let i = 0; i < maneSpecs.length; i++) {
    const [mx, my, mz, rz, sx, sy] = maneSpecs[i];
    const sp = new THREE.Mesh(maneSpikeGeo, i % 3 === 0 ? ghostWhiteMat : spiritFlameMat);
    sp.position.set(mx, my, mz);
    sp.rotation.z = rz;
    sp.rotation.x = -0.18;
    sp.scale.set(sx, sy, sx);
    headGroup.add(sp);
  }

  // 3) Massive Clawed Spectral Ghost Arms (leftPivot & rightPivot) sweeping menacingly around the character's sides!
  const buildPhantomArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.82, 1.72, -0.64);
    group.add(pivot);

    // Sweeping smoky upper arm + forearm curve reaching outward & forward
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.85, -0.12, 0.12),
      new THREE.Vector3(side * 1.48, -0.58, 0.48),
      new THREE.Vector3(side * 1.64, -0.82, 0.92),
    ]);
    const armTube = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(armCurve, 18, 0.24, 9, false)),
      ghostWhiteMat,
    );
    pivot.add(armTube);

    // Inner smoky shadow core along the arm
    const armCore = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(armCurve, 14, 0.14, 7, false)),
      smokeCoreMat,
    );
    pivot.add(armCore);

    // Flame wisps streaming back off the spectral elbows & shoulders
    for (let i = 0; i < 4; i++) {
      const pt = armCurve.getPoint(0.2 + i * 0.2);
      const wisp = new THREE.Mesh(tendrilGeo, spiritFlameMat);
      wisp.position.copy(pt);
      wisp.rotation.z = -side * (0.65 + i * 0.18);
      wisp.rotation.x = -0.35;
      wisp.scale.set(0.75, 0.88, 0.75);
      pivot.add(wisp);
    }

    // Giant Spectral Clawed Hand at end of arm reaching forward menacingly
    const handGroup = new THREE.Group();
    handGroup.position.set(side * 1.66, -0.84, 0.96);
    handGroup.rotation.set(0.22, -side * 0.48, side * 0.18);
    pivot.add(handGroup);

    const palm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), ghostWhiteMat);
    palm.scale.set(1.05, 0.82, 1.25);
    handGroup.add(palm);

    // 4 Long Splayed Curved Spectral Razor Claws
    const clawAngles = [-0.55, -0.18, 0.2, 0.58];
    const clawLengths = [0.68, 0.84, 0.78, 0.62];
    for (let c = 0; c < 4; c++) {
      const a = clawAngles[c];
      const len = clawLengths[c];
      const clawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.sin(a) * 0.14, 0.02, 0.16),
        new THREE.Vector3(Math.sin(a) * (0.28 + len * 0.22), 0.14 - Math.abs(a) * 0.12, 0.18 + len * 0.56),
        new THREE.Vector3(Math.sin(a) * (0.18 + len * 0.16) - side * 0.12, -0.18, 0.24 + len * 0.94),
      ]);
      const clawMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(clawCurve, 10, 0.048, 6, false)),
        c % 2 === 0 ? faceGlowMat : ghostWhiteMat,
      );
      handGroup.add(clawMesh);

      // Sharp claw tip cone
      const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.24, 5)), faceGlowMat);
      const endPt = clawCurve.getPoint(1);
      tip.position.copy(endPt);
      tip.rotation.x = Math.PI * 0.72;
      tip.rotation.z = side * 0.22;
      handGroup.add(tip);
    }

    return pivot;
  };

  const leftPivot = buildPhantomArm(-1);
  const rightPivot = buildPhantomArm(1);

  return {
    group,
    leftPivot,
    rightPivot,
    spinGroup: spiritBody,
    style: 'phantomSpirit',
    geos,
    mats,
    texs,
  };
}

// ============================================================================
// 8. ADMIN PSYCHO DOCTOR: GIANT GLOWING BLUE SYRINGE BACK ACCESSORY
// ============================================================================

export function buildGiantSyringeBack(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_GiantBlueSyringe_Back';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Procedural crisp white measurement graduation texture wrapped around the glass barrel
  const tickCanvas = document.createElement('canvas');
  tickCanvas.width = 256;
  tickCanvas.height = 512;
  const tctx = tickCanvas.getContext('2d');
  if (tctx) {
    tctx.clearRect(0, 0, 256, 512);
    tctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
    tctx.fillRect(0, 0, 256, 512);
    tctx.fillStyle = '#ffffff';
    for (let i = 0; i < 16; i++) {
      const y = 44 + i * 26;
      const major = i % 3 === 0;
      tctx.fillRect(16, y, major ? 62 : 34, major ? 6 : 3);
      tctx.fillRect(144, y, major ? 62 : 34, major ? 6 : 3);
    }
    tctx.font = 'bold 26px system-ui, sans-serif';
    tctx.fillText('50mL', 84, 72);
    tctx.fillText('30mL', 84, 228);
    tctx.fillText('10mL', 84, 384);
  }
  const tickTex = new THREE.CanvasTexture(tickCanvas);
  tickTex.colorSpace = THREE.SRGBColorSpace;
  texs.push(tickTex);

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      map: tickTex,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.56,
    }),
  );
  const serumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.1,
    }),
  );
  const bubbleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 0.9,
    }),
  );
  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.62,
      metalness: 0.16,
    }),
  );

  // Strapped diagonally across the back (plunger over right shoulder, gleaming needle tip down-left)
  const leftPivot = new THREE.Group();
  leftPivot.position.set(0.05, 0.2, -0.22);
  leftPivot.rotation.set(0.08, 0, -0.68);
  group.add(leftPivot);

  const rightPivot = new THREE.Group();
  group.add(rightPivot);

  // Main giant clear syringe barrel
  const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 2.05, 24)), glassMat);
  barrel.castShadow = true;
  leftPivot.add(barrel);

  // Glowing electric-blue serum core (spinGroup pulses subtly!)
  const spinGroup = new THREE.Group();
  leftPivot.add(spinGroup);

  const serum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.305, 0.305, 1.56, 22)), serumMat);
  serum.position.y = -0.14;
  spinGroup.add(serum);

  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.065, 8, 8));
  for (const [bx, by, bz, bs] of [
    [0.12, -0.42, 0.11, 1.15],
    [-0.14, 0.05, -0.09, 0.85],
    [0.09, 0.36, -0.1, 0.75],
    [-0.08, -0.68, 0.08, 0.7],
  ] as Array<[number, number, number, number]>) {
    const bub = new THREE.Mesh(bubbleGeo, bubbleMat);
    bub.position.set(bx, by, bz);
    bub.scale.setScalar(bs);
    spinGroup.add(bub);
  }

  // Rubber plunger piston stopper
  const stopper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 20)), rubberMat);
  stopper.position.y = 0.72;
  leftPivot.add(stopper);

  // Top chrome finger flange + plunger rod + wide thumb pad
  const flange = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.11, 0.52)), chromeMat);
  flange.position.y = 1.06;
  leftPivot.add(flange);

  const plungerRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.88, 14)), chromeMat);
  plungerRod.position.y = 1.5;
  leftPivot.add(plungerRod);

  const thumbPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20)), chromeMat);
  thumbPad.position.y = 1.96;
  leftPivot.add(thumbPad);

  // Bottom chrome Luer collar + tapered nozzle + razor needle + glowing cyan drop
  const frontCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.11, 22)), chromeMat);
  frontCollar.position.y = -1.04;
  leftPivot.add(frontCollar);

  const luerCone = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.1, 0.36, 16)), rubberMat);
  luerCone.position.y = -1.26;
  leftPivot.add(luerCone);

  const needle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.015, 1.38, 12)), chromeMat);
  needle.position.y = -2.1;
  leftPivot.add(needle);

  const droplet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 10, 8)), serumMat);
  droplet.position.y = -2.8;
  droplet.scale.set(0.85, 1.4, 0.85);
  leftPivot.add(droplet);

  return {
    group,
    leftPivot,
    rightPivot,
    spinGroup,
    style: 'giantSyringe',
    geos,
    mats,
    texs,
  };
}

// ============================================================================
// 8. CRIMSON ARCANE GREATSWORD (Massive Molten-Cracked Obsidian Greatsword)
// ============================================================================

function createCrimsonSwordTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#09070c';
  ctx.fillRect(0, 0, 256, 512);

  // Dark brushed iron beveled edges
  const leftEdge = ctx.createLinearGradient(0, 0, 44, 0);
  leftEdge.addColorStop(0, '#52525b');
  leftEdge.addColorStop(1, '#09070c');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 44, 512);

  const rightEdge = ctx.createLinearGradient(212, 0, 256, 0);
  rightEdge.addColorStop(0, '#09070c');
  rightEdge.addColorStop(1, '#52525b');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(212, 0, 44, 512);

  // Glowing molten crimson arcane fissures running down the obsidian blade!
  const drawCrack = (pts: Array<[number, number]>, w = 5) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.lineWidth = w * 2.8;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.strokeStyle = '#ff2a3c';
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.strokeStyle = '#ffe4e6';
    ctx.lineWidth = w * 0.4;
    ctx.stroke();
    ctx.restore();
  };

  drawCrack([[128, 18], [116, 110], [142, 200], [120, 310], [136, 420], [128, 496]], 6);
  drawCrack([[116, 110], [56, 148], [26, 134]], 3.2);
  drawCrack([[142, 200], [198, 236], [232, 224]], 3.2);
  drawCrack([[120, 310], [52, 356], [24, 348]], 3.2);
  drawCrack([[136, 420], [206, 446]], 3.0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildCrimsonArcaneSword(): ExtraWingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_Back_CrimsonArcaneSword';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const bladeTex = createCrimsonSwordTexture();
  texs.push(bladeTex);

  const bladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bladeTex,
      emissiveMap: bladeTex,
      emissive: 0xff2a3c,
      emissiveIntensity: 0.9,
      metalness: 0.78,
      roughness: 0.28,
    }),
  );
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16131a, metalness: 0.88, roughness: 0.28 }),
  );
  const crimsonGemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff2a3c,
      emissive: 0xdc2626,
      emissiveIntensity: 1.9,
      roughness: 0.14,
      metalness: 0.2,
    }),
  );

  const leftPivot = new THREE.Group();
  leftPivot.position.set(0.08, 0.16, -0.18);
  leftPivot.rotation.z = -0.6;
  group.add(leftPivot);

  const rightPivot = new THREE.Group();
  group.add(rightPivot);

  // Broad gothic jagged greatsword blade extending diagonally down back
  const bladeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 3.1, 0.085)), bladeMat);
  bladeBody.position.y = -0.68;
  leftPivot.add(bladeBody);

  // Glowing molten crimson razor outer edges along blade
  for (const s of [-1, 1]) {
    const edgeStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 3.05, 0.04)), crimsonGemMat);
    edgeStrip.position.set(s * 0.23, -0.68, 0);
    leftPivot.add(edgeStrip);
  }

  // Tapered diamond blade tip
  const tipGeo = trackGeo(new THREE.ConeGeometry(0.28, 0.86, 4));
  tipGeo.rotateY(Math.PI / 4);
  tipGeo.rotateZ(Math.PI);
  const bladeTip = new THREE.Mesh(tipGeo, bladeMat);
  bladeTip.position.y = -2.62;
  bladeTip.scale.set(1.1, 1, 0.25);
  leftPivot.add(bladeTip);

  // Horned Demon Crossguard w/ glowing central crimson diamond gem
  const guardCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.22, 0.22)), darkIronMat);
  guardCore.position.y = 0.88;
  leftPivot.add(guardCore);

  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.42, 5)), darkIronMat);
    horn.position.set(s * 0.66, 0.96, 0);
    horn.rotation.z = -s * 1.1;
    leftPivot.add(horn);
  }

  const centerGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), crimsonGemMat);
  centerGem.position.set(0, 0.88, 0.08);
  centerGem.scale.set(0.85, 1.35, 0.7);
  leftPivot.add(centerGem);

  // Wrapped hilt grip + crimson diamond pommel visible above shoulder!
  const grip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.88, 12)), darkIronMat);
  grip.position.y = 1.4;
  leftPivot.add(grip);

  const pommel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), crimsonGemMat);
  pommel.position.y = 1.94;
  pommel.scale.set(0.9, 1.35, 0.9);
  leftPivot.add(pommel);

  const spinGroup = new THREE.Group();
  spinGroup.position.set(0, 0.88, 0);
  leftPivot.add(spinGroup);

  return {
    group,
    leftPivot,
    rightPivot,
    spinGroup,
    style: 'crimsonArcaneSword',
    geos,
    mats,
    texs,
  };
}



