import { html, nothing } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { toggleFullscreen } from "../actions/zoomFit";
import { newPattern, uploadFile } from "../actions/importers";
import companyLogo from "../assets/company-logo.jpg";
import { t } from "../i18n";
import { glyph } from "../ui/iosIcons.js";
import { iosDialog, iosSegment } from "../ui/iosControls.js";

let newProjectOpen = false;
let newProjectTrigger = null;

export function taskbar({ compact = typeof window !== "undefined" && window.innerWidth < 1400 } = {}) {
  const language = GLOBAL_STATE.language;
  const label = key => t(key, language);
  const actionContent = (icon, key) => html`${glyph(icon, 17)}${compact ? nothing : html`<span>${label(key)}</span>`}`;
  return html`<header id="taskbar" data-ui="ios" class="ios-taskbar">
    <div class="ios-site-brand" data-code-guide-key="taskbar.brand">
      <img class="ios-site-logo" src=${companyLogo} alt=${label("taskbar.logoAlt")} />
      <h1 class="ios-site-title" data-code-guide-key="taskbar.title">${label("taskbar.title")}</h1>
    </div>
    <nav class="ios-taskbar-navigation" aria-label=${label("workspace.workbench")}>
      ${iosSegment({ id: "workbench-mode-controls", label: label("workspace.workbench"), value: GLOBAL_STATE.workbenchMode,
        options: [{ value: "classic2d", label: label("workspace.classic2d") },
          { value: "pbr25d", label: label("workspace.pbr25d") },
          { value: "fabricTexture", label: label("workspace.fabricTexture") }],
        onChange: workbenchMode => dispatch({ workbenchMode }) })}
      ${GLOBAL_STATE.workbenchMode === "classic2d" ? iosSegment({ id: "fabric-mode-controls",
        label: label("workspace.navigation"), value: GLOBAL_STATE.workspaceMode,
        options: [{ value: "machine", label: label("workspace.machine"), icon: glyph("machine") },
          { value: "yarns", label: label("workspace.yarns"), icon: glyph("yarns") }],
        onChange: workspaceMode => dispatch({ workspaceMode }) }) : nothing}
    </nav>
    <div class="ios-taskbar-actions">
      <button type="button" class="ios-taskbar-action" data-code-guide-key="taskbar.new"
        aria-label=${label("taskbar.new")} title=${label("taskbar.new")}
        @click=${event => { newProjectTrigger = event.currentTarget; newProjectOpen = true; dispatch({}); }}>
        ${actionContent("new", "taskbar.new")}</button>
      <button type="button" class="ios-taskbar-action" data-code-guide-key="taskbar.import"
        aria-label=${label("taskbar.import")} title=${label("taskbar.import")}
        @click=${() => uploadFile()}>${actionContent("import", "taskbar.import")}</button>
      <button type="button" class="ios-taskbar-action ios-taskbar-export" data-code-guide-key="taskbar.export"
        aria-label=${label("taskbar.export")} title=${label("taskbar.export")}
        @click=${() => dispatch({ showDownload: true })}>${actionContent("export", "taskbar.export")}</button>
      <button type="button" class="ios-taskbar-action" data-code-guide-key="taskbar.settings"
        aria-label=${label("taskbar.settings")} title=${label("taskbar.settings")} aria-pressed=${GLOBAL_STATE.showSettings}
        @click=${() => dispatch({ showSettings: !GLOBAL_STATE.showSettings })}>${actionContent("settings", "taskbar.settings")}</button>
      <button type="button" class="ios-taskbar-action" data-code-guide-key="taskbar.fullscreen"
        aria-label=${label("taskbar.fullscreen")} title=${label("taskbar.fullscreen")}
        @click=${() => toggleFullscreen()}>${actionContent("fullscreen", "taskbar.fullscreen")}</button>
    </div>
  </header>`;
}

export function newProjectDialog() {
  const language = GLOBAL_STATE.language;
  return iosDialog({ id: "new-project-dialog", title: t("taskbar.new", language), open: newProjectOpen,
    trigger: newProjectTrigger, closeLabel: t("common.done", language),
    onClose: () => { newProjectOpen = false; dispatch({}); },
    content: html`<p id="new-project-description" class="ios-confirmation">${t("newProject.confirmation", language)}</p>`,
    footer: html`<button type="button" class="ios-btn-capsule view" autofocus
        @click=${event => event.currentTarget.closest("dialog").close()}>${t("newProject.cancel", language)}</button>
      <button type="button" class="ios-btn-capsule stop" id="confirm-new-project"
        @click=${event => { newProjectOpen = false; event.currentTarget.closest("dialog").close(); newPattern(); }}>
        ${t("taskbar.new", language)}</button>` });
}