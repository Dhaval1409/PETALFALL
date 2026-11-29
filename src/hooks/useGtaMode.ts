import { useCallback, useEffect, useRef, useState } from 'react';
import { auth } from '../firebase';
import type { SakuraVehicleId } from '../types/arena';
import type {
  GtaBagItem,
  GtaClientMessage,
  GtaCrimeToast,
  GtaDamageIncomingEvent,
  GtaPlayerWantedSnapshot,
  GtaServerMessage,
  GtaSettings,
  GtaStolenVehicleEvent,
  GtaWorldSnapshot,
} from '../types/gta';

const EMPTY_SETTINGS: GtaSettings = {
  gtaMode: false,
  updatedBy: 'system',
  updatedAt: 0,
};

const EMPTY_COUNTS = {
  pedestrians: 0,
  riders: 0,
  police: 0,
  wantedPlayers: 0,
};

export interface UseGtaModeOptions {
  playerId: string | null;
  displayName: string;
  inArena: boolean;
  isAdmin: boolean;
}

export interface UseGtaModeReturn {
  settings: GtaSettings;
  gtaEnabled: boolean;
  wsConnected: boolean;
  toggling: boolean;
  toggleError: string | null;
  counts: GtaWorldSnapshot['counts'];
  myWanted: GtaPlayerWantedSnapshot | null;
  bagItems: GtaBagItem[];
  bagTotalValue: number;
  toasts: GtaCrimeToast[];
  worldSnapshotRef: React.MutableRefObject<GtaWorldSnapshot | null>;
  incomingDamageQueueRef: React.MutableRefObject<GtaDamageIncomingEvent[]>;
  stolenVehicleQueueRef: React.MutableRefObject<GtaStolenVehicleEvent[]>;
  toggleGtaMode: (nextEnabled: boolean) => Promise<{ ok: boolean; message: string }>;
  syncPosition: (
    x: number,
    y: number,
    z: number,
    yaw: number,
    isDead: boolean,
    activeVehicle: SakuraVehicleId | null,
  ) => void;
  stealVehicle: (npcId: string) => void;
  attackNpc: (npcId: string, damage: number, weaponName: string, isMelee?: boolean) => void;
  attackPolice: (policeId: string, damage: number, weaponName: string, isMelee?: boolean) => void;
  reportDeath: () => void;
  dropBagItem: (itemId: string) => void;
  clearBag: () => void;
}

export function useGtaMode({
  playerId,
  displayName,
  inArena,
  isAdmin,
}: UseGtaModeOptions): UseGtaModeReturn {
  const [settings, setSettings] = useState<GtaSettings>(EMPTY_SETTINGS);
  const [wsConnected, setWsConnected] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [myWanted, setMyWanted] = useState<GtaPlayerWantedSnapshot | null>(null);
  const [bagItems, setBagItems] = useState<GtaBagItem[]>([]);
  const [bagTotalValue, setBagTotalValue] = useState(0);
  const [toasts, setToasts] = useState<GtaCrimeToast[]>([]);

  const worldSnapshotRef = useRef<GtaWorldSnapshot | null>(null);
  const incomingDamageQueueRef = useRef<GtaDamageIncomingEvent[]>([]);
  const stolenVehicleQueueRef = useRef<GtaStolenVehicleEvent[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const lastPosSentRef = useRef(0);
  const toastSeqRef = useRef(1);
  const lastWantedSigRef = useRef('');
  const lastCountsSigRef = useRef('');

  const playerIdRef = useRef(playerId);
  playerIdRef.current = playerId;
  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;
  const inArenaRef = useRef(inArena);
  inArenaRef.current = inArena;
  const gtaEnabledRef = useRef(settings.gtaMode);
  gtaEnabledRef.current = settings.gtaMode;

  const sendMessage = useCallback((msg: GtaClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const pushToast = useCallback(
    (title: string, detail: string, tone: GtaCrimeToast['tone']) => {
      const id = toastSeqRef.current++;
      const entry: GtaCrimeToast = { id, title, detail, tone, createdAt: Date.now() };
      setToasts((prev) => [entry, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  // Initial HTTP fetch for GTA settings (Admin-only — regular players stay OFF)
  useEffect(() => {
    if (!isAdmin) {
      setSettings(EMPTY_SETTINGS);
      setCounts(EMPTY_COUNTS);
      worldSnapshotRef.current = null;
      return;
    }
    let active = true;
    void fetch('/api/gta/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { settings?: GtaSettings; counts?: GtaWorldSnapshot['counts'] } | null) => {
        if (!active || !data?.settings) return;
        setSettings(data.settings);
        if (data.counts) setCounts(data.counts);
      })
      .catch(() => {
        // Offline / preview fallback keeps GTA Mode OFF safely
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  // Persistent WebSocket connection for real-time GTA Mode toggle & 10Hz world snapshots (Admin-only)
  useEffect(() => {
    if (!isAdmin) {
      setWsConnected(false);
      return;
    }
    let disposed = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/gta`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        attempt = 0;
        setWsConnected(true);
        const pid = playerIdRef.current;
        if (pid) {
          sendMessage({
            type: 'gta:join',
            playerId: pid,
            displayName: displayNameRef.current || 'Player',
            x: 6,
            y: 0,
            z: 36,
            yaw: Math.PI,
          });
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as GtaServerMessage;
          if (!msg || typeof msg !== 'object') return;

          if (msg.type === 'gta:settings') {
            setSettings(msg.settings);
            if (!msg.settings.gtaMode) {
              worldSnapshotRef.current = null;
              incomingDamageQueueRef.current.length = 0;
              stolenVehicleQueueRef.current.length = 0;
              setMyWanted(null);
              setCounts(EMPTY_COUNTS);
              lastWantedSigRef.current = '';
            }
          } else if (msg.type === 'gta:snapshot') {
            worldSnapshotRef.current = msg.snapshot;
            const c = msg.snapshot.counts;
            const cSig = `${c.pedestrians}|${c.riders}|${c.police}|${c.wantedPlayers}`;
            if (cSig !== lastCountsSigRef.current) {
              lastCountsSigRef.current = cSig;
              setCounts(c);
            }
            const pid = playerIdRef.current;
            const wanted = pid ? msg.snapshot.wantedByPlayer[pid] ?? null : null;
            const wSig = wanted
              ? `${wanted.stars}|${wanted.crimePoints}|${wanted.evading ? 1 : 0}|${Math.round(wanted.decayProgress * 20)}`
              : 'none';
            if (wSig !== lastWantedSigRef.current) {
              lastWantedSigRef.current = wSig;
              setMyWanted(wanted);
            }
          } else if (msg.type === 'gta:bag_sync') {
            setBagItems(msg.items);
            setBagTotalValue(msg.totalValue);
          } else if (msg.type === 'gta:vehicle_stolen') {
            stolenVehicleQueueRef.current.push(msg.event);
          } else if (msg.type === 'gta:player_damage') {
            if (inArenaRef.current) {
              incomingDamageQueueRef.current.push(msg.event);
            }
          } else if (msg.type === 'gta:crime_notice') {
            if (inArenaRef.current) {
              pushToast(msg.title, msg.detail, msg.tone);
            }
          }
        } catch {
          // Ignore invalid messages
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (wsRef.current === ws) wsRef.current = null;
        if (!disposed) {
          attempt = Math.min(attempt + 1, 5);
          const delay = Math.min(8000, 1000 * attempt);
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [isAdmin, pushToast, sendMessage]);

  // Re-send gta:join whenever playerId, displayName, wsConnected, or entering Arena updates
  useEffect(() => {
    if (!playerId || !wsConnected) return;
    sendMessage({
      type: 'gta:join',
      playerId,
      displayName: displayName || 'Player',
      x: 6,
      y: 0,
      z: 36,
      yaw: Math.PI,
    });
  }, [playerId, displayName, wsConnected, inArena, settings.gtaMode, sendMessage]);

  const toggleGtaMode = useCallback(async (nextEnabled: boolean) => {
    setToggling(true);
    setToggleError(null);
    try {
      const currentUser = auth.currentUser;
      const idToken = currentUser ? await currentUser.getIdToken() : null;
      if (!idToken) {
        const msg = 'Sign in with the admin account to toggle GTA Mode.';
        setToggleError(msg);
        return { ok: false, message: msg };
      }

      const res = await fetch('/api/gta/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ gtaMode: nextEnabled }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        settings?: GtaSettings;
        counts?: GtaWorldSnapshot['counts'];
        error?: string;
      };

      if (!res.ok || !data.settings) {
        const msg = data.error || `Failed to update GTA Mode (${res.status})`;
        setToggleError(msg);
        return { ok: false, message: msg };
      }

      setSettings(data.settings);
      if (data.counts) setCounts(data.counts);
      return {
        ok: true,
        message: data.settings.gtaMode
          ? 'GTA Mode enabled globally for all Sakura City players!'
          : 'GTA Mode disabled — Sakura City returned to standard mode.',
      };
    } catch {
      const msg = 'Could not reach game server to toggle GTA Mode.';
      setToggleError(msg);
      return { ok: false, message: msg };
    } finally {
      setToggling(false);
    }
  }, []);

  const syncPosition = useCallback(
    (
      x: number,
      y: number,
      z: number,
      yaw: number,
      isDead: boolean,
      activeVehicle: SakuraVehicleId | null,
    ) => {
      if (!gtaEnabledRef.current || !playerIdRef.current) return;
      const now = performance.now();
      if (now - lastPosSentRef.current < 100) return;
      lastPosSentRef.current = now;
      sendMessage({
        type: 'gta:pos',
        x,
        y,
        z,
        yaw,
        isDead,
        activeVehicle,
      });
    },
    [sendMessage],
  );

  const stealVehicle = useCallback(
    (npcId: string) => {
      if (!gtaEnabledRef.current) return;
      sendMessage({ type: 'gta:steal_vehicle', npcId });
    },
    [sendMessage],
  );

  const attackNpc = useCallback(
    (npcId: string, damage: number, weaponName: string, isMelee = false) => {
      if (!gtaEnabledRef.current) return;
      sendMessage({ type: 'gta:attack_npc', npcId, damage, weaponName, isMelee });
    },
    [sendMessage],
  );

  const attackPolice = useCallback(
    (policeId: string, damage: number, weaponName: string, isMelee = false) => {
      if (!gtaEnabledRef.current) return;
      sendMessage({ type: 'gta:attack_police', policeId, damage, weaponName, isMelee });
    },
    [sendMessage],
  );

  const reportDeath = useCallback(() => {
    if (!gtaEnabledRef.current) return;
    sendMessage({ type: 'gta:player_died' });
  }, [sendMessage]);

  const dropBagItem = useCallback(
    (itemId: string) => {
      sendMessage({ type: 'gta:drop_bag_item', itemId });
    },
    [sendMessage],
  );

  const clearBag = useCallback(() => {
    sendMessage({ type: 'gta:clear_bag' });
  }, [sendMessage]);

  return {
    settings,
    gtaEnabled: settings.gtaMode,
    wsConnected,
    toggling,
    toggleError,
    counts,
    myWanted,
    bagItems,
    bagTotalValue,
    toasts,
    worldSnapshotRef,
    incomingDamageQueueRef,
    stolenVehicleQueueRef,
    toggleGtaMode,
    syncPosition,
    stealVehicle,
    attackNpc,
    attackPolice,
    reportDeath,
    dropBagItem,
    clearBag,
  };
}
