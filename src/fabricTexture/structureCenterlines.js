import { samplePeriodicCenterline } from "./centerline.js";

/** FT-1c curves are already unwrapped in material order; no topology is rebuilt. */
export function buildStructureCenterlines(geometry) {
  if (geometry?.report?.stopCondition) {
    throw Object.assign(new RangeError(`Structure geometry stopped: ${geometry.report.stopCondition}`),
      { code: "STRUCTURE_GEOMETRY_STOPPED", stopCondition: geometry.report.stopCondition });
  }
  const { W, H, S, m, n } = geometry?.cell ?? {};
  if (![W, H].every(value => Number.isFinite(value) && value > 0) || S !== 0 ||
      ![m, n].every(value => Number.isInteger(value) && value > 0) ||
      !Array.isArray(geometry.yarns) || geometry.yarns.length === 0) {
    throw new RangeError("Structure centerlines require a positive rectangular cell and nonempty yarns.");
  }
  return geometry.yarns.map((yarn, yarnIndex) => {
    if (!(yarn.diameterMm > 0) || !Number.isFinite(yarn.diameterMm) ||
        !Array.isArray(yarn.points) || yarn.points.length < 3 ||
        !yarn.points.every(point => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite)) ||
        !Array.isArray(yarn.periodicEndpoint) || yarn.periodicEndpoint.length !== 3 ||
        !yarn.periodicEndpoint.every(Number.isFinite)) {
      throw new RangeError(`Structure yarn ${yarnIndex} requires finite periodic points and a positive diameter.`);
    }
    const nodes = yarn.points.map(point => [...point]);
    const D = yarn.periodicEndpoint.map((value, axis) => value - nodes[0][axis]);
    if (D.some((value, axis) => Math.abs(value - (axis === 0 ? W : 0)) > 1e-12)) {
      throw new RangeError(`Structure yarn ${yarnIndex} must continue by [W, 0, 0].`);
    }
    let polygonLengthMm = 0;
    for (let j = 0; j < nodes.length; j++) {
      const next = j + 1 < nodes.length ? nodes[j + 1] : yarn.periodicEndpoint;
      polygonLengthMm += Math.hypot(...nodes[j].map((value, axis) => next[axis] - value));
    }
    const radiusMm = yarn.diameterMm / 2, nodeIds = nodes.map((_, j) => j);
    const centerline = { nodes, nodeIds, D, radiusMm, W, H, S };
    const { points, tangents, arcLengths, nodeIndices, maxSplinePolylineDistanceMm,
      maxSampleSpacingMm } = samplePeriodicCenterline(centerline);
    const pointLabels = nodes.map((_, j) => ({ ...yarn.pointLabels?.[j] }));
    const legNodes = Uint8Array.from(pointLabels, label => Number(label.operation === "K" &&
      (label.segment === "legLeft" || label.segment === "legRight")));
    const lengthMm = arcLengths[arcLengths.length - 1];
    return { ...centerline, legNodes, points, tangents, arcLengths, nodeIndices,
      lengthMm, materialLengthMm: polygonLengthMm, pointLabels,
      id: yarn.id, yarnIndex, yarnId: yarn.yarnId, role: yarn.role, feed: yarn.feed, diameterMm: yarn.diameterMm,
      diagnostics: { interpolation: "centripetal Catmull-Rom alpha=0.5", polygonLengthMm,
        lengthRelativeDeviation: lengthMm / polygonLengthMm - 1, maxSplinePolylineDistanceMm,
        maxSampleSpacingMm, samplingLimitMm: radiusMm / 12, periodicDisplacement: [...D],
        periodicLatticeOffset: [1, 0] } };
  });
}
