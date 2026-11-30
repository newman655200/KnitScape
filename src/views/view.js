import { html, nothing } from "lit-html";
import { when } from "lit-html/directives/when.js";
import { GLOBAL_STATE } from "../state";

import { taskbar, newProjectDialog } from "./taskbar";
import { downloadModal } from "./downloadModal";
import { settingsModal } from "./settingsModal";
import { debugPane } from "./debugPane";
import { needleArrangementBar, machinePreviewSettings } from "./needleArrangementBar";
import { singleJerseyCamProgramEditor } from "./singleJerseyCamProgramEditor";
import { feedYarnTable } from "./feedYarnTable.js";
import { knittabilityPanel } from "./knittabilityPanel.js";
import { knittabilitySettingsSheet } from "./knittabilitySettingsSheet.js";
import { yarnLibraryWorkspace } from "./yarnLibrary.js";
import { pbrWorkbench } from "./pbrWorkbench.js";
import { fabricTextureWorkbench } from "./fabricTextureWorkbench.js";
import { simulationView, getCurrentSimulationSnapshots } from "../components/runSimulation";
import { syncDocumentLanguage, t } from "../i18n";
import { codeGuideOverlay } from "../codeGuide/codeGuideOverlay";

export function view() {
  syncDocumentLanguage(GLOBAL_STATE.language);
  const machineWorkspaceClass =
    GLOBAL_STATE.workspaceMode === "machine" ? "" : "workspace-hidden";
  const classicMachine = GLOBAL_STATE.workbenchMode === "classic2d" && GLOBAL_STATE.workspaceMode === "machine";
  const classicLibrary = GLOBAL_STATE.workbenchMode === "classic2d" && GLOBAL_STATE.workspaceMode === "yarns";
  const snapshots = getCurrentSimulationSnapshots();

  return html`
    ${when(GLOBAL_STATE.showDownload, downloadModal)}
    ${settingsModal()} ${newProjectDialog()} ${knittabilitySettingsSheet()} ${taskbar()}

    <div id="site" data-ui=${classicMachine || classicLibrary ? "ios" : nothing} class="${classicMachine ? "ios-classic-site" : classicLibrary ? "ios-library-site" : ""} ${GLOBAL_STATE.workspaceMode === "yarns" ? "yarn-library-active" : ""} ${GLOBAL_STATE.workbenchMode === "pbr25d" ? "pbr-workbench-active" : ""} ${GLOBAL_STATE.workbenchMode === "fabricTexture" ? "fabric-texture-active" : ""}">
      <div id="chart-pane" data-ui="ios">
        <div id="chart-layout">
          <main id="chart-workspace">
            <div
              id="machine-workspace"
              class="workspace-panel ios-classic-workspace ${machineWorkspaceClass}"
              aria-hidden=${GLOBAL_STATE.workspaceMode !== "machine"}>
              <aside class="ios-classic-sidebar">
                <header><h1 class="ios-title">${t("workspace.machine", GLOBAL_STATE.language)}</h1>
                  <p class="ios-subtitle">${t("workspace.machineDescription", GLOBAL_STATE.language)}</p></header>
                ${machinePreviewSettings()} ${needleArrangementBar()} ${knittabilityPanel()}
              </aside>
              <div class="ios-classic-main">${singleJerseyCamProgramEditor()}
                ${feedYarnTable({ pending: snapshots.pending, machineExecutionError: snapshots.machineExecutionError })}</div>
            </div>
          </main>
        </div>
      </div>
      ${simulationView()}
      <main id="yarn-library-workspace" data-ui="ios"
        class=${GLOBAL_STATE.workspaceMode === "yarns" ? "" : "workspace-hidden"}
        aria-hidden=${GLOBAL_STATE.workspaceMode !== "yarns"}>
        ${yarnLibraryWorkspace()}
      </main>
      ${pbrWorkbench()}
      ${fabricTextureWorkbench()}
    </div>
    ${when(GLOBAL_STATE.debug, debugPane)}
    ${codeGuideOverlay()}
  `;
}
