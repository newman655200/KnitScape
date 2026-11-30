import { html } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { ref } from "lit-html/directives/ref.js";
import { dispatch, GLOBAL_STATE } from "../state.js";
import { t } from "../i18n/index.js";
import { iosMenu } from "../ui/iosControls.js";
import { glyph } from "../ui/iosIcons.js";
import { getSingleJerseyFeedIndices, setSingleJerseyFeedYarnLength,
  clearSingleJerseyFeedYarnLength, setSingleJerseyFeedYarnLengthInputMode,
  setSingleJerseyFeedYarnDraftRatio, clearSingleJerseyFeedYarnDraftRatio } from "../actions/singleJerseyCamProgram.js";
import { assignYarnToFeed, removeFeedYarnSlot } from "../actions/yarnLibrary.js";
import { getYarnLengthFeedbackRows } from "./yarnLengthSolverFeedback.js";
import { openYarnLibraryForAsset } from "./yarnLibrary.js";
import { openYarnLengthBatchSheet, yarnLengthBatchSheet } from "./yarnLengthBatchSheet.js";
import { openYarnLengthDetailsSheet, yarnLengthDetailsSheet, yarnLengthResultStatus, yarnLengthResultReason } from "./yarnLengthDetailsSheet.js";

// Selection and notices are view state, never project fields or solver inputs.
const selectedFeeds = new Set();
const rowNotices = new Map();
let selectionRevision = null;
let updatedCount = null;
let updatedTimer = null;
const slotKey = (feedIndex, yarnIndex) => `${feedIndex}:${yarnIndex}`;
const displayLength = value => Number.isFinite(value) && value > 0 ? String(value) : "";
const resultLength = value => Number.isFinite(value) ? value.toFixed(4) : "—";
const pendingYarn = () => GLOBAL_STATE.pendingYarnId !== null && GLOBAL_STATE.pendingYarnId !== undefined;

function syncSelection() {
  if (selectionRevision !== GLOBAL_STATE.feedYarnStructureRevision || GLOBAL_STATE.singleJerseyCamProgram === null) {
    selectedFeeds.clear(); rowNotices.clear(); updatedCount = null;
    selectionRevision = GLOBAL_STATE.feedYarnStructureRevision;
  }
}

export function getSelectedFeedIndices() {
  syncSelection();
  return [...selectedFeeds].sort((a, b) => a - b);
}

function selectFeed(feedIndex, checked) {
  syncSelection();
  if (checked) selectedFeeds.add(feedIndex);
  else selectedFeeds.delete(feedIndex);
  updatedCount = null;
  dispatch({});
}

function selectScope(scope) {
  syncSelection();
  selectedFeeds.clear();
  if (scope !== "clear") getSingleJerseyFeedIndices(scope,
    GLOBAL_STATE.singleJerseyCamProgram?.tracks[0].length ?? 0).forEach(index => selectedFeeds.add(index));
  updatedCount = null;
  dispatch({});
}

function showUpdated(count) {
  updatedCount = count;
  clearTimeout(updatedTimer);
  updatedTimer = setTimeout(() => { updatedCount = null; dispatch({}); }, 4000);
}

function lengthInput(row, field, value, language) {
  const draft = field === "draftRatio";
  const label = t(draft ? "camProgram.draftRatio" : field === "relaxedWithDraft"
    ? "camProgram.relaxedLength" : "yarnSolver.target", language);
  const invalidKey = field === "directTarget" ? "camProgram.invalidYarnLength" : "camProgram.invalidLengthFact";
  return html`<input class="ios-length-number" type="text" inputmode="decimal"
    aria-label=${`${t("iosBatch.previewSlot", language, { feed: row.feedIndex + 1, yarn: row.yarnIndex + 1 })} · ${label}`}
    data-feed-index=${row.feedIndex} data-yarn-index=${row.yarnIndex} data-length-field=${field}
    .value=${displayLength(value)} @input=${() => {
      rowNotices.delete(slotKey(row.feedIndex, row.yarnIndex));
      dispatch({});
    }} @blur=${event => {
      const input = event.currentTarget;
      if (input.value === displayLength(value)) return;
      const result = (draft ? setSingleJerseyFeedYarnDraftRatio : setSingleJerseyFeedYarnLength)(row.feedIndex, row.yarnIndex, input.value);
      if (!result.ok) input.value = displayLength(result.previousValue);
      input.setCustomValidity("");
      rowNotices.set(slotKey(row.feedIndex, row.yarnIndex), result.ok ? "" : invalidKey);
      dispatch({});
    }} @keydown=${event => {
      event.stopPropagation();
      if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
    }} @keyup=${event => event.stopPropagation()} />`;
}

function clearLength(row, draft = false) {
  (draft ? clearSingleJerseyFeedYarnDraftRatio : clearSingleJerseyFeedYarnLength)(row.feedIndex, row.yarnIndex);
  const messageKey = draft ? "camProgram.draftRatioCleared"
    : row.lengthInput.lengthInputMode === "relaxedWithDraft" ? "camProgram.relaxedLengthCleared" : "camProgram.yarnLengthCleared";
  rowNotices.set(slotKey(row.feedIndex, row.yarnIndex), messageKey);
  dispatch({});
}

function rowColor(row) {
  if (row.target === null || row.lengthInput.status === "INCOMPLETE" || !row.result) return "gray";
  if (row.result.status !== "CONVERGED") return "red";
  return row.result.appliedToSimulation ? "green" : "orange";
}

function solverCapsule(rows, pending, machineExecutionError, language) {
  const requested = rows.filter(row => row.target !== null);
  const applied = requested.filter(row => row.result?.appliedToSimulation).length;
  const [color, key] = pending ? ["blue", "pending"] : machineExecutionError ? ["red", "machineError"]
    : ({ VALIDATED: ["green", "validated"], PARTIAL: ["orange", "partial"], INVALID: ["red", "invalid"] })[GLOBAL_STATE.previewValidity]
      ?? ["gray", "noResult"];
  return html`<span class="ios-solver-capsule" role="status" aria-live="polite"
    data-preview-validity=${GLOBAL_STATE.previewValidity} data-pending=${pending}>
    <span class="ios-status-dot ios-dot-${color}" aria-hidden="true"></span>
    ${t(`iosFeed.${key}`, language, { applied, requested: requested.length })}</span>`;
}

function yarnRow(row, feed, language) {
  const yarn = feed.yarns[row.yarnIndex];
  const asset = GLOBAL_STATE.yarnLibrary.find(item => item.id === yarn.yarnId);
  const input = row.lengthInput;
  const relaxed = input.lengthInputMode === "relaxedWithDraft";
  const first = row.yarnIndex === 0;
  return html`<tr data-feed=${row.feedIndex} data-yarn=${row.yarnIndex} data-yarn-id=${yarn.yarnId} data-selected=${selectedFeeds.has(row.feedIndex)}>
    ${first ? html`<td rowspan=${feed.yarns.length}><input type="checkbox" name="selected-feed" value=${row.feedIndex}
      aria-label=${t("camProgram.selectFeed", language, { number: row.feedIndex + 1 })}
      .checked=${live(selectedFeeds.has(row.feedIndex))} @change=${event => selectFeed(row.feedIndex, event.currentTarget.checked)} /></td>
      <th scope="rowgroup" rowspan=${feed.yarns.length}>
        <span class="ios-feed-label">${t("camProgram.feed", language, { number: row.feedIndex + 1 })}</span>
        <span class="ios-feed-number" aria-hidden="true">${row.feedIndex + 1}</span>
        <button class="ios-feed-add" type="button" aria-label=${t("iosFeed.add", language, { feed: row.feedIndex + 1 })}
          @click=${() => pendingYarn() ? assignYarnToFeed(row.feedIndex, feed.yarns.length) : openYarnLibraryForAsset()}>
          ${glyph("plus")}</button></th>` : ""}
    <td><button class="ios-yarn-pill" type="button" title=${asset?.name ?? "—"}
      @click=${() => pendingYarn() ? assignYarnToFeed(row.feedIndex, row.yarnIndex) : openYarnLibraryForAsset(yarn.yarnId)}>
      <span class="ios-yarn-dot" style=${`--yarn-color:${asset?.color ?? "#9A9AA0"}`}></span><span>${asset?.name ?? "—"}</span>
    </button></td>
    <td>${iosMenu({ id: `ios-length-mode-${row.feedIndex}-${row.yarnIndex}`, label: t("iosFeed.mode", language), className: "ios-menu-text",
      triggerContent: html`<span>${t(`camProgram.lengthMode.${input.lengthInputMode}`, language)}</span> ${glyph("menu")}`,
      items: ["directTarget", "relaxedWithDraft"].map(mode => ({ label: t(`camProgram.lengthMode.${mode}`, language),
        checked: input.lengthInputMode === mode, action: () => {
          rowNotices.delete(slotKey(row.feedIndex, row.yarnIndex));
          setSingleJerseyFeedYarnLengthInputMode(row.feedIndex, row.yarnIndex, mode);
        } })) })}</td>
    <td><div class="ios-length-inputs">
      ${lengthInput(row, input.lengthInputMode, relaxed ? input.relaxedLengthCmPer100Needles : input.directTargetLengthCmPer100Needles, language)}
      ${relaxed ? html`<span>×</span>${lengthInput(row, "draftRatio", input.draftRatio, language)}
        <span>=</span><output>${row.target === null ? "—" : String(row.target)}</output>` : ""}
    </div><small class="ios-row-notice" role="status" aria-live="polite">${rowNotices.get(slotKey(row.feedIndex, row.yarnIndex))
      ? t(rowNotices.get(slotKey(row.feedIndex, row.yarnIndex)), language) : ""}</small></td>
    <td><button class="ios-solver-button" type="button" title=${yarnLengthResultStatus(row, language)}
      data-solver-feed=${row.feedIndex} data-solver-yarn=${row.yarnIndex}
      data-solver-target=${resultLength(row.target)} data-solver-length=${resultLength(row.result?.solvedLengthCmPer100Needles)}
      data-solver-status=${input.status === "INCOMPLETE" ? "INCOMPLETE" : row.target === null ? "NOT_SET" : row.result?.status ?? ""}
      data-solver-applied=${Boolean(row.result?.appliedToSimulation)} data-solver-mode=${input.lengthInputMode}
      data-solver-relaxed=${resultLength(input.relaxedLengthCmPer100Needles)} data-solver-draft=${resultLength(input.draftRatio)}
      data-solver-reason=${yarnLengthResultReason(row, language)}
      data-solver-range-label=${t("yarnSolver.range", language)}
      data-solver-range-min=${resultLength(row.result?.reachableRange?.minLengthCmPer100Needles)}
      data-solver-range-max=${resultLength(row.result?.reachableRange?.maxLengthCmPer100Needles)}
      aria-label=${`${t("iosFeed.detailsFor", language, { feed: row.feedIndex + 1, yarn: row.yarnIndex + 1, name: asset?.name ?? "—" })} · ${yarnLengthResultStatus(row, language)}`}
      @click=${event => openYarnLengthDetailsSheet(row.feedIndex, row.yarnIndex, event.currentTarget)}>
      <span class="ios-status-dot ios-dot-${rowColor(row)}" aria-hidden="true"></span>
      ${Number.isFinite(row.result?.solvedLengthCmPer100Needles) ? row.result.solvedLengthCmPer100Needles.toFixed(4) : "—"}
    </button></td>
    <td>${iosMenu({ id: `ios-yarn-menu-${row.feedIndex}-${row.yarnIndex}`,
      label: t("iosFeed.rowMore", language, { feed: row.feedIndex + 1, yarn: row.yarnIndex + 1 }), triggerContent: glyph("more"),
      items: [{ label: t("iosFeed.clearLength", language), action: () => clearLength(row) },
        ...(relaxed ? [{ label: t("camProgram.clearDraftRatio", language), action: () => clearLength(row, true) }] : []),
        { label: t("iosFeed.removeYarn", language), danger: true, disabled: feed.yarns.length === 1,
          action: () => removeFeedYarnSlot(row.feedIndex, row.yarnIndex) }] })}</td>
  </tr>`;
}

export function feedYarnTable({ pending = false, machineExecutionError = null } = {}) {
  syncSelection();
  const language = GLOBAL_STATE.language;
  const cam = GLOBAL_STATE.singleJerseyCamProgram;
  const rows = getYarnLengthFeedbackRows(GLOBAL_STATE);
  const assignment = GLOBAL_STATE.yarnLibrary.find(asset => asset.id === GLOBAL_STATE.pendingYarnId);
  const feedCount = cam?.tracks[0].length ?? 0;
  return html`<section id="feed-yarn-table" class="ios-feed-card" data-ui="ios" ?hidden=${!cam}>
    <header class="ios-feed-header"><h2>${t("iosFeed.title", language)}</h2>
      ${solverCapsule(rows, pending, machineExecutionError, language)}
      <div class="ios-feed-actions"><span class="ios-feed-notice" role="status" aria-live="polite">
        ${updatedCount !== null ? t("iosBatch.updated", language, { count: updatedCount })
          : !selectedFeeds.size ? t("iosFeed.selectFirst", language) : ""}</span>
        ${iosMenu({ id: "ios-quick-select", label: t("iosFeed.quickSelect", language), className: "ios-menu-text",
          triggerContent: html`${t("iosFeed.quickSelect", language)} ${glyph("menu")}`,
          items: ["all", "odd", "even", "clear"].map(scope => ({ label: t(`iosFeed.${scope === "clear" ? "clearSelection" : scope}`, language),
            action: () => selectScope(scope) })) })}
        <button class="ios-btn-capsule ios-batch-open" type="button" ?disabled=${!selectedFeeds.size}
          @click=${event => openYarnLengthBatchSheet(getSelectedFeedIndices(), event.currentTarget, {
            onApplied: showUpdated, onStale: () => selectedFeeds.clear(),
          })}>${t(selectedFeeds.size ? "iosFeed.batch" : "iosFeed.batchEmpty", language, { count: selectedFeeds.size })}</button>
      </div>
    </header>
    ${assignment ? html`<div class="ios-feed-assignment" role="status"><span>${t("iosFeed.assignment", language, { name: assignment.name })}</span>
      <button class="ios-text-button" type="button" @click=${() => dispatch({ pendingYarnId: null })}>${t("common.done", language)}</button></div>` : ""}
    <div class="ios-feed-table-scroller"><table class="ios-feed-table">
      <caption>${t("camProgram.yarnLengthUnit", language)}</caption>
      <colgroup><col class="ios-feed-col-select" /><col class="ios-feed-col-number" /><col />
        <col class="ios-feed-col-mode" /><col class="ios-feed-col-length" />
        <col class="ios-feed-col-solved" /><col class="ios-feed-col-more" /></colgroup>
      <thead><tr><th><input type="checkbox" aria-label=${t("iosFeed.selectAll", language)}
        .checked=${live(feedCount > 0 && selectedFeeds.size === feedCount)}
        ${ref(input => { if (input) input.indeterminate = selectedFeeds.size > 0 && selectedFeeds.size < feedCount; })}
        @change=${event => selectScope(event.currentTarget.checked ? "all" : "clear")} /></th>
        ${["feed", "yarn", "mode", "lengthTarget", "solved"].map(key => html`<th scope="col">${t(`iosFeed.${key}`, language)}</th>`)}
        <th scope="col"><span class="ios-visually-hidden">${t("common.more", language)}</span></th></tr></thead>
      <tbody>${rows.map(row => yarnRow(row, cam.feeds[row.feedIndex], language))}</tbody>
    </table></div>
    <p class="ios-section-footer">${t(pending ? "iosFeed.pendingFooter" : "iosFeed.footer", language)}</p>
  </section>${yarnLengthBatchSheet()}${yarnLengthDetailsSheet()}`;
}
