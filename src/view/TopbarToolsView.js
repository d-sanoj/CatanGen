/**
 * Top bar tools: the current seed (always visible, and typing one builds that board),
 * the Share pop-up with Copy link, Save PNG and Print, and the About pop-up opener.
 * User input becomes emitted intents: 'seed' with the typed text, 'action' with an action id.
 */
import { ACTION_ART } from '../config/art.js?v=202612142030';
import { Emitter } from '../utils/Emitter.js?v=202612142030';
import { h } from '../utils/dom.js?v=202612142030';
import { artImage } from './components/artImage.js?v=202612142030';
import { PopUpView } from './PopUpView.js?v=202612142030';

const SHARE_ITEMS = [
  { action: 'share', text: 'Copy link', help: 'A link that opens this exact board.' },
  { action: 'export', text: 'Save PNG', help: 'Download the board as a picture.' },
  { action: 'print', text: 'Print', help: 'A clean page with the board and its seed.' },
];

export class TopbarToolsView extends Emitter {
  #seed;
  #share;

  /**
   * @param {HTMLElement} root           the top bar's tool area
   * @param {HTMLDialogElement} dialog   the empty Share <dialog>
   */
  constructor(root, dialog) {
    super();
    this.#seed = h('input', {
      id: 'seed-input',
      class: 'input seed-form__input',
      name: 'seed',
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: 40,
      placeholder: 'any word',
      title: 'The seed of this board. Type another and press Build.',
    });
    const form = h('form', { class: 'seed-form', 'aria-label': 'Seed' },
      h('label', { class: 'seed-form__label', for: 'seed-input', text: 'Seed' }),
      this.#seed,
      h('button', { type: 'submit', class: 'btn btn--wood btn--small', text: 'Build' }));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.emit('seed', this.#seed.value);
    });

    const opener = h('button', {
      id: 'share-open', class: 'btn btn--wood btn--small', type: 'button',
      'aria-haspopup': 'dialog', 'aria-controls': dialog.id, 'aria-expanded': 'false',
    }, artImage(ACTION_ART.share, { className: 'btn__icon', size: 24 }), 'Share');

    const list = h('ul', { class: 'share-list' }, SHARE_ITEMS.map(({ action, text, help }) =>
      h('li', {},
        h('button', { type: 'button', class: 'share-list__item', 'data-action': action },
          artImage(ACTION_ART[action], { className: 'share-list__icon', size: 40 }),
          h('span', {}, h('strong', { text }), h('small', { text: help }))))));
    this.#share = new PopUpView(dialog, opener, { id: 'share-title', title: 'Share this board', body: list });
    list.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (!action) return;
      this.#share.close();
      this.emit('action', action);
    });

    const about = root.querySelector('#about-open');
    root.insertBefore(form, about);
    root.insertBefore(opener, about);
  }

  /** @param {{ seed: string|null }} props */
  render({ seed }) {
    if (this.#seed.ownerDocument.activeElement !== this.#seed) this.#seed.value = seed ?? '';
  }
}
