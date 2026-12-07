import { html, nothing } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { toggleFullscreen } from "../actions/zoomFit";
import { newPattern } from "../actions/importers";
import { isProjectDirty } from "../actions/projectSession.js";
import { openSaveProjectDialog } from "./saveProjectDialog.js";
import { openProjectsDialog } from "./projectsDialog.js";
import companyLogo from "../assets/company-logo.jpg";
import { t } from "../i18n";
import { glyph } from "../ui/iosIcons.js";
import { iosDialog, iosSegment } from "../ui/iosControls.js";

let newProjectOpen = false;
let newProjectTrigger = null;

export function openNewProjectDialog(trigger) {
  newProjectTrigger = trigger;
  newProjectOpen = true;
  dispatch({});
}

export function taskbar({ compact = typeof window !== "undefined" && window.innerWidth < 1400 } = {}) {
  const language = GLOBAL_STATE.language;
  const label = key => t(key, language);
  const actionContent = (icon, key) => html`${glyph(icon, 17)}${compact ? nothing : html`<span>${label(key)}</span>`}`;
  const projectName = GLOBAL_STATE.projectName || label("project.untitled");
  const dirty = isProjectDirty();
  return html`<header id="taskbar" data-ui="ios" class="ios-taskbar">
    <div class="ios-site-brand">
      <img class="ios-site-logo" src=${companyLogo} alt=${label("taskbar.logoAlt")} />
      <h1 class="ios-site-title">${label("taskbar.title")}</h1>
      <div class="ios-project-name" data-dirty=${dirty}>
        <span class="ios-project-name-text" title=${projectName}>${projectName}</span>
        ${dirty ? html`<span class="ios-project-dirty-dot" aria-hidden="true"></span><span>${label("project.unsaved")}</span>` : nothing}
      </div>
    </div>
    <nav class="ios-taskbar-navigation" aria-label=${label("project.workspace")}>
      ${iosSegment({ id: "workspace-navigation",
        label: label("project.workspace"), value: GLOBAL_STATE.workbenchMode === "fabricTexture" ? "fabricTexture" : GLOBAL_STATE.workspaceMode,
        options: [{ value: "machine", label: label("workspace.machine"), icon: glyph("machine") },
          { value: "yarns", label: label("workspace.yarns"), icon: glyph("yarns") },
          { value: "fabricTexture", label: label("workspace.fabricTexture"), icon: glyph("fabric") }],
        onChange: value => value === "fabricTexture" ? dispatch({ workbenchMode: "fabricTexture" })
          : dispatch({ workbenchMode: "classic2d", workspaceMode: value }) })}
    </nav>
    <div class="ios-taskbar-actions">
      <button type="button" class="ios-taskbar-action" id="taskbar-projects"
        aria-label=${label("taskbar.projects")} title=${label("taskbar.projects")}
        @click=${event => openProjectsDialog({ trigger: event.currentTarget, onNew: openNewProjectDialog })}>
        ${actionContent("folder", "taskbar.projects")}</button>
      <button type="button" class="ios-taskbar-action"
        aria-label=${label("taskbar.new")} title=${label("taskbar.new")}
        @click=${event => openNewProjectDialog(event.currentTarget)}>
        ${actionContent("new", "taskbar.new")}</button>
      <button type="button" class="ios-taskbar-action ios-taskbar-save" id="taskbar-save"
        aria-label=${label("taskbar.save")} title=${label("taskbar.save")}
        @click=${event => openSaveProjectDialog({ trigger: event.currentTarget })}>${actionContent("save", "taskbar.save")}</button>
      <span class="ios-taskbar-divider" aria-hidden="true"></span>
      <button type="button" class="ios-taskbar-action"
        aria-label=${label("taskbar.settings")} title=${label("taskbar.settings")} aria-pressed=${GLOBAL_STATE.showSettings}
        @click=${() => dispatch({ showSettings: !GLOBAL_STATE.showSettings })}>${actionContent("settings", "taskbar.settings")}</button>
      <button type="button" class="ios-taskbar-action"
        aria-label=${label("taskbar.fullscreen")} title=${label("taskbar.fullscreen")}
        @click=${() => toggleFullscreen()}>${actionContent("fullscreen", "taskbar.fullscreen")}</button>
    </div>
  </header>`;
}

export function newProjectDialog() {
  const language = GLOBAL_STATE.language;
  return iosDialog({ id: "new-project-dialog", title: t("taskbar.new", language), open: newProjectOpen,
    trigger: newProjectTrigger, closeLabel: t("newProject.cancel", language),
    onClose: () => { newProjectOpen = false; dispatch({}); },
    content: html`<p id="new-project-description" class="ios-confirmation">${t("newProject.confirmation", language)}</p>`,
    footer: html`<button type="button" class="ios-btn-capsule stop" id="confirm-new-project"
        @click=${event => { newProjectOpen = false; event.currentTarget.closest("dialog").close(); newPattern(); }}>
        ${t("taskbar.new", language)}</button>` });
}
