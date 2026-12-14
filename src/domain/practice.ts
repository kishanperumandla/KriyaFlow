import { Practice } from './schema';
import { stepDef } from './stepTypes';

/** Total estimated length including transitions (none after the last step). */
export function estimatePractice(p: Practice): { seconds: number; exact: boolean } {
  let seconds = 0;
  let exact = true;
  for (const s of p.steps) {
    const e = stepDef(s).estimate(s);
    seconds += e.seconds;
    exact = exact && e.exact;
  }
  seconds += p.transitionSeconds * Math.max(0, p.steps.length - 1);
  return { seconds, exact };
}

export function formatDuration(totalSeconds: number): string {
  const m = Math.round(totalSeconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
