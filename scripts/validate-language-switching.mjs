import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const exists = (file) => fs.existsSync(path.join(root, file));
const failures = [];

function expectFile(file) {
  if (!exists(file)) {
    failures.push(`${file} must exist.`);
    return "";
  }

  return read(file);
}

const languagesSource = expectFile("src/i18n/languages.js");
const translationsSource = expectFile("src/i18n/translations.js");
const i18nSource = expectFile("src/i18n/index.js");

if (languagesSource) {
  if (!/DEFAULT_LANGUAGE\s*=\s*["']zh-CN["']/.test(languagesSource)) {
    failures.push("default language must be zh-CN.");
  }
  if (!/LANGUAGE_STORAGE_KEY\s*=\s*["']knitscape-language["']/.test(languagesSource)) {
    failures.push("language selection must use the knitscape-language storage key.");
  }
  for (const code of ["zh-CN", "zh-TW", "en", "vi"]) {
    if (!languagesSource.includes(`code: "${code}"`) && !languagesSource.includes(`code: '${code}'`)) {
      failures.push(`LANGUAGES must include ${code}.`);
    }
  }
}

if (i18nSource) {
  for (const fn of ["getInitialLanguage", "setStoredLanguage", "getTranslation", "t"]) {
    if (!new RegExp(`function\\s+${fn}|const\\s+${fn}\\s*=|export\\s+function\\s+${fn}`).test(i18nSource)) {
      failures.push(`src/i18n/index.js must export ${fn}.`);
    }
  }
}

if (translationsSource) {
  for (const code of ["zh-CN", "zh-TW", "en", "vi"]) {
    if (!new RegExp(`["']?${code}["']?\\s*:`).test(translationsSource)) {
      failures.push(`translations must include ${code}.`);
    }
  }
  for (const key of [
    "taskbar.title",
    "settings.language",
    "taskbar.import",
    "machine.gauge",
    "machine.needlePitch",
    "machine.previewNeedles",
    "machine.previewCourses",
    "newProject.confirmation",
    "pbr.machineNotConfigured",
    "alerts.patternOnlyProject",
    "settings.title",
    "download.title",
    "simulation.flip",
  ]) {
    if (!translationsSource.includes(key)) {
      failures.push(`translation key missing: ${key}.`);
    }
  }
}

const stateSource = read("src/state.js");
if (!stateSource.includes("language: getInitialLanguage()")) {
  failures.push("GLOBAL_STATE must initialize language from getInitialLanguage().");
}
const taskbarSource = read("src/views/taskbar.js");
const settingsSource = read("src/views/settingsModal.js");
if (!settingsSource.includes("LANGUAGES") || !/data-code-guide-key="settings.language"[\s\S]*?<select class="ios-select"/.test(settingsSource)) {
  failures.push("settings must render a language selector from LANGUAGES.");
}
if (!settingsSource.includes("setStoredLanguage") || !settingsSource.includes("dispatch({ language")) {
  failures.push("settings language selector must persist and dispatch language changes.");
}
if (settingsSource.indexOf('settings.language') > settingsSource.indexOf('settings.invertScroll')) {
  failures.push("language must be the first settings row.");
}
if (taskbarSource.includes("language-select")) failures.push("language selector must move out of the taskbar.");
if (!/const label = key => t\(key, language\)/.test(taskbarSource) || !taskbarSource.includes('label("taskbar.title")')) {
  failures.push("taskbar title must use the i18n translation helper.");
}

const sourceExpectations = [
  ["src/views/texturePerformanceControls.js", ["texturePerformance.label"]],
  ["src/views/needleArrangementBar.js", ["machine.gauge", "machine.previewHelp", "machine.previewNeedles", "machine.previewCourses"]],
  ["src/views/settingsModal.js", ["settings.title", "settings.language"]],
  ["src/views/downloadModal.js", ["download.title", "download.projectPackage", "download.saving"]],
  ["src/views/taskbar.js", ["newProject.confirmation", "newProject.cancel"]],
  ["src/views/pbrWorkbench.js", ["pbr.machineNotConfigured"]],
  ["src/components/runSimulation.js", ["simulation.flip", "simulation.fit"]],
];

for (const [file, keys] of sourceExpectations) {
  const source = read(file);
  for (const key of keys) {
    if (!source.includes(key) || !source.includes("t(")) {
      failures.push(`${file} must use translation key ${key}.`);
    }
  }
}

const { translations } = await import(`data:text/javascript;base64,${Buffer.from(translationsSource).toString("base64")}`);
const expectedKeys = Object.keys(translations["zh-CN"]).sort();
for (const language of ["zh-CN", "zh-TW", "en", "vi"]) {
  if (JSON.stringify(Object.keys(translations[language]).sort()) !== JSON.stringify(expectedKeys)) {
    failures.push(`${language} must provide exactly the same translation keys.`);
  }
  for (const key of expectedKeys) {
    if (typeof translations[language][key] !== "string" || !translations[language][key].trim()) {
      failures.push(`${language}.${key} must have nonempty text.`);
    }
  }
}

if (failures.length) {
  console.error(failures.map((failure) => `FAIL: ${failure}`).join("\n"));
  process.exit(1);
}

console.log("PASS: language switching is configured.");
