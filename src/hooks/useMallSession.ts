import { useCallback, useEffect, useRef, useState } from 'react';
import { auth } from '../firebase';
import type {
  CashierDifficulty,
  CashierServeResult,
  CashierShiftState,
  DenomTrayMap,
  MallItem,
  MallPaymentMethod,
  MallPlayerProfileState,
} from '../types/mall';

const GUEST_MALL_ID_KEY = 'sakura-mall-guest-id-v1';

function getOrCreateGuestMallId(): string {
  try {
    const existing = window.localStorage.getItem(GUEST_MALL_ID_KEY);
    if (existing && existing.startsWith('guest_') && existing.length >= 10) {
      return existing;
    }
    const created = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(GUEST_MALL_ID_KEY, created);
    return created;
  } catch {
    return `guest_session_${Date.now().toString(36)}`;
  }
}

export interface MallCheckoutReceipt {
  bill: {
    subtotal: number;
    discountAmount: number;
    gstAmount: number;
    total: number;
    couponApplied: string | null;
    itemCount: number;
  };
  paymentMethod: MallPaymentMethod;
  tenderedAmount: number;
  changeReturned: number;
  changeBreakdownText: string;
  upiOrCardRef: string | null;
}

export interface MallCheckoutResponse {
  ok: boolean;
  error?: string;
  receipt?: MallCheckoutReceipt;
  challengeCompleted?: {
    id: string;
    titleEn: string;
    titleHi: string;
    rewardRupees: number;
    rewardGold: number;
    rewardTokens: number;
  } | null;
  profile?: MallPlayerProfileState;
}

export interface MallQuestSubmitResponse {
  ok: boolean;
  error?: string;
  correct: boolean;
  firstTime?: boolean;
  hintEn?: string;
  hintHi?: string;
  explanationEn?: string;
  explanationHi?: string;
  rewardRupees?: number;
  walletRewards?: {
    gold: number;
    eventTokens: number;
    shards: number;
  };
  profile?: MallPlayerProfileState;
}

export function useMallSession(
  onGrantWalletRewards?: (gold: number, eventTokens: number, shards: number, reason: string) => void,
) {
  const [catalog, setCatalog] = useState<MallItem[]>([]);
  const [profile, setProfile] = useState<MallPlayerProfileState | null>(null);
  const [activeShift, setActiveShift] = useState<CashierShiftState | null>(null);
  const [trolley, setTrolley] = useState<Record<string, number>>({});
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>('weekly_500');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const rewardCbRef = useRef(onGrantWalletRewards);
  rewardCbRef.current = onGrantWalletRewards;

  const getHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const currentUser = auth.currentUser;
    if (currentUser) {
      try {
        const token = await currentUser.getIdToken();
        headers.Authorization = `Bearer ${token}`;
        return headers;
      } catch {
        // Fallback to guest session header if token temporarily unavailable
      }
    }
    headers['x-mall-guest-id'] = getOrCreateGuestMallId();
    return headers;
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const headers = await getHeaders();
      const [catRes, stateRes] = await Promise.all([
        fetch('/api/mall/catalog'),
        fetch('/api/mall/state', { headers }),
      ]);
      if (catRes.ok) {
        const catJson = (await catRes.json()) as { items?: MallItem[] };
        if (Array.isArray(catJson.items)) {
          setCatalog(catJson.items);
        }
      }
      if (stateRes.ok) {
        const stateJson = (await stateRes.json()) as {
          profile?: MallPlayerProfileState;
          activeShift?: CashierShiftState | null;
        };
        if (stateJson.profile) setProfile(stateJson.profile);
        setActiveShift(stateJson.activeShift ?? null);
      }
    } catch (err) {
      console.error('[useMallSession] Refresh failed:', err);
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Trolley helpers (pick up item, change qty, return to shelf)
  const addToTrolley = useCallback((itemId: string, delta = 1) => {
    setTrolley((prev) => {
      const nextQty = Math.max(0, Math.min(20, (prev[itemId] || 0) + delta));
      const copy = { ...prev };
      if (nextQty <= 0) {
        delete copy[itemId];
      } else {
        copy[itemId] = nextQty;
      }
      return copy;
    });
  }, []);

  const removeFromTrolley = useCallback((itemId: string) => {
    setTrolley((prev) => {
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
  }, []);

  const clearTrolley = useCallback(() => {
    setTrolley({});
  }, []);

  const checkout = useCallback(
    async (params: {
      paymentMethod: MallPaymentMethod;
      tenderedTray?: DenomTrayMap;
      couponCode?: string | null;
      includeGst: boolean;
    }): Promise<MallCheckoutResponse> => {
      setBusy(true);
      try {
        const headers = await getHeaders();
        const items = Object.entries(trolley)
          .filter(([, qty]) => qty > 0)
          .map(([itemId, qty]) => ({ itemId, qty }));
        const res = await fetch('/api/mall/checkout', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            items,
            paymentMethod: params.paymentMethod,
            tenderedTray: params.tenderedTray,
            couponCode: params.couponCode || null,
            includeGst: params.includeGst,
            challengeId: activeChallengeId,
          }),
        });
        const json = (await res.json()) as MallCheckoutResponse;
        if (!res.ok || !json.ok) {
          return { ok: false, error: json.error || 'Checkout failed.' };
        }
        if (json.profile) setProfile(json.profile);
        setTrolley({});
        if (json.challengeCompleted && rewardCbRef.current) {
          rewardCbRef.current(
            json.challengeCompleted.rewardGold,
            json.challengeCompleted.rewardTokens,
            3,
            `Budget Challenge: ${json.challengeCompleted.titleEn}`,
          );
        }
        return json;
      } catch {
        return { ok: false, error: 'Network error during checkout.' };
      } finally {
        setBusy(false);
      }
    },
    [activeChallengeId, getHeaders, trolley],
  );

  const submitQuest = useCallback(
    async (questId: string, answerOrTray: { answer?: string; tray?: DenomTrayMap }): Promise<MallQuestSubmitResponse> => {
      setBusy(true);
      try {
        const headers = await getHeaders();
        const res = await fetch('/api/mall/quest/submit', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            questId,
            answer: answerOrTray.answer,
            tray: answerOrTray.tray,
          }),
        });
        const json = (await res.json()) as MallQuestSubmitResponse;
        if (json.profile) setProfile(json.profile);
        if (json.ok && json.correct && json.walletRewards && rewardCbRef.current) {
          rewardCbRef.current(
            json.walletRewards.gold,
            json.walletRewards.eventTokens,
            json.walletRewards.shards,
            'Money Quest Solved',
          );
        }
        return json;
      } catch {
        return { ok: false, correct: false, error: 'Network error submitting quest.' };
      } finally {
        setBusy(false);
      }
    },
    [getHeaders],
  );

  const startCashierShift = useCallback(
    async (difficulty: CashierDifficulty): Promise<CashierShiftState | null> => {
      setBusy(true);
      try {
        const headers = await getHeaders();
        const res = await fetch('/api/mall/cashier/start', {
          method: 'POST',
          headers,
          body: JSON.stringify({ difficulty }),
        });
        const json = (await res.json()) as { ok?: boolean; shift?: CashierShiftState };
        if (res.ok && json.ok && json.shift) {
          setActiveShift(json.shift);
          return json.shift;
        }
        return null;
      } catch {
        return null;
      } finally {
        setBusy(false);
      }
    },
    [getHeaders],
  );

  const serveCashierOrder = useCallback(
    async (payload: {
      orderId: string;
      changeTray?: DenomTrayMap;
      upiConfirmed?: boolean;
      upiVerifiedAmount?: number;
    }): Promise<(CashierServeResult & { error?: string }) | null> => {
      setBusy(true);
      try {
        const headers = await getHeaders();
        const res = await fetch('/api/mall/cashier/serve', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const json = (await res.json()) as CashierServeResult & {
          profile?: MallPlayerProfileState;
          error?: string;
        };
        if (!res.ok || !json.ok) {
          return { ...json, ok: false };
        }
        if (json.profile) setProfile(json.profile);
        if (json.shift) setActiveShift(json.shift);
        if (json.walletRewards && rewardCbRef.current) {
          rewardCbRef.current(
            json.walletRewards.gold,
            json.walletRewards.eventTokens,
            json.walletRewards.shards,
            'Cashier Shift Salary',
          );
        }
        return json;
      } catch {
        return null;
      } finally {
        setBusy(false);
      }
    },
    [getHeaders],
  );

  const refillPracticeWallet = useCallback(async () => {
    setBusy(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/mall/wallet/refill', {
        method: 'POST',
        headers,
      });
      const json = (await res.json()) as { ok?: boolean; profile?: MallPlayerProfileState };
      if (res.ok && json.ok && json.profile) {
        setProfile(json.profile);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  }, [getHeaders]);

  const trolleyCount = Object.values(trolley).reduce((a, b) => a + b, 0);

  return {
    catalog,
    profile,
    activeShift,
    trolley,
    trolleyCount,
    activeChallengeId,
    setActiveChallengeId,
    loading,
    busy,
    refreshAll,
    addToTrolley,
    removeFromTrolley,
    clearTrolley,
    checkout,
    submitQuest,
    startCashierShift,
    serveCashierOrder,
    refillPracticeWallet,
  };
}
