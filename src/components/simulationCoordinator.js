import { computeYarnSimulation } from "../simulation/computeYarnSimulation.js";
import { createSimulationSnapshot } from "../simulation/simulationSnapshot.js";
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

function createBrowserWorker() {
  return new Worker(new URL("../simulation/yarnSimulationWorker.js", import.meta.url), { type: "module" });
}

// The sole app computation owner. Renderers consume these exact immutable
// objects; viewport, workspace and appearance never participate in these keys.
export function createSimulationCoordinator({ createWorker = typeof Worker === "undefined" ? null : createBrowserWorker } = {}) {
  let keys = null, executionKey = null, machineInput = null;
  let machine = null, machineExecutionError = null, pending = false, pendingMachine = false;
  let worker = null, activeJob = null, sequence = 0, requestedKey = null;
  const read = () => Object.freeze({ machine, machineExecutionError, pending, pendingMachine });
  function terminateWorker() {
    worker?.terminate();
    worker = null;
  }
  function cancelJob() {
    sequence++;
    if (activeJob) {
      terminateWorker();
      activeJob.resolve(null);
      activeJob = null;
    }
  }
  function computeInWorker(args, fallback, publish) {
    cancelJob();
    const id = sequence;
    pending = pendingMachine = true;
    return new Promise((resolve, reject) => {
      activeJob = { id, resolve };
      const current = () => activeJob?.id === id && sequence === id;
      const fail = error => {
        if (!current()) return;
        activeJob = null;
        terminateWorker();
        reject(error);
      };
      const complete = calculation => {
        if (!current()) return;
        try {
          const snapshot = calculation();
          const result = publish(snapshot);
          activeJob = null;
          resolve(result);
        } catch (error) { fail(error); }
      };
      const useFallback = error => {
        if (!current()) return;
        terminateWorker();
        console.warn("Machine preview Worker unavailable; computing this job synchronously.", error);
        complete(fallback);
      };
      try {
        worker = createWorker();
      } catch (error) { useFallback(error); return; }
      const ownedWorker = worker;
      worker.onmessage = ({ data }) => {
        if (!current() || worker !== ownedWorker || data.id !== id) return;
        // Release this job's result and solver cache before the main thread
        // copies the received data into its immutable snapshot.
        terminateWorker();
        if (data.error) {
          const error = new Error(data.error.message);
          error.name = data.error.name;
          error.stack = data.error.stack;
          fail(error);
        } else complete(() => createSimulationSnapshot(data.data));
      };
      worker.onerror = event => {
        if (!current() || worker !== ownedWorker) return;
        event.preventDefault?.();
        const error = event.error ?? new Error(event.message || "Machine preview Worker failed to load.");
        useFallback(error);
      };
      try { worker.postMessage({ id, args: { ...args, pattern: args.pattern.toJSON() } }); }
      catch (error) { fail(error); }
    });
  }
  return {
    read,
    dispose() { cancelJob(); terminateWorker(); },
    invalidate(state) {
      const next = inputKeys(state);
      const changed = next.machine !== (requestedKey ?? keys?.machine);
      if (changed) pending = true;
      pendingMachine ||= !keys || next.machine !== keys.machine;
      if (changed) { requestedKey = next.machine; cancelJob(); }
      return changed || (!createWorker && pending);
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
      requestedKey = next.machine;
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
      const calculate = () => machineInput === null ? null : computeYarnSimulation({ ...common,
        pattern: machineInput, feeds: state.singleJerseyCamProgram.feeds, yarnLibrary: state.yarnLibrary,
        scope: "machine", inputSignature: next.machine });
      const publish = snapshot => {
        machine = snapshot;
        keys = next;
        pending = false;
        pendingMachine = false;
        return { ...read(), machineChanged: publishMachine };
      };
      if (createWorker && machineChanged && machineInput !== null) {
        return computeInWorker({ ...common, pattern: machineInput,
          feeds: state.singleJerseyCamProgram.feeds, yarnLibrary: state.yarnLibrary,
          scope: "machine", inputSignature: next.machine }, calculate, publish);
      }
      return publish(machineChanged ? calculate() : machine);
    },
  };
}
