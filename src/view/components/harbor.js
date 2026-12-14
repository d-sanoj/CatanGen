/**
 * A harbor: two jetties from the coast corners to a round marker in the sea.
 */
import { GENERIC_HARBOR, TERRAIN_INFO } from '../../config/constants.js?v=202612142130';
import { s } from '../../utils/dom.js?v=202612142130';
import { toBoard } from './geometry.js?v=202612142130';

const MARKER_DISTANCE = 0.66;
const MARKER_RADIUS = 27;

export function createHarbor({ slot, type, vertices }) {
  const mx = toBoard(slot.mx + slot.nx * MARKER_DISTANCE);
  const my = toBoard(slot.my + slot.ny * MARKER_DISTANCE);
  const ends = [vertices[slot.v1], vertices[slot.v2]].map((v) => ({ x: toBoard(v.x), y: toBoard(v.y) }));
  const generic = type === GENERIC_HARBOR;
  const info = TERRAIN_INFO[type];
  const label = generic ? 'Harbor: trade any 3 alike for 1' : `Harbor: trade 2 ${info.resource} for 1`;

  const jetties = ends.map(({ x, y }) => {
    const ix = x + (mx - x) * 0.82;
    const iy = y + (my - y) * 0.82;
    return s('g', {},
      s('line', { x1: x, y1: y, x2: ix, y2: iy, stroke: '#4a2c14', 'stroke-width': 11, 'stroke-linecap': 'round' }),
      s('line', { x1: x, y1: y, x2: ix, y2: iy, stroke: '#b07a42', 'stroke-width': 6, 'stroke-linecap': 'round' }));
  });

  const marker = generic
    ? [
      s('circle', { r: MARKER_RADIUS, fill: '#f6e7c1', stroke: '#4a2c14', 'stroke-width': 3 }),
      s('text', {
        y: 1, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-size': 17, 'font-weight': 700, fill: '#3b2a1a', text: '3:1',
      }),
    ]
    : [
      s('circle', { r: MARKER_RADIUS, fill: '#f6e7c1', stroke: '#4a2c14', 'stroke-width': 3 }),
      s('circle', { r: MARKER_RADIUS - 4.5, fill: 'none', stroke: info.color, 'stroke-width': 5 }),
      s('use', { href: `#cg-icon-${type}`, transform: 'translate(-10.5 -21) scale(.875)' }),
      s('text', {
        y: 11, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-size': 13, 'font-weight': 700, fill: '#3b2a1a', text: '2:1',
      }),
    ];

  return s('g', { class: 'harbor' },
    s('title', { text: label }),
    jetties,
    s('g', { transform: `translate(${mx} ${my})` },
      s('circle', { cy: 3, r: MARKER_RADIUS + 1, fill: '#0d2c44', opacity: 0.35 }),
      marker));
}
