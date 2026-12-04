import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const packageJSON = JSON.parse(read("package.json"));
assert.equal(
  packageJSON.scripts["validate:yarn-scan-texture"],
  "node scripts/validate-yarn-scan-texture.mjs",
  "package.json must expose validate:yarn-scan-texture."
);

const textureSource = read("src/yarnTexture/yarnScanTexture.js");
for (const name of [
  "baseColor",
  "normal",
  "roughness",
  "height",
  "ambientOcclusion",
]) {
  assert.match(
    textureSource,
    new RegExp(`${name}:`),
    `PBR map ${name} must be normalized.`
  );
}
assert.match(
  textureSource,
  /normalizePbrTextureMap/,
  "PBR map records must be normalized by a dedicated helper."
);
assert.match(
  textureSource,
  /processedDataUrl:\s*String\(map\.processedDataUrl \|\| map\.dataUrl \|\| ""\)/,
  "PBR map records must preserve processedDataUrl fallback behavior."
);

const librarySource = read("src/views/yarnLibrary.js");
for (const token of ["importYarnPbr", "clearYarnPbr", "ios-yarn-pbr-controls", "ios-yarn-pbr-maps"]) {
  assert.match(librarySource, new RegExp(token), "the retained Library exposes PBR import/clear and map metadata");
}
const translationsSource = read("src/i18n/translations.js");
for (const key of [
  "yarnLibrary.pbrImport",
  "yarnLibrary.pbrReplace",
  "yarnLibrary.pbrClear",
  "yarnLibrary.pbrRepeatLength",
  "yarnLibrary.pbrHelp",
]) {
  assert.match(
    translationsSource,
    new RegExp(`"${key}"`),
    `translations must include ${key}.`
  );
}

console.log("PASS: retained scan texture normalization and Yarn Library material controls.");
