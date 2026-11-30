import { html } from "lit-html";
import { dispatch, GLOBAL_STATE } from "../state.js";
import { t } from "../i18n/index.js";
import { iosDialog } from "../ui/iosControls.js";
import { getYarnLengthFeedbackRows } from "./yarnLengthSolverFeedback.js";

let selectedSlot = null;
let detailsTrigger = null;
const lengthText = value => Number.isFinite(value) ? value.toFixed(4) : "—";

export function openYarnLengthDetailsSheet(feedIndex, yarnIndex, trigger) {
  selectedSlot = { feedIndex, yarnIndex, structureRevision: GLOBAL_STATE.feedYarnStructureRevision };
  detailsTrigger = trigger;
  dispatch({});
}

export function yarnLengthResultStatus(row, language = GLOBAL_STATE.language) {
  if (row.lengthInput.status === "INCOMPLETE") return t("camProgram.lengthInputIncomplete", language);
  if (row.target === null) return t("yarnSolver.notSet", language);
  if (!row.result) return t("yarnSolver.noCurrentStatus", language);
  if (row.result.status === "CONVERGED") return t("yarnSolver.converged", language);
  if (row.result.status === "ERROR") return t("yarnSolver.failed", language);
  return t(`yarnSolver.reason.${row.result.status}`, language);
}

export function yarnLengthResultReason(row, language = GLOBAL_STATE.language) {
  if (row.lengthInput.status === "INCOMPLETE") return t("camProgram.lengthInputIncomplete", language);
  if (row.target === null) return t("yarnSolver.notSet", language);
  if (!row.result) return t("yarnSolver.noResult", language);
  if (row.result.appliedToSimulation) return "—";
  if (row.result.status === "ERROR") return t("yarnSolver.error", language,
    { message: row.result.errorMessage ?? t("yarnSolver.failed", language) });
  return t(`yarnSolver.reason.${row.result.failureReason ?? row.result.status}`, language);
}

function detailRow(label, value, field) {
  return html`<div class="ios-row ios-detail-row" data-detail-field=${field}>
    <dt>${label}</dt><dd>${value}</dd></div>`;
}

export function yarnLengthDetailsSheet() {
  const language = GLOBAL_STATE.language;
  if (selectedSlot?.structureRevision !== GLOBAL_STATE.feedYarnStructureRevision) selectedSlot = null;
  const row = selectedSlot && getYarnLengthFeedbackRows(GLOBAL_STATE).find(candidate =>
    candidate.feedIndex === selectedSlot.feedIndex && candidate.yarnIndex === selectedSlot.yarnIndex);
  const yarn = row && GLOBAL_STATE.singleJerseyCamProgram.feeds[row.feedIndex].yarns[row.yarnIndex];
  const asset = yarn && GLOBAL_STATE.yarnLibrary.find(item => item.id === yarn.yarnId);
  const unit = t("camProgram.yarnLengthUnit", language);
  const range = row?.result?.reachableRange;
  return iosDialog({ id: "ios-yarn-length-details", title: t("iosFeed.details", language),
    open: !!row, trigger: detailsTrigger, closeLabel: t("common.done", language),
    onClose: () => { selectedSlot = null; dispatch({}); },
    content: row ? html`<p class="ios-section-footer">${t("iosFeed.detailsFor", language,
      { feed: row.feedIndex + 1, yarn: row.yarnIndex + 1, name: asset?.name ?? "—" })}</p>
      <dl class="ios-group ios-detail-list">
        ${detailRow(t("iosFeed.mode", language), t(`camProgram.lengthMode.${row.lengthInput.lengthInputMode}`, language), "mode")}
        ${detailRow(t("camProgram.relaxedLength", language), `${lengthText(row.lengthInput.relaxedLengthCmPer100Needles)} ${unit}`, "relaxed")}
        ${detailRow(t("camProgram.draftRatio", language), lengthText(row.lengthInput.draftRatio), "draft")}
        ${detailRow(t("yarnSolver.target", language), `${lengthText(row.target)} ${unit}`, "target")}
        ${detailRow(t("yarnSolver.solved", language), `${lengthText(row.result?.solvedLengthCmPer100Needles)} ${unit}`, "solved")}
        ${detailRow(t("yarnSolver.status", language), yarnLengthResultStatus(row, language), "status")}
        ${detailRow(t("yarnSolver.applied", language), t(row.result?.appliedToSimulation ? "yarnSolver.yes" : "yarnSolver.no", language), "applied")}
        ${detailRow(t("yarnSolver.reason", language), yarnLengthResultReason(row, language), "reason")}
        ${detailRow(t("yarnSolver.range", language), range
          ? `${lengthText(range.minLengthCmPer100Needles)}–${lengthText(range.maxLengthCmPer100Needles)} ${unit}` : "—", "range")}
      </dl><p class="ios-section-footer">${t("yarnSolver.modelOnly", language)}</p>` : "" });
}
