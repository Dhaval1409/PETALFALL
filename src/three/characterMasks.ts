import * as THREE from 'three';

export type SquidGuardRank = 'squidGuardCircle' | 'squidGuardTriangle' | 'squidGuardSquare';

export interface MaskBuildContext {
  group: THREE.Group;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  texs: THREE.Texture[];
}

const MASK_CENTER_Y = 0.56;
const MASK_CENTER_Z = 0.14;
const MASK_BASE_RADIUS = 0.61;

/**
 * Creates a smooth tapered tube along any 3D curve (ideal for sculpted eyebrows,
 * Salvador Dalí curled moustache tips, and eyelid rims) with proper smooth normals.
 */
function createTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusAt: (t: number) => number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);
    const r = Math.max(0.0015, radiusAt(t));

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const vx = p.x + r * (cos * n.x + sin * b.x);
      const vy = p.y + r * (cos * n.y + sin * b.y);
      const vz = p.z + r * (cos * n.z + sin * b.z);
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegments);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const bIdx = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, bIdx, d);
      indices.push(bIdx, c, d);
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
 * Builds a tailored, genuinely OPEN-FRONT cloth jumpsuit hood that wraps the
 * top, back, sides, and neck seamlessly while leaving the front face aperture
 * completely open so masks sit cleanly framed inside the rolled fabric rim with
 * zero clipping and zero floating geometry.
 */
function addSculptedOpenHood(
  ctx: MaskBuildContext,
  hoodHex: number,
  innerShadeHex: number,
  trimHex: number,
): void {
  const { group, trackGeo, trackMat } = ctx;

  const outerClothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: hoodHex,
      roughness: 0.78,
      metalness: 0.03,
      side: THREE.FrontSide,
    }),
  );
  const innerClothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: innerShadeHex,
      roughness: 0.92,
      metalness: 0.01,
      side: THREE.BackSide,
    }),
  );
  const rimClothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.74,
      metalness: 0.04,
    }),
  );
  const balaclavaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x07080b,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );

  // Open-front spherical cowl: thetaStart = 0.295 * PI leaves the +Z front completely open!
  const buildCowlGeo = (radius: number) => {
    const geo = new THREE.SphereGeometry(radius, 34, 24, 0, Math.PI * 2, Math.PI * 0.295, Math.PI * 0.705);
    // Rotate +PI/2 around X so the open north pole faces straight forward (+Z)
    geo.rotateX(Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Gentle vertical oval proportion & natural tailored cloth hood silhouette
      x *= 1.02;
      y *= 1.06;

      // Subtle central crown cloth seam peak along top-back of hood
      if (y > 0.22 && z < 0.34) {
        const seamRidge = Math.exp(-(x * x) / 0.045) * Math.min(1, (y - 0.22) * 2.2);
        y += seamRidge * 0.032;
        z -= seamRidge * 0.015;
      }

      // Natural slight flare toward the lower back collar drape
      if (y < -0.18 && z < 0.15) {
        const drape = Math.min(1, (-y - 0.18) / 0.48);
        x *= 1 + drape * 0.06;
        z -= drape * 0.045;
      }

      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const outerCowl = new THREE.Mesh(trackGeo(buildCowlGeo(0.73)), outerClothMat);
  outerCowl.position.set(0, 0.57, -0.02);
  outerCowl.castShadow = true;
  outerCowl.receiveShadow = true;
  group.add(outerCowl);

  const innerCowl = new THREE.Mesh(trackGeo(buildCowlGeo(0.695)), innerClothMat);
  innerCowl.position.set(0, 0.57, -0.02);
  innerCowl.receiveShadow = true;
  group.add(innerCowl);

  // Thick rolled cloth hem rim framing the front mask aperture seamlessly (z = 0.425)
  const hoodRimGeo = trackGeo(new THREE.TorusGeometry(0.562, 0.068, 14, 40));
  const rimPos = hoodRimGeo.attributes.position;
  for (let i = 0; i < rimPos.count; i++) {
    let x = rimPos.getX(i);
    const y = rimPos.getY(i);
    const z = rimPos.getZ(i);
    // Match the slight tapered jawline oval of the masks so there is zero gap
    if (y < 0) {
      x *= 1 - 0.065 * Math.min(1, -y / 0.58);
    }
    rimPos.setXYZ(i, x * 1.01, y * 1.06, z * 0.86);
  }
  rimPos.needsUpdate = true;
  hoodRimGeo.computeVertexNormals();
  const hoodRim = new THREE.Mesh(hoodRimGeo, rimClothMat);
  hoodRim.position.set(0, 0.57, 0.415);
  hoodRim.castShadow = true;
  hoodRim.receiveShadow = true;
  group.add(hoodRim);

  // Tailored neck gaiter + lower collar hem tucked cleanly behind the mask chin & hood rim
  const neckGaiter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.55, 0.61, 0.34, 28)),
    outerClothMat,
  );
  neckGaiter.position.set(0, 0.11, -0.09);
  neckGaiter.scale.set(1.02, 1.0, 0.88);
  neckGaiter.castShadow = true;
  neckGaiter.receiveShadow = true;
  group.add(neckGaiter);

  const collarHem = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.585, 0.046, 10, 28)), rimClothMat);
  collarHem.rotation.x = Math.PI / 2;
  collarHem.position.set(0, -0.04, -0.09);
  collarHem.scale.set(1.02, 0.88, 1.0);
  collarHem.receiveShadow = true;
  group.add(collarHem);

  // Pitch-dark inner balaclava sock tightly enclosing the Roblox head behind the mask
  // so no skin, hair, or face decal can ever show through eye cutouts or side angles
  const balaclava = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.585, 22, 18)),
    balaclavaMat,
  );
  balaclava.position.set(0, 0.55, -0.02);
  balaclava.scale.set(1.0, 1.02, 0.99);
  group.add(balaclava);
}

// =============================================================================
// 1. SQUID GAME PINK GUARD — MATTE BLACK GEOMETRIC MASK (CIRCLE / TRIANGLE / SQUARE)
// =============================================================================

/**
 * Evaluates the exact 3D sculpted surface of the Squid Game guard fencing mask
 * in mask-local coordinates (centered at x=0, y=0; returned z is relative to MASK_CENTER_Z).
 * Used identically for the base shell, perimeter bezel, horizontal hinge seam,
 * and raised 3D white geometric rank symbol so every part locks together with zero floating.
 */
function evalGuardMaskZ(x: number, y: number): number {
  const jawTaper = y < 0 ? 1 - 0.105 * Math.min(1, -y / 0.54) : 1;
  const nx = x / jawTaper;
  const ny = y / 1.08;
  const r2 = nx * nx + ny * ny;
  const R = MASK_BASE_RADIUS;
  let z = Math.sqrt(Math.max(0.012, R * R - Math.min(R * R - 0.012, r2)));

  // Authentic sleek visor flattening on the central upper-front symbol plane
  z -= 0.024 * Math.exp(-r2 / 0.13);

  // Signature horizontal two-piece hinged guard mask crease across lower-mid face
  const seamDist = (y + 0.115) / 0.024;
  z -= 0.015 * Math.exp(-(seamDist * seamDist));

  // Subtle chin ridge forward contour below the hinge seam
  if (y < -0.14) {
    const chinFactor = Math.exp(-((x * x) / 0.09 + ((y + 0.30) * (y + 0.30)) / 0.032));
    z += 0.014 * chinFactor;
  }

  return z;
}

function createGuardMaskTextures(rank: SquidGuardRank): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Deep matte tactical charcoal-black base with subtle radial vignette
  const bg = ctx.createRadialGradient(256, 236, 30, 256, 256, 275);
  bg.addColorStop(0, '#181a20');
  bg.addColorStop(0.68, '#111217');
  bg.addColorStop(1, '#090a0d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Authentic fine perforated tactical fencing-mesh micro-grid
  const step = 10;
  for (let py = 6; py < size - 6; py += step) {
    const rowOffset = ((py / step) % 2) * (step * 0.5);
    for (let px = 6 + rowOffset; px < size - 6; px += step) {
      // Dark recessed micro-hole
      ctx.fillStyle = '#07080b';
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Subtle rim specular micro-dot
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(px - 1, py - 3, 2, 1);

      bctx.fillStyle = '#383838';
      bctx.beginPath();
      bctx.arc(px, py, 2.4, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  // Horizontal hinged seam shadow right at y = -0.115 -> py = (0.5 - (-0.115)/1.24)*512 ≈ 303
  const seamPy = Math.round((0.5 - (-0.115 / 1.24)) * size);
  ctx.fillStyle = '#040507';
  ctx.fillRect(0, seamPy - 5, size, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(0, seamPy + 5, size, 2);

  bctx.fillStyle = '#101010';
  bctx.fillRect(0, seamPy - 5, size, 10);

  // Soft dark contact-occlusion halo directly under the raised 3D white geometric rank emblem
  const symCy = Math.round((0.5 - 0.08 / 1.24) * size);
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.lineWidth = 34;
  ctx.lineJoin = 'miter';
  if (rank === 'squidGuardSquare') {
    const half = Math.round((0.145 / 1.12) * size);
    ctx.strokeRect(256 - half, symCy - half, half * 2, half * 2);
  } else if (rank === 'squidGuardTriangle') {
    const r = (0.172 / 1.12) * size;
    ctx.beginPath();
    ctx.moveTo(256, symCy - r * 1.05);
    ctx.lineTo(256 + r * 0.94, symCy + r * 0.62);
    ctx.lineTo(256 - r * 0.94, symCy + r * 0.62);
    ctx.closePath();
    ctx.stroke();
  } else {
    const r = (0.152 / 1.12) * size;
    ctx.beginPath();
    ctx.arc(256, symCy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Builds the raised 3D beveled white geometric symbol (Circle = Worker,
 * Triangle = Soldier, Square = Manager) and projects every vertex cleanly
 * onto the exact curved 3D guard mask surface with raised thickness.
 */
function buildRaisedGuardSymbolGeometry(rank: SquidGuardRank): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hole = new THREE.Path();

  const traceSubdividedPoly = (
    target: THREE.Shape | THREE.Path,
    corners: Array<[number, number]>,
    stepsPerEdge = 12,
  ) => {
    target.moveTo(corners[0][0], corners[0][1]);
    for (let c = 0; c < corners.length; c++) {
      const [x0, y0] = corners[c];
      const [x1, y1] = corners[(c + 1) % corners.length];
      for (let s = 1; s <= stepsPerEdge; s++) {
        const t = s / stepsPerEdge;
        target.lineTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      }
    }
    target.closePath();
  };

  if (rank === 'squidGuardCircle') {
    // Worker: Crisp bold hollow circle
    const outerR = 0.176;
    const innerR = 0.126;
    shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  } else if (rank === 'squidGuardTriangle') {
    // Soldier: Sharp-cornered symmetrical equilateral hollow triangle (subdivided edges hug curve!)
    const outR = 0.208;
    const inR = 0.122;
    const pts = (r: number): Array<[number, number]> => [
      [0, r * 1.06],
      [r * 0.95, -r * 0.60],
      [-r * 0.95, -r * 0.60],
    ];
    traceSubdividedPoly(shape, pts(outR), 12);
    const inn = pts(inR);
    traceSubdividedPoly(hole, [inn[0], inn[2], inn[1]], 12);
    shape.holes.push(hole);
  } else {
    // Manager: Sharp-cornered symmetrical hollow square (subdivided edges hug curve!)
    const outH = 0.168;
    const inH = 0.120;
    traceSubdividedPoly(
      shape,
      [
        [-outH, -outH],
        [outH, -outH],
        [outH, outH],
        [-outH, outH],
      ],
      12,
    );
    traceSubdividedPoly(
      hole,
      [
        [-inH, -inH],
        [-inH, inH],
        [inH, inH],
        [inH, -inH],
      ],
      12,
    );
    shape.holes.push(hole);
  }

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: rank === 'squidGuardCircle' ? 48 : 8,
  });

  // Subdivide long straight spans slightly isn't strictly needed for small 0.34 width,
  // but conforming every vertex onto the curved mask shell makes it hug the visor cleanly!
  const emblemCenterY = 0.082;
  const pos = extrudeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i) + emblemCenterY;
    const lz = pos.getZ(i);
    const baseZ = evalGuardMaskZ(lx, ly);
    // Embed back face -0.004 inside mask shell so zero gap can ever appear at grazing angles
    pos.setXYZ(i, lx, MASK_CENTER_Y + ly, MASK_CENTER_Z + baseZ + lz - 0.003);
  }
  pos.needsUpdate = true;
  extrudeGeo.computeVertexNormals();
  return extrudeGeo;
}

export function buildSquidGuardHeadpiece(ctx: MaskBuildContext, rank: SquidGuardRank): void {
  const { group, trackGeo, trackMat, texs } = ctx;

  // 1. Authentic vibrant hot-pink/magenta open-front jumpsuit hood
  addSculptedOpenHood(ctx, 0xe11d74, 0x5c0a2e, 0xd61a6d);

  // 2. Sculpted matte-black perforated 3D geometric mask shell
  const { map, bumpMap } = createGuardMaskTextures(rank);
  texs.push(map, bumpMap);

  const maskMat = trackMat(
    new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.012,
      roughness: 0.72,
      metalness: 0.16,
    }),
  );

  // High-resolution front visor cap rotated +PI/2 around X so pole faces +Z
  const shellGeo = trackGeo(new THREE.SphereGeometry(MASK_BASE_RADIUS, 44, 32, 0, Math.PI * 2, 0, Math.PI * 0.41));
  shellGeo.rotateX(Math.PI / 2);

  const pos = shellGeo.attributes.position;
  const uv = shellGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    const rawY = pos.getY(i);

    const jawTaper = rawY < 0 ? 1 - 0.105 * Math.min(1, -rawY / 0.54) : 1;
    const x = rawX * jawTaper;
    const y = rawY * 1.08;
    const z = evalGuardMaskZ(x, y);

    pos.setXYZ(i, x, MASK_CENTER_Y + y, MASK_CENTER_Z + z);
    // Distortion-free front planar UV mapping
    const u = THREE.MathUtils.clamp(0.5 + x / 1.12, 0.01, 0.99);
    const v = THREE.MathUtils.clamp(0.5 + y / 1.24, 0.01, 0.99);
    uv.setXY(i, u, v);
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  shellGeo.computeVertexNormals();

  const guardMaskMesh = new THREE.Mesh(shellGeo, maskMat);
  guardMaskMesh.castShadow = true;
  guardMaskMesh.receiveShadow = true;
  group.add(guardMaskMesh);

  // 3. Clean matte-black 3D perimeter edging bezel hugging the exact mask-to-hood seam
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0c10,
      roughness: 0.58,
      metalness: 0.24,
    }),
  );
  const rimPts: THREE.Vector3[] = [];
  const rimSegs = 40;
  for (let i = 0; i < rimSegs; i++) {
    const ang = (i / rimSegs) * Math.PI * 2;
    const rawX = Math.cos(ang) * 0.52;
    const rawY = Math.sin(ang) * 0.52;
    const jawTaper = rawY < 0 ? 1 - 0.105 * Math.min(1, -rawY / 0.54) : 1;
    const x = rawX * jawTaper;
    const y = rawY * 1.08;
    const z = evalGuardMaskZ(x, y) + 0.008;
    rimPts.push(new THREE.Vector3(x, MASK_CENTER_Y + y, MASK_CENTER_Z + z));
  }
  const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
  const rimTube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(rimCurve, 56, 0.026, 10, true)), trimMat);
  rimTube.castShadow = true;
  rimTube.receiveShadow = true;
  group.add(rimTube);

  // 4. Physical 3D horizontal hinged seam strip across mid-lower mask + twin side clasps
  const seamPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = THREE.MathUtils.lerp(-0.46, 0.46, t);
    const y = -0.115;
    const z = evalGuardMaskZ(x, y) + 0.004;
    seamPts.push(new THREE.Vector3(x, MASK_CENTER_Y + y, MASK_CENTER_Z + z));
  }
  const seamCurve = new THREE.CatmullRomCurve3(seamPts, false);
  const seamStrip = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(seamCurve, 24, 0.011, 8, false)), trimMat);
  group.add(seamStrip);

  // Twin subtle dark metallic side hinge fasteners locking the upper & lower mask plates
  const claspGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.068, 0.032));
  for (const s of [-1, 1]) {
    const cx = s * 0.465;
    const cy = -0.115;
    const cz = evalGuardMaskZ(cx, cy) + 0.008;
    const clasp = new THREE.Mesh(claspGeo, trimMat);
    clasp.position.set(cx, MASK_CENTER_Y + cy, MASK_CENTER_Z + cz);
    clasp.rotation.y = s * 0.85;
    group.add(clasp);
  }

  // 5. Raised 3D Beveled Pure-White Geometric Rank Symbol (Worker / Soldier / Manager)
  const symbolMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfafafa,
      roughness: 0.34,
      metalness: 0.04,
      emissive: 0xffffff,
      emissiveIntensity: 0.09,
    }),
  );
  const symbolMesh = new THREE.Mesh(trackGeo(buildRaisedGuardSymbolGeometry(rank)), symbolMat);
  symbolMesh.castShadow = true;
  symbolMesh.receiveShadow = true;
  group.add(symbolMesh);
}

// =============================================================================
// 2. MONEY HEIST — 3D SCULPTED CERAMIC SALVADOR DALÍ MASK + CRIMSON RED HOOD
// =============================================================================

/**
 * Evaluates the exact 3D sculpted anatomical ceramic surface of the Salvador Dalí
 * theatrical mask in mask-local coordinates (centered at x=0, y=0; returned z is
 * relative to MASK_CENTER_Z). Sculpted features include brow ridge, recessed
 * almond orbital sockets, prominent cheekbones, aristocratic nose bridge/tip/wings,
 * sculpted cupid's-bow lips, and theatrical chin.
 */
function evalDaliMaskZ(x: number, y: number): number {
  const ax = Math.abs(x);
  // Sculpted theatrical tapered jawline (narrower chin, classic elongated oval)
  const jawTaper = y < -0.02 ? 1 - 0.16 * Math.min(1, (-y - 0.02) / 0.52) : 1;
  const nx = x / jawTaper;
  const ny = y / 1.11;
  const r2 = nx * nx + ny * ny;
  const R = 0.605;
  let z = Math.sqrt(Math.max(0.012, R * R - Math.min(R * R - 0.012, r2)));

  // 1. Forehead plane & expressive high-arched brow ridge
  const browArchY = 0.215 - 0.032 * Math.pow((ax - 0.165) / 0.12, 2);
  const browRidge = Math.exp(-(((y - browArchY) / 0.048) ** 2 + ((ax - 0.165) / 0.13) ** 2));
  z += 0.032 * browRidge;

  // 2. Concave recessed almond eye sockets (real orbital 3D depth)
  const eyeDx = (ax - 0.168) / 0.098;
  const eyeDy = (y - 0.092) / 0.056;
  const eyeSocket = Math.exp(-(eyeDx * eyeDx + eyeDy * eyeDy));
  z -= 0.044 * eyeSocket;

  // Subtle sculpted upper & lower eyelid cushion rims around socket
  const lidRing = Math.exp(-Math.pow(Math.sqrt(eyeDx * eyeDx + eyeDy * eyeDy) - 0.92, 2) / 0.14);
  z += 0.014 * lidRing;

  // 3. Prominent sculpted theatrical cheekbones (zygomatic arches)
  const cheekDx = (ax - 0.222) / 0.125;
  const cheekDy = (y + 0.032) / 0.095;
  const cheekbone = Math.exp(-(cheekDx * cheekDx + cheekDy * cheekDy));
  z += 0.044 * cheekbone;

  // Subtle lower cheek hollow beneath cheekbones for dramatic theatrical shading
  const hollowDx = (ax - 0.205) / 0.11;
  const hollowDy = (y + 0.165) / 0.08;
  z -= 0.018 * Math.exp(-(hollowDx * hollowDx + hollowDy * hollowDy));

  // 4. Sculpted aristocratic nose bridge, refined nasal tip & flared nostrils
  if (y > -0.14 && y < 0.18) {
    // Nose bridge spine
    const bridgeT = THREE.MathUtils.clamp((0.125 - y) / 0.20, 0, 1);
    const bridgeWidth = 0.036 + bridgeT * 0.020;
    const bridgeProfile = Math.exp(-((ax / bridgeWidth) ** 2)) * Math.exp(-(((y - 0.015) / 0.115) ** 2));
    z += (0.030 + bridgeT * 0.026) * bridgeProfile;
  }
  // Sculpted nasal tip projection
  const tipProfile = Math.exp(-(((ax / 0.046) ** 2) + (((y + 0.068) / 0.044) ** 2)));
  z += 0.044 * tipProfile;

  // Nasal side wings (alae)
  const wingProfile = Math.exp(-((((ax - 0.054) / 0.032) ** 2) + (((y + 0.078) / 0.032) ** 2)));
  z += 0.024 * wingProfile;

  // Subtle nostril underside recesses
  const nostrilProfile = Math.exp(-((((ax - 0.03) / 0.018) ** 2) + (((y + 0.102) / 0.018) ** 2)));
  z -= 0.018 * nostrilProfile;

  // 5. Sculpted philtrum & theatrical smirk lips
  const upperLip = Math.exp(-(((ax / 0.108) ** 2) + (((y + 0.184) / 0.026) ** 2)));
  // Cupid's bow slight central dip
  const cupidsBow = 1 - 0.22 * Math.exp(-((ax / 0.022) ** 2));
  z += 0.032 * upperLip * cupidsBow;

  // Lip parting crease
  const mouthCrease = Math.exp(-(((ax / 0.105) ** 2) + (((y + 0.206) / 0.012) ** 2)));
  z -= 0.018 * mouthCrease;

  // Fuller sculpted lower lip
  const lowerLip = Math.exp(-(((ax / 0.092) ** 2) + (((y + 0.232) / 0.028) ** 2)));
  z += 0.034 * lowerLip;

  // Mentolabial groove & prominent sculpted theatrical chin
  const chinGroove = Math.exp(-(((ax / 0.085) ** 2) + (((y + 0.278) / 0.022) ** 2)));
  z -= 0.014 * chinGroove;

  const chinBoss = Math.exp(-(((ax / 0.105) ** 2) + (((y + 0.342) / 0.068) ** 2)));
  z += 0.036 * chinBoss;

  return z;
}

function createDaliCeramicTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Helper mapping mask-local (x, y) -> exact canvas pixel (px, py) matching our planar UV
  const toPx = (x: number) => (0.5 + x / 1.12) * size;
  const toPy = (y: number) => (0.5 - y / 1.24) * size;

  // Warm porcelain / glazed ceramic ivory base with subtle theatrical edge shading
  const baseGrad = ctx.createRadialGradient(256, 232, 32, 256, 256, 285);
  baseGrad.addColorStop(0, '#fffbf4');
  baseGrad.addColorStop(0.62, '#f6ede1');
  baseGrad.addColorStop(0.88, '#e6d8c7');
  baseGrad.addColorStop(1, '#cfc0ae');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Delicate hand-painted theatrical rosy Dalí cheek blush right on sculpted cheekbones
  for (const s of [-1, 1]) {
    const cx = toPx(s * 0.22);
    const cy = toPy(-0.032);
    const blush = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
    blush.addColorStop(0, 'rgba(222, 130, 114, 0.30)');
    blush.addColorStop(0.6, 'rgba(222, 130, 114, 0.12)');
    blush.addColorStop(1, 'rgba(222, 130, 114, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx, cy, 58, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle nose-bridge highlight & under-nose/nostril theatrical shadow
  const noseShade = ctx.createRadialGradient(toPx(0), toPy(-0.095), 4, toPx(0), toPy(-0.095), 34);
  noseShade.addColorStop(0, 'rgba(120, 92, 78, 0.34)');
  noseShade.addColorStop(1, 'rgba(120, 92, 78, 0)');
  ctx.fillStyle = noseShade;
  ctx.beginPath();
  ctx.arc(toPx(0), toPy(-0.095), 34, 0, Math.PI * 2);
  ctx.fill();

  // Dark recessed nostril shadows
  ctx.fillStyle = '#2d2320';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(toPx(s * 0.03), toPy(-0.098), 7, 4.5, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Recessed orbital shading & crisp almond eye-cutout darkness right under the 3D eye rims
  for (const s of [-1, 1]) {
    const ex = toPx(s * 0.168);
    const ey = toPy(0.092);

    const orbitShade = ctx.createRadialGradient(ex, ey, 14, ex, ey, 46);
    orbitShade.addColorStop(0, 'rgba(65, 52, 48, 0.42)');
    orbitShade.addColorStop(1, 'rgba(65, 52, 48, 0)');
    ctx.fillStyle = orbitShade;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 48, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pitch-dark interior eye opening
    ctx.fillStyle = '#07070b';
    ctx.beginPath();
    ctx.moveTo(ex - 36, ey + 2);
    ctx.quadraticCurveTo(ex, ey - 24, ex + 36, ey + 2);
    ctx.quadraticCurveTo(ex, ey + 20, ex - 36, ey + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle sculpted theatrical terracotta-rose lips matching exact 3D sculpted lip coords
  const lipCx = toPx(0);
  const lipUpperY = toPy(-0.184);
  const lipMidY = toPy(-0.206);
  const lipLowerY = toPy(-0.232);
  const lipHalfW = (0.105 / 1.12) * size;

  ctx.fillStyle = 'rgba(182, 102, 94, 0.56)';
  ctx.beginPath();
  ctx.moveTo(lipCx - lipHalfW, lipMidY);
  ctx.quadraticCurveTo(lipCx - lipHalfW * 0.42, lipUpperY - 8, lipCx, lipUpperY + 2);
  ctx.quadraticCurveTo(lipCx + lipHalfW * 0.42, lipUpperY - 8, lipCx + lipHalfW, lipMidY);
  ctx.quadraticCurveTo(lipCx, lipLowerY + 12, lipCx - lipHalfW, lipMidY);
  ctx.closePath();
  ctx.fill();

  // Crisp subtle smile parting line
  ctx.strokeStyle = 'rgba(84, 44, 40, 0.72)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lipCx - lipHalfW * 0.92, lipMidY);
  ctx.quadraticCurveTo(lipCx, lipMidY + 5, lipCx + lipHalfW * 0.92, lipMidY);
  ctx.stroke();

  // Subtle painted smile crease dimples at mouth corners
  ctx.strokeStyle = 'rgba(140, 108, 92, 0.25)';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(toPx(s * 0.08), toPy(-0.085));
    ctx.quadraticCurveTo(toPx(s * 0.145), toPy(-0.155), toPx(s * 0.132), toPy(-0.22));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function buildDaliMaskHeadpiece(ctx: MaskBuildContext): void {
  const { group, trackGeo, trackMat, texs } = ctx;

  // 1. Bright crimson-red open-front Money Heist jumpsuit hood
  addSculptedOpenHood(ctx, 0xdc2626, 0x5c0d0d, 0xc81e1e);

  // 2. Sculpted 3D glossy ceramic Salvador Dalí faceplate (real facial contours!)
  const ceramicTex = createDaliCeramicTexture();
  texs.push(ceramicTex);

  const ceramicMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: ceramicTex,
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      reflectivity: 0.72,
    }),
  );

  const faceGeo = trackGeo(new THREE.SphereGeometry(0.605, 52, 42, 0, Math.PI * 2, 0, Math.PI * 0.415));
  faceGeo.rotateX(Math.PI / 2);

  const pos = faceGeo.attributes.position;
  const uv = faceGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    const rawY = pos.getY(i);
    const jawTaper = rawY < -0.02 ? 1 - 0.16 * Math.min(1, (-rawY - 0.02) / 0.52) : 1;
    const x = rawX * jawTaper;
    const y = rawY * 1.11;
    const z = evalDaliMaskZ(x, y);

    pos.setXYZ(i, x, MASK_CENTER_Y + y, MASK_CENTER_Z + z);
    const u = THREE.MathUtils.clamp(0.5 + x / 1.12, 0.01, 0.99);
    const v = THREE.MathUtils.clamp(0.5 + y / 1.24, 0.01, 0.99);
    uv.setXY(i, u, v);
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  faceGeo.computeVertexNormals();

  const daliFaceMesh = new THREE.Mesh(faceGeo, ceramicMat);
  daliFaceMesh.castShadow = true;
  daliFaceMesh.receiveShadow = true;
  group.add(daliFaceMesh);

  // 3. Glossy jet-black sculpted facial features material (eyelid rims, eyebrows, curled moustache, goatee)
  const inkBlackMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0b10,
      roughness: 0.32,
      metalness: 0.05,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    }),
  );
  const eyeVoidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x050508,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  // 4. Realistic Recessed Eye Openings + Sculpted 3D Eyelid Rims (left & right)
  for (const s of [-1, 1]) {
    const cx = s * 0.168;
    const cy = 0.092;

    // Deep dark recessed eye interior dish (radial fan conforming smoothly inside concave orbital socket)
    const eyeSegs = 24;
    const eyePositions: number[] = [cx, MASK_CENTER_Y + cy, MASK_CENTER_Z + evalDaliMaskZ(cx, cy) + 0.002];
    const eyeIndices: number[] = [];
    for (let i = 0; i <= eyeSegs; i++) {
      const ang = (i / eyeSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      // Almond tapering: sharper horizontal corners, fuller upper arch
      const rx = 0.074;
      const ry = (sinA >= 0 ? 0.044 : 0.034) * (1 - 0.35 * cosA * cosA);
      const ex = cx + cosA * rx;
      const ey = cy + sinA * ry;
      eyePositions.push(ex, MASK_CENTER_Y + ey, MASK_CENTER_Z + evalDaliMaskZ(ex, ey) + 0.003);
      if (i < eyeSegs) {
        eyeIndices.push(0, i + 1, i + 2);
      }
    }
    const eyeGeo = trackGeo(new THREE.BufferGeometry());
    eyeGeo.setAttribute('position', new THREE.Float32BufferAttribute(eyePositions, 3));
    eyeGeo.setIndex(eyeIndices);
    eyeGeo.computeVertexNormals();
    const eyeInterior = new THREE.Mesh(eyeGeo, eyeVoidMat);
    group.add(eyeInterior);

    // Sculpted 3D upper & lower almond eyelid rim framing each eye opening cleanly
    const upperLidPts: THREE.Vector3[] = [];
    const lowerLidPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const lx = THREE.MathUtils.lerp(-0.078, 0.078, t);
      const arch = Math.sin(t * Math.PI);
      const ux = cx + lx;
      const uy = cy + arch * 0.046;
      upperLidPts.push(new THREE.Vector3(ux, MASK_CENTER_Y + uy, MASK_CENTER_Z + evalDaliMaskZ(ux, uy) + 0.008));

      const ly = cy - arch * 0.036;
      lowerLidPts.push(new THREE.Vector3(ux, MASK_CENTER_Y + ly, MASK_CENTER_Z + evalDaliMaskZ(ux, ly) + 0.007));
    }
    const upperLidGeo = trackGeo(
      createTaperedTubeGeometry(
        new THREE.CatmullRomCurve3(upperLidPts),
        16,
        7,
        (t) => 0.004 + Math.sin(t * Math.PI) * 0.009,
      ),
    );
    const lowerLidGeo = trackGeo(
      createTaperedTubeGeometry(
        new THREE.CatmullRomCurve3(lowerLidPts),
        14,
        6,
        (t) => 0.003 + Math.sin(t * Math.PI) * 0.005,
      ),
    );
    group.add(new THREE.Mesh(upperLidGeo, inkBlackMat));
    group.add(new THREE.Mesh(lowerLidGeo, inkBlackMat));
  }

  // 5. Expressive High-Arched Sculpted 3D Salvador Dalí Eyebrows
  for (const s of [-1, 1]) {
    const browPts: THREE.Vector3[] = [
      [s * 0.052, 0.175],
      [s * 0.115, 0.228],
      [s * 0.185, 0.236],
      [s * 0.248, 0.212],
      [s * 0.302, 0.168],
    ].map(([bx, by]) => new THREE.Vector3(bx, MASK_CENTER_Y + by, MASK_CENTER_Z + evalDaliMaskZ(bx, by) + 0.011));

    const browGeo = trackGeo(
      createTaperedTubeGeometry(
        new THREE.CatmullRomCurve3(browPts),
        20,
        8,
        (t) => 0.006 + Math.pow(Math.sin(t * Math.PI), 0.72) * 0.016,
      ),
    );
    const browMesh = new THREE.Mesh(browGeo, inkBlackMat);
    browMesh.castShadow = true;
    group.add(browMesh);
  }

  // 6. Iconic Sculpted 3D Curled Black Salvador Dalí Moustache (sweeps wide & whips skyward!)
  for (const s of [-1, 1]) {
    const stacheAnchors: Array<[number, number, number]> = [
      [s * 0.004, -0.132, 0.016],
      [s * 0.072, -0.130, 0.019],
      [s * 0.155, -0.136, 0.022],
      [s * 0.238, -0.102, 0.026],
      [s * 0.296, -0.028, 0.032],
      [s * 0.322, 0.068, 0.038],
      [s * 0.298, 0.134, 0.040],
    ];
    const stachePts = stacheAnchors.map(
      ([mx, my, lift]) => new THREE.Vector3(mx, MASK_CENTER_Y + my, MASK_CENTER_Z + evalDaliMaskZ(mx, my) + lift),
    );
    const stacheGeo = trackGeo(
      createTaperedTubeGeometry(
        new THREE.CatmullRomCurve3(stachePts),
        28,
        10,
        (t) => {
          // Thick confident base under nose tapering smoothly into razor-sharp curled antenna tips
          if (t < 0.2) return THREE.MathUtils.lerp(0.024, 0.027, t / 0.2);
          return THREE.MathUtils.lerp(0.027, 0.0045, Math.pow((t - 0.2) / 0.8, 1.15));
        },
      ),
    );
    const stacheMesh = new THREE.Mesh(stacheGeo, inkBlackMat);
    stacheMesh.castShadow = true;
    stacheMesh.receiveShadow = true;
    group.add(stacheMesh);
  }

  // 7. Classic Sculpted 3D Dalí Chin Goatee / Soul Patch beneath lower lip
  const goateeShape = new THREE.Shape();
  goateeShape.moveTo(-0.054, 0.032);
  goateeShape.lineTo(0.054, 0.032);
  goateeShape.lineTo(0.0, -0.056);
  goateeShape.closePath();

  const goateeGeo = trackGeo(
    new THREE.ExtrudeGeometry(goateeShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    }),
  );
  const gPos = goateeGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    const gy = gPos.getY(i) - 0.295;
    const gz = gPos.getZ(i);
    gPos.setXYZ(i, gx, MASK_CENTER_Y + gy, MASK_CENTER_Z + evalDaliMaskZ(gx, gy) + gz);
  }
  gPos.needsUpdate = true;
  goateeGeo.computeVertexNormals();
  const goateeMesh = new THREE.Mesh(goateeGeo, inkBlackMat);
  goateeMesh.castShadow = true;
  group.add(goateeMesh);

  // 8. Subtle sculpted ceramic edge lip framing the mask cleanly into the crimson hood rim
  const edgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9cbb8,
      roughness: 0.36,
      metalness: 0.03,
    }),
  );
  const edgePts: THREE.Vector3[] = [];
  const edgeSegs = 36;
  for (let i = 0; i < edgeSegs; i++) {
    const ang = (i / edgeSegs) * Math.PI * 2;
    const rawX = Math.cos(ang) * 0.515;
    const rawY = Math.sin(ang) * 0.515;
    const jawTaper = rawY < -0.02 ? 1 - 0.16 * Math.min(1, (-rawY - 0.02) / 0.52) : 1;
    const x = rawX * jawTaper;
    const y = rawY * 1.11;
    const z = evalDaliMaskZ(x, y) + 0.003;
    edgePts.push(new THREE.Vector3(x, MASK_CENTER_Y + y, MASK_CENTER_Z + z));
  }
  const edgeCurve = new THREE.CatmullRomCurve3(edgePts, true);
  const edgeRim = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(edgeCurve, 48, 0.014, 8, true)), edgeMat);
  group.add(edgeRim);
}
