import * as THREE from 'three';
import type { AnimationName } from '../types/rig';

/**
 * Shared bicycle kinematic constants so the 3D Bicycle stage prop and the
 * character's leg-pedaling IK in `animations.ts` stay 100% locked together.
 */
export const BIKE_CONFIG = {
  crankRate: 5.4, // rad/sec at 1.0x speed
  crankRadius: 0.34,
  bbY: 0.76,
  bbZ: 0.08,
  pedalX: 0.52,
  wheelRadius: 0.72,
  rearWheelZ: -1.18,
  frontWheelZ: 1.38,
  steerRate: 1.4,
  steerAmpRad: 0.075,
} as const;

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

function createBarkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(0, 0, 256, 256);

  // Longitudinal bark ridges
  for (let i = 0; i < 95; i++) {
    const x = (i / 95) * 256;
    const w = 1.5 + (i % 4);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(34, 20, 11, 0.55)' : 'rgba(130, 88, 52, 0.28)';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i * 1.7) * 5,
      86,
      x - Math.cos(i * 1.3) * 5,
      172,
      x,
      256,
    );
    ctx.stroke();
  }

  // Subtle horizontal bark cracks
  for (let i = 0; i < 42; i++) {
    const x = (i * 53) % 256;
    const y = (i * 37) % 256;
    ctx.fillStyle = 'rgba(28, 16, 8, 0.35)';
    ctx.fillRect(x, y, 8 + (i % 12), 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createLogEndCapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#d4a373';
  ctx.fillRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;

  // Outer bark rim
  ctx.fillStyle = '#4a2e1a';
  ctx.beginPath();
  ctx.arc(cx, cy, 126, 0, Math.PI * 2);
  ctx.fill();

  // Inner heartwood gradient
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 114);
  grad.addColorStop(0, '#a97447');
  grad.addColorStop(0.55, '#d4a373');
  grad.addColorStop(0.92, '#e3be93');
  grad.addColorStop(1, '#7a4f2b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.fill();

  // Concentric growth rings
  for (let r = 12; r < 110; r += 9) {
    ctx.strokeStyle = 'rgba(104, 62, 30, 0.36)';
    ctx.lineWidth = r % 18 === 0 ? 2 : 1.1;
    ctx.beginPath();
    ctx.arc(cx + Math.sin(r) * 2, cy + Math.cos(r) * 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radial drying checks
  ctx.strokeStyle = 'rgba(62, 36, 18, 0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.62 + 0.35;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface EmberParticle {
  mesh: THREE.Mesh;
  phase: number;
  speed: number;
  radius: number;
  angleOffset: number;
  height: number;
}

interface FlamePart {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseScaleY: number;
  baseScaleXZ: number;
  phase: number;
  freq: number;
}

/**
 * Manages grounded, animated 3D stage props attached to `rig.root`:
 * - Multi-part 3D Bicycle for `bikeRide`
 * - Stone-Ring Campfire + Rustic Log Bench + flickering warm firelight for `campfireSit`
 */
export class StagePropsManager {
  public readonly group = new THREE.Group();

  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];

  // Bicycle references
  private readonly bikeGroup = new THREE.Group();
  private frontWheelSpin!: THREE.Group;
  private rearWheelSpin!: THREE.Group;
  private crankSpin!: THREE.Group;
  private leftPedalPivot!: THREE.Group;
  private rightPedalPivot!: THREE.Group;
  private frontSteerPivot!: THREE.Group;

  // Campfire + Log Bench references
  private readonly campfireGroup = new THREE.Group();
  private fireLight!: THREE.PointLight;
  private emberBedMat!: THREE.MeshStandardMaterial;
  private readonly flames: FlamePart[] = [];
  private readonly embers: EmberParticle[] = [];
  private fireClock = 0;

  // 1. Dark King Throne (Black & Gold Royal Throne)
  private readonly darkKingThroneGroup = new THREE.Group();
  private darkKingLight!: THREE.PointLight;
  private darkKingCrownRing!: THREE.Mesh;

  // 2. Floating Meditation (Glowing Energy Rune Ring + Translucent Aura Sphere + Rising Ki Motes)
  private readonly meditationGroup = new THREE.Group();
  private meditationLight!: THREE.PointLight;
  private meditationFloorRing!: THREE.Mesh;
  private meditationInnerRing!: THREE.Mesh;
  private meditationAuraSphere!: THREE.Mesh;
  private readonly meditationMotes: EmberParticle[] = [];

  // 3. Sword Throne (Giant Forged Dark-Steel & Molten Crimson Blade Throne)
  private readonly swordThroneGroup = new THREE.Group();
  private swordThroneLight!: THREE.PointLight;
  private swordThroneCoreMat!: THREE.MeshStandardMaterial;
  private readonly swordSparks: EmberParticle[] = [];

  // 4. Sky Emperor (Golden Floating Throne + Billowing 3D Clouds + Orbiting Royal Rings)
  private readonly skyEmperorGroup = new THREE.Group();
  private skyEmperorFloatPivot!: THREE.Group;
  private skyEmperorLight!: THREE.PointLight;
  private skyHaloOuter!: THREE.Mesh;
  private skyHaloInner!: THREE.Mesh;
  private readonly skyClouds: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }> = [];
  private readonly skyStars: EmberParticle[] = [];

  // 5. Royal Kneel (Glowing Golden-Silver Knightly Crest Floor Sigil + Ascending Honor Motes)
  private readonly royalKneelGroup = new THREE.Group();
  private royalKneelLight!: THREE.PointLight;
  private royalSigilOuter!: THREE.Mesh;
  private royalSigilInner!: THREE.Mesh;
  private readonly royalMotes: EmberParticle[] = [];

  private specialClock = 0;

  constructor() {
    this.group.name = 'StagePropsRoot';
    this.buildBicycle();
    this.buildCampfireScene();
    this.buildDarkKingThrone();
    this.buildFloatingMeditation();
    this.buildSwordThrone();
    this.buildSkyEmperor();
    this.buildRoyalKneel();

    this.bikeGroup.visible = false;
    this.campfireGroup.visible = false;
    this.darkKingThroneGroup.visible = false;
    this.meditationGroup.visible = false;
    this.swordThroneGroup.visible = false;
    this.skyEmperorGroup.visible = false;
    this.royalKneelGroup.visible = false;
    this.group.add(
      this.bikeGroup,
      this.campfireGroup,
      this.darkKingThroneGroup,
      this.meditationGroup,
      this.swordThroneGroup,
      this.skyEmperorGroup,
      this.royalKneelGroup,
    );
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }

  private addTubeBetween(
    parent: THREE.Object3D,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    radius: number,
    mat: THREE.Material,
    radialSegments = 12,
  ): THREE.Mesh {
    _vA.set(ax, ay, az);
    _vB.set(bx, by, bz);
    const len = _vA.distanceTo(_vB);
    _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
    _vDir.subVectors(_vB, _vA).normalize();

    const geo = this.trackGeo(new THREE.CylinderGeometry(radius, radius, len, radialSegments));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(_vMid);
    mesh.quaternion.setFromUnitVectors(_yAxis, _vDir);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private buildWheel(
    tireMat: THREE.Material,
    rimMat: THREE.Material,
    spokeMat: THREE.Material,
    hubMat: THREE.Material,
  ): THREE.Group {
    const wheel = new THREE.Group();
    const R = BIKE_CONFIG.wheelRadius;
    const tireTube = 0.075;
    const tireMajor = R - tireTube; // outer radius == 0.72 so tire rests flush at y=0

    // Rubber tire torus oriented in the YZ plane (rotation around X)
    const tireGeo = this.trackGeo(new THREE.TorusGeometry(tireMajor, tireTube, 14, 34));
    tireGeo.rotateY(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheel.add(tire);

    // Metallic alloy rim inside tire
    const rimGeo = this.trackGeo(new THREE.TorusGeometry(tireMajor - 0.055, 0.032, 10, 32));
    rimGeo.rotateY(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheel.add(rim);

    // Center axle hub
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.24, 14));
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    wheel.add(hub);

    // 8 radial steel spokes (4 full-diameter spokes crossing the hub)
    const spokeGeo = this.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, (tireMajor - 0.06) * 2, 6));
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(spokeGeo, spokeMat);
      spoke.rotation.x = (i * Math.PI) / 4;
      wheel.add(spoke);
    }

    // Small amber spoke reflector so wheel spin reads clearly from every angle
    const reflGeo = this.trackGeo(new THREE.BoxGeometry(0.025, 0.11, 0.05));
    const reflMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
    );
    const refl = new THREE.Mesh(reflGeo, reflMat);
    refl.position.set(0, tireMajor - 0.17, 0);
    wheel.add(refl);

    return wheel;
  }

  private buildBicycle(): void {
    this.bikeGroup.name = 'StageProp_Bicycle';

    // Materials with realistic roughness/metalness contrast
    const frameMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdc2626, // Metallic crimson touring frame
        metalness: 0.65,
        roughness: 0.24,
        clearcoat: 0.9,
        clearcoatRoughness: 0.14,
      }),
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdce3ec,
        metalness: 0.92,
        roughness: 0.18,
      }),
    );
    const darkAlloyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e242e,
        metalness: 0.55,
        roughness: 0.42,
      }),
    );
    const rubberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x14171d,
        metalness: 0.04,
        roughness: 0.88,
      }),
    );
    const saddleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x262220,
        metalness: 0.08,
        roughness: 0.65,
      }),
    );
    const goldAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.85,
        roughness: 0.22,
      }),
    );
    const headlightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde68a,
        emissiveIntensity: 0.85,
        roughness: 0.15,
      }),
    );
    const tailLightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );

    const { wheelRadius: R, rearWheelZ, frontWheelZ, bbY, bbZ, crankRadius, pedalX } = BIKE_CONFIG;

    // Key frame junctions
    const seatClusterY = 1.94;
    const seatClusterZ = -0.22;
    const headBotY = 1.56;
    const headBotZ = 1.12;
    const headTopY = 2.18;
    const headTopZ = 0.94;

    // --- Main Diamond Frame ---
    // Seat tube (BB -> Seat Cluster)
    this.addTubeBetween(this.bikeGroup, 0, bbY, bbZ, 0, seatClusterY, seatClusterZ, 0.044, frameMat);
    // Down tube (BB -> Lower Head Tube)
    this.addTubeBetween(this.bikeGroup, 0, bbY, bbZ, 0, headBotY + 0.06, headBotZ - 0.02, 0.048, frameMat);
    // Top tube (Seat Cluster -> Upper Head Tube)
    this.addTubeBetween(this.bikeGroup, 0, seatClusterY - 0.04, seatClusterZ, 0, headTopY - 0.1, headTopZ + 0.03, 0.042, frameMat);
    // Head tube
    this.addTubeBetween(this.bikeGroup, 0, headBotY, headBotZ, 0, headTopY, headTopZ, 0.056, frameMat);

    // Twin Chain Stays (BB -> Rear Axle)
    this.addTubeBetween(this.bikeGroup, 0.08, bbY, bbZ, 0.135, R, rearWheelZ, 0.028, frameMat);
    this.addTubeBetween(this.bikeGroup, -0.08, bbY, bbZ, -0.135, R, rearWheelZ, 0.028, frameMat);

    // Twin Seat Stays (Seat Cluster -> Rear Axle)
    this.addTubeBetween(this.bikeGroup, 0.06, seatClusterY - 0.05, seatClusterZ, 0.135, R, rearWheelZ, 0.024, frameMat);
    this.addTubeBetween(this.bikeGroup, -0.06, seatClusterY - 0.05, seatClusterZ, -0.135, R, rearWheelZ, 0.024, frameMat);

    // Bottom bracket cylindrical housing
    const bbShellGeo = this.trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.24, 16));
    bbShellGeo.rotateZ(Math.PI / 2);
    const bbShell = new THREE.Mesh(bbShellGeo, darkAlloyMat);
    bbShell.position.set(0, bbY, bbZ);
    this.bikeGroup.add(bbShell);

    // Chrome seatpost + ergonomic cushioned saddle right under pelvis
    this.addTubeBetween(this.bikeGroup, 0, seatClusterY, seatClusterZ, 0, 2.18, -0.28, 0.032, chromeMat);
    const seatClamp = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 14)),
      goldAccentMat,
    );
    seatClamp.position.set(0, seatClusterY + 0.02, seatClusterZ - 0.005);
    this.bikeGroup.add(seatClamp);

    // Saddle body (wide rear cushion + tapered nose)
    const saddleRear = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.34)),
      saddleMat,
    );
    saddleRear.position.set(0, 2.21, -0.34);
    saddleRear.castShadow = true;
    this.bikeGroup.add(saddleRear);

    const saddleNose = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 0.36, 12)),
      saddleMat,
    );
    saddleNose.rotation.x = Math.PI / 2;
    saddleNose.scale.set(1, 1, 0.45);
    saddleNose.position.set(0, 2.21, -0.1);
    saddleNose.castShadow = true;
    this.bikeGroup.add(saddleNose);

    // Red tail light beneath saddle
    const tailLight = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.05)),
      tailLightMat,
    );
    tailLight.position.set(0, 2.11, -0.49);
    this.bikeGroup.add(tailLight);

    // Water bottle mounted on down tube
    const bottle = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.36, 14)),
      chromeMat,
    );
    bottle.position.set(0, 1.32, 0.52);
    bottle.rotation.x = -0.82;
    this.bikeGroup.add(bottle);

    // Rear Fender Arc
    const rearFenderGeo = this.trackGeo(new THREE.TorusGeometry(R + 0.05, 0.032, 8, 22, Math.PI * 0.62));
    rearFenderGeo.rotateY(Math.PI / 2);
    const rearFender = new THREE.Mesh(rearFenderGeo, darkAlloyMat);
    rearFender.position.set(0, R, rearWheelZ);
    rearFender.rotation.x = Math.PI * 0.22;
    this.bikeGroup.add(rearFender);

    // --- Rear Wheel + Cog + Chain ---
    this.rearWheelSpin = this.buildWheel(rubberMat, chromeMat, chromeMat, darkAlloyMat);
    this.rearWheelSpin.position.set(0, R, rearWheelZ);
    this.bikeGroup.add(this.rearWheelSpin);

    const rearCog = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 18)),
      darkAlloyMat,
    );
    rearCog.rotation.z = Math.PI / 2;
    rearCog.position.set(-0.15, R, rearWheelZ);
    this.bikeGroup.add(rearCog);

    // Upper & lower chain runs on right side (-X)
    this.addTubeBetween(this.bikeGroup, -0.16, bbY + 0.2, bbZ, -0.15, R + 0.09, rearWheelZ, 0.014, darkAlloyMat, 6);
    this.addTubeBetween(this.bikeGroup, -0.16, bbY - 0.2, bbZ, -0.15, R - 0.09, rearWheelZ, 0.014, darkAlloyMat, 6);

    // --- Rotating Crankset + Counter-Rotated Flat Pedals ---
    this.crankSpin = new THREE.Group();
    this.crankSpin.position.set(0, bbY, bbZ);
    this.bikeGroup.add(this.crankSpin);

    // Front chainring gear
    const chainring = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.028, 24)),
      chromeMat,
    );
    chainring.rotation.z = Math.PI / 2;
    chainring.position.set(-0.16, 0, 0);
    this.crankSpin.add(chainring);

    // Left Crank Arm (+X, goes up at angle=0 -> +Y)
    const crankArmGeo = this.trackGeo(new THREE.BoxGeometry(0.042, crankRadius + 0.06, 0.068));
    const leftCrank = new THREE.Mesh(crankArmGeo, chromeMat);
    leftCrank.position.set(0.26, crankRadius * 0.5, 0);
    this.crankSpin.add(leftCrank);

    // Left axle extension out to pedal X = +0.52
    this.addTubeBetween(this.crankSpin, 0.12, 0, 0, 0.26, 0, 0, 0.032, chromeMat, 8);
    this.addTubeBetween(this.crankSpin, 0.26, crankRadius, 0, pedalX, crankRadius, 0, 0.022, chromeMat, 8);

    // Right Crank Arm (-X, 180 deg opposite -> goes down at angle=0 -> -Y)
    const rightCrank = new THREE.Mesh(crankArmGeo, chromeMat);
    rightCrank.position.set(-0.26, -crankRadius * 0.5, 0);
    this.crankSpin.add(rightCrank);

    this.addTubeBetween(this.crankSpin, -0.12, 0, 0, -0.26, 0, 0, 0.032, chromeMat, 8);
    this.addTubeBetween(this.crankSpin, -0.26, -crankRadius, 0, -pedalX, -crankRadius, 0, 0.022, chromeMat, 8);

    // Left & Right Flat Pedals (counter-rotated each frame so tops stay flat/horizontal!)
    const pedalGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.055, 0.22));
    this.leftPedalPivot = new THREE.Group();
    this.leftPedalPivot.position.set(pedalX, crankRadius, 0);
    const leftPedalMesh = new THREE.Mesh(pedalGeo, rubberMat);
    leftPedalMesh.castShadow = true;
    this.leftPedalPivot.add(leftPedalMesh);
    this.crankSpin.add(this.leftPedalPivot);

    this.rightPedalPivot = new THREE.Group();
    this.rightPedalPivot.position.set(-pedalX, -crankRadius, 0);
    const rightPedalMesh = new THREE.Mesh(pedalGeo, rubberMat);
    rightPedalMesh.castShadow = true;
    this.rightPedalPivot.add(rightPedalMesh);
    this.crankSpin.add(this.rightPedalPivot);

    // --- Steerable Front Assembly (Fork + Front Wheel + Stem + Handlebars) ---
    const pivotY = (headBotY + headTopY) * 0.5;
    const pivotZ = (headBotZ + headTopZ) * 0.5;
    this.frontSteerPivot = new THREE.Group();
    this.frontSteerPivot.position.set(0, pivotY, pivotZ);
    this.bikeGroup.add(this.frontSteerPivot);

    const localForkTopY = headBotY - pivotY;
    const localForkTopZ = headBotZ - pivotZ;
    const localAxleY = R - pivotY;
    const localAxleZ = frontWheelZ - pivotZ;

    // Fork crown
    const forkCrown = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.08, 0.09)),
      darkAlloyMat,
    );
    forkCrown.position.set(0, localForkTopY - 0.02, localForkTopZ + 0.01);
    this.frontSteerPivot.add(forkCrown);

    // Twin front fork blades
    this.addTubeBetween(this.frontSteerPivot, 0.11, localForkTopY - 0.02, localForkTopZ + 0.01, 0.135, localAxleY, localAxleZ, 0.032, frameMat);
    this.addTubeBetween(this.frontSteerPivot, -0.11, localForkTopY - 0.02, localForkTopZ + 0.01, -0.135, localAxleY, localAxleZ, 0.032, frameMat);

    // Front Wheel
    this.frontWheelSpin = this.buildWheel(rubberMat, chromeMat, chromeMat, darkAlloyMat);
    this.frontWheelSpin.position.set(0, localAxleY, localAxleZ);
    this.frontSteerPivot.add(this.frontWheelSpin);

    // Stem + Swept Cruiser/City Handlebars
    const stemTopY = 2.66 - pivotY;
    const stemTopZ = 0.84 - pivotZ;
    this.addTubeBetween(this.frontSteerPivot, 0, headTopY - pivotY, headTopZ - pivotZ, 0, stemTopY, stemTopZ, 0.034, chromeMat);

    // Handlebar clamp + bright LED front headlight
    const barClamp = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12)),
      darkAlloyMat,
    );
    barClamp.rotation.z = Math.PI / 2;
    barClamp.position.set(0, stemTopY, stemTopZ);
    this.frontSteerPivot.add(barClamp);

    const lampHousing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.068, 0.055, 0.14, 14)),
      darkAlloyMat,
    );
    lampHousing.rotation.x = Math.PI / 2;
    lampHousing.position.set(0, stemTopY - 0.05, stemTopZ + 0.12);
    this.frontSteerPivot.add(lampHousing);

    const lampLens = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.06, 14)),
      headlightMat,
    );
    lampLens.position.set(0, stemTopY - 0.05, stemTopZ + 0.195);
    this.frontSteerPivot.add(lampLens);

    // Left & right swept handlebar tubes out to grips at (±0.98, 2.74, 0.68)
    const gripY = 2.74 - pivotY;
    const gripZ = 0.68 - pivotZ;
    this.addTubeBetween(this.frontSteerPivot, 0, stemTopY, stemTopZ, 0.62, gripY, gripZ + 0.1, 0.026, chromeMat);
    this.addTubeBetween(this.frontSteerPivot, 0.62, gripY, gripZ + 0.1, 1.06, gripY, gripZ - 0.04, 0.026, chromeMat);
    this.addTubeBetween(this.frontSteerPivot, 0, stemTopY, stemTopZ, -0.62, gripY, gripZ + 0.1, 0.026, chromeMat);
    this.addTubeBetween(this.frontSteerPivot, -0.62, gripY, gripZ + 0.1, -1.06, gripY, gripZ - 0.04, 0.026, chromeMat);

    // Textured rubber handlebar grips
    this.addTubeBetween(this.frontSteerPivot, 0.72, gripY, gripZ + 0.07, 1.08, gripY, gripZ - 0.05, 0.044, rubberMat);
    this.addTubeBetween(this.frontSteerPivot, -0.72, gripY, gripZ + 0.07, -1.08, gripY, gripZ - 0.05, 0.044, rubberMat);

    // Brass bell on right handlebar
    const bell = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.055, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      goldAccentMat,
    );
    bell.position.set(-0.56, gripY + 0.04, gripZ + 0.09);
    this.frontSteerPivot.add(bell);
  }

  private buildCampfireScene(): void {
    this.campfireGroup.name = 'StageProp_CampfireAndLogBench';

    const barkTex = this.trackTex(createBarkTexture());
    const endCapTex = this.trackTex(createLogEndCapTexture());

    const barkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: barkTex,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );
    const endCapMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: endCapTex,
        roughness: 0.85,
        metalness: 0.02,
      }),
    );
    const darkBarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f2818,
        roughness: 0.95,
        metalness: 0.02,
      }),
    );

    // =========================================================================
    // 1. RUSTIC LOG BENCH (Top sits at y = 1.00, directly beneath seated hips)
    // =========================================================================
    const logGroup = new THREE.Group();
    logGroup.position.set(0, 0, -0.72);
    this.campfireGroup.add(logGroup);

    const logRadius = 0.5;
    const logLen = 2.65;

    // Main horizontal trunk with bark sides & concentric-ring end caps
    const logGeo = this.trackGeo(new THREE.CylinderGeometry(logRadius * 0.97, logRadius, logLen, 20));
    logGeo.rotateZ(Math.PI / 2);
    const mainLog = new THREE.Mesh(logGeo, [barkMat, endCapMat, endCapMat]);
    mainLog.position.set(0, logRadius, 0);
    mainLog.castShadow = true;
    mainLog.receiveShadow = true;
    logGroup.add(mainLog);

    // Twin cradle support chocks underneath the log ends resting flush on y = 0
    const chockGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.86, 12));
    chockGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.92, 0.92]) {
      const chock = new THREE.Mesh(chockGeo, [darkBarkMat, endCapMat, endCapMat]);
      chock.position.set(sx, 0.16, 0);
      chock.castShadow = true;
      chock.receiveShadow = true;
      logGroup.add(chock);
    }

    // Small protruding branch stub on the right end for rustic silhouette
    const stubGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.13, 0.28, 10));
    const stub = new THREE.Mesh(stubGeo, [barkMat, endCapMat, endCapMat]);
    stub.position.set(1.06, 0.78, -0.22);
    stub.rotation.set(-0.65, 0.2, -0.55);
    stub.castShadow = true;
    logGroup.add(stub);

    // =========================================================================
    // 2. STONE-RING CAMPFIRE (Centered in front of character at z = +1.22)
    // =========================================================================
    const fireOrigin = new THREE.Group();
    fireOrigin.position.set(0, 0, 1.22);
    this.campfireGroup.add(fireOrigin);

    // Dark ash & charred dirt pad slightly raised above plinth (y = 0.015) to avoid Z-fighting
    const ashMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e1b18,
        roughness: 0.96,
        metalness: 0.0,
      }),
    );
    const ashMound = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.46, 0.58, 0.07, 20)),
      ashMat,
    );
    ashMound.position.y = 0.035;
    ashMound.receiveShadow = true;
    fireOrigin.add(ashMound);

    // Glowing coal ember bed
    this.emberBedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b1206,
        emissive: 0xff4500,
        emissiveIntensity: 1.5,
        roughness: 0.85,
      }),
    );
    const coalGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.11, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const dist = i === 0 ? 0 : 0.16 + (i % 3) * 0.06;
      const coal = new THREE.Mesh(coalGeo, this.emberBedMat);
      coal.position.set(Math.cos(a) * dist, 0.075, Math.sin(a) * dist);
      coal.scale.set(1.2, 0.65, 1.0);
      coal.rotation.set(i * 0.7, i * 1.1, 0);
      fireOrigin.add(coal);
    }

    // Ring of 11 varied faceted river stones grounded on y = 0
    const stoneBaseGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.17, 0));
    const stonePalette = [0x6b7280, 0x57534e, 0x78716c, 0x64748b, 0x52525b];
    const stoneMats = stonePalette.map((hex) =>
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.9,
          metalness: 0.04,
          flatShading: true,
        }),
      ),
    );
    const stoneCount = 11;
    for (let i = 0; i < stoneCount; i++) {
      const angle = (i / stoneCount) * Math.PI * 2;
      const r = 0.56 + Math.sin(i * 2.4) * 0.035;
      const sx = 0.9 + ((i * 7) % 5) * 0.09;
      const sy = 0.62 + ((i * 3) % 4) * 0.08;
      const sz = 0.85 + ((i * 5) % 4) * 0.1;
      const stone = new THREE.Mesh(stoneBaseGeo, stoneMats[i % stoneMats.length]);
      stone.scale.set(sx, sy, sz);
      stone.position.set(Math.cos(angle) * r, 0.16 * sy * 0.72, Math.sin(angle) * r);
      stone.rotation.set(i * 0.4, angle + i * 0.5, i * 0.25);
      stone.castShadow = true;
      stone.receiveShadow = true;
      fireOrigin.add(stone);
    }

    // 5 stacked firewood logs angled toward the center fire core
    const firewoodGeo = this.trackGeo(new THREE.CylinderGeometry(0.068, 0.082, 0.88, 10));
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + 0.35;
      const log = new THREE.Mesh(firewoodGeo, [darkBarkMat, endCapMat, endCapMat]);
      log.position.set(Math.cos(angle) * 0.2, 0.19, Math.sin(angle) * 0.2);
      log.rotation.order = 'YXZ';
      log.rotation.y = -angle + Math.PI / 2;
      log.rotation.x = 1.12 + (i % 2) * 0.08;
      log.castShadow = true;
      log.receiveShadow = true;
      fireOrigin.add(log);
    }

    // Multi-layered animated 3D flames (outer red-orange, mid amber, bright inner core)
    const flameGeo = this.trackGeo(new THREE.ConeGeometry(0.18, 0.68, 9, 1));
    flameGeo.translate(0, 0.34, 0); // Pivot at bottom base of each flame tongue

    const outerFlameMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff5a12,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const midFlameMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffa61a,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const coreFlameMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    const flameSpecs: Array<{
      x: number;
      y: number;
      z: number;
      sy: number;
      sxz: number;
      phase: number;
      freq: number;
      mat: THREE.Material;
    }> = [
      { x: 0, y: 0.14, z: 0, sy: 1.25, sxz: 1.18, phase: 0.0, freq: 7.4, mat: outerFlameMat },
      { x: 0.11, y: 0.12, z: 0.07, sy: 0.95, sxz: 0.86, phase: 1.8, freq: 8.6, mat: outerFlameMat },
      { x: -0.1, y: 0.12, z: -0.06, sy: 0.92, sxz: 0.84, phase: 3.4, freq: 8.1, mat: outerFlameMat },
      { x: 0.03, y: 0.15, z: -0.04, sy: 1.0, sxz: 0.82, phase: 0.9, freq: 9.2, mat: midFlameMat },
      { x: -0.06, y: 0.14, z: 0.06, sy: 0.84, sxz: 0.72, phase: 2.6, freq: 9.8, mat: midFlameMat },
      { x: 0, y: 0.15, z: 0, sy: 0.68, sxz: 0.56, phase: 1.3, freq: 10.6, mat: coreFlameMat },
    ];

    for (const spec of flameSpecs) {
      const mesh = new THREE.Mesh(flameGeo, spec.mat);
      mesh.position.set(spec.x, spec.y, spec.z);
      mesh.scale.set(spec.sxz, spec.sy, spec.sxz);
      fireOrigin.add(mesh);
      this.flames.push({
        mesh,
        baseX: spec.x,
        baseY: spec.y,
        baseZ: spec.z,
        baseScaleY: spec.sy,
        baseScaleXZ: spec.sxz,
        phase: spec.phase,
        freq: spec.freq,
      });
    }

    // 14 continuously rising glowing ember sparks
    const emberGeo = this.trackGeo(new THREE.OctahedronGeometry(0.026, 0));
    const emberMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(emberGeo, emberMat);
      fireOrigin.add(mesh);
      this.embers.push({
        mesh,
        phase: i / 14,
        speed: 0.34 + (i % 5) * 0.06,
        radius: 0.08 + (i % 4) * 0.055,
        angleOffset: i * 1.9,
        height: 1.65 + (i % 3) * 0.38,
      });
    }

    // Warm flickering firelight illuminating the seated character & log bench
    this.fireLight = new THREE.PointLight(0xff7b24, 0, 10, 1.6);
    this.fireLight.position.set(0, 0.88, 0);
    fireOrigin.add(this.fireLight);
  }

  private createSigilTexture(primaryHex: string, secondaryHex: string, kind: 'meditation' | 'royal'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);

    ctx.save();
    ctx.translate(256, 256);
    ctx.strokeStyle = primaryHex;
    ctx.shadowColor = primaryHex;
    ctx.shadowBlur = 16;

    // Outer double sacred rings
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.strokeStyle = secondaryHex;
    ctx.beginPath();
    ctx.arc(0, 0, 206, 0, Math.PI * 2);
    ctx.stroke();

    const spokes = kind === 'meditation' ? 12 : 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.strokeStyle = primaryHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -148);
      ctx.lineTo(0, -206);
      ctx.stroke();
      ctx.fillStyle = secondaryHex;
      ctx.beginPath();
      ctx.arc(0, -219, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Inner geometric star polygon
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 5;
    const pts = kind === 'meditation' ? 6 : 4;
    for (let off = 0; off < 2; off++) {
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2 + (off * Math.PI) / pts;
        const r = 148;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private buildDarkKingThrone(): void {
    this.darkKingThroneGroup.name = 'StageProp_DarkKingThrone';
    const obsidianMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0e0f16, roughness: 0.34, metalness: 0.72 }));
    const goldMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.25, metalness: 0.94, roughness: 0.18, clearcoat: 0.7 }),
    );
    const velvetMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b0f24, roughness: 0.86, metalness: 0.04 }));
    const darkMarbleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x161722, roughness: 0.48, metalness: 0.22 }));

    // Two-stepped dark marble dais with golden edge trim
    const baseStep = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.15, 2.32, 0.16, 8)), darkMarbleMat);
    baseStep.position.set(0, 0.08, -0.42);
    baseStep.receiveShadow = true;
    this.darkKingThroneGroup.add(baseStep);

    const upperStep = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.75, 1.88, 0.14, 8)), obsidianMat);
    upperStep.position.set(0, 0.23, -0.5);
    this.darkKingThroneGroup.add(upperStep);

    const goldRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(2.18, 0.028, 8, 32)), goldMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.set(0, 0.16, -0.42);
    this.darkKingThroneGroup.add(goldRing);
    this.darkKingCrownRing = goldRing;

    // Throne pedestal + plush crimson velvet seat cushion (top at y = 1.18)
    const seatBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.05, 0.74, 1.62)), obsidianMat);
    seatBase.position.set(0, 0.66, -0.62);
    seatBase.castShadow = true;
    this.darkKingThroneGroup.add(seatBase);

    const cushion = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.76, 0.24, 1.44)), velvetMat);
    cushion.position.set(0, 1.1, -0.58);
    this.darkKingThroneGroup.add(cushion);

    // Tall high-backed gothic royal backrest w/ tufted crimson velvet & gold filigree frame
    const backSlab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.08, 3.38, 0.32)), obsidianMat);
    backSlab.position.set(0, 2.72, -1.32);
    backSlab.castShadow = true;
    this.darkKingThroneGroup.add(backSlab);

    const backVelvet = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.62, 2.86, 0.12)), velvetMat);
    backVelvet.position.set(0, 2.68, -1.14);
    this.darkKingThroneGroup.add(backVelvet);

    // Sculpted flanking obsidian & gold spire pillars
    for (const s of [-1, 1]) {
      const pillar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 3.8, 12)), obsidianMat);
      pillar.position.set(s * 1.06, 2.48, -1.28);
      this.darkKingThroneGroup.add(pillar);

      const spire = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.19, 0.68, 6)), goldMat);
      spire.position.set(s * 1.06, 4.65, -1.28);
      this.darkKingThroneGroup.add(spire);

      // Wide sculpted obsidian armrests w/ brushed gold trim caps (top y = 1.92)
      const armSupport = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.88, 1.56)), obsidianMat);
      armSupport.position.set(s * 1.04, 1.46, -0.56);
      this.darkKingThroneGroup.add(armSupport);

      const armCap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.14, 1.66)), goldMat);
      armCap.position.set(s * 1.04, 1.92, -0.54);
      this.darkKingThroneGroup.add(armCap);

      const finialOrb = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.15, 12, 10)), goldMat);
      finialOrb.position.set(s * 1.04, 1.98, 0.28);
      this.darkKingThroneGroup.add(finialOrb);
    }

    // Ornate golden royal crown emblem perched atop the high gothic backrest
    const crownCrest = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.42, 0.82, 4)), goldMat);
    crownCrest.rotation.y = Math.PI / 4;
    crownCrest.position.set(0, 4.72, -1.26);
    this.darkKingThroneGroup.add(crownCrest);

    const crownGem = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.19, 0)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xbe123c, emissiveIntensity: 1.5, roughness: 0.15 })),
    );
    crownGem.position.set(0, 4.18, -1.1);
    this.darkKingThroneGroup.add(crownGem);

    this.darkKingLight = new THREE.PointLight(0xd97706, 0, 9.5, 1.5);
    this.darkKingLight.position.set(0, 2.2, 0.8);
    this.darkKingThroneGroup.add(this.darkKingLight);
  }

  private buildFloatingMeditation(): void {
    this.meditationGroup.name = 'StageProp_FloatingMeditation';
    const sigilTex = this.trackTex(this.createSigilTexture('#38bdf8', '#fde047', 'meditation'));
    const sigilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: sigilTex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

    // Rotating sacred energy sigil projected on the floor beneath the floating character
    const floorRing = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.2, 4.2)), sigilMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.set(0, 0.04, 0);
    this.meditationGroup.add(floorRing);
    this.meditationFloorRing = floorRing;

    // Secondary floating golden-cyan energy ring hovering just beneath the lotus pose
    const innerRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.32, 0.036, 10, 40)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.set(0, 1.15, 0);
    this.meditationGroup.add(innerRing);
    this.meditationInnerRing = innerRing;

    // Pulsing translucent meditation ki aura shell encapsulating the floating body
    const auraSphere = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(1.75, 24, 18)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    auraSphere.position.set(0, 2.8, 0);
    this.meditationGroup.add(auraSphere);
    this.meditationAuraSphere = auraSphere;

    // 14 luminous spiraling ki energy motes ascending around the levitating figure
    const moteGeo = this.trackGeo(new THREE.OctahedronGeometry(0.065, 0));
    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      this.meditationGroup.add(m);
      this.meditationMotes.push({
        mesh: m,
        phase: i / 14,
        speed: 0.24 + (i % 4) * 0.05,
        radius: 1.15 + (i % 3) * 0.36,
        angleOffset: i * 1.45,
        height: 4.5,
      });
    }

    this.meditationLight = new THREE.PointLight(0x38bdf8, 0, 10, 1.4);
    this.meditationLight.position.set(0, 2.3, 0.4);
    this.meditationGroup.add(this.meditationLight);
  }

  private buildSwordThrone(): void {
    this.swordThroneGroup.name = 'StageProp_SwordThrone';
    const forgedIronMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1c24, metalness: 0.88, roughness: 0.32 }));
    const darkStoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x111116, metalness: 0.18, roughness: 0.78 }));
    const bladeSteelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.92, roughness: 0.22 }));
    const moltenCoreMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xff2a3c, emissive: 0xdc2626, emissiveIntensity: 1.65, roughness: 0.2, metalness: 0.3 }),
    );
    this.swordThroneCoreMat = moltenCoreMat;

    // Jagged obsidian stone dais & molten lava fissure ring
    const dais = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.28, 2.55, 0.26, 7)), darkStoneMat);
    dais.position.set(0, 0.13, -0.45);
    dais.receiveShadow = true;
    this.swordThroneGroup.add(dais);

    const emberRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(2.36, 0.035, 8, 28)), moltenCoreMat);
    emberRing.rotation.x = Math.PI / 2;
    emberRing.position.set(0, 0.06, -0.45);
    this.swordThroneGroup.add(emberRing);

    // Heavy forged iron seat block (top at y = 1.28)
    const seatBlock = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.15, 1.02, 1.66)), forgedIronMat);
    seatBlock.position.set(0, 0.76, -0.62);
    seatBlock.castShadow = true;
    this.swordThroneGroup.add(seatBlock);

    // Twin forged sword-hilt armrests
    for (const s of [-1, 1]) {
      const armBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.92, 1.56)), forgedIronMat);
      armBase.position.set(s * 1.12, 1.5, -0.58);
      this.swordThroneGroup.add(armBase);

      // Decorative sword hilt & crossguard capping each armrest front
      const hiltGrip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.72, 10)), forgedIronMat);
      hiltGrip.rotation.x = Math.PI / 2;
      hiltGrip.position.set(s * 1.12, 2.02, -0.18);
      this.swordThroneGroup.add(hiltGrip);

      const armGuard = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.12, 0.12)), bladeSteelMat);
      armGuard.position.set(s * 1.12, 2.02, 0.22);
      this.swordThroneGroup.add(armGuard);

      const pomGem = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.11, 0)), moltenCoreMat);
      pomGem.position.set(s * 1.12, 2.02, -0.56);
      this.swordThroneGroup.add(pomGem);
    }

    // 13 Towering Giant Decorative Forged Swords fanned dramatically behind the backrest!
    const bladeGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 3.6, 0.065));
    const tipGeo = this.trackGeo(new THREE.ConeGeometry(0.19, 0.68, 4));
    tipGeo.rotateY(Math.PI / 4);
    const guardGeo = this.trackGeo(new THREE.BoxGeometry(0.84, 0.12, 0.12));
    const gripGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.56, 8));

    for (let i = 0; i < 13; i++) {
      const u = (i / 12) * 2 - 1; // -1 .. +1
      const isCenter = Math.abs(u) < 0.08;
      const swordGroup = new THREE.Group();
      const heightScale = isCenter ? 1.24 : 1.08 - Math.abs(u) * 0.34;
      swordGroup.position.set(u * 1.16, 1.38, -1.36 - Math.abs(u) * 0.16);
      swordGroup.rotation.z = -u * 0.46;
      swordGroup.rotation.x = -0.06;
      swordGroup.scale.set(isCenter ? 1.2 : 0.94, heightScale, 1);

      const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? bladeSteelMat : forgedIronMat);
      blade.position.y = 1.65;
      blade.castShadow = true;
      swordGroup.add(blade);

      // Glowing molten fuller stripe on center & major blades
      if (isCenter || i % 3 === 0) {
        const fuller = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.065, 3.2, 0.082)), moltenCoreMat);
        fuller.position.y = 1.65;
        swordGroup.add(fuller);
      }

      const tip = new THREE.Mesh(tipGeo, bladeSteelMat);
      tip.position.y = 3.76;
      tip.scale.set(1, 1, 0.25);
      swordGroup.add(tip);

      const guard = new THREE.Mesh(guardGeo, forgedIronMat);
      guard.position.y = 0.08;
      swordGroup.add(guard);

      const grip = new THREE.Mesh(gripGeo, forgedIronMat);
      grip.position.y = -0.24;
      swordGroup.add(grip);

      this.swordThroneGroup.add(swordGroup);
    }

    // 12 Rising forged crimson embers floating behind the sword fan
    const sparkGeo = this.trackGeo(new THREE.OctahedronGeometry(0.055, 0));
    const sparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      this.swordThroneGroup.add(sp);
      this.swordSparks.push({
        mesh: sp,
        phase: i / 12,
        speed: 0.32 + (i % 3) * 0.08,
        radius: 1.55 + (i % 3) * 0.35,
        angleOffset: i * 1.7,
        height: 4.8,
      });
    }

    this.swordThroneLight = new THREE.PointLight(0xef4444, 0, 11, 1.5);
    this.swordThroneLight.position.set(0, 2.6, 0.6);
    this.swordThroneGroup.add(this.swordThroneLight);
  }

  private buildSkyEmperor(): void {
    this.skyEmperorGroup.name = 'StageProp_SkyEmperor';
    this.skyEmperorFloatPivot = new THREE.Group();
    this.skyEmperorGroup.add(this.skyEmperorFloatPivot);

    const royalGoldMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.32, metalness: 0.94, roughness: 0.16, clearcoat: 0.85 }),
    );
    const ivoryMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.52, metalness: 0.08 }));
    const cloudMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfef3c7, emissiveIntensity: 0.16, roughness: 0.92, metalness: 0.0 }),
    );
    const haloGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false }),
    );

    // 16 Billowing 3D Sovereign Clouds cradling the floating golden throne!
    const puffGeo = this.trackGeo(new THREE.SphereGeometry(0.68, 16, 12));
    const cloudSpecs: Array<[number, number, number, number, number, number]> = [
      [0, 1.16, -0.52, 2.2, 0.72, 1.75],
      [-1.35, 1.06, -0.45, 1.35, 0.76, 1.25],
      [1.35, 1.06, -0.45, 1.35, 0.76, 1.25],
      [-0.82, 0.98, 0.42, 1.12, 0.62, 0.95],
      [0.82, 0.98, 0.42, 1.12, 0.62, 0.95],
      [0, 0.92, 0.68, 1.18, 0.56, 0.88],
      [-1.85, 1.22, -0.95, 1.05, 0.64, 0.95],
      [1.85, 1.22, -0.95, 1.05, 0.64, 0.95],
      [0, 1.12, -1.48, 1.55, 0.76, 1.15],
      [-1.08, 1.28, -1.32, 1.1, 0.68, 1.0],
      [1.08, 1.28, -1.32, 1.1, 0.68, 1.0],
      [-2.18, 1.48, -0.18, 0.82, 0.48, 0.74],
      [2.18, 1.48, -0.18, 0.82, 0.48, 0.74],
      [-0.56, 0.78, -0.58, 1.2, 0.55, 1.1],
      [0.56, 0.78, -0.58, 1.2, 0.55, 1.1],
      [0, 0.68, -0.48, 1.15, 0.46, 0.95],
    ];
    cloudSpecs.forEach(([cx, cy, cz, sx, sy, sz], i) => {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(cx, cy, cz);
      puff.scale.set(sx, sy, sz);
      this.skyEmperorFloatPivot.add(puff);
      this.skyClouds.push({ mesh: puff, baseX: cx, baseY: cy, baseZ: cz, phase: i * 0.65 });
    });

    // Golden Celestial Floating Throne perched atop the clouds (seat cushion top at y = 2.02)
    const seatBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.02, 0.54, 1.52)), royalGoldMat);
    seatBase.position.set(0, 1.66, -0.56);
    this.skyEmperorFloatPivot.add(seatBase);

    const ivoryCushion = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.74, 0.22, 1.36)), ivoryMat);
    ivoryCushion.position.set(0, 1.98, -0.54);
    this.skyEmperorFloatPivot.add(ivoryCushion);

    // Sculpted arched golden backrest + ivory imperial centerpiece
    const backFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.96, 2.9, 0.26)), royalGoldMat);
    backFrame.position.set(0, 3.36, -1.24);
    this.skyEmperorFloatPivot.add(backFrame);

    const backIvory = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.52, 2.48, 0.1)), ivoryMat);
    backIvory.position.set(0, 3.36, -1.09);
    this.skyEmperorFloatPivot.add(backIvory);

    // Sculpted golden winged armrests
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.72, 1.48)), royalGoldMat);
      arm.position.set(s * 1.02, 2.28, -0.54);
      this.skyEmperorFloatPivot.add(arm);

      const wingFin = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.22, 1.18, 4)), royalGoldMat);
      wingFin.position.set(s * 1.24, 3.85, -1.24);
      wingFin.rotation.z = -s * 0.62;
      this.skyEmperorFloatPivot.add(wingFin);
    }

    // Twin Rotating Celestial Sun-Halo Rings behind the Sky Emperor Throne!
    const outerHalo = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(1.75, 0.05, 10, 44)), royalGoldMat);
    outerHalo.position.set(0, 3.72, -1.48);
    this.skyEmperorFloatPivot.add(outerHalo);
    this.skyHaloOuter = outerHalo;

    const innerHalo = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(1.38, 0.032, 8, 36)), haloGlowMat);
    innerHalo.position.set(0, 3.72, -1.44);
    this.skyEmperorFloatPivot.add(innerHalo);
    this.skyHaloInner = innerHalo;

    // 10 Golden radiant sky motes drifting around the throne
    const starGeo = this.trackGeo(new THREE.OctahedronGeometry(0.075, 0));
    for (let i = 0; i < 10; i++) {
      const st = new THREE.Mesh(starGeo, haloGlowMat);
      this.skyEmperorFloatPivot.add(st);
      this.skyStars.push({
        mesh: st,
        phase: i / 10,
        speed: 0.22 + (i % 3) * 0.06,
        radius: 1.9 + (i % 3) * 0.45,
        angleOffset: i * 1.85,
        height: 4.4,
      });
    }

    this.skyEmperorLight = new THREE.PointLight(0xfde047, 0, 12, 1.35);
    this.skyEmperorLight.position.set(0, 3.6, 0.6);
    this.skyEmperorFloatPivot.add(this.skyEmperorLight);
  }

  private buildRoyalKneel(): void {
    this.royalKneelGroup.name = 'StageProp_RoyalKneel';
    const royalSigilTex = this.trackTex(this.createSigilTexture('#facc15', '#e2e8f0', 'royal'));
    const sigilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: royalSigilTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

    const outerSigil = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(3.8, 3.8)), sigilMat);
    outerSigil.rotation.x = -Math.PI / 2;
    outerSigil.position.set(0, 0.035, 0);
    this.royalKneelGroup.add(outerSigil);
    this.royalSigilOuter = outerSigil;

    const innerRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.24, 0.026, 8, 36)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.set(0, 0.06, 0);
    this.royalKneelGroup.add(innerRing);
    this.royalSigilInner = innerRing;

    const moteGeo = this.trackGeo(new THREE.OctahedronGeometry(0.05, 0));
    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      this.royalKneelGroup.add(m);
      this.royalMotes.push({
        mesh: m,
        phase: i / 10,
        speed: 0.22 + (i % 3) * 0.05,
        radius: 1.05 + (i % 3) * 0.34,
        angleOffset: i * 1.9,
        height: 3.1,
      });
    }

    this.royalKneelLight = new THREE.PointLight(0xfef08a, 0, 8, 1.5);
    this.royalKneelLight.position.set(0, 1.6, 0.5);
    this.royalKneelGroup.add(this.royalKneelLight);
  }

  public update(animation: AnimationName, animTime: number, isPlaying: boolean, rawDelta: number): void {
    const showBike = animation === 'bikeRide';
    const showCampfire = animation === 'campfireSit';
    const showDarkKing = animation === 'darkKingThrone';
    const showMeditation = animation === 'floatingMeditation';
    const showSwordThrone = animation === 'swordThrone';
    const showSkyEmperor = animation === 'skyEmperor';
    const showRoyalKneel = animation === 'royalKneel';

    this.bikeGroup.visible = showBike;
    this.campfireGroup.visible = showCampfire;
    this.darkKingThroneGroup.visible = showDarkKing;
    this.meditationGroup.visible = showMeditation;
    this.swordThroneGroup.visible = showSwordThrone;
    this.skyEmperorGroup.visible = showSkyEmperor;
    this.royalKneelGroup.visible = showRoyalKneel;

    if (isPlaying) {
      this.specialClock += rawDelta;
    }
    const st = this.specialClock;

    if (showBike) {
      const crankAngle = animTime * BIKE_CONFIG.crankRate;
      const wheelAngle = crankAngle * 2.15;
      const steerAngle = Math.sin(animTime * BIKE_CONFIG.steerRate) * BIKE_CONFIG.steerAmpRad;

      // Spin wheels forward (+X rotation makes top move toward +Z)
      this.frontWheelSpin.rotation.x = wheelAngle;
      this.rearWheelSpin.rotation.x = wheelAngle;

      // Spin crankset forward & counter-rotate pedals so foot platforms stay level
      this.crankSpin.rotation.x = crankAngle;
      this.leftPedalPivot.rotation.x = -crankAngle;
      this.rightPedalPivot.rotation.x = -crankAngle;

      // Gentle steering oscillation on front fork & handlebars
      this.frontSteerPivot.rotation.y = steerAngle;
    }

    if (showCampfire) {
      if (isPlaying) {
        this.fireClock += rawDelta;
      }
      const t = this.fireClock;

      // Organic multi-frequency firelight flicker
      const flicker =
        Math.sin(t * 11.2) * 0.16 +
        Math.sin(t * 18.7 + 1.1) * 0.1 +
        Math.cos(t * 5.9) * 0.08;

      this.fireLight.intensity = 4.2 + flicker * 1.4;
      this.fireLight.position.x = Math.sin(t * 9.3) * 0.06;
      this.fireLight.position.y = 0.86 + Math.cos(t * 12.1) * 0.05;
      this.emberBedMat.emissiveIntensity = 1.45 + flicker * 0.55;

      // Flickering layered flame tongues
      for (const f of this.flames) {
        const w1 = Math.sin(t * f.freq + f.phase);
        const w2 = Math.cos(t * (f.freq * 1.37) + f.phase * 1.7);
        f.mesh.scale.set(
          f.baseScaleXZ * (1 + w2 * 0.13),
          f.baseScaleY * (1 + w1 * 0.22),
          f.baseScaleXZ * (1 - w2 * 0.1),
        );
        f.mesh.rotation.z = w2 * 0.15;
        f.mesh.rotation.x = w1 * 0.1;
        f.mesh.position.x = f.baseX + w2 * 0.024;
        f.mesh.position.z = f.baseZ + w1 * 0.02;
      }

      // Helically rising glowing ember sparks
      for (const e of this.embers) {
        const u = ((t * e.speed + e.phase) % 1 + 1) % 1;
        const swirl = u * Math.PI * 3.5 + e.angleOffset;
        const spread = e.radius * (0.45 + u * 1.4);
        e.mesh.position.set(
          Math.cos(swirl) * spread,
          0.25 + u * e.height,
          Math.sin(swirl) * spread,
        );
        const lifeScale = Math.sin(u * Math.PI) * (1 - u * 0.35);
        e.mesh.scale.setScalar(Math.max(0.01, lifeScale * 1.25));
      }
    } else {
      this.fireLight.intensity = 0;
    }

    // 1. Dark King Throne animation
    if (showDarkKing) {
      this.darkKingLight.intensity = 2.6 + Math.sin(st * 2.2) * 0.45;
      this.darkKingCrownRing.rotation.z = st * 0.18;
    } else {
      this.darkKingLight.intensity = 0;
    }

    // 2. Floating Meditation animation
    if (showMeditation) {
      const hover = Math.sin(animTime * 1.85) * 0.16;
      this.meditationLight.intensity = 3.2 + Math.sin(st * 3.4) * 0.65;
      this.meditationFloorRing.rotation.z = st * 0.45;
      this.meditationInnerRing.rotation.z = -st * 0.85;
      this.meditationInnerRing.position.y = 1.15 + hover * 0.85;
      this.meditationAuraSphere.position.y = 2.85 + hover;
      const pulse = 0.96 + Math.sin(st * 3.1) * 0.06;
      this.meditationAuraSphere.scale.setScalar(pulse);
      for (const m of this.meditationMotes) {
        const u = ((st * m.speed + m.phase) % 1 + 1) % 1;
        const a = u * Math.PI * 2.8 + m.angleOffset;
        m.mesh.position.set(Math.cos(a) * m.radius, 0.2 + u * m.height, Math.sin(a) * m.radius);
        m.mesh.scale.setScalar(Math.max(0.01, Math.sin(u * Math.PI) * 1.2));
        m.mesh.rotation.y = st * 2.6 + m.angleOffset;
      }
    } else {
      this.meditationLight.intensity = 0;
    }

    // 3. Sword Throne animation
    if (showSwordThrone) {
      const emberPulse = Math.sin(st * 3.8) * 0.35;
      this.swordThroneLight.intensity = 3.4 + emberPulse * 1.1;
      this.swordThroneCoreMat.emissiveIntensity = 1.65 + emberPulse;
      for (const s of this.swordSparks) {
        const u = ((st * s.speed + s.phase) % 1 + 1) % 1;
        const a = u * Math.PI * 2.2 + s.angleOffset;
        s.mesh.position.set(Math.cos(a) * s.radius, 0.2 + u * s.height, -0.5 + Math.sin(a) * s.radius * 0.7);
        s.mesh.scale.setScalar(Math.max(0.01, Math.sin(u * Math.PI) * 1.25));
      }
    } else {
      this.swordThroneLight.intensity = 0;
    }

    // 4. Sky Emperor animation
    if (showSkyEmperor) {
      const hover = Math.sin(animTime * 1.55) * 0.22;
      this.skyEmperorFloatPivot.position.y = hover;
      this.skyEmperorLight.intensity = 3.6 + Math.sin(st * 2.5) * 0.55;
      this.skyHaloOuter.rotation.z = st * 0.32;
      this.skyHaloInner.rotation.z = -st * 0.65;
      for (const c of this.skyClouds) {
        c.mesh.position.y = c.baseY + Math.sin(st * 1.4 + c.phase) * 0.05;
      }
      for (const s of this.skyStars) {
        const u = ((st * s.speed + s.phase) % 1 + 1) % 1;
        const a = u * Math.PI * 2.4 + s.angleOffset;
        s.mesh.position.set(Math.cos(a) * s.radius, 0.9 + u * s.height, Math.sin(a) * s.radius - 0.4);
        s.mesh.scale.setScalar(Math.max(0.01, Math.sin(u * Math.PI) * 1.3));
        s.mesh.rotation.y = st * 2.2 + s.angleOffset;
      }
    } else {
      this.skyEmperorLight.intensity = 0;
    }

    // 5. Royal Kneel animation
    if (showRoyalKneel) {
      this.royalKneelLight.intensity = 2.4 + Math.sin(st * 2.4) * 0.45;
      this.royalSigilOuter.rotation.z = st * 0.28;
      this.royalSigilInner.rotation.z = -st * 0.52;
      for (const m of this.royalMotes) {
        const u = ((st * m.speed + m.phase) % 1 + 1) % 1;
        const a = u * Math.PI * 1.8 + m.angleOffset;
        m.mesh.position.set(Math.cos(a) * m.radius, 0.12 + u * m.height, Math.sin(a) * m.radius);
        m.mesh.scale.setScalar(Math.max(0.01, Math.sin(u * Math.PI) * 1.1));
      }
    } else {
      this.royalKneelLight.intensity = 0;
    }
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
  }
}
