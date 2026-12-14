/**
 * Static game data: terrains, number tokens, harbors and board specs.
 * Everything here is immutable and shared by every layer.
 */

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

export const DESERT = 'desert';
export const GENERIC_HARBOR = 'generic';

/** Terrain id -> display data. `code` is the one-letter share-link code. */
export const TERRAIN_INFO = deepFreeze({
  forest: { label: 'Forest', resource: 'Lumber', code: 'f', color: '#3d7a37' },
  hills: { label: 'Hills', resource: 'Brick', code: 'h', color: '#c8673a' },
  pasture: { label: 'Pasture', resource: 'Wool', code: 'p', color: '#9cc65b' },
  fields: { label: 'Fields', resource: 'Grain', code: 'g', color: '#e8c34a' },
  mountains: { label: 'Mountains', resource: 'Ore', code: 'm', color: '#8e949c' },
  desert: { label: 'Desert', resource: null, code: 'd', color: '#e7d29b' },
});

/** Terrains that produce a resource, in display order. */
export const RESOURCE_TERRAINS = deepFreeze(['forest', 'hills', 'pasture', 'fields', 'mountains']);

/** Dots (pips) printed under each number: the ways to roll it with two dice. */
export const PIPS = deepFreeze({ 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 });

export const pipsOf = (number) => PIPS[number] ?? 0;
export const isRedNumber = (number) => number === 6 || number === 8;
export const isRareNumber = (number) => number === 2 || number === 12;

/** Most dots one crossroads may collect while "No hot spots" is on. */
export const HOT_SPOT_CAP = 12;

/** How far a resource's dice share may drift from its tile share under "Balanced resource odds". */
export const BALANCE_TOLERANCE = 0.2;

export const BOARD_SPECS = deepFreeze({
  standard: {
    id: 'standard',
    code: 's',
    label: '3–4 players',
    shortLabel: '3–4',
    rows: [3, 4, 5, 4, 3],
    terrains: { forest: 4, hills: 3, pasture: 4, fields: 4, mountains: 3, desert: 1 },
    numbers: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
    harbors: { generic: 4, forest: 1, hills: 1, pasture: 1, fields: 1, mountains: 1 },
    /**
     * Harbors painted on the 3–4 player frame (assets/frame), so they never move.
     * `cell` is a HexGrid cell index; `side` i runs from corner i to corner i + 1.
     */
    fixedHarbors: [
      { cell: 1, side: 4, type: 'forest' },
      { cell: 2, side: 5, type: 'generic' },
      { cell: 6, side: 0, type: 'fields' },
      { cell: 15, side: 0, type: 'mountains' },
      { cell: 18, side: 1, type: 'generic' },
      { cell: 17, side: 2, type: 'pasture' },
      { cell: 12, side: 2, type: 'generic' },
      { cell: 7, side: 3, type: 'generic' },
      { cell: 3, side: 4, type: 'hills' },
    ],
  },
  extended: {
    id: 'extended',
    code: 'e',
    label: '5–6 players',
    shortLabel: '5–6',
    rows: [3, 4, 5, 6, 5, 4, 3],
    terrains: { forest: 6, hills: 5, pasture: 6, fields: 6, mountains: 5, desert: 2 },
    numbers: [
      2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6,
      8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12,
    ],
    harbors: { generic: 5, forest: 1, hills: 1, pasture: 2, fields: 1, mountains: 1 },
  },
});

export const SPEC_IDS = Object.freeze(Object.keys(BOARD_SPECS));
export const DEFAULT_SPEC_ID = 'standard';

/** Expands a { value: count } map into a flat array. */
export const expandCounts = (counts) =>
  Object.entries(counts).flatMap(([value, count]) => Array(count).fill(value));

/** Building costs reference (resource terrain ids). */
export const BUILDING_COSTS = deepFreeze([
  { id: 'road', label: 'Road', points: 0, cost: ['forest', 'hills'] },
  { id: 'settlement', label: 'Settlement', points: 1, cost: ['forest', 'hills', 'pasture', 'fields'] },
  { id: 'city', label: 'City', points: 2, cost: ['fields', 'fields', 'mountains', 'mountains', 'mountains'] },
  { id: 'development', label: 'Development card', points: 0, cost: ['pasture', 'fields', 'mountains'] },
]);
