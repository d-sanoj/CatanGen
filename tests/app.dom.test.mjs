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

pageTest('new board and both reshuffles play the deal-the-deck animation', async () => {
  const page = await openPage();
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
    const tilesIn = () => calls.filter((c) => c.el.matches('.tiles .tile') && c.keyframes[0].opacity === 0);
    const tokensIn = () => calls.filter((c) => c.el.matches('.tokens .token'));
    const hoofMoves = () => calls.filter((c) => c.el.matches('.deal-hand'));

    page.click('[data-action="generate"]');
    assert.equal(tilesIn().length, 19, 'every new tile deals out of the pile');
    assert.equal(calls.filter((c) => c.el.closest('.deal-ghost')).length, 19 + 18 + 1, 'old tiles gather, old numbers and robber shrink');
    assert.equal(tokensIn().length, 18, 'numbers pop in after the deal');
    const last = calls.find((c) => c.el.matches('.tiles .tile')).keyframes.at(-1).transform;
    assert.match(last, /scale\(1\)$/, 'tiles land at full size');
    assert.ok(page.$('.board-svg .deal-ghost'), 'the pile of old tiles shows first');
    assert.ok(page.$('.board-svg').classList.contains('is-dealing'));
    assert.equal(page.$$('.board-svg .deal-hands .deal-hand').length, 2, 'two sheep hooves deal the tiles');
    assert.equal(hoofMoves().length, 2);
    assert.ok(hoofMoves().find((c) => c.el.matches('.deal-hand--tap')).keyframes.length > 19 * 2 + 18 * 2, 'the hoof flicks every tile and taps every number');
    await page.wait(600);
    assert.ok(page.$('.board-svg .deal-hands'), 'the hooves are still dealing after 0.6 s');
    assert.ok(page.$('.board-svg').classList.contains('is-dealing'), 'nothing restarts or cuts the deal short');
    await page.wait(2600);
    assert.equal(page.$('.board-svg .deal-ghost'), null, 'the old pile is cleared after the deal');
    assert.equal(page.$('.board-svg .deal-hands'), null, 'the hooves leave after the deal');
    assert.ok(!page.$('.board-svg').classList.contains('is-dealing'));

    calls = [];
    const terrainsBefore = [...page.state.board.terrains];
    page.click('[data-action="reshuffle-numbers"]');
    assert.equal(tilesIn().length, 0, 'tiles stay put when only numbers shuffle');
    assert.equal(tokensIn().filter((c) => /scale\(0\)$/.test(c.keyframes[0].transform)).length, 18, 'a hoof places every number');
    assert.equal(page.$$('.board-svg .deal-hands .deal-hand').length, 1, 'one hoof places the numbers');
    assert.deepEqual([...page.state.board.terrains], terrainsBefore);

    calls = [];
    page.click('[data-action="reshuffle-terrain"]');
    assert.equal(tilesIn().length, 19, 'tiles deal when resources shuffle');

    calls = [];
    page.set('input[name="showPips"]', false);
    page.set('input[name="players"][value="extended"]');
    assert.equal(tilesIn().length, 0, 'other changes rebuild without the deal');

    calls = [];
    win.matchMedia = (query) => ({ matches: query.includes('reduce'), addEventListener() {}, removeEventListener() {} });
    page.click('[data-action="generate"]');
    assert.deepEqual(calls.map((c) => c.el.tagName.toLowerCase()), ['svg'], 'reduced motion: one quick fade');
    assert.equal(page.$('.board-svg .deal-ghost'), null);
    assert.equal(page.$('.board-svg .deal-hands'), null, 'reduced motion: no hooves');
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the building costs pop-up opens from the top bar and closes', async () => {
  const page = await openPage();
  try {
    const dialog = page.$('#costs');
    const opener = page.$('#costs-open');
    assert.equal(dialog.tagName, 'DIALOG');
    assert.equal(dialog.hasAttribute('open'), false);
    assert.equal(page.$$('#costs .cost').length, 4);
    const city = [...page.$$('#costs .cost')].find((li) => li.textContent.includes('City'));
    assert.equal(city.querySelector('.cost__price').getAttribute('aria-label'), '2 Grain, 3 Ore');
    assert.deepEqual([...city.querySelectorAll('.cost__count')].map((n) => n.textContent), ['×2', '×3']);
    opener.click();
    assert.equal(dialog.hasAttribute('open'), true);
    assert.equal(opener.getAttribute('aria-expanded'), 'true');
    page.click('.costs__close');
    assert.equal(dialog.hasAttribute('open'), false);
    assert.equal(opener.getAttribute('aria-expanded'), 'false');
    assert.equal(page.$('input[name="showCosts"]'), null, 'the old switch is gone');
    assert.deepEqual(page.errors, []);
  } finally { page.close(); }
});

pageTest('the sidebar folds into sections that open one at a time', async () => {
  const page = await openPage();
  try {
    const folds = [...page.$$('.sidebar details.fold')];
    assert.deepEqual(folds.map((d) => d.querySelector('h2').textContent),
      ['Balance', 'Board setup', 'Fair-play rules', 'Number tokens', 'Seed and sharing']);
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
  const missing = refs.filter((ref) => !fs.existsSync(path.join(ROOT, ref)));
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
    const { watchForProblems, BUILD } = await import('../src/utils/problems.js');
    watchForProblems(win);
    assert.equal(page.$('.footer__build').textContent, `Build ${BUILD}`, 'the footer says which code is running');
    win.Element.prototype.animate = () => { throw new TypeError('animate broke'); };
    const before = page.state.board;
    page.click('[data-action="generate"]');
    assert.notEqual(page.state.board, before, 'the new board still arrives');
    assert.equal(page.$('.board-svg .deal-ghost'), null, 'no half-built pile is left behind');
    assert.equal(page.$('.board-svg .deal-hands'), null);
    assert.match(page.$('.problems').textContent, /deal animation: TypeError: animate broke/);
    page.click('#costs-open');
    assert.ok(page.$('#costs').hasAttribute('open'), 'the costs pop-up still opens');
  } finally { page.close(); }
});

test('the page entry point loads the app and the problem reporter', () => {
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<script type="module" src="src\/main\.js"><\/script>/);
  assert.match(main, /from '\.\/controller\/AppController\.js'/);
  assert.match(main, /watchForProblems\(window\)/);
});
