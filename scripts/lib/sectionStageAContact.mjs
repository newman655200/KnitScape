import { evaluatePeriodicContact, diagnosePeriodicContact } from "../../src/fabricForm/periodicContact.js";
import { integrateSegmentContact, integrateSegmentBarrier, segmentDistance } from "../../src/fabricForm/yarnContact.js";
import { edgeEndpoints, actualEdgeVector } from "../../src/fabricForm/periodicCell.js";
import { isLocalMaterialPair } from "../../src/fabricForm/fabricFormTopology.js";

const GROUPS = ["waleSpacing", "courseSpacing", "diagonal", "sameLoop"];
const VARIANTS = ["avg", "in", "out"];
const MODES = ["total", "contactOnly"];
const QUADRATURE_ORDER = 12;
const GRADIENT_TOLERANCE = 1e-10;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]];
const pairForce = gradient => Math.hypot(...gradient[0].map((x, k) => x + gradient[1][k]));

function unit(vector) {
  const length = Math.hypot(...vector);
  if (!(length > 0) || !Number.isFinite(length)) throw new RangeError("SA-1 requires a nondegenerate local frame.");
  return vector.map(value => value / length);
}

function nodeFrames(cell) {
  const incoming = new Array(cell.positions.length), outgoing = new Array(cell.positions.length);
  for (const edge of cell.topology.edges) {
    if (incoming[edge.to] || outgoing[edge.from]) {
      throw new RangeError("SA-1 requires one incoming and one outgoing edge per node.");
    }
    const entry = { tangent: unit(actualEdgeVector(cell, edge)), restLength: edge.restLength };
    incoming[edge.to] = entry;
    outgoing[edge.from] = entry;
  }
  const frames = {}, frameMinima = {};
  for (const variant of VARIANTS) {
    frameMinima[variant] = Infinity;
    frames[variant] = cell.positions.map((_, index) => {
      const a = incoming[index], b = outgoing[index];
      if (!a || !b) throw new RangeError("SA-1 requires two incident material edges per node.");
      const t = variant === "avg" ? unit(a.tangent.map((x, k) => x + b.tangent[k])) :
        (variant === "in" ? a.tangent : b.tangent);
      const thickness = [-t[2] * t[0], -t[2] * t[1], 1 - t[2] * t[2]];
      frameMinima[variant] = Math.min(frameMinima[variant], Math.hypot(...thickness));
      const et = unit(thickness), ew = cross(t, et);
      return { t, et, ew, length: (a.restLength + b.restLength) / 2 };
    });
  }
  return { frames, frameMinima };
}

function projectLoads(pairs, frames) {
  const loads = {}, loadDecomposition = {};
  for (const variant of VARIANTS) {
    loads[variant] = {};
    loadDecomposition[variant] = {};
    for (const mode of MODES) {
      const nodeLoads = frames[variant].map(() => []);
      const groups = Object.fromEntries(GROUPS.map(group => [group,
        { sumW: 0, weightedThicknessSum: 0, thicknessShare: null }]));
      for (const pair of pairs) {
        // Preserve each (pair, endpoint) load, including repeated node indices.
        // Summing forces before projection would cancel distinct contact loads.
        pair.indices.forEach((index, endpoint) => {
          const { t, et, ew } = frames[variant][index], force = pair.forces[mode][endpoint];
          const parallel = dot(force, t), perpendicular = force.map((x, k) => x - parallel * t[k]);
          const w = Math.hypot(...perpendicular);
          if (w === 0) return;
          const nc = perpendicular.map(x => -x / w);
          const ct2 = dot(nc, et) ** 2, cw2 = dot(nc, ew) ** 2;
          nodeLoads[index].push({ w, ct2, cw2 });
          groups[pair.group].sumW += w;
          groups[pair.group].weightedThicknessSum += w * ct2;
        });
      }
      for (const group of Object.values(groups)) {
        group.thicknessShare = group.sumW > 0 ? group.weightedThicknessSum / group.sumW : null;
      }
      loads[variant][mode] = nodeLoads;
      loadDecomposition[variant][mode] = groups;
    }
  }
  return { loads, loadDecomposition };
}

/** Read-only SA-1 preparation. Coordinates/frames/pairs remain in memory; only
 * checks, frameMinima and loadDecomposition belong in the saved summary. */
export function prepareSectionCase(input) {
  const { cell, params } = input;
  const evaluated = evaluatePeriodicContact(cell, params, { quadratureOrder: QUADRATURE_ORDER });
  const diagnosed = diagnosePeriodicContact(cell, params, { quadratureOrder: QUADRATURE_ORDER });
  const { pMax, qMax } = evaluated.imageBounds;
  const { m, n, nodesPerLoop } = cell.topology;
  const yarns = new Map(cell.topology.yarns.map(yarn => [yarn.id, yarn]));
  const entries = cell.topology.edges.map(edge => ({ edge, points: edgeEndpoints(cell, edge) }));
  const pairs = [], accumulated = new Float64Array(3 * cell.positions.length);
  const counts = Object.fromEntries(GROUPS.map(group => [group, 0]));
  const barrier = { activePairs: 0, energyNmm: 0, pairForceSumN: 0, pairForceMaxN: 0,
    contactPairForceSumN: 0, totalPairForceSumN: 0, pairForceFractionOfTotal: null };

  // Enumerate the kernel's bounded image set in its q/p/target/origin order.
  // The seven frozen cells are small, so an additional spatial index is unnecessary.
  for (let q = -qMax; q <= qMax; q++) for (let p = -pMax; p <= pMax; p++) {
    const translateX = p * cell.W + q * cell.S, translateY = q * cell.H;
    for (let targetIndex = 0; targetIndex < entries.length; targetIndex++) {
      const target = entries[targetIndex];
      const targetPoints = target.points.map(point =>
        [point[0] + translateX, point[1] + translateY, point[2]]);
      for (let originIndex = 0; originIndex <= targetIndex; originIndex++) {
        if (originIndex === targetIndex && !(q > 0 || (q === 0 && p > 0))) continue;
        const origin = entries[originIndex];
        if (isLocalMaterialPair(cell.topology, origin.edge, target.edge, p, q, 2 * params.d_e)) continue;
        const closest = segmentDistance(...origin.points, ...targetPoints);
        if (closest.distance >= params.d_e) continue;
        const contact = integrateSegmentContact(...origin.points, ...targetPoints, params, QUADRATURE_ORDER);
        const protection = integrateSegmentBarrier(...origin.points, ...targetPoints, params, QUADRATURE_ORDER);
        const gradient = contact.gradient.map((row, endpoint) => row.map((x, k) => x + protection.gradient[endpoint][k]));
        const indices = [origin.edge.from, origin.edge.to, target.edge.from, target.edge.to];
        indices.forEach((index, endpoint) => {
          for (let k = 0; k < 3; k++) accumulated[3 * index + k] += gradient[endpoint][k];
        });
        const deltaWale = Math.floor(target.edge.order / nodesPerLoop) -
          Math.floor(origin.edge.order / nodesPerLoop) + p * m;
        const deltaCourse = yarns.get(target.edge.yarnId).feed - yarns.get(origin.edge.yarnId).feed + q * n;
        const group = deltaWale !== 0 ? (deltaCourse !== 0 ? "diagonal" : "waleSpacing") :
          (deltaCourse !== 0 ? "courseSpacing" : "sameLoop");
        counts[group]++;
        const forceTotal = pairForce(gradient), forceContact = pairForce(contact.gradient);
        const forceBarrier = pairForce(protection.gradient);
        if (protection.energy > 0) barrier.activePairs++;
        barrier.energyNmm += protection.energy;
        barrier.pairForceSumN += forceBarrier;
        barrier.pairForceMaxN = Math.max(barrier.pairForceMaxN, forceBarrier);
        barrier.contactPairForceSumN += forceContact;
        barrier.totalPairForceSumN += forceTotal;
        pairs.push({ indices, s: closest.s, t: closest.t, r: closest.distance,
          // segmentDistance.difference points target -> origin; the task needs the reverse.
          n: closest.difference.map(x => -x / closest.distance), group,
          forces: { total: gradient.map(row => row.map(x => -x)),
            contactOnly: contact.gradient.map(row => row.map(x => -x)) },
          pairForce: { total: forceTotal, contactOnly: forceContact } });
      }
    }
  }
  if (barrier.totalPairForceSumN > 0) {
    barrier.pairForceFractionOfTotal = barrier.pairForceSumN / barrier.totalPairForceSumN;
  }
  let maxAbsoluteDifference = 0, maxAbsoluteKernelGradient = 0;
  accumulated.forEach((value, index) => {
    maxAbsoluteDifference = Math.max(maxAbsoluteDifference, Math.abs(value - evaluated.gradient[index]));
    maxAbsoluteKernelGradient = Math.max(maxAbsoluteKernelGradient, Math.abs(evaluated.gradient[index]));
  });
  const maxRelativeDifference = maxAbsoluteKernelGradient > 0 ? maxAbsoluteDifference / maxAbsoluteKernelGradient :
    (maxAbsoluteDifference === 0 ? 0 : Infinity);
  const checks = {
    quadratureOrder: QUADRATURE_ORDER,
    activePairs: { enumerated: pairs.length, evaluated: evaluated.activePairs, pass: pairs.length === evaluated.activePairs },
    groups: Object.fromEntries(GROUPS.map(group => [group, { enumerated: counts[group],
      diagnosed: diagnosed.groups[group].activePairs, pass: counts[group] === diagnosed.groups[group].activePairs }])),
    gradient: { maxAbsoluteDifference, maxAbsoluteKernelGradient, maxRelativeDifference,
      tolerance: GRADIENT_TOLERANCE, pass: Number.isFinite(maxRelativeDifference) && maxRelativeDifference <= GRADIENT_TOLERANCE },
    barrier, imageBounds: evaluated.imageBounds,
  };
  checks.pass = evaluated.feasible && diagnosed.feasible && checks.activePairs.pass && checks.gradient.pass &&
    Object.values(checks.groups).every(group => group.pass);
  checks.status = checks.pass ? "PASS" : "FAIL";
  if (!checks.pass) {
    const error = new Error("SA-1 stop condition #2: contact enumeration, groups or position gradient check failed.");
    error.stopCondition = 2;
    error.checks = checks;
    throw error;
  }
  const { frames, frameMinima } = nodeFrames(cell);
  const { loads, loadDecomposition } = projectLoads(pairs, frames);
  return { pairs, frames, loads, checks, frameMinima, loadDecomposition };
}
