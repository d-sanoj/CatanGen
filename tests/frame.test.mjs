import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_SPECS, GENERIC_HARBOR } from '../src/config/constants.js';
import { BOARD_FRAMES } from '../src/config/frames.js';
import { MODES } from '../src/config/rules.js';
import { Board } from '../src/model/Board.js';
import { HexGrid } from '../src/model/HexGrid.js';
import { KEEP, generateBoard } from '../src/services/generator.service.js';
import { starterBoard } from '../src/services/layout.service.js';

const painted = BOARD_SPECS.standard.fixedHarbors;

test('standard harbors sit on the edges painted on the frame', () => {
  const grid = HexGrid.for('standard');
  assert.equal(grid.harborSlots.length, painted.length);
  for (const { cell, side, type } of painted) {
    const slot = grid.harborSlots.find((s) => s.cell === cell && s.side === side);
    assert.ok(slot, `cell ${cell} side ${side} is a harbor slot`);
    assert.equal(slot.type, type);
  }
  assert.deepEqual([...grid.fixedHarbors], grid.harborSlots.map((s) => s.type));
});

test('every generated or reshuffled 3-4 board keeps the painted harbors', () => {
  const { fixedHarbors } = HexGrid.for('standard');
  for (const mode of ['random', 'fair', 'tournament']) {
    for (let i = 0; i < 40; i++) {
      const { board } = generateBoard({ specId: 'standard', rules: MODES[mode].rules, seed: `frame-${i}` });
      assert.deepEqual(board.harbors, fixedHarbors);
      for (const part of Object.keys(KEEP)) {
        const again = generateBoard({ specId: 'standard', rules: MODES[mode].rules, seed: `x${i}`, base: board, keep: KEEP[part] });
        assert.deepEqual(again.board.harbors, fixedHarbors);
      }
    }
  }
  assert.deepEqual(starterBoard('standard').board.harbors, fixedHarbors);
});

test('fair harbors keep each 2:1 harbor away from its own resource', () => {
  const grid = HexGrid.for('standard');
  for (let i = 0; i < 60; i++) {
    const { board, relaxed } = generateBoard({ specId: 'standard', rules: MODES.tournament.rules, seed: `fair-${i}` });
    assert.ok(!relaxed.includes('harborBalance'));
    grid.harborSlots.forEach((slot) => {
      if (slot.type === GENERIC_HARBOR) return;
      assert.ok(slot.touching.every((c) => board.terrains[c] !== slot.type), `seed ${i}: ${slot.type} harbor`);
    });
  }
});

test('there is no harbor-only shuffle', () => {
  assert.equal(KEEP.harbors, undefined);
});

test('older saved boards with shuffled harbors still open, with the painted harbors', () => {
  const { board } = generateBoard({ specId: 'standard', rules: MODES.fair.rules, seed: 'old-link' });
  const shuffled = [...board.harbors].reverse();
  const reopened = Board.fromJSON({ ...board.toJSON(), harbors: shuffled });
  assert.ok(reopened);
  assert.deepEqual(reopened.harbors, HexGrid.for('standard').fixedHarbors);
});

test('5-6 boards have no frame and still place their own harbors', () => {
  assert.equal(BOARD_FRAMES.extended, undefined);
  assert.equal(HexGrid.for('extended').fixedHarbors, null);
});
