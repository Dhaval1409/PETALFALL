import {
  Bike,
  Camera,
  Lock,
  LogIn,
  ShieldCheck,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { GameButton } from './GameButton';

interface GuestSignInPromptModalProps {
  open: boolean;
  featureLabel: string | null;
  guestName: string;
  authBusy: boolean;
  authError: string | null;
  onSignInWithGoogle: () => void;
  onClose: () => void;
}

export function GuestSignInPromptModal({
  open,
  featureLabel,
  guestName,
  authBusy,
  authError,
  onSignInWithGoogle,
  onClose,
}: GuestSignInPromptModalProps) {
  if (!open) return null;

  const title = featureLabel ? `Sign in to use ${featureLabel}` : 'Sign in to unlock full access';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/78 select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="relative w-[min(430px,94vw)] rounded-3xl bg-[#0c1220] border border-white/25 p-5 sm:p-6 text-center shadow-[0_28px_80px_rgba(0,0,0,0.88)] space-y-4"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in prompt"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/[0.07] hover:bg-white/[0.15] border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/45 text-amber-200 text-[11px] font-mono font-bold tracking-wider uppercase">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Guest Mode · {guestName}</span>
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-xl sm:text-2xl font-black tracking-wide text-white">
            {title}
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
            You&apos;re exploring Sakura City as a Guest (walking, benches, metro &amp; live chat —
            your temporary ID vanishes on logout). Sign in free with Google to unlock:
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-left text-[11px] text-slate-200">
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-300 shrink-0" />
            <span>Add Friends &amp; Private DMs</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <Bike className="w-4 h-4 text-teal-300 shrink-0" />
            <span>Ride Sakura Cycles</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <Swords className="w-4 h-4 text-rose-300 shrink-0" />
            <span>Hospital PVP &amp; /DEAD TDM</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <Camera className="w-4 h-4 text-pink-300 shrink-0" />
            <span>Photo Spots &amp; Saved Profile</span>
          </div>
        </div>

        {authError && (
          <div className="px-3.5 py-2 rounded-xl bg-rose-950/90 border border-rose-400/45 text-rose-200 text-xs text-left">
            {authError}
          </div>
        )}

        <div className="space-y-2 pt-1">
          <GameButton
            variant="active"
            disabled={authBusy}
            onClick={onSignInWithGoogle}
            className="w-full h-11 px-5 rounded-full font-display text-sm font-black tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_10px_28px_rgba(255,255,255,0.2)]"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
              />
            </svg>
            <span>{authBusy ? 'Signing in...' : 'Continue with Google'}</span>
            <LogIn className="w-4 h-4 shrink-0" />
          </GameButton>

          <button
            type="button"
            onClick={onClose}
            className="w-full h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer transition"
          >
            Keep Exploring as Guest
          </button>
        </div>

        <div className="flex items-center justify-center gap-3 text-[10.5px] text-slate-400 pt-1">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Free &amp; instant Google login</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span>15-player live rooms</span>
          </span>
        </div>
      </div>
    </div>
  );
}
