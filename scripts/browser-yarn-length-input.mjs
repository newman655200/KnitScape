// Replay through the Codex computer-use browser API on a disposable local tab.
// All edits use visible controls; observations only read DOM, never app state.
// Invoke setup(), rejectCase() for A/B/C, clear(), change(), pair() in order.
import { readYarnLengthBrowserState, selectYarnInputMode, useYarnRowMenu } from "./browser-yarn-length-feedback.mjs";
export function createYarnLengthInputBrowserTest(tab, capture = async () => {}) {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const readings = [];
  const inputFor = (feed, yarn = 0) => tab.playwright.locator(`input[data-feed-index="${feed}"][data-yarn-index="${yarn}"]:not([data-length-field="draftRatio"])`);
  const ratioFor = (feed, yarn = 0) => tab.playwright.locator(`input[data-feed-index="${feed}"][data-yarn-index="${yarn}"][data-length-field="draftRatio"]`);
  const blur = () => tab.playwright.getByRole("heading", { name: "三角", exact: true }).click();
  async function commit(feed, yarn, value) {
    await inputFor(feed, yarn).fill("");
    await inputFor(feed, yarn).pressSequentially(String(value));
    await blur();
  }
  const read = () => readYarnLengthBrowserState(tab);
  async function observe(name, validity) {
    await tab.playwright.locator(`#feed-yarn-table [data-preview-validity="${validity}"]`).waitFor({ state: "visible", timeoutMs: 30000 });
    const reading = await read();
    readings.push({ testCase: name, ...reading });
    await capture(name, reading, await tab.screenshot({ fullPage: true }));
    return reading;
  }
  return {
    readings,
    async setup() {
      await tab.reload();
      await tab.playwright.domSnapshot();
      await tab.playwright.getByRole("radio", { name: "三角座 / 排针", exact: true }).click();
      await tab.playwright.getByRole("button", { name: "新建三角", exact: true }).click();
      await tab.playwright.getByRole("textbox", { name: "排针第 1 段", exact: true }).fill("1234");
      await tab.playwright.getByRole("button", { name: "确认排针", exact: true }).click();
      for (let feed = 0; feed < 4; feed++) await commit(feed, 0, 23);
      const success = await observe("initial-23", "VALIDATED");
      check(success.rows.length === 4 && success.rows.every(row => row.target === "23.0000" &&
        row.status === "CONVERGED" && row.applied === "已应用"), "Initial 23 must be applied and validated");
      return success;
    },
    async rejectCase(name, value, enter = false) {
      const before = await read();
      await inputFor(0).fill("");
      await inputFor(0).pressSequentially(value);
      const draft = await read();
      check(draft.inputs[0].value === value && !draft.inputs[0].valid, `${name}: raw draft/custom validity`);
      check(draft.validity === before.validity && JSON.stringify(draft.rows) === JSON.stringify(before.rows), `${name}: draft must not update results`);
      if (enter) await inputFor(0).press("Enter");
      else await blur();
      const rejected = await observe(name, before.validity);
      check(rejected.inputs[0].value === before.inputs[0].value && rejected.inputs[0].notice.includes("未保存"), `${name}: restore target/show rejection`);
      check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows), `${name}: preserve all current solver feedback`);
      check(rejected.inputs.every((input, index) => input.value === before.inputs[index].value), `${name}: preserve sibling targets`);
      return rejected;
    },
    async rejectEmptyCase(name, enter = false) {
      const before = await read();
      // Real Backspace events retain the invalid draft until blur/Enter.
      await inputFor(0).press("End");
      for (let index = 0; index < before.inputs[0].value.length; index++) await inputFor(0).press("Backspace");
      const draft = await read();
      check(draft.inputs[0].value === "" && !draft.inputs[0].valid, `${name}: empty draft must not mean Clear`);
      check(JSON.stringify(draft.rows) === JSON.stringify(before.rows), `${name}: draft must preserve results`);
      if (enter) await inputFor(0).press("Enter");
      else await blur();
      const rejected = await observe(name, before.validity);
      check(rejected.inputs[0].value === before.inputs[0].value && rejected.inputs[0].notice.includes("未保存"), `${name}: restore target/show rejection`);
      check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows), `${name}: keep current results`);
      return rejected;
    },
    async clear() {
      await useYarnRowMenu(tab, 0, 0, "清除纱长");
      const first = await observe("D-one-clear", "VALIDATED");
      check(first.inputs[0].value === "" && first.inputs[0].notice === "目标已清除" &&
        first.rows[0].status === "NOT_SET" && first.rows[0].applied === "未应用", "D: explicit clear single target");
      for (let feed = 2; feed <= 4; feed++) {
        await useYarnRowMenu(tab, feed - 1, 0, "清除纱长");
      }
      const none = await observe("D-all-clear", "DESIGN_PREVIEW");
      check(none.inputs.every(input => input.value === "") && none.rows.every(row => row.status === "NOT_SET" &&
        row.solved === "—" && row.applied === "未应用"), "D: no targets must be design preview");
      return none;
    },
    async change() {
      for (let feed = 0; feed < 4; feed++) await commit(feed, 0, 23);
      await observe("E-before-23", "VALIDATED");
      await commit(0, 0, 27);
      const changed = await observe("E-after-27", "VALIDATED");
      check(changed.inputs[0].value === "27" && changed.rows[0].target === "27.0000" &&
        changed.rows[0].status === "CONVERGED" && Math.abs(Number(changed.rows[0].solved) - 27) <= 0.00079375,
        "E: valid 27 must commit and converge");
      await commit(0, 0, 23.14);
      const decimal = await observe("positive-decimal", "VALIDATED");
      check(decimal.inputs[0].value === "23.14" && decimal.rows[0].target === "23.1400", "Positive decimals must not be rounded by the input");
      return changed;
    },
    async pair() {
      await commit(0, 0, 23);
      await tab.playwright.getByRole("radio", { name: "纱线库", exact: true }).click();
      await tab.playwright.domSnapshot();
      await tab.playwright.getByRole("button", { name: "Yarn 1", exact: true }).click();
      await tab.playwright.getByRole("radio", { name: "三角座 / 排针", exact: true }).click();
      await tab.playwright.getByRole("button", { name: "在第 1 路添加纱线", exact: true }).click();
      await commit(0, 1, 18);
      const before = await observe("F-pair-23-18", "VALIDATED");
      check(before.rows.length === 5 && before.inputs[0].value === "23" && before.inputs[1].value === "18",
        "F: same Feed two targets");
      await this.rejectCase("F-pair-reject", "-1");
      return readings.at(-1);
    },
    async relaxed(feed = 0, yarn = 0) {
      await selectYarnInputMode(tab, feed, yarn, "relaxedWithDraft");
      const switched = await observe("relaxed-mode-incomplete", "PARTIAL");
      const selected = readings => readings.find(item => item.feed === feed && item.yarn === yarn);
      check(selected(switched.inputs).value === "" && selected(switched.draftInputs).value === "",
        "Mode switch must not copy direct target or guess a ratio");
      check(selected(switched.rows).status === "长度输入未完成", "Incomplete mode must be visible");
      await commit(feed, yarn, 8);
      const missingRatio = await observe("relaxed-length-without-ratio", "PARTIAL");
      check(selected(missingRatio.rows).target === "—" && selected(missingRatio.rows).status === "长度输入未完成",
        "Relaxed length alone is not a target");
      await ratioFor(feed, yarn).fill("");
      await ratioFor(feed, yarn).pressSequentially("3.0");
      await ratioFor(feed, yarn).press("Enter");
      const ready = await observe("relaxed-8-times-3", "VALIDATED");
      check(selected(ready.derived).relaxed === "8" && selected(ready.derived).draftRatio === "3" &&
        selected(ready.derived).target === "24", "Read-only reference must show the same 8 × 3 = 24 source facts");
      check(selected(ready.rows).target === "24.0000" && selected(ready.rows).relaxed === "8.0000" &&
        selected(ready.rows).draftRatio === "3.0000" && selected(ready.rows).status === "CONVERGED",
        "Feedback must publish relaxed sources and the converged effective target");
      return ready;
    },
    async rejectRelaxedFact(field, value, enter = false, feed = 0, yarn = 0) {
      const selected = reading => (field === "draftRatio" ? reading.draftInputs : reading.inputs)
        .find(item => item.feed === feed && item.yarn === yarn);
      const before = await read();
      const control = field === "draftRatio" ? ratioFor(feed, yarn) : inputFor(feed, yarn);
      if (value === "") {
        await control.press("End");
        for (let index = 0; index < selected(before).value.length; index++) await control.press("Backspace");
      } else {
        await control.fill("");
        await control.pressSequentially(String(value));
      }
      const draft = await read();
      check(!selected(draft).valid && JSON.stringify(draft.rows) === JSON.stringify(before.rows),
        `${field}: invalid draft must preserve results`);
      if (enter) await control.press("Enter");
      else await blur();
      const rejected = await observe(`relaxed-reject-${field}-${value || "empty"}`, before.validity);
      check(selected(rejected).value === selected(before).value && selected(rejected).notice.includes("未保存"),
        `${field}: invalid edit must restore the previous fact`);
      check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows), `${field}: invalid edit must preserve feedback`);
      return rejected;
    },
    async equalProduct(feed = 0, yarn = 0) {
      await commit(feed, yarn, 10);
      await ratioFor(feed, yarn).fill("");
      await ratioFor(feed, yarn).pressSequentially("2.4");
      await blur();
      const updated = await observe("relaxed-equal-product-source-update", "VALIDATED");
      const row = updated.rows.find(row => row.feed === feed && row.yarn === yarn);
      check(row.target === "24.0000" && row.relaxed === "10.0000" && row.draftRatio === "2.4000",
        "Equal products must refresh process-source feedback");
      return updated;
    },
    async clearRelaxedFacts(feed = 0, yarn = 0) {
      await useYarnRowMenu(tab, feed, yarn, "清除牵伸倍率");
      const ratioCleared = await observe("relaxed-ratio-clear", "PARTIAL");
      check(ratioCleared.inputs.find(item => item.feed === feed && item.yarn === yarn).value !== "" &&
        ratioCleared.draftInputs.find(item => item.feed === feed && item.yarn === yarn).value === "",
        "Ratio Clear must preserve the relaxed length");
      await useYarnRowMenu(tab, feed, yarn, "清除纱长");
      const lengthCleared = await observe("relaxed-length-clear", "PARTIAL");
      check(lengthCleared.inputs.find(item => item.feed === feed && item.yarn === yarn).value === "",
        "Explicit relaxed Clear must clear only its field");
      return lengthCleared;
    },
    async returnToDirect(feed = 0, yarn = 0) {
      await selectYarnInputMode(tab, feed, yarn, "directTarget");
      const direct = await observe("return-to-direct-unset", "VALIDATED");
      check(direct.inputs.find(item => item.feed === feed && item.yarn === yarn).value === "" &&
        !direct.draftInputs.some(item => item.feed === feed && item.yarn === yarn) &&
        direct.rows.find(item => item.feed === feed && item.yarn === yarn).status === "NOT_SET",
        "Switching to direct must not persist the derived target");
      return direct;
    },
  };
}
