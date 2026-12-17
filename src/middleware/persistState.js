/**
 * Saves settings and the current board after each change (debounced),
 * so a refresh brings back the same table.
 */
import { Actions } from '../model/appState.js?v=202612142200';

const PERSISTED = new Set([
  Actions.SETTINGS_CHANGED,
  Actions.BOARD_SET,
  Actions.TOKEN_REVEALED,
  Actions.TOKENS_REVEALED_ALL,
  Actions.TOKENS_HIDDEN_ALL,
  Actions.TOKENS_HIDDEN_AGAIN,
]);

export const persistState = (storage, { delay = 150 } = {}) => (store) => {
  let timer = 0;
  const save = () => {
    const { settings, board, seed, hidden } = store.getState();
    storage.save({ settings, board: board?.toJSON() ?? null, seed, hidden });
  };
  return (next) => (action) => {
    const result = next(action);
    if (PERSISTED.has(action.type)) {
      clearTimeout(timer);
      timer = setTimeout(save, delay);
    }
    return result;
  };
};
