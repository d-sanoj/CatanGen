// Board preview with the user's own tile art, laid out flat-top.
import { readFileSync } from 'node:fs';
import { el, txt, f, R, ORIENT, hexPts, ptsAttr } from './lib.mjs';
import { icon } from './icons.mjs';
import { RES_COLOR } from './boardA.mjs';
import { token, robber } from './boardA.mjs';
import { renderSeaFrame } from './seaFrame.mjs';

const DIR = '/mnt/project-files/CatanGen-assets/tiles/web';
const uri = (t) => `data:image/png;base64,${readFileSync(`${DIR}/${t}-512.png`).toString('base64')}`;
const cache = {};

// Turn the pointy-top grid a quarter turn so the tiles become flat-top.
const rot = (x, y) => [-y, x];
export function rotateBoard(board) {
  const g = board.grid;
  const cells = g.cells.map((c) => { const [x, y] = rot(c.x, c.y); return { ...c, x, y }; });
  const seaCells = g.seaCells.map((c) => { const [x, y] = rot(c.x, c.y); return { ...c, x, y }; });
  const vertices = g.vertices.map((v) => { const [x, y] = rot(v.x, v.y); return { ...v, x, y }; });
  const harborSlots = g.harborSlots.map((s) => { const [mx, my] = rot(s.mx, s.my); const [nx, ny] = rot(s.nx, s.ny); return { ...s, mx, my, nx, ny }; });
  return { ...board, grid: { ...g, cells, seaCells, vertices, harborSlots } };
}

function tile(type, n, x, y) {
  cache[type] ??= uri(type);
  const s = 0.99, w = 2 * R * s, h = Math.sqrt(3) * R * s;
  return el('g', { transform: `translate(${f(x)} ${f(y)})` },
    el('clipPath', { id: `ut-${type}-${Math.round(x)}-${Math.round(y)}` }, el('polygon', { points: ptsAttr(hexPts(0, 0, R * s)) })),
    el('polygon', { points: ptsAttr(hexPts(1.5, 4, R * s)), fill: '#0b2235', opacity: 0.35 }),
    el('image', { href: cache[type], x: f(-w / 2), y: f(-h / 2), width: f(w), height: f(h), preserveAspectRatio: 'none', 'clip-path': `url(#ut-${type}-${Math.round(x)}-${Math.round(y)})` }),
    n ? el('g', { transform: 'translate(0 30) scale(0.82)' }, token(n)) : '',
    type === 'desert' ? el('g', { transform: 'translate(-18 -6)' }, robber()) : '');
}

export function renderUserTiles(board, refLen = null) {
  ORIENT.offset = 0;
  try {
    // Joint 1 sits on the bottom-left side, then clockwise to 6 on the bottom-right side.
    return renderSeaFrame(rotateBoard(board), refLen, { tile, edge: flatFrame, joints: frameJoints, harbor });
  } finally { ORIENT.offset = -30; }
}

const unit = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };

// Outer sea frame: a regular hexagon with flat top and bottom edges, points left and right,
// just big enough to leave a band of sea around the island. Clockwise from the right point.
function flatFrame(g, margin = 1.05 * R) {
  let a = 0;
  for (const c of g.cells) for (const p of hexPts(c.x * R, c.y * R, R * 1.13))
    for (let k = 0; k < 6; k++) {
      const ang = (Math.PI / 180) * (30 + 60 * k);
      a = Math.max(a, p[0] * Math.cos(ang) + p[1] * Math.sin(ang) + margin);
    }
  const rad = a / Math.cos(Math.PI / 6);
  return Array.from({ length: 6 }, (_, k) => { const ang = (Math.PI / 180) * 60 * k; return [rad * Math.cos(ang), rad * Math.sin(ang)]; });
}

// Joints: 1-1 on the left part of the bottom edge, 6-6 on its right part,
// 2 to 5 clockwise up the left side and over the top.
function frameJoints(edge, frac = 0.09) {
  const [C0, C1, C2, C3, C4, C5] = edge;
  const at = (from, to, fromEnd) => {
    const d = unit([to[0] - from[0], to[1] - from[1]]);
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]) * frac;
    const pt = fromEnd ? [to[0] - d[0] * L, to[1] - d[1] * L] : [from[0] + d[0] * L, from[1] + d[1] * L];
    return { pt, seam: [d[1], -d[0]], u: d, scale: 1 };
  };
  return [at(C1, C2, true), at(C2, C3, true), at(C3, C4, true), at(C4, C5, true), at(C5, C0, true), at(C1, C2, false)]
    .map((j, i) => ({ ...j, k: i + 1, kind: 'side' }));
}

// Harbor: two short piers from the two corners of the coastal edge and a little ship
// beyond them, with the trade ratio (and resource) on its sail.
function pierAt(b0, d, len = 0.78 * R, w = 9.5) {
  const t = [-d[1], d[0]];
  const e = [b0[0] + d[0] * len, b0[1] + d[1] * len];
  const P = [[b0[0] + t[0] * w, b0[1] + t[1] * w], [e[0] + t[0] * w, e[1] + t[1] * w], [e[0] - t[0] * w, e[1] - t[1] * w], [b0[0] - t[0] * w, b0[1] - t[1] * w]];
  const planks = Array.from({ length: 9 }, (_, k) => {
    const s = (k + 0.7) * len / 9.4;
    const c = [b0[0] + d[0] * s, b0[1] + d[1] * s];
    return el('line', { x1: f(c[0] + t[0] * w), y1: f(c[1] + t[1] * w), x2: f(c[0] - t[0] * w), y2: f(c[1] - t[1] * w), stroke: '#6e4522', 'stroke-width': 1.3, opacity: 0.85 });
  });
  const posts = [1, -1].map((s) => el('circle', { cx: f(e[0] + t[0] * w * s - d[0] * 2), cy: f(e[1] + t[1] * w * s - d[1] * 2), r: 3.6, fill: '#3e2614' }));
  return el('g', {},
    el('polygon', { points: ptsAttr(P), fill: '#06223a', opacity: 0.3, transform: 'translate(2 3)' }),
    el('polygon', { points: ptsAttr(P), fill: '#c89257', stroke: '#4a2d14', 'stroke-width': 1.4 }), planks, posts);
}

function ship(type) {
  const generic = type === 'generic';
  const color = generic ? '#3b2a1a' : RES_COLOR[type];
  return el('g', {},
    el('ellipse', { cx: 2, cy: 21, rx: 34, ry: 6, fill: '#e8f6ff', opacity: 0.35 }),
    el('path', { d: 'M-30,4L30,4Q26,19 0,20Q-25,19 -30,4Z', fill: '#8a5a32', stroke: '#3e2614', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }),
    el('path', { d: 'M-26,9L26,9', stroke: '#b98350', 'stroke-width': 1.6 }),
    el('line', { x1: 0, y1: 4, x2: 0, y2: -48, stroke: '#3e2614', 'stroke-width': 2.6, 'stroke-linecap': 'round' }),
    el('path', { d: 'M0,-48L12,-44L0,-40Z', fill: '#d8413a', stroke: '#3e2614', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }),
    el('path', { d: 'M-22,-38Q0,-43 22,-38L24,-2Q0,2 -24,-2Z', fill: '#f7eed6', stroke: '#6b4a2a', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
    generic
      ? txt({ y: -21, 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': 14, fill: '#2b2016' }, '?')
      : el('g', { transform: 'translate(0 -26) scale(0.8)' }, icon(type, color, '#f7eed6')),
    txt({ y: -6, 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': 13, fill: '#2b2016' }, generic ? '3 : 1' : '2 : 1'));
}

function harbor(slot, m, type, g) {
  const n = [slot.nx, slot.ny];
  const S = [m[0] + n[0] * 0.66 * R, m[1] + n[1] * 0.66 * R];
  const piers = [slot.v1, slot.v2].map((vi) => {
    const v = g.vertices[vi];
    return pierAt([v.x * R, v.y * R], n);
  });
  return { pier: el('g', {}, piers), badge: el('g', { transform: `translate(${f(S[0])} ${f(S[1] + 14)}) scale(0.9)` }, ship(type)) };
}

// ---- Copy of the real board in the user's photo (pointy-top frame, flat sides) ----
const PH = { cx: 897, cy: 890, r: 154 };
const PH_SEAMS = [ // [island corner in photo px, frame edge index]; edges clockwise from the top point
  [[360, 1289], 3], [[282, 620], 4], [[820, 221], 5], [[1434, 486], 0], [[1512, 1155], 1], [[974, 1559], 2]];
const PH_HARBORS = [
  [[667, 354], 'hills'], [[1127, 351], 'forest'], [[321, 553], 'generic'], [[1473, 553], 'generic'],
  [[321, 957], 'generic'], [[1473, 957], 'fields'], [[551, 1357], 'pasture'], [[897, 1559], 'generic'], [[1243, 1357], 'mountains']];

function centre(g) { const n = g.cells.length; return [g.cells.reduce((s, c) => s + c.x, 0) / n * R, g.cells.reduce((s, c) => s + c.y, 0) / n * R]; }
const fromPhoto = (g, [x, y]) => { const c = centre(g); return [c[0] + (x - PH.cx) / PH.r * R, c[1] + (y - PH.cy) / PH.r * R]; };
const nearestVertex = (g, p) => g.vertices.reduce((b, v) => { const d = Math.hypot(v.x * R - p[0], v.y * R - p[1]); return d < b.d ? { d, v } : b; }, { d: Infinity }).v;

function photoFrame(g) {
  const c = centre(g), rad = 4.92 * R / Math.cos(Math.PI / 6);
  return [-90, -30, 30, 90, 150, 210].map((a) => [c[0] + rad * Math.cos(a * Math.PI / 180), c[1] + rad * Math.sin(a * Math.PI / 180)]);
}
function photoJoints(g) {
  return (edge) => PH_SEAMS.map(([px, ei], i) => {
    const v = nearestVertex(g, fromPhoto(g, px)), T = [v.x * R, v.y * R];
    const A = edge[ei], Bp = edge[(ei + 1) % 6], d = unit([Bp[0] - A[0], Bp[1] - A[1]]);
    const t = (T[0] - A[0]) * d[0] + (T[1] - A[1]) * d[1];
    return { pt: [A[0] + d[0] * t, A[1] + d[1] * t], seam: [d[1], -d[0]], u: d, scale: 1, k: i + 1, kind: 'side', target: T };
  });
}
function photoHarbors(g) {
  const coastV = g.vertices.filter((v) => v.cells.length <= 2);
  return PH_HARBORS.map(([px, type]) => {
    const p = fromPhoto(g, px);
    let best = null;
    for (const a of coastV) for (const b of coastV) {
      if (a.id >= b.id || Math.abs(Math.hypot((a.x - b.x) * R, (a.y - b.y) * R) - R) > 2) continue;
      const m = [(a.x + b.x) / 2 * R, (a.y + b.y) / 2 * R], d = Math.hypot(m[0] - p[0], m[1] - p[1]);
      if (!best || d < best.d) best = { d, a, b, m };
    }
    const cell = g.cells.reduce((s, c) => { const d = Math.hypot(c.x * R - best.m[0], c.y * R - best.m[1]); return d < s.d ? { d, c } : s; }, { d: Infinity }).c;
    const n = unit([best.m[0] - cell.x * R, best.m[1] - cell.y * R]);
    return { slot: { v1: best.a.id, v2: best.b.id, nx: n[0], ny: n[1] }, m: best.m, type, err: best.d };
  });
}
// Harbor as in the photo: two wide piers set in from the edge's corners, square to the coast, ship just past them.
function photoHarbor(slot, m, type, g) {
  const n = [slot.nx, slot.ny];
  const S = [m[0] + n[0] * 0.72 * R, m[1] + n[1] * 0.72 * R];
  const piers = [slot.v1, slot.v2].map((vi) => {
    const v = g.vertices.find((x) => x.id === vi), a = [v.x * R, v.y * R];
    return pierAt([a[0] + (m[0] - a[0]) * 0.36, a[1] + (m[1] - a[1]) * 0.36], n, 0.56 * R, 12);
  });
  return { pier: el('g', {}, piers), badge: el('g', { transform: `translate(${f(S[0])} ${f(S[1])}) rotate(${SHIP_ROT}) translate(0 12) scale(0.9)` }, ship(type)) };
}
export function renderPhotoFrame(board) {
  ORIENT.offset = 0;
  try {
    const rb = rotateBoard(board);
    const hs = photoHarbors(rb.grid); console.error('harbor snap error px', hs.map((h) => h.err.toFixed(1)).join(' '));
    return renderSeaFrame(rb, null, { tile, edge: photoFrame, joints: photoJoints(rb.grid), harborList: () => hs, harbor: photoHarbor });
  } finally { ORIENT.offset = -30; }
}

// ---- Layout the user set on the canvas: seams at given angles from the centre ----
let CANVAS_SEAMS = [140, 198, 257, 319, 19, 76];
let SHIP_ROT = 0; // 1-1 .. 6-6, degrees clockwise from 3 o'clock
function canvasJoints(g) {
  const c = centre(g);
  const coast = g.vertices.filter((v) => v.cells.length <= 2).map((v) => [v.x * R, v.y * R]);
  return (edge) => CANVAS_SEAMS.map((deg, i) => {
    const r = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)];
    let hit = null, ei = 0;
    for (let k = 0; k < 6; k++) { // ray from the centre to the frame edge
      const A = edge[k], B = edge[(k + 1) % 6], e = [B[0] - A[0], B[1] - A[1]];
      const den = r[0] * e[1] - r[1] * e[0]; if (Math.abs(den) < 1e-9) continue;
      const w = [A[0] - c[0], A[1] - c[1]];
      const s = (w[0] * e[1] - w[1] * e[0]) / den, u = (w[0] * r[1] - w[1] * r[0]) / den;
      if (s > 0 && u >= 0 && u <= 1) { hit = [c[0] + r[0] * s, c[1] + r[1] * s]; ei = k; }
    }
    // cut square in from the edge to the island coast corner nearest that line
    const A = edge[ei], B = edge[(ei + 1) % 6], d = unit([B[0] - A[0], B[1] - A[1]]), inw = [-d[1], d[0]];
    const T = coast.reduce((b, q) => {
      const dx = q[0] - hit[0], dy = q[1] - hit[1], along = dx * inw[0] + dy * inw[1], side = Math.abs(dx * d[0] + dy * d[1]);
      const score = side + 0.15 * along;
      return along > 0 && score < b.score ? { score, q } : b;
    }, { score: Infinity }).q;
    return { pt: hit, outer: hit, seam: [d[1], -d[0]], u: d, scale: 1, k: i + 1, kind: 'side', target: T };
  });
}
export function renderCanvasLayout(board) {
  ORIENT.offset = 0;
  try {
    const rb = rotateBoard(board);
    const hs = photoHarbors(rb.grid);
    const js = canvasJoints(rb.grid);
    // how far each seam is from square to the frame edge
    const e = photoFrame(rb.grid);
    console.error(js(e).map((j) => { const s = unit([j.target[0] - j.outer[0], j.target[1] - j.outer[1]]); const dot = s[0] * j.u[0] + s[1] * j.u[1]; return (Math.asin(Math.min(1, Math.abs(dot))) * 180 / Math.PI).toFixed(1); }).join(' '), 'deg off square');
    return renderSeaFrame(rb, null, { tile, edge: photoFrame, joints: js, harborList: () => hs, harbor: photoHarbor });
  } finally { ORIENT.offset = -30; }
}

// ---- Border-only reference: final layout, whole board turned 30 degrees counter-clockwise ----
const photoHarborRef = { fn: photoHarbor };
export function renderBorderOnly(board) {
  ORIENT.offset = 0;
  CANVAS_SEAMS = [138, 198, 258, 318, 18, 78];
  SHIP_ROT = 30;
  try {
    const rb = rotateBoard(board), g = rb.grid;
    const hs = photoHarbors(g);
    const hole = (sw, fill, stroke) => g.cells.map((c) => el('polygon', { points: ptsAttr(hexPts(c.x * R, c.y * R, R)), fill, stroke, 'stroke-width': sw, 'stroke-linejoin': 'round' }));
    const tileHole = () => '';
    const out = renderSeaFrame(rb, null, { plain: true, textRot: 30, numSize: 20, seamWidth: 3, numFill: '#ffffff', tile: tileHole, edge: photoFrame, joints: canvasJoints(g), harborList: () => hs, harbor: (...a) => photoHarborRef.fn(...a) });
    const c = centre(g), rad = 4.92 * R / Math.cos(Math.PI / 6), ap = 4.92 * R, pad = 30;
    const d = g.cells.map((c) => 'M' + hexPts(c.x * R, c.y * R, R).map((p) => `${f(p[0])},${f(p[1])}`).join('L') + 'Z').join('');
    const island = el('path', { d, fill: '#0e3657', stroke: '#0e3657', 'stroke-width': 7, 'stroke-linejoin': 'round' }) + el('path', { d, fill: '#ffffff' });
    // piers and ships must sit above the white island, so draw the island first, then the frame art clipped? simpler: island under docks
    const inner = out.inner.replace('<!--ISLAND-->', '');
    const vb = [c[0] - rad - pad, c[1] - ap - pad, 2 * (rad + pad), 2 * (ap + pad)];
    return { vb, inner: `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#ffffff"/><g transform="rotate(-30 ${f(c[0])} ${f(c[1])})">${inner}<g id="island">${island}</g></g>`, island };
  } finally { ORIENT.offset = -30; CANVAS_SEAMS = [140, 198, 257, 319, 19, 76]; SHIP_ROT = 0; }
}

// Harbor with piers along the hex grid lines (as on the real board): each pier carries on the line of the
// tile's next edge through that corner, so it leans 30 degrees in toward the other pier.
function hexLineHarbor(slot, m, type, g) {
  const n = [slot.nx, slot.ny], c30 = Math.cos(Math.PI / 6), s30 = 0.5;
  const V = [slot.v1, slot.v2].map((vi) => { const v = g.vertices.find((x) => x.id === vi); return [v.x * R, v.y * R]; });
  const len = 0.5 * R, inset = 0.07;
  const piers = V.map((a, i) => {
    const o = V[1 - i], tt = unit([o[0] - a[0], o[1] - a[1]]);
    const d = unit([n[0] * c30 + tt[0] * s30, n[1] * c30 + tt[1] * s30]);
    return pierAt([a[0] + (o[0] - a[0]) * inset, a[1] + (o[1] - a[1]) * inset], d, len, 12);
  });
  // ship just past the pier tips, sized to its upright box in the final (turned) picture
  const a = -SHIP_ROT * Math.PI / 180, nf = [n[0] * Math.cos(a) - n[1] * Math.sin(a), n[0] * Math.sin(a) + n[1] * Math.cos(a)];
  const dist = len * c30 + 31 * (Math.abs(nf[0]) + Math.abs(nf[1])) * 0.92 + 4;
  const S = [m[0] + n[0] * dist, m[1] + n[1] * dist];
  return { pier: el('g', {}, piers), badge: el('g', { transform: `translate(${f(S[0])} ${f(S[1])}) rotate(${SHIP_ROT}) translate(0 12) scale(0.9)` }, ship(type)) };
}
export function renderBorderHexLines(board) {
  const orig = photoHarborRef.fn; photoHarborRef.fn = hexLineHarbor;
  try { return renderBorderOnly(board); } finally { photoHarborRef.fn = orig; }
}
