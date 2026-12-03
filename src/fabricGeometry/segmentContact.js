/** FT-1d segment contact. Lengths are mm; template arc length defines material neighbours. */
import { segmentScratch, updateSegmentScratch, midpointGrid } from "./segmentScratch.js";

const clamp01 = value => Math.max(0, Math.min(1, value));

// u and v are segment directions; w is A0 - B0. Reuse output in the hot loop.
function closestDisplacements(ux, uy, uz, vx, vy, vz, wx, wy, wz, out) {
  const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = ux * wx + uy * wy + uz * wz, f = vx * wx + vy * wy + vz * wz;
  const determinant = a * e - b * b;
  let s = a > 0 && e > 0 && determinant > 1e-20 ? clamp01((b * f - c * e) / determinant) : 0;
  let t = e > 0 ? (b * s + f) / e : 0;
  if (e === 0) s = a > 0 ? clamp01(-c / a) : 0;
  else if (t < 0) { t = 0; s = a > 0 ? clamp01(-c / a) : 0; }
  else if (t > 1) { t = 1; s = a > 0 ? clamp01((b - c) / a) : 0; }
  out.s = s; out.t = t;
  out.dx = wx + s * ux - t * vx;
  out.dy = wy + s * uy - t * vy;
  out.dz = wz + s * uz - t * vz;
  out.distance = Math.hypot(out.dx, out.dy, out.dz);
  return out;
}

/** Clamped segment closest points; parallel segments start with s = 0. */
export function closestSegmentPoints(a0, a1, b0, b1) {
  const hit = closestDisplacements(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2],
    b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2],
    a0[0] - b0[0], a0[1] - b0[1], a0[2] - b0[2], {});
  return { s: hit.s, t: hit.t, distance: hit.distance, delta: [hit.dx, hit.dy, hit.dz] };
}

/** Standalone analytic contact evaluator for the four endpoint gradient checks. */
export function segmentContactEnergy(a0, a1, b0, b1, radiusSum, kc = 4) {
  const hit = closestSegmentPoints(a0, a1, b0, b1);
  const overlap = Math.max(0, radiusSum - hit.distance);
  const factor = hit.distance > 0 ? -kc * overlap / hit.distance : 0;
  const force = hit.delta.map(value => factor * value);
  if (hit.distance === 0) force[2] = -kc * overlap;
  return { ...hit, energy: 0.5 * kc * overlap * overlap,
    gradient: [1 - hit.s, hit.s, -(1 - hit.t), -hit.t].map(weight => force.map(value => weight * value)) };
}

function excluded(ctx, a, b, p, q) {
  if (q !== 0 || ctx.yarnIndex[a] !== ctx.yarnIndex[b]) return false;
  const yi = ctx.yarnIndex[a];
  return Math.abs(ctx.material[b] + ctx.rest[b] / 2 + p * ctx.totals[yi] -
    ctx.material[a] - ctx.rest[a] / 2) < ctx.localExclusion[yi];
}

/** Canonical pairs count each image interaction once, including own-feed plating. */
export function segmentContactCandidates(ctx, positions, cap, cutoffRho = 1) {
  const { midpoint, lengths, maxLength } = updateSegmentScratch(ctx, positions);
  // Keep the historical grid and squared global test, so retained pairs never reorder.
  const range = maxLength + ctx.maxDiameter + 2 * 10 * Math.sqrt(3) * cap + 0.02, range2 = range * range;
  const { buckets, low, high, key } = midpointGrid(midpoint, ctx.count, range, 3);
  const skin = 4 * 10 * Math.sqrt(3) * cap;
  const pairs = [];
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    for (let b = 0; b < ctx.count; b++) {
      const bx = midpoint[3 * b] + p * ctx.W, by = midpoint[3 * b + 1] + q * ctx.H, bz = midpoint[3 * b + 2];
      const ix = Math.floor(bx / range), iy = Math.floor(by / range), iz = Math.floor(bz / range);
      for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) {
        for (let z = iz - 1; z <= iz + 1; z++) {
          if (x < low[0] || x > high[0] || y < low[1] || y > high[1] || z < low[2] || z > high[2]) continue;
          const bucket = buckets.get(key(x, y, z));
          if (!bucket) continue;
          for (const a of bucket) {
            if (a > b || (a === b && !(q > 0 || (q === 0 && p > 0))) || excluded(ctx, a, b, p, q)) continue;
            const dx = midpoint[3 * a] - bx, dy = midpoint[3 * a + 1] - by, dz = midpoint[3 * a + 2] - bz;
            const distance2 = dx * dx + dy * dy + dz * dz;
            const tight = (lengths[a] + lengths[b]) / 2 + cutoffRho * (ctx.radius[a] + ctx.radius[b]) + skin;
            if (distance2 <= range2 && distance2 <= tight * tight) pairs.push(a, b, p, q);
          }
        }
      }
    }
  }
  return Int32Array.from(pairs);
}

function segmentDirections(ctx, positions) {
  const { directions } = segmentScratch(ctx);
  for (let a = 0; a < ctx.count; a++) {
    const ai = 3 * a, bi = 3 * ctx.next[a];
    directions[ai] = positions[bi] + ctx.nextX[a] - positions[ai];
    directions[ai + 1] = positions[bi + 1] - positions[ai + 1];
    directions[ai + 2] = positions[bi + 2] - positions[ai + 2];
  }
  return directions;
}

function pairDistance(ctx, positions, directions, a, b, p, q, out) {
  const ai = 3 * a, bi = 3 * b;
  return closestDisplacements(directions[ai], directions[ai + 1], directions[ai + 2],
    directions[bi], directions[bi + 1], directions[bi + 2],
    positions[ai] - positions[bi] - p * ctx.W,
    positions[ai + 1] - positions[bi + 1] - q * ctx.H, positions[ai + 2] - positions[bi + 2], out);
}

/** Default Infinity reports the exact minimum over supplied pairs. Internal finite
 * cutoff skips only pairs certified above that rho threshold; rhoMin then retains
 * all values at/below the threshold (or Infinity), for the solver stopping test.
 * Energy and gradient are unchanged when cutoffRho >= 1.
 */
export function evaluateSegmentContactPairs(ctx, positions, pairs, kc, gradient = null, cutoffRho = Infinity) {
  const { directions, midpoint, lengths } = updateSegmentScratch(ctx, positions), hit = {};
  ctx.closestCalls = 0;
  let rhoMin = Infinity, pairsBelow095 = 0, overlapPairs = 0, energy = 0;
  for (let j = 0; j < pairs.length; j += 4) {
    const a = pairs[j], b = pairs[j + 1];
    const radiusSum = ctx.radius[a] + ctx.radius[b];
    if (Number.isFinite(cutoffRho)) {
      const dx = midpoint[3 * a] - midpoint[3 * b] - pairs[j + 2] * ctx.W;
      const dy = midpoint[3 * a + 1] - midpoint[3 * b + 1] - pairs[j + 3] * ctx.H;
      const dz = midpoint[3 * a + 2] - midpoint[3 * b + 2];
      const bound = (lengths[a] + lengths[b]) / 2 + cutoffRho * radiusSum;
      if (dx * dx + dy * dy + dz * dz > bound * bound) continue;
    }
    ctx.closestCalls++;
    pairDistance(ctx, positions, directions, a, b, pairs[j + 2], pairs[j + 3], hit);
    const rho = hit.distance / radiusSum;
    rhoMin = Math.min(rhoMin, rho);
    if (rho < 0.95) pairsBelow095++;
    const overlap = radiusSum - hit.distance;
    if (overlap <= 0) continue;
    overlapPairs++;
    energy += 0.5 * kc * overlap * overlap;
    if (!gradient) continue;
    const factor = hit.distance > 0 ? -kc * overlap / hit.distance : 0;
    const gx = factor * hit.dx, gy = factor * hit.dy;
    const gz = hit.distance > 0 ? factor * hit.dz : -kc * overlap;
    const ai = 3 * a, an = 3 * ctx.next[a], bi = 3 * b, bn = 3 * ctx.next[b];
    gradient[ai] += (1 - hit.s) * gx; gradient[ai + 1] += (1 - hit.s) * gy; gradient[ai + 2] += (1 - hit.s) * gz;
    gradient[an] += hit.s * gx; gradient[an + 1] += hit.s * gy; gradient[an + 2] += hit.s * gz;
    gradient[bi] -= (1 - hit.t) * gx; gradient[bi + 1] -= (1 - hit.t) * gy; gradient[bi + 2] -= (1 - hit.t) * gz;
    gradient[bn] -= hit.t * gx; gradient[bn + 1] -= hit.t * gy; gradient[bn + 2] -= hit.t * gz;
  }
  return { rhoMin, pairsBelow095, overlapPairs, energy };
}

function category(ctx, a, b, q) {
  const ya = ctx.yarnIndex[a], yb = ctx.yarnIndex[b], A = ctx.yarns[ya], B = ctx.yarns[yb];
  if (A.role === 'plating' && B.role === 'plating') return 'platingSelf';
  if (A.role === 'main' && B.role === 'main') return ya === yb && q === 0 ? 'mainSelf' : 'mainOtherMain';
  return A.feed === B.feed && q === 0 ? 'mainOwnPlating' : 'mainOtherPlating';
}

/** Independent full enumeration; no broad-phase candidate radius is used for acceptance. */
export function exhaustiveSegmentContacts(ctx, positions) {
  const directions = segmentDirections(ctx, positions), hit = {};
  const countsBelow09 = { platingSelf: 0, mainSelf: 0, mainOwnPlating: 0, mainOtherPlating: 0, mainOtherMain: 0 };
  let rhoSeg = Infinity, rhoOwn = Infinity, pairsBelow09 = 0, evaluatedPairs = 0, minimumPair = null, minimumOwnPair = null;
  const describe = (a, b, p, q, rho) => ({ yarnA: ctx.yarns[ctx.yarnIndex[a]].id,
    yarnB: ctx.yarns[ctx.yarnIndex[b]].id, segmentA: a - ctx.starts[ctx.yarnIndex[a]],
    segmentB: b - ctx.starts[ctx.yarnIndex[b]], p, q, s: hit.s, t: hit.t, distanceMm: hit.distance, rho });
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    for (let a = 0; a < ctx.count; a++) for (let b = a; b < ctx.count; b++) {
      if ((a === b && !(q > 0 || (q === 0 && p > 0))) || excluded(ctx, a, b, p, q)) continue;
      pairDistance(ctx, positions, directions, a, b, p, q, hit);
      evaluatedPairs++;
      const rho = hit.distance / (ctx.radius[a] + ctx.radius[b]), kind = category(ctx, a, b, q);
      if (rho < rhoSeg) { rhoSeg = rho; minimumPair = describe(a, b, p, q, rho); }
      if (kind === 'mainOwnPlating' && rho < rhoOwn) { rhoOwn = rho; minimumOwnPair = describe(a, b, p, q, rho); }
      if (rho < 0.9) { pairsBelow09++; countsBelow09[kind]++; }
    }
  }
  return { rhoSeg, rhoOwn, pairsBelow09,
    countsBelow09, evaluatedPairs, minimumPair, minimumOwnPair,
    enumeration: 'All canonical segment pairs, B images p,q in {-1,0,1}; template midpoint material exclusion.' };
}
