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

function updatePreviewRange(field, value) {
  const count = Math.max(5, Math.min(500, Math.floor(Number(value) || 5)));
  dispatch({ [field]: count });
  return count;
}

export function machinePreviewSettings() {
  const language = GLOBAL_STATE.language;
  const gauge = GLOBAL_STATE.machineGauge;
  const needlePitchMm = gaugeToNeedlePitchMm(gauge);
  return html`<section id="machine-preview-settings"
    @keydown=${event => event.stopPropagation()} @keyup=${event => event.stopPropagation()}>
    <h2>${t("machine.previewSettings", language)}</h2>
    <label class="machine-gauge-control" data-code-guide-key="machine.gauge">
      <span>${t("machine.gauge", language)}</span>
      <input type="number" min=${MIN_MACHINE_GAUGE} max=${MAX_MACHINE_GAUGE} step="any"
        .value=${String(gauge)}
        @input=${event => event.target.setCustomValidity("")}
        @change=${event => {
          const input = event.target;
          input.setCustomValidity("");
          let value;
          try { value = validateMachineGauge(Number(input.value)); }
          catch (error) { input.setCustomValidity(error.message); input.reportValidity(); return; }
          dispatch({ machineGauge: value });
        }} />
    </label>
    <label data-code-guide-key="machine.preview-needles">
      <span>${t("machine.previewNeedles", language)}</span>
      <input type="number" min="5" max="500" step="1" .value=${String(GLOBAL_STATE.previewNeedleCount)}
        @change=${event => { event.target.value = updatePreviewRange("previewNeedleCount", event.target.value); }} />
    </label>
    <label data-code-guide-key="machine.preview-courses">
      <span>${t("machine.previewCourses", language)}</span>
      <input type="number" min="5" max="500" step="1" .value=${String(GLOBAL_STATE.previewCourseCount)}
        @change=${event => { event.target.value = updatePreviewRange("previewCourseCount", event.target.value); }} />
    </label>
    <span class="machine-needle-pitch" data-code-guide-key="machine.needle-pitch">
      ${t("machine.needlePitch", language)} ${needlePitchMm.toFixed(3)} mm
    </span>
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

  return html`<section id="needle-arrangement-bar">
    <h2>${t("needleArrangement.title", language)}</h2>
    <div class="needle-arrangement-inputs">
      ${GLOBAL_STATE.needleArrangementInputs.map(
        (value, index) => html`<input
          class="needle-arrangement-input"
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
    <input
      class="needle-arrangement-combined"
      type="text"
      aria-label=${t("needleArrangement.combined", language)}
      .value=${combinedArrangement}
      readonly />
    <button
      class="btn solid"
      type="button"
      ?disabled=${!canApplyArrangement}
      @click=${() => {
        if (!canApplyArrangement) return;
        dispatch({ needleArrangement: parsedArrangement });
      }}>
      ${t("needleArrangement.apply", language)}
    </button>
    <button
      class="btn solid"
      type="button"
      ?disabled=${GLOBAL_STATE.needleArrangement.length === 0}
      @click=${() => dispatch({ needleArrangement: [] })}>
      ${t("needleArrangement.withdraw", language)}
    </button>
  </section>`;
}
