/**
 * On-device detector for sustained, voiced chanting (Om). Pure TypeScript, no I/O.
 *
 * Pipeline per 32 ms frame (16 kHz mono):
 *   level (RMS dB) + periodicity (normalised autocorrelation) + pitch (f0)
 *   → "voiced" if clearly above the room's noise floor, periodic, and 70–400 Hz.
 * Voiced frames are grouped into a segment. A segment ends after a short silence and is
 * counted as ONE chant only if it is long enough, mostly voiced, and its pitch is steady.
 *
 * Why this rejects things that are not Om:
 *   - breathing / fans / rustling: not periodic          → never voiced
 *   - speech / singing: short bursts and jumping pitch    → too short, low voiced ratio, unstable pitch
 *   - single clicks or coughs: too short                  → rejected
 * What it cannot reject: another steady voiced hum of 5+ seconds in the same pitch range
 * close to the phone (e.g. someone else chanting beside you). See docs/OM_DETECTION.md.
 */

export interface DetectorConfig {
  sampleRate: number;
  /** Shortest voiced segment accepted as a chant. A 12 s Om comfortably exceeds this. */
  minChantSeconds: number;
  /** Segments longer than this are still counted once but flagged `tooLong`. */
  maxChantSeconds: number;
  /** Silence that ends a segment (breath between chants). */
  endGapMs: number;
  /** How far above the noise floor a frame must be, in dB. Lower = more sensitive. */
  marginDb: number;
  /** Minimum normalised autocorrelation peak (0..1) to call a frame periodic. */
  periodicityMin: number;
  f0MinHz: number;
  f0MaxHz: number;
  /** Fraction of the segment that must be voiced (tolerates short dropouts). */
  minVoicedRatio: number;
  /** Fraction of frame-to-frame pitch moves that must be small (< 2 semitones). */
  minPitchStability: number;
  /** Never treat anything quieter than this as voiced. */
  absoluteMinDb: number;
}

export const defaultDetectorConfig: DetectorConfig = {
  sampleRate: 16000,
  minChantSeconds: 5,
  maxChantSeconds: 30,
  endGapMs: 600,
  marginDb: 10,
  periodicityMin: 0.55,
  f0MinHz: 70,
  f0MaxHz: 400,
  minVoicedRatio: 0.75,
  minPitchStability: 0.7,
  absoluteMinDb: -52,
};

export type RejectReason = 'too-short' | 'low-voiced-ratio' | 'unstable-pitch';

export interface ChantEvent {
  /** Time since the detector started, in ms. */
  atMs: number;
  durationMs: number;
  medianF0Hz: number;
  tooLong: boolean;
}
export interface RejectedEvent {
  atMs: number;
  durationMs: number;
  reason: RejectReason;
}
export interface FrameInfo {
  atMs: number;
  levelDb: number;
  noiseFloorDb: number;
  periodicity: number;
  f0Hz: number;
  voiced: boolean;
  inChant: boolean;
  /** Seconds of the current voiced segment so far (0 if none). */
  chantSeconds: number;
}

export interface DetectorHandlers {
  onChant?: (e: ChantEvent) => void;
  onRejected?: (e: RejectedEvent) => void;
  onFrame?: (f: FrameInfo) => void;
}

const FRAME = 512;

export class OmDetector {
  private cfg: DetectorConfig;
  private buf = new Float32Array(FRAME);
  private fill = 0;
  private frames = 0;
  private suppressUntilMs = 0;
  private floorHistory: number[] = [];
  private floorDb = -60;
  private lagMin: number;
  private lagMax: number;
  private ac: Float32Array;

  private seg: null | {
    startMs: number;
    lastVoicedMs: number;
    voiced: number;
    f0: number[];
  } = null;

  constructor(private handlers: DetectorHandlers = {}, config: Partial<DetectorConfig> = {}) {
    this.cfg = { ...defaultDetectorConfig, ...config };
    this.lagMin = Math.floor(this.cfg.sampleRate / this.cfg.f0MaxHz);
    this.lagMax = Math.ceil(this.cfg.sampleRate / this.cfg.f0MinHz);
    this.ac = new Float32Array(this.lagMax + 2);
  }

  private get frameMs() {
    return (FRAME / this.cfg.sampleRate) * 1000;
  }
  get nowMs() {
    return this.frames * this.frameMs;
  }

  /** Ignore audio for the next `ms` (e.g. while our own chime or bell is sounding). */
  suppressFor(ms: number) {
    this.suppressUntilMs = Math.max(this.suppressUntilMs, this.nowMs + ms);
    // A half-finished segment cannot be trusted once we deliberately stop listening.
    this.seg = null;
  }

  /** Feed mono PCM. Accepts Int16 (-32768..32767) or Float32 (-1..1) of any length. */
  push(samples: Int16Array | Float32Array) {
    const scale = samples instanceof Int16Array ? 1 / 32768 : 1;
    for (let i = 0; i < samples.length; i++) {
      this.buf[this.fill++] = samples[i] * scale;
      if (this.fill === FRAME) {
        this.processFrame();
        this.fill = 0;
      }
    }
  }

  private processFrame() {
    const x = this.buf;
    const t = this.nowMs;
    this.frames++;
    // DC removal + RMS
    let mean = 0;
    for (let i = 0; i < FRAME; i++) mean += x[i];
    mean /= FRAME;
    let e0 = 0;
    for (let i = 0; i < FRAME; i++) {
      x[i] -= mean;
      e0 += x[i] * x[i];
    }
    const levelDb = 10 * Math.log10(e0 / FRAME + 1e-12);

    let periodicity = 0;
    let f0 = 0;
    // Skip the (expensive) pitch search on frames that are too quiet to matter.
    const loudEnough = levelDb > Math.max(this.floorDb + this.cfg.marginDb, this.cfg.absoluteMinDb);
    if (loudEnough) ({ periodicity, f0 } = this.pitch(x));

    const suppressed = t < this.suppressUntilMs;
    const periodic = periodicity >= this.cfg.periodicityMin && f0 >= this.cfg.f0MinHz && f0 <= this.cfg.f0MaxHz;
    const voiced = !suppressed && loudEnough && periodic;

    // Noise floor learns only from frames that are not candidate chant frames.
    if (!(loudEnough && periodic)) this.updateFloor(levelDb);

    this.advanceSegment(voiced, t, f0);

    this.handlers.onFrame?.({
      atMs: t,
      levelDb,
      noiseFloorDb: this.floorDb,
      periodicity,
      f0Hz: f0,
      voiced,
      inChant: this.seg !== null,
      chantSeconds: this.seg ? (this.seg.lastVoicedMs - this.seg.startMs + this.frameMs) / 1000 : 0,
    });
  }

  /** Normalised autocorrelation pitch estimate. Picks the shortest lag that is nearly as good as the best (avoids octave errors). */
  private pitch(x: Float32Array): { periodicity: number; f0: number } {
    const ac = this.ac;
    let best = 0;
    for (let lag = this.lagMin; lag <= this.lagMax; lag++) {
      let num = 0,
        ea = 0,
        eb = 0;
      const n = FRAME - lag;
      for (let i = 0; i < n; i++) {
        const a = x[i],
          b = x[i + lag];
        num += a * b;
        ea += a * a;
        eb += b * b;
      }
      const r = num / (Math.sqrt(ea * eb) + 1e-12);
      ac[lag] = r;
      if (r > best) best = r;
    }
    if (best <= 0) return { periodicity: 0, f0: 0 };
    for (let lag = this.lagMin + 1; lag < this.lagMax; lag++) {
      if (ac[lag] >= 0.9 * best && ac[lag] >= ac[lag - 1] && ac[lag] >= ac[lag + 1]) {
        return { periodicity: ac[lag], f0: this.cfg.sampleRate / lag };
      }
    }
    return { periodicity: 0, f0: 0 };
  }

  private updateFloor(levelDb: number) {
    this.floorHistory.push(levelDb);
    if (this.floorHistory.length > 250) this.floorHistory.shift(); // ~8 s
    if (this.floorHistory.length >= 20 && this.frames % 16 === 0) {
      const sorted = this.floorHistory.slice().sort((a, b) => a - b);
      this.floorDb = Math.max(-70, sorted[Math.floor(sorted.length * 0.25)]);
    }
  }

  private advanceSegment(voiced: boolean, t: number, f0: number) {
    if (voiced) {
      if (!this.seg) this.seg = { startMs: t, lastVoicedMs: t, voiced: 0, f0: [] };
      this.seg.lastVoicedMs = t;
      this.seg.voiced++;
      this.seg.f0.push(f0);
      return;
    }
    if (this.seg && t - this.seg.lastVoicedMs > this.cfg.endGapMs) this.finalize();
  }

  private finalize() {
    const s = this.seg!;
    this.seg = null;
    const durationMs = s.lastVoicedMs - s.startMs + this.frameMs;
    const atMs = s.lastVoicedMs + this.frameMs;
    const reject = (reason: RejectReason) => this.handlers.onRejected?.({ atMs, durationMs, reason });

    if (durationMs < this.cfg.minChantSeconds * 1000) return reject('too-short');
    if ((s.voiced * this.frameMs) / durationMs < this.cfg.minVoicedRatio) return reject('low-voiced-ratio');

    let steady = 0;
    for (let i = 1; i < s.f0.length; i++) {
      if (Math.abs(12 * Math.log2(s.f0[i] / s.f0[i - 1])) < 2) steady++;
    }
    if (s.f0.length > 1 && steady / (s.f0.length - 1) < this.cfg.minPitchStability) return reject('unstable-pitch');

    const sorted = s.f0.slice().sort((a, b) => a - b);
    this.handlers.onChant?.({
      atMs,
      durationMs,
      medianF0Hz: sorted[Math.floor(sorted.length / 2)],
      tooLong: durationMs > this.cfg.maxChantSeconds * 1000,
    });
  }

  /** Call when listening stops, so a chant in progress is not lost. */
  flush() {
    if (this.seg) this.finalize();
  }
}
