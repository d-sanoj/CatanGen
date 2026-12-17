/**
 * Seeds, share links, PNG export and printing.
 */
import { BOARD_SPECS } from '../config/constants.js?v=202612142200';
import { Actions } from '../model/appState.js?v=202612142200';
import { isFixedLayout } from '../model/Settings.js?v=202612142200';
import { copyText, downloadBlob, svgToPngBlob } from '../services/export.service.js?v=202612142200';
import { normalizeSeed } from '../services/rng.service.js?v=202612142200';

export class ShareController {
  #store;
  #board;
  #boardView;
  #notify;
  #window;

  constructor(store, { boardController, boardView, notify, win = window }) {
    this.#store = store;
    this.#board = boardController;
    this.#boardView = boardView;
    this.#notify = notify;
    this.#window = win;
  }

  useSeed(text) {
    const seed = normalizeSeed(text);
    if (!seed) {
      this.#notify('Type a word or two to use as a seed.', { tone: 'warn' });
      return;
    }
    if (isFixedLayout(this.#store.getState().settings)) {
      this.#store.dispatch({ type: Actions.SETTINGS_CHANGED, patch: { mode: 'fair' }, rebuilds: true });
    }
    this.#board.generate({ seed });
  }

  async copyLink() {
    const url = this.#window.location.href;
    try {
      const { navigator: nav } = this.#window;
      if (nav?.share && this.#window.matchMedia?.('(pointer: coarse)').matches) {
        await nav.share({ title: 'CatanGen board', url });
        return;
      }
      await copyText(url);
      this.#notify('Link copied. Anyone who opens it sees this exact board.');
    } catch (error) {
      if (error?.name !== 'AbortError') this.#notify('Couldn\'t copy the link. Copy it from the address bar instead.', { tone: 'warn' });
    }
  }

  async exportPng() {
    const svg = this.#boardView.snapshot();
    if (!svg) return;
    const { seed, settings } = this.#store.getState();
    try {
      const blob = await svgToPngBlob(svg, { scale: 1.5 });
      const name = seed ?? `${BOARD_SPECS[settings.specId].shortLabel}-board`;
      downloadBlob(blob, `catangen-${name}.png`);
      this.#notify('Board saved as a PNG.');
    } catch {
      this.#notify('This browser couldn\'t save the image. Try Print instead.', { tone: 'warn' });
    }
  }

  print() {
    this.#window.print();
  }
}
