/**
 * Renders the board as one SVG and turns token taps into "reveal" intents.
 * Rebuilds only when the board changes; hide/reveal just toggles classes so flips animate.
 */
import { DESERT, TERRAIN_INFO } from '../config/constants.js';
import { Emitter } from '../utils/Emitter.js';
import { fromMarkup, s } from '../utils/dom.js';
import { createHarbor } from './components/harbor.js';
import { HEX_RADIUS, hexPoints, toBoard } from './components/geometry.js';
import { tileDefsMarkup } from './components/tileArt.js';
import { createToken } from './components/token.js';

const STAGGER_MS = 65;
const FLIP_MS = 340;
/** Embedded so exported images keep the same lettering. */
const TEXT_STYLE = 'text { font-family: "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif; }';

export class BoardView extends Emitter {
  #root;
  #svg = null;
  #board = null;
  #tokens = new Map();
  #hidden = new Set();
  #staggerTimer = 0;

  constructor(root) {
    super();
    this.#root = root;
    root.addEventListener('click', (event) => this.#activate(event));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') this.#activate(event);
    });
  }

  /**
   * @param {{ board, hidden: Set<number>, hideMode: boolean, showPips: boolean }} props
   */
  render({ board, hidden, hideMode, showPips }) {
    if (!board) return;
    const rebuilt = board !== this.#board;
    if (rebuilt) this.#build(board, hidden);
    this.#svg.classList.toggle('is-hide-mode', hideMode);
    this.#svg.classList.toggle('hide-pips', !showPips);
    this.#syncTokens(board, hidden, hideMode, rebuilt);
  }

  /** A standalone copy of the board as currently shown, for PNG export. */
  snapshot() {
    if (!this.#svg) return null;
    const clone = this.#svg.cloneNode(true);
    const hidePips = this.#svg.classList.contains('hide-pips');
    clone.querySelectorAll('[style], [tabindex], [role], [aria-label]').forEach((node) => {
      ['style', 'tabindex', 'role', 'aria-label'].forEach((attr) => node.removeAttribute(attr));
    });
    clone.querySelectorAll('.token').forEach((token) => {
      const hidden = token.classList.contains('is-hidden');
      token.querySelector(hidden ? '.token__front' : '.token__back')?.remove();
      token.querySelector('.token__focus')?.remove();
      if (hidePips) token.querySelector('.token__pips')?.remove();
    });
    clone.removeAttribute('class');
    return clone;
  }

  #build(board, hidden) {
    const { grid } = board;
    const { minX, minY, maxX, maxY } = grid.bounds;
    const pad = 0.15;
    const [x, y, width, height] = [minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2].map(toBoard);
    const viewBox = `${x} ${y} ${width} ${height}`;

    const svg = s('svg', {
      class: 'board-svg no-anim',
      viewBox,
      role: 'group',
      'aria-label': `${board.spec.label} board`,
      xmlns: 'http://www.w3.org/2000/svg',
    });
    // The wrapper <svg> makes the parser create SVG elements; its children move into <defs>.
    const parsed = fromMarkup(`<svg xmlns="http://www.w3.org/2000/svg">${tileDefsMarkup()}</svg>`).firstElementChild;
    svg.append(s('defs', {}, [...parsed.childNodes]), s('style', { text: TEXT_STYLE }));

    svg.append(s('rect', { x, y, width, height, fill: '#1f659a' }));
    svg.append(this.#seaLayer(grid));
    svg.append(s('g', { class: 'harbors' },
      grid.harborSlots.map((slot, i) => createHarbor({ slot, type: board.harbors[i], vertices: grid.vertices }))));
    svg.append(this.#landLayer(board));

    this.#tokens.clear();
    const tokens = s('g', { class: 'tokens' });
    board.tokenIndices().forEach((index) => {
      const cell = grid.cells[index];
      const token = createToken({ index, number: board.numbers[index], x: toBoard(cell.x), y: toBoard(cell.y) });
      token.classList.toggle('is-hidden', hidden.has(index));
      this.#tokens.set(index, token);
      tokens.append(token);
    });
    svg.append(tokens);
    svg.append(s('g', { class: 'robbers' }, board.desertIndices().map((i) => s('use', {
      href: '#cg-robber',
      transform: `translate(${toBoard(grid.cells[i].x)} ${toBoard(grid.cells[i].y) - 4})`,
    }))));

    this.#root.replaceChildren(svg);
    this.#svg = svg;
    this.#board = board;
    this.#hidden = new Set(hidden);
    requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove('no-anim')));
  }

  #seaLayer(grid) {
    const ring = hexPoints(HEX_RADIUS * 1.02);
    return s('g', { class: 'sea' },
      grid.seaCells.map((cell) => s('polygon', {
        points: ring,
        transform: `translate(${toBoard(cell.x)} ${toBoard(cell.y)})`,
        fill: 'url(#cg-waves)',
        stroke: '#2b76ab',
        'stroke-width': 2,
      })),
      // Sandy coastline under the land tiles.
      grid.cells.map((cell) => s('polygon', {
        points: hexPoints(HEX_RADIUS + 9),
        transform: `translate(${toBoard(cell.x)} ${toBoard(cell.y)})`,
        fill: '#e9d6a2',
        stroke: '#d9bf82',
        'stroke-width': 3,
      })));
  }

  #landLayer(board) {
    const { grid } = board;
    const inner = hexPoints(HEX_RADIUS * 0.955);
    const bevel = hexPoints(HEX_RADIUS * 0.86);
    return s('g', { class: 'tiles' }, grid.cells.map((cell) => {
      const terrain = board.terrains[cell.index];
      const info = TERRAIN_INFO[terrain];
      return s('g', {
        class: `tile tile--${terrain}`,
        transform: `translate(${toBoard(cell.x)} ${toBoard(cell.y)})`,
      },
      s('title', { text: terrain === DESERT ? 'Desert (robber starts here)' : `${info.label}: produces ${info.resource}` }),
      s('g', { transform: 'scale(.955)' }, s('use', { href: `#cg-art-${terrain}` })),
      s('polygon', { points: inner, fill: 'none', stroke: '#5b4426', 'stroke-width': 3, opacity: 0.55 }),
      s('polygon', { points: bevel, fill: 'none', stroke: '#fff', 'stroke-width': 2, opacity: 0.16 }));
    }));
  }

  #syncTokens(board, hidden, hideMode, rebuilt) {
    const revealedNow = [...this.#hidden].filter((i) => !hidden.has(i));
    const stagger = !rebuilt && revealedNow.length > 1;
    const order = stagger ? new Map(board.grid.centerOrder.filter((i) => revealedNow.includes(i)).map((i, k) => [i, k])) : null;

    this.#tokens.forEach((token, index) => {
      const isHidden = hidden.has(index);
      const number = board.numbers[index];
      const terrain = TERRAIN_INFO[board.terrains[index]].label;
      token.style.setProperty('--stagger', order?.has(index) ? `${order.get(index) * STAGGER_MS}ms` : '0ms');
      token.classList.toggle('is-hidden', isHidden);
      const interactive = hideMode && isHidden;
      token.classList.toggle('is-interactive', interactive);
      if (interactive) {
        token.setAttribute('role', 'button');
        token.setAttribute('tabindex', '0');
        token.setAttribute('aria-label', `Hidden number on ${terrain}. Press to flip.`);
      } else {
        token.removeAttribute('tabindex');
        token.setAttribute('role', 'img');
        token.setAttribute('aria-label', isHidden ? `Hidden number on ${terrain}` : `${number} on ${terrain}`);
      }
    });

    if (stagger) {
      clearTimeout(this.#staggerTimer);
      this.#staggerTimer = setTimeout(() => {
        this.#tokens.forEach((token) => token.style.setProperty('--stagger', '0ms'));
      }, revealedNow.length * STAGGER_MS + FLIP_MS);
    }
    this.#hidden = new Set(hidden);
  }

  #activate(event) {
    const token = event.target.closest?.('.token.is-interactive');
    if (!token) return;
    event.preventDefault();
    const index = Number(token.dataset.index);
    // Keep keyboard focus moving forward after the flipped token stops being a button.
    if (event.type === 'keydown') {
      const next = [...this.#root.querySelectorAll('.token.is-interactive')].find((t) => t !== token);
      queueMicrotask(() => next?.focus());
    }
    this.emit('reveal', index);
  }
}
