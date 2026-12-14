/**
 * "Deal the deck": the shuffle animation for a new board and for the two reshuffles.
 *
 * The new board is already in the DOM when this runs, so the app's state, tests and
 * exports never wait on it. Copies of the old pieces gather into a pile in the middle
 * and wobble as if shuffled. Two woolly sheep hooves come in: one holds the pile and
 * the other flicks each new tile out, outer ring first, so the tiles deal out in a
 * spiral and land with a small bounce. Then a hoof dashes round and taps every number
 * token into place, one after another, super fast.
 *
 * Uses the Web Animations API on SVG groups. CSS transforms replace a group's own
 * transform attribute while they run, so every keyframe carries the full position.
 * Without element.animate (old browsers, jsdom) nothing moves; with reduced motion
 * the board just fades in.
 */

export const DEAL_TIMING = Object.freeze({
  enter: 300,    // hooves slide in from the bottom
  gather: 420,   // old pieces slide into the pile
  riffle: 300,   // the pile wobbles
  fly: 330,      // one tile flying from the pile to its spot
  gap: 45,       // between one tile leaving and the next
  spread: 800,   // the most the whole deal may take, for bigger boards
  place: 40,     // the hoof hopping from one number to the next
  pop: 160,      // a number growing in under the hoof
  leave: 260,    // hooves slide away
});

const SVG_NS = 'http://www.w3.org/2000/svg';
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const EASE_OUT = 'cubic-bezier(0.3, 0.7, 0.4, 1)';
const EASE_BACK = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const OFFSTAGE_Y = 520;

/** "translate(12.5 -40)" -> { x: 12.5, y: -40 } */
const positionOf = (el) => {
  const match = /translate\(\s*([-\d.e]+)[ ,]+([-\d.e]+)\s*\)/.exec(el.getAttribute('transform') ?? '');
  return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: 0, y: 0 };
};

const at = (x, y, scale = 1, turn = 0) =>
  `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg) scale(${scale})`;

/** Outer ring first, going round, so the deal spirals in towards the middle. */
const spiralOrder = (els) => els
  .map((el) => ({ el, ...positionOf(el) }))
  .map((p) => ({ ...p, d: Math.round(Math.hypot(p.x, p.y)), a: (Math.atan2(p.y, p.x) + 2.2 + Math.PI * 2) % (Math.PI * 2) }))
  .sort((p, q) => q.d - p.d || p.a - q.a);

/** Turn (degrees) that points a hoof, drawn pointing down, from (x1, y1) towards (x2, y2). */
const aim = (x1, y1, x2, y2) => (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI - 90;

/** Keyframes given as [time ms, props] pairs, turned into offsets over `total`. */
const timeline = (frames, total) => frames.map(([t, props]) => ({ ...props, offset: Math.min(1, Math.max(0, t / total)) }));

const el = (doc, tag, attrs, ...children) => {
  const node = doc.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
  children.forEach((child) => node.append(child));
  return node;
};

/** A cute sheep hoof in a woolly cuff, pointing down, drawn in board units. */
function hoof(doc, name) {
  const wool = { fill: '#fff6e4', stroke: '#5a321c', 'stroke-width': 3 };
  return el(doc, 'g', { class: `deal-hand deal-hand--${name}` },
    el(doc, 'g', { transform: 'scale(1.35)' },
      el(doc, 'ellipse', { cx: 0, cy: 6, rx: 17, ry: 15, fill: '#1c1208', opacity: 0.18 }),
      el(doc, 'rect', { x: -15, y: -14, width: 30, height: 28, rx: 12, fill: '#5b3a24', stroke: '#3a2213', 'stroke-width': 3 }),
      el(doc, 'path', { d: 'M0 -1 V13', stroke: '#3a2213', 'stroke-width': 3, 'stroke-linecap': 'round' }),
      el(doc, 'ellipse', { cx: -7, cy: -5, rx: 4, ry: 3, fill: '#fff', opacity: 0.35 }),
      el(doc, 'circle', { cx: -12, cy: -22, r: 11, ...wool }),
      el(doc, 'circle', { cx: 12, cy: -22, r: 11, ...wool }),
      el(doc, 'circle', { cx: 0, cy: -28, r: 13, ...wool }),
      el(doc, 'circle', { cx: 0, cy: -16, r: 10, fill: '#fff6e4' }),
      el(doc, 'circle', { cx: -4, cy: -30, r: 3.5, fill: '#fff', opacity: 0.9 })));
}

const canAnimate = (node) => typeof node?.animate === 'function';

/**
 * @param {SVGSVGElement} svg      the new board, already on the page
 * @param {SVGSVGElement} oldSvg   the board it replaced
 * @param {'board'|'numbers'|'terrain'} kind
 * @param {{ reducedMotion?: boolean }} [options]
 * @returns {{ done: Promise<void>, cancel: () => void }}
 */
export function playDeal(svg, oldSvg, kind, { reducedMotion = false } = {}) {
  const animations = [];
  const timers = [];
  const extras = [];
  const finish = () => {
    timers.forEach(clearTimeout);
    extras.forEach((node) => node.remove());
    svg.classList.remove('is-dealing');
  };
  const result = (ms) => ({
    done: new Promise((resolve) => timers.push(setTimeout(() => { finish(); resolve(); }, ms))),
    cancel: () => { animations.forEach((a) => a.cancel?.()); finish(); },
  });
  const animate = (node, keyframes, options) => animations.push(node.animate(keyframes, options));

  if (!canAnimate(svg) || !oldSvg) return result(0);
  if (reducedMotion) {
    animate(svg, [{ opacity: 0.35 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    return result(180);
  }

  const T = DEAL_TIMING;
  const doc = svg.ownerDocument;
  const dealTiles = kind !== 'numbers';
  const tiles = dealTiles ? spiralOrder([...svg.querySelectorAll('.tiles .tile')]) : [];
  const tokens = spiralOrder([...svg.querySelectorAll('.tokens .token')]);
  const robbers = dealTiles ? [...svg.querySelectorAll('.robbers use')].map((node) => ({ el: node, ...positionOf(node) })) : [];
  const pileStart = T.gather + T.riffle;
  const gap = tiles.length > 1 ? Math.min(T.gap, T.spread / (tiles.length - 1)) : 0;
  const dealEnd = dealTiles ? pileStart + (tiles.length - 1) * gap + T.fly : pileStart;
  const placeStart = dealTiles ? dealEnd - 120 : pileStart;
  const placed = [...tokens, ...robbers];
  const placeTime = (k) => placeStart + (k + 1) * T.place;
  const placeEnd = placeTime(placed.length - 1) + T.pop;
  const end = placeEnd + T.leave;
  svg.classList.add('is-dealing');

  // 1. Copies of the old pieces gather into a pile and wobble; when tiles move,
  //    the old numbers and robber shrink away first.
  const ghost = el(doc, 'g', { class: 'deal-ghost', 'aria-hidden': 'true' });
  extras.push(ghost);
  const oldPieces = [...(oldSvg.querySelector(dealTiles ? '.tiles' : '.tokens')?.children ?? [])].map((node) => node.cloneNode(true));
  oldPieces.forEach((node) => ghost.append(node));
  svg.querySelector(dealTiles ? '.tiles' : '.tokens')?.after(ghost);
  const shrinking = dealTiles
    ? [...(oldSvg.querySelector('.tokens')?.children ?? []), ...(oldSvg.querySelector('.robbers')?.children ?? [])].map((node) => node.cloneNode(true))
    : [];
  shrinking.forEach((node) => ghost.append(node));

  const pileFor = dealTiles ? dealEnd : placeEnd;
  oldPieces.forEach((node, k) => {
    const { x, y } = positionOf(node);
    const lift = k * 0.5;
    const wob = (k % 2 ? 1 : -1) * 4;
    // Each old piece leaves the pile as a new one is dealt or placed from it.
    const gone = dealTiles ? pileStart + (oldPieces.length - 1 - k) * gap : placeTime(oldPieces.length - 1 - k);
    animate(node, timeline([
      [0, { transform: at(x, y), opacity: 1, easing: EASE_IN_OUT }],
      [T.gather, { transform: at(0, -lift, 0.88), opacity: 1 }],
      [T.gather + T.riffle * 0.35, { transform: at(wob * 1.5, -lift, 0.88, wob), opacity: 1 }],
      [T.gather + T.riffle * 0.7, { transform: at(-wob, -lift, 0.88, -wob * 0.7), opacity: 1 }],
      [pileStart, { transform: at(0, -lift, 0.88), opacity: 1 }],
      [gone, { transform: at(0, -lift, 0.88), opacity: 1 }],
      [gone + 1, { transform: at(0, -lift, 0.88), opacity: 0 }],
      [pileFor, { transform: at(0, -lift, 0.88), opacity: 0 }],
    ], pileFor), { duration: pileFor, fill: 'forwards' });
    if (!dealTiles) timers.push(setTimeout(() => node.classList.add('is-hidden'), T.gather * 0.5));
  });
  shrinking.forEach((node) => {
    const { x, y } = positionOf(node);
    animate(node, [{ transform: at(x, y) }, { transform: at(x, y, 0) }], { duration: 200, easing: EASE_IN_OUT, fill: 'forwards' });
  });

  // 2. The new tiles wait hidden in the pile, then fly out one by one.
  tiles.forEach(({ el: tile, x, y }, k) => {
    const start = pileStart + k * gap;
    const total = start + T.fly;
    const lift = (tiles.length - k) * 0.5;
    const mid = 0.58;
    animate(tile, timeline([
      [0, { transform: at(0, -lift, 0.88), opacity: 0 }],
      [pileStart, { transform: at(0, -lift, 0.88), opacity: 0 }],
      [pileStart, { transform: at(0, -lift, 0.88), opacity: 1 }],
      [start, { transform: at(0, -lift, 0.88), opacity: 1, easing: EASE_OUT }],
      [start + T.fly * 0.55, { transform: at(x * mid, y * mid - 26, 0.96), opacity: 1, easing: EASE_BACK }],
      [total, { transform: at(x, y), opacity: 1 }],
    ], total), { duration: total });
  });

  // 3. Each number (and the robber) grows in as the hoof taps its spot.
  placed.forEach(({ el: piece, x, y }, k) => {
    const t = placeTime(k);
    const total = t + T.pop;
    animate(piece, timeline([
      [0, { transform: at(x, y, 0) }],
      [t - 10, { transform: at(x, y, 0), easing: EASE_BACK }],
      [total, { transform: at(x, y) }],
    ], total), { duration: total });
  });

  // 4. The sheep hooves, drawn above everything.
  const hands = el(doc, 'g', { class: 'deal-hands', 'aria-hidden': 'true' });
  extras.push(hands);
  svg.append(hands);
  const rest = { x: 34, y: -46 };
  const tapper = hoof(doc, 'tap');
  hands.append(tapper);
  const tapFrames = [[0, { transform: at(rest.x + 40, OFFSTAGE_Y, 1, -20) }]];
  if (dealTiles) {
    const holder = hoof(doc, 'hold');
    hands.prepend(holder);
    const hold = { x: -58, y: 62 };
    const holdTurn = aim(hold.x, hold.y, 0, 0);
    animate(holder, timeline([
      [0, { transform: at(hold.x - 30, OFFSTAGE_Y, 1, holdTurn) }],
      [T.enter + T.gather * 0.5, { transform: at(hold.x, hold.y, 1, holdTurn), easing: EASE_BACK }],
      [dealEnd, { transform: at(hold.x, hold.y, 1, holdTurn) }],
      [dealEnd + T.leave, { transform: at(hold.x - 30, OFFSTAGE_Y, 1, holdTurn) }],
    ], dealEnd + T.leave), { duration: dealEnd + T.leave, fill: 'forwards' });
    // The tapping hoof flicks each tile off the top of the pile towards its spot.
    tapFrames.push([T.enter + T.gather * 0.5, { transform: at(rest.x, rest.y, 1, aim(rest.x, rest.y, 0, 0)), easing: EASE_BACK }]);
    tapFrames.push([pileStart, { transform: at(rest.x, rest.y, 1, aim(rest.x, rest.y, 0, 0)) }]);
    tiles.forEach(({ x, y }, k) => {
      const t = pileStart + k * gap;
      const len = Math.hypot(x, y) || 1;
      tapFrames.push([t, { transform: at(rest.x * 0.4, rest.y * 0.4, 1, aim(0, 0, x, y)) }]);
      tapFrames.push([t + gap * 0.55, { transform: at((x / len) * 34, (y / len) * 34, 0.95, aim(0, 0, x, y)) }]);
    });
  } else {
    tapFrames.push([T.enter + T.gather * 0.5, { transform: at(rest.x, rest.y, 1, aim(rest.x, rest.y, 0, 0)), easing: EASE_BACK }]);
    tapFrames.push([pileStart - 40, { transform: at(rest.x, rest.y, 1, aim(rest.x, rest.y, 0, 0)) }]);
  }
  // Then it dashes round tapping every number into place.
  placed.forEach(({ x, y }, k) => {
    const t = placeTime(k);
    tapFrames.push([t - T.place * 0.45, { transform: at(x + 14, y - 46, 1, -18), easing: 'ease-in' }]);
    tapFrames.push([t, { transform: at(x + 8, y - 30, 0.92, -12), easing: 'ease-out' }]);
  });
  const last = placed.at(-1) ?? { x: 0, y: 0 };
  tapFrames.push([placeEnd, { transform: at(last.x + 14, last.y - 50, 1, -18), easing: 'ease-in' }]);
  tapFrames.push([end, { transform: at(last.x + 40, OFFSTAGE_Y, 1, -20) }]);
  animate(tapper, timeline(tapFrames, end), { duration: end, fill: 'forwards' });

  return result(end);
}
