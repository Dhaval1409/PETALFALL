import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Gift,
  Inbox,
  Mail,
  MailOpen,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { SocialPipelineController } from '../hooks/useSocialPipeline';
import { formatRelativeTime, normalizeGameId } from '../types/social';

export type MailModalTab = 'inbox' | 'gift' | 'admin';

interface LobbyMailModalProps {
  open: boolean;
  initialTab: MailModalTab;
  initialTargetGameId?: string;
  social: SocialPipelineController;
  isSignedIn: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onSignIn: () => void;
}

export function LobbyMailModal({
  open,
  initialTab,
  initialTargetGameId,
  social,
  isSignedIn,
  isAdmin,
  onClose,
  onSignIn,
}: LobbyMailModalProps) {
  const [tab, setTab] = useState<MailModalTab>(initialTab);
  const [selectedMailId, setSelectedMailId] = useState<string | null>(null);

  // Compose Gift / Admin Mail form state
  const [targetGameId, setTargetGameId] = useState(initialTargetGameId || '');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [rewardGold, setRewardGold] = useState(200);
  const [rewardDiamonds, setRewardDiamonds] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (initialTargetGameId) {
      setTargetGameId(normalizeGameId(initialTargetGameId));
    }
  }, [open, initialTab, initialTargetGameId]);

  const selectedMail = useMemo(() => {
    if (social.mails.length === 0) return null;
    if (selectedMailId) {
      const found = social.mails.find((m) => m.mailId === selectedMailId);
      if (found) return found;
    }
    return social.mails[0];
  }, [selectedMailId, social.mails]);

  // Mark mail as read when selected
  useEffect(() => {
    if (!open || tab !== 'inbox' || !selectedMail) return;
    if (!selectedMail.isRead) {
      void social.markMailRead(selectedMail);
    }
  }, [open, tab, selectedMail?.mailId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const claimableCount = social.mails.filter(
    (m) => !m.isClaimed && (m.rewardGold > 0 || m.rewardDiamonds > 0),
  ).length;

  const handleSendMail = async (e: React.FormEvent, asAdmin: boolean) => {
    e.preventDefault();
    if (!targetGameId || sending) return;
    setSending(true);
    try {
      const ok = await social.sendMailByGameId({
        targetGameId,
        title: title.trim() || (asAdmin ? 'Admin Supply Drop' : 'Friend Gold Gift'),
        body: body.trim() || (asAdmin ? 'Special reward delivered by Admin HQ!' : 'Enjoy this Gold gift from your squadmate!'),
        rewardGold: asAdmin ? rewardGold : Math.min(500, Math.max(0, rewardGold)),
        rewardDiamonds: asAdmin ? rewardDiamonds : 0,
        asAdmin,
      });
      if (ok) {
        setTitle('');
        setBody('');
        setTab('inbox');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-4xl h-[80vh] max-h-[600px] rounded-[4px] bg-[#0a0e1a] border border-amber-400/45 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#161b2f] via-[#101526] to-[#0d111f] border-b border-white/12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold tracking-wider uppercase text-slate-100 leading-tight">
                Mail Center
              </h2>
              <p className="text-[11px] font-mono text-slate-400">
                {social.mails.length} Messages · {claimableCount} Unclaimed Rewards
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-[4px] bg-[#070a14] border border-white/12 p-0.5">
              <button
                type="button"
                onClick={() => setTab('inbox')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-display font-bold uppercase tracking-wider cursor-pointer ${
                  tab === 'inbox' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>Inbox</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRewardGold(200);
                  setRewardDiamonds(0);
                  setTab('gift');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-display font-bold uppercase tracking-wider cursor-pointer ${
                  tab === 'gift' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Send Gift</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setRewardGold(5000);
                    setRewardDiamonds(500);
                    setTab('admin');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-display font-bold uppercase tracking-wider cursor-pointer ${
                    tab === 'admin' ? 'bg-amber-400 text-slate-950' : 'text-amber-300 hover:text-amber-200'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>Admin Drop</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Mail"
              className="w-8 h-8 rounded-[4px] bg-white/[0.06] hover:bg-rose-500/30 text-slate-200 border border-white/12 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* TAB 1: INBOX */}
        {tab === 'inbox' && (
          <div className="flex-1 flex min-h-0">
            {/* Left Mail List */}
            <div className="w-64 sm:w-72 border-r border-white/12 bg-[#0d1221] flex flex-col shrink-0">
              <div className="flex-1 overflow-y-auto divide-y divide-white/8">
                {social.mails.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Your inbox is empty.
                  </div>
                ) : (
                  social.mails.map((mail) => {
                    const active = selectedMail?.mailId === mail.mailId;
                    const hasUnclaimed =
                      !mail.isClaimed && (mail.rewardGold > 0 || mail.rewardDiamonds > 0);
                    return (
                      <button
                        key={mail.mailId}
                        type="button"
                        onClick={() => setSelectedMailId(mail.mailId)}
                        className={`w-full p-3 text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                          active
                            ? 'bg-amber-500/15 border-l-2 border-amber-400'
                            : 'hover:bg-white/[0.04] border-l-2 border-transparent'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0 text-amber-300">
                          {mail.isRead ? (
                            <MailOpen className="w-4 h-4 text-slate-500" />
                          ) : (
                            <Mail className="w-4 h-4 text-amber-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-xs font-bold truncate ${
                                mail.isRead ? 'text-slate-300' : 'text-white'
                              }`}
                            >
                              {mail.title}
                            </span>
                            {hasUnclaimed && (
                              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Unclaimed reward" />
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {mail.senderName} · {formatRelativeTime(mail.createdAtMs)}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Claim All Footer */}
              <div className="p-2.5 border-t border-white/12 bg-[#0a0f1c]">
                <button
                  type="button"
                  disabled={claimableCount === 0}
                  onClick={() => void social.claimAllMails()}
                  className="w-full py-2 rounded-[4px] bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-display text-xs font-black uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Claim All ({claimableCount})
                </button>
              </div>
            </div>

            {/* Right Mail Reader */}
            <div className="flex-1 flex flex-col bg-[#080c17] min-w-0">
              {!selectedMail ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Inbox className="w-10 h-10 opacity-40" />
                  <p className="text-xs">Select a message to read.</p>
                </div>
              ) : (
                <>
                  <div className="p-5 flex-1 overflow-y-auto space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-[2px] bg-amber-500/20 text-amber-300 font-mono text-[10px] uppercase tracking-wider font-bold mb-1.5">
                          {selectedMail.category}
                        </span>
                        <h3 className="font-display text-lg font-bold text-slate-100">
                          {selectedMail.title}
                        </h3>
                        <p className="text-xs font-mono text-slate-400 mt-0.5">
                          From: <span className="text-slate-200">{selectedMail.senderName}</span> ·{' '}
                          {formatRelativeTime(selectedMail.createdAtMs)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void social.deleteMail(selectedMail.mailId)}
                        title="Delete Mail"
                        className="p-2 rounded-[4px] bg-white/[0.05] hover:bg-rose-500/25 text-slate-400 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {selectedMail.body}
                    </p>

                    {(selectedMail.rewardGold > 0 || selectedMail.rewardDiamonds > 0) && (
                      <div className="p-4 rounded-[4px] bg-[#101627] border border-amber-400/35 space-y-3">
                        <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 font-bold flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          Attached Supply Rewards
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          {selectedMail.rewardGold > 0 && (
                            <div className="px-3.5 py-2 rounded-[4px] bg-[#0a0f1c] border border-amber-400/40 flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-yellow-300 via-amber-500 to-amber-700 text-slate-950 font-black text-xs flex items-center justify-center">
                                G
                              </span>
                              <div>
                                <div className="font-mono font-bold text-sm text-amber-200">
                                  +{selectedMail.rewardGold.toLocaleString()}
                                </div>
                                <div className="text-[10px] text-slate-400">Gold Coins</div>
                              </div>
                            </div>
                          )}

                          {selectedMail.rewardDiamonds > 0 && (
                            <div className="px-3.5 py-2 rounded-[4px] bg-[#0a0f1c] border border-sky-400/40 flex items-center gap-2">
                              <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden="true">
                                <polygon points="12,2 22,9 12,22 2,9" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.5" />
                              </svg>
                              <div>
                                <div className="font-mono font-bold text-sm text-sky-200">
                                  +{selectedMail.rewardDiamonds.toLocaleString()}
                                </div>
                                <div className="text-[10px] text-slate-400">Diamonds</div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Claim Bar */}
                  <div className="p-4 bg-[#0e1424] border-t border-white/12 flex items-center justify-end gap-2">
                    {selectedMail.rewardGold > 0 || selectedMail.rewardDiamonds > 0 ? (
                      selectedMail.isClaimed ? (
                        <span className="px-4 py-2 rounded-[4px] bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <Check className="w-4 h-4" />
                          Reward Claimed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void social.claimMailReward(selectedMail)}
                          className="px-6 py-2.5 rounded-[4px] bg-gradient-to-b from-[#ffd43b] to-[#d98a00] hover:from-[#ffe066] hover:to-[#e59800] text-slate-950 font-display text-sm font-black uppercase tracking-wider cursor-pointer shadow-[0_6px_20px_rgba(245,183,0,0.35)]"
                        >
                          Claim Reward
                        </button>
                      )
                    ) : (
                      <span className="text-xs font-mono text-slate-500">System Notice · No Attachment</span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2 & 3: SEND FRIEND GIFT MAIL OR ADMIN SUPPLY DROP */}
        {(tab === 'gift' || tab === 'admin') && (
          <div className="flex-1 overflow-y-auto p-5 bg-[#080c17]">
            {!isSignedIn ? (
              <div className="max-w-md mx-auto py-12 text-center space-y-3">
                <Gift className="w-10 h-10 text-amber-400 mx-auto" />
                <p className="text-sm text-slate-300">
                  Sign in with Google to send live Mail & Gold gifts to other players by their Game ID.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 rounded-[4px] bg-amber-500 text-slate-950 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Sign In with Google
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleSendMail(e, tab === 'admin')}
                className="max-w-lg mx-auto space-y-4 p-5 rounded-[4px] bg-[#101627] border border-white/14"
              >
                <div>
                  <h3 className="font-display text-base font-bold uppercase tracking-wider text-amber-200 flex items-center gap-2">
                    {tab === 'admin' ? <Crown className="w-4 h-4 text-amber-400" /> : <Gift className="w-4 h-4 text-amber-400" />}
                    {tab === 'admin' ? 'Admin Supply Drop Mail' : 'Send Friend Mail & Gold Gift'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {tab === 'admin'
                      ? 'Deliver Gold (up to 100,000) and Diamonds (up to 10,000) directly to any player inbox by Game ID.'
                      : 'Send a note and optional Gold gift (up to 500 Gold) to any friend by Game ID.'}
                  </p>
                </div>

                {/* Quick Friend Picker */}
                {social.friends.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      Quick Select Friend
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {social.friends.slice(0, 6).map((f) => (
                        <button
                          key={f.pairId}
                          type="button"
                          onClick={() => setTargetGameId(f.friendGameId)}
                          className={`px-2 py-1 rounded-[3px] text-[11px] font-semibold cursor-pointer border ${
                            targetGameId === f.friendGameId
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-white/[0.06] text-slate-200 border-white/10 hover:border-amber-400/50'
                          }`}
                        >
                          {f.friendName} ({f.friendGameId})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                      Recipient Game ID *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={targetGameId}
                      onChange={(e) => setTargetGameId(normalizeGameId(e.target.value))}
                      placeholder="e.g. 115615055"
                      className="w-full px-3 py-2 rounded-[4px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={tab === 'admin' ? 'Admin Supply Drop' : 'Gift from Squad!'}
                      className="w-full px-3 py-2 rounded-[4px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none text-xs text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                    Message
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write your message..."
                    className="w-full px-3 py-2 rounded-[4px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none text-xs text-slate-100 resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-amber-300 mb-1">
                      Attach Gold (Max {tab === 'admin' ? '100,000' : '500'})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={tab === 'admin' ? 100000 : 500}
                      value={rewardGold}
                      onChange={(e) => setRewardGold(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-[4px] bg-[#070a14] border border-amber-400/35 outline-none font-mono text-xs text-amber-200"
                    />
                  </div>
                  {tab === 'admin' && (
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-sky-300 mb-1">
                        Attach Diamonds (Max 10,000)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={rewardDiamonds}
                        onChange={(e) => setRewardDiamonds(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded-[4px] bg-[#070a14] border border-sky-400/35 outline-none font-mono text-xs text-sky-200"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={sending || !targetGameId}
                  className="w-full py-2.5 rounded-[4px] bg-gradient-to-b from-[#ffd43b] to-[#d98a00] hover:from-[#ffe066] hover:to-[#e59800] disabled:opacity-50 text-slate-950 font-display text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? 'Delivering...' : tab === 'admin' ? 'Deliver Admin Supply Drop' : 'Send Mail & Gift'}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
