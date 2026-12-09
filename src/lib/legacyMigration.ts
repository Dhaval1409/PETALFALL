import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth } from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { auth, db } from '../firebase';

const LEGACY_APP_NAME = 'petalfall-legacy-source';

const LEGACY_FIREBASE_CONFIG = {
  projectId: 'potent-paratext-3q6d2',
  appId: '1:1059258810390:web:177495f9aa8f659e77f537',
  apiKey: 'AIzaSyAKgXfW3BAstxXlJjX7p8blR0gL4-dvG_M',
  authDomain: 'potent-paratext-3q6d2.firebaseapp.com',
  storageBucket: 'potent-paratext-3q6d2.firebasestorage.app',
  messagingSenderId: '1059258810390',
};

const LEGACY_DB_ID = 'ai-studio-r15studiorobloxc-7850b32b-acc8-4fba-86a2-3fb66431e2c4';

const VALID_PLAY_ROLES = new Set(['Rusher', 'Sniper', 'Support', 'IGL', 'Flanker']);
const VALID_TIERS = new Set(['none', 'weekly', 'monthly']);

let cachedLegacyApp: FirebaseApp | null = null;
let cachedLegacyAuth: Auth | null = null;
let cachedLegacyDb: Firestore | null = null;

function getLegacyFirebase(): { legacyAuth: Auth; legacyDb: Firestore } {
  if (!cachedLegacyApp) {
    const existing = getApps().find((a) => a.name === LEGACY_APP_NAME);
    cachedLegacyApp = existing ?? initializeApp(LEGACY_FIREBASE_CONFIG, LEGACY_APP_NAME);
  }
  if (!cachedLegacyAuth) {
    cachedLegacyAuth = getAuth(cachedLegacyApp);
  }
  if (!cachedLegacyDb) {
    try {
      cachedLegacyDb = initializeFirestore(
        cachedLegacyApp,
        {
          experimentalForceLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 20 },
        },
        LEGACY_DB_ID,
      );
    } catch {
      cachedLegacyDb = getFirestore(cachedLegacyApp, LEGACY_DB_ID);
    }
  }
  return { legacyAuth: cachedLegacyAuth, legacyDb: cachedLegacyDb };
}

function clampNum(val: unknown, min: number, max: number, fallback = min): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function mergeStringLists(a: unknown, b: unknown, maxLen: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const addList = (src: unknown) => {
    if (!Array.isArray(src)) return;
    for (const item of src) {
      if (typeof item === 'string' && item.length > 0 && !seen.has(item)) {
        seen.add(item);
        out.push(item);
        if (out.length >= maxLen) return;
      }
    }
  };
  addList(a);
  addList(b);
  return out.slice(0, maxLen);
}

export interface LegacyRestoreResult {
  ok: boolean;
  message: string;
  restoredName?: string;
  gold?: number;
  diamonds?: number;
  outfitsCount?: number;
  level?: number;
  kills?: number;
}

/**
 * Restores a returning player's old economy + social profile data from the previous
 * Firebase database (potent-paratext-3q6d2) into their currently signed-in account
 * on the new petalfall-game Firebase project.
 */
export async function restoreLegacyAccountForCurrentUser(
  isAdmin: boolean,
): Promise<LegacyRestoreResult> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    return { ok: false, message: 'Sign in with Google first to restore your old account.' };
  }

  const { legacyAuth, legacyDb } = getLegacyFirebase();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    login_hint: currentUser.email,
    prompt: 'select_account',
  });

  try {
    const cred = await signInWithPopup(legacyAuth, provider);
    const legacyUser = cred.user;

    if (!legacyUser.email || legacyUser.email.toLowerCase() !== currentUser.email.toLowerCase()) {
      return {
        ok: false,
        message: `Please select the same Gmail (${currentUser.email}) to verify ownership.`,
      };
    }

    const [oldUserSnap, oldPubSnap] = await Promise.all([
      getDoc(doc(legacyDb, 'users', legacyUser.uid)),
      getDoc(doc(legacyDb, 'publicProfiles', legacyUser.uid)),
    ]);

    if (!oldUserSnap.exists() && !oldPubSnap.exists()) {
      return {
        ok: false,
        message: 'No old PETALFALL account data was found for this Gmail in the previous database.',
      };
    }

    const oldUser = oldUserSnap.exists() ? (oldUserSnap.data() as Record<string, unknown>) : null;
    const oldPub = oldPubSnap.exists() ? (oldPubSnap.data() as Record<string, unknown>) : null;

    const newUserRef = doc(db, 'users', currentUser.uid);
    const newPubRef = doc(db, 'publicProfiles', currentUser.uid);

    const [newUserSnap, newPubSnap] = await Promise.all([getDoc(newUserRef), getDoc(newPubRef)]);
    if (!newUserSnap.exists()) {
      return {
        ok: false,
        message: 'Your new account is still initializing — please wait 2 seconds and try again.',
      };
    }

    const curUser = newUserSnap.data() as Record<string, unknown>;
    const curNameLocked = Boolean(curUser.nameLocked);
    const oldDisplayName =
      typeof oldUser?.displayName === 'string' && oldUser.displayName.trim().length > 0
        ? oldUser.displayName.trim().slice(0, 64)
        : typeof oldPub?.displayName === 'string' && oldPub.displayName.trim().length > 0
          ? oldPub.displayName.trim().slice(0, 64)
          : '';

    const canRestoreName = Boolean(oldDisplayName) && (!curNameLocked || isAdmin);

    let restoredGold = clampNum(curUser.gold, 0, 999999999, 0);
    let restoredDiamonds = clampNum(curUser.diamonds, 0, 999999999, 0);
    let restoredOutfitsCount = Array.isArray(curUser.ownedOutfits) ? curUser.ownedOutfits.length : 0;
    let restoredKills = clampNum(curUser.totalKills, 0, 1000000, 0);

    if (oldUser) {
      restoredGold = Math.max(restoredGold, clampNum(oldUser.gold, 0, 999999999, 0));
      restoredDiamonds = Math.max(restoredDiamonds, clampNum(oldUser.diamonds, 0, 999999999, 0));
      restoredKills = Math.max(restoredKills, clampNum(oldUser.totalKills, 0, 1000000, 0));

      const mergedOutfits = mergeStringLists(oldUser.ownedOutfits, curUser.ownedOutfits, 100);
      restoredOutfitsCount = mergedOutfits.length;

      const curTier = String(curUser.membershipTier || 'none');
      const oldTier = String(oldUser.membershipTier || 'none');
      const nextTier =
        curTier === 'monthly' || oldTier === 'monthly'
          ? 'monthly'
          : curTier === 'weekly' || oldTier === 'weekly'
            ? 'weekly'
            : VALID_TIERS.has(oldTier)
              ? oldTier
              : 'none';

      const userPatch: Record<string, unknown> = {
        gold: restoredGold,
        diamonds: restoredDiamonds,
        primePoints: Math.max(
          clampNum(curUser.primePoints, 0, 10000000, 0),
          clampNum(oldUser.primePoints, 0, 10000000, 0),
        ),
        totalTopUpDiamonds: Math.max(
          clampNum(curUser.totalTopUpDiamonds, 0, 10000000, 0),
          clampNum(oldUser.totalTopUpDiamonds, 0, 10000000, 0),
        ),
        membershipTier: nextTier,
        membershipExpiresAt: Math.max(
          clampNum(curUser.membershipExpiresAt, 0, Number.MAX_SAFE_INTEGER, 0),
          clampNum(oldUser.membershipExpiresAt, 0, Number.MAX_SAFE_INTEGER, 0),
        ),
        lastDailyClaimAt: Math.max(
          clampNum(curUser.lastDailyClaimAt, 0, Number.MAX_SAFE_INTEGER, 0),
          clampNum(oldUser.lastDailyClaimAt, 0, Number.MAX_SAFE_INTEGER, 0),
        ),
        ownedOutfits: mergedOutfits,
        ownedWings: mergeStringLists(oldUser.ownedWings, curUser.ownedWings, 50),
        ownedHeadpieces: mergeStringLists(oldUser.ownedHeadpieces, curUser.ownedHeadpieces, 50),
        ownedShoulders: mergeStringLists(oldUser.ownedShoulders, curUser.ownedShoulders, 50),
        ownedAuras: mergeStringLists(oldUser.ownedAuras, curUser.ownedAuras, 50),
        ownedEmotes: mergeStringLists(oldUser.ownedEmotes, curUser.ownedEmotes, 50),
        claimedTopUpMilestones: mergeStringLists(
          oldUser.claimedTopUpMilestones,
          curUser.claimedTopUpMilestones,
          20,
        ),
        pityCosmic: clampNum(oldUser.pityCosmic, 0, 50, clampNum(curUser.pityCosmic, 0, 50, 50)),
        pityEmote: clampNum(oldUser.pityEmote, 0, 50, clampNum(curUser.pityEmote, 0, 50, 50)),
        pityGirls: clampNum(oldUser.pityGirls, 0, 50, clampNum(curUser.pityGirls, 0, 50, 50)),
        pityEvo: clampNum(oldUser.pityEvo, 0, 50, clampNum(curUser.pityEvo, 0, 50, 50)),
        pityGold: clampNum(oldUser.pityGold, 0, 50, clampNum(curUser.pityGold, 0, 50, 30)),
        totalKills: restoredKills,
        updatedAt: serverTimestamp(),
      };

      if (canRestoreName) {
        userPatch.displayName = oldDisplayName;
        userPatch.nameLocked = true;
      }

      await updateDoc(newUserRef, userPatch);
    }

    let restoredLevel = 1;
    if (oldPub && newPubSnap.exists()) {
      const curPub = newPubSnap.data() as Record<string, unknown>;
      const curPubNameLocked = Boolean(curPub.nameLocked);
      restoredLevel = Math.max(
        clampNum(curPub.level, 1, 99, 1),
        clampNum(oldPub.level, 1, 99, 1),
      );
      const nextRankPoints = Math.max(
        clampNum(curPub.rankPoints, 0, 100000, 0),
        clampNum(oldPub.rankPoints, 0, 100000, 0),
      );
      const nextPubKills = Math.max(
        restoredKills,
        clampNum(curPub.totalKills, 0, 1000000, 0),
        clampNum(oldPub.totalKills, 0, 1000000, 0),
      );

      const pubPatch: Record<string, unknown> = {
        guildName: String(oldPub.guildName ?? curPub.guildName ?? '').slice(0, 32),
        bio: String(oldPub.bio ?? curPub.bio ?? '').slice(0, 120),
        language: String(oldPub.language || curPub.language || 'English').slice(0, 24),
        playRole: VALID_PLAY_ROLES.has(String(oldPub.playRole))
          ? String(oldPub.playRole)
          : String(curPub.playRole || 'Rusher'),
        level: restoredLevel,
        rankTier: String(oldPub.rankTier || curPub.rankTier || 'Gold III').slice(0, 32),
        rankPoints: nextRankPoints,
        totalKills: nextPubKills,
        honorScore: clampNum(oldPub.honorScore, 0, 100, clampNum(curPub.honorScore, 0, 100, 100)),
        activeOutfitId: String(oldPub.activeOutfitId || curPub.activeOutfitId || 'girl-pastel-bow').slice(
          0,
          64,
        ),
        showcaseOutfits: mergeStringLists(oldPub.showcaseOutfits, curPub.showcaseOutfits, 6),
        avatarPhotoUrl: String(oldPub.avatarPhotoUrl ?? curPub.avatarPhotoUrl ?? '').slice(0, 512),
        updatedAt: serverTimestamp(),
      };

      if (isAdmin && typeof oldPub.likes === 'number') {
        pubPatch.likes = Math.max(
          clampNum(curPub.likes, 0, 10000000, 0),
          clampNum(oldPub.likes, 0, 10000000, 0),
        );
      }

      if (oldDisplayName && (!curPubNameLocked || isAdmin)) {
        pubPatch.displayName = oldDisplayName;
        pubPatch.nameLocked = true;
      }

      await updateDoc(newPubRef, pubPatch);

      const curGameId = typeof curPub.gameId === 'string' ? curPub.gameId : '';
      if (oldDisplayName && (!curPubNameLocked || isAdmin) && /^[0-9]{6,12}$/.test(curGameId)) {
        await updateDoc(doc(db, 'gameIdDirectory', curGameId), {
          displayName: oldDisplayName,
        }).catch(() => {});
      }
    }

    return {
      ok: true,
      message: `Restored ${oldDisplayName || 'your account'}: ${restoredGold.toLocaleString()} Gold, ${restoredDiamonds.toLocaleString()} Diamonds, ${restoredOutfitsCount} Outfits & Lv.${restoredLevel}!`,
      restoredName: canRestoreName ? oldDisplayName : undefined,
      gold: restoredGold,
      diamonds: restoredDiamonds,
      outfitsCount: restoredOutfitsCount,
      level: restoredLevel,
      kills: restoredKills,
    };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, message: 'Restore cancelled. Click again anytime to recover your old data.' };
    }
    const detail = err instanceof Error ? err.message : 'Could not restore old account data.';
    return { ok: false, message: detail };
  } finally {
    await signOut(legacyAuth).catch(() => {});
  }
}
