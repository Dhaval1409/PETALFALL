import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Check,
  Copy,
  Crown,
  Mail,
  RefreshCw,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../firebase';

export interface AdminDirectoryPlayer {
  uid: string;
  displayName: string;
  email: string;
  gameId: string;
  photoURL: string;
  isAdmin: boolean;
  level?: number;
  status?: string;
  isOnline: boolean;
  firstJoinedAt: number | null;
  lastSeenAt: number | null;
  loginCount?: number;
}

interface ServerPlayerRecord {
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

interface AdminDashboardModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  gtaEnabled: boolean;
  gtaToggling: boolean;
  onToggleGtaMode: (next: boolean) => Promise<void>;
  onOpenTreasury?: () => void;
}

function formatRelativeTime(ts: number | null): string {
  if (!ts || !Number.isFinite(ts)) return 'Recorded';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function AdminDashboardModal({
  open,
  onClose,
  user,
  isAdmin,
  gtaEnabled,
  gtaToggling,
  onToggleGtaMode,
  onOpenTreasury,
}: AdminDashboardModalProps) {
  const [players, setPlayers] = useState<AdminDirectoryPlayer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchPlayers = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const token = await user.getIdToken();

      // 1. Fetch verified Gmail + Google photo directory from our protected Admin API
      const [apiRes, pubSnap] = await Promise.allSettled([
        fetch('/api/admin/players', {
          headers: { Authorization: `Bearer ${token}` },
        }).then(async (r) => {
          if (!r.ok) {
            const body = (await r.json().catch(() => ({}))) as { error?: string };
            throw new Error(body.error || `Server error (${r.status})`);
          }
          return r.json() as Promise<{
            players: ServerPlayerRecord[];
            onlineUids: string[];
          }>;
        }),
        getDocs(query(collection(db, 'publicProfiles'), where('isPublic', '==', true), limit(150))),
      ]);

      const merged = new Map<string, AdminDirectoryPlayer>();
      const onlineSet = new Set<string>();

      if (apiRes.status === 'fulfilled') {
        for (const uid of apiRes.value.onlineUids ?? []) {
          onlineSet.add(uid);
        }
        for (const rec of apiRes.value.players ?? []) {
          const recentlyActive = Date.now() - rec.lastSeenAt < 3 * 60 * 1000;
          merged.set(rec.uid, {
            uid: rec.uid,
            displayName: rec.displayName || 'Player',
            email: rec.email || '',
            gameId: rec.gameId || '',
            photoURL: rec.photoURL || '',
            isAdmin: Boolean(rec.isAdmin),
            isOnline: onlineSet.has(rec.uid) || recentlyActive,
            firstJoinedAt: rec.firstJoinedAt || null,
            lastSeenAt: rec.lastSeenAt || null,
            loginCount: rec.loginCount,
          });
        }
      } else {
        setError(apiRes.reason instanceof Error ? apiRes.reason.message : 'Failed to load player directory.');
      }

      // 2. Merge Firestore publicProfiles so historical players also show up with Name, Game ID, Photo & Level
      if (pubSnap.status === 'fulfilled') {
        for (const docSnap of pubSnap.value.docs) {
          const data = docSnap.data() as Record<string, unknown>;
          const uid = typeof data.uid === 'string' ? data.uid : docSnap.id;
          const existing = merged.get(uid);
          const pubName = typeof data.displayName === 'string' ? data.displayName : 'Player';
          const pubGameId = typeof data.gameId === 'string' ? data.gameId : '';
          const pubPhoto = typeof data.avatarPhotoUrl === 'string' ? data.avatarPhotoUrl : '';
          const pubLevel = typeof data.level === 'number' ? data.level : undefined;
          const pubStatus = typeof data.status === 'string' ? data.status : undefined;
          const pubUpdated =
            typeof data.updatedAt === 'number'
              ? data.updatedAt
              : (data.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? null;

          if (existing) {
            existing.displayName = existing.displayName || pubName;
            existing.gameId = existing.gameId || pubGameId;
            existing.photoURL = existing.photoURL || pubPhoto;
            existing.level = pubLevel;
            existing.status = pubStatus;
            if (pubStatus === 'online' || pubStatus === 'in_arena') {
              existing.isOnline = true;
            }
          } else {
            merged.set(uid, {
              uid,
              displayName: pubName,
              email: '',
              gameId: pubGameId,
              photoURL: pubPhoto,
              isAdmin: Boolean(data.isAdmin),
              level: pubLevel,
              status: pubStatus,
              isOnline: onlineSet.has(uid) || pubStatus === 'online' || pubStatus === 'in_arena',
              firstJoinedAt: pubUpdated,
              lastSeenAt: pubUpdated,
            });
          }
        }
      }

      const sorted = Array.from(merged.values()).sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0);
      });
      setPlayers(sorted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Admin Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (open && isAdmin) {
      void fetchPlayers();
    }
  }, [open, isAdmin, fetchPlayers]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.gameId.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q),
    );
  }, [players, search]);

  const onlineCount = useMemo(() => players.filter((p) => p.isOnline).length, [players]);

  const handleCopyGameId = (gameId: string) => {
    if (!gameId) return;
    navigator.clipboard?.writeText(gameId).catch(() => {});
    setCopiedId(gameId);
    window.setTimeout(() => setCopiedId((prev) => (prev === gameId ? null : prev)), 1500);
  };

  if (!open || !isAdmin) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-2.5 sm:p-5 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-[#0e1018] border border-amber-400/35 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#181426] via-[#151824] to-[#11131c] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/45 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-base sm:text-lg text-white tracking-wide">
                  ADMIN DASHBOARD
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-mono font-bold uppercase">
                  Owner Only
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Joined players directory · Profile photos, Gmail accounts, Names &amp; Game IDs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenTreasury && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTreasury();
                }}
                className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-amber-200 cursor-pointer transition"
              >
                Treasury
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchPlayers()}
              disabled={loading}
              title="Refresh Player List"
              className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Dashboard"
              className="w-9 h-9 rounded-xl bg-white/8 hover:bg-rose-600/80 border border-white/15 text-white flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Top Stats + Admin-Only GTA Bike-Steal Toggle */}
        <div className="px-4 sm:px-6 py-3 bg-[#121521] border-b border-white/10 grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Total Players Joined
              </div>
              <div className="text-xl font-mono font-black text-white mt-0.5">
                {players.length}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center">
              <Users className="w-4 h-4 text-sky-300" />
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Active / Online Now
              </div>
              <div className="text-xl font-mono font-black text-emerald-300 mt-0.5">
                {onlineCount}
              </div>
            </div>
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
              <Shield className="w-4 h-4 text-emerald-300" />
            </div>
          </div>

          <div
            className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
              gtaEnabled
                ? 'bg-pink-500/15 border-pink-400/45'
                : 'bg-white/[0.04] border-white/10'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-pink-200">
                <Bike className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                <span className="truncate">GTA Mode (Admin Only)</span>
              </div>
              <div className="text-[11px] text-slate-300 truncate mt-0.5">
                Bike stealing only · No police
              </div>
            </div>
            <button
              type="button"
              disabled={gtaToggling}
              onClick={() => void onToggleGtaMode(!gtaEnabled)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-display font-black uppercase tracking-wider cursor-pointer transition disabled:opacity-50 ${
                gtaEnabled
                  ? 'bg-pink-500 hover:bg-pink-400 text-white'
                  : 'bg-white/15 hover:bg-white/25 text-slate-200'
              }`}
            >
              {gtaToggling ? '...' : gtaEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0f121b] flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by player name, Gmail address, or Game ID..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-black/50 border border-white/15 focus:border-amber-300/60 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-500 select-text"
            />
          </div>
          <div className="text-xs font-mono text-slate-400 shrink-0">
            Showing {filtered.length}/{players.length}
          </div>
        </div>

        {/* Player Directory List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
              {error}
            </div>
          )}

          {loading && players.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Loading joined players...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-14 text-center space-y-1.5">
              <Users className="w-8 h-8 text-slate-500 mx-auto" />
              <div className="text-sm font-bold text-white">No players match your search</div>
              <p className="text-xs text-slate-400">
                Every player who signs into Sakura City appears here automatically.
              </p>
            </div>
          ) : (
            filtered.map((p) => (
              <div
                key={p.uid}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.035] hover:bg-white/[0.06] border border-white/10 transition"
              >
                {/* Avatar + Name + Gmail */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-11 h-11 rounded-full bg-gradient-to-br from-pink-500/35 to-sky-500/35 border border-white/25 overflow-hidden flex items-center justify-center shrink-0">
                    {p.photoURL ? (
                      <img
                        src={p.photoURL}
                        alt={p.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display font-black text-sm text-white">
                        {getInitials(p.displayName)}
                      </span>
                    )}
                    <span
                      title={p.isOnline ? 'Online' : 'Offline'}
                      className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#0e1018] ${
                        p.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display font-bold text-sm text-white truncate max-w-[200px] sm:max-w-[260px]">
                        {p.displayName}
                      </span>
                      {p.isAdmin && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[9px] font-mono font-black uppercase">
                          <Crown className="w-2.5 h-2.5" />
                          Admin
                        </span>
                      )}
                      {p.level !== undefined && (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300 text-[10px] font-mono">
                          LV.{p.level}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-sky-200/90 mt-0.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-mono text-[11px] sm:text-xs select-text">
                        {p.email || 'Gmail syncs on next sign-in'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Game ID + Last Seen */}
                <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pl-14 sm:pl-0">
                  <div className="text-left sm:text-right">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                      Game ID
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs sm:text-sm font-bold text-amber-200 select-text">
                        {p.gameId || '—'}
                      </span>
                      {p.gameId && (
                        <button
                          type="button"
                          onClick={() => handleCopyGameId(p.gameId)}
                          title="Copy Game ID"
                          className="w-6 h-6 rounded-md bg-white/8 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition"
                        >
                          {copiedId === p.gameId ? (
                            <Check className="w-3 h-3 text-emerald-300" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-right min-w-[72px]">
                    <div
                      className={`text-[10px] font-mono font-bold uppercase ${
                        p.isOnline ? 'text-emerald-300' : 'text-slate-400'
                      }`}
                    >
                      {p.isOnline ? 'Online' : 'Last Seen'}
                    </div>
                    <div className="text-[10px] font-mono text-slate-300">
                      {formatRelativeTime(p.lastSeenAt)}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
