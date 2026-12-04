// Data-only observation of the baseline yarnSimulation.simulate argument contract.
// Load through the caller's Vite server so instrumentation and solver caches keep
// the same module identities as the validation that owns the server.
export async function observeYarnSimulation(server, args) {
  const [{ DEFAULT_MACHINE_GAUGE }, { computeYarnSimulation }, { copySolverResults },
    { resolveYarnRenderItems }] = await Promise.all([
    "/src/simulation/yarnLengthMetrics.js", "/src/simulation/computeYarnSimulation.js",
    "/src/simulation/simulationSnapshot.js", "/src/simulation/yarnRenderItems.js",
  ].map(file => server.ssrLoadModule(file)));
  const [pattern, yarnSequence, palette, scale, yarnPlies, options = {}] = args;
  const {
    machineGauge = DEFAULT_MACHINE_GAUGE,
    target = {}, feeds = null, yarnLibrary = null,
    visibleYarnId: requestedVisibleYarnId = null,
    scope = feeds === null ? "pattern" : "machine",
    inputSignature = null, projectGeneration = 0, feedYarnStructureRevision = 0,
  } = options;
  const dpi = devicePixelRatio;
  performance.clearMeasures();
  performance.mark("start");
  const containerId = target.containerId || "sim-container";
  const bbox = document.getElementById(containerId).getBoundingClientRect();
  const width = bbox.width * scale;
  const height = bbox.height * scale;
  const canvasWidth = dpi * width;
  const canvasHeight = dpi * height;
  const snapshot = computeYarnSimulation({
    pattern, yarnSequence, palette, yarnPlies, canvasWidth, canvasHeight,
    machineGauge, feeds, yarnLibrary, scope, inputSignature,
    projectGeneration, feedYarnStructureRevision,
  });
  const { yarnIds, yarnStrands } = snapshot;
  const normalizeVisibleYarnId = id => id !== null && id !== undefined && yarnIds.includes(String(id))
    ? String(id) : null;
  let visibleYarnId = normalizeVisibleYarnId(requestedVisibleYarnId);
  let renderItems = resolveYarnRenderItems({ snapshot, yarnStrands, visibleYarnId });
  return {
    snapshot, yarnIds, canvasWidth, canvasHeight, displayWidth: width, displayHeight: height,
    get renderItems() { return renderItems; },
    get visibleYarnId() { return visibleYarnId; },
    setVisibleYarnId(id) {
      visibleYarnId = normalizeVisibleYarnId(id);
      renderItems = resolveYarnRenderItems({ snapshot, yarnStrands, visibleYarnId });
      return visibleYarnId;
    },
    yarnLengthMetrics: snapshot.yarnLengthMetrics,
    yarnLengthSolverResults: copySolverResults(snapshot),
    previewValidity: snapshot.previewValidity,
  };
}
