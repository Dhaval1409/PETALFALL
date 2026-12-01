import { useMemo } from 'react';
import {
  Check,
  Clock,
  Crown,
  Loader2,
  LogOut,
  Play,
  Shield,
  Skull,
  Swords,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DEAD_MATCH_MAX_PLAYERS,
  DEAD_MATCH_QUEUE_MS,
  DEAD_MATCH_TEAM_SIZE,
  type DeadMatchmakingController,
  type DeadSquadInviteDoc,
} from '../hooks/useDeadMatchmaking';
import type { SocialPipelineController } from '../hooks/useSocialPipeline';

interface DeadMatchmakingModalProps {
  open: boolean;
  onClose: () => void;
  deadMp: DeadMatchmakingController;
  social: SocialPipelineController;
  localUid: string;
  localDisplayName: string;
  onOpenFriendsDrawer: () => void;
  onSignIn: () => void;
}

export function DeadMatchmakingModal({
  open,
  onClose,
  deadMp,
  social,
  localUid,
  localDisplayName,
  onOpenFriendsDrawer,
  onSignIn,
}: DeadMatchmakingModalProps) {
  const isQueuing = deadMp.phase === 'queuing' && deadMp.activeMatch !== null;

  // Build name lookup for queued team slots from player presence + squad + friends + self
  const nameByUid = useMemo(() => {
    const map = new Map<string, string>();
    if (localUid) map.set(localUid, localDisplayName);
    if (deadMp.squad) {
      deadMp.squad.memberUids.forEach((id, i) => {
        if (deadMp.squad?.memberNames[i]) map.set(id, deadMp.squad.memberNames[i]);
      });
    }
    social.friends.forEach((f) => {
      map.set(f.friendUid, f.friendName);
    });
    deadMp.matchPlayers.forEach((p) => {
      map.set(p.uid, p.displayName);
    });
    return map;
  }, [localUid, localDisplayName, deadMp.squad, deadMp.matchPlayers, social.friends]);

  if (!open) return null;

  const squadUids = deadMp.squad?.memberUids ?? (localUid ? [localUid] : []);
  const squadNames = deadMp.squad?.memberNames ?? [localDisplayName];
  const squadSet = new Set(squadUids);
  const sentSet = new Set(deadMp.sentInviteUids);

  const blueUids = deadMp.activeMatch?.blueUids ?? [];
  const redUids = deadMp.activeMatch?.redUids ?? [];
  const totalRealPlayers = blueUids.length + redUids.length;
  const botFillCount = Math.max(0, DEAD_MATCH_MAX_PLAYERS - totalRealPlayers);
  const progressPct = Math.max(
    0,
    Math.min(100, (deadMp.queueSecondsLeft / (DEAD_MATCH_QUEUE_MS / 1000)) * 100),
  );

  const handleCloseClick = () => {
    if (isQueuing) {
      void deadMp.cancelMatchmaking();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-2xl rounded-xl border border-rose-500/35 bg-[#0b1020] shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden text-slate-100">
        {/* Top Header Bar */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 bg-gradient-to-r from-rose-950/75 via-[#13182d] to-sky-950/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
              <Skull className="w-5 h-5 text-rose-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black tracking-wide uppercase text-white truncate">
                  /DEAD · Dead Hospital 4v4 TDM
                </h2>
                <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-[10px] font-bold uppercase tracking-wider text-rose-200 shrink-0">
                  40 Kills
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {isQueuing
                  ? 'Live matchmaking active — pairing real players before bot fill'
                  : '15s live matchmaking · Invite friends to fight on the same team'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseClick}
            title={isQueuing ? 'Cancel Queue & Close' : 'Close'}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-rose-500/25 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* BODY: LIVE 15-SECOND QUEUE VIEW */}
        {isQueuing ? (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Countdown Banner */}
            <div className="rounded-xl border border-rose-400/30 bg-gradient-to-br from-rose-950/45 via-slate-900/80 to-sky-950/45 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="relative w-16 h-16 rounded-full bg-slate-950/90 border-2 border-rose-400/70 flex flex-col items-center justify-center shrink-0 shadow-[0_0_24px_rgba(244,63,94,0.3)]">
                  <span className="text-2xl font-black tabular-nums leading-none text-white">
                    {deadMp.queueSecondsLeft}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-rose-300">
                    SEC
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-rose-400 animate-spin" />
                    <span className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-white">
                      {totalRealPlayers >= DEAD_MATCH_MAX_PLAYERS
                        ? '8/8 Players Found — Launching!'
                        : totalRealPlayers >= 2
                          ? `${totalRealPlayers} Real Players Matched!`
                          : 'Searching for Real Opponents...'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {botFillCount > 0
                      ? `Up to 8 real players can join now. ${botFillCount} bot${botFillCount === 1 ? '' : 's'} will fill open slots when timer hits 0s.`
                      : 'Full 4v4 real-player lobby ready — zero bots!'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0">
                <div className="text-xs font-mono font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 rounded-md">
                  {totalRealPlayers} / {DEAD_MATCH_MAX_PLAYERS} REAL
                </div>
                <span className="text-[10px] text-slate-400 mt-1">
                  Your Team:{' '}
                  <strong
                    className={
                      deadMp.localTeam === 'blue' ? 'text-sky-300' : 'text-rose-300'
                    }
                  >
                    {deadMp.localTeam === 'blue' ? 'TEAM PHANTOM' : 'TEAM CRIMSON'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Countdown Progress Bar */}
            <div className="w-full h-2 rounded-full bg-slate-800/90 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-rose-400 to-amber-300 transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Live 4v4 Team Roster Preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Team Phantom (Blue) */}
              <div className="rounded-lg border border-sky-400/35 bg-sky-950/25 p-3">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-sky-400/20">
                  <span className="text-xs font-black uppercase tracking-wider text-sky-300">
                    Team Phantom (Blue)
                  </span>
                  <span className="text-[11px] font-mono text-sky-200/80">
                    {blueUids.length}/4 Real
                  </span>
                </div>
                <div className="space-y-1.5">
                  {Array.from({ length: DEAD_MATCH_TEAM_SIZE }).map((_, idx) => {
                    const memberUid = blueUids[idx];
                    const isReal = Boolean(memberUid);
                    const isMe = memberUid === localUid;
                    const isSquadmate = Boolean(memberUid && squadSet.has(memberUid) && !isMe);
                    const label = isReal
                      ? nameByUid.get(memberUid) ?? `Player ${idx + 1}`
                      : 'Bot Fill (Auto)';
                    return (
                      <div
                        key={`blue-${idx}`}
                        className={`px-2.5 py-1.5 rounded flex items-center justify-between text-xs ${
                          isReal
                            ? isMe
                              ? 'bg-sky-500/25 border border-sky-300/60 text-white font-bold'
                              : 'bg-sky-500/12 border border-sky-400/30 text-sky-100 font-semibold'
                            : 'bg-white/[0.03] border border-dashed border-white/10 text-slate-500'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          {isMe && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-400 text-slate-950 text-[9px] font-black uppercase">
                              YOU
                            </span>
                          )}
                          {isSquadmate && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-400/40 text-emerald-200 text-[9px] font-bold uppercase">
                              SQUAD
                            </span>
                          )}
                          {!isReal && (
                            <span className="text-[9px] uppercase tracking-wider text-slate-500">
                              BOT
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Team Crimson (Red) */}
              <div className="rounded-lg border border-rose-400/35 bg-rose-950/25 p-3">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-rose-400/20">
                  <span className="text-xs font-black uppercase tracking-wider text-rose-300">
                    Team Crimson (Red)
                  </span>
                  <span className="text-[11px] font-mono text-rose-200/80">
                    {redUids.length}/4 Real
                  </span>
                </div>
                <div className="space-y-1.5">
                  {Array.from({ length: DEAD_MATCH_TEAM_SIZE }).map((_, idx) => {
                    const memberUid = redUids[idx];
                    const isReal = Boolean(memberUid);
                    const isMe = memberUid === localUid;
                    const isSquadmate = Boolean(memberUid && squadSet.has(memberUid) && !isMe);
                    const label = isReal
                      ? nameByUid.get(memberUid) ?? `Opponent ${idx + 1}`
                      : 'Bot Fill (Auto)';
                    return (
                      <div
                        key={`red-${idx}`}
                        className={`px-2.5 py-1.5 rounded flex items-center justify-between text-xs ${
                          isReal
                            ? isMe
                              ? 'bg-rose-500/25 border border-rose-300/60 text-white font-bold'
                              : 'bg-rose-500/12 border border-rose-400/30 text-rose-100 font-semibold'
                            : 'bg-white/[0.03] border border-dashed border-white/10 text-slate-500'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          {isMe && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-400 text-slate-950 text-[9px] font-black uppercase">
                              YOU
                            </span>
                          )}
                          {isSquadmate && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-400/40 text-emerald-200 text-[9px] font-bold uppercase">
                              SQUAD
                            </span>
                          )}
                          {!isReal && (
                            <span className="text-[9px] uppercase tracking-wider text-slate-500">
                              BOT
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer Cancel Button */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                <span>Players queuing right now are automatically matched as opponents!</span>
              </div>
              <button
                type="button"
                onClick={() => void deadMp.cancelMatchmaking()}
                className="px-4 py-2 rounded-lg bg-white/8 hover:bg-rose-500/25 border border-white/15 hover:border-rose-400/50 text-xs font-bold uppercase tracking-wider text-slate-200 cursor-pointer transition-colors shrink-0"
              >
                Cancel Queue
              </button>
            </div>
          </div>
        ) : (
          /* BODY: PRE-MATCH SQUAD & INVITE FRIENDS VIEW */
          <div className="p-4 sm:p-5 space-y-4">
            {/* Matchmaking Info Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  <strong className="text-white">15s Queue:</strong> Matches real players, then fills bots
                </span>
              </div>
              <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center gap-2">
                <Swords className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  <strong className="text-white">2+ Solo:</strong> Placed on opposite teams to fight PvP
                </span>
              </div>
              <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  <strong className="text-white">Invited Friends:</strong> Guaranteed on the same team
                </span>
              </div>
            </div>

            {/* Two-Column Squad + Friends Invite Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Left: Your Same-Team Squad (max 4) */}
              <div className="rounded-xl border border-sky-400/30 bg-[#0e1529] p-3.5 flex flex-col">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-sky-400" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-sky-200">
                      Your Same-Team Squad
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-sky-300">
                    {squadUids.length}/{DEAD_MATCH_TEAM_SIZE}
                  </span>
                </div>

                <div className="space-y-1.5 flex-1">
                  {Array.from({ length: DEAD_MATCH_TEAM_SIZE }).map((_, idx) => {
                    const memberUid = squadUids[idx];
                    const memberName = squadNames[idx];
                    const isFilled = Boolean(memberUid);
                    const isLeaderSlot = deadMp.squad
                      ? memberUid === deadMp.squad.leaderUid
                      : idx === 0;
                    const isMe = memberUid === localUid;

                    return (
                      <div
                        key={`squad-slot-${idx}`}
                        className={`px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs ${
                          isFilled
                            ? 'bg-sky-500/12 border border-sky-400/30 text-white'
                            : 'bg-white/[0.02] border border-dashed border-white/12 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isFilled && isLeaderSlot && (
                            <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          )}
                          <span className="truncate font-semibold">
                            {isFilled ? memberName : 'Open Squad Slot'}
                          </span>
                          {isMe && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-400/20 text-sky-200 text-[9px] font-bold uppercase shrink-0">
                              You
                            </span>
                          )}
                        </div>

                        {isFilled && !isMe && deadMp.isSquadLeader && deadMp.squad && (
                          <button
                            type="button"
                            onClick={() => void deadMp.kickMember(memberUid)}
                            title="Remove from squad"
                            className="text-slate-400 hover:text-rose-300 cursor-pointer p-0.5"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {deadMp.squad && (
                  <button
                    type="button"
                    onClick={() => void deadMp.leaveSquad()}
                    className="mt-3 w-full py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-[11px] font-bold uppercase tracking-wider text-slate-300 hover:text-rose-200 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {deadMp.isSquadLeader ? 'Disband Squad' : 'Leave Squad'}
                  </button>
                )}
              </div>

              {/* Right: Invite Friends (Same Team) */}
              <div className="rounded-xl border border-white/12 bg-[#0e1529] p-3.5 flex flex-col">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-emerald-200">
                      Invite Friends
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFriendsDrawer();
                    }}
                    className="text-[10px] font-bold uppercase tracking-wider text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    + Add by ID
                  </button>
                </div>

                {!deadMp.canOnline ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-5 px-2 space-y-2.5">
                    <p className="text-xs text-slate-400">
                      Sign in with Google to invite friends and play real PvP matchmaking!
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignIn();
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
                    >
                      Sign In
                    </button>
                  </div>
                ) : social.friends.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-5 px-2 space-y-2">
                    <Users className="w-6 h-6 text-slate-500" />
                    <p className="text-xs text-slate-400">
                      No friends added yet. Add a friend via Game ID to team up on the same side!
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenFriendsDrawer();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Open Friends List
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
                    {social.friends.map((friend) => {
                      const alreadyInSquad = squadSet.has(friend.friendUid);
                      const alreadySent = sentSet.has(friend.friendUid);
                      const squadFull = squadUids.length >= DEAD_MATCH_TEAM_SIZE;

                      return (
                        <div
                          key={friend.pairId}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-100 truncate">
                              {friend.friendName}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              ID: {friend.friendGameId}
                            </div>
                          </div>

                          {alreadyInSquad ? (
                            <span className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold uppercase shrink-0 flex items-center gap-1">
                              <Check className="w-3 h-3" /> In Team
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!deadMp.isSquadLeader || squadFull}
                              onClick={() =>
                                void deadMp.inviteFriend(friend.friendUid, friend.friendName)
                              }
                              className={`px-2.5 py-1 rounded text-[10px] font-extrabold uppercase tracking-wider shrink-0 transition-colors ${
                                !deadMp.isSquadLeader || squadFull
                                  ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                                  : alreadySent
                                    ? 'bg-amber-500/20 border border-amber-400/40 text-amber-200 hover:bg-amber-500/30 cursor-pointer'
                                    : 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                              }`}
                            >
                              {alreadySent ? 'Re-Invite' : 'Invite'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Launch CTA */}
            <div className="pt-1 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-[11px] text-slate-400">
                {deadMp.canOnline
                  ? deadMp.squad && !deadMp.isSquadLeader
                    ? `Ready in ${deadMp.squad.leaderName}'s squad — match starts automatically when leader queues.`
                    : 'Click below to enter the 15-second live matchmaking queue.'
                  : 'Playing as Guest: launches a 4v4 bot match immediately.'}
              </div>

              <button
                type="button"
                disabled={
                  deadMp.isJoiningQueue || (Boolean(deadMp.squad) && !deadMp.isSquadLeader)
                }
                onClick={() => void deadMp.startMatchmaking()}
                className={`w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg ${
                  deadMp.isJoiningQueue || (Boolean(deadMp.squad) && !deadMp.isSquadLeader)
                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-rose-600 via-red-500 to-amber-500 hover:brightness-110 text-white cursor-pointer shadow-rose-500/30'
                }`}
              >
                {deadMp.isJoiningQueue ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Finding Match...
                  </>
                ) : Boolean(deadMp.squad) && !deadMp.isSquadLeader ? (
                  <>
                    <Clock className="w-4 h-4" />
                    Waiting for Leader
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    {deadMp.canOnline
                      ? squadUids.length > 1
                        ? `Start Squad Match (${squadUids.length})`
                        : 'Start Matchmaking (15s)'
                      : 'Start 4v4 Bot Match'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface DeadSquadInviteBannerProps {
  invites: DeadSquadInviteDoc[];
  onAccept: (invite: DeadSquadInviteDoc) => void;
  onDecline: (invite: DeadSquadInviteDoc) => void;
}

export function DeadSquadInviteBanner({
  invites,
  onAccept,
  onDecline,
}: DeadSquadInviteBannerProps) {
  if (invites.length === 0) return null;
  const invite = invites[0];

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,430px)] rounded-xl border border-rose-400/55 bg-[#0d1326]/95 backdrop-blur-md shadow-[0_14px_45px_rgba(225,29,72,0.35)] p-3 text-slate-100">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
            <Skull className="w-5 h-5 text-rose-400" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-black uppercase tracking-wider text-rose-300">
              /DEAD Same-Team Squad Invite
            </div>
            <div className="text-xs text-slate-100 truncate">
              <strong className="text-white">{invite.fromName}</strong> invited you to fight on the same team!
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => onDecline(invite)}
          className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-slate-300 cursor-pointer transition-colors"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => onAccept(invite)}
          className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 text-slate-950 text-[11px] font-black uppercase tracking-wider cursor-pointer transition-all flex items-center gap-1"
        >
          <Check className="w-3.5 h-3.5" />
          Accept · Join Team
        </button>
      </div>
    </div>
  );
}
