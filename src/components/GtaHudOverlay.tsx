import { useEffect, useState } from 'react';
import {
  Backpack,
  Bike,
  LogOut,
  Trash2,
  X,
} from 'lucide-react';
import type {
  GtaBagItem,
  GtaCrimeToast,
  GtaPlayerWantedSnapshot,
} from '../types/gta';
import type { NearbyStealTarget } from '../three/gtaWorldRenderer';
import type { SakuraVehicleId } from '../types/arena';

interface GtaHudOverlayProps {
  gtaEnabled: boolean;
  wanted: GtaPlayerWantedSnapshot | null;
  bagItems: GtaBagItem[];
  bagTotalValue: number;
  nearbySteal: NearbyStealTarget | null;
  toasts: GtaCrimeToast[];
  activeVehicle: SakuraVehicleId | null;
  isDead: boolean;
  onStealVehicle: () => void;
  onDismountVehicle: () => void;
  onDropBagItem: (itemId: string) => void;
  onClearBag: () => void;
  onMountStolenVehicle: (vehicleType: 'cycle' | 'scooter') => void;
}

export function GtaHudOverlay({
  gtaEnabled,
  wanted: localWanted,
  bagItems: bag,
  bagTotalValue,
  nearbySteal,
  toasts: crimeToasts,
  activeVehicle,
  isDead,
  onStealVehicle: onStealNearby,
  onDismountVehicle: onExitVehicle,
  onDropBagItem,
  onClearBag,
  onMountStolenVehicle: onSummonStolenVehicle,
}: GtaHudOverlayProps) {
  const [bagOpen, setBagOpen] = useState(false);

  // Toggle Bag with [B] key when GTA Mode is ON
  useEffect(() => {
    if (!gtaEnabled) {
      setBagOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyB') {
        e.preventDefault();
        setBagOpen((prev) => {
          const next = !prev;
          if (next && document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          return next;
        });
      } else if (e.code === 'Escape' && bagOpen) {
        setBagOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gtaEnabled, bagOpen]);

  if (!gtaEnabled) return null;

  const itemCount = bag.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden">
      {/* Top-Right Admin GTA Bike-Steal Controls (Zero backdrop-blur on active HUD) */}
      <div
        className="fixed z-30 flex flex-col items-end gap-1.5"
        style={{
          top: 'calc(78px + env(safe-area-inset-top, 0px))',
          right: 'calc(10px + env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <div className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-black/72 border border-pink-400/45 text-[10px] font-mono font-black uppercase tracking-wider text-pink-200 shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            <Bike className="w-3.5 h-3.5 text-pink-300" />
            <span>GTA Admin · Bike Steal</span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setBagOpen((v) => !v);
            }}
            title="Open Stolen Loot Bag [B]"
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-black/75 hover:bg-amber-500/85 border border-amber-300/50 text-white text-[11px] font-bold shadow-[0_4px_12px_rgba(0,0,0,0.45)] cursor-pointer active:scale-95 transition"
          >
            <Backpack className="w-3.5 h-3.5 text-amber-300" />
            <span>Bag</span>
            <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-[#16120c] text-[10px] font-mono font-black">
              {itemCount}
            </span>
          </button>

          {activeVehicle && (
            <button
              type="button"
              onClick={onExitVehicle}
              title="Exit Stolen Vehicle [F]"
              className="flex items-center gap-1 h-8 px-2.5 rounded-full bg-rose-600/88 hover:bg-rose-500 border border-rose-200/50 text-white text-[11px] font-bold shadow cursor-pointer active:scale-95 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
          )}
        </div>
      </div>

      {/* Vehicle Theft Action Banner (Works seamlessly on Mobile Tap + Desktop [F]) */}
      {nearbySteal && !activeVehicle && !isDead && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-40 pointer-events-auto"
          style={{ bottom: 'calc(112px + env(safe-area-inset-bottom, 0px))' }}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onStealNearby();
            }}
            onClick={(e) => {
              e.stopPropagation();
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:brightness-110 border-2 border-white/80 text-white font-display font-black text-xs sm:text-sm tracking-wide shadow-[0_8px_24px_rgba(245,158,11,0.55)] cursor-pointer active:scale-95 transition touch-manipulation"
          >
            <Bike className="w-4 h-4 shrink-0" />
            <span>
              [F] Steal {nearbySteal.npcName}&apos;s{' '}
              {nearbySteal.vehicleType === 'scooter' ? 'Scooter' : 'Cycle'}
            </span>
            <span className="text-[10px] font-mono bg-black/35 px-1.5 py-0.5 rounded-full">
              {nearbySteal.distance.toFixed(1)}m
            </span>
          </button>
        </div>
      )}

      {/* Bike Theft & Loot Toasts */}
      {crimeToasts.length > 0 && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 max-w-[88vw]"
          style={{ top: 'calc(54px + env(safe-area-inset-top, 0px))' }}
        >
          {crimeToasts.slice(0, 2).map((toast) => (
            <div
              key={toast.id}
              className="px-3.5 py-1.5 rounded-xl border border-amber-300/60 bg-amber-950/92 text-amber-100 shadow-[0_6px_18px_rgba(0,0,0,0.55)] text-center"
            >
              <div className="text-[11px] font-display font-black tracking-wider uppercase">
                {toast.title}
              </div>
              <div className="text-[10px] font-medium opacity-90">{toast.detail}</div>
            </div>
          ))}
        </div>
      )}

      {/* Player Stolen Loot Bag Modal */}
      {bagOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 pointer-events-auto"
          onClick={() => setBagOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#11131b] border border-amber-400/35 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#171a26]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                  <Backpack className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <h3 className="font-display font-black text-sm text-white tracking-wide">
                    STOLEN VEHICLE BAG
                  </h3>
                  <p className="text-[11px] text-amber-200/80 font-mono">
                    {itemCount} stolen key{itemCount === 1 ? '' : 's'} · Total Value ¥{bagTotalValue.toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                aria-label="Close Bag"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 bg-black/35 border-b border-white/10 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg bg-white/5 border border-white/10 py-1.5">
                <div className="text-[10px] uppercase text-slate-400 font-bold">Bikes Stolen</div>
                <div className="text-sm font-mono font-black text-amber-300">
                  {localWanted?.thefts ?? 0}
                </div>
              </div>
              <div className="rounded-lg bg-white/5 border border-white/10 py-1.5">
                <div className="text-[10px] uppercase text-slate-400 font-bold">Bag Value</div>
                <div className="text-sm font-mono font-black text-emerald-300">
                  ¥{bagTotalValue.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {bag.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="text-3xl">🚲</div>
                  <div className="text-sm font-bold text-white">Your Bag is Empty</div>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    Walk up to any NPC riding a Cycle or Scooter in Sakura City and press{' '}
                    <span className="text-amber-300 font-bold">[F]</span> (or tap Steal) to take their ride!
                  </p>
                </div>
              ) : (
                bag.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-black/50 border border-white/15 flex items-center justify-center text-lg shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">{item.name}</span>
                          {item.quantity > 1 && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-200 text-[10px] font-mono font-bold">
                              x{item.quantity}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Value ¥{(item.value * item.quantity).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.vehicleType && (
                        <button
                          type="button"
                          onClick={() => {
                            onSummonStolenVehicle(item.vehicleType!);
                            setBagOpen(false);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/85 hover:bg-cyan-400 text-[#04141c] text-[10px] font-black uppercase cursor-pointer"
                        >
                          Ride
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDropBagItem(item.id)}
                        title="Drop item"
                        className="w-7 h-7 rounded-lg bg-white/8 hover:bg-rose-600/80 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-white/10 bg-[#171a26] flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-mono">
                Press [B] to toggle Bag · [F] to Steal/Exit
              </span>
              {bag.length > 0 && (
                <button
                  type="button"
                  onClick={onClearBag}
                  className="px-2.5 py-1 rounded-lg bg-rose-600/30 hover:bg-rose-600/70 border border-rose-400/40 text-rose-200 text-[10px] font-bold cursor-pointer transition"
                >
                  Clear Bag
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
