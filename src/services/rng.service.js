/**
 * Seeded random numbers: the same seed always gives the same sequence,
 * which is what makes boards shareable and reproducible.
 */

/** cyrb128: hashes a string into four 32-bit seeds. */
function hashString(text) {
  let h1 = 1779033703; let h2 = 3144134277; let h3 = 1013904242; let h4 = 2773480762;
  for (let i = 0; i < text.length; i += 1) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

/** sfc32: small, fast generator with a 128-bit state. */
function sfc32(a, b, c, d) {
  return () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

export function createRng(seed) {
  const next = sfc32(...hashString(String(seed)));
  for (let i = 0; i < 12; i += 1) next(); // warm up
  const int = (max) => Math.floor(next() * max);
  return Object.freeze({
    next,
    int,
    pick: (items) => items[int(items.length)],
    /** Fisher–Yates shuffle into a new array. */
    shuffle(items) {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = int(i + 1);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  });
}

const SEED_WORDS = Object.freeze({
  first: ['amber', 'brave', 'calm', 'golden', 'hidden', 'lucky', 'misty', 'quiet', 'rocky', 'salty',
    'stormy', 'sunny', 'swift', 'wild', 'windy', 'woolly', 'crimson', 'silver', 'mossy', 'dusty'],
  second: ['harbor', 'meadow', 'quarry', 'forest', 'highland', 'island', 'outpost', 'pasture', 'ridge',
    'robber', 'road', 'settler', 'shore', 'valley', 'village', 'wheatfield', 'cove', 'bay', 'mill', 'kiln'],
});

const cryptoInt = (max) => {
  const source = globalThis.crypto;
  if (source?.getRandomValues) return source.getRandomValues(new Uint32Array(1))[0] % max;
  return Math.floor(Math.random() * max);
};

/** A friendly random seed such as "windy-harbor-27". */
export function randomSeed() {
  const { first, second } = SEED_WORDS;
  return `${first[cryptoInt(first.length)]}-${second[cryptoInt(second.length)]}-${10 + cryptoInt(90)}`;
}

const BASE_SEED_LENGTH = 40;
const SHUFFLED_SEED = /^(.+?)-((?:[nt][1-9]\d{0,3})+)$/;

/**
 * Splits a shuffled board's seed into the board it started from and its shuffles.
 * "windy-harbor-27-n2t1" is windy-harbor-27, then numbers shuffle 2, then resources shuffle 1.
 * @returns {{ base: string, steps: { code: 'n'|'t', count: number }[] }}
 */
export function parseSeed(seed) {
  const match = SHUFFLED_SEED.exec(seed);
  if (!match) return { base: seed, steps: [] };
  const steps = [...match[2].matchAll(/([nt])(\d+)/g)].map(([, code, count]) => ({ code, count: Number(count) }));
  return { base: match[1], steps };
}

export const formatSeed = (base, steps) =>
  (steps.length ? `${base}-${steps.map(({ code, count }) => `${code}${count}`).join('')}` : base);

/**
 * The seed for shuffling one more part of `seed`'s board. Shuffling the same part again
 * counts up instead of growing the seed, since it replaces the last shuffle.
 * @param {'n'|'t'} code  n = numbers, t = resources (terrain)
 */
export function nextShuffleSeed(seed, code) {
  const { base, steps } = parseSeed(seed);
  const last = steps.at(-1);
  return last?.code === code
    ? formatSeed(base, [...steps.slice(0, -1), { code, count: last.count + 1 }])
    : formatSeed(base, [...steps, { code, count: 1 }]);
}

/** Trims user-typed seeds to a safe, shareable form. The shuffles at the end are never cut off. */
export function normalizeSeed(text) {
  const clean = String(text ?? '').trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');
  const { base, steps } = parseSeed(clean);
  return formatSeed(base.slice(0, BASE_SEED_LENGTH), steps);
}
