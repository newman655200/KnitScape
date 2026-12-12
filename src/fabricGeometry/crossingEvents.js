/** FT-1d crossing creation/removal explanations and persistent interlock identities. */
import { crossingMaterialDistance } from "./crossingTracking.js";

/**
 * Step-zero births describe the supplied template, not a deformation event.
 * Keep them in the ledger, but require explanations only for subsequent births
 * and every death. Matching consumes each event at most once.
 */
export function explainCrossingEvents(events, { disableBoundaryMatching = false } = {}) {
  const ledger = events.map((event, index) => ({ ...event, eventIndex: index,
    explanation: event.kind === "birth" && event.step === 0 ? "initialTemplate" : null }));
  function explain(kind) {
    const selected = ledger.filter(event => event.kind === kind && event.explanation !== "initialTemplate")
      .sort((a, b) => a.step - b.step || a.eventIndex - b.eventIndex);
    const pairs = [];
    // Reserve same-step pairs before looking across the ten-step window.
    for (const stepWindow of [0, 10]) for (let i = 0; i < selected.length; i++) {
      const a = selected[i];
      if (a.explanation) continue;
      let partner = null, bestDistance = Infinity;
      for (let j = i + 1; j < selected.length; j++) {
        const b = selected[j];
        if (b.step - a.step > stepWindow) break;
        if (b.explanation || a.key !== b.key || a.sigma !== b.sigma) continue;
        const distance = crossingMaterialDistance(a, b, !disableBoundaryMatching);
        if (distance < bestDistance) { bestDistance = distance; partner = b; }
      }
      if (!partner) continue;
      a.explanation = partner.explanation = "reidemeisterII";
      a.partnerId = partner.id; partner.partnerId = a.id;
      pairs.push({ ids: [a.id, partner.id], steps: [a.step, partner.step], key: a.key,
        sigma: a.sigma, distance: bestDistance });
    }
    for (const event of selected) {
      if (event.explanation) continue;
      event.explanation = event.ownFeed && event.sigma === event.mainAboveSigma
        ? "ownFeedMainAbove" : "unexplained";
    }
    const unexplained = selected.filter(event => event.explanation === "unexplained");
    return { total: selected.length, pairedEvents: 2 * pairs.length, pairCount: pairs.length, pairs,
      ownSingleEvents: selected.filter(event => event.explanation === "ownFeedMainAbove").length,
      unexplainedCount: unexplained.length, unexplained };
  }
  const births = explain("birth"), deaths = explain("death");
  return { pass: births.unexplainedCount === 0 && deaths.unexplainedCount === 0,
    initialBirthCount: ledger.filter(event => event.explanation === "initialTemplate").length,
    births, deaths, events: ledger };
}

const modulo = (x, n) => ((x % n) + n) % n;
const cyclicUOOU = new Set(["UOOU", "OOUU", "OUUO", "UUOO"]);

function materialInterval(yarn, itemId) {
  const action = yarn.actions.find(item => item.itemId === itemId);
  if (!action || !Number.isInteger(action.startIndex) || !Number.isInteger(action.count) ||
      action.count < 1 || action.startIndex < 0 || action.startIndex + action.count > yarn.points.length) {
    throw new RangeError(`Missing material interval for item ${itemId} on yarn ${yarn.id}.`);
  }
  return action;
}

/** Select exactly the FT-1b complete needle intervals in the supplied template. */
export function createIdentitySignatures(template, initialCrossings) {
  const mains = new Map(template.yarns.map((yarn, index) => [yarn, index])
    .filter(([yarn]) => yarn.role === "main").map(([yarn, index]) => [yarn.feed, { yarn, index }]));
  const actions = new Map(template.graph.actions.map(action => [action.id, action]));
  const pairs = [];
  for (const loop of template.graph.loops) {
    const L = mains.get(loop.feed), intervalL = materialInterval(L.yarn, loop.id);
    for (const reference of loop.passesThrough) {
      const h = mains.get(actions.get(reference.itemId).feed);
      const intervalH = materialInterval(h.yarn, reference.itemId);
      // Canonical tracking exchanges strands and negates the image when L is B.
      const loopIsA = L.index < h.index || (L.index === h.index && reference.q > 0);
      const yarnA = loopIsA ? L.index : h.index, yarnB = loopIsA ? h.index : L.index;
      const p = loopIsA ? reference.p : -reference.p, q = loopIsA ? reference.q : -reference.q;
      const selected = initialCrossings.filter(crossing => {
        if (crossing.yarnA !== yarnA || crossing.yarnB !== yarnB || crossing.p !== p || crossing.q !== q) return false;
        const l = loopIsA ? crossing.segmentA : crossing.segmentB;
        const held = loopIsA ? crossing.segmentB : crossing.segmentA;
        return l >= intervalL.startIndex && l < intervalL.startIndex + intervalL.count &&
          held >= intervalH.startIndex && held < intervalH.startIndex + intervalH.count;
      }).sort((a, b) => loopIsA ? a.sA - b.sA : a.sB - b.sB);
      pairs.push({ loopId: loop.id, heldItemId: reference.itemId, kind: reference.kind,
        image: [reference.p, reference.q], yarnId: L.yarn.id, heldYarnId: h.yarn.id,
        loopIsA, intervalStart: intervalL.startIndex, pointCount: L.yarn.points.length,
        ids: selected.map(crossing => crossing.id),
        templateSignature: selected.map(crossing => crossing.sigma * (loopIsA ? 1 : -1) > 0 ? "O" : "U").join("") });
    }
  }
  return { pairCount: pairs.length, templateIdCount: pairs.reduce((sum, pair) => sum + pair.ids.length, 0),
    uniqueTemplateIdCount: new Set(pairs.flatMap(pair => pair.ids)).size, pairs };
}

/** Identity follows the template's ids even after a crossing leaves its 48-point interval. */
export function evaluateIdentitySignatures(initial, tracked, explanation) {
  const byId = new Map(tracked.map(crossing => [crossing.id, crossing]));
  const explainedDeaths = new Set(explanation.events.filter(event => event.kind === "death" &&
    event.explanation !== "unexplained").map(event => event.id));
  const pairs = initial.pairs.map(pair => {
    const surviving = pair.ids.map(id => byId.get(id)).filter(Boolean)
      .sort((a, b) => modulo((pair.loopIsA ? a.sA : a.sB) - pair.intervalStart, pair.pointCount) -
        modulo((pair.loopIsA ? b.sA : b.sB) - pair.intervalStart, pair.pointCount));
    const signature = surviving.map(crossing => crossing.sigma * (pair.loopIsA ? 1 : -1) > 0 ? "O" : "U").join("");
    const missingIds = pair.ids.filter(id => !byId.has(id));
    return { ...pair, signature, survivedCount: surviving.length,
      survivingIds: surviving.map(crossing => crossing.id), missingIds,
      missingUnexplainedIds: missingIds.filter(id => !explainedDeaths.has(id)), pass: cyclicUOOU.has(signature) };
  });
  const survivedCount = pairs.reduce((sum, pair) => sum + pair.survivedCount, 0);
  const missingUnexplainedIds = [...new Set(pairs.flatMap(pair => pair.missingUnexplainedIds))];
  return { pairCount: pairs.length, passedCount: pairs.filter(pair => pair.pass).length,
    templateIdCount: initial.templateIdCount, uniqueTemplateIdCount: initial.uniqueTemplateIdCount,
    survivedCount, missingCount: initial.templateIdCount - survivedCount,
    allMissingExplained: missingUnexplainedIds.length === 0, missingUnexplainedIds, pairs };
}
