/**
 * Fair-play rule metadata and the game modes built from them.
 * The rule logic lives in services/rules.service.js; this file only describes them.
 */

export const RULES = Object.freeze([
  {
    id: 'noAdjacentRedNumbers',
    label: 'No 6 next to 8',
    help: 'The red numbers (6 and 8) never touch, so no spot gets two of them.',
  },
  {
    id: 'noAdjacent2and12',
    label: 'No 2 next to 12',
    help: 'The rarest rolls never touch, so no spot is nearly dead.',
  },
  {
    id: 'noAdjacentSameNumbers',
    label: 'No matching numbers touching',
    help: 'Two tiles with the same number never share an edge.',
  },
  {
    id: 'limitHotSpots',
    label: 'No hot spots',
    help: 'No crossroads collects more than 12 dots of production.',
  },
  {
    id: 'balancedResources',
    label: 'Balanced resource odds',
    help: 'Every resource gets a fair share of the dice, within 20% of its tile share.',
  },
  {
    id: 'noAdjacentSameTerrain',
    label: 'No same resource touching',
    help: 'Two tiles of the same resource never share an edge.',
  },
  {
    id: 'harborBalance',
    label: 'Fair harbors',
    help: 'A 2:1 harbor never sits next to the resource it trades.',
  },
  {
    id: 'desertInCenter',
    label: 'Desert in the center',
    help: 'The desert goes in the middle (both deserts for 5–6 players).',
  },
].map(Object.freeze));

export const RULE_IDS = Object.freeze(RULES.map((rule) => rule.id));
export const RULE_BY_ID = Object.freeze(Object.fromEntries(RULES.map((rule) => [rule.id, rule])));

/** When a board can't meet every rule, rules are dropped in this order (least important first). */
export const RELAX_ORDER = Object.freeze([
  'limitHotSpots',
  'harborBalance',
  'noAdjacentSameTerrain',
  'balancedResources',
  'noAdjacentSameNumbers',
  'noAdjacent2and12',
  'desertInCenter',
  'noAdjacentRedNumbers',
]);

const ruleSet = (...enabled) =>
  Object.freeze(Object.fromEntries(RULE_IDS.map((id) => [id, enabled.includes(id)])));

export const MODES = Object.freeze({
  random: Object.freeze({
    id: 'random',
    label: 'Random',
    description: 'A pure shuffle. Anything can happen, just like tipping out the box.',
    rules: ruleSet(),
  }),
  fair: Object.freeze({
    id: 'fair',
    label: 'Fair',
    description: 'The classic fair-play rules: no 6 by 8, no 2 by 12, no twins, balanced odds.',
    rules: ruleSet('noAdjacentRedNumbers', 'noAdjacent2and12', 'noAdjacentSameNumbers', 'balancedResources'),
  }),
  tournament: Object.freeze({
    id: 'tournament',
    label: 'Tournament',
    description: 'Every balance rule on, for the most even board you can get.',
    rules: ruleSet(...RULE_IDS.filter((id) => id !== 'desertInCenter')),
  }),
  beginner: Object.freeze({
    id: 'beginner',
    label: 'Beginner',
    description: 'A fixed, well-balanced starter layout that is easy to learn on.',
    rules: ruleSet(),
    fixedLayout: true,
  }),
  custom: Object.freeze({
    id: 'custom',
    label: 'Custom',
    description: 'Your own mix of rules.',
    rules: null,
  }),
});

/** Modes shown as choices; "custom" is reached by changing a rule. */
export const MODE_CHOICES = Object.freeze(['random', 'fair', 'tournament', 'beginner']);
