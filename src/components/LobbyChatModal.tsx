import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Gift,
  Globe,
  Lock,
  MessageSquare,
  Send,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import type { SocialPipelineController } from '../hooks/useSocialPipeline';
import { formatRelativeTime } from '../types/social';
import { GameButton } from './GameButton';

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
  'Who wants 1v1 at /DEAD?',
];

// Classic Roblox ChatService deterministic player name colors
const ROBLOX_NAME_COLORS = [
  '#60A5FA', // Bright Blue
  '#F87171', // Bright Red
  '#34D399', // Bright Green
  '#C084FC', // Bright Violet
  '#FB923C', // Bright Orange
  '#FBBF24', // Bright Yellow
  '#F472B6', // Light Reddish Violet
  '#2DD4BF', // Teal
];

function getRobloxNameColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return ROBLOX_NAME_COLORS[Math.abs(hash) % ROBLOX_NAME_COLORS.length];
}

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

  // Combine friends + any existing DM thread partners into a clean Private Chat contacts list
  const dmContacts = useMemo(() => {
    const myUid = social.myPublicProfile.uid;
    const map = new Map<
      string,
      {
        uid: string;
        name: string;
        gameId: string;
        photo: string;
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
        photo: f.profile?.avatarPhotoUrl || '',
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
        photo: cached?.avatarPhotoUrl || existing?.photo || '',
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
        photo: cached?.avatarPhotoUrl || '',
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

  // Keep activeDirectChatId synced with activeContact when on Private tab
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/55 backdrop-blur-[4px] select-none"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Roblox Translucent Charcoal Glass Chat Window */}
      <div className="w-full max-w-[780px] h-[86dvh] max-h-[560px] rounded-2xl bg-[#191919]/90 backdrop-blur-xl border border-white/25 shadow-[0_24px_70px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden text-white">
        {/* Top Roblox Experience Header Bar */}
        <div className="px-3.5 sm:px-4 py-2.5 bg-[#232527]/85 border-b border-white/12 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/12 border border-white/22 flex items-center justify-center shrink-0">
              <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-sm sm:text-base font-bold tracking-wide text-white leading-tight truncate">
                  Chat
                </h2>
                <span className="hidden sm:inline text-white/30" aria-hidden="true">·</span>
                <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-white/60 truncate">
                  {isSignedIn ? `ID ${social.myPublicProfile.gameId}` : 'Guest · Temporary ID'}
                </span>
              </div>
            </div>
          </div>

          {/* Roblox Segmented Pill Channel Tabs + Close */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="flex items-center p-0.5 rounded-full bg-black/45 border border-white/15">
              <button
                type="button"
                onClick={() => setTab('world')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'world'
                    ? 'bg-white text-[#191919] shadow-sm'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>Global</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    setTab('direct');
                    return;
                  }
                  setTab('direct');
                }}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'direct'
                    ? 'bg-white text-[#191919] shadow-sm'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {!isSignedIn ? (
                  <Lock className="w-3 h-3 shrink-0 text-amber-300" />
                ) : (
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>Private</span>
                {isSignedIn && (
                  <span className="font-mono tabular-nums text-[10px] opacity-75">
                    ({dmContacts.length})
                  </span>
                )}
              </button>
            </div>

            <GameButton
              variant="glass"
              onClick={onClose}
              aria-label="Close Chat"
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </GameButton>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex-1 flex min-h-0">
          {/* Left Contact Sidebar (Private Chat Tab — Signed-In Only) */}
          {tab === 'direct' && isSignedIn && (
            <div className="w-40 sm:w-56 border-r border-white/12 bg-[#141517]/80 flex flex-col shrink-0">
              <div className="px-3 py-2 border-b border-white/10 text-[11px] font-semibold text-white/55">
                Friends &amp; Whispers
              </div>
              <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
                {dmContacts.length === 0 ? (
                  <div className="p-3 text-center">
                    <p className="text-[11px] text-white/50 leading-relaxed">
                      No private chats yet. Add a friend by Game ID or tap any player in Global Chat to whisper them.
                    </p>
                  </div>
                ) : (
                  dmContacts.map((c) => {
                    const selected = activeContact?.uid === c.uid;
                    const nameColor = getRobloxNameColor(c.uid || c.name);
                    return (
                      <button
                        key={c.uid}
                        type="button"
                        onClick={() => {
                          setSelectedTargetUid(c.uid);
                          social.openDirectChatWithPlayer(c.uid);
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                          selected
                            ? 'bg-white/16 text-white'
                            : 'hover:bg-white/[0.07] text-white/80'
                        }`}
                      >
                        <div className="relative w-8 h-8 rounded-full bg-[#2B2D31] border border-white/20 flex items-center justify-center shrink-0 overflow-hidden">
                          {c.photo ? (
                            <img
                              src={c.photo}
                              alt={c.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span
                              className="text-xs font-bold uppercase"
                              style={{ color: nameColor }}
                            >
                              {c.name.slice(0, 1)}
                            </span>
                          )}
                          {c.status !== 'offline' && (
                            <span
                              className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#191919] ${
                                c.status === 'in_match' ? 'bg-amber-400' : 'bg-emerald-400'
                              }`}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate">{c.name}</div>
                          <div className="text-[10px] text-white/55 truncate">
                            {c.lastMessage || (c.gameId ? `ID ${c.gameId}` : 'Start whispering...')}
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
          <div className="flex-1 flex flex-col min-w-0 bg-[#191919]/65">
            {/* Channel / Contact Sub-Header */}
            {tab === 'world' ? (
              <div className="px-3.5 sm:px-4 py-2 bg-black/25 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] sm:text-xs text-white/65 min-w-0">
                  <span className="font-semibold text-white shrink-0">Global Channel</span>
                  <span className="hidden sm:inline text-white/30" aria-hidden="true">·</span>
                  <span className="hidden sm:inline truncate">
                    {isSignedIn
                      ? 'Tap any username to inspect profile or whisper'
                      : 'Guest chat enabled · Sign in to add friends & send private whispers'}
                  </span>
                </div>
                {!isSignedIn && (
                  <GameButton
                    variant="active"
                    onClick={onSignIn}
                    className="px-3 h-7 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </GameButton>
                )}
              </div>
            ) : activeContact ? (
              <div className="px-3.5 sm:px-4 py-2 bg-black/25 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="text-xs sm:text-sm font-bold truncate"
                        style={{ color: getRobloxNameColor(activeContact.uid || activeContact.name) }}
                      >
                        {activeContact.name}
                      </span>
                      {activeContact.gameId && (
                        <>
                          <span className="text-white/30 text-xs" aria-hidden="true">·</span>
                          <span className="text-[10px] font-mono tabular-nums text-white/55 shrink-0">
                            ID {activeContact.gameId}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <GameButton
                    variant="glass"
                    onClick={() => {
                      onClose();
                      onInspectProfile(activeContact.uid);
                    }}
                    className="h-7 px-2.5 rounded-full text-[11px] font-semibold flex items-center gap-1"
                  >
                    <UserIcon className="w-3 h-3" />
                    <span>Profile</span>
                  </GameButton>
                  {activeContact.gameId && (
                    <GameButton
                      variant="glass"
                      onClick={() => {
                        onClose();
                        onOpenSendGift(activeContact.gameId);
                      }}
                      className="h-7 px-2.5 rounded-full text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Gift className="w-3 h-3" />
                      <span>Gift</span>
                    </GameButton>
                  )}
                </div>
              </div>
            ) : (
              <div className="px-4 py-2 bg-black/25 border-b border-white/10 text-xs text-white/55">
                Select a friend on the left to open your private whisper chat.
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-2.5 space-y-1 select-text">
              {tab === 'world' ? (
                social.globalMessages.length === 0 ? (
                  <div className="py-14 text-center text-xs text-white/45">
                    No messages yet. Say hello to everyone in the server!
                  </div>
                ) : (
                  social.globalMessages.map((msg) => {
                    const isMine = msg.senderUid === social.myPublicProfile.uid;
                    const isSystem = msg.senderUid === 'system_hq';
                    const isGuestSender =
                      msg.senderGameId === 'GUEST' || msg.senderUid.startsWith('guest_');
                    const canInteractSender = isSignedIn && !isMine && !isSystem && !isGuestSender;
                    const nameColor = isSystem
                      ? '#94A3B8'
                      : getRobloxNameColor(msg.senderUid || msg.senderName);

                    return (
                      <div
                        key={msg.messageId}
                        className={`group flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors ${
                          isSystem
                            ? 'bg-white/[0.04]'
                            : isMine
                              ? 'bg-white/[0.06] hover:bg-white/[0.09]'
                              : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        {/* Authentic Roblox Inline [Name]: Message Flow */}
                        <div className="min-w-0 flex-1 text-xs sm:text-[13px] leading-relaxed break-words">
                          {msg.senderIsAdmin && (
                            <Crown
                              className="inline-block w-3 h-3 text-amber-300 mr-1 -mt-0.5"
                              aria-label="Admin"
                            />
                          )}
                          <button
                            type="button"
                            disabled={!canInteractSender}
                            onClick={() => {
                              if (!canInteractSender) return;
                              onClose();
                              onInspectProfile(msg.senderUid);
                            }}
                            style={{ color: nameColor }}
                            className="font-bold hover:underline cursor-pointer disabled:cursor-default disabled:no-underline mr-1"
                          >
                            {isSystem ? '[System]' : `[${msg.senderName}]:`}
                          </button>
                          {isGuestSender && !isSystem && (
                            <span className="inline-block mr-1.5 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-200 font-mono text-[9px] font-bold uppercase align-middle">
                              Guest
                            </span>
                          )}
                          <span className={isSystem ? 'text-white/70 italic' : 'text-white/95'}>
                            {msg.text}
                          </span>
                        </div>

                        {/* Subtle Right-Side Quick Actions + Timestamp */}
                        <div className="flex items-center gap-1 shrink-0 pt-0.5">
                          {canInteractSender && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTargetUid(msg.senderUid);
                                  social.openDirectChatWithPlayer(msg.senderUid);
                                  setTab('direct');
                                }}
                                title={`Whisper ${msg.senderName}`}
                                className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white hover:text-[#191919] text-white/80 text-[10px] font-semibold cursor-pointer transition-colors"
                              >
                                Whisper
                              </button>
                              {!social.friendUidSet.has(msg.senderUid) && (
                                <button
                                  type="button"
                                  onClick={() => void social.sendFriendRequestByGameId(msg.senderGameId)}
                                  title="Add Friend"
                                  className="w-5 h-5 rounded-full bg-white/10 hover:bg-white hover:text-[#191919] text-white/80 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <UserPlus className="w-3 h-3" />
                                </button>
                              )}
                            </>
                          )}
                          <span className="text-[10px] font-mono tabular-nums text-white/35 pl-0.5">
                            {formatRelativeTime(msg.createdAtMs)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )
              ) : !isSignedIn ? (
                <div className="py-16 px-4 text-center space-y-3">
                  <Lock className="w-8 h-8 text-amber-300 mx-auto" />
                  <p className="text-sm font-bold text-white">Sign in to Add Friends &amp; Whisper</p>
                  <p className="text-xs text-white/60 max-w-xs mx-auto leading-relaxed">
                    Guests can read and send live Global Chat, but adding friends and sending private
                    whispers require a Google account.
                  </p>
                  <GameButton
                    variant="active"
                    onClick={onSignIn}
                    className="px-4 h-9 rounded-full text-xs font-bold mx-auto"
                  >
                    Sign In with Google
                  </GameButton>
                </div>
              ) : !activeContact ? (
                <div className="py-14 text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-white/25 mx-auto" />
                  <p className="text-xs text-white/50">
                    Pick a friend from the sidebar or whisper anyone in Global Chat.
                  </p>
                </div>
              ) : social.activeDirectMessages.length === 0 ? (
                <div className="py-14 text-center text-xs text-white/50">
                  Start your private whisper with{' '}
                  <span
                    className="font-bold"
                    style={{ color: getRobloxNameColor(activeContact.uid || activeContact.name) }}
                  >
                    {activeContact.name}
                  </span>
                  .
                </div>
              ) : (
                <div className="space-y-2 py-1">
                  {social.activeDirectMessages.map((dm) => {
                    const isMine = dm.senderUid === social.myPublicProfile.uid;
                    const senderColor = getRobloxNameColor(dm.senderUid || dm.senderName);
                    return (
                      <div
                        key={dm.messageId}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] px-3.5 py-2 rounded-2xl ${
                            isMine
                              ? 'bg-white text-[#191919] rounded-br-md shadow-sm'
                              : 'bg-[#2B2D31]/95 text-white border border-white/12 rounded-bl-md'
                          }`}
                        >
                          {!isMine && (
                            <div
                              className="text-[11px] font-bold mb-0.5"
                              style={{ color: senderColor }}
                            >
                              {dm.senderName}
                            </div>
                          )}
                          <p className="text-xs sm:text-[13px] leading-relaxed break-words">
                            {dm.text}
                          </p>
                        </div>
                        <span className="mt-0.5 px-1 text-[10px] font-mono tabular-nums text-white/35">
                          {formatRelativeTime(dm.createdAtMs)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Quick Chat Chips (Global Chat) */}
            {tab === 'world' && (
              <div className="px-3 py-1.5 bg-black/25 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto">
                {WORLD_QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => void social.sendGlobalMessage(phrase)}
                    className="px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white hover:text-[#191919] text-white/80 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors shrink-0"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            )}

            {/* Roblox Pill Composer Bar */}
            <form
              onSubmit={handleSend}
              className="p-2.5 sm:p-3 bg-[#232527]/85 border-t border-white/12 flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                maxLength={tab === 'world' ? 240 : 400}
                onChange={(e) => setDraft(e.target.value)}
                disabled={tab === 'direct' && (!activeContact || !isSignedIn)}
                placeholder={
                  tab === 'world'
                    ? 'To chat click here...'
                    : activeContact
                      ? `Whisper to ${activeContact.name}...`
                      : 'Select a friend to whisper...'
                }
                className="flex-1 h-9 sm:h-10 px-4 rounded-full bg-black/45 border border-white/20 focus:border-white/65 outline-none text-xs sm:text-sm text-white placeholder:text-white/45 disabled:opacity-50 transition-colors"
              />
              <GameButton
                type="submit"
                variant="active"
                disabled={sending || !draft.trim() || (tab === 'direct' && (!activeContact || !isSignedIn))}
                className="h-9 sm:h-10 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send</span>
              </GameButton>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
