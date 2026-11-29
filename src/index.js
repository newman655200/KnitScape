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
}

function init() {
  appRenderer.renderInitial();

  simContainer = document.getElementById("sim-container");

  Split(["#chart-pane", "#sim-pane"], {
    sizes: [60, 40],
    minSize: 100,
    gutterSize: 11,
  });

  if (isCodeGuideMode()) {
    document
      .querySelector("#site > .gutter")
      ?.setAttribute("data-code-guide-key", "layout.split"); // data-code-guide-key="layout.split"
  }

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

window.onload = init;
window.onresize = measureWindow;
