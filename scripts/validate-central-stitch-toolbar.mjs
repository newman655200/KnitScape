// 作者：FEDZ_SuZhou_Liuchen
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const failures = [];

const expectedIconHashes = {
  "src/assets/symbols/knit.svg":
    "9d4a80404ac5dc4c664cef37484116afdba383707c63fa5b0f5e57a771c147df",
  "src/assets/symbols/slip.svg":
    "a4eaf85021f58ec6c666f8f523c3df786b78611fe2708379b3372f501adde769",
  "src/assets/symbols/tuck.svg":
    "d60a8e834c7a42f8534b25c55fc859269f36e4777a48963878357cdc418618ca",
};

for (const [file, expectedHash] of Object.entries(expectedIconHashes)) {
  const contents = fs
    .readFileSync(path.join(root, file), "utf8")
    .replace(/\r\n/g, "\n");
  const actualHash = crypto
    .createHash("sha256")
    .update(contents, "utf8")
    .digest("hex");
  if (actualHash !== expectedHash) {
    failures.push(`${file} changed; the three retained K/T/M icons must remain byte-for-byte identical.`);
  }
}

const taskbar = read("src/views/taskbar.js");
const view = read("src/views/view.js");
const styles = read("styles.css");
const translations = read("src/i18n/translations.js");
const preview = read("src/views/needleArrangementBar.js");
const keyboard = read("src/events/keypressEvents.js");
const camEditor = read("src/views/singleJerseyCamProgramEditor.js");
const iosControls = read("src/ui/iosControls.js");

if (!styles.includes("--preview-background: #4a5055")) {
  failures.push("the yarn preview must use the approved darker #4A5055 background token.");
}
if (!styles.includes("--accent: #a96882")) {
  failures.push("the redesigned interface must use the approved #A96882 accent.");
}
for (const token of ["--app-background", "--panel-background", "--toolbar-background"]) {
  if (!new RegExp(`${token}:\\s*#4a5055`).test(styles)) {
    failures.push(`${token} must match the darker preview background.`);
  }
}

for (const asset of ["knit.svg", "slip.svg", "tuck.svg"]) {
  if (!camEditor.includes(asset)) failures.push(`machine editor must retain ${asset}.`);
}
for (const file of ["src/views/chartEditorToolbar.js", "src/views/leftBar.js", "src/views/repeatTools.js", "src/actions/selectedCell.js"]) {
  if (fs.existsSync(path.join(root, file))) failures.push(`${file} must be deleted.`);
}
if (!preview.includes('aria-label=${t("machine.gauge", language)}') || !preview.includes('.value=${String(gauge)}')) {
  failures.push("machine settings are missing machine.gauge.");
}
for (const [key, id] of [["machine.preview-needles", "preview-needle-count"], ["machine.preview-courses", "preview-course-count"]]) {
  if (!preview.includes(`id="${id}"`)) failures.push(`machine settings are missing ${key}.`);
}
if (!view.includes("chart-workspace") || !view.includes("machinePreviewSettings()") ||
  view.indexOf("${machinePreviewSettings()}") > view.indexOf("${needleArrangementBar()}")) {
  failures.push("machine parameters must precede needle inputs in the central workspace.");
}
for (const removed of ["pattern-workspace", "chartEditorToolbar", "leftBar()", "repeatCanvas()"])
  if (view.includes(removed)) failures.push(`removed UI remains: ${removed}`);
for (const removed of ["activeSymbol", "activeTool", "symbolSwitch", "toolData", "undo"])
  if (keyboard.includes(removed)) failures.push(`removed shortcut remains: ${removed}`);
for (const label of ['"machine.previewNeedles": "预览针数"', '"machine.previewCourses": "预览行数"']) {
  if (!translations.includes(label)) failures.push(`Simplified Chinese preview label missing: ${label}.`);
}
if (!preview.includes('min="5" max="300" step="1"') ||
  !preview.includes('Math.max(5, Math.min(300, Math.floor(Number(value) || 5)))')) {
  failures.push("preview edits must retain the previous 5–300 integer normalization.");
}
if (!taskbar.includes('iosDialog({ id: "new-project-dialog"') ||
  !iosControls.includes('<dialog id=${id}') || !iosControls.includes('.showModal()') ||
  !iosControls.includes('class="ios-sheet ios-classic-sheet') ||
  !/\[data-ui="ios"\]\.ios-classic-sheet\s*\{[^}]*margin:\s*auto;/.test(styles)) {
  failures.push("new project must use a centered native modal dialog.");
}
if (failures.length) {
  console.error(failures.map((failure) => `FAIL: ${failure}`).join("\n"));
  process.exit(1);
}

console.log("PASS: removed editor entrances, machine preview controls, and original K/T/M icons are protected.");
