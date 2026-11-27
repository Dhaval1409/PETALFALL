/**
 * 100% Procedural Web Audio Combat Sound Synthesizer (zero external audio files).
 * Produces crisp futuristic weapon shots, metallic scissor snips, hit markers,
 * reloads, jump/slide foley, and Surge Nova bursts.
 */
export class CombatAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  /** Surge Gun: punchy high-rate plasma assault rifle burst */
  public playSurgeGunShot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy electric chirp transient
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680 + Math.random() * 60, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.085);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Crisp mechanical crack noise burst
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'highpass';
      nf.frequency.value = 1200;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.06);
    }
  }

  /** Big Surge Blaster: thunderous electromagnetic rail-sniper crack + deep bass punch */
  public playSurgeBlasterShot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep sub-bass electromagnetic thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(195, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.38);

    // High-voltage rail whine sweep
    const rail = ctx.createOscillator();
    const railGain = ctx.createGain();
    rail.type = 'sawtooth';
    rail.frequency.setValueAtTime(1950, now);
    rail.frequency.exponentialRampToValueAtTime(240, now + 0.24);
    railGain.gain.setValueAtTime(0.16, now);
    railGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    rail.connect(railGain);
    railGain.connect(ctx.destination);
    rail.start(now);
    rail.stop(now + 0.28);

    // Supersonic crack tail
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(2200, now);
      nf.frequency.exponentialRampToValueAtTime(420, now + 0.25);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.28);
    }
  }

  /** Combat Scissors: sharp metallic SHING-SNIP blade clash + blade whoosh */
  public playScissorsSnip(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Metallic dual-blade ring harmonics
    const freqs = heavy ? [1680, 2740, 4120] : [2150, 3420, 5100];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], now + 0.03);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.86, now + (heavy ? 0.26 : 0.16));
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(heavy ? 0.1 : 0.075, now + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.28 : 0.17));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // Air slash whoosh
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(650, now);
      nf.frequency.exponentialRampToValueAtTime(2800, now + 0.06);
      nf.frequency.exponentialRampToValueAtTime(900, now + 0.16);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.18);
    }
  }

  public playHitMarker(type: 'body' | 'head' | 'kill') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type === 'body' ? 'triangle' : 'sine';
    const baseFreq = type === 'kill' ? 1240 : type === 'head' ? 1560 : 880;
    osc.frequency.setValueAtTime(baseFreq, now);
    if (type === 'kill') {
      osc.frequency.setValueAtTime(1680, now + 0.055);
    }
    g.gain.setValueAtTime(type === 'body' ? 0.12 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (type === 'kill' ? 0.18 : 0.075));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playSlideWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(920, now);
    f.frequency.exponentialRampToValueAtTime(280, now + 0.38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    n.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    n.start(now);
    n.stop(now + 0.42);
  }

  public playJump(isPad = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isPad ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isPad ? 220 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(isPad ? 880 : 390, now + (isPad ? 0.24 : 0.12));
    g.gain.setValueAtTime(isPad ? 0.14 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isPad ? 0.26 : 0.14));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playReloadClick() {
    this.playReloadStage('in');
  }

  /** Multi-stage mechanical reload clicks synced to eject / insert / bolt-rack stages */
  public playReloadStage(stage: 'out' | 'in' | 'rack') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = stage === 'rack' ? 'sawtooth' : 'square';

    if (stage === 'out') {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.09);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (stage === 'in') {
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.setValueAtTime(780, now + 0.045);
      g.gain.setValueAtTime(0.095, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      // Crisp metallic bolt-rack / rail-charge cycle
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(1250, now + 0.08);
      osc.frequency.setValueAtTime(860, now + 0.1);
      g.gain.setValueAtTime(0.085, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  }

  /** Tactile holster-to-draw weapon switch audio */
  public playWeaponSwitch(isMelee = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(isMelee ? 1600 : 750, now);
      f.frequency.exponentialRampToValueAtTime(isMelee ? 3600 : 1850, now + 0.14);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.09, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      n.connect(f);
      f.connect(ng);
      ng.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.17);
    }

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isMelee ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(isMelee ? 1850 : 410, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(isMelee ? 2650 : 690, now + 0.18);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playSurgeAbility() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.45);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
