import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bone,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Crosshair,
  Crown,
  Download,
  Flame,
  FlipHorizontal2,
  Headphones,
  Layers,
  Lock,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  Shield,
  Shirt,
  Sliders,
  Smile,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type {
  AccessoriesState,
  AnimationName,
  AuraStyle,
  CameraPreset,
  CapeStyle,
  EmoteCategory,
  EquippedItem,
  FaceExpression,
  HairStyle,
  HeadphoneStyle,
  HeadpieceStyle,
  ItemHand,
  JointEulerDeg,
  JointId,
  OutfitRecord,
  RigChainGroup,
  RigPoseMap,
  ShoulderStyle,
  StudioTheme,
  WingStyle,
} from '../types/rig';
import { EMOTE_CATALOG, JOINT_META_MAP, JOINT_METADATA } from '../types/rig';
import { getTemplateDownloadUrl } from '../three/robloxClothing';
import { getAnimationBeatProfile } from '../three/beatEngine';

export type DockTab = 'animations' | 'emotes' | 'accessories' | 'items' | 'rig' | 'outfits' | 'character';

type VaultMainSection = 'fashion' | 'emote' | 'posture' | 'weapons' | 'rig' | 'stage';
type FashionSubSlot = 'sets' | 'back' | 'head' | 'gear' | 'aura' | 'hair' | 'face' | 'custom';
type RarityTier = 'all' | 'mythic' | 'legendary' | 'epic' | 'classic';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  activeTab: DockTab;
  onTabChange: (tab: DockTab) => void;

  // Animation props
  animation: AnimationName;
  onAnimationChange: (anim: AnimationName) => void;
  isPlaying: boolean;
  onTogglePlaying: () => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  hairPhysics: boolean;
  onToggleHairPhysics: () => void;

  // Emotes & Beat Audio props
  emoteCategory: EmoteCategory;
  onEmoteCategoryChange: (cat: EmoteCategory) => void;
  beatEnabled: boolean;
  onToggleBeat: () => void;

  // Items / Weapons props
  equippedItem: EquippedItem;
  onEquipItem: (item: EquippedItem) => void;
  itemHand: ItemHand;
  onItemHandChange: (hand: ItemHand) => void;
  onTriggerItemAction: (action: 'batSwing' | 'gunShoot' | 'eat') => void;

  // Rig & Pose props
  selectedJoint: JointId;
  onSelectJoint: (joint: JointId) => void;
  customPose: RigPoseMap;
  onJointAngleChange: (joint: JointId, axis: keyof JointEulerDeg, value: number) => void;
  onResetJoint: (joint: JointId) => void;
  onResetAllPose: () => void;
  onMirrorPose: () => void;
  showBones: boolean;
  onToggleBones: () => void;

  // Outfits props
  outfits: OutfitRecord[];
  activeOutfitId: string;
  onSelectOutfit: (outfit: OutfitRecord) => void;
  activeShirtSrc: string | null;
  activePantsSrc: string | null;
  shirtPreviewUrl: string;
  pantsPreviewUrl: string;
  onUploadShirt: (dataUrl: string) => void;
  onUploadPants: (dataUrl: string) => void;
  onClearShirt: () => void;
  onClearPants: () => void;
  onSaveCustomOutfit: (name: string) => void;
  onDeleteCustomOutfit: (id: string) => void;

  // Wearable 3D Accessories layer props
  accessories: AccessoriesState;
  onUpdateAccessories: (patch: Partial<AccessoriesState>) => void;

  // Character appearance props
  skinColor: string;
  onSkinColorChange: (hex: string) => void;
  hairStyle: HairStyle;
  onHairStyleChange: (style: HairStyle) => void;
  hairColor: string;
  onHairColorChange: (hex: string) => void;
  faceExpression: FaceExpression;
  onFaceExpressionChange: (expr: FaceExpression) => void;
  headphones: boolean;
  onToggleHeadphones: () => void;
  studioTheme: StudioTheme;
  onStudioThemeChange: (theme: StudioTheme) => void;

  // Stage / Camera props
  cameraPreset?: CameraPreset;
  onSelectCameraPreset?: (preset: CameraPreset) => void;
  turntableSpin?: boolean;
  onToggleTurntable?: () => void;

  // Economy / Luck Royale ownership props
  ownedOutfits?: string[];
  ownedEmotes?: string[];
  isAdmin?: boolean;
  onOpenRoyale?: () => void;
}

const RARITY_STYLES: Record<
  Exclude<RarityTier, 'all'>,
  { bar: string; glow: string; label: string; badge: string }
> = {
  mythic: {
    bar: 'from-[#f59e0b] via-[#fde047] to-[#d97706]',
    glow: 'radial-gradient(circle at 50% 88%, rgba(245,158,11,0.34), rgba(14,17,24,0.92) 72%)',
    label: 'Mythic',
    badge: 'text-amber-300',
  },
  legendary: {
    bar: 'from-[#ef4444] via-[#fb7185] to-[#b91c1c]',
    glow: 'radial-gradient(circle at 50% 88%, rgba(239,68,68,0.3), rgba(14,17,24,0.92) 72%)',
    label: 'Legendary',
    badge: 'text-rose-300',
  },
  epic: {
    bar: 'from-[#8b5cf6] via-[#38bdf8] to-[#6366f1]',
    glow: 'radial-gradient(circle at 50% 88%, rgba(56,189,248,0.28), rgba(14,17,24,0.92) 72%)',
    label: 'Epic',
    badge: 'text-sky-300',
  },
  classic: {
    bar: 'from-[#64748b] via-[#94a3b8] to-[#475569]',
    glow: 'radial-gradient(circle at 50% 88%, rgba(148,163,184,0.2), rgba(14,17,24,0.94) 72%)',
    label: 'Classic',
    badge: 'text-slate-300',
  },
};

function getOutfitRarity(outfit: OutfitRecord): Exclude<RarityTier, 'all'> {
  if (
    outfit.id === 'crimson-arcane-overlord' ||
    outfit.id === 'snowy-bow-street' ||
    outfit.id === 'kitty-bow-y2k' ||
    outfit.id === 'sky-star-aesthetic' ||
    outfit.id === 'obsidian-wolf-slayer' ||
    outfit.id === 'phantom-wraith-striker' ||
    outfit.id === 'cobalt-crystal-reaper'
  ) {
    return 'mythic';
  }
  if (
    outfit.id === 'money-heist-robber' ||
    outfit.id === 'akatsuki-rogue' ||
    outfit.id === 'hogwarts-wizard' ||
    outfit.id === 'squid-game-pink-guard' ||
    outfit.id === 'dark-blue-flame' ||
    outfit.id === 'ce914c-crimson'
  ) {
    return 'legendary';
  }
  if (outfit.category === 'Custom') return 'epic';
  return 'classic';
}

const WING_OPTIONS: Array<{ id: WingStyle; label: string; rarity: Exclude<RarityTier, 'all'>; tint: string }> = [
  { id: 'none', label: 'None', rarity: 'classic', tint: '#475569' },
  { id: 'crimsonArcaneSword', label: 'Crimson Greatsword', rarity: 'mythic', tint: '#ef4444' },
  { id: 'giantSyringe', label: 'Giant Blue Syringe', rarity: 'mythic', tint: '#0ea5e9' },
  { id: 'obsidianGreatsword', label: 'Rune Greatsword', rarity: 'mythic', tint: '#60a5fa' },
  { id: 'phantomSpirit', label: 'Phantom Spirit', rarity: 'mythic', tint: '#f8fafc' },
  { id: 'cobaltQuad', label: 'Cobalt Quad Wings', rarity: 'mythic', tint: '#2563eb' },
  { id: 'twinKatanas', label: 'Twin Katanas', rarity: 'legendary', tint: '#38bdf8' },
  { id: 'angel', label: 'White Angel', rarity: 'legendary', tint: '#fef08a' },
  { id: 'devil', label: 'Abyss Devil', rarity: 'legendary', tint: '#ef4444' },
  { id: 'crystal', label: 'Frost Crystal', rarity: 'epic', tint: '#7dd3fc' },
  { id: 'cosmic', label: 'Cosmic Halo', rarity: 'epic', tint: '#c084fc' },
  { id: 'forest', label: 'Glow Leaves', rarity: 'epic', tint: '#4ade80' },
];

const HEADPIECE_OPTIONS: Array<{ id: HeadpieceStyle; label: string; rarity: Exclude<RarityTier, 'all'>; tint: string }> = [
  { id: 'none', label: 'None', rarity: 'classic', tint: '#475569' },
  { id: 'santaHat', label: 'Santa Knit Hat', rarity: 'legendary', tint: '#dc2626' },
  { id: 'crimsonArcaneCrown', label: 'Crimson Hood + Crown', rarity: 'mythic', tint: '#ef4444' },
  { id: 'daliMaskHood', label: 'Dalí Mask + Red Hood', rarity: 'legendary', tint: '#dc2626' },
  { id: 'akatsukiStrawHat', label: 'Akatsuki Straw Hat', rarity: 'legendary', tint: '#d6b475' },
  { id: 'wizardGlasses', label: 'Wizard Round Glasses', rarity: 'epic', tint: '#cbd5e1' },
  { id: 'squidGuardSquare', label: 'Guard: Square (Manager)', rarity: 'legendary', tint: '#e11d74' },
  { id: 'squidGuardTriangle', label: 'Guard: Triangle (Soldier)', rarity: 'legendary', tint: '#e11d74' },
  { id: 'squidGuardCircle', label: 'Guard: Circle (Worker)', rarity: 'legendary', tint: '#e11d74' },
  { id: 'doctorAngerVein', label: 'Doctor Mirror + 💢', rarity: 'mythic', tint: '#ef4444' },
  { id: 'backwardsCap', label: 'Backwards Cap', rarity: 'mythic', tint: '#94a3b8' },
  { id: 'catBowHeadphones', label: 'Cat Bow Phones', rarity: 'mythic', tint: '#f8fafc' },
  { id: 'skyStarHeadphones', label: 'Sky Star Phones', rarity: 'mythic', tint: '#93c5fd' },
  { id: 'wolfEars', label: 'White Wolf Ears', rarity: 'mythic', tint: '#f1f5f9' },
  { id: 'blueFlameHorns', label: 'Blue Flame Horns', rarity: 'mythic', tint: '#38bdf8' },
  { id: 'divineCrown', label: 'Golden Crown', rarity: 'legendary', tint: '#facc15' },
  { id: 'abyssCrown', label: 'Abyss Horns', rarity: 'legendary', tint: '#ef4444' },
  { id: 'galaxyHalo', label: 'Galaxy Halo', rarity: 'epic', tint: '#a855f7' },
  { id: 'iceCrown', label: 'Ice Crown', rarity: 'epic', tint: '#7dd3fc' },
  { id: 'forestAntlers', label: 'Forest Antlers', rarity: 'epic', tint: '#4ade80' },
];

const SHOULDER_OPTIONS: Array<{ id: ShoulderStyle; label: string; rarity: Exclude<RarityTier, 'all'>; tint: string }> = [
  { id: 'none', label: 'None', rarity: 'classic', tint: '#475569' },
  { id: 'crimsonArcanePauldrons', label: 'Crimson Pauldrons', rarity: 'mythic', tint: '#ef4444' },
  { id: 'akatsukiCollar', label: 'Akatsuki High Collar', rarity: 'legendary', tint: '#dc2626' },
  { id: 'gryffindorScarf', label: 'Gryffindor Scarf + Bag', rarity: 'legendary', tint: '#eab308' },
  { id: 'doctorStethoscope', label: 'Doctor Stethoscope', rarity: 'mythic', tint: '#38bdf8' },
  { id: 'kittyPurse', label: 'Heart Purse + Chain', rarity: 'mythic', tint: '#f8fafc' },
  { id: 'skyStarPurse', label: 'Sky Star Bag', rarity: 'mythic', tint: '#93c5fd' },
  { id: 'wolfMantle', label: 'Plaid Scarf + Fur', rarity: 'mythic', tint: '#94a3b8' },
  { id: 'cobaltReaper', label: 'Skull Chain + Plush', rarity: 'mythic', tint: '#3b82f6' },
  { id: 'blueFlame', label: 'Blue Flame Plumes', rarity: 'legendary', tint: '#0ea5e9' },
  { id: 'divine', label: 'Divine Epaulets', rarity: 'legendary', tint: '#facc15' },
  { id: 'abyss', label: 'Abyss Pauldrons', rarity: 'legendary', tint: '#ef4444' },
  { id: 'frozen', label: 'Frozen Shards', rarity: 'epic', tint: '#7dd3fc' },
  { id: 'forest', label: 'Forest Vines', rarity: 'epic', tint: '#4ade80' },
];

const AURA_OPTIONS: Array<{ id: AuraStyle; label: string; rarity: Exclude<RarityTier, 'all'>; tint: string }> = [
  { id: 'none', label: 'None', rarity: 'classic', tint: '#475569' },
  { id: 'crimsonSoulWisps', label: 'Crimson Soul Wisps', rarity: 'mythic', tint: '#ef4444' },
  { id: 'phantomMist', label: 'Phantom Stardust', rarity: 'mythic', tint: '#f8fafc' },
  { id: 'cobaltCrystal', label: 'Cobalt Crystal Arm', rarity: 'mythic', tint: '#2563eb' },
  { id: 'blueFlameAura', label: 'Blue Flame Aura', rarity: 'legendary', tint: '#38bdf8' },
  { id: 'divineRings', label: 'Golden Rings', rarity: 'legendary', tint: '#facc15' },
  { id: 'abyssCrystals', label: 'Abyss Crystals', rarity: 'legendary', tint: '#ef4444' },
  { id: 'cosmicPlanets', label: 'Floating Planets', rarity: 'epic', tint: '#c084fc' },
  { id: 'snowflakes', label: 'Snowflakes', rarity: 'epic', tint: '#bae6fd' },
  { id: 'butterflies', label: 'Butterflies', rarity: 'epic', tint: '#4ade80' },
];

const CAPE_OPTIONS: Array<{ id: CapeStyle; label: string }> = [
  { id: 'none', label: 'Off' },
  { id: 'royal', label: 'Royal' },
  { id: 'hero', label: 'Hero' },
  { id: 'shadow', label: 'Shadow' },
];

const CAPE_SWATCHES = [
  { name: 'Crimson', hex: '#b91c1c' },
  { name: 'Cobalt', hex: '#1d4ed8' },
  { name: 'Obsidian', hex: '#18181b' },
  { name: 'Purple', hex: '#6d28d9' },
  { name: 'Emerald', hex: '#047857' },
  { name: 'Ivory', hex: '#e2e8f0' },
];

const HEADPHONE_OPTIONS: Array<{ id: HeadphoneStyle; label: string }> = [
  { id: 'none', label: 'Off' },
  { id: 'studio', label: 'Studio' },
  { id: 'cyber', label: 'Cyber' },
  { id: 'gold', label: 'Gold' },
];

const HAIR_STYLES: Array<{
  id: HairStyle;
  label: string;
  group: 'girls' | 'boys' | 'shared';
  rarity: Exclude<RarityTier, 'all'>;
}> = [
  { id: 'messyAnime', label: 'Messy Anime', group: 'boys', rarity: 'mythic' },
  { id: 'longWavy', label: 'Long Wavy', group: 'girls', rarity: 'legendary' },
  { id: 'highPonytail', label: 'High Ponytail', group: 'girls', rarity: 'legendary' },
  { id: 'twinTails', label: 'Twin Tails', group: 'girls', rarity: 'epic' },
  { id: 'sleekBob', label: 'Layered Bob', group: 'girls', rarity: 'epic' },
  { id: 'spaceBuns', label: 'Space Buns', group: 'girls', rarity: 'epic' },
  { id: 'sideBraid', label: 'Side Braid', group: 'girls', rarity: 'epic' },
  { id: 'spiky', label: 'Spiky', group: 'boys', rarity: 'epic' },
  { id: 'swept', label: 'Swept Fringe', group: 'boys', rarity: 'classic' },
  { id: 'long', label: 'Long Flow', group: 'shared', rarity: 'classic' },
  { id: 'fade', label: 'Fade Quiff', group: 'boys', rarity: 'classic' },
  { id: 'none', label: 'No Hair', group: 'shared', rarity: 'classic' },
];

const ALL_FACES: Array<{
  id: FaceExpression;
  label: string;
  gender: 'boy' | 'girl';
  rarity: Exclude<RarityTier, 'all'>;
  eyeColor: string;
}> = [
  { id: 'crimsonArcane', label: 'Crimson Arcane', gender: 'boy', rarity: 'mythic', eyeColor: '#ff2a3c' },
  { id: 'girlDoll', label: 'Cute Doll Eyes', gender: 'girl', rarity: 'mythic', eyeColor: '#475569' },
  { id: 'girlHappyLaugh', label: 'Happy Laugh', gender: 'girl', rarity: 'mythic', eyeColor: '#f47292' },
  { id: 'crimsonDrowsy', label: 'Crimson Drowsy', gender: 'boy', rarity: 'mythic', eyeColor: '#f43f5e' },
  { id: 'crimsonFierce', label: 'Crimson Fierce', gender: 'boy', rarity: 'mythic', eyeColor: '#ef4444' },
  { id: 'cobaltReaper', label: 'Cobalt Eyepatch', gender: 'boy', rarity: 'mythic', eyeColor: '#38bdf8' },
  { id: 'aesthetic', label: 'Aesthetic', gender: 'boy', rarity: 'legendary', eyeColor: '#94a3b8' },
  { id: 'girlBaddie', label: 'Glam Baddie', gender: 'girl', rarity: 'legendary', eyeColor: '#c084fc' },
  { id: 'girlSparkle', label: 'Starry Cute', gender: 'girl', rarity: 'legendary', eyeColor: '#818cf8' },
  { id: 'cool', label: 'Dark Shades', gender: 'boy', rarity: 'epic', eyeColor: '#38bdf8' },
  { id: 'girlShades', label: 'Cat Shades', gender: 'girl', rarity: 'epic', eyeColor: '#f472b6' },
  { id: 'girlSweet', label: 'Sweet Glam', gender: 'girl', rarity: 'epic', eyeColor: '#f59e0b' },
  { id: 'girlWink', label: 'Cute Wink', gender: 'girl', rarity: 'epic', eyeColor: '#fb7185' },
  { id: 'determined', label: 'Focused', gender: 'boy', rarity: 'classic', eyeColor: '#cbd5e1' },
  { id: 'smirk', label: 'Smirk', gender: 'boy', rarity: 'classic', eyeColor: '#cbd5e1' },
  { id: 'classic', label: 'Classic', gender: 'boy', rarity: 'classic', eyeColor: '#cbd5e1' },
];

const SKIN_SWATCHES = [
  { name: 'Porcelain', hex: '#f5e8de' },
  { name: 'Fair Peach', hex: '#f6dcc8' },
  { name: 'Ivory', hex: '#ece9e6' },
  { name: 'Warm Sand', hex: '#f2c9a0' },
  { name: 'Classic Gold', hex: '#f5cd30' },
  { name: 'Golden Tan', hex: '#d89b6a' },
  { name: 'Chestnut', hex: '#9e6240' },
  { name: 'Espresso', hex: '#5c3824' },
];

const HAIR_SWATCHES = [
  { name: 'Snow White', hex: '#f8fafc' },
  { name: 'Silver Ash', hex: '#cbd5e1' },
  { name: 'Jet Black', hex: '#14171f' },
  { name: 'Cobalt Blue', hex: '#2563eb' },
  { name: 'Crimson', hex: '#dc2626' },
  { name: 'Rose Pink', hex: '#e07a9a' },
  { name: 'Lavender', hex: '#9c85c4' },
  { name: 'Honey Blonde', hex: '#e5bc73' },
  { name: 'Chestnut', hex: '#6e3f22' },
];

const POSTURE_ITEMS: Array<{
  id: AnimationName;
  label: string;
  group: 'move' | 'action';
  rarity: Exclude<RarityTier, 'all'>;
}> = [
  { id: 'idle', label: 'Idle Stance', group: 'move', rarity: 'classic' },
  { id: 'walk', label: 'Walk Cycle', group: 'move', rarity: 'classic' },
  { id: 'run', label: 'Combat Sprint', group: 'move', rarity: 'epic' },
  { id: 'jump', label: 'Power Jump', group: 'move', rarity: 'epic' },
  { id: 'fly', label: 'Sky Hover', group: 'action', rarity: 'mythic' },
  { id: 'gunShoot', label: 'Tactical Fire', group: 'action', rarity: 'legendary' },
  { id: 'batSwing', label: 'Melee Slash', group: 'action', rarity: 'legendary' },
  { id: 'dance', label: 'Freestyle', group: 'action', rarity: 'epic' },
  { id: 'wave', label: 'Wave Hello', group: 'move', rarity: 'classic' },
  { id: 'eat', label: 'Eat Burger', group: 'action', rarity: 'epic' },
  { id: 'bikeRide', label: 'Bike Ride', group: 'action', rarity: 'legendary' },
  { id: 'campfireSit', label: 'Campfire Sit', group: 'action', rarity: 'legendary' },
  { id: 'tpose', label: 'T-Pose', group: 'move', rarity: 'classic' },
  { id: 'apose', label: 'A-Pose', group: 'move', rarity: 'classic' },
  { id: 'custom', label: 'Manual Rig', group: 'move', rarity: 'classic' },
];

const EQUIP_ITEMS: Array<{
  id: EquippedItem;
  label: string;
  detail: string;
  group: 'surge' | 'classic';
  rarity: Exclude<RarityTier, 'all'>;
  tint: string;
}> = [
  { id: 'none', label: 'Unarmed', detail: 'Empty Hand', group: 'classic', rarity: 'classic', tint: '#64748b' },
  { id: 'magicWand', label: 'Hogwarts Wand', detail: 'Lumos Magic Tip', group: 'classic', rarity: 'legendary', tint: '#facc15' },
  { id: 'giantSyringe', label: 'Giant Blue Syringe', detail: 'Doctor Chase Prop', group: 'surge', rarity: 'mythic', tint: '#0ea5e9' },
  { id: 'surgeGun', label: 'MED-50 Surge AR', detail: 'Syringe Assault', group: 'surge', rarity: 'mythic', tint: '#38bdf8' },
  { id: 'surgeBlaster', label: 'AMP-10 Sniper', detail: '1-Shot Syringe', group: 'surge', rarity: 'mythic', tint: '#f43f5e' },
  { id: 'scissors', label: 'Surge Scissors', detail: '1-Shot Melee', group: 'surge', rarity: 'legendary', tint: '#a855f7' },
  { id: 'rifle', label: 'Tactical Rifle', detail: 'Carbine Optic', group: 'classic', rarity: 'epic', tint: '#94a3b8' },
  { id: 'pistol', label: 'Tactical Pistol', detail: 'Sidearm', group: 'classic', rarity: 'epic', tint: '#94a3b8' },
  { id: 'bat', label: 'Hardwood Bat', detail: 'Heavy Swing', group: 'classic', rarity: 'classic', tint: '#f59e0b' },
  { id: 'burger', label: 'Gourmet Burger', detail: 'Snack Prop', group: 'classic', rarity: 'classic', tint: '#fb923c' },
];

const CHAIN_SECTIONS: Array<{ id: RigChainGroup; shortLabel: string; label: string }> = [
  { id: 'head', shortLabel: 'Head', label: 'Neck → Head → Hair' },
  { id: 'rightArm', shortLabel: 'R.Arm', label: 'Right Shoulder → Elbow → Wrist' },
  { id: 'leftArm', shortLabel: 'L.Arm', label: 'Left Shoulder → Elbow → Wrist' },
  { id: 'rightLeg', shortLabel: 'R.Leg', label: 'Right Hip → Knee → Ankle → Toe' },
  { id: 'leftLeg', shortLabel: 'L.Leg', label: 'Left Hip → Knee → Ankle → Toe' },
  { id: 'core', shortLabel: 'Core', label: 'Pelvis → Waist' },
];

const CAMERA_PRESET_ITEMS: Array<{ id: CameraPreset; label: string; detail: string }> = [
  { id: 'threeQuarter', label: '3/4 Hero', detail: 'Default Vault' },
  { id: 'front', label: 'Front Full', detail: 'Direct View' },
  { id: 'back', label: 'Back Gear', detail: 'Wings & Swords' },
  { id: 'side', label: 'Side Profile', detail: 'Silhouette' },
  { id: 'headClose', label: 'Head Close', detail: 'Face & Hair' },
  { id: 'legsClose', label: 'Legs & Shoes', detail: 'Lower Fit' },
];

const STAGE_THEMES: Array<{ id: StudioTheme; label: string; swatch: string }> = [
  { id: 'obsidian', label: 'Vault Obsidian', swatch: '#0f131b' },
  { id: 'warmSlate', label: 'Warm Studio', swatch: '#292524' },
  { id: 'lightStudio', label: 'Daylight Cyclorama', swatch: '#e6e9ef' },
];

function mapDockTabToSection(tab: DockTab): VaultMainSection {
  if (tab === 'emotes') return 'emote';
  if (tab === 'animations') return 'posture';
  if (tab === 'items') return 'weapons';
  if (tab === 'rig') return 'rig';
  return 'fashion';
}

function mapSectionToDockTab(section: VaultMainSection): DockTab {
  if (section === 'emote') return 'emotes';
  if (section === 'posture') return 'animations';
  if (section === 'weapons') return 'items';
  if (section === 'rig') return 'rig';
  return 'outfits';
}

/** Stylized high-contrast miniature graphic for each Outfit Vault card */
function OutfitCardArt({ outfit }: { outfit: OutfitRecord }) {
  const p = outfit.swatchPrimary;
  const s = outfit.swatchSecondary;
  const isSnowyGirl = outfit.id === 'snowy-bow-street';
  const isKittyGirl = outfit.id === 'kitty-bow-y2k';
  const isSkyGirl = outfit.id === 'sky-star-aesthetic';
  const isGirl = isSnowyGirl || isKittyGirl || isSkyGirl;
  const isWolf = outfit.id === 'obsidian-wolf-slayer';
  const isPhantom = outfit.id === 'phantom-wraith-striker';
  const isCobalt = outfit.id === 'cobalt-crystal-reaper';
  const isFlame = outfit.id === 'dark-blue-flame';

  return (
    <svg viewBox="0 0 96 96" className="w-16 h-16 drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]" aria-hidden="true">
      {/* Subtle aura / back weapon / long girl hair silhouette */}
      {isGirl && (
        <path
          d="M32 24 Q24 44 26 64 L36 62 L60 62 L70 64 Q72 44 64 24 Z"
          fill={outfit.presetLook?.hairColor ?? '#2e1e19'}
        />
      )}
      {isWolf && (
        <g>
          <path d="M76 12 L22 82 L14 76 L68 8 Z" fill="#181a20" stroke="#94a3b8" strokeWidth="1.8" />
          <circle cx="24" cy="70" r="3.5" fill="#60a5fa" />
          <path d="M35 20 L38 8 L45 19 Z M61 20 L58 8 L51 19 Z" fill="#f8fafc" stroke="#181a20" strokeWidth="1.6" />
        </g>
      )}
      {isPhantom && (
        <g opacity="0.9">
          <path
            d="M48 6 C64 8 76 18 78 34 C84 42 88 54 80 62 C74 52 68 48 62 46 L34 46 C28 48 22 52 16 62 C8 54 12 42 18 34 C20 18 32 8 48 6 Z"
            fill="#e2e8f0"
            opacity="0.32"
          />
          <polygon points="39,20 45,24 38,26" fill="#ffffff" />
          <polygon points="57,20 51,24 58,26" fill="#ffffff" />
          <path d="M39 30 L43 33 L46 30 L48 34 L50 30 L53 33 L57 30" stroke="#ffffff" strokeWidth="1.8" fill="none" />
        </g>
      )}
      {isCobalt && (
        <g>
          <path d="M24 38 L6 24 L10 46 L24 50 Z M72 38 L90 24 L86 46 L72 50 Z" fill="#2563eb" opacity="0.88" />
          <path d="M24 52 L10 56 L14 68 L24 62 Z M72 52 L86 56 L82 68 L72 62 Z" fill="#1d4ed8" opacity="0.85" />
        </g>
      )}
      {isFlame && (
        <g>
          <path d="M58 14 L76 30 M64 10 L82 26" stroke="#38bdf8" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M36 22 Q32 10 38 7 Q41 14 43 20 Z M60 22 Q64 10 58 7 Q55 14 53 20 Z" fill="#38bdf8" />
        </g>
      )}

      {/* Stylized R15 Avatar Silhouette */}
      <rect x="38" y="21" width="20" height="19" rx="4" fill={outfit.presetLook?.skinColor ?? '#f3e5d8'} />
      <path d="M36 26 Q48 14 60 26 L58 20 Q48 14 38 20 Z" fill={outfit.presetLook?.hairColor ?? '#1e293b'} />

      {/* Cozy Santa Hat accent for Christmas Santa Knit */}
      {outfit.id === 'christmas-santa-knit' && (
        <g>
          <path d="M35 23 Q48 4 64 20 L68 27 L58 21 Z" fill="#b91c1c" />
          <rect x="35" y="19" width="26" height="5" rx="2.5" fill="#f8fafc" />
          <circle cx="67" cy="27" r="3.4" fill="#f8fafc" />
        </g>
      )}

      {/* Girl Headgear Accents */}
      {isSnowyGirl && (
        <g>
          <path d="M34 22 Q48 10 62 22 L68 24 L59 24 Z" fill="#333742" stroke="#18181f" strokeWidth="1.2" />
        </g>
      )}
      {isKittyGirl && (
        <g>
          <path d="M34 28 A14 14 0 0 1 62 28" fill="none" stroke="#ffffff" strokeWidth="3" />
          <polygon points="36,18 40,10 44,18" fill="#ffffff" />
          <polygon points="52,18 56,10 60,18" fill="#ffffff" />
          <circle cx="33" cy="29" r="4" fill="#ffffff" />
          <circle cx="63" cy="29" r="4" fill="#ffffff" />
        </g>
      )}
      {isSkyGirl && (
        <g>
          <circle cx="48" cy="12" r="5" fill="#3d241b" />
          <path d="M34 28 A14 14 0 0 1 62 28" fill="none" stroke="#ffffff" strokeWidth="2.8" />
          <circle cx="33" cy="29" r="4" fill="#93c5fd" stroke="#ffffff" strokeWidth="1.2" />
          <circle cx="63" cy="29" r="4" fill="#93c5fd" stroke="#ffffff" strokeWidth="1.2" />
        </g>
      )}

      {/* Torso */}
      <rect x="32" y="42" width="32" height="26" rx="3" fill={isSkyGirl ? '#ffffff' : p} stroke={s} strokeWidth="1.4" />
      {/* Left & Right Arms */}
      <rect
        x="21"
        y="43"
        width="9"
        height="24"
        rx="2.5"
        fill={isSnowyGirl ? (outfit.presetLook?.skinColor ?? '#f5decb') : isSkyGirl ? '#ffffff' : p}
        stroke={s}
        strokeWidth="1.2"
      />
      <rect
        x="66"
        y="43"
        width="9"
        height="24"
        rx="2.5"
        fill={isCobalt ? '#2563eb' : isSnowyGirl ? (outfit.presetLook?.skinColor ?? '#f5decb') : isSkyGirl ? '#ffffff' : p}
        stroke={s}
        strokeWidth="1.2"
      />
      {/* Center chest motif */}
      {isPhantom ? (
        <rect x="44" y="43" width="8" height="24" fill="#ffffff" stroke="#18181b" strokeWidth="1.2" />
      ) : isKittyGirl ? (
        <g>
          <rect x="40" y="43" width="16" height="20" fill="#ffffff" />
          <circle cx="48" cy="53" r="3.2" fill="#18181f" />
        </g>
      ) : isSkyGirl ? (
        <g>
          <rect x="40" y="44" width="16" height="19" fill="#93c5fd" />
          <circle cx="48" cy="53" r="3" fill="#ffffff" />
        </g>
      ) : isSnowyGirl ? (
        <g>
          <rect x="33" y="43" width="30" height="8" fill="#f8fafc" />
          <rect x="33" y="46" width="30" height="3" fill="#18181f" />
          <rect x="38" y="48" width="20" height="19" fill="#14151b" />
        </g>
      ) : (
        <rect x="41" y="50" width="14" height="5" rx="1.5" fill={s} opacity="0.9" />
      )}
      {/* Legs */}
      <rect
        x="33"
        y="70"
        width="13"
        height="19"
        rx="2"
        fill={isSnowyGirl ? '#f5f2ed' : isSkyGirl ? '#93b7dc' : isKittyGirl ? '#2b2f39' : p}
        stroke={s}
        strokeWidth="1"
      />
      <rect
        x="50"
        y="70"
        width="13"
        height="19"
        rx="2"
        fill={isSnowyGirl ? '#f5f2ed' : isSkyGirl ? '#93b7dc' : isKittyGirl ? '#2b2f39' : p}
        stroke={s}
        strokeWidth="1"
      />
      {isSnowyGirl && (
        <g fill="#14151b">
          <rect x="36" y="74" width="7" height="2.5" rx="1" />
          <rect x="53" y="74" width="7" height="2.5" rx="1" />
          <rect x="33" y="85" width="13" height="4" />
          <rect x="50" y="85" width="13" height="4" />
        </g>
      )}
    </svg>
  );
}

/** Rarity-styled Vault grid tile matching the battle-royale Vault aesthetic */
function VaultItemCard({
  title,
  subtitle,
  rarity,
  active,
  locked,
  onClick,
  onDelete,
  children,
}: {
  title: string;
  subtitle?: string;
  rarity: Exclude<RarityTier, 'all'>;
  active: boolean;
  locked?: boolean;
  onClick: () => void;
  onDelete?: () => void;
  children: React.ReactNode;
}) {
  const rs = RARITY_STYLES[rarity];
  return (
    <div className="relative group">
      <button
        type="button"
        onClick={onClick}
        style={{ background: rs.glow }}
        className={`relative w-full aspect-[4/4.65] rounded-[4px] overflow-hidden flex flex-col items-center justify-between pt-2 pb-0 border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          active
            ? 'border-[#f5b700] shadow-[0_0_16px_rgba(245,183,0,0.42)] ring-1 ring-[#f5b700]/70'
            : 'border-white/12 hover:border-amber-300/60 hover:-translate-y-0.5'
        } ${locked ? 'opacity-80' : ''}`}
      >
        {/* Top-left subtle rarity corner tick */}
        <span
          className={`absolute top-1 left-1.5 text-[9px] font-semibold tracking-wide uppercase opacity-80 ${rs.badge}`}
        >
          {rarity === 'mythic' ? '★' : rarity === 'legendary' ? '◆' : ''}
        </span>

        {/* Active Equipped Checkmark or Locked Royale Icon */}
        {active ? (
          <span className="absolute top-1 right-1 w-4 h-4 rounded-[2px] bg-[#f5b700] text-[#090b10] flex items-center justify-center shadow">
            <Check className="w-3 h-3 stroke-[3]" />
          </span>
        ) : locked ? (
          <span
            title="Win in Luck Royale"
            className="absolute top-1 right-1 w-4 h-4 rounded-[2px] bg-black/80 border border-amber-400/50 text-amber-300 flex items-center justify-center shadow"
          >
            <Lock className="w-2.5 h-2.5" />
          </span>
        ) : null}

        {/* Card visual center */}
        <div className="flex-1 w-full flex items-center justify-center px-1.5">{children}</div>

        {/* Bottom label scrim + glowing rarity stripe */}
        <div className="w-full bg-gradient-to-t from-black/95 via-black/78 to-transparent pt-2.5 px-1.5 pb-1.5 text-center">
          <div className="text-[11px] font-semibold text-slate-100 leading-tight truncate">{title}</div>
          {subtitle && (
            <div className="text-[9.5px] text-slate-400 leading-tight truncate mt-0.5">{subtitle}</div>
          )}
        </div>
        <div className={`w-full h-[3px] bg-gradient-to-r ${rs.bar}`} />
      </button>

      {onDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Delete custom outfit"
          className="absolute top-1 right-1 z-10 w-5 h-5 rounded bg-black/75 border border-rose-500/40 text-rose-400 hover:bg-rose-500 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

export function ControlDock(props: ControlDockProps) {
  const [mainSection, setMainSection] = useState<VaultMainSection>(() => mapDockTabToSection(props.activeTab));
  const [fashionSlot, setFashionSlot] = useState<FashionSubSlot>('sets');
  const [postureFilter, setPostureFilter] = useState<'all' | 'move' | 'action'>('all');
  const [weaponFilter, setWeaponFilter] = useState<'all' | 'surge' | 'classic'>('all');
  const [rigChain, setRigChain] = useState<RigChainGroup>('head');
  const [stageSub, setStageSub] = useState<'camera' | 'theme'>('camera');
  const [rarityFilter, setRarityFilter] = useState<RarityTier>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [customName, setCustomName] = useState('');

  const shirtInputRef = useRef<HTMLInputElement | null>(null);
  const pantsInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const mapped = mapDockTabToSection(props.activeTab);
    if (mapped !== mainSection) {
      setMainSection(mapped);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.activeTab]);

  const handleSelectMainSection = (next: VaultMainSection) => {
    setMainSection(next);
    setSearchQuery('');
    setRarityFilter('all');
    props.onTabChange(mapSectionToDockTab(next));
  };

  const handleFileUpload = (file: File | undefined, cb: (dataUrl: string) => void) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const triggerDownload = async (src: string | null, filename: string) => {
    const url = await getTemplateDownloadUrl(src);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const query = searchQuery.trim().toLowerCase();
  const matchesFilter = (label: string, rarity: Exclude<RarityTier, 'all'>) => {
    if (rarityFilter !== 'all' && rarity !== rarityFilter) return false;
    if (query && !label.toLowerCase().includes(query)) return false;
    return true;
  };

  // Non-admins only see their Default outfit + Admin-gifted outfits they claimed in Mail
  const visibleOutfits = useMemo(() => {
    if (props.isAdmin) return props.outfits;
    return props.outfits.filter(
      (o) =>
        o.id === 'squid-game-green' ||
        Boolean(props.ownedOutfits?.includes(o.id)),
    );
  }, [props.isAdmin, props.outfits, props.ownedOutfits]);

  const visibleEmotes = useMemo(() => {
    if (props.isAdmin) return EMOTE_CATALOG;
    if (!props.ownedEmotes) return [];
    return EMOTE_CATALOG.filter((e) => props.ownedEmotes?.includes(e.id));
  }, [props.isAdmin, props.ownedEmotes]);

  const filteredOutfits = useMemo(
    () => visibleOutfits.filter((o) => matchesFilter(o.name, getOutfitRarity(o))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleOutfits, rarityFilter, query],
  );

  const filteredEmotes = useMemo(() => {
    const base =
      props.emoteCategory === 'all'
        ? visibleEmotes
        : visibleEmotes.filter((e) => e.category === props.emoteCategory);
    return base.filter((e) => {
      const r: Exclude<RarityTier, 'all'> =
        e.rarity ??
        (e.category === 'viral'
          ? 'mythic'
          : e.category === 'victory'
            ? 'legendary'
            : e.category === 'roblox'
              ? 'epic'
              : 'classic');
      return matchesFilter(e.label, r);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleEmotes, props.emoteCategory, rarityFilter, query]);

  // Keep non-admins on valid sections & fashion sub-slots
  useEffect(() => {
    if (props.isAdmin) return;
    if (mainSection !== 'fashion' && mainSection !== 'emote') {
      setMainSection('fashion');
    }
    if (fashionSlot !== 'sets' && fashionSlot !== 'hair' && fashionSlot !== 'face') {
      setFashionSlot('sets');
    }
  }, [props.isAdmin, mainSection, fashionSlot]);

  const activeOutfit = props.outfits.find((o) => o.id === props.activeOutfitId) ?? props.outfits[0];
  const activeJointMeta = JOINT_META_MAP[props.selectedJoint];
  const activeJointPose = props.customPose[props.selectedJoint];
  const activeBeat = getAnimationBeatProfile(props.animation);

  // Collapsed floating open-Vault button (left edge)
  if (props.collapsed) {
    return (
      <div className="fixed left-4 top-20 z-30">
        <button
          type="button"
          onClick={props.onToggleCollapsed}
          className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#f5b700] text-[#090b10] font-display font-bold text-xs tracking-wider uppercase shadow-[0_8px_28px_rgba(245,183,0,0.38)] hover:bg-[#fbbf24] transition-colors cursor-pointer"
        >
          <Shirt className="w-4 h-4" />
          <span>Open Vault</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const MAIN_CATEGORIES: Array<{ id: VaultMainSection; label: string }> = props.isAdmin
    ? [
        { id: 'fashion', label: 'FASHION' },
        { id: 'emote', label: 'EMOTE' },
        { id: 'posture', label: 'POSTURE' },
        { id: 'weapons', label: 'WEAPONS' },
        { id: 'rig', label: 'RIG POSE' },
        { id: 'stage', label: 'STAGE' },
      ]
    : [
        { id: 'fashion', label: 'FASHION' },
        { id: 'emote', label: 'EMOTES' },
      ];

  const FASHION_SUB_SLOTS: Array<{ id: FashionSubSlot; label: string; count: number; icon: React.ReactNode }> = props.isAdmin
    ? [
        { id: 'sets', label: 'Full Sets', count: visibleOutfits.length, icon: <Shirt className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'back', label: 'Back & Wings', count: WING_OPTIONS.length - 1, icon: <Swords className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'head', label: 'Headgear', count: HEADPIECE_OPTIONS.length - 1, icon: <Crown className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'gear', label: 'Shoulders & Cape', count: SHOULDER_OPTIONS.length - 1, icon: <Shield className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'aura', label: 'Aura FX', count: AURA_OPTIONS.length - 1, icon: <Flame className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'hair', label: 'Hair Styles', count: HAIR_STYLES.length, icon: <Wind className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'face', label: 'Faces & Skin', count: ALL_FACES.length, icon: <Smile className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'custom', label: 'Custom PNG', count: visibleOutfits.filter((o) => o.category === 'Custom').length, icon: <Upload className="w-4 h-4 sm:w-5 sm:h-5" /> },
      ]
    : [
        { id: 'sets', label: 'My Outfits', count: visibleOutfits.length, icon: <Shirt className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'hair', label: 'Hair Styles', count: HAIR_STYLES.length, icon: <Wind className="w-4 h-4 sm:w-5 sm:h-5" /> },
        { id: 'face', label: 'Faces & Skin', count: ALL_FACES.length, icon: <Smile className="w-4 h-4 sm:w-5 sm:h-5" /> },
      ];

  const EMOTE_SUB_SLOTS: Array<{ id: EmoteCategory; label: string; count: number }> = [
    { id: 'all', label: 'All', count: visibleEmotes.length },
    { id: 'viral', label: 'Viral', count: visibleEmotes.filter((e) => e.category === 'viral').length },
    { id: 'roblox', label: 'Classic', count: visibleEmotes.filter((e) => e.category === 'roblox').length },
    { id: 'victory', label: 'Victory', count: visibleEmotes.filter((e) => e.category === 'victory').length },
    { id: 'chill', label: 'Chill', count: visibleEmotes.filter((e) => e.category === 'chill').length },
  ];

  return (
    <aside
      aria-label="Character Vault Inventory"
      className="fixed top-[54px] bottom-2 left-2 z-20 w-[min(520px,49vw)] flex flex-col rounded-lg overflow-hidden bg-[#0a0c12]/92 backdrop-blur-md border border-white/12 shadow-[0_20px_56px_rgba(0,0,0,0.72)] text-slate-100 select-none"
    >
      {/* Top Vault Identity Strip */}
      <div className="flex items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#07090e] border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-[3px] border border-[#f5b700]/75 shrink-0 flex items-center justify-center overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${activeOutfit?.swatchPrimary ?? '#16181e'}, ${activeOutfit?.swatchSecondary ?? '#60a5fa'})`,
            }}
          >
            <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white drop-shadow" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-bold tracking-wide text-amber-300 truncate leading-tight">
              {activeOutfit?.name ?? 'Custom Loadout'}
            </div>
            <div className="text-[9.5px] sm:text-[10.5px] text-slate-400 tabular-nums truncate">
              {props.isAdmin
                ? `${visibleOutfits.length} Outfits · ${WING_OPTIONS.length + HEADPIECE_OPTIONS.length + SHOULDER_OPTIONS.length + AURA_OPTIONS.length - 4} Gear · ${visibleEmotes.length} Emotes`
                : `${visibleOutfits.length} Outfit${visibleOutfits.length === 1 ? '' : 's'} · ${visibleEmotes.length} Emote${visibleEmotes.length === 1 ? '' : 's'}`}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={props.onToggleCollapsed}
          title="Hide Vault to view full screen (H)"
          className="flex items-center gap-1 px-2 py-1 rounded-[3px] bg-white/[0.06] hover:bg-white/[0.14] text-slate-300 hover:text-white text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
        >
          <span>Hide</span>
          <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </button>
      </div>

      {/* Main 3-Column Vault Body (strictly constrained to Left Half so Right Half shows 3D Character clearly!) */}
      <div className="flex-1 min-h-0 flex">
        {/* COLUMN 1: Left Primary Category Rail */}
        <nav
          aria-label="Vault categories"
          className="w-[66px] sm:w-[92px] lg:w-[106px] shrink-0 bg-[#07090d]/95 border-r border-white/10 flex flex-col py-1 overflow-y-auto studio-scroll"
        >
          {MAIN_CATEGORIES.map((cat) => {
            const active = mainSection === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectMainSection(cat.id)}
                className={`relative w-full text-left px-2 sm:px-3 py-2.5 sm:py-3 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase transition-all cursor-pointer whitespace-nowrap truncate ${
                  active
                    ? 'bg-gradient-to-r from-[#f5b700] via-[#eab308] to-[#ca8a04] text-[#090b10] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]'
                    : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </nav>

        {/* COLUMN 2: Vertical Sub-Category Icon Strip with item counts */}
        <div className="w-[42px] sm:w-[54px] shrink-0 bg-[#0b0e15]/95 border-r border-white/10 flex flex-col gap-1 p-1 overflow-y-auto studio-scroll">
          {mainSection === 'fashion' &&
            FASHION_SUB_SLOTS.map((slot) => {
              const active = fashionSlot === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  title={slot.label}
                  onClick={() => {
                    setFashionSlot(slot.id);
                    setSearchQuery('');
                  }}
                  className={`relative w-full aspect-square rounded-[3px] flex flex-col items-center justify-center border transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'border-[#f5b700] bg-[#f5b700]/14 text-amber-300 shadow-[inset_0_0_10px_rgba(245,183,0,0.22)]'
                      : 'border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-100'
                  }`}
                >
                  {slot.icon}
                  <span className="absolute bottom-0.5 right-1 text-[9.5px] font-bold tabular-nums leading-none text-slate-200/90">
                    {slot.count}
                  </span>
                </button>
              );
            })}

          {mainSection === 'emote' &&
            EMOTE_SUB_SLOTS.map((slot) => {
              const active = props.emoteCategory === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => props.onEmoteCategoryChange(slot.id)}
                  className={`relative w-full aspect-square rounded-[3px] flex flex-col items-center justify-center gap-0.5 border text-[9.5px] font-bold uppercase tracking-tight transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'border-[#f5b700] bg-[#f5b700]/14 text-amber-300'
                      : 'border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-100'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>{slot.label}</span>
                  <span className="text-[9px] tabular-nums opacity-80">{slot.count}</span>
                </button>
              );
            })}

          {mainSection === 'posture' &&
            (
              [
                { id: 'all', label: 'All', count: POSTURE_ITEMS.length },
                { id: 'move', label: 'Move', count: POSTURE_ITEMS.filter((p) => p.group === 'move').length },
                { id: 'action', label: 'Act', count: POSTURE_ITEMS.filter((p) => p.group === 'action').length },
              ] as const
            ).map((slot) => {
              const active = postureFilter === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setPostureFilter(slot.id)}
                  className={`relative w-full aspect-square rounded-[3px] flex flex-col items-center justify-center gap-0.5 border text-[9.5px] font-bold uppercase transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'border-[#f5b700] bg-[#f5b700]/14 text-amber-300'
                      : 'border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-100'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>{slot.label}</span>
                  <span className="text-[9px] tabular-nums opacity-80">{slot.count}</span>
                </button>
              );
            })}

          {mainSection === 'weapons' &&
            (
              [
                { id: 'all', label: 'All', count: EQUIP_ITEMS.length },
                { id: 'surge', label: 'Surge', count: EQUIP_ITEMS.filter((w) => w.group === 'surge').length },
                { id: 'classic', label: 'Base', count: EQUIP_ITEMS.filter((w) => w.group === 'classic').length },
              ] as const
            ).map((slot) => {
              const active = weaponFilter === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setWeaponFilter(slot.id)}
                  className={`relative w-full aspect-square rounded-[3px] flex flex-col items-center justify-center gap-0.5 border text-[9.5px] font-bold uppercase transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'border-[#f5b700] bg-[#f5b700]/14 text-amber-300'
                      : 'border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-100'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{slot.label}</span>
                  <span className="text-[9px] tabular-nums opacity-80">{slot.count}</span>
                </button>
              );
            })}

          {mainSection === 'rig' &&
            CHAIN_SECTIONS.map((chain) => {
              const active = rigChain === chain.id;
              return (
                <button
                  key={chain.id}
                  type="button"
                  onClick={() => {
                    setRigChain(chain.id);
                    const first = JOINT_METADATA.find((j) => j.chain === chain.id);
                    if (first) props.onSelectJoint(first.id);
                  }}
                  className={`w-full aspect-square rounded-[3px] flex flex-col items-center justify-center gap-0.5 border text-[9.5px] font-bold uppercase transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'border-[#f5b700] bg-[#f5b700]/14 text-amber-300'
                      : 'border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-100'
                  }`}
                >
                  <Bone className="w-3.5 h-3.5" />
                  <span>{chain.shortLabel}</span>
                </button>
              );
            })}

          {mainSection === 'stage' &&
            (
              [
                { id: 'camera', label: 'Cam', icon: <Camera className="w-4 h-4" /> },
                { id: 'theme', label: 'Theme', icon: <Palette className="w-4 h-4" /> },
              ] as const
            ).map((slot) => {
              const active = stageSub === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setStageSub(slot.id)}
                  className={`w-full aspect-square rounded-[3px] flex flex-col items-center justify-center gap-0.5 border text-[9.5px] font-bold uppercase transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'border-[#f5b700] bg-[#f5b700]/14 text-amber-300'
                      : 'border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-100'
                  }`}
                >
                  {slot.icon}
                  <span>{slot.label}</span>
                </button>
              );
            })}
        </div>

        {/* COLUMN 3: Rarity Filter + Search Bar + 3-Column Visual Vault Grid */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#0d1018]/90">
          {/* Top Rarity Dropdown & Search Bar (hidden on Rig/Stage/Custom uploader) */}
          {mainSection !== 'rig' && mainSection !== 'stage' && !(mainSection === 'fashion' && fashionSlot === 'custom') && (
            <div className="flex items-center gap-1.5 p-2 bg-[#090c12] border-b border-white/10 shrink-0">
              <select
                aria-label="Filter by rarity"
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value as RarityTier)}
                className="h-8 px-2 rounded-[3px] bg-[#141925] border border-white/15 text-[11px] font-semibold uppercase tracking-wide text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer shrink-0"
              >
                <option value="all">All Rarity</option>
                <option value="mythic">Mythic ★</option>
                <option value="legendary">Legendary ◆</option>
                <option value="epic">Epic</option>
                <option value="classic">Classic</option>
              </select>

              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    mainSection === 'fashion'
                      ? 'Search outfit or gear...'
                      : mainSection === 'emote'
                        ? 'Search emote...'
                        : 'Search item...'
                  }
                  className="w-full h-8 pl-2.5 pr-7 rounded-[3px] bg-[#141925] border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}
              </div>
            </div>
          )}

          {/* Scrollable Content Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-2 sm:p-2.5 space-y-2.5">
            {/* ==================== FASHION -> FULL SETS ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'sets' && (
              <>
                {props.isAdmin && props.onOpenRoyale && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] bg-amber-500/10 border border-amber-400/30 text-[11px]">
                    <span className="text-amber-100 truncate">
                      Win locked Mythic & Girl outfits in Luck Royale
                    </span>
                    <button
                      type="button"
                      onClick={props.onOpenRoyale}
                      className="px-2 py-0.5 rounded-[2px] bg-[#f5b700] hover:bg-[#ffc71f] text-slate-950 font-bold text-[10px] uppercase tracking-wider cursor-pointer shrink-0"
                    >
                      Luck Royale
                    </button>
                  </div>
                )}
                {!props.isAdmin && (
                  <div className="px-2.5 py-1.5 rounded-[3px] bg-white/[0.04] border border-white/10 text-[10.5px] text-slate-300 leading-snug">
                    Showing your Default outfit & any gifts claimed from Mail. Tap an outfit to preview & wear it on the right.
                  </div>
                )}
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                  {filteredOutfits.map((outfit) => {
                    const isOwned =
                      props.isAdmin ||
                      outfit.id === 'squid-game-green' ||
                      outfit.category === 'Custom' ||
                      !props.ownedOutfits ||
                      props.ownedOutfits.includes(outfit.id);
                    const subtitle = !isOwned
                      ? 'Locked'
                      : !props.isAdmin
                        ? outfit.id === 'squid-game-green'
                          ? 'Default'
                          : 'Gifted'
                        : outfit.category === 'Custom'
                          ? 'Custom Saved'
                          : RARITY_STYLES[getOutfitRarity(outfit)].label;
                    return (
                      <VaultItemCard
                        key={outfit.id}
                        title={outfit.name}
                        subtitle={subtitle}
                        rarity={getOutfitRarity(outfit)}
                        active={props.activeOutfitId === outfit.id}
                        locked={!isOwned}
                        onClick={() => props.onSelectOutfit(outfit)}
                        onDelete={
                          props.isAdmin && outfit.category === 'Custom'
                            ? () => props.onDeleteCustomOutfit(outfit.id)
                            : undefined
                        }
                      >
                        <OutfitCardArt outfit={outfit} />
                      </VaultItemCard>
                    );
                  })}
                </div>
                {filteredOutfits.length === 0 && (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No outfits match "{searchQuery}"
                  </div>
                )}
              </>
            )}

            {/* ==================== FASHION -> BACK & WINGS ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'back' && (
              <div className="grid grid-cols-3 gap-2">
                {WING_OPTIONS.filter((w) => matchesFilter(w.label, w.rarity)).map((opt) => (
                  <VaultItemCard
                    key={opt.id}
                    title={opt.label}
                    rarity={opt.rarity}
                    active={props.accessories.wingStyle === opt.id}
                    onClick={() => props.onUpdateAccessories({ wingStyle: opt.id })}
                  >
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center border border-white/10"
                      style={{ background: `${opt.tint}22`, color: opt.tint }}
                    >
                      {opt.id === 'obsidianGreatsword' || opt.id === 'twinKatanas' ? (
                        <Swords className="w-6 h-6" />
                      ) : opt.id === 'phantomSpirit' ? (
                        <Flame className="w-6 h-6" />
                      ) : (
                        <Sparkles className="w-6 h-6" />
                      )}
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== FASHION -> HEADGEAR ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'head' && (
              <div className="grid grid-cols-3 gap-2">
                {HEADPIECE_OPTIONS.filter((h) => matchesFilter(h.label, h.rarity)).map((opt) => (
                  <VaultItemCard
                    key={opt.id}
                    title={opt.label}
                    rarity={opt.rarity}
                    active={props.accessories.headpieceStyle === opt.id}
                    onClick={() => props.onUpdateAccessories({ headpieceStyle: opt.id })}
                  >
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center border border-white/10"
                      style={{ background: `${opt.tint}22`, color: opt.tint }}
                    >
                      <Crown className="w-6 h-6" />
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== FASHION -> SHOULDERS & CAPES ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'gear' && (
              <div className="grid grid-cols-3 gap-2">
                {SHOULDER_OPTIONS.filter((s) => matchesFilter(s.label, s.rarity)).map((opt) => (
                  <VaultItemCard
                    key={opt.id}
                    title={opt.label}
                    rarity={opt.rarity}
                    active={props.accessories.shoulderStyle === opt.id}
                    onClick={() => props.onUpdateAccessories({ shoulderStyle: opt.id })}
                  >
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center border border-white/10"
                      style={{ background: `${opt.tint}22`, color: opt.tint }}
                    >
                      <Shield className="w-6 h-6" />
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== FASHION -> AURA FX ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'aura' && (
              <div className="grid grid-cols-3 gap-2">
                {AURA_OPTIONS.filter((a) => matchesFilter(a.label, a.rarity)).map((opt) => (
                  <VaultItemCard
                    key={opt.id}
                    title={opt.label}
                    rarity={opt.rarity}
                    active={props.accessories.auraStyle === opt.id}
                    onClick={() => props.onUpdateAccessories({ auraStyle: opt.id })}
                  >
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center border border-white/10"
                      style={{ background: `${opt.tint}22`, color: opt.tint }}
                    >
                      <Flame className="w-6 h-6" />
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== FASHION -> HAIR ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'hair' && (
              <div className="grid grid-cols-3 gap-2">
                {HAIR_STYLES.filter((h) => matchesFilter(h.label, h.rarity)).map((opt) => (
                  <VaultItemCard
                    key={opt.id}
                    title={opt.label}
                    subtitle={opt.group === 'girls' ? 'Girls' : opt.group === 'boys' ? 'Boys' : 'Unisex'}
                    rarity={opt.rarity}
                    active={props.hairStyle === opt.id}
                    onClick={() => props.onHairStyleChange(opt.id)}
                  >
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center border border-white/15"
                      style={{ background: props.hairColor, color: props.hairColor === '#f8fafc' ? '#0f172a' : '#f8fafc' }}
                    >
                      <Wind className="w-5 h-5" />
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== FASHION -> FACES & SKIN ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'face' && (
              <div className="grid grid-cols-3 gap-2">
                {ALL_FACES.filter((f) => matchesFilter(f.label, f.rarity)).map((opt) => (
                  <VaultItemCard
                    key={opt.id}
                    title={opt.label}
                    subtitle={opt.gender === 'girl' ? 'Girl' : 'Boy'}
                    rarity={opt.rarity}
                    active={props.faceExpression === opt.id}
                    onClick={() => props.onFaceExpressionChange(opt.id)}
                  >
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center gap-1.5 border border-black/25"
                      style={{ background: props.skinColor }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: opt.eyeColor }} />
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: opt.eyeColor }} />
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== FASHION -> CUSTOM PNG UPLOAD ==================== */}
            {mainSection === 'fashion' && fashionSlot === 'custom' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Shirt Uploader */}
                  <div className="p-2.5 rounded-[4px] bg-[#131823] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-200">R15 Shirt</span>
                      <button
                        type="button"
                        onClick={() => triggerDownload(props.activeShirtSrc, 'r15-shirt-template.png')}
                        className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>PNG</span>
                      </button>
                    </div>
                    <div className="aspect-[585/559] rounded bg-[#090c12] border border-white/10 overflow-hidden flex items-center justify-center">
                      {props.shirtPreviewUrl ? (
                        <img
                          src={props.shirtPreviewUrl}
                          alt="Active R15 Shirt Template"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Shirt className="w-7 h-7 text-slate-600" />
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => shirtInputRef.current?.click()}
                        className="flex-1 py-1.5 rounded-[3px] bg-[#f5b700] text-[#090b10] text-[11px] font-bold hover:bg-amber-400 cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Upload</span>
                      </button>
                      <button
                        type="button"
                        onClick={props.onClearShirt}
                        className="px-2 py-1.5 rounded-[3px] bg-white/[0.08] text-slate-300 hover:text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                    <input
                      ref={shirtInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], props.onUploadShirt)}
                    />
                  </div>

                  {/* Pants Uploader */}
                  <div className="p-2.5 rounded-[4px] bg-[#131823] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-200">R15 Pants</span>
                      <button
                        type="button"
                        onClick={() => triggerDownload(props.activePantsSrc, 'r15-pants-template.png')}
                        className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>PNG</span>
                      </button>
                    </div>
                    <div className="aspect-[585/559] rounded bg-[#090c12] border border-white/10 overflow-hidden flex items-center justify-center">
                      {props.pantsPreviewUrl ? (
                        <img
                          src={props.pantsPreviewUrl}
                          alt="Active R15 Pants Template"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Layers className="w-7 h-7 text-slate-600" />
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => pantsInputRef.current?.click()}
                        className="flex-1 py-1.5 rounded-[3px] bg-[#f5b700] text-[#090b10] text-[11px] font-bold hover:bg-amber-400 cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Upload</span>
                      </button>
                      <button
                        type="button"
                        onClick={props.onClearPants}
                        className="px-2 py-1.5 rounded-[3px] bg-white/[0.08] text-slate-300 hover:text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                    <input
                      ref={pantsInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], props.onUploadPants)}
                    />
                  </div>
                </div>

                {/* Save Custom Outfit Preset */}
                <div className="p-2.5 rounded-[4px] bg-[#131823] border border-white/10 space-y-2">
                  <div className="text-xs font-semibold text-slate-200">Save Current Outfit to Vault</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Custom outfit name..."
                      className="flex-1 h-8 px-2.5 rounded-[3px] bg-[#090c12] border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const name = customName.trim();
                        if (!name) return;
                        props.onSaveCustomOutfit(name);
                        setCustomName('');
                        setFashionSlot('sets');
                      }}
                      className="px-3 h-8 rounded-[3px] bg-[#f5b700] text-[#090b10] text-xs font-bold hover:bg-amber-400 flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== EMOTE SECTION ==================== */}
            {mainSection === 'emote' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                  {filteredEmotes.map((em) => {
                    const rarity: Exclude<RarityTier, 'all'> =
                      em.rarity ??
                      (em.category === 'viral'
                        ? 'mythic'
                        : em.category === 'victory'
                          ? 'legendary'
                          : em.category === 'roblox'
                            ? 'epic'
                            : 'classic');
                    return (
                      <VaultItemCard
                        key={em.id}
                        title={em.label}
                        subtitle={`${em.bpm} BPM`}
                        rarity={rarity}
                        active={props.animation === em.id}
                        onClick={() => props.onAnimationChange(em.id)}
                      >
                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-md bg-white/[0.06] border border-white/10 flex items-center justify-center text-amber-300">
                          <Music className="w-5 h-5" />
                        </div>
                      </VaultItemCard>
                    );
                  })}
                </div>
                {filteredEmotes.length === 0 && (
                  <div className="py-10 text-center text-xs text-slate-400">
                    {searchQuery
                      ? `No emotes match "${searchQuery}"`
                      : 'No emotes unlocked yet. Emotes gifted from Mail appear here!'}
                  </div>
                )}
              </>
            )}

            {/* ==================== POSTURE / ANIMATION SECTION ==================== */}
            {mainSection === 'posture' && (
              <div className="grid grid-cols-3 gap-2">
                {POSTURE_ITEMS.filter(
                  (p) => (postureFilter === 'all' || p.group === postureFilter) && matchesFilter(p.label, p.rarity),
                ).map((item) => (
                  <VaultItemCard
                    key={item.id}
                    title={item.label}
                    rarity={item.rarity}
                    active={props.animation === item.id}
                    onClick={() => props.onAnimationChange(item.id)}
                  >
                    <div className="w-11 h-11 rounded-md bg-white/[0.06] border border-white/10 flex items-center justify-center text-sky-300">
                      <Activity className="w-5 h-5" />
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== WEAPONS / ITEMS SECTION ==================== */}
            {mainSection === 'weapons' && (
              <div className="grid grid-cols-3 gap-2">
                {EQUIP_ITEMS.filter(
                  (w) => (weaponFilter === 'all' || w.group === weaponFilter) && matchesFilter(w.label, w.rarity),
                ).map((item) => (
                  <VaultItemCard
                    key={item.id}
                    title={item.label}
                    subtitle={item.detail}
                    rarity={item.rarity}
                    active={props.equippedItem === item.id}
                    onClick={() => props.onEquipItem(item.id)}
                  >
                    <div
                      className="w-11 h-11 rounded-md flex items-center justify-center border border-white/10"
                      style={{ background: `${item.tint}22`, color: item.tint }}
                    >
                      {item.id === 'scissors' ? (
                        <Scissors className="w-6 h-6" />
                      ) : item.id === 'surgeGun' || item.id === 'surgeBlaster' || item.id === 'rifle' || item.id === 'pistol' ? (
                        <Crosshair className="w-6 h-6" />
                      ) : (
                        <Swords className="w-6 h-6" />
                      )}
                    </div>
                  </VaultItemCard>
                ))}
              </div>
            )}

            {/* ==================== RIG & POSE SECTION ==================== */}
            {mainSection === 'rig' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {JOINT_METADATA.filter((j) => j.chain === rigChain).map((j) => {
                    const active = props.selectedJoint === j.id;
                    return (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => props.onSelectJoint(j.id)}
                        className={`px-2.5 py-1.5 rounded-[3px] text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#f5b700] text-[#090b10] border-[#f5b700]'
                            : 'bg-[#141925] text-slate-300 border-white/10 hover:text-white'
                        }`}
                      >
                        {j.label}
                      </button>
                    );
                  })}
                </div>

                {/* Live X / Y / Z Axis Sliders for Selected Joint */}
                <div className="p-3 rounded-[4px] bg-[#131823] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-amber-300">{activeJointMeta.label}</div>
                      {activeJointMeta.localTerm && (
                        <div className="text-[10.5px] text-slate-400">{activeJointMeta.localTerm}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => props.onResetJoint(props.selectedJoint)}
                      className="px-2 py-1 rounded-[3px] bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-semibold text-slate-200 cursor-pointer flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Zero</span>
                    </button>
                  </div>

                  {(['x', 'y', 'z'] as const).map((axis) => {
                    const [min, max] = activeJointMeta.limits[axis];
                    const val = activeJointPose[axis];
                    return (
                      <label key={axis} className="block space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-300">
                          <span className="uppercase font-semibold">{axis}-Axis</span>
                          <span className="font-mono tabular-nums text-amber-300">{val}°</span>
                        </div>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          step={1}
                          value={val}
                          onChange={(e) => props.onJointAngleChange(props.selectedJoint, axis, Number(e.target.value))}
                          className="w-full accent-[#f5b700] cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={props.onMirrorPose}
                    className="py-2 rounded-[3px] bg-[#141925] border border-white/12 hover:border-amber-400/60 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5 text-amber-300" />
                    <span>Mirror</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onToggleBones}
                    className={`py-2 rounded-[3px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      props.showBones
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-[#141925] border-white/12 text-slate-200 hover:border-sky-400/60'
                    }`}
                  >
                    <Bone className="w-3.5 h-3.5" />
                    <span>Bones</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onResetAllPose}
                    className="py-2 rounded-[3px] bg-[#141925] border border-white/12 hover:border-rose-400/60 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-rose-400" />
                    <span>Reset All</span>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== STAGE / CAMERA & THEMES SECTION ==================== */}
            {mainSection === 'stage' && stageSub === 'camera' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {CAMERA_PRESET_ITEMS.map((cam) => {
                    const active = props.cameraPreset === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => props.onSelectCameraPreset?.(cam.id)}
                        className={`p-3 rounded-[4px] border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#f5b700]/16 border-[#f5b700] text-amber-200'
                            : 'bg-[#141925] border-white/10 text-slate-200 hover:border-white/30'
                        }`}
                      >
                        <div className="text-xs font-bold">{cam.label}</div>
                        <div className="text-[10.5px] text-slate-400 mt-0.5">{cam.detail}</div>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={props.onToggleTurntable}
                  className={`w-full py-2.5 rounded-[4px] border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                    props.turntableSpin
                      ? 'bg-[#f5b700] text-[#090b10] border-[#f5b700]'
                      : 'bg-[#141925] border-white/12 text-slate-200 hover:border-amber-400/60'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                  <span>{props.turntableSpin ? 'Turntable Spin: ON' : 'Enable 360° Turntable Spin'}</span>
                </button>
              </div>
            )}

            {mainSection === 'stage' && stageSub === 'theme' && (
              <div className="space-y-2">
                {STAGE_THEMES.map((th) => {
                  const active = props.studioTheme === th.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => props.onStudioThemeChange(th.id)}
                      className={`w-full p-3 rounded-[4px] border flex items-center justify-between transition-all cursor-pointer ${
                        active
                          ? 'bg-[#f5b700]/15 border-[#f5b700] text-amber-200'
                          : 'bg-[#141925] border-white/10 text-slate-200 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-6 h-6 rounded-[3px] border border-white/25"
                          style={{ background: th.swatch }}
                        />
                        <span className="text-xs font-bold">{th.label}</span>
                      </div>
                      {active && <Check className="w-4 h-4 text-[#f5b700]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Contextual Bottom Quick Bar (Scale, Colors, Headphones, Capes, Playback, or Weapon Test) */}
          {mainSection === 'fashion' && fashionSlot === 'back' && props.accessories.wingStyle !== 'none' && (
            <div className="px-3 py-2 bg-[#090c12] border-t border-white/10 flex items-center gap-3 shrink-0">
              <span className="text-[11px] font-semibold text-slate-300 whitespace-nowrap">Back Scale</span>
              <input
                type="range"
                min={0.65}
                max={1.55}
                step={0.02}
                value={props.accessories.wingScale}
                onChange={(e) => props.onUpdateAccessories({ wingScale: Number(e.target.value) })}
                className="flex-1 accent-[#f5b700] cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-amber-300 w-9 text-right">
                {props.accessories.wingScale.toFixed(2)}x
              </span>
            </div>
          )}

          {mainSection === 'fashion' && fashionSlot === 'head' && (
            <div className="px-3 py-2 bg-[#090c12] border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5 shrink-0">
                <Headphones className="w-3.5 h-3.5 text-amber-300" />
                <span>Headphones</span>
              </span>
              <div className="flex items-center gap-1">
                {HEADPHONE_OPTIONS.map((hp) => (
                  <button
                    key={hp.id}
                    type="button"
                    onClick={() => props.onUpdateAccessories({ headphoneStyle: hp.id })}
                    className={`px-2 py-1 rounded-[3px] text-[10.5px] font-semibold cursor-pointer ${
                      props.accessories.headphoneStyle === hp.id
                        ? 'bg-[#f5b700] text-[#090b10]'
                        : 'bg-white/[0.07] text-slate-300 hover:text-white'
                    }`}
                  >
                    {hp.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mainSection === 'fashion' && fashionSlot === 'gear' && (
            <div className="px-3 py-2 bg-[#090c12] border-t border-white/10 space-y-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-300">Long Cape</span>
                <div className="flex items-center gap-1">
                  {CAPE_OPTIONS.map((cp) => (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() => props.onUpdateAccessories({ capeStyle: cp.id })}
                      className={`px-2 py-1 rounded-[3px] text-[10.5px] font-semibold cursor-pointer ${
                        props.accessories.capeStyle === cp.id
                          ? 'bg-[#f5b700] text-[#090b10]'
                          : 'bg-white/[0.07] text-slate-300 hover:text-white'
                      }`}
                    >
                      {cp.label}
                    </button>
                  ))}
                </div>
              </div>
              {props.accessories.capeStyle !== 'none' && (
                <div className="flex items-center gap-1.5">
                  {CAPE_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.name}
                      onClick={() => props.onUpdateAccessories({ capeColor: sw.hex })}
                      className={`w-5 h-5 rounded-full border cursor-pointer ${
                        props.accessories.capeColor === sw.hex ? 'border-amber-300 scale-110' : 'border-white/25'
                      }`}
                      style={{ background: sw.hex }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {mainSection === 'fashion' && fashionSlot === 'hair' && (
            <div className="px-3 py-2 bg-[#090c12] border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-semibold text-slate-300 shrink-0">Hair Color</span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {HAIR_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.name}
                    onClick={() => props.onHairColorChange(sw.hex)}
                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                      props.hairColor.toLowerCase() === sw.hex.toLowerCase()
                        ? 'border-[#f5b700] scale-115'
                        : 'border-white/25'
                    }`}
                    style={{ background: sw.hex }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom hair color"
                  value={props.hairColor}
                  onChange={(e) => props.onHairColorChange(e.target.value)}
                  className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                />
              </div>
            </div>
          )}

          {mainSection === 'fashion' && fashionSlot === 'face' && (
            <div className="px-3 py-2 bg-[#090c12] border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-semibold text-slate-300 shrink-0">Skin Tone</span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {SKIN_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.name}
                    onClick={() => props.onSkinColorChange(sw.hex)}
                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                      props.skinColor.toLowerCase() === sw.hex.toLowerCase()
                        ? 'border-[#f5b700] scale-115'
                        : 'border-white/25'
                    }`}
                    style={{ background: sw.hex }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom skin tone"
                  value={props.skinColor}
                  onChange={(e) => props.onSkinColorChange(e.target.value)}
                  className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                />
              </div>
            </div>
          )}

          {(mainSection === 'emote' || mainSection === 'posture') && (
            <div className="px-3 py-2 bg-[#090c12] border-t border-white/10 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={props.onTogglePlaying}
                className="px-2.5 py-1 rounded-[3px] bg-[#f5b700] text-[#090b10] text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                {props.isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{props.isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <Sliders className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="range"
                  min={0.25}
                  max={2}
                  step={0.05}
                  value={props.speed}
                  onChange={(e) => props.onSpeedChange(Number(e.target.value))}
                  className="flex-1 accent-[#f5b700] cursor-pointer"
                />
                <span className="text-[10.5px] font-mono tabular-nums text-amber-300 w-8">
                  {props.speed.toFixed(1)}x
                </span>
              </div>

              {mainSection === 'emote' && activeBeat.groove !== 'none' && (
                <button
                  type="button"
                  onClick={props.onToggleBeat}
                  className={`px-2 py-1 rounded-[3px] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    props.beatEnabled
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  {props.beatEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>Beat</span>
                </button>
              )}

              {mainSection === 'posture' && (
                <button
                  type="button"
                  onClick={props.onToggleHairPhysics}
                  className={`px-2 py-1 rounded-[3px] text-[10.5px] font-bold cursor-pointer shrink-0 ${
                    props.hairPhysics ? 'bg-sky-500 text-slate-950' : 'bg-white/[0.08] text-slate-300'
                  }`}
                >
                  Hair Sim
                </button>
              )}
            </div>
          )}

          {mainSection === 'weapons' && (
            <div className="px-3 py-2 bg-[#090c12] border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1">
                {(['right', 'left'] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => props.onItemHandChange(h)}
                    className={`px-2.5 py-1 rounded-[3px] text-[11px] font-bold uppercase cursor-pointer ${
                      props.itemHand === h ? 'bg-[#f5b700] text-[#090b10]' : 'bg-white/[0.08] text-slate-300'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => props.onTriggerItemAction('gunShoot')}
                  className="px-2.5 py-1 rounded-[3px] bg-sky-500/20 border border-sky-400/50 text-sky-200 hover:bg-sky-500/35 text-[11px] font-semibold cursor-pointer"
                >
                  Fire
                </button>
                <button
                  type="button"
                  onClick={() => props.onTriggerItemAction('batSwing')}
                  className="px-2.5 py-1 rounded-[3px] bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500/35 text-[11px] font-semibold cursor-pointer"
                >
                  Slash
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
