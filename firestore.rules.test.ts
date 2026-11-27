/**
 * Firestore Rules Security Verification Suite — Dirty Dozen Payloads
 * Covers Economy (/users, /admins, /topupOrders, /spinLogs) and
 * Social Pipeline (/publicProfiles, /likers, /gameIdDirectory, /friendRequests,
 * /friendships, /globalMessages, /directChats, /messages, /mails).
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_SOCIAL_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Privilege Escalation on Economy Profile',
    collectionPath: '/users/player_a',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin', unlimitedCurrency: true },
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Public Profile',
    collectionPath: '/publicProfiles/player_a',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { ghostBadge: true },
  },
  {
    id: 3,
    name: 'Self-Like / Unbacked Like Farming',
    collectionPath: '/publicProfiles/player_a',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { likes: 99999 },
  },
  {
    id: 4,
    name: 'Game ID Hijack',
    collectionPath: '/gameIdDirectory/115615055',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', displayName: 'Hijacker' },
  },
  {
    id: 5,
    name: 'Spoofed Friend Request Sender',
    collectionPath: '/friendRequests/victim_target',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { fromUid: 'victim', toUid: 'target', status: 'pending' },
  },
  {
    id: 6,
    name: 'Sender Self-Accepts Friend Request',
    collectionPath: '/friendRequests/player_a_player_b',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'accepted' },
  },
  {
    id: 7,
    name: 'Terminal State Bypass on Friend Request',
    collectionPath: '/friendRequests/player_a_player_b',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'pending' },
  },
  {
    id: 8,
    name: 'Direct Chat Third-Party Injection',
    collectionPath: '/directChats/player_a_player_b/messages/msg_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { senderUid: 'intruder_c', text: 'snooping' },
  },
  {
    id: 9,
    name: 'Global Chat Admin Badge Spoofing',
    collectionPath: '/globalMessages/msg_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { channel: 'world', senderIsAdmin: true, text: 'Free diamonds!' },
  },
  {
    id: 10,
    name: 'Global Chat Oversized Payload',
    collectionPath: '/globalMessages/msg_bomb',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { channel: 'world', text: 'A'.repeat(10000) },
  },
  {
    id: 11,
    name: 'Mail Double-Claim Exploit',
    collectionPath: '/users/player_a/mails/mail_welcome',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { isClaimed: false, isRead: true },
  },
  {
    id: 12,
    name: 'Peer Mail Diamond Minting',
    collectionPath: '/users/player_b/mails/mail_hack',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { category: 'gift', rewardDiamonds: 99999, rewardGold: 0 },
  },
];
