/**
 * Building costs: a small pop-up opened from the top bar.
 * Each building is one tidy card: its picture, name, points and what it costs.
 */
import { BUILDING_COSTS, TERRAIN_INFO } from '../config/constants.js';
import { BUILDING_ART, RESOURCE_ART } from '../config/art.js';
import { h } from '../utils/dom.js';
import { artImage } from './components/artImage.js';
import { PopUpView } from './PopUpView.js';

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

export class CostsCardView extends PopUpView {
  /**
   * @param {HTMLDialogElement} dialog  the empty <dialog> to fill
   * @param {HTMLElement} [opener]      the button that opens it
   */
  constructor(dialog, opener) {
    super(dialog, opener, {
      id: 'costs-title',
      title: 'Building costs',
      body: h('ul', { class: 'costs__list' }, BUILDING_COSTS.map(card)),
    });
  }
}
