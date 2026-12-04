import assert from "node:assert/strict";
import { createServer } from "vite";
import { observeYarnSimulation } from "./lib/yarn-simulation-observation.mjs";

// Snapshot Maps intentionally reject intrinsic mutation and cannot be passed
// through structuredClone. Copy through their public readers for comparisons;
// retain real Maps/typed arrays and every existing value/identity assertion.
function copyObservedData(value, seen = new Map()) {
  if (!value || typeof value !== "object") return value;
  if (seen.has(value)) return seen.get(value);
  if (ArrayBuffer.isView(value)) return structuredClone(value);
  const copy = value instanceof Map ? new Map() : Array.isArray(value) ? [] : {};
  seen.set(value, copy);
  if (value instanceof Map) {
    value.forEach((item, key) => copy.set(copyObservedData(key, seen), copyObservedData(item, seen)));
  } else {
    for (const [key, item] of Object.entries(value)) copy[key] = copyObservedData(item, seen);
  }
  return copy;
}

globalThis.devicePixelRatio = 1;
globalThis.window = { location: { search: "" }, setTimeout, clearTimeout,
  btoa: value => Buffer.from(value, "binary").toString("base64") };
const canvasPaths = [];
globalThis.Path2D = class { constructor(data = "") { this.data = data; canvasPaths.push(data); } };
const solverInputs = [];
const strokes = [];
const timings = { solverMs: 0, geometryMs: 0 };
const observations = { geometryBuilds: 0 };
globalThis.__multiYarnTimings = timings;
globalThis.__multiYarnSolverInputs = solverInputs;
globalThis.__multiYarnObservations = observations;
const server = await createServer({ appType: "custom", logLevel: "silent",
  server: { middlewareMode: true }, plugins: [{ name: "observe-multi-yarn", enforce: "pre",
    transform(source, id) {
      const file = id.replaceAll("\\", "/");
      if (file.endsWith("/src/simulation/yarnLengthSolver.js")) {
        return source.replace("export function solveFeedYarnLengths(", "function observedSolve(") +
          `\nexport function solveFeedYarnLengths(args) {
            globalThis.__multiYarnSolverInputs.push(args.feeds.flatMap(feed => feed.yarns.map(yarn => yarn.yarnLengthCmPer100Needles)));
            const start = performance.now();
            try { return observedSolve(args); }
            finally { globalThis.__multiYarnTimings.solverMs += performance.now() - start; }
          }`;
      }
      if (file.endsWith("/src/simulation/yarnPathGeometry.js")) {
        return source.replace("export function buildYarnPathGeometry(", "function observedGeometry(") +
          `\nexport function buildYarnPathGeometry(args) {
            globalThis.__multiYarnObservations.geometryBuilds++;
            const start = performance.now();
            try { return observedGeometry(args); }
            finally { if (!args.measurementWindow) globalThis.__multiYarnTimings.geometryMs += performance.now() - start; }
          }`;
      }
    },
  }] });
try {
  {
  // Exact shared-resolver fixture and assertions migrated before PBR lifecycle retirement.
  const snapshots = await server.ssrLoadModule("/src/simulation/simulationSnapshot.js");
  const resolver = await server.ssrLoadModule("/src/simulation/yarnRenderItems.js");
  const primary = { color: "#123456", diameter: .24, texture: null, enabled: true };
  const material = (ref, slot = "baseColor") => ({ ...primary, assetMaterial: true,
    texture: { enabled: true, pbr: { [slot]: { assetRef: ref }, physicalRepeatLengthMm: 8 } } });
  function scene(materials, { double = false, visibleYarnId = null, snapshot = null } = {}) {
    if (!snapshot) {
      const links = materials.map((_, index) => ({ index, row: index, layer: "front" }));
      const maps = () => new Map(links.map(link => [link.index, `M ${link.index * 10} 0 L ${link.index * 10 + 10} 0`]));
      const strands = Array.from({ length: double ? 2 : 1 }, (_, yarnIndex) => ({
        yarnIndex, modelPathByLink: maps(), resolvedPathByLink: maps(),
      }));
      snapshot = snapshots.createSimulationSnapshot({ yarnPathLinks: links, yarnStrands: strands,
        activeYarnPlies: [primary], feedCount: materials.length,
        feedYarnPlies: new Map(materials.map((ply, index) => [index,
          double && index === 1 ? [ply, ply] : [ply]])),
        feedYarnIds: new Map(materials.map((_, index) => [index,
          double && index === 1 ? ["A", "B"] : ["A"]])),
        yarnLibrary: [], normalizedYarnSequence: { width: 1, height: materials.length, pixels: materials.map(() => 0) },
        palette: [primary.color], hasYarnSequenceMask: false, machineGauge: 32, stitchWidth: 1,
        canvasWidth: 200, canvasHeight: 100,
      });
    }
    return { snapshot, renderItems: resolver.resolveYarnRenderItems({ snapshot, visibleYarnId }),
      yarnPathLinks: snapshot.yarnPathLinks, yarnStrands: snapshot.yarnStrands,
      canvasWidth: 200, canvasHeight: 100, stitchWidth: 1, machineGauge: 32,
      structureLineStyle: null };
  }
  const ref = "synthetic-shared-resolver-fixture";
  const input = scene([material(ref), material(ref), material(ref)], { double: true });
  const filtered = scene([], { snapshot: input.snapshot, visibleYarnId: "B" });
  assert.deepEqual(input.renderItems.strandLinks.map(links => links.map(link => link.index)), [[0, 1, 2], [1]],
    "The shared resolver owns active unfiltered per-strand links.");
  assert.deepEqual(filtered.renderItems.strandLinks, input.renderItems.strandLinks,
    "Visibility cannot change the per-strand accumulated UV domain.");
  }
  const [{ createClassic2dRenderer }, { Bimp }, { yarnAssetRegistry }, { createYarnAsset }] = await Promise.all([
    "/src/simulation/classic2dRenderer.js", "/src/lib/Bimp.js",
    "/src/yarnTexture/yarnAssetRegistry.js", "/src/domain/yarnLibrary.js",
  ].map(file => server.ssrLoadModule(file)));
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  function canvas() {
    const saved = [];
    const context = { clearRect() {},
      save() { saved.push({ ...this }); }, restore() { Object.assign(this, saved.pop()); }, drawImage() {},
      stroke(path) { strokes.push({ path: path.data, color: this.strokeStyle, width: this.lineWidth,
        alpha: this.globalAlpha, shadow: this.shadowBlur, shadowColor: this.shadowColor,
        shadowX: this.shadowOffsetX, shadowY: this.shadowOffsetY,
        composite: this.globalCompositeOperation, lineCap: this.lineCap, lineJoin: this.lineJoin }); },
      createPattern: () => ({}), globalAlpha: 1, globalCompositeOperation: "source-over",
      shadowBlur: 3, shadowColor: "rgba(1,2,3,0.4)", shadowOffsetX: 2, shadowOffsetY: -1,
      strokeStyle: "#000", lineWidth: 1,
      lineCap: "butt", lineJoin: "miter" };
    const element = { width: 640, height: 480, style: {}, getContext(type) {
      if (type === "2d") return context;
      throw new Error("Classic must use Canvas 2D");
    } };
    return element;
  }
  const canvases = new Map(["back", "mid", "front"].map(id => [id, canvas()]));
  globalThis.document = { createElement: canvas, getElementById(id) {
    return id === "sim-container" ? { getBoundingClientRect: () => ({ width: 640, height: 480 }) } : canvases.get(id);
  } };
  const slots = ["baseColor", "normal", "roughness", "height", "ambientOcclusion"];
  const library = ["A", "B", "C"].map((id, index) => ({ ...createYarnAsset(id, id), pbr: {
    ...Object.fromEntries(slots.map(slot => [slot, {
      assetRef: yarnAssetRegistry.register(async () => new Blob([bytes], { type: "image/png" })),
      fileName: id + "_" + slot + ".png", mimeType: "image/png", byteLength: bytes.length,
    }])), physicalRepeatLengthMm: [8, 15, 10][index],
  } }));
  const feed = (...pairs) => ({ yarns: pairs.map(([yarnId, length]) => ({ yarnId,
    yarnLengthCmPer100Needles: length, tensionCN: null, placement: "parallel" })) });
  const primary = { color: "#999999", diameter: 0.24, enabled: true, texture: null };
  async function render(feeds, options = {}) {
    solverInputs.length = 0; canvasPaths.length = 0; strokes.length = 0;
    for (const key of Object.keys(timings)) timings[key] = 0;
    const start = performance.now();
    const inputSnapshot = structuredClone(feeds), assetSnapshot = structuredClone(library);
    const { width = 12, height = 4, scale = 1, plies = [primary], ...runtime } = options;
    const result = await observeYarnSimulation(server, [Bimp.empty(width, height, 0),
      Bimp.empty(1, height, 0), ["#999999"], scale, plies,
      { feeds, yarnLibrary: library, machineGauge: 32, ...runtime }]);
    const renderer = createClassic2dRenderer().mount({ backCanvas: canvases.get("back"),
      midCanvas: canvases.get("mid"), frontCanvas: canvases.get("front") });
    const scene = { result, args: result.snapshot, structureLineStyle: null,
      inputs: { feeds, library: runtime.yarnLibrary ?? library }, renderer };
    scene.paint = (structureLineStyle = scene.structureLineStyle) => {
      scene.structureLineStyle = structureLineStyle;
      canvasPaths.length = 0; strokes.length = 0;
      renderer.update({ ...result, stitchWidth: result.snapshot.stitchWidth, structureLineStyle });
      const paths = result.renderItems.items.map(item =>
        result.snapshot.yarnStrands[item.yarnIndex].resolvedPathByLink.get(item.link.index));
      assert.deepEqual(canvasPaths, paths, "Classic consumes each resolved snapshot path in shared order.");
      return paths;
    };
    scene.paths = scene.paint();
    scene.draws = [...result.renderItems.items];
    scene.solverInputs = [...solverInputs];
    scene.stats = { ...timings, totalMs: performance.now() - start };
    assert.deepEqual(feeds, inputSnapshot); assert.deepEqual(library, assetSnapshot);
    return scene;
  }
  function assertCanvasCenterlines(scene) {
    const expectedFrame = ["back", "front", "mid"].flatMap(layer =>
      scene.args.yarnStrands.flatMap(strand => scene.args.yarnPathLinks
        .filter(link => link.layer === layer)
        .map(link => strand.resolvedPathByLink.get(link.index))));
    assert.deepEqual(scene.paths, expectedFrame,
      "Canvas must draw each Assignment's own resolvedPath directly, in stable layer/slot order.");
  }
  function assertVisibilitySwitches(scene) {
    const { result, args } = scene;
    assert.equal(result.visibleYarnId, null);
    const allDraws = scene.draws, allPaths = scene.paths;
    const fixed = copyObservedData({ inputs: scene.inputs, strands: args.yarnStrands,
      results: result.yarnLengthSolverResults, metrics: result.yarnLengthMetrics,
      materials: args.feedYarnPlies });
    const geometryBuilds = observations.geometryBuilds, solverCalls = solverInputs.length;
    const belongs = (link, slot, id) => args.feedYarnIds.get(link.row % args.feedCount)?.[slot] === id;
    for (const requested of [...result.yarnIds, "not-an-assigned-yarn"]) {
      const selected = result.yarnIds.includes(requested) ? requested : null;
      assert.equal(result.setVisibleYarnId(requested), selected);
      assert.equal(result.visibleYarnId, selected);
      assert.equal(result.renderItems.visibleYarnId, selected);
      assert.equal(result.snapshot.yarnStrands, args.yarnStrands, "visibility must retain the captured strand objects.");
      assert.equal(result.renderItems.feedYarnPlies, args.feedYarnPlies, "visibility must retain material binding identities.");
      const expectedDraws = selected === null ? allDraws : allDraws.filter(draw =>
        !draw.legacyCompanion && belongs(draw.link, draw.yarnIndex, selected));
      const current = result.renderItems.items;
      assert.deepEqual(current.map(item => [item.link.index, item.yarnIndex, item.plyIndex]),
        expectedDraws.map(item => [item.link.index, item.yarnIndex, item.plyIndex]),
        "Shared decisions retain every selected Feed/slot in original order.");
      current.forEach((item, index) => {
        assert.equal(item.strand, expectedDraws[index].strand, "selection must reuse the same snapshot strand.");
        assert.equal(item.material, expectedDraws[index].material, "selection cannot rebind materials.");
      });
      const expectedPaths = selected === null ? allPaths : ["back", "front", "mid"].flatMap(layer =>
        args.yarnStrands.flatMap((strand, slot) => args.yarnPathLinks
          .filter(link => link.layer === layer && belongs(link, slot, selected))
          .map(link => strand.resolvedPathByLink.get(link.index))));
      assert.deepEqual(scene.paint(), expectedPaths,
        "Canvas must draw the selected Assignment's own resolved paths, including every matching Feed/slot.");
      assert.equal(observations.geometryBuilds, geometryBuilds, "visibility cannot rebuild geometry.");
      assert.equal(solverInputs.length, solverCalls, "visibility cannot invoke the Solver.");
      assert.deepEqual(copyObservedData({ inputs: scene.inputs, strands: args.yarnStrands,
        results: result.yarnLengthSolverResults, metrics: result.yarnLengthMetrics,
        materials: args.feedYarnPlies }), fixed,
      "visibility cannot mutate inputs, results, model/display paths or materials.");
    }
    scene.renderer.dispose();
    const stoppedDrawCalls = strokes.length;
    result.setVisibleYarnId(result.yarnIds[0] ?? null);
    scene.renderer.update({ ...result, stitchWidth: args.stitchWidth });
    assert.equal(strokes.length, stoppedDrawCalls, "a stopped preview cannot draw again through its selection setter.");
    assert.equal(observations.geometryBuilds, geometryBuilds, "visibility cannot rebuild geometry.");
    assert.equal(solverInputs.length, solverCalls, "visibility cannot invoke the Solver.");
  }
  // Software checks for the temporary display branch; these do not establish visual readability.
  {
    const scene = await render([feed(["A", 23], ["B", 24]), feed(["B", 24], ["A", 23])]);
    const { result, args } = scene;
    assert.equal(typeof scene.renderer.update, "function", "The trial needs a redraw-only switch");
    assert.equal(scene.structureLineStyle, null, "The trial is off by default");
    const snapshot = () => copyObservedData({ inputs: scene.inputs, strands: args.yarnStrands,
      links: args.yarnPathLinks, results: result.yarnLengthSolverResults, metrics: result.yarnLengthMetrics,
      validity: result.previewValidity, materials: args.feedYarnPlies });
    const before = snapshot(), builds = observations.geometryBuilds, solves = solverInputs.length;
    const colorsById = new Map();
    for (const id of [null, "A", "B", null]) {
      result.setVisibleYarnId(id);
      scene.paint(null);
      const normalStrokes = [...strokes];
      const colors = new Map([...result.yarnIds].sort().map((id, index) =>
        [id, ["#36c7ff", "#ff9854", "#bfa0ff", "#a8e063"][index % 4]]));
      scene.paint({ colors, lineWidth: devicePixelRatio });
      const current = result.snapshot;
      assert.equal(current.yarnStrands, args.yarnStrands, "Style switches retain the exact resolved paths");
      const expected = ["back", "front", "mid"].flatMap(layer => args.yarnStrands.flatMap((strand, slot) =>
        args.yarnPathLinks.filter(link => link.layer === layer &&
          (id === null || args.feedYarnIds.get(link.row % args.feedCount)[slot] === id))
          .map(link => ({ path: strand.resolvedPathByLink.get(link.index),
            id: args.feedYarnIds.get(link.row % args.feedCount)[slot] }))));
      assert.deepEqual(strokes.map(stroke => stroke.path), expected.map(item => item.path),
        "All visible Assignment paths retain their original order and exact coordinates");
      strokes.forEach((stroke, index) => {
        const yarnId = expected[index].id;
        if (colorsById.has(yarnId)) assert.equal(stroke.color, colorsById.get(yarnId));
        colorsById.set(yarnId, stroke.color);
        assert.equal(stroke.width, devicePixelRatio);
        assert.equal(stroke.alpha, 1); assert.equal(stroke.shadow, 0);
      });
      assert.deepEqual(scene.structureLineStyle.colors, colorsById.size === 2
        ? colorsById : scene.structureLineStyle.colors);
      scene.paint(null);
      assert.deepEqual(strokes, normalStrokes,
        "Closing restores color, width, alpha, shadow, compositing, line caps/joins and draw order");
      assert.equal(result.visibleYarnId, id);
      assert.deepEqual(snapshot(), before, "Paths, metrics, Solver, inputs and materials are unchanged");
      assert.equal(observations.geometryBuilds, builds); assert.equal(solverInputs.length, solves);
    }
    assert.equal(new Set(colorsById.values()).size, 2, "Cross-slot Yarn IDs retain distinct colors");
    scene.renderer.dispose();
    const drawCount = strokes.length;
    scene.renderer.update({ ...result, stitchWidth: args.stitchWidth,
      structureLineStyle: { colors: colorsById, lineWidth: devicePixelRatio } });
    assert.equal(strokes.length, drawCount, "Stopped previews cannot be redrawn by the trial");
    assert.equal(observations.geometryBuilds, builds); assert.equal(solverInputs.length, solves);
  }
  const duplicate = await render([feed(["A", 23], ["A", 23])]);
  assert.deepEqual(duplicate.result.yarnIds, ["A"], "the view choices must deduplicate actual Assignment Yarn IDs.");
  assert.deepEqual(duplicate.solverInputs, [[23]], "identical targets in the same Feed must be solved once, then retain independent slot results.");
  assert.equal(duplicate.result.yarnLengthSolverResults.length, 2);
  assert.notEqual(duplicate.result.yarnLengthSolverResults[0].solvedPathByLink,
    duplicate.result.yarnLengthSolverResults[1].solvedPathByLink);
  assertVisibilitySwitches(duplicate);
  for (const pairs of [[["A", 23]], [["A", 23], ["B", 21]], [["A", 23], ["B", 21], ["C", 25]]]) {
    const scene = await render([feed(...pairs)]);
    assert.deepEqual(scene.result.yarnIds, pairs.map(([id]) => id));
    assert.equal(scene.args.yarnStrands.length, pairs.length);
    const refs = new Set(pairs.map(([id]) => library.find(yarn => yarn.id === id).pbr.baseColor.assetRef));
    assert.deepEqual(new Set(scene.draws.map(draw => draw.material.texture.pbr.baseColor.assetRef)), refs);
    const results = scene.result.yarnLengthSolverResults;
    assert.equal(results.length, pairs.length);
    assert.ok(results.every(result => result.converged));
    assert.equal(new Set(results.map(result => result.solvedLoopHeight)).size, pairs.length);
    for (const result of results) {
      const track = scene.args.yarnStrands[result.yarnIndex];
      for (const [index, path] of result.solvedPathByLink) assert.equal(track.modelPathByLink.get(index), path);
    }
    for (const draw of scene.draws) {
      const slot = scene.args.feedYarnPlies.get(0).indexOf(draw.material);
      assert.ok(slot >= 0, "each draw must retain its assigned material identity.");
      assert.ok([...scene.args.yarnStrands[slot].modelPathByLink.values()].includes(draw.modelPathData),
        "each Assignment must render its own model centerline.");
      assert.equal(draw.normalOffsetModel, 0,
        "explicit Assignments must have zero slot-dependent normal offset.");
    }
    const orderByLayer = new Map();
    for (const draw of scene.draws) {
      const order = orderByLayer.get(draw.layer) ?? [];
      const index = scene.args.feedYarnPlies.get(0).indexOf(draw.material);
      if (order.at(-1) !== index) order.push(index);
      orderByLayer.set(draw.layer, order);
    }
    for (const order of orderByLayer.values()) order.forEach((index, position) =>
      assert.equal(index, position % pairs.length, "each layer draws stable slot order on every frame."));
    assertVisibilitySwitches(scene);
  }
  const failed = await render([feed(["A", 23], ["B", 8])]);
  assert.equal(failed.result.yarnLengthSolverResults[0].converged, true);
  assert.equal(failed.result.yarnLengthSolverResults[1].status, "UNREACHABLE_TARGET");
  assertVisibilitySwitches(failed);
  const base = await render([feed(["A", 0], ["B", 0])]);
  assert.deepEqual(copyObservedData(failed.args.yarnStrands[1].modelPathByLink), copyObservedData(base.args.yarnStrands[1].modelPathByLink));
  assert.notDeepEqual(copyObservedData(failed.args.yarnStrands[0].modelPathByLink), copyObservedData(base.args.yarnStrands[0].modelPathByLink));
  assertVisibilitySwitches(base);
  const firstFailed = await render([feed(["A", 8], ["B", 23])]);
  assert.equal(firstFailed.result.yarnLengthSolverResults[0].status, "UNREACHABLE_TARGET");
  assert.equal(firstFailed.result.yarnLengthSolverResults[1].converged, true);
  assert.deepEqual(copyObservedData(firstFailed.args.yarnStrands[0].modelPathByLink), copyObservedData(base.args.yarnStrands[0].modelPathByLink));
  assert.notDeepEqual(copyObservedData(firstFailed.args.yarnStrands[1].modelPathByLink), copyObservedData(base.args.yarnStrands[1].modelPathByLink));
  const reuseFeeds = [feed(["A", 23], ["B", 21]), feed(["C", 25], ["A", 23]), feed(["A", 23], ["B", 21])];
  const reusedLibrary = library.map(asset => ({ ...asset, pbr: { ...asset.pbr,
    ...Object.fromEntries(slots.map(slot => [slot, { ...asset.pbr[slot],
      assetRef: yarnAssetRegistry.register(async () => new Blob([bytes], { type: "image/png" })),
    }])) } }));
  const cold = await render(reuseFeeds, { height: 6, yarnLibrary: reusedLibrary });
  assert.deepEqual(cold.result.yarnIds, ["A", "B", "C"]);
  assertVisibilitySwitches(cold);
  const repeated = await render(reuseFeeds, { height: 6, scale: 2, yarnLibrary: reusedLibrary });
  assert.deepEqual(repeated.solverInputs, [], "zoom reuses all per-slot Solver results.");
  // Retired: deleted texture-brush cache, Solid/Auto selection and ready-image frames.
  const solid = await render([feed(["A", 23], ["B", 21], ["C", 25])]);
  assert.equal(solid.args.yarnStrands.length, 3);
  assert.equal(solid.paths.length, solid.args.yarnPathLinks.length * 3,
    "Classic must still draw all three Assignment centerlines.");
  assertCanvasCenterlines(solid);
  assertVisibilitySwitches(solid);
  const asymmetric = await render([feed(["A", 23]), feed(["A", 23], ["B", 21], ["C", 25])]);
  assert.equal(asymmetric.args.feedYarnPlies.get(0).length, 1);
  assert.equal(asymmetric.args.feedYarnPlies.get(1).length, 3);
  const extra = await render([feed(["A", 23], ["B", 21], ["C", 25], ["A", 23], ["B", 21])]);
  assert.equal(extra.args.yarnStrands.length, 5, "N must not be capped to two or three.");
  assert.deepEqual(extra.solverInputs, [[23, 21, 25]]);
  const { normalizeSingleJerseyCamProgram } = await server.ssrLoadModule("/src/actions/singleJerseyCamProgram.js");
  const oldCam = normalizeSingleJerseyCamProgram({ tracks: [["K"]] });
  const legacy = await render(oldCam.feeds);
  assert.deepEqual(legacy.result.yarnIds, [String(oldCam.feeds[0].yarns[0].yarnId)],
    "normalized old projects retain their actual default Assignment ID, including numeric zero.");
  assert.equal(legacy.args.yarnStrands.length, 1);
  assert.equal(legacy.args.feedYarnPlies.get(0)[0], legacy.args.activeYarnPlies[0]);
  // The retired PBR facade emitted an initial and ready-image frame.
  // Classic paths retain the same per-frame count and order.
  assertCanvasCenterlines(legacy);
  const { FIXED_PREVIEW_YARN_PLIES } = await server.ssrLoadModule("/src/domain/yarnMaterial.js");
  const fixedMachine = await render([feed(["unassigned", 0])], {
    yarnLibrary: [], plies: FIXED_PREVIEW_YARN_PLIES });
  assert.equal(fixedMachine.args.activeYarnPlies.length, 1);
  assert.equal(FIXED_PREVIEW_YARN_PLIES[0].lengthScaleY, 1);
  assert.equal(fixedMachine.result.previewValidity, "DESIGN_PREVIEW");
  assertCanvasCenterlines(fixedMachine);
  // Explicit-input pure renderer fixtures remain supported independently of the removed editing UI.
  const patternPreview = await render(null);
  assert.equal(patternPreview.args.feedYarnPlies.size, 0);
  assert.equal(patternPreview.args.yarnStrands.length, 1);
  assert.equal(patternPreview.result.yarnLengthSolverResults.length, 0);
  assert.equal(patternPreview.result.previewValidity, "DESIGN_PREVIEW");
  assertCanvasCenterlines(patternPreview);
  assert.deepEqual(patternPreview.result.yarnIds, [], "pre-arrangement preview must not infer choices from the material library.");
  const legacyPlies = await render(null, { plies: library.slice(0, 2).map(asset => ({
    ...primary, texture: { pbr: asset.pbr, enabled: true },
  })) });
  assert.equal(legacyPlies.args.activeYarnPlies.length, 2);
  assert.deepEqual(legacyPlies.result.yarnIds, [], "Legacy additional plies cannot become Assignment choices.");
  assert.deepEqual(new Set(legacyPlies.draws.map(draw => draw.material.texture.pbr.baseColor.assetRef)),
    new Set(library.slice(0, 2).map(asset => asset.pbr.baseColor.assetRef)), "legacy yarnPlies PBR remains active without Feed slots.");
  assert.ok(legacyPlies.draws.every(draw => draw.normalOffsetModel === 0),
    "legacy plies without Feed Assignments keep their existing unshifted centerline.");
  const legacyWithId = await render([feed(["A", 0])], { yarnLibrary: [],
    plies: [primary, { ...primary, color: "#ff0000" }] });
  assert.deepEqual(legacyWithId.result.yarnIds, ["A"]);
  assert.equal(legacyWithId.paths.length, legacyWithId.args.yarnPathLinks.length * 2,
    "all-yarn view preserves compatible Legacy additional plies.");
  assertVisibilitySwitches(legacyWithId);
  const unusedFeed = await render([feed(["A", 0]), feed(["B", 0]), feed(["C", 0])],
    { height: 1 });
  assert.deepEqual(unusedFeed.result.yarnIds, ["A"], "unused Feed IDs cannot appear among actual drawing choices.");
  assertVisibilitySwitches(unusedFeed);
  const relaxed = (length = 8, ratio = 3) => ({ yarnId: "B", lengthInputMode: "relaxedWithDraft",
    relaxedLengthCmPer100Needles: length, draftRatio: ratio, tensionCN: 4, placement: "parallel" });
  const processFeeds = [{ yarns: [feed(["A", 23]).yarns[0], relaxed()] }];
  const drafted = await render(processFeeds);
  assert.deepEqual(drafted.solverInputs, [[23, 24]], "Solver receives only the resolved numerical targets.");
  assert.equal(drafted.result.previewValidity, "VALIDATED");
  const draftedResult = drafted.result.yarnLengthSolverResults[1];
  assert.equal(draftedResult.status, "CONVERGED");
  assert.equal(draftedResult.lengthInput.relaxedLengthCmPer100Needles, 8);
  assert.equal(draftedResult.lengthInput.draftRatio, 3);
  assert.equal(draftedResult.lengthInput.effectiveTargetLengthCmPer100Needles, 24);
  const reusedDraft = await render(processFeeds, { scale: 2 });
  assert.deepEqual(reusedDraft.solverInputs, [], "identical facts may reuse the existing bounded cache.");
  const equalProduct = await render([{ yarns: [processFeeds[0].yarns[0], relaxed(10, 2.4)] }]);
  assert.deepEqual(equalProduct.solverInputs, [[23, 24]], "equal product with changed facts invalidates cache.");
  const changedSource = equalProduct.result.yarnLengthSolverResults[1].lengthInput;
  assert.equal(changedSource.relaxedLengthCmPer100Needles, 10);
  assert.equal(changedSource.draftRatio, 2.4);
  assert.notEqual(changedSource.inputSignature, draftedResult.lengthInput.inputSignature);
  const { draftRatio: unusedRatio, ...missingRatio } = relaxed();
  const incomplete = await render([{ yarns: [processFeeds[0].yarns[0], missingRatio] }]);
  assert.deepEqual(incomplete.solverInputs, [[23]]);
  assert.equal(incomplete.result.previewValidity, "PARTIAL", "incomplete relaxed assignment prevents false VALIDATED.");
  assert.equal(incomplete.result.yarnLengthSolverResults.length, 1);
  assert.equal(incomplete.args.yarnStrands.length, 2,
    "an Assignment without an effective target still retains its own preview centerline.");
  assertCanvasCenterlines(incomplete);
  assertVisibilitySwitches(incomplete);
  const allIncomplete = await render([{ yarns: [missingRatio] }]);
  assert.equal(allIncomplete.result.previewValidity, "DESIGN_PREVIEW", "incomplete input alone has no effective solve target.");
  const direct24 = await render([feed(["A", 23], ["B", 24])], { visibleYarnId: "B" });
  assert.equal(direct24.result.visibleYarnId, "B", "a redraw may retain an existing selection without changing solve input.");
  assert.deepEqual(direct24.paths, ["back", "front", "mid"].flatMap(layer => direct24.args.yarnPathLinks
    .filter(link => link.layer === layer).map(link => direct24.args.yarnStrands[1].resolvedPathByLink.get(link.index))));
  assert.deepEqual(direct24.result.yarnLengthSolverResults.map(result => result.solvedLengthCmPer100Needles),
    drafted.result.yarnLengthSolverResults.map(result => result.solvedLengthCmPer100Needles),
    "resolved target must have zero numerical drift against the existing direct solver input.");
  console.log("PASS: 1/2/3/N Assignment geometry/material, zero slot offsets, Classic Yarn ID selection without re-solving/rebuilding, own paths, duplicate/cross-slot/unused IDs, no-target/PARTIAL/Legacy, failure/cache/transform regressions.");
} finally {
  await server.close();
  delete globalThis.__multiYarnTimings; delete globalThis.__multiYarnSolverInputs;
  delete globalThis.__multiYarnObservations;
}
