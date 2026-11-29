import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeIndianRupee,
  Building2,
  Eye,
  GraduationCap,
  Map as MapIcon,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { formatRupees, MALL_DEPARTMENTS, type MallPlayerProfileState } from '../types/mall';
import { MALL_FAST_TRAVEL_SPOTS } from '../three/mallWorld';
import type { MallCommandBridge, MallHudSnapshot } from './MallViewport';

interface MallHudProps {
  hud: MallHudSnapshot;
  bridge: MallCommandBridge | null;
  profile: MallPlayerProfileState | null;
  trolleyCount: number;
  onExitMall: () => void;
  onOpenShopping: () => void;
  onOpenCashier: () => void;
  onOpenLearning: () => void;
  liftPickerOpen: boolean;
  onCloseLiftPicker: () => void;
}

export function MallHud({
  hud,
  bridge,
  profile,
  trolleyCount,
  onExitMall,
  onOpenShopping,
  onOpenCashier,
  onOpenLearning,
  liftPickerOpen,
  onCloseLiftPicker,
}: MallHudProps) {
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyM') {
        setDirectoryOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (minimapRef.current && bridge) {
      bridge.drawMinimap(minimapRef.current);
    }
  }, [bridge, hud.playerX, hud.playerZ, hud.playerYaw, hud.floor, hud.onlineShoppers]);

  const floorBadge = hud.floor === 0 ? 'G · भूतल' : hud.floor === 1 ? 'F1 · पहली मंज़िल' : 'F2 · दूसरी मंज़िल';

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none">
      {/* Top Bar (Zero backdrop-blur for silky WebGL performance!) */}
      <div
        className="pointer-events-auto fixed top-2 left-2 right-2 flex items-center justify-between gap-1.5"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {/* Left: Exit + Zone & Floor Info */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onExitMall}
            className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-white/20 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Sakura City</span>
          </button>

          <div className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-slate-950/90 border border-pink-400/40 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs min-w-0">
            <span className="font-mono font-black text-pink-300 whitespace-nowrap">{floorBadge}</span>
            <span className="w-px h-3.5 bg-white/20 shrink-0" />
            <span className="font-bold text-white truncate max-w-[115px] sm:max-w-[200px]">
              {hud.zoneEn}
            </span>
          </div>

          <div className="hidden lg:flex h-9 px-2.5 rounded-xl bg-slate-950/90 border border-sky-400/35 items-center gap-1.5 text-xs text-sky-200 font-bold shrink-0">
            <Users className="w-3.5 h-3.5" />
            <span>{hud.onlineShoppers}</span>
          </div>
        </div>

        {/* Right: Practice Rupee Pouch + Camera + Directory */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-emerald-950/95 border border-emerald-400/50 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs whitespace-nowrap">
            <span className="font-mono font-black text-emerald-200">
              {formatRupees(profile?.practiceRupees ?? 0)}
            </span>
            <span className="w-px h-3.5 bg-white/20 hidden sm:inline-block" />
            <span className="font-mono text-[10px] sm:text-[11px] text-sky-300 hidden sm:inline">
              UPI {formatRupees(profile?.bankUpiBalance ?? 0)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => bridge?.togglePerspective()}
            title="Switch Camera (V)"
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-white/20 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5 text-amber-300" />
            <span className="uppercase">{hud.perspective}</span>
          </button>

          <button
            type="button"
            onClick={() => setDirectoryOpen(true)}
            title="Mall Floor Directory (M)"
            className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-indigo-950/95 hover:bg-indigo-900 border border-indigo-400/50 text-indigo-100 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5 text-indigo-300" />
            <span className="hidden md:inline">Directory (M)</span>
          </button>
        </div>
      </div>

      {/* Top-Right Floor-Aware Live Minimap */}
      <div className="pointer-events-auto fixed top-12 sm:top-14 right-2 flex flex-col items-end gap-1">
        <div className="rounded-xl overflow-hidden border border-pink-400/45 bg-slate-950/95 p-1 shadow-xl">
          <canvas
            ref={minimapRef}
            width={132}
            height={132}
            className="block rounded-lg w-[92px] h-[92px] sm:w-[126px] sm:h-[126px]"
          />
          <div className="flex items-center justify-center gap-1 pt-1 text-[9px] font-mono text-white/80">
            {([0, 1, 2] as const).map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => bridge?.teleportToFloor(fl)}
                className={`flex-1 py-0.5 rounded font-black text-center ${
                  hud.floor === fl ? 'bg-pink-500 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                {fl === 0 ? 'G' : `F${fl}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toast Message */}
      {hud.toastMessage && (
        <div className="fixed top-12 sm:top-14 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-slate-950/95 border border-amber-400/60 text-amber-200 text-[11px] sm:text-xs font-bold shadow-lg whitespace-nowrap">
          {hud.toastMessage}
        </div>
      )}

      {/* Context-Sensitive [E] Interactable Prompt */}
      {hud.nearbyInteractable && (
        <div className="pointer-events-auto fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 max-w-[92vw]">
          <button
            type="button"
            onClick={() => bridge?.triggerInteract()}
            className="px-3.5 py-2 rounded-2xl bg-slate-950/95 hover:bg-slate-900 border-2 border-amber-400/80 text-left flex items-center gap-2.5 shadow-2xl transition active:scale-95"
          >
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center shrink-0">
              E
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white leading-tight truncate">
                {hud.nearbyInteractable.titleEn}{' '}
                <span className="text-amber-300 font-bold">· {hud.nearbyInteractable.titleHi}</span>
              </div>
              <div className="text-[10px] sm:text-[11px] text-white/75 truncate">{hud.nearbyInteractable.subtitle}</div>
            </div>
          </button>
        </div>
      )}

      {/* Bottom Action Bar: Single-Line Sleek Pills (Trolley + Cashier Job + Learn ₹) */}
      <div
        className="pointer-events-auto fixed bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-1.5 py-1.5 rounded-2xl bg-slate-950/95 border border-white/20 shadow-2xl"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <button
          type="button"
          onClick={onOpenShopping}
          className="h-9 px-3 sm:px-3.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-[11px] sm:text-xs font-black flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Trolley ({trolleyCount})</span>
          <span className="hidden lg:inline text-pink-100 font-semibold">· ट्रॉली</span>
        </button>

        <button
          type="button"
          onClick={onOpenCashier}
          className="h-9 px-3 sm:px-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] sm:text-xs font-black flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <BadgeIndianRupee className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Cashier Job</span>
          <span className="hidden lg:inline text-teal-100 font-semibold">· कैशियर</span>
        </button>

        <button
          type="button"
          onClick={onOpenLearning}
          className="h-9 px-3 sm:px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-black flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Learn ₹</span>
          <span className="hidden lg:inline text-indigo-100 font-semibold">· सीखो</span>
        </button>
      </div>

      {/* Panoramic Glass Lift Floor Picker Modal */}
      {liftPickerOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-slate-950 p-4 text-white space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="font-black text-sm flex items-center gap-2 text-amber-300">
                <Building2 className="w-4 h-4" />
                <span>Panoramic Glass Lift · मॉल लिफ्ट</span>
              </div>
              <button type="button" onClick={onCloseLiftPicker} className="p-1 rounded bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {[
                { fl: 2 as const, label: 'Floor 2 · दूसरी मंज़िल', sub: 'Sky Food Court & Money Academy' },
                { fl: 1 as const, label: 'Floor 1 · पहली मंज़िल', sub: 'Clothing, Toys & Electronics' },
                { fl: 0 as const, label: 'Ground Floor · भूतल', sub: 'Grocery, Pharmacy, Stationery & Cashier' },
              ].map((opt) => (
                <button
                  key={opt.fl}
                  type="button"
                  onClick={() => {
                    bridge?.teleportToFloor(opt.fl);
                    onCloseLiftPicker();
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    hud.floor === opt.fl
                      ? 'border-pink-400 bg-pink-500/20'
                      : 'border-white/15 bg-slate-900 hover:bg-white/10'
                  }`}
                >
                  <div className="font-black text-sm">{opt.label}</div>
                  <div className="text-xs text-white/70">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floor Directory & Fast Travel Modal */}
      {directoryOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3">
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-indigo-400/45 bg-slate-950 p-4 text-white space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <h3 className="font-display text-base font-black text-white">
                  SAKURA GRAND MALL DIRECTORY · मॉल डायरेक्टरी
                </h3>
                <p className="text-xs text-white/65">
                  3 Floors + Entrance Plaza · Click any department or station to fast-travel immediately!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDirectoryOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MALL_FAST_TRAVEL_SPOTS.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => {
                    bridge?.teleportToSpot(spot.id);
                    setDirectoryOpen(false);
                  }}
                  className="rounded-xl border border-white/15 bg-slate-900/85 hover:border-pink-400/60 hover:bg-pink-950/30 p-3 text-left flex items-center justify-between gap-2 transition"
                >
                  <div>
                    <div className="text-sm font-bold text-white">{spot.nameEn}</div>
                    <div className="text-xs text-amber-200/85">{spot.nameHi}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-white/10 font-mono text-xs font-black text-pink-300 shrink-0">
                    {spot.badge}
                  </span>
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3 text-xs text-white/70 space-y-1">
              <div className="font-bold text-white">7 Departments Overview:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {MALL_DEPARTMENTS.map((d) => (
                  <div key={d.id}>
                    <strong style={{ color: d.colorHex }}>F{d.floor} {d.nameEn}</strong> ({d.nameHi}) — {d.description}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
