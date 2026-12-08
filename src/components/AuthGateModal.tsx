import { Compass, LogIn, ShieldCheck, Shuffle, Users } from 'lucide-react';
import { GameButton } from './GameButton';

interface AuthGateModalProps {
  authBusy: boolean;
  authError: string | null;
  guestName: string;
  onShuffleGuestName: () => void;
  onPlayAsGuest: () => void;
  onSignInWithGoogle: () => void;
}

export function AuthGateModal({
  authBusy,
  authError,
  guestName,
  onShuffleGuestName,
  onPlayAsGuest,
  onSignInWithGoogle,
}: AuthGateModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 select-none overflow-y-auto">
      <div className="w-[min(430px,94vw)] rounded-3xl bg-[#0c111e]/96 border border-white/25 p-5 sm:p-6 text-center shadow-[0_28px_80px_rgba(0,0,0,0.85)] space-y-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-mono font-bold tracking-wider uppercase">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Public Beta · Free Browser 3D World</span>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-[0.08em] uppercase text-white">
            PETALFALL
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Explore Sakura City &amp; Hospital PVP right in your browser. Sign in with Google for
            full multiplayer, or walk around right away as a Guest.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-left text-[11px] text-slate-300">
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Up to 15 real players per area</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-300 shrink-0" />
            <span>Chat, Cycles &amp; Hospital PVP</span>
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
          className="w-full h-11 px-5 rounded-full font-display text-sm font-black tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_10px_30px_rgba(255,255,255,0.22)]"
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

        {/* Zero-Sign-Up Guest Visitor Option */}
        <div className="pt-1 space-y-2.5">
          <div className="flex items-center gap-2.5 text-[10px] font-mono uppercase tracking-widest text-slate-400">
            <span className="h-px flex-1 bg-white/12" />
            <span>or explore without signing up</span>
            <span className="h-px flex-1 bg-white/12" />
          </div>

          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/14 space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950/70 border border-white/12">
              <div className="text-left min-w-0">
                <div className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">
                  Random Guest Name
                </div>
                <div className="text-xs font-display font-bold text-amber-200 truncate">
                  {guestName}
                </div>
              </div>
              <button
                type="button"
                onClick={onShuffleGuestName}
                title="Pick another random guest name"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[11px] font-semibold text-white cursor-pointer active:scale-95 transition shrink-0"
              >
                <Shuffle className="w-3.5 h-3.5 text-amber-300" />
                <span>Random</span>
              </button>
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={onPlayAsGuest}
              className="w-full h-10 px-4 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/25 text-white font-display text-xs sm:text-[13px] font-extrabold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition"
            >
              <Compass className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Play as Guest (Walk &amp; Explore)</span>
            </button>

            <p className="text-[10.5px] text-slate-400 leading-snug">
              Guests can walk around Sakura City, sit on benches, ride the metro &amp; chat live
              (guest ID disappears on logout). Sign in anytime to add Friends, ride Cycles, use Photo
              Mode &amp; enter PVP.
            </p>
          </div>
        </div>

        <nav
          aria-label="Learn more about PETALFALL"
          className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] text-slate-400"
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
