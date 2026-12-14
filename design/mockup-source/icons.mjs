// Crisp resource icons, drawn in a 24x24 box centred on 0,0.
import { el } from './lib.mjs';
export function icon(type, color = '#3b2a1a', light = '#fff') {
  switch (type) {
    case 'forest': // a log with rings
      return el('g', {},
        el('rect', { x: -10, y: -5, width: 18, height: 10, rx: 2, fill: color }),
        el('ellipse', { cx: 8, cy: 0, rx: 4, ry: 5, fill: light, stroke: color, 'stroke-width': 1.6 }),
        el('ellipse', { cx: 8, cy: 0, rx: 1.6, ry: 2, fill: 'none', stroke: color, 'stroke-width': 1.2 }));
    case 'hills': // stacked bricks
      return el('g', { fill: color },
        el('rect', { x: -10, y: 1, width: 9.4, height: 6, rx: 1 }), el('rect', { x: 0.6, y: 1, width: 9.4, height: 6, rx: 1 }),
        el('rect', { x: -5, y: -6.5, width: 10, height: 6, rx: 1 }));
    case 'pasture': // a sheep
      return el('g', {},
        el('path', { d: 'M-8,-1a4,4 0 0 1 5,-5a4,4 0 0 1 7,0a4,4 0 0 1 4,6a4,4 0 0 1 -4,5h-9a4,4 0 0 1 -3,-6z', fill: color }),
        el('ellipse', { cx: 8.5, cy: -1, rx: 3, ry: 2.6, fill: color }),
        el('rect', { x: -5, y: 4, width: 2, height: 4, fill: color }), el('rect', { x: 2, y: 4, width: 2, height: 4, fill: color }));
    case 'fields': // a wheat ear
      return el('g', { fill: color },
        el('rect', { x: -0.8, y: -2, width: 1.6, height: 12, rx: 0.8 }),
        [-8, -3.5, 1].map((y) => [el('ellipse', { cx: -3, cy: y, rx: 2.2, ry: 3.4, transform: `rotate(-30 -3 ${y})` }),
          el('ellipse', { cx: 3, cy: y, rx: 2.2, ry: 3.4, transform: `rotate(30 3 ${y})` })]),
        el('ellipse', { cx: 0, cy: -10.5, rx: 1.8, ry: 3 }));
    case 'mountains': // a faceted ore stone
      return el('g', {},
        el('path', { d: 'M-10,4L-5,-7L5,-8L10,2L3,8L-6,8Z', fill: color }),
        el('path', { d: 'M-5,-7L-1,0L5,-8M-1,0L3,8M-1,0L-10,4', fill: 'none', stroke: light, 'stroke-width': 1.2, opacity: 0.6 }));
    case 'desert': // sun
      return el('g', { fill: color }, el('circle', { r: 5 }),
        Array.from({ length: 8 }, (_, i) => el('rect', { x: -1, y: -11, width: 2, height: 4, rx: 1, transform: `rotate(${i * 45})` })));
    case 'ship':
      return el('g', {},
        el('path', { d: 'M-11,3h22l-4,6h-14z', fill: color }),
        el('rect', { x: -0.7, y: -11, width: 1.4, height: 14, fill: color }),
        el('path', { d: 'M1,-10l8,10h-8z', fill: color }), el('path', { d: 'M-1,-8l-7,8h7z', fill: color, opacity: 0.8 }));
    default: return '';
  }
}
