/**
 * A number token with two faces: the number (front) and a wooden back used while numbers are hidden.
 * The flip itself is CSS (see styles/board.css); this only builds the SVG.
 */
import { isRedNumber, pipsOf } from '../../config/constants.js?v=202612170556';
import { s } from '../../utils/dom.js?v=202612170556';
import { hexPoints } from './geometry.js?v=202612170556';

const RADIUS = 31;
const PIP_GAP = 7;

/** Bigger digits for likelier numbers, like printed tokens. */
const fontSize = (number) => 21 + pipsOf(number) * 2.3;

export function createToken({ index, number, x, y }) {
  const red = isRedNumber(number);
  const ink = red ? '#b3261e' : '#3b2a1a';
  const pips = pipsOf(number);
  const pipStart = -((pips - 1) * PIP_GAP) / 2;

  const front = s('g', { class: 'token__face token__front' },
    s('circle', { r: RADIUS, fill: 'url(#cg-token-face)', stroke: '#8f6a3c', 'stroke-width': 2.5 }),
    s('circle', { r: RADIUS - 5, fill: 'none', stroke: '#c9a874', 'stroke-width': 1, opacity: 0.7 }),
    s('text', {
      class: 'token__number',
      y: -3,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'font-size': fontSize(number).toFixed(1),
      'font-weight': 700,
      fill: ink,
      text: String(number),
    }),
    s('g', { class: 'token__pips', fill: ink },
      Array.from({ length: pips }, (_, i) => s('circle', { cx: pipStart + i * PIP_GAP, cy: 18, r: 2.4 }))));

  const back = s('g', { class: 'token__face token__back' },
    s('circle', { r: RADIUS, fill: 'url(#cg-token-back)', stroke: '#4a2c14', 'stroke-width': 2.5 }),
    s('circle', { r: RADIUS - 6, fill: 'none', stroke: '#e3b874', 'stroke-width': 1.5, 'stroke-dasharray': '3 4', opacity: 0.8 }),
    s('text', {
      class: 'token__mark',
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'font-size': 30,
      'font-weight': 700,
      fill: '#f6e4bb',
      text: '?',
    }));

  return s('g', {
    class: 'token',
    transform: `translate(${x} ${y})`,
    'data-index': index,
  },
  // The whole hex takes the tap: on a phone the token alone is far too small (see board.css).
  s('polygon', { class: 'token__hit', points: hexPoints(), fill: 'none' }),
  s('circle', { cy: 3, r: RADIUS + 1, fill: '#1c1208', opacity: 0.35 }),
  s('circle', { class: 'token__focus', r: RADIUS + 6, fill: 'none', stroke: '#ffd166', 'stroke-width': 4 }),
  front,
  back);
}
