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

  constructor() {
    this.group.name = 'StagePropsRoot';
    this.buildBicycle();
    this.buildCampfireScene();

    this.bikeGroup.visible = false;
    this.campfireGroup.visible = false;
    this.group.add(this.bikeGroup, this.campfireGroup);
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

  public update(animation: AnimationName, animTime: number, isPlaying: boolean, rawDelta: number): void {
    const showBike = animation === 'bikeRide';
    const showCampfire = animation === 'campfireSit';

    this.bikeGroup.visible = showBike;
    this.campfireGroup.visible = showCampfire;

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
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
  }
}
