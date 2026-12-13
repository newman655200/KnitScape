import { html, nothing } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { GLOBAL_STATE, dispatch, StateMonitor } from "../state.js";
import { t } from "../i18n/index.js";
import { iosSegment, iosStepper, needleTypeColor } from "../ui/iosControls.js";
import { formatNeedleArrangement } from "../simulation/needleArrangementOverlay.js";
import { computeGreigeDensity } from "../domain/fabricBakeInput.js";
import { comparePatternChartPlan, patternChartFromMachine, planPatternChart } from "../domain/patternChart.js";
import { applyPatternChartPlan, getAppliedPatternChartPlan, undoPatternChartPlan } from "../actions/patternChartActions.js";
import { formatKnittabilityIssue } from "./knittabilityPanel.js";
import knit from "../assets/symbols/knit.svg";
import tuck from "../assets/symbols/tuck.svg";
import miss from "../assets/symbols/slip.svg";

const symbols = { K: knit, T: tuck, M: miss };
const label = (key, values) => t(`patternChart.${key}`, GLOBAL_STATE.language, values);
const arrangementText = types => formatNeedleArrangement(types) || "—";
let editor;
let inputs = [], result;

// An edit and its reversal may both land before the next animation frame.
StateMonitor.register([() => ({
  syncState(_state, changes) {
    if (changes.some(key => ["singleJerseyCamProgram", "needleArrangement", "needleArrangementInputs", "projectGeneration"].includes(key))) {
      getAppliedPatternChartPlan();
    }
  },
})]);

// Both cards render in the same frame. Hovering and changing the brush don't change the plan.
function currentPlan() {
  const { patternChart: chart, needleArrangement, singleJerseyCamProgram: camProgram, knittabilitySettings } = GLOBAL_STATE;
  const next = [chart, needleArrangement, camProgram, knittabilitySettings];
  if (next.some((value, index) => value !== inputs[index])) {
    result = chart && planPatternChart({ chart, needleArrangement, camProgram, knittabilitySettings });
    inputs = next;
  }
  return result;
}

function edit(chart) {
  const before = GLOBAL_STATE.patternChart;
  if (before && chart.firstFeedAtBottom === before.firstFeedAtBottom &&
      chart.rows.length === before.rows.length && chart.rows.every((row, i) => row === before.rows[i])) return;
  if (before && !editor.stroke?.changed) {
    editor.past.push(before);
    if (editor.past.length > 50) editor.past.shift();
    editor.future.length = 0;
    if (editor.stroke) editor.stroke.changed = true;
  }
  if (!editor.stroke) editor.hover = null;
  dispatch({ patternChart: chart });
}

function restore(from, to) {
  if (!from.length) return;
  to.push(GLOBAL_STATE.patternChart);
  editor.hover = null;
  dispatch({ patternChart: from.pop() });
}

function resize(width, height) {
  const chart = GLOBAL_STATE.patternChart;
  const rows = Array.from({ length: height }, (_, r) => {
    const source = chart.rows[r % chart.rows.length];
    return source.repeat(Math.ceil(width / source.length)).slice(0, width);
  });
  edit({ ...chart, rows });
}

function paint(r, c) {
  const chart = GLOBAL_STATE.patternChart;
  const rows = [...chart.rows];
  // Interpolate over cells skipped between pointer samples, in chart coordinates.
  const stroke = editor.stroke;
  const start = stroke?.last ?? { r, c };
  const steps = Math.max(1, Math.abs(c - start.c), Math.abs(r - start.r));
  for (let i = 1; i <= steps; i++) {
    const y = Math.round(start.r + (r - start.r) * i / steps);
    const x = Math.round(start.c + (c - start.c) * i / steps);
    rows[y] = rows[y].slice(0, x) + editor.brush + rows[y].slice(x + 1);
  }
  if (stroke) stroke.last = { r, c };
  edit({ ...chart, rows });
}

function pointAtCell(event) {
  const grid = event.currentTarget;
  const down = event.type === "pointerdown";
  if (!event.isPrimary || (down && event.button !== 0)) return;
  const target = editor.stroke ? grid.ownerDocument.elementFromPoint(event.clientX, event.clientY) : event.target;
  const cell = target?.closest("[data-chart-row]");
  if (!cell || !grid.contains(cell)) {
    if (editor.stroke) editor.stroke.last = null;
    clearHover();
    return;
  }
  const r = Number(cell.dataset.chartRow), c = Number(cell.dataset.chartColumn);
  if (down) {
    grid.setPointerCapture(event.pointerId);
    editor.stroke = { id: event.pointerId };
  } else if (r === editor.hover?.r && c === editor.hover?.c) return;
  editor.hover = { r, c };
  if (editor.stroke?.id === event.pointerId) paint(r, c);
  dispatch({});
}

function clearHover() {
  if (!editor.hover) return;
  editor.hover = null;
  dispatch({});
}

function endStroke(event) {
  if (editor.stroke?.id === event.pointerId) editor.stroke = null;
  if (event.pointerType === "touch") clearHover();
}

function dimension(name, value, change) {
  return html`<label class="ios-cam-dimension">${name}
    <input class="ios-number" type="number" min="1" max="48" step="1" aria-label=${name}
      .value=${live(String(value))} @change=${event => {
        const input = event.currentTarget;
        if (!input.value || !input.validity.valid) input.value = String(value);
        else change(input.valueAsNumber);
      }}>
    ${iosStepper({ label: name, value, min: 1, max: 48, onChange: change,
      decreaseLabel: t("common.decrease", GLOBAL_STATE.language, { label: name }),
      increaseLabel: t("common.increase", GLOBAL_STATE.language, { label: name }) })}
  </label>`;
}


function operationName(op) {
  return op === "K" ? label("knit") : t(op === "T" ? "camProgram.tuck" : "camProgram.miss", GLOBAL_STATE.language);
}

function symbol(op) {
  return html`<img src=${symbols[op]} width="14" height="14" draggable="false" alt="">`;
}

function fromMachine(chart) {
  const { singleJerseyCamProgram: camProgram, needleArrangement } = GLOBAL_STATE;
  const source = patternChartFromMachine({ camProgram, needleArrangement, firstFeedAtBottom: chart?.firstFeedAtBottom });
  return html`<button type="button" class="ios-btn-capsule" ?disabled=${!source}
    @click=${() => edit(source)}>${label("generate")}</button>`;
}

function tools(chart) {
  const { rows, firstFeedAtBottom } = chart;
  const width = rows[0].length, height = rows.length;
  const { past, future } = editor;
  return html`<div class="ios-cam-header">
    ${iosSegment({ id: "pattern-chart-brush", label: label("brush"), value: editor.brush,
      options: Object.keys(symbols).map(op => ({ value: op, label: operationName(op), icon: symbol(op) })),
      onChange: value => { editor.brush = value; dispatch({}); } })}
    <button type="button" class="ios-link" ?disabled=${!past.length}
      @click=${() => restore(past, future)}>${label("undo")}</button>
    <button type="button" class="ios-link" ?disabled=${!future.length}
      @click=${() => restore(future, past)}>${label("redo")}</button>
  </div>
  <div class="ios-cam-header">
    ${dimension(label("needles"), width, next => resize(next, height))}
    ${dimension(t("camProgram.feeds", GLOBAL_STATE.language), height, next => resize(width, next))}
  </div>
  <div class="ios-cam-header">
    ${label("firstFeed")}
    ${iosSegment({ id: "pattern-chart-direction", label: label("firstFeed"), value: firstFeedAtBottom,
      options: [{ value: true, label: label("bottom") }, { value: false, label: label("top") }],
      onChange: value => edit({ ...chart, firstFeedAtBottom: value }) })}
  </div>`;
}

function chip(type) {
  return type == null ? "–" : html`<span class="ios-needle-type"
    style=${`--needle-type-color:${needleTypeColor(type)}`}>${type}</span>`;
}

function typeAt(plan, c) {
  const types = plan.needleArrangement;
  return types && types[(c + plan.shift) % types.length];
}

function cellName(op, r, c) {
  return label("cell", { feed: r + 1, needle: c + 1, operation: operationName(op) });
}

function grid(chart, data, plan) {
  const rows = chart.rows, indices = rows.map((_, r) => r);
  if (chart.firstFeedAtBottom) indices.reverse();
  const columns = Array.from(rows[0], (_, c) => c);
  const periodNumber = (n, period) => n < period ? html`<b>${n + 1}</b>` : n + 1;
  return html`<div class="ios-cam-grid-scroller"><table class="ios-cam-grid ios-chart-grid" aria-label=${label("title")}>
    <thead>
      <tr><th>${label("needles")}</th>${columns.map(c => html`<th scope="col">${periodNumber(c, data.periodNeedles)}</th>`)}</tr>
      <tr><th>${label("needleType")}</th>${columns.map(c => html`<th>${chip(typeAt(plan, c))}</th>`)}</tr>
    </thead>
    <tbody @pointerdown=${pointAtCell} @pointermove=${pointAtCell} @pointerleave=${clearHover}
      @pointerup=${endStroke} @pointercancel=${endStroke} @lostpointercapture=${endStroke}>
      ${indices.map(r => {
        const noLoops = !rows[r].includes("K");
        return html`<tr>
          <th scope="row" class=${noLoops ? "ios-chart-error" : ""}>${periodNumber(r, data.periodFeeds)}</th>
          ${columns.map(c => {
            const op = rows[r][c];
            return html`<td><button type="button" data-chart-row=${r} data-chart-column=${c}
              class="ios-cam-cell ios-operation-${op.toLowerCase()}"
              ?data-repeat=${r < data.periodFeeds && c < data.periodNeedles}
              aria-label=${cellName(op, r, c)}
              @click=${event => { if (event.detail === 0) paint(r, c); }}>${symbol(op)}</button></td>`;
          })}
          ${noLoops ? html`<td class="ios-chart-error">${label("noLoops")}</td>` : nothing}
        </tr>`;
      })}
    </tbody>
  </table></div>`;
}

function chartStatus(chart, data, plan) {
  const { periodNeedles: needles, periodFeeds: feeds, comparison } = data;
  const { hover } = editor;
  let description = nothing;
  if (hover) {
    const { r, c } = hover;
    const cell = cellName(chart.rows[r][c], r, c);
    description = plan.tracks ? label("hover", { cell, type: typeAt(plan, c), feed: r % data.feedCount + 1 }) : cell;
  }
  return html`<div class="ios-cam-header"><strong>${label("period", { needles, feeds })}</strong>
    ${comparison ? html`<span><i class="ios-dot ${comparison.sameAsMachine ? "success" : "warning"}"></i>
      ${comparison.sameAsMachine ? label("same") : label("different", { count: comparison.differentCells })}</span>` : nothing}
    </div><div class="ios-subtitle" id="pattern-chart-hover">${description}</div>`;
}


function planGrid(plan, data) {
  const { hover } = editor;
  const previous = GLOBAL_STATE.singleJerseyCamProgram?.tracks;
  const type = hover && typeAt(plan, hover.c);
  return html`<div class="ios-cam-grid-scroller">
    <table class="ios-cam-grid ios-chart-grid" aria-label=${t("camProgram.title", GLOBAL_STATE.language)}>
      <thead><tr><th>${t("camProgram.tracks", GLOBAL_STATE.language)}</th>
        ${plan.tracks[0].map((_, f) => html`<th scope="col">${f + 1}</th>`)}</tr></thead>
      <tbody>${plan.tracks.map((track, i) => html`<tr>
        <th scope="row">${chip(i + 1)}</th>
        ${track.map((op, f) => html`<td><span class="ios-cam-cell ios-operation-${op.toLowerCase()}"
          ?data-changed=${plan.changedCamCells !== null && previous[i][f] !== op}
          data-highlight=${type === i + 1 && hover.r % data.feedCount === f ? "info" : ""}
          aria-label=${t("camProgram.cell", GLOBAL_STATE.language, { type: i + 1, feed: f + 1, operation: operationName(op) })}
          role="img">${symbol(op)}</span></td>`)}
      </tr>`)}</tbody>
    </table>
  </div>`;
}

function reasonText({ code, details }) {
  if (code === "CURRENT_MACHINE_INVALID") return label("invalid", { message: details.message });
  const { needleType: type, needles: [x, y], feed } = details.conflicts[0];
  return label("conflict", { type, x, y, feed });
}

function planDetails(plan, data, sameArrangement) {
  const { singleJerseyCamProgram: cam, needleArrangement } = GLOBAL_STATE;
  const arrangement = arrangementText(plan.writtenArrangement);
  const keep = plan.id === "keepArrangement";
  const changed = plan.changedCamCells;
  return html`
    ${plan.recommended ? html`<div>${label(keep ? "recommendKeep" : "recommendNew")}</div>` : nothing}
    ${plan.shift > 0 ? html`<div>${label("shift", { needle: plan.shift + 1 })}</div>` : nothing}
    <div class="ios-cam-header">
      <div class="ios-arrangement-chips">${plan.writtenArrangement.map(chip)}</div>
      ${label(keep || sameArrangement ? "keepNeedles" : "changeNeedles")}
    </div>
    <strong>${changed !== null ? label("changed", { count: changed })
      : label("resized", { before: arrangementText(needleArrangement), after: arrangement,
        oldTracks: cam?.tracks.length ?? 0, tracks: plan.tracks.length })}</strong>
    ${planGrid(plan, data)}
    ${plan.needleArrangement.length === 1 ? html`<div class="ios-chart-warning">
      ${label("small", { type: plan.needleArrangement[0], arrangement })}</div>` : nothing}
    ${data.feedCountChanged ? html`<div class="ios-chart-warning">
      ${label("feedChange", { before: cam.tracks[0].length, after: data.feedCount,
        sources: data.feedSource.map((source, index) => label("feedSource", { feed: index + 1, source: source + 1 }))
          .join(t("fabricBake.separator", GLOBAL_STATE.language)) })}</div>` : nothing}
    ${plan.feasible ? html`<strong><i class="ios-dot success"></i> ${label("feasible")}</strong>` : nothing}
    ${plan.issues.map(issue => {
      const { text, secondaryText, technicalText } = formatKnittabilityIssue(issue, GLOBAL_STATE.language);
      return html`<div class="ios-chart-${issue.severity}">${[text, secondaryText, technicalText].filter(Boolean).join(" ")}</div>`;
    })}`;
}

function planPanel(data, plan) {
  const { sameArrangement, sameAsMachine } = comparePatternChartPlan(plan, GLOBAL_STATE.needleArrangement);
  return html`<section class="ios-chart-stack ios-chart-plan">
    <header class="ios-cam-header"><h2>${label("plans")}</h2></header>
    ${iosSegment({ id: "pattern-chart-plans", label: label("plans"), value: plan.id,
      options: data.plans.map(p => ({
        value: p.id, label: (p.recommended ? "★ " : "") + label(p.alsoMatches.length ? "merged" : p.id),
      })), onChange: value => { editor.selected = value; dispatch({}); } })}
    ${plan.tracks ? planDetails(plan, data, sameArrangement)
      : plan.reasons.map(reason => html`<div class="ios-chart-error">${reasonText(reason)}</div>`)}
    <button id="pattern-chart-apply" type="button" class="ios-btn-primary" ?disabled=${!plan.feasible || sameAsMachine}
      @click=${() => applyPatternChartPlan(plan, data)}>
      ${label(!plan.feasible ? "blocked" : sameAsMachine ? "identical" : "apply")}
    </button>
    <small class="ios-chart-info">${label("footnote")}</small>
  </section>`;
}

function appliedNotice() {
  const applied = getAppliedPatternChartPlan();
  if (!applied) return nothing;
  const plan = label(applied.id);
  return html`<div class="ios-row-head ios-chart-applied" role="status">
    ${applied.id === "keepArrangement" && applied.changedCamCells !== null
      ? label("appliedChanges", { plan, count: applied.changedCamCells })
      : label("appliedSettings", { plan, arrangement: arrangementText(applied.writtenArrangement), tracks: applied.tracks.length })}
    <button type="button" class="ios-link" id="pattern-chart-revert" @click=${undoPatternChartPlan}>${label("undo")}</button>
  </div>`;
}

export function patternChartCard() {
  const { patternChart: chart, projectGeneration } = GLOBAL_STATE;
  if (!editor || editor.generation !== projectGeneration) {
    editor = { generation: projectGeneration, brush: "K", past: [], future: [], selected: null, hover: null, stroke: null };
  }
  const data = currentPlan();
  const plan = data && (data.plans.find(p => p.id === editor.selected) ?? data.plans.find(p => p.recommended) ?? data.plans[0]);
  return html`<section class="ios-cam-card ios-chart-stack" id="pattern-chart-card">
    ${appliedNotice()}
    <header class="ios-cam-header">
      <h2>${label("title")}</h2>
      ${fromMachine(chart)}
      ${chart ? html`<button type="button" class="ios-btn-capsule view" @click=${() => edit({
        ...chart, rows: chart.rows.map(row => "K".repeat(row.length)),
      })}>${label("fill")}</button>`
        : html`<button type="button" class="ios-btn-capsule" @click=${() => edit({
          rows: Array(8).fill("KKKKKKKK"), firstFeedAtBottom: true,
        })}>${label("create")}</button>`}
    </header>
    ${chart ? html`<div class="ios-chart-layout">
      <div class="ios-chart-stack">
        ${tools(chart)}
        ${grid(chart, data, plan)}
        ${chartStatus(chart, data, plan)}
      </div>
      ${planPanel(data, plan)}
    </div>` : html`<div class="ios-subtitle">${label("empty")}</div>`}
  </section>`;
}

export function patternChartSummary() {
  const { singleJerseyCamProgram: cam, needleArrangement, yarnLibrary, language } = GLOBAL_STATE;
  const data = currentPlan();
  const names = new Map(yarnLibrary.map(yarn => [String(yarn.id), yarn.name]));
  const feeds = cam?.feeds ?? [];
  const ids = feeds[0]?.yarns.map(yarn => String(yarn.yarnId)) ?? [];
  const varies = feeds.some(feed => feed.yarns.length !== ids.length ||
    feed.yarns.some((yarn, i) => String(yarn.yarnId) !== ids[i]));
  const { massShare } = computeGreigeDensity({ project: GLOBAL_STATE, needleCount: null, widthIn: null, yardWeightG: null });
  const row = (name, value) => html`<div class="ios-row">
    <span>${name}</span><span class="ios-chart-value">${value}</span></div>`;
  return html`<section id="pattern-chart-summary" class="ios-machine-settings">
    <h2 class="ios-section-header">${label("summary")}</h2>
    <div class="ios-group">
      ${row(label("repeat"), data ? label("repeatSize", { needles: data.periodNeedles, feeds: data.periodFeeds }) : "—")}
      ${row(t("needleArrangement.title", language), arrangementText(needleArrangement))}
      ${row(t("camProgram.title", language), cam ? label("camSize", { tracks: cam.tracks.length, feeds: cam.tracks[0].length }) : "—")}
      ${row(label("yarns"), (ids.map(id => names.get(id) ?? id).join(" + ") || "—") + (varies ? label("varies") : ""))}
      ${row(t("fabricBake.massShare", language), massShare
        ? Object.entries(massShare).sort((a, b) => b[1] - a[1]).map(([id, share]) =>
          html`<div>${names.get(id) ?? id} ${(share * 100).toFixed(1)}%</div>`)
        : label("missing"))}
    </div>
  </section>`;
}
