/**
 * The main actions under the board: a new board and the three partial reshuffles.
 */
import { Emitter } from '../utils/Emitter.js';
import { h } from '../utils/dom.js';

const ACTIONS = Object.freeze([
  { action: 'generate', text: 'New board', key: 'G', variant: 'primary', title: 'Build a brand new board (G)' },
  { action: 'reshuffle-numbers', text: 'Numbers', key: 'N', title: 'Reshuffle only the number tokens (N)' },
  { action: 'reshuffle-terrain', text: 'Terrain', key: 'T', title: 'Reshuffle only the terrain; numbers and desert stay (T)' },
  { action: 'shuffle-harbors', text: 'Harbors', key: 'H', title: 'Shuffle only the harbors (H)' },
]);

export class ActionBarView extends Emitter {
  #buttons;

  constructor(root) {
    super();
    root.replaceChildren(
      ...ACTIONS.map(({ action, text, key, variant = 'wood', title }) => h('button', {
        type: 'button',
        class: `btn btn--${variant}${variant === 'primary' ? ' btn--large' : ''}`,
        'data-action': action,
        title,
        'aria-keyshortcuts': key,
      }, variant === 'primary' ? text : h('span', {}, h('span', { class: 'btn__prefix', text: 'Shuffle ' }), text))),
    );
    this.#buttons = [...root.querySelectorAll('button')];
    root.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action) this.emit('action', action);
    });
  }

  render({ fixedLayout }) {
    this.#buttons.forEach((btn) => {
      if (btn.dataset.action !== 'generate') btn.disabled = fixedLayout;
    });
  }
}
