import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Crown,
  Edit3,
  Gift,
  Globe,
  History,
  Lock,
  MessageSquare,
  Save,
  Shield,
  Sparkles,
  Swords,
  ThumbsUp,
  Trophy,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { SocialPipelineController } from '../hooks/useSocialPipeline';
import type { PlayerEconomyProfile, SpinLogRecord } from '../types/economy';
import type { OutfitRecord } from '../types/rig';
import {
  LANGUAGE_OPTIONS,
  PLAY_ROLES,
  type PlayRole,
  type PublicPlayerProfile,
} from '../types/social';

type ProfileTab = 'gallery' | 'overview' | 'role' | 'history' | 'honor';

interface ProfilePanelProps {
  social: SocialPipelineController;
  economyProfile: PlayerEconomyProfile;
  isAdmin: boolean;
  spinLogs: SpinLogRecord[];
  allOutfits: OutfitRecord[];
  activeOutfitId: string;
  onPreviewOutfit: (outfit: OutfitRecord) => void;
  onOpenDirectChat: (uid: string) => void;
  onOpenSendGift: (gameId: string) => void;
  onToast: (msg: string) => void;
  onRestoreLegacyAccount?: () => Promise<{ ok: boolean; message: string }>;
}

export function ProfilePanel({
  social,
  economyProfile,
  isAdmin,
  spinLogs,
  allOutfits,
  activeOutfitId,
  onPreviewOutfit,
  onOpenDirectChat,
  onOpenSendGift,
  onToast,
  onRestoreLegacyAccount,
}: ProfilePanelProps) {
  const [tab, setTab] = useState<ProfileTab>('gallery');
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [restoringLegacy, setRestoringLegacy] = useState(false);

  const viewed: PublicPlayerProfile = social.inspectedProfile ?? social.myPublicProfile;
  const isOwnProfile = viewed.uid === social.myPublicProfile.uid;
  const isAlreadyFriend = !isOwnProfile && social.friendUidSet.has(viewed.uid);
  const isRequestPending = !isOwnProfile && social.outgoingToUidSet.has(viewed.uid);
  const hasLiked = Boolean(social.likedTargetUids[viewed.uid]);

  // Edit form fields
  const [editName, setEditName] = useState(viewed.displayName);
  const [editGuild, setEditGuild] = useState(viewed.guildName);
  const [editBio, setEditBio] = useState(viewed.bio);
  const [editLang, setEditLang] = useState(viewed.language);
  const [editRole, setEditRole] = useState<PlayRole>(viewed.playRole);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEditName(viewed.displayName);
    setEditGuild(viewed.guildName);
    setEditBio(viewed.bio);
    setEditLang(viewed.language);
    setEditRole(viewed.playRole);
    setEditing(false);
  }, [viewed.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCopyUid = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(viewed.gameId);
    }
    setCopied(true);
    onToast(`Copied Game ID: ${viewed.gameId}`);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const nameIsLocked = !isAdmin && economyProfile.nameLocked;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await social.updateMyPublicProfile({
        ...(nameIsLocked ? {} : { displayName: editName }),
        guildName: editGuild,
        bio: editBio,
        language: editLang,
        playRole: editRole,
      });
      if (ok) setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const showcaseList: OutfitRecord[] = (() => {
    const ids = viewed.showcaseOutfits.length > 0 ? viewed.showcaseOutfits : [viewed.activeOutfitId];
    const resolved = ids
      .map((id) => allOutfits.find((o) => o.id === id))
      .filter((o): o is OutfitRecord => Boolean(o));
    if (resolved.length < 3) {
      for (const fallback of allOutfits) {
        if (resolved.length >= 3) break;
        if (!resolved.some((r) => r.id === fallback.id)) {
          resolved.push(fallback);
        }
      }
    }
    return resolved.slice(0, 3);
  })();

  const leftTabs: Array<{ id: ProfileTab; label: string }> = [
    { id: 'gallery', label: 'GALLERY' },
    { id: 'overview', label: 'OVERVIEW' },
    { id: 'role', label: 'ROLE' },
    { id: 'history', label: 'HISTORY' },
    { id: 'honor', label: 'HONOR SCORE' },
  ];

  return (
    <div className="fixed inset-0 z-20 pt-14 pointer-events-none select-none flex items-stretch justify-between px-3 sm:px-5 pb-4">
      {/* Left Vertical Free Fire MAX Profile Menu Rail */}
      <aside className="pointer-events-auto w-40 sm:w-44 pt-4 flex flex-col gap-1.5 shrink-0">
        {!isOwnProfile && (
          <button
            type="button"
            onClick={() => social.setInspectedProfile(null)}
            className="mb-2 px-3 py-2 rounded-[4px] bg-amber-500/20 border border-amber-400/50 hover:bg-amber-400 hover:text-slate-950 text-amber-200 text-xs font-display font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>My Profile</span>
          </button>
        )}

        {leftTabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-3 rounded-[3px] text-left font-display text-xs sm:text-sm font-black tracking-[0.12em] uppercase transition-all cursor-pointer border ${
                active
                  ? 'bg-gradient-to-r from-[#ffd43b] via-[#f5b700] to-[#d98a00] text-slate-950 border-yellow-200 shadow-[0_4px_18px_rgba(245,183,0,0.38)]'
                  : 'bg-[#0b0f1c]/82 hover:bg-[#141a2e]/90 text-slate-300 hover:text-white border-white/10'
              }`}
            >
              {item.label}
            </button>
          );
        })}

        {/* Status Pill under left rail */}
        <div className="mt-auto p-3 rounded-[4px] bg-[#0b0f1c]/85 border border-white/12 space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Active Stage Outfit
          </div>
          <div className="text-xs font-bold text-amber-200 truncate">
            {allOutfits.find((o) => o.id === activeOutfitId)?.name ?? 'Custom Loadout'}
          </div>
          <div className="text-[10px] text-slate-500">
            Drag 3D avatar to rotate
          </div>
        </div>
      </aside>

      {/* Center transparent zone lets the 3D Avatar stand proudly on stage */}
      <div className="flex-1 hidden md:block" />

      {/* Right-Hand Tactical Free Fire MAX Player Profile Card */}
      <section className="pointer-events-auto w-full max-w-[430px] pt-3 flex flex-col overflow-hidden">
        <div className="flex-1 flex flex-col rounded-[4px] bg-[#0b0e1a]/94 border border-amber-400/45 backdrop-blur-md shadow-[0_20px_50px_rgba(0,0,0,0.75)] overflow-hidden">
          {/* Top Guild Header Banner */}
          <div className="px-3.5 py-2 bg-gradient-to-r from-[#171d33] via-[#1f2642] to-[#13182a] border-b border-amber-400/35 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-xs font-black tracking-widest text-amber-300 uppercase">
                BATTLE PROFILE
              </span>
              <span className="text-white/20">|</span>
              <span className="font-mono text-xs font-bold text-slate-200 truncate">
                {viewed.guildName || 'NO GUILD'}
              </span>
            </div>

            {isOwnProfile ? (
              <div className="flex items-center gap-1.5 shrink-0">
                {onRestoreLegacyAccount && (
                  <button
                    type="button"
                    disabled={restoringLegacy}
                    onClick={async () => {
                      if (restoringLegacy) return;
                      setRestoringLegacy(true);
                      try {
                        const res = await onRestoreLegacyAccount();
                        onToast(res.message);
                      } finally {
                        setRestoringLegacy(false);
                      }
                    }}
                    title="Recover Gold, Diamonds, Outfits, Level & Stats from old database"
                    className="px-2 py-1 rounded-[3px] bg-sky-500/20 hover:bg-sky-400 hover:text-slate-950 border border-sky-400/45 text-sky-200 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <History className="w-3 h-3 shrink-0" />
                    <span>{restoringLegacy ? 'Restoring...' : 'Restore Old Data'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className={`px-2.5 py-1 rounded-[3px] text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                    editing
                      ? 'bg-rose-500/25 text-rose-200 border border-rose-400/45'
                      : 'bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-slate-200'
                  }`}
                >
                  {editing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                  <span>{editing ? 'Cancel' : 'Edit'}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                {!isAlreadyFriend && !isRequestPending && (
                  <button
                    type="button"
                    onClick={() => void social.sendFriendRequestToProfile(viewed)}
                    className="px-2 py-1 rounded-[3px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3 h-3" /> Add
                  </button>
                )}
                {isAlreadyFriend && (
                  <span className="px-2 py-1 rounded-[3px] bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase flex items-center gap-1">
                    <UserCheck className="w-3 h-3" /> Friend
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onOpenDirectChat(viewed.uid)}
                  className="px-2 py-1 rounded-[3px] bg-sky-500/25 hover:bg-sky-400 hover:text-slate-950 text-sky-200 text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3 h-3" /> DM
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSendGift(viewed.gameId)}
                  className="px-2 py-1 rounded-[3px] bg-amber-500/25 hover:bg-amber-400 hover:text-slate-950 text-amber-200 text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                >
                  <Gift className="w-3 h-3" /> Gift
                </button>
              </div>
            )}
          </div>

          {/* Identity Hero Banner (Gold Diagonal Lv + Name + Likes + Copyable UID) */}
          <div className="relative p-3.5 bg-gradient-to-r from-[#d99b18]/25 via-[#181e34] to-[#111524] border-b border-white/12">
            <div className="flex items-center gap-3">
              {/* Avatar Frame */}
              <div className="relative w-16 h-16 rounded-[4px] bg-gradient-to-br from-rose-700 via-slate-900 to-amber-500 border-2 border-amber-300/80 overflow-hidden flex items-center justify-center shrink-0 shadow-lg">
                {viewed.avatarPhotoUrl ? (
                  <img
                    src={viewed.avatarPhotoUrl}
                    alt={viewed.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Shield className="w-8 h-8 text-amber-200" />
                )}
                <span className="absolute bottom-0 inset-x-0 bg-black/80 text-center font-mono text-[10px] font-black text-amber-300">
                  Lv.{viewed.level}
                </span>
              </div>

              {/* Name, Language, Likes & Game ID */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-black tracking-wide text-white truncate">
                      {viewed.displayName}
                    </h2>
                    {viewed.isAdmin && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
                  </div>

                  {/* Likes Button */}
                  <button
                    type="button"
                    disabled={isOwnProfile || hasLiked}
                    onClick={() => void social.likePlayerProfile(viewed)}
                    title={isOwnProfile ? 'Your Total Likes' : hasLiked ? 'Liked!' : 'Give a Like'}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border font-mono text-xs font-bold shrink-0 transition-colors ${
                      isOwnProfile
                        ? 'bg-white/10 border-white/15 text-amber-200 cursor-default'
                        : hasLiked
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 cursor-default'
                          : 'bg-amber-500/20 border-amber-400/60 hover:bg-amber-400 hover:text-slate-950 text-amber-200 cursor-pointer'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span className="tabular-nums">{viewed.likes.toLocaleString()}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-slate-300">
                  <span className="flex items-center gap-1">
                    <Globe className="w-3 h-3 text-sky-400" />
                    {viewed.language}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-300 font-semibold">{viewed.playRole}</span>
                </div>

                {/* Copyable Numeric Game ID (UID) */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-black/45 border border-amber-400/40 hover:border-amber-300 font-mono text-[11px] text-amber-200 cursor-pointer transition-colors"
                  >
                    <span>UID: {viewed.gameId}</span>
                    {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-amber-300" />}
                  </button>
                  <span className="text-[10px] font-mono text-emerald-400 uppercase">
                    {viewed.status === 'in_match' ? '● IN BATTLE' : '● ONLINE'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Inline Edit Profile Form (when editing own profile) */}
          {editing && isOwnProfile ? (
            <form onSubmit={handleSaveProfile} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0c101e]">
              <div className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
                Edit Your Public Profile
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400 mb-1">
                    <span>Player Name</span>
                    {nameIsLocked && (
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Lock className="w-2.5 h-2.5" />
                        Locked
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    disabled={nameIsLocked}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-[3px] border outline-none text-xs ${
                      nameIsLocked
                        ? 'bg-slate-900/60 border-white/10 text-slate-400 cursor-not-allowed'
                        : 'bg-[#070a14] border-white/15 focus:border-amber-400 text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Guild Name
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={editGuild}
                    onChange={(e) => setEditGuild(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Language
                  </label>
                  <select
                    value={editLang}
                    onChange={(e) => setEditLang(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none text-xs text-white"
                  >
                    {LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Battle Role
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as PlayRole)}
                    className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none text-xs text-white"
                  >
                    {PLAY_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                  Signature / Bio ({editBio.length}/120)
                </label>
                <textarea
                  rows={2}
                  maxLength={120}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#070a14] border border-white/15 focus:border-amber-400 outline-none text-xs text-white resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-[4px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </form>
          ) : (
            <div className="flex-1 overflow-y-auto flex flex-col">
              {/* Battle Royale Emblem Row (Matches Screenshot 1) */}
              <div className="px-3.5 py-3 bg-[#101526] border-b border-white/10">
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 mb-2 flex items-center justify-between">
                  <span>⇄ BATTLE ROYALE</span>
                  <span className="text-amber-300">SEASON 54</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-[4px] bg-[#0a0e1a] border border-amber-400/25">
                    <Trophy className="w-6 h-6 text-amber-400 mx-auto mb-1" />
                    <div className="font-mono text-xs font-black text-amber-200 tabular-nums">
                      {viewed.rankPoints}
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase">{viewed.rankTier}</div>
                  </div>
                  <div className="p-2 rounded-[4px] bg-[#0a0e1a] border border-rose-400/25">
                    <Award className="w-6 h-6 text-rose-400 mx-auto mb-1" />
                    <div className="font-mono text-xs font-black text-rose-200 tabular-nums">
                      {viewed.totalKills}
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase">PVP KILLS</div>
                  </div>
                  <div className="p-2 rounded-[4px] bg-[#0a0e1a] border border-sky-400/25">
                    <Swords className="w-6 h-6 text-sky-400 mx-auto mb-1" />
                    <div className="font-mono text-xs font-black text-sky-200 uppercase">
                      {viewed.playRole}
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase">ROLE</div>
                  </div>
                </div>
              </div>

              {/* Bio / Signature Bar */}
              <div className="px-3.5 py-2.5 bg-[#090d18] border-b border-white/10 font-mono text-xs text-slate-200">
                [{viewed.bio || 'No signature set yet.'}]
              </div>

              {/* Tab-Specific Lower Content */}
              <div className="p-3.5 flex-1">
                {tab === 'gallery' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      <span>Showcase Collection</span>
                      <span>Click to Preview 3D</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {showcaseList.map((outfit) => {
                        const isEquipped = outfit.id === activeOutfitId;
                        return (
                          <button
                            key={outfit.id}
                            type="button"
                            onClick={() => onPreviewOutfit(outfit)}
                            className={`group relative rounded-[4px] overflow-hidden border p-2 text-left transition-all cursor-pointer flex flex-col justify-between h-32 ${
                              isEquipped
                                ? 'border-amber-400 bg-gradient-to-b from-amber-500/20 to-[#0e1322]'
                                : 'border-white/12 bg-gradient-to-b from-[#171e35] to-[#0b0f1c] hover:border-amber-400/60'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className="w-5 h-5 rounded-[2px] border border-white/25"
                                style={{
                                  background: `linear-gradient(135deg, ${outfit.swatchPrimary}, ${outfit.swatchSecondary})`,
                                }}
                              />
                              <Sparkles className="w-3.5 h-3.5 text-amber-300/80" />
                            </div>
                            <div>
                              <div className="text-[10px] font-mono uppercase text-amber-300/90">
                                {outfit.category}
                              </div>
                              <div className="text-xs font-display font-bold text-white leading-tight line-clamp-2">
                                {outfit.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {tab === 'overview' && (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-[4px] bg-[#101627] border border-white/10">
                      <div className="text-[10px] font-mono uppercase text-slate-400">Rank Points</div>
                      <div className="font-mono text-lg font-black text-amber-300 tabular-nums">
                        {viewed.rankPoints.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-3 rounded-[4px] bg-[#101627] border border-white/10">
                      <div className="text-[10px] font-mono uppercase text-slate-400">Hospital PVP Kills</div>
                      <div className="font-mono text-lg font-black text-rose-300 tabular-nums">
                        {viewed.totalKills.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-3 rounded-[4px] bg-[#101627] border border-white/10">
                      <div className="text-[10px] font-mono uppercase text-slate-400">Profile Likes</div>
                      <div className="font-mono text-lg font-black text-sky-300 tabular-nums">
                        {viewed.likes.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-3 rounded-[4px] bg-[#101627] border border-white/10">
                      <div className="text-[10px] font-mono uppercase text-slate-400">Outfits Owned</div>
                      <div className="font-mono text-lg font-black text-emerald-300 tabular-nums">
                        {isOwnProfile ? economyProfile.ownedOutfits.length : Math.max(3, viewed.showcaseOutfits.length)}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'role' && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-400">
                      {isOwnProfile
                        ? 'Select your tactical combat role displayed on your public Battle Profile:'
                        : `${viewed.displayName}'s tactical role in Sakura Hospital PVP:`}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PLAY_ROLES.map((r) => {
                        const selected = viewed.playRole === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            disabled={!isOwnProfile}
                            onClick={() => void social.updateMyPublicProfile({ playRole: r })}
                            className={`px-3 py-2.5 rounded-[4px] border font-display text-xs font-bold uppercase tracking-wider text-left transition-colors ${
                              selected
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-[#101627] border-white/10 text-slate-300 hover:border-white/30'
                            } ${isOwnProfile ? 'cursor-pointer' : 'cursor-default'}`}
                          >
                            {r}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {tab === 'history' && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5" />
                      Recent Activity & Luck Royale Draws
                    </div>
                    {!isOwnProfile ? (
                      <div className="p-4 rounded-[4px] bg-[#101627] border border-white/10 text-xs text-slate-400">
                        Match & Royale history is private to the player. Total confirmed eliminations:{' '}
                        <span className="text-amber-300 font-bold">{viewed.totalKills}</span>.
                      </div>
                    ) : spinLogs.length === 0 ? (
                      <div className="p-4 rounded-[4px] bg-[#101627] border border-white/10 text-xs text-slate-400">
                        No Luck Royale spins recorded yet. Try your luck or drop into Hospital PVP!
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {spinLogs.slice(0, 6).map((log) => (
                          <div
                            key={log.spinId}
                            className="px-3 py-2 rounded-[4px] bg-[#101627] border border-white/10 flex items-center justify-between text-xs"
                          >
                            <span className="font-semibold text-slate-200 uppercase">
                              {log.bannerId} Royale ×{log.spinCount}
                            </span>
                            <span className="font-mono text-[11px] text-amber-300">
                              {log.currencyType === 'admin_free' ? 'ADMIN FREE' : `${log.cost} ${log.currencyType}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'honor' && (
                  <div className="space-y-3 p-3 rounded-[4px] bg-[#101627] border border-emerald-400/30">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold uppercase tracking-wider text-emerald-300">
                        Honor Score
                      </span>
                      <span className="font-mono text-xl font-black text-emerald-300 tabular-nums">
                        {viewed.honorScore}/100
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-300"
                        style={{ width: `${Math.max(0, Math.min(100, viewed.honorScore))}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Excellent combat sportsmanship! Players with 90+ Honor Score receive full Gold rewards (+150 Gold/Kill) in Sakura Hospital PVP and full World Chat & Friend Gift privileges.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
