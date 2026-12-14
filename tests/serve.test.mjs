/**
 * The browser must never run old scripts with a new page: the local server sends
 * "no-store" and the live site makes the browser check scripts on every load.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('the live site makes browsers check code and styles on every load', async () => {
  const headers = await readFile(new URL('../_headers', import.meta.url), 'utf8');
  const block = headers.split(/\n(?=\/)/).find((part) => part.startsWith('/src/*'));
  assert.ok(block, '_headers has a /src/* rule');
  assert.match(block, /Cache-Control:\s*no-cache\s*$/m);
  assert.doesNotMatch(block, /max-age=[1-9]/);
});

test('npm start serves the newest files with the right types', async () => {
  const port = 5600 + Math.floor(Math.random() * 300);
  const server = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(port) } });
  try {
    await new Promise((resolve, reject) => {
      server.stdout.on('data', (chunk) => String(chunk).includes('running') && resolve());
      server.on('error', reject);
      setTimeout(() => reject(new Error('server did not start')), 5000);
    });
    const get = (path) => fetch(`http://127.0.0.1:${port}${path}`);
    const page = await get('/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.equal(page.headers.get('cache-control'), 'no-store');
    const script = await get('/src/view/components/dealAnimation.js?v=1');
    assert.match(script.headers.get('content-type'), /text\/javascript/);
    assert.equal(script.headers.get('cache-control'), 'no-store');
    assert.match(await script.text(), /export function playDeal/);
    assert.match((await get('/src/styles/stats.css')).headers.get('content-type'), /text\/css/);
    assert.equal((await get('/nope.js')).status, 404);
  } finally {
    server.kill();
  }
});

test('every script and style address carries the current version', async () => {
  const { VERSION } = await import('../src/version.js');
  const { findUnversioned, moduleGraph, listedPreloads } = await import('../scripts/version.mjs');
  assert.match(VERSION, /^\w+$/, 'src/version.js names a version');
  assert.deepEqual(findUnversioned(), [], `run "node scripts/version.mjs ${VERSION}" to fix these`);
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, new RegExp(`<script type="module" src="src/main\\.js\\?v=${VERSION}">`));
  const graph = moduleGraph();
  assert.ok(graph.length > 40, `expected the whole app, found ${graph.length} modules`);
  assert.deepEqual(listedPreloads(), graph, 'index.html preloads exactly the modules the page runs');
});

test('the page itself is checked on every load, so it always names the newest versions', async () => {
  const headers = await readFile(new URL('../_headers', import.meta.url), 'utf8');
  for (const path of ['/', '/index.html']) {
    const block = headers.split(/\n(?=\/)/).find((part) => part.split('\n')[0].trim() === path);
    assert.ok(block, `_headers has a ${path} rule`);
    assert.match(block, /Cache-Control:\s*no-cache/);
  }
});

test('the page has no loading screen and fetches the first board\'s art up front', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<div id="board" class="board"><\/div>/, 'the board starts empty, with nothing to look at before it draws');
  assert.doesNotMatch(html, /Rounding up|board__loading/);
  for (const art of ['frame/frame-standard', 'tiles/forest', 'tiles/hills', 'tiles/pasture', 'tiles/fields', 'tiles/mountains', 'tiles/desert']) {
    assert.match(html, new RegExp(`rel="preload" as="image" type="image/webp" href="assets/${art}\\.webp"`));
  }
});
