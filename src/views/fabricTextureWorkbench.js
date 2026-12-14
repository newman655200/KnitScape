import { html, nothing } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { ref } from "lit-html/directives/ref.js";
import { repeat } from "lit-html/directives/repeat.js";
import { GLOBAL_STATE, dispatch, StateMonitor } from "../state.js";
import { t } from "../i18n/index.js";
import { iosSegment } from "../ui/iosControls.js";
import { glyph } from "../ui/iosIcons.js";
import { getProjectData } from "../actions/exporters.js";
import { createProjectPackage } from "../actions/projectPackage.js";
import { fabricBakeEnvironment, startFabricBake, fabricBakeJob, cancelFabricBake, fabricBakeAsset, setBlenderPath } from "../actions/localServiceClient.js";
import { computeFabricBakeSignature, computeGreigeDensity, prepareFabricBakeParameters } from "../domain/fabricBakeInput.js";
import { yarnAssetRegistry } from "../yarnTexture/yarnAssetRegistry.js";
import { sourceImageHasAlpha } from "../fabricTexture/sourceImageAlpha.js";
import { normalizeYarnMaterial } from "../fabricTexture/yarnMaterial.js";
import { createFabricTextureZip } from "../fabricTexture/textureExport.js";
import { download } from "../utils.js";

import { FACES, number, fabricBakeExportFiles } from "../domain/fabricBakeExport.js";
const MAPS = ["baseColor", "normal", "height", "roughness", "ambientOcclusion", "opacity"];
const STAGES = ["geometry", "bake", "previewFace", "previewBack", "packaging"];
const ERRORS = ["BLENDER_NOT_FOUND", "YARN_PROPERTIES_MISSING", "YARN_LENGTH_MISSING", "UNSUPPORTED_STRUCTURE",
  "YARN_LENGTH_TOO_SHORT", "YARN_LENGTH_NOT_CONVERGED", "YARN_LENGTH_DENSITY_MISMATCH", "GEOMETRY_FAILED", "BAKE_IMAGE_TOO_LARGE", "BAKE_BUSY"];
const GREIGE_FIELDS = [
  { key: "needleCount", label: "needleCount", max: 100000, integer: true },
  { key: "widthIn", label: "widthIn", max: 400 },
  { key: "yardWeightG", label: "yardWeight", max: 10000 },
];
const WIDTH_OPTIONS = [["off", undefined], ["light", 1.15], ["medium", 1.25], ["strong", 1.35]];
const TOGGLE_OPTIONS = [["off", undefined], ["on", true]];
const text = (key, values) => t(`fabricBake.${key}`, GLOBAL_STATE.language, values);
const percent = value => Number.isFinite(value) ? `${value >= 0 ? "+" : ""}${(value * 100).toFixed(1)}%` : "—";
const active = () => GLOBAL_STATE.workbenchMode === "fabricTexture";
let controller, monitorRegistered = false, environment, wasActive = false;
const current = c => controller === c && c.generation === GLOBAL_STATE.projectGeneration;
const refresh = c => { if (current(c) && active()) dispatch({}); };
const bakeParameters = () => prepareFabricBakeParameters({ project: GLOBAL_STATE, size: { wpc: 1, cpc: 1, source: "estimate" } });

function readGreige(c) {
  if (c.sizing !== "greige") return null;
  const inputs = {};
  for (const { key, max, integer } of GREIGE_FIELDS) {
    const value = Number(c[key]);
    inputs[key] = value > 0 && value <= max && (!integer || Number.isInteger(value)) ? value : null;
  }
  return { inputs, ...computeGreigeDensity({ project: GLOBAL_STATE, ...inputs }) };
}

function validSize(c, greige) {
  if (greige) return !greige.missing.length && [greige.wpc, greige.cpc, greige.gsm].every(value => Number.isFinite(value) && value > 0);
  return [c.wpc, c.cpc].every(value => Number.isFinite(Number(value)) && Number(value) > 0 && Number(value) <= 200);
}

// The signature and the bake request use the same opaque sRGB value. Canvas
// silently retains its previous fillStyle for unsupported colors.
function normalizeFabricColor(input) {
  const value = input.trim();
  if (!value || !CSS.supports("color", value)) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  canvas.style.color = value;
  const color = canvas.style.color;
  if (!color || /\b(?:var|env|attr|currentcolor|light-dark|inherit|initial|revert|unset)\b/i.test(color)) return null;
  // Reject fractional alpha before 8-bit rounding can turn it into 255.
  const alpha = value.match(/(?:\/|(?:rgba?|hsla?)\([^(),]*,[^(),]*,[^(),]*,)\s*([+.\de-]+)(%)?\s*\)$/i);
  if (alpha && Number(alpha[1]) < (alpha[2] ? 100 : 1)) return null;
  const context = canvas.getContext("2d", { colorSpace: "srgb" });
  if (!context) return null;
  context.fillStyle = "transparent";
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const { data } = context.getImageData(0, 0, 1, 1);
  return data[3] === 255 ? "#" + [...data.slice(0, 3)].map(n => n.toString(16).padStart(2, "0")).join("") : null;
}

function resetController() {
  if (controller?.job) stopJob(controller);
  controller?.resizeObserver?.disconnect();
  const bake = GLOBAL_STATE.fabricTextureBake, greige = bake?.cell.greige;
  const appearance = { ...bake?.appearance };
  // Legacy per-yarn tint remains in the saved result, never in new page inputs.
  delete appearance.tint;
  const colorInput = appearance.fabricColor ?? "#3d5a88";
  controller = { generation: GLOBAL_STATE.projectGeneration,
    wpc: bake?.cell.wpc ?? 22.6, cpc: bake?.cell.cpc ?? 44.5, source: bake?.cell.source ?? "processCard",
    needleCount: greige?.needleCount ?? GLOBAL_STATE.knittabilitySettings?.machine?.needleCount ?? "",
    widthIn: greige?.widthIn ?? "", yardWeightG: greige?.yardWeightG ?? "",
    sizing: greige ? "greige" : bake ? bake.cell.sizing ?? "density" : "yarnLength", pxPerMm: bake?.pxPerMm ?? 400,
    appearance, colorInput, pickerColor: colorInput, hairLabels: new Map(),
    job: null, status: null, error: null, failure: null, showTechnical: false, showSizeHelp: false, exporting: false,
    editingPath: false, path: "", pathError: null, pathBusy: false, viewport: null, viewWidth: 0, viewHeight: 0,
    signatureSequence: 0, signatureInputs: null, stale: null, signatureError: false,
    imageRef: null, imageUrl: null };
  const c = controller;
  c.mountViewport = element => {
    c.resizeObserver?.disconnect();
    c.viewport = element;
    if (!element) return;
    c.resizeObserver = new ResizeObserver(() => {
      if (c.viewWidth === element.clientWidth && c.viewHeight === element.clientHeight) return;
      c.viewWidth = element.clientWidth; c.viewHeight = element.clientHeight; refresh(c);
    });
    c.resizeObserver.observe(element);
  };
}

function observeState() {
  if (monitorRegistered) return;
  monitorRegistered = true;
  StateMonitor.register([() => ({ syncState() {
    if (controller && !current(controller)) resetController();
    if (active() && !wasActive && environment?.state === "error") environment = null;
    wasActive = active();
  } })]);
}

async function readEnvironment() {
  const pending = { state: "loading" };
  environment = pending;
  if (active()) dispatch({});
  try {
    const result = await fabricBakeEnvironment();
    if (environment === pending) environment = { ...result, state: "ok" };
  } catch (error) {
    if (environment === pending) environment = { state: "error", error };
  } finally { if (active()) dispatch({}); }
}

async function saveBlenderPath(c) {
  if (c.pathBusy) return;
  c.pathBusy = true; c.pathError = null; refresh(c);
  try {
    const result = await setBlenderPath(c.path);
    environment = { ...result, state: "ok" };
    c.editingPath = false;
  } catch (error) { c.pathError = error; }
  finally { c.pathBusy = false; refresh(c); }
}

function imageGeometry(c, bake = GLOBAL_STATE.fabricTextureBake, view = GLOBAL_STATE.fabricTextureView) {
  const preview = bake?.generator.preview;
  const width = view.display === "preview" ? preview?.width ?? 1 : (bake?.faces[view.face].width ?? 1) * 3;
  const height = view.display === "preview" ? preview?.height ?? 1 : (bake?.faces[view.face].height ?? 1) * 3;
  const zoom = view.zoom === "fit" ? Math.min((c.viewWidth || 1) / width, (c.viewHeight || 1) / height) : view.zoom;
  return { width, height, zoom };
}

function zoomImage(c, zoom, event) {
  const element = c.viewport;
  if (!element) return;
  const before = imageGeometry(c), rect = element.getBoundingClientRect();
  const rendered = element.querySelector("img, .fabric-bake-tiles").getBoundingClientRect();
  if (!rendered.width || !rendered.height) return;
  const x = event ? event.clientX - rect.left : element.clientWidth / 2;
  const y = event ? event.clientY - rect.top : element.clientHeight / 2;
  // Multiple wheel events may arrive before the queued render updates the image.
  const imageX = (rect.left + x - rendered.left) * before.width / rendered.width;
  const imageY = (rect.top + y - rendered.top) * before.height / rendered.height;
  dispatch({ fabricTextureView: { ...GLOBAL_STATE.fabricTextureView, zoom: zoom === "fit" ? zoom : Math.max(0.1, Math.min(8, zoom)) } });
  cancelAnimationFrame(c.zoomFrame);
  c.zoomFrame = requestAnimationFrame(() => {
    if (!current(c) || c.viewport !== element) return;
    const after = imageGeometry(c);
    element.scrollLeft = imageX * after.zoom + Math.max(0, element.clientWidth - after.width * after.zoom) / 2 - x;
    element.scrollTop = imageY * after.zoom + Math.max(0, element.clientHeight - after.height * after.zoom) / 2 - y;
  });
}

function beginPan(c, event) {
  const element = c.viewport;
  if (event.button !== 0 || (element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight)) return;
  event.preventDefault(); element.setPointerCapture(event.pointerId);
  c.pan = { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop };
}

function panImage(c, event) {
  if (!c.pan) return;
  c.viewport.scrollLeft = c.pan.left + c.pan.x - event.clientX;
  c.viewport.scrollTop = c.pan.top + c.pan.y - event.clientY;
}

function checkSignature(c, greige = readGreige(c)) {
  const bake = GLOBAL_STATE.fabricTextureBake;
  const inputs = [GLOBAL_STATE.singleJerseyCamProgram, GLOBAL_STATE.needleArrangement, GLOBAL_STATE.yarnLibrary,
    bake, c.wpc, c.cpc, c.sizing, c.pxPerMm, c.needleCount, c.widthIn, c.yardWeightG,
    c.appearance.coreWidth, c.appearance.hairBand, c.appearance.fabricColor];
  if (c.signatureInputs?.every((value, index) => value === inputs[index])) return;
  c.signatureInputs = inputs;
  const sequence = ++c.signatureSequence;
  c.stale = null; c.signatureError = false;
  if (!bake) return;
  if (c.appearance.fabricColor === null) {
    c.stale = true;
    c.signaturePromise = Promise.resolve(true);
    return;
  }
  const useInputs = greige !== null || validSize(c, greige);
  const size = greige ? { wpc: greige.wpc, cpc: greige.cpc, greige: greige.inputs }
    : useInputs ? { wpc: Number(c.wpc), cpc: Number(c.cpc), sizing: c.sizing } : bake.cell;
  c.signaturePromise = computeFabricBakeSignature({ project: getProjectData(), registry: yarnAssetRegistry,
    size, pxPerMm: useInputs ? c.pxPerMm : bake.pxPerMm, appearance: c.appearance }).then(signature => {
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
      fabricTextureView: { ...GLOBAL_STATE.fabricTextureView, display: "preview", face: "technicalFace", zoom: "fit" } });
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
    else if (snapshot.state === "failed") { c.failure = snapshot.error; throw snapshot.error; }
    else if (snapshot.state === "cancelled") { c.job = null; c.status = { key: "stopped" }; }
    else job.timer = setTimeout(() => pollJob(c, job), 1000);
  } catch (error) {
    if (current(c) && c.job === job) { c.job = null; c.error = error; }
  }
  refresh(c);
}

async function startJob(c) {
  const greige = readGreige(c);
  if (c.job || !GLOBAL_STATE.localService.available || !validSize(c, greige) ||
    c.appearance.fabricColor === null || bakeParameters().problems.length) return;
  const job = { id: null, startedAt: performance.now(), snapshot: null };
  const dimensions = greige ? greige.inputs : { wpc: Number(c.wpc), cpc: Number(c.cpc) };
  const query = { ...dimensions, source: c.source, pxPerMm: c.pxPerMm, sizing: c.sizing, appearance: c.appearance };
  c.job = job; c.error = null; c.failure = null; c.status = null; refresh(c);
  try {
    const blob = await createProjectPackage({ ...getProjectData(), fabricTextureBake: null });
    if (!current(c) || c.job !== job) return;
    const result = await startFabricBake(blob, query);
    job.id = result.id;
    if (!current(c) || c.job !== job) { await cancelFabricBake(job.id); return; }
    await pollJob(c, job);
  } catch (error) {
    if (current(c) && c.job === job) { c.job = null; c.error = error; c.failure = error; refresh(c); }
  }
}

function errorText(error) {
  const code = error?.code ?? "UNKNOWN_ERROR";
  const feeds = (error?.details?.feeds ?? []).map(({ feed }) => text("feed", { index: feed + 1 })).join(text("separator"));
  return text(ERRORS.includes(code) ? code : "error", { code, feeds });
}

async function exportBake(c, preview) {
  const bake = GLOBAL_STATE.fabricTextureBake, name = GLOBAL_STATE.projectName || "fabric";
  if (!bake || c.job || c.exporting) return;
  c.exporting = true; refresh(c);
  const registry = yarnAssetRegistry.fork();
  try {
    checkSignature(c);
    const stale = await c.signaturePromise === true;
    const { files, metadata } = await fabricBakeExportFiles(bake,
      async assetRef => new Uint8Array(await (await registry.getBlob(assetRef)).arrayBuffer()), { preview, stale });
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

function greigeFields(c, greige, setInput) {
  const names = new Map(GLOBAL_STATE.yarnLibrary.map(yarn => [String(yarn.id), yarn.name]));
  const feeds = greige.missing.map(({ feed, yarnId }) =>
    [text("feed", { index: feed + 1 }), names.get(yarnId) ?? yarnId].filter(Boolean).join(" ")).join(text("separator"));
  return html`
    ${GREIGE_FIELDS.map(({ key, label, max, integer }) => html`<label class="ios-row"><span>${text(label)}</span><span class="ios-row-value">
      <input id=${`fabric-bake-${key}`} class="ios-input" type="number" required min=${integer ? 1 : 0} max=${max} step=${integer ? 1 : "any"}
        .value=${live(String(c[key]))} @input=${event => setInput(key, event.target.value)}>
      ${integer ? nothing : html`<span class="ios-unit">${text(`${label}Unit`)}</span>`}</span></label>`)}
    <div class="ios-row ios-row-stack">
      ${(feeds ? ["wpc", "gsm"] : ["wpc", "cpc", "gsm"]).map(key => html`<div class="ios-row-head">
        <span>${text(key)}</span><span class="ios-row-value"><output id=${`fabric-bake-greige-${key}`}>${number(greige[key], key === "gsm" ? 1 : 2)}</output>
          <span class="ios-unit">${text(`${key}Unit`)}</span></span></div>`)}
      ${feeds ? html`<span id="fabric-bake-greigeMissing" class="ios-row-notice" role="alert">${text("greigeMissing", { feeds })}</span>` : nothing}
    </div>
    ${greige.massShare ? html`<div class="ios-row ios-row-stack" id="fabric-bake-massShare"><span>${text("massShare")}</span>
      ${Object.entries(greige.massShare).sort((a, b) => b[1] - a[1]).map(([id, share]) => html`<div class="ios-row-head">
        <span>${names.get(id) ?? id}</span><output class="ios-row-value">${number(share * 100, 1)}%</output></div>`)}
    </div>` : nothing}`;
}

async function hasHairBand(assetRef) {
  const blob = await yarnAssetRegistry.getBlob(assetRef);
  if (!sourceImageHasAlpha(new Uint8Array(await blob.arrayBuffer()))) return false;
  const bitmap = await createImageBitmap(blob);
  try {
    const { width, height } = bitmap;
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    // Only the alpha bands are used here. Their ratio is independent of both lengths.
    const { rho } = normalizeYarnMaterial({ baseColor: { width, height, channels: 4, data } },
      { diameterMm: 1, lengthMm: 1 });
    return rho >= 1.05;
  } finally { bitmap.close(); }
}

function hairLabel(c, pbr) {
  const ref = pbr?.baseColor?.assetRef;
  if (!ref) return text(Object.values(pbr ?? {}).some(map => map?.assetRef) ? "withoutHairBand" : "noPbr");
  if (!c.hairLabels.has(ref)) {
    c.hairLabels.set(ref, "loading");
    hasHairBand(ref).then(available => {
      c.hairLabels.set(ref, available ? "withHairBand" : "withoutHairBand");
    }).catch(() => c.hairLabels.set(ref, "hairBandUnknown")).finally(() => refresh(c));
  }
  return text(c.hairLabels.get(ref));
}

function appearanceCard(c, materialColors, setInput) {
  const yarns = GLOBAL_STATE.yarnLibrary.filter(yarn => Object.hasOwn(materialColors, yarn.id));
  // Absent = off, null = editing an invalid color, otherwise canonical #rrggbb.
  const { fabricColor } = c.appearance;
  const invalid = fabricColor === null;
  function change(key, value) {
    const next = { ...c.appearance };
    if (value === undefined) delete next[key]; else next[key] = value;
    setInput("appearance", next);
  }
  function control(key, choices, value = c.appearance[key]) {
    return iosSegment({ id: `fabric-bake-${key}`, label: text(key), value,
      options: choices.map(([label, value]) => ({ label: text(label), value })),
      onChange: value => change(key, key === "fabricColor" && value ? normalizeFabricColor(c.colorInput) : value) });
  }
  function previewColor(event) {
    // Only the picker's change event commits the color to the bake signature.
    c.pickerColor = event.currentTarget.value;
    c.colorInput = c.pickerColor;
    refresh(c);
  }
  function editColor(event) {
    const input = event.currentTarget, color = normalizeFabricColor(input.value);
    if (color) c.pickerColor = color;
    c.colorInput = event.type === "change" && color ? color : input.value;
    change("fabricColor", color);
  }
  return html`<section id="fabric-bake-appearance">
    <div class="ios-section-header"><h2>${text("appearance")}</h2></div>
    <div class="ios-group recompute">
      <div class="ios-row ios-row-stack"><span>${text("coreWidth")}</span>${control("coreWidth", WIDTH_OPTIONS)}</div>
      <div class="ios-row"><span>${text("hairBand")}</span>${control("hairBand", TOGGLE_OPTIONS)}</div>
      <div class="ios-row"><span>${text("fabricColor")}</span>
        ${control("fabricColor", TOGGLE_OPTIONS, fabricColor === undefined ? undefined : true)}</div>
      ${fabricColor === undefined ? nothing : html`<div class="ios-row ios-row-stack">
        <div class="ios-row-head">
          <input id="fabric-bake-fabricColor-picker" class="ios-library-color-dot" type="color"
            aria-label=${text("fabricColor")} .value=${live(c.pickerColor)}
            @input=${previewColor} @change=${editColor}>
          <input id="fabric-bake-fabricColor-input" class="ios-input" type="text" required
            aria-label=${text("fabricColor")} aria-invalid=${String(invalid)} .value=${live(c.colorInput)}
            ${ref(input => input?.setCustomValidity(invalid ? text("fabricColorInvalid") : ""))}
            @input=${editColor} @change=${editColor}>
        </div>
        ${invalid ? html`<small class="ios-row-notice" role="alert">${text("fabricColorInvalid")}</small>` : nothing}
      </div>`}
      ${repeat(yarns, yarn => yarn.id, yarn => html`<div class="ios-row fabric-bake-yarn" data-yarn-id=${yarn.id}>
        <span>${yarn.name}</span><small>${hairLabel(c, yarn.pbr)}</small>
      </div>`)}
    </div>
    <p class="ios-section-footer">${text("appearanceHelp")}</p>
  </section>`;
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
      ${c.stale !== null && !c.signatureError ? html`<div><dt>${text("structure")}</dt><dd>${c.stale ? text("structureChanged") : text("structureValue", {
        arrangement: GLOBAL_STATE.needleArrangement.join(""), tracks: GLOBAL_STATE.singleJerseyCamProgram.tracks.map((track, index) => `${index + 1} ${track.join("")}`).join(" / ") })}</dd></div>` : nothing}
      <div><dt>${text("generatedAt")}</dt><dd>${bake.generatedAt}</dd></div>
      <div><dt>${text("blender")}</dt><dd>${generator.blenderVersion} · ${generator.device.type} / ${generator.device.backend}
        · ${text("cpuFallback")}: ${text(generator.deviceFallback ? "yes" : "no")}</dd></div>
      ${FACES.map(face => html`<div><dt>${text(face)}</dt><dd>${bake.faces[face].width} × ${bake.faces[face].height} px · ${bake.pxPerMm} ${text("pxPerMm")}
        · ${text("heightRange")}: ${bake.faces[face].heightRangeMm.map(value => number(value)).join(" / ")} mm
        · ${text("displacement")}: ${number(bake.faces[face].displacementAmountMm)} mm</dd></div>`)}
      <div><dt>${text("geometryQuality")}</dt><dd>ρseg ${number(geometry.rhoSeg)} / ρown ${number(geometry.rhoOwn)} / ${text("maxStrain")} ${number(geometry.maxSegmentStrain)}</dd></div>
      ${sizing ? html`<div><dt>${text("geometryRuns")}</dt><dd>${sizing.runs} · ${text("residualRange")}: ${percent(sizing.residualMin)} / ${percent(sizing.residualMax)}</dd></div>` : nothing}
      ${sizing && !bake.cell.greige ? html`<div><dt>${text("excludes")}</dt><dd>${text("excludesText")}</dd></div>` : nothing}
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
  if (GLOBAL_STATE.localService.available && !environment) readEnvironment();
  const greige = readGreige(c);
  checkSignature(c, greige);
  const asset = bake?.assets[view.display === "preview" ? `preview_${view.face}` : `${view.face}_${view.map}`];
  loadPreview(c, asset?.assetRef);
  const setInput = (key, value) => { c[key] = value; c.failure = null; c.error = null; refresh(c); };
  const setView = change => dispatch({ fabricTextureView: { ...view, ...change } });
  const image = imageGeometry(c, bake, view);
  const { problems: missing, materialColors } = bakeParameters();
  const busy = Boolean(c.job), density = bake?.cell.sizing === "yarnLength" ? bake.cell.derived : bake?.cell;
  const status = c.error ? errorText(c.error) : busy ? text("running") : c.status ? text(c.status.key, c.status.values)
    : bake ? text("bakedAt", { time: bake.generatedAt }) : text("emptyTitle");
  return html`<section id="fabric-texture-workbench" class="ios-workbench" data-ui="ios"
    @keydown=${event => event.stopPropagation()} @keyup=${event => event.stopPropagation()}>
    <aside class="ios-sidebar">
      <header><h1 class="ios-title">${text("title")}<span class="ios-tag recompute">${text("experimental")}</span></h1><p class="ios-subtitle">${text("subtitle")}</p></header>
      <section><div class="ios-section-header"><h2>${text("size")}</h2>
        <button id="fabric-bake-size-help" class="ios-link" type="button" aria-expanded=${String(c.showSizeHelp)}
          @click=${() => { c.showSizeHelp = !c.showSizeHelp; refresh(c); }}>${glyph("info")}${text("sizeHelpButton")}</button>
        <span class="ios-tag recompute">${text("recompute")}</span></div>
        <div class="ios-group recompute">
          <div class="ios-row ios-row-stack"><span>${text("sizing")}</span>${segment("sizing", c.sizing, ["yarnLength", "density", "greige"], value => setInput("sizing", value))}</div>
          ${greige ? greigeFields(c, greige, setInput) : ["wpc", "cpc"].map(key => html`<label class="ios-row"><span>${text(c.sizing === "yarnLength" ? key === "wpc" ? "ratioWpc" : "ratioCpc" : key)}</span><span class="ios-row-value">
            <input id=${`fabric-bake-${key}`} class="ios-input" type="number" required min="0" max="200" step="any"
              .value=${live(String(c[key]))} @input=${event => setInput(key, event.target.value)}>${c.sizing === "yarnLength" ? nothing : html`<span class="ios-unit">${text(`${key}Unit`)}</span>`}</span></label>`)}
          <label class="ios-row"><span>${text("source")}</span><select class="ios-select" @change=${event => setInput("source", event.target.value)}>
            ${["measured", "processCard", "estimate"].map(source => html`<option value=${source} .selected=${live(source === c.source)}>${text(source)}</option>`)}</select></label>
          <div class="ios-row ios-row-stack"><div class="ios-row-head"><span>${text("resolution")}</span><span class="ios-unit">${text("pxPerMm")}</span></div>
            ${segment("resolution", c.pxPerMm, [400, 200], value => setInput("pxPerMm", value))}</div>
        </div><p class="ios-section-footer">${text(`${c.sizing}Help`)}</p>
        ${c.showSizeHelp ? html`<div id="fabric-bake-size-help-text" class="ios-section-footer">${[1, 2, 3, 4].map(index => html`<p>${text(`sizeHelp${index}`)}</p>`)}</div>` : nothing}
      </section>
      ${appearanceCard(c, materialColors, setInput)}
      <section><div class="ios-section-header"><h2>${text("local")}</h2></div><div class="ios-group"><div class="ios-row ios-row-stack">
        <div class="ios-row-head"><span>${text("blender")}</span>
          <button id="fabric-bake-set-path" class="ios-link" type="button" ?disabled=${!GLOBAL_STATE.localService.available || c.pathBusy}
            @click=${() => { c.editingPath = true; c.path = environment?.configuredPath ?? environment?.blender?.path ?? ""; c.pathError = null; refresh(c); }}>${text("setBlenderPath")}</button></div>
        <small id="fabric-bake-environment">${!GLOBAL_STATE.localService.available ? text("noService")
          : environment?.state === "error" ? text("environmentFailed", { code: environment.error.code ?? "UNKNOWN_ERROR" })
          : environment?.state !== "ok" ? text("loading") : environment.blender ? `${environment.blender.version} · ${environment.blender.path}` : text("notFound")}</small>
        ${environment?.state === "error" ? html`<button class="ios-link" type="button" @click=${readEnvironment}>${text("retry")}</button>` : nothing}
        ${c.editingPath ? html`<input id="fabric-bake-blender-path" class="ios-input fabric-bake-blender-path" type="text"
          .value=${live(c.path)} placeholder=${text("blenderPathPlaceholder")} ?disabled=${c.pathBusy}
          @input=${event => { c.path = event.target.value; c.pathError = null; refresh(c); }}>
          ${c.pathError ? html`<small class="fabric-bake-path-error" role="alert">${text("blenderPathInvalid", { reason: c.pathError.details?.reason ?? c.pathError.code ?? c.pathError.message })}</small>` : nothing}
          <div class="ios-row-head"><button id="fabric-bake-path-save" class="ios-link" type="button" ?disabled=${c.pathBusy}
            @click=${() => saveBlenderPath(c)}>${text("blenderPathSave")}</button>
          <button class="ios-link" type="button" ?disabled=${c.pathBusy} @click=${() => { c.editingPath = false; refresh(c); }}>${text("blenderPathCancel")}</button></div>` : nothing}
      </div></div></section>
      ${missing.length ? html`<div class="ios-warning"><p>${text("missingProperties")}</p><ul>${missing.map(yarn => html`<li>${text("missingYarn", {
        name: yarn.name ?? yarn.yarnId, missing: yarn.missing.map(key => text(key)).join(" / ") })}</li>`)}</ul></div>` : nothing}
      <div><button id="fabric-bake-start" class="ios-btn-primary ${busy ? "stop" : "recompute"}" type="button"
        ?disabled=${!busy && (!GLOBAL_STATE.localService.available || !validSize(c, greige) || c.appearance.fabricColor === null || missing.length > 0)}
        @click=${() => busy ? stopJob(c) : startJob(c)}>${text(busy ? "stop" : "start")}</button><small class="ios-action-note">${text("duration")}</small></div>
    </aside>
    <div class="ios-detail">
      <div class="ios-toolbar view">
        ${segment("display", view.display, ["preview", "maps"], display => setView({ display }))}
        ${segment("face", view.face, FACES, face => setView({ face }))}
        ${view.display === "maps" ? html`<label class="ios-repeat">${text("map")}<select class="ios-select" @change=${event => setView({ map: event.target.value })}>
          ${MAPS.map(map => html`<option value=${map} .selected=${live(map === view.map)}>${text(map)}</option>`)}</select></label>` : nothing}
        <div class="fabric-bake-zoom">${[["zoomOut", image.zoom / 1.25], ["zoomFit", "fit"], ["zoomActual", 1], ["zoomIn", image.zoom * 1.25]].map(([key, zoom]) => html`
          <button id=${`fabric-bake-${key}`} type="button" class="ios-btn-capsule view" ?disabled=${!c.imageUrl}
            @click=${() => zoomImage(c, zoom)}>${text(key)}</button>`)}<output id="fabric-bake-zoom-level">${text("zoomLevel", { percent: number(image.zoom * 100, 0) })}</output></div>
      </div>
      <div class="ios-well" data-signature=${c.signatureError ? "unknown" : c.stale === null ? "pending" : c.stale ? "stale" : "current"}>
        ${c.imageUrl ? html`<div class=${view.display === "preview" ? "fabric-bake-image" : "fabric-bake-map"} ${ref(c.mountViewport)}
          @wheel=${{ handleEvent(event) { event.preventDefault(); if (event.deltaY) zoomImage(c, imageGeometry(c).zoom * (event.deltaY < 0 ? 1.25 : 1 / 1.25), event); }, passive: false }}
          @pointerdown=${event => beginPan(c, event)} @pointermove=${event => panImage(c, event)}
          @pointerup=${() => { c.pan = null; }} @pointercancel=${() => { c.pan = null; }}
          @dblclick=${event => zoomImage(c, GLOBAL_STATE.fabricTextureView.zoom === "fit" ? 1 : "fit", event)}>
          <div class="fabric-bake-canvas" style=${`width:${Math.max(c.viewWidth, image.width * image.zoom)}px;height:${Math.max(c.viewHeight, image.height * image.zoom)}px`}>
            ${view.display === "preview" ? html`<img src=${c.imageUrl} alt=${text(view.face)} draggable="false" style=${`width:${image.width * image.zoom}px;height:${image.height * image.zoom}px`}>`
              : html`<div class="fabric-bake-tiles" role="img" aria-label=${`${text(view.face)} · ${text(view.map)}`}
                style=${`width:${image.width * image.zoom}px;height:${image.height * image.zoom}px;background-image:url("${c.imageUrl}")`}></div>`}
          </div></div>` : !bake && !busy ? html`<div class="ios-empty">${glyph("empty", 52)}<h2>${text("emptyTitle")}</h2><p>${text("emptyHelp")}</p></div>` : nothing}
        <div class="fabric-bake-notices">
          ${c.stale ? html`<div class="ios-notice"><span class="ios-dot warning"></span>${text("stale")}</div>` : nothing}
          ${c.failure && !busy ? html`<div class="ios-notice fabric-bake-failure" role="alert"><strong>${text("failedTitle")}</strong><span>${errorText(c.failure)}</span>
            ${["YARN_LENGTH_NOT_CONVERGED", "YARN_LENGTH_TOO_SHORT", "YARN_LENGTH_DENSITY_MISMATCH", "YARN_LENGTH_MISSING", "GEOMETRY_FAILED", "BLENDER_NOT_FOUND"].includes(c.failure.code)
              ? html`<span>${text(`hint.${c.failure.code}`)}</span>` : nothing}</div>` : nothing}
        </div>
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
