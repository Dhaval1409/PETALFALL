import * as THREE from 'three';
import type {
  GtaNpcSnapshot,
  GtaPoliceSnapshot,
  GtaWorldSnapshot,
} from '../types/gta';
import {
  createZeroPose,
  type BodyType,
  type FaceExpression,
  type HairStyle,
  type RigPoseMap,
} from '../types/rig';
import { evaluateAnimationFrame } from './animations';
import { DEFAULT_OUTFITS } from './robloxClothing';
import { RobloxCharacterRig } from './robloxRig';
import {
  attachTokyoPoliceGear,
  buildJapanesePoliceCar,
  buildJapanesePoliceHelicopter,
  createPoliceAssetMaterials,
  type PoliceAssetMaterials,
  type PoliceCarHandle,
  type PoliceHeliHandle,
} from './gtaPoliceModels';

/**
 * Pooled, LOD & distance-culled 3D renderer for GTA Mode entities inside Sakura City:
 * - Real Articulated R15 Character NPCs (using the exact same RobloxCharacterRig & outfits as players!)
 * - Detailed Street Bicycles & Neon Drift Scooters with seated R15 rider kinematics
 * - Japanese Metropolitan Police (警視庁 POLICE) R15 Officers (peaked cap + gold crest + tactical vest + radio + pistol)
 * - Japanese Panda Black-and-White Crown Patrol Cars (警視庁 / POLICE + 東京800 plate + boomerang red LED lightbar)
 * - Japanese Panda Police Helicopter (警視庁 POLICE + Japanese National Flag tail + twin nose searchlights + rotors + rocket pods)
 * Zero-GC per-frame updates; completely inactive & hidden when GTA Mode is OFF.
 */

const AVATAR_SCALE = 0.38;
const CULL_DIST_SQ = 122 * 122;
const LOD_THROTTLE_DIST_SQ = 52 * 52;

interface CivilianPreset {
  bodyType: BodyType;
  outfitId: string;
  hairStyle: HairStyle;
  hairColor: string;
  faceExpression: FaceExpression;
  skinColor: string;
}

const CIVILIAN_PRESETS: CivilianPreset[] = [
  {
    bodyType: 'boy',
    outfitId: 'urban-streetwear',
    hairStyle: 'messyAnime',
    hairColor: '#17171f',
    faceExpression: 'cool',
    skinColor: '#f3d1b0',
  },
  {
    bodyType: 'girl',
    outfitId: 'pink-gingham-ribbon',
    hairStyle: 'longWavy',
    hairColor: '#3b241c',
    faceExpression: 'girlSweet',
    skinColor: '#f7d9c4',
  },
  {
    bodyType: 'boy',
    outfitId: 'sport-striker',
    hairStyle: 'spiky',
    hairColor: '#1f2937',
    faceExpression: 'determined',
    skinColor: '#e8bc96',
  },
  {
    bodyType: 'girl',
    outfitId: 'snowy-bow-street',
    hairStyle: 'highPonytail',
    hairColor: '#1e1b24',
    faceExpression: 'girlSparkle',
    skinColor: '#f5decb',
  },
  {
    bodyType: 'boy',
    outfitId: 'classic-studio',
    hairStyle: 'swept',
    hairColor: '#4a3222',
    faceExpression: 'smirk',
    skinColor: '#f1c7a4',
  },
  {
    bodyType: 'girl',
    outfitId: 'kitty-bow-y2k',
    hairStyle: 'sleekBob',
    hairColor: '#2c1e26',
    faceExpression: 'wink',
    skinColor: '#f7d9c4',
  },
  {
    bodyType: 'boy',
    outfitId: 'cyber-tactical',
    hairStyle: 'fade',
    hairColor: '#111827',
    faceExpression: 'cool',
    skinColor: '#d9a47c',
  },
  {
    bodyType: 'girl',
    outfitId: 'sky-star-aesthetic',
    hairStyle: 'twinTails',
    hairColor: '#43302b',
    faceExpression: 'aesthetic',
    skinColor: '#f6d8c0',
  },
  {
    bodyType: 'boy',
    outfitId: 'squid-game-green',
    hairStyle: 'messyAnime',
    hairColor: '#1b1615',
    faceExpression: 'classic',
    skinColor: '#f2c9a6',
  },
  {
    bodyType: 'girl',
    outfitId: 'pink-gingham-ribbon',
    hairStyle: 'sideBraid',
    hairColor: '#6b3e26',
    faceExpression: 'girlSweet',
    skinColor: '#efd0b4',
  },
  {
    bodyType: 'boy',
    outfitId: 'dark-blue-flame',
    hairStyle: 'spiky',
    hairColor: '#172038',
    faceExpression: 'determined',
    skinColor: '#f3d1b0',
  },
  {
    bodyType: 'girl',
    outfitId: 'sky-star-aesthetic',
    hairStyle: 'spaceBuns',
    hairColor: '#221c29',
    faceExpression: 'girlSparkle',
    skinColor: '#f4d3b8',
  },
  {
    bodyType: 'boy',
    outfitId: 'ce914c-crimson',
    hairStyle: 'swept',
    hairColor: '#1f1918',
    faceExpression: 'smirk',
    skinColor: '#e2b28a',
  },
];

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function disableShadowsOnSubtree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
}

interface NpcVisual {
  id: string;
  root: THREE.Group;
  rig: RobloxCharacterRig;
  cycleGroup: THREE.Group;
  scooterGroup: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  targetPos: THREE.Vector3;
  targetYaw: number;
  animPhase: number;
  lodTick: number;
  vehicleMat: THREE.MeshPhysicalMaterial;
  lastSnapshot: GtaNpcSnapshot;
}

interface PoliceVisual {
  id: string;
  unitType: GtaPoliceSnapshot['unitType'];
  root: THREE.Group;
  rig?: RobloxCharacterRig;
  cycleGroup?: THREE.Group;
  cycleWheels?: THREE.Object3D[];
  cycleBeaconMat?: THREE.MeshBasicMaterial;
  carHandle?: PoliceCarHandle;
  heliHandle?: PoliceHeliHandle;
  targetPos: THREE.Vector3;
  targetYaw: number;
  animPhase: number;
  lodTick: number;
  lastSnapshot: GtaPoliceSnapshot;
}

interface ProjectileVisual {
  id: string;
  kind: 'bullet' | 'rocket';
  mesh: THREE.Mesh;
}

interface ExplosionVisual {
  id: string;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  bornAt: number;
  maxRadius: number;
}

export interface GtaRaycastHit {
  kind: 'npc' | 'police';
  id: string;
  name: string;
  distance: number;
  hitPoint: THREE.Vector3;
  isHeadshot: boolean;
}

export interface NearbyStealTarget {
  npcId: string;
  npcName: string;
  vehicleType: 'cycle' | 'scooter';
  distance: number;
}

export class GtaWorldRenderer {
  public readonly root = new THREE.Group();

  private npcs = new Map<string, NpcVisual>();
  private police = new Map<string, PoliceVisual>();
  private projectiles = new Map<string, ProjectileVisual>();
  private explosions = new Map<string, ExplosionVisual>();

  // Shared geometries & procedural PBR materials
  private readonly boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private readonly cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  private readonly sphereGeo = new THREE.SphereGeometry(0.5, 12, 10);
  private readonly policeMats: PoliceAssetMaterials;

  private readonly bulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  private readonly rocketMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  // Zero-GC scratch buffers
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpTo = new THREE.Vector3();
  private readonly zeroPose: RigPoseMap = createZeroPose();
  private readonly customPose: RigPoseMap = createZeroPose();
  private readonly activeNpcIds = new Set<string>();
  private readonly activePoliceIds = new Set<string>();
  private readonly activeProjIds = new Set<string>();

  constructor(scene: THREE.Scene) {
    this.root.name = 'GtaWorldRoot';
    this.policeMats = createPoliceAssetMaterials();
    scene.add(this.root);
  }

  private buildDetailedCycle(
    frameMat: THREE.Material,
    wheelOut: THREE.Object3D[],
    isPolice = false,
  ): THREE.Group {
    const g = new THREE.Group();

    // Front & rear spoked wheels
    for (const wz of [0.68, -0.64]) {
      const wGroup = new THREE.Group();
      wGroup.position.set(0, 0.36, wz);

      const tire = new THREE.Mesh(this.cylGeo, this.policeMats.tireRubber);
      tire.rotation.z = Math.PI / 2;
      tire.scale.set(0.68, 0.11, 0.68);
      wGroup.add(tire);

      const rim = new THREE.Mesh(this.cylGeo, this.policeMats.chrome);
      rim.rotation.z = Math.PI / 2;
      rim.scale.set(0.46, 0.125, 0.46);
      wGroup.add(rim);

      const spoke = new THREE.Mesh(this.boxGeo, this.policeMats.darkSteel);
      spoke.scale.set(0.13, 0.56, 0.05);
      wGroup.add(spoke);

      g.add(wGroup);
      wheelOut.push(wGroup);
    }

    // Diamond bicycle frame tubes
    const topTube = new THREE.Mesh(this.boxGeo, frameMat);
    topTube.scale.set(0.08, 0.09, 0.92);
    topTube.position.set(0, 0.84, 0.04);
    topTube.rotation.x = -0.14;
    g.add(topTube);

    const downTube = new THREE.Mesh(this.boxGeo, frameMat);
    downTube.scale.set(0.09, 0.1, 0.96);
    downTube.position.set(0, 0.58, 0.14);
    downTube.rotation.x = 0.52;
    g.add(downTube);

    const seatPost = new THREE.Mesh(this.cylGeo, this.policeMats.darkSteel);
    seatPost.scale.set(0.08, 0.72, 0.08);
    seatPost.position.set(0, 0.72, -0.26);
    seatPost.rotation.x = -0.18;
    g.add(seatPost);

    const saddle = new THREE.Mesh(this.boxGeo, this.policeMats.matteBlack);
    saddle.scale.set(0.24, 0.1, 0.42);
    saddle.position.set(0, 1.06, -0.32);
    g.add(saddle);

    // Front fork + handlebars + LED headlight
    const fork = new THREE.Mesh(this.cylGeo, this.policeMats.darkSteel);
    fork.scale.set(0.09, 0.86, 0.09);
    fork.position.set(0, 0.76, 0.56);
    fork.rotation.x = -0.22;
    g.add(fork);

    const bars = new THREE.Mesh(this.cylGeo, this.policeMats.chrome);
    bars.rotation.z = Math.PI / 2;
    bars.scale.set(0.06, 0.84, 0.06);
    bars.position.set(0, 1.16, 0.46);
    g.add(bars);

    const headlight = new THREE.Mesh(this.boxGeo, this.policeMats.headlightGlow);
    headlight.scale.set(0.14, 0.1, 0.1);
    headlight.position.set(0, 1.04, 0.58);
    g.add(headlight);

    const taillight = new THREE.Mesh(this.boxGeo, this.policeMats.taillightGlow);
    taillight.scale.set(0.12, 0.08, 0.08);
    taillight.position.set(0, 0.86, -0.62);
    g.add(taillight);

    if (isPolice) {
      const sidePack = new THREE.Mesh(this.boxGeo, this.policeMats.glossBlack);
      sidePack.scale.set(0.42, 0.28, 0.48);
      sidePack.position.set(0, 0.78, -0.58);
      g.add(sidePack);
    }

    return g;
  }

  private buildDetailedScooter(
    bodyMat: THREE.Material,
    wheelOut: THREE.Object3D[],
  ): THREE.Group {
    const g = new THREE.Group();

    // Footboard & sculpted rear fairing
    const deck = new THREE.Mesh(this.boxGeo, this.policeMats.matteBlack);
    deck.scale.set(0.56, 0.16, 1.56);
    deck.position.set(0, 0.34, 0.0);
    g.add(deck);

    const rearBody = new THREE.Mesh(this.boxGeo, bodyMat);
    rearBody.scale.set(0.6, 0.42, 0.88);
    rearBody.position.set(0, 0.58, -0.34);
    g.add(rearBody);

    const seat = new THREE.Mesh(this.boxGeo, this.policeMats.matteBlack);
    seat.scale.set(0.52, 0.16, 0.74);
    seat.position.set(0, 0.84, -0.28);
    g.add(seat);

    // Front apron shield + curved mudguard
    const frontShield = new THREE.Mesh(this.boxGeo, bodyMat);
    frontShield.scale.set(0.54, 0.78, 0.36);
    frontShield.position.set(0, 0.76, 0.6);
    frontShield.rotation.x = -0.14;
    g.add(frontShield);

    // Clear windscreen + handlebars + glowing headlight/taillight
    const screen = new THREE.Mesh(this.boxGeo, this.policeMats.tintedGlass);
    screen.scale.set(0.46, 0.32, 0.06);
    screen.position.set(0, 1.24, 0.56);
    screen.rotation.x = -0.25;
    g.add(screen);

    const bars = new THREE.Mesh(this.cylGeo, this.policeMats.chrome);
    bars.rotation.z = Math.PI / 2;
    bars.scale.set(0.07, 0.86, 0.07);
    bars.position.set(0, 1.14, 0.5);
    g.add(bars);

    const hl = new THREE.Mesh(this.boxGeo, this.policeMats.headlightGlow);
    hl.scale.set(0.32, 0.14, 0.1);
    hl.position.set(0, 0.92, 0.78);
    g.add(hl);

    const tl = new THREE.Mesh(this.boxGeo, this.policeMats.taillightGlow);
    tl.scale.set(0.36, 0.12, 0.08);
    tl.position.set(0, 0.74, -0.78);
    g.add(tl);

    for (const wz of [0.64, -0.58]) {
      const wGroup = new THREE.Group();
      wGroup.position.set(0, 0.27, wz);
      const tire = new THREE.Mesh(this.cylGeo, this.policeMats.tireRubber);
      tire.rotation.z = Math.PI / 2;
      tire.scale.set(0.52, 0.24, 0.52);
      wGroup.add(tire);

      const rim = new THREE.Mesh(this.cylGeo, this.policeMats.alloyRim);
      rim.rotation.z = Math.PI / 2;
      rim.scale.set(0.3, 0.26, 0.3);
      wGroup.add(rim);
      g.add(wGroup);
      wheelOut.push(wGroup);
    }

    return g;
  }

  private buildNpcVisual(snap: GtaNpcSnapshot): NpcVisual {
    const root = new THREE.Group();
    root.position.set(snap.x, snap.y, snap.z);
    root.rotation.y = snap.yaw;

    // Pick a deterministic realistic Sakura City civilian R15 preset
    const idx = hashId(snap.id) % CIVILIAN_PRESETS.length;
    const preset = CIVILIAN_PRESETS[idx];
    const outfitRec =
      DEFAULT_OUTFITS.find((o) => o.id === preset.outfitId) ?? DEFAULT_OUTFITS[0];

    const rig = new RobloxCharacterRig();
    rig.root.scale.setScalar(AVATAR_SCALE);
    disableShadowsOnSubtree(rig.root);
    root.add(rig.root);

    // Apply real R15 outfit, body type, 3D anime hair & expressive face
    void rig
      .applyAppearance(
        {
          bodyType: preset.bodyType,
          skinColor: preset.skinColor,
          hairStyle: preset.hairStyle,
          hairColor: preset.hairColor,
          faceExpression: preset.faceExpression,
          shirtSrc: outfitRec.shirtSrc,
          pantsSrc: outfitRec.pantsSrc,
        },
        4,
      )
      .then(() => {
        disableShadowsOnSubtree(rig.root);
      });

    const vehicleMat = new THREE.MeshPhysicalMaterial({
      color: snap.vehicleColorHex,
      roughness: 0.24,
      metalness: 0.35,
      clearcoat: 0.8,
    });

    const wheelMeshes: THREE.Object3D[] = [];
    const cycleGroup = this.buildDetailedCycle(vehicleMat, wheelMeshes, false);
    cycleGroup.visible = snap.vehicleType === 'cycle';
    root.add(cycleGroup);

    const scooterGroup = this.buildDetailedScooter(vehicleMat, wheelMeshes);
    scooterGroup.visible = snap.vehicleType === 'scooter';
    root.add(scooterGroup);

    this.root.add(root);

    return {
      id: snap.id,
      root,
      rig,
      cycleGroup,
      scooterGroup,
      wheelMeshes,
      targetPos: new THREE.Vector3(snap.x, snap.y, snap.z),
      targetYaw: snap.yaw,
      animPhase: (idx * 0.73) % 6,
      lodTick: idx % 3,
      vehicleMat,
      lastSnapshot: snap,
    };
  }

  private buildPoliceVisual(snap: GtaPoliceSnapshot): PoliceVisual {
    const root = new THREE.Group();
    root.position.set(snap.x, snap.y, snap.z);
    root.rotation.y = snap.yaw;

    const vis: PoliceVisual = {
      id: snap.id,
      unitType: snap.unitType,
      root,
      targetPos: new THREE.Vector3(snap.x, snap.y, snap.z),
      targetYaw: snap.yaw,
      animPhase: Math.random() * 6,
      lodTick: hashId(snap.id) % 3,
      lastSnapshot: snap,
    };

    if (snap.unitType === 'foot' || snap.unitType === 'cycle') {
      // Authentic Tokyo Metropolitan Police (警視庁 POLICE) Articulated R15 Officer!
      const rig = new RobloxCharacterRig();
      rig.root.scale.setScalar(AVATAR_SCALE);
      attachTokyoPoliceGear(rig, this.policeMats, this.boxGeo, this.cylGeo);
      disableShadowsOnSubtree(rig.root);
      root.add(rig.root);
      vis.rig = rig;

      void rig
        .applyAppearance(
          {
            bodyType: 'boy',
            skinColor: '#f3d1b0',
            hairStyle: 'messyAnime',
            hairColor: '#11131a',
            faceExpression: 'determined',
            shirtSrc: 'builtin:tokyo-police-shirt',
            pantsSrc: 'builtin:tokyo-police-pants',
          },
          4,
        )
        .then(() => {
          disableShadowsOnSubtree(rig.root);
        });

      if (snap.unitType === 'cycle') {
        const cycleWheels: THREE.Object3D[] = [];
        const cycleGroup = this.buildDetailedCycle(
          this.policeMats.glossWhite,
          cycleWheels,
          true,
        );
        const cycleBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const beacon = new THREE.Mesh(this.cylGeo, cycleBeaconMat);
        beacon.scale.set(0.18, 0.16, 0.18);
        beacon.position.set(0, 1.24, 0.52);
        cycleGroup.add(beacon);

        root.add(cycleGroup);
        vis.cycleGroup = cycleGroup;
        vis.cycleWheels = cycleWheels;
        vis.cycleBeaconMat = cycleBeaconMat;
      }
    } else if (snap.unitType === 'car') {
      // Authentic Japanese Black-and-White Crown Patrol Car (警視庁 パトカー)
      const carHandle = buildJapanesePoliceCar(this.policeMats, this.boxGeo, this.cylGeo);
      root.add(carHandle.group);
      vis.carHandle = carHandle;
    } else if (snap.unitType === 'helicopter') {
      // Authentic Japanese Black-and-White Police Helicopter (警視庁 POLICE + Japan Flag Tail)
      const heliHandle = buildJapanesePoliceHelicopter(
        this.policeMats,
        this.boxGeo,
        this.cylGeo,
      );
      root.add(heliHandle.group);
      vis.heliHandle = heliHandle;
    }

    this.root.add(root);
    return vis;
  }

  private resetCustomPose(): void {
    for (const key in this.customPose) {
      const k = key as keyof RigPoseMap;
      this.customPose[k].x = 0;
      this.customPose[k].y = 0;
      this.customPose[k].z = 0;
    }
  }

  private applySeatedVehiclePose(
    rig: RobloxCharacterRig,
    vehicleType: 'cycle' | 'scooter',
    phase: number,
    dt: number,
  ): void {
    this.resetCustomPose();
    const p = this.customPose;
    const isCycle = vehicleType === 'cycle';
    const pedal = isCycle ? Math.sin(phase) : 0;

    // Slight sporty forward torso lean + hands reaching cleanly to handlebars
    p.waist.x = isCycle ? 18 : 10;
    p.head.x = isCycle ? -12 : -6;
    p.leftShoulder.x = isCycle ? -66 : -54;
    p.leftShoulder.z = 12;
    p.leftElbow.x = -24;
    p.rightShoulder.x = isCycle ? -66 : -54;
    p.rightShoulder.z = -12;
    p.rightElbow.x = -24;

    // Bent knees (pedaling on cycle, rested on footboard on scooter)
    p.leftHip.x = isCycle ? -64 + pedal * 22 : -72;
    p.leftHip.z = 8;
    p.leftKnee.x = isCycle ? 72 - pedal * 24 : 74;
    p.rightHip.x = isCycle ? -64 - pedal * 22 : -72;
    p.rightHip.z = -8;
    p.rightKnee.x = isCycle ? 72 + pedal * 24 : 74;

    rig.applyPose(p, isCycle ? 0.56 : 0.42, dt, false, false, {
      offsetZ: isCycle ? -0.45 : -0.58,
    });
  }

  private applyFallenPose(rig: RobloxCharacterRig, dt: number): void {
    this.resetCustomPose();
    const p = this.customPose;
    p.leftShoulder.x = -40;
    p.leftShoulder.z = 52;
    p.rightShoulder.x = -32;
    p.rightShoulder.z = -48;
    p.leftHip.x = -22;
    p.leftKnee.x = 34;
    p.rightHip.x = -12;
    p.rightKnee.x = 20;
    rig.applyPose(p, -1.65, dt, false, false, {
      pitchX: -84,
    });
  }

  public clearAll(): void {
    for (const n of this.npcs.values()) {
      this.root.remove(n.root);
      n.rig.dispose();
      n.vehicleMat.dispose();
    }
    this.npcs.clear();

    for (const p of this.police.values()) {
      this.root.remove(p.root);
      p.rig?.dispose();
      p.cycleBeaconMat?.dispose();
      p.carHandle?.leftLightMat.dispose();
      p.carHandle?.rightLightMat.dispose();
      p.heliHandle?.redBeaconMat.dispose();
      p.heliHandle?.blueBeaconMat.dispose();
    }
    this.police.clear();

    for (const pr of this.projectiles.values()) {
      this.root.remove(pr.mesh);
    }
    this.projectiles.clear();

    for (const ex of this.explosions.values()) {
      this.root.remove(ex.mesh);
      ex.mat.dispose();
    }
    this.explosions.clear();
  }

  public update(
    dt: number,
    elapsedTime: number,
    snapshot: GtaWorldSnapshot | null,
    gtaEnabled: boolean,
    cameraPos: THREE.Vector3,
    getGroundHeight: (x: number, z: number, fallbackY?: number) => number,
  ): void {
    if (!gtaEnabled || !snapshot || !snapshot.gtaMode) {
      if (this.npcs.size > 0 || this.police.size > 0 || this.projectiles.size > 0) {
        this.clearAll();
      }
      this.root.visible = false;
      return;
    }

    this.root.visible = true;
    const lerpAlpha = 1 - Math.exp(-11 * dt);
    const sirenPhase = Math.floor(elapsedTime * 8) % 2 === 0;
    const sirenFast = Math.floor(elapsedTime * 16) % 2 === 0;

    // 1. Sync & animate Living World R15 NPCs (LOD + distance culling)
    this.activeNpcIds.clear();
    for (let i = 0; i < snapshot.npcs.length; i++) {
      const snap = snapshot.npcs[i];
      this.activeNpcIds.add(snap.id);
      let vis = this.npcs.get(snap.id);
      if (!vis) {
        vis = this.buildNpcVisual(snap);
        this.npcs.set(snap.id, vis);
      }
      vis.lastSnapshot = snap;
      const groundY = getGroundHeight(snap.x, snap.z, 0.4);
      vis.targetPos.set(snap.x, groundY, snap.z);
      vis.targetYaw = snap.yaw;

      const dx = vis.targetPos.x - cameraPos.x;
      const dz = vis.targetPos.z - cameraPos.z;
      const distSq = dx * dx + dz * dz;

      const shouldShow =
        snap.state !== 'in_shop' && snap.visibility > 0.05 && distSq < CULL_DIST_SQ;
      vis.root.visible = shouldShow;
      if (!shouldShow) {
        vis.root.position.copy(vis.targetPos);
        continue;
      }

      vis.root.position.lerp(vis.targetPos, lerpAlpha);
      let dYaw = vis.targetYaw - vis.root.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      vis.root.rotation.y += dYaw * lerpAlpha;

      const visScale = Math.max(0.2, Math.min(1, snap.visibility));
      vis.root.scale.setScalar(visScale);

      const ridingCycle = snap.state === 'riding' && snap.vehicleType === 'cycle';
      const ridingScooter = snap.state === 'riding' && snap.vehicleType === 'scooter';
      vis.cycleGroup.visible = ridingCycle;
      vis.scooterGroup.visible = ridingScooter;

      // Throttle distant R15 pose evaluation (60fps close, ~20fps distant)
      vis.lodTick = (vis.lodTick + 1) % 3;
      const shouldAnimateRig = distSq < LOD_THROTTLE_DIST_SQ || vis.lodTick === 0;
      const animDt = distSq < LOD_THROTTLE_DIST_SQ ? dt : dt * 3;

      if (snap.state === 'dead' || snap.state === 'fallen') {
        if (shouldAnimateRig) {
          this.applyFallenPose(vis.rig, animDt);
        }
      } else if (ridingCycle || ridingScooter) {
        vis.animPhase += dt * Math.max(2.5, snap.speed * 1.15);
        for (let w = 0; w < vis.wheelMeshes.length; w++) {
          vis.wheelMeshes[w].rotation.x += dt * snap.speed * 2.3;
        }
        if (shouldAnimateRig) {
          this.applySeatedVehiclePose(
            vis.rig,
            ridingCycle ? 'cycle' : 'scooter',
            vis.animPhase,
            animDt,
          );
        }
      } else {
        const isMoving = snap.speed > 0.25;
        const isRunning = snap.state === 'fleeing' || snap.speed > 4.2;
        vis.animPhase += dt * (isRunning ? 1.55 : isMoving ? 1.1 : 0.8);
        if (shouldAnimateRig) {
          const frame = evaluateAnimationFrame(
            isRunning ? 'run' : isMoving ? 'walk' : 'idle',
            vis.animPhase,
            this.zeroPose,
          );
          vis.rig.applyPose(frame.pose, frame.rootOffsetY, animDt, false, false);
        }
      }
    }

    for (const [id, vis] of this.npcs.entries()) {
      if (!this.activeNpcIds.has(id)) {
        this.root.remove(vis.root);
        vis.rig.dispose();
        vis.vehicleMat.dispose();
        this.npcs.delete(id);
      }
    }

    // 2. Sync & animate Japanese Metropolitan Police Units (警視庁)
    this.activePoliceIds.clear();
    for (let i = 0; i < snapshot.police.length; i++) {
      const snap = snapshot.police[i];
      this.activePoliceIds.add(snap.id);
      let vis = this.police.get(snap.id);
      if (!vis || vis.unitType !== snap.unitType) {
        if (vis) {
          this.root.remove(vis.root);
          vis.rig?.dispose();
          vis.cycleBeaconMat?.dispose();
          vis.carHandle?.leftLightMat.dispose();
          vis.carHandle?.rightLightMat.dispose();
          vis.heliHandle?.redBeaconMat.dispose();
          vis.heliHandle?.blueBeaconMat.dispose();
        }
        vis = this.buildPoliceVisual(snap);
        this.police.set(snap.id, vis);
      }
      vis.lastSnapshot = snap;

      const y =
        snap.unitType === 'helicopter'
          ? snap.y
          : getGroundHeight(snap.x, snap.z, 0.4);
      vis.targetPos.set(snap.x, y, snap.z);
      vis.targetYaw = snap.yaw;

      const prevX = vis.root.position.x;
      const prevZ = vis.root.position.z;
      vis.root.position.lerp(vis.targetPos, lerpAlpha);
      const movedDist = Math.hypot(vis.root.position.x - prevX, vis.root.position.z - prevZ);

      let dYaw = vis.targetYaw - vis.root.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      vis.root.rotation.y += dYaw * lerpAlpha;

      if (snap.state === 'dead') {
        if (vis.rig) {
          this.applyFallenPose(vis.rig, dt);
        } else {
          vis.root.rotation.z = THREE.MathUtils.lerp(vis.root.rotation.z, 0.45, lerpAlpha);
        }
        continue;
      }

      // Unit-specific live kinematics & flashing Japanese LED sirens
      if (snap.unitType === 'car' && vis.carHandle) {
        const ch = vis.carHandle;
        // Authentic Japanese crimson boomerang LED strobe pattern
        ch.leftLightMat.color.setHex(sirenPhase ? 0xff1f1f : 0x550808);
        ch.rightLightMat.color.setHex(sirenPhase ? 0x550808 : 0xff1f1f);
        ch.centerLightbar.visible = sirenFast;
        for (let w = 0; w < ch.wheels.length; w++) {
          ch.wheels[w].rotation.x += movedDist * 2.2;
        }
      } else if (snap.unitType === 'helicopter' && vis.heliHandle) {
        const hh = vis.heliHandle;
        hh.mainRotor.rotation.y += dt * 28;
        hh.tailRotor.rotation.x += dt * 36;
        hh.redBeaconMat.color.setHex(sirenPhase ? 0xff2222 : 0x450a0a);
        hh.blueBeaconMat.color.setHex(sirenFast ? 0xffffff : 0xef4444);
        // Subtle nose-down attack pitch when flying forward
        const targetPitch = Math.min(0.18, movedDist * 0.45);
        hh.group.rotation.x = THREE.MathUtils.damp(hh.group.rotation.x, targetPitch, 6, dt);
      } else if (vis.rig) {
        if (snap.unitType === 'cycle') {
          vis.animPhase += dt * Math.max(3.0, movedDist * 14);
          if (vis.cycleWheels) {
            for (let w = 0; w < vis.cycleWheels.length; w++) {
              vis.cycleWheels[w].rotation.x += movedDist * 2.5;
            }
          }
          if (vis.cycleBeaconMat) {
            vis.cycleBeaconMat.color.setHex(sirenPhase ? 0xff1f1f : 0x450a0a);
          }
          this.applySeatedVehiclePose(vis.rig, 'cycle', vis.animPhase, dt);
        } else {
          // Foot Officer: sprints after suspect and aims service pistol straight ahead!
          const isMoving = movedDist > 0.025;
          vis.animPhase += dt * (isMoving ? 1.55 : 0.9);
          const frame = evaluateAnimationFrame(
            isMoving ? 'run' : 'idle',
            vis.animPhase,
            this.zeroPose,
          );
          // Override right arm into crisp pistol-aim stance when chasing/shooting
          frame.pose.rightShoulder.x = -86;
          frame.pose.rightShoulder.y = -6;
          frame.pose.rightShoulder.z = -4;
          frame.pose.rightElbow.x = -10;
          if (snap.state === 'engaging') {
            frame.pose.leftShoulder.x = -76;
            frame.pose.leftShoulder.y = 28;
            frame.pose.leftElbow.x = -26;
          }
          vis.rig.applyPose(frame.pose, frame.rootOffsetY, dt, false, false);
        }
      }
    }

    for (const [id, vis] of this.police.entries()) {
      if (!this.activePoliceIds.has(id)) {
        this.root.remove(vis.root);
        vis.rig?.dispose();
        vis.cycleBeaconMat?.dispose();
        vis.carHandle?.leftLightMat.dispose();
        vis.carHandle?.rightLightMat.dispose();
        vis.heliHandle?.redBeaconMat.dispose();
        vis.heliHandle?.blueBeaconMat.dispose();
        this.police.delete(id);
      }
    }

    // 3. Sync police bullets & helicopter rockets
    this.activeProjIds.clear();
    for (let i = 0; i < snapshot.projectiles.length; i++) {
      const pr = snapshot.projectiles[i];
      this.activeProjIds.add(pr.id);
      let vis = this.projectiles.get(pr.id);
      if (!vis) {
        const mesh = new THREE.Mesh(
          pr.kind === 'rocket' ? this.sphereGeo : this.boxGeo,
          pr.kind === 'rocket' ? this.rocketMat : this.bulletMat,
        );
        if (pr.kind === 'rocket') {
          mesh.scale.set(0.42, 0.42, 1.1);
        } else {
          mesh.scale.set(0.11, 0.11, 0.85);
        }
        mesh.position.set(pr.x, pr.y, pr.z);
        this.root.add(mesh);
        vis = { id: pr.id, kind: pr.kind, mesh };
        this.projectiles.set(pr.id, vis);
      }
      vis.mesh.position.set(pr.x, pr.y, pr.z);
      if (Math.hypot(pr.vx, pr.vy, pr.vz) > 0.1) {
        this.tmpVec.set(pr.x + pr.vx, pr.y + pr.vy, pr.z + pr.vz);
        vis.mesh.lookAt(this.tmpVec);
      }
    }

    for (const [id, vis] of this.projectiles.entries()) {
      if (!this.activeProjIds.has(id)) {
        this.root.remove(vis.mesh);
        this.projectiles.delete(id);
      }
    }

    // 4. Rocket explosions
    for (let i = 0; i < snapshot.explosions.length; i++) {
      const ex = snapshot.explosions[i];
      if (!this.explosions.has(ex.id)) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.85,
        });
        const mesh = new THREE.Mesh(this.sphereGeo, mat);
        mesh.position.set(ex.x, ex.y, ex.z);
        this.root.add(mesh);
        this.explosions.set(ex.id, {
          id: ex.id,
          mesh,
          mat,
          bornAt: elapsedTime,
          maxRadius: ex.radius,
        });
      }
    }

    for (const [id, ex] of this.explosions.entries()) {
      const age = elapsedTime - ex.bornAt;
      if (age > 0.75) {
        this.root.remove(ex.mesh);
        ex.mat.dispose();
        this.explosions.delete(id);
      } else {
        const r = Math.max(0.5, ex.maxRadius * (0.25 + age * 0.9));
        ex.mesh.scale.setScalar(r);
        ex.mat.opacity = Math.max(0, (1 - age) * 0.8);
      }
    }
  }

  /**
   * Finds nearest alive NPC riding a cycle or scooter that the player can pull off and steal.
   */
  public findNearestStealableRider(
    playerPos: THREE.Vector3,
    maxDist = 8.6,
  ): NearbyStealTarget | null {
    let best: NearbyStealTarget | null = null;
    let bestDist = maxDist;

    for (const vis of this.npcs.values()) {
      const snap = vis.lastSnapshot;
      if (snap.state !== 'riding' || !snap.vehicleType) continue;
      const d = Math.hypot(
        vis.root.position.x - playerPos.x,
        vis.root.position.z - playerPos.z,
      );
      if (d < bestDist) {
        bestDist = d;
        best = {
          npcId: snap.id,
          npcName: snap.name,
          vehicleType: snap.vehicleType,
          distance: d,
        };
      }
    }
    return best;
  }

  /**
   * Reliable vertical capsule/cylinder raycast against GTA NPCs & Police for crisp mobile & desktop aiming.
   */
  public raycastTarget(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): GtaRaycastHit | null {
    let best: GtaRaycastHit | null = null;
    let bestDist = maxDist;

    const testCapsule = (
      kind: 'npc' | 'police',
      id: string,
      name: string,
      cx: number,
      minY: number,
      maxY: number,
      cz: number,
      radius: number,
      headY: number,
    ) => {
      const horizLenSq = dir.x * dir.x + dir.z * dir.z;
      let proj: number;
      if (horizLenSq > 0.0004) {
        proj = ((cx - origin.x) * dir.x + (cz - origin.z) * dir.z) / horizLenSq;
      } else {
        const midY = (minY + maxY) * 0.5;
        this.tmpTo.set(cx - origin.x, midY - origin.y, cz - origin.z);
        proj = this.tmpTo.dot(dir);
      }
      if (proj < 0.25 || proj > bestDist) return;
      this.tmpVec.copy(origin).addScaledVector(dir, proj);
      const clampedY = Math.max(minY, Math.min(maxY, this.tmpVec.y));
      const dSq =
        (this.tmpVec.x - cx) ** 2 +
        (this.tmpVec.y - clampedY) ** 2 +
        (this.tmpVec.z - cz) ** 2;
      if (dSq <= radius * radius) {
        bestDist = proj;
        best = {
          kind,
          id,
          name,
          distance: proj,
          hitPoint: this.tmpVec.clone(),
          isHeadshot: this.tmpVec.y >= headY,
        };
      }
    };

    for (const vis of this.police.values()) {
      const s = vis.lastSnapshot;
      if (s.state === 'dead' || !vis.root.visible) continue;
      const p = vis.root.position;
      if (s.unitType === 'helicopter') {
        testCapsule('police', s.id, 'Police Helicopter', p.x, p.y - 2.0, p.y + 2.2, p.z, 4.2, p.y + 1.2);
      } else if (s.unitType === 'car') {
        testCapsule('police', s.id, 'Police Patrol Car', p.x, p.y + 0.1, p.y + 2.2, p.z, 2.6, p.y + 1.6);
      } else {
        testCapsule('police', s.id, 'Metropolitan Officer', p.x, p.y, p.y + 2.25, p.z, 1.25, p.y + 1.55);
      }
    }

    for (const vis of this.npcs.values()) {
      const s = vis.lastSnapshot;
      if (s.state === 'dead' || s.state === 'in_shop' || !vis.root.visible) continue;
      const p = vis.root.position;
      const rad = s.vehicleType ? 1.55 : 1.25;
      const topY = s.vehicleType ? p.y + 2.45 : p.y + 2.2;
      testCapsule('npc', s.id, s.name, p.x, p.y, topY, p.z, rad, p.y + 1.52);
    }

    return best;
  }

  public findMeleeTargets(
    playerPos: THREE.Vector3,
    forward: THREE.Vector3,
    reach: number,
  ): Array<{ kind: 'npc' | 'police'; id: string; name: string; pos: THREE.Vector3 }> {
    const hits: Array<{ kind: 'npc' | 'police'; id: string; name: string; pos: THREE.Vector3 }> = [];

    for (const vis of this.police.values()) {
      const s = vis.lastSnapshot;
      if (s.state === 'dead' || s.unitType === 'helicopter') continue;
      const p = vis.root.position;
      const dx = p.x - playerPos.x;
      const dz = p.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const extra = s.unitType === 'car' ? 1.5 : 0;
      if (dist > reach + extra) continue;
      const dot = dist > 0.1 ? (dx * forward.x + dz * forward.z) / dist : 1;
      if (dot > 0.1 || dist < 1.9) {
        hits.push({ kind: 'police', id: s.id, name: 'Metropolitan Officer', pos: p.clone() });
      }
    }

    for (const vis of this.npcs.values()) {
      const s = vis.lastSnapshot;
      if (s.state === 'dead' || s.state === 'in_shop') continue;
      const p = vis.root.position;
      const dx = p.x - playerPos.x;
      const dz = p.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + 0.4) continue;
      const dot = dist > 0.1 ? (dx * forward.x + dz * forward.z) / dist : 1;
      if (dot > 0.1 || dist < 1.8) {
        hits.push({ kind: 'npc', id: s.id, name: s.name, pos: p.clone() });
      }
    }

    return hits;
  }

  public getPoliceMinimapCoords(): Array<{ x: number; z: number }> {
    const coords: Array<{ x: number; z: number }> = [];
    for (const vis of this.police.values()) {
      if (vis.lastSnapshot.state === 'dead') continue;
      coords.push({ x: vis.root.position.x, z: vis.root.position.z });
    }
    return coords;
  }

  public getNearestPoliceDistance(playerPos: THREE.Vector3): number {
    let best = Infinity;
    for (const vis of this.police.values()) {
      if (vis.lastSnapshot.state === 'dead') continue;
      const d = Math.hypot(
        vis.root.position.x - playerPos.x,
        vis.root.position.z - playerPos.z,
      );
      if (d < best) best = d;
    }
    return best;
  }

  public dispose(): void {
    this.clearAll();
    this.boxGeo.dispose();
    this.cylGeo.dispose();
    this.sphereGeo.dispose();
    this.bulletMat.dispose();
    this.rocketMat.dispose();
    for (const tex of this.policeMats.ownedTextures) tex.dispose();
    for (const mat of this.policeMats.ownedMaterials) mat.dispose();
    for (const geo of this.policeMats.ownedGeometries) geo.dispose();
  }
}
