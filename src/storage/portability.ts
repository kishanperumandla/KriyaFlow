import { Practice, SCHEMA_VERSION } from '../domain/schema';
import { migrate, validatePractices } from './migrations';
import { newId } from '../domain/ids';

const FORMAT = 'practice-app-export';

export function serializePractices(practices: Practice[]): string {
  return JSON.stringify({ format: FORMAT, schemaVersion: SCHEMA_VERSION, practices }, null, 2);
}

export interface ImportResult {
  practices: Practice[];
  skipped: number;
}

/** Parse an export file. Imported practices that collide with existing ids get fresh ids. */
export function parseImport(text: string, existingIds: Set<string>): ImportResult {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (!data || data.format !== FORMAT || !Array.isArray(data.practices)) {
    throw new Error('This file is not a Kriya export.');
  }
  if (typeof data.schemaVersion !== 'number' || data.schemaVersion > SCHEMA_VERSION) {
    throw new Error('This file was made by a newer version of the app.');
  }
  const migrated = migrate({ schemaVersion: data.schemaVersion, practices: data.practices });
  const { practices, dropped } = validatePractices(migrated.practices);
  const used = new Set(existingIds);
  const out = practices.map((p) => {
    if (!used.has(p.id)) {
      used.add(p.id);
      return p;
    }
    const id = newId('practice');
    used.add(id);
    return { ...p, id };
  });
  return { practices: out, skipped: dropped };
}
