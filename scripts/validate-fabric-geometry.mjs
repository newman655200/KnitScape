import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { buildStructureGeometry, prepareStructureInput, buildTemplateCenterlines } from '../src/fabricGeometry/index.js';
import {
  checkTemplateIntent, checkMaterialSectionInvariant, checkPeriodicity, checkSymmetry,
  intersectXYSegments,
} from '../src/fabricGeometry/geometryChecks.js';
import { evaluateGeometryEnergy, evaluateGeometryContacts, relaxGeometry } from '../src/fabricGeometry/relaxGeometry.js';
import { geometryJson, geometryReviewArtifacts, geometryReviewAccepted } from './run-fabric-geometry-review.mjs';
import { readGeometryProject, sopGeometryParameters, referenceGeometrySize, allKGeometryInput } from './lib/fabric-geometry-review.mjs';

const started = performance.now();
const project = await readGeometryProject(new URL('../public/current-SOP.knitscape', import.meta.url));
const input = { project, size: referenceGeometrySize(), yarnParameters: sopGeometryParameters(project) };
const originalInput = geometryJson(input);
const prepared = prepareStructureInput(input);
assert.equal(prepared.cell.m, 4);
assert.equal(prepared.cell.n, 8);
assert.equal(prepared.operations.flat().filter(value => value === 'K').length, 24);
assert.equal(prepared.operations.flat().filter(value => value === 'T').length, 8);
const group = [{ deltaNeedle: 3, deltaFeed: 2 }, { deltaNeedle: 2, deltaFeed: 4 }, { deltaNeedle: 1, deltaFeed: 6 }];
assert.deepEqual(prepared.symmetryGroup, group);
const template = buildTemplateCenterlines(prepared);
assert.equal(template.yarns.length, 16);
assert.ok(template.yarns.every(yarn => yarn.points.length === 4 * 48));
assert.ok(template.yarns.filter(yarn => yarn.role === 'main').every(yarn => yarn.targetLengthMmPerNeedle === 2.3));
assert.ok(template.yarns.filter(yarn => yarn.role === 'plating').every(yarn =>
  yarn.targetLengthMmPerNeedle === 2.4 && yarn.relaxedLengthMmPerNeedle === 0.8));
assert.ok(checkTemplateIntent(template).pass);
assert.deepEqual(template.metadata.template.constantChangesFromTask.map(change => change.after), ['0.62 * (d + d_p)']);

for (const count of [0, 3]) {
  const invalid = structuredClone(input);
  invalid.project.singleJerseyCamProgram.feeds[2].yarns = Array.from({ length: count },
    () => ({ ...project.singleJerseyCamProgram.feeds[2].yarns[0] }));
  assert.throws(() => prepareStructureInput(invalid), error => error.code === 'UNSUPPORTED_FEED_YARNS' && error.feed === 2);
}
const withoutK = structuredClone(input);
withoutK.project.singleJerseyCamProgram.tracks[0].fill('T');
assert.throws(() => prepareStructureInput(withoutK), error => error.code === 'NEEDLE_WITHOUT_KNIT' && error.needle === 0);
const invalidPhi = structuredClone(input);
invalidPhi.yarnParameters[project.singleJerseyCamProgram.feeds[0].yarns[0].yarnId].phi0.value = 1.01;
assert.throws(() => prepareStructureInput(invalidPhi), error => error.code === 'INVALID_GEOMETRY_PARAMETER');
const changedLength = structuredClone(input);
changedLength.project.singleJerseyCamProgram.feeds[0].yarns[0].yarnLengthCmPer100Needles = 24;
assert.deepEqual(prepareStructureInput(changedLength).symmetryGroup, [], 'symmetry includes resolved length inputs');
const floatInput = allKGeometryInput();
floatInput.camProgram.tracks = [['K', 'M']];
floatInput.camProgram.feeds.push(structuredClone(floatInput.camProgram.feeds[0]));
const floatTemplate = buildTemplateCenterlines(prepareStructureInput(floatInput));
assert.ok(floatTemplate.operations.flat().includes('M'));
assert.ok(floatTemplate.yarns.every(yarn => yarn.points.flat().every(Number.isFinite)));
assert.equal(geometryJson(input), originalInput, 'input remains immutable');
console.log('(a) real SOP, error codes, physical parameters, and M input passed');

// An independent known crossing has a sign that reverses when over/under swaps.
const hit = intersectXYSegments([0, 0, 1], [1, 1, 1], [0, 1, 0], [1, 0, 0]);
assert.equal(hit.sign, -1);
assert.equal(intersectXYSegments([0, 0, -1], [1, 1, -1], [0, 1, 0], [1, 0, 0]).sign, 1);
const strand = (id, feed, itemId, points) => ({ id, yarnId: id, feed, role: 'main', points,
  actions: [{ itemId, startIndex: 0, count: 4 }], pointLabels: points.map(() => ({ itemId, segment: 'head' })) });
const materialFixture = { cell: { W: 1, H: 3, m: 1, n: 2 },
  graph: { loops: [{ id: 1, feed: 1, needle: 0, passesThrough: [{ itemId: 0, kind: 'loop', p: 0, q: -1 }] }],
    actions: [{ id: 0, feed: 0, needle: 0 }, { id: 1, feed: 1, needle: 0 }] },
  yarns: [strand('held', 0, 0, [[0, 3.2, 1], [.25, 2.8, 1], [.5, 2.8, -1], [.75, 3.2, -1]]),
    strand('loop', 1, 1, [[0, 0, 0], [.25, 0, 0], [.5, 0, 0], [.75, 0, 0]])] };
assert.ok(checkMaterialSectionInvariant(materialFixture, materialFixture).pass);
const flipped = structuredClone(materialFixture);
flipped.yarns[0].points.forEach(point => { point[2] *= -1; });
const changed = checkMaterialSectionInvariant(materialFixture, flipped);
assert.equal(changed.pass, false);
assert.equal(Math.abs(changed.failures[0].delta), 4);
const relabelled = structuredClone(materialFixture);
relabelled.yarns.forEach(yarn => yarn.pointLabels.forEach(label => { label.segment = 'sinker'; }));
assert.ok(checkMaterialSectionInvariant(materialFixture, relabelled).pass, 'post-relaxation check ignores old leg/head labels');
const unresolved = structuredClone(materialFixture);
unresolved.yarns[0].points.forEach(point => { point[2] = 0; });
assert.equal(checkMaterialSectionInvariant(materialFixture, unresolved).pass, false);
const brokenEndpoint = structuredClone(template);
brokenEndpoint.yarns[0].periodicEndpoint[0] += 0.01;
assert.equal(checkPeriodicity(brokenEndpoint).pass, false);
const brokenSymmetry = structuredClone(template);
brokenSymmetry.yarns[0].points[10][2] += 0.01;
assert.equal(checkSymmetry(brokenSymmetry).pass, false);

// Finite differences exercise energy gradients independently of relaxation.
const smallTemplate = buildTemplateCenterlines(prepareStructureInput(allKGeometryInput()));
assert.throws(() => relaxGeometry({ cell: { W: 1, H: 1 }, yarns: [] }, { maxIterations: 0 }), RangeError);
assert.throws(() => evaluateGeometryContacts(smallTemplate, [{ points: [] }]), RangeError);
const nonfiniteGeometry = structuredClone(smallTemplate);
nonfiniteGeometry.yarns[0].points[0][2] = NaN;
assert.throws(() => evaluateGeometryContacts(nonfiniteGeometry), RangeError);
const perturbed = structuredClone(smallTemplate.yarns);
perturbed[0].points[8][2] += 0.0003;
const analytical = evaluateGeometryEnergy(smallTemplate, perturbed);
for (const [point, axis] of [[0, 0], [8, 2], [22, 1]]) {
  const epsilon = 1e-7;
  const plus = structuredClone(perturbed), minus = structuredClone(perturbed);
  plus[0].points[point][axis] += epsilon; minus[0].points[point][axis] -= epsilon;
  const numeric = (evaluateGeometryEnergy(smallTemplate, plus).totalEnergy -
    evaluateGeometryEnergy(smallTemplate, minus).totalEnergy) / (2 * epsilon);
  assert.ok(Math.abs(numeric - analytical.gradient[0][point][axis]) < 1e-7, 'energy gradient central difference');
}
console.log('Crossing, material-window, closure, symmetry negative fixtures and energy derivatives passed');

async function runAccepted(name, args, includeTemplateImages = true) {
  const time = performance.now();
  const result = buildStructureGeometry(args);
  assert.equal(result.report.stopCondition, null, `${name}: stop condition`);
  assert.equal(result.report.method, 'simultaneous');
  assert.equal(result.report.attempts.length, 1, `${name}: corrected template needs no retry`);
  assert.ok(result.checks.pass, `${name}: ${JSON.stringify({ separation: result.checks.separation,
    strain: result.checks.strain, material: result.checks.currentIntent.interlocks.failures,
    invariant: result.checks.crossingInvariant.changes })}`);
  assert.ok(result.checks.separation.rhoMin >= 0.90);
  assert.ok(result.checks.strain.maxSegmentStrain <= 0.03);
  assert.ok(result.checks.currentIntent.plating.backsideRatio >= 0.90);
  assert.ok(result.yarns.every(yarn => yarn.points.flat().every(Number.isFinite)));
  assert.ok(result.report.trace.filter(row => row.iteration > 0).every(row => row.iteration % 500 === 0));
  assert.ok(result.checks.curvature.template.concat(result.checks.curvature.relaxed).every(row =>
    Number.isFinite(row.maxCurvaturePerMm) && Number.isFinite(row.p99CurvaturePerMm)));
  const artifacts = await geometryReviewArtifacts(result, { includeTemplateImages });
  assert.ok(artifacts.summary.images.every(image => image.seam.passed), `${name}: heightfield seams`);
  console.log(`${name}: ${result.report.iterations} steps, rho=${result.report.final.rhoMin}, strain=${result.report.final.maxSegmentStrain}, ${((performance.now() - time) / 1000).toFixed(2)} s`);
  return { result, summaryBytes: Buffer.from(geometryJson(artifacts.summary)),
    centerlineBytes: Buffer.from(geometryJson(artifacts.centerlines)) };
}

const first = await runAccepted('SOP reference', input);
assert.ok(geometryReviewAccepted(first.result));
const failedDefault = { ...first.result, checks: { ...first.result.checks, pass: false } };
assert.equal(geometryReviewAccepted(failedDefault), false, 'default kb acceptance failure must fail CLI');
const reportOnlyHigh = { ...failedDefault, report: { ...failedDefault.report, parameters: { ...failedDefault.report.parameters, kb: 2e-3 } } };
assert.ok(geometryReviewAccepted(reportOnlyHigh), 'high kb (c) is explicitly report-only');
assert.equal(geometryReviewAccepted({ ...reportOnlyHigh, report: { ...reportOnlyHigh.report, stopCondition: 'failed' } }), false);
assert.deepEqual(first.result.symmetryGroup, group);
assert.equal(first.result.checks.crossingInvariant.pairCount, 112);
assert.equal(first.result.checks.currentIntent.interlocks.pairCount, 32);
const second = await runAccepted('SOP reference repeat', input);
assert.ok(first.summaryBytes.equals(second.summaryBytes), 'SOP summary.json byte determinism, including rendered image metadata');
assert.ok(first.centerlineBytes.equals(second.centerlineBytes), 'SOP centerlines.json byte determinism');
await runAccepted('SOP loose', { ...input, size: referenceGeometrySize(true) });
const allK = await runAccepted('all-K 1x1', allKGeometryInput(), false);
assert.ok(allK.result.checks.symmetry.mirror.maxPointDifferenceMm <= 1e-6);
assert.equal(geometryJson(input), originalInput);
console.log(`(b)-(h) default-kb acceptance and exact SOP output determinism passed; ${((performance.now() - started) / 1000).toFixed(2)} s total`);
