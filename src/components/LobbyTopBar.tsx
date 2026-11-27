import {
  BookOpen,
  Crown,
  Infinity as InfinityIcon,
  LogIn,
  LogOut,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  Plus,
  Shield,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppMode } from '../types/arena';
import { getPrimeLevel, type PlayerEconomyProfile } from '../types/economy';
import { GameButton } from './GameButton';

interface LobbyTopBarProps {
  appMode: AppMode;
  onNavigate: (mode: AppMode) => void;
  user: User | null;
  authBusy: boolean;
  isAdmin: boolean;
  hasUnlimitedCurrency: boolean;
  profile: PlayerEconomyProfile;
  gameId: string;
  guildName: string;
  unreadMailCount: number;
  pendingRequestCount: number;
  friendsDrawerOpen: boolean;
  onOpenProfile: () => void;
  onToggleFriendsDrawer: () => void;
  onOpenMail: () => void;
  onOpenChat: () => void;
  beatEnabled: boolean;
  onToggleBeat: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenGraphics: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAdminPanel: () => void;
}

export function LobbyTopBar({
  appMode,
  onNavigate,
  user,
  authBusy,
  isAdmin,
  hasUnlimitedCurrency,
  profile,
  gameId,
  guildName,
  unreadMailCount,
  pendingRequestCount,
  friendsDrawerOpen,
  onOpenProfile,
  onToggleFriendsDrawer,
  onOpenMail,
  onOpenChat,
  beatEnabled,
  onToggleBeat,
  isFullscreen,
  onToggleFullscreen,
  onOpenGraphics,
  onSignIn,
  onSignOut,
  onOpenAdminPanel,
}: LobbyTopBarProps) {
  const prime = getPrimeLevel(profile.primePoints);
  const playerLevel = Math.min(99, 10 + Math.floor(profile.totalKills / 2) + prime.level * 5);

  const screenTitle =
    appMode === 'character'
      ? 'CHARACTER'
      : appMode === 'royale'
        ? 'LUCK ROYALE'
        : appMode === 'topup'
          ? 'TOP-UP'
          : appMode === 'studio'
            ? 'VAULT'
            : appMode === 'profile'
              ? 'PROFILE'
              : appMode === 'about'
                ? 'ABOUT PETALFALL'
                : null;

  return (
    <header
      className="fixed top-0 left-0 right-0 z-40 h-14 px-2.5 sm:px-5 flex items-center justify-between gap-2 bg-gradient-to-b from-black/55 via-black/25 to-transparent pointer-events-none select-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'calc(10px + env(safe-area-inset-left, 0px))',
        paddingRight: 'calc(10px + env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Left Zone: Clickable Translucent Roblox Player Pill + Currency Pills */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-0">
        <GameButton
          variant="glass"
          onClick={onOpenProfile}
          title={`Open Battle Profile · ID: ${gameId}`}
          className="group flex items-center gap-2 pr-2.5 sm:pr-3.5 pl-1 py-1 rounded-full text-left min-w-0"
        >
          <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/50 border border-white/60 flex items-center justify-center shrink-0 overflow-hidden">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Shield className="w-4 h-4 text-white" />
            )}
            <span className="absolute -bottom-0.5 right-0 px-1 rounded-full bg-white text-[#191919] text-[8px] font-mono font-black leading-tight">
              {playerLevel}
            </span>
          </div>

          <div className="leading-tight min-w-0 hidden xs:block sm:block">
            <div className="flex items-center gap-1">
              <span className="font-display text-xs font-bold tracking-wide text-white truncate max-w-[82px] sm:max-w-[130px]">
                {profile.displayName}
              </span>
              {isAdmin && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
            </div>
            <div className="flex items-center gap-1 text-[10px] text-white/75 font-mono">
              <span className="truncate max-w-[68px] hidden md:inline">{guildName || 'ELITE!ARMY'}</span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span>ID {gameId}</span>
            </div>
          </div>
        </GameButton>

        {/* Gold & Diamond Store Pills (Active for Admin; Coming Soon in Beta for regular users) */}
        {isAdmin ? (
          <>
            <GameButton
              variant="glass"
              onClick={() => onNavigate('royale')}
              title="Spend Gold Coins in Gold Royale"
              className="flex items-center gap-1.5 px-2.5 h-9 rounded-full whitespace-nowrap shrink-0"
            >
              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 border border-white/70 flex items-center justify-center text-[9px] font-black text-[#191919]">
                G
              </span>
              <span className="font-mono tabular-nums text-xs font-bold text-white flex items-center">
                {hasUnlimitedCurrency ? (
                  <InfinityIcon className="w-4 h-4 text-amber-300" />
                ) : (
                  profile.gold.toLocaleString()
                )}
              </span>
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => onNavigate('topup')}
              title="Top Up Diamonds & Game Tokens"
              className="group flex items-center gap-1.5 pl-2.5 pr-1 h-9 rounded-full whitespace-nowrap shrink-0"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                <polygon points="12,2 22,9 12,22 2,9" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
              </svg>
              <span className="font-mono tabular-nums text-xs font-bold text-white flex items-center">
                {hasUnlimitedCurrency ? (
                  <InfinityIcon className="w-4 h-4 text-sky-300" />
                ) : (
                  profile.diamonds.toLocaleString()
                )}
              </span>
              <span className="ml-0.5 w-6 h-6 rounded-full bg-white/85 group-hover:bg-white text-[#191919] flex items-center justify-center transition-colors">
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => onNavigate('topup')}
              title={`Prime VIP Level ${prime.level}`}
              className="hidden lg:flex items-center gap-1.5 px-3 h-9 rounded-full whitespace-nowrap shrink-0"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-mono tabular-nums text-xs font-bold text-white">
                PRIME {prime.level}
              </span>
            </GameButton>

            <GameButton
              variant="glass"
              onClick={onOpenAdminPanel}
              className="hidden xl:flex items-center gap-1.5 px-3 h-9 rounded-full text-amber-200 text-xs font-bold tracking-wide whitespace-nowrap shrink-0"
            >
              <InfinityIcon className="w-3.5 h-3.5" />
              <span>Admin</span>
            </GameButton>
          </>
        ) : (
          <div className="hidden sm:flex items-center gap-1.5 px-3 h-8 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[11px] font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0">
            <span>Beta Server</span>
          </div>
        )}
      </div>

      {/* Right Zone: Round Translucent Roblox Social Buttons (Friends, Mail, Chat, Beat) + Auth + Close */}
      <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
        {appMode === 'lobby' && (
          <>
            <div className="relative">
              <GameButton
                variant={friendsDrawerOpen ? 'active' : 'glass'}
                onClick={onToggleFriendsDrawer}
                aria-label="Friends & Add via Game ID"
                title="Friends & Add via Game ID"
                className="w-9 h-9 rounded-full flex items-center justify-center"
              >
                <Users className="w-4 h-4" />
              </GameButton>
              {pendingRequestCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white font-mono text-[9px] font-black flex items-center justify-center shadow pointer-events-none">
                  {pendingRequestCount}
                </span>
              )}
            </div>

            <div className="relative">
              <GameButton
                variant="glass"
                onClick={onOpenMail}
                aria-label="Mail Inbox & Rewards"
                title="Mail Inbox & Rewards"
                className="w-9 h-9 rounded-full flex items-center justify-center"
              >
                <Mail className="w-4 h-4" />
              </GameButton>
              {unreadMailCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white font-mono text-[9px] font-black flex items-center justify-center shadow pointer-events-none">
                  {unreadMailCount}
                </span>
              )}
            </div>

            <GameButton
              variant="glass"
              onClick={onOpenChat}
              aria-label="World Chat & Private Messages"
              title="World Chat & Private Messages"
              className="w-9 h-9 rounded-full flex items-center justify-center"
            >
              <MessageSquare className="w-4 h-4" />
            </GameButton>

            <GameButton
              variant={beatEnabled ? 'active' : 'glass'}
              onClick={onToggleBeat}
              aria-label={beatEnabled ? 'Mute Lobby Beat' : 'Play Lobby Beat'}
              title={beatEnabled ? 'Mute Lobby Beat' : 'Play Lobby Beat'}
              className="w-9 h-9 rounded-full flex items-center justify-center"
            >
              {beatEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => onNavigate('about')}
              aria-label="About PETALFALL & Game Guide"
              title="About PETALFALL & Game Guide"
              className="w-9 h-9 rounded-full flex items-center justify-center"
            >
              <BookOpen className="w-4 h-4" />
            </GameButton>
          </>
        )}

        <GameButton
          variant="glass"
          onClick={onOpenGraphics}
          aria-label="Graphics & FPS Settings"
          title="Graphics & FPS Settings"
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </GameButton>

        <GameButton
          variant={isFullscreen ? 'active' : 'glass'}
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Maximize Fullscreen Game Mode'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Maximize Fullscreen Game Mode'}
          className="flex items-center justify-center gap-1.5 w-9 sm:w-auto sm:px-3 h-9 rounded-full text-xs font-bold whitespace-nowrap"
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4 shrink-0" />
          ) : (
            <Maximize2 className="w-4 h-4 shrink-0" />
          )}
          <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Max'}</span>
        </GameButton>

        {user ? (
          <GameButton
            variant="glass"
            disabled={authBusy}
            onClick={onSignOut}
            title="Sign Out"
            className="flex items-center justify-center gap-1.5 w-9 sm:w-auto sm:px-3 h-9 rounded-full text-xs font-bold whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </GameButton>
        ) : (
          <GameButton
            variant="active"
            disabled={authBusy}
            onClick={onSignIn}
            className="flex items-center gap-1.5 px-3 h-9 rounded-full text-xs font-black tracking-wide whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{authBusy ? 'Signing In...' : 'Sign In'}</span>
            <span className="sm:hidden">{authBusy ? '...' : 'Login'}</span>
          </GameButton>
        )}

        {screenTitle && (
          <div className="flex items-center gap-2 pl-2 ml-0.5 border-l border-white/25">
            <span className="hidden sm:inline font-display text-xs sm:text-sm font-bold tracking-widest uppercase text-white whitespace-nowrap">
              {screenTitle}
            </span>
            <GameButton
              variant="glass"
              onClick={() => onNavigate('lobby')}
              aria-label="Back to Lobby"
              title="Back to Lobby"
              className="w-9 h-9 rounded-full flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </GameButton>
          </div>
        )}
      </div>
    </header>
  );
}


