import type { AnimationName, BeatGroove } from '../types/rig';
import { EMOTE_META_MAP } from '../types/rig';

interface GrooveProfile {
  bpm: number;
  groove: BeatGroove;
}

const GROOVE_PATTERNS: Record<
  Exclude<BeatGroove, 'none'>,
  {
    kick: number[];
    snare: number[];
    hat: number[];
    bassNotes: Array<number | null>; // Hz per 16th step
  }
> = {
  hiphop: {
    kick:  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat:   [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0],
    bassNotes: [55, null, null, null, null, null, 55, null, 65.4, null, 49, null, null, null, 61.7, null],
  },
  pop: {
    kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat:   [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    bassNotes: [65.4, null, null, 65.4, null, null, 73.4, null, 82.4, null, null, 73.4, null, null, 65.4, null],
  },
  hype: {
    kick:  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    hat:   [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    bassNotes: [73.4, null, null, 73.4, null, null, 87.3, null, 98, null, 87.3, null, 73.4, null, 65.4, null],
  },
  rock: {
    kick:  [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    bassNotes: [82.4, null, 82.4, null, 98, null, 82.4, null, 73.4, null, 73.4, null, 65.4, null, 73.4, null],
  },
};

export function getAnimationBeatProfile(animation: AnimationName): GrooveProfile {
  if (animation in EMOTE_META_MAP) {
    const meta = EMOTE_META_MAP[animation as keyof typeof EMOTE_META_MAP];
    return { bpm: meta.bpm, groove: meta.groove };
  }
  if (animation === 'dance') {
    return { bpm: 120, groove: 'pop' };
  }
  return { bpm: 110, groove: 'none' };
}

/**
 * Zero-dependency procedural Web Audio API rhythmic beat synthesizer.
 * Plays clean kick, clap/snare, closed hi-hat, and subtle warm sub-bass grooves
 * synced to the active emote's BPM and user playback speed.
 */
export class ProceduralBeatEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private step = 0;
  private nextNoteTime = 0;

  private active = false;
  private bpm = 120;
  private speed = 1.0;
  private groove: BeatGroove = 'none';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      // Pre-generate 0.35s white noise buffer for snare/hat synthesis
      const length = Math.floor(this.ctx.sampleRate * 0.35);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public update(enabled: boolean, isPlaying: boolean, animation: AnimationName, speed: number) {
    const profile = getAnimationBeatProfile(animation);
    this.bpm = profile.bpm;
    this.groove = profile.groove;
    this.speed = Math.max(0.25, Math.min(2.5, speed));

    const shouldRun = enabled && isPlaying && this.groove !== 'none';

    if (shouldRun && !this.active) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.active = true;
      this.step = 0;
      this.nextNoteTime = ctx.currentTime + 0.04;
      this.timerId = window.setInterval(() => this.scheduler(), 25);
    } else if (!shouldRun && this.active) {
      this.stopLoop();
    }
  }

  private stopLoop() {
    this.active = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private scheduler() {
    if (!this.ctx || !this.active || this.groove === 'none') return;
    const lookAhead = 0.1;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      this.triggerStep(this.step, this.nextNoteTime);
      const effectiveBpm = this.bpm * this.speed;
      const sixteenthSec = 60 / effectiveBpm / 4;
      this.nextNoteTime += sixteenthSec;
      this.step = (this.step + 1) % 16;
    }
  }

  private triggerStep(stepIdx: number, time: number) {
    if (!this.ctx || this.groove === 'none') return;
    const pat = GROOVE_PATTERNS[this.groove];

    if (pat.kick[stepIdx]) this.playKick(time);
    if (pat.snare[stepIdx]) this.playSnare(time);
    if (pat.hat[stepIdx]) this.playHat(time, stepIdx % 2 === 0 ? 0.065 : 0.038);
    const freq = pat.bassNotes[stepIdx];
    if (freq) this.playBass(time, freq);
  }

  private playKick(time: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(0.32, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.19);
  }

  private playSnare(time: number) {
    if (!this.ctx || !this.noiseBuffer) return;
    // Crisp filtered noise snap
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, time);
    filter.Q.setValueAtTime(1.1, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(time);
    noise.stop(time + 0.13);

    // Snare body thump
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, time);
    body.frequency.exponentialRampToValueAtTime(115, time + 0.06);
    bodyGain.gain.setValueAtTime(0.1, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
    body.connect(bodyGain);
    bodyGain.connect(this.ctx.destination);
    body.start(time);
    body.stop(time + 0.08);
  }

  private playHat(time: number, level: number) {
    if (!this.ctx || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(time);
    noise.stop(time + 0.05);
  }

  private playBass(time: number, freq: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, time);

    gain.gain.setValueAtTime(0.13, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  public dispose() {
    this.stopLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
