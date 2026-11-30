import { html } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { GLOBAL_STATE, dispatch } from "../state.js";
import { setKnittabilitySetting } from "../actions/knittabilitySettings.js";
import { t } from "../i18n/index.js";
import { iosDialog } from "../ui/iosControls.js";

const fields = {
  machine: ["trackCount", "needleCount", "feederCount"],
  limits: ["maxConsecutiveTucks", "maxHeldCourses", "maxFloatNeedles"],
};
let open = false;
let trigger = null;
let focusedField = "machine.trackCount";
let projectGeneration;
const drafts = new Map();
const errors = new Set();
const focusValues = new Map();

export function openKnittabilitySettings(group = "machine", key = "trackCount", origin = null) {
  focusedField = fields[group]?.includes(key) ? `${group}.${key}` : "machine.trackCount";
  trigger = origin;
  drafts.clear();
  errors.clear();
  focusValues.clear();
  projectGeneration = GLOBAL_STATE.projectGeneration;
  open = true;
  dispatch({});
}

function closeSheet() {
  open = false;
  drafts.clear();
  errors.clear();
  focusValues.clear();
  dispatch({});
}

function editSetting(event, group, key) {
  const input = event.currentTarget;
  const field = `${group}.${key}`;
  if (!focusValues.has(field)) focusValues.set(field, GLOBAL_STATE.knittabilitySettings[group][key]);
  drafts.set(field, input.value);
  const value = input.value.trim() === "" ? null : Number(input.value);
  const invalid = input.validity.badInput || (value !== null && (!Number.isSafeInteger(value) || value <= 0));
  if (invalid) {
    errors.add(field);
    const originalValue = focusValues.get(field);
    if (GLOBAL_STATE.knittabilitySettings[group][key] !== originalValue) {
      setKnittabilitySetting(group, key, originalValue);
    } else dispatch({});
    return;
  }
  errors.delete(field);
  drafts.delete(field);
  const result = setKnittabilitySetting(group, key, value);
  if (!result.ok) { errors.add(field); dispatch({}); }
}

export function knittabilitySettingsSheet() {
  const { language, knittabilitySettings } = GLOBAL_STATE;
  if (projectGeneration !== GLOBAL_STATE.projectGeneration) {
    drafts.clear(); errors.clear(); focusValues.clear(); projectGeneration = GLOBAL_STATE.projectGeneration;
  }
  return iosDialog({ id: "knittability-settings-dialog", title: t("knittability.settingsTitle", language),
    open, trigger, onClose: closeSheet, closeLabel: t("common.done", language), className: "ios-knittability-sheet",
    content: html`<div class="ios-sheet-scope"><span class="ios-tag view">${t("knittability.settingsScope", language)}</span></div>
      ${Object.entries(fields).map(([group, keys]) => html`
        <h3 class="ios-section-header">${t(`knittability.${group}Group`, language)}</h3>
        <div class="ios-group">${keys.map(key => {
          const field = `${group}.${key}`, id = `knittability-${group}-${key}`;
          const unit = group === "limits" ? key === "maxFloatNeedles" ? "needles" : "feeds" : null;
          return html`<div class="ios-setting-field"><label class="ios-row" for=${id}>
            <span>${t(`knittability.${group}.${key}`, language)}</span>
            <span class="ios-setting-value"><input id=${id} class="ios-number" type="number" min="1" step="1"
              ?autofocus=${focusedField === field} placeholder=${t("common.unset", language)}
              aria-label=${t(group === "limits" ? `knittability.limitLabel.${key}` : `knittability.machine.${key}`, language)}
              aria-invalid=${errors.has(field) ? "true" : "false"} aria-describedby=${`${id}-error`}
              .value=${live(drafts.get(field) ?? String(knittabilitySettings[group][key] ?? ""))}
              @focus=${() => focusValues.set(field, GLOBAL_STATE.knittabilitySettings[group][key])}
              @blur=${() => focusValues.delete(field)}
              @input=${event => editSetting(event, group, key)} />
              ${unit ? t(`knittability.unit.${unit}`, language) : null}</span>
          </label><span id=${`${id}-error`} class="ios-field-error" role="status">
            ${errors.has(field) ? t("knittability.positiveIntegerRequired", language) : ""}</span></div>`;
        })}</div><p class="ios-section-footer">${t(`knittability.${group}Help`, language)}</p>`)} ` });
}
