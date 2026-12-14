// Direction A: illustrated tabletop.
import { el, txt, f, R, hexPts, ptsAttr, polyPath, rng, hull, offset, rayHit, hexCore, cornerJoints, sideJoints } from './lib.mjs';
import { icon } from './icons.mjs';

const BASE = {
  forest: ['#4d8a3f', '#2e5f2c'], pasture: ['#a9d26c', '#7fb04c'], fields: ['#efcd68', '#d4a23a'],
  hills: ['#d4834e', '#ac5a30'], mountains: ['#9aa0a7', '#6a7078'], desert: ['#efdfb0', '#d9bf86'],
};
export const RES_COLOR = { forest: '#2e5f2c', hills: '#a4502a', pasture: '#5f9a3a', fields: '#b8861f', mountains: '#5c636c' };

function tree(x, y, s, r) {
  const g = ['#2d6a2f', '#3a7f37', '#4a9440'][Math.floor(r() * 3)];
  return el('g', { transform: `translate(${f(x)} ${f(y)}) scale(${f(s)})` },
    el('ellipse', { cx: 4, cy: 13, rx: 13, ry: 5, fill: '#16301a', opacity: 0.35 }),
    el('rect', { x: -1.8, y: 4, width: 3.6, height: 9, fill: '#5b3a1e' }),
    el('circle', { cx: -5, cy: 2, r: 9, fill: g }), el('circle', { cx: 5, cy: 2, r: 9, fill: g }),
    el('circle', { cx: 0, cy: -5, r: 10, fill: g }),
    el('circle', { cx: -3, cy: -8, r: 4.5, fill: '#7fbf63', opacity: 0.55 }));
}
function sheep(x, y, s) {
  return el('g', { transform: `translate(${f(x)} ${f(y)}) scale(${f(s)})` },
    el('ellipse', { cx: 2, cy: 9, rx: 12, ry: 3.5, fill: '#355a22', opacity: 0.3 }),
    el('rect', { x: -6, y: 3, width: 2.2, height: 6, fill: '#3a3028' }), el('rect', { x: 3, y: 3, width: 2.2, height: 6, fill: '#3a3028' }),
    [[-6, 0], [-2, -4], [3, -4], [6, 0], [0, 1]].map(([cx, cy]) => el('circle', { cx, cy, r: 5, fill: '#fbf8ef' })),
    el('ellipse', { cx: 10, cy: -2, rx: 3.6, ry: 3, fill: '#3a3028' }),
    el('circle', { cx: -2, cy: -6, r: 2.5, fill: '#fff' }));
}
function sheaf(x, y, s) {
  return el('g', { transform: `translate(${f(x)} ${f(y)}) scale(${f(s)})` },
    el('ellipse', { cx: 2, cy: 12, rx: 9, ry: 3, fill: '#8a6418', opacity: 0.35 }),
    [-14, -7, 0, 7, 14].map((a) => el('g', { transform: `rotate(${a} 0 10)` },
      el('rect', { x: -0.7, y: -6, width: 1.4, height: 16, fill: '#c19432' }),
      el('ellipse', { cx: 0, cy: -9, rx: 2.6, ry: 5.5, fill: '#f6dc84', stroke: '#b98a2a', 'stroke-width': 0.8 }))),
    el('rect', { x: -5, y: 3, width: 10, height: 2.4, rx: 1, fill: '#a0721f' }));
}
function bricks(x, y, s) {
  const row = (yy, n, off) => Array.from({ length: n }, (_, i) => el('rect', { x: off + i * 9.5, y: yy, width: 9, height: 5, rx: 0.8, fill: '#a54a24', stroke: '#e9b48e', 'stroke-width': 0.8 }));
  return el('g', { transform: `translate(${f(x)} ${f(y)}) scale(${f(s)})` },
    el('ellipse', { cx: 2, cy: 8, rx: 16, ry: 3.5, fill: '#5e2a12', opacity: 0.35 }),
    row(1, 3, -14), row(-4.5, 2, -9.5), row(-10, 1, -4.75));
}
function peak(x, y, w, h) {
  return el('g', {},
    el('path', { d: `M${f(x - w)},${f(y)}L${f(x)},${f(y - h)}L${f(x + w)},${f(y)}Z`, fill: '#7b8189' }),
    el('path', { d: `M${f(x)},${f(y - h)}L${f(x + w)},${f(y)}L${f(x + w * 0.15)},${f(y)}Z`, fill: '#5a6068' }),
    el('path', { d: `M${f(x - w * 0.32)},${f(y - h * 0.68)}L${f(x)},${f(y - h)}L${f(x + w * 0.34)},${f(y - h * 0.66)}L${f(x + w * 0.12)},${f(y - h * 0.58)}L${f(x - w * 0.08)},${f(y - h * 0.7)}Z`, fill: '#f4f6f8' }));
}

function terrainArt(type, seed) {
  const r = rng(seed * 977 + 13);
  let minGap = 30;
  const spots = (n, rad, gap = 30) => { minGap = gap; return spotsRaw(n, rad); };
  const spotsRaw = (n, rad) => { const out = []; let guard = 0; while (out.length < n && guard++ < 400) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad; const p = [Math.cos(a) * d, Math.sin(a) * d * 0.9]; if (Math.hypot(p[0], p[1]) < 40) continue; if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > minGap)) out.push(p); } return out.sort((a, b) => a[1] - b[1]); };
  switch (type) {
    case 'forest': return spots(8, 74, 34).map(([x, y]) => tree(x, y, 1.25 + r() * 0.3, r));
    case 'pasture': return [
      el('ellipse', { cx: -30, cy: 40, rx: 80, ry: 30, fill: '#b9dc7d', opacity: 0.55 }),
      el('ellipse', { cx: 40, cy: -45, rx: 70, ry: 24, fill: '#8fbe58', opacity: 0.5 }),
      spots(14, 78).map(([x, y]) => el('path', { d: `M${f(x)},${f(y)}l-2,-6M${f(x)},${f(y)}l0,-7M${f(x)},${f(y)}l2,-6`, stroke: '#5f9338', 'stroke-width': 1.3, 'stroke-linecap': 'round' })),
      spots(3, 66, 50).map(([x, y]) => sheep(x, y, 1.6))];
    case 'fields': return [
      Array.from({ length: 12 }, (_, i) => el('path', { d: `M-120,${-110 + i * 20}L120,${-50 + i * 20}`, stroke: '#c89632', 'stroke-width': 4, opacity: 0.35 })),
      spots(4, 68, 44).map(([x, y]) => sheaf(x, y, 1.7))];
    case 'hills': return [
      el('ellipse', { cx: -35, cy: -30, rx: 45, ry: 22, fill: '#df9a66', opacity: 0.6 }),
      el('ellipse', { cx: 35, cy: 40, rx: 50, ry: 22, fill: '#c46b3c', opacity: 0.55 }),
      spots(3, 64, 48).map(([x, y]) => bricks(x, y, 1.7))];
    case 'mountains': return [
      peak(-35, 30, 42, 72), peak(30, 55, 46, 80), peak(10, -20, 38, 62),
      spots(5, 75).map(([x, y]) => el('ellipse', { cx: f(x), cy: f(y), rx: 5, ry: 3, fill: '#4f555d', opacity: 0.6 }))];
    case 'desert': return [
      el('path', { d: 'M-100,10Q-40,-20 10,5T110,-5', stroke: '#f6e8c4', 'stroke-width': 10, fill: 'none', opacity: 0.7 }),
      el('path', { d: 'M-100,50Q-30,25 20,48T110,40', stroke: '#cfb27a', 'stroke-width': 7, fill: 'none', opacity: 0.6 }),
      el('path', { d: 'M-100,-40Q-20,-62 30,-40T110,-50', stroke: '#cfb27a', 'stroke-width': 6, fill: 'none', opacity: 0.5 }),
      el('g', { transform: 'translate(-48 -28)' }, el('rect', { x: -3, y: -14, width: 6, height: 22, rx: 3, fill: '#5c8d45' }),
        el('path', { d: 'M-3,-2h-5v-8', stroke: '#5c8d45', 'stroke-width': 4.5, fill: 'none', 'stroke-linecap': 'round' }),
        el('path', { d: 'M3,-6h5v-6', stroke: '#5c8d45', 'stroke-width': 4.5, fill: 'none', 'stroke-linecap': 'round' }))];
    default: return '';
  }
}

export function token(n) {
  const red = n === 6 || n === 8;
  const pips = 6 - Math.abs(7 - n);
  return el('g', {},
    el('circle', { cx: 2, cy: 5, r: 31, fill: '#1c120a', opacity: 0.45, filter: 'url(#a-soft)' }),
    el('circle', { r: 31, fill: 'url(#a-disc)', stroke: '#a9844f', 'stroke-width': 2 }),
    el('circle', { r: 25.5, fill: 'none', stroke: '#b9955e', 'stroke-width': 1, opacity: 0.55 }),
    el('circle', { r: 31, fill: 'url(#a-discShine)' }),
    txt({ y: 3, 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': red ? 30 : 27, fill: red ? '#b22a1c' : '#2b2016' }, n),
    el('g', { fill: red ? '#b22a1c' : '#2b2016' }, Array.from({ length: pips }, (_, i) => el('circle', { cx: f((i - (pips - 1) / 2) * 5.6), cy: 15, r: 2.1 }))));
}

export function robber() {
  return el('g', { transform: 'translate(18 6)' },
    el('ellipse', { cx: 4, cy: 30, rx: 20, ry: 6, fill: '#3b2a14', opacity: 0.35 }),
    el('path', { d: 'M-15,28C-15,14 -9,4 -6,-2C-12,-6 -12,-16 -6,-20C-8,-30 8,-30 6,-20C12,-16 12,-6 6,-2C9,4 15,14 15,28Z', fill: 'url(#a-robber)' }),
    el('ellipse', { cx: -3, cy: -22, rx: 3, ry: 4, fill: '#fff', opacity: 0.25 }));
}

export function boardA(board, refLen = null) {
  const g = board.grid;
  const P = (c) => [c.x * R, c.y * R];
  const core = hexCore(hull(g.seaCells.map(P)));
  const inner = offset(core, 0.3 * R), outer = offset(core, 0.68 * R), mid = offset(core, 0.49 * R);
  const harborAt = g.harborSlots.map((slot) => {
    const m = [slot.mx * R, slot.my * R];
    const hit = rayHit(m, [slot.nx, slot.ny], mid);
    return { slot, m, hit };
  });
  const { joints: js, inserts } = sideJoints(mid, refLen);
  const xs = outer.map((p) => p[0]), ys = outer.map((p) => p[1]);
  const pad = 40;
  const vb = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];

  const defs = el('defs', {},
    el('filter', { id: 'a-soft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, el('feGaussianBlur', { stdDeviation: 3 })),
    el('filter', { id: 'a-blur8', x: '-20%', y: '-20%', width: '140%', height: '140%' }, el('feGaussianBlur', { stdDeviation: 8 })),
    el('filter', { id: 'a-blur14', x: '-20%', y: '-20%', width: '140%', height: '140%' }, el('feGaussianBlur', { stdDeviation: 14 })),
    el('radialGradient', { id: 'a-table', cx: '50%', cy: '45%', r: '70%' }, el('stop', { offset: 0, 'stop-color': '#5a4030' }), el('stop', { offset: 1, 'stop-color': '#241810' })),
    el('radialGradient', { id: 'a-sea', cx: '50%', cy: '50%', r: '60%' }, el('stop', { offset: 0, 'stop-color': '#4fa4c4' }), el('stop', { offset: 0.65, 'stop-color': '#2f7ea6' }), el('stop', { offset: 1, 'stop-color': '#1e5b82' })),
    el('pattern', { id: 'a-waves', width: 46, height: 26, patternUnits: 'userSpaceOnUse' },
      el('path', { d: 'M4,9q6,-5 12,0t12,0M27,22q6,-5 12,0', fill: 'none', stroke: '#e8f6ff', 'stroke-width': 1.6, opacity: 0.22, 'stroke-linecap': 'round' })),
    el('linearGradient', { id: 'a-wood', x1: 0, y1: 0, x2: 1, y2: 1 }, el('stop', { offset: 0, 'stop-color': '#b07a43' }), el('stop', { offset: 0.5, 'stop-color': '#8f5e30' }), el('stop', { offset: 1, 'stop-color': '#a36d3a' })),
    el('pattern', { id: 'a-grain', width: 90, height: 12, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(-8)' },
      el('path', { d: 'M0,4q22,-3 45,0t45,0M0,9q30,2 60,-1t30,1', fill: 'none', stroke: '#5b3a1c', 'stroke-width': 0.9, opacity: 0.35 })),
    el('radialGradient', { id: 'a-disc', cx: '40%', cy: '35%', r: '70%' }, el('stop', { offset: 0, 'stop-color': '#fdf6e2' }), el('stop', { offset: 1, 'stop-color': '#e6d0a1' })),
    el('linearGradient', { id: 'a-discShine', x1: 0, y1: 0, x2: 0, y2: 1 }, el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0.35 }), el('stop', { offset: 0.5, 'stop-color': '#fff', 'stop-opacity': 0 }), el('stop', { offset: 1, 'stop-color': '#6b4a22', 'stop-opacity': 0.12 })),
    el('linearGradient', { id: 'a-bevel', x1: 0.2, y1: 0, x2: 0.8, y2: 1 }, el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0.55 }), el('stop', { offset: 0.45, 'stop-color': '#fff', 'stop-opacity': 0.05 }), el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0.4 })),
    el('radialGradient', { id: 'a-light', cx: '30%', cy: '25%', r: '80%' }, el('stop', { offset: 0, 'stop-color': '#fff8e0', 'stop-opacity': 0.28 }), el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0.12 })),
    el('linearGradient', { id: 'a-robber', x1: 0, y1: 0, x2: 1, y2: 1 }, el('stop', { offset: 0, 'stop-color': '#6b6f75' }), el('stop', { offset: 1, 'stop-color': '#2b2e33' })),
    el('clipPath', { id: 'a-hex' }, el('polygon', { points: ptsAttr(hexPts(0, 0, R * 0.985)) })),
    el('clipPath', { id: 'a-inner' }, el('path', { d: polyPath(inner) })),
    Object.entries(BASE).map(([t, [a, b]]) => el('linearGradient', { id: `a-${t}`, x1: 0.2, y1: 0, x2: 0.8, y2: 1 }, el('stop', { offset: 0, 'stop-color': a }), el('stop', { offset: 1, 'stop-color': b }))));

  const table = el('rect', { x: vb[0], y: vb[1], width: vb[2], height: vb[3], fill: 'url(#a-table)' });
  const seaArea = [
    el('path', { d: polyPath(outer), fill: '#000', opacity: 0.55, filter: 'url(#a-blur14)', transform: 'translate(0 14)' }),
    el('path', { d: polyPath(inner), fill: 'url(#a-sea)' }),
    el('path', { d: polyPath(inner), fill: 'url(#a-waves)' })];
  const coast = [
    g.cells.map((c) => el('polygon', { points: ptsAttr(hexPts(c.x * R, c.y * R, R * 1.25)), fill: '#e9f6f6', opacity: 0.18 })),
    g.cells.map((c) => el('polygon', { points: ptsAttr(hexPts(c.x * R, c.y * R, R * 1.13)), fill: '#e4cf99' })),
    g.cells.map((c) => el('polygon', { points: ptsAttr(hexPts(c.x * R, c.y * R, R * 1.06)), fill: '#d2b77c' }))];
  const tiles = g.cells.map((c, i) => {
    const type = board.terrains[i];
    return el('g', { transform: `translate(${f(c.x * R)} ${f(c.y * R)})` },
      el('polygon', { points: ptsAttr(hexPts(2, 5, R * 0.985)), fill: '#2a1a0c', opacity: 0.35 }),
      el('g', { 'clip-path': 'url(#a-hex)' },
        el('polygon', { points: ptsAttr(hexPts(0, 0, R)), fill: `url(#a-${type})` }),
        terrainArt(type, i + 1),
        el('polygon', { points: ptsAttr(hexPts(0, 0, R)), fill: 'url(#a-light)' }),
        el('polygon', { points: ptsAttr(hexPts(0, 0, R * 0.94)), fill: 'none', stroke: 'url(#a-bevel)', 'stroke-width': 9 })),
      el('polygon', { points: ptsAttr(hexPts(0, 0, R * 0.985)), fill: 'none', stroke: '#3b2814', 'stroke-width': 2.2, opacity: 0.7 }),
      board.numbers[i] ? token(board.numbers[i]) : '',
      type === 'desert' ? robber() : '');
  });

  // Inner shadow of the frame onto the sea.
  const innerShadow = el('g', { 'clip-path': 'url(#a-inner)' },
    el('path', { d: polyPath(inner), fill: 'none', stroke: '#06223a', 'stroke-width': 26, opacity: 0.55, filter: 'url(#a-blur8)' }));
  const band = `${polyPath(outer)}${polyPath([...inner].reverse())}`;
  const frame = [
    el('path', { d: band, fill: 'url(#a-wood)', 'fill-rule': 'evenodd' }),
    el('path', { d: band, fill: 'url(#a-grain)', 'fill-rule': 'evenodd' }),
    el('path', { d: polyPath(outer), fill: 'none', stroke: '#4a2d14', 'stroke-width': 3 }),
    el('path', { d: polyPath(offset(core, 0.665 * R)), fill: 'none', stroke: '#d9a86c', 'stroke-width': 1.5, opacity: 0.6 }),
    el('path', { d: polyPath(inner), fill: 'none', stroke: '#4a2d14', 'stroke-width': 2.5 }),
    el('path', { d: polyPath(offset(core, 0.315 * R)), fill: 'none', stroke: '#e2b47a', 'stroke-width': 1.4, opacity: 0.55 })];

  // Interlocking joints with an engraved number on the tab.
  const hw = 0.19 * R;
  const jointMarks = js.map((j) => {
    const { pt: p, u, seam: nrm, scale, k } = j;
    const h = hw * scale;
    const neck = 7, kr = 13.5, kc = [p[0] + u[0] * 11, p[1] + u[1] * 11];
    const A = [p[0] - nrm[0] * h, p[1] - nrm[1] * h], B = [p[0] + nrm[0] * h, p[1] + nrm[1] * h];
    const N1 = [p[0] - nrm[0] * neck, p[1] - nrm[1] * neck], N2 = [p[0] + nrm[0] * neck, p[1] + nrm[1] * neck];
    const far = [kc[0] + u[0] * kr, kc[1] + u[1] * kr];
    const d = `M${f(A[0])},${f(A[1])}L${f(N1[0])},${f(N1[1])}A${kr},${kr} 0 0 0 ${f(far[0])},${f(far[1])}A${kr},${kr} 0 0 0 ${f(N2[0])},${f(N2[1])}L${f(B[0])},${f(B[1])}`;
    const d2 = `M${f(A[0])},${f(A[1])}L${f(N1[0])},${f(N1[1])}A${kr},${kr} 0 0 1 ${f(far[0])},${f(far[1])}A${kr},${kr} 0 0 1 ${f(N2[0])},${f(N2[1])}L${f(B[0])},${f(B[1])}`;
    const oc = [p[0] - u[0] * 15, p[1] - u[1] * 15];
    return { d, d2, kc, oc, k };
  });
  const insertMarks = inserts.map(({ from, to }) => el('line', { x1: f(from[0]), y1: f(from[1]), x2: f(to[0]), y2: f(to[1]), stroke: '#f3d9a8', 'stroke-width': 2 * hw, opacity: 0.32 }));
  return { vb, defs, table, seaArea, coast, tiles, innerShadow, frame, jointMarks, insertMarks, harborAt, mid, inner, outer, js };
}

export function renderBoardA(board, arcVariant = 'd', refLen = null) {
  const B = boardA(board, refLen);
  // Keep each harbor badge clear of the frame seams by sliding it along the frame.
  const clear = 58;
  const docks = B.harborAt.map(({ slot, m, hit: hit0 }, i) => {
    let hit = hit0;
    for (const j of B.js) {
      const dx = hit[0] - j.pt[0], dy = hit[1] - j.pt[1];
      const along = dx * j.u[0] + dy * j.u[1];
      if (Math.hypot(dx, dy) < clear) {
        const s = (along >= 0 ? 1 : -1) * (clear - Math.abs(along));
        hit = [hit[0] + j.u[0] * s, hit[1] + j.u[1] * s];
      }
    }
    const type = board.harbors[i];
    const generic = type === 'generic';
    const v1 = board.grid.vertices[slot.v1], v2 = board.grid.vertices[slot.v2];
    const a = [v1.x * R, v1.y * R], b = [v2.x * R, v2.y * R];
    const t = [-slot.ny, slot.nx];
    const ca = [m[0] + t[0] * 10, m[1] + t[1] * 10], cb = [m[0] - t[0] * 10, m[1] - t[1] * 10];
    const w = 8;
    const ea = [hit[0] + t[0] * w, hit[1] + t[1] * w], eb = [hit[0] - t[0] * w, hit[1] - t[1] * w];
    const pier = [ca, cb, eb, ea];
    const len = Math.hypot(hit[0] - m[0], hit[1] - m[1]);
    const planks = Array.from({ length: Math.floor(len / 9) }, (_, k) => {
      const s = (k + 0.5) * 9 / len;
      const p1 = [ca[0] + (ea[0] - ca[0]) * s, ca[1] + (ea[1] - ca[1]) * s];
      const p2 = [cb[0] + (eb[0] - cb[0]) * s, cb[1] + (eb[1] - cb[1]) * s];
      return el('line', { x1: f(p1[0]), y1: f(p1[1]), x2: f(p2[0]), y2: f(p2[1]), stroke: '#7a4f27', 'stroke-width': 1, opacity: 0.7 });
    });
    const posts = [0.3, 0.65].flatMap((s) => [[ca, ea], [cb, eb]].map(([p, q]) => el('circle', { cx: f(p[0] + (q[0] - p[0]) * s), cy: f(p[1] + (q[1] - p[1]) * s), r: 2.6, fill: '#4a2d14' })));
    const color = generic ? '#3b2a1a' : RES_COLOR[type];
    const badge = el('g', { transform: `translate(${f(hit[0])} ${f(hit[1])})` },
      el('circle', { cx: 1.5, cy: 3, r: 29, fill: '#1c120a', opacity: 0.45, filter: 'url(#a-soft)' }),
      el('circle', { r: 29, fill: 'url(#a-disc)', stroke: '#5a3a1e', 'stroke-width': 2.5 }),
      el('circle', { r: 24.5, fill: 'none', stroke: color, 'stroke-width': 2, opacity: 0.85 }),
      el('g', { transform: 'translate(0 -6) scale(0.95)' }, icon(generic ? 'ship' : type, color, '#f6e7c1')),
      txt({ y: 18, 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': 12.5, fill: '#2b2016' }, generic ? '3 : 1' : '2 : 1'));
    return { pier: el('g', {}, el('polygon', { points: ptsAttr(pier), fill: '#000', opacity: 0.25, transform: 'translate(2 4)' }), el('polygon', { points: ptsAttr(pier), fill: '#c49058', stroke: '#5a3a1e', 'stroke-width': 1.5 }), planks, posts), badge };
  });
  const joints = B.jointMarks.map(({ d, d2, kc, oc, k }) => el('g', {},
    el('circle', { cx: f(kc[0]), cy: f(kc[1]), r: 13.5, fill: '#fff3dc', opacity: 0.16 }),
    el('path', { d: arcVariant === 'd' ? d : d2, fill: 'none', stroke: '#3b2410', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }),
    txt({ x: f(kc[0]), y: f(kc[1] + 5.6), 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': 15, fill: '#e3b77d', opacity: 0.8 }, k),
    txt({ x: f(kc[0]), y: f(kc[1] + 4.8), 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': 15, fill: '#3f250f' }, k),
    txt({ x: f(oc[0]), y: f(oc[1] + 5.6), 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': 15, fill: '#e3b77d', opacity: 0.8 }, k),
    txt({ x: f(oc[0]), y: f(oc[1] + 4.8), 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': 15, fill: '#3f250f' }, k)));
  const body = [B.table, B.seaArea, B.coast, docks.map((d) => d.pier), B.tiles, B.innerShadow, B.frame, B.insertMarks, joints, docks.map((d) => d.badge)];
  return { vb: B.vb, inner: B.defs + body.flat(Infinity).join(''), sideLen: Math.hypot(B.mid[1][0] - B.mid[0][0], B.mid[1][1] - B.mid[0][1]) };
}
