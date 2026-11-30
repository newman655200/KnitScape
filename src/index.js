import "@fortawesome/fontawesome-free/css/all.min.css";
import { render } from "lit-html";
import Split from "split.js";

import { StateMonitor } from "./state";

import { view } from "./views/view";

// Pointer/keyboard interaction
import { addKeypressListeners } from "./events/keypressEvents";
import { simulationPointerInteraction } from "./events/simulationPointerInteraction";

// Touch interaction
import { simulationTouchInteraction } from "./events/simulationTouchInteraction";

import { runSimulation, flushSimulationPreviews } from "./components/runSimulation";
import { closeModals } from "./events/closeModals";
import { isMobile } from "./utils";
import { isCodeGuideMode } from "./codeGuide/mode";
import { initCodeGuideEvents } from "./codeGuide/codeGuideEvents";
import { createAppRenderer } from "./components/renderApp";

let simContainer;
let classicSplit = null;
let layoutBand = null;

const appRenderer = createAppRenderer({
  renderView: () => { render(view(), document.body); flushSimulationPreviews(); },
});

function initKeyboard() {
  addKeypressListeners();

  simulationPointerInteraction(simContainer);
  closeModals();
}

function initTouch() {
  document.body.style.setProperty("--font-size", "1.1rem");

  simulationTouchInteraction(simContainer);
  closeModals();
}

function measureWindow() {
  document.documentElement.style.setProperty(
    "--vh",
    `${window.innerHeight * 0.01}px`
  );
  document.documentElement.style.setProperty(
    "--vw",
    `${window.innerWidth * 0.01}px`
  );
  if (syncResponsiveLayout()) appRenderer.syncState();
}

export function getClassicSplitOptions(width) {
  if (width < 1100) return null;
  return { sizes: width >= 1400 ? [64, 36] : [66, 34], minSize: [720, 360], gutterSize: 11 };
}

function syncResponsiveLayout() {
  if (!document.getElementById("chart-pane") || !document.getElementById("sim-pane")) return false;
  const band = window.innerWidth >= 1400 ? "wide" : window.innerWidth >= 1100 ? "laptop" : "stacked";
  if (band === layoutBand) return false;
  classicSplit?.destroy();
  classicSplit = null;
  layoutBand = band;
  const options = getClassicSplitOptions(window.innerWidth);
  if (options) {
    classicSplit = Split(["#chart-pane", "#sim-pane"], options);
    if (isCodeGuideMode()) document.querySelector("#site > .gutter")
      ?.setAttribute("data-code-guide-key", "layout.split"); // data-code-guide-key="layout.split"
  }
  return true;
}

function init() {
  appRenderer.renderInitial();

  simContainer = document.getElementById("sim-container");

  syncResponsiveLayout();

  if (isCodeGuideMode()) {
    initCodeGuideEvents();
  } else {
    isMobile() ? initTouch() : initKeyboard();
  }

  StateMonitor.register([
    () => appRenderer,
    runSimulation(),
  ]);

  measureWindow();
}

if (typeof window !== "undefined") {
  window.onload = init;
  window.onresize = measureWindow;
}
