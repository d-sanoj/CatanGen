/**
 * Settings changes and their side effects on the board.
 */
import { Actions } from '../model/appState.js?v=202612170556';

export class SettingsController {
  #store;
  #board;

  constructor(store, boardController) {
    this.#store = store;
    this.#board = boardController;
  }

  #change(patch) {
    this.#store.dispatch({ type: Actions.SETTINGS_CHANGED, patch });
  }

  /** A change that needs a new board, built from the same seed. */
  #rebuild(patch) {
    this.#store.dispatch({ type: Actions.SETTINGS_CHANGED, patch, rebuilds: true });
    this.#board.generate({ seed: this.#store.getState().seed });
  }

  setPlayers(specId) {
    this.#rebuild({ specId });
  }

  setMode(mode) {
    this.#rebuild({ mode });
  }

  setRule(id, value) {
    this.#rebuild({ rules: { [id]: value } });
  }

  setHideNumbers(hideNumbers) {
    this.#change({ hideNumbers });
    if (hideNumbers) this.#board.hideAll();
    else this.#board.revealAll();
  }

  setShowPips(showPips) {
    this.#change({ showPips });
  }

  /** Off: every board change is instant, with no dealer and no flips. */
  setAnimations(animations) {
    this.#change({ animations });
  }

  /** Restores settings from a link or history; the caller loads the board that goes with them. */
  restore(patch) {
    this.#store.dispatch({ type: Actions.SETTINGS_CHANGED, patch, rebuilds: true });
  }
}
