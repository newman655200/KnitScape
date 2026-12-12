import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSingleJerseyOperations } from "../src/domain/singleJerseyMachine.js";
import {
  deriveSingleJerseyMachineSettings, findPatternPeriod, DERIVATION_REASON_CODES,
} from "../src/domain/singleJerseyDerivation.js";

// Source: public/current-SOP.knitscape (tracks and arrangement). Machine counts from M2-1 §4.
const sopRows = ["KKKKKKTT", "KKKKTTKK", "KKTTKKKK", "TTKKKKKK"];
const sop = { needleArrangement: [1, 2, 3, 4], camProgram: { tracks: sopRows.map(row => [...row]) } };
const sopMachine = { trackCount: 4, needleCount: 3216, feederCount: 96 };
const sopPattern = resolveSingleJerseyOperations(sop.camProgram, sop.needleArrangement, 48, 60)
  .map(row => row.join(""));
const pique = repeat(["TKTK", "KKKK", "KTKT", "KKKK"], 8, 8);

function repeat(tile, width, height) {
  const copies = Math.ceil(width / tile[0].length);
  return Array.from({ length: height }, (_, f) => tile[f % tile.length].repeat(copies).slice(0, width));
}

const noCam = needleArrangement => ({ needleArrangement, camProgram: null });
const derive = (pattern, current = noCam([]), machine = null) =>
  deriveSingleJerseyMachineSettings({ pattern, current, machine, limits: null });
const codes = plan => plan.knittability.issues.map(issue => issue.code);
const trackRows = plan => plan.tracks.map(track => track.join(""));
const group = (label, run) => {
  const summary = run();
  console.log("PASS", label, JSON.stringify(summary));
};

function checkSopPlans(pattern, period, changedCells, identicalPairs, merged) {
  const result = derive(pattern, sop, sopMachine);
  const { plans, periodNeedles, periodFeeds, feedCount } = result;
  assert.deepEqual([periodNeedles, periodFeeds], period);
  assert.equal(feedCount, 8);
  const [keep, fresh] = plans;
  assert.deepEqual(plans.map(plan => plan.id), merged ? ["keepArrangement"] : ["keepArrangement", "newArrangement"]);
  assert.deepEqual(keep.alsoMatches, merged ? ["newArrangement"] : []);
  if (fresh) assert.deepEqual(codes(fresh), []);
  assert.deepEqual(keep.needleArrangement, sop.needleArrangement);
  assert.equal(keep.changedCamCells, changedCells);
  assert.deepEqual(codes(keep), Array(identicalPairs).fill("IDENTICAL_TRACKS"));
  for (const plan of plans) assert.equal(plan.feasible, true);
  return result;
}

function report({ periodNeedles, periodFeeds, feedCount, plans }) {
  return { periodNeedles, periodFeeds, feedCount, plans: plans.map(plan => ({
    id: plan.id, alsoMatches: plan.alsoMatches, feasible: plan.feasible, shift: plan.shift,
    arrangement: plan.needleArrangement, tracks: trackRows(plan), changedCamCells: plan.changedCamCells,
    issues: codes(plan),
  })) };
}

group("(a) SOP", () => {
  const result = checkSopPlans(sopPattern, [4, 8], 0, 0, true);
  assert.equal(result.feedCountChanged, false);
  const [keep] = result.plans;
  assert.deepEqual(keep.tracks, sop.camProgram.tracks);
  assert.equal(keep.shift, 0);
  const { maxConsecutiveTucks, maxHeldCourses, maxFloatNeedles } = keep.knittability.stats;
  const stats = [maxConsecutiveTucks.value, maxHeldCourses.value, maxFloatNeedles.value];
  assert.deepEqual(stats, [2, 2, 0]);
  return { ...report(result), stats };
});

group("(b) all knit", () => {
  const result = checkSopPlans(repeat(["K"], 48, 60), [1, 1], 8, 6, false);
  const [keep, fresh] = result.plans;
  assert.deepEqual(trackRows(keep), Array(4).fill("KKKKKKKK"));
  assert.deepEqual(fresh.needleArrangement, [1]);
  assert.deepEqual(trackRows(fresh), ["KKKKKKKK"]);
  return report(result);
});

group("(c) pique", () => {
  const result = checkSopPlans(pique, [2, 4], 16, 2, false);
  const [keep, fresh] = result.plans;
  assert.deepEqual(trackRows(keep), ["TKKKTKKK", "KKTKKKTK", "TKKKTKKK", "KKTKKKTK"]);
  assert.deepEqual(fresh.needleArrangement, [1, 2]);
  assert.deepEqual(trackRows(fresh), ["TKKKTKKK", "KKTKKKTK"]);
  return report(result);
});

const columns = rows => [...rows[0]].map((_, x) => rows.map(row => row[x]).join(""));
function brutePeriod(sequence) {
  for (let p = 1; p <= sequence.length; p++) {
    if (sequence.every((value, i) => value === sequence[i % p])) return p;
  }
}

group("(d) random round trips", () => {
  const seed = 20261209;
  let state = seed;
  function randomInt(n) {
    // xorshift32 (13, 17, 5), scaled to [0, n).
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return Math.floor((state >>> 0) * n / 0x100000000);
  }
  const samples = 300;
  for (let sample = 1; sample <= samples; sample++) {
    const w = 1 + randomInt(9);
    const h = 1 + randomInt(12);
    const source = Array.from({ length: h }, () =>
      Array.from({ length: w }, () => "KTM"[randomInt(3)]).join(""));
    const width = w * (1 + randomInt(4)) + randomInt(w);
    const height = h * (1 + randomInt(4)) + randomInt(h);
    const pattern = repeat(source, width, height);
    const { tile, periodNeedles, periodFeeds, plans } = derive(pattern);
    const label = JSON.stringify({ sample, source, width, height });
    assert.deepEqual(plans.map(plan => plan.id), ["newArrangement"], label);
    const { tracks, needleArrangement } = plans[0];
    const operations = resolveSingleJerseyOperations({ tracks }, needleArrangement, width, height);
    assert.deepEqual(operations.map(row => row.join("")), pattern, label);
    assert.equal(tracks.length, new Set(columns(source)).size, label);
    assert.deepEqual(repeat(tile, width, height), pattern, label);
    assert.deepEqual([periodNeedles, periodFeeds], [brutePeriod(columns(pattern)), brutePeriod(pattern)], label);
    assert.deepEqual([tile[0].length, tile.length], [periodNeedles, periodFeeds], label);
  }
  return { seed, samples };
});

group("(e) partial and unit periods", () => {
  const partial = findPatternPeriod(["KTMMKTMMKT"]);
  const unit = findPatternPeriod(["K"]);
  assert.equal(partial.periodNeedles, 4);
  assert.deepEqual([unit.periodNeedles, unit.periodFeeds], [1, 1]);
  return { partial, unit };
});

group("(f) knittability errors", () => {
  const [diagonal] = derive(["TKKKK", "KTKKK", "KKTKK", "KKKTK", "KKKKT"], noCam([]), sopMachine).plans;
  const [emptyFeed] = derive(["KKKK", "MMMM", "KTKT"]).plans;
  for (const plan of [diagonal, emptyFeed]) {
    assert.equal(plan.id, "newArrangement");
    assert.equal(plan.feasible, false);
  }
  assert.ok(codes(diagonal).includes("TRACKS_EXCEEDED"));
  assert.ok(codes(emptyFeed).includes("FEED_WITHOUT_LOOPS"));
  return { diagonal: codes(diagonal), emptyFeed: codes(emptyFeed) };
});

group("(g) current arrangement", () => {
  const [conflict] = derive(repeat(["KTKK", "KKTK", "KKKT"], 8, 3), noCam([1, 2, 1, 2])).plans;
  assert.equal(conflict.id, "keepArrangement");
  assert.equal(conflict.feasible, false);
  assert.equal(conflict.reasons[0].code, "ARRANGEMENT_CONFLICT");
  const first = conflict.reasons[0].details.conflicts[0];
  assert.deepEqual(first, { needleType: 1, needles: [1, 3], feed: 2 });

  const [aligned, fresh] = derive(repeat(["KKKK", "TKKT"], 8, 2), noCam([1, 1, 2, 2])).plans;
  assert.deepEqual([aligned.id, fresh.id], ["keepArrangement", "newArrangement"]);
  assert.equal(aligned.feasible, true);
  assert.equal(aligned.shift, 1);
  assert.deepEqual(trackRows(aligned), ["KT", "KK"]);
  assert.deepEqual(fresh.needleArrangement, [1, 2, 2, 1]);
  const [longer] = derive(repeat(["KTK", "KKT"], 6, 2), noCam([1, 2, 3, 1, 2, 3])).plans;
  assert.equal(longer.id, "keepArrangement");
  assert.equal(longer.feasible, true);
  assert.equal(longer.shift, 0);

  const withFeeds = count => ({ ...sop, camProgram: { tracks: sop.camProgram.tracks.map(row => row.slice(0, count)) } });
  const fewer = derive(pique, withFeeds(6));
  assert.equal(fewer.feedCount, 4);
  assert.equal(fewer.feedCountChanged, true);
  assert.deepEqual(fewer.feedSource, [0, 1, 2, 3]);
  const more = derive(sopPattern, withFeeds(4));
  assert.equal(more.feedCount, 8);
  assert.deepEqual(more.feedSource, [0, 1, 2, 3, 0, 1, 2, 3]);

  const tracks = [...sop.camProgram.tracks, [..."KTKTKTKT"]];
  const unused = derive(sopPattern, { ...sop, camProgram: { tracks } }).plans;
  assert.deepEqual(unused.map(plan => plan.id), ["keepArrangement", "newArrangement"]);
  assert.deepEqual(unused[0].tracks[4], [..."KTKTKTKT"]);
  assert.ok(codes(unused[0]).includes("UNUSED_TRACKS"));

  const [invalid, replacement] = derive(sopPattern, { ...sop, needleArrangement: [1, 2, 3, 5] }, sopMachine).plans;
  assert.deepEqual([invalid.id, replacement.id], ["keepArrangement", "newArrangement"]);
  assert.equal(invalid.feasible, false);
  assert.equal(invalid.reasons[0].code, "CURRENT_MACHINE_INVALID");
  assert.ok(invalid.reasons[0].details.message.length > 0);
  assert.equal(replacement.feasible, true);
  assert.deepEqual([conflict.reasons[0].code, invalid.reasons[0].code],
    [DERIVATION_REASON_CODES.ARRANGEMENT_CONFLICT, DERIVATION_REASON_CODES.CURRENT_MACHINE_INVALID]);
  return { first, shift: aligned.shift, longerShift: longer.shift, sources: [fewer.feedSource, more.feedSource],
    unused: codes(unused[0]), invalid: invalid.reasons[0], replacement: replacement.feasible };
});

group("(h) TypeError", () => {
  const cases = [["KK", "K"], ["P"], [], [""]];
  for (const pattern of cases) {
    assert.throws(() => findPatternPeriod(pattern), TypeError);
    assert.throws(() => derive(pattern), TypeError);
  }
  return cases;
});

function deepFreeze(value) {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

group("(i) frozen input, repeatability and JSON", () => {
  const input = deepFreeze({ pattern: pique, current: sop, machine: sopMachine, limits: null });
  const result = deriveSingleJerseyMachineSettings(input);
  assert.deepEqual(deriveSingleJerseyMachineSettings(input), result);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
  return result.plans.map(plan => plan.id);
});

group("(j) imports", () => {
  const source = readFileSync(new URL("../src/domain/singleJerseyDerivation.js", import.meta.url), "utf8");
  const imports = [...source.matchAll(/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm)].map(match => match[1]);
  assert.deepEqual(imports.sort(), ["./singleJerseyKnittability.js", "./singleJerseyMachine.js"]);
  return imports;
});
