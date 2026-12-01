import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { buildStructureGeometry, prepareStructureInput, buildTemplateCenterlines } from '../src/fabricGeometry/index.js';
import {
  checkTemplateIntent, checkInterlockSignatures, checkPeriodicity, checkSymmetry,
  intersectXYSegments,
} from '../src/fabricGeometry/geometryChecks.js';
import { evaluateGeometryEnergy, evaluateGeometryContacts, relaxGeometry } from '../src/fabricGeometry/relaxGeometry.js';
import { geometryJson, geometryReviewArtifacts, geometryReviewAccepted } from './run-fabric-geometry-review.mjs';
import { readGeometryProject, sopGeometryParameters, referenceGeometrySize, allKGeometryInput } from './lib/fabric-geometry-review.mjs';

import {
  matchCrossings, createCrossingContext, enumerateCrossings, crossingCandidates,
  crossingEnergy, verifyFinalCrossings,
} from '../src/fabricGeometry/crossingTracking.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

function solveInWorker(args) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: args });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', code => {
      if (code !== 0) reject(new Error(`Geometry worker exited with code ${code}`));
    });
  });
}

async function validateGeometry() {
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
  const analytical = evaluateGeometryEnergy(smallTemplate, perturbed, { kx: 0 });
  const noAllowance = evaluateGeometryEnergy(smallTemplate, perturbed, { kx: 0, lengthAllowance: 1 });
  assert.equal(analytical.bendingEnergy, noAllowance.bendingEnergy, 'allowance changes stretch rest lengths, not bending weights');
  assert.ok(Math.abs(evaluateGeometryEnergy(smallTemplate).maxSegmentStrain - 1 / 11) < 1e-12,
    'default strain uses 1.1 times the QP template segment length');
  for (const [point, axis] of [[0, 0], [8, 2], [22, 1]]) {
    const epsilon = 1e-7;
    const plus = structuredClone(perturbed), minus = structuredClone(perturbed);
    plus[0].points[point][axis] += epsilon; minus[0].points[point][axis] -= epsilon;
    const numeric = (evaluateGeometryEnergy(smallTemplate, plus, { kx: 0 }).totalEnergy -
      evaluateGeometryEnergy(smallTemplate, minus, { kx: 0 }).totalEnergy) / (2 * epsilon);
    assert.ok(Math.abs(numeric - analytical.gradient[0][point][axis]) < 1e-7, 'energy gradient central difference');
  }
  console.log('Crossing, closure, symmetry negative fixtures and energy derivatives passed');

  function checkDesign(t, counts, pairCount) {
    assert.deepEqual(t.metadata.template.crossingOrder.counts, counts);
    const qp = t.metadata.template.crossingOrder.qp;
    assert.ok([qp.minimumSlackMm, qp.kktResidual, qp.stationarityResidual, ...qp.zRangeMm].every(Number.isFinite));
    assert.ok(qp.minimumSlackMm >= -1e-9, 'exact QP feasibility');
    assert.ok(qp.kktResidual <= 1e-10, 'dual QP KKT residual');
    const signature = checkInterlockSignatures(t);
    assert.equal(signature.pairCount, pairCount);
    assert.ok(signature.pass, JSON.stringify(signature.failures));
    const baseline = { ...t, yarns: t.yarns.map(y => ({ ...y,
      points: y.points.map((p,j) => [p[0],p[1],y.templateZ0[j]]) })) };
    assert.ok(checkInterlockSignatures(baseline, 'OOOO').pass, 'same signature function distinguishes FT-1 stacking');
    assert.ok(checkSymmetry(t).pass, 'QP template is naturally symmetric');
  }
  checkDesign(template, {interlock:128,hierarchy:24,total:152}, 32);
  checkDesign(buildTemplateCenterlines(prepareStructureInput({...input,size:referenceGeometrySize(true)})),
    {interlock:128,hierarchy:40,total:168}, 32);
  checkDesign(smallTemplate, {interlock:4,hierarchy:0,total:4}, 1);
  assert.equal(smallTemplate.metadata.template.crossingOrder.qp.activeConstraints, 4);
  console.log('(b) exact QP, design classification, UOOU and OOOO negative controls passed');

  // Actual piecewise-linear crossings for (i); the closure at x+W is far outside the fixture.
  const fixture = (pointsA, pointsB) => ({cell:{W:100,H:100}, yarns:[
    {id:'a',feed:0,role:'main',diameterMm:0.01,points:pointsA},
    {id:'b',feed:1,role:'main',diameterMm:0.01,points:pointsB}]});
  function hits(g) {
    const ctx=createCrossingContext(g), x=Float64Array.from(g.yarns.flatMap(y=>y.points.flat()));
    return enumerateCrossings(ctx,x).filter(h=>h.p===0&&h.q===0&&h.yarnA===0&&h.yarnB===1&&
      h.sA < g.yarns[0].points.length-1 && h.sB < g.yarns[1].points.length-1);
  }
  let tracked=[], firstFlip=null;
  for(let step=0;step<=21;step++) {
    const z=0.0105-step*0.001;
    const g=fixture([[-1,0,z],[1,0,z]],[[0,-1,0],[0,1,0]]);
    const m=matchCrossings(tracked,hits(g)); tracked=m.crossings;
    if(m.flips&&firstFlip===null)firstFlip=step;
  }
  assert.equal(firstFlip,11,'crossing sign flips on the first step through z=0');
  tracked=[];
  for(let step=0;step<=300;step++) {
    const displacement=-0.303+step*0.002;
    const a=Array.from({length:21},(_,j)=>[-1+j*0.1,displacement,0.1]);
    const b=Array.from({length:21},(_,j)=>[displacement,-1+j*0.1,0]);
    const current=hits(fixture(a,b)), m=matchCrossings(tracked,current);
    assert.equal(current.length,1);
    if(step) {assert.equal(m.births,0);assert.equal(m.deaths,0);assert.equal(m.matched,1);}
    assert.equal(m.flips,0); tracked=m.crossings;
  }
  tracked=[];let born=0;
  for(let step=0;step<=100;step++) {
    const y=-0.101+step*0.002;
    const g=fixture([[-1,y,0.1],[1,y,0.1]],[[-1,1,0],[0,0,0],[1,1,0]]);
    const m=matchCrossings(tracked,hits(g)); tracked=m.crossings; born+=m.births;
    assert.equal(m.flips,0);assert.equal(m.deaths,0);
  }
  assert.equal(born,2);assert.equal(tracked.length,2);
  console.log('(i) through-z flip, sliding boundaries and two-crossing birth passed');

  // A new nearby crossing must not inherit an already-used predecessor's sign.
  const materialHit = (sA, sB, zDifference) => ({ yarnA: 0, yarnB: 1, p: 0, q: 0,
    sA, sB, zDifference, radiusSum: 0.1 });
  const previousHit = matchCrossings([], [materialHit(0.9, 0.9, 0.2)]).crossings;
  const splitHits = matchCrossings(previousHit, [materialHit(0.91, 0.91, 0.2), materialHit(1, 1, -0.2)]);
  assert.equal(splitHits.births, 1);
  assert.equal(splitHits.flips, 0);
  assert.equal(splitHits.crossings[1].sigma, -1);
  const outsideWindow = matchCrossings(previousHit, [materialHit(4, 0.91, -0.001)]);
  assert.equal(outsideWindow.births, 1);
  assert.equal(outsideWindow.deaths, 1);

  const gradientFixture = fixture([[0, 0, 0.003], [1, 1, 0.003]], [[0, 1, 0], [1, 0, 0]]);
  const crossingContext = createCrossingContext(gradientFixture);
  const coordinates = Float64Array.from(gradientFixture.yarns.flatMap(yarn => yarn.points.flat()));
  const completeCrossings = enumerateCrossings(crossingContext, coordinates);
  const orderedCrossings = matchCrossings([], completeCrossings).crossings;
  assert.ok(orderedCrossings.length > 0);
  assert.deepEqual(enumerateCrossings(crossingContext, coordinates,
    crossingCandidates(crossingContext, coordinates, 0.002)), completeCrossings);
  assert.ok(verifyFinalCrossings(crossingContext, coordinates, orderedCrossings).pass);
  assert.equal(verifyFinalCrossings(crossingContext, coordinates, orderedCrossings.slice(1)).pass, false);
  const crossingGradient = new Float64Array(coordinates.length);
  assert.ok(crossingEnergy(crossingContext, orderedCrossings, 100, crossingGradient) > 0);
  for (let index = 0; index < coordinates.length; index++) {
    if (index % 3 !== 2) { assert.equal(crossingGradient[index], 0); continue; }
    const epsilon = 1e-7, plus = coordinates.slice(), minus = coordinates.slice();
    plus[index] += epsilon; minus[index] -= epsilon;
    const evaluate = positions => crossingEnergy(crossingContext,
      matchCrossings(orderedCrossings, enumerateCrossings(crossingContext, positions)).crossings, 100);
    const numeric = (evaluate(plus) - evaluate(minus)) / (2 * epsilon);
    assert.ok(Math.abs(numeric - crossingGradient[index]) < 1e-8, 'crossing z gradient central difference');
  }
  console.log('One-to-one matching, material cutoff, full enumeration and z-only crossing gradient passed');

  async function runAccepted(name, args, includeTemplateImages = true) {
    const time = performance.now();
    const result = await solveInWorker(args);
    assert.equal(result.report.stopCondition, null, `${name}: stop condition`);
    assert.equal(result.report.method, 'simultaneous');
    assert.equal(result.report.attempts.length, 1, `${name}: corrected template needs no retry`);
    assert.ok(result.checks.pass, `${name}: ${JSON.stringify({ separation: result.checks.separation,
      strain: result.checks.strain, material: result.checks.currentIntent.interlocks.failures,
      tracking: result.checks.crossingTracking })}`);
    assert.equal(result.report.crossingTracking.maxFlips, 0);
    assert.ok(result.report.crossingTracking.finalVerification.pass, 'full final crossing enumeration agrees');
    assert.ok(result.checks.currentIntent.interlocks.pass, 'relaxed UOOU signatures');
    assert.ok(result.checks.thicknessMm > 0);
    assert.equal(result.report.parameters.lengthAllowance,1.1);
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

  // Independent executions also test determinism across separate JS heaps.
  const [first, second] = await Promise.all([
    runAccepted('SOP reference', input),
    runAccepted('SOP reference repeat', input),
    runAccepted('SOP loose', { ...input, size: referenceGeometrySize(true) }),
  ]);
  assert.ok(geometryReviewAccepted(first.result));
  const failedDefault = { ...first.result, checks: { ...first.result.checks, pass: false } };
  assert.equal(geometryReviewAccepted(failedDefault), false, 'default kb acceptance failure must fail CLI');
  const reportOnlyHigh = { ...failedDefault, report: { ...failedDefault.report, parameters: { ...failedDefault.report.parameters, kb: 2e-3 } } };
  assert.ok(geometryReviewAccepted(reportOnlyHigh), 'high kb (c) is explicitly report-only');
  assert.equal(geometryReviewAccepted({ ...reportOnlyHigh, report: { ...reportOnlyHigh.report, stopCondition: 'failed' } }), false);
  for (const crossingTracking of [
    { ...reportOnlyHigh.report.crossingTracking, maxFlips: 1 },
    { ...reportOnlyHigh.report.crossingTracking, finalVerification: { pass: false } },
  ]) {
    assert.equal(geometryReviewAccepted({ ...reportOnlyHigh,
      report: { ...reportOnlyHigh.report, crossingTracking } }), false,
    'high kb must reject a flip or an incomplete final crossing set');
  }
  assert.deepEqual(first.result.symmetryGroup, group);
  assert.equal(first.result.report.crossingTracking.maxFlips, 0);
  assert.equal(first.result.checks.currentIntent.interlocks.pairCount, 32);
  assert.ok(first.summaryBytes.equals(second.summaryBytes), 'SOP summary.json byte determinism, including rendered image metadata');
  assert.ok(first.centerlineBytes.equals(second.centerlineBytes), 'SOP centerlines.json byte determinism');
  const allK = await runAccepted('all-K 1x1', allKGeometryInput(), false);
  assert.ok(allK.result.checks.symmetry.mirror.maxPointDifferenceMm <= 1e-6);
  assert.equal(geometryJson(input), originalInput);

  // The review command runs both high-kb cases. Check their committed evidence here
  // without repeating two long solves; low-kb cases above still exercise live code.
  for (const [name, loose, count] of [['reference', false, 152], ['loose', true, 168]]) {
    const summary = JSON.parse(await readFile(new URL(
      `../docs/archive/ft1b-crossing-order-2026-12-01/${name}-kb-0.002/summary.json`, import.meta.url), 'utf8'));
    const expected = prepareStructureInput({ ...input, size: referenceGeometrySize(loose) });
    assert.equal(summary.format, 'FT-1b crossing-order geometry review v1');
    assert.deepEqual(summary.cell, expected.cell);
    assert.deepEqual(summary.metadata.size, expected.metadata.size);
    assert.deepEqual(summary.metadata.yarnParameters, expected.metadata.yarnParameters);
    assert.match(summary.metadata.template.crossingOrder.secondDifferenceLength, /h_j = \(L0_\(j-1\) \+ L0_j\) \/ 2/);
    assert.deepEqual(summary.metadata.template.crossingOrder.counts,
      { interlock: 128, hierarchy: count - 128, total: count });
    const qp = summary.metadata.template.crossingOrder.qp;
    assert.equal(qp.activeConstraints, 120);
    assert.ok(Number.isFinite(qp.minimumSlackMm) && qp.minimumSlackMm >= -1e-9);
    assert.ok(Number.isFinite(qp.kktResidual) && qp.kktResidual <= 1e-10);
    assert.equal(summary.report.parameters.kb, 2e-3);
    assert.equal(summary.report.parameters.kx, 100);
    assert.equal(summary.report.parameters.lengthAllowance, 1.1);
    assert.equal(summary.report.crossingTracking.maxFlips, 0);
    assert.ok(summary.report.crossingTracking.finalVerification.pass);
    assert.ok(geometryReviewAccepted(summary), `${name}: committed high-kb evidence must meet hard requirements`);
    assert.ok(summary.report.iterations > 0 && summary.report.iterations <= 8000);
    assert.ok(summary.report.trace.length > 1);
    assert.ok(summary.report.trace.every(row => row.crossingFlips === 0 && row.maxCrossingFlips === 0));
    assert.ok([summary.report.final.rhoMin, summary.report.final.maxSegmentStrain,
      summary.report.crossingTracking.minGapRatio, summary.checks.thicknessMm].every(Number.isFinite));
    assert.equal(summary.checks.currentIntent.interlocks.pairCount, 32);
    assert.equal(summary.images.length, 4);
    assert.ok(summary.images.every(image => image.seam.passed));
  }
  console.log('(e) committed high-kb evidence and mandatory no-flip/final-enumeration gates passed');
  console.log(`(b)-(h) default-kb acceptance and exact SOP output determinism passed; ${((performance.now() - started) / 1000).toFixed(2)} s total`);
}

if (isMainThread) await validateGeometry();
else parentPort.postMessage(buildStructureGeometry(workerData));
