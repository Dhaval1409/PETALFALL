import * as THREE from 'three';
import type {
  AccessoriesState,
  AnimationName,
  CapeStyle,
  HeadphoneStyle,
  WingStyle,
} from '../types/rig';
import {
  buildAuraEffect,
  buildCobaltCrystalArm,
  buildCobaltQuadWings,
  buildCosmicBack,
  buildCrimsonArcaneSword,
  buildCrystalWings,
  buildForestWings,
  buildGiantSyringeBack,
  buildHeadpiece,
  buildObsidianGreatsword,
  buildPhantomSpirit,
  buildShoulderOrnaments,
  buildTwinKatanas,
  type AnimatedAccessoryHandle,
} from './robloxExtraAccessories';

/**
 * Generates a soft procedural feather-barb sheen texture for Angel Wings.
 */
function createFeatherTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fffdf9');
  grad.addColorStop(0.65, '#f6f3ec');
  grad.addColorStop(1, '#e8e2d5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine diagonal feather barbs radiating from central rachis
  ctx.lineWidth = 1.4;
  for (let y = 0; y < 256; y += 5) {
    ctx.strokeStyle = y % 10 === 0 ? 'rgba(203, 194, 178, 0.42)' : 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.lineTo(14, y + 26);
    ctx.moveTo(128, y);
    ctx.lineTo(242, y + 26);
    ctx.stroke();
  }

  // Central luminous quill shaft
  ctx.strokeStyle = 'rgba(255, 252, 240, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a procedural dark crimson/obsidian veined membrane texture for Devil Wings.
 */
function createDemonMembraneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 175);
  grad.addColorStop(0, '#7f1d1d');
  grad.addColorStop(0.58, '#450a0a');
  grad.addColorStop(1, '#1c070a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Organic leathery striations & dark veins
  for (let i = 0; i < 36; i++) {
    const startX = (i * 23) % 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(185, 28, 28, 0.28)' : 'rgba(15, 4, 6, 0.45)';
    ctx.lineWidth = 1.2 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.bezierCurveTo(
      startX + Math.sin(i) * 28,
      85,
      startX - Math.cos(i) * 24,
      170,
      startX + Math.sin(i * 0.7) * 18,
      256,
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a woven velvet/brocade fabric texture with subtle gold hem embroidery for Capes.
 */
function createCapeFabricTexture(style: Exclude<CapeStyle, 'none'>): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // White/light neutral base so material.color tints cleanly!
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#e8e8ee');
  grad.addColorStop(0.55, '#ffffff');
  grad.addColorStop(1, '#d2d4dc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical cloth weave & pleat shading
  for (let x = 0; x < 512; x += 4) {
    const fold = Math.sin((x / 512) * Math.PI * 10) * 14;
    ctx.fillStyle = fold > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, 0, 4, 512);
  }
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.025)';
    ctx.fillRect(0, y, 512, 2);
  }

  if (style === 'royal') {
    // Ornate golden trim band along bottom hem & side borders
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 468, 512, 16);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 464, 512, 4);
    ctx.fillRect(0, 484, 512, 4);

    // Side border strips
    ctx.fillStyle = '#eab308';
    ctx.fillRect(10, 0, 12, 488);
    ctx.fillRect(490, 0, 12, 488);

    // Subtle geometric diamond motifs along hem
    ctx.fillStyle = '#a16207';
    for (let x = 32; x < 490; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 470);
      ctx.lineTo(x + 8, 476);
      ctx.lineTo(x, 482);
      ctx.lineTo(x - 8, 476);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'hero') {
    // Sleek twin chevron racing accent along lower cape
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(40, 430);
    ctx.lineTo(256, 478);
    ctx.lineTo(472, 430);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(56, 408);
    ctx.lineTo(256, 452);
    ctx.lineTo(456, 408);
    ctx.stroke();
  } else {
    // Shadow cloak weathered silver rune border & smoky lower fade
    const darkFade = ctx.createLinearGradient(0, 340, 0, 512);
    darkFade.addColorStop(0, 'rgba(0,0,0,0)');
    darkFade.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = darkFade;
    ctx.fillRect(0, 340, 512, 172);

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 12, 476, 456);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a beveled 3D feather blade centered at its quill root (0, 0, 0)
 * and extending along +X (length) and ±Y (width).
 */
function createFeatherGeometry(length: number, width: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(length * 0.24, width * 0.56, length * 0.72, width * 0.46, length, 0);
  shape.bezierCurveTo(length * 0.72, -width * 0.4, length * 0.22, -width * 0.34, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.65,
    bevelSize: Math.min(0.018, width * 0.08),
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

interface WingRigHandle {
  group: THREE.Group;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  leftTipPivot?: THREE.Group;
  rightTipPivot?: THREE.Group;
  spinGroup?: THREE.Group;
  style: Exclude<WingStyle, 'none'>;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  texs: THREE.Texture[];
}

interface CapeRigHandle {
  group: THREE.Group;
  clothGeo: THREE.BufferGeometry;
  basePositions: Float32Array;
  rows: number;
  cols: number;
  style: Exclude<CapeStyle, 'none'>;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  texs: THREE.Texture[];
}

interface HeadphoneRigHandle {
  group: THREE.Group;
  style: Exclude<HeadphoneStyle, 'none'>;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
}

/**
 * Builds Grand, Big 3D Feathered Angel Wings (~5.4-unit wingspan) with
 * three overlapping sculpted feather tiers, curved dorsal wing-arm arches,
 * and an ornate gold filigree dorsal mount.
 */
function buildAngelWings(): WingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_AngelWings';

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

  const featherTex = createFeatherTexture();
  texs.push(featherTex);

  const primaryFeatherMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: featherTex,
      roughness: 0.42,
      metalness: 0.04,
      sheen: 0.75,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xfffbeb),
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.12,
    }),
  );

  const covertFeatherMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfffaf0,
      map: featherTex,
      roughness: 0.48,
      metalness: 0.05,
      sheen: 0.85,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(0xfde68a),
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.08,
    }),
  );

  const goldMountMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5c84c,
      metalness: 0.92,
      roughness: 0.2,
    }),
  );

  const gemMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.55,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
    }),
  );

  // Ornate central dorsal emblem mounting bracket on back
  const claspCrest = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.19, 1)),
    goldMountMat,
  );
  claspCrest.scale.set(1.15, 1.5, 0.45);
  claspCrest.castShadow = true;
  group.add(claspCrest);

  const centerGem = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.11, 0)),
    gemMat,
  );
  centerGem.scale.set(0.85, 1.35, 0.55);
  centerGem.position.z = -0.075;
  group.add(centerGem);

  // Shared sculpted feather geometries across tiers
  const outerPrimaryGeo = trackGeo(createFeatherGeometry(1.72, 0.34, 0.036));
  const midPrimaryGeo = trackGeo(createFeatherGeometry(1.42, 0.33, 0.036));
  const secondaryGeo = trackGeo(createFeatherGeometry(1.06, 0.3, 0.038));
  const shoulderPlumeGeo = trackGeo(createFeatherGeometry(0.68, 0.25, 0.04));

  const buildSingleWing = (side: 1 | -1): { pivot: THREE.Group; tipPivot: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.05, -0.04);

    // Sweeping wing-leading arch (graceful S-curve rising high above shoulders then sweeping wide)
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.48, 0.64, -0.14),
      new THREE.Vector3(side * 1.18, 1.02, -0.24),
      new THREE.Vector3(side * 1.86, 0.9, -0.2),
    ]);
    const archMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(archCurve, 20, 0.068, 8, false)),
      covertFeatherMat,
    );
    archMesh.castShadow = true;
    pivot.add(archMesh);

    // Gold decorative wing-shoulder trim band along upper arch
    const trimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, -0.03),
      new THREE.Vector3(side * 0.46, 0.68, -0.18),
      new THREE.Vector3(side * 1.04, 1.05, -0.28),
    ]);
    const trimMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(trimCurve, 14, 0.028, 7, false)),
      goldMountMat,
    );
    pivot.add(trimMesh);

    // Outer wing tip pivot for subtle secondary flex
    const tipPivot = new THREE.Group();
    tipPivot.position.set(side * 1.18, 0.96, -0.22);
    pivot.add(tipPivot);

    // TIER 1A: 6 Tall Outer Primary Flight Feathers (mounted on tipPivot for soaring 5.4u wingspan!)
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const f = new THREE.Mesh(outerPrimaryGeo, primaryFeatherMat);
      f.scale.set(
        1.14 - t * 0.24,
        1.02 - t * 0.1,
        1,
      );
      f.position.set(
        side * (0.04 + t * 0.56),
        0.04 - t * 0.34,
        -0.02 + t * 0.04,
      );
      // Fan from soaring upper-outer angle down to sweeping lower-outer fan
      const angle = 0.28 - t * 1.28;
      f.rotation.order = 'YXZ';
      if (side === 1) {
        f.rotation.set(0.08 - t * 0.14, 0.18 + t * 0.1, angle);
      } else {
        f.rotation.set(0.08 - t * 0.14, Math.PI - (0.18 + t * 0.1), angle);
      }
      f.castShadow = true;
      tipPivot.add(f);
    }

    // TIER 1B: 7 Long Inner Primary Feathers cascading down behind the torso
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const pt = archCurve.getPoint(0.14 + t * 0.62);
      const f = new THREE.Mesh(midPrimaryGeo, primaryFeatherMat);
      f.scale.set(1.06 - t * 0.12, 1.0, 1);
      f.position.set(pt.x, pt.y - 0.04, pt.z + 0.01);
      const angle = -1.25 + t * 0.52;
      f.rotation.order = 'YXZ';
      if (side === 1) {
        f.rotation.set(0.06, 0.16, angle);
      } else {
        f.rotation.set(0.06, Math.PI - 0.16, angle);
      }
      f.castShadow = true;
      pivot.add(f);
    }

    // TIER 2: 9 Lush Secondary Covert Feathers layered neatly over the primary roots
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const pt = archCurve.getPoint(0.08 + t * 0.86);
      const f = new THREE.Mesh(secondaryGeo, covertFeatherMat);
      f.scale.set(0.75 + Math.sin(t * Math.PI) * 0.38, 0.95, 1);
      f.position.set(pt.x, pt.y + 0.02, pt.z - 0.045);
      const angle = -1.1 + t * 0.92;
      f.rotation.order = 'YXZ';
      if (side === 1) {
        f.rotation.set(0.12, 0.22, angle);
      } else {
        f.rotation.set(0.12, Math.PI - 0.22, angle);
      }
      f.castShadow = true;
      pivot.add(f);
    }

    // TIER 3: 7 Plush Upper Shoulder Plumes creating full, regal angel silhouette
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const pt = archCurve.getPoint(0.04 + t * 0.64);
      const f = new THREE.Mesh(shoulderPlumeGeo, covertFeatherMat);
      f.scale.set(0.8 + t * 0.35, 0.92, 1);
      f.position.set(pt.x, pt.y + 0.05, pt.z - 0.085);
      const angle = -0.68 + t * 0.85;
      f.rotation.order = 'YXZ';
      if (side === 1) {
        f.rotation.set(0.16, 0.24, angle);
      } else {
        f.rotation.set(0.16, Math.PI - 0.24, angle);
      }
      pivot.add(f);
    }

    return { pivot, tipPivot };
  };

  const left = buildSingleWing(1);
  const right = buildSingleWing(-1);
  group.add(left.pivot, right.pivot);

  return {
    group,
    leftPivot: left.pivot,
    rightPivot: right.pivot,
    leftTipPivot: left.tipPivot,
    rightTipPivot: right.tipPivot,
    style: 'angel',
    geos,
    mats,
    texs,
  };
}

/**
 * Builds Dramatic 3D Devil / Demon Bat Wings (~5.0-unit wingspan) with
 * curved obsidian bone arms, upper wing-thumb claws, 4 finger spars, and
 * scalloped crimson-veined leather membranes.
 */
function buildDevilWings(): WingRigHandle {
  const group = new THREE.Group();
  group.name = 'Accessory_DevilWings';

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

  const memTex = createDemonMembraneTexture();
  texs.push(memTex);

  const boneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x18181f,
      roughness: 0.32,
      metalness: 0.45,
      clearcoat: 0.55,
      clearcoatRoughness: 0.25,
    }),
  );

  const clawMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.28,
      metalness: 0.25,
    }),
  );

  const membraneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      map: memTex,
      roughness: 0.56,
      metalness: 0.08,
      emissive: new THREE.Color(0x7f1d1d),
      emissiveIntensity: 0.26,
      side: THREE.DoubleSide,
    }),
  );

  const rubyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.2,
    }),
  );

  // Dark obsidian dorsal spine emblem with glowing crimson core
  const spinePlate = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.2, 0)),
    boneMat,
  );
  spinePlate.scale.set(1.1, 1.55, 0.45);
  spinePlate.castShadow = true;
  group.add(spinePlate);

  const rubyCore = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.1, 0)),
    rubyMat,
  );
  rubyCore.scale.set(0.8, 1.35, 0.55);
  rubyCore.position.z = -0.08;
  group.add(rubyCore);

  const buildSingleDemonWing = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0.06, -0.05);

    // Key anatomical bat-wing landmarks in local XY plane (extruded slightly back along -Z)
    const rootPt = new THREE.Vector3(0, 0, 0);
    const elbowPt = new THREE.Vector3(side * 0.62, 0.54, -0.14);
    const wristPt = new THREE.Vector3(side * 1.24, 1.12, -0.22);

    const tip1 = new THREE.Vector3(side * 2.52, 1.26, -0.28); // Upper soaring outer tip
    const tip2 = new THREE.Vector3(side * 2.26, 0.18, -0.24); // Mid-outer talon
    const tip3 = new THREE.Vector3(side * 1.58, -0.68, -0.18); // Mid-lower talon
    const tip4 = new THREE.Vector3(side * 0.84, -1.02, -0.12); // Inner lower talon
    const hipAnchor = new THREE.Vector3(side * 0.14, -0.66, -0.04);

    // Primary leading wing arm (root -> elbow -> wrist -> outer tip1)
    const armCurve = new THREE.CatmullRomCurve3([rootPt, elbowPt, wristPt, tip1]);
    const armMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(armCurve, 22, 0.055, 8, false)),
      boneMat,
    );
    armMesh.castShadow = true;
    pivot.add(armMesh);

    // 3 radiating finger spars from wristPt to tip2, tip3, tip4
    const fingers = [tip2, tip3, tip4];
    for (const tip of fingers) {
      const mid = new THREE.Vector3().addVectors(wristPt, tip).multiplyScalar(0.5);
      mid.y += 0.14;
      mid.z -= 0.04;
      const sparCurve = new THREE.CatmullRomCurve3([wristPt, mid, tip]);
      const sparMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(sparCurve, 12, 0.032, 7, false)),
        boneMat,
      );
      sparMesh.castShadow = true;
      pivot.add(sparMesh);
    }

    // Sharp curved horn/thumb claw perched atop the wing wrist joint
    const clawCurve = new THREE.CatmullRomCurve3([
      wristPt.clone(),
      wristPt.clone().add(new THREE.Vector3(side * 0.08, 0.24, 0.06)),
      wristPt.clone().add(new THREE.Vector3(side * 0.24, 0.42, 0.14)),
    ]);
    const clawMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(clawCurve, 10, 0.032, 6, false)),
      clawMat,
    );
    pivot.add(clawMesh);

    // Tip spike cones at outer finger ends
    const spikeGeo = trackGeo(new THREE.ConeGeometry(0.035, 0.18, 6));
    for (const tip of [tip1, tip2, tip3, tip4]) {
      const spike = new THREE.Mesh(spikeGeo, clawMat);
      spike.position.copy(tip);
      spike.rotation.z = side === 1 ? -1.4 : 1.4;
      pivot.add(spike);
    }

    // Scalloped bat-wing membrane built as a single crisp ExtrudeGeometry silhouette
    const memShape = new THREE.Shape();
    memShape.moveTo(rootPt.x, rootPt.y);
    memShape.quadraticCurveTo(elbowPt.x, elbowPt.y, wristPt.x, wristPt.y);
    memShape.quadraticCurveTo(side * 1.9, 1.32, tip1.x, tip1.y);
    // Scalloped concave web curves between each talon tip
    memShape.quadraticCurveTo(side * 2.02, 0.72, tip2.x, tip2.y);
    memShape.quadraticCurveTo(side * 1.66, -0.1, tip3.x, tip3.y);
    memShape.quadraticCurveTo(side * 1.08, -0.62, tip4.x, tip4.y);
    memShape.quadraticCurveTo(side * 0.48, -0.68, hipAnchor.x, hipAnchor.y);
    memShape.lineTo(rootPt.x, rootPt.y);

    const memGeo = trackGeo(
      new THREE.ExtrudeGeometry(memShape, {
        depth: 0.022,
        bevelEnabled: false,
        curveSegments: 12,
      }),
    );
    // Gently bow the membrane backward along -Z as X increases so it hugs the 3D bone spars
    const posAttr = memGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const xAbs = Math.abs(posAttr.getX(i));
      const zCurve = -0.02 - Math.min(0.24, xAbs * 0.105);
      posAttr.setZ(i, posAttr.getZ(i) + zCurve);
    }
    memGeo.computeVertexNormals();

    const memMesh = new THREE.Mesh(memGeo, membraneMat);
    memMesh.castShadow = true;
    memMesh.receiveShadow = true;
    pivot.add(memMesh);

    return pivot;
  };

  const leftPivot = buildSingleDemonWing(1);
  const rightPivot = buildSingleDemonWing(-1);
  group.add(leftPivot, rightPivot);

  return {
    group,
    leftPivot,
    rightPivot,
    style: 'devil',
    geos,
    mats,
    texs,
  };
}

/**
 * Builds a Long Flowing 3D Cape ('royal' | 'hero' | 'shadow') mounted non-destructively
 * onto the upper torso shoulders with sculpted shoulder clasps, draped chest chain,
 * and a multi-segment cloth mesh that ripples & billows smoothly in real time.
 */
function buildLongCape(style: Exclude<CapeStyle, 'none'>, colorHex: string): CapeRigHandle {
  const group = new THREE.Group();
  group.name = `Accessory_Cape_${style}`;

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

  const fabricTex = createCapeFabricTexture(style);
  texs.push(fabricTex);

  const capeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      map: fabricTex,
      roughness: style === 'hero' ? 0.42 : 0.72,
      metalness: style === 'hero' ? 0.12 : 0.04,
      sheen: 0.75,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color(colorHex).offsetHSL(0, 0, 0.25),
      side: THREE.DoubleSide,
    }),
  );

  const metalTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'shadow' ? 0x94a3b8 : 0xf5c84c,
      metalness: 0.9,
      roughness: 0.22,
    }),
  );

  const collarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'royal' ? 0xf8fafc : style === 'shadow' ? 0x1e293b : new THREE.Color(colorHex).multiplyScalar(0.85),
      roughness: style === 'royal' ? 0.92 : 0.65,
      metalness: 0.04,
    }),
  );

  // --- Sculpted Shoulder Yoke / Collar sitting cleanly atop UpperTorso (y = 1.50) ---
  const collarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.74, 1.46, 0.48),
    new THREE.Vector3(-0.98, 1.53, 0.06),
    new THREE.Vector3(-0.78, 1.54, -0.52),
    new THREE.Vector3(0, 1.53, -0.57),
    new THREE.Vector3(0.78, 1.54, -0.52),
    new THREE.Vector3(0.98, 1.53, 0.06),
    new THREE.Vector3(0.74, 1.46, 0.48),
  ]);
  const collarRadius = style === 'royal' ? 0.125 : 0.085;
  const collarMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(collarCurve, 28, collarRadius, 10, false)),
    collarMat,
  );
  collarMesh.castShadow = true;
  group.add(collarMesh);

  // Twin gilded shoulder medallions at upper chest corners
  const claspGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.125, 0.055, 16));
  claspGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.72, 0.72]) {
    const medallion = new THREE.Mesh(claspGeo, metalTrimMat);
    medallion.position.set(sx, 1.42, 0.535);
    medallion.castShadow = true;
    group.add(medallion);
  }

  // Draped front clasp chain across chest (stays safely at z = +0.55 outside torso)
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.72, 1.42, 0.55),
    new THREE.Vector3(-0.34, 1.24, 0.565),
    new THREE.Vector3(0, 1.18, 0.57),
    new THREE.Vector3(0.34, 1.24, 0.565),
    new THREE.Vector3(0.72, 1.42, 0.55),
  ]);
  const chainMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(chainCurve, 18, 0.024, 7, false)),
    metalTrimMat,
  );
  group.add(chainMesh);

  // --- Long Multi-Segment Draping Cape Cloth Mesh ---
  // Starts at shoulders (y = 1.50, z = -0.53) and sweeps long down toward ankles (length = 3.45!)
  const cols = 16;
  const rows = 20;
  const capeLength = style === 'royal' ? 3.5 : style === 'shadow' ? 3.4 : 3.25;
  const topHalfWidth = style === 'royal' ? 0.94 : 0.88;
  const bottomHalfWidth = style === 'royal' ? 1.48 : style === 'shadow' ? 1.38 : 1.3;

  const vertCount = (cols + 1) * (rows + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = top shoulder edge, 1 = bottom hem
    const halfW = THREE.MathUtils.lerp(topHalfWidth, bottomHalfWidth, Math.pow(v, 0.85));

    for (let c = 0; c <= cols; c++) {
      const u = c / cols; // 0..1 left-to-right
      const uSigned = u * 2 - 1; // -1..+1
      const idx = r * (cols + 1) + c;

      // Subtle wrap-around curvature across X so cape hugs shoulders cleanly & flares backward
      const x = uSigned * halfW;
      const shoulderWrapZ = (1 - uSigned * uSigned) * -0.08;
      // Draped pleats along the cloth width
      const pleatZ = Math.sin(u * Math.PI * 6) * 0.045 * Math.pow(v, 0.9);
      // Natural trailing sweep behind the torso/legs (never intersects torso at z=-0.50)
      const backSweepZ = -0.54 - v * 0.44 - v * v * 0.18 + shoulderWrapZ + pleatZ;

      // Hem shaping: royal gentle royal curve, shadow tattered jagged points, hero sleek taper
      let hemOffset = 0;
      if (style === 'shadow') {
        const jag = Math.abs(Math.sin(u * Math.PI * 5));
        hemOffset = jag * 0.28 * Math.pow(v, 3);
      } else if (style === 'royal') {
        hemOffset = -(1 - uSigned * uSigned) * 0.14 * v;
      } else {
        hemOffset = Math.abs(uSigned) * 0.12 * v;
      }

      const y = 1.50 - v * capeLength + hemOffset;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = backSweepZ;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - v;
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = (r + 1) * (cols + 1) + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const clothGeo = trackGeo(new THREE.BufferGeometry());
  clothGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  clothGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  clothGeo.setIndex(indices);
  clothGeo.computeVertexNormals();

  const clothMesh = new THREE.Mesh(clothGeo, capeMat);
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  group.add(clothMesh);

  return {
    group,
    clothGeo,
    basePositions: new Float32Array(positions),
    rows,
    cols,
    style,
    geos,
    mats,
    texs,
  };
}

/**
 * Builds detailed multi-part Over-Ear Headphones ('studio' | 'cyber' | 'gold')
 * mounted non-destructively onto `j.head` clearing all hairstyles.
 */
function buildStylizedHeadphones(style: Exclude<HeadphoneStyle, 'none'>): HeadphoneRigHandle {
  const group = new THREE.Group();
  group.name = `Accessory_Headphones_${style}`;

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

  const palettes: Record<
    Exclude<HeadphoneStyle, 'none'>,
    { shell: number; accent: number; emissive: number; emissiveIntensity: number; metalness: number }
  > = {
    studio: { shell: 0xd1d5db, accent: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, metalness: 0.72 },
    cyber: { shell: 0x18181b, accent: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.45, metalness: 0.55 },
    gold: { shell: 0xf5c84c, accent: 0xfef3c7, emissive: 0xd97706, emissiveIntensity: 0.35, metalness: 0.92 },
  };
  const pal = palettes[style];

  const shellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: pal.shell,
      roughness: 0.24,
      metalness: pal.metalness,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.38,
      metalness: 0.65,
    }),
  );
  const cushionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: style === 'gold' ? 0x292524 : 0x11151d,
      roughness: 0.85,
      metalness: 0.04,
    }),
  );
  const ringMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.accent,
      emissive: pal.emissive,
      emissiveIntensity: pal.emissiveIntensity,
      roughness: 0.22,
      metalness: 0.4,
    }),
  );

  // Sculpted padded headband arch clearing hair cleanly (head center at y=0.54, radius=0.56)
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.68, 0.56, 0),
    new THREE.Vector3(-0.66, 1.06, 0),
    new THREE.Vector3(-0.34, 1.32, 0),
    new THREE.Vector3(0, 1.37, 0),
    new THREE.Vector3(0.34, 1.32, 0),
    new THREE.Vector3(0.66, 1.06, 0),
    new THREE.Vector3(0.68, 0.56, 0),
  ]);
  const bandMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(archCurve, 28, 0.055, 10, false)),
    shellMat,
  );
  bandMesh.scale.set(1, 1, 1.75);
  bandMesh.castShadow = true;
  group.add(bandMesh);

  // Soft leatherette top cushion pad underneath the arch
  const padCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 1.27, 0),
    new THREE.Vector3(0, 1.325, 0),
    new THREE.Vector3(0.36, 1.27, 0),
  ]);
  const padMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(padCurve, 14, 0.048, 8, false)),
    cushionMat,
  );
  padMesh.scale.set(1, 1, 1.65);
  group.add(padMesh);

  // Left & Right Over-Ear Cups with plush cushions, brushed housing & LED accent rings
  const cushionGeo = trackGeo(new THREE.TorusGeometry(0.165, 0.068, 12, 24));
  cushionGeo.rotateY(Math.PI / 2);

  const cupShellGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.225, 0.13, 24));
  cupShellGeo.rotateZ(Math.PI / 2);

  const capGeo = trackGeo(new THREE.CylinderGeometry(0.135, 0.155, 0.04, 20));
  capGeo.rotateZ(Math.PI / 2);

  const ledRingGeo = trackGeo(new THREE.TorusGeometry(0.152, 0.015, 8, 24));
  ledRingGeo.rotateY(Math.PI / 2);

  const yokeGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.18, 0.07));

  for (const side of [-1, 1]) {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(side * 0.65, 0.54, 0);
    group.add(cupGroup);

    const yoke = new THREE.Mesh(yokeGeo, darkMetalMat);
    yoke.position.set(side * 0.04, 0.14, 0);
    cupGroup.add(yoke);

    const cushion = new THREE.Mesh(cushionGeo, cushionMat);
    cushion.position.set(-side * 0.03, 0, 0);
    cupGroup.add(cushion);

    const shell = new THREE.Mesh(cupShellGeo, shellMat);
    shell.position.set(side * 0.055, 0, 0);
    shell.castShadow = true;
    cupGroup.add(shell);

    const ledRing = new THREE.Mesh(ledRingGeo, ringMat);
    ledRing.position.set(side * 0.122, 0, 0);
    cupGroup.add(ledRing);

    const cap = new THREE.Mesh(capGeo, darkMetalMat);
    cap.position.set(side * 0.128, 0, 0);
    cupGroup.add(cap);
  }

  return { group, style, geos, mats };
}

/**
 * Non-destructive secondary mesh Accessories layer attached as child groups
 * to the character's Upper Torso (`j.waist`) and Head (`j.head`).
 * Never alters or deforms the base R15 character geometry or UV clothing.
 */
export class RobloxAccessoriesLayer {
  public readonly torsoMount = new THREE.Group();
  public readonly headMount = new THREE.Group();
  public readonly rightArmMount = new THREE.Group();

  private readonly wingAnchor = new THREE.Group();
  private readonly capeAnchor = new THREE.Group();
  private readonly shoulderAnchor = new THREE.Group();
  private readonly auraAnchor = new THREE.Group();
  private readonly headpieceAnchor = new THREE.Group();

  private wingRig: WingRigHandle | null = null;
  private capeRig: CapeRigHandle | null = null;
  private headphoneRig: HeadphoneRigHandle | null = null;
  private headpieceRig: AnimatedAccessoryHandle | null = null;
  private auraRig: AnimatedAccessoryHandle | null = null;
  private shoulderRig: AnimatedAccessoryHandle | null = null;
  private rightArmRig: AnimatedAccessoryHandle | null = null;

  private activeConfig: AccessoriesState = {
    wingStyle: 'none',
    wingScale: 1.0,
    capeStyle: 'none',
    capeColor: '#b91c1c',
    headphoneStyle: 'studio',
    headpieceStyle: 'none',
    auraStyle: 'none',
    shoulderStyle: 'none',
  };

  private animClock = 0;

  constructor() {
    this.torsoMount.name = 'AccessoriesLayer_Torso';
    this.headMount.name = 'AccessoriesLayer_Head';
    this.rightArmMount.name = 'AccessoriesLayer_RightArm';

    this.wingAnchor.name = 'Accessories_WingsMount';
    this.wingAnchor.position.set(0, 1.06, -0.52);

    this.capeAnchor.name = 'Accessories_CapeMount';
    this.capeAnchor.position.set(0, 0, 0);

    this.shoulderAnchor.name = 'Accessories_ShouldersMount';
    this.auraAnchor.name = 'Accessories_AuraMount';
    this.headpieceAnchor.name = 'Accessories_HeadpieceMount';

    this.torsoMount.add(this.capeAnchor, this.wingAnchor, this.shoulderAnchor, this.auraAnchor);
    this.headMount.add(this.headpieceAnchor);
  }

  private disposeWingRig(): void {
    if (!this.wingRig) return;
    this.wingAnchor.remove(this.wingRig.group);
    this.wingRig.geos.forEach((g) => g.dispose());
    this.wingRig.mats.forEach((m) => m.dispose());
    this.wingRig.texs.forEach((t) => t.dispose());
    this.wingRig = null;
  }

  private disposeCapeRig(): void {
    if (!this.capeRig) return;
    this.capeAnchor.remove(this.capeRig.group);
    this.capeRig.geos.forEach((g) => g.dispose());
    this.capeRig.mats.forEach((m) => m.dispose());
    this.capeRig.texs.forEach((t) => t.dispose());
    this.capeRig = null;
  }

  private disposeHeadphoneRig(): void {
    if (!this.headphoneRig) return;
    this.headMount.remove(this.headphoneRig.group);
    this.headphoneRig.geos.forEach((g) => g.dispose());
    this.headphoneRig.mats.forEach((m) => m.dispose());
    this.headphoneRig = null;
  }

  private disposeHeadpieceRig(): void {
    if (!this.headpieceRig) return;
    this.headpieceAnchor.remove(this.headpieceRig.group);
    this.headpieceRig.dispose();
    this.headpieceRig = null;
  }

  private disposeAuraRig(): void {
    if (!this.auraRig) return;
    this.auraAnchor.remove(this.auraRig.group);
    this.auraRig.dispose();
    this.auraRig = null;
  }

  private disposeShoulderRig(): void {
    if (!this.shoulderRig) return;
    this.shoulderAnchor.remove(this.shoulderRig.group);
    this.shoulderRig.dispose();
    this.shoulderRig = null;
  }

  private disposeRightArmRig(): void {
    if (!this.rightArmRig) return;
    this.rightArmMount.remove(this.rightArmRig.group);
    this.rightArmRig.dispose();
    this.rightArmRig = null;
  }

  public setConfig(next: AccessoriesState): void {
    // 1. Wings / Back Decorations (rebuild only when style changes; scale updates instantaneously)
    if (next.wingStyle !== (this.wingRig?.style ?? 'none')) {
      this.disposeWingRig();
      if (next.wingStyle === 'angel') {
        this.wingRig = buildAngelWings();
      } else if (next.wingStyle === 'devil') {
        this.wingRig = buildDevilWings();
      } else if (next.wingStyle === 'crystal') {
        this.wingRig = buildCrystalWings();
      } else if (next.wingStyle === 'cosmic') {
        this.wingRig = buildCosmicBack();
      } else if (next.wingStyle === 'forest') {
        this.wingRig = buildForestWings();
      } else if (next.wingStyle === 'twinKatanas') {
        this.wingRig = buildTwinKatanas();
      } else if (next.wingStyle === 'cobaltQuad') {
        this.wingRig = buildCobaltQuadWings();
      } else if (next.wingStyle === 'obsidianGreatsword') {
        this.wingRig = buildObsidianGreatsword();
      } else if (next.wingStyle === 'phantomSpirit') {
        this.wingRig = buildPhantomSpirit();
      } else if (next.wingStyle === 'giantSyringe') {
        this.wingRig = buildGiantSyringeBack();
      } else if (next.wingStyle === 'crimsonArcaneSword') {
        this.wingRig = buildCrimsonArcaneSword();
      }
      if (this.wingRig) {
        this.wingAnchor.add(this.wingRig.group);
      }
    }
    if (this.wingRig) {
      this.wingRig.group.scale.setScalar(next.wingScale);
    }

    // Offset wing clasp cleanly behind cape collar if both are worn together
    this.wingAnchor.position.z = next.capeStyle !== 'none' ? -0.61 : -0.52;

    // 2. Long Flowing Cape (rebuild if style changes; live-tint color without rebuild!)
    if (next.capeStyle !== (this.capeRig?.style ?? 'none')) {
      this.disposeCapeRig();
      if (next.capeStyle !== 'none') {
        this.capeRig = buildLongCape(next.capeStyle, next.capeColor);
        this.capeAnchor.add(this.capeRig.group);
      }
    } else if (this.capeRig && next.capeColor !== this.activeConfig.capeColor) {
      const clothMat = this.capeRig.mats[0];
      if (clothMat instanceof THREE.MeshPhysicalMaterial) {
        clothMat.color.set(next.capeColor);
        clothMat.sheenColor.set(next.capeColor).offsetHSL(0, 0, 0.25);
      }
    }

    // 3. Headphones
    if (next.headphoneStyle !== (this.headphoneRig?.style ?? 'none')) {
      this.disposeHeadphoneRig();
      if (next.headphoneStyle !== 'none') {
        this.headphoneRig = buildStylizedHeadphones(next.headphoneStyle);
        this.headMount.add(this.headphoneRig.group);
      }
    }

    // 4. Extra-Rare Headpiece (Crowns, Halos, Horns, Giant Antlers + Flower Crown)
    if (next.headpieceStyle !== (this.headpieceRig?.style ?? 'none')) {
      this.disposeHeadpieceRig();
      if (next.headpieceStyle !== 'none') {
        this.headpieceRig = buildHeadpiece(next.headpieceStyle);
        this.headpieceAnchor.add(this.headpieceRig.group);
      }
    }

    // 5. Extra-Rare Shoulder Ornaments (Frozen Crystal, Divine, Abyss, Forest)
    if (next.shoulderStyle !== (this.shoulderRig?.style ?? 'none')) {
      this.disposeShoulderRig();
      if (next.shoulderStyle !== 'none') {
        this.shoulderRig = buildShoulderOrnaments(next.shoulderStyle);
        this.shoulderAnchor.add(this.shoulderRig.group);
      }
    }

    // 6. Extra-Rare Orbiting Auras (Golden Rings, Dark Crystals, Planets, Snowflakes, Butterflies)
    if (next.auraStyle !== (this.auraRig?.style ?? 'none')) {
      this.disposeAuraRig();
      if (next.auraStyle !== 'none') {
        this.auraRig = buildAuraEffect(next.auraStyle);
        this.auraAnchor.add(this.auraRig.group);
      }
    }

    // 7. 3D Glowing Cobalt Crystal Right-Arm Cluster (attached non-destructively to j.rightElbow!)
    const wantsCrystalArm = next.auraStyle === 'cobaltCrystal' || next.shoulderStyle === 'cobaltReaper';
    if (wantsCrystalArm && !this.rightArmRig) {
      this.rightArmRig = buildCobaltCrystalArm();
      this.rightArmMount.add(this.rightArmRig.group);
    } else if (!wantsCrystalArm && this.rightArmRig) {
      this.disposeRightArmRig();
    }

    this.activeConfig = { ...next };
  }

  public update(animation: AnimationName, animTime: number, isPlaying: boolean, rawDelta: number): void {
    if (isPlaying) {
      this.animClock += rawDelta;
    }
    const t = this.animClock;

    const isFlying = animation === 'fly' || animation === 'floatingMeditation' || animation === 'skyEmperor';
    const isMovingFast = isFlying || animation === 'run' || animation === 'bikeRide' || animation === 'backflip';
    const isMoving = animation === 'walk' || animation === 'griddy' || animation === 'moonwalk' || animation === 'jump';
    const isSeated =
      animation === 'sit' ||
      animation === 'campfireSit' ||
      animation === 'darkKingThrone' ||
      animation === 'swordThrone' ||
      animation === 'skyEmperor' ||
      animation === 'floatingMeditation' ||
      animation === 'royalKneel';

    // --- Live Wing Flap, Feather Flex, Cosmic Astrolabe Spin & Stable Twin Katanas ---
    if (this.wingRig) {
      if (this.wingRig.style === 'twinKatanas') {
        // Katanas stay strapped firmly across the back with subtle energetic micro-sway
        const microSway = Math.sin(t * 2.6) * 0.014;
        this.wingRig.leftPivot.rotation.z = -0.62 + microSway;
        this.wingRig.rightPivot.rotation.z = -0.74 - microSway * 0.8;
        this.wingRig.leftPivot.rotation.y = 0;
        this.wingRig.rightPivot.rotation.y = 0;
      } else if (this.wingRig.style === 'obsidianGreatsword') {
        // Massive obsidian greatsword stays strapped cleanly across back; pommel chain + diamond charm swing smoothly
        const microSway = Math.sin(t * 2.1) * 0.012;
        this.wingRig.leftPivot.rotation.z = -0.68 + microSway;
        this.wingRig.leftPivot.rotation.y = 0;
        const chainAmp = isFlying ? 0.34 : isMovingFast ? 0.24 : isMoving ? 0.16 : 0.09;
        this.wingRig.rightPivot.rotation.z = Math.sin(t * 3.1) * chainAmp;
        this.wingRig.rightPivot.rotation.x = Math.cos(t * 2.3) * chainAmp * 0.65;
        this.wingRig.rightPivot.rotation.y = Math.sin(t * 1.9) * 0.14;
      } else if (this.wingRig.style === 'crimsonArcaneSword') {
        // Massive molten-cracked Crimson Arcane Greatsword rests diagonally across back with ominous subtle sway
        const swayAmp = isFlying ? 0.036 : isMovingFast ? 0.025 : 0.012;
        this.wingRig.leftPivot.rotation.z = -0.6 + Math.sin(t * 2.4) * swayAmp;
        this.wingRig.leftPivot.rotation.y = 0;
      } else if (this.wingRig.style === 'giantSyringe') {
        // Giant glowing blue syringe stays strapped diagonally across back with subtle recoil/run sway
        const swayAmp = isFlying ? 0.045 : isMovingFast ? 0.032 : 0.014;
        this.wingRig.leftPivot.rotation.z = -0.68 + Math.sin(t * 3.2) * swayAmp;
        this.wingRig.leftPivot.rotation.y = 0;
        if (this.wingRig.spinGroup) {
          // Subtle glowing serum bubble pulse inside the syringe barrel
          const pulse = 1 + Math.sin(t * 4.5) * 0.045;
          this.wingRig.spinGroup.scale.set(1, pulse, 1);
        }
      } else if (this.wingRig.style === 'phantomSpirit') {
        // Towering spectral phantom Stand floats & breathes menacingly behind the character with claw sway
        const bob = Math.sin(t * 2.1) * (isFlying ? 0.18 : 0.11);
        this.wingRig.group.position.y = bob;
        if (this.wingRig.spinGroup) {
          this.wingRig.spinGroup.rotation.z = Math.sin(t * 1.45) * 0.045;
          this.wingRig.spinGroup.rotation.y = Math.sin(t * 1.1) * 0.06;
        }
        const clawSway = Math.sin(t * 2.4) * (isFlying ? 0.16 : 0.095);
        const clawReach = Math.cos(t * 1.85) * 0.08;
        this.wingRig.leftPivot.rotation.set(clawReach, -0.05 + clawSway * 0.45, clawSway);
        this.wingRig.rightPivot.rotation.set(-clawReach, 0.05 - clawSway * 0.45, -clawSway);
      } else {
        const isDevil = this.wingRig.style === 'devil';
        const isCosmic = this.wingRig.style === 'cosmic';
        const flapFreq = isFlying ? 2.8 : isMovingFast ? 4.8 : isMoving ? 3.2 : isSeated ? 1.5 : 2.2;
        const flapAmp = isCosmic
          ? (isFlying ? 0.16 : 0.08)
          : isFlying
            ? 0.46
            : isMovingFast
              ? 0.3
              : isMoving
                ? 0.2
                : isSeated
                  ? 0.08
                  : 0.14;
        const baseSweepY = isCosmic ? 0.16 : isFlying ? 0.22 : isSeated ? 0.56 : isDevil ? 0.34 : 0.28;

        const phase = isFlying ? animTime * flapFreq : t * flapFreq;
        const wave = Math.sin(phase);
        const lift = Math.cos(phase) * (isFlying ? 0.18 : isMovingFast ? 0.1 : 0.045);

        this.wingRig.leftPivot.rotation.y = -baseSweepY - wave * flapAmp;
        this.wingRig.rightPivot.rotation.y = baseSweepY + wave * flapAmp;

        this.wingRig.leftPivot.rotation.z = lift;
        this.wingRig.rightPivot.rotation.z = -lift;

        if (this.wingRig.leftTipPivot && this.wingRig.rightTipPivot) {
          const lagWave = Math.sin(phase - 0.65) * flapAmp * (isFlying ? 0.58 : 0.45);
          this.wingRig.leftTipPivot.rotation.y = -lagWave;
          this.wingRig.rightTipPivot.rotation.y = lagWave;
        }

        if (this.wingRig.spinGroup) {
          this.wingRig.spinGroup.rotation.z = t * (isFlying ? 0.95 : 0.42);
        }
      }
    }

    // --- Live Headpiece, Shoulder, Crystal Arm & Aura Animations ---
    this.headpieceRig?.update(t, isFlying, isSeated);
    this.shoulderRig?.update(t, isFlying, isSeated);
    this.rightArmRig?.update(t, isFlying, isSeated);
    this.auraRig?.update(t, isFlying, isSeated);

    // --- Live Flowing Cape Cloth Billow Physics (zero per-frame allocations) ---
    if (this.capeRig) {
      const { clothGeo, basePositions, rows, cols } = this.capeRig;
      const posAttr = clothGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;

      const windStrength = isFlying ? 0.78 : isMovingFast ? 0.58 : isMoving ? 0.34 : isSeated ? 0.16 : 0.22;
      const windFreq = isFlying ? 9.2 : isMovingFast ? 7.2 : isMoving ? 4.8 : 2.9;
      const billowLift = isFlying ? 0.86 : isMovingFast ? 0.68 : isSeated ? 0.52 : isMoving ? 0.28 : 0.08;
      const yLiftFactor = isFlying ? 0.32 : isSeated ? 0.38 : isMovingFast ? 0.24 : 0.04;

      const rowStride = cols + 1;
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const vFlex = v * v;

        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const idx = (r * rowStride + c) * 3;

          const bx = basePositions[idx];
          const by = basePositions[idx + 1];
          const bz = basePositions[idx + 2];

          const wavePrimary = Math.sin(t * windFreq - v * 4.4 + u * 2.1);
          const waveRipple = Math.cos(t * (windFreq * 1.45) - v * 6.5 - u * 4.2);

          const dz = -billowLift * vFlex + (wavePrimary * 0.2 + waveRipple * 0.07) * windStrength * vFlex;
          const dx = wavePrimary * 0.08 * windStrength * vFlex * (u * 2 - 1);
          const dy = yLiftFactor * vFlex + Math.abs(wavePrimary) * 0.05 * windStrength * vFlex;

          arr[idx] = bx + dx;
          arr[idx + 1] = by + dy;
          arr[idx + 2] = bz + dz;
        }
      }

      posAttr.needsUpdate = true;
      if (isPlaying || animTime === 0) {
        clothGeo.computeVertexNormals();
      }
    }
  }

  public dispose(): void {
    this.disposeWingRig();
    this.disposeCapeRig();
    this.disposeHeadphoneRig();
    this.disposeHeadpieceRig();
    this.disposeAuraRig();
    this.disposeShoulderRig();
    this.disposeRightArmRig();
  }
}
