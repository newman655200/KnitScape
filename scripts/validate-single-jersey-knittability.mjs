import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSingleJerseyOperations } from "../src/domain/singleJerseyMachine.js";
import { checkSingleJerseyKnittability as check, KNITTABILITY_ISSUE_CODES as C,
  KNITTABILITY_LIMITATIONS } from "../src/domain/singleJerseyKnittability.js";

// Source: public/current-SOP.knitscape, project.json (tracks/arrangement).
// SOP machine counts are the task's process fixture, not fields inferred from the package.
const SOP = ["KKKKKKTT", "KKKKTTKK", "KKTTKKKK", "TTKKKKKK"];
const machine = { trackCount: 4, needleCount: 3216, feederCount: 96 };
const noLimits = { maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: null };
const generousLimits = { maxConsecutiveTucks: 99, maxHeldCourses: 99, maxFloatNeedles: 99 };
const input = (tracks = SOP, arrangement = [1, 2, 3, 4], options = {}) => ({
  camProgram: { tracks: tracks.map(row => [...row]) }, needleArrangement: arrangement,
  machine, limits: noLimits, ...options,
});
const issue = (result, code) => result.issues.find(item => item.code === code);
const values = result => Object.fromEntries(Object.entries(result.stats).map(([key, stat]) => [key, stat?.value ?? null]));
const group = (name, run) => { run(); console.log(`PASS ${name}`); };

group("(a) SOP: 4 needles x 8 feeds; tuck=2 held=2 float=0", () => {
  const result = check(input());
  assert.equal(result.valid, true);
  assert.deepEqual(result.cycle, { needles: 4, feeds: 8, tracksUsed: 4, tracksDefined: 4 });
  assert.deepEqual(result.issues, []);
  assert.deepEqual(values(result), { maxConsecutiveTucks: 2, maxHeldCourses: 2, maxFloatNeedles: 0 });
});

group("(b) knitting issues, unused tracks and identical pairs", () => {
  const withoutLoops = check(input(["KM", "TM"], [1, 2]));
  assert.equal(withoutLoops.valid, false);
  assert.deepEqual(issue(withoutLoops, C.FEED_WITHOUT_LOOPS).locations, [{ feed: 2 }]);
  assert.equal(issue(withoutLoops, C.FEED_WITHOUT_LOOPS).severity, "error");
  assert.deepEqual(issue(withoutLoops, C.NEEDLE_TUCKS_WITHOUT_KNIT).locations, [{ needleType: 2 }]);
  const out = check(input(["K", "M"], [1, 2]));
  assert.equal(out.valid, true);
  assert.equal(issue(out, C.NEEDLE_OUT_OF_WORK).severity, "warning");
  assert.deepEqual(issue(out, C.NEEDLE_OUT_OF_WORK).locations, [{ needleType: 2 }]);
  const unused = check(input([...SOP, "MMMMMMMM"]));
  assert.deepEqual(unused.issues.map(item => item.code), [C.UNUSED_TRACKS]);
  assert.deepEqual(issue(unused, C.UNUSED_TRACKS).locations, [{ track: 5 }]);
  const same = check(input(["KT", "KK", "KT"], [1, 2, 3, 2]));
  assert.deepEqual(issue(same, C.IDENTICAL_TRACKS).locations, [{ needleType: 1 }, { needleType: 3 }]);
  assert.equal(issue(same, C.IDENTICAL_TRACKS).count, 1);
});

group("(c) cyclic statistics, strict limits and excluded sequences", () => {
  const manual = check(input(["KTTMK"], [1], { machine: { trackCount: 1, needleCount: 5, feederCount: 5 } }));
  assert.deepEqual(manual.stats.maxConsecutiveTucks, { value: 2, needleType: 1, feed: 2 });
  assert.deepEqual(manual.stats.maxHeldCourses, { value: 3, needleType: 1, feed: 2 });
  const heldWarning = check(input(["KTTMK"], [1], { machine: null,
    limits: { ...noLimits, maxHeldCourses: 2 } }));
  assert.equal(issue(heldWarning, C.HELD_COURSES_OVER_LIMIT).severity, "warning");
  const tucks = check(input(["TKTT"], [1], { limits: { ...noLimits, maxConsecutiveTucks: 2 } }));
  assert.deepEqual(tucks.stats.maxConsecutiveTucks, { value: 3, needleType: 1, feed: 3 });
  assert.equal(issue(tucks, C.CONSECUTIVE_TUCKS_OVER_LIMIT).severity, "warning");
  const floats = check(input(["M", "K", "M", "M"], [1, 2, 3, 4],
    { limits: { ...noLimits, maxFloatNeedles: 2 } }));
  assert.deepEqual(floats.stats.maxFloatNeedles, { value: 3, feed: 1, needle: 3 });
  assert.equal(issue(floats, C.FLOAT_OVER_LIMIT).severity, "warning");
  const unknown = check(input(["TKTT"], [1]));
  assert.equal(unknown.issues.some(item => item.severity === "warning"), false);
  assert.deepEqual(unknown.skippedChecks, Object.keys(noLimits).map(key => ({ check: key, reason: "未设上限" })));
  const equal = check(input(["KTTK"], [1], { limits: { maxConsecutiveTucks: 2, maxHeldCourses: 2, maxFloatNeedles: 1 } }));
  assert.equal(equal.issues.some(item => item.code.endsWith("OVER_LIMIT")), false);
  assert.deepEqual(equal.skippedChecks, []);
  assert.deepEqual(values(check(input(["M"], [1]))), { maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: null });
  assert.deepEqual(values(check(input(["TM"], [1]))), { maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: 0 });
});

group("(d) machine counts, unknown inputs and optional-value contract", () => {
  assert.equal(issue(check(input([...SOP, "KTKTKTKT"], [1, 2, 3, 4, 5])), C.TRACKS_EXCEEDED).severity, "error");
  // Sparse IDs need five tracks even when only one needle type is used.
  const sparse = check(input([...SOP, "KTKTKTKT"], [5]));
  assert.equal(sparse.cycle.tracksUsed, 1);
  assert.ok(issue(sparse, C.TRACKS_EXCEEDED));
  assert.equal(issue(check(input(SOP, [1, 2, 3, 4, 1])), C.NEEDLE_COUNT_NOT_DIVISIBLE).severity, "error");
  assert.ok(issue(check(input(["KKKKKKK"], [1])), C.FEEDER_COUNT_NOT_DIVISIBLE));
  assert.deepEqual(check(input()).issues, []);
  const unknown = check(input(SOP, [1, 2, 3, 4], { machine: { trackCount: null, needleCount: null, feederCount: null } }));
  assert.deepEqual(unknown.issues.map(item => item.code), [C.MACHINE_VALUE_UNKNOWN]);
  assert.equal(unknown.valid, true);
  assert.equal(unknown.issues[0].severity, "info");
  assert.deepEqual(check({ camProgram: input().camProgram, needleArrangement: [1, 2, 3, 4] }),
    check(input(SOP, [1, 2, 3, 4], { machine: null, limits: null })));
  for (const key of Object.keys(machine)) for (const value of [0, -1, 1.5, Infinity, "4", Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => check(input(SOP, [1, 2, 3, 4], { machine: { ...machine, [key]: value } })), RangeError);
  }
  for (const key of Object.keys(noLimits)) assert.throws(() => check(input(SOP, [1, 2, 3, 4], { limits: { [key]: 0 } })), RangeError);
});

group("(e) original machine configuration errors, with no extra checks", () => {
  for (const candidate of [input(SOP, [5]), input(SOP, []), { ...input(), camProgram: null },
    input(["KX"], [1]), input(["KK", "K"], [1])]) {
    let original;
    try { resolveSingleJerseyOperations(candidate.camProgram, candidate.needleArrangement, 1, 1); }
    catch (error) { original = error.message; }
    assert.ok(original);
    const result = check(candidate);
    assert.equal(result.valid, false);
    assert.equal(result.cycle, null);
    assert.equal(result.issues.length, 1);
    assert.equal(result.issues[0].code, C.MACHINE_CONFIG_INVALID);
    assert.equal(result.issues[0].severity, "error");
    assert.ok(result.issues[0].message.includes(original));
    assert.deepEqual(values(result), { maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: null });
    assert.deepEqual(result.skippedChecks, []);
  }
});

// Independent oracle: enumerate every possible start, then walk at most one
// full cycle. It deliberately does not share production run-length helpers.
function bruteRun(sequence, matches) {
  let best = { value: 0, start: 1 };
  for (let start = 0; start < sequence.length; start++) {
    let length = 0;
    while (length < sequence.length && matches(sequence[(start + length) % sequence.length])) length++;
    if (length > best.value) best = { value: length, start: start + 1 };
  }
  return best;
}
const projectIssues = issues => issues.map(({ code, severity, locations, count }) => ({ code, severity, locations, count }))
  .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b), "en"));
function brute(candidate) {
  const { camProgram, needleArrangement: arrangement } = candidate;
  const F = camProgram.tracks[0].length, L = arrangement.length;
  const matrix = resolveSingleJerseyOperations(camProgram, arrangement, L, F);
  const used = [...new Set(arrangement)].sort((a, b) => a - b);
  const sequences = new Map(used.map(type => [type, matrix.map(row => row[arrangement.indexOf(type)])]));
  const issues = [], stats = { maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: null };
  const add = (code, severity, locations, count = locations.length) => issues.push({ code, severity, locations, count });
  for (let f = 0; f < F; f++) {
    if (matrix[f].every(op => op === "M")) add(C.FEED_WITHOUT_LOOPS, "error", [{ feed: f + 1 }]);
    else {
      const run = bruteRun(matrix[f], op => op === "M");
      if (!stats.maxFloatNeedles || run.value > stats.maxFloatNeedles.value) stats.maxFloatNeedles = { value: run.value, feed: f + 1, needle: run.start };
    }
  }
  for (const type of used) {
    const sequence = sequences.get(type);
    if (!sequence.includes("K")) {
      add(sequence.includes("T") ? C.NEEDLE_TUCKS_WITHOUT_KNIT : C.NEEDLE_OUT_OF_WORK,
        sequence.includes("T") ? "error" : "warning", [{ needleType: type }]);
      continue;
    }
    for (const [key, matches] of [["maxConsecutiveTucks", op => op === "T"], ["maxHeldCourses", op => op !== "K"]]) {
      const run = bruteRun(sequence, matches);
      if (!stats[key] || run.value > stats[key].value) stats[key] = { value: run.value, needleType: type, feed: run.start };
    }
  }
  const unused = camProgram.tracks.flatMap((_, index) => used.includes(index + 1) ? [] : [{ track: index + 1 }]);
  if (unused.length) add(C.UNUSED_TRACKS, "info", unused);
  for (let a = 0; a < used.length; a++) for (let b = a + 1; b < used.length; b++) {
    if (sequences.get(used[a]).join("") === sequences.get(used[b]).join("")) {
      add(C.IDENTICAL_TRACKS, "info", [{ needleType: used[a] }, { needleType: used[b] }], 1);
    }
  }
  return { stats, issues: projectIssues(issues), valid: !issues.some(item => item.severity === "error") };
}

group("(f) 300 seeded random cases against independent brute-force oracle", () => {
  // Fixed LCG: x[n+1] = (1664525*x[n] + 1013904223) mod 2^32; seed 20261129.
  let state = 20261129;
  const next = max => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return Math.floor(state / 0x100000000 * max); };
  for (let sample = 0; sample < 300; sample++) {
    const T = next(6) + 1, F = next(12) + 1, L = next(9) + 1;
    const candidate = input(Array.from({ length: T }, () => Array.from({ length: F }, () => "KTM"[next(3)])),
      Array.from({ length: L }, () => next(T) + 1),
      { machine: { trackCount: T, needleCount: L * 2, feederCount: F * 2 }, limits: generousLimits });
    const actual = check(candidate), expected = brute(candidate);
    const context = `sample=${sample}; input=${JSON.stringify(candidate)}`;
    assert.deepEqual(actual.stats, expected.stats, context);
    assert.deepEqual(projectIssues(actual.issues), expected.issues, context);
    assert.equal(actual.valid, expected.valid, context);
    assert.deepEqual(actual.cycle, { needles: L, feeds: F, tracksUsed: new Set(candidate.needleArrangement).size, tracksDefined: T }, context);
  }
});

function deepFreeze(value) {
  if (value && typeof value === "object") { Object.values(value).forEach(deepFreeze); Object.freeze(value); }
  return value;
}
group("(g) frozen inputs, deterministic JSON-round-trippable output and public constants", () => {
  const candidate = deepFreeze(input());
  const before = JSON.stringify(candidate), result = check(candidate);
  assert.equal(JSON.stringify(candidate), before);
  assert.deepEqual(check(candidate), result);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
  const codes = ["MACHINE_CONFIG_INVALID", "FEED_WITHOUT_LOOPS", "NEEDLE_TUCKS_WITHOUT_KNIT", "NEEDLE_OUT_OF_WORK",
    "UNUSED_TRACKS", "IDENTICAL_TRACKS", "CONSECUTIVE_TUCKS_OVER_LIMIT", "HELD_COURSES_OVER_LIMIT", "FLOAT_OVER_LIMIT",
    "TRACKS_EXCEEDED", "NEEDLE_COUNT_NOT_DIVISIBLE", "FEEDER_COUNT_NOT_DIVISIBLE", "MACHINE_VALUE_UNKNOWN"];
  assert.deepEqual(Object.keys(C).sort(), codes.sort());
  for (const key of codes) assert.equal(C[key], key);
  assert.equal(KNITTABILITY_LIMITATIONS.length, 5);
  assert.ok(KNITTABILITY_LIMITATIONS.every(text => typeof text === "string" && /[\u4e00-\u9fff]/.test(text)));
  for (const candidate of [input(["M"], [1]), input(["TKTT"], [1]), { ...input(), camProgram: null }]) {
    const result = check(deepFreeze(candidate));
    assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
    assert.deepEqual(check(candidate), result);
    for (const item of result.issues) {
      assert.ok(/[\u4e00-\u9fff]/.test(item.message));
      assert.ok(Number.isSafeInteger(item.count) && item.count > 0);
      assert.ok(Array.isArray(item.locations));
    }
  }
});

group("(h) import boundary", () => {
  const source = readFileSync(new URL("../src/domain/singleJerseyKnittability.js", import.meta.url), "utf8");
  const imports = [...source.matchAll(/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm)].map(match => match[1]);
  assert.deepEqual(imports, ["./singleJerseyMachine.js"]);
  assert.doesNotMatch(source, /\bimport\s*\(/);
});

console.log("single-jersey-knittability: (a)-(h) passed; random samples=300");
