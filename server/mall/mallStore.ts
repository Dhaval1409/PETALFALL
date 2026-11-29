import fs from 'fs';
import path from 'path';
import type {
  CashierCustomerOrder,
  CashierDifficulty,
  CashierShiftState,
  MallItem,
  MallPlayerProfileState,
  MallTransactionLog,
} from '../../src/types/mall';
import { DEFAULT_MALL_CATALOG, generateCashierShiftOrders } from './mallCatalog';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const MALL_DATA_FILE = path.resolve(DATA_DIR, 'mall-data.json');

interface PersistedMallDatabase {
  items: MallItem[];
  players: Record<string, MallPlayerProfileState>;
}

interface ActiveShiftRecord {
  playerId: string;
  state: CashierShiftState;
  orders: CashierCustomerOrder[];
  orderStartedAt: number;
}

const DEFAULT_START_PRACTICE_RUPEES = 2500;
const DEFAULT_START_BANK_UPI = 5000;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function computeCashierRank(shiftsCompleted: number): string {
  if (shiftsCompleted >= 15) return 'Grand Mall Manager';
  if (shiftsCompleted >= 8) return 'Senior Head Cashier';
  if (shiftsCompleted >= 4) return 'Pro Counter Cashier';
  if (shiftsCompleted >= 1) return 'Junior Cashier';
  return 'Trainee';
}

function createDefaultPlayerState(playerId: string): MallPlayerProfileState {
  return {
    playerId,
    practiceRupees: DEFAULT_START_PRACTICE_RUPEES,
    bankUpiBalance: DEFAULT_START_BANK_UPI,
    totalSpentRupees: 0,
    totalEarnedRupees: 0,
    completedQuestIds: [],
    completedChallengeIds: [],
    questStreak: 0,
    bestStreak: 0,
    cashierShiftsCompleted: 0,
    cashierRank: 'Trainee',
    purchasedInventory: {},
    recentTransactions: [],
  };
}

/**
 * Persistent server-side store for Sakura Grand Mall:
 * - Item catalog & stock (integer whole Rupees)
 * - Per-player practice ₹ pouch, UPI bank balance, purchased items, quests, shifts & transaction ledger
 * - Active cashier shift sessions (anti-cheat server-tracked order queue)
 */
export class MallStore {
  private db: PersistedMallDatabase;
  private activeShifts = new Map<string, ActiveShiftRecord>();

  constructor() {
    this.db = this.loadFromDisk();
  }

  private loadFromDisk(): PersistedMallDatabase {
    try {
      if (!MALL_DATA_FILE.startsWith(DATA_DIR + path.sep)) {
        return { items: DEFAULT_MALL_CATALOG.map((i) => ({ ...i })), players: {} };
      }
      if (!fs.existsSync(MALL_DATA_FILE)) {
        return { items: DEFAULT_MALL_CATALOG.map((i) => ({ ...i })), players: {} };
      }
      const raw = fs.readFileSync(MALL_DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedMallDatabase>;

      // Merge any newly added default items into existing catalog by ID
      const savedItems = Array.isArray(parsed.items) ? parsed.items : [];
      const itemById = new Map<string, MallItem>();
      for (const def of DEFAULT_MALL_CATALOG) {
        itemById.set(def.id, { ...def });
      }
      for (const s of savedItems) {
        if (s && typeof s.id === 'string' && typeof s.price === 'number' && s.price >= 1) {
          itemById.set(s.id, { ...s, price: Math.round(s.price) });
        }
      }

      const players: Record<string, MallPlayerProfileState> = {};
      if (parsed.players && typeof parsed.players === 'object') {
        for (const [pid, rec] of Object.entries(parsed.players)) {
          if (!pid || !rec || typeof rec !== 'object') continue;
          const base = createDefaultPlayerState(pid);
          players[pid] = {
            ...base,
            ...rec,
            playerId: pid,
            practiceRupees: Math.max(0, Math.round(Number(rec.practiceRupees) || 0)),
            bankUpiBalance: Math.max(0, Math.round(Number(rec.bankUpiBalance) || 0)),
            totalSpentRupees: Math.max(0, Math.round(Number(rec.totalSpentRupees) || 0)),
            totalEarnedRupees: Math.max(0, Math.round(Number(rec.totalEarnedRupees) || 0)),
            completedQuestIds: Array.isArray(rec.completedQuestIds) ? rec.completedQuestIds : [],
            completedChallengeIds: Array.isArray(rec.completedChallengeIds)
              ? rec.completedChallengeIds
              : [],
            questStreak: Math.max(0, Math.round(Number(rec.questStreak) || 0)),
            bestStreak: Math.max(0, Math.round(Number(rec.bestStreak) || 0)),
            cashierShiftsCompleted: Math.max(0, Math.round(Number(rec.cashierShiftsCompleted) || 0)),
            cashierRank: computeCashierRank(Number(rec.cashierShiftsCompleted) || 0),
            purchasedInventory:
              rec.purchasedInventory && typeof rec.purchasedInventory === 'object'
                ? rec.purchasedInventory
                : {},
            recentTransactions: Array.isArray(rec.recentTransactions)
              ? rec.recentTransactions.slice(0, 40)
              : [],
          };
        }
      }

      return {
        items: Array.from(itemById.values()),
        players,
      };
    } catch {
      return { items: DEFAULT_MALL_CATALOG.map((i) => ({ ...i })), players: {} };
    }
  }

  private persist(): void {
    try {
      ensureDataDir();
      if (!MALL_DATA_FILE.startsWith(DATA_DIR + path.sep)) return;
      const tmp = `${MALL_DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), 'utf8');
      fs.renameSync(tmp, MALL_DATA_FILE);
    } catch (err) {
      console.error('[MallStore] Failed to persist mall database:', err);
    }
  }

  public getCatalog(): MallItem[] {
    return this.db.items.map((item) => ({ ...item }));
  }

  public getItemById(id: string): MallItem | undefined {
    return this.db.items.find((i) => i.id === id);
  }

  public addCatalogItem(item: MallItem): MallItem {
    const clean: MallItem = {
      ...item,
      price: Math.max(1, Math.round(item.price)),
      gstPercent: Math.max(0, Math.min(28, Math.round(item.gstPercent))),
      stock: Math.max(1, Math.round(item.stock)),
    };
    const idx = this.db.items.findIndex((x) => x.id === clean.id);
    if (idx >= 0) {
      this.db.items[idx] = clean;
    } else {
      this.db.items.push(clean);
    }
    this.persist();
    return { ...clean };
  }

  public decrementStock(lines: Array<{ itemId: string; qty: number }>): void {
    for (const { itemId, qty } of lines) {
      const item = this.db.items.find((i) => i.id === itemId);
      if (item) {
        // Keep stock auto-replenished when very low so kids can keep practicing
        item.stock = Math.max(5, item.stock - Math.max(0, Math.floor(qty)));
      }
    }
    this.persist();
  }

  public getOrCreatePlayer(playerId: string): MallPlayerProfileState {
    if (!this.db.players[playerId]) {
      this.db.players[playerId] = createDefaultPlayerState(playerId);
      this.persist();
    }
    return this.db.players[playerId];
  }

  public recordTransaction(
    player: MallPlayerProfileState,
    tx: Omit<MallTransactionLog, 'txId' | 'createdAt'>,
  ): MallTransactionLog {
    const full: MallTransactionLog = {
      ...tx,
      amountRupees: Math.round(tx.amountRupees),
      txId: `mtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
    };
    player.recentTransactions = [full, ...player.recentTransactions].slice(0, 40);
    return full;
  }

  public savePlayer(player: MallPlayerProfileState): MallPlayerProfileState {
    player.practiceRupees = Math.max(0, Math.round(player.practiceRupees));
    player.bankUpiBalance = Math.max(0, Math.round(player.bankUpiBalance));
    player.cashierRank = computeCashierRank(player.cashierShiftsCompleted);
    this.db.players[player.playerId] = player;
    this.persist();
    return { ...player };
  }

  // ===================== CASHIER SHIFT MANAGEMENT =====================

  public startCashierShift(playerId: string, difficulty: CashierDifficulty): CashierShiftState {
    const shiftId = `sh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const orders = generateCashierShiftOrders(this.db.items, difficulty, shiftId);
    const state: CashierShiftState = {
      shiftId,
      difficulty,
      startedAt: Date.now(),
      currentIndex: 0,
      totalCustomers: orders.length,
      score: 0,
      accuracyHits: 0,
      servedCount: 0,
      satisfactionAvg: 100,
      earnedRupees: 0,
      penaltiesRupees: 0,
      completed: false,
      currentOrder: orders[0] || null,
    };

    this.activeShifts.set(playerId, {
      playerId,
      state,
      orders,
      orderStartedAt: Date.now(),
    });

    return { ...state };
  }

  public getActiveShiftRecord(playerId: string): ActiveShiftRecord | undefined {
    return this.activeShifts.get(playerId);
  }

  public clearActiveShift(playerId: string): void {
    this.activeShifts.delete(playerId);
  }
}
