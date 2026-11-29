import {
  DEFAULT_MALL_CATALOG,
  generateCashierShiftOrders,
  sanitizeDenomTray,
} from '../../server/mall/mallCatalog';
import {
  computeOptimalChange,
  computeWholeRupeeBill,
  countDenomPieces,
  formatDenomBreakdown,
  MALL_BUDGET_CHALLENGES,
  MALL_MONEY_QUESTS,
  sumDenomTray,
  type CashierCustomerOrder,
  type CashierDifficulty,
  type CashierServeResult,
  type CashierShiftState,
  type DenomTrayMap,
  type MallItem,
  type MallPaymentMethod,
  type MallPlayerProfileState,
  type MallTransactionLog,
} from '../types/mall';

const LOCAL_MALL_PROFILE_KEY = 'sakura-mall-local-profile-v1';

interface LocalShiftRecord {
  state: CashierShiftState;
  orders: CashierCustomerOrder[];
  orderStartedAt: number;
}

let activeLocalShift: LocalShiftRecord | null = null;

function computeCashierRank(shifts: number): string {
  if (shifts >= 25) return 'Grand Mall Manager';
  if (shifts >= 12) return 'Senior Cashier';
  if (shifts >= 5) return 'Express Lane Pro';
  if (shifts >= 1) return 'Junior Cashier';
  return 'Trainee';
}

function createDefaultProfile(playerId: string): MallPlayerProfileState {
  return {
    playerId,
    practiceRupees: 2500,
    bankUpiBalance: 5000,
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

function loadLocalProfile(playerId: string): MallPlayerProfileState {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_MALL_PROFILE_KEY}:${playerId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MallPlayerProfileState>;
      const base = createDefaultProfile(playerId);
      return {
        ...base,
        ...parsed,
        playerId,
        practiceRupees: Number.isFinite(parsed.practiceRupees) ? Math.max(0, Math.round(parsed.practiceRupees!)) : base.practiceRupees,
        bankUpiBalance: Number.isFinite(parsed.bankUpiBalance) ? Math.max(0, Math.round(parsed.bankUpiBalance!)) : base.bankUpiBalance,
        completedQuestIds: Array.isArray(parsed.completedQuestIds) ? parsed.completedQuestIds : [],
        completedChallengeIds: Array.isArray(parsed.completedChallengeIds) ? parsed.completedChallengeIds : [],
        purchasedInventory: parsed.purchasedInventory && typeof parsed.purchasedInventory === 'object' ? parsed.purchasedInventory : {},
        recentTransactions: Array.isArray(parsed.recentTransactions) ? parsed.recentTransactions.slice(0, 30) : [],
        cashierRank: computeCashierRank(Number(parsed.cashierShiftsCompleted) || 0),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return createDefaultProfile(playerId);
}

function saveLocalProfile(profile: MallPlayerProfileState): MallPlayerProfileState {
  profile.cashierRank = computeCashierRank(profile.cashierShiftsCompleted);
  try {
    window.localStorage.setItem(
      `${LOCAL_MALL_PROFILE_KEY}:${profile.playerId}`,
      JSON.stringify(profile),
    );
  } catch {
    // Ignore quota errors
  }
  return { ...profile };
}

function recordTx(
  profile: MallPlayerProfileState,
  tx: Omit<MallTransactionLog, 'txId' | 'createdAt'>,
): void {
  profile.recentTransactions.unshift({
    ...tx,
    txId: `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  });
  if (profile.recentTransactions.length > 30) {
    profile.recentTransactions.length = 30;
  }
}

export function localGetCatalog(): MallItem[] {
  return DEFAULT_MALL_CATALOG.map((item) => ({ ...item }));
}

export function localGetState(playerId: string): {
  profile: MallPlayerProfileState;
  activeShift: CashierShiftState | null;
} {
  return {
    profile: loadLocalProfile(playerId),
    activeShift: activeLocalShift ? { ...activeLocalShift.state } : null,
  };
}

export function localStartCashierShift(
  playerId: string,
  difficulty: CashierDifficulty,
): CashierShiftState {
  // Ensure profile exists
  saveLocalProfile(loadLocalProfile(playerId));
  const shiftId = `shift_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const orders = generateCashierShiftOrders(DEFAULT_MALL_CATALOG, difficulty, shiftId);
  const state: CashierShiftState = {
    shiftId,
    difficulty,
    startedAt: Date.now(),
    totalCustomers: orders.length,
    servedCount: 0,
    accuracyHits: 0,
    score: 0,
    earnedRupees: 0,
    penaltiesRupees: 0,
    satisfactionAvg: 90,
    completed: false,
    currentIndex: 0,
    currentOrder: orders[0] ?? null,
  };
  activeLocalShift = {
    state,
    orders,
    orderStartedAt: Date.now(),
  };
  return { ...state };
}

export function localServeCashierOrder(
  playerId: string,
  payload: {
    orderId: string;
    changeTray?: DenomTrayMap;
    upiConfirmed?: boolean;
    upiVerifiedAmount?: number;
  },
): (CashierServeResult & { profile?: MallPlayerProfileState; error?: string }) {
  const record = activeLocalShift;
  if (!record || record.state.completed || !record.state.currentOrder) {
    return {
      ok: false,
      correct: false,
      optimalCombo: false,
      expectedChange: 0,
      givenChange: 0,
      optimalBreakdownText: '₹0',
      salaryEarned: 0,
      bonusEarned: 0,
      penaltyDeducted: 0,
      satisfactionDelta: 0,
      feedbackEn: '',
      feedbackHi: '',
      shift: record?.state ?? localStartCashierShift(playerId, 'easy'),
      error: 'No active cashier shift order found. Start a new shift.',
    };
  }

  const order = record.state.currentOrder;
  if (payload.orderId !== order.orderId) {
    return {
      ok: false,
      correct: false,
      optimalCombo: false,
      expectedChange: order.expectedChange,
      givenChange: 0,
      optimalBreakdownText: '₹0',
      salaryEarned: 0,
      bonusEarned: 0,
      penaltyDeducted: 0,
      satisfactionDelta: 0,
      feedbackEn: '',
      feedbackHi: '',
      shift: { ...record.state },
      error: 'Order mismatch — please serve the current customer.',
    };
  }

  const elapsedSec = Math.max(1, (Date.now() - record.orderStartedAt) / 1000);
  const speedFast = elapsedSec <= 25;
  const difficultyMult =
    record.state.difficulty === 'hard' ? 2 : record.state.difficulty === 'medium' ? 1.5 : 1;
  const baseSalary = Math.round(60 * difficultyMult);

  let correct = false;
  let optimalCombo = false;
  let givenChange = 0;
  let optimalBreakdownText = '₹0';
  let salaryEarned = 0;
  let bonusEarned = 0;
  let penaltyDeducted = 0;
  let satisfactionDelta = 0;
  let feedbackEn = '';
  let feedbackHi = '';

  if (order.paymentMethod === 'upi') {
    const upiConfirmed = Boolean(payload.upiConfirmed);
    const claimedAmount = Math.round(Number(payload.upiVerifiedAmount) || 0);
    correct = upiConfirmed && claimedAmount === order.billTotal;
    optimalCombo = correct;
    optimalBreakdownText = `UPI Exact ₹${order.billTotal}`;

    if (correct) {
      salaryEarned = baseSalary;
      bonusEarned = speedFast ? 25 : 10;
      satisfactionDelta = 8;
      feedbackEn = `UPI ₹${order.billTotal} verified! Fast & error-free digital checkout.`;
      feedbackHi = `UPI ₹${order.billTotal} सही वेरिफ़ाई हुआ! शानदार तेज़ बिलिंग।`;
    } else {
      penaltyDeducted = 25;
      satisfactionDelta = -18;
      feedbackEn = `UPI amount mismatch! Expected exact ₹${order.billTotal} confirmation.`;
      feedbackHi = `UPI रकम गलत चुनी! सही बिल ₹${order.billTotal} कन्फ़र्म करना था।`;
    }
  } else {
    const changeTray = sanitizeDenomTray(payload.changeTray);
    givenChange = sumDenomTray(changeTray);

    const usedBlocked = order.blockedChangeTokens.some((tok) => (changeTray[tok] || 0) > 0);
    const optimal = computeOptimalChange(order.expectedChange, order.blockedChangeTokens);
    optimalBreakdownText = formatDenomBreakdown(optimal.tray);

    if (usedBlocked) {
      correct = false;
      penaltyDeducted = 30;
      satisfactionDelta = -20;
      feedbackEn = `You used a blocked out-of-stock denomination! Optimal valid change: ${optimalBreakdownText}.`;
      feedbackHi = `जो नोट गल्ले में ख़त्म था, वह इस्तेमाल हो गया! सही कॉम्बो: ${optimalBreakdownText}।`;
    } else if (givenChange === order.expectedChange) {
      correct = true;
      const givenPieces = countDenomPieces(changeTray);
      optimalCombo = givenPieces <= optimal.pieces;
      salaryEarned = baseSalary;
      bonusEarned = (optimalCombo ? 35 : 10) + (speedFast ? 20 : 0);
      satisfactionDelta = optimalCombo ? 10 : 4;
      feedbackEn = optimalCombo
        ? `Perfect exact change ₹${order.expectedChange} in minimum pieces (${optimalBreakdownText})!`
        : `Correct ₹${order.expectedChange} change! Tip: Fewer notes/coins possible → ${optimalBreakdownText}.`;
      feedbackHi = optimalCombo
        ? `बिलकुल सटीक चेंज ₹${order.expectedChange} कम से कम नोट/सिक्कों में (${optimalBreakdownText})!`
        : `सही ₹${order.expectedChange} चेंज! टिप: कम नोटों में ऐसे बनता → ${optimalBreakdownText}।`;
    } else {
      correct = false;
      penaltyDeducted = Math.min(50, Math.max(20, Math.abs(givenChange - order.expectedChange)));
      satisfactionDelta = -22;
      feedbackEn = `Wrong change! Needed ₹${order.expectedChange} (${optimalBreakdownText}), you gave ₹${givenChange}.`;
      feedbackHi = `गलत चेंज! सही चेंज ₹${order.expectedChange} (${optimalBreakdownText}) था, आपने ₹${givenChange} दिए।`;
    }
  }

  record.state.servedCount += 1;
  if (correct) {
    record.state.accuracyHits += 1;
    record.state.score += 100 + (optimalCombo ? 50 : 0) + (speedFast ? 25 : 0);
  }
  record.state.earnedRupees += salaryEarned + bonusEarned;
  record.state.penaltiesRupees += penaltyDeducted;
  record.state.satisfactionAvg = Math.max(
    10,
    Math.min(100, Math.round(record.state.satisfactionAvg + satisfactionDelta)),
  );

  const player = loadLocalProfile(playerId);
  const netCustomerPay = salaryEarned + bonusEarned - penaltyDeducted;
  if (netCustomerPay >= 0) {
    player.practiceRupees += netCustomerPay;
    player.totalEarnedRupees += netCustomerPay;
  } else {
    player.practiceRupees = Math.max(0, player.practiceRupees + netCustomerPay);
  }

  let walletRewards: { gold: number; eventTokens: number; shards: number } | undefined;

  const nextIdx = record.state.currentIndex + 1;
  if (nextIdx >= record.orders.length) {
    record.state.completed = true;
    record.state.currentOrder = null;
    player.cashierShiftsCompleted += 1;

    const netShiftRupees = Math.max(0, record.state.earnedRupees - record.state.penaltiesRupees);
    recordTx(player, {
      type: 'cashier_pay',
      paymentMethod: 'reward',
      amountRupees: netShiftRupees,
      summary: `Cashier Shift (${record.state.difficulty.toUpperCase()}) · ${record.state.accuracyHits}/${record.state.totalCustomers} accurate`,
    });

    const accuracyRatio = record.state.accuracyHits / Math.max(1, record.state.totalCustomers);
    walletRewards = {
      gold: Math.round((150 + 250 * accuracyRatio) * difficultyMult),
      eventTokens: Math.max(5, Math.round((8 + 14 * accuracyRatio) * difficultyMult)),
      shards: Math.max(1, Math.round(5 * accuracyRatio * difficultyMult)),
    };
  } else {
    record.state.currentIndex = nextIdx;
    record.state.currentOrder = record.orders[nextIdx];
    record.orderStartedAt = Date.now();
  }

  const savedProfile = saveLocalProfile(player);

  return {
    ok: true,
    correct,
    optimalCombo,
    expectedChange: order.expectedChange,
    givenChange,
    optimalBreakdownText,
    salaryEarned,
    bonusEarned,
    penaltyDeducted,
    satisfactionDelta,
    feedbackEn,
    feedbackHi,
    shift: { ...record.state },
    walletRewards,
    profile: savedProfile,
  };
}

export function localCheckout(
  playerId: string,
  params: {
    items: Array<{ itemId: string; qty: number }>;
    paymentMethod: MallPaymentMethod;
    tenderedTray?: DenomTrayMap;
    couponCode?: string | null;
    includeGst: boolean;
    challengeId?: string | null;
  },
) {
  const catalogById = new Map(DEFAULT_MALL_CATALOG.map((it) => [it.id, it]));
  const resolvedLines: Array<{ item: MallItem; qty: number }> = [];
  for (const entry of params.items) {
    const item = catalogById.get(entry.itemId);
    const qty = Math.floor(Number(entry.qty));
    if (item && Number.isInteger(qty) && qty > 0 && qty <= 25) {
      resolvedLines.push({ item, qty });
    }
  }
  if (resolvedLines.length === 0) {
    return { ok: false, error: 'Trolley is empty.' };
  }

  const bill = computeWholeRupeeBill(resolvedLines, params.couponCode || null, params.includeGst);
  const player = loadLocalProfile(playerId);

  let tenderedAmount = bill.total;
  let changeReturned = 0;
  let changeBreakdownText = '₹0';

  if (params.paymentMethod === 'cash') {
    const tenderedTray = sanitizeDenomTray(params.tenderedTray);
    tenderedAmount = sumDenomTray(tenderedTray);
    if (tenderedAmount < bill.total) {
      return {
        ok: false,
        error: `Insufficient cash tendered! Bill is ₹${bill.total}, you placed ₹${tenderedAmount}.`,
      };
    }
    if (tenderedAmount > player.practiceRupees) {
      return {
        ok: false,
        error: `Not enough Practice Rupees in pouch (₹${player.practiceRupees}). Refill Practice Money or remove items.`,
      };
    }
    changeReturned = tenderedAmount - bill.total;
    changeBreakdownText = formatDenomBreakdown(computeOptimalChange(changeReturned).tray);
    player.practiceRupees -= bill.total;
  } else {
    if (bill.total > player.bankUpiBalance) {
      return {
        ok: false,
        error: `Insufficient Practice Bank/UPI balance (₹${player.bankUpiBalance}). Refill Practice Money or pay with Cash.`,
      };
    }
    player.bankUpiBalance -= bill.total;
  }

  player.totalSpentRupees += bill.total;
  for (const { item, qty } of resolvedLines) {
    player.purchasedInventory[item.id] = (player.purchasedInventory[item.id] || 0) + qty;
  }

  recordTx(player, {
    type: 'shopping',
    paymentMethod: params.paymentMethod,
    amountRupees: -bill.total,
    summary: `Bought ${bill.itemCount} item(s) via ${params.paymentMethod.toUpperCase()}${
      changeReturned > 0 ? ` (Paid ₹${tenderedAmount}, Change ₹${changeReturned})` : ''
    }`,
  });

  let challengeCompleted: {
    id: string;
    titleEn: string;
    titleHi: string;
    rewardRupees: number;
    rewardGold: number;
    rewardTokens: number;
  } | null = null;

  if (params.challengeId) {
    const ch = MALL_BUDGET_CHALLENGES.find((c) => c.id === params.challengeId);
    if (ch) {
      const matchingCount = ch.requiredDepartment
        ? resolvedLines
            .filter((l) => l.item.department === ch.requiredDepartment)
            .reduce((a, b) => a + b.qty, 0)
        : bill.itemCount;
      if (bill.total > 0 && bill.total <= ch.maxBudget && matchingCount >= ch.minItems) {
        const firstTime = !player.completedChallengeIds.includes(ch.id);
        if (firstTime) player.completedChallengeIds.push(ch.id);
        const earnedPractice = firstTime ? ch.rewardRupees : Math.round(ch.rewardRupees / 2);
        player.practiceRupees += earnedPractice;
        player.totalEarnedRupees += earnedPractice;
        recordTx(player, {
          type: 'challenge_reward',
          paymentMethod: 'reward',
          amountRupees: earnedPractice,
          summary: `Budget Challenge Complete: ${ch.titleEn}`,
        });
        challengeCompleted = {
          id: ch.id,
          titleEn: ch.titleEn,
          titleHi: ch.titleHi,
          rewardRupees: earnedPractice,
          rewardGold: firstTime ? ch.rewardGold : Math.round(ch.rewardGold / 3),
          rewardTokens: firstTime ? ch.rewardTokens : Math.max(2, Math.round(ch.rewardTokens / 3)),
        };
      }
    }
  }

  const saved = saveLocalProfile(player);
  return {
    ok: true,
    receipt: {
      bill,
      paymentMethod: params.paymentMethod,
      tenderedAmount,
      changeReturned,
      changeBreakdownText,
      upiOrCardRef:
        params.paymentMethod !== 'cash'
          ? `${params.paymentMethod.toUpperCase()}${Date.now().toString().slice(-6)}`
          : null,
    },
    challengeCompleted,
    profile: saved,
  };
}

export function localSubmitQuest(
  playerId: string,
  questId: string,
  answerOrTray: { answer?: string; tray?: DenomTrayMap },
) {
  const quest = MALL_MONEY_QUESTS.find((q) => q.id === questId);
  if (!quest) {
    return { ok: false, correct: false, error: 'Quest not found.' };
  }

  const submittedStr =
    quest.mode === 'tray'
      ? String(sumDenomTray(sanitizeDenomTray(answerOrTray.tray)))
      : String(answerOrTray.answer ?? '').trim().toLowerCase();

  const correct = submittedStr === quest.expectedAnswer.toLowerCase();
  const player = loadLocalProfile(playerId);

  if (!correct) {
    player.questStreak = 0;
    return {
      ok: true,
      correct: false,
      hintEn: quest.hintEn,
      hintHi: quest.hintHi,
      explanationEn: quest.explanationEn,
      explanationHi: quest.explanationHi,
      profile: saveLocalProfile(player),
    };
  }

  const firstTime = !player.completedQuestIds.includes(quest.id);
  if (firstTime) player.completedQuestIds.push(quest.id);
  player.questStreak += 1;
  player.bestStreak = Math.max(player.bestStreak, player.questStreak);

  const streakBonusRupees = Math.min(100, player.questStreak * 10);
  const rewardRupees = (firstTime ? quest.rewardRupees : Math.round(quest.rewardRupees / 3)) + streakBonusRupees;
  const rewardGold = firstTime ? quest.rewardGold : Math.round(quest.rewardGold / 4);
  const rewardTokens = firstTime ? quest.rewardTokens : 2;
  const rewardShards = firstTime ? quest.rewardShards : 1;

  player.practiceRupees += rewardRupees;
  player.totalEarnedRupees += rewardRupees;
  recordTx(player, {
    type: 'quest_reward',
    paymentMethod: 'reward',
    amountRupees: rewardRupees,
    summary: `Quest Solved: ${quest.titleEn} (Streak ×${player.questStreak})`,
  });

  return {
    ok: true,
    correct: true,
    firstTime,
    explanationEn: quest.explanationEn,
    explanationHi: quest.explanationHi,
    rewardRupees,
    walletRewards: {
      gold: rewardGold,
      eventTokens: rewardTokens,
      shards: rewardShards,
    },
    profile: saveLocalProfile(player),
  };
}

export function localRefillWallet(playerId: string): MallPlayerProfileState {
  const player = loadLocalProfile(playerId);
  const addCash = 1000;
  const addBank = 2000;
  player.practiceRupees = Math.min(25000, player.practiceRupees + addCash);
  player.bankUpiBalance = Math.min(50000, player.bankUpiBalance + addBank);
  recordTx(player, {
    type: 'practice_refill',
    paymentMethod: 'reward',
    amountRupees: addCash,
    summary: `Practice ATM Refill (+₹${addCash} Cash, +₹${addBank} UPI/Card)`,
  });
  return saveLocalProfile(player);
}
