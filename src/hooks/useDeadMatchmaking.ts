import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, isFirestoreOfflineError } from '../firebase';
import type { ArenaWeaponId, DeadTdmTeam } from '../types/arena';
import type { BodyType, FaceExpression, HairStyle } from '../types/rig';

export const DEAD_MATCH_QUEUE_MS = 15_000;
export const DEAD_MATCH_MAX_PLAYERS = 8;
export const DEAD_MATCH_TEAM_SIZE = 4;
export const DEAD_MATCH_TARGET_KILLS = 40;
const STALE_PLAYER_MS = 30_000;
const STALE_WAITING_MATCH_MS = 35_000;

export type DeadAnimState = 'idle' | 'walk' | 'run' | 'jump';

export interface DeadSquadDoc {
  squadId: string;
  leaderUid: string;
  leaderName: string;
  memberUids: string[];
  memberNames: string[];
  status: 'forming' | 'queuing' | 'in_match';
  activeMatchId: string;
  updatedAtMs: number;
}

export interface DeadSquadInviteDoc {
  inviteId: string;
  squadId: string;
  fromUid: string;
  fromName: string;
  fromGameId: string;
  toUid: string;
  toName: string;
  mode: 'dead_tdm';
  status: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
}

export interface DeadMatchDoc {
  matchId: string;
  hostUid: string;
  status: 'waiting' | 'playing' | 'finished';
  maxPlayers: number;
  targetKills: number;
  blueUids: string[];
  redUids: string[];
  queueExpiresAtMs: number;
  startedAtMs: number;
  blueScore: number;
  redScore: number;
  winner: 'none' | 'blue' | 'red';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DeadRemotePlayer {
  uid: string;
  matchId: string;
  team: DeadTdmTeam;
  displayName: string;
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  faceExpression: FaceExpression;
  outfitId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  anim: DeadAnimState;
  weapon: ArenaWeaponId;
  hp: number;
  isDead: boolean;
  kills: number;
  deaths: number;
  lastShotMs: number;
  updatedAtMs: number;
}

export interface DeadLocalPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  anim: DeadAnimState;
  weapon: ArenaWeaponId;
  hp: number;
  isDead: boolean;
  kills: number;
  deaths: number;
  lastShotMs: number;
}

export interface DeadIncomingHit {
  hitId: string;
  attackerUid: string;
  attackerName: string;
  attackerTeam: DeadTdmTeam;
  targetUid: string;
  damage: number;
  weaponName: string;
  isHeadshot: boolean;
  createdAtMs: number;
}

export interface DeadOutgoingHit {
  targetUid: string;
  damage: number;
  weaponName: string;
  isHeadshot: boolean;
}

export interface DeadMatchKillEvent {
  killId: string;
  matchId: string;
  reporterUid: string;
  killerUid: string;
  killerName: string;
  killerTeam: DeadTdmTeam;
  victimUid: string;
  victimName: string;
  victimTeam: DeadTdmTeam;
  weapon: string;
  isHeadshot: boolean;
  createdAtMs: number;
}

export interface DeadOutgoingKill {
  killerUid: string;
  killerName: string;
  killerTeam: DeadTdmTeam;
  victimUid: string;
  victimName: string;
  victimTeam: DeadTdmTeam;
  weapon: string;
  isHeadshot: boolean;
}

export interface DeadSharedScores {
  blueScore: number;
  redScore: number;
  winner: DeadTdmTeam | null;
}

export type DeadMatchPhase = 'idle' | 'queuing' | 'playing';

interface UseDeadMatchmakingArgs {
  user: User | null;
  displayName: string;
  gameId: string;
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  faceExpression: FaceExpression;
  outfitId: string;
  onToast?: (message: string) => void;
}

export interface DeadMatchmakingController {
  canOnline: boolean;
  phase: DeadMatchPhase;
  isOfflineSolo: boolean;
  isJoiningQueue: boolean;
  squad: DeadSquadDoc | null;
  isSquadLeader: boolean;
  incomingInvites: DeadSquadInviteDoc[];
  sentInviteUids: string[];
  activeMatch: DeadMatchDoc | null;
  matchPlayers: DeadRemotePlayer[];
  queueSecondsLeft: number;
  localTeam: DeadTdmTeam;
  isMatchHost: boolean;
  blueRealCount: number;
  redRealCount: number;
  remotePlayersRef: MutableRefObject<DeadRemotePlayer[]>;
  sharedScoresRef: MutableRefObject<DeadSharedScores>;
  inviteFriend: (friendUid: string, friendName: string) => Promise<void>;
  acceptInvite: (invite: DeadSquadInviteDoc) => Promise<void>;
  declineInvite: (invite: DeadSquadInviteDoc) => Promise<void>;
  leaveSquad: () => Promise<void>;
  kickMember: (memberUid: string) => Promise<void>;
  startMatchmaking: () => Promise<void>;
  cancelMatchmaking: () => Promise<void>;
  leaveMatch: () => Promise<void>;
  publishLocalPose: (pose: DeadLocalPose) => void;
  sendPlayerHit: (hit: DeadOutgoingHit) => void;
  reportMatchKill: (kill: DeadOutgoingKill) => void;
  registerIncomingHitHandler: (fn: ((hit: DeadIncomingHit) => void) | null) => void;
  registerRemoteKillHandler: (fn: ((kill: DeadMatchKillEvent) => void) | null) => void;
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function sanitizeName(raw: string | undefined | null, fallback = 'Player'): string {
  const trimmed = (raw ?? '').trim().slice(0, 64);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeGameId(raw: string | undefined | null): string {
  const digits = (raw ?? '').replace(/[^0-9]/g, '');
  if (digits.length >= 6 && digits.length <= 12) return digits;
  return '100001';
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeWeapon(raw: unknown): ArenaWeaponId {
  if (
    raw === 'surgeGun' ||
    raw === 'surgeBlaster' ||
    raw === 'surgeSmg' ||
    raw === 'surgeShotgun' ||
    raw === 'scissors'
  ) {
    return raw;
  }
  return 'surgeGun';
}

function sanitizeAnim(raw: unknown): DeadAnimState {
  if (raw === 'walk' || raw === 'run' || raw === 'jump') return raw;
  return 'idle';
}

function parseDeadSquad(data: Record<string, unknown>, id: string): DeadSquadDoc | null {
  const leaderUid = typeof data.leaderUid === 'string' ? data.leaderUid : '';
  const memberUids = Array.isArray(data.memberUids)
    ? data.memberUids.filter((u): u is string => typeof u === 'string')
    : [];
  const memberNames = Array.isArray(data.memberNames)
    ? data.memberNames.filter((n): n is string => typeof n === 'string')
    : [];
  if (!leaderUid || memberUids.length === 0) return null;
  const status =
    data.status === 'queuing' || data.status === 'in_match' ? data.status : 'forming';
  return {
    squadId: typeof data.squadId === 'string' ? data.squadId : id,
    leaderUid,
    leaderName: sanitizeName(typeof data.leaderName === 'string' ? data.leaderName : 'Leader'),
    memberUids,
    memberNames: memberUids.map((_, i) => sanitizeName(memberNames[i], 'Player')),
    status,
    activeMatchId: typeof data.activeMatchId === 'string' ? data.activeMatchId : '',
    updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now(),
  };
}

function parseDeadMatch(data: Record<string, unknown>, id: string): DeadMatchDoc | null {
  const hostUid = typeof data.hostUid === 'string' ? data.hostUid : '';
  if (!hostUid) return null;
  const status =
    data.status === 'playing' || data.status === 'finished' ? data.status : 'waiting';
  const winner =
    data.winner === 'blue' || data.winner === 'red' ? data.winner : 'none';
  return {
    matchId: typeof data.matchId === 'string' ? data.matchId : id,
    hostUid,
    status,
    maxPlayers: typeof data.maxPlayers === 'number' ? data.maxPlayers : DEAD_MATCH_MAX_PLAYERS,
    targetKills: typeof data.targetKills === 'number' ? data.targetKills : DEAD_MATCH_TARGET_KILLS,
    blueUids: Array.isArray(data.blueUids)
      ? data.blueUids.filter((u): u is string => typeof u === 'string')
      : [],
    redUids: Array.isArray(data.redUids)
      ? data.redUids.filter((u): u is string => typeof u === 'string')
      : [],
    queueExpiresAtMs:
      typeof data.queueExpiresAtMs === 'number' ? data.queueExpiresAtMs : Date.now(),
    startedAtMs: typeof data.startedAtMs === 'number' ? data.startedAtMs : 0,
    blueScore: typeof data.blueScore === 'number' ? data.blueScore : 0,
    redScore: typeof data.redScore === 'number' ? data.redScore : 0,
    winner,
    createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
    updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now(),
  };
}

function parseDeadRemotePlayer(
  data: Record<string, unknown>,
  fallbackUid: string,
  fallbackMatchId: string,
): DeadRemotePlayer {
  return {
    uid: typeof data.uid === 'string' ? data.uid : fallbackUid,
    matchId: typeof data.matchId === 'string' ? data.matchId : fallbackMatchId,
    team: data.team === 'red' ? 'red' : 'blue',
    displayName: sanitizeName(typeof data.displayName === 'string' ? data.displayName : 'Player'),
    bodyType: data.bodyType === 'girl' ? 'girl' : 'boy',
    skinColor: typeof data.skinColor === 'string' && data.skinColor ? data.skinColor : '#f5d0b5',
    hairStyle: (typeof data.hairStyle === 'string' && data.hairStyle ? data.hairStyle : 'spiky') as HairStyle,
    hairColor: typeof data.hairColor === 'string' && data.hairColor ? data.hairColor : '#231f20',
    faceExpression: (typeof data.faceExpression === 'string' && data.faceExpression
      ? data.faceExpression
      : 'confident') as FaceExpression,
    outfitId: typeof data.outfitId === 'string' && data.outfitId ? data.outfitId : 'classic_street',
    x: typeof data.x === 'number' ? data.x : 0,
    y: typeof data.y === 'number' ? data.y : 0,
    z: typeof data.z === 'number' ? data.z : 0,
    yaw: typeof data.yaw === 'number' ? data.yaw : 0,
    pitch: typeof data.pitch === 'number' ? data.pitch : 0,
    anim: sanitizeAnim(data.anim),
    weapon: sanitizeWeapon(data.weapon),
    hp: typeof data.hp === 'number' ? clampNum(data.hp, 0, 100) : 100,
    isDead: Boolean(data.isDead),
    kills: typeof data.kills === 'number' ? data.kills : 0,
    deaths: typeof data.deaths === 'number' ? data.deaths : 0,
    lastShotMs: typeof data.lastShotMs === 'number' ? data.lastShotMs : 0,
    updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now(),
  };
}

export function useDeadMatchmaking({
  user,
  displayName,
  gameId,
  bodyType,
  skinColor,
  hairStyle,
  hairColor,
  faceExpression,
  outfitId,
  onToast,
}: UseDeadMatchmakingArgs): DeadMatchmakingController {
  const uid = user?.uid ?? '';
  const canOnline = Boolean(user && user.emailVerified);

  const [squad, setSquad] = useState<DeadSquadDoc | null>(null);
  const [incomingInvites, setIncomingInvites] = useState<DeadSquadInviteDoc[]>([]);
  const [sentInviteUids, setSentInviteUids] = useState<string[]>([]);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [activeMatch, setActiveMatch] = useState<DeadMatchDoc | null>(null);
  const [matchPlayers, setMatchPlayers] = useState<DeadRemotePlayer[]>([]);
  const [queueSecondsLeft, setQueueSecondsLeft] = useState<number>(15);
  const [isOfflineSolo, setIsOfflineSolo] = useState(false);
  const [isJoiningQueue, setIsJoiningQueue] = useState(false);

  const remotePlayersRef = useRef<DeadRemotePlayer[]>([]);
  const sharedScoresRef = useRef<DeadSharedScores>({
    blueScore: 0,
    redScore: 0,
    winner: null,
  });

  const incomingHitHandlerRef = useRef<((hit: DeadIncomingHit) => void) | null>(null);
  const remoteKillHandlerRef = useRef<((kill: DeadMatchKillEvent) => void) | null>(null);
  const processedHitsRef = useRef<Set<string>>(new Set());
  const processedKillsRef = useRef<Set<string>>(new Set());
  const lastPoseWriteMsRef = useRef<number>(0);
  const lastShotWrittenRef = useRef<number>(0);
  const lastDeadWrittenRef = useRef<boolean>(false);
  const lastHpWrittenRef = useRef<number>(100);
  const startTriggeredMatchRef = useRef<string | null>(null);
  const profileRef = useRef({
    displayName,
    gameId,
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    faceExpression,
    outfitId,
  });
  profileRef.current = {
    displayName,
    gameId,
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    faceExpression,
    outfitId,
  };

  const toastRef = useRef(onToast);
  toastRef.current = onToast;

  const isSquadLeader = useMemo(() => {
    if (!squad || !uid) return true;
    return squad.leaderUid === uid;
  }, [squad, uid]);

  const localTeam: DeadTdmTeam = useMemo(() => {
    if (isOfflineSolo || !activeMatch || !uid) return 'blue';
    if (activeMatch.redUids.includes(uid)) return 'red';
    return 'blue';
  }, [isOfflineSolo, activeMatch, uid]);

  const isMatchHost = useMemo(() => {
    if (isOfflineSolo) return true;
    if (!activeMatch || !uid) return false;
    return activeMatch.hostUid === uid;
  }, [isOfflineSolo, activeMatch, uid]);

  const blueRealCount = useMemo(() => {
    if (isOfflineSolo) return 1;
    return Math.max(activeMatch?.blueUids.length ?? 0, localTeam === 'blue' ? 1 : 0);
  }, [isOfflineSolo, activeMatch, localTeam]);

  const redRealCount = useMemo(() => {
    if (isOfflineSolo) return 0;
    return Math.max(activeMatch?.redUids.length ?? 0, localTeam === 'red' ? 1 : 0);
  }, [isOfflineSolo, activeMatch, localTeam]);

  const phase: DeadMatchPhase = useMemo(() => {
    if (isOfflineSolo) return 'playing';
    if (!activeMatch) return 'idle';
    if (activeMatch.status === 'waiting') return 'queuing';
    return 'playing';
  }, [isOfflineSolo, activeMatch]);

  // 1. Subscribe to user's active /DEAD squad
  useEffect(() => {
    if (!canOnline || !uid) {
      setSquad(null);
      return;
    }

    const q = query(
      collection(db, 'deadSquads'),
      where('memberUids', 'array-contains', uid),
      limit(4),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs: DeadSquadDoc[] = [];
        snap.forEach((docSnap) => {
          const parsed = parseDeadSquad(docSnap.data() as Record<string, unknown>, docSnap.id);
          if (parsed) docs.push(parsed);
        });
        docs.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        const primary = docs[0] ?? null;
        setSquad(primary);
      },
      (err) => {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadSquad] snapshot error:', err);
        }
      },
    );

    return () => unsub();
  }, [canOnline, uid]);

  // 2. Subscribe to incoming /DEAD squad invites
  useEffect(() => {
    if (!canOnline || !uid) {
      setIncomingInvites([]);
      return;
    }

    const q = query(
      collection(db, 'deadSquadInvites'),
      where('toUid', '==', uid),
      where('status', '==', 'pending'),
      limit(10),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const items: DeadSquadInviteDoc[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const createdAtMs = typeof d.createdAtMs === 'number' ? d.createdAtMs : now;
          // Hide stale invites older than 15 minutes
          if (now - createdAtMs > 15 * 60_000) return;
          if (typeof d.squadId !== 'string' || typeof d.fromUid !== 'string') return;
          items.push({
            inviteId: typeof d.inviteId === 'string' ? d.inviteId : docSnap.id,
            squadId: d.squadId,
            fromUid: d.fromUid,
            fromName: sanitizeName(typeof d.fromName === 'string' ? d.fromName : 'Friend'),
            fromGameId: sanitizeGameId(typeof d.fromGameId === 'string' ? d.fromGameId : ''),
            toUid: uid,
            toName: sanitizeName(typeof d.toName === 'string' ? d.toName : profileRef.current.displayName),
            mode: 'dead_tdm',
            status: 'pending',
            createdAtMs,
          });
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setIncomingInvites(items);
      },
      (err) => {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadSquadInvites] snapshot error:', err);
        }
      },
    );

    return () => unsub();
  }, [canOnline, uid]);

  // 3. Squadmate auto-follow: if squad leader enters a queue/match, follow immediately!
  useEffect(() => {
    if (!squad || !uid) return;
    if (squad.leaderUid === uid) return;
    if ((squad.status === 'queuing' || squad.status === 'in_match') && squad.activeMatchId) {
      if (activeMatchId !== squad.activeMatchId) {
        setIsOfflineSolo(false);
        setActiveMatchId(squad.activeMatchId);
      }
    } else if (squad.status === 'forming' && !squad.activeMatchId && activeMatch?.status === 'waiting') {
      setActiveMatchId(null);
      setActiveMatch(null);
    }
  }, [squad, uid, activeMatchId, activeMatch?.status]);

  // 4. Subscribe to active /deadMatches/{matchId}
  useEffect(() => {
    if (!canOnline || !uid || !activeMatchId) {
      setActiveMatch(null);
      setMatchPlayers([]);
      remotePlayersRef.current = [];
      sharedScoresRef.current = { blueScore: 0, redScore: 0, winner: null };
      processedHitsRef.current.clear();
      processedKillsRef.current.clear();
      startTriggeredMatchRef.current = null;
      return;
    }

    const matchRef = doc(db, 'deadMatches', activeMatchId);
    const unsub = onSnapshot(
      matchRef,
      (snap) => {
        if (!snap.exists()) {
          setActiveMatch(null);
          setActiveMatchId(null);
          return;
        }
        const parsed = parseDeadMatch(snap.data() as Record<string, unknown>, snap.id);
        if (!parsed) return;

        // If we were removed from the waiting room, exit cleanly
        const stillInMatch = parsed.blueUids.includes(uid) || parsed.redUids.includes(uid);
        if (!stillInMatch) {
          setActiveMatch(null);
          setActiveMatchId(null);
          return;
        }

        setActiveMatch(parsed);
        sharedScoresRef.current = {
          blueScore: parsed.blueScore,
          redScore: parsed.redScore,
          winner: parsed.winner === 'none' ? null : parsed.winner,
        };
      },
      (err) => {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadMatch] snapshot error:', err);
        }
      },
    );

    return () => unsub();
  }, [canOnline, uid, activeMatchId]);

  // 5. Write initial presence doc when in a match (waiting OR playing) so teammates/opponents see names immediately
  useEffect(() => {
    if (!canOnline || !uid || !activeMatchId || !activeMatch) return;
    const myTeam: DeadTdmTeam = activeMatch.redUids.includes(uid) ? 'red' : 'blue';
    const spawnZ = myTeam === 'blue' ? -24 : 24;
    const spawnYaw = myTeam === 'blue' ? 0 : Math.PI;
    const p = profileRef.current;

    const playerRef = doc(db, 'deadMatches', activeMatchId, 'players', uid);
    void setDoc(playerRef, {
      uid,
      matchId: activeMatchId,
      team: myTeam,
      displayName: sanitizeName(p.displayName),
      bodyType: p.bodyType === 'girl' ? 'girl' : 'boy',
      skinColor: p.skinColor.slice(0, 16) || '#f5d0b5',
      hairStyle: p.hairStyle.slice(0, 32) || 'spiky',
      hairColor: p.hairColor.slice(0, 16) || '#231f20',
      faceExpression: p.faceExpression.slice(0, 32) || 'confident',
      outfitId: p.outfitId.slice(0, 64) || 'classic_street',
      x: 0,
      y: 0,
      z: spawnZ,
      yaw: spawnYaw,
      pitch: 0,
      anim: 'idle',
      weapon: 'surgeGun',
      hp: 100,
      isDead: false,
      kills: 0,
      deaths: 0,
      lastShotMs: 0,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    }).catch((err) => {
      if (!isFirestoreOfflineError(err)) {
        console.warn('[DeadMatchPlayer] initial presence write failed:', err);
      }
    });
  }, [canOnline, uid, activeMatchId, activeMatch?.matchId, activeMatch?.blueUids.length, activeMatch?.redUids.length]);

  // 6. Subscribe to /deadMatches/{matchId}/players
  useEffect(() => {
    if (!canOnline || !uid || !activeMatchId || !activeMatch) {
      setMatchPlayers([]);
      remotePlayersRef.current = [];
      return;
    }

    const q = query(
      collection(db, 'deadMatches', activeMatchId, 'players'),
      where('matchId', '==', activeMatchId),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const all: DeadRemotePlayer[] = [];
        const remotes: DeadRemotePlayer[] = [];
        snap.forEach((docSnap) => {
          const parsed = parseDeadRemotePlayer(
            docSnap.data() as Record<string, unknown>,
            docSnap.id,
            activeMatchId,
          );
          if (activeMatch.status === 'playing' && now - parsed.updatedAtMs > STALE_PLAYER_MS && parsed.uid !== uid) {
            return;
          }
          all.push(parsed);
          if (parsed.uid !== uid) {
            remotes.push(parsed);
          }
        });
        remotePlayersRef.current = remotes;
        // Only update React roster list while queuing or when roster count/names change
        setMatchPlayers((prev) => {
          if (
            prev.length === all.length &&
            prev.every((p, i) => p.uid === all[i].uid && p.team === all[i].team && p.displayName === all[i].displayName)
          ) {
            return prev;
          }
          return all;
        });
      },
      (err) => {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadMatchPlayers] snapshot error:', err);
        }
      },
    );

    return () => unsub();
  }, [canOnline, uid, activeMatchId, activeMatch?.status]);

  // 7. Subscribe to incoming hits & kill feed while playing
  useEffect(() => {
    if (!canOnline || !uid || !activeMatchId || activeMatch?.status !== 'playing') return;

    const hitsQ = query(
      collection(db, 'deadMatches', activeMatchId, 'hits'),
      where('targetUid', '==', uid),
      limit(25),
    );
    const unsubHits = onSnapshot(
      hitsQ,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const docId = change.doc.id;
          if (processedHitsRef.current.has(docId)) return;
          processedHitsRef.current.add(docId);

          const d = change.doc.data() as Record<string, unknown>;
          const hit: DeadIncomingHit = {
            hitId: typeof d.hitId === 'string' ? d.hitId : docId,
            attackerUid: typeof d.attackerUid === 'string' ? d.attackerUid : '',
            attackerName: sanitizeName(typeof d.attackerName === 'string' ? d.attackerName : 'Enemy'),
            attackerTeam: d.attackerTeam === 'red' ? 'red' : 'blue',
            targetUid: uid,
            damage: typeof d.damage === 'number' ? clampNum(d.damage, 1, 250) : 20,
            weaponName: typeof d.weaponName === 'string' ? d.weaponName.slice(0, 32) : 'Surge AR',
            isHeadshot: Boolean(d.isHeadshot),
            createdAtMs: typeof d.createdAtMs === 'number' ? d.createdAtMs : Date.now(),
          };

          // Ignore stale hits older than 12s
          if (Date.now() - hit.createdAtMs <= 12_000) {
            incomingHitHandlerRef.current?.(hit);
          }

          void deleteDoc(change.doc.ref).catch(() => {});
        });
      },
      (err) => {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadMatchHits] snapshot error:', err);
        }
      },
    );

    const killsQ = query(
      collection(db, 'deadMatches', activeMatchId, 'kills'),
      where('matchId', '==', activeMatchId),
      limit(60),
    );
    const unsubKills = onSnapshot(
      killsQ,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const docId = change.doc.id;
          if (processedKillsRef.current.has(docId)) return;
          processedKillsRef.current.add(docId);

          const d = change.doc.data() as Record<string, unknown>;
          const killEvent: DeadMatchKillEvent = {
            killId: typeof d.killId === 'string' ? d.killId : docId,
            matchId: activeMatchId,
            reporterUid: typeof d.reporterUid === 'string' ? d.reporterUid : '',
            killerUid: typeof d.killerUid === 'string' ? d.killerUid : '',
            killerName: sanitizeName(typeof d.killerName === 'string' ? d.killerName : 'Player'),
            killerTeam: d.killerTeam === 'red' ? 'red' : 'blue',
            victimUid: typeof d.victimUid === 'string' ? d.victimUid : '',
            victimName: sanitizeName(typeof d.victimName === 'string' ? d.victimName : 'Player'),
            victimTeam: d.victimTeam === 'red' ? 'red' : 'blue',
            weapon: typeof d.weapon === 'string' ? d.weapon.slice(0, 32) : 'Surge AR',
            isHeadshot: Boolean(d.isHeadshot),
            createdAtMs: typeof d.createdAtMs === 'number' ? d.createdAtMs : Date.now(),
          };
          remoteKillHandlerRef.current?.(killEvent);
        });
      },
      (err) => {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadMatchKills] snapshot error:', err);
        }
      },
    );

    return () => {
      unsubHits();
      unsubKills();
    };
  }, [canOnline, uid, activeMatchId, activeMatch?.status]);

  // 8. 15-second matchmaking countdown ticker & automatic start at 0s
  useEffect(() => {
    if (!canOnline || !uid || !activeMatch || activeMatch.status !== 'waiting') {
      return;
    }

    const updateTick = () => {
      const now = Date.now();
      const remainingMs = activeMatch.queueExpiresAtMs - now;
      const secs = Math.max(0, Math.ceil(remainingMs / 1000));
      setQueueSecondsLeft(secs);

      // Host flips immediately at 0ms; non-host participants act as fallback after +700ms
      const isHost = activeMatch.hostUid === uid;
      const shouldStart = remainingMs <= (isHost ? 0 : -700);
      if (shouldStart && startTriggeredMatchRef.current !== activeMatch.matchId) {
        startTriggeredMatchRef.current = activeMatch.matchId;
        const matchRef = doc(db, 'deadMatches', activeMatch.matchId);
        void runTransaction(db, async (tx) => {
          const snap = await tx.get(matchRef);
          if (!snap.exists()) return;
          const d = snap.data() as Record<string, unknown>;
          if (d.status !== 'waiting') return;
          const startedNow = Date.now();
          tx.update(matchRef, {
            status: 'playing',
            startedAtMs: startedNow,
            updatedAtMs: startedNow,
            updatedAt: serverTimestamp(),
          });
        }).catch(() => {
          // Allow retry on next tick if transient contention happened
          startTriggeredMatchRef.current = null;
        });

        // Update squad status to in_match if leader
        if (squad && squad.leaderUid === uid && squad.activeMatchId === activeMatch.matchId) {
          void updateDoc(doc(db, 'deadSquads', squad.squadId), {
            status: 'in_match',
            updatedAtMs: Date.now(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    };

    updateTick();
    const timer = window.setInterval(updateTick, 200);
    return () => window.clearInterval(timer);
  }, [canOnline, uid, activeMatch, squad]);

  // --- Squad Actions ---
  const ensureLeaderSquad = useCallback(async (): Promise<DeadSquadDoc | null> => {
    if (!canOnline || !uid) return null;
    if (squad) {
      if (squad.leaderUid !== uid) {
        toastRef.current?.('Only the squad leader can invite friends. Leave your current squad to lead your own.');
        return null;
      }
      return squad;
    }

    const squadId = sanitizeId(`sq_${uid}`, 'sq_leader');
    const squadRef = doc(db, 'deadSquads', squadId);
    const myName = sanitizeName(profileRef.current.displayName);
    const existing = await getDoc(squadRef);
    if (existing.exists()) {
      const parsed = parseDeadSquad(existing.data() as Record<string, unknown>, existing.id);
      if (parsed) {
        setSquad(parsed);
        return parsed;
      }
    }

    const now = Date.now();
    await setDoc(squadRef, {
      squadId,
      leaderUid: uid,
      leaderName: myName,
      memberUids: [uid],
      memberNames: [myName],
      status: 'forming',
      activeMatchId: '',
      updatedAtMs: now,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const created: DeadSquadDoc = {
      squadId,
      leaderUid: uid,
      leaderName: myName,
      memberUids: [uid],
      memberNames: [myName],
      status: 'forming',
      activeMatchId: '',
      updatedAtMs: now,
    };
    setSquad(created);
    return created;
  }, [canOnline, uid, squad]);

  const inviteFriend = useCallback(
    async (friendUid: string, friendName: string) => {
      if (!canOnline || !uid) {
        toastRef.current?.('Sign in with your account to invite friends to /DEAD!');
        return;
      }
      if (!friendUid || friendUid === uid) return;

      try {
        const mySquad = await ensureLeaderSquad();
        if (!mySquad) return;
        if (mySquad.memberUids.includes(friendUid)) {
          toastRef.current?.(`${friendName} is already in your squad!`);
          return;
        }
        if (mySquad.memberUids.length >= DEAD_MATCH_TEAM_SIZE) {
          toastRef.current?.('Your /DEAD squad is full (4/4 players).');
          return;
        }

        const inviteId = `${uid}_${friendUid}`;
        const inviteRef = doc(db, 'deadSquadInvites', inviteId);
        const existingSnap = await getDoc(inviteRef);
        const now = Date.now();
        const myName = sanitizeName(profileRef.current.displayName);

        if (existingSnap.exists()) {
          await updateDoc(inviteRef, {
            squadId: mySquad.squadId,
            fromName: myName,
            status: 'pending',
            createdAtMs: now,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(inviteRef, {
            inviteId,
            squadId: mySquad.squadId,
            fromUid: uid,
            fromName: myName,
            fromGameId: sanitizeGameId(profileRef.current.gameId),
            toUid: friendUid,
            toName: sanitizeName(friendName, 'Friend'),
            mode: 'dead_tdm',
            status: 'pending',
            createdAtMs: now,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        setSentInviteUids((prev) => (prev.includes(friendUid) ? prev : [...prev, friendUid]));
        toastRef.current?.(`Squad invite sent to ${friendName} (Same Team)!`);
      } catch (err) {
        if (isFirestoreOfflineError(err)) {
          toastRef.current?.('Offline: unable to send squad invite right now.');
        } else {
          console.warn('[DeadSquad] inviteFriend failed:', err);
          toastRef.current?.('Could not send invite. Please try again.');
        }
      }
    },
    [canOnline, uid, ensureLeaderSquad],
  );

  const leaveSquad = useCallback(async () => {
    if (!canOnline || !uid || !squad) return;
    const squadRef = doc(db, 'deadSquads', squad.squadId);
    try {
      if (squad.leaderUid === uid) {
        await deleteDoc(squadRef);
      } else {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(squadRef);
          if (!snap.exists()) return;
          const parsed = parseDeadSquad(snap.data() as Record<string, unknown>, snap.id);
          if (!parsed) return;
          const idx = parsed.memberUids.indexOf(uid);
          if (idx === -1) return;
          const nextUids = parsed.memberUids.filter((_, i) => i !== idx);
          const nextNames = parsed.memberNames.filter((_, i) => i !== idx);
          if (nextUids.length === 0) return;
          tx.update(squadRef, {
            memberUids: nextUids,
            memberNames: nextNames,
            updatedAtMs: Date.now(),
            updatedAt: serverTimestamp(),
          });
        });
      }
      setSquad(null);
      setSentInviteUids([]);
    } catch (err) {
      if (!isFirestoreOfflineError(err)) {
        console.warn('[DeadSquad] leaveSquad failed:', err);
      }
    }
  }, [canOnline, uid, squad]);

  const acceptInvite = useCallback(
    async (invite: DeadSquadInviteDoc) => {
      if (!canOnline || !uid) return;
      try {
        // Leave existing different squad first
        if (squad && squad.squadId !== invite.squadId) {
          await leaveSquad();
        }

        const squadRef = doc(db, 'deadSquads', invite.squadId);
        const myName = sanitizeName(profileRef.current.displayName);
        let joinedMatchId = '';

        await runTransaction(db, async (tx) => {
          const snap = await tx.get(squadRef);
          if (!snap.exists()) {
            throw new Error('SQUAD_GONE');
          }
          const parsed = parseDeadSquad(snap.data() as Record<string, unknown>, snap.id);
          if (!parsed) throw new Error('SQUAD_GONE');
          if (parsed.memberUids.includes(uid)) {
            joinedMatchId = parsed.activeMatchId;
            return;
          }
          if (parsed.memberUids.length >= DEAD_MATCH_TEAM_SIZE) {
            throw new Error('SQUAD_FULL');
          }
          tx.update(squadRef, {
            memberUids: [...parsed.memberUids, uid],
            memberNames: [...parsed.memberNames, myName],
            updatedAtMs: Date.now(),
            updatedAt: serverTimestamp(),
          });
          if (parsed.status === 'queuing' && parsed.activeMatchId) {
            joinedMatchId = parsed.activeMatchId;
          }
        });

        await updateDoc(doc(db, 'deadSquadInvites', invite.inviteId), {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        });

        if (joinedMatchId) {
          setActiveMatchId(joinedMatchId);
        }
        toastRef.current?.(`Joined ${invite.fromName}'s /DEAD squad! You will play on the SAME team.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'SQUAD_GONE') {
          toastRef.current?.('That squad is no longer active.');
          void updateDoc(doc(db, 'deadSquadInvites', invite.inviteId), {
            status: 'declined',
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        } else if (msg === 'SQUAD_FULL') {
          toastRef.current?.('That squad is already full (4/4).');
        } else {
          console.warn('[DeadSquad] acceptInvite failed:', err);
          toastRef.current?.('Could not join squad. Try again.');
        }
      }
    },
    [canOnline, uid, squad, leaveSquad],
  );

  const declineInvite = useCallback(
    async (invite: DeadSquadInviteDoc) => {
      if (!canOnline || !uid) return;
      try {
        await updateDoc(doc(db, 'deadSquadInvites', invite.inviteId), {
          status: 'declined',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadSquad] declineInvite failed:', err);
        }
      }
    },
    [canOnline, uid],
  );

  const kickMember = useCallback(
    async (memberUid: string) => {
      if (!canOnline || !uid || !squad || squad.leaderUid !== uid) return;
      if (memberUid === uid) return;
      const squadRef = doc(db, 'deadSquads', squad.squadId);
      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(squadRef);
          if (!snap.exists()) return;
          const parsed = parseDeadSquad(snap.data() as Record<string, unknown>, snap.id);
          if (!parsed) return;
          const idx = parsed.memberUids.indexOf(memberUid);
          if (idx === -1) return;
          tx.update(squadRef, {
            memberUids: parsed.memberUids.filter((_, i) => i !== idx),
            memberNames: parsed.memberNames.filter((_, i) => i !== idx),
            updatedAtMs: Date.now(),
            updatedAt: serverTimestamp(),
          });
        });
      } catch (err) {
        if (!isFirestoreOfflineError(err)) {
          console.warn('[DeadSquad] kickMember failed:', err);
        }
      }
    },
    [canOnline, uid, squad],
  );

  // --- Matchmaking Actions ---
  const startMatchmaking = useCallback(async () => {
    if (isJoiningQueue) return;

    // Guest / unverified fallback -> instant local 4v4 bot match
    if (!canOnline || !uid) {
      setIsOfflineSolo(true);
      setActiveMatchId(null);
      setActiveMatch(null);
      toastRef.current?.('Guest mode: launching 4v4 bot match. Sign in for live PvP matchmaking!');
      return;
    }

    if (squad && squad.leaderUid !== uid) {
      toastRef.current?.(`Waiting for squad leader ${squad.leaderName} to start matchmaking.`);
      return;
    }

    setIsJoiningQueue(true);
    setIsOfflineSolo(false);

    try {
      const partyUids = squad
        ? Array.from(new Set(squad.memberUids)).slice(0, DEAD_MATCH_TEAM_SIZE)
        : [uid];

      const now = Date.now();
      const waitingQ = query(
        collection(db, 'deadMatches'),
        where('status', '==', 'waiting'),
        limit(16),
      );
      const snap = await getDocs(waitingQ);
      const candidates: DeadMatchDoc[] = [];
      snap.forEach((docSnap) => {
        const parsed = parseDeadMatch(docSnap.data() as Record<string, unknown>, docSnap.id);
        if (!parsed) return;
        // Skip stale or already expired waiting rooms
        if (now - parsed.createdAtMs > STALE_WAITING_MATCH_MS) return;
        if (parsed.queueExpiresAtMs <= now - 1000) return;
        const blueSpace = DEAD_MATCH_TEAM_SIZE - parsed.blueUids.length;
        const redSpace = DEAD_MATCH_TEAM_SIZE - parsed.redUids.length;
        if (blueSpace >= partyUids.length || redSpace >= partyUids.length) {
          candidates.push(parsed);
        }
      });

      // Fill oldest open room first so concurrent players ALWAYS meet in the same match
      candidates.sort((a, b) => a.createdAtMs - b.createdAtMs);

      let joinedMatchId: string | null = null;
      let startedImmediately = false;

      for (const candidate of candidates) {
        const matchRef = doc(db, 'deadMatches', candidate.matchId);
        try {
          const result = await runTransaction(db, async (tx) => {
            const freshSnap = await tx.get(matchRef);
            if (!freshSnap.exists()) return null;
            const fresh = parseDeadMatch(
              freshSnap.data() as Record<string, unknown>,
              freshSnap.id,
            );
            if (!fresh || fresh.status !== 'waiting') return null;
            const txNow = Date.now();
            if (fresh.queueExpiresAtMs <= txNow - 1000) return null;

            const existingSet = new Set([...fresh.blueUids, ...fresh.redUids]);
            const toAdd = partyUids.filter((id) => !existingSet.has(id));
            if (toAdd.length === 0) {
              return { matchId: fresh.matchId, immediate: false };
            }

            const blueFits = fresh.blueUids.length + toAdd.length <= DEAD_MATCH_TEAM_SIZE;
            const redFits = fresh.redUids.length + toAdd.length <= DEAD_MATCH_TEAM_SIZE;
            if (!blueFits && !redFits) return null;

            // Assign to team with FEWER players so 2 solo players ALWAYS oppose each other (Blue vs Red)
            // while every party/squad ALWAYS stays together on the exact same team!
            let targetTeam: DeadTdmTeam;
            if (blueFits && redFits) {
              targetTeam = fresh.redUids.length < fresh.blueUids.length ? 'red' : 'blue';
            } else {
              targetTeam = blueFits ? 'blue' : 'red';
            }

            const nextBlue =
              targetTeam === 'blue' ? [...fresh.blueUids, ...toAdd] : fresh.blueUids;
            const nextRed =
              targetTeam === 'red' ? [...fresh.redUids, ...toAdd] : fresh.redUids;
            const full = nextBlue.length + nextRed.length >= DEAD_MATCH_MAX_PLAYERS;

            tx.update(matchRef, {
              blueUids: nextBlue,
              redUids: nextRed,
              status: full ? 'playing' : 'waiting',
              startedAtMs: full ? txNow : 0,
              updatedAtMs: txNow,
              updatedAt: serverTimestamp(),
            });

            return { matchId: fresh.matchId, immediate: full };
          });

          if (result) {
            joinedMatchId = result.matchId;
            startedImmediately = result.immediate;
            break;
          }
        } catch {
          // Contention on that candidate; try next candidate
        }
      }

      if (!joinedMatchId) {
        const rand = Math.random().toString(36).slice(2, 8);
        const newMatchId = sanitizeId(`dead_${Date.now()}_${rand}`, `dead_${Date.now()}`);
        const createNow = Date.now();
        await setDoc(doc(db, 'deadMatches', newMatchId), {
          matchId: newMatchId,
          hostUid: uid,
          status: 'waiting',
          maxPlayers: DEAD_MATCH_MAX_PLAYERS,
          targetKills: DEAD_MATCH_TARGET_KILLS,
          blueUids: partyUids,
          redUids: [],
          queueExpiresAtMs: createNow + DEAD_MATCH_QUEUE_MS,
          startedAtMs: 0,
          blueScore: 0,
          redScore: 0,
          winner: 'none',
          createdAtMs: createNow,
          updatedAtMs: createNow,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        joinedMatchId = newMatchId;
      }

      setQueueSecondsLeft(15);
      setActiveMatchId(joinedMatchId);

      // Sync squadmates into the exact same match!
      if (squad && squad.leaderUid === uid) {
        await updateDoc(doc(db, 'deadSquads', squad.squadId), {
          status: startedImmediately ? 'in_match' : 'queuing',
          activeMatchId: joinedMatchId,
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        toastRef.current?.('Network offline — starting local 4v4 bot match.');
        setIsOfflineSolo(true);
      } else {
        console.warn('[DeadMatchmaking] startMatchmaking failed:', err);
        toastRef.current?.('Matchmaking error — starting local 4v4 match.');
        setIsOfflineSolo(true);
      }
    } finally {
      setIsJoiningQueue(false);
    }
  }, [isJoiningQueue, canOnline, uid, squad]);

  const cancelMatchmaking = useCallback(async () => {
    setIsOfflineSolo(false);
    if (!canOnline || !uid || !activeMatchId) {
      setActiveMatchId(null);
      setActiveMatch(null);
      return;
    }

    const matchIdToLeave = activeMatchId;
    const matchRef = doc(db, 'deadMatches', matchIdToLeave);
    const uidsToRemove =
      squad && squad.leaderUid === uid ? squad.memberUids : [uid];

    try {
      let shouldDeleteEmpty = false;
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(matchRef);
        if (!snap.exists()) return;
        const parsed = parseDeadMatch(snap.data() as Record<string, unknown>, snap.id);
        if (!parsed || parsed.status !== 'waiting') return;

        const removeSet = new Set(uidsToRemove);
        const nextBlue = parsed.blueUids.filter((id) => !removeSet.has(id));
        const nextRed = parsed.redUids.filter((id) => !removeSet.has(id));
        const remaining = [...nextBlue, ...nextRed];

        if (remaining.length === 0) {
          shouldDeleteEmpty = parsed.hostUid === uid;
          return;
        }

        const nextHost = removeSet.has(parsed.hostUid) ? remaining[0] : parsed.hostUid;
        tx.update(matchRef, {
          blueUids: nextBlue,
          redUids: nextRed,
          hostUid: nextHost,
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      });

      if (shouldDeleteEmpty) {
        await deleteDoc(matchRef).catch(() => {});
      }
      await deleteDoc(doc(db, 'deadMatches', matchIdToLeave, 'players', uid)).catch(() => {});

      if (squad && squad.leaderUid === uid) {
        await updateDoc(doc(db, 'deadSquads', squad.squadId), {
          status: 'forming',
          activeMatchId: '',
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (err) {
      if (!isFirestoreOfflineError(err)) {
        console.warn('[DeadMatchmaking] cancelMatchmaking failed:', err);
      }
    } finally {
      setActiveMatchId(null);
      setActiveMatch(null);
    }
  }, [canOnline, uid, activeMatchId, squad]);

  const leaveMatch = useCallback(async () => {
    setIsOfflineSolo(false);
    const matchIdToLeave = activeMatchId;
    setActiveMatchId(null);
    setActiveMatch(null);
    setMatchPlayers([]);
    remotePlayersRef.current = [];
    sharedScoresRef.current = { blueScore: 0, redScore: 0, winner: null };

    if (!canOnline || !uid) return;
    if (matchIdToLeave) {
      void deleteDoc(doc(db, 'deadMatches', matchIdToLeave, 'players', uid)).catch(() => {});
    }
    if (squad && squad.leaderUid === uid && (squad.status !== 'forming' || squad.activeMatchId)) {
      void updateDoc(doc(db, 'deadSquads', squad.squadId), {
        status: 'forming',
        activeMatchId: '',
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [canOnline, uid, activeMatchId, squad]);

  // --- Live Gameplay Sync ---
  const publishLocalPose = useCallback(
    (pose: DeadLocalPose) => {
      if (!canOnline || !uid || !activeMatchId || isOfflineSolo) return;
      const now = Date.now();
      const shotChanged = pose.lastShotMs !== lastShotWrittenRef.current && pose.lastShotMs > 0;
      const deadChanged = pose.isDead !== lastDeadWrittenRef.current;
      const hpChanged = Math.abs(pose.hp - lastHpWrittenRef.current) >= 8;

      if (!shotChanged && !deadChanged && !hpChanged && now - lastPoseWriteMsRef.current < 65) {
        return;
      }

      lastPoseWriteMsRef.current = now;
      lastShotWrittenRef.current = pose.lastShotMs;
      lastDeadWrittenRef.current = pose.isDead;
      lastHpWrittenRef.current = pose.hp;

      const p = profileRef.current;
      const playerRef = doc(db, 'deadMatches', activeMatchId, 'players', uid);
      void setDoc(playerRef, {
        uid,
        matchId: activeMatchId,
        team: localTeam,
        displayName: sanitizeName(p.displayName),
        bodyType: p.bodyType === 'girl' ? 'girl' : 'boy',
        skinColor: p.skinColor.slice(0, 16) || '#f5d0b5',
        hairStyle: p.hairStyle.slice(0, 32) || 'spiky',
        hairColor: p.hairColor.slice(0, 16) || '#231f20',
        faceExpression: p.faceExpression.slice(0, 32) || 'confident',
        outfitId: p.outfitId.slice(0, 64) || 'classic_street',
        x: clampNum(pose.x, -199, 199),
        y: clampNum(pose.y, -19, 79),
        z: clampNum(pose.z, -199, 199),
        yaw: clampNum(pose.yaw, -99, 99),
        pitch: clampNum(pose.pitch, -3.5, 3.5),
        anim: sanitizeAnim(pose.anim),
        weapon: sanitizeWeapon(pose.weapon),
        hp: Math.round(clampNum(pose.hp, 0, 100)),
        isDead: Boolean(pose.isDead),
        kills: Math.round(clampNum(pose.kills, 0, 100)),
        deaths: Math.round(clampNum(pose.deaths, 0, 200)),
        lastShotMs: Math.max(0, Math.round(pose.lastShotMs)),
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },
    [canOnline, uid, activeMatchId, isOfflineSolo, localTeam],
  );

  const sendPlayerHit = useCallback(
    (hit: DeadOutgoingHit) => {
      if (!canOnline || !uid || !activeMatchId || isOfflineSolo) return;
      if (!hit.targetUid || hit.targetUid === uid) return;

      const now = Date.now();
      const rand = Math.random().toString(36).slice(2, 7);
      const hitId = sanitizeId(`h_${now}_${rand}`, `h_${now}`);
      const hitRef = doc(db, 'deadMatches', activeMatchId, 'hits', hitId);

      void setDoc(hitRef, {
        hitId,
        matchId: activeMatchId,
        attackerUid: uid,
        attackerName: sanitizeName(profileRef.current.displayName),
        attackerTeam: localTeam,
        targetUid: hit.targetUid,
        damage: Math.round(clampNum(hit.damage, 1, 250)),
        weaponName: hit.weaponName.trim().slice(0, 32) || 'Surge AR',
        isHeadshot: Boolean(hit.isHeadshot),
        createdAtMs: now,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    },
    [canOnline, uid, activeMatchId, isOfflineSolo, localTeam],
  );

  const reportMatchKill = useCallback(
    (kill: DeadOutgoingKill) => {
      if (!canOnline || !uid || !activeMatchId || isOfflineSolo) return;
      if (kill.killerTeam === kill.victimTeam) return;

      const now = Date.now();
      const rand = Math.random().toString(36).slice(2, 7);
      const killId = sanitizeId(`k_${now}_${rand}`, `k_${now}`);
      const matchRef = doc(db, 'deadMatches', activeMatchId);
      const killRef = doc(db, 'deadMatches', activeMatchId, 'kills', killId);

      // 1. Atomically increment shared 40-kill scoreboard on /deadMatches/{matchId}
      void runTransaction(db, async (tx) => {
        const snap = await tx.get(matchRef);
        if (!snap.exists()) return;
        const parsed = parseDeadMatch(snap.data() as Record<string, unknown>, snap.id);
        if (!parsed || parsed.status !== 'playing' || parsed.winner !== 'none') return;

        const nextBlue =
          kill.killerTeam === 'blue'
            ? Math.min(DEAD_MATCH_TARGET_KILLS, parsed.blueScore + 1)
            : parsed.blueScore;
        const nextRed =
          kill.killerTeam === 'red'
            ? Math.min(DEAD_MATCH_TARGET_KILLS, parsed.redScore + 1)
            : parsed.redScore;
        const nextWinner: 'none' | 'blue' | 'red' =
          nextBlue >= DEAD_MATCH_TARGET_KILLS
            ? 'blue'
            : nextRed >= DEAD_MATCH_TARGET_KILLS
              ? 'red'
              : 'none';

        tx.update(matchRef, {
          blueScore: nextBlue,
          redScore: nextRed,
          winner: nextWinner,
          status: nextWinner === 'none' ? 'playing' : 'finished',
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      }).catch(() => {});

      // 2. Broadcast kill feed & kill credit event to all match participants
      void setDoc(killRef, {
        killId,
        matchId: activeMatchId,
        reporterUid: uid,
        killerUid: sanitizeId(kill.killerUid, 'bot_killer'),
        killerName: sanitizeName(kill.killerName, 'Combatant'),
        killerTeam: kill.killerTeam,
        victimUid: sanitizeId(kill.victimUid, 'bot_victim'),
        victimName: sanitizeName(kill.victimName, 'Combatant'),
        victimTeam: kill.victimTeam,
        weapon: kill.weapon.trim().slice(0, 32) || 'Surge AR',
        isHeadshot: Boolean(kill.isHeadshot),
        createdAtMs: now,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    },
    [canOnline, uid, activeMatchId, isOfflineSolo],
  );

  const registerIncomingHitHandler = useCallback(
    (fn: ((hit: DeadIncomingHit) => void) | null) => {
      incomingHitHandlerRef.current = fn;
    },
    [],
  );

  const registerRemoteKillHandler = useCallback(
    (fn: ((kill: DeadMatchKillEvent) => void) | null) => {
      remoteKillHandlerRef.current = fn;
    },
    [],
  );

  // Best-effort cleanup on page unload
  useEffect(() => {
    if (!canOnline || !uid || !activeMatchId) return;
    const onUnload = () => {
      void deleteDoc(doc(db, 'deadMatches', activeMatchId, 'players', uid)).catch(() => {});
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [canOnline, uid, activeMatchId]);

  return {
    canOnline,
    phase,
    isOfflineSolo,
    isJoiningQueue,
    squad,
    isSquadLeader,
    incomingInvites,
    sentInviteUids,
    activeMatch,
    matchPlayers,
    queueSecondsLeft,
    localTeam,
    isMatchHost,
    blueRealCount,
    redRealCount,
    remotePlayersRef,
    sharedScoresRef,
    inviteFriend,
    acceptInvite,
    declineInvite,
    leaveSquad,
    kickMember,
    startMatchmaking,
    cancelMatchmaking,
    leaveMatch,
    publishLocalPose,
    sendPlayerHit,
    reportMatchKill,
    registerIncomingHitHandler,
    registerRemoteKillHandler,
  };
}
