/**
 * Sidebar controls: players, mode, rule switches, number options, seed and sharing.
 * Built once; render() only syncs control state. User input becomes emitted intents.
 */
import { BOARD_SPECS } from '../config/constants.js';
import { ACTION_ART, MODE_ART } from '../config/art.js';
import { MODES, MODE_CHOICES, RULES } from '../config/rules.js';
import { Emitter } from '../utils/Emitter.js';
import { h } from '../utils/dom.js';
import { artImage } from './components/artImage.js';

const segmented = (name, options, label) => h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label },
  options.map(({ value, text, art }) => h('label', { class: 'segmented__option' },
    h('input', { type: 'radio', name, value }),
    h('span', {}, art ? artImage(art, { className: 'segmented__art', size: 34 }) : null, text))));

const toggle = ({ name, label, help }) => h('label', { class: 'switch' },
  h('input', { type: 'checkbox', role: 'switch', name }),
  h('span', { class: 'switch__track', 'aria-hidden': 'true' }),
  h('span', { class: 'switch__text' }, h('strong', { text: label }), help ? h('small', { text: help }) : null));

const button = (action, text, { variant = 'wood', title } = {}) =>
  h('button', { type: 'button', class: `btn btn--${variant}`, 'data-action': action, title },
    ACTION_ART[action] ? artImage(ACTION_ART[action], { className: 'btn__icon' }) : null, text);

export class ControlsView extends Emitter {
  #root;
  #els = {};

  constructor(root) {
    super();
    this.#root = root;
    this.#build();
    root.addEventListener('change', (event) => this.#onChange(event));
    root.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action) this.emit('action', action);
    });
    this.#els.seedForm.addEventListener('submit', (event) => {
      event.preventDefault();
      this.emit('seed', this.#els.seed.value);
    });
  }

  #build() {
    const modeHint = h('p', { class: 'field__hint', id: 'mode-hint', 'aria-live': 'polite' });
    const customChip = h('span', { class: 'chip', text: 'Custom', hidden: true });
    const beginnerNote = h('p', {
      class: 'panel__note',
      hidden: true,
      text: 'Beginner mode uses a fixed board, so the rules are paused. Pick another mode to use them.',
    });
    const seed = h('input', {
      id: 'seed-input',
      class: 'input',
      name: 'seed',
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: 40,
      placeholder: 'Type any word, e.g. windy-harbor-27',
    });
    const seedForm = h('form', { class: 'seed-form' },
      h('label', { class: 'sr-only', for: 'seed-input', text: 'Seed' }),
      seed,
      h('button', { type: 'submit', class: 'btn btn--wood', text: 'Build' }));

    this.#root.replaceChildren(
      h('section', { class: 'panel', 'aria-labelledby': 'setup-title' },
        h('h2', { class: 'panel__title', id: 'setup-title', text: 'Board setup' }),
        h('fieldset', { class: 'field' },
          h('legend', { text: 'Players' }),
          segmented('players', Object.values(BOARD_SPECS).map((spec) => ({ value: spec.id, text: spec.label })), 'Players')),
        h('fieldset', { class: 'field' },
          h('legend', {}, 'Mode ', customChip),
          segmented('mode', MODE_CHOICES.map((id) => ({ value: id, text: MODES[id].label, art: MODE_ART[id] })), 'Mode'),
          modeHint)),
      h('section', { class: 'panel', 'aria-labelledby': 'rules-title' },
        h('h2', { class: 'panel__title', id: 'rules-title', text: 'Fair-play rules' }),
        h('p', { class: 'panel__lead', text: 'Switch any rule on or off. The board rebuilds with the same seed.' }),
        h('div', { class: 'switch-list' }, RULES.map((rule) => toggle({ name: `rule:${rule.id}`, label: rule.label, help: rule.help }))),
        beginnerNote),
      h('section', { class: 'panel', 'aria-labelledby': 'tokens-title' },
        h('h2', { class: 'panel__title', id: 'tokens-title', text: 'Number tokens' }),
        h('div', { class: 'switch-list' },
          toggle({ name: 'hideNumbers', label: 'Hide numbers', help: 'Tokens start face down. Tap one to flip it.' }),
          toggle({ name: 'showPips', label: 'Show probability dots', help: 'More dots means the number is rolled more often.' })),
        h('div', { class: 'btn-row' },
          button('reveal-next', 'Flip one', { title: 'Flip a random hidden token' }),
          button('reveal-all', 'Flip all', { title: 'Flip every token (R)' }),
          button('hide-all', 'Hide all'))),
      h('section', { class: 'panel', 'aria-labelledby': 'share-title' },
        h('h2', { class: 'panel__title', id: 'share-title', text: 'Seed and sharing' }),
        h('p', { class: 'panel__lead', text: 'The same seed and rules always build the same board.' }),
        seedForm,
        h('div', { class: 'btn-row' },
          button('share', 'Copy link'),
          button('export', 'Save PNG'),
          button('print', 'Print')),
        h('div', { class: 'switch-list' },
          toggle({ name: 'showCosts', label: 'Show building costs', help: 'A reference card under the board.' }))),
    );

    this.#els = {
      players: [...this.#root.querySelectorAll('input[name="players"]')],
      modes: [...this.#root.querySelectorAll('input[name="mode"]')],
      rules: Object.fromEntries(RULES.map((rule) => [rule.id, this.#root.querySelector(`input[name="rule:${rule.id}"]`)])),
      hideNumbers: this.#root.querySelector('input[name="hideNumbers"]'),
      showPips: this.#root.querySelector('input[name="showPips"]'),
      showCosts: this.#root.querySelector('input[name="showCosts"]'),
      revealNext: this.#root.querySelector('[data-action="reveal-next"]'),
      revealAll: this.#root.querySelector('[data-action="reveal-all"]'),
      hideAll: this.#root.querySelector('[data-action="hide-all"]'),
      modeHint,
      customChip,
      beginnerNote,
      seed,
      seedForm,
    };
  }

  #onChange(event) {
    const { name, value, checked } = event.target;
    if (name === 'players') this.emit('players', value);
    else if (name === 'mode') this.emit('mode', value);
    else if (name?.startsWith('rule:')) this.emit('rule', { id: name.slice(5), value: checked });
    else if (name === 'hideNumbers' || name === 'showPips' || name === 'showCosts') this.emit(name, checked);
  }

  /**
   * @param {{ settings, seed: string|null, hiddenCount: number, tokenCount: number }} props
   */
  render({ settings, seed, hiddenCount, tokenCount }) {
    const els = this.#els;
    const fixed = Boolean(MODES[settings.mode]?.fixedLayout);
    els.players.forEach((input) => { input.checked = input.value === settings.specId; });
    els.modes.forEach((input) => { input.checked = input.value === settings.mode; });
    els.customChip.hidden = settings.mode !== 'custom';
    els.modeHint.textContent = MODES[settings.mode].description;
    Object.entries(els.rules).forEach(([id, input]) => {
      input.checked = Boolean(settings.rules[id]) && !fixed;
      input.disabled = fixed;
    });
    els.beginnerNote.hidden = !fixed;
    els.hideNumbers.checked = settings.hideNumbers;
    els.showPips.checked = settings.showPips;
    els.showCosts.checked = settings.showCosts;
    els.revealNext.disabled = hiddenCount === 0;
    els.revealAll.disabled = hiddenCount === 0;
    els.hideAll.disabled = hiddenCount === tokenCount;
    if (this.#root.ownerDocument.activeElement !== els.seed) els.seed.value = seed ?? '';
  }
}
