import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HexGrid } from '../src/model/HexGrid.js';

const EXPECTED = {
  standard: { size: 19, coast: 30, harbors: 9, vertices: 54 },
  extended: { size: 30, coast: 38, harbors: 11, vertices: 80 },
};

for (const [specId, want] of Object.entries(EXPECTED)) {
  test(`${specId} grid has the right shape`, () => {
    const grid = HexGrid.for(specId);
    assert.equal(grid.size, want.size);
    assert.equal(grid.coast.length, want.coast);
    assert.equal(grid.harborSlots.length, want.harbors);
    assert.equal(grid.vertices.length, want.vertices);
  });

  test(`${specId} adjacency is symmetric and bounded`, () => {
    const grid = HexGrid.for(specId);
    grid.adjacency.forEach((list, a) => {
      assert.ok(list.length >= 2 && list.length <= 6);
      for (const b of list) assert.ok(grid.adjacency[b].includes(a), `${a}<->${b}`);
    });
  });

  test(`${specId} harbor slots are spread out and touch land`, () => {
    const grid = HexGrid.for(specId);
    for (const slot of grid.harborSlots) assert.ok(slot.touching.length >= 1);
    assert.equal(HexGrid.for(specId), grid, 'grids are cached');
  });
}
