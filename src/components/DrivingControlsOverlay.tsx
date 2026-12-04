/**
 * Automotive On-Screen Driving Controls Overlay
 *
 * Supports 3 switchable control layouts for all cars, superbikes & light rides:
 *  1. 'wheel'    — Realistic 3-spoke car steering wheel (±135° lock, smooth spring return) + Race & Brake/Reverse pedals
 *  2. 'buttons'  — Left / Right steering arrows (with thumb-slide transfer) + Race & Brake/Reverse pedals
 *  3. 'joystick' — 360° analog drive joystick (up = Race, down = Brake/Reverse, left/right = Steer) + Drift & Nitro
 *
 * Uses strict multi-touch pointerId isolation and writes directly to the zero-GC
 * `mobileDriveInput` bus so high-frequency 60-120Hz drags cause zero React re-render lag.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Gauge,
  MoveHorizontal,
  Octagon,
} from 'lucide-react';
import {
  loadDrivingControlMode,
  mobileDriveInput,
  resetMobileDriveInput,
  saveDrivingControlMode,
  type DrivingControlMode,
} from '../three/mobileInputBus';

export interface DrivingControlsOverlayProps {
  /** True whenever player is actively driving a vehicle */
  visible: boolean;
  /** True for 4-wheel cars / studio superbikes (shows Drift handbrake button) */
  isCarPhysics: boolean;
  /** Live gear from physics (0 = R, 1..6 = forward) so Brake/Rev pedal highlights R when reversing */
  gear?: number;
  /** Live speed in km/h (used for Brake vs Reverse indicator) */
  speedKmh?: number;
  /** Optional extra bottom offset (px) to sit cleanly above bottom HUD bar */
  bottomOffsetPx?: number;
}

const MAX_WHEEL_DEG = 135; // ±135° visual lock (270° lock-to-lock sports car rack)
const JOY_SIZE = 128;
const JOY_KNOB = 46;
const JOY_MAX_R = 44;
const JOY_DEADZONE = 0.1;

function safeCapture(el: HTMLElement | null, pointerId: number): void {
  if (!el || !el.isConnected || document.pointerLockElement) return;
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // ignore synthetic/locked pointer errors
  }
}

function haptic(ms = 10): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // ignore unsupported vibration APIs
  }
}

function syncDriveActiveFlag(): void {
  mobileDriveInput.active =
    mobileDriveInput.throttle > 0.01 ||
    mobileDriveInput.brake > 0.01 ||
    Math.abs(mobileDriveInput.steer) > 0.01 ||
    mobileDriveInput.handbrake ||
    mobileDriveInput.boost;
}

// -----------------------------------------------------------------------------
// 1. Realistic 3-Spoke Sport Car Steering Wheel
// -----------------------------------------------------------------------------
function SteeringWheelControl() {
  const wheelWrapRef = useRef<HTMLDivElement>(null);
  const wheelSvgRef = useRef<SVGSVGElement>(null);
  const angleLabelRef = useRef<HTMLSpanElement>(null);

  const pointerIdRef = useRef<number | null>(null);
  const lastAngleRadRef = useRef(0);
  const startClientXRef = useRef(0);
  const startWheelDegRef = useRef(0);
  const wheelDegRef = useRef(0);
  const radialModeRef = useRef(true);
  const [holding, setHolding] = useState(false);

  const applyWheelVisual = useCallback((deg: number) => {
    const svg = wheelSvgRef.current;
    if (svg) {
      svg.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
    const lbl = angleLabelRef.current;
    if (lbl) {
      const abs = Math.round(Math.abs(deg));
      lbl.textContent = abs < 4 ? 'CENTER' : deg < 0 ? `L ${abs}°` : `R ${abs}°`;
    }
  }, []);

  const releaseWheel = useCallback(() => {
    pointerIdRef.current = null;
    setHolding(false);
    mobileDriveInput.steer = 0;
    syncDriveActiveFlag();
  }, []);

  // Smooth spring-return to center when released + mirror keyboard steering when idle!
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (pointerIdRef.current === null) {
        // Mirror live physics steering (e.g., A/D keyboard) when wheel isn't being grabbed
        const targetDeg = -mobileDriveInput.liveSteerFeedback * MAX_WHEEL_DEG;
        const diff = targetDeg - wheelDegRef.current;
        if (Math.abs(diff) > 0.15) {
          wheelDegRef.current += diff * (1 - Math.exp(-13 * dt));
        } else {
          wheelDegRef.current = targetDeg;
        }
        applyWheelVisual(wheelDegRef.current);
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [applyWheelVisual]);

  useEffect(() => {
    const onWinUp = (e: PointerEvent) => {
      if (pointerIdRef.current === e.pointerId) releaseWheel();
    };
    const onBlur = () => releaseWheel();
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onBlur);
      releaseWheel();
    };
  }, [releaseWheel]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    const rect = wheelWrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerIdRef.current = e.pointerId;
    setHolding(true);
    safeCapture(e.currentTarget, e.pointerId);
    haptic(8);

    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);

    // If user grabs near the rim (> 24% radius), use authentic radial wheel turning;
    // if user grabs near the center hub, use smooth horizontal turn so it never spins wildly.
    radialModeRef.current = dist > rect.width * 0.22;
    lastAngleRadRef.current = Math.atan2(dy, dx);
    startClientXRef.current = e.clientX;
    startWheelDegRef.current = wheelDegRef.current;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = wheelWrapRef.current?.getBoundingClientRect();
    if (!rect) return;

    let nextDeg = wheelDegRef.current;
    if (radialModeRef.current) {
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      if (Math.hypot(dx, dy) > 12) {
        const angle = Math.atan2(dy, dx);
        let delta = angle - lastAngleRadRef.current;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        lastAngleRadRef.current = angle;
        nextDeg = wheelDegRef.current + (delta * 180) / Math.PI * 1.15;
      }
    } else {
      const dx = e.clientX - startClientXRef.current;
      nextDeg = startWheelDegRef.current + dx * 1.95;
    }

    nextDeg = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, nextDeg));
    wheelDegRef.current = nextDeg;
    applyWheelVisual(nextDeg);

    // Steering convention: +1 = Left (wheel turned CCW / negative deg), -1 = Right (CW / positive deg)
    const normalized = -nextDeg / MAX_WHEEL_DEG;
    mobileDriveInput.steer = Math.abs(normalized) < 0.04 ? 0 : normalized;
    syncDriveActiveFlag();
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none touch-none">
      <div
        ref={wheelWrapRef}
        role="slider"
        aria-label="Car Steering Wheel"
        aria-valuemin={-100}
        aria-valuemax={100}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => {
          if (e.pointerId === pointerIdRef.current) {
            e.preventDefault();
            releaseWheel();
          }
        }}
        onPointerCancel={(e) => {
          if (e.pointerId === pointerIdRef.current) releaseWheel();
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === pointerIdRef.current) releaseWheel();
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative w-[144px] h-[144px] sm:w-[162px] sm:h-[162px] rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing touch-none transition-shadow ${
          holding
            ? 'ring-2 ring-amber-400/75 shadow-[0_0_24px_rgba(245,158,11,0.28)]'
            : 'ring-1 ring-white/15 shadow-[0_8px_28px_rgba(0,0,0,0.55)]'
        }`}
        style={{
          background: 'radial-gradient(circle, rgba(15,23,42,0.28) 48%, rgba(2,6,23,0.68) 100%)',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        {/* Realistic 3-Spoke Perforated Leather Sport Steering Wheel SVG */}
        <svg
          ref={wheelSvgRef}
          viewBox="0 0 200 200"
          className="w-full h-full will-change-transform pointer-events-none"
        >
          <defs>
            <linearGradient id="rimLeather" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="45%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="spokeMetal" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="50%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <radialGradient id="hubCap" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="65%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </radialGradient>
          </defs>

          {/* Outer Leather Steering Wheel Rim */}
          <circle
            cx="100"
            cy="100"
            r="82"
            fill="none"
            stroke="#020617"
            strokeWidth="22"
          />
          <circle
            cx="100"
            cy="100"
            r="82"
            fill="none"
            stroke="url(#rimLeather)"
            strokeWidth="18"
          />
          {/* Subtle Inner Rim Highlight */}
          <circle
            cx="100"
            cy="100"
            r="74"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.4"
          />
          {/* Side Thumb Bolster Grips (9 & 3 o'clock) */}
          <path
            d="M 22 76 A 82 82 0 0 0 22 124"
            fill="none"
            stroke="#475569"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray="3 4"
            opacity="0.7"
          />
          <path
            d="M 178 76 A 82 82 0 0 1 178 124"
            fill="none"
            stroke="#475569"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray="3 4"
            opacity="0.7"
          />
          {/* Top-Center 12-o'clock Racing Alignment Stripe (Amber/Red Motorsport Cue) */}
          <path
            d="M 94 18 L 106 18"
            stroke="#f59e0b"
            strokeWidth="18"
            strokeLinecap="butt"
          />

          {/* 3 Brushed-Aluminum Sport Spokes (9, 3, and 6 o'clock) */}
          {/* Left Spoke */}
          <path
            d="M 24 94 L 74 91 L 74 109 L 24 106 Z"
            fill="url(#spokeMetal)"
            stroke="#0f172a"
            strokeWidth="1.5"
          />
          {/* Right Spoke */}
          <path
            d="M 176 94 L 126 91 L 126 109 L 176 106 Z"
            fill="url(#spokeMetal)"
            stroke="#0f172a"
            strokeWidth="1.5"
          />
          {/* Bottom Double-Split Sport Spoke */}
          <path
            d="M 88 124 L 83 176 L 95 176 L 97 128 Z"
            fill="url(#spokeMetal)"
            stroke="#0f172a"
            strokeWidth="1.2"
          />
          <path
            d="M 112 124 L 117 176 L 105 176 L 103 128 Z"
            fill="url(#spokeMetal)"
            stroke="#0f172a"
            strokeWidth="1.2"
          />

          {/* Center Horn Pad */}
          <circle
            cx="100"
            cy="100"
            r="27"
            fill="url(#hubCap)"
            stroke="#94a3b8"
            strokeWidth="2"
          />
          <circle
            cx="100"
            cy="100"
            r="17"
            fill="none"
            stroke="rgba(245,158,11,0.55)"
            strokeWidth="1.4"
          />
          {/* Subtle Center Emblem Mark */}
          <path
            d="M 92 103 L 100 91 L 108 103 L 103 103 L 100 98 L 97 103 Z"
            fill="#f8fafc"
            opacity="0.9"
          />
        </svg>
      </div>

      {/* Live Steering Angle Readout */}
      <span
        ref={angleLabelRef}
        className="text-[10px] font-mono font-bold tabular-nums tracking-wider text-slate-200/90 bg-slate-950/75 border border-white/10 rounded px-2 py-0.5 pointer-events-none"
      >
        CENTER
      </span>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 2. Left / Right Steering Arrows (Supports Continuous Thumb Slide Across Both!)
// -----------------------------------------------------------------------------
function SteerArrowsControl() {
  const containerRef = useRef<HTMLDivElement>(null);
  const leftPtrRef = useRef<number | null>(null);
  const rightPtrRef = useRef<number | null>(null);
  const [dir, setDir] = useState<-1 | 0 | 1>(0); // +1 Left, -1 Right

  const applySteer = useCallback((nextDir: -1 | 0 | 1) => {
    setDir(nextDir);
    mobileDriveInput.steer = nextDir;
    syncDriveActiveFlag();
  }, []);

  const clearArrows = useCallback(() => {
    leftPtrRef.current = null;
    rightPtrRef.current = null;
    applySteer(0);
  }, [applySteer]);

  useEffect(() => {
    const onWinUp = (e: PointerEvent) => {
      if (leftPtrRef.current === e.pointerId) {
        leftPtrRef.current = null;
        applySteer(rightPtrRef.current !== null ? -1 : 0);
      } else if (rightPtrRef.current === e.pointerId) {
        rightPtrRef.current = null;
        applySteer(leftPtrRef.current !== null ? 1 : 0);
      }
    };
    const onBlur = () => clearArrows();
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onBlur);
      clearArrows();
    };
  }, [applySteer, clearArrows]);

  // Unified slide-across handler so dragging thumb from Left -> Right smoothly flips steering
  const updateDirFromPointer = (clientX: number, pointerId: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const midX = rect.left + rect.width * 0.5;
    if (clientX < midX) {
      leftPtrRef.current = pointerId;
      if (rightPtrRef.current === pointerId) rightPtrRef.current = null;
      applySteer(1);
    } else {
      rightPtrRef.current = pointerId;
      if (leftPtrRef.current === pointerId) leftPtrRef.current = null;
      applySteer(-1);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        safeCapture(e.currentTarget, e.pointerId);
        haptic(8);
        updateDirFromPointer(e.clientX, e.pointerId);
      }}
      onPointerMove={(e) => {
        if (leftPtrRef.current !== e.pointerId && rightPtrRef.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        updateDirFromPointer(e.clientX, e.pointerId);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (leftPtrRef.current === e.pointerId) {
          leftPtrRef.current = null;
          applySteer(rightPtrRef.current !== null ? -1 : 0);
        } else if (rightPtrRef.current === e.pointerId) {
          rightPtrRef.current = null;
          applySteer(leftPtrRef.current !== null ? 1 : 0);
        }
      }}
      onPointerCancel={() => clearArrows()}
      onLostPointerCapture={(e) => {
        if (leftPtrRef.current === e.pointerId || rightPtrRef.current === e.pointerId) {
          clearArrows();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
      className="flex items-center gap-2.5 select-none touch-none"
      style={{ WebkitTapHighlightColor: 'transparent' }}
    >
      <div
        role="button"
        aria-label="Steer Left"
        className={`w-[70px] h-[64px] sm:w-[78px] sm:h-[70px] rounded-xl border flex flex-col items-center justify-center transition-transform duration-75 ${
          dir === 1
            ? 'bg-amber-400/90 text-slate-950 border-amber-200 scale-95 shadow-[0_0_18px_rgba(245,158,11,0.45)]'
            : 'bg-slate-950/78 text-slate-100 border-white/20 shadow-lg'
        }`}
      >
        <ChevronLeft className="w-8 h-8" strokeWidth={2.75} />
        <span className="text-[9px] font-bold tracking-wider uppercase -mt-1">Left</span>
      </div>

      <div
        role="button"
        aria-label="Steer Right"
        className={`w-[70px] h-[64px] sm:w-[78px] sm:h-[70px] rounded-xl border flex flex-col items-center justify-center transition-transform duration-75 ${
          dir === -1
            ? 'bg-amber-400/90 text-slate-950 border-amber-200 scale-95 shadow-[0_0_18px_rgba(245,158,11,0.45)]'
            : 'bg-slate-950/78 text-slate-100 border-white/20 shadow-lg'
        }`}
      >
        <ChevronRight className="w-8 h-8" strokeWidth={2.75} />
        <span className="text-[9px] font-bold tracking-wider uppercase -mt-1">Right</span>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. Automotive 360° Analog Drive Joystick (Up = Race, Down = Brake/Rev, L/R = Steer)
// -----------------------------------------------------------------------------
function DriveJoystickControl() {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const ptrRef = useRef<number | null>(null);
  const originXRef = useRef(0);
  const originYRef = useRef(0);
  const [engaged, setEngaged] = useState(false);

  const releaseJoy = useCallback(() => {
    ptrRef.current = null;
    setEngaged(false);
    mobileDriveInput.throttle = 0;
    mobileDriveInput.brake = 0;
    mobileDriveInput.steer = 0;
    syncDriveActiveFlag();
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }, []);

  useEffect(() => {
    const onWinUp = (e: PointerEvent) => {
      if (ptrRef.current === e.pointerId) releaseJoy();
    };
    const onBlur = () => releaseJoy();
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onBlur);
      releaseJoy();
    };
  }, [releaseJoy]);

  const updateFromClient = (clientX: number, clientY: number) => {
    const rawDx = clientX - originXRef.current;
    const rawDy = clientY - originYRef.current;
    const dist = Math.hypot(rawDx, rawDy);
    let cx = rawDx;
    let cy = rawDy;
    if (dist > JOY_MAX_R && dist > 0.001) {
      const k = JOY_MAX_R / dist;
      cx = rawDx * k;
      cy = rawDy * k;
    }

    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0px)`;
    }

    const nx = cx / JOY_MAX_R; // -1 left .. +1 right
    const ny = -cy / JOY_MAX_R; // +1 forward/gas .. -1 brake/reverse
    const steerVal = Math.abs(nx) < JOY_DEADZONE ? 0 : -(nx - Math.sign(nx) * JOY_DEADZONE) / (1 - JOY_DEADZONE);
    const fwdVal = Math.abs(ny) < JOY_DEADZONE ? 0 : (ny - Math.sign(ny) * JOY_DEADZONE) / (1 - JOY_DEADZONE);

    mobileDriveInput.steer = Math.max(-1, Math.min(1, steerVal));
    mobileDriveInput.throttle = fwdVal > 0 ? Math.min(1, fwdVal) : 0;
    mobileDriveInput.brake = fwdVal < 0 ? Math.min(1, -fwdVal) : 0;
    syncDriveActiveFlag();
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none touch-none">
      <div
        ref={baseRef}
        aria-label="Drive Joystick"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (ptrRef.current !== null) return;
          const rect = baseRef.current?.getBoundingClientRect();
          if (!rect) return;
          ptrRef.current = e.pointerId;
          originXRef.current = rect.left + rect.width * 0.5;
          originYRef.current = rect.top + rect.height * 0.5;
          setEngaged(true);
          safeCapture(e.currentTarget, e.pointerId);
          haptic(8);
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== ptrRef.current) return;
          e.preventDefault();
          e.stopPropagation();
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerId === ptrRef.current) {
            e.preventDefault();
            releaseJoy();
          }
        }}
        onPointerCancel={(e) => {
          if (e.pointerId === ptrRef.current) releaseJoy();
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === ptrRef.current) releaseJoy();
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative rounded-full border-2 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none ${
          engaged
            ? 'border-amber-400/80 bg-slate-950/75 shadow-[0_0_22px_rgba(245,158,11,0.3)]'
            : 'border-white/25 bg-slate-950/65 shadow-xl'
        }`}
        style={{ width: JOY_SIZE, height: JOY_SIZE, WebkitTapHighlightColor: 'transparent' }}
      >
        {/* Cardinal drive direction markers */}
        <span className="absolute top-2 text-[9px] font-bold tracking-wider text-emerald-300/80 pointer-events-none">
          RACE
        </span>
        <span className="absolute bottom-2 text-[9px] font-bold tracking-wider text-rose-300/80 pointer-events-none">
          REV
        </span>
        <span className="absolute left-2.5 text-[10px] font-bold text-white/45 pointer-events-none">
          ◀
        </span>
        <span className="absolute right-2.5 text-[10px] font-bold text-white/45 pointer-events-none">
          ▶
        </span>
        <div className="absolute inset-4 rounded-full border border-white/10 pointer-events-none" />

        {/* Thumb Stick Knob */}
        <div
          ref={knobRef}
          className={`rounded-full border-2 shadow-lg will-change-transform pointer-events-none flex items-center justify-center ${
            engaged
              ? 'bg-amber-400 border-amber-100 text-slate-950'
              : 'bg-slate-200/85 border-white text-slate-900'
          }`}
          style={{ width: JOY_KNOB, height: JOY_KNOB }}
        >
          <Gamepad2 className="w-5 h-5" />
        </div>
      </div>
      <span className="text-[10px] font-mono font-bold text-slate-200/85 bg-slate-950/75 border border-white/10 rounded px-2 py-0.5 pointer-events-none">
        STICK DRIVE
      </span>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Automotive Pedal Button (Hold-to-engage with zero stuck-pointer failsafes)
// -----------------------------------------------------------------------------
function PedalButton({
  label,
  subLabel,
  variant,
  heightClass,
  widthClass,
  onChange,
}: {
  label: string;
  subLabel: string;
  variant: 'race' | 'brake';
  heightClass: string;
  widthClass: string;
  onChange: (pressed: boolean) => void;
}) {
  const ptrRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [pressed, setPressed] = useState(false);

  const release = useCallback(() => {
    if (ptrRef.current !== null) {
      ptrRef.current = null;
      setPressed(false);
      onChangeRef.current(false);
    }
  }, []);

  useEffect(() => {
    const onWinUp = (e: PointerEvent) => {
      if (ptrRef.current === e.pointerId) release();
    };
    const onBlur = () => release();
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onBlur);
      release();
    };
  }, [release]);

  const isRace = variant === 'race';

  return (
    <button
      type="button"
      aria-label={`${label} Pedal`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (ptrRef.current !== null) return;
        ptrRef.current = e.pointerId;
        safeCapture(e.currentTarget, e.pointerId);
        haptic(10);
        setPressed(true);
        onChange(true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (ptrRef.current === e.pointerId) release();
      }}
      onPointerCancel={(e) => {
        if (ptrRef.current === e.pointerId) release();
      }}
      onLostPointerCapture={(e) => {
        if (ptrRef.current === e.pointerId) release();
      }}
      onContextMenu={(e) => e.preventDefault()}
      style={{ WebkitTapHighlightColor: 'transparent' }}
      className={`relative ${widthClass} ${heightClass} rounded-xl border-2 flex flex-col items-center justify-between py-2 px-1.5 select-none touch-none cursor-pointer transition-transform duration-75 overflow-hidden ${
        pressed
          ? isRace
            ? 'bg-emerald-500/90 border-emerald-200 text-slate-950 scale-[0.93] translate-y-1 shadow-[0_0_24px_rgba(16,185,129,0.55)]'
            : 'bg-rose-500/92 border-rose-200 text-white scale-[0.93] translate-y-1 shadow-[0_0_24px_rgba(244,63,94,0.55)]'
          : isRace
            ? 'bg-gradient-to-b from-slate-700/90 via-slate-800/92 to-slate-950/95 border-emerald-400/55 text-emerald-100 shadow-[0_8px_22px_rgba(0,0,0,0.6)]'
            : 'bg-gradient-to-b from-slate-700/90 via-slate-800/92 to-slate-950/95 border-rose-400/55 text-rose-100 shadow-[0_8px_22px_rgba(0,0,0,0.6)]'
      }`}
    >
      {/* Brushed Metallic Pedal Grip Ribs */}
      <div className="w-full flex flex-col gap-1.5 px-1.5 opacity-60 pointer-events-none">
        <span className={`h-1 rounded-full ${pressed ? 'bg-black/35' : 'bg-white/30'}`} />
        <span className={`h-1 rounded-full ${pressed ? 'bg-black/35' : 'bg-white/25'}`} />
        <span className={`h-1 rounded-full ${pressed ? 'bg-black/35' : 'bg-white/20'}`} />
      </div>

      {/* Label */}
      <div className="flex flex-col items-center leading-tight pointer-events-none">
        <span className="text-[11px] font-black tracking-wider uppercase">{label}</span>
        <span
          className={`text-[9px] font-mono font-bold tracking-tight ${
            pressed ? 'opacity-90' : isRace ? 'text-emerald-300/85' : 'text-rose-300/90'
          }`}
        >
          {subLabel}
        </span>
      </div>
    </button>
  );
}

// -----------------------------------------------------------------------------
// Compact Hold Action Button (Drift Handbrake / Nitro Boost)
// -----------------------------------------------------------------------------
function AuxDriveHoldButton({
  label,
  tone,
  icon,
  onChange,
}: {
  label: string;
  tone: 'amber' | 'cyan';
  icon: React.ReactNode;
  onChange: (pressed: boolean) => void;
}) {
  const ptrRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [pressed, setPressed] = useState(false);

  const release = useCallback(() => {
    if (ptrRef.current !== null) {
      ptrRef.current = null;
      setPressed(false);
      onChangeRef.current(false);
    }
  }, []);

  useEffect(() => {
    const onWinUp = (e: PointerEvent) => {
      if (ptrRef.current === e.pointerId) release();
    };
    const onBlur = () => release();
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onBlur);
      release();
    };
  }, [release]);

  const activeCls =
    tone === 'amber'
      ? 'bg-amber-400 text-slate-950 border-amber-100 scale-95 shadow-[0_0_16px_rgba(245,158,11,0.5)]'
      : 'bg-cyan-400 text-slate-950 border-cyan-100 scale-95 shadow-[0_0_16px_rgba(34,211,238,0.5)]';
  const idleCls =
    tone === 'amber'
      ? 'bg-slate-950/82 text-amber-200 border-amber-400/45 hover:bg-slate-900'
      : 'bg-slate-950/82 text-cyan-200 border-cyan-400/45 hover:bg-slate-900';

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (ptrRef.current !== null) return;
        ptrRef.current = e.pointerId;
        safeCapture(e.currentTarget, e.pointerId);
        haptic(10);
        setPressed(true);
        onChange(true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (ptrRef.current === e.pointerId) release();
      }}
      onPointerCancel={(e) => {
        if (ptrRef.current === e.pointerId) release();
      }}
      onLostPointerCapture={(e) => {
        if (ptrRef.current === e.pointerId) release();
      }}
      onContextMenu={(e) => e.preventDefault()}
      style={{ WebkitTapHighlightColor: 'transparent' }}
      className={`flex items-center justify-center gap-1 h-9 px-3 rounded-lg border text-[11px] font-extrabold tracking-wide uppercase select-none touch-none cursor-pointer transition-transform duration-75 whitespace-nowrap ${
        pressed ? activeCls : idleCls
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

// -----------------------------------------------------------------------------
// Main Driving Controls Overlay
// -----------------------------------------------------------------------------
export function DrivingControlsOverlay({
  visible,
  isCarPhysics,
  gear,
  speedKmh = 0,
}: DrivingControlsOverlayProps) {
  const [mode, setMode] = useState<DrivingControlMode>(loadDrivingControlMode);
  const [padHidden, setPadHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  const handleModeChange = (next: DrivingControlMode) => {
    resetMobileDriveInput();
    setMode(next);
    saveDrivingControlMode(next);
    setPadHidden(false);
    setMenuOpen(false);
    haptic(8);
  };

  // Close selector menu automatically when tapping anywhere outside
  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [menuOpen]);

  // Sync ownership flag with MobileControls so walking joystick never conflicts with driving pad
  useEffect(() => {
    if (!visible) {
      setMenuOpen(false);
      resetMobileDriveInput();
      return;
    }
    mobileDriveInput.ownsLeftSurface = !padHidden;
    return () => {
      resetMobileDriveInput();
    };
  }, [visible, padHidden, mode]);

  if (!visible) return null;

  const isReversing = gear === 0 || (speedKmh <= 1 && mobileDriveInput.brake > 0.05);
  const modeLabel =
    padHidden
      ? 'Pad Off'
      : mode === 'wheel'
        ? 'Wheel'
        : mode === 'buttons'
          ? 'Arrows'
          : 'Joystick';
  const ModeIcon =
    padHidden
      ? EyeOff
      : mode === 'wheel'
        ? Gauge
        : mode === 'buttons'
          ? MoveHorizontal
          : Gamepad2;

  return (
    <div className="fixed inset-0 z-[32] pointer-events-none select-none">
      {/* Discreet Corner Control Mode Trigger (Never blocks car or center viewport; auto-hides on selection) */}
      <div
        ref={menuWrapRef}
        className="pointer-events-auto fixed left-3"
        style={{
          top: 'calc(54px + env(safe-area-inset-top, 0px))',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          title="Change driving controls"
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#0d1626]/88 hover:bg-[#15243d] border border-white/15 text-slate-100 text-[11px] font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <ModeIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{modeLabel}</span>
          <ChevronDown
            className={`w-3 h-3 text-slate-400 transition-transform duration-150 ${
              menuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {menuOpen && (
          <div className="mt-1.5 w-44 rounded-xl bg-[#0d1626]/96 border border-white/15 shadow-2xl p-1 flex flex-col gap-0.5">
            {(
              [
                { id: 'wheel', label: 'Steering Wheel', icon: <Gauge className="w-3.5 h-3.5 shrink-0" /> },
                {
                  id: 'buttons',
                  label: 'Left / Right + Pedals',
                  icon: <MoveHorizontal className="w-3.5 h-3.5 shrink-0" />,
                },
                {
                  id: 'joystick',
                  label: 'Drive Joystick',
                  icon: <Gamepad2 className="w-3.5 h-3.5 shrink-0" />,
                },
              ] as Array<{ id: DrivingControlMode; label: string; icon: React.ReactNode }>
            ).map((opt) => {
              const active = mode === opt.id && !padHidden;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleModeChange(opt.id)}
                  className={`flex items-center justify-between gap-2 px-2.5 h-8 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {opt.icon}
                    <span>{opt.label}</span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}

            <div className="h-px bg-white/10 my-0.5" />

            <button
              type="button"
              onClick={() => {
                if (!padHidden) resetMobileDriveInput();
                setPadHidden((v) => !v);
                setMenuOpen(false);
              }}
              className="flex items-center gap-2 px-2.5 h-8 rounded-lg text-[11px] font-semibold text-slate-300 hover:bg-white/10 hover:text-white whitespace-nowrap cursor-pointer"
            >
              {padHidden ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
              <span>{padHidden ? 'Show Driving Pad' : 'Hide Driving Pad'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Driving Cockpit Controls (Left Steering + Right Pedals/Actions) */}
      {!padHidden && (
        <>
          {/* LEFT CORNER: Steering Wheel OR Left/Right Arrows OR Analog Drive Joystick */}
          <div
            className="pointer-events-auto fixed left-3 sm:left-5"
            style={{
              bottom: 'calc(22px + env(safe-area-inset-bottom, 0px))',
              paddingLeft: 'env(safe-area-inset-left, 0px)',
            }}
          >
            {mode === 'wheel' ? (
              <SteeringWheelControl />
            ) : mode === 'buttons' ? (
              <SteerArrowsControl />
            ) : (
              <DriveJoystickControl />
            )}
          </div>

          {/* RIGHT CORNER: Drift + Nitro + Brake/Rev & Race Pedals */}
          <div
            className="pointer-events-auto fixed right-3 sm:right-5 flex flex-col items-end gap-2.5"
            style={{
              bottom: 'calc(22px + env(safe-area-inset-bottom, 0px))',
              paddingRight: 'env(safe-area-inset-right, 0px)',
            }}
          >
            {/* Aux Row: Drift (Handbrake) & Nitro (Boost) */}
            <div className="flex items-center gap-2">
              {isCarPhysics && (
                <AuxDriveHoldButton
                  label="Drift"
                  tone="amber"
                  icon={<Octagon className="w-3.5 h-3.5 shrink-0" />}
                  onChange={(pressed) => {
                    mobileDriveInput.handbrake = pressed;
                    syncDriveActiveFlag();
                  }}
                />
              )}
              <AuxDriveHoldButton
                label="Nitro"
                tone="cyan"
                icon={<Flame className="w-3.5 h-3.5 shrink-0" />}
                onChange={(pressed) => {
                  mobileDriveInput.boost = pressed;
                  syncDriveActiveFlag();
                }}
              />
            </div>

            {/* Real Car Pedals Row (Shown in Wheel & Left/Right Arrow Modes!) */}
            {mode !== 'joystick' && (
              <div className="flex items-end gap-2.5">
                <PedalButton
                  label={isReversing ? 'REV' : 'BRAKE'}
                  subLabel={isReversing ? 'Back (R)' : 'Brake / Back'}
                  variant="brake"
                  widthClass="w-[74px] sm:w-[84px]"
                  heightClass="h-[82px] sm:h-[92px]"
                  onChange={(pressed) => {
                    mobileDriveInput.brake = pressed ? 1 : 0;
                    syncDriveActiveFlag();
                  }}
                />
                <PedalButton
                  label="RACE"
                  subLabel="Gas"
                  variant="race"
                  widthClass="w-[66px] sm:w-[74px]"
                  heightClass="h-[112px] sm:h-[124px]"
                  onChange={(pressed) => {
                    mobileDriveInput.throttle = pressed ? 1 : 0;
                    syncDriveActiveFlag();
                  }}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
