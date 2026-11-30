import {
  TEXTURE_PERFORMANCE_MODES,
  DEFAULT_MACHINE_GAUGE,
} from "./constants.js";
import { getInitialLanguage } from "./i18n/index.js";
import { createYarnAsset } from "./domain/yarnLibrary.js";
import { PREVIEW_VALIDITY } from "./simulation/previewValidity.js";
import { hasFeedYarnStructureChanged } from "./domain/feedYarnStructure.js";
import { validateMachineGauge } from "./domain/machineGauge.js";
import { normalizeKnittabilitySettings } from "./domain/knittabilitySettings.js";

let GLOBAL_STATE = {
  language: getInitialLanguage(),
  workspaceMode: "machine",
  previewNeedleCount: 48,
  previewCourseCount: 60,
  workbenchMode: "classic2d",
  projectGeneration: 0,
  pbrView: { scale: 1, pan: { x: 0, y: 0 }, flipped: false, visibleYarnId: null },
  fabricTextureView: { face: "technicalFace", tileCount: 8, exportRepeat: [1, 1] },

  simScale: 1,
  simPan: { x: 0, y: 0 },
  simPreviewScale: null,
  simPreviewPan: null,
  texturePerformanceMode: TEXTURE_PERFORMANCE_MODES.AUTO,
  texturePreviewInteractionActive: false,
  machineGauge: DEFAULT_MACHINE_GAUGE,
  knittabilitySettings: normalizeKnittabilitySettings(),
  // Derived from the current machine preview; excluded from project persistence.
  yarnLengthSolverResults: [],
  previewValidity: PREVIEW_VALIDITY.DESIGN_PREVIEW,
  needleArrangementInputs: ["", "", "", ""],
  needleArrangement: [],
  singleJerseyCamProgram: null,
  // Runtime assignment identity generation; never accepted from project data.
  feedYarnStructureRevision: 0,
  yarnLibrary: [createYarnAsset(0, "Yarn 1")],
  yarnLibraryQuery: { search: "", category: "ALL", sort: "name" },
  yarnLibraryError: null,
  pendingYarnId: null,

  reverseScroll: false,
  flipped: false,

  // Various UI pane states
  showSettings: false,
  showDownload: false,
  projectExporting: false,
  debug: false,

  heldKeys: new Set(), // Keys that are currently held down
};

function loadWorkspace(workspace) {
  const prepared = prepareAction(workspace, {
    replaceFeedYarnStructure: Object.hasOwn(workspace, "singleJerseyCamProgram"),
    replaceProject: true,
  });
  GLOBAL_STATE = { ...GLOBAL_STATE, ...prepared };
  GLOBAL_STATE.updateSim = true;
  StateMonitor.syncState(GLOBAL_STATE, Object.keys(prepared));
}

function prepareAction(action, { replaceFeedYarnStructure = false, replaceProject = false } = {}) {
  // Only this layer writes the revision, atomically with the validated mutation.
  const { feedYarnStructureRevision: _incomingRevision, projectGeneration: _incomingGeneration, ...prepared } = action;
  if (Object.hasOwn(prepared, "machineGauge")) {
    validateMachineGauge(prepared.machineGauge);
  }
  if (Object.hasOwn(prepared, "singleJerseyCamProgram") &&
    (replaceFeedYarnStructure || hasFeedYarnStructureChanged(GLOBAL_STATE.singleJerseyCamProgram, prepared.singleJerseyCamProgram))) {
    prepared.feedYarnStructureRevision = GLOBAL_STATE.feedYarnStructureRevision + 1;
  }
  if (replaceProject) prepared.projectGeneration = GLOBAL_STATE.projectGeneration + 1;
  return prepared;
}

function dispatch(action, options) {
  const prepared = prepareAction(action, options);
  const changes = Object.keys(prepared);
  GLOBAL_STATE = { ...GLOBAL_STATE, ...prepared };
  StateMonitor.syncState(GLOBAL_STATE, changes);
}

const StateMonitor = (() => {
  const components = [];

  function syncState(state, changes) {
    components.forEach((component) => {
      component.syncState(state, changes);
    });
  }

  function register(componentArr) {
    componentArr.forEach((component) =>
      components.push(component({ state: GLOBAL_STATE, dispatch }))
    );
  }

  return {
    register,
    syncState,
  };
})();

export { GLOBAL_STATE, dispatch, StateMonitor, loadWorkspace };
