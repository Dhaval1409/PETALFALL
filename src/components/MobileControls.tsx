/**
 * Mobile on-screen controls (translucent Roblox style) + HUD layout editor
 * - Left: joystick (sends virtual W/A/S/D keys, so every scene works seamlessly)
 * - Next to joystick: Sprint
 * - Under circular minimap (top-left): small Emote button
 * - Right: Jump + POV (eye) button + Hospital PVP combat buttons (Fire, Scope, Reload, Slide, Surge Nova, Weapons)
 * - Top-right: Chat button + HUD settings (gear). Both show on PC too
 * - Gear -> edit mode: drag buttons AND the circular minimap, resize with slider, Save / Cancel / Reset
 * - Layout is saved per device type (touch / PC) and orientation (landscape / portrait)
 * - Minimap itself is drawn by ArenaHud.tsx; this file sends it its live position/size
 *   through the 'hudMapLayout' event (and window.__HUD_MAP_LAYOUT__)
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bomb,
  Crosshair,
  Eye,
  Flame,
  Footprints,
  MessageSquare,
  RotateCw,
  Scissors,
  Settings,
  SlidersHorizontal,
  Smile,
  Wind,
  Zap,
} from 'lucide-react';
import type { ArenaWeaponId } from '../types/arena';
import { EMOTE_CATALOG, type AnimationName } from '../types/rig';
import {
  mobileDriveInput,
  mobileInput,
  resetMobileInput,
  resetMobileMove,
} from '../three/mobileInputBus';
import { GameButton } from './GameButton';

export interface MobileControlsProps {
  onJump?: () => void;
  onToggleCamera: () => void;
  onSelectAnimation: (animation: AnimationName) => void;
  onStopAnimation: () => void;
  activeAnimation?: AnimationName | null;
  cameraMode?: 'tpp' | 'fpp' | 'selfie';
  inPvpZone?: boolean;
  activeWeapon?: ArenaWeaponId;
  ammo?: number;
  maxAmmo?: number;
  isAiming?: boolean;
  isReloading?: boolean;
  abilityCooldown?: number;
  onFireHoldChange?: (active: boolean) => void;
  onToggleAim?: () => void;
  onReload?: () => void;
  onSlide?: () => void;
  onSurgeAbility?: () => void;
  onSelectWeapon?: (weapon: ArenaWeaponId) => void;
  weaponSlots?: Array<{ id: ArenaWeaponId; label: string }>;
  grenades?: number;
  onThrowGrenade?: () => void;
  onOpenChat?: () => void;
  chatOpen?: boolean;
  chatUnread?: number;
  allowEmotes?: boolean;
  ownedEmotes?: string[];
  minimalMode?: boolean;
  showLayoutEditor?: boolean;
  onOpenGraphicsSettings?: () => void;
  forceShow?: boolean;
  /** True while player is driving a vehicle (suppresses jump button behind gas/brake pedals) */
  drivingActive?: boolean;
}

const fireKey = (type: 'keydown' | 'keyup', key: string) => {
  const code = key === 'Shift' ? 'ShiftLeft' : key.length === 1 ? `Key${key.toUpperCase()}` : '';
  window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true }));
};

const buzz = (ms = 12) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // ignore unsupported vibration APIs
  }
};

const safeSetPointerCapture = (el: HTMLElement | null, pointerId: number) => {
  if (!el || !el.isConnected || document.pointerLockElement) return;
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Ignore InvalidStateError when pointer is inactive, synthetic, or locked
  }
};

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && window.innerWidth < 1100)
  );
}

export function useTouchDevice(): boolean {
  const [touch, setTouch] = useState(detectTouchDevice);
  useEffect(() => {
    const update = () => setTouch(detectTouchDevice());
    const mq = window.matchMedia('(pointer: coarse)');
    mq.addEventListener?.('change', update);
    window.addEventListener('resize', update);
    return () => {
      mq.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return touch;
}

// -----------------------------------------------------------------------------
// HUD layout (positions + sizes)
// Each item keeps its default anchor (left/right/top/bottom) below.
// The editor only stores an offset (dx, dy in px) and a scale on top of that.
// -----------------------------------------------------------------------------
type HudId =
  | 'map'
  | 'joystick'
  | 'sprint'
  | 'emote'
  | 'eye'
  | 'jump'
  | 'chat'
  | 'fire'
  | 'scope'
  | 'reload'
  | 'grenade'
  | 'slide'
  | 'ability'
  | 'weapons';

type HudItemLayout = { dx: number; dy: number; scale: number };
type HudLayout = Record<HudId, HudItemLayout>;

const HUD_ITEMS: Record<HudId, { label: string; style: React.CSSProperties; origin?: string }> = {
  // Same spot as the circular radar in ArenaHud.tsx
  map: {
    label: 'Map',
    origin: 'left top',
    style: {
      left: 'calc(10px + env(safe-area-inset-left, 0px))',
      top: 'calc(44px + env(safe-area-inset-top, 0px))',
    },
  },
  joystick: {
    label: 'Joystick',
    origin: 'left bottom',
    style: {
      left: 'calc(16px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
    },
  },
  sprint: {
    label: 'Sprint',
    origin: 'left bottom',
    style: {
      left: 'calc(28px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(88px + env(safe-area-inset-bottom, 0px))',
    },
  },
  emote: {
    label: 'Emote',
    origin: 'left top',
    style: {
      left: 'calc(76px + env(safe-area-inset-left, 0px))',
      top: 'calc(46px + env(safe-area-inset-top, 0px))',
    },
  },
  eye: {
    label: 'POV (Eye)',
    origin: 'right bottom',
    style: {
      right: 'calc(14px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(106px + env(safe-area-inset-bottom, 0px))',
    },
  },
  jump: {
    label: 'Jump',
    origin: 'right bottom',
    style: {
      right: 'calc(12px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
    },
  },
  chat: {
    label: 'Chat',
    origin: 'right top',
    style: {
      right: 'calc(10px + env(safe-area-inset-right, 0px))',
      top: 'calc(44px + env(safe-area-inset-top, 0px))',
    },
  },
  fire: {
    label: 'Fire / Slash',
    origin: 'right bottom',
    style: {
      right: 'calc(64px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
    },
  },
  scope: {
    label: 'Scope / Heavy',
    origin: 'right bottom',
    style: {
      right: 'calc(14px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))',
    },
  },
  reload: {
    label: 'Reload',
    origin: 'right bottom',
    style: {
      right: 'calc(70px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
    },
  },
  grenade: {
    label: 'Frag Grenade',
    origin: 'right bottom',
    style: {
      right: 'calc(112px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(58px + env(safe-area-inset-bottom, 0px))',
    },
  },
  slide: {
    label: 'Slide',
    origin: 'right bottom',
    style: {
      right: 'calc(122px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
    },
  },
  ability: {
    label: 'Surge Nova',
    origin: 'right bottom',
    style: {
      right: 'calc(124px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(60px + env(safe-area-inset-bottom, 0px))',
    },
  },
  weapons: {
    label: 'Weapons',
    origin: 'center bottom',
    style: {
      left: '50%',
      bottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
      marginLeft: '-62px',
    },
  },
};

// Compact landscape overrides when viewport height < 420px (short phone landscape)
const COMPACT_HUD_STYLES: Partial<Record<HudId, { style: React.CSSProperties; origin?: string }>> = {
  joystick: {
    origin: 'left bottom',
    style: {
      left: 'calc(12px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
    },
  },
  sprint: {
    origin: 'left bottom',
    style: {
      left: 'calc(84px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
    },
  },
  emote: {
    origin: 'left top',
    style: {
      left: 'calc(70px + env(safe-area-inset-left, 0px))',
      top: 'calc(44px + env(safe-area-inset-top, 0px))',
    },
  },
  jump: {
    origin: 'right bottom',
    style: {
      right: 'calc(10px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
    },
  },
  eye: {
    origin: 'right bottom',
    style: {
      right: 'calc(10px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(98px + env(safe-area-inset-bottom, 0px))',
    },
  },
  fire: {
    origin: 'right bottom',
    style: {
      right: 'calc(58px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
    },
  },
  scope: {
    origin: 'right bottom',
    style: {
      right: 'calc(12px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(58px + env(safe-area-inset-bottom, 0px))',
    },
  },
  reload: {
    origin: 'right bottom',
    style: {
      right: 'calc(64px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))',
    },
  },
  grenade: {
    origin: 'right bottom',
    style: {
      right: 'calc(104px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(46px + env(safe-area-inset-bottom, 0px))',
    },
  },
  slide: {
    origin: 'right bottom',
    style: {
      right: 'calc(114px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
    },
  },
  ability: {
    origin: 'right bottom',
    style: {
      right: 'calc(114px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(54px + env(safe-area-inset-bottom, 0px))',
    },
  },
};

const HUD_IDS = Object.keys(HUD_ITEMS) as HudId[];
const MIN_SCALE = 0.5;
const MAX_SCALE = 2;

const makeDefaultLayout = (): HudLayout =>
  HUD_IDS.reduce((acc, id) => {
    acc[id] = { dx: 0, dy: 0, scale: 1 };
    return acc;
  }, {} as HudLayout);

function loadLayout(key: string): HudLayout {
  const base = makeDefaultLayout();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<HudLayout>;
    HUD_IDS.forEach((id) => {
      const it = parsed?.[id];
      if (it && Number.isFinite(it.dx) && Number.isFinite(it.dy) && Number.isFinite(it.scale)) {
        base[id] = {
          dx: it.dx,
          dy: it.dy,
          scale: Math.min(MAX_SCALE, Math.max(MIN_SCALE, it.scale)),
        };
      }
    });
  } catch {
    /* ignore broken storage */
  }
  return base;
}

function saveLayout(key: string, layout: HudLayout) {
  try {
    localStorage.setItem(key, JSON.stringify(layout));
  } catch {
    /* ignore */
  }
}

// -----------------------------------------------------------------------------
// One draggable / resizable HUD item
// -----------------------------------------------------------------------------
function HudItem({
  id,
  item,
  compactHeight,
  autoScale = 1,
  editing,
  selected,
  onSelect,
  onMove,
  children,
}: {
  id: HudId;
  item: HudItemLayout;
  compactHeight?: boolean;
  autoScale?: number;
  editing: boolean;
  selected: boolean;
  onSelect: (id: HudId) => void;
  onMove: (id: HudId, dx: number, dy: number) => void;
  children: React.ReactNode;
}) {
  const baseCfg = HUD_ITEMS[id];
  const compactOverride = compactHeight ? COMPACT_HUD_STYLES[id] : undefined;
  const style = compactOverride?.style ?? baseCfg.style;
  const origin = compactOverride?.origin ?? baseCfg.origin ?? 'center';
  const effectiveScale = item.scale * autoScale;
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pid: number; x: number; y: number } | null>(null);

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(id);
    drag.current = { pid: e.pointerId, x: e.clientX, y: e.clientY };
    safeSetPointerCapture(e.currentTarget as HTMLElement, e.pointerId);
  };

  const onMoveEv = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = wrapRef.current;
    if (!d || d.pid !== e.pointerId || !el) return;
    let ddx = e.clientX - d.x;
    let ddy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;

    // Keep the item inside the screen
    const r = el.getBoundingClientRect();
    if (r.left + ddx < 0) ddx = -r.left;
    if (r.right + ddx > window.innerWidth) ddx = window.innerWidth - r.right;
    if (r.top + ddy < 0) ddy = -r.top;
    if (r.bottom + ddy > window.innerHeight) ddy = window.innerHeight - r.bottom;

    onMove(id, item.dx + ddx, item.dy + ddy);
  };

  const onUp = (e: React.PointerEvent) => {
    if (drag.current?.pid === e.pointerId) drag.current = null;
  };

  return (
    <div
      ref={wrapRef}
      className="absolute pointer-events-auto"
      style={{
        ...style,
        transform: `translate(${item.dx}px, ${item.dy}px) scale(${effectiveScale})`,
        transformOrigin: origin,
        zIndex: selected ? 2 : 1,
      }}
    >
      <div className={editing ? 'pointer-events-none' : ''}>{children}</div>

      {editing && (
        <div
          className={`absolute -inset-2 rounded-2xl border-2 border-dashed cursor-move touch-none ${
            selected ? 'border-sky-400 bg-sky-400/15' : 'border-white/80 bg-white/5'
          }`}
          onPointerDown={onDown}
          onPointerMove={onMoveEv}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onContextMenu={(e) => e.preventDefault()}
        />
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Round translucent Roblox glass button (fires on finger-down for zero delay)
// -----------------------------------------------------------------------------
function RoundBtn({
  size,
  label,
  onPress,
  onRelease,
  active,
  danger,
  children,
}: {
  size: number;
  label: string;
  onPress: () => void;
  onRelease?: () => void;
  active?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  const heldPointerId = useRef<number | null>(null);
  const onReleaseRef = useRef(onRelease);
  onReleaseRef.current = onRelease;

  useEffect(() => {
    const endHold = (ev: PointerEvent) => {
      if (heldPointerId.current !== null && ev.pointerId === heldPointerId.current) {
        heldPointerId.current = null;
        onReleaseRef.current?.();
      }
    };
    const clearHold = () => {
      if (heldPointerId.current !== null) {
        heldPointerId.current = null;
        onReleaseRef.current?.();
      }
    };
    window.addEventListener('pointerup', endHold);
    window.addEventListener('pointercancel', endHold);
    window.addEventListener('blur', clearHold);
    return () => {
      window.removeEventListener('pointerup', endHold);
      window.removeEventListener('pointercancel', endHold);
      window.removeEventListener('blur', clearHold);
    };
  }, []);

  return (
    <GameButton
      variant="custom"
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onRelease) {
          heldPointerId.current = e.pointerId;
          safeSetPointerCapture(e.currentTarget as HTMLElement, e.pointerId);
        }
        onPress();
      }}
      onPointerUp={(e) => {
        if (!onRelease) return;
        e.preventDefault();
        e.stopPropagation();
        if (heldPointerId.current === e.pointerId) {
          heldPointerId.current = null;
          onRelease();
        }
      }}
      onPointerCancel={(e) => {
        if (heldPointerId.current === e.pointerId) {
          heldPointerId.current = null;
          onRelease?.();
        }
      }}
      onLostPointerCapture={(e) => {
        if (heldPointerId.current === e.pointerId) {
          heldPointerId.current = null;
          onRelease?.();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex items-center justify-center rounded-full select-none touch-none active:scale-90 transition-transform border ${
        active
          ? 'bg-white/85 text-[#191919] border-white'
          : danger
            ? 'bg-rose-600/42 text-white border-rose-300/60'
            : 'bg-black/20 text-white/90 border-white/28'
      }`}
      style={{ width: size, height: size, WebkitTapHighlightColor: 'transparent' }}
    >
      {children}
    </GameButton>
  );
}

// -----------------------------------------------------------------------------
// Dynamic Left-Half Virtual Joystick + Dedicated Right-Half Camera Touch Layer
//
// Zero-rerender pointer architecture:
// - Entire bottom-left half spawns a translucent joystick base at the exact touch point.
// - Entire right half rotates the camera smoothly without interfering with movement or buttons.
// - Strict pointerId ownership + window blur/visibility/cancel failsafes prevent stuck inputs.
// - Mounted at z-[5] (above the WebGL canvas, strictly below ArenaHud/DeadTdmHud/Mobile buttons).
// -----------------------------------------------------------------------------
const DYN_BASE = 84;
const DYN_KNOB = 34;
const DYN_MAX_RADIUS = 38;
const DYN_DEADZONE = 0.12;

function DynamicTouchSurfaces({
  scale = 1,
  autoSprint = true,
  allowMouse = false,
}: {
  scale?: number;
  autoSprint?: boolean;
  allowMouse?: boolean;
}) {
  const moveZoneRef = useRef<HTMLDivElement>(null);
  const lookZoneRef = useRef<HTMLDivElement>(null);
  const baseVisualRef = useRef<HTMLDivElement>(null);
  const knobVisualRef = useRef<HTMLDivElement>(null);
  const sprintRingRef = useRef<HTMLDivElement>(null);

  const movePointerIdRef = useRef<number | null>(null);
  const moveOriginXRef = useRef(0);
  const moveOriginYRef = useRef(0);

  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastXRef = useRef(0);
  const lookLastYRef = useRef(0);

  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const autoSprintRef = useRef(autoSprint);
  autoSprintRef.current = autoSprint;
  const allowMouseRef = useRef(allowMouse);
  allowMouseRef.current = allowMouse;

  const hideJoystickVisual = useCallback(() => {
    const baseEl = baseVisualRef.current;
    const knobEl = knobVisualRef.current;
    const ringEl = sprintRingRef.current;
    if (baseEl) {
      baseEl.style.opacity = '0';
      baseEl.style.borderColor = 'rgba(255, 255, 255, 0.34)';
      baseEl.style.backgroundColor = 'rgba(0, 0, 0, 0.24)';
    }
    if (knobEl) {
      knobEl.style.transform = 'translate3d(0px, 0px, 0px)';
      knobEl.style.backgroundColor = 'rgba(255, 255, 255, 0.58)';
    }
    if (ringEl) {
      ringEl.style.opacity = '0';
    }
  }, []);

  const releaseMove = useCallback(() => {
    movePointerIdRef.current = null;
    resetMobileMove();
    hideJoystickVisual();
  }, [hideJoystickVisual]);

  const releaseLook = useCallback(() => {
    lookPointerIdRef.current = null;
  }, []);

  const releaseAll = useCallback(() => {
    movePointerIdRef.current = null;
    lookPointerIdRef.current = null;
    resetMobileInput();
    hideJoystickVisual();
  }, [hideJoystickVisual]);

  const updateJoystickFromClient = useCallback((clientX: number, clientY: number) => {
    const s = Math.max(0.65, Math.min(1.6, scaleRef.current || 1));
    const maxRadius = DYN_MAX_RADIUS * s;
    const rawDx = clientX - moveOriginXRef.current;
    const rawDy = clientY - moveOriginYRef.current;
    const rawDist = Math.hypot(rawDx, rawDy);

    let clampedDx = rawDx;
    let clampedDy = rawDy;
    if (rawDist > maxRadius && rawDist > 0.0001) {
      const inv = maxRadius / rawDist;
      clampedDx = rawDx * inv;
      clampedDy = rawDy * inv;
    }

    const normMag = Math.min(1, rawDist / maxRadius);
    let moveX = 0;
    let moveY = 0;
    if (normMag > DYN_DEADZONE && rawDist > 0.0001) {
      // Smooth continuous analog response from deadzone edge (0) to full deflection (1)
      const scaledMag = (normMag - DYN_DEADZONE) / (1 - DYN_DEADZONE);
      const dirX = rawDx / rawDist;
      const dirY = rawDy / rawDist;
      moveX = dirX * scaledMag;
      moveY = -dirY * scaledMag; // Screen up (-Y) => game forward (+moveY)
    }

    const wantSprint = autoSprintRef.current && normMag > 0.78 && moveY > 0.35;
    mobileInput.moveX = moveX;
    mobileInput.moveY = moveY;
    mobileInput.sprinting = wantSprint;
    mobileInput.active = true;

    const knobEl = knobVisualRef.current;
    if (knobEl) {
      knobEl.style.transform = `translate3d(${(clampedDx / s).toFixed(1)}px, ${(clampedDy / s).toFixed(1)}px, 0px)`;
      knobEl.style.backgroundColor = wantSprint
        ? 'rgba(125, 211, 252, 0.88)'
        : 'rgba(255, 255, 255, 0.62)';
    }
    const baseEl = baseVisualRef.current;
    if (baseEl) {
      baseEl.style.borderColor = wantSprint
        ? 'rgba(125, 211, 252, 0.78)'
        : 'rgba(255, 255, 255, 0.36)';
      baseEl.style.backgroundColor = wantSprint
        ? 'rgba(14, 165, 233, 0.22)'
        : 'rgba(0, 0, 0, 0.24)';
    }
    const ringEl = sprintRingRef.current;
    if (ringEl) {
      ringEl.style.opacity = wantSprint ? '1' : '0';
    }
  }, []);

  // Global unbreakable failsafes for interrupted touches, tab switches, window blur & Android touchcancel
  useEffect(() => {
    const onWinPointerUp = (ev: PointerEvent) => {
      if (movePointerIdRef.current === ev.pointerId) {
        releaseMove();
      }
      if (lookPointerIdRef.current === ev.pointerId) {
        releaseLook();
      }
    };
    const onWinBlur = () => releaseAll();
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    const onTouchCancel = (ev: TouchEvent) => {
      // If browser cancels touches globally (incoming call, gesture bar, notification shade), never stick
      if (ev.touches.length === 0) {
        releaseAll();
      }
    };

    window.addEventListener('pointerup', onWinPointerUp);
    window.addEventListener('pointercancel', onWinPointerUp);
    window.addEventListener('blur', onWinBlur);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerUp);
      window.removeEventListener('blur', onWinBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('touchcancel', onTouchCancel);
      releaseAll();
    };
  }, [releaseMove, releaseLook, releaseAll]);

  // Prevent browser scroll/overscroll gestures on Android Chrome during active drags
  useEffect(() => {
    const blockTouchScroll = (ev: TouchEvent) => {
      if (ev.cancelable) ev.preventDefault();
    };
    const moveEl = moveZoneRef.current;
    const lookEl = lookZoneRef.current;
    moveEl?.addEventListener('touchmove', blockTouchScroll, { passive: false });
    lookEl?.addEventListener('touchmove', blockTouchScroll, { passive: false });
    return () => {
      moveEl?.removeEventListener('touchmove', blockTouchScroll);
      lookEl?.removeEventListener('touchmove', blockTouchScroll);
    };
  }, []);

  const visualScale = Math.max(0.65, Math.min(1.6, scale || 1));

  return (
    <>
      {/* Touch Surface Layer (z-[5]: above WebGL canvas, strictly below all HUD buttons & modals) */}
      <div className="fixed inset-0 z-[5] pointer-events-none select-none touch-none">
        {/* Bottom-Left Half: Dynamic Virtual Joystick Touch Zone */}
        <div
          ref={moveZoneRef}
          aria-label="Movement Touch Zone"
          className="fixed left-0 bottom-0 w-1/2 top-[18%] pointer-events-auto touch-none"
          style={{ WebkitTapHighlightColor: 'transparent' }}
          onPointerDown={(e) => {
            if (mobileDriveInput.ownsLeftSurface) return;
            if (e.pointerType === 'mouse' && !allowMouseRef.current) return;
            if (movePointerIdRef.current !== null) return;
            if (lookPointerIdRef.current === e.pointerId) return;
            e.preventDefault();
            movePointerIdRef.current = e.pointerId;
            moveOriginXRef.current = e.clientX;
            moveOriginYRef.current = e.clientY;
            safeSetPointerCapture(e.currentTarget, e.pointerId);

            const baseEl = baseVisualRef.current;
            if (baseEl) {
              const half = DYN_BASE / 2;
              baseEl.style.transform = `translate3d(${(e.clientX - half).toFixed(1)}px, ${(e.clientY - half).toFixed(1)}px, 0px) scale(${visualScale.toFixed(2)})`;
              baseEl.style.opacity = '1';
            }
            updateJoystickFromClient(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.pointerId !== movePointerIdRef.current) return;
            e.preventDefault();
            updateJoystickFromClient(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (e.pointerId === movePointerIdRef.current) {
              e.preventDefault();
              releaseMove();
            }
          }}
          onPointerCancel={(e) => {
            if (e.pointerId === movePointerIdRef.current) {
              releaseMove();
            }
          }}
          onLostPointerCapture={(e) => {
            if (e.pointerId === movePointerIdRef.current) {
              releaseMove();
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
        />

        {/* Entire Right Half: Dedicated Camera Look Touch Zone */}
        <div
          ref={lookZoneRef}
          aria-label="Camera Look Touch Zone"
          className="fixed right-0 top-0 bottom-0 w-1/2 pointer-events-auto touch-none"
          style={{ WebkitTapHighlightColor: 'transparent' }}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && !allowMouseRef.current) return;
            if (lookPointerIdRef.current !== null) return;
            if (movePointerIdRef.current === e.pointerId) return;
            e.preventDefault();
            lookPointerIdRef.current = e.pointerId;
            lookLastXRef.current = e.clientX;
            lookLastYRef.current = e.clientY;
            safeSetPointerCapture(e.currentTarget, e.pointerId);
          }}
          onPointerMove={(e) => {
            if (e.pointerId !== lookPointerIdRef.current) return;
            e.preventDefault();
            const dx = e.clientX - lookLastXRef.current;
            const dy = e.clientY - lookLastYRef.current;
            lookLastXRef.current = e.clientX;
            lookLastYRef.current = e.clientY;
            // Clamp extreme single-event touch jump spikes on Android wake/palm rejection
            if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
              mobileInput.lookDeltaX += dx;
              mobileInput.lookDeltaY += dy;
            }
          }}
          onPointerUp={(e) => {
            if (e.pointerId === lookPointerIdRef.current) {
              e.preventDefault();
              releaseLook();
            }
          }}
          onPointerCancel={(e) => {
            if (e.pointerId === lookPointerIdRef.current) {
              releaseLook();
            }
          }}
          onLostPointerCapture={(e) => {
            if (e.pointerId === lookPointerIdRef.current) {
              releaseLook();
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>

      {/* Non-interactive Dynamic Joystick Visual (appears at exact touch start, hidden when idle) */}
      <div className="fixed inset-0 z-[28] pointer-events-none select-none overflow-hidden">
        <div
          ref={baseVisualRef}
          className="fixed top-0 left-0 rounded-full border-2 will-change-transform"
          style={{
            width: DYN_BASE,
            height: DYN_BASE,
            opacity: 0,
            borderColor: 'rgba(255, 255, 255, 0.34)',
            backgroundColor: 'rgba(0, 0, 0, 0.24)',
            transformOrigin: 'center center',
            transition: 'opacity 110ms ease-out',
          }}
        >
          {/* Subtle inner cross guide */}
          <div className="absolute inset-[10px] rounded-full border border-white/15" />
          {/* Auto-sprint outer glow indicator */}
          <div
            ref={sprintRingRef}
            className="absolute -inset-1 rounded-full border border-sky-300/75 shadow-[0_0_14px_rgba(56,189,248,0.45)]"
            style={{ opacity: 0, transition: 'opacity 100ms ease-out' }}
          />
          {/* Floating Thumb Knob */}
          <div
            ref={knobVisualRef}
            className="absolute rounded-full border border-white/80 shadow-md will-change-transform"
            style={{
              width: DYN_KNOB,
              height: DYN_KNOB,
              left: (DYN_BASE - DYN_KNOB) / 2 - 2,
              top: (DYN_BASE - DYN_KNOB) / 2 - 2,
              backgroundColor: 'rgba(255, 255, 255, 0.58)',
            }}
          />
        </div>
      </div>
    </>
  );
}

/** Static preview ring shown ONLY while in Custom HUD Editor so players can resize the dynamic joystick. */
function JoystickEditPreview() {
  return (
    <div
      className="relative rounded-full border-2 border-white/40 bg-black/25 flex items-center justify-center"
      style={{ width: DYN_BASE, height: DYN_BASE }}
    >
      <div
        className="rounded-full bg-white/55 border border-white/80"
        style={{ width: DYN_KNOB, height: DYN_KNOB }}
      />
    </div>
  );
}

// -----------------------------------------------------------------------------
// Main MobileControls + HUD Layout Editor
// -----------------------------------------------------------------------------
export const MobileControls: React.FC<MobileControlsProps> = ({
  onJump,
  onToggleCamera,
  onSelectAnimation,
  onStopAnimation,
  activeAnimation,
  cameraMode = 'tpp',
  inPvpZone = false,
  activeWeapon = 'surgeGun',
  ammo = 0,
  maxAmmo = 0,
  isAiming = false,
  isReloading = false,
  abilityCooldown = 0,
  onFireHoldChange,
  onToggleAim,
  onReload,
  onSlide,
  onSurgeAbility,
  onSelectWeapon,
  weaponSlots,
  grenades = 0,
  onThrowGrenade,
  onOpenChat,
  chatOpen = false,
  chatUnread = 0,
  allowEmotes = true,
  ownedEmotes,
  minimalMode = true,
  showLayoutEditor = true,
  onOpenGraphicsSettings,
  forceShow,
  drivingActive = false,
}) => {
  const isTouch = useTouchDevice();
  const [run, setRun] = useState(false);
  const [fireHeld, setFireHeld] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [manualTouchPreview, setManualTouchPreview] = useState(false);

  // Layout editor state (v3 ultra-minimal compact positions)
  const [landscape, setLandscape] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= window.innerHeight,
  );
  const layoutKey = `hudLayout:v3:${isTouch ? 'touch' : 'pc'}:${landscape ? 'land' : 'port'}`;
  const [layout, setLayout] = useState<HudLayout>(() => loadLayout(layoutKey));
  const [draft, setDraft] = useState<HudLayout>(() => makeDefaultLayout());
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<HudId | null>(null);

  const showControls = isTouch || !!forceShow || manualTouchPreview || editing;
  const showCombatControls = showControls && (inPvpZone || editing);
  const active = editing ? draft : layout;

  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight : 720,
  );
  const compactHeight = viewportHeight < 420;
  const autoScale = viewportHeight < 290 ? 0.72 : viewportHeight < 360 ? 0.82 : viewportHeight < 420 ? 0.9 : 1;

  useEffect(() => {
    const onResize = () => {
      setLandscape(window.innerWidth >= window.innerHeight);
      setViewportHeight(window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  // Load layout for this device type + orientation
  useEffect(() => {
    if (!editing) setLayout(loadLayout(layoutKey));
  }, [layoutKey, editing]);

  // Broadcast circular minimap position/size to ArenaHud.tsx (live while dragging)
  useEffect(() => {
    const d = { ...active.map, editing };
    (window as unknown as { __HUD_MAP_LAYOUT__?: typeof d }).__HUD_MAP_LAYOUT__ = d;
    window.dispatchEvent(new CustomEvent('hudMapLayout', { detail: d }));
  }, [active.map, editing]);

  // Run = hold a virtual Shift key
  useEffect(() => {
    if (!showControls) return;
    fireKey(run ? 'keydown' : 'keyup', 'Shift');
    return () => fireKey('keyup', 'Shift');
  }, [run, showControls]);

  // Safety release fire hold when leaving PVP or unmounting
  useEffect(() => {
    if (!inPvpZone && fireHeld) {
      setFireHeld(false);
      onFireHoldChange?.(false);
    }
  }, [inPvpZone, fireHeld, onFireHoldChange]);

  // ---- editor actions ----
  const startEdit = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setDraft(layout);
    setSelected(null);
    setEmoteOpen(false);
    setEditing(true);
  }, [layout]);

  // Allow Settings modal (or external buttons) to open Custom HUD Layout Editor directly
  useEffect(() => {
    const onOpenCustomHud = () => startEdit();
    window.addEventListener('openCustomHudEditor', onOpenCustomHud);
    return () => window.removeEventListener('openCustomHudEditor', onOpenCustomHud);
  }, [startEdit]);
  const saveEdit = () => {
    setLayout(draft);
    saveLayout(layoutKey, draft);
    setEditing(false);
    setSelected(null);
  };
  const cancelEdit = () => {
    setEditing(false);
    setSelected(null);
  };
  const resetAll = () => {
    setDraft(makeDefaultLayout());
  };
  const moveItem = (id: HudId, dx: number, dy: number) => {
    setDraft((d) => ({ ...d, [id]: { ...d[id], dx, dy } }));
  };
  const scaleItem = (id: HudId, scale: number) => {
    setDraft((d) => ({ ...d, [id]: { ...d[id], scale } }));
  };
  const resetItem = (id: HudId) => {
    setDraft((d) => ({ ...d, [id]: { dx: 0, dy: 0, scale: 1 } }));
  };

  const common = (id: HudId) => ({
    id,
    item: active[id],
    compactHeight,
    autoScale: id === 'chat' || id === 'map' ? 1 : autoScale,
    editing,
    selected: editing && selected === id,
    onSelect: (i: HudId) => setSelected(i),
    onMove: moveItem,
  });

  const abilityReady = abilityCooldown <= 0.05;

  return (
    <>
      {/* Dynamic Left-Half Joystick + Right-Half Camera Look Surfaces (live mobile play only) */}
      {showControls && !editing && (
        <DynamicTouchSurfaces
          scale={active.joystick.scale * autoScale}
          autoSprint={minimalMode}
          allowMouse={manualTouchPreview || !!forceShow}
        />
      )}

      <div className="fixed inset-0 z-30 pointer-events-none select-none touch-none">
      {/* Edit mode backdrop (blocks game touches, tap empty area to deselect) */}
      {editing && (
        <div
          className="absolute inset-0 bg-black/45 pointer-events-auto"
          onPointerDown={() => setSelected(null)}
        />
      )}

      {/* Minimap drag/resize handle (only in edit mode when minimap exists in Arena) */}
      {editing && Boolean(onOpenChat) && (
        <HudItem {...common('map')}>
          <div className="w-[56px] h-[56px] sm:w-[76px] sm:h-[76px] rounded-full" />
        </HudItem>
      )}

      {/* Micro Custom HUD gear — left of Chat in Arena, or clean top-left under Lobby in /dead TDM */}
      {!editing && showLayoutEditor && (
        <div
          className="absolute pointer-events-auto opacity-80 hover:opacity-100 transition-opacity"
          style={
            onOpenChat
              ? {
                  right: 'calc(44px + env(safe-area-inset-right, 0px))',
                  top: 'calc(44px + env(safe-area-inset-top, 0px))',
                }
              : {
                  left: 'calc(10px + env(safe-area-inset-left, 0px))',
                  top: 'calc(42px + env(safe-area-inset-top, 0px))',
                }
          }
        >
          <RoundBtn size={28} label="Customize HUD Layout" onPress={startEdit}>
            <Settings className="w-3.5 h-3.5" />
          </RoundBtn>
        </div>
      )}

      {/* Micro Chat button (only when onOpenChat is provided — hidden in /dead TDM!) */}
      {Boolean(onOpenChat) && (
        <HudItem {...common('chat')}>
          <div className="relative">
            <RoundBtn
              size={28}
              label="World & Private Chat"
              active={chatOpen}
              onPress={() => {
                buzz(8);
                onOpenChat?.();
              }}
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </RoundBtn>
            {chatUnread > 0 && !chatOpen && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 flex items-center justify-center rounded-full bg-rose-500 text-white text-[9px] font-black shadow pointer-events-none">
                {chatUnread > 9 ? '9+' : chatUnread}
              </span>
            )}
          </div>
        </HudItem>
      )}

      {showControls && (
        <>
          {/* Dynamic Joystick size preview in Custom HUD Editor (hidden while idle during gameplay!) */}
          {editing && (
            <HudItem {...common('joystick')}>
              <JoystickEditPreview />
            </HudItem>
          )}

          {/* Sprint (hidden in minimalMode live play because Joystick auto-sprints forward; available in Edit Mode) */}
          {(!minimalMode || editing) && (
            <HudItem {...common('sprint')}>
              <RoundBtn
                size={32}
                label="Sprint"
                active={run}
                onPress={() => {
                  buzz(8);
                  setRun((v) => !v);
                }}
              >
                <Footprints className="w-3.5 h-3.5" />
              </RoundBtn>
            </HudItem>
          )}

          {/* Emote (shown only when allowEmotes is enabled) */}
          {allowEmotes && (
            <HudItem {...common('emote')}>
              <div className="flex items-center gap-1.5">
                <RoundBtn
                  size={28}
                  label="Emote"
                  active={emoteOpen}
                  onPress={() => {
                    buzz(8);
                    setEmoteOpen((v) => !v);
                  }}
                >
                  <Smile className="w-3.5 h-3.5" />
                </RoundBtn>

                {emoteOpen && !editing && (
                  <div className="flex items-center gap-1 rounded-full bg-[#1a1c20]/90 border border-white/25 p-1 shadow-xl max-w-[70vw] overflow-x-auto">
                    {(ownedEmotes
                      ? EMOTE_CATALOG.filter((e) => ownedEmotes.includes(e.id)).map((e) => ({
                          id: e.id as AnimationName,
                          icon: e.label.slice(0, 4),
                          label: e.label,
                          isText: true,
                        }))
                      : [
                          { id: 'wave' as AnimationName, icon: '👋', label: 'Wave', isText: false },
                          { id: 'dance' as AnimationName, icon: '💃', label: 'Dance', isText: false },
                          { id: 'fly' as AnimationName, icon: '🦸', label: 'Fly', isText: false },
                          { id: 'backflip' as AnimationName, icon: '🤸', label: 'Backflip', isText: false },
                          { id: 'siuuu' as AnimationName, icon: '⚽', label: 'Siuuu', isText: false },
                        ]
                    ).map((em) => (
                      <RoundBtn
                        key={em.id}
                        size={30}
                        label={em.label}
                        active={activeAnimation === em.id}
                        onPress={() => {
                          buzz(8);
                          onSelectAnimation(em.id);
                          setEmoteOpen(false);
                        }}
                      >
                        <span className={em.isText ? 'text-[9px] font-bold leading-none px-0.5' : 'text-sm leading-none'}>
                          {em.icon}
                        </span>
                      </RoundBtn>
                    ))}
                    <RoundBtn
                      size={30}
                      label="Stop emote"
                      onPress={() => {
                        onStopAnimation();
                        setEmoteOpen(false);
                      }}
                    >
                      <span className="text-xs font-black">✕</span>
                    </RoundBtn>
                  </div>
                )}
              </div>
            </HudItem>
          )}

          {/* Eye / POV toggle (hidden in minimalMode because top header already has a 1-tap POV toggle!) */}
          {(!minimalMode || editing) && (
            <HudItem {...common('eye')}>
              <RoundBtn
                size={28}
                label="First / Third Person View"
                active={cameraMode === 'fpp'}
                onPress={() => {
                  buzz(8);
                  onToggleCamera();
                }}
              >
                <Eye className="w-3.5 h-3.5" />
              </RoundBtn>
            </HudItem>
          )}

          {/* Compact Jump Button (38px) — hidden while driving so it never overlaps gas/brake pedals */}
          {((onJump && !drivingActive) || editing) && (
            <HudItem {...common('jump')}>
              <RoundBtn
                size={38}
                label="Jump"
                onPress={() => {
                  buzz(8);
                  onJump?.();
                }}
              >
                <ArrowUp className="w-4 h-4" strokeWidth={2.8} />
              </RoundBtn>
            </HudItem>
          )}
        </>
      )}

      {/* Minimal Mobile Combat Controls (Only 4 compact thumb buttons + micro weapon strip) */}
      {showCombatControls && (
        <>
          {/* Compact Primary Fire / Slash Button (46px) */}
          <HudItem {...common('fire')}>
            <RoundBtn
              size={46}
              label={activeWeapon === 'scissors' ? 'Slash' : 'Fire'}
              active={fireHeld}
              danger={!fireHeld}
              onPress={() => {
                buzz(10);
                setFireHeld(true);
                onFireHoldChange?.(true);
              }}
              onRelease={() => {
                setFireHeld(false);
                onFireHoldChange?.(false);
              }}
            >
              {activeWeapon === 'scissors' ? (
                <Scissors className="w-4 h-4" strokeWidth={2.4} />
              ) : (
                <Crosshair className="w-4 h-4" strokeWidth={2.5} />
              )}
            </RoundBtn>
          </HudItem>

          {/* Compact Scope / Heavy Melee (32px) */}
          <HudItem {...common('scope')}>
            <RoundBtn
              size={32}
              label={activeWeapon === 'scissors' ? 'Heavy Slash' : 'Scope / ADS'}
              active={isAiming}
              onPress={() => {
                buzz(8);
                onToggleAim?.();
              }}
            >
              <span className="text-[8.5px] font-black tracking-wide uppercase">
                {activeWeapon === 'scissors' ? 'HVY' : 'ADS'}
              </span>
            </RoundBtn>
          </HudItem>

          {/* Compact Reload + Inline Ammo Count (30px) */}
          <HudItem {...common('reload')}>
            <RoundBtn
              size={30}
              label="Reload"
              active={isReloading}
              onPress={() => {
                buzz(8);
                onReload?.();
              }}
            >
              <div className="flex flex-col items-center leading-none">
                <RotateCw className={`w-2.5 h-2.5 ${isReloading ? 'animate-spin' : ''}`} />
                {maxAmmo > 0 && (
                  <span className="text-[7.5px] font-mono font-bold mt-0.5">{ammo}</span>
                )}
              </div>
            </RoundBtn>
          </HudItem>

          {/* Compact Frag Grenade Button (30px, shown only in TDM when onThrowGrenade is provided) */}
          {Boolean(onThrowGrenade) && (
            <HudItem {...common('grenade')}>
              <RoundBtn
                size={30}
                label="Throw Frag Grenade"
                active={false}
                onPress={() => {
                  if (grenades > 0) {
                    buzz(12);
                    onThrowGrenade?.();
                  }
                }}
              >
                <div className={`flex flex-col items-center leading-none ${grenades <= 0 ? 'opacity-40' : 'text-lime-300'}`}>
                  <Bomb className="w-2.5 h-2.5" />
                  <span className="text-[7.5px] font-mono font-black mt-0.5">{grenades}</span>
                </div>
              </RoundBtn>
            </HudItem>
          )}

          {/* Compact Tactical Slide Button (always available during PVP combat & Custom HUD Editor) */}
          {(Boolean(onSlide) || editing) && (
            <HudItem {...common('slide')}>
              <RoundBtn
                size={32}
                label="Slide"
                onPress={() => {
                  buzz(8);
                  onSlide?.();
                }}
              >
                <Wind className="w-3.5 h-3.5" />
              </RoundBtn>
            </HudItem>
          )}

          {(!minimalMode || editing) && (
            <HudItem {...common('ability')}>
              <RoundBtn
                size={34}
                label="Surge Nova"
                active={abilityReady}
                onPress={() => {
                  buzz(12);
                  onSurgeAbility?.();
                }}
              >
                {abilityReady ? (
                  <Flame className="w-3.5 h-3.5" />
                ) : (
                  <span className="text-[9px] font-mono font-black">{abilityCooldown.toFixed(0)}s</span>
                )}
              </RoundBtn>
            </HudItem>
          )}

          {/* Ultra-Slim Bottom-Center Weapon Strip (Zero Blur, dynamically shows equipped AR/SMG/SHT/SNP + MEL) */}
          <HudItem {...common('weapons')}>
            <div className="flex items-center gap-0.5 rounded-full bg-black/38 border border-white/30 p-0.5">
              {(
                weaponSlots ?? [
                  { id: 'surgeGun', label: 'AR' },
                  { id: 'surgeBlaster', label: 'SNP' },
                  { id: 'scissors', label: 'MEL' },
                ]
              ).map(({ id, label }) => {
                const isAct = activeWeapon === id;
                const Icon = id === 'scissors' ? Scissors : id === 'surgeBlaster' ? Crosshair : Zap;
                return (
                  <GameButton
                    key={id}
                    variant={isAct ? 'active' : 'custom'}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      buzz(6);
                      onSelectWeapon?.(id);
                    }}
                    className={`flex items-center gap-0.5 px-2 h-6 rounded-full text-[9px] font-black tracking-wider uppercase ${
                      isAct ? '' : 'text-white/85 hover:bg-white/15'
                    }`}
                  >
                    <Icon className="w-2.5 h-2.5" />
                    <span>{label}</span>
                  </GameButton>
                );
              })}
            </div>
          </HudItem>
        </>
      )}

      {/* HUD Layout Editor Panel */}
      {editing && (
        <div
          className="absolute left-1/2 -translate-x-1/2 pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#232527]/95 border border-[#4b4e52] px-3 py-2 shadow-2xl max-w-[calc(100vw-16px)]"
          style={{ bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))', zIndex: 5 }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="text-xs font-bold text-white min-w-[90px] text-center">
            {selected ? HUD_ITEMS[selected].label : 'Select button'}
          </div>

          <input
            type="range"
            min={MIN_SCALE}
            max={MAX_SCALE}
            step={0.05}
            disabled={!selected}
            value={selected ? draft[selected].scale : 1}
            onChange={(e) => selected && scaleItem(selected, parseFloat(e.target.value))}
            className="w-28 sm:w-40 accent-white disabled:opacity-40"
            aria-label="Button size"
          />
          <div className="text-[11px] text-white/70 font-mono w-9 text-center">
            {selected ? `${Math.round(draft[selected].scale * 100)}%` : '--'}
          </div>

          {!isTouch && (
            <button
              type="button"
              onClick={() => setManualTouchPreview((v) => !v)}
              className={`px-3 h-8 rounded-full text-xs font-bold active:scale-95 transition cursor-pointer ${
                manualTouchPreview ? 'bg-sky-400 text-slate-950' : 'bg-white/10 text-white'
              }`}
            >
              {manualTouchPreview ? 'Touch HUD: ON' : 'Touch HUD: Auto'}
            </button>
          )}

          {onOpenGraphicsSettings && (
            <button
              type="button"
              onClick={() => {
                saveEdit();
                onOpenGraphicsSettings();
              }}
              className="flex items-center gap-1 px-3 h-8 rounded-full text-xs font-bold bg-sky-500/25 border border-sky-400/50 text-sky-200 hover:bg-sky-500/35 active:scale-95 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>HD / FPS</span>
            </button>
          )}
          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && resetItem(selected)}
            className="px-3 h-8 rounded-full text-xs font-bold bg-white/10 text-white disabled:opacity-40 active:scale-95 transition cursor-pointer"
          >
            Reset item
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="px-3 h-8 rounded-full text-xs font-bold bg-white/10 text-white active:scale-95 transition cursor-pointer"
          >
            Reset all
          </button>
          <button
            type="button"
            onClick={cancelEdit}
            className="px-3 h-8 rounded-full text-xs font-bold bg-white/10 text-white active:scale-95 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={saveEdit}
            className="px-4 h-8 rounded-full text-xs font-bold bg-white text-[#191919] active:scale-95 transition cursor-pointer"
          >
            Save
          </button>
        </div>
      )}
    </div>
    </>
  );
};
