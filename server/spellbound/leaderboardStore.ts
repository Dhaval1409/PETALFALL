import fs from 'fs';
import path from 'path';
import {
  MAGIC_CLASSES,
  getRankForRating,
  type MagicClassId,
  type SpellboundLeaderboardEntry,
} from '../../src/types/spellbound';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'spellbound-leaderboard.json');

const VALID_CLASSES = new Set<MagicClassId>(Object.keys(MAGIC_CLASSES) as MagicClassId[]);

const SEED_DUELISTS: SpellboundLeaderboardEntry[] = [
  {
    playerId: 'seed_arch_1',
    displayName: 'Archmage Aurelia',
    classId: 'arcane_mage',
    rating: 2640,
    tier: 'Grandmaster',
    wins: 68,
    losses: 9,
    clashesWon: 29,
    perfectCounters: 112,
    updatedAt: Date.now() - 86400_000,
  },
  {
    playerId: 'seed_arch_2',
    displayName: 'Ignis Lord Kael',
    classId: 'pyromancer',
    rating: 2310,
    tier: 'Master',
    wins: 52,
    losses: 14,
    clashesWon: 24,
    perfectCounters: 79,
    updatedAt: Date.now() - 86400_000,
  },
  {
    playerId: 'seed_arch_3',
    displayName: 'Stormseer Raiden',
    classId: 'stormcaller',
    rating: 1985,
    tier: 'Diamond',
    wins: 41,
    losses: 15,
    clashesWon: 18,
    perfectCounters: 64,
    updatedAt: Date.now() - 86400_000,
  },
  {
    playerId: 'seed_arch_4',
    displayName: 'Umbra Nyx',
    classId: 'shadow_mage',
    rating: 1710,
    tier: 'Platinum',
    wins: 30,
    losses: 13,
    clashesWon: 12,
    perfectCounters: 51,
    updatedAt: Date.now() - 86400_000,
  },
  {
    playerId: 'seed_arch_5',
    displayName: 'Frostweaver Lyra',
    classId: 'cryomancer',
    rating: 1480,
    tier: 'Gold',
    wins: 21,
    losses: 12,
    clashesWon: 9,
    perfectCounters: 38,
    updatedAt: Date.now() - 86400_000,
  },
  {
    playerId: 'seed_arch_6',
    displayName: 'Warden Solarius',
    classId: 'guardian',
    rating: 1260,
    tier: 'Silver',
    wins: 14,
    losses: 11,
    clashesWon: 6,
    perfectCounters: 34,
    updatedAt: Date.now() - 86400_000,
  },
  {
    playerId: 'seed_arch_7',
    displayName: 'Novice Ren',
    classId: 'pyromancer',
    rating: 1040,
    tier: 'Bronze',
    wins: 7,
    losses: 9,
    clashesWon: 2,
    perfectCounters: 14,
    updatedAt: Date.now() - 86400_000,
  },
];

export interface RecordMatchInput {
  playerId: string;
  displayName: string;
  classId: MagicClassId;
  won: boolean;
  opponentRating: number;
  clashesWon: number;
  perfectCounters: number;
}

export class SpellboundLeaderboardStore {
  private entries = new Map<string, SpellboundLeaderboardEntry>();

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as SpellboundLeaderboardEntry[];
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item.playerId === 'string') {
              this.entries.set(item.playerId, {
                ...item,
                tier: getRankForRating(item.rating).tier,
              });
            }
          }
        }
      }
    } catch {
      // Ignore corrupt file and reseed
    }

    if (this.entries.size === 0) {
      for (const seed of SEED_DUELISTS) {
        this.entries.set(seed.playerId, { ...seed });
      }
      this.save();
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(
        STORE_PATH,
        JSON.stringify(Array.from(this.entries.values()), null, 2),
        'utf8',
      );
    } catch {
      // Non-fatal in read-only environments
    }
  }

  public getPlayer(playerId: string): SpellboundLeaderboardEntry | null {
    return this.entries.get(playerId) ?? null;
  }

  public getLeaderboard(limit = 30): SpellboundLeaderboardEntry[] {
    return Array.from(this.entries.values())
      .sort((a, b) => b.rating - a.rating || b.wins - a.wins)
      .slice(0, Math.max(1, Math.min(100, limit)));
  }

  public recordMatch(input: RecordMatchInput): {
    entry: SpellboundLeaderboardEntry;
    ratingDelta: number;
  } {
    const cleanId = input.playerId.trim().slice(0, 64);
    const cleanName = (input.displayName || 'Duelist').trim().slice(0, 28) || 'Duelist';
    const cleanClass: MagicClassId = VALID_CLASSES.has(input.classId)
      ? input.classId
      : 'arcane_mage';

    const existing = this.entries.get(cleanId) ?? {
      playerId: cleanId,
      displayName: cleanName,
      classId: cleanClass,
      rating: 1100,
      tier: getRankForRating(1100).tier,
      wins: 0,
      losses: 0,
      clashesWon: 0,
      perfectCounters: 0,
      updatedAt: Date.now(),
    };

    const oppRating = Math.max(800, Math.min(3000, Number(input.opponentRating) || 1200));
    const expected = 1 / (1 + Math.pow(10, (oppRating - existing.rating) / 400));
    const kFactor = 44;
    const score = input.won ? 1 : 0;
    let delta = Math.round(kFactor * (score - expected));
    if (input.won) delta = Math.max(14, delta);
    else delta = Math.min(-8, delta);

    const nextRating = Math.max(600, Math.min(3500, existing.rating + delta));
    const updated: SpellboundLeaderboardEntry = {
      playerId: cleanId,
      displayName: cleanName,
      classId: cleanClass,
      rating: nextRating,
      tier: getRankForRating(nextRating).tier,
      wins: existing.wins + (input.won ? 1 : 0),
      losses: existing.losses + (input.won ? 0 : 1),
      clashesWon: existing.clashesWon + Math.max(0, Math.min(10, Math.round(input.clashesWon || 0))),
      perfectCounters:
        existing.perfectCounters + Math.max(0, Math.min(30, Math.round(input.perfectCounters || 0))),
      updatedAt: Date.now(),
    };

    this.entries.set(cleanId, updated);
    this.save();
    return { entry: updated, ratingDelta: delta };
  }
}
