import React, { useState } from 'react';
import { Ban, RotateCcw, Sparkles } from 'lucide-react';
import {
  countDenomPieces,
  createEmptyDenomTray,
  formatDenomBreakdown,
  formatRupees,
  PRACTICE_CURRENCY_TOKENS,
  sumDenomTray,
  type DenomToken,
  type DenomTrayMap,
} from '../types/mall';

interface MallCurrencyTrayProps {
  tray: DenomTrayMap;
  onChange: (next: DenomTrayMap) => void;
  targetAmount?: number;
  targetLabelEn?: string;
  targetLabelHi?: string;
  blockedTokenIds?: string[];
  compact?: boolean;
  readOnly?: boolean;
}

/**
 * Stylized original "Practice Money / Sakura Mall" Indian Rupee Notes & Coins Tray.
 * Supports BOTH Drag-and-Drop (drag note/coin onto counter tray) AND single-click/tap
 * for effortless PC & Mobile practice.
 */
export function MallCurrencyTray({
  tray,
  onChange,
  targetAmount,
  targetLabelEn = 'Payment Tray',
  targetLabelHi = 'रुपये यहाँ रखें (Drag / Tap)',
  blockedTokenIds = [],
  compact = false,
  readOnly = false,
}: MallCurrencyTrayProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const blockedSet = new Set(blockedTokenIds);

  const notes = PRACTICE_CURRENCY_TOKENS.filter((t) => t.kind === 'note');
  const coins = PRACTICE_CURRENCY_TOKENS.filter((t) => t.kind === 'coin');
  const total = sumDenomTray(tray);
  const totalPieces = countDenomPieces(tray);

  const addToken = (tokenId: string, delta = 1) => {
    if (readOnly || blockedSet.has(tokenId)) return;
    const cur = Math.max(0, Math.floor(tray[tokenId] || 0));
    const next = Math.max(0, Math.min(40, cur + delta));
    onChange({ ...tray, [tokenId]: next });
  };

  const clearAll = () => {
    if (readOnly) return;
    onChange(createEmptyDenomTray());
  };

  const handleDragStart = (e: React.DragEvent, token: DenomToken) => {
    if (readOnly || blockedSet.has(token.id)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', token.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (readOnly) return;
    const tokenId = e.dataTransfer.getData('text/plain');
    if (tokenId && !blockedSet.has(tokenId)) {
      addToken(tokenId, 1);
    }
  };

  const diff = typeof targetAmount === 'number' ? total - targetAmount : null;

  return (
    <div className="space-y-3 select-none">
      {/* Drop Zone / Live Counter Tray */}
      <div
        onDragOver={(e) => {
          if (readOnly) return;
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-3 transition-colors ${
          isDragOver
            ? 'border-amber-400 bg-amber-500/15'
            : diff === 0 && typeof targetAmount === 'number'
              ? 'border-emerald-400/80 bg-emerald-950/40'
              : 'border-white/25 bg-slate-900/70'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{targetLabelEn}</span>
              <span className="text-white/60 font-normal">· {targetLabelHi}</span>
            </div>
            <div className="text-[11px] font-mono text-amber-200/90 mt-0.5">
              {formatDenomBreakdown(tray)} ({totalPieces} pcs)
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-lg font-black font-mono text-emerald-300 leading-none">
                {formatRupees(total)}
              </div>
              {typeof targetAmount === 'number' && (
                <div
                  className={`text-[10px] font-bold mt-0.5 ${
                    diff === 0
                      ? 'text-emerald-300'
                      : diff! > 0
                        ? 'text-sky-300'
                        : 'text-amber-300'
                  }`}
                >
                  {diff === 0
                    ? 'Exact Match · बिलकुल सही!'
                    : diff! > 0
                      ? `+₹${diff} extra (Change: ₹${diff})`
                      : `Need ₹${Math.abs(diff!)} more · ₹${Math.abs(diff!)} कम हैं`}
                </div>
              )}
            </div>

            {!readOnly && total > 0 && (
              <button
                type="button"
                onClick={clearAll}
                title="Clear Tray"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/30 border border-white/15 text-white/80 hover:text-white transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Visual Active Placed Notes & Coins Chips (click any chip to remove 1) */}
        {totalPieces === 0 ? (
          <div className="text-center py-2.5 text-[11px] text-white/50">
            Drag &amp; drop notes/coins here, or tap any note/coin below · नीचे से नोट/सिक्के ड्रैग या टैप करें
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {PRACTICE_CURRENCY_TOKENS.map((t) => {
              const count = tray[t.id] || 0;
              if (count <= 0) return null;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={readOnly}
                  onClick={() => addToken(t.id, -1)}
                  title={readOnly ? t.labelEn : 'Click to remove 1'}
                  style={{
                    backgroundColor: t.primaryColor,
                    borderColor: t.secondaryColor,
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-white text-xs font-black shadow-sm transition hover:brightness-110 ${
                    t.kind === 'coin' ? 'rounded-full' : 'rounded-lg'
                  }`}
                >
                  <span>₹{t.value}</span>
                  <span className="text-[10px] bg-black/30 px-1.5 py-0.2 rounded">×{count}</span>
                  {!readOnly && <span className="text-[10px] opacity-80">−</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Stylized Practice Notes Bank */}
      {!readOnly && (
        <div className="space-y-2.5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
              Practice Notes · प्रैक्टिस नोट (Drag or Tap to Add)
            </div>
            <div className={`grid gap-2 ${compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
              {notes.map((note) => {
                const isBlocked = blockedSet.has(note.id);
                const placed = tray[note.id] || 0;
                return (
                  <button
                    key={note.id}
                    type="button"
                    draggable={!isBlocked}
                    disabled={isBlocked}
                    onDragStart={(e) => handleDragStart(e, note)}
                    onClick={() => addToken(note.id, 1)}
                    style={{
                      background: isBlocked
                        ? '#1e293b'
                        : `linear-gradient(135deg, ${note.primaryColor} 0%, ${note.secondaryColor} 100%)`,
                    }}
                    className={`relative overflow-hidden rounded-xl border p-2 text-left transition active:scale-95 ${
                      isBlocked
                        ? 'border-rose-500/40 opacity-50 cursor-not-allowed'
                        : 'border-white/35 hover:brightness-110 shadow-md cursor-grab active:cursor-grabbing'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <div className="text-base sm:text-lg font-black font-mono text-white leading-none drop-shadow">
                          ₹{note.value}
                        </div>
                        <div className="text-[8px] font-bold uppercase tracking-wider text-white/90 mt-1">
                          PRACTICE MONEY
                        </div>
                        <div className="text-[8px] text-white/75 leading-tight">
                          Sakura Mall · {note.motif}
                        </div>
                      </div>
                      {isBlocked ? (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-rose-300 bg-rose-950/90 px-1.5 py-0.5 rounded">
                          <Ban className="w-2.5 h-2.5" /> Out
                        </span>
                      ) : placed > 0 ? (
                        <span className="text-[10px] font-black bg-black/45 text-amber-200 px-1.5 py-0.5 rounded-md">
                          ×{placed}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stylized Practice Coins Bank */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
              Practice Coins · प्रैक्टिस सिक्के (₹1, ₹2, ₹5, ₹10)
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {coins.map((coin) => {
                const isBlocked = blockedSet.has(coin.id);
                const placed = tray[coin.id] || 0;
                return (
                  <button
                    key={coin.id}
                    type="button"
                    draggable={!isBlocked}
                    disabled={isBlocked}
                    onDragStart={(e) => handleDragStart(e, coin)}
                    onClick={() => addToken(coin.id, 1)}
                    style={{
                      background: isBlocked
                        ? '#1e293b'
                        : `radial-gradient(circle at 30% 30%, ${coin.accentColor} 0%, ${coin.primaryColor} 65%, ${coin.secondaryColor} 100%)`,
                    }}
                    className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex flex-col items-center justify-center shadow-md transition active:scale-95 ${
                      isBlocked
                        ? 'border-rose-500/40 opacity-45 cursor-not-allowed text-slate-400'
                        : 'border-white/60 text-slate-950 hover:scale-105 cursor-grab active:cursor-grabbing'
                    }`}
                  >
                    <span className="text-sm sm:text-base font-black font-mono leading-none">
                      ₹{coin.value}
                    </span>
                    <span className="text-[7px] font-extrabold uppercase tracking-tight opacity-80 mt-0.5">
                      PRACTICE
                    </span>
                    {placed > 0 && !isBlocked && (
                      <span className="absolute -top-1 -right-1 text-[10px] font-black bg-slate-950 text-amber-300 border border-amber-400/70 px-1.5 rounded-full">
                        {placed}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
