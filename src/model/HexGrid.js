/**
 * Hex geometry for one board spec (pointy-top hexes, axial coordinates).
 * Built once per spec and cached; every value is in unit space (hex radius = 1).
 */
import { BOARD_SPECS } from '../config/constants.js?v=202612142130';

const SQRT3 = Math.sqrt(3);

/** Axial direction for each hex side; side i runs from corner i to corner i + 1. */
export const HEX_DIRECTIONS = Object.freeze([
  [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1],
]);

const cellKey = (q, r) => `${q},${r}`;
const pointKey = (x, y) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

export const axialToPixel = (q, r) => ({ x: SQRT3 * (q + r / 2), y: 1.5 * r });

export const hexCorner = (cx, cy, i, radius = 1) => {
  const angle = (Math.PI / 180) * (60 * i - 30);
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
};

/** Lays out rows of hexes (e.g. 3-4-5-4-3) as a centred, symmetric board. */
function buildCells(rows) {
  const middle = (rows.length - 1) / 2;
  const widest = Math.max(...rows);
  const shift = widest % 2 === 0 ? 0.5 : 0;
  const cells = [];
  rows.forEach((count, row) => {
    const r = row - middle;
    const qStart = Math.round(-(count - 1) / 2 - r / 2 + shift);
    for (let col = 0; col < count; col += 1) {
      const q = qStart + col;
      cells.push({ index: cells.length, q, r, row, col, ...axialToPixel(q, r) });
    }
  });
  const cx = cells.reduce((sum, c) => sum + c.x, 0) / cells.length;
  const cy = cells.reduce((sum, c) => sum + c.y, 0) / cells.length;
  return cells.map((c) => Object.freeze({ ...c, x: c.x - cx, y: c.y - cy }));
}

function buildVertices(cells) {
  const vertices = [];
  const byKey = new Map();
  const cellVertices = cells.map((cell) =>
    Array.from({ length: 6 }, (_, i) => {
      const { x, y } = hexCorner(cell.x, cell.y, i);
      const key = pointKey(x, y);
      let vertex = byKey.get(key);
      if (!vertex) {
        vertex = { id: vertices.length, x, y, cells: [] };
        byKey.set(key, vertex);
        vertices.push(vertex);
      }
      vertex.cells.push(cell.index);
      return vertex.id;
    }),
  );
  return {
    vertices: vertices.map((v) => Object.freeze({ ...v, cells: Object.freeze(v.cells) })),
    cellVertices: cellVertices.map(Object.freeze),
  };
}

/** Coastal sides in clockwise order, starting at the top of the board. */
function buildCoast(cells, neighbors, cellVertices, vertices) {
  const coast = [];
  cells.forEach((cell) => {
    neighbors[cell.index].forEach((neighbor, side) => {
      if (neighbor !== -1) return;
      const v1 = cellVertices[cell.index][side];
      const v2 = cellVertices[cell.index][(side + 1) % 6];
      const mx = (vertices[v1].x + vertices[v2].x) / 2;
      const my = (vertices[v1].y + vertices[v2].y) / 2;
      const length = Math.hypot(mx - cell.x, my - cell.y);
      const angle = (Math.atan2(my, mx) + Math.PI * 2.5) % (Math.PI * 2);
      coast.push({
        cell: cell.index, side, v1, v2, mx, my,
        nx: (mx - cell.x) / length, ny: (my - cell.y) / length, angle,
      });
    });
  });
  return coast.sort((a, b) => a.angle - b.angle);
}

/** Spreads harbors evenly around the coast so no two share a corner. */
function pickHarborSlots(coast, count, vertices) {
  const total = coast.length;
  const step = total / count;
  let best = null;
  for (let offset = 0; offset < Math.ceil(step); offset += 1) {
    const picks = Array.from({ length: count }, (_, i) => Math.floor(offset + i * step) % total)
      .sort((a, b) => a - b);
    const gaps = picks.map((p, i) => (picks[(i + 1) % count] - p + total) % total || total);
    const minGap = Math.min(...gaps);
    if (minGap >= 2 && (!best || minGap > best.minGap)) best = { picks, minGap };
  }
  if (!best) throw new Error('Coast too short for harbors');
  return best.picks.map((p) => {
    const edge = coast[p];
    const touching = [...new Set([...vertices[edge.v1].cells, ...vertices[edge.v2].cells])];
    return Object.freeze({ ...edge, touching: Object.freeze(touching) });
  });
}

/** Harbor slots pinned to given coastal sides (a board frame with painted harbors). */
function fixedHarborSlots(coast, fixed, vertices) {
  return fixed
    .map(({ cell, side, type }) => {
      const at = coast.findIndex((edge) => edge.cell === cell && edge.side === side);
      if (at === -1) throw new Error(`Harbor at cell ${cell} side ${side} is not on the coast`);
      return { at, type };
    })
    .sort((a, b) => a.at - b.at)
    .map(({ at, type }) => {
      const edge = coast[at];
      const touching = [...new Set([...vertices[edge.v1].cells, ...vertices[edge.v2].cells])];
      return Object.freeze({ ...edge, type, touching: Object.freeze(touching) });
    });
}

function buildSeaRing(cells, has) {
  const seen = new Set();
  const sea = [];
  cells.forEach((cell) => {
    HEX_DIRECTIONS.forEach(([dq, dr]) => {
      const q = cell.q + dq;
      const r = cell.r + dr;
      const key = cellKey(q, r);
      if (has(key) || seen.has(key)) return;
      seen.add(key);
      const origin = axialToPixel(cells[0].q, cells[0].r);
      const p = axialToPixel(q, r);
      sea.push(Object.freeze({ q, r, x: p.x - origin.x + cells[0].x, y: p.y - origin.y + cells[0].y }));
    });
  });
  return sea;
}

const cache = new Map();

export class HexGrid {
  /** Cached grid for a spec id. */
  static for(specId) {
    if (!cache.has(specId)) {
      const spec = BOARD_SPECS[specId];
      if (!spec) throw new Error(`Unknown board spec: ${specId}`);
      cache.set(specId, new HexGrid(spec));
    }
    return cache.get(specId);
  }

  constructor(spec) {
    this.spec = spec;
    this.cells = Object.freeze(buildCells(spec.rows));
    this.size = this.cells.length;

    const index = new Map(this.cells.map((c) => [cellKey(c.q, c.r), c.index]));
    this.neighbors = Object.freeze(this.cells.map((c) =>
      Object.freeze(HEX_DIRECTIONS.map(([dq, dr]) => index.get(cellKey(c.q + dq, c.r + dr)) ?? -1))));
    this.adjacency = Object.freeze(this.neighbors.map((list) => Object.freeze(list.filter((n) => n >= 0))));
    this.edges = Object.freeze(this.adjacency.flatMap((list, a) =>
      list.filter((b) => b > a).map((b) => Object.freeze([a, b]))));

    const { vertices, cellVertices } = buildVertices(this.cells);
    this.vertices = Object.freeze(vertices);
    this.cellVertices = Object.freeze(cellVertices);

    this.coast = Object.freeze(buildCoast(this.cells, this.neighbors, cellVertices, vertices).map(Object.freeze));
    const harborCount = Object.values(spec.harbors).reduce((a, b) => a + b, 0);
    this.harborSlots = Object.freeze(spec.fixedHarbors
      ? fixedHarborSlots(this.coast, spec.fixedHarbors, vertices)
      : pickHarborSlots(this.coast, harborCount, vertices));
    /** Harbor types in slot order when they are painted on and never shuffle, else null. */
    this.fixedHarbors = spec.fixedHarbors ? Object.freeze(this.harborSlots.map((slot) => slot.type)) : null;
    this.seaCells = Object.freeze(buildSeaRing(this.cells, (key) => index.has(key)));

    /** Cell indices from the centre outwards (ties keep reading order). */
    this.centerOrder = Object.freeze(this.cells
      .map((c) => ({ i: c.index, d: Math.round(Math.hypot(c.x, c.y) * 1000) }))
      .sort((a, b) => a.d - b.d || a.i - b.i)
      .map((c) => c.i));

    const xs = this.seaCells.map((c) => c.x);
    const ys = this.seaCells.map((c) => c.y);
    this.bounds = Object.freeze({
      minX: Math.min(...xs) - 1, maxX: Math.max(...xs) + 1,
      minY: Math.min(...ys) - 1, maxY: Math.max(...ys) + 1,
    });
    Object.freeze(this);
  }
}
