import type { Practice, Step } from '../domain/schema';
import { stepDef } from '../domain/stepTypes';
import { ATTENTION_CUE, AudioPort, Clock } from './ports';

export type SessionStatus =
  | 'idle' | 'running' | 'transitioning' | 'paused' | 'completed' | 'stopped' | 'error';
type Phase = 'step' | 'transition';

export interface SessionState {
  status: SessionStatus;
  practiceId: string;
  stepIndex: number;
  stepCount: number;
  step: Step;
  phase: Phase;
  repetitions: number;
  elapsedMs: number;
  /** Time left in the current timed step or transition; null if not time-bound. */
  remainingMs: number | null;
  /** 0..1 progress of the current step, or null if unknown. */
  progress: number | null;
  error?: string;
}

export type SessionEvent =
  | { type: 'step-started'; stepIndex: number }
  | { type: 'step-completed'; stepIndex: number }
  | { type: 'silence'; stepIndex: number }
  | { type: 'completed' }
  | { type: 'stopped' };

/** Saved so an interrupted session can be offered for resumption. */
export interface SessionSnapshot {
  practiceId: string;
  stepIndex: number;
  phase: Phase;
  elapsedMs: number;
  repetitions: number;
  savedAt: number;
}

type Listener = (state: SessionState, event?: SessionEvent) => void;

/**
 * Runs a Practice from its configuration. No UI, timers or platform APIs:
 * a driver calls tick() a few times per second; all time maths uses Clock.
 */
export class PracticeSession {
  private phase: Phase = 'step';
  private idx = 0;
  private reps = 0;
  private acc = 0; // elapsed ms banked while not running
  private segStart: number | null = null; // clock time the running segment began
  private lastActivityMs = 0; // elapsed at last repetition (for silence prompt)
  private started = false;
  private ended: 'completed' | 'stopped' | 'error' | null = null;
  private errorMessage?: string;
  private listeners = new Set<Listener>();

  constructor(
    private readonly practice: Practice,
    private readonly clock: Clock,
    private readonly audio: AudioPort,
  ) {}

  // ---- lifecycle -------------------------------------------------------

  start(): void {
    if (this.started) throw new Error('Session already started');
    this.started = true;
    this.beginStep(0, 0);
  }

  /** Restore an interrupted session as paused, without replaying the start cue. */
  restore(s: SessionSnapshot): void {
    if (this.started) throw new Error('Session already started');
    if (s.practiceId !== this.practice.id || s.stepIndex >= this.practice.steps.length) {
      throw new Error('Snapshot does not match this practice');
    }
    this.started = true;
    this.idx = s.stepIndex;
    this.phase = s.phase;
    this.acc = s.elapsedMs;
    this.reps = s.repetitions;
    this.lastActivityMs = s.elapsedMs;
    this.segStart = null; // paused until the user resumes
    this.emit();
  }

  pause(): void {
    if (!this.isActive() || this.segStart === null) return;
    this.acc = this.elapsed();
    this.segStart = null;
    this.emit();
  }

  resume(): void {
    if (!this.started || this.ended || this.segStart !== null) return;
    this.segStart = this.clock.now();
    this.emit();
  }

  stop(): void {
    if (!this.isActive()) return;
    this.acc = this.elapsed();
    this.segStart = null;
    this.ended = 'stopped';
    this.emit({ type: 'stopped' });
  }

  fail(message: string): void {
    if (!this.isActive()) return;
    this.acc = this.elapsed();
    this.segStart = null;
    this.ended = 'error';
    this.errorMessage = message;
    this.emit();
  }

  // ---- input -----------------------------------------------------------

  /** Call a few times per second while the session is active. */
  tick(): void {
    if (!this.isActive() || this.segStart === null) return;
    if (this.phase === 'transition') {
      const limit = this.practice.transitionSeconds * 1000;
      const el = this.elapsed();
      if (el >= limit) this.beginStep(this.idx + 1, el - limit);
      else this.emit();
      return;
    }
    if (this.checkStepComplete()) return;
    this.checkSilence();
    this.emit();
  }

  /** A repetition was detected or counted. */
  addRepetition(count = 1): void {
    this.setRepetitions(this.reps + count);
  }

  /** Manual correction of the count (also used by the detector). */
  setRepetitions(n: number): void {
    if (!this.inRunningStep() || this.step().type !== 'repetition') return;
    const next = Math.max(0, Math.floor(n));
    if (next > this.reps) this.lastActivityMs = this.elapsed();
    this.reps = next;
    if (!this.checkStepComplete()) this.emit();
  }

  /** User says the current step is done (manual steps, or skipping ahead). */
  finishStep(): void {
    if (!this.inRunningStep()) return;
    this.completeStep(0);
  }

  // ---- observation -----------------------------------------------------

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  getState(): SessionState {
    const step = this.step();
    const elapsedMs = this.elapsed();
    let limit: number | null;
    if (this.phase === 'transition') limit = this.practice.transitionSeconds * 1000;
    else limit = stepDef(step).timeLimitMs(step);
    let progress: number | null = null;
    if (limit !== null) progress = limit === 0 ? 1 : Math.min(1, elapsedMs / limit);
    else if (step.type === 'repetition') progress = Math.min(1, this.reps / step.targetRepetitions);
    return {
      status: this.status(),
      practiceId: this.practice.id,
      stepIndex: this.idx,
      stepCount: this.practice.steps.length,
      step,
      phase: this.phase,
      repetitions: this.reps,
      elapsedMs,
      remainingMs: limit === null ? null : Math.max(0, limit - elapsedMs),
      progress,
      error: this.errorMessage,
    };
  }

  snapshot(): SessionSnapshot {
    return {
      practiceId: this.practice.id,
      stepIndex: this.idx,
      phase: this.phase,
      elapsedMs: this.elapsed(),
      repetitions: this.reps,
      savedAt: this.clock.now(),
    };
  }

  // ---- internals -------------------------------------------------------

  private step(): Step {
    return this.practice.steps[this.idx];
  }

  private isActive(): boolean {
    return this.started && !this.ended;
  }

  private inRunningStep(): boolean {
    return this.isActive() && this.segStart !== null && this.phase === 'step';
  }

  private status(): SessionStatus {
    if (this.ended) return this.ended;
    if (!this.started) return 'idle';
    if (this.segStart === null) return 'paused';
    return this.phase === 'transition' ? 'transitioning' : 'running';
  }

  private elapsed(): number {
    return this.acc + (this.segStart !== null ? this.clock.now() - this.segStart : 0);
  }

  /** Start step i; overflowMs credits time already passed beyond the previous boundary. */
  private beginStep(i: number, overflowMs: number): void {
    this.idx = i;
    this.phase = 'step';
    this.reps = 0;
    this.acc = 0;
    this.segStart = this.clock.now() - overflowMs;
    this.lastActivityMs = 0;
    this.cue(this.step().startCue);
    this.emit({ type: 'step-started', stepIndex: i });
  }

  private checkStepComplete(): boolean {
    const step = this.step();
    const def = stepDef(step);
    const elapsedMs = this.elapsed();
    if (!def.isComplete(step, { elapsedMs, repetitions: this.reps })) return false;
    const limit = def.timeLimitMs(step);
    this.completeStep(limit === null ? 0 : Math.max(0, elapsedMs - limit));
    return true;
  }

  private completeStep(overflowMs: number): void {
    const finished = this.idx;
    this.cue(this.step().completionCue);
    this.emit({ type: 'step-completed', stepIndex: finished });
    if (finished === this.practice.steps.length - 1) {
      this.acc = this.elapsed();
      this.segStart = null;
      this.ended = 'completed';
      this.emit({ type: 'completed' });
      return;
    }
    if (this.practice.transitionSeconds === 0) {
      this.beginStep(finished + 1, overflowMs);
      return;
    }
    this.phase = 'transition';
    this.acc = 0;
    this.segStart = this.clock.now() - overflowMs;
    this.emit();
  }

  private checkSilence(): void {
    const step = this.step();
    if (step.type !== 'repetition' || step.detectionMode !== 'automatic') return;
    if (step.silenceTimeoutSeconds <= 0) return;
    const el = this.elapsed();
    if (el - this.lastActivityMs >= step.silenceTimeoutSeconds * 1000) {
      this.lastActivityMs = el; // re-prompt after another full timeout
      this.cue(ATTENTION_CUE);
      this.emit({ type: 'silence', stepIndex: this.idx });
    }
  }

  /** Audio is best-effort: a failed cue must never stop or delay the session. */
  private cue(id: string | null): void {
    if (!id) return;
    try {
      const r = this.audio.play(id);
      if (r && typeof (r as Promise<unknown>).catch === 'function') (r as Promise<unknown>).catch(() => {});
    } catch {
      /* ignore */
    }
  }

  private emit(event?: SessionEvent): void {
    const state = this.getState();
    for (const l of this.listeners) l(state, event);
  }
}
