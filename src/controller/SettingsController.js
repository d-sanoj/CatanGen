/**
 * Settings changes and their side effects on the board.
 */
import { Actions } from '../model/appState.js?v=202612142200';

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

  setPlayers(specId) {
    this.#change({ specId });
    this.#board.generate({ seed: this.#store.getState().seed });
  }

  setMode(mode) {
    this.#change({ mode });
    this.#board.generate({ seed: this.#store.getState().seed });
  }

  setRule(id, value) {
    this.#change({ rules: { [id]: value } });
    this.#board.generate({ seed: this.#store.getState().seed });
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

  /** Restores settings from a link or storage without touching the board. */
  restore(patch) {
    this.#change(patch);
  }
}
