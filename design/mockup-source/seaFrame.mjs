// Tabletop board where the frame pieces ARE the sea, like the printed board:
// six wide sea pieces, each seam a straight cut from the outer edge in to a
// notch of the island coast, with a puzzle tab and the matching numbers.
import { el, txt, f, R, hexPts, ptsAttr, polyPath, offset, sideJoints } from './lib.mjs';
import { icon } from './icons.mjs';
import { boardA, RES_COLOR } from './boardA.mjs';

const unit = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };

// Island corners where exactly two land hexes meet: the notches of the coast.
function coastNotches(g) {
  const count = new Map();
  for (const c of g.cells) for (const p of hexPts(c.x * R, c.y * R, R)) {
    const key = `${Math.round(p[0])},${Math.round(p[1])}`;
    const e = count.get(key) || { p, n: 0 }; e.n++; count.set(key, e);
  }
  return [...count.values()].filter((e) => e.n <= 2).map((e) => e.p);
}

export function renderSeaFrame(board, refLen = null, opts = {}) {
  const B = boardA(board, refLen);
  const g = board.grid;
  const edge = opts.edge ? opts.edge(g) : B.outer;
  const notches = coastNotches(g);
  const { joints } = opts.joints ? { joints: opts.joints(edge) } : sideJoints(edge, refLen, 0.14, opts.startScore || null);

  // Each seam: pick the notch closest to the inward line from the joint, then cut
  // straight from that notch out to the edge, square to the edge.
  const seams = joints.map((j) => {
    const inward = [-j.seam[0], -j.seam[1]];
    const cand = notches.map((q) => {
      const dx = q[0] - j.pt[0], dy = q[1] - j.pt[1];
      return { q, along: dx * inward[0] + dy * inward[1], side: dx * j.u[0] + dy * j.u[1] };
    }).filter((c) => c.along > 0 && Math.abs(c.side) < 1.2 * R);
    const front = Math.min(...cand.map((c) => c.along));
    let best = null, bestScore = Infinity;
    for (const c of cand) {
      const score = Math.abs(c.side) + 1.5 * (c.along - front);
      if (score < bestScore) { bestScore = score; best = c.q; }
    }
    const Q = j.target || best;
    const t = (Q[0] - j.pt[0]) * j.u[0] + (Q[1] - j.pt[1]) * j.u[1];
    const P = j.outer || [j.pt[0] + j.u[0] * t, j.pt[1] + j.u[1] * t];
    return { P, Q, k: j.k, kind: j.kind };
  });

  const seamMarks = seams.map(({ P, Q, k, kind }) => {
    const s = unit([Q[0] - P[0], Q[1] - P[1]]);
    let nrm = [-s[1], s[0]];
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
    const K = [P[0] + s[0] * L * 0.42, P[1] + s[1] * L * 0.42];
    const neck = 9, kr = 15, h = Math.sqrt(kr * kr - neck * neck);
    const A = [K[0] - s[0] * neck, K[1] - s[1] * neck], Bp = [K[0] + s[0] * neck, K[1] + s[1] * neck];
    const sweep = (s[0] * nrm[1] - s[1] * nrm[0]) > 0 ? 0 : 1;
    const d = `M${f(P[0])},${f(P[1])}L${f(A[0])},${f(A[1])}A${kr},${kr} 0 1 ${sweep} ${f(Bp[0])},${f(Bp[1])}L${f(Q[0])},${f(Q[1])}`;
    const kc = [K[0] + nrm[0] * (h + 1), K[1] + nrm[1] * (h + 1)];
    const oc = [K[0] - nrm[0] * 15, K[1] - nrm[1] * 15];
    const num = (c) => txt({ x: f(c[0]), y: f(c[1] + (opts.numSize || 15) * 0.3), 'text-anchor': 'middle', 'font-family': 'Caladea', 'font-weight': 700, 'font-size': opts.numSize || 15, fill: opts.numFill || '#0f3a5e', opacity: 0.9, ...(opts.textRot ? { transform: `rotate(${opts.textRot} ${f(c[0])} ${f(c[1])})` } : {}) }, k);
    return el('g', {},
      el('path', { d, fill: 'none', stroke: '#cbe9f7', 'stroke-width': 1.4, opacity: 0.45, transform: 'translate(1.2 1.2)' }),
      el('path', { d, fill: 'none', stroke: '#0b3354', 'stroke-width': opts.seamWidth || 2.2, opacity: 0.8, 'stroke-linejoin': 'round' }),
      kind === 'insert' ? '' : [num(kc), num(oc)],
      kind === 'insert' ? num(kc) : '');
  });

  // Harbors: a short pier from the coast out to a badge in the sea.
  const docks = opts.harborList ? opts.harborList(g).map(({ slot, m, type }) => opts.harbor(slot, m, type, g)) : opts.harbor ? B.harborAt.map(({ slot, m }, i) => opts.harbor(slot, m, board.harbors[i], g)) : B.harborAt.map(({ slot, m }, i) => {
    const type = board.harbors[i];
    const generic = type === 'generic';
    const n = [slot.nx, slot.ny], t = [-n[1], n[0]];
    let hit = [m[0] + n[0] * 0.62 * R, m[1] + n[1] * 0.62 * R];
    const ca = [m[0] + t[0] * 9, m[1] + t[1] * 9], cb = [m[0] - t[0] * 9, m[1] - t[1] * 9];
    const ea = [hit[0] + t[0] * 7, hit[1] + t[1] * 7], eb = [hit[0] - t[0] * 7, hit[1] - t[1] * 7];
    const pier = [ca, cb, eb, ea];
    const len = Math.hypot(hit[0] - m[0], hit[1] - m[1]);
    const planks = Array.from({ length: Math.floor(len / 9) }, (_, k) => {
      const q = (k + 0.5) * 9 / len;
      const p1 = [ca[0] + (ea[0] - ca[0]) * q, ca[1] + (ea[1] - ca[1]) * q], p2 = [cb[0] + (eb[0] - cb[0]) * q, cb[1] + (eb[1] - cb[1]) * q];
      return el('line', { x1: f(p1[0]), y1: f(p1[1]), x2: f(p2[0]), y2: f(p2[1]), stroke: '#7a4f27', 'stroke-width': 1, opacity: 0.7 });
    });
    const color = generic ? '#3b2a1a' : RES_COLOR[type];
    return {
      pier: el('g', {}, el('polygon', { points: ptsAttr(pier), fill: '#000', opacity: 0.25, transform: 'translate(2 4)' }), el('polygon', { points: ptsAttr(pier), fill: '#c49058', stroke: '#5a3a1e', 'stroke-width': 1.5 }), planks),
      badge: el('g', { transform: `translate(${f(hit[0])} ${f(hit[1])})` },
        el('circle', { cx: 1.5, cy: 3, r: 27, fill: '#06223a', opacity: 0.4, filter: 'url(#a-soft)' }),
        el('circle', { r: 27, fill: opts.cute ? '#fffaf0' : 'url(#a-disc)', stroke: opts.cute ? '#2d2940' : '#5a3a1e', 'stroke-width': opts.cute ? 3.5 : 2.2 }),
        el('circle', { r: 22.5, fill: 'none', stroke: color, 'stroke-width': 2, opacity: 0.85 }),
        el('g', { transform: 'translate(0 -6) scale(0.9)' }, icon(generic ? 'ship' : type, color, '#f6e7c1')),
        txt({ y: 17, 'text-anchor': 'middle', 'font-family': opts.cute ? 'Inter Display' : 'Caladea', 'font-weight': opts.cute ? 800 : 700, 'font-size': 12, fill: '#2b2016' }, generic ? '3 : 1' : '2 : 1')),
    };
  });

  const sea = [
    el('path', { d: polyPath(edge), fill: '#000', opacity: 0.55, filter: 'url(#a-blur14)', transform: 'translate(0 14)' }),
    el('path', { d: polyPath(edge), fill: 'url(#a-sea)' }),
    el('path', { d: polyPath(edge), fill: 'url(#a-waves)' }),
    el('path', { d: polyPath(offset(B.core ?? edge, 0) ), fill: 'none' }),
    el('path', { d: polyPath(edge), fill: 'none', stroke: '#0e3657', 'stroke-width': 3 }),
    el('path', { d: polyPath(offset(edge, -3)), fill: 'none', stroke: '#9fd3ec', 'stroke-width': 1.2, opacity: 0.45 })];
  const tiles = opts.tile ? g.cells.map((c, i) => opts.tile(board.terrains[i], board.numbers[i], c.x * R, c.y * R)) : B.tiles;
  let vb = B.vb, table = B.table;
  if (opts.edge) {
    const xs = edge.map((p) => p[0]), ys = edge.map((p) => p[1]), pad = 40;
    vb = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
    table = el('rect', { x: vb[0], y: vb[1], width: vb[2], height: vb[3], fill: 'url(#a-table)' });
  }
  const body = [opts.plain ? '' : table, sea, seamMarks, opts.plain ? '' : B.coast, docks.map((d) => d.pier), tiles, docks.map((d) => d.badge)];
  return { vb, inner: B.defs + (opts.defs || '') + body.flat(Infinity).join(''), sideLen: Math.hypot(edge[1][0] - edge[0][0], edge[1][1] - edge[0][1]) };
}
