import { KV } from './kv';
import { LEGACY, RENAMED } from './migrations';

/**
 * Brings history and the resume checkpoint in line with the renamed built-in Kriya.
 * Safe to run on every launch: it only touches records that still use the old id.
 */
export async function migrateLegacyAuxData(kv: KV): Promise<void> {
  const rawHistory = await kv.getItem('history');
  if (rawHistory) {
    try {
      const list = JSON.parse(rawHistory);
      if (Array.isArray(list) && list.some((e) => e?.practiceId === LEGACY.id)) {
        const next = list.map((e) =>
          e?.practiceId === LEGACY.id
            ? { ...e, practiceId: RENAMED.id, practiceName: e.practiceName === LEGACY.name ? RENAMED.name : e.practiceName }
            : e,
        );
        await kv.setItem('history', JSON.stringify(next));
      }
    } catch {
      /* unreadable history is left alone */
    }
  }
  const rawSession = await kv.getItem('active-session');
  if (rawSession) {
    try {
      const snap = JSON.parse(rawSession);
      if (snap?.practiceId === LEGACY.id) await kv.setItem('active-session', JSON.stringify({ ...snap, practiceId: RENAMED.id }));
    } catch {
      /* ignore */
    }
  }
}
