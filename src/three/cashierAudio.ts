/**
 * Procedural Web Audio API sound effects for the First-Person 3D Mall Cashier Counter.
 * Zero external MP3/WAV dependencies — works offline & on mobile browsers cleanly.
 */

let sharedCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      sharedCtx = new Ctx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

/** Authentic supermarket flatbed laser barcode scanner "BEEP!" */
export function playScannerBeep(pitchBoost = 0): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(2150 + pitchBoost * 80, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.075, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

/** Classic mechanical cash register drawer slide + brass bell "KA-CHING!" */
export function playCashDrawerOpen(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1. Metallic slide rattle (short band-pass noise burst)
  const bufSize = Math.floor(ctx.sampleRate * 0.16);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  filter.Q.value = 1.6;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.11, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // 2. Classic high metallic bell ring ("CHING!")
  const freqs = [1760, 2637, 3520];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + 0.06);
    g.gain.setValueAtTime(0.0001, now + 0.06);
    g.gain.exponentialRampToValueAtTime(idx === 0 ? 0.08 : 0.04, now + 0.072);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55 - idx * 0.08);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + 0.06);
    osc.stop(now + 0.58);
  });
}

/** Heavy steel cash register drawer sliding shut */
export function playCashDrawerClose(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

/** Crisp paper currency bill snap when picking a note out of the drawer */
export function playNotePick(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const bufSize = Math.floor(ctx.sampleRate * 0.075);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    const env = Math.sin((i / bufSize) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1900;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
  src.connect(hp);
  hp.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

/** Metallic rupee coin clink when picking a coin from the till cup */
export function playCoinClink(value = 5): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const base = value >= 10 ? 2900 : value >= 5 ? 3250 : value >= 2 ? 3600 : 3950;
  [base, base * 1.48].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(idx === 0 ? 0.065 : 0.032, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24 - idx * 0.05);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  });
}

/** Happy double-chime on accurate customer checkout */
export function playCustomerHappy(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [587.33, 880, 1174.66].forEach((f, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + i * 0.08);
    g.gain.setValueAtTime(0.0001, now + i * 0.08);
    g.gain.exponentialRampToValueAtTime(0.075, now + i * 0.08 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.28);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.08);
    osc.stop(now + i * 0.08 + 0.3);
  });
}

/** Gentle low buzzer on wrong change / error */
export function playCustomerError(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.linearRampToValueAtTime(145, now + 0.24);
  g.gain.setValueAtTime(0.06, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.28);
}

/** Realistic thermal receipt printer feed + crisp paper tear */
export function playReceiptPrint(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Stepper motor hum
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(290, now);
  osc.frequency.linearRampToValueAtTime(340, now + 0.24);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 950;
  g.gain.setValueAtTime(0.035, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
  osc.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.28);

  // Paper tear zip at end
  const tearLen = Math.floor(ctx.sampleRate * 0.08);
  const buf = ctx.createBuffer(1, tearLen, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < tearLen; i++) {
    ch[i] = (Math.random() * 2 - 1) * (1 - i / tearLen);
  }
  const tear = ctx.createBufferSource();
  tear.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2600;
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0.08, now + 0.24);
  tg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  tear.connect(hp);
  hp.connect(tg);
  tg.connect(ctx.destination);
  tear.start(now + 0.24);
}

/** Authentic Indian UPI QR Soundbox chime ("Payment Received!") */
export function playUpiSoundbox(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [659.25, 880, 1046.5, 1318.5];
  notes.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + idx * 0.07);
    g.gain.setValueAtTime(0.0001, now + idx * 0.07);
    g.gain.exponentialRampToValueAtTime(0.075, now + idx * 0.07 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.22);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + idx * 0.07);
    osc.stop(now + idx * 0.07 + 0.24);
  });
}

/** Soft thud when customer sets an item onto the rubber conveyor belt */
export function playItemDrop(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(145, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.065);
  g.gain.setValueAtTime(0.08, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.075);
}

/** Paper bag rustle when scanned item drops into Sakura Mall shopping bag */
export function playBagRustle(): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.09);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1650;
  bp.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.07, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  src.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  src.start(now);
}

