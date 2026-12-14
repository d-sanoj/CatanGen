/**
 * Fixed starter boards for Beginner mode.
 */
import { STARTER_LAYOUTS } from '../config/layouts.js?v=202612142130';
import { MODES } from '../config/rules.js?v=202612142130';
import { Board } from '../model/Board.js?v=202612142130';
import { generateBoard } from './generator.service.js?v=202612142130';

const cache = new Map();

export function starterBoard(specId) {
  if (!cache.has(specId)) {
    const layout = STARTER_LAYOUTS[specId];
    if (!layout) throw new Error(`No starter layout for ${specId}`);
    const board = layout.tiles
      ? Board.fromJSON({
        specId,
        terrains: layout.tiles.map(([terrain]) => terrain),
        numbers: layout.tiles.map(([, number]) => number),
        harbors: [], // filled in from the frame's painted harbors
      })
      : generateBoard({ specId, rules: MODES[layout.mode].rules, seed: layout.seed }).board;
    if (!board) throw new Error(`Starter layout for ${specId} is invalid`);
    cache.set(specId, board);
  }
  return { board: cache.get(specId), relaxed: [] };
}
