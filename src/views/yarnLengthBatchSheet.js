import { html } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { dispatch, GLOBAL_STATE } from "../state.js";
import { t } from "../i18n/index.js";
import { iosDialog, iosSegment } from "../ui/iosControls.js";
import { listYarnLengthBatchChoices, planYarnLengthBatchByFeeds } from "../domain/yarnLengthBatch.js";
import { applyYarnLengthBatchByFeeds } from "../actions/singleJerseyCamProgram.js";

let session = null;
const positiveText = value => Number.isFinite(value) && value > 0 ? String(value) : "—";
const prefill = field => field.state === "same" ? String(field.value) : "";
const feedNumbers = (indices, language) => indices.map(index => index + 1).join(language.startsWith("zh") ? "、" : ", ");

export function openYarnLengthBatchSheet(feedIndices, trigger, { onApplied, onStale } = {}) {
  const choices = listYarnLengthBatchChoices(GLOBAL_STATE.singleJerseyCamProgram, feedIndices);
  if (!choices.length) return;
  session = { feedIndices: [...feedIndices].sort((a, b) => a - b),
    structureRevision: GLOBAL_STATE.feedYarnStructureRevision, choices, choice: null,
    step: 1, trigger, onApplied, onStale, failure: null, lengthInputMode: "",
    targetLength: "", relaxedLength: "", draftRatio: "" };
  dispatch({});
}

function chooseYarn(choice) {
  session.choice = choice;
  session.lengthInputMode = choice.lengthInputMode === "MIXED" ? "" : choice.lengthInputMode;
  session.targetLength = prefill(choice.current.directTarget);
  session.relaxedLength = prefill(choice.current.relaxedLength);
  session.draftRatio = prefill(choice.current.draftRatio);
  session.failure = null;
  dispatch({});
}

function request() {
  return { feedIndices: session.feedIndices, structureRevision: session.structureRevision,
    yarnId: session.choice?.yarnId, lengthInputMode: session.lengthInputMode,
    targetLength: session.targetLength, relaxedLength: session.relaxedLength, draftRatio: session.draftRatio };
}

function failureText(reason, language) {
  const key = { STALE_ASSIGNMENT_STRUCTURE: "stale", NO_FEEDS: "noFeeds", INVALID_FEED: "invalidFeed",
    YARN_NOT_IN_FEEDS: "missingYarn", INVALID_LENGTH_INPUT_MODE: "chooseMode",
    INVALID_YARN_LENGTH: "invalidLength", INVALID_DRAFT_RATIO: "invalidDraft",
    INVALID_EFFECTIVE_YARN_LENGTH: "invalidTarget" }[reason];
  return key ? t(`iosBatch.${key}`, language) : "";
}

function applyBatch(event) {
  event.preventDefault();
  const result = applyYarnLengthBatchByFeeds(request());
  if (result.ok) {
    const onApplied = session.onApplied;
    session = null;
    onApplied?.(result.updatedCount);
  } else {
    session.failure = result.reason;
    if (result.reason === "STALE_ASSIGNMENT_STRUCTURE") session.onStale?.();
  }
  dispatch({});
  return result;
}

function currentText(field, language) {
  return field.state === "same" ? String(field.value)
    : t(field.state === "mixed" ? "iosBatch.mixedValues" : "iosBatch.unset", language);
}

function choiceSummary(choice, language) {
  const mode = choice.lengthInputMode === "MIXED" ? t("iosBatch.mixedModes", language)
    : t(`camProgram.lengthMode.${choice.lengthInputMode}`, language);
  const value = choice.lengthInputMode === "MIXED" ? t("iosBatch.mixedValues", language)
    : choice.lengthInputMode === "directTarget" ? currentText(choice.current.directTarget, language)
    : `${currentText(choice.current.relaxedLength, language)} × ${currentText(choice.current.draftRatio, language)}`;
  return t("iosBatch.choiceSummary", language, { count: choice.feedIndices.length, mode, value });
}

function fieldInput(field, label, unit = "") {
  return html`<label class="ios-row"><span>${label}</span><span class="ios-batch-value">
    <input class="ios-number" type="text" inputmode="decimal" name=${field} aria-label=${label}
      .value=${live(session[field])} @input=${event => {
        session[field] = event.currentTarget.value; session.failure = null; dispatch({});
      }} />${unit}</span></label>`;
}

function editStep(plan, language) {
  const choice = session.choice;
  const asset = GLOBAL_STATE.yarnLibrary.find(item => item.id === choice.yarnId);
  const unit = t("camProgram.yarnLengthUnit", language);
  const failed = session.failure ?? (!plan.ok ? plan.reason : null);
  return html`<form novalidate @submit=${applyBatch}>
    <p class="ios-section-footer">${t("iosBatch.summary", language, {
      feeds: feedNumbers(choice.feedIndices, language), name: asset?.name ?? "—", count: choice.slots.length })}</p>
    <h3 class="ios-section-header">${t("iosFeed.mode", language)}</h3>
    ${iosSegment({ label: t("iosFeed.mode", language), value: session.lengthInputMode,
      options: ["directTarget", "relaxedWithDraft"].map(value => ({ value, label: t(`camProgram.lengthMode.${value}`, language) })),
      onChange: value => { session.lengthInputMode = value; session.failure = null; dispatch({}); } })}
    <h3 class="ios-section-header">${t("iosBatch.newLength", language)}</h3>
    <div class="ios-group">${session.lengthInputMode === "relaxedWithDraft" ? html`
      ${fieldInput("relaxedLength", t("camProgram.relaxedLength", language), unit)}
      ${fieldInput("draftRatio", t("camProgram.draftRatio", language), t("camProgram.draftRatioUnit", language))}
      <div class="ios-row"><span>${t("yarnSolver.target", language)}</span>
        <output>${plan.ok ? positiveText(plan.changes[0].after.effectiveTarget) : "—"}</output></div>`
      : session.lengthInputMode === "directTarget" ? fieldInput("targetLength", t("yarnSolver.target", language), unit) : ""}
    </div>
    <h3 class="ios-section-header">${t("iosBatch.after", language)}</h3>
    <div class="ios-group ios-batch-preview">${plan.ok ? plan.changes.map(change => html`
      <div class="ios-row" data-preview-feed=${change.feedIndex} data-preview-yarn=${change.yarnIndex}>
        <span>${t(choice.slots.filter(slot => slot.feedIndex === change.feedIndex).length > 1
          ? "iosBatch.previewSlot" : "camProgram.feed", language,
        { number: change.feedIndex + 1, feed: change.feedIndex + 1, yarn: change.yarnIndex + 1 })}</span>
        <span>${positiveText(change.before.effectiveTarget)} → <strong>${positiveText(change.after.effectiveTarget)}</strong></span>
      </div>`) : ""}</div>
    ${failed ? html`<p class="ios-error" role="alert">${failureText(failed, language)}</p>` : ""}
    <p class="ios-section-footer">${t("iosBatch.editHelp", language)}</p>
    <button class="ios-btn-primary" type="submit" ?disabled=${!plan.ok}>${t("iosBatch.apply", language,
      { count: plan.ok ? new Set(plan.changes.map(change => change.feedIndex)).size : choice.feedIndices.length })}</button>
  </form>`;
}

export function yarnLengthBatchSheet() {
  const language = GLOBAL_STATE.language;
  const isStale = session && session.structureRevision !== GLOBAL_STATE.feedYarnStructureRevision;
  const plan = session?.choice ? planYarnLengthBatchByFeeds(GLOBAL_STATE.singleJerseyCamProgram,
    request(), GLOBAL_STATE.feedYarnStructureRevision) : null;
  const content = !session ? "" : session.step === 2 ? editStep(plan, language) : html`
    <p class="ios-section-footer">${t("iosBatch.selectedFeeds", language,
      { feeds: feedNumbers(session.feedIndices, language) })}</p>
    <div class="ios-group ios-batch-choices" role="radiogroup" aria-label=${t("iosBatch.chooseYarn", language)}>
      ${session.choices.map(choice => {
        const asset = GLOBAL_STATE.yarnLibrary.find(item => item.id === choice.yarnId);
        return html`<label class="ios-row ios-batch-choice">
          <input type="radio" name="ios-batch-yarn" .checked=${live(session.choice?.yarnId === choice.yarnId)}
            @change=${() => chooseYarn(choice)} />
          <span class="ios-yarn-dot" style=${`--yarn-color:${asset?.color ?? "#9A9AA0"}`}></span>
          <span class="ios-batch-choice-copy"><span>${t("iosBatch.choiceName", language, { name: asset?.name ?? "—" })}</span>
            <small>${choiceSummary(choice, language)}</small></span>
        </label>`;
      })}
    </div><p class="ios-section-footer">${t("iosBatch.chooseHelp", language)}</p>
    ${isStale ? html`<p class="ios-error" role="alert">${t("iosBatch.stale", language)}</p>` : ""}
    <button class="ios-btn-primary" type="button" ?disabled=${!session.choice || isStale}
      @click=${() => { session.step = 2; dispatch({}); }}>${t("iosBatch.next", language)}</button>`;
  return iosDialog({ id: "ios-yarn-length-batch", title: t(session?.step === 2 ? "iosBatch.setLength" : "iosBatch.chooseYarn", language),
    open: !!session, content, trigger: session?.trigger, closeLabel: t("newProject.cancel", language),
    leading: session?.step === 2 ? html`<button class="ios-text-button" type="button" @click=${() => {
      session.step = 1; session.failure = null; dispatch({});
    }}>‹ ${t("iosBatch.chooseYarn", language)}</button>` : "",
    onClose: () => { session = null; dispatch({}); } });
}
