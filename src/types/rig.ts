export type JointId =
  | 'pelvis'
  | 'waist'
  | 'neck'
  | 'head'
  | 'hair'
  | 'leftShoulder'
  | 'leftElbow'
  | 'leftWrist'
  | 'rightShoulder'
  | 'rightElbow'
  | 'rightWrist'
  | 'leftHip'
  | 'leftKnee'
  | 'leftAnkle'
  | 'leftToe'
  | 'rightHip'
  | 'rightKnee'
  | 'rightAnkle'
  | 'rightToe';

export type RigChainGroup = 'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'core';

export interface JointEulerDeg {
  x: number;
  y: number;
  z: number;
}

export type RigPoseMap = Record<JointId, JointEulerDeg>;

export interface JointMeta {
  id: JointId;
  label: string;
  localTerm?: string;
  chain: RigChainGroup;
  parent: JointId | null;
  depth: number;
  mirrorId?: JointId;
  limits: {
    x: [number, number];
    y: [number, number];
    z: [number, number];
  };
}

export type EmoteName =
  | 'griddy'
  | 'floss'
  | 'defaultDance'
  | 'takeTheL'
  | 'dance2'
  | 'cheer'
  | 'laugh'
  | 'stadium'
  | 'backflip'
  | 'dab'
  | 'siuuu'
  | 'salute'
  | 'moonwalk'
  | 'headbang'
  | 'sit'
  | 'shrug'
  | 'eat'
  | 'bikeRide'
  | 'campfireSit'
  | 'fly'
  | 'darkKingThrone'
  | 'floatingMeditation'
  | 'swordThrone'
  | 'skyEmperor'
  | 'royalKneel';

export type AnimationName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'dance'
  | 'batSwing'
  | 'gunShoot'
  | 'tpose'
  | 'apose'
  | 'custom'
  | EmoteName;

export type EmoteCategory = 'all' | 'viral' | 'roblox' | 'victory' | 'chill';

export type BeatGroove = 'hiphop' | 'pop' | 'rock' | 'hype' | 'none';

export interface EmoteMeta {
  id: EmoteName;
  label: string;
  category: Exclude<EmoteCategory, 'all'>;
  bpm: number;
  groove: BeatGroove;
  rarity?: 'mythic' | 'legendary' | 'epic' | 'classic';
}

export const EMOTE_CATALOG: EmoteMeta[] = [
  // Special Legendary & Mythic Throne / Aura Emotes
  { id: 'swordThrone', label: 'Sword Throne', category: 'victory', bpm: 74, groove: 'none', rarity: 'mythic' },
  { id: 'skyEmperor', label: 'Sky Emperor', category: 'victory', bpm: 76, groove: 'none', rarity: 'mythic' },
  { id: 'darkKingThrone', label: 'Dark King Throne', category: 'victory', bpm: 78, groove: 'none', rarity: 'legendary' },
  { id: 'floatingMeditation', label: 'Floating Meditation', category: 'chill', bpm: 64, groove: 'none', rarity: 'legendary' },
  { id: 'royalKneel', label: 'Royal Kneel', category: 'victory', bpm: 70, groove: 'none', rarity: 'epic' },

  // Viral Dances
  { id: 'griddy', label: 'Griddy', category: 'viral', bpm: 122, groove: 'hiphop' },
  { id: 'floss', label: 'Floss', category: 'viral', bpm: 128, groove: 'pop' },
  { id: 'defaultDance', label: 'Default Dance', category: 'viral', bpm: 116, groove: 'pop' },
  { id: 'takeTheL', label: 'Take the L', category: 'viral', bpm: 132, groove: 'pop' },

  // Classic Roblox
  { id: 'dance2', label: '/e dance2', category: 'roblox', bpm: 114, groove: 'pop' },
  { id: 'cheer', label: 'Cheer', category: 'roblox', bpm: 126, groove: 'hype' },
  { id: 'laugh', label: 'Laugh', category: 'roblox', bpm: 108, groove: 'none' },
  { id: 'stadium', label: 'Stadium', category: 'roblox', bpm: 120, groove: 'hype' },

  // Victory & Action
  { id: 'backflip', label: 'Backflip', category: 'victory', bpm: 124, groove: 'hype' },
  { id: 'dab', label: 'Dab', category: 'victory', bpm: 118, groove: 'hiphop' },
  { id: 'siuuu', label: 'Siuuu', category: 'victory', bpm: 128, groove: 'hype' },
  { id: 'salute', label: 'Salute', category: 'victory', bpm: 100, groove: 'none' },
  { id: 'fly', label: 'Fly', category: 'victory', bpm: 124, groove: 'hype' },

  // Chill & Social
  { id: 'moonwalk', label: 'Moonwalk', category: 'chill', bpm: 117, groove: 'hiphop' },
  { id: 'headbang', label: 'Headbang', category: 'chill', bpm: 138, groove: 'rock' },
  { id: 'sit', label: 'Sit', category: 'chill', bpm: 90, groove: 'none' },
  { id: 'shrug', label: 'Shrug', category: 'chill', bpm: 100, groove: 'none' },
  { id: 'eat', label: 'Eat Burger', category: 'chill', bpm: 104, groove: 'none' },
  { id: 'bikeRide', label: 'Bike Ride', category: 'chill', bpm: 122, groove: 'pop' },
  { id: 'campfireSit', label: 'Campfire Sit', category: 'chill', bpm: 92, groove: 'none' },
];

export const EMOTE_META_MAP: Record<EmoteName, EmoteMeta> = Object.fromEntries(
  EMOTE_CATALOG.map((e) => [e.id, e]),
) as Record<EmoteName, EmoteMeta>;

export type EquippedItem =
  | 'none'
  | 'bat'
  | 'pistol'
  | 'rifle'
  | 'burger'
  | 'surgeGun'
  | 'surgeBlaster'
  | 'scissors'
  | 'giantSyringe'
  | 'magicWand';

export type ItemHand = 'right' | 'left';

export type WingStyle =
  | 'none'
  | 'angel'
  | 'devil'
  | 'crystal'
  | 'cosmic'
  | 'forest'
  | 'twinKatanas'
  | 'cobaltQuad'
  | 'obsidianGreatsword'
  | 'phantomSpirit'
  | 'giantSyringe'
  | 'crimsonArcaneSword';

export type CapeStyle = 'none' | 'royal' | 'hero' | 'shadow';

export type HeadphoneStyle = 'none' | 'studio' | 'cyber' | 'gold';

export type HeadpieceStyle =
  | 'none'
  | 'divineCrown'
  | 'abyssCrown'
  | 'galaxyHalo'
  | 'iceCrown'
  | 'forestAntlers'
  | 'blueFlameHorns'
  | 'wolfEars'
  | 'backwardsCap'
  | 'catBowHeadphones'
  | 'skyStarHeadphones'
  | 'doctorAngerVein'
  | 'crimsonArcaneCrown'
  | 'daliMaskHood'
  | 'akatsukiStrawHat'
  | 'wizardGlasses'
  | 'squidGuardSquare'
  | 'squidGuardTriangle'
  | 'squidGuardCircle'
  | 'santaHat';

export type AuraStyle =
  | 'none'
  | 'divineRings'
  | 'abyssCrystals'
  | 'cosmicPlanets'
  | 'snowflakes'
  | 'butterflies'
  | 'blueFlameAura'
  | 'cobaltCrystal'
  | 'phantomMist'
  | 'crimsonSoulWisps';

export type ShoulderStyle =
  | 'none'
  | 'frozen'
  | 'divine'
  | 'abyss'
  | 'forest'
  | 'blueFlame'
  | 'cobaltReaper'
  | 'wolfMantle'
  | 'kittyPurse'
  | 'skyStarPurse'
  | 'doctorStethoscope'
  | 'crimsonArcanePauldrons'
  | 'akatsukiCollar'
  | 'gryffindorScarf';

export interface AccessoriesState {
  wingStyle: WingStyle;
  wingScale: number;
  capeStyle: CapeStyle;
  capeColor: string;
  headphoneStyle: HeadphoneStyle;
  headpieceStyle: HeadpieceStyle;
  auraStyle: AuraStyle;
  shoulderStyle: ShoulderStyle;
}

export type HairStyle =
  | 'spiky'
  | 'swept'
  | 'long'
  | 'fade'
  | 'messyAnime'
  | 'longWavy'
  | 'highPonytail'
  | 'twinTails'
  | 'sleekBob'
  | 'spaceBuns'
  | 'sideBraid'
  | 'none';

export type FaceExpression =
  | 'classic'
  | 'determined'
  | 'cool'
  | 'wink'
  | 'aesthetic'
  | 'smirk'
  | 'cobaltReaper'
  | 'crimsonDrowsy'
  | 'crimsonFierce'
  | 'crimsonArcane'
  | 'girlSweet'
  | 'girlSparkle'
  | 'girlWink'
  | 'girlBaddie'
  | 'girlShades'
  | 'girlDoll'
  | 'girlHappyLaugh';

export type BodyType = 'boy' | 'girl';

export type CameraPreset = 'threeQuarter' | 'front' | 'back' | 'side' | 'headClose' | 'legsClose';

export type StudioTheme = 'obsidian' | 'lightStudio' | 'warmSlate';

export interface OutfitRecord {
  id: string;
  name: string;
  category: 'Template' | 'Built-in' | 'Custom';
  gender?: 'boy' | 'girl' | 'unisex';
  shirtSrc: string | null; // URL, data URL, or built-in generator key
  pantsSrc: string | null;
  swatchPrimary: string;
  swatchSecondary: string;
  createdAt?: number;
  presetLook?: {
    bodyType?: BodyType;
    skinColor: string;
    hairStyle: HairStyle;
    hairColor: string;
    faceExpression: FaceExpression;
    headphones: boolean;
    accessories?: Partial<AccessoriesState>;
  };
}

export const JOINT_METADATA: JointMeta[] = [
  // Core spine
  {
    id: 'pelvis',
    label: 'Hip / Pelvis',
    localTerm: 'Root',
    chain: 'core',
    parent: null,
    depth: 0,
    limits: { x: [-45, 45], y: [-60, 60], z: [-35, 35] },
  },
  {
    id: 'waist',
    label: 'Waist / Upper Torso',
    chain: 'core',
    parent: 'pelvis',
    depth: 1,
    limits: { x: [-45, 50], y: [-50, 50], z: [-35, 35] },
  },

  // 1. Neck -> Head -> Hair
  {
    id: 'neck',
    label: 'Neck',
    localTerm: 'Gardan',
    chain: 'head',
    parent: 'waist',
    depth: 2,
    limits: { x: [-35, 35], y: [-45, 45], z: [-25, 25] },
  },
  {
    id: 'head',
    label: 'Head',
    chain: 'head',
    parent: 'neck',
    depth: 3,
    limits: { x: [-35, 35], y: [-55, 55], z: [-30, 30] },
  },
  {
    id: 'hair',
    label: 'Hair',
    localTerm: 'Hair Rig',
    chain: 'head',
    parent: 'head',
    depth: 4,
    limits: { x: [-25, 25], y: [-25, 25], z: [-25, 25] },
  },

  // 2. Shoulder -> Upper Arm -> Elbow -> Wrist (Right)
  {
    id: 'rightShoulder',
    label: 'Right Shoulder',
    localTerm: 'Kandu / Kandho',
    chain: 'rightArm',
    parent: 'waist',
    depth: 2,
    mirrorId: 'leftShoulder',
    limits: { x: [-175, 110], y: [-85, 85], z: [-165, 30] },
  },
  {
    id: 'rightElbow',
    label: 'Right Elbow',
    localTerm: 'Koni (Arm)',
    chain: 'rightArm',
    parent: 'rightShoulder',
    depth: 3,
    mirrorId: 'leftElbow',
    limits: { x: [-145, 10], y: [-45, 45], z: [-20, 20] },
  },
  {
    id: 'rightWrist',
    label: 'Right Wrist',
    chain: 'rightArm',
    parent: 'rightElbow',
    depth: 4,
    mirrorId: 'leftWrist',
    limits: { x: [-65, 65], y: [-75, 75], z: [-45, 45] },
  },

  // 2. Shoulder -> Upper Arm -> Elbow -> Wrist (Left)
  {
    id: 'leftShoulder',
    label: 'Left Shoulder',
    localTerm: 'Kandu / Kandho',
    chain: 'leftArm',
    parent: 'waist',
    depth: 2,
    mirrorId: 'rightShoulder',
    limits: { x: [-175, 110], y: [-85, 85], z: [-30, 165] },
  },
  {
    id: 'leftElbow',
    label: 'Left Elbow',
    localTerm: 'Koni (Arm)',
    chain: 'leftArm',
    parent: 'leftShoulder',
    depth: 3,
    mirrorId: 'rightElbow',
    limits: { x: [-145, 10], y: [-45, 45], z: [-20, 20] },
  },
  {
    id: 'leftWrist',
    label: 'Left Wrist',
    chain: 'leftArm',
    parent: 'leftElbow',
    depth: 4,
    mirrorId: 'rightWrist',
    limits: { x: [-65, 65], y: [-75, 75], z: [-45, 45] },
  },

  // 3. Hip -> Thigh -> Knee -> Shin -> Ankle -> Foot / Toe (Right)
  {
    id: 'rightHip',
    label: 'Right Thigh / Hip',
    localTerm: 'Pair / Pag',
    chain: 'rightLeg',
    parent: 'pelvis',
    depth: 1,
    mirrorId: 'leftHip',
    limits: { x: [-125, 75], y: [-55, 55], z: [-65, 25] },
  },
  {
    id: 'rightKnee',
    label: 'Right Knee',
    localTerm: 'Pag na Dhinchan',
    chain: 'rightLeg',
    parent: 'rightHip',
    depth: 2,
    mirrorId: 'leftKnee',
    limits: { x: [-5, 140], y: [-20, 20], z: [-15, 15] },
  },
  {
    id: 'rightAnkle',
    label: 'Right Ankle',
    localTerm: 'Pag ni Koni',
    chain: 'rightLeg',
    parent: 'rightKnee',
    depth: 3,
    mirrorId: 'leftAnkle',
    limits: { x: [-55, 55], y: [-35, 35], z: [-30, 30] },
  },
  {
    id: 'rightToe',
    label: 'Right Foot / Toe',
    localTerm: 'Pair / Pag',
    chain: 'rightLeg',
    parent: 'rightAnkle',
    depth: 4,
    mirrorId: 'leftToe',
    limits: { x: [-45, 45], y: [-15, 15], z: [-15, 15] },
  },

  // 3. Hip -> Thigh -> Knee -> Shin -> Ankle -> Foot / Toe (Left)
  {
    id: 'leftHip',
    label: 'Left Thigh / Hip',
    localTerm: 'Pair / Pag',
    chain: 'leftLeg',
    parent: 'pelvis',
    depth: 1,
    mirrorId: 'rightHip',
    limits: { x: [-125, 75], y: [-55, 55], z: [-25, 65] },
  },
  {
    id: 'leftKnee',
    label: 'Left Knee',
    localTerm: 'Pag na Dhinchan',
    chain: 'leftLeg',
    parent: 'leftHip',
    depth: 2,
    mirrorId: 'rightKnee',
    limits: { x: [-5, 140], y: [-20, 20], z: [-15, 15] },
  },
  {
    id: 'leftAnkle',
    label: 'Left Ankle',
    localTerm: 'Pag ni Koni',
    chain: 'leftLeg',
    parent: 'leftKnee',
    depth: 3,
    mirrorId: 'rightAnkle',
    limits: { x: [-55, 55], y: [-35, 35], z: [-30, 30] },
  },
  {
    id: 'leftToe',
    label: 'Left Foot / Toe',
    localTerm: 'Pair / Pag',
    chain: 'leftLeg',
    parent: 'leftAnkle',
    depth: 4,
    mirrorId: 'rightToe',
    limits: { x: [-45, 45], y: [-15, 15], z: [-15, 15] },
  },
];

export const JOINT_META_MAP: Record<JointId, JointMeta> = Object.fromEntries(
  JOINT_METADATA.map((j) => [j.id, j]),
) as Record<JointId, JointMeta>;

export function createZeroPose(): RigPoseMap {
  return {
    pelvis: { x: 0, y: 0, z: 0 },
    waist: { x: 0, y: 0, z: 0 },
    neck: { x: 0, y: 0, z: 0 },
    head: { x: 0, y: 0, z: 0 },
    hair: { x: 0, y: 0, z: 0 },
    leftShoulder: { x: 0, y: 0, z: 0 },
    leftElbow: { x: 0, y: 0, z: 0 },
    leftWrist: { x: 0, y: 0, z: 0 },
    rightShoulder: { x: 0, y: 0, z: 0 },
    rightElbow: { x: 0, y: 0, z: 0 },
    rightWrist: { x: 0, y: 0, z: 0 },
    leftHip: { x: 0, y: 0, z: 0 },
    leftKnee: { x: 0, y: 0, z: 0 },
    leftAnkle: { x: 0, y: 0, z: 0 },
    leftToe: { x: 0, y: 0, z: 0 },
    rightHip: { x: 0, y: 0, z: 0 },
    rightKnee: { x: 0, y: 0, z: 0 },
    rightAnkle: { x: 0, y: 0, z: 0 },
    rightToe: { x: 0, y: 0, z: 0 },
  };
}
