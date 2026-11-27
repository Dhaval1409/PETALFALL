import { LogIn, ShieldCheck, Users } from 'lucide-react';
import { GameButton } from './GameButton';

interface AuthGateModalProps {
  authBusy: boolean;
  authError: string | null;
  onSignInWithGoogle: () => void;
}

export function AuthGateModal({
  authBusy,
  authError,
  onSignInWithGoogle,
}: AuthGateModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md select-none">
      <div className="w-[min(420px,94vw)] rounded-3xl bg-[#0c111e]/95 border border-white/25 p-6 sm:p-7 text-center shadow-[0_28px_80px_rgba(0,0,0,0.85)] space-y-5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-mono font-bold tracking-wider uppercase">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Public Beta · Verified Gmail Login</span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-[0.08em] uppercase text-white">
            PETALFALL
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Free 3D multiplayer browser arena in Sakura Village &amp; Hospital PVP. Sign in with
            Google to claim your permanent name and drop into live 15-player rooms.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-left text-[11px] text-slate-300">
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Up to 15 real players per area</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-300 shrink-0" />
            <span>One permanent name per Gmail</span>
          </div>
        </div>

        {authError && (
          <div className="px-3.5 py-2 rounded-xl bg-rose-950/85 border border-rose-400/45 text-rose-200 text-xs text-left">
            {authError}
          </div>
        )}

        <GameButton
          variant="active"
          disabled={authBusy}
          onClick={onSignInWithGoogle}
          className="w-full h-12 px-5 rounded-full font-display text-sm font-black tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_10px_30px_rgba(255,255,255,0.22)]"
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
          <span>{authBusy ? 'Signing in with Google...' : 'Continue with Google'}</span>
          <LogIn className="w-4 h-4 shrink-0" />
        </GameButton>

        <p className="text-[11px] text-slate-400">
          Verified Gmail account required. Guest and fake accounts are disabled for live servers.
        </p>

        <nav
          aria-label="Learn more about PETALFALL"
          className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] text-slate-400"
        >
          <a href="/about/" className="hover:text-white transition-colors">About PETALFALL</a>
          <span aria-hidden="true">·</span>
          <a href="/guide/" className="hover:text-white transition-colors">Controls &amp; Guide</a>
          <span aria-hidden="true">·</span>
          <a href="/sakura-village/" className="hover:text-white transition-colors">Sakura Village</a>
          <span aria-hidden="true">·</span>
          <a href="/hospital-pvp/" className="hover:text-white transition-colors">Hospital PVP</a>
          <span aria-hidden="true">·</span>
          <a href="/faq/" className="hover:text-white transition-colors">FAQ</a>
        </nav>
      </div>
    </div>
  );
}
