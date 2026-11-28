/**
 * Zero-GC Adaptive Dynamic Resolution & Frame Pacing Controller.
 *
 * Keeps mobile & desktop gameplay ultra-smooth (up to 240Hz native refresh)
 * even across multi-hour TDM, Hospital PVP, and Sakura Village sessions by:
 *   1. Tracking a smoothed frame-time EMA with zero heap allocations.
 *   2. Gently scaling internal WebGL pixel ratio down if a phone thermally
 *      throttles after long play, then recovering cleanly once headroom returns.
 *   3. Enforcing user-selected FPS caps (30 / 60 / 90 / 120) while leaving
 *      240 completely uncapped at the display's native refresh rate.
 */
import type { FpsLimit } from '../types/graphics';

export class AdaptivePerfController {
  private readonly isMobile: boolean;
  private readonly minScale: number;
  private frameMsEma = 16.6;
  private drsScale = 1.0;
  private lowAccumSec = 0;
  private highAccumSec = 0;
  private lastRenderMs = 0;

  constructor(isMobile: boolean) {
    this.isMobile = isMobile;
    this.minScale = isMobile ? 0.62 : 0.72;
  }

  /**
   * Returns true if this rAF tick should be skipped to honor a lower FPS cap.
   * At 240 (Max / Uncapped), NEVER skips a frame — runs at full native Hz.
   */
  public shouldSkipFrame(nowMs: number, fpsLimit: FpsLimit, isSoftwareGl = false): boolean {
    if (isSoftwareGl || fpsLimit >= 240) {
      this.lastRenderMs = nowMs;
      return false;
    }
    const minFrameMs = 1000 / fpsLimit - 1.25;
    if (nowMs - this.lastRenderMs < minFrameMs) {
      return true;
    }
    this.lastRenderMs = nowMs;
    return false;
  }

  /**
   * Feed raw frame delta (ms) to update thermal/load adaptive resolution scale.
   * Returns true ONLY when the internal resolution scale stepped (caller should sync DPR).
   */
  public recordFrame(rawFrameMs: number, fpsLimit: FpsLimit, enabled: boolean): boolean {
    if (!enabled) {
      if (this.drsScale !== 1.0) {
        this.drsScale = 1.0;
        this.lowAccumSec = 0;
        this.highAccumSec = 0;
        return true;
      }
      return false;
    }

    // Clamp outlier spikes (e.g., returning from background tab)
    const clampedMs = Math.min(80, Math.max(2, rawFrameMs));
    this.frameMsEma += (clampedMs - this.frameMsEma) * 0.08;

    const dtSec = clampedMs * 0.001;
    // Target smooth frame budget: ~16.6ms (60fps floor) on mobile or user's chosen cap
    const targetBudgetMs =
      fpsLimit <= 30
        ? 33.3
        : fpsLimit <= 60
          ? 17.5
          : this.isMobile
            ? 17.2
            : 12.5;

    // Sustained slow frames -> step resolution down gently to stay silky & cool
    if (this.frameMsEma > targetBudgetMs * 1.2) {
      this.lowAccumSec += dtSec;
      this.highAccumSec = 0;
      if (this.lowAccumSec >= 1.35 && this.drsScale > this.minScale + 0.005) {
        this.lowAccumSec = 0;
        this.drsScale = Math.max(this.minScale, Math.round((this.drsScale - 0.07) * 100) / 100);
        return true;
      }
    } else if (this.frameMsEma < targetBudgetMs * 0.82) {
      // Plentiful GPU headroom -> gently restore clarity
      this.highAccumSec += dtSec;
      this.lowAccumSec = 0;
      if (this.highAccumSec >= 3.2 && this.drsScale < 0.995) {
        this.highAccumSec = 0;
        this.drsScale = Math.min(1.0, Math.round((this.drsScale + 0.05) * 100) / 100);
        return true;
      }
    } else {
      this.lowAccumSec = Math.max(0, this.lowAccumSec - dtSec * 0.5);
      this.highAccumSec = Math.max(0, this.highAccumSec - dtSec * 0.5);
    }

    return false;
  }

  public getScale(): number {
    return this.drsScale;
  }

  public reset(): void {
    this.frameMsEma = 16.6;
    this.drsScale = 1.0;
    this.lowAccumSec = 0;
    this.highAccumSec = 0;
  }
}
