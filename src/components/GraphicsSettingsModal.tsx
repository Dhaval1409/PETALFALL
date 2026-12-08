import {
  Crosshair,
  Gauge,
  Minus,
  Move,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  CAMERA_SENSITIVITY_PRESETS,
  DEFAULT_CAMERA_SENSITIVITY,
  DEFAULT_MUSIC_VOLUME,
  detectRecommendedGraphics,
  GRAPHICS_PRESET_CONFIGS,
  type FpsLimit,
  type GraphicsPreset,
  type GraphicsSettings,
  type ShadowQuality,
} from '../types/graphics';
import { GameButton } from './GameButton';

interface GraphicsSettingsModalProps {
  open: boolean;
  settings: GraphicsSettings;
  onChange: (next: GraphicsSettings) => void;
  onOpenCustomHud?: () => void;
  onClose: () => void;
}

const PRESET_ORDER: GraphicsPreset[] = ['low', 'medium', 'high', 'ultra'];

const FPS_OPTIONS: Array<{ value: FpsLimit; label: string; tag: string }> = [
  { value: 30, label: '30', tag: 'Battery' },
  { value: 60, label: '60', tag: 'Cool' },
  { value: 90, label: '90', tag: 'Smooth' },
  { value: 120, label: '120', tag: 'Pro' },
  { value: 240, label: '240 / Max', tag: 'Ultra' },
];

const RES_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0.65, label: '65%' },
  { value: 0.72, label: '72%' },
  { value: 0.85, label: '85%' },
  { value: 1.0, label: '100%' },
  { value: 1.35, label: 'HD' },
  { value: 2.0, label: 'Max' },
];

const SHADOW_OPTIONS: Array<{ value: ShadowQuality; label: string }> = [
  { value: 'off', label: 'Off (Fastest)' },
  { value: 'fast', label: 'Fast' },
  { value: 'soft', label: 'Soft HD' },
];

export function GraphicsSettingsModal({
  open,
  settings,
  onChange,
  onOpenCustomHud,
  onClose,
}: GraphicsSettingsModalProps) {
  if (!open) return null;

  const applyPreset = (preset: GraphicsPreset) => {
    const cfg = GRAPHICS_PRESET_CONFIGS[preset];
    onChange({
      ...settings,
      preset,
      resolutionScale: cfg.resolutionScale,
      shadows: cfg.shadows,
      drawDistance: cfg.drawDistance,
      worldAnimations: cfg.worldAnimations,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 select-none"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-[min(540px,96vw)] max-h-[90dvh] overflow-y-auto studio-scroll rounded-2xl bg-[#0e1322]/96 border border-white/25 p-4 sm:p-5 shadow-[0_24px_70px_rgba(0,0,0,0.75)] text-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/15">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white/12 border border-white/30 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold tracking-wider uppercase">
                {onOpenCustomHud ? 'Game Settings · HD & Custom HUD' : 'Graphics & FPS Settings'}
              </h2>
              <p className="text-[11px] text-white/65">
                {onOpenCustomHud
                  ? 'Customize button positions, HD resolution & FPS live'
                  : 'Changes apply live without restarting your match'}
              </p>
            </div>
          </div>

          <GameButton
            variant="glass"
            onClick={onClose}
            aria-label="Close Graphics Settings"
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </GameButton>
        </div>

        <div className="mt-4 space-y-4">
          {/* 0. In-Game Custom HUD Button Position & Size Editor */}
          {onOpenCustomHud && (
            <button
              type="button"
              onClick={onOpenCustomHud}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-gradient-to-r from-sky-500/20 via-indigo-500/18 to-violet-500/20 hover:from-sky-500/30 hover:to-violet-500/30 border border-sky-300/40 text-left transition-all cursor-pointer active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-sky-400/20 border border-sky-300/45 flex items-center justify-center shrink-0">
                  <Move className="w-4 h-4 text-sky-200" />
                </div>
                <div>
                  <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-white uppercase">
                    Custom HUD Layout
                  </div>
                  <div className="text-[10.5px] text-sky-100/80">
                    Drag &amp; resize Fire, ADS, Reload, Grenade, Jump &amp; Joystick
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white text-[#141722] text-[10px] font-black uppercase tracking-wider shrink-0">
                Edit HUD
              </span>
            </button>
          )}

          {/* 1. Graphics Quality Presets */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Graphics Quality</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PRESET_ORDER.map((preset) => {
                const cfg = GRAPHICS_PRESET_CONFIGS[preset];
                const active = settings.preset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`flex flex-col items-start text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer active:scale-[0.98] ${
                      active
                        ? 'bg-white text-[#141722] border-white shadow-[0_0_18px_rgba(255,255,255,0.28)]'
                        : 'bg-white/[0.05] hover:bg-white/[0.11] text-white border-white/15'
                    }`}
                  >
                    <span className="font-display text-xs sm:text-sm font-bold tracking-wide">
                      {cfg.label}
                    </span>
                    <span
                      className={`text-[10px] leading-tight mt-0.5 ${
                        active ? 'text-[#141722]/75 font-medium' : 'text-white/60'
                      }`}
                    >
                      {cfg.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Frame Rate Target (FPS) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80">
                <Gauge className="w-3.5 h-3.5 text-emerald-300" />
                <span>Frame Rate (FPS)</span>
              </div>
              <span className="text-[10px] text-white/55">Matches screen Hz up to 240 FPS</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {FPS_OPTIONS.map((opt) => {
                const active = settings.fpsLimit === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...settings, fpsLimit: opt.value })}
                    className={`flex flex-col items-center justify-center py-2 px-1.5 rounded-xl border transition-all cursor-pointer active:scale-[0.98] ${
                      active
                        ? 'bg-emerald-400 text-slate-950 border-emerald-200 font-bold shadow-[0_0_16px_rgba(52,211,153,0.35)]'
                        : 'bg-white/[0.05] hover:bg-white/[0.11] text-white border-white/15'
                    }`}
                  >
                    <span className="font-mono text-xs sm:text-sm font-black leading-none">
                      {opt.label}
                    </span>
                    <span
                      className={`text-[9px] mt-1 uppercase tracking-wider ${
                        active ? 'text-slate-900/80 font-bold' : 'text-white/55'
                      }`}
                    >
                      {opt.tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Resolution Scale */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/80 mb-2">
              <span>Render Resolution</span>
              <span className="font-mono text-sky-300">
                {settings.resolutionScale >= 1.9
                  ? 'Native Max'
                  : `${Math.round(settings.resolutionScale * 100)}%`}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {RES_OPTIONS.map((opt) => {
                const active = Math.abs(settings.resolutionScale - opt.value) < 0.04;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...settings, resolutionScale: opt.value })}
                    className={`py-1.5 rounded-lg border text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-400 text-slate-950 border-sky-200'
                        : 'bg-white/[0.05] hover:bg-white/[0.11] text-white/85 border-white/15'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Dynamic Shadows */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/80 mb-2">
              Dynamic Shadows
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SHADOW_OPTIONS.map((opt) => {
                const active = settings.shadows === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...settings, shadows: opt.value })}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#141722] border-white'
                        : 'bg-white/[0.05] hover:bg-white/[0.11] text-white/85 border-white/15'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Camera Sensitivity (0% – 100%, Low / Medium / High presets + custom slider) */}
          <div className="p-3 rounded-xl border border-white/15 bg-white/[0.04]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/85">
                <Crosshair className="w-3.5 h-3.5 text-sky-300" />
                <span>Camera Sensitivity</span>
              </div>
              <span className="font-mono text-xs font-black text-sky-300">
                {Math.round(settings.cameraSensitivity ?? DEFAULT_CAMERA_SENSITIVITY)}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 mb-3">
              {CAMERA_SENSITIVITY_PRESETS.map((preset) => {
                const current = Math.round(
                  settings.cameraSensitivity ?? DEFAULT_CAMERA_SENSITIVITY,
                );
                const active = current === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onChange({ ...settings, cameraSensitivity: preset.value })
                    }
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer active:scale-[0.98] ${
                      active
                        ? 'bg-sky-400 text-slate-950 border-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                        : 'bg-white/[0.05] hover:bg-white/[0.11] text-white/85 border-white/15'
                    }`}
                  >
                    {preset.label}{' '}
                    <span
                      className={`font-mono text-[10px] ${
                        active ? 'text-slate-900/80' : 'text-white/55'
                      }`}
                    >
                      {preset.value}%
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-[10px] font-mono text-white/50 w-7">0%</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(settings.cameraSensitivity ?? DEFAULT_CAMERA_SENSITIVITY)}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    cameraSensitivity: Math.max(0, Math.min(100, Number(e.target.value))),
                  })
                }
                aria-label="Camera Sensitivity"
                className="flex-1 h-2 rounded-full accent-sky-400 cursor-pointer"
              />
              <span className="text-[10px] font-mono text-white/50 w-9 text-right">100%</span>
            </div>
          </div>

          {/* 5B. Lobby & Sakura City Music Audio Volume */}
          {(() => {
            const musicVol = Math.round(settings.musicVolume ?? DEFAULT_MUSIC_VOLUME);
            const setVol = (v: number) =>
              onChange({
                ...settings,
                musicVolume: Math.round(Math.max(0, Math.min(100, v))),
              });
            return (
              <div className="p-3 rounded-xl border border-white/15 bg-white/[0.04]">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/85">
                    {musicVol === 0 ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                    )}
                    <span>Music Volume (Lobby &amp; Sakura)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-xs font-black text-amber-300">
                      {musicVol === 0 ? 'Muted' : `${musicVol}%`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVol(musicVol === 0 ? DEFAULT_MUSIC_VOLUME : 0)}
                      className="px-2 py-0.5 rounded-md border border-white/15 bg-white/[0.07] hover:bg-white/[0.14] text-[10px] font-bold uppercase text-white/85 cursor-pointer"
                    >
                      {musicVol === 0 ? 'Unmute' : 'Mute'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVol(musicVol - 10)}
                    aria-label="Decrease music volume"
                    className="w-7 h-7 rounded-lg border border-white/15 bg-white/[0.07] hover:bg-white/[0.15] flex items-center justify-center text-white cursor-pointer shrink-0 active:scale-95"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={musicVol}
                    onChange={(e) => setVol(Number(e.target.value))}
                    aria-label="Music Volume"
                    className="flex-1 h-2 rounded-full accent-amber-400 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => setVol(musicVol + 10)}
                    aria-label="Increase music volume"
                    className="w-7 h-7 rounded-lg border border-white/15 bg-white/[0.07] hover:bg-white/[0.15] flex items-center justify-center text-white cursor-pointer shrink-0 active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 6. PVP Smooth Boost & Silky Camera Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...settings, pvpBoost: !settings.pvpBoost })}
              className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                settings.pvpBoost
                  ? 'bg-rose-500/18 border-rose-400/55 text-white'
                  : 'bg-white/[0.04] border-white/15 text-white/75'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <Swords className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-bold">PVP FPS Boost</div>
                  <div className="text-[10px] text-white/60 leading-snug">
                    Trims distant village load during Hospital gunfights
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                  settings.pvpBoost ? 'bg-rose-400 text-slate-950' : 'bg-white/15 text-white/70'
                }`}
              >
                {settings.pvpBoost ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...settings, smoothCamera: !settings.smoothCamera })}
              className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                settings.smoothCamera
                  ? 'bg-sky-500/18 border-sky-400/55 text-white'
                  : 'bg-white/[0.04] border-white/15 text-white/75'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <Zap className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-bold">Silky Aim &amp; Look</div>
                  <div className="text-[10px] text-white/60 leading-snug">
                    Removes mobile touch jitter for PC-smooth panning
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                  settings.smoothCamera ? 'bg-sky-400 text-slate-950' : 'bg-white/15 text-white/70'
                }`}
              >
                {settings.smoothCamera ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 pt-3 border-t border-white/15 flex items-center justify-between gap-2">
          <GameButton
            variant="glass"
            onClick={() =>
              onChange({
                ...detectRecommendedGraphics(),
                cameraSensitivity: settings.cameraSensitivity ?? DEFAULT_CAMERA_SENSITIVITY,
                musicVolume: settings.musicVolume ?? DEFAULT_MUSIC_VOLUME,
              })
            }
            className="flex items-center gap-1.5 px-3.5 h-9 rounded-full text-xs font-bold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Auto-Detect</span>
          </GameButton>

          <GameButton
            variant="active"
            onClick={onClose}
            className="px-5 h-9 rounded-full text-xs font-black tracking-wide uppercase"
          >
            Apply &amp; Play
          </GameButton>
        </div>
      </div>
    </div>
  );
}
