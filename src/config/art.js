/**
 * The sheep art: where each picture lives and what it stands for.
 * Pictures are WebP files in assets/art; views read paths from here only.
 */
const ART_DIR = 'assets/art';
export const artSrc = (name) => `${ART_DIR}/${name}.webp`;

/** Icons on buttons, keyed by the button's action. */
export const ACTION_ART = Object.freeze({
  generate: 'icon-generate',
  'reshuffle-numbers': 'icon-reshuffle-numbers',
  'reshuffle-terrain': 'icon-reshuffle-resources',
  'reveal-next': 'icon-reveal',
  'reveal-all': 'icon-reveal',
  share: 'icon-share',
  export: 'icon-save-png',
  print: 'icon-print',
});

/** A badge for each game mode choice. */
export const MODE_ART = Object.freeze({
  random: 'badge-random',
  fair: 'badge-fair',
  tournament: 'badge-tournament',
  beginner: 'badge-beginner',
});

/** Resource pictures, keyed by terrain id. */
export const RESOURCE_ART = Object.freeze({
  forest: 'resource-lumber',
  hills: 'resource-brick',
  pasture: 'resource-wool',
  fields: 'resource-grain',
  mountains: 'resource-ore',
  desert: 'resource-desert',
});

/** Building pictures, keyed by building id. */
export const BUILDING_ART = Object.freeze({
  road: 'building-road',
  settlement: 'building-settlement',
  city: 'building-city',
  development: 'building-dev-card',
});

/** Which sheep sits by the balance score. */
export const SCORE_MASCOT = Object.freeze({
  hidden: 'mascot-sleeping',
  good: 'mascot-celebrate',
  fair: 'mascot-thinking',
  poor: 'mascot-thinking',
});

/** The sheep dealer seen from above: body with the pile-holding arm, the head that
 *  covers the dealing arm's shoulder, and the long dealing arm open or pinching. */
export const DEALER_ART = Object.freeze({
  body: 'dealer-body',
  head: 'dealer-head',
  armOpen: 'dealer-arm-open',
  armPinch: 'dealer-arm-pinch',
});

/** Every picture the app code can ask for, so tests can check they all exist. */
export const ALL_ART = Object.freeze([...new Set([
  ...Object.values(ACTION_ART),
  ...Object.values(MODE_ART),
  ...Object.values(RESOURCE_ART),
  ...Object.values(BUILDING_ART),
  ...Object.values(SCORE_MASCOT),
  ...Object.values(DEALER_ART),
])]);
