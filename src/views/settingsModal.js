import { html } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { t, setStoredLanguage } from "../i18n";

import { LANGUAGES } from "../i18n/languages";

export function settingsModal() {
  const language = GLOBAL_STATE.language;

  return html` <div id="settings-modal" class="modal">
    <h2>${t("settings.title", language)}</h2>

    <div class="modal-content">
      <label class="form-control language-control" data-code-guide-key="settings.language">
        <span>${t("settings.language", language)}</span>
        <select class="language-select" .value=${language}
          @change=${event => dispatch({ language: setStoredLanguage(event.target.value) })}>
          ${LANGUAGES.map(({ code, label }) => html`<option value=${code} ?selected=${code === language}>${label}</option>`)}
        </select>
      </label>
      <label class="form-control toggle">
        <input
          type="checkbox"
          name="debug"
          ?checked=${GLOBAL_STATE.reverseScroll}
          @change=${(e) => dispatch({ reverseScroll: e.target.checked })} />
        ${t("settings.invertScroll", language)}
      </label>

      <label class="form-control toggle">
        <input
          type="checkbox"
          name="debug"
          ?checked=${GLOBAL_STATE.debug}
          @change=${(e) => dispatch({ debug: e.target.checked })} />
        ${t("settings.debug", language)}
      </label>

    </div>
  </div>`;
}
