/**
 * Keeps the address bar's #hash in step with the board, so the URL is always shareable,
 * and gives every new board its own history entry, so Back returns to the one before.
 *
 * Which tokens are still face down goes in the entry's state, not the link: a reload keeps
 * the game in progress, while anyone who opens the link still starts with every token hidden.
 */
import { Actions } from '../model/appState.js?v=202612142200';
import { buildShareHash } from '../services/share.service.js?v=202612142200';

/** The state saved with a history entry, or null when the entry isn't one of ours. */
export const boardEntry = (state) => (Array.isArray(state?.hidden) ? state : null);

export const syncUrl = (win = globalThis.window) => (store) => (next) => (action) => {
  const result = next(action);
  // A new board follows at once. Writing now would put the new settings on the old board's entry.
  if (action.rebuilds) return result;
  const state = store.getState();
  const hash = buildShareHash(state);
  if (!hash || !win?.history?.replaceState) return result;
  const { history, location } = win;
  const isNewBoard = action.type === Actions.BOARD_SET && !action.restored
    && boardEntry(history.state) && location.hash !== `#${hash}`;
  const args = [{ hidden: [...state.hidden] }, '', `${location.pathname}${location.search}#${hash}`];
  try {
    if (isNewBoard) history.pushState(...args);
    else history.replaceState(...args);
  } catch {
    /* Safari refuses more than 100 changes in 30 seconds; the next change catches up. */
  }
  return result;
};
