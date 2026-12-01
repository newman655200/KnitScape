import { intersectXYSegments } from "./crossingTracking.js";

const FIT_WEIGHT = 1e-3;
const GAP_FACTOR = 1.05;

function endpoint(yarn, index, W) {
  return index < yarn.points.length ? yarn.points[index]
    : [yarn.points[0][0] + W, yarn.points[0][1], yarn.points[0][2]];
}

/** The resampled segment inherits the anchor segment at its starting point. */
function segmentClasses(yarn) {
  const actions = new Map(yarn.actions.map(action => [action.itemId, action]));
  return yarn.pointLabels.map(label => {
    const action = actions.get(label.itemId);
    const localAnchor = label.anchorSegment - action.anchorStart;
    const category = action.operation === "T" ? "tuck" : action.operation === "M" ? "float"
      : localAnchor === 0 || localAnchor === 6 ? "sinker"
        : localAnchor === 1 || localAnchor === 5 ? "leg" : "head";
    const hierarchy = category === "leg" ? 0 : category === "head" || category === "sinker" ? 1
      : category === "tuck" ? 2 + action.tuckOrder : 50;
    return { itemId: action.itemId, category, hierarchy };
  });
}

function unresolved(crossing, classA, classB) {
  throw Object.assign(new Error("UNRESOLVED_CROSSING: the graph and segment hierarchy do not specify an over/under order."),
    { code: "UNRESOLVED_CROSSING", crossing, classA, classB });
}

function crossingOrder(crossing, classA, classB, loops) {
  const { p, q } = crossing;
  if (loops.get(classA.itemId)?.passesThrough.some(reference =>
    reference.itemId === classB.itemId && reference.p === p && reference.q === q)) {
    if (classA.category === "head") unresolved(crossing, classA, classB);
    return { sigma: classA.category === "leg" ? 1 : -1, kind: "interlock" };
  }
  if (loops.get(classB.itemId)?.passesThrough.some(reference =>
    reference.itemId === classA.itemId && reference.p === -p && reference.q === -q)) {
    if (classB.category === "head") unresolved(crossing, classA, classB);
    return { sigma: classB.category === "leg" ? -1 : 1, kind: "interlock" };
  }
  if (classA.hierarchy === classB.hierarchy) unresolved(crossing, classA, classB);
  return { sigma: classA.hierarchy < classB.hierarchy ? 1 : -1, kind: "hierarchy" };
}

/** Canonical representatives of (A,B,p,q) and (B,A,-p,-q). */
function templateCrossings(geometry, mains) {
  const { W, H } = geometry.cell;
  const classes = mains.map(segmentClasses);
  const loops = new Map(geometry.graph.loops.map(loop => [loop.id, loop]));
  const crossings = [];
  for (let a = 0; a < mains.length; a++) for (let b = a; b < mains.length; b++) {
    const yarnA = mains[a], yarnB = mains[b];
    for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
      if (a === b && q <= 0) continue;
      for (let j = 0; j < yarnB.points.length; j++) {
        const b0 = endpoint(yarnB, j, W), b1 = endpoint(yarnB, j + 1, W);
        const c = [b0[0] + p * W, b0[1] + q * H, b0[2]];
        const d = [b1[0] + p * W, b1[1] + q * H, b1[2]];
        for (let i = 0; i < yarnA.points.length; i++) {
          const hit = intersectXYSegments(yarnA.points[i], endpoint(yarnA, i + 1, W), c, d);
          if (!hit) continue;
          const crossing = { yarnA: a, yarnB: b, segmentA: i, segmentB: j, p, q, u: hit.u, v: hit.v };
          crossings.push({ ...crossing, ...crossingOrder(crossing, classes[a][i], classes[b][j], loops) });
        }
      }
    }
  }
  return crossings;
}

function cholesky(matrix) {
  const n = matrix.length, factor = matrix.map(row => new Float64Array(row));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let value = matrix[i][j];
      for (let k = 0; k < j; k++) value -= factor[i][k] * factor[j][k];
      if (i === j) {
        if (!(value > 0)) throw new Error("CROSSING_QP_FACTORIZATION_FAILED");
        factor[i][j] = Math.sqrt(value);
      } else factor[i][j] = value / factor[j][j];
    }
  }
  return factor;
}

function solveFactor(factor, rhs) {
  const result = new Float64Array(rhs), n = result.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) result[i] -= factor[i][j] * result[j];
    result[i] /= factor[i][i];
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j < n; j++) result[i] -= factor[j][i] * result[j];
    result[i] /= factor[i][i];
  }
  return result;
}

function objectiveBlock(yarn, W) {
  const n = yarn.points.length;
  const matrix = Array.from({ length: n }, () => new Float64Array(n));
  const lengths = yarn.points.map((point, j) => {
    const next = endpoint(yarn, j + 1, W);
    return Math.hypot(...point.map((value, axis) => next[axis] - value));
  });
  for (let j = 0; j < n; j++) {
    // FT-1b ruling: both incident edges weight the second difference at j.
    // This point-centered weight preserves reflection as well as translation.
    const h = (lengths[(j + n - 1) % n] + lengths[j]) / 2;
    const indices = [(j + n - 1) % n, j, (j + 1) % n], weights = [1, -2, 1];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      matrix[indices[a]][indices[b]] += weights[a] * weights[b] / (h * h);
    }
    matrix[j][j] += FIT_WEIGHT;
  }
  const factor = cholesky(matrix);
  return { matrix, factor, baseline: solveFactor(factor, yarn.templateZ0.map(z => FIT_WEIGHT * z)) };
}

const sparseDot = (terms, vectors) => terms.reduce((sum, term) =>
  sum + term.coefficient * vectors[term.yarn][term.point], 0);

/** Nonnegative dual active set: solve S lambda - b >= 0 with complementarity. */
function solveDual(S, b) {
  const n = b.length, lambda = new Float64Array(n), active = new Set();
  let iterations = 0;
  while (iterations++ < 10000) {
    let entering = -1, violation = 2e-12;
    for (let i = 0; i < n; i++) {
      if (active.has(i)) continue;
      let value = b[i];
      for (let j = 0; j < n; j++) value -= S[i][j] * lambda[j];
      if (value > violation) { violation = value; entering = i; }
    }
    if (entering === -1) return { lambda, iterations };
    active.add(entering);
    while (true) {
      const indices = [...active].sort((a, b) => a - b);
      const submatrix = indices.map(i => Float64Array.from(indices, j => S[i][j]));
      const solution = solveFactor(cholesky(submatrix), indices.map(i => b[i]));
      let alpha = 1, leaving = -1;
      indices.forEach((index, j) => {
        if (solution[j] <= 0) {
          const step = lambda[index] === 0 ? 0 : lambda[index] / (lambda[index] - solution[j]);
          if (step < alpha || leaving === -1) { alpha = step; leaving = index; }
        }
      });
      if (leaving === -1) {
        indices.forEach((index, j) => { lambda[index] = solution[j]; });
        break;
      }
      indices.forEach((index, j) => { lambda[index] += alpha * (solution[j] - lambda[index]); });
      lambda[leaving] = 0;
      active.delete(leaving);
    }
  }
  throw new Error("CROSSING_QP_DUAL_DID_NOT_CONVERGE");
}

/** FT-1b §2: the FT-1 XY and resampling are fixed; solve only main-yarn z. */
export function applyCrossingOrderTemplate(geometry) {
  for (const yarn of geometry.yarns) yarn.templateZ0 = yarn.points.map(point => point[2]);
  const mains = geometry.yarns.filter(yarn => yarn.role === "main");
  const platingDiameters = mains.map(main => geometry.yarns.find(yarn =>
    yarn.feed === main.feed && yarn.role === "plating")?.diameterMm ?? 0);
  const crossings = templateCrossings(geometry, mains);
  const constraints = crossings.map(crossing => {
    const { yarnA: a, yarnB: b, segmentA: i, segmentB: j, u, v, sigma } = crossing;
    return {
      terms: [
        { yarn: a, point: i, coefficient: sigma * (1 - u) },
        { yarn: a, point: (i + 1) % mains[a].points.length, coefficient: sigma * u },
        { yarn: b, point: j, coefficient: -sigma * (1 - v) },
        { yarn: b, point: (j + 1) % mains[b].points.length, coefficient: -sigma * v },
      ],
      gap: GAP_FACTOR * ((mains[a].diameterMm + mains[b].diameterMm) / 2 + platingDiameters[sigma > 0 ? a : b]),
    };
  });
  const blocks = mains.map(yarn => objectiveBlock(yarn, geometry.cell.W));
  const baseline = blocks.map(block => block.baseline);
  const responses = constraints.map(constraint => {
    const rhs = mains.map(yarn => new Float64Array(yarn.points.length));
    for (const term of constraint.terms) rhs[term.yarn][term.point] += term.coefficient;
    return blocks.map((block, index) => solveFactor(block.factor, rhs[index]));
  });
  const S = constraints.map(constraint => Float64Array.from(responses, response => sparseDot(constraint.terms, response)));
  // Roundoff in the independent block solves must not make the dual asymmetric.
  for (let i = 0; i < S.length; i++) for (let j = 0; j < i; j++) S[i][j] = S[j][i] = (S[i][j] + S[j][i]) / 2;
  const b = constraints.map(constraint => constraint.gap - sparseDot(constraint.terms, baseline));
  const { lambda, iterations } = solveDual(S, b);
  const dualForce = mains.map(yarn => new Float64Array(yarn.points.length));
  constraints.forEach((constraint, index) => {
    for (const term of constraint.terms) dualForce[term.yarn][term.point] += term.coefficient * lambda[index];
  });
  // Reconstruct with one block solve rather than summing large, cancelling
  // inverse columns; the latter loses absolute stationarity precision.
  const z = blocks.map((block, a) => solveFactor(block.factor,
    mains[a].templateZ0.map((value, j) => FIT_WEIGHT * value + dualForce[a][j])));
  let minimumSlackMm = Infinity, dualKktResidual = 0;
  constraints.forEach((constraint, index) => {
    const slack = sparseDot(constraint.terms, z) - constraint.gap;
    minimumSlackMm = Math.min(minimumSlackMm, slack);
    dualKktResidual = Math.max(dualKktResidual, lambda[index] > 0 ? Math.abs(slack) : Math.max(0, -slack));
  });
  let stationarityResidual = 0;
  blocks.forEach((block, a) => {
    for (let i = 0; i < z[a].length; i++) {
      let residual = -FIT_WEIGHT * mains[a].templateZ0[i] - dualForce[a][i];
      for (let j = 0; j < z[a].length; j++) residual += block.matrix[i][j] * z[a][j];
      stationarityResidual = Math.max(stationarityResidual, Math.abs(residual));
    }
  });
  const kktResidual = Math.max(dualKktResidual, stationarityResidual);
  if (minimumSlackMm < -1e-9 || kktResidual > 1e-10) {
    throw Object.assign(new Error("CROSSING_QP_TOLERANCE_FAILED"), { minimumSlackMm, kktResidual });
  }
  mains.forEach((main, a) => {
    const sameFeed = geometry.yarns.filter(yarn => yarn.feed === main.feed);
    for (const yarn of sameFeed) {
      const offset = yarn.role === "plating" ? -(main.diameterMm + yarn.diameterMm) / 2 : 0;
      yarn.points.forEach((point, j) => { point[2] = z[a][j] + offset; });
      yarn.periodicEndpoint[2] = yarn.points[0][2];
    }
  });
  const allZ = z.flatMap(vector => Array.from(vector));
  const interlock = crossings.filter(crossing => crossing.kind === "interlock").length;
  geometry.metadata.template.crossingOrder = {
    counts: { interlock, hierarchy: crossings.length - interlock, total: crossings.length },
    qp: { minimumSlackMm: constraints.length ? minimumSlackMm : null, kktResidual, dualKktResidual, stationarityResidual,
      zRangeMm: [Math.min(...allZ), Math.max(...allZ)], activeConstraints: lambda.filter(value => value > 0).length, iterations },
    fitWeight: FIT_WEIGHT, gapFactor: GAP_FACTOR,
    secondDifferenceLength: "h_j = (L0_(j-1) + L0_j) / 2; periodic FT-1 three-dimensional segment lengths",
    method: "strictly convex cyclic second-difference objective; block Cholesky and nonnegative dual active set",
    baseline: "templateZ0 stores the unchanged FT-1 z values; old anchors and all XY samples are unchanged",
  };
  geometry.metadata.model = "crossing-order template plus crossing-tracked geometric relaxation; not mechanical equilibrium or physical prediction";
  return geometry;
}
