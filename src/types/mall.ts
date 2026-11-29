/**
 * Sakura Grand Mall — Shared Types, Whole-Rupee Currency Math, Catalog & Quests.
 *
 * STRICT CURRENCY RULE:
 * - Every price, discount, GST, bill, change, salary, and wallet amount is an
 *   EXACT WHOLE INTEGER in Indian Rupees (₹). Zero decimals, no paise.
 * - Notes: ₹10, ₹20, ₹50, ₹100, ₹200, ₹500
 * - Coins: ₹1, ₹2, ₹5, ₹10
 */

export const RUPEE_NOTES = [500, 200, 100, 50, 20, 10] as const;
export const RUPEE_COINS = [10, 5, 2, 1] as const;
export const ALL_DENOM_VALUES = [500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

export type RupeeNoteValue = (typeof RUPEE_NOTES)[number];
export type RupeeCoinValue = (typeof RUPEE_COINS)[number];
export type RupeeDenomValue = (typeof ALL_DENOM_VALUES)[number];

export type DenomKind = 'note' | 'coin';

export interface DenomToken {
  id: string; // e.g. 'note_500', 'coin_10'
  kind: DenomKind;
  value: number; // exact whole rupee integer
  labelEn: string;
  labelHi: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  motif: string;
}

/**
 * Stylized original "Practice Money / Sakura Mall" currency designs.
 * Distinct game-art palettes & Sakura Mall motifs (not reproductions of real currency).
 */
export const PRACTICE_CURRENCY_TOKENS: DenomToken[] = [
  {
    id: 'note_500',
    kind: 'note',
    value: 500,
    labelEn: '₹500 Note',
    labelHi: '₹500 का नोट',
    primaryColor: '#5c6b5e',
    secondaryColor: '#90a393',
    accentColor: '#e9f2ea',
    motif: 'Sakura Grand Arch',
  },
  {
    id: 'note_200',
    kind: 'note',
    value: 200,
    labelEn: '₹200 Note',
    labelHi: '₹200 का नोट',
    primaryColor: '#d97706',
    secondaryColor: '#fbbf24',
    accentColor: '#fffbeb',
    motif: 'Golden Lantern Dome',
  },
  {
    id: 'note_100',
    kind: 'note',
    value: 100,
    labelEn: '₹100 Note',
    labelHi: '₹100 का नोट',
    primaryColor: '#7c3aed',
    secondaryColor: '#a78bfa',
    accentColor: '#f5f3ff',
    motif: 'Blossom Atrium',
  },
  {
    id: 'note_50',
    kind: 'note',
    value: 50,
    labelEn: '₹50 Note',
    labelHi: '₹50 का नोट',
    primaryColor: '#0891b2',
    secondaryColor: '#22d3ee',
    accentColor: '#ecfeff',
    motif: 'Sky Fountain',
  },
  {
    id: 'note_20',
    kind: 'note',
    value: 20,
    labelEn: '₹20 Note',
    labelHi: '₹20 का नोट',
    primaryColor: '#65a30d',
    secondaryColor: '#a3e635',
    accentColor: '#f7fee7',
    motif: 'Garden Pavilion',
  },
  {
    id: 'note_10',
    kind: 'note',
    value: 10,
    labelEn: '₹10 Note',
    labelHi: '₹10 का नोट',
    primaryColor: '#92400e',
    secondaryColor: '#d97706',
    accentColor: '#fef3c7',
    motif: 'Sakura Leaf Emblem',
  },
  {
    id: 'coin_10',
    kind: 'coin',
    value: 10,
    labelEn: '₹10 Coin',
    labelHi: '₹10 का सिक्का',
    primaryColor: '#eab308',
    secondaryColor: '#cbd5e1',
    accentColor: '#fef9c3',
    motif: 'Bi-Metal Star',
  },
  {
    id: 'coin_5',
    kind: 'coin',
    value: 5,
    labelEn: '₹5 Coin',
    labelHi: '₹5 का सिक्का',
    primaryColor: '#d97706',
    secondaryColor: '#fde68a',
    accentColor: '#fffbeb',
    motif: 'Golden Petal',
  },
  {
    id: 'coin_2',
    kind: 'coin',
    value: 2,
    labelEn: '₹2 Coin',
    labelHi: '₹2 का सिक्का',
    primaryColor: '#94a3b8',
    secondaryColor: '#e2e8f0',
    accentColor: '#f8fafc',
    motif: 'Silver Blossom',
  },
  {
    id: 'coin_1',
    kind: 'coin',
    value: 1,
    labelEn: '₹1 Coin',
    labelHi: '₹1 का सिक्का',
    primaryColor: '#64748b',
    secondaryColor: '#cbd5e1',
    accentColor: '#f1f5f9',
    motif: 'Classic Coin',
  },
];

export type DenomTrayMap = Record<string, number>; // token.id -> non-negative integer count

export function createEmptyDenomTray(): DenomTrayMap {
  const map: DenomTrayMap = {};
  for (const t of PRACTICE_CURRENCY_TOKENS) {
    map[t.id] = 0;
  }
  return map;
}

export function sumDenomTray(tray: DenomTrayMap): number {
  let total = 0;
  for (const t of PRACTICE_CURRENCY_TOKENS) {
    const count = Math.max(0, Math.floor(Number(tray[t.id]) || 0));
    total += count * t.value;
  }
  return Math.round(total);
}

export function countDenomPieces(tray: DenomTrayMap): number {
  let count = 0;
  for (const t of PRACTICE_CURRENCY_TOKENS) {
    count += Math.max(0, Math.floor(Number(tray[t.id]) || 0));
  }
  return count;
}

export function formatRupees(amount: number): string {
  const whole = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = whole < 0 ? '-' : '';
  return `${sign}₹${Math.abs(whole).toLocaleString('en-IN')}`;
}

export function formatDenomBreakdown(tray: DenomTrayMap): string {
  const parts: string[] = [];
  for (const t of PRACTICE_CURRENCY_TOKENS) {
    const c = Math.max(0, Math.floor(Number(tray[t.id]) || 0));
    if (c > 0) {
      parts.push(c === 1 ? `₹${t.value}` : `₹${t.value}×${c}`);
    }
  }
  return parts.length > 0 ? parts.join(' + ') : '₹0';
}

/**
 * Computes minimum notes/coins combination for an exact integer Rupee change amount.
 * Optionally excludes unavailable denominations (e.g. "Chhutta nahi hai" hard cashier scenario!).
 */
export function computeOptimalChange(
  amount: number,
  blockedTokenIds: string[] = [],
): { tray: DenomTrayMap; pieces: number; exact: boolean } {
  const blocked = new Set(blockedTokenIds);
  let remaining = Math.max(0, Math.round(amount));
  const tray = createEmptyDenomTray();

  // Prefer notes over coin_10 when ₹10 is needed, unless note_10 is blocked.
  const ordered = PRACTICE_CURRENCY_TOKENS.filter((t) => !blocked.has(t.id));
  for (const token of ordered) {
    if (remaining >= token.value) {
      const count = Math.floor(remaining / token.value);
      tray[token.id] = count;
      remaining -= count * token.value;
    }
  }

  return {
    tray,
    pieces: countDenomPieces(tray),
    exact: remaining === 0,
  };
}

export type MallDepartmentId =
  | 'grocery'
  | 'pharmacy'
  | 'stationery'
  | 'clothing'
  | 'toys'
  | 'electronics'
  | 'foodcourt';

export interface MallDepartmentMeta {
  id: MallDepartmentId;
  floor: 0 | 1 | 2;
  nameEn: string;
  nameHi: string;
  colorHex: string;
  signColor: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  description: string;
}

export const MALL_FLOOR_HEIGHT = 10.0;

export const MALL_DEPARTMENTS: MallDepartmentMeta[] = [
  {
    id: 'grocery',
    floor: 0,
    nameEn: 'Fresh Grocery',
    nameHi: 'किराना व सब्ज़ी',
    colorHex: '#15803d',
    signColor: 0x15803d,
    x: -44,
    z: -24,
    width: 34,
    depth: 32,
    description: 'Hypermarket essentials, biscuits, rice, milk, fruits & snacks (₹10–₹350)',
  },
  {
    id: 'pharmacy',
    floor: 0,
    nameEn: 'Sakura Pharmacy',
    nameHi: 'मेडिकल स्टोर',
    colorHex: '#0369a1',
    signColor: 0x0369a1,
    x: 44,
    z: -24,
    width: 34,
    depth: 30,
    description: 'First-aid, vitamins, sanitizer & wellness care (₹25–₹390)',
  },
  {
    id: 'stationery',
    floor: 0,
    nameEn: 'Study & Stationery',
    nameHi: 'स्टेशनरी व किताबें',
    colorHex: '#b45309',
    signColor: 0xb45309,
    x: 44,
    z: 18,
    width: 34,
    depth: 30,
    description: 'Notebooks, pens, geometry box & school bags (₹15–₹650)',
  },
  {
    id: 'clothing',
    floor: 1,
    nameEn: 'Sakura Fashion',
    nameHi: 'कपड़े व फ़ैशन',
    colorHex: '#be185d',
    signColor: 0xbe185d,
    x: -44,
    z: -14,
    width: 34,
    depth: 42,
    description: 'Kurtas, T-shirts, sneakers & denim jackets (₹199–₹1,999)',
  },
  {
    id: 'toys',
    floor: 1,
    nameEn: 'Toy Planet',
    nameHi: 'खिलौनों की दुनिया',
    colorHex: '#c2410c',
    signColor: 0xc2410c,
    x: 44,
    z: 18,
    width: 34,
    depth: 30,
    description: 'Puzzles, plushies, RC cars & board games (₹99–₹1,450)',
  },
  {
    id: 'electronics',
    floor: 1,
    nameEn: 'Electro Hub',
    nameHi: 'इलेक्ट्रॉनिक्स',
    colorHex: '#4338ca',
    signColor: 0x4338ca,
    x: 44,
    z: -24,
    width: 34,
    depth: 32,
    description: 'Earbuds, powerbanks, smart watches & ₹5,000 headphones',
  },
  {
    id: 'foodcourt',
    floor: 2,
    nameEn: 'Sky Food Court',
    nameHi: 'फ़ूड कोर्ट',
    colorHex: '#be123c',
    signColor: 0xbe123c,
    x: 0,
    z: -34,
    width: 78,
    depth: 26,
    description: 'Masala chai, samosa, dosa, biryani, ramen & ice cream (₹15–₹280)',
  },
];

export interface MallItem {
  id: string;
  nameEn: string;
  nameHi: string;
  department: MallDepartmentId;
  floor: 0 | 1 | 2;
  price: number; // Exact whole rupees (₹)
  gstPercent: number; // Whole integer % (0, 5, 12, 18)
  unitLabel: string;
  emoji: string;
  colorHex: string;
  stock: number;
  shelfIndex: number; // 0..5 placement inside department
}

export interface MallCoupon {
  code: string;
  labelEn: string;
  labelHi: string;
  discountPercent: number; // integer %
  minSubtotal: number; // integer ₹
  maxDiscount: number; // integer ₹
}

export const MALL_COUPONS: MallCoupon[] = [
  {
    code: 'SAKURA10',
    labelEn: '10% Off (Min ₹100)',
    labelHi: '10% छूट (न्यूनतम ₹100)',
    discountPercent: 10,
    minSubtotal: 100,
    maxDiscount: 300,
  },
  {
    code: 'MALL20',
    labelEn: '20% Off (Min ₹500)',
    labelHi: '20% छूट (न्यूनतम ₹500)',
    discountPercent: 20,
    minSubtotal: 500,
    maxDiscount: 800,
  },
  {
    code: 'STUDENT15',
    labelEn: '15% Off (Min ₹200)',
    labelHi: '15% छूट (न्यूनतम ₹200)',
    discountPercent: 15,
    minSubtotal: 200,
    maxDiscount: 400,
  },
];

export interface CartLineInput {
  itemId: string;
  qty: number;
}

export interface ComputedBill {
  subtotal: number;
  discountAmount: number;
  gstAmount: number;
  total: number;
  couponApplied: string | null;
  itemCount: number;
}

/**
 * Pure whole-rupee bill calculator shared between client preview and server verification.
 * Every intermediate discount & GST value rounds to the nearest whole Rupee (`Math.round`).
 */
export function computeWholeRupeeBill(
  lines: Array<{ item: MallItem; qty: number }>,
  couponCode?: string | null,
  includeGst = false,
): ComputedBill {
  let subtotal = 0;
  let itemCount = 0;
  let rawGst = 0;

  for (const { item, qty } of lines) {
    const safeQty = Math.max(0, Math.min(50, Math.floor(qty)));
    if (safeQty <= 0) continue;
    const lineTotal = Math.round(item.price) * safeQty;
    subtotal += lineTotal;
    itemCount += safeQty;
    if (includeGst && item.gstPercent > 0) {
      rawGst += Math.round((lineTotal * item.gstPercent) / 100);
    }
  }

  let discountAmount = 0;
  let couponApplied: string | null = null;
  if (couponCode) {
    const clean = couponCode.trim().toUpperCase();
    const coupon = MALL_COUPONS.find((c) => c.code === clean);
    if (coupon && subtotal >= coupon.minSubtotal) {
      discountAmount = Math.min(
        coupon.maxDiscount,
        Math.round((subtotal * coupon.discountPercent) / 100),
      );
      couponApplied = coupon.code;
    }
  }

  const taxable = Math.max(0, subtotal - discountAmount);
  // If discount applied, scale GST proportionally and round to nearest whole Rupee
  const gstAmount =
    includeGst && subtotal > 0 ? Math.round((rawGst * taxable) / subtotal) : 0;
  const total = Math.max(0, Math.round(taxable + gstAmount));

  return {
    subtotal,
    discountAmount,
    gstAmount,
    total,
    couponApplied,
    itemCount,
  };
}

export type MallPaymentMethod = 'cash' | 'upi' | 'card';

export interface BudgetChallenge {
  id: string;
  titleEn: string;
  titleHi: string;
  descriptionEn: string;
  descriptionHi: string;
  maxBudget: number; // integer ₹
  minItems: number;
  requiredDepartment?: MallDepartmentId;
  rewardRupees: number; // Practice ₹ reward
  rewardGold: number; // Sakura wallet Gold
  rewardTokens: number; // Sakura Event Tokens
}

export const MALL_BUDGET_CHALLENGES: BudgetChallenge[] = [
  {
    id: 'weekly_500',
    titleEn: 'Weekly Groceries in ₹500',
    titleHi: '₹500 में हफ़्ते का सामान',
    descriptionEn: 'Buy at least 4 Grocery items with total bill ≤ ₹500.',
    descriptionHi: 'किराना से कम से कम 4 सामान ₹500 के अंदर खरीदें।',
    maxBudget: 500,
    minItems: 4,
    requiredDepartment: 'grocery',
    rewardRupees: 150,
    rewardGold: 250,
    rewardTokens: 15,
  },
  {
    id: 'three_in_200',
    titleEn: '3 Items Under ₹200',
    titleHi: '₹200 में 3 चीज़ें',
    descriptionEn: 'Pick any 3 items across the mall keeping total bill ≤ ₹200.',
    descriptionHi: 'मॉल से कोई भी 3 चीज़ें कुल ₹200 के अंदर खरीदें।',
    maxBudget: 200,
    minItems: 3,
    rewardRupees: 100,
    rewardGold: 180,
    rewardTokens: 10,
  },
  {
    id: 'student_kit_400',
    titleEn: 'Student Kit Under ₹400',
    titleHi: '₹400 में स्कूल किट',
    descriptionEn: 'Buy at least 3 Stationery items with total bill ≤ ₹400.',
    descriptionHi: 'स्टेशनरी से कम से कम 3 सामान ₹400 के अंदर खरीदें।',
    maxBudget: 400,
    minItems: 3,
    requiredDepartment: 'stationery',
    rewardRupees: 140,
    rewardGold: 220,
    rewardTokens: 12,
  },
  {
    id: 'food_feast_300',
    titleEn: 'Food Court Feast in ₹300',
    titleHi: '₹300 में फ़ूड कोर्ट पार्टी',
    descriptionEn: 'Order at least 3 Food Court dishes within ₹300.',
    descriptionHi: 'फ़ूड कोर्ट से कम से कम 3 व्यंजन ₹300 के अंदर ऑर्डर करें।',
    maxBudget: 300,
    minItems: 3,
    requiredDepartment: 'foodcourt',
    rewardRupees: 120,
    rewardGold: 200,
    rewardTokens: 12,
  },
];

export type QuestDifficulty = 'easy' | 'medium' | 'hard';
export type QuestAnswerMode = 'number' | 'choice' | 'tray';

export interface MoneyQuest {
  id: string;
  level: QuestDifficulty;
  mode: QuestAnswerMode;
  titleEn: string;
  titleHi: string;
  promptEn: string;
  promptHi: string;
  choices?: Array<{ id: string; labelEn: string; labelHi: string }>;
  expectedAnswer: string; // integer string like "175" or choice id like "pack_b"
  hintEn: string;
  hintHi: string;
  explanationEn: string;
  explanationHi: string;
  rewardRupees: number;
  rewardGold: number;
  rewardTokens: number;
  rewardShards: number;
}

export const MALL_MONEY_QUESTS: MoneyQuest[] = [
  // EASY — Round numbers, counting notes/coins, basic totals
  {
    id: 'easy_count_175',
    level: 'easy',
    mode: 'tray',
    titleEn: 'Count & Build ₹175',
    titleHi: '₹175 गिनकर बनाओ',
    promptEn: 'Build exactly ₹175 using Practice Notes & Coins (example: ₹100 + ₹50 + ₹20 + ₹5).',
    promptHi: 'नोट और सिक्कों से ठीक ₹175 बनाओ (जैसे: ₹100 + ₹50 + ₹20 + ₹5)।',
    expectedAnswer: '175',
    hintEn: 'Start with ₹100, then add ₹50 (= ₹150), then ₹20 (= ₹170), then ₹5!',
    hintHi: 'पहले ₹100 लो, फिर ₹50 (= ₹150), फिर ₹20 (= ₹170), और ₹5 का सिक्का जोड़ो!',
    explanationEn: '₹100 + ₹50 + ₹20 + ₹5 = ₹175. Always start with the largest note that fits!',
    explanationHi: '₹100 + ₹50 + ₹20 + ₹5 = ₹175। हमेशा सबसे बड़े नोट से गिनना शुरू करें!',
    rewardRupees: 80,
    rewardGold: 120,
    rewardTokens: 8,
    rewardShards: 2,
  },
  {
    id: 'easy_snack_total',
    level: 'easy',
    mode: 'number',
    titleEn: 'Canteen Snack Bill',
    titleHi: 'नाश्ते का कुल बिल',
    promptEn: 'You buy 2 Biscuit Packs (₹10 each), 1 Mango Juice (₹30), and 1 Samosa Plate (₹40). What is the total bill in ₹?',
    promptHi: 'आपने 2 बिस्किट (₹10 प्रत्येक), 1 मैंगो जूस (₹30), और 1 समोसा प्लेट (₹40) ली। कुल बिल कितने ₹ हुआ?',
    expectedAnswer: '90',
    hintEn: '2 × ₹10 = ₹20. Now add ₹20 + ₹30 + ₹40.',
    hintHi: '2 × ₹10 = ₹20। अब ₹20 + ₹30 + ₹40 जोड़ें।',
    explanationEn: '₹20 (biscuits) + ₹30 (juice) + ₹40 (samosa) = ₹90.',
    explanationHi: '₹20 (बिस्किट) + ₹30 (जूस) + ₹40 (समोसा) = ₹90।',
    rewardRupees: 80,
    rewardGold: 120,
    rewardTokens: 8,
    rewardShards: 2,
  },
  {
    id: 'easy_change_100',
    level: 'easy',
    mode: 'tray',
    titleEn: 'Simple Change from ₹100',
    titleHi: '₹100 से बचे पैसे (चेंज)',
    promptEn: 'Your stationery bill is ₹65. You hand the shopkeeper a ₹100 note. Place the exact change you should get back!',
    promptHi: 'स्टेशनरी का बिल ₹65 है। आपने ₹100 का नोट दिया। आपको कितने ₹ वापस मिलने चाहिए? ट्रे में रखो!',
    expectedAnswer: '35',
    hintEn: 'Subtract ₹65 from ₹100: 100 - 65 = 35.',
    hintHi: '₹100 में से ₹65 घटाएं: 100 - 65 = 35।',
    explanationEn: '₹100 - ₹65 = ₹35 (₹20 + ₹10 + ₹5). Checking change protects your money!',
    explanationHi: '₹100 - ₹65 = ₹35 (₹20 + ₹10 + ₹5)। हमेशा वापस मिले पैसे गिनें!',
    rewardRupees: 90,
    rewardGold: 140,
    rewardTokens: 10,
    rewardShards: 2,
  },
  {
    id: 'easy_count_coins',
    level: 'easy',
    mode: 'number',
    titleEn: 'Pocket Change Count',
    titleHi: 'जेब के सिक्के गिनो',
    promptEn: 'In your pocket you have: three ₹10 coins, two ₹5 coins, four ₹2 coins, and three ₹1 coins. Total ₹?',
    promptHi: 'आपकी जेब में तीन ₹10 के सिक्के, दो ₹5 के सिक्के, चार ₹2 के सिक्के और तीन ₹1 के सिक्के हैं। कुल ₹ कितने हैं?',
    expectedAnswer: '51',
    hintEn: '(3×10) + (2×5) + (4×2) + (3×1) = 30 + 10 + 8 + 3.',
    hintHi: '(3×10) + (2×5) + (4×2) + (3×1) = 30 + 10 + 8 + 3 जोड़ें।',
    explanationEn: '₹30 + ₹10 + ₹8 + ₹3 = ₹51.',
    explanationHi: '₹30 + ₹10 + ₹8 + ₹3 = ₹51।',
    rewardRupees: 90,
    rewardGold: 140,
    rewardTokens: 10,
    rewardShards: 2,
  },

  // MEDIUM — Exact change, percentage discounts, "Kaunsa pack sasta hai?"
  {
    id: 'med_change_347',
    level: 'medium',
    mode: 'tray',
    titleEn: 'Cashier Classic: ₹500 − ₹347',
    titleHi: 'कैशियर चैलेंज: ₹500 − ₹347',
    promptEn: 'Bill is ₹347 and customer gave ₹500. Build the exact change in the tray!',
    promptHi: 'बिल ₹347 है और ग्राहक ने ₹500 दिए। ट्रे में ठीक वापस देने वाला चेंज बनाओ!',
    expectedAnswer: '153',
    hintEn: 'Count up from 347: +3 = 350, +50 = 400, +100 = 500 → total ₹153!',
    hintHi: '347 से आगे गिनें: +3 = 350, +50 = 400, +100 = 500 → कुल ₹153!',
    explanationEn: '₹500 - ₹347 = ₹153 = ₹100 + ₹50 + ₹2 + ₹1 (only 4 pieces!).',
    explanationHi: '₹500 - ₹347 = ₹153 = ₹100 + ₹50 + ₹2 + ₹1 (सिर्फ़ 4 नोट/सिक्के!)।',
    rewardRupees: 140,
    rewardGold: 220,
    rewardTokens: 14,
    rewardShards: 4,
  },
  {
    id: 'med_discount_20',
    level: 'medium',
    mode: 'number',
    titleEn: '20% Fashion Sale',
    titleHi: 'कपड़ों पर 20% छूट (डिस्काउंट)',
    promptEn: 'A Cotton Hoodie costs ₹600 with a 20% festival discount. What is the final price in ₹?',
    promptHi: 'एक हुडी की कीमत ₹600 है और उस पर 20% छूट है। छूट के बाद कितने ₹ देने होंगे?',
    expectedAnswer: '480',
    hintEn: '10% of 600 is ₹60, so 20% is ₹120. Subtract ₹120 from ₹600.',
    hintHi: '600 का 10% = ₹60, तो 20% = ₹120। अब 600 − 120 घटाएं।',
    explanationEn: '20% of ₹600 = ₹120 off. Final price = ₹600 − ₹120 = ₹480.',
    explanationHi: '₹600 पर 20% छूट = ₹120 कम। अंतिम दाम = ₹600 − ₹120 = ₹480।',
    rewardRupees: 150,
    rewardGold: 240,
    rewardTokens: 15,
    rewardShards: 4,
  },
  {
    id: 'med_cheaper_pack',
    level: 'medium',
    mode: 'choice',
    titleEn: 'Kaunsa Pack Sasta Hai? (Best Value)',
    titleHi: 'कौन-सा पैक सस्ता है?',
    promptEn: 'Compare Grocery Biscuit Packs: Pack A has 4 packs for ₹48, Pack B has 6 packs for ₹66, Pack C has 2 packs for ₹26. Which pack gives the cheapest price per biscuit pack?',
    promptHi: 'तुलना करें: पैक A में 4 पैकेट ₹48 के, पैक B में 6 पैकेट ₹66 के, पैक C में 2 पैकेट ₹26 के। प्रति पैकेट कौन-सा सबसे सस्ता है?',
    choices: [
      { id: 'pack_a', labelEn: 'Pack A (4 for ₹48)', labelHi: 'पैक A (4 पैकेट ₹48)' },
      { id: 'pack_b', labelEn: 'Pack B (6 for ₹66)', labelHi: 'पैक B (6 पैकेट ₹66)' },
      { id: 'pack_c', labelEn: 'Pack C (2 for ₹26)', labelHi: 'पैक C (2 पैकेट ₹26)' },
    ],
    expectedAnswer: 'pack_b',
    hintEn: 'Divide price by quantity: A = 48÷4, B = 66÷6, C = 26÷2.',
    hintHi: 'कुल दाम को संख्या से भाग दें: A = 48÷4, B = 66÷6, C = 26÷2।',
    explanationEn: 'Pack A = ₹12/pack, Pack B = ₹11/pack (Cheapest!), Pack C = ₹13/pack.',
    explanationHi: 'पैक A = ₹12/पैकेट, पैक B = ₹11/पैकेट (सबसे सस्ता!), पैक C = ₹13/पैकेट।',
    rewardRupees: 150,
    rewardGold: 240,
    rewardTokens: 15,
    rewardShards: 4,
  },
  {
    id: 'med_discount_round',
    level: 'medium',
    mode: 'number',
    titleEn: 'Nearest Whole Rupee Discount',
    titleHi: 'नज़दीकी पूरे रुपये में छूट',
    promptEn: 'A Toy Car costs ₹245 with 10% off (discount rounded to nearest whole ₹). What is the payable bill?',
    promptHi: 'एक खिलौना कार ₹245 की है और 10% छूट है (छूट नज़दीकी पूरे ₹ में राउंड होगी)। कुल कितना देना होगा?',
    expectedAnswer: '220',
    hintEn: '10% of 245 is 24.5 → rounds to ₹25 off. Now 245 − 25 = ?',
    hintHi: '245 का 10% = 24.5 → राउंड होकर ₹25 छूट। अब 245 − 25 निकालें।',
    explanationEn: 'Math.round(24.5) = ₹25 discount. Payable = ₹245 − ₹25 = ₹220.',
    explanationHi: '24.5 का राउंड = ₹25 छूट। देय बिल = ₹245 − ₹25 = ₹220।',
    rewardRupees: 160,
    rewardGold: 260,
    rewardTokens: 16,
    rewardShards: 5,
  },

  // HARD — GST rounding, coupons + multi-item bills, smart payment comparisons
  {
    id: 'hard_gst_electronics',
    level: 'hard',
    mode: 'number',
    titleEn: 'Electronics + 18% GST',
    titleHi: 'इलेक्ट्रॉनिक्स बिल + 18% GST',
    promptEn: 'Wireless Mouse costs ₹800 and 18% GST applies. What is the final whole-rupee bill?',
    promptHi: 'वायरलेस माउस ₹800 का है और 18% GST लगता है। पूरा बिल कितने ₹ होगा?',
    expectedAnswer: '944',
    hintEn: '18% of 800 = (800 × 18) ÷ 100 = ₹144 GST. Add ₹800 + ₹144.',
    hintHi: '800 का 18% = (800 × 18) ÷ 100 = ₹144 GST। अब ₹800 + ₹144 जोड़ें।',
    explanationEn: 'GST = ₹144. Final bill = ₹800 + ₹144 = ₹944.',
    explanationHi: 'GST = ₹144। कुल बिल = ₹800 + ₹144 = ₹944।',
    rewardRupees: 240,
    rewardGold: 360,
    rewardTokens: 22,
    rewardShards: 8,
  },
  {
    id: 'hard_coupon_gst_multi',
    level: 'hard',
    mode: 'number',
    titleEn: 'Multi-Item + Coupon + 5% GST',
    titleHi: 'कई सामान + कूपन + 5% GST',
    promptEn: 'You buy 2 T-Shirts (₹300 each) + 1 Cap (₹200) = ₹800. You apply SAKURA10 (10% off), then 5% GST is added on the discounted amount. Final bill in ₹?',
    promptHi: '2 टी-शर्ट (₹300 प्रत्येक) + 1 कैप (₹200) = ₹800। पहले SAKURA10 (10% छूट) लगा, फिर बचे दाम पर 5% GST जुड़ा। अंतिम बिल ₹?',
    expectedAnswer: '756',
    hintEn: 'Step 1: ₹800 − 10% (₹80) = ₹720. Step 2: 5% of ₹720 = ₹36. Step 3: ₹720 + ₹36.',
    hintHi: 'चरण 1: ₹800 − ₹80 = ₹720। चरण 2: ₹720 का 5% = ₹36। चरण 3: ₹720 + ₹36।',
    explanationEn: 'After 10% coupon: ₹720. Plus 5% GST (₹36) = ₹756 exact whole rupees!',
    explanationHi: '10% कूपन के बाद ₹720। 5% GST (₹36) जोड़कर = ₹756।',
    rewardRupees: 280,
    rewardGold: 420,
    rewardTokens: 25,
    rewardShards: 10,
  },
  {
    id: 'hard_change_combo_1000',
    level: 'hard',
    mode: 'tray',
    titleEn: 'Big Order Change (₹1000 − ₹632)',
    titleHi: 'बड़े बिल का चेंज (₹1000 − ₹632)',
    promptEn: 'Customer buys groceries & medicine worth ₹632 and pays two ₹500 notes (₹1,000). Place the exact ₹368 change in the tray!',
    promptHi: 'ग्राहक का बिल ₹632 है और उसने दो ₹500 के नोट (₹1,000) दिए। ट्रे में ठीक चेंज रखो!',
    expectedAnswer: '368',
    hintEn: '1000 − 632 = 368 → ₹200 + ₹100 + ₹50 + ₹10 + ₹5 + ₹2 + ₹1.',
    hintHi: '1000 − 632 = 368 → ₹200 + ₹100 + ₹50 + ₹10 + ₹5 + ₹2 + ₹1।',
    explanationEn: '₹1,000 − ₹632 = ₹368! Using ₹200 + ₹100 + ₹50 + ₹10 + ₹5 + ₹2 + ₹1 uses only 7 pieces.',
    explanationHi: '₹1,000 − ₹632 = ₹368! सिर्फ़ 7 नोट/सिक्कों में सही चेंज बन गया।',
    rewardRupees: 260,
    rewardGold: 400,
    rewardTokens: 24,
    rewardShards: 9,
  },
  {
    id: 'hard_payment_mode_choice',
    level: 'hard',
    mode: 'choice',
    titleEn: 'Smart Payment Choice (Cash vs UPI vs Card)',
    titleHi: 'सही पेमेंट तरीका चुनें (Cash / UPI / Card)',
    promptEn: 'Your bill is ₹487. You only have one ₹500 note, and the cashier says "Chhutta nahi hai (No small change available)". What is the fastest exact way to pay ₹487 without needing change?',
    promptHi: 'आपका बिल ₹487 है। आपके पास सिर्फ़ ₹500 का नोट है और कैशियर के पास छुट्टे नहीं हैं। बिना चेंज के ठीक ₹487 देने का सबसे तेज़ तरीका क्या है?',
    choices: [
      { id: 'upi', labelEn: 'Pay exact ₹487 via UPI / Card', labelHi: 'UPI या कार्ड से ठीक ₹487 दें' },
      { id: 'overpay', labelEn: 'Give ₹500 and leave ₹13', labelHi: '₹500 देकर ₹13 छोड़ दें' },
      { id: 'wait', labelEn: 'Cancel all groceries', labelHi: 'सारा सामान कैंसल कर दें' },
    ],
    expectedAnswer: 'upi',
    hintEn: 'Digital payments like UPI and Card transfer the exact rupee amount immediately!',
    hintHi: 'UPI और कार्ड से ठीक उतना ही रुपया कटता है, छुट्टे की ज़रूरत नहीं पड़ती!',
    explanationEn: 'UPI & Card pay exact ₹487 instantly with zero change hassle, while Cash is great when you have exact notes/coins.',
    explanationHi: 'UPI और कार्ड से ठीक ₹487 तुरंत ट्रांसफर हो जाते हैं—छुट्टे की परेशानी नहीं होती!',
    rewardRupees: 220,
    rewardGold: 350,
    rewardTokens: 20,
    rewardShards: 7,
  },
];

// ============================================================================
// CASHIER JOB TYPES
// ============================================================================

export type CashierDifficulty = 'easy' | 'medium' | 'hard';

export interface CashierCustomerOrder {
  orderId: string;
  customerIndex: number; // 0..4
  totalCustomers: number;
  customerName: string;
  customerAvatarColor: string;
  dialogueEn: string;
  dialogueHi: string;
  items: Array<{
    itemId: string;
    nameEn: string;
    nameHi: string;
    emoji: string;
    unitPrice: number;
    qty: number;
    gstPercent: number;
  }>;
  couponCode: string | null;
  includeGst: boolean;
  paymentMethod: 'cash' | 'upi';
  tenderedTray: DenomTrayMap; // Empty for UPI
  tenderedAmount: number;
  blockedChangeTokens: string[]; // Non-empty in "chhutta nahi hai" hard scenario!
  blockedNoticeEn?: string;
  blockedNoticeHi?: string;
  // Server also sends computed breakdown after scanning or for verification display
  subtotal: number;
  discountAmount: number;
  gstAmount: number;
  billTotal: number;
  expectedChange: number;
  upiRefId?: string;
}

export interface CashierShiftState {
  shiftId: string;
  difficulty: CashierDifficulty;
  startedAt: number;
  currentIndex: number;
  totalCustomers: number;
  score: number;
  accuracyHits: number;
  servedCount: number;
  satisfactionAvg: number; // 0..100
  earnedRupees: number;
  penaltiesRupees: number;
  completed: boolean;
  currentOrder: CashierCustomerOrder | null;
}

export interface CashierServeResult {
  ok: boolean;
  correct: boolean;
  optimalCombo: boolean;
  expectedChange: number;
  givenChange: number;
  optimalBreakdownText: string;
  salaryEarned: number;
  bonusEarned: number;
  penaltyDeducted: number;
  satisfactionDelta: number;
  feedbackEn: string;
  feedbackHi: string;
  shift: CashierShiftState;
  walletRewards?: {
    gold: number;
    eventTokens: number;
    shards: number;
  };
}

export interface MallTransactionLog {
  txId: string;
  type: 'shopping' | 'cashier_pay' | 'cashier_penalty' | 'quest_reward' | 'challenge_reward' | 'practice_refill';
  paymentMethod: MallPaymentMethod | 'reward';
  amountRupees: number; // signed whole integer (+ earn, - spend)
  summary: string;
  createdAt: number;
}

export interface MallPlayerProfileState {
  playerId: string;
  practiceRupees: number; // Separate practice Indian Rupee balance (whole integer ₹)
  bankUpiBalance: number; // Separate practice UPI/Card bank balance (whole integer ₹)
  totalSpentRupees: number;
  totalEarnedRupees: number;
  completedQuestIds: string[];
  completedChallengeIds: string[];
  questStreak: number;
  bestStreak: number;
  cashierShiftsCompleted: number;
  cashierRank: string;
  purchasedInventory: Record<string, number>; // itemId -> owned count
  recentTransactions: MallTransactionLog[];
}

// ============================================================================
// MULTIPLAYER PRESENCE TYPES (/ws/mall)
// ============================================================================

export interface MallRemotePlayer {
  playerId: string;
  displayName: string;
  floor: 0 | 1 | 2;
  x: number;
  y: number;
  z: number;
  yaw: number;
  outfitId: string;
  bodyType: 'boy' | 'girl';
  activity: 'browsing' | 'shopping' | 'cashier' | 'learning';
}

export type MallClientWsMessage =
  | {
      type: 'mall:join';
      playerId: string;
      displayName: string;
      floor: 0 | 1 | 2;
      x: number;
      y: number;
      z: number;
      yaw: number;
      outfitId: string;
      bodyType: 'boy' | 'girl';
    }
  | {
      type: 'mall:pos';
      floor: 0 | 1 | 2;
      x: number;
      y: number;
      z: number;
      yaw: number;
      activity: 'browsing' | 'shopping' | 'cashier' | 'learning';
    };

export type MallServerWsMessage = {
  type: 'mall:players';
  players: MallRemotePlayer[];
};
