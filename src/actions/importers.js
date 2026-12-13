import { GLOBAL_STATE, dispatch } from "../state";
import { DEFAULT_MACHINE_GAUGE } from "../constants";
import { normalizeYarnLibrary } from "../domain/yarnLibrary.js";
import { normalizeSingleJerseyCamProgram } from "./singleJerseyCamProgram.js";
import { resolveSingleJerseyOperations } from "../domain/singleJerseyMachine.js";
import { validateMachineGauge } from "../domain/machineGauge.js";
import { normalizeKnittabilitySettings } from "../domain/knittabilitySettings.js";
import { normalizePatternChart } from "../domain/patternChart.js";
import { YarnAssetRegistry, yarnAssetRegistry, getYarnPbrAssetRefs } from "../yarnTexture/yarnAssetRegistry.js";
import { assertProjectCompatibility, migrateYarnLibraryAssets, readProjectPackage } from "./projectPackage.js";
import { cancelYarnPbrImports } from "./yarnLibrary.js";
import { t } from "../i18n/index.js";
import { completeProjectSession, resetProjectSession } from "./projectSession.js";

// Runtime-only generation shared by project loads and New; never persisted or undone.
let projectLoadRequest = 0;

function hasProjectAssets(project) {
  return Object.hasOwn(project, "yarnLibrary") || Object.hasOwn(project, "singleJerseyCamProgram");
}

function yarnProjectFields(project) {
  // Omitted Gauge retains the current value; explicit Gauge is independent of Cam.
  const gaugeFields = Object.hasOwn(project, "machineGauge")
    ? { machineGauge: validateMachineGauge(project.machineGauge) } : {};
  // Partial machine/library projects retain omitted fields.
  const hasCam = Object.hasOwn(project, "singleJerseyCamProgram");
  const hasLibrary = Object.hasOwn(project, "yarnLibrary");
  if (!hasCam && !hasLibrary) return gaugeFields;
  const cam = hasCam ? normalizeSingleJerseyCamProgram(project.singleJerseyCamProgram)
    : GLOBAL_STATE.singleJerseyCamProgram;
  const fields = { ...gaugeFields, yarnLibrary: normalizeYarnLibrary(
    hasLibrary ? project.yarnLibrary : GLOBAL_STATE.yarnLibrary, cam?.feeds),
    pendingYarnId: null, yarnLibraryError: null };
  if (hasCam) {
    fields.singleJerseyCamProgram = cam;
    for (const key of ["needleArrangement", "needleArrangementInputs"]) {
      if (Object.hasOwn(project, key)) fields[key] = structuredClone(project[key]);
    }
    const arrangement = fields.needleArrangement ?? GLOBAL_STATE.needleArrangement;
    if (!Array.isArray(arrangement) || arrangement.some(type => !Number.isInteger(type) || type <= 0)) {
      throw new TypeError("Invalid needle arrangement.");
    }
    if (fields.needleArrangementInputs !== undefined &&
      (!Array.isArray(fields.needleArrangementInputs) || fields.needleArrangementInputs.length !== 4 ||
        fields.needleArrangementInputs.some(value => typeof value !== "string"))) {
      throw new TypeError("Invalid needle arrangement inputs.");
    }
    if (cam && arrangement.length) resolveSingleJerseyOperations(cam, arrangement, 1, 1);
  }
  return fields;
}

function validatePreviewDimensions(project) {
  for (const size of [project.width, project.height]) {
    if (!Number.isSafeInteger(size) || size <= 0) throw new TypeError("Invalid preview dimensions.");
  }
}

export function loadJSON(patternJSON, assetRegistry = null, { allowBake = false } = {}) {
  if (!patternJSON || typeof patternJSON !== "object") throw new TypeError("Invalid project JSON.");
  const replaceAssets = Object.hasOwn(patternJSON, "yarnLibrary");
  const staged = replaceAssets ? assetRegistry ?? yarnAssetRegistry.fork() : null;
  let action;
  try {
    assertProjectCompatibility(patternJSON, { allowBake });
    if (!hasProjectAssets(patternJSON)) {
      assetRegistry?.clear();
      window.alert(t("alerts.patternOnlyProject", GLOBAL_STATE.language));
      return false;
    }
    const project = replaceAssets ? { ...patternJSON,
      yarnLibrary: migrateYarnLibraryAssets(patternJSON.yarnLibrary, staged) } : patternJSON;
    validatePreviewDimensions(project);
    action = {
      ...yarnProjectFields(project),
      patternChart: normalizePatternChart(project.patternChart),
      knittabilitySettings: normalizeKnittabilitySettings(project.knittabilitySettings),
      workspaceMode: "machine",
      previewNeedleCount: project.width,
      previewCourseCount: project.height,
      fabricTextureBake: project.fabricTextureBake ?? null,
    };
    if (staged) staged.retain([
      ...action.yarnLibrary.flatMap(asset => getYarnPbrAssetRefs(asset.pbr)),
      ...Object.values(action.fabricTextureBake?.assets ?? {}).map(asset => asset.assetRef),
    ]);
  } catch (error) {
    staged?.clear();
    throw error;
  }
  // Only validated state and binary sources cross the project boundary.
  projectLoadRequest++;
  if (hasProjectAssets(patternJSON)) cancelYarnPbrImports();
  if (staged) yarnAssetRegistry.replaceWith(staged);
  else yarnAssetRegistry.retain((action.yarnLibrary ?? GLOBAL_STATE.yarnLibrary)
    .flatMap(asset => getYarnPbrAssetRefs(asset.pbr)));
  dispatch(action, { replaceFeedYarnStructure: Object.hasOwn(action, "singleJerseyCamProgram"), replaceProject: true });
  resetProjectSession();
  return true;
}

export async function loadProjectFile(file, { session } = {}) {
  const request = ++projectLoadRequest;
  let staged = null;
  let project;
  const isPackage = /\.knitscape$/i.test(file.name) || file.type === "application/zip";
  try {
    if (isPackage) {
      const opened = await readProjectPackage(file);
      project = opened.project; staged = opened.registry;
    } else {
      project = JSON.parse(await file.text());
      if (Object.hasOwn(project, "yarnLibrary")) staged = new YarnAssetRegistry();
    }
  } catch (error) {
    staged?.clear();
    if (request !== projectLoadRequest) return false;
    throw error;
  }
  if (request !== projectLoadRequest) { staged?.clear(); return false; }
  // loadJSON owns staging and commit errors; its generation increment is not stale source work.
  const loaded = loadJSON(project, staged, { allowBake: isPackage });
  if (loaded) completeProjectSession(session ?? {
    name: file.name.replace(/\.(knitscape|json)$/i, ""), location: "external", modifiedAt: null,
  });
  return loaded;
}

export function newPattern() {
  projectLoadRequest++;
  yarnAssetRegistry.retain(GLOBAL_STATE.yarnLibrary.flatMap(asset => getYarnPbrAssetRefs(asset.pbr)));
  dispatch({
    singleJerseyCamProgram: null,
    patternChart: null,
    needleArrangement: [],
    needleArrangementInputs: ["", "", "", ""],
    machineGauge: DEFAULT_MACHINE_GAUGE,
    knittabilitySettings: normalizeKnittabilitySettings(),
    previewNeedleCount: 40,
    previewCourseCount: 40,
    fabricTextureBake: null,
    workspaceMode: "machine",
    projectName: null,
    projectLocation: null,
    projectFileModifiedAt: null,
  }, { replaceProject: true });
  resetProjectSession();
}

export function uploadFile({ onSuccess, onFileSelected } = {}) {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".knitscape,.json,application/zip,application/json";
    input.style.display = "none";
    input.onchange = async event => {
      const file = event.target.files?.[0];
      try {
        if (file) onFileSelected?.(file);
        if (file && await loadProjectFile(file)) {
          await onSuccess?.(file);
          resolve(file);
        } else resolve(false);
      } catch (error) {
        window.alert(error.code === "PROJECT_NEEDS_NEWER_VERSION"
          ? t("alerts.projectNeedsNewerVersion", GLOBAL_STATE.language)
          : t("alerts.projectImportFailed", GLOBAL_STATE.language) + "\n" + error.message);
        resolve(false);
      } finally { input.remove(); }
    };
    input.oncancel = () => { input.remove(); resolve(false); };
    document.body.appendChild(input);
    input.click();
  });
}
