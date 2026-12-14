/**
 * Keeps the address bar's #hash in step with the board, so the URL is always shareable.
 * Uses replaceState, which doesn't fire "hashchange" or add history entries.
 */
import { Actions } from '../model/appState.js?v=202612142030';
import { buildShareHash } from '../services/share.service.js?v=202612142030';

export const syncUrl = (win = globalThis.window) => (store) => (next) => (action) => {
  const result = next(action);
  if (action.type === Actions.BOARD_SET || action.type === Actions.SETTINGS_CHANGED) {
    const hash = buildShareHash(store.getState());
    if (hash && win?.history?.replaceState) {
      const { pathname, search } = win.location;
      win.history.replaceState(null, '', `${pathname}${search}#${hash}`);
    }
  }
  return result;
};
