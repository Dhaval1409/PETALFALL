import { useEffect, useState } from 'react';
import { BookOpen, Coins, Fish, ShoppingBag, Sparkles, Trophy, X } from 'lucide-react';
import type { ArenaCommandBridge, ArenaHudSnapshot } from '../types/arena';
import {
  FISH_SPECIES,
  FISHING_BAITS,
  FISHING_RODS,
  loadFishingSave,
  persistFishingSave,
  type FishRarity,
  type FishingBaitId,
  type FishingRodId,
  type FishingSaveState,
} from '../types/fishing';

interface FishingOverlayProps {
  hud: ArenaHudSnapshot;
  commands: ArenaCommandBridge | null;
}

type ShopTab = 'bag' | 'gear' | 'guide';

const RARITY_BADGE: Record<FishRarity, string> = {
  Common: 'bg-orange-500/20 text-orange-200 border-orange-400/45',
  Uncommon: 'bg-pink-500/20 text-pink-200 border-pink-400/45',
  Rare: 'bg-amber-400/20 text-amber-200 border-amber-300/50',
  Epic: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
  Legendary: 'bg-purple-500/25 text-purple-200 border-purple-400/60',
};

export function FishingOverlay({ hud, commands }: FishingOverlayProps) {
  const fishing = hud.fishing;
  const [shopOpen, setShopOpen] = useState(false);
  const [tab, setTab] = useState<ShopTab>('bag');
  const [save, setSave] = useState<FishingSaveState>(() => loadFishingSave());
  const [feedback, setFeedback] = useState<string | null>(null);

  // Sync local save whenever a fish is caught, phase transitions, or shop opens
  useEffect(() => {
    setSave(loadFishingSave());
  }, [fishing?.phase, fishing?.lastCatch?.uid, shopOpen]);

  useEffect(() => {
    if (!feedback) return;
    const id = window.setTimeout(() => setFeedback(null), 2200);
    return () => window.clearTimeout(id);
  }, [feedback]);

  // Close shop if player walks away from both dock and shop
  useEffect(() => {
    if (shopOpen && !fishing?.nearDock && !fishing?.nearShop) {
      setShopOpen(false);
    }
  }, [shopOpen, fishing?.nearDock, fishing?.nearShop]);

  if (!fishing || hud.inPvpZone || hud.isDead || hud.isPhotoMode) {
    return null;
  }

  const isActive = fishing.phase !== 'idle';
  if (!fishing.nearDock && !fishing.nearShop && !isActive && !shopOpen) {
    return null;
  }

  const updateSave = (updater: (prev: FishingSaveState) => FishingSaveState) => {
    setSave((prev) => {
      const next = updater(prev);
      persistFishingSave(next);
      return next;
    });
  };

  const equippedRodDef = FISHING_RODS.find((r) => r.id === save.equippedRod) ?? FISHING_RODS[0];
  const equippedBaitDef = FISHING_BAITS.find((b) => b.id === save.equippedBait) ?? FISHING_BAITS[0];
  const bagTotalValue = save.bag.reduce((sum, item) => sum + item.value, 0);

  const handleSellOne = (uid: string) => {
    const target = save.bag.find((b) => b.uid === uid);
    if (!target) return;
    const sp = FISH_SPECIES.find((s) => s.id === target.speciesId);
    updateSave((prev) => ({
      ...prev,
      sakuraCoins: prev.sakuraCoins + target.value,
      bag: prev.bag.filter((b) => b.uid !== uid),
    }));
    setFeedback(`Sold ${sp?.name ?? 'Fish'} for +${target.value} 🌸`);
  };

  const handleSellAll = () => {
    if (save.bag.length === 0) return;
    const count = save.bag.length;
    const total = bagTotalValue;
    updateSave((prev) => ({
      ...prev,
      sakuraCoins: prev.sakuraCoins + total,
      bag: [],
    }));
    setFeedback(`Sold ${count} fish for +${total} 🌸 Sakura Coins!`);
  };

  const handleRodAction = (rodId: FishingRodId) => {
    const rod = FISHING_RODS.find((r) => r.id === rodId);
    if (!rod) return;
    const owned = save.ownedRods.includes(rodId);
    if (owned) {
      updateSave((prev) => ({ ...prev, equippedRod: rodId }));
      commands?.syncFishingLoadout?.(rodId, save.equippedBait);
      setFeedback(`Equipped ${rod.name}`);
      return;
    }
    if (save.sakuraCoins < rod.price) {
      setFeedback(`Need ${rod.price - save.sakuraCoins} more 🌸 to buy ${rod.name}`);
      return;
    }
    updateSave((prev) => ({
      ...prev,
      sakuraCoins: prev.sakuraCoins - rod.price,
      ownedRods: [...prev.ownedRods, rodId],
      equippedRod: rodId,
    }));
    commands?.syncFishingLoadout?.(rodId, save.equippedBait);
    setFeedback(`Purchased & equipped ${rod.name}!`);
  };

  const handleBaitEquip = (baitId: FishingBaitId) => {
    const stock = baitId === 'standard' ? 999 : save.baitStock[baitId] ?? 0;
    if (stock <= 0) {
      setFeedback('Out of stock — buy a pack first!');
      return;
    }
    updateSave((prev) => ({ ...prev, equippedBait: baitId }));
    commands?.syncFishingLoadout?.(save.equippedRod, baitId);
    const def = FISHING_BAITS.find((b) => b.id === baitId);
    setFeedback(`Equipped ${def?.name ?? 'Bait'}`);
  };

  const handleBaitBuy = (baitId: FishingBaitId) => {
    const bait = FISHING_BAITS.find((b) => b.id === baitId);
    if (!bait || bait.pricePerPack <= 0) return;
    if (save.sakuraCoins < bait.pricePerPack) {
      setFeedback(`Need ${bait.pricePerPack - save.sakuraCoins} more 🌸`);
      return;
    }
    updateSave((prev) => ({
      ...prev,
      sakuraCoins: prev.sakuraCoins - bait.pricePerPack,
      baitStock: {
        ...prev.baitStock,
        [baitId]: (prev.baitStock[baitId] ?? 0) + bait.packSize,
      },
      equippedBait: baitId,
    }));
    commands?.syncFishingLoadout?.(save.equippedRod, baitId);
    setFeedback(`Bought +${bait.packSize} ${bait.name}`);
  };

  const progressPct = Math.max(0, Math.min(100, Math.round(fishing.reelProgress)));

  return (
    <>
      {/* 1. Compact Floating Action / Minigame Bar (Bottom-Center, Zero Center Occlusion) */}
      {!shopOpen && (
        <div className="fixed bottom-[86px] sm:bottom-[92px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex flex-col items-center gap-2 max-w-[94vw]">
          {/* IDLE PROMPT ON DOCK OR NEAR SHOP */}
          {fishing.phase === 'idle' && (
            <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#0c1122]/94 border border-pink-300/35 shadow-[0_12px_34px_rgba(0,0,0,0.65)]">
              <div className="hidden sm:flex items-center gap-1.5 pr-2 border-r border-white/15 text-[11px] text-pink-200">
                <span>🌸</span>
                <span className="font-mono font-bold text-white">{save.sakuraCoins}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-200 truncate max-w-[125px]">{equippedRodDef.name}</span>
              </div>

              {fishing.nearDock && (
                <button
                  type="button"
                  onClick={() => commands?.castFishingLine?.()}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 text-white text-xs font-extrabold tracking-wide cursor-pointer active:scale-95 transition"
                >
                  <Fish className="w-3.5 h-3.5" />
                  <span>Cast Line [E]</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setTab(save.bag.length > 0 ? 'bag' : 'gear');
                  setShopOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#192340] hover:bg-[#233158] border border-amber-300/40 text-amber-100 text-xs font-bold cursor-pointer active:scale-95 transition"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
                <span>Fishing Shop</span>
                {save.bag.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black">
                    {save.bag.length}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* CASTING / WAITING */}
          {(fishing.phase === 'casting' || fishing.phase === 'waiting') && (
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#0c1122]/94 border border-sky-300/40 shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
              <Fish className="w-4 h-4 text-sky-300 shrink-0" />
              <div className="text-xs text-slate-100 font-semibold whitespace-nowrap">
                {fishing.phase === 'casting' ? 'Casting line into Petalfall Pond...' : 'Waiting for a bite...'}
              </div>
              <span className="hidden sm:inline text-[10.5px] text-slate-400 whitespace-nowrap">
                ({equippedBaitDef.id === 'standard' ? '∞' : save.baitStock[equippedBaitDef.id] ?? 0} bait)
              </span>
              <button
                type="button"
                onClick={() => commands?.cancelFishing?.()}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-bold cursor-pointer transition"
              >
                Reel In
              </button>
            </div>
          )}

          {/* BITE! */}
          {fishing.phase === 'biting' && (
            <div className="flex flex-col items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#1a1026]/96 border-2 border-amber-400 shadow-[0_14px_40px_rgba(245,158,11,0.35)]">
              <button
                type="button"
                onClick={() => commands?.reelFishingTap?.()}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-pink-500 to-rose-500 hover:brightness-110 text-slate-950 font-black text-sm tracking-wide cursor-pointer active:scale-95 transition"
              >
                <span>🐟 BITE! TAP / [SPACE] TO HOOK!</span>
              </button>
              <div className="w-56 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-rose-400 transition-all duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, Math.round(fishing.biteTimeLeft * 100)))}%` }}
                />
              </div>
            </div>
          )}

          {/* REELING MINIGAME (Matches Concept Board Green Catch Bar + Circular Tap Button) */}
          {fishing.phase === 'reeling' && (
            <div className="w-[min(360px,92vw)] px-4 py-3 rounded-2xl bg-[#0c1226]/95 border border-emerald-400/50 shadow-[0_16px_42px_rgba(0,0,0,0.75)] flex flex-col items-center gap-2.5">
              <div className="w-full flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <span>{fishing.activeHookedSpecies?.emoji ?? '🐟'}</span>
                  <span>Reeling {fishing.activeHookedSpecies?.rarity ?? ''} Fish!</span>
                </span>
                <span className="font-mono font-extrabold text-white">{progressPct}%</span>
              </div>

              {/* Green horizontal Catch Bar */}
              <div className="w-full h-3.5 rounded-full bg-slate-900 border border-white/15 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-300 transition-all duration-75"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="w-full flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => commands?.cancelFishing?.()}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] text-slate-300 text-[11px] font-semibold cursor-pointer"
                >
                  Release
                </button>

                <button
                  type="button"
                  onClick={() => commands?.reelFishingTap?.()}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider cursor-pointer active:scale-95 transition shadow-[0_0_20px_rgba(52,211,153,0.45)]"
                >
                  <span>🎣 TAP / [SPACE] TO REEL!</span>
                </button>
              </div>
            </div>
          )}

          {/* CATCH CELEBRATION CARD */}
          {fishing.phase === 'caught' && fishing.lastCatch && fishing.lastCatchSpecies && (
            <div className="w-[min(360px,92vw)] px-4 py-3 rounded-2xl bg-[#11152c]/96 border border-pink-400/60 shadow-[0_18px_48px_rgba(0,0,0,0.78)] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl border border-white/20 shrink-0"
                    style={{ backgroundColor: `${fishing.lastCatchSpecies.colorHex}28` }}
                  >
                    {fishing.lastCatchSpecies.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-extrabold text-white truncate">
                        {fishing.lastCatchSpecies.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase border ${
                          RARITY_BADGE[fishing.lastCatchSpecies.rarity]
                        }`}
                      >
                        {fishing.lastCatchSpecies.rarity}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5 flex items-center gap-2">
                      <span>📏 {fishing.lastCatch.sizeCm} cm</span>
                      <span>·</span>
                      <span className="text-pink-300 font-bold">🌸 +{fishing.lastCatch.value} value</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => commands?.castFishingLine?.()}
                  className="flex-1 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:brightness-110 text-white text-xs font-extrabold cursor-pointer active:scale-95 transition"
                >
                  Cast Again [E]
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('bag');
                    setShopOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/50 text-amber-200 text-xs font-bold cursor-pointer transition"
                >
                  Sell ({save.bag.length})
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Petalfall Fishing Shop & Fish Collection Modal */}
      {shopOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 pointer-events-auto p-3 sm:p-4">
          <div className="w-[min(680px,96vw)] max-h-[88vh] flex flex-col rounded-2xl bg-[#0d1224] border border-pink-300/30 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#141b35] border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-pink-500/20 border border-pink-400/45 flex items-center justify-center text-lg shrink-0">
                  🎣
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white truncate">
                    Petalfall Fishing Shop
                  </h3>
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-300">
                    <span className="text-pink-300 font-bold flex items-center gap-1">
                      <Coins className="w-3 h-3" /> {save.sakuraCoins} 🌸 Coins
                    </span>
                    <span>·</span>
                    <span>Species {save.discovered.length}/{FISH_SPECIES.length}</span>
                    {save.biggestFishCm > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-amber-300 flex items-center gap-1">
                          <Trophy className="w-3 h-3" /> Best {save.biggestFishCm} cm
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShopOpen(false)}
                className="p-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-4 sm:px-5 pt-3 pb-2 flex items-center gap-2 border-b border-white/10 bg-[#10162d]">
              <button
                type="button"
                onClick={() => setTab('bag')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  tab === 'bag'
                    ? 'bg-pink-500 text-white'
                    : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Fish Bag ({save.bag.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('gear')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  tab === 'gear'
                    ? 'bg-pink-500 text-white'
                    : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Rods &amp; Bait</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('guide')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  tab === 'guide'
                    ? 'bg-pink-500 text-white'
                    : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Fish Guide</span>
              </button>
            </div>

            {feedback && (
              <div className="mx-4 sm:mx-5 mt-3 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-xs font-semibold">
                {feedback}
              </div>
            )}

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
              {/* TAB 1: FISH BAG */}
              {tab === 'bag' && (
                <>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div className="text-xs text-slate-300">
                      Caught <strong className="text-white">{save.totalCaught}</strong> total fish · Bag value{' '}
                      <strong className="text-pink-300">{bagTotalValue} 🌸</strong>
                    </div>
                    <button
                      type="button"
                      disabled={save.bag.length === 0}
                      onClick={handleSellAll}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                        save.bag.length > 0
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          : 'bg-white/[0.06] text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Sell All (+{bagTotalValue} 🌸)
                    </button>
                  </div>

                  {save.bag.length === 0 ? (
                    <div className="py-10 text-center text-slate-400 text-xs space-y-2">
                      <div className="text-3xl">🎣</div>
                      <p>Your fish bucket is empty.</p>
                      <p className="text-slate-500">
                        Stand or sit on the Petalfall Fishing Pier and press [E] to cast your line!
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {save.bag.map((item) => {
                        const sp = FISH_SPECIES.find((s) => s.id === item.speciesId) ?? FISH_SPECIES[0];
                        return (
                          <div
                            key={item.uid}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/[0.04] border border-white/10"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-xl shrink-0">{sp.emoji}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{sp.name}</div>
                                <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
                                  <span>{item.sizeCm} cm</span>
                                  <span>·</span>
                                  <span className="text-pink-300 font-semibold">{item.value} 🌸</span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSellOne(item.uid)}
                              className="px-2.5 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500/35 border border-pink-400/40 text-pink-200 text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              Sell
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: RODS & BAIT */}
              {tab === 'gear' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-pink-300 mb-2">
                      Fishing Rods
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {FISHING_RODS.map((rod) => {
                        const owned = save.ownedRods.includes(rod.id);
                        const equipped = save.equippedRod === rod.id;
                        return (
                          <div
                            key={rod.id}
                            className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                              equipped
                                ? 'bg-pink-500/15 border-pink-400/60'
                                : 'bg-white/[0.04] border-white/10'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: rod.colorHex }}
                                  />
                                  {rod.name}
                                </span>
                                {equipped && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 text-[9.5px] font-bold">
                                    EQUIPPED
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 mt-1">{rod.tagline}</p>
                              <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-300">
                                <span>Luck +{Math.round(rod.luckBonus * 100)}%</span>
                                <span>·</span>
                                <span>Reel x{rod.reelPower.toFixed(1)}</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={equipped}
                              onClick={() => handleRodAction(rod.id)}
                              className={`w-full py-1.5 rounded-lg text-xs font-bold transition ${
                                equipped
                                  ? 'bg-white/[0.06] text-slate-500 cursor-default'
                                  : owned
                                    ? 'bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/50 text-sky-100 cursor-pointer'
                                    : save.sakuraCoins >= rod.price
                                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                      : 'bg-white/[0.06] text-slate-400 border border-white/10 cursor-pointer'
                              }`}
                            >
                              {equipped ? 'Equipped' : owned ? 'Equip Rod' : `Buy · ${rod.price} 🌸`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-sky-300 mb-2">
                      Fishing Bait
                    </h4>
                    <div className="space-y-2">
                      {FISHING_BAITS.map((bait) => {
                        const stock = bait.id === 'standard' ? '∞' : save.baitStock[bait.id] ?? 0;
                        const equipped = save.equippedBait === bait.id;
                        return (
                          <div
                            key={bait.id}
                            className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                              equipped
                                ? 'bg-sky-500/15 border-sky-400/55'
                                : 'bg-white/[0.04] border-white/10'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-white">{bait.name}</span>
                                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-slate-200">
                                  Owned: {stock}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5">{bait.description}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={equipped}
                                onClick={() => handleBaitEquip(bait.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                                  equipped
                                    ? 'bg-emerald-500/25 text-emerald-200 cursor-default'
                                    : 'bg-white/[0.08] hover:bg-white/[0.16] text-slate-100 cursor-pointer'
                                }`}
                              >
                                {equipped ? 'Active' : 'Use'}
                              </button>
                              {bait.pricePerPack > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleBaitBuy(bait.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                                >
                                  +{bait.packSize} · {bait.pricePerPack} 🌸
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: FISH GUIDE */}
              {tab === 'guide' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-400">
                    Tip: Nighttime fishing at Petalfall Pond boosts Moon Fish &amp; Legendary Celestial Crown Koi rates!
                  </p>
                  {FISH_SPECIES.map((sp) => {
                    const found = save.discovered.includes(sp.id);
                    return (
                      <div
                        key={sp.id}
                        className={`p-3 rounded-xl border flex items-center gap-3 ${
                          found
                            ? 'bg-white/[0.05] border-white/15'
                            : 'bg-white/[0.02] border-white/5 opacity-75'
                        }`}
                      >
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-xl border border-white/15 shrink-0"
                          style={{ backgroundColor: found ? `${sp.colorHex}26` : 'rgba(255,255,255,0.04)' }}
                        >
                          {found ? sp.emoji : '❓'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-white">
                              {found ? sp.name : 'Undiscovered Species'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase border ${RARITY_BADGE[sp.rarity]}`}
                            >
                              {sp.rarity}
                            </span>
                            {sp.nightBonusMultiplier >= 1.8 && (
                              <span className="text-[10px] text-sky-300 font-semibold">🌙 Night Bonus</span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{sp.description}</p>
                          <div className="text-[10px] text-slate-300 mt-1">
                            Size {sp.minCm}–{sp.maxCm} cm · Base {sp.baseValue} 🌸
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
