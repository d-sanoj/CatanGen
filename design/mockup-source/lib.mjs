// Shared helpers for the design mockups (scratch only).
export const R = 100;
export const f = (n) => Number(n.toFixed(2));
export const el = (tag, attrs = {}, ...kids) => {
  const a = Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ` ${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
  const body = kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false).join('');
  return body ? `<${tag}${a}>${body}</${tag}>` : `<${tag}${a}/>`;
};
export const txt = (attrs, text) => `<text${Object.entries(attrs).map(([k, v]) => ` ${k}="${v}"`).join('')}>${String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
// Tile orientation: -30 gives pointy-top hexes, 0 gives flat-top hexes.
export const ORIENT = { offset: -30 };
export const hexPts = (cx, cy, r) => Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 180) * (60 * i + ORIENT.offset);
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
export const ptsAttr = (pts) => pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
export const roundedPath = (pts, rad) => {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[(i - 1 + n) % n], c = pts[i], q = pts[(i + 1) % n];
    const v1 = [p[0] - c[0], p[1] - c[1]], v2 = [q[0] - c[0], q[1] - c[1]];
    const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2);
    const a = [c[0] + v1[0] / l1 * rad, c[1] + v1[1] / l1 * rad];
    const b = [c[0] + v2[0] / l2 * rad, c[1] + v2[1] / l2 * rad];
    d += `${i ? 'L' : 'M'}${f(a[0])},${f(a[1])}Q${f(c[0])},${f(c[1])} ${f(b[0])},${f(b[1])}`;
  }
  return `${d}Z`;
};
export const polyPath = (pts) => `M${pts.map(([x, y]) => `${f(x)},${f(y)}`).join('L')}Z`;
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = (list) => { const out = []; for (const p of list) { while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 1e-6) out.pop(); out.push(p); } out.pop(); return out; };
  let h = [...build(pts), ...build([...pts].reverse())];
  const area = h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  if (area < 0) h = h.reverse();
  return h;
}
export function offset(poly, d) {
  const n = poly.length;
  const lines = poly.map((p, i) => {
    const q = poly[(i + 1) % n];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const nx = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len;
    return { p: [p[0] + nx * d, p[1] + ny * d], dir: [(q[0] - p[0]) / len, (q[1] - p[1]) / len] };
  });
  return lines.map((l1, i) => {
    const l0 = lines[(i - 1 + n) % n];
    const det = l0.dir[0] * l1.dir[1] - l0.dir[1] * l1.dir[0];
    const t = ((l1.p[0] - l0.p[0]) * l1.dir[1] - (l1.p[1] - l0.p[1]) * l1.dir[0]) / det;
    return [l0.p[0] + l0.dir[0] * t, l0.p[1] + l0.dir[1] * t];
  });
}
// First hit of a ray (origin o, direction d) with a polygon's edges.
export function rayHit(o, d, poly) {
  let best = Infinity;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const e = [q[0] - p[0], q[1] - p[1]];
    const det = d[0] * -e[1] - d[1] * -e[0];
    if (Math.abs(det) < 1e-9) return;
    const w = [p[0] - o[0], p[1] - o[1]];
    const t = (w[0] * -e[1] - w[1] * -e[0]) / det;
    const s = (d[0] * w[1] - d[1] * w[0]) / det;
    if (t > 0 && s >= 0 && s <= 1) best = Math.min(best, t);
  });
  return [o[0] + d[0] * best, o[1] + d[1] * best];
}
// Joint per hull side (offset polygon `mid`), placed away from the given anchor points.
export function joints(mid, anchors) {
  const n = mid.length;
  const list = mid.map((p, i) => {
    const q = mid[(i + 1) % n];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
    let best = null;
    for (let t = 0.2; t <= 0.801; t += 0.025) {
      const pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const dist = Math.min(...anchors.map((a) => Math.hypot(a[0] - pt[0], a[1] - pt[1])));
      const score = Math.min(dist, 110) - Math.abs(t - 0.5) * 40;
      if (!best || score > best.score) best = { score, pt, u, nrm: [u[1], -u[0]] };
    }
    return best;
  });
  // number clockwise starting from the topmost joint
  const start = list.reduce((bi, j, i) => (j.pt[1] < list[bi].pt[1] ? i : bi), 0);
  return list.map((_, i) => list[(start + i) % n]);
}

// Keep only the long sides of a hull, so the frame is a clean hexagon.
export function hexCore(h) {
  const n = h.length;
  const sides = h.map((p, i) => { const q = h[(i + 1) % n]; return { p, q, len: Math.hypot(q[0] - p[0], q[1] - p[1]) }; });
  const max = Math.max(...sides.map((s) => s.len));
  const keep = sides.filter((s) => s.len >= 0.6 * max);
  if (keep.length === n) return h;
  return keep.map((s1, i) => {
    const s0 = keep[(i - 1 + keep.length) % keep.length];
    const d0 = [s0.q[0] - s0.p[0], s0.q[1] - s0.p[1]], d1 = [s1.q[0] - s1.p[0], s1.q[1] - s1.p[1]];
    const det = d0[0] * d1[1] - d0[1] * d1[0];
    const t = ((s1.p[0] - s0.p[0]) * d1[1] - (s1.p[1] - s0.p[1]) * d1[0]) / det;
    return [s0.p[0] + d0[0] * t, s0.p[1] + d0[1] * t];
  });
}

// Joints at the hexagon's corners, numbered 1-6 clockwise from the top-left corner.
// With refLen, a side longer than refLen gets an extra piece inserted after its
// starting corner; that piece repeats the corner's number at both ends.
export function cornerJoints(poly, refLen = null) {
  const n = poly.length;
  const unit = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
  const start = poly.reduce((bi, p, i) => (p[1] < poly[bi][1] - 1 || (Math.abs(p[1] - poly[bi][1]) <= 1 && p[0] < poly[bi][0]) ? i : bi), 0);
  const joints = [], inserts = [];
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    const c = poly[i], prev = poly[(i - 1 + n) % n], next = poly[(i + 1) % n];
    const d0 = unit([c[0] - prev[0], c[1] - prev[1]]), d1 = unit([next[0] - c[0], next[1] - c[1]]);
    const n0 = [d0[1], -d0[0]], n1 = [d1[1], -d1[0]];
    const seam = unit([n0[0] + n1[0], n0[1] + n1[1]]);
    let u = [-seam[1], seam[0]];
    if (u[0] * d1[0] + u[1] * d1[1] < 0) u = [-u[0], -u[1]];
    joints.push({ pt: c, seam, u, scale: 1 / (n0[0] * seam[0] + n0[1] * seam[1]), k: k + 1, kind: 'corner' });
    const len = Math.hypot(next[0] - c[0], next[1] - c[1]);
    if (refLen && len - refLen > 0.35 * refLen) {
      const extra = len - refLen;
      const pt = [c[0] + d1[0] * extra, c[1] + d1[1] * extra];
      joints.push({ pt, seam: n1, u: d1, scale: 1, k: k + 1, kind: 'insert' });
      inserts.push({ from: c, to: pt, dir: d1, k: k + 1 });
    }
  }
  return { joints, inserts };
}

// Joints the way the printed frame has them: one seam per side, a short way
// before each corner (going clockwise), so every piece covers about one side.
// For a longer side (5-6 players) an extra piece sits right behind that seam.
export function sideJoints(poly, refLen = null, frac = 0.14, startScore = null) {
  const n = poly.length;
  const unit = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
  // Joint 1 sits at the bottom-left corner, then clockwise to 6 at the bottom-right.
  const start = startScore ? poly.reduce((bi, p, i) => (startScore(p) > startScore(poly[bi]) ? i : bi), 0) : poly.reduce((bi, p, i) => (p[1] > poly[bi][1] + 1 || (Math.abs(p[1] - poly[bi][1]) <= 1 && p[0] < poly[bi][0]) ? i : bi), 0);
  const base = refLen ?? Math.hypot(poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]);
  const off = frac * base;
  const joints = [], inserts = [];
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    const c = poly[i], prev = poly[(i - 1 + n) % n];
    const dIn = unit([c[0] - prev[0], c[1] - prev[1]]);
    const n0 = [dIn[1], -dIn[0]];
    const pt = [c[0] - dIn[0] * off, c[1] - dIn[1] * off];
    joints.push({ pt, seam: n0, u: dIn, scale: 1, k: k + 1, kind: 'side' });
    const len = Math.hypot(c[0] - prev[0], c[1] - prev[1]);
    if (refLen && len - refLen > 0.2 * refLen) {
      const extra = len - refLen;
      const q = [pt[0] - dIn[0] * extra, pt[1] - dIn[1] * extra];
      joints.push({ pt: q, seam: n0, u: dIn, scale: 1, k: '+', kind: 'insert' });
      inserts.push({ from: q, to: pt, dir: dIn, k: k + 1 });
    }
  }
  return { joints, inserts };
}
