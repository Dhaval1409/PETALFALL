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
import {
  localCheckout,
  localGetCatalog,
  localGetState,
  localRefillWallet,
  localServeCashierOrder,
  localStartCashierShift,
  localSubmitQuest,
} from '../lib/mallLocalEngine';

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

function getLocalPlayerId(): string {
  return auth.currentUser?.uid || getOrCreateGuestMallId();
}

/**
 * Fetches JSON safely and returns `null` if the endpoint does not exist or returns HTML
 * (for example, SPA rewrites on static hosts like Vercel where `/api/mall/*` isn't hosted).
 */
async function tryFetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<{ status: number; data: T } | null> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return null;
    }
    const data = (await res.json()) as T;
    return { status: res.status, data };
  } catch {
    return null;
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
  const [catalog, setCatalog] = useState<MallItem[]>(() => localGetCatalog());
  const [profile, setProfile] = useState<MallPlayerProfileState | null>(() =>
    localGetState(getLocalPlayerId()).profile,
  );
  const [activeShift, setActiveShift] = useState<CashierShiftState | null>(null);
  const [trolley, setTrolley] = useState<Record<string, number>>({});
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>('weekly_500');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Remembers if `/api/mall/*` backend is unavailable (e.g. static Vercel deploy)
  const useLocalFallbackRef = useRef(false);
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
        tryFetchJson<{ items?: MallItem[] }>('/api/mall/catalog'),
        tryFetchJson<{
          profile?: MallPlayerProfileState;
          activeShift?: CashierShiftState | null;
        }>('/api/mall/state', { headers }),
      ]);

      if (catRes && catRes.status >= 200 && catRes.status < 300 && Array.isArray(catRes.data.items)) {
        setCatalog(catRes.data.items);
      } else {
        setCatalog(localGetCatalog());
      }

      if (stateRes && stateRes.status >= 200 && stateRes.status < 300 && stateRes.data.profile) {
        useLocalFallbackRef.current = false;
        setProfile(stateRes.data.profile);
        setActiveShift(stateRes.data.activeShift ?? null);
      } else {
        // Static deployment or offline mode: seamlessly hydrate from local whole-Rupee engine
        useLocalFallbackRef.current = true;
        const local = localGetState(getLocalPlayerId());
        setProfile(local.profile);
        setActiveShift(local.activeShift);
      }
    } catch {
      useLocalFallbackRef.current = true;
      const local = localGetState(getLocalPlayerId());
      setCatalog(localGetCatalog());
      setProfile(local.profile);
      setActiveShift(local.activeShift);
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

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
        const items = Object.entries(trolley)
          .filter(([, qty]) => qty > 0)
          .map(([itemId, qty]) => ({ itemId, qty }));

        let json: MallCheckoutResponse | null = null;
        if (!useLocalFallbackRef.current) {
          const headers = await getHeaders();
          const res = await tryFetchJson<MallCheckoutResponse>('/api/mall/checkout', {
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
          if (res && res.status !== 404 && res.status < 500) {
            json = res.status >= 200 && res.status < 300 && res.data.ok
              ? res.data
              : { ok: false, error: res.data.error || 'Checkout failed.' };
          } else {
            useLocalFallbackRef.current = true;
          }
        }

        if (!json) {
          json = localCheckout(getLocalPlayerId(), {
            items,
            paymentMethod: params.paymentMethod,
            tenderedTray: params.tenderedTray,
            couponCode: params.couponCode || null,
            includeGst: params.includeGst,
            challengeId: activeChallengeId,
          });
        }

        if (!json.ok) {
          return json;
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
      } finally {
        setBusy(false);
      }
    },
    [activeChallengeId, getHeaders, trolley],
  );

  const submitQuest = useCallback(
    async (
      questId: string,
      answerOrTray: { answer?: string; tray?: DenomTrayMap },
    ): Promise<MallQuestSubmitResponse> => {
      setBusy(true);
      try {
        let json: MallQuestSubmitResponse | null = null;
        if (!useLocalFallbackRef.current) {
          const headers = await getHeaders();
          const res = await tryFetchJson<MallQuestSubmitResponse>('/api/mall/quest/submit', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              questId,
              answer: answerOrTray.answer,
              tray: answerOrTray.tray,
            }),
          });
          if (res && res.status !== 404 && res.status < 500) {
            json = res.data;
          } else {
            useLocalFallbackRef.current = true;
          }
        }

        if (!json) {
          json = localSubmitQuest(getLocalPlayerId(), questId, answerOrTray);
        }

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
        if (!useLocalFallbackRef.current) {
          const headers = await getHeaders();
          const res = await tryFetchJson<{ ok?: boolean; shift?: CashierShiftState }>(
            '/api/mall/cashier/start',
            {
              method: 'POST',
              headers,
              body: JSON.stringify({ difficulty }),
            },
          );
          if (res && res.status >= 200 && res.status < 300 && res.data.ok && res.data.shift) {
            setActiveShift(res.data.shift);
            return res.data.shift;
          }
          if (!res || res.status === 404 || res.status >= 500) {
            useLocalFallbackRef.current = true;
          }
        }

        // Seamless local engine fallback so Start Shift ALWAYS works on Vercel / static hosting!
        const localShift = localStartCashierShift(getLocalPlayerId(), difficulty);
        setActiveShift(localShift);
        return localShift;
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
        let json: (CashierServeResult & { profile?: MallPlayerProfileState; error?: string }) | null =
          null;

        if (!useLocalFallbackRef.current) {
          const headers = await getHeaders();
          const res = await tryFetchJson<
            CashierServeResult & { profile?: MallPlayerProfileState; error?: string }
          >('/api/mall/cashier/serve', {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
          if (res && res.status !== 404 && res.status < 500) {
            json = res.status >= 200 && res.status < 300 && res.data.ok
              ? res.data
              : { ...res.data, ok: false };
          } else {
            useLocalFallbackRef.current = true;
          }
        }

        if (!json) {
          json = localServeCashierOrder(getLocalPlayerId(), payload);
        }

        if (!json.ok) {
          return json;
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
      } finally {
        setBusy(false);
      }
    },
    [getHeaders],
  );

  const refillPracticeWallet = useCallback(async () => {
    setBusy(true);
    try {
      if (!useLocalFallbackRef.current) {
        const headers = await getHeaders();
        const res = await tryFetchJson<{ ok?: boolean; profile?: MallPlayerProfileState }>(
          '/api/mall/wallet/refill',
          {
            method: 'POST',
            headers,
          },
        );
        if (res && res.status >= 200 && res.status < 300 && res.data.ok && res.data.profile) {
          setProfile(res.data.profile);
          return true;
        }
        if (!res || res.status === 404 || res.status >= 500) {
          useLocalFallbackRef.current = true;
        }
      }

      const updated = localRefillWallet(getLocalPlayerId());
      setProfile(updated);
      return true;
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
