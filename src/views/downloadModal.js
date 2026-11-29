import { html } from "lit-html";
import { downloadProject } from "../actions/exporters";
import { GLOBAL_STATE } from "../state";
import { buttonIcon } from "./uiButton";
import { t } from "../i18n";

export function downloadModal() {
  const language = GLOBAL_STATE.language;
  return html`<div class="modal">
    <h2>${t("download.title", language)}</h2>
    <div class="modal-content">
      <button class="btn solid" ?disabled=${GLOBAL_STATE.projectExporting}
        @click=${() => downloadProject()}>
        ${buttonIcon("download", t(GLOBAL_STATE.projectExporting ? "download.saving" : "download.projectPackage", language))}
      </button>
    </div>
  </div>`;
}
