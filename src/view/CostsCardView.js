/**
 * Building costs: a small pop-up opened from the top bar.
 * Each building is one tidy card: its picture, name, points and what it costs.
 */
import { BUILDING_COSTS, TERRAIN_INFO } from '../config/constants.js';
import { BUILDING_ART, RESOURCE_ART } from '../config/art.js';
import { h } from '../utils/dom.js';
import { artImage } from './components/artImage.js';

/** ['fields', 'fields', 'mountains'] -> [['fields', 2], ['mountains', 1]] */
const countCost = (cost) => [...cost.reduce((map, terrain) => map.set(terrain, (map.get(terrain) ?? 0) + 1), new Map())];

const priceLabel = (counts) => counts.map(([terrain, n]) => `${n} ${TERRAIN_INFO[terrain].resource}`).join(', ');

const card = (item) => {
  const counts = countCost(item.cost);
  return h('li', { class: 'cost' },
    artImage(BUILDING_ART[item.id], { className: 'cost__art', size: 56, lazy: true }),
    h('div', { class: 'cost__body' },
      h('p', { class: 'cost__name' }, item.label,
        item.points ? h('span', { class: 'cost__points', text: `${item.points} VP` }) : null),
      h('p', { class: 'cost__price', role: 'img', 'aria-label': priceLabel(counts) },
        counts.map(([terrain, n]) => h('span', { class: 'cost__item' },
          artImage(RESOURCE_ART[terrain], { className: 'icon', lazy: true }),
          n > 1 ? h('span', { class: 'cost__count', text: `×${n}` }) : null)))));
};

export class CostsCardView {
  #dialog;
  #opener;

  /**
   * @param {HTMLDialogElement} dialog  the empty <dialog> to fill
   * @param {HTMLElement} [opener]      the button that opens it
   */
  constructor(dialog, opener) {
    this.#dialog = dialog;
    this.#opener = opener;
    const close = h('button', { type: 'button', class: 'costs__close', 'aria-label': 'Close building costs', text: '×' });
    dialog.replaceChildren(
      h('div', { class: 'costs__head' },
        h('h2', { class: 'costs__title', id: 'costs-title', text: 'Building costs' }),
        close),
      h('ul', { class: 'costs__list' }, BUILDING_COSTS.map(card)));
    close.addEventListener('click', () => this.close());
    // A click on the dim backdrop lands on the dialog itself, outside its content box.
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) this.close();
    });
    dialog.addEventListener('close', () => this.#sync());
    opener?.addEventListener('click', () => (this.isOpen ? this.close() : this.open()));
    this.#sync();
  }

  get isOpen() {
    return this.#dialog.hasAttribute('open');
  }

  open() {
    try {
      if (typeof this.#dialog.showModal !== 'function') throw new Error('no showModal');
      this.#dialog.showModal();
    } catch {
      this.#dialog.setAttribute('open', '');
    }
    this.#sync();
  }

  close() {
    if (typeof this.#dialog.close === 'function') this.#dialog.close();
    else this.#dialog.removeAttribute('open');
    this.#sync();
    this.#opener?.focus();
  }

  #sync() {
    this.#opener?.setAttribute('aria-expanded', String(this.isOpen));
  }
}
