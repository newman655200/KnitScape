import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";
import { observeYarnSimulation } from "./lib/yarn-simulation-observation.mjs";

globalThis.devicePixelRatio = 1;

const pathData = [];
globalThis.Path2D = class Path2D {
  constructor(data = "") {
    this.data = data;
    pathData.push(data);
  }
};

function createContext() {
  return {
    clearRect() {},
    save() {},
    restore() {},
    stroke() {},
    createPattern() {
      return null;
    },
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    lineCap: "round",
    lineJoin: "round",
    lineWidth: 1,
    strokeStyle: "#000",
  };
}

const canvases = new Map(
  ["back", "mid", "front"].map((id) => [
    id,
    {
      id,
      width: 0,
      height: 0,
      style: {},
      getContext: () => createContext(),
    },
  ])
);

const viewport = { width: 320, height: 240 };
const documentFixture = {
  createTreeWalker: () => ({}),
  getElementById(id) {
    if (id === "sim-container") {
      return { getBoundingClientRect: () => ({ ...viewport }) };
    }
    return canvases.get(id);
  },
};

let geometryCalls = 0;
globalThis.__countYarnLengthGeometryCall = () => { geometryCalls += 1; };
const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [{
    name: "count-yarn-geometry",
    enforce: "pre",
    transform(source, id) {
      if (id.replaceAll("\\", "/").endsWith("/src/simulation/yarnPathGeometry.js")) {
        return source.replace("export function buildYarnPathGeometry(", "function measuredBuildYarnPathGeometry(") +
          `\nexport function buildYarnPathGeometry(options) {
            if (!options.measurementWindow) globalThis.__countYarnLengthGeometryCall();
            return measuredBuildYarnPathGeometry(options);
          }\n`;
      }
    },
  }],
});
globalThis.document = documentFixture;

try {
  const [{ createClassic2dRenderer }, { Bimp }, constants] = await Promise.all([
    server.ssrLoadModule("/src/simulation/classic2dRenderer.js"),
    server.ssrLoadModule("/src/lib/Bimp.js"),
    server.ssrLoadModule("/src/constants.js"),
  ]);

  const renderer = createClassic2dRenderer().mount({ backCanvas: canvases.get("back"),
    midCanvas: canvases.get("mid"), frontCanvas: canvases.get("front") });
  function draw(observation) {
    for (const canvas of canvases.values()) {
      canvas.width = observation.canvasWidth; canvas.height = observation.canvasHeight;
    }
    renderer.update({ ...observation, stitchWidth: observation.snapshot.stitchWidth });
    renderer.suspend();
  }
  const result = await observeYarnSimulation(server, [
    Bimp.empty(4, 8, 0),
    new Bimp(1, 8, Array(8).fill(0)),
    ["#cc3366"],
    1,
    constants.DEFAULT_YARN_PLIES,
    {
      machineGauge: 7,
    }
  ]);
  draw(result);

  assert.equal(result.yarnLengthMetrics.gauge, 7);
  assert.equal(
    result.yarnLengthMetrics.needlePitchMm,
    3.6285714285714286
  );
  assert.ok(
    Math.abs(
      result.yarnLengthMetrics.totalPathLengthStitchUnits -
        94.76508273180484
    ) < 1e-9
  );
  assert.equal(result.yarnLengthMetrics.effectiveLoopCount, 32);
  assert.ok(
    Math.abs(result.yarnLengthMetrics.cmPer100Loops - 107.45683488338587) <
      1e-9
  );
  // The old 195 included four module-init Path2D glyphs from constants.js:59-62.
  // C1 removes those editing icons; all 191 actual yarn paths remain protected.
  const retiredEditingGlyphs = 4;
  assert.equal(pathData.length, 195 - retiredEditingGlyphs);
  assert.equal(new Set(pathData.filter(Boolean)).size, 195 - retiredEditingGlyphs);
  for (const canvas of canvases.values()) {
    assert.deepEqual([canvas.width, canvas.height], [320, 240]);
  }

  const [
    { Pattern },
    { ProcessModel },
    { YarnModel },
    { buildYarnPathGeometry },
    { pathEndpoints },
  ] = await Promise.all([
    server.ssrLoadModule("/src/simulation/Pattern.js"),
    server.ssrLoadModule("/src/simulation/ProcessModel.js"),
    server.ssrLoadModule("/src/simulation/YarnModel.js"),
    server.ssrLoadModule("/src/simulation/yarnPathGeometry.js"),
    server.ssrLoadModule("/src/simulation/rowLengthLoopModel.js"),
  ]);
  const pattern = Bimp.empty(12, 1, 0);
  const patternSnapshot = Array.from(pattern.pixels);
  const feed = (...lengths) => [{
    yarns: lengths.map((length, index) => ({
      yarnId: `yarn-${index}`,
      yarnLengthCmPer100Needles: length,
      tensionCN: null,
      placement: "parallel",
    })),
  }];
  async function preview(feeds, inputPattern = pattern, {
    scale = 1,
    palette = ["#cc3366"],
    yarnPlies = constants.DEFAULT_YARN_PLIES,
    ...options
  } = {}) {
    const snapshot = structuredClone(feeds);
    const pixels = Array.from(inputPattern.pixels);
    const start = pathData.length;
    const geometryCallsBefore = geometryCalls;
    const output = await observeYarnSimulation(server, [
      inputPattern,
      Bimp.empty(1, inputPattern.height, 0),
      palette,
      scale,
      yarnPlies,
      {
        machineGauge: 32,
          ...(feeds === undefined ? {} : { feeds }),
        ...options,
      }
    ]);
    draw(output);
    assert.equal(geometryCalls, geometryCallsBefore + 1,
      "One shared diameter profile builds exactly one full preview geometry.");
    assert.deepEqual(feeds, snapshot, "preview must not mutate Feed Yarn data.");
    assert.deepEqual(Array.from(inputPattern.pixels), pixels);
    assert.deepEqual(Array.from(pattern.pixels), patternSnapshot);
    const paths = output.renderItems.items.map(item =>
      output.snapshot.yarnStrands[item.yarnIndex].resolvedPathByLink.get(item.link.index));
    assert.deepEqual(pathData.slice(start), paths, "Classic must consume the snapshot paths in resolved order.");
    return { ...output, paths };
  }
  function geometryAt(modelLoopHeight = null, inputPattern = pattern) {
    const stitchPattern = new Pattern(inputPattern.pad(1, 0, 0));
    const graph = new YarnModel(new ProcessModel(stitchPattern).cn);
    const geometry = buildYarnPathGeometry({
      pattern: inputPattern,
      stitchPattern,
      yarnGraph: graph,
      canvasWidth: 320,
      canvasHeight: 240,
      primaryLengthScaleY: 1,
      primaryYarnDiameter: 0.24,
      machineGauge: 32,
      modelLoopHeight,
    });
    return { geometry, needleX: graph.contactNodes.map((node) => node.x) };
  }
  const design = (await preview());
  const base = geometryAt();
  const modelSnapshot = [...base.geometry.modelPathByLink];
  const canvasSnapshot = [...base.geometry.resolvedPathByLink];
  const lengths = [21, 23, 27];
  const finalPreviews = [];
  for (const length of lengths) finalPreviews.push((await preview(feed(length))));
  const rebuilt = (await preview(structuredClone(feed(27)), new Bimp(12, 1, [...pattern.pixels])));
  assert.deepEqual(rebuilt.paths, finalPreviews[2].paths);
  const modelPaths = output => output.snapshot.yarnStrands.map(strand => [...strand.modelPathByLink]);
  for (const output of finalPreviews) {
    const candidate = {
      needleX: output.snapshot.contacts.map(node => node.x),
      geometry: { yarnPathLinks: output.snapshot.yarnPathLinks.map(
        ({ sourceOccurrenceId, targetOccurrenceId, ...link }) => link) },
    };
    assert.deepEqual(candidate.needleX, base.needleX, "X needle positions stay fixed.");
    assert.deepEqual(candidate.geometry.yarnPathLinks, base.geometry.yarnPathLinks);
    assert.deepEqual(modelPaths(output), [modelSnapshot]);
    const canvasPaths = base.geometry.resolvedPathByLink;
    const expectedPaths = ["back", "front", "mid"].flatMap((layer) =>
      base.geometry.yarnPathLinks
        .filter((link) => link.layer === layer)
        .map((link) => canvasPaths.get(link.index))
        .filter(Boolean)
    );
    assert.deepEqual(output.paths, expectedPaths, "draw must consume the base Canvas paths.");
    assert.deepEqual(output.paths, design.paths);
    assert.deepEqual((await preview()).paths, design.paths, "the parameterized unsolved geometry must remain unchanged.");
  }
  for (let index = 0; index < lengths.length; index++) {
    const originalResult = (await preview(feed(lengths[index])));
    (await preview());
    const repeated = (await preview(structuredClone(feed(lengths[index]))));
    assert.deepEqual(originalResult.paths, finalPreviews[index].paths);
    assert.deepEqual(repeated.paths, finalPreviews[index].paths);
  }

  for (const displayOptions of [
    { scale: 0.6 },
    { palette: ["#224466"] },
    { yarnPlies: constants.DEFAULT_YARN_PLIES.map((ply) => ({
      ...ply, color: "#224466", texture: { enabled: false, textureSize: 512 },
    })) },
  ]) {
    assert.deepEqual(modelPaths(await preview(feed(27), pattern, displayOptions)), [modelSnapshot]);
  }
  Object.assign(viewport, { width: 640, height: 480 });
  const resized = (await preview(feed(27)));
  assert.deepEqual(modelPaths(resized), [modelSnapshot]);
  assert.notDeepEqual(resized.paths, finalPreviews[2].paths, "Canvas resize must still redraw display geometry.");
  Object.assign(viewport, { width: 320, height: 240 });

  assert.deepEqual(modelPaths(await preview(feed("27"), pattern, { machineGauge: "32" })), [modelSnapshot]);
  for (const input of [Bimp.empty(14, 1, 0), Bimp.empty(12, 2, 0),
    new Bimp(12, 1, [...pattern.pixels].map((pixel, index) => index === 3 ? 3 : pixel))]) {
    assert.deepEqual((await preview(feed(27), input)).paths, (await preview(feed(0), input)).paths);
  }
  for (const options of [{ machineGauge: 30 }, ...[{ diameter: 0.3 }, { lengthScaleY: 1.05 }].map(change => ({
    yarnPlies: constants.DEFAULT_YARN_PLIES.map((ply, index) => index === 0 ? { ...ply, ...change } : ply),
  }))]) {
    assert.deepEqual((await preview(feed(27), pattern, options)).paths, (await preview(feed(0), pattern, options)).paths);
  }
  const doubleBase = await preview(feed(0, 0));
  assert.deepEqual((await preview(feed(21, 23))).paths, doubleBase.paths);
  for (const invalid of [undefined, null, "", 0, -1, NaN, "invalid", Infinity]) {
    const fallback = (await preview(feed(invalid)));
    assert.deepEqual(fallback.paths, design.paths);
  }
  const unreachable = (await preview(feed(100)));
  assert.deepEqual(unreachable.paths, design.paths);
  const multipleYarns = (await preview(feed(23, 21)));
  assert.equal(multipleYarns.paths.length, finalPreviews[1].paths.length * 2,
    "both Feed Yarn geometries must be drawn while single-Yarn baselines remain unchanged.");
  assert.deepEqual(multipleYarns.paths, doubleBase.paths);
  const secondaryOnly = (await preview(feed(null, 23)));
  assert.equal(secondaryOnly.paths.length, design.paths.length * 2,
    "both yarns retain their base paths.");
  assert.deepEqual(secondaryOnly.paths, doubleBase.paths);
  const extraFeed = (await preview([...feed(23), ...feed(21)]));
  assert.deepEqual(extraFeed.paths, finalPreviews[1].paths, "uncovered Feed must not disable valid covered Feed.");
  const multiCoursePattern = Bimp.empty(12, 8, 0);
  const multiCourse = geometryAt(null, multiCoursePattern).geometry;
  const mixedFeeds = (await preview([...feed(21), ...feed(27)], multiCoursePattern));
  assert.deepEqual(mixedFeeds.paths, (await preview([...feed(0), ...feed(0)], multiCoursePattern)).paths);
  const drawOrder = ["back", "front", "mid"].flatMap((layer) =>
    multiCourse.yarnPathLinks.filter((link) => link.layer === layer)
  );
  assert.equal(mixedFeeds.paths.length, drawOrder.length);
  const drawnPaths = new Map(drawOrder.map((link, index) => [link.index, mixedFeeds.paths[index]]));
  // Model C curves have six decimal places; convert their existing 1e-6 continuity tolerance.
  const endpointTolerance = multiCourse.stitchWidth * 1e-6;
  for (let index = 1; index < multiCourse.yarnPathLinks.length; index++) {
    const previous = multiCourse.yarnPathLinks[index - 1];
    const current = multiCourse.yarnPathLinks[index];
    const baselineEnd = pathEndpoints(multiCourse.resolvedPathByLink.get(previous.index)).end;
    const baselineStart = pathEndpoints(multiCourse.resolvedPathByLink.get(current.index)).start;
    if (Math.hypot(baselineEnd.x - baselineStart.x, baselineEnd.y - baselineStart.y) > endpointTolerance) continue;
    const end = pathEndpoints(drawnPaths.get(previous.index)).end;
    const start = pathEndpoints(drawnPaths.get(current.index)).start;
    assert.ok(
      Math.hypot(end.x - start.x, end.y - start.y) <= endpointTolerance,
      `shared endpoint ${previous.index}/${current.index} (courses ${previous.row}/${current.row}): ` +
        `Canvas dx=${end.x - start.x}, dy=${end.y - start.y}; ` +
        `Model dx=${(end.x - start.x) / multiCourse.stitchWidth}, dy=${(end.y - start.y) / multiCourse.stitchWidth}.`
    );
  }

  const distinctTopology = new Bimp(12, 2,
    Array.from({ length: 24 }, (_, index) => index === 15 ? 3 : 0));
  const distinctFeeds = (await preview([...feed(23), ...feed(23)], distinctTopology));
  assert.deepEqual(distinctFeeds.paths, (await preview([...feed(0), ...feed(0)], distinctTopology)).paths);
  assert.deepEqual([...base.geometry.modelPathByLink], modelSnapshot);
  assert.deepEqual([...base.geometry.resolvedPathByLink], canvasSnapshot);
  const { FIXED_PREVIEW_YARN_PLIES, FIXED_PREVIEW_YARN_PALETTE } = await server.ssrLoadModule("/src/domain/yarnMaterial.js");
  const fixedMachine = (await preview(feed(27), pattern, { yarnPlies: FIXED_PREVIEW_YARN_PLIES, palette: FIXED_PREVIEW_YARN_PALETTE }));
  assert.deepEqual(fixedMachine.paths, finalPreviews[2].paths, "fixed machine fallback preserves the original default geometry");
  assert.deepEqual(modelPaths(fixedMachine), modelPaths(finalPreviews[2]));

  const retired = /yarnLengthSolver|solveFeedYarnLengths|previewValidity|originalSolverResults/;
  for (const name of readdirSync("src", { recursive: true })) {
    const file = join("src", name);
    assert.doesNotMatch(name, retired);
    if (statSync(file).isFile()) assert.doesNotMatch(readFileSync(file, "utf8"), retired, file);
  }

  const [state, { readProjectPackage }, { loadJSON }, { createSingleJerseyExecutionInput },
    { computeYarnSimulation }, { resolveYarnLengthInput }, { feedYarnTable }] = await Promise.all([
    "/src/state.js", "/src/actions/projectPackage.js", "/src/actions/importers.js",
    "/src/components/singleJerseyExecutionInput.js", "/src/simulation/computeYarnSimulation.js",
    "/src/domain/yarnLengthInput.js", "/src/views/feedYarnTable.js",
  ].map(file => server.ssrLoadModule(file)));
  const sop = await readProjectPackage(new Blob([readFileSync("public/current-SOP.knitscape")]));
  assert.equal(loadJSON(sop.project, sop.registry), true);
  const { singleJerseyCamProgram: cam, needleArrangement, previewNeedleCount: width,
    previewCourseCount: height, machineGauge, yarnLibrary } = state.GLOBAL_STATE;
  const sopOptions = {
    pattern: createSingleJerseyExecutionInput(cam, needleArrangement, width, height),
    yarnSequence: Bimp.empty(1, height, 0), palette: FIXED_PREVIEW_YARN_PALETTE,
    yarnPlies: FIXED_PREVIEW_YARN_PLIES, machineGauge, yarnLibrary, canvasWidth: 640, canvasHeight: 480,
  };
  const cleared = structuredClone(cam.feeds);
  for (const feed of cleared) for (const yarn of feed.yarns) {
    assert.equal(resolveYarnLengthInput(yarn).status, "READY");
    delete yarn.lengthInputMode;
    delete yarn.relaxedLengthCmPer100Needles;
    delete yarn.draftRatio;
    yarn.yarnLengthCmPer100Needles = 0;
    assert.equal(resolveYarnLengthInput(yarn).status, "NOT_SET");
  }
  const full = computeYarnSimulation({ ...sopOptions, feeds: cam.feeds });
  const empty = computeYarnSimulation({ ...sopOptions, feeds: cleared });
  assert.equal(full.yarnStrands.length, 2);
  assert.equal(empty.yarnStrands.length, full.yarnStrands.length);
  for (const [index, strand] of full.yarnStrands.entries()) {
    const previous = empty.yarnStrands[index];
    assert.equal(strand.yarnIndex, previous.yarnIndex);
    for (const key of ["baseModelPathByLink", "baseDisplayPathByLink", "modelPathByLink", "resolvedPathByLink"]) {
      assert.ok(strand[key].size > 0);
      assert.deepEqual([...strand[key]], [...previous[key]], `SOP yarn ${index}: ${key}`);
    }
  }

  // Inspect the real Lit template, including evaluated translations and nested rows.
  function markup(value) {
    if (Array.isArray(value)) return value.map(markup).join("");
    if (value?.strings) return value.strings.map((part, i) => part + markup(value.values[i])).join("");
    if (Array.isArray(value?.values)) return markup(value.values);
    return typeof value === "string" || typeof value === "number" ? String(value) : "";
  }
  const table = markup(feedYarnTable());
  assert.doesNotMatch(table, /模型求解|ios-feed-col-solved|ios-solver-button|ios-solver-capsule|纱长求解/);
  for (const field of ["directTarget", "relaxedWithDraft", "draftRatio"]) {
    const inputs = table.match(new RegExp(`<input[^>]*data-length-field=${field}\\b`, "g"));
    assert.equal(inputs?.length, 8, `SOP table: ${field} inputs`);
  }
} finally {
  await server.close();
  delete globalThis.__countYarnLengthGeometryCall;
}

console.log("PASS: yarn simulation preserves the original fixture and renders independent Feed Yarn paths.");
