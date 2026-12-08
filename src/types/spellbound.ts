export type SpellCategory = 'attack' | 'defense' | 'dodge' | 'counter' | 'ultimate';

export type SpellElement =
  | 'fire'
  | 'lightning'
  | 'ice'
  | 'earth'
  | 'shadow'
  | 'water'
  | 'wind'
  | 'arcane'
  | 'light';

export type SpellId =
  // Attack (6)
  | 'ignis'
  | 'fulgur'
  | 'glacia'
  | 'terra'
  | 'umbra'
  | 'aqua'
  // Defense (5)
  | 'protego'
  | 'aegis'
  | 'reflecto'
  | 'ventus'
  | 'sanctum'
  // Dodge (5)
  | 'blink'
  | 'phase'
  | 'rapidus'
  | 'shadow_step'
  | 'levita'
  // Counter (4 distinct + reflecto shared)
  | 'reverse'
  | 'dispel'
  | 'absorba'
  | 'silencia'
  // Ultimate (5)
  | 'apocalypsis'
  | 'infernus'
  | 'tempest'
  | 'oblivion'
  | 'celestia';

export type ComboSpellId = 'firestorm' | 'frost_spike' | 'thunder_wave' | 'nightfall';

export type AnyCastId = SpellId | ComboSpellId;

export type MagicClassId =
  | 'pyromancer'
  | 'cryomancer'
  | 'stormcaller'
  | 'shadow_mage'
  | 'arcane_mage'
  | 'guardian';

export type SpellboundArenaId = 'forgotten_grasslands';

export type RankTierName =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Master'
  | 'Grandmaster';

export type TimingRating = 'perfect' | 'good' | 'late' | 'none';

export type AiDifficulty = 'apprentice' | 'archmage' | 'grandmaster';

export interface SpellSpec {
  id: SpellId;
  word: string;
  spokenAliases: string[];
  category: SpellCategory;
  secondaryCategory?: SpellCategory;
  element: SpellElement;
  manaCost: number;
  cooldownSec: number;
  damage: number;
  travelTimeSec: number; // 0 for instant defensive/dodge/dispel casts
  shieldDurationSec?: number;
  shieldStrength?: number; // 0..1 damage reduction or HP shield
  dodgeDurationSec?: number;
  ultGain: number;
  colorHex: string;
  secondaryHex: string;
  shortEffect: string;
}

export interface ComboSpellSpec {
  id: ComboSpellId;
  name: string;
  firstSpell: SpellId;
  secondSpell: SpellId;
  element: SpellElement;
  damage: number;
  travelTimeSec: number;
  colorHex: string;
  secondaryHex: string;
  shortEffect: string;
}

export interface MagicClassSpec {
  id: MagicClassId;
  name: string;
  specialty: string;
  passiveText: string;
  signatureSpell: SpellId;
  ultimateSpell: SpellId;
  robePrimary: string;
  robeTrim: string;
  staffGlow: string;
  bonuses: {
    fireDamageMult?: number;
    iceDamageMult?: number;
    lightningSpeedMult?: number;
    lightningDamageMult?: number;
    dodgeCooldownMult?: number;
    shadowDamageMult?: number;
    manaRegenMult?: number;
    comboWindowBonusSec?: number;
    shieldBonus?: number;
    counterWindowBonusSec?: number;
  };
}

export interface SpellboundArenaSpec {
  id: SpellboundArenaId;
  name: string;
  subtitle: string;
  description: string;
  accentHex: string;
  skyTopHex: string;
  fogHex: string;
}

export const GLOBAL_CAST_COOLDOWN_SEC = 0.5;
export const COMBO_WINDOW_SEC = 3.2;
export const ROUND_DURATION_SEC = 120;
export const MAX_HP = 100;
export const MAX_MANA = 100;
export const BASE_MANA_REGEN_PER_SEC = 8.2;

export const SPELLS: Record<SpellId, SpellSpec> = {
  // === A. ATTACK SPELLS ===
  ignis: {
    id: 'ignis',
    word: 'IGNIS',
    spokenAliases: ['ignis', 'ignus', 'ignite', 'iggy', 'igni', 'fireball', 'igniss', 'ig nis'],
    category: 'attack',
    element: 'fire',
    manaCost: 16,
    cooldownSec: 1.6,
    damage: 18,
    travelTimeSec: 1.05,
    ultGain: 12,
    colorHex: '#ff5a1f',
    secondaryHex: '#fde047',
    shortEffect: 'Launches a blazing fireball',
  },
  fulgur: {
    id: 'fulgur',
    word: 'FULGUR',
    spokenAliases: ['fulgur', 'fulger', 'vulgar', 'fulgor', 'full girl', 'fulgar', 'lightning', 'folgar'],
    category: 'attack',
    element: 'lightning',
    manaCost: 18,
    cooldownSec: 1.9,
    damage: 16,
    travelTimeSec: 0.62,
    ultGain: 13,
    colorHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    shortEffect: 'High-velocity lightning lance',
  },
  glacia: {
    id: 'glacia',
    word: 'GLACIA',
    spokenAliases: ['glacia', 'glacier', 'gracia', 'glaciah', 'glassia', 'glatia', 'ice'],
    category: 'attack',
    element: 'ice',
    manaCost: 15,
    cooldownSec: 1.7,
    damage: 15,
    travelTimeSec: 0.96,
    ultGain: 11,
    colorHex: '#67e8f9',
    secondaryHex: '#e0f2fe',
    shortEffect: 'Piercing frost crystal lance',
  },
  terra: {
    id: 'terra',
    word: 'TERRA',
    spokenAliases: ['terra', 'tara', 'terror', 'tera', 'earth', 'tierra', 'terah'],
    category: 'attack',
    element: 'earth',
    manaCost: 19,
    cooldownSec: 2.2,
    damage: 20,
    travelTimeSec: 1.12,
    ultGain: 14,
    colorHex: '#d97706',
    secondaryHex: '#84cc16',
    shortEffect: 'Seismic ground stone eruption',
  },
  umbra: {
    id: 'umbra',
    word: 'UMBRA',
    spokenAliases: ['umbra', 'umbrella', 'ombra', 'umber', 'humbra', 'shadow', 'oombra'],
    category: 'attack',
    element: 'shadow',
    manaCost: 17,
    cooldownSec: 1.85,
    damage: 17,
    travelTimeSec: 0.88,
    ultGain: 13,
    colorHex: '#a855f7',
    secondaryHex: '#ec4899',
    shortEffect: 'Seeking shadow void bolt',
  },
  aqua: {
    id: 'aqua',
    word: 'AQUA',
    spokenAliases: ['aqua', 'acqua', 'akua', 'awkward', 'water', 'aquah'],
    category: 'attack',
    element: 'water',
    manaCost: 15,
    cooldownSec: 1.65,
    damage: 15,
    travelTimeSec: 0.94,
    ultGain: 11,
    colorHex: '#0ea5e9',
    secondaryHex: '#5eead4',
    shortEffect: 'Pressurized water torrent',
  },

  // === B. DEFENSE SPELLS ===
  protego: {
    id: 'protego',
    word: 'PROTEGO',
    spokenAliases: ['protego', 'protecto', 'proteco', 'pro tango', 'protect', 'proteg', 'protigo'],
    category: 'defense',
    element: 'arcane',
    manaCost: 14,
    cooldownSec: 2.1,
    damage: 0,
    travelTimeSec: 0,
    shieldDurationSec: 1.35,
    shieldStrength: 0.85,
    ultGain: 10,
    colorHex: '#60a5fa',
    secondaryHex: '#dbeafe',
    shortEffect: 'Summons an arcane ward barrier',
  },
  aegis: {
    id: 'aegis',
    word: 'AEGIS',
    spokenAliases: ['aegis', 'egis', 'ages', 'ajis', 'agesh', 'eegis', 'aeges'],
    category: 'defense',
    element: 'light',
    manaCost: 22,
    cooldownSec: 3.4,
    damage: 0,
    travelTimeSec: 0,
    shieldDurationSec: 1.75,
    shieldStrength: 1.0,
    ultGain: 12,
    colorHex: '#fbbf24',
    secondaryHex: '#fef3c7',
    shortEffect: 'Heavy golden fortress barrier',
  },
  reflecto: {
    id: 'reflecto',
    word: 'REFLECTO',
    spokenAliases: ['reflecto', 'reflect', 'reflector', 'reflexo', 'reflekt', 'reflect oh'],
    category: 'defense',
    secondaryCategory: 'counter',
    element: 'arcane',
    manaCost: 20,
    cooldownSec: 3.1,
    damage: 0,
    travelTimeSec: 0,
    shieldDurationSec: 0.85,
    shieldStrength: 1.0,
    ultGain: 15,
    colorHex: '#c084fc',
    secondaryHex: '#f8fafc',
    shortEffect: 'Mirrored ward that reflects spells',
  },
  ventus: {
    id: 'ventus',
    word: 'VENTUS',
    spokenAliases: ['ventus', 'ventis', 'vent us', 'ventos', 'vantage', 'wind', 'ventes'],
    category: 'defense',
    element: 'wind',
    manaCost: 14,
    cooldownSec: 2.0,
    damage: 0,
    travelTimeSec: 0,
    shieldDurationSec: 1.25,
    shieldStrength: 0.82,
    ultGain: 10,
    colorHex: '#34d399',
    secondaryHex: '#ccfbf1',
    shortEffect: 'Wind cyclone wall — redirects Fire',
  },
  sanctum: {
    id: 'sanctum',
    word: 'SANCTUM',
    spokenAliases: ['sanctum', 'sanctuary', 'sanktum', 'sanction', 'sanctom'],
    category: 'defense',
    element: 'light',
    manaCost: 24,
    cooldownSec: 3.8,
    damage: 0,
    travelTimeSec: 0,
    shieldDurationSec: 2.2,
    shieldStrength: 0.95,
    ultGain: 13,
    colorHex: '#f59e0b',
    secondaryHex: '#fef9c3',
    shortEffect: 'Full protective arcane dome',
  },

  // === C. DODGE SPELLS ===
  blink: {
    id: 'blink',
    word: 'BLINK',
    spokenAliases: ['blink', 'blinks', 'blank', 'link', 'plink'],
    category: 'dodge',
    element: 'arcane',
    manaCost: 13,
    cooldownSec: 2.2,
    damage: 0,
    travelTimeSec: 0,
    dodgeDurationSec: 0.72,
    ultGain: 9,
    colorHex: '#38bdf8',
    secondaryHex: '#f0f9ff',
    shortEffect: 'Instant short-range teleport evade',
  },
  phase: {
    id: 'phase',
    word: 'PHASE',
    spokenAliases: ['phase', 'faze', 'face', 'phaze', 'fays'],
    category: 'dodge',
    element: 'shadow',
    manaCost: 16,
    cooldownSec: 2.8,
    damage: 0,
    travelTimeSec: 0,
    dodgeDurationSec: 0.92,
    ultGain: 10,
    colorHex: '#818cf8',
    secondaryHex: '#e0e7ff',
    shortEffect: 'Turn spectral & untouchable briefly',
  },
  rapidus: {
    id: 'rapidus',
    word: 'RAPIDUS',
    spokenAliases: ['rapidus', 'rapids', 'rapid us', 'rapid', 'rapidos', 'rapidness'],
    category: 'dodge',
    element: 'wind',
    manaCost: 12,
    cooldownSec: 1.8,
    damage: 0,
    travelTimeSec: 0,
    dodgeDurationSec: 0.65,
    ultGain: 8,
    colorHex: '#2dd4bf',
    secondaryHex: '#f0fdfa',
    shortEffect: 'High-speed lateral wind dash',
  },
  shadow_step: {
    id: 'shadow_step',
    word: 'SHADOW STEP',
    spokenAliases: ['shadow step', 'shadowstep', 'shadow steps', 'step shadow', 'shadow stop'],
    category: 'dodge',
    element: 'shadow',
    manaCost: 18,
    cooldownSec: 3.1,
    damage: 0,
    travelTimeSec: 0,
    dodgeDurationSec: 0.85,
    ultGain: 12,
    colorHex: '#9333ea',
    secondaryHex: '#f5d0fe',
    shortEffect: 'Vanish and reappear flanking enemy',
  },
  levita: {
    id: 'levita',
    word: 'LEVITA',
    spokenAliases: ['levita', 'levitate', 'levitar', 'levida', 'levitas', 'elevator'],
    category: 'dodge',
    element: 'wind',
    manaCost: 13,
    cooldownSec: 2.1,
    damage: 0,
    travelTimeSec: 0,
    dodgeDurationSec: 1.05,
    ultGain: 9,
    colorHex: '#7dd3fc',
    secondaryHex: '#ffffff',
    shortEffect: 'Soar airborne — evades Terra & low bolts',
  },

  // === D. COUNTER SPELLS ===
  reverse: {
    id: 'reverse',
    word: 'REVERSE',
    spokenAliases: ['reverse', 'reverso', 'revert', 'reversing', 'rivers'],
    category: 'counter',
    element: 'arcane',
    manaCost: 19,
    cooldownSec: 3.0,
    damage: 0,
    travelTimeSec: 0,
    shieldDurationSec: 0.72,
    ultGain: 16,
    colorHex: '#f472b6',
    secondaryHex: '#fdf2f8',
    shortEffect: 'Sends incoming spell straight back',
  },
  dispel: {
    id: 'dispel',
    word: 'DISPEL',
    spokenAliases: ['dispel', 'dispell', 'the spell', 'this spell', 'despel', 'cancel'],
    category: 'counter',
    element: 'light',
    manaCost: 16,
    cooldownSec: 2.6,
    damage: 0,
    travelTimeSec: 0,
    ultGain: 13,
    colorHex: '#e2e8f0',
    secondaryHex: '#38bdf8',
    shortEffect: 'Nullifies active enemy spells & wards',
  },
  absorba: {
    id: 'absorba',
    word: 'ABSORBA',
    spokenAliases: ['absorba', 'absorb', 'absorber', 'absorbed', 'absorbah'],
    category: 'counter',
    element: 'arcane',
    manaCost: 12,
    cooldownSec: 3.2,
    damage: 0,
    travelTimeSec: 0,
    shieldDurationSec: 0.78,
    ultGain: 22,
    colorHex: '#10b981',
    secondaryHex: '#a7f3d0',
    shortEffect: 'Absorbs enemy spell into Mana + Ult',
  },
  silencia: {
    id: 'silencia',
    word: 'SILENCIA',
    spokenAliases: ['silencia', 'silence', 'silencio', 'silencer', 'silensia'],
    category: 'counter',
    element: 'shadow',
    manaCost: 22,
    cooldownSec: 4.0,
    damage: 6,
    travelTimeSec: 0.52,
    ultGain: 14,
    colorHex: '#c026d3',
    secondaryHex: '#f5d0fe',
    shortEffect: 'Disrupts enemy casting for 2.5s',
  },

  // === E. ULTIMATE SPELLS (Requires 100% Ultimate Meter) ===
  apocalypsis: {
    id: 'apocalypsis',
    word: 'APOCALYPSIS',
    spokenAliases: ['apocalypsis', 'apocalypse', 'apocalipsis', 'apocalyp'],
    category: 'ultimate',
    element: 'fire',
    manaCost: 30,
    cooldownSec: 4.0,
    damage: 38,
    travelTimeSec: 1.25,
    ultGain: 0,
    colorHex: '#ef4444',
    secondaryHex: '#fbbf24',
    shortEffect: 'Cataclysmic arcane supernova blast',
  },
  infernus: {
    id: 'infernus',
    word: 'INFERNUS',
    spokenAliases: ['infernus', 'inferno', 'infernous', 'infernas'],
    category: 'ultimate',
    element: 'fire',
    manaCost: 30,
    cooldownSec: 4.0,
    damage: 40,
    travelTimeSec: 1.32,
    ultGain: 0,
    colorHex: '#f97316',
    secondaryHex: '#fef08a',
    shortEffect: 'Summons a roaring 3D Fire Dragon',
  },
  tempest: {
    id: 'tempest',
    word: 'TEMPEST',
    spokenAliases: ['tempest', 'tempus', 'tempestuous', 'tem pest'],
    category: 'ultimate',
    element: 'lightning',
    manaCost: 30,
    cooldownSec: 4.0,
    damage: 37,
    travelTimeSec: 0.95,
    ultGain: 0,
    colorHex: '#38bdf8',
    secondaryHex: '#ffffff',
    shortEffect: 'Calls down a massive lightning storm',
  },
  oblivion: {
    id: 'oblivion',
    word: 'OBLIVION',
    spokenAliases: ['oblivion', 'oblivian', 'oblivious', 'a billion'],
    category: 'ultimate',
    element: 'shadow',
    manaCost: 30,
    cooldownSec: 4.0,
    damage: 39,
    travelTimeSec: 1.18,
    ultGain: 0,
    colorHex: '#7e22ce',
    secondaryHex: '#e879f9',
    shortEffect: 'Collapsing dark singularity explosion',
  },
  celestia: {
    id: 'celestia',
    word: 'CELESTIA',
    spokenAliases: ['celestia', 'celestial', 'celeste', 'selestia'],
    category: 'ultimate',
    element: 'light',
    manaCost: 30,
    cooldownSec: 4.0,
    damage: 38,
    travelTimeSec: 1.05,
    ultGain: 0,
    colorHex: '#fde047',
    secondaryHex: '#ffffff',
    shortEffect: 'Heavenly orbital starlight beam',
  },
};

export const SPELL_LIST: SpellSpec[] = Object.values(SPELLS);

export const SPELLS_BY_CATEGORY: Record<SpellCategory, SpellSpec[]> = {
  attack: SPELL_LIST.filter((s) => s.category === 'attack'),
  defense: SPELL_LIST.filter((s) => s.category === 'defense'),
  dodge: SPELL_LIST.filter((s) => s.category === 'dodge'),
  counter: SPELL_LIST.filter((s) => s.category === 'counter' || s.secondaryCategory === 'counter'),
  ultimate: SPELL_LIST.filter((s) => s.category === 'ultimate'),
};

export const SPELL_COMBOS: ComboSpellSpec[] = [
  {
    id: 'firestorm',
    name: 'FIRESTORM',
    firstSpell: 'ignis',
    secondSpell: 'ventus',
    element: 'fire',
    damage: 30,
    travelTimeSec: 1.18,
    colorHex: '#ff6b1a',
    secondaryHex: '#34d399',
    shortEffect: 'IGNIS + VENTUS — Rotating flame tornado',
  },
  {
    id: 'frost_spike',
    name: 'FROST SPIKE',
    firstSpell: 'glacia',
    secondSpell: 'terra',
    element: 'ice',
    damage: 29,
    travelTimeSec: 1.02,
    colorHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    shortEffect: 'GLACIA + TERRA — Erupting crystalline ice spikes',
  },
  {
    id: 'thunder_wave',
    name: 'THUNDER WAVE',
    firstSpell: 'fulgur',
    secondSpell: 'aqua',
    element: 'lightning',
    damage: 31,
    travelTimeSec: 0.85,
    colorHex: '#0ea5e9',
    secondaryHex: '#fde047',
    shortEffect: 'FULGUR + AQUA — Electrified tidal surge',
  },
  {
    id: 'nightfall',
    name: 'NIGHTFALL',
    firstSpell: 'umbra',
    secondSpell: 'blink',
    element: 'shadow',
    damage: 28,
    travelTimeSec: 0.68,
    colorHex: '#a855f7',
    secondaryHex: '#f43f5e',
    shortEffect: 'UMBRA + BLINK — Shadow teleport ambush',
  },
];

export const COMBO_BY_ID: Record<ComboSpellId, ComboSpellSpec> = {
  firestorm: SPELL_COMBOS[0],
  frost_spike: SPELL_COMBOS[1],
  thunder_wave: SPELL_COMBOS[2],
  nightfall: SPELL_COMBOS[3],
};

export function findSpellCombo(prevSpell: SpellId | null, nextSpell: SpellId): ComboSpellSpec | null {
  if (!prevSpell) return null;
  for (const combo of SPELL_COMBOS) {
    if (
      (combo.firstSpell === prevSpell && combo.secondSpell === nextSpell) ||
      (combo.firstSpell === nextSpell && combo.secondSpell === prevSpell)
    ) {
      return combo;
    }
  }
  return null;
}

/**
 * Elemental counter evaluation when incoming attack meets an opponent spell.
 * Returns multiplier applied to incoming attack + counter reason text.
 */
export function evaluateElementalCounter(
  incomingElement: SpellElement,
  defenderElement: SpellElement,
): { mult: number; note: string | null } {
  // Water weakens Fire
  if (incomingElement === 'fire' && defenderElement === 'water') {
    return { mult: 0.45, note: 'Water extinguished Fire!' };
  }
  // Earth absorbs Lightning
  if (incomingElement === 'lightning' && defenderElement === 'earth') {
    return { mult: 0.35, note: 'Earth grounded Lightning!' };
  }
  // Fire melts Ice
  if (incomingElement === 'ice' && defenderElement === 'fire') {
    return { mult: 0.45, note: 'Fire melted Ice!' };
  }
  // Wind redirects Fire
  if (incomingElement === 'fire' && defenderElement === 'wind') {
    return { mult: 0.25, note: 'Wind redirected Fireball!' };
  }
  // Lightning breaks through Wind
  if (incomingElement === 'lightning' && defenderElement === 'wind') {
    return { mult: 1.25, note: 'Lightning shattered Wind!' };
  }
  // Shadow vs Light resonance
  if (
    (incomingElement === 'shadow' && defenderElement === 'light') ||
    (incomingElement === 'light' && defenderElement === 'shadow')
  ) {
    return { mult: 0.6, note: 'Shadow & Light collided!' };
  }
  return { mult: 1.0, note: null };
}

export const MAGIC_CLASSES: Record<MagicClassId, MagicClassSpec> = {
  pyromancer: {
    id: 'pyromancer',
    name: 'Pyromancer',
    specialty: 'Fire Attacks',
    passiveText: '+14% Fire spell damage & faster Ignis ignition',
    signatureSpell: 'ignis',
    ultimateSpell: 'infernus',
    robePrimary: '#7c1d18',
    robeTrim: '#f59e0b',
    staffGlow: '#ff6b1a',
    bonuses: { fireDamageMult: 1.14 },
  },
  cryomancer: {
    id: 'cryomancer',
    name: 'Cryomancer',
    specialty: 'Ice Attacks',
    passiveText: '+14% Ice spell damage & chilling Frost Spike',
    signatureSpell: 'glacia',
    ultimateSpell: 'apocalypsis',
    robePrimary: '#134e6f',
    robeTrim: '#67e8f9',
    staffGlow: '#38bdf8',
    bonuses: { iceDamageMult: 1.14 },
  },
  stormcaller: {
    id: 'stormcaller',
    name: 'Stormcaller',
    specialty: 'Lightning Attacks',
    passiveText: '+12% Lightning speed & +10% Fulgur potency',
    signatureSpell: 'fulgur',
    ultimateSpell: 'tempest',
    robePrimary: '#1e2952',
    robeTrim: '#7dd3fc',
    staffGlow: '#38bdf8',
    bonuses: { lightningSpeedMult: 1.12, lightningDamageMult: 1.1 },
  },
  shadow_mage: {
    id: 'shadow_mage',
    name: 'Shadow Mage',
    specialty: 'Teleport & Deception',
    passiveText: '20% faster Dodge cooldowns & +10% Shadow damage',
    signatureSpell: 'umbra',
    ultimateSpell: 'oblivion',
    robePrimary: '#2a153c',
    robeTrim: '#c084fc',
    staffGlow: '#a855f7',
    bonuses: { dodgeCooldownMult: 0.8, shadowDamageMult: 1.1 },
  },
  arcane_mage: {
    id: 'arcane_mage',
    name: 'Arcane Mage',
    specialty: 'Balanced & Combos',
    passiveText: '+18% Mana regen & +0.8s Spell Combo window',
    signatureSpell: 'protego',
    ultimateSpell: 'celestia',
    robePrimary: '#172554',
    robeTrim: '#fbbf24',
    staffGlow: '#60a5fa',
    bonuses: { manaRegenMult: 1.18, comboWindowBonusSec: 0.8 },
  },
  guardian: {
    id: 'guardian',
    name: 'Guardian',
    specialty: 'Defensive Magic',
    passiveText: '+15% Shield strength & wider Perfect Counter window',
    signatureSpell: 'sanctum',
    ultimateSpell: 'apocalypsis',
    robePrimary: '#1f3a34',
    robeTrim: '#fbbf24',
    staffGlow: '#34d399',
    bonuses: { shieldBonus: 0.15, counterWindowBonusSec: 0.14 },
  },
};

export const MAGIC_CLASS_LIST: MagicClassSpec[] = Object.values(MAGIC_CLASSES);

export const SPELLBOUND_ARENAS: Record<SpellboundArenaId, SpellboundArenaSpec> = {
  forgotten_grasslands: {
    id: 'forgotten_grasslands',
    name: 'The Forgotten Grasslands',
    subtitle: 'Ancient Fantasy Era · Age of Magic',
    description:
      'Vast emerald grassland ringed by distant mountains, ancient stone pillars, broken kingdom ruins, giant trees, and floating magic rocks.',
    accentHex: '#fbbf24',
    skyTopHex: '#3b82c4',
    fogHex: '#b9d8ea',
  },
};

export const SPELLBOUND_ARENA_LIST: SpellboundArenaSpec[] = Object.values(SPELLBOUND_ARENAS);

export interface RankTierSpec {
  tier: RankTierName;
  minRating: number;
  colorHex: string;
}

export const RANK_TIERS: RankTierSpec[] = [
  { tier: 'Bronze', minRating: 0, colorHex: '#cd7f32' },
  { tier: 'Silver', minRating: 1150, colorHex: '#cbd5e1' },
  { tier: 'Gold', minRating: 1350, colorHex: '#fbbf24' },
  { tier: 'Platinum', minRating: 1600, colorHex: '#38bdf8' },
  { tier: 'Diamond', minRating: 1850, colorHex: '#818cf8' },
  { tier: 'Master', minRating: 2150, colorHex: '#e879f9' },
  { tier: 'Grandmaster', minRating: 2500, colorHex: '#f43f5e' },
];

export function getRankForRating(rating: number): RankTierSpec {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (rating >= tier.minRating) current = tier;
  }
  return current;
}

export interface SpellboundLeaderboardEntry {
  playerId: string;
  displayName: string;
  classId: MagicClassId;
  rating: number;
  tier: RankTierName;
  wins: number;
  losses: number;
  clashesWon: number;
  perfectCounters: number;
  updatedAt: number;
}

export interface ActiveProjectileState {
  id: string;
  casterSide: 'left' | 'right';
  castId: AnyCastId;
  word: string;
  element: SpellElement;
  colorHex: string;
  secondaryHex: string;
  damage: number;
  isUltimate: boolean;
  isCombo: boolean;
  isSilence?: boolean;
  progress: number; // 0 (at caster) -> 1 (at target)
  durationSec: number;
  reflected?: boolean;
  clashable: boolean;
  targetX: number; // lateral X lane aimed at when cast so basic attacks can be sidestepped!
}

export interface SpellClashState {
  active: boolean;
  leftWord: string;
  rightWord: string;
  leftElement: SpellElement;
  rightElement: SpellElement;
  leftColorHex: string;
  rightColorHex: string;
  balance: number; // -1 (right wins) .. 0 (center) .. +1 (left wins)
  leftPower: number;
  rightPower: number;
  timeRemainingSec: number;
  maxDurationSec: number;
}

export interface DuelistRuntimeState {
  side: 'left' | 'right';
  displayName: string;
  classId: MagicClassId;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  ultCharge: number; // 0..100
  roundsWon: number;
  // Status effects
  shieldSpell: SpellId | null;
  shieldElement: SpellElement | null;
  shieldStrength: number;
  shieldTimer: number;
  dodgeSpell: SpellId | null;
  dodgeTimer: number;
  silencedTimer: number;
  fizzleTimer: number;
  globalCooldown: number;
  cooldowns: Partial<Record<SpellId, number>>;
  // Combo & Anti-spam tracking
  lastSpellId: SpellId | null;
  lastSpellAtSec: number;
  repeatSpellId: SpellId | null;
  repeatCount: number;
  // Visual pose triggers
  lastCastWord: string | null;
  lastCastTime: number;
  lastHitTime: number;
  offsetX: number; // dynamic dodge lateral/air offset
  offsetY: number;
  offsetZ: number;
  moveX: number; // player-controlled left/right position (-11.5 .. +11.5)
  moveZ: number; // player-controlled forward/backward offset (-7.5 .. +7.5)
}

export interface CombatCallout {
  id: number;
  text: string;
  subtext?: string;
  tone: 'fire' | 'counter' | 'combo' | 'clash' | 'warning' | 'victory';
  side?: 'left' | 'right' | 'center';
  createdAt: number;
}

export interface SpellboundMatchSnapshot {
  phase: 'lobby' | 'countdown' | 'fighting' | 'round_over' | 'match_over';
  mode: 'ai' | 'pvp_online' | 'pvp_private';
  arenaId: SpellboundArenaId;
  roundNumber: number; // 1..3
  roundTimerSec: number;
  countdownSec: number;
  winnerSide: 'left' | 'right' | null;
  roundWinnerSide: 'left' | 'right' | null;
  left: DuelistRuntimeState;
  right: DuelistRuntimeState;
  projectiles: ActiveProjectileState[];
  clash: SpellClashState | null;
  callouts: CombatCallout[];
  lastTimingRating: TimingRating;
  stats: {
    leftSpellsCast: number;
    leftPerfectCounters: number;
    leftCombos: number;
    leftClashesWon: number;
    leftMaxDamageSpell: number;
  };
}

// =========================================================================
// WebSocket Protocol for Live 1v1 Online / Private PvP (/ws/spellbound)
// =========================================================================

export type SpellboundClientWsMessage =
  | {
      type: 'sb:queue_join';
      playerId: string;
      displayName: string;
      classId: MagicClassId;
      arenaId: SpellboundArenaId;
      rating: number;
    }
  | {
      type: 'sb:queue_leave';
    }
  | {
      type: 'sb:room_create';
      playerId: string;
      displayName: string;
      classId: MagicClassId;
      arenaId: SpellboundArenaId;
      rating: number;
    }
  | {
      type: 'sb:room_join';
      roomCode: string;
      playerId: string;
      displayName: string;
      classId: MagicClassId;
      rating: number;
    }
  | {
      type: 'sb:cast';
      spellId: SpellId;
      spokenWord: string;
      confidence: number;
    }
  | {
      type: 'sb:clash_boost';
      power: number;
      spokenWord?: string;
    }
  | {
      type: 'sb:move';
      moveX: number;
      moveZ: number;
    }
  | {
      type: 'sb:rematch';
    }
  | {
      type: 'sb:leave';
    };

export type SpellboundServerWsMessage =
  | {
      type: 'sb:queued';
      position: number;
      onlineCount: number;
    }
  | {
      type: 'sb:room_created';
      roomCode: string;
      arenaId: SpellboundArenaId;
    }
  | {
      type: 'sb:match_found';
      matchId: string;
      yourSide: 'left' | 'right';
      arenaId: SpellboundArenaId;
      opponentName: string;
      opponentClass: MagicClassId;
      opponentRating: number;
    }
  | {
      type: 'sb:state';
      snapshot: SpellboundMatchSnapshot;
      yourSide: 'left' | 'right';
    }
  | {
      type: 'sb:error';
      message: string;
    }
  | {
      type: 'sb:opponent_left';
      message: string;
    };
