/**
 * Builds boards with a constraint-based search.
 *
 * Three phases, each a small backtracking search with a node budget:
 *   1. terrains  (same-terrain, desert, kept harbors / numbers)
 *   2. numbers   (red / rare / twin adjacency, hot spots, resource balance)
 *   3. harbors   (fair harbors; skipped when the board's frame has harbors painted on)
 * A failed phase restarts with a fresh shuffle. If the rules can't all be met,
 * the least important rule is relaxed and reported, so a board always comes back.
 */
import {
  BOARD_SPECS, DESERT, GENERIC_HARBOR, HOT_SPOT_CAP, RESOURCE_TERRAINS,
  expandCounts, isRareNumber, isRedNumber, pipsOf,
} from '../config/constants.js?v=202612142200';
import { RELAX_ORDER, RULE_IDS } from '../config/rules.js?v=202612142200';
import { Board } from '../model/Board.js?v=202612142200';
import { HexGrid } from '../model/HexGrid.js?v=202612142200';
import { createRng, formatSeed, parseSeed } from './rng.service.js?v=202612142200';
import { search } from './solver.service.js?v=202612142200';
import { evaluateRules, resourceBounds } from './rules.service.js?v=202612142200';

const ATTEMPTS = 30;
const BUDGET = Object.freeze({ terrains: 6000, numbers: 15000, harbors: 3000 });

/** Parts of an existing board that a reshuffle keeps. */
export const KEEP = Object.freeze({
  numbers: ['terrains', 'harbors'], // reshuffle numbers only
  terrain: ['numbers', 'harbors'], // reshuffle terrain only (deserts stay put)
});

/** The letter each shuffle leaves in a seed (see parseSeed). */
export const SHUFFLE_CODE = Object.freeze({ numbers: 'n', terrain: 't' });
const PART_BY_CODE = Object.freeze({ n: 'numbers', t: 'terrain' });

const zeroByTerrain = () => Object.fromEntries(RESOURCE_TERRAINS.map((t) => [t, 0]));
const ruleSignature = (rules) => RULE_IDS.map((id) => (rules[id] ? 1 : 0)).join('');

/** Token order for the number search: most dots first, random within a tie. */
function orderTokens(numbers, rng) {
  return rng.shuffle(numbers).sort((a, b) => pipsOf(b) - pipsOf(a));
}

function solveTerrains(grid, spec, rules, rng, fixed) {
  const terrains = new Array(grid.size).fill(null);
  const counts = { ...spec.terrains };

  let deserts = [];
  if (fixed.numbers) deserts = fixed.numbers.flatMap((n, i) => (n === null ? [i] : []));
  else if (rules.desertInCenter) deserts = grid.centerOrder.slice(0, counts.desert);
  deserts.forEach((i) => { terrains[i] = DESERT; });
  counts.desert -= deserts.length;

  const order = grid.centerOrder.filter((i) => terrains[i] === null);
  const bounds = fixed.numbers && rules.balancedResources ? resourceBounds(spec) : null;
  const totals = zeroByTerrain();
  const blocked = fixed.harbors && rules.harborBalance
    ? grid.cells.map((cell) => new Set(grid.harborSlots
      .filter((slot, s) => fixed.harbors[s] !== GENERIC_HARBOR && slot.touching.includes(cell.index))
      .map((slot) => fixed.harbors[grid.harborSlots.indexOf(slot)])))
    : null;
  const types = Object.keys(counts);
  const pipsAt = (cell) => (fixed.numbers ? pipsOf(fixed.numbers[cell]) : 0);

  const result = search({
    size: order.length,
    candidates: () => rng.shuffle(types.filter((t) => counts[t] > 0)),
    accept(depth, terrain) {
      const cell = order[depth];
      if (rules.noAdjacentSameTerrain && terrain !== DESERT
        && grid.adjacency[cell].some((n) => terrains[n] === terrain)) return false;
      if (blocked?.[cell].has(terrain)) return false;
      if (bounds && terrain !== DESERT && totals[terrain] + pipsAt(cell) > bounds[terrain].max) return false;
      return true;
    },
    apply(depth, terrain) {
      terrains[order[depth]] = terrain;
      counts[terrain] -= 1;
      if (terrain !== DESERT) totals[terrain] += pipsAt(order[depth]);
    },
    undo(depth, terrain) {
      terrains[order[depth]] = null;
      counts[terrain] += 1;
      if (terrain !== DESERT) totals[terrain] -= pipsAt(order[depth]);
    },
    complete: () => !bounds || RESOURCE_TERRAINS.every((t) => totals[t] >= bounds[t].min),
  }, BUDGET.terrains);

  return result.solved ? terrains : null;
}

function solveNumbers(grid, spec, terrains, rules, rng) {
  const tiles = terrains.flatMap((t, i) => (t === DESERT ? [] : [i]));
  const tokens = orderTokens(spec.numbers, rng);
  // Identical tokens are interchangeable: forcing increasing cell order removes mirror branches.
  const previousTwin = tokens.map((n, d) => (d === 0 ? -1 : tokens.lastIndexOf(n, d - 1)));
  const numbers = new Array(grid.size).fill(null);
  const cellOf = new Array(tokens.length).fill(-1);
  const vertexPips = new Array(grid.vertices.length).fill(0);
  const bounds = rules.balancedResources ? resourceBounds(spec) : null;
  const totals = zeroByTerrain();

  const conflicts = (n, m) =>
    (rules.noAdjacentRedNumbers && isRedNumber(n) && isRedNumber(m))
    || (rules.noAdjacent2and12 && isRareNumber(n) && isRareNumber(m))
    || (rules.noAdjacentSameNumbers && n === m);

  const result = search({
    size: tokens.length,
    candidates: () => rng.shuffle(tiles),
    accept(depth, cell) {
      if (numbers[cell] !== null) return false;
      const twin = previousTwin[depth];
      if (twin >= 0 && cell < cellOf[twin]) return false;
      const n = tokens[depth];
      for (const neighbor of grid.adjacency[cell]) {
        const m = numbers[neighbor];
        if (m !== null && conflicts(n, m)) return false;
      }
      const pips = pipsOf(n);
      if (rules.limitHotSpots && grid.cellVertices[cell].some((v) => vertexPips[v] + pips > HOT_SPOT_CAP)) {
        return false;
      }
      if (bounds && totals[terrains[cell]] + pips > bounds[terrains[cell]].max) return false;
      return true;
    },
    apply(depth, cell) {
      const pips = pipsOf(tokens[depth]);
      numbers[cell] = tokens[depth];
      cellOf[depth] = cell;
      grid.cellVertices[cell].forEach((v) => { vertexPips[v] += pips; });
      totals[terrains[cell]] += pips;
    },
    undo(depth, cell) {
      const pips = pipsOf(tokens[depth]);
      numbers[cell] = null;
      cellOf[depth] = -1;
      grid.cellVertices[cell].forEach((v) => { vertexPips[v] -= pips; });
      totals[terrains[cell]] -= pips;
    },
    complete: () => !bounds || RESOURCE_TERRAINS.every((t) => totals[t] >= bounds[t].min),
  }, BUDGET.numbers);

  return result.solved ? numbers : null;
}

function solveHarbors(grid, spec, terrains, rules, rng) {
  if (!rules.harborBalance) return rng.shuffle(expandCounts(spec.harbors));
  const slots = grid.harborSlots;
  const counts = { ...spec.harbors };
  const harbors = new Array(slots.length).fill(null);
  const result = search({
    size: slots.length,
    candidates: () => rng.shuffle(Object.keys(counts).filter((t) => counts[t] > 0)),
    accept: (depth, type) =>
      type === GENERIC_HARBOR || !slots[depth].touching.some((c) => terrains[c] === type),
    apply(depth, type) { harbors[depth] = type; counts[type] -= 1; },
    undo(depth, type) { harbors[depth] = null; counts[type] += 1; },
  }, BUDGET.harbors);
  return result.solved ? harbors : null;
}

function attempt(grid, spec, rules, rng, kept) {
  for (let i = 0; i < ATTEMPTS; i += 1) {
    const terrains = kept.terrains ?? solveTerrains(grid, spec, rules, rng, kept);
    if (!terrains) continue;
    const numbers = kept.numbers ?? solveNumbers(grid, spec, terrains, rules, rng);
    if (!numbers) continue;
    const harbors = kept.harbors ?? solveHarbors(grid, spec, terrains, rules, rng);
    if (!harbors) continue;
    return new Board({ specId: spec.id, terrains, numbers, harbors });
  }
  return null;
}

/**
 * @param {object} options
 * @param {string} options.specId   board size id
 * @param {object} options.rules    { ruleId: boolean }
 * @param {string} options.seed     any string; same inputs give the same board
 * @param {Board}  [options.base]   board to keep parts of
 * @param {string[]} [options.keep] parts of `base` to keep: 'terrains' | 'numbers' | 'harbors'
 * @returns {{ board: Board, relaxed: string[] }} relaxed = rules that could not be met
 */
export function generateBoard({ specId, rules, seed, base = null, keep = [] }) {
  const spec = BOARD_SPECS[specId];
  if (!spec) throw new Error(`Unknown board spec: ${specId}`);
  const grid = HexGrid.for(specId);
  const kept = Object.fromEntries(keep.map((part) => [part, base[part]]));
  if (grid.fixedHarbors) kept.harbors = grid.fixedHarbors;
  const rng = createRng([seed, specId, ruleSignature(rules), keep.join('+')].join('|'));

  const active = { ...rules };
  const relaxed = [];
  for (;;) {
    const board = attempt(grid, spec, active, rng, kept);
    if (board) {
      const results = evaluateRules(board);
      const unmet = RULE_IDS.filter((id) => active[id] && !results[id].ok);
      return { board, relaxed: [...relaxed, ...unmet] };
    }
    const next = RELAX_ORDER.find((id) => active[id]);
    if (!next) throw new Error('Board generation failed with every rule relaxed');
    active[next] = false;
    relaxed.push(next);
  }
}

/**
 * Builds the board a seed stands for, replaying any shuffles in it, so a shuffled
 * board's seed gives that same board again.
 * @returns {{ board: Board, relaxed: string[] }}
 */
export function boardFromSeed({ specId, rules, seed }) {
  const { base, steps } = parseSeed(seed);
  let result = generateBoard({ specId, rules, seed: base });
  steps.forEach(({ code }, i) => {
    result = generateBoard({
      specId,
      rules,
      seed: formatSeed(base, steps.slice(0, i + 1)),
      base: result.board,
      keep: KEEP[PART_BY_CODE[code]],
    });
  });
  return result;
}
