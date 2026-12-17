/**
 * Page-level checks: the real index.html and controllers running in jsdom,
 * driven through the same clicks, switches and keys a player uses.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOARD_SPECS, DESERT } from '../src/config/constants.js';
import { MODES, RULES, RULE_IDS } from '../src/config/rules.js';
import { evaluateRules } from '../src/services/rules.service.js';
import { generateBoard } from '../src/services/generator.service.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORAGE_KEY = 'catangen:v1';

// The page tests need jsdom (npm run test:setup). Without it they are skipped, not failed.
let openPage = null;
try {
  ({ openPage } = await import('./support/page.mjs'));
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
const pageTest = (name, fn) => test(name, { skip: openPage ? false : 'needs jsdom: run npm run test:setup' }, fn);

/** The token set each board size must have, as "number:count". */
const EXPECTED_TOKENS = {
  standard: { 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 1 },
  extended: { 2: 2, 3: 3, 4: 3, 5: 3, 6: 3, 8: 3, 9: 3, 10: 3, 11: 3, 12: 2 },
};

function countTokens(numbers) {
  const counts = {};
  numbers.filter((n) => n !== null).forEach((n) => { counts[n] = (counts[n] ?? 0) + 1; });
  return counts;
}

/** Checks the board in state and what the page draws for it. */
function assertTokensRight(page) {
  const { board } = page.state;
  const expected = EXPECTED_TOKENS[board.specId];
  const total = Object.values(expected).reduce((a, b) => a + b, 0);
  assert.deepEqual(countTokens(board.numbers), Object.fromEntries(Object.entries(expected).map(([k, v]) => [k, v])));
  board.terrains.forEach((terrain, i) => {
    if (terrain === DESERT) assert.equal(board.numbers[i], null, 'the desert has no token');
    else assert.notEqual(board.numbers[i], null, 'every resource tile has a token');
  });
  const drawn = page.tokens();
  assert.equal(drawn.length, total);
  drawn.forEach((token) => {
    const index = Number(token.dataset.index);
    const number = board.numbers[index];
    const text = token.querySelector('.token__number');
    assert.equal(text.textContent, String(number));
    const red = number === 6 || number === 8;
    assert.equal(text.getAttribute('fill'), red ? '#b3261e' : '#3b2a1a', `${number} ink`);
  });
}

/** Every rule that is on and wasn't relaxed must hold on the board shown. */
function assertRulesHold(page) {
  const { board, settings, relaxed } = page.state;
  const results = evaluateRules(board);
  RULE_IDS.filter((id) => settings.rules[id] && !relaxed.includes(id))
    .forEach((id) => assert.ok(results[id].ok, `${id} should hold`));
}

pageTest('a fresh visit draws the painted 3-4 player board with no errors', async () => {
  const page = await openPage();
  try {
    assert.ok(page.$('#board .frame image'), 'painted frame is drawn');
    assert.equal(page.$$('#board .tiles .tile image').length, 19, '19 resource tiles');
    assertTokensRight(page);
    assert.ok(page.win.location.hash.includes('b='), 'the address holds the board');
    assert.equal(page.state.settings.mode, 'fair');
    assert.equal(page.$('input[name="mode"][value="fair"]').checked, true);
    await page.wait(20);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('each mode builds a board that meets its rules', async () => {
  const page = await openPage();
  try {
    for (const mode of ['random', 'fair', 'tournament']) {
      page.set(`input[name="mode"][value="${mode}"]`);
      assert.equal(page.state.settings.mode, mode);
      assert.deepEqual(page.state.settings.rules, MODES[mode].rules);
      RULES.forEach((rule) => {
        const box = page.$(`input[name="rule:${rule.id}"]`);
        assert.equal(box.checked, MODES[mode].rules[rule.id]);
        assert.equal(box.disabled, false);
      });
      assertTokensRight(page);
      assertRulesHold(page);
      for (let i = 0; i < 5; i += 1) {
        page.click('[data-action="generate"]');
        assertTokensRight(page);
        assertRulesHold(page);
      }
    }
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('beginner mode shows the fixed starter board and pauses rules and reshuffles', async () => {
  const page = await openPage();
  try {
    page.set('input[name="mode"][value="beginner"]');
    const first = page.state.board;
    assertTokensRight(page);
    RULES.forEach((rule) => assert.equal(page.$(`input[name="rule:${rule.id}"]`).disabled, true));
    assert.equal(page.$('.panel__note').hidden, false);
    assert.equal(page.$('[data-action="reshuffle-numbers"]').disabled, true);
    assert.equal(page.$('[data-action="reshuffle-terrain"]').disabled, true);
    page.click('[data-action="generate"]');
    assert.deepEqual(page.state.board.toJSON(), first.toJSON(), 'the starter board never changes');
    page.set('input[name="mode"][value="fair"]');
    assert.equal(page.$('[data-action="reshuffle-numbers"]').disabled, false);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('every fair rule can be switched on and off on its own', async () => {
  const page = await openPage();
  try {
    page.set('input[name="mode"][value="random"]');
    for (const rule of RULES) {
      page.set(`input[name="rule:${rule.id}"]`, true);
      assert.equal(page.state.settings.rules[rule.id], true, `${rule.id} on`);
      assert.equal(page.state.settings.mode, 'custom');
      assert.equal(page.$('.chip').hidden, false, 'Custom chip shows');
      assertTokensRight(page);
      assertRulesHold(page);
      page.set(`input[name="rule:${rule.id}"]`, false);
      assert.equal(page.state.settings.rules[rule.id], false, `${rule.id} off`);
      assert.equal(page.state.settings.mode, 'random', 'back to Random when nothing is on');
      assertTokensRight(page);
    }
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the 5-6 player board has 30 tiles, 28 tokens and the drawn sea', async () => {
  const page = await openPage();
  try {
    page.set('input[name="players"][value="extended"]');
    const { board } = page.state;
    assert.equal(board.specId, 'extended');
    assert.equal(board.terrains.length, 30);
    assert.equal(board.desertIndices().length, 2);
    assert.equal(page.$('#board .frame'), null, 'no painted frame for 5-6 yet');
    assert.equal(page.$$('#board .tiles .tile').length, 30);
    const harborCount = Object.values(BOARD_SPECS.extended.harbors).reduce((a, b) => a + b, 0);
    assert.equal(board.harbors.length, harborCount);
    assertTokensRight(page);
    for (const mode of ['random', 'fair', 'tournament', 'beginner']) {
      page.set(`input[name="mode"][value="${mode}"]`);
      assertTokensRight(page);
      assertRulesHold(page);
    }
    page.set('input[name="players"][value="standard"]');
    assert.equal(page.state.board.terrains.length, 19);
    assert.ok(page.$('#board .frame image'));
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('reshuffling numbers keeps the resources, and reshuffling resources keeps the numbers', async () => {
  const page = await openPage();
  try {
    for (const players of ['standard', 'extended']) {
      page.set(`input[name="players"][value="${players}"]`);
      page.set('input[name="mode"][value="fair"]');
      for (let i = 0; i < 4; i += 1) {
        const before = page.state.board;
        page.click('[data-action="reshuffle-numbers"]');
        const after = page.state.board;
        assert.deepEqual(after.terrains, before.terrains, 'resources stay');
        assert.deepEqual(after.harbors, before.harbors, 'harbors stay');
        assertTokensRight(page);
        assertRulesHold(page);

        const prior = page.state.board;
        page.click('[data-action="reshuffle-terrain"]');
        const next = page.state.board;
        assert.deepEqual(next.numbers, prior.numbers, 'numbers stay');
        assert.deepEqual(next.desertIndices(), prior.desertIndices(), 'desert stays');
        assert.deepEqual(next.harbors, prior.harbors, 'harbors stay');
        assertTokensRight(page);
      }
    }
    assert.match(page.$('[data-action="reshuffle-terrain"]').textContent, /Resources/);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('probability dots switch on and off', async () => {
  const page = await openPage();
  try {
    const svg = () => page.$('#board svg');
    assert.equal(svg().classList.contains('hide-pips'), false);
    page.set('input[name="showPips"]', false);
    assert.equal(svg().classList.contains('hide-pips'), true);
    assert.equal(page.state.settings.showPips, false);
    page.set('input[name="showPips"]', true);
    assert.equal(svg().classList.contains('hide-pips'), false);
  } finally { page.close(); }
});

pageTest('hidden numbers flip one at a time, all at once, and hide again', async () => {
  const page = await openPage();
  try {
    page.set('input[name="hideNumbers"]', true);
    const total = page.tokens().length;
    assert.equal(page.hiddenTokens().length, total, 'all face down');
    assert.equal(page.$('#board svg').classList.contains('is-hide-mode'), true);
    assert.equal(page.$('[data-action="hide-all"]').disabled, true);
    assert.equal(page.$('.stats .notice--quiet').hidden, false, 'odds wait until all flipped');

    // Tap a token.
    const first = page.hiddenTokens()[0];
    page.click(first.querySelector('.token__back'));
    assert.equal(first.classList.contains('is-hidden'), false);
    assert.equal(page.hiddenTokens().length, total - 1);

    // Keyboard: Enter on a focused token.
    const second = page.hiddenTokens()[0];
    second.dispatchEvent(new page.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    assert.equal(second.classList.contains('is-hidden'), false);

    page.click('[data-action="reveal-next"]');
    assert.equal(page.hiddenTokens().length, total - 3);

    page.click('[data-action="reveal-all"]');
    assert.equal(page.hiddenTokens().length, 0);
    assert.equal(page.$('[data-action="reveal-all"]').disabled, true);
    assert.equal(page.$('[data-action="reveal-next"]').disabled, true);

    page.click('[data-action="hide-all"]');
    assert.equal(page.hiddenTokens().length, total);

    // A new board in hide mode starts face down too.
    page.click('[data-action="generate"]');
    assert.equal(page.hiddenTokens().length, page.tokens().length);

    // Hidden tokens never show their number in an exported image.
    const shot = page.app.views.board.snapshot();
    assert.equal(shot.querySelectorAll('.token__front').length, 0);

    page.set('input[name="hideNumbers"]', false);
    assert.equal(page.hiddenTokens().length, 0);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the balance panel shows a score and a line per rule', async () => {
  const page = await openPage();
  try {
    for (let i = 0; i < 5; i += 1) {
      const score = Number(page.$('.score__value').textContent);
      assert.ok(Number.isFinite(score) && score >= 0 && score <= 100, `score ${score}`);
      assert.ok(page.$('.score__grade').textContent.length > 0);
      assert.equal(page.$$('.checks > li').length, RULES.length);
      assert.ok(page.$$('.production > li').length >= 5, 'odds for each resource');
      assert.ok(page.$$('.spots > li').length > 0, 'strongest spots listed');
      page.click('[data-action="generate"]');
    }
  } finally { page.close(); }
});

pageTest('a seed always builds the same board, and the link reopens it', async () => {
  const page = await openPage();
  let hash;
  let json;
  try {
    const seed = page.$('#seed-input');
    seed.value = 'windy-harbor-27';
    page.$('.seed-form').dispatchEvent(new page.win.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(page.state.seed, 'windy-harbor-27');
    json = JSON.stringify(page.state.board.toJSON());
    page.click('[data-action="generate"]');
    seed.value = 'windy-harbor-27';
    page.$('.seed-form').dispatchEvent(new page.win.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(JSON.stringify(page.state.board.toJSON()), json, 'same seed, same board');

    page.set('input[name="hideNumbers"]', true);
    hash = page.win.location.hash.slice(1);
    await page.click('[data-action="share"]');
    await page.wait(5);
    assert.equal(page.copied.at(-1), page.win.location.href, 'Copy link copies this board');
    assert.ok(page.toasts().some((t) => /Link copied/.test(t)));

    // Empty seed asks for a word.
    seed.value = '   ';
    page.$('.seed-form').dispatchEvent(new page.win.Event('submit', { bubbles: true, cancelable: true }));
    assert.ok(page.toasts().some((t) => /Type a word/.test(t)));
  } finally { page.close(); }

  const reopened = await openPage({ hash });
  try {
    assert.equal(JSON.stringify(reopened.state.board.toJSON()), json);
    assert.equal(reopened.state.seed, 'windy-harbor-27');
    assert.equal(reopened.state.settings.hideNumbers, true);
    assert.equal(reopened.hiddenTokens().length, reopened.tokens().length, 'opened face down');
    assert.deepEqual(reopened.errors, []);
  } finally { reopened.close(); }

  const extended = generateBoard({ specId: 'extended', rules: MODES.fair.rules, seed: 'x' }).board;
  assert.ok(extended, 'extended board generates');
});

pageTest('a broken link gives a fresh board and a warning instead of an error', async () => {
  const page = await openPage({ hash: 'b=not-a-board&m=fair' });
  try {
    assertTokensRight(page);
    assert.ok(page.toasts().some((t) => /couldn.t be read/.test(t)));
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('Save PNG embeds the painted art from the site itself', async () => {
  const page = await openPage();
  try {
    const { inlineImages } = await import('../src/services/export.service.js');
    const shot = page.app.views.board.snapshot();
    const images = [...shot.querySelectorAll('image')];
    assert.ok(images.length >= 20, 'frame and tiles are images');
    await inlineImages(shot);
    images.forEach((image) => assert.match(image.getAttribute('href'), /^data:image\/(webp|png);base64,/));
    assert.deepEqual(page.outside, [], 'nothing fetched from outside the site');

    // jsdom can't paint, so stand in for the image decoder and canvas and check the rest of the flow.
    const { win } = page;
    const drawn = [];
    const downloads = [];
    win.URL.createObjectURL = () => 'blob:catangen-test';
    win.URL.revokeObjectURL = () => {};
    globalThis.URL.createObjectURL = win.URL.createObjectURL;
    globalThis.URL.revokeObjectURL = win.URL.revokeObjectURL;
    globalThis.Image = class {
      set src(value) { this.source = value; setTimeout(() => this.onload?.(), 0); }
    };
    win.HTMLCanvasElement.prototype.getContext = function getContext() {
      return { drawImage: (...args) => drawn.push(args), fillRect() {} };
    };
    win.HTMLCanvasElement.prototype.toBlob = function toBlob(done, type) {
      done(new win.Blob(['png'], { type }));
    };
    win.HTMLAnchorElement.prototype.click = function click() { downloads.push(this.download); };

    page.click('[data-action="export"]');
    await page.wait(100);
    assert.equal(drawn.length, 1, 'the board was drawn onto the canvas');
    assert.match(downloads[0], /^catangen-.+\.png$/);
    assert.ok(page.toasts().some((t) => /Board saved as a PNG/.test(t)));

    // When the browser can't draw the image, the player gets a message instead of nothing.
    globalThis.Image = class { set src(value) { setTimeout(() => this.onerror?.(), 0); } };
    page.click('[data-action="export"]');
    await page.wait(100);
    assert.ok(page.toasts().some((t) => /couldn.t save the image/.test(t)));
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('Print opens the print dialog and fills the print summary', async () => {
  const page = await openPage();
  try {
    page.click('[data-action="print"]');
    assert.equal(page.printed.length, 1);
    assert.ok(page.$('#print-summary').textContent.length > 10);
  } finally { page.close(); }
});

pageTest('new board and both reshuffles play the sheep dealer animation', async () => {
  const page = await openPage();
  const realTimeout = globalThis.setTimeout;
  try {
    const { win } = page;
    let calls = [];
    win.Element.prototype.animate = function animate(keyframes, options) {
      const offsets = keyframes.map((k) => k.offset).filter((o) => o !== undefined);
      // Real browsers throw on offsets that go backwards or leave 0..1.
      assert.ok(offsets.every((o, i) => o >= 0 && o <= 1 && (i === 0 || o >= offsets[i - 1])), 'keyframe offsets run forwards');
      calls.push({ el: this, keyframes, options });
      return { cancel() {} };
    };
    const onBoard = (selector) => calls.filter((c) => c.el.matches(selector) && !c.el.closest('.deal-dealer, .deal-ghost'));
    const dealer = () => page.$('.board-svg .deal-dealer');

    page.click('[data-action="generate"]');
    assert.ok(dealer(), 'the sheep dealer comes in');
    for (const part of ['body-layer', 'head-layer', 'arm']) {
      assert.ok(calls.some((c) => c.el.matches(`.deal-dealer__${part}`)), `the dealer's ${part} moves`);
    }
    assert.equal(page.$$('.board-svg .deal-ghost .tile').length, 19, 'the old tiles gather into the pile');
    assert.equal(onBoard('.tiles .tile').length, 19, 'every new tile is dealt');
    assert.equal(onBoard('.tokens .token').length, 18, 'every number is pushed off and placed');
    assert.equal(onBoard('.robbers > *').length, 1, 'the robber is moved too');
    const robber = onBoard('.robbers > *')[0].keyframes.at(-1).transform;
    assert.match(robber, /rotate\(0deg\)/, 'the robber ends upright');
    const tile = onBoard('.tiles .tile')[0].keyframes;
    assert.equal(tile.at(-1).opacity, 1, 'tiles end on the board');
    assert.ok(page.$('.board-svg').classList.contains('is-dealing'));
    await page.wait(600);
    assert.ok(dealer(), 'the dealer is still dealing after 0.6 s');
    assert.ok(page.$('.board-svg').classList.contains('is-dealing'), 'nothing restarts or cuts the deal short');

    // A new click skips straight to the next board: one dealer, no leftovers.
    calls = [];
    const terrainsBefore = [...page.state.board.terrains];
    page.click('[data-action="reshuffle-numbers"]');
    assert.equal(page.$$('.deal-dealer').length, 1, 'the old deal is dropped');
    assert.equal(onBoard('.tiles .tile').length, 0, 'tiles stay put when only numbers shuffle');
    assert.equal(page.$$('.board-svg .deal-ghost .tile').length, 0);
    assert.equal(onBoard('.tokens .token').length, 18, 'the dealer places every number');
    assert.deepEqual([...page.state.board.terrains], terrainsBefore);

    // Speed time up so the show ends, then everything the dealer brought is gone.
    globalThis.setTimeout = (fn, ms, ...args) => realTimeout(fn, ms > 1000 ? 5 : ms, ...args);
    calls = [];
    page.click('[data-action="reshuffle-terrain"]');
    const desert = page.$$('.board-svg .tiles .tile--desert');
    assert.equal(onBoard('.tiles .tile').length, 19 - desert.length, 'resources deal, the desert stays');
    assert.equal(onBoard('.robbers > *').length, 0, 'the robber stays on the desert');
    await page.wait(50);
    globalThis.setTimeout = realTimeout;
    assert.equal(dealer(), null, 'the dealer leaves after the deal');
    assert.equal(page.$('.board-svg .deal-ghost'), null, 'the old pile is cleared after the deal');
    assert.ok(!page.$('.board-svg').classList.contains('is-dealing'));

    calls = [];
    page.set('input[name="showPips"]', false);
    page.set('input[name="players"][value="extended"]');
    assert.equal(onBoard('.tiles .tile').length, 0, 'other changes rebuild without the deal');

    calls = [];
    win.matchMedia = (query) => ({ matches: query.includes('reduce'), addEventListener() {}, removeEventListener() {} });
    page.click('[data-action="generate"]');
    assert.deepEqual(calls.map((c) => c.el.tagName.toLowerCase()), ['svg'], 'reduced motion: one quick fade');
    assert.equal(page.$('.board-svg .deal-ghost'), null);
    assert.equal(dealer(), null, 'reduced motion: no dealer');
    assert.deepEqual(page.errors, []);
  } finally { globalThis.setTimeout = realTimeout; page.close(); }
});

pageTest('hidden numbers stay hidden while the dealer places them', async () => {
  const page = await openPage();
  try {
    const { win } = page;
    const calls = [];
    win.Element.prototype.animate = function animate(keyframes, options) {
      calls.push({ el: this, keyframes, options });
      return { cancel() {} };
    };
    page.set('input[name="hideNumbers"]', true);
    calls.length = 0;
    page.click('[data-action="reshuffle-numbers"]');
    const fronts = calls.filter((c) => c.el.matches('.token__front') && !c.el.closest('.deal-dealer'));
    assert.equal(fronts.length, 18);
    assert.ok(fronts.every((c) => c.keyframes.every((k) => /scaleX\(0\)/.test(k.transform))), 'no number ever shows face up');
    assert.ok(page.$$('.board-svg .tokens .token').length === 18
      && [...page.$$('.board-svg .tokens .token')].every((t) => t.classList.contains('is-hidden')));
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('flipping numbers plays a tap or a sweep that turns each token as the hoof passes', async () => {
  const page = await openPage();
  try {
    const { win } = page;
    const calls = [];
    win.Element.prototype.animate = function animate(keyframes, options) {
      calls.push({ el: this, keyframes, options });
      return { cancel() {} };
    };
    page.set('input[name="hideNumbers"]', true);
    await page.wait(20);
    calls.length = 0;
    page.click('.board-svg .tokens .token');
    assert.ok(page.$('.board-svg .deal-dealer'), 'one tap brings the dealer in');
    const flipped = [...page.$$('.board-svg .tokens .token')].filter((t) => !t.classList.contains('is-hidden'));
    assert.equal(flipped.length, 1);
    assert.ok(parseFloat(flipped[0].style.getPropertyValue('--stagger')) > 0, 'the token turns when the hoof lands');

    calls.length = 0;
    page.click('[data-action="reveal-all"]');
    const delays = [...page.$$('.board-svg .tokens .token')].map((t) => parseFloat(t.style.getPropertyValue('--stagger')) || 0);
    assert.ok(new Set(delays).size > 5, 'the sweep turns tokens one after another');
    assert.equal(page.$$('.board-svg .deal-dealer').length, 1);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the building costs button and pop-up are gone', async () => {
  const page = await openPage();
  try {
    assert.equal(page.$('#costs-open'), null);
    assert.equal(page.$('#costs'), null);
    assert.ok(!/building costs/i.test(page.doc.body.textContent));
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('with animations off every change is instant, and it is on by default', async () => {
  const page = await openPage();
  try {
    const { win } = page;
    const calls = [];
    win.Element.prototype.animate = function animate(keyframes, options) {
      calls.push({ el: this, keyframes, options });
      return { cancel() {} };
    };
    const toggle = page.$('input[name="animations"]');
    assert.ok(toggle, 'there is an Animations switch');
    assert.equal(toggle.checked, true, 'on by default');
    assert.ok(!page.doc.documentElement.classList.contains('no-motion'));

    // Switching off mid-deal skips straight to the finished board.
    page.click('[data-action="generate"]');
    assert.ok(page.$('.board-svg .deal-dealer'));
    page.set('input[name="animations"]', false);
    assert.equal(page.$('.board-svg .deal-dealer'), null, 'the running deal stops');
    assert.ok(page.doc.documentElement.classList.contains('no-motion'));

    calls.length = 0;
    for (const action of ['generate', 'reshuffle-numbers', 'reshuffle-terrain']) {
      const before = page.state.board;
      page.click(`[data-action="${action}"]`);
      assert.notEqual(page.state.board, before, `${action} still changes the board`);
    }
    assert.equal(calls.length, 0, 'nothing moves');
    assert.equal(page.$('.board-svg .deal-dealer'), null, 'no dealer');
    assert.equal(page.$('.board-svg .deal-ghost'), null, 'no pile');
    assert.ok(!page.$('.board-svg').classList.contains('is-dealing'));

    page.set('input[name="hideNumbers"]', true);
    page.click('[data-action="reveal-all"]');
    assert.equal(calls.length, 0, 'flipping plays no tap or sweep');
    const tokens = [...page.$$('.board-svg .tokens .token')];
    assert.ok(tokens.every((t) => !t.classList.contains('is-hidden')));
    assert.ok(tokens.every((t) => t.style.getPropertyValue('--stagger') === '0ms'), 'all flip at once');
    assert.ok(page.$('.board-svg').classList.contains('no-anim'), 'the flip itself is instant');

    // Back on: the dealer comes back.
    page.set('input[name="animations"]', true);
    assert.ok(!page.doc.documentElement.classList.contains('no-motion'));
    page.click('[data-action="generate"]');
    assert.ok(page.$('.board-svg .deal-dealer'), 'the dealer is back');
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the animations choice is remembered', async () => {
  const page = await openPage();
  let storage;
  try {
    page.set('input[name="animations"]', false);
    await page.wait(250); // settings save shortly after a change
    const store = page.win.localStorage;
    storage = Object.fromEntries([...Array(store.length).keys()].map((i) => [store.key(i), store.getItem(store.key(i))]));
  } finally { page.close(); }
  assert.ok(Object.keys(storage).length, 'settings are saved');
  const again = await openPage({ storage });
  try {
    assert.equal(again.$('input[name="animations"]').checked, false);
  } finally { again.close(); }
});

pageTest('the About pop-up holds the disclaimer, and the shortcut hints are gone', async () => {
  const page = await openPage();
  try {
    const dialog = page.$('#about');
    const opener = page.$('#about-open');
    assert.equal(dialog.tagName, 'DIALOG');
    assert.match(opener.textContent, /About/);
    assert.equal(dialog.hasAttribute('open'), false);
    opener.click();
    assert.equal(dialog.hasAttribute('open'), true);
    assert.match(page.$('#about .about__text').textContent, /not affiliated/i);
    page.click('#about .popup__close');
    assert.equal(dialog.hasAttribute('open'), false);
    assert.equal(page.$('.topbar__hint'), null, 'no shortcuts line in the top bar');
    assert.ok([...page.$$('button[title]')].every((b) => !/\([A-Z]\)/.test(b.title)), 'no key letters in tooltips');
    assert.ok(!/affiliated/i.test(page.$('.footer').textContent), 'the footer holds only the meadow');
    const before = page.state.board;
    page.key('g');
    assert.notEqual(page.state.board, before, 'the keys still work');
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the sidebar fades at the bottom only while more of it is below', async () => {
  const page = await openPage();
  try {
    const sidebar = page.$('.sidebar');
    Object.defineProperty(sidebar, 'scrollHeight', { configurable: true, value: 900 });
    Object.defineProperty(sidebar, 'clientHeight', { configurable: true, value: 500 });
    sidebar.scrollTop = 0;
    sidebar.dispatchEvent(new page.win.Event('scroll'));
    assert.ok(sidebar.classList.contains('has-more'), 'fades while panels are below the edge');
    Object.defineProperty(sidebar, 'scrollTop', { configurable: true, value: 400 });
    sidebar.dispatchEvent(new page.win.Event('scroll'));
    assert.ok(!sidebar.classList.contains('has-more'), 'no fade once scrolled to the end');
  } finally { page.close(); }
});

pageTest('the seed and a Share pop-up sit in the top bar, before About', async () => {
  const page = await openPage();
  try {
    const tools = [...page.$('.topbar__tools').children];
    const order = tools.map((el) => el.matches('.seed-form') ? 'seed' : el.id);
    assert.deepEqual(order, ['seed', 'share-open', 'about-open']);
    assert.equal(page.$('.sidebar .seed-form'), null, 'no seed panel in the sidebar');
    assert.equal(page.$('.sidebar [data-action="share"]'), null);
    assert.equal(page.$('#seed-input').value, page.state.seed, 'the seed is always shown');

    page.click('[data-action="generate"]');
    assert.equal(page.$('#seed-input').value, page.state.seed, 'and follows a new board');

    const dialog = page.$('#share');
    const opener = page.$('#share-open');
    assert.equal(dialog.hasAttribute('open'), false);
    opener.click();
    assert.equal(dialog.hasAttribute('open'), true);
    assert.equal(opener.getAttribute('aria-expanded'), 'true');
    assert.deepEqual([...dialog.querySelectorAll('[data-action]')].map((b) => b.dataset.action), ['share', 'export', 'print']);
    page.click('#share [data-action="print"]');
    assert.equal(page.printed.length, 1, 'Print still prints');
    assert.equal(dialog.hasAttribute('open'), false, 'the pop-up closes after a choice');
    page.click('#share-open');
    page.click('#share .popup__close');
    assert.equal(dialog.hasAttribute('open'), false);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the sidebar folds into sections that open one at a time', async () => {
  const page = await openPage();
  try {
    const folds = [...page.$$('.sidebar details.fold')];
    assert.deepEqual(folds.map((d) => d.querySelector('h2').textContent),
      ['Balance', 'Board setup', 'Fair-play rules', 'Number tokens']);
    assert.ok(folds.every((d) => d.getAttribute('name') === 'sidebar'), 'one accordion group');
    assert.deepEqual(folds.filter((d) => d.open).map((d) => d.querySelector('h2').textContent), ['Board setup']);
    // Opening another section closes the open one, also where <details name> isn't supported.
    await page.wait(30); // let the page's own first toggle events land, as they do before anyone clicks
    folds[2].open = true;
    await page.wait(30);
    assert.deepEqual(folds.filter((d) => d.open).map((d) => d.querySelector('h2').textContent), ['Fair-play rules']);
    folds[2].open = false;
    folds[1].open = true;
    await page.wait(30);
    const summary = folds[0].querySelector('summary');
    assert.match(summary.querySelector('.score__value').textContent, /^\d+$/, 'the score shows while folded');
    // Controls inside folded panels still work.
    page.set('input[name="rule:noAdjacentSameNumbers"]', false);
    assert.equal(page.state.settings.rules.noAdjacentSameNumbers, false);
    // The board tells the frame its shape so the page can fit it to the window.
    const aspect = Number(page.$('.board-frame').style.getPropertyValue('--board-aspect'));
    assert.ok(aspect > 1 && aspect < 1.3, `board aspect ${aspect}`);
  } finally { page.close(); }
});

pageTest('settings and the board are kept for the next visit', async () => {
  const page = await openPage();
  let saved;
  let json;
  try {
    page.set('input[name="players"][value="extended"]');
    page.set('input[name="mode"][value="tournament"]');
    page.set('input[name="showPips"]', false);
    page.set('input[name="hideNumbers"]', true);
    page.click('[data-action="reveal-next"]');
    json = JSON.stringify(page.state.board.toJSON());
    await page.wait(250);
    saved = page.win.localStorage.getItem(STORAGE_KEY);
    assert.ok(saved, 'saved to this browser');
  } finally { page.close(); }

  const back = await openPage({ storage: { [STORAGE_KEY]: saved } });
  try {
    const { settings } = back.state;
    assert.equal(settings.specId, 'extended');
    assert.equal(settings.mode, 'tournament');
    assert.equal(settings.showPips, false);
    assert.equal(settings.hideNumbers, true);
    assert.equal(JSON.stringify(back.state.board.toJSON()), json, 'same board');
    assert.equal(back.hiddenTokens().length, back.tokens().length - 1, 'the one flipped token stays flipped');
    assert.deepEqual(back.errors, []);
  } finally { back.close(); }

  const junk = await openPage({ storage: { [STORAGE_KEY]: '{not json' } });
  try {
    assertTokensRight(junk);
    assert.deepEqual(junk.errors, []);
  } finally { junk.close(); }
});

pageTest('keyboard shortcuts work, except while typing a seed', async () => {
  const page = await openPage();
  try {
    let before = page.state.board;
    page.key('g');
    assert.notEqual(page.state.board, before, 'G builds a new board');

    before = page.state.board;
    page.key('n');
    assert.deepEqual(page.state.board.terrains, before.terrains, 'N reshuffles numbers');
    assert.notDeepEqual(page.state.board.numbers, before.numbers);

    before = page.state.board;
    page.key('t');
    assert.deepEqual(page.state.board.numbers, before.numbers, 'T reshuffles resources');

    page.set('input[name="hideNumbers"]', true);
    const total = page.tokens().length;
    page.key('f');
    assert.equal(page.hiddenTokens().length, total - 1, 'F flips one');
    page.key('r');
    assert.equal(page.hiddenTokens().length, 0, 'R flips all');

    before = page.state.board;
    page.key('h');
    page.key('G', page.$('#seed-input'));
    page.key('g', page.$('#seed-input'));
    assert.equal(page.state.board, before, 'typing in the seed box and H do nothing');

    before = page.state.board;
    page.win.document.dispatchEvent(new page.win.KeyboardEvent('keydown', { key: 'g', ctrlKey: true, bubbles: true }));
    assert.equal(page.state.board, before, 'Ctrl+G is left to the browser');
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

test('number tokens are right on every board across many seeds', () => {
  for (const specId of ['standard', 'extended']) {
    for (const mode of ['random', 'fair', 'tournament']) {
      for (let i = 0; i < 40; i += 1) {
        const { board } = generateBoard({ specId, rules: MODES[mode].rules, seed: `${specId}-${mode}-${i}` });
        assert.deepEqual(countTokens(board.numbers), Object.fromEntries(
          Object.entries(EXPECTED_TOKENS[specId]).map(([k, v]) => [k, v])), `${specId} ${mode} ${i}`);
        board.terrains.forEach((terrain, cell) => {
          assert.equal(board.numbers[cell] === null, terrain === DESERT);
        });
      }
    }
  }
});

test('the site loads nothing from outside its own folder', () => {
  const files = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(html|css|js|json|webmanifest|svg)$/.test(entry.name)) files.push(full);
  });
  ['src', 'assets'].forEach((dir) => walk(path.join(ROOT, dir)));
  ['index.html', '_headers'].forEach((name) => files.push(path.join(ROOT, name)));
  const offenders = [];
  files.forEach((file) => {
    const text = fs.readFileSync(file, 'utf8');
    const urls = text.match(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)]*/gi) ?? [];
    urls.filter((url) => !/^https?:\/\/www\.w3\.org\//.test(url) && !/^\/\/ /.test(url))
      .forEach((url) => offenders.push(`${path.relative(ROOT, file)}: ${url}`));
  });
  assert.deepEqual(offenders, []);
  const headers = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8');
  assert.match(headers, /connect-src 'self'/);
});

test('the layout has phone and desktop rules', () => {
  const css = fs.readdirSync(path.join(ROOT, 'src/styles'))
    .filter((name) => name.endsWith('.css'))
    .map((name) => fs.readFileSync(path.join(ROOT, 'src/styles', name), 'utf8'))
    .join('\n');
  assert.match(css, /@media[^{]*max-width|@media[^{]*min-width/);
  assert.match(css, /@media print/);
  assert.match(css, /prefers-reduced-motion/);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /<meta name="viewport" content="width=device-width/);
});

test('every file the page and app manifest point to is in the site', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src|srcset)="([^"#:]+)"/g)].map((m) => m[1]);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  refs.push(...manifest.icons.map((icon) => icon.src));
  const missing = refs.filter((ref) => !fs.existsSync(path.join(ROOT, ref.split('?')[0])));
  assert.deepEqual(missing, []);
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'));
});

test('every sheep picture the code and styles ask for is in the site and kept small', async () => {
  const { ALL_ART, artSrc } = await import('../src/config/art.js');
  const wanted = new Set(ALL_ART.map(artSrc));
  const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
  for (const match of read('index.html').matchAll(/assets\/art\/[\w.-]+/g)) wanted.add(match[0]);
  for (const sheet of fs.readdirSync(path.join(ROOT, 'src/styles'))) {
    for (const match of read(`src/styles/${sheet}`).matchAll(/url\("\.\.\/\.\.\/(assets\/art\/[\w.-]+)"\)/g)) wanted.add(match[1]);
  }
  assert.ok(wanted.size > 30, `expected the full set of art, found ${wanted.size}`);
  for (const file of wanted) {
    const full = path.join(ROOT, file);
    assert.ok(fs.existsSync(full), `${file} is missing`);
    assert.ok(fs.statSync(full).size < 120_000, `${file} is larger than 120 KB`);
  }
  const unused = fs.readdirSync(path.join(ROOT, 'assets/art')).filter((name) => !wanted.has(`assets/art/${name}`));
  assert.deepEqual(unused, [], 'every file in assets/art is used');
});

pageTest('a failing animation never blocks the board, and problems show on the page', async () => {
  const page = await openPage();
  try {
    const { win } = page;
    const { VERSION } = await import('../src/version.js');
    const { watchForProblems, BUILD } = await import(`../src/utils/problems.js?v=${VERSION}`);
    watchForProblems(win);
    assert.equal(page.doc.documentElement.dataset.build, BUILD, 'the page notes which code is running');
    assert.equal(page.$('.footer__build'), null, 'no build label on the page');
    win.Element.prototype.animate = () => { throw new TypeError('animate broke'); };
    const before = page.state.board;
    page.click('[data-action="generate"]');
    assert.notEqual(page.state.board, before, 'the new board still arrives');
    assert.equal(page.$('.board-svg .deal-ghost'), null, 'no half-built pile is left behind');
    assert.equal(page.$('.board-svg .deal-dealer'), null);
    assert.match(page.$('.problems').textContent, /deal animation: TypeError: animate broke/);
    page.click('#about-open');
    assert.ok(page.$('#about').hasAttribute('open'), 'the About pop-up still opens');
  } finally { page.close(); }
});

test('the page entry point loads the app and the problem reporter', () => {
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<script type="module" src="src\/main\.js\?v=\w+"><\/script>/);
  assert.match(main, /from '\.\/controller\/AppController\.js\?v=\w+'/);
  assert.match(main, /watchForProblems\(window\)/);
});

pageTest('when the deal ends, the board looks exactly as it did on the last animated frame', async () => {
  const page = await openPage();
  try {
    const played = [];
    page.win.Element.prototype.animate = function animate(frames, options) {
      played.push({ el: this, frames, options });
      return { cancel() {}, finished: Promise.resolve() };
    };
    page.click('[data-action="generate"]');
    const onBoard = played.filter(({ el, frames }) => !el.closest('.deal-dealer') && 'opacity' in frames.at(-1));
    assert.ok(onBoard.length > 20, 'the tiles, numbers and robber all move');
    const ghosts = onBoard.filter(({ el }) => el.closest('.deal-ghost'));
    assert.ok(ghosts.length > 0, 'the old tiles are swept into the pile');
    for (const { el, frames, options } of onBoard) {
      const last = frames.at(-1);
      const what = el.getAttribute('class');
      if (last.opacity === 0) {
        assert.equal(options.fill, 'forwards', `${what} stays hidden until it is removed, so it never shows again for a frame`);
        continue;
      }
      // Ending on the board: the last frame must match the board's own drawing.
      const [x, y] = /translate\(\s*([-\d.e]+)[ ,]+([-\d.e]+)/.exec(el.getAttribute('transform')).slice(1).map(Number);
      const [fx, fy, turn, scale] = /translate\(([-\d.]+)px, ([-\d.]+)px\) rotate\(([-\d.]+)deg\) scale\(([-\d.]+)\)/
        .exec(last.transform).slice(1).map(Number);
      assert.ok(Math.abs(fx - x) < 0.01 && Math.abs(fy - y) < 0.01, `${what} ends where the board draws it`);
      assert.equal(turn, 0);
      assert.equal(scale, 1);
    }
    for (const { frames } of ghosts) assert.equal(frames.at(-1).opacity, 0, 'an old tile ends hidden');
  } finally {
    page.close();
  }
});

pageTest('the dealer sheep is clipped to the board panel, so it never shows past its edge', async () => {
  const page = await openPage();
  try {
    page.win.Element.prototype.animate = function animate() {
      return { cancel() {}, finished: Promise.resolve() };
    };
    page.click('[data-action="generate"]');
    const dealer = page.doc.querySelector('.deal-dealer');
    assert.ok(dealer, 'the dealer is on the board while it deals');
    const id = /url\(#([^)]+)\)/.exec(dealer.getAttribute('clip-path') ?? '')?.[1];
    assert.ok(id, 'the dealer has a clip path');
    const svg = dealer.ownerSVGElement;
    const rect = svg.querySelector(`clipPath#${id} rect`);
    const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number);
    assert.deepEqual(['x', 'y', 'width', 'height'].map((k) => Number(rect.getAttribute(k))), [vx, vy, vw, vh],
      'the clip is the whole board panel');
  } finally {
    page.close();
  }
});

const buildSeed = (page, text) => {
  page.$('#seed-input').value = text;
  page.$('.seed-form').dispatchEvent(new page.win.Event('submit', { bubbles: true, cancelable: true }));
};
const boardJson = (page) => JSON.stringify(page.state.board.toJSON());
/** Presses Back (or Forward) and waits for the browser to get there. */
const go = async (page, delta) => {
  page.win.history.go(delta);
  await page.wait(50);
};

pageTest('Hide numbers sits beside New board and matches the sidebar switch', async () => {
  const page = await openPage();
  try {
    const actions = page.$$('#actions [data-action]').map((b) => b.dataset.action);
    assert.deepEqual(actions, ['generate', 'toggle-hide', 'reshuffle-numbers', 'reshuffle-terrain']);
    const button = page.$('#actions [data-action="toggle-hide"]');
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    page.click(button);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(page.$('input[name="hideNumbers"]').checked, true);
    assert.equal(page.hiddenTokens().length, page.tokens().length);
    page.click('[data-action="generate"]');
    assert.equal(page.hiddenTokens().length, page.tokens().length, 'the next board starts face down');
    page.set('input[name="mode"][value="beginner"]');
    assert.equal(button.disabled, false, 'it works on the starter board too');
    page.click(button);
    assert.equal(page.hiddenTokens().length, 0);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('a stray tap that shows every number can be undone', async () => {
  const page = await openPage();
  try {
    page.click('[data-action="toggle-hide"]');
    page.click('[data-action="reveal-next"]');
    page.click('[data-action="reveal-next"]');
    const game = [...page.state.hidden];
    for (const action of ['toggle-hide', 'reveal-all']) {
      page.click(`[data-action="${action}"]`);
      assert.equal(page.hiddenTokens().length, 0);
      page.click('.toast__action');
      assert.deepEqual([...page.state.hidden], game, `${action}: the same tokens are face down again`);
      assert.equal(page.state.settings.hideNumbers, true);
      assert.equal(page.$('.toast__action'), null, 'the message goes away');
    }
    // Undo belongs to the board it was shown for.
    page.click('[data-action="reveal-all"]');
    page.click('[data-action="generate"]');
    const { hidden } = page.state;
    page.click('.toast__action');
    assert.equal(page.state.hidden, hidden);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('flipped numbers survive a reload, and a shared link still opens face down', async () => {
  const page = await openPage();
  let hash;
  let state;
  let saved;
  let game;
  try {
    page.click('[data-action="toggle-hide"]');
    page.click(page.hiddenTokens()[3].querySelector('.token__hit'));
    page.click(page.hiddenTokens()[7].querySelector('.token__hit'));
    game = [...page.state.hidden];
    assert.equal(game.length, page.tokens().length - 2);
    hash = page.win.location.hash.slice(1);
    state = page.win.history.state;
    await page.wait(250);
    saved = page.win.localStorage.getItem(STORAGE_KEY);
  } finally { page.close(); }

  const open = async (options, check) => {
    const next = await openPage({ hash, ...options });
    try {
      check(next);
      assert.deepEqual(next.errors, []);
    } finally { next.close(); }
  };
  await open({ state }, (p) => assert.deepEqual([...p.state.hidden], game, 'reload'));
  await open({ storage: { [STORAGE_KEY]: saved } }, (p) => assert.deepEqual([...p.state.hidden], game, 'reopened in this browser'));
  await open({}, (p) => assert.equal(p.hiddenTokens().length, p.tokens().length, 'someone else opens the link'));
  await open({ state: { hidden: [999, 'x', game[0]] } }, (p) => assert.deepEqual([...p.state.hidden], [game[0]], 'bad data is dropped'));
  const other = JSON.stringify({ ...JSON.parse(saved), board: generateBoard({ specId: 'standard', rules: MODES.fair.rules, seed: 'other' }).board });
  await open({ storage: { [STORAGE_KEY]: other } }, (p) => assert.equal(p.hiddenTokens().length, p.tokens().length, 'another board was saved'));
});

pageTest('a shuffled board keeps a seed that builds it again', async () => {
  const page = await openPage();
  try {
    buildSeed(page, 'windy-harbor-27');
    const seen = [];
    for (const [action, seed] of [
      ['reshuffle-numbers', 'windy-harbor-27-n1'],
      ['reshuffle-numbers', 'windy-harbor-27-n2'],
      ['reshuffle-terrain', 'windy-harbor-27-n2t1'],
      ['reshuffle-numbers', 'windy-harbor-27-n2t1n1'],
    ]) {
      page.click(`[data-action="${action}"]`);
      assert.equal(page.state.seed, seed);
      assert.equal(page.$('#seed-input').value, seed);
      assert.equal(new URLSearchParams(page.win.location.hash.slice(1)).get('s'), seed);
      seen.push([seed, boardJson(page)]);
    }
    for (const [seed, json] of seen) {
      page.click('[data-action="generate"]');
      buildSeed(page, seed);
      assert.equal(boardJson(page), json, `${seed} builds the board that was shown`);
    }
    // Still true after changing the rules and the board size.
    page.set('input[name="mode"][value="random"]');
    page.set('input[name="players"][value="extended"]');
    page.click('[data-action="reshuffle-terrain"]');
    const { seed } = page.state;
    const json = boardJson(page);
    page.click('[data-action="generate"]');
    buildSeed(page, seed);
    assert.equal(boardJson(page), json);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('shuffling a board its seed cannot rebuild keeps the board and leaves the seed blank', async () => {
  const page = await openPage();
  let hash;
  try {
    hash = page.win.location.hash.slice(1).replace(/s=[^&]+/, 's=not-this-board');
  } finally { page.close(); }
  const old = await openPage({ hash });
  try {
    const { terrains } = old.state.board;
    old.click('[data-action="reshuffle-numbers"]');
    assert.deepEqual(old.state.board.terrains, terrains);
    assert.equal(old.state.seed, null);
  } finally { old.close(); }
});

pageTest('Back and Forward step through boards with their settings and flipped numbers', async () => {
  const page = await openPage();
  try {
    const { history } = page.win;
    const start = history.length;
    const first = boardJson(page);
    assert.equal(start, 1, 'the first board adds no entry');

    page.click('[data-action="toggle-hide"]');
    page.click('[data-action="reveal-next"]');
    const game = [...page.state.hidden];
    assert.equal(history.length, start, 'flipping adds no entry');

    page.click('[data-action="generate"]');
    const second = boardJson(page);
    page.set('input[name="mode"][value="random"]');
    page.set('input[name="players"][value="extended"]');
    const last = boardJson(page);
    assert.equal(history.length, start + 3, 'one entry per new board');

    await go(page, -2);
    assert.equal(boardJson(page), second);
    assert.equal(page.state.settings.mode, 'fair', 'the settings it was built with come back');
    assert.equal(page.state.settings.specId, 'standard');
    await go(page, -1);
    assert.equal(boardJson(page), first);
    assert.deepEqual([...page.state.hidden], game, 'the game is as it was left');
    await go(page, 3);
    assert.equal(boardJson(page), last);
    assert.equal(page.state.settings.mode, 'random');
    assert.equal(history.length, start + 3, 'moving around adds nothing');
    assert.deepEqual(page.toasts(), [], 'no "shared board" message');
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('shuffling again after Back gives a board not seen yet', async () => {
  const page = await openPage();
  try {
    buildSeed(page, 'calm-cove-11');
    page.click('[data-action="reshuffle-numbers"]');
    const disliked = boardJson(page);
    await go(page, -1);
    assert.equal(page.state.seed, 'calm-cove-11');
    page.click('[data-action="reshuffle-numbers"]');
    assert.equal(page.state.seed, 'calm-cove-11-n2');
    assert.notEqual(boardJson(page), disliked);
  } finally { page.close(); }
});

pageTest('a link pasted into the address bar opens face down, and Back leaves it', async () => {
  const page = await openPage();
  try {
    const first = boardJson(page);
    page.click('[data-action="toggle-hide"]');
    const linked = page.win.location.hash;
    page.click('[data-action="reveal-next"]');
    page.click('[data-action="generate"]');
    const second = boardJson(page);
    page.win.location.hash = linked;
    await page.wait(50);
    assert.equal(boardJson(page), first);
    assert.equal(page.hiddenTokens().length, page.tokens().length);
    assert.ok(page.toasts().some((t) => /Loaded the shared board/.test(t)));
    await go(page, -1);
    assert.equal(boardJson(page), second);

    // A broken link is replaced by its fresh board, so Back doesn't get stuck on it.
    page.win.location.hash = 'b=broken';
    await page.wait(50);
    assert.ok(page.toasts().some((t) => /couldn.t be read/.test(t)));
    await go(page, -1);
    assert.equal(boardJson(page), second);
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the whole hex flips a hidden number, and exports leave the tap area out', async () => {
  const page = await openPage();
  try {
    const hit = page.$('#board .token .token__hit');
    const xs = hit.getAttribute('points').split(' ').map((p) => Number(p.split(',')[0]));
    assert.ok(Math.max(...xs) - Math.min(...xs) > 170, 'as wide as the hex');
    page.click('[data-action="toggle-hide"]');
    page.click(hit);
    assert.equal(hit.closest('.token').classList.contains('is-hidden'), false);
    assert.equal(page.app.views.board.snapshot().querySelector('.token__hit'), null);
  } finally { page.close(); }
});
