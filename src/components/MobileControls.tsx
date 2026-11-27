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
  Crosshair,
  Eye,
  Flame,
  Footprints,
  MessageSquare,
  RotateCw,
  Scissors,
  Settings,
  Smile,
  Wind,
  Zap,
} from 'lucide-react';
import type { ArenaWeaponId } from '../types/arena';
import type { AnimationName } from '../types/rig';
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
  onOpenChat?: () => void;
  chatOpen?: boolean;
  chatUnread?: number;
  allowEmotes?: boolean;
  forceShow?: boolean;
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
  | 'slide'
  | 'ability'
  | 'weapons';

type HudItemLayout = { dx: number; dy: number; scale: number };
type HudLayout = Record<HudId, HudItemLayout>;

const HUD_ITEMS: Record<HudId, { label: string; style: React.CSSProperties; origin?: string }> = {
  // Same spot as the circular radar in ArenaHud.tsx (fixed top-3 left-3)
  map: {
    label: 'Map',
    origin: 'left top',
    style: {
      left: 'calc(12px + env(safe-area-inset-left, 0px))',
      top: 'calc(54px + env(safe-area-inset-top, 0px))',
    },
  },
  joystick: {
    label: 'Joystick',
    style: {
      left: 'calc(44px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))',
    },
  },
  sprint: {
    label: 'Sprint',
    style: {
      left: 'calc(62px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(126px + env(safe-area-inset-bottom, 0px))',
    },
  },
  emote: {
    label: 'Emote',
    origin: 'left top',
    style: {
      left: 'calc(116px + env(safe-area-inset-left, 0px))',
      top: 'calc(122px + env(safe-area-inset-top, 0px))',
    },
  },
  eye: {
    label: 'POV (Eye)',
    style: {
      right: 'calc(18px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(112px + env(safe-area-inset-bottom, 0px))',
    },
  },
  jump: {
    label: 'Jump',
    style: {
      right: 'calc(18px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(26px + env(safe-area-inset-bottom, 0px))',
    },
  },
  chat: {
    label: 'Chat',
    style: {
      right: 'calc(14px + env(safe-area-inset-right, 0px))',
      top: 'calc(54px + env(safe-area-inset-top, 0px))',
    },
  },
  fire: {
    label: 'Fire / Slash',
    style: {
      right: 'calc(104px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(40px + env(safe-area-inset-bottom, 0px))',
    },
  },
  scope: {
    label: 'Scope / Heavy',
    style: {
      right: 'calc(64px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(132px + env(safe-area-inset-bottom, 0px))',
    },
  },
  reload: {
    label: 'Reload',
    style: {
      right: 'calc(124px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(126px + env(safe-area-inset-bottom, 0px))',
    },
  },
  slide: {
    label: 'Slide',
    style: {
      right: 'calc(184px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))',
    },
  },
  ability: {
    label: 'Surge Nova',
    style: {
      right: 'calc(184px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(90px + env(safe-area-inset-bottom, 0px))',
    },
  },
  weapons: {
    label: 'Weapons',
    style: {
      left: '50%',
      bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
      marginLeft: '-84px',
    },
  },
};

// Compact landscape overrides when viewport height < 420px (e.g., mobile browser preview or short phones)
// Moves Sprint right of Joystick and Eye left of Jump so nothing collides with Minimap, Lobby, or Chat!
const COMPACT_HUD_STYLES: Partial<Record<HudId, { style: React.CSSProperties; origin?: string }>> = {
  joystick: {
    origin: 'left bottom',
    style: {
      left: 'calc(18px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
    },
  },
  sprint: {
    origin: 'left bottom',
    style: {
      left: 'calc(126px + env(safe-area-inset-left, 0px))',
      bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
    },
  },
  emote: {
    origin: 'left top',
    style: {
      left: 'calc(90px + env(safe-area-inset-left, 0px))',
      top: 'calc(54px + env(safe-area-inset-top, 0px))',
    },
  },
  jump: {
    origin: 'right bottom',
    style: {
      right: 'calc(14px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
    },
  },
  eye: {
    origin: 'right bottom',
    style: {
      right: 'calc(92px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
    },
  },
  fire: {
    origin: 'right bottom',
    style: {
      right: 'calc(140px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
    },
  },
  scope: {
    origin: 'right bottom',
    style: {
      right: 'calc(92px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(70px + env(safe-area-inset-bottom, 0px))',
    },
  },
  reload: {
    origin: 'right bottom',
    style: {
      right: 'calc(150px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(86px + env(safe-area-inset-bottom, 0px))',
    },
  },
  slide: {
    origin: 'right bottom',
    style: {
      right: 'calc(212px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
    },
  },
  ability: {
    origin: 'right bottom',
    style: {
      right: 'calc(212px + env(safe-area-inset-right, 0px))',
      bottom: 'calc(70px + env(safe-area-inset-bottom, 0px))',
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
    window.addEventListener('pointerup', endHold);
    window.addEventListener('pointercancel', endHold);
    return () => {
      window.removeEventListener('pointerup', endHold);
      window.removeEventListener('pointercancel', endHold);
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
      onContextMenu={(e) => e.preventDefault()}
      className={`flex items-center justify-center rounded-full select-none touch-none active:scale-90 transition-transform backdrop-blur-[2px] border ${
        active
          ? 'bg-white/80 text-[#191919] border-white'
          : danger
            ? 'bg-rose-500/45 text-white border-rose-200/75'
            : 'bg-black/35 text-white border-white/50'
      }`}
      style={{ width: size, height: size, WebkitTapHighlightColor: 'transparent' }}
    >
      {children}
    </GameButton>
  );
}

// -----------------------------------------------------------------------------
// Translucent Roblox Virtual Joystick
// -----------------------------------------------------------------------------
const BASE = 76;
const KNOB = 36;
const DEAD = 0.28;

function Joystick({ scale = 1 }: { scale?: number }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const down = useRef<Set<string>>(new Set());
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const setKeys = useCallback((want: Record<string, boolean>) => {
    Object.entries(want).forEach(([key, isDown]) => {
      const has = down.current.has(key);
      if (isDown && !has) {
        down.current.add(key);
        fireKey('keydown', key);
      } else if (!isDown && has) {
        down.current.delete(key);
        fireKey('keyup', key);
      }
    });
  }, []);

  const releaseAll = useCallback(() => {
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    setKeys({ w: false, a: false, s: false, d: false });
  }, [setKeys]);

  const update = useCallback(
    (e: React.PointerEvent) => {
      const el = baseRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const s = scaleRef.current || 1;
      const max = BASE / 2 - KNOB / 2 + 8;
      let dx = (e.clientX - (r.left + r.width / 2)) / s;
      let dy = (e.clientY - (r.top + r.height / 2)) / s;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx = (dx / len) * max;
        dy = (dy / len) * max;
      }
      setKnob({ x: dx, y: dy });
      const vx = dx / max;
      const vy = dy / max;
      setKeys({ w: vy < -DEAD, s: vy > DEAD, a: vx < -DEAD, d: vx > DEAD });
    },
    [setKeys],
  );

  useEffect(() => {
    const onBlur = () => releaseAll();
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      releaseAll();
    };
  }, [releaseAll]);

  return (
    <div
      ref={baseRef}
      className="relative rounded-full select-none touch-none bg-black/30 border border-white/50 backdrop-blur-[2px]"
      style={{ width: BASE, height: BASE }}
      onPointerDown={(e) => {
        if (pointerId.current !== null) return;
        e.preventDefault();
        e.stopPropagation();
        pointerId.current = e.pointerId;
        safeSetPointerCapture(e.currentTarget as HTMLElement, e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (e.pointerId === pointerId.current) {
          e.stopPropagation();
          update(e);
        }
      }}
      onPointerUp={(e) => {
        if (e.pointerId === pointerId.current) releaseAll();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId === pointerId.current) releaseAll();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="absolute rounded-full bg-white/60 border border-white/80"
        style={{
          width: KNOB,
          height: KNOB,
          left: BASE / 2 - KNOB / 2 + knob.x - 1,
          top: BASE / 2 - KNOB / 2 + knob.y - 1,
          transition: pointerId.current === null ? 'left 90ms, top 90ms' : 'none',
        }}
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
  onOpenChat,
  chatOpen = false,
  chatUnread = 0,
  allowEmotes = true,
  forceShow,
}) => {
  const isTouch = useTouchDevice();
  const [run, setRun] = useState(false);
  const [fireHeld, setFireHeld] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [manualTouchPreview, setManualTouchPreview] = useState(false);

  // Layout editor state
  const [landscape, setLandscape] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= window.innerHeight,
  );
  const layoutKey = `hudLayout:v2:${isTouch ? 'touch' : 'pc'}:${landscape ? 'land' : 'port'}`;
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
  const startEdit = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setDraft(layout);
    setSelected(null);
    setEmoteOpen(false);
    setEditing(true);
  };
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
    <div className="fixed inset-0 z-30 pointer-events-none select-none touch-none">
      {/* Edit mode backdrop (blocks game touches, tap empty area to deselect) */}
      {editing && (
        <div
          className="absolute inset-0 bg-black/45 pointer-events-auto"
          onPointerDown={() => setSelected(null)}
        />
      )}

      {/* Minimap drag/resize handle (only in edit mode; live radar drawn by ArenaHud.tsx) */}
      {editing && (
        <HudItem {...common('map')}>
          <div className="w-[88px] h-[88px] sm:w-[100px] sm:h-[100px] [@media(max-height:420px)]:w-[70px] [@media(max-height:420px)]:h-[70px] [@media(max-height:290px)]:w-[56px] [@media(max-height:290px)]:h-[56px] rounded-full" />
        </HudItem>
      )}

      {/* HUD settings (gear), fixed spot left of Chat — visible on PC and Mobile */}
      {!editing && (
        <div
          className="absolute pointer-events-auto"
          style={{
            right: 'calc(58px + env(safe-area-inset-right, 0px))',
            top: 'calc(54px + env(safe-area-inset-top, 0px))',
          }}
        >
          <RoundBtn size={36} label="HUD Layout Settings" onPress={startEdit}>
            <Settings className="w-4 h-4" />
          </RoundBtn>
        </div>
      )}

      {/* Chat round button (top-right, visible on PC and Mobile) */}
      <HudItem {...common('chat')}>
        <div className="relative">
          <RoundBtn
            size={36}
            label="World & Private Chat"
            active={chatOpen}
            onPress={() => {
              buzz(8);
              onOpenChat?.();
            }}
          >
            <MessageSquare className="w-4 h-4" />
          </RoundBtn>
          {chatUnread > 0 && !chatOpen && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-black shadow pointer-events-none">
              {chatUnread > 9 ? '9+' : chatUnread}
            </span>
          )}
        </div>
      </HudItem>

      {showControls && (
        <>
          {/* Joystick (bottom-left) */}
          <HudItem {...common('joystick')}>
            <Joystick scale={active.joystick.scale * autoScale} />
          </HudItem>

          {/* Sprint (above joystick) */}
          <HudItem {...common('sprint')}>
            <RoundBtn
              size={40}
              label="Sprint"
              active={run}
              onPress={() => {
                buzz(8);
                setRun((v) => !v);
              }}
            >
              <Footprints className="w-5 h-5" />
            </RoundBtn>
          </HudItem>

          {/* Emote (shown only when allowEmotes is enabled) */}
          {allowEmotes && (
          <HudItem {...common('emote')}>
            <div className="flex items-center gap-2">
              <RoundBtn
                size={36}
                label="Emote"
                active={emoteOpen}
                onPress={() => {
                  buzz(8);
                  setEmoteOpen((v) => !v);
                }}
              >
                <Smile className="w-4 h-4" />
              </RoundBtn>

              {emoteOpen && !editing && (
                <div className="flex items-center gap-1.5 rounded-2xl bg-[#232527]/85 border border-white/25 p-1.5 shadow-xl backdrop-blur-sm">
                  {(
                    [
                      { id: 'wave', icon: '👋', label: 'Wave' },
                      { id: 'dance', icon: '💃', label: 'Dance' },
                      { id: 'fly', icon: '🦸', label: 'Fly' },
                      { id: 'backflip', icon: '🤸', label: 'Backflip' },
                      { id: 'siuuu', icon: '⚽', label: 'Siuuu' },
                    ] as Array<{ id: AnimationName; icon: string; label: string }>
                  ).map((em) => (
                    <RoundBtn
                      key={em.id}
                      size={36}
                      label={em.label}
                      active={activeAnimation === em.id}
                      onPress={() => {
                        buzz(8);
                        onSelectAnimation(em.id);
                        setEmoteOpen(false);
                      }}
                    >
                      <span className="text-base leading-none">{em.icon}</span>
                    </RoundBtn>
                  ))}
                  <RoundBtn
                    size={36}
                    label="Stop emote"
                    onPress={() => {
                      onStopAnimation();
                      setEmoteOpen(false);
                    }}
                  >
                    <span className="text-sm font-black">✕</span>
                  </RoundBtn>
                </div>
              )}
            </div>
          </HudItem>
          )}

          {/* Eye / POV toggle */}
          <HudItem {...common('eye')}>
            <RoundBtn
              size={34}
              label="First / Third Person View"
              active={cameraMode === 'fpp'}
              onPress={() => {
                buzz(8);
                onToggleCamera();
              }}
            >
              <Eye className="w-4 h-4" />
            </RoundBtn>
          </HudItem>

          {/* Jump (72px Roblox round glass button) */}
          {(onJump || editing) && (
            <HudItem {...common('jump')}>
              <RoundBtn
                size={72}
                label="Jump"
                onPress={() => {
                  buzz(10);
                  onJump?.();
                }}
              >
                <ArrowUp className="w-9 h-9" strokeWidth={3} />
              </RoundBtn>
            </HudItem>
          )}
        </>
      )}

      {/* Hospital PVP Mobile Combat Controls (Auto-appear inside Sakura Hospital PVP or Edit Mode) */}
      {showCombatControls && (
        <>
          {/* Primary Fire / Slash Button */}
          <HudItem {...common('fire')}>
            <RoundBtn
              size={72}
              label={activeWeapon === 'scissors' ? 'Slash' : 'Fire'}
              active={fireHeld}
              danger={!fireHeld}
              onPress={() => {
                buzz(12);
                setFireHeld(true);
                onFireHoldChange?.(true);
              }}
              onRelease={() => {
                setFireHeld(false);
                onFireHoldChange?.(false);
              }}
            >
              {activeWeapon === 'scissors' ? (
                <Scissors className="w-8 h-8" strokeWidth={2.4} />
              ) : (
                <Crosshair className="w-8 h-8" strokeWidth={2.5} />
              )}
            </RoundBtn>
          </HudItem>

          {/* Scope / Heavy Melee */}
          <HudItem {...common('scope')}>
            <RoundBtn
              size={46}
              label={activeWeapon === 'scissors' ? 'Heavy Slash' : 'Scope / ADS'}
              active={isAiming}
              onPress={() => {
                buzz(8);
                onToggleAim?.();
              }}
            >
              <span className="text-[10px] font-black tracking-wider uppercase">
                {activeWeapon === 'scissors' ? 'HVY' : 'ADS'}
              </span>
            </RoundBtn>
          </HudItem>

          {/* Reload */}
          <HudItem {...common('reload')}>
            <RoundBtn
              size={44}
              label="Reload"
              active={isReloading}
              onPress={() => {
                buzz(8);
                onReload?.();
              }}
            >
              <div className="flex flex-col items-center leading-none">
                <RotateCw className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`} />
                {maxAmmo > 0 && (
                  <span className="text-[9px] font-mono font-bold mt-0.5">{ammo}</span>
                )}
              </div>
            </RoundBtn>
          </HudItem>

          {/* Tactical Slide */}
          <HudItem {...common('slide')}>
            <RoundBtn
              size={46}
              label="Slide"
              onPress={() => {
                buzz(10);
                onSlide?.();
              }}
            >
              <Wind className="w-5 h-5" />
            </RoundBtn>
          </HudItem>

          {/* Surge Nova Ability */}
          <HudItem {...common('ability')}>
            <RoundBtn
              size={46}
              label="Surge Nova"
              active={abilityReady}
              onPress={() => {
                buzz(14);
                onSurgeAbility?.();
              }}
            >
              {abilityReady ? (
                <Flame className="w-5 h-5" />
              ) : (
                <span className="text-[11px] font-mono font-black">{abilityCooldown.toFixed(0)}s</span>
              )}
            </RoundBtn>
          </HudItem>

          {/* Compact Translucent Weapon Switcher Pill */}
          <HudItem {...common('weapons')}>
            <div className="flex items-center gap-1 rounded-full bg-black/40 border border-white/45 p-1 backdrop-blur-[3px]">
              {(
                [
                  { id: 'surgeGun', label: 'AR', Icon: Zap },
                  { id: 'surgeBlaster', label: 'SNP', Icon: Crosshair },
                  { id: 'scissors', label: 'MELEE', Icon: Scissors },
                ] as Array<{ id: ArenaWeaponId; label: string; Icon: typeof Zap }>
              ).map(({ id, label, Icon }) => {
                const isAct = activeWeapon === id;
                return (
                  <GameButton
                    key={id}
                    variant={isAct ? 'active' : 'custom'}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      buzz(8);
                      onSelectWeapon?.(id);
                    }}
                    className={`flex items-center gap-1 px-2.5 h-8 rounded-full text-[10px] font-black tracking-wider uppercase ${
                      isAct ? '' : 'text-white/90 hover:bg-white/15'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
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
  );
};
