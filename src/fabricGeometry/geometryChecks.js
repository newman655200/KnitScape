/** Geometry-only diagnostics. Topological references come from compileKnitGraph. */
import { evaluateGeometryEnergy } from "./relaxGeometry.js";

const PARAMETER_EPSILON = 1e-10;
const cross2 = (ax, ay, bx, by) => ax * by - ay * bx;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const translated = (p, dx, dy) => [p[0] + dx, p[1] + dy, p[2]];
const modulo = (x, n) => ((x % n) + n) % n;

/**
 * Transverse XY intersections of half-open segments [a,b), [c,d).
 * End vertices belong to the following segment, so subdivision cannot count
 * the same crossing twice. Parallel/collinear projected segments have no
 * transverse crossing; a zero z gap is reported and fails the invariant.
 */
export function intersectXYSegments(a, b, c, d) {
  if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) ||
      Math.max(c[0], d[0]) < Math.min(a[0], b[0]) ||
      Math.max(a[1], b[1]) < Math.min(c[1], d[1]) ||
      Math.max(c[1], d[1]) < Math.min(a[1], b[1])) return null;
  const ax = b[0] - a[0], ay = b[1] - a[1];
  const bx = d[0] - c[0], by = d[1] - c[1];
  const determinant = cross2(ax, ay, bx, by);
  if (Math.abs(determinant) <= 1e-12 * Math.hypot(ax, ay) * Math.hypot(bx, by)) return null;
  const dx = c[0] - a[0], dy = c[1] - a[1];
  let u = cross2(dx, dy, bx, by) / determinant;
  let v = cross2(dx, dy, ax, ay) / determinant;
  if (Math.abs(u) <= PARAMETER_EPSILON) u = 0;
  if (Math.abs(v) <= PARAMETER_EPSILON) v = 0;
  if (Math.abs(u - 1) <= PARAMETER_EPSILON) u = 1;
  if (Math.abs(v - 1) <= PARAMETER_EPSILON) v = 1;
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
  const zA = a[2] + u * (b[2] - a[2]);
  const zB = c[2] + v * (d[2] - c[2]);
  return { u, v, x: a[0] + u * ax, y: a[1] + u * ay,
    zA, zB, zDifference: zA - zB,
    sign: Math.sign(determinant) * Math.sign(zA - zB) };
}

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

/** Every K/reference pair is reported, including absent or reversed crossings. */
export function checkInterlockIntent(geometry) {
  const { cell, graph, yarns } = geometry;
  const mains = new Map(yarns.filter(y => y.role === "main").map(y => [y.feed, y]));
  const actions = new Map(graph.actions.map(action => [action.id, action]));
  const pairs = [];
  for (const loop of graph.loops) {
    const yarn = mains.get(loop.feed);
    const legs = yarnSegments(yarn, cell, label => label?.itemId === loop.id &&
      (label.segment === "legLeft" || label.segment === "legRight"));
    for (const reference of loop.passesThrough) {
      const heldAction = actions.get(reference.itemId);
      const heldYarn = mains.get(heldAction.feed);
      const head = yarnSegments(heldYarn, cell, label =>
        label?.itemId === reference.itemId && label.segment === "head");
      const crossings = segmentCrossings(legs, head, reference.p * cell.W, reference.q * cell.H);
      const pass = crossings.length >= 2 && crossings.every(hit => hit.zDifference > 0);
      pairs.push({ loopId: loop.id, heldItemId: reference.itemId, kind: reference.kind,
        image: [reference.p, reference.q], yarnId: yarn.id, heldYarnId: heldYarn.id,
        crossingCount: crossings.length,
        minimumZDifferenceMm: crossings.length ? Math.min(...crossings.map(hit => hit.zDifference)) : null,
        pass, crossings });
    }
  }
  return { pass: pairs.every(pair => pair.pass), pairCount: pairs.length,
    pairs, failures: pairs.filter(pair => !pair.pass) };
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

/**
 * Post-relaxation interlocks use complete needle material sections, not the
 * template's leg/head windows. As for whole-strand invariants, L is in the
 * base cell and h ranges over 3x3 images. The identical material section in
 * image (0,0) is excluded. The graph-referenced image is also reported alone.
 */
export function materialSectionInvariants(geometry) {
  const { cell, graph, yarns } = geometry;
  const mains = new Map(yarns.filter(yarn => yarn.role === "main").map(yarn => [yarn.feed, yarn]));
  const actions = new Map(graph.actions.map(action => [action.id, action]));
  const pairs = [];
  for (const loop of graph.loops) {
    const yarn = mains.get(loop.feed);
    const material = needleMaterialSegments(yarn, cell, loop.id);
    for (const reference of loop.passesThrough) {
      const heldYarn = mains.get(actions.get(reference.itemId).feed);
      const heldMaterial = needleMaterialSegments(heldYarn, cell, reference.itemId);
      const crossings = [];
      for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
        if (yarn.id === heldYarn.id && loop.id === reference.itemId && p === 0 && q === 0) continue;
        crossings.push(...segmentCrossings(material, heldMaterial, p * cell.W, q * cell.H)
          .map(hit => ({ ...hit, image: [p, q] })));
      }
      const referencedCrossings = crossings.filter(hit =>
        hit.image[0] === reference.p && hit.image[1] === reference.q);
      pairs.push({ loopId: loop.id, heldItemId: reference.itemId, kind: reference.kind,
        image: [reference.p, reference.q], yarnId: yarn.id, heldYarnId: heldYarn.id,
        signedSum: crossings.reduce((sum, hit) => sum + hit.sign, 0),
        crossingCount: crossings.length,
        unresolvedCount: crossings.filter(hit => hit.zDifference === 0).length,
        referencedImage: {
          signedSum: referencedCrossings.reduce((sum, hit) => sum + hit.sign, 0),
          crossingCount: referencedCrossings.length,
          unresolvedCount: referencedCrossings.filter(hit => hit.zDifference === 0).length,
        },
        crossings });
    }
  }
  return pairs;
}

/** Compare exactly the same graph reference and complete material intervals. */
export function checkMaterialSectionInvariant(template, relaxed) {
  const before = materialSectionInvariants(template), after = materialSectionInvariants(relaxed);
  const key = row => JSON.stringify([row.loopId, row.heldItemId, row.image, row.yarnId, row.heldYarnId]);
  const afterByPair = new Map(after.map(row => [key(row), row]));
  const pairs = before.map(row => {
    const next = afterByPair.get(key(row));
    return { loopId: row.loopId, heldItemId: row.heldItemId, kind: row.kind, image: row.image,
      yarnId: row.yarnId, heldYarnId: row.heldYarnId,
      before: row.signedSum, after: next?.signedSum ?? null,
      delta: next ? next.signedSum - row.signedSum : null,
      crossingsBefore: row.crossingCount, crossingsAfter: next?.crossingCount ?? null,
      unresolvedBefore: row.unresolvedCount, unresolvedAfter: next?.unresolvedCount ?? null,
      referencedImageDiagnostic: { before: row.referencedImage.signedSum,
        after: next?.referencedImage.signedSum ?? null,
        delta: next ? next.referencedImage.signedSum - row.referencedImage.signedSum : null,
        crossingsBefore: row.referencedImage.crossingCount,
        crossingsAfter: next?.referencedImage.crossingCount ?? null },
      pass: Boolean(next && next.signedSum === row.signedSum &&
        row.unresolvedCount === 0 && next.unresolvedCount === 0) };
  });
  const failures = pairs.filter(pair => !pair.pass);
  return { pass: before.length === after.length && failures.length === 0,
    method: "complete needle material sections; L in base cell, h in 3x3 images, identical section at (0,0) excluded; graph-reference image reported separately without an extra acceptance threshold",
    pairCount: pairs.length, pairs, failures };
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
  const interlocks = checkInterlockIntent(geometry);
  const plating = checkPlatingBackside(geometry, platingMinimumRatio);
  return { pass: interlocks.pass && plating.pass, interlocks, plating };
}

/** Unordered distinct strands; A in the fundamental cell, B in all 3x3 images. */
export function crossingInvariants(geometry) {
  const rows = [];
  const segments = geometry.yarns.map(yarn => yarnSegments(yarn, geometry.cell));
  for (let a = 0; a < geometry.yarns.length; a++) {
    for (let b = a + 1; b < geometry.yarns.length; b++) {
      const yarnA = geometry.yarns[a], yarnB = geometry.yarns[b];
      if (yarnA.feed === yarnB.feed && yarnA.role !== yarnB.role) continue;
      let signedSum = 0, crossingCount = 0, unresolvedCount = 0;
      for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
        for (const hit of segmentCrossings(segments[a], segments[b], p * geometry.cell.W, q * geometry.cell.H)) {
          signedSum += hit.sign;
          crossingCount++;
          if (hit.zDifference === 0) unresolvedCount++;
        }
      }
      rows.push({ yarnA: yarnA.id, yarnB: yarnB.id, signedSum, crossingCount, unresolvedCount });
    }
  }
  return rows;
}

export function checkCrossingInvariant(template, relaxed) {
  const before = crossingInvariants(template), after = crossingInvariants(relaxed);
  const afterByPair = new Map(after.map(row => [JSON.stringify([row.yarnA, row.yarnB]), row]));
  const pairs = before.map(row => {
    const next = afterByPair.get(JSON.stringify([row.yarnA, row.yarnB]));
    return { yarnA: row.yarnA, yarnB: row.yarnB, before: row.signedSum,
      after: next?.signedSum ?? null, delta: next ? next.signedSum - row.signedSum : null,
      crossingsBefore: row.crossingCount, crossingsAfter: next?.crossingCount ?? null,
      unresolvedBefore: row.unresolvedCount, unresolvedAfter: next?.unresolvedCount ?? null,
      pass: Boolean(next && next.signedSum === row.signedSum &&
        row.unresolvedCount === 0 && next.unresolvedCount === 0) };
  });
  return { pass: before.length === after.length && pairs.every(pair => pair.pass),
    pairCount: pairs.length, pairs, changes: pairs.filter(pair => !pair.pass) };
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

export function checkGeometry(template, relaxed = null) {
  const current = relaxed ? { ...template, ...relaxed } : template;
  const templateIntent = checkTemplateIntent(template);
  let currentIntent = templateIntent;
  if (relaxed) {
    const interlocks = checkMaterialSectionInvariant(template, current);
    const plating = checkPlatingBackside(current, 0.90);
    currentIntent = { pass: interlocks.pass && plating.pass, interlocks, plating };
  }
  const templatePeriodicity = checkPeriodicity(template), templateSymmetry = checkSymmetry(template);
  const periodicity = checkPeriodicity(current), symmetry = checkSymmetry(current);
  const crossingInvariant = relaxed ? checkCrossingInvariant(template, current) : null;
  const metrics = relaxed ? evaluateGeometryEnergy(template, current.yarns,
    current.report?.parameters ?? {}) : null;
  const separation = metrics ? { rhoMin: metrics.rhoMin, minimumRho: 0.90,
    pairsBelow095: metrics.pairsBelow095, pass: metrics.rhoMin >= 0.90 } : null;
  const strain = metrics ? { maxSegmentStrain: metrics.maxSegmentStrain, maximumStrain: 0.03,
    pass: metrics.maxSegmentStrain <= 0.03 } : null;
  return { pass: templateIntent.pass && currentIntent.pass && templatePeriodicity.pass &&
      templateSymmetry.pass && periodicity.pass && symmetry.pass &&
      (crossingInvariant?.pass ?? true) && (separation?.pass ?? true) && (strain?.pass ?? true),
    templateIntent, currentIntent, crossingInvariant, templatePeriodicity, templateSymmetry,
    periodicity, symmetry, separation, strain,
    curvature: { template: curvatureReport(template), relaxed: relaxed ? curvatureReport(current) : null },
    lengths: yarnLengthReport(current) };
}
