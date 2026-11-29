import { html } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { TEXTURE_PERFORMANCE_MODES } from "../constants";
import { t } from "../i18n";

function updateTexturePerformanceMode(value) {
  dispatch({
    texturePerformanceMode: value,
    texturePreviewInteractionActive: false,
  });
}


export function texturePerformanceControls() {
  const language = GLOBAL_STATE.language;

  return html`<label class="form-control yarn-performance-control" data-code-guide-key="yarn.performance">
    <span>${t("texturePerformance.label", language)}</span>
    <select
      .value=${GLOBAL_STATE.texturePerformanceMode ||
      TEXTURE_PERFORMANCE_MODES.AUTO}
      @change=${(e) => updateTexturePerformanceMode(e.target.value)}>
      <option
        value=${TEXTURE_PERFORMANCE_MODES.AUTO}
        ?selected=${(GLOBAL_STATE.texturePerformanceMode ||
          TEXTURE_PERFORMANCE_MODES.AUTO) === TEXTURE_PERFORMANCE_MODES.AUTO}>
        ${t("texturePerformance.auto", language)}
      </option>
      <option
        value=${TEXTURE_PERFORMANCE_MODES.QUALITY}
        ?selected=${GLOBAL_STATE.texturePerformanceMode ===
        TEXTURE_PERFORMANCE_MODES.QUALITY}>
        ${t("texturePerformance.quality", language)}
      </option>
      <option
        value=${TEXTURE_PERFORMANCE_MODES.SOLID}
        ?selected=${GLOBAL_STATE.texturePerformanceMode ===
        TEXTURE_PERFORMANCE_MODES.SOLID}>
        ${t("texturePerformance.solid", language)}
      </option>
    </select>
  </label>`;
}
