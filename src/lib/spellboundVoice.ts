import { SPELL_LIST, type SpellId } from '../types/spellbound';

export interface ParsedIncantation {
  spellId: SpellId;
  word: string;
  matchedText: string;
  confidence: number;
}

interface AliasEntry {
  spellId: SpellId;
  word: string;
  alias: string;
  tokens: string[];
}

const ALIAS_ENTRIES: AliasEntry[] = [];
for (const spell of SPELL_LIST) {
  const uniqueAliases = new Set<string>([
    spell.word.toLowerCase(),
    ...spell.spokenAliases.map((a) => a.toLowerCase().trim()),
  ]);
  for (const alias of uniqueAliases) {
    if (!alias) continue;
    ALIAS_ENTRIES.push({
      spellId: spell.id,
      word: spell.word,
      alias,
      tokens: alias.split(/\s+/).filter(Boolean),
    });
  }
}

// Sort multi-word aliases first ("shadow step") so they match before single words
ALIAS_ENTRIES.sort((a, b) => b.alias.length - a.alias.length);

function normalizeSpeech(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Strict incantation parser:
 * - Recognizes exact spell incantations and close phonetic ASR variants.
 * - Rejects ordinary conversational sentences ("I am going to attack", "hello", etc.)
 *   so speaking casually never fires accidental spells.
 */
export function parseSpokenSpell(transcript: string, baseConfidence = 0.9): ParsedIncantation | null {
  const cleaned = normalizeSpeech(transcript);
  if (!cleaned) return null;

  const words = cleaned.split(' ').filter(Boolean);
  if (words.length === 0) return null;

  // Reject long conversational sentences unless the last 1-2 words clearly end with an exact spell command
  const tailSlice = words.length > 3 ? words.slice(-2) : words;
  const tailJoined = tailSlice.join(' ');

  // Pass 1: Exact multi-word or single-word alias match (scan from most recent word backwards)
  for (const entry of ALIAS_ENTRIES) {
    if (entry.tokens.length > 1) {
      if (tailJoined.includes(entry.alias) || cleaned.endsWith(entry.alias)) {
        return {
          spellId: entry.spellId,
          word: entry.word,
          matchedText: entry.alias,
          confidence: Math.min(1, baseConfidence + 0.05),
        };
      }
    }
  }

  for (let i = tailSlice.length - 1; i >= 0; i--) {
    const token = tailSlice[i];
    for (const entry of ALIAS_ENTRIES) {
      if (entry.tokens.length === 1 && token === entry.alias) {
        return {
          spellId: entry.spellId,
          word: entry.word,
          matchedText: token,
          confidence: Math.min(1, baseConfidence + 0.05),
        };
      }
    }
  }

  // Pass 2: Tight phonetic fuzzy match (only on short utterances <= 3 words, edit distance <= 1 for short words, <= 2 for 7+ char spells)
  if (words.length <= 3) {
    let best: { entry: AliasEntry; dist: number; token: string } | null = null;
    for (let i = words.length - 1; i >= 0; i--) {
      const token = words[i];
      if (token.length < 4) continue;
      for (const entry of ALIAS_ENTRIES) {
        if (entry.tokens.length !== 1) continue;
        if (Math.abs(token.length - entry.alias.length) > 2) continue;
        // Require same starting letter or close vowel start so unrelated English words never false-trigger
        const maxDist = entry.alias.length >= 7 ? 2 : 1;
        const dist = levenshtein(token, entry.alias);
        if (dist <= maxDist) {
          const sameStart =
            token[0] === entry.alias[0] ||
            (token[0] === 'e' && entry.alias[0] === 'a') ||
            (token[0] === 'f' && entry.alias[0] === 'p') ||
            (token[0] === 'v' && entry.alias[0] === 'f');
          if (!sameStart && dist > 1) continue;
          if (!best || dist < best.dist) {
            best = { entry, dist, token };
          }
        }
      }
    }
    if (best) {
      return {
        spellId: best.entry.spellId,
        word: best.entry.word,
        matchedText: best.token,
        confidence: Math.max(0.55, baseConfidence - best.dist * 0.14),
      };
    }
  }

  return null;
}

export type VoiceEngineStatus = 'idle' | 'listening' | 'unsupported' | 'denied' | 'error';

export interface SpellboundVoiceCallbacks {
  onStatusChange: (status: VoiceEngineStatus, detail?: string) => void;
  onTranscript: (text: string, isFinal: boolean) => void;
  onSpellRecognized: (parsed: ParsedIncantation) => void;
  onVolumeLevel?: (rms01: number) => void;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      length: number;
      [altIndex: number]: {
        transcript: string;
        confidence: number;
      };
    };
  };
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

/**
 * Low-latency Web Speech API controller with:
 * - Interim result parsing for instant combat spell activation (<200ms reaction feel)
 * - Deduplication per utterance index so one shout triggers exactly once
 * - Optional Web Audio mic level meter for Spell Clash chanting energy & live visual meter
 * - Auto-restart loop when Chrome/Edge pauses continuous recognition
 */
export class SpellboundVoiceController {
  private callbacks: SpellboundVoiceCallbacks;
  private recognition: BrowserSpeechRecognition | null = null;
  private active = false;
  private restartTimer: number | null = null;
  private lastFiredResultIndex = -1;
  private lastFiredSpellId: SpellId | null = null;
  private lastFiredAtMs = 0;

  // Mic volume meter
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private meterRafId: number | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;

  constructor(callbacks: SpellboundVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  public isRunning(): boolean {
    return this.active;
  }

  public async start(): Promise<void> {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.callbacks.onStatusChange(
        'unsupported',
        'Web Speech API unavailable in this browser — use Chrome/Edge or the Incantation Bar below.',
      );
      return;
    }

    if (this.active) return;
    this.active = true;
    this.lastFiredResultIndex = -1;

    // Start live microphone volume meter (non-fatal if blocked)
    void this.startMicMeter();

    this.spawnRecognition(Ctor);
  }

  public stop(): void {
    this.active = false;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onerror = null;
        this.recognition.onresult = null;
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }
    this.stopMicMeter();
    this.callbacks.onStatusChange('idle');
  }

  private spawnRecognition(Ctor: SpeechRecognitionCtor): void {
    if (!this.active) return;
    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.maxAlternatives = 4;

      rec.onstart = () => {
        if (!this.active) return;
        this.callbacks.onStatusChange('listening', 'Listening for spoken incantations...');
      };

      rec.onresult = (event) => {
        if (!this.active) return;
        const now = performance.now();
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (!res || res.length === 0) continue;

          const primaryTranscript = res[0]?.transcript ?? '';
          this.callbacks.onTranscript(primaryTranscript.trim(), res.isFinal);

          // Try all speech recognition alternatives for the cleanest spell match
          let matched: ParsedIncantation | null = null;
          for (let altIdx = 0; altIdx < res.length; altIdx++) {
            const alt = res[altIdx];
            if (!alt?.transcript) continue;
            const parsed = parseSpokenSpell(alt.transcript, alt.confidence || 0.88);
            if (parsed) {
              matched = parsed;
              break;
            }
          }

          if (matched) {
            const sameUtterance = i === this.lastFiredResultIndex && matched.spellId === this.lastFiredSpellId;
            const tooSoonSame = matched.spellId === this.lastFiredSpellId && now - this.lastFiredAtMs < 460;
            if (!sameUtterance && !tooSoonSame) {
              this.lastFiredResultIndex = i;
              this.lastFiredSpellId = matched.spellId;
              this.lastFiredAtMs = now;
              this.callbacks.onSpellRecognized(matched);
            }
          }

          if (res.isFinal && i >= this.lastFiredResultIndex) {
            // Reset index marker when a phrase finalizes so next phrase can re-cast same spell
            this.lastFiredResultIndex = -1;
          }
        }
      };

      rec.onerror = (ev) => {
        const err = ev?.error || 'unknown';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          this.active = false;
          this.stopMicMeter();
          this.callbacks.onStatusChange(
            'denied',
            'Microphone access denied. Allow mic permissions or type incantations below.',
          );
          return;
        }
        if (err === 'no-speech' || err === 'aborted') {
          return;
        }
        this.callbacks.onStatusChange('error', `Voice error: ${err}`);
      };

      rec.onend = () => {
        this.recognition = null;
        if (!this.active) return;
        // Seamless auto-restart so continuous dueling never drops the mic
        this.restartTimer = window.setTimeout(() => {
          this.restartTimer = null;
          const NextCtor = getSpeechRecognitionCtor();
          if (this.active && NextCtor) {
            this.spawnRecognition(NextCtor);
          }
        }, 160);
      };

      this.recognition = rec;
      rec.start();
    } catch {
      this.callbacks.onStatusChange('error', 'Could not start speech recognition.');
      this.active = false;
    }
  }

  private async startMicMeter(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.mediaStream = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      this.analyser = analyser;
      this.timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));

      const pump = () => {
        if (!this.active || !this.analyser || !this.timeData) return;
        this.analyser.getByteTimeDomainData(this.timeData);
        let sumSq = 0;
        for (let i = 0; i < this.timeData.length; i++) {
          const v = (this.timeData[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / this.timeData.length);
        const normalized = Math.min(1, rms * 4.2);
        this.callbacks.onVolumeLevel?.(normalized);
        this.meterRafId = requestAnimationFrame(pump);
      };
      this.meterRafId = requestAnimationFrame(pump);
    } catch {
      // Mic meter is optional; SpeechRecognition may still work independently
    }
  }

  private stopMicMeter(): void {
    if (this.meterRafId !== null) {
      cancelAnimationFrame(this.meterRafId);
      this.meterRafId = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.timeData = null;
    this.callbacks.onVolumeLevel?.(0);
  }
}
