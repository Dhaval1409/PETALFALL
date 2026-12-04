import { useMemo, useRef, useState } from 'react';
import {
  Bike,
  Car,
  Check,
  Download,
  Paintbrush,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { SakuraVehicleId } from '../types/arena';
import { isBikeId } from '../three/vehicles/carBuilder';
import {
  ACCENT_SWATCHES,
  CAR_ORDER,
  CARS,
  CURATED_SKINS,
} from '../three/vehicles/carCatalog';
import {
  loadSavedCarSkinConfig,
  resetCarSkinConfig,
} from '../three/vehicles/skinApplier';
import { downloadVehicleUvTemplatePng } from '../three/vehicles/textures';
import type {
  CarId,
  CarSkinConfig,
  LiveryPattern,
  PaintFinish,
  WheelFinish,
} from '../three/vehicles/types';

export interface VehicleGarageModalProps {
  open: boolean;
  onClose: () => void;
  activeVehicle: SakuraVehicleId | null;
  activeCarId: CarId;
  activeSkin: CarSkinConfig;
  onSelectStudioVehicle: (carId: CarId, skin?: CarSkinConfig) => void;
  onUpdateSkin: (patch: Partial<CarSkinConfig>) => void;
  onSelectLightRide: (ride: 'cycle' | 'scooter' | 'hoverboard' | null) => void;
  initialTab?: 'fleet' | 'studio';
}

const FINISH_OPTIONS: Array<{ id: PaintFinish; label: string }> = [
  { id: 'gloss', label: 'Gloss' },
  { id: 'metallic', label: 'Metallic' },
  { id: 'satin', label: 'Satin' },
  { id: 'carbon', label: 'Carbon' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'pearlescent', label: 'Pearl' },
];

const LIVERY_OPTIONS: Array<{ id: LiveryPattern; label: string }> = [
  { id: 'none', label: 'Clean' },
  { id: 'center-stripe', label: 'Center Stripe' },
  { id: 'twin-stripe', label: 'Twin Stripe' },
  { id: 'racing-side', label: 'Side Stripe' },
  { id: 'two-tone', label: 'Two-Tone' },
  { id: 'carbon-hood', label: 'Carbon Hood' },
  { id: 'gulf-heritage', label: 'Heritage' },
  { id: 'stealth-camo', label: 'Stealth Camo' },
  { id: 'checkered-flag', label: 'Checkered' },
  { id: 'gt-roundel', label: 'GT Roundel' },
  { id: 'sunset-fade', label: 'Sunset Fade' },
  { id: 'apex-chevron', label: 'Apex Chevron' },
];

const WHEEL_FINISH_OPTIONS: Array<{ id: WheelFinish; label: string; swatch: string }> = [
  { id: 'gloss-black', label: 'Gloss Black', swatch: '#14161a' },
  { id: 'gunmetal', label: 'Gunmetal', swatch: '#464b56' },
  { id: 'satin-bronze', label: 'Bronze', swatch: '#7a5b3e' },
  { id: 'gold', label: 'Gold', swatch: '#c99a3b' },
  { id: 'chrome', label: 'Chrome', swatch: '#e5e9f0' },
];

const CALIPER_PRESETS = ['#dc2626', '#f59e0b', '#22c55e', '#38bdf8', '#facc15', '#ffffff'];
const HEADLIGHT_PRESETS = ['#e0f2fe', '#ffffff', '#fde68a', '#38bdf8', '#f43f5e', '#4ade80'];
const POPUP_CAR_IDS = new Set<CarId>(['jdm180', 'nsx92', 'rx7fd']);

export function VehicleGarageModal({
  open,
  onClose,
  activeVehicle,
  activeCarId,
  activeSkin,
  onSelectStudioVehicle,
  onUpdateSkin,
  onSelectLightRide,
  initialTab = 'fleet',
}: VehicleGarageModalProps) {
  const [tab, setTab] = useState<'fleet' | 'studio'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'car' | 'bike'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isStudioMounted =
    activeVehicle === 'gtr' || activeVehicle === 'mustang' || activeVehicle === 'supercar';
  const activeMeta = CARS[activeCarId] ?? CARS.gtr15;
  const activeIsBike = isBikeId(activeCarId);
  const hasPopups = POPUP_CAR_IDS.has(activeCarId);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CAR_ORDER.map((id) => CARS[id]).filter((meta) => {
      if (categoryFilter !== 'all' && meta.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        meta.fullName.toLowerCase().includes(q) ||
        meta.shortName.toLowerCase().includes(q) ||
        meta.chassisCode.toLowerCase().includes(q) ||
        meta.drivetrain.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery]);

  if (!open) return null;

  const handleUploadWrap = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        onUpdateSkin({
          customSkinDataUrl: dataUrl,
          customSkinName: file.name,
          customSkinWidth: img.naturalWidth,
          customSkinHeight: img.naturalHeight,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c1018] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#101521] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Car className="h-4 w-4 text-sky-400 shrink-0" />
              <h2 className="text-sm font-black uppercase tracking-wider text-white sm:text-base">
                Vehicle Garage &amp; Paint Studio
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400 truncate">
              {isStudioMounted
                ? `Active: ${activeMeta.fullName} · ${activeMeta.horsepower} · ${activeMeta.drivetrain}`
                : '28 Sculpted Cars · 6 Superbikes · Live PBR Paint, Liveries & Custom UV Wraps'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Primary Tabs */}
            <div className="flex rounded-lg border border-white/10 bg-[#090c13] p-0.5">
              <button
                type="button"
                onClick={() => setTab('fleet')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  tab === 'fleet'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Car className="h-3.5 w-3.5" />
                Fleet (34)
              </button>
              <button
                type="button"
                onClick={() => setTab('studio')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  tab === 'studio'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Paintbrush className="h-3.5 w-3.5" />
                Paint &amp; Skins
              </button>
            </div>

            {activeVehicle && (
              <button
                type="button"
                onClick={() => onSelectLightRide(null)}
                className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 transition cursor-pointer"
              >
                On Foot
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close garage"
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {tab === 'fleet' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Filter & Search Bar + Light Street Rides */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 bg-[#0e131e] px-4 py-2.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'car', 'bike'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      categoryFilter === cat
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat === 'bike' && <Bike className="h-3.5 w-3.5" />}
                    {cat === 'car' && <Car className="h-3.5 w-3.5" />}
                    {cat === 'all' ? 'All (34)' : cat === 'car' ? 'Cars (28)' : 'Superbikes (6)'}
                  </button>
                ))}

                <span className="mx-1 hidden h-4 w-px bg-white/10 sm:inline-block" />

                {/* Quick Light Rides */}
                {(
                  [
                    { id: 'cycle', label: 'Cycle' },
                    { id: 'scooter', label: 'Scooter' },
                    { id: 'hoverboard', label: 'Hoverboard' },
                  ] as const
                ).map((ride) => {
                  const selected = activeVehicle === ride.id;
                  return (
                    <button
                      key={ride.id}
                      type="button"
                      onClick={() => {
                        onSelectLightRide(selected ? null : ride.id);
                        onClose();
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        selected
                          ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {ride.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search model or chassis..."
                  className="w-full rounded-lg border border-white/10 bg-[#080b11] py-1.5 pl-8 pr-3 text-[11px] text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            {/* 34-Vehicle Grid */}
            <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
              {filteredVehicles.map((meta) => {
                const isSelected = isStudioMounted && activeCarId === meta.id;
                const savedSkin = loadSavedCarSkinConfig(meta.id);
                return (
                  <div
                    key={meta.id}
                    className={`group flex flex-col justify-between rounded-xl border p-3 transition ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/12'
                        : 'border-white/10 bg-[#121723] hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm border border-white/30"
                              style={{ backgroundColor: savedSkin.bodyColor }}
                            />
                            <span className="truncate text-xs font-extrabold text-white">
                              {meta.shortName}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[10px] text-slate-400">
                            {meta.fullName}
                          </p>
                        </div>
                        <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          {meta.category === 'bike' ? 'BIKE' : meta.chassisCode}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[10px] font-medium text-slate-300">
                        <span>{meta.horsepower}</span>
                        <span className="text-slate-500">{meta.drivetrain}</span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStudioVehicle(meta.id);
                          onClose();
                        }}
                        className={`flex-1 rounded-lg py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                        }`}
                      >
                        {isSelected ? 'Driving Now' : 'Drive Now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStudioVehicle(meta.id);
                          setTab('studio');
                        }}
                        title="Customize Paint & Livery"
                        className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                      >
                        Paint
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* TAB 2: LIVE PAINT, LIVERY, WHEELS, AERO & CUSTOM UV WRAP STUDIO */
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4 sm:p-5">
            {/* Active Vehicle Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#121723] px-4 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-4 w-4 rounded border border-white/30"
                    style={{ backgroundColor: activeSkin.bodyColor }}
                  />
                  <span className="text-sm font-black text-white">{activeMeta.fullName}</span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {activeMeta.horsepower} · {activeMeta.drivetrain}
                  </span>
                </div>
                {!isStudioMounted && (
                  <p className="mt-1 text-[11px] text-amber-300">
                    Spawn this vehicle to preview live paint changes in the 3D world.
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!isStudioMounted && (
                  <button
                    type="button"
                    onClick={() => onSelectStudioVehicle(activeCarId, activeSkin)}
                    className="rounded-lg bg-sky-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                  >
                    Spawn &amp; Drive
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const fresh = resetCarSkinConfig(activeCarId);
                    onUpdateSkin({
                      ...fresh,
                      customSkinDataUrl: undefined,
                      customSkinName: undefined,
                    });
                  }}
                  className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-white/10 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Factory Spec
                </button>
              </div>
            </div>

            {/* Curated Studio Swatches (25 iconic paints & liveries) */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  Curated Factory &amp; Racing Presets ({CURATED_SKINS.length})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
                {CURATED_SKINS.map((sw) => {
                  const matched =
                    !activeSkin.customSkinDataUrl &&
                    activeSkin.bodyColor.toLowerCase() === sw.bodyColor.toLowerCase() &&
                    activeSkin.finish === sw.finish &&
                    activeSkin.livery === sw.livery;
                  return (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() => {
                        if (!isStudioMounted) {
                          onSelectStudioVehicle(activeCarId, {
                            ...activeSkin,
                            bodyColor: sw.bodyColor,
                            finish: sw.finish,
                            accentColor: sw.accentColor,
                            livery: sw.livery,
                            customSkinDataUrl: undefined,
                            customSkinName: undefined,
                          });
                        } else {
                          onUpdateSkin({
                            bodyColor: sw.bodyColor,
                            finish: sw.finish,
                            accentColor: sw.accentColor,
                            livery: sw.livery,
                            customSkinDataUrl: undefined,
                            customSkinName: undefined,
                          });
                        }
                      }}
                      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition cursor-pointer ${
                        matched
                          ? 'border-amber-400 bg-amber-400/15 text-white'
                          : 'border-white/10 bg-[#121723] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded border border-white/25"
                        style={{
                          background: `linear-gradient(135deg, ${sw.bodyColor} 60%, ${sw.accentColor} 60%)`,
                        }}
                      />
                      <span className="truncate text-[10px] font-bold">{sw.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Two-column detailed tuning controls */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Left Column: Paint, Finish, Livery, Accent */}
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#121723] p-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                    Body Color &amp; Paint Finish
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={activeSkin.bodyColor}
                      onChange={(e) =>
                        onUpdateSkin({
                          bodyColor: e.target.value,
                          customSkinDataUrl: undefined,
                          customSkinName: undefined,
                        })
                      }
                      className="h-8 w-12 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                    <div className="grid flex-1 grid-cols-3 gap-1">
                      {FINISH_OPTIONS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onUpdateSkin({ finish: f.id })}
                          className={`rounded-md border px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                            activeSkin.finish === f.id
                              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                              : 'border-white/10 bg-[#0b0f17] text-slate-400 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                    Livery Pattern
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LIVERY_OPTIONS.map((liv) => (
                      <button
                        key={liv.id}
                        type="button"
                        onClick={() =>
                          onUpdateSkin({
                            livery: liv.id,
                            customSkinDataUrl: undefined,
                            customSkinName: undefined,
                          })
                        }
                        className={`rounded-md border px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                          !activeSkin.customSkinDataUrl && activeSkin.livery === liv.id
                            ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                            : 'border-white/10 bg-[#0b0f17] text-slate-400 hover:text-white'
                        }`}
                      >
                        {liv.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                    Accent &amp; Stripe Color
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="color"
                      value={activeSkin.accentColor}
                      onChange={(e) => onUpdateSkin({ accentColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                    {ACCENT_SWATCHES.map((ac) => (
                      <button
                        key={ac.name}
                        type="button"
                        title={ac.name}
                        onClick={() => onUpdateSkin({ accentColor: ac.hex })}
                        className={`h-6 w-6 rounded-md border transition cursor-pointer ${
                          activeSkin.accentColor.toLowerCase() === ac.hex.toLowerCase()
                            ? 'scale-110 border-white'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: ac.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Wheels, Brakes, Lights, Aero, Stance & UV Wrap */}
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#121723] p-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                    Wheel Finish &amp; Rim Lip
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {WHEEL_FINISH_OPTIONS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onUpdateSkin({ wheelFinish: w.id })}
                        className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                          activeSkin.wheelFinish === w.id
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-white/10 bg-[#0b0f17] text-slate-400 hover:text-white'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-white/30"
                          style={{ backgroundColor: w.swatch }}
                        />
                        {w.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onUpdateSkin({ rimPinStripe: !activeSkin.rimPinStripe })}
                      className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                        activeSkin.rimPinStripe
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/10 bg-[#0b0f17] text-slate-400'
                      }`}
                    >
                      {activeSkin.rimPinStripe && <Check className="h-3 w-3" />}
                      Lip Pinstripe
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Brake Calipers
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {CALIPER_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onUpdateSkin({ caliperColor: hex })}
                          className={`h-5 w-5 rounded border cursor-pointer ${
                            activeSkin.caliperColor.toLowerCase() === hex.toLowerCase()
                              ? 'scale-110 border-white'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Headlight Glow
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {HEADLIGHT_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onUpdateSkin({ headlightGlow: hex })}
                          className={`h-5 w-5 rounded border cursor-pointer ${
                            activeSkin.headlightGlow.toLowerCase() === hex.toLowerCase()
                              ? 'scale-110 border-white'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Aero & Popups Toggles + Sliders */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSkin({ aeroWing: !activeSkin.aeroWing })}
                    className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                      activeSkin.aeroWing
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-white/10 bg-[#0b0f17] text-slate-400'
                    }`}
                  >
                    {activeIsBike ? 'Aero Winglets' : 'GT Aero Wing'}: {activeSkin.aeroWing ? 'ON' : 'OFF'}
                  </button>
                  {hasPopups && (
                    <button
                      type="button"
                      onClick={() => onUpdateSkin({ popupsOpen: !activeSkin.popupsOpen })}
                      className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                        activeSkin.popupsOpen
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-white/10 bg-[#0b0f17] text-slate-400'
                      }`}
                    >
                      Pop-Up Lamps: {activeSkin.popupsOpen ? 'UP' : 'DOWN'}
                    </button>
                  )}
                </div>

                {!activeIsBike && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-400">
                        <span>Window Tint</span>
                        <span className="text-slate-200">{Math.round(activeSkin.windowTint * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.18}
                        max={0.92}
                        step={0.02}
                        value={activeSkin.windowTint}
                        onChange={(e) => onUpdateSkin({ windowTint: parseFloat(e.target.value) })}
                        className="mt-1 w-full accent-sky-400"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-400">
                        <span>Wheel Camber</span>
                        <span className="text-slate-200">-{activeSkin.camberAngle.toFixed(1)}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={8}
                        step={0.5}
                        value={activeSkin.camberAngle}
                        onChange={(e) => onUpdateSkin({ camberAngle: parseFloat(e.target.value) })}
                        className="mt-1 w-full accent-amber-400"
                      />
                    </div>
                  </div>
                )}

                {/* Custom UV Wrap Upload & 2048px UV Template Export */}
                <div className="border-t border-white/10 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadWrap(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload UV Wrap
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadVehicleUvTemplatePng(activeIsBike)}
                      className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      UV Template PNG
                    </button>
                    {activeSkin.customSkinDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSkin({ customSkinDataUrl: undefined, customSkinName: undefined })
                        }
                        className="text-[11px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Clear Wrap
                      </button>
                    )}
                  </div>
                  {activeSkin.customSkinName && (
                    <p className="mt-1 text-[10px] text-emerald-300">
                      Custom wrap active: {activeSkin.customSkinName}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
