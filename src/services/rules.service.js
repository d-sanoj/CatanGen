/**
 * Checks every fair-play rule against a finished board.
 * The generator enforces the same rules incrementally while it searches.
 */
import {
  BALANCE_TOLERANCE, DESERT, GENERIC_HARBOR, HOT_SPOT_CAP, RESOURCE_TERRAINS,
  isRareNumber, isRedNumber, pipsOf,
} from '../config/constants.js?v=202612170556';
import { RULE_IDS } from '../config/rules.js?v=202612170556';

const boundsCache = new Map();

/** Allowed dice-dot range per resource terrain under "Balanced resource odds". */
export function resourceBounds(spec) {
  if (!boundsCache.has(spec.id)) {
    const totalPips = spec.numbers.reduce((sum, n) => sum + pipsOf(n), 0);
    const landTiles = RESOURCE_TERRAINS.reduce((sum, t) => sum + spec.terrains[t], 0);
    const bounds = Object.fromEntries(RESOURCE_TERRAINS.map((t) => {
      const expected = (totalPips * spec.terrains[t]) / landTiles;
      return [t, Object.freeze({
        expected,
        min: Math.ceil(expected * (1 - BALANCE_TOLERANCE)),
        max: Math.floor(expected * (1 + BALANCE_TOLERANCE)),
      })];
    }));
    boundsCache.set(spec.id, Object.freeze(bounds));
  }
  return boundsCache.get(spec.id);
}

export function pipsByTerrain(board) {
  const totals = Object.fromEntries(RESOURCE_TERRAINS.map((t) => [t, 0]));
  board.terrains.forEach((t, i) => {
    if (t !== DESERT) totals[t] += pipsOf(board.numbers[i]);
  });
  return totals;
}

export function pipsByVertex(board) {
  const { vertices } = board.grid;
  return vertices.map((v) => v.cells.reduce((sum, c) => sum + pipsOf(board.numbers[c]), 0));
}

const countEdges = (board, test) =>
  board.grid.edges.reduce((count, [a, b]) => count + (test(a, b) ? 1 : 0), 0);

const bothNumbers = (board, predicate) => (a, b) => {
  const x = board.numbers[a];
  const y = board.numbers[b];
  return x !== null && y !== null && predicate(x, y);
};

/** Specific harbors that sit next to their own resource. */
export function harborConflicts(board) {
  return board.grid.harborSlots.reduce((count, slot, i) => {
    const type = board.harbors[i];
    if (type === GENERIC_HARBOR) return count;
    return count + (slot.touching.some((c) => board.terrains[c] === type) ? 1 : 0);
  }, 0);
}

const CHECKS = {
  noAdjacentRedNumbers: (board) =>
    countEdges(board, bothNumbers(board, (x, y) => isRedNumber(x) && isRedNumber(y))),
  noAdjacent2and12: (board) =>
    countEdges(board, bothNumbers(board, (x, y) => isRareNumber(x) && isRareNumber(y))),
  noAdjacentSameNumbers: (board) =>
    countEdges(board, bothNumbers(board, (x, y) => x === y)),
  limitHotSpots: (board) =>
    pipsByVertex(board).filter((pips) => pips > HOT_SPOT_CAP).length,
  balancedResources: (board) => {
    const bounds = resourceBounds(board.spec);
    const totals = pipsByTerrain(board);
    return RESOURCE_TERRAINS.filter((t) => totals[t] < bounds[t].min || totals[t] > bounds[t].max).length;
  },
  noAdjacentSameTerrain: (board) =>
    countEdges(board, (a, b) => board.terrains[a] === board.terrains[b] && board.terrains[a] !== DESERT),
  harborBalance: harborConflicts,
  desertInCenter: (board) => {
    const deserts = board.desertIndices();
    const center = new Set(board.grid.centerOrder.slice(0, deserts.length));
    return deserts.filter((i) => !center.has(i)).length;
  },
};

/** { ruleId: { ok, violations } } for every rule. */
export function evaluateRules(board) {
  return Object.fromEntries(RULE_IDS.map((id) => {
    const violations = CHECKS[id](board);
    return [id, Object.freeze({ ok: violations === 0, violations })];
  }));
}
