import { practiceSchema, Practice } from '../src/domain/schema';
import { seedPractices } from '../src/domain/seed';
import { estimatePractice } from '../src/domain/practice';
import { harness } from './helpers';

const inner = (): Practice => practiceSchema.parse(seedPractices[0]);
const S = 1000;

describe('Shambhavi Mahamudra flow', () => {
  it('plays start chime immediately and runs step 1 as a timer', () => {
    const h = harness(inner());
    h.session.start();
    expect(h.log).toEqual(['chime']);
    const st = h.session.getState();
    expect(st.status).toBe('running');
    expect(st.stepIndex).toBe(0);
    expect(st.remainingMs).toBe(300 * S);
  });

  it('plays no cues while a timed step runs (no ticking)', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(299 * S);
    expect(h.log).toEqual(['chime']);
  });

  it('rings the bell at exactly 5 minutes, waits 5s in silence, then chimes', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(299_750);
    expect(h.log).toEqual(['chime']);
    h.advance(250);
    expect(h.log).toEqual(['chime', 'temple-bell']);
    expect(h.session.getState().status).toBe('transitioning');
    h.advance(4_750);
    expect(h.log).toEqual(['chime', 'temple-bell']); // silent transition
    expect(h.session.getState().remainingMs).toBe(250);
    h.advance(250);
    expect(h.log).toEqual(['chime', 'temple-bell', 'chime']);
    expect(h.session.getState().stepIndex).toBe(1);
  });

  it('does not advance the Om step by time, only by 21 repetitions', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(305 * S);
    expect(h.session.getState().stepIndex).toBe(1);
    h.advance(10 * 60 * S); // very long wait
    expect(h.session.getState().stepIndex).toBe(1);
    expect(h.session.getState().status).toBe('running');
    for (let i = 0; i < 20; i++) h.session.addRepetition();
    expect(h.session.getState().repetitions).toBe(20);
    expect(h.session.getState().status).toBe('running');
    const bells = h.log.filter((c) => c === 'temple-bell').length;
    h.session.addRepetition();
    expect(h.log.filter((c) => c === 'temple-bell').length).toBe(bells + 1);
    expect(h.session.getState().status).toBe('transitioning');
  });

  it('runs the whole practice with 4 chimes, 4 bells and no transition after the end', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(305 * S);
    h.session.setRepetitions(21);
    h.advance(5 * S);
    h.advance(305 * S);
    h.advance(366 * S);
    const st = h.session.getState();
    expect(st.status).toBe('completed');
    const cues = h.log.filter((c) => c !== 'attention');
    expect(cues.filter((c) => c === 'chime')).toHaveLength(4);
    expect(cues.filter((c) => c === 'temple-bell')).toHaveLength(4);
    expect(cues[cues.length - 1]).toBe('temple-bell');
    const before = h.log.length;
    h.advance(60 * S);
    expect(h.log.length).toBe(before); // nothing after completion
  });

  it('is exact despite coarse or late ticks (timestamp based)', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(300 * S, 60 * S); // a single tick after the app was suspended
    expect(h.log).toContain('temple-bell');
    h.advance(5 * S, 5 * S);
    expect(h.session.getState().stepIndex).toBe(1);
  });

  it('credits overflow so late ticks do not stretch later steps', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(300 * S + 2_000, 302 * S); // detected 2s late
    expect(h.session.getState().remainingMs).toBe(3_000);
  });
});

describe('pause / resume / stop', () => {
  it('freezes time while paused', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(100 * S);
    h.session.pause();
    expect(h.session.getState().status).toBe('paused');
    h.advance(1000 * S);
    expect(h.session.getState().remainingMs).toBe(200 * S);
    h.session.resume();
    h.advance(200 * S);
    expect(h.log).toContain('temple-bell');
  });

  it('pausing during a transition freezes the transition', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(300 * S);
    h.advance(2 * S);
    h.session.pause();
    h.advance(60 * S);
    expect(h.session.getState().stepIndex).toBe(0);
    h.session.resume();
    h.advance(3 * S);
    expect(h.session.getState().stepIndex).toBe(1);
  });

  it('ignores repetitions while paused', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(305 * S);
    h.session.pause();
    h.session.addRepetition(5);
    expect(h.session.getState().repetitions).toBe(0);
  });

  it('stop ends the session permanently', () => {
    const h = harness(inner());
    h.session.start();
    h.session.stop();
    expect(h.session.getState().status).toBe('stopped');
    h.advance(1000 * S);
    expect(h.log).toEqual(['chime']);
    h.session.resume();
    expect(h.session.getState().status).toBe('stopped');
  });
});

describe('repetition steps', () => {
  it('prompts with the attention cue after the silence timeout, then keeps waiting', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(305 * S);
    const attn = () => h.log.filter((c) => c === 'attention').length;
    h.advance(59 * S);
    expect(attn()).toBe(0);
    h.advance(1 * S);
    expect(attn()).toBe(1);
    h.advance(60 * S);
    expect(attn()).toBe(2);
    expect(h.session.getState().stepIndex).toBe(1); // never skipped
  });

  it('a detected repetition resets the silence timer', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(305 * S);
    h.advance(50 * S);
    h.session.addRepetition();
    h.advance(50 * S);
    expect(h.log.filter((c) => c === 'attention')).toHaveLength(0);
  });

  it('supports manual correction downwards and upwards', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(305 * S);
    h.session.setRepetitions(8);
    h.session.setRepetitions(7);
    expect(h.session.getState().repetitions).toBe(7);
    h.session.setRepetitions(-3);
    expect(h.session.getState().repetitions).toBe(0);
  });

  it('manual detection mode never prompts for silence', () => {
    const p = inner();
    (p.steps[1] as any).detectionMode = 'manual';
    const h = harness(p);
    h.session.start();
    h.advance(305 * S);
    h.advance(300 * S);
    expect(h.log).not.toContain('attention');
  });

  it('ignores repetitions on a timer step', () => {
    const h = harness(inner());
    h.session.start();
    h.session.addRepetition(10);
    expect(h.session.getState().repetitions).toBe(0);
  });
});

describe('robustness', () => {
  it('audio failures (sync or async) never affect timing', () => {
    const h = harness(inner(), () => { throw new Error('audio dead'); });
    h.session.start();
    h.advance(300 * S);
    expect(h.session.getState().status).toBe('transitioning');
    const h2 = harness(inner(), () => Promise.reject(new Error('interrupted')));
    h2.session.start();
    h2.advance(300 * S);
    expect(h2.session.getState().status).toBe('transitioning');
  });

  it('snapshot + restore resumes paused with the same progress', () => {
    const h = harness(inner());
    h.session.start();
    h.advance(120 * S);
    const snap = h.session.snapshot();
    const h2 = harness(inner());
    h2.session.restore(snap);
    const st = h2.session.getState();
    expect(st.status).toBe('paused');
    expect(st.remainingMs).toBe(180 * S);
    expect(h2.log).toEqual([]); // no start cue replay
    h2.advance(500 * S);
    expect(h2.session.getState().remainingMs).toBe(180 * S);
    h2.session.resume();
    h2.advance(180 * S);
    expect(h2.log).toEqual(['temple-bell']);
  });

  it('restore rejects a snapshot from another practice', () => {
    const h = harness(inner());
    expect(() => h.session.restore({ practiceId: 'x', stepIndex: 0, phase: 'step', elapsedMs: 0, repetitions: 0, savedAt: 0 })).toThrow();
  });

  it('zero transition goes straight to the next step', () => {
    const p = inner();
    p.transitionSeconds = 0;
    const h = harness(p);
    h.session.start();
    h.advance(300 * S);
    expect(h.session.getState().stepIndex).toBe(1);
    expect(h.log).toEqual(['chime', 'temple-bell', 'chime']);
  });

  it('fail() moves to error state', () => {
    const h = harness(inner());
    h.session.start();
    h.session.fail('Microphone unavailable');
    expect(h.session.getState()).toMatchObject({ status: 'error', error: 'Microphone unavailable' });
  });
});

describe('configuration drives behaviour', () => {
  it('editing a duration changes the next session', () => {
    const p = inner();
    p.steps[0] = { ...p.steps[0], durationSeconds: 60 } as any;
    const h = harness(p);
    h.session.start();
    h.advance(60 * S);
    expect(h.log).toContain('temple-bell');
  });

  it('a brand-new practice with manual and custom cues runs without engine changes', () => {
    const p = practiceSchema.parse({
      id: 'evening', name: 'Evening', transitionSeconds: 2,
      steps: [
        { id: 'a', name: 'Sit', type: 'timer', durationSeconds: 10, startCue: null, completionCue: 'soft' },
        { id: 'b', name: 'Reflect', type: 'manual', startCue: 'chime', completionCue: null },
      ],
    });
    const h = harness(p);
    h.session.start();
    h.advance(10 * S);
    h.advance(2 * S);
    expect(h.session.getState().step.name).toBe('Reflect');
    h.advance(3600 * S);
    expect(h.session.getState().status).toBe('running'); // waits for the user
    h.session.finishStep();
    expect(h.session.getState().status).toBe('completed');
    expect(h.log).toEqual(['soft', 'chime']);
  });
});

describe('schema and estimates', () => {
  it('estimates Shambhavi Mahamudra as about 21 minutes', () => {
    const e = estimatePractice(inner());
    expect(e.seconds).toBe(300 + 21 * 14 + 300 + 360 + 15);
    expect(e.exact).toBe(false);
  });

  it('rejects invalid practices', () => {
    expect(practiceSchema.safeParse({ id: 'x', name: ' ', steps: [] }).success).toBe(false);
    expect(practiceSchema.safeParse({ id: 'x', name: 'A', steps: [{ id: 's', name: 'T', type: 'timer', durationSeconds: 0 }] }).success).toBe(false);
  });

  it('fills defaults for sounds and transition', () => {
    const p = practiceSchema.parse({ id: 'x', name: 'A', steps: [{ id: 's', name: 'T', type: 'timer', durationSeconds: 5 }] });
    expect(p.transitionSeconds).toBe(5);
    expect(p.steps[0].startCue).toBe('chime');
    expect(p.steps[0].completionCue).toBe('temple-bell');
  });
});
