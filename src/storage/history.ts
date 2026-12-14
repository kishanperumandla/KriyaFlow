import { KV } from './kv';

export interface HistoryEntry {
  id: string;
  practiceId: string;
  practiceName: string;
  startedAt: number;
  endedAt: number;
  status: 'completed' | 'stopped';
  stepsCompleted: number;
  stepCount: number;
}

const KEY = 'history';
const MAX = 500;

export class HistoryStore {
  constructor(private kv: KV) {}

  async list(): Promise<HistoryEntry[]> {
    const raw = await this.kv.getItem(KEY);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  async add(e: HistoryEntry): Promise<void> {
    const all = [e, ...(await this.list())].slice(0, MAX);
    await this.kv.setItem(KEY, JSON.stringify(all));
  }

  /** Delete a single entry. */
  async remove(id: string): Promise<void> {
    const rest = (await this.list()).filter((e) => e.id !== id);
    await this.kv.setItem(KEY, JSON.stringify(rest));
  }

  /** Delete all history. Only the user ever triggers this. */
  async clear(): Promise<void> {
    await this.kv.removeItem(KEY);
  }
}

const dayKey = (t: number, tzOffsetMin: number) => Math.floor((t - tzOffsetMin * 60000) / 86400000);

/** Consecutive days (ending today or yesterday) with at least one completed practice. */
export function currentStreak(entries: HistoryEntry[], now: number, tzOffsetMin = new Date(now).getTimezoneOffset()): number {
  const days = new Set(entries.filter((e) => e.status === 'completed').map((e) => dayKey(e.endedAt, tzOffsetMin)));
  let d = dayKey(now, tzOffsetMin);
  if (!days.has(d)) d -= 1;
  let n = 0;
  while (days.has(d)) {
    n++;
    d--;
  }
  return n;
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Minutes practised on each of the last 7 local days (oldest first, today last). Counts stopped sessions too. */
export function weekMinutes(entries: HistoryEntry[], now: number, tzOffsetMin = new Date(now).getTimezoneOffset()): { label: string; minutes: number }[] {
  const today = dayKey(now, tzOffsetMin);
  const out = Array.from({ length: 7 }, (_, i) => {
    const d = today - 6 + i;
    // weekday of that local day (day 0 of the epoch was a Thursday)
    return { day: d, label: DAY_LETTERS[(((d + 4) % 7) + 7) % 7], minutes: 0 };
  });
  for (const e of entries) {
    const slot = out.find((o) => o.day === dayKey(e.endedAt, tzOffsetMin));
    if (slot) slot.minutes += Math.max(0, (e.endedAt - e.startedAt) / 60000);
  }
  return out.map((o) => ({ label: o.label, minutes: Math.round(o.minutes) }));
}
