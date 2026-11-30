// Disposable CUA tab; all edits use visible controls and observations read DOM.
// Run setup(), filters(), crossFeed(), normal(), pair(), invalid(), mixed(), unreachable(), stale().
import { readYarnLengthBrowserState } from "./browser-yarn-length-feedback.mjs";

export async function quickSelectFeeds(tab, scope) {
  await tab.playwright.locator("#ios-quick-select").click();
  await tab.playwright.getByRole("menuitem", { name: { all: "全部路", odd: "单数路", even: "双数路", clear: "清除勾选" }[scope], exact: true }).click();
}

export function createYarnLengthBatchBrowserTest(tab, capture = async () => {}) {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const readings = [];
  const choice = feed => tab.playwright.locator(`input[name="selected-feed"][value="${feed}"]`);
  const input = (feed, yarn = 0) => tab.playwright.locator(`input[data-feed-index="${feed}"][data-yarn-index="${yarn}"]:not([data-length-field="draftRatio"])`);
  const apply = () => tab.playwright.locator('#ios-yarn-length-batch button[type="submit"]');
  const draft = () => tab.playwright.locator('#ios-yarn-length-batch input[name="targetLength"]');
  const read = () => readYarnLengthBrowserState(tab);
  async function commit(feed, yarn, value) {
    await input(feed, yarn).fill(""); await input(feed, yarn).pressSequentially(String(value));
    await tab.playwright.getByRole("heading", { name: "三角", exact: true }).click();
  }
  async function observe(name, validity) {
    let reading;
    for (let attempt = 0; attempt < 20; attempt++) {
      await tab.playwright.locator(`#feed-yarn-table [data-preview-validity="${validity}"]`).waitFor({ state: "visible", timeoutMs: 30000 });
      reading = await read();
      if (reading.validity === validity) break;
    }
    check(reading.validity === validity, `${name}: current validity`);
    readings.push({ testCase: name, ...reading });
    await capture(name, reading, await tab.screenshot({ fullPage: true }));
    return reading;
  }
  async function select(targets) {
    await quickSelectFeeds(tab, "clear");
    const feeds = [...new Set(targets.map(([feed]) => feed))];
    for (const feed of feeds) await choice(feed).check();
    const reading = await read();
    check(reading.selectedCount === feeds.length, "Exact selected feed count before opening the batch sheet");
    check(reading.selections.every(item => item.checked === feeds.includes(item.feed)), "Only the explicit feeds selected");
  }
  async function openBatch(targets) {
    const reading = await read();
    const targetRows = targets.map(([feed, yarn = 0]) => reading.rows.find(row => row.feed === feed && row.yarn === yarn));
    check(targetRows.every(row => row.yarnId === targetRows[0].yarnId), "R10: one yarn per batch request");
    await tab.playwright.locator(".ios-batch-open").click();
    await tab.playwright.getByRole("radio", { name: `纱线 · ${targetRows[0].name}`, exact: false }).check();
    await tab.playwright.getByRole("button", { name: "下一步：设置纱长", exact: true }).click();
  }
  async function batch(targets, value, name, validity) {
    await select(targets);
    await capture(`${name}-selected`, await read(), await tab.screenshot({ fullPage: true }));
    await openBatch(targets);
    await draft().fill(""); await draft().pressSequentially(String(value)); await apply().click();
    await tab.playwright.getByText(`已更新 ${targets.length} 处`, { exact: true }).waitFor({ state: "visible", timeoutMs: 30000 });
    check((await read()).feedback === `已更新 ${targets.length} 处`, `${name}: exact success count`);
    for (const [feed, yarn = 0] of targets) {
      await tab.playwright.locator(`.ios-solver-button[data-solver-feed="${feed}"][data-solver-yarn="${yarn}"][data-solver-target="${Number(value).toFixed(4)}"][data-solver-status="${validity === "VALIDATED" ? "CONVERGED" : "UNREACHABLE_TARGET"}"]`)
        .waitFor({ state: "visible", timeoutMs: 30000 });
    }
    const reading = await observe(name, validity);
    check(reading.selectedCount === new Set(targets.map(([feed]) => feed)).size && !reading.disabled,
      `${name}: R10 preserves selected feeds after success`);
    return reading;
  }
  const values = reading => reading.inputs.map(item => Number(item.value));
  const solved = (reading, expected) => check(reading.rows.every(row => row.status === "CONVERGED" &&
    row.applied === "已应用" && Math.abs(Number(row.solved) - expected(row)) <= 0.00079375), "Applied convergence");
  return {
    readings,
    async setup() {
      await tab.reload(); await tab.playwright.domSnapshot();
      await tab.playwright.getByRole("radio", { name: "三角座 / 排针", exact: true }).click();
      await tab.playwright.getByRole("button", { name: "新建三角", exact: true }).click();
      await tab.playwright.getByRole("textbox", { name: "排针第 1 段", exact: true }).fill("1234");
      await tab.playwright.getByRole("button", { name: "确认排针", exact: true }).click();
      for (let feed = 0; feed < 4; feed++) await commit(feed, 0, 23);
      const initial = await observe("initial-23", "VALIDATED"); solved(initial, () => 23);
      const empty = await observe("C", "VALIDATED");
      check(empty.disabled && empty.feedback === "先勾选路" && empty.selectedCount === 0, "C: zero-target feedback and disabled entry");
      check(JSON.stringify(empty.rows) === JSON.stringify(initial.rows), "C: no result changes");
      return empty;
    },
    async filters() {
      for (const [scope, selected] of [["odd", [0, 2]], ["even", [1, 3]], ["all", [0, 1, 2, 3]], ["clear", []]]) {
        await quickSelectFeeds(tab, scope);
        const reading = await read();
        check(reading.selections.every(item => !item.disabled && item.checked === selected.includes(item.feed)), `${scope}: R10 selects exactly the requested feeds`);
        check(reading.selectedCount === selected.length, `${scope}: exact feed count`);
      }
      await choice(0).check();
      check((await read()).selections.every(item => item.checked === (item.feed === 0)), "Explicit single-feed selection");
      await quickSelectFeeds(tab, "clear");
      return observe("filters", "VALIDATED");
    },
    async crossFeed() {
      const reading = await batch([[0], [2]], 27, "A", "VALIDATED");
      check(JSON.stringify(values(reading)) === "[27,23,27,23]", "A: cross-Feed isolation"); return reading;
    },
    async normal() {
      const reading = await batch([[0], [1], [2], [3]], 27, "F", "VALIDATED");
      check(values(reading).every(value => value === 27), "F: project targets"); solved(reading, () => 27); return reading;
    },
    async pair() {
      for (let feed = 0; feed < 4; feed++) await commit(feed, 0, 23);
      await tab.playwright.getByRole("radio", { name: "纱线库", exact: true }).click();
      await tab.playwright.domSnapshot();
      await tab.playwright.getByRole("textbox", { name: "名称", exact: true }).fill("Batch B");
      await tab.playwright.getByRole("button", { name: "新增纱线", exact: true }).click();
      await tab.playwright.getByRole("button", { name: "Batch B", exact: true }).click();
      await tab.playwright.getByRole("radio", { name: "三角座 / 排针", exact: true }).click();
      await tab.playwright.getByRole("button", { name: "在第 1 路添加纱线", exact: true }).press("Enter");
      await commit(0, 1, 18);
      await tab.playwright.locator(".ios-feed-assignment button").click();
      const reading = await batch([[0]], 25, "B", "VALIDATED");
      check(JSON.stringify(values(reading)) === "[25,18,23,23,23]", "B: sibling stays 18");
      check(reading.rows[1].target === "18.0000" && reading.rows[1].status === "CONVERGED", "B: sibling result target retained"); return reading;
    },
    async invalid() {
      await commit(0, 0, 23); await observe("E-before", "VALIDATED");
      await select([[0]]); await openBatch([[0]]);
      const before = await read();
      for (const value of ["-1", "0", "", "NaN", "Infinity", "abc"]) {
        await draft().fill(""); if (value) await draft().pressSequentially(value);
        // The new preview disables Apply for invalid input; Enter cannot write it.
        await draft().press("Enter");
        const rejected = await observe(value === "-1" ? "E" : `E-reject-${value || "empty"}`, "VALIDATED");
        check(rejected.feedback === "请输入有限正数纱长。" && rejected.applyDisabled, "E: finite-positive rejection and disabled Apply");
        check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows) && JSON.stringify(rejected.inputs) === JSON.stringify(before.inputs), "E: reject keeps every target/result");
      }
      await tab.playwright.locator("#ios-yarn-length-batch .ios-sheet-close").click();
      await quickSelectFeeds(tab, "clear"); return readings.at(-1);
    },
    async mixed() {
      const reading = await batch([[0], [1], [2]], 25, "H", "VALIDATED");
      check(JSON.stringify(values(reading)) === "[25,18,25,25,23]", "H: mixed targets, sibling untouched"); return reading;
    },
    async unreachable() {
      const partial = await batch([[0], [1], [2], [3]], 100, "G-partial", "PARTIAL");
      check(partial.rows.filter(row => row.yarn === 0).every(row => row.target === "100.0000" && row.status === "UNREACHABLE_TARGET" && row.applied === "未应用"), "G: valid 100 committed but not applied");
      check(partial.inputs[1].value === "18" && partial.rows[1].applied === "已应用", "G: untargeted successful sibling");
      const invalid = await batch([[0, 1]], 100, "G-invalid", "INVALID");
      check(invalid.rows.every(row => row.status === "UNREACHABLE_TARGET" && row.applied === "未应用"), "G: all unreachable"); return invalid;
    },
    async stale() {
      for (let feed = 0; feed < 4; feed++) await commit(feed, 0, 23);
      await commit(0, 1, 18); await observe("D-before", "VALIDATED");
      await select([[2], [0]]);
      const selected = await read();
      await tab.playwright.locator('tr[data-feed="0"][data-yarn="0"] .ios-yarn-pill').press("Enter");
      await tab.playwright.getByRole("button", { name: "Batch B", exact: true }).click();
      await tab.playwright.getByRole("radio", { name: "三角座 / 排针", exact: true }).click();
      await tab.playwright.locator('tr[data-feed="0"][data-yarn="0"] .ios-yarn-pill').press("Enter");
      const replacement = await observe("D-replaced", "VALIDATED");
      check(replacement.selections[0].yarnId !== selected.selections[0].yarnId, "D: actual slot replaced");
      check(replacement.selectedCount === 0 && replacement.disabled && replacement.feedback === "先勾选路", "D: structure change immediately invalidates all selected feeds");
      await tab.playwright.locator(".ios-batch-open").press("Enter");
      const rejected = await observe("D", "VALIDATED");
      check(rejected.selectedCount === 0 && rejected.disabled && (await tab.playwright.locator("#ios-yarn-length-batch[open]").count()) === 0, "D: stale selection cannot open or submit a batch");
      check(JSON.stringify(rejected.rows) === JSON.stringify(replacement.rows) && JSON.stringify(rejected.inputs) === JSON.stringify(replacement.inputs), "D: reject whole batch including earlier target"); return rejected;
    },
  };
}
