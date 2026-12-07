import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirestoreOfflineError, OperationType } from '../firebase';
import type { ArenaWeaponId } from '../types/arena';
import type { AnimationName, BodyType, FaceExpression, HairStyle } from '../types/rig';

export const MAX_AREA_PLAYERS = 15;
const MAX_DYNAMIC_ROOMS = 200; // Scales seamlessly up to 3,000+ concurrent players (15 per server)
const ROOM_SCAN_BATCH_SIZE = 4;
const STALE_PLAYER_MS = 45_000;
const HEARTBEAT_INTERVAL_MS = 12_000;
const OVERFLOW_MIGRATION_COOLDOWN_MS = 8_000;

export type RemoteAnimState = 'idle' | 'walk' | 'run' | 'jump';
export type RemoteCycleState = 'none' | 'riding' | 'parked';

export interface RemoteArenaPlayer {
  uid: string;
  roomId: string;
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
  anim: RemoteAnimState;
  emote: AnimationName | null;
  inPvpZone: boolean;
  weapon: ArenaWeaponId;
  hp: number;
  isDead: boolean;
  lastShotMs: number;
  cycleState: RemoteCycleState;
  cycleX: number;
  cycleY: number;
  cycleZ: number;
  cycleYaw: number;
  cycleSpeed: number;
  isAdmin: boolean;
  updatedAtMs: number;
}

export interface LocalArenaPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: RemoteAnimState;
  emote: AnimationName | null;
  inPvpZone: boolean;
  weapon: ArenaWeaponId;
  hp: number;
  isDead: boolean;
  lastShotMs: number;
  cycleState?: RemoteCycleState;
  cycleX?: number;
  cycleY?: number;
  cycleZ?: number;
  cycleYaw?: number;
  cycleSpeed?: number;
}

export interface IncomingPvpHit {
  hitId: string;
  attackerUid: string;
  attackerName: string;
  targetUid: string;
  damage: number;
  weaponName: string;
  isHeadshot: boolean;
  createdAtMs: number;
}

export interface OutgoingPvpHit {
  targetUid: string;
  damage: number;
  weaponName: string;
  isHeadshot: boolean;
}

interface UseAreaMultiplayerArgs {
  enabled: boolean;
  user: User | null;
  displayName: string;
  isAdmin: boolean;
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  faceExpression: FaceExpression;
  outfitId: string;
  onIncomingPvpHit?: (hit: IncomingPvpHit) => void;
}

export interface AreaMultiplayerState {
  roomId: string;
  roomLabel: string;
  /** Mutable ref updated directly from Firestore snapshots with zero React re-renders */
  remotePlayersRef: MutableRefObject<RemoteArenaPlayer[]>;
  playerCount: number;
  maxPlayers: number;
  publishLocalPose: (pose: LocalArenaPose) => void;
  sendPvpHit: (hit: OutgoingPvpHit) => void;
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

function formatRoomLabel(roomId: string): string {
  const num = roomId.replace(/[^0-9]/g, '');
  return num ? `Area ${num}` : 'Area 1';
}

function parseRoomIndex(roomId: string): number {
  const n = Number(roomId.replace(/[^0-9]/g, ''));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function sanitizeWeaponId(raw: unknown): ArenaWeaponId {
  if (raw === 'surgeBlaster' || raw === 'scissors') return raw;
  return 'surgeGun';
}

export function useAreaMultiplayer({
  enabled,
  user,
  displayName,
  isAdmin,
  bodyType,
  skinColor,
  hairStyle,
  hairColor,
  faceExpression,
  outfitId,
  onIncomingPvpHit,
}: UseAreaMultiplayerArgs): AreaMultiplayerState {
  const [roomId, setRoomId] = useState<string>('area_1');
  const [playerCount, setPlayerCount] = useState<number>(1);

  // Kept in a ref so 60–120fps WebGL loop reads remote player transforms with ZERO React re-renders
  const remotePlayersRef = useRef<RemoteArenaPlayer[]>([]);
  const playerCountRef = useRef<number>(1);

  const activeRoomRef = useRef<string | null>(null);
  const lastWriteTimeRef = useRef<number>(0);
  const lastMigrationMsRef = useRef<number>(0);
  const processedHitIdsRef = useRef<Set<string>>(new Set());
  const onIncomingHitRef = useRef(onIncomingPvpHit);
  onIncomingHitRef.current = onIncomingPvpHit;

  const lastPoseRef = useRef<LocalArenaPose>({
    x: 6,
    y: 0,
    z: 36,
    yaw: Math.PI,
    anim: 'idle',
    emote: null,
    inPvpZone: false,
    weapon: 'surgeGun',
    hp: 100,
    isDead: false,
    lastShotMs: 0,
    cycleState: 'none',
    cycleX: 0,
    cycleY: 0,
    cycleZ: 0,
    cycleYaw: 0,
    cycleSpeed: 0,
  });

  const appearanceRef = useRef({
    displayName,
    isAdmin,
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    faceExpression,
    outfitId,
  });
  appearanceRef.current = {
    displayName,
    isAdmin,
    bodyType,
    skinColor,
    hairStyle,
    hairColor,
    faceExpression,
    outfitId,
  };

  const writePresenceDoc = useCallback(
    async (targetRoomId: string, uid: string, pose: LocalArenaPose) => {
      const look = appearanceRef.current;
      const docPath = `areaRooms/${targetRoomId}/players/${uid}`;
      try {
        await setDoc(doc(db, 'areaRooms', targetRoomId, 'players', uid), {
          uid,
          roomId: targetRoomId,
          displayName: (look.displayName || 'Player').slice(0, 64),
          bodyType: look.bodyType === 'girl' ? 'girl' : 'boy',
          skinColor: (look.skinColor || '#f5decb').slice(0, 16),
          hairStyle: (look.hairStyle || 'messyAnime').slice(0, 32),
          hairColor: (look.hairColor || '#1b1615').slice(0, 16),
          faceExpression: (look.faceExpression || 'cool').slice(0, 32),
          outfitId: (look.outfitId || 'squid-game-green').slice(0, 64),
          x: Math.round(clampNum(pose.x, -1200, 1200) * 100) / 100,
          y: Math.round(clampNum(pose.y, -100, 500) * 100) / 100,
          z: Math.round(clampNum(pose.z, -1200, 1200) * 100) / 100,
          yaw: Math.round(clampNum(pose.yaw, -100, 100) * 1000) / 1000,
          anim: pose.anim,
          emote: (pose.emote || '').slice(0, 32),
          inPvpZone: Boolean(pose.inPvpZone),
          weapon: sanitizeWeaponId(pose.weapon),
          hp: Math.round(clampNum(pose.hp, 0, 100)),
          isDead: Boolean(pose.isDead),
          lastShotMs: Math.max(0, Math.round(Number.isFinite(pose.lastShotMs) ? pose.lastShotMs : 0)),
          cycleState:
            pose.cycleState === 'riding' || pose.cycleState === 'parked' ? pose.cycleState : 'none',
          cycleX: Math.round(clampNum(pose.cycleX ?? 0, -1200, 1200) * 100) / 100,
          cycleY: Math.round(clampNum(pose.cycleY ?? 0, -100, 500) * 100) / 100,
          cycleZ: Math.round(clampNum(pose.cycleZ ?? 0, -1200, 1200) * 100) / 100,
          cycleYaw: Math.round(clampNum(pose.cycleYaw ?? 0, -100, 100) * 1000) / 1000,
          cycleSpeed: Math.round(clampNum(pose.cycleSpeed ?? 0, 0, 60) * 10) / 10,
          isAdmin: Boolean(look.isAdmin),
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (isFirestoreOfflineError(err)) return;
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    },
    [],
  );

  useEffect(() => {
    if (!enabled || !user || !user.emailVerified) {
      activeRoomRef.current = null;
      remotePlayersRef.current = [];
      playerCountRef.current = 1;
      setPlayerCount(1);
      return;
    }

    const uid = user.uid;
    processedHitIdsRef.current.clear();
    let cancelled = false;
    let unsubPlayers: (() => void) | null = null;
    let unsubHits: (() => void) | null = null;
    let heartbeatTimer: number | null = null;
    let joinedRoomId: string | null = null;
    let migrating = false;

    const detachSubscriptions = () => {
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      unsubPlayers?.();
      unsubPlayers = null;
      unsubHits?.();
      unsubHits = null;
    };

    const cleanupPresence = () => {
      if (joinedRoomId) {
        const roomToLeave = joinedRoomId;
        joinedRoomId = null;
        activeRoomRef.current = null;
        void deleteDoc(doc(db, 'areaRooms', roomToLeave, 'players', uid)).catch(() => {});
      }
    };

    const onPageHide = () => {
      cleanupPresence();
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);

    /**
     * Finds the lowest-numbered area server (area_1, area_2, ..., area_200)
     * that currently has fewer than MAX_AREA_PLAYERS (15) active players.
     * Scans 4 rooms in parallel per batch and reads extra docs so stale sessions
     * never hide active players or overfill a room.
     */
    const findOpenRoom = async (startIndex: number): Promise<string> => {
      const nowMs = Date.now();
      const firstIdx = Math.max(1, startIndex);

      for (let base = firstIdx; base <= MAX_DYNAMIC_ROOMS; base += ROOM_SCAN_BATCH_SIZE) {
        const batchIds: string[] = [];
        for (let offset = 0; offset < ROOM_SCAN_BATCH_SIZE && base + offset <= MAX_DYNAMIC_ROOMS; offset++) {
          batchIds.push(`area_${base + offset}`);
        }

        const counts = await Promise.all(
          batchIds.map(async (candidate) => {
            try {
              const snap = await getDocs(
                query(
                  collection(db, 'areaRooms', candidate, 'players'),
                  where('roomId', '==', candidate),
                  limit(MAX_AREA_PLAYERS + 15),
                ),
              );
              let activeOthers = 0;
              for (const d of snap.docs) {
                if (d.id === uid) continue;
                const data = d.data();
                const ts = typeof data.updatedAtMs === 'number' ? data.updatedAtMs : 0;
                if (nowMs - ts < STALE_PLAYER_MS) {
                  activeOthers += 1;
                }
              }
              return { candidate, activeOthers };
            } catch {
              return { candidate, activeOthers: 0 };
            }
          }),
        );

        if (cancelled) return batchIds[0];
        const open = counts.find((c) => c.activeOthers < MAX_AREA_PLAYERS);
        if (open) return open.candidate;
      }

      // Extreme fallback beyond 200 full servers: overflow into a fresh room ID
      return `area_${MAX_DYNAMIC_ROOMS + 1}`;
    };

    const joinAvailableRoom = async (startRoomIndex = 1) => {
      detachSubscriptions();
      cleanupPresence();
      remotePlayersRef.current = [];

      const joinedAtMs = Date.now();
      const chosenRoom = await findOpenRoom(startRoomIndex);
      if (cancelled) return;

      joinedRoomId = chosenRoom;
      activeRoomRef.current = chosenRoom;
      setRoomId(chosenRoom);

      await writePresenceDoc(chosenRoom, uid, lastPoseRef.current);
      if (cancelled) {
        cleanupPresence();
        return;
      }

      // 1. Subscribe to live players inside this area server (read extra buffer to filter stale docs safely)
      const roomQuery = query(
        collection(db, 'areaRooms', chosenRoom, 'players'),
        where('roomId', '==', chosenRoom),
        limit(MAX_AREA_PLAYERS + 10),
      );

      unsubPlayers = onSnapshot(
        roomQuery,
        (snap) => {
          const cutoff = Date.now() - STALE_PLAYER_MS;
          const activeUids: string[] = [];
          const remotes: RemoteArenaPlayer[] = [];

          for (const d of snap.docs) {
            const data = d.data();
            const updatedAtMs = typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now();
            if (d.id === uid) {
              activeUids.push(uid);
              continue;
            }
            if (updatedAtMs < cutoff) continue;
            activeUids.push(d.id);

            const animVal = String(data.anim || 'idle');
            const anim: RemoteAnimState =
              animVal === 'walk' || animVal === 'run' || animVal === 'jump' ? animVal : 'idle';
            remotes.push({
              uid: String(data.uid || d.id),
              roomId: chosenRoom,
              displayName: String(data.displayName || 'Player'),
              bodyType: data.bodyType === 'girl' ? 'girl' : 'boy',
              skinColor: String(data.skinColor || '#f5decb'),
              hairStyle: String(data.hairStyle || 'messyAnime') as HairStyle,
              hairColor: String(data.hairColor || '#1b1615'),
              faceExpression: String(data.faceExpression || 'cool') as FaceExpression,
              outfitId: String(data.outfitId || 'squid-game-green'),
              x: Number(data.x || 0),
              y: Number(data.y || 0),
              z: Number(data.z || 0),
              yaw: Number(data.yaw || 0),
              anim,
              emote:
                typeof data.emote === 'string' && data.emote.length > 0
                  ? (data.emote as AnimationName)
                  : null,
              inPvpZone: Boolean(data.inPvpZone),
              weapon: sanitizeWeaponId(data.weapon),
              hp: typeof data.hp === 'number' ? clampNum(data.hp, 0, 100) : 100,
              isDead: Boolean(data.isDead),
              lastShotMs: typeof data.lastShotMs === 'number' ? data.lastShotMs : 0,
              cycleState:
                data.cycleState === 'riding' || data.cycleState === 'parked'
                  ? data.cycleState
                  : 'none',
              cycleX: typeof data.cycleX === 'number' ? clampNum(data.cycleX, -1200, 1200) : 0,
              cycleY: typeof data.cycleY === 'number' ? clampNum(data.cycleY, -100, 500) : 0,
              cycleZ: typeof data.cycleZ === 'number' ? clampNum(data.cycleZ, -1200, 1200) : 0,
              cycleYaw: typeof data.cycleYaw === 'number' ? clampNum(data.cycleYaw, -100, 100) : 0,
              cycleSpeed: typeof data.cycleSpeed === 'number' ? clampNum(data.cycleSpeed, 0, 60) : 0,
              isAdmin: Boolean(data.isAdmin),
              updatedAtMs,
            });
          }

          // Simultaneous-join overflow protection: if >15 active players landed in the same server,
          // deterministically migrate the overflow player(s) to the next area server automatically.
          if (activeUids.length > MAX_AREA_PLAYERS && !migrating) {
            const now = Date.now();
            if (now - lastMigrationMsRef.current > OVERFLOW_MIGRATION_COOLDOWN_MS) {
              activeUids.sort();
              const mySlot = activeUids.indexOf(uid);
              if (mySlot >= MAX_AREA_PLAYERS) {
                migrating = true;
                lastMigrationMsRef.current = now;
                const nextIdx = parseRoomIndex(chosenRoom) + 1;
                void joinAvailableRoom(nextIdx).finally(() => {
                  migrating = false;
                });
                return;
              }
            }
          }

          // Strictly cap rendered remotes at MAX_AREA_PLAYERS - 1 (14) and update ref directly (0 React re-renders!)
          remotePlayersRef.current =
            remotes.length > MAX_AREA_PLAYERS - 1
              ? remotes.slice(0, MAX_AREA_PLAYERS - 1)
              : remotes;

          const nextCount = Math.max(1, Math.min(MAX_AREA_PLAYERS, activeUids.length || 1));
          playerCountRef.current = nextCount;
          setPlayerCount((prev) => (prev === nextCount ? prev : nextCount));
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, `areaRooms/${chosenRoom}/players`);
        },
      );

      // 2. Subscribe to real-time incoming PvP hits targeting this player
      const hitsQuery = query(
        collection(db, 'areaRooms', chosenRoom, 'pvpHits'),
        where('targetUid', '==', uid),
        limit(30),
      );

      unsubHits = onSnapshot(
        hitsQuery,
        (snap) => {
          for (const change of snap.docChanges()) {
            if (change.type !== 'added') continue;
            const d = change.doc;
            if (processedHitIdsRef.current.has(d.id)) continue;
            processedHitIdsRef.current.add(d.id);
            if (processedHitIdsRef.current.size > 200) {
              const first = processedHitIdsRef.current.values().next().value;
              if (first) processedHitIdsRef.current.delete(first);
            }

            const data = d.data();
            const createdAtMs = typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now();
            // Always clean up consumed hit doc so collection stays fast
            void deleteDoc(d.ref).catch(() => {});

            if (createdAtMs < joinedAtMs - 2500) continue;
            if (String(data.attackerUid || '') === uid) continue;

            const hit: IncomingPvpHit = {
              hitId: String(data.hitId || d.id),
              attackerUid: String(data.attackerUid || ''),
              attackerName: String(data.attackerName || 'Player'),
              targetUid: uid,
              damage: Math.round(clampNum(Number(data.damage || 0), 1, 250)),
              weaponName: String(data.weaponName || 'Surge Gun').slice(0, 32),
              isHeadshot: Boolean(data.isHeadshot),
              createdAtMs,
            };
            onIncomingHitRef.current?.(hit);
          }
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, `areaRooms/${chosenRoom}/pvpHits`);
        },
      );

      heartbeatTimer = window.setInterval(() => {
        if (!activeRoomRef.current) return;
        const now = Date.now();
        if (now - lastWriteTimeRef.current >= HEARTBEAT_INTERVAL_MS - 1000) {
          lastWriteTimeRef.current = now;
          void writePresenceDoc(activeRoomRef.current, uid, lastPoseRef.current);
        }
      }, HEARTBEAT_INTERVAL_MS);
    };

    void joinAvailableRoom(1);

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      detachSubscriptions();
      cleanupPresence();
      remotePlayersRef.current = [];
    };
  }, [enabled, user, writePresenceDoc]);

  const publishLocalPose = useCallback(
    (pose: LocalArenaPose) => {
      const prev = lastPoseRef.current;
      const combatStateChanged =
        pose.emote !== prev.emote ||
        pose.weapon !== prev.weapon ||
        pose.isDead !== prev.isDead ||
        pose.inPvpZone !== prev.inPvpZone ||
        pose.lastShotMs !== prev.lastShotMs ||
        (pose.cycleState ?? 'none') !== (prev.cycleState ?? 'none') ||
        Math.abs(pose.hp - prev.hp) >= 5 ||
        (pose.hp <= 0 && prev.hp > 0);

      const moved =
        Math.hypot(pose.x - prev.x, pose.z - prev.z) > 0.14 ||
        Math.abs(pose.y - prev.y) > 0.14 ||
        Math.abs(pose.yaw - prev.yaw) > 0.09 ||
        pose.anim !== prev.anim ||
        ((pose.cycleState ?? 'none') === 'parked' &&
          Math.hypot((pose.cycleX ?? 0) - (prev.cycleX ?? 0), (pose.cycleZ ?? 0) - (prev.cycleZ ?? 0)) >
            0.25);

      lastPoseRef.current = pose;

      const targetRoom = activeRoomRef.current;
      if (!targetRoom || !user || (!moved && !combatStateChanged)) return;

      // Adaptive movement sync cadence based on room player density (combat actions always stay snappy at 45ms)
      const count = playerCountRef.current;
      const adaptiveMoveInterval = count >= 10 ? 225 : count >= 5 ? 170 : 125;

      const now = Date.now();
      const minGap = combatStateChanged ? 45 : adaptiveMoveInterval;
      if (now - lastWriteTimeRef.current < minGap) return;
      lastWriteTimeRef.current = now;

      void writePresenceDoc(targetRoom, user.uid, pose);
    },
    [user, writePresenceDoc],
  );

  const sendPvpHit = useCallback(
    (hit: OutgoingPvpHit) => {
      const targetRoom = activeRoomRef.current;
      if (!targetRoom || !user || !user.emailVerified) return;
      if (!hit.targetUid || hit.targetUid === user.uid) return;

      const hitId = `hit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`.replace(
        /[^a-zA-Z0-9_-]/g,
        '',
      );
      const docPath = `areaRooms/${targetRoom}/pvpHits/${hitId}`;
      const attackerName = (appearanceRef.current.displayName || 'Player').slice(0, 64);

      void setDoc(doc(db, 'areaRooms', targetRoom, 'pvpHits', hitId), {
        hitId,
        roomId: targetRoom,
        attackerUid: user.uid,
        attackerName,
        targetUid: hit.targetUid,
        damage: Math.round(clampNum(hit.damage, 1, 250)),
        weaponName: (hit.weaponName || 'Surge Gun').slice(0, 32),
        isHeadshot: Boolean(hit.isHeadshot),
        createdAtMs: Date.now(),
        createdAt: serverTimestamp(),
      }).catch((err) => {
        if (isFirestoreOfflineError(err)) return;
        handleFirestoreError(err, OperationType.CREATE, docPath);
      });
    },
    [user],
  );

  return {
    roomId,
    roomLabel: formatRoomLabel(roomId),
    remotePlayersRef,
    playerCount,
    maxPlayers: MAX_AREA_PLAYERS,
    publishLocalPose,
    sendPvpHit,
  };
}
