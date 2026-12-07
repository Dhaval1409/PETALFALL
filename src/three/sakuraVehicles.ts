import * as THREE from 'three';
import {
  CAR_SKINS,
  loadSavedCarSkin,
  type CarSkinId,
  type MustangSkinId,
  type SakuraVehicleId,
} from '../types/arena';
import { createZeroPose, type RigPoseMap } from '../types/rig';
import { buildVehicleModel, isBikeId, type BuiltCarHandle } from './vehicles/carBuilder';
import {
  applyCarSkinToHandle,
  createAppliedSkinTracker,
  createSharedVehicleTextures,
  disposeAppliedSkinTracker,
  loadSavedActiveCarId,
  loadSavedCarSkinConfig,
  saveActiveCarId,
  saveCarSkinConfig,
  type AppliedSkinTracker,
  type SharedVehicleTextures,
} from './vehicles/skinApplier';
import type { CarId, CarSkinConfig } from './vehicles/types';

/**
 * Optional custom image wrap URLs for lightweight street rides.
 */
export const SAKURA_VEHICLE_CUSTOM_TEXTURES: Record<SakuraVehicleId, string | null> = {
  cycle: null,
  scooter: null,
  hoverboard: null,
  gtr: null,
  mustang: null,
  supercar: null,
};

export interface VehicleRiderPoseResult {
  pose: RigPoseMap;
  rootOffsetY: number;
  rootOffsetX: number;
  rootOffsetZ: number;
  rootPitchX: number;
  rootYawY: number;
  worldOffsetY: number;
  worldOffsetForward: number;
  worldPitchX?: number;
  worldRollZ?: number;
  hideDriver?: boolean;
}

export interface CarPhysicsDriveTelemetry {
  signedSpeed: number;
  steerVisual: number; // -1 (right) .. +1 (left), works even at 0 km/h
  isBraking: boolean;
  driftIntensity: number; // 0..1
  burnoutIntensity: number; // 0..1
  suspPitch: number;
  suspRoll: number;
  suspHeave: number;
  terrainPitch: number;
  terrainRoll: number;
}

export interface VehicleTerrainSlope {
  pitch: number; // radians (< 0 nose up uphill, > 0 nose down downhill)
  roll: number; // radians (> 0 left side higher than right side)
}

interface TireSmokePuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

interface LightRideModelParts {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Object3D[];
  steerPivots: THREE.Object3D[];
  crankPivot?: THREE.Object3D;
  kickstandPivot?: THREE.Object3D;
  boostFlames: THREE.Mesh[];
  hoverRings: THREE.Mesh[];
  groundGlow?: THREE.Mesh;
}

type LightRideId = 'cycle' | 'scooter' | 'hoverboard';

function isLightRide(id: SakuraVehicleId): id is LightRideId {
  return id === 'cycle' || id === 'scooter' || id === 'hoverboard';
}

function createProceduralLiveryTexture(vehicle: LightRideId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (vehicle === 'hoverboard') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.5, '#1e1b4b');
    g.addColorStop(1, '#090d1a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 14;
    ctx.strokeRect(26, 26, 460, 460);

    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 10;
    for (let y = 90; y <= 410; y += 80) {
      ctx.beginPath();
      ctx.moveTo(110, y + 36);
      ctx.lineTo(256, y - 22);
      ctx.lineTo(402, y + 36);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fillRect(96, 130, 320, 96);
    ctx.fillRect(96, 290, 320, 96);
  } else if (vehicle === 'scooter') {
    ctx.fillStyle = '#11131b';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 16;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 10;
    for (let i = -256; i < 768; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 180, 512);
      ctx.stroke();
    }
    ctx.fillStyle = '#090b10';
    ctx.fillRect(92, 180, 328, 150);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIFT', 256, 272);
  } else {
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, '#f43f5e');
    g.addColorStop(0.5, '#fb7185');
    g.addColorStop(1, '#be123c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 210, 512, 46);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createGroundGlowTexture(hexColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, hexColor);
  grad.addColorStop(0.45, hexColor + '88');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTireSmokeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(241, 245, 249, 0.92)');
  grad.addColorStop(0.42, 'rgba(226, 232, 240, 0.56)');
  grad.addColorStop(0.75, 'rgba(203, 213, 225, 0.2)');
  grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class SakuraVehicleManager {
  public readonly group: THREE.Group;
  public readonly smokeGroup: THREE.Group;
  private activeId: SakuraVehicleId | null = null;
  private activeCarSkin: CarSkinId = loadSavedCarSkin();

  // Redesigned 34-vehicle studio car & superbike system (lazy-built & cleanly disposed on swap)
  private activeCarId: CarId = loadSavedActiveCarId();
  private activeStudioSkin: CarSkinConfig = loadSavedCarSkinConfig(this.activeCarId);
  private studioHandle: BuiltCarHandle | null = null;
  private studioBuiltCarId: CarId | null = null;
  private sharedVehicleTextures: SharedVehicleTextures | null = null;
  private readonly studioSkinTracker: AppliedSkinTracker = createAppliedSkinTracker();

  // Lightweight street rides (cycle, scooter, hoverboard)
  private readonly lightModels: Record<LightRideId, LightRideModelParts>;
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTexs: THREE.Texture[] = [];

  // Pooled zero-GC rear tire drift & burnout smoke puffs (world-space)
  private readonly smokePool: TireSmokePuff[] = [];
  private smokeCursor = 0;
  private smokeSpawnAccum = 0;

  private wheelSpinRad = 0;
  private crankRad = 0;
  private smoothSteer = 0;
  private smoothRoll = 0;
  private smoothPitch = 0;
  private hoverPhase = 0;
  private readonly poseScratch: RigPoseMap = createZeroPose();
  // Zero-GC quaternion slerp orientation state (heading + local-axis terrain slope)
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private readonly yawQuat = new THREE.Quaternion();
  private readonly slopeQuat = new THREE.Quaternion();
  private readonly targetSlopeQuat = new THREE.Quaternion();
  private readonly slopeEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly finalEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private slopeQuatInit = false;
  private kickstandDeploy = 0;
  private vehicleEnvMap: THREE.Texture | null = null;
  private vehicleEnvScale = 1.0;
  private lastAppliedEnvScale = -1;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'SakuraVehicleMount';

    this.smokeGroup = new THREE.Group();
    this.smokeGroup.name = 'SakuraTireSmokePool';
    const smokeTex = this.trackTex(createTireSmokeTexture());
    for (let i = 0; i < 36; i++) {
      const mat = this.trackMat(
        new THREE.SpriteMaterial({
          map: smokeTex,
          color: 0xf1f5f9,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.smokeGroup.add(sprite);
      this.smokePool.push({
        sprite,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 1,
        life: 1,
        startScale: 0.4,
        endScale: 1.8,
        baseOpacity: 0.45,
      });
    }

    this.lightModels = {
      cycle: this.buildCycle(),
      scooter: this.buildNeonScooter(),
      hoverboard: this.buildHoverboard(),
    };

    (['cycle', 'scooter', 'hoverboard'] as LightRideId[]).forEach((id) => {
      this.lightModels[id].root.visible = false;
      this.group.add(this.lightModels[id].root);
    });
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.ownedTexs.push(t);
    return t;
  }

  private ensureSharedVehicleTextures(): SharedVehicleTextures {
    if (!this.sharedVehicleTextures) {
      this.sharedVehicleTextures = createSharedVehicleTextures(4);
    }
    return this.sharedVehicleTextures;
  }

  private applyEnvMapToHandle(handle: BuiltCarHandle, refreshBodyBase = false): void {
    const envTex = this.vehicleEnvMap;
    const scale = this.vehicleEnvScale;
    handle.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (envTex && m.envMap !== envTex) {
            m.envMap = envTex;
            m.needsUpdate = true;
          } else if (!envTex && m.envMap !== null) {
            m.envMap = null;
            m.needsUpdate = true;
          }
          if (
            m.userData.baseEnvMapIntensity === undefined ||
            (refreshBodyBase && m === handle.bodyMaterial)
          ) {
            m.userData.baseEnvMapIntensity = m.envMapIntensity ?? 1.0;
          }
          const base = Number(m.userData.baseEnvMapIntensity ?? 1.0);
          m.envMapIntensity = base * scale;
        }
      }
    });
    this.lastAppliedEnvScale = scale;
  }

  public setEnvironmentMap(envMap: THREE.Texture | null, intensityScale = 1.0): void {
    this.vehicleEnvMap = envMap;
    this.vehicleEnvScale = intensityScale;
    if (this.studioHandle) {
      this.applyEnvMapToHandle(this.studioHandle, false);
    }
  }

  public setEnvironmentIntensityScale(scale: number): void {
    this.vehicleEnvScale = scale;
    if (this.studioHandle && Math.abs(scale - this.lastAppliedEnvScale) > 0.015) {
      this.applyEnvMapToHandle(this.studioHandle, false);
    }
  }

  private ensureStudioHandleBuilt(carId: CarId, skin: CarSkinConfig): BuiltCarHandle {
    const shared = this.ensureSharedVehicleTextures();
    if (this.studioHandle && this.studioBuiltCarId === carId) {
      applyCarSkinToHandle(this.studioHandle, skin, shared, this.studioSkinTracker);
      this.applyEnvMapToHandle(this.studioHandle, true);
      return this.studioHandle;
    }

    if (this.studioHandle) {
      this.group.remove(this.studioHandle.root);
      this.studioHandle.dispose();
      this.studioHandle = null;
      this.studioBuiltCarId = null;
    }
    disposeAppliedSkinTracker(this.studioSkinTracker);

    const built = buildVehicleModel(carId, skin, shared);
    built.root.visible = false;
    applyCarSkinToHandle(built, skin, shared, this.studioSkinTracker);
    this.applyEnvMapToHandle(built, true);
    this.group.add(built.root);
    this.studioHandle = built;
    this.studioBuiltCarId = carId;
    return built;
  }

  // =========================================================================
  // 1. SAKURA STREET CYCLE
  // =========================================================================
  private buildCycle(): LightRideModelParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const frameTex = this.trackTex(createProceduralLiveryTexture('cycle'));
    const frameMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: frameTex,
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.45,
        clearcoat: 0.75,
      }),
    );

    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.88, metalness: 0.05 }));
    const alloyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.26, metalness: 0.88 }));
    const darkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.65, metalness: 0.2 }));
    const lampMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.5, roughness: 0.2 }),
    );
    const tailMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.4, roughness: 0.25 }),
    );

    const makeBikeWheel = () => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.35, 0.048, 10, 26)), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      const rim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.31, 0.018, 8, 22)), alloyMat);
      rim.rotation.y = Math.PI / 2;
      wg.add(rim);
      const hub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12)), alloyMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);
      const spokeGeo = this.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.60, 6));
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.Mesh(spokeGeo, alloyMat);
        spoke.rotation.x = (i / 4) * Math.PI;
        wg.add(spoke);
      }
      return wg;
    };

    const rearWheel = makeBikeWheel();
    rearWheel.position.set(0, 0.39, -0.66);
    chassis.add(rearWheel);

    const frontForkPivot = new THREE.Group();
    frontForkPivot.position.set(0, 0.90, 0.44);
    chassis.add(frontForkPivot);

    const forkTubeGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.018, 0.62, 10));
    for (const sx of [-0.075, 0.075]) {
      const forkLeg = new THREE.Mesh(forkTubeGeo, frameMat);
      forkLeg.position.set(sx, -0.26, 0.11);
      forkLeg.rotation.x = -0.36;
      frontForkPivot.add(forkLeg);
    }

    const frontWheel = makeBikeWheel();
    frontWheel.position.set(0, -0.51, 0.22);
    frontForkPivot.add(frontWheel);

    const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.30, 10)), alloyMat);
    stem.position.set(0, 0.14, -0.04);
    stem.rotation.x = -0.25;
    frontForkPivot.add(stem);

    const handlebar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.020, 0.020, 0.68, 12)), alloyMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.28, -0.07);
    frontForkPivot.add(handlebar);

    for (const sx of [-0.29, 0.29]) {
      const grip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 10)), darkMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(sx, 0.28, -0.07);
      frontForkPivot.add(grip);
    }
    const headlamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.052, 0.08, 12)), lampMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 0.19, 0.04);
    frontForkPivot.add(headlamp);

    const addTube = (a: [number, number, number], b: [number, number, number], r = 0.028) => {
      const vA = new THREE.Vector3(...a);
      const vB = new THREE.Vector3(...b);
      const dir = vB.clone().sub(vA);
      const len = dir.length();
      const mesh = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(r, r, len, 10)), frameMat);
      mesh.position.copy(vA).add(vB).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      mesh.castShadow = true;
      chassis.add(mesh);
    };
    addTube([0, 0.88, 0.44], [0, 0.78, -0.18], 0.032);
    addTube([0, 0.72, 0.41], [0, 0.36, -0.05], 0.034);
    addTube([0, 0.86, -0.20], [0, 0.36, -0.05], 0.030);
    addTube([-0.06, 0.76, -0.18], [-0.07, 0.36, -0.66], 0.020);
    addTube([0.06, 0.76, -0.18], [0.07, 0.36, -0.66], 0.020);
    addTube([-0.06, 0.36, -0.05], [-0.07, 0.36, -0.66], 0.022);
    addTube([0.06, 0.36, -0.05], [0.07, 0.36, -0.66], 0.022);

    const saddle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.20, 0.075, 0.34)), darkMat);
    saddle.position.set(0, 0.90, -0.22);
    chassis.add(saddle);

    const tailLight = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.05, 0.04)), tailMat);
    tailLight.position.set(0, 0.85, -0.40);
    chassis.add(tailLight);

    const crankPivot = new THREE.Group();
    crankPivot.position.set(0, 0.36, -0.05);
    chassis.add(crankPivot);
    const sprocket = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 16)), alloyMat);
    sprocket.rotation.z = Math.PI / 2;
    sprocket.position.x = 0.06;
    crankPivot.add(sprocket);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.025, 0.17, 0.03)), alloyMat);
      arm.position.set(s * 0.09, s * 0.08, 0);
      crankPivot.add(arm);
      const pedal = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 0.028, 0.09)), darkMat);
      pedal.position.set(s * 0.16, s * 0.16, 0);
      crankPivot.add(pedal);
    }

    // Articulated left-side 3D Kickstand (folds flush along chainstay while riding, swings down when parked)
    const kickstandPivot = new THREE.Group();
    kickstandPivot.position.set(0.075, 0.35, -0.26);
    kickstandPivot.rotation.set(-Math.PI / 2 + 0.14, 0, 0.04);
    chassis.add(kickstandPivot);

    const ksBracket = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.055, 0.06)), darkMat);
    kickstandPivot.add(ksBracket);

    const ksLeg = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.014, 0.012, 0.36, 8)), alloyMat);
    ksLeg.position.set(0, -0.18, 0);
    ksLeg.castShadow = true;
    kickstandPivot.add(ksLeg);

    const ksFoot = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.042, 0.028, 0.068)), darkMat);
    ksFoot.position.set(0, -0.36, 0.01);
    kickstandPivot.add(ksFoot);

    return {
      root,
      chassis,
      wheels: [rearWheel, frontWheel],
      steerPivots: [frontForkPivot],
      crankPivot,
      kickstandPivot,
      boostFlames: [],
      hoverRings: [],
    };
  }

  // =========================================================================
  // 2. NEON DRIFT SCOOTER
  // =========================================================================
  private buildNeonScooter(): LightRideModelParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const deckTex = this.trackTex(createProceduralLiveryTexture('scooter'));
    const deckMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.42, metalness: 0.35 }),
    );
    const bodyDarkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x10131c, roughness: 0.38, metalness: 0.6 }));
    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.85 }));
    const cyanNeonMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.9, roughness: 0.18 }),
    );
    const pinkNeonMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 1.8, roughness: 0.18 }),
    );
    const flameMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );

    const makeScooterWheel = (neonMat: THREE.Material) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 22)), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      for (const sx of [-0.082, 0.082]) {
        const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.145, 0.018, 8, 20)), neonMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = sx;
        wg.add(ring);
      }
      return wg;
    };

    const rearWheel = makeScooterWheel(pinkNeonMat);
    rearWheel.position.set(0, 0.22, -0.66);
    chassis.add(rearWheel);

    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.095, 1.16)), deckMat);
    deck.position.set(0, 0.23, -0.02);
    deck.castShadow = true;
    deck.receiveShadow = true;
    chassis.add(deck);

    for (const sx of [-0.24, 0.24]) {
      const neonRail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.032, 0.045, 1.14)), cyanNeonMat);
      neonRail.position.set(sx, 0.21, -0.02);
      chassis.add(neonRail);
    }

    const rearFender = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.26, 0.10, 0.34)), bodyDarkMat);
    rearFender.position.set(0, 0.40, -0.68);
    rearFender.rotation.x = 0.22;
    chassis.add(rearFender);
    const brakeBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.04)), pinkNeonMat);
    brakeBar.position.set(0, 0.39, -0.85);
    chassis.add(brakeBar);

    const boostFlames: THREE.Mesh[] = [];
    const flameGeo = this.trackGeo(new THREE.ConeGeometry(0.065, 0.42, 10));
    flameGeo.rotateX(-Math.PI / 2);
    for (const sx of [-0.12, 0.12]) {
      const nozzle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.14, 12)), bodyDarkMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(sx, 0.24, -0.66);
      chassis.add(nozzle);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(sx, 0.24, -0.94);
      flame.visible = false;
      chassis.add(flame);
      boostFlames.push(flame);
    }

    const frontSteerPivot = new THREE.Group();
    frontSteerPivot.position.set(0, 0.26, 0.62);
    chassis.add(frontSteerPivot);

    const frontWheel = makeScooterWheel(cyanNeonMat);
    frontWheel.position.set(0, -0.04, 0.08);
    frontSteerPivot.add(frontWheel);

    const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.042, 0.052, 1.06, 12)), bodyDarkMat);
    stem.position.set(0, 0.52, -0.10);
    stem.rotation.x = -0.22;
    stem.castShadow = true;
    frontSteerPivot.add(stem);

    const shield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.07)), deckMat);
    shield.position.set(0, 0.56, 0.02);
    shield.rotation.x = -0.24;
    frontSteerPivot.add(shield);

    const headLed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.055, 0.04)), cyanNeonMat);
    headLed.position.set(0, 0.68, 0.05);
    frontSteerPivot.add(headLed);

    const bar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 12)), bodyDarkMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.02, -0.22);
    frontSteerPivot.add(bar);

    for (const sx of [-0.34, 0.34]) {
      const neonCap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)), pinkNeonMat);
      neonCap.rotation.z = Math.PI / 2;
      neonCap.position.set(sx, 1.02, -0.22);
      frontSteerPivot.add(neonCap);
    }

    const glowTex = this.trackTex(createGroundGlowTexture('#22d3ee'));
    const groundGlow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.15, 1.85)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(0, 0.025, 0);
    root.add(groundGlow);

    return {
      root,
      chassis,
      wheels: [rearWheel, frontWheel],
      steerPivots: [frontSteerPivot],
      boostFlames,
      hoverRings: [],
      groundGlow,
    };
  }

  // =========================================================================
  // 3. CYBER HOVERBOARD
  // =========================================================================
  private buildHoverboard(): LightRideModelParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const boardTex = this.trackTex(createProceduralLiveryTexture('hoverboard'));
    const boardMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: boardTex,
        color: 0xffffff,
        roughness: 0.24,
        metalness: 0.45,
        clearcoat: 0.85,
      }),
    );

    const carbonMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f121a, roughness: 0.42, metalness: 0.65 }));
    const plasmaCyanMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2, roughness: 0.15 }),
    );
    const plasmaPurpleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd946ef, emissive: 0xa855f7, emissiveIntensity: 2.0, roughness: 0.15 }),
    );
    const flameMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
    );

    const boardShape = new THREE.Shape();
    boardShape.moveTo(0, 0.86);
    boardShape.bezierCurveTo(0.24, 0.82, 0.30, 0.42, 0.27, 0);
    boardShape.bezierCurveTo(0.29, -0.45, 0.22, -0.78, 0, -0.84);
    boardShape.bezierCurveTo(-0.22, -0.78, -0.29, -0.45, -0.27, 0);
    boardShape.bezierCurveTo(-0.30, 0.42, -0.24, 0.82, 0, 0.86);

    const boardGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(boardShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.022,
        bevelSegments: 3,
      }),
    );
    boardGeo.rotateX(Math.PI / 2);
    const pos = boardGeo.attributes.position;
    const uv = boardGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, THREE.MathUtils.clamp(0.5 + pos.getX(i) / 0.64, 0, 1), THREE.MathUtils.clamp(0.5 + pos.getZ(i) / 1.78, 0, 1));
    }
    uv.needsUpdate = true;

    const deckMesh = new THREE.Mesh(boardGeo, boardMat);
    deckMesh.position.y = 0.06;
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    chassis.add(deckMesh);

    for (const sx of [-0.285, 0.285]) {
      const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.026, 0.034, 1.12)), plasmaCyanMat);
      rail.position.set(sx, 0.03, 0);
      chassis.add(rail);
    }

    const hoverRings: THREE.Mesh[] = [];
    for (const tz of [-0.44, 0.44]) {
      const housing = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.20, 0.16, 0.055, 22)), carbonMat);
      housing.position.set(0, -0.02, tz);
      chassis.add(housing);

      const glowRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.16, 0.024, 10, 24)), plasmaPurpleMat);
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(0, -0.05, tz);
      chassis.add(glowRing);
      hoverRings.push(glowRing);

      const core = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.13, 18)), plasmaCyanMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, -0.048, tz);
      chassis.add(core);
    }

    const boostFlames: THREE.Mesh[] = [];
    const jetGeo = this.trackGeo(new THREE.ConeGeometry(0.085, 0.62, 12));
    jetGeo.rotateX(-Math.PI / 2);
    for (const sx of [-0.14, 0.14]) {
      const jetPod = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 12)), carbonMat);
      jetPod.rotation.x = Math.PI / 2;
      jetPod.position.set(sx, 0.02, -0.78);
      chassis.add(jetPod);

      const flame = new THREE.Mesh(jetGeo, flameMat);
      flame.position.set(sx, 0.02, -1.14);
      chassis.add(flame);
      boostFlames.push(flame);
    }

    const glowTex = this.trackTex(createGroundGlowTexture('#a855f7'));
    const groundGlow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.35, 2.25)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(0, 0.03, 0);
    root.add(groundGlow);

    return {
      root,
      chassis,
      wheels: [],
      steerPivots: [],
      boostFlames,
      hoverRings,
      groundGlow,
    };
  }

  // =========================================================================
  // NEW 34-VEHICLE STUDIO CAR & SUPERBIKE API
  // =========================================================================
  public setStudioVehicle(carId: CarId, skinOverride?: CarSkinConfig): void {
    this.activeCarId = carId;
    saveActiveCarId(carId);
    const nextSkin = skinOverride ? { ...skinOverride } : loadSavedCarSkinConfig(carId);
    this.activeStudioSkin = nextSkin;
    if (skinOverride) {
      saveCarSkinConfig(carId, nextSkin);
    }

    const built = this.ensureStudioHandleBuilt(carId, nextSkin);

    (['cycle', 'scooter', 'hoverboard'] as LightRideId[]).forEach((k) => {
      this.lightModels[k].root.visible = false;
    });
    built.root.visible = true;
    this.activeId = isBikeId(carId) ? 'supercar' : carId === 'mustang500' ? 'mustang' : 'gtr';
  }

  public applyStudioSkin(skin: CarSkinConfig): void {
    this.activeStudioSkin = { ...skin };
    saveCarSkinConfig(this.activeCarId, this.activeStudioSkin);
    if (this.studioHandle && this.studioBuiltCarId === this.activeCarId) {
      applyCarSkinToHandle(
        this.studioHandle,
        this.activeStudioSkin,
        this.ensureSharedVehicleTextures(),
        this.studioSkinTracker,
      );
      this.applyEnvMapToHandle(this.studioHandle, true);
    }
  }

  public getActiveCarId(): CarId {
    return this.activeCarId;
  }

  public getActiveStudioSkin(): CarSkinConfig {
    return { ...this.activeStudioSkin };
  }

  public isActiveStudioBike(): boolean {
    return this.activeId !== null && !isLightRide(this.activeId) && isBikeId(this.activeCarId);
  }

  // Legacy skin selector compatibility (maps onto redesigned vehicles cleanly)
  public setCarSkin(skinId: CarSkinId): void {
    const spec = CAR_SKINS[skinId] ?? CAR_SKINS.skyline_ff_silver_blue;
    this.activeCarSkin = spec.id;
    const mappedCar: CarId =
      spec.id === 'skyline_ff_silver_blue'
        ? 'skyline34'
        : spec.id === 'apex_crimson'
          ? 'gtr15'
          : 'mustang500';
    const skin = loadSavedCarSkinConfig(mappedCar);
    if (spec.id === 'muscle_bumblebee_yellow') {
      skin.bodyColor = '#f59e0b';
      skin.accentColor = '#111827';
      skin.livery = 'twin-stripe';
      skin.finish = 'gloss';
    } else if (spec.id === 'muscle_srt_white_red') {
      skin.bodyColor = '#f1f5f9';
      skin.accentColor = '#dc2626';
      skin.livery = 'center-stripe';
      skin.finish = 'gloss';
    } else if (spec.id === 'muscle_srt_acid_lime') {
      skin.bodyColor = '#a3e635';
      skin.accentColor = '#0f172a';
      skin.livery = 'stealth-camo';
      skin.finish = 'satin';
    }
    if (this.activeId && !isLightRide(this.activeId)) {
      this.setStudioVehicle(mappedCar, skin);
    } else {
      this.activeCarId = mappedCar;
      this.activeStudioSkin = skin;
      saveActiveCarId(mappedCar);
      saveCarSkinConfig(mappedCar, skin);
    }
  }

  public getCarSkin(): CarSkinId {
    return this.activeCarSkin;
  }

  public getMustangSkin(): MustangSkinId {
    return 'muscle_bumblebee_yellow';
  }

  public setActiveVehicle(id: SakuraVehicleId | null, preserveStudioCar = false): void {
    this.activeId = id;
    (['cycle', 'scooter', 'hoverboard'] as LightRideId[]).forEach((k) => {
      this.lightModels[k].root.visible = k === id;
    });

    if (!id) {
      if (this.studioHandle) this.studioHandle.root.visible = false;
      this.smoothSteer = 0;
      this.smoothRoll = 0;
      this.smoothPitch = 0;
      this.slopeQuat.identity();
      this.slopeQuatInit = false;
      return;
    }

    if (isLightRide(id)) {
      if (this.studioHandle) this.studioHandle.root.visible = false;
      return;
    }

    let targetCarId: CarId = this.activeCarId;
    if (!preserveStudioCar) {
      if (id === 'gtr') targetCarId = 'skyline34';
      else if (id === 'mustang') targetCarId = 'mustang500';
      else if (id === 'supercar') targetCarId = this.activeCarId || 'gtr15';
    }
    this.activeCarId = targetCarId;
    saveActiveCarId(targetCarId);
    this.activeStudioSkin = loadSavedCarSkinConfig(targetCarId);
    const built = this.ensureStudioHandleBuilt(targetCarId, this.activeStudioSkin);
    built.root.visible = true;
  }

  public getActiveVehicle(): SakuraVehicleId | null {
    return this.activeId;
  }

  /**
   * Positions and poses the real 3D Sakura Cycle independently during pickup/drop animations
   * or while visibly parked on its kickstand in the open world (never popping invisible!).
   */
  public poseCycleManual(params: {
    worldPos: THREE.Vector3;
    yaw: number;
    terrainPitch?: number;
    terrainRoll?: number;
    leanRoll?: number;
    steerRad?: number;
    kickstandDeploy?: number;
    wheelRollDelta?: number;
  }): void {
    const m = this.lightModels.cycle;
    m.root.visible = true;
    this.lightModels.scooter.root.visible = false;
    this.lightModels.hoverboard.root.visible = false;
    if (this.studioHandle) this.studioHandle.root.visible = false;

    const maxTilt = THREE.MathUtils.degToRad(28);
    const tPitch = THREE.MathUtils.clamp(params.terrainPitch ?? 0, -maxTilt, maxTilt);
    const tRoll = THREE.MathUtils.clamp(params.terrainRoll ?? 0, -maxTilt, maxTilt);
    this.slopeEuler.set(tPitch, 0, tRoll, 'YXZ');
    this.slopeQuat.setFromEuler(this.slopeEuler);
    this.slopeQuatInit = true;
    this.yawQuat.setFromAxisAngle(this.upAxis, params.yaw);
    this.group.position.copy(params.worldPos);
    this.group.quaternion.copy(this.yawQuat).multiply(this.slopeQuat);

    const leanRoll = THREE.MathUtils.clamp(params.leanRoll ?? 0, -0.35, 0.35);
    const steerRad = THREE.MathUtils.clamp(params.steerRad ?? 0, -0.65, 0.65);
    const ks = THREE.MathUtils.clamp(params.kickstandDeploy ?? 0, 0, 1);

    this.smoothRoll = leanRoll;
    this.smoothPitch = 0;
    this.smoothSteer = steerRad / 0.38;
    this.kickstandDeploy = ks;

    m.root.rotation.set(0, 0, 0);
    m.chassis.position.set(0, 0, 0);
    m.chassis.rotation.set(0, 0, leanRoll);

    if (params.wheelRollDelta) {
      this.wheelSpinRad += params.wheelRollDelta / 0.35;
      for (let i = 0; i < m.wheels.length; i++) {
        m.wheels[i].rotation.x = this.wheelSpinRad;
      }
    }
    for (let i = 0; i < m.steerPivots.length; i++) {
      m.steerPivots[i].rotation.y = steerRad;
    }
    if (m.kickstandPivot) {
      m.kickstandPivot.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2 + 0.14, 0.12, ks);
      m.kickstandPivot.rotation.z = THREE.MathUtils.lerp(0.04, 0.32, ks);
    }
  }

  public hideParkedCycle(): void {
    if (this.activeId !== 'cycle') {
      this.lightModels.cycle.root.visible = false;
    }
  }

  private spawnSmokePuff(
    wx: number,
    wy: number,
    wz: number,
    vx: number,
    vy: number,
    vz: number,
    intensity: number,
  ): void {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
    p.sprite.position.set(wx, wy, wz);
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = 0.52 + intensity * 0.34;
    p.startScale = 0.42 + intensity * 0.24;
    p.endScale = 1.65 + intensity * 1.15;
    p.baseOpacity = Math.min(0.66, 0.24 + intensity * 0.42);
    p.sprite.scale.set(p.startScale, p.startScale, 1);
    p.mat.opacity = p.baseOpacity;
    p.sprite.visible = true;
  }

  public updateSmokePool(dt: number): void {
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (!p.sprite.visible) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.sprite.visible = false;
        p.mat.opacity = 0;
        continue;
      }
      const u = p.age / p.life;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vx *= 0.94;
      p.vz *= 0.94;
      const sc = p.startScale + (p.endScale - p.startScale) * u;
      p.sprite.scale.set(sc, sc, 1);
      p.mat.opacity = p.baseOpacity * (1 - u) * (1 - u);
    }
  }

  private clearPoseScratch(): RigPoseMap {
    const p = this.poseScratch;
    p.pelvis.x = 0; p.pelvis.y = 0; p.pelvis.z = 0;
    p.waist.x = 0; p.waist.y = 0; p.waist.z = 0;
    p.neck.x = 0; p.neck.y = 0; p.neck.z = 0;
    p.head.x = 0; p.head.y = 0; p.head.z = 0;
    p.leftShoulder.x = 0; p.leftShoulder.y = 0; p.leftShoulder.z = 0;
    p.leftElbow.x = 0; p.leftElbow.y = 0; p.leftElbow.z = 0;
    p.leftWrist.x = 0; p.leftWrist.y = 0; p.leftWrist.z = 0;
    p.rightShoulder.x = 0; p.rightShoulder.y = 0; p.rightShoulder.z = 0;
    p.rightElbow.x = 0; p.rightElbow.y = 0; p.rightElbow.z = 0;
    p.rightWrist.x = 0; p.rightWrist.y = 0; p.rightWrist.z = 0;
    p.leftHip.x = 0; p.leftHip.y = 0; p.leftHip.z = 0;
    p.leftKnee.x = 0; p.leftKnee.y = 0; p.leftKnee.z = 0;
    p.leftAnkle.x = 0; p.leftAnkle.y = 0; p.leftAnkle.z = 0;
    p.rightHip.x = 0; p.rightHip.y = 0; p.rightHip.z = 0;
    p.rightKnee.x = 0; p.rightKnee.y = 0; p.rightKnee.z = 0;
    p.rightAnkle.x = 0; p.rightAnkle.y = 0; p.rightAnkle.z = 0;
    return p;
  }

  public update(
    dt: number,
    worldPos: THREE.Vector3,
    bodyYaw: number,
    horizSpeed: number,
    steerInput: number, // -1 (right) .. +1 (left)
    boosting: boolean,
    carPhys?: CarPhysicsDriveTelemetry,
    terrainSlope?: VehicleTerrainSlope,
  ): VehicleRiderPoseResult | null {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
    this.updateSmokePool(safeDt);
    if (!this.activeId) return null;
    const id = this.activeId;

    // Resolve clamped terrain pitch & roll for EVERY rideable vehicle (cars, superbikes, cycles, scooters, hoverboards)
    const maxTilt = THREE.MathUtils.degToRad(30);
    const hoverSlopeScale = id === 'hoverboard' ? 0.72 : 1.0;
    const rawTerrainPitch = THREE.MathUtils.clamp(
      (terrainSlope?.pitch ?? carPhys?.terrainPitch ?? 0) * hoverSlopeScale,
      -maxTilt,
      maxTilt,
    );
    const rawTerrainRoll = THREE.MathUtils.clamp(
      (terrainSlope?.roll ?? carPhys?.terrainRoll ?? 0) * hoverSlopeScale,
      -maxTilt,
      maxTilt,
    );

    // Apply vehicle orientation via quaternion slerp on local axes (YXZ):
    // heading stays 100% locked to steering while terrain pitch & roll slerp smoothly!
    this.slopeEuler.set(rawTerrainPitch, 0, rawTerrainRoll, 'YXZ');
    this.targetSlopeQuat.setFromEuler(this.slopeEuler);
    if (!this.slopeQuatInit) {
      this.slopeQuat.copy(this.targetSlopeQuat);
      this.slopeQuatInit = true;
    } else {
      const slerpAlpha = 1 - Math.exp(-14.0 * safeDt);
      this.slopeQuat.slerp(this.targetSlopeQuat, slerpAlpha);
    }
    this.yawQuat.setFromAxisAngle(this.upAxis, bodyYaw);
    this.group.position.copy(worldPos);
    this.group.quaternion.copy(this.yawQuat).multiply(this.slopeQuat);

    // Extract smoothed local terrain pitch/roll for seated riders on open bikes/cycles/scooters
    this.finalEuler.setFromQuaternion(this.slopeQuat, 'YXZ');
    const slerpedTerrainPitch = this.finalEuler.x;
    const slerpedTerrainRoll = this.finalEuler.z;

    const signedSpeed = carPhys ? carPhys.signedSpeed : horizSpeed;
    const absSpeed = Math.abs(signedSpeed);
    const speedNorm = Math.min(1, absSpeed / 30);
    const targetSteer = carPhys ? carPhys.steerVisual : THREE.MathUtils.clamp(steerInput, -1, 1);
    this.smoothSteer = carPhys
      ? targetSteer
      : THREE.MathUtils.damp(this.smoothSteer, targetSteer, 12, safeDt);

    // =====================================================================
    // REDESIGNED 34-VEHICLE STUDIO CAR & SUPERBIKE UPDATE
    // =====================================================================
    if (!isLightRide(id)) {
      const handle = this.studioHandle ?? this.ensureStudioHandleBuilt(this.activeCarId, this.activeStudioSkin);
      handle.root.visible = true;
      const isBike = Boolean(handle.isBike);

      // 1. Signed wheel roll (forward & reverse) synced to exact wheel radius
      const radius = Math.max(0.24, handle.wheelRadius);
      this.wheelSpinRad += (signedSpeed / radius) * safeDt;
      for (let i = 0; i < handle.wheelSpinGroups.length; i++) {
        handle.wheelSpinGroups[i].rotation.x = this.wheelSpinRad;
      }

      // 2. Front Ackermann wheel steer (or motorcycle front fork + bars steer), works at 0 km/h!
      const maxSteerRad = isBike ? 0.34 : 0.54;
      for (let i = 0; i < handle.frontWheels.length; i++) {
        handle.frontWheels[i].rotation.y = this.smoothSteer * maxSteerRad;
      }

      // 3. Terrain slope is now cleanly applied via quaternion slerp on this.group;
      //    handle.chassisGroup layers critically-damped spring suspension & bike turn lean on top!
      handle.root.rotation.set(0, 0, 0);
      if (carPhys) {
        handle.chassisGroup.position.y = carPhys.suspHeave;
        if (isBike) {
          const targetLean = -this.smoothSteer * 0.48 * (0.2 + speedNorm * 0.8);
          this.smoothRoll = THREE.MathUtils.damp(this.smoothRoll, targetLean, 9.5, safeDt);
          handle.chassisGroup.rotation.z = this.smoothRoll;
          handle.chassisGroup.rotation.x = carPhys.suspPitch * 1.35;
        } else {
          handle.chassisGroup.rotation.x = carPhys.suspPitch;
          handle.chassisGroup.rotation.z = carPhys.suspRoll;
        }

        const targetTail = carPhys.isBraking ? 6.6 : 2.3;
        handle.taillightGlowMaterial.emissiveIntensity = THREE.MathUtils.damp(
          handle.taillightGlowMaterial.emissiveIntensity,
          targetTail,
          18,
          safeDt,
        );

        if (handle.reverseLightMaterial) {
          const targetRev = signedSpeed < -0.25 ? 3.8 : 0.06;
          handle.reverseLightMaterial.emissiveIntensity = THREE.MathUtils.damp(
            handle.reverseLightMaterial.emissiveIntensity,
            targetRev,
            16,
            safeDt,
          );
        }

        const smokeStrength = Math.max(carPhys.driftIntensity, carPhys.burnoutIntensity * 0.9);
        if (smokeStrength > 0.16) {
          this.smokeSpawnAccum += safeDt * (14 + smokeStrength * 26);
          if (this.smokeSpawnAccum >= 1) {
            this.smokeSpawnAccum = 0;
            const sinY = Math.sin(bodyYaw);
            const cosY = Math.cos(bodyYaw);
            const rearZ = isBike ? -0.78 : -1.32;
            const lateralOffsets = isBike ? [0] : [-0.88, 0.88];
            for (const sideX of lateralOffsets) {
              const wx = worldPos.x + sideX * cosY + rearZ * sinY;
              const wz = worldPos.z - sideX * sinY + rearZ * cosY;
              const wy = worldPos.y + 0.16;
              const jx = (Math.random() - 0.5) * 0.85;
              const jz = (Math.random() - 0.5) * 0.85;
              this.spawnSmokePuff(
                wx,
                wy,
                wz,
                -sinY * 1.4 + jx,
                0.75 + smokeStrength * 0.85,
                -cosY * 1.4 + jz,
                smokeStrength,
              );
            }
          }
        }
      } else {
        const targetRoll = isBike
          ? -this.smoothSteer * 0.44 * (0.2 + speedNorm * 0.8)
          : -this.smoothSteer * 0.042 * speedNorm;
        const targetPitch = boosting ? -0.032 : absSpeed > 2 ? -0.012 * speedNorm : 0;
        this.smoothRoll = THREE.MathUtils.damp(this.smoothRoll, targetRoll, 10, safeDt);
        this.smoothPitch = THREE.MathUtils.damp(this.smoothPitch, targetPitch, 10, safeDt);
        handle.chassisGroup.position.y = 0;
        handle.chassisGroup.rotation.z = this.smoothRoll;
        handle.chassisGroup.rotation.x = this.smoothPitch;
      }

      // 4. Smooth animated pop-up headlamps (180-Spec JDM, NSX Type-R, FD3S Spirit)
      const popupTarget = this.activeStudioSkin.popupsOpen ? -0.44 : 0;
      if (handle.popupLeftPivot) {
        handle.popupLeftPivot.rotation.x = THREE.MathUtils.damp(
          handle.popupLeftPivot.rotation.x,
          popupTarget,
          10,
          safeDt,
        );
      }
      if (handle.popupRightPivot) {
        handle.popupRightPivot.rotation.x = THREE.MathUtils.damp(
          handle.popupRightPivot.rotation.x,
          popupTarget,
          10,
          safeDt,
        );
      }

      const p = this.clearPoseScratch();

      if (isBike) {
        const leanDeg = THREE.MathUtils.radToDeg(this.smoothRoll);
        const tuck = boosting ? 10 : speedNorm * 6;
        const bikeSuspPitch = carPhys ? carPhys.suspPitch * 1.35 : this.smoothPitch;
        const bikeHeave = carPhys ? carPhys.suspHeave : 0;

        p.pelvis.z = 0;
        p.waist.x = 34 + tuck;
        p.waist.z = leanDeg * 0.14;
        p.head.x = -26 - tuck * 0.6;
        p.head.y = this.smoothSteer * 18;
        p.head.z = -leanDeg * 0.38;
        p.leftShoulder.x = -76;
        p.leftShoulder.y = -14;
        p.leftShoulder.z = 8;
        p.leftElbow.x = -24;
        p.rightShoulder.x = -76;
        p.rightShoulder.y = 14;
        p.rightShoulder.z = -8;
        p.rightElbow.x = -24;
        p.leftHip.x = -60;
        p.leftHip.z = 14;
        p.leftKnee.x = 88;
        p.rightHip.x = -60;
        p.rightHip.z = -14;
        p.rightKnee.x = 88;
        return {
          pose: p,
          rootOffsetY: 0.14,
          rootOffsetX: 0,
          rootOffsetZ: 0,
          rootPitchX: 0,
          rootYawY: 0,
          worldOffsetY: bikeHeave,
          worldOffsetForward: -0.26,
          worldPitchX: slerpedTerrainPitch + bikeSuspPitch,
          worldRollZ: THREE.MathUtils.clamp(slerpedTerrainRoll + this.smoothRoll, -0.62, 0.62),
          hideDriver: false,
        };
      }

      return {
        pose: p,
        rootOffsetY: 0,
        rootOffsetX: 0,
        rootOffsetZ: 0,
        rootPitchX: 0,
        rootYawY: 0,
        worldOffsetY: 0,
        worldOffsetForward: 0,
        hideDriver: true,
      };
    }

    // =====================================================================
    // LIGHTWEIGHT RIDES (CYCLE / SCOOTER / HOVERBOARD)
    // =====================================================================
    const m = this.lightModels[id];
    const wheelRadius = id === 'scooter' ? 0.22 : 0.35;
    this.wheelSpinRad += (signedSpeed / wheelRadius) * safeDt;
    for (const w of m.wheels) {
      w.rotation.x = this.wheelSpinRad;
    }
    for (const sp of m.steerPivots) {
      sp.rotation.y = this.smoothSteer * 0.38;
    }
    if (m.crankPivot) {
      this.crankRad += (absSpeed * 1.45 + 0.35) * safeDt;
      m.crankPivot.rotation.x = this.crankRad;
    }
    if (m.kickstandPivot) {
      this.kickstandDeploy = THREE.MathUtils.damp(this.kickstandDeploy, 0, 14, safeDt);
      m.kickstandPivot.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2 + 0.14, 0.12, this.kickstandDeploy);
      m.kickstandPivot.rotation.z = THREE.MathUtils.lerp(0.04, 0.32, this.kickstandDeploy);
    }

    this.hoverPhase += safeDt * (boosting ? 6.5 : 4.2);
    const hoverLift = id === 'hoverboard' ? 0.34 + Math.sin(this.hoverPhase) * 0.055 : 0;

    // Terrain pitch & roll are applied cleanly via quaternion slerp on this.group;
    // chassis adds natural lean-into-turns (cycle & scooter & hoverboard) on local axes!
    m.root.rotation.set(0, 0, 0);
    const leanSpeedFactor = THREE.MathUtils.clamp(absSpeed / 12, 0, 1);
    const targetRoll =
      id === 'cycle'
        ? -this.smoothSteer * 0.32 * (0.15 + leanSpeedFactor * 0.85)
        : id === 'hoverboard'
          ? -this.smoothSteer * 0.28 * (0.35 + speedNorm * 0.65)
          : -this.smoothSteer * 0.24 * (0.18 + leanSpeedFactor * 0.82);
    const targetPitch = boosting ? -0.048 : absSpeed > 2 ? -0.012 * speedNorm : 0;

    this.smoothRoll = THREE.MathUtils.damp(this.smoothRoll, targetRoll, 9.5, safeDt);
    this.smoothPitch = THREE.MathUtils.damp(this.smoothPitch, targetPitch, 10, safeDt);

    m.chassis.position.y = hoverLift;
    m.chassis.rotation.z = this.smoothRoll;
    m.chassis.rotation.x = this.smoothPitch;

    for (let i = 0; i < m.hoverRings.length; i++) {
      const pulse = 0.92 + Math.sin(this.hoverPhase * 1.8 + i * 1.5) * 0.12 + (boosting ? 0.18 : 0);
      m.hoverRings[i].scale.setScalar(pulse);
    }
    if (m.groundGlow) {
      const glowScale = 0.94 + Math.sin(this.hoverPhase * 1.4) * 0.06 + (boosting ? 0.16 : 0);
      m.groundGlow.scale.set(glowScale, glowScale, 1);
    }

    for (const flame of m.boostFlames) {
      const showFlame = id === 'hoverboard' ? absSpeed > 1.5 || boosting : boosting || absSpeed > 28;
      flame.visible = showFlame;
      if (showFlame) {
        const flicker = 0.85 + Math.sin(this.hoverPhase * 9.0) * 0.22;
        const lenScale = (boosting ? 1.55 : 0.72 + speedNorm * 0.5) * flicker;
        flame.scale.set(boosting ? 1.2 : 0.9, boosting ? 1.2 : 0.9, lenScale);
      }
    }

    const p = this.clearPoseScratch();

    if (id === 'cycle') {
      const ped = this.crankRad;
      const leanDeg = THREE.MathUtils.radToDeg(this.smoothRoll);
      p.waist.x = 18;
      p.waist.z = leanDeg * 0.16;
      p.head.x = -12;
      p.head.y = this.smoothSteer * 16;
      p.head.z = -leanDeg * 0.35;
      p.leftShoulder.x = -54;
      p.leftShoulder.y = -8;
      p.leftElbow.x = -18;
      p.rightShoulder.x = -54;
      p.rightShoulder.y = 8;
      p.rightElbow.x = -18;
      p.leftHip.x = -46 - Math.sin(ped) * 28;
      p.leftKnee.x = 54 + Math.cos(ped) * 26;
      p.rightHip.x = -46 + Math.sin(ped) * 28;
      p.rightKnee.x = 54 - Math.cos(ped) * 26;
      return {
        pose: p,
        rootOffsetY: 0,
        rootOffsetX: 0,
        rootOffsetZ: 0,
        rootPitchX: 0,
        rootYawY: 0,
        worldOffsetY: 0.14,
        worldOffsetForward: -0.18,
        worldPitchX: slerpedTerrainPitch + this.smoothPitch,
        worldRollZ: THREE.MathUtils.clamp(slerpedTerrainRoll + this.smoothRoll, -0.58, 0.58),
      };
    }

    if (id === 'scooter') {
      const leanDeg = THREE.MathUtils.radToDeg(this.smoothRoll);
      p.waist.x = 12 + (boosting ? 8 : 0);
      p.waist.z = leanDeg * 0.12;
      p.head.x = -8;
      p.head.y = this.smoothSteer * 16;
      p.head.z = -leanDeg * 0.3;
      p.leftShoulder.x = -58;
      p.leftShoulder.z = 8;
      p.leftElbow.x = -24;
      p.rightShoulder.x = -58;
      p.rightShoulder.z = -8;
      p.rightElbow.x = -24;
      p.leftHip.x = -16;
      p.leftKnee.x = 24;
      p.rightHip.x = 10;
      p.rightKnee.x = 18;
      return {
        pose: p,
        rootOffsetY: 0,
        rootOffsetX: 0,
        rootOffsetZ: 0,
        rootPitchX: 0,
        rootYawY: 0,
        worldOffsetY: 0.26,
        worldOffsetForward: -0.06,
        worldPitchX: slerpedTerrainPitch + this.smoothPitch,
        worldRollZ: THREE.MathUtils.clamp(slerpedTerrainRoll + this.smoothRoll, -0.55, 0.55),
      };
    }

    // Hoverboard
    const carve = this.smoothSteer * 20;
    p.waist.x = 10;
    p.waist.y = -28;
    p.waist.z = -carve * 0.6;
    p.head.y = 32 + this.smoothSteer * 14;
    p.head.x = -6;
    p.leftShoulder.z = 48 + carve * 0.4;
    p.leftShoulder.x = -14;
    p.leftElbow.x = -18;
    p.rightShoulder.z = -48 + carve * 0.4;
    p.rightShoulder.x = 12;
    p.rightElbow.x = -18;
    p.leftHip.z = 16;
    p.leftHip.x = -20;
    p.leftKnee.x = 34;
    p.rightHip.z = -16;
    p.rightHip.x = -20;
    p.rightKnee.x = 34;
    return {
      pose: p,
      rootOffsetY: -0.18,
      rootOffsetX: 0,
      rootOffsetZ: 0,
      rootPitchX: 0,
      rootYawY: 0.58,
      worldOffsetY: hoverLift + 0.09,
      worldOffsetForward: 0,
      worldPitchX: slerpedTerrainPitch + this.smoothPitch,
      worldRollZ: THREE.MathUtils.clamp(slerpedTerrainRoll + this.smoothRoll, -0.52, 0.52),
    };
  }

  public dispose(): void {
    if (this.studioHandle) {
      this.group.remove(this.studioHandle.root);
      this.studioHandle.dispose();
      this.studioHandle = null;
      this.studioBuiltCarId = null;
    }
    disposeAppliedSkinTracker(this.studioSkinTracker);
    if (this.sharedVehicleTextures) {
      this.sharedVehicleTextures.dispose();
      this.sharedVehicleTextures = null;
    }
    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
    for (const t of this.ownedTexs) t.dispose();
  }
}
