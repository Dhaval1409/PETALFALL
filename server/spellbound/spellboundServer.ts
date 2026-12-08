import type { Express } from 'express';
import { WebSocket, type WebSocketServer } from 'ws';
import { SpellboundMatchEngine, type DuelistSide } from '../../src/lib/spellboundEngine';
import {
  MAGIC_CLASSES,
  SPELLBOUND_ARENAS,
  SPELLS,
  type MagicClassId,
  type SpellId,
  type SpellboundArenaId,
  type SpellboundClientWsMessage,
  type SpellboundServerWsMessage,
} from '../../src/types/spellbound';
import { SpellboundLeaderboardStore } from './leaderboardStore';

const VALID_CLASSES = new Set<MagicClassId>(Object.keys(MAGIC_CLASSES) as MagicClassId[]);
const VALID_ARENAS = new Set<SpellboundArenaId>(
  Object.keys(SPELLBOUND_ARENAS) as SpellboundArenaId[],
);
const VALID_SPELLS = new Set<SpellId>(Object.keys(SPELLS) as SpellId[]);

interface QueuedPlayer {
  ws: WebSocket;
  playerId: string;
  displayName: string;
  classId: MagicClassId;
  arenaId: SpellboundArenaId;
  rating: number;
  joinedAt: number;
}

interface PrivateRoom {
  code: string;
  host: QueuedPlayer;
  createdAt: number;
}

interface ActivePvpMatch {
  matchId: string;
  mode: 'pvp_online' | 'pvp_private';
  left: QueuedPlayer;
  right: QueuedPlayer;
  engine: SpellboundMatchEngine;
  resultRecorded: boolean;
  rematchVotes: Set<DuelistSide>;
}

function sendMsg(ws: WebSocket, msg: SpellboundServerWsMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function sanitizePlayer(
  ws: WebSocket,
  rawId: unknown,
  rawName: unknown,
  rawClass: unknown,
  rawArena: unknown,
  rawRating: unknown,
): QueuedPlayer {
  const playerId =
    typeof rawId === 'string' && rawId.trim()
      ? rawId.trim().slice(0, 64)
      : `anon_${Math.random().toString(36).slice(2, 10)}`;
  const displayName =
    typeof rawName === 'string' && rawName.trim() ? rawName.trim().slice(0, 28) : 'Duelist';
  const classId: MagicClassId = VALID_CLASSES.has(rawClass as MagicClassId)
    ? (rawClass as MagicClassId)
    : 'arcane_mage';
  const arenaId: SpellboundArenaId = VALID_ARENAS.has(rawArena as SpellboundArenaId)
    ? (rawArena as SpellboundArenaId)
    : 'forgotten_grasslands';
  const rating = Math.max(600, Math.min(3500, Number(rawRating) || 1100));
  return { ws, playerId, displayName, classId, arenaId, rating, joinedAt: Date.now() };
}

export function registerSpellboundRoutes(app: Express, spellboundWss: WebSocketServer): void {
  const leaderboard = new SpellboundLeaderboardStore();
  const queue: QueuedPlayer[] = [];
  const rooms = new Map<string, PrivateRoom>();
  const matches = new Map<string, ActivePvpMatch>();
  const socketToMatch = new Map<WebSocket, { matchId: string; side: DuelistSide }>();

  // =========================================================================
  // REST API: Global Leaderboard & Ranked Result Recording
  // =========================================================================
  app.get('/api/spellbound/leaderboard', (req, res) => {
    const playerId = typeof req.query.playerId === 'string' ? req.query.playerId.trim() : '';
    const top = leaderboard.getLeaderboard(30);
    const me = playerId ? leaderboard.getPlayer(playerId) : null;
    res.json({
      leaderboard: top,
      player: me,
      onlineDuelists: spellboundWss.clients.size,
      activeMatches: matches.size,
    });
  });

  app.post('/api/spellbound/result', (req, res) => {
    try {
      const body = req.body ?? {};
      const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      if (!playerId) {
        res.status(400).json({ error: 'playerId is required' });
        return;
      }
      const displayName =
        typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 28) : 'Duelist';
      const classId = VALID_CLASSES.has(body.classId) ? (body.classId as MagicClassId) : 'arcane_mage';
      const won = Boolean(body.won);
      const difficulty = typeof body.aiDifficulty === 'string' ? body.aiDifficulty : 'archmage';
      const oppRating =
        difficulty === 'grandmaster' ? 1950 : difficulty === 'archmage' ? 1420 : 1050;

      const { entry, ratingDelta } = leaderboard.recordMatch({
        playerId,
        displayName,
        classId,
        won,
        opponentRating: oppRating,
        clashesWon: Number(body.clashesWon) || 0,
        perfectCounters: Number(body.perfectCounters) || 0,
      });

      res.json({
        entry,
        ratingDelta,
        leaderboard: leaderboard.getLeaderboard(30),
      });
    } catch (err) {
      console.error('[API /api/spellbound/result] Error:', err);
      res.status(500).json({ error: 'Failed to record Spellbound match result.' });
    }
  });

  // =========================================================================
  // Matchmaking & Private Room Helpers
  // =========================================================================
  const removeFromQueueAndRooms = (ws: WebSocket): void => {
    const idx = queue.findIndex((q) => q.ws === ws);
    if (idx >= 0) queue.splice(idx, 1);

    for (const [code, room] of rooms.entries()) {
      if (room.host.ws === ws) {
        rooms.delete(code);
      }
    }
  };

  const startPvpMatch = (
    left: QueuedPlayer,
    right: QueuedPlayer,
    mode: 'pvp_online' | 'pvp_private',
  ): void => {
    const matchId = `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const arenaId = left.arenaId;
    const engine = new SpellboundMatchEngine({
      mode,
      arenaId,
      leftName: left.displayName,
      leftClass: left.classId,
      rightName: right.displayName,
      rightClass: right.classId,
    });

    const match: ActivePvpMatch = {
      matchId,
      mode,
      left,
      right,
      engine,
      resultRecorded: false,
      rematchVotes: new Set<DuelistSide>(),
    };

    matches.set(matchId, match);
    socketToMatch.set(left.ws, { matchId, side: 'left' });
    socketToMatch.set(right.ws, { matchId, side: 'right' });

    sendMsg(left.ws, {
      type: 'sb:match_found',
      matchId,
      yourSide: 'left',
      arenaId,
      opponentName: right.displayName,
      opponentClass: right.classId,
      opponentRating: right.rating,
    });
    sendMsg(right.ws, {
      type: 'sb:match_found',
      matchId,
      yourSide: 'right',
      arenaId,
      opponentName: left.displayName,
      opponentClass: left.classId,
      opponentRating: left.rating,
    });

    const snap = engine.getSnapshot();
    sendMsg(left.ws, { type: 'sb:state', snapshot: snap, yourSide: 'left' });
    sendMsg(right.ws, { type: 'sb:state', snapshot: snap, yourSide: 'right' });
  };

  const tryMatchQueue = (): void => {
    while (queue.length >= 2) {
      // Sort by rating so closest-skill players match first
      queue.sort((a, b) => a.rating - b.rating);
      const a = queue.shift()!;
      const b = queue.shift()!;
      if (a.ws.readyState !== WebSocket.OPEN) {
        queue.unshift(b);
        continue;
      }
      if (b.ws.readyState !== WebSocket.OPEN) {
        queue.unshift(a);
        continue;
      }
      startPvpMatch(a, b, 'pvp_online');
    }
  };

  const leaveMatch = (ws: WebSocket): void => {
    const info = socketToMatch.get(ws);
    if (!info) return;
    socketToMatch.delete(ws);
    const match = matches.get(info.matchId);
    if (!match) return;

    const other = info.side === 'left' ? match.right : match.left;
    socketToMatch.delete(other.ws);
    matches.delete(info.matchId);
    sendMsg(other.ws, {
      type: 'sb:opponent_left',
      message: 'Your opponent left the dueling arena.',
    });
  };

  // =========================================================================
  // WebSocket Server (/ws/spellbound)
  // =========================================================================
  spellboundWss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 4096) return;
        const msg = JSON.parse(text) as SpellboundClientWsMessage;
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'sb:queue_join') {
          removeFromQueueAndRooms(ws);
          leaveMatch(ws);
          const p = sanitizePlayer(
            ws,
            msg.playerId,
            msg.displayName,
            msg.classId,
            msg.arenaId,
            msg.rating,
          );
          queue.push(p);
          sendMsg(ws, {
            type: 'sb:queued',
            position: queue.length,
            onlineCount: spellboundWss.clients.size,
          });
          tryMatchQueue();
          return;
        }

        if (msg.type === 'sb:queue_leave') {
          removeFromQueueAndRooms(ws);
          return;
        }

        if (msg.type === 'sb:room_create') {
          removeFromQueueAndRooms(ws);
          leaveMatch(ws);
          const host = sanitizePlayer(
            ws,
            msg.playerId,
            msg.displayName,
            msg.classId,
            msg.arenaId,
            msg.rating,
          );
          let code = generateRoomCode();
          while (rooms.has(code)) code = generateRoomCode();
          rooms.set(code, { code, host, createdAt: Date.now() });
          sendMsg(ws, { type: 'sb:room_created', roomCode: code, arenaId: host.arenaId });
          return;
        }

        if (msg.type === 'sb:room_join') {
          const code = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
          const room = rooms.get(code);
          if (!room || room.host.ws.readyState !== WebSocket.OPEN) {
            rooms.delete(code);
            sendMsg(ws, { type: 'sb:error', message: `Room "${code}" not found or expired.` });
            return;
          }
          if (room.host.ws === ws) {
            sendMsg(ws, { type: 'sb:error', message: 'You are already hosting this room.' });
            return;
          }
          rooms.delete(code);
          removeFromQueueAndRooms(ws);
          leaveMatch(ws);
          const guest = sanitizePlayer(
            ws,
            msg.playerId,
            msg.displayName,
            msg.classId,
            room.host.arenaId,
            msg.rating,
          );
          startPvpMatch(room.host, guest, 'pvp_private');
          return;
        }

        if (msg.type === 'sb:leave') {
          removeFromQueueAndRooms(ws);
          leaveMatch(ws);
          return;
        }

        const activeInfo = socketToMatch.get(ws);
        if (!activeInfo) return;
        const match = matches.get(activeInfo.matchId);
        if (!match) return;

        if (msg.type === 'sb:cast') {
          if (!VALID_SPELLS.has(msg.spellId)) return;
          match.engine.castSpell(activeInfo.side, msg.spellId);
          return;
        }

        if (msg.type === 'sb:clash_boost') {
          const pwr = Math.max(0.02, Math.min(0.22, Number(msg.power) || 0.08));
          const word =
            typeof msg.spokenWord === 'string' ? msg.spokenWord.trim().slice(0, 20) : undefined;
          match.engine.boostClash(activeInfo.side, pwr, word);
          return;
        }

        if (msg.type === 'sb:move') {
          const mx = Number.isFinite(msg.moveX) ? Number(msg.moveX) : 0;
          const mz = Number.isFinite(msg.moveZ) ? Number(msg.moveZ) : 0;
          match.engine.setMoveOffset(activeInfo.side, mx, mz);
          return;
        }

        if (msg.type === 'sb:rematch') {
          match.rematchVotes.add(activeInfo.side);
          if (match.rematchVotes.has('left') && match.rematchVotes.has('right')) {
            match.rematchVotes.clear();
            match.resultRecorded = false;
            match.engine.resetForRematch();
          }
        }
      } catch {
        // Ignore malformed Spellbound frames safely
      }
    });

    ws.on('close', () => {
      removeFromQueueAndRooms(ws);
      leaveMatch(ws);
    });
  });

  // =========================================================================
  // Server-Authoritative 20Hz PvP Simulation Loop
  // =========================================================================
  let lastTickMs = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.1, Math.max(0.01, (now - lastTickMs) / 1000));
    lastTickMs = now;

    if (matches.size === 0) return;

    for (const match of matches.values()) {
      match.engine.tick(dt);
      const snap = match.engine.getSnapshot();

      if (snap.phase === 'match_over' && !match.resultRecorded && snap.winnerSide) {
        match.resultRecorded = true;
        const leftWon = snap.winnerSide === 'left';
        leaderboard.recordMatch({
          playerId: match.left.playerId,
          displayName: match.left.displayName,
          classId: match.left.classId,
          won: leftWon,
          opponentRating: match.right.rating,
          clashesWon: snap.stats.leftClashesWon,
          perfectCounters: snap.stats.leftPerfectCounters,
        });
        leaderboard.recordMatch({
          playerId: match.right.playerId,
          displayName: match.right.displayName,
          classId: match.right.classId,
          won: !leftWon,
          opponentRating: match.left.rating,
          clashesWon: 0,
          perfectCounters: 0,
        });
      }

      sendMsg(match.left.ws, { type: 'sb:state', snapshot: snap, yourSide: 'left' });
      sendMsg(match.right.ws, { type: 'sb:state', snapshot: snap, yourSide: 'right' });
    }
  }, 50);
}
