/**
 * Turns a settings patch into complete, valid settings before it reaches the reducer.
 * Picking a mode loads its preset rules; changing a rule switches the mode to match.
 */
import { Actions } from '../model/appState.js?v=202612142200';
import { applySettingsPatch } from '../model/Settings.js?v=202612142200';

export const validateSettings = (store) => (next) => (action) => {
  if (action.type !== Actions.SETTINGS_CHANGED) return next(action);
  const settings = applySettingsPatch(store.getState().settings, action.patch ?? {});
  return next({ type: action.type, settings, rebuilds: action.rebuilds });
};
