/**
 * Scores how balanced a board is (0–100) and describes resource odds and strong spots.
 * The score mixes five measures, each scaled 0..1 as a penalty:
 *   resource odds 35, hot spots 25, number clustering 20, terrain clumps 12, harbors 8.
 */
import { DESERT, RESOURCE_TERRAINS, isRareNumber, isRedNumber, pipsOf } from '../config/constants.js?v=202612142200';
import { evaluateRules, harborConflicts, pipsByTerrain, pipsByVertex, resourceBounds } from './rules.service.js?v=202612142200';

const WEIGHTS = Object.freeze({ resources: 35, hotSpots: 25, numbers: 20, terrain: 12, harbors: 8 });
const clamp01 = (value) => Math.min(1, Math.max(0, value));

const GRADES = Object.freeze([
  { min: 90, label: 'Excellent', tone: 'great' },
  { min: 75, label: 'Balanced', tone: 'good' },
  { min: 55, label: 'Uneven', tone: 'fair' },
  { min: 0, label: 'Wild', tone: 'poor' },
]);

function production(board) {
  const { spec } = board;
  const totals = pipsByTerrain(board);
  const bounds = resourceBounds(spec);
  const totalPips = RESOURCE_TERRAINS.reduce((sum, t) => sum + totals[t], 0);
  const landTiles = RESOURCE_TERRAINS.reduce((sum, t) => sum + spec.terrains[t], 0);
  return RESOURCE_TERRAINS.map((terrain) => {
    const pips = totals[terrain];
    let status = 'fair';
    if (pips > bounds[terrain].max) status = 'high';
    else if (pips < bounds[terrain].min) status = 'low';
    return Object.freeze({
      terrain,
      tiles: spec.terrains[terrain],
      pips,
      share: pips / totalPips,
      expectedShare: spec.terrains[terrain] / landTiles,
      perRoll: pips / 36,
      status,
    });
  });
}

/** The strongest three-tile crossroads, best first. */
function strongestSpots(board, limit = 3) {
  const { vertices } = board.grid;
  const pips = pipsByVertex(board);
  return vertices
    .map((v, i) => ({ v, pips: pips[i] }))
    .filter(({ v }) => v.cells.length === 3)
    .map(({ v, pips: total }) => {
      const tiles = v.cells
        .filter((c) => board.terrains[c] !== DESERT)
        .map((c) => ({ terrain: board.terrains[c], number: board.numbers[c] }))
        .sort((a, b) => pipsOf(b.number) - pipsOf(a.number));
      const variety = new Set(tiles.map((t) => t.terrain)).size;
      return { pips: total, variety, tiles };
    })
    .sort((a, b) => b.pips - a.pips || b.variety - a.variety)
    .slice(0, limit)
    .map(Object.freeze);
}

function penalties(board, shares) {
  const variation = shares.reduce((sum, p) => sum + Math.abs(p.share - p.expectedShare), 0) / 2;

  const vertexPips = pipsByVertex(board).filter((_, i) => board.grid.vertices[i].cells.length === 3);
  const maxSpot = Math.max(...vertexPips);
  const crowded = vertexPips.filter((p) => p >= 12).length / board.grid.size;

  let red = 0; let twins = 0; let rare = 0; let clumps = 0;
  board.grid.edges.forEach(([a, b]) => {
    const x = board.numbers[a];
    const y = board.numbers[b];
    if (x !== null && y !== null) {
      if (isRedNumber(x) && isRedNumber(y)) red += 1;
      if (x === y) twins += 1;
      if (isRareNumber(x) && isRareNumber(y)) rare += 1;
    }
    if (board.terrains[a] === board.terrains[b] && board.terrains[a] !== DESERT) clumps += 1;
  });
  const specificHarbors = board.harbors.filter((h) => h !== 'generic').length;

  return {
    resources: clamp01((variation - 0.04) / 0.16),
    hotSpots: 0.6 * clamp01((maxSpot - 12) / 3) + 0.4 * clamp01(crowded / 0.25),
    numbers: clamp01((red + 0.5 * twins + 0.5 * rare) / 4),
    terrain: clamp01(clumps / (board.grid.size / 2)),
    harbors: clamp01(harborConflicts(board) / Math.max(1, specificHarbors / 2.5)),
    maxSpot,
  };
}

/** Full analysis for the stats panel. */
export function analyzeBoard(board) {
  const shares = production(board);
  const p = penalties(board, shares);
  const lost = Object.entries(WEIGHTS).reduce((sum, [key, weight]) => sum + weight * p[key], 0);
  const score = Math.round(Math.max(0, 100 - lost));
  const grade = GRADES.find((g) => score >= g.min);
  return Object.freeze({
    score,
    grade: grade.label,
    tone: grade.tone,
    production: Object.freeze(shares),
    spots: Object.freeze(strongestSpots(board)),
    maxSpot: p.maxSpot,
    rules: evaluateRules(board),
  });
}
