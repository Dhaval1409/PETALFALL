/**
 * Shared Zero-GC Mobile Touch & On-Screen Driving Input Bus for PETALFALL
 *
 * Keeps high-frequency touch movement (dynamic left joystick), right-half
 * camera drag, and automotive driving controls (Steering Wheel, Left/Right
 * Arrows + Race/Brake Pedals, Drive Joystick) completely out of React state
 * so 60–120Hz pointer moves produce ZERO React re-renders and ZERO GC spikes.
 */

export type DrivingControlMode = 'wheel' | 'buttons' | 'joystick';

const DRIVING_MODE_STORAGE_KEY = 'petalfall-driving-control-mode-v1';

export function loadDrivingControlMode(): DrivingControlMode {
  if (typeof window === 'undefined') return 'wheel';
  try {
    const raw = window.localStorage.getItem(DRIVING_MODE_STORAGE_KEY);
    if (raw === 'wheel' || raw === 'buttons' || raw === 'joystick') return raw;
  } catch {
    // ignore storage restrictions
  }
  return 'wheel';
}

export function saveDrivingControlMode(mode: DrivingControlMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRIVING_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage restrictions
  }
}

export interface MobileInputState {
  /** Normalized analog horizontal move: -1 (left) .. +1 (right) */
  moveX: number;
  /** Normalized analog forward/back move: -1 (back) .. +1 (forward) */
  moveY: number;
  /** True while dynamic joystick is pushed past the sprint threshold */
  sprinting: boolean;
  /** True while the dynamic left movement pointer is currently held */
  active: boolean;
  /** Accumulated horizontal right-half touch drag in CSS pixels (consumed each frame) */
  lookDeltaX: number;
  /** Accumulated vertical right-half touch drag in CSS pixels (consumed each frame) */
  lookDeltaY: number;
}

export interface MobileDriveInputState {
  /** True while any on-screen driving control is actively held */
  active: boolean;
  /** Analog gas / race pedal: 0..1 */
  throttle: number;
  /** Analog brake / reverse pedal: 0..1 */
  brake: number;
  /** Analog steering: -1 (right) .. +1 (left), matching RealisticCarPhysics */
  steer: number;
  /** True while Drift / Handbrake button is held */
  handbrake: boolean;
  /** True while Nitro / Boost button is held */
  boost: boolean;
  /** True while on-screen driving pad owns the lower-left touch area (suppresses walking joystick) */
  ownsLeftSurface: boolean;
  /** Current live steer feedback written by physics (-1 right .. +1 left) for keyboard wheel reflection */
  liveSteerFeedback: number;
}

export const mobileInput: MobileInputState = {
  moveX: 0,
  moveY: 0,
  sprinting: false,
  active: false,
  lookDeltaX: 0,
  lookDeltaY: 0,
};

export const mobileDriveInput: MobileDriveInputState = {
  active: false,
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  boost: false,
  ownsLeftSurface: false,
  liveSteerFeedback: 0,
};

/** Immediately zeroes movement vector (prevents stuck movement on cancel/blur/unmount). */
export function resetMobileMove(): void {
  mobileInput.moveX = 0;
  mobileInput.moveY = 0;
  mobileInput.sprinting = false;
  mobileInput.active = false;
}

/** Immediately zeroes pending look deltas. */
export function resetMobileLook(): void {
  mobileInput.lookDeltaX = 0;
  mobileInput.lookDeltaY = 0;
}

/** Immediately zeroes all on-screen driving controls (prevents stuck throttle/brake/steer). */
export function resetMobileDriveInput(): void {
  mobileDriveInput.active = false;
  mobileDriveInput.throttle = 0;
  mobileDriveInput.brake = 0;
  mobileDriveInput.steer = 0;
  mobileDriveInput.handbrake = false;
  mobileDriveInput.boost = false;
  mobileDriveInput.ownsLeftSurface = false;
  mobileDriveInput.liveSteerFeedback = 0;
}

/** Resets all mobile touch & driving input channels. */
export function resetMobileInput(): void {
  resetMobileMove();
  resetMobileLook();
  resetMobileDriveInput();
}

/**
 * Maps user Camera Sensitivity slider (0%..100%, default 50%) to a smooth multiplier:
 * - 0%   -> 0.00x (locked/zero rotation)
 * - 25%  -> 0.50x (Low preset: steady long-range tracking)
 * - 50%  -> 1.00x (Medium preset: balanced default)
 * - 80%  -> 1.72x (High preset: fast flick turns)
 * - 100% -> 2.20x (Max snap speed)
 */
export function computeCameraSensitivityScale(sensitivityPct: number): number {
  const pct = Number.isFinite(sensitivityPct)
    ? Math.max(0, Math.min(100, sensitivityPct))
    : 50;
  if (pct <= 0) return 0;
  if (pct <= 50) return pct / 50;
  return 1 + ((pct - 50) / 50) * 1.2;
}

const BASE_TOUCH_RAD_PER_PX = 0.0048;

/** Radians rotated per CSS pixel of right-half finger drag. */
export function computeTouchSensitivityRad(
  sensitivityPct: number,
  scopeMultiplier = 1,
): number {
  return BASE_TOUCH_RAD_PER_PX * computeCameraSensitivityScale(sensitivityPct) * scopeMultiplier;
}
