import { SessionSnapshot } from '../engine/session';
import { KV } from './kv';

const KEY = 'active-session';
const MAX_AGE_MS = 12 * 3600 * 1000;

/** Checkpoint of the running session so an interrupted one can be offered for resumption. */
export class SessionStore {
  constructor(private kv: KV, private now: () => number = Date.now) {}

  async save(s: SessionSnapshot): Promise<void> {
    await this.kv.setItem(KEY, JSON.stringify(s));
  }

  async load(): Promise<SessionSnapshot | null> {
    const raw = await this.kv.getItem(KEY);
    if (!raw) return null;
    try {
      const s = JSON.parse(raw) as SessionSnapshot;
      if (typeof s.practiceId !== 'string' || typeof s.stepIndex !== 'number') return null;
      if (this.now() - s.savedAt > MAX_AGE_MS) return null;
      return s;
    } catch {
      return null;
    }
  }

  async clear(): Promise<void> {
    await this.kv.removeItem(KEY);
  }
}
