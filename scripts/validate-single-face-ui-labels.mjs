import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const failures = [];

const styles = read("styles.css");
const translations = read("src/i18n/translations.js");
if (!/Microsoft YaHei/.test(styles)) {
  failures.push("styles.css must set the UI font to Microsoft YaHei.");
}

function expectTranslation(label, description) {
  if (!translations.includes(label)) {
    failures.push(`translation label missing for ${description}: ${label}`);
  }
}

function expectSourceKey(source, key, description) {
  if (!source.includes(key)) {
    failures.push(`${description} translation key missing: ${key}`);
  }
}

const sourceFiles = [
  "src/views/taskbar.js", "src/views/settingsModal.js", "src/views/needleArrangementBar.js",
  "src/views/texturePerformanceControls.js", "src/views/singleJerseyCamProgramEditor.js",
  "src/views/debugPane.js", "src/views/downloadModal.js", "src/views/view.js",
  "src/components/runSimulation.js",
];

for (const file of sourceFiles) {
  const source = read(file);
  if (/<button[\s\S]*?<i\s+class=/.test(source)) {
    failures.push(`${file} must not render FontAwesome-only button icons.`);
  }
}

const taskbar = read("src/views/taskbar.js");
if (!taskbar.includes("companyLogo")) {
  failures.push("taskbar must render the company logo.");
}
expectTranslation("针织实验室（单面布）", "taskbar title");
if (!/const label = key => t\(key, language\)/.test(taskbar) || !taskbar.includes('label("taskbar.title")')) {
  failures.push("taskbar title must use the taskbar.title translation key.");
}
if (/github|源码|branchwelder/i.test(taskbar)) {
  failures.push("taskbar must not expose GitHub source button or link.");
}
for (const [key, label] of [
  ["taskbar.new", "新建"],
  ["taskbar.import", "导入"],
  ["taskbar.export", "导出"],
  ["taskbar.settings", "设置"],
  ["taskbar.fullscreen", "全屏"],
]) {
  expectSourceKey(taskbar, key, "taskbar");
  expectTranslation(label, key);
}

const performanceControls = read("src/views/texturePerformanceControls.js");
for (const [key, label] of [
  ["texturePerformance.label", "预览性能"], ["texturePerformance.auto", "自动"],
  ["texturePerformance.quality", "质量"], ["texturePerformance.solid", "纯色"],
]) {
  expectSourceKey(performanceControls, key, "PBR preview performance UI");
  expectTranslation(label, key);
}
const camEditor = read("src/views/singleJerseyCamProgramEditor.js");
if (!/<img src=\$\{OPERATION_ICON_URLS\[operation\]\}/.test(camEditor)) failures.push("machine K/T/M controls must use image icons.");
for (const [key, label] of [["camProgram.knit", "成圈（下）"], ["camProgram.tuck", "半针"], ["camProgram.miss", "平针"]]) {
  if (!translations.includes(`"${key}": "${label}"`)) failures.push(`translation label mismatch for ${key}: ${label}`);
}
for (const [asset, pathSignature] of [
  ["src/assets/symbols/knit.svg", "M16 48L32 16L48 48"],
  ["src/assets/symbols/slip.svg", "M12 32H52"],
  ["src/assets/symbols/tuck.svg", "M18 18H46V46H18Z"],
]) {
  const source = read(asset);
  if (!source.includes(pathSignature)) {
    failures.push(`${asset} must use the requested stitch symbol path: ${pathSignature}`);
  }
  if (/<text\b/.test(source)) {
    failures.push(`${asset} must draw the stitch symbol as vector paths, not text.`);
  }
}

const uiButton = read("src/views/uiButton.js");
if (!uiButton.includes("data:image/svg+xml")) {
  failures.push("uiButton helper must provide local SVG image assets.");
}

const viewSource = read("src/views/view.js");
if (viewSource.includes("color-dragger") || viewSource.includes("拖动")) {
  failures.push("left-bottom yarn sequence drag button must be removed.");
}

const stateSource = read("src/state.js");
const simulationViewSource = read("src/components/runSimulation.js");
const simulationPointerSource = read("src/events/simulationPointerInteraction.js");
if (
  stateSource.includes("simRotation") ||
  simulationViewSource.includes("simRotation") ||
  simulationPointerSource.includes("simRotation")
) {
  failures.push("simulation preview must not keep plane-rotation state.");
}
if (/rotate[XY]\(|perspective|preserve-3d/.test(simulationViewSource)) {
  failures.push("simulation preview must render as a flat 2D plane without rotation transform.");
}
if (!/dispatch\(\{\s*simPan:\s*\{\s*x:\s*0,\s*y:\s*0\s*\},\s*simScale:\s*1\s*\}\)/s.test(simulationViewSource)) {
  failures.push("simulation preview reset must only clear pan and zoom.");
}
if (
  simulationPointerSource.includes("rotatePreview") ||
  simulationPointerSource.includes("RIGHT_BUTTON_MASK") ||
  simulationPointerSource.includes("contextmenu")
) {
  failures.push("simulation pointer interaction must not expose preview rotation or right-button panning.");
}
if (
  !/e\.button\s*!={1,2}\s*0/.test(simulationPointerSource) ||
  !simulationPointerSource.includes('simContainer.addEventListener("pointerdown", pointerdown)') ||
  !/const start = \{ x: e\.clientX, y: e\.clientY \}, pan = view\(\)\.pan/.test(simulationPointerSource) ||
  !/update\(\{ pan: \{ x: pan\.x \+ event\.clientX - start\.x, y: pan\.y \+ event\.clientY - start\.y \} \}\)/.test(simulationPointerSource)
) {
  failures.push("simulation pointer interaction must use the left button for flat preview panning.");
}
if (
  styles.includes("perspective") ||
  styles.includes("transform-style: preserve-3d") ||
  /rotate[XY]\(/.test(styles)
) {
  failures.push("simulation preview styles must not imply 3D rotation for the flat preview.");
}

const indexSource = read("src/index.js");
if (indexSource.includes("color-dragger") || indexSource.includes("resizeColorCanvas")) {
  failures.push("startup must not bind the removed yarn sequence drag button.");
}
if (styles.includes("resize-repeat")) failures.push("styles must not retain the removed canvas drag button.");

if (!fs.existsSync(path.join(root, "src", "assets", "company-logo.jpg"))) {
  failures.push("company logo must be copied into src/assets/company-logo.jpg.");
}

if (failures.length) {
  console.error(failures.map((failure) => `FAIL: ${failure}`).join("\n"));
  process.exit(1);
}

console.log("PASS: single-face UI labels and images are configured.");
