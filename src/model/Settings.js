/**
 * User settings: schema, defaults and the rules for changing them.
 * Pure functions only; the validateSettings middleware runs them on every change.
 */
import { BOARD_SPECS, DEFAULT_SPEC_ID } from '../config/constants.js?v=202612142030';
import { MODES, RULE_IDS, MODE_CHOICES } from '../config/rules.js?v=202612142030';

export const DEFAULT_SETTINGS = Object.freeze({
  specId: DEFAULT_SPEC_ID,
  mode: 'fair',
  rules: MODES.fair.rules,
  hideNumbers: false,
  showPips: true,
  animations: true,
});

const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

const sanitizeRules = (rules, fallback) =>
  Object.freeze(Object.fromEntries(RULE_IDS.map((id) => [id, bool(rules?.[id], fallback[id])])));

/** The preset whose rules match exactly, or "custom". */
export function detectMode(rules) {
  const match = MODE_CHOICES.find((id) =>
    !MODES[id].fixedLayout && RULE_IDS.every((rule) => MODES[id].rules[rule] === rules[rule]));
  return match ?? 'custom';
}

/** Cleans untrusted input (storage, URL) into valid settings. */
export function sanitizeSettings(input, base = DEFAULT_SETTINGS) {
  const source = input && typeof input === 'object' ? input : {};
  const specId = source.specId in BOARD_SPECS ? source.specId : base.specId;
  const mode = source.mode in MODES ? source.mode : base.mode;
  const rules = sanitizeRules(source.rules, base.rules);
  return Object.freeze({
    specId,
    mode,
    rules,
    hideNumbers: bool(source.hideNumbers, base.hideNumbers),
    showPips: bool(source.showPips, base.showPips),
    animations: bool(source.animations, base.animations),
  });
}

/**
 * Applies a partial change. Picking a preset mode loads its rules;
 * changing rules switches the mode to the matching preset or "custom".
 */
export function applySettingsPatch(current, patch = {}) {
  const next = sanitizeSettings({ ...current, ...patch, rules: { ...current.rules, ...patch.rules } }, current);
  if (patch.mode && patch.mode !== 'custom' && MODES[patch.mode].rules) {
    return Object.freeze({ ...next, mode: patch.mode, rules: MODES[patch.mode].rules });
  }
  if (patch.rules) return Object.freeze({ ...next, mode: detectMode(next.rules) });
  return next;
}

export const isFixedLayout = (settings) => Boolean(MODES[settings.mode]?.fixedLayout);
