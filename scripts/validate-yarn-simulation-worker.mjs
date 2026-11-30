// W1-1: complete snapshot equality and asynchronous machine-preview lifecycle.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "vite";

assert.ok(existsSync("src/simulation/yarnSimulationWorker.js"),
  "W1 requires the Worker entry and its pure job handler");

// Preserve every value, Map insertion order and TypedArray element. Sort object
// keys only; no path, diagnostic, material field or numeric precision is dropped.
function serialize(value) {
  if (value instanceof Map) return { type: "Map", entries: [...value].map(([key, item]) => [serialize(key), serialize(item)]) };
  if (ArrayBuffer.isView(value)) return { type: value.constructor.name, elements: [...value].map(serialize) };
  if (Array.isArray(value)) return { type: "Array", elements: value.map(serialize) };
  if (value !== null && typeof value === "object") return { type: "Object",
    entries: Object.keys(value).sort().map(key => [key, serialize(value[key])]) };
  if (typeof value === "number") return { type: "number", value: Object.is(value, -0) ? "-0" : String(value) };
  return { type: typeof value, value: value === undefined ? "undefined" : value };
}
function firstDifference(expected, actual, location = "$") {
  if (Object.is(expected, actual)) return null;
  if (expected === null || actual === null || typeof expected !== "object" || typeof actual !== "object")
    return `${location}: expected ${JSON.stringify(expected)}, actual ${JSON.stringify(actual)}`;
  const left = Object.keys(expected), right = Object.keys(actual);
  if (JSON.stringify(left) !== JSON.stringify(right)) return `${location}: keys/length differ`;
  for (const key of left) {
    const difference = firstDifference(expected[key], actual[key], `${location}[${JSON.stringify(key)}]`);
    if (difference) return difference;
  }
  return null;
}
function equalData(actual, expected, label) {
  const left = serialize(expected), right = serialize(actual);
  const difference = firstDifference(left, right);
  assert.equal(difference, null, `${label}; first difference: ${difference}`);
}
// Verify the comparison itself detects differences ordinarily hidden by JSON.
assert.notDeepEqual(serialize(new Map([[1, 2], [3, 4]])), serialize(new Map([[3, 4], [1, 2]])));
assert.notDeepEqual(serialize({ a: undefined }), serialize({}));
assert.notDeepEqual(serialize(-0), serialize(0));
assert.notDeepEqual(serialize(new Float64Array([1, 2])), serialize(new Float64Array([1, 3])));

function renderMarkup(value) {
  if (value?.strings) return value.strings.map((text, index) => text + renderMarkup(value.values[index])).join("");
  if (Array.isArray(value)) return value.map(renderMarkup).join("");
  if (value?.values) return value.values.map(renderMarkup).join("");
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

// Pure Node: only browser drawing surfaces, timers and Worker transport are
// doubles. Project import, machine execution, computation and publishing are real.
const timers = new Map(); let timerId = 0;
globalThis.window = { location: { search: "" }, innerWidth: 1600,
  setTimeout(fn) { timers.set(++timerId, fn); return timerId; },
  clearTimeout(id) { timers.delete(id); }, addEventListener() {}, removeEventListener() {} };
const nodes = new Map();
let canvasClears = 0, canvasStrokes = 0;
globalThis.document = { createTreeWalker: () => ({}),
  getElementById(id) {
    if (!nodes.has(id)) nodes.set(id, { id, style: {}, width: 640, height: 480, hidden: true,
      getBoundingClientRect: () => ({ width: 640, height: 480, left: 0, top: 0 }),
      getContext: () => ({ clearRect() { canvasClears++; }, save() {}, restore() {}, stroke() { canvasStrokes++; } }),
      querySelector: () => null });
    return nodes.get(id);
  } };
globalThis.Path2D = class {};
globalThis.devicePixelRatio = 1;
const flushTimers = () => { const jobs = [...timers.values()]; timers.clear(); jobs.forEach(fn => fn()); };
const settle = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };

class FakeWorker {
  static instances = [];
  constructor(url, options) {
    assert.equal(options.type, "module");
    assert.match(String(url), /yarnSimulationWorker\.js/);
    this.messages = []; this.terminated = false; FakeWorker.instances.push(this);
  }
  postMessage(message) { this.messages.push(structuredClone(message)); }
  terminate() { this.terminated = true; }
  deliver(message) { this.onmessage?.({ data: structuredClone(message) }); }
  fail(message = "Worker loading failed") { this.onerror?.({ message, preventDefault() {} }); }
}
const createFakeWorker = () => new FakeWorker(new URL("../src/simulation/yarnSimulationWorker.js", import.meta.url), { type: "module" });

const server = await createServer({ configFile: false, appType: "custom", logLevel: "silent",
  cacheDir: process.env.KNITSCAPE_TEST_CACHE_DIR || path.join(os.tmpdir(), "knitscape-validation", "validation-cache", "yarn-simulation-worker-vite"),
  server: { middlewareMode: true } });
let runtime, registry;
try {
  const [computation, workerModule, snapshots, coordinatorModule, inputModule, material,
    state, importers, codec, assets, workbench] = await Promise.all([
    "/src/simulation/computeYarnSimulation.js", "/src/simulation/yarnSimulationWorker.js",
    "/src/simulation/simulationSnapshot.js", "/src/components/simulationCoordinator.js",
    "/src/components/singleJerseyExecutionInput.js", "/src/domain/yarnMaterial.js",
    "/src/state.js", "/src/actions/importers.js", "/src/actions/projectPackage.js",
    "/src/yarnTexture/yarnAssetRegistry.js", "/src/views/fabricTextureWorkbench.js",
  ].map(file => server.ssrLoadModule(file)));
  const { computeYarnSimulation, computeYarnSimulationData } = computation;
  const { handleYarnSimulationJob } = workerModule;
  const { createSimulationSnapshot, copySolverResults } = snapshots;
  const { createSimulationCoordinator } = coordinatorModule;
  assert.equal(typeof computeYarnSimulationData, "function");
  assert.equal(typeof handleYarnSimulationJob, "function");
  registry = assets.yarnAssetRegistry;
  const sop = await codec.readProjectPackage(new Blob([readFileSync("public/current-SOP.knitscape")]));
  assert.equal(importers.loadJSON(sop.project, sop.registry), true);
  const sopState = state.GLOBAL_STATE;
  const viewport = { canvasWidth: 640, canvasHeight: 480 };
  function optionsFor(current, width, height) {
    return { pattern: inputModule.createSingleJerseyExecutionInput(current.singleJerseyCamProgram,
      current.needleArrangement, width, height),
      yarnSequence: { width: 1, height, pixels: Array(height).fill(0) },
      palette: material.FIXED_PREVIEW_YARN_PALETTE, yarnPlies: material.FIXED_PREVIEW_YARN_PLIES,
      ...viewport, machineGauge: current.machineGauge, feeds: current.singleJerseyCamProgram.feeds,
      yarnLibrary: current.yarnLibrary, scope: "machine", inputSignature: `validation:${width}x${height}`,
      projectGeneration: current.projectGeneration, feedYarnStructureRevision: current.feedYarnStructureRevision };
  }
  const wire = args => ({ ...args, pattern: args.pattern.toJSON() });
  function checkEquivalent(args, id, label) {
    const expected = computeYarnSimulation(args);
    const response = handleYarnSimulationJob({ id, args: structuredClone(wire(args)) });
    assert.equal(response.id, id); assert.equal(response.error, undefined, `${label}: Worker success`);
    const actual = createSimulationSnapshot(structuredClone(response.data));
    equalData(actual, expected, `${label}: complete snapshot`);
    equalData(copySolverResults(actual), copySolverResults(expected), `${label}: copySolverResults`);
    return actual;
  }
  for (const [width, height] of [[48, 60], [96, 120]]) {
    checkEquivalent(optionsFor(sopState, width, height), width, `(a) SOP ${width} × ${height}`);
    console.log(`PASS (a) SOP ${width} × ${height}: full snapshot and solver results match exactly`);
  }
  const failedState = { ...sopState, singleJerseyCamProgram: structuredClone(sopState.singleJerseyCamProgram) };
  Object.assign(failedState.singleJerseyCamProgram.feeds[0].yarns[0],
    { lengthInputMode: "directTarget", yarnLengthCmPer100Needles: 100 });
  const unreachable = checkEquivalent(optionsFor(failedState, 48, 60), 3, "(b) unreachable target");
  assert.ok(unreachable.originalSolverResults.some(result => result.status === "UNREACHABLE_TARGET"));
  console.log("PASS (b) unreachable target: full snapshot and solver results match exactly");

  const invalid = { ...optionsFor(sopState, 8, 8), canvasWidth: -1 };
  let thrown;
  try { computeYarnSimulation(invalid); } catch (error) { thrown = error; }
  assert.ok(thrown);
  const failure = handleYarnSimulationJob({ id: 4, args: wire(invalid) });
  assert.equal(failure.id, 4); assert.equal(failure.data, undefined);
  assert.equal(failure.error.name, thrown.name); assert.equal(failure.error.message, thrown.message);
  assert.equal(typeof failure.error.stack, "string");
  console.log("PASS (c) thrown error: name and message match synchronous computation");

  // Small valid machine keeps the lifecycle probes independent of SOP cost.
  const small = { ...sopState, previewNeedleCount: 8, previewCourseCount: 8,
    yarnLibrary: [{ id: "test-yarn", name: "Test Yarn", color: "#888888", diameter: 0.24 }],
    needleArrangement: [1], singleJerseyCamProgram: { tracks: [["K"]],
      feeds: [{ yarns: [{ yarnId: "test-yarn", yarnLengthCmPer100Needles: 23 }] }] } };
  const owner = createSimulationCoordinator({ createWorker: createFakeWorker });
  const first = owner.compute(small, viewport), firstWorker = FakeWorker.instances.at(-1);
  assert.ok(first instanceof Promise); assert.equal(owner.read().pending, true);
  const obsoleteHandler = firstWorker.onmessage;
  const firstResult = handleYarnSimulationJob(firstWorker.messages[0]);
  const secondState = { ...small, previewNeedleCount: 9 };
  assert.equal(owner.invalidate(secondState), true);
  assert.equal(firstWorker.terminated, true, "(d) invalidate terminates immediately before debounce");
  assert.equal(await first, null, "(d) canceled request settles without publication");
  const second = owner.compute(secondState, viewport), secondWorker = FakeWorker.instances.at(-1);
  assert.notEqual(firstWorker, secondWorker);
  obsoleteHandler({ data: structuredClone(firstResult) });
  assert.equal(owner.read().machine, null, "(d) terminated worker's queued result is ignored");
  secondWorker.deliver(firstResult);
  assert.equal(owner.read().machine, null, "(d) wrong sequence cannot publish through latest worker");
  assert.equal(secondWorker.terminated, false, "(d) an obsolete result does not terminate the active Worker");
  secondWorker.deliver(handleYarnSimulationJob(secondWorker.messages[0]));
  assert.equal(secondWorker.terminated, true, "(d) successful result immediately terminates its Worker");
  const secondResult = await second;
  const synchronous = createSimulationCoordinator({ createWorker: null });
  equalData(secondResult, synchronous.compute(secondState, viewport), "(d) latest result publishes exactly once");
  assert.equal(owner.read().pending, false);
  const thirdState = { ...secondState, previewCourseCount: 9 };
  owner.invalidate(thirdState);
  const third = owner.compute(thirdState, viewport);
  const thirdWorker = FakeWorker.instances.at(-1);
  assert.notEqual(thirdWorker, secondWorker, "(d) each new job creates a new Worker");
  assert.equal(thirdWorker.messages.length, 1);
  const saved = owner.read().machine;
  secondWorker.deliver(handleYarnSimulationJob(secondWorker.messages[0]));
  assert.equal(owner.read().machine, saved, "(d) completed Worker's queued result cannot publish again");
  const thirdResponse = handleYarnSimulationJob(thirdWorker.messages[0]);
  const thirdPattern = thirdResponse.data.pattern;
  Object.defineProperty(thirdResponse.data, "pattern", { enumerable: true, get() {
    assert.equal(thirdWorker.terminated, true, "(d) Worker terminates before snapshot wrapping reads the data");
    return thirdPattern;
  } });
  thirdWorker.onmessage({ data: thirdResponse });
  await third;
  owner.dispose(); assert.equal(thirdWorker.terminated, true);

  const warning = console.warn, warnings = [];
  console.warn = (...args) => warnings.push(args);
  try {
    const fallback = createSimulationCoordinator({ createWorker: createFakeWorker });
    const task = fallback.compute(small, viewport), worker = FakeWorker.instances.at(-1);
    const beforeWarnings = warnings.length;
    worker.fail();
    assert.equal(worker.terminated, true, "(d) failed Worker terminates before synchronous fallback publishes");
    equalData(await task, createSimulationCoordinator({ createWorker: null }).compute(small, viewport),
      "(d) Worker loading error falls back to synchronous result");
    assert.equal(warnings.length - beforeWarnings, 1);
    worker.fail(); assert.equal(warnings.length - beforeWarnings, 1, "(d) duplicate error only warns once");
    fallback.invalidate(secondState);
    const retry = fallback.compute(secondState, viewport), retryWorker = FakeWorker.instances.at(-1);
    assert.notEqual(retryWorker, worker, "(d) next input retries Worker");
    retryWorker.deliver(handleYarnSimulationJob(retryWorker.messages[0])); await retry; fallback.dispose();
    const creationFailure = createSimulationCoordinator({ createWorker: () => { throw new Error("constructor unavailable"); } });
    const beforeCreationWarnings = warnings.length;
    equalData(await creationFailure.compute(small, viewport), createSimulationCoordinator({ createWorker: null }).compute(small, viewport),
      "(d) Worker construction error falls back");
    assert.equal(warnings.length - beforeCreationWarnings, 1); creationFailure.dispose();
  } finally { console.warn = warning; }

  const rejected = createSimulationCoordinator({ createWorker: createFakeWorker });
  const broken = rejected.compute(small, viewport), brokenWorker = FakeWorker.instances.at(-1);
  const rejectedCheck = assert.rejects(broken, { name: "TypeError", message: "calculation fault" });
  brokenWorker.deliver({ id: brokenWorker.messages[0].id,
    error: { name: "TypeError", message: "calculation fault", stack: "worker stack" } });
  assert.equal(brokenWorker.terminated, true, "(d) an error result immediately terminates its Worker");
  await rejectedCheck;
  assert.equal(rejected.read().pending, true); assert.equal(rejected.read().machine, null);
  rejected.dispose();

  // Drive the actual app runner too: appearance updates must never schedule or
  // cancel a calculation, including color changes while a task is in flight.
  globalThis.Worker = FakeWorker;
  runtime = await server.ssrLoadModule("/src/components/runSimulation.js");
  state.dispatch({ ...small, workbenchMode: "classic2d", texturePerformanceMode: "solid" });
  state.StateMonitor.register([runtime.runSimulation()]);
  const liveWorker = FakeWorker.instances.at(-1), initialPosts = liveWorker.messages.length;
  for (const update of [{ simScale: 1.2 }, { flipped: true }, { pbrView: { scale: 1.1, pan: { x: 0, y: 0 }, flipped: true } },
    { workspaceMode: "yarns" }, { texturePerformanceMode: "auto" },
    { yarnLibrary: small.yarnLibrary.map(yarn => ({ ...yarn, color: "#112233" })) }]) {
    state.dispatch(update);
    assert.equal(liveWorker.terminated, false, "(d) appearance update preserves active Worker");
    assert.equal(liveWorker.messages.length, initialPosts, "(d) appearance update sends no task");
  }
  assert.equal(timers.size, 0, "(d) appearance updates do not enqueue debounce");
  liveWorker.deliver(handleYarnSimulationJob(liveWorker.messages[0])); await settle();
  assert.equal(liveWorker.terminated, true, "(d) app runner terminates its completed Worker");
  assert.ok(runtime.getCurrentSimulationSnapshots().machine);
  assert.ok(canvasStrokes > 0, "(d) actual renderer drew the initial snapshot");
  const previousStrokes = canvasStrokes, previousClears = canvasClears;
  state.dispatch({ previewNeedleCount: 10 });
  assert.equal(canvasClears, previousClears, "(d) invalidation retains the previously drawn fabric");
  assert.deepEqual(state.GLOBAL_STATE.yarnLengthSolverResults, [], "(d) pending table keeps its established cleared-result behavior");
  state.dispatch({ simScale: 1.3, flipped: false, workspaceMode: "machine" });
  assert.equal(canvasClears, previousClears, "(d) pending appearance change retains the canvas");
  assert.equal(canvasStrokes, previousStrokes, "(d) pending appearance change does not redraw the old snapshot");
  flushTimers();
  const nextLiveWorker = FakeWorker.instances.at(-1);
  assert.notEqual(nextLiveWorker, liveWorker, "(d) app runner creates a new Worker for its next job");
  assert.equal(nextLiveWorker.messages.length, 1);
  // Message handling resolves the promise before the app's publication .then.
  // A synchronous input edit in this gap must invalidate that continuation too.
  nextLiveWorker.deliver(handleYarnSimulationJob(nextLiveWorker.messages[0]));
  state.dispatch({ previewNeedleCount: 11 });
  await settle();
  assert.deepEqual(state.GLOBAL_STATE.yarnLengthSolverResults, [], "(d) invalidated promise continuation cannot republish old solver results");
  assert.equal(runtime.getCurrentSimulationSnapshots().pending, true);
  flushTimers();
  const latestLiveWorker = FakeWorker.instances.at(-1);
  assert.notEqual(latestLiveWorker, nextLiveWorker);
  latestLiveWorker.deliver(handleYarnSimulationJob(latestLiveWorker.messages[0])); await settle();
  assert.equal(runtime.getCurrentSimulationSnapshots().machine.pattern.width, 11);
  assert.ok(state.GLOBAL_STATE.yarnLengthSolverResults.length > 0);
  const clearsBeforeConfig = canvasClears;
  state.dispatch({ needleArrangement: [2] }); flushTimers();
  assert.ok(runtime.getCurrentSimulationSnapshots().machineExecutionError);
  assert.equal(runtime.getCurrentSimulationSnapshots().machine, null);
  assert.ok(canvasClears > clearsBeforeConfig, "(d) invalid machine configuration still clears the canvas");
  state.dispatch({ needleArrangement: [1] }); flushTimers();
  const stoppedWorker = FakeWorker.instances.at(-1);
  const late = stoppedWorker.onmessage, lateMessage = handleYarnSimulationJob(stoppedWorker.messages[0]);
  runtime.stopSimulation();
  assert.equal(stoppedWorker.terminated, true, "(d) actual stopSimulation terminates active Worker");
  const stoppedSnapshot = runtime.getCurrentSimulationSnapshots().machine;
  late({ data: structuredClone(lateMessage) }); await settle();
  assert.equal(runtime.getCurrentSimulationSnapshots().machine, stoppedSnapshot, "(d) stopped job never publishes");
  delete globalThis.Worker;
  console.log("PASS (d) cancellation, late IDs, one Worker per job, termination before snapshot wrapping, stopSimulation, error, synchronous fallback and appearance isolation");

  assert.equal(state.GLOBAL_STATE.fabricTextureView.tileCount, 8, "(e) default tileCount");
  state.dispatch({ workbenchMode: "fabricTexture", yarnLibrary: [] });
  const markup = renderMarkup(workbench.fabricTextureWorkbench());
  assert.match(markup, /class="ios-section-footer">目前只按纬平针计算，不读取三角座 \/ 排针设置。<\/p>/,
    "(e) rendered footer uses the exact approved text");
  state.dispatch({ workbenchMode: "classic2d" }); workbench.fabricTextureWorkbench();
  console.log("PASS (e) SSR footer and tileCount default 8");
  console.log("PASS: yarn-simulation-worker W1 §4 (a)–(e)");
} finally {
  runtime?.stopSimulation(); registry?.clear();
  await server.close();
  for (const key of ["window", "document", "Path2D", "devicePixelRatio", "Worker"]) delete globalThis[key];
}
