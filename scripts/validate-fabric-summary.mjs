// M2-2a rollback §4. The fabric summary stays; the pattern chart is gone.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";
import { rendered } from "./fixtures/project-session-ui/render.mjs";

async function check(label, run) {
  const result = await run();
  console.log("PASS", label, JSON.stringify(result));
}

// Row values in order, with tags removed.
function summaryRows(markup) {
  return [...markup.matchAll(/<div class="ios-row">\s*<span>([^<]*)<\/span><span class="ios-summary-value">([\s\S]*?)<\/span><\/div>/g)]
    .map(match => [match[1].trim(), match[2].replace(/<\/div>/g, "|").replace(/<[^>]*>/g, "").trim().replace(/\|$/, "")]);
}

globalThis.Path2D = class {};
globalThis.window = { location: { search: "" }, addEventListener() {}, removeEventListener() {} };
const server = await createServer({
  appType: "custom", logLevel: "silent", server: { middlewareMode: true },
  ...(process.env.KNITSCAPE_TEST_CACHE_DIR && { cacheDir: join(process.env.KNITSCAPE_TEST_CACHE_DIR, "fabric-summary-vite") }),
});
try {
  const [state, session, codec, exporters, importers, view, i18n, { translations }] = await Promise.all([
    "/src/state.js", "/src/actions/projectSession.js", "/src/actions/projectPackage.js",
    "/src/actions/exporters.js", "/src/actions/importers.js", "/src/views/fabricSummary.js", "/src/i18n/index.js",
    "/src/i18n/translations.js",
  ].map(file => server.ssrLoadModule(file)));
  const current = () => state.GLOBAL_STATE;
  const t = key => i18n.t(key, current().language);
  const summary = () => {
    const result = rendered(view.fabricSummary());
    assert.equal(result.controls.length, 0, "the summary is read-only");
    return summaryRows(result.markup);
  };
  session.initializeProjectSession({ getProjectData: exporters.getProjectData, getState: current,
    dispatch: state.dispatch, subscribe: syncState => state.StateMonitor.register([() => ({ syncState })]) });
  state.dispatch({ language: "zh-CN" });
  const sop = await codec.readProjectPackage(new Blob([readFileSync("public/current-SOP.knitscape")]));
  const openSop = () => assert.equal(importers.loadJSON(structuredClone(sop.project), sop.registry.fork()), true);

  await check("(a) SOP summary rows", () => {
    openSop();
    const rows = summary();
    assert.deepEqual(rows, [
      [t("needleArrangement.title"), "1234"],
      [t("camProgram.title"), "4 针道 × 8 路"],
      [t("fabricSummary.yarns"), "N6/W(6040) + 20D裸氨纶"],
      [t("fabricBake.massShare"), "N6/W(6040) 91.2%|20D裸氨纶 8.8%"],
    ]);
    assert.ok(!rows.some(([name]) => name.includes("组织循环")));
    return rows;
  });

  await check("(b) new project shows dashes", () => {
    importers.newPattern();
    const rows = summary();
    assert.equal(current().singleJerseyCamProgram, null);
    assert.equal(rows[1][1], "—");
    assert.equal(rows[3][1], "—");
    return rows;
  });

  await check("(c) missing yarn length", () => {
    openSop();
    const cam = structuredClone(current().singleJerseyCamProgram);
    const plated = cam.feeds[0].yarns[1];
    assert.equal(plated.lengthInputMode, "relaxedWithDraft");
    delete plated.relaxedLengthCmPer100Needles;
    state.dispatch({ singleJerseyCamProgram: cam });
    const rows = summary();
    assert.equal(rows[3][1], t("fabricSummary.missing"));
    return rows[3];
  });

  await check("(d) old project with patternChart opens and saves without it", async () => {
    const tile = ["TKTK", "KKKK", "KTKT", "KKKK"];
    const patternChart = { rows: [...tile, ...tile].map(row => row.repeat(2)), firstFeedAtBottom: true };
    const { ZipReader, ZipWriter, BlobWriter, BlobReader, TextWriter } = await import("@zip.js/zip.js");
    // Repack the SOP with an a708d16-era manifest; PBR assets are copied as they are.
    const reader = new ZipReader(new BlobReader(new Blob([readFileSync("public/current-SOP.knitscape")])),
      { useWebWorkers: false });
    const writer = new ZipWriter(new BlobWriter("application/zip"), { level: 0, useWebWorkers: false });
    for (const entry of await reader.getEntries()) {
      if (entry.directory) continue;
      const data = entry.filename !== "project.json" ? await entry.getData(new BlobWriter())
        : new Blob([JSON.stringify({ ...JSON.parse(await entry.getData(new TextWriter())), patternChart })],
          { type: "application/json" });
      await writer.add(entry.filename, new BlobReader(data));
    }
    await reader.close();
    openSop();
    const expected = Object.fromEntries(["singleJerseyCamProgram", "needleArrangement", "needleArrangementInputs",
      "yarnLibrary"].map(key => [key, structuredClone(current()[key])]));
    const { project, registry } = await codec.readProjectPackage(await writer.close());
    assert.equal(project.patternChart.rows.length, 8, "the old field is really in the package");
    assert.equal(importers.loadJSON(project, registry), true);
    for (const key of ["singleJerseyCamProgram", "needleArrangement", "needleArrangementInputs"]) {
      assert.deepEqual(current()[key], expected[key], key);
    }
    assert.deepEqual(current().yarnLibrary.map(yarn => yarn.name), expected.yarnLibrary.map(yarn => yarn.name));
    assert.equal(Object.hasOwn(current(), "patternChart"), false);
    assert.equal(session.isProjectDirty(), false);
    const saved = exporters.getProjectData();
    assert.equal(Object.hasOwn(saved, "patternChart"), false);
    assert.equal(Object.hasOwn(codec.prepareProjectForSave(project), "patternChart"), false);
    const again = await codec.readProjectPackage(await codec.createProjectPackage(saved));
    assert.equal(Object.hasOwn(again.project, "patternChart"), false);
    again.registry.clear();
    assert.deepEqual(summary()[2], [t("fabricSummary.yarns"), "N6/W(6040) + 20D裸氨纶"]);
    return { keys: Object.keys(again.project).length };
  });

  await check("(e) no pattern chart left", () => {
    const files = dir => readdirSync(dir).flatMap(name => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });
    const sources = [...files("src"), ...files("scripts"), "styles.css"].filter(path => /\.(m?js|css|html)$/.test(path) &&
      !path.endsWith("validate-fabric-summary.mjs"));
    const hits = sources.filter(path => /patternChart|pattern-chart|ios-chart-/.test(readFileSync(path, "utf8")));
    assert.deepEqual(hits, []);
    for (const [language, table] of Object.entries(translations)) {
      assert.deepEqual(Object.keys(table).filter(key => key.startsWith("patternChart.")), [], language);
      for (const key of ["title", "camSize", "yarns", "varies", "missing"]) {
        assert.equal(typeof table[`fabricSummary.${key}`], "string", `${language} fabricSummary.${key}`);
      }
    }
    return { files: sources.length, languages: Object.keys(translations).length };
  });
} finally {
  await server.close();
}
