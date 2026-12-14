/** SVG geometry helpers shared by board components. */
import { hexCorner } from '../../model/HexGrid.js?v=202612142130';

/** Board units: one hex radius in SVG user units. */
export const HEX_RADIUS = 100;

export const hexPoints = (radius = HEX_RADIUS, cx = 0, cy = 0) =>
  Array.from({ length: 6 }, (_, i) => {
    const { x, y } = hexCorner(cx, cy, i, radius);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');

export const toBoard = (value) => +(value * HEX_RADIUS).toFixed(2);
