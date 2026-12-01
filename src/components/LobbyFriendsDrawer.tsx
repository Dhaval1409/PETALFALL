import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Gift,
  MessageSquare,
  Search,
  Shield,
  Skull,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { SocialPipelineController } from '../hooks/useSocialPipeline';
import { normalizeGameId, type PublicPlayerProfile } from '../types/social';

type DrawerTab = 'friends' | 'add' | 'leaderboard';

interface LobbyFriendsDrawerProps {
  social: SocialPipelineController;
  isSignedIn: boolean;
  isAdmin: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onOpenDirectChat: (targetUid: string) => void;
  onInspectProfile: (uid: string) => void;
  onOpenSendGift: (targetGameId: string) => void;
  onInviteToDeadSquad?: (friendUid: string, friendName: string) => void;
  deadSquadMemberUids?: string[];
  onSignIn: () => void;
  onToast: (msg: string) => void;
}

export function LobbyFriendsDrawer({
  social,
  isSignedIn,
  isAdmin,
  expanded,
  onToggleExpanded,
  onOpenDirectChat,
  onInspectProfile,
  onOpenSendGift,
  onInviteToDeadSquad,
  deadSquadMemberUids,
  onSignIn,
  onToast,
}: LobbyFriendsDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('friends');
  const [friendFilter, setFriendFilter] = useState('');
  const [gameIdInput, setGameIdInput] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  const activeTab: DrawerTab = !isAdmin && tab === 'leaderboard' ? 'friends' : tab;

  const filteredFriends = useMemo(() => {
    const q = friendFilter.trim().toLowerCase();
    if (!q) return social.friends;
    return social.friends.filter(
      (f) =>
        f.friendName.toLowerCase().includes(q) ||
        f.friendGameId.includes(q),
    );
  }, [friendFilter, social.friends]);

  const handleCopyMyId = () => {
    const id = social.myPublicProfile.gameId;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(id);
    }
    setCopiedId(true);
    onToast(`Copied your Game ID: ${id}`);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void social.lookupPlayerByGameId(gameIdInput);
  };

  const renderStatusDot = (status?: PublicPlayerProfile['status']) => {
    if (status === 'in_match') {
      return <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-black shrink-0" title="In Battle" />;
    }
    if (status === 'online') {
      return <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border border-black shrink-0" title="Online" />;
    }
    return <span className="w-2.5 h-2.5 rounded-full bg-slate-500 border border-black shrink-0" title="Offline" />;
  };

  // Collapsed compact right-side strip (matching Free Fire MAX lobby screenshot)
  if (!expanded) {
    const quickList = social.friends.slice(0, 5).map((f) => ({
      uid: f.friendUid,
      name: f.friendName,
      photo: f.profile?.avatarPhotoUrl || '',
      status: f.profile?.status || 'online',
      isFriend: true,
    }));

    return (
      <aside
        className="pointer-events-auto fixed top-12 lg:top-16 z-30 flex flex-col items-end gap-1 select-none"
        style={{ right: 'calc(8px + env(safe-area-inset-right, 0px))' }}
      >
        <div className="w-[54px] lg:w-[64px] rounded-xl bg-[#0a0e1a]/82 border border-white/18 backdrop-blur-sm overflow-hidden shadow-[0_6px_20px_rgba(0,0,0,0.48)]">
          {/* Top Friend / Request Quick Trigger */}
          <button
            type="button"
            onClick={() => {
              setTab(social.pendingRequestCount > 0 ? 'add' : 'friends');
              onToggleExpanded();
            }}
            className="w-full py-1.5 px-1 flex items-center justify-center gap-1 bg-white/[0.04] hover:bg-amber-500/20 border-b border-white/10 text-amber-300 transition-colors cursor-pointer relative"
            title="Open Friends & Add by Game ID"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="font-mono text-[10px] font-bold">{social.friends.length}</span>
            {social.pendingRequestCount > 0 && (
              <span className="absolute top-0.5 right-0.5 px-1 min-w-[13px] h-[13px] rounded-full bg-rose-500 text-white text-[8px] font-bold flex items-center justify-center">
                {social.pendingRequestCount}
              </span>
            )}
          </button>

          {/* Mini Player Avatars */}
          <div className="divide-y divide-white/8 max-h-[116px] lg:max-h-[210px] overflow-y-auto">
            {quickList.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  setTab('add');
                  onToggleExpanded();
                }}
                className="w-full py-2 px-1 flex flex-col items-center gap-0.5 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
                title="Add Friend via Game ID"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="text-[8px] font-mono uppercase">Add ID</span>
              </button>
            ) : (
              quickList.map((item) => (
                <div
                  key={item.uid}
                  className="p-1 flex flex-col items-center gap-0.5 hover:bg-white/[0.06] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onInspectProfile(item.uid)}
                    className="relative w-7 h-7 lg:w-8 lg:h-8 rounded-md bg-slate-800 border border-amber-400/40 overflow-hidden flex items-center justify-center cursor-pointer"
                    title={`View ${item.name}'s profile`}
                  >
                    {item.photo ? (
                      <img src={item.photo} alt={item.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <Shield className="w-3.5 h-3.5 text-amber-300" />
                    )}
                    <span className="absolute bottom-0 right-0">{renderStatusDot(item.status)}</span>
                  </button>
                  <span className="text-[8px] font-semibold text-slate-200 truncate w-full text-center leading-tight">
                    {item.name}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Bottom Expand Arrow `<` */}
          <button
            type="button"
            onClick={onToggleExpanded}
            className="w-full py-1 bg-[#121728] hover:bg-amber-500 hover:text-slate-950 text-slate-200 border-t border-white/12 flex items-center justify-center transition-colors cursor-pointer"
            title="Expand Friends Panel"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    );
  }

  // Expanded Friends Drawer
  return (
    <aside
      className="pointer-events-auto fixed top-12 lg:top-16 bottom-[126px] lg:bottom-[154px] w-[272px] sm:w-[300px] lg:w-[324px] z-30 flex select-none"
      style={{ right: 'calc(8px + env(safe-area-inset-right, 0px))' }}
    >
      {/* Side Collapse Tab `>` */}
      <button
        type="button"
        onClick={onToggleExpanded}
        aria-label="Collapse Friends Panel"
        className="self-center -mr-px h-14 w-5 rounded-l-[4px] bg-[#0b101e]/95 border border-r-0 border-amber-400/45 hover:bg-amber-500 hover:text-slate-950 text-amber-300 flex items-center justify-center cursor-pointer transition-colors"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Main Drawer Surface */}
      <div className="flex-1 flex flex-col rounded-[4px] bg-[#0b0f1c]/95 border border-white/18 backdrop-blur-md shadow-[0_14px_40px_rgba(0,0,0,0.72)] overflow-hidden">
        {/* Top Tab Row */}
        <div className={`grid ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'} bg-[#12172a] border-b border-white/12`}>
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`py-2.5 flex items-center justify-center gap-1.5 text-xs font-display font-bold tracking-wider uppercase border-b-2 transition-colors cursor-pointer ${
              activeTab === 'friends'
                ? 'bg-slate-100 text-slate-950 border-amber-400'
                : 'text-slate-300 hover:text-white border-transparent'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Friends</span>
            <span className="font-mono text-[10px] opacity-80">({social.friends.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('add')}
            className={`relative py-2.5 flex items-center justify-center gap-1.5 text-xs font-display font-bold tracking-wider uppercase border-b-2 transition-colors cursor-pointer ${
              activeTab === 'add'
                ? 'bg-slate-100 text-slate-950 border-amber-400'
                : 'text-slate-300 hover:text-white border-transparent'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add ID</span>
            {social.pendingRequestCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-[2px] bg-rose-500 text-white font-mono text-[9px] leading-none">
                {social.pendingRequestCount}
              </span>
            )}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('leaderboard')}
              className={`py-2.5 flex items-center justify-center gap-1.5 text-xs font-display font-bold tracking-wider uppercase border-b-2 transition-colors cursor-pointer ${
                activeTab === 'leaderboard'
                  ? 'bg-slate-100 text-slate-950 border-amber-400'
                  : 'text-slate-300 hover:text-white border-transparent'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Top</span>
            </button>
          )}
        </div>

        {/* Own Copyable Game ID Bar */}
        <div className="px-3 py-2 bg-[#101627] border-b border-white/10 flex items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-slate-300 truncate">
            <span className="text-slate-500 mr-1">MY ID:</span>
            <span className="text-amber-300 font-bold tracking-wider">{social.myPublicProfile.gameId}</span>
          </div>
          <button
            type="button"
            onClick={handleCopyMyId}
            className="flex items-center gap-1 px-2 py-1 rounded-[3px] bg-white/[0.07] hover:bg-amber-500 hover:text-slate-950 text-slate-200 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
          >
            {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
          </button>
        </div>

        {/* Sign-in Prompt for Guest Mode */}
        {!isSignedIn && (
          <div className="mx-2.5 mt-2.5 p-2.5 rounded-[4px] bg-amber-500/12 border border-amber-400/40 flex items-center justify-between gap-2">
            <p className="text-[11px] text-amber-100 leading-snug">
              Sign in with Google to add live friends by Game ID and chat 1-on-1.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-2.5 py-1.5 rounded-[3px] bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}

        {/* TAB 1: FRIENDS LIST */}
        {activeTab === 'friends' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="p-2.5 border-b border-white/10 flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={friendFilter}
                  onChange={(e) => setFriendFilter(e.target.value)}
                  placeholder="Filter friends by name or ID..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-[3px] bg-[#070a14] border border-white/12 focus:border-amber-400/70 outline-none text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setTab('add')}
                className="px-2.5 py-1.5 rounded-[3px] bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold uppercase tracking-wide cursor-pointer shrink-0"
              >
                + Add
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredFriends.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2.5">
                  <Users className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-xs text-slate-400">
                    {social.friends.length === 0
                      ? 'No friends added yet. Enter a player Game ID to squad up!'
                      : 'No friends match your filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('add')}
                    className="px-3 py-1.5 rounded-[3px] bg-amber-500/20 border border-amber-400/50 hover:bg-amber-500 hover:text-slate-950 text-amber-200 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Add Friend via Game ID
                  </button>
                </div>
              ) : (
                filteredFriends.map((friend) => (
                  <div
                    key={friend.pairId}
                    className="p-2 rounded-[4px] bg-gradient-to-r from-[#141a2e] via-[#121728] to-[#0e1322] border border-white/10 hover:border-amber-400/45 transition-colors flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectProfile(friend.friendUid)}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer flex-1"
                    >
                      <div className="relative w-10 h-10 rounded-[3px] bg-slate-800 border border-amber-400/40 overflow-hidden flex items-center justify-center shrink-0">
                        {friend.profile?.avatarPhotoUrl ? (
                          <img
                            src={friend.profile.avatarPhotoUrl}
                            alt={friend.friendName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Shield className="w-5 h-5 text-amber-300" />
                        )}
                        <span className="absolute bottom-0.5 right-0.5">
                          {renderStatusDot(friend.profile?.status)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {friend.friendName}
                          </span>
                          {friend.profile?.isAdmin && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          ID: {friend.friendGameId} · Lv.{friend.profile?.level ?? 10}
                        </div>
                        <div className="text-[10px] font-semibold text-emerald-400 leading-tight">
                          {friend.profile?.status === 'in_match'
                            ? 'In Hospital PVP'
                            : friend.profile?.status === 'offline'
                              ? 'Offline'
                              : 'Online · Lobby'}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {onInviteToDeadSquad && (
                        <button
                          type="button"
                          onClick={() => onInviteToDeadSquad(friend.friendUid, friend.friendName)}
                          title={
                            deadSquadMemberUids?.includes(friend.friendUid)
                              ? 'In your /DEAD Same-Team Squad'
                              : 'Invite to /DEAD Same-Team Squad'
                          }
                          className={`w-7 h-7 rounded-[3px] border flex items-center justify-center cursor-pointer transition-colors ${
                            deadSquadMemberUids?.includes(friend.friendUid)
                              ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-300'
                              : 'bg-rose-500/20 hover:bg-rose-500 hover:text-white text-rose-300 border-rose-400/40'
                          }`}
                        >
                          <Skull className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenDirectChat(friend.friendUid)}
                        title="Direct Message"
                        className="w-7 h-7 rounded-[3px] bg-sky-500/20 hover:bg-sky-400 hover:text-slate-950 text-sky-300 border border-sky-400/35 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSendGift(friend.friendGameId)}
                        title="Send Gold Gift Mail"
                        className="w-7 h-7 rounded-[3px] bg-amber-500/18 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-amber-400/35 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Gift className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void social.removeFriend(friend)}
                        title="Unfriend"
                        className="w-7 h-7 rounded-[3px] bg-white/[0.05] hover:bg-rose-500/30 hover:text-rose-200 text-slate-400 border border-white/10 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ADD FRIEND VIA GAME ID & REQUESTS */}
        {activeTab === 'add' && (
          <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
            {/* Search by Game ID Form */}
            <form onSubmit={handleSearchSubmit} className="space-y-2 p-2.5 rounded-[4px] bg-[#101627] border border-amber-400/30">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-amber-300 font-bold">
                Add Friend via Game ID
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={gameIdInput}
                  onChange={(e) => setGameIdInput(normalizeGameId(e.target.value))}
                  placeholder="Enter 9-digit Game ID..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[3px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none font-mono text-xs text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={social.searchBusy}
                  className="px-3 py-1.5 rounded-[3px] bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold uppercase tracking-wide cursor-pointer disabled:opacity-60"
                >
                  {social.searchBusy ? '...' : 'Find'}
                </button>
              </div>

              {social.searchError && (
                <p className="text-[11px] text-rose-300">{social.searchError}</p>
              )}

              {social.searchResult && (
                <div className="p-2 rounded-[4px] bg-[#0b101e] border border-sky-400/40 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectProfile(social.searchResult!.uid)}
                    className="min-w-0 text-left cursor-pointer flex-1"
                  >
                    <div className="text-xs font-bold text-slate-100 truncate">
                      {social.searchResult.displayName}
                    </div>
                    <div className="text-[10px] font-mono text-sky-300">
                      ID: {social.searchResult.gameId} · Lv.{social.searchResult.level} · {social.searchResult.rankTier}
                    </div>
                  </button>

                  {social.searchResult.uid === social.myPublicProfile.uid ? (
                    <span className="text-[10px] font-mono text-slate-400 px-2">YOU</span>
                  ) : social.friendUidSet.has(social.searchResult.uid) ? (
                    <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 px-1.5">
                      <UserCheck className="w-3.5 h-3.5" /> Friend
                    </span>
                  ) : social.outgoingToUidSet.has(social.searchResult.uid) ? (
                    <span className="text-[10px] font-mono text-amber-300 px-1.5">Pending</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void social.sendFriendRequestToProfile(social.searchResult!)}
                      className="px-2.5 py-1.5 rounded-[3px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  )}
                </div>
              )}
            </form>

            {/* Incoming Friend Requests */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                <span>Incoming Requests</span>
                <span className="text-amber-300 font-bold">{social.incomingRequests.length}</span>
              </div>
              {social.incomingRequests.length === 0 ? (
                <div className="p-3 rounded-[4px] bg-white/[0.03] border border-white/8 text-[11px] text-slate-500 text-center">
                  No pending incoming friend requests.
                </div>
              ) : (
                social.incomingRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="p-2 rounded-[4px] bg-[#141a2e] border border-amber-400/35 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectProfile(req.fromUid)}
                      className="min-w-0 text-left cursor-pointer flex-1"
                    >
                      <div className="text-xs font-bold text-slate-100 truncate">{req.fromName}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        ID: {req.fromGameId} · Lv.{req.fromLevel}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void social.acceptFriendRequest(req)}
                        title="Accept"
                        className="px-2 py-1 rounded-[3px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold flex items-center gap-0.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void social.declineFriendRequest(req)}
                        title="Decline"
                        className="p-1 rounded-[3px] bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Outgoing Sent Requests */}
            {social.outgoingRequests.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Sent Requests ({social.outgoingRequests.length})
                </div>
                {social.outgoingRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="p-2 rounded-[4px] bg-[#101524] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-200 truncate">{req.toName}</div>
                      <div className="text-[10px] font-mono text-slate-500">ID: {req.toGameId} · Pending</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void social.cancelFriendRequest(req)}
                      className="px-2 py-1 rounded-[3px] bg-white/[0.06] hover:bg-rose-500/30 text-slate-300 hover:text-rose-200 text-[10px] font-bold uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LIVE LEADERBOARD & PLAYER DISCOVERY (Admin Only) */}
        {isAdmin && activeTab === 'leaderboard' && (
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {social.leaderboard.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                {isSignedIn
                  ? 'Loading live server players...'
                  : 'Sign in with Google to view live ranked players and add them.'}
              </div>
            ) : (
              social.leaderboard.map((player, idx) => {
                const isMe = player.uid === social.myPublicProfile.uid;
                const isFriend = social.friendUidSet.has(player.uid);
                const isPending = social.outgoingToUidSet.has(player.uid);

                return (
                  <div
                    key={player.uid}
                    className={`p-2 rounded-[4px] border flex items-center justify-between gap-2 ${
                      isMe
                        ? 'bg-amber-500/15 border-amber-400/50'
                        : 'bg-[#121728] border-white/10 hover:border-amber-400/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onInspectProfile(player.uid)}
                      className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <span
                        className={`w-5 text-center font-mono text-xs font-black shrink-0 ${
                          idx === 0
                            ? 'text-amber-300'
                            : idx === 1
                              ? 'text-slate-200'
                              : idx === 2
                                ? 'text-orange-400'
                                : 'text-slate-500'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {player.displayName}
                          </span>
                          {player.isAdmin && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          ID: {player.gameId} · {player.rankTier} ({player.rankPoints})
                        </div>
                      </div>
                    </button>

                    {!isMe && (
                      <div className="flex items-center gap-1 shrink-0">
                        {isFriend ? (
                          <button
                            type="button"
                            onClick={() => onOpenDirectChat(player.uid)}
                            title="Direct Message"
                            className="w-7 h-7 rounded-[3px] bg-sky-500/20 hover:bg-sky-400 hover:text-slate-950 text-sky-300 flex items-center justify-center cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                        ) : isPending ? (
                          <span className="text-[10px] font-mono text-amber-300 px-1.5">Sent</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void social.sendFriendRequestToProfile(player)}
                            title="Add Friend"
                            className="w-7 h-7 rounded-[3px] bg-emerald-500/20 hover:bg-emerald-400 hover:text-slate-950 text-emerald-300 border border-emerald-400/35 flex items-center justify-center cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Bottom Leaderboard Footer Switcher (Admin Only) */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab(activeTab === 'leaderboard' ? 'friends' : 'leaderboard')}
            className="px-3 py-2 bg-slate-100 hover:bg-amber-300 text-slate-950 font-display text-xs font-black tracking-[0.14em] uppercase flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              {activeTab === 'leaderboard' ? 'BACK TO FRIENDS' : 'LEADERBOARD'}
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
}
