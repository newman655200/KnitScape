import { applyCrossingOrderTemplate } from "./crossingOrderTemplate.js";

const SAMPLES_PER_NEEDLE = 48;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Invert existing graph references; no second K/T/M holding-state interpreter. */
function itemGeometryFromGraph(graph) {
  const result = new Map();
  for (const loop of graph.loops) {
    for (let index = 0; index < loop.passesThrough.length; index++) {
      const reference = loop.passesThrough[index];
      result.set(reference.itemId, {
        nextKnitFeed: loop.feed - reference.q * graph.n,
        nextKnitId: loop.id,
        nextKnitPeriod: -reference.q,
        heldItemId: loop.passesThrough[0].itemId,
        tuckOrder: reference.kind === "tuckArc" ? index - 1 : null,
      });
    }
  }
  return result;
}

function periodicAnchor(anchors, index, W) {
  const period = Math.floor(index / anchors.length);
  const point = anchors[index - period * anchors.length];
  return [point[0] + period * W, point[1], point[2]];
}

/** Centripetal Catmull–Rom, alpha=0.5, in cubic Hermite form. */
function splineSegment(anchors, index, W) {
  const p0 = periodicAnchor(anchors, index - 1, W), p1 = periodicAnchor(anchors, index, W);
  const p2 = periodicAnchor(anchors, index + 1, W), p3 = periodicAnchor(anchors, index + 2, W);
  const h0 = Math.sqrt(distance(p0, p1)), h1 = Math.sqrt(distance(p1, p2)), h2 = Math.sqrt(distance(p2, p3));
  if (!(h0 > 0 && h1 > 0 && h2 > 0)) throw new RangeError("Template anchors must be distinct along the periodic yarn.");
  const m1 = p1.map((_, k) => h1 * ((p1[k] - p0[k]) / h0 - (p2[k] - p0[k]) / (h0 + h1) + (p2[k] - p1[k]) / h1));
  const m2 = p2.map((_, k) => h1 * ((p2[k] - p1[k]) / h1 - (p3[k] - p1[k]) / (h1 + h2) + (p3[k] - p2[k]) / h2));
  return { p1, p2, m1, m2 };
}

function evaluate(segment, u) {
  const { p1, p2, m1, m2 } = segment;
  if (u === 0) return [...p1];
  if (u === 1) return [...p2];
  const u2 = u * u, u3 = u2 * u;
  return p1.map((value, k) => (2 * u3 - 3 * u2 + 1) * value + (u3 - 2 * u2 + u) * m1[k] +
    (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2[k]);
}

function createFeedAnchors(input, feed, itemGeometry) {
  const { cell: { w, c }, operations, graph } = input;
  const main = input.feeds[feed].yarns[0], plating = input.feeds[feed].yarns[1];
  const d = main.diameterMm, dp = plating?.diameterMm ?? 0;
  // FT-1 ruling §9.3: reserve the combined main/plating thickness at crossings.
  const a = 0.62 * (d + dp), e = 0.45 * c + 0.5 * d, delta = d + dp, y0 = feed * c;
  const anchors = [], anchorLabels = [], actions = [];
  for (const actionId of graph.yarns[feed].materialOrder) {
    const action = graph.actions[actionId], { needle, itemId, operation } = action;
    const xc = (needle + 0.5) * w, anchorStart = anchors.length;
    const geometry = itemGeometry.get(itemId);
    const yH = geometry ? geometry.nextKnitFeed * c + e : null;
    const push = (point, segment) => {
      anchors.push(point);
      anchorLabels.push({ needle, itemId, operation, segment, anchorSegment: anchors.length - 1 });
    };
    push([xc - 0.5 * w, y0, -0.2 * a], operation === "M" ? "float" : "sinker");
    if (operation === "K") {
      push([xc - 0.17 * w, y0 + e, a], "legLeft");
      push([xc - 0.34 * w, yH - 0.55 * e, -a], "head");
      push([xc - 0.18 * w, yH + 0.15 * c, -a], "head");
      push([xc + 0.18 * w, yH + 0.15 * c, -a], "head");
      push([xc + 0.34 * w, yH - 0.55 * e, -a], "legRight");
      push([xc + 0.17 * w, y0 + e, a], "sinker");
    } else if (operation === "T") {
      const zt = -a - delta * (geometry.tuckOrder + 1);
      push([xc - 0.30 * w, (y0 + yH) / 2, zt], "head");
      push([xc - 0.18 * w, yH + 0.10 * c, zt], "head");
      push([xc + 0.18 * w, yH + 0.10 * c, zt], "head");
      push([xc + 0.30 * w, (y0 + yH) / 2, zt], "sinker");
    } else {
      push([xc, y0, -a - delta], "float");
    }
    actions.push({ needle, itemId, operation: operations[feed][needle], startIndex: needle * SAMPLES_PER_NEEDLE,
      count: SAMPLES_PER_NEEDLE, anchorStart, anchorCount: anchors.length - anchorStart,
      ...(geometry ?? {}) });
  }
  return { anchors, anchorLabels, actions };
}

function resampleNeedles(anchors, anchorLabels, actions, W, denseSamplesPerSegment) {
  const segments = anchors.map((_, index) => splineSegment(anchors, index, W));
  const points = [], pointLabels = [];
  for (const action of actions) {
    // Each material section starts at its sinker and ends at the next sinker.
    // Global equal spacing would lose integer point correspondence when K and T
    // lengths differ; local equal spacing preserves the organization symmetry.
    const dense = [{ point: anchors[action.anchorStart], length: 0, parameter: action.anchorStart }];
    let length = 0;
    for (let offset = 0; offset < action.anchorCount; offset++) {
      const index = action.anchorStart + offset;
      for (let j = 1; j <= denseSamplesPerSegment; j++) {
        const u = j / denseSamplesPerSegment, point = evaluate(segments[index], u);
        length += distance(dense[dense.length - 1].point, point);
        dense.push({ point, length, parameter: index + u });
      }
    }
    let cursor = 1;
    for (let j = 0; j < SAMPLES_PER_NEEDLE; j++) {
      const target = length * j / SAMPLES_PER_NEEDLE;
      while (cursor < dense.length - 1 && dense[cursor].length < target) cursor++;
      const left = dense[cursor - 1], right = dense[cursor];
      const fraction = (target - left.length) / (right.length - left.length);
      const parameter = left.parameter + fraction * (right.parameter - left.parameter);
      const index = Math.min(anchors.length - 1, Math.floor(parameter)), u = parameter - index;
      points.push(evaluate(segments[index], u));
      pointLabels.push({ ...anchorLabels[index], u });
    }
  }
  return { points, pointLabels };
}

/**
 * Generate one periodic material curve for every feed assignment. points has
 * m*48 unique samples; the continuation endpoint is separate, so seam segments
 * are counted once and tangent/material indices wrap with x displacement +W.
 * Coordinates remain unwrapped; consumers apply the cell lattice to copies.
 */
export function buildTemplateCenterlines(input, options = {}) {
  const denseSamplesPerSegment = options.denseSamplesPerSegment ?? 128;
  if (!Number.isInteger(denseSamplesPerSegment) || denseSamplesPerSegment < 16) {
    throw new RangeError("denseSamplesPerSegment must be an integer >= 16.");
  }
  const itemGeometry = itemGeometryFromGraph(input.graph), yarns = [];
  for (const feed of input.feeds) {
    const source = createFeedAnchors(input, feed.feed, itemGeometry);
    const mainSamples = resampleNeedles(source.anchors, source.anchorLabels, source.actions, input.cell.W, denseSamplesPerSegment);
    for (const assignment of feed.yarns) {
      const zOffset = assignment.role === "plating" ? -(assignment.mainRadiusMm + assignment.diameterMm / 2) : 0;
      const points = mainSamples.points.map(point => [point[0], point[1], point[2] + zOffset]);
      yarns.push({ ...assignment, samplesPerNeedle: SAMPLES_PER_NEEDLE, points,
        periodicEndpoint: [points[0][0] + input.cell.W, points[0][1], points[0][2]],
        anchors: source.anchors.map(point => [point[0], point[1], point[2] + zOffset]),
        anchorLabels: source.anchorLabels.map(label => ({ ...label })),
        pointLabels: mainSamples.pointLabels.map(label => ({ ...label })),
        actions: source.actions.map(action => ({ ...action })),
      });
    }
  }
  return applyCrossingOrderTemplate({ cell: { ...input.cell }, yarns, operations: input.operations, graph: input.graph,
    symmetryGroup: input.symmetryGroup, metadata: { ...input.metadata, template: {
      constants: { aCombinedDiameter: 0.62, eCourse: 0.45, eDiameter: 0.5, lowerLegWale: 0.17,
        upperLegWale: 0.34, headWale: 0.18, headLiftCourse: 0.15, headShoulderE: 0.55,
        sinkerA: -0.2, tuckShoulderWale: 0.30, tuckHeadLiftCourse: 0.10 },
      interpolation: "periodic centripetal Catmull-Rom alpha=0.5; x displacement +W",
      sampling: "48 arc-length samples per needle material section; no repeated endpoint; local rather than whole-yarn spacing preserves integer symmetry correspondence",
      samplesPerNeedle: SAMPLES_PER_NEEDLE, denseSamplesPerSegment,
      topology: "next knit, held loop, and tuck order are obtained by inverting KnitGraph passesThrough references",
      amplitudeFormula: "a = 0.62 * (d + d_p); d_p = 0 without plating",
      constantChangesFromTask: [{ parameter: "a", before: "0.62 * d", after: "0.62 * (d + d_p)",
        source: "FT-1 architect ruling 2026-12-01 at cb32c16, §9 item 3",
        reason: "Include plating thickness between the new loop leg and held loop head; all other template constants remain unchanged." }],
    } } });
}
