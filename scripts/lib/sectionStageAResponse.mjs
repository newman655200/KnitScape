// SA task §3.4 only: prescribed endpoint loads, with no centreline solve.
const PHI_MAX = Math.PI / (2 * Math.sqrt(3));
const BETA_LIMIT = 6;
const TOLERANCE = 1e-9;
const AREA_TOLERANCE = 1e-12;
const ITERATION_LIMIT = 80;

function prepare(params, length, loads) {
  const { d_e, phi0, K, E_f } = params;
  if (![d_e, phi0, K, E_f, length].every(value => Number.isFinite(value) && value > 0)
      || phi0 > PHI_MAX) throw new Error('Invalid SA section parameters');
  const area0 = Math.PI * d_e ** 2 / 4;
  const scale = length * E_f * phi0 * area0;
  const terms = [];
  for (const { w, ct2, cw2 } of loads) {
    if (![w, ct2, cw2].every(value => Number.isFinite(value) && value >= 0)) {
      throw new Error('Invalid SA section load');
    }
    if (w > 0 && ct2 + cw2 > 0) terms.push({ q: w * d_e / (2 * scale), ct2, cw2 });
  }
  return { radius: d_e / 2, uMin: Math.log(phi0 / PHI_MAX),
    areaCoefficient: 2 / Math.PI * K * phi0 ** 2, terms };
}

// Pi/(length * E_f * A_s), with its exact first and second derivatives.
// Each load contributes L=q*exp(u/2)*sqrt(ct2*exp(-beta)+cw2*exp(beta)).
function evaluate(model, u, beta, ks) {
  const expU = Math.exp(u), expMinus2U = Math.exp(-2 * u);
  const C = model.areaCoefficient;
  let value = C * (Math.expm1(-2 * u) / 2 + Math.expm1(u)) + ks * beta ** 2 / 2;
  let gu = C * (expU - expMinus2U), gb = ks * beta;
  let huu = C * (expU + 2 * expMinus2U), hub = 0, hbb = ks;
  const expBeta = Math.exp(beta), expMinusBeta = Math.exp(-beta);
  for (const { q, ct2, cw2 } of model.terms) {
    const thickness = ct2 * expMinusBeta, width = cw2 * expBeta;
    const sum = thickness + width, direction = (width - thickness) / sum;
    const L = q * Math.exp(u / 2) * Math.sqrt(sum);
    value += L;
    gu += L / 2;
    gb += L * direction / 2;
    huu += L / 4;
    hub += L * direction / 4;
    hbb += L * (1 / 2 - direction ** 2 / 4);
  }
  return { value, gu, gb, huu, hub, hbb };
}

// For any fixed beta the area derivative is strictly increasing. Positive
// loads imply u <= 0, so [uMin, 0] brackets its root or constrained minimum.
function minimizeArea(model, beta, ks) {
  let lower = model.uMin, upper = 0;
  let evaluation = evaluate(model, lower, beta, ks);
  if (evaluation.gu >= 0 || lower === 0) return { u: lower, evaluation, iterations: 0 };
  let u = 0;
  for (let iterations = 0; iterations < ITERATION_LIMIT; iterations++) {
    evaluation = evaluate(model, u, beta, ks);
    if (Math.abs(evaluation.gu) <= AREA_TOLERANCE) return { u, evaluation, iterations };
    if (evaluation.gu > 0) upper = u;
    else lower = u;
    const candidate = u - evaluation.gu / evaluation.huu;
    u = candidate > lower && candidate < upper ? candidate : (lower + upper) / 2;
  }
  return { u, evaluation: evaluate(model, u, beta, ks), iterations: ITERATION_LIMIT };
}

function residual(model, u, beta, evaluation, fixedBeta) {
  const touchU = u === model.uMin, touchBeta = !fixedBeta && Math.abs(beta) === BETA_LIMIT;
  const uKkt = touchU ? Math.max(0, -evaluation.gu) : Math.abs(evaluation.gu);
  const betaKkt = fixedBeta ? 0 : beta === -BETA_LIMIT ? Math.max(0, -evaluation.gb)
    : beta === BETA_LIMIT ? Math.max(0, evaluation.gb) : Math.abs(evaluation.gb);
  return { touchU, touchBeta, maxKktRelative: Math.max(uKkt, betaKkt),
    freeGradientRelative: Math.max(touchU ? 0 : Math.abs(evaluation.gu),
      fixedBeta || touchBeta ? 0 : Math.abs(evaluation.gb)) };
}

/**
 * Minimize task §3.4 with loads {w,ct2,cw2}; ct2/cw2 are squared direction
 * cosines along the node's thickness/width axes. ks=Infinity fixes beta=0.
 * Residuals are divided by length*E_f*A_s. Boundary reactions are checked by
 * KKT signs; iterations counts scalar Newton updates, including area updates.
 * A false converged result must trigger task stop condition #3 at the caller.
 */
export function solveSectionNode(params, length, loads, ks) {
  if (ks !== Infinity && (!Number.isFinite(ks) || ks < 0)) throw new Error('Invalid SA shape stiffness');
  const model = prepare(params, length, loads), fixedBeta = ks === Infinity;
  const shapeStiffness = fixedBeta ? 0 : ks;
  let beta = 0, u = 0, iterations = 0;
  let evaluation = evaluate(model, u, beta, shapeStiffness);
  if (model.terms.length > 0) {
    let lower = -BETA_LIMIT, upper = BETA_LIMIT;
    for (let outer = 0; outer < ITERATION_LIMIT; outer++) {
      const area = minimizeArea(model, beta, shapeStiffness);
      u = area.u;
      evaluation = area.evaluation;
      iterations += area.iterations;
      if (residual(model, u, beta, evaluation, fixedBeta).maxKktRelative <= TOLERANCE || fixedBeta) break;
      if (evaluation.gb > 0) upper = beta;
      else lower = beta;
      // The envelope Hessian is the Schur complement while u is free. At an
      // active area bound, u is fixed and its derivative contributes nothing.
      const curvature = u === model.uMin ? evaluation.hbb
        : evaluation.hbb - evaluation.hub ** 2 / evaluation.huu;
      const candidate = Math.max(-BETA_LIMIT, Math.min(BETA_LIMIT, beta - evaluation.gb / curvature));
      const next = candidate >= lower && candidate <= upper && candidate !== beta
        ? candidate : (lower + upper) / 2;
      if (outer === ITERATION_LIMIT - 1) break;
      beta = next;
      iterations++;
    }
  }
  const checks = residual(model, u, beta, evaluation, fixedBeta);
  return { u, beta, a: model.radius * Math.exp((u - beta) / 2),
    b: model.radius * Math.exp((u + beta) / 2),
    converged: Number.isFinite(checks.maxKktRelative) && checks.maxKktRelative <= TOLERANCE,
    iterations, ...checks };
}

/** Support in the supplied direction. Do not normalize its cross-section
 * projection: contact-distance normals may also have a tangent component. */
export function sectionSupport(section, frame, n) {
  const ct = n[0] * frame.et[0] + n[1] * frame.et[1] + n[2] * frame.et[2];
  const cw = n[0] * frame.ew[0] + n[1] * frame.ew[1] + n[2] * frame.ew[2];
  return Math.hypot(section.a * ct, section.b * cw);
}

/** Lightweight numerical checks for the study, not a new validate target. */
export function selfCheckSectionResponse() {
  const params = { d_e: 0.2, phi0: 0.5, K: 0.01, E_f: 3000 };
  const length = 0.025, ks = 0.001, checks = [];
  const check = (name, condition) => {
    if (!condition) throw new Error(`SA section self-check failed: ${name}`);
    checks.push(name);
  };
  const close = (actual, expected, tolerance = 1e-7) => Math.abs(actual - expected) <= tolerance;
  const unloaded = solveSectionNode(params, length, [], ks);
  check('unloaded reference', unloaded.u === 0 && unloaded.beta === 0 && unloaded.converged);
  const model = prepare(params, length, [{ w: 0.003, ct2: 0.2, cw2: 0.8 },
    { w: 0.001, ct2: 0.7, cw2: 0.3 }]);
  const u = -0.12, beta = 0.7, step = 1e-5;
  const analytic = evaluate(model, u, beta, ks);
  const up = evaluate(model, u + step, beta, ks), um = evaluate(model, u - step, beta, ks);
  const bp = evaluate(model, u, beta + step, ks), bm = evaluate(model, u, beta - step, ks);
  const derivatives = [[analytic.gu, (up.value - um.value) / (2 * step)],
    [analytic.gb, (bp.value - bm.value) / (2 * step)],
    [analytic.huu, (up.gu - um.gu) / (2 * step)],
    [analytic.hub, (bp.gu - bm.gu) / (2 * step)],
    [analytic.hub, (up.gb - um.gb) / (2 * step)],
    [analytic.hbb, (bp.gb - bm.gb) / (2 * step)]];
  const maxDerivativeRelativeError = Math.max(...derivatives.map(([a, b]) => Math.abs(a - b) / Math.max(1e-8, Math.abs(a))));
  check('finite-difference gradient and Hessian', maxDerivativeRelativeError < 1e-7);
  // An axis load admits an exact stationary point: gu=0 and ks*beta+L/2=0.
  const targetU = -0.03;
  const targetBeta = -model.areaCoefficient * (Math.exp(-2 * targetU) - Math.exp(targetU)) / ks;
  const scale = length * params.E_f * params.phi0 * Math.PI * params.d_e ** 2 / 4;
  const w = -2 * ks * targetBeta * scale / (params.d_e / 2 * Math.exp((targetU + targetBeta) / 2));
  const axis = solveSectionNode(params, length, [{ w, ct2: 0, cw2: 1 }], ks);
  check('analytic width-axis response', axis.converged && close(axis.u, targetU) && close(axis.beta, targetBeta, 1e-6));
  const opposite = solveSectionNode(params, length, [{ w, ct2: 1, cw2: 0 }], ks);
  check('axis exchange symmetry', opposite.converged && close(axis.u, opposite.u, 1e-12)
    && close(axis.beta, -opposite.beta, 1e-12) && close(axis.a, opposite.b, 1e-12));
  const symmetric = solveSectionNode(params, length, [{ w, ct2: 0, cw2: 1 }, { w, ct2: 1, cw2: 0 }], ks);
  const fixed = solveSectionNode(params, length, [{ w: 2 * w, ct2: 0, cw2: 1 }], Infinity);
  check('symmetric loads and S1 limit', symmetric.converged && fixed.converged
    && symmetric.beta === 0 && fixed.beta === 0 && close(symmetric.u, fixed.u, 1e-12));
  const boundary = solveSectionNode(params, length, [{ w: 100, ct2: 0, cw2: 1 }], 1e-6);
  const upperBoundary = solveSectionNode(params, length, [{ w: 100, ct2: 1, cw2: 0 }], 1e-6);
  check('area and both shape bounds satisfy KKT', boundary.converged && boundary.touchU && boundary.touchBeta
    && boundary.beta === -BETA_LIMIT && upperBoundary.converged && upperBoundary.beta === BETA_LIMIT
    && upperBoundary.touchU && upperBoundary.touchBeta);
  const frame = { et: [0, 0, 1], ew: [0, 1, 0] }, section = { a: 2, b: 3 };
  check('support preserves tangent projection', sectionSupport(section, frame, [1, 0, 0]) === 0
    && sectionSupport(section, frame, [Math.sqrt(3) / 2, 0, 0.5]) === 1
    && sectionSupport(section, frame, [0, 1, 0]) === 3);
  return { passed: checks.length, checks, maxDerivativeRelativeError,
    analyticResidual: axis.maxKktRelative, boundaryResidual: boundary.maxKktRelative };
}
