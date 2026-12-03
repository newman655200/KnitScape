/** FT-1b transverse crossings and one-to-one material-coordinate tracking. */
const PARAMETER_EPSILON = 1e-10;
const cross2 = (ax, ay, bx, by) => ax * by - ay * bx;

/** Half-open [a,b), [c,d) segments give each shared vertex a single owner. */
export function intersectXYSegments(a, b, c, d) {
  return intersectCoordinates(a[0], a[1], a[2], b[0], b[1], b[2],
    c[0], c[1], c[2], d[0], d[1], d[2]);
}

// Keep the public array API while avoiding two translated endpoint allocations
// for every broad-phase pair rejected by the per-step intersection test.
function intersectCoordinates(aX, aY, aZ, bX, bY, bZ, cX, cY, cZ, dX, dY, dZ) {
  if (Math.max(aX, bX) < Math.min(cX, dX) ||
      Math.max(cX, dX) < Math.min(aX, bX) ||
      Math.max(aY, bY) < Math.min(cY, dY) ||
      Math.max(cY, dY) < Math.min(aY, bY)) return null;
  const ax = bX - aX, ay = bY - aY, bx = dX - cX, by = dY - cY;
  const determinant = cross2(ax, ay, bx, by);
  if (Math.abs(determinant) <= 1e-12 * Math.hypot(ax, ay) * Math.hypot(bx, by)) return null;
  const dx = cX - aX, dy = cY - aY;
  let u = cross2(dx, dy, bx, by) / determinant, v = cross2(dx, dy, ax, ay) / determinant;
  if (Math.abs(u) <= PARAMETER_EPSILON) u = 0;
  if (Math.abs(v) <= PARAMETER_EPSILON) v = 0;
  if (Math.abs(u - 1) <= PARAMETER_EPSILON) u = 1;
  if (Math.abs(v - 1) <= PARAMETER_EPSILON) v = 1;
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
  const zA = aZ + u * (bZ - aZ), zB = cZ + v * (dZ - cZ);
  return { u, v, x: aX + u * ax, y: aY + u * ay,
    zA, zB, zDifference: zA - zB, sign: Math.sign(determinant) * Math.sign(zA - zB) };
}

export function createCrossingContext(template, options = {}) {
  const starts = [], yarnIndex = [], localIndex = [], next = [], nextX = [], radius = [];
  const materialMidpoint = [], materialTotal = [], pointCounts = [];
  let count = 0;
  for (const [yi, yarn] of template.yarns.entries()) {
    starts.push(count);
    pointCounts.push(yarn.points.length);
    let length = 0;
    for (let j = 0; j < yarn.points.length; j++) {
      yarnIndex.push(yi); localIndex.push(j); radius.push(yarn.diameterMm / 2);
      next.push(count + (j + 1) % yarn.points.length);
      nextX.push(j === yarn.points.length - 1 ? template.cell.W : 0);
      const a = yarn.points[j], b = yarn.points[(j + 1) % yarn.points.length];
      const segmentLength = Math.hypot(b[0] + (j === yarn.points.length - 1 ? template.cell.W : 0) - a[0],
        b[1] - a[1], b[2] - a[2]);
      materialMidpoint.push(length + segmentLength / 2);
      length += segmentLength;
    }
    materialTotal.push(length);
    count += yarn.points.length;
  }
  return { W: template.cell.W, H: template.cell.H, yarns: template.yarns,
    starts, count, yarnIndex, localIndex, next, nextX, radius,
    materialMidpoint, materialTotal, pointCounts, nextCrossingId: 1,
    legacyPointContact: options.legacyPointContact === true,
    disableBoundaryMatching: options.legacyPointContact === true || options.disableBoundaryMatching === true };
}

function ownFeedPair(ctx, ya, yb) {
  const A = ctx.yarns[ya], B = ctx.yarns[yb];
  return A.feed === B.feed && ((A.role === "main" && B.role === "plating") ||
    (A.role === "plating" && B.role === "main"));
}

function allowedPair(ctx, a, b, p, q) {
  const ya = ctx.yarnIndex[a], yb = ctx.yarnIndex[b];
  if (ya > yb || (ya === yb && q <= 0)) return false;
  if (q !== 0 || !ownFeedPair(ctx, ya, yb)) return true;
  if (ctx.legacyPointContact) return false;
  const delta = ctx.materialMidpoint[b] + p * ctx.materialTotal[yb] - ctx.materialMidpoint[a];
  return Math.abs(delta) >= 6 * ctx.yarns[ya].mainRadiusMm;
}

/** Refresh every ten steps; the skin bounds both endpoints' intervening motion. */
export function crossingCandidates(ctx, positions, cap) {
  const midpoint = new Float64Array(2 * ctx.count), buckets = new Map();
  let maxLength = 0;
  for (let a = 0; a < ctx.count; a++) {
    const ai = 3 * a, bi = 3 * ctx.next[a];
    midpoint[2 * a] = (positions[ai] + positions[bi] + ctx.nextX[a]) / 2;
    midpoint[2 * a + 1] = (positions[ai + 1] + positions[bi + 1]) / 2;
    maxLength = Math.max(maxLength, Math.hypot(positions[bi] + ctx.nextX[a] - positions[ai],
      positions[bi + 1] - positions[ai + 1], positions[bi + 2] - positions[ai + 2]));
  }
  const range = maxLength + 2 * 10 * Math.sqrt(3) * cap + 0.02, range2 = range * range;
  for (let a = 0; a < ctx.count; a++) {
    const key = `${Math.floor(midpoint[2 * a] / range)},${Math.floor(midpoint[2 * a + 1] / range)}`;
    let bucket = buckets.get(key);
    if (!bucket) { bucket = []; buckets.set(key, bucket); }
    bucket.push(a);
  }
  const pairs = [];
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    for (let b = 0; b < ctx.count; b++) {
      const bx = midpoint[2 * b] + p * ctx.W, by = midpoint[2 * b + 1] + q * ctx.H;
      const ix = Math.floor(bx / range), iy = Math.floor(by / range);
      for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) {
        const bucket = buckets.get(`${x},${y}`);
        if (!bucket) continue;
        for (const a of bucket) {
          if (!allowedPair(ctx, a, b, p, q)) continue;
          const dx = midpoint[2 * a] - bx, dy = midpoint[2 * a + 1] - by;
          if (dx * dx + dy * dy <= range2) pairs.push(a, b, p, q);
        }
      }
    }
  }
  return Int32Array.from(pairs);
}

/** No candidate argument means independent, exhaustive 3 x 3 image enumeration. */
export function enumerateCrossings(ctx, positions, pairs = null) {
  const crossings = [];
  const endpoints = new Float64Array(3 * ctx.count);
  for (let a = 0; a < ctx.count; a++) {
    const ai = 3 * a, bi = 3 * ctx.next[a];
    endpoints[ai] = positions[bi] + ctx.nextX[a];
    endpoints[ai + 1] = positions[bi + 1]; endpoints[ai + 2] = positions[bi + 2];
  }
  const append = (a, b, p, q) => {
    const ai = 3 * a, bi = 3 * b, tx = p * ctx.W, ty = q * ctx.H;
    const crossing = intersectCoordinates(positions[ai], positions[ai + 1], positions[ai + 2],
      endpoints[ai], endpoints[ai + 1], endpoints[ai + 2],
      positions[bi] + tx, positions[bi + 1] + ty, positions[bi + 2],
      endpoints[bi] + tx, endpoints[bi + 1] + ty, endpoints[bi + 2]);
    if (!crossing) return;
    // These are newly created intersections, so attach metadata without cloning
    // the object (spread here produced a different V8 shape on every call).
    crossing.a = a; crossing.b = b;
    crossing.yarnA = ctx.yarnIndex[a]; crossing.yarnB = ctx.yarnIndex[b];
    crossing.segmentA = ctx.localIndex[a]; crossing.segmentB = ctx.localIndex[b];
    crossing.p = p; crossing.q = q;
    crossing.sA = ctx.localIndex[a] + crossing.u; crossing.sB = ctx.localIndex[b] + crossing.v;
    crossing.nA = ctx.pointCounts[crossing.yarnA]; crossing.nB = ctx.pointCounts[crossing.yarnB];
    if (!ctx.legacyPointContact) crossing.sB += p * crossing.nB;
    crossing.ownFeed = q === 0 && ownFeedPair(ctx, crossing.yarnA, crossing.yarnB);
    crossing.mainAboveSigma = ctx.yarns[crossing.yarnA].role === "main" ? 1 : -1;
    crossing.radiusSum = ctx.radius[a] + ctx.radius[b];
    crossings.push(crossing);
  };
  if (pairs) {
    for (let j = 0; j < pairs.length; j += 4) append(pairs[j], pairs[j + 1], pairs[j + 2], pairs[j + 3]);
  } else {
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      for (let a = 0; a < ctx.count; a++) for (let b = 0; b < ctx.count; b++) {
        if (allowedPair(ctx, a, b, p, q)) append(a, b, p, q);
      }
    }
  }
  // Stable ordering also makes distance ties independent of broad-phase bucket order.
  return crossings.sort((a, b) => a.yarnA - b.yarnA || a.yarnB - b.yarnB ||
    a.p - b.p || a.q - b.q || a.sA - b.sA || a.sB - b.sB);
}

export const crossingGroupKey = (crossing, byImage = false) => byImage
  ? `${crossing.yarnA}:${crossing.yarnB}:${crossing.p}:${crossing.q}`
  : `${crossing.yarnA}:${crossing.yarnB}:${crossing.q}`;

/** Joint shifts preserve both material coordinates of a crossing at the x seam. */
export function crossingMaterialDistance(previous, current, periodic = true) {
  if (!periodic) {
    const da = Math.abs(previous.sA - current.sA), db = Math.abs(previous.sB - current.sB);
    return da <= 3 && db <= 3 ? da + db : Infinity;
  }
  let distance = Infinity;
  for (let k = -1; k <= 1; k++) {
    const da = Math.abs(current.sA - previous.sA - k * current.nA);
    const db = Math.abs(current.sB - previous.sB - k * current.nB);
    if (da <= 3 && db <= 3) distance = Math.min(distance, da + db);
  }
  return distance;
}

function event(crossing, kind, iteration, byImage) {
  const { id, yarnA, yarnB, p, q, sA, sB, nA, nB, sigma, ownFeed, mainAboveSigma } = crossing;
  return { kind, iteration, step: iteration, key: crossingGroupKey(crossing, byImage),
    id, yarnA, yarnB, p, q, sA, sB, nA, nB, sigma, ownFeed, mainAboveSigma };
}

/** Greedy matching is global within each yarn/image group and strictly one-to-one. */
export function matchCrossings(previous, current, ctx = null, iteration = 0) {
  const groups = new Map(), assignments = new Int32Array(current.length).fill(-1);
  const byImage = !ctx || ctx.disableBoundaryMatching;
  const periodic = !!ctx && !ctx.disableBoundaryMatching;
  for (let j = 0; j < previous.length; j++) {
    const key = crossingGroupKey(previous[j], byImage);
    if (!groups.has(key)) groups.set(key, { previous: [], current: [] });
    groups.get(key).previous.push(j);
  }
  for (let j = 0; j < current.length; j++) {
    const key = crossingGroupKey(current[j], byImage);
    if (groups.has(key)) groups.get(key).current.push(j);
  }
  const usedPrevious = new Uint8Array(previous.length);
  let matched = 0;
  for (const group of groups.values()) {
    const edges = [];
    for (const a of group.previous) for (const b of group.current) {
      const distance = crossingMaterialDistance(previous[a], current[b], periodic);
      if (distance < Infinity) edges.push({ a, b, distance });
    }
    edges.sort((a, b) => a.distance - b.distance || a.a - b.a || a.b - b.b);
    for (const { a, b } of edges) {
      if (usedPrevious[a] || assignments[b] !== -1) continue;
      assignments[b] = a; usedPrevious[a] = 1; matched++;
    }
  }
  let minGapRatio = Infinity;
  let nextId = ctx?.nextCrossingId ?? previous.reduce((max, crossing) => Math.max(max, (crossing.id ?? 0) + 1), 1);
  const flipCrossings = [], birthEvents = [], deathEvents = [];
  const crossings = current.map((crossing, j) => {
    const predecessor = assignments[j];
    const sigma = predecessor < 0 ? Math.sign(crossing.zDifference) : previous[predecessor].sigma;
    const id = predecessor < 0 ? nextId++ : previous[predecessor].id;
    const tracked = { ...crossing, sigma, id };
    if (predecessor < 0) birthEvents.push(event(tracked, "birth", iteration, byImage));
    minGapRatio = Math.min(minGapRatio, sigma * crossing.zDifference / crossing.radiusSum);
    if (predecessor >= 0 && sigma * crossing.zDifference < 0) flipCrossings.push(tracked);
    return tracked;
  });
  for (let j = 0; j < previous.length; j++) {
    if (!usedPrevious[j]) deathEvents.push(event(previous[j], "death", iteration, byImage));
  }
  if (ctx) ctx.nextCrossingId = nextId;
  return { crossings, births: current.length - matched, deaths: previous.length - matched,
    matched, flips: flipCrossings.length, minGapRatio, flipCrossings, birthEvents, deathEvents };
}

/** E_x differentiates z only, with current XY crossing parameters held fixed. */
export function crossingEnergy(ctx, crossings, kx, gradient = null) {
  let energy = 0;
  for (const crossing of crossings) {
    const { a, b, u, v, sigma, zDifference, radiusSum } = crossing;
    const overlap = radiusSum - sigma * zDifference;
    if (overlap <= 0) continue;
    energy += 0.5 * kx * overlap * overlap;
    if (!gradient) continue;
    const derivative = -kx * overlap * sigma;
    gradient[3 * a + 2] += derivative * (1 - u);
    gradient[3 * ctx.next[a] + 2] += derivative * u;
    gradient[3 * b + 2] -= derivative * (1 - v);
    gradient[3 * ctx.next[b] + 2] -= derivative * v;
  }
  return energy;
}

export function verifyFinalCrossings(ctx, positions, tracked) {
  const exhaustive = enumerateCrossings(ctx, positions), byKey = new Map(), failures = [];
  const key = crossing => `${crossingGroupKey(crossing, true)}:${crossing.segmentA}:${crossing.segmentB}`;
  for (const crossing of tracked) {
    const k = key(crossing);
    if (byKey.has(k)) failures.push({ reason: "duplicateTrackedCrossing", key: k });
    byKey.set(k, crossing);
  }
  let matched = 0, minGapRatio = Infinity;
  for (const crossing of exhaustive) {
    const k = key(crossing), old = byKey.get(k);
    if (!old) { failures.push({ reason: "untrackedFinalCrossing", key: k }); continue; }
    byKey.delete(k);
    if (Math.abs(old.sA - crossing.sA) > 1e-9 || Math.abs(old.sB - crossing.sB) > 1e-9) {
      failures.push({ reason: "materialPositionMismatch", key: k }); continue;
    }
    matched++;
    const gapRatio = old.sigma * crossing.zDifference / crossing.radiusSum;
    minGapRatio = Math.min(minGapRatio, gapRatio);
    if (!(gapRatio > 0)) failures.push({ reason: "crossingOrderMismatch", key: k, sigma: old.sigma,
      zDifference: crossing.zDifference });
  }
  for (const k of byKey.keys()) failures.push({ reason: "missingFinalCrossing", key: k });
  return { pass: failures.length === 0 && matched === tracked.length,
    exhaustiveCount: exhaustive.length, trackedCount: tracked.length, matched, minGapRatio, failures };
}
