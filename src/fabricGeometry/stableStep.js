/** FT-1c: step selection changes the update, never the geometry energy. */
export function pointStepSizes(template, ctx, params, orbits, allKReflection) {
  const stiffness = new Float64Array(ctx.count).fill(params.kx + params.kc);
  for (let a = 0; a < ctx.count; a++) {
    const stretch = 4 * params.ks / (params.lengthAllowance * ctx.rest[a]);
    stiffness[a] += stretch;
    stiffness[ctx.next[a]] += stretch;
    const sc = params.kb / (ctx.rest[a] * ctx.rest[a]);
    stiffness[ctx.previous[a]] += 8 * sc;
    stiffness[a] += 16 * sc;
    stiffness[ctx.next[a]] += 8 * sc;
  }
  for (const orbit of orbits) {
    let maximum = 0;
    for (const [a] of orbit) maximum = Math.max(maximum, stiffness[a]);
    for (const [a] of orbit) stiffness[a] = maximum;
  }
  if (allKReflection) template.yarns.forEach((yarn, yi) => {
    const n = yarn.points.length, start = ctx.starts[yi];
    for (let j = 0; j < n; j++) {
      const a = start + j, b = start + (n - j) % n;
      stiffness[a] = stiffness[b] = Math.max(stiffness[a], stiffness[b]);
    }
  });
  const eta = Float64Array.from(stiffness, value => Math.min(params.eta, 1 / value));
  let reducedPointCount = 0, minEta = Infinity, maxEta = 0;
  for (const value of eta) {
    if (value < params.eta) reducedPointCount++;
    minEta = Math.min(minEta, value);
    maxEta = Math.max(maxEta, value);
  }
  return { eta, stiffness, summary: { pointCount: ctx.count, reducedPointCount, minEta, maxEta,
    orbitRule: "Maximum local stiffness on the existing translation projection orbits; 1x1 all-K also takes the maximum over j and -j.",
    formula: "eta_i = min(eta, 1/G_i); G_i uses QP-template L0, stretch, bending, kx + kc" } };
}

/** Sparse 3x3 edge blocks and cyclic bending stencils at the QP template. */
function yarnHessian(ctx, start, count, params) {
  const edgeBlocks = new Float64Array(count * 9), bending = new Float64Array(count);
  for (let j = 0; j < count; j++) {
    const a = start + j, b = ctx.next[a], length = ctx.rest[a];
    const r = params.lengthAllowance * length, epsilon = (length - r) / r;
    const direction = [
      (ctx.initial[3 * b] + ctx.nextX[a] - ctx.initial[3 * a]) / length,
      (ctx.initial[3 * b + 1] - ctx.initial[3 * a + 1]) / length,
      (ctx.initial[3 * b + 2] - ctx.initial[3 * a + 2]) / length,
    ];
    const transverse = 2 * params.ks * epsilon / length;
    const longitudinal = 2 * params.ks / r;
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
      edgeBlocks[9 * j + 3 * row + col] = (row === col ? transverse : 0) +
        (longitudinal - transverse) * direction[row] * direction[col];
    }
    bending[j] = 2 * params.kb / (length * length);
  }
  return { edgeBlocks, bending, count };
}

function applyScaledHessian(hessian, squareRootEta, vector, output, workspace) {
  const { edgeBlocks, bending, count } = hessian;
  for (let j = 0; j < count; j++) for (let axis = 0; axis < 3; axis++) {
    workspace[3 * j + axis] = squareRootEta[j] * vector[3 * j + axis];
  }
  output.fill(0);
  for (let j = 0; j < count; j++) {
    const next = (j + 1) % count, previous = (j + count - 1) % count;
    for (let row = 0; row < 3; row++) {
      let edge = 0;
      for (let col = 0; col < 3; col++) edge += edgeBlocks[9 * j + 3 * row + col] *
        (workspace[3 * j + col] - workspace[3 * next + col]);
      output[3 * j + row] += edge;
      output[3 * next + row] -= edge;
      const bend = bending[j] * (workspace[3 * previous + row] -
        2 * workspace[3 * j + row] + workspace[3 * next + row]);
      output[3 * previous + row] += bend;
      output[3 * j + row] -= 2 * bend;
      output[3 * next + row] += bend;
    }
  }
  for (let j = 0; j < count; j++) for (let axis = 0; axis < 3; axis++) output[3 * j + axis] *= squareRootEta[j];
}

/** Same deterministic iteration for local eta_i and the uniform-eta control. */
function maximumEigenvalue(hessian, eta) {
  const n = hessian.count * 3, vector = new Float64Array(n), output = new Float64Array(n);
  const workspace = new Float64Array(n), squareRootEta = Float64Array.from(eta, Math.sqrt);
  let seed = 0x46543163, normSquared = 0;
  for (let i = 0; i < n; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    vector[i] = seed / 4294967296 - 0.5;
    normSquared += vector[i] * vector[i];
  }
  const norm = Math.sqrt(normSquared);
  for (let i = 0; i < n; i++) vector[i] /= norm;
  let previousRayleigh = null, lambdaMax = 0, relativeChange = Infinity;
  for (let iteration = 1; iteration <= 2000; iteration++) {
    applyScaledHessian(hessian, squareRootEta, vector, output, workspace);
    lambdaMax = 0; normSquared = 0;
    for (let i = 0; i < n; i++) {
      lambdaMax += vector[i] * output[i];
      normSquared += output[i] * output[i];
    }
    if (normSquared === 0) return { lambdaMax: 0, iterations: iteration, converged: true, relativeChange: 0 };
    if (previousRayleigh !== null) {
      relativeChange = Math.abs(lambdaMax - previousRayleigh) / Math.max(Math.abs(lambdaMax), 1e-30);
      if (relativeChange < 1e-9) return { lambdaMax, iterations: iteration, converged: true, relativeChange };
    }
    const outputNorm = Math.sqrt(normSquared);
    for (let i = 0; i < n; i++) vector[i] = output[i] / outputNorm;
    previousRayleigh = lambdaMax;
  }
  return { lambdaMax, iterations: 2000, converged: false, relativeChange };
}

export function templateStability(template, ctx, params, steps) {
  const yarns = template.yarns.map((yarn, yi) => {
    const count = yarn.points.length, start = ctx.starts[yi];
    const hessian = yarnHessian(ctx, start, count, params);
    return { id: yarn.id,
      scaled: maximumEigenvalue(hessian, steps.eta.subarray(start, start + count)),
      unscaled: maximumEigenvalue(hessian, new Float64Array(count).fill(params.eta)) };
  });
  return { scaledLambdaMax: Math.max(...yarns.map(yarn => yarn.scaled.lambdaMax)),
    unscaledLambdaMax: Math.max(...yarns.map(yarn => yarn.unscaled.lambdaMax)), yarns,
    method: "Per-yarn QP-template stretch+bending Hessian; deterministic power iteration on sqrt(P) H sqrt(P); contact and crossing excluded.",
    relativeRayleighTolerance: 1e-9, maxIterations: 2000 };
}
