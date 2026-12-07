import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "vite";

globalThis.Path2D ??= class Path2D {};
globalThis.devicePixelRatio ??= 1;
const alerts = [];
globalThis.window = { btoa: value => Buffer.from(value, "binary").toString("base64"),
  clearTimeout, setTimeout, location: { search: "" }, alert: message => alerts.push(message) };
globalThis.document = { createTreeWalker: () => ({}), title: "", documentElement: { lang: "" },
  getElementById: () => ({ getBoundingClientRect: () => ({ width: 600, height: 480 }) }) };
const read = path => fs.readFileSync(path, "utf8");
const server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
try {
  const stateModule = await server.ssrLoadModule("/src/state.js");
  const camActions = await server.ssrLoadModule("/src/actions/singleJerseyCamProgram.js");
  const { loadJSON, newPattern } = await server.ssrLoadModule("/src/actions/importers.js");
  const { view } = await server.ssrLoadModule("/src/views/view.js");
  const state = () => stateModule.GLOBAL_STATE;
  const fields = ["previewNeedleCount", "previewCourseCount", "machineGauge", "yarnLibrary",
    "singleJerseyCamProgram", "needleArrangement", "needleArrangementInputs", "yarnLengthSolverResults", "previewValidity"];
  const snapshotWorkspaceData = () => Object.fromEntries(fields.map(key => [key, state()[key]]));
  assert.equal(state().workspaceMode, "machine");
  assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [40, 40]);
  camActions.createSingleJerseyCamProgram(4, 3);
  stateModule.dispatch({ needleArrangementInputs: ["1", "22", "3", "44"], needleArrangement: [1, 2, 2, 3, 4, 4] });
  const beforeModeSwitch = snapshotWorkspaceData();
  const contents = structuredClone(beforeModeSwitch);
  for (const workspaceMode of ["machine", "yarns", "machine"]) {
    stateModule.dispatch({ workspaceMode }); view();
    assert.equal(state().workspaceMode, workspaceMode);
    assert.deepEqual(snapshotWorkspaceData(), contents, "switching visible pages preserves machine, library and results");
    for (const key of fields) assert.equal(state()[key], beforeModeSwitch[key], `${key} identity survives page switching`);
  }
  const before = state();
  assert.equal(loadJSON({ width: 6, height: 4, repeats: [{ bitmap: { width: 1, height: 1, pixels: [3] } }] }), false);
  assert.equal(state(), before, "a Pattern-only file is rejected without changing any machine or library data");
  assert.equal(alerts.length, 1);
  assert.equal(loadJSON({ width: 501, height: 4, singleJerseyCamProgram: { tracks: [["K"]] },
    needleArrangement: [1], needleArrangementInputs: ["1", "", "", ""] }), true);
  assert.equal(state().workspaceMode, "machine");
  assert.deepEqual([state().previewNeedleCount, state().previewCourseCount], [501, 4], "old positive dimensions are not clamped during import");
  const library = state().yarnLibrary;
  newPattern();
  assert.equal(state().workspaceMode, "machine");
  assert.equal(state().yarnLibrary, library);
  assert.deepEqual([state().previewNeedleCount, state().previewCourseCount, state().machineGauge], [40, 40, 32]);
  assert.equal(state().singleJerseyCamProgram, null);
  assert.deepEqual(state().needleArrangement, []);

  const stateSource = read("src/state.js"), viewSource = read("src/views/view.js");
  const taskbarSource = read("src/views/taskbar.js"), stylesSource = read("styles.css");
  assert.match(stateSource, /workspaceMode:\s*"machine"/);
  assert.match(taskbarSource, /id: "workspace-navigation",[\s\S]*?value: GLOBAL_STATE\.workbenchMode === "fabricTexture" \? "fabricTexture" : GLOBAL_STATE\.workspaceMode/);
  for (const mode of ["machine", "yarns"]) assert.match(taskbarSource, new RegExp(`value: "${mode}", label: label\\("workspace\\.${mode}"\\)`));
  assert.match(taskbarSource, /onChange: value => value === "fabricTexture" \? dispatch\(\{ workbenchMode: "fabricTexture" \}\)\s*: dispatch\(\{ workbenchMode: "classic2d", workspaceMode: value \}\)/);
  assert.doesNotMatch(taskbarSource + viewSource, /workspaceMode:\s*"pattern"|showLibrary|repeatCanvas|id="pattern-workspace"/);
  for (const forbidden of ["generateChart", "resolveSingleJerseyOperations", "createSingleJerseySimulationInput",
    "createSingleJerseyCamProgram", "deleteSingleJerseyCamProgram", "needleArrangement: []"])
    assert.equal(taskbarSource.includes(forbidden), false, `taskbar switching cannot call ${forbidden}`);
  assert.match(viewSource, /id="machine-workspace"/);
  assert.match(viewSource, /id="yarn-library-workspace"/);
  assert.match(viewSource, /workspace-hidden/);
  assert.equal((viewSource.match(/id="machine-workspace"/g) || []).length, 1);
  assert.equal((viewSource.match(/id="yarn-library-workspace"/g) || []).length, 1);
  assert.doesNotMatch(viewSource, /when\(\s*GLOBAL_STATE\.workspaceMode/,
    "switching pages preserves the core DOM surfaces");
  assert.match(stylesSource, /\.workspace-hidden\s*\{[^}]*display:\s*none\s*!important;/s);
  assert.match(stylesSource, /\.workspace-panel\.workspace-hidden\s*\{[^}]*display:\s*flex\s*!important;[^}]*position:\s*absolute\s*!important;[^}]*visibility:\s*hidden;[^}]*pointer-events:\s*none;/s);
  assert.match(stylesSource, /#machine-workspace\s*\{/);
  const translationsSource = read("src/i18n/translations.js");
  for (const key of ["project.workspace", "workspace.machine", "workspace.yarns"])
    assert.equal((translationsSource.match(new RegExp(`"${key}"`, "g")) || []).length, 4, `${key} is translated in every supported language`);
  assert.equal(JSON.parse(read("package.json")).scripts["validate:workspace-mode"], "node scripts/validate-workspace-mode.mjs");
  console.log("PASS: Machine and Yarn Library workspaces preserve facts, results, DOM identity and project landing behavior.");
} finally { await server.close(); }
