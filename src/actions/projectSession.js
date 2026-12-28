import { canonicalJson } from "../domain/canonicalJson.js";
import { sameProjectName } from "../domain/projectName.js";

// These are exactly the state inputs read by getProjectData(). UI and computed
// simulation outputs do not participate in the saved project comparison.
const PROJECT_FIELDS = ["previewNeedleCount", "previewCourseCount", "yarnLibrary",
  "singleJerseyCamProgram", "needleArrangement", "needleArrangementInputs",
  "machineGauge", "knittabilitySettings", "fabricTextureBake"];

let dependencies = null;
let baseline = null;
let cachedReferences = null;
let cachedSnapshot = null;
let unloadTarget = null;

function currentSnapshot() {
  const state = dependencies.getState();
  const references = PROJECT_FIELDS.map(key => state[key]);
  if (!cachedReferences || references.some((value, index) => !Object.is(value, cachedReferences[index]))) {
    const data = dependencies.getProjectData();
    cachedReferences = references;
    cachedSnapshot = { data, text: canonicalJson(data) };
  }
  return cachedSnapshot;
}

function beforeUnload(event) {
  event.preventDefault();
  event.returnValue = "";
}

export function syncProjectSession() {
  const target = isProjectDirty() && globalThis.window?.addEventListener ? globalThis.window : null;
  if (target === unloadTarget) return;
  unloadTarget?.removeEventListener("beforeunload", beforeUnload);
  unloadTarget = target;
  unloadTarget?.addEventListener("beforeunload", beforeUnload);
}

// The view injects the existing state and exporter. This module never imports
// its callers, so adding a session cannot create an import cycle.
export function initializeProjectSession(config) {
  if (dependencies) return;
  dependencies = config;
  baseline = currentSnapshot().text;
  config.subscribe?.(syncProjectSession);
  syncProjectSession();
}

export const configureProjectSession = initializeProjectSession;

export function isProjectDirty() {
  return dependencies !== null && (baseline === null || currentSnapshot().text !== baseline);
}

export function captureProjectSnapshot() {
  const { data, text } = currentSnapshot();
  return { data: structuredClone(data), text };
}

export function resetProjectSession() {
  if (!dependencies) return;
  baseline = currentSnapshot().text;
  syncProjectSession();
}

export function completeProjectSession({ name, location, modifiedAt = null }, text) {
  if (!dependencies) return;
  // A save passes the text captured before packaging, so edits made while the
  // file is being written remain dirty when that write finishes.
  baseline = text ?? currentSnapshot().text;
  dependencies.dispatch({ projectName: name ?? null, projectLocation: location ?? null,
    projectFileModifiedAt: location === "projects" ? modifiedAt : null });
  syncProjectSession();
}

export function renameProjectSession({ name }) {
  if (!dependencies) return;
  // Renaming reads no content, so keep the version this window last opened or saved.
  dependencies.dispatch({ projectName: name });
}

export function invalidateProjectSession() {
  if (!dependencies) return;
  baseline = null;
  dependencies.dispatch({ projectLocation: null, projectFileModifiedAt: null });
  syncProjectSession();
}

export function isCurrentProject(project, { checkModifiedAt = true } = {}) {
  if (!dependencies || !project) return false;
  const state = dependencies.getState();
  return state.projectLocation === "projects" && sameProjectName(project.name, state.projectName) &&
    (!checkModifiedAt || project.modifiedAt === state.projectFileModifiedAt);
}
