import { html } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { toggleFullscreen } from "../actions/zoomFit";
import { newPattern, uploadFile } from "../actions/importers";
import { buttonIcon } from "./uiButton";
import companyLogo from "../assets/company-logo.jpg";
import { t } from "../i18n";

export function taskbar() {
  const language = GLOBAL_STATE.language;

  return html`<div id="taskbar">
    <div class="site-brand" data-code-guide-key="taskbar.brand">
      <img class="site-logo" src=${companyLogo} alt=${t("taskbar.logoAlt", language)} />
      <h1 class="site-title" data-code-guide-key="taskbar.title">${t("taskbar.title", language)}</h1>
    </div>
    <div class="taskbar-buttons">
      <button class="btn icon" data-code-guide-key="taskbar.new" @click=${() => document.getElementById("new-project-dialog").showModal()}>
        ${buttonIcon("newFile", t("taskbar.new", language))}
      </button>
      <button class="btn icon" data-code-guide-key="taskbar.import" @click=${() => uploadFile()}>
        ${buttonIcon("import", t("taskbar.import", language))}
      </button>
      <button class="btn icon" data-code-guide-key="taskbar.export" @click=${() => dispatch({ showDownload: true })}>
        ${buttonIcon("download", t("taskbar.export", language))}
      </button>
      <button
        data-code-guide-key="taskbar.settings"
        class="btn icon ${GLOBAL_STATE.showSettings ? "open" : ""}"
        @click=${() => dispatch({ showSettings: !GLOBAL_STATE.showSettings })}>
        ${buttonIcon("settings", t("taskbar.settings", language))}
      </button>
      <button class="btn icon" data-code-guide-key="taskbar.fullscreen" @click=${() => toggleFullscreen()}>
        ${buttonIcon("fullscreen", t("taskbar.fullscreen", language))}
      </button>
    </div>
    <div class="workbench-mode-controls" role="group" aria-label="工作区">
      <button type="button" class="btn ${GLOBAL_STATE.workbenchMode === "classic2d" ? "selected" : ""}"
        aria-pressed=${GLOBAL_STATE.workbenchMode === "classic2d"}
        @click=${() => dispatch({ workbenchMode: "classic2d" })}>Classic 2D</button>
      <button type="button" class="btn ${GLOBAL_STATE.workbenchMode === "pbr25d" ? "selected" : ""}"
        aria-pressed=${GLOBAL_STATE.workbenchMode === "pbr25d"}
        @click=${() => dispatch({ workbenchMode: "pbr25d" })}>PBR + 2.5D</button>
      <button type="button" class="btn ${GLOBAL_STATE.workbenchMode === "fabricTexture" ? "selected" : ""}"
        aria-pressed=${GLOBAL_STATE.workbenchMode === "fabricTexture"}
        @click=${() => dispatch({ workbenchMode: "fabricTexture" })}>面料纹理（实验）</button>
    </div>
    <div
      class="fabric-mode-controls ${GLOBAL_STATE.workbenchMode === "classic2d" ? "" : "workspace-hidden"}"
      role="group"
      aria-label=${t("workspace.navigation", language)}>
      <button
        type="button"
        class="btn ${GLOBAL_STATE.workspaceMode === "machine" ? "selected" : ""}"
        aria-pressed=${GLOBAL_STATE.workspaceMode === "machine"}
        @click=${() => dispatch({ workspaceMode: "machine" })}>
        ${t("workspace.machine", language)}
      </button>
      <button type="button"
        class="btn ${GLOBAL_STATE.workspaceMode === "yarns" ? "selected" : ""}"
        aria-pressed=${GLOBAL_STATE.workspaceMode === "yarns"}
        @click=${() => dispatch({ workspaceMode: "yarns" })}>
        ${t("workspace.yarns", language)}
      </button>
    </div>
  </div>`;
}

export function newProjectDialog() {
  const language = GLOBAL_STATE.language;
  return html`<dialog id="new-project-dialog" aria-labelledby="new-project-title"
    aria-describedby="new-project-description"
    @keydown=${event => event.stopPropagation()} @keyup=${event => event.stopPropagation()}>
    <h2 id="new-project-title">${t("taskbar.new", language)}</h2>
    <p id="new-project-description">${t("newProject.confirmation", language)}</p>
    <div class="new-project-actions">
      <button type="button" class="btn solid" autofocus
        @click=${event => event.currentTarget.closest("dialog").close()}>${t("newProject.cancel", language)}</button>
      <button type="button" class="btn solid" id="confirm-new-project"
        @click=${event => {
          event.currentTarget.closest("dialog").close();
          newPattern();
        }}>${t("taskbar.new", language)}</button>
    </div>
  </dialog>`;
}
