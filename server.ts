import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import { GtaSettingsStore } from './server/gta/settingsStore';
import { GtaSimulationEngine } from './server/gta/gtaEngine';
import { verifyFirebaseIdToken } from './server/gta/authVerify';
import { PlayerDirectoryStore } from './server/admin/playerDirectoryStore';
import { MallStore } from './server/mall/mallStore';
import { registerMallRoutes } from './server/mall/mallRoutes';
import { registerSpellboundRoutes } from './server/spellbound/spellboundServer';
import type { GtaClientMessage, GtaServerMessage } from './src/types/gta';
import type { MallClientWsMessage, MallRemotePlayer, MallServerWsMessage } from './src/types/mall';
import type { GlobalChatMessage } from './src/types/social';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const settingsStore = new GtaSettingsStore();
  const playerDirectory = new PlayerDirectoryStore();
  const mallStore = new MallStore();
  const initialSettings = settingsStore.get();

  // Map connected playerId -> active WebSocket(s)
  const socketsByPlayer = new Map<string, Set<WebSocket>>();
  const playerBySocket = new WeakMap<WebSocket, { playerId: string; displayName: string }>();

  const sendToSocket = (ws: WebSocket, msg: GtaServerMessage): void => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const sendToPlayer = (playerId: string, msg: GtaServerMessage): void => {
    const set = socketsByPlayer.get(playerId);
    if (!set) return;
    const raw = JSON.stringify(msg);
    for (const ws of set) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  };

  const engine = new GtaSimulationEngine(initialSettings.gtaMode, {
    onSendBag(playerId, items, totalValue) {
      sendToPlayer(playerId, { type: 'gta:bag_sync', items, totalValue });
    },
    onSendVehicleStolen(playerId, event) {
      sendToPlayer(playerId, { type: 'gta:vehicle_stolen', event });
    },
    onSendPlayerDamage(playerId, event) {
      sendToPlayer(playerId, { type: 'gta:player_damage', event });
    },
    onSendCrimeNotice(playerId, title, detail, tone) {
      sendToPlayer(playerId, { type: 'gta:crime_notice', title, detail, tone });
    },
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const mallWss = new WebSocketServer({ noServer: true });
  const spellboundWss = new WebSocketServer({ noServer: true });
  const chatWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/ws/gta') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/mall') {
      mallWss.handleUpgrade(request, socket, head, (ws) => {
        mallWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/spellbound') {
      spellboundWss.handleUpgrade(request, socket, head, (ws) => {
        spellboundWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/chat') {
      chatWss.handleUpgrade(request, socket, head, (ws) => {
        chatWss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  const broadcastAll = (msg: GtaServerMessage): void => {
    const raw = JSON.stringify(msg);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  };

  // =========================================================================
  // REST API: Global GTA Mode Settings & Diagnostics
  // =========================================================================
  app.get('/api/gta/settings', (_req, res) => {
    const settings = settingsStore.get();
    res.json({
      settings,
      counts: engine.getSnapshot(settings).counts,
    });
  });

  app.post('/api/gta/settings', async (req, res) => {
    try {
      const decoded = await verifyFirebaseIdToken(req.headers.authorization);
      if (!decoded || !decoded.isAdmin) {
        res.status(403).json({ error: 'Admin authorization required to toggle GTA Mode.' });
        return;
      }

      if (typeof req.body?.gtaMode !== 'boolean') {
        res.status(400).json({ error: 'Invalid payload: expected boolean gtaMode.' });
        return;
      }

      const nextSettings = settingsStore.setGtaMode(
        req.body.gtaMode,
        decoded.email || decoded.uid,
      );
      engine.setGtaMode(nextSettings.gtaMode);

      // Broadcast real-time GTA Mode change to every connected client
      broadcastAll({ type: 'gta:settings', settings: nextSettings });
      broadcastAll({
        type: 'gta:snapshot',
        snapshot: engine.getSnapshot(nextSettings),
      });

      res.json({
        settings: nextSettings,
        counts: engine.getSnapshot(nextSettings).counts,
      });
    } catch (err) {
      console.error('[API /api/gta/settings] Error:', err);
      res.status(500).json({ error: 'Failed to update GTA Mode settings.' });
    }
  });

  app.get('/api/gta/state', (_req, res) => {
    const settings = settingsStore.get();
    res.json(engine.getSnapshot(settings));
  });

  // =========================================================================
  // REST API: Player Check-in & Admin-Only Player Directory Dashboard
  // =========================================================================
  app.post('/api/players/checkin', async (req, res) => {
    try {
      const decoded = await verifyFirebaseIdToken(req.headers.authorization);
      if (!decoded) {
        res.status(401).json({ error: 'Valid Firebase authentication token required.' });
        return;
      }

      const record = playerDirectory.upsertCheckIn({
        uid: decoded.uid,
        email: decoded.email,
        isAdmin: decoded.isAdmin,
        tokenName: decoded.name,
        tokenPicture: decoded.picture,
        displayName: req.body?.displayName,
        gameId: req.body?.gameId,
        avatarPhotoUrl: req.body?.avatarPhotoUrl,
      });

      res.json({ ok: true, uid: record.uid });
    } catch (err) {
      console.error('[API /api/players/checkin] Error:', err);
      res.status(500).json({ error: 'Failed to record player check-in.' });
    }
  });

  app.get('/api/admin/players', async (req, res) => {
    try {
      const decoded = await verifyFirebaseIdToken(req.headers.authorization);
      if (!decoded) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!decoded.isAdmin) {
        res.status(403).json({ error: 'Admin authorization required.' });
        return;
      }

      const onlineUids = Array.from(socketsByPlayer.keys());
      const players = playerDirectory.listPlayers();
      res.json({
        players,
        onlineUids,
        total: players.length,
      });
    } catch (err) {
      console.error('[API /api/admin/players] Error:', err);
      res.status(500).json({ error: 'Failed to fetch player directory.' });
    }
  });

  // =========================================================================
  // REST API: Sakura Grand Mall (Indian Rupees Shopping + Cashier + Quests)
  // =========================================================================
  registerMallRoutes(app, mallStore);

  // =========================================================================
  // REST & WebSocket: SPELLBOUND — THE VOICE OF MAGIC (1v1 PvP & Leaderboard)
  // =========================================================================
  registerSpellboundRoutes(app, spellboundWss);

  // =========================================================================
  // WebSocket Server (/ws/chat): Live World Chat Relay (Signed-In + Guests)
  // =========================================================================
  const globalChatHistory: GlobalChatMessage[] = [];
  const lastChatSentBySocket = new WeakMap<WebSocket, number>();

  chatWss.on('connection', (ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'chat:history', messages: globalChatHistory }));
    }

    ws.on('message', (raw) => {
      try {
        const textRaw = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (textRaw.length > 2048) return;
        const payload = JSON.parse(textRaw) as {
          type?: string;
          message?: Partial<GlobalChatMessage>;
        };
        if (!payload || payload.type !== 'chat:send' || !payload.message) return;

        const now = Date.now();
        const prevSent = lastChatSentBySocket.get(ws) ?? 0;
        if (now - prevSent < 380) return;
        lastChatSentBySocket.set(ws, now);

        const m = payload.message;
        const cleanText =
          typeof m.text === 'string' ? m.text.replace(/\s+/g, ' ').trim().slice(0, 240) : '';
        if (!cleanText) return;

        const cleanUid =
          typeof m.senderUid === 'string' && m.senderUid.trim()
            ? m.senderUid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
            : `guest_${now}`;
        const cleanName =
          typeof m.senderName === 'string' && m.senderName.trim()
            ? m.senderName.trim().slice(0, 32)
            : 'Guest';
        const cleanGameId =
          typeof m.senderGameId === 'string' && m.senderGameId.trim()
            ? m.senderGameId.trim().slice(0, 24)
            : 'GUEST';
        const cleanId =
          typeof m.messageId === 'string' && m.messageId.trim()
            ? m.messageId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
            : `wmsg_${now}_${Math.random().toString(36).slice(2, 7)}`;

        if (globalChatHistory.some((existing) => existing.messageId === cleanId)) {
          return;
        }

        const msg: GlobalChatMessage = {
          messageId: cleanId,
          channel: 'world',
          senderUid: cleanUid,
          senderGameId: cleanGameId,
          senderName: cleanName,
          senderLevel: Math.max(1, Math.min(99, Number(m.senderLevel) || 1)),
          senderIsAdmin: Boolean(m.senderIsAdmin),
          text: cleanText,
          createdAtMs: typeof m.createdAtMs === 'number' && Number.isFinite(m.createdAtMs) ? m.createdAtMs : now,
        };

        globalChatHistory.push(msg);
        if (globalChatHistory.length > 80) {
          globalChatHistory.splice(0, globalChatHistory.length - 80);
        }

        const out = JSON.stringify({ type: 'chat:message', message: msg });
        for (const client of chatWss.clients) {
          if (client.readyState === WebSocket.OPEN) {
            client.send(out);
          }
        }
      } catch {
        // Ignore malformed chat frames
      }
    });
  });

  // =========================================================================
  // WebSocket Server (/ws/mall): Multiplayer Mall Presence (Private Sessions)
  // =========================================================================
  const mallPlayersBySocket = new Map<WebSocket, MallRemotePlayer>();

  const broadcastMallPlayers = (): void => {
    if (mallWss.clients.size === 0) return;
    const msg: MallServerWsMessage = {
      type: 'mall:players',
      players: Array.from(mallPlayersBySocket.values()),
    };
    const raw = JSON.stringify(msg);
    for (const client of mallWss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  };

  mallWss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 4096) return;
        const msg = JSON.parse(text) as MallClientWsMessage;
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'mall:join') {
          if (typeof msg.playerId !== 'string' || !msg.playerId.trim()) return;
          const floor: 0 | 1 | 2 = msg.floor === 1 || msg.floor === 2 ? msg.floor : 0;
          mallPlayersBySocket.set(ws, {
            playerId: msg.playerId.trim().slice(0, 64),
            displayName:
              typeof msg.displayName === 'string' && msg.displayName.trim()
                ? msg.displayName.trim().slice(0, 28)
                : 'Shopper',
            floor,
            x: Number.isFinite(msg.x) ? Math.max(-70, Math.min(70, msg.x)) : 0,
            y: Number.isFinite(msg.y) ? Math.max(0, Math.min(32, msg.y)) : 0,
            z: Number.isFinite(msg.z) ? Math.max(-60, Math.min(85, msg.z)) : 44,
            yaw: Number.isFinite(msg.yaw) ? msg.yaw : Math.PI,
            outfitId: typeof msg.outfitId === 'string' ? msg.outfitId.slice(0, 48) : 'sakura_classic',
            bodyType: msg.bodyType === 'boy' ? 'boy' : 'girl',
            activity: 'browsing',
          });
          broadcastMallPlayers();
        } else if (msg.type === 'mall:pos') {
          const cur = mallPlayersBySocket.get(ws);
          if (!cur) return;
          cur.floor = msg.floor === 1 || msg.floor === 2 ? msg.floor : 0;
          cur.x = Number.isFinite(msg.x) ? Math.max(-70, Math.min(70, msg.x)) : cur.x;
          cur.y = Number.isFinite(msg.y) ? Math.max(0, Math.min(32, msg.y)) : cur.y;
          cur.z = Number.isFinite(msg.z) ? Math.max(-60, Math.min(85, msg.z)) : cur.z;
          cur.yaw = Number.isFinite(msg.yaw) ? msg.yaw : cur.yaw;
          cur.activity =
            msg.activity === 'shopping' || msg.activity === 'cashier' || msg.activity === 'learning'
              ? msg.activity
              : 'browsing';
        }
      } catch {
        // Ignore malformed mall presence frames
      }
    });

    ws.on('close', () => {
      if (mallPlayersBySocket.delete(ws)) {
        broadcastMallPlayers();
      }
    });
  });

  setInterval(() => {
    if (mallPlayersBySocket.size > 0) {
      broadcastMallPlayers();
    }
  }, 140);

  // =========================================================================
  // WebSocket Server (/ws/gta): Real-time Multiplayer Sync
  // =========================================================================
  wss.on('connection', (ws) => {
    const settings = settingsStore.get();
    sendToSocket(ws, { type: 'gta:settings', settings });
    sendToSocket(ws, { type: 'gta:snapshot', snapshot: engine.getSnapshot(settings) });

    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 8192) return;
        const msg = JSON.parse(text) as GtaClientMessage;
        if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

        if (msg.type === 'gta:join') {
          if (typeof msg.playerId !== 'string' || !msg.playerId.trim()) return;
          const pid = msg.playerId.trim().slice(0, 64);
          const cleanName = typeof msg.displayName === 'string' && msg.displayName.trim()
            ? msg.displayName.trim().slice(0, 32)
            : 'Player';
          const prev = playerBySocket.get(ws);
          if (prev && prev.playerId !== pid) {
            socketsByPlayer.get(prev.playerId)?.delete(ws);
          }
          playerBySocket.set(ws, { playerId: pid, displayName: cleanName });
          let set = socketsByPlayer.get(pid);
          if (!set) {
            set = new Set<WebSocket>();
            socketsByPlayer.set(pid, set);
          }
          set.add(ws);
          engine.upsertPlayer(
            pid,
            cleanName,
            Number(msg.x) || 6,
            Number(msg.y) || 0,
            Number(msg.z) || 36,
            Number(msg.yaw) || 0,
          );
          return;
        }

        const sockInfo = playerBySocket.get(ws);
        if (!sockInfo) return;
        const pid = sockInfo.playerId;

        switch (msg.type) {
          case 'gta:pos':
            engine.updatePlayerPosition(
              pid,
              Number(msg.x) || 0,
              Number(msg.y) || 0,
              Number(msg.z) || 0,
              Number(msg.yaw) || 0,
              Boolean(msg.isDead),
              msg.activeVehicle ?? null,
              sockInfo.displayName,
            );
            break;
          case 'gta:steal_vehicle':
            if (typeof msg.npcId === 'string') {
              engine.handleStealVehicle(pid, msg.npcId.slice(0, 32));
            }
            break;
          case 'gta:attack_npc':
            if (typeof msg.npcId === 'string') {
              engine.handleAttackNpc(
                pid,
                msg.npcId.slice(0, 32),
                Number(msg.damage) || 20,
                typeof msg.weaponName === 'string' ? msg.weaponName : 'Weapon',
                Boolean(msg.isMelee),
              );
            }
            break;
          case 'gta:attack_police':
            if (typeof msg.policeId === 'string') {
              engine.handleAttackPolice(
                pid,
                msg.policeId.slice(0, 32),
                Number(msg.damage) || 20,
                typeof msg.weaponName === 'string' ? msg.weaponName : 'Weapon',
                Boolean(msg.isMelee),
              );
            }
            break;
          case 'gta:player_died':
            engine.handlePlayerDeath(pid);
            break;
          case 'gta:drop_bag_item':
            if (typeof msg.itemId === 'string') {
              engine.handleDropBagItem(pid, msg.itemId.slice(0, 64));
            }
            break;
          case 'gta:clear_bag':
            engine.handleClearBag(pid);
            break;
          default:
            break;
        }
      } catch {
        // Ignore malformed client frames safely
      }
    });

    ws.on('close', () => {
      const sockInfo = playerBySocket.get(ws);
      if (sockInfo) {
        const set = socketsByPlayer.get(sockInfo.playerId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            socketsByPlayer.delete(sockInfo.playerId);
            engine.removePlayer(sockInfo.playerId);
          }
        }
      }
    });
  });

  // =========================================================================
  // Server-Authoritative Simulation Loop (10Hz tick + broadcast when GTA ON)
  // =========================================================================
  const TICK_MS = 100;
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;

    if (!engine.isGtaMode()) return;
    engine.tick(dt);

    if (wss.clients.size > 0) {
      const settings = settingsStore.get();
      broadcastAll({
        type: 'gta:snapshot',
        snapshot: engine.getSnapshot(settings),
      });
    }
  }, TICK_MS);

  // =========================================================================
  // Vite Dev Middleware (dev) or Static Dist Serving (prod)
  // =========================================================================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const spaRoutes = new Set([
      '/',
      '/play',
      '/play/',
      '/mall',
      '/mall/',
      '/dead',
      '/dead/',
      '/vikiki',
      '/vikiki/',
      '/spellbound',
      '/spellbound/',
    ]);
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      const normalizedPath = (req.path || '/').toLowerCase();
      if (spaRoutes.has(normalizedPath)) {
        const indexFile = path.join(distDir, 'index.html');
        if (fs.existsSync(indexFile)) {
          res.sendFile(indexFile);
          return;
        }
      }
      const notFoundFile = path.join(distDir, '404.html');
      if (fs.existsSync(notFoundFile)) {
        res.status(404).sendFile(notFoundFile);
      } else {
        res.status(404).send('404 Not Found');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[Sakura City Server] Listening on http://0.0.0.0:${PORT} (GTA Mode: ${
        settingsStore.get().gtaMode ? 'ON' : 'OFF'
      })`,
    );
  });
}

void startServer();
