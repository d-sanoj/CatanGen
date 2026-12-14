/**
 * The sheep dealer seen from above, as if someone filmed a person dealing from over
 * their shoulder: a blurred head and body at the bottom edge of the board, a left
 * arm holding the pile, and a long right arm that reaches out across the board.
 *
 * This file holds the rig: where each picture sits, how the body leans towards
 * what the hoof is doing, where the pile is, and where pieces may be scattered so
 * the dealing arm never has to reach flat across the body.
 *
 * All positions are board units (a hex has radius 100, the board centre is 0, 0).
 * Points inside the pictures are in the original picture's pixels.
 */
import { DEALER_ART, artSrc } from '../../config/art.js?v=202612142030';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The motion was designed on a canvas where a hex had radius 65.4 px. */
export const U = 100 / 65.4;
/** Board units per pixel of the body and arm pictures. */
const BODY_K = 0.495 * U;
const ARM_K = 0.6 * U;

/** Points in the body picture (1536 x 1024). */
const ANCHOR = { x: 768, y: 1024 }; // bottom centre: where the body is placed
const PILE = { x: 620, y: 400 }; // the holding hoof
const SHOULDER = { x: 1150, y: 900 }; // the dealing arm's shoulder, under the head
const HOOF_REST = { x: 930, y: 160 }; // where the dealing hoof waits
const STACK_OFF = { x: 40 * U, y: -42 * U }; // the pile sits a little up and right of the hoof
/** The dealing hoof's grip point in the arm pictures (480 x 2280, hoof at the top). */
const GRIP = { x: 240, y: 45 };

/** Each picture is cropped to what it shows: [left, top, right, bottom] in source pixels. */
const BOX = Object.freeze({
  body: [23, 321, 1520, 1024],
  head: [23, 567, 1520, 1024],
  armOpen: [125, 0, 357, 2280],
  armPinch: [142, 3, 339, 2280],
});

/**
 * Where the body picture is solid, in 32 px cells (48 per row, as hex), so pieces are
 * never scattered under the body.
 */
const MASK_ROWS = ['000000000000', '000000000000', '000000000000', '000000000000', '000000000000',
  '000000000000', '000000000000', '000000000000', '000000000000', '000000000000', '00007e000000',
  '0001fe000000', '0001fe000000', '0003fe000000', '0007fe000000', '000ffc000000', '001ff0000000',
  '003ff0700000', '003ffffe0000', '00ffffffc000', '00fffffff000', '01fffffff000', '03ffffffffe0',
  '03fffffffff8', '0ffffffffffc', '1ffffffffffe', '3fffffffffff', '7fffffffffff', 'ffffffffffff',
  'ffffffffffff', '7ffffffffffe', '3fffffffffc0'];
const MASK = MASK_ROWS.map((row) => [...row].flatMap((digit) => parseInt(digit, 16).toString(2).padStart(4, '0').split('').map(Number)));
const CELL = 32;

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const easeInOut = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
export const easeOut = (p) => 1 - (1 - p) ** 3;
export const easeIn = (p) => p ** 3;
export const easeBack = (p, s = 1.7) => { const q = p - 1; return 1 + (s + 1) * q ** 3 + s * q ** 2; };
export const pt = (x, y) => ({ x, y });
export const add = (a, b) => pt(a.x + b.x, a.y + b.y);
export const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
export const mul = (a, k) => pt(a.x * k, a.y * k);
export const lerp = (a, b, p) => pt(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const unit = (v) => { const n = Math.hypot(v.x, v.y) || 1e-6; return pt(v.x / n, v.y / n); };

/**
 * @param {{ cx: number, bottom: number }} land  middle of the land and its lowest edge
 */
export function makeRig(land) {
  const rest = pt(land.cx, land.bottom + 181 * U);
  const hidden = pt(rest.x, rest.y + 465 * U);
  const onBody = (body, p) => add(body, mul(sub(p, ANCHOR), BODY_K));
  const restGrip = onBody(rest, HOOF_REST);
  return {
    rest,
    hidden,
    restGrip,
    onBody,
    /** How far the body leans towards what the hoof is doing. */
    leanFor(p) {
      const v = sub(p, restGrip);
      return pt(clamp(v.x * 0.2, -50 * U, 50 * U), clamp(v.y * 0.35, -85 * U, 0));
    },
    /** Named points for a body at `body`. */
    ctx(body) {
      return {
        body,
        stack: add(onBody(body, PILE), STACK_OFF),
        rest: onBody(body, HOOF_REST),
        shoulder: onBody(body, SHOULDER),
      };
    },
    /** True when `p` is under (or within `pad` of) the body at rest, leaning any way. */
    underBody(p, pad = 40) {
      const leans = [pt(0, 0), pt(0, -45 * U), pt(-40 * U, -30 * U), pt(40 * U, -30 * U)];
      const reach = Math.ceil(pad / BODY_K / CELL);
      return leans.some((lean) => {
        const body = add(rest, lean);
        const ix = Math.floor(((p.x - body.x) / BODY_K + ANCHOR.x) / CELL);
        const iy = Math.floor(((p.y - body.y) / BODY_K + ANCHOR.y) / CELL);
        for (let y = iy - reach; y <= iy + reach; y += 1) {
          for (let x = ix - reach; x <= ix + reach; x += 1) {
            if (MASK[y]?.[x]) return true;
          }
        }
        return false;
      });
    },
  };
}

/** Turn (degrees) of the arm picture so its hoof is at `grip` and its arm runs back to `shoulder`. */
export function armTurn(grip, shoulder) {
  const d = unit(sub(grip, shoulder));
  return (Math.atan2(d.x, -d.y) * 180) / Math.PI;
}

const image = (doc, name, origin, k) => {
  const [left, top, right, bottom] = BOX[name];
  const node = doc.createElementNS(SVG_NS, 'image');
  const attrs = {
    href: artSrc(DEALER_ART[name]),
    x: ((left - origin.x) * k).toFixed(2),
    y: ((top - origin.y) * k).toFixed(2),
    width: ((right - left) * k).toFixed(2),
    height: ((bottom - top) * k).toFixed(2),
    preserveAspectRatio: 'none',
    class: `deal-dealer__${name}`,
  };
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
};

const group = (doc, cls, ...children) => {
  const node = doc.createElementNS(SVG_NS, 'g');
  node.setAttribute('class', cls);
  children.forEach((child) => node.append(child));
  return node;
};

/**
 * The dealer's layers, bottom to top: body (with the holding arm and the pile hoof),
 * pieces under the dealing hoof (tiles), the dealing arm, pieces pinched by it
 * (numbers, robber), then the head over the arm's shoulder.
 */
export function buildDealer(doc) {
  const body = group(doc, 'deal-dealer__body-layer', image(doc, 'body', ANCHOR, BODY_K));
  const under = group(doc, 'deal-carry deal-carry--under');
  const armOpen = image(doc, 'armOpen', GRIP, ARM_K);
  const armPinch = image(doc, 'armPinch', GRIP, ARM_K);
  const arm = group(doc, 'deal-dealer__arm', armOpen, armPinch);
  const over = group(doc, 'deal-carry deal-carry--over');
  const head = group(doc, 'deal-dealer__head-layer', image(doc, 'head', ANCHOR, BODY_K));
  const root = group(doc, 'deal-dealer', body, under, arm, over, head);
  root.setAttribute('aria-hidden', 'true');
  return { root, body, under, arm, armOpen, armPinch, over, head };
}

/**
 * Spots on the sea around the land where pushed-off pieces lie.
 * Kept near the land, apart from each other, inside the board's view, out of the
 * top-right corner (where the map sheep sits), off the body, and high enough that
 * the dealing arm never reaches flat across the body to fetch them.
 *
 * @param {number} n
 * @param {{ centres: {x:number,y:number}[], bottom: number }} land
 * @param {{ x:number, y:number, width:number, height:number }} view
 * @param {ReturnType<typeof makeRig>} rig
 * @param {() => number} rnd
 */
export function scatterSpots(n, land, view, rig, rnd = Math.random) {
  const R = 100;
  const margin = 52;
  const near = (p) => Math.min(...land.centres.map((c) => dist(p, c)));
  const candidates = [];
  for (let y = view.y + margin; y <= view.y + view.height - margin; y += 9) {
    for (let x = view.x + margin; x <= view.x + view.width - margin; x += 9) {
      const p = pt(x, y);
      const d = near(p);
      if (d < R * 0.93 + 20 * U || d > R + 120 * U) continue;
      if (x > view.x + view.width - 160 && y < view.y + 160) continue;
      if (y > land.bottom - 131 * U) continue;
      if (rig.underBody(p)) continue;
      candidates.push({ ...p, d });
    }
  }
  const out = [];
  if (candidates.length) {
    let gap = 50 * U;
    for (let round = 0; round < 6 && out.length < n; round += 1) {
      for (let tries = 0; tries < 6000 && out.length < n; tries += 1) {
        const c = candidates[Math.floor(rnd() * candidates.length)];
        if (round < 3 && rnd() > Math.exp(-(c.d - R) / (60 * U))) continue; // prefer spots near the land
        if (out.every((o) => dist(o, c) >= gap)) out.push({ x: c.x, y: c.y, turn: rnd() * 360 - 180 });
      }
      gap *= 0.8;
    }
  }
  // A tiny board with no sea to spare: lay the rest just off the land's lowest row.
  while (out.length < n) {
    const k = out.length;
    out.push({ x: land.cx + (k - n / 2) * 30, y: land.bottom - 140, turn: rnd() * 360 - 180 });
  }
  return out;
}
