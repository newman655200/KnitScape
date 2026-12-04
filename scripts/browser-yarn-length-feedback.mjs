// Run with an existing Codex computer-use browser tab on the local application:
// const { runYarnLengthFeedbackBrowserTest } = await import(absoluteModulePath);
// await runYarnLengthFeedbackBrowserTest(tab, async (name, reading, screenshot) => { ... });
// Only visible controls and read-only DOM observations are used. No app state injection.
// This reloads its disposable test tab; it never saves/exports a project.
// U-2: read current-row DOM metadata without blurring an in-progress input.
// Each value is rendered from the same row as the visible four-decimal result.
export async function readYarnLengthBrowserState(tab) {
  return tab.playwright.evaluate(() => {
    const card = document.querySelector("#feed-yarn-table");
    const rowElements = Array.from(card.querySelectorAll(".ios-solver-button"));
    const readInput = input => ({ feed: Number(input.dataset.feedIndex), yarn: Number(input.dataset.yarnIndex),
      value: input.value, valid: input.validity.valid,
      notice: input.closest("tr").querySelector(".ios-row-notice").textContent.trim() });
    const selections = Array.from(card.querySelectorAll('input[name="selected-feed"]')).map(input => ({
      feed: Number(input.value), checked: input.checked, disabled: input.disabled,
      yarnId: input.closest("tr").dataset.yarnId,
    }));
    return {
      validity: card.querySelector("[data-preview-validity]").dataset.previewValidity,
      text: card.innerText,
      selectedCount: selections.filter(item => item.checked).length, selections,
      disabled: card.querySelector(".ios-batch-open").disabled,
      applyDisabled: document.querySelector('#ios-yarn-length-batch[open] button[type="submit"]')?.disabled ?? true,
      feedback: document.querySelector("#ios-yarn-length-batch[open] .ios-error")?.textContent.trim()
        || card.querySelector(".ios-feed-notice").textContent.trim(),
      inputs: Array.from(card.querySelectorAll('input[data-feed-index]:not([data-length-field="draftRatio"])')).map(readInput),
      draftInputs: Array.from(card.querySelectorAll('input[data-length-field="draftRatio"]')).map(readInput),
      rows: rowElements.map(button => ({
        feed: Number(button.dataset.solverFeed), yarn: Number(button.dataset.solverYarn),
        yarnId: button.closest("tr").dataset.yarnId,
        name: button.closest("tr").querySelector(".ios-yarn-pill").title,
        target: button.dataset.solverTarget, solved: button.dataset.solverLength,
        status: button.dataset.solverStatus === "INCOMPLETE" || !button.dataset.solverStatus
          ? button.title : button.dataset.solverStatus,
        applied: button.dataset.solverApplied === "true" ? "已应用" : "未应用",
        mode: button.dataset.solverMode, relaxed: button.dataset.solverRelaxed, draftRatio: button.dataset.solverDraft,
        reason: button.dataset.solverReason + (button.dataset.solverRangeMin === "—" ? ""
          : ` ${button.dataset.solverRangeLabel}: ${button.dataset.solverRangeMin}–${button.dataset.solverRangeMax}`),
      })),
      derived: Array.from(card.querySelectorAll("tr[data-feed]")).filter(row => row.querySelector("output")).map(row => ({
        feed: Number(row.dataset.feed), yarn: Number(row.dataset.yarn),
        relaxed: row.querySelector('[data-length-field="relaxedWithDraft"]').value,
        draftRatio: row.querySelector('[data-length-field="draftRatio"]').value,
        target: row.querySelector("output").textContent.trim(),
      })),
    };
  });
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

export async function inspectYarnLengthDetails(tab, feed, yarn) {
  await tab.playwright.locator(`.ios-solver-button[data-solver-feed="${feed}"][data-solver-yarn="${yarn}"]`).click();
  await tab.playwright.locator("#ios-yarn-length-details[open]").waitFor({ state: "visible", timeoutMs: 30000 });
  const reading = await tab.playwright.evaluate(() => Object.fromEntries(
    Array.from(document.querySelectorAll("#ios-yarn-length-details [data-detail-field]"))
      .map(row => [row.dataset.detailField, row.textContent.trim()])));
  await tab.playwright.locator("#ios-yarn-length-details .ios-sheet-close").click();
  return reading;
}

export async function runYarnLengthFeedbackBrowserTest(tab, capture = async () => {}) {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const readings = [];
  const commitLength = async (feed, yarn, value) => {
    const input = tab.playwright.locator(`input[data-feed-index="${feed}"][data-yarn-index="${yarn}"]:not([data-length-field="draftRatio"])`);
    // Native typing/blur commits the existing single-slot action.
    await input.fill("");
    await input.pressSequentially(String(value));
    await tab.playwright.getByRole("heading", { name: "三角", exact: true }).click();
  };
  const setLengths = async targets => {
    for (let feed = 0; feed < targets.length; feed++) await commitLength(feed, 0, targets[feed]);
  };
  async function observe(testCase, validity) {
    await tab.playwright.locator(`#feed-yarn-table [data-preview-validity="${validity}"][data-pending="false"]`).waitFor({ state: "visible", timeoutMs: 30000 });
    const reading = await readYarnLengthBrowserState(tab);
    check(reading.text.includes("未经实机验证"), `${testCase}: model-only qualification missing`);
    readings.push({ testCase, ...reading });
    await capture(testCase, reading, await tab.screenshot({ fullPage: true }));
    return reading;
  }
  await tab.reload();
  await tab.playwright.domSnapshot();
  await tab.playwright.getByRole("radio", { name: "三角座 / 排针", exact: true }).click();
  await tab.playwright.getByRole("button", { name: "新建三角", exact: true }).click();
  await tab.playwright.getByRole("textbox", { name: "排针第 1 段", exact: true }).fill("1234");
  await tab.playwright.getByRole("button", { name: "确认排针", exact: true }).click();
  const unset = await observe("D", "DESIGN_PREVIEW");
  check(unset.rows.length === 4 && unset.rows.every(row => row.status === "NOT_SET" && row.applied === "未应用"), "D: unset targets");
  await setLengths([23, 23, 23, 23]);
  const success = await observe("A", "VALIDATED");
  check(success.rows.every(row => row.status === "CONVERGED" && row.applied === "已应用" &&
    Math.abs(Number(row.solved) - 23) <= 0.00079375), "A: target convergence/application");
  await setLengths([100, 100, 100, 100]);
  const unreachable = await observe("B", "INVALID");
  check(unreachable.rows.every(row => row.status === "UNREACHABLE_TARGET" && row.applied === "未应用" &&
    row.target === "100.0000" && row.reason.includes("非实际工艺范围")), "B: failure feedback");
  check(unreachable.inputs.every(input => Number(input.value) === 100), "B: preserve user targets");
  await setLengths([23, 100, 23, 100]);
  const partial = await observe("C", "PARTIAL");
  check(partial.rows.filter(row => row.applied === "已应用").length === 2, "C: partial Feed application");
  await setLengths([23, 23, 23, 23]);
  const recovery = await observe("F", "VALIDATED");
  check(recovery.rows.every(row => row.status === "CONVERGED" && row.applied === "已应用"), "F: recovery");
  await tab.playwright.getByRole("button", { name: "撤回", exact: true }).click();
  const withdrawn = await observe("E", "DESIGN_PREVIEW");
  check(withdrawn.rows.every(row => row.applied === "未应用" && row.solved === "—" &&
    row.status === "尚无当前结果"), "E: stale solver feedback after machine change");
  await tab.playwright.getByRole("button", { name: "确认排针", exact: true }).click();
  await tab.playwright.locator('#feed-yarn-table [data-preview-validity="VALIDATED"][data-pending="false"]').waitFor({ state: "visible", timeoutMs: 30000 });
  await tab.playwright.getByRole("radio", { name: "纱线库", exact: true }).click();
  await tab.playwright.domSnapshot();
  await tab.playwright.locator('.ios-yarn-list-item[title="Yarn 1"]').click();
  await tab.playwright.locator("#yarn-library-assign").click();
  await tab.playwright.getByRole("button", { name: "在第 1 路添加纱线", exact: true }).click();
  await commitLength(0, 1, 100);
  const sameFeed = await observe("G", "PARTIAL");
  check(sameFeed.rows.length === 5 && sameFeed.rows.find(row => row.feed === 0 && row.yarn === 0).applied === "已应用" &&
    sameFeed.rows.find(row => row.feed === 0 && row.yarn === 1).status === "UNREACHABLE_TARGET" &&
    sameFeed.rows.find(row => row.feed === 0 && row.yarn === 1).applied === "未应用", "G: per-Yarn feedback isolation");
  check((await tab.playwright.getByText("中心线路径预览；纱线之间的相对位置尚未标定。", { exact: true }).count()) === 1, "Classic preview must retain its model qualification");
  // Reading/selecting a result must not start the canvas pan/texture interaction.
  const detail = await inspectYarnLengthDetails(tab, 0, 1);
  check(detail.target.includes("100.0000") && detail.status.includes("目标超出当前模型可解范围") &&
    detail.applied.includes("未应用") && detail.range.includes("非实际工艺范围"), "Details must display the same facts in human language");
  await tab.playwright.domSnapshot();
  check((await tab.playwright.locator('#feed-yarn-table [data-preview-validity]').getAttribute("data-preview-validity")) === "PARTIAL",
    "Reading solver feedback must not invalidate the preview or pan the canvas");
  await tab.playwright.getByRole("button", { name: "设置", exact: true }).click();
  await tab.playwright.locator("#settings-modal").waitFor({ state: "visible", timeoutMs: 30000 });
  // A native modal blocks clicks on the table; click its backdrop instead.
  await tab.cua.click({ x: 4, y: 4 });
  await tab.playwright.domSnapshot();
  check((await tab.playwright.locator("#settings-modal[open]").count()) === 0,
    "Settings must retain outside-click dismissal via the native-dialog backdrop");
  return readings;
}
