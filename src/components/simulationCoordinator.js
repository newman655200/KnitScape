import { computeYarnSimulation } from "../simulation/computeYarnSimulation.js";
import { createSingleJerseyExecutionInput } from "./singleJerseyExecutionInput.js";
import { yarnMaterialGeometryKey, FIXED_PREVIEW_YARN_PLIES,
  FIXED_PREVIEW_YARN_PALETTE } from "../domain/yarnMaterial.js";
import { resolveYarnLengthInput } from "../domain/yarnLengthInput.js";

function inputKeys(state) {
  const generation = state.projectGeneration ?? 0;
  const { singleJerseyCamProgram: cam } = state;
  const execution = JSON.stringify({ generation, width: state.previewNeedleCount, height: state.previewCourseCount,
    tracks: cam?.tracks ?? null, arrangement: state.needleArrangement });
  return {
    execution,
    machine: JSON.stringify({ generation, gauge: state.machineGauge, scope: "machine", execution,
      revision: state.feedYarnStructureRevision ?? 0, material: yarnMaterialGeometryKey({
        yarnPlies: FIXED_PREVIEW_YARN_PLIES, yarnPalette: FIXED_PREVIEW_YARN_PALETTE,
        yarnLibrary: state.yarnLibrary, singleJerseyCamProgram: cam }),
      assignments: cam?.feeds?.map(feed => feed.yarns?.map(yarn => ({
        yarnId: yarn.yarnId, lengthInput: resolveYarnLengthInput(yarn),
      }))) ?? null }),
  };
}

function isMachineConfigurationError(error) {
  return (error instanceof TypeError || error instanceof RangeError) &&
    /^(?:camProgram\.tracks|needleArrangement|Needle Type )/.test(error.message);
}

// The sole app computation owner. Renderers consume these exact immutable
// objects; viewport, workspace and appearance never participate in these keys.
export function createSimulationCoordinator() {
  let keys = null, executionKey = null, machineInput = null;
  let machine = null, machineExecutionError = null, pending = false, pendingMachine = false;
  const read = () => Object.freeze({ machine, machineExecutionError, pending, pendingMachine });
  return {
    read,
    invalidate(state) {
      const next = inputKeys(state);
      const changed = !keys || next.machine !== keys.machine;
      if (changed) pending = true;
      pendingMachine ||= !keys || next.machine !== keys.machine;
      return changed || pending;
    },
    compute(state, referenceViewport) {
      const next = inputKeys(state);
      const common = { yarnSequence: { width: 1, height: state.previewCourseCount,
          pixels: Array(state.previewCourseCount).fill(0) }, palette: FIXED_PREVIEW_YARN_PALETTE,
        yarnPlies: FIXED_PREVIEW_YARN_PLIES, machineGauge: state.machineGauge,
        projectGeneration: state.projectGeneration ?? 0,
        feedYarnStructureRevision: state.feedYarnStructureRevision ?? 0, ...referenceViewport };
      const machineChanged = !keys || keys.machine !== next.machine;
      const publishMachine = machineChanged || pendingMachine;
      if (executionKey !== next.execution) {
        machineInput = null;
        machineExecutionError = null;
        try {
          machineInput = createSingleJerseyExecutionInput(state.singleJerseyCamProgram,
            state.needleArrangement, state.previewNeedleCount, state.previewCourseCount);
        } catch (error) {
          if (!isMachineConfigurationError(error)) throw error;
          machineExecutionError = error.message;
        }
        executionKey = next.execution;
      }
      if (machineChanged) machine = machineInput === null ? null : computeYarnSimulation({ ...common,
        pattern: machineInput, feeds: state.singleJerseyCamProgram.feeds, yarnLibrary: state.yarnLibrary,
        scope: "machine", inputSignature: next.machine });
      keys = next;
      pending = false;
      pendingMachine = false;
      return { ...read(), machineChanged: publishMachine };
    },
  };
}
