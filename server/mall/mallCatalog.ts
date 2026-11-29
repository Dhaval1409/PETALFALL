import type {
  CashierCustomerOrder,
  CashierDifficulty,
  DenomTrayMap,
  MallItem,
} from '../../src/types/mall';
import {
  computeOptimalChange,
  computeWholeRupeeBill,
  createEmptyDenomTray,
  PRACTICE_CURRENCY_TOKENS,
  sumDenomTray,
} from '../../src/types/mall';

/**
 * Default 35-item realistic Indian-priced catalog for Sakura Grand Mall.
 * Every price is an exact whole Rupee integer (₹10 to ₹5,000) across 7 departments & 3 floors.
 */
export const DEFAULT_MALL_CATALOG: MallItem[] = [
  // ===================== FLOOR 0: GROCERY (किराना) =====================
  {
    id: 'groc_biscuit',
    nameEn: 'Golden Glucose Biscuit',
    nameHi: 'ग्लूकोज़ बिस्किट पैक',
    department: 'grocery',
    floor: 0,
    price: 10,
    gstPercent: 5,
    unitLabel: '100g Pack',
    emoji: '🍪',
    colorHex: '#f59e0b',
    stock: 150,
    shelfIndex: 0,
  },
  {
    id: 'groc_milk',
    nameEn: 'Fresh Toned Milk',
    nameHi: 'ताज़ा दूध पैकेट',
    department: 'grocery',
    floor: 0,
    price: 32,
    gstPercent: 0,
    unitLabel: '500ml',
    emoji: '🥛',
    colorHex: '#f8fafc',
    stock: 120,
    shelfIndex: 1,
  },
  {
    id: 'groc_bread',
    nameEn: 'Whole Wheat Bread',
    nameHi: 'आटा ब्रेड लोफ़',
    department: 'grocery',
    floor: 0,
    price: 45,
    gstPercent: 0,
    unitLabel: '400g Loaf',
    emoji: '🍞',
    colorHex: '#d97706',
    stock: 90,
    shelfIndex: 2,
  },
  {
    id: 'groc_rice',
    nameEn: 'Royal Basmati Rice',
    nameHi: 'बासमती चावल 1kg',
    department: 'grocery',
    floor: 0,
    price: 125,
    gstPercent: 5,
    unitLabel: '1 kg Bag',
    emoji: '🍚',
    colorHex: '#fef3c7',
    stock: 80,
    shelfIndex: 3,
  },
  {
    id: 'groc_apples',
    nameEn: 'Shimla Red Apples',
    nameHi: 'शिमला सेब 1kg',
    department: 'grocery',
    floor: 0,
    price: 160,
    gstPercent: 0,
    unitLabel: '1 kg Pack',
    emoji: '🍎',
    colorHex: '#dc2626',
    stock: 75,
    shelfIndex: 4,
  },
  {
    id: 'groc_tea',
    nameEn: 'Assam Masala Chai Patti',
    nameHi: 'असम चाय पत्ती',
    department: 'grocery',
    floor: 0,
    price: 210,
    gstPercent: 5,
    unitLabel: '500g Box',
    emoji: '🫖',
    colorHex: '#92400e',
    stock: 65,
    shelfIndex: 5,
  },

  // ===================== FLOOR 0: PHARMACY (मेडिकल) =====================
  {
    id: 'pharm_bandaid',
    nameEn: 'First-Aid Bandage Strip',
    nameHi: 'बैंड-एड पट्टी पैक',
    department: 'pharmacy',
    floor: 0,
    price: 25,
    gstPercent: 5,
    unitLabel: '10 Strips',
    emoji: '🩹',
    colorHex: '#fb7185',
    stock: 110,
    shelfIndex: 0,
  },
  {
    id: 'pharm_soap',
    nameEn: 'Herbal Antiseptic Soap',
    nameHi: 'हर्बल एंटीसेप्टिक साबुन',
    department: 'pharmacy',
    floor: 0,
    price: 42,
    gstPercent: 12,
    unitLabel: '125g Bar',
    emoji: '🧼',
    colorHex: '#22c55e',
    stock: 100,
    shelfIndex: 1,
  },
  {
    id: 'pharm_sanitizer',
    nameEn: 'Pocket Hand Sanitizer',
    nameHi: 'हैंड सैनिटाइज़र',
    department: 'pharmacy',
    floor: 0,
    price: 68,
    gstPercent: 12,
    unitLabel: '100ml',
    emoji: '🧴',
    colorHex: '#38bdf8',
    stock: 95,
    shelfIndex: 2,
  },
  {
    id: 'pharm_vitc',
    nameEn: 'Vitamin C Chewables',
    nameHi: 'विटामिन सी टैबलेट',
    department: 'pharmacy',
    floor: 0,
    price: 135,
    gstPercent: 12,
    unitLabel: '30 Tabs',
    emoji: '🍊',
    colorHex: '#fb923c',
    stock: 70,
    shelfIndex: 3,
  },
  {
    id: 'pharm_thermo',
    nameEn: 'Digital Thermometer',
    nameHi: 'डिजिटल थर्मामीटर',
    department: 'pharmacy',
    floor: 0,
    price: 290,
    gstPercent: 12,
    unitLabel: '1 Unit',
    emoji: '🌡️',
    colorHex: '#e2e8f0',
    stock: 45,
    shelfIndex: 4,
  },

  // ===================== FLOOR 0: STATIONERY (स्टेशनरी) =====================
  {
    id: 'stat_pen',
    nameEn: 'Smooth Blue Gel Pen',
    nameHi: 'ब्लू जेल पेन',
    department: 'stationery',
    floor: 0,
    price: 15,
    gstPercent: 12,
    unitLabel: '1 Pen',
    emoji: '🖊️',
    colorHex: '#2563eb',
    stock: 180,
    shelfIndex: 0,
  },
  {
    id: 'stat_notebook',
    nameEn: 'Classmate Ruled Notebook',
    nameHi: 'रजिस्टर कॉपी (180 पेज)',
    department: 'stationery',
    floor: 0,
    price: 55,
    gstPercent: 0,
    unitLabel: '180 Pages',
    emoji: '📓',
    colorHex: '#facc15',
    stock: 140,
    shelfIndex: 1,
  },
  {
    id: 'stat_geometry',
    nameEn: 'Pro Geometry Box',
    nameHi: 'ज्योमेट्री बॉक्स',
    department: 'stationery',
    floor: 0,
    price: 145,
    gstPercent: 12,
    unitLabel: 'Metal Case',
    emoji: '📐',
    colorHex: '#0ea5e9',
    stock: 80,
    shelfIndex: 2,
  },
  {
    id: 'stat_colors',
    nameEn: '24-Shade Art Sketch Set',
    nameHi: '24 रंगों का स्केच सेट',
    department: 'stationery',
    floor: 0,
    price: 190,
    gstPercent: 12,
    unitLabel: '24 Colors',
    emoji: '🎨',
    colorHex: '#ec4899',
    stock: 60,
    shelfIndex: 3,
  },
  {
    id: 'stat_bag',
    nameEn: 'Sakura School Backpack',
    nameHi: 'स्कूल बैगपैक',
    department: 'stationery',
    floor: 0,
    price: 650,
    gstPercent: 18,
    unitLabel: '28L Bag',
    emoji: '🎒',
    colorHex: '#7c3aed',
    stock: 40,
    shelfIndex: 4,
  },

  // ===================== FLOOR 1: CLOTHING (कपड़े) =====================
  {
    id: 'cloth_cap',
    nameEn: 'Sakura Street Cap',
    nameHi: 'सकुरा स्ट्रीट कैप',
    department: 'clothing',
    floor: 1,
    price: 199,
    gstPercent: 5,
    unitLabel: 'Free Size',
    emoji: '🧢',
    colorHex: '#3b82f6',
    stock: 70,
    shelfIndex: 0,
  },
  {
    id: 'cloth_tshirt',
    nameEn: 'Cotton Graphic T-Shirt',
    nameHi: 'कॉटन टी-शर्ट',
    department: 'clothing',
    floor: 1,
    price: 349,
    gstPercent: 5,
    unitLabel: '100% Cotton',
    emoji: '👕',
    colorHex: '#f43f5e',
    stock: 85,
    shelfIndex: 1,
  },
  {
    id: 'cloth_kurta',
    nameEn: 'Festive Linen Kurta',
    nameHi: 'फ़ेस्टिव लिनन कुर्ता',
    department: 'clothing',
    floor: 1,
    price: 799,
    gstPercent: 5,
    unitLabel: 'Handloom',
    emoji: '👘',
    colorHex: '#f59e0b',
    stock: 50,
    shelfIndex: 2,
  },
  {
    id: 'cloth_sneakers',
    nameEn: 'Cloud Walk Sneakers',
    nameHi: 'स्पोर्ट्स जूते (स्नीकर्स)',
    department: 'clothing',
    floor: 1,
    price: 1299,
    gstPercent: 12,
    unitLabel: '1 Pair',
    emoji: '👟',
    colorHex: '#10b981',
    stock: 45,
    shelfIndex: 3,
  },
  {
    id: 'cloth_jacket',
    nameEn: 'Indigo Denim Jacket',
    nameHi: 'डेनिम जैकेट',
    department: 'clothing',
    floor: 1,
    price: 1850,
    gstPercent: 12,
    unitLabel: 'Premium Fit',
    emoji: '🧥',
    colorHex: '#1d4ed8',
    stock: 35,
    shelfIndex: 4,
  },

  // ===================== FLOOR 1: TOYS (खिलौने) =====================
  {
    id: 'toy_cube',
    nameEn: 'Speed 3x3 Puzzle Cube',
    nameHi: 'मैजिक पज़ल क्यूब',
    department: 'toys',
    floor: 1,
    price: 99,
    gstPercent: 12,
    unitLabel: '3x3 Cube',
    emoji: '🧊',
    colorHex: '#f97316',
    stock: 90,
    shelfIndex: 0,
  },
  {
    id: 'toy_plush',
    nameEn: 'Sakura Shiba Plushie',
    nameHi: 'सकुरा टेडी प्लश',
    department: 'toys',
    floor: 1,
    price: 275,
    gstPercent: 12,
    unitLabel: '30cm Soft',
    emoji: '🧸',
    colorHex: '#f472b6',
    stock: 65,
    shelfIndex: 1,
  },
  {
    id: 'toy_chess',
    nameEn: 'Magnetic Chess Board',
    nameHi: 'मैग्नेटिक शतरंज बोर्ड',
    department: 'toys',
    floor: 1,
    price: 420,
    gstPercent: 12,
    unitLabel: 'Foldable',
    emoji: '♟️',
    colorHex: '#475569',
    stock: 50,
    shelfIndex: 2,
  },
  {
    id: 'toy_rc_car',
    nameEn: 'Turbo Drift RC Car',
    nameHi: 'रिमोट कंट्रोल रेस कार',
    department: 'toys',
    floor: 1,
    price: 950,
    gstPercent: 18,
    unitLabel: '2.4GHz RC',
    emoji: '🏎️',
    colorHex: '#ef4444',
    stock: 35,
    shelfIndex: 3,
  },

  // ===================== FLOOR 1: ELECTRONICS (इलेक्ट्रॉनिक्स) =====================
  {
    id: 'elec_cable',
    nameEn: 'Fast USB-C Braided Cable',
    nameHi: 'फ़ास्ट चार्जिंग केबल',
    department: 'electronics',
    floor: 1,
    price: 199,
    gstPercent: 18,
    unitLabel: '1.5m 65W',
    emoji: '🔌',
    colorHex: '#06b6d4',
    stock: 95,
    shelfIndex: 0,
  },
  {
    id: 'elec_mouse',
    nameEn: 'Silent Wireless Mouse',
    nameHi: 'वायरलेस माउस',
    department: 'electronics',
    floor: 1,
    price: 699,
    gstPercent: 18,
    unitLabel: 'Dual Mode',
    emoji: '🖱️',
    colorHex: '#6366f1',
    stock: 60,
    shelfIndex: 1,
  },
  {
    id: 'elec_powerbank',
    nameEn: '10000mAh Power Bank',
    nameHi: 'पावर बैंक 10000mAh',
    department: 'electronics',
    floor: 1,
    price: 1199,
    gstPercent: 18,
    unitLabel: '22.5W Fast',
    emoji: '🔋',
    colorHex: '#0f172a',
    stock: 45,
    shelfIndex: 2,
  },
  {
    id: 'elec_watch',
    nameEn: 'AMOLED Smart Watch',
    nameHi: 'स्मार्ट वॉच',
    department: 'electronics',
    floor: 1,
    price: 2499,
    gstPercent: 18,
    unitLabel: 'BT Calling',
    emoji: '⌚',
    colorHex: '#334155',
    stock: 30,
    shelfIndex: 3,
  },
  {
    id: 'elec_headphones',
    nameEn: 'Studio ANC Headphones',
    nameHi: 'स्टूडियो हेडफ़ोन (ANC)',
    department: 'electronics',
    floor: 1,
    price: 5000,
    gstPercent: 18,
    unitLabel: 'Hi-Res Audio',
    emoji: '🎧',
    colorHex: '#1e1b4b',
    stock: 20,
    shelfIndex: 4,
  },

  // ===================== FLOOR 2: FOOD COURT (फ़ूड कोर्ट) =====================
  {
    id: 'food_chai',
    nameEn: 'Kulhad Masala Chai',
    nameHi: 'कुल्हड़ मसाला चाय',
    department: 'foodcourt',
    floor: 2,
    price: 20,
    gstPercent: 5,
    unitLabel: '1 Kulhad',
    emoji: '☕',
    colorHex: '#b45309',
    stock: 200,
    shelfIndex: 0,
  },
  {
    id: 'food_samosa',
    nameEn: 'Crispy Samosa Plate (2pc)',
    nameHi: 'गरमा-गरम समोसा प्लेट',
    department: 'foodcourt',
    floor: 2,
    price: 40,
    gstPercent: 5,
    unitLabel: '2 Pieces',
    emoji: '🥟',
    colorHex: '#eab308',
    stock: 180,
    shelfIndex: 1,
  },
  {
    id: 'food_dosa',
    nameEn: 'Butter Masala Dosa',
    nameHi: 'बटर मसाला डोसा',
    department: 'foodcourt',
    floor: 2,
    price: 110,
    gstPercent: 5,
    unitLabel: 'With Sambar',
    emoji: '🥞',
    colorHex: '#ca8a04',
    stock: 120,
    shelfIndex: 2,
  },
  {
    id: 'food_ramen',
    nameEn: 'Sakura Veg Ramen Bowl',
    nameHi: 'सकुरा रेमन बाउल',
    department: 'foodcourt',
    floor: 2,
    price: 185,
    gstPercent: 5,
    unitLabel: 'Hot Bowl',
    emoji: '🍜',
    colorHex: '#e11d48',
    stock: 90,
    shelfIndex: 3,
  },
  {
    id: 'food_thali',
    nameEn: 'Royal Paneer Biryani Combo',
    nameHi: 'शाही पनीर बिरयानी कॉम्बो',
    department: 'foodcourt',
    floor: 2,
    price: 245,
    gstPercent: 5,
    unitLabel: 'With Raita',
    emoji: '🍛',
    colorHex: '#ea580c',
    stock: 80,
    shelfIndex: 4,
  },
];

const NPC_CUSTOMERS = [
  { name: 'Aarav Sharma', color: '#38bdf8', hi: 'नमस्ते! जल्दी बिल बना दीजिए।', en: 'Hello! Please scan my trolley.' },
  { name: 'Priya Patel', color: '#f472b6', hi: 'भैया, सही चेंज गिनकर देना!', en: 'Please count the exact change!' },
  { name: 'Rohan Verma', color: '#22c55e', hi: 'ऑफ़िस के लिए लेट हो रहा हूँ!', en: 'In a bit of a hurry today!' },
  { name: 'Ananya Iyer', color: '#a855f7', hi: 'क्या इस पर कूपन लगेगा?', en: 'Does my discount coupon apply?' },
  { name: 'Kabir Mehta', color: '#f59e0b', hi: 'सारा सामान पैक कर दीजिए।', en: 'Please bill all my items.' },
  { name: 'Meera Joshi', color: '#14b8a6', hi: 'बच्चों के लिए शॉपिंग की है!', en: 'Picked up treats for the family!' },
  { name: 'Vikram Nair', color: '#6366f1', hi: 'ये लीजिए पैसे, चेक कर लीजिए।', en: 'Here is my payment, please check.' },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates realistic customer-tendered notes/coins exceeding or matching `billTotal`.
 */
function buildCustomerTender(billTotal: number, difficulty: CashierDifficulty): DenomTrayMap {
  const tray = createEmptyDenomTray();
  if (billTotal <= 0) return tray;

  // Easy: clean single large note or tidy round tender
  if (difficulty === 'easy') {
    const cleanTargets = [50, 100, 200, 500, 1000];
    const target = cleanTargets.find((n) => n >= billTotal) || Math.ceil(billTotal / 500) * 500;
    const optimal = computeOptimalChange(target);
    return optimal.tray;
  }

  // Medium / Hard: realistic Indian cash payments (e.g., ₹500 for ₹347, or ₹500 + ₹100)
  let target: number;
  if (billTotal <= 100) {
    target = Math.random() < 0.5 ? 100 : 200;
  } else if (billTotal <= 200) {
    target = Math.random() < 0.55 ? 200 : 500;
  } else if (billTotal <= 500) {
    target = 500;
  } else {
    target = Math.ceil(billTotal / 500) * 500;
    if (target === billTotal && Math.random() < 0.6) {
      target += 100;
    }
  }
  const opt = computeOptimalChange(target);
  // Make sure tendered >= billTotal
  if (sumDenomTray(opt.tray) < billTotal) {
    tray.note_500 = Math.ceil(billTotal / 500);
    return tray;
  }
  return opt.tray;
}

/**
 * Generates a full 5-customer server-authoritative Cashier Shift queue.
 */
export function generateCashierShiftOrders(
  catalog: MallItem[],
  difficulty: CashierDifficulty,
  shiftId: string,
): CashierCustomerOrder[] {
  const totalCustomers = 5;
  const affordableEasy = catalog.filter((i) => i.price <= 200 && i.price % 5 === 0);
  const affordableMed = catalog.filter((i) => i.price <= 800);
  const pool =
    difficulty === 'easy'
      ? affordableEasy.length >= 4
        ? affordableEasy
        : catalog
      : difficulty === 'medium'
        ? affordableMed.length >= 5
          ? affordableMed
          : catalog
        : catalog;

  const orders: CashierCustomerOrder[] = [];

  for (let idx = 0; idx < totalCustomers; idx++) {
    const npc = NPC_CUSTOMERS[(idx + randInt(0, NPC_CUSTOMERS.length - 1)) % NPC_CUSTOMERS.length];
    const itemVariety =
      difficulty === 'easy' ? randInt(1, 2) : difficulty === 'medium' ? randInt(2, 3) : randInt(2, 4);

    const chosen: Array<{ item: MallItem; qty: number }> = [];
    const usedIds = new Set<string>();

    for (let k = 0; k < itemVariety; k++) {
      let candidate = pickRandom(pool);
      let tries = 0;
      while (usedIds.has(candidate.id) && tries < 10) {
        candidate = pickRandom(pool);
        tries++;
      }
      usedIds.add(candidate.id);
      const qty = difficulty === 'easy' ? randInt(1, 2) : randInt(1, 3);
      chosen.push({ item: candidate, qty });
    }

    // Apply coupons / GST on Medium & Hard
    const includeGst = difficulty === 'hard' && idx >= 1;
    let couponCode: string | null = null;
    const previewSub = chosen.reduce((acc, c) => acc + c.item.price * c.qty, 0);
    if (difficulty === 'medium' && idx === 3 && previewSub >= 100) {
      couponCode = 'SAKURA10';
    } else if (difficulty === 'hard' && idx === 2 && previewSub >= 200) {
      couponCode = 'STUDENT15';
    } else if (difficulty === 'hard' && idx === 4 && previewSub >= 500) {
      couponCode = 'MALL20';
    }

    const bill = computeWholeRupeeBill(chosen, couponCode, includeGst);

    // UPI confirmation appears on Medium (1 customer) and Hard (1-2 customers)
    const isUpi =
      (difficulty === 'medium' && idx === 2) ||
      (difficulty === 'hard' && idx === 1);

    const paymentMethod: 'cash' | 'upi' = isUpi ? 'upi' : 'cash';
    const tenderedTray =
      paymentMethod === 'cash'
        ? buildCustomerTender(bill.total, difficulty)
        : createEmptyDenomTray();
    const tenderedAmount =
      paymentMethod === 'cash' ? sumDenomTray(tenderedTray) : bill.total;
    const expectedChange =
      paymentMethod === 'cash' ? Math.max(0, tenderedAmount - bill.total) : 0;

    // Hard special scenario: "Chhutta nahi hai" (e.g. ₹100 or ₹50 or ₹20 out of stock in cash drawer!)
    let blockedChangeTokens: string[] = [];
    let blockedNoticeEn: string | undefined;
    let blockedNoticeHi: string | undefined;
    if (difficulty === 'hard' && paymentMethod === 'cash' && idx === 3 && expectedChange >= 20) {
      // Pick a denomination that would normally be used, but still solvable with smaller notes/coins
      const standard = computeOptimalChange(expectedChange);
      if ((standard.tray.note_50 || 0) > 0) {
        blockedChangeTokens = ['note_50'];
        blockedNoticeEn = 'Cash Drawer Alert: ₹50 notes are OUT OF STOCK! Make change using other notes/coins.';
        blockedNoticeHi = 'छुट्टा अलर्ट: गल्ले में ₹50 के नोट ख़त्म हैं! दूसरे नोट/सिक्कों से चेंज दें।';
      } else if ((standard.tray.note_20 || 0) > 0) {
        blockedChangeTokens = ['note_20'];
        blockedNoticeEn = 'Cash Drawer Alert: ₹20 notes are OUT OF STOCK! Use ₹10 notes or coins instead.';
        blockedNoticeHi = 'छुट्टा अलर्ट: ₹20 के नोट ख़त्म हैं! ₹10 या सिक्कों से चेंज बनाएं।';
      } else if ((standard.tray.note_10 || 0) > 0) {
        blockedChangeTokens = ['note_10'];
        blockedNoticeEn = 'Cash Drawer Alert: ₹10 notes are OUT OF STOCK! Use ₹10 or ₹5 coins instead.';
        blockedNoticeHi = 'छुट्टा अलर्ट: ₹10 के नोट ख़त्म हैं! ₹10 या ₹5 के सिक्के इस्तेमाल करें।';
      }
    }

    const upiRefId =
      paymentMethod === 'upi'
        ? `UPI${randInt(100000, 999999)}SKR`
        : undefined;

    orders.push({
      orderId: `${shiftId}_c${idx + 1}`,
      customerIndex: idx,
      totalCustomers,
      customerName: npc.name,
      customerAvatarColor: npc.color,
      dialogueEn:
        paymentMethod === 'upi'
          ? `Paying exact ₹${bill.total} via UPI! Please verify receipt.`
          : npc.en,
      dialogueHi:
        paymentMethod === 'upi'
          ? `मैं UPI से ठीक ₹${bill.total} भेज रहा हूँ, कृपया कन्फ़र्म करें!`
          : npc.hi,
      items: chosen.map(({ item, qty }) => ({
        itemId: item.id,
        nameEn: item.nameEn,
        nameHi: item.nameHi,
        emoji: item.emoji,
        unitPrice: item.price,
        qty,
        gstPercent: item.gstPercent,
      })),
      couponCode: bill.couponApplied,
      includeGst,
      paymentMethod,
      tenderedTray,
      tenderedAmount,
      blockedChangeTokens,
      blockedNoticeEn,
      blockedNoticeHi,
      subtotal: bill.subtotal,
      discountAmount: bill.discountAmount,
      gstAmount: bill.gstAmount,
      billTotal: bill.total,
      expectedChange,
      upiRefId,
    });
  }

  return orders;
}

export function sanitizeDenomTray(raw: unknown): DenomTrayMap {
  const clean = createEmptyDenomTray();
  if (!raw || typeof raw !== 'object') return clean;
  const obj = raw as Record<string, unknown>;
  for (const token of PRACTICE_CURRENCY_TOKENS) {
    const v = Number(obj[token.id]);
    if (Number.isFinite(v) && v > 0) {
      clean[token.id] = Math.min(200, Math.floor(v));
    }
  }
  return clean;
}
