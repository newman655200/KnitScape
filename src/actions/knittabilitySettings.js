import { GLOBAL_STATE, dispatch } from "../state.js";
import { DEFAULT_KNITTABILITY_SETTINGS, normalizeKnittabilitySettings } from "../domain/knittabilitySettings.js";

export function setKnittabilitySetting(group, key, value) {
  if (!Object.hasOwn(DEFAULT_KNITTABILITY_SETTINGS, group) ||
    !Object.hasOwn(DEFAULT_KNITTABILITY_SETTINGS[group], key)) {
    return { ok: false, reason: "Unknown knittability settings field." };
  }
  let settings;
  try {
    settings = normalizeKnittabilitySettings({ ...GLOBAL_STATE.knittabilitySettings,
      [group]: { ...GLOBAL_STATE.knittabilitySettings[group], [key]: value } });
  } catch (error) {
    return { ok: false, reason: error.message };
  }
  dispatch({ knittabilitySettings: settings });
  return { ok: true };
}
