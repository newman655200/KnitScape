import { ProcessModel } from "./ProcessModel.js";
import { Pattern } from "./Pattern.js";
import { YarnModel } from "./YarnModel.js";
import { normalizeYarnSequence } from "../actions/yarnSequenceRows.js";
import { normalizeYarnPlies, resolveFeedYarnPlies } from "../domain/yarnMaterial.js";
import { courseToFeedIndex, DEFAULT_MACHINE_GAUGE, normalizeMachineGauge } from "./yarnLengthMetrics.js";
import { buildYarnPathGeometry, X_PADDING, Y_PADDING } from "./yarnPathGeometry.js";
import { createSimulationSnapshot } from "./simulationSnapshot.js";

// Numerical reference coordinates are explicit. This module never reads a
// viewport, renders, loads images, or interprets Machine Domain instructions.
export function computeYarnSimulation(args) {
  return createSimulationSnapshot(computeYarnSimulationData(args));
}

export function computeYarnSimulationData({
  pattern, yarnSequence, palette, yarnPlies, canvasWidth, canvasHeight,
  machineGauge = DEFAULT_MACHINE_GAUGE, feeds = null, yarnLibrary = null,
  scope = feeds === null ? "pattern" : "machine", inputSignature = null,
  projectGeneration = 0, feedYarnStructureRevision = 0,
}) {
  if (scope !== "pattern" && scope !== "machine") throw new TypeError("scope must be pattern or machine.");
  for (const [name, value] of Object.entries({ canvasWidth, canvasHeight })) {
    if (!Number.isFinite(value) || value < 0) throw new TypeError(`${name} must be an explicit non-negative number.`);
  }
  machineGauge = normalizeMachineGauge(machineGauge);
  const normalizedYarnSequence = normalizeYarnSequence(yarnSequence);
  const activeYarnPlies = normalizeYarnPlies(yarnPlies, palette);
  const pixels = Array.from(normalizedYarnSequence.pixels);
  const hasYarnSequenceMask = pixels.length > 0 && !pixels.every(pixel => Number(pixel) === 0);
  const primaryLengthScaleY = Math.min(
    1.1,
    Math.max(0.9, Number(yarnPlies?.[0]?.lengthScaleY) || 1)
  );
  const stitchPattern = new Pattern(pattern.pad(X_PADDING, Y_PADDING, 0));
  const allFeedYarnPlies = feeds === null ? new Map()
    : resolveFeedYarnPlies(feeds, yarnLibrary, activeYarnPlies[0]);
  const strandCount = Math.max(1, ...[...allFeedYarnPlies.values()].map(plies => plies.length));
  const diameterProfiles = Array.from({ length: strandCount }, (_, yarnIndex) =>
    Array.from(allFeedYarnPlies.values(), plies => (plies[yarnIndex] ?? plies[0]).diameter));
  const geometryOptions = {
    pattern,
    stitchPattern,
    canvasWidth,
    canvasHeight,
    primaryLengthScaleY,
    primaryYarnDiameter: diameterProfiles[0][0] ?? activeYarnPlies[0].diameter,
    machineGauge,
  };
  const geometryByProfile = new Map();
  let topologyGraph;
  const strandGeometries = diameterProfiles.map(profile => {
    const key = JSON.stringify(profile);
    if (!geometryByProfile.has(key)) {
      const yarnGraph = new YarnModel(new ProcessModel(stitchPattern).cn);
      topologyGraph ??= yarnGraph;
      geometryByProfile.set(key, buildYarnPathGeometry({
        ...geometryOptions,
        yarnDiameterForCourse: profile.length ? row => profile[courseToFeedIndex(row, profile.length)] : null,
        yarnGraph,
      }));
    }
    return geometryByProfile.get(key);
  });
  const geometry = strandGeometries[0];
  const usedFeedIndices = new Set(geometry.yarnPathLinks.map(link =>
    courseToFeedIndex(link.row, feeds?.length || 1)));
  const feedYarnPlies = feeds === null ? new Map()
    : resolveFeedYarnPlies(feeds, yarnLibrary, activeYarnPlies[0], usedFeedIndices);
  const yarnStrands = strandGeometries.map((strandGeometry, yarnIndex) => ({
    yarnIndex,
    baseModelPathByLink: strandGeometry.modelPathByLink,
    baseDisplayPathByLink: strandGeometry.resolvedPathByLink,
    modelPathByLink: strandGeometry.modelPathByLink,
    resolvedPathByLink: strandGeometry.resolvedPathByLink,
  }));
  const feedYarnIds = new Map([...feedYarnPlies.keys()].map(feedIndex => [feedIndex,
    (feeds[feedIndex]?.yarns || []).map(yarn => yarn?.yarnId === null ||
      yarn?.yarnId === undefined || yarn.yarnId === "" ? null : String(yarn.yarnId)),
  ]));
  const drawnYarnIds = new Set();
  geometry.yarnPathLinks.forEach(link => {
    feedYarnIds.get(courseToFeedIndex(link.row, feeds?.length || 1))?.forEach((id, slot) => {
      if (id !== null && yarnStrands[slot]?.resolvedPathByLink.get(link.index)) drawnYarnIds.add(id);
    });
  });
  const yarnIds = [...drawnYarnIds];
  // A contact can be visited repeatedly. Occurrence identity follows path order,
  // independently of the final contact index after tuck/miss displacement.
  const occurrences = topologyGraph.yarnPath.map(([i, j, row, cnType], index) => ({
    id: `occurrence:${index}`, index, cnIndex: j * topologyGraph.width + i,
    i, j, row, cnType,
  }));
  const yarnPathLinks = geometry.yarnPathLinks.map((link, index) => ({
    ...link,
    sourceOccurrenceId: occurrences[index].id,
    targetOccurrenceId: occurrences[index + 1].id,
  }));
  const assignments = [...feedYarnIds].flatMap(([feedIndex, ids]) => ids.map((yarnId, yarnIndex) => ({
    id: `feed:${feedIndex}:yarn:${yarnIndex}`, feedIndex, yarnIndex, yarnId,
  })));
  return {
    scope, inputSignature, projectGeneration, feedYarnStructureRevision,
    referenceViewport: { canvasWidth, canvasHeight }, canvasWidth, canvasHeight,
    machineGauge, primaryLengthScaleY,
    primaryYarnDiameter: geometryOptions.primaryYarnDiameter,
    stitchWidth: geometry.stitchWidth,
    pattern: { width: pattern.width, height: pattern.height, pixels: Array.from(pattern.pixels) },
    stitchPattern: { width: stitchPattern.width, height: stitchPattern.height, ops: stitchPattern.ops },
    topologyWidth: topologyGraph.width, topologyHeight: topologyGraph.height,
    xPadding: X_PADDING, yPadding: Y_PADDING,
    contacts: topologyGraph.contactNodes,
    occurrences, yarnPathLinks, assignments, yarnStrands,
    feeds, feedCount: feeds?.length || 0, yarnLibrary, yarnIds, feedYarnIds,
    activeYarnPlies, feedYarnPlies, palette, normalizedYarnSequence: {
      width: normalizedYarnSequence.width, height: normalizedYarnSequence.height, pixels,
    }, hasYarnSequenceMask,
    diameterProfiles,
    yarnLengthMetrics: geometry.yarnLengthMetrics,
  };
}
