import { html } from "lit-html";
import { dispatch, GLOBAL_STATE } from "../state";
import { t } from "../i18n";
import {
  combineNeedleArrangementInputs,
  isValidNeedleArrangement,
  normalizeNeedleArrangementInput,
  parseNeedleArrangementInputs,
} from "../simulation/needleArrangementOverlay.js";

import { gaugeToNeedlePitchMm } from "../simulation/yarnLengthMetrics";
import { MIN_MACHINE_GAUGE, MAX_MACHINE_GAUGE, validateMachineGauge } from "../domain/machineGauge.js";
import { iosStepper, needleTypeColor } from "../ui/iosControls.js";
import { iconTile } from "../ui/iosIcons.js";

function updatePreviewRange(field, value) {
  const count = Math.max(5, Math.min(300, Math.floor(Number(value) || 5)));
  dispatch({ [field]: count });
  return count;
}

export function machinePreviewSettings() {
  const language = GLOBAL_STATE.language;
  const gauge = GLOBAL_STATE.machineGauge;
  const needlePitchMm = gaugeToNeedlePitchMm(gauge);
  const stepper = (field, labelKey) => iosStepper({ label: t(labelKey, language), value: GLOBAL_STATE[field],
    min: 5, max: 300, onChange: value => updatePreviewRange(field, value),
    decreaseLabel: t("common.decrease", language, { label: t(labelKey, language) }),
    increaseLabel: t("common.increase", language, { label: t(labelKey, language) }) });
  return html`<section id="machine-preview-settings" class="ios-machine-settings"
    @keydown=${event => event.stopPropagation()} @keyup=${event => event.stopPropagation()}>
    <header class="ios-section-header"><h2>${t("machine.previewSettings", language)}</h2>
      <span class="ios-tag quick">${t("machine.previewImmediate", language)}</span></header>
    <div class="ios-group">
    <label class="ios-row" data-code-guide-key="machine.gauge">
      <span class="ios-row-label">${iconTile("b_gauge")}${t("machine.gauge", language)}</span>
      <span class="ios-row-value"><input class="ios-input" type="number" min=${MIN_MACHINE_GAUGE} max=${MAX_MACHINE_GAUGE} step="any"
        aria-label=${t("machine.gauge", language)}
        .value=${String(gauge)}
        @input=${event => event.target.setCustomValidity("")}
        @change=${event => {
          const input = event.target;
          input.setCustomValidity("");
          let value;
          try { value = validateMachineGauge(Number(input.value)); }
          catch { input.setCustomValidity(t("machine.invalidGauge", language, { min: MIN_MACHINE_GAUGE, max: MAX_MACHINE_GAUGE })); input.reportValidity(); return; }
          dispatch({ machineGauge: value });
        }} /><span class="ios-unit">G</span></span>
    </label>
    <div class="ios-row" data-code-guide-key="machine.preview-needles">
      <label class="ios-row-label" for="preview-needle-count">${iconTile("b_needles")}${t("machine.previewNeedles", language)}</label>
      <span class="ios-row-value"><input class="ios-input" id="preview-needle-count" type="number" min="5" max="300" step="1" .value=${String(GLOBAL_STATE.previewNeedleCount)}
        @change=${event => { event.target.value = updatePreviewRange("previewNeedleCount", event.target.value); }} />
        ${stepper("previewNeedleCount", "machine.previewNeedles")}</span>
    </div>
    <div class="ios-row" data-code-guide-key="machine.preview-courses">
      <label class="ios-row-label" for="preview-course-count">${iconTile("b_courses")}${t("machine.previewCourses", language)}</label>
      <span class="ios-row-value"><input class="ios-input" id="preview-course-count" type="number" min="5" max="300" step="1" .value=${String(GLOBAL_STATE.previewCourseCount)}
        @change=${event => { event.target.value = updatePreviewRange("previewCourseCount", event.target.value); }} />
        ${stepper("previewCourseCount", "machine.previewCourses")}</span>
    </div>
    </div>
    <p class="ios-section-footer" data-code-guide-key="machine.needle-pitch">
      ${t("machine.previewHelp", language, { pitch: needlePitchMm.toFixed(3) })}
    </p>
  </section>`;
}

function updateArrangementInput(index, value) {
  const normalizedValue = normalizeNeedleArrangementInput(value);
  const needleArrangementInputs = [...GLOBAL_STATE.needleArrangementInputs];
  needleArrangementInputs[index] = normalizedValue;
  dispatch({ needleArrangementInputs });
  return normalizedValue;
}

export function needleArrangementBar() {
  const language = GLOBAL_STATE.language;
  const parsedArrangement = parseNeedleArrangementInputs(
    GLOBAL_STATE.needleArrangementInputs
  );
  const combinedArrangement = combineNeedleArrangementInputs(
    GLOBAL_STATE.needleArrangementInputs
  );
  const canApplyArrangement = isValidNeedleArrangement(parsedArrangement);

  const applied = GLOBAL_STATE.needleArrangement;
  const types = [...new Set(applied)].sort((a, b) => a - b);
  return html`<section id="needle-arrangement-bar" class="ios-needle-arrangement"
    @keydown=${event => event.stopPropagation()} @keyup=${event => event.stopPropagation()}>
    <h2 class="ios-section-header">${t("needleArrangement.title", language)}</h2>
    <div class="ios-group ios-arrangement-card">
    <div class="ios-arrangement-inputs">
      ${GLOBAL_STATE.needleArrangementInputs.map(
        (value, index) => html`<input
          class="ios-arrangement-input"
          id=${`needle-arrangement-input-${index + 1}`}
          type="text"
          inputmode="text"
          pattern="[0-9, ]*"
          autocomplete="off"
          aria-label=${t("needleArrangement.input", language, {
            number: index + 1,
          })}
          .value=${value}
          @input=${(event) => {
            event.target.value = updateArrangementInput(
              index,
              event.target.value
            );
          }} />`
      )}
    </div>
    <div class="ios-arrangement-confirm">
    <label for="needle-arrangement-combined">${t("needleArrangement.combined", language)}</label>
    <input id="needle-arrangement-combined"
      class="ios-arrangement-combined"
      type="text"
      aria-label=${t("needleArrangement.combined", language)}
      .value=${combinedArrangement}
      readonly />
    <button class="ios-link stop" type="button"
      ?disabled=${applied.length === 0} @click=${() => dispatch({ needleArrangement: [] })}>
      ${t("needleArrangement.withdraw", language)}</button>
    <button
      class="ios-link"
      type="button"
      ?disabled=${!canApplyArrangement}
      @click=${() => {
        if (!canApplyArrangement) return;
        dispatch({ needleArrangement: parsedArrangement });
      }}>
      ${t("needleArrangement.apply", language)}
    </button>
    </div>
    <div class="ios-arrangement-applied">
      <div class="ios-arrangement-chips">${applied.map(type => html`<span class="ios-needle-type"
        style=${`--needle-type-color: ${needleTypeColor(type)}`}>${type}</span>`)}</div>
      <p>${applied.length ? t("needleArrangement.summary", language, { count: applied.length, types: types.join(" / ") })
        : t("needleArrangement.empty", language)}</p>
    </div>
    </div>
    <p class="ios-section-footer">${t("needleArrangement.help", language)}</p>
  </section>`;
}
