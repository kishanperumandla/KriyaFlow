import type { Step, StepType } from './schema';

/** Progress of the step that is currently active. */
export interface StepProgress {
  elapsedMs: number;
  repetitions: number;
}

/**
 * Everything the engine and UI need to know about one kind of step.
 * To add a step type: extend the schema union, then add an entry here.
 */
export interface StepTypeDefinition<S extends Step = Step> {
  label: string;
  /** Time limit in ms, or null if the step is not time-bound. */
  timeLimitMs(step: S): number | null;
  isComplete(step: S, progress: StepProgress): boolean;
  /** Estimated length in seconds and whether it is exact. */
  estimate(step: S): { seconds: number; exact: boolean };
}

type Defs = { [T in StepType]: StepTypeDefinition<Extract<Step, { type: T }>> };

export const stepTypes: Defs = {
  timer: {
    label: 'Timer',
    timeLimitMs: (s) => s.durationSeconds * 1000,
    isComplete: (s, p) => p.elapsedMs >= s.durationSeconds * 1000,
    estimate: (s) => ({ seconds: s.durationSeconds, exact: true }),
  },
  repetition: {
    label: 'Repetitions',
    timeLimitMs: () => null,
    isComplete: (s, p) => p.repetitions >= s.targetRepetitions,
    estimate: (s) => ({ seconds: s.targetRepetitions * s.expectedSecondsPerRepetition, exact: false }),
  },
  manual: {
    label: 'Manual',
    timeLimitMs: () => null,
    isComplete: () => false,
    estimate: () => ({ seconds: 0, exact: false }),
  },
};

export function stepDef(step: Step): StepTypeDefinition {
  return stepTypes[step.type] as unknown as StepTypeDefinition;
}
