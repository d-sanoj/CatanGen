/**
 * Fixed starter layouts used by Beginner mode.
 * Tiles are listed row by row, top to bottom, left to right.
 */

export const STARTER_LAYOUTS = Object.freeze({
  standard: Object.freeze({
    tiles: Object.freeze([
      ['mountains', 10], ['pasture', 2], ['forest', 9],
      ['fields', 12], ['hills', 6], ['pasture', 4], ['hills', 10],
      ['fields', 9], ['forest', 11], ['desert', null], ['forest', 3], ['mountains', 8],
      ['forest', 8], ['mountains', 3], ['fields', 4], ['pasture', 5],
      ['hills', 5], ['fields', 6], ['pasture', 11],
    ]),
    harbors: Object.freeze([
      'generic', 'pasture', 'generic', 'generic', 'hills', 'forest', 'generic', 'fields', 'mountains',
    ]),
  }),
  /** No classic layout exists for 5–6 players, so a fixed seed under tournament rules stands in. */
  extended: Object.freeze({ seed: 'catangen-starter-56', mode: 'tournament' }),
});
