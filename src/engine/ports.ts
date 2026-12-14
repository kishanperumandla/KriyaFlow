/** Time source. Elapsed time is always computed from this, never by counting ticks. */
export interface Clock {
  now(): number; // ms
}
export const systemClock: Clock = { now: () => Date.now() };

/** Plays a cue by id. Failures must never affect the session. */
export interface AudioPort {
  play(cueId: string): void | Promise<unknown>;
}

/** Reserved cue played when a repetition step has heard nothing for too long. */
export const ATTENTION_CUE = 'attention';
