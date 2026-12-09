import { html, nothing } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state";
import { t } from "../i18n/index.js";
import { iosDialog } from "../ui/iosControls.js";
import { glyph } from "../ui/iosIcons.js";
import { validateProjectName, sameProjectName } from "../domain/projectName.js";
import { probeLocalService, listProjects, saveProject, serviceErrorText } from "../actions/localServiceClient.js";
import { captureProjectSnapshot, completeProjectSession, isCurrentProject } from "../actions/projectSession.js";
import { createProjectPackage } from "../actions/projectPackage.js";
import { download } from "../utils";

let dialog = null;
const label = (key, values) => t(key, GLOBAL_STATE.language, values);

function reportFilesFailed(result) {
  if (result.filesFailed?.length) window.alert(label("saveProject.filesFailed", { files: result.filesFailed.join("、") }));
}

export async function saveCurrentProject({ trigger, onSaved, onCancel } = {}) {
  if (GLOBAL_STATE.projectExporting) return;
  if (GLOBAL_STATE.projectLocation !== "projects" || !GLOBAL_STATE.projectName || !GLOBAL_STATE.localService.available) {
    return openSaveProjectDialog({ trigger, onSaved, onCancel });
  }
  const snapshot = captureProjectSnapshot(), generation = GLOBAL_STATE.projectGeneration;
  const name = GLOBAL_STATE.projectName, expectedModifiedAt = GLOBAL_STATE.projectFileModifiedAt;
  let changed = false;
  dispatch({ projectExporting: true });
  try {
    const blob = await createProjectPackage(snapshot.data);
    if (GLOBAL_STATE.projectGeneration !== generation) return;
    const result = await saveProject(name, blob, { overwrite: true, expectedModifiedAt });
    if (GLOBAL_STATE.projectGeneration !== generation) return;
    completeProjectSession({ name: result.name, location: "projects", modifiedAt: result.modifiedAt }, snapshot.text);
    reportFilesFailed(result);
    onSaved?.();
  } catch (error) {
    if (GLOBAL_STATE.projectGeneration !== generation) return;
    if (error.code === "PROJECT_CHANGED") changed = true;
    else { window.alert(serviceErrorText(error, GLOBAL_STATE.language)); onCancel?.(); }
  } finally {
    dispatch({ projectExporting: false });
  }
  if (changed) return openSaveProjectDialog({ trigger, onSaved, onCancel });
}

export async function openSaveProjectDialog({ trigger, onSaved, onCancel } = {}) {
  if (dialog) return;
  const current = { name: GLOBAL_STATE.projectName || "", trigger, onSaved, onCancel,
    loading: true, available: false, projects: [], error: "", listFailed: false, conflict: null, busy: false };
  dialog = current;
  dispatch({});
  try {
    const service = await probeLocalService();
    if (dialog !== current) return;
    current.available = service.available;
    if (service.available) current.projects = await listProjects();
  } catch (error) {
    if (dialog === current) { current.error = serviceErrorText(error, GLOBAL_STATE.language); current.listFailed = true; }
  } finally {
    if (dialog === current) { current.loading = false; dispatch({}); }
  }
}

function closeSaveDialog(saved = false) {
  if (!dialog) return;
  const current = dialog;
  dialog = null;
  dispatch({});
  if (saved) current.onSaved?.();
  else current.onCancel?.();
}

function collision(current) {
  const project = current.projects.find(item => sameProjectName(item.name, current.name));
  const forced = current.conflict && sameProjectName(current.conflict.name, current.name);
  return { project, warning: forced ? current.conflict : project && !isCurrentProject(project) ? project : null };
}

async function saveToProjects() {
  const current = dialog;
  if (!current || current.busy || GLOBAL_STATE.projectExporting || current.loading || current.listFailed || !current.available || !validateProjectName(current.name).ok) return;
  const match = collision(current);
  const snapshot = captureProjectSnapshot();
  const generation = GLOBAL_STATE.projectGeneration;
  current.busy = true; current.error = "";
  dispatch({ projectExporting: true });
  try {
    const blob = await createProjectPackage(snapshot.data);
    const result = await saveProject(current.name, blob, { overwrite: Boolean(match.warning || (match.project && isCurrentProject(match.project))) });
    if (dialog !== current || GLOBAL_STATE.projectGeneration !== generation) return;
    completeProjectSession({ name: result.name, location: "projects", modifiedAt: result.modifiedAt }, snapshot.text);
    reportFilesFailed(result);
    closeSaveDialog(true);
  } catch (error) {
    if (dialog !== current) return;
    current.onSaved = null;
    current.onCancel?.(); current.onCancel = null;
    if (error.code === "PROJECT_EXISTS") {
      try { current.projects = await listProjects(); } catch { /* Keep the conflict visible even if refresh fails. */ }
      if (dialog !== current) return;
      current.conflict = current.projects.find(item => sameProjectName(item.name, current.name)) ||
        { name: current.name, modifiedAt: error.details?.modifiedAt ?? null };
    } else current.error = serviceErrorText(error, GLOBAL_STATE.language);
  } finally {
    current.busy = false;
    dispatch({ projectExporting: false });
  }
}

async function saveElsewhere() {
  const current = dialog;
  if (!current || current.busy || GLOBAL_STATE.projectExporting || (current.name && !validateProjectName(current.name).ok)) return;
  const snapshot = captureProjectSnapshot();
  const generation = GLOBAL_STATE.projectGeneration;
  const suggestedName = current.name || label("project.untitled");
  current.busy = true; current.error = "";
  dispatch({ projectExporting: true });
  try {
    // Invoke the picker before asynchronous packaging to retain the user gesture.
    const handle = typeof window.showSaveFilePicker === "function" ? await window.showSaveFilePicker({
      suggestedName: `${suggestedName}.knitscape`,
      types: [{ description: label("saveProject.fileType"), accept: { "application/zip": [".knitscape"] } }],
    }) : null;
    const blob = await createProjectPackage(snapshot.data);
    if (handle) {
      const writable = await handle.createWritable();
      try { await writable.write(blob); await writable.close(); }
      catch (error) { await writable.abort?.().catch(() => {}); throw error; }
    } else {
      const url = URL.createObjectURL(blob);
      try { download(url, `${suggestedName}.knitscape`); }
      finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    }
    if (dialog !== current || GLOBAL_STATE.projectGeneration !== generation) return;
    completeProjectSession({ name: handle ? handle.name.replace(/\.(knitscape|json)$/i, "") : suggestedName, location: "external", modifiedAt: null }, snapshot.text);
    closeSaveDialog(true);
  } catch (error) {
    if (dialog !== current) return;
    if (error.name === "AbortError") return;
    current.onSaved = null;
    current.onCancel?.(); current.onCancel = null;
    current.error = label("alerts.projectExportFailed") + "\n" + error.message;
  } finally {
    current.busy = false;
    dispatch({ projectExporting: false });
  }
}

export function saveProjectDialog() {
  const current = dialog;
  const validation = validateProjectName(current?.name || "");
  const showNameError = !validation.ok && Boolean(current?.available || current?.name);
  const warning = current ? collision(current).warning : null;
  const time = warning?.modifiedAt ? new Date(warning.modifiedAt).toLocaleString(GLOBAL_STATE.language) : label("project.unknownTime");
  return iosDialog({ id: "save-project-dialog", title: label("saveProject.title"), open: Boolean(current),
    trigger: current?.trigger, closeLabel: label("newProject.cancel"), closePosition: "left",
    className: "ios-save-project-sheet", preventClose: current?.busy,
    onOpen: element => { const input = element.querySelector("input"); input?.focus(); input?.select(); },
    onClose: () => { if (dialog === current) closeSaveDialog(); },
    content: current ? html`
      <div id="save-project-content" data-loading=${current.loading} aria-busy=${current.loading || current.busy}>
      <span class="project-file-tag">${label("saveProject.generatesFile")}</span>
      <div class="project-form">
        <label class="project-form-row" for="save-project-name"><span>${label("project.name")}</span>
          <span class="project-name-input"><input id="save-project-name" .value=${current.name}
            placeholder=${label("saveProject.namePlaceholder")} aria-invalid=${showNameError}
            aria-describedby=${showNameError ? "save-project-name-error" : nothing} ?disabled=${current.busy}
            @input=${event => { current.name = event.target.value; current.conflict = null; if (!current.listFailed) current.error = ""; dispatch({}); }} />
            <span>.knitscape</span></span></label>
        <div class="project-form-row">
          ${current.available ? html`<span>${label("saveProject.location")}</span><span class="project-location">${glyph("folder")}KnitScape › Projects</span>` : nothing}
          <button id="save-project-other-location" type="button" class="project-link" ?disabled=${current.busy || Boolean(current.name && !validation.ok)}
            @click=${saveElsewhere}>${label("saveProject.otherLocation")}</button></div>
      </div>
      ${showNameError ? html`<p id="save-project-name-error" class="project-error" role="status">${label(validation.reason)}</p>` : nothing}
      <p class="project-help">${label(current.available ? "saveProject.locationHelp" : "saveProject.noService")}</p>
      ${warning ? html`<div id="save-project-overwrite-warning" class="project-warning" role="status">${glyph("warn")}<span>${label("saveProject.overwriteWarning", { time })}</span></div>` : nothing}
      ${current.error ? html`<p class="project-error" role="alert">${current.error}</p>` : nothing}
      ${current.loading ? html`<div class="project-loading" role="status">${glyph("spinner")}${label("projects.loading")}</div>` : nothing}
      ${current.available ? html`<button id="save-project-submit" type="button" class="project-save-primary"
        ?disabled=${current.busy || current.loading || !validation.ok || current.listFailed} @click=${saveToProjects}>
        ${label(current.busy ? "saveProject.saving" : warning ? "saveProject.overwrite" : "taskbar.save")}</button>` : nothing}
      </div>` : nothing });
}
