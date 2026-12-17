/**
 * Application state shape, actions and the reducer that applies them.
 * hidden: sorted cell indices whose number token is face down.
 */
import { DEFAULT_SETTINGS } from './Settings.js?v=202612170556';

export const Actions = Object.freeze({
  SETTINGS_CHANGED: 'settings/changed',
  BOARD_SET: 'board/set',
  TOKEN_REVEALED: 'tokens/revealed',
  TOKENS_REVEALED_ALL: 'tokens/revealedAll',
  TOKENS_HIDDEN_ALL: 'tokens/hiddenAll',
  TOKENS_HIDDEN_AGAIN: 'tokens/hiddenAgain',
});

const EMPTY = Object.freeze([]);

export function createInitialState(settings = DEFAULT_SETTINGS) {
  return Object.freeze({ settings, board: null, seed: null, relaxed: EMPTY, hidden: EMPTY });
}

export function appReducer(state, action) {
  switch (action.type) {
    case Actions.SETTINGS_CHANGED:
      return action.settings === state.settings ? state : Object.freeze({ ...state, settings: action.settings });

    case Actions.BOARD_SET:
      return Object.freeze({
        ...state,
        board: action.board,
        seed: action.seed ?? null,
        relaxed: Object.freeze([...(action.relaxed ?? [])]),
        hidden: Object.freeze([...(action.hidden ?? [])].sort((a, b) => a - b)),
      });

    case Actions.TOKEN_REVEALED:
      if (!state.hidden.includes(action.index)) return state;
      return Object.freeze({ ...state, hidden: Object.freeze(state.hidden.filter((i) => i !== action.index)) });

    case Actions.TOKENS_REVEALED_ALL:
      return state.hidden.length ? Object.freeze({ ...state, hidden: EMPTY }) : state;

    case Actions.TOKENS_HIDDEN_ALL:
      return state.board
        ? Object.freeze({ ...state, hidden: Object.freeze(state.board.tokenIndices()) })
        : state;

    case Actions.TOKENS_HIDDEN_AGAIN:
      return Object.freeze({ ...state, hidden: Object.freeze([...action.hidden]) });

    default:
      return state;
  }
}

export const selectAnyHidden = (state) => state.hidden.length > 0;
