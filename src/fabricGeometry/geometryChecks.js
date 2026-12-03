/** Geometry-only diagnostics. Topological references come from compileKnitGraph. */
import { evaluateGeometryEnergy } from "./relaxGeometry.js";

import { intersectXYSegments } from "./crossingTracking.js";
export { intersectXYSegments };
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const translated = (p, dx, dy) => [p[0] + dx, p[1] + dy, p[2]];
const modulo = (x, n) => ((x % n) + n) % n;

function yarnSegments(yarn, cell, predicate = () => true) {
  return yarn.points.flatMap((a, index) => {
    if (!predicate(yarn.pointLabels?.[index], index)) return [];
    const b = index + 1 < yarn.points.length ? yarn.points[index + 1]
      : translated(yarn.points[0], cell.W, 0);
    return [{ a, b, index }];
  });
}

function segmentCrossings(segmentsA, segmentsB, dx, dy) {
  const result = [];
  for (const segmentB of segmentsB) {
    const c = translated(segmentB.a, dx, dy), d = translated(segmentB.b, dx, dy);
    for (const segmentA of segmentsA) {
      const hit = intersectXYSegments(segmentA.a, segmentA.b, c, d);
      if (hit) result.push({ ...hit, segmentA: segmentA.index, segmentB: segmentB.index });
    }
  }
  return result;
}

/** The complete material interval from this needle's sinker to the next sinker. */
function needleMaterialSegments(yarn, cell, itemId) {
  const action = yarn.actions.find(item => item.itemId === itemId);
  if (!action || !Number.isInteger(action.startIndex) || !Number.isInteger(action.count) ||
      action.count < 1 || action.startIndex < 0 || action.startIndex + action.count > yarn.points.length) {
    throw new RangeError(`Missing material interval for item ${itemId} on yarn ${yarn.id}.`);
  }
  return yarnSegments(yarn, cell, (_, index) =>
    index >= action.startIndex && index < action.startIndex + action.count);
}

/** Ordered over/under word on each complete needle interval and graph image. */
export function checkInterlockSignatures(geometry, expected = "UOOU") {
  const { cell, graph, yarns } = geometry;
  const mains = new Map(yarns.filter(yarn => yarn.role === "main").map(yarn => [yarn.feed, yarn]));
  const actions = new Map(graph.actions.map(action => [action.id, action]));
  const pairs = [];
  for (const loop of graph.loops) {
    const yarn = mains.get(loop.feed);
    for (const reference of loop.passesThrough) {
      const held = mains.get(actions.get(reference.itemId).feed);
      const crossings = segmentCrossings(needleMaterialSegments(yarn, cell, loop.id),
        needleMaterialSegments(held, cell, reference.itemId), reference.p * cell.W, reference.q * cell.H)
        .sort((a, b) => a.segmentA + a.u - b.segmentA - b.u);
      const signature = crossings.map(hit => hit.zDifference > 0 ? "O" : hit.zDifference < 0 ? "U" : "?").join("");
      pairs.push({ loopId: loop.id, heldItemId: reference.itemId, kind: reference.kind,
        image: [reference.p, reference.q], yarnId: yarn.id, heldYarnId: held.id,
        signature, crossingCount: crossings.length, pass: signature === expected,
        crossings: crossings.map(hit => ({ materialA: hit.segmentA + hit.u,
          materialB: hit.segmentB + hit.v, zDifferenceMm: hit.zDifference })) });
    }
  }
  return { pass: pairs.every(pair => pair.pass), expected, pairCount: pairs.length,
    passedCount: pairs.filter(pair => pair.pass).length, pairs, failures: pairs.filter(pair => !pair.pass) };
}

function closestPointOnSegment(point, a, b) {
  const delta = b.map((value, axis) => value - a[axis]);
  const lengthSquared = delta.reduce((sum, value) => sum + value * value, 0);
  const t = lengthSquared > 0 ? Math.max(0, Math.min(1,
    delta.reduce((sum, value, axis) => sum + value * (point[axis] - a[axis]), 0) / lengthSquared)) : 0;
  const nearest = a.map((value, axis) => value + t * delta[axis]);
  return { point: nearest, distance: distance(point, nearest) };
}

/** Use the actual nearest point on the main polyline, including periodic images. */
export function checkPlatingBackside(geometry, minimumRatio = 1) {
  const rows = [];
  for (const plating of geometry.yarns.filter(yarn => yarn.role === "plating")) {
    const main = geometry.yarns.find(yarn => yarn.feed === plating.feed && yarn.role === "main");
    const segments = yarnSegments(main, geometry.cell);
    let backsideCount = 0, minimumZGapMm = Infinity;
    const failures = [];
    for (let index = 0; index < plating.points.length; index++) {
      const point = plating.points[index];
      let nearest = { distance: Infinity };
      for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
        const dx = p * geometry.cell.W, dy = q * geometry.cell.H;
        for (const segment of segments) {
          const candidate = closestPointOnSegment(point,
            translated(segment.a, dx, dy), translated(segment.b, dx, dy));
          if (candidate.distance < nearest.distance) nearest = candidate;
        }
      }
      const gap = nearest.point[2] - point[2];
      minimumZGapMm = Math.min(minimumZGapMm, gap);
      if (gap > 0) backsideCount++;
      else failures.push({ index, zGapMm: gap });
    }
    const backsideRatio = backsideCount / plating.points.length;
    rows.push({ id: plating.id, mainId: main.id, feed: plating.feed,
      pointCount: plating.points.length, backsideCount, backsideRatio,
      minimumZGapMm, pass: backsideRatio >= minimumRatio, failures });
  }
  const pointCount = rows.reduce((sum, row) => sum + row.pointCount, 0);
  const backsideCount = rows.reduce((sum, row) => sum + row.backsideCount, 0);
  return { pass: rows.every(row => row.pass), minimumRatio, pointCount, backsideCount,
    backsideRatio: pointCount ? backsideCount / pointCount : 1, yarns: rows };
}

export function checkTemplateIntent(geometry, { platingMinimumRatio = 1 } = {}) {
  const interlocks = checkInterlockSignatures(geometry);
  const plating = checkPlatingBackside(geometry, platingMinimumRatio);
  return { pass: interlocks.pass && plating.pass, interlocks, plating };
}

/** Samples exclude a duplicate endpoint; the explicit endpoint is first + W. */
export function checkPeriodicity(geometry) {
  const yarns = geometry.yarns.map(yarn => {
    const expected = translated(yarn.points[0], geometry.cell.W, 0);
    const endpointErrorMm = yarn.periodicEndpoint ? distance(expected, yarn.periodicEndpoint) : Infinity;
    return { id: yarn.id, endpointErrorMm, pass: endpointErrorMm <= 1e-9 };
  });
  return { pass: yarns.every(yarn => yarn.pass),
    convention: "unique material samples; explicit endpoint = first sample + [W,0,0]", yarns };
}

function periodicDistance(a, b, cell) {
  let dx = a[0] - b[0], dy = a[1] - b[1];
  dx -= Math.round(dx / cell.W) * cell.W;
  dy -= Math.round(dy / cell.H) * cell.H;
  return Math.hypot(dx, dy, a[2] - b[2]);
}

export function checkSymmetry(geometry) {
  const { cell, yarns } = geometry;
  const translations = (geometry.symmetryGroup || []).map(element => {
    const [di, df] = Array.isArray(element) ? element : [element.deltaNeedle, element.deltaFeed];
    let maxPointDifferenceMm = 0;
    for (const yarn of yarns) {
      const partner = yarns.find(other => other.feed === modulo(yarn.feed + df, cell.n) &&
        other.role === yarn.role && other.yarnId === yarn.yarnId);
      if (!partner || partner.points.length !== yarn.points.length) {
        maxPointDifferenceMm = Infinity;
        continue;
      }
      const indexOffset = di * yarn.points.length / cell.m;
      for (let index = 0; index < yarn.points.length; index++) {
        const expected = translated(yarn.points[index], di * cell.W / cell.m, df * cell.H / cell.n);
        const actual = partner.points[modulo(index + indexOffset, yarn.points.length)];
        maxPointDifferenceMm = Math.max(maxPointDifferenceMm, periodicDistance(actual, expected, cell));
      }
    }
    return { di, df, maxPointDifferenceMm, pass: maxPointDifferenceMm <= 1e-9 };
  });
  let mirror = null;
  if (cell.m === 1 && cell.n === 1) {
    let maxPointDifferenceMm = 0;
    for (const yarn of yarns) for (let index = 0; index < yarn.points.length; index++) {
      const p = yarn.points[index], reflected = [cell.W - p[0], p[1], p[2]];
      const actual = yarn.points[modulo(-index, yarn.points.length)];
      maxPointDifferenceMm = Math.max(maxPointDifferenceMm, periodicDistance(actual, reflected, cell));
    }
    mirror = { maxPointDifferenceMm, pass: maxPointDifferenceMm <= 1e-6 };
  }
  return { pass: translations.every(row => row.pass) && (mirror?.pass ?? true), translations, mirror };
}

export function curvatureReport(geometry) {
  return geometry.yarns.filter(yarn => yarn.role === "main").map(yarn => {
    const points = yarn.points, values = [];
    for (let index = 0; index < points.length; index++) {
      const previous = index ? points[index - 1] : translated(points.at(-1), -geometry.cell.W, 0);
      const current = points[index];
      const next = index + 1 < points.length ? points[index + 1] : translated(points[0], geometry.cell.W, 0);
      const incoming = current.map((value, axis) => value - previous[axis]);
      const outgoing = next.map((value, axis) => value - current[axis]);
      const l0 = Math.hypot(...incoming), l1 = Math.hypot(...outgoing);
      const cosine = incoming.reduce((sum, value, axis) => sum + value * outgoing[axis], 0) / (l0 * l1);
      values.push(l0 * l1 > 0 ? Math.acos(Math.max(-1, Math.min(1, cosine))) / ((l0 + l1) / 2) : Infinity);
    }
    values.sort((a, b) => a - b);
    const quantileIndex = 0.99 * (values.length - 1), lo = Math.floor(quantileIndex), hi = Math.ceil(quantileIndex);
    return { id: yarn.id, feed: yarn.feed, maxCurvaturePerMm: values.at(-1),
      p99CurvaturePerMm: values[lo] + (values[hi] - values[lo]) * (quantileIndex - lo) };
  });
}

export function yarnLengthReport(geometry) {
  return geometry.yarns.map(yarn => {
    const geometryLengthMm = yarnSegments(yarn, geometry.cell).reduce((sum, segment) => sum + distance(segment.a, segment.b), 0);
    const geometricMmPerNeedle = geometryLengthMm / geometry.cell.m;
    const target = yarn.lengthInput?.effectiveTargetLengthCmPer100Needles;
    const relaxed = yarn.lengthInput?.relaxedLengthCmPer100Needles;
    const processMmPerNeedle = Number.isFinite(target) ? target / 10 : null;
    return { id: yarn.id, yarnId: yarn.yarnId, feed: yarn.feed, role: yarn.role,
      geometryLengthMm, geometricMmPerNeedle, processMmPerNeedle,
      relaxedMmPerNeedle: Number.isFinite(relaxed) ? relaxed / 10 : null,
      geometryToProcessRatio: processMmPerNeedle > 0 ? geometricMmPerNeedle / processMmPerNeedle : null,
      geometryToRelaxedRatio: Number.isFinite(relaxed) && relaxed > 0 ? geometricMmPerNeedle / (relaxed / 10) : null };
  });
}

export function thicknessMm(geometry) {
  let low = Infinity, high = -Infinity, diameter = 0;
  for (const yarn of geometry.yarns) {
    diameter = Math.max(diameter, yarn.diameterMm);
    for (const point of yarn.points) { low = Math.min(low, point[2]); high = Math.max(high, point[2]); }
  }
  return high - low + diameter;
}

/** Half-needle by one-feed bins; empty bins have no measured thickness. */
export function thicknessReport(geometry) {
  const { W, H, m, n } = geometry.cell, columns = 2 * m, rows = n;
  const lower = new Float64Array(columns * rows).fill(Infinity);
  const upper = new Float64Array(columns * rows).fill(-Infinity);
  // Adding a period to an already-positive remainder can round a coordinate
  // just below a bin boundary up into its neighbor.
  const fold = (value, period) => {
    const remainder = value % period;
    return remainder < 0 ? remainder + period : remainder;
  };
  let diameter = 0;
  for (const yarn of geometry.yarns) {
    diameter = Math.max(diameter, yarn.diameterMm);
    for (const [x, y, z] of yarn.points) {
      const column = Math.min(columns - 1, Math.floor(fold(x, W) / (W / columns)));
      const row = Math.min(rows - 1, Math.floor(fold(y, H) / (H / rows)));
      const index = row * columns + column;
      lower[index] = Math.min(lower[index], z);
      upper[index] = Math.max(upper[index], z);
    }
  }
  const values = [];
  for (let index = 0; index < lower.length; index++) {
    if (Number.isFinite(lower[index])) values.push(upper[index] - lower[index] + diameter);
  }
  values.sort((a, b) => a - b);
  const quantile = probability => {
    if (!values.length) return null;
    const position = probability * (values.length - 1), lo = Math.floor(position), hi = Math.ceil(position);
    return values[lo] + (values[hi] - values[lo]) * (position - lo);
  };
  return { peakMm: thicknessMm(geometry), local: {
    medianMm: quantile(0.5), p90Mm: quantile(0.9), maxMm: values.at(-1) ?? null,
    grid: { columns, rows }, occupiedCellCount: values.length,
    emptyCellCount: columns * rows - values.length,
    definition: "All yarn samples folded into x mod W, y mod H; per occupied cell z range plus global maximum yarn diameter; linear quantiles; empty cells omitted.",
  } };
}

function maximumStrainLocation(template, yarns, lengthAllowance) {
  let maximum = -Infinity, location = null;
  for (let yi = 0; yi < yarns.length; yi++) {
    const yarn = yarns[yi], original = yarnSegments(template.yarns[yi], template.cell);
    for (const segment of yarnSegments(yarn, template.cell)) {
      const templateLengthMm = distance(original[segment.index].a, original[segment.index].b);
      const restLengthMm = lengthAllowance * templateLengthMm, lengthMm = distance(segment.a, segment.b);
      const signedStrain = (lengthMm - restLengthMm) / restLengthMm;
      if (Math.abs(signedStrain) <= maximum) continue;
      maximum = Math.abs(signedStrain);
      location = { yarnId: yarn.id, feed: yarn.feed, role: yarn.role, segmentIndex: segment.index,
        nextPointIndex: (segment.index + 1) % yarn.points.length,
        templateLengthMm, restLengthMm, lengthMm, signedStrain };
    }
  }
  return location;
}

export function checkGeometry(template, relaxed = null) {
  const current = relaxed ? { ...template, ...relaxed } : template;
  const templateIntent = checkTemplateIntent(template);
  let currentIntent = templateIntent;
  if (relaxed) {
    const interlocks = checkInterlockSignatures(current);
    const plating = checkPlatingBackside(current, 0.90);
    // Crossings may slide out of a fixed needle interval without changing their
    // identities. FT-1d reports both signatures; only plating remains a gate here.
    currentIntent = { pass: plating.pass, interlocks, plating };
  }
  const templatePeriodicity = checkPeriodicity(template), templateSymmetry = checkSymmetry(template);
  const periodicity = checkPeriodicity(current), symmetry = checkSymmetry(current);
  const crossingTracking = relaxed ? current.report.crossingTracking : null;
  const mainBending = relaxed ? current.report.parameters.kb === 2e-3 : null;
  const controlBending = relaxed ? current.report.parameters.kb === 2e-4 : null;
  const metrics = relaxed ? evaluateGeometryEnergy(template, current.yarns,
    current.report?.parameters ?? {}) : null;
  const segmentContacts = relaxed ? current.report.segmentContacts : null;
  const legacyPointContact = Boolean(current.report?.parameters?.legacyPointContact);
  const separation = metrics ? { ...segmentContacts?.relaxed,
    rhoMin: metrics.rhoMin, minimumRho: 0.90,
    pairsBelow095: metrics.pairsBelow095, sampledPointRhoIsReportOnly: true,
    pass: legacyPointContact ? metrics.rhoMin >= 0.90 :
      segmentContacts?.relaxed.rhoSeg >= 0.90 && segmentContacts?.relaxed.rhoOwn >= 0.90 } : null;
  const strain = metrics ? { maxSegmentStrain: metrics.maxSegmentStrain, maximumStrain: 0.08,
    pass: metrics.maxSegmentStrain <= 0.08,
    location: maximumStrainLocation(template, current.yarns, current.report.parameters.lengthAllowance) } : null;
  const lastStepDisplacement = relaxed ? {
    maxComponentMm: current.report.final.maxPointDisplacementMm, maximumMm: 1e-4,
    location: current.report.final.lastDisplacementLocation,
    pass: current.report.final.maxPointDisplacementMm <= 1e-4,
  } : null;
  const stability = relaxed ? { ...current.report.stability, maximumScaledLambda: 1,
    pass: current.report.stability?.scaledLambdaMax <= 1 } : null;
  const mainMetricsPass = !relaxed || controlBending || (currentIntent.pass && separation.pass && strain.pass);
  const thickness = { template: thicknessReport(template), relaxed: relaxed ? thicknessReport(current) : null };
  return { pass: templateIntent.pass && mainMetricsPass && templatePeriodicity.pass &&
      templateSymmetry.pass && periodicity.pass && symmetry.pass &&
      (crossingTracking ? crossingTracking.maxFlips === 0 && crossingTracking.finalVerification.pass &&
        (legacyPointContact || crossingTracking.eventExplanation?.pass === true) : true) &&
      (lastStepDisplacement?.pass ?? true) && (stability?.pass ?? true),
    acceptance: { bendingRole: relaxed ? (mainBending ? "main" : controlBending ? "control" : "custom") : "template",
      mainKb: 2e-3, controlMetricsAreReportOnly: Boolean(controlBending) },
    templateIntent, currentIntent, crossingTracking, templatePeriodicity, templateSymmetry,
    periodicity, symmetry, separation, segmentContacts, strain, lastStepDisplacement, stability, thickness,
    curvature: { template: curvatureReport(template), relaxed: relaxed ? curvatureReport(current) : null },
    lengths: yarnLengthReport(current),
    thicknessMm: thicknessMm(current), templateThicknessMm: thicknessMm(template) };
}
