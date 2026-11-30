// U-2: task §5.2, U-0 approval and U-1 continuation ruling.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

for (const file of ["src/ui/iosControls.js", "src/views/feedYarnTable.js",
  "src/views/yarnLengthBatchSheet.js", "src/views/yarnLengthDetailsSheet.js",
  "src/views/knittabilityPanel.js", "src/views/knittabilitySettingsSheet.js"]) {
  assert.ok(existsSync(file), `U-2 requires ${file}`);
}

import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "vite";

// Render the evaluated Lit tree without a browser; invoke the same bound handlers.
// Ref callbacks are deliberately not mounted; native-dialog focus is checked in the browser.
function renderMarkup(value, handlers = []) {
  if (value?.strings) {
    return value.values.reduce((text, item, index) => {
      let prefix = value.strings[index];
      const event = prefix.match(/@([\w-]+)=$/), property = prefix.match(/\.([\w-]+)=$/);
      const boolean = prefix.match(/\?([\w-]+)=$/);
      if (event) {
        const key = handlers.push(item) - 1;
        return text + prefix.replace(/@[\w-]+=$/, `data-event-${event[1]}="${key}"`);
      }
      if (boolean) return text + prefix.replace(/\?[\w-]+=$/, item ? boolean[1] : "");
      if (property) prefix = prefix.replace(/\.[\w-]+=$/, `${property[1]}=`);
      const content = renderMarkup(item, handlers);
      return text + prefix + (/\b[\w-]+=$/.test(prefix) ? `"${content.replaceAll('"', '&quot;')}"` : content);
    }, "") + value.strings.at(-1);
  }
  if (Array.isArray(value)) return value.map(item => renderMarkup(item, handlers)).join("");
  if (value?.values) {
    if (Array.isArray(value.values[0]) && typeof value.values.at(-1) === "function")
      return value.values[0].map((item, i) => renderMarkup(value.values.at(-1)(item, i), handlers)).join("");
    return value.values.map(item => renderMarkup(item, handlers)).join("");
  }
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : "";
}
function rendered(view) {
  const handlers = [], markup = renderMarkup(view, handlers), controls = [];
  for (const match of markup.matchAll(/<(button|input|select|textarea|form)\b([^>]*)>/g)) {
    const attrs = Object.fromEntries([...match[2].matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)]
      .map(item => [item[1], item[2] ?? item[3] ?? item[4] ?? ""]));
    controls.push({ tag: match[1], attrs,
      text: markup.slice(match.index + match[0].length).split(`</${match[1]}>`)[0].replace(/<[^>]*>/g, "").trim(),
      fire(type, values = {}) {
        const handler = handlers[Number(attrs[`data-event-${type}`])];
        assert.equal(typeof handler, "function", `actual ${type} handler for ${attrs.id ?? attrs['aria-label']}`);
        const node = { value: attrs.value ?? "", checked: false, validity: { badInput: false },
          setCustomValidity(message) { this.validationMessage = message; }, reportValidity() { return !this.validationMessage; },
          checkValidity() { return !this.validationMessage; }, focus() {},
          closest() { return { matches: () => false, close() {}, hidePopover() {} }; }, ...values };
        const event = { currentTarget: node, target: node, preventDefault() {}, stopPropagation() {}, ...values.event };
        handler(event); return node;
      } });
  }
  return { markup, controls, find(id) { const control = controls.find(item => item.attrs.id === id);
    assert.ok(control, `rendered control #${id}`); return control; } };
}
const timers = new Map(); let timer = 0;
globalThis.window = { innerWidth: 1600, location: { search: "" }, alert() {},
  setTimeout(fn) { timers.set(++timer, fn); return timer; }, clearTimeout(id) { timers.delete(id); },
  addEventListener() {}, removeEventListener() {} };
globalThis.Path2D = class {};
globalThis.devicePixelRatio = 1;
const nodes = new Map();
globalThis.document = { createTreeWalker: () => ({}), documentElement: { lang: "", style: { setProperty() {} } },
  addEventListener() {}, removeEventListener() {}, querySelector: () => null,
  getElementById(id) {
    if (!nodes.has(id)) nodes.set(id, { id, style: {}, width: 640, height: 480, hidden: true,
      getBoundingClientRect: () => ({ width: 640, height: 480, left: 0, top: 0 }),
      getContext: () => ({ clearRect() {}, save() {}, restore() {}, stroke() {} }),
      scrollIntoView() {}, focus() {}, querySelector: () => null });
    return nodes.get(id);
  } };
function flush() { const jobs = [...timers.values()]; timers.clear(); jobs.forEach(fn => fn()); }
const server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true } });
let runtime, registry;
try {
  const [state, importers, codec, taskbarModule, camView, feedView, panel, settingsView, settingsAction,
    batchSheet, domain, translations, assets] = await Promise.all([
    "/src/state.js", "/src/actions/importers.js", "/src/actions/projectPackage.js", "/src/views/taskbar.js",
    "/src/views/singleJerseyCamProgramEditor.js", "/src/views/feedYarnTable.js", "/src/views/knittabilityPanel.js",
    "/src/views/knittabilitySettingsSheet.js", "/src/actions/knittabilitySettings.js", "/src/views/yarnLengthBatchSheet.js",
    "/src/domain/singleJerseyKnittability.js", "/src/i18n/translations.js", "/src/yarnTexture/yarnAssetRegistry.js",
  ].map(file => server.ssrLoadModule(file)));
  runtime = await server.ssrLoadModule("/src/components/runSimulation.js");
  const camActions = await server.ssrLoadModule("/src/actions/singleJerseyCamProgram.js");
  registry = assets.yarnAssetRegistry;
  const current = () => state.GLOBAL_STATE;
  const sop = await codec.readProjectPackage(new Blob([readFileSync("public/current-SOP.knitscape")]));
  assert.equal(importers.loadJSON(sop.project, sop.registry), true);
  state.StateMonitor.register([runtime.runSimulation()]);
  const initialCam = structuredClone(current().singleJerseyCamProgram);
  const initialArrangement = [...current().needleArrangement];
  let groups = 0;
  function group(name, run) { run(); groups++; console.log(`PASS ${name}`); }

  group("(a) toolbar labels, compact content and selected workbench/subpage radios", () => {
    for (const compact of [false, true]) {
      const bar = rendered(taskbarModule.taskbar({ compact }));
      const actions = bar.controls.filter(item => item.attrs['data-code-guide-key']?.startsWith('taskbar.'));
      assert.equal(actions.length, 5);
      for (const action of actions) {
        const expected = translations.translations['zh-CN'][action.attrs['data-code-guide-key']];
        assert.equal(action.attrs['aria-label'], expected); assert.equal(action.attrs.title, expected);
        assert.equal(action.text, compact ? '' : expected);
      }
    }
    const radios = () => rendered(taskbarModule.taskbar()).controls.filter(item => item.attrs.role === 'radio');
    assert.deepEqual(radios().filter(item => item.attrs['aria-checked'] === 'true').map(item => item.text), ['Classic 2D', '三角座 / 排针']);
    const machine = current().singleJerseyCamProgram;
    radios().find(item => item.text === '纱线库').fire('click');
    assert.equal(current().workspaceMode, 'yarns'); assert.equal(current().singleJerseyCamProgram, machine);
    assert.deepEqual(radios().filter(item => item.attrs['aria-checked'] === 'true').map(item => item.text), ['Classic 2D', '纱线库']);
    radios().find(item => item.text === 'PBR + 2.5D').fire('click');
    assert.equal(current().workbenchMode, 'pbr25d'); assert.equal(radios().length, 3);
    state.dispatch({ workbenchMode: 'classic2d', workspaceMode: 'machine' });
  });
  const defaultSettings = structuredClone(current().knittabilitySettings);
  const controlWith = (view, predicate) => { const control = rendered(view).controls.find(predicate); assert.ok(control, "expected real view control"); return control; };
  const buttonText = (view, text) => controlWith(view, item => item.tag === "button" && item.text.includes(text));
  group("(b) SOP conclusion, statistics, 16 rows and converged capsule; problem location", () => {
    assert.equal(current().previewValidity, "VALIDATED");
    const result = panel.getKnittabilityResult();
    assert.equal(panel.getKnittabilityResult(), result, "unchanged references reuse cached result");
    assert.deepEqual([result.stats.maxConsecutiveTucks.value, result.stats.maxHeldCourses.value, result.stats.maxFloatNeedles.value], [2, 2, 0]);
    assert.match(rendered(panel.knittabilityPanel()).markup, /可以织/);
    const table = rendered(feedView.feedYarnTable()).markup;
    assert.equal((table.match(/<tr data-feed=/g) ?? []).length, 16);
    assert.match(table, /纱长求解已收敛\s*16\s*\/\s*16/);
    const problem = structuredClone(initialCam);
    problem.tracks[2][4] = "M"; problem.tracks[2][5] = "M";
    state.dispatch({ singleJerseyCamProgram: problem, knittabilitySettings: {
      machine: { trackCount: 4, needleCount: 3216, feederCount: 90 },
      limits: { maxConsecutiveTucks: 2, maxHeldCourses: 3, maxFloatNeedles: null } } });
    const checked = panel.getKnittabilityResult();
    assert.equal(checked.issues.filter(issue => issue.severity === "error").length, 1);
    assert.equal(checked.issues.filter(issue => issue.severity === "warning").length, 1);
    assert.match(rendered(panel.knittabilityPanel()).markup, /有 1 个错误、1 个提醒/);
    const warning = checked.issues.find(issue => issue.code === "HELD_COURSES_OVER_LIMIT");
    assert.deepEqual(warning.locations, [{ needleType: 3, feed: 3 }]);
    panel.locateKnittabilityIssue(warning);
    for (let track = 0; track < 4; track++) for (let feed = 0; feed < 8; feed++)
      assert.equal(panel.getKnittabilityHighlight(track, feed), track === 2 && feed >= 2 && feed <= 5 ? "warning" : null);
    state.dispatch({ singleJerseyCamProgram: initialCam, knittabilitySettings: defaultSettings });
    assert.equal(panel.getKnittabilityHighlight(2, 2), null, "Cam edit clears highlights");
    flush();
  });
  group("(c) all 13 issue codes use structured values in four languages", () => {
    const cases = [
      ["MACHINE_CONFIG_INVALID", [], { kind: "NEEDLE_TYPE_EXCEEDS_TRACKS", needleType: 5, trackCount: 4 }, [5, 4]],
      ["FEED_WITHOUT_LOOPS", [{ feed: 6 }], {}, [6]],
      ["NEEDLE_TUCKS_WITHOUT_KNIT", [{ needleType: 3 }], {}, [3]],
      ["NEEDLE_OUT_OF_WORK", [{ needleType: 3 }], {}, [3]],
      ["UNUSED_TRACKS", [{ track: 2 }, { track: 4 }], {}, [2, 4]],
      ["IDENTICAL_TRACKS", [{ needleType: 2 }, { needleType: 4 }], {}, [2, 4]],
      ["CONSECUTIVE_TUCKS_OVER_LIMIT", [{ needleType: 3, feed: 4 }], { value: 5, limit: 2 }, [3, 4, 5, 2]],
      ["HELD_COURSES_OVER_LIMIT", [{ needleType: 3, feed: 4 }], { value: 5, limit: 2 }, [3, 4, 5, 2]],
      ["FLOAT_OVER_LIMIT", [{ feed: 3, needle: 4 }], { value: 5, limit: 2 }, [3, 4, 5, 2]],
      ["TRACKS_EXCEEDED", [], { maxNeedleType: 5, trackCount: 4 }, [5, 4]],
      ["NEEDLE_COUNT_NOT_DIVISIBLE", [], { needleCount: 13, cycleNeedles: 4 }, [13, 4]],
      ["FEEDER_COUNT_NOT_DIVISIBLE", [], { feederCount: 90, cycleFeeds: 8 }, [90, 8]],
      ["MACHINE_VALUE_UNKNOWN", [], { missing: ["trackCount", "needleCount", "feederCount"] }, []],
    ];
    assert.deepEqual(cases.map(row => row[0]).sort(), Object.keys(domain.KNITTABILITY_ISSUE_CODES).sort());
    for (const language of ["zh-CN", "zh-TW", "en", "vi"]) for (const [code, locations, details, expected] of cases) {
      const result = panel.formatKnittabilityIssue({ code, locations, details, message: "INTERNAL_ERROR_SENTINEL" }, language);
      assert.ok(result.text.trim().length > 5, `${code} ${language} has text`);
      assert.doesNotMatch(result.text, /knittability\.|\{[^}]+\}|INTERNAL_ERROR_SENTINEL/);
      for (const number of expected) assert.ok(result.text.includes(String(number)), `${code} ${language} includes ${number}`);
    }
    for (const language of ["zh-CN", "zh-TW", "en", "vi"]) {
      const result = panel.formatKnittabilityIssue({ code: "MACHINE_CONFIG_INVALID", locations: [], details: { kind: "OTHER" }, message: "INTERNAL_ERROR_SENTINEL" }, language);
      assert.doesNotMatch(result.text, /INTERNAL_ERROR_SENTINEL/); assert.equal(result.technicalText, "INTERNAL_ERROR_SENTINEL");
    }
  });
  group("(d) actual three-feed selection and two-step batch changes only three slots", () => {
    const initial = rendered(feedView.feedYarnTable());
    const batchButton = initial.controls.find(item => item.attrs.class?.includes("ios-batch-open"));
    assert.ok(Object.hasOwn(batchButton.attrs, "disabled"));
    for (const feed of [0, 1, 2]) controlWith(feedView.feedYarnTable(), item => item.attrs.name === "selected-feed" && item.attrs.value === String(feed)).fire("change", { checked: true });
    assert.deepEqual(feedView.getSelectedFeedIndices(), [0, 1, 2]);
    controlWith(feedView.feedYarnTable(), item => item.attrs.class?.includes("ios-batch-open")).fire("click");
    const choiceInputs = rendered(batchSheet.yarnLengthBatchSheet()).controls.filter(item => item.attrs.name === "ios-batch-yarn");
    assert.equal(choiceInputs.length, 2);
    choiceInputs[0].fire("change", { checked: true });
    buttonText(batchSheet.yarnLengthBatchSheet(), "下一步").fire("click");
    controlWith(batchSheet.yarnLengthBatchSheet(), item => item.attrs.name === "targetLength").fire("input", { value: "23.5" });
    assert.match(rendered(batchSheet.yarnLengthBatchSheet()).markup, /23 → <strong>23.5/);
    const before = structuredClone(current().singleJerseyCamProgram);
    controlWith(batchSheet.yarnLengthBatchSheet(), item => item.tag === "form").fire("submit");
    let changed = 0;
    current().singleJerseyCamProgram.feeds.forEach((feed, fi) => feed.yarns.forEach((yarn, yi) => {
      if (fi < 3 && yi === 0) { changed++; assert.equal(yarn.yarnLengthCmPer100Needles, 23.5); }
      else assert.deepEqual(yarn, before.feeds[fi].yarns[yi]);
    }));
    assert.equal(changed, 3); assert.deepEqual(feedView.getSelectedFeedIndices(), [0, 1, 2], "successful batch retains selection");
    camActions.resizeSingleJerseyCamProgram(4, 9);
    assert.deepEqual(feedView.getSelectedFeedIndices(), [], "structure revision clears selection");
  });
  group("(e) enabled demo closes on New, import, empty arrangement and null Cam", () => {
    for (const reset of [() => importers.newPattern(), () => importers.loadJSON(sop.project),
      () => state.dispatch({ needleArrangement: [] }), () => state.dispatch({ singleJerseyCamProgram: null })]) {
      importers.loadJSON(sop.project); flush();
      const menu = rendered(runtime.simulationView()).find("operation-demo-toggle");
      assert.equal(Object.hasOwn(menu.attrs, "disabled"), false);
      let swallowed = 0;
      rendered(runtime.simulationView()).find("structure-line-trial-toggle").fire("keydown", {
        event: { key: "ArrowUp", code: "ArrowUp", stopPropagation() { swallowed++; } } });
      assert.equal(swallowed, 0, "ordinary keys reach the menu navigation handler");
      menu.fire("click");
      assert.equal(rendered(runtime.simulationView()).find("operation-demo-toggle").attrs["aria-checked"], "true");
      reset();
      assert.equal(rendered(runtime.simulationView()).find("operation-demo-toggle").attrs["aria-checked"], "false");
      flush();
    }
    importers.newPattern(); flush();
    assert.equal(panel.getKnittabilityResult(), null);
    assert.match(rendered(panel.knittabilityPanel()).markup, /未检查/);
    assert.match(rendered(camView.singleJerseyCamProgramEditor()).markup, /还没有三角/);
    const empty = rendered(runtime.simulationView());
    assert.match(empty.markup, /class="simulation-empty-state"/);
    assert.ok(Object.hasOwn(empty.find("operation-demo-toggle").attrs, "disabled"));
  });
  group("(f) settings inputs save valid integers, clear to null and reject invalid drafts", () => {
    settingsView.openKnittabilitySettings();
    const needleInput = () => rendered(settingsView.knittabilitySettingsSheet()).find("knittability-machine-needleCount");
    assert.equal(current().knittabilitySettings.machine.needleCount, null);
    needleInput().fire("focus");
    needleInput().fire("input", { value: "1" });
    assert.equal(current().knittabilitySettings.machine.needleCount, 1, "valid draft applies immediately");
    needleInput().fire("input", { value: "1.5" });
    assert.equal(current().knittabilitySettings.machine.needleCount, null, "invalid continuation restores the value before this editing session");
    assert.equal(needleInput().attrs["aria-invalid"], "true");
    assert.match(rendered(settingsView.knittabilitySettingsSheet()).markup, /请输入正整数，或留空/);
    needleInput().fire("input", { value: "12" });
    assert.equal(current().knittabilitySettings.machine.needleCount, 12);
    assert.equal(needleInput().attrs["aria-invalid"], "false");
    needleInput().fire("blur");
    needleInput().fire("focus");
    needleInput().fire("input", { value: "1" });
    needleInput().fire("input", { value: "", validity: { badInput: true } });
    assert.equal(current().knittabilitySettings.machine.needleCount, 12, "unfinished exponent restores the new focus baseline");
    assert.equal(needleInput().attrs["aria-invalid"], "true");
    settingsView.openKnittabilitySettings();
    assert.equal(needleInput().attrs.value, "12");
    assert.equal(needleInput().attrs["aria-invalid"], "false");
    const input = () => rendered(settingsView.knittabilitySettingsSheet()).find("knittability-machine-trackCount");
    input().fire("input", { value: "4" }); assert.equal(current().knittabilitySettings.machine.trackCount, 4);
    input().fire("focus");
    for (const value of ["0", "-1", "1.5", "bad"]) {
      input().fire("input", { value }); assert.equal(current().knittabilitySettings.machine.trackCount, 4, value);
    }
    input().fire("input", { value: "", validity: { badInput: true } }); assert.equal(current().knittabilitySettings.machine.trackCount, 4);
    input().fire("input", { value: "" }); assert.equal(current().knittabilitySettings.machine.trackCount, null);
    input().fire("input", { value: "8" }); importers.newPattern();
    assert.deepEqual(current().knittabilitySettings, defaultSettings);
  });
  group("stale batch sheet rejects atomically and remains reviewable", () => {
    importers.loadJSON(sop.project); flush();
    controlWith(feedView.feedYarnTable(), item => item.attrs.name === 'selected-feed' && item.attrs.value === '0').fire('change', { checked: true });
    controlWith(feedView.feedYarnTable(), item => item.attrs.class?.includes('ios-batch-open')).fire('click');
    controlWith(batchSheet.yarnLengthBatchSheet(), item => item.attrs.name === 'ios-batch-yarn').fire('change', { checked: true });
    buttonText(batchSheet.yarnLengthBatchSheet(), '下一步').fire('click');
    camActions.resizeSingleJerseyCamProgram(4, 9);
    assert.deepEqual(feedView.getSelectedFeedIndices(), []);
    const stale = rendered(batchSheet.yarnLengthBatchSheet());
    assert.match(stale.markup, /纱线分配已改变，请重新勾选/);
    assert.ok(Object.hasOwn(stale.controls.find(item => item.attrs.type === 'submit').attrs, 'disabled'));
    const beforeCam = current().singleJerseyCamProgram, beforeResults = current().yarnLengthSolverResults;
    stale.controls.find(item => item.tag === 'form').fire('submit');
    assert.equal(current().singleJerseyCamProgram, beforeCam); assert.equal(current().yarnLengthSolverResults, beforeResults);
    assert.match(rendered(batchSheet.yarnLengthBatchSheet()).markup, /纱线分配已改变，请重新勾选/);
  });
  const detailsView = await server.ssrLoadModule('/src/views/yarnLengthDetailsSheet.js');
  group("solver details retain failure reasons and the row dot priority", () => {
    importers.loadJSON(sop.project); flush();
    const settled = current().yarnLengthSolverResults;
    for (const [status, failureReason, expected, color] of [
      ['ERROR', 'ERROR', '求解失败：solver integration fault', 'red'],
      ['MAX_ITERATIONS', 'MAX_ITERATIONS', '达到迭代上限，未在容差内收敛', 'red'],
      ['CONVERGED', 'PATH_NOT_APPLIED', '求解路径未能应用到当前预览', 'orange'],
    ]) {
      state.dispatch({ yarnLengthSolverResults: settled.map(result => result.feedIndex === 0 && result.yarnIndex === 0
        ? { ...result, status, failureReason, appliedToSimulation: false, errorMessage: 'solver integration fault' } : result) });
      detailsView.openYarnLengthDetailsSheet(0, 0);
      assert.ok(rendered(detailsView.yarnLengthDetailsSheet()).markup.includes(expected));
      assert.ok(rendered(feedView.feedYarnTable()).markup.includes(`ios-status-dot ios-dot-${color}`));
    }
    state.dispatch({ yarnLengthSolverResults: [] });
    assert.match(rendered(detailsView.yarnLengthDetailsSheet()).markup, /尚无当前结果|暂无当前结果|尚无当前状态|尚无求解结果/);
    assert.ok(rendered(feedView.feedYarnTable()).markup.includes('ios-status-dot ios-dot-gray'));
  });
  const libraryView = await server.ssrLoadModule('/src/views/yarnLibrary.js');
  const domainLibrary = await server.ssrLoadModule('/src/domain/yarnLibrary.js');
  const pbrView = await server.ssrLoadModule('/src/views/pbrWorkbench.js');
  group("(g) library owns material editing, assignment and protected deletion; PBR links to its selected yarn", () => {
    const sameAsset = (left, right) => String(left) === String(right);
    importers.loadJSON(sop.project); flush();
    const usedId = current().singleJerseyCamProgram.feeds[0].yarns[0].yarnId;
    const used = current().yarnLibrary.find(asset => String(asset.id) === String(usedId));
    assert.ok(used?.pbr, "real SOP used yarn carries PBR material controls");
    libraryView.openYarnLibraryForAsset(usedId);
    const library = () => rendered(libraryView.yarnLibraryWorkspace());
    assert.equal(library().find('yarn-library-name').attrs.value, used.name);
    assert.ok(library().find('yarn-library-color'));
    assert.equal(library().find('yarn-library-pbr-files').attrs.type, 'file');
    assert.ok(library().find('yarn-library-pbr-repeat'));
    assert.ok(Object.hasOwn(library().find('yarn-library-delete').attrs, 'disabled'), 'in-use yarn cannot be deleted');
    const camBeforeAssignment = current().singleJerseyCamProgram;
    library().find('yarn-library-assign').fire('click');
    assert.equal(current().pendingYarnId, used.id);
    assert.equal(current().workbenchMode, 'classic2d');
    assert.equal(current().workspaceMode, 'machine');
    assert.equal(current().singleJerseyCamProgram, camBeforeAssignment, 'choosing assignment does not yet change any feed');
    assert.match(rendered(feedView.feedYarnTable()).markup, /正在分配/);
    state.dispatch({ workbenchMode: 'pbr25d', pbrView: { ...current().pbrView, visibleYarnId: String(used.id) } });
    const pbr = rendered(pbrView.pbrWorkbench());
    assert.doesNotMatch(pbr.markup, /pbr-material-editor|yarn-library-color|yarn-library-pbr-files|纯色 \/ 回退颜色/);
    assert.match(pbr.markup, /pbr-length-summary/);
    assert.match(pbr.markup, /data-code-guide-key="yarn.performance"/);
    pbr.find('pbr-go-to-yarn-library').fire('click');
    assert.equal(current().workbenchMode, 'classic2d');
    assert.equal(current().workspaceMode, 'yarns');
    assert.equal(library().find('yarn-library-name').attrs.value, used.name);
    for (const visibleYarnId of [null, 'missing-yarn']) {
      state.dispatch({ workbenchMode: 'pbr25d', pbrView: { ...current().pbrView, visibleYarnId } });
      rendered(pbrView.pbrWorkbench()).find('pbr-go-to-yarn-library').fire('click');
      const { queryYarnLibrary } = domainLibrary;
      assert.equal(library().find('yarn-library-name').attrs.value,
        queryYarnLibrary(current().yarnLibrary, current().yarnLibraryQuery)[0].name, 'all/invalid PBR filter defaults to the first library row');
    }
    libraryView.openYarnLibraryForAsset(usedId);
    assert.match(library().markup, /第 1–8 路 · 纱线 1/);
    library().find('yarn-library-pbr-repeat').fire('change', { value: '12.5' });
    const usedMaterial = () => current().yarnLibrary.find(asset => sameAsset(asset.id, usedId)).pbr;
    assert.equal(usedMaterial().physicalRepeatLengthMm, 12.5);
    const beforeInvalidRepeat = usedMaterial();
    const invalidRepeat = library().find('yarn-library-pbr-repeat').fire('change', { value: '0' });
    assert.equal(usedMaterial(), beforeInvalidRepeat);
    assert.ok(invalidRepeat.validationMessage);
    const libraryCount = current().yarnLibrary.length;
    library().find('yarn-library-add').fire('click');
    const firstNew = current().yarnLibrary.at(-1);
    assert.equal(firstNew.name, translations.translations[current().language]['yarnLibrary.newName']);
    assert.equal(firstNew.category, 'OTHER');
    library().find('yarn-library-add').fire('click');
    const secondNew = current().yarnLibrary.at(-1);
    assert.notEqual(secondNew.name, firstNew.name, 'new default names remain unique');
    assert.equal(current().yarnLibrary.length, libraryCount + 2);
    library().find('yarn-library-name').fire('change', { value: 'U-3 test yarn' });
    const newAsset = () => current().yarnLibrary.find(asset => sameAsset(asset.id, secondNew.id));
    assert.equal(newAsset().name, 'U-3 test yarn');
    const beforeEmptyName = current().yarnLibrary;
    assert.ok(library().find('yarn-library-name').fire('change', { value: ' ' }).validationMessage);
    assert.equal(current().yarnLibrary, beforeEmptyName, 'empty name is not saved');
    library().find('yarn-library-category').fire('change', { value: 'T' });
    assert.equal(newAsset().category, 'T');
    library().find('yarn-library-color').fire('change', { value: '#123456' });
    assert.equal(newAsset().color, '#123456');
    assert.ok(!Object.hasOwn(library().find('yarn-library-delete').attrs, 'disabled'));
    library().find('yarn-library-delete').fire('click');
    assert.match(library().markup, /删除纱线“U-3 test yarn”？/);
    library().find('confirm-delete-yarn').fire('click');
    assert.equal(newAsset(), undefined);
    assert.equal(current().yarnLibrary.length, libraryCount + 1);
    assert.equal(library().find('yarn-library-name').attrs.value,
      domainLibrary.queryYarnLibrary(current().yarnLibrary, current().yarnLibraryQuery)[0].name);
    state.dispatch({ pendingYarnId: null, workbenchMode: 'classic2d', workspaceMode: 'machine' });
  });
  group("(h) software text has no internal labels; user asset names are preserved", () => {
    importers.loadJSON(sop.project); flush();
    state.dispatch({ yarnLibrary: current().yarnLibrary.map((asset, index) => ({ ...asset, name: `Asset ${index + 1}` })) });
    flush();
    for (const language of ['zh-CN', 'zh-TW', 'en', 'vi']) {
      state.dispatch({ language });
      const views = [camView.singleJerseyCamProgramEditor(), feedView.feedYarnTable(), panel.knittabilityPanel(),
        runtime.simulationView(), libraryView.yarnLibraryWorkspace()];
      for (const view of views) {
        const visible = rendered(view).markup.replace(/<details\b[\s\S]*?<\/details>/g, '').replace(/<[^>]*>/g, '');
        assert.doesNotMatch(visible, /Cam Program|CONVERGED|VALIDATED|DESIGN_PREVIEW|PARTIAL|INVALID|UNREACHABLE_TARGET|MAX_ITERATIONS|NOT_SET|INCOMPLETE/, language);
        if (language.startsWith('zh')) assert.doesNotMatch(visible, /Feed|Yarn/, language);
        assert.doesNotMatch(visible, /(?:iosFeed|iosBatch|knittability|classic)\.[A-Za-z]/, 'translated keys never leak');
      }
    }
    const name = 'User Yarn Feed CONVERGED';
    const usedYarnId = current().singleJerseyCamProgram.feeds[0].yarns[0].yarnId;
    state.dispatch({ language: 'zh-CN', yarnLibrary: current().yarnLibrary.map(asset => asset.id === usedYarnId ? { ...asset, name } : asset) });
    assert.ok(rendered(feedView.feedYarnTable()).markup.includes(name));
    assert.ok(rendered(libraryView.yarnLibraryWorkspace()).markup.includes(name));
  });
  group("(i) view templates retain ownership of text and markup nodes", () => {
    for (const directory of ["src/views", "src/ui"]) {
      for (const file of readdirSync(directory).filter(file => file.endsWith(".js"))) {
        assert.doesNotMatch(readFileSync(`${directory}/${file}`, "utf8"), /\.(textContent|innerHTML|innerText)\s*=/,
          `${directory}/${file} must not overwrite Lit-managed content`);
      }
    }
  });
  group("(j) stacked site scrolling overrides the global ID overflow rule", () => {
    const css = readFileSync("styles.css", "utf8");
    const media = css.match(/@media\s*\(max-width:\s*1099px\)\s*\{/g) ?? [];
    assert.ok(media.length, "1099px media query exists");
    const blocks = [...css.matchAll(/@media\s*\(max-width:\s*1099px\)\s*\{/g)].map(match => {
      let depth = 1, end = match.index + match[0].length;
      for (; depth && end < css.length; end++) {
        if (css[end] === "{") depth++;
        else if (css[end] === "}") depth--;
      }
      return css.slice(match.index + match[0].length, end - 1);
    });
    assert.ok(blocks.some(block => /\[data-ui="ios"\]#site\.ios-classic-site\s*\{[^}]*overflow-y:\s*auto/.test(block)),
      "stacked overflow-y:auto has the specified ID-level specificity inside the media query");
  });
  console.log(`classic2d-ios-ui: ${groups}/${groups} groups passed; (a)-(j), real SOP, issue positioning and actual UI handlers.`);
} finally { runtime?.stopSimulation(); registry?.clear(); await server.close(); delete globalThis.window; delete globalThis.document; }
