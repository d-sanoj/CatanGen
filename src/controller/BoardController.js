/**
 * Board actions: build, reshuffle parts, and flip number tokens.
 */
import { MODES, RULE_BY_ID } from '../config/rules.js?v=202612170556';
import { Actions } from '../model/appState.js?v=202612170556';
import { isFixedLayout } from '../model/Settings.js?v=202612170556';
import { KEEP, SHUFFLE_CODE, boardFromSeed, generateBoard } from '../services/generator.service.js?v=202612170556';
import { starterBoard } from '../services/layout.service.js?v=202612170556';
import { nextShuffleSeed, randomSeed } from '../services/rng.service.js?v=202612170556';
import { listJoin } from '../utils/format.js?v=202612170556';

const UNDO_MS = 7000;

const sameParts = (a, b, parts) => parts.every((part) => a[part].every((value, i) => value === b[part][i]));

export class BoardController {
  #store;
  #notify;
  /** Seeds shown this visit, so shuffling again after going Back gives a board not seen yet. */
  #seen = new Set();

  constructor(store, { notify }) {
    this.#store = store;
    this.#notify = notify;
  }

  /** Builds a whole new board. Keeps the given seed so rule changes stay comparable. */
  generate({ seed } = {}) {
    const { settings } = this.#store.getState();
    if (isFixedLayout(settings)) {
      this.#commit(starterBoard(settings.specId), null);
      return;
    }
    const useSeed = seed || randomSeed();
    this.#commit(boardFromSeed({ specId: settings.specId, rules: settings.rules, seed: useSeed }), useSeed);
  }

  /**
   * Reshuffles one part. The new board's seed adds the shuffle to the old one
   * (windy-harbor-27 becomes windy-harbor-27-n1), so it still builds the board shown.
   * @param {'numbers'|'terrain'} part
   */
  reshuffle(part) {
    const { board, settings, seed } = this.#store.getState();
    if (!board || isFixedLayout(settings) || !KEEP[part]) return;
    if (seed) {
      let next = nextShuffleSeed(seed, SHUFFLE_CODE[part]);
      while (this.#seen.has(next)) next = nextShuffleSeed(next, SHUFFLE_CODE[part]);
      const derived = boardFromSeed({ specId: board.specId, rules: settings.rules, seed: next });
      if (sameParts(derived.board, board, KEEP[part])) {
        this.#commit(derived, next);
        return;
      }
    }
    // A board its seed can't rebuild (an old or edited link) has no seed to add to.
    const result = generateBoard({
      specId: board.specId,
      rules: settings.rules,
      seed: randomSeed(),
      base: board,
      keep: KEEP[part],
    });
    this.#commit(result, null);
  }

  revealToken(index) {
    this.#store.dispatch({ type: Actions.TOKEN_REVEALED, index });
  }

  revealNext() {
    const { hidden } = this.#store.getState();
    if (hidden.length) this.revealToken(hidden[Math.floor(Math.random() * hidden.length)]);
  }

  /** Flips everything, with a way back: one stray tap shouldn't end a game in progress. */
  revealAll() {
    const { board, hidden } = this.#store.getState();
    if (!hidden.length) return;
    this.#store.dispatch({ type: Actions.TOKENS_REVEALED_ALL });
    this.#notify('All numbers are face up.', {
      duration: UNDO_MS,
      action: { label: 'Undo', run: () => this.#hideAgain(board, hidden) },
    });
  }

  #hideAgain(board, hidden) {
    if (this.#store.getState().board !== board) return;
    this.#store.dispatch({ type: Actions.SETTINGS_CHANGED, patch: { hideNumbers: true } });
    this.#store.dispatch({ type: Actions.TOKENS_HIDDEN_AGAIN, hidden });
  }

  hideAll() {
    this.#store.dispatch({ type: Actions.TOKENS_HIDDEN_ALL });
  }

  /** Puts an existing board on the table (from a link, the browser's history or a previous visit). */
  load({ board, seed = null, hidden = [] }) {
    if (seed) this.#seen.add(seed);
    this.#store.dispatch({ type: Actions.BOARD_SET, board, seed, relaxed: [], hidden, restored: true });
  }

  #commit({ board, relaxed }, seed) {
    if (seed) this.#seen.add(seed);
    const { settings } = this.#store.getState();
    this.#store.dispatch({
      type: Actions.BOARD_SET,
      board,
      seed,
      relaxed,
      hidden: settings.hideNumbers ? board.tokenIndices() : [],
    });
    if (relaxed.length && !MODES[settings.mode].fixedLayout) {
      const names = listJoin(relaxed.map((id) => `"${RULE_BY_ID[id].label}"`));
      this.#notify(`Relaxed ${names} to finish this board.`, { tone: 'warn' });
    }
  }
}
