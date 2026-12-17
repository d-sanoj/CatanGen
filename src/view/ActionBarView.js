/**
 * The main actions under the board: a new board, hiding the numbers and the two partial reshuffles.
 */
import { ACTION_ART } from '../config/art.js?v=202612170556';
import { Emitter } from '../utils/Emitter.js?v=202612170556';
import { h } from '../utils/dom.js?v=202612170556';
import { artImage } from './components/artImage.js?v=202612170556';

const ACTIONS = Object.freeze([
  { action: 'generate', text: 'New board', key: 'G', variant: 'primary', title: 'Build a brand new board' },
  { action: 'toggle-hide', text: 'Hide numbers', title: 'Turn every number face down, to flip at the table' },
  { action: 'reshuffle-numbers', prefix: 'Shuffle ', text: 'Numbers', key: 'N', title: 'Reshuffle only the number tokens' },
  { action: 'reshuffle-terrain', prefix: 'Shuffle ', text: 'Resources', key: 'T', title: 'Reshuffle only the resources; numbers and desert stay' },
]);

export class ActionBarView extends Emitter {
  #buttons;

  constructor(root) {
    super();
    root.replaceChildren(
      ...ACTIONS.map(({ action, text, key, prefix, variant = 'wood', title }) => h('button', {
        type: 'button',
        class: `btn btn--${variant}${variant === 'primary' ? ' btn--large' : ''}`,
        'data-action': action,
        title,
        'aria-keyshortcuts': key,
      },
      artImage(ACTION_ART[action], { className: 'btn__icon', size: variant === 'primary' ? 30 : 26 }),
      prefix ? h('span', {}, h('span', { class: 'btn__prefix', text: prefix }), text) : text)),
    );
    this.#buttons = [...root.querySelectorAll('button')];
    root.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action) this.emit('action', action);
    });
  }

  render({ fixedLayout, hideNumbers }) {
    this.#buttons.forEach((btn) => {
      const { action } = btn.dataset;
      if (action === 'toggle-hide') btn.setAttribute('aria-pressed', String(hideNumbers));
      else if (action !== 'generate') btn.disabled = fixedLayout;
    });
  }
}
