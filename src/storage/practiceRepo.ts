import { Practice, SCHEMA_VERSION } from '../domain/schema';
import { seedPractices } from '../domain/seed';
import { KV } from './kv';
import { migrate, Stored, validatePractices } from './migrations';

const KEY = 'practices';

export class PracticeRepo {
  constructor(private kv: KV) {}

  /** Loads practices. First launch (nothing stored) installs the seed practices. */
  async load(): Promise<Practice[]> {
    const raw = await this.kv.getItem(KEY);
    if (raw === null) {
      const seeded = seedPractices.map((p) => structuredCloneJson(p));
      await this.save(seeded);
      return seeded;
    }
    try {
      const before = JSON.parse(raw) as Stored;
      const stored = migrate(before);
      const { practices } = validatePractices(stored.practices);
      if (before.schemaVersion !== stored.schemaVersion) await this.save(practices); // keep the upgraded copy
      return practices;
    } catch {
      // Keep the unreadable data for recovery, then start from defaults.
      await this.kv.setItem(KEY + '.corrupt', raw);
      const seeded = seedPractices.map((p) => structuredCloneJson(p));
      await this.save(seeded);
      return seeded;
    }
  }

  async save(practices: Practice[]): Promise<void> {
    const stored: Stored = { schemaVersion: SCHEMA_VERSION, practices };
    await this.kv.setItem(KEY, JSON.stringify(stored));
  }
}

export const structuredCloneJson = <T>(v: T): T => JSON.parse(JSON.stringify(v));
