import type { Express, Request } from 'express';
import { verifyFirebaseIdToken } from '../gta/authVerify';
import { MallStore } from './mallStore';
import { sanitizeDenomTray } from './mallCatalog';
import {
  computeOptimalChange,
  computeWholeRupeeBill,
  countDenomPieces,
  formatDenomBreakdown,
  MALL_BUDGET_CHALLENGES,
  MALL_DEPARTMENTS,
  MALL_MONEY_QUESTS,
  sumDenomTray,
  type CashierDifficulty,
  type CashierServeResult,
  type MallDepartmentId,
  type MallItem,
  type MallPaymentMethod,
} from '../../src/types/mall';

interface ResolvedCaller {
  playerId: string;
  isAdmin: boolean;
  isAuthenticated: boolean;
}

const VALID_DEPARTMENTS = new Set<MallDepartmentId>(MALL_DEPARTMENTS.map((d) => d.id));

/**
 * Resolves caller identity cleanly:
 * - Signed-in Firebase users are verified cryptographically via RS256 ID token.
 * - Preview/guest visitors may pass a sanitized `x-mall-guest-id` header scoped strictly to `guest_*`.
 */
async function resolveMallCaller(req: Request): Promise<ResolvedCaller | null> {
  const decoded = await verifyFirebaseIdToken(req.headers.authorization);
  if (decoded) {
    return {
      playerId: decoded.uid,
      isAdmin: decoded.isAdmin,
      isAuthenticated: true,
    };
  }

  const rawGuest = req.headers['x-mall-guest-id'];
  if (typeof rawGuest === 'string') {
    const clean = rawGuest.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (clean.startsWith('guest_') && clean.length >= 10) {
      return {
        playerId: clean,
        isAdmin: false,
        isAuthenticated: false,
      };
    }
  }
  return null;
}

export function registerMallRoutes(app: Express, store: MallStore): void {
  // 1. GET /api/mall/catalog — Authoritative Indian Rupee catalog & metadata
  app.get('/api/mall/catalog', (_req, res) => {
    res.json({
      items: store.getCatalog(),
      departments: MALL_DEPARTMENTS,
      challenges: MALL_BUDGET_CHALLENGES,
      quests: MALL_MONEY_QUESTS.map(({ expectedAnswer: _hidden, ...publicQuest }) => publicQuest),
    });
  });

  // 2. GET /api/mall/state — Player's separate Practice Rupee pouch, progress, inventory & ledger
  app.get('/api/mall/state', async (req, res) => {
    try {
      const caller = await resolveMallCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Valid player authentication or guest session header required.' });
        return;
      }
      const profile = store.getOrCreatePlayer(caller.playerId);
      const activeShift = store.getActiveShiftRecord(caller.playerId)?.state ?? null;
      res.json({
        profile,
        activeShift,
      });
    } catch (err) {
      console.error('[Mall API GET /state]', err);
      res.status(500).json({ error: 'Failed to load mall profile.' });
    }
  });

  // 3. POST /api/mall/checkout — Server-authoritative bill, discount/GST rounding, cash/UPI/card validation
  app.post('/api/mall/checkout', async (req, res) => {
    try {
      const caller = await resolveMallCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Authentication required to checkout.' });
        return;
      }

      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (rawItems.length === 0 || rawItems.length > 40) {
        res.status(400).json({ error: 'Trolley is empty or exceeds maximum items.' });
        return;
      }

      const paymentMethod: MallPaymentMethod =
        req.body?.paymentMethod === 'upi' || req.body?.paymentMethod === 'card'
          ? req.body.paymentMethod
          : 'cash';
      const couponCode =
        typeof req.body?.couponCode === 'string' ? req.body.couponCode.trim().slice(0, 24) : null;
      const includeGst = Boolean(req.body?.includeGst);
      const activeChallengeId =
        typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim().slice(0, 40) : null;

      // Resolve every line strictly from the authoritative server catalog (anti-cheat!)
      const resolvedLines: Array<{ item: MallItem; qty: number }> = [];
      for (const entry of rawItems) {
        if (!entry || typeof entry !== 'object') continue;
        const itemId = typeof entry.itemId === 'string' ? entry.itemId.trim().slice(0, 48) : '';
        const qty = Math.floor(Number(entry.qty));
        if (!itemId || !Number.isInteger(qty) || qty <= 0 || qty > 25) {
          res.status(400).json({ error: 'Invalid item or quantity in trolley.' });
          return;
        }
        const catalogItem = store.getItemById(itemId);
        if (!catalogItem) {
          res.status(400).json({ error: `Item not found in mall catalog: ${itemId}` });
          return;
        }
        resolvedLines.push({ item: catalogItem, qty });
      }

      if (resolvedLines.length === 0) {
        res.status(400).json({ error: 'No valid items in trolley.' });
        return;
      }

      const bill = computeWholeRupeeBill(resolvedLines, couponCode, includeGst);
      const player = store.getOrCreatePlayer(caller.playerId);

      let tenderedAmount = bill.total;
      let changeReturned = 0;
      let changeBreakdownText = '₹0';

      if (paymentMethod === 'cash') {
        const tenderedTray = sanitizeDenomTray(req.body?.tenderedTray);
        tenderedAmount = sumDenomTray(tenderedTray);

        if (tenderedAmount < bill.total) {
          res.status(400).json({
            error: `Insufficient cash tendered! Bill is ₹${bill.total}, you placed ₹${tenderedAmount}.`,
          });
          return;
        }
        if (tenderedAmount > player.practiceRupees) {
          res.status(400).json({
            error: `Not enough Practice Rupees in pouch (₹${player.practiceRupees}). Refill Practice Money or remove items.`,
          });
          return;
        }

        changeReturned = tenderedAmount - bill.total;
        const optChange = computeOptimalChange(changeReturned);
        changeBreakdownText = formatDenomBreakdown(optChange.tray);
        // Net deduction from cash pouch is exact whole-rupee bill total!
        player.practiceRupees -= bill.total;
      } else {
        // UPI or Card payment — deducts exact whole-rupee bill from practice bank balance
        if (bill.total > player.bankUpiBalance) {
          res.status(400).json({
            error: `Insufficient Practice Bank/UPI balance (₹${player.bankUpiBalance}). Refill Practice Money or pay with Cash.`,
          });
          return;
        }
        player.bankUpiBalance -= bill.total;
      }

      player.totalSpentRupees += bill.total;
      for (const { item, qty } of resolvedLines) {
        player.purchasedInventory[item.id] = (player.purchasedInventory[item.id] || 0) + qty;
      }

      store.decrementStock(resolvedLines.map((l) => ({ itemId: l.item.id, qty: l.qty })));

      store.recordTransaction(player, {
        type: 'shopping',
        paymentMethod,
        amountRupees: -bill.total,
        summary: `Bought ${bill.itemCount} item(s) via ${paymentMethod.toUpperCase()}${
          changeReturned > 0 ? ` (Paid ₹${tenderedAmount}, Change ₹${changeReturned})` : ''
        }`,
      });

      // Check Budget Challenge completion (server-verified!)
      let challengeCompleted: {
        id: string;
        titleEn: string;
        titleHi: string;
        rewardRupees: number;
        rewardGold: number;
        rewardTokens: number;
      } | null = null;

      if (activeChallengeId) {
        const ch = MALL_BUDGET_CHALLENGES.find((c) => c.id === activeChallengeId);
        if (ch) {
          const matchingCount = ch.requiredDepartment
            ? resolvedLines
                .filter((l) => l.item.department === ch.requiredDepartment)
                .reduce((a, b) => a + b.qty, 0)
            : bill.itemCount;

          if (bill.total > 0 && bill.total <= ch.maxBudget && matchingCount >= ch.minItems) {
            const firstTime = !player.completedChallengeIds.includes(ch.id);
            if (firstTime) {
              player.completedChallengeIds.push(ch.id);
            }
            const earnedPractice = firstTime ? ch.rewardRupees : Math.round(ch.rewardRupees / 2);
            player.practiceRupees += earnedPractice;
            player.totalEarnedRupees += earnedPractice;
            store.recordTransaction(player, {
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

      const saved = store.savePlayer(player);
      res.json({
        ok: true,
        receipt: {
          bill,
          paymentMethod,
          tenderedAmount,
          changeReturned,
          changeBreakdownText,
          upiOrCardRef:
            paymentMethod !== 'cash'
              ? `${paymentMethod.toUpperCase()}${Date.now().toString().slice(-6)}`
              : null,
        },
        challengeCompleted,
        profile: saved,
      });
    } catch (err) {
      console.error('[Mall API POST /checkout]', err);
      res.status(500).json({ error: 'Checkout failed on server.' });
    }
  });

  // 4. POST /api/mall/quest/submit — Server-verified Money-Learning Quest grading + Streak + Rewards
  app.post('/api/mall/quest/submit', async (req, res) => {
    try {
      const caller = await resolveMallCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const questId = typeof req.body?.questId === 'string' ? req.body.questId.trim().slice(0, 64) : '';
      const quest = MALL_MONEY_QUESTS.find((q) => q.id === questId);
      if (!quest) {
        res.status(404).json({ error: 'Quest not found.' });
        return;
      }

      let submittedStr = '';
      if (quest.mode === 'tray') {
        const tray = sanitizeDenomTray(req.body?.tray);
        submittedStr = String(sumDenomTray(tray));
      } else {
        submittedStr = String(req.body?.answer ?? '').trim().toLowerCase();
      }

      const correct = submittedStr === quest.expectedAnswer.toLowerCase();
      const player = store.getOrCreatePlayer(caller.playerId);

      if (!correct) {
        player.questStreak = 0;
        const saved = store.savePlayer(player);
        res.json({
          ok: true,
          correct: false,
          hintEn: quest.hintEn,
          hintHi: quest.hintHi,
          explanationEn: quest.explanationEn,
          explanationHi: quest.explanationHi,
          profile: saved,
        });
        return;
      }

      const firstTime = !player.completedQuestIds.includes(quest.id);
      if (firstTime) {
        player.completedQuestIds.push(quest.id);
      }
      player.questStreak += 1;
      player.bestStreak = Math.max(player.bestStreak, player.questStreak);

      const streakBonusRupees = Math.min(100, player.questStreak * 10);
      const rewardRupees = (firstTime ? quest.rewardRupees : Math.round(quest.rewardRupees / 3)) + streakBonusRupees;
      const rewardGold = firstTime ? quest.rewardGold : Math.round(quest.rewardGold / 4);
      const rewardTokens = firstTime ? quest.rewardTokens : 2;
      const rewardShards = firstTime ? quest.rewardShards : 1;

      player.practiceRupees += rewardRupees;
      player.totalEarnedRupees += rewardRupees;

      store.recordTransaction(player, {
        type: 'quest_reward',
        paymentMethod: 'reward',
        amountRupees: rewardRupees,
        summary: `Quest Solved: ${quest.titleEn} (Streak ×${player.questStreak})`,
      });

      const saved = store.savePlayer(player);
      res.json({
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
        profile: saved,
      });
    } catch (err) {
      console.error('[Mall API POST /quest/submit]', err);
      res.status(500).json({ error: 'Quest validation failed.' });
    }
  });

  // 5. POST /api/mall/cashier/start — Starts a server-tracked 5-customer Cashier Job shift
  app.post('/api/mall/cashier/start', async (req, res) => {
    try {
      const caller = await resolveMallCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const difficulty: CashierDifficulty =
        req.body?.difficulty === 'medium' || req.body?.difficulty === 'hard'
          ? req.body.difficulty
          : 'easy';

      const shift = store.startCashierShift(caller.playerId, difficulty);
      res.json({ ok: true, shift });
    } catch (err) {
      console.error('[Mall API POST /cashier/start]', err);
      res.status(500).json({ error: 'Failed to start cashier shift.' });
    }
  });

  // 6. POST /api/mall/cashier/serve — Server verifies scanned items, exact change & optimal notes/coins combo
  app.post('/api/mall/cashier/serve', async (req, res) => {
    try {
      const caller = await resolveMallCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const record = store.getActiveShiftRecord(caller.playerId);
      if (!record || record.state.completed || !record.state.currentOrder) {
        res.status(400).json({ error: 'No active cashier shift order found. Start a new shift.' });
        return;
      }

      const order = record.state.currentOrder;
      const submittedOrderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
      if (submittedOrderId !== order.orderId) {
        res.status(400).json({ error: 'Order mismatch — please serve the current customer.' });
        return;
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
        const upiConfirmed = Boolean(req.body?.upiConfirmed);
        const claimedAmount = Math.round(Number(req.body?.upiVerifiedAmount) || 0);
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
        const changeTray = sanitizeDenomTray(req.body?.changeTray);
        givenChange = sumDenomTray(changeTray);

        // Enforce "chhutta nahi hai" blocked denominations on Hard!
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

      // Update shift metrics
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

      const player = store.getOrCreatePlayer(caller.playerId);
      const netCustomerPay = salaryEarned + bonusEarned - penaltyDeducted;
      if (netCustomerPay >= 0) {
        player.practiceRupees += netCustomerPay;
        player.totalEarnedRupees += netCustomerPay;
      } else {
        player.practiceRupees = Math.max(0, player.practiceRupees + netCustomerPay);
      }

      let walletRewards: { gold: number; eventTokens: number; shards: number } | undefined;

      // Advance to next customer or finalize shift
      const nextIdx = record.state.currentIndex + 1;
      if (nextIdx >= record.orders.length) {
        record.state.completed = true;
        record.state.currentOrder = null;
        player.cashierShiftsCompleted += 1;

        const netShiftRupees = Math.max(0, record.state.earnedRupees - record.state.penaltiesRupees);
        store.recordTransaction(player, {
          type: 'cashier_pay',
          paymentMethod: 'reward',
          amountRupees: netShiftRupees,
          summary: `Cashier Shift (${record.state.difficulty.toUpperCase()}) · ${record.state.accuracyHits}/${record.state.totalCustomers} accurate`,
        });

        // Credit existing Sakura wallet rewards based on accuracy & difficulty!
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

      const savedProfile = store.savePlayer(player);

      const payload: CashierServeResult & { profile: typeof savedProfile } = {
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

      res.json(payload);
    } catch (err) {
      console.error('[Mall API POST /cashier/serve]', err);
      res.status(500).json({ error: 'Cashier order verification failed.' });
    }
  });

  // 7. POST /api/mall/wallet/refill — Practice Money Pouch top-up (strictly separate from real/game wallet!)
  app.post('/api/mall/wallet/refill', async (req, res) => {
    try {
      const caller = await resolveMallCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const player = store.getOrCreatePlayer(caller.playerId);
      const addCash = 1000;
      const addBank = 2000;
      player.practiceRupees = Math.min(25000, player.practiceRupees + addCash);
      player.bankUpiBalance = Math.min(50000, player.bankUpiBalance + addBank);
      store.recordTransaction(player, {
        type: 'practice_refill',
        paymentMethod: 'reward',
        amountRupees: addCash,
        summary: `Practice ATM Refill (+₹${addCash} Cash, +₹${addBank} UPI/Card)`,
      });
      const saved = store.savePlayer(player);
      res.json({ ok: true, profile: saved });
    } catch (err) {
      console.error('[Mall API POST /wallet/refill]', err);
      res.status(500).json({ error: 'Practice ATM refill failed.' });
    }
  });

  // 8. POST /api/mall/items — Admin-only endpoint to add new Indian-priced items to the Mall Catalog
  app.post('/api/mall/items', async (req, res) => {
    try {
      const decoded = await verifyFirebaseIdToken(req.headers.authorization);
      if (!decoded || !decoded.isAdmin) {
        res.status(403).json({ error: 'Admin authorization required to add mall items.' });
        return;
      }

      const body = req.body || {};
      const id =
        typeof body.id === 'string'
          ? body.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)
          : '';
      const nameEn = typeof body.nameEn === 'string' ? body.nameEn.trim().slice(0, 64) : '';
      const nameHi = typeof body.nameHi === 'string' ? body.nameHi.trim().slice(0, 64) : nameEn;
      const department = body.department as MallDepartmentId;
      const price = Math.round(Number(body.price));
      const gstPercent = Math.max(0, Math.min(28, Math.round(Number(body.gstPercent) || 0)));

      if (!id || !nameEn || !VALID_DEPARTMENTS.has(department) || !Number.isInteger(price) || price < 1 || price > 100000) {
        res.status(400).json({
          error: 'Invalid item payload. Required: id, nameEn, valid department, whole integer price (₹1–₹100000).',
        });
        return;
      }

      const deptMeta = MALL_DEPARTMENTS.find((d) => d.id === department)!;
      const existingInDept = store.getCatalog().filter((i) => i.department === department).length;

      const created = store.addCatalogItem({
        id,
        nameEn,
        nameHi,
        department,
        floor: deptMeta.floor,
        price,
        gstPercent,
        unitLabel: typeof body.unitLabel === 'string' ? body.unitLabel.trim().slice(0, 32) : '1 Unit',
        emoji: typeof body.emoji === 'string' ? body.emoji.trim().slice(0, 8) : '🛍️',
        colorHex:
          typeof body.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.colorHex)
            ? body.colorHex
            : deptMeta.colorHex,
        stock: Math.max(1, Math.min(999, Math.round(Number(body.stock) || 50))),
        shelfIndex: existingInDept % 6,
      });

      res.status(201).json({ ok: true, item: created });
    } catch (err) {
      console.error('[Mall API POST /items]', err);
      res.status(500).json({ error: 'Failed to create mall item.' });
    }
  });
}
