/**
 * "Deal the deck", played by a sheep dealer seen from above (see dealerRig.js).
 *
 * New board: the hoof brushes the numbers and robber off onto the sea, sweeps the
 * tiles into the pile in its other hoof, shuffles the pile and deals the new tiles
 * out one by one. Then it picks up the scattered numbers and the robber in random
 * order and sets each on its spot, the robber on the desert.
 * Shuffle resources: the same, but the desert and robber stay put.
 * Shuffle numbers: the numbers are brushed off and put back; tiles stay.
 * Reveal: the hoof taps a hidden number and it flips like a coin; revealing several
 * is one sweep that flips them in a wave.
 *
 * Pushed-off numbers lie at random angles, some face up and some face down. While a
 * number is set down it flips to show its value, or lands showing "?" when numbers
 * are hidden. (With numbers hidden, every pushed-off number lies face down too, so
 * nothing gives away where a number ends up.)
 *
 * The new board is already in the DOM when this runs, so the app's state, tests and
 * exports never wait on it, and cancelling simply drops every animation, leaving the
 * finished board. The motion is worked out in advance and played with the Web
 * Animations API: each moving element gets one keyframe list sampled 40 times a
 * second. CSS transforms replace a group's own transform attribute while they run,
 * so every keyframe carries the full position. Without element.animate (old
 * browsers, jsdom) nothing moves; with reduced motion the board just fades in.
 */
import {
  U, add, armTurn, buildDealer, clamp, dist, easeBack, easeIn, easeInOut, easeOut,
  lerp, makeRig, mul, pt, scatterSpots, sub, unit,
} from './dealerRig.js?v=202612170556';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STEP = 0.025; // seconds between samples
const LIFT = 1.12; // tiles look this much bigger in the hoof and the pile

/** Seconds. Bigger boards deal and place faster so the whole show stays about the same length. */
export const DEAL_TIMING = Object.freeze({
  enter: [0.35, 0.95], // the dealer leans in from the bottom edge
  sweep: 1.3, // brushing the numbers off
  fly: 0.42, // one number sliding off onto the sea
  gather: 1.35, // sweeping the tiles into the pile
  gatherFly: 0.36, // one tile sliding into the pile
  shuffle: 0.45, // the pile is shuffled in the holding hoof
  deal: 0.155, // one tile dealt (at most 3 s for the whole board)
  dealAll: 3,
  place: 0.28, // one number picked up and set down (at most 5.4 s for all)
  placeAll: 5.4,
  tap: 0.5, // tapping a hidden number
  wave: 0.95, // the reveal-all sweep
  leave: 0.52, // the dealer leans back out
});

// ---------------------------------------------------------------- reading the board

/** "translate(12.5 -40)" -> { x: 12.5, y: -40 } */
const positionOf = (el) => {
  const match = /translate\(\s*([-\d.e]+)[ ,]+([-\d.e]+)\s*\)/.exec(el.getAttribute('transform') ?? '');
  return match ? pt(Number(match[1]), Number(match[2])) : pt(0, 0);
};

function viewOf(svg) {
  const [x, y, width, height] = (svg.getAttribute('viewBox') ?? '0 0 0 0').split(/[\s,]+/).map(Number);
  return { x, y, width, height };
}

function landOf(svg) {
  const centres = [...svg.querySelectorAll('.tiles .tile')].map(positionOf);
  if (!centres.length) return null;
  const xs = centres.map((c) => c.x);
  return { centres, cx: (Math.min(...xs) + Math.max(...xs)) / 2, bottom: Math.max(...centres.map((c) => c.y)) + 100 };
}

const tokensOf = (svg) => [...(svg?.querySelectorAll('.tokens .token') ?? [])].map((el) => ({
  el,
  index: Number(el.dataset.index),
  value: el.querySelector('.token__number')?.textContent ?? '',
  hidden: el.classList.contains('is-hidden'),
  ...positionOf(el),
}));

const robbersOf = (svg) => [...(svg?.querySelectorAll('.robbers use') ?? [])].map((el) => ({ el, ...positionOf(el) }));

const tilesOf = (svg) => [...(svg?.querySelectorAll('.tiles .tile') ?? [])].map((el) => ({
  el, desert: el.classList.contains('tile--desert'), ...positionOf(el),
}));

/** Rows of points, top to bottom. */
const rowsOf = (points) => {
  const rows = new Map();
  points.forEach((p) => {
    const key = Math.round(p.y / 10);
    rows.set(key, [...(rows.get(key) ?? []), p]);
  });
  return [...rows.keys()].sort((a, b) => a - b).map((key) => rows.get(key).sort((a, b) => a.x - b.x));
};

/** Left to right, then right to left on the next row, like reading back and forth. */
const snake = (points) => rowsOf(points).flatMap((row, k) => (k % 2 ? row.reverse() : row));

/** A path that brushes along every row of points. */
const rowSweep = (points, pad = 55 * U) => rowsOf(points).flatMap((row, k) => {
  const { y } = row[0];
  const ends = [pt(row[0].x - pad, y), pt(row.at(-1).x + pad, y)];
  return k % 2 ? ends.reverse() : ends;
});

/** Give each piece a spot so they all fan straight outwards. */
function matchByAngle(items, spots, centre) {
  const angle = (p) => Math.atan2(p.y - centre.y, p.x - centre.x);
  const a = items.map((_, k) => k).sort((i, j) => angle(items[i]) - angle(items[j]));
  const b = spots.map((_, k) => k).sort((i, j) => angle(spots[i]) - angle(spots[j]));
  let best = null;
  for (let rot = 0; rot < b.length; rot += 1) {
    let cost = 0;
    a.forEach((item, j) => { cost += dist(items[item], spots[b[(j + rot) % b.length]]); });
    if (!best || cost < best.cost) best = { cost, rot };
  }
  const out = new Map();
  a.forEach((item, j) => out.set(item, spots[b[(j + (best?.rot ?? 0)) % b.length]]));
  return out;
}

const shuffled = (list, rnd) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// ---------------------------------------------------------------- what the hoof does

const isPoint = (p) => typeof p === 'object' && p !== null;
const at = (c, p) => (p === 'stack' ? c.stack : p === 'rest' ? c.rest : p);

function act(t0, t1, fields) {
  return { t0, t1, start: 'rest', end: 'rest', p: (t) => clamp((t - t0) / (t1 - t0)), ...fields };
}

const hold = (t0, t1, spot, focus = spot) => act(t0, t1, {
  start: spot, end: spot, focus: () => focus,
  grip: (t, c) => ({ grip: at(c, spot), pose: 'open' }),
});

const move = (t0, t1, from, to, focus = isPoint(to) ? to : from) => {
  const a = act(t0, t1, { start: from, end: to, focus: () => focus });
  a.grip = (t, c) => ({ grip: lerp(at(c, from), at(c, to), easeInOut(a.p(t))), pose: 'open' });
  return a;
};

/** Take the top tile off the pile and set it on `target`. */
function deal(t0, t1, from, target) {
  const a = act(t0, t1, { start: from, end: target, focus: () => target });
  a.liftAt = t0 + 0.3 * (t1 - t0);
  a.dropAt = t0 + 0.85 * (t1 - t0);
  a.carry = (t, c) => {
    const q = easeInOut(clamp((a.p(t) - 0.3) / 0.55));
    const p = lerp(c.stack, target, q);
    return pt(p.x, p.y - Math.sin(Math.PI * q) * 22 * U);
  };
  a.grip = (t, c) => {
    const p = a.p(t);
    let centre;
    let pose = 'pinch';
    if (p < 0.3) {
      centre = lerp(at(c, from), c.stack, easeInOut(p / 0.3));
      if (p < 0.24) pose = 'open';
    } else if (p < 0.85) {
      centre = a.carry(t, c);
    } else {
      centre = pt(target.x, target.y - ((p - 0.85) / 0.15) * 12 * U);
      pose = 'open';
    }
    return { grip: sub(centre, mul(unit(sub(centre, c.shoulder)), 30 * U)), pose };
  };
  return a;
}

/** Pinch a piece lying at `src` and set it down at `dst`. */
function pickPlace(t0, t1, from, src, dst, kind) {
  const PICK = 0.4;
  const DROP = 0.84;
  const a = act(t0, t1, { start: from, end: dst });
  a.pickAt = t0 + PICK * (t1 - t0);
  a.dropAt = t0 + DROP * (t1 - t0);
  a.focus = (t) => (t < a.pickAt ? src : dst);
  const holdOff = (centre, c) => (kind === 'robber'
    ? add(centre, pt(0, 16 * U))
    : sub(centre, mul(unit(sub(centre, c.shoulder)), 12 * U)));
  a.carry = (t) => {
    const q = easeInOut(clamp((a.p(t) - PICK) / (DROP - PICK)));
    const p = lerp(src, dst, q);
    return { ...pt(p.x, p.y - Math.sin(Math.PI * q) * 26 * U), q };
  };
  a.grip = (t, c) => {
    const p = a.p(t);
    if (p < PICK) {
      const q = p / PICK;
      let g = lerp(at(c, from), holdOff(src, c), easeInOut(clamp(q / 0.85)));
      if (q > 0.85) g = pt(g.x, g.y + 5 * U * Math.sin((Math.PI * (q - 0.85)) / 0.15)); // a little press to pinch
      return { grip: g, pose: q < 0.8 ? 'open' : 'pinch' };
    }
    if (p < DROP) return { grip: holdOff(a.carry(t), c), pose: 'pinch' };
    const g = holdOff(dst, c);
    return { grip: pt(g.x, g.y - ((p - DROP) / (1 - DROP)) * 14 * U), pose: 'open' };
  };
  return a;
}

/** Tap a hidden number so it flips. */
function tap(t0, t1, from, target) {
  const a = act(t0, t1, { start: from, end: target, focus: () => target });
  a.hitAt = t0 + 0.62 * (t1 - t0);
  a.grip = (t, c) => {
    const p = a.p(t);
    const low = pt(target.x, target.y + 14 * U);
    if (p < 0.55) return { grip: lerp(at(c, from), low, easeInOut(p / 0.55)), pose: 'pinch' };
    const press = Math.sin(Math.PI * clamp((p - 0.55) / 0.3));
    return { grip: pt(target.x, target.y + (14 - 16 * press) * U), pose: 'pinch' };
  };
  return a;
}

/** The open hoof brushing along a path at an even speed. */
function sweep(t0, t1, points) {
  const lengths = [0];
  points.slice(1).forEach((p, k) => lengths.push(lengths[k] + dist(points[k], p)));
  const along = (u) => {
    const s = clamp(u) * lengths.at(-1);
    for (let j = 0; j < points.length - 1; j += 1) {
      if (s <= lengths[j + 1] || j === points.length - 2) {
        return lerp(points[j], points[j + 1], clamp((s - lengths[j]) / Math.max(1e-6, lengths[j + 1] - lengths[j])));
      }
    }
    return points[0];
  };
  const a = act(t0, t1, { start: points[0], end: points.at(-1) });
  a.focus = (t) => along(a.p(t));
  a.grip = (t) => ({ grip: add(along(a.p(t)), pt(0, 18 * U)), pose: 'open' });
  /** When the hoof passes closest to `p`. */
  a.passAt = (p) => {
    let best = Infinity;
    let when = t0;
    for (let k = 0; k <= 400; k += 1) {
      const d = dist(along(k / 400), p);
      if (d < best) { best = d; when = t0 + ((t1 - t0) * k) / 400; }
    }
    return when;
  };
  return a;
}

/** The whole performance: the acts in order, and the dealer leaning in and out. */
function timeline(rig, acts, end) {
  const T = DEAL_TIMING;
  acts.sort((a, b) => a.t0 - b.t0);
  const out = [end + 0.08, end + T.leave + 0.08];
  const actAt = (t) => acts.reduce((cur, a) => (a.t0 <= t ? a : cur), acts[0]);
  const focusAt = (t) => {
    const a = actAt(t);
    const f = a.focus(t < a.t0 ? a.t0 : Math.min(t, a.t1));
    return isPoint(f) ? f : rig.restGrip;
  };
  const leanAt = (t) => {
    const leans = Array.from({ length: 7 }, (_, k) => rig.leanFor(focusAt(t - k * 0.035)));
    return mul(leans.reduce((s, l) => add(s, l), pt(0, 0)), 1 / leans.length);
  };
  const bodyAt = (t, lean) => {
    if (t < T.enter[0] || t >= out[1]) return null;
    if (t < T.enter[1]) {
      // Eases to a stop without overshooting, so the dealer never pops past where it rests.
      const p = easeOut(clamp((t - T.enter[0]) / (T.enter[1] - T.enter[0])));
      return add(lerp(rig.hidden, rig.rest, p), mul(lean, Math.min(1, p)));
    }
    if (t < out[0]) return add(rig.rest, lean);
    return lerp(add(rig.rest, lean), rig.hidden, easeIn(clamp((t - out[0]) / (out[1] - out[0]))));
  };
  return {
    acts,
    end: out[1],
    /** The dealer at time t, or null while out of sight. */
    frame(t) {
      const lean = leanAt(t);
      const body = bodyAt(t, lean);
      if (!body) return null;
      const c = rig.ctx(body);
      if (t >= out[0]) {
        const last = acts.at(-1);
        const from = add(at(c, last.end), sub(body, add(rig.rest, lean)));
        return { c, grip: lerp(from, c.rest, easeOut(clamp((t - out[0]) / (out[1] - out[0])))), pose: 'open' };
      }
      const a = actAt(t);
      if (t < a.t0) return { c, grip: c.rest, pose: 'pinch' };
      return { c, ...a.grip(Math.min(t, a.t1), c) };
    },
  };
}

// ---------------------------------------------------------------- pieces

/**
 * A piece is shown by two elements: one on the board and, while the hoof holds it or
 * it sits in the pile, a copy drawn with the dealer so it passes over the body and
 * under (tiles) or over (numbers, robber) the dealing arm.
 * `state(t, frame)` says where it is: { x, y, turn, scale, face, layer }, where
 * layer is 'board', 'lift' or 'none' and face runs from 0 (face down) to 1 (face up).
 */
const piece = (boardEl, liftLayer, state, faces = false) => ({ boardEl, liftLayer, state, faces });

/** Events on a number or robber, played in time order. */
function track(events) {
  events.sort((a, b) => a.t - b.t);
  return (t, frame) => events.reduce((cur, ev) => (ev.t <= t ? ev : cur), events[0]).at(t, frame);
}

const lying = (t, p, turn, face) => ({ t, at: () => ({ x: p.x, y: p.y, turn, scale: 1, face, layer: 'board' }) });

function flyOff(t, from, to, turn0, turn1, face0, face1, dur) {
  return {
    t,
    at(now) {
      const q = clamp((now - t) / dur);
      const qe = easeInOut(q);
      const p = lerp(from, to, qe);
      const lift = Math.sin(Math.PI * q);
      return {
        x: p.x, y: p.y - lift * 34 * U, turn: turn0 + (turn1 - turn0) * qe, scale: 1 + 0.2 * lift,
        face: face0 + (face1 - face0) * clamp(q * 1.6), layer: 'board',
      };
    },
  };
}

function carried(placeAct, turn, face, scale, turnEase) {
  return {
    t: placeAct.pickAt,
    at(now) {
      const { x, y, q } = placeAct.carry(now);
      return { x, y, turn: turn * (1 - turnEase(q)), scale, face, layer: 'lift' };
    },
  };
}

function landing(t, p, face0, face1, from, bounce, dur) {
  return {
    t,
    at(now) {
      const dp = clamp((now - t) / dur);
      const face = face0 === face1 ? face1 : face0 + (face1 - face0) * clamp((now - t - 0.02) / 0.26);
      return { x: p.x, y: p.y, turn: 0, scale: dp < 1 ? from + (1 - from) * easeBack(dp, bounce) : 1, face, layer: 'board' };
    },
  };
}

// ---------------------------------------------------------------- the three shows

/**
 * Numbers (and, for a new board, the robbers) are brushed off onto the sea, then
 * picked up in random order and set down by `place`.
 */
function brushOff(env, startAt, { robbers }) {
  const { rig, land, view, rnd, oldSvg, svg } = env;
  const T = DEAL_TIMING;
  const fresh = tokensOf(svg);
  const old = tokensOf(oldSvg);
  // The same number tokens move: each new token starts where the old token with its value was.
  const unused = [...old];
  const pairs = fresh.map((token) => {
    let k = unused.findIndex((o) => o.value === token.value);
    if (k < 0) k = unused.length ? 0 : -1;
    const was = k >= 0 ? unused.splice(k, 1)[0] : null;
    return { token, from: was ? pt(was.x, was.y) : pt(token.x, token.y), wasHidden: was ? was.hidden : token.hidden };
  });
  const oldRobbers = robbersOf(oldSvg);
  const robberPairs = robbers
    ? robbersOf(svg).map((robber, k) => {
      const was = oldRobbers[k];
      return { robber, from: was ? pt(was.x, was.y) : pt(robber.x, robber.y) };
    })
    : [];

  const sweepPoints = [...pairs.map((p) => p.from), ...robberPairs.map((p) => pt(p.from.x, p.from.y + 4))];
  const brush = sweep(startAt + 0.05, startAt + 0.05 + T.sweep, rowSweep(sweepPoints.length ? sweepPoints : land.centres));
  const acts = [move(startAt - 0.6, brush.t0, 'rest', brush.start), brush];
  const spots = scatterSpots(sweepPoints.length, land, view, rig, rnd);
  const spotOf = matchByAngle(sweepPoints, spots, pt(land.cx, land.bottom - 250));

  const items = [];
  pairs.forEach((pair, k) => {
    // Some land face up, some face down; with numbers hidden, all face down.
    const lieFace = pair.token.hidden ? 0 : (rnd() < 0.5 ? 1 : 0);
    items.push({
      kind: 'token', pair, spot: spotOf.get(k), startFace: pair.wasHidden ? 0 : 1, lieFace,
      flyAt: brush.passAt(pair.from), dst: pt(pair.token.x, pair.token.y),
    });
  });
  robberPairs.forEach((pair, k) => {
    const spot = spotOf.get(pairs.length + k);
    const tipped = (rnd() < 0.5 ? -1 : 1) * (60 + rnd() * 40);
    items.push({
      kind: 'robber', pair, spot: { x: spot.x, y: spot.y + 6 * U, turn: tipped },
      flyAt: brush.passAt(pt(pair.from.x, pair.from.y + 4)), dst: pt(pair.robber.x, pair.robber.y),
    });
  });

  return {
    acts,
    brushEnd: brush.t1,
    brushAt: brush.end,
    /** Pick everything up in random order from `t0`; returns the acts, pieces and when the last lands. */
    place(t0, from) {
      const each = Math.min(T.place, T.placeAll / Math.max(1, items.length));
      let t = t0;
      let prev = from;
      const placeActs = [];
      const pieces = [];
      shuffled(items, rnd).forEach((item) => {
        const long = item.kind === 'robber' ? 1.15 : 1;
        const a = pickPlace(t, t + each * long, prev, pt(item.spot.x, item.spot.y), item.dst, item.kind);
        placeActs.push(a);
        prev = item.dst;
        t = a.t1;
        if (item.kind === 'token') {
          const { token } = item.pair;
          const state = track([
            lying(-Infinity, item.pair.from, 0, item.startFace),
            flyOff(item.flyAt, item.pair.from, item.spot, 0, item.spot.turn, item.startFace, item.lieFace, T.fly),
            lying(item.flyAt + T.fly, item.spot, item.spot.turn, item.lieFace),
            carried(a, item.spot.turn, item.lieFace, 1.18, easeInOut),
            landing(a.dropAt, item.dst, item.lieFace, token.hidden ? 0 : 1, 1.18, 2, 0.14),
          ]);
          pieces.push(piece(token.el, 'over', state, true));
        } else {
          const state = track([
            lying(-Infinity, item.pair.from, 0, 1),
            flyOff(item.flyAt, item.pair.from, item.spot, 0, item.spot.turn, 1, 1, T.fly),
            lying(item.flyAt + T.fly, item.spot, item.spot.turn, 1),
            carried(a, item.spot.turn, 1, 1.3, (q) => easeInOut(clamp(q * 1.6))),
            landing(a.dropAt, item.dst, 1, 1, 1.3, 2.4, 0.16),
          ]);
          pieces.push(piece(item.pair.robber.el, 'over', state));
        }
      });
      return { acts: placeActs, pieces, end: t, last: prev };
    },
  };
}

function numbersShow(env) {
  const T = DEAL_TIMING;
  const off = brushOff(env, T.enter[1], { robbers: false });
  const t = off.brushEnd + 0.25;
  const placed = off.place(t, off.brushAt);
  const acts = [...off.acts, hold(off.brushEnd, t, off.brushAt), ...placed.acts];
  return { line: timeline(env.rig, acts, placed.end), pieces: placed.pieces };
}

function tilesShow(env, wholeBoard) {
  const T = DEAL_TIMING;
  const { rig, svg, oldSvg, doc } = env;
  const off = brushOff(env, T.enter[1], { robbers: wholeBoard });
  const moves = (tiles) => tiles.filter((tile) => wholeBoard || !tile.desert);
  const oldTiles = moves(tilesOf(oldSvg));
  const newTiles = snake(moves(tilesOf(svg)));
  const acts = [...off.acts];
  const pieces = [];

  // Sweep the old tiles into the pile, bottom row first.
  let t = off.brushEnd + 0.2;
  const path = rowSweep(oldTiles.length ? oldTiles : newTiles).reverse();
  acts.push(move(off.brushEnd, t, off.brushAt, path[0]));
  const gather = sweep(t, t + T.gather, path);
  acts.push(gather);
  const shuffleAt = gather.t1 + T.gatherFly + 0.05;
  const dealtAt = shuffleAt + T.shuffle;
  acts.push(move(gather.t1, shuffleAt, gather.end, 'rest', rig.restGrip));
  acts.push(hold(shuffleAt, dealtAt + 0.05, 'rest', rig.restGrip));

  const pileSpot = (c, slot) => add(c.stack, pt(slot * 1.5 * U, slot * 3.2 * U));
  const jiggle = (now, slot) => {
    if (now < shuffleAt || now >= dealtAt) return pt(0, 0);
    const k = Math.sin((Math.PI * (now - shuffleAt)) / T.shuffle);
    return pt(k * Math.sin(now * 47 + slot * 2.1) * 7 * U, k * Math.cos(now * 39 + slot * 1.7) * 4 * U);
  };
  const ghostLayer = doc.createElementNS(SVG_NS, 'g');
  ghostLayer.setAttribute('class', 'deal-ghost');
  ghostLayer.setAttribute('aria-hidden', 'true');
  svg.querySelector('.tiles').after(ghostLayer);
  env.extras.push(ghostLayer);

  const arrivals = oldTiles.map((tile) => gather.passAt(tile) + T.gatherFly);
  oldTiles.forEach((tile, k) => {
    const ghost = tile.el.cloneNode(true);
    ghostLayer.append(ghost);
    const leave = arrivals[k] - T.gatherFly;
    const home = { x: tile.x, y: tile.y, turn: 0, scale: 1 };
    pieces.push(piece(ghost, 'under', (now, frame) => {
      if (now < leave) return { ...home, layer: 'board' };
      if (now >= dealtAt || !frame) return { ...home, layer: 'none' };
      const q = (now - leave) / T.gatherFly;
      if (q < 1) {
        const p = lerp(tile, frame.c.stack, easeInOut(q));
        return { x: p.x, y: p.y - Math.sin(Math.PI * q) * 30 * U, turn: 0, scale: 1 + (LIFT - 1) * clamp(q * 3), layer: 'lift' };
      }
      const slot = arrivals.filter((when) => when > arrivals[k] && when <= now).length;
      const p = add(pileSpot(frame.c, slot), jiggle(now, slot));
      return { ...p, turn: 0, scale: LIFT, layer: slot < 6 ? 'lift' : 'none' };
    }));
  });

  // Deal the new tiles from the top of the pile.
  t = dealtAt + 0.05;
  const each = Math.min(T.deal, T.dealAll / Math.max(1, newTiles.length));
  let prev = 'rest';
  const deals = newTiles.map((tile) => {
    const a = deal(t, t + each, prev, pt(tile.x, tile.y));
    prev = a.end;
    t = a.t1;
    acts.push(a);
    return a;
  });
  newTiles.forEach((tile, k) => {
    const a = deals[k];
    const home = { x: tile.x, y: tile.y, turn: 0 };
    pieces.push(piece(tile.el, 'under', (now, frame) => {
      if (now >= a.dropAt) {
        const dp = clamp((now - a.dropAt) / 0.13);
        return { ...home, scale: dp < 1 ? LIFT + (1 - LIFT) * easeOut(dp) : 1, layer: 'board' };
      }
      if (now < dealtAt || !frame) return { ...home, scale: 1, layer: 'none' };
      if (now >= a.liftAt) return { ...a.carry(now, frame.c), turn: 0, scale: LIFT, layer: 'lift' };
      const slot = k - deals.filter((d) => d.liftAt <= now).length;
      return { ...pileSpot(frame.c, slot), turn: 0, scale: LIFT, layer: slot < 6 ? 'lift' : 'none' };
    }));
  });

  acts.push(hold(t, t + 0.12, prev));
  const placed = off.place(t + 0.12, prev);
  acts.push(...placed.acts);
  pieces.push(...placed.pieces);
  return { line: timeline(rig, acts, placed.end), pieces };
}

/** Tap one hidden number, or sweep across several so they flip in a wave. */
function revealShow(env, indices) {
  const T = DEAL_TIMING;
  const targets = tokensOf(env.svg).filter((token) => indices.includes(token.index));
  const hits = new Map();
  const acts = [];
  let end;
  if (targets.length === 1) {
    const [token] = targets;
    const a = tap(T.enter[1] + 0.05, T.enter[1] + 0.05 + T.tap, 'rest', pt(token.x, token.y));
    acts.push(a);
    hits.set(token.index, a.hitAt);
    end = a.t1;
  } else {
    const xs = env.land.centres.map((c) => c.x);
    const ys = env.land.centres.map((c) => c.y);
    const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
    const x0 = Math.min(...xs) - 110;
    const x1 = Math.max(...xs) + 110;
    const from = pt(x0, midY + 20 * U);
    const wave = sweep(T.enter[1], T.enter[1] + T.wave, [from, pt(x1, midY - 20 * U)]);
    acts.push(move(T.enter[1] - 0.35, wave.t0, 'rest', from), wave);
    targets.forEach((token) => hits.set(token.index, wave.t0 + ((token.x - x0) / (x1 - x0)) * T.wave));
    end = wave.t1 + 0.3;
  }
  return { line: timeline(env.rig, acts, end), pieces: [], hits };
}

// ---------------------------------------------------------------- playing it

const fmt = (v) => (Math.abs(v) < 0.005 ? 0 : +v.toFixed(2));
const transformOf = (s) => `translate(${fmt(s.x)}px, ${fmt(s.y)}px) rotate(${fmt(s.turn ?? 0)}deg) scale(${fmt(s.scale ?? 1)})`;

/** Keyframes from samples, dropping the ones in the middle of a still stretch. */
function keyframes(times, values, total) {
  const keys = values.map((v) => JSON.stringify(v));
  const out = [];
  values.forEach((v, i) => {
    if (i > 0 && i < values.length - 1 && keys[i] === keys[i - 1] && keys[i] === keys[i + 1]) return;
    out.push({ ...v, offset: Math.min(1, times[i] / total) });
  });
  return out;
}

const canAnimate = (node) => typeof node?.animate === 'function';

/** A coin flip: the face showing, squashed sideways as it turns, lifted a little mid-turn. */
function faceLook(face) {
  const f = clamp(face ?? 1);
  if (f === 0 || f === 1) return { lift: 0, front: f, back: 1 - f };
  const squash = Math.max(0.05, Math.abs(Math.cos(Math.PI * f)));
  return { lift: Math.sin(Math.PI * f), front: f >= 0.5 ? squash : 0, back: f < 0.5 ? squash : 0 };
}

function perform(env, show) {
  const { svg, doc, animate } = env;
  const { line, pieces } = show;
  const total = line.end;
  const times = [];
  for (let t = 0; t < total; t += STEP) times.push(t);
  times.push(total);
  const frames = times.map((t) => line.frame(t));

  // The dealer is cut off at the board's edge, so no part of it ever shows over the frame.
  const { x, y, width, height } = env.view;
  const clip = doc.createElementNS(SVG_NS, 'clipPath');
  clip.setAttribute('id', 'cg-deal-clip');
  const edge = doc.createElementNS(SVG_NS, 'rect');
  Object.entries({ x, y, width, height }).forEach(([key, value]) => edge.setAttribute(key, String(value)));
  clip.append(edge);
  const dealer = buildDealer(doc);
  dealer.root.setAttribute('clip-path', 'url(#cg-deal-clip)');
  svg.append(clip, dealer.root);
  env.extras.push(clip, dealer.root);
  const ms = Math.round(total * 1000);
  const play = (el, values, fill) => {
    if (el) animate(el, keyframes(times, values, total), { duration: ms, fill });
  };
  const offstage = { transform: transformOf(env.rig.hidden), opacity: 0 };

  // The dealer.
  const bodies = frames.map((f) => (f ? { transform: transformOf(f.c.body), opacity: 1 } : offstage));
  play(dealer.body, bodies, 'forwards');
  play(dealer.head, bodies, 'forwards');
  play(dealer.arm, frames.map((f) => (f
    ? { transform: transformOf({ ...f.grip, turn: armTurn(f.grip, f.c.shoulder) }), opacity: 1 }
    : offstage)), 'forwards');
  play(dealer.armOpen, frames.map((f) => ({ opacity: f?.pose === 'pinch' ? 0 : 1 })), 'forwards');
  play(dealer.armPinch, frames.map((f) => ({ opacity: f?.pose === 'pinch' ? 1 : 0 })), 'forwards');

  // The pieces.
  pieces.forEach(({ boardEl, liftLayer, state, faces }) => {
    const states = times.map((t, i) => state(t, frames[i]));
    const looks = faces ? states.map((s) => faceLook(s.face)) : null;
    const shown = (s, i) => {
      const lift = looks ? looks[i].lift : 0;
      return transformOf({ ...s, y: s.y - lift * 8 * U, scale: (s.scale ?? 1) * (1 + 0.22 * lift) });
    };
    const values = (layer) => states.map((s, i) => ({ transform: shown(s, i), opacity: s.layer === layer ? 1 : 0 }));
    const copy = boardEl.cloneNode(true);
    ['tabindex', 'role', 'aria-label'].forEach((attr) => copy.removeAttribute(attr));
    (liftLayer === 'under' ? dealer.under : dealer.over).append(copy);
    // A piece that ends on the board lets go of its animation and shows the board's own
    // drawing, which is identical. One that ends off the board (an old tile swept into
    // the pile) holds its last, invisible frame until the show removes it; letting go
    // would show the old tile again for a frame before it is removed.
    const endsOnBoard = states[states.length - 1].layer === 'board';
    [[boardEl, 'board', endsOnBoard ? 'none' : 'forwards'], [copy, 'lift', 'forwards']].forEach(([el, layer, fill]) => {
      play(el, values(layer), fill);
      if (!looks) return;
      play(el.querySelector('.token__front'), looks.map((l) => ({ transform: `scaleX(${fmt(l.front)})` })), fill);
      play(el.querySelector('.token__back'), looks.map((l) => ({ transform: `scaleX(${fmt(l.back)})` })), fill);
    });
  });
  return ms;
}

/**
 * Shared set-up: works out the rig from the new board, and returns a handle whose
 * `cancel()` drops every animation and leaves the finished board.
 */
function stage(svg, { rnd = Math.random } = {}) {
  const animations = [];
  const timers = [];
  const extras = [];
  const land = landOf(svg);
  const env = {
    svg,
    doc: svg.ownerDocument,
    land,
    view: viewOf(svg),
    rig: land ? makeRig(land) : null,
    rnd,
    extras,
    animate: (node, frames, options) => animations.push(node.animate(frames, options)),
  };
  const finish = () => {
    timers.forEach(clearTimeout);
    extras.forEach((node) => node.remove());
    extras.length = 0;
    svg.classList.remove('is-dealing');
  };
  const handle = (ms, extra = {}) => ({
    ...extra,
    // Tidy up only once every animation has played its last frame, so nothing is
    // removed or let go a frame early.
    done: new Promise((resolve) => timers.push(setTimeout(() => {
      Promise.all(animations.map((a) => a?.finished?.catch(() => {}))).then(() => { finish(); resolve(); });
    }, ms))),
    cancel: () => { animations.forEach((a) => a?.cancel?.()); finish(); },
  });
  const fail = (error) => { animations.forEach((a) => a?.cancel?.()); finish(); throw error; };
  return { env, handle, fail };
}

/**
 * @param {SVGSVGElement} svg      the new board, already on the page
 * @param {SVGSVGElement} oldSvg   the board it replaced
 * @param {'board'|'numbers'|'terrain'} kind
 * @param {{ reducedMotion?: boolean, rnd?: () => number }} [options]
 * @returns {{ done: Promise<void>, cancel: () => void }}
 */
export function playDeal(svg, oldSvg, kind, { reducedMotion = false, rnd } = {}) {
  const { env, handle, fail } = stage(svg, { rnd });
  if (!canAnimate(svg) || !oldSvg || !env.rig) return handle(0);
  if (reducedMotion) {
    env.animate(svg, [{ opacity: 0.35 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    return handle(180);
  }
  try {
    env.oldSvg = oldSvg;
    svg.classList.add('is-dealing');
    const show = kind === 'numbers' ? numbersShow(env) : tilesShow(env, kind === 'board');
    return handle(perform(env, show));
  } catch (error) {
    return fail(error);
  }
}

/**
 * The hoof taps the numbers being revealed. The flip itself is the token's CSS
 * transition; `hits` says how long (ms) each token waits so it turns as the hoof
 * touches it.
 * @param {SVGSVGElement} svg
 * @param {number[]} indices  board indices of the numbers being revealed
 * @returns {{ done: Promise<void>, cancel: () => void, hits: Map<number, number> } | null}
 */
export function playReveal(svg, indices, { rnd } = {}) {
  const { env, handle, fail } = stage(svg, { rnd });
  if (!canAnimate(svg) || !env.rig || !indices.length) return null;
  try {
    const show = revealShow(env, indices);
    const ms = perform(env, show);
    const hits = new Map([...show.hits].map(([index, t]) => [index, Math.round(t * 1000)]));
    return handle(ms, { hits });
  } catch (error) {
    return fail(error);
  }
}
