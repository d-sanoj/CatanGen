import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBoard } from '../src/services/fairness.service.js';
import { generateBoard } from '../src/services/generator.service.js';
import { starterBoard } from '../src/services/layout.service.js';
import { MODES } from '../src/config/rules.js';
import { isValidBoardData } from '../src/model/Board.js';

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const scores = (mode, specId = 'standard') => Array.from({ length: 80 }, (_, i) =>
  analyzeBoard(generateBoard({ specId, rules: MODES[mode].rules, seed: `fair-${i}` }).board).score);

test('scores stay between 0 and 100 and production shares add up', () => {
  for (let i = 0; i < 40; i++) {
    const a = analyzeBoard(generateBoard({ specId: 'standard', rules: {}, seed: `bounds-${i}` }).board);
    assert.ok(a.score >= 0 && a.score <= 100);
    assert.equal(a.production.length, 5);
    const total = a.production.reduce((s, row) => s + row.share, 0);
    assert.ok(Math.abs(total - 1) < 1e-9);
  }
});

test('stricter modes score higher on average', () => {
  const random = median(scores('random'));
  const fair = median(scores('fair'));
  const tournament = median(scores('tournament'));
  assert.ok(random < fair && fair < tournament, `${random} < ${fair} < ${tournament}`);
});

test('starter boards are valid for both sizes', () => {
  for (const specId of ['standard', 'extended']) {
    const { board } = starterBoard(specId);
    assert.ok(isValidBoardData(board.toJSON()));
  }
});
