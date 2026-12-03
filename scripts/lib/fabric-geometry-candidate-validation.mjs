/** FT-2b §5(m): record the real solver, then verify every removed pair independently. */
import assert from 'node:assert/strict';
import { closestSegmentPoints } from '../../src/fabricGeometry/segmentContact.js';
import { intersectXYSegments } from '../../src/fabricGeometry/crossingTracking.js';
import { oldSegmentContactCandidates, oldCrossingCandidates } from './fabric-geometry-frozen-candidates.mjs';
import { orderedDifference } from './fabric-geometry-performance-units.mjs';

export const candidateRefreshSteps = [0, 10, 5000, 7990];
const wanted = step => candidateRefreshSteps.some(start => step >= start && step <= start + 10);
const select = (value, keys) => Object.fromEntries(keys.map(key => [key, value[key]]));

/** Install inside the worker; callback functions themselves are never worker data. */
export function captureCandidateWindows() {
  const attempts = [];
  const onStep = state => {
    if (!wanted(state.step)) return;
    let attempt = attempts.find(item => item.attempt === state.attempt);
    if (!attempt) {
      attempt = { attempt: state.attempt, parameters: { ...state.parameters }, states: [],
        contactContext: select(state.contactContext, ['W', 'H', 'count', 'next', 'nextX', 'radius',
          'maxDiameter', 'yarnIndex', 'rest', 'material', 'totals', 'localExclusion']),
        crossingContext: select(state.crossingContext, ['W', 'H', 'count', 'next', 'nextX', 'radius',
          'yarns', 'yarnIndex', 'materialMidpoint', 'materialTotal', 'legacyPointContact']) };
      attempts.push(attempt);
    }
    attempt.states.push({ step: state.step, positions: state.positions.slice(),
      ...(candidateRefreshSteps.includes(state.step) ? {
        contactPairs: state.contactPairs.slice(), crossingPairs: state.crossingPairs.slice() } : {}) });
  };
  return { attempts, onStep };
}

function endpoints(ctx, positions, a, b, p, q, points) {
  const an = ctx.next[a], bn = ctx.next[b];
  for (let k = 0; k < 3; k++) {
    const shift = k === 0 ? p * ctx.W : k === 1 ? q * ctx.H : 0;
    points[0][k] = positions[3 * a + k];
    points[1][k] = positions[3 * an + k] + (k === 0 ? ctx.nextX[a] : 0);
    points[2][k] = positions[3 * b + k] + shift;
    points[3][k] = positions[3 * bn + k] + (k === 0 ? ctx.nextX[b] : 0) + shift;
  }
}

export function verifyCandidateWindows(attempts, expectedAttempts) {
  assert.ok(attempts.length > 0, 'reference main observer must capture candidate windows');
  assert.equal(attempts.length, expectedAttempts, 'every relaxation attempt is retained');
  const reports = [], points = Array.from({ length: 4 }, () => [0, 0, 0]);
  for (const attempt of attempts) {
    const states = new Map(attempt.states.map(state => [state.step, state]));
    for (const start of candidateRefreshSteps) {
      const initial = states.get(start), label = `attempt ${attempt.attempt}, refresh ${start}`;
      assert.ok(initial, `${label}: refresh state is required`);
      const contacts = orderedDifference(oldSegmentContactCandidates(attempt.contactContext, initial.positions,
        attempt.parameters.stepCap), initial.contactPairs);
      const crossings = orderedDifference(oldCrossingCandidates(attempt.crossingContext, initial.positions,
        attempt.parameters.stepCap), initial.crossingPairs);
      let contactChecks = 0, crossingChecks = 0;
      for (let step = start + 1; step <= start + 10; step++) {
        const state = states.get(step);
        assert.ok(state, `${label}: subsequent step ${step} is required`);
        for (let j = 0; j < contacts.length; j += 4) {
          const a = contacts[j], b = contacts[j + 1];
          endpoints(attempt.contactContext, state.positions, a, b, contacts[j + 2], contacts[j + 3], points);
          const distance = closestSegmentPoints(...points).distance;
          const radius = attempt.contactContext.radius[a] + attempt.contactContext.radius[b];
          if (!(distance >= radius)) assert.fail(`${label}, step ${step}: removed contact ${Array.from(contacts.slice(j, j + 4))}, distance ${distance} < radius ${radius}`);
          contactChecks++;
        }
        for (let j = 0; j < crossings.length; j += 4) {
          endpoints(attempt.crossingContext, state.positions, crossings[j], crossings[j + 1], crossings[j + 2], crossings[j + 3], points);
          if (intersectXYSegments(...points) !== null) assert.fail(
            `${label}, step ${step}: removed crossing ${Array.from(crossings.slice(j, j + 4))}`);
          crossingChecks++;
        }
      }
      reports.push({ attempt: attempt.attempt, refresh: start, steps: 10,
        removedContacts: contacts.length / 4, removedCrossings: crossings.length / 4, contactChecks, crossingChecks });
    }
  }
  return reports;
}
