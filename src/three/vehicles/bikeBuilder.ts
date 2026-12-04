import * as THREE from 'three';
import type { BuiltCarHandle } from './carBuilder';
import { applyWheelFinish } from './carBuilder';
import { BikeId, CarSkinConfig } from './types';

interface BikeSpec {
  wheelbase: number;
  frontZ: number;
  rearZ: number;
  frontRadius: number;
  frontWidth: number;
  rearRadius: number;
  rearWidth: number;
  rakeRad: number;
  forkLen: number;
  seatY: number;
  tankY: number;
  tailY: number;
  style: 'sport' | 'hyper' | 'naked' | 'cafe';
  singleSidedSwingarm: boolean;
  trellisAccent: boolean;
  goldForks: boolean;
  exhaustStyle: 'underbelly' | 'side-mega' | 'high-akrapovic' | 'twin-cafe';
}

const BIKE_SPECS: Record<BikeId, BikeSpec> = {
  panigalev4: {
    wheelbase: 1.46,
    frontZ: 0.73,
    rearZ: -0.73,
    frontRadius: 0.302,
    frontWidth: 0.125,
    rearRadius: 0.315,
    rearWidth: 0.205,
    rakeRad: 0.41,
    forkLen: 0.69,
    seatY: 0.825,
    tankY: 0.97,
    tailY: 0.95,
    style: 'sport',
    singleSidedSwingarm: true,
    trellisAccent: false,
    goldForks: true,
    exhaustStyle: 'underbelly',
  },
  ninjah2r: {
    wheelbase: 1.45,
    frontZ: 0.725,
    rearZ: -0.725,
    frontRadius: 0.302,
    frontWidth: 0.125,
    rearRadius: 0.316,
    rearWidth: 0.205,
    rakeRad: 0.42,
    forkLen: 0.70,
    seatY: 0.82,
    tankY: 0.99,
    tailY: 0.97,
    style: 'hyper',
    singleSidedSwingarm: true,
    trellisAccent: true,
    goldForks: false,
    exhaustStyle: 'side-mega',
  },
  yamahar1m: {
    wheelbase: 1.41,
    frontZ: 0.705,
    rearZ: -0.705,
    frontRadius: 0.30,
    frontWidth: 0.125,
    rearRadius: 0.312,
    rearWidth: 0.195,
    rakeRad: 0.40,
    forkLen: 0.68,
    seatY: 0.83,
    tankY: 0.96,
    tailY: 0.96,
    style: 'sport',
    singleSidedSwingarm: false,
    trellisAccent: false,
    goldForks: true,
    exhaustStyle: 'high-akrapovic',
  },
  bmwm1000: {
    wheelbase: 1.45,
    frontZ: 0.725,
    rearZ: -0.725,
    frontRadius: 0.302,
    frontWidth: 0.125,
    rearRadius: 0.314,
    rearWidth: 0.20,
    rakeRad: 0.41,
    forkLen: 0.69,
    seatY: 0.825,
    tankY: 0.97,
    tailY: 0.955,
    style: 'sport',
    singleSidedSwingarm: false,
    trellisAccent: false,
    goldForks: false,
    exhaustStyle: 'high-akrapovic',
  },
  streetfighter: {
    wheelbase: 1.48,
    frontZ: 0.74,
    rearZ: -0.74,
    frontRadius: 0.302,
    frontWidth: 0.125,
    rearRadius: 0.315,
    rearWidth: 0.20,
    rakeRad: 0.42,
    forkLen: 0.70,
    seatY: 0.83,
    tankY: 0.97,
    tailY: 0.95,
    style: 'naked',
    singleSidedSwingarm: true,
    trellisAccent: true,
    goldForks: true,
    exhaustStyle: 'underbelly',
  },
  cafe900: {
    wheelbase: 1.44,
    frontZ: 0.72,
    rearZ: -0.72,
    frontRadius: 0.305,
    frontWidth: 0.12,
    rearRadius: 0.312,
    rearWidth: 0.175,
    rakeRad: 0.43,
    forkLen: 0.69,
    seatY: 0.79,
    tankY: 0.945,
    tailY: 0.85,
    style: 'cafe',
    singleSidedSwingarm: false,
    trellisAccent: false,
    goldForks: false,
    exhaustStyle: 'twin-cafe',
  },
};

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw * 0.95, hh * 0.95);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

interface LoftSection {
  z: number;
  v: number;
  bottomY: number;
  topY: number;
  halfW: number;
  waistW?: number;
  archPower?: number;
}

function createLoftBodyGeometry(sections: LoftSection[], ringSegments = 24): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = ringSegments + 1;

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const midY = (sec.bottomY + sec.topY) * 0.5;
    const halfH = Math.max(0.008, (sec.topY - sec.bottomY) * 0.5);
    const waistW = sec.waistW ?? sec.halfW;
    const archPow = sec.archPower ?? 0.72;

    for (let j = 0; j <= ringSegments; j++) {
      const frac = j / ringSegments;
      const theta = frac * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const upperFactor = Math.max(0, -cosT);
      const wScale = THREE.MathUtils.lerp(waistW, sec.halfW, Math.pow(upperFactor, 0.65));
      const x = Math.sign(sinT) * Math.pow(Math.abs(sinT), archPow) * wScale;
      const y = midY - Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.82) * halfH;

      positions.push(x, y, sec.z);
      const u = 0.5 + x * 0.95;
      uvs.push(THREE.MathUtils.clamp(u, 0.02, 0.98), sec.v);
    }
  }

  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < ringSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const firstSec = sections[0];
  const lastSec = sections[sections.length - 1];
  const frontCenterIdx = positions.length / 3;
  positions.push(0, (firstSec.bottomY + firstSec.topY) * 0.5, firstSec.z);
  uvs.push(0.5, firstSec.v);
  for (let j = 0; j < ringSegments; j++) {
    indices.push(frontCenterIdx, j, j + 1);
  }

  const rearCenterIdx = positions.length / 3;
  positions.push(0, (lastSec.bottomY + lastSec.topY) * 0.5, lastSec.z);
  uvs.push(0.5, lastSec.v);
  const lastBase = (sections.length - 1) * stride;
  for (let j = 0; j < ringSegments; j++) {
    indices.push(rearCenterIdx, lastBase + j + 1, lastBase + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sleek aerodynamic curved double-bubble windscreen shell (thin curved sheet, no sphere blob).
 */
function createWindscreenGeometry(): THREE.BufferGeometry {
  const cols = 16;
  const rows = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = front nose lip, 1 = rear top edge
    const z = THREE.MathUtils.lerp(0.84, 0.53, v);
    const baseY = THREE.MathUtils.lerp(0.855, 1.055, Math.pow(v, 0.82));
    const halfW = THREE.MathUtils.lerp(0.165, 0.115, Math.pow(v, 1.15));
    const bubbleHeight = 0.046 * Math.sin(v * Math.PI * 0.92) + 0.015;

    for (let c = 0; c <= cols; c++) {
      const uFrac = c / cols;
      const nx = (uFrac - 0.5) * 2; // -1..1
      const x = nx * halfW;
      // Curved wrap around the sides + raised center bubble
      const archDrop = 0.065 * nx * nx;
      const centerBubble = bubbleHeight * Math.exp(-nx * nx * 2.2);
      const y = baseY - archDrop + centerBubble;
      const zCurve = z - 0.035 * nx * nx;

      positions.push(x, y, zCurve);
      uvs.push(uFrac, v);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = (r + 1) * stride + c;
      const cIdx = (r + 1) * stride + (c + 1);
      const d = r * stride + (c + 1);
      indices.push(a, d, b);
      indices.push(b, d, cIdx);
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
 * Curved contoured side fairing shell that wraps cleanly from the front nose fairing
 * around the radiator & engine bay into the lower bellypan (left or right).
 */
function createSideFairingShell(sideSign: -1 | 1): THREE.BufferGeometry {
  // Grid: z slices from front (0.68) to rear engine edge (-0.06), y rows from top edge to bottom bellypan
  const slices = [
    { z: 0.72, topY: 0.79, botY: 0.58, topX: 0.195, midX: 0.215, botX: 0.145, v: 0.84 },
    { z: 0.58, topY: 0.84, botY: 0.36, topX: 0.205, midX: 0.232, botX: 0.15, v: 0.76 },
    { z: 0.40, topY: 0.82, botY: 0.22, topX: 0.185, midX: 0.225, botX: 0.142, v: 0.65 },
    { z: 0.20, topY: 0.75, botY: 0.19, topX: 0.165, midX: 0.205, botX: 0.14, v: 0.52 },
    { z: 0.02, topY: 0.64, botY: 0.20, topX: 0.14, midX: 0.17, botX: 0.125, v: 0.41 },
    { z: -0.10, topY: 0.45, botY: 0.22, topX: 0.115, midX: 0.135, botX: 0.11, v: 0.34 },
  ];
  const rows = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < slices.length; i++) {
    const s = slices[i];
    for (let r = 0; r <= rows; r++) {
      const f = r / rows; // 0 = top edge, 0.5 = mid bulge, 1 = bottom belly edge
      const y = THREE.MathUtils.lerp(s.topY, s.botY, f);
      // Smooth curve from topX -> midX -> botX
      const bulge = Math.sin(f * Math.PI);
      const baseX = THREE.MathUtils.lerp(s.topX, s.botX, f);
      const xMag = THREE.MathUtils.lerp(baseX, s.midX, bulge);
      positions.push(sideSign * xMag, y, s.z);

      const u = sideSign > 0 ? 0.70 + f * 0.15 : 0.30 - f * 0.15;
      uvs.push(u, s.v);
    }
  }

  const stride = rows + 1;
  for (let i = 0; i < slices.length - 1; i++) {
    for (let r = 0; r < rows; r++) {
      const a = i * stride + r;
      const b = (i + 1) * stride + r;
      const c = (i + 1) * stride + (r + 1);
      const d = i * stride + (r + 1);
      if (sideSign > 0) {
        indices.push(a, b, d);
        indices.push(b, c, d);
      } else {
        indices.push(a, d, b);
        indices.push(b, d, c);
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

function buildMotorcycleWheel(
  radius: number,
  width: number,
  isFront: boolean,
  isCafe: boolean,
  tireMaterial: THREE.Material,
  wheelRimMaterial: THREE.Material,
  rimLipMaterial: THREE.Material,
  rotorMaterial: THREE.Material,
  caliperMaterial: THREE.Material,
  darkMeshMaterial: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): { wheelGroup: THREE.Group; spinPivot: THREE.Group } {
  const wheelGroup = new THREE.Group();
  const spinPivot = new THREE.Group();
  wheelGroup.add(spinPivot);

  const rimRadius = radius * 0.69;
  const hw = width * 0.5;
  const sideDrop = radius - rimRadius;

  // Rounded sportbike tire crown via LatheGeometry
  const tirePts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    const xPos = -Math.cos(a) * hw;
    const crown = Math.sin(a);
    const r = rimRadius + sideDrop * Math.pow(crown, isFront ? 0.58 : 0.48);
    tirePts.push(new THREE.Vector2(r, xPos));
  }
  const tireGeo = new THREE.LatheGeometry(tirePts, 44);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeTangents();
  disposables.push(tireGeo);
  const tireMesh = new THREE.Mesh(tireGeo, tireMaterial);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinPivot.add(tireMesh);

  // Alloy rim barrel + dual lip pinstripes
  const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.72, 32, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(rimRadius * 0.99, 0.0085, 8, 40);
  lipGeo.rotateY(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.048, 0.048, width * 0.65, 20);
  hubGeo.rotateZ(Math.PI / 2);
  disposables.push(barrelGeo, lipGeo, hubGeo);

  spinPivot.add(new THREE.Mesh(barrelGeo, wheelRimMaterial), new THREE.Mesh(hubGeo, darkMeshMaterial));

  for (const sx of [-1, 1]) {
    const lip = new THREE.Mesh(lipGeo, rimLipMaterial);
    lip.position.x = sx * width * 0.36;
    spinPivot.add(lip);
  }

  // Y-split sportbike spokes or multi-spoke cafe wheels
  const spokeCount = isCafe ? 10 : 5;
  const spokeLen = rimRadius - 0.048;
  const spokeGeo = new THREE.BoxGeometry(width * 0.14, spokeLen, isCafe ? 0.011 : 0.017);
  disposables.push(spokeGeo);

  for (let i = 0; i < spokeCount; i++) {
    const baseAngle = (i / spokeCount) * Math.PI * 2;
    if (isCafe) {
      const sp = new THREE.Mesh(spokeGeo, wheelRimMaterial);
      sp.position.set(0, Math.cos(baseAngle) * spokeLen * 0.5, Math.sin(baseAngle) * spokeLen * 0.5);
      sp.rotation.x = baseAngle;
      spinPivot.add(sp);
    } else {
      for (const branch of [-0.14, 0.14]) {
        const a = baseAngle + branch;
        const sp = new THREE.Mesh(spokeGeo, wheelRimMaterial);
        sp.position.set(0, Math.cos(a) * spokeLen * 0.5, Math.sin(a) * spokeLen * 0.5);
        sp.rotation.x = a + branch * 0.45;
        spinPivot.add(sp);
      }
    }
  }

  // Floating Brake Rotors (dual front, single right rear) + Radial Calipers
  const rotorOuter = isFront ? rimRadius * 0.84 : rimRadius * 0.66;
  const rotorInner = rotorOuter * 0.62;
  const rotorShape = new THREE.Shape();
  rotorShape.absarc(0, 0, rotorOuter, 0, Math.PI * 2, false);
  const rotorHole = new THREE.Path();
  rotorHole.absarc(0, 0, rotorInner, 0, Math.PI * 2, true);
  rotorShape.holes.push(rotorHole);
  const rotorGeo = new THREE.ExtrudeGeometry(rotorShape, {
    depth: 0.006,
    bevelEnabled: false,
    curveSegments: 32,
  });
  rotorGeo.rotateY(Math.PI / 2);
  disposables.push(rotorGeo);

  const rotorSides = isFront ? [-1, 1] : [-1];
  const caliperGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.062, 0.088, 0.016), {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  caliperGeo.rotateY(Math.PI / 2);
  disposables.push(caliperGeo);

  const bobbinGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.011, 8);
  bobbinGeo.rotateZ(Math.PI / 2);
  const bobbinMat = new THREE.MeshStandardMaterial({
    color: '#d4a024',
    metalness: 0.9,
    roughness: 0.22,
  });
  disposables.push(bobbinGeo, bobbinMat);

  for (const sx of rotorSides) {
    const rx = sx * (hw * 0.66);
    const rotor = new THREE.Mesh(rotorGeo, rotorMaterial);
    rotor.position.x = rx;
    spinPivot.add(rotor);

    // 8 anodized floating rotor bobbins around inner carrier ring
    const bobbinR = rotorInner * 1.04;
    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2;
      const bob = new THREE.Mesh(bobbinGeo, bobbinMat);
      bob.position.set(rx + sx * 0.002, Math.sin(ba) * bobbinR, Math.cos(ba) * bobbinR);
      spinPivot.add(bob);
    }

    const caliper = new THREE.Mesh(caliperGeo, caliperMaterial);
    const calAng = isFront ? -Math.PI * 0.25 : Math.PI * 0.2;
    const calR = rotorOuter * 0.82;
    caliper.position.set(sx * (hw * 0.69), Math.sin(calAng) * calR, Math.cos(calAng) * calR);
    caliper.rotation.x = calAng;
    wheelGroup.add(caliper);
  }

  if (!isFront) {
    const sprockGeo = new THREE.CylinderGeometry(rimRadius * 0.56, rimRadius * 0.56, 0.012, 26);
    sprockGeo.rotateZ(Math.PI / 2);
    const toothGeo = new THREE.BoxGeometry(0.009, 0.016, 0.012);
    disposables.push(sprockGeo, toothGeo);
    const sprocket = new THREE.Mesh(sprockGeo, darkMeshMaterial);
    sprocket.position.x = hw * 0.68;
    spinPivot.add(sprocket);

    const toothR = rimRadius * 0.57;
    for (let t = 0; t < 24; t++) {
      const ta = (t / 24) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, rotorMaterial);
      tooth.position.set(hw * 0.68, Math.sin(ta) * toothR, Math.cos(ta) * toothR);
      tooth.rotation.x = -ta;
      spinPivot.add(tooth);
    }
  }

  return { wheelGroup, spinPivot };
}

export function buildBikeModel(
  bikeId: BikeId,
  initialSkin: CarSkinConfig,
  textures: {
    carbonNormalMap: THREE.Texture;
    flakeRoughnessMap: THREE.Texture;
    rotorMap: THREE.Texture;
    tireNormalMap: THREE.Texture;
    tireSidewallMap: THREE.Texture;
    grillMap: THREE.Texture;
  }
): BuiltCarHandle {
  const spec = BIKE_SPECS[bikeId];
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);
  const disposables: Array<{ dispose: () => void }> = [];

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.35,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
  });

  const accentMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSkin.accentColor),
    metalness: 0.4,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  const carbonTrimMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#191b20'),
    metalness: 0.25,
    roughness: 0.34,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    normalMap: textures.carbonNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    side: THREE.DoubleSide,
  });

  const darkMeshMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#101216'),
    metalness: 0.22,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const radiatorCoreMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#94a3b8'),
    map: textures.grillMap,
    metalness: 0.65,
    roughness: 0.48,
  });

  const titaniumMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e96a3'),
    metalness: 0.9,
    roughness: 0.24,
  });

  const heatBlueTitaniumMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#949bb0'),
    metalness: 0.92,
    roughness: 0.2,
    iridescence: 0.72,
    iridescenceIOR: 1.38,
    iridescenceThicknessRange: [210, 420],
  });

  const forkTubeMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.goldForks ? '#d4a024' : '#2c313a'),
    metalness: 0.88,
    roughness: 0.18,
  });

  const chromeTrimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e2e8f0'),
    metalness: 0.96,
    roughness: 0.09,
    side: THREE.DoubleSide,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#05080f'),
    metalness: 0.06,
    roughness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    transparent: true,
    opacity: THREE.MathUtils.clamp(0.26 + initialSkin.windowTint * 0.56, 0.28, 0.85),
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.8,
  });

  const tireMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: textures.tireSidewallMap,
    normalMap: textures.tireNormalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.04,
    roughness: 0.70,
  });

  const wheelRimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14161a'),
    metalness: 0.82,
    roughness: 0.2,
  });
  applyWheelFinish(wheelRimMaterial, initialSkin.wheelFinish);

  const rimLipMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialSkin.rimPinStripe ? initialSkin.accentColor : '#363b44'),
    metalness: 0.75,
    roughness: 0.22,
  });

  const rotorMaterial = new THREE.MeshStandardMaterial({
    map: textures.rotorMap,
    color: new THREE.Color('#b0b8c4'),
    metalness: 0.9,
    roughness: 0.25,
  });

  const caliperMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialSkin.caliperColor),
    metalness: 0.45,
    roughness: 0.26,
  });

  const headlightGlowMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialSkin.headlightGlow),
    emissive: new THREE.Color(initialSkin.headlightGlow),
    emissiveIntensity: 3.4,
    roughness: 0.14,
  });

  const taillightGlowMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ef4444'),
    emissive: new THREE.Color('#dc2626'),
    emissiveIntensity: 2.8,
    roughness: 0.18,
  });

  const tftScreenMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0f172a'),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 1.35,
    roughness: 0.15,
  });

  disposables.push(
    bodyMaterial,
    accentMaterial,
    carbonTrimMaterial,
    darkMeshMaterial,
    radiatorCoreMaterial,
    titaniumMaterial,
    heatBlueTitaniumMaterial,
    forkTubeMaterial,
    chromeTrimMaterial,
    glassMaterial,
    tireMaterial,
    wheelRimMaterial,
    rimLipMaterial,
    rotorMaterial,
    caliperMaterial,
    headlightGlowMaterial,
    taillightGlowMaterial,
    tftScreenMaterial
  );

  // =========================================================================
  // 1. SCULPTED ENGINE CRANKCASE, RADIATOR & CONTOURED TWIN-SPAR / TRELLIS FRAME
  // =========================================================================
  // Rounded lofted engine block (never a sharp rectangular box)
  const crankcaseGeo = createLoftBodyGeometry(
    [
      { z: 0.26, v: 0.6, bottomY: 0.26, topY: 0.60, halfW: 0.145, waistW: 0.145 },
      { z: 0.10, v: 0.5, bottomY: 0.22, topY: 0.64, halfW: 0.165, waistW: 0.16 },
      { z: -0.08, v: 0.4, bottomY: 0.25, topY: 0.61, halfW: 0.155, waistW: 0.15 },
      { z: -0.22, v: 0.3, bottomY: 0.30, topY: 0.54, halfW: 0.13, waistW: 0.12 },
    ],
    18
  );
  const clutchOuterGeo = new THREE.CylinderGeometry(0.088, 0.092, 0.36, 24);
  clutchOuterGeo.rotateZ(Math.PI / 2);
  const clutchRingGeo = new THREE.TorusGeometry(0.072, 0.012, 8, 22);
  clutchRingGeo.rotateY(Math.PI / 2);
  const radiatorGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.32, 0.24, 0.025), {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  disposables.push(crankcaseGeo, clutchOuterGeo, clutchRingGeo, radiatorGeo);

  const engineCore = new THREE.Mesh(crankcaseGeo, darkMeshMaterial);
  engineCore.castShadow = true;
  const clutchCover = new THREE.Mesh(clutchOuterGeo, titaniumMaterial);
  clutchCover.position.set(0, 0.37, -0.03);
  const clutchRingR = new THREE.Mesh(clutchRingGeo, darkMeshMaterial);
  clutchRingR.position.set(-0.182, 0.37, -0.03);
  const clutchRingL = new THREE.Mesh(clutchRingGeo, darkMeshMaterial);
  clutchRingL.position.set(0.182, 0.37, -0.03);
  const radiator = new THREE.Mesh(radiatorGeo, radiatorCoreMaterial);
  radiator.position.set(0, 0.54, 0.37);
  radiator.rotation.x = 0.36;
  chassisGroup.add(engineCore, clutchCover, clutchRingR, clutchRingL, radiator);

  if (spec.style === 'cafe') {
    const finGeo = new THREE.BoxGeometry(0.17, 0.011, 0.21);
    disposables.push(finGeo);
    for (const sx of [-0.105, 0.105]) {
      for (let fy = 0; fy < 6; fy++) {
        const fin = new THREE.Mesh(finGeo, titaniumMaterial);
        fin.position.set(sx, 0.48 + fy * 0.025, 0.08);
        fin.rotation.z = sx * 0.65;
        chassisGroup.add(fin);
      }
    }
  }

  // Frame: Tucked cleanly along the engine waist (never floating outside tank/seat!)
  const frameMat = spec.trellisAccent ? accentMaterial : titaniumMaterial;
  const frameCurvePts: Array<[THREE.Vector3, THREE.Vector3]> = spec.trellisAccent
    ? [
        // Compact exposed trellis bars hugging tank & headstock
        [new THREE.Vector3(-0.115, 0.62, -0.08), new THREE.Vector3(-0.075, 0.83, 0.42)],
        [new THREE.Vector3(0.115, 0.62, -0.08), new THREE.Vector3(0.075, 0.83, 0.42)],
        [new THREE.Vector3(-0.125, 0.42, -0.15), new THREE.Vector3(-0.075, 0.72, 0.36)],
        [new THREE.Vector3(0.125, 0.42, -0.15), new THREE.Vector3(0.075, 0.72, 0.36)],
        [new THREE.Vector3(-0.12, 0.62, -0.08), new THREE.Vector3(-0.125, 0.42, -0.15)],
        [new THREE.Vector3(0.12, 0.62, -0.08), new THREE.Vector3(0.125, 0.42, -0.15)],
      ]
    : [
        // Twin-spar aluminum perimeter frame tucked tightly into waist
        [new THREE.Vector3(-0.125, 0.63, -0.14), new THREE.Vector3(-0.075, 0.83, 0.41)],
        [new THREE.Vector3(0.125, 0.63, -0.14), new THREE.Vector3(0.075, 0.83, 0.41)],
      ];

  // Compact tucked rear subframe struts seated inside the under-tail
  frameCurvePts.push(
    [new THREE.Vector3(-0.105, 0.64, -0.16), new THREE.Vector3(-0.065, spec.tailY - 0.08, -0.72)],
    [new THREE.Vector3(0.105, 0.64, -0.16), new THREE.Vector3(0.065, spec.tailY - 0.08, -0.72)]
  );

  for (const [p1, p2] of frameCurvePts) {
    const r = spec.trellisAccent ? 0.013 : 0.024;
    const tubeGeo = new THREE.TubeGeometry(new THREE.LineCurve3(p1, p2), 4, r, 8, false);
    disposables.push(tubeGeo);
    const bar = new THREE.Mesh(tubeGeo, frameMat);
    bar.castShadow = true;
    chassisGroup.add(bar);
  }

  // =========================================================================
  // 2. SWINGARM, MONOSHOCK, CHAIN & REAR WHEEL
  // =========================================================================
  const swingPivotZ = -0.18;
  const swingPivotY = 0.36;
  const swingLen = Math.abs(spec.rearZ - swingPivotZ);
  const swingShape = createRoundedRectShape(0.042, 0.095, 0.018);
  const swingGeo = new THREE.ExtrudeGeometry(swingShape, {
    depth: swingLen,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  swingGeo.translate(0, 0, -swingLen);
  disposables.push(swingGeo);

  const swingSides = spec.singleSidedSwingarm ? [0.132] : [-0.136, 0.136];
  for (const sx of swingSides) {
    const arm = new THREE.Mesh(
      swingGeo,
      spec.style === 'cafe' ? darkMeshMaterial : titaniumMaterial
    );
    arm.position.set(sx, swingPivotY - 0.025, swingPivotZ);
    arm.rotation.x = 0.055;
    arm.castShadow = true;
    chassisGroup.add(arm);
  }

  // Rear monoshock coil spring
  const shockGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.22, 14);
  const coilGeo = new THREE.TorusGeometry(0.034, 0.007, 8, 18);
  coilGeo.rotateX(Math.PI / 2);
  disposables.push(shockGeo, coilGeo);
  const shockGroup = new THREE.Group();
  shockGroup.position.set(0, 0.49, -0.25);
  shockGroup.rotation.x = -0.52;
  shockGroup.add(new THREE.Mesh(shockGeo, darkMeshMaterial));
  for (let cy = -0.075; cy <= 0.08; cy += 0.026) {
    const coil = new THREE.Mesh(coilGeo, accentMaterial);
    coil.position.y = cy;
    shockGroup.add(coil);
  }
  chassisGroup.add(shockGroup);

  // Rear Hugger Mudguard — centered over top-front of rear wheel (+Y -> theta = PI/2)
  const rearHuggerGeo = new THREE.CylinderGeometry(
    spec.rearRadius + 0.02,
    spec.rearRadius + 0.02,
    spec.rearWidth * 0.88,
    24,
    1,
    true,
    Math.PI * 0.25,
    Math.PI * 0.45
  );
  rearHuggerGeo.rotateZ(Math.PI / 2);
  disposables.push(rearHuggerGeo);
  const rearHugger = new THREE.Mesh(rearHuggerGeo, carbonTrimMaterial);
  rearHugger.position.set(0, spec.rearRadius, spec.rearZ);
  chassisGroup.add(rearHugger);

  // Drive Chain + Instanced Roller Link Plates (left side +X)
  const chainCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.105, 0.41, -0.14),
      new THREE.Vector3(0.105, spec.rearRadius + 0.115, spec.rearZ),
      new THREE.Vector3(0.105, spec.rearRadius - 0.115, spec.rearZ),
      new THREE.Vector3(0.105, 0.29, -0.14),
    ],
    true
  );
  const chainGeo = new THREE.TubeGeometry(chainCurve, 32, 0.009, 6, true);
  const linkGeo = new THREE.BoxGeometry(0.022, 0.014, 0.022);
  const linkCount = 34;
  const linkInst = new THREE.InstancedMesh(linkGeo, chromeTrimMaterial, linkCount);
  const cDummy = new THREE.Object3D();
  for (let i = 0; i < linkCount; i++) {
    const u = i / linkCount;
    const pt = chainCurve.getPointAt(u);
    const tan = chainCurve.getTangentAt(u);
    cDummy.position.copy(pt);
    cDummy.lookAt(pt.x + tan.x, pt.y + tan.y, pt.z + tan.z);
    cDummy.updateMatrix();
    linkInst.setMatrixAt(i, cDummy.matrix);
  }
  linkInst.instanceMatrix.needsUpdate = true;
  linkInst.computeBoundingSphere();
  disposables.push(chainGeo, linkGeo);
  chassisGroup.add(new THREE.Mesh(chainGeo, darkMeshMaterial), linkInst);

  const rearWheelBuilt = buildMotorcycleWheel(
    spec.rearRadius,
    spec.rearWidth,
    false,
    spec.style === 'cafe',
    tireMaterial,
    wheelRimMaterial,
    rimLipMaterial,
    rotorMaterial,
    caliperMaterial,
    darkMeshMaterial,
    disposables
  );
  rearWheelBuilt.wheelGroup.position.set(0, spec.rearRadius, spec.rearZ);
  chassisGroup.add(rearWheelBuilt.wheelGroup);

  // =========================================================================
  // 3. EXHAUST HEADERS (HEAT-BLUED TITANIUM) & MUFFLER CANISTER
  // =========================================================================
  const headerMat = spec.style === 'cafe' ? chromeTrimMaterial : heatBlueTitaniumMaterial;
  for (const hx of [-0.085, 0.085]) {
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hx, 0.48, 0.24),
      new THREE.Vector3(hx * 1.1, 0.34, 0.30),
      new THREE.Vector3(hx * 0.85, 0.19, 0.17),
      new THREE.Vector3(hx * 0.5, 0.175, -0.10),
    ]);
    const hGeo = new THREE.TubeGeometry(hCurve, 22, 0.02, 10, false);
    disposables.push(hGeo);
    chassisGroup.add(new THREE.Mesh(hGeo, headerMat));
  }

  if (spec.exhaustStyle === 'underbelly') {
    const bellyCanGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.28, 16);
    bellyCanGeo.rotateX(Math.PI / 2);
    disposables.push(bellyCanGeo);
    for (const sx of [-0.105, 0.105]) {
      const can = new THREE.Mesh(bellyCanGeo, titaniumMaterial);
      can.position.set(sx, 0.20, -0.32);
      can.rotation.y = sx * 0.26;
      chassisGroup.add(can);
    }
  } else if (spec.exhaustStyle === 'twin-cafe') {
    const megaPts = [
      new THREE.Vector2(0.021, 0),
      new THREE.Vector2(0.023, 0.18),
      new THREE.Vector2(0.05, 0.54),
      new THREE.Vector2(0.042, 0.60),
      new THREE.Vector2(0.024, 0.60),
    ];
    const megaGeo = new THREE.LatheGeometry(megaPts, 20);
    megaGeo.rotateX(-Math.PI / 2);
    disposables.push(megaGeo);
    for (const sx of [-0.165, 0.165]) {
      const mega = new THREE.Mesh(megaGeo, chromeTrimMaterial);
      mega.position.set(sx, 0.22, -0.18);
      mega.rotation.x = -0.11;
      chassisGroup.add(mega);
    }
  } else {
    const isH2 = spec.exhaustStyle === 'side-mega';
    const midPipe = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.05, 0.175, -0.10),
      new THREE.Vector3(-0.15, 0.23, -0.33),
      new THREE.Vector3(-0.19, isH2 ? 0.37 : 0.45, -0.50),
    ]);
    const midGeo = new THREE.TubeGeometry(midPipe, 16, 0.023, 10, false);
    const canShape = createRoundedRectShape(0.082, 0.11, 0.032);
    const canGeo = new THREE.ExtrudeGeometry(canShape, {
      depth: isH2 ? 0.40 : 0.33,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    const tipGeo = new THREE.CylinderGeometry(0.03, 0.036, 0.055, 16);
    tipGeo.rotateX(Math.PI / 2);
    disposables.push(midGeo, canGeo, tipGeo);

    chassisGroup.add(new THREE.Mesh(midGeo, titaniumMaterial));
    const muffler = new THREE.Mesh(canGeo, isH2 ? titaniumMaterial : carbonTrimMaterial);
    muffler.position.set(-0.195, isH2 ? 0.37 : 0.46, -0.50);
    muffler.rotation.x = isH2 ? -0.26 : -0.36;
    muffler.rotation.y = 0.06;
    const endTip = new THREE.Mesh(tipGeo, carbonTrimMaterial);
    endTip.position.set(0, 0, -(isH2 ? 0.41 : 0.34));
    muffler.add(endTip);
    chassisGroup.add(muffler);
  }

  // =========================================================================
  // 4. SCULPTED BODYWORK (TANK, SADDLE, TAIL COWL, FAIRINGS, WINDSCREEN)
  // =========================================================================
  // A. Sculpted Fuel Tank
  const tankGeo = createLoftBodyGeometry([
    { z: 0.44, v: 0.72, bottomY: 0.72, topY: 0.87, halfW: 0.125, waistW: 0.105 },
    { z: 0.32, v: 0.65, bottomY: 0.68, topY: spec.tankY - 0.015, halfW: 0.205, waistW: 0.165 },
    { z: 0.16, v: 0.56, bottomY: 0.66, topY: spec.tankY, halfW: 0.22, waistW: 0.155 },
    { z: 0.00, v: 0.48, bottomY: 0.68, topY: spec.tankY - 0.035, halfW: 0.165, waistW: 0.115 },
    { z: -0.12, v: 0.42, bottomY: 0.72, topY: spec.seatY + 0.01, halfW: 0.115, waistW: 0.095 },
  ]);
  disposables.push(tankGeo);
  const tankMesh = new THREE.Mesh(tankGeo, bodyMaterial);
  tankMesh.castShadow = true;
  tankMesh.receiveShadow = true;
  chassisGroup.add(tankMesh);

  // Billet Aluminum Fuel Cap
  const fuelCapGeo = new THREE.CylinderGeometry(0.04, 0.044, 0.012, 20);
  disposables.push(fuelCapGeo);
  const fuelCap = new THREE.Mesh(fuelCapGeo, chromeTrimMaterial);
  fuelCap.position.set(0, spec.tankY + 0.001, 0.20);
  chassisGroup.add(fuelCap);

  // B. Rider Saddle (smoothly contoured into tank & tail)
  const saddleGeo = createLoftBodyGeometry(
    [
      { z: -0.08, v: 0.41, bottomY: 0.72, topY: spec.seatY + 0.008, halfW: 0.108 },
      { z: -0.25, v: 0.33, bottomY: 0.71, topY: spec.seatY - 0.018, halfW: 0.145 },
      { z: -0.44, v: 0.25, bottomY: 0.73, topY: spec.seatY + 0.02, halfW: 0.135 },
    ],
    18
  );
  disposables.push(saddleGeo);
  const saddle = new THREE.Mesh(saddleGeo, darkMeshMaterial);
  saddle.castShadow = true;
  chassisGroup.add(saddle);

  // Painted Tail / Cafe Rear Hump Cowl + Flush Integrated Taillight
  const tailGeo = createLoftBodyGeometry(
    [
      { z: -0.42, v: 0.25, bottomY: spec.seatY - 0.05, topY: spec.seatY + 0.025, halfW: 0.135 },
      { z: -0.60, v: 0.16, bottomY: spec.tailY - 0.11, topY: spec.tailY, halfW: 0.142 },
      { z: -0.80, v: 0.08, bottomY: spec.tailY - 0.07, topY: spec.tailY + 0.008, halfW: 0.095 },
      { z: -0.94, v: 0.02, bottomY: spec.tailY - 0.028, topY: spec.tailY - 0.005, halfW: 0.042 },
    ],
    18
  );
  disposables.push(tailGeo);
  const tailCowl = new THREE.Mesh(tailGeo, bodyMaterial);
  tailCowl.castShadow = true;
  chassisGroup.add(tailCowl);

  // Recessed LED Tail Light Blade (tucked flush into tail rear face)
  const tlBladeGeo = new THREE.CapsuleGeometry(0.010, 0.075, 4, 8);
  tlBladeGeo.rotateZ(Math.PI / 2);
  disposables.push(tlBladeGeo);
  for (const sx of [-1, 1]) {
    const tl = new THREE.Mesh(tlBladeGeo, taillightGlowMaterial);
    tl.position.set(sx * 0.038, spec.tailY - 0.024, -0.915);
    tl.rotation.y = sx * -0.42;
    tl.rotation.z = sx * 0.22;
    chassisGroup.add(tl);
  }

  // Sleek Tail Tidy / Rear Fender Eliminator
  const tidyGeo = new THREE.BoxGeometry(0.022, 0.12, 0.014);
  const plateGeo = new THREE.BoxGeometry(0.13, 0.085, 0.008);
  disposables.push(tidyGeo, plateGeo);
  const tidy = new THREE.Mesh(tidyGeo, darkMeshMaterial);
  tidy.position.set(0, spec.tailY - 0.10, -0.87);
  tidy.rotation.x = 0.58;
  const plate = new THREE.Mesh(plateGeo, darkMeshMaterial);
  plate.position.set(0, -0.055, -0.008);
  tidy.add(plate);
  chassisGroup.add(tidy);

  // C. Front Nose Cowling, Contoured Side Fairings, Windscreen & Winglets
  const wingGroup = new THREE.Group();
  chassisGroup.add(wingGroup);

  if (spec.style === 'sport' || spec.style === 'hyper') {
    const isH2 = spec.style === 'hyper';
    const noseTipZ = isH2 ? 0.99 : 0.96;

    // 1. Sleek Upper Nose Cowling (above front wheel arc y >= 0.65)
    const noseGeo = createLoftBodyGeometry([
      { z: noseTipZ, v: 0.98, bottomY: 0.72, topY: 0.77, halfW: 0.068, waistW: 0.062 },
      { z: 0.84, v: 0.92, bottomY: 0.67, topY: 0.86, halfW: 0.165, waistW: 0.145 },
      { z: 0.68, v: 0.84, bottomY: 0.62, topY: 0.92, halfW: 0.21, waistW: 0.19 },
      { z: 0.50, v: 0.75, bottomY: 0.64, topY: 0.89, halfW: 0.195, waistW: 0.175 },
    ]);
    disposables.push(noseGeo);
    const noseCowl = new THREE.Mesh(noseGeo, bodyMaterial);
    noseCowl.castShadow = true;
    chassisGroup.add(noseCowl);

    // 2. Smooth Contoured Curved Side Fairings (left + right curved shells)
    for (const sx of [-1, 1] as const) {
      const sideShellGeo = createSideFairingShell(sx);
      disposables.push(sideShellGeo);
      const sideShell = new THREE.Mesh(sideShellGeo, bodyMaterial);
      sideShell.castShadow = true;
      sideShell.receiveShadow = true;
      chassisGroup.add(sideShell);

      // Sleek recessed dark side gill vent on fairing flank
      const gillGeo = new THREE.BoxGeometry(0.014, 0.12, 0.032);
      disposables.push(gillGeo);
      const gill = new THREE.Mesh(gillGeo, darkMeshMaterial);
      gill.position.set(sx * 0.214, 0.54, 0.42);
      gill.rotation.x = 0.42;
      gill.rotation.y = sx * -0.14;
      chassisGroup.add(gill);
    }

    // 3. Lower Carbon Bellypan Keel
    const bellyGeo = createLoftBodyGeometry(
      [
        { z: 0.44, v: 0.74, bottomY: 0.18, topY: 0.25, halfW: 0.13 },
        { z: 0.18, v: 0.58, bottomY: 0.155, topY: 0.24, halfW: 0.142 },
        { z: -0.12, v: 0.40, bottomY: 0.18, topY: 0.24, halfW: 0.11 },
      ],
      16
    );
    disposables.push(bellyGeo);
    const belly = new THREE.Mesh(bellyGeo, carbonTrimMaterial);
    belly.castShadow = true;
    chassisGroup.add(belly);

    // 4. Razor-Thin Curved Double-Bubble Windscreen
    const screenGeo = createWindscreenGeometry();
    disposables.push(screenGeo);
    const windscreen = new THREE.Mesh(screenGeo, glassMaterial);
    chassisGroup.add(windscreen);

    // 5. Flush Headlight & Ram-Air Intake Signatures (inside nose bevels!)
    if (bikeId === 'yamahar1m') {
      const ductGeo = new THREE.CapsuleGeometry(0.024, 0.05, 6, 12);
      ductGeo.rotateZ(Math.PI / 2);
      const browGeo = new THREE.CapsuleGeometry(0.008, 0.11, 4, 8);
      browGeo.rotateZ(Math.PI / 2);
      const projGeo = new THREE.SphereGeometry(0.018, 12, 10);
      disposables.push(ductGeo, browGeo, projGeo);
      const duct = new THREE.Mesh(ductGeo, darkMeshMaterial);
      duct.position.set(0, 0.74, noseTipZ - 0.008);
      chassisGroup.add(duct);
      for (const sx of [-1, 1]) {
        const brow = new THREE.Mesh(browGeo, headlightGlowMaterial);
        brow.position.set(sx * 0.098, 0.745, 0.87);
        brow.rotation.y = sx * 0.52;
        brow.rotation.z = sx * -0.12;
        const proj = new THREE.Mesh(projGeo, headlightGlowMaterial);
        proj.position.set(sx * 0.088, 0.715, 0.86);
        chassisGroup.add(brow, proj);
      }
    } else if (isH2) {
      const ductGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.11, 0.036, 0.012), {
        depth: 0.025,
        bevelEnabled: false,
      });
      const eyeGeo = new THREE.CapsuleGeometry(0.011, 0.085, 4, 8);
      eyeGeo.rotateZ(Math.PI / 2);
      disposables.push(ductGeo, eyeGeo);
      const chin = new THREE.Mesh(ductGeo, darkMeshMaterial);
      chin.position.set(0, 0.725, noseTipZ - 0.018);
      const centerLamp = new THREE.Mesh(eyeGeo, headlightGlowMaterial);
      centerLamp.position.set(0, 0.755, noseTipZ - 0.005);
      chassisGroup.add(chin, centerLamp);
    } else {
      // Panigale V4 & BMW M 1000 RR Flush Shark-Eye LED Brows
      const recessGeo = new THREE.CapsuleGeometry(0.016, 0.105, 4, 8);
      recessGeo.rotateZ(Math.PI / 2);
      const ledGeo = new THREE.CapsuleGeometry(0.009, 0.095, 4, 8);
      ledGeo.rotateZ(Math.PI / 2);
      const intakeGeo = new THREE.CapsuleGeometry(0.018, 0.05, 4, 8);
      intakeGeo.rotateZ(Math.PI / 2);
      disposables.push(recessGeo, ledGeo, intakeGeo);

      const intake = new THREE.Mesh(intakeGeo, darkMeshMaterial);
      intake.position.set(0, 0.735, noseTipZ - 0.008);
      chassisGroup.add(intake);

      for (const sx of [-1, 1]) {
        const sock = new THREE.Mesh(recessGeo, darkMeshMaterial);
        sock.position.set(sx * 0.102, 0.738, 0.865);
        sock.rotation.y = sx * 0.56;
        sock.rotation.z = sx * -0.18;
        const led = new THREE.Mesh(ledGeo, headlightGlowMaterial);
        led.position.set(sx * 0.106, 0.742, 0.868);
        led.rotation.y = sx * 0.56;
        led.rotation.z = sx * -0.18;
        chassisGroup.add(sock, led);
      }
    }

    // 6. Sleek Fairing Mirrors (mounted cleanly to nose fairing shoulders)
    const mirrorArmGeo = new THREE.BoxGeometry(0.012, 0.07, 0.014);
    const mirrorHeadGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.075, 0.034, 0.014), {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    disposables.push(mirrorArmGeo, mirrorHeadGeo);
    for (const sx of [-1, 1]) {
      const mArm = new THREE.Mesh(mirrorArmGeo, darkMeshMaterial);
      mArm.position.set(sx * 0.175, 0.90, 0.73);
      mArm.rotation.z = sx * -0.62;
      const mHead = new THREE.Mesh(mirrorHeadGeo, carbonTrimMaterial);
      mHead.position.set(sx * 0.035, 0.04, -0.005);
      mArm.add(mHead);
      chassisGroup.add(mArm);
    }

    // 7. Sleek Swept MotoGP Bi-Plane Carbon Aero Winglets (integrated into side fairing)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.115, -0.045);
    wingShape.lineTo(0.105, 0.012);
    wingShape.lineTo(0, 0.065);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    wingGeo.rotateX(Math.PI / 2);
    disposables.push(wingGeo);

    for (const sx of [-1, 1]) {
      for (const [wy, wz] of [
        [0.69, 0.68],
        [0.74, 0.65],
      ]) {
        const wMesh = new THREE.Mesh(wingGeo, carbonTrimMaterial);
        wMesh.position.set(sx * 0.188, wy, wz);
        wMesh.scale.x = sx;
        wMesh.rotation.x = 0.14;
        wMesh.rotation.z = sx * -0.14;
        wMesh.castShadow = true;
        wingGroup.add(wMesh);
      }
    }
  } else if (spec.style === 'naked') {
    const maskGeo = createLoftBodyGeometry(
      [
        { z: 0.84, v: 0.92, bottomY: 0.73, topY: 0.83, halfW: 0.082 },
        { z: 0.70, v: 0.85, bottomY: 0.69, topY: 0.87, halfW: 0.13 },
        { z: 0.58, v: 0.78, bottomY: 0.71, topY: 0.85, halfW: 0.11 },
      ],
      16
    );
    const vLightGeo = new THREE.CapsuleGeometry(0.010, 0.095, 4, 8);
    const flyGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.14, 0.08, 0.02), {
      depth: 0.008,
      bevelEnabled: false,
    });
    const bellyGeo = createLoftBodyGeometry(
      [
        { z: 0.36, v: 0.72, bottomY: 0.19, topY: 0.28, halfW: 0.115 },
        { z: 0.10, v: 0.56, bottomY: 0.17, topY: 0.27, halfW: 0.135 },
        { z: -0.14, v: 0.40, bottomY: 0.19, topY: 0.25, halfW: 0.105 },
      ],
      16
    );
    disposables.push(maskGeo, vLightGeo, flyGeo, bellyGeo);

    chassisGroup.add(new THREE.Mesh(maskGeo, bodyMaterial));
    chassisGroup.add(new THREE.Mesh(bellyGeo, carbonTrimMaterial));

    const flyscreen = new THREE.Mesh(flyGeo, glassMaterial);
    flyscreen.position.set(0, 0.88, 0.69);
    flyscreen.rotation.x = -0.62;
    chassisGroup.add(flyscreen);

    for (const sx of [-1, 1]) {
      const vl = new THREE.Mesh(vLightGeo, headlightGlowMaterial);
      vl.position.set(sx * 0.048, 0.77, 0.825);
      vl.rotation.z = sx * -0.48;
      vl.rotation.y = sx * 0.32;
      chassisGroup.add(vl);
    }

    const sfWingGeo = new THREE.BoxGeometry(0.11, 0.008, 0.055);
    disposables.push(sfWingGeo);
    for (const sx of [-1, 1]) {
      for (const wy of [0.62, 0.67]) {
        const w = new THREE.Mesh(sfWingGeo, carbonTrimMaterial);
        w.position.set(sx * 0.185, wy, 0.45);
        w.rotation.x = 0.18;
        w.rotation.z = sx * -0.12;
        wingGroup.add(w);
      }
    }
  } else {
    // Cafe 900: Classic Round LED Halo Headlamp + Optional Bikini Fairing Cowl
    const bucketGeo = new THREE.SphereGeometry(0.10, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
    bucketGeo.rotateX(-Math.PI / 2);
    const bezelGeo = new THREE.TorusGeometry(0.098, 0.011, 10, 28);
    const haloGeo = new THREE.TorusGeometry(0.078, 0.009, 8, 28);
    const lensGeo = new THREE.CylinderGeometry(0.084, 0.084, 0.012, 24);
    lensGeo.rotateX(Math.PI / 2);
    const cafeCowlGeo = new THREE.SphereGeometry(0.135, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44);
    cafeCowlGeo.rotateX(-Math.PI * 0.65);
    disposables.push(bucketGeo, bezelGeo, haloGeo, lensGeo, cafeCowlGeo);

    const bucket = new THREE.Mesh(bucketGeo, darkMeshMaterial);
    bucket.position.set(0, 0.77, 0.65);
    const bezel = new THREE.Mesh(bezelGeo, chromeTrimMaterial);
    bezel.position.set(0, 0.77, 0.715);
    const halo = new THREE.Mesh(haloGeo, headlightGlowMaterial);
    halo.position.set(0, 0.77, 0.722);
    const lens = new THREE.Mesh(lensGeo, glassMaterial);
    lens.position.set(0, 0.77, 0.72);
    chassisGroup.add(bucket, bezel, halo, lens);

    const cowl = new THREE.Mesh(cafeCowlGeo, bodyMaterial);
    cowl.position.set(0, 0.80, 0.68);
    wingGroup.add(cowl);
  }
  wingGroup.visible = initialSkin.aeroWing;

  // =========================================================================
  // 5. RAKED FRONT FORK, HANDLEBARS, FENDER & FRONT WHEEL STEERING ASSEMBLY
  // =========================================================================
  const trailOffset = 0.028;
  const headY =
    spec.frontRadius +
    spec.forkLen * Math.cos(spec.rakeRad) -
    trailOffset * Math.sin(spec.rakeRad);
  const headZ =
    spec.frontZ -
    spec.forkLen * Math.sin(spec.rakeRad) -
    trailOffset * Math.cos(spec.rakeRad);

  const steerRakeGroup = new THREE.Group();
  steerRakeGroup.position.set(0, headY, headZ);
  steerRakeGroup.rotation.x = -spec.rakeRad;
  chassisGroup.add(steerRakeGroup);

  const steerPivot = new THREE.Group();
  steerPivot.rotation.y = THREE.MathUtils.degToRad(initialSkin.steerAngle);
  steerRakeGroup.add(steerPivot);

  const clampGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.22, 0.064, 0.02), {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  clampGeo.rotateX(Math.PI / 2);
  const upperForkGeo = new THREE.CylinderGeometry(0.024, 0.024, spec.forkLen * 0.66, 16);
  const lowerForkGeo = new THREE.CylinderGeometry(0.018, 0.018, spec.forkLen * 0.46, 16);
  disposables.push(clampGeo, upperForkGeo, lowerForkGeo);

  for (const cy of [-0.02, -0.17]) {
    const clamp = new THREE.Mesh(clampGeo, darkMeshMaterial);
    clamp.position.set(0, cy, 0);
    steerPivot.add(clamp);
  }

  for (const sx of [-0.095, 0.095]) {
    const upper = new THREE.Mesh(upperForkGeo, forkTubeMaterial);
    upper.position.set(sx, -spec.forkLen * 0.30, trailOffset);
    upper.castShadow = true;
    const lower = new THREE.Mesh(lowerForkGeo, chromeTrimMaterial);
    lower.position.set(sx, -spec.forkLen * 0.77, trailOffset);
    // Braided stainless brake line sweeping down fork leg
    const lineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.85, -0.05, trailOffset - 0.015),
      new THREE.Vector3(sx * 1.18, -spec.forkLen * 0.45, trailOffset + 0.018),
      new THREE.Vector3(sx * 0.92, -spec.forkLen * 0.88, trailOffset - 0.022),
    ]);
    const lineGeo = new THREE.TubeGeometry(lineCurve, 12, 0.0042, 6, false);
    disposables.push(lineGeo);
    steerPivot.add(upper, lower, new THREE.Mesh(lineGeo, titaniumMaterial));
  }

  const barLen = spec.style === 'naked' ? 0.32 : 0.21;
  const barGeo = new THREE.CylinderGeometry(0.012, 0.012, barLen, 12);
  barGeo.rotateZ(Math.PI / 2);
  const gripGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.105, 12);
  gripGeo.rotateZ(Math.PI / 2);
  const leverGeo = new THREE.BoxGeometry(0.095, 0.008, 0.011);
  const tftGeo = new THREE.BoxGeometry(0.115, 0.062, 0.014);
  const tftGlassGeo = new THREE.PlaneGeometry(0.102, 0.050);
  disposables.push(barGeo, gripGeo, leverGeo, tftGeo, tftGlassGeo);

  const tft = new THREE.Mesh(tftGeo, darkMeshMaterial);
  tft.position.set(0, 0.045, 0.045);
  tft.rotation.x = -0.35;
  const tftFace = new THREE.Mesh(tftGlassGeo, tftScreenMaterial);
  tftFace.position.set(0, 0, -0.0075);
  tftFace.rotation.y = Math.PI;
  tft.add(tftFace);
  steerPivot.add(tft);

  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(barGeo, darkMeshMaterial);
    bar.position.set(sx * (0.10 + barLen * 0.36), 0.005, -0.02);
    bar.rotation.y = sx * (spec.style === 'naked' ? -0.14 : -0.34);
    bar.rotation.z = sx * (spec.style === 'naked' ? 0.05 : 0.14);

    const grip = new THREE.Mesh(gripGeo, tireMaterial);
    grip.position.x = sx * (barLen * 0.25);
    const lever = new THREE.Mesh(leverGeo, titaniumMaterial);
    lever.position.set(sx * (barLen * 0.16), -0.005, 0.03);
    lever.rotation.y = sx * -0.15;
    bar.add(grip, lever);

    if (spec.style === 'naked' || spec.style === 'cafe') {
      const mStemGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.052, 8);
      const mDiscGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.012, 16);
      mDiscGeo.rotateX(Math.PI / 2);
      disposables.push(mStemGeo, mDiscGeo);
      const stem = new THREE.Mesh(mStemGeo, darkMeshMaterial);
      stem.position.set(sx * (barLen * 0.45), 0.032, 0);
      const disc = new THREE.Mesh(mDiscGeo, carbonTrimMaterial);
      disc.position.set(0, 0.03, 0);
      stem.add(disc);
      bar.add(stem);
    }

    steerPivot.add(bar);
  }

  // Front Wheel + Properly Top-Mounted Front Mudguard (+Y is theta = PI/2)
  const frontAxleGroup = new THREE.Group();
  frontAxleGroup.position.set(0, -spec.forkLen, trailOffset);
  frontAxleGroup.rotation.x = spec.rakeRad;
  steerPivot.add(frontAxleGroup);

  const frontFenderGeo = new THREE.CylinderGeometry(
    spec.frontRadius + 0.018,
    spec.frontRadius + 0.018,
    spec.frontWidth * 1.18,
    26,
    1,
    true,
    Math.PI * 0.22,
    Math.PI * 0.54
  );
  frontFenderGeo.rotateZ(Math.PI / 2);
  disposables.push(frontFenderGeo);
  const frontFender = new THREE.Mesh(
    frontFenderGeo,
    spec.style === 'cafe' ? chromeTrimMaterial : bodyMaterial
  );
  frontFender.castShadow = true;
  frontAxleGroup.add(frontFender);

  const frontWheelBuilt = buildMotorcycleWheel(
    spec.frontRadius,
    spec.frontWidth,
    true,
    spec.style === 'cafe',
    tireMaterial,
    wheelRimMaterial,
    rimLipMaterial,
    rotorMaterial,
    caliperMaterial,
    darkMeshMaterial,
    disposables
  );
  frontAxleGroup.add(frontWheelBuilt.wheelGroup);

  return {
    root,
    chassisGroup,
    isBike: true,
    bodyMaterial,
    accentMaterial,
    carbonTrimMaterial,
    glassMaterial,
    wheelRimMaterial,
    rimLipMaterial,
    caliperMaterial,
    headlightGlowMaterial,
    taillightGlowMaterial,
    wheelRadius: spec.rearRadius,
    frontWheels: [steerPivot],
    wheelMeshes: [],
    wheelSpinGroups: [frontWheelBuilt.spinPivot, rearWheelBuilt.spinPivot],
    wingGroup,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
