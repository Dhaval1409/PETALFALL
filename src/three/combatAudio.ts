/**
 * Realistic Ballistic Web Audio Combat Sound Engine (zero external network fetches).
 * Pre-renders studio-grade multi-layer ballistic firearm AudioBuffers using Friedlander
 * muzzle shockwaves, asymmetric microphone-capsule soft-clipping, steel bolt mechanics,
 * brass casing foley, and stereo concrete/courtyard convolution reverb.
 */
export class CombatAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private arShotBuffers: AudioBuffer[] = [];
  private sniperShotBuffers: AudioBuffer[] = [];
  private lastArIdx = -1;
  private lastSniperIdx = -1;
  private muted = false;
  private horrorDroneGain: GainNode | null = null;
  private horrorDroneOscs: OscillatorNode[] = [];
  private horrorWindSrc: AudioBufferSourceNode | null = null;
  private horrorActive = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.masterGain && this.ctx) {
      this.initAudioGraph(this.ctx);
    }
    return this.ctx;
  }

  private initAudioGraph(ctx: AudioContext) {
    // Master glue compressor prevents clipping during full-auto sprays & loud sniper blasts
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 7;
    comp.attack.value = 0.001;
    comp.release.value = 0.14;

    const master = ctx.createGain();
    master.gain.value = 0.94;

    comp.connect(master);
    master.connect(ctx.destination);

    // Stereo Hospital Corridor + Open Courtyard Acoustic Impulse Response (1.35s)
    const rev = ctx.createConvolver();
    rev.buffer = this.buildGunshotReverbIR(ctx, 1.35);
    const revGain = ctx.createGain();
    revGain.gain.value = 0.65;
    rev.connect(revGain);
    revGain.connect(comp);

    this.compressor = comp;
    this.masterGain = master;
    this.reverbNode = rev;

    // Shared broadband noise buffer for foley, slides, and blade air slashes
    const noiseLen = Math.floor(ctx.sampleRate * 0.6);
    const nBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = nBuf;

    // Pre-bake 4 realistic 5.56mm tactical AR variations & 3 heavy .338 bolt-action Sniper variations
    this.arShotBuffers = [
      this.buildArShotBuffer(ctx, 0.96, 1.0),
      this.buildArShotBuffer(ctx, 1.01, 0.94),
      this.buildArShotBuffer(ctx, 0.99, 1.06),
      this.buildArShotBuffer(ctx, 1.04, 0.97),
    ];
    this.sniperShotBuffers = [
      this.buildSniperShotBuffer(ctx, 0.98),
      this.buildSniperShotBuffer(ctx, 1.02),
      this.buildSniperShotBuffer(ctx, 0.95),
    ];
  }

  /** Physically modeled stereo early reflections + naturally darkening diffuse acoustic tail */
  private buildGunshotReverbIR(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * durationSec);
    const ir = ctx.createBuffer(2, len, sr);
    const chL = ir.getChannelData(0);
    const chR = ir.getChannelData(1);

    // Concrete wall & courtyard early slapback taps (seconds, left gain, right gain)
    const taps: Array<[number, number, number]> = [
      [0.015, 0.42, 0.28],
      [0.027, 0.24, 0.39],
      [0.044, 0.33, 0.21],
      [0.068, 0.19, 0.28],
      [0.097, 0.22, 0.17],
      [0.138, 0.15, 0.19],
      [0.195, 0.11, 0.13],
      [0.275, 0.08, 0.09],
    ];
    for (let t = 0; t < taps.length; t++) {
      const idx = Math.floor(taps[t][0] * sr);
      if (idx + 64 < len) {
        for (let k = 0; k < 40; k++) {
          const env = Math.exp(-k / 11);
          const n = (Math.random() * 2 - 1) * env;
          chL[idx + k] += n * taps[t][1];
          chR[idx + k] += (Math.random() * 2 - 1) * env * taps[t][2];
        }
      }
    }

    // Smooth low-pass filtered diffuse decay (high frequencies absorb faster in air/concrete)
    let lpL = 0;
    let lpR = 0;
    for (let i = 0; i < len; i++) {
      const time = i / sr;
      const env = Math.exp(-time * 3.1) * (1 - Math.exp(-time * 60));
      const alpha = Math.max(0.06, 0.45 * Math.exp(-time * 2.4));
      const rawL = (Math.random() * 2 - 1) * env;
      const rawR = (Math.random() * 2 - 1) * env;
      lpL += alpha * (rawL - lpL);
      lpR += alpha * (rawR - lpR);
      chL[i] += lpL * 0.45;
      chR[i] += lpR * 0.45;
    }

    return ir;
  }

  /** Asymmetric analog microphone capsule soft-clipper (critical for real firearm punch) */
  private softClip(x: number, drive: number): number {
    const d = x * drive;
    // Slight asymmetry mimics condenser/dynamic mic diaphragm compression on muzzle blasts
    return Math.tanh(d + 0.08 * d * d) / Math.tanh(drive * 0.85);
  }

  /**
   * Pre-bake a realistic 5.56mm tactical Assault Rifle gunshot (M4A1 / SCAR style):
   * - Sub-millisecond Friedlander N-wave muzzle shockwave
   * - Broadband supersonic crack + explosive mid-band gunpowder bark
   * - Tight sub-chest recoil thump (zero laser pitch sweep!)
   * - Crisp steel bolt-carrier clack + subtle brass shell casing tink on floor
   */
  private buildArShotBuffer(ctx: AudioContext, toneScale: number, crackScale: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const duration = 0.38;
    const len = Math.floor(sr * duration);
    const buf = ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);

    // One-pole filter state variables for spectral shaping
    let bodyLpL = 0;
    let bodyLpR = 0;
    let crackHpPrevL = 0;
    let crackHpPrevR = 0;
    let tailLpL = 0;
    let tailLpR = 0;

    // Subtle brass casing drop timings (randomized per variation)
    const brassT1 = 0.175 + Math.random() * 0.055;
    const brassT2 = brassT1 + 0.065 + Math.random() * 0.03;
    const brassF1 = (6900 + Math.random() * 900) * toneScale;
    const brassF2 = brassF1 * 1.37;

    for (let i = 0; i < len; i++) {
      const t = i / sr;

      // 1. Friedlander Muzzle Pressure N-Wave (0..5ms): sharp positive impulse + brief negative dip
      const nWaveT = t / 0.0024;
      const nWave = nWaveT < 6 ? (1 - nWaveT) * Math.exp(-nWaveT * 1.35) * 1.15 : 0;

      // 2. White noise sources (decorrelated stereo for natural spatial width)
      const wL = Math.random() * 2 - 1;
      const wR = Math.random() * 2 - 1;

      // High-passed supersonic crack (0..28ms)
      const hpL = wL - crackHpPrevL * 0.72;
      const hpR = wR - crackHpPrevR * 0.72;
      crackHpPrevL = wL;
      crackHpPrevR = wR;
      const crackEnv = Math.exp(-t / 0.0115) * (1 - Math.exp(-t / 0.00025));

      // Explosive gunpowder bark mid-body (0..85ms, ~250Hz..1600Hz)
      const bodyAlpha = 0.26 * toneScale;
      bodyLpL += bodyAlpha * (wL - bodyLpL);
      bodyLpR += bodyAlpha * (wR - bodyLpR);
      const bodyEnv = Math.exp(-t / 0.031) * (1 - Math.exp(-t / 0.0004));

      // Low-mid expanding gas tail (0..180ms)
      tailLpL += 0.075 * (wL - tailLpL);
      tailLpR += 0.075 * (wR - tailLpR);
      const tailEnv = Math.exp(-t / 0.078) * (1 - Math.exp(-t / 0.004));

      // 3. Chest-thump membrane punch (45ms ultra-fast damped thump, no audible musical pitch)
      const thumpPhase = 2 * Math.PI * (122 * t - 26 * (1 - Math.exp(-t / 0.018)) * 0.045);
      const thump = Math.sin(thumpPhase * toneScale) * Math.exp(-t / 0.019) * 0.62;

      // 4. Mechanical steel bolt-carrier clack (instantaneous snap at 5ms & return click at 32ms)
      let mech = 0;
      if (t >= 0.004 && t < 0.022) {
        const mt = t - 0.004;
        const mEnv = Math.exp(-mt / 0.0038);
        mech +=
          (Math.sin(2 * Math.PI * 2450 * mt) * 0.5 +
            Math.sin(2 * Math.PI * 4180 * mt) * 0.35 +
            wL * 0.45) *
          mEnv *
          0.34;
      }
      if (t >= 0.031 && t < 0.052) {
        const mt = t - 0.031;
        const mEnv = Math.exp(-mt / 0.0042);
        mech +=
          (Math.sin(2 * Math.PI * 3150 * mt) * 0.45 +
            Math.sin(2 * Math.PI * 5250 * mt) * 0.3 +
            wR * 0.35) *
          mEnv *
          0.22;
      }

      // 5. Subtle brass shell casing bouncing on floor
      let brass = 0;
      if (t >= brassT1 && t < brassT1 + 0.045) {
        const bt = t - brassT1;
        brass += (Math.sin(2 * Math.PI * brassF1 * bt) + 0.6 * Math.sin(2 * Math.PI * brassF2 * bt)) * Math.exp(-bt / 0.012) * 0.028;
      }
      if (t >= brassT2 && t < brassT2 + 0.035) {
        const bt = t - brassT2;
        brass += (Math.sin(2 * Math.PI * (brassF1 * 1.03) * bt) + 0.5 * Math.sin(2 * Math.PI * (brassF2 * 0.98) * bt)) * Math.exp(-bt / 0.009) * 0.018;
      }

      const rawL =
        nWave +
        hpL * crackEnv * 0.95 * crackScale +
        bodyLpL * bodyEnv * 1.9 +
        tailLpL * tailEnv * 0.95 +
        thump +
        mech +
        brass * 0.65;

      const rawR =
        nWave +
        hpR * crackEnv * 0.95 * crackScale +
        bodyLpR * bodyEnv * 1.9 +
        tailLpR * tailEnv * 0.95 +
        thump +
        mech * 0.92 +
        brass * 1.15;

      // Drive through asymmetric microphone saturation for genuine explosive crack
      L[i] = this.softClip(rawL, 2.35) * 0.86;
      R[i] = this.softClip(rawR, 2.35) * 0.86;
    }

    return buf;
  }

  /**
   * Pre-bake a thunderous heavy .338 Lapua / AWM Bolt-Action Sniper Rifle shot:
   * - Massive cannon-grade Friedlander shockwave & supersonic whip crack
   * - Deep rolling propellant roar & chest-shaking sub kick
   * - Built-in stereo canyon/corridor slapback echoes
   * - Authentic 3-part metallic bolt-action cycle (lift -> pull/eject -> push/lock) at 0.34s..0.76s
   */
  private buildSniperShotBuffer(ctx: AudioContext, toneScale: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const duration = 1.18;
    const len = Math.floor(sr * duration);
    const buf = ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);

    let midLpL = 0;
    let midLpR = 0;
    let lowLpL = 0;
    let lowLpR = 0;
    let crackPrevL = 0;
    let crackPrevR = 0;
    let boltPrev = 0;

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const wL = Math.random() * 2 - 1;
      const wR = Math.random() * 2 - 1;

      // 1. Heavy Friedlander Shockwave Blast (0..10ms)
      const nWaveT = t / 0.0046;
      const nWave = nWaveT < 7 ? (1 - nWaveT) * Math.exp(-nWaveT * 1.15) * 1.65 : 0;

      // 2. Blistering Supersonic Whip Crack (0..55ms)
      const hpL = wL - crackPrevL * 0.78;
      const hpR = wR - crackPrevR * 0.78;
      crackPrevL = wL;
      crackPrevR = wR;
      const crackEnv = Math.exp(-t / 0.024) * (1 - Math.exp(-t / 0.0002));

      // 3. Heavy Gunpowder Roar (0..260ms)
      midLpL += 0.22 * (wL - midLpL);
      midLpR += 0.22 * (wR - midLpR);
      const midEnv = Math.exp(-t / 0.072) * (1 - Math.exp(-t / 0.0005));

      // 4. Deep Cannon Low-End Rumble & Rolling Thunder Tail (0..780ms)
      lowLpL += 0.055 * (wL - lowLpL);
      lowLpR += 0.055 * (wR - lowLpR);
      const lowEnv = Math.exp(-t / 0.24) * (1 - Math.exp(-t / 0.003));

      // Sub chest-kick membrane (ultra-punchy 85ms drop, zero synth beep tail)
      const subPhase = 2 * Math.PI * (96 * t - 30 * (1 - Math.exp(-t / 0.035)) * 0.06);
      const subKick = Math.sin(subPhase * toneScale) * Math.exp(-t / 0.048) * 1.05;

      // 5. Built-in outdoor/building slapback reflection bumps (62ms, 145ms, 240ms)
      let slapL = 0;
      let slapR = 0;
      if (t > 0.058 && t < 0.14) {
        slapL += midLpL * Math.exp(-(t - 0.058) / 0.025) * 0.42;
      }
      if (t > 0.105 && t < 0.21) {
        slapR += midLpR * Math.exp(-(t - 0.105) / 0.032) * 0.36;
      }
      if (t > 0.185 && t < 0.34) {
        const se = Math.exp(-(t - 0.185) / 0.05);
        slapL += lowLpL * se * 0.32;
        slapR += lowLpR * se * 0.28;
      }

      // 6. Authentic 3-Step Metallic Bolt-Action Rechambering Cycle (0.34s .. 0.78s)
      const boltNoise = wL - boltPrev * 0.55;
      boltPrev = wL;
      let boltL = 0;
      let boltR = 0;

      // Step A (0.35s): Bolt handle lift click-clack
      if (t >= 0.35 && t < 0.41) {
        const bt = t - 0.35;
        const env = Math.exp(-bt / 0.009);
        const s =
          (Math.sin(2 * Math.PI * 1920 * bt) * 0.4 +
            Math.sin(2 * Math.PI * 3680 * bt) * 0.35 +
            boltNoise * 0.45) *
          env *
          0.22;
        boltL += s * 0.85;
        boltR += s * 1.05;
      }
      // Step B (0.43s): Bolt slide pull back + spent .338 brass shell eject ping
      if (t >= 0.43 && t < 0.56) {
        const bt = t - 0.43;
        const slideEnv = Math.exp(-bt / 0.026) * (1 - Math.exp(-bt / 0.002));
        const clackEnv = bt > 0.038 ? Math.exp(-(bt - 0.038) / 0.008) : 0;
        const slide =
          (boltNoise * 0.45 + Math.sin(2 * Math.PI * 2750 * bt) * 0.25) * slideEnv * 0.16 +
          (Math.sin(2 * Math.PI * 3100 * bt) * 0.45 + Math.sin(2 * Math.PI * 4900 * bt) * 0.3) *
            clackEnv *
            0.2;
        const brassRing =
          bt > 0.045
            ? (Math.sin(2 * Math.PI * 6250 * bt) + 0.6 * Math.sin(2 * Math.PI * 8740 * bt)) *
              Math.exp(-(bt - 0.045) / 0.024) *
              0.045
            : 0;
        boltL += slide * 0.8 + brassRing * 0.45;
        boltR += slide * 1.05 + brassRing * 1.25;
      }
      // Step C (0.61s): Bolt push forward & lock into battery (heavy steel CLUNK-CLICK)
      if (t >= 0.61 && t < 0.76) {
        const bt = t - 0.61;
        const pushEnv = Math.exp(-bt / 0.02) * (1 - Math.exp(-bt / 0.002));
        const lockEnv = bt > 0.048 ? Math.exp(-(bt - 0.048) / 0.011) : 0;
        const s =
          (boltNoise * 0.4 + Math.sin(2 * Math.PI * 1480 * bt) * 0.35) * pushEnv * 0.18 +
          (Math.sin(2 * Math.PI * 1180 * bt) * 0.5 +
            Math.sin(2 * Math.PI * 2640 * bt) * 0.4 +
            Math.sin(2 * Math.PI * 4320 * bt) * 0.25) *
            lockEnv *
            0.25;
        boltL += s * 0.9;
        boltR += s * 1.0;
      }

      const blastL =
        nWave +
        hpL * crackEnv * 1.25 +
        midLpL * midEnv * 2.5 +
        lowLpL * lowEnv * 2.4 +
        subKick +
        slapL;

      const blastR =
        nWave +
        hpR * crackEnv * 1.25 +
        midLpR * midEnv * 2.5 +
        lowLpR * lowEnv * 2.4 +
        subKick +
        slapR;

      // Saturate the ballistic explosion, then mix crisp metallic bolt-action cleanly on top
      L[i] = this.softClip(blastL, 2.95) * 0.92 + boltL;
      R[i] = this.softClip(blastR, 2.95) * 0.92 + boltR;
    }

    return buf;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.horrorDroneGain && this.ctx) {
      this.horrorDroneGain.gain.setTargetAtTime(muted ? 0 : 0.16, this.ctx.currentTime, 0.08);
    }
  }

  /** Realistic 5.56mm Assault Rifle gunshot with variation & stereo acoustic tail */
  public playSurgeGunShot() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || this.arShotBuffers.length === 0) return;

    // Pick a non-repeating variation so full-auto bursts sound natural, never robotic
    let idx = Math.floor(Math.random() * this.arShotBuffers.length);
    if (idx === this.lastArIdx) idx = (idx + 1) % this.arShotBuffers.length;
    this.lastArIdx = idx;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.arShotBuffers[idx];
    src.playbackRate.value = 0.96 + Math.random() * 0.08;

    // Slight per-shot brightness variation for authentic mechanical cycling
    const tone = ctx.createBiquadFilter();
    tone.type = 'highshelf';
    tone.frequency.value = 3200;
    tone.gain.value = (Math.random() - 0.5) * 3.0;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.72;

    src.connect(tone);
    tone.connect(dryGain);
    dryGain.connect(this.compressor);

    if (this.reverbNode) {
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.36;
      tone.connect(wetGain);
      wetGain.connect(this.reverbNode);
    }

    src.start(now);
  }

  /** Realistic Heavy .338 Bolt-Action Sniper Rifle blast + rolling echo + metallic bolt cycle */
  public playSurgeBlasterShot() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || this.sniperShotBuffers.length === 0) return;

    let idx = Math.floor(Math.random() * this.sniperShotBuffers.length);
    if (idx === this.lastSniperIdx) idx = (idx + 1) % this.sniperShotBuffers.length;
    this.lastSniperIdx = idx;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.sniperShotBuffers[idx];
    src.playbackRate.value = 0.97 + Math.random() * 0.05;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.95;

    src.connect(dryGain);
    dryGain.connect(this.compressor);

    if (this.reverbNode) {
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.78;
      src.connect(wetGain);
      wetGain.connect(this.reverbNode);
    }

    src.start(now);
  }

  /**
   * 3D spatialized enemy / remote player weapon fire:
   * applies realistic distance attenuation, air-absorption low-pass filtering,
   * left/right stereo panning, and distant reverb tail so enemy shots sound alive
   * and directionally locatable across Sakura Hospital!
   */
  public playRemoteWeaponShot(
    weapon: 'surgeGun' | 'surgeBlaster' | 'surgeSmg' | 'surgeShotgun' | 'scissors',
    distance: number,
    pan = 0,
    isSpectated = false,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const maxDist =
      weapon === 'surgeBlaster'
        ? 145
        : weapon === 'surgeShotgun'
          ? 110
          : weapon === 'surgeGun'
            ? 95
            : weapon === 'surgeSmg'
              ? 80
              : 18;
    if (!isSpectated && distance > maxDist) return;

    const norm = isSpectated ? 0 : Math.min(1, Math.max(0, distance / maxDist));
    const clampedPan = isSpectated ? 0 : Math.max(-0.92, Math.min(0.92, pan));

    // Close-range enemy scissors melee slash
    if (weapon === 'scissors') {
      if (!this.noiseBuffer) return;
      const now = ctx.currentTime;
      const vol = isSpectated ? 0.14 : Math.pow(1 - norm, 1.4) * 0.12;
      if (vol < 0.008) return;

      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(1400, now);
      nf.frequency.exponentialRampToValueAtTime(3400, now + 0.06);
      nf.frequency.exponentialRampToValueAtTime(1100, now + 0.14);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      n.connect(nf);
      nf.connect(ng);
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = clampedPan;
        ng.connect(panner);
        panner.connect(this.compressor);
      } else {
        ng.connect(this.compressor);
      }
      n.start(now);
      n.stop(now + 0.16);
      return;
    }

    const isHeavy = weapon === 'surgeBlaster' || weapon === 'surgeShotgun';
    const isSmg = weapon === 'surgeSmg';
    const pool = isHeavy ? this.sniperShotBuffers : this.arShotBuffers;
    if (pool.length === 0) return;

    const idx = Math.floor(Math.random() * pool.length);
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = pool[idx];
    // Distinct pitch signature per weapon class (SMG snappy high pop, Shotgun deep punch, Sniper heavy crack)
    const basePitch =
      weapon === 'surgeSmg'
        ? 1.28
        : weapon === 'surgeShotgun'
          ? 0.78
          : weapon === 'surgeBlaster'
            ? 0.94
            : 0.92;
    src.playbackRate.value = isSpectated
      ? basePitch + 0.03 + Math.random() * 0.05
      : basePitch + Math.random() * 0.08;

    // Air absorption: distant gunshots naturally lose harsh high treble over distance
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = isSpectated
      ? 14000
      : 11500 * Math.pow(1 - norm, 1.35) + 1250;

    const dryVol = isSpectated
      ? isHeavy
        ? 0.86
        : isSmg
          ? 0.56
          : 0.68
      : Math.pow(1 - norm, 1.45) * (isHeavy ? 0.85 : isSmg ? 0.52 : 0.64);
    if (dryVol < 0.012) return;

    const dryGain = ctx.createGain();
    dryGain.gain.value = dryVol;

    src.connect(lp);

    let outNode: AudioNode = lp;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      lp.connect(panner);
      outNode = panner;
    }

    outNode.connect(dryGain);
    dryGain.connect(this.compressor);

    // Distant gunshots have a stronger relative room/courtyard echo tail
    if (this.reverbNode) {
      const wetGain = ctx.createGain();
      const baseWet = isHeavy ? 0.68 : isSmg ? 0.28 : 0.38;
      wetGain.gain.value = isSpectated
        ? baseWet
        : Math.pow(1 - norm, 1.05) * baseWet * (1.0 + norm * 0.55);
      outNode.connect(wetGain);
      wetGain.connect(this.reverbNode);
    }

    src.start(now);
  }

  /** Crisp incoming bullet impact / crack sound when an enemy hits you */
  public playIncomingBulletImpact(isHeadshot = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Low impact thud
    const thud = ctx.createOscillator();
    const thudG = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(isHeadshot ? 210 : 145, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    thudG.gain.setValueAtTime(isHeadshot ? 0.28 : 0.2, now);
    thudG.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thud.connect(thudG);
    thudG.connect(this.compressor);
    thud.start(now);
    thud.stop(now + 0.1);

    // Sharp bullet flesh/armor snap
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(isHeadshot ? 2900 : 1650, now);
    f.Q.value = isHeadshot ? 2.4 : 1.5;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(isHeadshot ? 0.24 : 0.16, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.07);
  }

  /** Combat Scissors: sharp metallic SHING-SNIP blade clash + blade whoosh */
  public playScissorsSnip(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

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
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.3);
    }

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
      ng.connect(this.compressor);
      n.start(now);
      n.stop(now + 0.18);
    }
  }

  public playHitMarker(type: 'body' | 'head' | 'kill') {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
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
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playSlideWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.compressor) return;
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
    g.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.42);
  }

  public playJump(isPad = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isPad ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isPad ? 220 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(isPad ? 880 : 390, now + (isPad ? 0.24 : 0.12));
    g.gain.setValueAtTime(isPad ? 0.14 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isPad ? 0.26 : 0.14));
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playReloadClick() {
    this.playReloadStage('in');
  }

  /** Realistic steel firearm reload foley (mag release, mag seat clack, charging handle rack) */
  public playReloadStage(stage: 'out' | 'in' | 'rack') {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.compressor) return;
    const now = ctx.currentTime;

    const triggerSteelHit = (offset: number, centerHz: number, q: number, dur: number, vol: number) => {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(centerHz, now + offset);
      bp.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(vol, now + offset + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.compressor!);
      n.start(now + offset);
      n.stop(now + offset + dur + 0.01);
    };

    if (stage === 'out') {
      // Mag catch release click + hollow mag slide out
      triggerSteelHit(0, 2600, 3.2, 0.045, 0.22);
      triggerSteelHit(0.03, 980, 1.4, 0.11, 0.14);
    } else if (stage === 'in') {
      // Firm magazine tap + steel latch lock-in
      triggerSteelHit(0, 620, 1.8, 0.075, 0.26);
      triggerSteelHit(0.042, 3100, 4.0, 0.055, 0.25);
    } else {
      // Crisp metallic bolt-rack: pull back CHAK -> release forward CLUNK
      triggerSteelHit(0, 2200, 2.2, 0.065, 0.24);
      triggerSteelHit(0.075, 1650, 2.6, 0.075, 0.28);
      triggerSteelHit(0.088, 3900, 4.2, 0.045, 0.2);
    }
  }

  /** Tactile holster-to-draw weapon switch audio */
  public playWeaponSwitch(isMelee = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(isMelee ? 1800 : 950, now);
      f.frequency.exponentialRampToValueAtTime(isMelee ? 3800 : 2200, now + 0.11);
      f.Q.value = isMelee ? 2.4 : 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      n.connect(f);
      f.connect(ng);
      ng.connect(this.compressor);
      n.start(now);
      n.stop(now + 0.14);
    }

    if (isMelee) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2150, now + 0.05);
      osc.frequency.exponentialRampToValueAtTime(2950, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  public playSurgeAbility() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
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
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  /** Subtle eerie abandoned-hospital low drone + cold corridor wind for /dead mode */
  public startHorrorAmbience() {
    if (this.horrorActive) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const now = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.001, now);
    bus.gain.linearRampToValueAtTime(this.muted ? 0 : 0.16, now + 1.8);
    bus.connect(this.compressor);
    this.horrorDroneGain = bus;

    // Two slightly detuned dark sub-bass drones (41 Hz & 42.3 Hz beating) + hollow fluorescent 60Hz hum
    const freqs: Array<[number, OscillatorType, number]> = [
      [41.0, 'sine', 0.42],
      [42.4, 'triangle', 0.24],
      [60.0, 'sawtooth', 0.055],
    ];
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 185;
    lp.connect(bus);

    this.horrorDroneOscs = [];
    for (const [freq, type, vol] of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.value = vol;
      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      this.horrorDroneOscs.push(osc);
    }

    // Looping cold hallway wind draft
    const windLen = Math.floor(ctx.sampleRate * 3.0);
    const windBuf = ctx.createBuffer(1, windLen, ctx.sampleRate);
    const wd = windBuf.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < windLen; i++) {
      const w = Math.random() * 2 - 1;
      smooth += 0.035 * (w - smooth);
      // Crossfade edges smoothly for seamless loop
      const edge = Math.min(1, i / 4000, (windLen - i) / 4000);
      wd[i] = smooth * edge * 2.2;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = windBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 310;
    windFilter.Q.value = 2.8;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.22;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(bus);
    windSrc.start(now);
    this.horrorWindSrc = windSrc;
    this.horrorActive = true;
  }

  public stopHorrorAmbience() {
    this.horrorActive = false;
    for (const osc of this.horrorDroneOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    this.horrorDroneOscs = [];
    if (this.horrorWindSrc) {
      try {
        this.horrorWindSrc.stop();
        this.horrorWindSrc.disconnect();
      } catch {
        // ignore
      }
      this.horrorWindSrc = null;
    }
    if (this.horrorDroneGain) {
      try {
        this.horrorDroneGain.disconnect();
      } catch {
        // ignore
      }
      this.horrorDroneGain = null;
    }
  }

  /** Distant rolling storm thunder crack for horror lightning flashes */
  public playDistantThunder() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;
    const dur = 2.1;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.exp(-t * 1.45) * (1 - Math.exp(-t * 28));
      const rumble = 0.7 + 0.3 * Math.sin(t * 9.5);
      lp += 0.045 * ((Math.random() * 2 - 1) - lp);
      data[i] = lp * env * rumble * 3.0;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.28;
    src.connect(g);
    g.connect(this.compressor);
    src.start(now);
  }

  /** Crisp, snappy high-RPM 9mm SMG rapid tactical pop */
  public playSmgShot() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || this.arShotBuffers.length === 0) return;
    const now = ctx.currentTime;
    const idx = Math.floor(Math.random() * this.arShotBuffers.length);

    const src = ctx.createBufferSource();
    src.buffer = this.arShotBuffers[idx];
    src.playbackRate.value = 1.32 + Math.random() * 0.08;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 210;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.64;

    src.connect(hp);
    hp.connect(dryGain);
    dryGain.connect(this.compressor);

    if (this.reverbNode) {
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.26;
      hp.connect(wetGain);
      wetGain.connect(this.reverbNode);
    }
    src.start(now);
  }

  /** Thunderous 12-gauge pump-action shotgun boom + metallic CHK-CHK forend rack */
  public playShotgunShot() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || this.sniperShotBuffers.length === 0) return;
    const now = ctx.currentTime;
    const idx = Math.floor(Math.random() * this.sniperShotBuffers.length);

    // 1. Deep 12-gauge blast
    const src = ctx.createBufferSource();
    src.buffer = this.sniperShotBuffers[idx];
    src.playbackRate.value = 0.74 + Math.random() * 0.05;

    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 260;
    lowShelf.gain.value = 6.5;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.98;
    src.connect(lowShelf);
    lowShelf.connect(dryGain);
    dryGain.connect(this.compressor);

    if (this.reverbNode) {
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.66;
      lowShelf.connect(wetGain);
      wetGain.connect(this.reverbNode);
    }
    src.start(now);

    // 2. Crisp mechanical pump-action slide rack (CHK-CHK at +0.26s and +0.43s)
    if (this.noiseBuffer) {
      const playPumpClick = (offset: number, freq: number) => {
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(freq, now + offset);
        bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.2, now + offset + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
        n.connect(bp);
        bp.connect(g);
        g.connect(this.compressor!);
        n.start(now + offset);
        n.stop(now + offset + 0.1);
      };
      playPumpClick(0.26, 2100);
      playPumpClick(0.43, 2850);
    }
  }

  /** Metallic grenade pin pull + brisk overhand throw whoosh */
  public playGrenadeThrow() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Metallic safety pin ping
    const ping = ctx.createOscillator();
    const pingG = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(3400, now);
    ping.frequency.exponentialRampToValueAtTime(2200, now + 0.075);
    pingG.gain.setValueAtTime(0.14, now);
    pingG.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    ping.connect(pingG);
    pingG.connect(this.compressor);
    ping.start(now);
    ping.stop(now + 0.09);

    // Arm throw whoosh
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now + 0.04);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(360, now + 0.25);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now + 0.04);
    g.gain.linearRampToValueAtTime(0.24, now + 0.11);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    n.start(now + 0.04);
    n.stop(now + 0.28);
  }

  /** Cast-iron frag grenade clink on concrete hospital floor/wall */
  public playGrenadeBounce(strength = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.22, Math.max(0.03, strength * 0.18));

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1350 + Math.random() * 260, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.055);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Massive spatialized frag grenade BOOM + sub-bass shockwave + shrapnel debris roar */
  public playGrenadeExplosion(distance = 4, pan = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const maxDist = 75;
    const norm = Math.min(1, Math.max(0, distance / maxDist));
    const atten = Math.pow(1 - norm, 1.2);
    if (atten < 0.03) return;

    // Synthesize a dedicated 1.35s explosive blast buffer (sub-bass thump + supersonic crack + debris roar)
    const dur = 1.35;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lp1 = 0;
    let lp2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      const white = Math.random() * 2 - 1;
      // Sharp detonation shockfront
      const crack = t < 0.045 ? white * Math.exp(-t * 58) * 1.4 : 0;
      // Chest-thumping sub-bass shockwave drop (95Hz -> 24Hz)
      const subFreq = 24 + 72 * Math.exp(-t * 14);
      const sub = Math.sin(2 * Math.PI * subFreq * t) * Math.exp(-t * 4.4) * 1.15;
      // Heavy broadband fireball roar
      lp1 += 0.14 * (white - lp1);
      lp2 += 0.035 * (white - lp2);
      const roar = (lp1 * 0.9 + lp2 * 1.65) * Math.exp(-t * 2.2) * (1 - Math.exp(-t * 85));
      data[i] = Math.tanh((crack + sub + roar) * 1.45);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 12000 * (1 - norm * 0.72) + 850;

    const gain = ctx.createGain();
    gain.gain.value = 1.15 * atten;

    src.connect(filter);
    let outNode: AudioNode = filter;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      filter.connect(panner);
      outNode = panner;
    }
    outNode.connect(gain);
    gain.connect(this.compressor);

    if (this.reverbNode) {
      const wet = ctx.createGain();
      wet.gain.value = 0.85 * atten;
      outNode.connect(wet);
      wet.connect(this.reverbNode);
    }
    src.start(now);
  }

  /** Crisp tactical gun equip / grenade pickup click */
  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const playNote = (freq: number, offset: number, dur: number, vol: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + offset + dur);
      g.gain.setValueAtTime(vol, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(g);
      g.connect(this.compressor!);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.01);
    };
    playNote(520, 0, 0.06, 0.16);
    playNote(780, 0.055, 0.08, 0.18);
  }

  public dispose() {
    this.stopHorrorAmbience();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.noiseBuffer = null;
    this.arShotBuffers = [];
    this.sniperShotBuffers = [];
  }
}
