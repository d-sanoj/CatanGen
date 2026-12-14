/**
 * One line of board details that only appears on paper.
 */
import { BOARD_SPECS } from '../config/constants.js?v=202612142030';
import { MODES } from '../config/rules.js?v=202612142030';

export class PrintSummaryView {
  #root;

  constructor(root) {
    this.#root = root;
  }

  render({ settings, seed, analysis }) {
    const parts = [
      BOARD_SPECS[settings.specId].label,
      `${MODES[settings.mode].label} mode`,
      seed ? `Seed ${seed}` : null,
      analysis ? `Balance ${analysis.score}/100` : null,
    ];
    this.#root.textContent = parts.filter(Boolean).join(' · ');
  }
}
