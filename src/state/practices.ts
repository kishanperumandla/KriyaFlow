import { create } from 'zustand';
import { Practice } from '../domain/schema';
import { seedPractices } from '../domain/seed';
import { duplicatePractice } from '../domain/practiceOps';
import { parseImport, serializePractices } from '../storage/portability';
import { practiceRepo, sessionStore } from './services';
import { migrateLegacyAuxData } from '../storage/legacyRename';
import { deviceKV } from '../storage/kv';

interface PracticesState {
  practices: Practice[];
  loaded: boolean;
  init: () => Promise<void>;
  get: (id: string) => Practice | undefined;
  upsert: (p: Practice) => Promise<void>;
  remove: (id: string) => Promise<void>;
  duplicate: (id: string) => Promise<Practice | undefined>;
  restoreDefaults: () => Promise<void>;
  exportText: () => string;
  importText: (text: string) => Promise<{ added: number; skipped: number }>;
}

export const usePractices = create<PracticesState>((set, get) => {
  const commit = async (practices: Practice[]) => {
    set({ practices });
    await practiceRepo.save(practices);
  };
  return {
    practices: [],
    loaded: false,
    init: async () => {
      if (get().loaded) return;
      await migrateLegacyAuxData(deviceKV);
      set({ practices: await practiceRepo.load(), loaded: true });
    },
    get: (id) => get().practices.find((p) => p.id === id),
    upsert: async (p) => {
      const list = get().practices;
      const i = list.findIndex((x) => x.id === p.id);
      await commit(i === -1 ? [...list, p] : list.map((x) => (x.id === p.id ? p : x)));
    },
    /** Deletes the Kriya only. History is deliberately left untouched: it can only be deleted by the user from History. */
    remove: async (id) => {
      await commit(get().practices.filter((p) => p.id !== id));
      const snap = await sessionStore.load();
      if (snap?.practiceId === id) await sessionStore.clear(); // nothing left to resume
    },
    duplicate: async (id) => {
      const src = get().get(id);
      if (!src) return undefined;
      const copy = duplicatePractice(src);
      await commit([...get().practices, copy]);
      return copy;
    },
    /** Re-install the built-in practices as shipped; the user's own practices are untouched. */
    restoreDefaults: async () => {
      const seeds = JSON.parse(JSON.stringify(seedPractices)) as Practice[];
      const seedIds = new Set(seeds.map((s) => s.id));
      await commit([...seeds, ...get().practices.filter((p) => !seedIds.has(p.id))]);
    },
    exportText: () => serializePractices(get().practices),
    importText: async (text) => {
      const r = parseImport(text, new Set(get().practices.map((p) => p.id)));
      await commit([...get().practices, ...r.practices]);
      return { added: r.practices.length, skipped: r.skipped };
    },
  };
});
