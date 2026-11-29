import fs from 'fs';
import path from 'path';

export interface PlayerDirectoryRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  gameId: string;
  isAdmin: boolean;
  firstJoinedAt: number;
  lastSeenAt: number;
  loginCount: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DIRECTORY_FILE = path.join(DATA_DIR, 'player-directory.json');

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeGameId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
}

function sanitizePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 600) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Persistent server-side player directory for the Admin Dashboard.
 * Stores verified Firebase Auth Gmail, Google Profile Picture, Display Name, and Game ID.
 */
export class PlayerDirectoryStore {
  private records = new Map<string, PlayerDirectoryRecord>();

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(DIRECTORY_FILE)) return;
      const raw = fs.readFileSync(DIRECTORY_FILE, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      for (const entry of parsed) {
        if (!entry || typeof entry !== 'object') continue;
        const rec = entry as Partial<PlayerDirectoryRecord>;
        if (typeof rec.uid !== 'string' || !rec.uid.trim()) continue;
        this.records.set(rec.uid, {
          uid: rec.uid.slice(0, 128),
          email: sanitizeText(rec.email, 160),
          displayName: sanitizeText(rec.displayName, 48, 'Player'),
          photoURL: sanitizePhotoUrl(rec.photoURL),
          gameId: sanitizeGameId(rec.gameId),
          isAdmin: Boolean(rec.isAdmin),
          firstJoinedAt: Number(rec.firstJoinedAt) || Date.now(),
          lastSeenAt: Number(rec.lastSeenAt) || Date.now(),
          loginCount: Math.max(1, Number(rec.loginCount) || 1),
        });
      }
    } catch {
      // Start clean if file is unreadable
    }
  }

  private persistToDisk(): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const list = this.listPlayers();
      const tmpFile = `${DIRECTORY_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(list, null, 2), 'utf8');
      fs.renameSync(tmpFile, DIRECTORY_FILE);
    } catch {
      // Ignore write failures in read-only sandboxes
    }
  }

  public upsertCheckIn(input: {
    uid: string;
    email: string | null;
    isAdmin: boolean;
    tokenName: string | null;
    tokenPicture: string | null;
    displayName?: unknown;
    gameId?: unknown;
    avatarPhotoUrl?: unknown;
  }): PlayerDirectoryRecord {
    const now = Date.now();
    const uid = sanitizeText(input.uid, 128);
    const existing = this.records.get(uid);

    const safeName =
      sanitizeText(input.displayName, 48) ||
      sanitizeText(input.tokenName, 48) ||
      existing?.displayName ||
      'Player';
    const safeGameId = sanitizeGameId(input.gameId) || existing?.gameId || '';
    const safePhoto =
      sanitizePhotoUrl(input.avatarPhotoUrl) ||
      sanitizePhotoUrl(input.tokenPicture) ||
      existing?.photoURL ||
      '';
    const safeEmail = sanitizeText(input.email, 160) || existing?.email || '';

    const isNewSession = !existing || now - existing.lastSeenAt > 15 * 60 * 1000;
    const record: PlayerDirectoryRecord = {
      uid,
      email: safeEmail,
      displayName: safeName,
      photoURL: safePhoto,
      gameId: safeGameId,
      isAdmin: Boolean(input.isAdmin),
      firstJoinedAt: existing?.firstJoinedAt ?? now,
      lastSeenAt: now,
      loginCount: existing ? existing.loginCount + (isNewSession ? 1 : 0) : 1,
    };

    this.records.set(uid, record);
    this.persistToDisk();
    return record;
  }

  public listPlayers(): PlayerDirectoryRecord[] {
    return Array.from(this.records.values()).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  }
}
