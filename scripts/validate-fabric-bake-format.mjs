import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import { ZipReader, ZipWriter, BlobReader, BlobWriter, TextReader } from "@zip.js/zip.js";

globalThis.Path2D ??= class Path2D {};
globalThis.devicePixelRatio = 1;
globalThis.window = { location: { search: "" }, alert() {} };
const cacheRoot = process.env.KNITSCAPE_TEST_CACHE_DIR ?? join(homedir(), "Documents", "KnitScape",
  "archives", "ft3-blender-page-2026-12-05", "FT-3-1b", "validator-cache");
const server = await createServer({ configFile: false, cacheDir: join(cacheRoot, "current"), appType: "custom", logLevel: "silent",
  server: { middlewareMode: true } });
const failures = [];
let passed = 0;
const relaxed = "relaxed-yarn-length-with-draft-v1";
const bake = "fabric-texture-bake-v1";
const options = { packageRequired: true, allowBake: true };

async function check(name, run) {
  try { await run(); passed++; console.log("PASS: " + name); }
  catch (error) { failures.push(name); console.error("FAIL: " + name + "\n" + error.stack); }
}

async function archive(project, assets = {}) {
  const writer = new ZipWriter(new BlobWriter("application/zip"), { level: 0, useWebWorkers: false });
  await writer.add("project.json", new TextReader(JSON.stringify(project)));
  for (const [path, bytes] of Object.entries(assets)) await writer.add(path, new BlobReader(bytes));
  return writer.close();
}

async function entriesOf(blob) {
  const reader = new ZipReader(new BlobReader(blob), { useWebWorkers: false });
  try {
    return Object.fromEntries(await Promise.all((await reader.getEntries()).filter(entry => !entry.directory)
      .map(async entry => [entry.filename, Buffer.from(await (await entry.getData(new BlobWriter())).arrayBuffer())])));
  } finally { await reader.close(); }
}

try {
  const codec = await server.ssrLoadModule("/src/actions/projectPackage.js");
  const { assertProjectCompatibility: compatible, createProjectPackage: pack, readProjectPackage: read } = codec;
  const { YarnAssetRegistry } = await server.ssrLoadModule("/src/yarnTexture/yarnAssetRegistry.js");
  const bytes = new Blob([Uint8Array.of(0, 1, 127, 255)], { type: "image/png" });
  const registry = new YarnAssetRegistry();
  const bakeData = () => ({ signature: "synthetic-format-fixture", cell: { wpc: 1.5, cpc: 2, source: "estimate" },
    pxPerMm: 32, generatedAt: "2026-12-05T01:02:03.000Z", generator: { name: "format-validator" },
    faces: { technicalFace: { label: "fixture" }, technicalBack: {} }, geometrySummary: {},
    assets: { technicalFace_baseColor: { assetRef: "fabricTexture/technicalFace_baseColor.png",
      mimeType: "image/png", byteLength: bytes.size } } });
  const ordinary = { width: 40, height: 40, repeats: [], yarnPalette: [],
    yarnSequence: { width: 1, height: 40, pixels: Array(40).fill(0) }, yarnPlies: [], yarnLibrary: [],
    singleJerseyCamProgram: null, needleArrangement: [], needleArrangementInputs: ["", "", "", ""], machineGauge: 32 };
  const v2 = { ...ordinary, format: "knitscape", version: 2 };
  const baked = () => ({ ...v2, version: 3, requiredCapabilities: [bake], fabricTextureBake: bakeData() });
  const relaxedProject = { ...v2, version: 3, requiredCapabilities: [relaxed], singleJerseyCamProgram: {
    tracks: [["K"]], feeds: [{ yarns: [{ yarnId: "fixture", lengthInputMode: "relaxedWithDraft",
      relaxedLengthCmPer100Needles: 8, draftRatio: 3, tensionCN: 4, placement: "parallel" }] }] } };
  const wireAssets = { "fabricTexture/technicalFace_baseColor.png": bytes };
  const needsNewer = message => error => error.code === "PROJECT_NEEDS_NEWER_VERSION" && error.message === message;

  await check("capabilities: legacy/v2, relaxed-only, bake-only and both are valid", () => {
    for (const value of [ordinary, v2, { ...v2, requiredCapabilities: [] }, relaxedProject,
      { ...v2, version: 3, requiredCapabilities: [relaxed] }, baked(),
      { ...relaxedProject, requiredCapabilities: [relaxed, bake], fabricTextureBake: bakeData() }]) {
      compatible(value, value === ordinary ? {} : options);
    }
  });
  await check("capabilities: unknown capability and future integer version identify newer-version errors", () => {
    for (const value of [ordinary, v2, { ...v2, version: 3 }]) assert.throws(() => compatible({ ...value,
      requiredCapabilities: ["future-bake-v2"] }), needsNewer("Unsupported project capability."));
    assert.throws(() => compatible({ ...v2, version: 4 }), needsNewer("Unsupported project format or version."));
  });
  await check("capabilities: malformed markers, empty v3, duplicates and absent required features reject", () => {
    for (const value of [null, [], { ...v2, format: "other" }, { ...v2, version: 1 }, { ...v2, version: 3.5 },
      { ...v2, requiredCapabilities: null }, { ...v2, requiredCapabilities: relaxed },
      { ...v2, requiredCapabilities: [relaxed] }, { ...ordinary, requiredCapabilities: [relaxed] },
      { ...v2, version: 3 }, { ...v2, version: 3, requiredCapabilities: [] },
      { ...relaxedProject, requiredCapabilities: [relaxed, relaxed] }, { ...relaxedProject, version: 2 },
      { ...relaxedProject, requiredCapabilities: [bake], fabricTextureBake: bakeData() },
      { ...v2, fabricTextureBake: bakeData() }, { ...v2, version: 3, requiredCapabilities: [bake] }]) {
      assert.throws(() => compatible(value, options));
    }
  });
  await check("direct JSON rejects bake field or capability while relaxed JSON remains valid", () => {
    compatible(relaxedProject);
    assert.throws(() => compatible(baked()), /package|knitscape/i);
    assert.throws(() => compatible({ ...v2, fabricTextureBake: bakeData() }));
    assert.throws(() => compatible({ ...v2, version: 3, requiredCapabilities: [bake] }));
  });
  await check("bake schema: required facts, bounded plain JSON metadata and allowed assets", () => {
    const changes = [
      data => { data.signature = ""; }, data => { data.signature = "x".repeat(257); },
      data => { data.cell.wpc = 0; }, data => { data.cell.cpc = Infinity; }, data => { data.cell.source = "guessed"; },
      data => { data.pxPerMm = -1; }, data => { data.generatedAt = "invalid"; },
      data => { data.generator = []; }, data => { data.generator.bad = undefined; },
      data => { data.generator.self = data.generator; }, data => { data.geometrySummary = null; },
      data => { data.generator.details = "x".repeat(256 * 1024); },
      data => { data.faces.extra = {}; }, data => { data.faces.technicalFace = []; },
      data => { data.assets = {}; }, data => { data.assets.unexpected = data.assets.technicalFace_baseColor; },
      data => { data.assets.technicalFace_baseColor.mimeType = "image/jpeg"; },
      data => { data.assets.technicalFace_baseColor.byteLength = 0; },
      data => { data.assets.technicalFace_baseColor.byteLength = 256 * 1024 ** 2 + 1; },
    ];
    for (const change of changes) { const value = baked(); change(value.fabricTextureBake); assert.throws(() => compatible(value, options)); }
    for (const field of Object.keys(bakeData())) { const value = baked(); delete value.fabricTextureBake[field]; assert.throws(() => compatible(value, options)); }
  });
  await check("bake save/read/save preserves project.json and every asset byte", async () => {
    const input = baked();
    input.fabricTextureBake.assets.technicalFace_baseColor.assetRef = registry.register(bytes);
    const first = await pack(input, registry);
    const opened = await read(first);
    try {
      assert.equal(Object.hasOwn(opened.project.fabricTextureBake, "appearance"), false);
      const ref = opened.project.fabricTextureBake.assets.technicalFace_baseColor.assetRef;
      assert.ok(opened.registry.has(ref));
      assert.deepEqual(await entriesOf(await pack(opened.project, opened.registry)), await entriesOf(first));
      assert.deepEqual(Buffer.from(await (await opened.registry.getBlob(ref)).arrayBuffer()), Buffer.from(await bytes.arrayBuffer()));
    } finally { opened.registry.clear(); }
  });
  await check("bake appearance survives open and save without adding a capability", async () => {
    for (const appearance of [{ coreWidth: 1.15 }, { coreWidth: 1.35 }, { hairBand: true }, { tint: true },
      { coreWidth: 1.25, hairBand: true, tint: true }, { fabricColor: "#3d5a88" },
      { coreWidth: 1.25, hairBand: true, fabricColor: "#3d5a88" }]) {
      const input = baked();
      input.fabricTextureBake.appearance = appearance;
      const opened = await read(await archive(input, wireAssets));
      try {
        assert.deepEqual(opened.project.fabricTextureBake.appearance, appearance);
        const entries = await entriesOf(await pack(opened.project, opened.registry));
        const manifest = JSON.parse(entries["project.json"]);
        assert.deepEqual(manifest.requiredCapabilities, [bake]);
        assert.deepEqual(manifest.fabricTextureBake.appearance, appearance);
      } finally { opened.registry.clear(); }
    }
  });
  await check("bake appearance rejects unknown keys, invalid values and non-objects", async () => {
    for (const appearance of [null, [], true, {}, { unknown: true }, { coreWidth: 1.25, coreThickness: 1 },
      { coreWidth: 1 }, { coreWidth: "1.25" }, { hairBand: false }, { hairBand: 1 }, { tint: "1" }, { tint: false },
      { fabricColor: "3d5a88" }, { fabricColor: "#3D5A88" }, { fabricColor: "#3d5a8" }, { fabricColor: "#3d5a8g" },
      { fabricColor: "#3d5a88ff" }, { fabricColor: ["#3d5a88"] }, { fabricColor: null }]) {
      const value = baked();
      value.fabricTextureBake.appearance = appearance;
      assert.throws(() => compatible(value, options), /appearance/);
      await assert.rejects(read(await archive(value, wireAssets)), /appearance/);
    }
  });
  await check("bake accepts every declared map and preview key, all cell sources and exact signature boundary", async () => {
    const value = baked();
    value.fabricTextureBake.signature = "x".repeat(256);
    const keys = ["technicalFace", "technicalBack"].flatMap(face => [
      ...["baseColor", "normal", "normalDirectX", "height", "roughness", "ambientOcclusion", "opacity", "metallic"]
        .map(map => `${face}_${map}`), `preview_${face}`]);
    value.fabricTextureBake.assets = Object.fromEntries(keys.map(key => [key, {
      assetRef: registry.register(bytes), mimeType: "image/png", byteLength: bytes.size,
    }]));
    for (const source of ["measured", "processCard", "estimate"]) {
      value.fabricTextureBake.cell.source = source;
      compatible(value, options);
    }
    const first = await pack(value, registry);
    const opened = await read(first);
    try {
      assert.equal(Object.keys(opened.project.fabricTextureBake.assets).length, 18);
      assert.deepEqual(await entriesOf(await pack(opened.project, opened.registry)), await entriesOf(first));
    } finally { opened.registry.clear(); }
  });
  await check("saving selects only required capabilities in relaxed,bake order; absent bake keeps old keys", async () => {
    for (const input of [ordinary, relaxedProject, { ...baked(), requiredCapabilities: [bake, relaxed] },
      { ...relaxedProject, fabricTextureBake: bakeData() }]) {
      const value = structuredClone(input);
      if (value.fabricTextureBake) value.fabricTextureBake.assets.technicalFace_baseColor.assetRef = registry.register(bytes);
      const manifest = JSON.parse((await entriesOf(await pack(value, registry)))["project.json"]);
      const expected = [value.singleJerseyCamProgram ? relaxed : null, value.fabricTextureBake ? bake : null].filter(Boolean);
      assert.equal(manifest.version, expected.length ? 3 : 2);
      assert.deepEqual(manifest.requiredCapabilities, expected.length ? expected : undefined);
      assert.equal(Object.hasOwn(manifest, "fabricTextureBake"), Boolean(value.fabricTextureBake));
    }
  });
  await check("bake entries reject extra, missing, illegal key, wrong reference and oversized or mismatched assets", async () => {
    await assert.rejects(read(await archive(baked(), { ...wireAssets, "fabricTexture/technicalBack_height.png": bytes })), /asset|entry/i);
    await assert.rejects(read(await archive(baked())), /missing|asset/i);
    const invalidKey = baked(); invalidKey.fabricTextureBake.assets.bad = invalidKey.fabricTextureBake.assets.technicalFace_baseColor;
    await assert.rejects(read(await archive(invalidKey, wireAssets)), /asset/i);
    for (const patch of [{ byteLength: 256 * 1024 ** 2 + 1 }, { byteLength: 5 },
      { assetRef: "fabricTexture/../technicalFace_baseColor.png" }, { mimeType: "image/jpeg" }]) {
      const value = baked(); Object.assign(value.fabricTextureBake.assets.technicalFace_baseColor, patch);
      await assert.rejects(read(await archive(value, wireAssets)), /asset|size|reference/i);
    }
    await assert.rejects(read(await archive(v2, wireAssets)), /capabilit|version/i);
    await assert.rejects(read(await archive({ ...relaxedProject }, wireAssets)), /capabilit|version/i);
    const missingRegistry = new YarnAssetRegistry();
    await assert.rejects(pack(baked(), missingRegistry), /missing/i);
    const wrongType = baked();
    wrongType.fabricTextureBake.assets.technicalFace_baseColor.assetRef = registry.register(new Blob(["1234"], { type: "image/jpeg" }));
    await assert.rejects(pack(wrongType, registry), /type/i);
  });
  await check("reader checks unknown capabilities before fabricTexture entry paths", async () => {
    await assert.rejects(read(await archive({ ...baked(), requiredCapabilities: ["future-bake-v2"] }, wireAssets)),
      needsNewer("Unsupported project capability."));
  });

  const stateModule = await server.ssrLoadModule("/src/state.js");
  const { loadJSON, loadProjectFile, newPattern } = await server.ssrLoadModule("/src/actions/importers.js");
  const { getProjectData } = await server.ssrLoadModule("/src/actions/exporters.js");
  const { yarnAssetRegistry } = await server.ssrLoadModule("/src/yarnTexture/yarnAssetRegistry.js");
  globalThis.document = { getElementById: () => ({ getBoundingClientRect: () => ({ width: 600, height: 480 }) }) };
  stateModule.StateMonitor.register([]);
  const state = () => stateModule.GLOBAL_STATE;

  await check("runtime: bake package import/getProjectData/save preserves bytes; New clears and releases bake", async () => {
    loadJSON(ordinary);
    const input = getProjectData();
    input.fabricTextureBake = bakeData();
    input.fabricTextureBake.assets.technicalFace_baseColor.assetRef = registry.register(bytes);
    const first = await pack(input, registry);
    assert.equal(await loadProjectFile(new File([first], "baked.knitscape")), true);
    const ref = state().fabricTextureBake.assets.technicalFace_baseColor.assetRef;
    assert.ok(yarnAssetRegistry.has(ref));
    assert.deepEqual(await entriesOf(await pack(getProjectData())), await entriesOf(first));
    const before = state();
    await assert.rejects(loadProjectFile(new File([JSON.stringify(baked())], "baked.json")), /package|knitscape/i);
    assert.equal(state(), before, "direct JSON rejection must leave the existing project intact");
    assert.ok(yarnAssetRegistry.has(ref));
    newPattern();
    assert.equal(state().fabricTextureBake, null);
    assert.equal(yarnAssetRegistry.has(ref), false);
    assert.equal(Object.hasOwn(getProjectData(), "fabricTextureBake"), false);
  });
  await check("runtime: failed package import preserves bake; replacement releases old bake assets", async () => {
    const input = { ...getProjectData(), fabricTextureBake: bakeData() };
    input.fabricTextureBake.assets.technicalFace_baseColor.assetRef = registry.register(bytes);
    assert.equal(await loadProjectFile(new File([await pack(input, registry)], "baked.knitscape")), true);
    const before = state();
    const ref = before.fabricTextureBake.assets.technicalFace_baseColor.assetRef;
    const invalid = baked(); invalid.machineGauge = -1;
    await assert.rejects(loadProjectFile(new File([await archive(invalid, wireAssets)], "invalid.knitscape")));
    assert.equal(state(), before);
    assert.ok(yarnAssetRegistry.has(ref));
    loadJSON(ordinary);
    assert.equal(state().fabricTextureBake, null);
    assert.equal(yarnAssetRegistry.has(ref), false);
  });

  await check("physical fields: valid optional facts persist and every invalid field rejects", async () => {
    const { normalizeYarnLibrary } = await server.ssrLoadModule("/src/domain/yarnLibrary.js");
    const yarn = { id: "physical-fixture", name: "Format fixture", category: "T",
      createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z" };
    const optional = ["linearDensity", "fiberDensity", "packingFraction"];
    const absent = normalizeYarnLibrary([yarn])[0];
    for (const field of optional) assert.equal(Object.hasOwn(absent, field), false);
    for (const unit of ["tex", "denier"]) {
      const facts = { linearDensity: { value: 20, unit }, fiberDensity: 1.38, packingFraction: 0.5 };
      const normalized = normalizeYarnLibrary([{ ...yarn, ...facts }])[0];
      for (const field of optional) assert.deepEqual(normalized[field], facts[field]);
      const opened = await read(await pack({ ...ordinary, yarnLibrary: [normalized] }));
      try { for (const field of optional) assert.deepEqual(opened.project.yarnLibrary[0][field], facts[field]); }
      finally { opened.registry.clear(); }
    }
    for (const [field, values] of [
      ["linearDensity", [null, undefined, 20, {}, { value: 20, unit: "D" },
        ...[0, -1, NaN, Infinity, "20", null].map(value => ({ value, unit: "tex" }))]],
      ["fiberDensity", [null, undefined, 0, -1, NaN, Infinity, "1.38"]],
      ["packingFraction", [null, undefined, 0, -1, 1.01, NaN, Infinity, "0.5"]],
    ]) for (const value of values) assert.throws(() => normalizeYarnLibrary([{ ...yarn, [field]: value }]));
    for (const field of optional) {
      const before = state();
      assert.throws(() => loadJSON({ ...ordinary, yarnLibrary: [{ ...yarn, [field]: null }] }));
      assert.equal(state(), before, `invalid ${field} must reject the entire import`);
    }
  });
  await check("physical resolver: category assumptions, missing line density and denier conversion", async () => {
    const { resolveYarnPhysicalProperties: resolve } = await server.ssrLoadModule("/src/domain/yarnPhysicalProperties.js");
    for (const [category, density, packing] of [["N", 1.14, 0.5], ["T", 1.38, 0.5],
      ["CD", 1.38, 0.5], ["OP", 1.21, 1], ["OTHER", null, 0.5]]) {
      assert.deepEqual(resolve({ category }), {
        tex: { value: null, source: "missing" },
        fiberDensity: { value: density, source: density === null ? "missing" : "assumedDefault" },
        packingFraction: { value: packing, source: "assumedDefault" },
      });
      assert.deepEqual(resolve({ category, linearDensity: { value: 18, unit: "denier" },
        fiberDensity: 1.2, packingFraction: 0.6 }), {
        tex: { value: 2, source: "user" }, fiberDensity: { value: 1.2, source: "user" },
        packingFraction: { value: 0.6, source: "user" },
      });
      assert.deepEqual(resolve({ category, linearDensity: { value: 3, unit: "tex" } }).tex,
        { value: 3, source: "user" });
    }
  });

  if (process.env.BASELINE_ROOT) {
    const baseline = await createServer({ root: process.env.BASELINE_ROOT, configFile: false, cacheDir: join(cacheRoot, "baseline"),
      appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
    try {
      const oldCodec = await baseline.ssrLoadModule("/src/actions/projectPackage.js");
      const sop = new Blob([readFileSync(new URL("../public/current-SOP.knitscape", import.meta.url))]);
      loadJSON(ordinary);
      newPattern();
      // Both codecs receive the same current blank project facts, including its
      // explicit dimensions; this isolates format invariance from §4's default change.
      const blank = getProjectData();
      for (const [label, fixture] of [["SOP", sop], ["relaxed", relaxedProject], ["blank", blank]]) {
        await check(`e8a050a invariance: ${label} project.json and every entry match byte for byte`, async () => {
          let currentInput, oldInput;
          try {
            currentInput = fixture instanceof Blob ? await read(fixture) : { project: structuredClone(fixture) };
            oldInput = fixture instanceof Blob ? await oldCodec.readProjectPackage(fixture) : { project: structuredClone(fixture) };
            const actual = await entriesOf(await pack(currentInput.project, currentInput.registry));
            const expected = await entriesOf(await oldCodec.createProjectPackage(oldInput.project, oldInput.registry));
            assert.deepEqual(actual, expected);
            console.log(`INVARIANCE ${label}: ${Object.keys(actual).length} entries / ${Object.values(actual).reduce((size, bytes) => size + bytes.length, 0)} bytes identical.`);
          } finally { currentInput?.registry?.clear(); oldInput?.registry?.clear(); }
        });
        if (failures.some(name => name.startsWith("e8a050a invariance:"))) {
          throw new Error("STOP: task §7.3 byte invariance failed; no further comparisons run.");
        }
      }
    } finally { await baseline.close(); }
  } else console.log("BASELINE_ROOT not set: e8a050a comparisons require the external baseline worktree.");
  yarnAssetRegistry.clear();
  registry.clear();
} finally { await server.close(); }

console.log(`Fabric bake format: ${passed} passed, ${failures.length} failed.`);
if (failures.length) process.exitCode = 1;
