/**
 * Compact, URL-safe board codes and share links.
 *
 * Code layout (all single characters, no separators):
 *   "1"  version
 *   spec code          s = 3–4 players, e = 5–6 players
 *   terrain per cell   f h p g m d
 *   number per tile    2–9, a = 10, b = 11, c = 12 (desert cells skipped)
 *   harbor per slot    3 = generic 3:1, otherwise the terrain code of a 2:1 harbor
 */
import { BOARD_SPECS, GENERIC_HARBOR, TERRAIN_INFO, DESERT } from '../config/constants.js?v=202612142130';
import { RULE_IDS, MODES } from '../config/rules.js?v=202612142130';
import { Board } from '../model/Board.js?v=202612142130';
import { HexGrid } from '../model/HexGrid.js?v=202612142130';

const VERSION = '1';
const NUMBER_CHARS = '__23456789abc';
const TERRAIN_BY_CODE = Object.fromEntries(Object.entries(TERRAIN_INFO).map(([id, info]) => [info.code, id]));
const SPEC_BY_CODE = Object.fromEntries(Object.values(BOARD_SPECS).map((spec) => [spec.code, spec.id]));

export function encodeBoard(board) {
  const terrains = board.terrains.map((t) => TERRAIN_INFO[t].code).join('');
  const numbers = board.numbers.filter((n) => n !== null).map((n) => NUMBER_CHARS[n]).join('');
  const harbors = board.harbors.map((h) => (h === GENERIC_HARBOR ? '3' : TERRAIN_INFO[h].code)).join('');
  return `${VERSION}${board.spec.code}${terrains}${numbers}${harbors}`;
}

/** Returns a Board, or null for anything malformed or tampered with. */
export function decodeBoard(code) {
  if (typeof code !== 'string' || code[0] !== VERSION) return null;
  const specId = SPEC_BY_CODE[code[1]];
  if (!specId) return null;
  const grid = HexGrid.for(specId);
  let cursor = 2;
  const take = (count) => {
    const part = code.slice(cursor, cursor + count);
    cursor += count;
    return part;
  };
  const terrains = [...take(grid.size)].map((c) => TERRAIN_BY_CODE[c]);
  if (terrains.length !== grid.size || terrains.some((t) => !t)) return null;
  const tileCount = terrains.filter((t) => t !== DESERT).length;
  const numberChars = [...take(tileCount)];
  if (numberChars.length !== tileCount) return null;
  const queue = numberChars.map((c) => NUMBER_CHARS.indexOf(c));
  if (queue.some((n) => n < 2)) return null;
  const numbers = terrains.map((t) => (t === DESERT ? null : queue.shift()));
  const harbors = [...take(grid.harborSlots.length)].map((c) => (c === '3' ? GENERIC_HARBOR : TERRAIN_BY_CODE[c]));
  if (cursor !== code.length) return null;
  return Board.fromJSON({ specId, terrains, numbers, harbors });
}

const encodeRules = (rules) =>
  RULE_IDS.reduce((bits, id, i) => bits | (rules[id] ? 1 << i : 0), 0).toString(36);

const decodeRules = (text) => {
  const bits = Number.parseInt(text, 36);
  if (!Number.isInteger(bits) || bits < 0) return null;
  return Object.fromEntries(RULE_IDS.map((id, i) => [id, Boolean(bits & (1 << i))]));
};

/** Hash fragment (without "#") describing the board and its settings. */
export function buildShareHash({ board, settings, seed }) {
  if (!board) return '';
  const params = new URLSearchParams();
  params.set('b', encodeBoard(board));
  params.set('m', settings.mode);
  params.set('r', encodeRules(settings.rules));
  if (seed) params.set('s', seed);
  if (settings.hideNumbers) params.set('h', '1');
  return params.toString();
}

/**
 * Reads a location hash. Returns null when it holds no board,
 * or { board, settings, seed, invalid } where invalid flags a broken code.
 */
export function parseShareHash(hash) {
  const params = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  const code = params.get('b');
  if (!code) return null;
  const board = decodeBoard(code);
  if (!board) return { invalid: true };
  const mode = params.get('m');
  const rules = decodeRules(params.get('r') ?? '');
  return {
    invalid: false,
    board,
    seed: params.get('s') || null,
    settings: {
      specId: board.specId,
      ...(mode in MODES ? { mode } : {}),
      ...(rules ? { rules } : {}),
      hideNumbers: params.get('h') === '1',
    },
  };
}
