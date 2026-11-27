import * as THREE from 'three';
import type { HairStyle } from '../types/rig';

export const TEMPLATE_W = 585;
export const TEMPLATE_H = 559;

/** Pixel rectangle in top-left image space: [x0, y0, x1, y1] */
export type PixelRect = [number, number, number, number];

/**
 * Six-face UV layout matching Three.js BoxGeometry material/face group order:
 * 0: +X (Character Left)
 * 1: -X (Character Right)
 * 2: +Y (Top / Up)
 * 3: -Y (Bottom / Down)
 * 4: +Z (Front)
 * 5: -Z (Back)
 */
export interface BoxFaceRects {
  px: PixelRect; // +X (Character Left)
  nx: PixelRect; // -X (Character Right)
  py: PixelRect; // +Y (Top)
  ny: PixelRect; // -Y (Bottom)
  pz: PixelRect; // +Z (Front)
  nz: PixelRect; // -Z (Back)
}

// Verified exact 585x559 Roblox R15 Shirt & Pants template coordinates
// Torso vertical split: y = 74..170 (UpperTorso), y = 170..201 (LowerTorso)
// Limb vertical splits: y = 355..407 (Upper), y = 407..446 (Lower), y = 446..482 (Hand/Foot)
export const R15_UV_RECTS = {
  upperTorso: {
    py: [231, 8, 358, 71] as PixelRect,
    ny: [231, 166, 358, 170] as PixelRect, // Inner waist seam strip
    pz: [231, 74, 358, 170] as PixelRect,
    nz: [427, 74, 554, 170] as PixelRect,
    nx: [165, 74, 228, 170] as PixelRect, // R (Char Right)
    px: [361, 74, 424, 170] as PixelRect, // L (Char Left)
  },
  lowerTorso: {
    py: [231, 170, 358, 174] as PixelRect, // Inner waist seam strip
    ny: [231, 204, 358, 267] as PixelRect,
    pz: [231, 170, 358, 201] as PixelRect,
    nz: [427, 170, 554, 201] as PixelRect,
    nx: [165, 170, 228, 201] as PixelRect,
    px: [361, 170, 424, 201] as PixelRect,
  },

  // RIGHT LIMB (Right Arm & Right Leg — located on -X side of character)
  // Row L(19..82) | B(85..148) | R(151..214) | F(217..280)
  rightLimbUpper: {
    py: [217, 289, 280, 352] as PixelRect,
    ny: [217, 403, 280, 407] as PixelRect,
    pz: [217, 355, 280, 407] as PixelRect, // F
    nz: [85, 355, 148, 407] as PixelRect, // B
    nx: [151, 355, 214, 407] as PixelRect, // R (outer)
    px: [19, 355, 82, 407] as PixelRect, // L (inner)
  },
  rightLimbLower: {
    py: [217, 407, 280, 411] as PixelRect,
    ny: [217, 442, 280, 446] as PixelRect,
    pz: [217, 407, 280, 446] as PixelRect,
    nz: [85, 407, 148, 446] as PixelRect,
    nx: [151, 407, 214, 446] as PixelRect,
    px: [19, 407, 82, 446] as PixelRect,
  },
  rightLimbEnd: {
    py: [217, 446, 280, 450] as PixelRect,
    ny: [217, 485, 280, 548] as PixelRect, // D (sole / palm)
    pz: [217, 446, 280, 482] as PixelRect,
    nz: [85, 446, 148, 482] as PixelRect,
    nx: [151, 446, 214, 482] as PixelRect,
    px: [19, 446, 82, 482] as PixelRect,
  },
  // Right Foot Heel vs Toe split (split along Z depth: back 68% heel/midfoot, front 32% toe)
  rightFootMain: {
    py: [217, 446, 280, 450] as PixelRect,
    ny: [217, 504, 280, 548] as PixelRect,
    pz: [217, 446, 280, 482] as PixelRect,
    nz: [85, 446, 148, 482] as PixelRect,
    nx: [151, 446, 194, 482] as PixelRect,
    px: [39, 446, 82, 482] as PixelRect,
  },
  rightFootToe: {
    py: [217, 454, 280, 466] as PixelRect,
    ny: [217, 485, 280, 508] as PixelRect,
    pz: [217, 462, 280, 482] as PixelRect,
    nz: [217, 462, 280, 482] as PixelRect,
    nx: [194, 462, 214, 482] as PixelRect,
    px: [19, 462, 39, 482] as PixelRect,
  },

  // LEFT LIMB (Left Arm & Left Leg — located on +X side of character)
  // Row F(308..371) | L(374..437) | B(440..503) | R(506..569)
  leftLimbUpper: {
    py: [308, 289, 371, 352] as PixelRect,
    ny: [308, 403, 371, 407] as PixelRect,
    pz: [308, 355, 371, 407] as PixelRect, // F
    nz: [440, 355, 503, 407] as PixelRect, // B
    px: [374, 355, 437, 407] as PixelRect, // L (outer)
    nx: [506, 355, 569, 407] as PixelRect, // R (inner)
  },
  leftLimbLower: {
    py: [308, 407, 371, 411] as PixelRect,
    ny: [308, 442, 371, 446] as PixelRect,
    pz: [308, 407, 371, 446] as PixelRect,
    nz: [440, 407, 503, 446] as PixelRect,
    px: [374, 407, 437, 446] as PixelRect,
    nx: [506, 407, 569, 446] as PixelRect,
  },
  leftLimbEnd: {
    py: [308, 446, 371, 450] as PixelRect,
    ny: [308, 485, 371, 548] as PixelRect, // D (sole / palm)
    pz: [308, 446, 371, 482] as PixelRect,
    nz: [440, 446, 503, 482] as PixelRect,
    px: [374, 446, 437, 482] as PixelRect,
    nx: [506, 446, 569, 482] as PixelRect,
  },
  leftFootMain: {
    py: [308, 446, 371, 450] as PixelRect,
    ny: [308, 504, 371, 548] as PixelRect,
    pz: [308, 446, 371, 482] as PixelRect,
    nz: [440, 446, 503, 482] as PixelRect,
    px: [394, 446, 437, 482] as PixelRect,
    nx: [506, 446, 549, 482] as PixelRect,
  },
  leftFootToe: {
    py: [308, 454, 371, 466] as PixelRect,
    ny: [308, 485, 371, 508] as PixelRect,
    pz: [308, 462, 371, 482] as PixelRect,
    nz: [308, 462, 371, 482] as PixelRect,
    px: [374, 462, 394, 482] as PixelRect,
    nx: [549, 462, 569, 482] as PixelRect,
  },
} as const;

/**
 * Builds a subtly chamfered/beveled Roblox R15 limb or torso segment with exact
 * 585x559 per-face UV coordinates. Edge bevels catch realistic studio rim highlights
 * while keeping the flat faces pixel-aligned with the Roblox Shirt & Pants templates.
 *
 * FIX: UVs are now computed from the FINAL (post-bevel) vertex positions, so the
 * texture maps 1:1 onto each face. Previously the UVs came from the original
 * 4-segment grid, which stretched the middle 50% of the texture across the whole face
 * (about 2x zoom on shirts).
 */
export function createBeveledRobloxPart(
  width: number,
  height: number,
  depth: number,
  rects: BoxFaceRects,
  bevel = 0.052,
): THREE.BufferGeometry {
  const segs = 4;
  const geo = new THREE.BoxGeometry(width, height, depth, segs, segs, segs);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  const hw = width / 2;
  const hh = height / 2;
  const hd = depth / 2;
  const r = Math.min(bevel, hw * 0.28, hh * 0.28, hd * 0.28);

  // Pull outer vertices toward an inscribed rounded-box surface so all 12 edges
  // and 8 corners have smooth machined Roblox-style chamfers.
  const ix = hw - r;
  const iy = hh - r;
  const iz = hd - r;

  // Remap the 4-segment grid so the inner stops sit tightly near the bevel edge,
  // keeping flat face interiors crisp and bevel transitions narrow and clean.
  const remapCoord = (val: number, half: number): number => {
    const norm = val / half; // -1, -0.5, 0, 0.5, 1
    const sign = Math.sign(norm);
    const mag = Math.abs(norm);
    if (mag < 0.01) return 0;
    if (mag > 0.99) return sign * half;
    // Place intermediate ring just inside the bevel shoulder
    return sign * Math.max(0, half - r * 1.15);
  };

  for (let i = 0; i < pos.count; i++) {
    const rx = remapCoord(pos.getX(i), hw);
    const ry = remapCoord(pos.getY(i), hh);
    const rz = remapCoord(pos.getZ(i), hd);

    // Clamp to inner core box to compute rounded corner normal vector
    const cx = THREE.MathUtils.clamp(rx, -ix, ix);
    const cy = THREE.MathUtils.clamp(ry, -iy, iy);
    const cz = THREE.MathUtils.clamp(rz, -iz, iz);

    const dx = rx - cx;
    const dy = ry - cy;
    const dz = rz - cz;
    const len = Math.hypot(dx, dy, dz);

    if (len > 1e-6) {
      const scale = r / len;
      pos.setXYZ(i, cx + dx * scale, cy + dy * scale, cz + dz * scale);
    } else {
      pos.setXYZ(i, rx, ry, rz);
    }
  }

  // Recompute smooth vertex normals across beveled edges
  geo.computeVertexNormals();

  // Normalized (0..1) face UV from the FINAL vertex position.
  // Orientation matches Three.js BoxGeometry for each face.
  const faceUV = (face: number, x: number, y: number, z: number): [number, number] => {
    switch (face) {
      case 0: return [(hd - z) / depth, (y + hh) / height]; // +X
      case 1: return [(z + hd) / depth, (y + hh) / height]; // -X
      case 2: return [(x + hw) / width, (hd - z) / depth]; // +Y
      case 3: return [(x + hw) / width, (z + hd) / depth]; // -Y
      case 4: return [(x + hw) / width, (y + hh) / height]; // +Z (front)
      default: return [(hw - x) / width, (y + hh) / height]; // -Z (back)
    }
  };

  // Map each of the 6 BoxGeometry face groups to its exact Roblox 585x559 pixel rectangle
  // Inset by 0.75px so linear filtering never samples the white divider lines on templates.
  const pad = 0.75;
  const faceOrder: PixelRect[] = [
    rects.px, // 0: +X
    rects.nx, // 1: -X
    rects.py, // 2: +Y
    rects.ny, // 3: -Y
    rects.pz, // 4: +Z
    rects.nz, // 5: -Z
  ];

  const vertsPerFace = (segs + 1) * (segs + 1);
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const [x0, y0, x1, y1] = faceOrder[faceIdx];
    const uMin = (x0 + pad) / TEMPLATE_W;
    const uMax = (x1 - pad) / TEMPLATE_W;
    // WebGL flipY=true: image top (y0) -> high V, image bottom (y1) -> low V
    const vMax = 1 - (y0 + pad) / TEMPLATE_H;
    const vMin = 1 - (y1 - pad) / TEMPLATE_H;

    const startVert = faceIdx * vertsPerFace;
    for (let vIdx = 0; vIdx < vertsPerFace; vIdx++) {
      const idx = startVert + vIdx;
      const [u0, v0] = faceUV(faceIdx, pos.getX(idx), pos.getY(idx), pos.getZ(idx));
      const u = THREE.MathUtils.clamp(u0, 0, 1);
      const v = THREE.MathUtils.clamp(v0, 0, 1);
      uv.setXY(idx, THREE.MathUtils.lerp(uMin, uMax, u), THREE.MathUtils.lerp(vMin, vMax, v));
    }
  }

  uv.needsUpdate = true;
  pos.needsUpdate = true;
  return geo;
}

/**
 * Helper: maps a subdivided BoxGeometry's 6 faces to exact 585x559 Roblox template
 * rectangles using the pre-sculpted normalized box coordinates, so curved/sculpted
 * Girl body meshes preserve 100% crisp clothing textures without seam stretch.
 */
function applyRobloxBoxFaceUVs(
  geo: THREE.BoxGeometry,
  rects: BoxFaceRects,
  segsX: number,
  segsY: number,
  segsZ: number,
) {
  const uv = geo.attributes.uv;
  const pad = 0.75;
  const faceOrder: Array<{ rect: PixelRect; uSegs: number; vSegs: number }> = [
    { rect: rects.px, uSegs: segsZ, vSegs: segsY }, // 0: +X
    { rect: rects.nx, uSegs: segsZ, vSegs: segsY }, // 1: -X
    { rect: rects.py, uSegs: segsX, vSegs: segsZ }, // 2: +Y
    { rect: rects.ny, uSegs: segsX, vSegs: segsZ }, // 3: -Y
    { rect: rects.pz, uSegs: segsX, vSegs: segsY }, // 4: +Z (Front)
    { rect: rects.nz, uSegs: segsX, vSegs: segsY }, // 5: -Z (Back)
  ];

  let offset = 0;
  for (let f = 0; f < 6; f++) {
    const { rect, uSegs, vSegs } = faceOrder[f];
    const [x0, y0, x1, y1] = rect;
    const uMin = (x0 + pad) / TEMPLATE_W;
    const uMax = (x1 - pad) / TEMPLATE_W;
    const vMax = 1 - (y0 + pad) / TEMPLATE_H;
    const vMin = 1 - (y1 - pad) / TEMPLATE_H;

    const count = (uSegs + 1) * (vSegs + 1);
    for (let i = 0; i < count; i++) {
      const idx = offset + i;
      const u0 = THREE.MathUtils.clamp(uv.getX(idx), 0, 1);
      const v0 = THREE.MathUtils.clamp(uv.getY(idx), 0, 1);
      uv.setXY(idx, THREE.MathUtils.lerp(uMin, uMax, u0), THREE.MathUtils.lerp(vMin, vMax, v0));
    }
    offset += count;
  }
  uv.needsUpdate = true;
}

/** Smooth Catmull/piecewise linear interpolation across sorted [t, value] control stops */
function sampleProfile(stops: ReadonlyArray<[number, number]>, t: number): number {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, v0] = stops[i];
    const [t1, v1] = stops[i + 1];
    if (clamped >= t0 && clamped <= t1) {
      const u = (clamped - t0) / Math.max(1e-5, t1 - t0);
      const s = u * u * (3 - 2 * u); // smoothstep for organic sculpted silhouette
      return THREE.MathUtils.lerp(v0, v1, s);
    }
  }
  return stops[stops.length - 1][1];
}

/**
 * Iconic Roblox Girl ("Woman / Chibi Girl") UpperTorso mesh:
 * - Softly sloped feminine shoulders (narrower than Boy R15)
 * - Subtle sculpted chest contour
 * - Distinctively cinched hourglass waist with a soft bottom blouse flare over the hips
 * - Soft rounded cross-section & exact 585x559 R15 Shirt UV mapping
 */
export function createGirlUpperTorsoGeometry(): THREE.BufferGeometry {
  const segsX = 12;
  const segsY = 16;
  const segsZ = 8;
  const height = 1.5;
  const geo = new THREE.BoxGeometry(1, height, 1, segsX, segsY, segsZ);
  applyRobloxBoxFaceUVs(geo, R15_UV_RECTS.upperTorso, segsX, segsY, segsZ);

  const pos = geo.attributes.position;
  const widthStops: Array<[number, number]> = [
    [0.0, 1.46],  // Blouse hem flaring gently onto high-waisted shorts
    [0.14, 1.14], // Cinched hourglass waist!
    [0.34, 1.24], // Narrow lower ribcage
    [0.62, 1.52], // Contoured upper chest
    [0.84, 1.62], // Feminine shoulders
    [0.95, 1.54], // Rounded shoulder cap
    [1.0, 1.24],  // Soft collar taper
  ];
  const depthStops: Array<[number, number]> = [
    [0.0, 0.88],
    [0.14, 0.68],
    [0.34, 0.74],
    [0.62, 0.88],
    [0.85, 0.84],
    [1.0, 0.68],
  ];

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) * 2; // -1..1
    const rawY = pos.getY(i);   // -0.75..0.75
    const uz = pos.getZ(i) * 2; // -1..1
    const t = THREE.MathUtils.clamp((rawY + height * 0.5) / height, 0, 1);

    const w = sampleProfile(widthStops, t);
    const d = sampleProfile(depthStops, t);

    // Superellipse corner rounding so edges look smooth and feminine
    const rLen = Math.hypot(ux, uz);
    let rx = ux;
    let rz = uz;
    if (rLen > 1e-5) {
      const boxMax = Math.max(Math.abs(ux), Math.abs(uz));
      const circleScale = boxMax / rLen;
      const roundBlend = THREE.MathUtils.lerp(0.32, 0.56, t);
      rx = THREE.MathUtils.lerp(ux, ux * circleScale, roundBlend);
      rz = THREE.MathUtils.lerp(uz, uz * circleScale, roundBlend);
    }

    let x = rx * (w * 0.5);
    let y = rawY;
    let z = rz * (d * 0.5);

    // Subtle contoured feminine bust curve on front (+Z) and gentle lumbar curve on back (-Z)
    const bustBell = Math.exp(-Math.pow((t - 0.62) / 0.21, 2));
    const frontFactor = Math.max(0, rz);
    const chestSpan = Math.cos(rx * 1.15);
    if (frontFactor > 0 && chestSpan > 0) {
      z += 0.125 * frontFactor * chestSpan * bustBell;
    }
    const backCurve = Math.exp(-Math.pow((t - 0.22) / 0.22, 2));
    if (rz < 0) {
      z += 0.055 * (-rz) * backCurve; // gentle inward small-of-back curve
    }

    // Gentle feminine shoulder slope on upper outer edge
    if (t > 0.84) {
      const shoulderT = (t - 0.84) / 0.16;
      y -= 0.11 * shoulderT * (rx * rx);
    }

    // Slight blouse-hem notch lift at outer hip sides matching reference blouse cut
    if (t < 0.08) {
      const hemT = (0.08 - t) / 0.08;
      y += 0.03 * hemT * Math.pow(Math.abs(rx), 2.2);
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Iconic Roblox Girl LowerTorso / Pelvis mesh:
 * Transitions seamlessly from the cinched waist (width 1.42) into wide, softly
 * curved hips (width 1.98) that sit cleanly over the plush blocky Roblox Girl legs.
 */
export function createGirlLowerTorsoGeometry(): THREE.BufferGeometry {
  const segsX = 12;
  const segsY = 8;
  const segsZ = 8;
  const height = 0.5;
  const geo = new THREE.BoxGeometry(1, height, 1, segsX, segsY, segsZ);
  applyRobloxBoxFaceUVs(geo, R15_UV_RECTS.lowerTorso, segsX, segsY, segsZ);

  const pos = geo.attributes.position;
  const widthStops: Array<[number, number]> = [
    [0.0, 1.96],  // Full curvy hip base meeting blocky thighs
    [0.45, 1.88], // Rounded hip swell
    [0.8, 1.62],  // High-waist curve inward
    [1.0, 1.42],  // Meets upperTorso waist seam cleanly
  ];
  const depthStops: Array<[number, number]> = [
    [0.0, 1.02],
    [0.45, 0.99],
    [0.82, 0.91],
    [1.0, 0.84],
  ];

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) * 2;
    const rawY = pos.getY(i);
    const uz = pos.getZ(i) * 2;
    const t = THREE.MathUtils.clamp((rawY + height * 0.5) / height, 0, 1);

    const w = sampleProfile(widthStops, t);
    const d = sampleProfile(depthStops, t);

    const rLen = Math.hypot(ux, uz);
    let rx = ux;
    let rz = uz;
    if (rLen > 1e-5) {
      const boxMax = Math.max(Math.abs(ux), Math.abs(uz));
      const circleScale = boxMax / rLen;
      // More rounded near waist, softer square-bevel at bottom hip line to meet blocky legs
      const roundBlend = THREE.MathUtils.lerp(0.18, 0.38, t);
      rx = THREE.MathUtils.lerp(ux, ux * circleScale, roundBlend);
      rz = THREE.MathUtils.lerp(uz, uz * circleScale, roundBlend);
    }

    pos.setXYZ(i, rx * (w * 0.5), rawY, rz * (d * 0.5));
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Slim, graceful rounded-cylindrical Roblox Girl Arm segment (Upper Arm or Forearm).
 * Preserves exact 585x559 Shirt sleeve UVs so short sleeves expose bare slender arms
 * and long sleeves fit smoothly down to the C-hand wrist.
 */
export function createGirlArmSegmentGeometry(
  height: number,
  topW: number,
  botW: number,
  topD: number,
  botD: number,
  rects: BoxFaceRects,
  isUpperArm = false,
): THREE.BufferGeometry {
  const segsX = 8;
  const segsY = 10;
  const segsZ = 8;
  const geo = new THREE.BoxGeometry(1, height, 1, segsX, segsY, segsZ);
  applyRobloxBoxFaceUVs(geo, rects, segsX, segsY, segsZ);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) * 2;
    const rawY = pos.getY(i);
    const uz = pos.getZ(i) * 2;
    const t = THREE.MathUtils.clamp((rawY + height * 0.5) / height, 0, 1);

    let w = THREE.MathUtils.lerp(botW, topW, t);
    let d = THREE.MathUtils.lerp(botD, topD, t);

    // Gentle puffed short-sleeve shoulder cap on upper arm
    if (isUpperArm && t > 0.65) {
      const capT = (t - 0.65) / 0.35;
      const puff = Math.sin(capT * Math.PI) * 0.085;
      w += puff;
      d += puff;
      // Round top shoulder dome smoothly
      if (t > 0.88) {
        const domeT = (t - 0.88) / 0.12;
        const shrink = 1 - 0.34 * domeT * domeT;
        w *= shrink;
        d *= shrink;
      }
    }

    // Round box into a smooth slender feminine arm cylinder/squircle
    const rLen = Math.hypot(ux, uz);
    let rx = ux;
    let rz = uz;
    if (rLen > 1e-5) {
      const boxMax = Math.max(Math.abs(ux), Math.abs(uz));
      const circleScale = boxMax / rLen;
      rx = THREE.MathUtils.lerp(ux, ux * circleScale, 0.84);
      rz = THREE.MathUtils.lerp(uz, uz * circleScale, 0.84);
    }

    pos.setXYZ(i, rx * (w * 0.5), rawY, rz * (d * 0.5));
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Iconic Roblox Woman / Chibi Girl sculpted C-shaped Hand (extruded with smooth bevels).
 * Opening faces inward toward the body just like the classic Roblox Woman avatar hand.
 */
export function createGirlCHandGeometry(side: 'left' | 'right'): THREE.BufferGeometry {
  // Draw C-shape in XY plane: wrist neck at top (y = 0), C-claw hanging down to y = -0.44
  // Default orientation has C-opening facing -X (inward for Left arm at +X).
  // For Right arm (-X side), mirror X so C-opening faces +X (inward).
  const dir = side === 'left' ? 1 : -1;
  const outerR = 0.215;
  const innerR = 0.105;
  const cy = -0.245;

  // Sweep angle around the outer C-back (from top inner thumb tip -> outer back -> bottom finger tip)
  // For dir = +1 (left hand, outer back is +X, opening is -X):
  //   angles from +130° (top-inward thumb) -> 0° (outer +X) -> -130° (bottom-inward finger)
  const startDeg = 132;
  const endDeg = -132;
  const steps = 18;

  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const deg = THREE.MathUtils.lerp(startDeg, endDeg, i / steps);
    const rad = (deg * Math.PI) / 180;
    const px = dir * Math.cos(rad) * outerR;
    const py = cy + Math.sin(rad) * outerR;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }

  // Rounded bottom finger tip cap -> inner grip arc back up to top thumb tip
  const tipRadEnd = (endDeg * Math.PI) / 180;
  const tipCxBot = dir * Math.cos(tipRadEnd) * ((outerR + innerR) * 0.5);
  const tipCyBot = cy + Math.sin(tipRadEnd) * ((outerR + innerR) * 0.5);
  shape.quadraticCurveTo(
    tipCxBot - dir * 0.04,
    tipCyBot - 0.02,
    dir * Math.cos(tipRadEnd) * innerR,
    cy + Math.sin(tipRadEnd) * innerR,
  );

  for (let i = steps; i >= 0; i--) {
    const deg = THREE.MathUtils.lerp(startDeg, endDeg, i / steps);
    const rad = (deg * Math.PI) / 180;
    const px = dir * Math.cos(rad) * innerR;
    const py = cy + Math.sin(rad) * innerR;
    shape.lineTo(px, py);
  }

  // Rounded top thumb tip back to start
  const tipRadStart = (startDeg * Math.PI) / 180;
  const tipCxTop = dir * Math.cos(tipRadStart) * ((outerR + innerR) * 0.5);
  const tipCyTop = cy + Math.sin(tipRadStart) * ((outerR + innerR) * 0.5);
  shape.quadraticCurveTo(
    tipCxTop - dir * 0.04,
    tipCyTop + 0.02,
    dir * Math.cos(tipRadStart) * outerR,
    cy + Math.sin(tipRadStart) * outerR,
  );
  shape.closePath();

  const depth = 0.22;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.048,
    bevelSize: 0.036,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Plush Roblox Girl Blocky Thigh with a subtly curved outer top hip bevel
 * so the high-waisted shorts flow smoothly from the sculpted pelvis into the
 * iconic wide blocky Roblox Girl legs!
 */
export function createGirlThighGeometry(
  side: 'left' | 'right',
  rects: BoxFaceRects,
): THREE.BufferGeometry {
  const segsX = 6;
  const segsY = 10;
  const segsZ = 6;
  const width = 0.98;
  const height = 0.82;
  const depth = 1.02;
  const geo = new THREE.BoxGeometry(width, height, depth, segsX, segsY, segsZ);
  applyRobloxBoxFaceUVs(geo, rects, segsX, segsY, segsZ);

  const pos = geo.attributes.position;
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;
  const bevel = 0.072;
  const ix = hw - bevel;
  const iy = hh - bevel * 0.65;
  const iz = hd - bevel;
  const outerSign = side === 'left' ? 1 : -1;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Soft plush bevel on outer box edges
    const cx = THREE.MathUtils.clamp(x, -ix, ix);
    const cy = THREE.MathUtils.clamp(y, -iy, iy);
    const cz = THREE.MathUtils.clamp(z, -iz, iz);
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-6) {
      const s = Math.min(bevel, len) / len;
      x = cx + dx * s;
      y = cy + dy * s;
      z = cz + dz * s;
    }

    // Subtle organic outer-hip rounding near top (t > 0.62) matching the curved shorts hip silhouette
    const t = THREE.MathUtils.clamp((y + hh) / height, 0, 1);
    if (t > 0.62 && x * outerSign > 0) {
      const hipT = (t - 0.62) / 0.38;
      const pull = hipT * hipT * 0.068 * (Math.abs(x) / hw);
      x -= outerSign * pull;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates the iconic Roblox R15 rounded cylinder head using LatheGeometry,
 * with cylindrical front-centered UV coordinates so the face decal maps cleanly
 * on the +Z front without distortion.
 */
export function createRobloxHeadGeometry(radius = 0.56, height = 1.12): THREE.BufferGeometry {
  const halfH = height / 2;
  const bevel = 0.22;
  const pts: THREE.Vector2[] = [];

  // Bottom center to bottom outer fillet
  pts.push(new THREE.Vector2(0.001, -halfH));
  pts.push(new THREE.Vector2(radius - bevel, -halfH));
  const filletSteps = 7;
  for (let i = 1; i <= filletSteps; i++) {
    const t = (i / filletSteps) * (Math.PI / 2);
    pts.push(
      new THREE.Vector2(
        radius - bevel + Math.sin(t) * bevel,
        -halfH + bevel - Math.cos(t) * bevel,
      ),
    );
  }
  // Straight vertical cylinder barrel with subtle fullness
  pts.push(new THREE.Vector2(radius, 0));
  // Top outer fillet to crown center
  for (let i = 0; i <= filletSteps; i++) {
    const t = (i / filletSteps) * (Math.PI / 2);
    pts.push(
      new THREE.Vector2(
        radius - bevel + Math.cos(t) * bevel,
        halfH - bevel + Math.sin(t) * bevel,
      ),
    );
  }
  pts.push(new THREE.Vector2(0.001, halfH));

  const geo = new THREE.LatheGeometry(pts, 36);
  // Rotate so the Lathe seam sits on the back (-Z) and front face is centered at +Z
  geo.rotateY(Math.PI);

  // Project clean planar/cylindrical UVs for the face texture centered at +Z
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.05) {
      // Front hemisphere maps cleanly to center of face canvas [0.1..0.9]
      const angle = Math.atan2(x, z); // -PI/2 .. +PI/2
      const u = 0.5 + (angle / (Math.PI * 0.72)) * 0.5;
      const v = 0.5 + (y / (height * 0.92)) * 0.5;
      uv.setXY(i, THREE.MathUtils.clamp(u, 0.02, 0.98), THREE.MathUtils.clamp(v, 0.02, 0.98));
    } else {
      // Back/top/bottom sample the clean skin corner of the face texture
      uv.setXY(i, 0.04, 0.04);
    }
  }

  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export interface HairRigParts {
  /** Rigid conformal scalp base mounted on `j.head` so the head never pokes out during animations */
  scalp: THREE.Group;
  /** Dynamic sculpted bangs, spikes, crown volume & back locks mounted on `j.hair` for spring/bone motion */
  strands: THREE.Group;
}

interface ConformalCapOptions {
  frontHairlineY: number;
  sideBottomY: number;
  backBottomY: number;
  thickness: number;
  crownLift?: number;
  /** Half-angle (radians) across the front forehead kept high above eyes/brows */
  faceWindowAngle?: number;
}

/**
 * Builds an exact parallel-offset conformal hair shell matching `createRobloxHeadGeometry(0.56, 1.12)`
 * (centered at y = 0.54 in `j.head` space: cylinder wall y=0.20..0.88 at r=0.56, top fillet r=0.22 to y=1.10).
 *
 * Guarantees uniform clearance around the entire rounded-cylinder crown (preventing any bald head pop-out)
 * while sculpting a clean high forehead hairline above the eyes and brows (`frontHairlineY ~ 0.88..0.91`).
 */
function createConformalHairCap(opts: ConformalCapOptions): THREE.BufferGeometry {
  const headR = 0.56;
  const headBevel = 0.22;
  const headCoreR = headR - headBevel; // 0.34
  const headShoulderY = 0.88; // 0.54 + (0.56 - 0.22)
  const outerR = headR + opts.thickness;
  const filletR = headBevel + opts.thickness;
  const crownLift = opts.crownLift ?? 0.025;
  const faceWindow = opts.faceWindowAngle ?? 0.88; // ~50° each side clears brows & sunglasses

  const radialSegs = 48;
  const sideRings = 6;
  const filletRings = 10;
  const capRings = 3;
  // Ring 0: tucked inner rim lip -> Rings 1..sideRings: vertical cylinder -> filletRings -> capRings to pole
  const totalRings = 1 + sideRings + filletRings + capRings;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const smoothstep = (edge0: number, edge1: number, x: number): number => {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Smooth sculpted hairline bottom Y as a function of azimuth angle theta (0 = front +Z, PI = back -Z)
  const bottomYAtAngle = (theta: number): number => {
    const a = Math.abs(((theta + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
    // a = 0 at front (+Z), PI/2 at ears, PI at back (-Z)
    if (a <= faceWindow) {
      // Gentle arched forehead hairline (slightly higher at center, subtle temple curve)
      const u = a / faceWindow;
      return opts.frontHairlineY - 0.02 * u * u;
    }
    const templeEnd = 1.52; // ~87° (just at ears)
    if (a <= templeEnd) {
      const s = smoothstep(faceWindow, templeEnd, a);
      return THREE.MathUtils.lerp(opts.frontHairlineY - 0.02, opts.sideBottomY, s);
    }
    const s = smoothstep(templeEnd, Math.PI, a);
    return THREE.MathUtils.lerp(opts.sideBottomY, opts.backBottomY, s);
  };

  // Profile point (r, y) for a given ring index and azimuth bottom height
  const sampleProfile = (ringIdx: number, yMin: number): [number, number] => {
    // Ring 0: inner tucked rim lip so bottom edge looks thick & solid from underneath
    if (ringIdx === 0) {
      const lipY = Math.min(yMin + 0.025, headShoulderY + filletR * 0.4);
      const lipR = Math.min(headR - 0.03, outerR - 0.06);
      return [lipR, lipY];
    }

    // Clamp fillet start angle if yMin sits slightly above headShoulderY (e.g. high fade)
    const startSin = THREE.MathUtils.clamp((yMin - headShoulderY) / filletR, 0, 0.85);
    const startAngle = Math.asin(startSin);

    // Rings 1..sideRings: straight cylindrical sides up to shoulder (or collapsed cleanly if yMin >= shoulder)
    if (ringIdx <= sideRings) {
      const t = (ringIdx - 1) / Math.max(1, sideRings - 1);
      if (yMin < headShoulderY) {
        const y = THREE.MathUtils.lerp(yMin, headShoulderY, t);
        // Subtle 4mm chamfer bevel on very first outer edge ring
        const r = ringIdx === 1 ? outerR - 0.008 : outerR;
        return [r, y];
      }
      const rAtStart = headCoreR + filletR * Math.cos(startAngle);
      return [ringIdx === 1 ? rAtStart - 0.008 : rAtStart, yMin];
    }

    // Rings sideRings+1 .. sideRings+filletRings: exact rounded-fillet quarter-circle offset
    const fIdx = ringIdx - sideRings;
    if (fIdx <= filletRings) {
      const t = fIdx / filletRings;
      const ang = THREE.MathUtils.lerp(startAngle, Math.PI / 2, t);
      const r = headCoreR + filletR * Math.cos(ang);
      const y = headShoulderY + filletR * Math.sin(ang);
      return [r, y];
    }

    // Rings capRings: smooth slightly-domed crown closing to pole
    const cIdx = fIdx - filletRings;
    const t = cIdx / capRings;
    const r = Math.max(0.001, headCoreR * (1 - t));
    const domeY = headShoulderY + filletR + crownLift * Math.sin(t * Math.PI * 0.5);
    return [r, domeY];
  };

  for (let i = 0; i < totalRings; i++) {
    const v = i / (totalRings - 1);
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const yMin = bottomYAtAngle(theta);
      const [r, y] = sampleProfile(i, yMin);
      const x = r * Math.sin(theta);
      const z = r * Math.cos(theta);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < totalRings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = i * stride + (j + 1);
      const c = (i + 1) * stride + (j + 1);
      const d = (i + 1) * stride + j;
      // Winding verified outward: (dP/dtheta) x (dP/dv) = (+X) x (+Y) = +Z at front
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a root-anchored sculpted curved hair strand/lock (`root` at local `[0, 0, 0]`,
 * tapered pointed `tip` at `[bendX, length, bendZ]`). Positive `length` extends upward
 * (spikes/crown tufts); negative `length` drapes downward (bangs/side locks).
 */
function makeSculptedLock(
  width: number,
  length: number,
  thickness: number,
  bendZ = 0,
  bendX = 0,
): THREE.BufferGeometry {
  const segs = 7;
  const radial = 6;
  const sign = length >= 0 ? 1 : -1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const refRight = new THREE.Vector3(1, 0, 0);
  const axisDir = new THREE.Vector3();
  const localFwd = new THREE.Vector3();
  const localRight = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const cx = bendX * t * t;
    const cy = length * t;
    const cz = bendZ * t * t;

    // Smooth taper: plump through lower-mid strand, crisp pointed feather tip at t = 1
    const rootEase = 0.72 + 0.28 * Math.sin(Math.min(1, t * 3.5) * Math.PI * 0.5);
    const tipEase = Math.pow(Math.max(0, 1 - t), 0.68);
    const halfW = Math.max(0.002, (width * 0.5) * rootEase * tipEase);
    const halfD = Math.max(0.002, (thickness * 0.5) * rootEase * (1 - t * 0.88));

    axisDir.set(2 * bendX * t, length, 2 * bendZ * t).multiplyScalar(sign).normalize();
    localFwd.crossVectors(refRight, axisDir).normalize();
    localRight.crossVectors(axisDir, localFwd).normalize();

    for (let j = 0; j <= radial; j++) {
      const phi = (j / radial) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const px = cx + localRight.x * cosP * halfW + localFwd.x * sinP * halfD;
      const py = cy + localRight.y * cosP * halfW + localFwd.y * sinP * halfD;
      const pz = cz + localRight.z * cosP * halfW + localFwd.z * sinP * halfD;
      positions.push(px, py, pz);
      uvs.push(j / radial, t);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = i * stride + (j + 1);
      const c = (i + 1) * stride + (j + 1);
      const d = (i + 1) * stride + j;
      if (sign > 0) {
        indices.push(a, d, c, a, c, b);
      } else {
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface HairStrandTextureSet {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

let cachedHairStrandTextures: HairStrandTextureSet | null = null;

/**
 * Generates cached 256x256 procedural silk hair-fiber albedo + bump textures
 * so every hair shell and curved ribbon catches realistic anisotropic-like hair highlights.
 */
function getHairStrandTextures(): HairStrandTextureSet {
  if (cachedHairStrandTextures) return cachedHairStrandTextures;

  const size = 256;

  // 1. Albedo micro-variation & silky mid-band sheen map (neutral light base so material color tints cleanly)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const baseGrad = aCtx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0, '#dedede');
  baseGrad.addColorStop(0.28, '#f6f6f6');
  baseGrad.addColorStop(0.52, '#ffffff');
  baseGrad.addColorStop(0.78, '#efefef');
  baseGrad.addColorStop(1, '#dcdcdc');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, size, size);

  // 2. Bump map for fine vertical strand grooves
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random vertical silk hair fibers
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 280; i++) {
    const x = rand() * size;
    const w = 0.8 + rand() * 2.1;
    const isLight = rand() > 0.45;
    const alpha = 0.05 + rand() * 0.13;

    aCtx.fillStyle = isLight ? `rgba(255,255,255,${alpha})` : `rgba(85,85,95,${alpha * 0.9})`;
    aCtx.fillRect(x, 0, w, size);

    const bVal = isLight ? Math.round(150 + rand() * 95) : Math.round(35 + rand() * 75);
    bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.48)`;
    bCtx.fillRect(x, 0, w, size);
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  albedo.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.needsUpdate = true;

  cachedHairStrandTextures = { albedo, bump };
  return cachedHairStrandTextures;
}

interface OrganicRibbonOptions {
  width: number;
  thickness: number;
  midWidthScale?: number;
  tipWidthScale?: number;
  lengthSegs?: number;
  radialSegs?: number;
  waveAmp?: number;
  waveFreq?: number;
  wavePhase?: number;
  swayAmp?: number;
  outwardHint?: THREE.Vector3;
}

/**
 * Lofts a realistic, non-boxy organic hair ribbon along a smooth 3D Catmull-Rom spline
 * with a softly grooved multi-strand cross-section and optional S-wave undulation.
 */
function makeOrganicHairRibbon(
  points: Array<[number, number, number]>,
  opts: OrganicRibbonOptions,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
  );

  const lengthSegs = opts.lengthSegs ?? 16;
  const radialSegs = opts.radialSegs ?? 10;
  const midScale = opts.midWidthScale ?? 1.08;
  const tipScale = opts.tipWidthScale ?? 0.03;
  const waveAmp = opts.waveAmp ?? 0;
  const waveFreq = opts.waveFreq ?? Math.PI * 2.5;
  const wavePhase = opts.wavePhase ?? 0;
  const swayAmp = opts.swayAmp ?? 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tmpT = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const prevN = new THREE.Vector3();

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    curve.getPoint(t, tmpP);
    curve.getTangent(t, tmpT).normalize();

    // Compute smooth head-outward normal so the flat ribbon face hugs head/shoulders naturally
    if (opts.outwardHint) {
      tmpN.copy(opts.outwardHint);
    } else {
      tmpN.set(tmpP.x, 0, tmpP.z);
      if (tmpN.lengthSq() < 1e-4) {
        tmpN.set(0, 0, -1);
      } else {
        tmpN.normalize();
      }
    }

    // Orthogonalize N against T and keep frame continuous from previous ring
    tmpN.addScaledVector(tmpT, -tmpN.dot(tmpT));
    if (tmpN.lengthSq() < 1e-5) {
      tmpN.set(1, 0, 0).cross(tmpT);
      if (tmpN.lengthSq() < 1e-5) tmpN.set(0, 0, 1).cross(tmpT);
    }
    tmpN.normalize();
    if (i > 0 && tmpN.dot(prevN) < 0) {
      tmpN.negate();
    }
    prevN.copy(tmpN);

    // Width axis B = T x N (verified outward winding with quad (a,d,c), (a,c,b))
    tmpB.crossVectors(tmpT, tmpN).normalize();

    // Apply natural organic S-wave along outward normal + subtle lateral sway
    const env = Math.sin(t * Math.PI);
    if (waveAmp !== 0) {
      tmpP.addScaledVector(tmpN, Math.sin(t * waveFreq + wavePhase) * waveAmp * (0.25 + 0.75 * env));
    }
    if (swayAmp !== 0) {
      tmpP.addScaledVector(tmpB, Math.cos(t * waveFreq * 0.8 + wavePhase) * swayAmp * env);
    }

    // Smooth root -> mid fullness -> feathered tip taper
    const bulge = Math.sin(Math.pow(t, 0.75) * Math.PI);
    const baseTaper = THREE.MathUtils.lerp(1.0, tipScale, Math.pow(t, 1.45));
    const widthProfile = Math.max(0.004, opts.width * (baseTaper + (midScale - 1) * bulge * 0.85));
    const thickProfile = Math.max(0.003, opts.thickness * Math.max(0.08, 1 - Math.pow(t, 1.35) * 0.92));
    const halfW = widthProfile * 0.5;
    const halfD = thickProfile * 0.5;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const phi = u * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      // Subtle 3-lobe silk strand fluting on outer face + gently flattened inner face
      const flute = sinP > 0 ? 1 + 0.09 * Math.cos(phi * 3) : 0.72;
      const px = tmpP.x + tmpB.x * (cosP * halfW) + tmpN.x * (sinP * halfD * flute);
      const py = tmpP.y + tmpB.y * (cosP * halfW) + tmpN.y * (sinP * halfD * flute);
      const pz = tmpP.z + tmpB.z * (cosP * halfW) + tmpN.z * (sinP * halfD * flute);
      positions.push(px, py, pz);
      uvs.push(u * 1.4, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = i * stride + (j + 1);
      const c = (i + 1) * stride + (j + 1);
      const d = (i + 1) * stride + j;
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a two-layer sculpted 3D hair rig:
 * - `scalp` mounts directly on `j.head` (`y_head` coordinates) with exact conformal Roblox head clearance
 * - `strands` mounts on `j.hair` (`y_hair = y_head - 0.64`) for secondary spring physics & pose control
 */
export function buildHairMeshGroup(
  style: HairStyle,
  colorHex: string,
): HairRigParts {
  const scalp = new THREE.Group();
  scalp.name = 'HairScalpConformal';

  const strands = new THREE.Group();
  strands.name = 'HairDynamicStrands';

  if (style === 'none') {
    return { scalp, strands };
  }

  const textures = getHairStrandTextures();
  const baseColor = new THREE.Color(colorHex);
  const darkTint = baseColor.clone().multiplyScalar(0.76);
  const highlightTint = baseColor.clone().lerp(new THREE.Color('#ffffff'), 0.16);
  const sheenTint = baseColor.clone().lerp(new THREE.Color('#ffffff'), 0.42);

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    map: textures.albedo,
    bumpMap: textures.bump,
    bumpScale: 0.015,
    roughness: 0.44,
    metalness: 0.04,
    sheen: 0.55,
    sheenRoughness: 0.42,
    sheenColor: sheenTint,
  });
  const secondaryMat = new THREE.MeshPhysicalMaterial({
    color: darkTint,
    map: textures.albedo,
    bumpMap: textures.bump,
    bumpScale: 0.017,
    roughness: 0.54,
    metalness: 0.03,
    sheen: 0.38,
    sheenRoughness: 0.5,
    sheenColor: highlightTint,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: highlightTint,
    map: textures.albedo,
    bumpMap: textures.bump,
    bumpScale: 0.013,
    roughness: 0.36,
    metalness: 0.06,
    sheen: 0.65,
    sheenRoughness: 0.36,
    sheenColor: new THREE.Color('#ffffff'),
  });

  // Soft satin hair-tie material for ponytails, twin tails, space buns, and braids
  const tieColor = baseColor.getHSL({ h: 0, s: 0, l: 0 }).l < 0.25
    ? new THREE.Color('#b84562')
    : new THREE.Color('#1f232e');
  const tieMat = new THREE.MeshPhysicalMaterial({
    color: tieColor,
    roughness: 0.38,
    metalness: 0.08,
    sheen: 0.7,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color('#ffffff'),
  });

  const addMesh = (
    target: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.scale.set(...scale);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.jointId = 'hair';
    target.add(m);
  };

  /** Adds soft natural center-part crown lift arches on `scalp` so girl hairstyles have realistic top volume */
  const addPartedCrownLift = (heightBoost = 0) => {
    for (const side of [-1, 1] as const) {
      const archGeo = makeOrganicHairRibbon(
        [
          [side * 0.05, 1.15 + heightBoost, 0.34],
          [side * 0.24, 1.2 + heightBoost, 0.14],
          [side * 0.44, 1.14 + heightBoost, -0.14],
          [side * 0.56, 0.92, -0.34],
        ],
        {
          width: 0.36,
          midWidthScale: 1.18,
          tipWidthScale: 0.42,
          thickness: 0.13,
          lengthSegs: 12,
          outwardHint: new THREE.Vector3(side * 0.35, 0.9, 0.1).normalize(),
        },
      );
      addMesh(scalp, archGeo, side < 0 ? accentMat : primaryMat);
    }
  };

  /** Adds realistic wispy curtain bangs + cheek-framing tendrils staying cleanly ABOVE eyes and OUTSIDE eye zone */
  const addWispyCurtainBangs = (tendrilLength = 0.62) => {
    for (const side of [-1, 1] as const) {
      // Soft arched curtain bang parting gently away from forehead center (tips stay at y_hair >= +0.20 = y_head 0.84)
      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [side * 0.04, 0.5, 0.46],
            [side * 0.2, 0.42, 0.63],
            [side * 0.38, 0.3, 0.58],
            [side * 0.54, 0.19, 0.42],
          ],
          {
            width: 0.22,
            midWidthScale: 1.12,
            tipWidthScale: 0.06,
            thickness: 0.085,
            lengthSegs: 12,
            outwardHint: new THREE.Vector3(side * 0.45, 0.15, 0.88).normalize(),
          },
        ),
        side < 0 ? accentMat : primaryMat,
      );

      // Secondary airy forehead wisp slightly higher & finer
      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [side * 0.02, 0.48, 0.5],
            [side * 0.13, 0.36, 0.65],
            [side * 0.24, 0.23, 0.62],
          ],
          {
            width: 0.12,
            midWidthScale: 0.95,
            tipWidthScale: 0.02,
            thickness: 0.055,
            lengthSegs: 10,
            outwardHint: new THREE.Vector3(side * 0.22, 0.08, 0.97).normalize(),
          },
        ),
        accentMat,
      );

      // Delicate cheek-framing outer tendril hugging cleanly OUTSIDE the eyes (|x| >= 0.58)
      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [side * 0.5, 0.34, 0.38],
            [side * 0.62, 0.08, 0.34],
            [side * 0.64, 0.08 - tendrilLength * 0.55, 0.3],
            [side * 0.57, 0.08 - tendrilLength, 0.36],
          ],
          {
            width: 0.17,
            midWidthScale: 1.04,
            tipWidthScale: 0.03,
            thickness: 0.085,
            lengthSegs: 14,
            waveAmp: 0.03,
            waveFreq: Math.PI * 2.2,
            wavePhase: side > 0 ? 0 : 1.1,
          },
        ),
        primaryMat,
      );
    }
  };

  /** Builds a multi-strand coiled realistic hair bun (no plain spheres!) at `center` inside `strands` */
  const addTwistedBun = (
    center: [number, number, number],
    radius: number,
    tiltZ: number,
  ) => {
    const bunGroup = new THREE.Group();
    bunGroup.position.set(...center);
    bunGroup.rotation.set(-0.18, 0, tiltZ);

    // Subtle recessed inner core so gaps between braided coils never look hollow
    addMesh(bunGroup, new THREE.SphereGeometry(radius * 0.72, 18, 14), secondaryMat, [0, 0, 0], [0, 0, 0], [1, 0.82, 1]);

    // 5 lush overlapping helical hair coils wrapping spirally around the bun
    const coils = 5;
    for (let c = 0; c < coils; c++) {
      const startAng = (c / coils) * Math.PI * 2;
      const pts: Array<[number, number, number]> = [];
      const steps = 8;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const ang = startAng + u * Math.PI * 1.45;
        const r = radius * (0.94 - u * 0.58);
        const y = -radius * 0.32 + u * radius * 0.92;
        pts.push([Math.cos(ang) * r, y, Math.sin(ang) * r]);
      }
      const coilGeo = makeOrganicHairRibbon(pts, {
        width: radius * 0.76,
        midWidthScale: 1.1,
        tipWidthScale: 0.25,
        thickness: radius * 0.42,
        lengthSegs: 14,
        radialSegs: 8,
        outwardHint: new THREE.Vector3(Math.cos(startAng + 0.7), 0.55, Math.sin(startAng + 0.7)).normalize(),
      });
      const mat = c % 2 === 0 ? primaryMat : c === 1 ? accentMat : secondaryMat;
      addMesh(bunGroup, coilGeo, mat);
    }

    // Sleek satin wrap tie hugging base of bun
    const tie = new THREE.TorusGeometry(radius * 0.68, radius * 0.14, 12, 24);
    addMesh(bunGroup, tie, tieMat, [0, -radius * 0.36, 0], [Math.PI / 2, 0, 0]);

    strands.add(bunGroup);
  };

  // Coordinate reference inside `strands` (mounted on j.hair at y_head = 0.64):
  // - Head top = +0.46, Hair crown = +0.54
  // - Forehead hairline = +0.24 (y_head = 0.88)
  // - Eyebrows = +0.14..+0.18 (y_head = 0.78..0.82)
  // - Eyes = -0.08..+0.11 (y_head = 0.56..0.75) -> ALWAYS KEPT 100% CLEAR!
  // - Torso shoulder top = -0.82, Torso back face = z <= -0.50, Front chest = z >= +0.50

  if (style === 'spiky') {
    // 1. Conformal scalp cap (zero bald spots, open above eyebrows)
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.48,
        backBottomY: 0.24,
        thickness: 0.064,
        crownLift: 0.03,
      }),
      primaryMat,
    );

    // 2. Dynamic upward & swept-back anime spikes + crisp forehead fringe staying ABOVE y=+0.21
    const crownSpikes: Array<{
      pos: [number, number, number];
      rot: [number, number, number];
      w: number;
      len: number;
      d: number;
      bz: number;
      bx?: number;
      mat: THREE.Material;
    }> = [
      { pos: [0, 0.5, 0.16], rot: [0.32, 0, 0.04], w: 0.36, len: 0.46, d: 0.22, bz: 0.12, mat: accentMat },
      { pos: [-0.26, 0.46, 0.14], rot: [0.28, -0.22, 0.42], w: 0.32, len: 0.42, d: 0.2, bz: 0.08, mat: primaryMat },
      { pos: [0.26, 0.46, 0.14], rot: [0.28, 0.22, -0.42], w: 0.32, len: 0.42, d: 0.2, bz: 0.08, mat: primaryMat },
      { pos: [0, 0.52, -0.14], rot: [-0.36, 0, -0.03], w: 0.4, len: 0.48, d: 0.24, bz: -0.1, mat: primaryMat },
      { pos: [-0.36, 0.4, -0.12], rot: [-0.24, -0.25, 0.68], w: 0.32, len: 0.42, d: 0.2, bz: -0.08, mat: secondaryMat },
      { pos: [0.36, 0.4, -0.12], rot: [-0.24, 0.25, -0.68], w: 0.32, len: 0.42, d: 0.2, bz: -0.08, mat: secondaryMat },
      { pos: [0, 0.38, -0.44], rot: [-0.88, 0, 0], w: 0.38, len: 0.44, d: 0.22, bz: -0.08, mat: secondaryMat },
      { pos: [-0.34, 0.26, -0.46], rot: [-0.85, -0.45, 0.52], w: 0.3, len: 0.38, d: 0.18, bz: -0.06, mat: secondaryMat },
      { pos: [0.34, 0.26, -0.46], rot: [-0.85, 0.45, -0.52], w: 0.3, len: 0.38, d: 0.18, bz: -0.06, mat: secondaryMat },
    ];
    for (const s of crownSpikes) {
      addMesh(strands, makeSculptedLock(s.w, s.len, s.d, s.bz, s.bx ?? 0), s.mat, s.pos, s.rot);
    }

    const frontFringe: Array<{ pos: [number, number, number]; w: number; len: number; bz: number; bx: number; mat: THREE.Material }> = [
      { pos: [0, 0.42, 0.56], w: 0.22, len: -0.2, bz: 0.11, bx: 0.04, mat: accentMat },
      { pos: [-0.2, 0.41, 0.53], w: 0.22, len: -0.19, bz: 0.1, bx: -0.06, mat: primaryMat },
      { pos: [0.2, 0.41, 0.53], w: 0.22, len: -0.19, bz: 0.1, bx: 0.06, mat: primaryMat },
      { pos: [-0.38, 0.38, 0.44], w: 0.2, len: -0.22, bz: 0.08, bx: -0.08, mat: secondaryMat },
      { pos: [0.38, 0.38, 0.44], w: 0.2, len: -0.22, bz: 0.08, bx: 0.08, mat: secondaryMat },
    ];
    for (const f of frontFringe) {
      addMesh(strands, makeSculptedLock(f.w, f.len, 0.13, f.bz, f.bx), f.mat, f.pos);
    }

    addMesh(strands, makeSculptedLock(0.18, -0.34, 0.14, 0.04, 0.02), secondaryMat, [-0.59, 0.22, 0.16]);
    addMesh(strands, makeSculptedLock(0.18, -0.34, 0.14, 0.04, -0.02), secondaryMat, [0.59, 0.22, 0.16]);
  } else if (style === 'swept') {
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.45,
        backBottomY: 0.22,
        thickness: 0.064,
        crownLift: 0.035,
      }),
      primaryMat,
    );

    addMesh(
      strands,
      new THREE.SphereGeometry(0.46, 24, 16),
      primaryMat,
      [-0.08, 0.48, 0.04],
      [0.06, 0, -0.16],
      [1.24, 0.42, 1.18],
    );

    addMesh(strands, makeSculptedLock(0.36, -0.24, 0.18, 0.12, 0.26), accentMat, [-0.26, 0.46, 0.5], [0, 0, 0.12]);
    addMesh(strands, makeSculptedLock(0.34, -0.22, 0.16, 0.12, 0.22), primaryMat, [0.02, 0.45, 0.54], [0, 0, 0.08]);
    addMesh(strands, makeSculptedLock(0.28, -0.26, 0.15, 0.09, 0.12), accentMat, [0.28, 0.4, 0.48], [0, 0, 0.06]);
    addMesh(strands, makeSculptedLock(0.24, -0.28, 0.14, 0.08, -0.08), secondaryMat, [-0.46, 0.34, 0.38]);

    addMesh(strands, makeSculptedLock(0.22, -0.38, 0.14, 0.04, 0.02), secondaryMat, [-0.6, 0.24, 0.12]);
    addMesh(strands, makeSculptedLock(0.22, -0.38, 0.14, 0.04, -0.02), secondaryMat, [0.6, 0.24, 0.12]);
    addMesh(strands, makeSculptedLock(0.44, -0.44, 0.16, -0.1, 0), secondaryMat, [0, 0.24, -0.56]);
  } else if (style === 'long') {
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.42,
        backBottomY: 0.18,
        thickness: 0.066,
        crownLift: 0.032,
      }),
      primaryMat,
    );

    // Organic layered back locks instead of a rigid boxy cylinder
    const backAngles = [-0.95, -0.68, -0.42, -0.16, 0.16, 0.42, 0.68, 0.95];
    for (let i = 0; i < backAngles.length; i++) {
      const a = backAngles[i];
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const r0 = 0.6;
      const r1 = 0.7;
      const r2 = 0.78;
      const geo = makeOrganicHairRibbon(
        [
          [sinA * r0, 0.34, -cosA * r0],
          [sinA * r1, -0.16, -cosA * r1],
          [sinA * r2, -0.72, -Math.max(0.6, cosA * r2)],
          [sinA * (r2 + 0.04), -1.16 - (i % 2) * 0.08, -Math.max(0.64, cosA * (r2 + 0.06))],
        ],
        {
          width: 0.34,
          midWidthScale: 1.12,
          tipWidthScale: 0.08,
          thickness: 0.14,
          waveAmp: 0.03,
          waveFreq: Math.PI * 2.2,
          wavePhase: i * 0.7,
        },
      );
      addMesh(strands, geo, i % 2 === 0 ? primaryMat : secondaryMat);
    }

    addWispyCurtainBangs(0.76);
  } else if (style === 'fade') {
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.91,
        sideBottomY: 0.54,
        backBottomY: 0.36,
        thickness: 0.044,
        crownLift: 0.015,
        faceWindowAngle: 0.92,
      }),
      secondaryMat,
    );

    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.92,
        sideBottomY: 0.87,
        backBottomY: 0.84,
        thickness: 0.078,
        crownLift: 0.055,
        faceWindowAngle: 0.95,
      }),
      primaryMat,
    );

    addMesh(strands, makeSculptedLock(0.46, 0.24, 0.24, 0.14, 0), accentMat, [0, 0.42, 0.46], [0.55, 0, 0]);
    addMesh(strands, makeSculptedLock(0.34, 0.2, 0.2, 0.1, -0.06), primaryMat, [-0.24, 0.42, 0.4], [0.48, -0.2, 0.18]);
    addMesh(strands, makeSculptedLock(0.34, 0.2, 0.2, 0.1, 0.06), primaryMat, [0.24, 0.42, 0.4], [0.48, 0.2, -0.18]);
  } else if (style === 'messyAnime') {
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.88,
        sideBottomY: 0.44,
        backBottomY: 0.2,
        thickness: 0.066,
        crownLift: 0.032,
      }),
      secondaryMat,
    );

    const bangs: Array<{
      pos: [number, number, number];
      w: number;
      len: number;
      d: number;
      bz: number;
      bx: number;
      mat: THREE.Material;
    }> = [
      { pos: [0.02, 0.45, 0.56], w: 0.2, len: -0.25, d: 0.12, bz: 0.1, bx: -0.04, mat: accentMat },
      { pos: [-0.16, 0.45, 0.54], w: 0.22, len: -0.24, d: 0.12, bz: 0.1, bx: -0.08, mat: primaryMat },
      { pos: [0.18, 0.45, 0.54], w: 0.22, len: -0.24, d: 0.12, bz: 0.1, bx: 0.08, mat: primaryMat },
      { pos: [-0.34, 0.42, 0.48], w: 0.24, len: -0.27, d: 0.13, bz: 0.08, bx: -0.1, mat: accentMat },
      { pos: [0.35, 0.42, 0.47], w: 0.24, len: -0.27, d: 0.13, bz: 0.08, bx: 0.1, mat: primaryMat },
      { pos: [-0.54, 0.32, 0.34], w: 0.22, len: -0.52, d: 0.14, bz: 0.06, bx: -0.05, mat: secondaryMat },
      { pos: [0.54, 0.32, 0.34], w: 0.22, len: -0.52, d: 0.14, bz: 0.06, bx: 0.05, mat: secondaryMat },
      { pos: [-0.61, 0.24, 0.14], w: 0.22, len: -0.5, d: 0.14, bz: 0.02, bx: -0.06, mat: primaryMat },
      { pos: [0.61, 0.24, 0.14], w: 0.22, len: -0.5, d: 0.14, bz: 0.02, bx: 0.06, mat: primaryMat },
    ];
    for (const b of bangs) {
      addMesh(strands, makeSculptedLock(b.w, b.len, b.d, b.bz, b.bx), b.mat, b.pos);
    }

    const crownTufts: Array<{
      pos: [number, number, number];
      rot: [number, number, number];
      w: number;
      len: number;
      d: number;
      bz: number;
      bx?: number;
      mat: THREE.Material;
    }> = [
      { pos: [-0.22, 0.5, 0.22], rot: [0.32, -0.28, 0.62], w: 0.3, len: 0.36, d: 0.16, bz: 0.08, mat: accentMat },
      { pos: [0.22, 0.5, 0.22], rot: [0.32, 0.28, -0.62], w: 0.3, len: 0.36, d: 0.16, bz: 0.08, mat: primaryMat },
      { pos: [-0.46, 0.36, 0.06], rot: [0.1, -0.2, 1.02], w: 0.3, len: 0.38, d: 0.15, bz: 0.04, mat: accentMat },
      { pos: [0.46, 0.36, 0.06], rot: [0.1, 0.2, -1.02], w: 0.3, len: 0.38, d: 0.15, bz: 0.04, mat: primaryMat },
      { pos: [-0.54, 0.16, -0.14], rot: [-0.18, -0.35, 1.24], w: 0.28, len: 0.36, d: 0.15, bz: -0.04, mat: secondaryMat },
      { pos: [0.54, 0.16, -0.14], rot: [-0.18, 0.35, -1.24], w: 0.28, len: 0.36, d: 0.15, bz: -0.04, mat: secondaryMat },
      { pos: [-0.24, 0.5, -0.22], rot: [-0.56, -0.26, 0.44], w: 0.32, len: 0.4, d: 0.16, bz: -0.08, mat: primaryMat },
      { pos: [0.24, 0.5, -0.22], rot: [-0.56, 0.26, -0.44], w: 0.32, len: 0.4, d: 0.16, bz: -0.08, mat: primaryMat },
      { pos: [0, 0.42, -0.46], rot: [-0.92, 0, 0], w: 0.38, len: 0.42, d: 0.16, bz: -0.08, mat: secondaryMat },
      { pos: [-0.36, 0.24, -0.46], rot: [-0.88, -0.42, 0.58], w: 0.3, len: 0.38, d: 0.15, bz: -0.06, mat: secondaryMat },
      { pos: [0.36, 0.24, -0.46], rot: [-0.88, 0.42, -0.58], w: 0.3, len: 0.38, d: 0.15, bz: -0.06, mat: secondaryMat },
      { pos: [0, 0.04, -0.6], rot: [0, 0, 0], w: 0.34, len: -0.42, d: 0.14, bz: -0.08, mat: secondaryMat },
      { pos: [-0.34, 0.06, -0.52], rot: [0, 0, 0], w: 0.28, len: -0.4, d: 0.14, bz: -0.06, bx: -0.06, mat: secondaryMat },
      { pos: [0.34, 0.06, -0.52], rot: [0, 0, 0], w: 0.28, len: -0.4, d: 0.14, bz: -0.06, bx: 0.06, mat: secondaryMat },
    ];
    for (const t of crownTufts) {
      addMesh(strands, makeSculptedLock(t.w, t.len, t.d, t.bz, t.bx ?? 0), t.mat, t.pos, t.rot);
    }
  } else if (style === 'longWavy') {
    // ------------------------------------------------------------------
    // GIRL HAIRSTYLE 1: LONG WAVY SILK (Lush multi-tier S-waves + curtain bangs)
    // ------------------------------------------------------------------
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.42,
        backBottomY: 0.2,
        thickness: 0.064,
        crownLift: 0.032,
      }),
      primaryMat,
    );
    addPartedCrownLift(0.01);

    // Inner deep layer (gives thick realistic density behind neck & shoulders)
    const innerCount = 11;
    for (let i = 0; i < innerCount; i++) {
      const t = i / (innerCount - 1);
      const a = THREE.MathUtils.lerp(-1.22, 1.22, t); // sweeps cleanly behind ears
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const isSide = Math.abs(a) > 0.88;
      const len = isSide ? -1.24 : -1.52 - Math.cos(a) * 0.14;
      const zClear = Math.max(0.62, cosA * 0.78);
      const xTip = sinA * (isSide ? 0.74 : 0.86);

      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [sinA * 0.56, 0.36, -cosA * 0.56],
            [sinA * 0.68, -0.14, -Math.max(0.28, cosA * 0.68)],
            [sinA * 0.76, len * 0.56, -zClear],
            [xTip, len, -(zClear + 0.1)],
          ],
          {
            width: 0.31,
            midWidthScale: 1.15,
            tipWidthScale: 0.04,
            thickness: 0.14,
            lengthSegs: 18,
            waveAmp: 0.065,
            waveFreq: Math.PI * 3.1,
            wavePhase: i * 0.85,
            swayAmp: 0.035,
          },
        ),
        secondaryMat,
      );
    }

    // Outer silky glossy wave ribbons (offset phase & feathered tips for airy salon volume)
    const outerCount = 12;
    for (let i = 0; i < outerCount; i++) {
      const t = i / (outerCount - 1);
      const a = THREE.MathUtils.lerp(-1.32, 1.32, t);
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const isSide = Math.abs(a) > 0.96;
      const len = isSide ? -1.12 : -1.4 - Math.cos(a) * 0.16;
      const zMid = Math.max(isSide ? 0.14 : 0.68, cosA * 0.78);
      const zTip = Math.max(isSide ? 0.22 : 0.76, cosA * 0.88);

      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [sinA * 0.42, 0.48, -cosA * 0.44],
            [sinA * 0.69, 0.04, -cosA * 0.68],
            [sinA * 0.78, len * 0.52, -zMid],
            [sinA * 0.84, len, -zTip],
          ],
          {
            width: 0.27,
            midWidthScale: 1.14,
            tipWidthScale: 0.025,
            thickness: 0.125,
            lengthSegs: 20,
            waveAmp: 0.085,
            waveFreq: Math.PI * 3.4,
            wavePhase: i * 1.15 + 0.5,
            swayAmp: 0.045,
          },
        ),
        i % 3 === 0 ? accentMat : primaryMat,
      );
    }

    // Soft wavy shoulder-draping front-side locks resting gently near collarbones (outside eyes & torso)
    for (const side of [-1, 1] as const) {
      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [side * 0.54, 0.32, 0.22],
            [side * 0.68, -0.18, 0.26],
            [side * 0.72, -0.66, 0.36],
            [side * 0.64, -1.04, 0.48],
          ],
          {
            width: 0.24,
            midWidthScale: 1.1,
            tipWidthScale: 0.02,
            thickness: 0.11,
            lengthSegs: 18,
            waveAmp: 0.06,
            waveFreq: Math.PI * 3.0,
            wavePhase: side > 0 ? 0.4 : 1.8,
          },
        ),
        accentMat,
      );
    }

    addWispyCurtainBangs(0.68);
  } else if (style === 'highPonytail') {
    // ------------------------------------------------------------------
    // GIRL HAIRSTYLE 2: HIGH PONYTAIL (Sleek brushed-back crown + bouncy multi-strand cascade)
    // ------------------------------------------------------------------
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.9,
        sideBottomY: 0.5,
        backBottomY: 0.3,
        thickness: 0.058,
        crownLift: 0.025,
      }),
      primaryMat,
    );

    // Subtle sleek brushed-back gathering ribbons sweeping toward the high ponytail crown anchor
    for (const side of [-1, 1] as const) {
      addMesh(
        scalp,
        makeOrganicHairRibbon(
          [
            [side * 0.46, 0.98, 0.24],
            [side * 0.56, 1.04, -0.14],
            [side * 0.18, 1.06, -0.54],
          ],
          {
            width: 0.26,
            midWidthScale: 1.05,
            tipWidthScale: 0.5,
            thickness: 0.09,
            lengthSegs: 10,
          },
        ),
        accentMat,
      );
    }

    // High ponytail anchor & plush double-ring satin scrunchie + wrapped hair cuff
    const tieAnchor: [number, number, number] = [0, 0.44, -0.58];
    addMesh(strands, new THREE.TorusGeometry(0.17, 0.065, 14, 24), tieMat, tieAnchor, [1.18, 0, 0]);
    addMesh(strands, new THREE.TorusGeometry(0.15, 0.042, 12, 22), secondaryMat, [0, 0.47, -0.62], [1.15, 0, 0]);

    // 14 layered arching wavy ponytail ribbons bursting up & cascading down the back
    const tailStrands = 14;
    for (let i = 0; i < tailStrands; i++) {
      const ringT = i / tailStrands;
      const ang = ringT * Math.PI * 2;
      const isOuter = i % 2 === 0;
      const spreadX = Math.sin(ang) * (isOuter ? 0.38 : 0.2);
      const liftY = Math.cos(ang) * (isOuter ? 0.14 : 0.07);
      const depthOut = isOuter ? 0.46 : 0.28;
      const tailEndY = isOuter ? -1.16 - (i % 3) * 0.1 : -1.26 - (i % 2) * 0.08;

      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [Math.sin(ang) * 0.08, 0.46 + Math.cos(ang) * 0.05, -0.6],
            [spreadX * 0.55, 0.62 + liftY, -0.78 - depthOut * 0.35],
            [spreadX * 1.08, 0.08 + liftY * 0.4, -0.84 - depthOut * 0.65],
            [spreadX * 0.92, tailEndY * 0.55, -0.76 - depthOut * 0.52],
            [spreadX * 0.65, tailEndY, -0.82 - depthOut * 0.38],
          ],
          {
            width: isOuter ? 0.25 : 0.28,
            midWidthScale: 1.24,
            tipWidthScale: 0.025,
            thickness: isOuter ? 0.11 : 0.13,
            lengthSegs: 20,
            waveAmp: isOuter ? 0.075 : 0.045,
            waveFreq: Math.PI * 3.0,
            wavePhase: i * 0.9,
            swayAmp: 0.035,
            outwardHint: new THREE.Vector3(Math.sin(ang) * 0.6, 0.2, -0.85).normalize(),
          },
        ),
        i % 3 === 0 ? accentMat : isOuter ? primaryMat : secondaryMat,
      );
    }

    addWispyCurtainBangs(0.56);
  } else if (style === 'twinTails') {
    // ------------------------------------------------------------------
    // GIRL HAIRSTYLE 3: TWIN PIGTAILS (High bouncy wavy twin cascades + satin ties)
    // ------------------------------------------------------------------
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.46,
        backBottomY: 0.24,
        thickness: 0.062,
        crownLift: 0.03,
      }),
      primaryMat,
    );
    addPartedCrownLift(0.01);

    for (const side of [-1, 1] as const) {
      // Sculpted satin scrunchie + hair cuff perched symmetrically on upper side-back crown
      const tiePos: [number, number, number] = [side * 0.56, 0.34, -0.24];
      addMesh(strands, new THREE.TorusGeometry(0.145, 0.055, 14, 22), tieMat, tiePos, [0.3, side * 0.42, side * 1.15]);
      addMesh(
        strands,
        new THREE.TorusGeometry(0.125, 0.036, 10, 20),
        secondaryMat,
        [side * 0.6, 0.36, -0.26],
        [0.3, side * 0.42, side * 1.15],
      );

      // 10 bouncy wavy ribbons per pigtail flaring out gracefully & curling softly at tips
      const strandsPerTail = 10;
      for (let i = 0; i < strandsPerTail; i++) {
        const ang = (i / strandsPerTail) * Math.PI * 2;
        const isOuter = i % 2 === 0;
        const rad = isOuter ? 0.22 : 0.12;
        const dz = Math.cos(ang) * rad;
        const dy = Math.sin(ang) * rad * 0.65;
        const tailLen = isOuter ? -1.04 - (i % 3) * 0.09 : -1.16 - (i % 2) * 0.08;

        addMesh(
          strands,
          makeOrganicHairRibbon(
            [
              [side * 0.56, 0.35 + dy * 0.3, -0.24 + dz * 0.3],
              [side * (0.84 + rad * 0.5), 0.42 + dy * 0.8, -0.34 + dz * 0.7],
              [side * (1.02 + rad * 0.7), -0.1 + dy * 0.4, -0.42 + dz * 0.95],
              [side * (0.98 + rad * 0.4), tailLen * 0.62, -0.44 + dz * 0.85],
              [side * (0.86 + rad * 0.25), tailLen, -0.38 + dz * 0.6],
            ],
            {
              width: isOuter ? 0.22 : 0.24,
              midWidthScale: 1.2,
              tipWidthScale: 0.025,
              thickness: isOuter ? 0.1 : 0.12,
              lengthSegs: 18,
              waveAmp: isOuter ? 0.068 : 0.042,
              waveFreq: Math.PI * 3.2,
              wavePhase: i * 0.95 + (side > 0 ? 0 : 1.4),
              swayAmp: 0.032,
              outwardHint: new THREE.Vector3(side * 0.85, 0.15, -0.45 + Math.cos(ang) * 0.4).normalize(),
            },
          ),
          i % 3 === 0 ? accentMat : isOuter ? primaryMat : secondaryMat,
        );
      }
    }

    addWispyCurtainBangs(0.54);
  } else if (style === 'sleekBob') {
    // ------------------------------------------------------------------
    // GIRL HAIRSTYLE 4: LAYERED BOB (Salon chin-length inward C-curl silhouette)
    // ------------------------------------------------------------------
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.44,
        backBottomY: 0.24,
        thickness: 0.064,
        crownLift: 0.034,
      }),
      primaryMat,
    );
    addPartedCrownLift(0.015);

    // 18 overlapping C-curl salon bob ribbons swelling softly at cheeks & tucking smoothly toward chin/nape
    const bobCount = 18;
    for (let i = 0; i < bobCount; i++) {
      const t = i / (bobCount - 1);
      // Sweeps from right cheekbone (-1.92 rad from -Z -> ~70° front-right) all around back to left cheekbone
      const a = THREE.MathUtils.lerp(-1.82, 1.82, t);
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const isFrontSide = Math.abs(a) > 1.22;
      const bottomY = isFrontSide ? -0.58 : -0.5 - Math.cos(a * 0.7) * 0.06;
      const isOuter = i % 2 === 0;
      const bulgeR = isOuter ? 0.73 : 0.68;
      const tuckR = isOuter ? 0.61 : 0.58;

      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [sinA * 0.46, 0.48, -cosA * 0.46],
            [sinA * 0.68, 0.14, -cosA * 0.68],
            [sinA * bulgeR, -0.24, -cosA * bulgeR],
            [sinA * tuckR, bottomY, -cosA * tuckR],
          ],
          {
            width: isOuter ? 0.24 : 0.27,
            midWidthScale: 1.15,
            tipWidthScale: 0.14,
            thickness: isOuter ? 0.11 : 0.13,
            lengthSegs: 16,
            waveAmp: 0.016,
            waveFreq: Math.PI * 1.8,
            wavePhase: i * 0.6,
          },
        ),
        i % 3 === 0 ? accentMat : isOuter ? primaryMat : secondaryMat,
      );
    }

    // Feathered chin-hugging inner C-curl side-swept bangs (cleanly above eyebrows & outside eyes)
    addMesh(
      strands,
      makeOrganicHairRibbon(
        [
          [-0.16, 0.5, 0.48],
          [0.06, 0.42, 0.64],
          [0.3, 0.3, 0.6],
          [0.52, 0.19, 0.44],
        ],
        {
          width: 0.24,
          midWidthScale: 1.1,
          tipWidthScale: 0.05,
          thickness: 0.09,
          lengthSegs: 12,
          outwardHint: new THREE.Vector3(0.28, 0.14, 0.94).normalize(),
        },
      ),
      accentMat,
    );
    addMesh(
      strands,
      makeOrganicHairRibbon(
        [
          [-0.22, 0.49, 0.48],
          [-0.4, 0.38, 0.56],
          [-0.56, 0.2, 0.42],
        ],
        {
          width: 0.2,
          midWidthScale: 1.05,
          tipWidthScale: 0.05,
          thickness: 0.085,
          lengthSegs: 10,
          outwardHint: new THREE.Vector3(-0.5, 0.12, 0.85).normalize(),
        },
      ),
      primaryMat,
    );
  } else if (style === 'spaceBuns') {
    // ------------------------------------------------------------------
    // GIRL HAIRSTYLE 5: SPACE BUNS & WAVES (Twisted spiral buns + half-down waves)
    // ------------------------------------------------------------------
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.44,
        backBottomY: 0.2,
        thickness: 0.064,
        crownLift: 0.028,
      }),
      primaryMat,
    );
    addPartedCrownLift(0.005);

    // Twin sculpted coiled spiral space buns perched on upper crown
    addTwistedBun([-0.44, 0.6, -0.08], 0.28, 0.38);
    addTwistedBun([0.44, 0.6, -0.08], 0.28, -0.38);

    // Half-down wavy hair flowing cleanly behind shoulders
    const waveCount = 12;
    for (let i = 0; i < waveCount; i++) {
      const t = i / (waveCount - 1);
      const a = THREE.MathUtils.lerp(-1.26, 1.26, t);
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const isOuter = i % 2 === 0;
      const len = -1.08 - Math.cos(a) * 0.16 - (i % 2) * 0.08;
      const zClear = Math.max(0.62, cosA * 0.78);

      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [sinA * 0.58, 0.28, -cosA * 0.58],
            [sinA * 0.68, -0.14, -Math.max(0.32, cosA * 0.68)],
            [sinA * 0.75, len * 0.56, -zClear],
            [sinA * 0.8, len, -(zClear + 0.09)],
          ],
          {
            width: isOuter ? 0.26 : 0.3,
            midWidthScale: 1.14,
            tipWidthScale: 0.03,
            thickness: 0.125,
            lengthSegs: 18,
            waveAmp: isOuter ? 0.075 : 0.05,
            waveFreq: Math.PI * 3.0,
            wavePhase: i * 1.05,
            swayAmp: 0.035,
          },
        ),
        i % 3 === 0 ? accentMat : isOuter ? primaryMat : secondaryMat,
      );
    }

    addWispyCurtainBangs(0.64);
  } else if (style === 'sideBraid') {
    // ------------------------------------------------------------------
    // GIRL HAIRSTYLE 6: SIDE BRAID (Swept crown + woven 3-strand herringbone braid over shoulder)
    // ------------------------------------------------------------------
    addMesh(
      scalp,
      createConformalHairCap({
        frontHairlineY: 0.89,
        sideBottomY: 0.45,
        backBottomY: 0.22,
        thickness: 0.064,
        crownLift: 0.032,
      }),
      primaryMat,
    );
    addPartedCrownLift(0.01);

    // Sweeping back ribbons gathering diagonally from right-back nape across to left-side braid root (+X)
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const startY = THREE.MathUtils.lerp(0.36, -0.1, f);
      const startX = THREE.MathUtils.lerp(-0.56, -0.18, f);
      const startZ = -Math.sqrt(Math.max(0.06, 0.63 * 0.63 - startX * startX));
      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [startX, startY, startZ],
            [0.02, startY - 0.22, -0.66],
            [0.38, -0.22 - f * 0.06, -0.54],
          ],
          {
            width: 0.26,
            midWidthScale: 1.1,
            tipWidthScale: 0.45,
            thickness: 0.11,
            lengthSegs: 12,
          },
        ),
        i % 2 === 0 ? primaryMat : secondaryMat,
      );
    }

    // Smooth 3D path draping around left neck, gliding OVER left collarbone (+X), down front-left chest (z=+0.60 > +0.50)
    const braidCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.36, -0.18, -0.54),
        new THREE.Vector3(0.58, -0.44, -0.18),
        new THREE.Vector3(0.57, -0.66, 0.28),
        new THREE.Vector3(0.49, -0.96, 0.58),
        new THREE.Vector3(0.44, -1.26, 0.62),
      ],
      false,
      'centripetal',
    );

    // Build 16 interleaved left/right woven chevron plaits along the braid spine
    const plaitCount = 16;
    const upRef = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const sideVec = new THREE.Vector3();
    const outVec = new THREE.Vector3();
    const plaitPos = new THREE.Vector3();
    const plaitEnd = new THREE.Vector3();

    for (let i = 0; i < plaitCount; i++) {
      const t = i / (plaitCount - 1);
      const side = i % 2 === 0 ? -1 : 1;
      braidCurve.getPoint(t, plaitPos);
      braidCurve.getTangent(t, tangent).normalize();

      // Local outward normal away from torso/neck center
      outVec.set(plaitPos.x, 0.12, plaitPos.z).normalize();
      outVec.addScaledVector(tangent, -outVec.dot(tangent)).normalize();
      sideVec.crossVectors(tangent, outVec).normalize();

      // Taper braid smoothly from plump crown root to delicate tied end
      const taper = THREE.MathUtils.lerp(1.08, 0.56, t);
      const segW = 0.155 * taper;
      const segLen = 0.21 * taper;

      // Each chevron plait arches diagonally across the center spine from outer side toward center-down
      const p0 = plaitPos.clone().addScaledVector(sideVec, side * segW * 0.72).addScaledVector(tangent, -segLen * 0.22);
      const pMid = plaitPos
        .clone()
        .addScaledVector(sideVec, side * segW * 0.34)
        .addScaledVector(outVec, 0.055 * taper)
        .addScaledVector(tangent, segLen * 0.25);
      plaitEnd.copy(plaitPos).addScaledVector(sideVec, -side * segW * 0.26).addScaledVector(tangent, segLen * 0.72);

      const plaitGeo = makeOrganicHairRibbon(
        [
          [p0.x, p0.y, p0.z],
          [pMid.x, pMid.y, pMid.z],
          [plaitEnd.x, plaitEnd.y, plaitEnd.z],
        ],
        {
          width: segW * 1.15,
          midWidthScale: 1.16,
          tipWidthScale: 0.42,
          thickness: 0.125 * taper,
          lengthSegs: 8,
          radialSegs: 8,
          outwardHint: outVec.clone(),
        },
      );
      addMesh(strands, plaitGeo, i % 3 === 0 ? accentMat : side < 0 ? primaryMat : secondaryMat);
    }

    // Satin ribbon tie at bottom of braid + soft feathered tassel tip
    const tiePt = braidCurve.getPoint(0.98);
    const tieTan = braidCurve.getTangent(0.98).normalize();
    const tieQuat = new THREE.Quaternion().setFromUnitVectors(upRef, tieTan);
    const tieEuler = new THREE.Euler().setFromQuaternion(tieQuat);
    addMesh(
      strands,
      new THREE.TorusGeometry(0.085, 0.032, 12, 20),
      tieMat,
      [tiePt.x, tiePt.y, tiePt.z],
      [tieEuler.x + Math.PI / 2, tieEuler.y, tieEuler.z],
    );

    // 4 wispy feathered tassel locks fanning gently below the braid tie
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.4;
      const dx = Math.cos(ang) * 0.08;
      const dz = Math.sin(ang) * 0.06;
      addMesh(
        strands,
        makeOrganicHairRibbon(
          [
            [tiePt.x, tiePt.y, tiePt.z],
            [tiePt.x + dx * 0.8, tiePt.y - 0.14, tiePt.z + 0.03 + dz * 0.8],
            [tiePt.x + dx * 1.4, tiePt.y - 0.28 - (k % 2) * 0.04, tiePt.z + 0.02 + dz],
          ],
          {
            width: 0.11,
            midWidthScale: 1.05,
            tipWidthScale: 0.02,
            thickness: 0.06,
            lengthSegs: 10,
            outwardHint: new THREE.Vector3(0.4, 0, 0.92).normalize(),
          },
        ),
        k % 2 === 0 ? accentMat : primaryMat,
      );
    }

    addWispyCurtainBangs(0.6);
  }

  return { scalp, strands };
}

/**
 * Builds sleek brushed-silver & matte-charcoal over-ear studio headphones
 * sized to hug the Roblox R15 head cleanly over the conformal hair shell.
 */
export function buildHeadphonesMeshGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'HeadphonesAccessory';

  const bandMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    roughness: 0.3,
    metalness: 0.72,
  });
  const cupShellMat = new THREE.MeshStandardMaterial({
    color: '#6b7280',
    roughness: 0.34,
    metalness: 0.68,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: '#181a20',
    roughness: 0.88,
    metalness: 0.04,
  });

  // Curved metallic headband arcing cleanly above the conformal hair crown
  const bandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.68, 0.48, -0.02),
    new THREE.Vector3(-0.72, 0.91, -0.04),
    new THREE.Vector3(-0.48, 1.22, -0.04),
    new THREE.Vector3(0, 1.3, -0.04),
    new THREE.Vector3(0.48, 1.22, -0.04),
    new THREE.Vector3(0.72, 0.91, -0.04),
    new THREE.Vector3(0.68, 0.48, -0.02),
  ]);
  const bandGeo = new THREE.TubeGeometry(bandCurve, 32, 0.055, 10, false);
  const bandMesh = new THREE.Mesh(bandGeo, bandMat);
  bandMesh.castShadow = true;
  bandMesh.userData.jointId = 'head';
  group.add(bandMesh);

  // Soft dark under-padding along top arch
  const padCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.4, 1.19, -0.04),
    new THREE.Vector3(0, 1.255, -0.04),
    new THREE.Vector3(0.4, 1.19, -0.04),
  ]);
  const padGeo = new THREE.TubeGeometry(padCurve, 16, 0.048, 8, false);
  const padMesh = new THREE.Mesh(padGeo, cushionMat);
  padMesh.userData.jointId = 'head';
  group.add(padMesh);

  // Left & Right over-ear housings + cushions
  for (const side of [-1, 1] as const) {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(side * 0.66, 0.48, -0.02);
    cupGroup.rotation.z = side * 0.08;

    // Outer silver earcup shell
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 24), cupShellMat);
    shell.rotation.z = Math.PI / 2;
    shell.position.x = side * 0.05;
    shell.castShadow = true;
    shell.userData.jointId = 'head';
    cupGroup.add(shell);

    // Outer metallic accent cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.04, 20), bandMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = side * 0.13;
    cap.userData.jointId = 'head';
    cupGroup.add(cap);

    // Soft dark leatherette cushion ring against head/hair
    const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.075, 12, 24), cushionMat);
    cushion.rotation.y = Math.PI / 2;
    cushion.position.x = -side * 0.03;
    cushion.userData.jointId = 'head';
    cupGroup.add(cushion);

    group.add(cupGroup);
  }

  return group;
}