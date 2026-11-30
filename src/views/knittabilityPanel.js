import { html } from "lit-html";
import { GLOBAL_STATE, dispatch } from "../state.js";
import { checkSingleJerseyKnittability } from "../domain/singleJerseyKnittability.js";
import { t } from "../i18n/index.js";
import { glyph } from "../ui/iosIcons.js";
import { openKnittabilitySettings } from "./knittabilitySettingsSheet.js";

let cachedInputs = [];
let cachedResult = null;
let highlight = null;
let outsideDocument = null;
const severityOrder = { error: 0, warning: 1, info: 2 };
const limitCodes = { CONSECUTIVE_TUCKS_OVER_LIMIT: "maxConsecutiveTucks", HELD_COURSES_OVER_LIMIT: "maxHeldCourses", FLOAT_OVER_LIMIT: "maxFloatNeedles" };
const machineCodes = { TRACKS_EXCEEDED: "trackCount", NEEDLE_COUNT_NOT_DIVISIBLE: "needleCount", FEEDER_COUNT_NOT_DIVISIBLE: "feederCount" };
const locationCodes = new Set(["FEED_WITHOUT_LOOPS", "NEEDLE_TUCKS_WITHOUT_KNIT", "NEEDLE_OUT_OF_WORK",
  "CONSECUTIVE_TUCKS_OVER_LIMIT", "HELD_COURSES_OVER_LIMIT", "IDENTICAL_TRACKS"]);
const join = (values, language) => values.join(language.startsWith("zh") ? "、" : ", ");

function forgetHighlight() {
  highlight = null;
  outsideDocument?.removeEventListener("pointerdown", clearKnittabilityHighlight, true);
  outsideDocument = null;
}

export function clearKnittabilityHighlight() {
  if (!highlight) return;
  forgetHighlight();
  dispatch({});
}

export function getKnittabilityResult(state = GLOBAL_STATE) {
  if (highlight && highlight.camProgram !== state.singleJerseyCamProgram) forgetHighlight();
  const inputs = [state.singleJerseyCamProgram, state.needleArrangement,
    state.knittabilitySettings.machine, state.knittabilitySettings.limits];
  if (inputs.every((value, index) => value === cachedInputs[index])) return cachedResult;
  cachedInputs = inputs;
  cachedResult = !inputs[0] || !inputs[1].length ? null : checkSingleJerseyKnittability({
    camProgram: inputs[0], needleArrangement: inputs[1], machine: inputs[2], limits: inputs[3],
  });
  return cachedResult;
}

export function locateKnittabilityIssue(issue, trigger = null) {
  if (!locationCodes.has(issue.code) || !GLOBAL_STATE.singleJerseyCamProgram) return;
  forgetHighlight();
  highlight = { issue, camProgram: GLOBAL_STATE.singleJerseyCamProgram };
  if (typeof document !== "undefined") {
    outsideDocument = document;
    document.addEventListener("pointerdown", clearKnittabilityHighlight, true);
    document.getElementById("single-jersey-cam-editor")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  dispatch({});
}

export function getKnittabilityHighlight(trackIndex, feedIndex) {
  if (highlight?.camProgram !== GLOBAL_STATE.singleJerseyCamProgram) forgetHighlight();
  if (!highlight) return null;
  const { issue, camProgram } = highlight, type = trackIndex + 1, feed = feedIndex + 1;
  const locations = issue.locations, first = locations[0];
  let matches = false;
  if (issue.code === "FEED_WITHOUT_LOOPS") matches = locations.some(location => location.feed === feed);
  else if (["NEEDLE_TUCKS_WITHOUT_KNIT", "NEEDLE_OUT_OF_WORK", "IDENTICAL_TRACKS"].includes(issue.code)) {
    matches = locations.some(location => location.needleType === type);
  } else if (first && type === first.needleType) {
    const count = camProgram.tracks[0].length;
    matches = (feed - first.feed + count) % count < issue.details.value;
  }
  return matches ? issue.severity : null;
}

export function formatKnittabilityIssue(issue, language = GLOBAL_STATE.language) {
  const first = issue.locations?.[0] ?? {}, details = issue.details ?? {};
  const values = { ...first, ...details };
  let key = `knittability.issue.${issue.code}`;
  let secondaryText = "", technicalText = "";
  if (issue.code === "MACHINE_CONFIG_INVALID") {
    const kind = details.kind === "NEEDLE_TYPE_EXCEEDS_TRACKS" ? details.kind : "OTHER";
    key += `.${kind}`;
    if (kind === "OTHER") technicalText = issue.message;
  } else if (issue.code === "UNUSED_TRACKS") values.tracks = join(issue.locations.map(location => location.track), language);
  else if (issue.code === "IDENTICAL_TRACKS") {
    values.first = issue.locations[0].needleType; values.second = issue.locations[1].needleType;
  } else if (issue.code === "MACHINE_VALUE_UNKNOWN") {
    values.fields = join(details.missing.map(field => t(`knittability.machine.${field}`, language)), language);
  } else if (issue.code === "FEEDER_COUNT_NOT_DIVISIBLE") {
    secondaryText = t("knittability.feederAssumption", language);
  }
  return { text: t(key, language, values), secondaryText, technicalText };
}

function focusArrangement() {
  if (typeof document !== "undefined") document.getElementById("needle-arrangement-input-1")?.focus();
}

function issueActions(issue, language) {
  const links = [];
  if (locationCodes.has(issue.code)) links.push(html`<button class="ios-link" type="button" data-issue-action="locate"
    @click=${event => locateKnittabilityIssue(issue, event.currentTarget)}>${t("knittability.locateCam", language)} ${glyph("chevron", 10)}</button>`);
  if (issue.code === "FLOAT_OVER_LIMIT" || (issue.code === "MACHINE_CONFIG_INVALID" && issue.details.kind === "NEEDLE_TYPE_EXCEEDS_TRACKS")) {
    links.push(html`<button class="ios-link" type="button" @click=${focusArrangement}>${t("knittability.editArrangement", language)} ${glyph("chevron", 10)}</button>`);
  }
  const field = machineCodes[issue.code] ?? limitCodes[issue.code] ??
    (issue.code === "MACHINE_VALUE_UNKNOWN" ? issue.details.missing[0] : null);
  if (field) {
    const group = limitCodes[issue.code] ? "limits" : "machine";
    links.push(html`<button class="ios-link" type="button"
      @click=${event => openKnittabilitySettings(group, field, event.currentTarget)}>
      ${group === "limits" ? t("knittability.editLimits", language)
        : t("knittability.editSetting", language, { label: t(`knittability.${group}.${field}`, language) })} ${glyph("chevron", 10)}</button>`);
  }
  return links;
}

function resultSummary(result, language) {
  if (!result) return { severity: "unchecked", title: t("knittability.notChecked", language),
    description: t("knittability.notCheckedHelp", language) };
  const errors = result.issues.filter(issue => issue.severity === "error").length;
  const warnings = result.issues.filter(issue => issue.severity === "warning").length;
  const values = { errors, warnings, needles: result.cycle?.needles, feeds: result.cycle?.feeds, tracks: result.cycle?.tracksUsed };
  return {
    severity: errors ? "error" : warnings ? "warning" : "success",
    title: t(errors ? warnings ? "knittability.errorsWarningsSummary" : "knittability.errorsSummary"
      : warnings ? "knittability.warningsSummary" : "knittability.canKnit", language, values),
    description: !errors && !warnings ? t("knittability.noIssuesSummary", language, values)
      : result.cycle ? t("knittability.issuesHelp", language, values) : "",
  };
}

export function knittabilityPanel() {
  const { language, knittabilitySettings } = GLOBAL_STATE;
  const result = getKnittabilityResult(), summary = resultSummary(result, language);
  const machineSummary = ["trackCount", "needleCount", "feederCount"].map((field, index) =>
    knittabilitySettings.machine[field] === null ? t("common.unset", language)
      : t(["knittability.tracksSummary", "knittability.needlesSummary", "knittability.feedsSummary"][index], language,
        { count: knittabilitySettings.machine[field] }));
  const machineText = Object.values(knittabilitySettings.machine).every(value => value === null)
    ? t("common.unset", language) : machineSummary.join(" · ");
  return html`<section id="knittability-panel" class="ios-knittability" data-ui="ios">
    <header class="ios-section-header"><h2>${t("knittability.title", language)}</h2><span class="ios-tag view">${t("knittability.readOnly", language)}</span></header>
    <div class="ios-group"><div class="ios-knittability-summary" data-severity=${summary.severity} role="status">
      <span class="ios-knittability-mark">${glyph(summary.severity === "success" ? "check" : "info", 16)}</span>
      <div><strong>${summary.title}</strong><p>${summary.description}</p></div></div>
      ${result ? [...result.issues].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]).map(issue => {
        const formatted = formatKnittabilityIssue(issue, language);
        return html`<div class="ios-knittability-issue" data-knittability-code=${issue.code} data-severity=${issue.severity}>
          <span class="ios-status-dot"></span><div><p><b>${t(`knittability.severity.${issue.severity}`, language)}</b> · ${formatted.text}</p>
            ${formatted.secondaryText ? html`<p class="ios-knittability-secondary">${formatted.secondaryText}</p>` : null}
            <div class="ios-knittability-actions">${issueActions(issue, language)}</div>
            ${formatted.technicalText ? html`<details class="ios-technical-details"><summary>${t("knittability.technicalDetails", language)}</summary><pre>${formatted.technicalText}</pre></details>` : null}
          </div></div>`;
      }) : null}
      ${result?.cycle ? html`<div class="ios-knittability-stats">${["maxConsecutiveTucks", "maxHeldCourses", "maxFloatNeedles"].map(key => {
        const stat = result.stats[key], limit = knittabilitySettings.limits[key];
        const over = stat !== null && limit !== null && stat.value > limit;
        return html`<div class="ios-knittability-stat" data-over-limit=${over ? "true" : "false"}>
          <span>${t(`knittability.stat.${key}`, language)}</span><strong>${stat === null ? "—" : stat.value}
          <small>${t(`knittability.unit.${key === "maxFloatNeedles" ? "needles" : "feeds"}`, language)}</small></strong>
          <span>${t(limit === null ? "knittability.limitUnset" : over ? "knittability.limitExceeded" : "knittability.limit", language, { value: limit })}</span></div>`;
      })}</div>` : null}
      <button class="ios-row ios-knittability-settings" type="button" @click=${event => openKnittabilitySettings("machine", "trackCount", event.currentTarget)}>
        <span><span>${t("knittability.settingsTitle", language)}</span><small>${machineText}</small></span>${glyph("chevron")}</button>
    </div><p class="ios-section-footer">${t("knittability.disclaimer", language)}</p>
    <details class="ios-knittability-limitations"><summary>${glyph("info")}${t("knittability.limitationsTitle", language)}</summary>
      <ol>${[1, 2, 3, 4, 5].map(number => html`<li>${t(`knittability.limitations.${number}`, language)}</li>`)}</ol></details>
  </section>`;
}
