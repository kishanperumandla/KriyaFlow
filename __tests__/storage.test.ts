import { memoryKV } from '../src/storage/kv';
import { PracticeRepo } from '../src/storage/practiceRepo';
import { serializePractices, parseImport } from '../src/storage/portability';
import { SessionStore } from '../src/storage/sessionStore';
import { HistoryStore, currentStreak, HistoryEntry, weekMinutes } from '../src/storage/history';
import { blankPractice, duplicatePractice, moveItem, changeStepType, newStep } from '../src/domain/practiceOps';
import { practiceSchema } from '../src/domain/schema';
import { seedPractices } from '../src/domain/seed';
import { LEGACY, RENAMED } from '../src/storage/migrations';
import { migrateLegacyAuxData } from '../src/storage/legacyRename';
import { measureOf, setMeasure } from '../src/domain/practiceOps';

describe('PracticeRepo', () => {
  it('installs seeds on first launch and persists edits', async () => {
    const kv = memoryKV();
    const repo = new PracticeRepo(kv);
    const first = await repo.load();
    expect(first.map((p) => p.id)).toEqual(['shambhavi-mahamudra']);
    first[0].transitionSeconds = 9;
    await repo.save(first);
    const again = await new PracticeRepo(kv).load();
    expect(again[0].transitionSeconds).toBe(9);
  });

  it('keeps an empty library empty (user deleted everything)', async () => {
    const kv = memoryKV();
    const repo = new PracticeRepo(kv);
    await repo.load();
    await repo.save([]);
    expect(await repo.load()).toEqual([]);
  });

  it('survives corrupt data, preserving it for recovery', async () => {
    const kv = memoryKV({ practices: '{not json' });
    const list = await new PracticeRepo(kv).load();
    expect(list).toHaveLength(1);
    expect(kv.data['practices.corrupt']).toBe('{not json');
  });

  it('drops invalid practices but keeps valid ones', async () => {
    const kv = memoryKV({
      practices: JSON.stringify({ schemaVersion: 1, practices: [seedPractices[0], { id: 'bad' }] }),
    });
    expect(await new PracticeRepo(kv).load()).toHaveLength(1);
  });
});

describe('export / import', () => {
  const p = practiceSchema.parse(seedPractices[0]);

  it('round-trips', () => {
    const r = parseImport(serializePractices([p]), new Set());
    expect(r.practices).toEqual([p]);
    expect(r.skipped).toBe(0);
  });

  it('gives imported practices fresh ids when they collide', () => {
    const r = parseImport(serializePractices([p]), new Set([p.id]));
    expect(r.practices[0].id).not.toBe(p.id);
    expect(r.practices[0].name).toBe(p.name);
  });

  it('rejects non-exports with a clear message', () => {
    expect(() => parseImport('hello', new Set())).toThrow(/not valid JSON/);
    expect(() => parseImport('{"a":1}', new Set())).toThrow(/not a Kriya export/);
    expect(() => parseImport(JSON.stringify({ format: 'practice-app-export', schemaVersion: 99, practices: [] }), new Set())).toThrow(/newer/);
  });

  it('skips invalid entries inside a valid file', () => {
    const text = JSON.stringify({ format: 'practice-app-export', schemaVersion: 1, practices: [p, { id: 'x' }] });
    const r = parseImport(text, new Set());
    expect(r.practices).toHaveLength(1);
    expect(r.skipped).toBe(1);
  });
});

describe('session checkpoint', () => {
  const snap = { practiceId: 'a', stepIndex: 1, phase: 'step' as const, elapsedMs: 5, repetitions: 3, savedAt: 1000 };
  it('saves, loads and clears', async () => {
    const s = new SessionStore(memoryKV(), () => 2000);
    await s.save(snap);
    expect(await s.load()).toEqual(snap);
    await s.clear();
    expect(await s.load()).toBeNull();
  });
  it('ignores stale checkpoints (older than 12h)', async () => {
    const s = new SessionStore(memoryKV(), () => 1000 + 13 * 3600 * 1000);
    await s.save(snap);
    expect(await s.load()).toBeNull();
  });
});

describe('history', () => {
  const e = (endedAt: number, status: 'completed' | 'stopped' = 'completed'): HistoryEntry => ({
    id: String(endedAt), practiceId: 'a', practiceName: 'A', startedAt: endedAt - 1000, endedAt, status, stepsCompleted: 1, stepCount: 1,
  });
  const DAY = 86400000;
  const now = Date.UTC(2026, 11, 14, 12);

  it('stores newest first', async () => {
    const h = new HistoryStore(memoryKV());
    await h.add(e(1));
    await h.add(e(2));
    expect((await h.list()).map((x) => x.endedAt)).toEqual([2, 1]);
  });
  it('counts consecutive days, allowing today to be empty', () => {
    expect(currentStreak([e(now), e(now - DAY), e(now - 2 * DAY)], now, 0)).toBe(3);
    expect(currentStreak([e(now - DAY), e(now - 2 * DAY)], now, 0)).toBe(2);
    expect(currentStreak([e(now - 3 * DAY)], now, 0)).toBe(0);
  });
  it('a gap breaks the streak and stopped sessions do not count', () => {
    expect(currentStreak([e(now), e(now - 2 * DAY)], now, 0)).toBe(1);
    expect(currentStreak([e(now, 'stopped')], now, 0)).toBe(0);
  });
});

describe('practice operations', () => {
  it('blank practice is valid', () => {
    expect(practiceSchema.safeParse(blankPractice()).success).toBe(true);
  });
  it('duplicate has new ids and a copy name', () => {
    const p = practiceSchema.parse(seedPractices[0]);
    const d = duplicatePractice(p);
    expect(d.id).not.toBe(p.id);
    expect(d.name).toBe('Shambhavi Mahamudra copy');
    expect(d.steps.map((s) => s.id)).not.toEqual(p.steps.map((s) => s.id));
    expect(practiceSchema.safeParse(d).success).toBe(true);
  });
  it('moveItem reorders and ignores out-of-range', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 3)).toEqual([1, 2, 3]);
  });
  it('changing step type keeps name and cues and stays valid', () => {
    const s = { ...newStep('timer'), name: 'Hum', completionCue: null } as any;
    const r = changeStepType(s, 'repetition');
    expect(r).toMatchObject({ type: 'repetition', name: 'Hum', completionCue: null, id: s.id });
    expect(practiceSchema.safeParse({ ...blankPractice(), steps: [r] }).success).toBe(true);
  });
});

const legacyPractice = (over: any = {}) => {
  const base = JSON.parse(JSON.stringify(seedPractices[0]));
  base.id = LEGACY.id; base.name = LEGACY.name; base.description = LEGACY.description;
  base.steps[0].id = LEGACY.step1Id; base.steps[0].name = LEGACY.step1Name;
  base.schemaVersion = 1;
  return { ...base, ...over };
};

describe('v1 -> v2 migration', () => {
  it('renames the untouched built-in practice including step 1, and persists it', async () => {
    const kv = memoryKV();
    await kv.setItem('practices', JSON.stringify({ schemaVersion: 1, practices: [legacyPractice()] }));
    const [p] = await new PracticeRepo(kv).load();
    expect(p.id).toBe(RENAMED.id);
    expect(p.name).toBe(RENAMED.name);
    expect(p.steps[0].name).toBe(RENAMED.step1Name);
    expect(JSON.parse((await kv.getItem('practices'))!).schemaVersion).toBe(2);
  });
  it('keeps names the user customised', async () => {
    const kv = memoryKV();
    await kv.setItem('practices', JSON.stringify({ schemaVersion: 1, practices: [legacyPractice({ name: 'My morning', description: 'mine' })] }));
    const [p] = await new PracticeRepo(kv).load();
    expect(p.id).toBe(RENAMED.id);
    expect(p.name).toBe('My morning');
    expect(p.description).toBe('mine');
  });
  it('still imports old v1 export files', () => {
    const text = JSON.stringify({ format: 'practice-app-export', schemaVersion: 1, practices: [legacyPractice()] });
    expect(parseImport(text, new Set()).practices.length).toBe(1);
  });
  it('rewrites history and the resume checkpoint, idempotently', async () => {
    const kv = memoryKV();
    const h = new HistoryStore(kv);
    await h.add({ id: 'x', practiceId: LEGACY.id, practiceName: LEGACY.name, startedAt: 1, endedAt: 2, status: 'completed', stepsCompleted: 4, stepCount: 4 });
    await migrateLegacyAuxData(kv);
    await migrateLegacyAuxData(kv);
    const [e] = await h.list();
    expect(e.practiceId).toBe(RENAMED.id);
    expect(e.practiceName).toBe(RENAMED.name);
  });
});

describe('history deletion', () => {
  const mk = (id: string): HistoryEntry => ({ id, practiceId: 'a', practiceName: 'A', startedAt: 1, endedAt: 2, status: 'completed', stepsCompleted: 1, stepCount: 1 });
  it('removes one entry, then all', async () => {
    const h = new HistoryStore(memoryKV());
    await h.add(mk('1')); await h.add(mk('2')); await h.add(mk('3'));
    await h.remove('2');
    expect((await h.list()).map((e) => e.id)).toEqual(['3', '1']);
    await h.clear();
    expect(await h.list()).toEqual([]);
  });
});

describe('step measure', () => {
  it('maps the four user-facing choices onto step types', () => {
    const s = newStep('timer');
    const count = setMeasure(s, 'count');
    expect(count.type).toBe('repetition');
    expect(measureOf(count)).toBe('count');
    const chant = setMeasure(count, 'chant');
    expect(measureOf(chant)).toBe('chant');
    expect(measureOf(setMeasure(chant, 'done'))).toBe('done');
    expect(measureOf(setMeasure(chant, 'time'))).toBe('time');
  });
});

describe('weekMinutes', () => {
  const now = Date.UTC(2026, 11, 14, 12); // Monday 14 Dec 2026, UTC
  const mk = (daysAgo: number, mins: number): HistoryEntry => ({
    id: String(daysAgo) + mins, practiceId: 'a', practiceName: 'A', startedAt: now - daysAgo * 86400000 - mins * 60000, endedAt: now - daysAgo * 86400000, status: 'completed', stepsCompleted: 1, stepCount: 1,
  });
  it('sums minutes per day, oldest first, ending today', () => {
    const w = weekMinutes([mk(0, 20), mk(0, 5), mk(2, 17), mk(9, 30)], now, 0);
    expect(w.length).toBe(7);
    expect(w[6]).toEqual({ label: 'M', minutes: 25 });
    expect(w[4].minutes).toBe(17);
    expect(w.reduce((a, d) => a + d.minutes, 0)).toBe(42); // the 9-days-ago entry is outside the window
  });
});
