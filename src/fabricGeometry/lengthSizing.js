import { buildStructureGeometry, prepareStructureInput } from './index.js';
import { yarnLengthReport } from './geometryChecks.js';

// 暂定，依据 FT-3-1d 原型。仅适用于几何定尺寸，均为无量纲算法参数，未经实物标定。
export const BASE_ALLOWANCE = 1.1;
export const LENGTH_TOLERANCE = 0.01;
export const MAX_RUNS = 4;
export const FIRST_STEP_EXPONENT = 0.57;
export const ALLOWANCE_RANGE = Object.freeze([0.88, 1.32]);
// 暂定，依据 FT-3-1d / 1e 实机。
export const MAX_CROSSING_RETRIES = 2;

function scaledSize(ratio, scale) {
  const description = `Derived from process yarn length: ${ratio.source} density ratio scaled so assigned main yarn geometric length matches the process target`;
  const density = value => ({ value: value / scale, source: 'yarnLengthDerived', description });
  return { wpc: density(ratio.wpc), cpc: density(ratio.cpc) };
}

function mean(items, value) {
  return items.reduce((sum, item) => sum + value(item), 0) / items.length;
}

// Feed translations act modulo n. Their transitive closure groups feeds by
// the remainder modulo gcd(n, deltaFeed_1, ..., deltaFeed_k).
function symmetryClasses({ feeds, symmetryGroup }) {
  let period = feeds.length;
  for (const { deltaFeed } of symmetryGroup) {
    let step = deltaFeed;
    while (step) [period, step] = [step, period % step];
  }
  const groups = Array.from({ length: period }, () => []);
  for (const feed of feeds) groups[feed.feed % period].push(feed);
  return groups;
}

function nextAllowances(groups, main, normalize) {
  const byFeed = new Map(main.map(yarn => [yarn.feed, yarn]));
  const next = {};
  for (const group of groups) {
    const first = byFeed.get(group[0].feed);
    const geometric = mean(group, ({ feed }) => byFeed.get(feed).geometricMmPerNeedle);
    const allowance = first.allowance * first.processMmPerNeedle / geometric;
    for (const { yarns } of group) for (const { id } of yarns) next[id] = allowance;
  }
  if (normalize) {
    const normalization = BASE_ALLOWANCE / mean(main, yarn => next[yarn.id]);
    for (const id of Object.keys(next)) next[id] *= normalization;
  }
  return next;
}

function nextScale(runs, target) {
  const current = runs.at(-1), previous = runs.at(-2);
  let exponent = FIRST_STEP_EXPONENT;
  if (previous && previous.scale !== current.scale) {
    const slope = (Math.log(current.mainMeanMmPerNeedle) - Math.log(previous.mainMeanMmPerNeedle)) /
      (Math.log(current.scale) - Math.log(previous.scale));
    if (slope >= 0.2 && slope <= 1.5) exponent = slope;
  }
  return current.scale * (target / current.mainMeanMmPerNeedle) ** (1 / exponent);
}

function measuredYarns(result, allowances) {
  return yarnLengthReport(result).map(({ id, yarnId, feed, role, processMmPerNeedle, geometricMmPerNeedle }) => ({
    id, yarnId, feed, role, processMmPerNeedle, geometricMmPerNeedle,
    residual: role === 'main' ? geometricMmPerNeedle / processMmPerNeedle - 1 : null,
    allowance: allowances[id],
  }));
}

/** Fit main-yarn lengths across symmetric feeds. A fixed greige cell leaves the full correction to allowances. */
export function buildLengthSizedGeometry({ project, ratio, fixedSize, yarnParameters, options,
  build = buildStructureGeometry, onRun, tolerance = LENGTH_TOLERANCE }) {
  const input = prepareStructureInput({ project, yarnParameters, size: fixedSize ?? scaledSize(ratio, 1) });
  const groups = symmetryClasses(input);
  const runs = [];
  let scale = 1, crossingRetries = 0;
  let allowances = Object.fromEntries(input.feeds.flatMap(({ yarns }) => yarns.map(({ id }) => [id, BASE_ALLOWANCE])));

  for (let index = 1; index <= MAX_RUNS + MAX_CROSSING_RETRIES; index++) {
    const size = fixedSize ?? scaledSize(ratio, scale);
    onRun?.({ index, max: MAX_RUNS + MAX_CROSSING_RETRIES });
    const result = build({ project, size, yarnParameters, options: { ...options, yarnLengthAllowance: allowances } });
    const { report } = result;
    const stopCondition = report.stopCondition ?? null;
    const { rhoSeg = null, rhoOwn = null } = report.segmentContacts?.relaxed ?? {};
    const maxSegmentStrain = report.final?.maxSegmentStrain ?? null;
    const wpc = size.wpc.value, cpc = size.cpc.value;
    const record = { index, scale, wpc, cpc, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain,
      mainMeanMmPerNeedle: null, residualMin: null, residualMax: null,
      allowanceMin: Math.min(...Object.values(allowances)), allowanceMax: Math.max(...Object.values(allowances)) };
    runs.push(record);
    function fail(code, details) {
      throw Object.assign(new Error(`${code} at geometry run ${index}`), { code, details: { run: index, ...details }, runs });
    }
    const geometryFailure = () => fail('GEOMETRY_FAILED', { stopCondition, rhoSeg, S: result.cell.S });
    if (stopCondition === 'TEMPLATE_INTENT_FAILED') geometryFailure();

    const yarns = measuredYarns(result, allowances);
    const main = yarns.filter(yarn => yarn.role === 'main');
    const target = mean(main, yarn => yarn.processMmPerNeedle);
    const residuals = main.map(yarn => yarn.residual);
    const residualMin = Math.min(...residuals), residualMax = Math.max(...residuals);
    Object.assign(record, { mainMeanMmPerNeedle: mean(main, yarn => yarn.geometricMmPerNeedle), residualMin, residualMax });
    const details = { targetMainMeanMmPerNeedle: target, wpc, cpc, rhoSeg, rhoOwn, maxSegmentStrain, residualMin, residualMax };
    const quality = rhoSeg >= 0.90 && rhoOwn >= 0.90 && maxSegmentStrain <= 0.08;
    function sizingFailure(reason) {
      if (fixedSize) fail('YARN_LENGTH_DENSITY_MISMATCH', { ...details, reason });
      if (reason === 'quality') fail('YARN_LENGTH_TOO_SHORT', details);
      fail('YARN_LENGTH_NOT_CONVERGED', { ...details, reason });
    }
    const next = fixedSize ? 1 : nextScale(runs, target);
    if (!quality && next < scale) sizingFailure('quality');
    const converged = residualMin >= -tolerance && residualMax <= tolerance;
    if (converged && quality && stopCondition === 'UNEXPLAINED_CROSSING_EVENT' && crossingRetries < MAX_CROSSING_RETRIES) {
      crossingRetries++;
    } else if (converged) {
      if (stopCondition) geometryFailure();
      if (!quality) sizingFailure('quality');
      const sizing = fixedSize ? {
        mode: 'greige', target: { mainMeanMmPerNeedle: target }, tolerance,
        maxRuns: MAX_RUNS, maxCrossingRetries: MAX_CROSSING_RETRIES, baseAllowance: BASE_ALLOWANCE, runs, yarns,
      } : {
        mode: 'yarnLength', ratio: { wpc: ratio.wpc, cpc: ratio.cpc, source: ratio.source },
        derived: { wpc, cpc, scale }, target: { mainMeanMmPerNeedle: target },
        tolerance, maxRuns: MAX_RUNS, maxCrossingRetries: MAX_CROSSING_RETRIES, firstStepExponent: FIRST_STEP_EXPONENT,
        baseAllowance: BASE_ALLOWANCE, runs, yarns,
        excludes: 'Spandex retraction after knitting is not modelled; derived densities may be looser than finished fabric.',
      };
      return { ...result, metadata: { ...result.metadata, sizing,
        lengthUsage: fixedSize ? '单元固定为坯布密度，各路主纱余量拟合工艺纱长；添纱沿主纱'
          : "Main-yarn process lengths are imposed: cell scale fitted to the mean and per-yarn rest-length allowances fitted per feed (FT-3-1d); plating yarns follow their feed's main yarn.",
      } };
    }
    if (index === MAX_RUNS + crossingRetries) {
      sizingFailure(quality ? 'maxRuns' : 'quality');
    }
    scale = next;
    allowances = nextAllowances(groups, main, !fixedSize);
    if (Object.values(allowances).some(a => a < ALLOWANCE_RANGE[0] || a > ALLOWANCE_RANGE[1])) {
      sizingFailure('allowanceOutOfRange');
    }
  }
}
