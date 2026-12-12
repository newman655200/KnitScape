import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { buildStructureGeometry, prepareStructureInput, buildTemplateCenterlines } from '../src/fabricGeometry/index.js';
import {
  checkTemplateIntent, checkInterlockSignatures, checkPeriodicity, checkSymmetry,
  intersectXYSegments, thicknessReport,
} from '../src/fabricGeometry/geometryChecks.js';
import {
  evaluateGeometryEnergy, evaluateGeometryContacts, evaluateGeometryStability,
  evaluateGeometryStepSizes, relaxGeometry,
} from '../src/fabricGeometry/relaxGeometry.js';
import { closestSegmentPoints, segmentContactEnergy } from '../src/fabricGeometry/segmentContact.js';
import { explainCrossingEvents } from '../src/fabricGeometry/crossingEvents.js';
import { geometryJson, geometryArtifacts, geometryReviewArtifacts, geometryReviewAccepted } from './run-fabric-geometry-review.mjs';
import { readGeometryProject, sopGeometryParameters, referenceGeometrySize, allKGeometryInput } from './lib/fabric-geometry-review.mjs';

import {
  matchCrossings, createCrossingContext, enumerateCrossings, crossingCandidates,
  crossingEnergy, verifyFinalCrossings,
} from '../src/fabricGeometry/crossingTracking.js';
import { validatePerformanceUnits } from './lib/fabric-geometry-performance-units.mjs';
import { verifyGeometryBaseline } from './lib/fabric-geometry-baseline.mjs';
import { captureCandidateWindows, verifyCandidateWindows } from './lib/fabric-geometry-candidate-validation.mjs';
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

function validateSegmentContactUnits() {
  const fixtures = [
    { name: 'skew interior', points: [[-1, 0, 0], [1, 0, 0], [0, -1, 0.3], [0.5, 1, 0.3]],
      distance: 0.3, s: 0.625, t: 0.5 },
    { name: 'parallel overlapping projection', points: [[0, 0, 0], [2, 0, 0], [-1, 0.4, 0], [1, 0.4, 0]],
      distance: 0.4, s: 0, t: 0.5 },
    { name: 'endpoint to endpoint', points: [[0, 0, 0], [1, 0, 0], [2, 1, 0], [2, 2, 0]],
      distance: Math.SQRT2, s: 1, t: 0 },
    { name: 'endpoint to interior', points: [[0, 0, 0], [1, 0, 0], [2, -1, 0], [2, 1, 0]],
      distance: 1, s: 1, t: 0.5 },
  ];
  for (const sample of fixtures) {
    const closest = closestSegmentPoints(...sample.points);
    for (const key of ['distance', 's', 't']) assert.ok(Math.abs(closest[key] - sample[key]) <= 1e-12,
      `${sample.name}: ${key} expected ${sample[key]}, received ${closest[key]}`);
  }
  // A skew contact with an interior closest point has a smooth envelope;
  // differentiate all four endpoints, including the closest-point motion.
  const points = fixtures[0].points, analytical = segmentContactEnergy(...points, 0.5, 4);
  assert.ok(analytical.energy > 0);
  const numerical = [];
  for (let endpoint = 0; endpoint < 4; endpoint++) for (let axis = 0; axis < 3; axis++) {
    const plus = structuredClone(points), minus = structuredClone(points), epsilon = 1e-6;
    plus[endpoint][axis] += epsilon; minus[endpoint][axis] -= epsilon;
    numerical.push((segmentContactEnergy(...plus, 0.5, 4).energy -
      segmentContactEnergy(...minus, 0.5, 4).energy) / (2 * epsilon));
  }
  const gradient = analytical.gradient.flat();
  const relativeError = Math.hypot(...numerical.map((value, index) => value - gradient[index])) /
    Math.max(Math.hypot(...numerical), Math.hypot(...gradient));
  assert.ok(relativeError <= 1e-6, `contact gradient relative error ${relativeError}`);
  console.log(`(k) segment distances and four-endpoint contact gradient passed; relative error=${relativeError}`);
}

async function validateGeometry() {
  const started = performance.now();
  validateSegmentContactUnits();
  validatePerformanceUnits();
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
  const looseTemplate = buildTemplateCenterlines(prepareStructureInput({...input,size:referenceGeometrySize(true)}));
  checkDesign(looseTemplate, {interlock:128,hierarchy:40,total:168}, 32);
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

  // Geometric disappearance fixture: translate a V vertically until its two
  // crossings with a straight yarn merge and disappear. A tilted V passes
  // through the straight yarn; a uniformly lower V is a legitimate pair.
  const eventUnitControls = [];
  for (const oppositeSigma of [true, false]) {
    const makeV = shift => fixture([[-1, 0, 0], [1, 0, 0]],
      [[-1, 1 + shift, -0.1],
        [0, -0.5 + shift, oppositeSigma ? 0 : -0.1],
        [1, 1 + shift, oppositeSigma ? 0.1 : -0.1]]);
    const initialGeometry = makeV(0), context = createCrossingContext(initialGeometry);
    const initial = matchCrossings([], hits(initialGeometry), context, 0);
    assert.equal(initial.crossings.length, 2);
    assert.equal(new Set(initial.crossings.map(crossing => crossing.sigma)).size, oppositeSigma ? 2 : 1);
    const final = matchCrossings(initial.crossings, hits(makeV(0.6)), context, 1);
    assert.equal(final.crossings.length, 0);
    assert.equal(final.deaths, 2);
    const explanation = explainCrossingEvents([...initial.birthEvents, ...final.deathEvents]);
    assert.equal(explanation.deaths.unexplainedCount, oppositeSigma ? 2 : 0);
    assert.equal(explanation.deaths.pairedEvents, oppositeSigma ? 0 : 2);
    eventUnitControls.push({ fixture: oppositeSigma ? 'tilted-V-opposite-sigma' : 'lower-V-same-sigma', explanation });
  }
  console.log('§4 actual straight/V disappearance controls passed: opposite sigma 2 unexplained; same sigma 0');

  // A single ten-step pass would match 4 to 5 across steps, leaving 2 and 7
  // outside the three-point material window. Each step has its own valid pair.
  const interleaved = [[13, 4], [16, 5], [13, 2], [16, 7]].map(([step, s], id) => ({
    kind: 'death', key: '1:3:0', sigma: 1, id, step, sA: s, sB: s, nA: 48, nB: 48,
  }));
  const { deaths } = explainCrossingEvents(interleaved);
  assert.equal(deaths.unexplainedCount, 0);
  assert.deepEqual(deaths.pairs.map(pair => pair.ids), [[0, 2], [1, 3]]);
  console.log('FT-3-3 same-step priority: two interleaved disappearance pairs explained');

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

  // The local-thickness quantiles exclude empty cells and fold lattice images.
  const thicknessFixture = { cell: { W: 2, H: 2, m: 2, n: 2 }, yarns: [{
    diameterMm: 0.2, points: Array.from({ length: 8 }, (_, index) => {
      const x = (index % 4 + 0.5) / 2, y = Math.floor(index / 4) + 0.5;
      return [[x, y, 0], [x, y, index / 10]];
    }).flat(),
  }] };
  const local = thicknessReport(thicknessFixture);
  assert.deepEqual(local.local.grid, { columns: 4, rows: 2 });
  assert.equal(local.local.occupiedCellCount, 8);
  assert.equal(local.local.emptyCellCount, 0);
  for (const [key, expected] of [['medianMm', 0.55], ['p90Mm', 0.83], ['maxMm', 0.9]]) {
    assert.ok(Math.abs(local.local[key] - expected) < 1e-14, `local thickness ${key}`);
  }
  const folded = structuredClone(thicknessFixture);
  folded.yarns[0].points.push([2.25, 2.5, 0]);
  assert.deepEqual(thicknessReport(folded), local, 'periodic images share the same thickness cell');
  const separated = structuredClone(thicknessFixture);
  separated.yarns[0].points[0][2] += 5;
  separated.yarns[0].points[1][2] += 5;
  assert.deepEqual(thicknessReport(separated).local, local.local, 'local span does not include inter-cell z offsets');
  assert.equal(thicknessReport(separated).peakMm, 5.2);
  const sparse = { ...thicknessFixture, yarns: [{ diameterMm: 0.2, points: [[0.25, 0.5, 0]] }] };
  assert.equal(thicknessReport(sparse).local.emptyCellCount, 7);
  assert.equal(thicknessReport(sparse).local.medianMm, 0.2);
  const nearCellBoundary = { cell: { W: 2, H: 2, m: 1, n: 1 }, yarns: [{
    diameterMm: 0.2, points: [[0.9999999999999999, 0.5, 0], [0.5, 0.5, 1], [1.5, 0.5, 2]],
  }] };
  assert.equal(thicknessReport(nearCellBoundary).local.medianMm, 0.7,
    'positive modulo must not round a point into the neighboring thickness cell');

  // Independently assemble the prescribed G_i on the 1x1 template, including
  // outgoing bending weights and the mirror-orbit maximum before inversion.
  const pointSteps = evaluateGeometryStepSizes(smallTemplate, { kb: 2e-3 });
  const smallPoints = smallTemplate.yarns[0].points, count = smallPoints.length;
  const lengths = smallPoints.map((point, index) => {
    const next = smallPoints[(index + 1) % count];
    return Math.hypot(next[0] + (index + 1 === count ? smallTemplate.cell.W : 0) - point[0],
      next[1] - point[1], next[2] - point[2]);
  });
  const bound = lengths.map((length, index) => 104 + 4 / (1.1 * length) +
    4 / (1.1 * lengths[(index + count - 1) % count]));
  lengths.forEach((length, index) => {
    const scale = 2e-3 / (length * length);
    bound[(index + count - 1) % count] += 8 * scale;
    bound[index] += 16 * scale;
    bound[(index + 1) % count] += 8 * scale;
  });
  for (let index = 0; index < count; index++) {
    const expectedG = Math.max(bound[index], bound[(count - index) % count]);
    assert.ok(Math.abs(pointSteps.stiffnessByYarn[0][index] - expectedG) < 1e-10);
    assert.ok(Math.abs(pointSteps.etaByYarn[0][index] - Math.min(0.002, 1 / expectedG)) < 1e-15);
  }
  const oneStep = relaxGeometry(smallTemplate, { maxIterations: 1 });
  assert.equal(oneStep.report.parameters.kb, 2e-3, 'main bending stiffness is the default');
  let measuredDisplacement = 0;
  oneStep.yarns.forEach((yarn, yi) => yarn.points.forEach((point, index) => point.forEach((value, axis) => {
    measuredDisplacement = Math.max(measuredDisplacement, Math.abs(value - smallTemplate.yarns[yi].points[index][axis]));
  })));
  assert.equal(oneStep.report.final.maxPointDisplacementMm, measuredDisplacement,
    'last displacement is measured after both symmetry projections');
  console.log('(h) local thickness quantiles and (j) point-step formula/projection displacement passed');

  const cases = [
    { id: 'reference-kb-0.002', template, args: input, kb: 2e-3 },
    { id: 'reference-kb-0.0002', template, args: { ...input, options: { kb: 2e-4 } }, kb: 2e-4 },
    { id: 'loose-kb-0.002', template: looseTemplate,
      args: { ...input, size: referenceGeometrySize(true) }, kb: 2e-3 },
    { id: 'loose-kb-0.0002', template: looseTemplate,
      args: { ...input, size: referenceGeometrySize(true), options: { kb: 2e-4 } }, kb: 2e-4 },
    { id: 'all-k-kb-0.002', template: smallTemplate, args: allKGeometryInput(), kb: 2e-3 },
    { id: 'all-k-kb-0.0002', template: smallTemplate,
      args: { ...allKGeometryInput(), options: { kb: 2e-4 } }, kb: 2e-4 },
  ];
  for (const item of cases) {
    const steps = evaluateGeometryStepSizes(item.template, { kb: item.kb });
    const spectrum = evaluateGeometryStability(item.template, { kb: item.kb });
    item.stability = spectrum;
    assert.ok(Number.isFinite(spectrum.scaledLambdaMax) && spectrum.scaledLambdaMax <= 1,
      `${item.id}: scaled Hessian maximum ${spectrum.scaledLambdaMax} exceeds 1`);
    assert.ok(Number.isFinite(spectrum.unscaledLambdaMax));
    assert.ok(spectrum.yarns.every(yarn => ['scaled', 'unscaled'].every(kind =>
      Number.isFinite(yarn[kind].lambdaMax) && yarn[kind].iterations > 0 && yarn[kind].iterations <= 2000)));
    assert.equal(spectrum.yarns.length, item.template.yarns.length, 'stability includes main and plating yarns');
    const pointCount = item.template.yarns.reduce((sum, yarn) => sum + yarn.points.length, 0);
    assert.equal(steps.pointCount, pointCount);
    assert.ok(steps.minEta > 0 && steps.maxEta <= 0.002);
    if (item.id.startsWith('reference')) assert.ok(steps.reducedPointCount > 0);
    else {
      assert.equal(steps.reducedPointCount, 0, `${item.id}: no step shrinking`);
      assert.equal(spectrum.scaledLambdaMax, spectrum.unscaledLambdaMax);
    }
    const { m, n } = item.template.cell;
    item.template.yarns.forEach((yarn, yi) => {
      for (const element of item.template.symmetryGroup) {
        const other = item.template.yarns.findIndex(partner => partner.feed === (yarn.feed + element.deltaFeed) % n && partner.role === yarn.role);
        steps.etaByYarn[yi].forEach((eta, index) => {
          const shifted = (index + element.deltaNeedle * yarn.points.length / m) % yarn.points.length;
          assert.equal(eta, steps.etaByYarn[other][shifted], 'step size is constant on a translation orbit');
        });
      }
      if (m === 1 && n === 1) steps.etaByYarn[yi].forEach((eta, index) => {
        assert.equal(eta, steps.etaByYarn[yi][(yarn.points.length - index) % yarn.points.length], 'mirror step sizes');
      });
    });
    console.log(`(j) ${item.id}: shrunk=${steps.reducedPointCount}, minEta=${steps.minEta}, scaled=${spectrum.scaledLambdaMax}, unscaled=${spectrum.unscaledLambdaMax}`);
  }
  assert.ok(cases[0].stability.unscaledLambdaMax > 2, 'uniform-step negative control must detect the reference main-band instability');

  if (process.argv.includes('--units-only')) {
    console.log('FT-1d unit checks passed; full relaxation cases were not requested.');
    return;
  }

  const outputDirectory = process.env.KNITSCAPE_GEOMETRY_VALIDATION_OUT;
  if (outputDirectory) {
    await mkdir(path.resolve(outputDirectory), { recursive: true });
    await writeFile(path.join(path.resolve(outputDirectory), 'event-unit-controls.json'), geometryJson(eventUnitControls));
  }
  async function runAccepted(item) {
    const start = performance.now();
    const captureCandidates = item.id === 'reference-kb-0.002';
    const { result, calculationMilliseconds, candidateWindows } = await solveInWorker({ ...item.args, captureCandidates });
    const renderStarted = performance.now();
    const artifacts = await geometryReviewArtifacts(result, { includeTemplateImages: !item.id.startsWith('all-k') });
    const renderMilliseconds = performance.now() - renderStarted;
    const summaryBytes = Buffer.from(geometryJson(artifacts.summary));
    const centerlineBytes = Buffer.from(geometryJson(artifacts.centerlines));
    const baselineId = item.id === 'determinism/reference-repeat' ? 'reference-kb-0.002' : item.id;
    console.log('(l)', geometryJson(verifyGeometryBaseline(baselineId, result, summaryBytes)));
    if (captureCandidates) {
      const candidateReport = verifyCandidateWindows(candidateWindows, result.report.attempts.length);
      console.log('(m)', geometryJson(candidateReport));
      if (outputDirectory) await writeFile(path.join(path.resolve(outputDirectory), 'candidate-window-verification.json'), geometryJson(candidateReport));
    }
    const timing = { calculationMilliseconds, renderMilliseconds,
      totalMilliseconds: performance.now() - start, node: process.version, platform: process.platform };
    if (outputDirectory) {
      const directory = path.join(path.resolve(outputDirectory), item.id);
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, 'summary.json'), summaryBytes);
      await writeFile(path.join(directory, 'centerlines.json'), centerlineBytes);
      for (const png of artifacts.pngs) await writeFile(path.join(directory, png.file), png.data);
      await writeFile(path.join(directory, 'timing.json'), geometryJson(timing));
    }
    const { checks, report } = result;
    assert.equal(report.parameters.kb, item.kb);
    assert.equal(report.stopCondition, null, `${item.id}: stop condition ${report.stopCondition}`);
    assert.equal(report.method, 'simultaneous');
    assert.ok(checks.pass, `${item.id}: ${JSON.stringify({ separation: checks.separation,
      strain: checks.strain, lastStep: checks.lastStepDisplacement,
      material: checks.currentIntent.interlocks.failures, tracking: checks.crossingTracking })}`);
    assert.equal(report.crossingTracking.maxFlips, 0);
    assert.ok(report.crossingTracking.finalVerification.pass, 'full final crossing enumeration agrees');
    assert.equal(report.crossingTracking.eventExplanation.births.unexplainedCount, 0,
      `${item.id}: unexplained births`);
    assert.equal(report.crossingTracking.eventExplanation.deaths.unexplainedCount, 0,
      `${item.id}: unexplained deaths`);
    assert.equal(report.contactModel, 'segment-segment');
    assert.ok(Number.isFinite(report.final.maxPointDisplacementMm) && report.final.maxPointDisplacementMm <= 1e-4,
      `${item.id}: final component displacement and location ${JSON.stringify(report.final)}`);
    assert.ok(report.final.lastDisplacementLocation.yarnId);
    assert.ok(Number.isInteger(report.final.lastDisplacementLocation.pointIndex));
    assert.ok(Number.isFinite(report.stability.scaledLambdaMax) && report.stability.scaledLambdaMax <= 1);
    assert.ok(geometryReviewAccepted(result), `${item.id}: review command acceptance`);
    if (item.kb === 2e-3) {
      assert.ok(report.segmentContacts.relaxed.rhoSeg >= 0.90, `${item.id}: segment separation`);
      assert.ok(report.segmentContacts.relaxed.rhoOwn >= 0.90, `${item.id}: own-plating segment separation`);
      assert.ok(checks.strain.maxSegmentStrain <= 0.08);
      assert.equal(checks.strain.maximumStrain, 0.08);
      assert.ok(checks.currentIntent.plating.backsideRatio >= 0.90);
    }
    assert.equal(checks.currentIntent.interlocks.pairCount, item.template.cell.m === 1 ? 1 : 32);
    assert.ok(result.yarns.every(yarn => yarn.points.flat().every(Number.isFinite)));
    assert.ok(report.trace.filter(row => row.iteration > 0).every(row => row.iteration % 500 === 0));
    assert.ok(checks.curvature.template.concat(checks.curvature.relaxed).every(row =>
      Number.isFinite(row.maxCurvaturePerMm) && Number.isFinite(row.p99CurvaturePerMm)));
    for (const stage of ['template', 'relaxed']) {
      const thickness = checks.thickness[stage];
      assert.ok([thickness.peakMm, thickness.local.medianMm, thickness.local.p90Mm, thickness.local.maxMm].every(Number.isFinite));
      assert.ok(thickness.local.medianMm <= thickness.local.p90Mm && thickness.local.p90Mm <= thickness.local.maxMm);
      assert.ok(thickness.local.maxMm <= thickness.peakMm + 1e-12);
      assert.deepEqual(thickness.local.grid, { columns: 2 * result.cell.m, rows: result.cell.n });
    }
    assert.equal(checks.thickness.relaxed.peakMm, checks.thicknessMm);
    assert.equal(checks.thickness.template.peakMm, checks.templateThicknessMm);
    assert.ok(artifacts.summary.images.every(image => image.seam.passed), `${item.id}: heightfield seams`);
    console.log(geometryJson({ case: item.id, pointStep: report.pointStep,
      stability: { scaled: report.stability.scaledLambdaMax, unscaled: report.stability.unscaledLambdaMax },
      iterations: report.iterations, timing, rhoMin: report.final.rhoMin,
      maxSegmentStrain: report.final.maxSegmentStrain, strainLocation: checks.strain.location,
      lastDisplacementMm: report.final.maxPointDisplacementMm, lastDisplacementLocation: report.final.lastDisplacementLocation,
      contactModel: report.contactModel, segmentContacts: report.segmentContacts,
      crossingTracking: report.crossingTracking,
      identitySignatures: report.crossingTracking.identitySignatures,
      intervalSignatures: checks.currentIntent.interlocks.pairs.map(pair => pair.signature),
      thickness: checks.thickness, mainYarnLengths: checks.lengths.filter(row => row.role === 'main'),
      maxCurvaturePerMm: Math.max(...checks.curvature.relaxed.map(row => row.maxCurvaturePerMm)) }));
    return { result, summaryBytes, centerlineBytes };
  }

  async function runNegativeControl(item) {
    const { result, calculationMilliseconds } = await solveInWorker(item.args);
    const artifacts = geometryArtifacts(result);
    // Save evidence before assertions so an invalid negative control remains
    // reviewable under the task's stop condition.
    if (outputDirectory) {
      const directory = path.join(path.resolve(outputDirectory), item.id);
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, 'summary.json'), geometryJson(artifacts.summary));
      await writeFile(path.join(directory, 'centerlines.json'), geometryJson(artifacts.centerlines));
      await writeFile(path.join(directory, 'timing.json'), geometryJson({ calculationMilliseconds,
        node: process.version, platform: process.platform }));
    }
    const { report } = result;
    if (item.control === 'boundary') {
      const events = report.crossingTracking.eventExplanation;
      assert.ok(events.births.unexplainedCount + events.deaths.unexplainedCount > 0,
        '§4 disabling boundary matching must create unexplained events');
      assert.equal(geometryReviewAccepted(result), false);
      console.log(geometryJson({ negativeControl: item.id, calculationMilliseconds,
        unexplainedBirths: events.births.unexplainedCount,
        unexplainedDeaths: events.deaths.unexplainedCount,
        identitySignatures: report.crossingTracking.identitySignatures }));
    } else {
      const baseline = JSON.parse(await readFile(new URL(
        '../docs/archive/ft1c-stable-step-2026-12-01/reference-kb-0.002/summary.json', import.meta.url), 'utf8'));
      for (const key of ['rhoMin', 'maxSegmentStrain', 'maxPointDisplacementMm']) {
        assert.equal(report.final[key], baseline.report.final[key], `§5k FT-1c point-contact bitwise ${key}`);
      }
      assert.equal(report.contactModel, 'legacy-point-point');
      assert.ok(report.segmentContacts.relaxed.rhoSeg < 0.80, '§5k old point-contact misses segment interpenetration');
      assert.ok(report.segmentContacts.relaxed.rhoOwn < 0.80, '§5k old point-contact misses own-plating interpenetration');
      console.log(geometryJson({ negativeControl: item.id, calculationMilliseconds,
        bitwiseFT1c: true, final: report.final, segmentContacts: report.segmentContacts }));
    }
    return { result };
  }

  // Three independent JS heaps at a time; every case runs once, plus the main
  // reference repeat and two explicitly internal negative-control modes.
  const jobs = [cases[0], { ...cases[0], id: 'determinism/reference-repeat' }, ...cases.slice(1),
    { id: 'negative-controls/no-boundary-matching', control: 'boundary',
      args: { ...input, options: { kb: 2e-3, disableBoundaryMatching: true } } },
    { id: 'negative-controls/legacy-point-contact', control: 'legacy',
      args: { ...input, options: { kb: 2e-3, legacyPointContact: true } } },
  ];
  const completed = [];
  for (let offset = 0; offset < jobs.length; offset += 3) {
    completed.push(...await Promise.all(jobs.slice(offset, offset + 3).map(item =>
      item.control ? runNegativeControl(item) : runAccepted(item))));
  }
  const [first, second] = completed;
  assert.ok(first.summaryBytes.equals(second.summaryBytes), 'main-band SOP summary.json byte determinism including images');
  assert.ok(first.centerlineBytes.equals(second.centerlineBytes), 'main-band SOP centerlines.json byte determinism');
  assert.deepEqual(first.result.symmetryGroup, group);
  assert.equal(geometryJson(input), originalInput);

  // Both bands reject tracking, stability, and last-step failures. Only the
  // main band applies segment separation, strain and plating. Identity and
  // interval signatures are reports and never acceptance gates.
  for (const sample of [first.result, completed[2].result]) {
    const reject = changes => assert.equal(geometryReviewAccepted({ ...sample,
      report: { ...sample.report, ...changes } }), false);
    reject({ stopCondition: 'failed' });
    reject({ crossingTracking: { ...sample.report.crossingTracking, maxFlips: 1 } });
    reject({ crossingTracking: { ...sample.report.crossingTracking, finalVerification: { pass: false } } });
    for (const type of ['births', 'deaths']) reject({ crossingTracking: {
      ...sample.report.crossingTracking, eventExplanation: {
        ...sample.report.crossingTracking.eventExplanation,
        [type]: { ...sample.report.crossingTracking.eventExplanation[type], unexplainedCount: 1 },
      },
    } });
    reject({ final: { ...sample.report.final, maxPointDisplacementMm: 1.01e-4 } });
    reject({ stability: { ...sample.report.stability, scaledLambdaMax: 1.01 } });
    assert.equal(geometryReviewAccepted({ ...sample, checks: { ...sample.checks, pass: false } }), false);
  }
  if (outputDirectory) await writeFile(path.join(path.resolve(outputDirectory), 'determinism.json'), geometryJson({
    case: cases[0].id, summaryBytesEqual: true, centerlineBytesEqual: true,
    referenceRepeat: 'determinism/reference-repeat', liveCases: cases.map(item => item.id),
  }));
  console.log(`(a)-(m) all six live groups, main-band determinism, event explanation and distance/gradient controls, boundary negative control and FT-1c exact legacy control passed; ${((performance.now() - started) / 1000).toFixed(2)} s total`);
}

if (isMainThread) await validateGeometry();
else {
  const started = performance.now();
  const capture = workerData.captureCandidates ? captureCandidateWindows() : null;
  const result = buildStructureGeometry({ ...workerData,
    options: { ...workerData.options, ...(capture ? { onStep: capture.onStep } : {}) } });
  parentPort.postMessage({ result, calculationMilliseconds: performance.now() - started,
    ...(capture ? { candidateWindows: capture.attempts } : {}) });
}
