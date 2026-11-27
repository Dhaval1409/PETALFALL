import * as THREE from 'three';
import type {
  AccessoriesState,
  AnimationName,
  BodyType,
  EquippedItem,
  FaceExpression,
  HairStyle,
  ItemHand,
  JointId,
  RigPoseMap,
} from '../types/rig';
import { JOINT_METADATA } from '../types/rig';
import {
  buildHairMeshGroup,
  createBeveledRobloxPart,
  createGirlArmSegmentGeometry,
  createGirlCHandGeometry,
  createGirlLowerTorsoGeometry,
  createGirlThighGeometry,
  createGirlUpperTorsoGeometry,
  createRobloxHeadGeometry,
  R15_UV_RECTS,
} from './robloxUVs';
import {
  compositeRobloxClothing,
  createRobloxFaceTexture,
} from './robloxClothing';
import { createEquippedProp, type PropHandle } from './robloxProps';
import { RobloxAccessoriesLayer } from './robloxAccessories';

// Zero-GC scratch objects for analytical 2-bone left-arm foregrip IK
const _ikTargetWorld = new THREE.Vector3();
const _ikTargetWaist = new THREE.Vector3();
const _ikVecT = new THREE.Vector3();
const _ikVLocal = new THREE.Vector3();
const _ikA1 = new THREE.Vector3();
const _ikA2 = new THREE.Vector3();
const _ikA3 = new THREE.Vector3();
const _ikB1 = new THREE.Vector3();
const _ikB2 = new THREE.Vector3();
const _ikB3 = new THREE.Vector3();
const _ikHintLocal = new THREE.Vector3(0.28, 0, -1);
const _ikPoleWaist = new THREE.Vector3(0.46, -0.84, -0.22);
const _ikMatA = new THREE.Matrix4();
const _ikMatB = new THREE.Matrix4();
const _ikMatSh = new THREE.Matrix4();
const _ikQuatSolved = new THREE.Quaternion();
const _ikQuatCur = new THREE.Quaternion();
const _ikEulerOut = new THREE.Euler(0, 0, 0, 'YXZ');

export interface CharacterAppearance {
  bodyType?: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  faceExpression: FaceExpression;
  shirtSrc: string | null;
  pantsSrc: string | null;
}

export class RobloxCharacterRig {
  public readonly root: THREE.Group;
  private readonly motionGroup: THREE.Group;
  public readonly joints: Record<JointId, THREE.Group>;
  public readonly clickableMeshes: THREE.Mesh[] = [];

  private readonly torsoMat: THREE.MeshStandardMaterial;
  private readonly armsMat: THREE.MeshStandardMaterial;
  private readonly legsMat: THREE.MeshStandardMaterial;
  private readonly headMat: THREE.MeshStandardMaterial;
  private readonly skinMat: THREE.MeshStandardMaterial;
  private readonly jointSocketMat: THREE.MeshStandardMaterial;

  private readonly boneGizmoMaterials: Partial<Record<JointId, THREE.MeshBasicMaterial>> = {};
  private readonly boneGizmoGroups: THREE.Object3D[] = [];
  private readonly selectionRings: Partial<Record<JointId, THREE.Mesh>> = {};

  private scalpContainer: THREE.Group;
  private currentScalpGroup: THREE.Group | null = null;
  private hairContainer: THREE.Group;
  private currentHairGroup: THREE.Group | null = null;
  private readonly accessoriesLayer: RobloxAccessoriesLayer;
  private readonly rightHandMount: THREE.Group;
  private readonly leftHandMount: THREE.Group;
  private currentProp: PropHandle | null = null;
  private currentTextures: THREE.Texture[] = [];
  private currentFaceTexture: THREE.Texture | null = null;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private swappableBodyObjects: THREE.Object3D[] = [];
  private swappableBodyGeometries: THREE.BufferGeometry[] = [];
  private currentBodyType: BodyType = 'boy';

  // Hair secondary spring physics state
  private hairVelX = 0;
  private hairVelZ = 0;
  private hairSpringX = 0;
  private hairSpringZ = 0;
  private prevHeadRotX = 0;
  private prevHeadRotZ = 0;
  private prevRootY = 0;

  private readonly basePelvisY = 2.25;
  private selectedJoint: JointId | null = null;
  private showBones = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'RobloxR15Root';

    // Inner motion pivot handles root offsets & acrobatic 360° flips/spins
    // independently of the outer turntable spin on `this.root`.
    this.motionGroup = new THREE.Group();
    this.motionGroup.name = 'RobloxR15MotionPivot';
    this.motionGroup.rotation.order = 'YXZ';
    this.motionGroup.position.set(0, this.basePelvisY, 0);
    this.root.add(this.motionGroup);

    // Physically-based studio materials with subtle roughness contrast
    this.torsoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.04,
    });
    this.armsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0.04,
    });
    this.legsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.66,
      metalness: 0.04,
    });
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.03,
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      color: '#f2c9a0',
      roughness: 0.4,
      metalness: 0.02,
    });
    this.jointSocketMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.72,
      metalness: 0.12,
    });

    this.ownedMaterials.push(
      this.torsoMat,
      this.armsMat,
      this.legsMat,
      this.headMat,
      this.skinMat,
      this.jointSocketMat,
    );

    // Initialize all 19 hierarchical joint pivot groups
    const joints = {} as Record<JointId, THREE.Group>;
    for (const meta of JOINT_METADATA) {
      const g = new THREE.Group();
      g.name = `Joint_${meta.id}`;
      g.rotation.order = 'YXZ';
      joints[meta.id] = g;
    }
    this.joints = joints;
    this.scalpContainer = new THREE.Group();
    this.scalpContainer.name = 'HairScalpMount';
    this.hairContainer = new THREE.Group();
    this.hairContainer.name = 'HairMount';
    this.accessoriesLayer = new RobloxAccessoriesLayer();

    // Hand item attachment sockets oriented so prop +Z aligns with forearm extension (-Y)
    // and prop +Y (sights/top) aligns with hand forward (+Z) when aiming straight ahead.
    this.rightHandMount = new THREE.Group();
    this.rightHandMount.name = 'RightHandItemMount';
    this.rightHandMount.position.set(0, -0.44, 0.06);
    this.rightHandMount.rotation.set(Math.PI / 2, 0, 0);

    this.leftHandMount = new THREE.Group();
    this.leftHandMount.name = 'LeftHandItemMount';
    this.leftHandMount.position.set(0, -0.44, 0.06);
    this.leftHandMount.rotation.set(Math.PI / 2, 0, 0);

    this.assembleHierarchy();
    this.buildBoneGizmos();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeometries.push(g);
    return g;
  }

  private addBodyMesh(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    jointId: JointId,
    pos: [number, number, number],
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.trackGeo(geo), mat);
    mesh.position.set(...pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.jointId = jointId;
    parent.add(mesh);
    this.clickableMeshes.push(mesh);
    return mesh;
  }

  private addSwappableBodyMesh(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    jointId: JointId,
    pos: [number, number, number],
    rotZ = 0,
  ): THREE.Mesh {
    this.swappableBodyGeometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.z = rotZ;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.jointId = jointId;
    parent.add(mesh);
    this.swappableBodyObjects.push(mesh);
    this.clickableMeshes.push(mesh);
    return mesh;
  }

  private addSwappableJointSocket(
    parent: THREE.Object3D,
    radius: number,
    pos: [number, number, number] = [0, 0, 0],
    mat: THREE.Material = this.jointSocketMat,
  ) {
    const geo = new THREE.SphereGeometry(radius, 14, 10);
    this.swappableBodyGeometries.push(geo);
    const sphere = new THREE.Mesh(geo, mat);
    sphere.position.set(...pos);
    sphere.castShadow = false;
    sphere.receiveShadow = true;
    parent.add(sphere);
    this.swappableBodyObjects.push(sphere);
  }

  private assembleHierarchy() {
    const j = this.joints;

    // ------------------------------------------------------------------
    // CORE: Root -> MotionPivot (y=basePelvisY) -> Pelvis (LowerTorso) -> Waist (UpperTorso)
    // ------------------------------------------------------------------
    j.pelvis.position.set(0, 0, 0);
    this.motionGroup.add(j.pelvis);

    j.waist.position.set(0, 0.25, 0);
    j.pelvis.add(j.waist);

    // Mount non-destructive secondary Accessories layer (Wings, Long Capes) as child of UpperTorso
    j.waist.add(this.accessoriesLayer.torsoMount);

    // ------------------------------------------------------------------
    // CHAIN 1: Neck (Gardan) -> Head -> Hair
    // ------------------------------------------------------------------
    j.neck.position.set(0, 1.5, 0);
    j.waist.add(j.neck);

    j.head.position.set(0, 0.18, 0);
    j.neck.add(j.head);

    this.addBodyMesh(
      j.head,
      createRobloxHeadGeometry(0.56, 1.12),
      this.headMat,
      'head',
      [0, 0.54, 0],
    );

    j.head.add(this.scalpContainer);

    j.hair.position.set(0, 0.64, 0);
    j.head.add(j.hair);
    j.hair.add(this.hairContainer);

    // Mount non-destructive Head Accessories layer (Headphones) as child of Head joint
    j.head.add(this.accessoriesLayer.headMount);

    // ------------------------------------------------------------------
    // CHAIN 2A & 2B: Arms hierarchy (positions finalized in rebuildBodyMeshes)
    // ------------------------------------------------------------------
    j.waist.add(j.leftShoulder);
    j.leftShoulder.add(j.leftElbow);
    j.leftElbow.add(j.leftWrist);
    j.leftWrist.add(this.leftHandMount);

    j.waist.add(j.rightShoulder);
    j.rightShoulder.add(j.rightElbow);
    j.rightElbow.add(this.accessoriesLayer.rightArmMount);
    j.rightElbow.add(j.rightWrist);
    j.rightWrist.add(this.rightHandMount);

    // ------------------------------------------------------------------
    // CHAIN 3A & 3B: Legs hierarchy
    // ------------------------------------------------------------------
    j.leftHip.position.set(0.5, -0.25, 0);
    j.pelvis.add(j.leftHip);
    j.leftKnee.position.set(0, -0.82, 0);
    j.leftHip.add(j.leftKnee);
    j.leftAnkle.position.set(0, -0.62, 0);
    j.leftKnee.add(j.leftAnkle);
    j.leftToe.position.set(0, -0.56, 0.18);
    j.leftAnkle.add(j.leftToe);

    j.rightHip.position.set(-0.5, -0.25, 0);
    j.pelvis.add(j.rightHip);
    j.rightKnee.position.set(0, -0.82, 0);
    j.rightHip.add(j.rightKnee);
    j.rightAnkle.position.set(0, -0.62, 0);
    j.rightKnee.add(j.rightAnkle);
    j.rightToe.position.set(0, -0.56, 0.18);
    j.rightAnkle.add(j.rightToe);

    this.rebuildBodyMeshes(this.currentBodyType);
  }

  private clearSwappableBodyMeshes() {
    const swappableSet = new Set<THREE.Object3D>(this.swappableBodyObjects);
    for (let i = this.clickableMeshes.length - 1; i >= 0; i--) {
      if (swappableSet.has(this.clickableMeshes[i])) {
        this.clickableMeshes.splice(i, 1);
      }
    }
    for (const obj of this.swappableBodyObjects) {
      obj.parent?.remove(obj);
    }
    for (const geo of this.swappableBodyGeometries) {
      geo.dispose();
    }
    this.swappableBodyObjects = [];
    this.swappableBodyGeometries = [];
  }

  private rebuildBodyMeshes(bodyType: BodyType) {
    this.clearSwappableBodyMeshes();
    this.currentBodyType = bodyType;
    const j = this.joints;

    if (bodyType === 'girl') {
      // Sculpted Roblox Girl ("Woman / Chibi Girl Blocky Legs") Body Mesh:
      // Cinched hourglass waist, sloped feminine shoulders, slim rounded arms + C-hands,
      // wide curvy hips flowing smoothly into plush softly-beveled blocky Roblox legs!
      this.addSwappableBodyMesh(
        j.pelvis,
        createGirlLowerTorsoGeometry(),
        this.torsoMat,
        'pelvis',
        [0, 0, 0],
      );
      this.addSwappableJointSocket(j.waist, 0.24, [0, 0, 0]);
      this.addSwappableBodyMesh(
        j.waist,
        createGirlUpperTorsoGeometry(),
        this.torsoMat,
        'waist',
        [0, 0.75, 0],
      );

      // Slender feminine neck
      this.addSwappableBodyMesh(
        j.neck,
        new THREE.CylinderGeometry(0.245, 0.275, 0.26, 20),
        this.skinMat,
        'neck',
        [0, 0.09, 0],
      );

      // Slim tapered rounded Left Arm + iconic C-Hand
      j.leftShoulder.position.set(0.75, 1.24, 0);
      this.addSwappableJointSocket(j.leftShoulder, 0.16, [0.06, -0.02, 0], this.skinMat);
      this.addSwappableBodyMesh(
        j.leftShoulder,
        createGirlArmSegmentGeometry(0.82, 0.56, 0.43, 0.56, 0.43, R15_UV_RECTS.leftLimbUpper, true),
        this.armsMat,
        'leftShoulder',
        [0.24, -0.22, 0],
        0.09,
      );

      j.leftElbow.position.set(0.28, -0.60, 0);
      this.addSwappableJointSocket(j.leftElbow, 0.17, [0, 0, 0], this.skinMat);
      this.addSwappableBodyMesh(
        j.leftElbow,
        createGirlArmSegmentGeometry(0.62, 0.43, 0.35, 0.43, 0.35, R15_UV_RECTS.leftLimbLower, false),
        this.armsMat,
        'leftElbow',
        [0.03, -0.31, 0],
        0.06,
      );

      j.leftWrist.position.set(0.06, -0.59, 0);
      this.addSwappableBodyMesh(
        j.leftWrist,
        new THREE.CylinderGeometry(0.14, 0.125, 0.14, 16),
        this.skinMat,
        'leftWrist',
        [0, -0.05, 0],
      );
      this.addSwappableBodyMesh(
        j.leftWrist,
        createGirlCHandGeometry('left'),
        this.skinMat,
        'leftWrist',
        [0.01, -0.04, 0],
        0.05,
      );
      this.leftHandMount.position.set(0.01, -0.32, 0.05);

      // Slim tapered rounded Right Arm + iconic C-Hand
      j.rightShoulder.position.set(-0.75, 1.24, 0);
      this.addSwappableJointSocket(j.rightShoulder, 0.16, [-0.06, -0.02, 0], this.skinMat);
      this.addSwappableBodyMesh(
        j.rightShoulder,
        createGirlArmSegmentGeometry(0.82, 0.56, 0.43, 0.56, 0.43, R15_UV_RECTS.rightLimbUpper, true),
        this.armsMat,
        'rightShoulder',
        [-0.24, -0.22, 0],
        -0.09,
      );

      j.rightElbow.position.set(-0.28, -0.60, 0);
      this.addSwappableJointSocket(j.rightElbow, 0.17, [0, 0, 0], this.skinMat);
      this.addSwappableBodyMesh(
        j.rightElbow,
        createGirlArmSegmentGeometry(0.62, 0.43, 0.35, 0.43, 0.35, R15_UV_RECTS.rightLimbLower, false),
        this.armsMat,
        'rightElbow',
        [-0.03, -0.31, 0],
        -0.06,
      );

      j.rightWrist.position.set(-0.06, -0.59, 0);
      this.addSwappableBodyMesh(
        j.rightWrist,
        new THREE.CylinderGeometry(0.14, 0.125, 0.14, 16),
        this.skinMat,
        'rightWrist',
        [0, -0.05, 0],
      );
      this.addSwappableBodyMesh(
        j.rightWrist,
        createGirlCHandGeometry('right'),
        this.skinMat,
        'rightWrist',
        [-0.01, -0.04, 0],
        -0.05,
      );
      this.rightHandMount.position.set(-0.01, -0.32, 0.05);

      // Plush Curvy-Hip Blocky Roblox Girl Legs (Left & Right)
      j.leftHip.position.set(0.495, -0.25, 0);
      this.addSwappableJointSocket(j.leftHip, 0.30, [0, 0, 0]);
      this.addSwappableBodyMesh(
        j.leftHip,
        createGirlThighGeometry('left', R15_UV_RECTS.leftLimbUpper),
        this.legsMat,
        'leftHip',
        [0, -0.41, 0],
      );
      this.addSwappableJointSocket(j.leftKnee, 0.28, [0, 0, 0]);
      this.addSwappableBodyMesh(
        j.leftKnee,
        createBeveledRobloxPart(0.98, 0.62, 1.02, R15_UV_RECTS.leftLimbLower, 0.072),
        this.legsMat,
        'leftKnee',
        [0, -0.31, 0],
      );
      this.addSwappableJointSocket(j.leftAnkle, 0.25, [0, 0, 0]);
      this.addSwappableBodyMesh(
        j.leftAnkle,
        createBeveledRobloxPart(0.98, 0.56, 0.70, R15_UV_RECTS.leftFootMain, 0.066),
        this.legsMat,
        'leftAnkle',
        [0, -0.28, -0.16],
      );
      this.addSwappableBodyMesh(
        j.leftToe,
        createBeveledRobloxPart(0.96, 0.42, 0.35, R15_UV_RECTS.leftFootToe, 0.056),
        this.legsMat,
        'leftToe',
        [0, 0.21, 0.16],
      );

      j.rightHip.position.set(-0.495, -0.25, 0);
      this.addSwappableJointSocket(j.rightHip, 0.30, [0, 0, 0]);
      this.addSwappableBodyMesh(
        j.rightHip,
        createGirlThighGeometry('right', R15_UV_RECTS.rightLimbUpper),
        this.legsMat,
        'rightHip',
        [0, -0.41, 0],
      );
      this.addSwappableJointSocket(j.rightKnee, 0.28, [0, 0, 0]);
      this.addSwappableBodyMesh(
        j.rightKnee,
        createBeveledRobloxPart(0.98, 0.62, 1.02, R15_UV_RECTS.rightLimbLower, 0.072),
        this.legsMat,
        'rightKnee',
        [0, -0.31, 0],
      );
      this.addSwappableJointSocket(j.rightAnkle, 0.25, [0, 0, 0]);
      this.addSwappableBodyMesh(
        j.rightAnkle,
        createBeveledRobloxPart(0.98, 0.56, 0.70, R15_UV_RECTS.rightFootMain, 0.066),
        this.legsMat,
        'rightAnkle',
        [0, -0.28, -0.16],
      );
      this.addSwappableBodyMesh(
        j.rightToe,
        createBeveledRobloxPart(0.96, 0.42, 0.35, R15_UV_RECTS.rightFootToe, 0.056),
        this.legsMat,
        'rightToe',
        [0, 0.21, 0.16],
      );
      return;
    }

    // Classic Athletic Blocky Roblox Boy R15 Body Mesh
    this.addSwappableBodyMesh(
      j.pelvis,
      createBeveledRobloxPart(2.0, 0.5, 1.0, R15_UV_RECTS.lowerTorso, 0.048),
      this.torsoMat,
      'pelvis',
      [0, 0, 0],
    );
    this.addSwappableJointSocket(j.waist, 0.36, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.waist,
      createBeveledRobloxPart(2.0, 1.5, 1.0, R15_UV_RECTS.upperTorso, 0.055),
      this.torsoMat,
      'waist',
      [0, 0.75, 0],
    );

    this.addSwappableBodyMesh(
      j.neck,
      new THREE.CylinderGeometry(0.28, 0.32, 0.26, 20),
      this.skinMat,
      'neck',
      [0, 0.09, 0],
    );

    // Classic Boy Left Arm
    j.leftShoulder.position.set(1.04, 1.28, 0);
    this.addSwappableJointSocket(j.leftShoulder, 0.32, [0.1, 0, 0]);
    this.addSwappableBodyMesh(
      j.leftShoulder,
      createBeveledRobloxPart(1.0, 0.82, 1.0, R15_UV_RECTS.leftLimbUpper, 0.048),
      this.armsMat,
      'leftShoulder',
      [0.48, -0.19, 0],
    );
    j.leftElbow.position.set(0.48, -0.6, 0);
    this.addSwappableJointSocket(j.leftElbow, 0.28, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.leftElbow,
      createBeveledRobloxPart(1.0, 0.62, 1.0, R15_UV_RECTS.leftLimbLower, 0.046),
      this.armsMat,
      'leftElbow',
      [0, -0.31, 0],
    );
    j.leftWrist.position.set(0, -0.62, 0);
    this.addSwappableJointSocket(j.leftWrist, 0.24, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.leftWrist,
      createBeveledRobloxPart(1.0, 0.56, 1.0, R15_UV_RECTS.leftLimbEnd, 0.05),
      this.armsMat,
      'leftWrist',
      [0, -0.28, 0],
    );
    this.leftHandMount.position.set(0, -0.44, 0.06);

    // Classic Boy Right Arm
    j.rightShoulder.position.set(-1.04, 1.28, 0);
    this.addSwappableJointSocket(j.rightShoulder, 0.32, [-0.1, 0, 0]);
    this.addSwappableBodyMesh(
      j.rightShoulder,
      createBeveledRobloxPart(1.0, 0.82, 1.0, R15_UV_RECTS.rightLimbUpper, 0.048),
      this.armsMat,
      'rightShoulder',
      [-0.48, -0.19, 0],
    );
    j.rightElbow.position.set(-0.48, -0.6, 0);
    this.addSwappableJointSocket(j.rightElbow, 0.28, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.rightElbow,
      createBeveledRobloxPart(1.0, 0.62, 1.0, R15_UV_RECTS.rightLimbLower, 0.046),
      this.armsMat,
      'rightElbow',
      [0, -0.31, 0],
    );
    j.rightWrist.position.set(0, -0.62, 0);
    this.addSwappableJointSocket(j.rightWrist, 0.24, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.rightWrist,
      createBeveledRobloxPart(1.0, 0.56, 1.0, R15_UV_RECTS.rightLimbEnd, 0.05),
      this.armsMat,
      'rightWrist',
      [0, -0.28, 0],
    );
    this.rightHandMount.position.set(0, -0.44, 0.06);

    // Classic Boy Left Leg
    j.leftHip.position.set(0.5, -0.25, 0);
    this.addSwappableJointSocket(j.leftHip, 0.32, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.leftHip,
      createBeveledRobloxPart(0.98, 0.82, 1.0, R15_UV_RECTS.leftLimbUpper, 0.048),
      this.legsMat,
      'leftHip',
      [0, -0.41, 0],
    );
    this.addSwappableJointSocket(j.leftKnee, 0.29, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.leftKnee,
      createBeveledRobloxPart(0.98, 0.62, 1.0, R15_UV_RECTS.leftLimbLower, 0.046),
      this.legsMat,
      'leftKnee',
      [0, -0.31, 0],
    );
    this.addSwappableJointSocket(j.leftAnkle, 0.26, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.leftAnkle,
      createBeveledRobloxPart(0.98, 0.56, 0.68, R15_UV_RECTS.leftFootMain, 0.045),
      this.legsMat,
      'leftAnkle',
      [0, -0.28, -0.16],
    );
    this.addSwappableBodyMesh(
      j.leftToe,
      createBeveledRobloxPart(0.96, 0.42, 0.34, R15_UV_RECTS.leftFootToe, 0.042),
      this.legsMat,
      'leftToe',
      [0, 0.21, 0.16],
    );

    // Classic Boy Right Leg
    j.rightHip.position.set(-0.5, -0.25, 0);
    this.addSwappableJointSocket(j.rightHip, 0.32, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.rightHip,
      createBeveledRobloxPart(0.98, 0.82, 1.0, R15_UV_RECTS.rightLimbUpper, 0.048),
      this.legsMat,
      'rightHip',
      [0, -0.41, 0],
    );
    this.addSwappableJointSocket(j.rightKnee, 0.29, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.rightKnee,
      createBeveledRobloxPart(0.98, 0.62, 1.0, R15_UV_RECTS.rightLimbLower, 0.046),
      this.legsMat,
      'rightKnee',
      [0, -0.31, 0],
    );
    this.addSwappableJointSocket(j.rightAnkle, 0.26, [0, 0, 0]);
    this.addSwappableBodyMesh(
      j.rightAnkle,
      createBeveledRobloxPart(0.98, 0.56, 0.68, R15_UV_RECTS.rightFootMain, 0.045),
      this.legsMat,
      'rightAnkle',
      [0, -0.28, -0.16],
    );
    this.addSwappableBodyMesh(
      j.rightToe,
      createBeveledRobloxPart(0.96, 0.42, 0.34, R15_UV_RECTS.rightFootToe, 0.042),
      this.legsMat,
      'rightToe',
      [0, 0.21, 0.16],
    );
  }

  public setBodyType(bodyType: BodyType) {
    if (bodyType === this.currentBodyType) return;
    this.rebuildBodyMeshes(bodyType);
  }

  public getBodyType(): BodyType {
    return this.currentBodyType;
  }

  /**
   * Builds toggleable X-Ray skeletal bone visualizers (joint spheres, tapered bone
   * connectors, and active selection ring) directly inside the parent-child rig.
   */
  private buildBoneGizmos() {
    const nodeGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 14, 10));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.22, 0.022, 10, 28));
    const boneLinkGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.058, 1, 6));
    boneLinkGeo.translate(0, 0.5, 0);

    const linkMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthTest: false,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    });
    this.ownedMaterials.push(linkMat, ringMat);

    const up = new THREE.Vector3(0, 1, 0);

    for (const meta of JOINT_METADATA) {
      const joint = this.joints[meta.id];
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      });
      this.ownedMaterials.push(mat);
      this.boneGizmoMaterials[meta.id] = mat;

      const gizmoGroup = new THREE.Group();
      gizmoGroup.visible = this.showBones;
      gizmoGroup.renderOrder = 60;

      const sphere = new THREE.Mesh(nodeGeo, mat);
      sphere.renderOrder = 61;
      gizmoGroup.add(sphere);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.renderOrder = 62;
      ring.visible = false;
      gizmoGroup.add(ring);
      this.selectionRings[meta.id] = ring;

      joint.add(gizmoGroup);
      this.boneGizmoGroups.push(gizmoGroup);

      // Connect parent joint -> this child joint with a tapered bone link
      if (meta.parent) {
        const parentJoint = this.joints[meta.parent];
        const offset = joint.position.clone();
        const len = offset.length();
        if (len > 0.01) {
          const link = new THREE.Mesh(boneLinkGeo, linkMat);
          link.scale.set(1, len, 1);
          link.quaternion.setFromUnitVectors(up, offset.clone().normalize());
          link.renderOrder = 59;
          link.visible = this.showBones;
          parentJoint.add(link);
          this.boneGizmoGroups.push(link);
        }
      }
    }
  }

  public setShowBones(visible: boolean) {
    this.showBones = visible;
    for (const g of this.boneGizmoGroups) {
      g.visible = visible;
    }
    this.updateBoneHighlight();
  }

  public setSelectedJoint(jointId: JointId | null) {
    this.selectedJoint = jointId;
    this.updateBoneHighlight();
  }

  private updateBoneHighlight() {
    for (const meta of JOINT_METADATA) {
      const mat = this.boneGizmoMaterials[meta.id];
      const ring = this.selectionRings[meta.id];
      const isSelected = meta.id === this.selectedJoint;
      if (mat) {
        mat.color.setHex(isSelected ? 0xf59e0b : 0x38bdf8);
      }
      if (ring) {
        ring.visible = isSelected && this.showBones;
      }
    }
  }

  private disposeMeshGroup(group: THREE.Group) {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  public setHair(style: HairStyle, colorHex: string) {
    if (this.currentScalpGroup) {
      this.scalpContainer.remove(this.currentScalpGroup);
      this.disposeMeshGroup(this.currentScalpGroup);
      this.currentScalpGroup = null;
    }
    if (this.currentHairGroup) {
      this.hairContainer.remove(this.currentHairGroup);
      this.disposeMeshGroup(this.currentHairGroup);
      this.currentHairGroup = null;
    }

    // Remove stale hair meshes from clickable list
    for (let i = this.clickableMeshes.length - 1; i >= 0; i--) {
      if (this.clickableMeshes[i].userData.jointId === 'hair') {
        this.clickableMeshes.splice(i, 1);
      }
    }

    const { scalp, strands } = buildHairMeshGroup(style, colorHex);
    this.currentScalpGroup = scalp;
    this.currentHairGroup = strands;
    this.scalpContainer.add(scalp);
    this.hairContainer.add(strands);

    for (const grp of [scalp, strands]) {
      grp.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          this.clickableMeshes.push(obj);
        }
      });
    }
  }

  public setEquippedItem(item: EquippedItem, hand: ItemHand) {
    if (this.currentProp) {
      this.currentProp.group.parent?.remove(this.currentProp.group);
      this.currentProp.dispose();
      this.currentProp = null;
    }

    const nextProp = createEquippedProp(item);
    if (!nextProp) return;

    const mount = hand === 'right' ? this.rightHandMount : this.leftHandMount;
    mount.add(nextProp.group);
    this.currentProp = nextProp;
  }

  public updatePropEffects(animation: AnimationName, animTime: number, isPlaying: boolean) {
    this.currentProp?.updateEffects(animation, animTime, isPlaying);
  }

  public setAccessories(config: AccessoriesState) {
    this.accessoriesLayer.setConfig(config);
  }

  public updateAccessories(animation: AnimationName, animTime: number, isPlaying: boolean, rawDelta: number) {
    this.accessoriesLayer.update(animation, animTime, isPlaying, rawDelta);
  }

  public async applyAppearance(
    appearance: CharacterAppearance,
    maxAnisotropy: number,
  ): Promise<{ shirtPreviewUrl: string; pantsPreviewUrl: string }> {
    if (appearance.bodyType) {
      this.setBodyType(appearance.bodyType);
    }
    this.skinMat.color.set(appearance.skinColor);
    this.setHair(appearance.hairStyle, appearance.hairColor);

    const [clothing, faceTex] = await Promise.all([
      compositeRobloxClothing(
        appearance.skinColor,
        appearance.shirtSrc,
        appearance.pantsSrc,
        maxAnisotropy,
      ),
      Promise.resolve(
        createRobloxFaceTexture(appearance.skinColor, appearance.faceExpression, maxAnisotropy),
      ),
    ]);

    // Dispose previous textures cleanly
    for (const tex of this.currentTextures) {
      tex.dispose();
    }
    this.currentFaceTexture?.dispose();

    this.torsoMat.map = clothing.torsoTexture;
    this.torsoMat.needsUpdate = true;

    this.armsMat.map = clothing.armsTexture;
    this.armsMat.needsUpdate = true;

    this.legsMat.map = clothing.legsTexture;
    this.legsMat.needsUpdate = true;

    this.headMat.map = faceTex;
    this.headMat.needsUpdate = true;

    this.currentTextures = [
      clothing.torsoTexture,
      clothing.armsTexture,
      clothing.legsTexture,
    ];
    this.currentFaceTexture = faceTex;

    return {
      shirtPreviewUrl: clothing.shirtPreviewUrl,
      pantsPreviewUrl: clothing.pantsPreviewUrl,
    };
  }

  /**
   * Smoothly damps every joint toward the target pose (degrees), updates the root
   * motion pivot (translations + continuous flip/spin angles), and simulates
   * secondary spring motion on the Hair rig when animated.
   */
  public applyPose(
    targetPose: RigPoseMap,
    rootOffsetY: number,
    delta: number,
    enableHairSpring: boolean,
    snapImmediate = false,
    rootMotion?: {
      offsetX?: number;
      offsetZ?: number;
      pitchX?: number;
      yawY?: number;
      directRootRotation?: boolean;
    },
  ) {
    const dt = Math.min(delta, 0.05);
    const lambda = snapImmediate ? 999 : 14;
    const deg2rad = Math.PI / 180;

    // Smooth root motion pivot position (X / Y / Z)
    const targetX = rootMotion?.offsetX ?? 0;
    const targetY = this.basePelvisY + rootOffsetY;
    const targetZ = rootMotion?.offsetZ ?? 0;

    if (snapImmediate) {
      this.motionGroup.position.set(targetX, targetY, targetZ);
    } else {
      this.motionGroup.position.x = THREE.MathUtils.damp(this.motionGroup.position.x, targetX, lambda, dt);
      this.motionGroup.position.y = THREE.MathUtils.damp(this.motionGroup.position.y, targetY, lambda, dt);
      this.motionGroup.position.z = THREE.MathUtils.damp(this.motionGroup.position.z, targetZ, lambda, dt);
    }

    // Root pitch/yaw for continuous 360° flips (Backflip) & spins (Siuuu)
    const targetPitchRad = (rootMotion?.pitchX ?? 0) * deg2rad;
    const targetYawRad = (rootMotion?.yawY ?? 0) * deg2rad;
    if (snapImmediate || rootMotion?.directRootRotation) {
      this.motionGroup.rotation.x = targetPitchRad;
      this.motionGroup.rotation.y = targetYawRad;
    } else {
      // Normalize any prior 360° wrap before damping smoothly back to upright
      const twoPi = Math.PI * 2;
      const normX = (((this.motionGroup.rotation.x + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
      const normY = (((this.motionGroup.rotation.y + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
      this.motionGroup.rotation.x = THREE.MathUtils.damp(normX, targetPitchRad, 12, dt);
      this.motionGroup.rotation.y = THREE.MathUtils.damp(normY, targetYawRad, 12, dt);
    }

    // Update hair spring physics from vertical root motion + head rotation deltas
    const headX = this.joints.head.rotation.x;
    const headZ = this.joints.head.rotation.z;
    if (enableHairSpring && !snapImmediate && dt > 0.0001) {
      const headAccelX = (headX - this.prevHeadRotX) / dt;
      const headAccelZ = (headZ - this.prevHeadRotZ) / dt;
      const vertVel = (this.motionGroup.position.y - this.prevRootY) / dt;

      const stiffness = 120;
      const damping = 11;
      const forceX = -stiffness * this.hairSpringX - damping * this.hairVelX - headAccelX * 0.06 - vertVel * 0.22;
      const forceZ = -stiffness * this.hairSpringZ - damping * this.hairVelZ - headAccelZ * 0.06;

      this.hairVelX += forceX * dt;
      this.hairVelZ += forceZ * dt;
      this.hairSpringX = THREE.MathUtils.clamp(this.hairSpringX + this.hairVelX * dt, -0.14, 0.14);
      this.hairSpringZ = THREE.MathUtils.clamp(this.hairSpringZ + this.hairVelZ * dt, -0.14, 0.14);
    } else {
      this.hairSpringX = THREE.MathUtils.damp(this.hairSpringX, 0, 12, dt);
      this.hairSpringZ = THREE.MathUtils.damp(this.hairSpringZ, 0, 12, dt);
      this.hairVelX = 0;
      this.hairVelZ = 0;
    }
    this.prevHeadRotX = headX;
    this.prevHeadRotZ = headZ;
    this.prevRootY = this.motionGroup.position.y;

    for (const meta of JOINT_METADATA) {
      const joint = this.joints[meta.id];
      const deg = targetPose[meta.id];
      let tx = deg.x * deg2rad;
      const ty = deg.y * deg2rad;
      let tz = deg.z * deg2rad;

      if (meta.id === 'hair' && enableHairSpring) {
        tx += this.hairSpringX;
        tz += this.hairSpringZ;
      }

      if (snapImmediate) {
        joint.rotation.set(tx, ty, tz);
      } else {
        joint.rotation.x = THREE.MathUtils.damp(joint.rotation.x, tx, lambda, dt);
        joint.rotation.y = THREE.MathUtils.damp(joint.rotation.y, ty, lambda, dt);
        joint.rotation.z = THREE.MathUtils.damp(joint.rotation.z, tz, lambda, dt);
      }
    }
  }

  public getHandMount(hand: ItemHand = 'right'): THREE.Group {
    return hand === 'right' ? this.rightHandMount : this.leftHandMount;
  }

  /**
   * Closed-form 2-bone analytical Inverse Kinematics for the left support arm
   * (`leftShoulder -> leftElbow -> leftWrist`), physically locking the left palm
   * onto a two-handed weapon's `foregripAnchor` on every frame (standing, running,
   * sliding, jumping, aiming, and firing with recoil).
   */
  public solveLeftArmTwoHandGrip(foregripAnchor: THREE.Object3D, weight: number): void {
    const w = THREE.MathUtils.clamp(weight, 0, 1);
    if (w <= 0.001) return;

    // Ensure right arm + weapon matrices are 100% up-to-date before reading foregrip world pos
    this.root.updateMatrixWorld(true);
    foregripAnchor.getWorldPosition(_ikTargetWorld);

    // Transform foregrip world position into UpperTorso (waist) local space
    _ikTargetWaist.copy(_ikTargetWorld);
    this.joints.waist.worldToLocal(_ikTargetWaist);

    // Vector from leftShoulder pivot (+1.04, 1.28, 0) to foregrip target
    _ikVecT.subVectors(_ikTargetWaist, this.joints.leftShoulder.position);
    const rawDist = _ikVecT.length();
    if (rawDist < 0.05) return;

    // Dynamic R15 left-arm bone lengths (adapts cleanly for Boy vs Girl body meshes)
    const elbowX = this.joints.leftElbow.position.x;
    const elbowY = Math.abs(this.joints.leftElbow.position.y);
    const L1Sq = elbowX * elbowX + elbowY * elbowY;
    const L2 = this.currentBodyType === 'girl' ? 0.86 : 0.92;
    const L2Sq = L2 * L2;
    const d = THREE.MathUtils.clamp(rawDist, 0.78, Math.sqrt(L1Sq) + L2 - 0.02);
    const cosBeta = THREE.MathUtils.clamp((d * d - L1Sq - L2Sq) / (2 * elbowY * L2), -0.42, 0.996);
    const beta = Math.acos(cosBeta);

    // Local shoulder->palm vector when leftElbow.rotation.x = -beta
    _ikVLocal.set(elbowX, -elbowY - L2 * cosBeta, L2 * Math.sin(beta));
    _ikA1.copy(_ikVLocal).normalize();
    _ikA2.copy(_ikHintLocal).addScaledVector(_ikA1, -_ikHintLocal.dot(_ikA1));
    if (_ikA2.lengthSq() < 1e-5) _ikA2.set(0, 0, -1);
    else _ikA2.normalize();
    _ikA3.crossVectors(_ikA1, _ikA2);

    // Target waist-space orthonormal basis with natural downward-outward elbow pole
    _ikB1.copy(_ikVecT).normalize();
    _ikB2.copy(_ikPoleWaist).addScaledVector(_ikB1, -_ikPoleWaist.dot(_ikB1));
    if (_ikB2.lengthSq() < 1e-5) _ikB2.set(0, -1, 0);
    else _ikB2.normalize();
    _ikB3.crossVectors(_ikB1, _ikB2);

    // Rotation mapping [A1, A2, A3] -> [B1, B2, B3]: M_sh = M_B * M_A^T
    _ikMatA.makeBasis(_ikA1, _ikA2, _ikA3).transpose();
    _ikMatB.makeBasis(_ikB1, _ikB2, _ikB3);
    _ikMatSh.multiplyMatrices(_ikMatB, _ikMatA);
    _ikQuatSolved.setFromRotationMatrix(_ikMatSh);

    if (w >= 0.999) {
      _ikEulerOut.setFromQuaternion(_ikQuatSolved, 'YXZ');
      this.joints.leftShoulder.rotation.copy(_ikEulerOut);
      this.joints.leftElbow.rotation.set(-beta, 0, 0);
      this.joints.leftWrist.rotation.set(0, 0.34, 0.14);
    } else {
      _ikQuatCur.setFromEuler(this.joints.leftShoulder.rotation);
      _ikQuatCur.slerp(_ikQuatSolved, w);
      _ikEulerOut.setFromQuaternion(_ikQuatCur, 'YXZ');
      this.joints.leftShoulder.rotation.copy(_ikEulerOut);
      this.joints.leftElbow.rotation.set(
        THREE.MathUtils.lerp(this.joints.leftElbow.rotation.x, -beta, w),
        THREE.MathUtils.lerp(this.joints.leftElbow.rotation.y, 0, w),
        THREE.MathUtils.lerp(this.joints.leftElbow.rotation.z, 0, w),
      );
      this.joints.leftWrist.rotation.set(
        THREE.MathUtils.lerp(this.joints.leftWrist.rotation.x, 0, w),
        THREE.MathUtils.lerp(this.joints.leftWrist.rotation.y, 0.34, w),
        THREE.MathUtils.lerp(this.joints.leftWrist.rotation.z, 0.14, w),
      );
    }
  }

  public setFirstPersonHidden(hidden: boolean): void {
    this.motionGroup.visible = !hidden;
  }

  public dispose() {
    if (this.currentProp) {
      this.currentProp.group.parent?.remove(this.currentProp.group);
      this.currentProp.dispose();
      this.currentProp = null;
    }
    for (const tex of this.currentTextures) tex.dispose();
    this.currentFaceTexture?.dispose();
    this.clearSwappableBodyMeshes();
    for (const geo of this.ownedGeometries) geo.dispose();
    for (const mat of this.ownedMaterials) mat.dispose();
    if (this.currentScalpGroup) {
      this.disposeMeshGroup(this.currentScalpGroup);
    }
    if (this.currentHairGroup) {
      this.disposeMeshGroup(this.currentHairGroup);
    }
    this.accessoriesLayer.dispose();
  }
}
