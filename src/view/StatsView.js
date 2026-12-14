/**
 * The balance panel: score gauge, resource odds, strongest spots and a rule check.
 * Number-revealing details stay covered while any token is face down.
 */
import { TERRAIN_INFO } from '../config/constants.js?v=202612142200';
import { RULES, RULE_BY_ID } from '../config/rules.js?v=202612142200';
import { SCORE_MASCOT, RESOURCE_ART, artSrc } from '../config/art.js?v=202612142200';
import { h, fromMarkup } from '../utils/dom.js?v=202612142200';
import { listJoin, percent } from '../utils/format.js?v=202612142200';
import { artImage } from './components/artImage.js?v=202612142200';

const GAUGE_RADIUS = 34;
const GAUGE_LENGTH = 2 * Math.PI * GAUGE_RADIUS;

const icon = (terrain, alt = TERRAIN_INFO[terrain].resource) => artImage(RESOURCE_ART[terrain], { alt, className: 'icon' });

const STATUS_TEXT = Object.freeze({ fair: 'Fair', high: 'Rich', low: 'Scarce' });

export class StatsView {
  #els;

  constructor(root) {
    const gauge = fromMarkup(`
      <svg class="gauge" viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="${GAUGE_RADIUS}" class="gauge__track"/>
        <circle cx="40" cy="40" r="${GAUGE_RADIUS}" class="gauge__value"
          stroke-dasharray="${GAUGE_LENGTH.toFixed(2)}" stroke-dashoffset="${GAUGE_LENGTH.toFixed(2)}"/>
      </svg>`);
    const value = h('strong', { class: 'score__value' });
    const grade = h('span', { class: 'score__grade' });
    const relaxed = h('p', { class: 'notice', hidden: true, role: 'status' });
    const covered = h('p', {
      class: 'notice notice--quiet',
      hidden: true,
      text: 'Resource odds and the strongest spots show once every number is flipped.',
    });
    const production = h('ul', { class: 'production' });
    const spots = h('ol', { class: 'spots' });
    const checks = h('ul', { class: 'checks' });
    const details = h('div', { class: 'stats__details' },
      h('h3', { class: 'panel__subtitle', text: 'Resource odds' }),
      production,
      h('h3', { class: 'panel__subtitle', text: 'Strongest starting spots' }),
      spots);

    const mascot = artImage(SCORE_MASCOT.fair, { className: 'score__mascot', size: 72 });
    // The score stays in view in the folded summary; the breakdown opens under it.
    root.replaceChildren(h('details', { class: 'panel fold stats', name: 'sidebar' },
      h('summary', { class: 'fold__summary' },
        h('h2', { class: 'panel__title', id: 'stats-title', text: 'Balance' }),
        h('div', { class: 'score' },
          h('div', { class: 'score__dial' }, gauge, h('div', { class: 'score__label' }, value, h('small', { text: '/100' }))),
          h('div', { class: 'score__text' }, grade, h('span', { class: 'score__more', text: 'Tap for the details' })),
          mascot),
        relaxed),
      h('div', { class: 'fold__body' },
        h('p', { class: 'score__note', text: 'The score mixes resource odds, hot spots, number spread, resource clumps and harbors.' }),
        covered,
        details,
        h('h3', { class: 'panel__subtitle', text: 'Rule check' }),
        checks)));

    this.#els = {
      dial: root.querySelector('.gauge__value'),
      score: root.querySelector('.score'),
      value, grade, relaxed, covered, details, production, spots, checks, mascot,
    };
  }

  /**
   * @param {{ analysis, numbersHidden: boolean, relaxed: string[], settings, fixedLayout: boolean }} props
   */
  render({ analysis, numbersHidden, relaxed, settings, fixedLayout }) {
    if (!analysis) return;
    const els = this.#els;
    els.value.textContent = String(analysis.score);
    els.grade.textContent = analysis.grade;
    els.score.dataset.tone = analysis.tone;
    const mascot = artSrc(SCORE_MASCOT[numbersHidden ? 'hidden' : analysis.tone] ?? SCORE_MASCOT.fair);
    if (els.mascot.getAttribute('src') !== mascot) els.mascot.setAttribute('src', mascot);
    els.dial.style.strokeDashoffset = String(GAUGE_LENGTH * (1 - analysis.score / 100));

    els.relaxed.hidden = relaxed.length === 0;
    els.relaxed.textContent = relaxed.length
      ? `This board couldn't meet ${listJoin(relaxed.map((id) => `"${RULE_BY_ID[id].label}"`))}, so that rule was relaxed.`
      : '';

    els.covered.hidden = !numbersHidden;
    els.details.hidden = numbersHidden;
    if (!numbersHidden) {
      this.#renderProduction(analysis.production);
      this.#renderSpots(analysis.spots);
    }
    this.#renderChecks(analysis.rules, settings, fixedLayout);
  }

  #renderProduction(rows) {
    const widest = Math.max(...rows.map((row) => Math.max(row.share, row.expectedShare)));
    this.#els.production.replaceChildren(...rows.map((row) => {
      const info = TERRAIN_INFO[row.terrain];
      return h('li', { class: 'production__row', 'data-status': row.status },
        icon(row.terrain, ''),
        h('span', { class: 'production__name', text: info.resource }),
        h('span', { class: 'bar', role: 'img', 'aria-label': `${info.resource}: ${percent(row.share)} of all dice dots, fair share ${percent(row.expectedShare)}` },
          h('span', { class: 'bar__fill', style: { '--w': percent(row.share / widest, 1), '--c': info.color } }),
          h('span', { class: 'bar__mark', style: { '--x': percent(row.expectedShare / widest, 1) } })),
        h('span', { class: 'production__value', text: `${row.pips} dots` }),
        h('span', { class: 'badge', 'data-status': row.status, text: STATUS_TEXT[row.status] }));
    }));
  }

  #renderSpots(spots) {
    this.#els.spots.replaceChildren(...spots.map((spot) => h('li', { class: 'spot' },
      h('span', { class: 'spot__pips', text: `${spot.pips} dots` }),
      h('span', { class: 'spot__tiles' }, spot.tiles.map((tile) => h('span', { class: 'spot__tile' },
        icon(tile.terrain),
        h('span', { class: tile.number === 6 || tile.number === 8 ? 'is-red' : '', text: String(tile.number) })))))));
  }

  #renderChecks(results, settings, fixedLayout) {
    this.#els.checks.replaceChildren(...RULES.map((rule) => {
      const { ok, violations } = results[rule.id];
      const enforced = !fixedLayout && settings.rules[rule.id];
      return h('li', { class: 'check', 'data-ok': String(ok) },
        h('span', { class: 'check__mark', 'aria-hidden': 'true', text: ok ? '✓' : '✗' }),
        h('span', { class: 'check__label', text: rule.label }),
        h('span', { class: 'check__state', text: ok ? 'Met' : `${violations} miss${violations === 1 ? '' : 'es'}` }),
        enforced ? h('span', { class: 'chip chip--small', text: 'On' }) : null);
    }));
  }
}
