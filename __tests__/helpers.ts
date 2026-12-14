import { Practice } from '../src/domain/schema';
import { Clock } from '../src/engine/ports';
import { PracticeSession } from '../src/engine/session';

export class FakeClock implements Clock {
  t = 1_000_000;
  now() { return this.t; }
}

export interface Harness {
  clock: FakeClock;
  session: PracticeSession;
  log: string[];
  /** Advance fake time by ms, ticking every 250ms like the real driver. */
  advance(ms: number, tickMs?: number): void;
}

export function harness(practice: Practice, play?: (id: string) => void | Promise<unknown>): Harness {
  const clock = new FakeClock();
  const log: string[] = [];
  const session = new PracticeSession(practice, clock, {
    play: (id) => { log.push(id); return play?.(id); },
  });
  return {
    clock, session, log,
    advance(ms, tickMs = 250) {
      let left = ms;
      while (left > 0) {
        const d = Math.min(tickMs, left);
        clock.t += d;
        left -= d;
        session.tick();
      }
    },
  };
}
