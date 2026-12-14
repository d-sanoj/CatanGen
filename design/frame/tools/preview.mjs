import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire('/tmp/cgtools/');
const { JSDOM } = require('jsdom');
const { Resvg } = require('@resvg/resvg-js');

const SITE = '/mnt/project-files/CatanGen';
const [, , out, seed = 'windy-harbor-27', hideList = ''] = process.argv;
const dom = new JSDOM('<!doctype html><div id="board"></div>');
Object.assign(globalThis, {
  window: dom.window, document: dom.window.document, Node: dom.window.Node,
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
});
const { BoardView } = await import(`${SITE}/src/view/BoardView.js`);
const { generateBoard } = await import(`${SITE}/src/services/generator.service.js`);
const { MODES } = await import(`${SITE}/src/config/rules.js`);

const { board } = generateBoard({ specId: process.env.SPEC ?? 'standard', rules: MODES.fair.rules, seed });
const hidden = new Set(hideList ? hideList.split(',').map(Number) : []);
const view = new BoardView(document.getElementById('board'));
view.render({ board, hidden, hideMode: hidden.size > 0, showPips: true });
const svg = view.snapshot();
// The export inlines images; do the same from disk (resvg reads PNG; WebP is checked by the browser).
svg.querySelectorAll('image').forEach((img) => {
  let href = img.getAttribute('href').replace(/\.webp$/, '.png');
  img.setAttribute('href', `data:image/png;base64,${fs.readFileSync(href.startsWith('/') ? href : path.join(SITE, href)).toString('base64')}`);
});
svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
const markup = new dom.window.XMLSerializer().serializeToString(svg);
const png = new Resvg(markup, { fitTo: { mode: 'width', value: 1800 }, background: '#1d5f8f',
  font: { loadSystemFonts: true, defaultFontFamily: 'Caladea' } }).render().asPng();
fs.writeFileSync(out, png); fs.writeFileSync(out + ".svg", markup.replace(/base64,[^"]+/g, "base64,..."));
console.log('wrote', out, board.terrains.join(' '));
