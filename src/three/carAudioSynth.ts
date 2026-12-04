/**
 * Zero-dependency Web Audio procedural car engine, turbo whine, upshift blow-off valve,
 * and tire drift screech synthesizer.
 * - 'gtr': Smooth high-revving RB26 twin-turbo inline-6 + spool whine + BOV flutter
 * - 'mustang': Deep throaty V8 muscle rumble + supercharger whine
 */
export class CarAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscTurbo: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Tire screech noise chain
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  private muted = false;
  private started = false;
  private disposed = false;

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.24, this.ctx.currentTime, 0.04);
    }
  }

  private ensureStarted(): boolean {
    if (this.disposed) return false;
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return true;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.24;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Engine harmonic oscillator chain through warm lowpass exhaust filter
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 340;
      engFilter.Q.value = 3.2;

      const engGain = ctx.createGain();
      engGain.gain.value = 0.0001;
      engFilter.connect(engGain);
      engGain.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 64;
      osc1.connect(engFilter);
      osc1.start();

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = 32;
      oscSub.connect(engFilter);
      oscSub.start();

      // Turbo / Supercharger spool whistle
      const oscTurbo = ctx.createOscillator();
      oscTurbo.type = 'sine';
      oscTurbo.frequency.value = 950;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0.0001;
      oscTurbo.connect(turboGain);
      turboGain.connect(master);
      oscTurbo.start();

      // Tire drift screech (looping white noise -> tight resonant bandpass)
      const noiseLen = ctx.sampleRate * 1.5;
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1480;
      screechFilter.Q.value = 8.5;

      const screechGain = ctx.createGain();
      screechGain.gain.value = 0.0001;
      noiseSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      noiseSrc.start();

      this.engineFilter = engFilter;
      this.engineGain = engGain;
      this.oscPrimary = osc1;
      this.oscSub = oscSub;
      this.oscTurbo = oscTurbo;
      this.turboGain = turboGain;
      this.screechFilter = screechFilter;
      this.screechGain = screechGain;
      this.started = true;
      return true;
    } catch {
      return false;
    }
  }

  public update(
    active: boolean,
    profile: 'gtr' | 'mustang' | 'apex',
    rpm: number,
    throttle: number,
    boosting: boolean,
    driftIntensity: number,
    justShiftedUp: boolean,
  ): void {
    if (!active) {
      if (this.started && this.ctx && this.engineGain && this.turboGain && this.screechGain) {
        const t = this.ctx.currentTime;
        this.engineGain.gain.setTargetAtTime(0.0001, t, 0.06);
        this.turboGain.gain.setTargetAtTime(0.0001, t, 0.06);
        this.screechGain.gain.setTargetAtTime(0.0001, t, 0.05);
      }
      return;
    }
    if (this.muted) return;
    if (!this.ensureStarted() || !this.ctx) return;

    const t = this.ctx.currentTime;
    const isMustang = profile === 'mustang';
    const isGtr = profile === 'gtr';

    // RB26 Inline-6 revs higher & smoother; Muscle V8 rumbles deeper & punchier
    const baseHz = isMustang ? 38 : isGtr ? 54 : 62;
    const spanHz = isMustang ? 132 : isGtr ? 195 : 220;
    const primaryHz = baseHz + rpm * spanHz;
    const subRatio = isMustang ? 0.5 : 0.75; // V8 heavy sub-octave rumble vs I6 fifth harmony

    this.oscPrimary!.frequency.setTargetAtTime(primaryHz, t, 0.04);
    this.oscSub!.frequency.setTargetAtTime(primaryHz * subRatio, t, 0.04);

    // Exhaust filter opens up aggressively under throttle & boost
    const filterFreq = (isMustang ? 210 : 320) + rpm * (isMustang ? 620 : 940) + throttle * 380 + (boosting ? 420 : 0);
    this.engineFilter!.frequency.setTargetAtTime(filterFreq, t, 0.045);

    const engVol = 0.09 + rpm * 0.14 + throttle * 0.09 + (boosting ? 0.07 : 0);
    this.engineGain!.gain.setTargetAtTime(engVol, t, 0.05);

    // Turbo / Supercharger whine on high RPM / boost
    const turboFreq = (isMustang ? 820 : 1280) + rpm * (isMustang ? 980 : 1650) + (boosting ? 550 : 0);
    const turboVol = (boosting ? 0.055 : Math.max(0, rpm - 0.5) * 0.032) * (0.4 + throttle * 0.6);
    this.oscTurbo!.frequency.setTargetAtTime(turboFreq, t, 0.05);
    this.turboGain!.gain.setTargetAtTime(turboVol, t, 0.06);

    // Tire screech during drift or launch burnout
    const screechVol = driftIntensity > 0.14 ? Math.min(0.20, (driftIntensity - 0.12) * 0.24) : 0.0001;
    this.screechFilter!.frequency.setTargetAtTime(1250 + driftIntensity * 540, t, 0.04);
    this.screechGain!.gain.setTargetAtTime(screechVol, t, 0.04);

    // Crisp exhaust crackle / turbo blow-off flutter on gear upshift!
    if (justShiftedUp && !this.muted) {
      this.playUpshiftPop(isGtr);
    }
  }

  private playUpshiftPop(isTurboFlutter: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isTurboFlutter ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isTurboFlutter ? 1420 : 145, t);
    osc.frequency.exponentialRampToValueAtTime(isTurboFlutter ? 520 : 48, t + 0.11);
    gain.gain.setValueAtTime(isTurboFlutter ? 0.11 : 0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.oscPrimary?.stop();
      this.oscSub?.stop();
      this.oscTurbo?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // ignore cleanup errors
    }
    this.ctx = null;
    this.started = false;
  }
}
