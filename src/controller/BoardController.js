/**
 * Board actions: build, reshuffle parts, and flip number tokens.
 */
import { MODES, RULE_BY_ID } from '../config/rules.js?v=202612142030';
import { Actions } from '../model/appState.js?v=202612142030';
import { isFixedLayout } from '../model/Settings.js?v=202612142030';
import { KEEP, generateBoard } from '../services/generator.service.js?v=202612142030';
import { starterBoard } from '../services/layout.service.js?v=202612142030';
import { randomSeed } from '../services/rng.service.js?v=202612142030';
import { listJoin } from '../utils/format.js?v=202612142030';

export class BoardController {
  #store;
  #notify;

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
    this.#commit(generateBoard({ specId: settings.specId, rules: settings.rules, seed: useSeed }), useSeed);
  }

  /** @param {'numbers'|'terrain'} part */
  reshuffle(part) {
    const { board, settings } = this.#store.getState();
    if (!board || isFixedLayout(settings) || !KEEP[part]) return;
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

  revealAll() {
    this.#store.dispatch({ type: Actions.TOKENS_REVEALED_ALL });
  }

  hideAll() {
    this.#store.dispatch({ type: Actions.TOKENS_HIDDEN_ALL });
  }

  /** Puts an existing board on the table (from a link or a previous visit). */
  load({ board, seed = null, hidden = [] }) {
    this.#store.dispatch({ type: Actions.BOARD_SET, board, seed, relaxed: [], hidden });
  }

  #commit({ board, relaxed }, seed) {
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
