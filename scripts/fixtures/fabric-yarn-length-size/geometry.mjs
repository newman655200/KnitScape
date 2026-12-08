import assert from 'node:assert/strict';
import { allKGeometryInput, referenceGeometrySize } from '../../lib/fabric-geometry-review.mjs';
import {
  buildStructureGeometry, buildTemplateCenterlines, checkGeometry, prepareStructureInput, relaxGeometry,
} from '../../../src/fabricGeometry/index.js';
import {
  evaluateGeometryEnergy, evaluateGeometryStability, evaluateGeometryStepSizes,
} from '../../../src/fabricGeometry/relaxGeometry.js';

const templateFor = input => buildTemplateCenterlines(prepareStructureInput(input));
const small = templateFor(allKGeometryInput());
const id = small.yarns[0].id;
const uniform = { yarnLengthAllowance: { [id]: 1.1 } };

// §7.1: strict comparisons include the full gradient, per-point steps and eigenvalue diagnostics.
assert.deepEqual(evaluateGeometryEnergy(small, small.yarns, uniform), evaluateGeometryEnergy(small));
for (const evaluate of [evaluateGeometryStepSizes, evaluateGeometryStability]) {
  assert.deepEqual(evaluate(small, uniform), evaluate(small));
}
const plain = relaxGeometry(small, { maxIterations: 50 });
const mapped = relaxGeometry(small, { maxIterations: 50, ...uniform });
assert.deepEqual(mapped.yarns, plain.yarns);
assert.deepEqual(mapped.report.final, plain.report.final);
assert.ok(!Object.hasOwn(plain.report.parameters, 'yarnLengthAllowance'));
console.log('FT-3-1d §7.1: uniform 1.1 and omitted mapping agree bitwise.');

// §7.2: use two feeds with the same library yarn but distinct template IDs.
const input = allKGeometryInput();
input.camProgram.tracks = [['K', 'K']];
input.camProgram.feeds.push({ yarns: [{ ...input.camProgram.feeds[0].yarns[0], yarnLengthCmPer100Needles: 29 }] });
const pair = templateFor(input);
const [first, second] = pair.yarns;
const yarnLengthAllowance = { [first.id]: 1, [second.id]: 1.1 };
const stretchOnly = { kb: 0, kc: 0, kx: 0, yarnLengthAllowance };
const initial = evaluateGeometryEnergy(pair, pair.yarns, stretchOnly);
assert.ok(initial.gradient[0].flat().every(value => value === 0));
assert.ok(initial.gradient[1].flat().some(value => value !== 0));
for (const yarn of pair.yarns) {
  const single = { ...pair, yarns: [yarn] };
  const allowance = yarnLengthAllowance[yarn.id];
  const energy = evaluateGeometryEnergy(single, single.yarns, { yarnLengthAllowance: { [yarn.id]: allowance } });
  if (yarn === first) assert.equal(energy.maxSegmentStrain, 0);
  else assert.ok(Math.abs(energy.maxSegmentStrain - 1 / 11) < 1e-12);
}
const perturbed = structuredClone(pair.yarns);
perturbed[0].points[8][2] += 0.0003;
const analytical = evaluateGeometryEnergy(pair, perturbed, stretchOnly);
for (const [point, axis] of [[7, 0], [8, 2], [9, 1]]) {
  const plus = structuredClone(perturbed), minus = structuredClone(perturbed), h = 1e-7;
  plus[0].points[point][axis] += h;
  minus[0].points[point][axis] -= h;
  const numeric = (evaluateGeometryEnergy(pair, plus, stretchOnly).stretchEnergy -
    evaluateGeometryEnergy(pair, minus, stretchOnly).stretchEnergy) / (2 * h);
  assert.ok(Math.abs(numeric - analytical.gradient[0][point][axis]) < 1e-7);
}
const steps = evaluateGeometryStepSizes(pair, { yarnLengthAllowance });
const spectrum = evaluateGeometryStability(pair, { yarnLengthAllowance });
for (const [i, yarn] of pair.yarns.entries()) {
  const options = { lengthAllowance: yarnLengthAllowance[yarn.id] };
  assert.deepEqual(steps.stiffnessByYarn[i], evaluateGeometryStepSizes(pair, options).stiffnessByYarn[i]);
  assert.deepEqual(spectrum.yarns[i], evaluateGeometryStability(pair, options).yarns[i]);
}
// Changing the scalar makes a fallback to that scalar detectable even for the second yarn.
const relaxed = relaxGeometry(pair, { maxIterations: 0, lengthAllowance: 1, yarnLengthAllowance });
const { strain } = checkGeometry(pair, relaxed);
assert.equal(strain.location.yarnId, second.id);
assert.equal(strain.location.restLengthMm, 1.1 * strain.location.templateLengthMm);
assert.equal(Math.abs(strain.location.signedStrain), strain.maxSegmentStrain);
assert.equal(strain.maxSegmentStrain, initial.maxSegmentStrain);
console.log('FT-3-1d §7.2: per-yarn strain, stretch gradient, step sizes, stability and location passed.');

// §7.3: reject malformed maps even if the number of supplied keys happens to match.
for (const invalid of [{}, { other: 1 }, { [id]: 1, extra: 1 }, null, 1, '1', [], new Map([[id, 1]]),
  Object.assign(Object.create({}), { [id]: 1 }), ...[0, -1, NaN, Infinity, '1'].map(value => ({ [id]: value }))]) {
  assert.throws(() => relaxGeometry(small, { maxIterations: 0, yarnLengthAllowance: invalid }), RangeError);
}
console.log('FT-3-1d §7.3: invalid yarn maps rejected.');

// §7.4: a zero-step reference solve fails the strain gate and normally retries with 1.15.
const reference = { ...allKGeometryInput(), size: referenceGeometrySize(), options: { maxIterations: 0 } };
const control = buildStructureGeometry(reference);
assert.deepEqual(control.report.attempts.map(a => a.parameters.lengthAllowance), [1.1, 1.15]);
assert.ok(!Object.hasOwn(control.metadata, 'yarnLengthAllowance'));
const args = { ...reference, options: { ...reference.options, ...uniform } };
const result = buildStructureGeometry(args);
assert.ok(result.report.final.maxSegmentStrain > 0.08);
assert.equal(result.report.attempts.length, 1);
assert.equal(result.metadata.lengthAllowance, 1.1);
assert.deepEqual(result.metadata.yarnLengthAllowance, uniform.yarnLengthAllowance);
// Force only the flip signal. Both relaxations and their parameter handling are real.
const retried = buildStructureGeometry(args, (template, options) => {
  const attempt = relaxGeometry(template, options);
  if (options.observerAttempt === 0) attempt.report.crossingTracking.maxFlips = 1;
  return attempt;
});
assert.deepEqual(retried.report.attempts.map(a => a.parameters.kx), [100, 400]);
assert.deepEqual(retried.report.parameters.yarnLengthAllowance, uniform.yarnLengthAllowance);
console.log('FT-3-1d §7.4: reference allowance retry skipped, kx retry preserved the mapping.');
