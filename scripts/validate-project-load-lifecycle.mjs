import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

// Exercise the real actions, StateMonitor, serialization and asset registry.
// Async sources, subscriber/alert boundaries and binary resources are controlled.
globalThis.Path2D ??= class Path2D {};
globalThis.devicePixelRatio = 1;
let alerts = 0;
globalThis.window = { location: { search: "" }, alert() { alerts++; } };
const server = await createServer({ appType: "custom", logLevel: "silent",
  server: { middlewareMode: true } });
const failures = [];
let passed = 0;

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function project(name, width = 2, height = 3) {
  return { width, height,
    repeats: [{ bitmap: { width: 1, height: 1, pixels: [3] },
      pos: [0, 0], area: [width, height] }],
    yarnPalette: ["#123456"], yarnSequence: { width: 1, height, pixels: Array(height).fill(0) },
    yarnPlies: [], yarnLibrary: [{ id: "shared-yarn", name, category: "T",
      createdAt: "2026-10-17T00:00:00.000Z", updatedAt: "2026-10-17T00:00:00.000Z",
      pbr: { normal: { fileName: name + ".png", dataUrl: "data:image/png;base64,AAEC" } } }],
    singleJerseyCamProgram: null, needleArrangement: [],
    needleArrangementInputs: ["", "", "", ""], machineGauge: 32 };
}

async function check(name, run) {
  try { await run(); passed++; console.log("PASS: " + name); }
  catch (error) { failures.push(name); console.error("FAIL: " + name + "\n" + error.stack); }
}

try {
  const stateModule = await server.ssrLoadModule("/src/state.js");
  const { loadJSON, loadProjectFile, newPattern, uploadFile } =
    await server.ssrLoadModule("/src/actions/importers.js");
  const { getProjectData, downloadProject } = await server.ssrLoadModule("/src/actions/exporters.js");
  const { createProjectPackage, readProjectPackage } =
    await server.ssrLoadModule("/src/actions/projectPackage.js");
  const { YarnAssetRegistry, yarnAssetRegistry } = await server.ssrLoadModule("/src/yarnTexture/yarnAssetRegistry.js");
  const { updateYarnAsset } = await server.ssrLoadModule("/src/actions/yarnLibrary.js");
  globalThis.document = { getElementById: () => ({
    getBoundingClientRect: () => ({ width: 600, height: 480 }),
  }) };
  const state = () => stateModule.GLOBAL_STATE;
  let writes = 0;
  let subscriberError = null;
  stateModule.StateMonitor.register([() => ({ syncState() { writes++; if (subscriberError) throw subscriberError; } })]);

  function start(kind) {
    const source = deferred();
    let starts = 0;
    let result;
    result = loadProjectFile({ name: "controlled.json", text: () => { starts++; return source.promise; } });
    assert.equal(starts, 1, "the request must start before the lifecycle action");
    return { result, reject: source.reject,
      resolve: value => source.resolve(JSON.stringify(value)) };
  }

  async function capture() {
    const ref = state().yarnLibrary[0].pbr.normal.assetRef;
    return { current: state(), data: getProjectData(), ref,
      blob: await yarnAssetRegistry.getBlob(ref), writes, alerts };
  }

  async function unchanged(before) {
    if (writes !== before.writes) console.error(JSON.stringify({
      before: { chart: [before.current.previewNeedleCount, before.current.previewCourseCount],
        asset: before.current.yarnLibrary[0].name },
      after: { chart: [state().previewNeedleCount, state().previewCourseCount], asset: state().yarnLibrary[0].name },
      staleWrites: writes - before.writes,
    }));
    assert.equal(writes, before.writes, "stale completion must perform zero state writes");
    assert.equal(state(), before.current, "the new lifecycle state identity must survive");
    assert.deepEqual(getProjectData(), before.data, "project fields must not be polluted");
    assert.equal(yarnAssetRegistry.has(before.ref), true, "current binary source must survive");
    assert.equal(await yarnAssetRegistry.getBlob(before.ref), before.blob);
    assert.equal(alerts, before.alerts, "stale completion must not alert");
  }

  for (const kind of ["file"]) {
    for (const boundary of ["New", "Load JSON", "Load file"]) {
      await check(`${kind}: old request -> ${boundary} -> old resolve`, async () => {
        loadJSON(project("Project A"));
        const old = start(kind);
        if (boundary === "New") {
          const library = state().yarnLibrary;
          const cam = state().singleJerseyCamProgram;
          newPattern();
          assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [48, 60]);
          assert.equal(state().yarnLibrary, library, "New preserves the current library");
          assert.equal(state().singleJerseyCamProgram, null);
        } else if (boundary === "Load JSON") loadJSON(project("Project B", 7, 9));
        else await loadProjectFile(new File([JSON.stringify(project("Project B", 7, 9))], "B.json"));
        const before = await capture();
        old.resolve(project("Stale result", 2, 2));
        const applied = await old.result;
        await unchanged(before);
        assert.equal(applied, false);
      });
    }
  }

  await check("file: Pattern-only import is rejected while an ordinary material edit survives", async () => {
    loadJSON(project("Retained asset"));
    const library = state().yarnLibrary;
    const request = start("file");
    // An ordinary material edit must not invalidate a Pattern load.
    updateYarnAsset("shared-yarn", "Edited asset", "T");
    const retained = state().yarnLibrary;
    const pattern = { width: 5, height: 6, repeats: [], yarnPalette: ["#abcdef"] };
    request.resolve(pattern);
    assert.equal(await request.result, false);
    assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [2, 3]);
    assert.equal(state().yarnLibrary, retained);
    assert.equal(state().yarnLibrary[0].name, "Edited asset");
    assert.notEqual(retained, library);
  });

  for (const older of ["file"]) {
    for (const newer of ["file"]) {
      await check(`${older} -> pending ${newer}: latest request wins before either completes`, async () => {
        loadJSON(project("Project A"));
        const old = start(older);
        const latest = start(newer);
        const before = await capture();
        old.resolve(project("Stale result"));
        const applied = await old.result;
        await unchanged(before);
        assert.equal(applied, false);
        latest.resolve(project("Latest project", 7, 9));
        assert.equal(await latest.result, true);
        assert.equal(state().yarnLibrary[0].name, "Latest project");
        assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [7, 9]);
      });
    }
  }

  // Observe real staging ownership without replacing the codec or registry behavior.
  async function observeStaging(run, registrationError = null) {
    const records = new Map();
    const { register, clear } = YarnAssetRegistry.prototype;
    YarnAssetRegistry.prototype.register = function(source) {
      const ref = register.call(this, source);
      if (this !== yarnAssetRegistry) {
        if (!records.has(this)) records.set(this, { refs: [], clears: 0 });
        records.get(this).refs.push(ref);
        if (registrationError) throw registrationError;
      }
      return ref;
    };
    YarnAssetRegistry.prototype.clear = function() {
      if (records.has(this)) records.get(this).clears++;
      return clear.call(this);
    };
    try { await run(records); }
    finally { Object.assign(YarnAssetRegistry.prototype, { register, clear }); }
  }

  function releasedOnce(records) {
    assert.equal(records.size, 1, "one staged registry owns the source assets");
    for (const [registry, { refs, clears }] of records) {
      assert.equal(clears, 1, "the owning stage clears exactly once");
      for (const ref of refs) {
        assert.equal(registry.has(ref), false);
        assert.equal(yarnAssetRegistry.has(ref), false, "discarded assets never enter the current registry");
      }
    }
  }

  for (const boundary of ["New", "Load JSON", "Load file"]) {
    await check(`file: stale source rejection after ${boundary} is silent`, async () => {
      loadJSON(project("Project A"));
      const old = start("file");
      if (boundary === "New") newPattern();
      else if (boundary === "Load JSON") loadJSON(project("Project B"));
      else await loadProjectFile(new File([JSON.stringify(project("Project B"))], "B.json"));
      const before = await capture();
      old.reject(new Error("obsolete file failure"));
      assert.equal(await old.result, false);
      await unchanged(before);
    });
  }

  await check("file: current text error preserves the original error and state", async () => {
    loadJSON(project("Project A"));
    const current = start("file");
    const before = await capture();
    const expected = new Error("current file source failure");
    current.reject(expected);
    await assert.rejects(current.result, error => error === expected);
    await unchanged(before);
  });

  await check("file: current JSON parse error throws without state changes", async () => {
    loadJSON(project("Project A"));
    const before = await capture();
    await assert.rejects(loadProjectFile(new File(["{"], "broken.json")), SyntaxError);
    await unchanged(before);
  });

  for (const format of ["json", "knitscape"]) {
    const file = async data => new File([format === "json" ? JSON.stringify(data)
      : await createProjectPackage(data)], `controlled.${format}`);

    await check(`file ${format}: successful current load returns true and transfers assets`, async () => {
      loadJSON(project("Project A"));
      const input = await file(project("Current project", 7, 9));
      assert.equal(await loadProjectFile(input), true);
      assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [7, 9]);
      assert.equal(state().yarnLibrary[0].name, "Current project");
      assert.deepEqual([...new Uint8Array(await (await yarnAssetRegistry.getBlob(
        state().yarnLibrary[0].pbr.normal.assetRef)).arrayBuffer())], [0, 1, 2]);
    });

    await check(`file ${format}: pre-commit validation failure clears staging exactly once`, async () => {
      loadJSON(project("Project A"));
      const input = await file({ ...project("Invalid"), width: -1 });
      const before = await capture();
      await observeStaging(async records => {
        await assert.rejects(loadProjectFile(input), /Invalid preview dimensions/);
        await unchanged(before);
        releasedOnce(records);
      });
    });

    await check(`file ${format}: post-commit subscriber error propagates with committed state and assets`, async () => {
      loadJSON(project("Project A"));
      const input = await file(project("Committed before layout failure", 7, 9));
      const oldRef = state().yarnLibrary[0].pbr.normal.assetRef;
      const oldNeedleCount = state().previewNeedleCount;
      const getElementById = document.getElementById;
      const expected = new Error("current file layout failure");
      subscriberError = expected;
      try {
        await observeStaging(async records => {
          const outcome = await loadProjectFile(input).then(result => ({ result }), error => ({ error }));
          assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [7, 9]);
          assert.equal(state().yarnLibrary[0].name, "Committed before layout failure");
          assert.equal(state().previewNeedleCount, 7, "new preview dimensions were committed before the subscriber error");
          assert.equal(yarnAssetRegistry.has(oldRef), false);
          const ref = state().yarnLibrary[0].pbr.normal.assetRef;
          assert.equal((await yarnAssetRegistry.getBlob(ref)).size, 3);
          console.log(`OBSERVED ${format}: projectCommitted=true, errorPropagated=${outcome.error === expected}`);
          assert.equal(outcome.error, expected, "current post-commit error must reach the caller unchanged");
          assert.equal(records.size, 1);
          for (const [registry, record] of records) {
            assert.equal(registry.has(ref), false, "asset ownership transferred to the live registry");
            assert.equal(record.clears, 0, "the source catch must not clear committed staging");
          }
        });
      } finally { subscriberError = null; document.getElementById = getElementById; }
    });
  }

  await check("file package: source staging error releases assets and propagates unchanged", async () => {
    const input = new File([await createProjectPackage(project("Package"))], "source.knitscape");
    loadJSON(project("Project A"));
    const before = await capture();
    const expected = new Error("package registration failure");
    await observeStaging(async records => {
      await assert.rejects(loadProjectFile(input), error => error === expected);
      await unchanged(before);
      releasedOnce(records);
    }, expected);
  });

  await check("file package: stale source completion releases staged assets without committing", async () => {
    const input = new File([await createProjectPackage(project("Stale package"))], "stale.knitscape");
    loadJSON(project("Project A"));
    await observeStaging(async records => {
      const old = loadProjectFile(input);
      // Package reading awaits its import/codec; New deterministically supersedes it.
      newPattern();
      const before = await capture();
      assert.equal(await old, false);
      await unchanged(before);
      releasedOnce(records);
    });
  });

  for (const scenario of ["source error", "post-commit error", "stale resolve", "stale reject"]) {
    await check(`uploadFile: ${scenario} uses the existing alert boundary`, async () => {
      loadJSON(project("Project A"));
      const originalDocument = document;
      const originalAlert = window.alert;
      const messages = [];
      let removed = 0;
      const input = { style: {}, click() {}, remove() { removed++; } };
      globalThis.document = { ...originalDocument, createElement: () => input,
        body: { appendChild(element) { assert.equal(element, input); } } };
      window.alert = message => { alerts++; messages.push(message); };
      const source = deferred();
      const expected = new Error(`upload ${scenario}`);
      try {
        uploadFile();
        const completion = input.onchange({ target: { files: [{ name: "upload.json", text: () => source.promise }] } });
        if (scenario.startsWith("stale")) newPattern();
        const before = await capture();
        if (scenario === "post-commit error") subscriberError = expected;
        if (scenario.endsWith("reject") || scenario === "source error") source.reject(expected);
        else source.resolve(JSON.stringify(project("Uploaded")));
        await completion;
        assert.equal(removed, 1, "file input is removed on every completion");
        if (scenario.startsWith("stale")) {
          assert.deepEqual(messages, []);
          await unchanged(before);
        } else {
          assert.equal(messages.length, 1);
          assert.ok(messages[0].endsWith("\n" + expected.message));
          if (scenario === "post-commit error") assert.equal(state().yarnLibrary[0].name, "Uploaded");
          else assert.equal(state(), before.current);
        }
      } finally { subscriberError = null; globalThis.document = originalDocument; window.alert = originalAlert; }
    });
  }

  // Error cases also require a returned promise, so callers can observe real errors.
  // On the pre-fix implementation the main race cases above fail first.
  await check("file: stale rejection is silent; current rejection remains observable", async () => {
    loadJSON(project("Project A"));
    const old = start("file");
    if (!old.result?.then) {
      old.resolve({ width: 2, height: 2, repeats: [] });
      await Promise.resolve();
      assert.fail("library load must expose its async completion");
    }
    newPattern();
    const before = await capture();
    old.reject(new Error("obsolete library failure"));
    assert.equal(await old.result, false);
    await unchanged(before);
    const current = start("file");
    const expected = new Error("current library failure");
    current.reject(expected);
    await assert.rejects(current.result, error => error === expected);
  });

  await check("file: stale malformed result is ignored before validation", async () => {
    loadJSON(project("Project A"));
    const old = start("file");
    if (!old.result?.then) {
      old.resolve({ width: 2, height: 2, repeats: [] });
      await Promise.resolve();
      assert.fail("library load must expose its async completion");
    }
    newPattern();
    const before = await capture();
    old.resolve({ width: -1 });
    assert.equal(await old.result, false);
    await unchanged(before);
  });

  await check("file: current commit errors are not mistaken for stale source failures", async () => {
    loadJSON(project("Project A"));
    const current = start("file");
    const getElementById = document.getElementById;
    const expected = new Error("current layout failure");
    subscriberError = expected;
    try {
      current.resolve(project("Current project"));
      await assert.rejects(current.result, error => error === expected);
    } finally { subscriberError = null; document.getElementById = getElementById; }
  });

  await check("formal export and package retain the existing schema without lifecycle state", async () => {
    loadJSON(project("Round trip"));
    newPattern();
    const data = getProjectData();
    assert.deepEqual(Object.keys(data).sort(), ["width", "height", "repeats", "yarnPalette",
      "yarnSequence", "yarnPlies", "yarnLibrary", "singleJerseyCamProgram",
      "needleArrangement", "needleArrangementInputs", "machineGauge", "knittabilitySettings"].sort());
    const opened = await readProjectPackage(await createProjectPackage(data));
    try {
      assert.deepEqual(Object.keys(opened.project).sort(), [...Object.keys(data), "format", "version"].sort());
      assert.equal(opened.project.version, 2);
      assert.deepEqual([opened.project.width, opened.project.height], [48, 60]);
      assert.equal(opened.project.yarnLibrary[0].name, "Round trip");
    } finally { opened.registry.clear(); }
  });
  const lengthCapability = "relaxed-yarn-length-with-draft-v1";
  function lengthProject(mode = "relaxedWithDraft") {
    const data = project("Length mode");
    data.singleJerseyCamProgram = { tracks: [["K"]], feeds: [{ yarns: [
      { yarnId: "shared-yarn", lengthInputMode: "directTarget",
        yarnLengthCmPer100Needles: 23, tensionCN: 5, placement: "parallel" },
      { yarnId: "shared-yarn", lengthInputMode: mode,
        ...(mode === "relaxedWithDraft" ? { relaxedLengthCmPer100Needles: 8, draftRatio: 3 }
          : { yarnLengthCmPer100Needles: 8 }), tensionCN: 4, placement: "parallel" },
    ] }] };
    if (mode === "relaxedWithDraft") Object.assign(data, { format: "knitscape", version: 3,
      requiredCapabilities: [lengthCapability] });
    return data;
  }
  for (const format of ["json", "knitscape"]) {
    await check(`length contract ${format}: active facts survive save/load without derived 24`, async () => {
      const initial = lengthProject();
      if (format === "json") delete initial.yarnLibrary[0].pbr;
      loadJSON(initial);
      stateModule.dispatch({ yarnLengthSolverResults: [{ targetCmPer100Needles: 24 }],
        previewValidity: "VALIDATED" });
      const saved = getProjectData();
      assert.equal(saved.version, 3);
      assert.equal(saved.format, "knitscape");
      assert.deepEqual(saved.requiredCapabilities, [lengthCapability]);
      assert.deepEqual(saved.singleJerseyCamProgram, initial.singleJerseyCamProgram);
      for (const key of ["yarnLengthSolverResults", "previewValidity", "feedYarnStructureRevision"]) {
        assert.equal(Object.hasOwn(saved, key), false);
      }
      const file = new File([format === "json" ? JSON.stringify(saved) : await createProjectPackage(saved)],
        `length-mode.${format}`);
      loadJSON(project("Replace before reopen"));
      assert.equal(await loadProjectFile(file), true);
      assert.deepEqual(state().singleJerseyCamProgram, initial.singleJerseyCamProgram);
      assert.deepEqual(getProjectData().requiredCapabilities, [lengthCapability]);
    });
  }
  for (const mode of ["directTarget", "relaxedWithDraft"]) {
    await check(`length contract: incomplete ${mode} facts round-trip without invented targets`, async () => {
      const initial = lengthProject(mode);
      const yarn = initial.singleJerseyCamProgram.feeds[0].yarns[1];
      for (const field of ["yarnLengthCmPer100Needles", "relaxedLengthCmPer100Needles", "draftRatio"]) delete yarn[field];
      loadJSON(initial);
      const saved = getProjectData();
      const reopened = await readProjectPackage(await createProjectPackage(saved));
      try {
        loadJSON(reopened.project, reopened.registry);
        assert.deepEqual(state().singleJerseyCamProgram, initial.singleJerseyCamProgram);
      } finally { reopened.registry.clear(); }
    });
  }
  await check("length contract: legacy single and multiple yarn slots retain direct values and v2 package", async () => {
    for (const values of [[23], [23, 8], [23, 0], [null, ""]]) {
      const data = lengthProject("directTarget");
      data.singleJerseyCamProgram.feeds[0].yarns = values.map(value => ({
        yarnId: "shared-yarn", yarnLengthCmPer100Needles: value, tensionCN: 4, placement: "parallel",
      }));
      loadJSON(data);
      assert.deepEqual(state().singleJerseyCamProgram.feeds[0].yarns.map(yarn => yarn.yarnLengthCmPer100Needles),
        values.map(value => Number(value)));
      const saved = getProjectData();
      assert.equal(Object.hasOwn(saved, "version"), false);
      assert.equal(Object.hasOwn(saved, "requiredCapabilities"), false);
      assert.equal(saved.singleJerseyCamProgram.feeds[0].yarns.some(yarn => Object.hasOwn(yarn, "lengthInputMode")), false);
      const opened = await readProjectPackage(await createProjectPackage(saved));
      try {
        assert.equal(opened.project.version, 2);
        assert.deepEqual(opened.project.singleJerseyCamProgram, saved.singleJerseyCamProgram);
      } finally { opened.registry.clear(); }
    }
  });
  const invalidLengthProjects = [
    ["future version", data => { data.version = 999; }],
    ["future capability", data => { data.requiredCapabilities = ["future-v2"]; }],
    ["missing capability", data => { delete data.requiredCapabilities; }],
    ["missing format markers", data => { delete data.format; delete data.version; delete data.requiredCapabilities; }],
    ["v2 new mode", data => { data.version = 2; }],
    ["unknown mode", data => { data.singleJerseyCamProgram.feeds[0].yarns[1].lengthInputMode = "future"; }],
  ];
  for (const field of ["relaxedLengthCmPer100Needles", "draftRatio"]) {
    for (const value of [0, -1, "", null, "invalid", NaN, Infinity]) {
      invalidLengthProjects.push([`${field}=${String(value)}`, data => {
        data.singleJerseyCamProgram.feeds[0].yarns[1][field] = value;
      }]);
    }
  }
  for (const [name, modify] of invalidLengthProjects) {
    await check(`length contract: ${name} rejects atomically before state or assets change`, async () => {
      loadJSON(project("Preserve on rejection"));
      const before = await capture();
      const invalid = lengthProject();
      modify(invalid);
      assert.throws(() => loadJSON(invalid), /version|capabilit|format|mode|length|draft|positive/i);
      await unchanged(before);
    });
  }
  await check("C1: legacy design appearance is ignored; preview dimensions and machine facts remain", () => {
    const data = project("Machine remains", 501, 2);
    Object.assign(data, { repeats: "ignored legacy contents", yarnPalette: ["#ff0000"],
      yarnSequence: { width: 1, height: 2, pixels: [999, -1] }, yarnPlies: [{ lengthScaleY: 9 }] });
    assert.equal(loadJSON(data), true);
    assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [501, 2]);
    for (const key of ["chart", "repeats", "yarnSequence", "yarnPalette", "yarnPlies", "snapshots", "lastSnapshot"])
      assert.equal(Object.hasOwn(state(), key), false, `${key} is not runtime project state`);
    assert.equal(state().yarnLibrary[0].name, "Machine remains");
    assert.equal(state().workspaceMode, "machine");
    const saved = getProjectData();
    assert.deepEqual([saved.width, saved.height], [501, 2]);
    assert.deepEqual(saved.repeats, [{ bitmap: { width: 1, height: 1, pixels: [0] }, pos: [0, 0], area: [501, 2] }]);
    assert.deepEqual(saved.yarnSequence, { width: 1, height: 2, pixels: [0, 0] });
    assert.equal(saved.yarnPalette.length, 1);
    assert.ok(saved.yarnPlies.every(ply => ply.lengthScaleY === 1));
    saved.yarnPlies[0].color = "mutated output";
    assert.notEqual(getProjectData().yarnPlies[0].color, "mutated output", "compatibility shell owns copies");
  });
  await check("C1: Pattern-only JSON is rejected visibly with zero state writes", () => {
    loadJSON(project("Unchanged"));
    const before = state(); const beforeWrites = writes; const beforeAlerts = alerts;
    assert.equal(loadJSON({ width: 2, height: 3, repeats: [] }), false);
    assert.equal(state(), before); assert.equal(writes, beforeWrites);
    assert.equal(alerts, beforeAlerts + 1);
  });
  await check("C1: New atomically clears machines and resets range/Gauge, preserving Library and resources", async () => {
    loadJSON({ ...project("Retained", 7, 9), machineGauge: 64,
      singleJerseyCamProgram: { tracks: [["K"]] }, needleArrangement: [1], needleArrangementInputs: ["1", "", "", ""] });
    const before = await capture(); const library = state().yarnLibrary;
    const generation = state().projectGeneration; const beforeWrites = writes;
    newPattern();
    assert.equal(writes, beforeWrites + 1, "New is one business state commit");
    assert.equal(state().projectGeneration, generation + 1);
    assert.equal(state().singleJerseyCamProgram, null);
    assert.deepEqual(state().needleArrangement, []);
    assert.deepEqual(state().needleArrangementInputs, ["", "", "", ""]);
    assert.deepEqual([state().machineGauge, state().previewNeedleCount, state().previewCourseCount], [32, 48, 60]);
    assert.equal(state().workspaceMode, "machine");
    assert.equal(state().yarnLibrary, library);
    assert.equal(await yarnAssetRegistry.getBlob(before.ref), before.blob);
    assert.equal(stateModule.undo, undefined, "the obsolete Pattern-only undo has been removed");
  });
  yarnAssetRegistry.clear();
} finally { await server.close(); }

console.log(`${passed}/${passed + failures.length} project load lifecycle cases passed.`);
if (failures.length) process.exitCode = 1;
