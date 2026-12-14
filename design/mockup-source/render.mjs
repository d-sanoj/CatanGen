import { writeFileSync } from 'node:fs';
import { Resvg } from '/tmp/cgtools/node_modules/@resvg/resvg-js/index.js';
import { generateBoard } from '/mnt/project-files/CatanGen/src/services/generator.service.js';
import { MODES } from '/mnt/project-files/CatanGen/src/config/rules.js';
import { renderBoardA } from './boardA.mjs';
const OUT = process.env.OUT ?? '/tmp/cgdesign';
export const board = generateBoard({ specId: 'standard', rules: MODES.fair.rules, seed: 'quiet-quarry-04' }).board;
export const png = (svg, file, width) => writeFileSync(file, new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: true } }).render().asPng());
export const wrap = ({ vb, inner }, box = vb) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map((n) => n.toFixed(1)).join(" ")}">${inner}</svg>`;
if (process.argv[2] === 'A') {
  png(wrap(renderBoardA(board, process.argv[3] ?? 'd')), `${OUT}/a.png`, 1000);
  console.log('ok');
}
if (process.argv[2] === 'Azoom') {
  const b = renderBoardA(board, process.argv[3] ?? 'd');
  png(wrap(b), `${OUT}/a.png`, 1000);
  png(wrap(b), `${OUT}/a-big.png`, 2600);
  console.log('ok');
}
if (process.argv[2] === 'B') {
  const { renderBoardB } = await import('./boardB.mjs');
  const b = renderBoardB(board);
  const svg = wrap(b).replace('">', '"><rect x="-2000" y="-2000" width="4000" height="4000" fill="#122238"/>');
  png(svg, `${OUT}/b.png`, 1000);
  console.log('ok');
}
if (process.argv[2] === 'pages') {
  const { renderBoardB } = await import('./boardB.mjs');
  const { page, THEME_A, THEME_B } = await import('./pages.mjs');
  const a = renderBoardA(board), b = renderBoardB(board);
  png(wrap(a), `${OUT}/a.png`, 1400);
  png(wrap(b).replace('">', '"><rect x="-2000" y="-2000" width="4000" height="4000" fill="#122238"/>'), `${OUT}/b.png`, 1400);
  png(page(THEME_A, wrap(a).replace(/<rect[^>]*url\(#a-table\)[^>]*\/>/, ''), board, 'quiet-quarry-04'), `${OUT}/pa.png`, 1440);
  png(page(THEME_B, wrap(b), board, 'quiet-quarry-04'), `${OUT}/pb.png`, 1440);
  console.log('ok');
}
if (process.argv[2] === 'corners') {
  const { renderBoardB } = await import('./boardB.mjs');
  const big = generateBoard({ specId: 'extended', rules: MODES.fair.rules, seed: 'quiet-quarry-04' }).board;
  const bg = (s) => s.replace('">', '"><rect x="-3000" y="-3000" width="6000" height="6000" fill="#122238"/>');
  const a = renderBoardA(board), b = renderBoardB(board);
  const a6 = renderBoardA(big, 'd', a.sideLen), b6 = renderBoardB(big, b.sideLen);
  png(wrap(a), `${OUT}/ca.png`, 1400); png(wrap(a6), `${OUT}/ca6.png`, 1400);
  png(bg(wrap(b)), `${OUT}/cb.png`, 1400); png(bg(wrap(b6)), `${OUT}/cb6.png`, 1400);
  console.log('ok', a.sideLen.toFixed(0), b.sideLen.toFixed(0));
}
if (process.argv[2] === 'sea') {
  const { renderSeaFrame } = await import('./seaFrame.mjs');
  const big = generateBoard({ specId: 'extended', rules: MODES.fair.rules, seed: 'quiet-quarry-04' }).board;
  const a = renderSeaFrame(board);
  png(wrap(a), `${OUT}/sa.png`, 1400);
  png(wrap(renderSeaFrame(big, a.sideLen)), `${OUT}/sa6.png`, 1400);
  console.log('ok');
}
if (process.argv[2] === 'cute') {
  const { renderSeaFrame } = await import('./seaFrame.mjs');
  const { cuteTile, tileSheet } = await import('./cute.mjs');
  png(wrap(renderSeaFrame(board, null, { tile: cuteTile, cute: true })), `${OUT}/cute.png`, 1400);
  const sh = tileSheet();
  png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sh.vb.join(' ')}">${sh.inner}</svg>`, `${OUT}/cute-sheet.png`, 1600);
  console.log('ok');
}
if (process.argv[2] === 'user') {
  const { renderUserTiles } = await import('./userTiles.mjs');
  png(wrap(renderUserTiles(board)), `${OUT}/user.png`, 1400);
  console.log('ok');
}
if (process.argv[2] === 'photo') {
  const { renderPhotoFrame } = await import('./userTiles.mjs');
  png(wrap(renderPhotoFrame(board)), `${OUT}/photo.png`, 1400);
  console.log('ok');
}
if (process.argv[2] === 'canvas') {
  const { renderCanvasLayout } = await import('./userTiles.mjs');
  png(wrap(renderCanvasLayout(board)), `${OUT}/canvas.png`, 1400);
  console.log('ok');
}
if (process.argv[2] === 'border') {
  const { renderBorderOnly } = await import('./userTiles.mjs');
  png(wrap(renderBorderOnly(board)), `${OUT}/border.png`, 2000);
  console.log('ok');
}
if (process.argv[2] === 'border2') {
  const { renderBorderHexLines } = await import('./userTiles.mjs');
  png(wrap(renderBorderHexLines(board)), `${OUT}/border2.png`, 2000);
  console.log('ok');
}
