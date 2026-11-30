// Disposable CUA tab after the batch browser test setup()/pair().
// Native modal blocks outside edits. These scenarios invalidate the selected feeds
// before opening the sheet; a disabled entry cannot submit a stale request.
import { readYarnLengthBrowserState, useYarnRowMenu } from "./browser-yarn-length-feedback.mjs";
import { quickSelectFeeds } from "./browser-yarn-length-batch.mjs";

export function createYarnLengthStructureBrowserTest(tab, capture = async () => {}, assetName = "Batch B") {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const input = (feed, slot = 0) => tab.playwright.locator(`input[data-feed-index="${feed}"][data-yarn-index="${slot}"]:not([data-length-field="draftRatio"])`);
  const choice = feed => tab.playwright.locator(`input[name="selected-feed"][value="${feed}"]`);
  const read = () => readYarnLengthBrowserState(tab);
  async function commit(feed, slot, value) {
    await input(feed, slot).fill(""); await input(feed, slot).pressSequentially(String(value));
    await tab.playwright.getByRole("heading", { name: "三角", exact: true }).click();
  }
  async function wait(feed, slot, value) {
    await tab.playwright.locator(`.ios-solver-button[data-solver-feed="${feed}"][data-solver-yarn="${slot}"][data-solver-target="${Number(value).toFixed(4)}"][data-solver-status="CONVERGED"]`)
      .waitFor({ state: "visible", timeoutMs: 30000 });
  }
  async function pending(name) {
    await tab.playwright.getByRole("radio", { name: "纱线库", exact: true }).click();
    await tab.playwright.getByRole("button", { name, exact: true }).click();
    await tab.playwright.getByRole("radio", { name: "三角座 / 排针", exact: true }).click();
  }
  async function selected(targets) {
    await quickSelectFeeds(tab, "clear");
    const feeds = [...new Set(targets.map(([feed]) => feed))];
    for (const feed of feeds) await choice(feed).press("Space");
    check((await read()).selectedCount === feeds.length, "Explicit feed count");
  }
  async function stale(name) {
    const before = await read();
    check(before.feedback === "先勾选路" && before.disabled && before.selections.every(item => !item.checked),
      "Immediate invalidation; recreated/moved assignment must never inherit selection");
    await capture(`${name}-stale`, before, await tab.screenshot({ fullPage: true }));
    await tab.playwright.locator(".ios-batch-open").press("Enter");
    const after = await read();
    check(after.selectedCount === 0 && after.disabled && after.selections.every(item => !item.checked), "Old selection cleared");
    check((await tab.playwright.locator("#ios-yarn-length-batch[open]").count()) === 0, "Invalidated selection cannot create a request");
    check(after.validity === before.validity && JSON.stringify(after.inputs) === JSON.stringify(before.inputs) &&
      JSON.stringify(after.rows) === JSON.stringify(before.rows), "No wrong target/result mutation on rejected batch");
    await capture(`${name}-rejected`, after, await tab.screenshot({ fullPage: true }));
    return after;
  }
  const replace = slot => tab.playwright.locator(`tr[data-feed="0"][data-yarn="${slot}"] .ios-yarn-pill`).press("Enter");
  const removeFirst = () => useYarnRowMenu(tab, 0, 0, "移除纱线");
  const cancelPending = () => tab.playwright.locator(".ios-feed-assignment button").click();
  const add = () => tab.playwright.getByRole("button", { name: "在第 1 路添加纱线", exact: true }).press("Enter");
  async function lastSlotProtected() {
    await tab.playwright.locator("#ios-yarn-menu-0-0").click();
    check(await tab.playwright.evaluate(() => Array.from(document.querySelectorAll("#ios-yarn-menu-0-0-menu button"))
      .find(button => button.textContent.trim() === "移除纱线").disabled), "The final slot cannot be removed");
    await tab.playwright.locator("#ios-yarn-menu-0-0-menu").press("Escape");
  }
  return {
    async aba() {
      await commit(0, 0, 23); await commit(0, 1, 18); await wait(0, 0, 23); await wait(0, 1, 18);
      await selected([[0], [2]]); await removeFirst();
      check((await read()).selectedCount === 0, "Deletion invalidates selection before any new batch");
      await pending("Yarn 1"); await replace(0); await commit(0, 0, 23);
      await pending(assetName); await add(); await commit(0, 1, 18);
      await wait(0, 0, 23); await wait(0, 1, 18);
      const result = await stale("BLOCKER-A"); check(result.inputs[0].value === "23", "Recreated A keeps23");
      await cancelPending(); return result;
    },
    async shift() {
      await pending("Yarn 1"); await replace(1); await cancelPending();
      await commit(0, 1, 18); await wait(0, 1, 18);
      await selected([[0, 1]]); await removeFirst(); await wait(0, 0, 18);
      const result = await stale("BLOCKER-B"); check(result.inputs[0].value === "18", "Shifted A keeps18");
      await lastSlotProtected(); return result;
    },
    async occupiedOldSlot() {
      await pending("Yarn 1"); await add(); await cancelPending();
      await commit(0, 0, 23); await commit(0, 1, 18); await wait(0, 0, 23); await wait(0, 1, 18);
      await selected([[0]]); await removeFirst(); await wait(0, 0, 18);
      const result = await stale("BLOCKER-B-occupied-slot");
      check(result.inputs[0].value === "18", "Unselected sibling must not inherit old selection");
      await lastSlotProtected(); return result;
    },
  };
}
