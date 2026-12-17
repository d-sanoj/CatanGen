import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardFromSeed, generateBoard } from '../src/services/generator.service.js';
import { nextShuffleSeed, normalizeSeed, parseSeed } from '../src/services/rng.service.js';
import { MODES } from '../src/config/rules.js';

test('shuffles add to a seed, and repeating one counts up', () => {
  assert.equal(nextShuffleSeed('windy-harbor-27', 'n'), 'windy-harbor-27-n1');
  assert.equal(nextShuffleSeed('windy-harbor-27-n1', 'n'), 'windy-harbor-27-n2');
  assert.equal(nextShuffleSeed('windy-harbor-27-n2', 't'), 'windy-harbor-27-n2t1');
  assert.equal(nextShuffleSeed('windy-harbor-27-n2t1', 'n'), 'windy-harbor-27-n2t1n1');
  assert.deepEqual(parseSeed('windy-harbor-27'), { base: 'windy-harbor-27', steps: [] });
});

test('typed seeds are tidied without losing their shuffles', () => {
  assert.equal(normalizeSeed('  Windy Harbor 27-N2T1 '), 'windy-harbor-27-n2t1');
  assert.equal(normalizeSeed('x'.repeat(60)), 'x'.repeat(40));
  assert.equal(normalizeSeed(`${'x'.repeat(40)}-n12t3`), `${'x'.repeat(40)}-n12t3`);
  assert.equal(normalizeSeed('   '), '');
});

for (const specId of ['standard', 'extended']) {
  test(`${specId}: a shuffled seed keeps the other parts of the board it came from`, () => {
    const { rules } = MODES.fair;
    for (let i = 0; i < 20; i += 1) {
      const seed = `shuffle-${i}`;
      const build = (s) => boardFromSeed({ specId, rules, seed: s }).board;
      const base = build(seed);
      assert.deepEqual(base.toJSON(), generateBoard({ specId, rules, seed }).board.toJSON(), 'plain seeds build what they always did');
      const numbers = build(`${seed}-n1`);
      assert.deepEqual(numbers.terrains, base.terrains);
      assert.notDeepEqual(numbers.numbers, base.numbers);
      const both = build(`${seed}-n1t1`);
      assert.deepEqual(both.numbers, numbers.numbers);
      assert.notDeepEqual(both.terrains, numbers.terrains);
    }
  });
}
