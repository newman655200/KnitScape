// M2-2a §8.1. Use the real project codec, state, actions and Lit controls.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";
import { rendered } from "./fixtures/project-session-ui/render.mjs";

const chart = rows => ({ rows, firstFeedAtBottom: true });
const tile = ["TKTK", "KKKK", "KTKT", "KKKK"];
const pique = chart([...tile, ...tile].map(row => row.repeat(2)));
const plain = chart(Array(8).fill("KKKKKKKK"));
const invalid = structuredClone(plain);
invalid.rows[2] = "MMMMMMMM";
const piqueTracks = ["TKKKTKKK", "KKTKKKTK"];
const trackRows = plan => plan.tracks.map(track => track.join(""));
const codes = plan => plan.issues.map(issue => issue.code);

async function check(label, run) {
  const result = await run();
  console.log("PASS", label, JSON.stringify(result));
}

globalThis.Path2D = class {};
globalThis.window = { location: { search: "" }, addEventListener() {}, removeEventListener() {} };
const server = await createServer({
  appType: "custom", logLevel: "silent", server: { middlewareMode: true },
  ...(process.env.KNITSCAPE_TEST_CACHE_DIR && { cacheDir: join(process.env.KNITSCAPE_TEST_CACHE_DIR, "pattern-chart-vite") }),
});
try {
  const [state, session, codec, exporters, importers, cam, actions, domain, machine, view, panel] = await Promise.all([
    "/src/state.js", "/src/actions/projectSession.js", "/src/actions/projectPackage.js",
    "/src/actions/exporters.js", "/src/actions/importers.js", "/src/actions/singleJerseyCamProgram.js",
    "/src/actions/patternChartActions.js", "/src/domain/patternChart.js", "/src/domain/singleJerseyMachine.js",
    "/src/views/patternChartCard.js", "/src/views/knittabilityPanel.js",
  ].map(file => server.ssrLoadModule(file)));
  const current = () => state.GLOBAL_STATE;
  const program = () => current().singleJerseyCamProgram;
  const machineInput = () => ({ camProgram: program(), needleArrangement: current().needleArrangement });
  const settings = () => ({ ...machineInput(), needleArrangementInputs: current().needleArrangementInputs });
  const plan = () => domain.planPatternChart({ ...machineInput(), chart: current().patternChart,
    knittabilitySettings: current().knittabilitySettings });
  const card = () => rendered(view.patternChartCard());
  let writes = 0;
  state.StateMonitor.register([() => ({ syncState() { writes++; } })]);
  session.initializeProjectSession({ getProjectData: exporters.getProjectData, getState: current,
    dispatch: state.dispatch, subscribe: syncState => state.StateMonitor.register([() => ({ syncState })]) });

  await check("(a) normalize", () => {
    const copy = domain.normalizePatternChart(pique);
    assert.deepEqual(copy, pique);
    assert.notEqual(copy, pique);
    assert.notEqual(copy.rows, pique.rows);
    assert.equal(domain.normalizePatternChart(undefined), null);
    assert.equal(domain.normalizePatternChart(null), null);
    const bad = [chart([]), chart([""]), chart(["K", "KK"]), chart(["P"]), chart(["K".repeat(49)]),
      chart(Array(49).fill("K")), { ...pique, firstFeedAtBottom: 1 }];
    for (const value of bad) assert.throws(() => domain.normalizePatternChart(value), TypeError);
    return { rejected: bad.length };
  });

  await check("(b) project round trip and dirty state", async () => {
    const empty = exporters.getProjectData();
    assert.equal(current().patternChart, null);
    assert.equal(Object.hasOwn(empty, "patternChart"), false);
    assert.equal(session.isProjectDirty(), false);
    const top = { ...pique, firstFeedAtBottom: false };
    state.dispatch({ patternChart: top });
    assert.equal(session.isProjectDirty(), true);
    assert.deepEqual(codec.prepareProjectForSave({ ...empty, patternChart: top }).patternChart, top);
    const saved = exporters.getProjectData();
    assert.deepEqual(saved.patternChart, top);
    const { project, registry } = await codec.readProjectPackage(await codec.createProjectPackage(saved));
    assert.deepEqual(project.patternChart, top);
    assert.equal(project.version, 2);
    assert.equal(project.requiredCapabilities, undefined);
    assert.equal(importers.loadJSON(empty), true);
    assert.equal(current().patternChart, null);
    assert.equal(importers.loadJSON(project, registry), true);
    assert.deepEqual(current().patternChart, top);
    assert.equal(session.isProjectDirty(), false);
    state.dispatch({ patternChart: pique });
    assert.equal(session.isProjectDirty(), true, "orientation alone is a project edit");
    const before = current();
    assert.throws(() => importers.loadJSON({ ...empty, patternChart: chart(["P"]) }), TypeError);
    assert.equal(current(), before, "invalid chart must not partially replace the project");
    return { version: project.version, firstFeedAtBottom: project.patternChart.firstFeedAtBottom };
  });

  const sop = await codec.readProjectPackage(new Blob([readFileSync("public/current-SOP.knitscape")]));
  function openSop(patternChart = pique) {
    assert.equal(importers.loadJSON({ ...sop.project, knittabilitySettings: undefined, patternChart },
      sop.registry.fork()), true);
  }
  function apply(result, index = 0) {
    const before = writes;
    const original = structuredClone(current().patternChart);
    actions.applyPatternChartPlan(result.plans[index], result);
    assert.equal(writes - before, 1, "atomic application");
    assert.deepEqual(current().patternChart, original);
    assert.deepEqual(program().tracks, result.plans[index].tracks);
    assert.deepEqual(current().yarnLengthSolverResults, []);
    assert.equal(current().previewValidity, "DESIGN_PREVIEW");
  }

  await check("(c) compare chart with SOP over cyclic shifts", () => {
    openSop(null);
    assert.deepEqual(trackRows(program()), ["KKKKKKTT", "KKKKTTKK", "KKTTKKKK", "TTKKKKKK"]);
    assert.deepEqual(current().needleArrangement, [1, 2, 3, 4]);
    const generated = domain.patternChartFromMachine(machineInput());
    const rows = machine.resolveSingleJerseyOperations(program(), current().needleArrangement, 8, 8);
    assert.deepEqual(generated, chart(rows.map(row => row.join(""))));
    state.dispatch({ patternChart: generated });
    const same = plan();
    assert.deepEqual(same.comparison, { sameAsMachine: true, differentCells: 0, shift: 0 });
    assert.equal(same.plans.length, 1);
    assert.deepEqual(same.plans[0].alsoMatches, ["newArrangement"]);
    state.dispatch({ patternChart: pique });
    const different = plan().comparison;
    assert.deepEqual(different, { sameAsMachine: false, differentCells: 16, shift: 1 });
    return { same: same.comparison, different };
  });

  await check("(d) two pique plans, recommended keep", () => {
    const before = structuredClone(current());
    const result = plan();
    assert.deepEqual(current(), before);
    assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
    assert.deepEqual([result.periodNeedles, result.periodFeeds, result.feedCount, result.feedCountChanged], [2, 4, 8, false]);
    assert.deepEqual(result.plans.map(p => [p.id, p.feasible, p.recommended]),
      [["keepArrangement", true, true], ["newArrangement", true, false]]);
    const [keep, fresh] = result.plans;
    assert.deepEqual(trackRows(keep), [...piqueTracks, ...piqueTracks]);
    assert.equal(keep.changedCamCells, 16);
    assert.deepEqual(codes(keep), ["IDENTICAL_TRACKS", "IDENTICAL_TRACKS", "MACHINE_VALUE_UNKNOWN"]);
    assert.deepEqual(fresh.needleArrangement, [1, 2]);
    assert.deepEqual(trackRows(fresh), piqueTracks);
    return result.plans.map(p => ({ id: p.id, recommended: p.recommended, tracks: trackRows(p), issues: codes(p) }));
  });

  await check("(e) apply keep and undo", () => {
    state.dispatch({ needleArrangementInputs: ["12", "34", "", ""],
      yarnLengthSolverResults: [{ status: "CONVERGED" }], previewValidity: "VALIDATED" });
    const before = structuredClone(settings());
    const oldFeeds = program().feeds;
    const revision = current().feedYarnStructureRevision;
    apply(plan());
    assert.equal(program().feeds.length, 8);
    assert.deepEqual(program().feeds, before.camProgram.feeds);
    program().feeds.forEach((feed, i) => assert.notEqual(feed.yarns, oldFeeds[i].yarns));
    assert.equal(current().feedYarnStructureRevision, revision);
    assert.deepEqual(current().needleArrangement, [1, 2, 3, 4]);
    assert.deepEqual(current().needleArrangementInputs, ["1234", "", "", ""]);
    const { comparison } = plan();
    assert.deepEqual(comparison, { sameAsMachine: true, differentCells: 0, shift: 0 });
    assert.equal(actions.getAppliedPatternChartPlan().id, "keepArrangement");
    assert.match(card().find("pattern-chart-revert").text, /撤销/);
    const applied = writes;
    assert.equal(actions.undoPatternChartPlan(), true);
    assert.equal(writes - applied, 1, "atomic undo");
    assert.deepEqual(settings(), before);
    assert.equal(actions.getAppliedPatternChartPlan(), null);
    return { comparison, restored: current().needleArrangementInputs };
  });

  await check("(f) apply new arrangement", () => {
    openSop();
    apply(plan(), 1);
    assert.deepEqual(current().needleArrangement, [1, 2]);
    assert.deepEqual(current().needleArrangementInputs, ["12", "", "", ""]);
    assert.deepEqual(trackRows(program()), piqueTracks);
    return { arrangement: current().needleArrangement, tracks: trackRows(program()) };
  });

  await check("(g) six feeds to four", () => {
    openSop();
    cam.resizeSingleJerseyCamProgram(4, 6);
    // Make the slots distinguishable even when all SOP lengths are identical.
    for (let i = 0; i < 6; i++) assert.ok(cam.setSingleJerseyFeedYarnLength(i, 0, 20 + i).ok);
    const expected = structuredClone(program().feeds.slice(0, 4));
    const result = plan();
    assert.equal(result.feedCount, 4);
    assert.equal(result.feedCountChanged, true);
    assert.deepEqual(result.feedSource, [0, 1, 2, 3]);
    const revision = current().feedYarnStructureRevision;
    apply(result);
    assert.equal(current().feedYarnStructureRevision, revision + 1);
    assert.deepEqual(program().feeds, expected);
    return { feedSource: result.feedSource, feeds: program().feeds.length };
  });

  await check("(h) one needle written as four", () => {
    openSop(plain);
    const result = plan();
    const fresh = result.plans[1];
    assert.equal(fresh.id, "newArrangement");
    assert.deepEqual(fresh.needleArrangement, [1]);
    assert.deepEqual(fresh.writtenArrangement, [1, 1, 1, 1]);
    apply(result, 1);
    assert.deepEqual(current().needleArrangement, fresh.writtenArrangement);
    assert.deepEqual(current().needleArrangementInputs, ["1111", "", "", ""]);
    const rows = machine.resolveSingleJerseyOperations(program(), current().needleArrangement, 8, 8);
    assert.deepEqual(rows.map(row => row.join("")), plain.rows);
    return fresh.writtenArrangement;
  });

  function checkApply(page, text, disabled) {
    const button = page.find("pattern-chart-apply");
    assert.equal(button.text, text);
    assert.equal(Object.hasOwn(button.attrs, "disabled"), disabled);
  }
  await check("(i) no loops in feed three", () => {
    openSop(invalid);
    const result = plan();
    assert.deepEqual([result.periodNeedles, result.periodFeeds, result.feedCount, result.feedCountChanged], [1, 6, 6, true]);
    assert.equal(result.plans.length, 2);
    for (const item of result.plans) {
      assert.equal(item.feasible, false);
      assert.equal(item.recommended, false);
      const error = item.issues.find(issue => issue.code === "FEED_WITHOUT_LOOPS");
      assert.equal(error.severity, "error");
      assert.deepEqual(error.locations, [{ feed: 3 }]);
    }
    checkApply(card(), "这个方案不能应用", true);
    return result.plans.map(codes);
  });

  await check("(j) create a cam with default yarns", () => {
    importers.newPattern();
    state.dispatch({ patternChart: pique });
    assert.deepEqual(machineInput(), { camProgram: null, needleArrangement: [] });
    const result = plan();
    assert.deepEqual(result.plans.map(p => p.id), ["newArrangement"]);
    assert.equal(result.plans[0].recommended, true);
    assert.equal(result.feedCount, 4);
    assert.equal(result.feedSource, null);
    assert.equal(result.comparison, null);
    const revision = current().feedYarnStructureRevision;
    apply(result);
    assert.equal(current().feedYarnStructureRevision, revision + 1);
    assert.deepEqual(trackRows(program()), ["TKKK", "KKTK"]);
    assert.deepEqual(program().feeds, cam.normalizeSingleJerseyCamProgram({ tracks: program().tracks }).feeds);
    return { tracks: trackRows(program()), feeds: program().feeds.length };
  });

  await check("(k) invalidate application undo", () => {
    const verify = () => {
      assert.equal(actions.getAppliedPatternChartPlan(), null);
      assert.ok(!card().controls.some(item => item.attrs.id === "pattern-chart-revert"));
    };
    openSop();
    apply(plan());
    cam.cycleSingleJerseyCamOperation(0, 0);
    verify();
    openSop();
    apply(plan());
    const identical = exporters.getProjectData();
    assert.equal(importers.loadJSON(identical), true);
    verify();
    openSop();
    apply(plan());
    importers.newPattern();
    assert.equal(current().patternChart, null);
    verify();
    return ["cam edit", "reopen", "new"];
  });

  await check("(l) chart buttons, orientation, plan controls, issues and summary", () => {
    const cells = page => page.controls.filter(item => item.tag === "button" && "data-chart-row" in item.attrs);
    const verifyOrder = page => {
      const { rows, firstFeedAtBottom } = current().patternChart;
      const buttons = cells(page), width = rows[0].length;
      assert.equal(buttons.length, width * rows.length);
      buttons.forEach(({ attrs }, i) => {
        const r = Math.floor(i / width);
        assert.equal(Number(attrs["data-chart-row"]), firstFeedAtBottom ? rows.length - r - 1 : r);
        assert.equal(Number(attrs["data-chart-column"]), i % width);
      });
    };
    openSop();
    const page = card();
    verifyOrder(page);
    const keep = page.controls.find(item => item.attrs.role === "radio" && item.text.includes("沿用现有排针"));
    assert.match(keep.text, /★/);
    assert.equal(keep.attrs["aria-checked"], "true");
    assert.ok(page.controls.some(item => item.attrs.role === "radio" && item.text === "新排针"));
    assert.match(page.markup, /三角改 16 格/);
    assert.match(page.markup, /可以织/);
    for (const issue of plan().plans[0].issues) assert.ok(page.markup.includes(panel.formatKnittabilityIssue(issue, "zh-CN").text));
    checkApply(page, "应用这个方案", false);
    page.controls.find(item => item.attrs.role === "radio" && item.text === "最上面").fire("click");
    assert.deepEqual(current().patternChart, { ...pique, firstFeedAtBottom: false });
    verifyOrder(card());
    openSop(invalid);
    const blocked = card();
    assert.doesNotMatch(blocked.markup, /★/);
    const third = blocked.markup.split("</tr>").find(row => row.includes('data-chart-row="2"'));
    assert.match(third, /data-chart-column="7"[\s\S]*这一路不成圈/);
    assert.match(blocked.markup, /第 3 路所有针都是平针/);
    checkApply(blocked, "这个方案不能应用", true);
    const alternative = blocked.controls.find(item => item.attrs.role === "radio" &&
      item.attrs["aria-checked"] === "false" && /沿用现有排针|新排针/.test(item.text));
    alternative.fire("click");
    const switched = card();
    assert.ok(switched.controls.some(item => item.text === alternative.text && item.attrs["aria-checked"] === "true"));
    checkApply(switched, "这个方案不能应用", true);
    openSop(null);
    state.dispatch({ patternChart: domain.patternChartFromMachine(machineInput()) });
    checkApply(card(), "已经一样，不用应用", true);
    assert.match(card().markup, /沿用现有排针（与新排针相同）/);
    const summary = rendered(view.patternChartSummary());
    for (const text of ["4 针 × 8 路", "1234", "4 针道 × 8 路"]) assert.ok(summary.markup.includes(text), text);
    assert.equal(summary.controls.length, 0);
    return { cells: cells(page).length, orientations: 2, blockedPlans: 2 };
  });

  await check("(m) domain dependencies", () => {
    const source = readFileSync(new URL("../src/domain/patternChart.js", import.meta.url), "utf8");
    const imports = [...source.matchAll(/\bimport\s+(?:[^;]*?\bfrom\s*)?["']([^"']+)["']/g)].map(match => match[1]);
    assert.doesNotMatch(source, /\bimport\s*\(/);
    assert.deepEqual(imports.sort(), ["./singleJerseyDerivation.js", "./singleJerseyMachine.js"]);
    return imports;
  });
} finally {
  await server.close();
}
