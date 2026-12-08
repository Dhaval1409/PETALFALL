import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../firebase';
import {
  ADMIN_EMAIL,
  ALL_UNLOCKABLE_AURAS,
  ALL_UNLOCKABLE_EMOTES,
  ALL_UNLOCKABLE_HEADPIECES,
  ALL_UNLOCKABLE_OUTFITS,
  ALL_UNLOCKABLE_SHOULDERS,
  ALL_UNLOCKABLE_WINGS,
  createDefaultPlayerProfile,
  DEFAULT_BETA_OUTFIT_ID,
  isPrizeOwned,
  LEGACY_STARTER_EMOTES_TO_REVOKE,
  LEGACY_STARTER_OUTFITS_TO_REVOKE,
  MEMBERSHIP_PLANS,
  ROYALE_BANNERS,
  STARTER_OWNED_AURAS,
  STARTER_OWNED_EMOTES,
  STARTER_OWNED_HEADPIECES,
  STARTER_OWNED_OUTFITS,
  STARTER_OWNED_SHOULDERS,
  STARTER_OWNED_WINGS,
  TOP_UP_MILESTONES,
  TOP_UP_PACKS,
  type PaymentMethod,
  type PlayerEconomyProfile,
  type RoyaleBannerId,
  type RoyalePrize,
  type SpinLogRecord,
  type SpinResultItem,
  type TopUpOrderRecord,
} from '../types/economy';

const GUEST_STORAGE_KEY = 'r15-guest-economy-v1';
const GUEST_ORDERS_KEY = 'r15-guest-orders-v1';

function loadGuestProfile(): PlayerEconomyProfile {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerEconomyProfile>;
      const base = createDefaultPlayerProfile('guest_local', 'ELITE!PLAYER', false);
      return {
        ...base,
        ...parsed,
        uid: 'guest_local',
        role: 'player',
        unlimitedCurrency: false,
        ownedOutfits: [...STARTER_OWNED_OUTFITS],
        ownedWings: [...STARTER_OWNED_WINGS],
        ownedHeadpieces: [...STARTER_OWNED_HEADPIECES],
        ownedShoulders: [...STARTER_OWNED_SHOULDERS],
        ownedAuras: [...STARTER_OWNED_AURAS],
        ownedEmotes: [...STARTER_OWNED_EMOTES],
      };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultPlayerProfile('guest_local', 'ELITE!PLAYER', false);
}

function loadGuestOrders(): TopUpOrderRecord[] {
  try {
    const raw = window.localStorage.getItem(GUEST_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as TopUpOrderRecord[]) : [];
    }
  } catch {
    // ignore
  }
  return [];
}

function uniqueBounded(list: string[], maxLen: number): string[] {
  return Array.from(new Set(list.filter((x) => typeof x === 'string' && x.length > 0))).slice(0, maxLen);
}

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(Number.isFinite(val) ? val : min)));
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function pickWeightedPrize(prizes: RoyalePrize[]): RoyalePrize {
  const totalWeight = prizes.reduce((acc, p) => acc + p.weight, 0);
  let r = Math.random() * totalWeight;
  for (const p of prizes) {
    r -= p.weight;
    if (r <= 0) return p;
  }
  return prizes[prizes.length - 1];
}

export interface SpinOutcome {
  ok: boolean;
  reason?: 'insufficient_diamonds' | 'insufficient_gold';
  results: SpinResultItem[];
  spent: number;
  currencyType: 'diamonds' | 'gold' | 'admin_free';
}

export function usePlayerEconomy() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isDbAdmin, setIsDbAdmin] = useState(false);

  const [profile, setProfile] = useState<PlayerEconomyProfile>(loadGuestProfile);
  const [userDocReady, setUserDocReady] = useState(false);
  const [orders, setOrders] = useState<TopUpOrderRecord[]>(loadGuestOrders);
  const [spinLogs, setSpinLogs] = useState<SpinLogRecord[]>([]);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Strictly ONLY verified dhavalbofar@gmail.com receives Admin privileges
  const isAdmin = useMemo(() => {
    return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);
  }, [user]);

  const hasUnlimitedCurrency = isAdmin && profile.unlimitedCurrency;

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
  }, []);

  useEffect(() => {
    if (!statusToast) return;
    const timer = window.setTimeout(() => setStatusToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [statusToast]);

  // Persist guest state cleanly to localStorage when signed out
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [user, profile]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(orders.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [user, orders]);

  // Listen for Firebase Auth state changes & complete any pending redirect sign-in
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const msg = err instanceof Error ? err.message : 'Google sign-in redirect failed.';
      setAuthError(msg);
    });
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setIsDbAdmin(false);
        setUserDocReady(false);
        setProfile(loadGuestProfile());
        setOrders(loadGuestOrders());
        setSpinLogs([]);
        return;
      }

      const adminFlag = nextUser.email === ADMIN_EMAIL && nextUser.emailVerified;
      setIsDbAdmin(adminFlag);
    });
    return () => unsub();
  }, []);

  // Sync authenticated player's Firestore document, orders, and spin logs
  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;
    const userDocRef = doc(db, 'users', uid);
    const userDocPath = `users/${uid}`;
    let active = true;
    let retryTimer: number | null = null;
    let retryAttempt = 0;

    const ensureProfileExists = async () => {
      if (!active) return;
      try {
        const snap = await getDoc(userDocRef);
        if (!active) return;

        const adminAccount = user.email === ADMIN_EMAIL && user.emailVerified;

        if (!snap.exists()) {
          const displayName = (user.displayName || user.email?.split('@')[0] || 'ELITE!PLAYER').slice(0, 64);
          const initial = createDefaultPlayerProfile(uid, displayName, adminAccount);
          await setDoc(userDocRef, {
            ...initial,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (adminAccount) {
          const data = snap.data();
          if (data.role !== 'admin' || !data.unlimitedCurrency) {
            await updateDoc(userDocRef, {
              role: 'admin',
              unlimitedCurrency: true,
              ownedOutfits: [...ALL_UNLOCKABLE_OUTFITS],
              ownedWings: [...ALL_UNLOCKABLE_WINGS],
              ownedHeadpieces: [...ALL_UNLOCKABLE_HEADPIECES],
              ownedShoulders: [...ALL_UNLOCKABLE_SHOULDERS],
              ownedAuras: [...ALL_UNLOCKABLE_AURAS],
              ownedEmotes: [...ALL_UNLOCKABLE_EMOTES],
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          // Existing non-admin account: revoke any old auto-granted starter outfits/emotes/accessories
          // while strictly preserving every outfit or emote genuinely gifted by Admin via Mail!
          const data = snap.data();
          const rawOutfits = Array.isArray(data.ownedOutfits)
            ? data.ownedOutfits.filter((v): v is string => typeof v === 'string')
            : [];
          const rawEmotes = Array.isArray(data.ownedEmotes)
            ? data.ownedEmotes.filter((v): v is string => typeof v === 'string')
            : [];
          const hasLegacyOutfit = rawOutfits.some((id) =>
            LEGACY_STARTER_OUTFITS_TO_REVOKE.includes(id),
          );
          const hasLegacyEmote = rawEmotes.some((id) =>
            LEGACY_STARTER_EMOTES_TO_REVOKE.includes(id),
          );
          const hasExtraGear =
            (Array.isArray(data.ownedWings) && data.ownedWings.some((v) => v !== 'none')) ||
            (Array.isArray(data.ownedHeadpieces) && data.ownedHeadpieces.some((v) => v !== 'none')) ||
            (Array.isArray(data.ownedShoulders) && data.ownedShoulders.some((v) => v !== 'none')) ||
            (Array.isArray(data.ownedAuras) && data.ownedAuras.some((v) => v !== 'none'));

          if (hasLegacyOutfit || hasLegacyEmote || hasExtraGear) {
            const claimedGiftOutfits = new Set<string>();
            const claimedGiftEmotes = new Set<string>();
            try {
              const mailSnap = await getDocs(
                query(
                  collection(db, 'users', uid, 'mails'),
                  where('recipientUid', '==', uid),
                  limit(100),
                ),
              );
              mailSnap.forEach((docSnap) => {
                const m = docSnap.data();
                if (m.isClaimed === true) {
                  if (typeof m.rewardOutfitId === 'string' && m.rewardOutfitId.trim()) {
                    claimedGiftOutfits.add(m.rewardOutfitId.trim());
                  }
                  if (typeof m.rewardEmoteId === 'string' && m.rewardEmoteId.trim()) {
                    claimedGiftEmotes.add(m.rewardEmoteId.trim());
                  }
                }
              });
            } catch {
              // If mail lookup fails transiently, keep default + non-legacy items only
            }

            const cleanedOutfits = uniqueBounded(
              [
                DEFAULT_BETA_OUTFIT_ID,
                ...rawOutfits.filter(
                  (id) =>
                    id === DEFAULT_BETA_OUTFIT_ID ||
                    claimedGiftOutfits.has(id) ||
                    !LEGACY_STARTER_OUTFITS_TO_REVOKE.includes(id),
                ),
                ...Array.from(claimedGiftOutfits),
              ],
              100,
            );
            const cleanedEmotes = uniqueBounded(
              [
                ...rawEmotes.filter(
                  (id) =>
                    claimedGiftEmotes.has(id) ||
                    !LEGACY_STARTER_EMOTES_TO_REVOKE.includes(id),
                ),
                ...Array.from(claimedGiftEmotes),
              ],
              50,
            );

            const outfitsChanged =
              cleanedOutfits.length !== rawOutfits.length ||
              cleanedOutfits.some((id, idx) => rawOutfits[idx] !== id);
            const emotesChanged =
              cleanedEmotes.length !== rawEmotes.length ||
              cleanedEmotes.some((id, idx) => rawEmotes[idx] !== id);

            if (outfitsChanged || emotesChanged || hasExtraGear) {
              await updateDoc(userDocRef, {
                ownedOutfits: cleanedOutfits,
                ownedEmotes: cleanedEmotes,
                ownedWings: [...STARTER_OWNED_WINGS],
                ownedHeadpieces: [...STARTER_OWNED_HEADPIECES],
                ownedShoulders: [...STARTER_OWNED_SHOULDERS],
                ownedAuras: [...STARTER_OWNED_AURAS],
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (err) {
        if (!active) return;
        if (isFirestoreOfflineError(err)) {
          if (retryAttempt < 6) {
            const delayMs = Math.min(12000, 1800 * Math.pow(1.7, retryAttempt));
            retryAttempt += 1;
            retryTimer = window.setTimeout(() => {
              void ensureProfileExists();
            }, delayMs);
          }
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, userDocPath);
      }
    };

    const onOnlineRetry = () => {
      if (!active) return;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      retryAttempt = 0;
      void ensureProfileExists();
    };
    window.addEventListener('online', onOnlineRetry);

    void ensureProfileExists();

    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (!snap.exists()) return;
        setUserDocReady(true);
        const data = snap.data();
        const isVerifiedAdmin = user.email === ADMIN_EMAIL && user.emailVerified;
        const fallback = createDefaultPlayerProfile(
          uid,
          user.displayName || 'ELITE!PLAYER',
          isVerifiedAdmin,
        );
        setProfile({
          uid,
          displayName: typeof data.displayName === 'string' ? data.displayName : fallback.displayName,
          nameLocked: Boolean(data.nameLocked),
          role: isVerifiedAdmin ? 'admin' : 'player',
          gold: typeof data.gold === 'number' ? data.gold : fallback.gold,
          diamonds: typeof data.diamonds === 'number' ? data.diamonds : fallback.diamonds,
          unlimitedCurrency: isVerifiedAdmin && Boolean(data.unlimitedCurrency),
          primePoints: typeof data.primePoints === 'number' ? data.primePoints : 0,
          totalTopUpDiamonds: typeof data.totalTopUpDiamonds === 'number' ? data.totalTopUpDiamonds : 0,
          membershipTier:
            data.membershipTier === 'weekly' || data.membershipTier === 'monthly'
              ? data.membershipTier
              : 'none',
          membershipExpiresAt: typeof data.membershipExpiresAt === 'number' ? data.membershipExpiresAt : 0,
          lastDailyClaimAt: typeof data.lastDailyClaimAt === 'number' ? data.lastDailyClaimAt : 0,
          ownedOutfits: isVerifiedAdmin
            ? Array.isArray(data.ownedOutfits)
              ? data.ownedOutfits
              : fallback.ownedOutfits
            : uniqueBounded(
                [
                  ...STARTER_OWNED_OUTFITS,
                  ...(Array.isArray(data.ownedOutfits)
                    ? data.ownedOutfits.filter((v): v is string => typeof v === 'string')
                    : []),
                ],
                100,
              ),
          ownedWings: isVerifiedAdmin
            ? Array.isArray(data.ownedWings)
              ? data.ownedWings
              : fallback.ownedWings
            : [...STARTER_OWNED_WINGS],
          ownedHeadpieces: isVerifiedAdmin
            ? Array.isArray(data.ownedHeadpieces)
              ? data.ownedHeadpieces
              : fallback.ownedHeadpieces
            : [...STARTER_OWNED_HEADPIECES],
          ownedShoulders: isVerifiedAdmin
            ? Array.isArray(data.ownedShoulders)
              ? data.ownedShoulders
              : fallback.ownedShoulders
            : [...STARTER_OWNED_SHOULDERS],
          ownedAuras: isVerifiedAdmin
            ? Array.isArray(data.ownedAuras)
              ? data.ownedAuras
              : fallback.ownedAuras
            : [...STARTER_OWNED_AURAS],
          ownedEmotes: isVerifiedAdmin
            ? Array.isArray(data.ownedEmotes)
              ? data.ownedEmotes
              : fallback.ownedEmotes
            : uniqueBounded(
                [
                  ...STARTER_OWNED_EMOTES,
                  ...(Array.isArray(data.ownedEmotes)
                    ? data.ownedEmotes.filter((v): v is string => typeof v === 'string')
                    : []),
                ],
                50,
              ),
          claimedTopUpMilestones: Array.isArray(data.claimedTopUpMilestones) ? data.claimedTopUpMilestones : [],
          pityCosmic: typeof data.pityCosmic === 'number' ? data.pityCosmic : 50,
          pityEmote: typeof data.pityEmote === 'number' ? data.pityEmote : 50,
          pityGirls: typeof data.pityGirls === 'number' ? data.pityGirls : 50,
          pityEvo: typeof data.pityEvo === 'number' ? data.pityEvo : 50,
          pityGold: typeof data.pityGold === 'number' ? data.pityGold : 30,
          totalKills: typeof data.totalKills === 'number' ? data.totalKills : 0,
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, userDocPath);
      },
    );

    const ordersPath = `users/${uid}/topupOrders`;
    const ordersQ = query(
      collection(db, ordersPath),
      where('uid', '==', uid),
      limit(30),
    );
    const unsubOrders = onSnapshot(
      ordersQ,
      (snap) => {
        const list: TopUpOrderRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
            return {
              orderId: String(data.orderId || d.id),
              uid: String(data.uid || uid),
              packId: String(data.packId || ''),
              packName: String(data.packName || ''),
              amountInr: Number(data.amountInr || 0),
              diamondsGranted: Number(data.diamondsGranted || 0),
              paymentMethod: (data.paymentMethod || 'upi') as PaymentMethod,
              status: 'completed' as const,
              createdAtMs: ts,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, ordersPath);
      },
    );

    const spinsPath = `users/${uid}/spinLogs`;
    const spinsQ = query(
      collection(db, spinsPath),
      where('uid', '==', uid),
      limit(30),
    );
    const unsubSpins = onSnapshot(
      spinsQ,
      (snap) => {
        const list: SpinLogRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
            return {
              spinId: String(data.spinId || d.id),
              uid: String(data.uid || uid),
              bannerId: (data.bannerId || 'cosmic') as RoyaleBannerId,
              spinCount: Number(data.spinCount || 1),
              currencyType: (data.currencyType || 'diamonds') as 'diamonds' | 'gold' | 'admin_free',
              cost: Number(data.cost || 0),
              rewardIds: Array.isArray(data.rewardIds) ? data.rewardIds : [],
              createdAtMs: ts,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setSpinLogs(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, spinsPath);
      },
    );

    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      window.removeEventListener('online', onOnlineRetry);
      unsubProfile();
      unsubOrders();
      unsubSpins();
    };
  }, [authReady, user, isDbAdmin]);

  const persistProfilePatch = useCallback(
    async (patch: Partial<PlayerEconomyProfile>) => {
      const sanitized: Partial<PlayerEconomyProfile> = { ...patch };
      if (sanitized.displayName !== undefined) {
        sanitized.displayName = sanitized.displayName.trim().slice(0, 64) || 'ELITE!PLAYER';
      }
      if (sanitized.gold !== undefined) sanitized.gold = clampInt(sanitized.gold, 0, 999999999);
      if (sanitized.diamonds !== undefined) sanitized.diamonds = clampInt(sanitized.diamonds, 0, 999999999);
      if (sanitized.primePoints !== undefined) sanitized.primePoints = clampInt(sanitized.primePoints, 0, 10000000);
      if (sanitized.totalTopUpDiamonds !== undefined) {
        sanitized.totalTopUpDiamonds = clampInt(sanitized.totalTopUpDiamonds, 0, 10000000);
      }
      if (sanitized.ownedOutfits) sanitized.ownedOutfits = uniqueBounded(sanitized.ownedOutfits, 100);
      if (sanitized.ownedWings) sanitized.ownedWings = uniqueBounded(sanitized.ownedWings, 50);
      if (sanitized.ownedHeadpieces) sanitized.ownedHeadpieces = uniqueBounded(sanitized.ownedHeadpieces, 50);
      if (sanitized.ownedShoulders) sanitized.ownedShoulders = uniqueBounded(sanitized.ownedShoulders, 50);
      if (sanitized.ownedAuras) sanitized.ownedAuras = uniqueBounded(sanitized.ownedAuras, 50);
      if (sanitized.ownedEmotes) sanitized.ownedEmotes = uniqueBounded(sanitized.ownedEmotes, 50);
      if (sanitized.claimedTopUpMilestones) {
        sanitized.claimedTopUpMilestones = uniqueBounded(sanitized.claimedTopUpMilestones, 20);
      }
      if (sanitized.pityCosmic !== undefined) sanitized.pityCosmic = clampInt(sanitized.pityCosmic, 0, 50);
      if (sanitized.pityEmote !== undefined) sanitized.pityEmote = clampInt(sanitized.pityEmote, 0, 50);
      if (sanitized.pityGirls !== undefined) sanitized.pityGirls = clampInt(sanitized.pityGirls, 0, 50);
      if (sanitized.pityEvo !== undefined) sanitized.pityEvo = clampInt(sanitized.pityEvo, 0, 50);
      if (sanitized.pityGold !== undefined) sanitized.pityGold = clampInt(sanitized.pityGold, 0, 50);
      if (sanitized.totalKills !== undefined) sanitized.totalKills = clampInt(sanitized.totalKills, 0, 1000000);

      // Update local state immediately for snappy UX
      setProfile((prev) => ({ ...prev, ...sanitized }));

      if (!user) return;
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user],
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in successfully! Profile synced.');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const isTopLevelWindow = typeof window !== 'undefined' && window.self === window.top;
      if (
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') &&
        isTopLevelWindow
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const msg =
            redirectErr instanceof Error
              ? redirectErr.message
              : 'Popup blocked. Please allow popups in your browser and try again.';
          setAuthError(msg);
          return;
        }
      }
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Browser blocked the Google login popup. Please allow popups for this site and tap Continue with Google again.',
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      showToast('Signed out. Switched to Guest mode.');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const spinRoyale = useCallback(
    async (bannerId: RoyaleBannerId, spinCount: 1 | 5): Promise<SpinOutcome> => {
      const banner = ROYALE_BANNERS.find((b) => b.id === bannerId);
      if (!banner) {
        return { ok: false, results: [], spent: 0, currencyType: 'diamonds' };
      }

      const cur = profileRef.current;
      const cost = spinCount === 5 ? banner.fiveCost : banner.singleCost;
      const freeAdmin = isAdmin && cur.unlimitedCurrency;
      const currencyType: 'diamonds' | 'gold' | 'admin_free' = freeAdmin
        ? 'admin_free'
        : banner.currency;

      if (!freeAdmin) {
        if (banner.currency === 'diamonds' && cur.diamonds < cost) {
          return { ok: false, reason: 'insufficient_diamonds', results: [], spent: 0, currencyType: 'diamonds' };
        }
        if (banner.currency === 'gold' && cur.gold < cost) {
          return { ok: false, reason: 'insufficient_gold', results: [], spent: 0, currencyType: 'gold' };
        }
      }

      // Mutable working copies for multi-spin batch
      let nextGold = freeAdmin ? cur.gold : banner.currency === 'gold' ? cur.gold - cost : cur.gold;
      let nextDiamonds = freeAdmin
        ? cur.diamonds
        : banner.currency === 'diamonds'
          ? cur.diamonds - cost
          : cur.diamonds;
      let nextPity = cur[banner.pityField];
      const nextOutfits = new Set(cur.ownedOutfits);
      const nextWings = new Set(cur.ownedWings);
      const nextHeadpieces = new Set(cur.ownedHeadpieces);
      const nextShoulders = new Set(cur.ownedShoulders);
      const nextAuras = new Set(cur.ownedAuras);
      const nextEmotes = new Set(cur.ownedEmotes);

      const allPool = [...banner.grandPrizes, ...banner.otherPrizes];
      const results: SpinResultItem[] = [];

      for (let i = 0; i < spinCount; i++) {
        nextPity = Math.max(0, nextPity - 1);
        let rolled: RoyalePrize;

        if (nextPity <= 0) {
          // Guaranteed Grand Prize! Prefer unowned grand prize first
          const unownedGrand = banner.grandPrizes.filter((gp) => {
            if (!gp.itemId) return true;
            if (gp.kind === 'outfit') return !nextOutfits.has(gp.itemId);
            if (gp.kind === 'wing') return !nextWings.has(gp.itemId);
            if (gp.kind === 'headpiece') return !nextHeadpieces.has(gp.itemId);
            if (gp.kind === 'shoulder') return !nextShoulders.has(gp.itemId);
            if (gp.kind === 'aura') return !nextAuras.has(gp.itemId);
            if (gp.kind === 'emote') return !nextEmotes.has(gp.itemId);
            return true;
          });
          const pickFrom = unownedGrand.length > 0 ? unownedGrand : banner.grandPrizes;
          rolled = pickFrom[Math.floor(Math.random() * pickFrom.length)];
          nextPity = banner.maxPity;
        } else {
          rolled = pickWeightedPrize(allPool);
          if (rolled.tier === 'grand') {
            nextPity = banner.maxPity;
          }
        }

        let isDuplicate = false;
        let refundGold = 0;
        let refundDiamonds = 0;

        if (rolled.kind === 'gold') {
          nextGold += rolled.amount ?? 500;
        } else if (rolled.kind === 'diamonds') {
          nextDiamonds += rolled.amount ?? 20;
        } else if (rolled.itemId) {
          const checkAndAdd = (set: Set<string>, id: string) => {
            if (set.has(id)) {
              isDuplicate = true;
            } else {
              set.add(id);
            }
          };
          if (rolled.kind === 'outfit') checkAndAdd(nextOutfits, rolled.itemId);
          else if (rolled.kind === 'wing') checkAndAdd(nextWings, rolled.itemId);
          else if (rolled.kind === 'headpiece') checkAndAdd(nextHeadpieces, rolled.itemId);
          else if (rolled.kind === 'shoulder') checkAndAdd(nextShoulders, rolled.itemId);
          else if (rolled.kind === 'aura') checkAndAdd(nextAuras, rolled.itemId);
          else if (rolled.kind === 'emote') checkAndAdd(nextEmotes, rolled.itemId);

          if (isDuplicate) {
            refundGold = rolled.duplicateGold ?? 350;
            refundDiamonds = rolled.duplicateDiamonds ?? 0;
            nextGold += refundGold;
            nextDiamonds += refundDiamonds;
          }
        }

        results.push({ prize: rolled, isDuplicate, refundGold, refundDiamonds });
      }

      const patch: Partial<PlayerEconomyProfile> = {
        gold: nextGold,
        diamonds: nextDiamonds,
        ownedOutfits: Array.from(nextOutfits),
        ownedWings: Array.from(nextWings),
        ownedHeadpieces: Array.from(nextHeadpieces),
        ownedShoulders: Array.from(nextShoulders),
        ownedAuras: Array.from(nextAuras),
        ownedEmotes: Array.from(nextEmotes),
        [banner.pityField]: nextPity,
      };

      await persistProfilePatch(patch);

      const spinId = makeSafeId('spin');
      const rewardIds = results.map((r) => r.prize.id).slice(0, 10);
      if (user) {
        const logPath = `users/${user.uid}/spinLogs/${spinId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'spinLogs', spinId), {
            spinId,
            uid: user.uid,
            bannerId,
            spinCount,
            currencyType,
            cost: freeAdmin ? 0 : cost,
            rewardIds,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, logPath);
        }
      } else {
        setSpinLogs((prev) => [
          {
            spinId,
            uid: 'guest_local',
            bannerId,
            spinCount,
            currencyType,
            cost: freeAdmin ? 0 : cost,
            rewardIds,
            createdAtMs: Date.now(),
          },
          ...prev.slice(0, 19),
        ]);
      }

      return { ok: true, results, spent: freeAdmin ? 0 : cost, currencyType };
    },
    [isAdmin, persistProfilePatch, user],
  );

  const purchaseTopUpPack = useCallback(
    async (packId: string, paymentMethod: PaymentMethod): Promise<TopUpOrderRecord | null> => {
      const pack = TOP_UP_PACKS.find((p) => p.id === packId);
      if (!pack) return null;

      const cur = profileRef.current;
      const totalDiamonds = pack.diamonds + pack.bonusDiamonds;
      const orderId = makeSafeId('ord');
      const isFreeAdminClaim = paymentMethod === 'admin_grant' && isAdmin;

      await persistProfilePatch({
        diamonds: cur.diamonds + totalDiamonds,
        primePoints: cur.primePoints + totalDiamonds,
        totalTopUpDiamonds: cur.totalTopUpDiamonds + pack.diamonds,
      });

      const receipt: TopUpOrderRecord = {
        orderId,
        uid: user?.uid ?? 'guest_local',
        packId: pack.id,
        packName: `${pack.label}${pack.bonusDiamonds > 0 ? ` (+${pack.bonusDiamonds})` : ''}`,
        amountInr: isFreeAdminClaim ? 0 : pack.priceInr,
        diamondsGranted: totalDiamonds,
        paymentMethod: isFreeAdminClaim ? 'admin_grant' : paymentMethod,
        status: 'completed',
        createdAtMs: Date.now(),
      };

      if (user) {
        const orderPath = `users/${user.uid}/topupOrders/${orderId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'topupOrders', orderId), {
            orderId: receipt.orderId,
            uid: user.uid,
            packId: receipt.packId,
            packName: receipt.packName.slice(0, 64),
            amountInr: receipt.amountInr,
            diamondsGranted: receipt.diamondsGranted,
            paymentMethod: receipt.paymentMethod,
            status: 'completed',
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, orderPath);
        }
      } else {
        setOrders((prev) => [receipt, ...prev.slice(0, 29)]);
      }

      showToast(`+${totalDiamonds.toLocaleString()} Diamonds added to your account!`);
      return receipt;
    },
    [isAdmin, persistProfilePatch, showToast, user],
  );

  const purchaseMembership = useCallback(
    async (tier: 'weekly' | 'monthly', paymentMethod: PaymentMethod): Promise<TopUpOrderRecord | null> => {
      const plan = MEMBERSHIP_PLANS.find((m) => m.id === tier);
      if (!plan) return null;

      const cur = profileRef.current;
      const now = Date.now();
      const durationMs = plan.durationDays * 24 * 60 * 60 * 1000;
      const baseExpiry = Math.max(now, cur.membershipExpiresAt || 0);
      const orderId = makeSafeId('mem');
      const isFreeAdminClaim = paymentMethod === 'admin_grant' && isAdmin;

      await persistProfilePatch({
        diamonds: cur.diamonds + plan.instantDiamonds,
        primePoints: cur.primePoints + plan.instantDiamonds * 2,
        totalTopUpDiamonds: cur.totalTopUpDiamonds + plan.instantDiamonds,
        membershipTier: tier,
        membershipExpiresAt: baseExpiry + durationMs,
      });

      const receipt: TopUpOrderRecord = {
        orderId,
        uid: user?.uid ?? 'guest_local',
        packId: `membership_${tier}`,
        packName: plan.name,
        amountInr: isFreeAdminClaim ? 0 : plan.priceInr,
        diamondsGranted: plan.instantDiamonds,
        paymentMethod: isFreeAdminClaim ? 'admin_grant' : paymentMethod,
        status: 'completed',
        createdAtMs: now,
      };

      if (user) {
        const orderPath = `users/${user.uid}/topupOrders/${orderId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'topupOrders', orderId), {
            orderId: receipt.orderId,
            uid: user.uid,
            packId: receipt.packId,
            packName: receipt.packName.slice(0, 64),
            amountInr: receipt.amountInr,
            diamondsGranted: receipt.diamondsGranted,
            paymentMethod: receipt.paymentMethod,
            status: 'completed',
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, orderPath);
        }
      } else {
        setOrders((prev) => [receipt, ...prev.slice(0, 29)]);
      }

      showToast(`${plan.name} activated! +${plan.instantDiamonds} Diamonds credited.`);
      return receipt;
    },
    [isAdmin, persistProfilePatch, showToast, user],
  );

  const claimDailyMembershipDiamonds = useCallback(async () => {
    const cur = profileRef.current;
    const now = Date.now();
    if (cur.membershipTier === 'none' || cur.membershipExpiresAt < now) {
      showToast('Activate Weekly or Monthly Membership first.');
      return false;
    }
    const dayMs = 24 * 60 * 60 * 1000;
    if (now - cur.lastDailyClaimAt < dayMs) {
      showToast('Daily Diamonds already claimed today! Come back tomorrow.');
      return false;
    }
    const plan = MEMBERSHIP_PLANS.find((m) => m.id === cur.membershipTier);
    const amount = plan?.dailyDiamonds ?? 60;
    await persistProfilePatch({
      diamonds: cur.diamonds + amount,
      lastDailyClaimAt: now,
    });
    showToast(`Claimed +${amount} Daily Membership Diamonds!`);
    return true;
  }, [persistProfilePatch, showToast]);

  const claimTopUpMilestone = useCallback(
    async (milestoneId: string) => {
      const milestone = TOP_UP_MILESTONES.find((m) => m.id === milestoneId);
      if (!milestone) return false;
      const cur = profileRef.current;
      if (cur.claimedTopUpMilestones.includes(milestoneId)) return false;
      if (!hasUnlimitedCurrency && cur.totalTopUpDiamonds < milestone.requiredDiamonds) {
        showToast(`Top up ${milestone.requiredDiamonds} Diamonds total to unlock this bonus!`);
        return false;
      }

      const patch: Partial<PlayerEconomyProfile> = {
        claimedTopUpMilestones: [...cur.claimedTopUpMilestones, milestoneId],
      };

      if (milestone.rewardKind === 'wing' && milestone.rewardItemId) {
        patch.ownedWings = [...cur.ownedWings, milestone.rewardItemId];
      } else if (milestone.rewardKind === 'aura' && milestone.rewardItemId) {
        patch.ownedAuras = [...cur.ownedAuras, milestone.rewardItemId];
      } else if (milestone.rewardKind === 'outfit' && milestone.rewardItemId) {
        patch.ownedOutfits = [...cur.ownedOutfits, milestone.rewardItemId];
      } else if (milestone.rewardKind === 'gold') {
        patch.gold = cur.gold + (milestone.rewardAmount ?? 2500);
      }

      await persistProfilePatch(patch);
      showToast(`Claimed Top-Up Bonus: ${milestone.title}!`);
      return true;
    },
    [hasUnlimitedCurrency, persistProfilePatch, showToast],
  );

  const rewardArenaKills = useCallback(
    async (killsDelta: number) => {
      if (killsDelta <= 0) return;
      const cur = profileRef.current;
      const goldGain = killsDelta * 150;
      await persistProfilePatch({
        gold: cur.gold + goldGain,
        totalKills: cur.totalKills + killsDelta,
      });
    },
    [persistProfilePatch],
  );

  const grantMailRewards = useCallback(
    async (
      addGold: number,
      addDiamonds: number,
      addOutfitId?: string,
      addEmoteId?: string,
    ) => {
      const cleanOutfit = typeof addOutfitId === 'string' && addOutfitId.trim() ? addOutfitId.trim() : '';
      const cleanEmote = typeof addEmoteId === 'string' && addEmoteId.trim() ? addEmoteId.trim() : '';
      if (addGold <= 0 && addDiamonds <= 0 && !cleanOutfit && !cleanEmote) return;
      const cur = profileRef.current;
      const patch: Partial<PlayerEconomyProfile> = {};
      if (addGold > 0) patch.gold = cur.gold + Math.max(0, addGold);
      if (addDiamonds > 0) patch.diamonds = cur.diamonds + Math.max(0, addDiamonds);
      if (cleanOutfit) {
        patch.ownedOutfits = uniqueBounded([...cur.ownedOutfits, cleanOutfit], 100);
      }
      if (cleanEmote) {
        patch.ownedEmotes = uniqueBounded([...cur.ownedEmotes, cleanEmote], 50);
      }
      await persistProfilePatch(patch);
    },
    [persistProfilePatch],
  );

  const spendGoldForGift = useCallback(
    async (goldCost: number): Promise<boolean> => {
      if (goldCost <= 0) return true;
      const cur = profileRef.current;
      const freeAdmin = isAdmin && cur.unlimitedCurrency;
      if (!freeAdmin && cur.gold < goldCost) {
        showToast(`Need ${goldCost.toLocaleString()} Gold to send this gift.`);
        return false;
      }
      if (!freeAdmin) {
        await persistProfilePatch({ gold: cur.gold - goldCost });
      }
      return true;
    },
    [isAdmin, persistProfilePatch, showToast],
  );

  const grantMallRewards = useCallback(
    async (addGold: number, addEventTokens: number, addShards: number, reason: string) => {
      const safeGold = Math.max(0, Math.round(addGold));
      const safeTokens = Math.max(0, Math.round(addEventTokens));
      const safeShards = Math.max(0, Math.round(addShards));
      if (safeGold === 0 && safeTokens === 0 && safeShards === 0) return;
      const cur = profileRef.current;
      await persistProfilePatch({
        gold: cur.gold + safeGold,
        primePoints: cur.primePoints + safeTokens,
        diamonds: cur.diamonds + safeShards,
      });
      showToast(
        `${reason}: +${safeGold} Gold, +${safeTokens} Tokens, +${safeShards} Shards!`,
      );
    },
    [persistProfilePatch, showToast],
  );

  const updateDisplayName = useCallback(
    async (nextName: string) => {
      if (!isAdmin && profileRef.current.nameLocked) {
        showToast('Your player name is permanent and cannot be changed.');
        return;
      }
      const cleaned = nextName.trim().slice(0, 64);
      if (!cleaned) return;
      await persistProfilePatch({ displayName: cleaned });
    },
    [isAdmin, persistProfilePatch, showToast],
  );

  const lockPermanentDisplayName = useCallback(
    async (nextName: string): Promise<boolean> => {
      if (!user) return false;
      if (!isAdmin && profileRef.current.nameLocked) {
        showToast('Your player name is already permanently locked.');
        return false;
      }
      const cleaned = nextName.trim().slice(0, 20);
      if (cleaned.length < 3) {
        showToast('Name must be at least 3 characters.');
        return false;
      }
      await persistProfilePatch({
        displayName: cleaned,
        nameLocked: true,
      });
      showToast(`Welcome, ${cleaned}! Your player name is now permanently locked.`);
      return true;
    },
    [isAdmin, persistProfilePatch, showToast, user],
  );

  // Admin-only Treasury controls
  const toggleAdminUnlimited = useCallback(
    async (enabled: boolean) => {
      if (!isAdmin) return;
      await persistProfilePatch({ unlimitedCurrency: enabled });
      showToast(enabled ? 'Admin Unlimited Currency (∞) ENABLED' : 'Switched to Finite Balance Test Mode');
    },
    [isAdmin, persistProfilePatch, showToast],
  );

  const adminGrantCurrency = useCallback(
    async (addDiamonds: number, addGold: number) => {
      if (!isAdmin) return;
      const cur = profileRef.current;
      await persistProfilePatch({
        diamonds: cur.diamonds + addDiamonds,
        gold: cur.gold + addGold,
      });
      showToast(`Admin Treasury: +${addDiamonds.toLocaleString()} 💎 & +${addGold.toLocaleString()} 🪙`);
    },
    [isAdmin, persistProfilePatch, showToast],
  );

  const adminUnlockAllItems = useCallback(async () => {
    if (!isAdmin) return;
    await persistProfilePatch({
      ownedOutfits: [...ALL_UNLOCKABLE_OUTFITS],
      ownedWings: [...ALL_UNLOCKABLE_WINGS],
      ownedHeadpieces: [...ALL_UNLOCKABLE_HEADPIECES],
      ownedShoulders: [...ALL_UNLOCKABLE_SHOULDERS],
      ownedAuras: [...ALL_UNLOCKABLE_AURAS],
      ownedEmotes: [...ALL_UNLOCKABLE_EMOTES],
    });
    showToast('Admin Unlock: All Outfits, Wings, Accessories & Emotes unlocked!');
  }, [isAdmin, persistProfilePatch, showToast]);

  const adminResetInventory = useCallback(async () => {
    if (!isAdmin) return;
    await persistProfilePatch({
      ownedOutfits: [...STARTER_OWNED_OUTFITS],
      ownedWings: [...STARTER_OWNED_WINGS],
      ownedHeadpieces: [...STARTER_OWNED_HEADPIECES],
      ownedShoulders: [...STARTER_OWNED_SHOULDERS],
      ownedAuras: [...STARTER_OWNED_AURAS],
      ownedEmotes: [...STARTER_OWNED_EMOTES],
      pityCosmic: 50,
      pityEmote: 50,
      pityGirls: 50,
      pityEvo: 50,
      pityGold: 30,
    });
    showToast('Inventory reset to starter gear for Luck Royale testing.');
  }, [isAdmin, persistProfilePatch, showToast]);

  const checkOwned = useCallback(
    (prize: RoyalePrize) => isPrizeOwned(profile, prize),
    [profile],
  );

  return {
    user,
    authReady,
    userDocReady,
    authBusy,
    authError,
    isAdmin,
    hasUnlimitedCurrency,
    profile,
    orders,
    spinLogs,
    statusToast,
    showToast,
    signInWithGoogle,
    signOutUser,
    spinRoyale,
    purchaseTopUpPack,
    purchaseMembership,
    claimDailyMembershipDiamonds,
    claimTopUpMilestone,
    rewardArenaKills,
    grantMailRewards,
    grantMallRewards,
    spendGoldForGift,
    updateDisplayName,
    lockPermanentDisplayName,
    toggleAdminUnlimited,
    adminGrantCurrency,
    adminUnlockAllItems,
    adminResetInventory,
    checkOwned,
  };
}
