import type {
  AuraStyle,
  EmoteName,
  HeadpieceStyle,
  ShoulderStyle,
  WingStyle,
} from './rig';

export const ADMIN_EMAIL = 'dhavalbofar@gmail.com';

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'admin_grant';
export type MembershipTier = 'none' | 'weekly' | 'monthly';
export type RoyaleBannerId = 'cosmic' | 'emote' | 'girls' | 'evo' | 'gold';

export interface PlayerEconomyProfile {
  uid: string;
  displayName: string;
  nameLocked: boolean;
  role: 'player' | 'admin';
  gold: number;
  diamonds: number;
  unlimitedCurrency: boolean;
  primePoints: number;
  totalTopUpDiamonds: number;
  membershipTier: MembershipTier;
  membershipExpiresAt: number;
  lastDailyClaimAt: number;
  ownedOutfits: string[];
  ownedWings: string[];
  ownedHeadpieces: string[];
  ownedShoulders: string[];
  ownedAuras: string[];
  ownedEmotes: string[];
  claimedTopUpMilestones: string[];
  pityCosmic: number;
  pityEmote: number;
  pityGirls: number;
  pityEvo: number;
  pityGold: number;
  totalKills: number;
}

export interface TopUpOrderRecord {
  orderId: string;
  uid: string;
  packId: string;
  packName: string;
  amountInr: number;
  diamondsGranted: number;
  paymentMethod: PaymentMethod;
  status: 'completed';
  createdAtMs: number;
}

export interface SpinLogRecord {
  spinId: string;
  uid: string;
  bannerId: RoyaleBannerId;
  spinCount: number;
  currencyType: 'diamonds' | 'gold' | 'admin_free';
  cost: number;
  rewardIds: string[];
  createdAtMs: number;
}

export type RoyaleRewardKind =
  | 'outfit'
  | 'wing'
  | 'headpiece'
  | 'shoulder'
  | 'aura'
  | 'emote'
  | 'gold'
  | 'diamonds';

export interface RoyalePrize {
  id: string;
  label: string;
  kind: RoyaleRewardKind;
  itemId?: string;
  amount?: number;
  tier: 'grand' | 'other';
  rarity: 'mythic' | 'legendary' | 'epic' | 'rare';
  accent: string;
  weight: number;
  duplicateGold?: number;
  duplicateDiamonds?: number;
}

export interface RoyaleBanner {
  id: RoyaleBannerId;
  title: string;
  shortTitle: string;
  subtitle: string;
  discountBadge?: string;
  tag?: string;
  currency: 'diamonds' | 'gold';
  singleCost: number;
  fiveOriginalCost: number;
  fiveCost: number;
  maxPity: number;
  pityField: 'pityCosmic' | 'pityEmote' | 'pityGirls' | 'pityEvo' | 'pityGold';
  gradientFrom: string;
  gradientTo: string;
  accentHex: string;
  grandPrizes: RoyalePrize[];
  otherPrizes: RoyalePrize[];
}

export interface SpinResultItem {
  prize: RoyalePrize;
  isDuplicate: boolean;
  refundGold: number;
  refundDiamonds: number;
}

export interface TopUpPack {
  id: string;
  diamonds: number;
  bonusDiamonds: number;
  priceInr: number;
  label: string;
  tier: 'gems' | 'case' | 'eliteCase' | 'crate' | 'vaultChest' | 'safe';
  popular?: boolean;
}

export interface MembershipPlan {
  id: 'weekly' | 'monthly';
  name: string;
  priceInr: number;
  instantDiamonds: number;
  dailyDiamonds: number;
  durationDays: number;
  totalValueDiamonds: number;
  badge: string;
}

export interface TopUpMilestone {
  id: string;
  requiredDiamonds: number;
  title: string;
  subtitle: string;
  rewardKind: RoyaleRewardKind;
  rewardItemId?: string;
  rewardAmount?: number;
  accent: string;
}

export const DEFAULT_BETA_OUTFIT_ID = 'squid-game-green';

export const STARTER_OWNED_OUTFITS: string[] = [
  'squid-game-green',
  'crimson-arcane-overlord',
  'money-heist-robber',
  'akatsuki-rogue',
  'hogwarts-wizard',
  'squid-game-pink-guard',
];

export const STARTER_OWNED_WINGS: WingStyle[] = ['none', 'crimsonArcaneSword'];
export const STARTER_OWNED_HEADPIECES: HeadpieceStyle[] = [
  'none',
  'crimsonArcaneCrown',
  'daliMaskHood',
  'akatsukiStrawHat',
  'wizardGlasses',
  'squidGuardSquare',
  'squidGuardTriangle',
  'squidGuardCircle',
];
export const STARTER_OWNED_SHOULDERS: ShoulderStyle[] = [
  'none',
  'crimsonArcanePauldrons',
  'akatsukiCollar',
  'gryffindorScarf',
];
export const STARTER_OWNED_AURAS: AuraStyle[] = ['none', 'crimsonSoulWisps'];
export const STARTER_OWNED_EMOTES: EmoteName[] = [
  'darkKingThrone',
  'floatingMeditation',
  'swordThrone',
  'skyEmperor',
  'royalKneel',
];

export const ALL_UNLOCKABLE_OUTFITS: string[] = [
  'lipstick-kiss-suit',
  'christmas-santa-knit',
  'crimson-arcane-overlord',
  'money-heist-robber',
  'akatsuki-rogue',
  'hogwarts-wizard',
  'squid-game-pink-guard',
  'squid-game-green',
  'psycho-doctor',
  'pink-gingham-ribbon',
  'snowy-bow-street',
  'kitty-bow-y2k',
  'sky-star-aesthetic',
  'obsidian-wolf-slayer',
  'phantom-wraith-striker',
  'cobalt-crystal-reaper',
  'dark-blue-flame',
  'ce914c-crimson',
  'r15-reference-template',
  'urban-streetwear',
  'cyber-tactical',
  'classic-studio',
  'sport-striker',
];

export const ALL_UNLOCKABLE_WINGS: WingStyle[] = [
  'none',
  'crimsonArcaneSword',
  'giantSyringe',
  'obsidianGreatsword',
  'phantomSpirit',
  'cobaltQuad',
  'twinKatanas',
  'angel',
  'devil',
  'crystal',
  'cosmic',
  'forest',
];

export const ALL_UNLOCKABLE_HEADPIECES: HeadpieceStyle[] = [
  'none',
  'santaHat',
  'crimsonArcaneCrown',
  'daliMaskHood',
  'akatsukiStrawHat',
  'wizardGlasses',
  'squidGuardSquare',
  'squidGuardTriangle',
  'squidGuardCircle',
  'doctorAngerVein',
  'backwardsCap',
  'catBowHeadphones',
  'skyStarHeadphones',
  'wolfEars',
  'blueFlameHorns',
  'divineCrown',
  'abyssCrown',
  'galaxyHalo',
  'iceCrown',
  'forestAntlers',
];

export const ALL_UNLOCKABLE_SHOULDERS: ShoulderStyle[] = [
  'none',
  'crimsonArcanePauldrons',
  'akatsukiCollar',
  'gryffindorScarf',
  'doctorStethoscope',
  'kittyPurse',
  'skyStarPurse',
  'wolfMantle',
  'cobaltReaper',
  'blueFlame',
  'divine',
  'abyss',
  'frozen',
  'forest',
];

export const ALL_UNLOCKABLE_AURAS: AuraStyle[] = [
  'none',
  'crimsonSoulWisps',
  'phantomMist',
  'cobaltCrystal',
  'blueFlameAura',
  'divineRings',
  'abyssCrystals',
  'cosmicPlanets',
  'snowflakes',
  'butterflies',
];

export const ALL_UNLOCKABLE_EMOTES: EmoteName[] = [
  'swordThrone',
  'skyEmperor',
  'darkKingThrone',
  'floatingMeditation',
  'royalKneel',
  'griddy',
  'floss',
  'defaultDance',
  'takeTheL',
  'dance2',
  'cheer',
  'laugh',
  'stadium',
  'backflip',
  'dab',
  'siuuu',
  'salute',
  'moonwalk',
  'headbang',
  'sit',
  'shrug',
  'eat',
  'bikeRide',
  'campfireSit',
  'fly',
];

export function createDefaultPlayerProfile(
  uid: string,
  displayName: string,
  isAdmin: boolean,
): PlayerEconomyProfile {
  return {
    uid,
    displayName: displayName.slice(0, 64) || 'ELITE!PLAYER',
    nameLocked: false,
    role: isAdmin ? 'admin' : 'player',
    gold: isAdmin ? 999999 : 5000,
    diamonds: isAdmin ? 999999 : 0,
    unlimitedCurrency: isAdmin,
    primePoints: isAdmin ? 30000 : 0,
    totalTopUpDiamonds: 0,
    membershipTier: 'none',
    membershipExpiresAt: 0,
    lastDailyClaimAt: 0,
    ownedOutfits: isAdmin ? [...ALL_UNLOCKABLE_OUTFITS] : [...STARTER_OWNED_OUTFITS],
    ownedWings: isAdmin ? [...ALL_UNLOCKABLE_WINGS] : [...STARTER_OWNED_WINGS],
    ownedHeadpieces: isAdmin ? [...ALL_UNLOCKABLE_HEADPIECES] : [...STARTER_OWNED_HEADPIECES],
    ownedShoulders: isAdmin ? [...ALL_UNLOCKABLE_SHOULDERS] : [...STARTER_OWNED_SHOULDERS],
    ownedAuras: isAdmin ? [...ALL_UNLOCKABLE_AURAS] : [...STARTER_OWNED_AURAS],
    ownedEmotes: isAdmin ? [...ALL_UNLOCKABLE_EMOTES] : [...STARTER_OWNED_EMOTES],
    claimedTopUpMilestones: [],
    pityCosmic: 50,
    pityEmote: 50,
    pityGirls: 50,
    pityEvo: 50,
    pityGold: 30,
    totalKills: 0,
  };
}

export const TOP_UP_PACKS: TopUpPack[] = [
  {
    id: 'pack_100',
    diamonds: 100,
    bonusDiamonds: 0,
    priceInr: 80,
    label: '100 Diamonds',
    tier: 'gems',
  },
  {
    id: 'pack_310',
    diamonds: 310,
    bonusDiamonds: 10,
    priceInr: 240,
    label: '310 Diamonds',
    tier: 'case',
  },
  {
    id: 'pack_520',
    diamonds: 520,
    bonusDiamonds: 25,
    priceInr: 400,
    label: '520 Diamonds',
    tier: 'eliteCase',
    popular: true,
  },
  {
    id: 'pack_1060',
    diamonds: 1060,
    bonusDiamonds: 60,
    priceInr: 800,
    label: '1060 Diamonds',
    tier: 'crate',
  },
  {
    id: 'pack_2180',
    diamonds: 2180,
    bonusDiamonds: 140,
    priceInr: 1600,
    label: '2180 Diamonds',
    tier: 'vaultChest',
  },
  {
    id: 'pack_5600',
    diamonds: 5600,
    bonusDiamonds: 400,
    priceInr: 4000,
    label: '5600 Diamonds',
    tier: 'safe',
  },
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: 'weekly',
    name: 'Weekly Diamond Pass',
    priceInr: 159,
    instantDiamonds: 100,
    dailyDiamonds: 60,
    durationDays: 7,
    totalValueDiamonds: 520,
    badge: 'BEST VALUE',
  },
  {
    id: 'monthly',
    name: 'Monthly Elite VIP Pass',
    priceInr: 799,
    instantDiamonds: 500,
    dailyDiamonds: 70,
    durationDays: 30,
    totalValueDiamonds: 2600,
    badge: 'VIP PRIME',
  },
];

export const TOP_UP_MILESTONES: TopUpMilestone[] = [
  {
    id: 'milestone_100',
    requiredDiamonds: 100,
    title: 'Bonus Katana Blades',
    subtitle: 'Top up 100 Diamonds total',
    rewardKind: 'wing',
    rewardItemId: 'twinKatanas',
    accent: '#38bdf8',
  },
  {
    id: 'milestone_300',
    requiredDiamonds: 300,
    title: 'Obsidian Rune Greatsword',
    subtitle: 'Top up 300 Diamonds total',
    rewardKind: 'wing',
    rewardItemId: 'obsidianGreatsword',
    accent: '#818cf8',
  },
  {
    id: 'milestone_500',
    requiredDiamonds: 500,
    title: 'Phantom Stardust Aura',
    subtitle: 'Top up 500 Diamonds total',
    rewardKind: 'aura',
    rewardItemId: 'phantomMist',
    accent: '#f59e0b',
  },
  {
    id: 'milestone_1000',
    requiredDiamonds: 1000,
    title: 'Cobalt Crystal Reaper',
    subtitle: 'Top up 1,000 Diamonds total',
    rewardKind: 'outfit',
    rewardItemId: 'cobalt-crystal-reaper',
    accent: '#3b82f6',
  },
];

export const ROYALE_BANNERS: RoyaleBanner[] = [
  {
    id: 'cosmic',
    title: 'COSMIC EXECUTION',
    shortTitle: 'COSMIC EXECUTION',
    subtitle: 'Mythic Dark Slayer & Wraith Bundles',
    currency: 'diamonds',
    singleCost: 20,
    fiveOriginalCost: 100,
    fiveCost: 90,
    maxPity: 50,
    pityField: 'pityCosmic',
    gradientFrom: '#1e1b4b',
    gradientTo: '#3b0764',
    accentHex: '#60a5fa',
    grandPrizes: [
      {
        id: 'outfit_obsidian_wolf',
        label: 'Obsidian Wolf Slayer',
        kind: 'outfit',
        itemId: 'obsidian-wolf-slayer',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#60a5fa',
        weight: 2.6,
        duplicateDiamonds: 30,
      },
      {
        id: 'outfit_phantom_wraith',
        label: 'Phantom Wraith Striker',
        kind: 'outfit',
        itemId: 'phantom-wraith-striker',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#e2e8f0',
        weight: 2.6,
        duplicateDiamonds: 30,
      },
      {
        id: 'outfit_cobalt_reaper',
        label: 'Cobalt Crystal Reaper',
        kind: 'outfit',
        itemId: 'cobalt-crystal-reaper',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#3b82f6',
        weight: 2.4,
        duplicateDiamonds: 30,
      },
      {
        id: 'outfit_dark_blue_flame',
        label: 'DARK Blue Flame',
        kind: 'outfit',
        itemId: 'dark-blue-flame',
        tier: 'grand',
        rarity: 'legendary',
        accent: '#38bdf8',
        weight: 3.0,
        duplicateDiamonds: 25,
      },
    ],
    otherPrizes: [
      {
        id: 'wing_obsidian_gs',
        label: 'Rune Greatsword',
        kind: 'wing',
        itemId: 'obsidianGreatsword',
        tier: 'other',
        rarity: 'epic',
        accent: '#60a5fa',
        weight: 9,
        duplicateGold: 450,
      },
      {
        id: 'wing_phantom_spirit',
        label: 'Phantom Spirit',
        kind: 'wing',
        itemId: 'phantomSpirit',
        tier: 'other',
        rarity: 'epic',
        accent: '#cbd5e1',
        weight: 9,
        duplicateGold: 450,
      },
      {
        id: 'wing_cobalt_quad',
        label: 'Cobalt Quad Wings',
        kind: 'wing',
        itemId: 'cobaltQuad',
        tier: 'other',
        rarity: 'epic',
        accent: '#2563eb',
        weight: 9,
        duplicateGold: 450,
      },
      {
        id: 'head_wolf_ears',
        label: 'White Wolf Ears',
        kind: 'headpiece',
        itemId: 'wolfEars',
        tier: 'other',
        rarity: 'epic',
        accent: '#f1f5f9',
        weight: 11,
        duplicateGold: 350,
      },
      {
        id: 'shoulder_wolf_mantle',
        label: 'Plaid Scarf + Fur',
        kind: 'shoulder',
        itemId: 'wolfMantle',
        tier: 'other',
        rarity: 'epic',
        accent: '#94a3b8',
        weight: 11,
        duplicateGold: 350,
      },
      {
        id: 'shoulder_cobalt_reaper',
        label: 'Skull Chain + Plush',
        kind: 'shoulder',
        itemId: 'cobaltReaper',
        tier: 'other',
        rarity: 'epic',
        accent: '#3b82f6',
        weight: 11,
        duplicateGold: 350,
      },
      {
        id: 'cosmic_gold_pack',
        label: '1,200 Gold Coins',
        kind: 'gold',
        amount: 1200,
        tier: 'other',
        rarity: 'rare',
        accent: '#f59e0b',
        weight: 20,
      },
      {
        id: 'cosmic_diamond_refund',
        label: '25 Diamonds',
        kind: 'diamonds',
        amount: 25,
        tier: 'other',
        rarity: 'rare',
        accent: '#38bdf8',
        weight: 9.4,
      },
    ],
  },
  {
    id: 'emote',
    title: 'EMOTE ROYALE',
    shortTitle: 'EMOTE ROYALE',
    subtitle: 'Cosmic Vortex, Backflip & Viral Moves',
    discountBadge: '-10%',
    currency: 'diamonds',
    singleCost: 20,
    fiveOriginalCost: 100,
    fiveCost: 90,
    maxPity: 50,
    pityField: 'pityEmote',
    gradientFrom: '#0f172a',
    gradientTo: '#1d4ed8',
    accentHex: '#f59e0b',
    grandPrizes: [
      {
        id: 'emote_fly',
        label: 'Cosmic Levitate',
        kind: 'emote',
        itemId: 'fly',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#f59e0b',
        weight: 2.8,
        duplicateDiamonds: 25,
      },
      {
        id: 'emote_backflip',
        label: 'Aero Backflip',
        kind: 'emote',
        itemId: 'backflip',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#38bdf8',
        weight: 2.8,
        duplicateDiamonds: 25,
      },
      {
        id: 'emote_siuuu',
        label: 'Victory Siuuu',
        kind: 'emote',
        itemId: 'siuuu',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#fb7185',
        weight: 2.8,
        duplicateDiamonds: 25,
      },
      {
        id: 'emote_griddy',
        label: 'Viral Griddy',
        kind: 'emote',
        itemId: 'griddy',
        tier: 'grand',
        rarity: 'legendary',
        accent: '#a855f7',
        weight: 3.2,
        duplicateDiamonds: 20,
      },
    ],
    otherPrizes: [
      {
        id: 'emote_floss',
        label: 'Floss Groove',
        kind: 'emote',
        itemId: 'floss',
        tier: 'other',
        rarity: 'epic',
        accent: '#38bdf8',
        weight: 11,
        duplicateGold: 350,
      },
      {
        id: 'emote_moonwalk',
        label: 'Moonwalk Slide',
        kind: 'emote',
        itemId: 'moonwalk',
        tier: 'other',
        rarity: 'epic',
        accent: '#c084fc',
        weight: 11,
        duplicateGold: 350,
      },
      {
        id: 'emote_take_l',
        label: 'Take the L',
        kind: 'emote',
        itemId: 'takeTheL',
        tier: 'other',
        rarity: 'epic',
        accent: '#fb7185',
        weight: 11,
        duplicateGold: 350,
      },
      {
        id: 'emote_dab',
        label: 'Power Dab',
        kind: 'emote',
        itemId: 'dab',
        tier: 'other',
        rarity: 'epic',
        accent: '#facc15',
        weight: 11,
        duplicateGold: 350,
      },
      {
        id: 'emote_bike',
        label: 'Stage Bike Ride',
        kind: 'emote',
        itemId: 'bikeRide',
        tier: 'other',
        rarity: 'epic',
        accent: '#4ade80',
        weight: 10,
        duplicateGold: 400,
      },
      {
        id: 'emote_campfire',
        label: 'Campfire Chill',
        kind: 'emote',
        itemId: 'campfireSit',
        tier: 'other',
        rarity: 'epic',
        accent: '#fb923c',
        weight: 10,
        duplicateGold: 400,
      },
      {
        id: 'emote_gold_bonus',
        label: '1,000 Gold Coins',
        kind: 'gold',
        amount: 1000,
        tier: 'other',
        rarity: 'rare',
        accent: '#f59e0b',
        weight: 16,
      },
      {
        id: 'emote_dia_bonus',
        label: '20 Diamonds',
        kind: 'diamonds',
        amount: 20,
        tier: 'other',
        rarity: 'rare',
        accent: '#38bdf8',
        weight: 8.4,
      },
    ],
  },
  {
    id: 'girls',
    title: 'STARLIGHT GIRLS',
    shortTitle: 'STARLIGHT GIRLS',
    subtitle: 'Y2K Kitty Bow & Sky Star Streetwear',
    discountBadge: '-10%',
    tag: 'UNIVERSAL',
    currency: 'diamonds',
    singleCost: 20,
    fiveOriginalCost: 100,
    fiveCost: 90,
    maxPity: 50,
    pityField: 'pityGirls',
    gradientFrom: '#3b0764',
    gradientTo: '#1e3a8a',
    accentHex: '#f472b6',
    grandPrizes: [
      {
        id: 'outfit_kitty_y2k',
        label: 'Kitty Bow Y2K',
        kind: 'outfit',
        itemId: 'kitty-bow-y2k',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#f472b6',
        weight: 3.0,
        duplicateDiamonds: 30,
      },
      {
        id: 'outfit_sky_star',
        label: 'Sky Star Aesthetic',
        kind: 'outfit',
        itemId: 'sky-star-aesthetic',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#93c5fd',
        weight: 3.0,
        duplicateDiamonds: 30,
      },
      {
        id: 'outfit_snowy_bow',
        label: 'Snowy Bow Street',
        kind: 'outfit',
        itemId: 'snowy-bow-street',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#e2e8f0',
        weight: 3.0,
        duplicateDiamonds: 30,
      },
      {
        id: 'outfit_crimson_girl',
        label: 'CE914C Crimson',
        kind: 'outfit',
        itemId: 'ce914c-crimson',
        tier: 'grand',
        rarity: 'legendary',
        accent: '#fb7185',
        weight: 3.0,
        duplicateDiamonds: 25,
      },
    ],
    otherPrizes: [
      {
        id: 'head_cat_bow',
        label: 'Cat Bow Phones',
        kind: 'headpiece',
        itemId: 'catBowHeadphones',
        tier: 'other',
        rarity: 'epic',
        accent: '#f8fafc',
        weight: 12,
        duplicateGold: 400,
      },
      {
        id: 'head_sky_star',
        label: 'Sky Star Phones',
        kind: 'headpiece',
        itemId: 'skyStarHeadphones',
        tier: 'other',
        rarity: 'epic',
        accent: '#93c5fd',
        weight: 12,
        duplicateGold: 400,
      },
      {
        id: 'shoulder_kitty_purse',
        label: 'Heart Purse + Chain',
        kind: 'shoulder',
        itemId: 'kittyPurse',
        tier: 'other',
        rarity: 'epic',
        accent: '#f472b6',
        weight: 12,
        duplicateGold: 400,
      },
      {
        id: 'shoulder_sky_purse',
        label: 'Sky Star Bag',
        kind: 'shoulder',
        itemId: 'skyStarPurse',
        tier: 'other',
        rarity: 'epic',
        accent: '#7dd3fc',
        weight: 12,
        duplicateGold: 400,
      },
      {
        id: 'aura_butterflies',
        label: 'Butterflies Aura',
        kind: 'aura',
        itemId: 'butterflies',
        tier: 'other',
        rarity: 'epic',
        accent: '#4ade80',
        weight: 10,
        duplicateGold: 350,
      },
      {
        id: 'aura_snowflakes',
        label: 'Snowflakes Aura',
        kind: 'aura',
        itemId: 'snowflakes',
        tier: 'other',
        rarity: 'epic',
        accent: '#bae6fd',
        weight: 10,
        duplicateGold: 350,
      },
      {
        id: 'girls_gold_pack',
        label: '1,200 Gold Coins',
        kind: 'gold',
        amount: 1200,
        tier: 'other',
        rarity: 'rare',
        accent: '#f59e0b',
        weight: 13,
      },
      {
        id: 'girls_dia_pack',
        label: '25 Diamonds',
        kind: 'diamonds',
        amount: 25,
        tier: 'other',
        rarity: 'rare',
        accent: '#38bdf8',
        weight: 7,
      },
    ],
  },
  {
    id: 'evo',
    title: 'EVO VAULT',
    shortTitle: 'EVO VAULT',
    subtitle: 'Mythic Wings, Crowns & Flame Auras',
    discountBadge: '-10%',
    currency: 'diamonds',
    singleCost: 25,
    fiveOriginalCost: 125,
    fiveCost: 110,
    maxPity: 50,
    pityField: 'pityEvo',
    gradientFrom: '#1f1635',
    gradientTo: '#7c2d12',
    accentHex: '#f59e0b',
    grandPrizes: [
      {
        id: 'wing_twin_katanas',
        label: 'Twin Katanas',
        kind: 'wing',
        itemId: 'twinKatanas',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#38bdf8',
        weight: 2.8,
        duplicateDiamonds: 30,
      },
      {
        id: 'wing_angel',
        label: 'White Angel Wings',
        kind: 'wing',
        itemId: 'angel',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#fef08a',
        weight: 2.8,
        duplicateDiamonds: 30,
      },
      {
        id: 'wing_devil',
        label: 'Abyss Devil Wings',
        kind: 'wing',
        itemId: 'devil',
        tier: 'grand',
        rarity: 'mythic',
        accent: '#ef4444',
        weight: 2.8,
        duplicateDiamonds: 30,
      },
      {
        id: 'aura_blue_flame',
        label: 'Blue Flame Aura',
        kind: 'aura',
        itemId: 'blueFlameAura',
        tier: 'grand',
        rarity: 'legendary',
        accent: '#38bdf8',
        weight: 3.0,
        duplicateDiamonds: 25,
      },
    ],
    otherPrizes: [
      {
        id: 'head_divine_crown',
        label: 'Golden Crown',
        kind: 'headpiece',
        itemId: 'divineCrown',
        tier: 'other',
        rarity: 'epic',
        accent: '#facc15',
        weight: 11,
        duplicateGold: 450,
      },
      {
        id: 'head_blue_horns',
        label: 'Blue Flame Horns',
        kind: 'headpiece',
        itemId: 'blueFlameHorns',
        tier: 'other',
        rarity: 'epic',
        accent: '#38bdf8',
        weight: 11,
        duplicateGold: 450,
      },
      {
        id: 'head_galaxy_halo',
        label: 'Galaxy Halo',
        kind: 'headpiece',
        itemId: 'galaxyHalo',
        tier: 'other',
        rarity: 'epic',
        accent: '#a855f7',
        weight: 11,
        duplicateGold: 400,
      },
      {
        id: 'shoulder_blue_flame',
        label: 'Blue Flame Plumes',
        kind: 'shoulder',
        itemId: 'blueFlame',
        tier: 'other',
        rarity: 'epic',
        accent: '#0ea5e9',
        weight: 11,
        duplicateGold: 400,
      },
      {
        id: 'shoulder_divine',
        label: 'Divine Epaulets',
        kind: 'shoulder',
        itemId: 'divine',
        tier: 'other',
        rarity: 'epic',
        accent: '#facc15',
        weight: 11,
        duplicateGold: 400,
      },
      {
        id: 'aura_divine_rings',
        label: 'Golden Rings Aura',
        kind: 'aura',
        itemId: 'divineRings',
        tier: 'other',
        rarity: 'epic',
        accent: '#f59e0b',
        weight: 11,
        duplicateGold: 400,
      },
      {
        id: 'evo_gold_pack',
        label: '1,800 Gold Coins',
        kind: 'gold',
        amount: 1800,
        tier: 'other',
        rarity: 'rare',
        accent: '#f59e0b',
        weight: 15,
      },
      {
        id: 'evo_dia_pack',
        label: '30 Diamonds',
        kind: 'diamonds',
        amount: 30,
        tier: 'other',
        rarity: 'rare',
        accent: '#38bdf8',
        weight: 7.6,
      },
    ],
  },
  {
    id: 'gold',
    title: 'GOLD ROYALE',
    shortTitle: 'GOLD ROYALE',
    subtitle: 'Spin with Free Gold Earned in Battle Arena',
    currency: 'gold',
    singleCost: 300,
    fiveOriginalCost: 1500,
    fiveCost: 1350,
    maxPity: 30,
    pityField: 'pityGold',
    gradientFrom: '#14532d',
    gradientTo: '#0f172a',
    accentHex: '#f59e0b',
    grandPrizes: [
      {
        id: 'gold_ce914c',
        label: 'CE914C Crimson',
        kind: 'outfit',
        itemId: 'ce914c-crimson',
        tier: 'grand',
        rarity: 'legendary',
        accent: '#ef4444',
        weight: 3.5,
        duplicateGold: 1200,
      },
      {
        id: 'gold_crystal_wings',
        label: 'Frost Crystal Wings',
        kind: 'wing',
        itemId: 'crystal',
        tier: 'grand',
        rarity: 'epic',
        accent: '#7dd3fc',
        weight: 3.5,
        duplicateGold: 1000,
      },
      {
        id: 'gold_ice_crown',
        label: 'Ice Crown',
        kind: 'headpiece',
        itemId: 'iceCrown',
        tier: 'grand',
        rarity: 'epic',
        accent: '#7dd3fc',
        weight: 3.5,
        duplicateGold: 900,
      },
      {
        id: 'gold_cosmic_planets',
        label: 'Floating Planets',
        kind: 'aura',
        itemId: 'cosmicPlanets',
        tier: 'grand',
        rarity: 'epic',
        accent: '#c084fc',
        weight: 3.5,
        duplicateGold: 900,
      },
    ],
    otherPrizes: [
      {
        id: 'gold_forest_antlers',
        label: 'Forest Antlers',
        kind: 'headpiece',
        itemId: 'forestAntlers',
        tier: 'other',
        rarity: 'epic',
        accent: '#4ade80',
        weight: 11,
        duplicateGold: 300,
      },
      {
        id: 'gold_abyss_crown',
        label: 'Abyss Horns',
        kind: 'headpiece',
        itemId: 'abyssCrown',
        tier: 'other',
        rarity: 'epic',
        accent: '#ef4444',
        weight: 11,
        duplicateGold: 300,
      },
      {
        id: 'gold_cosmic_halo',
        label: 'Cosmic Halo Wings',
        kind: 'wing',
        itemId: 'cosmic',
        tier: 'other',
        rarity: 'epic',
        accent: '#c084fc',
        weight: 11,
        duplicateGold: 300,
      },
      {
        id: 'gold_glow_leaves',
        label: 'Glow Leaves Wings',
        kind: 'wing',
        itemId: 'forest',
        tier: 'other',
        rarity: 'epic',
        accent: '#4ade80',
        weight: 11,
        duplicateGold: 300,
      },
      {
        id: 'gold_frozen_sh',
        label: 'Frozen Shards',
        kind: 'shoulder',
        itemId: 'frozen',
        tier: 'other',
        rarity: 'epic',
        accent: '#7dd3fc',
        weight: 11,
        duplicateGold: 250,
      },
      {
        id: 'gold_forest_sh',
        label: 'Forest Vines',
        kind: 'shoulder',
        itemId: 'forest',
        tier: 'other',
        rarity: 'epic',
        accent: '#4ade80',
        weight: 11,
        duplicateGold: 250,
      },
      {
        id: 'gold_coin_refund',
        label: '500 Gold Coins',
        kind: 'gold',
        amount: 500,
        tier: 'other',
        rarity: 'rare',
        accent: '#f59e0b',
        weight: 14,
      },
      {
        id: 'gold_jackpot_dia',
        label: '15 Diamonds',
        kind: 'diamonds',
        amount: 15,
        tier: 'other',
        rarity: 'rare',
        accent: '#38bdf8',
        weight: 6,
      },
    ],
  },
];

export function isPrizeOwned(profile: PlayerEconomyProfile, prize: RoyalePrize): boolean {
  if (!prize.itemId) return false;
  switch (prize.kind) {
    case 'outfit':
      return profile.ownedOutfits.includes(prize.itemId);
    case 'wing':
      return profile.ownedWings.includes(prize.itemId);
    case 'headpiece':
      return profile.ownedHeadpieces.includes(prize.itemId);
    case 'shoulder':
      return profile.ownedShoulders.includes(prize.itemId);
    case 'aura':
      return profile.ownedAuras.includes(prize.itemId);
    case 'emote':
      return profile.ownedEmotes.includes(prize.itemId);
    default:
      return false;
  }
}

export function getPrimeLevel(primePoints: number): { level: number; current: number; next: number } {
  const thresholds = [0, 300, 1000, 3000, 10000, 30000, 60000, 100000];
  let level = 1;
  for (let i = 1; i < thresholds.length; i++) {
    if (primePoints >= thresholds[i]) {
      level = i + 1;
    }
  }
  const next = thresholds[Math.min(level, thresholds.length - 1)] || 100000;
  return { level, current: primePoints, next };
}
