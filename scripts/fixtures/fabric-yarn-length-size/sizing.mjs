import assert from 'node:assert/strict';
import { readGeometryProject, sopGeometryParameters } from '../../lib/fabric-geometry-review.mjs';
import { prepareStructureInput } from '../../../src/fabricGeometry/index.js';
import { yarnLengthReport } from '../../../src/fabricGeometry/geometryChecks.js';

const project = await readGeometryProject(new URL('../../../public/current-SOP.knitscape', import.meta.url));
const yarnParameters = sopGeometryParameters(project);
const ratio = { wpc: 22.6, cpc: 44.5, source: 'processCardDerived', description: 'SOP process card' };
const description = 'Derived from process yarn length: processCardDerived density ratio scaled so assigned main yarn geometric length matches the process target';
const density = value => ({ value, source: 'yarnLengthDerived', description });
const size = { wpc: density(ratio.wpc), cpc: density(ratio.cpc) };
assert.doesNotThrow(() => prepareStructureInput({ project, yarnParameters, size }));
const { buildLengthSizedGeometry, ALLOWANCE_RANGE } = await import('../../../src/fabricGeometry/lengthSizing.js');
assert.deepEqual(ALLOWANCE_RANGE, [0.88, 1.32]);

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-12, `${actual} vs ${expected}`);
const crossing = 'UNEXPLAINED_CROSSING_EVENT';
const defaultLength = (feed, scale, a) => (feed % 2 ? 2.06 : 2.25) * scale ** 0.57 * (a / 1.1) ** 0.95;

function simulate(steps = [], length = defaultLength) {
  const calls = [], progress = [];
  const result = buildLengthSizedGeometry({
    project, yarnParameters, ratio, options: { kb: 0.002, maxIterations: 50 },
    onRun(event) { progress.push(event); },
    build(args) {
      const index = calls.length + 1;
      assert.equal(progress.length, index);
      assert.deepEqual(progress.at(-1), { index, max: 6 });
      const { cell, feeds, symmetryGroup, metadata } = prepareStructureInput(args);
      const { yarnLengthAllowance: allowances, ...options } = args.options;
      assert.deepEqual(options, { kb: 0.002, maxIterations: 50 });
      const yarns = feeds.flatMap(feed => feed.yarns);
      assert.deepEqual(Object.keys(allowances).sort(), yarns.map(yarn => yarn.id).sort());
      const main = feeds.map(feed => allowances[feed.yarns[0].id]);
      close(main.reduce((sum, a) => sum + a, 0) / main.length, 1.1);
      if (index === 1) assert.ok(Object.values(allowances).every(a => a === 1.1));
      for (const { feed, yarns } of feeds) {
        assert.equal(allowances[yarns[1].id], main[feed]);
        for (const { deltaFeed } of symmetryGroup) assert.equal(main[feed], main[(feed + deltaFeed) % main.length]);
      }
      calls.push({ size: args.size, allowances });
      const { stopCondition = null, rhoSeg = 0.95, rhoOwn = 0.96, maxSegmentStrain = 0.07 } = steps[index - 1] ?? {};
      if (stopCondition === 'TEMPLATE_INTENT_FAILED') return { cell, report: { stopCondition } };
      const scale = ratio.wpc / args.size.wpc.value;
      // Two equal segments close across W. The real yarnLengthReport measures their sum.
      for (const yarn of yarns) {
        const mm = yarn.role === 'main' ? length(yarn.feed, scale, main[yarn.feed], index) : 2.8;
        const height = Math.sqrt((mm * cell.m) ** 2 - cell.W ** 2) / 2;
        yarn.points = [[0, 0, 0], [cell.W / 2, height, 0]];
      }
      return { cell, yarns, metadata, report: { stopCondition,
        segmentContacts: { relaxed: { rhoSeg, rhoOwn } }, final: { maxSegmentStrain } } };
    },
  });
  const { sizing } = result.metadata;
  assert.equal(progress.length, calls.length);
  assert.equal(sizing.runs.length, calls.length);
  for (const [i, run] of sizing.runs.entries()) {
    assert.equal(run.index, i + 1);
    assert.equal(run.wpc, ratio.wpc / run.scale);
    assert.equal(run.cpc, ratio.cpc / run.scale);
    assert.deepEqual(calls[i].size, { wpc: density(run.wpc), cpc: density(run.cpc) });
    assert.equal(run.allowanceMin, Math.min(...Object.values(calls[i].allowances)));
    assert.equal(run.allowanceMax, Math.max(...Object.values(calls[i].allowances)));
  }
  return { result, sizing, calls };
}

const { result, sizing, calls } = simulate([{ stopCondition: crossing, rhoSeg: 0.89 }]);
assert.ok(sizing.runs.length >= 2 && sizing.runs.length <= 3);
const first = sizing.runs[0], last = sizing.runs.at(-1);
assert.equal(first.stopCondition, crossing);
assert.equal(first.rhoSeg, 0.89);
assert.equal(first.scale, 1);
assert.ok(sizing.runs[1].scale > 1);
close(sizing.runs[1].scale, (2.3 / first.mainMeanMmPerNeedle) ** (1 / 0.57));
assert.equal(last.stopCondition, null);
assert.ok(last.residualMin >= -0.01 && last.residualMax <= 0.01);
assert.ok(last.allowanceMin < 1.1 && last.allowanceMax > 1.1);
assert.deepEqual(Object.keys(last).sort(), ['index', 'scale', 'wpc', 'cpc', 'stopCondition', 'rhoSeg',
  'rhoOwn', 'maxSegmentStrain', 'mainMeanMmPerNeedle', 'residualMin', 'residualMax', 'allowanceMin', 'allowanceMax'].sort());
assert.deepEqual(sizing, {
  mode: 'yarnLength', ratio: { wpc: 22.6, cpc: 44.5, source: 'processCardDerived' },
  derived: { wpc: last.wpc, cpc: last.cpc, scale: last.scale },
  target: { mainMeanMmPerNeedle: sizing.target.mainMeanMmPerNeedle },
  tolerance: 0.01, maxRuns: 4, nudgeStep: 0.003, maxNudges: 2, firstStepExponent: 0.57, baseAllowance: 1.1, runs: sizing.runs,
  yarns: yarnLengthReport(result).map(({ id, yarnId, feed, role, processMmPerNeedle, geometricMmPerNeedle }) =>
    ({ id, yarnId, feed, role, processMmPerNeedle, geometricMmPerNeedle,
      residual: role === 'main' ? geometricMmPerNeedle / processMmPerNeedle - 1 : null,
      allowance: calls.at(-1).allowances[id] })),
  excludes: 'Spandex retraction after knitting is not modelled; derived densities may be looser than finished fabric.',
});
close(sizing.target.mainMeanMmPerNeedle, 2.3);
assert.equal(result.metadata.lengthUsage, "Main-yarn process lengths are imposed: cell scale fitted to the mean and per-yarn rest-length allowances fitted per feed (FT-3-1d); plating yarns follow their feed's main yarn.");

function failure(code, run, steps, length, reason) {
  assert.throws(() => simulate(steps, length), error => {
    assert.equal(error.code, code);
    assert.equal(error.runs.length, run);
    const last = error.runs.at(-1);
    if (code === 'GEOMETRY_FAILED') {
      assert.deepEqual(error.details, { run, stopCondition: steps[run - 1].stopCondition,
        rhoSeg: last.rhoSeg, S: 0 });
    } else {
      close(error.details.targetMainMeanMmPerNeedle, 2.3);
      assert.deepEqual(error.details, { run, targetMainMeanMmPerNeedle: error.details.targetMainMeanMmPerNeedle,
        wpc: last.wpc, cpc: last.cpc, rhoSeg: last.rhoSeg, rhoOwn: last.rhoOwn,
        maxSegmentStrain: last.maxSegmentStrain, residualMin: last.residualMin, residualMax: last.residualMax,
        ...(reason ? { reason } : {}) });
    }
    return true;
  });
}
failure('GEOMETRY_FAILED', 1, [{ stopCondition: 'TEMPLATE_INTENT_FAILED' }]);
failure('GEOMETRY_FAILED', 2, [{}, { stopCondition: 'CROSSING_FLIPPED' }]);
failure('YARN_LENGTH_TOO_SHORT', 1, [{ rhoOwn: 0.89 }], () => 2.5);
failure('YARN_LENGTH_TOO_SHORT', 2, [{}, { maxSegmentStrain: 0.081 }]);
failure('YARN_LENGTH_TOO_SHORT', 4, [{}, {}, {}, { rhoSeg: 0.89 }], () => 2);
failure('YARN_LENGTH_NOT_CONVERGED', 4, [], () => 2, 'maxRuns');
failure('YARN_LENGTH_NOT_CONVERGED', 1, [], feed => feed % 2 ? 1.2 : 3, 'allowanceOutOfRange');

for (const [length, attempts, expected] of [[2.29, [], [0.003]], [2.31, [{ rhoOwn: 0.89 }], [-0.003, 0.003]]]) {
  const trial = simulate([{}, { stopCondition: crossing }, ...attempts],
    (feed, scale, a, index) => index === 1 ? defaultLength(feed, scale, a) : length);
  const runs = trial.sizing.runs;
  assert.deepEqual(runs.slice(2).map(run => run.nudge), expected);
  for (const run of runs.slice(2)) {
    assert.equal(run.scale, runs[1].scale * (1 + run.nudge));
    assert.deepEqual(trial.calls[run.index - 1].allowances, trial.calls[1].allowances);
  }
  assert.equal(trial.sizing.derived.scale, runs.at(-1).scale);
}

assert.throws(() => simulate([{}, {}, {}, { stopCondition: crossing }, { stopCondition: 'TEMPLATE_INTENT_FAILED' }],
  (_feed, _scale, _a, index) => [2.2, 2.2, 2.2, 2.29, 2.29, 2.35][index - 1]), error => {
  assert.equal(error.code, 'GEOMETRY_FAILED');
  assert.deepEqual(error.runs.slice(4).map(run => run.nudge), [0.003, -0.003]);
  assert.deepEqual(error.details, { run: 4, stopCondition: crossing, rhoSeg: 0.95, S: 0,
    nudges: error.runs.slice(4).map(({ index, nudge, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain, residualMin, residualMax }) =>
      ({ run: index, factor: 1 + nudge, stopCondition, rhoSeg, rhoOwn, maxSegmentStrain, residualMin, residualMax })) });
  return true;
});

// Vary the measured response to force one valid secant and one fallback (slope near zero).
for (const second of [2.2, 2]) {
  const { sizing: { runs } } = simulate([], (_feed, _scale, _a, index) => [2, second, 2.3][index - 1]);
  assert.equal(runs.length, 3);
  const exponent = second === 2 ? 0.57 : Math.log(second / 2) / Math.log(runs[1].scale);
  close(runs[2].scale, runs[1].scale * (2.3 / second) ** (1 / exponent));
}

// Symmetric feeds receive identical coefficients even when their simulated measurements differ.
const noisy = simulate([], (feed, scale, a, index) =>
  defaultLength(feed, scale, a) + (index === 1 ? (feed < 4 ? 0.02 : -0.02) : 0));
for (const [id, a] of Object.entries(noisy.calls[1].allowances)) close(a, calls[1].allowances[id]);
console.log('FT-3-1d §7.5 sizing, symmetry, progress, convergence and failure details passed.');
