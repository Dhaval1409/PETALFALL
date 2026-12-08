import type { SpellElement } from '../types/spellbound';

/**
 * Pure procedural Web Audio API synthesizer for SPELLBOUND — THE VOICE OF MAGIC.
 * Zero external audio assets; generates distinct elemental cast, shield, counter,
 * Spell Clash beam hum, and victory fanfare effects.
 */
export class SpellboundAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playSpellCast(element: SpellElement, isUltimate: boolean, isCombo: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const baseFreqByElement: Record<SpellElement, number> = {
      fire: 190,
      lightning: 760,
      ice: 980,
      earth: 92,
      shadow: 155,
      water: 340,
      wind: 520,
      arcane: 440,
      light: 660,
    };

    const freq = baseFreqByElement[element] ?? 360;
    const dur = isUltimate ? 0.85 : isCombo ? 0.55 : 0.28;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type =
      element === 'lightning'
        ? 'sawtooth'
        : element === 'earth' || element === 'shadow'
          ? 'triangle'
          : element === 'fire'
            ? 'sawtooth'
            : 'sine';

    osc.frequency.setValueAtTime(freq, now);
    if (element === 'lightning') {
      osc.frequency.exponentialRampToValueAtTime(freq * 1.9, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(140, now + dur);
    } else if (element === 'fire' || element === 'earth') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(48, freq * 0.45), now + dur);
    } else {
      osc.frequency.exponentialRampToValueAtTime(freq * 1.42, now + dur);
    }

    const peak = isUltimate ? 0.16 : isCombo ? 0.13 : 0.09;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Harmonic shimmer for combos & ultimates
    if (isCombo || isUltimate) {
      const chord = isUltimate ? [freq * 0.5, freq * 1.5, freq * 2.0] : [freq * 1.25, freq * 1.5];
      for (const f of chord) {
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(f, now);
        sub.frequency.exponentialRampToValueAtTime(f * 1.08, now + dur);
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.linearRampToValueAtTime(0.06, now + 0.04);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        sub.connect(subGain);
        subGain.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + dur + 0.02);
      }
    }
  }

  public playImpact(heavy: boolean, blocked: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (blocked) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(heavy ? 120 : 165, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + (heavy ? 0.45 : 0.22));
      gain.gain.setValueAtTime(heavy ? 0.18 : 0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.48 : 0.24));
    }
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.5 : 0.25));
  }

  public playCounterChime(perfect: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = perfect ? [587.33, 880, 1174.66] : [523.25, 659.25];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playClashStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const f of [110, 220, 330, 440]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 1.25, now + 0.55);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.62);
    }
  }

  public playRoundFanfare(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = victory ? [440, 554.37, 659.25, 880] : [392, 349.23, 311.13, 261.63];
    seq.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
