import { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Diamond,
  Flame,
  Headphones,
  Info,
  Shirt,
  Smile,
  Sparkles,
  Swords,
  Wind,
  X,
} from 'lucide-react';
import {
  isPrizeOwned,
  ROYALE_BANNERS,
  type PlayerEconomyProfile,
  type RoyaleBanner,
  type RoyaleBannerId,
  type RoyalePrize,
  type SpinResultItem,
} from '../types/economy';
import type { SpinOutcome } from '../hooks/usePlayerEconomy';

interface LuckRoyalePanelProps {
  profile: PlayerEconomyProfile;
  isAdmin: boolean;
  hasUnlimitedCurrency: boolean;
  onSpin: (bannerId: RoyaleBannerId, count: 1 | 5) => Promise<SpinOutcome>;
  onPreviewPrize: (prize: RoyalePrize) => void;
  onEquipPrize: (prize: RoyalePrize) => void;
  onOpenTopUp: () => void;
}

function PrizeVectorIcon({ prize }: { prize: RoyalePrize }) {
  const accent = prize.accent;
  switch (prize.kind) {
    case 'outfit':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div
            className="absolute inset-2 rounded-full blur-md opacity-45"
            style={{ background: accent }}
          />
          <Shirt className="relative w-7 h-7 sm:w-8 sm:h-8 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]" style={{ color: accent }} />
        </div>
      );
    case 'wing':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute inset-2 rounded-full blur-md opacity-40" style={{ background: accent }} />
          <Swords className="relative w-7 h-7 sm:w-8 sm:h-8 drop-shadow" style={{ color: accent }} />
        </div>
      );
    case 'headpiece':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute inset-2 rounded-full blur-md opacity-40" style={{ background: accent }} />
          {prize.itemId?.includes('Headphones') ? (
            <Headphones className="relative w-7 h-7 sm:w-8 sm:h-8 drop-shadow" style={{ color: accent }} />
          ) : (
            <Crown className="relative w-7 h-7 sm:w-8 sm:h-8 drop-shadow" style={{ color: accent }} />
          )}
        </div>
      );
    case 'shoulder':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute inset-2 rounded-full blur-md opacity-40" style={{ background: accent }} />
          <Wind className="relative w-7 h-7 sm:w-8 sm:h-8 drop-shadow" style={{ color: accent }} />
        </div>
      );
    case 'aura':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute inset-2 rounded-full blur-md opacity-50" style={{ background: accent }} />
          <Flame className="relative w-7 h-7 sm:w-8 sm:h-8 drop-shadow" style={{ color: accent }} />
        </div>
      );
    case 'emote':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute inset-2 rounded-full blur-md opacity-45" style={{ background: accent }} />
          <Smile className="relative w-7 h-7 sm:w-8 sm:h-8 drop-shadow" style={{ color: accent }} />
        </div>
      );
    case 'gold':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute inset-3 rounded-full blur-md opacity-45 bg-amber-500" />
          <Coins className="relative w-7 h-7 sm:w-8 sm:h-8 text-amber-300 drop-shadow" />
        </div>
      );
    case 'diamonds':
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute inset-3 rounded-full blur-md opacity-50 bg-sky-400" />
          <Diamond className="relative w-7 h-7 sm:w-8 sm:h-8 text-sky-300 drop-shadow" />
        </div>
      );
  }
}

function BannerArtThumbnail({ banner }: { banner: RoyaleBanner }) {
  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{
        background: `linear-gradient(125deg, ${banner.gradientFrom} 0%, ${banner.gradientTo} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 180 76"
        className="absolute inset-0 w-full h-full opacity-55"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`grad-${banner.id}`} cx="25%" cy="50%" r="65%">
            <stop offset="0%" stopColor={banner.accentHex} stopOpacity="0.65" />
            <stop offset="100%" stopColor="#090c14" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="180" height="76" fill={`url(#grad-${banner.id})`} />
        <path
          d="M0 58 L54 20 L82 44 L138 6 L180 34 L180 76 L0 76 Z"
          fill="rgba(255,255,255,0.06)"
        />
        <line x1="0" y1="74" x2="180" y2="12" stroke={banner.accentHex} strokeOpacity="0.35" strokeWidth="1.5" />
      </svg>
      <div className="relative z-10 h-full px-2.5 py-2 flex flex-col justify-between">
        <div className="flex items-start justify-between">
          {banner.discountBadge ? (
            <span className="px-1.5 py-0.5 text-[10px] font-black bg-[#f5b700] text-slate-950 leading-none">
              {banner.discountBadge}
            </span>
          ) : (
            <span />
          )}
          {banner.currency === 'gold' && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-amber-400/20 border border-amber-300/40 text-amber-200 leading-none">
              GOLD
            </span>
          )}
        </div>
        <div className="text-right">
          <div className="font-display text-xs font-extrabold italic tracking-wide text-white uppercase leading-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            {banner.shortTitle}
          </div>
          {banner.tag && (
            <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[8px] font-black tracking-wider bg-[#f5b700] text-slate-950 uppercase">
              {banner.tag}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function LuckRoyalePanel({
  profile,
  isAdmin,
  hasUnlimitedCurrency,
  onSpin,
  onPreviewPrize,
  onEquipPrize,
  onOpenTopUp,
}: LuckRoyalePanelProps) {
  const [activeBannerId, setActiveBannerId] = useState<RoyaleBannerId>('cosmic');
  const [selectedPrize, setSelectedPrize] = useState<RoyalePrize>(ROYALE_BANNERS[0].grandPrizes[0]);
  const [showRates, setShowRates] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [revealResults, setRevealResults] = useState<SpinResultItem[] | null>(null);
  const [insufficientPrompt, setInsufficientPrompt] = useState<'diamonds' | 'gold' | null>(null);

  const activeBanner = useMemo(
    () => ROYALE_BANNERS.find((b) => b.id === activeBannerId) ?? ROYALE_BANNERS[0],
    [activeBannerId],
  );

  const pityRemaining = profile[activeBanner.pityField];

  const handleSelectBanner = (banner: RoyaleBanner) => {
    setActiveBannerId(banner.id);
    const first = banner.grandPrizes[0];
    setSelectedPrize(first);
    onPreviewPrize(first);
    setInsufficientPrompt(null);
  };

  const handleSelectPrize = (prize: RoyalePrize) => {
    setSelectedPrize(prize);
    onPreviewPrize(prize);
  };

  const executeSpin = async (count: 1 | 5) => {
    if (spinning) return;
    setInsufficientPrompt(null);
    setSpinning(true);

    // Dramatic short spin anticipation
    await new Promise((r) => window.setTimeout(r, 420));
    const outcome = await onSpin(activeBanner.id, count);
    setSpinning(false);

    if (!outcome.ok) {
      setInsufficientPrompt(outcome.reason === 'insufficient_gold' ? 'gold' : 'diamonds');
      return;
    }

    setRevealResults(outcome.results);
    // Preview the rarest drop immediately on the 3D character behind the reveal modal
    const best =
      outcome.results.find((r) => r.prize.tier === 'grand')?.prize ?? outcome.results[0]?.prize;
    if (best) {
      setSelectedPrize(best);
      onPreviewPrize(best);
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Subtle atmospheric left scrim so the 3D character stays crisp on the right */}
      <div className="absolute inset-y-0 left-0 w-[640px] max-w-[92vw] bg-gradient-to-r from-[#070912]/96 via-[#0c1020]/84 to-transparent" />

      {/* Main Left-Aligned Luck Royale Layout */}
      <div className="pointer-events-auto fixed top-16 bottom-4 left-2 sm:left-4 flex gap-2.5 sm:gap-3 max-w-[96vw]">
        {/* Left Vertical Event Banner Rail */}
        <aside className="w-32 sm:w-40 flex flex-col gap-2 overflow-y-auto pr-1">
          {ROYALE_BANNERS.map((banner) => {
            const active = banner.id === activeBanner.id;
            return (
              <button
                key={banner.id}
                type="button"
                onClick={() => handleSelectBanner(banner)}
                className={`relative h-[68px] sm:h-[74px] w-full shrink-0 rounded-[3px] overflow-hidden border transition-all cursor-pointer text-left ${
                  active
                    ? 'border-[#f5b700] ring-1 ring-[#f5b700]/70 scale-[1.01] shadow-[0_0_16px_rgba(245,183,0,0.3)]'
                    : 'border-white/15 opacity-80 hover:opacity-100 hover:border-white/35'
                }`}
              >
                <BannerArtThumbnail banner={banner} />
              </button>
            );
          })}
        </aside>

        {/* Center-Left Royale Prize Showcase Panel (matches screenshot 1) */}
        <section className="w-[330px] sm:w-[410px] flex flex-col justify-between">
          {/* Top Prize Glass Card */}
          <div className="flex flex-col bg-[#121324]/92 backdrop-blur-md border border-indigo-400/25 rounded-[4px] overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
            {/* Header Strip */}
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-[#1a1834] via-[#221d42] to-[#17172b] border-b border-white/10">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-black tracking-wider uppercase text-white leading-none">
                  LUCK ROYALE
                </h2>
                <p className="text-[11px] text-slate-300 mt-0.5">{activeBanner.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRates((s) => !s)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#f5b700] hover:bg-[#ffc71f] text-slate-950 font-display text-xs font-extrabold tracking-wider uppercase cursor-pointer transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{showRates ? 'PRIZES' : 'DROP RATES'}</span>
              </button>
            </div>

            {showRates ? (
              <div className="p-4 space-y-3 text-xs text-slate-200 max-h-[360px] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-bold text-amber-300">Grand Prize Tier (Mythic)</span>
                  <span className="font-mono tabular-nums text-amber-200">~11% Base · Guaranteed at 0 Pity</span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-bold text-sky-300">Other Prize Tier (Epic / Rare)</span>
                  <span className="font-mono tabular-nums text-sky-200">~89% Combined</span>
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Every spin lowers your banner pity counter by 1. Reaching 0 guarantees an unowned Grand Prize. Duplicate items automatically refund Gold Coins or Diamonds.
                </p>
                <div className="space-y-1 pt-1">
                  {activeBanner.grandPrizes.map((gp) => (
                    <div key={gp.id} className="flex items-center justify-between text-[11px]">
                      <span className="text-amber-100">{gp.label}</span>
                      <span className="font-mono text-amber-300">
                        {isPrizeOwned(profile, gp) ? 'OWNED' : 'MAX: 1'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3 sm:p-3.5 space-y-3">
                {/* GRAND PRIZE (4 Gold-Framed Mythic Tiles) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-0.5 h-3.5 bg-amber-400" aria-hidden="true" />
                      <span className="font-display text-xs font-bold tracking-widest uppercase text-amber-200">
                        GRAND PRIZE
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">Click item to preview 3D</span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {activeBanner.grandPrizes.map((prize) => {
                      const owned = isPrizeOwned(profile, prize);
                      const selected = selectedPrize.id === prize.id;
                      return (
                        <button
                          key={prize.id}
                          type="button"
                          onClick={() => handleSelectPrize(prize)}
                          className={`group relative aspect-square rounded-[3px] overflow-hidden border transition-all cursor-pointer flex flex-col justify-between p-1.5 ${
                            selected
                              ? 'border-[#f5b700] ring-2 ring-[#f5b700]/60 bg-gradient-to-b from-[#3d2b12]/90 via-[#2a1d14]/90 to-[#5c360a]/90'
                              : 'border-amber-500/45 bg-gradient-to-b from-[#2a1f16]/90 via-[#1f171c]/90 to-[#3c240d]/85 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex-1 w-full">
                            <PrizeVectorIcon prize={prize} />
                          </div>
                          <div className="relative z-10 w-full flex items-center justify-between text-[9px] font-mono leading-none">
                            <span className={owned ? 'text-emerald-300 font-bold' : 'text-amber-200'}>
                              {owned ? 'Owned' : 'Max: 1'}
                            </span>
                            {owned && <Check className="w-3 h-3 text-emerald-300" />}
                          </div>
                          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-600" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* OTHER PRIZE (2x4 Grid of 8 Tiles) */}
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-0.5 h-3.5 bg-indigo-400" aria-hidden="true" />
                    <span className="font-display text-xs font-bold tracking-widest uppercase text-slate-300">
                      OTHER PRIZE
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {activeBanner.otherPrizes.map((prize) => {
                      const owned = isPrizeOwned(profile, prize);
                      const selected = selectedPrize.id === prize.id;
                      const barColor =
                        prize.rarity === 'epic'
                          ? 'from-fuchsia-500 via-purple-400 to-indigo-500'
                          : 'from-sky-500 via-cyan-300 to-blue-600';
                      return (
                        <button
                          key={prize.id}
                          type="button"
                          onClick={() => handleSelectPrize(prize)}
                          className={`group relative aspect-square rounded-[3px] overflow-hidden border transition-all cursor-pointer flex flex-col justify-between p-1.5 ${
                            selected
                              ? 'border-sky-300 ring-1 ring-sky-400/70 bg-[#1e223d]/95'
                              : 'border-white/12 bg-[#16182c]/90 hover:border-white/35'
                          }`}
                        >
                          <div className="flex-1 w-full">
                            <PrizeVectorIcon prize={prize} />
                          </div>
                          <div className="relative z-10 w-full flex items-center justify-between text-[9px] font-mono leading-none">
                            <span className="truncate text-slate-300">
                              {owned
                                ? 'Owned'
                                : prize.amount
                                  ? `${prize.amount}`
                                  : prize.label.split(' ')[0]}
                            </span>
                            {owned && <Check className="w-2.5 h-2.5 text-emerald-300 shrink-0" />}
                          </div>
                          <div className={`absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r ${barColor}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Insufficient Currency Quick Prompt */}
          {insufficientPrompt && (
            <div className="mt-2 px-3 py-2 rounded-[4px] bg-rose-950/90 border border-rose-400/50 flex items-center justify-between gap-2 text-xs">
              <span className="text-rose-100">
                {insufficientPrompt === 'diamonds'
                  ? 'Not enough Diamonds for this spin.'
                  : 'Not enough Gold Coins. Play Battle Arena to earn more!'}
              </span>
              {insufficientPrompt === 'diamonds' && (
                <button
                  type="button"
                  onClick={onOpenTopUp}
                  className="px-2.5 py-1 rounded-[3px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                >
                  Top-Up
                </button>
              )}
            </div>
          )}

          {/* Bottom Spin Action Buttons (exact Cyan 1 SPIN + Gold 5 SPINS -10% style) */}
          <div className="mt-2.5 space-y-1.5">
            <div className="grid grid-cols-2 gap-3">
              {/* 1 SPIN Button */}
              <button
                type="button"
                disabled={spinning}
                onClick={() => void executeSpin(1)}
                className="relative py-2.5 px-4 rounded-[3px] bg-gradient-to-b from-[#7dd3fc] via-[#38bdf8] to-[#0284c7] hover:from-[#bae6fd] hover:to-[#0ea5e9] disabled:opacity-60 text-slate-950 shadow-[0_6px_20px_rgba(56,189,248,0.35)] border border-sky-200/80 flex flex-col items-center justify-center cursor-pointer active:scale-[0.98] transition-all"
              >
                <span className="font-display text-sm sm:text-base font-black tracking-wider uppercase leading-none">
                  {spinning ? 'SPINNING...' : '1 SPIN'}
                </span>
                <span className="mt-1 flex items-center gap-1 text-xs font-mono font-extrabold tabular-nums text-slate-950">
                  {hasUnlimitedCurrency ? (
                    <span>∞ ADMIN FREE</span>
                  ) : activeBanner.currency === 'diamonds' ? (
                    <>
                      <Diamond className="w-3.5 h-3.5 fill-sky-900 text-sky-950" />
                      <span>{activeBanner.singleCost}</span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5 text-amber-950" />
                      <span>{activeBanner.singleCost}</span>
                    </>
                  )}
                </span>
              </button>

              {/* 5 SPINS (-10%) Button */}
              <button
                type="button"
                disabled={spinning}
                onClick={() => void executeSpin(5)}
                className="relative py-2.5 px-4 rounded-[3px] bg-gradient-to-b from-[#fef08a] via-[#f5b700] to-[#d97706] hover:from-[#fef9c3] hover:to-[#eab308] disabled:opacity-60 text-slate-950 shadow-[0_6px_20px_rgba(245,183,0,0.4)] border border-yellow-200/85 flex flex-col items-center justify-center cursor-pointer active:scale-[0.98] transition-all"
              >
                <span className="absolute -top-2 -right-1.5 px-1.5 py-0.5 text-[10px] font-black bg-[#ea580c] text-white leading-none shadow">
                  -10%
                </span>
                <span className="font-display text-sm sm:text-base font-black tracking-wider uppercase leading-none">
                  {spinning ? 'SPINNING...' : '5 SPINS'}
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-xs font-mono font-extrabold tabular-nums text-slate-950">
                  {hasUnlimitedCurrency ? (
                    <span>∞ ADMIN FREE</span>
                  ) : (
                    <>
                      {activeBanner.currency === 'diamonds' ? (
                        <Diamond className="w-3.5 h-3.5 fill-sky-700 text-sky-950" />
                      ) : (
                        <Coins className="w-3.5 h-3.5 text-amber-950" />
                      )}
                      <span className="line-through opacity-55 text-[11px]">
                        {activeBanner.fiveOriginalCost}
                      </span>
                      <span>{activeBanner.fiveCost}</span>
                    </>
                  )}
                </span>
              </button>
            </div>

            {/* Guaranteed Pity Counter */}
            <div className="text-center text-xs font-medium text-slate-200 drop-shadow">
              Guaranteed Grand Prize in{' '}
              <span className="font-mono tabular-nums font-black text-amber-400 text-sm">
                {pityRemaining}
              </span>{' '}
              spin(s)
              {isAdmin && hasUnlimitedCurrency && (
                <span className="ml-2 text-amber-300/90 text-[11px]">· Admin Unlimited Active</span>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Right Stage Floating Selected Prize Tag (matches "Cosmic Vortex" label in screenshot 1) */}
      <div className="pointer-events-auto fixed bottom-6 right-5 sm:right-8 hidden lg:flex items-center gap-3 px-4 py-2.5 rounded-[4px] bg-[#0d101c]/88 backdrop-blur-md border border-amber-400/40 shadow-[0_8px_28px_rgba(0,0,0,0.55)]">
        <div className="w-9 h-9 rounded-[3px] bg-amber-500/15 border border-amber-400/45 flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4 text-amber-300" />
        </div>
        <div>
          <div className="font-display text-sm font-bold text-amber-100 leading-tight">
            {selectedPrize.label}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {selectedPrize.tier === 'grand' ? 'Mythic Grand Prize' : 'Royale Prize'} ·{' '}
            {isPrizeOwned(profile, selectedPrize) ? 'Owned in Vault' : 'Live 3D Preview'}
          </div>
        </div>
        {isPrizeOwned(profile, selectedPrize) && selectedPrize.itemId && (
          <button
            type="button"
            onClick={() => onEquipPrize(selectedPrize)}
            className="ml-2 px-3 py-1.5 rounded-[3px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-black uppercase tracking-wider cursor-pointer transition-colors"
          >
            Equip
          </button>
        )}
      </div>

      {/* Dramatic Spin Results Reveal Modal */}
      {revealResults && (
        <div className="pointer-events-auto fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#111424] border border-amber-400/50 rounded-[6px] shadow-[0_20px_60px_rgba(0,0,0,0.85)] overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#23193b] via-[#342318] to-[#1a1830] border-b border-amber-400/30 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h3 className="font-display text-lg font-black tracking-wider uppercase text-amber-200">
                  {revealResults.some((r) => r.prize.tier === 'grand')
                    ? 'CONGRATULATIONS! GRAND PRIZE UNLOCKED'
                    : 'LUCK ROYALE REWARDS'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRevealResults(null)}
                className="p-1.5 rounded-[3px] hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close reward popup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <div
                className={`grid gap-3 ${
                  revealResults.length === 1
                    ? 'grid-cols-1 max-w-[220px] mx-auto'
                    : 'grid-cols-2 sm:grid-cols-5'
                }`}
              >
                {revealResults.map((item, idx) => {
                  const isGrand = item.prize.tier === 'grand';
                  return (
                    <div
                      key={`${item.prize.id}-${idx}`}
                      className={`relative rounded-[4px] p-3 border flex flex-col items-center text-center gap-2 ${
                        isGrand
                          ? 'border-amber-400 bg-gradient-to-b from-[#3d2910] via-[#231926] to-[#17121e] shadow-[0_0_24px_rgba(245,183,0,0.35)]'
                          : 'border-indigo-400/35 bg-[#171b2e]'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                          isGrand ? 'text-amber-300' : 'text-sky-300'
                        }`}
                      >
                        {item.isDuplicate ? 'DUPLICATE' : isGrand ? 'GRAND PRIZE' : 'UNLOCKED'}
                      </span>

                      <div className="w-16 h-16">
                        <PrizeVectorIcon prize={item.prize} />
                      </div>

                      <div className="font-display text-xs font-bold text-white leading-snug">
                        {item.prize.label}
                      </div>

                      {item.isDuplicate ? (
                        <div className="text-[10px] font-mono text-amber-300">
                          Refunded{' '}
                          {item.refundDiamonds > 0
                            ? `+${item.refundDiamonds} 💎`
                            : `+${item.refundGold} Gold`}
                        </div>
                      ) : item.prize.itemId ? (
                        <button
                          type="button"
                          onClick={() => {
                            onEquipPrize(item.prize);
                            setRevealResults(null);
                          }}
                          className="mt-auto w-full py-1 px-2 rounded-[3px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[11px] font-black uppercase cursor-pointer transition-colors"
                        >
                          Equip Now
                        </button>
                      ) : (
                        <div className="text-[10px] font-mono text-emerald-300">Added to Wallet</div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRevealResults(null)}
                  className="px-4 py-2 rounded-[4px] bg-white/10 hover:bg-white/15 text-slate-100 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const count = revealResults.length === 5 ? 5 : 1;
                    setRevealResults(null);
                    void executeSpin(count);
                  }}
                  className="px-5 py-2 rounded-[4px] bg-[#f5b700] hover:bg-[#ffc71f] text-slate-950 font-display text-xs font-black uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Spin Again ({revealResults.length === 5 ? '5x' : '1x'})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
