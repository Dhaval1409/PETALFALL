import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Banknote,
  Barcode,
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  countDenomPieces,
  createEmptyDenomTray,
  formatRupees,
  PRACTICE_CURRENCY_TOKENS,
  sumDenomTray,
  type CashierDifficulty,
  type CashierServeResult,
  type CashierShiftState,
  type DenomTrayMap,
  type MallPlayerProfileState,
} from '../types/mall';
import {
  CashierCounterScene,
  type CashierCameraPreset,
} from '../three/cashierCounterScene';
import { playCustomerError, playCustomerHappy } from '../three/cashierAudio';

interface MallCashierModalProps {
  open: boolean;
  onClose: () => void;
  profile: MallPlayerProfileState | null;
  activeShift: CashierShiftState | null;
  busy: boolean;
  onStartShift: (difficulty: CashierDifficulty) => Promise<CashierShiftState | null>;
  onServeOrder: (payload: {
    orderId: string;
    changeTray?: DenomTrayMap;
    upiConfirmed?: boolean;
    upiVerifiedAmount?: number;
  }) => Promise<(CashierServeResult & { error?: string }) | null>;
}

export function MallCashierModal({
  open,
  onClose,
  profile,
  activeShift,
  busy,
  onStartShift,
  onServeOrder,
}: MallCashierModalProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CashierCounterScene | null>(null);

  const [selectedDifficulty, setSelectedDifficulty] = useState<CashierDifficulty>('easy');
  const [scannedIds, setScannedIds] = useState<Record<string, boolean>>({});
  const [cashCollected, setCashCollected] = useState(false);
  const [changeTray, setChangeTray] = useState<DenomTrayMap>(createEmptyDenomTray);
  const [upiInputAmount, setUpiInputAmount] = useState<string>('');
  const [lastResult, setLastResult] = useState<CashierServeResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CashierCameraPreset>('counter');
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [patiencePct, setPatiencePct] = useState(100);
  const [speedStreak, setSpeedStreak] = useState(0);

  const currentOrder = activeShift?.currentOrder ?? null;
  const isPlayingShift = Boolean(activeShift && !activeShift.completed && currentOrder);

  const handlersRef = useRef({
    onScanItem: (_itemId: string) => {},
    onCollectCash: () => {},
    onPickDenom: (_tokenId: string) => {},
    onReturnDenom: (_tokenId: string) => {},
    onToggleDrawer: () => {},
  });

  handlersRef.current = {
    onScanItem: (itemId: string) => {
      setErrorMsg(null);
      setScannedIds((prev) => (prev[itemId] ? prev : { ...prev, [itemId]: true }));
    },
    onCollectCash: () => {
      setErrorMsg(null);
      setCashCollected(true);
    },
    onPickDenom: (tokenId: string) => {
      setErrorMsg(null);
      setChangeTray((prev) => ({
        ...prev,
        [tokenId]: Math.min(30, (prev[tokenId] || 0) + 1),
      }));
    },
    onReturnDenom: (tokenId: string) => {
      setChangeTray((prev) => ({
        ...prev,
        [tokenId]: Math.max(0, (prev[tokenId] || 0) - 1),
      }));
    },
    onToggleDrawer: () => {
      const next = !(sceneRef.current?.isDrawerOpen() ?? false);
      sceneRef.current?.setDrawerOpen(next, true);
      if (next) {
        setCameraPreset('drawer');
        sceneRef.current?.setCameraPreset('drawer');
      } else {
        setCameraPreset('counter');
        sceneRef.current?.setCameraPreset('counter');
      }
    },
  };

  useEffect(() => {
    if (!open) return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const scene = new CashierCounterScene(mount, {
      onScanItem: (id) => handlersRef.current.onScanItem(id),
      onCollectCash: () => handlersRef.current.onCollectCash(),
      onPickDenom: (id) => handlersRef.current.onPickDenom(id),
      onReturnDenom: (id) => handlersRef.current.onReturnDenom(id),
      onToggleDrawer: () => handlersRef.current.onToggleDrawer(),
      onHoverHint: (hint) => setHoverHint(hint),
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
      setHoverHint(null);
    };
  }, [open]);

  const prevCashCollectedRef = useRef(false);

  useEffect(() => {
    prevCashCollectedRef.current = false;
    setScannedIds({});
    setCashCollected(false);
    setChangeTray(createEmptyDenomTray());
    setUpiInputAmount('');
    setErrorMsg(null);
    setPatiencePct(100);
    setCameraPreset('counter');
    sceneRef.current?.setCameraPreset('counter');
  }, [currentOrder?.orderId]);

  useEffect(() => {
    if (!open || !isPlayingShift || !currentOrder?.orderId) return;
    const startMs = Date.now();
    const id = window.setInterval(() => {
      const elapsedSec = (Date.now() - startMs) / 1000;
      const pct = Math.max(12, Math.round(100 - (elapsedSec / 50) * 88));
      setPatiencePct(pct);
    }, 500);
    return () => window.clearInterval(id);
  }, [open, isPlayingShift, currentOrder?.orderId]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.setOrder(isPlayingShift ? currentOrder : null, scannedIds, changeTray, cashCollected);
    if (cashCollected && !prevCashCollectedRef.current) {
      prevCashCollectedRef.current = true;
      setCameraPreset('drawer');
    } else if (!cashCollected) {
      prevCashCollectedRef.current = false;
    }
  }, [isPlayingShift, currentOrder, scannedIds, changeTray, cashCollected]);

  if (!open) return null;

  const totalItems = currentOrder?.items.length ?? 0;
  const scannedCount = currentOrder
    ? currentOrder.items.filter((it) => Boolean(scannedIds[it.itemId])).length
    : 0;
  const allScanned = currentOrder != null && totalItems > 0 && scannedCount === totalItems;
  const changeTotal = sumDenomTray(changeTray);
  const changePieces = countDenomPieces(changeTray);

  const handleSelectCamera = (preset: CashierCameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
    if (preset === 'drawer' && allScanned && currentOrder?.paymentMethod === 'cash' && cashCollected) {
      sceneRef.current?.setDrawerOpen(true, true);
    }
  };

  const handleScanAll = () => {
    if (!currentOrder) return;
    const next: Record<string, boolean> = {};
    for (const it of currentOrder.items) next[it.itemId] = true;
    setScannedIds(next);
  };

  const handleSubmitCustomer = async () => {
    if (!currentOrder) return;
    if (!allScanned) {
      setErrorMsg('Scan all items first · पहले सभी सामान स्कैन करें');
      return;
    }
    setErrorMsg(null);

    const res =
      currentOrder.paymentMethod === 'upi'
        ? await onServeOrder({
            orderId: currentOrder.orderId,
            upiConfirmed: true,
            upiVerifiedAmount: Math.round(Number(upiInputAmount) || 0),
          })
        : await onServeOrder({
            orderId: currentOrder.orderId,
            changeTray,
          });

    if (!res || !res.ok) {
      setErrorMsg(res?.error || 'Could not verify order. Please try again.');
      playCustomerError();
      return;
    }

    if (res.correct) {
      playCustomerHappy();
      sceneRef.current?.triggerCustomerOutcome(true);
      setSpeedStreak((s) => s + 1);
    } else {
      playCustomerError();
      sceneRef.current?.triggerCustomerOutcome(false);
      setSpeedStreak(0);
    }
    setLastResult(res);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-white select-none overflow-hidden">
      {/* Full-Screen First-Person 3D Checkout Counter Canvas */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full touch-none" />

      {/* Minimal Top Edge Bar (Ultra-slim so 3D counter & open drawer stay 100% open!) */}
      <div
        className="pointer-events-auto fixed top-1.5 left-2 right-2 z-20 flex items-center justify-between gap-2"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Leave Counter"
            className="h-8 px-2.5 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-white/20 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>

          {isPlayingShift && currentOrder && activeShift ? (
            <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-slate-950/90 border border-white/15 text-[11px] text-slate-200 tabular-nums whitespace-nowrap">
              <span className="font-bold text-teal-300">
                {currentOrder.customerIndex + 1}/{currentOrder.totalCustomers}
              </span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span className="font-bold text-amber-300">
                {formatRupees(activeShift.earnedRupees - activeShift.penaltiesRupees)}
              </span>
              {speedStreak >= 2 && (
                <>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span className="inline-flex items-center gap-0.5 font-mono font-bold text-amber-300">
                    <Flame className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {speedStreak}×
                  </span>
                </>
              )}
              <span className="hidden md:inline text-white/30">·</span>
              <span className="hidden md:inline text-slate-300">
                Accuracy <strong className="text-emerald-300">{activeShift.accuracyHits}/{activeShift.servedCount}</strong>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-slate-950/90 border border-white/15 text-xs text-slate-200 tabular-nums whitespace-nowrap">
              <span className="font-semibold text-white">Sakura Cashier</span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span className="text-emerald-300 font-semibold">
                {formatRupees(profile?.practiceRupees ?? 0)}
              </span>
            </div>
          )}
        </div>

        {/* Compact Camera View Switch */}
        {isPlayingShift && (
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-950/90 border border-white/15 shrink-0">
            {(
              [
                { id: 'counter', label: 'Counter' },
                { id: 'scanner', label: 'Belt' },
                { id: 'drawer', label: 'Drawer' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => handleSelectCamera(cam.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  cameraPreset === cam.id
                    ? 'bg-teal-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Subtle 3D Hover Hint (Desktop pointer) */}
      {isPlayingShift && hoverHint && (
        <div className="pointer-events-none hidden sm:block fixed top-11 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-md bg-slate-950/90 border border-amber-400/40 text-amber-200 text-[11px] font-semibold whitespace-nowrap">
          {hoverHint}
        </div>
      )}

      {/* Brief Result Toast (Top-Right) */}
      {lastResult && isPlayingShift && (
        <div className="pointer-events-auto fixed top-11 right-2 z-20 max-w-[250px] sm:max-w-xs rounded-xl border bg-slate-950/95 px-2.5 py-2 text-[11px] shadow-xl border-white/15">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5">
              {lastResult.correct ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className={lastResult.correct ? 'font-bold text-emerald-200' : 'font-bold text-rose-200'}>
                  {lastResult.feedbackEn}
                </div>
                <div className="font-mono tabular-nums font-bold mt-0.5 text-amber-300">
                  {lastResult.correct
                    ? `+${formatRupees(lastResult.salaryEarned + lastResult.bonusEarned)}`
                    : `−${formatRupees(lastResult.penaltyDeducted)}`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastResult(null)}
              className="text-slate-400 hover:text-white text-xs px-1"
              aria-label="Dismiss feedback"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Customer Speech Card — Auto-hidden in Drawer view so till & change mat stay 100% open! */}
      {isPlayingShift && currentOrder && cameraPreset !== 'drawer' && (
        <div className="pointer-events-none fixed top-11 left-2 z-20 max-w-[215px] sm:max-w-[250px] space-y-1">
          <div className="rounded-xl bg-slate-950/90 border border-white/15 px-2.5 py-1.5 text-[11px] shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-white truncate">{currentOrder.customerName}</span>
              <span className="font-mono text-[10px] text-teal-300 shrink-0">
                {currentOrder.paymentMethod === 'upi' ? 'UPI' : 'Cash'}
              </span>
            </div>
            <div className="text-amber-200 leading-tight mt-0.5">{currentOrder.dialogueHi}</div>
            <div className="mt-1 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  patiencePct > 55
                    ? 'bg-emerald-400'
                    : patiencePct > 28
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${patiencePct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Compact Chhutta Alert (only when a slot is empty) */}
      {isPlayingShift && currentOrder?.blockedNoticeEn && (
        <div className="pointer-events-none fixed top-11 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-lg bg-rose-950/95 border border-rose-400/50 text-[11px] font-semibold text-rose-100 whitespace-nowrap">
          {currentOrder.blockedNoticeHi}
        </div>
      )}

      {/* Inline Error Alert (only if error happens) */}
      {isPlayingShift && errorMsg && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-lg bg-rose-950/95 border border-rose-400/50 text-xs text-rose-200 font-semibold flex items-center gap-1.5 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* START SHIFT / SHIFT COMPLETE OVERLAY */}
      {!isPlayingShift && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60">
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/95 p-5 sm:p-6 space-y-5 shadow-2xl">
            {activeShift?.completed && (
              <div className="rounded-xl border border-amber-400/40 bg-slate-900 p-4 text-center space-y-3">
                <Award className="w-9 h-9 text-amber-300 mx-auto" />
                <div>
                  <h3 className="text-lg font-bold text-amber-200">
                    Shift Complete · शिफ्ट पूरी हुई
                  </h3>
                  <div className="text-xs text-slate-300 mt-1 tabular-nums">
                    Accuracy {activeShift.accuracyHits}/{activeShift.totalCustomers} · Mood {activeShift.satisfactionAvg}% · Earned +{formatRupees(activeShift.earnedRupees)} · Penalties −{formatRupees(activeShift.penaltiesRupees)}
                  </div>
                </div>
                {lastResult?.walletRewards && (
                  <div className="text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>
                      Sakura Wallet Bonus: +{lastResult.walletRewards.gold} Gold · +{lastResult.walletRewards.eventTokens} Tokens · +{lastResult.walletRewards.shards} Shards
                    </span>
                  </div>
                )}
              </div>
            )}

            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Step Behind the Checkout Counter · कैशियर काउंटर
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                Drag or tap items across the red laser scanner, take the customer&apos;s cash to open the register, and tap exact notes &amp; coins straight inside the 3D drawer box.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: 'easy' as const,
                  titleEn: 'Easy Shift',
                  titleHi: 'आसान (गोल रकम)',
                  desc: 'Round ₹ prices, 1–2 items, simple notes (₹50 / ₹100 / ₹200).',
                  pay: '₹60+ / customer',
                },
                {
                  id: 'medium' as const,
                  titleEn: 'Medium Shift',
                  titleHi: 'मध्यम (चेंज + कूपन)',
                  desc: 'Exact change like ₹500 − ₹347 = ₹153, coupons & UPI checks.',
                  pay: '₹90+ / customer',
                },
                {
                  id: 'hard' as const,
                  titleEn: 'Hard Shift',
                  titleHi: 'कठिन (GST + छुट्टा अलर्ट)',
                  desc: 'GST rounding, coupons, UPI + empty drawer slots ("Chhutta nahi hai").',
                  pay: '₹120+ / customer',
                },
              ].map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedDifficulty(tier.id)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    selectedDifficulty === tier.id
                      ? 'border-teal-400 bg-teal-950/60'
                      : 'border-white/15 bg-slate-900 hover:bg-slate-800/80'
                  }`}
                >
                  <div className="font-bold text-sm text-white">{tier.titleEn}</div>
                  <div className="text-xs text-teal-300 mt-0.5">{tier.titleHi}</div>
                  <p className="text-xs text-slate-300 mt-2 leading-snug">{tier.desc}</p>
                  <div className="mt-2.5 text-xs font-mono font-semibold text-amber-300 tabular-nums">
                    {tier.pay}
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setLastResult(null);
                setSpeedStreak(0);
                await onStartShift(selectedDifficulty);
              }}
              className="w-full py-3 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Shift · शिफ्ट शुरू करें</span>
            </button>
          </div>
        </div>
      )}

      {/* ULTRA-MINIMAL CORNER CONTROLS — BOTTOM-CENTER STAYS 100% OPEN FOR ₹10/₹5/₹2/₹1 COINS! */}
      {isPlayingShift && currentOrder && (
        <>
          {/* Bottom-Left: Picked Change Chips ONLY when changePieces > 0 (sits cleanly under green change mat) */}
          {allScanned && currentOrder.paymentMethod === 'cash' && cashCollected && changePieces > 0 && (
            <div
              className="pointer-events-auto fixed bottom-2 left-2 z-20 flex flex-wrap items-center gap-1 max-w-[42vw]"
              style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
            >
              <button
                type="button"
                onClick={() => setChangeTray(createEmptyDenomTray())}
                title="Put all change back"
                className="h-7 w-7 rounded-lg bg-slate-950/90 hover:bg-rose-900/80 border border-white/20 text-slate-200 flex items-center justify-center shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              {PRACTICE_CURRENCY_TOKENS.map((t) => {
                const count = changeTray[t.id] || 0;
                if (count <= 0) return null;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handlersRef.current.onReturnDenom(t.id)}
                    title="Tap to return 1 to drawer"
                    style={{
                      backgroundColor: t.primaryColor,
                      borderColor: t.secondaryColor,
                    }}
                    className={`h-7 inline-flex items-center gap-1 px-2 border text-white text-[11px] font-mono font-bold shadow ${
                      t.kind === 'coin' ? 'rounded-full' : 'rounded-md'
                    }`}
                  >
                    <span>₹{t.value}</span>
                    <span className="opacity-90">×{count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Bottom-Right: Single Compact Action Pill (Never blocks center coin cups!) */}
          <div
            className="pointer-events-auto fixed bottom-2 right-2 z-20"
            style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {!allScanned ? (
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-white/20 shadow-xl">
                <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap">
                  <Barcode className="w-3.5 h-3.5 text-rose-400" />
                  <span>Scan {scannedCount}/{totalItems}</span>
                </span>
                <button
                  type="button"
                  onClick={handleScanAll}
                  className="h-7 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold whitespace-nowrap"
                >
                  Scan All
                </button>
              </div>
            ) : currentOrder.paymentMethod === 'upi' ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/95 border border-white/20 shadow-xl tabular-nums">
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-[11px] font-mono font-bold text-amber-300 whitespace-nowrap">
                  {formatRupees(currentOrder.billTotal)}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={upiInputAmount}
                  onChange={(e) => setUpiInputAmount(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="₹"
                  className="h-8 w-20 sm:w-24 rounded-lg bg-slate-900 border border-sky-400/50 px-2 text-xs font-mono font-bold text-white tabular-nums"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSubmitCustomer()}
                  className="h-8 px-3 rounded-lg bg-teal-400 hover:bg-teal-300 disabled:opacity-45 text-slate-950 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{busy ? '...' : 'Confirm'}</span>
                </button>
              </div>
            ) : !cashCollected ? (
              <button
                type="button"
                onClick={() => handlersRef.current.onCollectCash()}
                className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-xl whitespace-nowrap"
              >
                <Banknote className="w-4 h-4" />
                <span>Take {formatRupees(currentOrder.tenderedAmount)} Cash</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/95 border border-white/20 shadow-xl tabular-nums">
                <div className="text-[11px] font-mono leading-tight text-right whitespace-nowrap">
                  <span className="text-sky-300 font-bold">{formatRupees(currentOrder.tenderedAmount)}</span>
                  <span className="text-white/40 mx-1">−</span>
                  <span className="text-amber-300 font-bold">{formatRupees(currentOrder.billTotal)}</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSubmitCustomer()}
                  className="h-8 px-3.5 rounded-lg bg-teal-400 hover:bg-teal-300 disabled:opacity-45 text-slate-950 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{busy ? '...' : `Give ${formatRupees(changeTotal)}`}</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
