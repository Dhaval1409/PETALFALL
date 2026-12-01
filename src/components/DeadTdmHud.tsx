import {
  ArrowLeft,
  Bomb,
  Crosshair,
  Eye,
  Heart,
  Package,
  RotateCcw,
  Skull,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { DeadTdmCommandBridge, DeadTdmHudSnapshot } from '../types/arena';
import { ARENA_WEAPONS } from '../types/arena';
import { GameButton } from './GameButton';
import { useTouchDevice } from './MobileControls';

interface DeadTdmHudProps {
  hud: DeadTdmHudSnapshot;
  commands: DeadTdmCommandBridge | null;
  audioMuted: boolean;
  onToggleAudioMuted: () => void;
  onOpenSettings: () => void;
  onExitToLobby: () => void;
  onPlayAgain?: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function DeadTdmHud({
  hud,
  commands,
  audioMuted,
  onToggleAudioMuted,
  onOpenSettings,
  onExitToLobby,
  onPlayAgain,
}: DeadTdmHudProps) {
  const isTouch = useTouchDevice();
  const showSniperScope = hud.weapon === 'surgeBlaster' && hud.scopeBlend > 0.65 && !hud.isDead && !hud.winner;
  const bluePct = Math.min(100, (hud.blueScore / hud.targetKills) * 100);
  const redPct = Math.min(100, (hud.redScore / hud.targetKills) * 100);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const didWin = hud.winner === hud.localTeam;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Subtle permanent dark horror vignette around screen edges */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 64%, rgba(6,10,14,0.4) 100%)',
        }}
      />

      {/* Blood-Red Damage Vignette Flash */}
      {hud.damageFlash > 0.01 && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            opacity: Math.min(0.85, hud.damageFlash),
            background:
              'radial-gradient(circle at 50% 50%, rgba(160,12,20,0) 35%, rgba(185,16,28,0.82) 100%)',
          }}
        />
      )}

      {/* High-Precision Sniper Scope Overlay */}
      {showSniperScope && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 27%, rgba(0,0,0,0.96) 35%, rgba(0,0,0,0.99) 100%)',
            }}
          />
          <div className="relative w-[56vmin] h-[56vmin] rounded-full border-2 border-red-400/55 shadow-[0_0_40px_rgba(239,68,68,0.2)]">
            <div className="absolute left-1/2 top-0 bottom-0 w-[1px] -translate-x-1/2 bg-red-400/75" />
            <div className="absolute top-1/2 left-0 right-0 h-[1px] -translate-y-1/2 bg-red-400/75" />
            <div className="absolute left-1/2 top-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-[11px] font-mono font-bold tracking-widest text-red-300/90 bg-black/60 px-2 py-0.5 rounded">
              {hud.scopeZoomIndex === 1 ? '5.0x ZOOM' : '2.5x ZOOM'}
            </div>
          </div>
        </div>
      )}

      {/* TOP BAR: Compact Lobby | 40-Kill Horror TDM Scoreboard | POV & Audio */}
      <header
        className="fixed left-2 right-2 z-30 flex items-start justify-between gap-1.5"
        style={{ top: 'calc(6px + env(safe-area-inset-top, 0px))' }}
      >
        {/* Left: Minimal Exit Button (Badge desktop-only) */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <GameButton
            variant="glass"
            onClick={onExitToLobby}
            aria-label="Back to Lobby"
            className={
              isTouch
                ? 'w-7 h-7 rounded-full flex items-center justify-center'
                : 'flex items-center gap-1.5 px-3 h-8 rounded-full text-xs font-display font-bold tracking-wider uppercase'
            }
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {!isTouch && <span>Lobby</span>}
          </GameButton>
          {!isTouch && (
            <div
              className={`hidden lg:flex items-center gap-1.5 px-2.5 h-8 rounded-full border text-[10px] font-mono font-bold tracking-widest uppercase ${
                hud.localTeam === 'blue'
                  ? 'bg-sky-950/80 border-sky-400/45 text-sky-200'
                  : 'bg-red-950/80 border-red-500/45 text-red-200'
              }`}
            >
              <Skull className={`w-3 h-3 ${hud.localTeam === 'blue' ? 'text-sky-300' : 'text-red-400'}`} />
              <span>
                {hud.localTeam === 'blue' ? 'PHANTOM' : 'CRIMSON'} · {hud.realPlayerCount}/8 LIVE
              </span>
            </div>
          )}
        </div>

        {/* Center: Compact 40-KILL TEAM DEATHMATCH SCOREBOARD */}
        <div className="flex flex-col items-center">
          <div
            className={`flex items-center rounded-xl bg-[#070a0e]/82 border border-white/15 shadow-[0_4px_16px_rgba(0,0,0,0.6)] ${
              isTouch ? 'gap-1.5 px-2.5 py-0.5' : 'gap-3 px-4 py-1.5 rounded-2xl'
            }`}
          >
            {/* Blue Team (PHANTOM) */}
            <div className={`flex items-center gap-1.5 ${isTouch ? 'min-w-[44px]' : 'min-w-[96px]'}`}>
              <div className="flex-1 text-right">
                {!isTouch && (
                  <div className="text-[9px] font-mono uppercase tracking-widest text-sky-300/85">
                    {hud.localTeam === 'blue' ? 'Phantom (You)' : 'Phantom'}
                  </div>
                )}
                <div className={`w-full rounded-full bg-slate-900 overflow-hidden ${isTouch ? 'h-1' : 'h-1.5 mt-0.5'}`}>
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-200"
                    style={{ width: `${bluePct}%` }}
                  />
                </div>
              </div>
              <span
                className={`font-display font-black tabular-nums text-sky-300 leading-none ${
                  isTouch ? 'text-base' : 'text-2xl'
                }`}
              >
                {hud.blueScore}
              </span>
            </div>

            {/* Target & Match Timer */}
            <div className="flex flex-col items-center px-1.5 border-x border-white/12">
              <span className="text-[8px] font-mono font-bold uppercase tracking-wider text-red-400 leading-tight">
                {hud.targetKills}
              </span>
              <span className="text-[9px] font-mono tabular-nums text-white/80 leading-tight">
                {formatClock(hud.matchElapsedSec)}
              </span>
            </div>

            {/* Red Team (CRIMSON) */}
            <div className={`flex items-center gap-1.5 ${isTouch ? 'min-w-[44px]' : 'min-w-[96px]'}`}>
              <span
                className={`font-display font-black tabular-nums text-red-400 leading-none ${
                  isTouch ? 'text-base' : 'text-2xl'
                }`}
              >
                {hud.redScore}
              </span>
              <div className="flex-1 text-left">
                {!isTouch && (
                  <div className="text-[9px] font-mono uppercase tracking-widest text-red-300/85">
                    {hud.localTeam === 'red' ? 'Crimson (You)' : 'Crimson'}
                  </div>
                )}
                <div className={`w-full rounded-full bg-slate-900 overflow-hidden ${isTouch ? 'h-1' : 'h-1.5 mt-0.5'}`}>
                  <div
                    className="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-200"
                    style={{ width: `${redPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sleek Inline HP (Touch) + K/D Micro-Strip */}
          <div className="mt-1 flex items-center gap-2 px-2 py-0.5 rounded-full bg-black/62 border border-white/12 text-[9px] font-mono text-white/85">
            {isTouch && !hud.isDead && !hud.winner && (
              <div className="flex items-center gap-1">
                <div className="w-12 h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-red-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="font-bold tabular-nums text-white">{hud.hp}</span>
                <span className="opacity-30">|</span>
              </div>
            )}
            <span>
              K <strong className="text-sky-300">{hud.kills}</strong>
            </span>
            <span>
              D <strong className="text-red-300">{hud.deaths}</strong>
            </span>
            {hud.streak >= 2 && (
              <span className="text-amber-300 font-bold">{hud.streak}x</span>
            )}
          </div>
        </div>

        {/* Right: Minimal 1-Tap POV & Sound Controls */}
        <div className="pointer-events-auto flex items-center gap-1">
          <GameButton
            variant={hud.perspective === 'fpp' ? 'active' : 'glass'}
            onClick={() => commands?.togglePerspective()}
            className={`flex items-center gap-1 rounded-full font-bold ${
              isTouch ? 'px-2 h-7 text-[10px]' : 'px-2.5 h-8 text-xs'
            }`}
          >
            {hud.perspective === 'fpp' ? (
              <Crosshair className="w-3 h-3" />
            ) : (
              <Eye className="w-3 h-3" />
            )}
            <span>{hud.perspective === 'fpp' ? 'FPP' : 'TPP'}</span>
          </GameButton>

          <GameButton
            variant="glass"
            onClick={onOpenSettings}
            aria-label="Settings, HD Graphics & Custom HUD"
            title="Settings, HD Graphics & Custom HUD"
            className={`${isTouch ? 'w-7 h-7' : 'w-8 h-8'} rounded-full flex items-center justify-center`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-300" />
          </GameButton>

          <GameButton
            variant="glass"
            onClick={onToggleAudioMuted}
            aria-label={audioMuted ? 'Unmute Sound' : 'Mute Sound'}
            className={`${isTouch ? 'w-7 h-7' : 'w-8 h-8'} rounded-full flex items-center justify-center`}
          >
            {audioMuted ? <VolumeX className="w-3.5 h-3.5 text-red-300" /> : <Volume2 className="w-3.5 h-3.5" />}
          </GameButton>
        </div>
      </header>

      {/* TOP-RIGHT COMPACT KILL FEED */}
      {hud.killFeed.length > 0 && (
        <div
          className={`fixed right-2 z-20 flex flex-col items-end gap-0.5 ${
            isTouch ? 'top-11 max-w-[180px]' : 'top-16 right-3 max-w-[250px] gap-1'
          }`}
        >
          {hud.killFeed.slice(0, isTouch ? 2 : 4).map((entry) => (
            <div
              key={entry.id}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/62 border border-white/10 font-mono ${
                isTouch ? 'text-[8.5px]' : 'text-[11px] px-2'
              }`}
            >
              <span
                className={
                  entry.killerTeam === 'blue'
                    ? 'text-sky-300 font-bold truncate max-w-[66px]'
                    : 'text-red-400 font-bold truncate max-w-[66px]'
                }
              >
                {entry.killer}
              </span>
              <span className="text-white/50">
                [{entry.weapon}
                {entry.isHeadshot ? ' HS' : ''}]
              </span>
              <span
                className={
                  entry.victimTeam === 'blue'
                    ? 'text-sky-200/90 truncate max-w-[66px]'
                    : 'text-red-300/90 truncate max-w-[66px]'
                }
              >
                {entry.victim}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* CENTER DYNAMIC CROSSHAIR & HITMARKER */}
      {!hud.isDead && !hud.winner && !showSniperScope && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <span
              className="absolute w-[2px] h-2.5 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateY(${-hud.spreadPx}px)` }}
            />
            <span
              className="absolute w-[2px] h-2.5 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateY(${hud.spreadPx}px)` }}
            />
            <span
              className="absolute h-[2px] w-2.5 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateX(${-hud.spreadPx}px)` }}
            />
            <span
              className="absolute h-[2px] w-2.5 bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.9)]"
              style={{ transform: `translateX(${hud.spreadPx}px)` }}
            />
            <span className="w-1 h-1 rounded-full bg-red-400 shadow-[0_0_6px_#ef4444]" />

            {hud.hitMarker !== 'none' && (
              <div
                className={`absolute inset-0 flex items-center justify-center ${
                  hud.hitMarker === 'kill'
                    ? 'text-red-500 scale-125'
                    : hud.hitMarker === 'head'
                      ? 'text-amber-300 scale-110'
                      : 'text-white'
                }`}
              >
                <span className="absolute w-4 h-[2px] bg-current rotate-45" />
                <span className="absolute w-4 h-[2px] bg-current -rotate-45" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* CLICK TO LOCK AIM PROMPT (STRICTLY NON-TOUCH DESKTOP ONLY) */}
      {!isTouch && !hud.pointerLocked && !hud.isDead && !hud.winner && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={() => commands?.requestPointerLock()}
            className="px-3.5 py-1 rounded-full bg-red-950/85 hover:bg-red-900/90 border border-red-400/50 text-red-100 text-[11px] font-mono font-bold tracking-wider uppercase shadow-lg cursor-pointer transition-colors"
          >
            Click to lock aim · WASD · LMB Fire · G Frag · E Pick Up
          </button>
        </div>
      )}

      {/* CONTEXTUAL ARMORY TABLE / ENEMY DROP PICKUP PILL (ONLY SHOWN WHEN STANDING NEAR A PICKUP!) */}
      {hud.nearbyPickup && !hud.isDead && !hud.winner && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
          style={{
            bottom: isTouch
              ? 'calc(44px + env(safe-area-inset-bottom, 0px))'
              : '126px',
          }}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              commands?.interactPickup();
            }}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#090d12]/90 border border-amber-400/75 text-amber-200 text-[10px] sm:text-xs font-mono font-bold tracking-wide shadow-[0_4px_18px_rgba(245,158,11,0.28)] active:scale-95 transition-transform cursor-pointer"
          >
            <Package className="w-3 h-3 text-amber-300 shrink-0" />
            <span>
              {isTouch ? 'TAP' : '[E]'}{' '}
              {hud.nearbyPickup.kind === 'grenade' ? 'Grab' : 'Equip'} {hud.nearbyPickup.label}
            </span>
          </button>
        </div>
      )}

      {/* BRIEF PICKUP / EQUIP TOAST */}
      {hud.pickupToast && !hud.isDead && !hud.winner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-25 pointer-events-none">
          <div className="px-3 py-0.5 rounded-full bg-emerald-950/85 border border-emerald-400/55 text-emerald-200 text-[10px] font-mono font-bold tracking-wider uppercase">
            {hud.pickupToast}
          </div>
        </div>
      )}

      {/* FPP KILLER POV KILLCAM BANNER (Zero Blur) */}
      {hud.isDead && !hud.winner && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1 px-4 py-2 rounded-2xl bg-[#090608]/92 border border-red-500/55 shadow-[0_0_24px_rgba(220,38,38,0.3)] max-w-[92vw] text-center">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-mono uppercase tracking-widest text-red-400">
            <Skull className="w-3.5 h-3.5" />
            <span>KILLER POV · FIRST PERSON</span>
          </div>
          <div className="text-xs sm:text-base font-display font-bold text-white">
            Eliminated by <span className="text-red-400">{hud.killerName ?? 'Crimson'}</span>
            {hud.killerWeapon ? ` (${hud.killerWeapon})` : ''}
            {hud.killerWasHeadshot ? ' · HEADSHOT' : ''}
          </div>
          <div className="text-[11px] font-mono text-white/75">
            Respawning in{' '}
            <strong className="text-sky-300">{hud.respawnTimer.toFixed(1)}s</strong>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER COMBAT STATUS (STRICTLY NON-TOUCH DESKTOP ONLY — NEVER ON MOBILE!) */}
      {!isTouch && !hud.isDead && !hud.winner && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-auto"
          style={{ bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))' }}
        >
          {/* HP & Ammo Row */}
          <div className="flex items-center gap-4 px-4 py-2 rounded-2xl bg-[#070a0e]/88 border border-white/12 shadow-xl">
            {/* HP Bar */}
            <div className="flex items-center gap-2 min-w-[145px]">
              <Heart className="w-4 h-4 text-red-400 shrink-0" />
              <div className="flex-1">
                <div className="flex justify-between text-[10px] font-mono mb-0.5">
                  <span className="text-white/70">HP</span>
                  <span className="font-bold text-white">{hud.hp}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-red-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            </div>

            <span className="h-7 w-px bg-white/15" />

            {/* Ammo Readout */}
            <div className="min-w-[96px] text-center">
              <div className="text-[10px] font-mono uppercase text-white/60">
                {ARENA_WEAPONS[hud.weapon].shortName}
              </div>
              {hud.weapon === 'scissors' ? (
                <div className="font-display text-lg font-black text-cyan-300">MELEE</div>
              ) : hud.isReloading ? (
                <div className="font-mono text-xs font-bold text-amber-300">
                  RELOADING {Math.round(hud.reloadProgress * 100)}%
                </div>
              ) : (
                <div className="font-display text-xl font-black tabular-nums text-white leading-none">
                  {hud.ammo}
                  <span className="text-xs font-mono text-white/45"> / {hud.maxAmmo}</span>
                </div>
              )}
            </div>

            <span className="h-7 w-px bg-white/15" />

            {/* Frag Grenades Readout */}
            <button
              type="button"
              onClick={() => commands?.throwGrenade()}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono font-bold cursor-pointer transition-colors ${
                hud.grenades > 0
                  ? 'bg-lime-500/18 border-lime-400/60 text-lime-200 hover:bg-lime-500/28'
                  : 'bg-white/5 border-white/10 text-white/40'
              }`}
            >
              <Bomb className="w-3.5 h-3.5" />
              <span>G FRAG ×{hud.grenades}</span>
            </button>

            {/* Surge Nova Cooldown */}
            <button
              type="button"
              onClick={() => commands?.triggerSurgeAbility()}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono font-bold cursor-pointer transition-colors ${
                hud.abilityCooldown <= 0
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 hover:bg-sky-500/30'
                  : 'bg-white/5 border-white/10 text-white/45'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{hud.abilityCooldown <= 0 ? 'Q NOVA' : `${hud.abilityCooldown.toFixed(1)}s`}</span>
            </button>
          </div>

          {/* Dynamic 1 / 2 / 3 Equipped Loadout Slots */}
          <div className="flex items-center gap-1.5">
            {(
              [
                { slot: 1, id: hud.primarySlotWeapon },
                { slot: 2, id: hud.secondarySlotWeapon },
                { slot: 3, id: 'scissors' as const },
              ]
            ).map(({ slot, id }) => {
              const w = ARENA_WEAPONS[id];
              const active = hud.weapon === id;
              return (
                <button
                  key={`${slot}-${id}`}
                  type="button"
                  onClick={() => commands?.selectWeapon(id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-red-600/85 border-red-300/80 text-white shadow-[0_0_16px_rgba(239,68,68,0.4)]'
                      : 'bg-black/65 border-white/15 text-white/70 hover:text-white'
                  }`}
                >
                  [{slot}] {w.shortName}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MATCH OVER OVERLAY (FIRST TO 40 KILLS WINS!) */}
      {hud.winner && (
        <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div
            className={`w-full max-w-md rounded-2xl p-6 sm:p-7 border shadow-[0_24px_80px_rgba(0,0,0,0.9)] text-center ${
              didWin
                ? 'bg-gradient-to-b from-[#071521] to-[#06090e] border-sky-400/55'
                : 'bg-gradient-to-b from-[#1e070a] to-[#080608] border-red-500/60'
            }`}
          >
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-3 bg-white/5 border border-white/15">
              {didWin ? (
                <Trophy className="w-7 h-7 text-sky-300" />
              ) : (
                <Skull className="w-7 h-7 text-red-400" />
              )}
            </div>

            <div className="text-[11px] font-mono uppercase tracking-[0.26em] text-white/60 mb-1">
              ABANDONED WARD · 40-KILL TDM · {hud.realPlayerCount}/8 LIVE
            </div>
            <h1
              className={`font-display text-4xl sm:text-5xl font-black tracking-wider uppercase ${
                didWin ? 'text-sky-300' : 'text-red-400'
              }`}
            >
              {didWin ? 'VICTORY' : 'DEFEAT'}
            </h1>
            <p className="text-xs text-white/70 mt-1">
              {hud.winner === 'blue'
                ? 'Team Phantom reached 40 eliminations first!'
                : 'Team Crimson reached 40 eliminations first!'}
            </p>

            {/* Final Score Banner */}
            <div className="mt-5 flex items-center justify-center gap-6 py-3 px-4 rounded-xl bg-black/55 border border-white/10">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-sky-300">
                  {hud.localTeam === 'blue' ? 'Phantom (You)' : 'Phantom'}
                </div>
                <div className="font-display text-4xl font-black text-sky-300 tabular-nums">
                  {hud.blueScore}
                </div>
              </div>
              <span className="font-mono text-lg text-white/35">—</span>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-red-400">
                  {hud.localTeam === 'red' ? 'Crimson (You)' : 'Crimson'}
                </div>
                <div className="font-display text-4xl font-black text-red-400 tabular-nums">
                  {hud.redScore}
                </div>
              </div>
            </div>

            {/* Player Match Performance Grid */}
            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              <div className="p-2 rounded-lg bg-white/5 border border-white/10">
                <div className="text-[10px] font-mono text-white/55">KILLS</div>
                <div className="font-display text-xl font-bold text-white">{hud.kills}</div>
              </div>
              <div className="p-2 rounded-lg bg-white/5 border border-white/10">
                <div className="text-[10px] font-mono text-white/55">DEATHS</div>
                <div className="font-display text-xl font-bold text-white">{hud.deaths}</div>
              </div>
              <div className="p-2 rounded-lg bg-white/5 border border-white/10">
                <div className="text-[10px] font-mono text-white/55">HEADS</div>
                <div className="font-display text-xl font-bold text-amber-300">{hud.headshots}</div>
              </div>
              <div className="p-2 rounded-lg bg-white/5 border border-white/10">
                <div className="text-[10px] font-mono text-white/55">STREAK</div>
                <div className="font-display text-xl font-bold text-sky-300">{hud.bestStreak}</div>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
              <GameButton
                variant="active"
                onClick={() => (onPlayAgain ? onPlayAgain() : commands?.resetMatch())}
                className="flex-1 h-11 rounded-full font-display font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </GameButton>
              <GameButton
                variant="glass"
                onClick={onExitToLobby}
                className="flex-1 h-11 rounded-full font-display font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Lobby</span>
              </GameButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
