import { z } from 'zod';

/** Bump when the stored shape changes; add a migration in storage/migrations. */
export const SCHEMA_VERSION = 2;

/** Cue ids refer to entries in the audio library (see audio/library). null = silent. */
const cueId = z.string().min(1).nullable();

const baseStep = {
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Name is required'),
  startCue: cueId.default('chime'),
  completionCue: cueId.default('temple-bell'),
};

export const timerStepSchema = z.object({
  ...baseStep,
  type: z.literal('timer'),
  durationSeconds: z.number().int().min(1).max(6 * 3600),
});

export const repetitionStepSchema = z.object({
  ...baseStep,
  type: z.literal('repetition'),
  targetRepetitions: z.number().int().min(1).max(1000),
  /** automatic = microphone detection; manual = user counts via the screen. */
  detectionMode: z.enum(['automatic', 'manual']).default('automatic'),
  /** If no repetition is registered for this long, play an attention cue and keep waiting. 0 disables. */
  silenceTimeoutSeconds: z.number().int().min(0).max(3600).default(60),
  /** Only used to estimate total practice length. */
  expectedSecondsPerRepetition: z.number().min(1).max(120).default(14),
});

/** Ends only when the user taps "Done". */
export const manualStepSchema = z.object({
  ...baseStep,
  type: z.literal('manual'),
});

export const stepSchema = z.discriminatedUnion('type', [
  timerStepSchema,
  repetitionStepSchema,
  manualStepSchema,
]);

export const practiceSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Name is required'),
  description: z.string().default(''),
  transitionSeconds: z.number().int().min(0).max(600).default(5),
  steps: z.array(stepSchema).min(1, 'Add at least one activity'),
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
});

export type Step = z.infer<typeof stepSchema>;
export type TimerStep = z.infer<typeof timerStepSchema>;
export type RepetitionStep = z.infer<typeof repetitionStepSchema>;
export type ManualStep = z.infer<typeof manualStepSchema>;
export type Practice = z.infer<typeof practiceSchema>;
export type StepType = Step['type'];
