/**
 * The main actions under the board: a new board and the two partial reshuffles.
 */
import { ACTION_ART } from '../config/art.js?v=202612142200';
import { Emitter } from '../utils/Emitter.js?v=202612142200';
import { h } from '../utils/dom.js?v=202612142200';
import { artImage } from './components/artImage.js?v=202612142200';

const ACTIONS = Object.freeze([
  { action: 'generate', text: 'New board', key: 'G', variant: 'primary', title: 'Build a brand new board' },
  { action: 'reshuffle-numbers', text: 'Numbers', key: 'N', title: 'Reshuffle only the number tokens' },
  { action: 'reshuffle-terrain', text: 'Resources', key: 'T', title: 'Reshuffle only the resources; numbers and desert stay' },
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
      },
      artImage(ACTION_ART[action], { className: 'btn__icon', size: variant === 'primary' ? 30 : 26 }),
      variant === 'primary' ? text : h('span', {}, h('span', { class: 'btn__prefix', text: 'Shuffle ' }), text))),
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
