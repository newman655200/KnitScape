/** FT-1b crossing-tracked relaxation: geometry construction, not mechanical equilibrium. */
import { createCrossingContext, crossingCandidates, enumerateCrossings, matchCrossings,
  crossingEnergy, verifyFinalCrossings } from "./crossingTracking.js";
import { midpointGrid } from "./segmentScratch.js";
import { pointStepSizes, templateStability } from "./stableStep.js";
import { segmentContactCandidates, evaluateSegmentContactPairs, exhaustiveSegmentContacts } from "./segmentContact.js";
import { explainCrossingEvents, createIdentitySignatures, evaluateIdentitySignatures } from "./crossingEvents.js";

const DEFAULTS = Object.freeze({ ks: 1, kb: 2e-3, kc: 4, kx: 100, lengthAllowance: 1.1, eta: 2e-3,
  stepCap: 0.002, maxIterations: 8000, relativeEnergyTolerance: 1e-6,
  stableSteps: 100, targetRho: 0.95, traceEvery: 500 });

function parameters(options, template) {
  const result = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS)) if (options[key] !== undefined) result[key] = options[key];
  for (const [key, value] of Object.entries(result)) {
    if (!Number.isFinite(value) || value < 0) throw new RangeError(`Invalid relaxation parameter ${key}.`);
  }
  if (!(result.lengthAllowance > 0)) throw new RangeError("Invalid relaxation parameter lengthAllowance.");
  for (const key of ["maxIterations", "stableSteps", "traceEvery"]) {
    if (!Number.isInteger(result[key]) || (key !== "maxIterations" && result[key] === 0)) {
      throw new RangeError(`Invalid integer relaxation parameter ${key}.`);
    }
  }
  for (const key of ["legacyPointContact", "disableBoundaryMatching"]) {
    if (options[key] === undefined) continue;
    if (typeof options[key] !== "boolean") throw new RangeError(`Invalid relaxation option ${key}.`);
    result[key] = options[key];
  }
  const map = options.yarnLengthAllowance;
  if (map !== undefined) {
    if (map === null || typeof map !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(map)) ||
        Reflect.ownKeys(map).length !== template.yarns.length ||
        template.yarns.some(({ id }) => !Object.hasOwn(map, id) || !Number.isFinite(map[id]) || map[id] <= 0)) {
      throw new RangeError("yarnLengthAllowance requires one finite positive value per template yarn id.");
    }
    result.yarnLengthAllowance = map;
  }
  return result;
}

function flatten(yarns, templateYarns = null) {
  if (!Array.isArray(yarns) || yarns.length === 0 ||
      (templateYarns && yarns.length !== templateYarns.length)) {
    throw new RangeError("Geometry requires a nonempty yarn list matching the template.");
  }
  for (const [index, yarn] of yarns.entries()) {
    if (!Array.isArray(yarn?.points) || yarn.points.length < 3 ||
        (templateYarns && yarn.points.length !== templateYarns[index].points.length)) {
      throw new RangeError("Geometry requires finite xyz points with the same per-yarn counts as the template.");
    }
    for (const point of yarn.points) {
      if (!Array.isArray(point) || point.length !== 3 ||
          !Number.isFinite(point[0]) || !Number.isFinite(point[1]) || !Number.isFinite(point[2])) {
        throw new RangeError("Geometry requires finite xyz points with the same per-yarn counts as the template.");
      }
    }
  }
  return Float64Array.from(yarns.flatMap(yarn => yarn.points.flat()));
}

function context(template, params = DEFAULTS) {
  const { W, H } = template.cell;
  if (!(W > 0 && H > 0 && Number.isFinite(W + H))) throw new RangeError("Invalid geometry cell.");
  const initial = flatten(template.yarns), count = initial.length / 3;
  const previous = new Int32Array(count), next = new Int32Array(count);
  const previousX = new Float64Array(count), nextX = new Float64Array(count);
  const rest = new Float64Array(count), material = new Float64Array(count);
  const allowance = new Float64Array(count);
  const yarnIndex = new Int32Array(count), radius = new Float64Array(count);
  const localExclusion = new Float64Array(template.yarns.length), totals = [], starts = [];
  let offset = 0, maxDiameter = 0;
  template.yarns.forEach((yarn, yi) => {
    const length = yarn.points.length;
    if (!(yarn.diameterMm > 0) || !Number.isFinite(yarn.diameterMm) ||
        !(yarn.mainRadiusMm > 0) || !Number.isFinite(yarn.mainRadiusMm)) {
      throw new RangeError("Relaxation requires finite positive yarn radii.");
    }
    starts.push(offset);
    allowance.fill(params.yarnLengthAllowance?.[yarn.id] ?? params.lengthAllowance, offset, offset + length);
    maxDiameter = Math.max(maxDiameter, yarn.diameterMm);
    localExclusion[yi] = 6 * yarn.mainRadiusMm;
    let total = 0;
    for (let j = 0; j < length; j++) {
      const a = offset + j, b = offset + (j + 1) % length;
      previous[a] = offset + (j + length - 1) % length;
      next[a] = b;
      previousX[a] = j === 0 ? -W : 0;
      nextX[a] = j === length - 1 ? W : 0;
      rest[a] = Math.hypot(initial[3 * b] + nextX[a] - initial[3 * a],
        initial[3 * b + 1] - initial[3 * a + 1], initial[3 * b + 2] - initial[3 * a + 2]);
      if (!(rest[a] > 0) || !Number.isFinite(rest[a])) throw new RangeError("Invalid template segment.");
      material[a] = total;
      total += rest[a];
      yarnIndex[a] = yi;
      radius[a] = yarn.diameterMm / 2;
    }
    totals.push(total);
    offset += length;
  });
  return { W, H, count, initial, previous, next, previousX, nextX, rest, material, allowance,
    yarnIndex, radius, localExclusion, totals, starts, maxDiameter, yarns: template.yarns };
}

function excluded(ctx, a, b, p, q) {
  if (q !== 0 || ctx.yarnIndex[a] !== ctx.yarnIndex[b]) return false;
  const yi = ctx.yarnIndex[a];
  // Material coordinates are fixed at the template. Only the x seam continues this strand;
  // a nonzero course image q is a distinct row of yarn, including when its id is equal.
  return Math.abs(ctx.material[b] + p * ctx.totals[yi] - ctx.material[a]) < ctx.localExclusion[yi];
}

/** Grid broad phase, canonical (a,b,p,q) pairs: exchanging endpoints negates the image. */
function gridPairs(ctx, positions, range) {
  const { buckets, low, high, key } = midpointGrid(positions, ctx.count, range, 3);
  const pairs = [], range2 = range * range;
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    const tx = p * ctx.W, ty = q * ctx.H;
    for (let b = 0; b < ctx.count; b++) {
      const bx = positions[3 * b] + tx, by = positions[3 * b + 1] + ty, bz = positions[3 * b + 2];
      const ix = Math.floor(bx / range), iy = Math.floor(by / range), iz = Math.floor(bz / range);
      if (ix < low[0] - 1 || ix > high[0] + 1 || iy < low[1] - 1 || iy > high[1] + 1 ||
          iz < low[2] - 1 || iz > high[2] + 1) continue;
      for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) {
        for (let z = iz - 1; z <= iz + 1; z++) {
          if (x < low[0] || x > high[0] || y < low[1] || y > high[1] || z < low[2] || z > high[2]) continue;
          const bucket = buckets.get(key(x, y, z));
          if (!bucket) continue;
          for (const a of bucket) {
            if (a > b || (a === b && !(q > 0 || (q === 0 && p > 0))) || excluded(ctx, a, b, p, q)) continue;
            const dx = positions[3 * a] - bx, dy = positions[3 * a + 1] - by, dz = positions[3 * a + 2] - bz;
            if (dx * dx + dy * dy + dz * dz <= range2) pairs.push(a, b, p, q);
          }
        }
      }
    }
  }
  return Int32Array.from(pairs);
}

function contacts(ctx, positions, pairs, kc, gradient) {
  let rhoMin = Infinity, pairsBelow095 = 0, overlapPairs = 0, energy = 0;
  for (let j = 0; j < pairs.length; j += 4) {
    const a = pairs[j], b = pairs[j + 1], ai = 3 * a, bi = 3 * b;
    const dx = positions[ai] - positions[bi] - pairs[j + 2] * ctx.W;
    const dy = positions[ai + 1] - positions[bi + 1] - pairs[j + 3] * ctx.H;
    const dz = positions[ai + 2] - positions[bi + 2];
    const distance = Math.hypot(dx, dy, dz), diameter = ctx.radius[a] + ctx.radius[b];
    const rho = distance / diameter;
    rhoMin = Math.min(rhoMin, rho);
    if (rho < 0.95) pairsBelow095++;
    const overlap = diameter - distance;
    if (overlap <= 0) continue;
    overlapPairs++;
    energy += 0.5 * kc * overlap * overlap;
    if (gradient) {
      const factor = distance > 0 ? -kc * overlap / distance : 0;
      const gx = factor * dx, gy = factor * dy;
      // At an exact coincidence the radial derivative has no unique direction.
      // A fixed z direction supplies a deterministic separating subgradient.
      const gz = distance > 0 ? factor * dz : -kc * overlap;
      gradient[ai] += gx; gradient[ai + 1] += gy; gradient[ai + 2] += gz;
      gradient[bi] -= gx; gradient[bi + 1] -= gy; gradient[bi + 2] -= gz;
    }
  }
  return { rhoMin, pairsBelow095, overlapPairs, energy };
}

function exactContacts(ctx, positions, kc) {
  let range = ctx.maxDiameter;
  // Once range >= rho_min * maxDiameter every unseen pair has a larger ratio.
  // This also reports the true minimum when the yarns do not overlap at all.
  for (;;) {
    const result = contacts(ctx, positions, gridPairs(ctx, positions, range), kc);
    if (Number.isFinite(result.rhoMin) && range >= result.rhoMin * ctx.maxDiameter) return result;
    range = Number.isFinite(result.rhoMin) ? Math.max(range * 2, result.rhoMin * ctx.maxDiameter) : range * 2;
  }
}

function energy(ctx, positions, pairs, params, crossings, gradient = new Float64Array(positions.length)) {
  gradient.fill(0);
  let stretchEnergy = 0, bendingEnergy = 0, maxSegmentStrain = 0;
  for (let a = 0; a < ctx.count; a++) {
    const ai = 3 * a, bi = 3 * ctx.next[a], pi = 3 * ctx.previous[a];
    const dx = positions[bi] + ctx.nextX[a] - positions[ai];
    const dy = positions[bi + 1] - positions[ai + 1], dz = positions[bi + 2] - positions[ai + 2];
    const rest = ctx.allowance[a] * ctx.rest[a];
    const length = Math.hypot(dx, dy, dz), strain = (length - rest) / rest;
    maxSegmentStrain = Math.max(maxSegmentStrain, Math.abs(strain));
    stretchEnergy += params.ks * rest * strain * strain;
    const factor = length > 0 ? 2 * params.ks * strain / length : 0;
    gradient[ai] -= factor * dx; gradient[ai + 1] -= factor * dy; gradient[ai + 2] -= factor * dz;
    gradient[bi] += factor * dx; gradient[bi + 1] += factor * dy; gradient[bi + 2] += factor * dz;
    const scale = params.kb / (ctx.rest[a] * ctx.rest[a]);
    for (let k = 0; k < 3; k++) {
      const bend = positions[pi + k] - 2 * positions[ai + k] + positions[bi + k] +
        (k === 0 ? ctx.previousX[a] + ctx.nextX[a] : 0);
      bendingEnergy += scale * bend * bend;
      const gb = 2 * scale * bend;
      gradient[pi + k] += gb; gradient[ai + k] -= 2 * gb; gradient[bi + k] += gb;
    }
  }
  const contact = params.legacyPointContact ? contacts(ctx, positions, pairs, params.kc, gradient) :
    evaluateSegmentContactPairs(ctx, positions, pairs, params.kc, gradient, Math.max(1, params.targetRho));
  const crossEnergy = crossingEnergy(ctx, crossings, params.kx, gradient);
  return { totalEnergy: stretchEnergy + bendingEnergy + contact.energy + crossEnergy, stretchEnergy,
    bendingEnergy, contactEnergy: contact.energy, crossingEnergy: crossEnergy, rhoMin: contact.rhoMin,
    pairsBelow095: contact.pairsBelow095, overlapPairs: contact.overlapPairs, maxSegmentStrain, gradient };
}

function symmetryOrbits(template, ctx) {
  const group = template.symmetryGroup ?? [];
  if (group.length === 0) return [];
  const { m, n, W, H } = template.cell;
  const w = W / m, c = H / n;
  const byFeedRole = new Map(template.yarns.map((yarn, index) => [`${yarn.feed}:${yarn.role}`, index]));
  const seen = new Uint8Array(ctx.count), orbits = [];
  for (let yi = 0; yi < template.yarns.length; yi++) {
    const yarn = template.yarns[yi], length = yarn.points.length, samples = length / m;
    if (!Number.isInteger(samples)) throw new RangeError("Symmetry requires equal sample counts per needle.");
    for (let j = 0; j < length; j++) {
      const a = ctx.starts[yi] + j;
      if (seen[a]) continue;
      const orbit = [[a, 0, 0]];
      seen[a] = 1;
      for (const element of group) {
        const di = element.deltaNeedle ?? element[0], df = element.deltaFeed ?? element[1];
        const feed = (yarn.feed + df) % n, index = j + di * samples;
        const targetYarn = byFeedRole.get(`${feed}:${yarn.role}`);
        if (targetYarn === undefined || template.yarns[targetYarn].points.length !== length) {
          throw new RangeError("Symmetry maps to an incompatible yarn.");
        }
        const b = ctx.starts[targetYarn] + index % length;
        if (b === a) continue;
        orbit.push([b, di * w - Math.floor(index / length) * W,
          df * c - Math.floor((yarn.feed + df) / n) * H]);
        seen[b] = 1;
      }
      orbits.push(orbit);
    }
  }
  return orbits;
}

function projectSymmetry(positions, orbits) {
  for (const orbit of orbits) {
    let x = 0, y = 0, z = 0;
    for (const [a, tx, ty] of orbit) {
      x += positions[3 * a] - tx; y += positions[3 * a + 1] - ty; z += positions[3 * a + 2];
    }
    x /= orbit.length; y /= orbit.length; z /= orbit.length;
    for (const [a, tx, ty] of orbit) {
      positions[3 * a] = x + tx; positions[3 * a + 1] = y + ty; positions[3 * a + 2] = z;
    }
  }
}

function projectAllKReflection(positions, template, ctx) {
  // FT-1 (g): material reversal about a 1x1 all-K needle. At j=0 the
  // reflected point belongs to the previous x image; all other pairs sum to W.
  template.yarns.forEach((yarn, yi) => {
    const length = yarn.points.length, start = ctx.starts[yi];
    positions[3 * start] = 0;
    for (let j = 1; j <= Math.floor(length / 2); j++) {
      const ai = 3 * (start + j), bi = 3 * (start + length - j);
      const x = (positions[ai] + ctx.W - positions[bi]) / 2;
      const y = (positions[ai + 1] + positions[bi + 1]) / 2;
      const z = (positions[ai + 2] + positions[bi + 2]) / 2;
      positions[ai] = x; positions[bi] = ctx.W - x;
      positions[ai + 1] = y; positions[bi + 1] = y;
      positions[ai + 2] = z; positions[bi + 2] = z;
    }
  });
}

function snapshot(value, iteration, exact) {
  const { gradient, ...metrics } = value;
  return { iteration, ...metrics, ...(exact ? { rhoMin: exact.rhoMin, pairsBelow095: exact.pairsBelow095,
    overlapPairs: exact.overlapPairs } : {}) };
}

/** Contact checks always use material distances from template, even for relaxed yarns. */
export function evaluateGeometryContacts(template, yarns = template.yarns) {
  const ctx = context(template);
  return exactContacts(ctx, flatten(yarns, template.yarns), DEFAULTS.kc);
}

/** Full segment enumeration, with the same template-material exclusion as contact energy. */
export function evaluateGeometrySegmentContacts(template, yarns = template.yarns) {
  const ctx = context(template);
  return exhaustiveSegmentContacts(ctx, flatten(yarns, template.yarns));
}

/** Shared analytic energy evaluator; gradient follows yarn / point / xyz indexing. */
export function evaluateGeometryEnergy(template, yarns = template.yarns, options = {}) {
  return evaluateGeometryEnergyDetails(template, yarns, options).metrics;
}

/** Keep the segment allowances available for the maximum strain location in checkGeometry. */
export function evaluateGeometryEnergyDetails(template, yarns, options) {
  const params = parameters(options, template), ctx = context(template, params), positions = flatten(yarns, template.yarns);
  const crossingCtx = createCrossingContext(template, params);
  // Standalone diagnostics initialize the order from their input state. During relaxation,
  // inherited orders are supplied to energy() instead and cannot reset at a crossing.
  const crossings = matchCrossings([], enumerateCrossings(crossingCtx, positions), crossingCtx).crossings;
  const pairs = params.legacyPointContact ? gridPairs(ctx, positions, ctx.maxDiameter) :
    segmentContactCandidates(ctx, positions, 0);
  const result = energy(ctx, positions, pairs, params, crossings);
  const metrics = { ...snapshot(result, 0, exactContacts(ctx, positions, params.kc)),
    gradient: template.yarns.map((yarn, yi) => yarn.points.map((_, j) =>
      Array.from(result.gradient.slice(3 * (ctx.starts[yi] + j), 3 * (ctx.starts[yi] + j) + 3)))) };
  return { metrics, allowance: ctx.allowance };
}

/** Pure template step diagnostics, including arrays for symmetry verification. */
export function evaluateGeometryStepSizes(template, options = {}) {
  const params = parameters(options, template), ctx = context(template, params);
  const reflection = template.cell.m === 1 && template.cell.n === 1 && template.operations?.[0]?.[0] === "K";
  const steps = pointStepSizes(template, ctx, params, symmetryOrbits(template, ctx), reflection);
  return { ...steps.summary,
    etaByYarn: template.yarns.map((yarn, yi) => Array.from(steps.eta.slice(ctx.starts[yi], ctx.starts[yi] + yarn.points.length))),
    stiffnessByYarn: template.yarns.map((yarn, yi) => Array.from(steps.stiffness.slice(ctx.starts[yi], ctx.starts[yi] + yarn.points.length))) };
}

/** Same Hessian and power iteration for scaled steps and the negative control. */
export function evaluateGeometryStability(template, options = {}) {
  const params = parameters(options, template), ctx = context(template, params);
  const reflection = template.cell.m === 1 && template.cell.n === 1 && template.operations?.[0]?.[0] === "K";
  const steps = pointStepSizes(template, ctx, params, symmetryOrbits(template, ctx), reflection);
  return { pointStep: steps.summary, ...templateStability(template, ctx, params, steps) };
}

export function relaxGeometry(template, options = {}) {
  const params = parameters(options, template), ctx = context(template, params), positions = ctx.initial.slice();
  const crossingCtx = createCrossingContext(template, params), orbits = symmetryOrbits(template, ctx);
  const motionSkin = 2 * 10 * Math.sqrt(3) * params.stepCap;
  const allKReflection = template.cell.m === 1 && template.cell.n === 1 && template.operations?.[0]?.[0] === "K";
  const pointSteps = pointStepSizes(template, ctx, params, orbits, allKReflection);
  const stability = templateStability(template, ctx, params, pointSteps);
  const previousPositions = new Float64Array(positions.length);
  let maxPointDisplacementMm = 0, lastDisplacementCoordinate = 0;
  const contactPairs = () => params.legacyPointContact ? gridPairs(ctx, positions, ctx.maxDiameter + motionSkin) :
    segmentContactCandidates(ctx, positions, params.stepCap, Math.max(1, params.targetRho));
  const templateSegments = exhaustiveSegmentContacts(ctx, positions);
  let pairs = contactPairs();
  let candidates = crossingCandidates(crossingCtx, positions, params.stepCap);
  const initialCrossings = matchCrossings([], enumerateCrossings(crossingCtx, positions, candidates), crossingCtx, 0);
  let tracked = initialCrossings.crossings;
  const events = [...initialCrossings.birthEvents];
  const identity = createIdentitySignatures(template, tracked);
  const tracking = { initialCount: tracked.length, currentCount: tracked.length, currentFlips: 0,
    births: 0, deaths: 0, maxFlips: 0, minGapRatio: initialCrossings.minGapRatio, firstFlip: null,
    ownFeed: { initialCount: tracked.filter(crossing => crossing.ownFeed).length,
      currentCount: tracked.filter(crossing => crossing.ownFeed).length, births: 0, deaths: 0 } };
  const trackingSnapshot = () => ({ crossingCount: tracked.length, crossingBirths: tracking.births,
    crossingDeaths: tracking.deaths, crossingFlips: tracking.currentFlips,
    maxCrossingFlips: tracking.maxFlips, minCrossingGapRatio: tracking.minGapRatio });
  let current = energy(ctx, positions, pairs, params, tracked), stable = 0, iterations = 0, reason = "iterationLimit";
  // Borrowed read-only diagnostics; never included in deterministic output/parameters.
  const observe = step => options.onStep?.({ attempt: options.observerAttempt ?? 0, step, positions,
    contactContext: ctx, crossingContext: crossingCtx, contactPairs: pairs, crossingPairs: candidates,
    closestCalls: params.legacyPointContact ? pairs.length / 4 : ctx.closestCalls,
    refreshed: step % 10 === 0, parameters: params });
  observe(0);
  const trace = [{ ...snapshot(current, 0, exactContacts(ctx, positions, params.kc)), ...trackingSnapshot() }];
  for (let iteration = 1; iteration <= params.maxIterations; iteration++) {
    const previousEnergy = current.totalEnergy;
    previousPositions.set(positions);
    for (let k = 0; k < positions.length; k++) {
      positions[k] -= Math.max(-params.stepCap, Math.min(params.stepCap, pointSteps.eta[Math.floor(k / 3)] * current.gradient[k]));
    }
    projectSymmetry(positions, orbits);
    if (allKReflection) projectAllKReflection(positions, template, ctx);
    maxPointDisplacementMm = 0;
    for (let k = 0; k < positions.length; k++) {
      const displacement = Math.abs(positions[k] - previousPositions[k]);
      if (displacement > maxPointDisplacementMm) { maxPointDisplacementMm = displacement; lastDisplacementCoordinate = k; }
    }
    if (iteration % 10 === 0) {
      pairs = contactPairs();
      candidates = crossingCandidates(crossingCtx, positions, params.stepCap);
    }
    // This update happens after every projected step, including the final step.
    const update = matchCrossings(tracked, enumerateCrossings(crossingCtx, positions, candidates), crossingCtx, iteration);
    tracked = update.crossings;
    events.push(...update.birthEvents, ...update.deathEvents);
    tracking.ownFeed.currentCount = tracked.filter(crossing => crossing.ownFeed).length;
    tracking.ownFeed.births += update.birthEvents.filter(event => event.ownFeed).length;
    tracking.ownFeed.deaths += update.deathEvents.filter(event => event.ownFeed).length;
    tracking.currentCount = tracked.length; tracking.currentFlips = update.flips;
    tracking.births += update.births; tracking.deaths += update.deaths;
    tracking.maxFlips = Math.max(tracking.maxFlips, update.flips);
    tracking.minGapRatio = Math.min(tracking.minGapRatio, update.minGapRatio);
    if (update.flips && !tracking.firstFlip) tracking.firstFlip = { iteration, crossings: update.flipCrossings };
    current = energy(ctx, positions, pairs, params, tracked, current.gradient);
    observe(iteration);
    const relativeChange = Math.abs(current.totalEnergy - previousEnergy) / Math.max(Math.abs(previousEnergy), 1e-30);
    stable = relativeChange < params.relativeEnergyTolerance ? stable + 1 : 0;
    iterations = iteration;
    if (iteration % params.traceEvery === 0) trace.push({
      ...snapshot(current, iteration, exactContacts(ctx, positions, params.kc)), ...trackingSnapshot() });
    // The candidate radius covers all overlaps; an empty candidate set also certifies rho >= 1.
    if (current.rhoMin >= params.targetRho && stable >= params.stableSteps) { reason = "converged"; break; }
  }
  const displacementPoint = Math.floor(lastDisplacementCoordinate / 3);
  const displacementYarn = ctx.yarnIndex[displacementPoint];
  const final = { ...snapshot(current, iterations, exactContacts(ctx, positions, params.kc)), ...trackingSnapshot(),
    maxPointDisplacementMm, lastDisplacementLocation: { yarnId: template.yarns[displacementYarn].id,
      pointIndex: displacementPoint - ctx.starts[displacementYarn], axis: "xyz"[lastDisplacementCoordinate % 3] } };
  tracking.finalVerification = verifyFinalCrossings(crossingCtx, positions, tracked);
  tracking.eventExplanation = explainCrossingEvents(events, {
    disableBoundaryMatching: Boolean(params.legacyPointContact || params.disableBoundaryMatching) });
  tracking.identitySignatures = evaluateIdentitySignatures(identity, tracked, tracking.eventExplanation);
  const yarns = template.yarns.map((yarn, yi) => {
    const points = yarn.points.map((_, j) => Array.from(positions.slice(3 * (ctx.starts[yi] + j), 3 * (ctx.starts[yi] + j) + 3)));
    return { ...yarn, points, periodicEndpoint: [points[0][0] + ctx.W, points[0][1], points[0][2]] };
  });
  return { ...template, yarns, report: { iterations, reason, parameters: params, trace, final, crossingTracking: tracking,
    contactModel: params.legacyPointContact ? "legacy-point-point" : "segment-segment",
    segmentContacts: { template: templateSegments, relaxed: exhaustiveSegmentContacts(ctx, positions) },
    pointStep: pointSteps.summary, stability,
    symmetryProjection: { translations: orbits.length > 0, allK1x1Reflection: allKReflection,
      reflectionReason: allKReflection ? "FT-1 (g); outgoing L0_k bending weights alone do not preserve point reflection." : null },
    elapsedTime: "Measured externally by the review command; omitted from deterministic geometry output." } };
}
