/**
 * Remembers settings and the last board between visits.
 * Fails quietly when storage is unavailable (private browsing, blocked cookies).
 */
const KEY = 'catangen:v1';

export function createStorage(backend = globalThis.localStorage) {
  return Object.freeze({
    load() {
      try {
        const raw = backend?.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    save(data) {
      try {
        backend?.setItem(KEY, JSON.stringify(data));
        return true;
      } catch {
        return false;
      }
    },
    clear() {
      try {
        backend?.removeItem(KEY);
      } catch {
        /* storage unavailable */
      }
    },
  });
}
