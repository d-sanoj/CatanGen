import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateBoard } from '../src/services/generator.service.js';
import { evaluateRules } from '../src/services/rules.service.js';
import { MODES, RULE_IDS } from '../src/config/rules.js';
import { BOARD_SPECS, expandCounts } from '../src/config/constants.js';
import { isValidBoardData } from '../src/model/Board.js';

const SEEDS = 150;
const sorted = (list) => [...list].sort();

for (const specId of Object.keys(BOARD_SPECS)) {
  for (const mode of ['random', 'fair', 'tournament']) {
    test(`${specId} / ${mode}: ${SEEDS} boards are valid and meet every rule`, () => {
      const rules = MODES[mode].rules;
      for (let i = 0; i < SEEDS; i++) {
        const { board, relaxed } = generateBoard({ specId, rules, seed: `test-${i}` });
        assert.ok(isValidBoardData(board.toJSON()), `seed ${i} is a valid board`);
        assert.deepEqual(relaxed, [], `seed ${i} relaxed ${relaxed}`);
        const results = evaluateRules(board);
        for (const id of RULE_IDS) {
          if (rules[id]) assert.ok(results[id].ok, `seed ${i} breaks ${id}`);
        }
      }
    });
  }

  test(`${specId}: tile and token counts match the box`, () => {
    const spec = BOARD_SPECS[specId];
    const { board } = generateBoard({ specId, rules: MODES.fair.rules, seed: 'counts' });
    assert.deepEqual(sorted(board.terrains), sorted(expandCounts(spec.terrains)));
    assert.equal(board.tokenIndices().length, spec.numbers.length);
    for (const d of board.desertIndices()) assert.equal(board.numbers[d], null);
  });
}

test('same seed gives the same board, other seeds differ', () => {
  const opts = { specId: 'standard', rules: MODES.fair.rules };
  const a = generateBoard({ ...opts, seed: 'windy-harbor-27' }).board.toJSON();
  const b = generateBoard({ ...opts, seed: 'windy-harbor-27' }).board.toJSON();
  const c = generateBoard({ ...opts, seed: 'quiet-quarry-04' }).board.toJSON();
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('reshuffling numbers keeps terrain and harbors', () => {
  const rules = MODES.tournament.rules;
  const { board: base } = generateBoard({ specId: 'standard', rules, seed: 'base' });
  const { board } = generateBoard({ specId: 'standard', rules, seed: 'again', base, keep: ['terrains', 'harbors'] });
  assert.deepEqual(board.terrains, base.terrains);
  assert.deepEqual(board.harbors, base.harbors);
  assert.ok(evaluateRules(board).noAdjacentRedNumbers.ok);
});
