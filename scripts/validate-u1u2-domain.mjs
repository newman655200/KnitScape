// U-1: task §3.4 and approved R2/R6/D7. Real domain/actions/project codec.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "vite";

const defaults = { machine: { trackCount: null, needleCount: null, feederCount: null },
  limits: { maxConsecutiveTucks: null, maxHeldCourses: null, maxFloatNeedles: null } };
const configured = { machine: { trackCount: 4, needleCount: 3216, feederCount: 96 },
  limits: { maxConsecutiveTucks: 3, maxHeldCourses: 4, maxFloatNeedles: 5 } };
const clone = value => structuredClone(value);
function freeze(value) {
  if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
let groups = 0;
async function group(name, run) { await run(); groups++; console.log(`PASS ${name}`); }
globalThis.window = { location: { search: "" }, alert() {}, setTimeout, clearTimeout };
const server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
let assets;
try {
assert.ok(existsSync("src/domain/knittabilitySettings.js"), "U-1 requires the new knittability settings domain module.");
const [{ DEFAULT_KNITTABILITY_SETTINGS, normalizeKnittabilitySettings: normalize },
  { checkSingleJerseyKnittability: check }, batch] = await Promise.all([
  "/src/domain/knittabilitySettings.js", "/src/domain/singleJerseyKnittability.js", "/src/domain/yarnLengthBatch.js",
].map(file => server.ssrLoadModule(file)));
assert.equal(typeof batch.listYarnLengthBatchChoices, "function", "U-1 requires feed-based yarn choices.");
assert.equal(typeof batch.planYarnLengthBatchByFeeds, "function", "U-1 requires a pure feed-based batch plan.");
const { listYarnLengthBatchChoices: choices, planYarnLengthBatchByFeeds: plan } = batch;

await group("(a) defaults, all six fields, rejection, unknown keys and copy ownership", () => {
  assert.deepEqual(DEFAULT_KNITTABILITY_SETTINGS, defaults);
  for (const value of [DEFAULT_KNITTABILITY_SETTINGS, ...Object.values(DEFAULT_KNITTABILITY_SETTINGS)])
    assert.equal(Object.isFrozen(value), true, "deeply frozen defaults");
  const first = normalize(), second = normalize();
  assert.deepEqual(first, defaults); assert.deepEqual(second, defaults); assert.notEqual(first, second);
  for (const groupName of ["machine", "limits"]) {
    assert.notEqual(first[groupName], DEFAULT_KNITTABILITY_SETTINGS[groupName]);
    assert.notEqual(first[groupName], second[groupName]);
    for (const key of Object.keys(defaults[groupName])) {
      for (const value of [null, 1, 7, Number.MAX_SAFE_INTEGER]) {
        const input = clone(defaults); input[groupName][key] = value;
        assert.deepEqual(normalize(input), input, `${groupName}.${key}: ${value}`);
      }
      for (const value of [0, -1, 1.5, "4", "", false, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
        const input = clone(defaults); input[groupName][key] = value;
        assert.throws(() => normalize(input), error => error instanceof TypeError && error.message.includes(key),
          `${groupName}.${key}: rejects ${String(value)} and identifies the field`);
      }
    }
  }
  for (const value of [null, [], "settings", 1, true]) assert.throws(() => normalize(value), TypeError);
  for (const groupName of ["machine", "limits"]) for (const value of [null, [], "group", 1]) {
    const input = clone(defaults); input[groupName] = value;
    assert.throws(() => normalize(input), TypeError);
  }
  const input = freeze({ extra: true, machine: { ...configured.machine, unknown: 8 },
    limits: { ...configured.limits, unknown: 9 } }), snapshot = clone(input);
  assert.deepEqual(normalize(input), configured); assert.deepEqual(input, snapshot);
  assert.doesNotMatch(readFileSync("src/domain/knittabilitySettings.js", "utf8"), /^\s*import\s/m);
});

const inspection = (tracks = ["K"], needleArrangement = [1], extra = {}) => ({
  camProgram: { tracks: tracks.map(row => [...row]) }, needleArrangement,
  machine: { trackCount: 4, needleCount: 12, feederCount: 12 }, ...extra });
// Verbatim messages from main@05f4a54; expected text is never derived from the implementation under test.
const detailCases = [
  ["null cam", { camProgram: null, needleArrangement: [] }, "MACHINE_CONFIG_INVALID", { kind: "CAM_MISSING" },
    "三角或排针设置不完整：camProgram.tracks must be an array."],
  ["no tracks", { camProgram: { tracks: [] }, needleArrangement: [1] }, "MACHINE_CONFIG_INVALID", { kind: "CAM_MISSING" },
    "三角或排针设置不完整：camProgram.tracks must contain at least one track."],
  ["empty arrangement", inspection(["K"], []), "MACHINE_CONFIG_INVALID", { kind: "ARRANGEMENT_EMPTY" },
    "三角或排针设置不完整：needleArrangement must contain at least one type."],
  ["type 5 / four tracks", inspection(["K", "K", "K", "K"], [1, 2, 3, 5]), "MACHINE_CONFIG_INVALID",
    { kind: "NEEDLE_TYPE_EXCEEDS_TRACKS", needleType: 5, trackCount: 4 },
    "三角或排针设置不完整：Needle Type 5 exceeds camProgram.tracks length 4."],
  ["maximum type / first original error", inspection(["K", "K", "K", "K"], [5, 8]), "MACHINE_CONFIG_INVALID",
    { kind: "NEEDLE_TYPE_EXCEEDS_TRACKS", needleType: 8, trackCount: 4 },
    "三角或排针设置不完整：Needle Type 5 exceeds camProgram.tracks length 4."],
  ["other error", inspection(["X"]), "MACHINE_CONFIG_INVALID", { kind: "OTHER" },
    "三角或排针设置不完整：camProgram.tracks[0][0] must be K, T, or M."],
  ["tuck limit", inspection(["TKTT"], [1], { limits: { maxConsecutiveTucks: 2 } }), "CONSECUTIVE_TUCKS_OVER_LIMIT",
    { value: 3, limit: 2 }, "针型 1 从第 3 路起的连续集圈最长为 3 路，超过设定上限 2 路。"],
  ["held limit", inspection(["KTTMK"], [1], { limits: { maxHeldCourses: 2 } }), "HELD_COURSES_OVER_LIMIT",
    { value: 3, limit: 2 }, "针型 1 从第 2 路起的连续不脱圈最长为 3 路，超过设定上限 2 路。"],
  ["float limit", inspection(["M", "K", "M", "M"], [1, 2, 3, 4], { limits: { maxFloatNeedles: 2 } }), "FLOAT_OVER_LIMIT",
    { value: 3, limit: 2 }, "第 1 路从第 3 针起的连续不织针数（浮线）最长为 3 针，超过设定上限 2 针。"],
  ["machine tracks", inspection(["K", "K", "K", "K", "K"], [5]), "TRACKS_EXCEEDED",
    { maxNeedleType: 5, trackCount: 4 }, "排针用到最大针型号 5，需要至少 5 个针道，机器只有 4 个。"],
  ["needle divisibility", inspection(["K"], [1, 1, 1, 1, 1]), "NEEDLE_COUNT_NOT_DIVISIBLE",
    { needleCount: 12, cycleNeedles: 5 }, "总针数 12 不能被排针循环 5 整除，针筒一圈会有一处接缝。"],
  ["feeder divisibility", inspection(["KKKKK"]), "FEEDER_COUNT_NOT_DIVISIBLE", { feederCount: 12, cycleFeeds: 5 },
    "总路数 12 不能被三角循环 5 整除。这项检查假设三角配置沿机器各路依次循环；软件的路与生产口如何对应仍待工艺确认。"],
  ["all unknown", inspection(["K"], [1], { machine: clone(defaults.machine) }), "MACHINE_VALUE_UNKNOWN",
    { missing: ["trackCount", "needleCount", "feederCount"] }, "未检查：针道数、总针数、总路数。"],
  ["one unknown", inspection(["K"], [1], { machine: { trackCount: 4, needleCount: null, feederCount: 12 } }),
    "MACHINE_VALUE_UNKNOWN", { missing: ["needleCount"] }, "未检查：总针数。"],
];
await group("(c) every new details shape and unchanged domain messages", () => {
  for (const [label, input, code, details, message] of detailCases) {
    const issue = check(freeze(input)).issues.find(item => item.code === code);
    assert.ok(issue, `${label}: ${code}`); assert.deepEqual(issue.details, details, label);
    assert.equal(issue.message, message, `${label}: exact original message`);
  }
  for (const [input, code, message] of [
    [inspection(["KM", "TM"], [1, 2]), "FEED_WITHOUT_LOOPS", "第 2 路所有针都不织，这一路的纱线不会被任何针钩住。"],
    [inspection(["KM", "TM"], [1, 2]), "NEEDLE_TUCKS_WITHOUT_KNIT", "针型 2 在整个循环里只集圈不成圈，集圈线圈会一直累积。"],
    [inspection(["K", "M"], [1, 2]), "NEEDLE_OUT_OF_WORK", "针型 2 始终不升起，等于抽针，请确认是否有意。"],
    [inspection(["K", "T"], [1]), "UNUSED_TRACKS", "第 2 针道没有被排针用到，修改它们不会影响织物。"],
    [inspection(["KT", "KK", "KT"], [1, 2, 3]), "IDENTICAL_TRACKS", "针型 1 和针型 3 的三角完全相同，可以合成一个针型。"],
  ]) assert.equal(check(freeze(input)).issues.find(item => item.code === code).message, message);
});

  const [state, importers, exporters, codec, settingsActions, camActions, assetModule] = await Promise.all([
    "/src/state.js", "/src/actions/importers.js", "/src/actions/exporters.js", "/src/actions/projectPackage.js",
    "/src/actions/knittabilitySettings.js", "/src/actions/singleJerseyCamProgram.js", "/src/yarnTexture/yarnAssetRegistry.js",
  ].map(file => server.ssrLoadModule(file)));
  assets = assetModule.yarnAssetRegistry;
  const current = () => state.GLOBAL_STATE, dispatches = [];
  state.StateMonitor.register([() => ({ syncState(value, changes) { dispatches.push({ value, changes }); } })]);
  const openedSop = await codec.readProjectPackage(new Blob([readFileSync("public/current-SOP.knitscape")]));
  const originalVersion = openedSop.project.version, originalCapabilities = clone(openedSop.project.requiredCapabilities);
  let sopCam;
  await group("(b) real SOP and export/package/load roundtrip; invalid import/action atomicity and New", async () => {
    assert.deepEqual(current().knittabilitySettings, defaults);
    assert.equal(Object.hasOwn(openedSop.project, "knittabilitySettings"), false, "SOP predates the optional field");
    assert.equal(importers.loadJSON(openedSop.project, openedSop.registry), true);
    assert.deepEqual(current().knittabilitySettings, defaults);
    sopCam = clone(current().singleJerseyCamProgram);
    assert.equal(sopCam.feeds.flatMap(feed => feed.yarns).length, 16, "specified SOP has 16 yarn assignments");
    for (const [groupName, fields] of Object.entries(configured)) for (const [key, value] of Object.entries(fields)) {
      const count = dispatches.length;
      assert.equal(settingsActions.setKnittabilitySetting(groupName, key, value).ok, true);
      assert.equal(dispatches.length, count + 1); assert.equal(current().knittabilitySettings[groupName][key], value);
    }
    const data = exporters.getProjectData();
    assert.deepEqual(data.knittabilitySettings, configured, "actual export entry includes settings");
    const opened = await codec.readProjectPackage(await codec.createProjectPackage(data));
    assert.equal(opened.project.version, originalVersion, "no package version increase");
    assert.deepEqual(opened.project.requiredCapabilities, originalCapabilities, "no new required capability");
    assert.deepEqual(opened.project.knittabilitySettings, configured);
    assert.equal(importers.loadJSON(opened.project, opened.registry), true);
    assert.deepEqual(current().knittabilitySettings, configured);
    for (const [groupName, fields] of Object.entries(configured)) for (const key of Object.keys(fields)) {
      const before = current(), malformed = exporters.getProjectData();
      malformed.knittabilitySettings[groupName][key] = 0;
      assert.throws(() => importers.loadJSON(malformed), TypeError, `${groupName}.${key}: invalid JSON rejected`);
      assert.equal(current(), before, "invalid JSON preserves complete state identity");
      const count = dispatches.length, rejected = settingsActions.setKnittabilitySetting(groupName, key, -1);
      assert.equal(rejected.ok, false); assert.equal(typeof rejected.reason, "string");
      assert.equal(current(), before); assert.equal(dispatches.length, count);
    }
    assert.equal(settingsActions.setKnittabilitySetting("limits", "maxFloatNeedles", null).ok, true);
    assert.equal(current().knittabilitySettings.limits.maxFloatNeedles, null);
    const library = current().yarnLibrary;
    importers.newPattern();
    assert.deepEqual(current().knittabilitySettings, defaults); assert.equal(current().yarnLibrary, library);
    const empty = await codec.readProjectPackage(await codec.createProjectPackage(exporters.getProjectData()));
    assert.equal(empty.project.version, 2); assert.equal(Object.hasOwn(empty.project, "requiredCapabilities"), false);
    empty.registry.clear();
    const legacyJSON = JSON.parse('{"width":12,"height":8,"singleJerseyCamProgram":null,"yarnLibrary":[]}');
    assert.equal(Object.hasOwn(legacyJSON, "knittabilitySettings"), false, "legacy plain JSON omits optional settings");
    assert.equal(settingsActions.setKnittabilitySetting("machine", "trackCount", 4).ok, true);
    assert.equal(importers.loadJSON(legacyJSON), true, "legacy plain JSON still imports");
    assert.deepEqual(current().knittabilitySettings, defaults, "legacy plain JSON resets settings to defaults");
  });

  const n6 = sopCam.feeds[0].yarns[0].yarnId, spandex = sopCam.feeds[0].yarns[1].yarnId;
  const same = value => ({ state: "same", value }), unset = { state: "unset" }, mixed = { state: "mixed" };
  const requestFor = (revision = 7) => ({ structureRevision: revision, feedIndices: [0, 1, 2], yarnId: n6,
    lengthInputMode: "directTarget", targetLength: 23.5 });
  await group("(d1) SOP choices, numeric feed/slot order, repeated slots, same/mixed/unset", () => {
    assert.deepEqual(choices(freeze(clone(sopCam)), freeze([0, 1, 2])), [
      { yarnId: n6, feedIndices: [0, 1, 2], slots: [0, 1, 2].map(feedIndex => ({ feedIndex, yarnIndex: 0 })),
        lengthInputMode: "directTarget", current: { directTarget: same(23), relaxedLength: unset, draftRatio: unset } },
      { yarnId: spandex, feedIndices: [0, 1, 2], slots: [0, 1, 2].map(feedIndex => ({ feedIndex, yarnIndex: 1 })),
        lengthInputMode: "relaxedWithDraft", current: { directTarget: unset, relaxedLength: same(8), draftRatio: same(3) } },
    ]);
    const reordered = choices(sopCam, [2, 0, 2]);
    assert.deepEqual(reordered[0].feedIndices, [0, 2]);
    assert.deepEqual(reordered[0].slots, [{ feedIndex: 0, yarnIndex: 0 }, { feedIndex: 2, yarnIndex: 0 }]);
    const repeated = clone(sopCam);
    repeated.feeds[0].yarns.push({ ...repeated.feeds[0].yarns[0], yarnLengthCmPer100Needles: 25 });
    const repeatedChoice = choices(repeated, [0, 1])[0];
    assert.deepEqual(repeatedChoice.slots, [{ feedIndex: 0, yarnIndex: 0 }, { feedIndex: 0, yarnIndex: 2 }, { feedIndex: 1, yarnIndex: 0 }]);
    assert.deepEqual(repeatedChoice.feedIndices, [0, 1]); assert.deepEqual(repeatedChoice.current.directTarget, mixed);
    const missing = clone(sopCam);
    missing.feeds[0].yarns[0] = { yarnId: n6, lengthInputMode: "directTarget" };
    missing.feeds[1].yarns[0].yarnLengthCmPer100Needles = 0;
    assert.deepEqual(choices(missing, [0, 1])[0].current.directTarget, unset);
    assert.deepEqual(choices(missing, [0, 2])[0].current.directTarget, mixed);
    const modes = clone(sopCam);
    modes.feeds[1].yarns[0] = { yarnId: n6, lengthInputMode: "relaxedWithDraft", relaxedLengthCmPer100Needles: 8, draftRatio: 3 };
    const modeChoice = choices(modes, [0, 1])[0];
    assert.equal(modeChoice.lengthInputMode, "MIXED");
    assert.deepEqual(modeChoice.current, { directTarget: mixed, relaxedLength: mixed, draftRatio: mixed });
  });
  function prepareCam(cam = sopCam) {
    state.dispatch({ singleJerseyCamProgram: clone(cam), yarnLengthSolverResults: [{ marker: "old result" }], previewValidity: "VALIDATED" });
    return current().feedYarnStructureRevision;
  }
  function expectedCam(cam, feeds, yarnId, fields) {
    const expected = clone(cam);
    for (const feed of feeds) for (const yarn of expected.feeds[feed].yarns) {
      if (yarn.yarnId !== yarnId) continue;
      delete yarn.yarnLengthCmPer100Needles; delete yarn.relaxedLengthCmPer100Needles; delete yarn.draftRatio;
      Object.assign(yarn, fields);
    }
    return expected;
  }
  await group("(d2) N6 23.5, spandex 8.5 x 3, direct 24; all 13 unselected slots intact; single dispatch", () => {
    for (const [yarnId, fields, stored, effective] of [
      [n6, { lengthInputMode: "directTarget", targetLength: 23.5 }, { lengthInputMode: "directTarget", yarnLengthCmPer100Needles: 23.5 }, 23.5],
      [spandex, { lengthInputMode: "relaxedWithDraft", relaxedLength: 8.5, draftRatio: 3 },
        { lengthInputMode: "relaxedWithDraft", relaxedLengthCmPer100Needles: 8.5, draftRatio: 3 }, 25.5],
      [spandex, { lengthInputMode: "directTarget", targetLength: 24 }, { lengthInputMode: "directTarget", yarnLengthCmPer100Needles: 24 }, 24],
    ]) {
      const revision = prepareCam(), request = { ...requestFor(revision), yarnId, ...fields };
      const before = current().singleJerseyCamProgram, snapshot = clone(before);
      const proposed = plan(freeze(clone(before)), freeze(clone(request)), revision);
      assert.equal(proposed.ok, true); assert.equal(proposed.changes.length, 3);
      assert.deepEqual(proposed.changes.map(({ feedIndex, yarnIndex }) => [feedIndex, yarnIndex]),
        [0, 1, 2].map(feedIndex => [feedIndex, yarnId === n6 ? 0 : 1]));
      for (const change of proposed.changes) {
        assert.deepEqual(change.before, yarnId === n6
          ? { lengthInputMode: "directTarget", directTarget: 23, relaxedLength: null, draftRatio: null, effectiveTarget: 23 }
          : { lengthInputMode: "relaxedWithDraft", directTarget: null, relaxedLength: 8, draftRatio: 3, effectiveTarget: 24 });
        assert.deepEqual(change.after, fields.lengthInputMode === "directTarget"
          ? { lengthInputMode: "directTarget", directTarget: effective, relaxedLength: null, draftRatio: null, effectiveTarget: effective }
          : { lengthInputMode: "relaxedWithDraft", directTarget: null, relaxedLength: 8.5, draftRatio: 3, effectiveTarget: effective });
      }
      const count = dispatches.length;
      assert.deepEqual(camActions.applyYarnLengthBatchByFeeds(request), { ok: true, updatedCount: 3 });
      assert.equal(dispatches.length, count + 1);
      assert.deepEqual(current().singleJerseyCamProgram, expectedCam(snapshot, [0, 1, 2], yarnId, stored));
      assert.deepEqual(before, snapshot, "prior Cam not mutated");
      assert.deepEqual(current().yarnLengthSolverResults, []); assert.equal(current().previewValidity, "DESIGN_PREVIEW");
      assert.equal(current().feedYarnStructureRevision, revision, "length edits preserve assignment structure");
    }
  });
  await group("(d3) mixed modes unify; all repeated yarn slots change; absent yarn feeds untouched", () => {
    const cam = clone(sopCam);
    cam.feeds[0].yarns.push({ ...cam.feeds[0].yarns[0], tensionCN: 11, placement: "parallel", note: "preserve" });
    cam.feeds[1].yarns[0] = { yarnId: n6, lengthInputMode: "relaxedWithDraft", relaxedLengthCmPer100Needles: 7,
      draftRatio: 3, tensionCN: 12, placement: "parallel", note: "preserve mixed" };
    cam.feeds[2].yarns = cam.feeds[2].yarns.filter(yarn => yarn.yarnId !== n6);
    const revision = prepareCam(cam), request = requestFor(revision);
    assert.equal(choices(cam, request.feedIndices)[0].lengthInputMode, "MIXED");
    const proposed = plan(freeze(clone(cam)), freeze(clone(request)), revision);
    assert.equal(proposed.ok, true);
    assert.deepEqual(proposed.changes.map(({ feedIndex, yarnIndex }) => [feedIndex, yarnIndex]), [[0, 0], [0, 2], [1, 0]]);
    assert.deepEqual(camActions.applyYarnLengthBatchByFeeds(request), { ok: true, updatedCount: 3 });
    assert.deepEqual(current().singleJerseyCamProgram,
      expectedCam(cam, [0, 1, 2], n6, { lengthInputMode: "directTarget", yarnLengthCmPer100Needles: 23.5 }));
    assert.equal(camActions.applyYarnLengthBatchByFeeds({ ...requestFor(current().feedYarnStructureRevision),
      lengthInputMode: "relaxedWithDraft", relaxedLength: "8.5", draftRatio: "3" }).ok, true);
    assert.deepEqual(current().singleJerseyCamProgram,
      expectedCam(cam, [0, 1, 2], n6, { lengthInputMode: "relaxedWithDraft", relaxedLengthCmPer100Needles: 8.5, draftRatio: 3 }));
  });
  await group("(d4) every documented rejection reason preserves complete Cam and state", () => {
    const revision = prepareCam(), request = requestFor(revision);
    const cases = [
      [{ structureRevision: revision + 1 }, "STALE_ASSIGNMENT_STRUCTURE"], [{ feedIndices: [] }, "NO_FEEDS"],
      ...[[-1], [8], [0, 0.5], ["0"], [0, , 2]].map(feedIndices => [{ feedIndices }, "INVALID_FEED"]),
      [{ yarnId: "absent-yarn" }, "YARN_NOT_IN_FEEDS"], [{ lengthInputMode: "unsupported" }, "INVALID_LENGTH_INPUT_MODE"],
      ...[0, -1, NaN, Infinity, "bad", "", null].map(targetLength => [{ targetLength }, "INVALID_YARN_LENGTH"]),
      ...[0, -1, NaN, "bad"].map(relaxedLength => [{ lengthInputMode: "relaxedWithDraft", relaxedLength, draftRatio: 3 }, "INVALID_YARN_LENGTH"]),
      ...[0, -1, NaN, "bad"].map(draftRatio => [{ lengthInputMode: "relaxedWithDraft", relaxedLength: 8, draftRatio }, "INVALID_DRAFT_RATIO"]),
      [{ lengthInputMode: "relaxedWithDraft", relaxedLength: Number.MAX_VALUE, draftRatio: 2 }, "INVALID_EFFECTIVE_YARN_LENGTH"],
      [{ lengthInputMode: "relaxedWithDraft", relaxedLength: Number.MIN_VALUE, draftRatio: Number.MIN_VALUE }, "INVALID_EFFECTIVE_YARN_LENGTH"],
    ];
    for (const [patch, reason] of cases) {
      const input = freeze({ ...request, ...patch }), before = current(), snapshot = clone(before.singleJerseyCamProgram);
      const proposed = plan(freeze(clone(before.singleJerseyCamProgram)), input, revision);
      assert.equal(proposed.ok, false, reason); assert.equal(proposed.reason, reason);
      const count = dispatches.length, result = camActions.applyYarnLengthBatchByFeeds(input);
      assert.equal(result.ok, false); assert.equal(result.reason, reason); assert.equal(current(), before, reason);
      assert.equal(dispatches.length, count); assert.deepEqual(current().singleJerseyCamProgram, snapshot);
    }
  });
  await group("(e) frozen inputs, deterministic outputs and input immutability", () => {
    const settings = freeze(clone(configured)), cam = freeze(clone(sopCam)), feeds = freeze([0, 1, 2]);
    const request = freeze(requestFor()), snapshot = clone({ settings, cam, feeds, request });
    assert.deepEqual(normalize(settings), normalize(settings)); assert.deepEqual(choices(cam, feeds), choices(cam, feeds));
    assert.deepEqual(plan(cam, request, 7), plan(cam, request, 7));
    for (const [, input] of detailCases) {
      const before = clone(input); assert.deepEqual(check(input), check(input)); assert.deepEqual(input, before);
    }
    assert.deepEqual({ settings, cam, feeds, request }, snapshot);
  });
  console.log(`u1u2-domain: ${groups}/${groups} groups passed; SOP 16 slots, N6 changed 3/16, spandex effective target 25.5; old messages preserved.`);
} finally { assets?.clear(); await server.close(); delete globalThis.window; }
