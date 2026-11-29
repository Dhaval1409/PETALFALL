import { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeOptimalChange,
  computeWholeRupeeBill,
  createEmptyDenomTray,
  formatDenomBreakdown,
  formatRupees,
  MALL_BUDGET_CHALLENGES,
  MALL_COUPONS,
  MALL_DEPARTMENTS,
  sumDenomTray,
  type DenomTrayMap,
  type MallDepartmentId,
  type MallItem,
  type MallPaymentMethod,
  type MallPlayerProfileState,
} from '../types/mall';
import type { MallCheckoutReceipt, MallCheckoutResponse } from '../hooks/useMallSession';
import { MallCurrencyTray } from './MallCurrencyTray';

interface MallShoppingModalProps {
  open: boolean;
  onClose: () => void;
  catalog: MallItem[];
  trolley: Record<string, number>;
  profile: MallPlayerProfileState | null;
  activeChallengeId: string | null;
  onSelectChallenge: (id: string | null) => void;
  onAddToTrolley: (itemId: string, delta?: number) => void;
  onRemoveFromTrolley: (itemId: string) => void;
  onClearTrolley: () => void;
  onCheckout: (params: {
    paymentMethod: MallPaymentMethod;
    tenderedTray?: DenomTrayMap;
    couponCode?: string | null;
    includeGst: boolean;
  }) => Promise<MallCheckoutResponse>;
  onRefillPractice: () => Promise<boolean>;
  busy: boolean;
  initialDepartment?: MallDepartmentId | 'all';
}

export function MallShoppingModal({
  open,
  onClose,
  catalog,
  trolley,
  profile,
  activeChallengeId,
  onSelectChallenge,
  onAddToTrolley,
  onRemoveFromTrolley,
  onClearTrolley,
  onCheckout,
  onRefillPractice,
  busy,
  initialDepartment = 'all',
}: MallShoppingModalProps) {
  const [tab, setTab] = useState<'trolley' | 'browse'>('trolley');
  const [deptFilter, setDeptFilter] = useState<MallDepartmentId | 'all'>(initialDepartment);
  const [paymentMethod, setPaymentMethod] = useState<MallPaymentMethod>('cash');
  const [couponCode, setCouponCode] = useState<string>('');
  const [includeGst, setIncludeGst] = useState<boolean>(false);
  const [cashTray, setCashTray] = useState<DenomTrayMap>(createEmptyDenomTray);
  const [upiPin, setUpiPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<MallCheckoutReceipt | null>(null);
  const [challengeWon, setChallengeWon] = useState<MallCheckoutResponse['challengeCompleted']>(null);

  const lines = useMemo(() => {
    const out: Array<{ item: MallItem; qty: number }> = [];
    for (const [id, qty] of Object.entries(trolley)) {
      if (qty <= 0) continue;
      const item = catalog.find((c) => c.id === id);
      if (item) out.push({ item, qty });
    }
    return out;
  }, [catalog, trolley]);

  const bill = useMemo(
    () => computeWholeRupeeBill(lines, couponCode || null, includeGst),
    [lines, couponCode, includeGst],
  );

  const activeChallenge = useMemo(
    () => MALL_BUDGET_CHALLENGES.find((c) => c.id === activeChallengeId) || null,
    [activeChallengeId],
  );

  const challengeMatchingItems = useMemo(() => {
    if (!activeChallenge) return 0;
    if (!activeChallenge.requiredDepartment) return bill.itemCount;
    return lines
      .filter((l) => l.item.department === activeChallenge.requiredDepartment)
      .reduce((acc, l) => acc + l.qty, 0);
  }, [activeChallenge, bill.itemCount, lines]);

  const filteredCatalog = useMemo(() => {
    if (deptFilter === 'all') return catalog;
    return catalog.filter((i) => i.department === deptFilter);
  }, [catalog, deptFilter]);

  if (!open) return null;

  const cashTendered = sumDenomTray(cashTray);
  const previewChange = Math.max(0, cashTendered - bill.total);
  const previewChangeBreakdown = formatDenomBreakdown(computeOptimalChange(previewChange).tray);

  const handlePayNow = async () => {
    setErrorMsg(null);
    if (lines.length === 0) {
      setErrorMsg('Your trolley is empty! Add items from mall shelves first.');
      return;
    }
    if (paymentMethod === 'cash' && cashTendered < bill.total) {
      setErrorMsg(`Place at least ₹${bill.total} in Practice Notes/Coins (currently ₹${cashTendered}).`);
      return;
    }
    if ((paymentMethod === 'upi' || paymentMethod === 'card') && upiPin.trim().length < 4) {
      setErrorMsg('Enter any 4-digit Practice PIN (e.g. 1234) to confirm digital payment.');
      return;
    }

    const res = await onCheckout({
      paymentMethod,
      tenderedTray: paymentMethod === 'cash' ? cashTray : undefined,
      couponCode: couponCode || null,
      includeGst,
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Checkout failed.');
      return;
    }

    setReceipt(res.receipt || null);
    setChallengeWon(res.challengeCompleted || null);
    setCashTray(createEmptyDenomTray());
    setUpiPin('');
  };

  const quickFillExactCash = () => {
    if (bill.total <= 0) return;
    setCashTray(computeOptimalChange(bill.total).tray);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-2xl border border-pink-400/35 bg-slate-950 text-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/15 bg-gradient-to-r from-pink-950/70 via-slate-900 to-indigo-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-pink-500/20 border border-pink-400/50 flex items-center justify-center text-pink-300">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-black tracking-wide">
                TROLLEY &amp; CHECKOUT · ट्रॉली व बिल भुगतान
              </h2>
              <p className="text-[11px] text-white/65">
                Practice Cash: <strong className="text-emerald-300">{formatRupees(profile?.practiceRupees ?? 0)}</strong>
                {' · '}
                Practice UPI/Card: <strong className="text-sky-300">{formatRupees(profile?.bankUpiBalance ?? 0)}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onRefillPractice()}
              disabled={busy}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/50 text-emerald-200 text-xs font-bold"
            >
              + ATM Refill (₹)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs + Active Budget Challenge Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-white/10 bg-slate-900/80">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTab('trolley');
                setReceipt(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                tab === 'trolley'
                  ? 'bg-pink-500 text-white'
                  : 'bg-white/10 text-white/75 hover:bg-white/15'
              }`}
            >
              My Trolley ({bill.itemCount}) · मेरी ट्रॉली
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('browse');
                setReceipt(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                tab === 'browse'
                  ? 'bg-pink-500 text-white'
                  : 'bg-white/10 text-white/75 hover:bg-white/15'
              }`}
            >
              All Shelves ({catalog.length}) · सभी सामान
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <Target className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <select
              value={activeChallengeId || ''}
              onChange={(e) => onSelectChallenge(e.target.value || null)}
              className="bg-slate-800 border border-amber-400/40 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-200"
            >
              <option value="">No Budget Challenge</option>
              {MALL_BUDGET_CHALLENGES.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.titleHi} ({ch.titleEn})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Budget Challenge Live Progress Bar */}
        {activeChallenge && (
          <div className="px-4 py-2 bg-amber-950/35 border-b border-amber-400/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-black text-amber-300">{activeChallenge.titleHi}</span>
              <span className="text-white/75 ml-2">{activeChallenge.descriptionEn}</span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span
                className={
                  challengeMatchingItems >= activeChallenge.minItems
                    ? 'text-emerald-300 font-bold'
                    : 'text-amber-200'
                }
              >
                Items: {challengeMatchingItems}/{activeChallenge.minItems}
              </span>
              <span
                className={
                  bill.total <= activeChallenge.maxBudget
                    ? 'text-emerald-300 font-bold'
                    : 'text-rose-400 font-bold'
                }
              >
                Bill: {formatRupees(bill.total)} / {formatRupees(activeChallenge.maxBudget)}
              </span>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {receipt ? (
            <div className="max-w-lg mx-auto rounded-2xl border border-emerald-400/50 bg-emerald-950/30 p-5 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <div>
                <h3 className="text-xl font-black text-emerald-300">
                  Payment Successful! · भुगतान सफल हुआ!
                </h3>
                <p className="text-xs text-white/75 mt-1">
                  Method: <strong className="uppercase">{receipt.paymentMethod}</strong>
                  {receipt.upiOrCardRef ? ` · Ref ${receipt.upiOrCardRef}` : ''}
                </p>
              </div>

              <div className="rounded-xl bg-slate-900/90 border border-white/15 p-3.5 text-left text-xs space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span className="text-white/70">Items Subtotal:</span>
                  <span>{formatRupees(receipt.bill.subtotal)}</span>
                </div>
                {receipt.bill.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-300">
                    <span>Coupon ({receipt.bill.couponApplied}):</span>
                    <span>−{formatRupees(receipt.bill.discountAmount)}</span>
                  </div>
                )}
                {receipt.bill.gstAmount > 0 && (
                  <div className="flex justify-between text-amber-200">
                    <span>GST (Rounded Whole ₹):</span>
                    <span>+{formatRupees(receipt.bill.gstAmount)}</span>
                  </div>
                )}
                <div className="border-t border-white/15 pt-1.5 flex justify-between text-sm font-black text-white">
                  <span>Final Bill Paid:</span>
                  <span>{formatRupees(receipt.bill.total)}</span>
                </div>
                {receipt.paymentMethod === 'cash' && (
                  <>
                    <div className="flex justify-between text-sky-300">
                      <span>Cash Tendered:</span>
                      <span>{formatRupees(receipt.tenderedAmount)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-300 font-bold">
                      <span>Change Returned:</span>
                      <span>
                        {formatRupees(receipt.changeReturned)}{' '}
                        {receipt.changeReturned > 0 ? `(${receipt.changeBreakdownText})` : ''}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {challengeWon && (
                <div className="rounded-xl border border-amber-400/60 bg-amber-500/15 p-3 text-xs">
                  <div className="font-black text-amber-300 flex items-center justify-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    BUDGET CHALLENGE COMPLETED! · चुनौती पूरी हुई!
                  </div>
                  <div className="text-white mt-1">
                    {challengeWon.titleHi} · Reward: +{formatRupees(challengeWon.rewardRupees)} Practice Cash, +
                    {challengeWon.rewardGold} Gold &amp; +{challengeWon.rewardTokens} Tokens!
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  setChallengeWon(null);
                  setTab('browse');
                }}
                className="px-5 py-2 rounded-xl bg-pink-500 hover:bg-pink-400 font-bold text-sm"
              >
                Continue Shopping · और शॉपिंग करें
              </button>
            </div>
          ) : tab === 'browse' ? (
            <div className="space-y-3">
              {/* Department Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeptFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                    deptFilter === 'all'
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-white/5 text-white/75 border-white/15'
                  }`}
                >
                  All Sections
                </button>
                {MALL_DEPARTMENTS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDeptFilter(d.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      deptFilter === d.id
                        ? 'bg-pink-500 text-white border-pink-300'
                        : 'bg-white/5 text-white/75 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    F{d.floor} · {d.nameEn} ({d.nameHi})
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredCatalog.map((item) => {
                  const inCart = trolley[item.id] || 0;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-white/15 bg-slate-900/80 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {item.emoji} {item.nameEn}
                        </div>
                        <div className="text-[11px] text-white/65 truncate">
                          {item.nameHi} · {item.unitLabel}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-sm font-black font-mono text-amber-300">
                            {formatRupees(item.price)}
                          </span>
                          {item.gstPercent > 0 && (
                            <span className="text-[10px] text-white/50">GST {item.gstPercent}%</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {inCart > 0 ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onAddToTrolley(item.id, -1)}
                              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-rose-500/40 flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-xs font-black font-mono">
                              {inCart}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAddToTrolley(item.id, 1)}
                              className="w-7 h-7 rounded-lg bg-pink-500 hover:bg-pink-400 flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAddToTrolley(item.id, 1)}
                            className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-xs font-bold"
                          >
                            + Pick
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Column: Trolley Items + Bill Breakdown */}
              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-xl border border-white/15 bg-slate-900/75 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-pink-300">
                      Items in Trolley ({bill.itemCount})
                    </h3>
                    {lines.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearTrolley}
                        className="text-[11px] text-rose-300 hover:text-rose-200 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Put All Back
                      </button>
                    )}
                  </div>

                  {lines.length === 0 ? (
                    <div className="text-center py-6 space-y-2">
                      <p className="text-xs text-white/60">
                        Your trolley is empty · आपकी ट्रॉली ख़ाली है।
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab('browse')}
                        className="px-3 py-1.5 rounded-lg bg-pink-500 text-xs font-bold"
                      >
                        Browse Mall Shelves · सामान चुनें
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {lines.map(({ item, qty }) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold truncate">
                              {item.emoji} {item.nameEn}
                            </div>
                            <div className="text-[10px] text-white/60">
                              {formatRupees(item.price)} × {qty} ={' '}
                              <strong className="text-amber-300">{formatRupees(item.price * qty)}</strong>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onAddToTrolley(item.id, -1)}
                              className="w-6 h-6 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center font-mono font-bold">{qty}</span>
                            <button
                              type="button"
                              onClick={() => onAddToTrolley(item.id, 1)}
                              className="w-6 h-6 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveFromTrolley(item.id)}
                              title="Put back on shelf"
                              className="w-6 h-6 rounded bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 flex items-center justify-center ml-0.5"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Coupon & Whole-Rupee GST Controls */}
                <div className="rounded-xl border border-white/15 bg-slate-900/75 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold flex items-center gap-1.5 text-amber-200">
                      <Tag className="w-3.5 h-3.5" /> Coupon · कूपन
                    </label>
                    <select
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="bg-slate-800 border border-white/20 rounded-lg px-2 py-1 text-xs font-bold text-white"
                    >
                      <option value="">No Coupon</option>
                      {MALL_COUPONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {c.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="text-white/80">
                      Include GST (Rounded to nearest ₹) · जीएसटी जोड़ें
                    </span>
                    <input
                      type="checkbox"
                      checked={includeGst}
                      onChange={(e) => setIncludeGst(e.target.checked)}
                      className="w-4 h-4 accent-pink-500"
                    />
                  </label>

                  {/* Bill Totals */}
                  <div className="border-t border-white/15 pt-2 space-y-1 text-xs font-mono">
                    <div className="flex justify-between text-white/75">
                      <span>Subtotal (कुल दाम):</span>
                      <span>{formatRupees(bill.subtotal)}</span>
                    </div>
                    {bill.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-300">
                        <span>Discount ({bill.couponApplied}):</span>
                        <span>−{formatRupees(bill.discountAmount)}</span>
                      </div>
                    )}
                    {bill.gstAmount > 0 && (
                      <div className="flex justify-between text-amber-300">
                        <span>GST (Whole ₹):</span>
                        <span>+{formatRupees(bill.gstAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-black text-white pt-1 border-t border-white/15">
                      <span>PAYABLE BILL:</span>
                      <span className="text-emerald-300">{formatRupees(bill.total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Cash / UPI / Card Payment Selector */}
              <div className="lg:col-span-7 space-y-3">
                {/* Payment Method Switcher with Educational Comparison */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: 'cash' as const,
                      labelEn: 'Cash',
                      labelHi: 'नकद (Notes/Coins)',
                      icon: Banknote,
                      note: 'Pay exact or get change back',
                    },
                    {
                      id: 'upi' as const,
                      labelEn: 'UPI',
                      labelHi: 'यूपीआई QR',
                      icon: Smartphone,
                      note: 'Instant exact bank transfer',
                    },
                    {
                      id: 'card' as const,
                      labelEn: 'Card',
                      labelHi: 'डेबिट/क्रेडिट कार्ड',
                      icon: CreditCard,
                      note: 'Tap & PIN exact payment',
                    },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(m.id);
                          setErrorMsg(null);
                        }}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-pink-400 bg-pink-500/20 text-white'
                            : 'border-white/15 bg-slate-900/70 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold text-xs">
                          <Icon className="w-4 h-4 text-pink-300 shrink-0" />
                          <span>{m.labelEn}</span>
                        </div>
                        <div className="text-[10px] text-white/80 mt-0.5">{m.labelHi}</div>
                        <div className="text-[9px] text-white/55 mt-0.5 leading-tight">{m.note}</div>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'cash' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-white/75">
                      <span>
                        Give exact {formatRupees(bill.total)} OR give a bigger note (like ₹500) to practice receiving change!
                      </span>
                      {bill.total > 0 && (
                        <button
                          type="button"
                          onClick={quickFillExactCash}
                          className="shrink-0 px-2 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-sky-200 font-bold"
                        >
                          Exact Helper
                        </button>
                      )}
                    </div>

                    <MallCurrencyTray
                      tray={cashTray}
                      onChange={setCashTray}
                      targetAmount={bill.total}
                      targetLabelEn="Cash Counter Tray"
                      targetLabelHi="नकद पैसे यहाँ रखें"
                    />

                    {previewChange > 0 && bill.total > 0 && (
                      <div className="rounded-xl border border-sky-400/40 bg-sky-950/40 px-3 py-2 text-xs text-sky-200">
                        You are handing <strong>{formatRupees(cashTendered)}</strong> for a{' '}
                        <strong>{formatRupees(bill.total)}</strong> bill → Cashier will return{' '}
                        <strong className="text-emerald-300">{formatRupees(previewChange)}</strong> change (
                        {previewChangeBreakdown}).
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-sky-400/35 bg-slate-900/80 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-black text-sky-300">
                          {paymentMethod === 'upi'
                            ? 'Sakura Mall UPI Scan & Pay · यूपीआई पेमेंट'
                            : 'Sakura POS Card Terminal · कार्ड मशीन'}
                        </div>
                        <p className="text-xs text-white/70 mt-0.5">
                          {paymentMethod === 'upi'
                            ? 'UPI deducts the exact whole-rupee amount directly from your practice bank account—no change needed!'
                            : 'Debit/Credit Cards pay exact whole rupees via PIN without carrying cash notes.'}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-[10px] text-white/55">EXACT AMOUNT</div>
                        <div className="text-xl font-black text-emerald-300">
                          {formatRupees(bill.total)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="password"
                        maxLength={6}
                        value={upiPin}
                        onChange={(e) => setUpiPin(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="Enter 4-digit Practice PIN (e.g. 1234)"
                        className="flex-1 rounded-xl bg-slate-950 border border-white/25 px-3 py-2 text-sm font-mono tracking-widest text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setUpiPin('1234')}
                        className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
                      >
                        Demo PIN
                      </button>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-xs text-rose-200 font-semibold">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy || lines.length === 0}
                  onClick={() => void handlePayNow()}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg"
                >
                  <Receipt className="w-4 h-4" />
                  <span>
                    {busy
                      ? 'Verifying on Server...'
                      : `PAY ${formatRupees(bill.total)} VIA ${paymentMethod.toUpperCase()} · भुगतान करें`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
