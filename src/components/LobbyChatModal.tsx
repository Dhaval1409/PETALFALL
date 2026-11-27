import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Gift,
  Globe,
  MessageSquare,
  Send,
  Shield,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import type { SocialPipelineController } from '../hooks/useSocialPipeline';
import { formatRelativeTime } from '../types/social';

export type ChatModalTab = 'world' | 'direct';

interface LobbyChatModalProps {
  open: boolean;
  initialTab: ChatModalTab;
  initialTargetUid: string | null;
  social: SocialPipelineController;
  isSignedIn: boolean;
  onClose: () => void;
  onInspectProfile: (uid: string) => void;
  onOpenSendGift: (targetGameId: string) => void;
  onSignIn: () => void;
}

const WORLD_QUICK_PHRASES = [
  'Drop Sakura Hospital PVP!',
  'Add my Game ID to squad up!',
  'GG! Good match everyone!',
  'Who wants 1v1 Sniper at Hospital?',
];

export function LobbyChatModal({
  open,
  initialTab,
  initialTargetUid,
  social,
  isSignedIn,
  onClose,
  onInspectProfile,
  onOpenSendGift,
  onSignIn,
}: LobbyChatModalProps) {
  const [tab, setTab] = useState<ChatModalTab>(initialTab);
  const [selectedTargetUid, setSelectedTargetUid] = useState<string | null>(initialTargetUid);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (initialTargetUid) {
      setSelectedTargetUid(initialTargetUid);
      social.openDirectChatWithPlayer(initialTargetUid);
    }
  }, [open, initialTab, initialTargetUid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll to newest message
  useEffect(() => {
    if (!open) return;
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, tab, social.globalMessages.length, social.activeDirectMessages.length]);

  // Combine friends + any existing DM thread partners into a clean DM contacts list
  const dmContacts = useMemo(() => {
    const myUid = social.myPublicProfile.uid;
    const map = new Map<
      string,
      {
        uid: string;
        name: string;
        gameId: string;
        status: string;
        lastMessage: string;
        updatedAtMs: number;
      }
    >();

    for (const f of social.friends) {
      map.set(f.friendUid, {
        uid: f.friendUid,
        name: f.friendName,
        gameId: f.friendGameId,
        status: f.profile?.status || 'online',
        lastMessage: '',
        updatedAtMs: f.createdAtMs,
      });
    }

    for (const t of social.directChats) {
      const otherUid = t.userA === myUid ? t.userB : t.userA;
      const otherName = t.userA === myUid ? t.userBName : t.userAName;
      const cached = social.profileCache[otherUid];
      const existing = map.get(otherUid);
      map.set(otherUid, {
        uid: otherUid,
        name: cached?.displayName || existing?.name || otherName,
        gameId: cached?.gameId || existing?.gameId || '',
        status: cached?.status || existing?.status || 'online',
        lastMessage: t.lastMessage,
        updatedAtMs: t.updatedAtMs,
      });
    }

    if (selectedTargetUid && !map.has(selectedTargetUid) && selectedTargetUid !== myUid) {
      const cached = social.profileCache[selectedTargetUid];
      map.set(selectedTargetUid, {
        uid: selectedTargetUid,
        name: cached?.displayName || 'Player',
        gameId: cached?.gameId || '',
        status: cached?.status || 'online',
        lastMessage: '',
        updatedAtMs: Date.now(),
      });
    }

    return Array.from(map.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [selectedTargetUid, social.directChats, social.friends, social.myPublicProfile.uid, social.profileCache]);

  const activeContact = useMemo(() => {
    if (!selectedTargetUid) return dmContacts[0] ?? null;
    return dmContacts.find((c) => c.uid === selectedTargetUid) ?? null;
  }, [dmContacts, selectedTargetUid]);

  // Keep activeDirectChatId synced with activeContact when on Direct tab
  useEffect(() => {
    if (!open || tab !== 'direct') return;
    if (activeContact) {
      social.openDirectChatWithPlayer(activeContact.uid);
    }
  }, [open, tab, activeContact?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      if (tab === 'world') {
        const ok = await social.sendGlobalMessage(draft);
        if (ok) setDraft('');
      } else if (activeContact) {
        const ok = await social.sendDirectMessage(activeContact.uid, activeContact.name, draft);
        if (ok) setDraft('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-4xl h-[82vh] max-h-[640px] rounded-[4px] bg-[#0a0e1a] border border-amber-400/45 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#13192c] via-[#101526] to-[#0d111f] border-b border-white/12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold tracking-wider uppercase text-slate-100 leading-tight">
                Battle Comms Center
              </h2>
              <p className="text-[11px] font-mono text-slate-400">
                My Game ID: <span className="text-amber-300 font-bold">{social.myPublicProfile.gameId}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-[4px] bg-[#070a14] border border-white/12 p-0.5">
              <button
                type="button"
                onClick={() => setTab('world')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-display font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                  tab === 'world'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>World Chat</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('direct')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-display font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                  tab === 'direct'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Private DM ({dmContacts.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Chat"
              className="w-8 h-8 rounded-[4px] bg-white/[0.06] hover:bg-rose-500/30 text-slate-200 hover:text-white border border-white/12 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex-1 flex min-h-0">
          {/* Left Contact Sidebar (only for Private DM tab) */}
          {tab === 'direct' && (
            <div className="w-56 sm:w-64 border-r border-white/12 bg-[#0d1221] flex flex-col shrink-0">
              <div className="px-3 py-2 border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Friends & Conversations
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-white/8">
                {dmContacts.length === 0 ? (
                  <div className="p-4 text-center space-y-2">
                    <p className="text-xs text-slate-400">
                      No private chats yet. Add a friend via Game ID or click any player in World Chat to message them directly.
                    </p>
                  </div>
                ) : (
                  dmContacts.map((c) => {
                    const selected = activeContact?.uid === c.uid;
                    return (
                      <button
                        key={c.uid}
                        type="button"
                        onClick={() => {
                          setSelectedTargetUid(c.uid);
                          social.openDirectChatWithPlayer(c.uid);
                        }}
                        className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                          selected
                            ? 'bg-sky-500/18 border-l-2 border-sky-400'
                            : 'hover:bg-white/[0.04] border-l-2 border-transparent'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-[3px] bg-slate-800 border border-white/15 flex items-center justify-center shrink-0">
                          <Shield className="w-4 h-4 text-sky-300" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-100 truncate">{c.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {c.lastMessage || (c.gameId ? `ID: ${c.gameId}` : 'Start chatting...')}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Right Message Pane */}
          <div className="flex-1 flex flex-col min-w-0 bg-[#080c17]">
            {/* Channel / Contact Sub-Header */}
            {tab === 'world' ? (
              <div className="px-4 py-2 bg-[#0e1424] border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="font-semibold text-amber-200">[World] Global Lobby Channel</span>
                  <span className="hidden sm:inline text-[11px] text-slate-500">
                    Click any player name to view profile or start 1-on-1 chat
                  </span>
                </div>
                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-2.5 py-1 rounded-[3px] bg-amber-500 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Sign In for Live Sync
                  </button>
                )}
              </div>
            ) : activeContact ? (
              <div className="px-4 py-2 bg-[#0e1424] border-b border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-display font-bold text-slate-100 truncate">
                    {activeContact.name}
                  </div>
                  <div className="text-[10px] font-mono text-sky-300">
                    {activeContact.gameId ? `ID: ${activeContact.gameId}` : 'Direct Thread'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectProfile(activeContact.uid);
                    }}
                    className="px-2.5 py-1 rounded-[3px] bg-white/[0.06] hover:bg-white/[0.14] text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <UserIcon className="w-3 h-3" />
                    <span>Profile</span>
                  </button>
                  {activeContact.gameId && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSendGift(activeContact.gameId);
                      }}
                      className="px-2.5 py-1 rounded-[3px] bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 text-amber-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Gift className="w-3 h-3" />
                      <span>Gift</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="px-4 py-2 bg-[#0e1424] border-b border-white/10 text-xs text-slate-400">
                Select a friend on the left to open your private 1-on-1 chat.
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {tab === 'world' ? (
                social.globalMessages.length === 0 ? (
                  <div className="py-16 text-center text-xs text-slate-500">
                    No World Chat messages yet. Say hello to the lobby!
                  </div>
                ) : (
                  social.globalMessages.map((msg) => {
                    const isMine = msg.senderUid === social.myPublicProfile.uid;
                    const isSystem = msg.senderUid === 'system_hq';
                    return (
                      <div
                        key={msg.messageId}
                        className={`p-2.5 rounded-[4px] border ${
                          isMine
                            ? 'bg-amber-500/12 border-amber-400/35 ml-6'
                            : isSystem
                              ? 'bg-sky-500/10 border-sky-400/30'
                              : 'bg-[#111626] border-white/10 mr-6'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded-[2px] bg-white/10 font-mono text-[10px] font-bold text-amber-300">
                              Lv.{msg.senderLevel}
                            </span>
                            {msg.senderIsAdmin && (
                              <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-400 text-slate-950 font-mono text-[9px] font-black uppercase flex items-center gap-0.5">
                                <Crown className="w-2.5 h-2.5" />
                                ADMIN
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={isSystem}
                              onClick={() => {
                                if (isSystem) return;
                                onClose();
                                onInspectProfile(msg.senderUid);
                              }}
                              className="text-xs font-bold text-slate-100 hover:text-amber-300 transition-colors cursor-pointer disabled:cursor-default"
                            >
                              {msg.senderName}
                            </button>
                            {!isSystem && (
                              <span className="text-[10px] font-mono text-slate-500">
                                ({msg.senderGameId})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isMine && !isSystem && isSignedIn && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedTargetUid(msg.senderUid);
                                    social.openDirectChatWithPlayer(msg.senderUid);
                                    setTab('direct');
                                  }}
                                  title="Send Private Message"
                                  className="px-1.5 py-0.5 rounded-[2px] bg-sky-500/20 hover:bg-sky-400 hover:text-slate-950 text-sky-300 text-[10px] font-bold cursor-pointer"
                                >
                                  DM
                                </button>
                                {!social.friendUidSet.has(msg.senderUid) && (
                                  <button
                                    type="button"
                                    onClick={() => void social.sendFriendRequestByGameId(msg.senderGameId)}
                                    title="Add Friend"
                                    className="p-1 rounded-[2px] bg-emerald-500/20 hover:bg-emerald-400 hover:text-slate-950 text-emerald-300 cursor-pointer"
                                  >
                                    <UserPlus className="w-3 h-3" />
                                  </button>
                                )}
                              </>
                            )}
                            <span className="text-[10px] font-mono text-slate-500">
                              {formatRelativeTime(msg.createdAtMs)}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed break-words">
                          {msg.text}
                        </p>
                      </div>
                    );
                  })
                )
              ) : !activeContact ? (
                <div className="py-16 text-center space-y-2">
                  <MessageSquare className="w-9 h-9 text-slate-700 mx-auto" />
                  <p className="text-xs text-slate-400">
                    Pick a friend from the sidebar or message anyone from World Chat.
                  </p>
                </div>
              ) : social.activeDirectMessages.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  Start your private conversation with <span className="text-sky-300 font-semibold">{activeContact.name}</span>.
                </div>
              ) : (
                social.activeDirectMessages.map((dm) => {
                  const isMine = dm.senderUid === social.myPublicProfile.uid;
                  return (
                    <div
                      key={dm.messageId}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] px-3 py-2 rounded-[4px] border ${
                          isMine
                            ? 'bg-amber-500/20 border-amber-400/45 text-amber-50'
                            : 'bg-[#141a2e] border-white/12 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-0.5 text-[10px] font-mono text-slate-400">
                          <span className="font-bold text-slate-300">{dm.senderName}</span>
                          <span>{formatRelativeTime(dm.createdAtMs)}</span>
                        </div>
                        <p className="text-xs sm:text-[13px] leading-relaxed break-words">{dm.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Quick Phrases (World Chat) */}
            {tab === 'world' && (
              <div className="px-3 py-1.5 bg-[#0c1120] border-t border-white/8 flex items-center gap-1.5 overflow-x-auto">
                {WORLD_QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => void social.sendGlobalMessage(phrase)}
                    className="px-2.5 py-1 rounded-[3px] bg-white/[0.06] hover:bg-amber-500/25 hover:text-amber-200 text-slate-300 text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            )}

            {/* Message Input Form */}
            <form
              onSubmit={handleSend}
              className="p-3 bg-[#0e1424] border-t border-white/12 flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                maxLength={tab === 'world' ? 240 : 400}
                onChange={(e) => setDraft(e.target.value)}
                disabled={tab === 'direct' && (!activeContact || !isSignedIn)}
                placeholder={
                  tab === 'world'
                    ? 'Broadcast message to World Chat...'
                    : activeContact
                      ? `Private message to ${activeContact.name}...`
                      : 'Select a friend to message...'
                }
                className="flex-1 px-3 py-2 rounded-[4px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim() || (tab === 'direct' && (!activeContact || !isSignedIn))}
                className="px-4 py-2 rounded-[4px] bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-display text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
