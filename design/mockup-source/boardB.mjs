// Direction B: clean modern premium.
import { el, txt, f, R, hexPts, ptsAttr, roundedPath, polyPath, hull, offset, rayHit, hexCore, cornerJoints, sideJoints } from './lib.mjs';
import { icon } from './icons.mjs';

export const PAL = {
  forest: ['#3a9a64', '#257a4c', '#1c5e3a'], pasture: ['#9ad873', '#76bf52', '#4f8f33'],
  fields: ['#f6d061', '#e6b23b', '#a97a14'], hills: ['#ec8a5a', '#cf6239', '#8f3c1d'],
  mountains: ['#a3adbd', '#7f8a9c', '#4d5666'], desert: ['#f1e4c3', '#e0cc9e', '#a8915d'],
};

export function tokenB(n) {
  const red = n === 6 || n === 8;
  const pips = 6 - Math.abs(7 - n);
  const ink = red ? '#e5484d' : '#1d2433';
  return el('g', {},
    el('circle', { cy: 4, r: 28, fill: '#0a1220', opacity: 0.28, filter: 'url(#b-soft)' }),
    el('circle', { r: 28, fill: '#fbfaf6' }),
    el('circle', { r: 28, fill: 'none', stroke: '#000', 'stroke-opacity': 0.06, 'stroke-width': 1 }),
    txt({ y: 4, 'text-anchor': 'middle', 'font-family': 'Inter', 'font-weight': 700, 'font-size': red ? 25 : 23, 'letter-spacing': '-0.5', fill: ink }, n),
    el('g', { fill: ink, opacity: red ? 1 : 0.75 }, Array.from({ length: pips }, (_, i) => el('circle', { cx: f((i - (pips - 1) / 2) * 5), cy: 15, r: 1.8 }))));
}

// Soft geometric scenery per terrain, kept to the lower half of the tile.
function scenery(type, c) {
  const [, , dark] = PAL[type];
  const o = { fill: dark, opacity: 0.22 };
  switch (type) {
    case 'forest': return [[-46, 52], [-20, 62], [30, 58], [55, 44]].map(([x, y], i) => el('path', { ...o, d: `M${x},${y - 30 - (i % 2) * 8}l14,30h-28z` }));
    case 'pasture': return [el('path', { ...o, d: 'M-90,70Q-40,30 10,62T100,52V110H-90Z' })];
    case 'fields': return [0, 1, 2, 3].map((i) => el('path', { ...o, d: `M-90,${40 + i * 14}Q0,${28 + i * 14} 90,${40 + i * 14}`, fill: 'none', stroke: dark, 'stroke-width': 4 }));
    case 'hills': return [el('path', { ...o, d: 'M-90,80Q-50,30 -10,62Q30,20 90,70V110H-90Z' })];
    case 'mountains': return [el('path', { ...o, d: 'M-70,80L-30,22L0,55L30,10L75,80Z' }), el('path', { fill: '#fff', opacity: 0.5, d: 'M30,10L39,24L30,21L22,23Z' })];
    case 'desert': return [el('path', { ...o, d: 'M-90,70Q-30,40 20,66T100,58V110H-90Z' })];
    default: return '';
  }
}

export function renderBoardB(board, refLen = null) {
  const g = board.grid;
  const P = (c) => [c.x * R, c.y * R];
  const core = hexCore(hull(g.seaCells.map(P)));
  const border = offset(core, 0.46 * R);
  const outerEdge = offset(core, 0.52 * R);
  const harborAt = g.harborSlots.map((slot) => ({ slot, m: [slot.mx * R, slot.my * R] }));
  const anchors = harborAt.map(({ slot, m }) => rayHit(m, [slot.nx, slot.ny], border));
  const { joints: js, inserts } = sideJoints(border, refLen);
  const CR = 40;
  const xs = outerEdge.map((p) => p[0]), ys = outerEdge.map((p) => p[1]);
  const pad = 40;
  const vb = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];

  const defs = el('defs', {},
    el('filter', { id: 'b-soft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, el('feGaussianBlur', { stdDeviation: 3.5 })),
    el('filter', { id: 'b-blur20', x: '-30%', y: '-30%', width: '160%', height: '160%' }, el('feGaussianBlur', { stdDeviation: 20 })),
    el('linearGradient', { id: 'b-sea', x1: 0, y1: 0, x2: 0, y2: 1 }, el('stop', { offset: 0, 'stop-color': '#2f8fb8' }), el('stop', { offset: 1, 'stop-color': '#1f6f99' })),
    el('radialGradient', { id: 'b-seaGlow', cx: '50%', cy: '45%', r: '55%' }, el('stop', { offset: 0, 'stop-color': '#7fd0ea', 'stop-opacity': 0.35 }), el('stop', { offset: 1, 'stop-color': '#7fd0ea', 'stop-opacity': 0 })),
    el('clipPath', { id: 'b-tile' }, el('path', { d: roundedPath(hexPts(0, 0, R * 0.94), 10) })),
    Object.entries(PAL).map(([t, [a, b]]) => el('linearGradient', { id: `b-${t}`, x1: 0, y1: 0, x2: 0, y2: 1 }, el('stop', { offset: 0, 'stop-color': a }), el('stop', { offset: 1, 'stop-color': b }))));

  const seaShape = roundedPath(border, 40);
  const sea = [
    el('path', { d: seaShape, fill: '#000', opacity: 0.45, filter: 'url(#b-blur20)', transform: 'translate(0 18)' }),
    el('path', { d: seaShape, fill: 'url(#b-sea)' }),
    el('path', { d: seaShape, fill: 'url(#b-seaGlow)' }),
    el('path', { d: seaShape, fill: 'none', stroke: '#efe4ca', 'stroke-width': 9 }),
    el('path', { d: roundedPath(offset(core, 0.5 * R), 43), fill: 'none', stroke: '#c9b88f', 'stroke-width': 1 })];
  const island = g.cells.map((c) => el('path', { d: roundedPath(hexPts(c.x * R, c.y * R, R * 1.1), 18), fill: '#f3e9cf' }));
  const tiles = g.cells.map((c, i) => {
    const type = board.terrains[i];
    const [, , dark] = PAL[type];
    return el('g', { transform: `translate(${f(c.x * R)} ${f(c.y * R)})` },
      el('g', { 'clip-path': 'url(#b-tile)' },
        el('rect', { x: -R, y: -R, width: 2 * R, height: 2 * R, fill: `url(#b-${type})` }),
        scenery(type, c)),
      el('path', { d: roundedPath(hexPts(0, 0, R * 0.94), 10), fill: 'none', stroke: '#fff', 'stroke-opacity': 0.22, 'stroke-width': 1.5 }),
      el('g', { transform: 'translate(0 -58) scale(1.3)', opacity: ['pasture', 'fields', 'desert'].includes(type) ? 0.8 : 1 }, icon(type, ['pasture', 'fields', 'desert'].includes(type) ? dark : '#fff', ['pasture', 'fields', 'desert'].includes(type) ? '#fff' : dark)),
      board.numbers[i] ? tokenB(board.numbers[i]) : el('g', { transform: 'translate(0 8)' },
        el('ellipse', { cy: 24, rx: 16, ry: 4, fill: '#000', opacity: 0.18 }),
        el('path', { d: 'M-12,24C-12,12 -7,4 -5,-1C-10,-4 -10,-13 -5,-16C-6,-24 6,-24 5,-16C10,-13 10,-4 5,-1C7,4 12,12 12,24Z', fill: '#2a3140' })));
  });
  const harbors = harborAt.map(({ slot, m }, i) => {
    const type = board.harbors[i];
    const generic = type === 'generic';
    const p = [m[0] + slot.nx * 0.6 * R, m[1] + slot.ny * 0.6 * R];
    const v1 = g.vertices[slot.v1], v2 = g.vertices[slot.v2];
    const lines = [v1, v2].map((v) => el('line', { x1: f(v.x * R), y1: f(v.y * R), x2: f(p[0]), y2: f(p[1]), stroke: '#fff', 'stroke-opacity': 0.75, 'stroke-width': 2, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round' }));
    const w = 62;
    return el('g', {}, lines,
      el('g', { transform: `translate(${f(p[0])} ${f(p[1])})` },
        el('rect', { x: -w / 2, y: -14, width: w, height: 28, rx: 14, fill: '#0a1220', opacity: 0.25, filter: 'url(#b-soft)', transform: 'translate(0 3)' }),
        el('rect', { x: -w / 2, y: -14, width: w, height: 28, rx: 14, fill: '#fbfaf6' }),
        el('g', { transform: 'translate(-15 0) scale(0.62)' }, icon(generic ? 'ship' : type, generic ? '#1d2433' : PAL[type][1], '#fbfaf6')),
        txt({ x: 9, y: 4.5, 'text-anchor': 'middle', 'font-family': 'Inter', 'font-weight': 700, 'font-size': 12.5, fill: '#1d2433' }, generic ? '3:1' : '2:1')));
  });
  // A corner pill sits on the rounded corner's apex.
  const apex = (c) => {
    const i = border.indexOf(c), n = border.length;
    const p = border[(i - 1 + n) % n], q = border[(i + 1) % n];
    const at = (o) => { const l = Math.hypot(o[0] - c[0], o[1] - c[1]); return [c[0] + (o[0] - c[0]) / l * CR, c[1] + (o[1] - c[1]) / l * CR]; };
    const a = at(p), b = at(q);
    return [0.25 * a[0] + 0.5 * c[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * c[1] + 0.25 * b[1]];
  };
  const insertMarks = inserts.map(({ from, to, dir }) => {
    const s0 = [from[0] + dir[0] * CR, from[1] + dir[1] * CR];
    return el('line', { x1: f(s0[0]), y1: f(s0[1]), x2: f(to[0]), y2: f(to[1]), stroke: '#cdb98a', 'stroke-width': 9 });
  });
  const jointMarks = js.map(({ pt, u, k, kind }) => {
    const at = kind === 'corner' ? apex(pt) : pt;
    const ang = Math.atan2(u[1], u[0]) * 180 / Math.PI;
    const num = (s) => txt({ x: f(u[0] * 11.5 * s), y: f(u[1] * 11.5 * s + 4.6), 'text-anchor': 'middle', 'font-family': 'Inter', 'font-weight': 700, 'font-size': 13, fill: '#5b4a2e' }, k);
    return el('g', { transform: `translate(${f(at[0])} ${f(at[1])})` },
      el('g', { transform: `rotate(${f(ang)})` },
        el('rect', { x: -25, y: -13, width: 50, height: 26, rx: 13, fill: '#0a1220', opacity: 0.25, filter: 'url(#b-soft)', transform: 'translate(0 2)' }),
        el('rect', { x: -25, y: -13, width: 50, height: 26, rx: 13, fill: '#efe4ca', stroke: '#b9a576', 'stroke-width': 1.2 }),
        el('line', { x1: 0, y1: -13, x2: 0, y2: 13, stroke: '#9c8a5e', 'stroke-width': 1.5 })),
      num(-1), num(1));
  });
  const body = [sea, insertMarks, island, harbors, tiles, jointMarks];
  return { vb, inner: defs + body.flat(Infinity).join(''), sideLen: Math.hypot(border[1][0] - border[0][0], border[1][1] - border[0][1]) };
}
