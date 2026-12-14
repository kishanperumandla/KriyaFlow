let counter = 0;
/** Short unique id, e.g. practice-lq3k9f-4x7a-1 */
export function newId(prefix: string): string {
  counter++;
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}-${counter}`;
}
