import { html, nothing } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { GLOBAL_STATE, dispatch, StateMonitor } from "../state.js";
import { t } from "../i18n/index.js";
import { iosSegment } from "../ui/iosControls.js";
import { glyph } from "../ui/iosIcons.js";
import { getProjectData } from "../actions/exporters.js";
import { createProjectPackage } from "../actions/projectPackage.js";
import { fabricBakeEnvironment, startFabricBake, fabricBakeJob, cancelFabricBake, fabricBakeAsset } from "../actions/localServiceClient.js";
import { computeFabricBakeSignature, prepareFabricBakeParameters } from "../domain/fabricBakeInput.js";
import { yarnAssetRegistry } from "../yarnTexture/yarnAssetRegistry.js";
import { createFabricTextureZip } from "../fabricTexture/textureExport.js";
import { download } from "../utils.js";

const FACES = ["technicalFace", "technicalBack"];
const MAPS = ["baseColor", "normal", "height", "roughness", "ambientOcclusion", "opacity"];
const STAGES = ["geometry", "bake", "previewFace", "previewBack", "packaging"];
const ERRORS = ["BLENDER_NOT_FOUND", "YARN_PROPERTIES_MISSING", "YARN_LENGTH_MISSING", "UNSUPPORTED_STRUCTURE",
  "YARN_LENGTH_TOO_SHORT", "YARN_LENGTH_NOT_CONVERGED", "GEOMETRY_FAILED", "BAKE_IMAGE_TOO_LARGE", "BAKE_BUSY"];
const text = (key, values) => t(`fabricBake.${key}`, GLOBAL_STATE.language, values);
const number = (value, digits = 3) => Number.isFinite(value) ? value.toFixed(digits) : "—";
const percent = value => Number.isFinite(value) ? `${value >= 0 ? "+" : ""}${(value * 100).toFixed(1)}%` : "—";
const active = () => GLOBAL_STATE.workbenchMode === "fabricTexture";
let controller, monitorRegistered = false, environment, environmentRequested = false;
const current = c => controller === c && c.generation === GLOBAL_STATE.projectGeneration;
const refresh = c => { if (current(c) && active()) dispatch({}); };
const validSize = c => [c.wpc, c.cpc].every(value => Number.isFinite(Number(value)) && Number(value) > 0 && Number(value) <= 200);
const problems = () => prepareFabricBakeParameters({ project: GLOBAL_STATE, size: { wpc: 1, cpc: 1, source: "estimate" } }).problems;

function resetController() {
  if (controller?.job) stopJob(controller);
  const bake = GLOBAL_STATE.fabricTextureBake;
  controller = { generation: GLOBAL_STATE.projectGeneration,
    wpc: bake?.cell.wpc ?? 22.6, cpc: bake?.cell.cpc ?? 44.5, source: bake?.cell.source ?? "processCard",
    sizing: bake ? bake.cell.sizing ?? "density" : "yarnLength", pxPerMm: bake?.pxPerMm ?? 400,
    job: null, status: null, error: null, showTechnical: false, exporting: false,
    signatureSequence: 0, signatureInputs: null, stale: null, signatureError: false,
    imageRef: null, imageUrl: null };
}

function observeState() {
  if (monitorRegistered) return;
  monitorRegistered = true;
  StateMonitor.register([() => ({ syncState() {
    if (controller && !current(controller)) resetController();
  } })]);
}

function checkSignature(c) {
  const bake = GLOBAL_STATE.fabricTextureBake;
  const inputs = [GLOBAL_STATE.singleJerseyCamProgram, GLOBAL_STATE.needleArrangement, GLOBAL_STATE.yarnLibrary,
    bake, c.wpc, c.cpc, c.sizing, c.pxPerMm];
  if (c.signatureInputs?.every((value, index) => value === inputs[index])) return;
  c.signatureInputs = inputs;
  const sequence = ++c.signatureSequence;
  c.stale = null; c.signatureError = false;
  if (!bake) return;
  const size = validSize(c) ? { wpc: Number(c.wpc), cpc: Number(c.cpc), sizing: c.sizing } : bake.cell;
  c.signaturePromise = computeFabricBakeSignature({ project: getProjectData(), registry: yarnAssetRegistry,
    size, pxPerMm: validSize(c) ? c.pxPerMm : bake.pxPerMm }).then(signature => {
    const stale = signature !== bake.signature;
    if (current(c) && sequence === c.signatureSequence) c.stale = stale;
    return stale;
  }).catch(() => {
    if (current(c) && sequence === c.signatureSequence) c.signatureError = true;
  }).finally(() => refresh(c));
}

function loadPreview(c, assetRef) {
  if (c.imageRef === assetRef) return;
  c.imageRef = assetRef; c.imageUrl = null;
  if (!assetRef) return;
  yarnAssetRegistry.getObjectUrl(assetRef).then(url => {
    if (current(c) && c.imageRef === assetRef) { c.imageUrl = url; refresh(c); }
  }).catch(error => { if (current(c) && c.imageRef === assetRef) { c.error = error; refresh(c); } });
}

async function stopJob(c) {
  const job = c.job;
  if (!job) return;
  clearTimeout(job.timer);
  c.job = null; c.status = { key: "stopped" }; c.error = null;
  refresh(c);
  if (job.id) {
    try { await cancelFabricBake(job.id); }
    catch (error) { if (current(c)) { c.error = error; refresh(c); } }
  }
}

async function receiveResult(c, job, bake) {
  const registered = [], assets = {};
  try {
    for (const [key, { url, ...asset }] of Object.entries(bake.assets)) {
      const blob = await fabricBakeAsset(url);
      if (!current(c) || c.job !== job) return;
      const assetRef = yarnAssetRegistry.register(blob);
      registered.push(assetRef); assets[key] = { ...asset, assetRef };
    }
    const previous = GLOBAL_STATE.fabricTextureBake;
    c.job = null; c.status = { key: "done", values: { seconds: number((performance.now() - job.startedAt) / 1000, 1) } };
    dispatch({ fabricTextureBake: { ...bake, assets },
      fabricTextureView: { ...GLOBAL_STATE.fabricTextureView, display: "preview", face: "technicalFace" } });
    registered.length = 0;
    for (const asset of Object.values(previous?.assets ?? {})) yarnAssetRegistry.release(asset.assetRef);
  } finally {
    for (const assetRef of registered) yarnAssetRegistry.release(assetRef);
  }
}

async function pollJob(c, job) {
  if (!current(c) || c.job !== job) return;
  try {
    const snapshot = await fabricBakeJob(job.id);
    if (!current(c) || c.job !== job) return;
    job.snapshot = snapshot;
    if (snapshot.state === "done") await receiveResult(c, job, snapshot.result.fabricTextureBake);
    else if (snapshot.state === "failed") throw snapshot.error;
    else if (snapshot.state === "cancelled") { c.job = null; c.status = { key: "stopped" }; }
    else job.timer = setTimeout(() => pollJob(c, job), 1000);
  } catch (error) {
    if (current(c) && c.job === job) { c.job = null; c.error = error; }
  }
  refresh(c);
}

async function startJob(c) {
  if (c.job || !GLOBAL_STATE.localService.available || !validSize(c) || problems().length) return;
  const job = { id: null, startedAt: performance.now(), snapshot: null };
  const query = { wpc: Number(c.wpc), cpc: Number(c.cpc), source: c.source, pxPerMm: c.pxPerMm, sizing: c.sizing };
  c.job = job; c.error = null; c.status = null; refresh(c);
  try {
    const blob = await createProjectPackage({ ...getProjectData(), fabricTextureBake: null });
    if (!current(c) || c.job !== job) return;
    const result = await startFabricBake(blob, query);
    job.id = result.id;
    if (!current(c) || c.job !== job) { await cancelFabricBake(job.id); return; }
    await pollJob(c, job);
  } catch (error) {
    if (current(c) && c.job === job) { c.job = null; c.error = error; refresh(c); }
  }
}

function errorText(error) {
  const code = error?.code ?? "UNKNOWN_ERROR";
  const feeds = (error?.details?.feeds ?? []).map(({ feed }) => text("feed", { index: feed + 1 })).join(text("separator"));
  return text(ERRORS.includes(code) ? code : "error", { code, feeds });
}

function readme(bake, stale) {
  const { cell, geometrySummary: { W, H }, pxPerMm, faces } = bake;
  const density = cell.derived ?? cell;
  const size = cell.sizing === "yarnLength"
    ? `尺寸由主纱工艺纱长推出（横密 ${number(density.wpc)} 纵行/cm，纵密 ${number(density.cpc)} 横列/cm），不含氨纶回缩。`
    : `尺寸由输入的横密 ${number(cell.wpc)}、纵密 ${number(cell.cpc)} 算出（来源：${{ measured: "实测", processCard: "工艺卡推导", estimate: "估计" }[cell.source]}）。`;
  return `# CLO 两面贴图导入说明

每张图代表一个 ${number(W)} × ${number(H)} mm 的重复单元（横向 W，纵向 H），${pxPerMm} px/mm，${faces.technicalFace.width} × ${faces.technicalFace.height} px。导入时把一次纹理重复的宽、高设为这两个毫米数；正反面所有通道使用相同的尺寸、位置与方向。
${size}
${stale ? "注意：出图后项目已修改，这组贴图是修改前的结果。" : ""}

在 CLO 面料属性的材质设置里，Front 用 technicalFace；Back 先关闭 Use Same Material as Front，再用 technicalBack。

| CLO 材质属性 | Front | Back |
| --- | --- | --- |
| Base Color Map | technicalFace_baseColor.png | technicalBack_baseColor.png |
| Normal Map（OpenGL，+Y） | technicalFace_normal.png | technicalBack_normal.png |
| Displacement Map | technicalFace_height.png | technicalBack_height.png |
| Roughness Map（不反转） | technicalFace_roughness.png | technicalBack_roughness.png |
| Opacity Map（RGB 模式，不选 Alpha） | technicalFace_opacity.png | technicalBack_opacity.png |

Height 是 16 位灰度图，本面最低可见纱面为 0，最高为 65535，空隙为 0。Displacement 的 Amount 填下表的值，单位 mm；它是渲染起伏范围，不是实测厚度。

| 面 | 最低高度 mm | 最高高度 mm | Amount mm |
| --- | --- | --- | --- |
${FACES.map((face, index) => `| ${index ? "Back" : "Front"} | ${number(faces[face].heightRangeMm[0])} | ${number(faces[face].heightRangeMm[1])} | ${number(faces[face].displacementAmountMm)} |`).join("\n")}
`;
}

async function exportBake(c, preview) {
  const bake = GLOBAL_STATE.fabricTextureBake, name = GLOBAL_STATE.projectName || "fabric";
  if (!bake || c.job || c.exporting) return;
  c.exporting = true; refresh(c);
  const registry = yarnAssetRegistry.fork();
  try {
    checkSignature(c);
    const stale = await c.signaturePromise === true;
    const metadata = { ...bake, assets: Object.fromEntries(Object.entries(bake.assets).map(([key, { assetRef, ...asset }]) => [key, asset])),
      projectChangedSinceBake: stale };
    const files = {};
    for (const face of FACES) {
      for (const map of preview ? ["preview"] : ["baseColor", "normal", "height", "roughness", "opacity"]) {
        const asset = bake.assets[map === "preview" ? `preview_${face}` : `${face}_${map}`];
        files[`${face}_${map}.png`] = new Uint8Array(await (await registry.getBlob(asset.assetRef)).arrayBuffer());
      }
    }
    if (!preview) files["README.md"] = new TextEncoder().encode(readme(bake, stale));
    const bytes = await createFabricTextureZip(files, metadata, "metadata.json");
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
    download(url, `${name}-${preview ? "fabric-preview" : "clo-textures"}.zip`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { if (current(c)) c.error = error; }
  finally { registry.clear(); c.exporting = false; refresh(c); }
}

function segment(key, value, values, onChange) {
  return iosSegment({ id: `fabric-bake-${key}`, label: text(key), value,
    options: values.map(value => ({ value, label: typeof value === "number" ? String(value) : text(value) })), onChange });
}
function progressCard(job) {
  const snapshot = job.snapshot;
  const state = name => snapshot?.stages.find(stage => stage.name === name)?.state ?? "pending";
  const css = name => state(name) === "done" ? "complete" : state(name) === "running" ? "current" : "";
  return html`<div class="ios-progress" aria-label=${text("running")}>
    <h3>${text("running")}<span>${text("elapsed", { seconds: number((performance.now() - job.startedAt) / 1000, 0) })}</span></h3>
    <div class="ios-progress-track" aria-hidden="true">${STAGES.map(name => html`<span class=${css(name)}></span>`)}</div>
    <ol>${STAGES.map(name => html`<li class="ios-progress-step ${css(name)}" data-stage=${name} data-state=${state(name)}>
      <span aria-hidden="true">${state(name) === "done" ? glyph("check") : state(name) === "running" ? glyph("spinner") : nothing}</span>
      ${text(name)} ${name === "geometry" && snapshot?.geometryRun ? text("geometryRun", { index: snapshot.geometryRun.index, max: 6 }) : nothing}
      ${name === "bake" ? text("facesDone", { count: snapshot?.facesDone ?? (state(name) === "done" ? 2 : 0) }) : nothing}
    </li>`)}</ol>
  </div>`;
}

function technicalInformation(c, bake) {
  const generator = bake?.generator, geometry = bake?.geometrySummary, sizing = geometry?.sizing;
  const defaultProperties = (geometry?.yarns ?? []).flatMap(yarn => {
    const properties = [["tex", "linearDensity"], ["fiberDensity", "fiberDensity"], ["packingFraction", "packingFraction"]]
      .filter(([key]) => yarn.sources[key] !== "yarnLibrary.user").map(([, label]) => text(label));
    return properties.length ? [`${yarn.name}（${properties.join(text("separator"))}）`] : [];
  });
  return html`<div id="fabric-bake-details" class="ios-details" ?hidden=${!c.showTechnical}>
    ${bake ? html`<dl>
      <div><dt>${text("generatedAt")}</dt><dd>${bake.generatedAt}</dd></div>
      <div><dt>${text("blender")}</dt><dd>${generator.blenderVersion} · ${generator.device.type} / ${generator.device.backend}
        · ${text("cpuFallback")}: ${text(generator.deviceFallback ? "yes" : "no")}</dd></div>
      ${FACES.map(face => html`<div><dt>${text(face)}</dt><dd>${bake.faces[face].width} × ${bake.faces[face].height} px · ${bake.pxPerMm} ${text("pxPerMm")}
        · ${text("heightRange")}: ${bake.faces[face].heightRangeMm.map(value => number(value)).join(" / ")} mm
        · ${text("displacement")}: ${number(bake.faces[face].displacementAmountMm)} mm</dd></div>`)}
      <div><dt>${text("geometryQuality")}</dt><dd>ρseg ${number(geometry.rhoSeg)} / ρown ${number(geometry.rhoOwn)} / ${text("maxStrain")} ${number(geometry.maxSegmentStrain)}</dd></div>
      ${sizing ? html`<div><dt>${text("geometryRuns")}</dt><dd>${sizing.runs} · ${text("residualRange")}: ${percent(sizing.residualMin)} / ${percent(sizing.residualMax)}</dd></div>
        <div><dt>${text("excludes")}</dt><dd>${text("excludesText")}</dd></div>` : nothing}
      ${defaultProperties.length ? html`<div><dt>${text("defaultProperties")}</dt><dd>${defaultProperties.join(text("separator"))}</dd></div>` : nothing}
    </dl>` : nothing}
    ${c.signatureError ? html`<p>${text("staleUnknown")}</p>` : nothing}
    ${c.error ? html`<p>${text("errorCode")}: ${c.error.code ?? "UNKNOWN_ERROR"}</p><pre>${JSON.stringify(c.error.details ?? null, null, 2)}</pre>` : nothing}
  </div>`;
}

export function fabricTextureWorkbench() {
  if (!active()) return nothing;
  if (!controller || !current(controller)) resetController();
  observeState();
  const c = controller, bake = GLOBAL_STATE.fabricTextureBake, view = GLOBAL_STATE.fabricTextureView;
  if (GLOBAL_STATE.localService.available && !environmentRequested) {
    environmentRequested = true;
    fabricBakeEnvironment().then(result => { environment = result; }).catch(error => { c.error = error; })
      .finally(() => { if (active()) dispatch({}); });
  }
  checkSignature(c);
  const asset = bake?.assets[view.display === "preview" ? `preview_${view.face}` : `${view.face}_${view.map}`];
  loadPreview(c, asset?.assetRef);
  const setInput = (key, value) => { c[key] = value; refresh(c); };
  const setView = change => dispatch({ fabricTextureView: { ...view, ...change } });
  const missing = problems(), busy = Boolean(c.job), density = bake?.cell.sizing === "yarnLength" ? bake.cell.derived : bake?.cell;
  const status = c.error ? errorText(c.error) : busy ? text("running") : c.status ? text(c.status.key, c.status.values)
    : bake ? text("bakedAt", { time: bake.generatedAt }) : text("emptyTitle");
  return html`<section id="fabric-texture-workbench" class="ios-workbench" data-ui="ios"
    @keydown=${event => event.stopPropagation()} @keyup=${event => event.stopPropagation()}>
    <aside class="ios-sidebar">
      <header><h1 class="ios-title">${text("title")}<span class="ios-tag recompute">${text("experimental")}</span></h1><p class="ios-subtitle">${text("subtitle")}</p></header>
      <section><div class="ios-section-header"><h2>${text("size")}</h2><span class="ios-tag recompute">${text("recompute")}</span></div>
        <div class="ios-group recompute">
          <div class="ios-row ios-row-stack"><span>${text("sizing")}</span>${segment("sizing", c.sizing, ["yarnLength", "density"], value => setInput("sizing", value))}</div>
          ${["wpc", "cpc"].map(key => html`<label class="ios-row"><span>${text(c.sizing === "yarnLength" ? key === "wpc" ? "ratioWpc" : "ratioCpc" : key)}</span><span class="ios-row-value">
            <input id=${`fabric-bake-${key}`} class="ios-input" type="number" required min="0" max="200" step="any"
              .value=${live(String(c[key]))} @input=${event => setInput(key, event.target.value)}>${c.sizing === "yarnLength" ? nothing : html`<span class="ios-unit">${text(`${key}Unit`)}</span>`}</span></label>`)}
          <label class="ios-row"><span>${text("source")}</span><select class="ios-select" @change=${event => setInput("source", event.target.value)}>
            ${["measured", "processCard", "estimate"].map(source => html`<option value=${source} .selected=${live(source === c.source)}>${text(source)}</option>`)}</select></label>
          <div class="ios-row ios-row-stack"><div class="ios-row-head"><span>${text("resolution")}</span><span class="ios-unit">${text("pxPerMm")}</span></div>
            ${segment("resolution", c.pxPerMm, [400, 200], value => setInput("pxPerMm", value))}</div>
        </div><p class="ios-section-footer">${text(c.sizing === "yarnLength" ? "yarnLengthHelp" : "densityHelp")}</p>
      </section>
      <section><div class="ios-section-header"><h2>${text("local")}</h2></div><div class="ios-group"><div class="ios-row ios-row-stack">
        <span>${text("blender")}</span><small>${!GLOBAL_STATE.localService.available ? text("noService")
          : environment?.blender ? `${environment.blender.version} · ${environment.blender.path}` : text(environment ? "notFound" : "loading")}</small>
      </div></div></section>
      ${missing.length ? html`<div class="ios-warning"><p>${text("missingProperties")}</p><ul>${missing.map(yarn => html`<li>${text("missingYarn", {
        name: yarn.name ?? yarn.yarnId, missing: yarn.missing.map(key => text(key)).join(" / ") })}</li>`)}</ul></div>` : nothing}
      <div><button id="fabric-bake-start" class="ios-btn-primary ${busy ? "stop" : "recompute"}" type="button"
        ?disabled=${!busy && (!GLOBAL_STATE.localService.available || !validSize(c) || missing.length > 0)}
        @click=${() => busy ? stopJob(c) : startJob(c)}>${text(busy ? "stop" : "start")}</button><small class="ios-action-note">${text("duration")}</small></div>
    </aside>
    <div class="ios-detail">
      <div class="ios-toolbar view">
        ${segment("display", view.display, ["preview", "maps"], display => setView({ display }))}
        ${segment("face", view.face, FACES, face => setView({ face }))}
        ${view.display === "preview" ? segment("zoom", view.zoom, ["fit", "actual"], zoom => setView({ zoom }))
          : html`<label class="ios-repeat">${text("map")}<select class="ios-select" @change=${event => setView({ map: event.target.value })}>
              ${MAPS.map(map => html`<option value=${map} .selected=${live(map === view.map)}>${text(map)}</option>`)}</select></label>`}
      </div>
      <div class="ios-well" data-signature=${c.signatureError ? "unknown" : c.stale === null ? "pending" : c.stale ? "stale" : "current"}>
        ${c.imageUrl ? view.display === "preview"
          ? html`<div class="fabric-bake-image" data-zoom=${view.zoom}><img src=${c.imageUrl} alt=${text(view.face)}></div>`
          : html`<div class="fabric-bake-map"><div class="fabric-bake-tiles" role="img" aria-label=${`${text(view.face)} · ${text(view.map)}`}
              style=${`--tile-ratio: ${bake.faces[view.face].width / bake.faces[view.face].height}; background-image: url("${c.imageUrl}")`}></div></div>`
          : !bake && !busy ? html`<div class="ios-empty">${glyph("empty", 52)}<h2>${text("emptyTitle")}</h2><p>${text("emptyHelp")}</p></div>` : nothing}
        ${c.stale ? html`<div class="ios-notice"><span class="ios-dot warning"></span>${text("stale")}</div>` : nothing}
        ${busy ? progressCard(c.job) : nothing}
      </div>
      <section class="ios-results"><dl class="ios-stats">
        ${["wpc", "cpc"].map(key => html`<div class="ios-stat"><dt>${text(key)}</dt><dd>${number(density?.[key], 2)} <small>${text(`${key}Unit`)}</small></dd></div>`)}
        <div class="ios-stat"><dt>${text("cell")}</dt><dd>${number(bake?.geometrySummary.W)} × ${number(bake?.geometrySummary.H)} <small>mm</small></dd></div>
        ${bake?.cell.sizing === "yarnLength" && bake.cell.source === "measured" ? html`<div class="ios-stat" title=${text("deviation", {
          wpc: number(bake.cell.wpc, 2), cpc: number(bake.cell.cpc, 2), dw: percent(bake.geometrySummary.sizing.deviation.wpc), dc: percent(bake.geometrySummary.sizing.deviation.cpc) })}>
          <dt>${text("comparison")}</dt><dd>${percent(bake.geometrySummary.sizing.deviation.wpc)} / ${percent(bake.geometrySummary.sizing.deviation.cpc)}</dd></div>` : nothing}
      </dl><div class="ios-exports">${[false, true].map(preview => html`<button id=${preview ? "fabric-bake-export-preview" : "fabric-bake-export-clo"}
        type="button" class="ios-btn-capsule file" ?disabled=${!bake || busy || c.exporting} @click=${() => exportBake(c, preview)}>${text(preview ? "exportPreview" : "exportClo")}</button>`)}</div></section>
      <div class="ios-status"><span class="ios-status-main" role=${c.error ? "alert" : "status"}><span class="ios-dot ${c.error ? "error" : busy ? "busy" : bake ? "success" : "stopped"}"></span>${status}</span>
        <button class="ios-link" type="button" aria-expanded=${String(c.showTechnical)} aria-controls="fabric-bake-details"
          @click=${() => { c.showTechnical = !c.showTechnical; refresh(c); }}>${glyph("info")}${text("technical")}</button></div>
      ${technicalInformation(c, bake)}
    </div>
  </section>`;
}
