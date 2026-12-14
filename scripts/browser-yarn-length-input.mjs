// Replay through the Codex computer-use browser API on a disposable local tab.
// All edits use visible controls; observations only read DOM, never app state.
// Invoke setup(), rejectCase() for A/B/C, clear(), change(), pair() in order.
// Read row identity and the committed reference separately from editable drafts.
async function readTable(tab) {
  return tab.playwright.evaluate(() => {
    const card = document.querySelector("#feed-yarn-table");
    if (!card?.querySelector('[data-pending="false"]')) return null;
    const rowElements = Array.from(card.querySelectorAll("tr[data-feed]"));
    const readInput = input => ({ feed: Number(input.dataset.feedIndex), yarn: Number(input.dataset.yarnIndex),
      value: input.value, valid: input.validity.valid,
      notice: input.closest("tr").querySelector(".ios-row-notice").textContent.trim() });
    const selections = Array.from(card.querySelectorAll('input[name="selected-feed"]')).map(input => ({
      feed: Number(input.value), checked: input.checked, disabled: input.disabled,
      yarnId: input.closest("tr").dataset.yarnId,
    }));
    return {
      text: card.innerText,
      selectedCount: selections.filter(item => item.checked).length, selections,
      disabled: card.querySelector(".ios-batch-open").disabled,
      applyDisabled: document.querySelector('#ios-yarn-length-batch[open] button[type="submit"]')?.disabled ?? true,
      feedback: document.querySelector("#ios-yarn-length-batch[open] .ios-error")?.textContent.trim()
        || card.querySelector(".ios-feed-notice").textContent.trim(),
      inputs: Array.from(card.querySelectorAll('input[data-feed-index]:not([data-length-field="draftRatio"])')).map(readInput),
      draftInputs: Array.from(card.querySelectorAll('input[data-length-field="draftRatio"]')).map(readInput),
      rows: rowElements.map(row => ({
        feed: Number(row.dataset.feed), yarn: Number(row.dataset.yarn),
        yarnId: row.dataset.yarnId, name: row.querySelector(".ios-yarn-pill").title,
        mode: row.querySelector("input[data-length-field]").dataset.lengthField,
        reference: row.querySelector("output")?.textContent.trim() ?? null,
      })),
      derived: rowElements.filter(row => row.querySelector("output")).map(row => ({
        feed: Number(row.dataset.feed), yarn: Number(row.dataset.yarn),
        relaxed: row.querySelector('[data-length-field="relaxedWithDraft"]').value,
        draftRatio: row.querySelector('[data-length-field="draftRatio"]').value,
        target: row.querySelector("output").textContent.trim(),
      })),
    };
  });
}

export async function readYarnLengthBrowserState(tab, expected = []) {
  let previous;
  const deadline = Date.now() + 30000;
  do {
    await tab.playwright.locator('#feed-yarn-table [data-pending="false"]').waitFor({ state: "visible", timeoutMs: 30000 });
    const current = await readTable(tab);
    const ready = current && expected.every(([feed, yarn, value]) => current.inputs.some(input =>
      input.feed === feed && input.yarn === yarn && input.value === String(value)));
    if (ready && JSON.stringify(current) === previous) return current;
    previous = ready ? JSON.stringify(current) : undefined;
  } while (Date.now() < deadline);
  throw new Error(`Feed table did not settle with expected inputs ${JSON.stringify(expected)}`);
}

export async function useYarnRowMenu(tab, feed, yarn, label) {
  await tab.playwright.locator(`#ios-yarn-menu-${feed}-${yarn}`).click();
  await tab.playwright.getByRole("menuitem", { name: label, exact: true }).click();
}

export async function selectYarnInputMode(tab, feed, yarn, mode) {
  await tab.playwright.locator(`#ios-length-mode-${feed}-${yarn}`).click();
  await tab.playwright.getByRole("menuitemcheckbox", {
    name: mode === "directTarget" ? "直接给目标" : "实测 × 牵伸", exact: true,
  }).click();
}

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
  async function observe(name) {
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
      const success = await observe("initial-23");
      check(success.rows.length === 4 && success.inputs.length === 4 && success.inputs.every(input => input.value === "23"),
        "Initial 23 must be committed to all four feeds");
      return success;
    },
    async rejectCase(name, value, enter = false) {
      const before = await read();
      await inputFor(0).fill("");
      await inputFor(0).pressSequentially(value);
      const draft = await read();
      check(draft.inputs[0].value === value && !draft.inputs[0].valid, `${name}: raw draft/custom validity`);
      check(JSON.stringify(draft.rows) === JSON.stringify(before.rows), `${name}: draft must not change rows or references`);
      if (enter) await inputFor(0).press("Enter");
      else await blur();
      const rejected = await observe(name);
      check(rejected.inputs[0].value === before.inputs[0].value && rejected.inputs[0].notice.includes("未保存"), `${name}: restore target/show rejection`);
      check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows), `${name}: preserve rows and references`);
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
      check(JSON.stringify(draft.rows) === JSON.stringify(before.rows), `${name}: draft must preserve rows and references`);
      if (enter) await inputFor(0).press("Enter");
      else await blur();
      const rejected = await observe(name);
      check(rejected.inputs[0].value === before.inputs[0].value && rejected.inputs[0].notice.includes("未保存"), `${name}: restore target/show rejection`);
      check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows) &&
        rejected.inputs.every((input, index) => input.value === before.inputs[index].value), `${name}: keep current targets and references`);
      return rejected;
    },
    async clear() {
      await useYarnRowMenu(tab, 0, 0, "清除纱长");
      const first = await observe("D-one-clear");
      check(first.inputs[0].value === "" && first.inputs[0].notice === "目标已清除", "D: explicit clear single target");
      for (let feed = 2; feed <= 4; feed++) {
        await useYarnRowMenu(tab, feed - 1, 0, "清除纱长");
      }
      const none = await observe("D-all-clear");
      check(none.inputs.length === 4 && none.inputs.every(input => input.value === ""), "D: all four targets cleared");
      return none;
    },
    async change() {
      for (let feed = 0; feed < 4; feed++) await commit(feed, 0, 23);
      await observe("E-before-23");
      await commit(0, 0, 27);
      const changed = await observe("E-after-27");
      check(changed.inputs[0].value === "27", "E: valid 27 must commit");
      await commit(0, 0, 23.14);
      const decimal = await observe("positive-decimal");
      check(decimal.inputs[0].value === "23.14", "Positive decimals must not be rounded by the input");
      return changed;
    },
    async pair() {
      await commit(0, 0, 23);
      await tab.playwright.getByRole("radio", { name: "纱线库", exact: true }).click();
      await tab.playwright.domSnapshot();
      await tab.playwright.locator('.ios-yarn-list-item[title="Yarn 1"]').click();
      await tab.playwright.locator("#yarn-library-assign").click();
      await tab.playwright.getByRole("button", { name: "在第 1 路添加纱线", exact: true }).click();
      await commit(0, 1, 18);
      const before = await observe("F-pair-23-18");
      check(before.rows.length === 5 && before.inputs[0].value === "23" && before.inputs[1].value === "18",
        "F: same Feed two targets");
      await this.rejectCase("F-pair-reject", "-1");
      return readings.at(-1);
    },
    async relaxed(feed = 0, yarn = 0) {
      await selectYarnInputMode(tab, feed, yarn, "relaxedWithDraft");
      const switched = await observe("relaxed-mode-incomplete");
      const selected = readings => readings.find(item => item.feed === feed && item.yarn === yarn);
      check(selected(switched.inputs).value === "" && selected(switched.draftInputs).value === "",
        "Mode switch must not copy direct target or guess a ratio");
      check(selected(switched.derived).target === "—", "Incomplete mode must be visible");
      await commit(feed, yarn, 8);
      const missingRatio = await observe("relaxed-length-without-ratio");
      check(selected(missingRatio.derived).target === "—" && selected(missingRatio.derived).draftRatio === "",
        "Relaxed length alone is not a target");
      await ratioFor(feed, yarn).fill("");
      await ratioFor(feed, yarn).pressSequentially("3.0");
      await ratioFor(feed, yarn).press("Enter");
      const ready = await observe("relaxed-8-times-3");
      check(selected(ready.derived).relaxed === "8" && selected(ready.derived).draftRatio === "3" &&
        selected(ready.derived).target === "24", "Read-only reference must show the same 8 × 3 = 24 source facts");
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
        `${field}: invalid draft must preserve rows and references`);
      if (enter) await control.press("Enter");
      else await blur();
      const rejected = await observe(`relaxed-reject-${field}-${value || "empty"}`);
      check(selected(rejected).value === selected(before).value && selected(rejected).notice.includes("未保存"),
        `${field}: invalid edit must restore the previous fact`);
      check(JSON.stringify(rejected.rows) === JSON.stringify(before.rows) &&
        JSON.stringify(rejected.derived) === JSON.stringify(before.derived), `${field}: invalid edit must preserve sources and references`);
      return rejected;
    },
    async equalProduct(feed = 0, yarn = 0) {
      await commit(feed, yarn, 10);
      await ratioFor(feed, yarn).fill("");
      await ratioFor(feed, yarn).pressSequentially("2.4");
      await blur();
      const updated = await observe("relaxed-equal-product-source-update");
      const row = updated.derived.find(row => row.feed === feed && row.yarn === yarn);
      check(row.target === "24" && row.relaxed === "10" && row.draftRatio === "2.4",
        "Equal products must refresh process-source feedback");
      return updated;
    },
    async clearRelaxedFacts(feed = 0, yarn = 0) {
      await useYarnRowMenu(tab, feed, yarn, "清除牵伸倍率");
      const ratioCleared = await observe("relaxed-ratio-clear");
      check(ratioCleared.inputs.find(item => item.feed === feed && item.yarn === yarn).value !== "" &&
        ratioCleared.draftInputs.find(item => item.feed === feed && item.yarn === yarn).value === "",
        "Ratio Clear must preserve the relaxed length");
      await useYarnRowMenu(tab, feed, yarn, "清除纱长");
      const lengthCleared = await observe("relaxed-length-clear");
      check(lengthCleared.inputs.find(item => item.feed === feed && item.yarn === yarn).value === "",
        "Explicit relaxed Clear must clear only its field");
      return lengthCleared;
    },
    async returnToDirect(feed = 0, yarn = 0) {
      await selectYarnInputMode(tab, feed, yarn, "directTarget");
      const direct = await observe("return-to-direct-unset");
      check(direct.inputs.find(item => item.feed === feed && item.yarn === yarn).value === "" &&
        !direct.draftInputs.some(item => item.feed === feed && item.yarn === yarn) &&
        direct.rows.find(item => item.feed === feed && item.yarn === yarn).mode === "directTarget",
        "Switching to direct must not persist the derived target");
      return direct;
    },
  };
}
