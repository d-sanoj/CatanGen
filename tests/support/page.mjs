/**
 * Boots the real page (index.html + AppController) in jsdom for page-level tests.
 * jsdom has no layout, no CSS animation and no canvas, so those parts are not covered here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { VERSION } from '../../src/version.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const ORIGIN = 'https://catangen.test';

const GLOBALS = ['document', 'Node', 'Element', 'HTMLElement', 'SVGElement', 'navigator', 'localStorage',
  'location', 'history', 'getComputedStyle', 'FileReader', 'Image', 'Event', 'KeyboardEvent', 'MouseEvent',
  'CustomEvent', 'XMLSerializer'];

/** Serves the site's own files to fetch(); anything else is recorded as an outside request. */
function siteFetch(win, outside) {
  return async (input) => {
    const url = new URL(String(input), `${ORIGIN}/`);
    if (url.origin !== ORIGIN) {
      outside.push(url.href);
      throw new Error(`outside request: ${url.href}`);
    }
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return { ok: false, status: 404 };
    const type = file.endsWith('.webp') ? 'image/webp' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    const bytes = fs.readFileSync(file);
    // The page's own Blob type, so FileReader accepts it as a browser would.
    return { ok: true, status: 200, blob: async () => new win.Blob([bytes], { type }) };
  };
}

/** `state` is the history entry's state, which a browser keeps when the page is reloaded. */
export async function openPage({ hash = '', storage = null, state = null } = {}) {
  const errors = [];
  const outside = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('error', (...args) => errors.push(args.map(String).join(' ')));
  virtualConsole.on('jsdomError', (e) => {
    // jsdom can't load the CSS or run a canvas; those are jsdom limits, not app errors.
    if (/Could not load|Not implemented: HTMLCanvasElement/.test(e.message)) return;
    errors.push(String(e.stack ?? e.message));
  });
  const dom = new JSDOM(HTML, { url: `${ORIGIN}/${hash ? `#${hash}` : ''}`, pretendToBeVisual: true, virtualConsole });
  const win = dom.window;
  if (storage) Object.entries(storage).forEach(([k, v]) => win.localStorage.setItem(k, v));
  if (state) win.history.replaceState(state, '');
  win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const printed = [];
  win.print = () => printed.push(Date.now());
  const copied = [];
  Object.defineProperty(win.navigator, 'clipboard', {
    value: { writeText: async (text) => { copied.push(text); } }, configurable: true,
  });
  win.fetch = siteFetch(win, outside);
  win.addEventListener('error', (e) => errors.push(String(e.error?.stack ?? e.message)));

  const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  for (const name of GLOBALS) define(name, win[name]);
  define('window', win);
  define('fetch', win.fetch);
  define('matchMedia', win.matchMedia);
  define('requestAnimationFrame', win.requestAnimationFrame.bind(win));
  define('cancelAnimationFrame', win.cancelAnimationFrame.bind(win));

  const { AppController } = await import(`../../src/controller/AppController.js?v=${VERSION}`);
  const app = new AppController({ doc: win.document, win });
  app.init();
  const doc = win.document;
  const $ = (selector) => doc.querySelector(selector);
  const $$ = (selector) => [...doc.querySelectorAll(selector)];

  return {
    app, win, doc, $, $$, errors, outside, printed, copied,
    /** Changes a form control the way a person would. */
    set(selector, value = true) {
      const input = $(selector);
      if (!input) throw new Error(`no control ${selector}`);
      if (input.type === 'checkbox') input.checked = value;
      else if (input.type === 'radio') input.checked = true;
      else input.value = value;
      input.dispatchEvent(new win.Event('change', { bubbles: true }));
    },
    click(target) {
      const el = typeof target === 'string' ? $(target) : target;
      if (!el) throw new Error(`nothing to click at ${target}`);
      el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
    },
    key(key, target = doc.body) {
      const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event;
    },
    get state() { return app.state; },
    tokens: () => $$('#board .token'),
    hiddenTokens: () => $$('#board .token.is-hidden'),
    toasts: () => $$('#toasts > *').map((t) => t.textContent),
    wait: (ms = 0) => new Promise((resolve) => { setTimeout(resolve, ms); }),
    close: () => win.close(),
  };
}
