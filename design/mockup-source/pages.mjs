// Full-page mockups for both directions (1440 x 960).
import { el, txt, f } from './lib.mjs';
import { icon } from './icons.mjs';
import { analyzeBoard } from '/mnt/project-files/CatanGen/src/services/fairness.service.js';

const RES = { forest: 'Lumber', hills: 'Brick', pasture: 'Wool', fields: 'Grain', mountains: 'Ore' };

export function page(theme, boardSvg, board, seed) {
  const T = theme;
  const a = analyzeBoard(board);
  const W = 1440, H = 960;
  const font = T.font, head = T.headFont;
  const t = (x, y, s, text, o = {}) => txt({ x, y, 'font-family': o.family ?? font, 'font-size': s, 'font-weight': o.w ?? 400, fill: o.fill ?? T.text, 'text-anchor': o.anchor ?? 'start', ...(o.ls ? { 'letter-spacing': o.ls } : {}) }, text);
  const panel = (x, y, w, h, title) => [
    el('rect', { x, y: y + 6, width: w, height: h, rx: T.radius, fill: '#000', opacity: T.panelShadow, filter: 'url(#p-blur)' }),
    el('rect', { x, y, width: w, height: h, rx: T.radius, fill: T.panel, stroke: T.panelStroke, 'stroke-width': 1.2 }),
    T.panelInner ? el('rect', { x: x + 5, y: y + 5, width: w - 10, height: h - 10, rx: T.radius - 4, fill: 'none', stroke: T.panelInner, 'stroke-width': 1 }) : '',
    t(x + 22, y + 34, T.titleSize, title, { family: head, w: 700, fill: T.title, ls: T.titleLs })];
  const segmented = (x, y, w, options, active) => {
    const bw = w / options.length;
    return [el('rect', { x, y, width: w, height: 36, rx: T.segRadius, fill: T.segBg, stroke: T.segStroke, 'stroke-width': 1 }),
      options.map((o, i) => [
        i === active ? el('rect', { x: x + 3 + i * bw, y: y + 3, width: bw - 6, height: 30, rx: T.segRadius - 3, fill: T.accent }) : '',
        t(x + i * bw + bw / 2, y + 23, 13.5, o, { anchor: 'middle', w: 600, fill: i === active ? T.accentText : T.muted })])];
  };
  const sw = (x, y, on) => [el('rect', { x, y, width: 42, height: 24, rx: 12, fill: on ? T.accent : T.switchOff }),
    el('circle', { cx: on ? x + 30 : x + 12, cy: y + 12, r: 9, fill: on ? T.accentText === '#fff' ? '#fff' : '#fffaf0' : '#fff' })];
  const button = (x, y, w, label, primary) => [
    el('rect', { x, y, width: w, height: 42, rx: T.btnRadius, fill: primary ? T.accent : T.btnBg, stroke: primary ? 'none' : T.btnStroke, 'stroke-width': 1.2 }),
    t(x + w / 2, y + 26.5, 14.5, label, { anchor: 'middle', w: 600, fill: primary ? T.accentText : T.text })];

  // Header
  const header = [
    el('g', { transform: 'translate(52 46)' }, T.logo),
    t(84, 56, 30, 'CatanGen', { family: head, w: 700, fill: T.headerText ?? T.title, ls: T.logoLs }),
    t(T.taglineX ?? 240, 55, 14.5, 'Fair boards for every table', { fill: T.headerMuted ?? T.muted }),
    [['Share link', 1060], ['Save image', 1178], ['Print', 1296]].map(([label, x]) => [
      el('rect', { x, y: 30, width: label === 'Print' ? 92 : 106, height: 38, rx: T.btnRadius, fill: T.btnBg, stroke: T.btnStroke }),
      t(x + (label === 'Print' ? 46 : 53), 54, 14, label, { anchor: 'middle', w: 600 })])];

  // Board
  const [bx, by, bw, bh] = [44, 92, 900, 786];
  const boardArea = [
    T.boardCard ? el('rect', { x: bx, y: by, width: bw, height: bh, rx: 22, fill: T.boardCard, stroke: T.panelStroke }) : '',
    boardSvg.replace('<svg ', `<svg x="${bx + 10}" y="${by + 6}" width="${bw - 20}" height="${bh - 12}" preserveAspectRatio="xMidYMid meet" `)];
  const barW = 664, barX = bx + bw / 2 - barW / 2, barY = 890;
  const bar = [
    el('rect', { x: barX, y: barY, width: barW, height: 56, rx: T.barRadius, fill: T.panel, stroke: T.panelStroke }),
    button(barX + 7, barY + 7, 150, 'New board', true),
    button(barX + 165, barY + 7, 160, 'Shuffle numbers'),
    button(barX + 333, barY + 7, 160, 'Shuffle terrain'),
    button(barX + 501, barY + 7, 156, 'Shuffle harbors')];

  // Sidebar
  const sx = 976, sw_ = 420;
  const p1 = [panel(sx, 92, sw_, 182, 'Game'),
    t(sx + 22, 66 + 92, 12.5, 'PLAYERS', { w: 600, fill: T.muted, ls: 1 }), segmented(sx + 120, 140, 278, ['3–4 players', '5–6 players'], 0),
    t(sx + 22, 92 + 120, 12.5, 'MODE', { w: 600, fill: T.muted, ls: 1 }), segmented(sx + 22, 222, 376, ['Random', 'Fair', 'Tournament', 'Beginner'], 1)];
  const rules = [['No 6 next to 8', true], ['No 2 next to 12', true], ['No matching numbers touching', true], ['Balanced resources', true], ['No same terrain touching', false], ['Fair harbors', false]];
  const p2 = [panel(sx, 290, sw_, 268, 'Fair-play rules'),
    rules.map(([label, on], i) => [t(sx + 22, 355 + i * 35, 14.5, label, { fill: T.text }), sw(sx + sw_ - 64, 339 + i * 35, on),
      i < rules.length - 1 ? el('line', { x1: sx + 22, x2: sx + sw_ - 22, y1: 371 + i * 35, y2: 371 + i * 35, stroke: T.divider }) : ''])];
  const gx = sx + 76, gy = 672, gr = 46, circ = 2 * Math.PI * gr;
  const p3 = [panel(sx, 574, sw_, 220, 'Board balance'),
    el('circle', { cx: gx, cy: gy, r: gr, fill: 'none', stroke: T.track, 'stroke-width': 10 }),
    el('circle', { cx: gx, cy: gy, r: gr, fill: 'none', stroke: T.gauge, 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-dasharray': `${f(circ * a.score / 100)} ${f(circ)}`, transform: `rotate(-90 ${gx} ${gy})` }),
    t(gx, gy + 8, 30, a.score, { anchor: 'middle', w: 700, family: head, fill: T.title }),
    t(gx, gy + 76, 14, a.grade, { anchor: 'middle', w: 700, fill: T.good }),
    a.production.map((p, i) => {
      const y = 622 + i * 30, x0 = sx + 170;
      return [el('g', { transform: `translate(${x0 + 8} ${y}) scale(0.62)` }, icon(p.terrain, T.iconInk, T.panel)),
        t(x0 + 24, y + 5, 13, RES[p.terrain], { fill: T.text, w: 500 }),
        el('rect', { x: x0 + 78, y: y - 4, width: 104, height: 8, rx: 4, fill: T.track }),
        el('rect', { x: x0 + 78, y: y - 4, width: f(104 * Math.min(1, p.share / 0.3)), height: 8, rx: 4, fill: T.bar[p.terrain] }),
        t(x0 + 228, y + 5, 13, `${Math.round(p.share * 100)}%`, { anchor: 'end', fill: T.muted, w: 600 })];
    })];
  const p4 = [panel(sx, 810, sw_, 136, 'Numbers'),
    t(sx + 22, 872, 14.5, 'Hide numbers until flipped'), sw(sx + sw_ - 64, 856, false),
    button(sx + 22, 892, 180, 'Flip one'), button(sx + 210, 892, 188, 'Reveal all')];
  const seedChip = [t(bx + 24, by + 34, 12.5, 'SEED', { w: 700, fill: T.headerMuted ?? T.muted, ls: 1 }), t(bx + 64, by + 34, 14, seed, { w: 600, fill: T.headerText ?? T.text })];

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${el('defs', {},
    el('filter', { id: 'p-blur', x: '-20%', y: '-20%', width: '140%', height: '140%' }, el('feGaussianBlur', { stdDeviation: 10 })), T.defs)}${T.background}${[header, boardArea, seedChip, bar, p1, p2, p3, p4].flat(Infinity).join('')}</svg>`;
}

export const THEME_A = {
  font: 'Caladea', headFont: 'Caladea', headerText: '#f3e3c0', headerMuted: '#c4a982', taglineX: 232, radius: 16, segRadius: 10, btnRadius: 10, barRadius: 14,
  text: '#3b2a1a', title: '#3b2512', muted: '#7d6648', titleSize: 19, titleLs: 0.3, logoLs: 0.5,
  panel: '#f4e8cc', panelStroke: '#c9a874', panelInner: '#e2cc9e', panelShadow: 0.45,
  segBg: '#eadab4', segStroke: '#cdb382', accent: '#8e2f1f', accentText: '#fbefd6', switchOff: '#cdb98f',
  btnBg: '#fbf3df', btnStroke: '#c9a874', divider: '#e0cc9f', track: '#e3d2ab', gauge: '#2f7d4a', good: '#2f7d4a', iconInk: '#5a3a1e',
  bar: { forest: '#2e6b33', hills: '#b05a2e', pasture: '#78ad49', fields: '#d29d2c', mountains: '#6d747d' },
  boardCard: null,
  defs: el('radialGradient', { id: 'pa-bg', cx: '35%', cy: '45%', r: '80%' }, el('stop', { offset: 0, 'stop-color': '#4e382a' }), el('stop', { offset: 1, 'stop-color': '#1f150e' })),
  background: el('rect', { width: 1440, height: 960, fill: 'url(#pa-bg)' }) + el('rect', { y: 0, width: 1440, height: 92, fill: '#1a110b', opacity: 0.35 }),
  logo: el('g', {}, el('polygon', { points: '0,-17 15,-8.5 15,8.5 0,17 -15,8.5 -15,-8.5', fill: '#b07a43', stroke: '#f3e3c0', 'stroke-width': 2 }), el('polygon', { points: '0,-8 7,-4 7,4 0,8 -7,4 -7,-4', fill: '#f3e3c0' })),
};
// header text sits on the dark background in A
THEME_A.headerText = '#f3e3c0';

export const THEME_B = {
  font: 'Inter', headFont: 'Inter Display', radius: 20, segRadius: 12, btnRadius: 12, barRadius: 18,
  text: '#e8edf5', title: '#ffffff', muted: '#8f9bb0', titleSize: 16, titleLs: 0.2, logoLs: -0.5,
  panel: '#ffffff12', panelStroke: '#ffffff22', panelInner: null, panelShadow: 0.35,
  segBg: '#ffffff0d', segStroke: '#ffffff1f', accent: '#f5b84b', accentText: '#1b1405', switchOff: '#ffffff26',
  btnBg: '#ffffff10', btnStroke: '#ffffff26', divider: '#ffffff14', track: '#ffffff1a', gauge: '#f5b84b', good: '#6fd39a', iconInk: '#e8edf5',
  bar: { forest: '#3a9a64', hills: '#ec8a5a', pasture: '#9ad873', fields: '#f6d061', mountains: '#a3adbd' },
  boardCard: '#ffffff08',
  defs: [el('linearGradient', { id: 'pb-bg', x1: 0, y1: 0, x2: 1, y2: 1 }, el('stop', { offset: 0, 'stop-color': '#0d1726' }), el('stop', { offset: 1, 'stop-color': '#16283f' })),
    el('radialGradient', { id: 'pb-glow', cx: '30%', cy: '50%', r: '50%' }, el('stop', { offset: 0, 'stop-color': '#2a6f9a', 'stop-opacity': 0.35 }), el('stop', { offset: 1, 'stop-color': '#2a6f9a', 'stop-opacity': 0 })),
    el('radialGradient', { id: 'pb-glow2', cx: '85%', cy: '20%', r: '40%' }, el('stop', { offset: 0, 'stop-color': '#f5b84b', 'stop-opacity': 0.12 }), el('stop', { offset: 1, 'stop-color': '#f5b84b', 'stop-opacity': 0 }))].join(''),
  background: el('rect', { width: 1440, height: 960, fill: 'url(#pb-bg)' }) + el('rect', { width: 1440, height: 960, fill: 'url(#pb-glow)' }) + el('rect', { width: 1440, height: 960, fill: 'url(#pb-glow2)' }),
  logo: el('g', {}, el('polygon', { points: '0,-17 15,-8.5 15,8.5 0,17 -15,8.5 -15,-8.5', fill: 'none', stroke: '#f5b84b', 'stroke-width': 3, 'stroke-linejoin': 'round' }), el('circle', { r: 5, fill: '#f5b84b' })),
};
