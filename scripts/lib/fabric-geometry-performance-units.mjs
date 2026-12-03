import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { segmentContactCandidates, evaluateSegmentContactPairs } from '../../src/fabricGeometry/segmentContact.js';
import { crossingCandidates, createCrossingContext, enumerateCrossings } from '../../src/fabricGeometry/crossingTracking.js';
import { oldSegmentContactCandidates, oldCrossingCandidates } from './fabric-geometry-frozen-candidates.mjs';
import { buildStructureGeometry } from '../../src/fabricGeometry/index.js';
import { allKGeometryInput } from './fabric-geometry-review.mjs';
import { midpointGrid } from '../../src/fabricGeometry/segmentScratch.js';

export function orderedDifference(oldPairs, newPairs) {
  const omitted = [];
  let cursor = 0;
  for (let i = 0; i < oldPairs.length; i += 4) {
    if (cursor < newPairs.length && oldPairs[i] === newPairs[cursor] && oldPairs[i + 1] === newPairs[cursor + 1] &&
        oldPairs[i + 2] === newPairs[cursor + 2] && oldPairs[i + 3] === newPairs[cursor + 3]) cursor += 4;
    else omitted.push(oldPairs[i], oldPairs[i + 1], oldPairs[i + 2], oldPairs[i + 3]);
  }
  assert.equal(cursor, newPairs.length, 'new candidate list must be an ordered subset of frozen old list');
  return Int32Array.from(omitted);
}

export function validatePerformanceUnits() {
  const points = [[-5, -2, 0], [5, -2, 0], [20, -2, 0], [20.01, -2, 0], [21, -2, 0], [21.01, -2, 0]];
  const positions = Float64Array.from(points.flat());
  const ctx = { W: 100, H: 100, count: 6, next: [1, 0, 3, 2, 5, 4], nextX: new Float64Array(6),
    radius: new Float64Array(6).fill(0.1), maxDiameter: 0.2, yarnIndex: [0, 1, 2, 3, 4, 5],
    rest: new Float64Array(6), material: new Float64Array(6), totals: new Float64Array(6), localExclusion: new Float64Array(6) };
  const old = oldSegmentContactCandidates(ctx, positions, 0.002);
  const pairs = segmentContactCandidates(ctx, positions, 0.002);
  assert.ok(orderedDifference(old, pairs).length > 0, 'pair-specific contact bound removes separated short segments');
  const gradient = new Float64Array(positions.length), culledGradient = new Float64Array(positions.length);
  const direct = evaluateSegmentContactPairs(ctx, positions, old, 4, gradient);
  const culled = evaluateSegmentContactPairs(ctx, positions, pairs, 4, culledGradient, 1);
  assert.deepEqual(culledGradient, gradient, 'remaining contact gradient accumulation is bitwise identical');
  for (const key of ['energy', 'pairsBelow095', 'overlapPairs', 'rhoMin']) assert.equal(culled[key], direct[key]);
  evaluateSegmentContactPairs(ctx, positions, old, 4, null, 1);
  assert.ok(ctx.closestCalls < old.length / 4, 'per-step cull skips closest-point arithmetic');
  const distant = Int32Array.from([2, 4, 0, 0]);
  assert.ok(evaluateSegmentContactPairs(ctx, positions, distant, 4).rhoMin > 1, 'public default preserves exact nonoverlap rho minimum');
  const extended = segmentContactCandidates(ctx, positions, 0.002, 6);
  assert.ok(extended.length > pairs.length, 'target rho above one extends the pair bound');
  assert.equal(evaluateSegmentContactPairs(ctx, positions, distant, 4, null, 6).rhoMin,
    evaluateSegmentContactPairs(ctx, positions, distant, 4).rhoMin, 'extended stopping cutoff retains nonoverlap minima');
  const template = { cell: { W: 100, H: 100 }, yarns: points.filter((_, i) => i % 2 === 0).map((_, i) => ({
    points: points.slice(2 * i, 2 * i + 2), diameterMm: 0.2, mainRadiusMm: 0.1, feed: i, role: 'main' })) };
  const crossCtx = createCrossingContext(template);
  // Keep test segments local; production templates wrap their final segment by W.
  crossCtx.nextX.fill(0);
  assert.ok(orderedDifference(oldCrossingCandidates(crossCtx, positions, 0.002),
    crossingCandidates(crossCtx, positions, 0.002)).length > 0, 'pair-specific XY bound removes separated short segments');
  const crossingPositions = positions.slice();
  crossingPositions.set([0, -3, 0.1, 0, -1, 0.1], 6);
  const fullCrossings = enumerateCrossings(crossCtx, crossingPositions);
  assert.ok(fullCrossings.length > 0, 'crossing control contains real transverse intersections');
  assert.deepEqual(enumerateCrossings(crossCtx, crossingPositions,
    crossingCandidates(crossCtx, crossingPositions, 0.002)), fullCrossings,
  'tight crossing candidates retain every actual transverse intersection and its ordering');
  for (const shift of [-1000, -0.01, 0, 1000]) {
    const translated = positions.map((v, i) => v + (i % 3 === 0 ? shift : i % 3 === 1 ? -shift : 0));
    orderedDifference(oldSegmentContactCandidates(ctx, translated, 0.002), segmentContactCandidates(ctx, translated, 0.002));
    orderedDifference(oldCrossingCandidates(crossCtx, translated, 0.002), crossingCandidates(crossCtx, translated, 0.002));
  }
  const gridPoints = Float64Array.from([-3, -2, -1, 2, 4, 3, -3, 4, 3, 2, -2, -1]);
  const grid = midpointGrid(gridPoints, 4, 1, 3), seen = new Set();
  for (let x = grid.low[0]; x <= grid.high[0]; x++) for (let y = grid.low[1]; y <= grid.high[1]; y++) {
    for (let z = grid.low[2]; z <= grid.high[2]; z++) {
      const key = grid.key(x, y, z);
      assert.ok(Number.isSafeInteger(key));
      assert.ok(!seen.has(key), 'integer grid keys are collision-free over negative and positive occupied bounds');
      seen.add(key);
    }
  }
  assert.deepEqual([...grid.buckets.values()], [[0], [1], [2], [3]], 'bucket insertion order is unchanged');
  const large = 2 ** 53 - 4;
  const offsetGrid = midpointGrid(Float64Array.from([0, large, 0, 1, large + 2, 1]), 2, 1, 3);
  assert.notEqual(offsetGrid.key(1, large + 1, 0), offsetGrid.key(1, large + 2, 0),
    'small grid volumes stay collision-free under large absolute coordinate offsets');
  const events = [];
  const input = allKGeometryInput();
  const observed = buildStructureGeometry({ ...input, options: { maxIterations: 2, onStep: state => events.push({
    attempt: state.attempt, step: state.step, refreshed: state.refreshed,
    closestCalls: state.closestCalls, contactPairCount: state.contactPairs.length / 4,
    positions: state.positions.slice() }) } });
  const plain = buildStructureGeometry({ ...input, options: { maxIterations: 2 } });
  assert.deepEqual(observed, plain, 'observer leaves every deterministic result/report field unchanged');
  assert.deepEqual(events.map(({ attempt, step, refreshed }) => ({ attempt, step, refreshed })),
    [0, 1, 2].map(step => ({ attempt: 0, step, refreshed: step === 0 })));
  assert.ok(events.every(event => event.closestCalls <= event.contactPairCount));
  assert.notDeepEqual(events[0].positions, events[2].positions, 'observer sees post-energy projected positions');
  console.log('FT-2b focused units passed: ordered tight candidates, negative grid coordinates, per-step skip, bitwise gradients, rho cutoff.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) validatePerformanceUnits();
