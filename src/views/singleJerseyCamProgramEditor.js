import { html } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { createSingleJerseyCamProgram, cycleSingleJerseyCamOperation,
  deleteSingleJerseyCamProgram, resizeSingleJerseyCamProgram } from "../actions/singleJerseyCamProgram.js";
import knitIconUrl from "../assets/symbols/knit.svg";
import slipIconUrl from "../assets/symbols/slip.svg";
import tuckIconUrl from "../assets/symbols/tuck.svg";
import { t } from "../i18n/index.js";
import { dispatch, GLOBAL_STATE } from "../state.js";
import { iosDialog, iosMenu, iosStepper, needleTypeColor } from "../ui/iosControls.js";
import { glyph } from "../ui/iosIcons.js";
import { getKnittabilityHighlight } from "./knittabilityPanel.js";

const OPERATION_ORDER = ["K", "T", "M"];
const OPERATION_ICON_URLS = { K: knitIconUrl, T: tuckIconUrl, M: slipIconUrl };
const OPERATION_LABEL_KEYS = { K: "camProgram.knit", T: "camProgram.tuck", M: "camProgram.miss" };
let deleteOpen = false;
let deleteTrigger = null;

function resizeCamProgram(trackCount, feedCount, input) {
  try {
    resizeSingleJerseyCamProgram(Number(trackCount), Number(feedCount));
  } catch (_error) {
    if (input) input.value = String(input.name === "tracks"
      ? GLOBAL_STATE.singleJerseyCamProgram.tracks.length
      : GLOBAL_STATE.singleJerseyCamProgram.tracks[0].length);
  }
}

function dimension(name, value, otherCount, language) {
  const label = t(name === "tracks" ? "camProgram.tracks" : "camProgram.feeds", language);
  const resize = (next, input) => name === "tracks"
    ? resizeCamProgram(next, otherCount, input) : resizeCamProgram(otherCount, next, input);
  return html`<label class="ios-cam-dimension"><span>${label}</span>
    <input class="ios-number" name=${name} type="number" min="1" step="1"
      aria-label=${label} .value=${live(String(value))}
      @change=${event => resize(event.currentTarget.value, event.currentTarget)}
      @keydown=${event => event.stopPropagation()} @keyup=${event => event.stopPropagation()} />
    ${iosStepper({ label, value, min: 1, max: Infinity,
      increaseLabel: t("common.increase", language, { label }),
      decreaseLabel: t("common.decrease", language, { label }), onChange: next => resize(next) })}
  </label>`;
}

function operationLegend(language) {
  return html`<div class="ios-cam-legend" aria-label=${t("camProgram.operations", language)}>
    ${OPERATION_ORDER.map(operation => html`<span>
      <span class="ios-cam-legend-icon ios-operation-${operation.toLowerCase()}">
        <img src=${OPERATION_ICON_URLS[operation]} alt="" aria-hidden="true" draggable="false" />
      </span>${t(OPERATION_LABEL_KEYS[operation], language)}</span>`)}
  </div>`;
}

function camProgramGrid(camProgram, language) {
  return html`<div class="ios-cam-grid-scroller"><table class="ios-cam-grid">
    <thead><tr><th scope="col">${t("camProgram.tracks", language)}</th>
      ${camProgram.tracks[0].map((_, feed) => html`<th scope="col">${t("camProgram.feed", language, { number: feed + 1 })}</th>`)}
    </tr></thead>
    <tbody>${camProgram.tracks.map((track, trackIndex) => html`<tr>
      <th scope="row"><span class="ios-needle-type" style=${`--needle-type-color:${needleTypeColor(trackIndex + 1)}`}>${trackIndex + 1}</span>
        ${t("camProgram.type", language, { number: trackIndex + 1 })}</th>
      ${track.map((operation, feedIndex) => html`<td><button type="button"
        class="ios-cam-cell ios-operation-${operation.toLowerCase()}"
        data-track-index=${trackIndex} data-feed-index=${feedIndex}
        data-highlight=${getKnittabilityHighlight(trackIndex, feedIndex) ?? ""}
        title=${t(OPERATION_LABEL_KEYS[operation], language)}
        aria-label=${t("camProgram.cell", language, { type: trackIndex + 1,
          feed: feedIndex + 1, operation: t(OPERATION_LABEL_KEYS[operation], language) })}
        @click=${() => cycleSingleJerseyCamOperation(trackIndex, feedIndex)}>
        <img src=${OPERATION_ICON_URLS[operation]} alt=${t(OPERATION_LABEL_KEYS[operation], language)} draggable="false" />
      </button></td>`)}
    </tr>`)}</tbody>
  </table></div>`;
}

export function singleJerseyCamProgramEditor() {
  const language = GLOBAL_STATE.language;
  const camProgram = GLOBAL_STATE.singleJerseyCamProgram;
  if (camProgram === null) deleteOpen = false;
  return html`<section id="single-jersey-cam-editor" class="ios-cam-card" data-ui="ios">
    <header class="ios-cam-header"><h2>${t("camProgram.title", language)}</h2>
      ${camProgram ? html`<div class="ios-cam-dimensions">
        ${dimension("tracks", camProgram.tracks.length, camProgram.tracks[0].length, language)}
        ${dimension("feeds", camProgram.tracks[0].length, camProgram.tracks.length, language)}
      </div>${iosMenu({ id: "ios-cam-menu", label: t("iosCam.more", language), triggerContent: glyph("more"),
        items: [{ label: t("iosCam.deleteMenu", language), danger: true,
          action: (_event, trigger) => { deleteTrigger = trigger; deleteOpen = true; dispatch({}); } }] })}` : ""}
    </header>
    ${camProgram ? html`${camProgramGrid(camProgram, language)}${operationLegend(language)}
      <p class="ios-section-footer">${t("camProgram.cycleHint", language)}</p>`
      : html`<div class="ios-cam-empty"><p>${t("camProgram.empty", language)}</p>
        <button class="ios-btn-capsule" type="button" @click=${() => createSingleJerseyCamProgram()}>
          ${t("camProgram.create", language)}</button></div>`}
    ${iosDialog({ id: "ios-delete-cam", title: t("iosCam.deleteTitle", language), open: deleteOpen,
      trigger: deleteTrigger, closeLabel: t("newProject.cancel", language),
      onClose: () => { deleteOpen = false; dispatch({}); },
      content: html`<p class="ios-section-footer">${t("iosCam.deleteBody", language)}</p>`,
      footer: html`<button class="ios-btn-primary ios-danger" type="button" @click=${() => {
        deleteOpen = false; deleteSingleJerseyCamProgram();
      }}>${t("iosCam.delete", language)}</button>` })}
  </section>`;
}
