import { normalizeYarnLibrary } from "../domain/yarnLibrary.js";
import { isLibraryYarnId } from "../domain/yarnIdentity.js";
import { YARN_PBR_MAP_KEYS } from "../yarnTexture/yarnScanTexture.js";
import { YarnAssetRegistry, yarnAssetRegistry } from "../yarnTexture/yarnAssetRegistry.js";
import { MAX_PACKAGE_BYTES, MAX_MAP_BYTES, MAX_MANIFEST_BYTES,
  openPackageReader, collectPackageFiles, registerPackageAsset,
  mapAssets, migrateYarnLibraryAssets } from "./packageCommon.js";

function assertRecordKeys(source, normalized, canonical, path = "yarn") {
  if (source === null || typeof source !== "object") return;
  const keys = Object.keys(source);
  if (normalized === null || typeof normalized !== "object" || Array.isArray(source) ||
    keys.some(key => !Object.hasOwn(normalized, key)) ||
    (canonical && keys.length !== Object.keys(normalized).length)) {
    throw new TypeError(`Invalid yarn record fields at ${path}.`);
  }
  for (const key of keys) assertRecordKeys(source[key], normalized[key], canonical, `${path}.${key}`);
}

function normalizePackageYarn(yarn, canonical = false) {
  if (!yarn || typeof yarn !== "object" || Array.isArray(yarn)) {
    throw new TypeError("Invalid yarn record.");
  }
  if (!isLibraryYarnId(yarn.id)) throw new TypeError("Invalid library yarn id.");
  const normalized = normalizeYarnLibrary([yarn])[0];
  // Writers fill normal defaults; readers require the complete normalized
  // schema. Neither boundary silently drops unknown fields, including nested
  // texture references, originals or physical-property objects.
  assertRecordKeys(yarn, normalized, canonical);
  return normalized;
}

export async function createYarnPackage(yarn, registry = yarnAssetRegistry) {
  const snapshot = registry.fork();
  let writer;
  try {
    const normalized = normalizePackageYarn(yarn);
    const pending = [];
    const captured = mapAssets(migrateYarnLibraryAssets([normalized], snapshot), (map, id, slot) => {
      if (map.byteLength > MAX_MAP_BYTES) throw new RangeError("Invalid PBR image size.");
      const path = `assets/${slot}`;
      pending.push({ path, map });
      return { ...map, assetRef: path };
    })[0];
    const manifest = new Blob([JSON.stringify({ format: "knitscape-yarn", version: 1, yarn: captured })],
      { type: "application/json" });
    if (manifest.size > MAX_MANIFEST_BYTES ||
      pending.reduce((size, item) => size + item.map.byteLength, manifest.size) > MAX_PACKAGE_BYTES) {
      throw new RangeError("Yarn package is too large.");
    }
    const { ZipWriter, BlobWriter, BlobReader } = await import("@zip.js/zip.js");
    writer = new ZipWriter(new BlobWriter("application/zip"), { level: 0, useWebWorkers: false });
    await writer.add("yarn.json", new BlobReader(manifest));
    for (const { path, map } of pending) {
      const blob = await snapshot.getBlob(map.assetRef);
      if (blob.size !== map.byteLength) throw new TypeError("Yarn asset size mismatch.");
      await writer.add(path, new BlobReader(blob));
    }
    const output = await writer.close();
    writer = null;
    if (output.size > MAX_PACKAGE_BYTES) throw new RangeError("Yarn package is too large.");
    return output;
  } catch (error) {
    if (writer) await writer.close().catch(() => {});
    throw error;
  } finally {
    snapshot.clear();
  }
}

export async function readYarnPackage(blob) {
  const { reader, BlobWriter, TextWriter } = await openPackageReader(blob, "yarn");
  const registry = new YarnAssetRegistry();
  try {
    const entries = await reader.getEntries();
    const files = collectPackageFiles(entries, "yarn.json", "yarn", { checkDirectories: true });
    const manifest = files.get("yarn.json");
    if (!manifest) throw new TypeError("Yarn package is missing yarn.json.");
    const mapPath = new RegExp(`^assets/(${YARN_PBR_MAP_KEYS.join("|")})(\\.original)?$`);
    for (const path of files.keys()) {
      if (path !== "yarn.json" && !mapPath.test(path)) throw new TypeError("Invalid yarn asset entry.");
    }
    let data;
    try { data = JSON.parse(await manifest.getData(new TextWriter(), { checkSignature: true })); }
    catch (error) {
      if (error instanceof SyntaxError) throw new TypeError("Invalid yarn JSON.", { cause: error });
      throw error;
    }
    if (!data || typeof data !== "object" || Array.isArray(data) || data.format !== "knitscape-yarn") {
      throw new TypeError("Unsupported yarn format.");
    }
    if (typeof data.version === "number" && data.version > 1) {
      throw Object.assign(new TypeError("Unsupported yarn version."), { code: "YARN_NEEDS_NEWER_VERSION" });
    }
    if (data.version !== 1) throw new TypeError("Unsupported yarn version.");
    const keys = Object.keys(data);
    if (keys.length !== 3 || keys.some(key => !["format", "version", "yarn"].includes(key))) {
      throw new TypeError("Invalid yarn manifest fields.");
    }
    const normalized = normalizePackageYarn(data.yarn, true);
    const referenced = new Set(["yarn.json"]);
    const yarn = mapAssets([normalized], (map, id, slot) => {
      const path = `assets/${slot}`;
      const registered = registerPackageAsset(map, path, files, registry, BlobWriter, "yarn");
      referenced.add(path);
      return registered;
    })[0];
    if (files.size !== referenced.size) throw new TypeError("Invalid yarn asset entry.");
    return { yarn, registry };
  } catch (error) {
    registry.clear();
    throw error;
  } finally {
    // Lazy entries retain the Blob reader after the ZIP reader is closed.
    await reader.close();
  }
}
