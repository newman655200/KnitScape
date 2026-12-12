import assert from 'node:assert/strict';
import { readGeometryProject, sopGeometryParameters } from '../../lib/fabric-geometry-review.mjs';
import { computeGreigeDensity, prepareFabricBakeParameters } from '../../../src/domain/fabricBakeInput.js';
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
  tolerance: 0.01, maxRuns: 4, maxCrossingRetries: 2, firstStepExponent: 0.57, baseAllowance: 1.1, runs: sizing.runs,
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

const retry = simulate([{}, { stopCondition: crossing }]);
const [initial, converged, clean] = retry.sizing.runs;
assert.equal(retry.sizing.runs.length, 3);
assert.equal(converged.stopCondition, crossing);
assert.ok(converged.residualMin >= -0.01 && converged.residualMax <= 0.01);
assert.equal(clean.stopCondition, null);
const slope = Math.log(converged.mainMeanMmPerNeedle / initial.mainMeanMmPerNeedle) /
  Math.log(converged.scale / initial.scale);
close(clean.scale, converged.scale * (2.3 / converged.mainMeanMmPerNeedle) ** (1 / slope));
const retryFeeds = prepareStructureInput({ project, yarnParameters, size: retry.calls[1].size }).feeds;
const adjusted = retryFeeds.map(({ feed, yarns }) => {
  const allowance = retry.calls[1].allowances[yarns[0].id];
  return allowance * 2.3 / defaultLength(feed, ratio.wpc / retry.calls[1].size.wpc.value, allowance);
});
const average = adjusted.reduce((sum, value) => sum + value, 0) / adjusted.length;
for (const { feed, yarns } of retryFeeds) for (const { id } of yarns) {
  close(retry.calls[2].allowances[id], adjusted[feed] * 1.1 / average);
}
failure('GEOMETRY_FAILED', 4, [{}, { stopCondition: crossing }, { stopCondition: crossing }, { stopCondition: crossing }]);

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

// FT-3-3 §1.2. Process-card values and role defaults, not measured yarn properties.
const card = { needleCount: 3216, widthIn: 56, yardWeightG: 264 };
const greige = computeGreigeDensity({ project, ...card });
const [mainYarn, platingYarn] = project.singleJerseyCamProgram.feeds[0].yarns;
assert.deepEqual(greige.missing, []);
for (const [actual, expected] of [
  [greige.wpc, 22.609673790776153], [greige.cpc, 44.49555213270528], [greige.gsm, 202.97659642938333],
  [greige.massShare[mainYarn.yarnId], 0.9119746233148296], [greige.massShare[platingYarn.yarnId], 0.0880253766851705],
]) assert.ok(Math.abs(actual - expected) <= 1e-12 * expected, `${actual} vs ${expected}`);
const incomplete = structuredClone(project);
delete incomplete.singleJerseyCamProgram.feeds[2].yarns[1].relaxedLengthCmPer100Needles;
assert.deepEqual(computeGreigeDensity({ project: incomplete, ...card }), {
  wpc: greige.wpc, cpc: null, gsm: greige.gsm, massShare: null, missing: [{ feed: 2, yarnId: platingYarn.yarnId }],
});
console.log('FT-3-3 SOP density, mass shares and missing relaxed length passed');

const { size: fixedSize, yarnParameters: fixedYarns } = prepareFabricBakeParameters({
  project, size: { wpc: greige.wpc, cpc: greige.cpc, source: 'processCard' },
});
function simulateGreige(lengths, { rhoSeg = 0.95, stopCondition = null } = {}) {
  let index = 0, expectedAllowance = 1.1;
  return buildLengthSizedGeometry({ project, fixedSize, yarnParameters: fixedYarns,
    build(args) {
      assert.equal(args.size, fixedSize);
      const { cell, feeds, metadata } = prepareStructureInput(args);
      const yarns = feeds.flatMap(feed => feed.yarns);
      for (const { id } of yarns) {
        const allowance = args.options.yarnLengthAllowance[id];
        if (!index) assert.equal(allowance, 1.1);
        else close(allowance, expectedAllowance);
      }
      if (stopCondition === 'TEMPLATE_INTENT_FAILED') return { cell, report: { stopCondition } };
      const mm = lengths[index++];
      expectedAllowance *= 2.3 / mm;
      const height = Math.sqrt((mm * cell.m) ** 2 - cell.W ** 2) / 2;
      for (const yarn of yarns) yarn.points = [[0, 0, 0], [cell.W / 2, height, 0]];
      return { cell, yarns, metadata, report: { stopCondition,
        segmentContacts: { relaxed: { rhoSeg, rhoOwn: 0.96 } }, final: { maxSegmentStrain: 0.07 } } };
    },
  });
}

const fixed = simulateGreige([2.2, 2.3]).metadata;
assert.equal(fixed.sizing.mode, 'greige');
assert.ok(!Object.hasOwn(fixed.sizing, 'ratio') && !Object.hasOwn(fixed.sizing, 'derived'));
assert.deepEqual(fixed.sizing.runs.map(run => run.scale), [1, 1]);
close(fixed.sizing.runs[1].allowanceMin, 1.15);
assert.equal(fixed.lengthUsage, '单元固定为坯布密度，各路主纱余量拟合工艺纱长；添纱沿主纱');
for (const [reason, lengths, options] of [
  ['quality', [2.3], { rhoSeg: 0.89 }], ['allowanceOutOfRange', [1.5]], ['maxRuns', [2.2, 2.2, 2.2, 2.2]],
]) {
  assert.throws(() => simulateGreige(lengths, options), error => {
    assert.equal(error.code, 'YARN_LENGTH_DENSITY_MISMATCH');
    assert.equal(error.details.reason, reason);
    assert.equal(error.details.run, lengths.length);
    return true;
  });
}
assert.throws(() => simulateGreige([], { stopCondition: 'TEMPLATE_INTENT_FAILED' }), { code: 'GEOMETRY_FAILED' });
assert.throws(() => simulateGreige([2.3, 2.3, 2.3], { stopCondition: crossing }), { code: 'GEOMETRY_FAILED' });
console.log('FT-3-3 fixed greige cell, unnormalized allowances and failure reasons passed');
