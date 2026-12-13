import { dispatch, GLOBAL_STATE } from "../state.js";
import { normalizeSingleJerseyCamProgram } from "./singleJerseyCamProgram.js";
import { normalizeYarnLibrary } from "../domain/yarnLibrary.js";
import { formatNeedleArrangement } from "../simulation/needleArrangementOverlay.js";
import { PREVIEW_VALIDITY } from "../simulation/previewValidity.js";

// One machine change can be undone, independently of chart edit history.
let applied = null;

function machineSettings() {
  const { singleJerseyCamProgram, needleArrangement, needleArrangementInputs } = GLOBAL_STATE;
  return { singleJerseyCamProgram, needleArrangement, needleArrangementInputs };
}

// Cam and yarn records can be reconstructed with a different property order.
function equalSettings(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && equalSettings(a[key], b[key]));
}

export function getAppliedPatternChartPlan() {
  if (applied && (GLOBAL_STATE.projectGeneration !== applied.generation ||
      !equalSettings(machineSettings(), applied.after))) {
    applied = null;
  }
  return applied?.plan ?? null;
}

function commitMachineSettings(settings, record) {
  const yarnLibrary = normalizeYarnLibrary(GLOBAL_STATE.yarnLibrary, settings.singleJerseyCamProgram?.feeds);
  applied = record;
  dispatch({ ...settings, yarnLibrary,
    yarnLengthSolverResults: [], previewValidity: PREVIEW_VALIDITY.DESIGN_PREVIEW },
    { replaceFeedYarnStructure: GLOBAL_STATE.singleJerseyCamProgram === null });
}

export function applyPatternChartPlan(plan, { feedCount, feedSource }) {
  if (!plan.feasible || plan.tracks[0].length !== feedCount) return false;
  const current = GLOBAL_STATE.singleJerseyCamProgram;
  const singleJerseyCamProgram = current ? {
    tracks: structuredClone(plan.tracks),
    feeds: feedSource.map(index => structuredClone(current.feeds[index])),
  } : normalizeSingleJerseyCamProgram({ tracks: plan.tracks });
  const needleArrangement = [...plan.writtenArrangement];
  const next = { singleJerseyCamProgram, needleArrangement,
    needleArrangementInputs: [formatNeedleArrangement(needleArrangement), "", "", ""] };
  commitMachineSettings(next, {
    plan: structuredClone(plan),
    generation: GLOBAL_STATE.projectGeneration,
    before: structuredClone(machineSettings()),
    after: structuredClone(next),
  });
  return true;
}

export function undoPatternChartPlan() {
  if (!getAppliedPatternChartPlan()) return false;
  commitMachineSettings(applied.before, null);
  return true;
}
