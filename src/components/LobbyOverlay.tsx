import { useState } from 'react';
import {
  ChevronRight,
  Crosshair,
  Crown,
  Diamond,
  Eye,
  Globe,
  Lock,
  MessageSquare,
  Play,
  Shirt,
  ShoppingBag,
  Skull,
  Smile,
  Sparkles,
  Swords,
  UserRound,
  Users,
  Waves,
} from 'lucide-react';
import type { AnimationName, BodyType, EmoteName } from '../types/rig';
import { EMOTE_CATALOG } from '../types/rig';
import type { AppMode, CameraPerspective } from '../types/arena';
import {
  ALL_UNLOCKABLE_OUTFITS,
  ROYALE_BANNERS,
  type PlayerEconomyProfile,
} from '../types/economy';
import type { SocialPipelineController } from '../hooks/useSocialPipeline';
import { LobbyFriendsDrawer } from './LobbyFriendsDrawer';
import { GameButton } from './GameButton';

interface LobbyOverlayProps {
  profile: PlayerEconomyProfile;
  social: SocialPipelineController;
  isSignedIn: boolean;
  isAdmin: boolean;
  hasUnlimitedCurrency: boolean;
  bodyType: BodyType;
  activeOutfitName: string;
  activeAnimation: AnimationName;
  friendsDrawerOpen: boolean;
  onToggleFriendsDrawer: () => void;
  onOpenWorldChat: () => void;
  onOpenDirectChat: (targetUid: string) => void;
  onInspectProfile: (uid: string) => void;
  onOpenSendGift: (targetGameId: string) => void;
  onInviteToDeadSquad?: (friendUid: string, friendName: string) => void;
  deadSquadMemberUids?: string[];
  onSignIn: () => void;
  onToast: (msg: string) => void;
  onPlayLobbyEmote: (anim: AnimationName) => void;
  onNavigate: (mode: AppMode) => void;
  onOpenVaultTab: (tab: 'outfits' | 'items' | 'emotes') => void;
  onStartBattle: () => void;
  onStartDeadTdm: () => void;
  onStartVikiki: () => void;
  onStartMall: () => void;
  onStartSpellbound: () => void;
  lobbyPerspective: CameraPerspective;
  onChangeLobbyPerspective: (p: CameraPerspective) => void;
}

export function LobbyOverlay({
  profile,
  social,
  isSignedIn,
  isAdmin,
  hasUnlimitedCurrency,
  bodyType,
  activeOutfitName,
  activeAnimation,
  friendsDrawerOpen,
  onToggleFriendsDrawer,
  onOpenWorldChat,
  onOpenDirectChat,
  onInspectProfile,
  onOpenSendGift,
  onInviteToDeadSquad,
  deadSquadMemberUids,
  onSignIn,
  onToast,
  onPlayLobbyEmote,
  onNavigate,
  onOpenVaultTab,
  onStartBattle,
  onStartDeadTdm,
  onStartVikiki,
  onStartMall,
  onStartSpellbound,
  lobbyPerspective,
  onChangeLobbyPerspective,
}: LobbyOverlayProps) {
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const latestWorldMsg = social.globalMessages[social.globalMessages.length - 1] ?? null;

  const ownedEmoteList = EMOTE_CATALOG.filter(
    (e) => isAdmin || profile.ownedEmotes.includes(e.id),
  );

  const minPity = Math.min(
    profile.pityCosmic,
    profile.pityEmote,
    profile.pityGirls,
    profile.pityEvo,
  );

  const notifyComingSoon = (featureName: string) => {
    onToast(`${featureName} is Coming Soon! (Beta Release)`);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Subtle bottom vignette for clean contrast while keeping 3D character center-stage */}
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />

      {/* Left Vertical Compact Lobby Menu Rail */}
      <aside
        className="pointer-events-auto fixed top-12 lg:top-16 flex flex-col gap-1 lg:gap-1.5 w-[124px] md:w-[146px] lg:w-[170px] max-h-[calc(100dvh-100px)] overflow-y-auto pr-0.5"
        style={{ left: 'calc(8px + env(safe-area-inset-left, 0px))' }}
      >
        {/* CHARACTER (BOY / GIRL SELECTOR) — Always Unlocked in Beta */}
        <GameButton
          variant="glass"
          onClick={() => onNavigate('character')}
          title={`Character · ${bodyType === 'girl' ? 'Girl' : 'Boy'} · Player 456`}
          className="group flex items-center justify-between h-8 lg:h-9 px-2 lg:px-2.5 rounded-xl text-left border-emerald-300/70 shadow-[0_4px_14px_rgba(16,185,129,0.18)] shrink-0"
        >
          <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
            <div className="w-5 h-5 lg:w-6 lg:h-6 rounded-full bg-emerald-400/25 border border-emerald-300/60 text-emerald-200 flex items-center justify-center shrink-0">
              <UserRound className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
            </div>
            <span className="font-display text-[11px] lg:text-xs font-bold tracking-wide text-white uppercase leading-none truncate">
              Character
            </span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-white/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </GameButton>

        {/* LUCK ROYALE (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant="glass"
          onClick={() => (isAdmin ? onNavigate('royale') : notifyComingSoon('Luck Royale'))}
          title={isAdmin ? `${ROYALE_BANNERS.length} Events · Pity ${minPity}` : 'Luck Royale · Coming Soon'}
          className={`group flex items-center justify-between h-8 lg:h-9 px-2 lg:px-2.5 rounded-xl text-left shrink-0 ${
            isAdmin ? 'border-amber-300/65' : 'opacity-70 border-white/20'
          }`}
        >
          <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
            <div
              className={`w-5 h-5 lg:w-6 lg:h-6 rounded-full flex items-center justify-center shrink-0 ${
                isAdmin
                  ? 'bg-white/85 text-[#191919]'
                  : 'bg-white/10 border border-white/25 text-white/65'
              }`}
            >
              {isAdmin ? <Sparkles className="w-3 h-3 lg:w-3.5 lg:h-3.5" /> : <Lock className="w-2.5 h-2.5 lg:w-3 lg:h-3" />}
            </div>
            <span className="font-display text-[11px] lg:text-xs font-bold tracking-wide text-white uppercase leading-none truncate">
              Royale
            </span>
          </div>
          {isAdmin ? (
            <ChevronRight className="w-3.5 h-3.5 text-white/65 group-hover:translate-x-0.5 transition-transform shrink-0" />
          ) : (
            <span className="text-[8px] font-mono font-bold uppercase text-amber-300/90 shrink-0">
              Soon
            </span>
          )}
        </GameButton>

        {/* VAULT / INVENTORY (Available to all signed-in players for Default + Gifted Outfits & Emotes) */}
        <GameButton
          variant="glass"
          onClick={() => onOpenVaultTab('outfits')}
          title={
            isAdmin
              ? `${profile.ownedOutfits.length}/${ALL_UNLOCKABLE_OUTFITS.length} Outfits`
              : `${profile.ownedOutfits.length} Owned Outfit${profile.ownedOutfits.length === 1 ? '' : 's'}`
          }
          className="group flex items-center justify-between h-8 lg:h-9 px-2 lg:px-2.5 rounded-xl text-left shrink-0"
        >
          <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
            <div className="w-5 h-5 lg:w-6 lg:h-6 rounded-full bg-white/15 border border-white/30 text-amber-200 flex items-center justify-center shrink-0">
              <Shirt className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
            </div>
            <span className="font-display text-[11px] lg:text-xs font-bold tracking-wide text-white uppercase leading-none truncate">
              Vault
            </span>
          </div>
          <span className="text-[9px] font-mono tabular-nums text-white/75 shrink-0 hidden lg:inline">
            {isAdmin
              ? `${profile.ownedOutfits.length}/${ALL_UNLOCKABLE_OUTFITS.length}`
              : `${profile.ownedOutfits.length}`}
          </span>
        </GameButton>

        {/* TOP-UP / STORE (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant="glass"
          onClick={() => (isAdmin ? onNavigate('topup') : notifyComingSoon('Top-Up Store'))}
          title={isAdmin ? (hasUnlimitedCurrency ? 'Admin ∞ Active' : 'Diamonds & VIP') : 'Top-Up · Coming Soon'}
          className={`group flex items-center justify-between h-8 lg:h-9 px-2 lg:px-2.5 rounded-xl text-left shrink-0 ${
            isAdmin ? '' : 'opacity-70 border-white/20'
          }`}
        >
          <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
            <div className="w-5 h-5 lg:w-6 lg:h-6 rounded-full bg-white/15 border border-white/30 text-sky-300 flex items-center justify-center shrink-0">
              {isAdmin ? <Diamond className="w-3 h-3 lg:w-3.5 lg:h-3.5" /> : <Lock className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-white/75" />}
            </div>
            <span className="font-display text-[11px] lg:text-xs font-bold tracking-wide text-white uppercase leading-none truncate">
              Top-Up
            </span>
          </div>
          {isAdmin ? (
            <ChevronRight className="w-3.5 h-3.5 text-white/55 group-hover:text-white transition-colors shrink-0" />
          ) : (
            <span className="text-[8px] font-mono font-bold uppercase text-amber-300/90 shrink-0">
              Soon
            </span>
          )}
        </GameButton>

        {/* WEAPONS (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant="glass"
          onClick={() => (isAdmin ? onOpenVaultTab('items') : notifyComingSoon('Weapons Armory'))}
          title={isAdmin ? 'MED-50 · AMP-10' : 'Weapons · Coming Soon'}
          className={`group flex items-center justify-between h-8 lg:h-9 px-2 lg:px-2.5 rounded-xl text-left shrink-0 ${
            isAdmin ? '' : 'opacity-70 border-white/20'
          }`}
        >
          <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
            <div className="w-5 h-5 lg:w-6 lg:h-6 rounded-full bg-white/15 border border-white/30 text-white/80 flex items-center justify-center shrink-0">
              {isAdmin ? <Swords className="w-3 h-3 lg:w-3.5 lg:h-3.5" /> : <Lock className="w-2.5 h-2.5 lg:w-3 lg:h-3" />}
            </div>
            <span className="font-display text-[11px] lg:text-xs font-bold tracking-wide text-white uppercase leading-none truncate">
              Weapons
            </span>
          </div>
          {isAdmin ? (
            <ChevronRight className="w-3.5 h-3.5 text-white/55 group-hover:text-white transition-colors shrink-0" />
          ) : (
            <span className="text-[8px] font-mono font-bold uppercase text-amber-300/90 shrink-0">
              Soon
            </span>
          )}
        </GameButton>

        {/* QUICK EMOTES (Admin or Players with Gifted Emotes) */}
        {(isAdmin || (isSignedIn && ownedEmoteList.length > 0)) && (
          <GameButton
            variant={emoteWheelOpen ? 'active' : 'glass'}
            onClick={() => setEmoteWheelOpen((o) => !o)}
            title={`${ownedEmoteList.length} Emotes Unlocked`}
            className="group flex items-center justify-between h-8 lg:h-9 px-2 lg:px-2.5 rounded-xl text-left shrink-0"
          >
            <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
              <div
                className={`w-5 h-5 lg:w-6 lg:h-6 rounded-full border flex items-center justify-center shrink-0 ${
                  emoteWheelOpen
                    ? 'bg-[#191919]/15 border-[#191919]/30 text-[#191919]'
                    : 'bg-white/15 border-white/30 text-white/80'
                }`}
              >
                <Smile className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
              </div>
              <span className="font-display text-[11px] lg:text-xs font-bold tracking-wide uppercase leading-none truncate">
                Emotes
              </span>
            </div>
            <ChevronRight
              className={`w-3.5 h-3.5 transition-transform shrink-0 ${
                emoteWheelOpen ? 'rotate-90' : 'opacity-65'
              }`}
            />
          </GameButton>
        )}

        {/* Expandable Emote Pill Tray (Admin or Players with Gifted Emotes) */}
        {(isAdmin || (isSignedIn && ownedEmoteList.length > 0)) && emoteWheelOpen && (
          <div className="p-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/35 grid grid-cols-1 gap-1 max-h-28 overflow-y-auto shadow-xl">
            <GameButton
              variant={activeAnimation === 'idle' ? 'active' : 'glass'}
              onClick={() => onPlayLobbyEmote('idle')}
              className="px-2 py-1 rounded-lg text-[10px] font-bold text-left truncate"
            >
              Stand Ready
            </GameButton>
            {ownedEmoteList.map((em) => (
              <GameButton
                key={em.id}
                variant={activeAnimation === em.id ? 'active' : 'glass'}
                onClick={() => onPlayLobbyEmote(em.id as EmoteName)}
                className="px-2 py-1 rounded-lg text-[10px] font-bold text-left truncate"
              >
                {em.label}
              </GameButton>
            ))}
          </div>
        )}
      </aside>

      {/* Right-Side Collapsible Friends & Add-by-Game-ID Drawer */}
      <LobbyFriendsDrawer
        social={social}
        isSignedIn={isSignedIn}
        isAdmin={isAdmin}
        expanded={friendsDrawerOpen}
        onToggleExpanded={onToggleFriendsDrawer}
        onOpenDirectChat={onOpenDirectChat}
        onInspectProfile={onInspectProfile}
        onOpenSendGift={onOpenSendGift}
        onInviteToDeadSquad={onInviteToDeadSquad}
        deadSquadMemberUids={deadSquadMemberUids}
        onSignIn={onSignIn}
        onToast={onToast}
      />

      {/* Bottom-Left Stack: Compact [World] Chat Ticker + Desktop Loadout Strip */}
      <div
        className="pointer-events-auto fixed flex flex-col gap-1.5 max-w-[calc(100vw-184px)] lg:max-w-[calc(100vw-260px)]"
        style={{
          left: 'calc(8px + env(safe-area-inset-left, 0px))',
          bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="flex items-center gap-1">
          <GameButton
            variant="glass"
            onClick={onOpenWorldChat}
            className="flex items-center gap-1.5 px-2.5 h-7 lg:h-8 rounded-full text-left max-w-[185px] sm:max-w-[235px] lg:max-w-[320px] min-w-0"
          >
            <Globe className="w-3.5 h-3.5 text-white/85 shrink-0" />
            <span className="text-[10px] font-bold text-white shrink-0">[Global]</span>
            <span className="text-[11px] text-white/85 truncate">
              {latestWorldMsg
                ? `${latestWorldMsg.senderName}: ${latestWorldMsg.text}`
                : 'To chat click here...'}
            </span>
          </GameButton>

          <GameButton
            variant="glass"
            onClick={() => onOpenDirectChat(social.friends[0]?.friendUid ?? '')}
            title="Open Private Whisper Messages"
            className="h-7 lg:h-8 px-2 lg:px-2.5 rounded-full text-[10px] lg:text-[11px] font-bold tracking-wide flex items-center gap-1 shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Private</span>
          </GameButton>
        </div>

        {/* Active Loadout Strip (Large Desktop Only so mobile/tablet stay uncluttered) */}
        <div className="hidden xl:flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-black/35 backdrop-blur-[3px] border border-white/35 w-fit">
          <div className="text-[11px] leading-tight">
            <span className="text-[9px] font-mono uppercase tracking-wider text-white/60 mr-1.5">
              Outfit
            </span>
            <span className="font-display font-bold text-white">{activeOutfitName}</span>
          </div>
          <span className="h-3.5 w-px bg-white/25" aria-hidden="true" />
          <div className="text-[11px] leading-tight">
            <span className="text-[9px] font-mono uppercase tracking-wider text-white/60 mr-1.5">
              ID
            </span>
            <span className="font-mono tabular-nums font-bold text-amber-300">
              {social.myPublicProfile.gameId}
            </span>
          </div>
          {isAdmin ? (
            <>
              <span className="h-3.5 w-px bg-white/25" aria-hidden="true" />
              <div className="flex items-center gap-1 text-[11px] font-bold text-amber-300">
                <Crown className="w-3 h-3" />
                <span>Admin</span>
              </div>
            </>
          ) : (
            <>
              <span className="h-3.5 w-px bg-white/25" aria-hidden="true" />
              <div className="text-[10px] font-mono font-bold text-emerald-300">BETA</div>
            </>
          )}
        </div>
      </div>

      {/* Bottom-Right Compact Launch Dock: Perspective Toggle + /DEAD TDM + START */}
      <div
        className="pointer-events-auto fixed flex flex-col items-end gap-1.5 w-[158px] md:w-[182px] lg:w-[214px]"
        style={{
          right: 'calc(8px + env(safe-area-inset-right, 0px))',
          bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="hidden lg:flex items-center justify-between w-full px-1 text-[10px]">
          <span className="font-display font-bold tracking-wider uppercase text-white/90">
            Sakura Live
          </span>
          <span className="font-mono text-[10px] text-emerald-300 flex items-center gap-1">
            <Users className="w-3 h-3" />
            Max 15 / Area
          </span>
        </div>

        <GameButton
          variant={lobbyPerspective === 'fpp' ? 'active' : 'glass'}
          onClick={() =>
            onChangeLobbyPerspective(lobbyPerspective === 'tpp' ? 'fpp' : 'tpp')
          }
          title="Switch between Third Person (TPP) and First Person (FPP)"
          className="w-full flex items-center justify-center gap-1.5 h-7 lg:h-8 px-2.5 rounded-full text-[10px] lg:text-[11px] font-bold"
        >
          {lobbyPerspective === 'fpp' ? (
            <Crosshair className="w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0" />
          ) : (
            <Eye className="w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0" />
          )}
          <span className="truncate">
            {lobbyPerspective === 'fpp' ? 'First Person (FPP)' : 'Third Person (TPP)'}
          </span>
        </GameButton>

        {/* /SPELLBOUND Voice-Controlled 1v1 Magic Arena (Admin Only) */}
        {isAdmin && (
          <GameButton
            variant="glass"
            onClick={onStartSpellbound}
            className="w-full h-8 lg:h-9 px-3 rounded-full font-display text-[10px] lg:text-xs font-black tracking-[0.08em] uppercase flex items-center justify-center gap-1.5 border border-amber-400/80 bg-indigo-950/90 hover:bg-indigo-900 text-amber-200 shadow-[0_4px_16px_rgba(245,158,11,0.32)]"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">/SPELLBOUND · VOICE 1V1</span>
          </GameButton>
        )}

        {/* /MALL Sakura Grand Mall (Indian Rupees Shopping + Cashier Job) */}
        <GameButton
          variant="glass"
          onClick={onStartMall}
          className="w-full h-8 lg:h-9 px-3 rounded-full font-display text-[10px] lg:text-xs font-black tracking-[0.08em] uppercase flex items-center justify-center gap-1.5 border border-pink-300/75 bg-pink-950/80 hover:bg-pink-900/90 text-pink-100 shadow-[0_4px_16px_rgba(236,72,153,0.35)]"
        >
          <ShoppingBag className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">/MALL · GRAND MALL (₹)</span>
        </GameButton>

        {/* /VIKIKI 1.6 km Japanese Coastal Open World Entry (Admin Only) */}
        {isAdmin && (
          <GameButton
            variant="glass"
            onClick={onStartVikiki}
            className="w-full h-8 lg:h-9 px-3 rounded-full font-display text-[10px] lg:text-xs font-black tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 border border-sky-300/70 bg-sky-950/75 hover:bg-sky-900/85 text-sky-100 shadow-[0_4px_16px_rgba(14,165,233,0.32)]"
          >
            <Waves className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="truncate">/VIKIKI · COAST CITY</span>
          </GameButton>
        )}

        {/* /DEAD Abandoned Broken Hospital 40-Kill Horror TDM Entry */}
        <GameButton
          variant="danger"
          onClick={onStartDeadTdm}
          className="w-full h-8 lg:h-9 px-3 rounded-full font-display text-[10px] lg:text-xs font-black tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 border border-red-400/65 bg-red-950/80 hover:bg-red-900/90 text-red-100 shadow-[0_4px_16px_rgba(220,38,38,0.34)]"
        >
          <Skull className="w-3.5 h-3.5 text-red-300 shrink-0" />
          <span className="truncate">
            {deadSquadMemberUids && deadSquadMemberUids.length > 1
              ? `/DEAD · SQUAD ${deadSquadMemberUids.length}/4`
              : '/DEAD · 40-KILL TDM'}
          </span>
        </GameButton>

        {/* Dominant Clean START Pill Button */}
        <GameButton
          variant="active"
          onClick={onStartBattle}
          className="w-full h-9 lg:h-11 px-4 rounded-full font-display text-sm lg:text-lg font-black tracking-[0.14em] uppercase flex items-center justify-center gap-2 shadow-[0_6px_22px_rgba(255,255,255,0.24)]"
        >
          <Play className="w-4 h-4 lg:w-5 lg:h-5 fill-current" />
          <span>START</span>
        </GameButton>
      </div>
    </div>
  );
}

