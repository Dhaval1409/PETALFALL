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
  Moon,
  Plus,
  Shield,
  SlidersHorizontal,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppMode } from '../types/arena';
import { getPrimeLevel, type PlayerEconomyProfile } from '../types/economy';
import { evaluateDayNightState, type TimeOfDayMode } from '../three/dayNightCycle';
import { GameButton } from './GameButton';

interface LobbyTopBarProps {
  appMode: AppMode;
  onNavigate: (mode: AppMode) => void;
  user: User | null;
  isGuest?: boolean;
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
  timeOfDayMode: TimeOfDayMode;
  onCycleTimeOfDay: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onExitGuest?: () => void;
  onOpenAdminPanel: () => void;
}

export function LobbyTopBar({
  appMode,
  onNavigate,
  user,
  isGuest = false,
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
  timeOfDayMode,
  onCycleTimeOfDay,
  onSignIn,
  onSignOut,
  onExitGuest,
  onOpenAdminPanel,
}: LobbyTopBarProps) {
  const prime = getPrimeLevel(profile.primePoints);
  const playerLevel = Math.min(99, 10 + Math.floor(profile.totalKills / 2) + prime.level * 5);
  const dnNow = evaluateDayNightState(timeOfDayMode);
  const timeLabel =
    timeOfDayMode === 'auto'
      ? `Auto · ${dnNow.phaseLabel}`
      : timeOfDayMode === 'day'
        ? 'Day'
        : 'Night';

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
      className="fixed top-0 left-0 right-0 z-40 h-11 lg:h-13 px-2 sm:px-3 lg:px-5 flex items-center justify-between gap-1.5 bg-gradient-to-b from-black/55 via-black/20 to-transparent pointer-events-none select-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'calc(8px + env(safe-area-inset-left, 0px))',
        paddingRight: 'calc(8px + env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Left Zone: Compact Translucent Player Pill + Currency Pills */}
      <div className="pointer-events-auto flex items-center gap-1 lg:gap-1.5 min-w-0">
        <GameButton
          variant="glass"
          onClick={onOpenProfile}
          title={`Open Battle Profile · ID: ${gameId}`}
          className="group flex items-center gap-1.5 pr-2 lg:pr-3 pl-0.5 py-0.5 rounded-full text-left shrink-0 overflow-hidden max-w-[126px] sm:max-w-[152px] lg:max-w-[205px]"
        >
          <div className="relative w-7 h-7 lg:w-8 lg:h-8 rounded-full bg-black/50 border border-white/60 flex items-center justify-center shrink-0 overflow-hidden">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Shield className="w-3.5 h-3.5 text-white" />
            )}
            <span className="absolute -bottom-0.5 right-0 px-1 rounded-full bg-white text-[#191919] text-[7px] font-mono font-black leading-tight">
              {playerLevel}
            </span>
          </div>

          <div className="leading-tight min-w-0 overflow-hidden">
            <div className="flex items-center gap-1 min-w-0">
              <span className="font-display text-[11px] lg:text-xs font-bold tracking-wide text-white truncate">
                {profile.displayName}
              </span>
              {isAdmin && <Crown className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-amber-300 shrink-0" />}
            </div>
            <div className="flex items-center gap-1 text-[9px] lg:text-[10px] text-white/75 font-mono truncate">
              {isGuest ? (
                <span className="truncate text-amber-200/90">GUEST MODE</span>
              ) : (
                <>
                  <span className="truncate max-w-[58px] hidden xl:inline">{guildName || 'ELITE!ARMY'}</span>
                  <span className="hidden xl:inline" aria-hidden="true">·</span>
                  <span className="truncate">ID {gameId}</span>
                </>
              )}
            </div>
          </div>
        </GameButton>

        {/* Gold & Diamond Store Pills (Active for Admin; Beta Badge for regular users) */}
        {isAdmin ? (
          <>
            <GameButton
              variant="glass"
              onClick={() => onNavigate('royale')}
              title="Spend Gold Coins in Gold Royale"
              className="flex items-center gap-1 px-2 lg:px-2.5 h-7 lg:h-8 rounded-full whitespace-nowrap shrink-0"
            >
              <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 border border-white/70 flex items-center justify-center text-[8px] font-black text-[#191919]">
                G
              </span>
              <span className="font-mono tabular-nums text-[11px] lg:text-xs font-bold text-white flex items-center">
                {hasUnlimitedCurrency ? (
                  <InfinityIcon className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  profile.gold.toLocaleString()
                )}
              </span>
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => onNavigate('topup')}
              title="Top Up Diamonds & Game Tokens"
              className="group flex items-center gap-1 pl-2 pr-0.5 lg:pl-2.5 lg:pr-1 h-7 lg:h-8 rounded-full whitespace-nowrap shrink-0"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <polygon points="12,2 22,9 12,22 2,9" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
              </svg>
              <span className="font-mono tabular-nums text-[11px] lg:text-xs font-bold text-white flex items-center">
                {hasUnlimitedCurrency ? (
                  <InfinityIcon className="w-3.5 h-3.5 text-sky-300" />
                ) : (
                  profile.diamonds.toLocaleString()
                )}
              </span>
              <span className="ml-0.5 w-5 h-5 rounded-full bg-white/85 group-hover:bg-white text-[#191919] flex items-center justify-center transition-colors">
                <Plus className="w-3 h-3 stroke-[3]" />
              </span>
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => onNavigate('topup')}
              title={`Prime VIP Level ${prime.level}`}
              className="hidden xl:flex items-center gap-1 px-2.5 h-8 rounded-full whitespace-nowrap shrink-0"
            >
              <Crown className="w-3 h-3 text-amber-300" />
              <span className="font-mono tabular-nums text-[11px] font-bold text-white">
                PRIME {prime.level}
              </span>
            </GameButton>

            <GameButton
              variant="glass"
              onClick={onOpenAdminPanel}
              title="Open Admin Dashboard (Joined Players & GTA Controls)"
              className="flex items-center gap-1 px-2 lg:px-2.5 h-7 lg:h-8 rounded-full text-amber-200 text-[10px] lg:text-[11px] font-bold tracking-wide whitespace-nowrap shrink-0 border-amber-300/45"
            >
              <Crown className="w-3 h-3 text-amber-300" />
              <span>Admin</span>
            </GameButton>
          </>
        ) : isGuest ? (
          <div className="hidden md:flex items-center gap-1 px-2.5 h-7 rounded-full bg-amber-500/15 border border-amber-400/45 text-amber-200 text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0">
            <span>Guest</span>
          </div>
        ) : (
          <div className="hidden md:flex items-center gap-1 px-2.5 h-7 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0">
            <span>Beta</span>
          </div>
        )}
      </div>

      {/* Right Zone: Compact Round Utility & Social Buttons */}
      <div className="pointer-events-auto flex items-center gap-1 lg:gap-1.5 shrink-0">
        {appMode === 'lobby' && (
          <>
            <div className="relative">
              <GameButton
                variant={friendsDrawerOpen ? 'active' : 'glass'}
                onClick={onToggleFriendsDrawer}
                aria-label="Friends & Add via Game ID"
                title="Friends & Add via Game ID"
                className="w-7 h-7 lg:w-8 lg:h-8 rounded-full flex items-center justify-center"
              >
                <Users className="w-3.5 h-3.5" />
              </GameButton>
              {pendingRequestCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 rounded-full bg-rose-500 text-white font-mono text-[8px] font-black flex items-center justify-center shadow pointer-events-none">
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
                className="w-7 h-7 lg:w-8 lg:h-8 rounded-full flex items-center justify-center"
              >
                <Mail className="w-3.5 h-3.5" />
              </GameButton>
              {unreadMailCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 rounded-full bg-rose-500 text-white font-mono text-[8px] font-black flex items-center justify-center shadow pointer-events-none">
                  {unreadMailCount}
                </span>
              )}
            </div>

            <GameButton
              variant="glass"
              onClick={onOpenChat}
              aria-label="World Chat & Private Messages"
              title="World Chat & Private Messages"
              className="w-7 h-7 lg:w-8 lg:h-8 rounded-full flex items-center justify-center"
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </GameButton>

            <GameButton
              variant={beatEnabled ? 'active' : 'glass'}
              onClick={onToggleBeat}
              aria-label={beatEnabled ? 'Mute Lobby Beat' : 'Play Lobby Beat'}
              title={beatEnabled ? 'Mute Lobby Beat' : 'Play Lobby Beat'}
              className="w-7 h-7 lg:w-8 lg:h-8 rounded-full flex items-center justify-center"
            >
              {beatEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </GameButton>

            <GameButton
              variant="glass"
              onClick={() => onNavigate('about')}
              aria-label="About PETALFALL & Game Guide"
              title="About PETALFALL & Game Guide"
              className="w-7 h-7 lg:w-8 lg:h-8 rounded-full flex items-center justify-center"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </GameButton>
          </>
        )}

        <GameButton
          variant={timeOfDayMode === 'day' ? 'active' : 'glass'}
          onClick={onCycleTimeOfDay}
          aria-label={`Sky mode: ${timeLabel} (click to switch Auto / Day / Night)`}
          title={`Sky: ${timeLabel} — Tap to switch Auto / Day / Night`}
          className="flex items-center justify-center gap-1 px-2 lg:px-2.5 h-7 lg:h-8 rounded-full text-[10px] lg:text-[11px] font-bold whitespace-nowrap shrink-0"
        >
          {dnNow.isDay ? (
            <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          )}
          <span className="hidden sm:inline">{timeLabel}</span>
        </GameButton>

        <GameButton
          variant="glass"
          onClick={onOpenGraphics}
          aria-label="Graphics & FPS Settings"
          title="Graphics & FPS Settings"
          className="w-7 h-7 lg:w-8 lg:h-8 rounded-full flex items-center justify-center shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </GameButton>

        <GameButton
          variant={isFullscreen ? 'active' : 'glass'}
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Maximize Fullscreen Game Mode'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Maximize Fullscreen Game Mode'}
          className="flex items-center justify-center gap-1 w-7 lg:w-auto lg:px-2.5 h-7 lg:h-8 rounded-full text-[11px] font-bold whitespace-nowrap"
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden lg:inline">{isFullscreen ? 'Exit' : 'Max'}</span>
        </GameButton>

        {user ? (
          <GameButton
            variant="glass"
            disabled={authBusy}
            onClick={onSignOut}
            aria-label="Sign Out"
            title="Sign Out"
            className="flex items-center justify-center gap-1 w-7 lg:w-auto lg:px-2.5 h-7 lg:h-8 rounded-full text-[11px] font-bold whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Sign Out</span>
          </GameButton>
        ) : (
          <div className="flex items-center gap-1">
            <GameButton
              variant="active"
              disabled={authBusy}
              onClick={onSignIn}
              className="flex items-center gap-1 px-2.5 h-7 lg:h-8 rounded-full text-[11px] font-black tracking-wide whitespace-nowrap"
            >
              <LogIn className="w-3 h-3" />
              <span>{authBusy ? '...' : 'Sign In'}</span>
            </GameButton>
            {isGuest && onExitGuest && (
              <GameButton
                variant="glass"
                onClick={onExitGuest}
                aria-label="Log Out Guest"
                title="Log out Guest (your temporary Guest ID will be lost)"
                className="flex items-center justify-center gap-1 w-7 lg:w-auto lg:px-2.5 h-7 lg:h-8 rounded-full text-[11px] font-bold text-rose-200 border-rose-400/40 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Log Out</span>
              </GameButton>
            )}
          </div>
        )}

        {screenTitle && (
          <div className="flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-white/25">
            <span className="hidden md:inline font-display text-xs font-bold tracking-widest uppercase text-white whitespace-nowrap">
              {screenTitle}
            </span>
            <GameButton
              variant="glass"
              onClick={() => onNavigate('lobby')}
              aria-label="Back to Lobby"
              title="Back to Lobby"
              className="w-7 h-7 lg:w-8 lg:h-8 rounded-full flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </GameButton>
          </div>
        )}
      </div>
    </header>
  );
}


