import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Footprints,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Moon,
  Paintbrush,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  TrainFront,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type { SakuraVehicleId } from '../types/arena';
import {
  VIKIKI_FAST_TRAVEL_SPOTS,
  type VikikiTimePreset,
} from '../three/vikikiWorld';
import { CARS, CURATED_SKINS } from '../three/vehicles/carCatalog';
import { VehicleGarageModal } from './VehicleGarageModal';
import type {
  VikikiCommandBridge,
  VikikiHudSnapshot,
} from './VikikiViewport';

interface VikikiHudProps {
  hud: VikikiHudSnapshot;
  commands: VikikiCommandBridge | null;
  timePreset: VikikiTimePreset;
  onCycleTimePreset: () => void;
  audioMuted: boolean;
  onToggleAudioMuted: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenGraphics: () => void;
  onExitToLobby: () => void;
}

const RIDE_OPTIONS: Array<{
  id: SakuraVehicleId | null;
  label: string;
  keyHint: string;
}> = [
  { id: null, label: 'Walk', keyHint: '1' },
  { id: 'cycle', label: 'Bicycle', keyHint: '2' },
  { id: 'scooter', label: 'Scooter', keyHint: '3' },
  { id: 'hoverboard', label: 'Board', keyHint: '4' },
  { id: 'gtr', label: 'GT-R', keyHint: '5' },
  { id: 'mustang', label: 'Mustang', keyHint: '6' },
];

export function VikikiHud({
  hud,
  commands,
  timePreset,
  onCycleTimePreset,
  audioMuted,
  onToggleAudioMuted,
  isFullscreen,
  onToggleFullscreen,
  onOpenGraphics,
  onExitToLobby,
}: VikikiHudProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [garageTab, setGarageTab] = useState<'fleet' | 'studio'>('fleet');
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullMapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeCarId = hud.activeCarId ?? 'gtr15';
  const activeCarMeta = CARS[activeCarId] ?? CARS.gtr15;
  const activeCarSkinConfig = hud.activeCarSkinConfig ?? activeCarMeta.defaultSkin;

  // Hotkeys: M = Coastal Map, G = 34-Vehicle Garage, H = Collapse/Expand Cinema HUD
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyM') {
        setMapOpen((v) => !v);
      } else if (e.code === 'KeyG') {
        setGarageTab('fleet');
        setGarageOpen((v) => !v);
      } else if (e.code === 'KeyH') {
        setDockCollapsed((v) => !v);
      } else if (e.code === 'Escape') {
        if (garageOpen) setGarageOpen(false);
        else if (mapOpen) setMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mapOpen, garageOpen]);

  // Repaint live minimap & full map canvas
  useEffect(() => {
    if (miniCanvasRef.current) {
      commands?.drawMinimap(miniCanvasRef.current);
    }
    if (mapOpen && fullMapCanvasRef.current) {
      commands?.drawMinimap(fullMapCanvasRef.current);
    }
  }, [commands, hud.playerX, hud.playerZ, hud.playerYaw, mapOpen]);

  const timeLabel =
    timePreset === 'auto'
      ? `Auto · ${hud.phaseLabel}`
      : timePreset === 'day'
        ? 'Summer Day'
        : timePreset === 'sunset'
          ? 'Golden Sunset'
          : 'Coastal Night';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Minimal Top Bar (Zero backdrop-blur over active WebGL canvas) */}
      <header
        className="fixed top-0 left-0 right-0 flex items-center justify-between gap-2 px-3 py-2.5"
        style={{
          paddingTop: 'calc(8px + env(safe-area-inset-top, 0px))',
          paddingLeft: 'calc(10px + env(safe-area-inset-left, 0px))',
          paddingRight: 'calc(10px + env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Left: Lobby Return & Current Vikiki District */}
        <div className="pointer-events-auto flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExitToLobby}
            className="flex items-center gap-1.5 px-3 h-9 rounded-lg bg-[#0d1626]/90 hover:bg-[#15243d] border border-white/15 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Lobby</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 px-3 h-9 rounded-lg bg-[#0d1626]/88 border border-white/12 text-xs text-slate-100 min-w-0">
            <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-display font-bold tracking-wide truncate">VIKIKI</span>
            <span className="text-white/35" aria-hidden="true">·</span>
            <span className="text-sky-200 truncate">{hud.zoneName}</span>
            <span className="hidden md:inline text-white/35" aria-hidden="true">·</span>
            <span className="hidden md:inline text-slate-400 font-mono tabular-nums text-[11px] whitespace-nowrap">
              2 km × 2 km Coast
            </span>
          </div>
        </div>

        {/* Right: Shader Style, Sky Time Switcher, Map, Audio, Graphics, Fullscreen */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => commands?.cycleShaderStyle()}
            title="Cycle Visual Style: Natural / Aesthetic / Classic"
            className="flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-[#0d1626]/90 hover:bg-[#15243d] border border-white/15 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="hidden lg:inline">
              {hud.shaderStyle === 'aesthetic'
                ? 'Aesthetic'
                : hud.shaderStyle === 'original'
                  ? 'Classic'
                  : 'Natural'}
            </span>
          </button>

          <button
            type="button"
            onClick={onCycleTimePreset}
            title="Cycle Sky: Auto / Summer Day / Golden Sunset / Coastal Night"
            className="flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-[#0d1626]/90 hover:bg-[#15243d] border border-white/15 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hud.phaseLabel === 'Golden Sunset' ? (
              <Sunset className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : hud.phaseLabel === 'Coastal Night' ? (
              <Moon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span className="hidden md:inline">{timeLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setMapOpen(true)}
            title="Open 2 km × 2 km Coastal Map & Fast Travel (M)"
            className="flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Map</span>
          </button>

          <button
            type="button"
            onClick={onToggleAudioMuted}
            aria-label={audioMuted ? 'Unmute coastal audio' : 'Mute coastal audio'}
            className="w-9 h-9 rounded-lg bg-[#0d1626]/90 hover:bg-[#15243d] border border-white/15 text-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            {audioMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
          </button>

          <button
            type="button"
            onClick={onOpenGraphics}
            aria-label="Graphics settings"
            className="w-9 h-9 rounded-lg bg-[#0d1626]/90 hover:bg-[#15243d] border border-white/15 text-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="w-9 h-9 rounded-lg bg-[#0d1626]/90 hover:bg-[#15243d] border border-white/15 text-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Subtle Top-Center Coastal Toast */}
      {hud.toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 max-w-[90vw] px-4 py-2 rounded-lg bg-[#0d1626]/95 border border-sky-400/40 text-sky-100 text-xs font-medium shadow-lg text-center">
          {hud.toastMessage}
        </div>
      )}

      {/* Compact Top-Right Corner Coastal Radar (Hidden when Cinema HUD collapsed) */}
      {!dockCollapsed && (
        <button
          type="button"
          onClick={() => setMapOpen(true)}
          title="Click to open full 2 km × 2 km Vikiki Map"
          className="pointer-events-auto hidden md:block fixed top-14 right-3 w-32 h-32 rounded-xl overflow-hidden border border-white/20 bg-[#0d1626]/92 shadow-lg cursor-pointer group"
        >
          <canvas ref={miniCanvasRef} width={160} height={160} className="w-full h-full block" />
          <span className="absolute bottom-1 left-1.5 right-1.5 text-[10px] font-mono text-white/90 bg-black/55 rounded px-1 py-0.5 text-center truncate">
            M · 2 km Map
          </span>
        </button>
      )}

      {/* Context-Sensitive World Interactable Prompt ([E] / Tap) */}
      {(hud.nearbyInteractable || hud.isSitting) && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={() => commands?.triggerInteract()}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#0b1526]/95 hover:bg-[#132542] border border-sky-400/60 text-left shadow-xl transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-md bg-sky-500 text-white font-mono text-xs font-black flex items-center justify-center shrink-0">
              E
            </span>
            <div className="leading-tight">
              <div className="text-xs font-bold text-white whitespace-nowrap">
                {hud.isSitting ? 'Stand Up' : hud.nearbyInteractable?.label}
              </div>
              {!hud.isSitting && hud.nearbyInteractable?.detail && (
                <div className="text-[11px] text-sky-200/80 max-w-[260px] truncate">
                  {hud.nearbyInteractable.detail}
                </div>
              )}
            </div>
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div
        className="pointer-events-auto fixed bottom-3 left-1/2 -translate-x-1/2 max-w-[94vw] flex flex-col items-center gap-1.5"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0d1626]/90 hover:bg-[#162640] border border-white/15 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide HUD (H)</span>
            </>
          )}
        </button>

        {!dockCollapsed &&
          !hud.isRidingTrain &&
          (hud.activeVehicle === 'gtr' ||
            hud.activeVehicle === 'mustang' ||
            hud.activeVehicle === 'supercar') && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0d1626]/95 border border-sky-400/35 shadow-xl max-w-[94vw] overflow-x-auto">
              <span className="text-[11px] font-extrabold text-white px-1 shrink-0 whitespace-nowrap">
                {activeCarMeta.shortName}
              </span>
              <button
                type="button"
                onClick={() => {
                  setGarageTab('studio');
                  setGarageOpen(true);
                }}
                className="flex items-center gap-1 px-2 h-6 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Paintbrush className="w-3 h-3" />
                <span>Paint &amp; Skins</span>
              </button>
              <span className="h-4 w-px bg-white/15 shrink-0" />
              {CURATED_SKINS.slice(0, 6).map((sw) => {
                const active =
                  !activeCarSkinConfig.customSkinDataUrl &&
                  activeCarSkinConfig.bodyColor.toLowerCase() === sw.bodyColor.toLowerCase() &&
                  activeCarSkinConfig.livery === sw.livery;
                return (
                  <button
                    key={sw.name}
                    type="button"
                    onClick={() =>
                      commands?.updateStudioSkin({
                        bodyColor: sw.bodyColor,
                        finish: sw.finish,
                        accentColor: sw.accentColor,
                        livery: sw.livery,
                        customSkinDataUrl: undefined,
                        customSkinName: undefined,
                      })
                    }
                    title={sw.name}
                    className={`flex items-center gap-1.5 px-2 h-6 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.15] hover:text-white'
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
          )}

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0d1626]/94 border border-white/15 shadow-2xl">
            {/* Ride / Transport Segmented Controls */}
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/35">
              {RIDE_OPTIONS.map((opt) => {
                const active = !hud.isRidingTrain && hud.activeVehicle === opt.id;
                const Icon =
                  opt.id === null
                    ? Footprints
                    : opt.id === 'cycle'
                      ? Bike
                      : opt.id === 'gtr' || opt.id === 'mustang' || opt.id === 'supercar'
                        ? Car
                        : opt.id === 'hoverboard'
                          ? Sparkles
                          : Wind;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => commands?.selectVehicle(opt.id)}
                    title={`${opt.label} (${opt.keyHint})`}
                    className={`flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="w-px h-6 bg-white/15 hidden sm:block" />

            {/* 34-Vehicle Garage & Customizer Modal [G] */}
            <button
              type="button"
              onClick={() => {
                setGarageTab('fleet');
                setGarageOpen(true);
              }}
              title="Open 34-Vehicle Garage & Paint Studio (G)"
              className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Car className="w-3.5 h-3.5 shrink-0" />
              <span>Garage (34)</span>
            </button>

            {/* Camera POV Toggle */}
            <button
              type="button"
              onClick={() => commands?.togglePerspective()}
              title="Switch TPP / FPP Camera (V)"
              className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-sky-300" />
              <span>{hud.perspective.toUpperCase()}</span>
            </button>

            {/* Bicycle / Coastal Bell */}
            <button
              type="button"
              onClick={() => commands?.ringBikeBell()}
              title="Ring Coastal Bicycle Bell (B)"
              className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">Bell</span>
            </button>

            {/* Live Speedometer / Gear / RPM / Drift / Train Readout */}
            <div className="flex items-center gap-2 px-2.5 h-8 rounded-lg bg-black/45 text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap">
              {hud.isRidingTrain ? (
                <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                  <TrainFront className="w-3.5 h-3.5" />
                  <span>Enoden · {hud.speedKmh} km/h</span>
                </span>
              ) : hud.carGear !== undefined ? (
                <>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-sky-200 font-black text-[11px]">
                    {hud.carGear === 0 ? 'R' : `G${hud.carGear}`}
                  </span>
                  <span className="font-bold text-white">{hud.speedKmh} km/h</span>
                  <div className="w-14 h-2 rounded-full bg-white/10 overflow-hidden hidden sm:block">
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
                </>
              ) : (
                <span>{hud.speedKmh} km/h</span>
              )}
              {hud.boostSecondsLeft > 0 && (
                <span className="text-sky-300">· Boost {hud.boostSecondsLeft}s</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Full Interactive 1.6 km x 1.6 km Vikiki Coastal Map & Fast Travel Modal */}
      {mapOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setMapOpen(false)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-[#0d1626] border border-white/15 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left: Live 1.6 km Coastal Map Canvas */}
            <div className="md:col-span-7 p-4 flex flex-col gap-3 border-b md:border-b-0 md:border-r border-white/10">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Vikiki · Shiozaki Coast
                  </h2>
                  <p className="text-xs text-slate-400">
                    2 km × 2 km Open World · Trams (green), Monorail (cyan) &amp; Player (gold)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMapOpen(false)}
                  className="md:hidden w-8 h-8 rounded-lg bg-white/10 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative aspect-square w-full max-h-[440px] rounded-xl overflow-hidden border border-white/15 bg-[#0e4a8a]">
                <canvas
                  ref={fullMapCanvasRef}
                  width={512}
                  height={512}
                  className="w-full h-full block"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                <span>
                  Pos: {Math.round(hud.playerX)}m, {Math.round(hud.playerZ)}m · Alt{' '}
                  {Math.round(hud.playerY)}m
                </span>
                <span>Controls: WASD · Shift Boost · E Interact · V POV</span>
              </div>
            </div>

            {/* Right: 10 Scenic Fast-Travel Landmarks */}
            <div className="md:col-span-5 p-4 flex flex-col gap-2 max-h-[540px] overflow-y-auto">
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-semibold text-slate-300">
                  Fast Travel Landmarks ({VIKIKI_FAST_TRAVEL_SPOTS.length})
                </span>
                <button
                  type="button"
                  onClick={() => setMapOpen(false)}
                  className="hidden md:flex w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {VIKIKI_FAST_TRAVEL_SPOTS.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => {
                    commands?.teleportToSpot(spot.id);
                    setMapOpen(false);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg bg-white/5 hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/50 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-white">{spot.name}</div>
                  <div className="text-[11px] text-slate-400">{spot.district}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <VehicleGarageModal
        key={`${garageOpen}-${garageTab}`}
        open={garageOpen}
        onClose={() => setGarageOpen(false)}
        activeVehicle={hud.activeVehicle}
        activeCarId={activeCarId}
        activeSkin={activeCarSkinConfig}
        initialTab={garageTab}
        onSelectStudioVehicle={(carId, skin) => commands?.selectStudioVehicle(carId, skin)}
        onUpdateSkin={(patch) => commands?.updateStudioSkin(patch)}
        onSelectLightRide={(ride) => commands?.selectVehicle(ride)}
      />
    </div>
  );
}
