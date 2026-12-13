import { createProjectPackage, prepareProjectForSave } from "./projectPackage.js";
import { t } from "../i18n/index.js";
import { GLOBAL_STATE, dispatch } from "../state";
import { download } from "../utils";
import { DEFAULT_YARN_COLOR, DEFAULT_YARN_PLIES, DEFAULT_STITCH_SYMBOL_INDEX } from "../constants";

export function getProjectData() {
  const width = GLOBAL_STATE.previewNeedleCount;
  const height = GLOBAL_STATE.previewCourseCount;
  return prepareProjectForSave({
    width, height,
    // Wire-only compatibility shell for version 2/3 readers. No design state is retained.
    repeats: [{ bitmap: { width: 1, height: 1, pixels: [DEFAULT_STITCH_SYMBOL_INDEX] },
      pos: [0, 0], area: [width, height] }],
    yarnPalette: [DEFAULT_YARN_COLOR],
    yarnSequence: { width: 1, height, pixels: Array(height).fill(0) },
    yarnPlies: structuredClone(DEFAULT_YARN_PLIES),
    yarnLibrary: GLOBAL_STATE.yarnLibrary,
    singleJerseyCamProgram: GLOBAL_STATE.singleJerseyCamProgram,
    patternChart: GLOBAL_STATE.patternChart,
    needleArrangement: GLOBAL_STATE.needleArrangement,
    needleArrangementInputs: GLOBAL_STATE.needleArrangementInputs,
    machineGauge: GLOBAL_STATE.machineGauge,
    knittabilitySettings: GLOBAL_STATE.knittabilitySettings,
    fabricTextureBake: GLOBAL_STATE.fabricTextureBake,
  });
}

export async function downloadProject() {
  if (GLOBAL_STATE.projectExporting) return false;
  dispatch({ projectExporting: true });
  let url;
  try {
    const blob = await createProjectPackage(getProjectData());
    url = URL.createObjectURL(blob);
    download(url, "pattern.knitscape");
    return true;
  } catch (error) {
    window.alert(t("alerts.projectExportFailed", GLOBAL_STATE.language) + "\n" + error.message);
    return false;
  } finally {
    if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
    dispatch({ projectExporting: false });
  }
}
