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

test('the whole sea frame fits inside the board panel with the same margin on every side', async () => {
  const { BOARD_MARGIN, boardBox } = await import('../src/view/BoardView.js');
  const { HEX_RADIUS } = await import('../src/view/components/geometry.js');
  for (const specId of Object.keys(BOARD_SPECS)) {
    const { board } = generateBoard({ specId, rules: {}, seed: `fit-${specId}` });
    const [x, y, width, height] = boardBox(board);
    const frame = BOARD_FRAMES[specId];
    let art;
    if (frame) {
      const k = HEX_RADIUS / frame.hexRadius;
      art = { minX: -frame.centerX * k, minY: -frame.centerY * k };
      art.maxX = art.minX + frame.width * k;
      art.maxY = art.minY + frame.height * k;
    } else {
      // The drawn sea ring: hexes of radius 1.02 around each sea cell, with a 2-unit stroke.
      const reach = HEX_RADIUS * 1.02 + 1;
      const { hexCorner } = await import('../src/model/HexGrid.js');
      const corners = board.grid.seaCells.flatMap((c) => [0, 1, 2, 3, 4, 5]
        .map((i) => hexCorner(c.x * HEX_RADIUS, c.y * HEX_RADIUS, i, reach)));
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      art = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
    }
    const margins = [art.minX - x, art.minY - y, x + width - art.maxX, y + height - art.maxY];
    const longest = Math.max(art.maxX - art.minX, art.maxY - art.minY);
    for (const margin of margins) {
      assert.ok(margin >= BOARD_MARGIN * longest - 1, `${specId}: every side keeps its margin (${margins.map(Math.round)})`);
    }
    if (frame) {
      // Left and right equal, top and bottom equal: the frame sits in the middle.
      assert.ok(Math.abs(margins[0] - margins[2]) < 1 && Math.abs(margins[1] - margins[3]) < 1, `${specId}: even margins`);
      // The frame's drop shadow reaches about 27 units below it; it must not be cut off.
      assert.ok(margins[3] > 27, `${specId}: room for the frame's shadow`);
    }
  }
});
