import { Step } from '../domain/schema';

export function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const sec = total % 60;
  if (m === 0) return `${sec} s`;
  if (sec === 0) return `${m} min`;
  return `${m} min ${sec} s`;
}

export function stepSummary(step: Step): string {
  switch (step.type) {
    case 'timer': return formatSeconds(step.durationSeconds);
    case 'repetition': return `${step.targetRepetitions} repetitions · ${step.detectionMode === 'automatic' ? 'app listens' : 'you tap +'}`;
    case 'manual': return 'Until you tap Done';
  }
}

/** mm:ss for the big timer. */
export function clock(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
