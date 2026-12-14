// Cute tile set: one bold color per tile and one big friendly line-art icon.
import { el, txt, f, R, hexPts, ptsAttr } from './lib.mjs';

const INK = '#2d2940';
const S = { stroke: INK, 'stroke-width': 4.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
export const CUTE_BG = { forest: '#5cb46c', pasture: '#b7e08c', fields: '#f7b445', hills: '#e2685a', mountains: '#a9b2c6', desert: '#f2d98c' };

const eyes = (x1, x2, y, r = 4.2) => [x1, x2].map((x) => el('g', {},
  el('circle', { cx: x, cy: y, r, fill: INK }), el('circle', { cx: x + r * 0.35, cy: y - r * 0.35, r: r * 0.38, fill: '#fff' })));
const smile = (x, y, w = 7) => el('path', { d: `M${x - w},${y}q${w},${w * 0.9} ${w * 2},0`, fill: 'none', ...S, 'stroke-width': 3.2 });
const cheeks = (x1, x2, y) => [x1, x2].map((x) => el('ellipse', { cx: x, cy: y, rx: 4.5, ry: 3, fill: '#ff8f9c', opacity: 0.75 }));
const cloud = (x, y, s) => el('g', { transform: `translate(${x} ${y}) scale(${s})` },
  el('path', { d: 'M-12,6h24a7,7 0 0 0 0-13a9,9 0 0 0 -16,-3a7,7 0 0 0 -8,16z', fill: '#fff', ...S, 'stroke-width': 3.5 / s }));

function mountains() {
  return el('g', {},
    el('path', { d: 'M-4,22L22,-40L54,22Z', fill: '#cfd6e4', ...S }),
    el('path', { d: 'M22,-40L12,-17L18,-21L23,-14L29,-21L33,-17Z', fill: '#fff', ...S, 'stroke-width': 3.5 }),
    el('path', { d: 'M-56,22L-16,-30L26,22Z', fill: '#e6eaf2', ...S }),
    el('path', { d: 'M-16,-30L-28,-14L-22,-17L-16,-9L-10,-17L-4,-14Z', fill: '#fff', ...S, 'stroke-width': 3.5 }),
    eyes(-23, -9, 2, 3.6), smile(-16, 9, 5), cheeks(-28, -4, 9),
    el('line', { x1: -60, y1: 22, x2: 58, y2: 22, ...S }));
}

function sheep() {
  const puffs = [[-14, 0, 15], [2, -8, 16], [18, -4, 14], [24, 8, 12], [8, 10, 15], [-8, 12, 13]];
  return el('g', { transform: 'translate(6 -4)' },
    el('ellipse', { cx: 0, cy: 34, rx: 34, ry: 5, fill: INK, opacity: 0.15 }),
    [-6, 4, 16, 24].map((x) => el('line', { x1: x, y1: 18, x2: x, y2: 33, ...S, 'stroke-width': 5 })),
    puffs.map(([x, y, r]) => el('circle', { cx: x, cy: y, r, fill: INK, stroke: INK, 'stroke-width': 9 })),
    puffs.map(([x, y, r]) => el('circle', { cx: x, cy: y, r, fill: '#fffdf7' })),
    el('ellipse', { cx: -40, cy: -10, rx: 7, ry: 4, fill: '#4a4458', ...S, 'stroke-width': 3, transform: 'rotate(-25 -40 -10)' }),
    el('ellipse', { cx: -10, cy: -10, rx: 7, ry: 4, fill: '#4a4458', ...S, 'stroke-width': 3, transform: 'rotate(25 -10 -10)' }),
    el('ellipse', { cx: -25, cy: -2, rx: 15, ry: 17, fill: '#4a4458', ...S }),
    [[-31, -18, 5], [-24, -20, 6], [-17, -17, 5]].map(([x, y, r]) => el('circle', { cx: x, cy: y, r, fill: '#fffdf7', ...S, 'stroke-width': 3 })),
    [-31, -19].map((x) => el('g', {}, el('circle', { cx: x, cy: -4, r: 5.2, fill: '#fff' }), el('circle', { cx: x + 1, cy: -3.4, r: 3, fill: INK }), el('circle', { cx: x + 2, cy: -4.6, r: 1.1, fill: '#fff' }))),
    el('path', { d: 'M-29,7q4,3 8,0', fill: 'none', stroke: '#fff', 'stroke-width': 2.6, 'stroke-linecap': 'round' }),
    el('ellipse', { cx: -36, cy: 4, rx: 3.5, ry: 2.4, fill: '#ff8f9c', opacity: 0.85 }), el('ellipse', { cx: -14, cy: 4, rx: 3.5, ry: 2.4, fill: '#ff8f9c', opacity: 0.85 }));
}

function wheatStalk(rot) {
  const grains = [];
  for (let i = 0; i < 4; i++) {
    const y = -18 - i * 11;
    grains.push(el('ellipse', { cx: -6.5, cy: y, rx: 5.5, ry: 9, fill: '#ffe48f', ...S, 'stroke-width': 3.2, transform: `rotate(-28 -6.5 ${y})` }));
    grains.push(el('ellipse', { cx: 6.5, cy: y, rx: 5.5, ry: 9, fill: '#ffe48f', ...S, 'stroke-width': 3.2, transform: `rotate(28 6.5 ${y})` }));
  }
  return el('g', { transform: `rotate(${rot} 0 24)` },
    el('path', { d: 'M0,26L0,-60', fill: 'none', ...S }),
    grains,
    el('ellipse', { cx: 0, cy: -63, rx: 5, ry: 8.5, fill: '#ffe48f', ...S, 'stroke-width': 3.2 }));
}
function wheat() {
  return el('g', { transform: 'translate(0 4)' },
    wheatStalk(-22), wheatStalk(22), wheatStalk(0),
    el('path', { d: 'M-12,10h24v9h-24z', fill: '#e0604e', ...S, 'stroke-width': 3.5 }),
    el('path', { d: 'M0,14l-14,-7l0,15z M0,14l14,-7l0,15z', fill: '#f07a68', ...S, 'stroke-width': 3.2 }),
    el('circle', { cx: 0, cy: 14, r: 4, fill: '#e0604e', ...S, 'stroke-width': 3 }));
}

function bricks() {
  const b = (x, y) => el('g', {},
    el('rect', { x, y, width: 30, height: 15, rx: 3.5, fill: '#f6a184', ...S }),
    el('line', { x1: x + 5, y1: y + 4.5, x2: x + 13, y2: y + 4.5, stroke: '#fff', 'stroke-width': 2.4, 'stroke-linecap': 'round', opacity: 0.7 }));
  return el('g', { transform: 'translate(-6 4)' },
    b(-45, 6), b(-15, 6), b(15, 6), b(-30, -9), b(0, -9), b(-15, -24),
    el('g', { transform: 'translate(30 -38) rotate(40)' },
      el('path', { d: 'M-11,-2L11,-2L0,24Z', fill: '#e6eaf2', ...S, 'stroke-width': 4 }),
      el('line', { x1: 0, y1: -2, x2: 0, y2: -10, ...S, 'stroke-width': 4 }),
      el('rect', { x: -4.5, y: -26, width: 9, height: 17, rx: 4, fill: '#c78a4e', ...S, 'stroke-width': 4 })),
    eyes(-5.5, 5.5, -17.5, 2.8), smile(0, -13, 3.5));
}

function pine(x, s, face) {
  return el('g', { transform: `translate(${x} 20) scale(${s})` },
    el('rect', { x: -6, y: -4, width: 12, height: 14, rx: 2, fill: '#b98048', ...S }),
    el('path', { d: 'M0,-78L-20,-46L-12,-46L-28,-22L-18,-22L-36,-2L36,-2L18,-22L28,-22L12,-46L20,-46Z', fill: '#2f9a55', ...S }),
    el('path', { d: 'M-4,-66L-12,-52', stroke: '#8fe0a5', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.8 }),
    face ? [eyes(-8, 8, -16, 3.6), smile(0, -9, 5)] : '');
}
function forest() {
  return el('g', { transform: 'translate(0 2)' },
    cloud(-40, -48, 1), cloud(42, -56, 0.8),
    pine(24, 0.78, false), pine(-12, 1, true));
}

function bandit() {
  return el('g', { transform: 'translate(0 8)' },
    el('circle', { cx: 0, cy: 0, r: 27, fill: '#f7cfa6', ...S }),
    el('path', { d: 'M-27,2Q0,12 27,2L25,12Q0,40 -25,12Z', fill: '#e5655f', ...S }),
    [[-12, 16], [0, 20], [12, 15], [-4, 28], [8, 27]].map(([x, y]) => el('circle', { cx: x, cy: y, r: 2, fill: '#fff' })),
    el('path', { d: 'M25,8L40,2L36,18Z', fill: '#e5655f', ...S, 'stroke-width': 3.5 }),
    eyes(-10, 10, -6, 4),
    el('path', { d: 'M-17,-15l10,3M17,-15l-10,3', ...S, 'stroke-width': 3.5 }),
    el('path', { d: 'M-22,-20C-24,-46 -12,-52 0,-44C12,-52 24,-46 22,-20Z', fill: '#c4874d', ...S }),
    el('path', { d: 'M-22,-26L22,-26L22,-19L-22,-19Z', fill: '#6a4126', ...S, 'stroke-width': 3.5 }),
    el('ellipse', { cx: 0, cy: -19, rx: 46, ry: 8, fill: '#c4874d', ...S }));
}

const ICON = { mountains, pasture: sheep, fields: wheat, hills: bricks, forest, desert: bandit };
const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

export function cuteToken(n) {
  const hot = n === 6 || n === 8;
  const col = hot ? '#d8413a' : INK;
  return el('g', { transform: 'translate(0 52)' },
    el('circle', { cx: 0, cy: 2.5, r: 22, fill: INK, opacity: 0.25 }),
    el('circle', { r: 22, fill: '#fffaf0', stroke: INK, 'stroke-width': 3.5 }),
    txt({ y: 6, 'text-anchor': 'middle', 'font-family': 'Inter Display', 'font-weight': 800, 'font-size': 20, fill: col }, n),
    Array.from({ length: PIPS[n] }, (_, i) => el('circle', { cx: f((i - (PIPS[n] - 1) / 2) * 4.6), cy: 13, r: 1.7, fill: col })));
}

export function cuteTile(type, n, x, y) {
  const body = el('g', { transform: n ? 'translate(0 -10) scale(0.92)' : 'translate(0 0) scale(1.15)' }, ICON[type]());
  return el('g', { transform: `translate(${f(x)} ${f(y)})` },
    el('polygon', { points: ptsAttr(hexPts(0, 4, R * 0.96)), fill: INK, opacity: 0.3 }),
    el('polygon', { points: ptsAttr(hexPts(0, 0, R * 0.96)), fill: CUTE_BG[type], stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round' }),
    el('polygon', { points: ptsAttr(hexPts(0, 0, R * 0.86)), fill: 'none', stroke: '#fff', 'stroke-width': 3, opacity: 0.28, 'stroke-linejoin': 'round' }),
    body, n ? cuteToken(n) : '');
}

export function tileSheet() {
  const types = ['forest', 'hills', 'pasture', 'fields', 'mountains', 'desert'];
  const nums = [9, 4, 6, 10, 5, null];
  const w = 230;
  const tiles = types.map((t, i) => [cuteTile(t, nums[i], 120 + i * w, 120),
    txt({ x: 120 + i * w, y: 248, 'text-anchor': 'middle', 'font-family': 'Inter', 'font-weight': 600, 'font-size': 18, fill: '#e8ecf5' },
      { forest: 'Forest · lumber', hills: 'Hills · brick', pasture: 'Pasture · wool', fields: 'Fields · grain', mountains: 'Mountains · ore', desert: 'Desert · robber' }[t])]);
  return { vb: [0, 0, 120 * 2 + w * 5, 275], inner: el('rect', { x: 0, y: 0, width: 240 + w * 5, height: 275, fill: '#1b2a44' }) + tiles.flat(Infinity).join('') };
}
