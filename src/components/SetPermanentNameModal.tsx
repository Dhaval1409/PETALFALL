import { useState } from 'react';
import { AlertTriangle, Check, History, Lock, UserCheck } from 'lucide-react';
import { GameButton } from './GameButton';

interface SetPermanentNameModalProps {
  suggestedName: string;
  email: string;
  onConfirmName: (name: string) => Promise<boolean>;
  onRestoreLegacyAccount?: () => Promise<{ ok: boolean; message: string }>;
}

const VALID_NAME_RE = /^[a-zA-Z0-9 _\-!]+$/;

export function SetPermanentNameModal({
  suggestedName,
  email,
  onConfirmName,
  onRestoreLegacyAccount,
}: SetPermanentNameModalProps) {
  const initialClean = suggestedName
    .replace(/[^a-zA-Z0-9 _\-!]/g, '')
    .trim()
    .slice(0, 20);
  const [nameInput, setNameInput] = useState(initialClean);
  const [submitting, setSubmitting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restoreNote, setRestoreNote] = useState<string | null>(null);

  const trimmed = nameInput.trim();
  const isLengthValid = trimmed.length >= 3 && trimmed.length <= 20;
  const isPatternValid = trimmed.length > 0 && VALID_NAME_RE.test(trimmed);
  const canSubmit = isLengthValid && isPatternValid && !submitting && !restoring;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isLengthValid) {
      setError('Player name must be between 3 and 20 characters.');
      return;
    }
    if (!isPatternValid) {
      setError('Use letters, numbers, spaces, _, -, or ! only.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onConfirmName(trimmed);
      if (!ok) {
        setError('Could not save your player name. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreOld = async () => {
    if (!onRestoreLegacyAccount || restoring || submitting) return;
    setError(null);
    setRestoreNote(null);
    setRestoring(true);
    try {
      const res = await onRestoreLegacyAccount();
      if (!res.ok) {
        setError(res.message);
      } else {
        setRestoreNote(res.message);
      }
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/78 backdrop-blur-md select-none">
      <form
        onSubmit={handleSubmit}
        className="w-[min(430px,94vw)] rounded-3xl bg-[#0c111e]/96 border border-amber-400/40 p-6 sm:p-7 shadow-[0_28px_80px_rgba(0,0,0,0.85)] space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-mono font-bold uppercase tracking-wider">
            <UserCheck className="w-3.5 h-3.5" />
            <span>First-Time Setup</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400 truncate max-w-[180px]">
            {email}
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-xl sm:text-2xl font-black tracking-wide uppercase text-white">
            Set Your In-Game Name
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            This name is displayed above your character in Sakura Village, Hospital PVP, World
            Chat, and your Battle Profile.
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-300">
            Player Name (3–20 Characters)
          </label>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value.slice(0, 20));
              setError(null);
            }}
            placeholder="e.g. Player456"
            maxLength={20}
            autoFocus
            className="w-full h-12 px-4 rounded-xl bg-black/60 border border-white/25 focus:border-amber-400 outline-none text-base font-display font-bold tracking-wide text-white placeholder:text-slate-500"
          />
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Letters, numbers, space, _, -, !</span>
            <span className={isLengthValid ? 'text-emerald-300' : 'text-amber-300'}>
              {trimmed.length}/20
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-snug">
            <strong>Permanent Lock:</strong> Once confirmed, your player name is permanently locked
            and <strong>cannot be changed</strong> later.
          </p>
        </div>

        {error && (
          <div className="px-3.5 py-2 rounded-xl bg-rose-950/85 border border-rose-400/45 text-rose-200 text-xs">
            {error}
          </div>
        )}

        {restoreNote && (
          <div className="px-3.5 py-2 rounded-xl bg-emerald-950/85 border border-emerald-400/45 text-emerald-200 text-xs">
            {restoreNote}
          </div>
        )}

        <GameButton
          variant="active"
          type="submit"
          disabled={!canSubmit}
          className="w-full h-12 px-5 rounded-full font-display text-sm font-black tracking-wider uppercase flex items-center justify-center gap-2"
        >
          {submitting ? (
            <span>Locking Player Name...</span>
          ) : (
            <>
              <Lock className="w-4 h-4 shrink-0" />
              <span>Confirm Permanent Name</span>
              <Check className="w-4 h-4 shrink-0" />
            </>
          )}
        </GameButton>

        {onRestoreLegacyAccount && (
          <div className="pt-3 border-t border-white/10 space-y-2 text-center">
            <p className="text-[11px] text-slate-400">
              Played before the server update? Recover your old Gold, Diamonds, Outfits, Level &amp;
              Name:
            </p>
            <button
              type="button"
              onClick={() => void handleRestoreOld()}
              disabled={restoring || submitting}
              className="w-full h-10 px-4 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-200 text-xs font-display font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>{restoring ? 'Restoring Old Account...' : 'Restore Old Account Data'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
