import { buildStructureGeometry, prepareStructureInput } from './index.js';
import { yarnLengthReport } from './geometryChecks.js';

// 暂定，依据 FT-3-1d 原型。仅适用于几何定尺寸，均为无量纲算法参数，未经实物标定。
export const BASE_ALLOWANCE = 1.1;
export const LENGTH_TOLERANCE = 0.01;
export const MAX_RUNS = 4;
export const FIRST_STEP_EXPONENT = 0.57;
export const ALLOWANCE_RANGE = Object.freeze([0.88, 1.32]);
// 暂定，依据 FT-3-1d 实机。按触发时的尺度向两个方向各微调一次。
export const NUDGE_STEP = 0.003;
export const MAX_NUDGES = 2;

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

function nextAllowances(groups, main) {
  const byFeed = new Map(main.map(yarn => [yarn.feed, yarn]));
  const next = {};
  for (const group of groups) {
    const first = byFeed.get(group[0].feed);
    const geometric = mean(group, ({ feed }) => byFeed.get(feed).geometricMmPerNeedle);
    const allowance = first.allowance * first.processMmPerNeedle / geometric;
    for (const { yarns } of group) for (const { id } of yarns) next[id] = allowance;
  }
  const normalization = BASE_ALLOWANCE / mean(main, yarn => next[yarn.id]);
  for (const id of Object.keys(next)) next[id] *= normalization;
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

/** Fit cell scale to mean main-yarn length, then distribute the correction across symmetric feeds. */
export function buildLengthSizedGeometry({ project, ratio, yarnParameters, options, build = buildStructureGeometry, onRun, tolerance = LENGTH_TOLERANCE }) {
  const input = prepareStructureInput({ project, yarnParameters, size: scaledSize(ratio, 1) });
  const groups = symmetryClasses(input);
  const runs = [];
  let baseScale = 1, nudge = 0, trigger;
  let allowances = Object.fromEntries(input.feeds.flatMap(({ yarns }) => yarns.map(({ id }) => [id, BASE_ALLOWANCE])));

  for (let index = 1; index <= MAX_RUNS + MAX_NUDGES; index++) {
    const scale = nudge ? baseScale * (1 + nudge) : baseScale;
    const size = scaledSize(ratio, scale);
    onRun?.({ index, max: MAX_RUNS + MAX_NUDGES });
    const result = build({ project, size, yarnParameters, options: { ...options, yarnLengthAllowance: allowances } });
    const { report } = result;
    const stopCondition = report.stopCondition ?? null;
    const { rhoSeg = null, rhoOwn = null } = report.segmentContacts?.relaxed ?? {};
    const maxSegmentStrain = report.final?.maxSegmentStrain ?? null;
    const wpc = size.wpc.value, cpc = size.cpc.value;
    const record = { index, scale, wpc, cpc, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain,
      mainMeanMmPerNeedle: null, residualMin: null, residualMax: null,
      allowanceMin: Math.min(...Object.values(allowances)), allowanceMax: Math.max(...Object.values(allowances)) };
    if (nudge) record.nudge = nudge;
    runs.push(record);
    function fail(code, details) {
      throw Object.assign(new Error(`${code} at geometry run ${index}`), { code, details: { run: index, ...details }, runs });
    }
    const geometryFailure = () => fail('GEOMETRY_FAILED', { stopCondition, rhoSeg, S: result.cell.S });
    const templateFailed = stopCondition === 'TEMPLATE_INTENT_FAILED';
    if (templateFailed && !trigger) geometryFailure();

    const yarns = templateFailed ? [] : measuredYarns(result, allowances);
    const main = yarns.filter(yarn => yarn.role === 'main');
    const residuals = main.map(yarn => yarn.residual);
    if (!templateFailed) Object.assign(record, { mainMeanMmPerNeedle: mean(main, yarn => yarn.geometricMmPerNeedle),
      residualMin: Math.min(...residuals), residualMax: Math.max(...residuals) });
    const { residualMin, residualMax } = record;
    const converged = !templateFailed && residualMin >= -tolerance && residualMax <= tolerance;
    const quality = rhoSeg >= 0.90 && rhoOwn >= 0.90 && maxSegmentStrain <= 0.08;
    if (trigger && (stopCondition || !quality || !converged)) {
      trigger.nudges.push({ run: index, factor: 1 + nudge, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain, residualMin, residualMax });
      if (trigger.nudges.length === MAX_NUDGES) fail('GEOMETRY_FAILED', trigger);
      nudge = -nudge;
      continue;
    }
    const target = mean(main, yarn => yarn.processMmPerNeedle);
    const details = { targetMainMeanMmPerNeedle: target, wpc, cpc, rhoSeg, rhoOwn, maxSegmentStrain, residualMin, residualMax };
    const next = nextScale(runs, target);
    if (!quality && next < scale) fail('YARN_LENGTH_TOO_SHORT', details);
    if (converged) {
      if (stopCondition === 'UNEXPLAINED_CROSSING_EVENT' && quality) {
        trigger = { run: index, stopCondition, rhoSeg, S: result.cell.S, nudges: [] };
        nudge = mean(main, yarn => yarn.residual) > 0 ? -NUDGE_STEP : NUDGE_STEP;
        continue;
      }
      if (stopCondition) geometryFailure();
      if (!quality) fail('YARN_LENGTH_TOO_SHORT', details);
      const sizing = {
        mode: 'yarnLength', ratio: { wpc: ratio.wpc, cpc: ratio.cpc, source: ratio.source },
        derived: { wpc, cpc, scale }, target: { mainMeanMmPerNeedle: target },
        tolerance, maxRuns: MAX_RUNS, nudgeStep: NUDGE_STEP, maxNudges: MAX_NUDGES, firstStepExponent: FIRST_STEP_EXPONENT,
        baseAllowance: BASE_ALLOWANCE, runs, yarns,
        excludes: 'Spandex retraction after knitting is not modelled; derived densities may be looser than finished fabric.',
      };
      return { ...result, metadata: { ...result.metadata, sizing,
        lengthUsage: "Main-yarn process lengths are imposed: cell scale fitted to the mean and per-yarn rest-length allowances fitted per feed (FT-3-1d); plating yarns follow their feed's main yarn.",
      } };
    }
    if (index === MAX_RUNS) {
      if (!quality) fail('YARN_LENGTH_TOO_SHORT', details);
      fail('YARN_LENGTH_NOT_CONVERGED', { ...details, reason: 'maxRuns' });
    }
    baseScale = next;
    allowances = nextAllowances(groups, main);
    if (Object.values(allowances).some(a => a < ALLOWANCE_RANGE[0] || a > ALLOWANCE_RANGE[1])) {
      fail('YARN_LENGTH_NOT_CONVERGED', { ...details, reason: 'allowanceOutOfRange' });
    }
  }
}
