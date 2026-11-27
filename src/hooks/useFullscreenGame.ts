import { useCallback, useEffect, useState } from 'react';

interface VendorFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

interface VendorFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
}

type LockableOrientation = {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
};

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as VendorFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? doc.msFullscreenElement ?? null;
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints ?? 0) > 0
  );
}

function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function triggerViewportResize() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event('resize'));
  window.setTimeout(() => {
    window.dispatchEvent(new Event('resize'));
  }, 140);
}

export function useFullscreenGame(onNotice?: (message: string) => void) {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(getFullscreenElement()));

  const isSupported =
    typeof document !== 'undefined' &&
    Boolean(
      document.documentElement.requestFullscreen ||
        (document.documentElement as VendorFullscreenElement).webkitRequestFullscreen ||
        (document.documentElement as VendorFullscreenElement).msRequestFullscreen
    );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const syncState = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
      triggerViewportResize();
    };

    const handleVisualResize = () => {
      window.dispatchEvent(new Event('resize'));
    };

    document.addEventListener('fullscreenchange', syncState);
    document.addEventListener('webkitfullscreenchange', syncState);
    document.addEventListener('MSFullscreenChange', syncState);
    window.addEventListener('orientationchange', syncState);
    window.visualViewport?.addEventListener('resize', handleVisualResize);

    return () => {
      document.removeEventListener('fullscreenchange', syncState);
      document.removeEventListener('webkitfullscreenchange', syncState);
      document.removeEventListener('MSFullscreenChange', syncState);
      window.removeEventListener('orientationchange', syncState);
      window.visualViewport?.removeEventListener('resize', handleVisualResize);
    };
  }, []);

  const enterFullscreen = useCallback(
    async (silent = false): Promise<boolean> => {
      if (typeof document === 'undefined') return false;
      if (getFullscreenElement()) {
        setIsFullscreen(true);
        return true;
      }

      const root = document.documentElement as VendorFullscreenElement;

      try {
        if (root.requestFullscreen) {
          await root.requestFullscreen({ navigationUI: 'hide' });
        } else if (root.webkitRequestFullscreen) {
          await Promise.resolve(root.webkitRequestFullscreen());
        } else if (root.msRequestFullscreen) {
          await Promise.resolve(root.msRequestFullscreen());
        } else {
          window.scrollTo(0, 1);
          if (!silent && onNotice) {
            onNotice(
              isIOSDevice()
                ? 'On iPhone/iPad: tap Share → Add to Home Screen for full-screen game mode.'
                : 'Fullscreen mode is not supported by this browser.'
            );
          }
          return false;
        }

        // Attempt landscape lock on mobile touch devices for a native game feel
        if (isTouchDevice()) {
          try {
            const orientation = screen.orientation as LockableOrientation | undefined;
            if (orientation?.lock) {
              await orientation.lock('landscape');
            }
          } catch {
            // Ignore orientation lock rejections (unsupported or user-locked)
          }
        }

        setIsFullscreen(true);
        triggerViewportResize();
        return true;
      } catch {
        window.scrollTo(0, 1);
        if (!silent && onNotice) {
          onNotice(
            isIOSDevice()
              ? 'On iPhone/iPad: tap Share → Add to Home Screen for full-screen game mode.'
              : 'Fullscreen was blocked here — open the game directly in your mobile browser for full-screen.'
          );
        }
        return false;
      }
    },
    [onNotice]
  );

  const exitFullscreen = useCallback(async (): Promise<void> => {
    if (typeof document === 'undefined') return;
    const doc = document as VendorFullscreenDocument;

    try {
      const orientation = screen.orientation as LockableOrientation | undefined;
      orientation?.unlock?.();
    } catch {
      // ignore
    }

    try {
      if (doc.exitFullscreen && doc.fullscreenElement) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen && doc.webkitFullscreenElement) {
        await Promise.resolve(doc.webkitExitFullscreen());
      } else if (doc.msExitFullscreen && doc.msFullscreenElement) {
        await Promise.resolve(doc.msExitFullscreen());
      }
    } catch {
      // ignore
    } finally {
      setIsFullscreen(Boolean(getFullscreenElement()));
      triggerViewportResize();
    }
  }, []);

  const toggleFullscreen = useCallback(async (): Promise<void> => {
    if (getFullscreenElement()) {
      await exitFullscreen();
    } else {
      await enterFullscreen(false);
    }
  }, [enterFullscreen, exitFullscreen]);

  return {
    isFullscreen,
    isSupported,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
