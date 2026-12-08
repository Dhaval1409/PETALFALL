import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirestoreOfflineError, OperationType } from '../firebase';
import type { PlayerEconomyProfile } from '../types/economy';
import type { AppMode } from '../types/arena';
import { DEFAULT_OUTFITS } from '../three/robloxClothing';
import { EMOTE_CATALOG } from '../types/rig';
import {
  computeRankFromStats,
  createGuestStarterGlobalChat,
  createGuestStarterMails,
  deriveGameIdFromUid,
  getCanonicalPairId,
  isValidNumericGameId,
  normalizeGameId,
  type DirectChatMessage,
  type DirectChatThread,
  type FriendListEntry,
  type FriendRequestRecord,
  type FriendshipRecord,
  type GlobalChatMessage,
  type MailCategory,
  type PlayerMailRecord,
  type PlayRole,
  type PresenceStatus,
  type PublicPlayerProfile,
} from '../types/social';

const GUEST_PUBLIC_PROFILE_KEY = 'r15-guest-public-profile-v1';
const GUEST_MAILS_KEY = 'r15-guest-mails-v1';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toMillis(ts: unknown, fallback = Date.now()): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function parsePublicProfile(id: string, data: Record<string, unknown>): PublicPlayerProfile {
  return {
    uid: String(data.uid || id),
    gameId: String(data.gameId || deriveGameIdFromUid(id)),
    displayName: String(data.displayName || 'ELITE!PLAYER'),
    nameLocked: Boolean(data.nameLocked),
    guildName: String(data.guildName || 'ELITE!ARMY'),
    bio: String(data.bio || 'Ready for Hospital PVP drop!'),
    language: String(data.language || 'English'),
    playRole: (['Rusher', 'Sniper', 'Support', 'IGL', 'Flanker'].includes(String(data.playRole))
      ? data.playRole
      : 'Rusher') as PlayRole,
    level: Number(data.level || 10),
    rankTier: String(data.rankTier || 'Gold III'),
    rankPoints: Number(data.rankPoints || 1450),
    totalKills: Number(data.totalKills || 0),
    likes: Number(data.likes || 0),
    honorScore: Number(data.honorScore ?? 100),
    activeOutfitId: String(data.activeOutfitId || 'girl-pastel-bow'),
    showcaseOutfits: Array.isArray(data.showcaseOutfits)
      ? (data.showcaseOutfits as string[]).slice(0, 6)
      : ['girl-pastel-bow'],
    avatarPhotoUrl: String(data.avatarPhotoUrl || ''),
    status: (['online', 'in_match', 'offline'].includes(String(data.status))
      ? data.status
      : 'online') as PresenceStatus,
    isAdmin: Boolean(data.isAdmin),
    isPublic: true,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function loadGuestPublicProfile(
  economyProfile: PlayerEconomyProfile,
  activeOutfitId: string,
): PublicPlayerProfile {
  const rank = computeRankFromStats(economyProfile.totalKills, economyProfile.primePoints);
  const base: PublicPlayerProfile = {
    uid: 'guest_local',
    gameId: deriveGameIdFromUid('guest_local'),
    displayName: economyProfile.displayName,
    guildName: 'ELITE!ARMY',
    bio: 'Drop Hospital PVP · Add me with my Game ID!',
    language: 'English',
    playRole: 'Rusher',
    level: rank.level,
    rankTier: rank.rankTier,
    rankPoints: rank.rankPoints,
    totalKills: economyProfile.totalKills,
    likes: 128,
    honorScore: 100,
    activeOutfitId,
    showcaseOutfits: economyProfile.ownedOutfits.slice(0, 3),
    avatarPhotoUrl: '',
    status: 'online',
    isAdmin: false,
    isPublic: true,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };

  try {
    const raw = window.localStorage.getItem(GUEST_PUBLIC_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PublicPlayerProfile>;
      return {
        ...base,
        ...parsed,
        uid: 'guest_local',
        gameId: base.gameId,
        level: rank.level,
        rankTier: rank.rankTier,
        rankPoints: rank.rankPoints,
        totalKills: economyProfile.totalKills,
        activeOutfitId,
        isPublic: true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return base;
}

function loadGuestMails(): PlayerMailRecord[] {
  try {
    const raw = window.localStorage.getItem(GUEST_MAILS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as PlayerMailRecord[];
    }
  } catch {
    // ignore
  }
  return createGuestStarterMails();
}

export interface UseSocialPipelineArgs {
  user: User | null;
  authReady: boolean;
  userDocReady: boolean;
  isAdmin: boolean;
  economyProfile: PlayerEconomyProfile;
  activeOutfitId: string;
  appMode: AppMode;
  guestSession?: {
    active: boolean;
    uid: string;
    displayName: string;
  };
  onGrantMailRewards: (
    gold: number,
    diamonds: number,
    outfitId?: string,
    emoteId?: string,
  ) => Promise<void>;
  onSpendGoldForGift: (gold: number) => Promise<boolean>;
  onSyncDisplayName: (name: string) => Promise<void>;
  onToast: (msg: string) => void;
}

export interface ProfileUpdatePatch {
  displayName?: string;
  guildName?: string;
  bio?: string;
  language?: string;
  playRole?: PlayRole;
  showcaseOutfits?: string[];
}

export function useSocialPipeline({
  user,
  authReady,
  userDocReady,
  isAdmin,
  economyProfile,
  activeOutfitId,
  appMode,
  guestSession,
  onGrantMailRewards,
  onSpendGoldForGift,
  onSyncDisplayName,
  onToast,
}: UseSocialPipelineArgs) {
  const [myPublicProfile, setMyPublicProfile] = useState<PublicPlayerProfile>(() =>
    loadGuestPublicProfile(economyProfile, activeOutfitId),
  );
  const [publicProfileReady, setPublicProfileReady] = useState(false);

  const [incomingRequests, setIncomingRequests] = useState<FriendRequestRecord[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequestRecord[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<PublicPlayerProfile[]>([]);
  const [firestoreGlobalMessages, setFirestoreGlobalMessages] = useState<GlobalChatMessage[]>([]);
  const [wsGlobalMessages, setWsGlobalMessages] = useState<GlobalChatMessage[]>([]);
  const chatWsRef = useRef<WebSocket | null>(null);
  const [directChats, setDirectChats] = useState<DirectChatThread[]>([]);
  const [activeDirectChatId, setActiveDirectChatId] = useState<string | null>(null);
  const [activeDirectMessages, setActiveDirectMessages] = useState<DirectChatMessage[]>([]);
  const [mails, setMails] = useState<PlayerMailRecord[]>(loadGuestMails);

  // Inspected profile state (defaults to null = viewing self when on profile screen)
  const [inspectedProfile, setInspectedProfile] = useState<PublicPlayerProfile | null>(null);
  const [likedTargetUids, setLikedTargetUids] = useState<Record<string, boolean>>({});
  const [searchResult, setSearchResult] = useState<PublicPlayerProfile | null>(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const myProfileRef = useRef(myPublicProfile);
  myProfileRef.current = myPublicProfile;

  // Map of uid -> PublicPlayerProfile hydrated from leaderboard + fetched profiles
  const [profileCache, setProfileCache] = useState<Record<string, PublicPlayerProfile>>({});

  // Persist guest state
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(GUEST_PUBLIC_PROFILE_KEY, JSON.stringify(myPublicProfile));
    } catch {
      // ignore
    }
  }, [user, myPublicProfile]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(GUEST_MAILS_KEY, JSON.stringify(mails.slice(0, 40)));
    } catch {
      // ignore
    }
  }, [user, mails]);

  // Keep guest public profile stats in sync with economy changes
  useEffect(() => {
    if (user) return;
    const rank = computeRankFromStats(economyProfile.totalKills, economyProfile.primePoints);
    setMyPublicProfile((prev) => ({
      ...prev,
      level: rank.level,
      rankTier: rank.rankTier,
      rankPoints: rank.rankPoints,
      totalKills: economyProfile.totalKills,
      activeOutfitId,
      status: appMode === 'arena' ? 'in_match' : 'online',
    }));
  }, [user, economyProfile.totalKills, economyProfile.primePoints, activeOutfitId, appMode]);

  // Live WebSocket Global Chat Relay (/ws/chat) — works for BOTH Signed-In Players & Guests
  useEffect(() => {
    if (!authReady || typeof window === 'undefined') return;
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws/chat`);
        chatWsRef.current = ws;

        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(String(event.data || '')) as {
              type?: string;
              messages?: GlobalChatMessage[];
              message?: GlobalChatMessage;
            };
            if (payload.type === 'chat:history' && Array.isArray(payload.messages)) {
              setWsGlobalMessages(payload.messages.slice(-80));
            } else if (payload.type === 'chat:message' && payload.message?.messageId) {
              const incoming = payload.message;
              setWsGlobalMessages((prev) => {
                if (prev.some((m) => m.messageId === incoming.messageId)) return prev;
                return [...prev.slice(-79), incoming];
              });
            }
          } catch {
            // Ignore malformed WS chat payload
          }
        };

        ws.onclose = () => {
          if (chatWsRef.current === ws) chatWsRef.current = null;
          if (!closed) {
            reconnectTimer = window.setTimeout(connect, 3000);
          }
        };

        ws.onerror = () => {
          try {
            ws.close();
          } catch {
            // ignore
          }
        };
      } catch {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 4000);
        }
      }
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (chatWsRef.current) {
        try {
          chatWsRef.current.close();
        } catch {
          // ignore
        }
        chatWsRef.current = null;
      }
    };
  }, [authReady]);

  // Merged live Global World Chat (Firestore history + Live WS Guest/Player messages)
  const globalMessages: GlobalChatMessage[] = useMemo(() => {
    const map = new Map<string, GlobalChatMessage>();
    for (const m of firestoreGlobalMessages) {
      map.set(m.messageId, m);
    }
    for (const m of wsGlobalMessages) {
      if (!map.has(m.messageId)) {
        map.set(m.messageId, m);
      }
    }
    const merged = Array.from(map.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
    if (merged.length === 0 && !user) {
      return createGuestStarterGlobalChat();
    }
    return merged.slice(-80);
  }, [firestoreGlobalMessages, wsGlobalMessages, user]);

  // Reset social collections cleanly when signing out
  useEffect(() => {
    if (!authReady) return;
    if (user) return;
    setPublicProfileReady(false);
    setMyPublicProfile(loadGuestPublicProfile(economyProfile, activeOutfitId));
    setIncomingRequests([]);
    setOutgoingRequests([]);
    setFriendships([]);
    setLeaderboard([]);
    setFirestoreGlobalMessages([]);
    setDirectChats([]);
    setActiveDirectChatId(null);
    setActiveDirectMessages([]);
    setMails(loadGuestMails());
    setInspectedProfile(null);
    setSearchResult(null);
    setSearchError(null);
  }, [authReady, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // 1. Bootstrap & Subscribe to current user's PublicProfile + GameIdDirectory
  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;
    const profileRef = doc(db, 'publicProfiles', uid);
    const profilePath = `publicProfiles/${uid}`;
    let active = true;
    let retryTimer: number | null = null;
    let retryAttempt = 0;

    const ensurePublicProfile = async () => {
      if (!active) return;
      try {
        const snap = await getDoc(profileRef);
        if (!active) return;

        if (!snap.exists()) {
          // Allocate unique numeric Game ID in /gameIdDirectory/{gameId}
          const baseNum = Number(deriveGameIdFromUid(uid));
          let chosenGameId = String(baseNum);

          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = String(baseNum + attempt);
            const dirSnap = await getDoc(doc(db, 'gameIdDirectory', candidate));
            if (!dirSnap.exists() || dirSnap.data()?.uid === uid) {
              chosenGameId = candidate;
              break;
            }
          }

          const rank = computeRankFromStats(economyProfile.totalKills, economyProfile.primePoints);
          const cleanName = (
            economyProfile.displayName ||
            user.displayName ||
            user.email?.split('@')[0] ||
            'ELITE!PLAYER'
          ).slice(0, 64);

          const batch = writeBatch(db);
          batch.set(profileRef, {
            uid,
            gameId: chosenGameId,
            displayName: cleanName,
            nameLocked: Boolean(economyProfile.nameLocked),
            guildName: isAdmin ? 'ELITE!ADMIN' : 'ELITE!ARMY',
            bio: 'Drop Sakura Hospital PVP · Add me by Game ID!',
            language: 'English',
            playRole: 'Rusher',
            level: rank.level,
            rankTier: rank.rankTier,
            rankPoints: rank.rankPoints,
            totalKills: economyProfile.totalKills,
            likes: 0,
            honorScore: 100,
            activeOutfitId: activeOutfitId || 'squid-game-green',
            showcaseOutfits: economyProfile.ownedOutfits.slice(0, 3),
            avatarPhotoUrl: (user.photoURL || '').slice(0, 512),
            status: appMode === 'arena' ? 'in_match' : 'online',
            isAdmin: Boolean(isAdmin),
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const dirRef = doc(db, 'gameIdDirectory', chosenGameId);
          const existingDir = await getDoc(dirRef);
          if (!existingDir.exists()) {
            batch.set(dirRef, {
              gameId: chosenGameId,
              uid,
              displayName: cleanName,
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } else {
          // Ensure gameIdDirectory entry exists if profile already existed
          const data = snap.data();
          const gid = String(data.gameId || '');
          if (isValidNumericGameId(gid)) {
            const dirRef = doc(db, 'gameIdDirectory', gid);
            const dirSnap = await getDoc(dirRef);
            if (!dirSnap.exists()) {
              await setDoc(dirRef, {
                gameId: gid,
                uid,
                displayName: String(data.displayName || 'ELITE!PLAYER').slice(0, 64),
                createdAt: serverTimestamp(),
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
              void ensurePublicProfile();
            }, delayMs);
          }
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, profilePath);
      }
    };

    const onOnlineRetry = () => {
      if (!active) return;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      retryAttempt = 0;
      void ensurePublicProfile();
    };
    window.addEventListener('online', onOnlineRetry);

    void ensurePublicProfile();

    const unsub = onSnapshot(
      profileRef,
      (snap) => {
        if (!snap.exists()) return;
        const parsed = parsePublicProfile(snap.id, snap.data());
        setMyPublicProfile(parsed);
        setPublicProfileReady(true);
        setProfileCache((prev) => ({ ...prev, [parsed.uid]: parsed }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, profilePath);
      },
    );

    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      window.removeEventListener('online', onOnlineRetry);
      unsub();
    };
  }, [authReady, user, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync live stats (level, kills, outfit, presence status) into publicProfiles/{uid}
  useEffect(() => {
    if (!user || !publicProfileReady) return;
    const rank = computeRankFromStats(economyProfile.totalKills, economyProfile.primePoints);
    const desiredStatus: PresenceStatus = appMode === 'arena' ? 'in_match' : 'online';
    const cur = myProfileRef.current;

    if (
      cur.level === rank.level &&
      cur.rankTier === rank.rankTier &&
      cur.rankPoints === rank.rankPoints &&
      cur.totalKills === economyProfile.totalKills &&
      cur.activeOutfitId === activeOutfitId &&
      cur.status === desiredStatus
    ) {
      return;
    }

    const path = `publicProfiles/${user.uid}`;
    void updateDoc(doc(db, 'publicProfiles', user.uid), {
      level: rank.level,
      rankTier: rank.rankTier,
      rankPoints: rank.rankPoints,
      totalKills: economyProfile.totalKills,
      activeOutfitId: activeOutfitId.slice(0, 64),
      status: desiredStatus,
      updatedAt: serverTimestamp(),
    }).catch((err) => {
      handleFirestoreError(err, OperationType.UPDATE, path);
    });
  }, [
    user,
    publicProfileReady,
    economyProfile.totalKills,
    economyProfile.primePoints,
    activeOutfitId,
    appMode,
  ]);

  // 2. Seed one-time Welcome Supply Drop mail after /users/{uid} exists
  useEffect(() => {
    if (!user || !userDocReady) return;
    const seedKey = `r15-welcome-mail-seeded-v1-${user.uid}`;
    try {
      if (window.localStorage.getItem(seedKey) === '1') return;
    } catch {
      // ignore
    }

    const mailId = 'welcome_supply_drop';
    const mailRef = doc(db, 'users', user.uid, 'mails', mailId);
    const mailPath = `users/${user.uid}/mails/${mailId}`;

    void getDoc(mailRef)
      .then(async (snap) => {
        if (!snap.exists()) {
          await setDoc(mailRef, {
            mailId,
            recipientUid: user.uid,
            senderUid: 'system_hq',
            senderName: 'HQ Command',
            category: 'reward',
            title: 'Welcome Supply Drop',
            body: 'Welcome to the live Battle Royale Lobby! Claim your starter Gold & Diamonds, share your Game ID to add friends, and drop into Sakura Hospital PVP.',
            rewardGold: 1000,
            rewardDiamonds: 50,
            isRead: false,
            isClaimed: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        try {
          window.localStorage.setItem(seedKey, '1');
        } catch {
          // ignore
        }
      })
      .catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, mailPath);
      });
  }, [user, userDocReady]);

  // 3. Subscribe to Live Social Streams (Friends, Requests, Leaderboard, Global Chat, Direct Chats, Mail)
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    // A. Incoming Friend Requests
    const inReqQ = query(
      collection(db, 'friendRequests'),
      where('toUid', '==', uid),
      limit(50),
    );
    const unsubInReq = onSnapshot(
      inReqQ,
      (snap) => {
        const list: FriendRequestRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              requestId: String(data.requestId || d.id),
              fromUid: String(data.fromUid || ''),
              fromGameId: String(data.fromGameId || ''),
              fromName: String(data.fromName || 'Player'),
              fromLevel: Number(data.fromLevel || 10),
              toUid: String(data.toUid || ''),
              toGameId: String(data.toGameId || ''),
              toName: String(data.toName || 'Player'),
              status: (data.status || 'pending') as FriendRequestRecord['status'],
              createdAtMs: toMillis(data.createdAt),
              updatedAtMs: toMillis(data.updatedAt),
            };
          })
          .filter((r) => r.status === 'pending')
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setIncomingRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friendRequests'),
    );

    // B. Outgoing Friend Requests
    const outReqQ = query(
      collection(db, 'friendRequests'),
      where('fromUid', '==', uid),
      limit(50),
    );
    const unsubOutReq = onSnapshot(
      outReqQ,
      (snap) => {
        const list: FriendRequestRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              requestId: String(data.requestId || d.id),
              fromUid: String(data.fromUid || ''),
              fromGameId: String(data.fromGameId || ''),
              fromName: String(data.fromName || 'Player'),
              fromLevel: Number(data.fromLevel || 10),
              toUid: String(data.toUid || ''),
              toGameId: String(data.toGameId || ''),
              toName: String(data.toName || 'Player'),
              status: (data.status || 'pending') as FriendRequestRecord['status'],
              createdAtMs: toMillis(data.createdAt),
              updatedAtMs: toMillis(data.updatedAt),
            };
          })
          .filter((r) => r.status === 'pending')
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOutgoingRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friendRequests'),
    );

    // C. Accepted Friendships
    const friendsQ = query(
      collection(db, 'friendships'),
      where('participants', 'array-contains', uid),
      limit(100),
    );
    const unsubFriends = onSnapshot(
      friendsQ,
      (snap) => {
        const list: FriendshipRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            const userA = String(data.userA || '');
            const userB = String(data.userB || '');
            return {
              pairId: String(data.pairId || d.id),
              userA,
              userB,
              participants: [userA, userB] as [string, string],
              userAGameId: String(data.userAGameId || ''),
              userAName: String(data.userAName || 'Player'),
              userBGameId: String(data.userBGameId || ''),
              userBName: String(data.userBName || 'Player'),
              createdAtMs: toMillis(data.createdAt),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setFriendships(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friendships'),
    );

    // D. Public Profiles / Leaderboard
    const lbQ = query(
      collection(db, 'publicProfiles'),
      where('isPublic', '==', true),
      limit(50),
    );
    const unsubLeaderboard = onSnapshot(
      lbQ,
      (snap) => {
        const profiles = snap.docs.map((d) => parsePublicProfile(d.id, d.data()));
        setProfileCache((prev) => {
          const next = { ...prev };
          for (const p of profiles) {
            next[p.uid] = p;
          }
          return next;
        });
        profiles.sort((a, b) => b.rankPoints - a.rankPoints || b.totalKills - a.totalKills);
        setLeaderboard(profiles.slice(0, 30));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'publicProfiles'),
    );

    // E. Global World Chat
    const worldQ = query(
      collection(db, 'globalMessages'),
      where('channel', '==', 'world'),
      limit(120),
    );
    const unsubWorld = onSnapshot(
      worldQ,
      (snap) => {
        const msgs: GlobalChatMessage[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              messageId: String(data.messageId || d.id),
              channel: 'world' as const,
              senderUid: String(data.senderUid || ''),
              senderGameId: String(data.senderGameId || ''),
              senderName: String(data.senderName || 'Player'),
              senderLevel: Number(data.senderLevel || 10),
              senderIsAdmin: Boolean(data.senderIsAdmin),
              text: String(data.text || ''),
              createdAtMs: toMillis(data.createdAt),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setFirestoreGlobalMessages(msgs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'globalMessages'),
    );

    // F. Direct 1-on-1 Chat Threads
    const dmQ = query(
      collection(db, 'directChats'),
      where('participants', 'array-contains', uid),
      limit(50),
    );
    const unsubDm = onSnapshot(
      dmQ,
      (snap) => {
        const threads: DirectChatThread[] = snap.docs
          .map((d) => {
            const data = d.data();
            const userA = String(data.userA || '');
            const userB = String(data.userB || '');
            return {
              chatId: String(data.chatId || d.id),
              userA,
              userB,
              participants: [userA, userB] as [string, string],
              userAName: String(data.userAName || 'Player'),
              userBName: String(data.userBName || 'Player'),
              lastMessage: String(data.lastMessage || ''),
              lastSenderUid: String(data.lastSenderUid || ''),
              createdAtMs: toMillis(data.createdAt),
              updatedAtMs: toMillis(data.updatedAt),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setDirectChats(threads);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'directChats'),
    );

    // G. Player Mail Inbox
    const mailPath = `users/${uid}/mails`;
    const mailQ = query(
      collection(db, mailPath),
      where('recipientUid', '==', uid),
      limit(50),
    );
    const unsubMail = onSnapshot(
      mailQ,
      (snap) => {
        const list: PlayerMailRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              mailId: String(data.mailId || d.id),
              recipientUid: String(data.recipientUid || uid),
              senderUid: String(data.senderUid || 'system_hq'),
              senderName: String(data.senderName || 'HQ Command'),
              category: (['system', 'reward', 'gift', 'friend'].includes(String(data.category))
                ? data.category
                : 'system') as MailCategory,
              title: String(data.title || 'Mail'),
              body: String(data.body || ''),
              rewardGold: Number(data.rewardGold || 0),
              rewardDiamonds: Number(data.rewardDiamonds || 0),
              rewardOutfitId:
                typeof data.rewardOutfitId === 'string' && data.rewardOutfitId.trim()
                  ? data.rewardOutfitId.trim()
                  : undefined,
              rewardEmoteId:
                typeof data.rewardEmoteId === 'string' && data.rewardEmoteId.trim()
                  ? data.rewardEmoteId.trim()
                  : undefined,
              isRead: Boolean(data.isRead),
              isClaimed: Boolean(data.isClaimed),
              createdAtMs: toMillis(data.createdAt),
              updatedAtMs: toMillis(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMails(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, mailPath),
    );

    return () => {
      unsubInReq();
      unsubOutReq();
      unsubFriends();
      unsubLeaderboard();
      unsubWorld();
      unsubDm();
      unsubMail();
    };
  }, [authReady, user]);

  // 4. Subscribe to Active Direct Chat Messages when a 1-on-1 thread is open
  useEffect(() => {
    if (!user || !activeDirectChatId) {
      setActiveDirectMessages([]);
      return;
    }

    const msgPath = `directChats/${activeDirectChatId}/messages`;
    const msgQ = query(
      collection(db, msgPath),
      where('participants', 'array-contains', user.uid),
      limit(100),
    );

    const unsub = onSnapshot(
      msgQ,
      (snap) => {
        const msgs: DirectChatMessage[] = snap.docs
          .map((d) => {
            const data = d.data();
            const senderUid = String(data.senderUid || '');
            const recipientUid = String(data.recipientUid || '');
            return {
              messageId: String(data.messageId || d.id),
              chatId: String(data.chatId || activeDirectChatId),
              senderUid,
              recipientUid,
              participants: (Array.isArray(data.participants)
                ? [String(data.participants[0] || senderUid), String(data.participants[1] || recipientUid)]
                : [senderUid, recipientUid]) as [string, string],
              senderName: String(data.senderName || 'Player'),
              text: String(data.text || ''),
              createdAtMs: toMillis(data.createdAt),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setActiveDirectMessages(msgs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath),
    );

    return () => unsub();
  }, [user, activeDirectChatId]);

  // Hydrate missing friend publicProfiles if a friend wasn't in the top 50 leaderboard
  useEffect(() => {
    if (!user || friendships.length === 0) return;
    const missingUids = friendships
      .map((f) => (f.userA === user.uid ? f.userB : f.userA))
      .filter((fid) => fid && !profileCache[fid]);

    if (missingUids.length === 0) return;

    let cancelled = false;
    void Promise.all(
      missingUids.slice(0, 12).map(async (fid) => {
        try {
          const snap = await getDoc(doc(db, 'publicProfiles', fid));
          if (snap.exists()) {
            return parsePublicProfile(snap.id, snap.data());
          }
        } catch {
          // ignore
        }
        return null;
      }),
    ).then((fetched) => {
      if (cancelled) return;
      const updates: Record<string, PublicPlayerProfile> = {};
      for (const p of fetched) {
        if (p) updates[p.uid] = p;
      }
      if (Object.keys(updates).length > 0) {
        setProfileCache((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user, friendships, profileCache]);

  // Derived friend list with live public profiles
  const friends: FriendListEntry[] = useMemo(() => {
    const myUid = user?.uid ?? 'guest_local';
    return friendships.map((f) => {
      const isA = f.userA === myUid;
      const friendUid = isA ? f.userB : f.userA;
      const cached = profileCache[friendUid] ?? null;
      return {
        pairId: f.pairId,
        friendUid,
        friendGameId: cached?.gameId || (isA ? f.userBGameId : f.userAGameId),
        friendName: cached?.displayName || (isA ? f.userBName : f.userAName),
        profile: cached,
        createdAtMs: f.createdAtMs,
      };
    });
  }, [friendships, profileCache, user?.uid]);

  const friendUidSet = useMemo(() => new Set(friends.map((f) => f.friendUid)), [friends]);
  const outgoingToUidSet = useMemo(() => new Set(outgoingRequests.map((r) => r.toUid)), [outgoingRequests]);

  const unreadMailCount = useMemo(
    () =>
      mails.filter(
        (m) =>
          !m.isRead ||
          ((m.rewardGold > 0 ||
            m.rewardDiamonds > 0 ||
            Boolean(m.rewardOutfitId) ||
            Boolean(m.rewardEmoteId)) &&
            !m.isClaimed),
      ).length,
    [mails],
  );
  const pendingRequestCount = incomingRequests.length;

  // --- ACTIONS ---

  const lookupPlayerByGameId = useCallback(
    async (rawGameId: string): Promise<PublicPlayerProfile | null> => {
      const cleanId = normalizeGameId(rawGameId);
      setSearchError(null);
      setSearchResult(null);

      if (!isValidNumericGameId(cleanId)) {
        setSearchError('Enter a valid 6-12 digit Game ID.');
        return null;
      }

      if (!user) {
        setSearchError('Sign in with Google to search and add live players by Game ID.');
        return null;
      }

      setSearchBusy(true);
      try {
        const dirPath = `gameIdDirectory/${cleanId}`;
        const dirSnap = await getDoc(doc(db, 'gameIdDirectory', cleanId));
        if (!dirSnap.exists()) {
          setSearchError(`No player found with Game ID ${cleanId}.`);
          return null;
        }
        const targetUid = String(dirSnap.data().uid || '');
        if (!targetUid) {
          setSearchError('Invalid player directory record.');
          return null;
        }
        const profSnap = await getDoc(doc(db, 'publicProfiles', targetUid));
        if (!profSnap.exists()) {
          setSearchError(`Profile for Game ID ${cleanId} is unavailable.`);
          return null;
        }
        const found = parsePublicProfile(profSnap.id, profSnap.data());
        setProfileCache((prev) => ({ ...prev, [found.uid]: found }));
        setSearchResult(found);
        void dirPath;
        return found;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `gameIdDirectory/${cleanId}`);
        setSearchError('Could not look up Game ID right now.');
        return null;
      } finally {
        setSearchBusy(false);
      }
    },
    [user],
  );

  const sendFriendRequestToProfile = useCallback(
    async (target: PublicPlayerProfile): Promise<boolean> => {
      if (!user) {
        onToast('Sign in with Google to send friend requests.');
        return false;
      }
      if (target.uid === user.uid) {
        onToast('You cannot add yourself as a friend.');
        return false;
      }
      if (friendUidSet.has(target.uid)) {
        onToast(`${target.displayName} is already on your friend list.`);
        return false;
      }
      if (outgoingToUidSet.has(target.uid)) {
        onToast(`Friend request already sent to ${target.displayName}.`);
        return false;
      }

      const me = myProfileRef.current;
      const requestId = `${user.uid}_${target.uid}`;
      const path = `friendRequests/${requestId}`;
      try {
        await setDoc(doc(db, 'friendRequests', requestId), {
          requestId,
          fromUid: user.uid,
          fromGameId: me.gameId,
          fromName: me.displayName.slice(0, 64),
          fromLevel: Math.max(1, Math.min(99, me.level)),
          toUid: target.uid,
          toGameId: target.gameId,
          toName: target.displayName.slice(0, 64),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onToast(`Friend request sent to ${target.displayName} (ID: ${target.gameId})`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
        onToast('Failed to send friend request.');
        return false;
      }
    },
    [friendUidSet, onToast, outgoingToUidSet, user],
  );

  const sendFriendRequestByGameId = useCallback(
    async (rawGameId: string): Promise<boolean> => {
      const target = await lookupPlayerByGameId(rawGameId);
      if (!target) return false;
      return sendFriendRequestToProfile(target);
    },
    [lookupPlayerByGameId, sendFriendRequestToProfile],
  );

  const acceptFriendRequest = useCallback(
    async (req: FriendRequestRecord): Promise<boolean> => {
      if (!user) return false;
      const { pairId, userA, userB, participants } = getCanonicalPairId(req.fromUid, req.toUid);
      const isFromA = req.fromUid === userA;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'friendRequests', req.requestId), {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'friendships', pairId), {
          pairId,
          userA,
          userB,
          participants,
          userAGameId: isFromA ? req.fromGameId : req.toGameId,
          userAName: (isFromA ? req.fromName : req.toName).slice(0, 64),
          userBGameId: isFromA ? req.toGameId : req.fromGameId,
          userBName: (isFromA ? req.toName : req.fromName).slice(0, 64),
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        onToast(`${req.fromName} is now your friend!`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `friendships/${pairId}`);
        onToast('Could not accept friend request.');
        return false;
      }
    },
    [onToast, user],
  );

  const declineFriendRequest = useCallback(
    async (req: FriendRequestRecord) => {
      if (!user) return;
      const path = `friendRequests/${req.requestId}`;
      try {
        await updateDoc(doc(db, 'friendRequests', req.requestId), {
          status: 'declined',
          updatedAt: serverTimestamp(),
        });
        onToast(`Declined request from ${req.fromName}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [onToast, user],
  );

  const cancelFriendRequest = useCallback(
    async (req: FriendRequestRecord) => {
      if (!user) return;
      const path = `friendRequests/${req.requestId}`;
      try {
        await deleteDoc(doc(db, 'friendRequests', req.requestId));
        onToast(`Cancelled request to ${req.toName}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [onToast, user],
  );

  const removeFriend = useCallback(
    async (entry: FriendListEntry) => {
      if (!user) return;
      const path = `friendships/${entry.pairId}`;
      try {
        await deleteDoc(doc(db, 'friendships', entry.pairId));
        onToast(`Removed ${entry.friendName} from friends.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [onToast, user],
  );

  const sendGlobalMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      const text = rawText.trim().slice(0, 240);
      if (!text) return false;
      const me = myProfileRef.current;

      if (!user) {
        const guestMsg: GlobalChatMessage = {
          messageId: makeSafeId('wmsg'),
          channel: 'world',
          senderUid: guestSession?.uid || 'guest_local',
          senderGameId: 'GUEST',
          senderName: (guestSession?.displayName || me.displayName || 'Guest').slice(0, 32),
          senderLevel: 1,
          senderIsAdmin: false,
          text,
          createdAtMs: Date.now(),
        };
        const ws = chatWsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'chat:send', message: guestMsg }));
        }
        setWsGlobalMessages((prev) =>
          prev.some((m) => m.messageId === guestMsg.messageId) ? prev : [...prev.slice(-79), guestMsg],
        );
        return true;
      }

      const messageId = makeSafeId('wmsg');
      const path = `globalMessages/${messageId}`;
      const liveRelayMsg: GlobalChatMessage = {
        messageId,
        channel: 'world',
        senderUid: user.uid,
        senderGameId: me.gameId,
        senderName: me.displayName.slice(0, 64),
        senderLevel: Math.max(1, Math.min(99, me.level)),
        senderIsAdmin: Boolean(isAdmin),
        text,
        createdAtMs: Date.now(),
      };
      try {
        await setDoc(doc(db, 'globalMessages', messageId), {
          messageId,
          channel: 'world',
          senderUid: user.uid,
          senderGameId: me.gameId,
          senderName: me.displayName.slice(0, 64),
          senderLevel: Math.max(1, Math.min(99, me.level)),
          senderIsAdmin: Boolean(isAdmin),
          text,
          createdAt: serverTimestamp(),
        });
        // Also relay to /ws/chat so Guests immediately see signed-in players' live messages
        const ws = chatWsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'chat:send', message: liveRelayMsg }));
        }
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
        onToast('Could not send World Chat message.');
        return false;
      }
    },
    [guestSession?.displayName, guestSession?.uid, isAdmin, onToast, user],
  );

  const openDirectChatWithPlayer = useCallback(
    (targetUid: string): string | null => {
      if (!user || !targetUid || targetUid === user.uid) return null;
      const { pairId } = getCanonicalPairId(user.uid, targetUid);
      setActiveDirectChatId(pairId);
      return pairId;
    },
    [user],
  );

  const sendDirectMessage = useCallback(
    async (targetUid: string, targetName: string, rawText: string): Promise<boolean> => {
      const text = rawText.trim().slice(0, 400);
      if (!text) return false;
      if (!user) {
        onToast('Sign in with Google to send private 1-on-1 messages.');
        return false;
      }
      if (targetUid === user.uid) return false;

      const me = myProfileRef.current;
      const { pairId: chatId, userA, userB, participants } = getCanonicalPairId(user.uid, targetUid);
      const isMeA = user.uid === userA;
      const chatRef = doc(db, 'directChats', chatId);
      const messageId = makeSafeId('dm');
      const msgRef = doc(db, 'directChats', chatId, 'messages', messageId);

      try {
        // Step 1: Ensure parent /directChats/{chatId} exists first (required by rules Master Gate)
        const chatSnap = await getDoc(chatRef);
        const preview = text.slice(0, 240);
        if (!chatSnap.exists()) {
          await setDoc(chatRef, {
            chatId,
            userA,
            userB,
            participants,
            userAName: (isMeA ? me.displayName : targetName).slice(0, 64),
            userBName: (isMeA ? targetName : me.displayName).slice(0, 64),
            lastMessage: preview,
            lastSenderUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(chatRef, {
            lastMessage: preview,
            lastSenderUid: user.uid,
            userAName: (isMeA ? me.displayName : targetName).slice(0, 64),
            userBName: (isMeA ? targetName : me.displayName).slice(0, 64),
            updatedAt: serverTimestamp(),
          });
        }

        // Step 2: Create message inside /directChats/{chatId}/messages/{messageId}
        await setDoc(msgRef, {
          messageId,
          chatId,
          senderUid: user.uid,
          recipientUid: targetUid,
          participants,
          senderName: me.displayName.slice(0, 64),
          text,
          createdAt: serverTimestamp(),
        });

        setActiveDirectChatId(chatId);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `directChats/${chatId}/messages/${messageId}`);
        onToast('Failed to send private message.');
        return false;
      }
    },
    [onToast, user],
  );

  // --- MAIL ACTIONS ---

  const markMailRead = useCallback(
    async (mail: PlayerMailRecord) => {
      if (mail.isRead) return;
      if (!user) {
        setMails((prev) => prev.map((m) => (m.mailId === mail.mailId ? { ...m, isRead: true } : m)));
        return;
      }
      const path = `users/${user.uid}/mails/${mail.mailId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'mails', mail.mailId), {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user],
  );

  const claimMailReward = useCallback(
    async (mail: PlayerMailRecord): Promise<boolean> => {
      if (mail.isClaimed) return false;
      const hasReward =
        mail.rewardGold > 0 ||
        mail.rewardDiamonds > 0 ||
        Boolean(mail.rewardOutfitId) ||
        Boolean(mail.rewardEmoteId);
      if (!hasReward) {
        await markMailRead(mail);
        return false;
      }

      const rewardParts: string[] = [];
      if (mail.rewardGold > 0) rewardParts.push(`+${mail.rewardGold.toLocaleString()} Gold`);
      if (mail.rewardDiamonds > 0) rewardParts.push(`+${mail.rewardDiamonds.toLocaleString()} Diamonds`);
      if (mail.rewardOutfitId) {
        const outfitLabel =
          DEFAULT_OUTFITS.find((o) => o.id === mail.rewardOutfitId)?.name || mail.rewardOutfitId;
        rewardParts.push(`Outfit: ${outfitLabel}`);
      }
      if (mail.rewardEmoteId) {
        const emoteLabel =
          EMOTE_CATALOG.find((e) => e.id === mail.rewardEmoteId)?.label || mail.rewardEmoteId;
        rewardParts.push(`Emote: ${emoteLabel}`);
      }
      const rewardSummary = rewardParts.join(' · ');

      if (!user) {
        setMails((prev) =>
          prev.map((m) => (m.mailId === mail.mailId ? { ...m, isRead: true, isClaimed: true } : m)),
        );
        await onGrantMailRewards(
          mail.rewardGold,
          mail.rewardDiamonds,
          mail.rewardOutfitId,
          mail.rewardEmoteId,
        );
        onToast(`Claimed ${rewardSummary}!`);
        return true;
      }

      const path = `users/${user.uid}/mails/${mail.mailId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'mails', mail.mailId), {
          isRead: true,
          isClaimed: true,
          updatedAt: serverTimestamp(),
        });
        await onGrantMailRewards(
          mail.rewardGold,
          mail.rewardDiamonds,
          mail.rewardOutfitId,
          mail.rewardEmoteId,
        );
        onToast(`Claimed ${rewardSummary}!`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
        onToast('Could not claim mail reward.');
        return false;
      }
    },
    [markMailRead, onGrantMailRewards, onToast, user],
  );

  const claimAllMails = useCallback(async () => {
    const claimable = mails.filter(
      (m) =>
        !m.isClaimed &&
        (m.rewardGold > 0 ||
          m.rewardDiamonds > 0 ||
          Boolean(m.rewardOutfitId) ||
          Boolean(m.rewardEmoteId)),
    );
    if (claimable.length === 0) {
      onToast('No unclaimed mail rewards right now.');
      return;
    }
    let totalGold = 0;
    let totalDiamonds = 0;
    let itemCount = 0;
    for (const m of claimable) {
      const ok = await claimMailReward(m);
      if (ok) {
        totalGold += m.rewardGold;
        totalDiamonds += m.rewardDiamonds;
        if (m.rewardOutfitId) itemCount += 1;
        if (m.rewardEmoteId) itemCount += 1;
      }
    }
    if (totalGold > 0 || totalDiamonds > 0 || itemCount > 0) {
      const parts: string[] = [];
      if (totalGold > 0) parts.push(`+${totalGold.toLocaleString()} Gold`);
      if (totalDiamonds > 0) parts.push(`+${totalDiamonds.toLocaleString()} Diamonds`);
      if (itemCount > 0) parts.push(`${itemCount} Gift Item${itemCount > 1 ? 's' : ''}`);
      onToast(`Claimed all rewards: ${parts.join(' · ')}!`);
    }
  }, [claimMailReward, mails, onToast]);

  const deleteMail = useCallback(
    async (mailId: string) => {
      if (!user) {
        setMails((prev) => prev.filter((m) => m.mailId !== mailId));
        onToast('Mail deleted.');
        return;
      }
      const path = `users/${user.uid}/mails/${mailId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'mails', mailId));
        onToast('Mail deleted.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [onToast, user],
  );

  const sendMailByGameId = useCallback(
    async (params: {
      targetGameId: string;
      title: string;
      body: string;
      rewardGold: number;
      rewardDiamonds: number;
      rewardOutfitId?: string;
      rewardEmoteId?: string;
      asAdmin: boolean;
    }): Promise<boolean> => {
      if (!user) {
        onToast('Sign in with Google to send mail to players.');
        return false;
      }
      const target = await lookupPlayerByGameId(params.targetGameId);
      if (!target) return false;

      const useAdminMode = params.asAdmin && isAdmin;
      const goldAmount = useAdminMode
        ? Math.max(0, Math.min(100000, Math.round(params.rewardGold)))
        : Math.max(0, Math.min(500, Math.round(params.rewardGold)));
      const diamondAmount = useAdminMode
        ? Math.max(0, Math.min(10000, Math.round(params.rewardDiamonds)))
        : 0;
      const outfitId =
        useAdminMode && typeof params.rewardOutfitId === 'string' && params.rewardOutfitId.trim()
          ? params.rewardOutfitId.trim().slice(0, 64)
          : '';
      const emoteId =
        useAdminMode && typeof params.rewardEmoteId === 'string' && params.rewardEmoteId.trim()
          ? params.rewardEmoteId.trim().slice(0, 64)
          : '';

      if (!useAdminMode && target.uid === user.uid) {
        onToast('Cannot send friend gift mail to yourself.');
        return false;
      }

      // Deduct gold from sender if regular friend gift
      if (!useAdminMode && goldAmount > 0) {
        const paid = await onSpendGoldForGift(goldAmount);
        if (!paid) return false;
      }

      const mailId = makeSafeId(useAdminMode ? 'adminmail' : 'gift');
      const path = `users/${target.uid}/mails/${mailId}`;
      const me = myProfileRef.current;

      const mailPayload: Record<string, unknown> = {
        mailId,
        recipientUid: target.uid,
        senderUid: user.uid,
        senderName: (useAdminMode ? `${me.displayName} [ADMIN]` : me.displayName).slice(0, 64),
        category: useAdminMode ? (outfitId || emoteId ? 'gift' : 'reward') : goldAmount > 0 ? 'gift' : 'friend',
        title: (
          params.title.trim() ||
          (useAdminMode
            ? outfitId || emoteId
              ? 'Admin Outfit / Emote Gift'
              : 'Admin Supply Drop'
            : 'Friend Mail')
        ).slice(0, 80),
        body: (params.body.trim() || 'Check out your inbox delivery!').slice(0, 500),
        rewardGold: goldAmount,
        rewardDiamonds: diamondAmount,
        isRead: false,
        isClaimed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (outfitId) mailPayload.rewardOutfitId = outfitId;
      if (emoteId) mailPayload.rewardEmoteId = emoteId;

      try {
        await setDoc(doc(db, 'users', target.uid, 'mails', mailId), mailPayload);
        onToast(`Gift delivered to ${target.displayName} (ID: ${target.gameId})!`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
        onToast('Could not deliver mail to that player.');
        return false;
      }
    },
    [isAdmin, lookupPlayerByGameId, onSpendGoldForGift, onToast, user],
  );

  // --- PROFILE INSPECT, EDIT & ATOMIC PEER LIKE ---

  const inspectPlayerProfile = useCallback(
    async (uid: string): Promise<PublicPlayerProfile | null> => {
      if (!uid || uid === (user?.uid ?? 'guest_local')) {
        setInspectedProfile(null);
        return myProfileRef.current;
      }
      const cached = profileCache[uid];
      if (cached) {
        setInspectedProfile(cached);
        // Check if current user already liked this player
        if (user) {
          void getDoc(doc(db, 'publicProfiles', uid, 'likers', user.uid))
            .then((snap) => {
              if (snap.exists()) {
                setLikedTargetUids((prev) => ({ ...prev, [uid]: true }));
              }
            })
            .catch(() => {});
        }
        return cached;
      }

      if (!user) return null;
      const path = `publicProfiles/${uid}`;
      try {
        const snap = await getDoc(doc(db, 'publicProfiles', uid));
        if (!snap.exists()) return null;
        const parsed = parsePublicProfile(snap.id, snap.data());
        setProfileCache((prev) => ({ ...prev, [parsed.uid]: parsed }));
        setInspectedProfile(parsed);

        const likerSnap = await getDoc(doc(db, 'publicProfiles', uid, 'likers', user.uid));
        if (likerSnap.exists()) {
          setLikedTargetUids((prev) => ({ ...prev, [uid]: true }));
        }
        return parsed;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
        return null;
      }
    },
    [profileCache, user],
  );

  const syncPermanentName = useCallback(
    async (cleanedName: string): Promise<void> => {
      const safeName = cleanedName.trim().slice(0, 20);
      if (!safeName) return;
      setMyPublicProfile((prev) => ({
        ...prev,
        displayName: safeName,
        nameLocked: true,
      }));
      if (!user) return;
      try {
        await updateDoc(doc(db, 'publicProfiles', user.uid), {
          displayName: safeName,
          nameLocked: true,
          updatedAt: serverTimestamp(),
        });
        if (isValidNumericGameId(myProfileRef.current.gameId)) {
          await updateDoc(doc(db, 'gameIdDirectory', myProfileRef.current.gameId), {
            displayName: safeName,
          }).catch(() => {});
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${user.uid}`);
      }
    },
    [user],
  );

  const updateMyPublicProfile = useCallback(
    async (patch: ProfileUpdatePatch): Promise<boolean> => {
      const isNameLocked = !isAdmin && (economyProfile.nameLocked || Boolean(myProfileRef.current.nameLocked));
      const cleaned: ProfileUpdatePatch = {};
      if (patch.displayName !== undefined && !isNameLocked) {
        cleaned.displayName = patch.displayName.trim().slice(0, 64) || 'ELITE!PLAYER';
      }
      if (patch.guildName !== undefined) {
        cleaned.guildName = patch.guildName.trim().slice(0, 32);
      }
      if (patch.bio !== undefined) {
        cleaned.bio = patch.bio.trim().slice(0, 120);
      }
      if (patch.language !== undefined) {
        cleaned.language = patch.language.trim().slice(0, 24) || 'English';
      }
      if (patch.playRole !== undefined) {
        cleaned.playRole = patch.playRole;
      }
      if (patch.showcaseOutfits !== undefined) {
        cleaned.showcaseOutfits = patch.showcaseOutfits.slice(0, 6);
      }

      setMyPublicProfile((prev) => ({ ...prev, ...cleaned }));
      if (cleaned.displayName) {
        await onSyncDisplayName(cleaned.displayName);
      }

      if (!user) {
        onToast('Profile updated locally!');
        return true;
      }

      const path = `publicProfiles/${user.uid}`;
      try {
        await updateDoc(doc(db, 'publicProfiles', user.uid), {
          ...cleaned,
          updatedAt: serverTimestamp(),
        });
        if (cleaned.displayName && isValidNumericGameId(myProfileRef.current.gameId)) {
          await updateDoc(doc(db, 'gameIdDirectory', myProfileRef.current.gameId), {
            displayName: cleaned.displayName,
          }).catch(() => {});
        }
        onToast('Profile saved & synced!');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
        onToast('Failed to save profile.');
        return false;
      }
    },
    [economyProfile.nameLocked, isAdmin, onSyncDisplayName, onToast, user],
  );

  const likePlayerProfile = useCallback(
    async (target: PublicPlayerProfile): Promise<boolean> => {
      if (!user) {
        onToast('Sign in with Google to give Likes to other players.');
        return false;
      }
      if (target.uid === user.uid) {
        onToast('You cannot like your own profile.');
        return false;
      }
      if (likedTargetUids[target.uid]) {
        onToast(`You already liked ${target.displayName}!`);
        return false;
      }

      const likerRef = doc(db, 'publicProfiles', target.uid, 'likers', user.uid);
      const targetRef = doc(db, 'publicProfiles', target.uid);
      try {
        const existingLiker = await getDoc(likerRef);
        if (existingLiker.exists()) {
          setLikedTargetUids((prev) => ({ ...prev, [target.uid]: true }));
          onToast(`You already liked ${target.displayName}!`);
          return false;
        }

        const batch = writeBatch(db);
        batch.set(likerRef, {
          likerUid: user.uid,
          targetUid: target.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(targetRef, {
          likes: increment(1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        setLikedTargetUids((prev) => ({ ...prev, [target.uid]: true }));
        setProfileCache((prev) => {
          const cur = prev[target.uid] ?? target;
          return { ...prev, [target.uid]: { ...cur, likes: cur.likes + 1 } };
        });
        setInspectedProfile((prev) =>
          prev && prev.uid === target.uid ? { ...prev, likes: prev.likes + 1 } : prev,
        );
        onToast(`Liked ${target.displayName}'s profile! 👍`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `publicProfiles/${target.uid}`);
        onToast('Could not send Like right now.');
        return false;
      }
    },
    [likedTargetUids, onToast, user],
  );

  return {
    myPublicProfile,
    inspectedProfile,
    setInspectedProfile,
    friends,
    friendUidSet,
    incomingRequests,
    outgoingRequests,
    outgoingToUidSet,
    leaderboard,
    globalMessages,
    directChats,
    activeDirectChatId,
    setActiveDirectChatId,
    activeDirectMessages,
    mails,
    unreadMailCount,
    pendingRequestCount,
    profileCache,
    likedTargetUids,
    searchResult,
    searchBusy,
    searchError,
    clearSearch: () => {
      setSearchResult(null);
      setSearchError(null);
    },
    lookupPlayerByGameId,
    sendFriendRequestByGameId,
    sendFriendRequestToProfile,
    acceptFriendRequest,
    declineFriendRequest,
    cancelFriendRequest,
    removeFriend,
    sendGlobalMessage,
    openDirectChatWithPlayer,
    sendDirectMessage,
    markMailRead,
    claimMailReward,
    claimAllMails,
    deleteMail,
    sendMailByGameId,
    inspectPlayerProfile,
    updateMyPublicProfile,
    syncPermanentName,
    likePlayerProfile,
  };
}

export type SocialPipelineController = ReturnType<typeof useSocialPipeline>;
