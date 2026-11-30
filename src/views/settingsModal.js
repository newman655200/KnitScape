import { html } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { t, setStoredLanguage } from "../i18n";
import { LANGUAGES } from "../i18n/languages";
import { iosDialog } from "../ui/iosControls.js";
import { glyph } from "../ui/iosIcons.js";

export function settingsModal() {
  const language = GLOBAL_STATE.language;
  return iosDialog({ id: "settings-modal", title: t("settings.title", language), open: GLOBAL_STATE.showSettings,
    closeLabel: t("common.done", language), onClose: () => dispatch({ showSettings: false }),
    content: html`<section>
      <h3 class="ios-section-header">${t("settings.interface", language)}</h3>
      <div class="ios-group">
        <label class="ios-row" data-code-guide-key="settings.language">
          <span class="ios-row-label">${t("settings.language", language)}</span>
          <span class="ios-row-value"><select class="ios-select" .value=${language}
            @change=${event => dispatch({ language: setStoredLanguage(event.target.value) })}>
            ${LANGUAGES.map(({ code, label }) => html`<option value=${code} ?selected=${code === language}>${label}</option>`)}
          </select>${glyph("menu")}</span>
        </label>
        <label class="ios-row"><span>${t("settings.invertScroll", language)}</span>
          <input class="ios-switch" type="checkbox" name="reverseScroll" role="switch"
            ?checked=${GLOBAL_STATE.reverseScroll} @change=${event => dispatch({ reverseScroll: event.target.checked })} />
        </label>
      </div>
      <p class="ios-section-footer">${t("settings.languageHelp", language)}</p>
    </section>
    <section><h3 class="ios-section-header">${t("settings.development", language)}</h3>
      <div class="ios-group"><label class="ios-row"><span>${t("settings.debug", language)}</span>
        <input class="ios-switch" type="checkbox" name="debug" role="switch"
          ?checked=${GLOBAL_STATE.debug} @change=${event => dispatch({ debug: event.target.checked })} />
      </label></div>
    </section>` });
}