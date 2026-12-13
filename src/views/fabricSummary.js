import { html } from "lit-html";
import { GLOBAL_STATE } from "../state.js";
import { t } from "../i18n/index.js";
import { formatNeedleArrangement } from "../simulation/needleArrangementOverlay.js";
import { computeGreigeDensity } from "../domain/fabricBakeInput.js";

const label = (key, values) => t(`fabricSummary.${key}`, GLOBAL_STATE.language, values);

// Read-only summary of the fabric as entered from the process sheet.
export function fabricSummary() {
  const { singleJerseyCamProgram: cam, needleArrangement, yarnLibrary, language } = GLOBAL_STATE;
  const names = new Map(yarnLibrary.map(yarn => [String(yarn.id), yarn.name]));
  const feeds = cam?.feeds ?? [];
  const ids = feeds[0]?.yarns.map(yarn => String(yarn.yarnId)) ?? [];
  const varies = feeds.some(feed => feed.yarns.length !== ids.length ||
    feed.yarns.some((yarn, i) => String(yarn.yarnId) !== ids[i]));
  const massShare = cam
    ? computeGreigeDensity({ project: GLOBAL_STATE, needleCount: null, widthIn: null, yardWeightG: null }).massShare
    : null;
  const row = (name, value) => html`<div class="ios-row">
    <span>${name}</span><span class="ios-summary-value">${value}</span></div>`;
  return html`<section id="fabric-summary" class="ios-machine-settings">
    <h2 class="ios-section-header">${label("title")}</h2>
    <div class="ios-group">
      ${row(t("needleArrangement.title", language), formatNeedleArrangement(needleArrangement) || "—")}
      ${row(t("camProgram.title", language), cam ? label("camSize", { tracks: cam.tracks.length, feeds: cam.tracks[0].length }) : "—")}
      ${row(label("yarns"), (ids.map(id => names.get(id) ?? id).join(" + ") || "—") + (varies ? label("varies") : ""))}
      ${row(t("fabricBake.massShare", language), !cam ? "—" : massShare
        ? Object.entries(massShare).sort((a, b) => b[1] - a[1]).map(([id, share]) =>
          html`<div>${names.get(id) ?? id} ${(share * 100).toFixed(1)}%</div>`)
        : label("missing"))}
    </div>
  </section>`;
}
