import { board } from './render.mjs';
import { generateBoard } from '/mnt/project-files/CatanGen/src/services/generator.service.js';
import { MODES } from '/mnt/project-files/CatanGen/src/config/rules.js';
import { boardA } from './boardA.mjs';
const big = generateBoard({ specId: 'extended', rules: MODES.fair.rules, seed: 'quiet-quarry-04' }).board;
for (const b of [board, big]) { const m = boardA(b).mid; console.log(m.map((p, i) => { const q = m[(i + 1) % m.length]; return `${p.map(Math.round)}:${Math.round(Math.hypot(q[0]-p[0], q[1]-p[1]))}`; }).join('  ')); }
