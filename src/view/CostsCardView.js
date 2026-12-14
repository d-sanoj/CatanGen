/**
 * Building costs reference card.
 */
import { BUILDING_COSTS, TERRAIN_INFO } from '../config/constants.js';
import { h, fromMarkup } from '../utils/dom.js';
import { resourceIconMarkup } from './components/resourceIcons.js';

export class CostsCardView {
  #root;

  constructor(root) {
    this.#root = root;
    root.replaceChildren(h('section', { class: 'costs-card', 'aria-labelledby': 'costs-title' },
      h('h2', { class: 'costs-card__title', id: 'costs-title', text: 'Building costs' }),
      h('ul', { class: 'costs-card__list' }, BUILDING_COSTS.map((item) => h('li', { class: 'cost' },
        h('span', { class: 'cost__name' }, item.label,
          item.points ? h('small', { class: 'cost__points', text: `${item.points} VP` }) : null),
        h('span', {
          class: 'cost__price',
          role: 'img',
          'aria-label': item.cost.map((t) => TERRAIN_INFO[t].resource).join(', '),
        }, item.cost.map((terrain) => fromMarkup(resourceIconMarkup(terrain)))))))));
  }

  render({ visible }) {
    this.#root.hidden = !visible;
  }
}
