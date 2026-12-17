/**
 * Renders the board as one SVG and turns token taps into "reveal" intents.
 * Rebuilds only when the board changes; hide/reveal just toggles classes so flips animate.
 */
import { DESERT, TERRAIN_INFO } from '../config/constants.js?v=202612170556';
import { BOARD_FRAMES, tileArtSrc } from '../config/frames.js?v=202612170556';
import { Emitter } from '../utils/Emitter.js?v=202612170556';
import { fromMarkup, s } from '../utils/dom.js?v=202612170556';
import { createHarbor } from './components/harbor.js?v=202612170556';
import { HEX_RADIUS, hexPoints, toBoard } from './components/geometry.js?v=202612170556';
import { hexCorner } from '../model/HexGrid.js?v=202612170556';
import { tileDefsMarkup } from './components/tileArt.js?v=202612170556';
import { createToken } from './components/token.js?v=202612170556';
import { playDeal, playReveal } from './components/dealAnimation.js?v=202612170556';
import { reportProblem } from '../utils/problems.js?v=202612170556';

const STAGGER_MS = 65;
const FLIP_MS = 340;
/** Embedded so exported images keep the same lettering. */
/** Each tile's art fills its whole hex, a hair over so neighbours meet with no seam. */
const ART_RADIUS = HEX_RADIUS + 0.6;
const SQRT3 = Math.sqrt(3);

/** An <image> that loads WebP and falls back to PNG. */
const artImage = (src, attrs) => s('image', {
  href: `${src}.webp`,
  preserveAspectRatio: 'none',
  ...attrs,
  onerror: (event) => {
    const image = event.currentTarget;
    if (image.dataset.fallback) return;
    image.dataset.fallback = 'png';
    image.setAttribute('href', `${src}.png`);
  },
});

/** Where a painted frame sits in board units, so its island hole lines up with the hex grid. */
function frameBox(frame) {
  const k = HEX_RADIUS / frame.hexRadius;
  return {
    x: +(-frame.centerX * k).toFixed(2),
    y: +(-frame.centerY * k).toFixed(2),
    width: +(frame.width * k).toFixed(2),
    height: +(frame.height * k).toFixed(2),
  };
}

/** Empty sea-blue space around the board, as a share of its longer side, the same on every side. */
export const BOARD_MARGIN = 0.04;

/** How far the drawn sea ring reaches past each sea cell's centre (see #seaLayer). */
const SEA_REACH = HEX_RADIUS * 1.02 + 1;

/**
 * The board's view box: everything that is drawn (the painted frame with its harbors,
 * or the drawn sea ring) plus an even margin, so nothing touches the panel's edges.
 * @returns {[number, number, number, number]} x, y, width, height
 */
export function boardBox(board) {
  const frame = BOARD_FRAMES[board.specId] ?? null;
  let minX; let minY; let maxX; let maxY;
  if (frame) {
    const f = frameBox(frame);
    [minX, minY, maxX, maxY] = [f.x, f.y, f.x + f.width, f.y + f.height];
  } else {
    const corners = board.grid.seaCells.flatMap((cell) => Array.from({ length: 6 },
      (_, i) => hexCorner(toBoard(cell.x), toBoard(cell.y), i, SEA_REACH)));
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    [minX, minY, maxX, maxY] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  const pad = BOARD_MARGIN * Math.max(maxX - minX, maxY - minY);
  return [minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2].map((v) => +v.toFixed(2));
}

/** Built with the DOM, not markup: the HTML parser lowercases newer SVG tags like feDropShadow. */
const frameShadow = () => s('filter', { id: 'cg-frame-shadow', x: '-4%', y: '-4%', width: '108%', height: '112%' },
  s('feDropShadow', { dx: 0, dy: 6, stdDeviation: 7, 'flood-color': '#0b2236', 'flood-opacity': 0.45 }));

const prefersReducedMotion = (node) =>
  Boolean(node.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

const TEXT_STYLE = 'text { font-family: "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif; }';

export class BoardView extends Emitter {
  #root;
  #svg = null;
  #board = null;
  #tokens = new Map();
  #hidden = new Set();
  #staggerTimer = 0;
  #dealNext = null;
  #deal = null;
  #animate = true;

  constructor(root) {
    super();
    this.#root = root;
    root.addEventListener('click', (event) => this.#activate(event));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') this.#activate(event);
    });
  }

  /**
   * @param {{ board, hidden: Set<number>, hideMode: boolean, showPips: boolean, animate?: boolean }} props
   */
  render({ board, hidden, hideMode, showPips, animate = true }) {
    if (!board) return;
    const rebuilt = board !== this.#board;
    // Turning animations off ends any show at once; while off, nothing moves.
    if (!animate && this.#deal) this.#stopDeal();
    this.#animate = animate;
    // Revealing or hiding numbers mid-show skips the show to the finished board first.
    if (!rebuilt && this.#deal && !sameSet(hidden, this.#hidden)) this.#stopDeal();
    if (rebuilt) this.#build(board, hidden);
    this.#svg.classList.toggle('is-hide-mode', hideMode);
    this.#svg.classList.toggle('hide-pips', !showPips);
    this.#syncTokens(board, hidden, hideMode, rebuilt);
    // Flips are instant while animations are off; a fresh board turns them on itself.
    if (!animate) this.#svg.classList.add('no-anim');
    else if (!rebuilt) this.#svg.classList.remove('no-anim');
  }

  /**
   * Runs `change` and, if it builds a new board, plays the deal animation for it.
   * @param {'board'|'numbers'|'terrain'} kind
   */
  /** Ends any show at once, with every piece and flip where it finishes. */
  #stopDeal() {
    this.#deal?.cancel();
    this.#deal = null;
    if (!this.#svg) return;
    clearTimeout(this.#staggerTimer);
    this.#tokens.forEach((token) => token.style.setProperty('--stagger', '0ms'));
    this.#svg.classList.add('no-anim');
    this.#svg.getBoundingClientRect();
    this.#svg.ownerDocument.defaultView?.getComputedStyle(this.#svg).opacity;
    this.#svg.classList.remove('no-anim');
  }

  dealing(kind, change) {
    this.#dealNext = kind;
    try {
      change();
    } finally {
      this.#dealNext = null;
    }
  }

  /** A standalone copy of the board as currently shown, for PNG export. */
  snapshot() {
    if (!this.#svg) return null;
    const clone = this.#svg.cloneNode(true);
    clone.querySelectorAll('.deal-ghost, .deal-dealer').forEach((node) => node.remove());
    const hidePips = this.#svg.classList.contains('hide-pips');
    clone.querySelectorAll('[style], [tabindex], [role], [aria-label]').forEach((node) => {
      ['style', 'tabindex', 'role', 'aria-label'].forEach((attr) => node.removeAttribute(attr));
    });
    clone.querySelectorAll('.token').forEach((token) => {
      const hidden = token.classList.contains('is-hidden');
      token.querySelector(hidden ? '.token__front' : '.token__back')?.remove();
      token.querySelector('.token__focus')?.remove();
      token.querySelector('.token__hit')?.remove();
      if (hidePips) token.querySelector('.token__pips')?.remove();
    });
    clone.removeAttribute('class');
    return clone;
  }

  #build(board, hidden) {
    const { grid } = board;
    const frame = BOARD_FRAMES[board.specId] ?? null;
    const [x, y, width, height] = boardBox(board);
    const viewBox = `${x} ${y} ${width} ${height}`;
    // Lets the page size the frame to the board's shape (see .board-frame in layout.css).
    (this.#root.closest('.board-frame') ?? this.#root).style.setProperty('--board-aspect', (width / height).toFixed(4));

    const svg = s('svg', {
      class: 'board-svg no-anim',
      viewBox,
      role: 'group',
      'aria-label': `${board.spec.label} board`,
      xmlns: 'http://www.w3.org/2000/svg',
    });
    // The wrapper <svg> makes the parser create SVG elements; its children move into <defs>.
    const parsed = fromMarkup(`<svg xmlns="http://www.w3.org/2000/svg">${tileDefsMarkup()}</svg>`).firstElementChild;
    svg.append(s('defs', {}, [...parsed.childNodes], frame ? frameShadow() : null), s('style', { text: TEXT_STYLE }));

    if (frame) {
      // The island sits under the frame; the frame's coastline covers the tiles' outer edges.
      svg.append(this.#islandBase(grid), this.#landLayer(board), this.#frameLayer(frame));
    } else {
      svg.append(s('rect', { x, y, width, height, fill: '#1f659a' }));
      svg.append(this.#seaLayer(grid));
      svg.append(s('g', { class: 'harbors' },
        grid.harborSlots.map((slot, i) => createHarbor({ slot, type: board.harbors[i], vertices: grid.vertices }))));
      svg.append(this.#landLayer(board));
    }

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

    const oldSvg = this.#svg;
    this.#root.replaceChildren(svg);
    this.#svg = svg;
    this.#deal?.cancel();
    this.#deal = null;
    if (this.#dealNext && oldSvg && this.#animate) {
      // The new board is already in place; a failed animation must never block it.
      try {
        this.#deal = playDeal(svg, oldSvg, this.#dealNext, { reducedMotion: prefersReducedMotion(this.#root) });
      } catch (error) {
        svg.querySelectorAll('.deal-ghost, .deal-dealer').forEach((node) => node.remove());
        svg.classList.remove('is-dealing');
        reportProblem(error, 'deal animation');
      }
    }
    this.#board = board;
    this.#hidden = new Set(hidden);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (this.#animate) svg.classList.remove('no-anim');
    }));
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

  /** Sandy ground under the tiles, filling the frame's island hole. */
  #islandBase(grid) {
    const ring = hexPoints(HEX_RADIUS + 1);
    return s('g', { class: 'island' }, grid.cells.map((cell) => s('polygon', {
      points: ring,
      transform: `translate(${toBoard(cell.x)} ${toBoard(cell.y)})`,
      fill: '#e2cd97',
      stroke: '#e2cd97',
      'stroke-width': 1,
    })));
  }

  #frameLayer(frame) {
    return s('g', { class: 'frame' }, artImage(frame.src, { ...frameBox(frame), filter: 'url(#cg-frame-shadow)' }));
  }

  #landLayer(board) {
    const { grid } = board;
    const art = { x: -(SQRT3 / 2) * ART_RADIUS, y: -ART_RADIUS, width: SQRT3 * ART_RADIUS, height: 2 * ART_RADIUS };
    Object.keys(art).forEach((key) => { art[key] = +art[key].toFixed(2); });
    return s('g', { class: 'tiles' }, grid.cells.map((cell) => {
      const terrain = board.terrains[cell.index];
      const info = TERRAIN_INFO[terrain];
      return s('g', {
        class: `tile tile--${terrain}`,
        transform: `translate(${toBoard(cell.x)} ${toBoard(cell.y)})`,
      },
      s('title', { text: terrain === DESERT ? 'Desert (robber starts here)' : `${info.label}: produces ${info.resource}` }),
      artImage(tileArtSrc(terrain), art));
    }));
  }

  #syncTokens(board, hidden, hideMode, rebuilt) {
    const revealedNow = [...this.#hidden].filter((i) => !hidden.has(i));
    // The sheep's hoof taps each number as it flips; without animation they flip in a quick ripple.
    const moving = !rebuilt && this.#animate && revealedNow.length > 0;
    const reveal = moving ? this.#playReveal(revealedNow) : null;
    const delays = reveal?.hits ?? (moving && revealedNow.length > 1
      ? new Map(board.grid.centerOrder.filter((i) => revealedNow.includes(i)).map((i, k) => [i, k * STAGGER_MS]))
      : null);

    this.#tokens.forEach((token, index) => {
      const isHidden = hidden.has(index);
      const number = board.numbers[index];
      const terrain = TERRAIN_INFO[board.terrains[index]].label;
      token.style.setProperty('--stagger', delays?.has(index) ? `${delays.get(index)}ms` : '0ms');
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

    if (delays?.size) {
      clearTimeout(this.#staggerTimer);
      this.#staggerTimer = setTimeout(() => {
        this.#tokens.forEach((token) => token.style.setProperty('--stagger', '0ms'));
      }, Math.max(...delays.values()) + FLIP_MS * 2);
    }
    this.#hidden = new Set(hidden);
  }

  #playReveal(indices) {
    if (prefersReducedMotion(this.#root)) return null;
    try {
      this.#deal?.cancel();
      this.#deal = playReveal(this.#svg, indices);
      return this.#deal;
    } catch (error) {
      this.#svg.querySelectorAll('.deal-dealer').forEach((node) => node.remove());
      reportProblem(error, 'flip animation');
      return null;
    }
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
