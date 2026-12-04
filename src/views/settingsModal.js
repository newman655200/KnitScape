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
        <label class="ios-row">
          <span class="ios-row-label">${t("settings.language", language)}</span>
          <span class="ios-row-value"><select class="ios-select" .value=${language}
            @change=${event => dispatch({ language: setStoredLanguage(event.target.value) })}>
            ${LANGUAGES.map(({ code, label }) => html`<option value=${code} ?selected=${code === language}>${label}</option>`)}
          </select>${glyph("menu")}</span>
        </label>
      </div>
      <p class="ios-section-footer">${t("settings.languageHelp", language)}</p>
    </section>` });
}