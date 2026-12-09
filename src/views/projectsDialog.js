import { html, nothing } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { t } from "../i18n/index.js";
import { iosDialog, iosMenu } from "../ui/iosControls.js";
import { glyph } from "../ui/iosIcons.js";
import { probeLocalService, listProjects, readProject, projectThumbnail, renameProject, copyProject, deleteProject, serviceErrorText } from "../actions/localServiceClient.js";
import { isCurrentProject, renameProjectSession, invalidateProjectSession } from "../actions/projectSession.js";
import { loadProjectFile, uploadFile } from "../actions/importers";
import { validateProjectName, sameProjectName } from "../domain/projectName.js";
import { requestUnsavedChanges } from "./unsavedChangesDialog.js";
import { openSaveProjectDialog } from "./saveProjectDialog.js";

let dialog = null;
let editor = null;
const label = (key, values) => t(key, GLOBAL_STATE.language, values);

export function formatProjectModifiedAt(value, language, now = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return t("project.unknownTime", language);
  const pad = number => String(number).padStart(2, "0");
  const day = item => `${item.getFullYear()}-${item.getMonth()}-${item.getDate()}`;
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
  if (day(date) === day(now)) return `${t("projects.today", language)} ${time}`;
  if (day(date) === day(yesterday)) return `${t("projects.yesterday", language)} ${time}`;
  const monthDay = `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return date.getFullYear() === now.getFullYear() ? `${monthDay} ${time}` : `${date.getFullYear()}-${monthDay}`;
}

export function formatProjectSize(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

function releaseThumbnails(current) {
  for (const url of current.thumbnails.values()) URL.revokeObjectURL(url);
  current.thumbnails.clear();
}

function closeProjects() {
  if (!dialog) return;
  releaseThumbnails(dialog);
  if (typeof document !== "undefined") {
    document.querySelectorAll('#projects-dialog [popover]').forEach(menu => {
      if (menu.matches(":popover-open")) menu.hidePopover();
    });
  }
  dialog = null; editor = null;
  dispatch({});
}

async function refreshProjects(current) {
  const revision = ++current.revision;
  releaseThumbnails(current);
  current.loading = true;
  dispatch({});
  try {
    const projects = await listProjects();
    if (dialog !== current || revision !== current.revision) return;
    current.projects = projects;
    // Thumbnail responses cannot revive removed cards or retain abandoned object URLs.
    for (const project of projects.filter(item => item.thumbnail === "preview" && item.readable !== false)) {
      projectThumbnail(project.name).then(blob => {
        if (dialog !== current || revision !== current.revision) return;
        current.thumbnails.set(project.name, URL.createObjectURL(blob));
        dispatch({});
      }).catch(() => { /* File placeholder remains available if its preview cannot be read. */ });
    }
  } catch (error) {
    if (dialog === current) current.error = serviceErrorText(error, GLOBAL_STATE.language);
  } finally {
    if (dialog === current && revision === current.revision) { current.loading = false; dispatch({}); }
  }
}

export async function openProjectsDialog({ trigger, onNew } = {}) {
  if (dialog) return;
  const current = { trigger, onNew, projects: [], thumbnails: new Map(), available: false,
    loading: true, busy: false, error: "", openFileAgain: false, revision: 0 };
  dialog = current;
  dispatch({});
  try {
    const service = await probeLocalService();
    if (dialog !== current) return;
    current.available = service.available;
    if (service.available) await refreshProjects(current);
  } catch (error) {
    if (dialog === current) current.error = serviceErrorText(error, GLOBAL_STATE.language);
  } finally {
    if (dialog === current) { current.loading = false; dispatch({}); }
  }
}

function openProject(current, project) {
  if (current.busy || project.readable === false) return;
  return requestUnsavedChanges(async () => {
    if (dialog !== current || current.busy) return;
    const generation = GLOBAL_STATE.projectGeneration;
    current.busy = true; current.error = ""; dispatch({});
    try {
      const blob = await readProject(project.name);
      if (dialog !== current || GLOBAL_STATE.projectGeneration !== generation) return;
      const opened = await loadProjectFile(new File([blob], `${project.name}.knitscape`, { type: "application/zip" }), {
        session: { name: project.name, location: "projects", modifiedAt: project.modifiedAt },
      });
      if (dialog !== current || !opened) return;
      closeProjects();
      dispatch({ workbenchMode: "classic2d", workspaceMode: "machine" });
    } catch (error) {
      window.alert(error.code === "PROJECT_NEEDS_NEWER_VERSION" || error.details?.code === "PROJECT_NEEDS_NEWER_VERSION"
        ? label("alerts.projectNeedsNewerVersion") : label("alerts.projectImportFailed") + "\n" + error.message);
    } finally { current.busy = false; if (dialog === current) dispatch({}); }
  });
}

function openOtherFile(current) {
  return requestUnsavedChanges(async () => {
    if (dialog !== current || current.busy) return;
    current.openFileAgain = globalThis.navigator?.userActivation?.isActive === false;
    dispatch({});
    if (current.openFileAgain) return;
    try {
      const file = await uploadFile({ onFileSelected: () => {
        if (dialog === current) { current.busy = true; dispatch({}); }
      } });
      if (file && dialog === current) { closeProjects(); dispatch({ workbenchMode: "classic2d", workspaceMode: "machine" }); }
    } finally { current.busy = false; if (dialog === current) dispatch({}); }
  });
}

async function mutateProject(current, operation) {
  if (dialog !== current || current.busy) return;
  current.busy = true; current.error = ""; dispatch({});
  try {
    await operation();
    if (dialog !== current) return;
    editor = null;
    await refreshProjects(current);
  } catch (error) {
    if (dialog === current) { current.error = serviceErrorText(error, GLOBAL_STATE.language); editor = null; }
  } finally { current.busy = false; if (dialog === current) dispatch({}); }
}

function copyProjectCard(current, project) {
  const suffix = label("projects.copySuffix");
  let number = 1, name;
  do {
    const ending = ` ${suffix}${number === 1 ? "" : ` ${number}`}`;
    name = [...project.name].slice(0, 120 - [...ending].length).join("") + ending;
    number++;
  } while (current.projects.some(item => sameProjectName(item.name, name)));
  return mutateProject(current, () => copyProject(project.name, name));
}

function projectCard(current, project, index, now) {
  const selected = isCurrentProject(project, { checkModifiedAt: false });
  const unreadable = project.readable === false;
  const thumbnail = current.thumbnails.get(project.name);
  const cam = project.camPreview;
  const menuItems = unreadable ? [] : [
    { id: `projects-rename-${index}`, label: label("projects.rename"), action: (_event, trigger) => {
      editor = { mode: "rename", project, name: project.name, trigger }; dispatch({});
    } },
    { id: `projects-copy-${index}`, label: label("projects.copy"), action: () => copyProjectCard(current, project) },
  ];
  menuItems.push({ id: `projects-delete-${index}`, label: label("projects.deleteMenu"), danger: true, action: (_event, trigger) => {
    editor = { mode: "delete", project, trigger }; dispatch({});
  } });
  return html`<article class="project-card ${selected ? "project-card-current" : ""}" data-project-name=${project.name} data-thumbnail=${project.thumbnail ?? "file"}>
    <button type="button" class="project-card-open" data-project-open=${project.name}
      aria-label=${label("projects.open", { name: project.name })} ?disabled=${unreadable || current.busy}
      @click=${() => openProject(current, project)}>
      <span class="project-thumbnail">
        ${unreadable ? html`<span class="project-unreadable">${glyph("file", 32)}${label("projects.unreadable")}<small>${project.error?.code ?? project.code ?? ""}</small></span>`
          : thumbnail ? html`<img src=${thumbnail} alt="" />`
          : project.thumbnail === "cam" && cam?.length ? html`<span class="project-cam" aria-hidden="true" style=${`grid-template-columns:repeat(${cam[0].length},minmax(0,1fr))`}>
            ${cam.flat().map(operation => html`<span style=${`background:${{ K: "#FFFFFF", T: "#FF9500", M: "#C7C7CC" }[operation]}`} data-operation=${operation}></span>`)}
          </span>` : glyph("file", 36)}
        ${!unreadable && project.thumbnail === "preview" ? html`<span class="project-badge project-badge-preview">${label("projects.preview")}</span>` : nothing}
        <span class="project-badges">${selected ? html`<span class="project-badge project-badge-current">${label("projects.current")}</span>` : nothing}
          ${project.bakeStale === true ? html`<span class="project-badge project-badge-stale">${label("projects.stale")}</span>` : nothing}</span>
      </span>
      <span class="project-card-text"><strong title=${project.name}>${project.name}</strong>
        <small>${formatProjectModifiedAt(project.modifiedAt, GLOBAL_STATE.language, now)} · ${formatProjectSize(project.size)}${project.hasBake === false ? ` · ${label("projects.noBake")}` : ""}</small></span>
    </button>
    <div class="project-card-menu">${iosMenu({ id: `projects-menu-${index}`, label: label("projects.more", { name: project.name }), items: menuItems, disabled: current.busy })}</div>
  </article>`;
}

function projectEditDialog(current) {
  const active = editor;
  const renaming = active?.mode === "rename";
  const validation = validateProjectName(active?.name || "");
  return iosDialog({ id: "project-edit-dialog", open: Boolean(active),
    title: renaming ? label("projects.rename") : label("projects.deleteTitle", { name: active?.project.name ?? "" }),
    trigger: active?.trigger, preventClose: current?.busy,
    closeLabel: label("newProject.cancel"), onClose: () => { if (editor === active && editor) { editor = null; dispatch({}); } },
    onOpen: element => { const input = element.querySelector("input"); input?.focus(); input?.select(); },
    content: !active ? nothing : renaming ? html`<label class="project-rename-field" for="project-rename-name">${label("project.name")}
      <input id="project-rename-name" .value=${active.name} ?disabled=${current.busy} aria-invalid=${!validation.ok}
        @input=${event => { active.name = event.target.value; dispatch({}); }} /></label>
      ${!validation.ok ? html`<p class="project-error" role="status">${label(validation.reason)}</p>` : nothing}`
      : html`<p class="ios-confirmation">${label("projects.deleteBody")}</p>`,
    footer: !active ? nothing : html`<button type="button" id=${renaming ? "project-rename-submit" : "project-delete-submit"}
      class=${renaming ? "ios-btn-capsule view" : "ios-btn-capsule stop"} ?disabled=${current.busy || (renaming && !validation.ok)}
      @click=${() => mutateProject(current, async () => {
        const wasCurrent = isCurrentProject(active.project, { checkModifiedAt: false });
        if (renaming) {
          const result = await renameProject(active.project.name, active.name);
          if (wasCurrent && isCurrentProject(active.project, { checkModifiedAt: false })) renameProjectSession(result);
        } else {
          await deleteProject(active.project.name);
          if (wasCurrent && isCurrentProject(active.project, { checkModifiedAt: false })) invalidateProjectSession();
        }
      })}>${label(renaming ? "projects.rename" : "projects.delete")}</button>` });
}

export function projectsDialog({ now = new Date() } = {}) {
  const current = dialog;
  return html`${iosDialog({ id: "projects-dialog", title: label("taskbar.projects"), open: Boolean(current),
    trigger: current?.trigger, closeLabel: label("projects.done"), className: "ios-projects-sheet", preventClose: current?.busy,
    onClose: () => { if (dialog === current) closeProjects(); },
    content: current ? html`
      <div class="projects-toolbar">
        <button type="button" id="projects-new" class="ios-btn-capsule view" ?disabled=${current.busy} @click=${event => {
          const trigger = event.currentTarget; closeProjects(); current.onNew?.(trigger);
        }}>${glyph("plus")}${label("projects.new")}</button>
        <button type="button" id="projects-open-file" class="project-link" ?disabled=${current.busy} @click=${() => openOtherFile(current)}>${label("projects.openFile")}</button>
        <button type="button" id="projects-save-as" class="project-link" ?disabled=${current.busy || GLOBAL_STATE.projectExporting} @click=${event => {
          const trigger = event.currentTarget; closeProjects(); openSaveProjectDialog({ trigger });
        }}>${label("projects.saveAs")}</button>
        ${current.available ? html`<span class="projects-summary">${label("projects.summary", { count: current.projects.length })}</span>` : nothing}
      </div>
      ${current.openFileAgain ? html`<p id="projects-open-file-again" class="project-help" role="status">${label("projects.openFileAgain")}</p>` : nothing}
      ${current.error ? html`<p id="projects-error" class="project-error" role="alert">${current.error}</p>` : nothing}
      <div id="projects-list" data-loading=${current.loading} aria-busy=${current.loading || current.busy}>
        ${current.loading ? html`<div class="project-loading" role="status">${glyph("spinner")}${label("projects.loading")}</div>`
          : !current.available ? html`<p class="projects-empty">${label("projects.noService")}</p>`
          : current.projects.length === 0 ? html`<p class="projects-empty">${label("projects.empty")}</p>`
          : html`<div class="projects-grid">${current.projects.map((project, index) => projectCard(current, project, index, now))}</div>`}
      </div>
      <p class="project-help projects-footnote">${label("projects.help")}</p>` : nothing })}
      ${projectEditDialog(current)}`;
}
