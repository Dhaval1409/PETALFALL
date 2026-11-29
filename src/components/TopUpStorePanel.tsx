import { useState } from 'react';
import {
  Check,
  CreditCard,
  Crown,
  Diamond,
  Gift,
  Infinity as InfinityIcon,
  Landmark,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  getPrimeLevel,
  MEMBERSHIP_PLANS,
  TOP_UP_MILESTONES,
  TOP_UP_PACKS,
  type MembershipPlan,
  type PaymentMethod,
  type PlayerEconomyProfile,
  type TopUpOrderRecord,
  type TopUpPack,
} from '../types/economy';

type StoreTab = 'topup' | 'membership' | 'event' | 'orders' | 'admin';

interface TopUpStorePanelProps {
  initialTab?: StoreTab;
  profile: PlayerEconomyProfile;
  orders: TopUpOrderRecord[];
  isAdmin: boolean;
  hasUnlimitedCurrency: boolean;
  onPurchasePack: (packId: string, method: PaymentMethod) => Promise<TopUpOrderRecord | null>;
  onPurchaseMembership: (
    tier: 'weekly' | 'monthly',
    method: PaymentMethod,
  ) => Promise<TopUpOrderRecord | null>;
  onClaimDailyMembership: () => Promise<boolean>;
  onClaimMilestone: (milestoneId: string) => Promise<boolean>;
  onToggleAdminUnlimited: (enabled: boolean) => Promise<void>;
  onAdminGrantCurrency: (diamonds: number, gold: number) => Promise<void>;
  onAdminUnlockAll: () => Promise<void>;
  onAdminResetInventory: () => Promise<void>;
  gtaEnabled?: boolean;
  gtaToggling?: boolean;
  gtaWsConnected?: boolean;
  gtaCounts?: {
    pedestrians: number;
    riders: number;
    police: number;
    wantedPlayers: number;
  };
  gtaToggleError?: string | null;
  onToggleGtaMode?: (nextEnabled: boolean) => Promise<void>;
}

function DiamondPackArtwork({ tier }: { tier: TopUpPack['tier'] }) {
  switch (tier) {
    case 'gems':
      return (
        <svg viewBox="0 0 120 76" className="w-28 h-20 drop-shadow-[0_6px_14px_rgba(56,189,248,0.45)]" aria-hidden="true">
          <polygon points="44,18 68,26 54,58 26,34" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
          <polygon points="68,14 96,30 74,62 50,36" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
          <polygon points="68,14 82,32 74,62 60,36" fill="#7dd3fc" opacity="0.6" />
          <polygon points="34,42 52,48 42,64 24,52" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.2" />
        </svg>
      );
    case 'case':
      return (
        <svg viewBox="0 0 120 76" className="w-28 h-20 drop-shadow-[0_6px_14px_rgba(56,189,248,0.4)]" aria-hidden="true">
          <rect x="20" y="34" width="80" height="30" rx="4" fill="#1e293b" stroke="#f5b700" strokeWidth="2" />
          <path d="M20 44 L100 44" stroke="#f5b700" strokeWidth="2" />
          <rect x="52" y="39" width="16" height="10" rx="2" fill="#f5b700" />
          <polygon points="46,16 62,24 54,36 38,26" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
          <polygon points="72,14 88,24 78,36 62,26" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="1.2" />
        </svg>
      );
    case 'eliteCase':
      return (
        <svg viewBox="0 0 120 76" className="w-28 h-20 drop-shadow-[0_6px_16px_rgba(56,189,248,0.5)]" aria-hidden="true">
          <rect x="16" y="36" width="88" height="28" rx="4" fill="#0f172a" stroke="#f5b700" strokeWidth="2" />
          <polygon points="34,18 52,26 44,40 24,30" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
          <polygon points="60,10 80,22 68,40 48,26" fill="#7dd3fc" stroke="#ffffff" strokeWidth="1.3" />
          <polygon points="84,18 100,28 88,40 74,28" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.2" />
          <rect x="50" y="42" width="20" height="8" rx="2" fill="#f5b700" />
        </svg>
      );
    case 'crate':
      return (
        <svg viewBox="0 0 120 76" className="w-28 h-20 drop-shadow-[0_6px_18px_rgba(56,189,248,0.55)]" aria-hidden="true">
          <rect x="20" y="30" width="80" height="36" rx="5" fill="#1e2436" stroke="#f5b700" strokeWidth="2.2" />
          <path d="M20 42 L100 42" stroke="#f5b700" strokeWidth="2.5" />
          <polygon points="36,14 54,24 44,34 26,24" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
          <polygon points="60,8 78,20 68,34 50,22" fill="#7dd3fc" stroke="#fff" strokeWidth="1.3" />
          <polygon points="82,14 98,24 88,34 72,24" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="1.2" />
          <rect x="52" y="38" width="16" height="10" rx="2" fill="#fde047" />
        </svg>
      );
    case 'vaultChest':
      return (
        <svg viewBox="0 0 120 76" className="w-28 h-20 drop-shadow-[0_6px_20px_rgba(56,189,248,0.6)]" aria-hidden="true">
          <path d="M22 30 Q60 10 98 30 L94 64 L26 64 Z" fill="#171e30" stroke="#f5b700" strokeWidth="2.5" />
          <polygon points="34,24 52,32 42,46 24,36" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
          <polygon points="60,16 80,28 68,46 48,30" fill="#bae6fd" stroke="#fff" strokeWidth="1.4" />
          <polygon points="84,22 100,32 90,46 74,34" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.2" />
          <rect x="24" y="42" width="72" height="6" fill="#f5b700" />
        </svg>
      );
    case 'safe':
      return (
        <svg viewBox="0 0 120 76" className="w-28 h-20 drop-shadow-[0_8px_22px_rgba(245,183,0,0.45)]" aria-hidden="true">
          <rect x="30" y="10" width="54" height="54" rx="5" fill="#d97706" stroke="#fde047" strokeWidth="2.2" />
          <rect x="36" y="16" width="42" height="42" rx="3" fill="#0c1324" />
          <polygon points="48,26 64,34 54,54 38,40" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
          <polygon points="68,24 84,36 74,56 58,40" fill="#7dd3fc" stroke="#ffffff" strokeWidth="1.3" />
          <polygon points="24,48 44,54 34,68 18,58" fill="#0ea5e9" stroke="#bae6fd" strokeWidth="1.2" />
          <polygon points="82,48 102,54 92,68 74,58" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
        </svg>
      );
  }
}

export function TopUpStorePanel({
  initialTab = 'topup',
  profile,
  orders,
  isAdmin,
  hasUnlimitedCurrency,
  onPurchasePack,
  onPurchaseMembership,
  onClaimDailyMembership,
  onClaimMilestone,
  onToggleAdminUnlimited,
  onAdminGrantCurrency,
  onAdminUnlockAll,
  onAdminResetInventory,
  gtaEnabled = false,
  gtaToggling = false,
  gtaWsConnected = false,
  gtaCounts,
  gtaToggleError = null,
  onToggleGtaMode,
}: TopUpStorePanelProps) {
  const [activeTab, setActiveTab] = useState<StoreTab>(initialTab);
  const [checkoutTarget, setCheckoutTarget] = useState<
    | { kind: 'pack'; pack: TopUpPack }
    | { kind: 'membership'; plan: MembershipPlan }
    | null
  >(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiId, setUpiId] = useState('player@upi');
  const [processing, setProcessing] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<TopUpOrderRecord | null>(null);

  const prime = getPrimeLevel(profile.primePoints);
  const primePct = Math.min(100, Math.round((prime.current / Math.max(1, prime.next)) * 100));

  const handleConfirmPayment = async (useAdminFree = false) => {
    if (!checkoutTarget || processing) return;
    setProcessing(true);
    await new Promise((r) => window.setTimeout(r, useAdminFree ? 220 : 650));

    const method: PaymentMethod = useAdminFree && isAdmin ? 'admin_grant' : paymentMethod;
    let receipt: TopUpOrderRecord | null = null;
    if (checkoutTarget.kind === 'pack') {
      receipt = await onPurchasePack(checkoutTarget.pack.id, method);
    } else {
      receipt = await onPurchaseMembership(checkoutTarget.plan.id, method);
    }
    setProcessing(false);
    if (receipt) {
      setCompletedReceipt(receipt);
    }
  };

  const membershipActive =
    profile.membershipTier !== 'none' && profile.membershipExpiresAt > Date.now();
  const canClaimDaily =
    membershipActive && Date.now() - profile.lastDailyClaimAt >= 24 * 60 * 60 * 1000;

  return (
    <div className="fixed inset-0 z-30 bg-[#0d0a1a]/96 backdrop-blur-md pt-16 pb-5 px-3 sm:px-6 flex flex-col overflow-hidden select-none">
      {/* Subtle top-down cosmic purple studio glow matching Screenshot 2 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 60% 25%, rgba(99, 102, 241, 0.24), transparent 55%), radial-gradient(circle at 20% 80%, rgba(168, 85, 247, 0.16), transparent 50%)',
        }}
      />

      <div className="relative z-10 flex-1 min-h-0 flex gap-4 sm:gap-6 max-w-[1380px] w-full mx-auto">
        {/* Left Navigation Rail (Matches Screenshot 2: Prime Crest + TOP-UP / MEMBERSHIP / TOP-UP EVENT) */}
        <aside className="w-40 sm:w-52 shrink-0 flex flex-col gap-2 bg-[#0a0814]/75 border border-white/10 rounded-[4px] p-3">
          {/* Metallic Gold PRIME Rank Emblem */}
          <div className="flex flex-col items-center text-center pb-3 mb-1 border-b border-white/10">
            <div className="relative w-14 h-14 flex items-center justify-center">
              <Crown className="w-11 h-11 text-amber-400 drop-shadow-[0_0_12px_rgba(245,183,0,0.55)]" />
              <span className="absolute bottom-1 font-display text-sm font-black text-slate-950">
                {prime.level}
              </span>
            </div>
            <div className="mt-1 px-3 py-0.5 border border-amber-400/50 bg-amber-500/10 font-display text-[11px] font-bold tracking-[0.2em] text-amber-200 uppercase">
              PRIME
            </div>
            <div className="mt-1.5 font-mono tabular-nums text-[11px] text-slate-300">
              {prime.current.toLocaleString()}/{prime.next.toLocaleString()}
            </div>
            <div className="mt-1 w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all"
                style={{ width: `${primePct}%` }}
              />
            </div>
          </div>

          {(
            [
              { id: 'topup', label: 'TOP-UP' },
              { id: 'membership', label: 'MEMBERSHIP' },
              { id: 'event', label: 'TOP-UP EVENT' },
              { id: 'orders', label: 'ORDER RECEIPTS' },
            ] as Array<{ id: StoreTab; label: string }>
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-[3px] font-display text-xs sm:text-sm font-extrabold tracking-wider uppercase transition-all cursor-pointer ${
                  active
                    ? 'bg-[#f5b700] text-slate-950 shadow-[0_4px_16px_rgba(245,183,0,0.35)]'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`mt-auto w-full text-left px-3.5 py-2.5 rounded-[3px] font-display text-xs font-black tracking-wider uppercase flex items-center gap-2 transition-all cursor-pointer border ${
                activeTab === 'admin'
                  ? 'bg-amber-400 text-slate-950 border-yellow-200'
                  : 'bg-amber-500/15 text-amber-200 border-amber-400/45 hover:bg-amber-500/25'
              }`}
            >
              <InfinityIcon className="w-4 h-4 shrink-0" />
              <span>ADMIN TREASURY</span>
            </button>
          )}
        </aside>

        {/* Right Main Store Canvas */}
        <section className="flex-1 min-w-0 overflow-y-auto pr-1">
          {/* TAB 1: TOP-UP DIAMOND PACKS (Matches Screenshot 2) */}
          {activeTab === 'topup' && (
            <div className="h-full flex flex-col lg:flex-row gap-4 sm:gap-5 items-stretch">
              {/* Left Vertical Promo Card: TOP UP FOR BONUS KATANA */}
              <div className="relative lg:w-64 xl:w-72 shrink-0 rounded-[4px] overflow-hidden border border-purple-400/40 bg-gradient-to-b from-[#2b1055] via-[#1b1033] to-[#0b0a18] p-4 flex flex-col justify-between shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
                <svg
                  viewBox="0 0 260 400"
                  className="absolute inset-0 w-full h-full opacity-75 pointer-events-none"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="katanaGlow" cx="50%" cy="48%" r="55%">
                      <stop offset="0%" stopColor="#a855f7" stopOpacity="0.65" />
                      <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#090714" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="260" height="400" fill="url(#katanaGlow)" />
                  {/* Stylized glowing twin katana blades */}
                  <path
                    d="M155 110 L110 340 L124 345 L172 118 Z"
                    fill="#1e1b4b"
                    stroke="#c084fc"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M148 122 L116 328"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                  <circle cx="136" cy="215" r="24" fill="none" stroke="#f5b700" strokeWidth="2.5" strokeDasharray="8 6" />
                </svg>

                <div className="relative z-10">
                  <div className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#f5b700] text-slate-950 font-display text-[10px] font-black uppercase tracking-wider">
                    TOP UP FOR BONUS
                  </div>
                  <h3 className="mt-2 font-display text-3xl font-black italic tracking-wide uppercase text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 drop-shadow">
                    KATANA
                  </h3>
                  <p className="mt-1 text-xs text-slate-200/90 leading-relaxed">
                    Top up 100+ Diamonds to unlock the Twin Katanas back accessory for free in Top-Up Event.
                  </p>
                </div>

                <div className="relative z-10 mt-6 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-amber-200">
                    <span>Event Progress</span>
                    <span className="tabular-nums">
                      {Math.min(100, profile.totalTopUpDiamonds)} / 100 💎
                    </span>
                  </div>
                  <div className="h-2 bg-black/50 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 via-purple-400 to-amber-400"
                      style={{
                        width: `${Math.min(100, (profile.totalTopUpDiamonds / 100) * 100)}%`,
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('event')}
                    className="w-full py-2 rounded-[3px] bg-white/10 hover:bg-white/20 border border-amber-300/40 text-amber-200 font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    View Bonus Rewards
                  </button>
                </div>
              </div>

              {/* Right 2x3 Diamond Pack Grid (exact ₹80 to ₹4,000 tiers from Screenshot 2) */}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 content-start">
                {TOP_UP_PACKS.map((pack) => (
                  <div
                    key={pack.id}
                    className="relative flex flex-col justify-between rounded-[4px] bg-gradient-to-b from-[#1e1b40]/92 via-[#191536]/95 to-[#15112c]/95 border border-indigo-400/25 hover:border-amber-400/70 transition-all overflow-hidden p-4 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                  >
                    {pack.popular && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 text-[10px] font-black tracking-wider bg-amber-400 text-slate-950 uppercase">
                        POPULAR
                      </span>
                    )}

                    {/* Diamond Count Header */}
                    <div className="flex items-center justify-center gap-1.5">
                      <Diamond className="w-4 h-4 fill-sky-400 text-sky-200" />
                      <span className="font-mono tabular-nums text-lg font-extrabold text-sky-200">
                        {pack.diamonds.toLocaleString()}
                      </span>
                      {pack.bonusDiamonds > 0 && (
                        <span className="text-xs font-mono font-bold text-amber-300">
                          +{pack.bonusDiamonds}
                        </span>
                      )}
                    </div>

                    {/* Pack Artwork */}
                    <div className="my-3 flex items-center justify-center">
                      <DiamondPackArtwork tier={pack.tier} />
                    </div>

                    {/* Bright Gold ₹ INR Purchase Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setCompletedReceipt(null);
                        setCheckoutTarget({ kind: 'pack', pack });
                      }}
                      className="w-full py-2.5 rounded-[3px] bg-gradient-to-b from-[#ffd43b] via-[#f5b700] to-[#d99b00] hover:from-[#ffe066] hover:to-[#eab308] text-slate-950 font-mono tabular-nums text-base font-black tracking-wide cursor-pointer active:scale-[0.98] transition-all shadow-[0_4px_14px_rgba(245,183,0,0.3)]"
                    >
                      ₹{pack.priceInr.toLocaleString('en-IN')}.00
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: MEMBERSHIP PASSES */}
          {activeTab === 'membership' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[4px] bg-[#16132d]/90 border border-amber-400/30 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-black uppercase text-amber-200">
                    Diamond Membership Passes
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {membershipActive
                      ? `Active ${profile.membershipTier.toUpperCase()} Membership · Expires ${new Date(
                          profile.membershipExpiresAt,
                        ).toLocaleDateString()}`
                      : 'Get instant Diamonds plus daily claimable Diamonds every 24 hours.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canClaimDaily}
                  onClick={() => void onClaimDailyMembership()}
                  className={`px-4 py-2 rounded-[3px] font-display text-xs font-black uppercase tracking-wider transition-colors ${
                    canClaimDaily
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                      : 'bg-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {canClaimDaily ? 'Claim Daily Diamonds' : membershipActive ? 'Claimed Today' : 'No Active Pass'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {MEMBERSHIP_PLANS.map((plan) => (
                  <div
                    key={plan.id}
                    className="p-5 rounded-[4px] bg-gradient-to-br from-[#201942] via-[#171330] to-[#110e24] border border-amber-400/35 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-mono font-bold tracking-widest uppercase text-amber-300">
                          {plan.badge}
                        </span>
                        <h4 className="font-display text-xl font-black text-white mt-1">
                          {plan.name}
                        </h4>
                      </div>
                      <Crown className="w-7 h-7 text-amber-400" />
                    </div>

                    <div className="space-y-2 text-xs text-slate-200">
                      <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                        <span>Instant Diamonds</span>
                        <span className="font-mono font-bold text-sky-300">
                          +{plan.instantDiamonds} 💎
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                        <span>Daily Check-in ({plan.durationDays} days)</span>
                        <span className="font-mono font-bold text-sky-300">
                          +{plan.dailyDiamonds} 💎 / day
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1.5">
                        <span>Total Diamond Value</span>
                        <span className="font-mono font-black text-amber-300">
                          {plan.totalValueDiamonds.toLocaleString()} 💎
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCompletedReceipt(null);
                        setCheckoutTarget({ kind: 'membership', plan });
                      }}
                      className="w-full py-2.5 rounded-[3px] bg-[#f5b700] hover:bg-[#ffc71f] text-slate-950 font-mono text-base font-black cursor-pointer transition-colors"
                    >
                      Activate · ₹{plan.priceInr}.00
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: TOP-UP EVENT MILESTONES */}
          {activeTab === 'event' && (
            <div className="space-y-4">
              <div className="p-4 rounded-[4px] bg-[#16132d]/90 border border-purple-400/35 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-black uppercase text-white">
                    Top-Up Bonus Event
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Cumulative Diamonds Topped Up:{' '}
                    <span className="font-mono font-bold text-sky-300">
                      {profile.totalTopUpDiamonds.toLocaleString()} 💎
                    </span>
                  </p>
                </div>
                <Gift className="w-6 h-6 text-amber-400" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {TOP_UP_MILESTONES.map((ms) => {
                  const claimed = profile.claimedTopUpMilestones.includes(ms.id);
                  const unlocked =
                    hasUnlimitedCurrency || profile.totalTopUpDiamonds >= ms.requiredDiamonds;
                  return (
                    <div
                      key={ms.id}
                      className="p-4 rounded-[4px] bg-[#15122b]/95 border border-white/12 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4" style={{ color: ms.accent }} />
                          <span className="font-display text-sm font-bold text-white">
                            {ms.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{ms.subtitle}</p>
                      </div>

                      <button
                        type="button"
                        disabled={claimed || !unlocked}
                        onClick={() => void onClaimMilestone(ms.id)}
                        className={`px-3.5 py-2 rounded-[3px] font-display text-xs font-black uppercase tracking-wider shrink-0 transition-colors ${
                          claimed
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                            : unlocked
                              ? 'bg-[#f5b700] hover:bg-[#ffc71f] text-slate-950 cursor-pointer'
                              : 'bg-white/10 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {claimed ? 'Claimed' : unlocked ? 'Claim Free' : `${ms.requiredDiamonds} 💎`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: ORDER RECEIPTS */}
          {activeTab === 'orders' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-black uppercase text-white">
                  Top-Up Purchase History
                </h3>
                <span className="text-xs font-mono text-slate-400">{orders.length} Receipt(s)</span>
              </div>
              {orders.length === 0 ? (
                <div className="p-8 rounded-[4px] bg-[#15122b]/90 border border-white/10 text-center text-sm text-slate-400">
                  No Top-Up orders yet. Purchase a Diamond pack to see verified receipts here.
                </div>
              ) : (
                <div className="space-y-2">
                  {orders.map((ord) => (
                    <div
                      key={ord.orderId}
                      className="p-3.5 rounded-[4px] bg-[#15122b]/95 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <Receipt className="w-4 h-4 text-amber-400 shrink-0" />
                        <div>
                          <div className="font-bold text-slate-100">{ord.packName}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {ord.orderId} · {ord.paymentMethod.toUpperCase()} ·{' '}
                            {new Date(ord.createdAtMs).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-bold text-sky-300">
                          +{ord.diamondsGranted.toLocaleString()} 💎
                        </div>
                        <div className="text-amber-300">
                          {ord.amountInr === 0
                            ? 'ADMIN FREE'
                            : `₹${ord.amountInr.toLocaleString('en-IN')}.00`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: ADMIN TREASURY (Strictly visible only for verified Admin!) */}
          {activeTab === 'admin' && isAdmin && (
            <div className="space-y-4">
              <div className="p-5 rounded-[4px] bg-gradient-to-r from-[#2c2110]/95 via-[#1f1728]/95 to-[#15122b]/95 border border-amber-400/50 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-amber-300 font-display text-lg font-black uppercase">
                      <Crown className="w-5 h-5" />
                      <span>Admin Unlimited Treasury</span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Verified Admin controls. Toggle Unlimited Currency (∞) to spin any Luck Royale for free or test normal player balance limits.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onToggleAdminUnlimited(!profile.unlimitedCurrency)}
                    className={`px-4 py-2.5 rounded-[4px] font-display text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors ${
                      profile.unlimitedCurrency
                        ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    <InfinityIcon className="w-4 h-4" />
                    <span>
                      {profile.unlimitedCurrency
                        ? 'Unlimited Money: ON (∞)'
                        : 'Unlimited Money: OFF'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => void onAdminGrantCurrency(10000, 100000)}
                    className="p-3 rounded-[4px] bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-left cursor-pointer transition-colors"
                  >
                    <div className="font-display text-xs font-bold text-sky-200 uppercase">
                      Refill Vault Wallet
                    </div>
                    <div className="font-mono text-xs text-sky-300 mt-1">
                      +10,000 💎 & +100,000 Gold
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onAdminUnlockAll()}
                    className="p-3 rounded-[4px] bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-200 uppercase">
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Unlock All Items</span>
                    </div>
                    <div className="font-mono text-xs text-amber-300/90 mt-1">
                      Every Outfit, Wing & Emote
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onAdminResetInventory()}
                    className="p-3 rounded-[4px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-1.5 font-display text-xs font-bold text-slate-200 uppercase">
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reset Owned Pool</span>
                    </div>
                    <div className="font-mono text-xs text-slate-400 mt-1">
                      Test Luck Royale fresh drops
                    </div>
                  </button>
                </div>
              </div>

              {/* Global GTA Mode Switch (Server-Authoritative & Broadcasted Live to All Players) */}
              {onToggleGtaMode && (
                <div
                  className={`p-5 rounded-[4px] border space-y-4 transition-colors ${
                    gtaEnabled
                      ? 'bg-gradient-to-r from-[#2c1018]/95 via-[#1f1324]/95 to-[#10182b]/95 border-rose-400/60'
                      : 'bg-[#121420]/95 border-white/15'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 font-display text-lg font-black uppercase text-white">
                        <ShieldAlert
                          className={`w-5 h-5 ${gtaEnabled ? 'text-rose-400' : 'text-slate-400'}`}
                        />
                        <span>Sakura City GTA Mode (Admin Only)</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wider ${
                            gtaEnabled
                              ? 'bg-rose-500 text-white'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {gtaEnabled ? 'ACTIVE' : 'OFF (DEFAULT)'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 max-w-xl">
                        Strictly Admin-only mode (OFF for regular players). When ON, spawns living
                        street NPCs, shop visitors, and bicycle/scooter riders you can pull off and
                        steal into your Bag — with no police chases or wanted stars.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={gtaToggling}
                      onClick={() => void onToggleGtaMode(!gtaEnabled)}
                      className={`px-4 py-2.5 rounded-[4px] font-display text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${
                        gtaEnabled
                          ? 'bg-rose-500 hover:bg-rose-400 text-white'
                          : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                      }`}
                    >
                      <ShieldAlert className="w-4 h-4" />
                      <span>
                        {gtaToggling
                          ? 'Syncing...'
                          : gtaEnabled
                            ? 'GTA Mode: ON (Click to Turn OFF)'
                            : 'GTA Mode: OFF (Click to Turn ON)'}
                      </span>
                    </button>
                  </div>

                  {gtaToggleError && (
                    <div className="px-3 py-2 rounded bg-rose-500/20 border border-rose-400/40 text-xs text-rose-200 font-semibold">
                      {gtaToggleError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/10 text-center">
                    <div className="p-2.5 rounded bg-white/[0.04] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        Live Socket
                      </div>
                      <div
                        className={`text-xs font-black mt-0.5 ${
                          gtaWsConnected ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {gtaWsConnected ? 'Connected' : 'Reconnecting'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-white/[0.04] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        Pedestrians
                      </div>
                      <div className="text-xs font-black text-white mt-0.5 tabular-nums">
                        {gtaCounts?.pedestrians ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-white/[0.04] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        Road Riders
                      </div>
                      <div className="text-xs font-black text-sky-300 mt-0.5 tabular-nums">
                        {gtaCounts?.riders ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded bg-white/[0.04] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        Active Police
                      </div>
                      <div className="text-xs font-black text-rose-300 mt-0.5 tabular-nums">
                        {gtaCounts?.police ?? 0}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Interactive INR Checkout Modal for Normal Users (and optional Admin Free Claim) */}
      {checkoutTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[6px] bg-[#131126] border border-amber-400/45 shadow-[0_20px_60px_rgba(0,0,0,0.85)] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#1b1736] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h4 className="font-display text-base font-black uppercase tracking-wider text-white">
                  {completedReceipt ? 'Payment Successful' : 'Top-Up Checkout'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCheckoutTarget(null);
                  setCompletedReceipt(null);
                }}
                className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="Close checkout"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {completedReceipt ? (
              <div className="p-5 space-y-4 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-display text-xl font-black text-sky-300">
                    +{completedReceipt.diamondsGranted.toLocaleString()} Diamonds Credited
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {completedReceipt.packName} · Order {completedReceipt.orderId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutTarget(null);
                    setCompletedReceipt(null);
                  }}
                  className="w-full py-2.5 rounded-[4px] bg-[#f5b700] hover:bg-[#ffc71f] text-slate-950 font-display text-sm font-black uppercase tracking-wider cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="p-5 space-y-4">
                {/* Order Summary */}
                <div className="p-3.5 rounded-[4px] bg-black/35 border border-white/10 flex items-center justify-between">
                  <div>
                    <div className="font-display text-sm font-bold text-white">
                      {checkoutTarget.kind === 'pack'
                        ? checkoutTarget.pack.label
                        : checkoutTarget.plan.name}
                    </div>
                    <div className="text-xs text-sky-300 font-mono">
                      {checkoutTarget.kind === 'pack'
                        ? `${checkoutTarget.pack.diamonds + checkoutTarget.pack.bonusDiamonds} Total Diamonds`
                        : `+${checkoutTarget.plan.instantDiamonds} Instant + ${checkoutTarget.plan.dailyDiamonds}/day`}
                    </div>
                  </div>
                  <div className="font-mono text-lg font-black text-amber-300">
                    ₹
                    {(checkoutTarget.kind === 'pack'
                      ? checkoutTarget.pack.priceInr
                      : checkoutTarget.plan.priceInr
                    ).toLocaleString('en-IN')}
                    .00
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-300">
                    Select Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'upi', label: 'UPI', icon: Smartphone },
                        { id: 'card', label: 'Card', icon: CreditCard },
                        { id: 'netbanking', label: 'Bank', icon: Landmark },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const active = paymentMethod === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMethod(m.id)}
                          className={`py-2 px-2 rounded-[4px] border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-white/[0.04] border-white/12 text-slate-300 hover:bg-white/[0.08]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {paymentMethod === 'upi' && (
                  <div className="space-y-1">
                    <label htmlFor="upi-input" className="text-xs text-slate-400">
                      UPI ID (GPay / PhonePe / Paytm)
                    </label>
                    <input
                      id="upi-input"
                      type="text"
                      value={upiId}
                      maxLength={48}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@upi"
                      className="w-full px-3 py-2 rounded-[4px] bg-black/45 border border-white/15 focus:border-amber-400 outline-none text-sm text-white font-mono"
                    />
                  </div>
                )}

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Interactive store checkout: confirms your INR Top-Up order receipt and credits Diamonds immediately to your synced game account.
                </p>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => void handleConfirmPayment(false)}
                    className="w-full py-2.5 rounded-[4px] bg-[#f5b700] hover:bg-[#ffc71f] disabled:opacity-60 text-slate-950 font-display text-sm font-black uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    {processing
                      ? 'Confirming Payment...'
                      : `Pay ₹${(checkoutTarget.kind === 'pack'
                          ? checkoutTarget.pack.priceInr
                          : checkoutTarget.plan.priceInr
                        ).toLocaleString('en-IN')}.00`}
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => void handleConfirmPayment(true)}
                      className="w-full py-2 rounded-[4px] bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                    >
                      Admin Free Claim (₹0 · Unlimited)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
