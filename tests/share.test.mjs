import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateBoard } from '../src/services/generator.service.js';
import { encodeBoard, decodeBoard, buildShareHash, parseShareHash } from '../src/services/share.service.js';
import { MODES } from '../src/config/rules.js';

for (const specId of ['standard', 'extended']) {
  test(`${specId}: share codes round-trip`, () => {
    for (let i = 0; i < 50; i++) {
      const { board } = generateBoard({ specId, rules: MODES.fair.rules, seed: `share-${i}` });
      assert.deepEqual(decodeBoard(encodeBoard(board)).toJSON(), board.toJSON());
    }
  });
}

test('share links carry mode, rules, seed and hidden numbers', () => {
  const settings = { mode: 'tournament', rules: MODES.tournament.rules, hideNumbers: true };
  const { board } = generateBoard({ specId: 'standard', rules: settings.rules, seed: 'link' });
  const parsed = parseShareHash(`#${buildShareHash({ board, settings, seed: 'link' })}`);
  assert.equal(parsed.invalid, false);
  assert.equal(parsed.seed, 'link');
  assert.equal(parsed.settings.mode, 'tournament');
  assert.equal(parsed.settings.hideNumbers, true);
  assert.deepEqual(parsed.settings.rules, settings.rules);
  assert.deepEqual(parsed.board.toJSON(), board.toJSON());
});

test('broken or tampered codes are rejected', () => {
  const { board } = generateBoard({ specId: 'standard', rules: MODES.fair.rules, seed: 'tamper' });
  const code = encodeBoard(board);
  assert.equal(decodeBoard(code.slice(0, -1)), null);
  assert.equal(decodeBoard(code.replace(/d/, 'f')), null, 'extra forest, missing desert');
  assert.equal(decodeBoard('garbage'), null);
  assert.equal(parseShareHash('#b=nope').invalid, true);
  assert.equal(parseShareHash(''), null);
});
