export type PlayRole = 'Rusher' | 'Sniper' | 'Support' | 'IGL' | 'Flanker';
export type PresenceStatus = 'online' | 'in_match' | 'offline';
export type MailCategory = 'system' | 'reward' | 'gift' | 'friend';
export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export interface PublicPlayerProfile {
  uid: string;
  gameId: string;
  displayName: string;
  nameLocked?: boolean;
  guildName: string;
  bio: string;
  language: string;
  playRole: PlayRole;
  level: number;
  rankTier: string;
  rankPoints: number;
  totalKills: number;
  likes: number;
  honorScore: number;
  activeOutfitId: string;
  showcaseOutfits: string[];
  avatarPhotoUrl: string;
  status: PresenceStatus;
  isAdmin: boolean;
  isPublic: true;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FriendRequestRecord {
  requestId: string;
  fromUid: string;
  fromGameId: string;
  fromName: string;
  fromLevel: number;
  toUid: string;
  toGameId: string;
  toName: string;
  status: FriendRequestStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FriendshipRecord {
  pairId: string;
  userA: string;
  userB: string;
  participants: [string, string];
  userAGameId: string;
  userAName: string;
  userBGameId: string;
  userBName: string;
  createdAtMs: number;
}

export interface FriendListEntry {
  pairId: string;
  friendUid: string;
  friendGameId: string;
  friendName: string;
  profile: PublicPlayerProfile | null;
  createdAtMs: number;
}

export interface GlobalChatMessage {
  messageId: string;
  channel: 'world';
  senderUid: string;
  senderGameId: string;
  senderName: string;
  senderLevel: number;
  senderIsAdmin: boolean;
  text: string;
  createdAtMs: number;
}

export interface DirectChatThread {
  chatId: string;
  userA: string;
  userB: string;
  participants: [string, string];
  userAName: string;
  userBName: string;
  lastMessage: string;
  lastSenderUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DirectChatMessage {
  messageId: string;
  chatId: string;
  senderUid: string;
  recipientUid: string;
  participants: [string, string];
  senderName: string;
  text: string;
  createdAtMs: number;
}

export interface PlayerMailRecord {
  mailId: string;
  recipientUid: string;
  senderUid: string;
  senderName: string;
  category: MailCategory;
  title: string;
  body: string;
  rewardGold: number;
  rewardDiamonds: number;
  rewardOutfitId?: string;
  rewardEmoteId?: string;
  isRead: boolean;
  isClaimed: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export const PLAY_ROLES: PlayRole[] = ['Rusher', 'Sniper', 'Support', 'IGL', 'Flanker'];

export const LANGUAGE_OPTIONS = ['English', 'Hindi', 'Hinglish', 'Japanese', 'Spanish', 'Global'];

/**
 * Deterministic 9-digit numeric Game ID derived from Firebase UID (e.g., "115615055").
 */
export function deriveGameIdFromUid(uid: string): string {
  if (!uid || uid === 'guest_local') {
    return '100948271';
  }
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const eightDigits = String(unsigned % 100000000).padStart(8, '0');
  return `1${eightDigits}`;
}

export function normalizeGameId(raw: string): string {
  return raw.replace(/[^0-9]/g, '').slice(0, 12);
}

export function isValidNumericGameId(gid: string): boolean {
  return /^[0-9]{6,12}$/.test(gid);
}

/**
 * Canonical sorted pair ID for friendships and 1-on-1 direct chats.
 */
export function getCanonicalPairId(uidA: string, uidB: string): {
  pairId: string;
  userA: string;
  userB: string;
  participants: [string, string];
} {
  const [userA, userB] = uidA < uidB ? [uidA, uidB] : [uidB, uidA];
  return {
    pairId: `${userA}_${userB}`,
    userA,
    userB,
    participants: [userA, userB],
  };
}

export function computeRankFromStats(totalKills: number, primePoints: number): {
  level: number;
  rankTier: string;
  rankPoints: number;
  badgeColor: string;
} {
  const primeLvl = Math.min(8, Math.floor(primePoints / 4000));
  const level = Math.min(99, Math.max(1, 10 + Math.floor(totalKills / 2) + primeLvl * 5));
  const rankPoints = Math.min(100000, 1450 + totalKills * 45 + Math.floor(primePoints / 12));

  if (rankPoints >= 5200) {
    return { level, rankTier: 'Grandmaster', rankPoints, badgeColor: '#f59e0b' };
  }
  if (rankPoints >= 3600) {
    return { level, rankTier: 'Heroic', rankPoints, badgeColor: '#ef4444' };
  }
  if (rankPoints >= 2500) {
    return { level, rankTier: 'Diamond IV', rankPoints, badgeColor: '#38bdf8' };
  }
  if (rankPoints >= 1800) {
    return { level, rankTier: 'Platinum II', rankPoints, badgeColor: '#a78bfa' };
  }
  return { level, rankTier: 'Gold III', rankPoints, badgeColor: '#fbbf24' };
}

export function formatRelativeTime(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function createGuestStarterMails(): PlayerMailRecord[] {
  const now = Date.now();
  return [
    {
      mailId: 'welcome_supply_drop',
      recipientUid: 'guest_local',
      senderUid: 'system_hq',
      senderName: 'HQ Command',
      category: 'reward',
      title: 'Welcome Supply Drop',
      body: 'Welcome to the Battle Royale Lobby! Claim your starter tactical supply crate and jump into Sakura Village Hospital PVP.',
      rewardGold: 1000,
      rewardDiamonds: 50,
      isRead: false,
      isClaimed: false,
      createdAtMs: now - 1000 * 60 * 12,
      updatedAtMs: now - 1000 * 60 * 12,
    },
    {
      mailId: 'system_hospital_brief',
      recipientUid: 'guest_local',
      senderUid: 'system_hq',
      senderName: 'Sakura Operations',
      category: 'system',
      title: 'Hospital PVP Zone Active',
      body: 'Weapons automatically arm when entering Sakura General Hospital grounds and disarm safely when returning to Sakura Village.',
      rewardGold: 0,
      rewardDiamonds: 0,
      isRead: false,
      isClaimed: true,
      createdAtMs: now - 1000 * 60 * 45,
      updatedAtMs: now - 1000 * 60 * 45,
    },
  ];
}

export function createGuestStarterGlobalChat(): GlobalChatMessage[] {
  const now = Date.now();
  return [
    {
      messageId: 'world_welcome_1',
      channel: 'world',
      senderUid: 'system_hq',
      senderGameId: '100000001',
      senderName: 'HQ COMMAND',
      senderLevel: 99,
      senderIsAdmin: true,
      text: 'Welcome to World Chat! Sign in with Google to add real players by Game ID, DM friends, and chat live.',
      createdAtMs: now - 1000 * 60 * 5,
    },
  ];
}
