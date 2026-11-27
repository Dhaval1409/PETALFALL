import { useEffect, useState } from 'react';

export const PETALFALL_SPLASH_IMAGE_URL =
  'https://res.cloudinary.com/xbicmhte/image/upload/v1795753516/petalfall.png';

export interface GameLoadingScreenProps {
  visible: boolean;
  stageLabel: string;
  progress: number;
}

export function GameLoadingScreen({
  visible,
  stageLabel,
  progress,
}: GameLoadingScreenProps) {
  const [shouldRender, setShouldRender] = useState(visible);
  const [fadingOut, setFadingOut] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Seamlessly remove the static pre-React HTML boot splash once React mounts this overlay
  useEffect(() => {
    const bootEl = document.getElementById('petalfall-boot-splash');
    if (bootEl && bootEl.parentNode) {
      bootEl.parentNode.removeChild(bootEl);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      setFadingOut(false);
      return;
    }
    setFadingOut(true);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!shouldRender) return null;

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const scaleX = Math.max(0.06, Math.min(1, clamped / 100));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={stageLabel}
      className={`fixed inset-0 z-[100] flex flex-col justify-end overflow-hidden bg-[#070a14] select-none transition-opacity duration-300 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Fallback sakura twilight backdrop if image is still decoding or unavailable */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,#241536_0%,#0c1022_55%,#070a14_100%)]"
      />

      {/* Official PETALFALL full-bleed artwork */}
      {!imgFailed && (
        <img
          src={PETALFALL_SPLASH_IMAGE_URL}
          alt="PETALFALL"
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      )}

      {/* Measured contrast scrim for bottom loading bar legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#070a14]/95 via-[#070a14]/45 to-[#070a14]/15"
      />

      {/* Minimal bottom progress bar */}
      <div
        className="relative z-10 w-[min(520px,calc(100%-48px))] mx-auto"
        style={{
          marginBottom: 'calc(36px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="flex items-baseline justify-between gap-3 mb-2.5">
          <span className="text-[13px] font-medium tracking-[0.02em] text-slate-100/95 truncate">
            {stageLabel}
          </span>
          <span className="text-[12px] font-mono font-medium tabular-nums text-amber-200/90 shrink-0">
            {clamped}%
          </span>
        </div>

        <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
          <div
            className="w-full h-full rounded-full bg-gradient-to-r from-pink-400 via-rose-300 to-amber-300 origin-left transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${scaleX})` }}
          />
        </div>
      </div>
    </div>
  );
}
