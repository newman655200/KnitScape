import { createSimulationCoordinator } from "./simulationCoordinator.js";
import { createSimulationPreviewHost } from "./simulationPreviewHost.js";
import { copySolverResults } from "../simulation/simulationSnapshot.js";
import { PREVIEW_VALIDITY } from "../simulation/previewValidity.js";
import { GLOBAL_STATE, dispatch } from "../state";
import { html } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { MIN_SIM_SCALE, MAX_SIM_SCALE } from "../constants";
import { centerZoomSimulation } from "../actions/zoomFit";
import { glyph } from "../ui/iosIcons.js";
import { iosMenu, iosSegment } from "../ui/iosControls.js";
import { t } from "../i18n";
let coordinator = null, previewHost = null, calculationTimer = null;
let machineExecutionError = null;
// Ephemeral view choice; never enters project state, undo or Solver inputs.
let machinePreview = null;
let visibleYarnId = null;
let structureLineTrial = false;

function toggleStructureLineTrial() {
  if (!import.meta.env.DEV || !machinePreview) return;
  structureLineTrial = machinePreview.setStructureLineTrial(!structureLineTrial);
  dispatch({});
}

// Only the trial button owns this shortcut; editing controls keep their native keys.
function structureLineTrialKeydown(event) {
  if (!import.meta.env.DEV || event.code !== "KeyL" || !event.altKey || !event.shiftKey ||
    event.ctrlKey || event.metaKey || event.repeat || event.isComposing || !machinePreview) return;
  event.stopPropagation();
  event.preventDefault();
  toggleStructureLineTrial();
}

function setMachineExecutionError(message) {
  machineExecutionError = message;

  const errorElement = document.getElementById("machine-execution-error");
  if (!errorElement) return;

  errorElement.hidden = message === null;
  errorElement.textContent = message ?? "";
}

export function simulationView() {
  const language = GLOBAL_STATE.language;
  const snapshots = getCurrentSimulationSnapshots();
  const machineNotConfigured = !snapshots.machine && !snapshots.pending && !snapshots.machineExecutionError;
  const previewScale = GLOBAL_STATE.simPreviewScale || GLOBAL_STATE.simScale;
  const previewPan = GLOBAL_STATE.simPreviewPan || GLOBAL_STATE.simPan;
  const previewRatio = previewScale / GLOBAL_STATE.simScale;
  const yarnIds = machinePreview?.yarnIds || [];
  const yarnNames = new Map((GLOBAL_STATE.yarnLibrary || []).map(yarn => [String(yarn.id), yarn.name]));
  const stop = event => event.stopPropagation();
  const menuItems = [];
  if (import.meta.env.DEV) menuItems.push({ id: "structure-line-trial-toggle",
    label: t("classic.structureTrial", language), checked: structureLineTrial, disabled: !machinePreview,
    description: t("classic.structureTrialHint", language), action: toggleStructureLineTrial,
    onKeydown: structureLineTrialKeydown });

  return html`<div id="sim-pane" data-ui="ios">
    <div id="sim-container">
      <div class="simulation-preview-grid">
        <section class="simulation-preview-panel">
          <header class="ios-final-header" @pointerdown=${stop} @touchstart=${stop}
            @wheel=${stop} @keyup=${stop} @keydown=${stop}>
            <h2>${t("classic.finalTitle", language)}</h2>
            <div class="simulation-yarn-view">
              <select id="simulation-yarn-select" ?disabled=${!yarnIds.length}
                aria-label=${t("simulation.yarnView", language)} .value=${live(visibleYarnId ?? "")}
                @change=${e => {
                  visibleYarnId = machinePreview?.setVisibleYarnId(e.target.value || null) ?? null;
                  e.target.value = visibleYarnId ?? "";
                }}>
                <option value="" .selected=${visibleYarnId === null}>${t("simulation.allYarns", language)}</option>
                ${yarnIds.map(id => html`<option value=${id} .selected=${visibleYarnId === id}>${yarnNames.get(id) || id}</option>`)}
              </select>
            </div>
            <div>
              ${iosSegment({ label: t("simulation.flip", language), value: GLOBAL_STATE.flipped ? "back" : "front",
                options: [{ value: "front", label: t("classic.front", language), icon: glyph("face", 15) },
                  { value: "back", label: t("classic.back", language), icon: glyph("back", 15) }],
                onChange: value => dispatch({ flipped: value === "back" }) })}
            </div>
            ${menuItems.length ? iosMenu({ id: "final-fabric-menu", label: t("classic.more", language),
              triggerContent: glyph("more", 18), items: menuItems }) : null}
          </header>
          <div class="ios-final-well">
            ${snapshots.pending ? html`<p class="ios-final-updating" role="status">${t("classic.updating", language)}</p>` : null}
            <div id="sim-after-container" class="simulation-preview-canvas">
              ${machineNotConfigured ? html`<div class="ios-final-empty">
                ${glyph("fabric", 52)}<h3>${t("classic.emptyTitle", language)}</h3>
                <p class="simulation-empty-state">${t("simulation.machineNotConfigured", language)}</p>
              </div>` : null}
              ${import.meta.env.DEV && structureLineTrial ? html`
                <span role="status" style="position:absolute;top:4px;right:4px;z-index:4;pointer-events:none;background:#202020;color:#fff;padding:2px 6px;font-size:11px">
                  ${t("classic.structureTrialActive", language)}
                </span>` : ""}
              <div
                id="sim-after-transform-group"
                class="sim-transform-group ${GLOBAL_STATE.flipped ? "mirrored" : ""}"
                style="opacity:${snapshots.pending ? 0.35 : 1};transform: translate(${previewPan.x}px, ${previewPan
                  .y}px) scale(${previewRatio})">
                <canvas
                  id="back-arranged"
                  class=${GLOBAL_STATE.flipped ? "top" : "bottom"}></canvas>
                <canvas id="mid-arranged" class="mid"></canvas>
                <canvas
                  id="front-arranged"
                  class=${GLOBAL_STATE.flipped ? "bottom" : "top"}></canvas>
              </div>
            </div>
            <div id="sim-controls" class="panzoom-controls" @pointerdown=${stop} @touchstart=${stop}
              @wheel=${stop} @keydown=${stop} @keyup=${stop}>
              <button type="button"
                aria-label=${t("simulation.zoomOut", language)} title=${t("simulation.zoomOut", language)}
                @click=${() => centerZoomSimulation(GLOBAL_STATE.simScale * 0.9)}>−</button>
              <input type="range"
                aria-label=${t("simulation.zoom", language)} min=${MIN_SIM_SCALE} max=${MAX_SIM_SCALE} step="0.1"
                .value=${String(GLOBAL_STATE.simScale)}
                @input=${e => centerZoomSimulation(Number(e.target.value))} />
              <button type="button"
                aria-label=${t("simulation.zoomIn", language)} title=${t("simulation.zoomIn", language)}
                @click=${() => centerZoomSimulation(GLOBAL_STATE.simScale * 1.1)}>+</button>
              <button type="button"
                aria-label=${t("simulation.fit", language)} title=${t("simulation.fit", language)}
                @click=${() => dispatch({ simPan: { x: 0, y: 0 }, simScale: 1 })}>
                ${glyph("fit", 18)}</button>
            </div>
          </div>
          <footer class="ios-final-footer" @pointerdown=${stop} @touchstart=${stop}
            @wheel=${stop} @keydown=${stop} @keyup=${stop}>
            <p>${t("classic.pathHint", language)}</p>
            <details ?hidden=${!snapshots.machineExecutionError}>
              <summary>${t("classic.technicalDetails", language)}</summary>
              <div id="machine-execution-error" class="machine-execution-error" role="alert" aria-live="polite" hidden></div>
            </details>
          </footer>
        </section>
      </div>
    </div>
  </div>`;
}
export function getCurrentSimulationSnapshots() {
  return coordinator?.read() ?? Object.freeze({ machine: null, machineExecutionError: null, pending: false });
}
export function getSimulationPreviewStatus() { return previewHost?.status ?? { phase: "unmounted", derivedGeometry: null }; }
export function flushSimulationPreviews() { previewHost?.flush(); }
export function whenSimulationPreviewsReady() { return previewHost?.ready() ?? Promise.resolve(); }

function classicView() {
  const snapshot = coordinator?.read().machine;
  return { scale: GLOBAL_STATE.simScale, pan: GLOBAL_STATE.simPan, visibleYarnId,
    structureLineStyle: import.meta.env.DEV && structureLineTrial && snapshot ? {
      colors: new Map([...snapshot.yarnIds].sort().map((id, index) =>
        [id, ["#36c7ff", "#ff9854", "#bfa0ff", "#a8e063"][index % 4]])),
      lineWidth: globalThis.devicePixelRatio || 1,
    } : null };
}

function snapshotPreview(snapshot) {
  const normalizeId = id => id !== null && id !== undefined && snapshot.yarnIds.includes(String(id)) ? String(id) : null;
  visibleYarnId = normalizeId(visibleYarnId);
  return {
    snapshot, yarnIds: snapshot.yarnIds,
    get visibleYarnId() { return visibleYarnId; },
    setVisibleYarnId(id) { visibleYarnId = normalizeId(id); previewHost?.request(); return visibleYarnId; },
    setStructureLineTrial(enabled) {
      structureLineTrial = Boolean(import.meta.env.DEV && enabled);
      previewHost?.request(); return structureLineTrial;
    },
  };
}

export function stopSimulation() {
  window.clearTimeout(calculationTimer); calculationTimer = null;
  coordinator?.dispose();
  const previousHost = previewHost;
  previewHost = null;
  previousHost?.dispose();
  machinePreview = null;
}

export function runSimulation() {
  return () => {
    stopSimulation();
    coordinator = createSimulationCoordinator();
    const ownedCoordinator = coordinator;
    previewHost = createSimulationPreviewHost({ getState: () => GLOBAL_STATE,
      getSnapshots: () => ownedCoordinator.read(), getClassicView: classicView });
    const ownedHost = previewHost;
    let calculationRevision = 0;
    function run() {
      calculationTimer = null;
      if (coordinator !== ownedCoordinator || previewHost !== ownedHost) return;
      const revision = calculationRevision;
      const bounds = document.getElementById("sim-after-container")?.getBoundingClientRect();
      // Classic DOM stays measurable even when the advanced workbench is open.
      const dpi = globalThis.devicePixelRatio || 1;
      const wasPending = ownedCoordinator.read().pending;
      const result = ownedCoordinator.compute(GLOBAL_STATE, {
        canvasWidth: Math.max(1, (bounds?.width || 1) * dpi * GLOBAL_STATE.simScale),
        canvasHeight: Math.max(1, (bounds?.height || 1) * dpi * GLOBAL_STATE.simScale),
      });
      if (result instanceof Promise) {
        dispatch({});
        result.then(publish).catch(error => {
          if (revision !== calculationRevision || coordinator !== ownedCoordinator || previewHost !== ownedHost) return;
          if (globalThis.reportError) globalThis.reportError(error);
          else window.setTimeout(() => { throw error; }, 0);
        });
      } else publish(result);
      function publish(result) {
        if (!result || revision !== calculationRevision || coordinator !== ownedCoordinator || previewHost !== ownedHost) return;
        setMachineExecutionError(result.machineExecutionError);
        if (result.machineChanged) {
          machinePreview = result.machine ? snapshotPreview(result.machine) : null;
          if (!result.machine) visibleYarnId = null;
        }
        const outputs = {};
        if (result.machineChanged) Object.assign(outputs, {
          yarnLengthSolverResults: result.machine ? copySolverResults(result.machine) : [],
          previewValidity: result.machineExecutionError ? PREVIEW_VALIDITY.INVALID
            : result.machine?.previewValidity ?? PREVIEW_VALIDITY.DESIGN_PREVIEW,
        });
        if (Object.keys(outputs).length || wasPending) dispatch(outputs);
        ownedHost.sync();
      }
    }
    run();
    return {
      syncState(state, changes) {
        if (previewHost !== ownedHost) return;
        const calculationInputChanged = ["previewNeedleCount", "previewCourseCount", "yarnLibrary",
          "machineGauge", "needleArrangement", "singleJerseyCamProgram", "projectGeneration", "feedYarnStructureRevision"]
          .some(key => changes.includes(key));
        if (calculationInputChanged && ownedCoordinator.invalidate(state)) {
          calculationRevision++;
          ownedHost.invalidate();
          if (ownedCoordinator.read().pendingMachine &&
            (GLOBAL_STATE.yarnLengthSolverResults.length || GLOBAL_STATE.previewValidity !== PREVIEW_VALIDITY.DESIGN_PREVIEW))
            dispatch({ yarnLengthSolverResults: [], previewValidity: PREVIEW_VALIDITY.DESIGN_PREVIEW });
          window.clearTimeout(calculationTimer);
          calculationTimer = window.setTimeout(run, 150);
        }
        // Any appearance update supersedes a pending image draw immediately,
        // even when the next DOM render is queued for a later animation frame.
        if (changes.some(key => ["workbenchMode", "projectGeneration", "simScale",
          "workspaceMode", "previewNeedleCount", "previewCourseCount", "yarnLibrary",
          "machineGauge", "needleArrangement", "singleJerseyCamProgram", "feedYarnStructureRevision"].includes(key))) ownedHost.sync();
      },
    };
  };
}
