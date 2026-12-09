export type FishSpeciesId = 'koi' | 'sakura_fish' | 'golden_carp' | 'moon_fish' | 'rare_legendary';

export type FishRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';

export interface FishSpeciesDef {
  id: FishSpeciesId;
  name: string;
  rarity: FishRarity;
  emoji: string;
  colorHex: string;
  meshColor: number;
  minCm: number;
  maxCm: number;
  baseValue: number;
  weight: number;
  nightBonusMultiplier: number;
  description: string;
}

export const FISH_SPECIES: FishSpeciesDef[] = [
  {
    id: 'koi',
    name: 'Koi',
    rarity: 'Common',
    emoji: '🐟',
    colorHex: '#fb923c',
    meshColor: 0xf97316,
    minCm: 24,
    maxCm: 54,
    baseValue: 25,
    weight: 44,
    nightBonusMultiplier: 1.0,
    description: 'Vibrant orange-and-white pond koi swimming near the dock.',
  },
  {
    id: 'sakura_fish',
    name: 'Sakura Fish',
    rarity: 'Uncommon',
    emoji: '🌸',
    colorHex: '#f472b6',
    meshColor: 0xf472b6,
    minCm: 28,
    maxCm: 62,
    baseValue: 55,
    weight: 28,
    nightBonusMultiplier: 1.1,
    description: 'Blossom-tinted spirit fish drawn to falling sakura petals.',
  },
  {
    id: 'golden_carp',
    name: 'Golden Carp',
    rarity: 'Rare',
    emoji: '✨',
    colorHex: '#facc15',
    meshColor: 0xfacc15,
    minCm: 42,
    maxCm: 88,
    baseValue: 120,
    weight: 16,
    nightBonusMultiplier: 1.15,
    description: 'Shimmering golden river carp prized by Sakura Village anglers.',
  },
  {
    id: 'moon_fish',
    name: 'Moon Fish',
    rarity: 'Epic',
    emoji: '🌙',
    colorHex: '#38bdf8',
    meshColor: 0x38bdf8,
    minCm: 52,
    maxCm: 108,
    baseValue: 240,
    weight: 9,
    nightBonusMultiplier: 2.2,
    description: 'Luminous azure fish that glows brightly beneath the full moon.',
  },
  {
    id: 'rare_legendary',
    name: 'Celestial Crown Koi',
    rarity: 'Legendary',
    emoji: '👑',
    colorHex: '#c084fc',
    meshColor: 0xa855f7,
    minCm: 85,
    maxCm: 165,
    baseValue: 650,
    weight: 3,
    nightBonusMultiplier: 2.0,
    description: 'Mythic crowned guardian of the Petalfall Waterfall Pond.',
  },
];

export type FishingRodId = 'bamboo' | 'sakura_carbon' | 'golden_koi' | 'moonlit_mythic';

export interface FishingRodDef {
  id: FishingRodId;
  name: string;
  price: number;
  luckBonus: number; // Shifts rarity rolls upward
  reelPower: number; // Extra bar progress per tap
  biteSpeedMult: number; // Shorter wait for bite
  colorHex: string;
  tagline: string;
}

export const FISHING_RODS: FishingRodDef[] = [
  {
    id: 'bamboo',
    name: 'Bamboo Starter Rod',
    price: 0,
    luckBonus: 0,
    reelPower: 1.0,
    biteSpeedMult: 1.0,
    colorHex: '#d97706',
    tagline: 'Handcrafted lakeside bamboo rod.',
  },
  {
    id: 'sakura_carbon',
    name: 'Sakura Carbon Rod',
    price: 180,
    luckBonus: 0.25,
    reelPower: 1.22,
    biteSpeedMult: 1.2,
    colorHex: '#f472b6',
    tagline: 'Faster bites & stronger reel tension.',
  },
  {
    id: 'golden_koi',
    name: 'Golden Koi Rod',
    price: 520,
    luckBonus: 0.55,
    reelPower: 1.45,
    biteSpeedMult: 1.38,
    colorHex: '#facc15',
    tagline: 'Attracts Rare Carp & Epic Moon Fish.',
  },
  {
    id: 'moonlit_mythic',
    name: 'Moonlit Mythic Rod',
    price: 1200,
    luckBonus: 1.0,
    reelPower: 1.7,
    biteSpeedMult: 1.6,
    colorHex: '#c084fc',
    tagline: 'Master rod for Legendary Crown Koi.',
  },
];

export type FishingBaitId = 'standard' | 'sakura_petal' | 'night_glow';

export interface FishingBaitDef {
  id: FishingBaitId;
  name: string;
  pricePerPack: number;
  packSize: number;
  luckBonus: number;
  biteSpeedMult: number;
  description: string;
}

export const FISHING_BAITS: FishingBaitDef[] = [
  {
    id: 'standard',
    name: 'Pond Crumb Bait',
    pricePerPack: 0,
    packSize: 99,
    luckBonus: 0,
    biteSpeedMult: 1.0,
    description: 'Unlimited classic lakeside bait.',
  },
  {
    id: 'sakura_petal',
    name: 'Sakura Petal Bait (x10)',
    pricePerPack: 60,
    packSize: 10,
    luckBonus: 0.35,
    biteSpeedMult: 1.25,
    description: 'Boosts Sakura Fish & Golden Carp bites.',
  },
  {
    id: 'night_glow',
    name: 'Moonlight Glow Bait (x10)',
    pricePerPack: 140,
    packSize: 10,
    luckBonus: 0.8,
    biteSpeedMult: 1.4,
    description: 'High chance for Moon Fish & Legendary Crown Koi.',
  },
];

export interface CaughtFishItem {
  uid: string;
  speciesId: FishSpeciesId;
  sizeCm: number;
  value: number;
  caughtAt: number;
}

export interface FishingSaveState {
  sakuraCoins: number;
  ownedRods: FishingRodId[];
  equippedRod: FishingRodId;
  equippedBait: FishingBaitId;
  baitStock: Record<FishingBaitId, number>;
  bag: CaughtFishItem[];
  discovered: FishSpeciesId[];
  totalCaught: number;
  biggestFishCm: number;
  biggestFishName: string | null;
}

export type FishingMinigamePhase = 'idle' | 'casting' | 'waiting' | 'biting' | 'reeling' | 'caught';

export interface FishingHudSnapshot {
  nearDock: boolean;
  nearShop: boolean;
  phase: FishingMinigamePhase;
  reelProgress: number; // 0..100
  biteTimeLeft: number; // 0..1 normalized
  lastCatch: CaughtFishItem | null;
  lastCatchSpecies: FishSpeciesDef | null;
  activeHookedSpecies: FishSpeciesDef | null;
}

const STORAGE_KEY = 'sakura_fishing_save_v1';

export function createDefaultFishingSave(): FishingSaveState {
  return {
    sakuraCoins: 50,
    ownedRods: ['bamboo'],
    equippedRod: 'bamboo',
    equippedBait: 'standard',
    baitStock: { standard: 999, sakura_petal: 3, night_glow: 1 },
    bag: [],
    discovered: [],
    totalCaught: 0,
    biggestFishCm: 0,
    biggestFishName: null,
  };
}

export function loadFishingSave(): FishingSaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultFishingSave();
    const parsed = JSON.parse(raw) as Partial<FishingSaveState>;
    const def = createDefaultFishingSave();
    return {
      sakuraCoins: typeof parsed.sakuraCoins === 'number' ? Math.max(0, Math.floor(parsed.sakuraCoins)) : def.sakuraCoins,
      ownedRods: Array.isArray(parsed.ownedRods) && parsed.ownedRods.length > 0 ? parsed.ownedRods : def.ownedRods,
      equippedRod: parsed.equippedRod ?? def.equippedRod,
      equippedBait: parsed.equippedBait ?? def.equippedBait,
      baitStock: { ...def.baitStock, ...(parsed.baitStock ?? {}) },
      bag: Array.isArray(parsed.bag) ? parsed.bag.slice(0, 60) : [],
      discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
      totalCaught: typeof parsed.totalCaught === 'number' ? parsed.totalCaught : 0,
      biggestFishCm: typeof parsed.biggestFishCm === 'number' ? parsed.biggestFishCm : 0,
      biggestFishName: typeof parsed.biggestFishName === 'string' ? parsed.biggestFishName : null,
    };
  } catch {
    return createDefaultFishingSave();
  }
}

export function persistFishingSave(state: FishingSaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function rollCaughtFish(
  rodId: FishingRodId,
  baitId: FishingBaitId,
  isNight: boolean,
): { item: CaughtFishItem; species: FishSpeciesDef } {
  const rod = FISHING_RODS.find((r) => r.id === rodId) ?? FISHING_RODS[0];
  const bait = FISHING_BAITS.find((b) => b.id === baitId) ?? FISHING_BAITS[0];
  const luck = rod.luckBonus + bait.luckBonus;

  const weighted = FISH_SPECIES.map((sp, idx) => {
    // Higher rarity fish get boosted by luck and nighttime moon bonus
    const rarityBoost = 1 + luck * idx * 0.65;
    const nightBoost = isNight ? sp.nightBonusMultiplier : 1.0;
    return { sp, w: sp.weight * rarityBoost * nightBoost };
  });

  const totalW = weighted.reduce((acc, e) => acc + e.w, 0);
  let r = Math.random() * totalW;
  let picked = FISH_SPECIES[0];
  for (const entry of weighted) {
    r -= entry.w;
    if (r <= 0) {
      picked = entry.sp;
      break;
    }
  }

  const sizeNorm = Math.pow(Math.random(), 0.85);
  const sizeCm = Math.round(picked.minCm + (picked.maxCm - picked.minCm) * sizeNorm);
  const sizeValueMult = 0.85 + sizeNorm * 0.55;
  const value = Math.max(10, Math.round(picked.baseValue * sizeValueMult));

  return {
    species: picked,
    item: {
      uid: `fish_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      speciesId: picked.id,
      sizeCm,
      value,
      caughtAt: Date.now(),
    },
  };
}
