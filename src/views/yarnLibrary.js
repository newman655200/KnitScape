import { html } from "lit-html";
import { repeat } from "lit-html/directives/repeat.js";
import { GLOBAL_STATE, dispatch } from "../state.js";
import { YARN_CATEGORIES, queryYarnLibrary } from "../domain/yarnLibrary.js";
import { resolveYarnPhysicalProperties } from "../domain/yarnPhysicalProperties.js";
import { addYarnAsset, updateYarnAsset, deleteYarnAsset,
  selectYarnForAssignment, getYarnPbr, importYarnPbr, clearYarnPbr,
  setYarnPbrPhysicalRepeatLength, updateYarnAssetColor, updateYarnPhysicalProperty } from "../actions/yarnLibrary.js";
import { normalizeSingleJerseyCamProgram } from "../actions/singleJerseyCamProgram.js";
import { normalizeYarnPlies, resolveYarnMaterial, FIXED_PREVIEW_YARN_PLIES, FIXED_PREVIEW_YARN_PALETTE } from "../domain/yarnMaterial.js";
import { YARN_PBR_MAP_KEYS } from "../yarnTexture/yarnScanTexture.js";
import { iosDialog, iosMenu, iosSegment } from "../ui/iosControls.js";
import { glyph, iconTile } from "../ui/iosIcons.js";
import { t } from "../i18n/index.js";

// Library selection is view state. Assignment remains the existing pendingYarnId.
let selectedYarnId = null;
let selectionGeneration = null;
let deleteYarnId = null;
let deleteTrigger = null;
const stopKeys = event => event.stopPropagation();
const sameId = (left, right) => String(left) === String(right);
const physicalFocus = new WeakMap();
const physicalErrors = new Map();
const physicalUnits = new Map();

// Both Classic's Feed table and PBR reveal the same selected library detail.
export function openYarnLibraryForAsset(id = null) {
  if (selectionGeneration !== GLOBAL_STATE.projectGeneration) {
    physicalErrors.clear(); physicalUnits.clear();
  }
  const asset = GLOBAL_STATE.yarnLibrary.find(yarn => id !== null && sameId(yarn.id, id));
  selectedYarnId = asset?.id ?? null;
  selectionGeneration = GLOBAL_STATE.projectGeneration;
  dispatch({ workbenchMode: "classic2d", workspaceMode: "yarns",
    yarnLibraryQuery: { ...GLOBAL_STATE.yarnLibraryQuery, search: "", category: "ALL" } });
}

function changeQuery(field, value) {
  dispatch({ yarnLibraryQuery: { ...GLOBAL_STATE.yarnLibraryQuery, [field]: value }, yarnLibraryError: null });
}

function addDefaultYarn() {
  const { language, yarnLibrary } = GLOBAL_STATE;
  const names = new Set(yarnLibrary.map(asset => asset.name));
  let name = t("yarnLibrary.newName", language);
  for (let number = 2; names.has(name); number++) name = t("yarnLibrary.newNameNumbered", language, { number });
  openYarnLibraryForAsset(addYarnAsset(name, "OTHER"));
}

function yarnColor(asset) {
  return resolveYarnMaterial({ yarnAsset: asset,
    legacyContext: normalizeYarnPlies(FIXED_PREVIEW_YARN_PLIES, FIXED_PREVIEW_YARN_PALETTE)[0] }).color;
}

function yarnSwatch(asset, large = false) {
  const preview = asset.pbr?.baseColor && asset.pbr.previewDataUrl;
  return html`<span class="ios-library-swatch ${large ? "ios-library-swatch-large" : ""}"
    style=${`--yarn-color:${yarnColor(asset)}`} aria-hidden="true">
    ${preview ? html`<img src=${preview} alt="" />` : null}</span>`;
}

// This summarizes existing Feed assignments only; it does not interpret Cam actions.
function yarnUsage(id, feeds) {
  const slots = new Map();
  const usedFeeds = new Set();
  feeds.forEach((feed, feedIndex) => (feed.yarns ?? []).forEach((yarn, yarnIndex) => {
    if (!sameId(yarn.yarnId, id)) return;
    usedFeeds.add(feedIndex + 1);
    if (!slots.has(yarnIndex)) slots.set(yarnIndex, []);
    slots.get(yarnIndex).push(feedIndex + 1);
  }));
  return { feeds: [...usedFeeds].sort((a, b) => a - b), slots: [...slots].sort(([a], [b]) => a - b) };
}

function feedRanges(feeds, language) {
  const ranges = [];
  for (let index = 0; index < feeds.length; index++) {
    const start = feeds[index];
    while (feeds[index + 1] === feeds[index] + 1) index++;
    ranges.push(start === feeds[index] ? String(start) : `${start}–${feeds[index]}`);
  }
  return ranges.join(t("yarnLibrary.feedSeparator", language));
}

function usageLabel(usage, language, detailed = false) {
  return usage.feeds.length ? t(detailed ? "yarnLibrary.usedAtFeeds" : "yarnLibrary.inUseFeeds", language,
    { count: usage.feeds.length, feeds: feedRanges(usage.feeds, language) }) : t("yarnLibrary.unused", language);
}

async function importPbr(event, id) {
  const input = event.currentTarget;
  if (!input.files?.length) return;
  try {
    await importYarnPbr(id, Array.from(input.files));
  } catch (error) {
    const key = error.code === "PBR_AMBIGUOUS_FILES" ? "pbrAmbiguous"
      : error.code === "PBR_UNRECOGNIZED_FILES" ? "pbrUnrecognized" : "pbrImportFailed";
    dispatch({ yarnLibraryError: key });
  } finally { input.value = ""; }
}

function yarnPbrControls(id, language) {
  const pbr = getYarnPbr(id);
  const maps = pbr ? YARN_PBR_MAP_KEYS.filter(key => pbr[key]?.fileName) : [];
  return html`<div class="ios-row ios-row-stack ios-yarn-pbr-controls">
    <div class="ios-row-head">
      <span class="ios-row-label">${iconTile("b_yarn")}${t("yarnLibrary.pbrMaps", language)}</span>
      <div class="ios-library-pbr-actions">
        <button id="yarn-library-pbr-import" class="ios-btn-capsule quick" type="button" @click=${event =>
          event.currentTarget.closest(".ios-yarn-pbr-controls").querySelector('input[type="file"]').click()}>
          ${t(pbr ? "yarnLibrary.pbrReplace" : "yarnLibrary.pbrImport", language)}</button>
        ${pbr ? html`<button id="yarn-library-pbr-clear" class="ios-btn-capsule stop" type="button"
          @click=${() => clearYarnPbr(id)}>${t("yarnLibrary.pbrClear", language)}</button>` : null}
      </div>
    </div>
    <input id="yarn-library-pbr-files" type="file" hidden multiple accept="image/png,image/jpeg,image/webp"
      aria-label=${t("yarnLibrary.pbrImport", language)} @change=${event => importPbr(event, id)} />
    ${pbr?.baseColor && pbr.previewDataUrl ? html`<figure class="ios-library-map-preview">
      <img src=${pbr.previewDataUrl} alt=${t("yarnLibrary.map.baseColor", language)} width="64" height="64" />
      <figcaption>${t("yarnLibrary.map.baseColor", language)}</figcaption></figure>` : null}
    ${maps.length ? html`<ul class="ios-yarn-pbr-maps">${maps.map(key => html`<li data-map=${key}>
      <span>${t(`yarnLibrary.map.${key}`, language)}</span><span title=${pbr[key].fileName}>${pbr[key].fileName}</span>
    </li>`)}</ul>` : null}
    <p class="ios-section-footer">${t("yarnLibrary.pbrHelp", language)}</p>
  </div>
  ${pbr ? html`<label class="ios-row ios-library-repeat" for="yarn-library-pbr-repeat">
    <span>${t("yarnLibrary.pbrRepeatLength", language)}</span><span class="ios-row-value">
      <input id="yarn-library-pbr-repeat" class="ios-input" type="number" step="any"
        aria-label=${t("yarnLibrary.pbrRepeatLength", language)} .value=${String(pbr.physicalRepeatLengthMm ?? "")}
        @input=${event => event.currentTarget.setCustomValidity("")}
        @change=${event => {
          const input = event.currentTarget;
          const value = input.value.trim() === "" ? "" : Number(input.value);
          if (input.validity.badInput || (value !== "" && (!Number.isFinite(value) || value <= 0))) {
            input.setCustomValidity(t("yarnLibrary.pbrRepeatInvalid", language));
            input.reportValidity();
            return;
          }
          setYarnPbrPhysicalRepeatLength(id, value);
        }} /><span class="ios-unit">mm</span></span>
  </label>` : null}`;
}

function yarnAppearance(asset, language) {
  const color = yarnColor(asset);
  return html`<section class="ios-library-appearance">
    <header class="ios-section-header"><h3>${t("yarnLibrary.appearance", language)}</h3>
      <span class="ios-tag quick">${t("yarnLibrary.previewImmediate", language)}</span></header>
    <div class="ios-group">
      <label class="ios-row ios-library-color" for="yarn-library-color">
        <span>${t("yarnLibrary.fallbackColor", language)}</span>
        <span class="ios-row-value"><span class="ios-library-color-dot" style=${`--yarn-color:${color}`} aria-hidden="true"></span>
          <input id="yarn-library-color" class="ios-input" type="text"
            aria-label=${t("yarnLibrary.fallbackColor", language)} .value=${color}
            @input=${event => event.currentTarget.setCustomValidity("")}
            @change=${event => {
              const input = event.currentTarget, nextColor = input.value.trim();
              if (!nextColor || (globalThis.CSS?.supports && !globalThis.CSS.supports("color", nextColor))) {
                input.setCustomValidity(t("yarnLibrary.colorInvalid", language)); input.reportValidity(); return;
              }
              input.setCustomValidity(""); updateYarnAssetColor(asset.id, nextColor);
            }} /></span>
      </label>
      ${yarnPbrControls(asset.id, language)}
    </div><p class="ios-section-footer">${t("yarnLibrary.appearanceHelp", language)}</p>
  </section>`;
}

function physicalPropertyInput(asset, field, placeholder, language) {
  const id = `yarn-library-${field}`;
  const key = `${asset.id}:${field}`;
  const value = field === "linearDensity" ? asset.linearDensity?.value : asset[field];
  const unit = asset.linearDensity?.unit ?? physicalUnits.get(asset.id) ?? "tex";
  const errorKey = field === "packingFraction" ? "physicalPackingInvalid" : "physicalPositiveInvalid";
  function commit(input) {
    const snapshot = physicalFocus.get(input);
    if (!snapshot || snapshot.generation !== GLOBAL_STATE.projectGeneration) return;
    const raw = input.value.trim();
    const number = Number(raw);
    const next = raw === "" ? "" : field === "linearDensity" ? { value: number, unit } : number;
    if (input.validity.badInput || !updateYarnPhysicalProperty(asset.id, field, next)) {
      input.value = snapshot.value;
      input.setCustomValidity(t(`yarnLibrary.${errorKey}`, language));
      physicalErrors.set(key, errorKey);
      input.reportValidity();
      dispatch({});
      return;
    }
    physicalFocus.set(input, { ...snapshot, value: input.value });
    input.setCustomValidity("");
    if (physicalErrors.delete(key)) dispatch({});
  }
  return html`<span class="ios-library-physical-field">
    <input id=${id} class="ios-input" type="number" step="any" inputmode="decimal"
      aria-label=${t(`yarnLibrary.${field}`, language)} aria-describedby=${`${id}-error`}
      aria-invalid=${physicalErrors.has(key)} placeholder=${placeholder} .value=${String(value ?? "")}
      @focus=${event => {
        physicalFocus.set(event.currentTarget, { value: event.currentTarget.value, generation: GLOBAL_STATE.projectGeneration });
      }}
      @input=${event => { event.currentTarget.setCustomValidity(""); if (physicalErrors.delete(key)) dispatch({}); }}
      @blur=${event => commit(event.currentTarget)}
      @keydown=${event => { if (event.key === "Enter") { event.preventDefault(); commit(event.currentTarget); } }} />
    <span id=${`${id}-error`} class="ios-error" role="status">${physicalErrors.has(key)
      ? t(`yarnLibrary.${physicalErrors.get(key)}`, language) : ""}</span>
  </span>`;
}

function yarnPhysicalProperties(asset, language) {
  const properties = resolveYarnPhysicalProperties(asset);
  const placeholder = field => properties[field].source === "missing" ? t("yarnLibrary.physicalMissing", language)
    : t("yarnLibrary.physicalAssumed", language, { value: properties[field].value });
  const unit = asset.linearDensity?.unit ?? physicalUnits.get(asset.id) ?? "tex";
  return html`<section class="ios-library-physical-properties">
    <header class="ios-section-header"><h3>${t("yarnLibrary.physicalProperties", language)}</h3>
      <span class="ios-tag recompute">${t("yarnLibrary.physicalPropertiesEffect", language)}</span></header>
    <div class="ios-group">
      <div class="ios-row"><label class="ios-row-label" for="yarn-library-linearDensity">
        ${iconTile("o_tex")}${t("yarnLibrary.linearDensity", language)}</label>
        <div class="ios-row-value">${physicalPropertyInput(asset, "linearDensity", placeholder("tex"), language)}
          ${iosSegment({ id: "yarn-library-linearDensity-unit", label: t("yarnLibrary.linearDensityUnit", language), value: unit,
            options: [{ value: "tex", label: "tex" }, { value: "denier", label: "D" }], onChange: next => {
              physicalUnits.set(asset.id, next);
              const current = GLOBAL_STATE.yarnLibrary.find(yarn => sameId(yarn.id, asset.id));
              if (current?.linearDensity) updateYarnPhysicalProperty(asset.id, "linearDensity", { ...current.linearDensity, unit: next });
              else dispatch({});
            } })}</div>
      </div>
      <div class="ios-row"><label class="ios-row-label" for="yarn-library-fiberDensity">
        ${iconTile("o_density")}${t("yarnLibrary.fiberDensity", language)}</label>
        <div class="ios-row-value">${physicalPropertyInput(asset, "fiberDensity", placeholder("fiberDensity"), language)}
          <span class="ios-unit">g/cm³</span></div>
      </div>
      <div class="ios-row"><label class="ios-row-label" for="yarn-library-packingFraction">
        ${iconTile("o_packing")}${t("yarnLibrary.packingFraction", language)}</label>
        <div class="ios-row-value">${physicalPropertyInput(asset, "packingFraction", placeholder("packingFraction"), language)}</div>
      </div>
    </div><p class="ios-section-footer">${t("yarnLibrary.physicalPropertiesHelp", language)}</p>
  </section>`;
}

function yarnDetail(asset, usage, language) {
  const inUse = usage.feeds.length > 0;
  return html`<div id="yarn-library-detail" class="ios-library-detail-content" data-yarn-id=${asset.id}>
    <header class="ios-library-detail-header">
      ${yarnSwatch(asset, true)}<div class="ios-library-detail-title">
        <h2 title=${asset.name}>${asset.name}</h2><p>${t("yarnLibrary.detailSummary", language,
          { category: asset.category, time: new Date(asset.updatedAt).toLocaleString(language), usage: usageLabel(usage, language, true) })}</p>
      </div><div class="ios-library-detail-actions">
        <button id="yarn-library-assign" class="ios-btn-capsule ios-library-assign" type="button" @click=${() => {
          selectYarnForAssignment(asset.id); dispatch({ workbenchMode: "classic2d", workspaceMode: "machine" });
        }}>${t("yarnLibrary.assignToFeeds", language)}</button>
        ${iosMenu({ id: "yarn-library-more", label: t("yarnLibrary.more", language), items: [
          { id: "yarn-library-delete", label: t("yarnLibrary.deleteMenu", language), danger: true, disabled: inUse,
            action: (_event, trigger) => { deleteYarnId = asset.id; deleteTrigger = trigger; dispatch({}); } },
        ] })}
      </div>
    </header>
    <section><header class="ios-section-header"><h3>${t("yarnLibrary.basicInfo", language)}</h3></header>
      <div class="ios-group">
        <label class="ios-row" for="yarn-library-name"><span>${t("yarnLibrary.name", language)}</span>
          <input id="yarn-library-name" class="ios-input ios-library-name-input" type="text" required
            title=${asset.name} aria-label=${t("yarnLibrary.name", language)} .value=${asset.name}
            @input=${event => event.currentTarget.setCustomValidity("")}
            @change=${event => {
              const input = event.currentTarget, name = input.value.trim();
              if (!name) {
                input.setCustomValidity(t("yarnLibrary.nameRequired", language)); input.reportValidity(); return;
              }
              input.setCustomValidity(""); updateYarnAsset(asset.id, name, asset.category);
            }} /></label>
        <label class="ios-row" for="yarn-library-category"><span>${t("yarnLibrary.category", language)}</span>
          <select id="yarn-library-category" class="ios-select" aria-label=${t("yarnLibrary.category", language)}
            .value=${asset.category} @change=${event => updateYarnAsset(asset.id, asset.name, event.currentTarget.value)}>
            ${YARN_CATEGORIES.map(category => html`<option value=${category} ?selected=${category === asset.category}>${category}</option>`)}
          </select></label>
      </div><p class="ios-section-footer">${t("yarnLibrary.categoryHelp", language)}</p>
    </section>
    ${yarnAppearance(asset, language)}
    ${yarnPhysicalProperties(asset, language)}
    <section><header class="ios-section-header"><h3>${t("yarnLibrary.usageTitle", language)}</h3></header>
      ${inUse ? html`<div id="yarn-library-usage" class="ios-group">${usage.slots.map(([slot, feeds]) =>
        html`<button class="ios-row ios-library-usage-row" type="button" data-yarn-slot=${slot}
          @click=${() => dispatch({ workbenchMode: "classic2d", workspaceMode: "machine" })}>
          <span>${t("yarnLibrary.usageRow", language, { feeds: feedRanges(feeds, language), number: slot + 1 })}</span>
          <span class="ios-library-usage-link">${t("yarnLibrary.goToMachine", language)} ${glyph("chevron")}</span>
        </button>`)}</div><p class="ios-section-footer">${t("yarnLibrary.deleteInUseHelp", language)}</p>`
        : html`<p class="ios-section-footer">${t("yarnLibrary.unused", language)}</p>`}
    </section>
  </div>`;
}

function deleteDialog(language, feeds) {
  const asset = GLOBAL_STATE.yarnLibrary.find(yarn => deleteYarnId !== null && sameId(yarn.id, deleteYarnId));
  return iosDialog({ id: "yarn-library-delete-dialog", title: t("yarnLibrary.deleteConfirmation", language, { name: asset?.name ?? "" }),
    open: Boolean(asset), trigger: deleteTrigger, closeLabel: t("newProject.cancel", language),
    onClose: () => { deleteYarnId = null; dispatch({}); },
    content: html`<p class="ios-section-footer">${t("yarnLibrary.deleteBody", language)}</p>`,
    footer: html`<button id="confirm-delete-yarn" class="ios-btn-primary ios-danger" type="button"
      ?disabled=${!asset || yarnUsage(asset.id, feeds).feeds.length > 0} @click=${() => {
        if (!asset) return;
        deleteYarnId = null;
        dispatch({ yarnLibraryError: deleteYarnAsset(asset.id) ? null : "inUse" });
      }}>${t("yarnLibrary.delete", language)}</button>` });
}

export function yarnLibraryWorkspace() {
  const { language, yarnLibrary, yarnLibraryQuery, yarnLibraryError, singleJerseyCamProgram, projectGeneration } = GLOBAL_STATE;
  if (selectionGeneration !== projectGeneration) {
    selectedYarnId = null; deleteYarnId = null; selectionGeneration = projectGeneration;
    physicalErrors.clear(); physicalUnits.clear();
  }
  const yarns = queryYarnLibrary(yarnLibrary, yarnLibraryQuery);
  const asset = yarns.find(yarn => selectedYarnId !== null && sameId(yarn.id, selectedYarnId)) ?? yarns[0];
  selectedYarnId = asset?.id ?? null;
  const feeds = singleJerseyCamProgram === null ? [] : normalizeSingleJerseyCamProgram(singleJerseyCamProgram).feeds;
  const usages = new Map(yarns.map(yarn => [yarn.id, yarnUsage(yarn.id, feeds)]));
  return html`<div class="ios-yarn-library" data-ui="ios" @keydown=${stopKeys} @keyup=${stopKeys}>
    <aside class="ios-library-sidebar">
      <header class="ios-library-heading"><h1 class="ios-title">${t("workspace.yarns", language)}</h1>
        <button id="yarn-library-add" class="ios-btn-capsule quick" type="button" @click=${addDefaultYarn}>
          ${glyph("plus")}${t("yarnLibrary.add", language)}</button></header>
      <input id="yarn-library-search" class="ios-library-search" type="search" .value=${yarnLibraryQuery.search}
        aria-label=${t("yarnLibrary.search", language)} placeholder=${t("yarnLibrary.search", language)}
        @input=${event => changeQuery("search", event.currentTarget.value)} />
      <div class="ios-library-filters">
        ${iosMenu({ id: "yarn-library-category-filter", label: t("yarnLibrary.category", language), className: "ios-library-filter",
          triggerContent: html`${t("yarnLibrary.category", language)} · ${yarnLibraryQuery.category === "ALL" ? t("yarnLibrary.all", language) : yarnLibraryQuery.category} ${glyph("menu")}`,
          items: ["ALL", ...YARN_CATEGORIES].map(category => ({
            label: category === "ALL" ? t("yarnLibrary.all", language) : category, checked: category === yarnLibraryQuery.category,
            action: () => changeQuery("category", category) })) })}
        ${iosMenu({ id: "yarn-library-sort", label: t("yarnLibrary.sort", language), className: "ios-library-filter",
          triggerContent: html`${t(yarnLibraryQuery.sort === "updated" ? "yarnLibrary.sortUpdated" : "yarnLibrary.sortName", language)} ${glyph("menu")}`,
          items: ["name", "updated"].map(sort => ({ label: t(sort === "name" ? "yarnLibrary.sortName" : "yarnLibrary.sortUpdated", language),
            checked: yarnLibraryQuery.sort === sort, action: () => changeQuery("sort", sort) })) })}
      </div>
      <div class="ios-library-list"><div class="ios-group">${repeat(yarns, yarn => yarn.id, yarn => html`
        <button class="ios-row ios-yarn-list-item" type="button" data-yarn-id=${yarn.id} title=${yarn.name}
          aria-pressed=${sameId(yarn.id, selectedYarnId)} @click=${() => { selectedYarnId = yarn.id; dispatch({ yarnLibraryError: null }); }}>
          ${yarnSwatch(yarn)}<span class="ios-library-list-copy"><span class="ios-library-list-name">${yarn.name}</span>
            <small>${yarn.category} · ${t(yarn.pbr ? "yarnLibrary.pbrSet" : "yarnLibrary.pbrUnset", language)} · ${usageLabel(usages.get(yarn.id), language)}</small>
          </span>${glyph("chevron")}</button>`)}</div>
        ${yarns.length ? null : html`<p class="ios-section-footer">${t("yarnLibrary.empty", language)}</p>`}
      </div><p class="ios-section-footer">${t("yarnLibrary.listHelp", language, { count: yarns.length })}</p>
    </aside>
    <main class="ios-library-detail">
      ${yarnLibraryError ? html`<p class="ios-error" role="alert">${t(`yarnLibrary.${yarnLibraryError}`, language)}</p>` : null}
      ${asset ? repeat([asset], yarn => yarn.id, yarn => yarnDetail(yarn, usages.get(yarn.id), language))
        : html`<div class="ios-empty">${glyph("yarns", 52)}<p>${t("yarnLibrary.empty", language)}</p></div>`}
    </main>
    ${deleteDialog(language, feeds)}
  </div>`;
}
