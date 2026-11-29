// C1-1 immutable baseline: production main @ 8869698, public/current-SOP.knitscape.
// The fixture was captured before removing Pattern UI/state. Normal execution
// only reads it; there is deliberately no --update or baseline-writing option.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createServer } from "vite";
import { BlobReader, TextWriter, ZipReader } from "@zip.js/zip.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const packagePath = "public/current-SOP.knitscape";
const fixturePath = new URL("./fixtures/sop-machine-preview-input.json", import.meta.url);
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

// Report one concrete leaf/key/length mismatch, without dumping thousands of
// pixels or texture metadata. Object key order has no semantic significance.
export function firstDifference(expected, actual, path = "$") {
  if (Object.is(expected, actual)) return null;
  if (expected === null || actual === null || typeof expected !== "object" || typeof actual !== "object")
    return `${path}: expected ${JSON.stringify(expected)}, actual ${JSON.stringify(actual)}`;
  if (Array.isArray(expected) !== Array.isArray(actual)) return `${path}: array/object type differs`;
  if (Array.isArray(expected) && expected.length !== actual.length)
    return `${path}.length: expected ${expected.length}, actual ${actual.length}`;
  for (const key of Object.keys(expected)) {
    const child = Array.isArray(expected) ? `${path}[${key}]` : `${path}.${key}`;
    if (!Object.hasOwn(actual, key)) return `${child}: missing from actual`;
    const difference = firstDifference(expected[key], actual[key], child);
    if (difference) return difference;
  }
  for (const key of Object.keys(actual))
    if (!Object.hasOwn(expected, key)) return `${path}.${key}: unexpected actual key`;
  return null;
}

// Exported only so the one-time generation command can capture the same data.
// Project import, coordinator, Machine adapter, solver, material resolver, host
// and Classic renderer all run production code. Only browser drawing surfaces
// are doubles; observation hooks do not change inputs, results or control flow.
export async function captureSopMachinePreviewInput() {
  const bytes = await fs.readFile(resolve(root, packagePath));
  const blob = new Blob([bytes], { type: "application/zip" });
  const reader = new ZipReader(new BlobReader(blob), { useWebWorkers: false });
  let manifest;
  try {
    const entries = await reader.getEntries();
    manifest = JSON.parse(await entries.find(entry => entry.filename === "project.json")
      .getData(new TextWriter()));
  } finally { await reader.close(); }

  const savedGlobals = new Map(["window", "document", "Path2D", "devicePixelRatio", "__sopPreviewBaseline"]
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const observation = globalThis.__sopPreviewBaseline = { executions: [], scenes: [] };
  globalThis.devicePixelRatio = 1;
  globalThis.Path2D = class {};
  globalThis.window = { location: { search: "" }, setTimeout, clearTimeout };
  const elements = new Map();
  globalThis.document = {
    createTreeWalker: () => ({}),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { id, style: {}, width: 640, height: 480,
        getBoundingClientRect: () => ({ width: 640, height: 480 }),
        getContext: () => ({ clearRect() {}, save() {}, restore() {}, stroke() {} }),
      });
      return elements.get(id);
    },
  };
  let runner, registry;
  const server = await createServer({ root, configFile: false, appType: "custom", logLevel: "silent",
    server: { middlewareMode: true }, plugins: [{ name: "sop-input-observation", enforce: "pre",
      transform(source, id) {
        const file = id.replaceAll("\\", "/");
        if (file.endsWith("/src/components/singleJerseyExecutionInput.js")) {
          const marker = "export function createSingleJerseyExecutionInput(";
          assert.equal(source.split(marker).length, 2, "Machine input observation hook must match exactly once");
          return source.replace(marker, "function observedExecutionInput(") + `
export function createSingleJerseyExecutionInput(...args) {
  const result = observedExecutionInput(...args);
  globalThis.__sopPreviewBaseline.executions.push(result);
  return result;
}`;
        }
        if (file.endsWith("/src/simulation/classic2dRenderer.js")) {
          const marker = "update(scene) {";
          assert.equal(source.split(marker).length, 2, "Classic renderer observation hook must match exactly once");
          return source.replace(marker, `${marker}
      if (canvases?.frontCanvas.id === "front-arranged") globalThis.__sopPreviewBaseline.scenes.push(scene);`);
        }
      },
    }] });
  try {
    const [codec, importers, state, runtime, assets] = await Promise.all([
      "/src/actions/projectPackage.js", "/src/actions/importers.js", "/src/state.js",
      "/src/components/runSimulation.js", "/src/yarnTexture/yarnAssetRegistry.js",
    ].map(file => server.ssrLoadModule(file)));
    runner = runtime;
    const opened = await codec.readProjectPackage(blob);
    registry = assets.yarnAssetRegistry;
    assert.equal(importers.loadJSON(opened.project, opened.registry), true);

    // Runtime yarn-pbr-N IDs depend on registration order. Replace ONLY those
    // strings by their original ZIP entry plus the SHA-256 of the loaded bytes.
    // No color, diameter, source, texture option, map field or number is erased,
    // rounded or defaulted by the test. A changed asset byte fails equality.
    const assetIdentities = new Map();
    for (const yarn of state.GLOBAL_STATE.yarnLibrary) {
      const original = manifest.yarnLibrary.find(item => String(item.id) === String(yarn.id));
      for (const [slot, map] of Object.entries(yarn.pbr ?? {})) {
        for (const [current, stored] of [[map, original?.pbr?.[slot]], [map?.original, original?.pbr?.[slot]?.original]]) {
          if (!current?.assetRef) continue;
          assert.equal(typeof stored?.assetRef, "string", "Runtime asset must retain its original package mapping");
          const asset = await registry.getBlob(current.assetRef);
          assetIdentities.set(current.assetRef,
            `${stored.assetRef}#sha256=${sha256(Buffer.from(await asset.arrayBuffer()))}`);
        }
      }
    }
    function stableData(value, key = "") {
      if (key === "assetRef") {
        assert.ok(assetIdentities.has(value), `Unmapped runtime asset reference ${value}`);
        return assetIdentities.get(value);
      }
      if (Array.isArray(value)) return value.map(item => stableData(item));
      if (value !== null && typeof value === "object")
        return Object.fromEntries(Object.entries(value).map(([name, child]) => [name, stableData(child, name)]));
      assert.notEqual(value, undefined, "Captured material fields must not silently disappear during JSON serialization");
      if (typeof value === "number") assert.ok(Number.isFinite(value), "Captured values must be finite JSON numbers");
      return value;
    }

    state.StateMonitor.register([runner.runSimulation()]);
    runner.flushSimulationPreviews();
    assert.equal(observation.executions.length, 1, "Import must reach the sole Machine execution entry once");
    const execution = observation.executions[0];
    assert.ok(execution, "SOP must produce a Machine execution input");
    const snapshot = runner.getCurrentSimulationSnapshots().machine;
    assert.ok(snapshot && observation.scenes.length, "SOP must reach the real Classic machine renderer");
    const scene = observation.scenes.at(-1);
    const materials = new Map();
    for (const item of scene.renderItems.items) {
      const key = `${item.feedIndex}:${item.yarnIndex}:${item.plyIndex}`;
      const material = stableData({ yarnIndex: item.yarnIndex, plyIndex: item.plyIndex,
        yarnId: item.yarnId, assignmentId: item.assignmentId, legacyCompanion: item.legacyCompanion,
        material: item.material, color: item.color, diameter: item.diameter,
        ...(Object.hasOwn(item.material, "sequenceMaskColor") ? { sequenceMaskColor: item.sequenceMaskColor } : {}),
      });
      if (materials.has(key)) assert.equal(firstDifference(materials.get(key).value, material), null,
        `SOP renderer material must be uniform within Feed/slot ${key}`);
      else materials.set(key, { value: material, itemCount: 0 });
      materials.get(key).itemCount++;
    }
    const feeds = state.GLOBAL_STATE.singleJerseyCamProgram.feeds.map((feed, feedIndex) => {
      const plies = [...materials].filter(([key]) => Number(key.split(":")[0]) === feedIndex)
        .map(([, entry]) => ({ ...entry.value, itemCount: entry.itemCount }))
        .sort((a, b) => a.yarnIndex - b.yarnIndex || a.plyIndex - b.plyIndex);
      assert.ok(plies.length, `Feed ${feedIndex} must have renderer material coverage`);
      return { feedIndex, yarns: stableData(feed.yarns), plies };
    });
    return {
      packagePath, packageSha256: sha256(bytes),
      executionInput: execution.toJSON(),
      machineGauge: snapshot.machineGauge,
      primaryLengthScaleY: snapshot.primaryLengthScaleY,
      primaryYarnDiameter: snapshot.primaryYarnDiameter,
      feeds,
    };
  } finally {
    runner?.stopSimulation();
    registry?.clear();
    await server.close();
    for (const [key, descriptor] of savedGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const fixture = JSON.parse(await fs.readFile(fixturePath, "utf8"));
  assert.equal(fixture.provenance.baselineCommit, "8869698");
  assert.equal(fixture.provenance.packagePath, packagePath);
  const actual = await captureSopMachinePreviewInput();
  const difference = firstDifference(fixture.input, actual);
  assert.equal(difference, null, `SOP machine preview input changed; do not regenerate the baseline. First mismatch: ${difference}`);
  assert.deepEqual(actual, fixture.input);
  console.log(`PASS: SOP machine preview input equals 8869698 baseline: ${actual.executionInput.width} x ${actual.executionInput.height}, ${actual.feeds.length} Feeds, ${actual.feeds.reduce((n, feed) => n + feed.plies.length, 0)} renderer materials; exact pixels, Gauge, length scale, assignments and content-identified PBR maps.`);
}
