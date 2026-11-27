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
  Skull,
  Smile,
  Sparkles,
  Swords,
  UserRound,
  Users,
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
  onSignIn: () => void;
  onToast: (msg: string) => void;
  onPlayLobbyEmote: (anim: AnimationName) => void;
  onNavigate: (mode: AppMode) => void;
  onOpenVaultTab: (tab: 'outfits' | 'items' | 'emotes') => void;
  onStartBattle: () => void;
  onStartDeadTdm: () => void;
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
  onSignIn,
  onToast,
  onPlayLobbyEmote,
  onNavigate,
  onOpenVaultTab,
  onStartBattle,
  onStartDeadTdm,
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
      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />

      {/* Left Vertical Translucent Lobby Menu Rail */}
      <aside
        className="pointer-events-auto fixed top-16 sm:top-20 flex flex-col gap-2 w-40 sm:w-52"
        style={{ left: 'calc(10px + env(safe-area-inset-left, 0px))' }}
      >
        {/* CHARACTER (BOY / GIRL SELECTOR) — Always Unlocked in Beta */}
        <GameButton
          variant="glass"
          onClick={() => onNavigate('character')}
          className="group flex items-center justify-between px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-2xl text-left border-emerald-300/75 shadow-[0_6px_20px_rgba(16,185,129,0.2)]"
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-emerald-400/25 border border-emerald-300/60 text-emerald-200 flex items-center justify-center shrink-0">
              <UserRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-white uppercase leading-tight truncate">
                Character
              </div>
              <div className="text-[10px] text-emerald-200/85 font-mono truncate hidden sm:block">
                {bodyType === 'girl' ? 'Girl · Player 456' : 'Boy · Player 456'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-white/75 group-hover:translate-x-0.5 transition-transform shrink-0 hidden sm:block" />
        </GameButton>

        {/* LUCK ROYALE (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant="glass"
          onClick={() => (isAdmin ? onNavigate('royale') : notifyComingSoon('Luck Royale'))}
          className={`group flex items-center justify-between px-2.5 sm:px-3 py-2 rounded-2xl text-left ${
            isAdmin ? 'border-amber-300/70' : 'opacity-75 border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                isAdmin
                  ? 'bg-white/85 text-[#191919]'
                  : 'bg-white/10 border border-white/25 text-white/65'
              }`}
            >
              {isAdmin ? <Sparkles className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-white uppercase leading-tight truncate">
                Luck Royale
              </div>
              <div className="text-[10px] font-mono truncate hidden sm:block text-amber-300/85">
                {isAdmin ? `${ROYALE_BANNERS.length} Events · Pity ${minPity}` : 'Coming Soon'}
              </div>
            </div>
          </div>
          {isAdmin ? (
            <ChevronRight className="w-4 h-4 text-white/75 group-hover:translate-x-0.5 transition-transform shrink-0 hidden sm:block" />
          ) : (
            <span className="text-[9px] font-mono font-bold uppercase text-amber-300 sm:hidden">
              Soon
            </span>
          )}
        </GameButton>

        {/* VAULT / INVENTORY (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant="glass"
          onClick={() => (isAdmin ? onOpenVaultTab('outfits') : notifyComingSoon('Vault'))}
          className={`group flex items-center justify-between px-2.5 sm:px-3 py-2 rounded-2xl text-left ${
            isAdmin ? '' : 'opacity-75 border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-white/15 border border-white/35 text-white/80 flex items-center justify-center shrink-0">
              {isAdmin ? <Shirt className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-white uppercase leading-tight truncate">
                Vault
              </div>
              <div
                className={`text-[10px] font-mono truncate hidden sm:block ${
                  isAdmin ? 'text-white/70' : 'text-amber-300/85'
                }`}
              >
                {isAdmin ? `${profile.ownedOutfits.length}/${ALL_UNLOCKABLE_OUTFITS.length} Outfits` : 'Coming Soon'}
              </div>
            </div>
          </div>
          {isAdmin ? (
            <ChevronRight className="w-4 h-4 text-white/60 group-hover:text-white transition-colors shrink-0 hidden sm:block" />
          ) : (
            <span className="text-[9px] font-mono font-bold uppercase text-amber-300 sm:hidden">
              Soon
            </span>
          )}
        </GameButton>

        {/* TOP-UP / STORE (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant="glass"
          onClick={() => (isAdmin ? onNavigate('topup') : notifyComingSoon('Top-Up Store'))}
          className={`group flex items-center justify-between px-2.5 sm:px-3 py-2 rounded-2xl text-left ${
            isAdmin ? '' : 'opacity-75 border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-white/15 border border-white/35 text-sky-300 flex items-center justify-center shrink-0">
              {isAdmin ? <Diamond className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5 text-white/75" />}
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-white uppercase leading-tight truncate">
                Top-Up
              </div>
              <div
                className={`text-[10px] font-mono truncate hidden sm:block ${
                  isAdmin ? 'text-white/70' : 'text-amber-300/85'
                }`}
              >
                {isAdmin ? (hasUnlimitedCurrency ? 'Admin ∞ Active' : 'Diamonds & VIP') : 'Coming Soon'}
              </div>
            </div>
          </div>
          {isAdmin ? (
            <ChevronRight className="w-4 h-4 text-white/60 group-hover:text-white transition-colors shrink-0 hidden sm:block" />
          ) : (
            <span className="text-[9px] font-mono font-bold uppercase text-amber-300 sm:hidden">
              Soon
            </span>
          )}
        </GameButton>

        {/* WEAPONS (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant="glass"
          onClick={() => (isAdmin ? onOpenVaultTab('items') : notifyComingSoon('Weapons Armory'))}
          className={`group flex items-center justify-between px-2.5 sm:px-3 py-2 rounded-2xl text-left ${
            isAdmin ? '' : 'opacity-75 border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-white/15 border border-white/35 text-white/80 flex items-center justify-center shrink-0">
              {isAdmin ? <Swords className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-white uppercase leading-tight truncate">
                Weapons
              </div>
              <div
                className={`text-[10px] font-mono truncate hidden sm:block ${
                  isAdmin ? 'text-white/70' : 'text-amber-300/85'
                }`}
              >
                {isAdmin ? 'MED-50 · AMP-10' : 'Coming Soon'}
              </div>
            </div>
          </div>
          {isAdmin ? (
            <ChevronRight className="w-4 h-4 text-white/60 group-hover:text-white transition-colors shrink-0 hidden sm:block" />
          ) : (
            <span className="text-[9px] font-mono font-bold uppercase text-amber-300 sm:hidden">
              Soon
            </span>
          )}
        </GameButton>

        {/* QUICK EMOTES (Admin Active / Beta Coming Soon) */}
        <GameButton
          variant={isAdmin && emoteWheelOpen ? 'active' : 'glass'}
          onClick={() => {
            if (isAdmin) {
              setEmoteWheelOpen((o) => !o);
            } else {
              notifyComingSoon('Emotes');
            }
          }}
          className={`group flex items-center justify-between px-2.5 sm:px-3 py-2 rounded-2xl text-left ${
            isAdmin ? '' : 'opacity-75 border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${
                isAdmin && emoteWheelOpen
                  ? 'bg-[#191919]/15 border-[#191919]/30 text-[#191919]'
                  : 'bg-white/15 border-white/35 text-white/80'
              }`}
            >
              {isAdmin ? <Smile className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wide uppercase leading-tight truncate">
                Emotes
              </div>
              <div
                className={`text-[10px] font-mono truncate hidden sm:block ${
                  isAdmin
                    ? emoteWheelOpen
                      ? 'text-[#191919]/75'
                      : 'text-white/70'
                    : 'text-amber-300/85'
                }`}
              >
                {isAdmin ? `${ownedEmoteList.length} Unlocked` : 'Coming Soon'}
              </div>
            </div>
          </div>
          {isAdmin ? (
            <ChevronRight
              className={`w-4 h-4 transition-transform shrink-0 hidden sm:block ${
                emoteWheelOpen ? 'rotate-90' : 'opacity-65'
              }`}
            />
          ) : (
            <span className="text-[9px] font-mono font-bold uppercase text-amber-300 sm:hidden">
              Soon
            </span>
          )}
        </GameButton>

        {/* Expandable Emote Pill Tray (Admin Only in Beta) */}
        {isAdmin && emoteWheelOpen && (
          <div className="p-2 rounded-2xl bg-black/55 backdrop-blur-md border border-white/40 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto shadow-xl">
            <GameButton
              variant={activeAnimation === 'idle' ? 'active' : 'glass'}
              onClick={() => onPlayLobbyEmote('idle')}
              className="px-2.5 py-1.5 rounded-full text-[11px] font-bold text-left truncate"
            >
              Stand Ready
            </GameButton>
            {ownedEmoteList.map((em) => (
              <GameButton
                key={em.id}
                variant={activeAnimation === em.id ? 'active' : 'glass'}
                onClick={() => onPlayLobbyEmote(em.id as EmoteName)}
                className="px-2.5 py-1.5 rounded-full text-[11px] font-bold text-left truncate"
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
        onSignIn={onSignIn}
        onToast={onToast}
      />

      {/* Bottom-Left Stack: [World] Translucent Glass Chat Ticker + Active Loadout Pill */}
      <div
        className="pointer-events-auto fixed flex flex-col gap-2 max-w-[calc(100vw-190px)] sm:max-w-[calc(100vw-300px)]"
        style={{
          left: 'calc(10px + env(safe-area-inset-left, 0px))',
          bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="flex items-center gap-1.5">
          <GameButton
            variant="glass"
            onClick={onOpenWorldChat}
            className="flex items-center gap-2 px-3 h-10 rounded-full text-left max-w-[230px] sm:max-w-[380px] min-w-0"
          >
            <Globe className="w-4 h-4 text-white shrink-0" />
            <span className="text-[11px] font-mono text-amber-300 font-bold shrink-0">[World]</span>
            <span className="text-xs text-white/95 truncate">
              {latestWorldMsg
                ? `${latestWorldMsg.senderName}: ${latestWorldMsg.text}`
                : 'Tap to open World Chat...'}
            </span>
          </GameButton>

          <GameButton
            variant="glass"
            onClick={() => onOpenDirectChat(social.friends[0]?.friendUid ?? '')}
            title="Open Private 1-on-1 Direct Messages"
            className="h-10 px-3 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1 shrink-0"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline">DM</span>
          </GameButton>
        </div>

        {/* Active Loadout Strip (Desktop / Tablet) */}
        <div className="hidden md:flex items-center gap-3 px-4 py-2 rounded-full bg-black/35 backdrop-blur-[3px] border border-white/40 w-fit">
          <div className="text-xs leading-tight">
            <div className="text-[9px] font-mono uppercase tracking-wider text-white/65">
              Outfit
            </div>
            <div className="font-display font-bold text-white">{activeOutfitName}</div>
          </div>
          <span className="h-5 w-px bg-white/25" aria-hidden="true" />
          <div className="text-xs leading-tight">
            <div className="text-[9px] font-mono uppercase tracking-wider text-white/65">
              Game ID
            </div>
            <div className="font-mono tabular-nums font-bold text-amber-300">
              {social.myPublicProfile.gameId}
            </div>
          </div>
          {isAdmin ? (
            <>
              <span className="h-5 w-px bg-white/25" aria-hidden="true" />
              <div className="flex items-center gap-1 text-xs font-bold text-amber-300">
                <Crown className="w-3.5 h-3.5" />
                <span>Admin</span>
              </div>
            </>
          ) : (
            <>
              <span className="h-5 w-px bg-white/25" aria-hidden="true" />
              <div className="text-xs font-mono font-bold text-emerald-300">BETA</div>
            </>
          )}
        </div>
      </div>

      {/* Bottom-Right Live Server Info + START Button */}
      <div
        className="pointer-events-auto fixed flex flex-col items-end gap-2 w-44 sm:w-64"
        style={{
          right: 'calc(10px + env(safe-area-inset-right, 0px))',
          bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="w-full p-2 rounded-2xl bg-black/35 backdrop-blur-[3px] border border-white/45 space-y-1.5">
          <div className="hidden sm:flex items-center justify-between text-xs px-1">
            <span className="font-display font-bold tracking-wider uppercase text-white">
              Sakura Live
            </span>
            <span className="font-mono text-[10px] text-emerald-300 flex items-center gap-1">
              <Users className="w-3 h-3" />
              Max 15 / Area
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            <GameButton
              variant={lobbyPerspective === 'fpp' ? 'active' : 'glass'}
              onClick={() =>
                onChangeLobbyPerspective(lobbyPerspective === 'tpp' ? 'fpp' : 'tpp')
              }
              className="flex items-center justify-center gap-1.5 h-8 rounded-full text-[11px] font-bold"
            >
              {lobbyPerspective === 'fpp' ? (
                <Crosshair className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>{lobbyPerspective === 'fpp' ? 'First Person (FPP)' : 'Third Person (TPP)'}</span>
            </GameButton>
          </div>
        </div>

        {/* /DEAD Abandoned Broken Hospital 40-Kill Horror TDM Entry */}
        <GameButton
          variant="danger"
          onClick={onStartDeadTdm}
          className="w-full h-10 sm:h-11 px-4 rounded-full font-display text-xs sm:text-sm font-black tracking-[0.12em] uppercase flex items-center justify-center gap-2 border border-red-400/65 bg-red-950/80 hover:bg-red-900/90 text-red-100 shadow-[0_6px_22px_rgba(220,38,38,0.38)]"
        >
          <Skull className="w-4 h-4 text-red-300 shrink-0" />
          <span className="truncate">/DEAD · 40-KILL TDM</span>
        </GameButton>

        {/* High-Visibility START Pill Button */}
        <GameButton
          variant="active"
          onClick={onStartBattle}
          className="w-full h-12 sm:h-14 px-5 rounded-full font-display text-lg sm:text-2xl font-black tracking-[0.14em] uppercase flex items-center justify-center gap-2.5 shadow-[0_8px_28px_rgba(255,255,255,0.28)]"
        >
          <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
          <span>START</span>
        </GameButton>
      </div>
    </div>
  );
}

