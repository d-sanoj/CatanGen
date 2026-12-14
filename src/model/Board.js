/**
 * An immutable board: one terrain and number per cell, one harbor type per harbor slot.
 * Arrays line up with HexGrid.cells and HexGrid.harborSlots for the board's spec.
 */
import { BOARD_SPECS, DESERT, GENERIC_HARBOR, TERRAIN_INFO, PIPS, expandCounts } from '../config/constants.js?v=202612142030';
import { HexGrid } from './HexGrid.js?v=202612142030';

const sortedKey = (values) => [...values].map(String).sort().join(',');

/** True when the data is a complete, legal board for its spec. */
export function isValidBoardData(data) {
  if (!data || typeof data !== 'object') return false;
  const spec = BOARD_SPECS[data.specId];
  if (!spec) return false;
  const { terrains, numbers, harbors } = data;
  if (![terrains, numbers, harbors].every(Array.isArray)) return false;
  const grid = HexGrid.for(spec.id);
  if (terrains.length !== grid.size || numbers.length !== grid.size) return false;
  if (harbors.length !== grid.harborSlots.length) return false;
  if (grid.fixedHarbors && harbors.some((h, i) => h !== grid.fixedHarbors[i])) return false;
  if (!terrains.every((t) => t in TERRAIN_INFO)) return false;
  if (sortedKey(terrains) !== sortedKey(expandCounts(spec.terrains))) return false;
  const placed = [];
  for (let i = 0; i < grid.size; i += 1) {
    const n = numbers[i];
    if (terrains[i] === DESERT) {
      if (n !== null) return false;
    } else {
      if (!(n in PIPS)) return false;
      placed.push(n);
    }
  }
  if (sortedKey(placed) !== sortedKey(spec.numbers)) return false;
  return sortedKey(harbors) === sortedKey(expandCounts(spec.harbors))
    && harbors.every((h) => h === GENERIC_HARBOR || (h in TERRAIN_INFO && h !== DESERT));
}

export class Board {
  constructor({ specId, terrains, numbers, harbors }) {
    this.specId = specId;
    this.terrains = Object.freeze([...terrains]);
    this.numbers = Object.freeze(numbers.map((n) => (n == null ? null : Number(n))));
    this.harbors = Object.freeze([...harbors]);
    Object.freeze(this);
  }

  /** Returns a Board, or null when the data isn't a legal board. */
  static fromJSON(data) {
    // Painted-on harbors always win, so older links and saves still open.
    const fixed = data && BOARD_SPECS[data.specId] ? HexGrid.for(data.specId).fixedHarbors : null;
    const normalized = fixed ? { ...data, harbors: [...fixed] } : data;
    return isValidBoardData(normalized) ? new Board(normalized) : null;
  }

  get grid() {
    return HexGrid.for(this.specId);
  }

  get spec() {
    return BOARD_SPECS[this.specId];
  }

  /** Cells that carry a number token, in reading order. */
  tokenIndices() {
    return this.numbers.flatMap((n, i) => (n === null ? [] : [i]));
  }

  desertIndices() {
    return this.terrains.flatMap((t, i) => (t === DESERT ? [i] : []));
  }

  with(changes) {
    return new Board({ ...this.toJSON(), ...changes });
  }

  toJSON() {
    return {
      specId: this.specId,
      terrains: [...this.terrains],
      numbers: [...this.numbers],
      harbors: [...this.harbors],
    };
  }
}
