import { useCallback, useEffect, useRef, useState } from 'react';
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
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { BodyType, FaceExpression, HairStyle } from '../types/rig';

export const MAX_AREA_PLAYERS = 15;
const STALE_PLAYER_MS = 45_000;
const HEARTBEAT_INTERVAL_MS = 12_000;
const MIN_SYNC_INTERVAL_MS = 160;
const AREA_ROOM_IDS = [
  'area_1',
  'area_2',
  'area_3',
  'area_4',
  'area_5',
  'area_6',
  'area_7',
  'area_8',
];

export type RemoteAnimState = 'idle' | 'walk' | 'run' | 'jump';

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
  inPvpZone: boolean;
  isAdmin: boolean;
  updatedAtMs: number;
}

export interface LocalArenaPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: RemoteAnimState;
  inPvpZone: boolean;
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
}

export interface AreaMultiplayerState {
  roomId: string;
  roomLabel: string;
  remotePlayers: RemoteArenaPlayer[];
  playerCount: number;
  maxPlayers: number;
  publishLocalPose: (pose: LocalArenaPose) => void;
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

function formatRoomLabel(roomId: string): string {
  const num = roomId.replace(/[^0-9]/g, '');
  return num ? `Area ${num}` : 'Area 1';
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
}: UseAreaMultiplayerArgs): AreaMultiplayerState {
  const [roomId, setRoomId] = useState<string>('area_1');
  const [remotePlayers, setRemotePlayers] = useState<RemoteArenaPlayer[]>([]);
  const [playerCount, setPlayerCount] = useState<number>(1);

  const activeRoomRef = useRef<string | null>(null);
  const lastWriteTimeRef = useRef<number>(0);
  const lastPoseRef = useRef<LocalArenaPose>({
    x: 6,
    y: 0,
    z: 36,
    yaw: Math.PI,
    anim: 'idle',
    inPvpZone: false,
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
          inPvpZone: Boolean(pose.inPvpZone),
          isAdmin: Boolean(look.isAdmin),
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    },
    [],
  );

  useEffect(() => {
    if (!enabled || !user || !user.emailVerified) {
      activeRoomRef.current = null;
      setRemotePlayers([]);
      setPlayerCount(1);
      return;
    }

    const uid = user.uid;
    let cancelled = false;
    let unsubPlayers: (() => void) | null = null;
    let heartbeatTimer: number | null = null;
    let joinedRoomId: string | null = null;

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

    const joinAvailableRoom = async () => {
      let chosenRoom = AREA_ROOM_IDS[0];
      const nowMs = Date.now();

      for (const candidate of AREA_ROOM_IDS) {
        try {
          const snap = await getDocs(
            query(
              collection(db, 'areaRooms', candidate, 'players'),
              where('roomId', '==', candidate),
              limit(MAX_AREA_PLAYERS),
            ),
          );
          if (cancelled) return;
          const activeOthers = snap.docs.filter((d) => {
            if (d.id === uid) return false;
            const data = d.data();
            const ts = typeof data.updatedAtMs === 'number' ? data.updatedAtMs : 0;
            return nowMs - ts < STALE_PLAYER_MS;
          });
          if (activeOthers.length < MAX_AREA_PLAYERS) {
            chosenRoom = candidate;
            break;
          }
        } catch {
          chosenRoom = candidate;
          break;
        }
      }

      if (cancelled) return;
      joinedRoomId = chosenRoom;
      activeRoomRef.current = chosenRoom;
      setRoomId(chosenRoom);

      await writePresenceDoc(chosenRoom, uid, lastPoseRef.current);
      if (cancelled) {
        cleanupPresence();
        return;
      }

      const roomQuery = query(
        collection(db, 'areaRooms', chosenRoom, 'players'),
        where('roomId', '==', chosenRoom),
        limit(MAX_AREA_PLAYERS),
      );

      unsubPlayers = onSnapshot(
        roomQuery,
        (snap) => {
          const cutoff = Date.now() - STALE_PLAYER_MS;
          const remotes: RemoteArenaPlayer[] = [];
          let activeTotal = 0;

          for (const d of snap.docs) {
            const data = d.data();
            const updatedAtMs = typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now();
            if (d.id === uid) {
              activeTotal += 1;
              continue;
            }
            if (updatedAtMs < cutoff) continue;
            activeTotal += 1;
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
              inPvpZone: Boolean(data.inPvpZone),
              isAdmin: Boolean(data.isAdmin),
              updatedAtMs,
            });
          }

          setRemotePlayers(remotes);
          setPlayerCount(Math.max(1, Math.min(MAX_AREA_PLAYERS, activeTotal || 1)));
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, `areaRooms/${chosenRoom}/players`);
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

    void joinAvailableRoom();

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
      unsubPlayers?.();
      cleanupPresence();
    };
  }, [enabled, user, writePresenceDoc]);

  const publishLocalPose = useCallback(
    (pose: LocalArenaPose) => {
      const prev = lastPoseRef.current;
      const moved =
        Math.hypot(pose.x - prev.x, pose.z - prev.z) > 0.12 ||
        Math.abs(pose.y - prev.y) > 0.12 ||
        Math.abs(pose.yaw - prev.yaw) > 0.08 ||
        pose.anim !== prev.anim ||
        pose.inPvpZone !== prev.inPvpZone;

      lastPoseRef.current = pose;

      const targetRoom = activeRoomRef.current;
      if (!targetRoom || !user || !moved) return;

      const now = Date.now();
      if (now - lastWriteTimeRef.current < MIN_SYNC_INTERVAL_MS) return;
      lastWriteTimeRef.current = now;

      void writePresenceDoc(targetRoom, user.uid, pose);
    },
    [user, writePresenceDoc],
  );

  return {
    roomId,
    roomLabel: formatRoomLabel(roomId),
    remotePlayers,
    playerCount,
    maxPlayers: MAX_AREA_PLAYERS,
    publishLocalPose,
  };
}
