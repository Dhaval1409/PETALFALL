import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Camera,
  Car,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  Lock,
  LogIn,
  LogOut,
  Map as MapIcon,
  MessageCircle,
  Paintbrush,
  RotateCcw,
  Scissors,
  Send,
  Shield,
  Skull,
  Sparkles,
  Swords,
  TrainFront,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type {
  ArenaCommandBridge,
  ArenaHudSnapshot,
  ArenaWeaponId,
  PhotoModeAngle,
  PhotoModeFilter,
} from '../types/arena';
import {
  ARENA_WEAPON_LIST,
  ARENA_WEAPONS,
  SAKURA_VEHICLES,
} from '../types/arena';
import type { AnimationName } from '../types/rig';
import { FAST_TRAVEL_SPOTS } from '../three/sakuraTextures';
import { CARS, CURATED_SKINS } from '../three/vehicles/carCatalog';
import { VehicleGarageModal } from './VehicleGarageModal';
import { FishingOverlay } from './FishingOverlay';

interface ArenaHudProps {
  hud: ArenaHudSnapshot;
  commands: ArenaCommandBridge | null;
  audioMuted: boolean;
  onToggleAudioMuted: () => void;
  roomLabel: string;
  playerCount: number;
  maxPlayers: number;
  isAdmin: boolean;
  isGuest?: boolean;
  guestName?: string;
  onGuestBlocked?: (featureLabel: string) => void;
  onSignIn?: () => void;
  onExitGuest?: () => void;
  playerLevel: number;
  gtaEnabled?: boolean;
  onSendChatMessage?: (text: string) => void;
  recentChatMessages?: Array<{
    messageId: string;
    senderName: string;
    text: string;
  }>;
}

const QUICK_CHAT_PHRASES = [
  'Hi! 👋',
  'Ride cycles? 🚲',
  'Sit here! 🪑',
  'Sakura Park 🌸',
];

const QUICK_EMOTES: Array<{ id: AnimationName; label: string }> = [
  { id: 'fly', label: 'Fly' },
  { id: 'backflip', label: 'Backflip' },
  { id: 'siuuu', label: 'Siuuu' },
  { id: 'griddy', label: 'Griddy' },
];

const PHOTO_SCENIC_SPOTS: Array<{ id: string; label: string; adminOnly?: boolean }> = [
  { id: 'sakura-park-photo', label: 'Sakura Park' },
  { id: 'pagoda-photo', label: 'Pagoda' },
  { id: 'tokyo-tower-photo', label: 'Tokyo Tower' },
  { id: 'petalfall-station-photo', label: 'Petalfall Station' },
  { id: 'fire-camp-photo', label: 'Sakura Fire Camp', adminOnly: true },
  { id: 'meadow-swing-photo', label: 'Quiet Meadow Swing', adminOnly: true },
  { id: 'fishing-pier-photo', label: 'Petalfall Fishing Pier', adminOnly: true },
];

const PHOTO_ANGLE_OPTIONS: Array<{ id: PhotoModeAngle; label: string }> = [
  { id: 'selfie', label: 'Selfie' },
  { id: 'scenic', label: 'Scenic' },
  { id: 'lowHero', label: 'Low Hero' },
  { id: 'freeOrbit', label: 'Free Orbit' },
];

const PHOTO_POSE_OPTIONS: Array<{ id: AnimationName | null; label: string }> = [
  { id: null, label: 'Natural' },
  { id: 'wave', label: 'Wave' },
  { id: 'cheer', label: 'Cheer' },
  { id: 'salute', label: 'Salute' },
  { id: 'dab', label: 'Dab' },
  { id: 'sit', label: 'Sit' },
  { id: 'dance', label: 'Dance' },
  { id: 'siuuu', label: 'Siuuu' },
];

const PHOTO_FILTER_OPTIONS: Array<{ id: PhotoModeFilter; label: string; dot: string }> = [
  { id: 'original', label: 'Original', dot: '#e2e8f0' },
  { id: 'sakura', label: 'Sakura', dot: '#f472b6' },
  { id: 'golden', label: 'Golden', dot: '#fbbf24' },
  { id: 'pastel', label: 'Pastel', dot: '#f9a8d4' },
  { id: 'neon', label: 'Neon', dot: '#38bdf8' },
];

const PVP_SPOTS = FAST_TRAVEL_SPOTS.filter((s) => s.isPvp);
const SAFE_SPOTS = FAST_TRAVEL_SPOTS.filter((s) => !s.isPvp);

function detectTouchHud(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && window.innerWidth < 1100)
  );
}

export function ArenaHud({
  hud,
  commands,
  audioMuted,
  onToggleAudioMuted,
  roomLabel,
  playerCount,
  maxPlayers,
  isAdmin,
  isGuest = false,
  guestName = 'Guest',
  onGuestBlocked,
  onSignIn,
  onExitGuest,
  playerLevel,
  gtaEnabled = false,
  onSendChatMessage,
  recentChatMessages = [],
}: ArenaHudProps) {
  const [mapOpen, setMapOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [bubbleChatOpen, setBubbleChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [photoUiHidden, setPhotoUiHidden] = useState(false);
  const [photoWatermark, setPhotoWatermark] = useState(true);
  const [photoTab, setPhotoTab] = useState<'spots' | 'camera' | 'pose' | 'filter'>('spots');
  const [shutterFlash, setShutterFlash] = useState(false);
  const [capturedThumb, setCapturedThumb] = useState<string | null>(null);
  const captureToastTimerRef = useRef<number | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const [isTouch, setIsTouch] = useState<boolean>(detectTouchHud);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [radarLayout, setRadarLayout] = useState<{ dx: number; dy: number; scale: number; editing: boolean }>(() => {
    const existing = (window as unknown as { __HUD_MAP_LAYOUT__?: { dx: number; dy: number; scale: number; editing?: boolean } }).__HUD_MAP_LAYOUT__;
    return existing
      ? { dx: existing.dx || 0, dy: existing.dy || 0, scale: existing.scale || 1, editing: Boolean(existing.editing) }
      : { dx: 0, dy: 0, scale: 1, editing: false };
  });

  const handleTakePhoto = () => {
    const dataUrl = commands?.capturePhotoScreenshot?.(photoWatermark) ?? null;
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 210);
    if (dataUrl) {
      setCapturedThumb(dataUrl);
      if (captureToastTimerRef.current) window.clearTimeout(captureToastTimerRef.current);
      captureToastTimerRef.current = window.setTimeout(() => {
        setCapturedThumb(null);
      }, 4200);
    }
  };

  useEffect(() => {
    if (!hud.isPhotoMode) {
      setPhotoUiHidden(false);
    } else {
      setMapOpen(false);
      setGarageOpen(false);
      setBubbleChatOpen(false);
    }
  }, [hud.isPhotoMode]);

  useEffect(() => {
    return () => {
      if (captureToastTimerRef.current) window.clearTimeout(captureToastTimerRef.current);
    };
  }, []);

  const submitBubbleChat = (rawText: string) => {
    const cleaned = rawText.replace(/\s+/g, ' ').trim();
    if (!cleaned) return;
    if (onSendChatMessage) {
      onSendChatMessage(cleaned);
    } else {
      commands?.pushLocalChatBubble?.(cleaned);
    }
    setChatDraft('');
  };

  useEffect(() => {
    const update = () => setIsTouch(detectTouchHud());
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', update);
    window.addEventListener('resize', update);
    return () => {
      mq?.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  // Listen for live HUD layout editor updates for the circular radar minimap
  useEffect(() => {
    const onMapLayout = (e: Event) => {
      const detail = (e as CustomEvent).detail as { dx: number; dy: number; scale: number; editing?: boolean } | undefined;
      if (detail) {
        setRadarLayout({
          dx: detail.dx || 0,
          dy: detail.dy || 0,
          scale: detail.scale || 1,
          editing: Boolean(detail.editing),
        });
      }
    };
    window.addEventListener('hudMapLayout', onMapLayout);
    return () => window.removeEventListener('hudMapLayout', onMapLayout);
  }, []);

  // Toggle Sakura Map [M], Garage [G], Roblox Bubble Chat [/], and Photo Mode [H] Hide UI
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.code === 'Escape' && bubbleChatOpen) {
          setBubbleChatOpen(false);
          target.blur();
        }
        return;
      }
      if (hud.isPhotoMode) {
        if (e.code === 'KeyH' && !e.repeat) {
          e.preventDefault();
          setPhotoUiHidden((prev) => !prev);
        } else if (e.code === 'Space' && !e.repeat) {
          e.preventDefault();
          handleTakePhoto();
        }
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        setMapOpen(false);
        setGarageOpen(false);
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        setBubbleChatOpen(true);
        requestAnimationFrame(() => chatInputRef.current?.focus());
        return;
      }
      if (e.code === 'KeyM') {
        e.preventDefault();
        setGarageOpen(false);
        setMapOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
      } else if (e.code === 'KeyG' && isAdmin && !hud.inPvpZone && !hud.isDead && !hud.isRidingMetro) {
        e.preventDefault();
        setMapOpen(false);
        setGarageOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
      } else if (e.code === 'Escape' && (mapOpen || garageOpen || bubbleChatOpen)) {
        setMapOpen(false);
        setGarageOpen(false);
        setBubbleChatOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdmin, isGuest, onGuestBlocked, mapOpen, garageOpen, bubbleChatOpen, hud.inPvpZone, hud.isDead, hud.isRidingMetro, hud.isPhotoMode, photoWatermark]);

  // Redraw live Sakura Circular Radar & Full Map Drawer throttled to ~8Hz so 2D canvas doesn't bottleneck mobile FPS
  const lastRadarDrawRef = useRef({ time: 0, x: Number.NaN, z: Number.NaN, yaw: Number.NaN, bots: -1 });
  useEffect(() => {
    const now = performance.now();
    const prev = lastRadarDrawRef.current;
    const moved = Math.hypot(hud.playerX - prev.x, hud.playerZ - prev.z) > 0.35;
    const turned = Math.abs(hud.playerYaw - prev.yaw) > 0.07;
    const botsChanged = hud.botCount !== prev.bots;
    const elapsedOk = now - prev.time >= 120;

    if (radarCanvasRef.current && (Number.isNaN(prev.x) || botsChanged || (elapsedOk && (moved || turned || now - prev.time >= 450)))) {
      prev.time = now;
      prev.x = hud.playerX;
      prev.z = hud.playerZ;
      prev.yaw = hud.playerYaw;
      prev.bots = hud.botCount;
      commands?.drawMinimap(radarCanvasRef.current);
    }
    if (mapOpen && minimapCanvasRef.current) {
      commands?.drawMinimap(minimapCanvasRef.current);
    }
  }, [mapOpen, commands, hud.playerX, hud.playerZ, hud.playerYaw, hud.trainX, hud.trainZ, hud.botCount]);

  const combatActive = hud.inPvpZone && !hud.isDead && !hud.isRidingMetro && !hud.activeVehicle && !hud.isAdminFlying;
  const activeSpec = ARENA_WEAPONS[hud.weapon];
  const isScoped = combatActive && hud.weapon === 'surgeBlaster' && hud.scopeBlend > 0.35;
  const scopeOpacity = Math.min(1, Math.max(0, (hud.scopeBlend - 0.35) / 0.55));
  const isArScoped = combatActive && hud.weapon === 'surgeGun' && hud.scopeBlend > 0.28;
  const arScopeOpacity = Math.min(1, Math.max(0, (hud.scopeBlend - 0.28) / 0.45));
  const abilityReady = hud.abilityCooldown <= 0.05;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));

  const isPhotoMode = Boolean(hud.isPhotoMode);
  const canPoseInPhoto = !hud.activeVehicle && !hud.isSittingOnBench;

  if (isPhotoMode) {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
        {/* Crisp Shutter Flash Overlay */}
        {shutterFlash && (
          <div className="fixed inset-0 z-50 bg-white/85 pointer-events-none transition-opacity duration-150" />
        )}

        {/* Polaroid Saved PNG Toast */}
        {capturedThumb && (
          <div
            className="fixed z-40 pointer-events-auto flex items-center gap-2.5 p-2 rounded-xl bg-[#0b0e18]/95 border border-pink-300/50 shadow-[0_14px_36px_rgba(0,0,0,0.65)]"
            style={{
              right: 'calc(14px + env(safe-area-inset-right, 0px))',
              top: 'calc(58px + env(safe-area-inset-top, 0px))',
            }}
          >
            <img
              src={capturedThumb}
              alt="Captured Sakura City photo"
              className="w-20 h-12 object-cover rounded-lg border border-white/25"
            />
            <div className="pr-1.5">
              <div className="text-[11px] font-extrabold text-pink-200">Photo Saved!</div>
              <div className="text-[10px] text-slate-300">Clean PNG downloaded</div>
            </div>
          </div>
        )}

        {/* Subtle Camera Viewfinder Corner Brackets (hidden when UI is hidden) */}
        {!photoUiHidden && (
          <div className="fixed inset-5 sm:inset-8 pointer-events-none opacity-65">
            <div className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-pink-200/80 rounded-tl-md" />
            <div className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-pink-200/80 rounded-tr-md" />
            <div className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-pink-200/80 rounded-bl-md" />
            <div className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-pink-200/80 rounded-br-md" />
          </div>
        )}

        {/* When UI is hidden: minimal floating Show UI + Quick Shutter pill */}
        {photoUiHidden ? (
          <div
            className="fixed z-30 flex items-center gap-1.5 pointer-events-auto"
            style={{
              right: 'calc(12px + env(safe-area-inset-right, 0px))',
              bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
            }}
          >
            <button
              type="button"
              onClick={handleTakePhoto}
              className="h-9 px-3.5 rounded-full bg-pink-500/90 hover:bg-pink-400 border border-pink-200/60 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95 transition"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Snap</span>
            </button>
            <button
              type="button"
              onClick={() => setPhotoUiHidden(false)}
              className="h-9 px-3 rounded-full bg-[#0b0e18]/85 hover:bg-[#171e32] border border-white/25 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95 transition"
            >
              <Eye className="w-3.5 h-3.5 text-pink-300" />
              <span>Show UI [H]</span>
            </button>
          </div>
        ) : (
          <>
            {/* Top Bar: Active Spot Badge + Hide UI / Watermark / Exit */}
            <div
              className="fixed left-3 right-3 sm:left-5 sm:right-5 z-30 flex items-center justify-between gap-2 pointer-events-auto"
              style={{ top: 'calc(10px + env(safe-area-inset-top, 0px))' }}
            >
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0b0e18]/88 border border-pink-300/40 shadow-lg min-w-0">
                <Camera className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                <span className="text-xs font-extrabold text-white truncate">
                  {hud.photoSpotName ?? 'Sakura Photo Mode'}
                </span>
                <span className="hidden sm:inline text-[10px] text-slate-400">
                  · Drag to orbit · Scroll to zoom
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPhotoWatermark((w) => !w)}
                  className={`h-8 px-2.5 rounded-full border text-[11px] font-bold cursor-pointer transition ${
                    photoWatermark
                      ? 'bg-pink-500/25 border-pink-300/55 text-pink-100'
                      : 'bg-[#0b0e18]/85 border-white/20 text-slate-300'
                  }`}
                >
                  Stamp: {photoWatermark ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoUiHidden(true)}
                  title="Hide HUD [H]"
                  className="h-8 px-2.5 rounded-full bg-[#0b0e18]/88 hover:bg-[#182035] border border-white/25 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  <EyeOff className="w-3.5 h-3.5 text-slate-300" />
                  <span className="hidden sm:inline">Hide UI [H]</span>
                </button>
                <button
                  type="button"
                  onClick={() => commands?.exitPhotoMode?.()}
                  title="Exit Photo Mode [P / Esc]"
                  className="h-8 px-3 rounded-full bg-rose-600/90 hover:bg-rose-500 border border-rose-200/45 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              </div>
            </div>

            {/* Bottom-Center Compact Photo Studio Dock (Zero backdrop-blur) */}
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(680px,95vw)] rounded-2xl bg-[#0b0e18]/92 border border-pink-300/35 px-3 py-2.5 shadow-[0_18px_46px_rgba(0,0,0,0.72)] flex flex-col gap-2"
              style={{ bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
            >
              {/* Tabs + Big Shutter Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      { id: 'spots', label: 'Scenic Spots' },
                      { id: 'camera', label: 'Angle & Zoom' },
                      { id: 'pose', label: 'Poses' },
                      { id: 'filter', label: 'Filters' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPhotoTab(t.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                        photoTab === t.id
                          ? 'bg-pink-500 text-white'
                          : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleTakePhoto}
                  title="Capture Clean Zero-HUD PNG [Space]"
                  className="h-9 px-4 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 border border-pink-100/60 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-[0_6px_20px_rgba(244,63,94,0.45)] cursor-pointer active:scale-95 transition shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span>Take Photo</span>
                </button>
              </div>

              {/* Active Tab Controls */}
              {photoTab === 'spots' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {PHOTO_SCENIC_SPOTS.filter((sp) => !sp.adminOnly || isAdmin).map((sp) => {
                    const active = hud.photoSpotId === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => commands?.goToPhotoSpot?.(sp.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold truncate cursor-pointer transition flex items-center justify-center gap-1 ${
                          active
                            ? 'bg-pink-500/25 border-pink-300 text-white'
                            : 'bg-white/[0.05] border-white/12 text-slate-200 hover:bg-white/[0.12]'
                        }`}
                      >
                        <span className="truncate">{sp.label}</span>
                        {sp.adminOnly && (
                          <span className="px-1 py-0.2 rounded bg-amber-400/25 text-amber-200 text-[8.5px] font-black shrink-0">
                            ADMIN
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {photoTab === 'camera' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    {PHOTO_ANGLE_OPTIONS.map((a) => {
                      const active = (hud.photoAngle ?? 'selfie') === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => commands?.setPhotoAngle?.(a.id)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                            active
                              ? 'bg-sky-400 text-slate-950 border-sky-200'
                              : 'bg-white/[0.05] border-white/12 text-slate-200 hover:bg-white/[0.12]'
                          }`}
                        >
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                  <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-200">
                    <span>Zoom</span>
                    <input
                      type="range"
                      min={0.55}
                      max={1.85}
                      step={0.03}
                      value={hud.photoZoom ?? 1}
                      onChange={(e) => commands?.setPhotoZoom?.(parseFloat(e.target.value))}
                      className="w-28 accent-pink-400 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {photoTab === 'pose' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {!canPoseInPhoto ? (
                    <span className="text-[11px] text-pink-200/90 px-1 py-1">
                      Posing on your {hud.isSittingOnBench ? 'bench seat' : 'Sakura Cycle'}! Dismount to use standing poses.
                    </span>
                  ) : (
                    PHOTO_POSE_OPTIONS.map((p) => {
                      const active = (hud.photoPose ?? null) === p.id;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => commands?.setPhotoPose?.(p.id)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                            active
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-white/[0.05] border-white/12 text-slate-200 hover:bg-white/[0.12]'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {photoTab === 'filter' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {PHOTO_FILTER_OPTIONS.map((f) => {
                    const active = (hud.photoFilter ?? 'original') === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => commands?.setPhotoFilter?.(f.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                          active
                            ? 'bg-white text-slate-950 border-white'
                            : 'bg-white/[0.05] border-white/12 text-slate-200 hover:bg-white/[0.12]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/30 shrink-0"
                          style={{ backgroundColor: f.dot }}
                        />
                        <span>{f.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* 1. Red Damage Vignette Flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 transition-opacity duration-75"
          style={{
            opacity: hud.damageFlash * 0.72,
            background:
              'radial-gradient(circle at center, rgba(239,68,68,0) 48%, rgba(220,38,38,0.58) 100%)',
          }}
        />
      )}

      {/* 1A. Live Compact Circular Radar Minimap (Zero Blur, Synced with HUD Layout Editor) */}
      <button
        type="button"
        onClick={() => {
          if (!radarLayout.editing) setMapOpen(true);
        }}
        title="Tap to open Sakura Map & Fast Travel [M]"
        className={`fixed z-20 rounded-full overflow-hidden bg-black/55 border border-white/35 shadow-[0_4px_12px_rgba(0,0,0,0.4)] pointer-events-auto active:scale-95 transition-transform cursor-pointer ${
          isTouch ? 'w-[50px] h-[50px]' : 'w-[76px] h-[76px]'
        }`}
        style={{
          left: 'calc(8px + env(safe-area-inset-left, 0px))',
          top: 'calc(40px + env(safe-area-inset-top, 0px))',
          transform: `translate(${radarLayout.dx}px, ${radarLayout.dy}px) scale(${radarLayout.scale})`,
          transformOrigin: 'left top',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <canvas ref={radarCanvasRef} width={160} height={160} className="w-full h-full block" />
        {!isTouch && (
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-black/75 border border-white/20 text-[7px] font-bold uppercase tracking-wider text-white/90">
            MAP
          </span>
        )}
      </button>

      {/* 1A-2. Admin-Only Safe-Zone Vehicle Garage + Real Flight Controls */}
      {isAdmin && !hud.inPvpZone && !hud.isDead && !hud.isRidingMetro && (
        <div
          className="fixed z-20 flex items-center gap-1.5 pointer-events-auto"
          style={{
            left: isTouch
              ? 'calc(66px + env(safe-area-inset-left, 0px))'
              : 'calc(92px + env(safe-area-inset-left, 0px))',
            top: 'calc(44px + env(safe-area-inset-top, 0px))',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMapOpen(false);
              setGarageOpen(true);
            }}
            title="Open Sakura Vehicle Garage [G]"
            className={`flex items-center gap-1 rounded-full bg-black/62 hover:bg-pink-600/80 border border-pink-300/45 text-white font-bold shadow-[0_4px_12px_rgba(0,0,0,0.45)] cursor-pointer active:scale-95 transition ${
              isTouch ? 'h-8 px-2.5 text-[10px]' : 'h-8 px-3 text-[11px]'
            }`}
          >
            <Car className="w-3.5 h-3.5 text-pink-300 shrink-0" />
            <span>
              {hud.activeVehicle
                ? hud.activeVehicle === 'gtr' ||
                  hud.activeVehicle === 'mustang' ||
                  hud.activeVehicle === 'supercar'
                  ? (CARS[hud.activeCarId ?? 'gtr15'] ?? CARS.gtr15).shortName
                  : SAKURA_VEHICLES[hud.activeVehicle].shortName
                : 'Garage'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
            onClick={() => {
              setMapOpen(false);
              setGarageOpen(false);
              commands?.toggleAdminFly?.();
            }}
            title="Toggle Admin Safe-Zone Real Flight [X]"
            className={`flex items-center gap-1 rounded-full border font-bold shadow-[0_4px_12px_rgba(0,0,0,0.45)] cursor-pointer active:scale-95 transition ${
              isTouch ? 'h-8 px-2.5 text-[10px]' : 'h-8 px-3 text-[11px]'
            } ${
              hud.isAdminFlying
                ? 'bg-sky-500/90 hover:bg-sky-400 border-sky-200 text-slate-950'
                : 'bg-black/62 hover:bg-sky-600/80 border-sky-300/45 text-white'
            }`}
          >
            <Wind className={`w-3.5 h-3.5 shrink-0 ${hud.isAdminFlying ? 'text-slate-950' : 'text-sky-300'}`} />
            <span>{hud.isAdminFlying ? 'Flying' : 'Fly'}</span>
          </button>

          {hud.activeVehicle && (
            <button
              type="button"
              onClick={() => commands?.selectVehicle?.(null)}
              title="Dismount Vehicle"
              className="h-8 px-2.5 rounded-full bg-rose-600/85 hover:bg-rose-500 border border-rose-200/45 text-white text-[10px] font-bold shadow cursor-pointer active:scale-95 transition"
            >
              Exit
            </button>
          )}
        </div>
      )}

      {/* 1A-2B. Non-Admin Cycle Dismount Pill (visible to ALL players riding a Cycle Stand bicycle) */}
      {!isAdmin && hud.activeVehicle === 'cycle' && !hud.isCycleTransitioning && !hud.inPvpZone && !hud.isDead && !hud.isRidingMetro && (
        <div
          className="fixed z-20 flex items-center gap-1.5 pointer-events-auto"
          style={{
            left: isTouch
              ? 'calc(66px + env(safe-area-inset-left, 0px))'
              : 'calc(92px + env(safe-area-inset-left, 0px))',
            top: 'calc(44px + env(safe-area-inset-top, 0px))',
          }}
        >
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-[#0c1424]/85 border border-teal-300/50 text-teal-100 text-[10.5px] font-bold shadow">
            <Bike className="w-3.5 h-3.5 text-teal-300 shrink-0" />
            <span>{hud.vehicleSpeedKmh ?? 0} km/h</span>
          </div>
          <button
            type="button"
            onClick={() => commands?.interactCycleStand?.()}
            title="Dismount / Park Cycle [F]"
            className="h-8 px-2.5 rounded-full bg-rose-600/90 hover:bg-rose-500 border border-rose-200/45 text-white text-[10.5px] font-bold shadow cursor-pointer active:scale-95 transition"
          >
            {hud.nearbyCycleStandName ? 'Park [F]' : 'Park Cycle [F]'}
          </button>
        </div>
      )}

      {/* 1A-2C. Roblox-Style Overhead Bubble Chat Button & Compact Composer (Top-Left below Radar) */}
      {!hud.isDead && (
        <div
          className="fixed z-20 flex flex-col items-start gap-1.5 pointer-events-auto"
          style={{
            left: 'calc(8px + env(safe-area-inset-left, 0px))',
            top: isTouch
              ? 'calc(96px + env(safe-area-inset-top, 0px))'
              : 'calc(124px + env(safe-area-inset-top, 0px))',
          }}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setBubbleChatOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    if (document.pointerLockElement) document.exitPointerLock?.();
                    requestAnimationFrame(() => chatInputRef.current?.focus());
                  }
                  return next;
                });
              }}
              title="Roblox-Style Head Bubble Chat [/]"
              className={`flex items-center gap-1.5 rounded-full border font-bold shadow-[0_4px_12px_rgba(0,0,0,0.45)] cursor-pointer active:scale-95 transition ${
                isTouch ? 'h-8 px-2.5 text-[10.5px]' : 'h-8 px-3 text-[11px]'
              } ${
                bubbleChatOpen
                  ? 'bg-white text-slate-950 border-white'
                  : 'bg-[#0b1120]/82 hover:bg-[#152038] border-white/30 text-white'
              }`}
            >
              <MessageCircle className={`w-3.5 h-3.5 shrink-0 ${bubbleChatOpen ? 'text-slate-900' : 'text-sky-300'}`} />
              <span>{bubbleChatOpen ? 'Close Chat' : isTouch ? 'Chat' : 'Chat [/]'}</span>
            </button>

            {!hud.inPvpZone && !hud.isRidingMetro && !hud.isCycleTransitioning && (
              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onGuestBlocked?.('Photo Mode & Selfie Spots');
                    return;
                  }
                  setBubbleChatOpen(false);
                  setMapOpen(false);
                  setGarageOpen(false);
                  commands?.enterPhotoMode?.();
                }}
                title={isGuest ? 'Sign in to use Photo Mode & Selfie Spots' : 'Open Interactive Photo Mode & Selfie Spots [P]'}
                className={`flex items-center gap-1.5 rounded-full border font-bold shadow-[0_4px_12px_rgba(0,0,0,0.45)] cursor-pointer active:scale-95 transition ${
                  isTouch ? 'h-8 px-2.5 text-[10.5px]' : 'h-8 px-3 text-[11px]'
                } ${
                  isGuest
                    ? 'bg-[#1a0d1d]/75 hover:bg-[#2a152e] border-amber-300/35 text-slate-200'
                    : 'bg-[#1a0d1d]/86 hover:bg-pink-600/90 border-pink-300/50 text-pink-100'
                }`}
              >
                {isGuest ? (
                  <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                )}
                <span>{isTouch ? 'Photo' : isGuest ? 'Photo' : 'Photo [P]'}</span>
              </button>
            )}
          </div>

          {bubbleChatOpen && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="w-[min(308px,84vw)] rounded-xl bg-[#0a0f1d]/92 border border-white/25 p-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.62)] flex flex-col gap-2"
            >
              {recentChatMessages.length > 0 && (
                <div className="flex flex-col gap-1 max-h-24 overflow-y-auto pr-1 text-[11px] leading-snug">
                  {recentChatMessages.slice(-4).map((m) => (
                    <div key={m.messageId} className="text-slate-200 break-words">
                      <span className="font-bold text-sky-300">{m.senderName}: </span>
                      <span>{m.text}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1">
                {QUICK_CHAT_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => submitBubbleChat(phrase)}
                    className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/22 border border-white/15 text-[10px] font-semibold text-white cursor-pointer active:scale-95 transition"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitBubbleChat(chatDraft);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  ref={chatInputRef}
                  type="text"
                  value={chatDraft}
                  maxLength={180}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Type message to pop on head..."
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-slate-900/95 border border-white/20 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  aria-label="Send Bubble Chat"
                  className="h-8 px-2.5 rounded-lg bg-white hover:bg-sky-100 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer active:scale-95 transition shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 1A-3. Admin-Only Live Flight Vertical Altitude Controls (Climb / Descend) */}
      {isAdmin && hud.isAdminFlying && !hud.inPvpZone && !hud.isDead && (
        <div
          className="fixed z-30 flex flex-col gap-2 pointer-events-auto"
          style={{
            right: 'calc(14px + env(safe-area-inset-right, 0px))',
            bottom: 'calc(70px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <button
            type="button"
            aria-label="Fly Up"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              commands?.setFlyVertical?.(1);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              commands?.setFlyVertical?.(0);
            }}
            onPointerCancel={() => commands?.setFlyVertical?.(0)}
            onPointerLeave={() => commands?.setFlyVertical?.(0)}
            className="w-11 h-11 rounded-full bg-sky-500/80 active:bg-sky-400 border border-sky-200/80 text-white flex flex-col items-center justify-center shadow-[0_4px_14px_rgba(14,165,233,0.45)] cursor-pointer touch-none select-none"
          >
            <ArrowUp className="w-4 h-4" strokeWidth={2.8} />
            <span className="text-[8px] font-mono font-black leading-none">UP</span>
          </button>
          <button
            type="button"
            aria-label="Fly Down"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              commands?.setFlyVertical?.(-1);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              commands?.setFlyVertical?.(0);
            }}
            onPointerCancel={() => commands?.setFlyVertical?.(0)}
            onPointerLeave={() => commands?.setFlyVertical?.(0)}
            className="w-11 h-11 rounded-full bg-black/68 active:bg-amber-500/85 border border-white/40 text-white flex flex-col items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.45)] cursor-pointer touch-none select-none"
          >
            <ArrowDown className="w-4 h-4" strokeWidth={2.8} />
            <span className="text-[8px] font-mono font-black leading-none">DN</span>
          </button>
        </div>
      )}

      {/* 1B. Top-Center Ultra-Compact Zone Indicator + Mobile Vitals Strip */}
      <div
        className="fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 max-w-[48vw] lg:max-w-none"
        style={{ top: 'calc(6px + env(safe-area-inset-top, 0px))' }}
      >
        <div
          className={`flex items-center gap-1 rounded-full border font-semibold tracking-wide shadow-[0_4px_12px_rgba(0,0,0,0.4)] ${
            isTouch ? 'px-2 h-6 text-[9.5px]' : 'px-3 h-8 text-xs'
          } ${
            hud.inPvpZone
              ? 'bg-rose-950/78 border-rose-300/50 text-white'
              : isGuest
                ? 'bg-[#0f1628]/88 border-amber-300/50 text-white'
                : 'bg-black/55 border-white/35 text-white'
          }`}
        >
          {isGuest ? (
            <>
              <Shield className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="font-bold text-amber-200 truncate max-w-[100px] sm:max-w-[140px]">
                {guestName}
              </span>
              <span className="opacity-45">·</span>
              <button
                type="button"
                onClick={() => onSignIn?.()}
                className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white hover:bg-amber-100 text-slate-950 font-extrabold text-[9.5px] sm:text-[10.5px] cursor-pointer active:scale-95 transition whitespace-nowrap"
              >
                <LogIn className="w-2.5 h-2.5 shrink-0" />
                <span>Sign In</span>
              </button>
              {onExitGuest && (
                <button
                  type="button"
                  onClick={() => onExitGuest()}
                  title="Log out Guest (temporary Guest ID will be lost)"
                  className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/25 hover:bg-rose-500/45 border border-rose-300/40 text-rose-100 font-bold text-[9.5px] sm:text-[10.5px] cursor-pointer active:scale-95 transition whitespace-nowrap"
                >
                  <LogOut className="w-2.5 h-2.5 shrink-0" />
                  <span className="hidden sm:inline">Log Out</span>
                </button>
              )}
            </>
          ) : (
            <>
              {hud.inPvpZone ? (
                <Swords className="w-3 h-3 text-rose-300 shrink-0" />
              ) : (
                <Shield className="w-3 h-3 text-emerald-300 shrink-0" />
              )}
              <span className="uppercase font-bold whitespace-nowrap">
                {hud.inPvpZone ? 'PVP' : 'Safe'}
              </span>
              <span className="opacity-45">·</span>
              <span className="inline-flex items-center gap-0.5 font-mono text-[9.5px] text-emerald-200 whitespace-nowrap">
                <Users className="w-2.5 h-2.5 shrink-0" />
                <span>{playerCount}/{maxPlayers}</span>
              </span>
              {!isTouch && (
                <>
                  <span className="opacity-45 hidden lg:inline">·</span>
                  <span className="text-white/85 truncate max-w-[130px] hidden lg:inline">{roomLabel}</span>
                </>
              )}
            </>
          )}
        </div>

        {/* Ultra-Slim Mobile HP / Kills Strip (Shown on all touch devices & narrow screens) */}
        {hud.inPvpZone && !hud.isDead && (
          <div
            className={`${
              isTouch ? 'flex' : 'flex lg:hidden'
            } items-center gap-2 px-2 py-0.5 rounded-full bg-black/58 border border-white/20 text-[9.5px] text-white`}
          >
            <div className="flex items-center gap-1">
              <div className="w-11 h-1.5 rounded-full bg-black/70 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <span className="font-mono font-bold tabular-nums">{hud.hp}</span>
            </div>
            <span className="opacity-35">|</span>
            <span className="font-mono">
              K <strong className="text-sky-300">{hud.kills}</strong>
            </span>
          </div>
        )}

        {/* Zone Transition Toast (hidden while Killer POV bar is active) */}
        {hud.zoneToast && !hud.isDead && (
          <div className="px-2.5 py-0.5 rounded-full bg-black/70 border border-white/25 text-[9.5px] font-medium text-white shadow text-center max-w-[80vw]">
            {hud.zoneToast}
          </div>
        )}
      </div>

      {/* 2. AMP-10 Optical Sniper Scope Overlay (ONLY inside Hospital PVP) */}
      {isScoped && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ opacity: scopeOpacity }}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, rgba(2,6,23,0) 0%, rgba(2,6,23,0.08) 33%, rgba(2,6,23,0.96) 44%, rgba(2,6,23,1) 60%)',
            }}
          />

          <svg
            viewBox="0 0 600 600"
            className="relative w-[min(78vmin,640px)] h-[min(78vmin,640px)]"
            aria-hidden="true"
          >
            <circle cx="300" cy="300" r="268" fill="none" stroke="rgba(56, 189, 248, 0.5)" strokeWidth="2" />
            <circle
              cx="300"
              cy="300"
              r="254"
              fill="none"
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth="1"
              strokeDasharray="6 10"
            />
            <line x1="34" y1="300" x2="286" y2="300" stroke="rgba(224,242,254,0.75)" strokeWidth="1.2" />
            <line x1="314" y1="300" x2="566" y2="300" stroke="rgba(224,242,254,0.75)" strokeWidth="1.2" />
            <line x1="300" y1="34" x2="300" y2="286" stroke="rgba(224,242,254,0.75)" strokeWidth="1.2" />
            <line x1="300" y1="314" x2="300" y2="566" stroke="rgba(224,242,254,0.75)" strokeWidth="1.2" />
            <line x1="34" y1="300" x2="155" y2="300" stroke="#38bdf8" strokeWidth="3.2" />
            <line x1="445" y1="300" x2="566" y2="300" stroke="#38bdf8" strokeWidth="3.2" />
            <line x1="300" y1="445" x2="300" y2="566" stroke="#38bdf8" strokeWidth="3.2" />
            {[-90, -60, -30, 30, 60, 90].map((off) => (
              <g key={off}>
                <line x1={300 + off} y1="294" x2={300 + off} y2="306" stroke="rgba(56,189,248,0.85)" strokeWidth="1.4" />
                <line x1="294" y1={300 + off} x2="306" y2={300 + off} stroke="rgba(56,189,248,0.85)" strokeWidth="1.4" />
              </g>
            ))}
            <circle cx="300" cy="300" r="3.2" fill="#38bdf8" />
            <circle cx="300" cy="300" r="1.4" fill="#ffffff" />
          </svg>

          <div className="absolute top-1/2 left-1/2 translate-x-[min(22vmin,170px)] -translate-y-4 font-mono-num text-xs text-sky-300 tracking-wider">
            <div className="font-semibold">{hud.scopeZoomIndex === 1 ? '5.0×' : '2.5×'} ZOOM</div>
            <div className="text-[10px] text-sky-400/80">SCROLL / Z</div>
          </div>
        </div>
      )}

      {/* 2B. MED-50 AR Crystal-Clear See-Through Red-Dot Scope Overlay (ONLY inside Hospital PVP) */}
      {isArScoped && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ opacity: arScopeOpacity }}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, rgba(2,6,23,0) 0%, rgba(2,6,23,0) 42%, rgba(2,6,23,0.38) 100%)',
            }}
          />

          <svg
            viewBox="0 0 420 420"
            className="relative w-[min(54vmin,420px)] h-[min(54vmin,420px)]"
            aria-hidden="true"
          >
            <rect x="190" y="24" width="40" height="22" rx="4" fill="#141820" stroke="#2c3442" strokeWidth="1.5" />
            <rect x="374" y="190" width="20" height="40" rx="4" fill="#141820" stroke="#2c3442" strokeWidth="1.5" />
            <circle cx="210" cy="210" r="160" fill="rgba(56, 189, 248, 0.025)" stroke="#12161e" strokeWidth="22" />
            <circle cx="210" cy="210" r="171" fill="none" stroke="rgba(148, 163, 184, 0.35)" strokeWidth="1.5" />
            <circle cx="210" cy="210" r="149" fill="none" stroke="rgba(203, 213, 225, 0.22)" strokeWidth="1.5" />
            <line x1="210" y1="168" x2="210" y2="186" stroke="rgba(255, 59, 92, 0.55)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="210" y1="234" x2="210" y2="252" stroke="rgba(255, 59, 92, 0.55)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="168" y1="210" x2="186" y2="210" stroke="rgba(255, 59, 92, 0.55)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="234" y1="210" x2="252" y2="210" stroke="rgba(255, 59, 92, 0.55)" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="210" cy="210" r="6.5" fill="rgba(255, 42, 75, 0.25)" />
            <circle cx="210" cy="210" r="2.8" fill="#ff2a4b" />
            <circle cx="210" cy="210" r="1.2" fill="#ffffff" />
          </svg>
        </div>
      )}

      {/* 3. Dynamic Center Crosshair (ONLY inside Hospital PVP when unscoped) */}
      {combatActive && !isScoped && !isArScoped && !hud.showcaseEmote && !mapOpen && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            {hud.weapon === 'scissors' ? (
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <path
                  d="M12 14 L18 22 L12 30"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M32 14 L26 22 L32 30"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="22" cy="22" r="2.2" fill="#e0f2fe" />
              </svg>
            ) : (
              <div className="relative w-16 h-16 flex items-center justify-center">
                <div className="w-1 h-1 rounded-full bg-sky-200 shadow-[0_0_6px_rgba(56,189,248,0.9)]" />
                <div className="absolute w-0.5 h-2.5 bg-sky-300" style={{ transform: `translateY(${-hud.spreadPx}px)` }} />
                <div className="absolute w-0.5 h-2.5 bg-sky-300" style={{ transform: `translateY(${hud.spreadPx}px)` }} />
                <div className="absolute h-0.5 w-2.5 bg-sky-300" style={{ transform: `translateX(${-hud.spreadPx}px)` }} />
                <div className="absolute h-0.5 w-2.5 bg-sky-300" style={{ transform: `translateX(${hud.spreadPx}px)` }} />
              </div>
            )}

            {hud.isReloading && (
              <div className="absolute top-9 flex flex-col items-center gap-1">
                <div className="w-16 h-1.5 rounded-full bg-slate-900/85 overflow-hidden border border-white/15">
                  <div
                    className="h-full bg-sky-400 transition-all duration-75"
                    style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold tracking-wider text-sky-300 uppercase">
                  Reloading
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Crisp Hit Marker */}
      {combatActive && hud.hitMarker !== 'none' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="scale-110">
            {(() => {
              const stroke =
                hud.hitMarker === 'kill'
                  ? '#f43f5e'
                  : hud.hitMarker === 'head'
                    ? '#facc15'
                    : '#f8fafc';
              return (
                <>
                  <line x1="6" y1="6" x2="13" y2="13" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="28" y1="6" x2="21" y2="13" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="6" y1="28" x2="13" y2="21" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="28" y1="28" x2="21" y2="21" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
                </>
              );
            })()}
          </svg>
        </div>
      )}

      {/* 5. Top-Right Compact Kill Feed */}
      {hud.killFeed.length > 0 && (
        <div
          className={`fixed flex flex-col items-end gap-0.5 ${
            isTouch ? 'top-12 right-2' : 'top-16 right-5 gap-1'
          }`}
        >
          {hud.killFeed.slice(0, isTouch ? 2 : 5).map((entry) => (
            <div
              key={entry.id}
              className={`flex items-center gap-1 rounded bg-[#0c1220]/75 border border-white/10 ${
                isTouch ? 'px-1.5 py-0.5 text-[9px]' : 'px-3 py-1 text-xs gap-2'
              }`}
            >
              <span className={entry.killer === 'YOU' ? 'font-semibold text-sky-300' : 'font-semibold text-rose-400'}>
                {entry.killer}
              </span>
              <span className="text-slate-400">[{entry.weapon}]</span>
              {entry.isHeadshot && <span className="text-amber-400 font-bold">HS</span>}
              <span className={entry.victim === 'YOU' ? 'font-semibold text-sky-300' : 'font-semibold text-rose-300'}>
                {entry.victim}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 6. CoD-Style Killer POV Spectate Broadcast HUD (Center 100% Clear — Watch Killer Gameplay Until Respawn) */}
      {hud.isDead && (
        <>
          {/* Subtle crimson killcam edge frame (no center blur or obstruction) */}
          <div
            className="fixed inset-0 z-20 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at center, rgba(15,23,42,0) 56%, rgba(190,18,60,0.28) 100%)',
            }}
          />

          {/* Top-Center Killer POV Broadcast Strip */}
          <div
            className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center gap-1.5 px-3 w-[min(460px,94vw)]"
            style={{ top: 'calc(54px + env(safe-area-inset-top, 0px))' }}
          >
            <div className="w-full rounded-xl bg-[#0a0f1d]/92 border border-rose-500/65 shadow-[0_12px_36px_rgba(0,0,0,0.65)] overflow-hidden">
              <div className="h-1 w-full bg-gradient-to-r from-rose-600 via-rose-400 to-amber-400" />
              <div className="px-3.5 py-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                    <Skull className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-rose-300">
                      <Eye className="w-3 h-3 shrink-0" />
                      <span>KILLER FPP POV</span>
                      {hud.killerIsBot && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9px]">
                          AI BOT
                        </span>
                      )}
                      {hud.killerWasHeadshot && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-400/25 border border-amber-300/50 text-amber-200 text-[9px]">
                          HEADSHOT
                        </span>
                      )}
                    </div>
                    <div className="text-sm sm:text-base font-display font-bold text-white truncate">
                      {hud.killerName ?? 'Hospital Rival'}
                    </div>
                  </div>
                </div>

                {hud.killerWeapon && (
                  <div className="shrink-0 text-right">
                    <div className="text-[9px] uppercase tracking-wider text-slate-400">Weapon</div>
                    <div className="text-xs font-semibold text-sky-300">{hud.killerWeapon}</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom-Center Compact Respawn Countdown Bar */}
          <div
            className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(460px,94vw)]"
            style={{ bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="rounded-xl bg-[#0a0f1d]/92 border border-white/20 px-3.5 py-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.7)]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-medium">
                  Spectating Killer · Respawning in{' '}
                  <strong className="font-mono-num text-rose-300 text-sm">
                    {hud.respawnTimer.toFixed(1)}s
                  </strong>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => commands?.respawnNow()}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <Swords className="w-3 h-3" />
                    <span>Respawn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => commands?.resetPlayer()}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-emerald-200 text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <Shield className="w-3 h-3" />
                    <span>Safe Zone</span>
                  </button>
                </div>
              </div>

              <div className="mt-2 w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-sky-400 transition-all duration-75"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        ((hud.respawnDuration - hud.respawnTimer) / Math.max(0.1, hud.respawnDuration)) * 100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* 7. Sakura Village & Hospital Map + Fast Travel Drawer [M] */}
      {mapOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs pointer-events-auto p-4">
          <div className="w-[min(760px,96vw)] max-h-[88vh] overflow-y-auto rounded-2xl bg-[#0d1222]/96 border border-white/15 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <MapIcon className="w-4 h-4 text-pink-300" />
                <h3 className="font-display text-sm font-bold tracking-wider uppercase text-white">
                  Sakura Village &amp; Hospital PVP Map
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMapOpen(false)}
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* Live Canvas Minimap */}
              <div className="md:col-span-5 flex flex-col items-center gap-2.5">
                <canvas
                  ref={minimapCanvasRef}
                  width={260}
                  height={260}
                  className="w-[260px] h-[260px] rounded-xl border border-white/15 bg-[#0a0f24]"
                />
                <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-300">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-500/80 border border-rose-300 inline-block" />
                    Hospital PVP
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
                    You
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-yellow-300 inline-block" />
                    Metro
                  </span>
                </div>
              </div>

              {/* Fast Travel Landmarks */}
              <div className="md:col-span-7 flex flex-col gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300 mb-1.5">
                    {isGuest ? <Lock className="w-3.5 h-3.5 text-amber-300" /> : <Swords className="w-3.5 h-3.5" />}
                    <span>
                      Sakura General Hospital (PVP Zone{isGuest ? ' · Sign In Required' : ' · Weapons Equipped'})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PVP_SPOTS.map((spot) => (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => {
                          setMapOpen(false);
                          if (isGuest) {
                            onGuestBlocked?.('Hospital PVP Arena');
                            return;
                          }
                          commands?.teleportToSpot(spot.id);
                        }}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer transition-colors ${
                          isGuest
                            ? 'bg-white/[0.04] hover:bg-amber-500/15 border-amber-400/30 text-slate-300'
                            : 'bg-rose-500/15 hover:bg-rose-500/30 border-rose-400/40 text-rose-100'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span>{spot.icon}</span>
                          <span className="truncate">{spot.name}</span>
                        </span>
                        {isGuest && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Sakura Village (Safe Zone · No PVP · Weapons Removed)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SAFE_SPOTS.filter((spot) => !spot.adminOnly || isAdmin).map((spot) => (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => {
                          commands?.teleportToSpot(spot.id);
                          setMapOpen(false);
                        }}
                        className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/40 text-left text-xs text-slate-200 hover:text-white cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span>{spot.icon}</span>
                          <span className="truncate">{spot.name}</span>
                        </span>
                        {spot.adminOnly && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/45 text-amber-200 text-[8.5px] font-black shrink-0">
                            ADMIN
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-pink-300 mb-1.5">
                    {isGuest ? <Lock className="w-3.5 h-3.5 text-amber-300" /> : <Camera className="w-3.5 h-3.5" />}
                    <span>Scenic Selfie &amp; Photo Spots {isGuest ? '· Sign In Required' : '[P]'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PHOTO_SCENIC_SPOTS.filter((ps) => !ps.adminOnly || isAdmin).map((ps) => (
                      <button
                        key={ps.id}
                        type="button"
                        onClick={() => {
                          setMapOpen(false);
                          if (isGuest) {
                            onGuestBlocked?.('Photo Mode & Selfie Spots');
                            return;
                          }
                          commands?.goToPhotoSpot?.(ps.id);
                        }}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left text-xs font-semibold cursor-pointer transition-colors ${
                          isGuest
                            ? 'bg-white/[0.04] hover:bg-amber-500/15 border-amber-400/30 text-slate-300'
                            : 'bg-pink-500/15 hover:bg-pink-500/30 border-pink-300/40 text-pink-100'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Camera className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                          <span className="truncate">{ps.label}</span>
                        </span>
                        {isGuest ? (
                          <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                        ) : ps.adminOnly ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/45 text-amber-200 text-[8.5px] font-black shrink-0">
                            ADMIN
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7B. Redesigned 34-Vehicle Garage & Paint Studio Modal [G] */}
      {isAdmin && !hud.inPvpZone && !hud.isDead && (
        <VehicleGarageModal
          open={garageOpen}
          onClose={() => setGarageOpen(false)}
          activeVehicle={hud.activeVehicle ?? null}
          activeCarId={hud.activeCarId ?? 'gtr15'}
          activeSkin={
            hud.activeCarSkinConfig ?? (CARS[hud.activeCarId ?? 'gtr15'] ?? CARS.gtr15).defaultSkin
          }
          onSelectStudioVehicle={(carId, skin) => commands?.selectStudioVehicle?.(carId, skin)}
          onUpdateSkin={(patch) => commands?.updateStudioSkin?.(patch)}
          onSelectLightRide={(ride) => commands?.selectVehicle?.(ride)}
        />
      )}

      {/* 7C. Live Car / Superbike Telemetry & Paint Quick-Bar in Sakura Safe Zone */}
      {(hud.activeVehicle === 'gtr' ||
        hud.activeVehicle === 'mustang' ||
        hud.activeVehicle === 'supercar') &&
        !hud.inPvpZone &&
        !hud.isDead &&
        !garageOpen && (() => {
          const curCarId = hud.activeCarId ?? 'gtr15';
          const curMeta = CARS[curCarId] ?? CARS.gtr15;
          const curSkin = hud.activeCarSkinConfig ?? curMeta.defaultSkin;
          return (
            <div className="fixed bottom-20 lg:bottom-20 left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[94vw] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0c1018]/92 border border-white/20 shadow-xl overflow-x-auto">
              {/* Compact Live Tachometer: Gear + Speed + RPM + DRIFT */}
              <div className="flex items-center gap-1.5 pr-2 border-r border-white/15 font-mono tabular-nums shrink-0">
                <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-sky-200 font-black text-[11px]">
                  {hud.carGear === 0 ? 'R' : `G${hud.carGear ?? 1}`}
                </span>
                <span className="text-xs font-bold text-white whitespace-nowrap">
                  {hud.vehicleSpeedKmh ?? 0} km/h
                </span>
                <div className="w-12 h-2 rounded-full bg-white/10 overflow-hidden hidden sm:block">
                  <div
                    className={`h-full transition-all duration-75 ${
                      (hud.carRpm ?? 0) > 0.85
                        ? 'bg-rose-500'
                        : (hud.carRpm ?? 0) > 0.6
                          ? 'bg-amber-400'
                          : 'bg-sky-400'
                    }`}
                    style={{ width: `${Math.round((hud.carRpm ?? 0.14) * 100)}%` }}
                  />
                </div>
                {hud.carDrifting && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/30 border border-amber-400/70 text-amber-200 font-black text-[10px] tracking-wider">
                    DRIFT
                  </span>
                )}
              </div>

              <span className="text-[11px] font-extrabold text-white px-1 shrink-0 whitespace-nowrap">
                {curMeta.shortName}
              </span>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setGarageOpen(true)}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Paintbrush className="w-3 h-3" />
                  <span>Garage &amp; Skins</span>
                </button>
              )}

              {CURATED_SKINS.slice(0, 5).map((sw) => {
                const isSelected =
                  !curSkin.customSkinDataUrl &&
                  curSkin.bodyColor.toLowerCase() === sw.bodyColor.toLowerCase() &&
                  curSkin.livery === sw.livery;
                return (
                  <button
                    key={sw.name}
                    type="button"
                    onClick={() =>
                      commands?.updateStudioSkin?.({
                        bodyColor: sw.bodyColor,
                        finish: sw.finish,
                        accentColor: sw.accentColor,
                        livery: sw.livery,
                        customSkinDataUrl: undefined,
                        customSkinName: undefined,
                      })
                    }
                    title={sw.name}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10.5px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.15]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${sw.bodyColor} 55%, ${sw.accentColor} 55%)`,
                      }}
                    />
                    <span className="hidden md:inline">{sw.name}</span>
                  </button>
                );
              })}
            </div>
          );
        })()}

      {/* 8. Sakura Metro Interactive Prompt (Zero Blur) */}
      {hud.metroPrompt && !hud.isDead && (
        <div className="fixed top-14 sm:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1 rounded-full bg-black/68 border border-white/35 text-[11px] sm:text-xs text-white shadow-lg">
          <TrainFront className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="font-medium whitespace-nowrap hidden sm:inline">{hud.metroPrompt}</span>
          <button
            type="button"
            onClick={() => commands?.toggleMetroRide()}
            className="px-3 py-1 rounded-full bg-white/85 hover:bg-white text-[#191919] font-bold text-[11px] cursor-pointer active:scale-95 transition"
          >
            {hud.isRidingMetro ? 'Exit Metro' : 'Board Metro'}
          </button>
          {hud.isRidingMetro && (
            <button
              type="button"
              onClick={() => commands?.toggleMetroSit()}
              className="px-3 py-1 rounded-full bg-black/40 hover:bg-black/60 border border-white/50 text-white font-semibold text-[11px] cursor-pointer active:scale-95 transition"
            >
              {hud.isSeatedInMetro ? 'Stand' : 'Sit'}
            </button>
          )}
        </div>
      )}

      {/* 8B. Sakura City Cycle Stand, Parked Cycle, Bench & Scenic Photo Spot Prompts (Zero Blur) */}
      {!hud.isDead &&
        !hud.inPvpZone &&
        !hud.isRidingMetro &&
        !hud.metroPrompt &&
        !hud.isCycleTransitioning &&
        (hud.nearbyParkedCycle ||
          hud.nearbyCycleStandName ||
          hud.isSittingOnBench ||
          hud.nearbyBenchLabel ||
          hud.nearbyPhotoSpotName) && (
          <div className="fixed top-14 sm:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex flex-wrap items-center justify-center gap-2 max-w-[92vw]">
            {hud.nearbyPhotoSpotName && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1f0d22]/92 border border-pink-300/70 text-[11px] sm:text-xs text-white shadow-lg">
                {isGuest ? (
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Camera className="w-4 h-4 text-pink-300 shrink-0" />
                )}
                <span className="font-semibold whitespace-nowrap hidden sm:inline">
                  {hud.nearbyPhotoSpotName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      onGuestBlocked?.('Photo Mode & Selfie Spots');
                      return;
                    }
                    commands?.enterPhotoMode?.(hud.nearbyPhotoSpotId);
                  }}
                  className={`px-3 py-1 rounded-full font-extrabold text-[11px] cursor-pointer active:scale-95 transition whitespace-nowrap ${
                    isGuest
                      ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                      : 'bg-pink-400 hover:bg-pink-300 text-slate-950'
                  }`}
                >
                  {isGuest ? 'Sign in for Photo Spot' : 'Open Photo Spot [P]'}
                </button>
              </div>
            )}

            {hud.nearbyParkedCycle && !hud.activeVehicle && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#08171c]/90 border border-emerald-300/65 text-[11px] sm:text-xs text-white shadow-lg">
                {isGuest ? (
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Bike className="w-4 h-4 text-emerald-300 shrink-0" />
                )}
                <span className="font-semibold whitespace-nowrap hidden sm:inline">
                  Parked Sakura Cycle
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      onGuestBlocked?.('Sakura Cycle Riding');
                      return;
                    }
                    commands?.interactCycleStand?.();
                  }}
                  className={`px-3 py-1 rounded-full font-extrabold text-[11px] cursor-pointer active:scale-95 transition whitespace-nowrap ${
                    isGuest
                      ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                  }`}
                >
                  {isGuest ? 'Sign in to Ride Cycle' : 'Pick Up Cycle [E]'}
                </button>
              </div>
            )}

            {hud.nearbyCycleStandName && !hud.nearbyParkedCycle && (!hud.activeVehicle || hud.activeVehicle === 'cycle') && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#08171c]/90 border border-teal-300/60 text-[11px] sm:text-xs text-white shadow-lg">
                {isGuest ? (
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Bike className="w-4 h-4 text-teal-300 shrink-0" />
                )}
                <span className="font-semibold whitespace-nowrap hidden sm:inline">
                  {hud.nearbyCycleStandName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      onGuestBlocked?.('Sakura Cycle Riding');
                      return;
                    }
                    commands?.interactCycleStand?.();
                  }}
                  className={`px-3 py-1 rounded-full font-extrabold text-[11px] cursor-pointer active:scale-95 transition whitespace-nowrap ${
                    isGuest
                      ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                      : 'bg-teal-400 hover:bg-teal-300 text-slate-950'
                  }`}
                >
                  {isGuest
                    ? 'Sign in to Ride Cycle'
                    : hud.activeVehicle === 'cycle'
                      ? 'Park Cycle [F]'
                      : 'Pick Up Cycle [E]'}
                </button>
              </div>
            )}

            {(hud.isSittingOnBench || (hud.nearbyBenchLabel && !hud.activeVehicle)) && (() => {
              const totalSeats = hud.benchSeatTotal ?? 3;
              const isCamp = Boolean(hud.nearbyBenchIsCampfire);
              const isSwing = Boolean(hud.nearbyBenchIsSwing || hud.isSwinging);
              const icon = isSwing ? '🌿' : isCamp ? '🔥' : '🪑';
              const borderClass = isSwing
                ? 'border-emerald-300/60 bg-[#0d1d16]/90'
                : isCamp
                  ? 'border-amber-300/65 bg-[#21130b]/92'
                  : 'border-pink-300/55 bg-[#19111f]/90';
              const actionBtnClass = isSwing
                ? 'bg-emerald-300 hover:bg-emerald-200 text-slate-950'
                : isCamp
                  ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                  : 'bg-pink-200 hover:bg-white text-slate-950';
              const actionLabel = hud.isSittingOnBench
                ? isSwing
                  ? 'Hop Off [F]'
                  : 'Stand Up [F]'
                : isSwing
                  ? 'Ride Swing [F]'
                  : isCamp
                    ? 'Sit by Fire [F]'
                    : 'Sit on Bench [F]';
              return (
                <div className={`flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-full border text-[11px] sm:text-xs text-white shadow-lg ${borderClass}`}>
                  <span className="text-sm leading-none" aria-hidden="true">{icon}</span>
                  <span className="font-semibold whitespace-nowrap hidden sm:inline">
                    {hud.nearbyBenchLabel ?? 'Sakura Bench'}
                    {typeof hud.benchOccupiedCount === 'number' && (
                      <span className="ml-1.5 text-white/80 font-mono text-[10.5px]">
                        ({hud.benchOccupiedCount}/{totalSeats})
                      </span>
                    )}
                  </span>
                  {hud.isSwinging && (
                    <span className="hidden md:inline text-[10.5px] font-semibold text-emerald-200/95">
                      W/S Swing Higher
                    </span>
                  )}
                  {hud.isSittingOnBench && (
                    <button
                      type="button"
                      onClick={() => commands?.switchBenchSeat?.()}
                      className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-[10.5px] cursor-pointer active:scale-95 transition whitespace-nowrap"
                    >
                      {isSwing ? 'Swing' : 'Seat'} {(hud.benchSeatIndex ?? 0) + 1}/{totalSeats} · Switch [Q]
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => commands?.toggleBenchSit?.()}
                    className={`px-3 py-1 rounded-full font-extrabold text-[11px] cursor-pointer active:scale-95 transition whitespace-nowrap ${actionBtnClass}`}
                  >
                    {actionLabel}
                  </button>
                </div>
              );
            })()}
          </div>
        )}

      {/* Desktop-only bottom dock (no floating keyboard-hint clutter on mobile or desktop) */}

      {/* 10. Desktop Bottom HUD Dock (Hidden on Mobile/Touch and during Killer POV Spectate) */}
      {!isTouch && !hud.isDead && (
        <div className="hidden lg:block fixed bottom-4 left-1/2 -translate-x-1/2 w-[min(1080px,96vw)] pointer-events-auto">
        {hud.inPvpZone ? (
          /* FULL HOSPITAL PVP COMBAT DOCK */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch rounded-2xl bg-black/68 border border-white/25 px-3.5 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.45)]">
            {/* LEFT: Vitals */}
            <div className="lg:col-span-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 font-mono-num">
                  <span className="text-slate-400 text-[11px] uppercase tracking-wide">HP</span>
                  <span className={`font-bold ${hpPct < 30 ? 'text-rose-400' : 'text-white'}`}>
                    {hud.hp}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono-num text-[11px]">
                  <span className="text-slate-300">
                    K <strong className="text-sky-300">{hud.kills}</strong>
                  </span>
                  <span className="text-slate-400">
                    Streak <strong className="text-amber-300">{hud.streak}</strong>
                  </span>
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    hpPct > 50 ? 'bg-sky-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-wide text-slate-400 whitespace-nowrap">
                  {hud.isSliding ? 'Sliding' : hud.isAirborne ? 'Airborne' : 'Slide'}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-75"
                    style={{ width: `${hud.stamina}%` }}
                  />
                </div>
                <button
                  type="button"
                  title="Respawn at Hospital Courtyard"
                  onClick={() => commands?.respawnNow()}
                  className="p-1 rounded-md bg-white/[0.05] hover:bg-white/[0.12] text-slate-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* CENTER: 3 Weapons + Ammo + Surge Nova + Emotes */}
            <div className="lg:col-span-5 lg:border-l lg:border-r lg:border-white/10 lg:px-3 flex flex-col justify-between gap-2">
              <div className="grid grid-cols-3 gap-1.5">
                {ARENA_WEAPON_LIST.map((w) => {
                  const active = hud.weapon === w.id;
                  const Icon = w.id === 'scissors' ? Scissors : w.id === 'surgeBlaster' ? Crosshair : Zap;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => commands?.selectWeapon(w.id as ArenaWeaponId)}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.09] hover:text-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-semibold truncate">
                          <Icon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          <span className="truncate">{w.shortName}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">{w.role}</div>
                      </div>
                      <span className="font-mono-num text-[10px] text-slate-400 shrink-0">[{w.slot}]</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {activeSpec.isMelee ? (
                    <span className="text-xs font-medium text-cyan-300 whitespace-nowrap">
                      LMB Snip · RMB Heavy Lunge
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => commands?.triggerReload()}
                      className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] cursor-pointer"
                    >
                      <span className="font-mono-num text-sm font-bold text-white">{hud.ammo}</span>
                      <span className="font-mono-num text-xs text-slate-400">/ {hud.maxAmmo}</span>
                      <span className="text-[10px] text-sky-300 ml-1">[R]</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => commands?.triggerSurgeAbility()}
                    disabled={!abilityReady}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      abilityReady
                        ? 'bg-blue-500/25 border-blue-400 text-blue-100 hover:bg-blue-500/35 cursor-pointer'
                        : 'bg-white/[0.04] border-white/10 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Flame className="w-3 h-3 text-sky-300" />
                    <span>{abilityReady ? 'Surge Nova [E]' : `${hud.abilityCooldown.toFixed(1)}s`}</span>
                  </button>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-400 mr-0.5 shrink-0" />
                    {QUICK_EMOTES.map((em) => {
                      const active = hud.showcaseEmote === em.id;
                      return (
                        <button
                          key={em.id}
                          type="button"
                          onClick={() => commands?.triggerShowcaseEmote(active ? null : em.id)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                              : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.1] hover:text-white'
                          }`}
                        >
                          {em.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: Live Area Players + Map + TPP/FPP + Audio */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{roomLabel}</span>
                  <span className="font-mono-num font-bold text-white">
                    {playerCount}/{maxPlayers}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMapOpen(true)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-500/20 border border-pink-400/45 hover:bg-pink-500/35 text-[11px] font-semibold text-pink-100 cursor-pointer whitespace-nowrap"
                  >
                    <MapIcon className="w-3 h-3" />
                    <span>Map</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => commands?.togglePerspective()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3 h-3" />
                  <span>{hud.perspective.toUpperCase()}</span>
                </button>
                <button
                  type="button"
                  title={audioMuted ? 'Unmute Audio' : 'Mute Audio'}
                  onClick={onToggleAudioMuted}
                  className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 hover:bg-white/[0.12] text-slate-300 hover:text-white cursor-pointer"
                >
                  {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* SAKURA VILLAGE SAFE ZONE EXPLORATION BAR (Translucent Roblox Glass) */
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-black/68 border border-white/25 px-4 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Shield className="w-4 h-4" />
                <span>{isGuest ? 'Guest Safe Zone' : 'Safe Zone'}</span>
              </div>
              <span className="hidden sm:inline text-slate-600">|</span>
              {isGuest ? (
                <div className="hidden sm:flex items-center gap-2 text-[11px] text-amber-200">
                  <span className="font-mono font-bold">{guestName}</span>
                  <span className="text-slate-400">· Walk, Benches &amp; Metro</span>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2 font-mono-num text-[11px] text-slate-300">
                  <Users className="w-3.5 h-3.5 text-emerald-300" />
                  <span>
                    {roomLabel} <strong className="text-white">{playerCount}/{maxPlayers}</strong>
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onGuestBlocked?.('Hospital PVP Arena');
                    return;
                  }
                  commands?.teleportToSpot('hosp_gate');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold tracking-wide cursor-pointer transition-colors whitespace-nowrap ${
                  isGuest
                    ? 'bg-white/[0.08] hover:bg-amber-500/20 border border-amber-300/40 text-amber-100'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                {isGuest ? <Lock className="w-3.5 h-3.5 text-amber-300" /> : <Swords className="w-3.5 h-3.5" />}
                <span>Enter Hospital PVP</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMapOpen(false);
                    setGarageOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fuchsia-500/25 border border-fuchsia-400/50 hover:bg-fuchsia-500/40 text-fuchsia-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>
                    {hud.activeVehicle
                      ? `Driving ${
                          hud.activeVehicle === 'gtr' ||
                          hud.activeVehicle === 'mustang' ||
                          hud.activeVehicle === 'supercar'
                            ? (CARS[hud.activeCarId ?? 'gtr15'] ?? CARS.gtr15).shortName
                            : SAKURA_VEHICLES[hud.activeVehicle].shortName
                        } [G]`
                      : 'Garage (34) [G]'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onGuestBlocked?.('Photo Mode & Selfie Spots');
                    return;
                  }
                  commands?.enterPhotoMode?.();
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  isGuest
                    ? 'bg-white/[0.06] border-amber-300/35 hover:bg-amber-500/15 text-slate-200'
                    : 'bg-pink-500/25 border-pink-300/55 hover:bg-pink-500/40 text-pink-100'
                }`}
              >
                {isGuest ? <Lock className="w-3.5 h-3.5 text-amber-300" /> : <Camera className="w-3.5 h-3.5" />}
                <span>{isGuest ? 'Photo Mode' : 'Photo Mode [P]'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-500/20 border border-pink-400/45 hover:bg-pink-500/35 text-pink-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Sakura Map</span>
              </button>

              {isAdmin && (
                <div className="hidden md:flex items-center gap-1 pl-1">
                  <Sparkles className="w-3 h-3 text-amber-400 mr-0.5 shrink-0" />
                  {QUICK_EMOTES.map((em) => {
                    const active = hud.showcaseEmote === em.id;
                    return (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => commands?.triggerShowcaseEmote(active ? null : em.id)}
                        className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                            : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.1] hover:text-white'
                        }`}
                      >
                        {em.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => commands?.togglePerspective()}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{hud.perspective.toUpperCase()} [V]</span>
              </button>

              <button
                type="button"
                title={audioMuted ? 'Unmute Audio' : 'Mute Audio'}
                onClick={onToggleAudioMuted}
                className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 hover:bg-white/[0.12] text-slate-300 hover:text-white cursor-pointer"
              >
                {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        )}
        </div>
      )}

      {/* 11. Petalfall Fishing Pier Minigame HUD & Fishing Shop (Admin-Only until made public) */}
      {isAdmin && <FishingOverlay hud={hud} commands={commands} />}
    </div>
  );
}
