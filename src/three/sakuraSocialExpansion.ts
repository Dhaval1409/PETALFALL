import * as THREE from 'three';
import type { SakuraBuildContext } from './sakuraTextures';
import type { SakuraBenchSeat, SakuraBenchSpot, SakuraPhotoSpot } from './sakuraWorld';

export const FIRE_CAMP_POS = { x: 382, z: 48 } as const;
export const MEADOW_CENTER = { x: 585, z: -90 } as const;
export const MEADOW_SWING_POS = { x: 585, z: -90 } as const;

// Swing faces west-northwest across the open endless green grass & rolling hills toward Mt. Fuji
const SWING_FACING_YAW = -Math.PI * 0.42;
const SWING_BEAM_Y = 3.98;
const SWING_ROPE_LEN = 3.26; // Seat rests at y = 0.72m above ground
const SWING_SEAT_OFFSETS = [-0.98, 0.98] as const;

export interface SwingSeatWorldPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitchX: number;
  angleRad: number;
  angVel: number;
}

export interface SakuraSocialExpansionHandle {
  group: THREE.Group;
  benches: SakuraBenchSpot[];
  photoSpots: SakuraPhotoSpot[];
  getSwingSeatPose: (seatIndex: number) => SwingSeatWorldPose;
  driveSwingInput: (seatIndex: number, pumpInput: number, dt: number) => void;
  kickSwing: (seatIndex: number) => void;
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
// PROCEDURAL CANVAS TEXTURES (Organic Meadow, Hearth Soil, Carved Wood, Glow)
// ============================================================================
function createLushMeadowGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;

  g.fillStyle = '#3d7d38';
  g.fillRect(0, 0, 512, 512);

  let seed = 4219;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 72; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 34 + rnd() * 88;
    const grad = g.createRadialGradient(x, y, 4, x, y, r);
    const warm = rnd() > 0.44;
    grad.addColorStop(0, warm ? 'rgba(124, 188, 78, 0.28)' : 'rgba(38, 98, 48, 0.28)');
    grad.addColorStop(1, 'rgba(61, 125, 56, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = 0; i < 5600; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const h = 4 + rnd() * 9;
    const pick = rnd();
    g.fillStyle =
      pick < 0.35
        ? 'rgba(154, 212, 98, 0.26)'
        : pick < 0.72
          ? 'rgba(32, 84, 38, 0.28)'
          : 'rgba(186, 228, 122, 0.18)';
    g.fillRect(x, y, 1.4, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

function createCampClearingTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;

  const grad = g.createRadialGradient(256, 256, 18, 256, 256, 254);
  grad.addColorStop(0, '#5a3f2c');
  grad.addColorStop(0.32, '#6b513b');
  grad.addColorStop(0.72, '#4d4132');
  grad.addColorStop(1, '#39432d');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  let seed = 9173;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2800; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const s = 1 + rnd() * 3.6;
    g.fillStyle = rnd() > 0.5 ? 'rgba(218, 188, 150, 0.14)' : 'rgba(28, 18, 12, 0.22)';
    g.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

function createWoodSignTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d')!;

  const grad = g.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#462b19');
  grad.addColorStop(0.5, '#3b2415');
  grad.addColorStop(1, '#2d1a0e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 192);

  // Organic wood grain lines
  g.strokeStyle = 'rgba(18, 9, 4, 0.35)';
  g.lineWidth = 2;
  for (let y = 14; y < 192; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(160, y + ((y % 32) - 16) * 0.25, 340, y - ((y % 32) - 16) * 0.2, 512, y);
    g.stroke();
  }

  g.strokeStyle = accent;
  g.lineWidth = 5;
  g.strokeRect(14, 14, 484, 164);

  g.fillStyle = '#fff7ed';
  g.font = 'bold 40px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(title, 256, 74);

  g.fillStyle = accent;
  g.font = 'bold 22px sans-serif';
  g.fillText(subtitle, 256, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftGlowSpriteTex(innerHex: string, outerRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.42, outerRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// SCULPTURAL NON-BOXY 3D GEOMETRY BUILDERS (Silhouettes, Curves & Bevels!)
// ============================================================================

/** Organic noise-displaced natural boulder / river rock (flattened base so it embeds cleanly). */
function createSculptedBoulderGeo(
  radius: number,
  detail: number,
  seed: number,
  flattenY = 0.72,
): THREE.BufferGeometry {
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
    // Multi-frequency organic rock facets & ridges
    const n1 = Math.sin(nx * 3.1 + seed) * Math.cos(ny * 2.7 - seed * 0.6) * Math.sin(nz * 3.4 + seed * 1.2);
    const n2 = Math.cos((nx - nz) * 5.2 + seed * 1.9) * Math.sin((ny + nx) * 4.6);
    const scale = 1 + n1 * 0.24 + n2 * 0.09;
    let oy = y * scale * flattenY;
    if (oy < -radius * flattenY * 0.45) {
      oy = -radius * flattenY * 0.45 + (oy + radius * flattenY * 0.45) * 0.22;
    }
    pos.setXYZ(i, x * scale, oy, z * scale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Organic billowing multi-lobed foliage cloud (never a flat sphere or plain cone). */
function createOrganicFoliageClusterGeo(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const lobe1 = Math.sin(x * 3.6 + seed) * Math.cos(z * 3.4 - seed) * 0.19;
    const lobe2 = Math.sin((x + y) * 5.8 + seed * 1.7) * Math.cos((z - y) * 5.2) * 0.1;
    // Gently broaden lower crown skirt & fluff the top
    const skirt = y < 0 ? 1.0 + Math.abs(y) * 0.12 : 1.0;
    const s = (1 + lobe1 + lobe2) * skirt;
    const oy = y < -0.25 ? y * 0.78 * ry * s : y * ry * s;
    pos.setXYZ(i, x * rx * s, oy, z * rz * s);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted scalloped drooping conifer bough tier (for multi-tier alpine pines & cedars). */
function createPineBoughTierGeo(
  radius: number,
  height: number,
  lobes: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 20, 5, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.02) {
      const ang = Math.atan2(z, x);
      const tDown = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1);
      // Radial scalloped bough tips + organic droop & slight flare
      const scallop = 1 + Math.sin(ang * lobes + seed) * 0.22 * tDown + Math.cos(ang * (lobes * 2 - 1) - seed) * 0.08 * tDown;
      const flare = 1 + Math.pow(tDown, 1.8) * 0.14;
      const droopY = -Math.pow(tDown, 2.1) * (0.28 + Math.max(0, Math.sin(ang * lobes + seed)) * 0.24);
      pos.setXYZ(i, x * scallop * flare, y + droopY, z * scallop * flare);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Gnarled tapered organic tree trunk with flared buttress roots & natural gentle S-bow. */
function createGnarledTrunkGeo(
  height: number,
  baseR: number,
  topR: number,
  bendX: number,
  bendZ: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, baseR, height, 14, 12);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    const ang = Math.atan2(z, x);
    // Flared buttress roots near ground
    const rootFlare = Math.pow(Math.max(0, 1 - t * 3.6), 2.2) * (0.36 + 0.28 * Math.sin(ang * 5 + seed));
    // Subtle organic bark ridges
    const barkFlute = 1 + rootFlare + Math.sin(ang * 6 + t * 5 + seed) * 0.055;
    // Gentle organic S-curve bow
    const curveX = Math.sin(t * Math.PI * 0.85) * bendX + Math.sin(t * Math.PI * 2 + seed) * 0.08;
    const curveZ = Math.sin(t * Math.PI * 0.85) * bendZ + Math.cos(t * Math.PI * 1.7 - seed) * 0.08;
    pos.setXYZ(i, x * barkFlute + curveX, y, z * barkFlute + curveZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Rounded beveled plank geometry (replaces sharp-edged BoxGeometry for seats, signs & beams). */
function createBeveledPlankGeo(
  width: number,
  height: number,
  depth: number,
  cornerR = 0.06,
  bevel = 0.022,
): THREE.BufferGeometry {
  const hw = width * 0.5 - bevel;
  const hd = depth * 0.5 - bevel;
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
    depth: Math.max(0.01, height - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/** Hewn split-log bench cross-section extruded with natural rounded bark underside & beveled flat top. */
function createHewnLogSeatGeo(length: number, radius: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Bottom semi-circle (bark underside) + beveled flat hewn sitting top
  const segs = 12;
  const topY = radius * 0.56;
  const halfTopW = Math.sqrt(Math.max(0.01, radius * radius - topY * topY));
  shape.moveTo(-halfTopW, topY);
  shape.lineTo(halfTopW, topY);
  const startAng = Math.atan2(topY, halfTopW);
  const endAng = Math.PI - startAng;
  for (let i = 0; i <= segs; i++) {
    const a = startAng - (i / segs) * (Math.PI * 2 - (endAng - startAng));
    const wobble = 1 + Math.sin(a * 7) * 0.035;
    shape.lineTo(Math.cos(a) * radius * wobble, Math.sin(a) * radius * wobble);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    steps: 4,
  });
  geo.center();
  geo.rotateY(Math.PI / 2); // Align log length along local X
  return geo;
}

/** Plump quilted camp pillow cushion (pinched rounded silhouette — zero flat box!). */
function createPlumpCushionGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.5, 16, 12);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 2; // -1..1
    const y = pos.getY(i) * 2;
    const z = pos.getZ(i) * 2;
    // Soft superellipsoid squircle shaping for a comfy plump cushion
    const sx = Math.sign(x) * Math.pow(Math.abs(x), 0.72) * (w * 0.5);
    const sz = Math.sign(z) * Math.pow(Math.abs(z), 0.72) * (d * 0.5);
    // Subtle center tuft dimple on top
    const distCenter = Math.hypot(x, z);
    const tuft = y > 0 ? 1 - Math.exp(-distCenter * distCenter * 7.5) * 0.22 : 1;
    const sy = Math.sign(y) * Math.pow(Math.abs(y), 0.8) * (h * 0.5) * tuft;
    pos.setXYZ(i, sx, sy, sz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Curved multi-blade organic grass clump (5 arched tapered blades fanning outward — 1 draw call when instanced!). */
function createCurvedGrassClumpGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const bladeConfigs = [
    { angle: 0.0, lean: 0.28, height: 0.72, width: 0.075, offR: 0.02 },
    { angle: 1.25, lean: 0.34, height: 0.58, width: 0.065, offR: 0.05 },
    { angle: 2.52, lean: 0.26, height: 0.66, width: 0.07, offR: 0.04 },
    { angle: 3.84, lean: 0.36, height: 0.52, width: 0.06, offR: 0.06 },
    { angle: 5.08, lean: 0.3, height: 0.62, width: 0.068, offR: 0.03 },
  ];

  const SEGS = 4;
  let vBase = 0;

  for (const bc of bladeConfigs) {
    const dirX = Math.cos(bc.angle);
    const dirZ = Math.sin(bc.angle);
    const perpX = -dirZ;
    const perpZ = dirX;
    const bx = dirX * bc.offR;
    const bz = dirZ * bc.offR;

    for (let s = 0; s <= SEGS; s++) {
      const t = s / SEGS;
      const y = bc.height * (t - 0.14 * t * t * t);
      const arch = bc.lean * t * t;
      const halfW = bc.width * (1 - t * 0.92);
      const cx = bx + dirX * arch;
      const cz = bz + dirZ * arch;

      if (s === SEGS) {
        // Pointed blade tip
        positions.push(cx, y, cz);
        normals.push(dirX * 0.35, 0.9, dirZ * 0.35);
      } else {
        positions.push(cx - perpX * halfW, y, cz - perpZ * halfW);
        normals.push(-dirX * 0.25, 0.92, -dirZ * 0.25);
        positions.push(cx + perpX * halfW, y, cz + perpZ * halfW);
        normals.push(-dirX * 0.25, 0.92, -dirZ * 0.25);
      }
    }

    for (let s = 0; s < SEGS - 1; s++) {
      const a = vBase + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const tipIdx = vBase + SEGS * 2;
    const lastL = vBase + (SEGS - 1) * 2;
    indices.push(lastL, lastL + 1, tipIdx);

    vBase += SEGS * 2 + 1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted 5-petal cupped wildflower blossom (no boxy/ball primitives). */
function createWildflowerBlossomGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  // Center receptacle
  positions.push(0, 0.02, 0);
  let vIdx = 1;
  const petals = 5;
  for (let p = 0; p < petals; p++) {
    const a = (p / petals) * Math.PI * 2;
    const aL = a - 0.34;
    const aR = a + 0.34;
    const rMid = 0.095;
    const rTip = 0.165;
    positions.push(
      Math.cos(aL) * rMid, 0.045, Math.sin(aL) * rMid,
      Math.cos(aR) * rMid, 0.045, Math.sin(aR) * rMid,
      Math.cos(a) * rTip, 0.068, Math.sin(a) * rTip,
    );
    indices.push(0, vIdx, vIdx + 1, vIdx, vIdx + 2, vIdx + 1);
    vIdx += 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth winding curved ribbon path geometry (replaces flat rectangular PlaneGeometry paths). */
function createCurvedPathRibbonGeo(
  points: THREE.Vector3[],
  halfWidth: number,
  samples = 40,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const perpX = -tan.z;
    const perpZ = tan.x;
    // Slight organic width undulation along the natural footpath
    const w = halfWidth * (0.86 + Math.sin(t * Math.PI * 7) * 0.14);
    positions.push(pt.x - perpX * w, pt.y, pt.z - perpZ * w);
    positions.push(pt.x + perpX * w, pt.y, pt.z + perpZ * w);
    uvs.push(0, t * 8, 1, t * 8);
    if (i < samples) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Catenary sagging draped expedition tent canvas geometry (curved cloth silhouette — zero flat prism!). */
function createDrapedCanvasTentGeo(width: number, height: number, length: number): THREE.BufferGeometry {
  const segU = 12; // Along tent length
  const segV = 10; // Over arch from left ground -> ridge -> right ground
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU; // 0..1 back to front
    const z = (u - 0.5) * length;
    // Gentle catenary sag along the central ridge between front & back poles
    const ridgeSag = Math.sin(u * Math.PI) * 0.18;
    // Slight flared canopy overhang at the front entrance
    const overhangFlare = u > 0.8 ? (u - 0.8) * 0.45 : 0;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 (left stake) -> 0.5 (ridge) -> 1 (right stake)
      const side = (v - 0.5) * 2; // -1..+1
      const absS = Math.abs(side);

      // Curved concave cloth wall profile between ridge & ground pegs
      const wallCurve = Math.pow(absS, 0.88);
      const clothSag = Math.sin(absS * Math.PI) * (0.14 + Math.sin(u * Math.PI) * 0.08);

      const x = side * (width * 0.5 + overhangFlare * 0.35) * (0.04 + 0.96 * wallCurve);
      const y = Math.max(0, (1 - Math.pow(absS, 1.08)) * (height - ridgeSag) - clothSag);

      positions.push(x, y, z + overhangFlare * (1 - absS) * 0.35);
      uvs.push(v, u);
    }
  }

  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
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

/** Rolling 3D organic meadow hills encircling a flat playable clearing (breaks the flat horizon completely!). */
function createRollingMeadowHillsGeo(
  innerFlatRadius: number,
  outerRadius: number,
  westOpeningAngle: number,
): THREE.BufferGeometry {
  const rings = 22;
  const segs = 72;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ir = 0; ir <= rings; ir++) {
    const tr = ir / rings;
    const r = THREE.MathUtils.lerp(innerFlatRadius, outerRadius, tr);
    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      // Leave a natural low grassy saddle at the west footpath entrance (angle = Math.PI)
      const angDiff = Math.abs(Math.atan2(Math.sin(a - westOpeningAngle), Math.cos(a - westOpeningAngle)));
      const entranceFade = THREE.MathUtils.smoothstep(angDiff, 0.14, 0.58);

      // Gentle rolling Studio-Ghibli meadow hill waves rising smoothly from 0 at inner radius up to ~13m on outer ridge
      const radialEnvelope = Math.sin(tr * Math.PI * 0.88) * Math.pow(tr, 1.35);
      const ridgeWave =
        0.55 +
        0.28 * Math.sin(a * 3 + 0.6) +
        0.18 * Math.cos(a * 5 - tr * 2.4) +
        0.12 * Math.sin(a * 8 + tr * 3.8);
      const y = radialEnvelope * ridgeWave * 14.5 * entranceFade - (1 - radialEnvelope) * 0.01;

      positions.push(x, Math.max(0.02, y), z);
      uvs.push(x * 0.08, z * 0.08);
    }
  }

  const stride = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let is = 0; is < segs; is++) {
      const a = ir * stride + is;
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

/** Sculpted Japanese/camp overhanging curved gable roof (for archways & signposts). */
function createCurvedRoofTileGeo(width: number, depth: number, archHeight: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.quadraticCurveTo(-hw * 0.45, archHeight * 0.38, 0, archHeight);
  shape.quadraticCurveTo(hw * 0.45, archHeight * 0.38, hw, 0);
  shape.lineTo(hw - 0.08, -0.07);
  shape.quadraticCurveTo(hw * 0.42, archHeight * 0.28 - 0.06, 0, archHeight - 0.11);
  shape.quadraticCurveTo(-hw * 0.42, archHeight * 0.28 - 0.06, -hw + 0.08, -0.07);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function isInFireCampZone(x: number, z: number): boolean {
  return Math.hypot(x - FIRE_CAMP_POS.x, z - FIRE_CAMP_POS.z) <= 38;
}

export function isInSolitudeMeadowZone(x: number, z: number): boolean {
  return x >= 425 && Math.hypot(x - MEADOW_CENTER.x, z - MEADOW_CENTER.z) <= 165;
}

export function isNearMeadowSwing(x: number, z: number): boolean {
  return Math.hypot(x - MEADOW_SWING_POS.x, z - MEADOW_SWING_POS.z) <= 24;
}

export function buildSakuraSocialExpansion(
  ctx: SakuraBuildContext,
  maxAniso = 4,
): SakuraSocialExpansionHandle {
  const group = new THREE.Group();
  group.name = 'SakuraSocialExpansion';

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

  // Shared PBR materials with crisp roughness/metalness contrast
  const barkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c311f, roughness: 0.94, metalness: 0.02 }));
  const darkBarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.96, metalness: 0.02 }));
  const lightWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa27044, roughness: 0.78 }));
  const warmPlankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc28a53, roughness: 0.68 }));
  const cedarShingleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f2a22, roughness: 0.86 }));
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x252a33, roughness: 0.36, metalness: 0.78 }),
  );
  const copperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa8643a, roughness: 0.38, metalness: 0.72 }),
  );
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x737980, roughness: 0.94 }));
  const mossRockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c6a57, roughness: 0.92 }));
  const flagstoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x87837a, roughness: 0.9 }));
  const ropeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd0b482, roughness: 0.88 }));
  const pineDeepMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e4a2d, roughness: 0.88 }));
  const pineMidMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a5f39, roughness: 0.86 }));
  const willowDeepMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x387537, roughness: 0.86 }));
  const willowMidMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4f9443, roughness: 0.82 }));
  const willowSunMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x73b654, roughness: 0.78 }));
  const vineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c8a3d, roughness: 0.84 }));
  const cushionRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb63b33, roughness: 0.86 }));
  const cushionAmberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9842c, roughness: 0.86 }));
  const blanketTealMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c6e73, roughness: 0.88 }));
  const mugCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.32, metalness: 0.08 }));
  const tentCanvasMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3e7d2,
      emissive: 0xffa64d,
      emissiveIntensity: 0.14,
      roughness: 0.92,
      side: THREE.DoubleSide,
    }),
  );
  const tentTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f432b, roughness: 0.88, side: THREE.DoubleSide }));
  const lanternBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3cf,
      emissive: 0xffa83e,
      emissiveIntensity: 2.3,
      roughness: 0.3,
    }),
  );

  // Shared sculpted Japanese hanging lantern builder (Lathe hood + iron cage + warm glowing core)
  const hoodPoints = [
    new THREE.Vector2(0.0, 0.26),
    new THREE.Vector2(0.06, 0.22),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.26, -0.02),
  ];
  const lanternHoodGeo = trackGeo(new THREE.LatheGeometry(hoodPoints, 8));
  const lanternGlassGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 8));
  const lanternBaseGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.14, 8));
  lanternBaseGeo.rotateX(Math.PI);

  const createHangingLantern = (scale = 1): THREE.Group => {
    const lg = new THREE.Group();
    const hood = new THREE.Mesh(lanternHoodGeo, darkIronMat);
    hood.position.y = 0.16;
    const glass = new THREE.Mesh(lanternGlassGeo, lanternBulbMat);
    glass.position.y = 0;
    const base = new THREE.Mesh(lanternBaseGeo, darkIronMat);
    base.position.y = -0.22;
    lg.add(hood, glass, base);
    lg.scale.setScalar(scale);
    return lg;
  };

  // Shared sculpted multi-tier alpine pine/cedar builder (Zero single-cone trees!)
  const pineTierGeos = [
    trackGeo(createPineBoughTierGeo(2.85, 2.55, 7, 1.1)),
    trackGeo(createPineBoughTierGeo(2.35, 2.35, 7, 2.6)),
    trackGeo(createPineBoughTierGeo(1.78, 2.15, 6, 4.2)),
    trackGeo(createPineBoughTierGeo(1.15, 1.85, 5, 5.7)),
  ];
  const pineTrunkGeoA = trackGeo(createGnarledTrunkGeo(5.2, 0.42, 0.14, 0.18, -0.12, 1.4));
  const pineTrunkGeoB = trackGeo(createGnarledTrunkGeo(5.6, 0.44, 0.13, -0.16, 0.15, 3.9));

  const buildSculptedPineTree = (
    tx: number,
    tz: number,
    scale: number,
    rotY: number,
    seedIdx: number,
  ): THREE.Group => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0.02, tz);
    tg.rotation.y = rotY;
    tg.scale.setScalar(scale);

    const trunk = new THREE.Mesh(seedIdx % 2 === 0 ? pineTrunkGeoA : pineTrunkGeoB, darkBarkMat);
    trunk.castShadow = true;
    tg.add(trunk);

    const tierHeights = [2.75, 4.15, 5.4, 6.45];
    tierHeights.forEach((ty, idx) => {
      const m = new THREE.Mesh(pineTierGeos[idx], idx % 2 === 0 ? pineDeepMat : pineMidMat);
      m.position.y = ty;
      m.rotation.y = idx * 0.95 + seedIdx * 0.7;
      m.castShadow = true;
      tg.add(m);
    });
    return tg;
  };

  // Reusable sculpted boulder geometries (3 distinct organic profiles)
  const boulderGeos = [
    trackGeo(createSculptedBoulderGeo(1.0, 2, 1.3, 0.68)),
    trackGeo(createSculptedBoulderGeo(1.0, 2, 4.7, 0.62)),
    trackGeo(createSculptedBoulderGeo(1.0, 2, 8.2, 0.74)),
  ];
  const flagstoneGeo = trackGeo(createSculptedBoulderGeo(0.55, 2, 2.9, 0.18));

  // =========================================================================
  // 1. SAKURA FIRE CAMP — Cozy Sculpted Woodland Clearing + Campfire + Tents
  // =========================================================================
  const fx = FIRE_CAMP_POS.x;
  const fz = FIRE_CAMP_POS.z;

  // Winding curved woodland trail from Sakura Main Avenue East Exit (x=230, z=20) -> Fire Camp (x=382, z=48)
  const campTrailPts = [
    new THREE.Vector3(230, 0.04, 20),
    new THREE.Vector3(276, 0.04, 19.5),
    new THREE.Vector3(316, 0.04, 22),
    new THREE.Vector3(346, 0.04, 38),
    new THREE.Vector3(fx - 14, 0.04, fz),
  ];
  const campTrailCurve = new THREE.CatmullRomCurve3(campTrailPts);
  const trailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b6a56,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const campTrailGeo = trackGeo(createCurvedPathRibbonGeo(campTrailPts, 2.15, 44));
  const campTrailMesh = new THREE.Mesh(campTrailGeo, trailMat);
  campTrailMesh.receiveShadow = true;
  group.add(campTrailMesh);

  // Hand-placed sculpted river flagstones along the Fire Camp trail
  for (let i = 0; i < 24; i++) {
    const t = (i + 0.5) / 24;
    const pt = campTrailCurve.getPoint(t);
    const sideOff = ((i % 2 === 0 ? 1 : -1) * 0.55) + Math.sin(i * 2.1) * 0.25;
    const st = new THREE.Mesh(flagstoneGeo, flagstoneMat);
    st.position.set(pt.x, 0.055, pt.z + sideOff);
    st.rotation.y = i * 1.1;
    st.scale.set(0.95 + (i % 3) * 0.16, 1, 0.78 + (i % 2) * 0.22);
    st.receiveShadow = true;
    group.add(st);
  }

  // Sculpted curved wooden shepherd's-crook lantern posts guiding along the curved trail
  const crookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 1.4, 0),
    new THREE.Vector3(-0.04, 2.75, 0),
    new THREE.Vector3(0.28, 3.28, 0),
    new THREE.Vector3(0.62, 3.16, 0),
  ]);
  const crookPostGeo = trackGeo(new THREE.TubeGeometry(crookCurve, 18, 0.1, 8, false));

  for (let i = 0; i < 6; i++) {
    const t = (i + 0.65) / 6;
    const pt = campTrailCurve.getPoint(t);
    const side = i % 2 === 0 ? -1 : 1;
    const lx = pt.x;
    const lz = pt.z + side * 3.15;

    const lampPost = new THREE.Group();
    lampPost.position.set(lx, 0.02, lz);
    lampPost.rotation.y = side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const crook = new THREE.Mesh(crookPostGeo, barkMat);
    crook.castShadow = true;
    lampPost.add(crook);

    const lantern = createHangingLantern(0.92);
    lantern.position.set(0.62, 2.86, 0);
    lampPost.add(lantern);

    // Small mossy rock nestled at post base
    const baseRock = new THREE.Mesh(boulderGeos[i % 3], mossRockMat);
    baseRock.position.set(-0.15, 0.12, 0.14);
    baseRock.scale.setScalar(0.32);
    lampPost.add(baseRock);

    group.add(lampPost);
    ctx.CIRC.push({ x: lx, z: lz, r: 0.28 });
  }

  // Warm cleared earthen campsite pad + soft grassy/mossy surrounding clearing berms
  const campPadTex = trackTex(createCampClearingTexture(maxAniso));
  const campPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: campPadTex,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  const campPadGeo = trackGeo(new THREE.CircleGeometry(18.0, 48));
  campPadGeo.rotateX(-Math.PI / 2);
  const campPadMesh = new THREE.Mesh(campPadGeo, campPadMat);
  campPadMesh.position.set(fx, 0.055, fz);
  campPadMesh.receiveShadow = true;
  group.add(campPadMesh);

  // Sculpted natural mossy earth berms framing the Fire Camp hollow (soft organic silhouette, open on west)
  const campBermMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b6935, roughness: 0.94 }));
  const campBermGeo = trackGeo(createRollingMeadowHillsGeo(18.5, 36.0, Math.PI));
  // Keep Fire Camp berms cozy & low (max ~3.2m) so trees sit naturally on the slope
  {
    const bp = campBermGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      bp.setY(i, bp.getY(i) * 0.24);
    }
    bp.needsUpdate = true;
    campBermGeo.computeVertexNormals();
  }
  const campBerms = new THREE.Mesh(campBermGeo, campBermMat);
  campBerms.position.set(fx, 0.01, fz);
  campBerms.receiveShadow = true;
  group.add(campBerms);

  // Sculpted Hand-Carved Woodland Archway Signboard at Fire Camp West Entrance (ZERO flat boxes!)
  const campSignTex = trackTex(
    createWoodSignTexture('SAKURA FIRE CAMP', 'SIT AROUND THE FIRE · CHILL & CHAT', '#fbbf24'),
  );
  const campSignMat = trackMat(new THREE.MeshStandardMaterial({ map: campSignTex, roughness: 0.72 }));
  const archGroup = new THREE.Group();
  const signX = fx - 14.5;
  const signZ = fz - 0.6;
  archGroup.position.set(signX, 0.03, signZ);
  group.add(archGroup);

  const archPostCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -2.05),
    new THREE.Vector3(0.08, 1.9, -1.98),
    new THREE.Vector3(0, 4.35, -1.85),
  ]);
  const archPostCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 2.05),
    new THREE.Vector3(-0.08, 1.9, 1.98),
    new THREE.Vector3(0, 4.35, 1.85),
  ]);
  const archLintCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.18, -2.45),
    new THREE.Vector3(0, 4.46, 0),
    new THREE.Vector3(0, 4.18, 2.45),
  ]);
  const archPostL = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(archPostCurveL, 14, 0.16, 10, false)), barkMat);
  const archPostR = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(archPostCurveR, 14, 0.16, 10, false)), barkMat);
  const archLintel = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(archLintCurve, 16, 0.15, 10, false)), barkMat);
  archPostL.castShadow = true;
  archPostR.castShadow = true;

  // Curved overhanging cedar-shingle gable roof over the archway
  const archRoofGeo = trackGeo(createCurvedRoofTileGeo(1.75, 5.2, 0.72));
  const archRoof = new THREE.Mesh(archRoofGeo, cedarShingleMat);
  archRoof.position.set(0, 4.65, 0);
  archRoof.castShadow = true;

  // Beveled hanging wooden signboard suspended from forged iron rings
  const beveledSignGeo = trackGeo(createBeveledPlankGeo(3.4, 0.14, 1.25, 0.14, 0.035));
  beveledSignGeo.rotateZ(Math.PI / 2);
  beveledSignGeo.rotateX(Math.PI / 2);
  // Apply crisp double-sided signboard face planes inset slightly onto the beveled carved frame
  const signFrame = new THREE.Mesh(beveledSignGeo, darkBarkMat);
  signFrame.position.set(0, 3.42, 0);
  const signFaceGeo = trackGeo(new THREE.PlaneGeometry(3.15, 1.05));
  const signFaceW = new THREE.Mesh(signFaceGeo, campSignMat);
  signFaceW.position.set(-0.085, 3.42, 0);
  signFaceW.rotation.y = -Math.PI / 2;
  const signFaceE = new THREE.Mesh(signFaceGeo, campSignMat);
  signFaceE.position.set(0.085, 3.42, 0);
  signFaceE.rotation.y = Math.PI / 2;

  const archLanternL = createHangingLantern(0.85);
  archLanternL.position.set(0, 3.72, -2.25);
  const archLanternR = createHangingLantern(0.85);
  archLanternR.position.set(0, 3.72, 2.25);

  archGroup.add(archPostL, archPostR, archLintel, archRoof, signFrame, signFaceW, signFaceE, archLanternL, archLanternR);
  ctx.CIRC.push({ x: signX, z: signZ - 2.0, r: 0.36 });
  ctx.CIRC.push({ x: signX, z: signZ + 2.0, r: 0.36 });

  // Central Stone-Ringed Campfire Pit at (fx, fz)
  const fireGroup = new THREE.Group();
  fireGroup.position.set(fx, 0.06, fz);
  group.add(fireGroup);

  // 15 sculpted river boulders forming an organic double-stacked hearth ring
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2;
    const r = 1.46 + (i % 3) * 0.06;
    const st = new THREE.Mesh(boulderGeos[i % 3], i % 4 === 0 ? mossRockMat : stoneMat);
    st.position.set(Math.cos(a) * r, 0.19, Math.sin(a) * r);
    st.scale.set(0.42 + (i % 2) * 0.08, 0.32 + (i % 3) * 0.07, 0.36);
    st.rotation.set(i * 0.2, a + 0.4, i * 0.15);
    st.castShadow = true;
    st.receiveShadow = true;
    fireGroup.add(st);
  }
  ctx.CIRC.push({ x: fx, z: fz, r: 1.72 });

  // Glowing coal/ember mound (organic domed charcoal bed, not flat cylinder)
  const emberBedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b1208,
      emissive: 0xff4500,
      emissiveIntensity: 1.9,
      roughness: 0.9,
    }),
  );
  const emberBedGeo = trackGeo(createSculptedBoulderGeo(1.22, 2, 5.5, 0.24));
  const emberBed = new THREE.Mesh(emberBedGeo, emberBedMat);
  emberBed.position.y = 0.06;
  fireGroup.add(emberBed);

  // Crossed charred firewood logs stacked in a teepee pyramid
  const fireLogGeo = trackGeo(createGnarledTrunkGeo(1.85, 0.13, 0.09, 0.06, 0.05, 2.2));
  fireLogGeo.translate(0, -0.92, 0);
  const charredLogMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c1b12,
      emissive: 0x5c1800,
      emissiveIntensity: 0.55,
      roughness: 0.95,
    }),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const log = new THREE.Mesh(fireLogGeo, charredLogMat);
    log.position.set(Math.cos(a) * 0.42, 0.44, Math.sin(a) * 0.42);
    log.rotation.order = 'YXZ';
    log.rotation.y = a;
    log.rotation.z = 0.62;
    fireGroup.add(log);
  }

  // Hand-forged iron tripod, hanging chain, and lathe-turned cast-iron camp kettle with spout & bail handle
  const tripodPoleGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.04, 2.8, 8));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const pole = new THREE.Mesh(tripodPoleGeo, darkIronMat);
    pole.position.set(Math.cos(a) * 0.72, 1.18, Math.sin(a) * 0.72);
    pole.rotation.order = 'YXZ';
    pole.rotation.y = a;
    pole.rotation.z = 0.34;
    fireGroup.add(pole);
  }
  const kettleProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.02),
    new THREE.Vector2(0.32, 0.14),
    new THREE.Vector2(0.30, 0.32),
    new THREE.Vector2(0.21, 0.40),
    new THREE.Vector2(0.24, 0.44),
    new THREE.Vector2(0.18, 0.46),
    new THREE.Vector2(0.05, 0.50),
    new THREE.Vector2(0.0, 0.52),
  ];
  const kettleGeo = trackGeo(new THREE.LatheGeometry(kettleProfile, 16));
  const kettle = new THREE.Mesh(kettleGeo, darkIronMat);
  kettle.position.set(0, 1.24, 0);
  const kettleChain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6)), darkIronMat);
  kettleChain.position.set(0, 2.02, 0);
  const kettleBail = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.018, 6, 14, Math.PI)), copperMat);
  kettleBail.position.set(0, 1.62, 0);
  fireGroup.add(kettle, kettleChain, kettleBail);

  // Multi-layer sculpted teardrop 3D flame tongues (LatheGeometry teardrop, not rigid cones!)
  const flameProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.16),
    new THREE.Vector2(0.42, 0.42),
    new THREE.Vector2(0.30, 0.85),
    new THREE.Vector2(0.14, 1.32),
    new THREE.Vector2(0.0, 1.72),
  ];
  const flameTeardropGeo = trackGeo(new THREE.LatheGeometry(flameProfile, 10));
  const flameOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff5a12,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const flameMidMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffa61a,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const flameCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff2a6,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const flameMeshes: Array<{
    mesh: THREE.Mesh;
    baseScaleY: number;
    baseScaleXZ: number;
    phase: number;
    speed: number;
    baseX: number;
    baseZ: number;
  }> = [];

  const flameConfigs = [
    { mat: flameOuterMat, x: 0, z: 0, sx: 1.25, sy: 1.28, sp: 7.4 },
    { mat: flameOuterMat, x: 0.24, z: 0.14, sx: 0.88, sy: 1.02, sp: 8.6 },
    { mat: flameOuterMat, x: -0.22, z: -0.16, sx: 0.84, sy: 0.98, sp: 9.2 },
    { mat: flameMidMat, x: 0.05, z: -0.06, sx: 0.88, sy: 1.08, sp: 10.4 },
    { mat: flameMidMat, x: -0.15, z: 0.18, sx: 0.7, sy: 0.85, sp: 11.2 },
    { mat: flameCoreMat, x: 0, z: 0, sx: 0.54, sy: 0.72, sp: 12.6 },
  ];
  flameConfigs.forEach((fc, idx) => {
    const fm = new THREE.Mesh(flameTeardropGeo, fc.mat);
    fm.position.set(fc.x, 0.24, fc.z);
    fm.scale.set(fc.sx, fc.sy, fc.sx);
    fireGroup.add(fm);
    flameMeshes.push({
      mesh: fm,
      baseScaleY: fc.sy,
      baseScaleXZ: fc.sx,
      phase: idx * 1.13,
      speed: fc.sp,
      baseX: fc.x,
      baseZ: fc.z,
    });
  });

  // Soft radial fire halo sprite
  const fireGlowTex = trackTex(createSoftGlowSpriteTex('#fff4c4', 'rgba(255, 118, 24, 0.52)'));
  const fireGlowMat = trackMat(
    new THREE.SpriteMaterial({
      map: fireGlowTex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const fireHalo = new THREE.Sprite(fireGlowMat);
  fireHalo.position.set(0, 1.15, 0);
  fireHalo.scale.set(5.4, 5.4, 1);
  fireGroup.add(fireHalo);

  const fireLight = new THREE.PointLight(0xff8a2b, 3.6, 28, 1.5);
  fireLight.position.set(0, 1.65, 0);
  fireGroup.add(fireLight);

  // Rising glowing ember sparks (36 particles)
  const SPARK_COUNT = 36;
  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkMeta: Array<{ phase: number; speed: number; radius: number; angle: number }> = [];
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkMeta.push({
      phase: i / SPARK_COUNT,
      speed: 0.24 + (i % 5) * 0.055,
      radius: 0.18 + (i % 7) * 0.11,
      angle: (i * 2.39996) % (Math.PI * 2),
    });
    sparkPositions[i * 3] = 0;
    sparkPositions[i * 3 + 1] = 0.6;
    sparkPositions[i * 3 + 2] = 0;
  }
  const sparkGeo = trackGeo(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xffb347,
      size: 0.24,
      map: fireGlowTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  fireGroup.add(sparkPoints);

  // 8 Sculpted Hewn-Log Campfire Seats with Plump Tufted Cushions & Iron Straps (ZERO flat boxes!)
  const CAMP_SEAT_RADIUS = 4.35;
  const hewnLogGeo = trackGeo(createHewnLogSeatGeo(1.92, 0.34));
  const stumpLegGeo = trackGeo(createGnarledTrunkGeo(0.42, 0.19, 0.15, 0.02, 0.01, 4.1));
  const plumpCushionGeo = trackGeo(createPlumpCushionGeo(1.06, 0.16, 0.56));
  const strapBandGeo = trackGeo(new THREE.TorusGeometry(0.34, 0.022, 6, 14));
  strapBandGeo.rotateY(Math.PI / 2);

  const fireCampSeats: SakuraBenchSeat[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const sx = fx + Math.cos(angle) * CAMP_SEAT_RADIUS;
    const sz = fz + Math.sin(angle) * CAMP_SEAT_RADIUS;
    const faceYaw = Math.atan2(fx - sx, fz - sz);

    const seatGroup = new THREE.Group();
    seatGroup.position.set(sx, 0.055, sz);
    seatGroup.rotation.y = faceYaw;

    const mainLog = new THREE.Mesh(hewnLogGeo, barkMat);
    mainLog.position.y = 0.47;
    mainLog.castShadow = true;
    mainLog.receiveShadow = true;
    seatGroup.add(mainLog);

    const legL = new THREE.Mesh(stumpLegGeo, lightWoodMat);
    legL.position.set(-0.62, 0, 0);
    const legR = new THREE.Mesh(stumpLegGeo, lightWoodMat);
    legR.position.set(0.62, 0, 0);
    const strapL = new THREE.Mesh(strapBandGeo, darkIronMat);
    strapL.position.set(-0.76, 0.45, 0);
    const strapR = new THREE.Mesh(strapBandGeo, darkIronMat);
    strapR.position.set(0.76, 0.45, 0);
    seatGroup.add(legL, legR, strapL, strapR);

    const cushionMat = i % 3 === 0 ? cushionRedMat : i % 3 === 1 ? cushionAmberMat : blanketTealMat;
    const cushion = new THREE.Mesh(plumpCushionGeo, cushionMat);
    cushion.position.set(0, 0.71, 0);
    cushion.castShadow = true;
    seatGroup.add(cushion);

    group.add(seatGroup);

    fireCampSeats.push({
      seatIndex: i,
      x: sx,
      y: 0.18,
      z: sz,
      yaw: faceYaw,
    });
  }

  // Carved tree-stump side tables with ceramic camp mugs & a sculpted acoustic guitar beside the seats
  const sideStumpGeo = trackGeo(createGnarledTrunkGeo(0.54, 0.34, 0.28, 0.02, -0.02, 7.2));
  const mugProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.065, 0),
    new THREE.Vector2(0.072, 0.14),
    new THREE.Vector2(0.058, 0.14),
    new THREE.Vector2(0.054, 0.02),
    new THREE.Vector2(0, 0.02),
  ];
  const mugGeo = trackGeo(new THREE.LatheGeometry(mugProfile, 12));
  for (const [ox, oz] of [[3.2, -4.7], [-3.8, 4.4]] as const) {
    const st = new THREE.Mesh(sideStumpGeo, barkMat);
    st.position.set(fx + ox, 0.05, fz + oz);
    st.castShadow = true;
    const mug = new THREE.Mesh(mugGeo, mugCreamMat);
    mug.position.set(fx + ox + 0.07, 0.59, fz + oz - 0.05);
    group.add(st, mug);
  }

  // Sculpted overhead rustic timber poles + real curved catenary cable garlands + hanging pagoda lanterns
  const lanternPoleGeo = trackGeo(createGnarledTrunkGeo(4.45, 0.16, 0.11, 0.12, 0.08, 6.4));
  const stringBulbGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
  const POLE_R = 8.4;
  const poleCoords: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = fx + Math.cos(a) * POLE_R;
    const pz = fz + Math.sin(a) * POLE_R;
    poleCoords.push({ x: px, z: pz });
    const p = new THREE.Mesh(lanternPoleGeo, barkMat);
    p.position.set(px, 0.04, pz);
    p.rotation.y = a;
    p.castShadow = true;
    group.add(p);
    ctx.CIRC.push({ x: px, z: pz, r: 0.28 });
  }
  for (let i = 0; i < poleCoords.length; i++) {
    const a = poleCoords[i];
    const b = poleCoords[(i + 1) % poleCoords.length];
    const sagPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      const sag = Math.sin(t * Math.PI) * 0.62;
      sagPts.push(
        new THREE.Vector3(
          THREE.MathUtils.lerp(a.x, b.x, t),
          4.3 - sag,
          THREE.MathUtils.lerp(a.z, b.z, t),
        ),
      );
    }
    const cableCurve = new THREE.CatmullRomCurve3(sagPts);
    const cableMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cableCurve, 14, 0.022, 6, false)), darkIronMat);
    group.add(cableMesh);

    for (let s = 1; s <= 5; s++) {
      const t = s / 6;
      const pt = cableCurve.getPoint(t);
      if (s === 3) {
        const hl = createHangingLantern(0.76);
        hl.position.set(pt.x, pt.y - 0.24, pt.z);
        group.add(hl);
      } else {
        const bulb = new THREE.Mesh(stringBulbGeo, lanternBulbMat);
        bulb.position.set(pt.x, pt.y - 0.1, pt.z);
        group.add(bulb);
      }
    }
  }

  // 2 Sculpted Draped Canvas Expedition Tents with Curved Ridge, Rolled Flaps, Poles & Guy-Lines!
  const tentCanopyGeo = trackGeo(createDrapedCanvasTentGeo(4.4, 2.95, 4.8));
  const tentPoleGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 3.35, 8));
  const tentRidgeGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 5.4, 8));
  tentRidgeGeo.rotateX(Math.PI / 2);
  const bedrollGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 1.5, 10));
  bedrollGeo.rotateZ(Math.PI / 2);

  const buildSculptedTent = (tx: number, tz: number, rotY: number) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0.05, tz);
    tg.rotation.y = rotY;

    // Draped curved canvas roof/walls
    const canvas = new THREE.Mesh(tentCanopyGeo, tentCanvasMat);
    canvas.castShadow = true;
    canvas.receiveShadow = true;
    tg.add(canvas);

    // Warm terracotta decorative valance trim along lower edge
    const trimGeo = trackGeo(createDrapedCanvasTentGeo(4.46, 0.52, 4.84));
    const trim = new THREE.Mesh(trimGeo, tentTrimMat);
    trim.position.y = 0.02;
    tg.add(trim);

    // Exterior crossed A-frame poles at front & back + overhanging ridge pole
    for (const pz of [-2.45, 2.45]) {
      const poleL = new THREE.Mesh(tentPoleGeo, lightWoodMat);
      poleL.position.set(-0.62, 1.48, pz);
      poleL.rotation.z = -0.38;
      const poleR = new THREE.Mesh(tentPoleGeo, lightWoodMat);
      poleR.position.set(0.62, 1.48, pz);
      poleR.rotation.z = 0.38;
      tg.add(poleL, poleR);
    }
    const ridge = new THREE.Mesh(tentRidgeGeo, lightWoodMat);
    ridge.position.set(0, 2.92, 0);
    tg.add(ridge);

    // Cozy interior glowing floor mat, rolled bedroll & hanging camp lantern inside doorway
    const floorMat = new THREE.Mesh(trackGeo(createBeveledPlankGeo(3.1, 0.08, 3.8, 0.18, 0.02)), blanketTealMat);
    floorMat.position.set(0, 0.04, 0);
    const roll = new THREE.Mesh(bedrollGeo, cushionRedMat);
    roll.position.set(-0.55, 0.34, -0.75);
    const innerLantern = createHangingLantern(0.68);
    innerLantern.position.set(0, 2.15, 1.55);
    tg.add(floorMat, roll, innerLantern);

    // Angled taut guy-lines & stakes anchoring the 4 corners
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lineCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 2.15, 0.65, sz * 2.15),
          new THREE.Vector3(sx * 2.55, 0.32, sz * 2.45),
          new THREE.Vector3(sx * 2.95, 0.05, sz * 2.75),
        ]);
        const lineMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(lineCurve, 6, 0.016, 5, false)), ropeMat);
        const stake = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.02, 0.38, 6)), darkBarkMat);
        stake.position.set(sx * 2.95, 0.14, sz * 2.75);
        stake.rotation.z = sx * 0.25;
        tg.add(lineMesh, stake);
      }
    }

    // River-stone welcome mat in front of the entrance
    const stepStone = new THREE.Mesh(flagstoneGeo, flagstoneMat);
    stepStone.position.set(0, 0.04, 2.85);
    stepStone.scale.set(1.65, 1.0, 1.15);
    tg.add(stepStone);

    group.add(tg);
    ctx.CIRC.push({ x: tx, z: tz, r: 2.7 });
  };
  buildSculptedTent(fx + 10.6, fz - 9.8, -Math.PI * 0.72);
  buildSculptedTent(fx + 11.2, fz + 8.6, -Math.PI * 0.25);

  // Stacked firewood pile cradled between notched timber rack posts + mossy boulders
  const stackLogGeo = trackGeo(createGnarledTrunkGeo(1.32, 0.14, 0.13, 0.03, 0.02, 8.1));
  stackLogGeo.translate(0, -0.66, 0);
  stackLogGeo.rotateZ(Math.PI / 2);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      const sl = new THREE.Mesh(stackLogGeo, barkMat);
      sl.position.set(fx - 6.8 + (col - (2 - row) * 0.5) * 0.3, 0.2 + row * 0.24, fz - 6.2);
      sl.castShadow = true;
      group.add(sl);
    }
  }
  ctx.CIRC.push({ x: fx - 6.8, z: fz - 6.2, r: 0.9 });

  // Perimeter sculpted multi-tier mountain cedars & mossy boulder clusters framing Fire Camp
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.38) continue;
    const dist = 19.8 + (i % 3) * 3.1;
    const tx = fx + Math.cos(a) * dist;
    const tz = fz + Math.sin(a) * dist;
    const sc = 0.86 + (i % 4) * 0.16;
    const pine = buildSculptedPineTree(tx, tz, sc, a + i * 0.8, i);
    group.add(pine);
    ctx.CIRC.push({ x: tx, z: tz, r: 0.55 });

    if (i % 2 === 0) {
      const br = new THREE.Mesh(boulderGeos[i % 3], mossRockMat);
      br.position.set(tx - Math.cos(a) * 2.2, 0.32, tz - Math.sin(a) * 2.2);
      br.scale.set(1.0 + (i % 3) * 0.35, 0.72 + (i % 2) * 0.25, 0.9 + (i % 2) * 0.3);
      br.rotation.y = i * 1.3;
      br.castShadow = true;
      br.receiveShadow = true;
      group.add(br);
    }
  }

  // =========================================================================
  // 2. SOLITUDE GRASS MEADOW — Rolling Hills, Hero Willow & Working 2-Seat Swing
  // =========================================================================
  const mx = MEADOW_CENTER.x;
  const mz = MEADOW_CENTER.z;

  // Winding curved footpath branching north-east from the woodland fork (x=316, z=20) -> Solitude Meadow (x=585, z=-90)
  const meadowTrailPts = [
    new THREE.Vector3(316, 0.032, 20),
    new THREE.Vector3(368, 0.032, -8),
    new THREE.Vector3(435, 0.032, -46),
    new THREE.Vector3(506, 0.032, -78),
    new THREE.Vector3(mx - 12, 0.032, mz),
  ];
  const meadowTrailCurve = new THREE.CatmullRomCurve3(meadowTrailPts);
  const meadowTrailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x677e47,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const meadowTrailGeo = trackGeo(createCurvedPathRibbonGeo(meadowTrailPts, 1.75, 56));
  const meadowTrailMesh = new THREE.Mesh(meadowTrailGeo, meadowTrailMat);
  meadowTrailMesh.receiveShadow = true;
  group.add(meadowTrailMesh);

  // Subtle scattered natural stepping stones leading into the meadow
  for (let i = 0; i < 22; i++) {
    const t = 0.05 + (i / 22) * 0.9;
    const pt = meadowTrailCurve.getPoint(t);
    const st = new THREE.Mesh(flagstoneGeo, flagstoneMat);
    st.position.set(pt.x, 0.048, pt.z + (i % 2 === 0 ? -0.42 : 0.42));
    st.rotation.y = i * 0.85;
    st.scale.set(0.85, 0.9, 0.72);
    group.add(st);
  }

  // Sculpted wooden trailhead signpost at the east woodland fork (x=316, z=14) pointing north-east into the quiet grass
  const trailSignTex = trackTex(
    createWoodSignTexture('QUIET MEADOW ↗', 'FAR EAST · GRASSLAND & SWING', '#86efac'),
  );
  const trailSignMat = trackMat(new THREE.MeshStandardMaterial({ map: trailSignTex, roughness: 0.78 }));
  const trailHeadGroup = new THREE.Group();
  trailHeadGroup.position.set(316, 0.02, 13.5);
  trailHeadGroup.rotation.y = 0.36;
  group.add(trailHeadGroup);

  const thPost = new THREE.Mesh(trackGeo(createGnarledTrunkGeo(3.3, 0.16, 0.12, 0.08, -0.05, 5.1)), barkMat);
  const thCapRoof = new THREE.Mesh(trackGeo(createCurvedRoofTileGeo(0.95, 2.6, 0.42)), cedarShingleMat);
  thCapRoof.rotation.y = Math.PI / 2;
  thCapRoof.position.set(0.25, 3.22, 0);
  const thPlank = new THREE.Mesh(trackGeo(createBeveledPlankGeo(2.35, 0.12, 0.88, 0.12, 0.028)), darkBarkMat);
  thPlank.rotation.x = Math.PI / 2;
  thPlank.position.set(0.25, 2.55, 0);
  const thFaceGeo = trackGeo(new THREE.PlaneGeometry(2.15, 0.74));
  const thFaceF = new THREE.Mesh(thFaceGeo, trailSignMat);
  thFaceF.position.set(0.25, 2.55, 0.065);
  const thFaceB = new THREE.Mesh(thFaceGeo, trailSignMat);
  thFaceB.position.set(0.25, 2.55, -0.065);
  thFaceB.rotation.y = Math.PI;
  const thRock = new THREE.Mesh(boulderGeos[1], mossRockMat);
  thRock.position.set(-0.28, 0.16, 0.18);
  thRock.scale.setScalar(0.42);
  trailHeadGroup.add(thPost, thCapRoof, thPlank, thFaceF, thFaceB, thRock);
  ctx.CIRC.push({ x: 316, z: 13.5, r: 0.28 });

  // Vast endless lush green grass meadow floor (flat walkable center + sculpted 3D rolling outer hills!)
  const meadowTex = trackTex(createLushMeadowGrassTexture(maxAniso));
  const meadowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: meadowTex,
      roughness: 0.95,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  const meadowDiscGeo = trackGeo(new THREE.CircleGeometry(62, 64));
  meadowDiscGeo.rotateX(-Math.PI / 2);
  const meadowDisc = new THREE.Mesh(meadowDiscGeo, meadowMat);
  meadowDisc.position.set(mx, 0.045, mz);
  meadowDisc.receiveShadow = true;
  group.add(meadowDisc);

  // Flowing Studio-Ghibli style 3D rolling green hills encircling the distant meadow horizon (r = 56..165m)!
  const rollingHillsGeo = trackGeo(createRollingMeadowHillsGeo(56, 165, Math.PI));
  const rollingHillsMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: meadowTex,
      color: 0xdff6d4,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const rollingHills = new THREE.Mesh(rollingHillsGeo, rollingHillsMat);
  rollingHills.position.set(mx, 0.03, mz);
  rollingHills.receiveShadow = true;
  group.add(rollingHills);

  // 1,800 Sculpted Multi-Blade Curved Grass Clumps (9,000 arched blades in ONE draw call!)
  const GRASS_COUNT = 1800;
  const grassClumpGeo = trackGeo(createCurvedGrassClumpGeo());
  const grassBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x62b04b,
      roughness: 0.86,
      side: THREE.DoubleSide,
    }),
  );
  const grassInst = new THREE.InstancedMesh(grassClumpGeo, grassBladeMat, GRASS_COUNT);
  const dummy = new THREE.Object3D();
  const bladeColor = new THREE.Color();
  let gSeed = 7731;
  const gRnd = () => {
    gSeed = (gSeed * 16807) % 2147483647;
    return (gSeed - 1) / 2147483646;
  };
  for (let i = 0; i < GRASS_COUNT; i++) {
    const a = gRnd() * Math.PI * 2;
    // Keep immediate 2.6m directly under swing plank trimmed; concentrate lush clumps across meadow & hills
    const r = 2.7 + Math.pow(gRnd(), 0.72) * 56;
    const gx = mx + Math.cos(a) * r;
    const gz = mz + Math.sin(a) * r;
    const sx = 0.82 + gRnd() * 0.95;
    const sy = 0.72 + gRnd() * 1.15;
    dummy.position.set(gx, 0.04, gz);
    dummy.rotation.set((gRnd() - 0.5) * 0.14, gRnd() * Math.PI * 2, (gRnd() - 0.5) * 0.14);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    bladeColor.setHSL(0.27 + (gRnd() - 0.5) * 0.055, 0.46 + gRnd() * 0.18, 0.36 + gRnd() * 0.15);
    grassInst.setColorAt(i, bladeColor);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.frustumCulled = false;
  group.add(grassInst);

  // 420 Sculpted 5-Petal Wildflower Blossoms scattered across the open grass — 1 draw call!
  const FLOWER_COUNT = 420;
  const flowerGeo = trackGeo(createWildflowerBlossomGeo());
  const flowerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide }),
  );
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, FLOWER_COUNT);
  const flowerPalette = [0xffffff, 0xfef08a, 0xfbcfe8, 0xe9d5ff, 0xbae6fd];
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const a = gRnd() * Math.PI * 2;
    const r = 3.8 + Math.pow(gRnd(), 0.72) * 54;
    dummy.position.set(mx + Math.cos(a) * r, 0.24 + gRnd() * 0.22, mz + Math.sin(a) * r);
    dummy.rotation.set((gRnd() - 0.5) * 0.35, gRnd() * Math.PI * 2, (gRnd() - 0.5) * 0.35);
    const sc = 0.85 + gRnd() * 0.85;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    bladeColor.setHex(flowerPalette[i % flowerPalette.length]);
    flowerInst.setColorAt(i, bladeColor);
  }
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.frustumCulled = false;
  group.add(flowerInst);

  // Organic scattered mossy meadow boulder outcrops (placed gently at mid-distance so the grass feels alive!)
  const meadowRockSpots: Array<[number, number, number, number]> = [
    [mx - 19, mz - 16, 1.5, 0.9],
    [mx - 21.5, mz - 14.5, 0.9, 1.8],
    [mx + 24, mz + 18, 1.85, 2.4],
    [mx + 21.2, mz + 20.5, 1.05, 0.3],
    [mx - 14, mz + 27, 1.4, 3.1],
    [mx + 31, mz - 26, 2.2, 1.1],
  ];
  meadowRockSpots.forEach(([rx, rz, sc, ry], idx) => {
    const rock = new THREE.Mesh(boulderGeos[idx % 3], idx % 2 === 0 ? mossRockMat : stoneMat);
    rock.position.set(rx, sc * 0.26, rz);
    rock.scale.set(sc * 1.15, sc * 0.72, sc * 0.95);
    rock.rotation.y = ry;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
    ctx.CIRC.push({ x: rx, z: rz, r: sc * 0.85 });
  });

  // HERO SCULPTED ANCIENT WEEPING WILLOW / OAK TREE (~16m from swing — gnarled trunk, curved branches, organic canopy & swaying willow vines!)
  const loneTreeX = mx + 14.2;
  const loneTreeZ = mz - 12.6;
  const willowGroup = new THREE.Group();
  willowGroup.position.set(loneTreeX, 0.02, loneTreeZ);
  group.add(willowGroup);

  const willowTrunk = new THREE.Mesh(
    trackGeo(createGnarledTrunkGeo(5.6, 0.86, 0.44, 0.42, -0.28, 3.3)),
    darkBarkMat,
  );
  willowTrunk.castShadow = true;
  willowTrunk.receiveShadow = true;
  willowGroup.add(willowTrunk);

  // 5 sweeping curved TubeGeometry boughs reaching outward into the canopy
  const boughDefs: Array<{ pts: [number, number, number][]; r: number; leafPos: [number, number, number]; leafR: [number, number, number] }> = [
    {
      pts: [[0.2, 4.4, -0.1], [-1.4, 5.7, 0.9], [-3.2, 6.3, 1.8]],
      r: 0.24,
      leafPos: [-3.1, 6.7, 1.8],
      leafR: [3.2, 2.1, 2.9],
    },
    {
      pts: [[0.3, 4.6, -0.2], [1.9, 5.9, -0.8], [3.6, 6.4, -1.6]],
      r: 0.23,
      leafPos: [3.4, 6.8, -1.5],
      leafR: [3.3, 2.2, 3.0],
    },
    {
      pts: [[0.2, 4.8, -0.2], [0.5, 6.4, 1.8], [0.9, 6.8, 3.3]],
      r: 0.21,
      leafPos: [0.9, 7.1, 3.1],
      leafR: [2.9, 2.0, 2.8],
    },
    {
      pts: [[0.2, 4.7, -0.2], [-0.9, 6.2, -1.8], [-1.8, 6.7, -3.2]],
      r: 0.21,
      leafPos: [-1.7, 7.0, -3.0],
      leafR: [2.8, 1.9, 2.7],
    },
    {
      pts: [[0.3, 5.0, -0.2], [0.2, 6.9, 0.1], [0.1, 8.1, 0.2]],
      r: 0.24,
      leafPos: [0.1, 8.2, 0.1],
      leafR: [4.2, 2.7, 4.0],
    },
  ];

  boughDefs.forEach((bd, idx) => {
    const curve = new THREE.CatmullRomCurve3(bd.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const limb = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 12, bd.r, 8, false)), darkBarkMat);
    limb.castShadow = true;
    willowGroup.add(limb);

    const canopyGeo = trackGeo(createOrganicFoliageClusterGeo(bd.leafR[0], bd.leafR[1], bd.leafR[2], idx * 2.7 + 1.1));
    const canopyMat = idx === 4 ? willowSunMat : idx % 2 === 0 ? willowMidMat : willowDeepMat;
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(bd.leafPos[0], bd.leafPos[1], bd.leafPos[2]);
    canopy.castShadow = true;
    willowGroup.add(canopy);
  });

  // Extra sculpted upper crown fluff lobes for rich irregular tree silhouette
  const crownTopGeo = trackGeo(createOrganicFoliageClusterGeo(2.6, 1.9, 2.5, 9.4));
  const crownTop = new THREE.Mesh(crownTopGeo, willowSunMat);
  crownTop.position.set(1.4, 8.9, 0.9);
  const crownSide = new THREE.Mesh(crownTopGeo, willowMidMat);
  crownSide.position.set(-1.6, 8.3, -0.8);
  crownSide.scale.set(0.92, 0.85, 0.96);
  willowGroup.add(crownTop, crownSide);

  // 16 gracefully draping weeping willow vine tendrils gently swaying in the breeze!
  const willowVines: Array<{ mesh: THREE.Mesh; baseRotZ: number; phase: number }> = [];
  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, -1.1, 0.04),
    new THREE.Vector3(-0.04, -2.3, -0.02),
    new THREE.Vector3(0.06, -3.4, 0.05),
  ]);
  const vineGeo = trackGeo(new THREE.TubeGeometry(vineCurve, 10, 0.042, 5, false));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 2.6 + (i % 3) * 1.15;
    const vine = new THREE.Mesh(vineGeo, i % 2 === 0 ? willowMidMat : willowSunMat);
    vine.position.set(Math.cos(a) * r, 5.75 + (i % 3) * 0.45, Math.sin(a) * r);
    vine.scale.set(1, 0.78 + (i % 4) * 0.16, 1);
    willowGroup.add(vine);
    willowVines.push({ mesh: vine, baseRotZ: (i % 2 === 0 ? 1 : -1) * 0.04, phase: i * 0.65 });
  }

  // Mossy boulders tucked between the willow tree's flared roots
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.5;
    const rRock = new THREE.Mesh(boulderGeos[i], mossRockMat);
    rRock.position.set(Math.cos(a) * 1.35, 0.25, Math.sin(a) * 1.35);
    rRock.scale.setScalar(0.62 + i * 0.14);
    rRock.castShadow = true;
    willowGroup.add(rRock);
  }
  ctx.CIRC.push({ x: loneTreeX, z: loneTreeZ, r: 1.05 });

  // Soft glowing golden meadow fireflies (visible at night & dusk around the swing!)
  const FIREFLY_COUNT = 34;
  const fireflyPos = new Float32Array(FIREFLY_COUNT * 3);
  const fireflySeeds: Array<{ baseAngle: number; radius: number; baseY: number; speed: number }> = [];
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    fireflySeeds.push({
      baseAngle: (i / FIREFLY_COUNT) * Math.PI * 2,
      radius: 3.5 + (i % 8) * 2.6,
      baseY: 1.1 + (i % 5) * 0.65,
      speed: 0.35 + (i % 4) * 0.12,
    });
  }
  const fireflyGeo = trackGeo(new THREE.BufferGeometry());
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  const fireflyTex = trackTex(createSoftGlowSpriteTex('#fef9c3', 'rgba(190, 242, 100, 0.55)'));
  const fireflyMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.34,
      map: fireflyTex,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
  fireflyPoints.position.set(mx, 0, mz);
  group.add(fireflyPoints);

  // =========================================================================
  // HANDCRAFTED SCULPTED 2-SEAT INTERACTIVE WOODEN SWING at (MEADOW_SWING_POS)
  // =========================================================================
  const swingGroup = new THREE.Group();
  swingGroup.position.set(MEADOW_SWING_POS.x, 0.045, MEADOW_SWING_POS.z);
  swingGroup.rotation.y = SWING_FACING_YAW;
  group.add(swingGroup);

  const cosSw = Math.cos(SWING_FACING_YAW);
  const sinSw = Math.sin(SWING_FACING_YAW);
  const localToSwingWorld = (lx: number, ly: number, lz: number) => ({
    x: MEADOW_SWING_POS.x + lx * cosSw + lz * sinSw,
    y: 0.045 + ly,
    z: MEADOW_SWING_POS.z - lx * sinSw + lz * cosSw,
  });

  // Top horizontal timber beam + subtle organic overhang + iron end bands
  const topBeamGeo = trackGeo(new THREE.CylinderGeometry(0.155, 0.16, 5.45, 14));
  topBeamGeo.rotateZ(Math.PI / 2);
  const topBeam = new THREE.Mesh(topBeamGeo, barkMat);
  topBeam.position.set(0, SWING_BEAM_Y, 0);
  topBeam.castShadow = true;
  swingGroup.add(topBeam);

  const capGeo = trackGeo(new THREE.CylinderGeometry(0.175, 0.175, 0.24, 14));
  capGeo.rotateZ(Math.PI / 2);
  const capL = new THREE.Mesh(capGeo, darkIronMat);
  capL.position.set(-2.65, SWING_BEAM_Y, 0);
  const capR = new THREE.Mesh(capGeo, darkIronMat);
  capR.position.set(2.65, SWING_BEAM_Y, 0);
  swingGroup.add(capL, capR);

  // Decorative climbing vine draped gracefully across the left side of the top beam
  const beamVineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.45, SWING_BEAM_Y - 0.55, 0.18),
    new THREE.Vector3(-2.15, SWING_BEAM_Y + 0.12, 0.16),
    new THREE.Vector3(-1.55, SWING_BEAM_Y + 0.16, -0.14),
    new THREE.Vector3(-0.95, SWING_BEAM_Y - 0.12, 0.14),
    new THREE.Vector3(-0.35, SWING_BEAM_Y + 0.14, 0.08),
  ]);
  const beamVine = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(beamVineCurve, 22, 0.045, 6, false)), vineMat);
  swingGroup.add(beamVine);

  // A-frame angled support legs + curved timber knee braces + stone footing pads
  const legLen = Math.hypot(SWING_BEAM_Y + 0.14, 1.5);
  const legPitch = Math.atan2(1.5, SWING_BEAM_Y);
  const aLegGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.16, legLen, 12));
  const braceGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 1.84, 10));
  braceGeo.rotateX(Math.PI / 2);
  const kneeCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.22, SWING_BEAM_Y - 0.95, 0),
    new THREE.Vector3(-1.85, SWING_BEAM_Y - 0.42, 0),
    new THREE.Vector3(-1.38, SWING_BEAM_Y - 0.05, 0),
  ]);
  const kneeCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.22, SWING_BEAM_Y - 0.95, 0),
    new THREE.Vector3(1.85, SWING_BEAM_Y - 0.42, 0),
    new THREE.Vector3(1.38, SWING_BEAM_Y - 0.05, 0),
  ]);
  const kneeL = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(kneeCurveL, 10, 0.075, 8, false)), lightWoodMat);
  const kneeR = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(kneeCurveR, 10, 0.075, 8, false)), lightWoodMat);
  swingGroup.add(kneeL, kneeR);

  for (const sideX of [-2.28, 2.28]) {
    const frontLeg = new THREE.Mesh(aLegGeo, barkMat);
    frontLeg.position.set(sideX, SWING_BEAM_Y * 0.5, 0.75);
    frontLeg.rotation.x = -legPitch;
    frontLeg.castShadow = true;

    const backLeg = new THREE.Mesh(aLegGeo, barkMat);
    backLeg.position.set(sideX, SWING_BEAM_Y * 0.5, -0.75);
    backLeg.rotation.x = legPitch;
    backLeg.castShadow = true;

    const midBrace = new THREE.Mesh(braceGeo, lightWoodMat);
    midBrace.position.set(sideX, 1.88, 0);

    // Sculpted river stones embedding the leg feet naturally into the meadow turf
    const padF = new THREE.Mesh(flagstoneGeo, mossRockMat);
    padF.position.set(sideX, 0.04, 1.44);
    padF.scale.set(0.68, 1.2, 0.68);
    const padB = new THREE.Mesh(flagstoneGeo, mossRockMat);
    padB.position.set(sideX, 0.04, -1.44);
    padB.scale.set(0.68, 1.2, 0.68);

    swingGroup.add(frontLeg, backLeg, midBrace, padF, padB);

    const footFront = localToSwingWorld(sideX, 0, 1.44);
    const footBack = localToSwingWorld(sideX, 0, -1.44);
    ctx.CIRC.push({ x: footFront.x, z: footFront.z, r: 0.28 });
    ctx.CIRC.push({ x: footBack.x, z: footBack.z, r: 0.28 });
  }

  // Sculpted hanging pagoda lantern on left beam overhang
  const swingLantern = createHangingLantern(0.9);
  swingLantern.position.set(-2.52, SWING_BEAM_Y - 0.48, 0);
  swingGroup.add(swingLantern);
  const swingLight = new THREE.PointLight(0xffcf77, 1.6, 16, 1.6);
  swingLight.position.set(-2.52, SWING_BEAM_Y - 0.56, 0);
  swingGroup.add(swingLight);

  // Two independent animated pendulum swings with BEVELED contoured wooden seats!
  const ropeGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, SWING_ROPE_LEN, 8));
  const seatPlankGeo = trackGeo(createBeveledPlankGeo(1.02, 0.095, 0.48, 0.1, 0.026));
  const bracketGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.032, 8, 16));
  bracketGeo.rotateY(Math.PI / 2);
  const ropeKnotGeo = trackGeo(new THREE.TorusGeometry(0.048, 0.022, 6, 10));
  ropeKnotGeo.rotateX(Math.PI / 2);

  interface SwingSeatPhysics {
    pivot: THREE.Group;
    localX: number;
    angle: number;
    angVel: number;
    drivenThisFrame: boolean;
  }

  const swingSeatsPhys: SwingSeatPhysics[] = [];
  const meadowSwingSeats: SakuraBenchSeat[] = [];

  SWING_SEAT_OFFSETS.forEach((localX, seatIndex) => {
    const pivot = new THREE.Group();
    pivot.position.set(localX, SWING_BEAM_Y, 0);
    swingGroup.add(pivot);

    for (const rx of [-0.42, 0.42]) {
      const ring = new THREE.Mesh(bracketGeo, darkIronMat);
      ring.position.set(rx, 0, 0);
      pivot.add(ring);

      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.position.set(rx, -SWING_ROPE_LEN * 0.5, 0);
      pivot.add(rope);

      // Decorative rope wrap knot right above the wooden seat
      const knot = new THREE.Mesh(ropeKnotGeo, ropeMat);
      knot.position.set(rx, -SWING_ROPE_LEN + 0.07, 0);
      pivot.add(knot);
    }

    const plank = new THREE.Mesh(seatPlankGeo, warmPlankMat);
    plank.position.set(0, -SWING_ROPE_LEN, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    pivot.add(plank);

    swingSeatsPhys.push({
      pivot,
      localX,
      angle: 0,
      angVel: 0,
      drivenThisFrame: false,
    });

    const restWorld = localToSwingWorld(localX, SWING_BEAM_Y - SWING_ROPE_LEN - 0.44, 0);
    meadowSwingSeats.push({
      seatIndex,
      x: restWorld.x,
      y: restWorld.y,
      z: restWorld.z,
      yaw: SWING_FACING_YAW,
    });
  });

  // Compute exact 3D world position, tilt & angular velocity of a swing seat along its circular pendulum arc
  const getSwingSeatPose = (seatIndex: number): SwingSeatWorldPose => {
    const s = swingSeatsPhys[seatIndex] ?? swingSeatsPhys[0];
    const localZ = Math.sin(s.angle) * SWING_ROPE_LEN;
    const localY = SWING_BEAM_Y - Math.cos(s.angle) * SWING_ROPE_LEN;
    const worldPt = localToSwingWorld(s.localX, localY, localZ);
    return {
      x: worldPt.x,
      y: worldPt.y,
      z: worldPt.z,
      yaw: SWING_FACING_YAW,
      pitchX: -s.angle * 0.72,
      angleRad: s.angle,
      angVel: s.angVel,
    };
  };

  // Immediate smooth kick-off push when a player hops onto the swing so it starts swinging right away!
  const kickSwing = (seatIndex: number) => {
    const s = swingSeatsPhys[seatIndex];
    if (!s) return;
    if (Math.abs(s.angVel) < 0.75) {
      s.angVel = 1.05;
    }
  };

  // Real damped harmonic pendulum driven by seated player's W/S pump input (plus joyful automatic swinging!)
  const driveSwingInput = (seatIndex: number, pumpInput: number, dt: number) => {
    const s = swingSeatsPhys[seatIndex];
    if (!s) return;
    s.drivenThisFrame = true;
    const stepDt = Math.min(dt, 0.05);
    const omegaSq = 4.6; // Crisp natural ~2.9s swing period
    let angAcc = -omegaSq * Math.sin(s.angle) - 0.36 * s.angVel;

    if (Math.abs(pumpInput) > 0.08) {
      // Resonant swing pumping: holding W pumps enthusiastically higher, S pumps in reverse
      const velDir = s.angVel >= 0 ? 1 : -1;
      const resonantAssist = pumpInput > 0 ? velDir * 2.25 : -velDir * 1.45;
      angAcc += pumpInput * 2.4 + resonantAssist;
    } else {
      // Smooth continuous self-sustaining swing arc (~25 degrees) so sitting on the swing ALWAYS feels alive!
      const energy = 0.5 * s.angVel * s.angVel + omegaSq * (1 - Math.cos(s.angle));
      const targetEnergy = omegaSq * (1 - Math.cos(0.42));
      if (energy < targetEnergy) {
        const pushDir = s.angVel >= 0 ? 1 : -1;
        angAcc += pushDir * 1.15;
      }
    }

    s.angVel = THREE.MathUtils.clamp(s.angVel + angAcc * stepDt, -2.55, 2.55);
    s.angle = THREE.MathUtils.clamp(s.angle + s.angVel * stepDt, -0.84, 0.84);
    s.pivot.rotation.x = -s.angle;
  };

  const benches: SakuraBenchSpot[] = [
    {
      id: 'sakura-fire-camp',
      x: fx,
      y: 0.055,
      z: fz,
      yaw: 0,
      label: 'Sakura Fire Camp',
      seats: fireCampSeats,
      interactRadius: 7.4,
      isCampfire: true,
    },
    {
      id: 'meadow-swing',
      x: MEADOW_SWING_POS.x,
      y: 0.045,
      z: MEADOW_SWING_POS.z,
      yaw: SWING_FACING_YAW,
      label: 'Quiet Meadow Swing',
      seats: meadowSwingSeats,
      interactRadius: 4.8,
      isSwing: true,
    },
  ];

  const photoSpots: SakuraPhotoSpot[] = [
    {
      id: 'fire-camp-photo',
      name: 'Sakura Fire Camp',
      subtitle: 'Cozy stone campfire & woodland lantern circle',
      x: fx - 5.2,
      y: 0.055,
      z: fz + 3.8,
      playerYaw: Math.atan2(fx - (fx - 5.2), fz - (fz + 3.8)) + Math.PI,
      defaultPitch: -0.05,
      defaultDist: 5.6,
    },
    {
      id: 'meadow-swing-photo',
      name: 'Quiet Meadow Swing',
      subtitle: 'Rolling green hills, weeping willow & swing',
      x: MEADOW_SWING_POS.x - 4.5,
      y: 0.045,
      z: MEADOW_SWING_POS.z + 3.2,
      playerYaw: SWING_FACING_YAW,
      defaultPitch: -0.04,
      defaultDist: 6.2,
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
    const nightBoost = Math.max(0.25, 1.15 - dayFactor * 0.72);

    // 1. Animate Fire Camp flames, embers & warm flickering firelight (modulate intensity, never toggle .visible!)
    const distCamp = Math.hypot(camX - fx, camZ - fz);
    const campActive = distCamp < 115;
    if (campActive) {
      const flicker =
        1 +
        Math.sin(elapsed * 11.4) * 0.14 +
        Math.sin(elapsed * 18.7) * 0.08 +
        Math.cos(elapsed * 6.3) * 0.06;
      fireLight.intensity = distCamp < 68 ? 3.6 * nightBoost * flicker : 0;
      emberBedMat.emissiveIntensity = 1.65 + flicker * 0.5;
      fireHalo.scale.setScalar(5.0 + flicker * 0.55);
      fireGlowMat.opacity = (0.58 + (1 - dayFactor) * 0.28) * (0.9 + flicker * 0.1);

      for (let i = 0; i < flameMeshes.length; i++) {
        const f = flameMeshes[i];
        const wave = Math.sin(elapsed * f.speed + f.phase);
        const sway = Math.cos(elapsed * (f.speed * 0.65) + f.phase);
        f.mesh.scale.set(
          f.baseScaleXZ * (0.92 + wave * 0.1),
          f.baseScaleY * (0.86 + wave * 0.22),
          f.baseScaleXZ * (0.92 - wave * 0.08),
        );
        f.mesh.position.x = f.baseX + sway * 0.06;
        f.mesh.position.z = f.baseZ + wave * 0.05;
        f.mesh.rotation.y = elapsed * 1.4 + f.phase;
      }

      if (animLevel !== 'minimal') {
        const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < SPARK_COUNT; i++) {
          const sm = sparkMeta[i];
          const life = (elapsed * sm.speed + sm.phase) % 1;
          const swirl = sm.angle + life * 2.8;
          const spread = sm.radius + life * 0.75;
          posAttr.setXYZ(
            i,
            Math.cos(swirl) * spread,
            0.55 + life * 3.6,
            Math.sin(swirl) * spread,
          );
        }
        posAttr.needsUpdate = true;
      }
    } else {
      fireLight.intensity = 0;
    }

    // 2. Animate Meadow Swing, swaying weeping willow vines & golden evening fireflies
    const distMeadow = Math.hypot(camX - mx, camZ - mz);
    swingLight.intensity =
      distMeadow < 60 && dayFactor < 0.78 ? 1.8 * Math.max(0, 1 - dayFactor * 1.25) : 0;

    const stepDt = Math.min(dt, 0.05);
    for (let i = 0; i < swingSeatsPhys.length; i++) {
      const s = swingSeatsPhys[i];
      if (!s.drivenThisFrame) {
        const breezeTarget = Math.sin(elapsed * 1.2 + i * 1.8) * 0.055;
        const acc = -4.2 * (s.angle - breezeTarget) - 1.35 * s.angVel;
        s.angVel += acc * stepDt;
        s.angle += s.angVel * stepDt;
        s.pivot.rotation.x = -s.angle;
      }
      s.drivenThisFrame = false;
    }

    if (distMeadow < 95 && animLevel !== 'minimal') {
      for (let i = 0; i < willowVines.length; i++) {
        const v = willowVines[i];
        v.mesh.rotation.z = v.baseRotZ + Math.sin(elapsed * 1.35 + v.phase) * 0.085;
        v.mesh.rotation.x = Math.cos(elapsed * 1.05 + v.phase) * 0.055;
      }
    }

    const fireflyVis = distMeadow < 95 && dayFactor < 0.85;
    fireflyPoints.visible = fireflyVis;
    if (fireflyVis && animLevel !== 'minimal') {
      fireflyMat.opacity = Math.max(0.12, (1 - dayFactor) * 0.88) * (0.75 + Math.sin(elapsed * 2.6) * 0.25);
      const ffAttr = fireflyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const fs = fireflySeeds[i];
        const a = fs.baseAngle + elapsed * fs.speed * 0.25;
        ffAttr.setXYZ(
          i,
          Math.cos(a) * fs.radius,
          fs.baseY + Math.sin(elapsed * fs.speed * 2.1 + i) * 0.45,
          Math.sin(a) * fs.radius,
        );
      }
      ffAttr.needsUpdate = true;
    }
  };

  return {
    group,
    benches,
    photoSpots,
    getSwingSeatPose,
    driveSwingInput,
    kickSwing,
    update,
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      ownedTexs.forEach((t) => t.dispose());
    },
  };
}
