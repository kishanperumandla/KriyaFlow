import { Practice, practiceSchema, SCHEMA_VERSION } from '../domain/schema';

export interface Stored {
  schemaVersion: number;
  practices: unknown[];
}

/** The built-in Kriya as it was first shipped (before the rename). Used only to upgrade old data. */
export const LEGACY = {
  id: 'inner-engineering',
  name: 'Inner Engineering',
  description: 'My daily Inner Engineering practice',
  step1Id: 'alternate-breathing',
  step1Name: 'Alternate Nostril Breathing',
};
export const RENAMED = {
  id: 'shambhavi-mahamudra',
  name: 'Shambhavi Mahamudra',
  description: 'My daily Shambhavi Mahamudra Kriya',
  step1Id: 'sukha-pranayama',
  step1Name: 'Sukha Pranayama',
};

/**
 * v1 → v2: the built-in Kriya was renamed. Only fields still holding the original shipped
 * values are changed, so anything the user edited is left exactly as they wrote it.
 */
function v1ToV2(practices: unknown[]): unknown[] {
  return practices.map((raw) => {
    if (!raw || typeof raw !== 'object') return raw;
    const p: any = { ...(raw as any), schemaVersion: 2 };
    if (p.id === LEGACY.id) {
      p.id = RENAMED.id;
      if (p.name === LEGACY.name) p.name = RENAMED.name;
      if (p.description === LEGACY.description) p.description = RENAMED.description;
      if (Array.isArray(p.steps)) {
        p.steps = p.steps.map((s: any) =>
          s && s.id === LEGACY.step1Id && s.name === LEGACY.step1Name ? { ...s, id: RENAMED.step1Id, name: RENAMED.step1Name } : s,
        );
      }
    }
    return p;
  });
}

/**
 * Upgrade stored data to the current schema, one version at a time.
 * To change the schema: bump SCHEMA_VERSION and add a `case N:` that converts N → N+1.
 */
export function migrate(stored: Stored): Stored {
  let s = stored;
  while (s.schemaVersion < SCHEMA_VERSION) {
    switch (s.schemaVersion) {
      case 1:
        s = { schemaVersion: 2, practices: v1ToV2(s.practices) };
        break;
      default:
        throw new Error(`No migration from schema ${s.schemaVersion}`);
    }
  }
  return s;
}

/** Validate each practice; drop (and report) any that are corrupt instead of failing the app. */
export function validatePractices(raw: unknown[]): { practices: Practice[]; dropped: number } {
  const practices: Practice[] = [];
  let dropped = 0;
  const seen = new Set<string>();
  for (const item of raw) {
    const r = practiceSchema.safeParse(item);
    if (r.success && !seen.has(r.data.id)) {
      seen.add(r.data.id);
      practices.push(r.data);
    } else dropped++;
  }
  return { practices, dropped };
}
