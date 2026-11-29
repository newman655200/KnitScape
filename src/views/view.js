import { html } from "lit-html";
import { when } from "lit-html/directives/when.js";
import { GLOBAL_STATE } from "../state";

import { taskbar, newProjectDialog } from "./taskbar";
import { downloadModal } from "./downloadModal";
import { settingsModal } from "./settingsModal";
import { debugPane } from "./debugPane";
import { needleArrangementBar, machinePreviewSettings } from "./needleArrangementBar";
import { singleJerseyCamProgramEditor } from "./singleJerseyCamProgramEditor";
import { yarnLibraryWorkspace } from "./yarnLibrary.js";
import { pbrWorkbench } from "./pbrWorkbench.js";
import { fabricTextureWorkbench } from "./fabricTextureWorkbench.js";
import { simulationView } from "../components/runSimulation";
import { syncDocumentLanguage } from "../i18n";
import { codeGuideOverlay } from "../codeGuide/codeGuideOverlay";

export function view() {
  syncDocumentLanguage(GLOBAL_STATE.language);
  const machineWorkspaceClass =
    GLOBAL_STATE.workspaceMode === "machine" ? "" : "workspace-hidden";

  return html`
    ${when(GLOBAL_STATE.showDownload, downloadModal)}
    ${when(GLOBAL_STATE.showSettings, settingsModal)} ${newProjectDialog()} ${taskbar()}

    <div id="site" class="${GLOBAL_STATE.workspaceMode === "yarns" ? "yarn-library-active" : ""} ${GLOBAL_STATE.workbenchMode === "pbr25d" ? "pbr-workbench-active" : ""} ${GLOBAL_STATE.workbenchMode === "fabricTexture" ? "fabric-texture-active" : ""}">
      <div id="chart-pane">
        <div id="chart-layout">
          <main id="chart-workspace">
            <div
              id="machine-workspace"
              class="workspace-panel ${machineWorkspaceClass}"
              aria-hidden=${GLOBAL_STATE.workspaceMode !== "machine"}>
              ${machinePreviewSettings()} ${needleArrangementBar()} ${singleJerseyCamProgramEditor()}
            </div>
          </main>
        </div>
      </div>
      ${simulationView()}
      <main id="yarn-library-workspace"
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
