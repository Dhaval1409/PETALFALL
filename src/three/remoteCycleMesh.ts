import * as THREE from 'three';
import { createZeroPose, type RigPoseMap } from '../types/rig';

const FRAME_PALETTE = [
  0xf43f5e, // Sakura Rose
  0x14b8a6, // Mint Teal
  0x38bdf8, // Sky Cyan
  0xf97316, // Sunset Coral
  0xa855f7, // Wisteria Violet
  0xeab308, // Golden Gingko
];

function hashUidColor(uid: string): number {
  let h = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    h ^= uid.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return FRAME_PALETTE[Math.abs(h) % FRAME_PALETTE.length];
}

// Shared zero-bloat geometries & materials reused across all remote multiplayer bicycles
interface SharedRemoteBikeResources {
  tireGeo: THREE.TorusGeometry;
  rimGeo: THREE.TorusGeometry;
  hubGeo: THREE.CylinderGeometry;
  spokeGeo: THREE.CylinderGeometry;
  forkLegGeo: THREE.CylinderGeometry;
  stemGeo: THREE.CylinderGeometry;
  barGeo: THREE.CylinderGeometry;
  gripGeo: THREE.CylinderGeometry;
  lampGeo: THREE.CylinderGeometry;
  saddleGeo: THREE.BoxGeometry;
  tailGeo: THREE.BoxGeometry;
  sprocketGeo: THREE.CylinderGeometry;
  crankArmGeo: THREE.BoxGeometry;
  pedalGeo: THREE.BoxGeometry;
  ksBracketGeo: THREE.BoxGeometry;
  ksLegGeo: THREE.CylinderGeometry;
  ksFootGeo: THREE.BoxGeometry;
  unitTubeGeo: THREE.CylinderGeometry;
  tireMat: THREE.MeshStandardMaterial;
  alloyMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
  lampMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
}

let sharedRes: SharedRemoteBikeResources | null = null;

function getSharedResources(): SharedRemoteBikeResources {
  if (sharedRes) return sharedRes;
  sharedRes = {
    tireGeo: new THREE.TorusGeometry(0.35, 0.048, 8, 22),
    rimGeo: new THREE.TorusGeometry(0.31, 0.018, 6, 18),
    hubGeo: new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10),
    spokeGeo: new THREE.CylinderGeometry(0.008, 0.008, 0.6, 5),
    forkLegGeo: new THREE.CylinderGeometry(0.022, 0.018, 0.62, 8),
    stemGeo: new THREE.CylinderGeometry(0.024, 0.026, 0.3, 8),
    barGeo: new THREE.CylinderGeometry(0.02, 0.02, 0.68, 10),
    gripGeo: new THREE.CylinderGeometry(0.028, 0.028, 0.15, 8),
    lampGeo: new THREE.CylinderGeometry(0.045, 0.052, 0.08, 10),
    saddleGeo: new THREE.BoxGeometry(0.2, 0.075, 0.34),
    tailGeo: new THREE.BoxGeometry(0.08, 0.05, 0.04),
    sprocketGeo: new THREE.CylinderGeometry(0.11, 0.11, 0.025, 14),
    crankArmGeo: new THREE.BoxGeometry(0.025, 0.17, 0.03),
    pedalGeo: new THREE.BoxGeometry(0.11, 0.028, 0.09),
    ksBracketGeo: new THREE.BoxGeometry(0.05, 0.055, 0.06),
    ksLegGeo: new THREE.CylinderGeometry(0.014, 0.012, 0.36, 8),
    ksFootGeo: new THREE.BoxGeometry(0.042, 0.028, 0.068),
    unitTubeGeo: new THREE.CylinderGeometry(1, 1, 1, 8),
    tireMat: new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.88, metalness: 0.05 }),
    alloyMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.26, metalness: 0.88 }),
    darkMat: new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.65, metalness: 0.2 }),
    lampMat: new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
    tailMat: new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.3,
      roughness: 0.25,
    }),
  };
  return sharedRes;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _yawQ = new THREE.Quaternion();
const _slopeQ = new THREE.Quaternion();
const _slopeEuler = new THREE.Euler(0, 0, 0, 'YXZ');

const _remoteCyclePose: RigPoseMap = createZeroPose();

function clearRemotePose(): RigPoseMap {
  const p = _remoteCyclePose;
  p.pelvis.x = 0; p.pelvis.y = 0; p.pelvis.z = 0;
  p.waist.x = 0; p.waist.y = 0; p.waist.z = 0;
  p.neck.x = 0; p.neck.y = 0; p.neck.z = 0;
  p.head.x = 0; p.head.y = 0; p.head.z = 0;
  p.hair.x = 0; p.hair.y = 0; p.hair.z = 0;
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

/**
 * Lightweight, composite 3D Sakura Street Bicycle for online remote players.
 * Supports both active riding (spinning wheels, pedaling crank, lean-into-turns, hill pitch)
 * and world-space parked mode (deployed 3D kickstand, -11.5° tilt, turned handlebar).
 */
export class RemotePlayerCycle {
  public readonly group: THREE.Group;
  private readonly chassis: THREE.Group;
  private readonly frontWheel: THREE.Group;
  private readonly rearWheel: THREE.Group;
  private readonly frontForkPivot: THREE.Group;
  private readonly crankPivot: THREE.Group;
  private readonly kickstandPivot: THREE.Group;
  private readonly frameMat: THREE.MeshPhysicalMaterial;

  public wheelSpinRad = 0;
  public crankRad = 0;
  public smoothRoll = 0;
  public smoothSteer = 0;
  public smoothPitch = 0;
  public smoothSlopeRoll = 0;
  public kickstandDeploy = 0;
  private prevYaw = 0;
  private initialized = false;

  constructor(uid: string) {
    const res = getSharedResources();
    this.group = new THREE.Group();
    this.group.name = `RemoteCycle_${uid.slice(0, 8)}`;
    this.group.visible = false;

    this.chassis = new THREE.Group();
    this.group.add(this.chassis);

    this.frameMat = new THREE.MeshPhysicalMaterial({
      color: hashUidColor(uid),
      roughness: 0.28,
      metalness: 0.5,
      clearcoat: 0.72,
    });

    const makeWheel = () => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(res.tireGeo, res.tireMat);
      tire.rotation.y = Math.PI / 2;
      wg.add(tire);
      const rim = new THREE.Mesh(res.rimGeo, res.alloyMat);
      rim.rotation.y = Math.PI / 2;
      wg.add(rim);
      const hub = new THREE.Mesh(res.hubGeo, res.alloyMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.Mesh(res.spokeGeo, res.alloyMat);
        spoke.rotation.x = (i / 4) * Math.PI;
        wg.add(spoke);
      }
      return wg;
    };

    this.rearWheel = makeWheel();
    this.rearWheel.position.set(0, 0.39, -0.66);
    this.chassis.add(this.rearWheel);

    this.frontForkPivot = new THREE.Group();
    this.frontForkPivot.position.set(0, 0.9, 0.44);
    this.chassis.add(this.frontForkPivot);

    for (const sx of [-0.075, 0.075]) {
      const forkLeg = new THREE.Mesh(res.forkLegGeo, this.frameMat);
      forkLeg.position.set(sx, -0.26, 0.11);
      forkLeg.rotation.x = -0.36;
      this.frontForkPivot.add(forkLeg);
    }

    this.frontWheel = makeWheel();
    this.frontWheel.position.set(0, -0.51, 0.22);
    this.frontForkPivot.add(this.frontWheel);

    const stem = new THREE.Mesh(res.stemGeo, res.alloyMat);
    stem.position.set(0, 0.14, -0.04);
    stem.rotation.x = -0.25;
    this.frontForkPivot.add(stem);

    const handlebar = new THREE.Mesh(res.barGeo, res.alloyMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.28, -0.07);
    this.frontForkPivot.add(handlebar);

    for (const sx of [-0.29, 0.29]) {
      const grip = new THREE.Mesh(res.gripGeo, res.darkMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(sx, 0.28, -0.07);
      this.frontForkPivot.add(grip);
    }

    const headlamp = new THREE.Mesh(res.lampGeo, res.lampMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 0.19, 0.04);
    this.frontForkPivot.add(headlamp);

    const addTube = (a: [number, number, number], b: [number, number, number], r = 0.028) => {
      _vA.set(a[0], a[1], a[2]);
      _vB.set(b[0], b[1], b[2]);
      _dir.copy(_vB).sub(_vA);
      const len = _dir.length();
      const mesh = new THREE.Mesh(res.unitTubeGeo, this.frameMat);
      mesh.scale.set(r, len, r);
      mesh.position.copy(_vA).add(_vB).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(_upY, _dir.normalize());
      this.chassis.add(mesh);
    };
    addTube([0, 0.88, 0.44], [0, 0.78, -0.18], 0.032);
    addTube([0, 0.72, 0.41], [0, 0.36, -0.05], 0.034);
    addTube([0, 0.86, -0.2], [0, 0.36, -0.05], 0.03);
    addTube([-0.06, 0.76, -0.18], [-0.07, 0.36, -0.66], 0.02);
    addTube([0.06, 0.76, -0.18], [0.07, 0.36, -0.66], 0.02);
    addTube([-0.06, 0.36, -0.05], [-0.07, 0.36, -0.66], 0.022);
    addTube([0.06, 0.36, -0.05], [0.07, 0.36, -0.66], 0.022);

    const saddle = new THREE.Mesh(res.saddleGeo, res.darkMat);
    saddle.position.set(0, 0.9, -0.22);
    this.chassis.add(saddle);

    const tailLight = new THREE.Mesh(res.tailGeo, res.tailMat);
    tailLight.position.set(0, 0.85, -0.4);
    this.chassis.add(tailLight);

    this.crankPivot = new THREE.Group();
    this.crankPivot.position.set(0, 0.36, -0.05);
    this.chassis.add(this.crankPivot);

    const sprocket = new THREE.Mesh(res.sprocketGeo, res.alloyMat);
    sprocket.rotation.z = Math.PI / 2;
    sprocket.position.x = 0.06;
    this.crankPivot.add(sprocket);

    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(res.crankArmGeo, res.alloyMat);
      arm.position.set(s * 0.09, s * 0.08, 0);
      this.crankPivot.add(arm);
      const pedal = new THREE.Mesh(res.pedalGeo, res.darkMat);
      pedal.position.set(s * 0.16, s * 0.16, 0);
      this.crankPivot.add(pedal);
    }

    // Left-side 3D Kickstand
    this.kickstandPivot = new THREE.Group();
    this.kickstandPivot.position.set(0.075, 0.35, -0.26);
    this.kickstandPivot.rotation.set(-Math.PI / 2 + 0.14, 0, 0.04);
    this.chassis.add(this.kickstandPivot);

    this.kickstandPivot.add(new THREE.Mesh(res.ksBracketGeo, res.darkMat));
    const ksLeg = new THREE.Mesh(res.ksLegGeo, res.alloyMat);
    ksLeg.position.set(0, -0.18, 0);
    this.kickstandPivot.add(ksLeg);
    const ksFoot = new THREE.Mesh(res.ksFootGeo, res.darkMat);
    ksFoot.position.set(0, -0.36, 0.01);
    this.kickstandPivot.add(ksFoot);
  }

  public updateRiding(
    dt: number,
    worldPos: THREE.Vector3,
    yaw: number,
    speed: number,
    terrainPitch: number,
    terrainRoll: number,
  ): RigPoseMap {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
    this.group.visible = true;

    let yawRate = 0;
    if (this.initialized) {
      let dy = yaw - this.prevYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      yawRate = THREE.MathUtils.clamp(dy / safeDt, -3.2, 3.2);
    } else {
      this.initialized = true;
    }
    this.prevYaw = yaw;

    const targetSteer = THREE.MathUtils.clamp(yawRate * 0.45, -1, 1);
    this.smoothSteer = THREE.MathUtils.damp(this.smoothSteer, targetSteer, 9, safeDt);
    const leanFactor = THREE.MathUtils.clamp(speed / 10, 0, 1);
    const targetRoll = -this.smoothSteer * 0.28 * (0.15 + leanFactor * 0.85);
    this.smoothRoll = THREE.MathUtils.damp(this.smoothRoll, targetRoll, 9, safeDt);
    this.smoothPitch = THREE.MathUtils.damp(this.smoothPitch, terrainPitch, 10, safeDt);
    this.smoothSlopeRoll = THREE.MathUtils.damp(this.smoothSlopeRoll, terrainRoll, 10, safeDt);
    this.kickstandDeploy = THREE.MathUtils.damp(this.kickstandDeploy, 0, 12, safeDt);

    this.wheelSpinRad += (speed / 0.35) * safeDt;
    this.rearWheel.rotation.x = this.wheelSpinRad;
    this.frontWheel.rotation.x = this.wheelSpinRad;
    this.frontForkPivot.rotation.y = this.smoothSteer * 0.36;

    this.crankRad += (speed * 1.45 + 0.35) * safeDt;
    this.crankPivot.rotation.x = this.crankRad;
    this.kickstandPivot.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2 + 0.14, 0.12, this.kickstandDeploy);
    this.kickstandPivot.rotation.z = THREE.MathUtils.lerp(0.04, 0.32, this.kickstandDeploy);

    this.group.position.copy(worldPos);
    _slopeEuler.set(this.smoothPitch, 0, this.smoothSlopeRoll, 'YXZ');
    _slopeQ.setFromEuler(_slopeEuler);
    _yawQ.setFromAxisAngle(_upY, yaw);
    this.group.quaternion.copy(_yawQ).multiply(_slopeQ);
    this.chassis.rotation.set(0, 0, this.smoothRoll);

    // Return matching seated cycling pose for the remote player's R15 rig
    const p = clearRemotePose();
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
    return p;
  }

  public updateParked(
    dt: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    terrainPitch: number,
    terrainRoll: number,
  ): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
    this.group.visible = true;
    this.initialized = false;

    this.kickstandDeploy = THREE.MathUtils.damp(this.kickstandDeploy, 1, 10, safeDt);
    this.smoothRoll = THREE.MathUtils.damp(this.smoothRoll, -0.2, 10, safeDt);
    this.frontForkPivot.rotation.y = THREE.MathUtils.damp(this.frontForkPivot.rotation.y, 0.34, 10, safeDt);
    this.kickstandPivot.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2 + 0.14, 0.12, this.kickstandDeploy);
    this.kickstandPivot.rotation.z = THREE.MathUtils.lerp(0.04, 0.32, this.kickstandDeploy);

    this.group.position.set(x, y, z);
    _slopeEuler.set(terrainPitch, 0, terrainRoll, 'YXZ');
    _slopeQ.setFromEuler(_slopeEuler);
    _yawQ.setFromAxisAngle(_upY, yaw);
    this.group.quaternion.copy(_yawQ).multiply(_slopeQ);
    this.chassis.rotation.set(0, 0, this.smoothRoll);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
    if (!visible) {
      this.initialized = false;
    }
  }

  public dispose(): void {
    this.frameMat.dispose();
  }
}
